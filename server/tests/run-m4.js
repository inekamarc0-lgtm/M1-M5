'use strict';
// Tests de la logique pure du jalon M4 : node server/tests/run-m4.js
// (formats, echelles log/%, echelle manuelle, compression par colonnes, registre).

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ctx = vm.createContext({ console: console, Math: Math, Number: Number });
ctx.window = ctx;
const PUB = path.join(__dirname, '..', '..', 'public', 'js');
['core/util.js', 'chart/scale.js', 'chart/format.js', 'chart/pixel-agg.js',
  'chart/renderers/candles.js', 'chart/renderers/line.js', 'chart/renderers/area.js', 'chart/renderers/bars.js']
  .forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(PUB, f), 'utf8'), ctx, { filename: f }); });
const GT = ctx.GT;

let total = 0;
const failed = [];
function check(cond, msg) { total++; if (!cond) failed.push(msg); }
const near = function (a, b, e) { return Math.abs(a - b) < (e || 1e-9); };
const F = GT.format, S = GT.scale;

// --- Formats ---
check(F.price(1.1, 5, {}) === '1.10000', 'prix complet');
check(F.price(1.1, 5, { trim: true }) === '1.1', 'zeros inutiles retires');
check(F.price(100, 2, { trim: true }) === '100', '100.00 -> 100');
check(F.price(95123.4, 2, { abbr: true }) === '95.123K', 'abreviation K (3 decimales)');
check(F.price(25000, 2, { abbr: true, trim: true }) === '25K', 'abreviation K + zeros retires');
check(F.price(1250000, 2, { abbr: true, trim: true }) === '1.25M', 'abreviation M + zeros');
check(F.price(3e9, 2, { abbr: true, trim: true }) === '3B', 'abreviation B');
check(F.price(2650.5, 2, { abbr: true }) === '2650.50', 'sous 10 000 : jamais abrege (l\'Or reste lisible)');
check(F.price(95100, 2, { abbr: true }) !== F.price(95200, 2, { abbr: true }), 'graduations distinctes apres abreviation');
check(F.price(NaN, 2, {}) === '', 'NaN -> vide');
check(F.trim('-0.00') === '0', 'pas de -0');
check(F.pct(1.234) === '+1.23%' && F.pct(-0.5) === '-0.50%' && F.pct(0) === '0.00%', 'pourcentage');
check(F.volume(950) === '950' && F.volume(1500) === '1.5K' && F.volume(2.5e6) === '2.5M', 'volume');
check(/janv\./.test(F.date('1d', Date.UTC(2026, 0, 15) / 1000)) && /2026/.test(F.date('1d', Date.UTC(2026, 0, 15) / 1000)), 'date jour');
check(/:/.test(F.date('15m', Date.UTC(2026, 0, 15, 12, 30) / 1000)), 'date intraday avec heure');
// La largeur de l'axe se mesure sur le texte complet : trim/abbr ne la changent pas
check(F.full(1.1, 5) === '1.10000' && F.full(2650.5, 2).length === 7, 'texte complet pour la largeur');

// --- Echelles ---
const lg = S.makeY('log', Math.log(10), Math.log(1000), 0, 200);
check(near(lg.y(10), 200) && near(lg.y(1000), 0) && near(lg.y(100), 100), 'log : 100 est au milieu entre 10 et 1000');
check(near(lg.p(100), 100, 1e-6), 'log : aller-retour pixel -> prix');
check(S.fwd('log')(-5) === Math.log(1e-12), 'log : prix <= 0 protege');
const lt = S.logTicks(10, 1000, 6);
check(lt.length >= 2 && lt.indexOf(10) !== -1 && lt.indexOf(100) !== -1 && lt.indexOf(1000) !== -1, 'logTicks decades');
check(S.logTicks(2650, 2700, 5).length >= 2, 'logTicks : repli lineaire sur plage etroite');
check(S.logTicks(-1, 5, 5).length === 0, 'logTicks : prix negatif -> vide');

