// Smoke test: starts the API on an ephemeral port and exercises every endpoint.
process.env.DB_PATH = ':memory:';
const assert = require('node:assert');

async function main() {
  require('./seed'); // seeds the in-memory database
  const app = require('./server');

  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  let passed = 0;

  async function check(name, fn) {
    await fn();
    passed += 1;
    console.log(`PASS ${name}`);
  }

  await check('GET /api/products returns seeded products', async () => {
    const r = await fetch(`${base}/api/products`);
    assert.strictEqual(r.status, 200);
    const body = await r.json();
    assert.ok(body.length >= 6);
    assert.ok(body[0].price > 0);
  });

  await check('GET /api/products/:id', async () => {
    const r = await fetch(`${base}/api/products/1`);
    assert.strictEqual(r.status, 200);
    assert.strictEqual((await r.json()).id, 1);
  });

  await check('POST /api/products creates with opening price', async () => {
    const r = await fetch(`${base}/api/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Ghriba', category: 'cookies', price: 7.25 }),
    });
    assert.strictEqual(r.status, 201);
    assert.strictEqual((await r.json()).price, 7.25);
  });

  await check('POST /api/products/:id/prices records history', async () => {
    const r = await fetch(`${base}/api/products/1/prices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ price: 20.0, note: 'pistachio shortage' }),
    });
    assert.strictEqual(r.status, 201);
    const hist = await (await fetch(`${base}/api/products/1/price-history`)).json();
    assert.strictEqual(hist.length, 3);
    assert.strictEqual(hist[0].price, 20.0);
  });

  await check('GET /api/price-list?tier=A applies 10% discount', async () => {
    const r = await fetch(`${base}/api/price-list?tier=A`);
    assert.strictEqual(r.status, 200);
    const body = await r.json();
    const item = body.find((x) => x.product_id === 1);
    assert.ok(Math.abs(item.tier_price - item.list_price * 0.9) < 0.011);
  });

  await check('GET /api/price-list rejects bad tier', async () => {
    const r = await fetch(`${base}/api/price-list?tier=Z`);
    assert.strictEqual(r.status, 400);
  });

  await check('POST /api/customers + GET /api/customers', async () => {
    const r = await fetch(`${base}/api/customers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'New Shop', tier: 'b' }),
    });
    assert.strictEqual(r.status, 201);
    const all = await (await fetch(`${base}/api/customers`)).json();
    assert.ok(all.some((c) => c.name === 'New Shop' && c.tier === 'B'));
  });

  await check('GET /api/analytics/price-changes ranks movers', async () => {
    const r = await fetch(`${base}/api/analytics/price-changes?days=90`);
    assert.strictEqual(r.status, 200);
    const body = await r.json();
    assert.ok(body.movers.length >= 6);
    const p1 = body.movers.find((m) => m.id === 1);
    assert.ok(p1.change_pct > 0);
  });

  await check('DELETE /api/products/:id deactivates', async () => {
    const r = await fetch(`${base}/api/products/2`, { method: 'DELETE' });
    assert.strictEqual(r.status, 200);
    const list = await (await fetch(`${base}/api/products`)).json();
    assert.ok(!list.some((p) => p.id === 2));
  });

  await check('404 for unknown product', async () => {
    const r = await fetch(`${base}/api/products/999`);
    assert.strictEqual(r.status, 404);
  });

  server.close();
  console.log(`\n${passed} checks passed`);
}

main().catch((e) => {
  console.error('FAIL', e);
  process.exit(1);
});
