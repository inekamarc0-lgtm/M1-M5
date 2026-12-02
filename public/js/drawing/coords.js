'use strict';
// Conversion entre l'ecran et les points de dessin { t (ms), p (prix) }.
// Un point est ANCRE SUR LE TEMPS, jamais sur un index de barre.
// Utilise la geometrie du panneau (p.geo) et sa correspondance temps/index (p.tmap).
GT.coords = (function () {
  function toScreen(p, pt) {
    const g = p.geo;
    return { x: g.x(p.tmap.toIdx(pt.t / 1000)), y: g.y(pt.p) };
  }

  function fromScreen(p, x, y) {
    const g = p.geo;
    const idx = GT.scale.indexAt(g.n, p.right, g.plotW, g.bw, x);
    return { t: Math.round(p.tmap.toTime(idx) * 1000), p: g.p(y) };
  }

  // Aimant : accroche sur ouverture / haut / bas / cloture de la barre la plus
  // proche si elle est a moins de `reach` px verticalement ; sinon point libre.
  function snap(p, x, y, reach) {
    const g = p.geo;
    const r = reach || 18;
    const i = Math.round(GT.scale.indexAt(g.n, p.right, g.plotW, g.bw, x));
    if (i >= 0 && i < g.n) {
      const b = p.bars[i];
      let best = null, bd = Infinity;
      for (let k = 1; k <= 4; k++) {
        const d = Math.abs(g.y(b[k]) - y);
        if (d < bd) { bd = d; best = b[k]; }
      }
      if (bd <= r) return { t: b[0] * 1000, p: best };
    }
    return fromScreen(p, x, y);
  }

  return { toScreen: toScreen, fromScreen: fromScreen, snap: snap };
})();
