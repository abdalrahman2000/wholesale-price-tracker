// Database layer: SQLite via the built-in node:sqlite module (no native deps).
const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'tracker.db');
const db = new DatabaseSync(DB_PATH);

db.exec(`
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'kg',
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS price_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id),
  price REAL NOT NULL CHECK (price >= 0),
  currency TEXT NOT NULL DEFAULT 'USD',
  effective_from TEXT NOT NULL DEFAULT (datetime('now')),
  note TEXT
);

CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'C' CHECK (tier IN ('A', 'B', 'C')),
  phone TEXT
);

CREATE TABLE IF NOT EXISTS tier_discounts (
  tier TEXT PRIMARY KEY,
  discount_pct REAL NOT NULL
);

INSERT OR IGNORE INTO tier_discounts (tier, discount_pct) VALUES
  ('A', 10.0),
  ('B', 5.0),
  ('C', 0.0);

CREATE VIEW IF NOT EXISTS product_current_prices AS
SELECT p.id, p.name, p.category, p.unit, p.active,
       ph.price, ph.currency, ph.effective_from AS price_since
FROM products p
JOIN price_history ph ON ph.product_id = p.id
WHERE ph.id = (SELECT MAX(id) FROM price_history WHERE product_id = p.id);
`);

module.exports = db;
