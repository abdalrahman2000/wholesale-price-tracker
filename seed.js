// Seed the database with demo data (wholesale sweets catalogue).
// Usage: node seed.js
const db = require('./db');

const products = [
  ['Pistachio Baklava', 'baklava', 'kg', 18.5],
  ['Walnut Baklava', 'baklava', 'kg', 12.0],
  ['Kunafa Dough', 'kunafa', 'kg', 4.25],
  ['Mamoul Dates', 'cookies', 'kg', 9.75],
  ['Barazek', 'cookies', 'kg', 8.5],
  ['Turkish Delight', 'confectionery', 'kg', 6.0],
];

const customers = [
  ['Al-Sham Sweets Shop', 'A', '+963 11 000 0001'],
  ['Damascus Corner Market', 'B', '+963 11 000 0002'],
  ['Old City Kiosk', 'C', null],
];

function seed() {
  const count = db.prepare('SELECT COUNT(*) AS n FROM products').get().n;
  if (count > 0) {
    console.log('Database already seeded, skipping.');
    return;
  }
  const insertProduct = db.prepare('INSERT INTO products (name, category, unit) VALUES (?, ?, ?)');
  const insertPrice = db.prepare(
    "INSERT INTO price_history (product_id, price, currency, effective_from, note) VALUES (?, ?, 'USD', datetime('now', ?), ?)"
  );
  const insertCustomer = db.prepare('INSERT INTO customers (name, tier, phone) VALUES (?, ?, ?)');

  for (const [name, category, unit, price] of products) {
    const info = insertProduct.run(name, category, unit);
    // Opening price 3 months ago, then a current price after a cost update.
    insertPrice.run(info.lastInsertRowid, Math.round(price * 0.9 * 100) / 100, '-90 days', 'opening price');
    insertPrice.run(info.lastInsertRowid, price, '-10 days', 'raw material cost update');
  }
  for (const [name, tier, phone] of customers) insertCustomer.run(name, tier, phone);
  console.log(`Seeded ${products.length} products and ${customers.length} customers.`);
}

seed();
