// Wholesale Price Tracker API
// Tracks products, their wholesale price history, and customer tier pricing.
const express = require('express');
const db = require('./db');

const app = express();
app.use(express.json());

// ---------- Products ----------

// List products with their current wholesale price.
app.get('/api/products', (req, res) => {
  const rows = db.prepare(
    'SELECT * FROM product_current_prices WHERE active = 1 ORDER BY name'
  ).all();
  res.json(rows);
});

app.get('/api/products/:id', (req, res) => {
  const row = db.prepare(
    'SELECT * FROM product_current_prices WHERE id = ?'
  ).get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Product not found' });
  res.json(row);
});

// Create a product with its opening price.
app.post('/api/products', (req, res) => {
  const { name, category, unit = 'kg', price, currency = 'USD' } = req.body || {};
  if (!name || !category || price == null) {
    return res.status(400).json({ error: 'name, category and price are required' });
  }
  const info = db.prepare(
    'INSERT INTO products (name, category, unit) VALUES (?, ?, ?)'
  ).run(name, category, unit);
  db.prepare(
    'INSERT INTO price_history (product_id, price, currency, note) VALUES (?, ?, ?, ?)'
  ).run(info.lastInsertRowid, price, currency, 'opening price');
  res.status(201).json(
    db.prepare('SELECT * FROM product_current_prices WHERE id = ?').get(info.lastInsertRowid)
  );
});

// Deactivate a product (kept for history).
app.delete('/api/products/:id', (req, res) => {
  const info = db.prepare('UPDATE products SET active = 0 WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Product not found' });
  res.json({ id: Number(req.params.id), active: 0 });
});

// ---------- Prices ----------

// Record a new wholesale price; old prices stay in the history.
app.post('/api/products/:id/prices', (req, res) => {
  const { price, currency = 'USD', note } = req.body || {};
  if (price == null) return res.status(400).json({ error: 'price is required' });
  const product = db.prepare('SELECT id FROM products WHERE id = ?').get(req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  const info = db.prepare(
    'INSERT INTO price_history (product_id, price, currency, note) VALUES (?, ?, ?, ?)'
  ).run(req.params.id, price, currency, note || null);
  res.status(201).json(db.prepare('SELECT * FROM price_history WHERE id = ?').get(info.lastInsertRowid));
});

// Full price history for one product, newest first.
app.get('/api/products/:id/price-history', (req, res) => {
  const rows = db.prepare(
    'SELECT * FROM price_history WHERE product_id = ? ORDER BY id DESC'
  ).all(req.params.id);
  if (rows.length === 0) return res.status(404).json({ error: 'Product not found' });
  res.json(rows);
});

// Wholesale price list for a customer tier, with the tier discount applied.
app.get('/api/price-list', (req, res) => {
  const tier = (req.query.tier || 'C').toUpperCase();
  const discount = db.prepare(
    'SELECT discount_pct FROM tier_discounts WHERE tier = ?'
  ).get(tier);
  if (!discount) return res.status(400).json({ error: 'tier must be A, B or C' });
  const rows = db.prepare('SELECT * FROM product_current_prices WHERE active = 1 ORDER BY name').all();
  res.json(rows.map((r) => ({
    product_id: r.id,
    name: r.name,
    category: r.category,
    unit: r.unit,
    list_price: r.price,
    tier,
    tier_price: Math.round(r.price * (1 - discount.discount_pct / 100) * 100) / 100,
    currency: r.currency,
  })));
});

// ---------- Customers ----------

app.get('/api/customers', (req, res) => {
  res.json(db.prepare('SELECT * FROM customers ORDER BY name').all());
});

app.post('/api/customers', (req, res) => {
  const { name, tier = 'C', phone } = req.body || {};
  if (!name) return res.status(400).json({ error: 'name is required' });
  try {
    const info = db.prepare(
      'INSERT INTO customers (name, tier, phone) VALUES (?, ?, ?)'
    ).run(name, tier.toUpperCase(), phone || null);
    res.status(201).json(db.prepare('SELECT * FROM customers WHERE id = ?').get(info.lastInsertRowid));
  } catch (e) {
    res.status(400).json({ error: 'tier must be A, B or C' });
  }
});

// ---------- Analytics ----------

// Biggest price movers over the last N days (default 90).
app.get('/api/analytics/price-changes', (req, res) => {
  const days = Math.min(parseInt(req.query.days, 10) || 90, 3650);
  const rows = db.prepare(`
    SELECT p.id, p.name, p.unit,
           old.price AS old_price, cur.price AS current_price, cur.currency,
           ROUND((cur.price - old.price) * 100.0 / old.price, 1) AS change_pct
    FROM products p
    JOIN price_history cur ON cur.id = (SELECT MAX(id) FROM price_history WHERE product_id = p.id)
    JOIN price_history old ON old.id = (
      SELECT id FROM price_history
      WHERE product_id = p.id AND effective_from <= datetime('now', '-' || ? || ' days')
      ORDER BY id DESC LIMIT 1
    )
    WHERE p.active = 1
    ORDER BY ABS(change_pct) DESC
  `).all(days);
  res.json({ window_days: days, movers: rows });
});

app.use((req, res) => res.status(404).json({ error: 'Not found' }));

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`Wholesale Price Tracker API on http://localhost:${port}`));
}

module.exports = app;
