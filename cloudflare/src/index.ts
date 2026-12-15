interface Env {
  DB: D1Database;
  OWNER_ACCESS_CODE?: string;
  OWNER_VIEW_PIN?: string;
  BOOTSTRAP_SECRET?: string;
  BREVO_API_KEY?: string;
  RESEND_API_KEY?: string;
  MAIL_FROM_EMAIL?: string;
  MAIL_FROM_NAME?: string;
}

type Row = Record<string, unknown>;
type User = {
  id: string;
  username: string;
  name: string;
  email: string;
  role: 'Admin' | 'Owner' | 'Manager' | 'Staff';
  active: boolean;
  businessIds: string[];
  createdAt?: string;
  passwordHash?: string;
};
type Auth = { token: string; user: User; businessId: string };

const jsonHeaders = { 'content-type': 'application/json; charset=utf-8' };
const corsHeaders = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'access-control-allow-headers': 'origin, authorization, content-type, x-bootstrap-secret, x-owner-pin-token',
  'access-control-max-age': '86400',
};
const staffActions = new Set([
  'dashboard.view', 'product.add', 'product.publish', 'checkout.create',
  'stock.add', 'stock.adjust', 'request.create',
]);

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: jsonHeaders });
}
function error(message: string, status = 400): Response {
  return response({ error: message }, status);
}
const LOGIN_WINDOW_MS = 5 * 60 * 1000;
const LOGIN_MAX_FAILURES = 5;
const LOGIN_LOCKOUT_MS = 5 * 60 * 1000;
const OWNER_PIN_WINDOW_MS = 60 * 60 * 1000;
const OWNER_PIN_MAX_FAILURES = 3;
const OWNER_PIN_LOCKOUT_MS = 60 * 60 * 1000;
const OWNER_PIN_SESSION_TTL_MS = 30 * 60 * 1000;
const STAFF_REQUEST_COOLDOWN_MS = 10 * 1000;
const STAFF_REQUEST_MAX_PENDING = 10;

let loginRateLimitTableReady = false;
let ownerPinSessionsTableReady = false;
async function ensureOwnerPinSessionsTable(db: D1Database): Promise<void> {
  if (ownerPinSessionsTableReady) return;
  await db.prepare(
    'CREATE TABLE IF NOT EXISTS owner_pin_sessions (token_hash TEXT PRIMARY KEY, created_at TEXT NOT NULL, expires_at TEXT NOT NULL)'
  ).run();
  ownerPinSessionsTableReady = true;
}

async function verifyOwnerPinSession(db: D1Database, pinToken: string): Promise<{ expiresAt: string } | null> {
  if (!pinToken) return null;
  await ensureOwnerPinSessionsTable(db);
  const hash = await digestToken(pinToken);
  const row = await db.prepare('SELECT expires_at FROM owner_pin_sessions WHERE token_hash = ? AND expires_at > ?').bind(hash, now()).first<Row>();
  return row ? { expiresAt: String(row.expires_at) } : null;
}
async function ensureLoginRateLimitTable(db: D1Database): Promise<void> {
  if (loginRateLimitTableReady) return;
  await db.prepare(
    'CREATE TABLE IF NOT EXISTS login_rate_limits (rate_key TEXT PRIMARY KEY, failures INTEGER NOT NULL, window_start INTEGER NOT NULL, locked_until INTEGER NOT NULL)'
  ).run();
  loginRateLimitTableReady = true;
}

function loginRateKey(request: Request, identifier: string): string {
  const ip =
    request.headers.get('cf-connecting-ip') ||
    (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() ||
    'unknown';
  return `${ip}|${identifier.toLowerCase()}`;
}

async function checkLoginLockout(db: D1Database, rateKey: string): Promise<number> {
  await ensureLoginRateLimitTable(db);
  const row = await db.prepare('SELECT locked_until FROM login_rate_limits WHERE rate_key = ?').bind(rateKey).first<{ locked_until: number }>();
  if (!row) return 0;
  const remaining = Number(row.locked_until || 0) - Date.now();
  return remaining > 0 ? remaining : 0;
}

async function recordLoginFailure(
  db: D1Database,
  rateKey: string,
  policy: { windowMs?: number; maxFailures?: number; lockoutMs?: number } = {},
): Promise<{ lockedMs: number; failures: number; remaining: number }> {
  await ensureLoginRateLimitTable(db);
  const windowMs = policy.windowMs ?? LOGIN_WINDOW_MS;
  const maxFailures = policy.maxFailures ?? LOGIN_MAX_FAILURES;
  const lockoutMs = policy.lockoutMs ?? LOGIN_LOCKOUT_MS;
  const nowMs = Date.now();
  const row = await db.prepare('SELECT failures, window_start, locked_until FROM login_rate_limits WHERE rate_key = ?').bind(rateKey).first<{ failures: number; window_start: number; locked_until: number }>();
  let failures = 1;
  let windowStart = nowMs;
  if (row && nowMs - Number(row.window_start || 0) <= windowMs) {
    failures = Number(row.failures || 0) + 1;
    windowStart = Number(row.window_start || nowMs);
  }
  const lockedUntil = failures >= maxFailures ? nowMs + lockoutMs : 0;
  await db.prepare(
    'INSERT INTO login_rate_limits (rate_key, failures, window_start, locked_until) VALUES (?, ?, ?, ?) ' +
    'ON CONFLICT(rate_key) DO UPDATE SET failures = excluded.failures, window_start = excluded.window_start, locked_until = excluded.locked_until'
  ).bind(rateKey, failures, windowStart, lockedUntil).run();
  const lockedMs = lockedUntil > nowMs ? lockedUntil - nowMs : 0;
  return { lockedMs, failures, remaining: Math.max(0, maxFailures - failures) };
}

async function clearLoginFailures(db: D1Database, rateKey: string): Promise<void> {
  await ensureLoginRateLimitTable(db);
  await db.prepare('DELETE FROM login_rate_limits WHERE rate_key = ?').bind(rateKey).run();
}

function formatWaitDuration(ms: number): string {
  const sec = Math.max(1, Math.ceil(ms / 1000));
  if (sec < 60) return `${sec} second${sec === 1 ? '' : 's'}`;
  const mins = Math.ceil(sec / 60);
  return `${mins} minute${mins === 1 ? '' : 's'}`;
}

const RESET_CODE_TTL_MS = 10 * 60 * 1000;
const RESET_REQUEST_COOLDOWN_MS = 60 * 1000;
const RESET_MAX_ATTEMPTS = 5;
let passwordResetTableReady = false;

async function ensurePasswordResetCodesTable(db: D1Database): Promise<void> {
  if (passwordResetTableReady) return;
  await db.prepare(
    'CREATE TABLE IF NOT EXISTS password_reset_codes (' +
    'id TEXT PRIMARY KEY, ' +
    'user_id TEXT NOT NULL, ' +
    'email_key TEXT NOT NULL, ' +
    'code_hash TEXT NOT NULL, ' +
    'attempts INTEGER NOT NULL DEFAULT 0, ' +
    'created_at INTEGER NOT NULL, ' +
    'expires_at INTEGER NOT NULL, ' +
    'used_at INTEGER NOT NULL DEFAULT 0)'
  ).run();
  passwordResetTableReady = true;
}

function generateSixDigitCode(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(arr[0] % 1000000).padStart(6, '0');
}

async function hashResetCode(userId: string, code: string): Promise<string> {
  return digestToken(`townmart-reset:${userId}:${code}`);
}

function constantTimeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const ab = encoder.encode(a);
  const bb = encoder.encode(b);
  let diff = ab.length ^ bb.length;
  for (let i = 0; i < Math.max(ab.length, bb.length); i++) {
    diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  }
  return diff === 0;
}

async function sendResetCodeEmail(env: Env, toEmail: string, toName: string, code: string): Promise<{ ok: boolean; error?: string }> {
  const fromEmail = String(env.MAIL_FROM_EMAIL ?? '').trim();
  const fromName = String(env.MAIL_FROM_NAME ?? 'Town Mart').trim() || 'Town Mart';
  const subject = `${code} is your Town Mart password reset code`;
  const htmlContent =
    `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e5e7eb;border-radius:14px;background:#ffffff;color:#1e293b;">` +
      `<p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:1.2px;color:#e77c1f;">TOWN MART ACCOUNT RECOVERY</p>` +
      `<h2 style="margin:0 0 12px;font-size:20px;">Password Reset Verification Code</h2>` +
      `<p style="margin:0 0 18px;font-size:14px;line-height:1.5;color:#475569;">Hi ${toName || 'there'}, use the 6-digit code below to reset your Town Mart password. This code expires in <strong>10 minutes</strong>.</p>` +
      `<div style="text-align:center;padding:16px;margin:0 0 18px;border-radius:12px;background:#fff7ed;border:1px solid #fed7aa;font-size:32px;font-weight:800;letter-spacing:8px;color:#c2410c;">${code}</div>` +
      `<p style="margin:0;font-size:12px;color:#64748b;">If you did not request a password reset, you can safely ignore this email. Never share this code with anyone.</p>` +
    `</div>`;
  const textContent = `Town Mart Password Reset Code: ${code}\n\nThis code expires in 10 minutes. If you did not request this, ignore this email.`;

  if (env.BREVO_API_KEY) {
    if (!fromEmail) return { ok: false, error: 'Email sender (MAIL_FROM_EMAIL) is not configured.' };
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'content-type': 'application/json',
        'api-key': env.BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: { name: fromName, email: fromEmail },
        to: [{ email: toEmail, name: toName || toEmail }],
        subject,
        htmlContent,
        textContent,
      }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      return { ok: false, error: `Could not send verification email (${res.status}). ${detail.slice(0, 120)}`.trim() };
    }
    return { ok: true };
  }

  if (env.RESEND_API_KEY) {
    const sender = fromEmail ? `${fromName} <${fromEmail}>` : 'Town Mart <onboarding@resend.dev>';
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'authorization': `Bearer ${env.RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: sender,
        to: [toEmail],
        subject,
        html: htmlContent,
        text: textContent,
      }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      return { ok: false, error: `Could not send verification email (${res.status}). ${detail.slice(0, 120)}`.trim() };
    }
    return { ok: true };
  }

  return {
    ok: false,
    error: 'Email verification is not configured yet. Ask the administrator to set BREVO_API_KEY (free) or RESEND_API_KEY on the server.',
  };
}
const MAX_REQUEST_BODY_BYTES = 2_600_000;
const ipBurstBuckets = new Map<string, { count: number; resetAt: number }>();

function checkIpBurstLimit(request: Request, bucket: string, maxPerWindow: number, windowMs = 60_000): number {
  const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const key = `${bucket}:${ip}`;
  const nowMs = Date.now();
  if (ipBurstBuckets.size > 2000) {
    for (const [k, entry] of ipBurstBuckets.entries()) {
      if (entry.resetAt <= nowMs) ipBurstBuckets.delete(k);
    }
  }
  const existing = ipBurstBuckets.get(key);
  if (!existing || existing.resetAt <= nowMs) {
    ipBurstBuckets.set(key, { count: 1, resetAt: nowMs + windowMs });
    return 0;
  }
  existing.count += 1;
  if (existing.count > maxPerWindow) {
    return Math.max(1, Math.ceil((existing.resetAt - nowMs) / 1000));
  }
  return 0;
}

async function bodyOf(request: Request): Promise<Row> {
  try {
    const rawText = await request.text();
    if (!rawText || rawText.length > MAX_REQUEST_BODY_BYTES) return {};
    const value: unknown = JSON.parse(rawText);
    return value && typeof value === 'object' && !Array.isArray(value) ? value as Row : {};
  } catch { return {}; }
}
function id(): string { return crypto.randomUUID().replaceAll('-', ''); }
function now(): string { return new Date().toISOString(); }
function json<T>(value: unknown, fallback: T): T {
  if (typeof value !== 'string') return fallback;
  try { return JSON.parse(value) as T; } catch { return fallback; }
}
function publicUser(user: User): Omit<User, 'passwordHash'> {
  const { passwordHash: _passwordHash, ...safe } = user;
  return safe;
}
function can(user: User, action: string): boolean {
  if (user.role === 'Admin') return true;
  if (user.role === 'Owner') return !['demo.reset', 'admin.manage'].includes(action);
  return staffActions.has(action);
}
function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
function hexToBytes(value: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(new ArrayBuffer(Math.floor(value.length / 2)));
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(value.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}
async function hashPassword(password: string, salt = crypto.getRandomValues(new Uint8Array(16)), iterations = 100_000): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return `pbkdf2-sha256$${iterations}$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(bits))}`;
}
async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  const [scheme, count, saltText, expectedText] = encoded.split('$');
  const iterations = Number(count);
  if (scheme !== 'pbkdf2-sha256' || !Number.isInteger(iterations) || iterations < 1000 || iterations > 1_000_000) return false;
  const actual = await hashPassword(password, hexToBytes(saltText), iterations);
  const actualBytes = hexToBytes(actual.split('$')[3]);
  const expected = hexToBytes(expectedText);
  let difference = actualBytes.length ^ expected.length;
  for (let i = 0; i < Math.max(actualBytes.length, expected.length); i++) difference |= (actualBytes[i] ?? 0) ^ (expected[i] ?? 0);
  return difference === 0;
}
async function digestToken(token: string): Promise<string> {
  return bytesToHex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))));
}
function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}
function tokenFrom(request: Request): string {
  const header = request.headers.get('authorization') ?? '';
  return header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : header.trim();
}
function mapUser(row: Row): User {
  return {
    id: String(row.id), username: String(row.username), name: String(row.name),
    email: String(row.email), role: row.role as User['role'], active: Number(row.active) === 1,
    businessIds: json(row.business_ids_json, [] as string[]), createdAt: String(row.created_at ?? ''), passwordHash: String(row.password_hash ?? ''),
  };
}
async function userById(db: D1Database, userId: string): Promise<User | null> {
  const row = await db.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first<Row>();
  return row ? mapUser(row) : null;
}
async function verifyActorPassword(db: D1Database, auth: Auth, password: string): Promise<boolean> {
  if (!password) return false;
  const row = await db.prepare('SELECT password_hash FROM users WHERE id = ?').bind(auth.user.id).first<{ password_hash: string }>();
  if (!row || !row.password_hash) return false;
  return verifyPassword(password, String(row.password_hash));
}
async function requireAuth(request: Request, env: Env): Promise<Auth | Response> {
  const token = tokenFrom(request);
  if (!token) return error('Sign in required.', 401);
  const tokenHash = await digestToken(token);
  const session = await env.DB.prepare('SELECT user_id, active_business_id FROM sessions WHERE token_hash = ? AND expires_at > ?').bind(tokenHash, now()).first<Row>();
  if (!session) return error('Sign in required.', 401);
  const user = await userById(env.DB, String(session.user_id));
  if (!user || !user.active) return error('Sign in required.', 401);
  const businesses = await visibleBusinesses(env.DB, user);
  if (!businesses.length) return error('This account has no business access.', 403);
  const storedBusiness = String(session.active_business_id ?? '');
  const businessId = businesses.some((business) => business.id === storedBusiness) ? storedBusiness : String(businesses[0].id);
  if (businessId !== storedBusiness) await env.DB.prepare('UPDATE sessions SET active_business_id = ? WHERE token_hash = ?').bind(businessId, tokenHash).run();
  return { token, user, businessId };
}
function hasAuth(value: Auth | Response): value is Auth { return !(value instanceof Response); }
async function visibleBusinesses(db: D1Database, user: User): Promise<Row[]> {
  const result = user.role === 'Admin'
    ? await db.prepare('SELECT * FROM businesses ORDER BY sort_order, created_at, name').all<Row>()
    : await db.prepare(`SELECT b.* FROM businesses b WHERE b.id IN (${user.businessIds.map(() => '?').join(',') || "''"}) ORDER BY b.sort_order, b.created_at, b.name`).bind(...user.businessIds).all<Row>();
  return (result.results ?? []).map(mapBusiness);
}
function normalizeBusinessType(value: unknown): 'Store' | 'Coffee Shop' | 'Foods' {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'coffee shop' || raw === 'coffee_shop' || raw === 'coffee' || raw === 'cafe') return 'Coffee Shop';
  if (raw === 'foods' || raw === 'food' || raw === 'restaurant') return 'Foods';
  return 'Store';
}
async function ensureMenuProductsTable(db: D1Database): Promise<void> {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS menu_products (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      payload_json TEXT NOT NULL
    )`),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_menu_products_biz ON menu_products(business_id)'),
  ]);
}
const ALLOWED_SCALE_UNITS = ['g', 'kg', 'oz', 'ml', 'L', 'cup', 'tbsp', 'tsp', 'shot', 'pump'];
const ALLOWED_SCALE_UNITS_LOWER = ALLOWED_SCALE_UNITS.map((u) => u.toLowerCase());
function convertMeasurement(amount: number, fromUnit: string, toUnit: string): number {
  const f = String(fromUnit || '').trim();
  const t = String(toUnit || '').trim();
  if (!f || !t || f.toLowerCase() === t.toLowerCase()) return amount;
  const fl = f.toLowerCase();
  const tl = t.toLowerCase();
  const massMap: Record<string, number> = { g: 1, kg: 1000, oz: 28.3495, cup: 120, tbsp: 15, tsp: 5, shot: 18, pump: 10 };
  const volMap: Record<string, number> = { ml: 1, l: 1000, oz: 29.5735, cup: 240, tbsp: 15, tsp: 5, shot: 30, pump: 10 };
  const isPureMass = (u: string) => u === 'g' || u === 'kg';
  if ((isPureMass(tl) || isPureMass(fl)) && fl in massMap && tl in massMap) {
    return (amount * massMap[fl]) / massMap[tl];
  }
  if (fl in volMap && tl in volMap) {
    return (amount * volMap[fl]) / volMap[tl];
  }
  if (fl in massMap && tl in massMap) {
    return (amount * massMap[fl]) / massMap[tl];
  }
  return amount;
}
function mapBusiness(row: Row): Row {
  const prefs = json<Row>(row.preferences_json, { compactCards: false, lowStockThreshold: 5 });
  const businessType = normalizeBusinessType(prefs.businessType);
  prefs.businessType = businessType;
  return {
    id: String(row.id), name: String(row.name), accent: String(row.accent ?? ''), photo: String(row.photo ?? ''),
    businessType,
    sortOrder: Number(row.sort_order ?? 0), createdAt: String(row.created_at ?? ''),
    categories: json(row.categories_json, []), items: [], menuProducts: [], sales: [], stockMovements: [], history: [], requests: [],
    preferences: prefs,
  };
}
async function ownsBusiness(db: D1Database, auth: Auth, businessId: string): Promise<boolean> {
  if (auth.user.role === 'Admin') return true;
  return auth.user.businessIds.includes(businessId);
}
async function addHistory(db: D1Database, auth: Auth, action: string, details: string, businessId = auth.businessId): Promise<void> {
  if (!businessId) return;
  const record = { id: id(), businessId, userId: auth.user.id, userName: auth.user.name || auth.user.username, role: auth.user.role, action, details, timestamp: now() };
  await db.prepare('INSERT INTO history (id, business_id, timestamp, payload_json) VALUES (?, ?, ?, ?)').bind(record.id, businessId, record.timestamp, JSON.stringify(record)).run();
}
async function rowPayloads(db: D1Database, table: string, businessId: string, order = ''): Promise<Row[]> {
  const allowed = new Set(['products', 'sales', 'stock_movements', 'history', 'requests']);
  if (!allowed.has(table)) throw new Error('Invalid data collection');
  if (table === 'products') {
    const result = await db.prepare(`SELECT * FROM products WHERE business_id = ? ${order}`).bind(businessId).all<Row>();
    return Promise.all((result.results ?? []).map((row) => productFromRow(db, row)));
  }
  const result = await db.prepare(`SELECT payload_json FROM ${table} WHERE business_id = ? ${order}`).bind(businessId).all<{ payload_json: string }>();
  return (result.results ?? []).map((row) => json(row.payload_json, {} as Row));
}
async function productFromRow(db: D1Database, row: Row): Promise<Row> {
  const product = json<Row>(row.payload_json, {});
  const result = await db.prepare('SELECT id, quantity, expiry_date, received_at FROM stock_batches WHERE product_id = ? AND quantity > 0 ORDER BY CASE WHEN expiry_date = \'\' THEN 1 ELSE 0 END, expiry_date, received_at').bind(String(row.id)).all<Row>();
  product.id = String(row.id); product.businessId = String(row.business_id);
  const qty = Number(row.quantity);
  const priorBatches = Array.isArray(product.batches) ? (product.batches as Row[]) : [];
  const metaById = new Map(priorBatches.map((b) => [String(b.id ?? ''), b]));
  const batches = (result.results ?? []).map((batch) => {
    const batchId = String(batch.id);
    const meta = metaById.get(batchId);
    const hasDefect = Boolean(meta?.hasDefect);
    const defectDescription = hasDefect ? String(meta?.defectDescription ?? '').trim().slice(0, 200) : '';
    return {
      id: batchId,
      quantity: Number(batch.quantity),
      expiryDate: String(batch.expiry_date),
      receivedAt: String(batch.received_at),
      ...(hasDefect ? { hasDefect: true, defectDescription } : {}),
    };
  });
  product.quantity = qty; product.checkoutQuantity = Number(row.checkout_quantity);
  product.catalogListed = product.catalogListed !== false;
  product.batches = batches;
  product.expiryDate = qty > 0 && batches.length ? String(batches[0].expiryDate ?? '') : '';
  if (product.isEggProduct) {
    const perTray = Math.max(1, Math.floor(Number(product.eggsPerTray || 30)));
    const maxTotal = qty * perTray;
    const rawTotal = product.totalEggs != null ? Math.max(0, Math.floor(Number(product.totalEggs))) : maxTotal;
    const normTotal = qty <= 0 ? 0 : (rawTotal > 0 ? Math.min(rawTotal, maxTotal) : maxTotal);
    const dispTrays = Math.min(qty, Math.max(0, Math.floor(Number(product.checkoutQuantity || 0))));
    const maxDisp = Math.min(normTotal, dispTrays * perTray);
    const rawDisp = product.displayEggs != null ? Math.max(0, Math.floor(Number(product.displayEggs))) : maxDisp;
    const normDisp = dispTrays <= 0 ? 0 : (rawDisp > 0 ? Math.min(rawDisp, maxDisp) : maxDisp);
    product.totalEggs = normTotal;
    product.displayEggs = normDisp;
  }
  return product;
}
async function ownerSession(request: Request, env: Env): Promise<{ token: string; expiresAt: string } | Response> {
  const token = tokenFrom(request);
  if (!token) return error('Owner console is locked or expired.', 401);
  const hash = await digestToken(token);
  const row = await env.DB.prepare('SELECT expires_at FROM owner_sessions WHERE token_hash = ? AND expires_at > ?').bind(hash, now()).first<Row>();
  return row ? { token, expiresAt: String(row.expires_at) } : error('Owner console is locked or expired.', 401);
}

