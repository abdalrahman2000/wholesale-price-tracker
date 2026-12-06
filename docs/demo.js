// Browser demo logic for the Wholesale Price Tracker API.
// Mirrors the behavior of server.js on an in-memory dataset so visitors can
// try every endpoint without running the Node server. DOM-free and testable.
(function (global) {
  'use strict';

  var TIERS = { A: 10, B: 5, C: 0 };

  function createDemoAPI() {
    var nextProductId = 7;
    var nextPriceId = 13;

    var products = [
      { id: 1, name: 'Pistachio Baklava', category: 'baklava', unit: 'kg' },
      { id: 2, name: 'Walnut Baklava', category: 'baklava', unit: 'kg' },
      { id: 3, name: 'Kunafa Dough', category: 'kunafa', unit: 'kg' },
      { id: 4, name: 'Mamoul Dates', category: 'cookies', unit: 'kg' },
      { id: 5, name: 'Barazek', category: 'cookies', unit: 'kg' },
      { id: 6, name: 'Turkish Delight', category: 'confectionery', unit: 'kg' }
    ];

    var history = [
      { id: 1, product_id: 1, price: 16.65, note: 'opening price', effective_from: '2025-09-07' },
      { id: 2, product_id: 1, price: 18.5, note: 'raw material cost update', effective_from: '2025-11-26' },
      { id: 3, product_id: 2, price: 10.8, note: 'opening price', effective_from: '2025-09-07' },
      { id: 4, product_id: 2, price: 12.0, note: 'raw material cost update', effective_from: '2025-11-26' },
      { id: 5, product_id: 3, price: 3.83, note: 'opening price', effective_from: '2025-09-07' },
      { id: 6, product_id: 3, price: 4.25, note: 'raw material cost update', effective_from: '2025-11-26' },
      { id: 7, product_id: 4, price: 8.78, note: 'opening price', effective_from: '2025-09-07' },
      { id: 8, product_id: 4, price: 9.75, note: 'raw material cost update', effective_from: '2025-11-26' },
      { id: 9, product_id: 5, price: 7.65, note: 'opening price', effective_from: '2025-09-07' },
      { id: 10, product_id: 5, price: 8.5, note: 'raw material cost update', effective_from: '2025-11-26' },
      { id: 11, product_id: 6, price: 5.4, note: 'opening price', effective_from: '2025-09-07' },
      { id: 12, product_id: 6, price: 6.0, note: 'raw material cost update', effective_from: '2025-11-26' }
    ];

    function currentPrice(productId) {
      var latest = null;
      for (var i = 0; i < history.length; i++) {
        if (history[i].product_id === productId && (!latest || history[i].id > latest.id)) latest = history[i];
      }
      return latest;
    }

    return {
      // GET /api/products
      listProducts: function () {
        return products.map(function (p) {
          var price = currentPrice(p.id);
          return {
            id: p.id, name: p.name, category: p.category, unit: p.unit,
            price: price.price, currency: 'USD', price_since: price.effective_from
          };
        });
      },
      // GET /api/products/:id/price-history
      getHistory: function (productId) {
        return history
          .filter(function (h) { return h.product_id === productId; })
          .sort(function (a, b) { return b.id - a.id; });
      },
      // GET /api/price-list?tier=X
      getPriceList: function (tier) {
        var discount = TIERS[tier];
        if (discount === undefined) return { error: 'tier must be A, B or C' };
        return this.listProducts().map(function (p) {
          return {
            product_id: p.id, name: p.name, category: p.category, unit: p.unit,
            list_price: p.price, tier: tier,
            tier_price: Math.round(p.price * (1 - discount / 100) * 100) / 100,
            currency: 'USD'
          };
        });
      },
      // GET /api/analytics/price-changes
      getPriceChanges: function () {
        return products.map(function (p) {
          var entries = history.filter(function (h) { return h.product_id === p.id; })
            .sort(function (a, b) { return a.id - b.id; });
          var oldPrice = entries[0].price;
          var curPrice = entries[entries.length - 1].price;
          return {
            id: p.id, name: p.name, unit: p.unit,
            old_price: oldPrice, current_price: curPrice, currency: 'USD',
            change_pct: Math.round((curPrice - oldPrice) * 1000 / oldPrice) / 10
          };
        }).sort(function (a, b) { return Math.abs(b.change_pct) - Math.abs(a.change_pct); });
      },
      // POST /api/products
      addProduct: function (name, category, unit, price) {
        var p = { id: nextProductId++, name: name, category: category, unit: unit || 'kg' };
        products.push(p);
        history.push({
          id: nextPriceId++, product_id: p.id, price: price,
          note: 'opening price', effective_from: new Date().toISOString().slice(0, 10)
        });
        return p;
      },
      // POST /api/products/:id/prices
      addPrice: function (productId, price, note) {
        var entry = {
          id: nextPriceId++, product_id: productId, price: price,
          note: note || null, effective_from: new Date().toISOString().slice(0, 10)
        };
        history.push(entry);
        return entry;
      }
    };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = createDemoAPI;
  else global.createDemoAPI = createDemoAPI;
})(typeof window !== 'undefined' ? window : globalThis);
