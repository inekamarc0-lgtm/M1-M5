'use strict';
// Type de graphique "aire" : ligne de cloture + degrade vers le bas.
// Charge APRES line.js (reutilise son trace).
GT.renderers.aire = {
  id: 'aire',
  label: 'Aire',

  priceRange: function (bars, from, to) {
    return GT.renderers.ligne.priceRange(bars, from, to);
  },

  draw: function (ctx, p, from, to) {
    const g = p.geo;
    const line = GT.renderers.ligne;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = line.color;
    const ext = line.tracePath(ctx, p, from, to);
    if (!ext) return;
    ctx.stroke();
    ctx.lineTo(ext.x1, g.plotH);
    ctx.lineTo(ext.x0, g.plotH);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, 0, 0, g.plotH);
    grad.addColorStop(0, 'rgba(41,98,255,0.35)');
    grad.addColorStop(1, 'rgba(41,98,255,0)');
    ctx.fillStyle = grad;
    ctx.fill();
  }
};
