'use strict';
// Type de graphique "ligne" (cloture). L'echelle auto se base sur la cloture.
GT.renderers.ligne = {
  id: 'ligne',
  label: 'Ligne',
  color: '#2962ff',

  priceRange: function (bars, from, to) {
    let lo = Infinity, hi = -Infinity;
    for (let i = from; i <= to; i++) {
      if (bars[i][4] < lo) lo = bars[i][4];
      if (bars[i][4] > hi) hi = bars[i][4];
    }
    return [lo, hi];
  },

  // Trace le chemin des clotures ; retourne { x0, x1 } ou null (reutilise par "aire").
  tracePath: function (ctx, p, from, to) {
    const g = p.geo;
    ctx.beginPath();
    if (g.bw < 2) {
      const cols = GT.agg.columns(g, p.bars, from, to);
      cols.forEach(function (c, k) {
        const x = c.x + 0.5, y = g.y(c.c);
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      return cols.length ? { x0: cols[0].x + 0.5, x1: cols[cols.length - 1].x + 0.5 } : null;
    }
    for (let i = from; i <= to; i++) {
      const x = g.x(i), y = g.y(p.bars[i][4]);
      if (i === from) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    return { x0: g.x(from), x1: g.x(to) };
  },

  draw: function (ctx, p, from, to) {
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = this.color;
    this.tracePath(ctx, p, from, to);
    ctx.stroke();
  }
};
