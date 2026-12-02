'use strict';
// SEUL fichier du navigateur qui connait les routes /api/*.
GT.api = (function () {
  function fail(status, message) {
    const e = new Error(message);
    e.status = status;
    return e;
  }

  async function call(path, params) {
    const qs = new URLSearchParams(params).toString();
    let res;
    try {
      res = await fetch(path + '?' + qs, { cache: 'no-store' });
    } catch (e) {
      throw fail(0, 'Serveur injoignable');
    }
    let json = null;
    try { json = await res.json(); } catch (e) { /* corps non JSON */ }
    if (!res.ok) throw fail(res.status, (json && json.error) || 'Erreur ' + res.status);
    return json;
  }

  return {
    chart: function (symbol, tf, live) {
      const p = { symbol: symbol, tf: tf };
      if (live) p.live = '1';
      return call('/api/chart', p);
    },
    quotes: function (symbols) {
      return call('/api/quotes', { symbols: symbols.join(',') });
    },
    search: function (q) {
      return call('/api/search', { q: q });
    }
  };
})();
