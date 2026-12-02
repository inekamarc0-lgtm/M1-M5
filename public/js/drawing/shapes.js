'use strict';
// Formes de dessin (1/2) : droites, lignes, fleche, ligne brisee, texte.
// Contrat d'une forme : draw(ctx, d, sp, g, p)  (sp = points en pixels ecran),
//   hit(d, sp, x, y, g, p) -> distance en px (Infinity si hors de la forme),
//   handles(d, sp, g) (optionnel) -> poignees ; moveHandle(d, i, pt) (optionnel).
GT.shapes = {};
(function () {
  const S = GT.shapes, H = GT.hit;
  const FAR = 6000;

  function far(a, b, sign) {
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
    return { x: a.x + sign * dx / l * FAR, y: a.y + sign * dy / l * FAR };
  }

  function line(ctx, a, b) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // Pointe de fleche en `to`, orientee depuis `from`.
  function head(ctx, from, to, size) {
    const ang = Math.atan2(to.y - from.y, to.x - from.x);
    ctx.save();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(to.x, to.y);
    ctx.lineTo(to.x - size * Math.cos(ang - 0.45), to.y - size * Math.sin(ang - 0.45));
    ctx.lineTo(to.x - size * Math.cos(ang + 0.45), to.y - size * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  S.trend = {
    draw: function (ctx, d, sp) { line(ctx, sp[0], sp[1]); },
    hit: function (d, sp, x, y) { return H.seg(x, y, sp[0].x, sp[0].y, sp[1].x, sp[1].y); }
  };

  S.ray = {
    draw: function (ctx, d, sp) { line(ctx, sp[0], far(sp[0], sp[1], 1)); },
    hit: function (d, sp, x, y) { return H.ray(x, y, sp[0].x, sp[0].y, sp[1].x, sp[1].y); }
  };

  S.extended = {
    draw: function (ctx, d, sp) { line(ctx, far(sp[0], sp[1], -1), far(sp[0], sp[1], 1)); },
    hit: function (d, sp, x, y) { return H.line(x, y, sp[0].x, sp[0].y, sp[1].x, sp[1].y); }
  };

  S.arrow = {
    draw: function (ctx, d, sp) {
      line(ctx, sp[0], sp[1]);
      head(ctx, sp[0], sp[1], 10 + d.style.w * 2);
    },
    hit: S.trend.hit
  };

  S.hline = {
    draw: function (ctx, d, sp, g) {
      const y = sp[0].y;
      line(ctx, { x: 0, y: y }, { x: g.plotW, y: y });
      ctx.font = '12px -apple-system, Roboto, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(g.lab(d.pts[0].p), g.plotW - 6, y - 3);
    },
    hit: function (d, sp, x, y) { return Math.abs(y - sp[0].y); },
    handles: function (d, sp, g) { return [{ x: GT.scale.clamp(sp[0].x, 18, g.plotW - 18), y: sp[0].y }]; }
  };

  S.vline = {
    draw: function (ctx, d, sp, g) { line(ctx, { x: sp[0].x, y: 0 }, { x: sp[0].x, y: g.plotH }); },
    hit: function (d, sp, x) { return Math.abs(x - sp[0].x); },
    handles: function (d, sp, g) { return [{ x: sp[0].x, y: GT.scale.clamp(sp[0].y, 18, g.plotH - 18) }]; }
  };

  // Ligne brisee (zigzag) terminee par une fleche.
  S.poly = {
    draw: function (ctx, d, sp) {
      ctx.beginPath();
      sp.forEach(function (q, i) { if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y); });
      ctx.stroke();
      if (sp.length >= 2) head(ctx, sp[sp.length - 2], sp[sp.length - 1], 10 + d.style.w * 2);
    },
    hit: function (d, sp, x, y) {
      let best = Infinity;
      for (let i = 1; i < sp.length; i++) best = Math.min(best, H.seg(x, y, sp[i - 1].x, sp[i - 1].y, sp[i].x, sp[i].y));
      return best;
    }
  };

  function textSize(d) { return [12, 14, 18, 24][GT.scale.clamp(Math.round(d.style.w), 1, 4) - 1]; }

  S.text = {
    draw: function (ctx, d, sp) {
      ctx.font = 'bold ' + textSize(d) + 'px -apple-system, Roboto, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(d.text || 'Texte', sp[0].x, sp[0].y);
    },
    hit: function (d, sp, x, y, g, p) {
      const c = p.ctx;
      c.save();
      c.font = 'bold ' + textSize(d) + 'px -apple-system, Roboto, sans-serif';
      const w = c.measureText(d.text || 'Texte').width;
      c.restore();
      const h = textSize(d) + 4;
      const inside = x >= sp[0].x && x <= sp[0].x + w && y >= sp[0].y - h && y <= sp[0].y;
      return inside ? 0 : H.rect(x, y, sp[0].x, sp[0].y - h, sp[0].x + w, sp[0].y);
    }
  };

  S.head = head;
})();
