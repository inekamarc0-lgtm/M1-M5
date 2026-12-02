'use strict';
// Compression extreme : sous 2 px par barre, on regroupe les barres par
// COLONNE DE PIXELS (ouverture de la 1re, plus haut, plus bas, cloture de la
// derniere, volume cumule) au lieu de dessiner chaque bougie.
GT.agg = {
  // g = geometrie du panneau (g.x(i)) ; retourne [{ x, o, h, l, c, v }, ...]
  columns: function (g, bars, from, to) {
    const out = [];
    let cur = null;
    for (let i = from; i <= to; i++) {
      const b = bars[i];
      const x = Math.floor(g.x(i));
      if (cur && cur.x === x) {
        if (b[2] > cur.h) cur.h = b[2];
        if (b[3] < cur.l) cur.l = b[3];
        cur.c = b[4];
        cur.v += b[5];
      } else {
        cur = { x: x, o: b[1], h: b[2], l: b[3], c: b[4], v: b[5] };
        out.push(cur);
      }
    }
    return out;
  }
};
