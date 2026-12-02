'use strict';
// Type de graphique "barres" OHLC : trait vertical, repere d'ouverture a gauche,
// de cloture a droite. Charge APRES candles.js (reutilise drawColumns).
GT.renderers.barres = {
  id: 'barres',
  label: 'Barres',

  priceRange: function (bars, from, to) {
    return GT.renderers.bougies.priceRange(bars, from, to);
  },

  draw: function (ctx, p, from, to) {
    const g = p.geo;
    if (g.bw < 2) return GT.renderers.bougies.drawColumns(ctx, p, from, to);
    const tick = Math.max(1, Math.floor(g.bw * 0.4));
    ctx.lineWidth = g.bw >= 6 ? 2 : 1;
    [true, false].forEach(function (up) {
      ctx.strokeStyle = up ? g.up : g.dn;
      ctx.beginPath();
      for (let i = from; i <= to; i++) {
        const b = p.bars[i];
        if ((b[4] >= b[1]) !== up) continue;
        const x = Math.round(g.x(i)) + 0.5;
        const yo = g.y(b[1]), yc = g.y(b[4]);
        ctx.moveTo(x, g.y(b[2]));
        ctx.lineTo(x, g.y(b[3]));
        ctx.moveTo(x - tick, yo);
        ctx.lineTo(x, yo);
        ctx.moveTo(x, yc);
        ctx.lineTo(x + tick, yc);
      }
      ctx.stroke();
    });
  }
};
