-- 0004_normalized_overhaul.sql
-- Normalized relational tables for granular staff permissions, suppliers,
-- purchase/cost tracking (unit/pack/dozen), recipes, sale line items,
-- held/packing orders, refunds, recent actions undo, and 24-hour cloud backups.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS staff_permissions (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  business_id TEXT NOT NULL DEFAULT '*',
  can_checkout INTEGER NOT NULL DEFAULT 1,
  can_add_product INTEGER NOT NULL DEFAULT 1,
  can_edit_product INTEGER NOT NULL DEFAULT 1,
  can_remove_product INTEGER NOT NULL DEFAULT 0,
  can_restock INTEGER NOT NULL DEFAULT 1,
  can_view_history INTEGER NOT NULL DEFAULT 1,
  can_refund INTEGER NOT NULL DEFAULT 0,
  can_void_hold INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, business_id)
);

CREATE TABLE IF NOT EXISTS suppliers (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL,
  contact TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE (business_id, name_key)
);
CREATE INDEX IF NOT EXISTS idx_suppliers_business ON suppliers(business_id, name_key);

CREATE TABLE IF NOT EXISTS product_purchases (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  supplier_id TEXT DEFAULT NULL REFERENCES suppliers(id) ON DELETE SET NULL,
  supplier_name TEXT NOT NULL DEFAULT '',
  unit_type TEXT NOT NULL DEFAULT 'piece',
  units_per_pack INTEGER NOT NULL DEFAULT 1,
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_cost_cents INTEGER NOT NULL DEFAULT 0,
  pack_cost_cents INTEGER NOT NULL DEFAULT 0,
  dozen_cost_cents INTEGER NOT NULL DEFAULT 0,
  purchased_at TEXT NOT NULL,
  expiry_date TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_product_purchases_biz_prod ON product_purchases(business_id, product_id, purchased_at DESC);
CREATE INDEX IF NOT EXISTS idx_product_purchases_supplier ON product_purchases(business_id, supplier_id);

CREATE TABLE IF NOT EXISTS product_recipes (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  menu_product_id TEXT NOT NULL,
  size_id TEXT NOT NULL DEFAULT '',
  ingredient_product_id TEXT NOT NULL,
  ingredient_name TEXT NOT NULL DEFAULT '',
  amount REAL NOT NULL DEFAULT 0,
  unit TEXT NOT NULL DEFAULT '',
  unit_cost_cents INTEGER NOT NULL DEFAULT 0,
  line_cost_cents INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_product_recipes_menu ON product_recipes(business_id, menu_product_id);

CREATE TABLE IF NOT EXISTS sale_items (
  id TEXT PRIMARY KEY,
  sale_id TEXT NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  sell_unit TEXT NOT NULL DEFAULT 'piece',
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price_cents INTEGER NOT NULL DEFAULT 0,
  subtotal_cents INTEGER NOT NULL DEFAULT 0,
  cost_cents INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sale_items_sale ON sale_items(sale_id);
CREATE INDEX IF NOT EXISTS idx_sale_items_biz_created ON sale_items(business_id, created_at DESC);

CREATE TABLE IF NOT EXISTS held_orders (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  user_name TEXT NOT NULL DEFAULT '',
  label TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'HELD',
  items_json TEXT NOT NULL DEFAULT '[]',
  total_cents INTEGER NOT NULL DEFAULT 0,
  void_reason TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_held_orders_biz_status ON held_orders(business_id, status, updated_at DESC);

CREATE TABLE IF NOT EXISTS refunds (
  id TEXT PRIMARY KEY,
  sale_id TEXT NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  user_name TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '',
  restock_items INTEGER NOT NULL DEFAULT 1,
  items_json TEXT NOT NULL DEFAULT '[]',
  refund_cents INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_refunds_biz_created ON refunds(business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_refunds_sale ON refunds(sale_id);

CREATE TABLE IF NOT EXISTS recent_actions (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  user_name TEXT NOT NULL DEFAULT '',
  action_type TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  summary TEXT NOT NULL,
  before_json TEXT DEFAULT NULL,
  after_json TEXT DEFAULT NULL,
  undone INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_recent_actions_biz_created ON recent_actions(business_id, created_at DESC);

CREATE TABLE IF NOT EXISTS backups (
  id TEXT PRIMARY KEY,
  scope TEXT NOT NULL DEFAULT 'ALL',
  business_id TEXT NOT NULL DEFAULT '',
  trigger_type TEXT NOT NULL DEFAULT 'SCHEDULED_24H',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  summary_json TEXT NOT NULL DEFAULT '{}',
  snapshot_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_backups_created ON backups(created_at DESC);

-- Safe additive columns on products
ALTER TABLE products ADD COLUMN deleted_at TEXT DEFAULT NULL;
ALTER TABLE products ADD COLUMN rest_until TEXT DEFAULT NULL;
ALTER TABLE products ADD COLUMN is_dairy INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN is_pack_product INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN items_per_pack INTEGER NOT NULL DEFAULT 1;
ALTER TABLE products ADD COLUMN pack_cost_cents INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN unit_cost_cents INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN supplier_name TEXT NOT NULL DEFAULT '';

-- Safe additive columns on sales
ALTER TABLE sales ADD COLUMN user_id TEXT DEFAULT '';
ALTER TABLE sales ADD COLUMN user_name TEXT DEFAULT '';
ALTER TABLE sales ADD COLUMN user_role TEXT DEFAULT '';
ALTER TABLE sales ADD COLUMN status TEXT NOT NULL DEFAULT 'COMPLETED';
ALTER TABLE sales ADD COLUMN packing_status TEXT NOT NULL DEFAULT 'NONE';
ALTER TABLE sales ADD COLUMN refunded_cents INTEGER NOT NULL DEFAULT 0;
