'use strict';
// Lance tous les tests du jalon M1 : node server/tests/run-m1.js

const http = require('http');
const { createMock } = require('./mock-yahoo');
const { runContract } = require('./contract-market');
const { createYahoo } = require('../adapters/out/market/yahoo');
const { createMemoryCache } = require('../adapters/out/cache/memory-cache');
const { buildServer } = require('../../server');

let total = 0;
const failed = [];
function check(cond, msg) {
  total++;
  if (!cond) failed.push(msg);
}

function listen(server) {
  return new Promise(function (r) {
    server.listen(0, '127.0.0.1', function () { r('http://127.0.0.1:' + server.address().port); });
  });
}

async function get(base, p) {
  const r = await fetch(base + p);
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch (e) { /* pas du JSON */ }
  return { status: r.status, json: json, text: text, headers: r.headers };
}

function rawGet(base, p) {
  return new Promise(function (resolve, reject) {
    const u = new URL(base);
    http.get({ host: u.hostname, port: u.port, path: p }, function (res) {
      let d = '';
      res.on('data', function (c) { d += c; });
      res.on('end', function () { resolve({ status: res.statusCode, text: d }); });
    }).on('error', reject);
  });
}

async function main() {
  const mock = await createMock();

  // 1) Contrat de l'adaptateur Yahoo contre le faux Yahoo
  const adapter = createYahoo({ cache: createMemoryCache(), bases: [mock.url] });
  const fails = await runContract(adapter, {
    good: 'AAPL', missing: 'NOPE', quota: 'LIMIT', down: 'DOWN', secrets: ['127.0.0.1']
  });
  check(fails.length === 0, 'contrat : ' + fails.join(' | '));
  check(/Mozilla/.test(mock.stats.ua), 'User-Agent navigateur envoye');

  // 2) Barres nulles ignorees, decimales forex
  const nb = await adapter.getChart('NULLB', '1d', false);
  check(nb.bars.length === 59, 'barre nulle ignoree (59 attendues, ' + nb.bars.length + ')');
  const fx = await adapter.getChart('EURUSD=X', '1d', false);
  check(fx.meta.dec === 5, 'forex < 20 : 5 decimales');

  // 3) Repli sur la 2e adresse quand la 1re est injoignable
  const fb = createYahoo({ bases: ['http://127.0.0.1:1', mock.url], timeoutMs: 2000 });
  const fbr = await fb.getChart('AAPL', '1d', false);
  check(fbr.bars.length > 0, 'repli query2 : barres recues');

  // 4) Routes HTTP
  const app = buildServer({ YAHOO_BASE_URLS: mock.url, RATE_LIMIT: '1000', COOLDOWN_S: '0' });
  const base = await listen(app.server);
  let r = await get(base, '/api/health');
  check(r.status === 200 && r.json.ok === true && r.json.source[0] === 'yahoo', 'health');
  check(r.headers.get('cache-control') === 'no-store', 'health : no-store');
  r = await get(base, '/api/chart?symbol=AAPL&tf=1d');
  check(r.status === 200 && r.json.bars.length > 0, 'chart 200');
  r = await get(base, '/api/chart?symbol=AA%20PL&tf=1d');
  check(r.status === 400 && /invalide/.test(r.json.error), 'chart symbole invalide -> 400');
  r = await get(base, '/api/chart?symbol=AAPL&tf=9z');
  check(r.status === 400, 'chart tf invalide -> 400');
  r = await get(base, '/api/chart?symbol=NOPE&tf=1d');
  check(r.status === 404 && r.json.error === 'Symbole introuvable', 'chart 404');
  r = await get(base, '/api/chart?symbol=LIMIT&tf=1d');
  check(r.status === 429, 'chart 429');
  r = await get(base, '/api/chart?symbol=DOWN&tf=1d');
  check(r.status === 502 && r.text.indexOf('127.0.0.1') === -1, 'chart 502 sans adresse interne');
  r = await get(base, '/api/quotes?symbols=AAPL,NOPE,AAPL,bad%20sym');
  check(r.status === 200 && r.json.quotes.length === 1 && r.json.errors.length === 2, 'quotes partiel');
  const many = Array.from({ length: 41 }, function (_, i) { return 'S' + i; }).join(',');
  r = await get(base, '/api/quotes?symbols=' + many);
  check(r.status === 400, 'quotes > 40 -> 400');
  r = await get(base, '/api/search?q=apple');
  check(r.status === 200 && r.json.results.length === 1, 'search 200');
  r = await get(base, '/api/search?q=' + 'a'.repeat(41));
  check(r.status === 400, 'search trop long -> 400');
  r = await get(base, '/api/inconnue');
  check(r.status === 404, 'route api inconnue -> 404');

  // 5) Cache : 5 requetes simultanees = 1 appel ; une erreur n'est pas mise en cache
  const before = mock.stats.chart;
  await Promise.all([1, 2, 3, 4, 5].map(function () { return get(base, '/api/chart?symbol=MSFT&tf=1d'); }));
  check(mock.stats.chart - before === 1, 'dedoublonnage : 1 seul appel Yahoo');
  const b2 = mock.stats.chart;
  await get(base, '/api/chart?symbol=NOPE&tf=1w');
  await get(base, '/api/chart?symbol=NOPE&tf=1w');
  check(mock.stats.chart - b2 === 2, 'erreur non mise en cache');

  // 6) Fichiers statiques et securite
  r = await get(base, '/');
  check(r.status === 200 && /text\/html/.test(r.headers.get('content-type')), 'page /');
  check(r.headers.get('cache-control') === 'no-cache', 'index : no-cache');
  for (const p of ['/%2e%2e/server.js', '/..%2fserver.js', '/%2e%2e%2fserver.js', '/..%2f..%2fetc/passwd']) {
    const x = await rawGet(base, p);
    check(x.status !== 200 && x.text.indexOf('use strict') === -1, 'traversal bloque : ' + p);
  }
  r = await get(base, '/nope.js');
  check(r.status === 404, 'fichier absent -> 404');

  // 7) Limiteur par IP
  const lim = buildServer({ YAHOO_BASE_URLS: mock.url, RATE_LIMIT: '3' });
  const lbase = await listen(lim.server);
  const codes = [];
  for (let i = 0; i < 5; i++) codes.push((await get(lbase, '/api/health')).status);
  check(codes.join() === '200,200,200,429,429', 'limiteur : ' + codes.join());

  app.server.close();
  lim.server.close();
  mock.close();

  console.log(total + ' verifications, ' + failed.length + ' echec(s)');
  failed.forEach(function (f) { console.log(' - ECHEC : ' + f); });
  process.exit(failed.length ? 1 : 0);
}

main().catch(function (e) { console.log('Erreur de test : ' + (e && e.stack)); process.exit(1); });
