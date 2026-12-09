/*
 * Admin Panel access configuration.
 *
 * The D1-backed Admin API URL is public. Keep OWNER_ACCESS_CODE in the
 * Cloudflare Worker secret and never publish the real code here.
 *
 * This file is public; the code is checked by the server-side
 * /api/owner/login route.
 */
window.INVENTORY_OWNER_CONFIG = {
  apiBaseUrl: "https://townmart-api.townmart-cloudflare-api.workers.dev",
  accessCode: "",
  unlockMinutes: 30,
};
