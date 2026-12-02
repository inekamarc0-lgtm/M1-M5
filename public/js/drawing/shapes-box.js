'use strict';
// Formes de dessin (2/2) : rectangle, Fibonacci, regle de mesure, positions longue/courte.
// Charge APRES shapes.js.
(function () {
  const S = GT.shapes, H = GT.hit, F = GT.format;
  const GREEN = '#26a69a', RED = '#ef5350';
  const FONT = '12px -apple-system, Roboto, sans-serif';

  function label(ctx, text, x, y, align, color) {
    ctx.font = FONT;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color || '#ffffff';
    ctx.fillText(text, x, y);
  }

  function fillRect(ctx, color, alpha, x, y, w, h) {
    const keep = ctx.globalAlpha;
    ctx.globalAlpha = keep * alpha;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = keep;
  }

  // Rectangle : 4 poignees d'angle (les 2 points + les 2 autres coins).
  S.rect = {
    draw: function (ctx, d, sp) {
      const x = Math.min(sp[0].x, sp[1].x), y = Math.min(sp[0].y, sp[1].y);
      const w = Math.abs(sp[0].x - sp[1].x), h = Math.abs(sp[0].y - sp[1].y);
      fillRect(ctx, d.style.color, 0.18, x, y, w, h);
      ctx.strokeRect(x, y, w, h);
    },
    hit: function (d, sp, x, y) { return H.rect(x, y, sp[0].x, sp[0].y, sp[1].x, sp[1].y); },
    handles: function (d, sp) {
      return [sp[0], sp[1], { x: sp[1].x, y: sp[0].y }, { x: sp[0].x, y: sp[1].y }];
    },
    moveHandle: function (d, i, pt) {
      if (i === 0) d.pts[0] = pt;
      else if (i === 1) d.pts[1] = pt;
      else if (i === 2) { d.pts[1].t = pt.t; d.pts[0].p = pt.p; }
      else { d.pts[0].t = pt.t; d.pts[1].p = pt.p; }
    }
  };

  // Retracement de Fibonacci : niveau 0 = point d'arrivee, niveau 1 = point de depart.
  const LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
  function fibPrice(d, r) { return d.pts[1].p + (d.pts[0].p - d.pts[1].p) * r; }

  S.fib = {
    draw: function (ctx, d, sp, g) {
      const x1 = Math.min(sp[0].x, sp[1].x);
      const x2 = Math.max(sp[0].x, sp[1].x, x1 + 40);
      const ys = LEVELS.map(function (r) { return g.y(fibPrice(d, r)); });
      for (let i = 1; i < LEVELS.length; i++) {
        if (i % 2 === 1) fillRect(ctx, d.style.color, 0.1, x1, Math.min(ys[i - 1], ys[i]), x2 - x1, Math.abs(ys[i] - ys[i - 1]));
      }
      LEVELS.forEach(function (r, i) {
        ctx.beginPath();
        ctx.moveTo(x1, ys[i]);
        ctx.lineTo(x2, ys[i]);
        ctx.stroke();
        label(ctx, r + '  (' + F.price(fibPrice(d, r), g.dec, g.st) + ')', x1 + 4, ys[i] - 8, 'left', d.style.color);
      });
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(sp[0].x, sp[0].y);
      ctx.lineTo(sp[1].x, sp[1].y);
      ctx.stroke();
      ctx.restore();
    },
    hit: function (d, sp, x, y, g) {
      const x1 = Math.min(sp[0].x, sp[1].x), x2 = Math.max(sp[0].x, sp[1].x, x1 + 40);
      let best = H.seg(x, y, sp[0].x, sp[0].y, sp[1].x, sp[1].y);
      LEVELS.forEach(function (r) {
        const yy = g.y(fibPrice(d, r));
        best = Math.min(best, H.seg(x, y, x1, yy, x2, yy));
      });
      return best;
    }
  };

  // Regle de mesure : ecart de prix, %, nombre de barres, duree.
  S.measure = {
    draw: function (ctx, d, sp, g, p) {
      const a = d.pts[0], b = d.pts[1];
      const up = b.p >= a.p;
      const color = up ? GREEN : RED;
      const x = Math.min(sp[0].x, sp[1].x), y = Math.min(sp[0].y, sp[1].y);
      const w = Math.abs(sp[0].x - sp[1].x), h = Math.abs(sp[0].y - sp[1].y);
      fillRect(ctx, color, 0.15, x, y, w, h);
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(sp[0].x, sp[0].y);
      ctx.lineTo(sp[1].x, sp[1].y);
      ctx.stroke();
      GT.shapes.head(ctx, sp[0], sp[1], 10);
      const dp = b.p - a.p;
      const bars = Math.round(Math.abs(p.tmap.toIdx(b.t / 1000) - p.tmap.toIdx(a.t / 1000)));
      const l1 = (dp >= 0 ? '+' : '') + F.price(dp, g.dec, g.st) + '  (' + F.pct(a.p ? dp / a.p * 100 : 0) + ')';
      const l2 = bars + ' barres, ' + F.duration((b.t - a.t) / 1000);
      ctx.font = FONT;
      const bw = Math.max(ctx.measureText(l1).width, ctx.measureText(l2).width) + 14;
      const bh = 38;
      const bx = GT.scale.clamp(x + w / 2 - bw / 2, 4, g.plotW - bw - 4);
      const by = GT.scale.clamp(up ? y - bh - 8 : y + h + 8, 4, g.plotH - bh - 4);
      ctx.fillStyle = color;
      ctx.fillRect(bx, by, bw, bh);
      label(ctx, l1, bx + bw / 2, by + 12, 'center');
      label(ctx, l2, bx + bw / 2, by + 28, 'center');
    },
    hit: function (d, sp, x, y) {
      return Math.min(H.rect(x, y, sp[0].x, sp[0].y, sp[1].x, sp[1].y), H.seg(x, y, sp[0].x, sp[0].y, sp[1].x, sp[1].y));
    }
  };

  // Position longue / courte : pts[0] = entree, pts[1] = objectif, pts[2] = stop.
  // Les deux derniers points partagent le meme instant (bord droit de la boite).
  const position = {
    draw: function (ctx, d, sp, g) {
      const e = sp[0], t = sp[1], s = sp[2];
      const left = Math.min(e.x, t.x);
      const right = Math.max(e.x, t.x, left + 24);
      const w = right - left;
      fillRect(ctx, GREEN, 0.22, left, Math.min(e.y, t.y), w, Math.abs(e.y - t.y));
      fillRect(ctx, RED, 0.22, left, Math.min(e.y, s.y), w, Math.abs(e.y - s.y));
      ctx.beginPath();
      ctx.moveTo(left, e.y);
      ctx.lineTo(right, e.y);
      ctx.stroke();
      const pe = d.pts[0].p;
      const gain = d.pts[1].p - pe, loss = d.pts[2].p - pe;
      const txt = function (v) { return (v >= 0 ? '+' : '') + F.price(v, g.dec, g.st) + ' (' + F.pct(pe ? v / pe * 100 : 0) + ')'; };
      label(ctx, 'Objectif ' + txt(gain), left + 6, (e.y + t.y) / 2, 'left');
      label(ctx, 'Stop ' + txt(loss), left + 6, (e.y + s.y) / 2, 'left');
      const rr = Math.abs(loss) > 0 ? Math.abs(gain) / Math.abs(loss) : 0;
      label(ctx, 'R/R ' + rr.toFixed(2), right - 6, e.y - 9, 'right', d.style.color);
    },
    hit: function (d, sp, x, y) {
      const left = Math.min(sp[0].x, sp[1].x), right = Math.max(sp[0].x, sp[1].x, left + 24);
      return Math.min(H.rect(x, y, left, sp[1].y, right, sp[2].y), H.seg(x, y, left, sp[0].y, right, sp[0].y));
    },
    handles: function (d, sp) { return [sp[0], sp[1], sp[2]]; },
    moveHandle: function (d, i, pt) {
      if (i === 0) d.pts[0] = pt;
      else if (i === 1) { d.pts[1] = pt; d.pts[2].t = pt.t; }
      else { d.pts[2] = pt; d.pts[1].t = pt.t; }
    }
  };
  S.long = position;
  S.short = position;
})();