async function handle(request: Request, env: Env): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204 });
  const contentLength = Number(request.headers.get('content-length') || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BODY_BYTES) {
    return error('Request payload is too large.', 413);
  }
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, '') || '/';
  const parts = path.split('/').filter(Boolean).map((part) => decodeURIComponent(part));
  const method = request.method.toUpperCase();
  const isPublicAuthRoute = method === 'POST' && (
    path === '/api/auth/login' ||
    path === '/api/auth/forgot-password' ||
    path === '/api/auth/forgot-password/verify' ||
    path === '/api/owner/login' ||
    path === '/api/owner/pin-verify'
  );
  const retryAfter = isPublicAuthRoute
    ? checkIpBurstLimit(request, 'auth', 20, 60_000)
    : checkIpBurstLimit(request, 'api', 180, 60_000);
  if (retryAfter > 0) {
    return new Response(JSON.stringify({ error: `Too many requests. Please wait ${retryAfter}s and try again.` }), {
      status: 429,
      headers: { ...jsonHeaders, 'retry-after': String(retryAfter) },
    });
  }
  const db = env.DB;

  if (method === 'GET' && path === '/') return response({ service: 'townmart-api', version: 1, database: 'D1' });
  if (method === 'GET' && path === '/api/health') {
    await db.prepare('SELECT 1').first();
    return response({ ok: true, database: 'connected' });
  }

  if (method === 'POST' && path === '/api/auth/login') {
    const body = await bodyOf(request);
    const username = String(body.username ?? '').trim();
    const password = String(body.password ?? '');
    const loginRole = String(body.loginRole ?? body.role ?? 'Admin');
    const rateKey = loginRateKey(request, username || 'blank');
    const lockedMs = await checkLoginLockout(db, rateKey);
    if (lockedMs > 0) {
      return error(`Too many failed sign-in attempts. Please wait ${formatWaitDuration(lockedMs)} and try again.`, 429);
    }
    const row = await db.prepare('SELECT * FROM users WHERE username_key = ? OR email_key = ? LIMIT 1').bind(username.toLowerCase(), username.toLowerCase()).first<Row>();
    if (!row || !(await verifyPassword(password, String(row.password_hash)))) {
      const fail = await recordLoginFailure(db, rateKey);
      if (fail.lockedMs > 0) {
        return error(`Too many failed sign-in attempts. Please wait ${formatWaitDuration(fail.lockedMs)} and try again.`, 429);
      }
      return error('Incorrect username or password', 401);
    }
    await clearLoginFailures(db, rateKey);
    const user = mapUser(row);
    if ((loginRole === 'Admin' && user.role !== 'Admin') || (loginRole === 'Staff' && user.role === 'Admin')) {
      return error(user.role === 'Admin' ? 'This account is not a staff account. Choose Admin login instead.' : 'This account is not an admin account. Choose Staff login instead.', 403);
    }
    if (!user.active) return error('This account is disabled. Contact the admin.', 403);
    const businesses = await visibleBusinesses(db, user);
    if (!businesses.length) return error('This account has no business access. Contact the admin.', 403);
    const token = newToken();
    const tokenHash = await digestToken(token);
    const activeBusinessId = String(businesses[0].id);
    await db.prepare('INSERT INTO sessions (token_hash, user_id, active_business_id, created_at, expires_at) VALUES (?, ?, ?, ?, ?)')
      .bind(tokenHash, user.id, activeBusinessId, now(), new Date(Date.now() + 30 * 86400000).toISOString()).run();
    const auth = { token, user, businessId: activeBusinessId };
    await addHistory(db, auth, 'LOGIN', 'Signed in');
    return response({ token, user: publicUser(user), activeBusinessId });
  }
  if (method === 'POST' && path === '/api/auth/logout') {
    const token = tokenFrom(request);
    if (token) await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await digestToken(token)).run();
    return response({ ok: true });
  }
  if (method === 'POST' && path === '/api/auth/forgot-password/request') {
    if (!env.BREVO_API_KEY && !env.RESEND_API_KEY) {
      return error('Email verification is not configured yet. Ask the administrator to set BREVO_API_KEY (free) or RESEND_API_KEY on the server.', 503);
    }
    const body = await bodyOf(request);
    const email = String(body.email ?? '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return error('Enter a valid account email address.');
    }
    await ensurePasswordResetCodesTable(db);
    const nowMs = Date.now();
    const recent = await db.prepare('SELECT created_at FROM password_reset_codes WHERE email_key = ? ORDER BY created_at DESC LIMIT 1')
      .bind(email).first<{ created_at: number }>();
    if (recent && nowMs - Number(recent.created_at || 0) < RESET_REQUEST_COOLDOWN_MS) {
      const waitMs = RESET_REQUEST_COOLDOWN_MS - (nowMs - Number(recent.created_at || 0));
      return error(`Please wait ${formatWaitDuration(waitMs)} before requesting another verification code.`, 429);
    }
    const genericMsg = 'If an active account exists for that email, a 6-digit verification code has been sent. Check your inbox and spam folder.';
    const row = await db.prepare('SELECT * FROM users WHERE email_key = ? LIMIT 1').bind(email).first<Row>();
    if (!row || Number(row.active ?? 0) !== 1) {
      return response({ ok: true, message: genericMsg });
    }
    const userId = String(row.id);
    const code = generateSixDigitCode();
    const codeHash = await hashResetCode(userId, code);
    const sent = await sendResetCodeEmail(env, email, String(row.name ?? row.username ?? ''), code);
    if (!sent.ok) {
      return error(sent.error || 'Could not send verification email. Please try again later.', 502);
    }
    await db.batch([
      db.prepare('UPDATE password_reset_codes SET used_at = ? WHERE user_id = ? AND used_at = 0').bind(nowMs, userId),
      db.prepare('INSERT INTO password_reset_codes (id, user_id, email_key, code_hash, attempts, created_at, expires_at, used_at) VALUES (?, ?, ?, ?, 0, ?, ?, 0)')
        .bind(id(), userId, email, codeHash, nowMs, nowMs + RESET_CODE_TTL_MS),
    ]);
    return response({ ok: true, message: genericMsg });
  }
  if (method === 'POST' && path === '/api/auth/forgot-password/verify') {
    const body = await bodyOf(request);
    const email = String(body.email ?? '').trim().toLowerCase();
    const code = String(body.code ?? '').trim();
    const newPassword = String(body.newPassword ?? body.password ?? '');
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return error('Enter a valid account email address.');
    if (!/^\d{6}$/.test(code)) return error('Enter the 6-digit verification code sent to your email.');
    if (newPassword.length < 8) return error('New password must be at least 8 characters.');
    await ensurePasswordResetCodesTable(db);
    const row = await db.prepare('SELECT * FROM users WHERE email_key = ? LIMIT 1').bind(email).first<Row>();
    if (!row || Number(row.active ?? 0) !== 1) return error('Invalid or expired verification code.', 400);
    const userId = String(row.id);
    const codeRow = await db.prepare(
      'SELECT * FROM password_reset_codes WHERE user_id = ? AND used_at = 0 ORDER BY created_at DESC LIMIT 1'
    ).bind(userId).first<Row>();
    const nowMs = Date.now();
    if (!codeRow || Number(codeRow.expires_at ?? 0) < nowMs) {
      return error('Verification code is invalid or has expired. Please request a new code.', 400);
    }
    const attempts = Number(codeRow.attempts ?? 0);
    if (attempts >= RESET_MAX_ATTEMPTS) {
      await db.prepare('UPDATE password_reset_codes SET used_at = ? WHERE id = ?').bind(nowMs, String(codeRow.id)).run();
      return error('Too many incorrect code attempts. Please request a new verification code.', 429);
    }
    const expectedHash = String(codeRow.code_hash ?? '');
    const suppliedHash = await hashResetCode(userId, code);
    if (!constantTimeEqual(expectedHash, suppliedHash)) {
      const nextAttempts = attempts + 1;
      if (nextAttempts >= RESET_MAX_ATTEMPTS) {
        await db.prepare('UPDATE password_reset_codes SET attempts = ?, used_at = ? WHERE id = ?').bind(nextAttempts, nowMs, String(codeRow.id)).run();
        return error('Too many incorrect code attempts. Please request a new verification code.', 429);
      }
      await db.prepare('UPDATE password_reset_codes SET attempts = ? WHERE id = ?').bind(nextAttempts, String(codeRow.id)).run();
      return error(`Incorrect verification code. ${RESET_MAX_ATTEMPTS - nextAttempts} attempt(s) remaining.`, 400);
    }
    await db.batch([
      db.prepare('UPDATE password_reset_codes SET used_at = ? WHERE user_id = ? AND used_at = 0').bind(nowMs, userId),
      db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').bind(await hashPassword(newPassword), now(), userId),
      db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId),
    ]);
    await clearLoginFailures(db, loginRateKey(request, email));
    if (row.username_key) await clearLoginFailures(db, loginRateKey(request, String(row.username_key)));
    return response({ ok: true, message: 'Password updated! You can now sign in with your new password.' });
  }
  if (method === 'POST' && path === '/api/auth/forgot-password') {
    return error('Please use the 6-digit email verification code to reset your password.', 410);
  }
  if (method === 'POST' && path === '/api/auth/change-password') {
    const auth = await requireAuth(request, env);
    if (!hasAuth(auth)) return auth;
    const body = await bodyOf(request);
    const currentPassword = String(body.currentPassword ?? '');
    const newPassword = String(body.newPassword ?? '');
    if (!currentPassword) return error('Enter your current password.');
    if (newPassword.length < 8) return error('New password must be at least 8 characters.');
    const row = await db.prepare('SELECT password_hash FROM users WHERE id = ?').bind(auth.user.id).first<{ password_hash: string }>();
    if (!row || !(await verifyPassword(currentPassword, String(row.password_hash)))) return error('Current password is incorrect.', 401);
    await db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').bind(await hashPassword(newPassword), now(), auth.user.id).run();
    await addHistory(db, auth, 'PASSWORD_CHANGED', auth.user.username);
    return response({ ok: true });
  }
  if (method === 'GET' && path === '/api/auth/me') {
    const auth = await requireAuth(request, env);
    if (!hasAuth(auth)) return auth;
    const profileRow = await db.prepare('SELECT profile_json FROM user_profiles WHERE user_id = ?').bind(auth.user.id).first<{ profile_json: string }>();
    const storedProfile = json(profileRow?.profile_json, { name: auth.user.name, email: auth.user.email, photo: '' });
    const profile = { ...storedProfile, name: auth.user.name, email: auth.user.email };
    return response({ user: publicUser(auth.user), profile, activeBusinessId: auth.businessId, businesses: await visibleBusinesses(db, auth.user) });
  }
  if (method === 'POST' && path === '/api/session/business') {
    const auth = await requireAuth(request, env);
    if (!hasAuth(auth)) return auth;
    const body = await bodyOf(request); const businessId = String(body.businessId ?? '');
    if (!(await ownsBusiness(db, auth, businessId))) return error('You do not have access to that business.', 403);
    await db.prepare('UPDATE sessions SET active_business_id = ? WHERE token_hash = ?').bind(businessId, await digestToken(auth.token)).run();
    return response({ activeBusinessId: businessId });
  }

  if (method === 'POST' && path === '/api/setup/admin') {
    if (!env.BOOTSTRAP_SECRET || request.headers.get('x-bootstrap-secret') !== env.BOOTSTRAP_SECRET) return error('Setup is not available.', 404);
    const count = await db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'Admin'").first<{ count: number }>();
    if (Number(count?.count ?? 0) > 0) return error('Initial admin setup is already complete.', 409);
    const body = await bodyOf(request);
    const name = String(body.name ?? '').trim(); const username = String(body.username ?? '').trim(); const email = String(body.email ?? '').trim().toLowerCase(); const password = String(body.password ?? '');
    const businessName = String(body.businessName ?? 'Town Mart').trim();
    let business = await db.prepare('SELECT id FROM businesses ORDER BY sort_order LIMIT 1').first<{ id: string }>();
    if (!name || username.length < 3 || !/^\S+@\S+\.\S+$/.test(email) || password.length < 12 || businessName.length < 2 || businessName.length > 40) return error('Provide a name, username, valid email, password of at least 12 characters, and a business name from 2 to 40 characters.');
    if (!business) {
      const businessId = 'townmart'; const timestamp = now();
      await db.prepare('INSERT INTO businesses (id, name, name_key, accent, sort_order, created_at) VALUES (?, ?, ?, ?, 0, ?)').bind(businessId, businessName, businessName.toLowerCase(), '#e77c1f', timestamp).run();
      business = { id: businessId };
    }
    const userId = id();
    try {
      await db.prepare('INSERT INTO users (id, username, username_key, name, email, email_key, password_hash, role, active, business_ids_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)')
        .bind(userId, username, username.toLowerCase(), name, email, email, await hashPassword(password), 'Admin', JSON.stringify([business.id]), now(), now()).run();
    } catch { return error('That username or email is already in use.'); }
    return response({ ok: true, userId }, 201);
  }

  if (parts[0] === 'api' && parts[1] === 'owner') return await handleOwner(request, env, parts, path, method);

  const auth = await requireAuth(request, env);
  if (!hasAuth(auth)) return auth;

  if (method === 'POST' && path === '/api/auth/verify-password') {
    const body = await bodyOf(request);
    const password = String(body.password ?? '');
    if (!(await verifyActorPassword(db, auth, password))) return error('Incorrect password.', 401);
    return response({ ok: true });
  }
  if (method === 'GET' && path === '/api/businesses') return response({ businesses: await visibleBusinesses(db, auth.user) });
  if (method === 'DELETE' && parts.length === 3 && parts[0] === 'api' && parts[1] === 'businesses') {
    const businessId = parts[2];
    if (!can(auth.user, 'business.delete')) return error("You don't have access to delete businesses.", 403);
    if (!(await ownsBusiness(db, auth, businessId))) return error('Business not found.', 404);
    const body = await bodyOf(request);
    const password = String(body.password ?? '');
    if (!(await verifyActorPassword(db, auth, password))) return error('Incorrect password. Enter your account password to delete this business.', 401);
    const existing = await db.prepare('SELECT id FROM businesses WHERE id = ?').bind(businessId).first<Row>();
    if (!existing) return error('Business not found.', 404);
    const total = await db.prepare('SELECT COUNT(*) AS count FROM businesses').first<{ count: number }>();
    if (Number(total?.count ?? 0) <= 1) return error('The last business cannot be deleted. Add another business first.');
    if (auth.user.role !== 'Admin' && auth.user.businessIds.length <= 1) {
      return error('You must keep at least one business assigned to your account.');
    }
    const accounts = await db.prepare('SELECT id, role, active, business_ids_json FROM users').all<Row>();
    const statements: D1PreparedStatement[] = [];
    for (const row of accounts.results ?? []) {
      const businessIds = json<string[]>(row.business_ids_json, []);
      if (!businessIds.includes(businessId)) continue;
      const remaining = businessIds.filter((idValue) => idValue !== businessId);
      const disable = String(row.role) !== 'Admin' && remaining.length === 0;
      statements.push(db.prepare('UPDATE users SET business_ids_json = ?, active = ?, updated_at = ? WHERE id = ?')
        .bind(JSON.stringify(remaining), disable ? 0 : Number(row.active), now(), String(row.id)));
      if (disable) {
        statements.push(db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(String(row.id)));
      } else {
        statements.push(db.prepare("UPDATE sessions SET active_business_id = (SELECT id FROM businesses WHERE id <> ? ORDER BY sort_order, created_at, name LIMIT 1) WHERE user_id = ? AND active_business_id = ?")
          .bind(businessId, String(row.id), businessId));
      }
    }
    statements.push(db.prepare('DELETE FROM businesses WHERE id = ?').bind(businessId));
    await db.batch(statements);
    return response({ ok: true });
  }

  if (method === 'GET' && parts.length === 3 && parts[0] === 'api' && parts[1] === 'businesses') {
    const businessId = parts[2];
    if (!(await ownsBusiness(db, auth, businessId))) return error('Business not found.', 404);
    const row = await db.prepare('SELECT * FROM businesses WHERE id = ?').bind(businessId).first<Row>();
    if (!row) return error('Business not found.', 404);
    const business = mapBusiness(row);
    await ensureMenuProductsTable(db);
    const [items, menuRows, sales, stockMovements, history, requests] = await Promise.all([
      rowPayloads(db, 'products', businessId, 'ORDER BY created_at DESC'),
      db.prepare('SELECT payload_json FROM menu_products WHERE business_id = ? ORDER BY created_at DESC').bind(businessId).all<{ payload_json: string }>(),
      rowPayloads(db, 'sales', businessId, 'ORDER BY timestamp ASC'),
      rowPayloads(db, 'stock_movements', businessId, 'ORDER BY timestamp ASC'),
      rowPayloads(db, 'history', businessId, 'ORDER BY timestamp DESC'),
      rowPayloads(db, 'requests', businessId, 'ORDER BY created_at ASC'),
    ]);
    const menuProducts = (menuRows.results ?? []).map((r) => json<Row>(r.payload_json, {}));
    return response({ business: { ...business, items, menuProducts, sales, stockMovements, history, requests } });
  }
  if (method === 'POST' && path === '/api/businesses') {
    if (!can(auth.user, 'business.add')) return error("You don't have access to add businesses.", 403);
    const body = await bodyOf(request); const name = String(body.name ?? '').trim();
    if (name.length < 2 || name.length > 40) return error('Business names must be 2 to 40 characters.');
    const businessId = String(body.id ?? `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${id().slice(0, 6)}`);
    const categories = Array.isArray(body.categories) ? body.categories.map((entry) => typeof entry === 'string' ? entry : String((entry as Row).name ?? '')).filter(Boolean) : [];
    const businessType = normalizeBusinessType(body.businessType ?? (body.preferences as Row | undefined)?.businessType);
    const preferences: Row = body.preferences && typeof body.preferences === 'object' ? { ...(body.preferences as Row), businessType } : { compactCards: false, lowStockThreshold: 5, businessType };
    const record = { id: businessId, name, businessType, accent: String(body.accent ?? ''), photo: String(body.photo ?? ''), createdAt: now(), sortOrder: Number((await db.prepare('SELECT COUNT(*) AS count FROM businesses').first<{ count: number }>())?.count ?? 0), categories, preferences };
    if (record.photo && (!record.photo.startsWith('data:image/') || record.photo.length > 700000)) return error('Choose a smaller business profile image.');
    try { await db.prepare('INSERT INTO businesses (id, name, name_key, accent, sort_order, created_at, categories_json, preferences_json, photo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(businessId, name, name.toLowerCase(), record.accent, record.sortOrder, record.createdAt, JSON.stringify(categories), JSON.stringify(record.preferences), record.photo).run(); }
    catch { return error('That business name is already in use.'); }
    if (auth.user.role === 'Admin' || auth.user.role === 'Owner') {
      if (!auth.user.businessIds.includes(businessId)) auth.user.businessIds.push(businessId);
      await db.prepare('UPDATE users SET business_ids_json = ?, updated_at = ? WHERE id = ?').bind(JSON.stringify(auth.user.businessIds), now(), auth.user.id).run();
    }
    await addHistory(db, auth, 'BUSINESS_ADDED', name, businessId);
    return response({ business: record }, 201);
  }
  if (method === 'PATCH' && parts.length === 3 && parts[0] === 'api' && parts[1] === 'businesses') {
    if (!can(auth.user, 'business.rename')) return error("You don't have access to rename businesses.", 403);
    const businessId = parts[2]; const body = await bodyOf(request);
    const existing = await db.prepare('SELECT name, accent, photo, preferences_json FROM businesses WHERE id = ?').bind(businessId).first<Row>();
    if (!existing) return error('Business not found.', 404);
    const name = String(body.name ?? existing.name).trim();
    const accent = String(body.accent ?? existing.accent ?? '');
    const photo = String(body.photo ?? existing.photo ?? '');
    const prefs = json<Row>(existing.preferences_json, { compactCards: false, lowStockThreshold: 5 });
    if ('businessType' in body) prefs.businessType = normalizeBusinessType(body.businessType);
    if (name.length < 2 || name.length > 40) return error('Business names must be 2 to 40 characters.');
    if (accent && !/^#[0-9a-f]{6}$/i.test(accent)) return error('Choose a valid business color.');
    if (photo && (!photo.startsWith('data:image/') || photo.length > 700000)) return error('Choose a smaller business profile image.');
    try { const result = await db.prepare('UPDATE businesses SET name = ?, name_key = ?, accent = ?, photo = ?, preferences_json = ? WHERE id = ?').bind(name, name.toLowerCase(), accent, photo, JSON.stringify(prefs), businessId).run(); if (!result.meta.changes) return error('Business not found.', 404); }
    catch { return error('That business name is already in use.'); }
    await addHistory(db, auth, 'BUSINESS_RENAMED', name, businessId);
    return response({ business: await (async () => { const row = await db.prepare('SELECT * FROM businesses WHERE id = ?').bind(businessId).first<Row>(); return row ? mapBusiness(row) : null; })() });
  }

  if (method === 'GET' && path === '/api/preferences') {
    const row = await db.prepare('SELECT preferences_json FROM businesses WHERE id = ?').bind(auth.businessId).first<{ preferences_json: string }>();
    return response({ preferences: json(row?.preferences_json, { compactCards: false, lowStockThreshold: 5 }) });
  }
  if (method === 'PATCH' && path === '/api/preferences') {
    const body = await bodyOf(request); const row = await db.prepare('SELECT preferences_json FROM businesses WHERE id = ?').bind(auth.businessId).first<{ preferences_json: string }>();
    if (!row) return error('Business not found.', 404);
    const prefs = json<Row>(row.preferences_json, { compactCards: false, lowStockThreshold: 5 });
    if ('compactCards' in body) prefs.compactCards = body.compactCards === true;
    if ('lowStockThreshold' in body) prefs.lowStockThreshold = Math.max(0, Math.min(100000, Math.floor(Number(body.lowStockThreshold) || 0)));
    if ('powderCheckoutAmount' in body) {
      const amt = Number(body.powderCheckoutAmount);
      prefs.powderCheckoutAmount = Number.isFinite(amt) && amt > 0 ? Math.min(100000, Math.round(amt * 1000) / 1000) : 5;
    }
    if ('powderCheckoutUnit' in body) {
      const unit = String(body.powderCheckoutUnit ?? 'g').trim();
      prefs.powderCheckoutUnit = ALLOWED_SCALE_UNITS.includes(unit) ? unit : 'g';
    }
    if ('businessType' in body) {
      prefs.businessType = normalizeBusinessType(body.businessType);
    }
    if (Array.isArray(body.menuCategories)) {
      prefs.menuCategories = (body.menuCategories as Row[])
        .map((c) => ({ name: String(c?.name ?? '').trim().slice(0, 40), needsIngredients: c?.needsIngredients !== false }))
        .filter((c) => c.name.length > 0);
    }
    await db.prepare('UPDATE businesses SET preferences_json = ? WHERE id = ?').bind(JSON.stringify(prefs), auth.businessId).run();
    return response({ preferences: prefs });
  }
  if (method === 'GET' && path === '/api/categories') {
    const row = await db.prepare('SELECT categories_json FROM businesses WHERE id = ?').bind(auth.businessId).first<{ categories_json: string }>();
    const stored = json<string[]>(row?.categories_json, []);
    return response({ categories: [...new Set(['Food', 'Drinks', 'Grocery', 'Household', 'Personal care', 'Other', ...stored])].sort() });
  }

  if (method === 'GET' && path === '/api/products') return response({ products: await rowPayloads(db, 'products', auth.businessId, 'ORDER BY created_at DESC') });
  if (method === 'GET' && path === '/api/sales') return response({ sales: await rowPayloads(db, 'sales', auth.businessId, 'ORDER BY timestamp ASC') });
  if (method === 'GET' && path === '/api/history') {
    const rows = await rowPayloads(db, 'history', auth.businessId, 'ORDER BY timestamp DESC');
    const users = [...new Set(rows.map((entry) => String(entry.userName ?? '')))].filter(Boolean).sort();
    const actions = [...new Set(rows.map((entry) => String(entry.action ?? '')))].filter(Boolean).sort();
    const search = (url.searchParams.get('search') ?? '').trim().toLowerCase();
    const userFilter = url.searchParams.get('user') ?? ''; const actionFilter = url.searchParams.get('action') ?? '';
    const from = url.searchParams.get('from') ?? ''; const to = url.searchParams.get('to') ?? '';
    let entries = rows.filter((entry) => {
      const timestamp = Date.parse(String(entry.timestamp ?? ''));
      if (search && !`${entry.userName} ${entry.details} ${entry.action} ${entry.role}`.toLowerCase().includes(search)) return false;
      if (userFilter && entry.userName !== userFilter) return false;
      if (actionFilter && entry.action !== actionFilter) return false;
      if (from && timestamp < Date.parse(`${from}T00:00:00+08:00`)) return false;
      if (to && timestamp >= Date.parse(`${to}T00:00:00+08:00`) + 86400000) return false;
      return true;
    });
    const total = entries.length; const limit = Math.max(1, Math.min(200, Number(url.searchParams.get('limit') ?? 25) || 25));
    entries = entries.slice(0, limit);
    return response({ entries, history: entries, total, hasMore: total > entries.length, filters: { users, actions } });
  }
  if (method === 'GET' && path === '/api/requests') return response({ requests: await rowPayloads(db, 'requests', auth.businessId, 'ORDER BY created_at DESC') });
  if (method === 'GET' && path === '/api/users') {
    if (!can(auth.user, 'account.manage')) return error("You don't have access to manage accounts.", 403);
    const rows = await db.prepare("SELECT u.*, p.profile_json FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id WHERE u.role <> 'Admin' ORDER BY u.name COLLATE NOCASE").all<Row>();
    const users = (rows.results ?? [])
      .map((row) => {
        const mapped = mapUser(row);
        const profile = json<{ photo?: string }>(row.profile_json, {});
        return { ...publicUser(mapped), photo: String(profile?.photo ?? '') };
      })
      .filter((user) => auth.user.role === 'Admin' || user.businessIds.some((businessId) => auth.user.businessIds.includes(businessId)));
    return response({ users, accounts: users });
  }
  if (method === 'POST' && path === '/api/users') return createStaffUser(request, env, auth);
  if (parts[0] === 'api' && parts[1] === 'users' && parts.length === 3 && method === 'PATCH') return setUserActive(request, env, auth, parts[2]);
  if (parts[0] === 'api' && parts[1] === 'users' && parts.length === 3 && method === 'DELETE') return deleteStaffUser(request, env, auth, parts[2]);
  if (parts[0] === 'api' && parts[1] === 'users' && parts[3] === 'password-reset' && method === 'POST') return resetUserPassword(request, env, auth, parts[2]);

  if (method === 'POST' && parts[0] === 'api' && parts[1] === 'products' && parts[2] === 'remove') return removeProducts(request, env, auth);
  if (parts[0] === 'api' && parts[1] === 'products' && parts.length >= 3) {
    const productId = parts[2];
    if (method === 'POST' && parts[3] === 'stock-movements') return stockMovement(request, env, auth, productId);
    if (method === 'POST' && parts[3] === 'remove-expired') return removeExpiredStock(request, env, auth, productId);
    if (method === 'POST' && parts[3] === 'catalog') return publishProduct(request, env, auth, productId);
    if (method === 'POST' && parts[3] === 'catalog-movements') return catalogMovement(request, env, auth, productId);
    if (method === 'PATCH' && parts.length === 3) return editProduct(request, env, auth, productId);
    if (method === 'DELETE' && parts.length === 3) return removeProducts(request, env, auth, [productId]);
  }
  if (method === 'POST' && path === '/api/products') return createProduct(request, env, auth);
  if (method === 'POST' && parts[0] === 'api' && parts[1] === 'businesses' && parts[3] === 'products') {
    if (!(await ownsBusiness(db, auth, parts[2]))) return error('Business not found.', 404);
    return createProduct(request, env, { ...auth, businessId: parts[2] });
  }
  if (parts[0] === 'api' && parts[1] === 'businesses' && parts[3] === 'menu-products') {
    const businessId = parts[2];
    if (!(await ownsBusiness(db, auth, businessId))) return error('Business not found.', 404);
    await ensureMenuProductsTable(db);
    if (method === 'GET' && parts.length === 4) {
      const rows = await db.prepare('SELECT payload_json FROM menu_products WHERE business_id = ? ORDER BY created_at DESC').bind(businessId).all<{ payload_json: string }>();
      return response({ menuProducts: (rows.results ?? []).map((r) => json<Row>(r.payload_json, {})) });
    }
    if (method === 'POST' && parts.length === 4) {
      return upsertMenuProduct(request, env, { ...auth, businessId }, '');
    }
    if (method === 'PATCH' && parts.length === 5) {
      return upsertMenuProduct(request, env, { ...auth, businessId }, parts[4]);
    }
    if (method === 'DELETE' && parts.length === 5) {
      if (!can(auth.user, 'product.edit')) return error("You don't have access to delete products.", 403);
      const existing = await db.prepare('SELECT name FROM menu_products WHERE id = ? AND business_id = ?').bind(parts[4], businessId).first<{ name: string }>();
      if (!existing) return error('Product could not be found.', 404);
      await db.prepare('DELETE FROM menu_products WHERE id = ? AND business_id = ?').bind(parts[4], businessId).run();
      await addHistory(db, auth, 'MENU_PRODUCT_DELETED', String(existing.name), businessId);
      return response({ ok: true, deletedId: parts[4] });
    }
  }
  if (method === 'POST' && path === '/api/sales') return createSale(request, env, auth);
  if (method === 'POST' && parts[0] === 'api' && parts[1] === 'businesses' && parts[3] === 'sales') {
    if (!(await ownsBusiness(db, auth, parts[2]))) return error('Business not found.', 404);
    return createSale(request, env, { ...auth, businessId: parts[2] });
  }
  if (method === 'POST' && path === '/api/requests') return createRequest(request, env, auth);
  if (method === 'POST' && parts[0] === 'api' && parts[1] === 'businesses' && parts[3] === 'requests') {
    if (!(await ownsBusiness(db, auth, parts[2]))) return error('Business not found.', 404);
    return createRequest(request, env, { ...auth, businessId: parts[2] });
  }
  if (method === 'PATCH' && parts[0] === 'api' && parts[1] === 'businesses' && parts[3] === 'preferences') {
    if (!(await ownsBusiness(db, auth, parts[2]))) return error('Business not found.', 404);
    const businessId = parts[2]; const body = await bodyOf(request);
    const row = await db.prepare('SELECT preferences_json FROM businesses WHERE id = ?').bind(businessId).first<{ preferences_json: string }>();
    if (!row) return error('Business not found.', 404);
    const prefs = json<Row>(row.preferences_json, { compactCards: false, lowStockThreshold: 5 });
    if ('compactCards' in body) prefs.compactCards = body.compactCards === true;
    if ('lowStockThreshold' in body) prefs.lowStockThreshold = Math.max(0, Math.min(100000, Math.floor(Number(body.lowStockThreshold) || 0)));
    if ('powderCheckoutAmount' in body) {
      const amt = Number(body.powderCheckoutAmount);
      prefs.powderCheckoutAmount = Number.isFinite(amt) && amt > 0 ? Math.min(100000, Math.round(amt * 1000) / 1000) : 5;
    }
    if ('powderCheckoutUnit' in body) {
      const unit = String(body.powderCheckoutUnit ?? 'g').trim();
      prefs.powderCheckoutUnit = ALLOWED_SCALE_UNITS.includes(unit) ? unit : 'g';
    }
    if ('businessType' in body) {
      prefs.businessType = normalizeBusinessType(body.businessType);
    }
    if (Array.isArray(body.menuCategories)) {
      prefs.menuCategories = (body.menuCategories as Row[])
        .map((c) => ({ name: String(c?.name ?? '').trim().slice(0, 40), needsIngredients: c?.needsIngredients !== false }))
        .filter((c) => c.name.length > 0);
    }
    await db.prepare('UPDATE businesses SET preferences_json = ? WHERE id = ?').bind(JSON.stringify(prefs), businessId).run();
    return response({ preferences: prefs });
  }
  if (method === 'PATCH' && parts[0] === 'api' && parts[1] === 'requests' && parts.length === 3) return resolveRequest(request, env, auth, parts[2]);

  if (method === 'GET' && path === '/api/profile') {
    const row = await db.prepare('SELECT profile_json FROM user_profiles WHERE user_id = ?').bind(auth.user.id).first<{ profile_json: string }>();
    return response({ profile: json(row?.profile_json, { name: auth.user.name, email: auth.user.email, photo: '' }) });
  }
  if (method === 'PATCH' && path === '/api/profile') {
    const body = await bodyOf(request); const name = String(body.name ?? '').trim();
    if (!name) return error('Enter a display name.');
    const current = await db.prepare('SELECT profile_json FROM user_profiles WHERE user_id = ?').bind(auth.user.id).first<{ profile_json: string }>();
    const previous = json(current?.profile_json, { photo: '' });
    const photo = String(body.photo ?? previous.photo ?? '');
    if (photo.length > 900000) return error('Profile photo is too large. Choose a smaller image.');
    const profile = { name, email: auth.user.email, photo };
    await db.batch([
      db.prepare('INSERT INTO user_profiles (user_id, profile_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET profile_json = excluded.profile_json, updated_at = excluded.updated_at').bind(auth.user.id, JSON.stringify(profile), now()),
      db.prepare('UPDATE users SET name = ?, updated_at = ? WHERE id = ?').bind(name, now(), auth.user.id),
    ]);
    return response({ profile });
  }
  if (method === 'POST' && path === '/api/history') {
    const body = await bodyOf(request); const action = String(body.action ?? '').trim(); const details = String(body.details ?? '').trim();
    if (!action || action.length > 80 || details.length > 500) return error('Enter a valid activity description.');
    const businessId = String(body.businessId ?? auth.businessId);
    if (!(await ownsBusiness(db, auth, businessId))) return error('Business not found.', 404);
    await addHistory(db, auth, action, details, businessId);
    return response({ ok: true }, 201);
  }
  if (method === 'DELETE' && parts[0] === 'api' && parts[1] === 'businesses' && parts[3] === 'data') {
    const businessId = parts[2]; const kind = parts[4];
    if (!(await ownsBusiness(db, auth, businessId)) || !['Admin', 'Owner'].includes(auth.user.role)) return error('You do not have access to clear this business data.', 403);
    const body = await bodyOf(request);
    const password = String(body.password ?? '');
    if (!(await verifyActorPassword(db, auth, password))) return error('Incorrect password. Enter your account password to continue.', 401);
    if (kind === 'products') {
      await db.batch([
        db.prepare('DELETE FROM stock_batches WHERE business_id = ?').bind(businessId),
        db.prepare('DELETE FROM stock_movements WHERE business_id = ?').bind(businessId),
        db.prepare('DELETE FROM products WHERE business_id = ?').bind(businessId),
      ]);
    } else if (kind === 'sales' || kind === 'reports') {
      await db.prepare('DELETE FROM sales WHERE business_id = ?').bind(businessId).run();
    } else if (kind === 'history') {
      await db.prepare('DELETE FROM history WHERE business_id = ?').bind(businessId).run();
    } else if (kind === 'requests') {
      await db.prepare('DELETE FROM requests WHERE business_id = ?').bind(businessId).run();
    } else if (kind === 'all') {
      await db.batch([
        db.prepare('DELETE FROM stock_batches WHERE business_id = ?').bind(businessId),
        db.prepare('DELETE FROM stock_movements WHERE business_id = ?').bind(businessId),
        db.prepare('DELETE FROM products WHERE business_id = ?').bind(businessId),
        db.prepare('DELETE FROM sales WHERE business_id = ?').bind(businessId),
        db.prepare('DELETE FROM history WHERE business_id = ?').bind(businessId),
        db.prepare('DELETE FROM requests WHERE business_id = ?').bind(businessId),
        db.prepare("UPDATE businesses SET categories_json = '[]' WHERE id = ?").bind(businessId),
      ]);
    } else return error('Choose a supported data collection.');
    if (kind !== 'history' && kind !== 'all') await addHistory(db, auth, 'DATA_CLEARED', kind, businessId);
    return response({ ok: true });
  }
  if (method === 'GET' && path === '/api/reports') return buildReport(db, auth.businessId, url.searchParams.get('period') ?? 'week', Number(url.searchParams.get('offset') ?? 0));
  if (method === 'GET' && path === '/api/reports/best-day') return buildBestDay(db, auth.businessId, url.searchParams.get('range') ?? '30');
  return error('Not found.', 404);
}

async function handleOwner(request: Request, env: Env, parts: string[], path: string, method: string): Promise<Response> {
  const db = env.DB;
  const verifyOwnerCode = (received: string): boolean => {
    if (!env.OWNER_ACCESS_CODE) return false;
    const encoder = new TextEncoder();
    const expected = encoder.encode(env.OWNER_ACCESS_CODE);
    const supplied = encoder.encode(received);
    let difference = expected.length ^ supplied.length;
    for (let i = 0; i < Math.max(expected.length, supplied.length); i++) {
      difference |= (expected[i] ?? 0) ^ (supplied[i] ?? 0);
    }
    return difference === 0;
  };
  const verifyOwnerPin = (received: string): boolean => {
    if (!env.OWNER_VIEW_PIN) return false;
    return constantTimeEqual(env.OWNER_VIEW_PIN, received);
  };
  if (method === 'GET' && path === '/api/owner/verify-pin') {
    if (!env.OWNER_VIEW_PIN) return error('Admin gate is not configured.', 503);
    const pinToken = String(request.headers.get('x-owner-pin-token') ?? '').trim();
    const verified = await verifyOwnerPinSession(db, pinToken);
    if (!verified) return error('Verification required.', 401);
    return response({ ok: true, expiresAt: verified.expiresAt });
  }
  if (method === 'POST' && path === '/api/owner/verify-pin') {
    if (!env.OWNER_VIEW_PIN) return error('Admin gate is not configured.', 503);
    const pinRateKey = loginRateKey(request, 'owner-view-pin');
    const lockedMs = await checkLoginLockout(db, pinRateKey);
    if (lockedMs > 0) {
      return error(`Too many incorrect attempts. Try again in ${formatWaitDuration(lockedMs)}.`, 429);
    }
    const body = await bodyOf(request);
    const received = String(body.pin ?? '').trim();
    if (!/^\d{6}$/.test(received) || !verifyOwnerPin(received)) {
      const fail = await recordLoginFailure(db, pinRateKey, {
        windowMs: OWNER_PIN_WINDOW_MS,
        maxFailures: OWNER_PIN_MAX_FAILURES,
        lockoutMs: OWNER_PIN_LOCKOUT_MS,
      });
      if (fail.lockedMs > 0) {
        return error(`Too many incorrect attempts. Locked for ${formatWaitDuration(fail.lockedMs)}.`, 429);
      }
      return error(`Incorrect 6-digit code. ${fail.remaining} attempt${fail.remaining === 1 ? '' : 's'} remaining.`, 401);
    }
    await clearLoginFailures(db, pinRateKey);
    await ensureOwnerPinSessionsTable(db);
    const pinToken = newToken();
    const expiresAt = new Date(Date.now() + OWNER_PIN_SESSION_TTL_MS).toISOString();
    await db.prepare('INSERT INTO owner_pin_sessions (token_hash, created_at, expires_at) VALUES (?, ?, ?)').bind(await digestToken(pinToken), now(), expiresAt).run();
    return response({ ok: true, pinToken, expiresAt });
  }
  if (method === 'POST' && path === '/api/owner/login') {
    if (!env.OWNER_ACCESS_CODE) return error('Owner console is not configured.', 503);
    const ownerRateKey = loginRateKey(request, 'owner-login');
    const lockedMs = await checkLoginLockout(db, ownerRateKey);
    if (lockedMs > 0) {
      return error(`Too many failed attempts. Try again in ${formatWaitDuration(lockedMs)}.`, 429);
    }
    const body = await bodyOf(request);
    if (env.OWNER_VIEW_PIN) {
      const pinToken = String(body.pinToken ?? request.headers.get('x-owner-pin-token') ?? '').trim();
      const verifiedPin = await verifyOwnerPinSession(db, pinToken);
      if (!verifiedPin) return error('6-digit verification is required first.', 401);
    }
    const received = String(body.accessCode ?? '');
    if (!verifyOwnerCode(received)) {
      const fail = await recordLoginFailure(db, ownerRateKey);
      if (fail.lockedMs > 0) {
        return error(`Too many failed attempts. Try again in ${formatWaitDuration(fail.lockedMs)}.`, 429);
      }
      return error('Incorrect owner access code.', 401);
    }
    await clearLoginFailures(db, ownerRateKey);
    const token = newToken(); const expiresAt = new Date(Date.now() + 30 * 60000).toISOString();
    await db.prepare('INSERT INTO owner_sessions (token_hash, created_at, expires_at) VALUES (?, ?, ?)').bind(await digestToken(token), now(), expiresAt).run();
    return response({ token, expiresAt });
  }
  const session = await ownerSession(request, env);
  if (method === 'POST' && path === '/api/owner/logout') {
    const token = tokenFrom(request); if (token) await db.prepare('DELETE FROM owner_sessions WHERE token_hash = ?').bind(await digestToken(token)).run();
    const pinToken = String(request.headers.get('x-owner-pin-token') ?? '').trim();
    if (pinToken) {
      await ensureOwnerPinSessionsTable(db);
      await db.prepare('DELETE FROM owner_pin_sessions WHERE token_hash = ?').bind(await digestToken(pinToken)).run();
    }
    return response({ ok: true });
  }
  if (!('token' in session)) return session;
  if (method === 'GET' && path === '/api/owner/me') return response({ ok: true, expiresAt: session.expiresAt });
  if (method === 'GET' && path === '/api/owner/businesses') {
    const result = await db.prepare('SELECT id, name, accent, created_at FROM businesses ORDER BY sort_order, created_at, name').all<Row>();
    return response({ businesses: (result.results ?? []).map((row) => ({ id: String(row.id), name: String(row.name), accent: String(row.accent ?? ''), createdAt: String(row.created_at ?? '') })) });
  }
  if (method === 'GET' && path === '/api/owner/accounts') {
    const result = await db.prepare("SELECT * FROM users WHERE role <> 'Admin' ORDER BY created_at DESC").all<Row>();
    return response({ accounts: (result.results ?? []).map((row) => publicUser(mapUser(row))) });
  }
  if (method === 'POST' && path === '/api/owner/business-owners') return createBusinessOwner(request, env);
  if (parts[0] === 'api' && parts[1] === 'owner' && parts[2] === 'accounts' && parts[3] && parts[4] === 'password-reset' && method === 'POST') return resetOwnerManagedAccountPassword(request, env, parts[3]);
  if (parts[0] === 'api' && parts[1] === 'owner' && parts[2] === 'accounts' && parts[3] && parts[4] === 'delete' && method === 'POST') {
    if (!env.OWNER_ACCESS_CODE) return error('Owner console is not configured.', 503);
    const body = await bodyOf(request);
    const received = String(body.accessCode ?? '');
    if (!received || !verifyOwnerCode(received)) return error('Incorrect Admin Panel access code.', 401);
    const targetId = parts[3];
    const target = await db.prepare('SELECT * FROM users WHERE id = ?').bind(targetId).first<Row>();
    if (!target) return error('Account could not be found.', 404);
    if (String(target.role ?? '') === 'Admin') return error('Team Admin accounts cannot be deleted from Account Monitoring.', 403);
    await db.batch([
      db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(targetId),
      db.prepare('DELETE FROM user_profiles WHERE user_id = ?').bind(targetId),
      db.prepare('DELETE FROM users WHERE id = ?').bind(targetId),
    ]);
    return response({ ok: true, deletedId: targetId, username: String(target.username ?? '') });
  }
  if (parts[0] === 'api' && parts[1] === 'owner' && parts[2] === 'accounts' && parts[3] && method === 'PATCH') return updateOwnerManagedAccount(request, env, parts[3]);
  if (method === 'GET' && path === '/api/owner/admins') {
    const result = await db.prepare("SELECT * FROM users WHERE role = 'Admin' ORDER BY name COLLATE NOCASE").all<Row>();
    return response({ admins: (result.results ?? []).map((row) => publicUser(mapUser(row))) });
  }
  if (method === 'POST' && path === '/api/owner/admins') return createAdmin(request, env);
  if (parts[0] === 'api' && parts[1] === 'owner' && parts[2] === 'admins' && parts[3] && method === 'PATCH') return setAdminActive(request, env, parts[3]);
  if (parts[0] === 'api' && parts[1] === 'owner' && parts[2] === 'admins' && parts[4] === 'password-reset' && method === 'POST') return resetAdminPassword(request, env, parts[3]);
  return error('Not found.', 404);
}

async function createBusinessOwner(request: Request, env: Env): Promise<Response> {
  const db = env.DB; const body = await bodyOf(request);
  const username = String(body.username ?? '').trim(); const name = String(body.name ?? '').trim();
  const email = String(body.email ?? '').trim().toLowerCase(); const password = String(body.password ?? '');
  const businessName = String(body.businessName ?? '').trim();
  const businessType = normalizeBusinessType(body.businessType);
  if (!/^\S{3,20}$/.test(username)) return error('Username must be 3 to 20 characters with no spaces.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return error('Enter a valid email address.');
  if (password.length < 8) return error('Password must be at least 8 characters.');
  if (!name) return error("Enter the account holder's name.");
  if (businessName.length < 2 || businessName.length > 40) return error('Business names must be 2 to 40 characters.');
  const businessId = `${businessName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${id().slice(0, 6)}`;
  const userId = id(); const timestamp = now();
  const business = { id: businessId, name: businessName, businessType, accent: '', sortOrder: 0, createdAt: timestamp, categories: [], preferences: { compactCards: false, lowStockThreshold: 5, businessType } };
  const user = { id: userId, username, name, email, role: 'Owner', active: true, businessIds: [businessId] };
  try {
    await db.batch([
      db.prepare('INSERT INTO businesses (id, name, name_key, accent, sort_order, created_at, categories_json, preferences_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(businessId, businessName, businessName.toLowerCase(), '', 0, timestamp, '[]', JSON.stringify(business.preferences)),
      db.prepare('INSERT INTO users (id, username, username_key, name, email, email_key, password_hash, role, active, business_ids_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)').bind(userId, username, username.toLowerCase(), name, email, email, await hashPassword(password), 'Owner', JSON.stringify([businessId]), timestamp, timestamp),
    ]);
  } catch { return error('That username, email, or business name is already in use.'); }
  const history = { id: id(), businessId, userId: 'owner-console', userName: 'Town Mart Team', role: 'Admin', action: 'ACCOUNT_CREATED', details: `${username} · Business Owner`, timestamp };
  await db.prepare('INSERT INTO history (id, business_id, timestamp, payload_json) VALUES (?, ?, ?, ?)').bind(history.id, businessId, timestamp, JSON.stringify(history)).run();
  return response({ account: { ...user, uid: userId }, business }, 201);
}

async function updateOwnerManagedAccount(request: Request, env: Env, userId: string): Promise<Response> {
  const db = env.DB; const row = await db.prepare("SELECT * FROM users WHERE id = ? AND role <> 'Admin'").bind(userId).first<Row>();
  if (!row) return error('Account could not be found.', 404);
  const body = await bodyOf(request); const active = body.active === true;
  await db.prepare('UPDATE users SET active = ?, updated_at = ? WHERE id = ?').bind(active ? 1 : 0, now(), userId).run();
  const user = await userById(db, userId);
  return response({ account: user && publicUser(user), user: user && publicUser(user) });
}
async function resetOwnerManagedAccountPassword(request: Request, env: Env, userId: string): Promise<Response> {
  const db = env.DB; const body = await bodyOf(request); const password = String(body.password ?? '');
  if (password.length < 8) return error('Password must be at least 8 characters.');
  const row = await db.prepare("SELECT username FROM users WHERE id = ? AND role <> 'Admin'").bind(userId).first<Row>();
  if (!row) return error('Account could not be found.', 404);
  await db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').bind(await hashPassword(password), now(), userId).run();
  return response({ ok: true });
}

async function createStaffUser(request: Request, env: Env, auth: Auth): Promise<Response> {
  const db = env.DB; if (!can(auth.user, 'account.create')) return error("You don't have access to create accounts.", 403);
  const body = await bodyOf(request); const username = String(body.username ?? '').trim(); const name = String(body.name ?? '').trim(); const email = String(body.email ?? '').trim(); const password = String(body.password ?? '');
  const role = body.role === 'Manager' ? 'Manager' : body.role === 'Owner' && auth.user.role === 'Admin' ? 'Owner' : 'Staff';
  const rawIds = Array.isArray(body.businessIds) ? body.businessIds.map(String) : [];
  const businessIds = [...new Set(rawIds)];
  if (!/^\S{3,20}$/.test(username)) return error('Username must be 3 to 20 characters with no spaces.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return error('Enter a valid email address.');
  if (password.length < 8) return error('Password must be at least 8 characters.');
  if (!name) return error("Enter the account holder's name.");
  if (!businessIds.length || businessIds.some((businessId) => !auth.user.businessIds.includes(businessId) && auth.user.role !== 'Admin')) return error('Assign this account to a business you manage.');
  const result = await db.prepare(`SELECT id FROM businesses WHERE id IN (${businessIds.map(() => '?').join(',')})`).bind(...businessIds).all<{ id: string }>();
  if ((result.results ?? []).length !== businessIds.length) return error('Assign this account to at least one valid business.');
  const userId = id();
  try { await db.prepare('INSERT INTO users (id, username, username_key, name, email, email_key, password_hash, role, active, business_ids_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)').bind(userId, username, username.toLowerCase(), name, email, email.toLowerCase(), await hashPassword(password), role, JSON.stringify(businessIds), now(), now()).run(); }
  catch { return error('That username or email is already in use.'); }
  await addHistory(db, auth, 'ACCOUNT_CREATED', `${username} · ${role}`);
  const user = await userById(db, userId);
  return response({ user: user && publicUser(user), account: user && publicUser(user) }, 201);
}
async function setUserActive(request: Request, env: Env, auth: Auth, idValue: string): Promise<Response> {
  if (!can(auth.user, 'account.manage')) return error("You don't have access to manage accounts.", 403);
  const row = await env.DB.prepare("SELECT * FROM users WHERE id = ? AND role <> 'Admin'").bind(idValue).first<Row>();
  if (!row) return error('Account could not be found.', 404);
  const target = mapUser(row);
  if (auth.user.role === 'Owner' && (!target.businessIds.length || target.businessIds.some((businessId) => !auth.user.businessIds.includes(businessId)))) return error('You can only manage accounts assigned to your businesses.', 403);
  const body = await bodyOf(request);
  const active = 'active' in body ? body.active === true : target.active;
  const name = 'name' in body ? String(body.name ?? '').trim() : target.name;
  if (!name) return error("Enter the account holder's name.");

  const username = 'username' in body ? String(body.username ?? '').trim() : target.username;
  if (!/^\S{3,20}$/.test(username)) return error('Username must be 3 to 20 characters with no spaces.');
  if (username.toLowerCase() === 'admintm') return error('That username is reserved.');

  const email = 'email' in body ? String(body.email ?? '').trim() : target.email;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return error('Enter a valid email address.');

  let role = target.role;
  if ('role' in body && target.role !== 'Owner') {
    role = body.role === 'Manager' ? 'Manager' : 'Staff';
  }

  let businessIds = target.businessIds;
  if (Array.isArray(body.businessIds) && (auth.user.role === 'Admin' || auth.user.role === 'Owner')) {
    businessIds = [...new Set(body.businessIds.map(String).filter(Boolean))];
    if (!businessIds.length) return error('Assign this account to at least one business.');
    if (auth.user.role === 'Owner' && businessIds.some((businessId) => !auth.user.businessIds.includes(businessId))) {
      return error('You can only assign staff to businesses you manage.', 403);
    }
    const valid = await env.DB.prepare(`SELECT id FROM businesses WHERE id IN (${businessIds.map(() => '?').join(',')})`).bind(...businessIds).all<{ id: string }>();
    if ((valid.results ?? []).length !== businessIds.length) return error('One or more businesses do not exist.');
  }

  const usernameChanged = username.toLowerCase() !== target.username.toLowerCase();
  const emailChanged = email.toLowerCase() !== target.email.toLowerCase();
  if (usernameChanged) {
    const dupUser = await env.DB.prepare('SELECT id FROM users WHERE username_key = ? AND id <> ?').bind(username.toLowerCase(), idValue).first<Row>();
    if (dupUser) return error('That username is already in use.', 409);
  }
  if (emailChanged) {
    const dupEmail = await env.DB.prepare('SELECT id FROM users WHERE email_key = ? AND id <> ?').bind(email.toLowerCase(), idValue).first<Row>();
    if (dupEmail) return error('That email address is already in use.', 409);
  }

  const timestamp = now();
  try {
    await env.DB.prepare(
      'UPDATE users SET username = ?, username_key = ?, name = ?, email = ?, email_key = ?, role = ?, active = ?, business_ids_json = ?, updated_at = ? WHERE id = ?'
    ).bind(
      username,
      username.toLowerCase(),
      name,
      email,
      email.toLowerCase(),
      role,
      active ? 1 : 0,
      JSON.stringify(businessIds),
      timestamp,
      idValue
    ).run();
  } catch {
    return error('That username or email is already in use.', 409);
  }

  // Keep user_profiles in sync so /api/auth/me and Staff Settings reflect updated name/email immediately.
  const profileRow = await env.DB.prepare('SELECT profile_json FROM user_profiles WHERE user_id = ?').bind(idValue).first<{ profile_json: string }>();
  if (profileRow) {
    const existingProfile = json<Record<string, unknown>>(profileRow.profile_json, {});
    const syncedProfile = { ...existingProfile, name, email };
    await env.DB.prepare('UPDATE user_profiles SET profile_json = ?, updated_at = ? WHERE user_id = ?')
      .bind(JSON.stringify(syncedProfile), timestamp, idValue)
      .run();
  }

  // If active sessions point to a business that was revoked, move them to the first allowed business.
  if (businessIds.length) {
    const placeholders = businessIds.map(() => '?').join(',');
    await env.DB.prepare(
      `UPDATE sessions SET active_business_id = ? WHERE user_id = ? AND (active_business_id IS NULL OR active_business_id NOT IN (${placeholders}))`
    ).bind(businessIds[0], idValue, ...businessIds).run();
  }

  const isStatusOnly = 'active' in body && !('name' in body) && !('username' in body) && !('email' in body) && !('role' in body) && !('businessIds' in body);
  if (isStatusOnly) {
    await addHistory(env.DB, auth, active ? 'ACCOUNT_ENABLED' : 'ACCOUNT_DISABLED', username);
  } else {
    await addHistory(env.DB, auth, 'ACCOUNT_UPDATED', `${username} · ${role}`);
  }
  const user = await userById(env.DB, idValue);
  return response({ account: user && publicUser(user), user: user && publicUser(user) });
}
async function deleteStaffUser(request: Request, env: Env, auth: Auth, idValue: string): Promise<Response> {
  if (!can(auth.user, 'account.manage')) return error("You don't have access to delete accounts.", 403);
  if (idValue === auth.user.id) return error('You cannot delete your own account.', 400);
  const body = await bodyOf(request);
  const password = String(body.password ?? '');
  if (!(await verifyActorPassword(env.DB, auth, password))) {
    return error('Incorrect password. Enter your account password to delete this staff account.', 401);
  }
  const row = await env.DB.prepare("SELECT * FROM users WHERE id = ? AND role <> 'Admin'").bind(idValue).first<Row>();
  if (!row) return error('Account could not be found.', 404);
  const target = mapUser(row);
  if (auth.user.role === 'Owner') {
    if (!['Staff', 'Manager'].includes(target.role)) return error('You can only delete staff accounts.', 403);
    if (!target.businessIds.length || target.businessIds.some((businessId) => !auth.user.businessIds.includes(businessId))) {
      return error('You can only delete staff assigned to your own businesses.', 403);
    }
  }
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(idValue),
    env.DB.prepare('DELETE FROM user_profiles WHERE user_id = ?').bind(idValue),
    env.DB.prepare('DELETE FROM password_reset_codes WHERE user_id = ?').bind(idValue),
    env.DB.prepare('DELETE FROM users WHERE id = ?').bind(idValue),
  ]);
  await addHistory(env.DB, auth, 'ACCOUNT_DELETED', `${target.username} · ${target.role}`);
  return response({ ok: true });
}
async function resetUserPassword(request: Request, env: Env, auth: Auth, idValue: string): Promise<Response> {
  if (!can(auth.user, 'account.manage')) return error("You don't have access to reset passwords.", 403);
  const body = await bodyOf(request); const password = String(body.password ?? '');
  if (password.length < 8) return error('Password must be at least 8 characters.');
  const row = await env.DB.prepare("SELECT username FROM users WHERE id = ? AND role <> 'Admin'").bind(idValue).first<Row>();
  if (!row) return error('Account could not be found.', 404);
  await env.DB.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').bind(await hashPassword(password), now(), idValue).run();
  await addHistory(env.DB, auth, 'PASSWORD_RESET', String(row.username));
  return response({ ok: true });
}
async function createAdmin(request: Request, env: Env): Promise<Response> {
  const db = env.DB; const body = await bodyOf(request); const username = String(body.username ?? '').trim(); const name = String(body.name ?? '').trim(); const email = String(body.email ?? '').trim(); const password = String(body.password ?? '');
  const businesses = Array.isArray(body.businessIds) ? [...new Set(body.businessIds.map(String))] : [];
  if (!/^\S{3,20}$/.test(username)) return error('Username must be 3 to 20 characters with no spaces.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return error('Enter a valid email address.');
  if (password.length < 8 || !name) return error('Enter a name and a password of at least 8 characters.');
  if (businesses.length) {
    const valid = await db.prepare(`SELECT id FROM businesses WHERE id IN (${businesses.map(() => '?').join(',')})`).bind(...businesses).all<{ id: string }>();
    if ((valid.results ?? []).length !== businesses.length) return error('One or more businesses do not exist.');
  }
  const userId = id();
  try { await db.prepare('INSERT INTO users (id, username, username_key, name, email, email_key, password_hash, role, active, business_ids_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, \'Admin\', 1, ?, ?, ?)').bind(userId, username, username.toLowerCase(), name, email, email.toLowerCase(), await hashPassword(password), JSON.stringify(businesses), now(), now()).run(); }
  catch { return error('That username or email is already in use.'); }
  const admin = await userById(db, userId);
  return response({ admin: admin && publicUser(admin) }, 201);
}
async function setAdminActive(request: Request, env: Env, adminId: string): Promise<Response> {
  const row = await env.DB.prepare("SELECT * FROM users WHERE id = ? AND role = 'Admin'").bind(adminId).first<Row>();
  if (!row) return error('Admin account not found.', 404);
  const body = await bodyOf(request); const active = body.active === true;
  if (!active) {
    const count = await env.DB.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'Admin' AND active = 1").first<{ count: number }>();
    if (Number(count?.count ?? 0) <= 1) return error('At least one active admin account is required.');
  }
  await env.DB.prepare('UPDATE users SET active = ?, updated_at = ? WHERE id = ?').bind(active ? 1 : 0, now(), adminId).run();
  const admin = await userById(env.DB, adminId);
  return response({ admin: admin && publicUser(admin) });
}
async function resetAdminPassword(request: Request, env: Env, adminId: string): Promise<Response> {
  const body = await bodyOf(request); const password = String(body.password ?? '');
  if (password.length < 8) return error('Password must be at least 8 characters.');
  const result = await env.DB.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ? AND role = 'Admin'").bind(await hashPassword(password), now(), adminId).run();
  return result.meta.changes ? response({ ok: true }) : error('Admin account not found.', 404);
}

async function createDefectReport(db: D1Database, auth: Auth, productName: string, quantity: number, defectDescription: string, expiryDate = ''): Promise<void> {
  if (!auth.businessId) return;
  const timestamp = now();
  const cleanDesc = String(defectDescription || '').trim().slice(0, 200);
  const batchText = `${quantity} unit${quantity === 1 ? '' : 's'}${expiryDate ? ` · exp ${expiryDate}` : ''}`;
  const details = `${productName} (Batch: ${batchText})${cleanDesc ? ` — ${cleanDesc}` : ' — Marked as broken/defective'}`;
  const recent = await db.prepare("SELECT payload_json, created_at FROM requests WHERE business_id = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 5").bind(auth.businessId).all<{ payload_json: string; created_at: string }>();
  const nowMs = Date.now();
  const alreadyReported = (recent.results ?? []).some((row) => {
    const p = json<Row>(row.payload_json, {});
    const ageMs = Math.abs(nowMs - new Date(String(row.created_at || 0)).getTime());
    return String(p.type ?? '') === 'Defect' && String(p.product ?? '') === details && Number.isFinite(ageMs) && ageMs < 15000;
  });
  if (alreadyReported) return;
  const requestId = id();
  const countRow = await db.prepare('SELECT COUNT(*) AS count FROM requests WHERE business_id = ?').bind(auth.businessId).first<{ count: number }>();
  const record: Row = {
    id: requestId,
    businessId: auth.businessId,
    userId: auth.user.id,
    userName: auth.user.name || auth.user.username,
    name: auth.user.name || auth.user.username,
    type: 'Defect',
    product: details,
    details,
    quantity: Math.max(1, Number(quantity || 1)),
    status: 'pending',
    date: timestamp,
    queueNumber: Number(countRow?.count ?? 0) + 1,
  };
  await db.prepare('INSERT INTO requests (id, business_id, status, created_at, payload_json) VALUES (?, ?, ?, ?, ?)')
    .bind(requestId, auth.businessId, 'pending', timestamp, JSON.stringify(record))
    .run();
}
async function createProduct(request: Request, env: Env, auth: Auth): Promise<Response> {
  if (!can(auth.user, 'product.add')) return error("You don't have access to add products.", 403);
  const db = env.DB; const body = await bodyOf(request); const name = String(body.name ?? '').trim(); const category = String(body.category ?? '').trim(); const price = Number(body.price); const quantity = Number(body.quantity); const expiryDate = String(body.expiryDate ?? '');
  if (!name || !category || !Number.isFinite(price) || price < 0 || price > 1000000 || !Number.isInteger(quantity) || quantity < 0 || quantity > 100000 || (quantity > 0 && expiryDate && expiryDate < new Date().toISOString().slice(0, 10))) return error('Check the product name, category, price, and stock amount.');
  const productId = String(body.id ?? id()); const timestamp = now(); const barcode = String(body.barcode ?? '').trim();
  const catalogListed = body.catalogListed !== false; const checkoutQuantity = catalogListed ? quantity : 0;
  const subCategory = String(body.subCategory ?? '').trim();
  const lowStockThreshold = Number.isInteger(Number(body.lowStockThreshold)) && Number(body.lowStockThreshold) >= 0 ? Number(body.lowStockThreshold) : 5;
  const isEggProduct = Boolean(body.isEggProduct);
  const eggsPerTray = isEggProduct ? Math.max(1, Math.min(1000, Math.floor(Number(body.eggsPerTray) || 30))) : 0;
  const eggPriceRaw = isEggProduct && Number(body.eggPrice) > 0 ? Number(body.eggPrice) : 0;
  const eggPrice = isEggProduct ? (eggPriceRaw > 0 ? eggPriceRaw : Math.round((price / Math.max(1, eggsPerTray)) * 100) / 100) : 0;
  const eggPriceCents = isEggProduct ? Math.max(1, Math.round(eggPrice * 100)) : 0;
  const isPowderProduct = !isEggProduct && Boolean(body.isPowderProduct);
  const rawUnit = String(body.measurementUnit ?? 'g').trim();
  const measurementUnit = isPowderProduct ? (ALLOWED_SCALE_UNITS.includes(rawUnit) ? rawUnit : 'g') : '';
  const unitAmount = isPowderProduct ? Math.max(0.01, Math.min(1000000, Number(body.unitAmount) || 0)) : 0;
  const checkoutDeduction = isPowderProduct && Number(body.checkoutDeduction) > 0 ? Math.min(unitAmount || 1000000, Number(body.checkoutDeduction)) : 0;
  const hasDefect = Boolean(body.hasDefect);
  const defectType = hasDefect ? String(body.defectType ?? '').trim().slice(0, 60) : '';
  const defectAction = hasDefect ? String(body.defectAction ?? '').trim().slice(0, 40) : '';
  const defectRecommendedAction = hasDefect ? String(body.defectRecommendedAction ?? '').trim().slice(0, 80) : '';
  const defectDescription = hasDefect ? String(body.defectDescription ?? '').trim().slice(0, 200) : '';
  const defectUnitType = hasDefect ? String(body.defectUnitType ?? 'stock').trim() : 'stock';
  const defectQtyRaw = hasDefect ? Math.max(0, Number(body.defectQuantity ?? 0) || 0) : 0;
  const reducesStockAction = hasDefect && ['Dispose', 'Return', 'Set Aside'].includes(defectAction) && defectQtyRaw > 0;

  let effectiveQuantity = quantity;
  let totalEggs = isEggProduct ? quantity * eggsPerTray : 0;
  let remainingInOpenUnit = isPowderProduct && quantity > 0 ? unitAmount : 0;
  let setAsideQuantity = 0;
  let setAsideEggs = 0;
  let setAsideAmount = 0;

  if (reducesStockAction) {
    if (isEggProduct && defectUnitType === 'eggs') {
      const removedEggs = Math.min(totalEggs, Math.floor(defectQtyRaw));
      totalEggs = Math.max(0, totalEggs - removedEggs);
      effectiveQuantity = totalEggs > 0 ? Math.ceil(totalEggs / eggsPerTray) : 0;
      if (defectAction === 'Set Aside') setAsideEggs = removedEggs;
    } else if (isPowderProduct && defectUnitType === 'scale' && unitAmount > 0) {
      const totalAmt = quantity * unitAmount;
      const removedAmt = Math.min(totalAmt, Math.round(defectQtyRaw * 1000) / 1000);
      const nextAmt = Math.max(0, Math.round((totalAmt - removedAmt) * 1000) / 1000);
      effectiveQuantity = nextAmt > 0 ? Math.ceil(nextAmt / unitAmount) : 0;
      const rem = Math.round((nextAmt % unitAmount) * 1000) / 1000;
      remainingInOpenUnit = nextAmt === 0 ? 0 : (rem > 0 ? rem : unitAmount);
      if (defectAction === 'Set Aside') setAsideAmount = removedAmt;
    } else {
      const removedUnits = Math.min(quantity, Math.floor(defectQtyRaw));
      effectiveQuantity = Math.max(0, quantity - removedUnits);
      if (isEggProduct) totalEggs = effectiveQuantity * eggsPerTray;
      if (isPowderProduct) remainingInOpenUnit = effectiveQuantity > 0 ? unitAmount : 0;
      if (defectAction === 'Set Aside') setAsideQuantity = removedUnits;
    }
  }

  const finalCheckoutQuantity = catalogListed ? effectiveQuantity : 0;
  const displayEggs = isEggProduct ? (catalogListed ? totalEggs : 0) : 0;
  const keepDefectFlag = hasDefect && !(defectAction === 'Dispose' && defectQtyRaw > 0);
  const initialBatch = effectiveQuantity
    ? [{ id: id(), quantity: effectiveQuantity, expiryDate, receivedAt: timestamp, ...(keepDefectFlag ? { hasDefect: true, defectType, defectAction, defectDescription } : {}) }]
    : [];
  const record: Row = {
    id: productId, businessId: auth.businessId, name, category, subCategory, store: String(body.store ?? ''),
    emoji: String(body.emoji ?? ''), photo: String(body.photo ?? ''), barcode,
    hasDefect: keepDefectFlag, defectType: keepDefectFlag ? defectType : '', defectAction: keepDefectFlag ? defectAction : '', defectRecommendedAction: keepDefectFlag ? defectRecommendedAction : '', defectDescription: keepDefectFlag ? defectDescription : '',
    setAsideQuantity, setAsideEggs, setAsideAmount,
    isEggProduct, eggsPerTray, eggPrice, eggPriceCents, totalEggs, displayEggs,
    isPowderProduct, measurementUnit, unitAmount, remainingInOpenUnit, checkoutDeduction,
    price, quantity: effectiveQuantity, catalogListed, checkoutQuantity: finalCheckoutQuantity,
    priceCents: Math.round(price * 100), createdAt: timestamp, lastStockUpdateAt: effectiveQuantity ? timestamp : '',
    batches: initialBatch, lowStockThreshold,
  };
  try {
    const statements = [db.prepare('INSERT INTO products (id, business_id, name, name_key, barcode_key, quantity, checkout_quantity, payload_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(productId, auth.businessId, name, name.toLowerCase(), barcode.toLowerCase(), effectiveQuantity, finalCheckoutQuantity, JSON.stringify(record), timestamp, timestamp)];
    if (effectiveQuantity) {
      const batchId = String((record.batches as Row[])[0].id);
      statements.push(db.prepare('INSERT INTO stock_batches (id, product_id, business_id, expiry_date, received_at, quantity) VALUES (?, ?, ?, ?, ?, ?)').bind(batchId, productId, auth.businessId, expiryDate, timestamp, effectiveQuantity));
      const movementId = id();
      const movement = { id: movementId, businessId: auth.businessId, itemId: productId, direction: 'IN', quantity: effectiveQuantity, userId: auth.user.id, userName: auth.user.name, role: auth.user.role, timestamp };
      statements.push(db.prepare('INSERT INTO stock_movements (id, business_id, item_id, timestamp, payload_json) VALUES (?, ?, ?, ?, ?)').bind(movementId, auth.businessId, productId, timestamp, JSON.stringify(movement)));
    }
    statements.push(db.prepare('UPDATE businesses SET categories_json = json_insert(categories_json, \'$[#]\', ?) WHERE id = ? AND json_array_length(categories_json) >= 0 AND NOT EXISTS (SELECT 1 FROM json_each(categories_json) WHERE value = ?)').bind(category, auth.businessId, category));
    await db.batch(statements);
  } catch { return error('A product with this name or barcode already exists.'); }
  const extraDetail = isEggProduct
    ? ` (${totalEggs} eggs · ${eggsPerTray}/tray)`
    : isPowderProduct
      ? ` (${unitAmount}${measurementUnit}/stock${checkoutDeduction ? ` · ${checkoutDeduction}${measurementUnit}/use` : ''})`
      : '';
  const defectSummary = hasDefect
    ? ` · ${defectType || 'Defective'}${defectAction ? ` [${defectAction}${defectQtyRaw > 0 ? `: ${defectQtyRaw} ${defectUnitType === 'eggs' ? 'eggs' : defectUnitType === 'scale' ? measurementUnit : 'stock'}` : ''}]` : ''}${defectDescription ? `: ${defectDescription}` : ''}`
    : '';
  await addHistory(db, auth, 'PRODUCT_ADDED', `${name} · ${effectiveQuantity} units${extraDetail}${effectiveQuantity && expiryDate ? ` · expires ${expiryDate}` : ''}${defectSummary}`);
  if (hasDefect) await createDefectReport(db, auth, name, defectQtyRaw || effectiveQuantity || 1, `${defectType ? `${defectType}` : 'Defective'}${defectAction ? ` (${defectAction})` : ''}${defectDescription ? `: ${defectDescription}` : ''}`, expiryDate);
  return response({ product: record }, 201);
}
async function editProduct(request: Request, env: Env, auth: Auth, productId: string): Promise<Response> {
  if (!can(auth.user, 'product.edit')) return error("You don't have access to edit products.", 403);
  const db = env.DB; const row = await db.prepare('SELECT * FROM products WHERE id = ? AND business_id = ?').bind(productId, auth.businessId).first<Row>();
  if (!row) return error('Product could not be found.', 404);
  const record = json<Row>(row.payload_json, {}); const body = await bodyOf(request);
  const name = String(body.name ?? record.name ?? '').trim(); const price = Number(body.price ?? record.price);
  if (!name || !Number.isFinite(price) || price < 0 || price > 1000000) return error('Enter a product name and valid price.');
  for (const field of ['category', 'subCategory', 'store', 'emoji', 'photo', 'barcode', 'lowStockThreshold', 'isEggProduct', 'eggsPerTray', 'eggPrice', 'eggPriceCents', 'isPowderProduct', 'measurementUnit', 'unitAmount', 'checkoutDeduction', 'defectType', 'defectAction', 'defectRecommendedAction', 'setAsideQuantity', 'setAsideEggs', 'setAsideAmount']) if (field in body) record[field] = body[field];
  if (record.isEggProduct && 'eggPrice' in body) {
    const ep = Number(body.eggPrice || 0);
    record.eggPrice = ep > 0 ? ep : Math.round((price / Math.max(1, Number(record.eggsPerTray || 30))) * 100) / 100;
    record.eggPriceCents = Math.max(1, Math.round(Number(record.eggPrice) * 100));
  }
  const prevHasDefect = Boolean(record.hasDefect);
  const prevDefectDesc = String(record.defectDescription ?? '');
  if ('hasDefect' in body) {
    record.hasDefect = Boolean(body.hasDefect);
    record.defectDescription = record.hasDefect ? String(body.defectDescription ?? record.defectDescription ?? '').trim().slice(0, 200) : '';
  } else if ('defectDescription' in body && record.hasDefect) {
    record.defectDescription = String(body.defectDescription ?? '').trim().slice(0, 200);
  }
  if ('catalogListed' in body) record.catalogListed = body.catalogListed === true;
  if ('checkoutQuantity' in body) {
    const checkoutQuantity = Number(body.checkoutQuantity);
    if (!Number.isInteger(checkoutQuantity) || checkoutQuantity < 0 || checkoutQuantity > Number(row.quantity)) return error('Enter a valid Products quantity.');
    record.checkoutQuantity = checkoutQuantity;
    record.catalogListed = checkoutQuantity > 0;
    if (record.isEggProduct) {
      const perTray = Math.max(1, Math.floor(Number(record.eggsPerTray || 30)));
      const totalEggs = Number(row.quantity) <= 0 ? 0 : Math.min(Number(row.quantity) * perTray, Math.max(0, Number(record.totalEggs ?? Number(row.quantity) * perTray)));
      record.totalEggs = totalEggs;
      record.displayEggs = checkoutQuantity <= 0 ? 0 : Math.min(totalEggs, checkoutQuantity * perTray);
    }
  }
  record.name = name; record.price = price; record.priceCents = Math.round(price * 100); record.barcode = String(record.barcode ?? '').trim();
  try { await db.prepare('UPDATE products SET name = ?, name_key = ?, barcode_key = ?, checkout_quantity = ?, payload_json = ?, updated_at = ? WHERE id = ? AND business_id = ?').bind(name, name.toLowerCase(), String(record.barcode).toLowerCase(), Number(record.checkoutQuantity ?? row.checkout_quantity), JSON.stringify(record), now(), productId, auth.businessId).run(); }
  catch { return error('A product with this name or barcode already exists.'); }
  await addHistory(db, auth, 'PRODUCT_EDITED', `${name}${record.hasDefect ? ` · Defective${record.defectDescription ? `: ${record.defectDescription}` : ''}` : ''}`);
  if (record.hasDefect && (!prevHasDefect || String(record.defectDescription ?? '') !== prevDefectDesc)) {
    await createDefectReport(db, auth, name, Number(row.quantity ?? 0), String(record.defectDescription ?? ''));
  }
  return response({ product: record });
}
async function publishProduct(request: Request, env: Env, auth: Auth, productId: string): Promise<Response> {
  if (!can(auth.user, 'product.publish')) return error("You don't have access to publish products.", 403);
  const db = env.DB; const row = await db.prepare('SELECT * FROM products WHERE id = ? AND business_id = ?').bind(productId, auth.businessId).first<Row>();
  if (!row) return error('Product could not be found.', 404);
  const record = json<Row>(row.payload_json, {}); record.checkoutQuantity = Number(row.quantity); record.catalogListed = true;
  if (record.isEggProduct) {
    const perTray = Math.max(1, Math.floor(Number(record.eggsPerTray || 30)));
    const qty = Math.max(0, Number(row.quantity));
    const totalEggs = qty <= 0 ? 0 : Math.min(qty * perTray, Math.max(0, Number(record.totalEggs ?? qty * perTray)));
    record.totalEggs = totalEggs;
    record.displayEggs = totalEggs;
  }
  await db.prepare('UPDATE products SET checkout_quantity = quantity, payload_json = ?, updated_at = ? WHERE id = ?').bind(JSON.stringify(record), now(), productId).run();
  await addHistory(db, auth, 'PRODUCT_PUBLISHED', `${record.name} added to checkout`);
  return response({ product: record });
}
async function removeProducts(request: Request, env: Env, auth: Auth, directIds?: string[]): Promise<Response> {
  if (!can(auth.user, 'product.delete')) return error("You don't have access to remove products.", 403);
  const ids = directIds ?? ((await bodyOf(request)).ids as unknown[] | undefined)?.map(String) ?? [];
  if (ids.length > 100) return error('Remove at most 100 products at once.');
  const removed: Row[] = [];
  for (const productId of ids) {
    const row = await env.DB.prepare('SELECT payload_json FROM products WHERE id = ? AND business_id = ?').bind(productId, auth.businessId).first<{ payload_json: string }>();
    if (!row) continue;
    removed.push(json(row.payload_json, {}));
  }
  if (removed.length) await env.DB.batch(removed.map((product) => env.DB.prepare('DELETE FROM products WHERE id = ? AND business_id = ?').bind(String(product.id), auth.businessId)));
  for (const product of removed) await addHistory(env.DB, auth, 'PRODUCT_DELETED', String(product.name ?? 'Product'));
  return response({ removed });
}
async function catalogMovement(request: Request, env: Env, auth: Auth, productId: string): Promise<Response> {
  if (!can(auth.user, 'product.edit')) return error("You don't have access to move product stock.", 403);
  const db = env.DB; const row = await db.prepare('SELECT * FROM products WHERE id = ? AND business_id = ?').bind(productId, auth.businessId).first<Row>();
  if (!row) return error('Product could not be found.', 404);
  const body = await bodyOf(request); const amount = Number(body.quantity); const direction = String(body.direction ?? '');
  if (!Number.isInteger(amount) || amount < 1 || amount > 100000 || !['TO_PRODUCTS', 'TO_INVENTORY'].includes(direction)) return error('Enter a valid stock transfer quantity.');
  const current = Number(row.quantity); const listed = Number(row.checkout_quantity); const available = direction === 'TO_PRODUCTS' ? current - listed : listed;
  if (amount > available) return error(`Only ${available} units are available in ${direction === 'TO_PRODUCTS' ? 'Inventory' : 'Products'}.`);
  const next = direction === 'TO_PRODUCTS' ? listed + amount : listed - amount;
  const record = await productFromRow(db, row); record.checkoutQuantity = next; record.catalogListed = next > 0;
  if (record.isEggProduct) {
    const perTray = Math.max(1, Math.floor(Number(record.eggsPerTray || 30)));
    const totalEggs = current <= 0 ? 0 : Math.min(current * perTray, Math.max(0, Number(record.totalEggs ?? current * perTray)));
    const curDisplayEggs = listed <= 0 ? 0 : Math.min(totalEggs, listed * perTray, Math.max(0, Number(record.displayEggs ?? listed * perTray)));
    const nextDisplayEggs = direction === 'TO_PRODUCTS'
      ? Math.min(totalEggs, next * perTray, curDisplayEggs + amount * perTray)
      : (next <= 0 ? 0 : Math.min(totalEggs, next * perTray, Math.max(0, curDisplayEggs - amount * perTray)));
    record.totalEggs = totalEggs;
    record.displayEggs = nextDisplayEggs;
  }
  await db.prepare('UPDATE products SET checkout_quantity = ?, payload_json = ?, updated_at = ? WHERE id = ?').bind(next, JSON.stringify(record), now(), productId).run();
  await addHistory(db, auth, direction === 'TO_PRODUCTS' ? 'MOVED_TO_PRODUCTS' : 'MOVED_TO_INVENTORY', `${record.name} · ${amount} units`);
  return response({ product: record });
}

function consumeBatches(source: Row[], amount: number): Row[] {
  let remaining = amount;
  const sorted = [...source].sort((a, b) => {
    const left = String(a.expiryDate ?? ''); const right = String(b.expiryDate ?? '');
    if (!left) return right ? 1 : 0;
    if (!right) return -1;
    return left.localeCompare(right);
  });
  return sorted.flatMap((batch) => {
    const quantity = Number(batch.quantity ?? 0); const used = Math.min(quantity, remaining); remaining -= used;
    const left = quantity - used; return left > 0 ? [{ ...batch, quantity: left }] : [];
  });
}
async function refreshProductPayload(db: D1Database, productId: string): Promise<Row | null> {
  const row = await db.prepare('SELECT * FROM products WHERE id = ?').bind(productId).first<Row>();
  if (!row) return null;
  const product = await productFromRow(db, row);
  await db.prepare('UPDATE products SET payload_json = ? WHERE id = ?').bind(JSON.stringify(product), productId).run();
  return product;
}
function movementRecord(auth: Auth, productId: string, direction: string, quantity: number, timestamp: string): Row {
  return { id: id(), businessId: auth.businessId, itemId: productId, direction, quantity, userId: auth.user.id, userName: auth.user.name || auth.user.username, role: auth.user.role, timestamp };
}
function stockBatchUpdates(db: D1Database, batches: Row[], productId: string, amount: number): D1PreparedStatement[] {
  let remaining = amount;
  const sorted = [...batches].sort((a, b) => {
    const left = String(a.expiryDate ?? ''); const right = String(b.expiryDate ?? '');
    if (!left) return right ? 1 : 0; if (!right) return -1; return left.localeCompare(right);
  });
  const statements: D1PreparedStatement[] = [];
  for (const batch of sorted) {
    if (remaining <= 0) break;
    const take = Math.min(Number(batch.quantity ?? 0), remaining); if (take <= 0) continue;
    statements.push(db.prepare('UPDATE stock_batches SET quantity = quantity - ? WHERE id = ? AND product_id = ?').bind(take, String(batch.id), productId));
    remaining -= take;
  }
  if (remaining > 0) throw new Error('Stock batch totals do not match current stock.');
  return statements;
}
async function stockMovement(request: Request, env: Env, auth: Auth, productId: string): Promise<Response> {
  if (!can(auth.user, 'stock.add')) return error("You don't have access to change stock.", 403);
  const db = env.DB; const row = await db.prepare('SELECT * FROM products WHERE id = ? AND business_id = ?').bind(productId, auth.businessId).first<Row>();
  if (!row) return error('Product could not be found.', 404);
  const body = await bodyOf(request);
  const direction = String(body.direction ?? 'IN').toUpperCase();
  if (!['IN', 'OUT'].includes(direction)) return error('Choose whether stock is going in or out.');
  const unitType = String(body.unitType ?? 'stock').toLowerCase();
  const rawQty = Number(body.quantity);
  if (!Number.isFinite(rawQty) || rawQty <= 0 || rawQty > 1000000) return error('Enter a valid positive quantity.');
  if (unitType !== 'scale' && (!Number.isInteger(rawQty) || rawQty < 1 || rawQty > 100000)) return error('Enter a whole quantity from 1 to 100,000.');
  const product = await productFromRow(db, row);
  const current = Number(product.quantity);
  const listed = Number(product.checkoutQuantity ?? row.checkout_quantity ?? 0);
  const timestamp = now();
  const isEgg = Boolean(product.isEggProduct);
  const perTray = isEgg ? Math.max(1, Number(product.eggsPerTray || 30)) : 0;
  const isPowder = Boolean(product.isPowderProduct);
  const unitAmount = isPowder ? Math.max(0.01, Number(product.unitAmount || 0)) : 0;
  const measurementUnit = isPowder ? String(product.measurementUnit || 'g') : '';

  const defectType = String(body.defectType ?? '').trim().slice(0, 60);
  const defectAction = String(body.defectAction ?? '').trim().slice(0, 40);
  const defectRecommendedAction = String(body.defectRecommendedAction ?? '').trim().slice(0, 80);
  const defectDescription = String(body.defectDescription ?? '').trim().slice(0, 200);
  const expiryDate = String(product.category ?? '').trim().toLowerCase() === 'other' ? '' : String(body.expiryDate ?? '');
  const reason = String(body.reason ?? '').trim().slice(0, 160);
  const hasThreshold = body.lowStockThreshold !== undefined && body.lowStockThreshold !== '' && Number.isInteger(Number(body.lowStockThreshold)) && Number(body.lowStockThreshold) >= 0;
  const nextThreshold = hasThreshold ? Number(body.lowStockThreshold) : null;
  if (direction === 'IN' && expiryDate && (!/^\d{4}-\d{2}-\d{2}$/.test(expiryDate) || expiryDate < new Date().toISOString().slice(0, 10))) return error('Choose a valid expiry date today or later, or leave it blank.');

  let stockDelta = Math.floor(rawQty);
  let nextCheckoutQty = listed;
  let nextTotalEggs = isEgg ? Number(product.totalEggs ?? current * perTray) : 0;
  let nextDisplayEggs = isEgg ? Number(product.displayEggs ?? listed * perTray) : 0;
  let nextOpenRemaining = isPowder ? Number(product.remainingInOpenUnit ?? (current > 0 ? unitAmount : 0)) : 0;
  let historyUnitLabel = `${rawQty} unit${rawQty === 1 ? '' : 's'}`;

  if (direction === 'OUT') {
    if (isEgg && unitType === 'eggs') {
      const eggDeduction = Math.floor(rawQty);
      if (eggDeduction > nextTotalEggs) return error(`Only ${nextTotalEggs} egg${nextTotalEggs === 1 ? '' : 's'} left of ${product.name}.`);
      nextTotalEggs = Math.max(0, nextTotalEggs - eggDeduction);
      nextDisplayEggs = Math.min(nextDisplayEggs, nextTotalEggs);
      const nextStock = nextTotalEggs > 0 ? Math.ceil(nextTotalEggs / perTray) : 0;
      stockDelta = Math.max(0, current - nextStock);
      nextCheckoutQty = nextDisplayEggs > 0 ? Math.min(nextStock, Math.ceil(nextDisplayEggs / perTray)) : 0;
      historyUnitLabel = `${eggDeduction} egg${eggDeduction === 1 ? '' : 's'}`;
    } else if (isPowder && unitType === 'scale' && unitAmount > 0) {
      const totalAmtBefore = current > 0 ? Math.round(((current - 1) * unitAmount + (nextOpenRemaining > 0 ? nextOpenRemaining : unitAmount)) * 1000) / 1000 : 0;
      const amtDeduction = Math.round(rawQty * 1000) / 1000;
      if (amtDeduction > totalAmtBefore) return error(`Only ${totalAmtBefore} ${measurementUnit} left of ${product.name}.`);
      const totalAmtAfter = Math.max(0, Math.round((totalAmtBefore - amtDeduction) * 1000) / 1000);
      const nextStock = totalAmtAfter > 0 ? Math.ceil(totalAmtAfter / unitAmount) : 0;
      stockDelta = Math.max(0, current - nextStock);
      nextCheckoutQty = Math.min(listed, nextStock);
      const rem = Math.round((totalAmtAfter % unitAmount) * 1000) / 1000;
      nextOpenRemaining = totalAmtAfter === 0 ? 0 : (rem > 0 ? rem : unitAmount);
      historyUnitLabel = `${amtDeduction} ${measurementUnit}`;
    } else {
      if (stockDelta > current) return error(`Only ${current} left of ${product.name}.`);
      const nextStock = Math.max(0, current - stockDelta);
      nextCheckoutQty = Math.min(listed, nextStock);
      if (isEgg) {
        nextTotalEggs = nextStock <= 0 ? 0 : Math.min(nextStock * perTray, Math.max(0, nextTotalEggs - stockDelta * perTray));
        nextDisplayEggs = nextCheckoutQty <= 0 ? 0 : Math.min(nextDisplayEggs, nextTotalEggs, nextCheckoutQty * perTray);
        historyUnitLabel = `${stockDelta} tray${stockDelta === 1 ? '' : 's'} (${stockDelta * perTray} eggs)`;
      } else if (isPowder) {
        if (nextStock === 0) nextOpenRemaining = 0;
        else if (nextOpenRemaining <= 0) nextOpenRemaining = unitAmount;
        historyUnitLabel = `${stockDelta} stock (${Math.round(stockDelta * unitAmount * 1000) / 1000} ${measurementUnit})`;
      }
    }
  } else {
    if (isEgg && unitType === 'eggs') {
      const eggAdd = Math.floor(rawQty);
      nextTotalEggs = nextTotalEggs + eggAdd;
      const nextStock = Math.ceil(nextTotalEggs / perTray);
      if (nextStock > 100000) return error('Stock cannot exceed 100,000 units.');
      stockDelta = Math.max(0, nextStock - current);
      historyUnitLabel = `${eggAdd} egg${eggAdd === 1 ? '' : 's'} (total ${nextTotalEggs} eggs)`;
    } else if (isPowder && unitType === 'scale' && unitAmount > 0) {
      const totalAmtBefore = current > 0 ? Math.round(((current - 1) * unitAmount + (nextOpenRemaining > 0 ? nextOpenRemaining : unitAmount)) * 1000) / 1000 : 0;
      const amtAdd = Math.round(rawQty * 1000) / 1000;
      const totalAmtAfter = Math.round((totalAmtBefore + amtAdd) * 1000) / 1000;
      const nextStock = totalAmtAfter > 0 ? Math.ceil(totalAmtAfter / unitAmount) : 0;
      if (nextStock > 100000) return error('Stock cannot exceed 100,000 units.');
      stockDelta = Math.max(0, nextStock - current);
      const rem = Math.round((totalAmtAfter % unitAmount) * 1000) / 1000;
      nextOpenRemaining = totalAmtAfter === 0 ? 0 : (rem > 0 ? rem : unitAmount);
      historyUnitLabel = `+${amtAdd} ${measurementUnit} (total ${totalAmtAfter} ${measurementUnit})`;
    } else {
      if (current + stockDelta > 100000) return error('Stock cannot exceed 100,000 units.');
      if (isEgg) {
        nextTotalEggs = Math.min((current + stockDelta) * perTray, nextTotalEggs + stockDelta * perTray);
        historyUnitLabel = `${stockDelta} tray${stockDelta === 1 ? '' : 's'} (+${stockDelta * perTray} eggs)`;
      } else if (isPowder) {
        if (current === 0 || nextOpenRemaining <= 0) nextOpenRemaining = unitAmount;
        historyUnitLabel = `${stockDelta} stock (+${Math.round(stockDelta * unitAmount * 1000) / 1000} ${measurementUnit})`;
      }
    }
  }

  const movement = movementRecord(auth, productId, direction, stockDelta > 0 ? stockDelta : rawQty, timestamp);
  if (reason) movement.reason = reason;
  if (defectAction) movement.defectAction = defectAction;
  if (defectType) movement.defectType = defectType;
  try {
    const statements: D1PreparedStatement[] = [];
    if (direction === 'OUT') {
      if (stockDelta > 0) {
        statements.push(db.prepare('UPDATE products SET quantity = quantity - ?, checkout_quantity = ?, updated_at = ? WHERE id = ? AND business_id = ?').bind(stockDelta, nextCheckoutQty, timestamp, productId, auth.businessId));
        statements.push(...stockBatchUpdates(db, product.batches as Row[], productId, stockDelta));
      } else {
        statements.push(db.prepare('UPDATE products SET checkout_quantity = ?, updated_at = ? WHERE id = ? AND business_id = ?').bind(nextCheckoutQty, timestamp, productId, auth.businessId));
      }
    } else {
      if (stockDelta > 0) {
        const batchId = id();
        statements.push(db.prepare('UPDATE products SET quantity = quantity + ?, updated_at = ? WHERE id = ? AND business_id = ?').bind(stockDelta, timestamp, productId, auth.businessId));
        statements.push(db.prepare('INSERT INTO stock_batches (id, product_id, business_id, expiry_date, received_at, quantity) VALUES (?, ?, ?, ?, ?, ?)').bind(batchId, productId, auth.businessId, expiryDate, timestamp, stockDelta));
      } else {
        statements.push(db.prepare('UPDATE products SET updated_at = ? WHERE id = ? AND business_id = ?').bind(timestamp, productId, auth.businessId));
      }
    }
    statements.push(db.prepare('INSERT INTO stock_movements (id, business_id, item_id, timestamp, payload_json) VALUES (?, ?, ?, ?, ?)').bind(movement.id, auth.businessId, productId, timestamp, JSON.stringify(movement)));
    await db.batch(statements);
  } catch {
    return error('Stock changed while this update was being saved. Refresh and try again.', 409);
  }
  const updated = await refreshProductPayload(db, productId);
  if (updated) {
    let dirty = false;
    if (nextThreshold !== null) { updated.lowStockThreshold = nextThreshold; dirty = true; }
    if (isEgg) { updated.totalEggs = nextTotalEggs; updated.displayEggs = nextDisplayEggs; dirty = true; }
    if (isPowder) { updated.remainingInOpenUnit = nextOpenRemaining; dirty = true; }
    if (direction === 'OUT' && defectAction === 'Set Aside') {
      if (isEgg && unitType === 'eggs') updated.setAsideEggs = Number(updated.setAsideEggs || 0) + Math.floor(rawQty);
      else if (isPowder && unitType === 'scale') updated.setAsideAmount = Math.round((Number(updated.setAsideAmount || 0) + rawQty) * 1000) / 1000;
      else updated.setAsideQuantity = Number(updated.setAsideQuantity || 0) + stockDelta;
      dirty = true;
    }
    if (direction === 'OUT' && (defectType || defectAction)) {
      updated.hasDefect = true;
      if (defectType) updated.defectType = defectType;
      if (defectAction) updated.defectAction = defectAction;
      if (defectRecommendedAction) updated.defectRecommendedAction = defectRecommendedAction;
      if (defectDescription) updated.defectDescription = defectDescription;
      dirty = true;
    }
    if (dirty) {
      await db.prepare('UPDATE products SET payload_json = ? WHERE id = ?').bind(JSON.stringify(updated), productId).run();
    }
  }
  const actionSuffix = defectAction ? ` · Action: ${defectAction}` : '';
  await addHistory(db, auth, direction === 'IN' ? 'STOCK_ADDED' : 'STOCK_DEDUCTED', `${product.name} · ${historyUnitLabel}${direction === 'IN' && expiryDate ? ` · expires ${expiryDate}` : ''}${actionSuffix}${reason ? ` · Reason: ${reason}` : ''}`);
  if (direction === 'OUT' && (defectType || defectAction || /\bdefect(?:ive)?\b/i.test(reason))) {
    await createDefectReport(db, auth, String(product.name ?? 'Product'), rawQty, `${defectType ? `${defectType}` : 'Defect'}${defectAction ? ` (${defectAction})` : ''}${reason ? ` · ${reason}` : ''}`);
  }
  return response({ product: updated });
}

async function removeExpiredStock(request: Request, env: Env, auth: Auth, productId: string): Promise<Response> {
  if (!can(auth.user, 'stock.add')) return error("You don't have access to change stock.", 403);
  const db = env.DB;
  const row = await db.prepare('SELECT * FROM products WHERE id = ? AND business_id = ?').bind(productId, auth.businessId).first<Row>();
  if (!row) return error('Product could not be found.', 404);
  const body = await bodyOf(request);
  const batchId = body.batchId ? String(body.batchId) : '';
  const allowExpiring = body.allowExpiring === true;
  const clientToday = typeof body.today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.today) ? body.today : new Date().toISOString().slice(0, 10);
  const product = await productFromRow(db, row);
  const activeBatches = (product.batches as Row[] || []).filter((b) => Number(b.quantity ?? 0) > 0);
  const targetBatches = activeBatches.filter((b) => {
    const exp = String(b.expiryDate ?? '');
    if (batchId) {
      if (String(b.id) !== batchId) return false;
      return allowExpiring ? true : Boolean(exp && exp < clientToday);
    }
    return Boolean(exp && exp < clientToday);
  });
  if (!targetBatches.length) return error('No matching stock batches found to remove.');
  const removedQty = targetBatches.reduce((sum, b) => sum + Number(b.quantity ?? 0), 0);
  const timestamp = now();
  const movement = movementRecord(auth, productId, 'OUT', removedQty, timestamp);
  const statements: D1PreparedStatement[] = [
    db.prepare('UPDATE products SET quantity = MAX(0, quantity - ?), checkout_quantity = MIN(checkout_quantity, MAX(0, quantity - ?)), updated_at = ? WHERE id = ? AND business_id = ?')
      .bind(removedQty, removedQty, timestamp, productId, auth.businessId),
    ...targetBatches.map((b) => db.prepare('UPDATE stock_batches SET quantity = 0 WHERE id = ? AND product_id = ?').bind(String(b.id), productId)),
    db.prepare('INSERT INTO stock_movements (id, business_id, item_id, timestamp, payload_json) VALUES (?, ?, ?, ?, ?)')
      .bind(movement.id, auth.businessId, productId, timestamp, JSON.stringify(movement)),
  ];
  await db.batch(statements);
  const updated = await refreshProductPayload(db, productId);
  if (updated) {
    let dirty = false;
    const nextQty = Math.max(0, Number(updated.quantity ?? 0));
    const nextCheckout = Math.min(nextQty, Math.max(0, Number(updated.checkoutQuantity ?? 0)));
    if (product.isEggProduct) {
      const perTray = Math.max(1, Math.floor(Number(product.eggsPerTray || 30)));
      const prevTotalEggs = Number(product.totalEggs ?? Number(product.quantity ?? 0) * perTray);
      const prevDisplayEggs = Number(product.displayEggs ?? Number(product.checkoutQuantity ?? 0) * perTray);
      updated.totalEggs = nextQty <= 0 ? 0 : Math.min(nextQty * perTray, Math.max(0, prevTotalEggs - removedQty * perTray));
      updated.displayEggs = nextCheckout <= 0 ? 0 : Math.min(Number(updated.totalEggs), nextCheckout * perTray, prevDisplayEggs);
      dirty = true;
    }
    if (product.isPowderProduct && nextQty <= 0) {
      updated.remainingInOpenUnit = 0;
      dirty = true;
    }
    if (dirty) {
      await db.prepare('UPDATE products SET payload_json = ? WHERE id = ?').bind(JSON.stringify(updated), productId).run();
    }
  }
  const dates = [...new Set(targetBatches.map((b) => String(b.expiryDate ?? '')).filter(Boolean))].join(', ');
  await addHistory(db, auth, 'EXPIRED_STOCK_REMOVED', `${product.name} · ${removedQty} expired/expiring unit(s) removed${dates ? ` (${dates})` : ''}`);
  return response({ product: updated, removedQuantity: removedQty });
}

async function upsertMenuProduct(request: Request, env: Env, auth: Auth, existingId: string): Promise<Response> {
  if (!can(auth.user, 'product.edit') && !can(auth.user, 'product.add')) {
    return error("You don't have access to manage products.", 403);
  }
  const db = env.DB;
  const body = await bodyOf(request);
  const name = String(body.name ?? '').trim();
  const category = String(body.category ?? '').trim() || 'Other';
  const needsIngredients = body.needsIngredients !== false;
  const image = String(body.image ?? '');
  const coffeeServing = String(body.coffeeServing ?? '').trim().slice(0, 30);
  const coffeeBase = String(body.coffeeBase ?? '').trim().slice(0, 40);
  if (name.length < 1 || name.length > 80) return error('Enter a product name (1 to 80 characters).');
  if (image && (!image.startsWith('data:image/') || image.length > 750000)) return error('Choose a smaller product image.');

  const timestamp = now();
  const productId = existingId || String(body.id ?? `menu-${id().slice(0, 10)}`);
  let createdAt = timestamp;
  if (existingId) {
    const prev = await db.prepare('SELECT created_at FROM menu_products WHERE id = ? AND business_id = ?').bind(existingId, auth.businessId).first<{ created_at: string }>();
    if (!prev) return error('Product could not be found.', 404);
    createdAt = String(prev.created_at || timestamp);
  }

  let linkedItemId = '';
  let linkedItemName = '';
  let linkedQty = 1;
  let price = 0;
  let priceCents = 0;
  let sizes: Row[] = [];

  if (!needsIngredients) {
    linkedItemId = String(body.linkedItemId ?? '').trim();
    linkedItemName = String(body.linkedItemName ?? '').trim();
    linkedQty = Math.max(1, Math.min(1000, Math.floor(Number(body.linkedQty ?? 1) || 1)));
    const p = Number(body.price ?? 0);
    if (!linkedItemId) return error('Choose an inventory item for this product.');
    if (!Number.isFinite(p) || p <= 0 || p > 1000000) return error('Enter a valid product price.');
    price = Math.round(p * 100) / 100;
    priceCents = Math.round(price * 100);
  } else {
    const rawSizes = Array.isArray(body.sizes) ? (body.sizes as Row[]) : [];
    if (!rawSizes.length) return error('Add at least one size and price for this product.');
    for (let idx = 0; idx < rawSizes.length; idx++) {
      const s = rawSizes[idx] || {};
      const sizeName = String(s.name ?? '').trim() || 'Regular';
      const sPrice = Number(s.price ?? 0);
      if (!Number.isFinite(sPrice) || sPrice <= 0 || sPrice > 1000000) {
        return error(`Enter a valid price for size "${sizeName}".`);
      }
      const rawIngs = Array.isArray(s.ingredients) ? (s.ingredients as Row[]) : [];
      const ings: Row[] = [];
      for (const ing of rawIngs) {
        const itemId = String(ing?.itemId ?? '').trim();
        const itemName = String(ing?.itemName ?? '').trim();
        const qty = Number(ing?.quantity ?? 0);
        const unit = String(ing?.unit ?? 'pcs').trim() || 'pcs';
        if (!itemId || !Number.isFinite(qty) || qty <= 0) continue;
        ings.push({ itemId, itemName, quantity: Math.round(qty * 1000) / 1000, unit });
      }
      if (!ings.length) return error(`Add at least one ingredient for size "${sizeName}".`);
      sizes.push({
        id: String(s.id ?? '').trim() || `size-${idx + 1}-${id().slice(0, 6)}`,
        name: sizeName.slice(0, 40),
        price: Math.round(sPrice * 100) / 100,
        priceCents: Math.round(sPrice * 100),
        ingredients: ings,
      });
    }
    price = Number(sizes[0].price);
    priceCents = Number(sizes[0].priceCents);
  }

  const record: Row = {
    id: productId,
    businessId: auth.businessId,
    name,
    category,
    needsIngredients,
    coffeeServing,
    coffeeBase,
    image,
    linkedItemId,
    linkedItemName,
    linkedQty,
    price,
    priceCents,
    sizes,
    createdAt,
    updatedAt: timestamp,
  };

  if (existingId) {
    await db.prepare('UPDATE menu_products SET name = ?, category = ?, updated_at = ?, payload_json = ? WHERE id = ? AND business_id = ?')
      .bind(name, category, timestamp, JSON.stringify(record), existingId, auth.businessId).run();
    await addHistory(db, auth, 'MENU_PRODUCT_UPDATED', `${name} (${category})`, auth.businessId);
    return response({ menuProduct: record });
  }
  await db.prepare('INSERT INTO menu_products (id, business_id, name, category, created_at, updated_at, payload_json) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(productId, auth.businessId, name, category, createdAt, timestamp, JSON.stringify(record)).run();
  await addHistory(db, auth, 'MENU_PRODUCT_ADDED', `${name} (${category})`, auth.businessId);
  return response({ menuProduct: record }, 201);
}

async function createSale(request: Request, env: Env, auth: Auth): Promise<Response> {
  if (!can(auth.user, 'checkout.create')) return error("You don't have access to checkout.", 403);
  const db = env.DB; const body = await bodyOf(request);
  const rawLines = Array.isArray(body.lines) ? body.lines : Array.isArray(body.items) ? body.items : [];
  const bizRow = await db.prepare('SELECT preferences_json FROM businesses WHERE id = ?').bind(auth.businessId).first<{ preferences_json: string }>();
  const bizPrefs = json<Row>(bizRow?.preferences_json, { compactCards: false, lowStockThreshold: 5, powderCheckoutAmount: 5, powderCheckoutUnit: 'g' });

  const hasMenuLines = rawLines.some((r) => Boolean(r && typeof r === 'object' && (r as Row).isMenuProduct));
  if (hasMenuLines) {
    await ensureMenuProductsTable(db);
    const saleItems: Row[] = [];
    let totalCents = 0;
    const ingTotals = new Map<string, {
      itemId: string;
      qtyCount: number;
      eggsCount: number;
      scaleDeductions: { amount: number; unit: string }[];
    }>();

    const addIngNeed = (itemId: string, qty: number, unit: string) => {
      const entry = ingTotals.get(itemId) || { itemId, qtyCount: 0, eggsCount: 0, scaleDeductions: [] };
      const u = String(unit || 'pcs').trim().toLowerCase();
      if (u === 'egg' || u === 'eggs') {
        entry.eggsCount += Math.ceil(qty);
      } else if (ALLOWED_SCALE_UNITS_LOWER.includes(u)) {
        entry.scaleDeductions.push({ amount: qty, unit: String(unit).trim() });
      } else {
        entry.qtyCount += qty;
      }
      ingTotals.set(itemId, entry);
    };

    const seenMenu = new Set<string>();
    for (const raw of rawLines) {
      if (!raw || typeof raw !== 'object') return error('Review the checkout quantities.');
      const line = raw as Row;
      const menuProductId = String(line.menuProductId ?? line.id ?? line.itemId ?? '');
      const sizeId = String(line.sizeId ?? '');
      const quantity = Number(line.quantity ?? line.qty);
      const dedupeKey = `${menuProductId}:${sizeId || 'base'}`;
      if (!menuProductId || !Number.isInteger(quantity) || quantity < 1 || seenMenu.has(dedupeKey)) {
        return error('Review the checkout quantities.');
      }
      seenMenu.add(dedupeKey);
      const mpRow = await db.prepare('SELECT payload_json FROM menu_products WHERE id = ? AND business_id = ?').bind(menuProductId, auth.businessId).first<{ payload_json: string }>();
      if (!mpRow) return error('One of the selected products could not be found.');
      const mp = json<Row>(mpRow.payload_json, {});
      if (mp.needsIngredients === false) {
        const unitPriceCents = Number(mp.priceCents ?? Math.round(Number(mp.price ?? 0) * 100));
        const subtotalCents = unitPriceCents * quantity;
        totalCents += subtotalCents;
        const linkedId = String(mp.linkedItemId ?? '');
        const linkedQty = Math.max(1, Number(mp.linkedQty ?? 1));
        if (!linkedId) return error(`${mp.name} has no linked inventory item.`);
        addIngNeed(linkedId, linkedQty * quantity, 'pcs');
        saleItems.push({
          itemId: menuProductId,
          menuProductId,
          isMenuProduct: true,
          nameSnapshot: String(mp.name),
          unitPriceSnapshot: unitPriceCents / 100,
          unitPriceCents,
          qty: quantity,
          subtotal: subtotalCents / 100,
          subtotalCents,
        });
      } else {
        const sizes = Array.isArray(mp.sizes) ? (mp.sizes as Row[]) : [];
        const chosen = sizes.find((s) => String(s.id) === sizeId) || sizes[0];
        if (!chosen) return error(`${mp.name} has no configured size.`);
        const unitPriceCents = Number(chosen.priceCents ?? Math.round(Number(chosen.price ?? 0) * 100));
        const subtotalCents = unitPriceCents * quantity;
        totalCents += subtotalCents;
        const ings = Array.isArray(chosen.ingredients) ? (chosen.ingredients as Row[]) : [];
        for (const ing of ings) {
          const itemId = String(ing.itemId ?? '');
          const reqQty = Number(ing.quantity ?? 0) * quantity;
          const unit = String(ing.unit ?? 'pcs');
          if (itemId && reqQty > 0) addIngNeed(itemId, reqQty, unit);
        }
        const sizeLabel = sizes.length > 1 || (String(chosen.name || '').toLowerCase() !== 'regular') ? ` (${chosen.name})` : '';
        saleItems.push({
          itemId: menuProductId,
          menuProductId,
          sizeId: String(chosen.id),
          sizeName: String(chosen.name),
          isMenuProduct: true,
          nameSnapshot: `${mp.name}${sizeLabel}`,
          unitPriceSnapshot: unitPriceCents / 100,
          unitPriceCents,
          qty: quantity,
          subtotal: subtotalCents / 100,
          subtotalCents,
        });
      }
    }

    if (!saleItems.length) return error('Add a product to the checkout first.');

    // Validate & compute inventory deductions for every required ingredient
    const resolvedIngs: {
      product: Row;
      stockDeduct: number;
      nextCheckoutQty: number;
      note: string;
      nextMeta?: { totalEggs?: number; displayEggs?: number; remainingInOpenUnit?: number };
    }[] = [];

    for (const need of ingTotals.values()) {
      const pRow = await db.prepare('SELECT * FROM products WHERE id = ? AND business_id = ?').bind(need.itemId, auth.businessId).first<Row>();
      if (!pRow) return error('A required ingredient item is missing from Inventory.');
      const product = await productFromRow(db, pRow);
      const current = Number(product.quantity ?? 0);
      const listed = Number(product.checkoutQuantity ?? pRow.checkout_quantity ?? 0);

      if (need.scaleDeductions.length > 0 && product.isPowderProduct && Number(product.unitAmount || 0) > 0) {
        const unitAmount = Number(product.unitAmount);
        const itemUnit = String(product.measurementUnit || 'g');
        let totalReq = 0;
        for (const sd of need.scaleDeductions) {
          totalReq += convertMeasurement(sd.amount, sd.unit, itemUnit);
        }
        totalReq = Math.round(totalReq * 1000) / 1000;
        const curOpen = Number(product.remainingInOpenUnit ?? (current > 0 ? unitAmount : 0));
        const openBefore = curOpen > 0 ? curOpen : (current > 0 ? unitAmount : 0);
        const totalAvail = current > 0 ? Math.round(((current - 1) * unitAmount + openBefore) * 1000) / 1000 : 0;
        if (totalReq > totalAvail + 0.0001) {
          return error(`Not enough ${product.name} in Inventory (need ${totalReq}${itemUnit}, have ${totalAvail}${itemUnit}).`);
        }
        const totalAfter = Math.max(0, Math.round((totalAvail - totalReq) * 1000) / 1000);
        const nextStock = totalAfter > 0 ? Math.ceil(totalAfter / unitAmount) : 0;
        const stockDeduct = Math.max(0, current - nextStock);
        const rem = Math.round((totalAfter % unitAmount) * 1000) / 1000;
        const nextOpenRemaining = totalAfter === 0 ? 0 : (rem > 0 ? rem : unitAmount);
        resolvedIngs.push({
          product,
          stockDeduct,
          nextCheckoutQty: Math.min(listed, nextStock),
          note: `-${totalReq}${itemUnit}${stockDeduct ? ` (${stockDeduct} stock drained)` : ''}`,
          nextMeta: { remainingInOpenUnit: nextOpenRemaining },
        });
      } else if (product.isEggProduct && (need.eggsCount > 0 || need.qtyCount > 0)) {
        const perTray = Math.max(1, Number(product.eggsPerTray || 30));
        const totalEggs = Number(product.totalEggs ?? current * perTray);
        const displayEggs = Number(product.displayEggs ?? listed * perTray);
        const eggsOut = need.eggsCount + Math.ceil(need.qtyCount * perTray);
        if (eggsOut > totalEggs) {
          return error(`Not enough ${product.name} in Inventory (need ${eggsOut} eggs, have ${totalEggs} eggs).`);
        }
        const nextTotalEggs = Math.max(0, totalEggs - eggsOut);
        const nextDisplayEggs = Math.min(displayEggs, nextTotalEggs);
        const nextStock = nextTotalEggs > 0 ? Math.ceil(nextTotalEggs / perTray) : 0;
        const stockDeduct = Math.max(0, current - nextStock);
        resolvedIngs.push({
          product,
          stockDeduct,
          nextCheckoutQty: Math.min(listed, nextStock),
          note: `-${eggsOut} egg${eggsOut === 1 ? '' : 's'}`,
          nextMeta: { totalEggs: nextTotalEggs, displayEggs: nextDisplayEggs },
        });
      } else {
        const qtyOut = Math.ceil(need.qtyCount + need.scaleDeductions.reduce((s, d) => s + d.amount, 0));
        if (qtyOut > current) {
          return error(`Not enough ${product.name} in Inventory (need ${qtyOut}, have ${current}).`);
        }
        const nextStock = Math.max(0, current - qtyOut);
        resolvedIngs.push({
          product,
          stockDeduct: qtyOut,
          nextCheckoutQty: Math.min(listed, nextStock),
          note: `-${qtyOut} unit${qtyOut === 1 ? '' : 's'}`,
        });
      }
    }

    const timestamp = now();
    const saleId = String(body.id ?? id());
    const sale: Row = {
      id: saleId,
      businessId: auth.businessId,
      userId: auth.user.id,
      userName: auth.user.name || auth.user.username,
      role: auth.user.role,
      timestamp,
      items: saleItems,
      total: totalCents / 100,
      totalCents,
    };
    const statements: D1PreparedStatement[] = [];
    try {
      for (const ing of resolvedIngs) {
        if (ing.stockDeduct > 0) {
          statements.push(db.prepare('UPDATE products SET quantity = quantity - ?, checkout_quantity = ?, updated_at = ? WHERE id = ? AND business_id = ?')
            .bind(ing.stockDeduct, ing.nextCheckoutQty, timestamp, String(ing.product.id), auth.businessId));
          statements.push(...stockBatchUpdates(db, ing.product.batches as Row[], String(ing.product.id), ing.stockDeduct));
        } else {
          statements.push(db.prepare('UPDATE products SET updated_at = ? WHERE id = ? AND business_id = ?')
            .bind(timestamp, String(ing.product.id), auth.businessId));
        }
        const movement = movementRecord(auth, String(ing.product.id), 'OUT', ing.stockDeduct > 0 ? ing.stockDeduct : 1, timestamp);
        movement.note = `Recipe checkout (${ing.note})`;
        statements.push(db.prepare('INSERT INTO stock_movements (id, business_id, item_id, timestamp, payload_json) VALUES (?, ?, ?, ?, ?)')
          .bind(movement.id, auth.businessId, String(ing.product.id), timestamp, JSON.stringify(movement)));
      }
      statements.push(db.prepare('INSERT INTO sales (id, business_id, timestamp, total_cents, payload_json) VALUES (?, ?, ?, ?, ?)')
        .bind(saleId, auth.businessId, timestamp, totalCents, JSON.stringify(sale)));
      await db.batch(statements);
    } catch {
      return error('Inventory stock changed during checkout. Refresh and try again.', 409);
    }
    for (const ing of resolvedIngs) {
      const refreshed = await refreshProductPayload(db, String(ing.product.id));
      if (refreshed && ing.nextMeta) {
        if (ing.nextMeta.totalEggs !== undefined) refreshed.totalEggs = ing.nextMeta.totalEggs;
        if (ing.nextMeta.displayEggs !== undefined) refreshed.displayEggs = ing.nextMeta.displayEggs;
        if (ing.nextMeta.remainingInOpenUnit !== undefined) refreshed.remainingInOpenUnit = ing.nextMeta.remainingInOpenUnit;
        await db.prepare('UPDATE products SET payload_json = ? WHERE id = ?').bind(JSON.stringify(refreshed), String(ing.product.id)).run();
      }
    }
    const detail = saleItems.map((l) => `${l.nameSnapshot} × ${l.qty}`).join(', ');
    await addHistory(db, auth, 'CHECKOUT', `${detail} · ₱${(totalCents / 100).toFixed(2)}`);
    return response({ sale }, 201);
  }

  const seen = new Set<string>();
  const resolved: {
    product: Row;
    quantity: number;
    unitPriceCents: number;
    subtotalCents: number;
    stockDeduct: number;
    checkoutDeduct: number;
    sellUnit: string;
    labelSuffix: string;
    nextMeta?: { totalEggs?: number; displayEggs?: number; remainingInOpenUnit?: number };
  }[] = [];

  const eggRunning = new Map<string, { current: number; available: number; totalEggs: number; displayEggs: number }>();

  for (const raw of rawLines) {
    if (!raw || typeof raw !== 'object') return error('Review the checkout quantities.');
    const line = raw as Row;
    const productId = String(line.id ?? line.itemId ?? '');
    const quantity = Number(line.quantity ?? line.qty);
    const sellUnit = String(line.sellUnit ?? '').toLowerCase();
    const dedupeKey = `${productId}:${sellUnit || 'default'}`;
    if (!productId || !Number.isInteger(quantity) || quantity < 1 || seen.has(dedupeKey)) return error('Review the checkout quantities.');
    seen.add(dedupeKey);
    const row = await db.prepare('SELECT * FROM products WHERE id = ? AND business_id = ?').bind(productId, auth.businessId).first<Row>();
    if (!row) return error('Review the checkout quantities.');
    const product = await productFromRow(db, row);
    const current = Number(product.quantity);
    const available = Number(product.checkoutQuantity ?? product.quantity);
    const basePriceCents = Number(product.priceCents ?? Math.round(Number(product.price ?? 0) * 100));

    if (product.isEggProduct) {
      const perTray = Math.max(1, Math.floor(Number(product.eggsPerTray || 30)));
      const prev = eggRunning.get(productId) ?? {
        current,
        available,
        totalEggs: Number(product.totalEggs ?? current * perTray),
        displayEggs: Number(product.displayEggs ?? available * perTray),
      };
      if (sellUnit === 'egg') {
        if (quantity > prev.displayEggs) return error(`Only ${prev.displayEggs} egg${prev.displayEggs === 1 ? '' : 's'} left of ${product.name} On Display.`);
        const nextTotalEggs = Math.max(0, prev.totalEggs - quantity);
        const nextDisplayEggs = Math.max(0, prev.displayEggs - quantity);
        const nextStock = nextTotalEggs > 0 ? Math.ceil(nextTotalEggs / perTray) : 0;
        const nextDisplayStock = nextDisplayEggs > 0 ? Math.min(nextStock, Math.ceil(nextDisplayEggs / perTray)) : 0;
        const unitPriceCents = Number(product.eggPriceCents || 0) > 0
          ? Number(product.eggPriceCents)
          : Math.max(1, Math.round(basePriceCents / perTray));
        eggRunning.set(productId, { current: nextStock, available: nextDisplayStock, totalEggs: nextTotalEggs, displayEggs: nextDisplayEggs });
        resolved.push({
          product, quantity, unitPriceCents, subtotalCents: unitPriceCents * quantity,
          stockDeduct: Math.max(0, prev.current - nextStock),
          checkoutDeduct: Math.max(0, prev.available - nextDisplayStock),
          sellUnit: 'egg',
          labelSuffix: ` (${quantity} egg${quantity === 1 ? '' : 's'})`,
          nextMeta: { totalEggs: nextTotalEggs, displayEggs: nextDisplayEggs },
        });
      } else {
        if (quantity > prev.available) return error(`Only ${prev.available} tray${prev.available === 1 ? '' : 's'} left of ${product.name} On Display.`);
        const eggOut = quantity * perTray;
        const nextStock = Math.max(0, prev.current - quantity);
        const nextDisplayStock = Math.max(0, prev.available - quantity);
        const nextTotalEggs = nextStock <= 0 ? 0 : Math.min(nextStock * perTray, Math.max(0, prev.totalEggs - eggOut));
        const nextDisplayEggs = nextDisplayStock <= 0 ? 0 : Math.min(nextTotalEggs, nextDisplayStock * perTray, Math.max(0, prev.displayEggs - eggOut));
        eggRunning.set(productId, { current: nextStock, available: nextDisplayStock, totalEggs: nextTotalEggs, displayEggs: nextDisplayEggs });
        resolved.push({
          product, quantity, unitPriceCents: basePriceCents, subtotalCents: basePriceCents * quantity,
          stockDeduct: quantity, checkoutDeduct: quantity,
          sellUnit: 'tray',
          labelSuffix: ` (${quantity} tray${quantity === 1 ? '' : 's'})`,
          nextMeta: { totalEggs: nextTotalEggs, displayEggs: nextDisplayEggs },
        });
      }
      continue;
    }

    if (product.isPowderProduct && Number(product.unitAmount || 0) > 0 && sellUnit !== 'stock') {
      const unitAmount = Number(product.unitAmount);
      const measurementUnit = String(product.measurementUnit || 'g');
      const servingAmount = Number(product.checkoutDeduction || 0) > 0
        ? Number(product.checkoutDeduction)
        : Number(bizPrefs.powderCheckoutAmount || 0);
      if (servingAmount > 0) {
        const curOpen = Number(product.remainingInOpenUnit ?? (available > 0 ? unitAmount : 0));
        const openBefore = curOpen > 0 ? curOpen : (available > 0 ? unitAmount : 0);
        const displayAmtBefore = available > 0 ? Math.round(((available - 1) * unitAmount + openBefore) * 1000) / 1000 : 0;
        const deductAmt = Math.round(servingAmount * quantity * 1000) / 1000;
        if (deductAmt > displayAmtBefore) {
          return error(`Only ${displayAmtBefore} ${measurementUnit} left of ${product.name} On Display.`);
        }
        const displayAmtAfter = Math.max(0, Math.round((displayAmtBefore - deductAmt) * 1000) / 1000);
        const nextDisplayStock = displayAmtAfter > 0 ? Math.ceil(displayAmtAfter / unitAmount) : 0;
        const packsDrained = Math.max(0, available - nextDisplayStock);
        const rem = Math.round((displayAmtAfter % unitAmount) * 1000) / 1000;
        const nextOpenRemaining = displayAmtAfter === 0 ? 0 : (rem > 0 ? rem : unitAmount);
        resolved.push({
          product, quantity, unitPriceCents: basePriceCents, subtotalCents: basePriceCents * quantity,
          stockDeduct: packsDrained, checkoutDeduct: packsDrained,
          sellUnit: 'serving',
          labelSuffix: ` (-${deductAmt}${measurementUnit}${packsDrained ? `, ${packsDrained} stock drained` : ''})`,
          nextMeta: { remainingInOpenUnit: nextOpenRemaining },
        });
        continue;
      }
    }

    if (quantity > available) return error(`Only ${available} left of ${product.name} in Products.`);
    resolved.push({
      product, quantity, unitPriceCents: basePriceCents, subtotalCents: basePriceCents * quantity,
      stockDeduct: quantity, checkoutDeduct: quantity,
      sellUnit: 'unit', labelSuffix: '',
    });
  }

  if (!resolved.length) return error('Add a product to the checkout first.');
  const timestamp = now(); const saleId = String(body.id ?? id());
  const totalCents = resolved.reduce((sum, line) => sum + line.subtotalCents, 0);
  const sale: Row = {
    id: saleId, businessId: auth.businessId, userId: auth.user.id,
    userName: auth.user.name || auth.user.username, role: auth.user.role,
    timestamp, items: resolved.map(({ product, quantity, unitPriceCents, subtotalCents, sellUnit, labelSuffix }) => ({
      itemId: product.id, nameSnapshot: String(product.name) + (sellUnit === 'egg' ? ' (Egg)' : ''), unitPriceSnapshot: unitPriceCents / 100,
      unitPriceCents, qty: quantity, sellUnit, labelSuffix, subtotal: subtotalCents / 100, subtotalCents,
    })), total: totalCents / 100, totalCents,
  };
  const statements: D1PreparedStatement[] = [];
  const aggregatedByProduct = new Map<string, { product: Row; stockDeduct: number; checkoutDeduct: number }>();
  for (const line of resolved) {
    const pid = String(line.product.id);
    const agg = aggregatedByProduct.get(pid);
    if (agg) {
      agg.stockDeduct += line.stockDeduct;
      agg.checkoutDeduct += line.checkoutDeduct;
    } else {
      aggregatedByProduct.set(pid, { product: line.product, stockDeduct: line.stockDeduct, checkoutDeduct: line.checkoutDeduct });
    }
  }
  try {
    for (const [pid, agg] of aggregatedByProduct.entries()) {
      if (agg.stockDeduct > 0 || agg.checkoutDeduct > 0) {
        statements.push(db.prepare('UPDATE products SET quantity = quantity - ?, checkout_quantity = checkout_quantity - ?, updated_at = ? WHERE id = ? AND business_id = ?').bind(agg.stockDeduct, agg.checkoutDeduct, timestamp, pid, auth.businessId));
        if (agg.stockDeduct > 0) {
          statements.push(...stockBatchUpdates(db, agg.product.batches as Row[], pid, agg.stockDeduct));
        }
      }
    }
    for (const line of resolved) {
      const movement = movementRecord(auth, String(line.product.id), 'OUT', line.stockDeduct > 0 ? line.stockDeduct : line.quantity, timestamp);
      if (line.labelSuffix) movement.note = line.labelSuffix.trim();
      statements.push(db.prepare('INSERT INTO stock_movements (id, business_id, item_id, timestamp, payload_json) VALUES (?, ?, ?, ?, ?)').bind(movement.id, auth.businessId, String(line.product.id), timestamp, JSON.stringify(movement)));
    }
    statements.push(db.prepare('INSERT INTO sales (id, business_id, timestamp, total_cents, payload_json) VALUES (?, ?, ?, ?, ?)').bind(saleId, auth.businessId, timestamp, totalCents, JSON.stringify(sale)));
    await db.batch(statements);
  } catch {
    return error('Stock changed during checkout. Refresh the cart and try again.', 409);
  }
  for (const line of resolved) {
    const refreshed = await refreshProductPayload(db, String(line.product.id));
    if (refreshed && line.nextMeta) {
      if (line.nextMeta.totalEggs !== undefined) refreshed.totalEggs = line.nextMeta.totalEggs;
      if (line.nextMeta.displayEggs !== undefined) refreshed.displayEggs = line.nextMeta.displayEggs;
      if (line.nextMeta.remainingInOpenUnit !== undefined) refreshed.remainingInOpenUnit = line.nextMeta.remainingInOpenUnit;
      await db.prepare('UPDATE products SET payload_json = ? WHERE id = ?').bind(JSON.stringify(refreshed), String(line.product.id)).run();
    }
  }
  const detail = resolved.map((line) => `${line.product.name} × ${line.quantity}${line.labelSuffix}`).join(', ');
  await addHistory(db, auth, 'CHECKOUT', `${detail} · ₱${(totalCents / 100).toFixed(2)}`);
  return response({ sale }, 201);
}

async function createRequest(request: Request, env: Env, auth: Auth): Promise<Response> {
  if (!can(auth.user, 'request.create')) return error("You don't have access to submit reports.", 403);
  const body = await bodyOf(request); const type = String(body.type ?? '').trim();
  const details = String(body.details ?? body.product ?? '').trim();
  if (!type || !details) return error('Choose a report type and enter details.');
  const db = env.DB; const timestamp = now(); const requestId = String(body.id ?? id());
  const existing = await db.prepare('SELECT status, created_at, payload_json FROM requests WHERE business_id = ? ORDER BY created_at DESC').bind(auth.businessId).all<Row>();
  const rows = existing.results ?? [];
  const nowMs = Date.now();
  let userPendingCount = 0;
  let latestUserRequestMs = 0;
  for (const r of rows) {
    const payload = json<Row>(r.payload_json, {});
    if (String(payload.userId ?? '') !== auth.user.id) continue;
    const createdMs = Date.parse(String(r.created_at ?? payload.date ?? ''));
    if (Number.isFinite(createdMs) && createdMs > latestUserRequestMs) {
      latestUserRequestMs = createdMs;
    }
    if (String(r.status ?? payload.status ?? '') === 'pending') {
      userPendingCount += 1;
      const sameType = String(payload.type ?? '').trim().toLowerCase() === type.toLowerCase();
      const sameDetails = String(payload.details ?? payload.product ?? '').trim().toLowerCase() === details.toLowerCase();
      if (sameType && sameDetails) {
        return error('You already have a pending report with the same details.', 409);
      }
    }
  }
  if (latestUserRequestMs > 0 && nowMs - latestUserRequestMs < STAFF_REQUEST_COOLDOWN_MS) {
    const waitMs = STAFF_REQUEST_COOLDOWN_MS - (nowMs - latestUserRequestMs);
    return error(`Please wait ${formatWaitDuration(waitMs)} before sending another report.`, 429);
  }
  if (userPendingCount >= STAFF_REQUEST_MAX_PENDING) {
    return error(`You already have ${STAFF_REQUEST_MAX_PENDING} pending reports. Wait for an owner to review them first.`, 429);
  }
  const record: Row = { id: requestId, businessId: auth.businessId, userId: auth.user.id, userName: auth.user.name || auth.user.username, name: auth.user.name || auth.user.username, type, product: details, details, quantity: 1, status: 'pending', date: timestamp, queueNumber: rows.length + 1 };
  await db.prepare('INSERT INTO requests (id, business_id, status, created_at, payload_json) VALUES (?, ?, ?, ?, ?)').bind(requestId, auth.businessId, 'pending', timestamp, JSON.stringify(record)).run();
  await addHistory(db, auth, 'STOCK_REQUESTED', `${type} · ${details}`);
  return response({ request: record }, 201);
}
async function resolveRequest(request: Request, env: Env, auth: Auth, requestId: string): Promise<Response> {
  if (!['Admin', 'Owner', 'Manager'].includes(auth.user.role)) return error("You don't have access to resolve reports.", 403);
  const db = env.DB; const row = await db.prepare('SELECT * FROM requests WHERE id = ? AND business_id = ?').bind(requestId, auth.businessId).first<Row>();
  if (!row) return error('Report could not be found.', 404);
  const record = json<Row>(row.payload_json, {}); const body = await bodyOf(request); const status = String(body.status ?? '').toLowerCase();
  if (!['checked', 'approved', 'denied'].includes(status)) return error('Invalid report status.');
  if (record.status !== 'pending') return error('This report was already handled.');
  record.status = status; record.resolvedAt = now();
  const result = await db.prepare("UPDATE requests SET status = ?, payload_json = ? WHERE id = ? AND business_id = ? AND status = 'pending'").bind(status, JSON.stringify(record), requestId, auth.businessId).run();
  if (!result.meta.changes) return error('This report was already handled.', 409);
  const historyAction = status === 'checked' ? 'REPORT_CHECKED' : status === 'approved' ? 'REQUEST_APPROVED' : 'REQUEST_DENIED';
  await addHistory(db, auth, historyAction, `${record.name} · ${record.type} · ${record.product}`);
  return response({ request: record });
}

function manilaDate(date: Date): { year: number; month: number; day: number; hour: number; weekday: number } {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23', weekday: 'short' }).formatToParts(date);
  const value = (name: string) => Number(parts.find((part) => part.type === name)?.value ?? 0);
  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return { year: value('year'), month: value('month'), day: value('day'), hour: value('hour'), weekday: dayNames.indexOf(parts.find((part) => part.type === 'weekday')?.value ?? '') };
}
function centsOf(sale: Row): number { return Number(sale.totalCents ?? Math.round(Number(sale.total ?? 0) * 100)); }
async function buildReport(db: D1Database, businessId: string, periodValue: string, offsetValue: number): Promise<Response> {
  const period = ['day', 'week', 'month', 'year'].includes(periodValue) ? periodValue : 'week';
  const offset = Number.isFinite(offsetValue) ? Math.trunc(offsetValue) : 0;
  const sales = await rowPayloads(db, 'sales', businessId, 'ORDER BY timestamp ASC');
  const current = manilaDate(new Date());
  const start = new Date(); const end = new Date();
  const labels: string[] = [];
  if (period === 'day') {
    const startWall = new Date(Date.UTC(current.year, current.month - 1, current.day + offset) - 8 * 3600000);
    start.setTime(startWall.getTime()); end.setTime(startWall.getTime() + 86400000);
    labels.push(...Array.from({ length: 24 }, (_, hour) => `${hour % 12 || 12}${hour < 12 ? 'a' : 'p'}`));
  } else if (period === 'week') {
    const mondayOffset = current.weekday;
    const startWall = new Date(Date.UTC(current.year, current.month - 1, current.day - mondayOffset + offset * 7) - 8 * 3600000);
    start.setTime(startWall.getTime()); end.setTime(startWall.getTime() + 7 * 86400000);
    labels.push('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun');
  } else if (period === 'month') {
    const startWall = new Date(Date.UTC(current.year, current.month - 1 + offset, 1) - 8 * 3600000);
    const endWall = new Date(Date.UTC(current.year, current.month + offset, 1) - 8 * 3600000);
    start.setTime(startWall.getTime()); end.setTime(endWall.getTime());
    labels.push(...Array.from({ length: (endWall.getTime() - startWall.getTime()) / 86400000 }, (_, index) => String(index + 1)));
  } else {
    const startWall = new Date(Date.UTC(current.year + offset, 0, 1) - 8 * 3600000);
    const endWall = new Date(Date.UTC(current.year + offset + 1, 0, 1) - 8 * 3600000);
    start.setTime(startWall.getTime()); end.setTime(endWall.getTime());
    labels.push('Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec');
  }
  const filtered = sales.filter((sale) => { const at = Date.parse(String(sale.timestamp ?? '')); return Number.isFinite(at) && at >= start.getTime() && at < end.getTime(); });
  const totalSalesCents = filtered.reduce((sum, sale) => sum + centsOf(sale), 0);
  const buckets = labels.map((label) => ({ label, totalCents: 0 }));
  const top = new Map<string, { name: string; quantity: number; amountCents: number }>();
  for (const sale of filtered) {
    const date = manilaDate(new Date(String(sale.timestamp))); const index = period === 'day' ? date.hour : period === 'week' ? date.weekday : period === 'month' ? date.day - 1 : date.month - 1;
    if (buckets[index]) buckets[index].totalCents += centsOf(sale);
    for (const raw of Array.isArray(sale.items) ? sale.items as Row[] : []) {
      const key = String(raw.itemId ?? raw.nameSnapshot ?? 'Product');
      const entry = top.get(key) ?? { name: String(raw.nameSnapshot ?? 'Product'), quantity: 0, amountCents: 0 };
      entry.quantity += Number(raw.qty ?? raw.quantity ?? 1); entry.amountCents += Number(raw.subtotalCents ?? Math.round(Number(raw.subtotal ?? 0) * 100)); top.set(key, entry);
    }
  }
  const topSelling = [...top.values()].sort((a, b) => b.quantity - a.quantity || b.amountCents - a.amountCents).slice(0, 8).map((item, index) => ({ rank: index + 1, ...item }));
  const orderCount = filtered.length; const currentPeriod = offset === 0;
  return response({ period, periodLabel: currentPeriod ? `This ${period}` : `${start.toLocaleDateString('en-US', { timeZone: 'Asia/Manila' })} – ${new Date(end.getTime() - 1000).toLocaleDateString('en-US', { timeZone: 'Asia/Manila' })}`, caption: currentPeriod ? `Sales this ${period}` : `Sales for selected ${period}`, canGoNext: offset < 0, totalSalesCents, orderCount, summaryText: orderCount ? `Average order value: ₱${(totalSalesCents / orderCount / 100).toFixed(2)}` : 'No checkout sales recorded for this period yet.', topSelling, buckets, hasSales: orderCount > 0 });
}
async function buildBestDay(db: D1Database, businessId: string, rangeValue: string): Promise<Response> {
  const range = ['7', '30', 'month', 'all'].includes(rangeValue) ? rangeValue : '30';
  const sales = await rowPayloads(db, 'sales', businessId, 'ORDER BY timestamp DESC'); const nowDate = new Date();
  const filtered = sales.filter((sale) => {
    const at = Date.parse(String(sale.timestamp ?? '')); if (!Number.isFinite(at)) return false;
    if (range === '7' && at < nowDate.getTime() - 7 * 86400000) return false;
    if (range === '30' && at < nowDate.getTime() - 30 * 86400000) return false;
    if (range === 'month') { const wall = manilaDate(new Date(at)); const current = manilaDate(nowDate); if (wall.month !== current.month || wall.year !== current.year) return false; }
    return true;
  });
  const totals = new Map<string, { id: string; name: string; days: number[] }>();
  for (const sale of filtered) {
    const weekday = manilaDate(new Date(String(sale.timestamp))).weekday;
    for (const raw of Array.isArray(sale.items) ? sale.items as Row[] : []) {
      const productId = String(raw.itemId ?? raw.nameSnapshot ?? 'Product');
      const product = totals.get(productId) ?? { id: productId, name: String(raw.nameSnapshot ?? 'Product'), days: [0, 0, 0, 0, 0, 0, 0] };
      product.days[weekday] += Number(raw.qty ?? raw.quantity ?? 1); totals.set(productId, product);
    }
  }
  return response({ products: [...totals.values()].sort((a, b) => b.days.reduce((x, y) => x + y, 0) - a.days.reduce((x, y) => x + y, 0)).slice(0, 5), hasSales: filtered.length > 0 });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    let result: Response;
    try { result = await handle(request, env); }
    catch (cause) {
      console.error('TownMart API request failed', cause);
      result = error('The request could not be completed. Please retry.', 500);
    }
    const headers = new Headers(result.headers);
    for (const [key, value] of Object.entries(corsHeaders)) headers.set(key, value);
    headers.set('x-content-type-options', 'nosniff');
    return new Response(result.body, { status: result.status, statusText: result.statusText, headers });
  },
};
