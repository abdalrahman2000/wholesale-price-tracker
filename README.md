# Wholesale Price Tracker API

A REST API for wholesale distributors to track product prices over time and
quote the right price to each customer tier. Built with Node.js, Express and
SQLite (via the built-in `node:sqlite` module, so there are no native
dependencies to compile).

## Try it

- **Interactive demo (no setup):** <https://abdalrahman2000.github.io/wholesale-price-tracker/> -
  runs in your browser on the demo dataset, mirroring every endpoint.
- **Run the real server in your browser:** <https://stackblitz.com/github/abdalrahman2000/wholesale-price-tracker> -
  boots the actual Node.js API in a web container (`npm install && npm start`,
  then open the preview at `/api/products`).
- **Locally:** `npm install && npm run seed && npm start`.

## What it does

- Keeps a catalogue of products with their **current wholesale price**
- Records every price change, so the **full price history** of a product is
  one query away
- Generates a **price list per customer tier** (A / B / C) with the tier
  discount applied automatically
- Ranks the **biggest price movers** over any time window, so cost increases
  never go unnoticed
- Ships with demo data from a wholesale sweets catalogue (`npm run seed`)

## Tech stack

- **Node.js 22+** (uses the built-in SQLite module and global `fetch`)
- **Express 4** for the REST layer
- **SQLite** for storage, with a view for current prices and SQL window logic
  for the analytics endpoint

## Quick start

```bash
npm install
npm run seed    # loads demo products and customers (optional)
npm start       # serves on http://localhost:3000
```

Run the smoke test (in-memory database, no setup needed):

```bash
npm test
```

## Endpoints

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/products` | All active products with current price |
| GET | `/api/products/:id` | One product with current price |
| POST | `/api/products` | Create a product `{name, category, unit?, price, currency?}` |
| DELETE | `/api/products/:id` | Deactivate a product (history is kept) |
| POST | `/api/products/:id/prices` | Record a new price `{price, currency?, note?}` |
| GET | `/api/products/:id/price-history` | Full price history, newest first |
| GET | `/api/price-list?tier=A` | Price list with the tier discount applied |
| GET | `/api/customers` | All customers |
| POST | `/api/customers` | Create a customer `{name, tier?, phone?}` |
| GET | `/api/analytics/price-changes?days=90` | Biggest price movers in the window |

## Example

```bash
curl -X POST http://localhost:3000/api/products/1/prices \
  -H 'Content-Type: application/json' \
  -d '{"price": 20.0, "note": "pistachio shortage"}'
```

```json
{
  "id": 7,
  "product_id": 1,
  "price": 20,
  "currency": "USD",
  "effective_from": "2026-12-06 09:05:00",
  "note": "pistachio shortage"
}
```

```bash
curl 'http://localhost:3000/api/price-list?tier=A'
```

```json
[
  {
    "product_id": 2,
    "name": "Walnut Baklava",
    "category": "baklava",
    "unit": "kg",
    "list_price": 12,
    "tier": "A",
    "tier_price": 10.8,
    "currency": "USD"
  }
]
```

## Project layout

```
server.js   Express app and routes
db.js       SQLite schema (products, price_history, customers, tiers)
seed.js     Demo data loader
test.js     Smoke test covering every endpoint
docs/       Interactive browser demo (GitHub Pages)
```

The demo data is illustrative only and not real pricing.
