'use strict';
// Adaptateur Yahoo Finance (interfaces NON officielles, sans cle).
// Implemente MarketDataPort. Seul fichier qui connait le format Yahoo.

const ports = require('../../../domain/ports');
const HttpErr = ports.HttpErr;

const DEFAULT_BASES = [
  'https://query1.finance.yahoo.com',
  'https://query2.finance.yahoo.com'
];
const UA = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';

// tf -> parametres Yahoo (interval, range complet, range "live", agregation).
const TF = {
  '1m': { interval: '1m', range: '7d', live: '1d' },
  '5m': { interval: '5m', range: '60d', live: '1d' },
  '15m': { interval: '15m', range: '60d', live: '5d' },
  '30m': { interval: '30m', range: '60d', live: '5d' },
  '1h': { interval: '60m', range: '6mo', live: '5d' },
  '4h': { interval: '60m', range: '1y', live: '5d', agg: 14400 },
  '1d': { interval: '1d', range: '5y', live: '5d' },
  '1w': { interval: '1wk', range: '10y', live: '1mo' }
};
const TTL = { chart: 20000, live: 3000, quote: 10000, search: 60000 };

function aggregate(bars, step) {
  const out = [];
  let cur = null;
  bars.forEach(function (b) {
    const slot = Math.floor(b[0] / step) * step;
    if (cur && cur[0] === slot) {
      if (b[2] > cur[2]) cur[2] = b[2];
      if (b[3] < cur[3]) cur[3] = b[3];
      cur[4] = b[4];
      cur[5] += b[5];
    } else {
      cur = [slot, b[1], b[2], b[3], b[4], b[5]];
      out.push(cur);
    }
  });
  return out;
}

// Convertit la reponse Yahoo en barres [t, o, h, l, c, v] sans valeur nulle.
function parseBars(r) {
  const ts = r.timestamp || [];
  const ind = r.indicators && r.indicators.quote && r.indicators.quote[0];
  const q = ind || {};
  const bars = [];
  for (let i = 0; i < ts.length; i++) {
    const o = q.open && q.open[i];
    const h = q.high && q.high[i];
    const l = q.low && q.low[i];
    const c = q.close && q.close[i];
    const v = q.volume && q.volume[i];
    if (![ts[i], o, h, l, c].every(Number.isFinite)) continue;
    bars.push([ts[i], o, h, l, c, Number.isFinite(v) ? v : 0]);
  }
  bars.sort(function (a, b) { return a[0] - b[0]; });
  return bars;
}

function decimals(symbol, price, hint) {
  if (/=X$/i.test(symbol) && price < 20) return 5;
  if (Number.isInteger(hint) && hint >= 0 && hint <= 8) return hint;
  if (price >= 100) return 2;
  if (price >= 10) return 3;
  return 4;
}

