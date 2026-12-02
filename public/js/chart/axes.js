'use strict';
// Axe des prix (a droite) et axe des dates (en bas). Fuseau horaire de l'appareil.
GT.axes = (function () {
  // Pas fins (x1,33 au plus entre deux pas) : toujours au moins une date visible.
  const STEPS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100, 120, 150, 200, 250, 300,
    400, 500, 600, 800, 1000, 1500, 2000, 3000, 5000, 10000];

  // Largeur de l'axe des prix : TOUJOURS mesuree sur le texte complet
  // (extremes de toutes les donnees, sans abreviation ni zeros retires), pour
  // que le graphique ne "saute" pas quand on change ces options.
  function priceAxisWidth(ctx, p, dec, mode) {
    let a, b;
    if (mode === 'pct') {
      // pire cas : reference = le plus bas, donc gain maximal = hi/lo - 1
      a = '+' + ((p.hi / Math.max(p.lo, 1e-12) - 1) * 100).toFixed(2) + '%';
      b = '-100.00%';
    } else {
      a = GT.format.full(p.hi, dec);
      b = GT.format.full(p.lo, dec);
    }
    return Math.ceil(Math.max(ctx.measureText(a).width, ctx.measureText(b).width)) + 14;
  }

  // Graduations [{ p: prix, label }] selon l'echelle.
  function makeTicks(mode, ym, ref, count, lab) {
    const lo = ym.inv(ym.a), hi = ym.inv(ym.b);
    let prices;
    if (mode === 'log') {
      prices = GT.scale.logTicks(lo, hi, count);
    } else if (mode === 'pct') {
      const pa = (lo / ref - 1) * 100, pb = (hi / ref - 1) * 100;
      prices = GT.scale.ticks(pa, pb, count).map(function (t) { return ref * (1 + t / 100); });
    } else {
      prices = GT.scale.ticks(lo, hi, count);
    }
    return prices.map(function (v) { return { p: v, label: lab(v) }; });
  }

  function drawGrid(ctx, g, ticks, colors) {
    ctx.strokeStyle = colors.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ticks.forEach(function (t) {
      const y = Math.round(g.y(t.p)) + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(g.plotW, y);
    });
    ctx.stroke();
  }

  function drawPrice(ctx, g, ticks, colors, fs) {
    ctx.fillStyle = colors.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ticks.forEach(function (t) {
      const y = g.y(t.p);
      if (y > fs / 2 && y < g.plotH - fs / 2) ctx.fillText(t.label, g.plotW + 6, y);
    });
  }

  function label(tf, t, prevT) {
    const F = GT.format;
    const d = new Date(t * 1000);
    const p = prevT === null ? null : new Date(prevT * 1000);
    if (F.INTRADAY[tf]) {
      if (!p || p.getDate() !== d.getDate() || p.getMonth() !== d.getMonth()) return d.getDate() + ' ' + F.MONTHS[d.getMonth()];
      return F.pad2(d.getHours()) + ':' + F.pad2(d.getMinutes());
    }
    if (!p || p.getFullYear() !== d.getFullYear()) return String(d.getFullYear());
    if (p.getMonth() !== d.getMonth()) return F.MONTHS[d.getMonth()];
    return String(d.getDate());
  }

  // Les etiquettes sont espacees d'apres la LARGEUR MESUREE du texte (donc de la
  // taille de police) : jamais de chevauchement.
  function drawTime(ctx, g, p, from, to, colors) {
    const minPx = ctx.measureText('00 sept.').width + 22;
    let step = STEPS[STEPS.length - 1];
    for (let k = 0; k < STEPS.length; k++) {
      if (STEPS[k] * g.bw >= minPx) { step = STEPS[k]; break; }
    }
    ctx.fillStyle = colors.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const yText = g.plotH + g.timeH / 2;
    const first = Math.ceil(from / step) * step;
    for (let i = first; i <= to; i += step) {
      const x = g.x(i);
      if (x < 14 || x > g.plotW - 14) continue;
      const prev = i - step >= 0 ? p.bars[i - step][0] : null;
      ctx.fillText(label(p.tf, p.bars[i][0], prev), x, yText);
    }
  }

  return { priceAxisWidth: priceAxisWidth, makeTicks: makeTicks, drawGrid: drawGrid, drawPrice: drawPrice, drawTime: drawTime };
})();
