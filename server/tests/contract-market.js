'use strict';
// Test de contrat : tout adaptateur de marche doit le passer.
// Utilisation reelle (avec le vrai Yahoo) : node server/tests/contract-market.js real

const ports = require('../domain/ports');

// opts : { good, missing, quota (ou null), down (ou null), secrets:[textes interdits] }
async function runContract(adapter, opts) {
  const fails = [];
  const check = function (cond, msg) { if (!cond) fails.push(msg); };
  const errOf = async function (fn) {
    try { await fn(); return null; } catch (e) { return e; }
  };
  const num = function (x) { return typeof x === 'number' && Number.isFinite(x); };
  const leaks = function (text) {
    return (opts.secrets || []).some(function (s) { return String(text).indexOf(s) !== -1; });
  };

  try { ports.assertMarketPort(adapter); } catch (e) { return [e.message]; }

  for (const tf of ['1d', '1h', '4h']) {
    const r = await adapter.getChart(opts.good, tf, false);
    check(r.symbol === opts.good && r.tf === tf && r.live === false, tf + ' : en-tete du graphique');
    check(r.meta && typeof r.meta.name === 'string' && typeof r.meta.cur === 'string' &&
      typeof r.meta.exch === 'string' && Number.isInteger(r.meta.dec), tf + ' : meta incomplet');
    check(Array.isArray(r.bars) && r.bars.length > 0, tf + ' : aucune barre');
    let ok = true, asc = true, secs = true;
    r.bars.forEach(function (b, i) {
      if (!Array.isArray(b) || b.length !== 6 || !b.every(num)) ok = false;
      if (i > 0 && b[0] <= r.bars[i - 1][0]) asc = false;
      if (b[0] > 1e11) secs = false;
    });
    check(ok, tf + ' : chaque barre doit etre [t,o,h,l,c,v] numeriques');
    check(asc, tf + ' : barres en ordre croissant strict');
    check(secs, tf + ' : t doit etre en secondes');
    if (tf === '4h') {
      check(r.bars.every(function (b) { return b[0] % 14400 === 0; }), '4h : blocs de 14400 s');
    }
  }
  const live = await adapter.getChart(opts.good, '5m', true);
  check(live.live === true && live.bars.length > 0, 'live : barres recentes attendues');

  const q = await adapter.getQuote(opts.good);
  check(q.symbol === opts.good && typeof q.name === 'string' && typeof q.cur === 'string', 'quote : texte');
  check(['price', 'prev', 'chg', 'pct'].every(function (k) { return num(q[k]); }), 'quote : nombres');
  check(Number.isInteger(q.dec), 'quote : dec entier');

  const s = await adapter.search('app');
  check(Array.isArray(s.results), 'search : results doit etre un tableau');
  s.results.forEach(function (x) {
    check(typeof x.symbol === 'string' && x.symbol && typeof x.name === 'string' &&
      typeof x.exch === 'string' && typeof x.type === 'string', 'search : forme d\'un resultat');
  });

  const expect = [[opts.missing, 404], [opts.quota, 429], [opts.down, 502]];
  for (const [sym, code] of expect) {
    if (!sym) continue;
    const e = await errOf(function () { return adapter.getChart(sym, '1d', false); });
    check(e instanceof ports.HttpErr && e.code === code, sym + ' : HttpErr ' + code + ' attendu');
    if (e) check(!leaks(e.message), sym + ' : le message d\'erreur contient un element interdit');
  }
  const bad = await errOf(function () { return adapter.getChart(opts.good, 'zz', false); });
  check(bad instanceof ports.HttpErr && bad.code === 400, 'tf inconnue : HttpErr 400 attendu');
  check(!leaks(JSON.stringify([q, s])), 'reponse : element interdit present');
  return fails;
}

if (require.main === module && process.argv[2] === 'real') {
  const { createYahoo } = require('../adapters/out/market/yahoo');
  runContract(createYahoo({}), { good: 'AAPL', missing: 'ZZZZNOTASYMBOL123', secrets: [] })
    .then(function (f) {
      console.log(f.length ? 'ECHECS :\n- ' + f.join('\n- ') : 'Contrat OK avec le vrai Yahoo');
      process.exit(f.length ? 1 : 0);
    })
    .catch(function (e) { console.log('Erreur : ' + e.message); process.exit(1); });
}

module.exports = { runContract: runContract };