// Echelle manuelle : jamais de NaN ni d'inversion, meme en compression extreme
let a = 100, b = 110;
for (let i = 0; i < 200; i++) { const r = S.zoomRange(a, b, 0.5); a = r[0]; b = r[1]; }
check(Number.isFinite(a) && Number.isFinite(b) && b > a, 'compression extreme : b > a, valeurs finies');
a = 100; b = 110;
for (let i = 0; i < 200; i++) { const r = S.zoomRange(a, b, 3); a = r[0]; b = r[1]; }
check(Number.isFinite(a) && Number.isFinite(b) && b > a, 'expansion extreme : b > a, valeurs finies');
let r = S.zoomRange(5, 5, 0.1);
check(r[1] > r[0], 'plage nulle : jamais inversee');
r = S.zoomRange(1, 2, NaN);
check(near(r[0], 1) && near(r[1], 2), 'facteur NaN ignore');
r = S.panRange(10, 20, 5);
check(r[0] === 15 && r[1] === 25, 'panRange');
check(S.panRange(10, 20, NaN)[0] === 10, 'panRange NaN ignore');
// En log, une echelle manuelle est dans le domaine ln : toujours > 0 une fois exponentiee
let la = Math.log(100), lb = Math.log(110);
for (let i = 0; i < 50; i++) { const z = S.zoomRange(la, lb, 3, 300); la = z[0]; lb = z[1]; }
check(Math.exp(la) > 0 && Number.isFinite(Math.exp(lb)), 'log manuel : prix toujours positifs');

// --- Compression par colonnes de pixels ---
const N = 5000;
const bars = [];
for (let i = 0; i < N; i++) bars.push([i * 60, 100 + (i % 7), 110 + (i % 11), 90 - (i % 5), 100 + (i % 3), 10]);
const g = { x: function (i) { return 300 - (N - 1 - i) * 0.06 - 0.03; } };
const cols = GT.agg.columns(g, bars, 0, N - 1);
check(cols.length > 0 && cols.length <= 302, 'agregation : ' + cols.length + ' colonnes pour 5000 barres');
let sumV = 0, hi = -Infinity, lo = Infinity;
cols.forEach(function (c) { sumV += c.v; if (c.h > hi) hi = c.h; if (c.l < lo) lo = c.l; });
check(sumV === N * 10, 'agregation : volume total conserve');
check(hi === 120 && lo === 86, 'agregation : plus haut / plus bas conserves (' + hi + '/' + lo + ')');
check(cols[0].o === bars[0][1] && cols[cols.length - 1].c === bars[N - 1][4], 'agregation : ouverture de la 1re, cloture de la derniere');
const first = cols[0], k0 = bars.filter(function (b2, i) { return Math.floor(g.x(i)) === first.x; });
check(first.o === k0[0][1] && first.c === k0[k0.length - 1][4], 'agregation : colonne 1 coherente');
check(cols.every(function (c, i) { return i === 0 || c.x > cols[i - 1].x; }), 'agregation : colonnes croissantes');

// --- Registre des types de graphique ---
check(Object.keys(GT.renderers).join() === 'bougies,ligne,aire,barres', 'registre : 4 types dans l\'ordre');
Object.keys(GT.renderers).forEach(function (k) {
  const rd = GT.renderers[k];
  check(typeof rd.label === 'string' && typeof rd.draw === 'function' && typeof rd.priceRange === 'function', 'renderer ' + k + ' : contrat');
});
const small = [[0, 10, 20, 5, 12, 1], [1, 12, 30, 1, 15, 1]];
const cr = GT.renderers.bougies.priceRange(small, 0, 1);
const lr = GT.renderers.ligne.priceRange(small, 0, 1);
check(cr[0] === 1 && cr[1] === 30, 'bougies : echelle sur haut/bas');
check(lr[0] === 12 && lr[1] === 15, 'ligne : echelle sur la cloture');
check(GT.renderers.aire.priceRange(small, 0, 1)[1] === 15 && GT.renderers.barres.priceRange(small, 0, 1)[1] === 30, 'aire sur cloture, barres sur haut/bas');

console.log(total + ' verifications, ' + failed.length + ' echec(s)');
failed.forEach(function (f) { console.log(' - ECHEC : ' + f); });
process.exit(failed.length ? 1 : 0);
