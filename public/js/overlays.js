'use strict';
// Elements communs a tous les types de graphique : volumes, dernier prix,
// legende O/H/L/C, viseur (crosshair).
GT.overlays = (function () {
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function labelBox(ctx, text, x, y, w, h, bg, fg, align) {
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fg;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, align === 'center' ? x + w / 2 : x + 6, y + h / 2);
  }

  // Volumes : 20 % du bas de la zone, derriere les bougies.
  function volume(ctx, p, from, to) {
    const g = p.geo;
    let items;
    if (g.bw < 2) {
      items = GT.agg.columns(g, p.bars, from, to).map(function (c) {
        return { x: c.x, w: 1, v: c.v, up: c.c >= c.o };
      });
    } else {
      const w = Math.max(1, Math.round(g.bw * 0.7));
      items = [];
      for (let i = from; i <= to; i++) {
        const b = p.bars[i];
        items.push({ x: Math.round(g.x(i) - w / 2), w: w, v: b[5], up: b[4] >= b[1] });
      }
    }
    let max = 0;
    items.forEach(function (it) { if (it.v > max) max = it.v; });
    if (max <= 0) return;
    const H = g.plotH * 0.2;
    ctx.globalAlpha = 0.35;
    [true, false].forEach(function (up) {
      ctx.fillStyle = up ? g.up : g.dn;
      items.forEach(function (it) {
        if (it.up !== up || it.v <= 0) return;
        const h = Math.max(1, it.v / max * H);
        ctx.fillRect(it.x, g.plotH - h, it.w, h);
      });
    });
    ctx.globalAlpha = 1;
  }

  function lastColor(p) {
    const b = p.bars[p.bars.length - 1];
    return b[4] >= b[1] ? p.geo.up : p.geo.dn;
  }

  // Ligne pointillee du dernier prix (dans la zone clippee).
  function lastLine(ctx, p) {
    const g = p.geo;
    const y = Math.round(g.y(p.bars[p.bars.length - 1][4])) + 0.5;
    ctx.strokeStyle = lastColor(p);
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(g.plotW, y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Etiquette du dernier prix sur l'axe (collee au bord si hors champ).
  function lastLabel(ctx, p) {
    const g = p.geo;
    const h = g.fs + 8;
    const y = clamp(g.y(p.bars[p.bars.length - 1][4]) - h / 2, 0, g.plotH - h);
    labelBox(ctx, g.lab(p.bars[p.bars.length - 1][4]), g.plotW, y, p.w - g.plotW, h, lastColor(p), '#ffffff');
  }

  // Index de la barre sous le viseur, ou -1.
  function crossIndex(p) {
    const g = p.geo;
    if (!p.cross || !g) return -1;
    const i = Math.round(GT.scale.indexAt(g.n, p.right, g.plotW, g.bw, clamp(p.cross.x, 0, g.plotW)));
    return i >= 0 && i < g.n ? i : -1;
  }

  // Legende : O H L C et variation (barre sous le viseur, sinon derniere barre).
  function legend(ctx, p, colors) {
    const g = p.geo;
    let idx = crossIndex(p);
    if (idx < 0) idx = g.n - 1;
    const b = p.bars[idx];
    const prev = idx > 0 ? p.bars[idx - 1][4] : b[1];
    const chg = prev ? (b[4] - prev) / prev * 100 : 0;
    const dir = b[4] >= b[1] ? g.up : g.dn;
    const fmt = function (v) { return GT.format.price(v, g.dec, g.st); };
    const parts = [['O', fmt(b[1])], ['H', fmt(b[2])], ['L', fmt(b[3])], ['C', fmt(b[4])], ['', GT.format.pct(chg)]];
    const lineH = g.fs + 4;
    let x = 6, y = lineH - 1;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    parts.forEach(function (pt) {
      const wl = pt[0] ? ctx.measureText(pt[0] + ' ').width : 0;
      const wv = ctx.measureText(pt[1]).width;
      if (x + wl + wv > g.plotW - 6 && x > 6) { x = 6; y += lineH; }
      if (pt[0]) { ctx.fillStyle = colors.text; ctx.fillText(pt[0] + ' ', x, y); }
      ctx.fillStyle = dir;
      ctx.fillText(pt[1], x + wl, y);
      x += wl + wv + 10;
    });
  }

  // Viseur : lignes pointillees + etiquette de prix (axe) + date (bas).
  function crosshair(ctx, p, colors) {
    const g = p.geo, c = p.cross;
    if (!c) return;
    const idx = crossIndex(p);
    const y = clamp(c.y, 0, g.plotH);
    const x = idx >= 0 ? g.x(idx) : clamp(c.x, 0, g.plotW);
    ctx.strokeStyle = colors.text;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(Math.round(x) + 0.5, 0);
    ctx.lineTo(Math.round(x) + 0.5, g.plotH);
    ctx.moveTo(0, Math.round(y) + 0.5);
    ctx.lineTo(g.plotW, Math.round(y) + 0.5);
    ctx.stroke();
    ctx.setLineDash([]);
    const h = g.fs + 8;
    labelBox(ctx, g.lab(g.p(y)), g.plotW, clamp(y - h / 2, 0, g.plotH - h), p.w - g.plotW, h, colors.line, colors.text);
    if (idx >= 0) {
      const text = GT.format.date(p.tf, p.bars[idx][0]);
      const w = ctx.measureText(text).width + 16;
      labelBox(ctx, text, clamp(x - w / 2, 0, g.plotW - w), g.plotH, w, g.timeH, colors.line, colors.text, 'center');
    }
  }

  return { volume: volume, lastLine: lastLine, lastLabel: lastLabel, legend: legend, crosshair: crosshair, crossIndex: crossIndex };
})();
