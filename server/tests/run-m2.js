'use strict';
// Tests de la logique pure du navigateur (sans navigateur) : node server/tests/run-m2.js
// Charge les scripts de public/js dans un contexte isole, comme le ferait <script src>.

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ctx = vm.createContext({ console: console, Math: Math });
ctx.window = ctx;
const PUB = path.join(__dirname, '..', '..', 'public', 'js');
['core/util.js', 'data/bars.js', 'chart/scale.js'].forEach(function (f) {
  vm.runInContext(fs.readFileSync(path.join(PUB, f), 'utf8'), ctx, { filename: f });
});
const GT = ctx.GT;

let total = 0;
const failed = [];
function check(cond, msg) { total++; if (!cond) failed.push(msg); }
const near = function (a, b) { return Math.abs(a - b) < 1e-9; };

// Saisie rapide et validation des symboles
check(GT.util.normSymbol('eur/usd') === 'EURUSD=X', 'normSymbol eur/usd');
check(GT.util.normSymbol(' xau / usd ') === 'XAUUSD=X', 'normSymbol avec espaces');
check(GT.util.normSymbol('aapl') === 'AAPL', 'normSymbol majuscules');
check(GT.util.validSymbol('GC=F') && GT.util.validSymbol('^GSPC') && !GT.util.validSymbol('a b'), 'validSymbol');
check(GT.TFS.map(function (t) { return t.id; }).join() === '1m,5m,15m,30m,1h,4h,1d,1w', 'liste des unites');

// Largeur des bougies : bornes uniques 0,25 a 60
const S = GT.scale;
check(S.BW_MIN === 0.25 && S.BW_MAX === 60, 'bornes BW');
check(S.clampBw(0.01) === 0.25 && S.clampBw(500) === 60 && S.clampBw(NaN) === 8, 'clampBw');

// Defilement : bornes
check(S.clampRight(-5000, 100, 300, 8) === -97, 'clampRight min (3 barres a gauche)');
check(S.clampRight(9999, 100, 300, 8) === Math.floor(300 / 8 / 2), 'clampRight max (demi-ecran)');
check(S.clampRight(NaN, 100, 300, 8) === 0, 'clampRight NaN');
check(S.clampRight(-10, 2, 300, 8) === 0, 'clampRight peu de barres');

// Zoom ancre : la barre sous le doigt reste en place
const n = 500, plotW = 320;
let bw = 8, right = -20;
const x = 150;
const i0 = S.indexAt(n, right, plotW, bw, x);
const bw2 = 20;
const right2 = S.rightFor(i0, n, plotW, bw2, x);
check(near(S.indexAt(n, right2, plotW, bw2, x), i0), 'zoom ancre : meme barre sous le doigt');

// Echelle verticale : jamais de NaN ni d'inversion
let r = S.autoRange(100, 100);
check(r[0] < 100 && r[1] > 100, 'autoRange plage nulle');
r = S.autoRange(NaN, 5);
check(r[0] === 0 && r[1] === 1, 'autoRange NaN');
r = S.autoRange(10, 20);
check(r[0] < 10 && r[1] > 20 && r[0] < r[1], 'autoRange marge');
const ym = S.makeY('auto', 0, 10, 0, 100);
check(near(ym.y(10), 0) && near(ym.y(0), 100) && near(ym.p(ym.y(3.3)), 3.3), 'makeY aller-retour');
const tk = S.ticks(1.0712, 1.0865, 5);
check(tk.length >= 3 && tk.every(function (v, k) { return k === 0 || v > tk[k - 1]; }), 'ticks croissants');
check(tk.every(function (v) { return v >= 1.0712 && v <= 1.0865; }), 'ticks dans la plage');
check(S.ticks(5, 5, 4).length === 0, 'ticks plage nulle');

// Fusion des barres temps reel
const bars = [[100, 1, 2, 0.5, 1.5, 10], [200, 1.5, 2.5, 1, 2, 12]];
let m = GT.bars.merge(bars, [[200, 1.5, 2.8, 1, 2.6, 15]]);
check(m.changed && m.appended === 0 && bars.length === 2 && bars[1][4] === 2.6, 'merge : meme date remplace');
m = GT.bars.merge(bars, [[300, 2.6, 3, 2.5, 2.9, 5]]);
check(m.changed && m.appended === 1 && bars.length === 3, 'merge : nouvelle date ajoute');
m = GT.bars.merge(bars, [[1000, 3, 3, 3, 3, 1]]);
check(m.appended === 1 && bars.length === 4 && bars[3][0] === 1000, 'merge : trou de donnees permis');
m = GT.bars.merge(bars, [[1000, 3, 3, 3, 3, 1]]);
check(!m.changed, 'merge : identique = aucun changement');
m = GT.bars.merge(bars, [[50, 1, 1, 1, 1, 1]]);
check(!m.changed && bars.length === 4, 'merge : barre ancienne inconnue ignoree');
for (let k = 1; k < bars.length; k++) check(bars[k][0] > bars[k - 1][0], 'merge : ordre croissant ' + k);

console.log(total + ' verifications, ' + failed.length + ' echec(s)');
failed.forEach(function (f) { console.log(' - ECHEC : ' + f); });
process.exit(failed.length ? 1 : 0);
