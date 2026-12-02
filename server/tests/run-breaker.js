'use strict';
// Tests du disjoncteur (arret des requetes apres un refus du fournisseur) : node server/tests/run-breaker.js

const http = require('http');
const { createMock } = require('./mock-yahoo');
const { buildServer } = require('../../server');
const { createBreaker } = require('../adapters/out/market/breaker');

let total = 0;
const failed = [];
function check(c, m) { total++; if (!c) failed.push(m); }

function get(base, p) {
  return new Promise(function (resolve, reject) {
    http.get(base + p, function (res) {
      let b = '';
      res.on('data', function (d) { b += d; });
      res.on('end', function () { resolve({ status: res.statusCode, headers: res.headers, json: (function () { try { return JSON.parse(b); } catch (e) { return null; } })() }); });
    }).on('error', reject);
  });
}
const sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

// --- Unitaire, horloge simulee
let t = 1000000;
const br = createBreaker({ now: function () { return t; }, baseMs: 30000, maxMs: 300000 });
function trip(code) { try { br.check(); } catch (e) { return e; } br.fail({ code: code }); return null; }
check(trip(429) === null, 'premier appel passe');
let e = null; try { br.check(); } catch (x) { e = x; }
check(e && e.code === 429 && e.retryAfter === 60, '429 : pause 60 s (30 s x 2)');
br.fail({ code: 429 });                                  // echec simultane d'un autre appel
t += 60001;
check(trip(429) === null, 'apres la pause : un essai passe');
e = null; try { br.check(); } catch (x) { e = x; }
check(e && e.retryAfter === 120, '2e echec : pause doublee (120 s)');
t += 120001; br.check(); br.fail({ code: 502 });
t += 1; br.ok();
check(br.state().fails === 0, 'un succes remet le compteur a zero');
br.check(); br.fail({ code: 404 });
check(br.state().fails === 0, '404 ne declenche pas la pause');
for (let i = 0; i < 12; i++) { t += 400000; br.check(); br.fail({ code: 429 }); }
e = null; try { br.check(); } catch (x) { e = x; }
check(e && e.retryAfter <= 300, 'pause plafonnee a 5 min');
const off = createBreaker({ baseMs: 0 });
off.fail({ code: 429 }); off.check();
check(true, 'baseMs = 0 : desactive');

(async function () {
  const mock = await createMock();
  const app = buildServer({ YAHOO_BASE_URLS: mock.url, RATE_LIMIT: '1000', COOLDOWN_S: '1' });
  await new Promise(function (r) { app.server.listen(0, '127.0.0.1', r); });
  const base = 'http://127.0.0.1:' + app.server.address().port;

  let r = await get(base, '/api/chart?symbol=AAPL&tf=1d');
  check(r.status === 200, 'normal : 200');
  mock.stats.refuse = 429;
  r = await get(base, '/api/chart?symbol=MSFT&tf=1d');
  check(r.status === 429, 'Yahoo refuse : 429 transmis');
  const hits = mock.stats.chart;
  for (let i = 0; i < 10; i++) r = await get(base, '/api/chart?symbol=MSFT&tf=1d');
  check(mock.stats.chart === hits, '10 demandes pendant la pause : AUCUNE requete envoyee a Yahoo');
  check(r.status === 429 && r.json.retryAfter >= 1 && r.headers['retry-after'], 'reponse avec retryAfter et en-tete Retry-After');
  check(r.json.error.indexOf('127.0.0.1') === -1, 'aucune adresse interne dans le message');
  r = await get(base, '/api/chart?symbol=AAPL&tf=1d');
  check(r.status === 200, 'donnees deja en cache : toujours servies pendant la pause');
  mock.stats.refuse = 0;
  await sleep(2200);
  r = await get(base, '/api/chart?symbol=MSFT&tf=1d');
  check(r.status === 200, 'apres la pause : Yahoo est rappele et tout redevient normal');
  r = await get(base, '/api/chart?symbol=NOPE&tf=1d');
  check(r.status === 404, '404 (symbole inconnu) reste un 404');
  r = await get(base, '/api/chart?symbol=MSFT&tf=1w');
  check(r.status === 200, '404 ne met pas le serveur en pause');

  app.server.close(); mock.close();
  if (failed.length) console.log('ECHECS :\n - ' + failed.join('\n - '));
  console.log(total + ' verifications, ' + failed.length + ' echec(s)');
  process.exit(failed.length ? 1 : 0);
})();
