'use strict';
// Geometrie et echelles. Les constantes de largeur de bougie vivent ICI seulement.
//   x(i) = plotW - (n-1-i+right)*bw - bw/2     (right = barres vides a droite)
// Echelles verticales : 'auto' (lineaire), 'log' (logarithmique), 'pct' (lineaire,
// graduations en pourcentage). Les bornes a/b sont dans le domaine transforme
// (prix, ou ln(prix) en log) : une echelle manuelle ne peut donc jamais devenir negative.
GT.scale = (function () {
  const BW_MIN = 0.25;   // largeur minimale d'une bougie (px)
  const BW_MAX = 60;     // largeur maximale d'une bougie (px)

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function ident(v) { return v; }
  function lnSafe(v) { return Math.log(Math.max(v, 1e-12)); }

  function fwd(mode) { return mode === 'log' ? lnSafe : ident; }
  function inv(mode) { return mode === 'log' ? Math.exp : ident; }

  function clampBw(bw) {
    return Number.isFinite(bw) ? clamp(bw, BW_MIN, BW_MAX) : 8;
  }

  // Limite le defilement : au moins 3 barres visibles a gauche, et au plus
  // la moitie de l'ecran vide a droite.
  function clampRight(right, n, plotW, bw) {
    const min = Math.min(0, 3 - n);
    const max = Math.max(2, Math.floor(plotW / bw / 2));
    return clamp(Number.isFinite(right) ? right : 0, min, max);
  }

  // Index (fractionnaire) de la barre situee a l'abscisse x.
  function indexAt(n, right, plotW, bw, x) {
    return n - 1 + right - (plotW - x - bw / 2) / bw;
  }

  // Valeur de `right` qui place la barre i a l'abscisse x.
  function rightFor(i, n, plotW, bw, x) {
    return i - n + 1 + (plotW - x - bw / 2) / bw;
  }

  // Plage verticale avec 8 % de marge ; jamais de valeur aberrante.
  function autoRange(lo, hi) {
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) return [0, 1];
    if (hi - lo <= Math.abs(hi) * 1e-9) {
      const d = Math.abs(hi) * 0.01 || 1;
      return [lo - d, hi + d];
    }
    const pad = (hi - lo) * 0.08;
    return [lo - pad, hi + pad];
  }

  // Echelle manuelle : multiplie l'amplitude par `factor` autour du centre.
  // Jamais de NaN, jamais d'inversion, meme en compression extreme.
  // maxHalf : amplitude maximale (en log : 300, car exp(300) reste un nombre fini).
  function zoomRange(a, b, factor, maxHalf) {
    const mid = (a + b) / 2;
    const minHalf = Math.max(Math.abs(mid) * 1e-9, 1e-12);
    const half = clamp((b - a) / 2 * (Number.isFinite(factor) ? factor : 1), minHalf, maxHalf || 1e15);
    return [mid - half, mid + half];
  }

  function panRange(a, b, delta) {
    return Number.isFinite(delta) ? [a + delta, b + delta] : [a, b];
  }

  // Graduations "rondes" (echelle lineaire).
  function ticks(min, max, count) {
    const range = max - min;
    if (!(range > 0)) return [];
    const raw = range / Math.max(1, count);
    const pow = Math.pow(10, Math.floor(Math.log10(raw)));
    const f = raw / pow;
    const step = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * pow;
    const out = [];
    for (let k = Math.ceil(min / step); k * step <= max; k++) out.push(k * step);
    return out;
  }

  // Graduations 1-2-5 par decade (echelle logarithmique), en prix.
  function logTicks(min, max, count) {
    if (!(min > 0) || !(max > min)) return [];
    const lo = Math.floor(Math.log10(min)), hi = Math.ceil(Math.log10(max));
    const decades = hi - lo;
    const mants = decades >= count ? [1] : (decades * 2 >= count ? [1, 3] : [1, 2, 5]);
    const out = [];
    for (let d = lo; d <= hi; d++) {
      mants.forEach(function (m) {
        const v = m * Math.pow(10, d);
        if (v >= min && v <= max) out.push(v);
      });
    }
    return out.length < 2 ? ticks(min, max, count) : out;
  }

  // Transformation prix <-> pixel (verticale).
  function makeY(mode, a, b, top, h) {
    const f = fwd(mode), g = inv(mode), span = b - a;
    return {
      a: a, b: b, f: f, inv: g,
      y: function (p) { return top + (b - f(p)) / span * h; },
      p: function (y) { return g(b - (y - top) / h * span); }
    };
  }

  return {
    BW_MIN: BW_MIN, BW_MAX: BW_MAX, clamp: clamp, clampBw: clampBw,
    clampRight: clampRight, indexAt: indexAt, rightFor: rightFor,
    autoRange: autoRange, zoomRange: zoomRange, panRange: panRange,
    ticks: ticks, logTicks: logTicks, makeY: makeY, fwd: fwd, inv: inv
  };
})();
