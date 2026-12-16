-- 0005_full_normalization.sql
-- Additive 3NF normalization migration (zero destructive changes, 100% backward-compatible).
-- Normalizes:
--   1. users.business_ids_json  -> user_businesses (many-to-many join table)
--   2. businesses.categories_json -> categories (per-business normalized categories)
--   3. held_orders.items_json   -> held_order_items (normalized line items)
--   4. refunds.items_json       -> refund_items (normalized refund line items)
--   5. products.payload_json core scalar fields -> category_id, category_name,
--      sub_category, price_cents, low_stock_threshold, catalog_listed

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS user_businesses (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  assigned_at TEXT NOT NULL,
  PRIMARY KEY (user_id, business_id)
);
CREATE INDEX IF NOT EXISTS idx_user_businesses_biz ON user_businesses(business_id);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  UNIQUE (business_id, name_key)
);
CREATE INDEX IF NOT EXISTS idx_categories_business ON categories(business_id, sort_order, name);

CREATE TABLE IF NOT EXISTS held_order_items (
  id TEXT PRIMARY KEY,
  held_order_id TEXT NOT NULL REFERENCES held_orders(id) ON DELETE CASCADE,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL DEFAULT '',
  product_name TEXT NOT NULL DEFAULT '',
  sell_unit TEXT NOT NULL DEFAULT 'piece',
  quantity REAL NOT NULL DEFAULT 1,
  unit_price_cents INTEGER NOT NULL DEFAULT 0,
  subtotal_cents INTEGER NOT NULL DEFAULT 0,
  is_menu_product INTEGER NOT NULL DEFAULT 0,
  size_name TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_held_order_items_order ON held_order_items(held_order_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_held_order_items_biz ON held_order_items(business_id);

CREATE TABLE IF NOT EXISTS refund_items (
  id TEXT PRIMARY KEY,
  refund_id TEXT NOT NULL REFERENCES refunds(id) ON DELETE CASCADE,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL DEFAULT '',
  product_name TEXT NOT NULL DEFAULT '',
  quantity REAL NOT NULL DEFAULT 1,
  unit_price_cents INTEGER NOT NULL DEFAULT 0,
  refund_cents INTEGER NOT NULL DEFAULT 0,
  is_menu_product INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_refund_items_refund ON refund_items(refund_id);
CREATE INDEX IF NOT EXISTS idx_refund_items_biz ON refund_items(business_id);

-- Additive scalar columns on products (mirrors core fields out of payload_json)
ALTER TABLE products ADD COLUMN category_id TEXT DEFAULT NULL REFERENCES categories(id) ON DELETE SET NULL;
ALTER TABLE products ADD COLUMN category_name TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN sub_category TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN price_cents INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN low_stock_threshold INTEGER NOT NULL DEFAULT 5;
ALTER TABLE products ADD COLUMN catalog_listed INTEGER NOT NULL DEFAULT 1;
CREATE INDEX IF NOT EXISTS idx_products_category ON products(business_id, category_id);
