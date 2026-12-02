'use strict';
// Faux serveur Yahoo pour les tests. Symboles speciaux :
//   NOPE -> 404   LIMIT -> 429   DOWN -> 500   NULLB -> une barre avec valeur nulle
//   stats.refuse = 429 (ou 403, 500...) : TOUTES les requetes de graphique sont refusees

const http = require('http');

const STEP = { '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '60m': 3600, '1d': 86400, '1wk': 604800 };

function buildChart(sym, params) {
  const step = STEP[params.get('interval')] || 86400;
  const range = params.get('range');
  const n = (range === '1d' || range === '5d' || range === '1mo') ? 5 : 60;
  const end = Math.floor(Date.now() / 1000 / step) * step;
  const base = sym === 'EURUSD=X' ? 1.08 : 100;
  const ts = [], open = [], high = [], low = [], close = [], vol = [];
  for (let i = 0; i < n; i++) {
    const p = base + Math.sin(i / 3) * base * 0.01;
    ts.push(end - (n - 1 - i) * step);
    open.push(p);
    close.push(p + base * 0.001);
    high.push(p + base * 0.004);
    low.push(p - base * 0.004);
    vol.push(1000 + i);
  }
  if (sym === 'NULLB') close[10] = null;
  const last = close[n - 1];
  return {
    chart: {
      error: null,
      result: [{
        meta: {
          currency: 'USD', exchangeName: 'NMS', longName: sym + ' Inc',
          regularMarketPrice: last, chartPreviousClose: close[0],
          priceHint: sym === 'EURUSD=X' ? 4 : 2
        },
        timestamp: ts,
        indicators: { quote: [{ open: open, high: high, low: low, close: close, volume: vol }] }
      }]
    }
  };
}

function createMock() {
  const stats = { chart: 0, search: 0, ua: '', urls: [] };
  const server = http.createServer(function (req, res) {
    const u = new URL(req.url, 'http://x');
    stats.urls.push(req.url);
    stats.ua = req.headers['user-agent'] || '';
    const send = function (code, obj) {
      res.writeHead(code, { 'Content-Type': 'application/json' });
      res.end(typeof obj === 'string' ? obj : JSON.stringify(obj));
    };
    const m = u.pathname.match(/^\/v8\/finance\/chart\/(.+)$/);
    if (m) {
      stats.chart++;
      if (stats.refuse) return send(stats.refuse, 'refuse');
      const sym = decodeURIComponent(m[1]);
      if (sym === 'NOPE') {
        return send(404, { chart: { result: null, error: { code: 'Not Found', description: 'x' } } });
      }
      if (sym === 'LIMIT') return send(429, 'Too Many Requests');
      if (sym === 'DOWN') return send(500, 'boom');
      return send(200, buildChart(sym, u.searchParams));
    }
    if (u.pathname === '/v1/finance/search') {
      stats.search++;
      return send(200, {
        quotes: [
          { symbol: 'AAPL', shortname: 'Apple Inc.', exchDisp: 'NASDAQ', quoteType: 'EQUITY' },
          { shortname: 'Sans symbole' }
        ]
      });
    }
    send(404, {});
  });
  return new Promise(function (resolve) {
    server.listen(0, '127.0.0.1', function () {
      resolve({
        url: 'http://127.0.0.1:' + server.address().port,
        stats: stats,
        close: function () { server.close(); }
      });
    });
  });
}

module.exports = { createMock: createMock };
