'use strict';
// Tests de la logique pure du jalon M5 : node server/tests/run-m5.js
// (correspondance temps/index, distances, outils, magasin, annuler/retablir, poignees).

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const mem = {};
const ctx = vm.createContext({
  console: console, Math: Math, Number: Number, JSON: JSON, Date: Date, Array: Array, Object: Object,
  localStorage: {
    getItem: function (k) { return k in mem ? mem[k] : null; },
    setItem: function (k, v) { mem[k] = String(v); }
  }
});
ctx.window = ctx;
const PUB = path.join(__dirname, '..', '..', 'public', 'js');
['core/util.js', 'core/storage.js', 'chart/scale.js', 'data/bars.js', 'chart/format.js',
  'drawings/coords.js', 'drawings/hit.js', 'drawings/tools.js', 'drawings/shapes.js', 'drawings/shapes-box.js', 'drawings/store.js']
  .forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(PUB, f), 'utf8'), ctx, { filename: f }); });
const GT = ctx.GT;

let total = 0;
const failed = [];
function check(cond, msg) { total++; if (!cond) failed.push(msg); }
const near = function (a, b, e) { return Math.abs(a - b) < (e || 1e-6); };

// --- timeMap : aller-retour, week-end (trou), extrapolation
const bars = [];
for (let i = 0; i < 10; i++) bars.push([1000 + i * 60, 1, 2, 0, 1, 1]);
for (let i = 0; i < 10; i++) bars.push([1000 + 5000 + i * 60, 1, 2, 0, 1, 1]);   // trou de ~7 pas
const tm = GT.bars.timeMap(bars);
check(near(tm.toIdx(1000), 0) && near(tm.toIdx(1000 + 9 * 60), 9), 'timeMap : barres exactes');
check(near(tm.toIdx(1030), 0.5), 'timeMap : entre deux barres');
check(near(tm.toTime(tm.toIdx(1234)), 1234), 'timeMap : aller-retour dans le trou');
check(near(tm.toIdx(1000 + 5000 + 9 * 60 + 120), 19 + 2), 'timeMap : extrapolation a droite (2 pas)');
check(near(tm.toIdx(1000 - 180), -3), 'timeMap : extrapolation a gauche');
check(near(tm.toTime(23), bars[19][0] + 4 * 60), 'timeMap : indice futur -> temps');
const tm0 = GT.bars.timeMap([]);
check(tm0.toIdx(5) === 0, 'timeMap : tableau vide sans erreur');

// --- format.duration
check(GT.format.duration(45 * 60) === '45 min', 'duree minutes');
check(GT.format.duration(3 * 3600 + 20 * 60) === '3 h 20 min', 'duree heures');
check(GT.format.duration(2 * 86400 + 4 * 3600) === '2 j 4 h', 'duree jours');

// --- hit
check(near(GT.hit.seg(5, 5, 0, 0, 10, 0), 5), 'segment : distance perpendiculaire');
check(near(GT.hit.seg(20, 0, 0, 0, 10, 0), 10), 'segment : au-dela du bout');
check(near(GT.hit.ray(20, 3, 0, 0, 10, 0), 3), 'demi-droite : prolongee');
check(near(GT.hit.ray(-5, 0, 0, 0, 10, 0), 5), 'demi-droite : pas derriere le depart');
check(near(GT.hit.line(-50, 4, 0, 0, 10, 0), 4), 'droite : prolongee des 2 cotes');
check(near(GT.hit.rect(5, 0, 0, 0, 10, 10), 0) && GT.hit.rect(5, 5, 0, 0, 10, 10) > 4, 'rectangle : contour seulement');

// --- outils
check(GT.tools.LIST.length === 14, '14 outils');
check(GT.tools.LIST.every(function (t) { return t.id === 'cursor' || GT.shapes[t.id]; }), 'chaque outil a une forme');
const lg = GT.tools.build('long', [{ t: 1, p: 100 }, { t: 5, p: 110 }]);
check(lg.length === 3 && lg[1].p === 110 && lg[2].p === 90, 'long : objectif +10, stop -10 (1:1)');
const sh = GT.tools.build('short', [{ t: 1, p: 100 }, { t: 5, p: 110 }]);
check(sh[1].p === 90 && sh[2].p === 110, 'short : objectif sous, stop dessus');
const flat = GT.tools.build('long', [{ t: 1, p: 100 }, { t: 5, p: 100 }]);
check(flat[1].p > flat[0].p && flat[2].p < flat[0].p, 'long : distance nulle -> ecart par defaut');
const d1 = GT.tools.create('trend', [{ t: 1, p: 1 }, { t: 2, p: 2 }]);
check(d1.uid && d1.vis.length === 3 && !d1.locked && !d1.hidden, 'create : valeurs par defaut');
check(GT.tools.create('text', [{ t: 1, p: 1 }]).text === '', 'create : texte vide');
GT.tools.saveStyle('trend', { color: '#ff0000', w: 4, dash: 1, op: 0.5 });
check(GT.tools.defaultStyle('trend').color === '#ff0000' && GT.tools.create('trend', [{ t: 1, p: 1 }, { t: 2, p: 2 }]).style.w === 4, 'style memorise par outil');
check(GT.tools.defaultStyle('rect').color !== '#ff0000', 'style memorise : pas partage entre outils');

