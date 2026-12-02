'use strict';
// Type de graphique "bougies japonaises". S'enregistre dans GT.renderers.
// Contrat d'un renderer : label, priceRange(bars, from, to) -> [bas, haut],
//                         draw(ctx, panneau, from, to)  (geometrie : panneau.geo)
GT.renderers.bougies = {
  id: 'bougies',
  label: 'Bougies',

  priceRange: function (bars, from, to) {
    let lo = Infinity, hi = -Infinity;
    for (let i = from; i <= to; i++) {
      if (bars[i][3] < lo) lo = bars[i][3];
      if (bars[i][2] > hi) hi = bars[i][2];
    }
    return [lo, hi];
  },

  // Sous 2 px par barre : une meche de 1 px par colonne de pixels (haut-bas).
  // Reutilise par le type "barres".
  drawColumns: function (ctx, p, from, to) {
    const g = p.geo;
    const cols = GT.agg.columns(g, p.bars, from, to);
    ctx.lineWidth = 1;
    [true, false].forEach(function (up) {
      ctx.strokeStyle = up ? g.up : g.dn;
      ctx.beginPath();
      cols.forEach(function (c) {
        if ((c.c >= c.o) !== up) return;
        ctx.moveTo(c.x + 0.5, g.y(c.h));
        ctx.lineTo(c.x + 0.5, Math.max(g.y(c.l), g.y(c.h) + 1));
      });
      ctx.stroke();
    });
  },

  draw: function (ctx, p, from, to) {
    const g = p.geo;
    if (g.bw < 2) return this.drawColumns(ctx, p, from, to);
    const bars = p.bars;
    const bodyW = Math.max(1, Math.round(g.bw * 0.7));
    ctx.lineWidth = 1;
    for (let i = from; i <= to; i++) {
      const b = bars[i];
      const color = b[4] >= b[1] ? g.up : g.dn;
      const x = Math.round(g.x(i)) + 0.5;
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, g.y(b[2]));
      ctx.lineTo(x, g.y(b[3]));
      ctx.stroke();
      const yo = g.y(b[1]), yc = g.y(b[4]);
      ctx.fillRect(Math.round(x - bodyW / 2), Math.min(yo, yc), bodyW, Math.max(1, Math.abs(yo - yc)));
    }
  }
};