function createYahoo(opts) {
  const o = opts || {};
  const cache = o.cache;
  const doFetch = o.fetchImpl || fetch;
  const bases = o.bases && o.bases.length ? o.bases : DEFAULT_BASES;
  const timeoutMs = o.timeoutMs || 10000;
  const breaker = o.breaker || null;

  function run(key, ttl, fn) {
    return cache ? cache.wrap(key, ttl, fn) : fn();
  }

  // Appelle Yahoo (query1 puis query2 si reseau/5xx). Le message d'erreur
  // ne contient jamais l'adresse appelee.
  async function request(pathAndQuery) {
    if (breaker) breaker.check();                 // en pause : on n'appelle pas Yahoo
    try {
      const out = await rawRequest(pathAndQuery);
      if (breaker) breaker.ok();
      return out;
    } catch (e) {
      if (breaker) breaker.fail(e);
      throw e;
    }
  }

  async function rawRequest(pathAndQuery) {
    for (const base of bases) {
      let res;
      try {
        res = await doFetch(base + pathAndQuery, {
          headers: { 'User-Agent': UA, 'Accept': 'application/json' },
          signal: AbortSignal.timeout(timeoutMs)
        });
      } catch (e) {
        continue;
      }
      if (res.status === 404) throw new HttpErr(404, 'Symbole introuvable');
      if (res.status === 429) throw new HttpErr(429, 'Limite atteinte, réessayez');
      if (res.status === 401 || res.status === 403) throw new HttpErr(403, 'Accès refusé par le fournisseur');
      if (!res.ok) continue;
      try {
        return await res.json();
      } catch (e) {
        continue;
      }
    }
    throw new HttpErr(502, 'Fournisseur de données injoignable');
  }

  async function chartRaw(symbol, interval, range) {
    const json = await request('/v8/finance/chart/' + encodeURIComponent(symbol) +
      '?interval=' + interval + '&range=' + range + '&includePrePost=false');
    const ch = json && json.chart;
    if (ch && ch.error) {
      const nf = /not found/i.test(String(ch.error.code));
      throw new HttpErr(nf ? 404 : 502, nf ? 'Symbole introuvable' : 'Fournisseur de données injoignable');
    }
    const r = ch && ch.result && ch.result[0];
    if (!r) throw new HttpErr(404, 'Symbole introuvable');
    return r;
  }

  function getChart(symbol, tf, live) {
    const cfg = TF[tf];
    if (!cfg) return Promise.reject(new HttpErr(400, 'Unité de temps invalide'));
    const isLive = !!live;
    const key = 'yahoo:chart:' + symbol + ':' + tf + ':' + (isLive ? 1 : 0);
    return run(key, isLive ? TTL.live : TTL.chart, async function () {
      const r = await chartRaw(symbol, cfg.interval, isLive ? cfg.live : cfg.range);
      let bars = parseBars(r);
      if (cfg.agg) bars = aggregate(bars, cfg.agg);
      const m = r.meta || {};
      const last = bars.length ? bars[bars.length - 1][4] : NaN;
      const price = Number.isFinite(m.regularMarketPrice) ? m.regularMarketPrice : last;
      return {
        symbol: symbol,
        tf: tf,
        live: isLive,
        meta: {
          name: m.longName || m.shortName || symbol,
          cur: m.currency || '',
          exch: m.exchangeName || '',
          dec: decimals(symbol, price, m.priceHint),
          price: Number.isFinite(price) ? price : null
        },
        bars: bars
      };
    });
  }

  function getQuote(symbol) {
    return run('yahoo:quote:' + symbol, TTL.quote, async function () {
      const r = await chartRaw(symbol, '1d', '5d');
      const m = r.meta || {};
      const price = m.regularMarketPrice;
      if (!Number.isFinite(price)) throw new HttpErr(404, 'Symbole introuvable');
      const prevRaw = Number.isFinite(m.chartPreviousClose) ? m.chartPreviousClose : m.previousClose;
      const prev = Number.isFinite(prevRaw) ? prevRaw : price;
      const chg = price - prev;
      return {
        symbol: symbol,
        name: m.longName || m.shortName || symbol,
        cur: m.currency || '',
        price: price,
        prev: prev,
        chg: chg,
        pct: prev ? (chg / prev) * 100 : 0,
        dec: decimals(symbol, price, m.priceHint)
      };
    });
  }

  function search(q) {
    return run('yahoo:search:' + q.toLowerCase(), TTL.search, async function () {
      const json = await request('/v1/finance/search?q=' + encodeURIComponent(q) +
        '&quotesCount=12&newsCount=0&listsCount=0');
      const list = (json && json.quotes) || [];
      const results = list
        .filter(function (x) { return x && typeof x.symbol === 'string' && x.symbol; })
        .map(function (x) {
          return {
            symbol: x.symbol,
            name: x.shortname || x.longname || x.symbol,
            exch: x.exchDisp || x.exchange || '',
            type: x.quoteType || ''
          };
        });
      return { results: results };
    });
  }

  return {
    id: 'yahoo',
    capabilities: {
      assets: ['stock', 'forex', 'crypto', 'index', 'future'],
      tfs: ports.TIMEFRAMES.slice()
    },
    getChart: getChart,
    getQuote: getQuote,
    search: search
  };
}

module.exports = { createYahoo: createYahoo, aggregate: aggregate };