// --- magasin
const S = 'TEST', D = GT.drawings;
let events = 0;
D.onChange(function () { events++; });
check(D.list(S).length === 0, 'magasin vide au depart');
const a = GT.tools.create('trend', [{ t: 1000, p: 1 }, { t: 2000, p: 2 }]);
const b = GT.tools.create('hline', [{ t: 1000, p: 5 }]);
D.add(S, a); D.add(S, b);
check(D.list(S).length === 2 && events === 2, 'ajout + notification');
check(JSON.parse(mem['gt.drawings.TEST']).length === 2, 'sauvegarde dans localStorage');
D.patch(S, a.uid, { style: { color: '#00ff00' } });
check(D.get(S, a.uid).style.color === '#00ff00' && D.get(S, a.uid).style.w === 4, 'patch : le style est fusionne');
D.undo(S);
check(D.get(S, a.uid).style.color === '#ff0000', 'annuler : style restaure');
D.redo(S);
check(D.get(S, a.uid).style.color === '#00ff00', 'retablir');
D.remove(S, b.uid);
check(D.list(S).length === 1 && D.canUndo(S), 'suppression');
D.undo(S);
check(D.list(S).length === 2, 'annuler la suppression');
D.patch(S, a.uid, { locked: true });
D.undo(S);
check(D.canRedo(S), 'pile retablir remplie');
D.patch(S, a.uid, { hidden: true });
check(!D.canRedo(S), 'nouvelle action : pile retablir videe');
// glisser : un seul instantane
const u0 = D.canUndo(S);
D.begin(S);
for (let i = 0; i < 20; i++) D.patch(S, a.uid, { pts: [{ t: 1000 + i, p: 1 }, { t: 2000, p: 2 }] }, { silent: true });
D.end(S);
D.undo(S);
check(u0 && D.get(S, a.uid).pts[0].t === 1000, 'glisser = une seule etape d annulation');
// visibilite
check(D.visibleList(S, '1d').length === 1, 'masque : exclu de la liste visible');
D.patch(S, a.uid, { hidden: false });
check(D.visibleList(S, '1d').length === 2, 'affiche');
D.patch(S, b.uid, { vis: ['min'] });
check(D.visibleList(S, '1d').length === 1 && D.visibleList(S, '5m').length === 2, 'visibilite par groupe d unites');
check(D.group('1m') === 'min' && D.group('4h') === 'hr' && D.group('1w') === 'day', 'groupes d unites');
D.setHideAll(S, true);
check(D.visibleList(S, '5m').length === 0 && D.hideAll(S), 'tout masquer');
check(D.list(S).length === 2, 'tout masquer ne supprime rien');
D.setHideAll(S, false);
D.clear(S);
check(D.list(S).length === 0, 'tout supprimer');
D.undo(S);
check(D.list(S).length === 2, 'tout supprimer : annulable');
// donnees corrompues
mem['gt.drawings.BAD'] = JSON.stringify([{ uid: 'x', type: 'trend', pts: [{ t: 1, p: 'a' }] }, { uid: 'y', type: 'nope', pts: [{ t: 1, p: 1 }] }, null, a]);
check(D.list('BAD').length === 1, 'donnees corrompues ignorees');
mem['gt.drawings.JUNK'] = '{pas du json';
check(D.list('JUNK').length === 0, 'JSON invalide : liste vide');
// symboles independants
check(D.list('AUTRE').length === 0, 'dessins par actif');

// --- poignees
const rect = GT.tools.create('rect', [{ t: 1000, p: 10 }, { t: 2000, p: 20 }]);
const hs = GT.shapes.rect.handles(rect, [{ x: 0, y: 0 }, { x: 10, y: 10 }], {});
check(hs.length === 4, 'rectangle : 4 poignees');
const nd = { type: 'rect', pts: [{ t: 1000, p: 10 }, { t: 2000, p: 20 }] };
GT.shapes.rect.moveHandle(nd, 0, { t: 500, p: 5 });
check(nd.pts[0].t === 500 && nd.pts[0].p === 5 && nd.pts[1].t === 2000 && nd.pts[1].p === 20, 'rectangle : coin tire, oppose fixe');
const pos = { type: 'long', pts: GT.tools.build('long', [{ t: 1, p: 100 }, { t: 5, p: 110 }]) };
GT.shapes.long.moveHandle(pos, 1, { t: 9, p: 130 });
check(pos.pts[1].p === 130 && pos.pts[1].t === 9, 'position : objectif deplace');
check(GT.shapes.long.handles(pos, [{ x: 1, y: 1 }, { x: 2, y: 2 }, { x: 3, y: 3 }]).length === 3, 'position : 3 poignees');

if (failed.length) { console.log('ECHECS :\n - ' + failed.join('\n - ')); }
console.log(total + ' verifications, ' + failed.length + ' echec(s)');
process.exit(failed.length ? 1 : 0);
