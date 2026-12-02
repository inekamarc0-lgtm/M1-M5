'use strict';
// Chef d'orchestre du dessin. Redessine UNIQUEMENT via requestAnimationFrame.
GT.render = (function () {
  let colors = { bg: '#131722', text: '#b2b5be', grid: '#232733', line: '#363a45' };

  // Relit les couleurs du theme (variables CSS). A rappeler au changement de theme.
  function refreshColors() {
    const cs = getComputedStyle(document.documentElement);
    const g = function (n, d) { return cs.getPropertyValue(n).trim() || d; };
    colors = {
      bg: g('--chart-bg', colors.bg), text: g('--chart-text', colors.text),
      grid: g('--chart-grid', colors.grid), line: g('--chart-line', colors.line)
    };
  }

  function schedule(p) {
    if (p.raf) return;
    p.raf = requestAnimationFrame(function () {
      p.raf = 0;
      draw(p);
    });
  }

  function sizeCanvas(p, dpr) {
    const w = Math.round(p.w * dpr), h = Math.round(p.h * dpr);
    if (p.canvas.width !== w || p.canvas.height !== h) {
      p.canvas.width = w;
      p.canvas.height = h;
    }
  }

  function draw(p) {
    if (!p.w || !p.h) return;
    const dpr = window.devicePixelRatio || 1;
    sizeCanvas(p, dpr);
    const ctx = p.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = colors.bg;
    ctx.fillRect(0, 0, p.w, p.h);

    const n = p.bars.length;
    if (!n || !p.meta) { p.geo = null; p.autoBtn.hidden = true; return; }

    const st = GT.state.settings;
    const fs = GT.scale.clamp(Math.round(Number(st.fs)) || 11, 5, 16);
    const mode = st.sc === 'log' || st.sc === 'pct' ? st.sc : 'auto';
    ctx.font = fs + 'px -apple-system, Roboto, sans-serif';

    const dec = p.meta.dec;
    const axisW = GT.axes.priceAxisWidth(ctx, p, dec, mode);
    const timeH = Math.ceil(fs * 1.5) + 8;
    const plotW = Math.max(20, p.w - axisW);
    const plotH = Math.max(20, p.h - timeH);

    p.plotW = plotW;
    p.bw = GT.scale.clampBw(p.bw);
    p.right = GT.scale.clampRight(p.right, n, plotW, p.bw);
    const bw = p.bw, right = p.right;
    const from = Math.max(0, Math.floor(n - 1 + right - plotW / bw) - 1);
    const to = Math.min(n - 1, Math.ceil(n - 1 + right) + 1);
    if (from > to) { p.geo = null; return; }

    // Echelle verticale : manuelle si l'utilisateur l'a modifiee, sinon automatique.
    const rend = GT.renderers[st.ct] || GT.renderers.bougies;
    const f = GT.scale.fwd(mode);
    let a, b;
    if (p.vman && p.vman.b > p.vman.a) {
      a = p.vman.a;
      b = p.vman.b;
    } else {
      p.vman = null;
      const pr = rend.priceRange(p.bars, from, to);
      const rg = GT.scale.autoRange(f(pr[0]), f(pr[1]));
      a = rg[0];
      b = rg[1];
    }
    const ym = GT.scale.makeY(mode, a, b, 6, plotH - 12);
    const ref = p.bars[from][4] || 1;               // base du mode pourcentage
    const lab = mode === 'pct'
      ? function (v) { return GT.format.pct((v / ref - 1) * 100); }
      : function (v) { return GT.format.price(v, dec, st); };
    p.tmap = GT.bars.timeMap(p.bars);
    p.geo = {
      plotW: plotW, plotH: plotH, timeH: timeH, axisW: axisW, bw: bw, n: n, fs: fs, dec: dec, st: st,
      mode: mode, a: a, b: b, ref: ref, lab: lab,
      up: st.up, dn: st.dn, y: ym.y, p: ym.p,
      x: function (i) { return plotW - (n - 1 - i + right) * bw - bw / 2; }
    };

    const ticks = GT.axes.makeTicks(mode, ym, ref, Math.max(2, Math.floor(plotH / (fs * 4.5))), lab);
    if (st.grid) GT.axes.drawGrid(ctx, p.geo, ticks, colors);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, plotW, plotH);
    ctx.clip();
    if (st.vol) GT.overlays.volume(ctx, p, from, to);
    rend.draw(ctx, p, from, to);
    if (st.last) GT.overlays.lastLine(ctx, p);
    GT.drawRender.draw(ctx, p, colors);
    ctx.restore();

    // Separateurs des axes
    ctx.strokeStyle = colors.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plotW + 0.5, 0);
    ctx.lineTo(plotW + 0.5, plotH + 0.5);
    ctx.lineTo(0, plotH + 0.5);
    ctx.stroke();

    GT.axes.drawPrice(ctx, p.geo, ticks, colors, fs);
    GT.axes.drawTime(ctx, p.geo, p, from, to, colors);
    if (st.last) GT.overlays.lastLabel(ctx, p);
    if (st.leg) GT.overlays.legend(ctx, p, colors);
    GT.overlays.crosshair(ctx, p, colors);

    // Bouton "Auto" : visible seulement quand l'echelle verticale est manuelle
    p.autoBtn.hidden = !p.vman;
    if (p.vman) {
      p.autoBtn.style.right = (p.w - plotW + 8) + 'px';
      p.autoBtn.style.bottom = (timeH + 8) + 'px';
    }
  }

  return { schedule: schedule, draw: draw, refreshColors: refreshColors };
})();
