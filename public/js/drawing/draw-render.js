'use strict';
// Dessine les dessins d'un panneau (dans la zone clippee du graphique) :
// ceux de l'actif, le brouillon en cours de creation, et les poignees du dessin selectionne.
GT.drawRender = (function () {
  const HANDLE_R = 6;

  function screenPts(p, d) {
    return d.pts.map(function (q) { return GT.coords.toScreen(p, q); });
  }

  function drawOne(ctx, p, d) {
    const shape = GT.shapes[d.type];
    if (!shape || !p.geo) return null;
    const sp = screenPts(p, d);
    const s = d.style;
    ctx.save();
    ctx.globalAlpha = s.op;
    ctx.strokeStyle = s.color;
    ctx.fillStyle = s.color;
    ctx.lineWidth = s.w;
    ctx.lineJoin = 'round';
    ctx.setLineDash(s.dash ? [6, 5] : []);
    shape.draw(ctx, d, sp, p.geo, p);
    ctx.restore();
    return sp;
  }

  function drawHandles(ctx, p, d, sp, colors) {
    const shape = GT.shapes[d.type];
    const hs = shape.handles ? shape.handles(d, sp, p.geo) : sp;
    ctx.save();
    ctx.lineWidth = 2;
    ctx.setLineDash([]);
    hs.forEach(function (h) {
      ctx.beginPath();
      ctx.arc(h.x, h.y, HANDLE_R, 0, Math.PI * 2);
      ctx.fillStyle = colors.bg;
      ctx.fill();
      ctx.strokeStyle = d.locked ? colors.text : d.style.color;
      ctx.stroke();
    });
    ctx.restore();
  }

  function draw(ctx, p, colors) {
    if (!p.sym || !p.geo) return;
    GT.drawings.visibleList(p.sym, p.tf).forEach(function (d) {
      const sp = drawOne(ctx, p, d);
      if (sp && d.uid === p.sel) drawHandles(ctx, p, d, sp, colors);
    });
    if (p.draft) drawOne(ctx, p, p.draft);
  }

  return { draw: draw, screenPts: screenPts };
})();
