'use strict';
// Operations sur les tableaux de barres [t_sec, o, h, l, c, v].
GT.bars = (function () {
  // Index de la barre de date t, ou -1.
  function indexOfTime(bars, t) {
    let lo = 0, hi = bars.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const v = bars[mid][0];
      if (v === t) return mid;
      if (v < t) lo = mid + 1; else hi = mid - 1;
    }
    return -1;
  }

  // Fusionne les barres recentes `incoming` dans `bars` (modifie `bars`) :
  // meme date -> remplace ; date plus recente -> ajoute (les trous sont permis).
  // Retourne { changed, appended }.
  function merge(bars, incoming) {
    let changed = false, appended = 0;
    for (let k = 0; k < incoming.length; k++) {
      const b = incoming[k];
      const lastT = bars.length ? bars[bars.length - 1][0] : -Infinity;
      if (b[0] > lastT) {
        bars.push(b);
        appended++;
        changed = true;
      } else {
        const i = indexOfTime(bars, b[0]);
        if (i >= 0) {
          const o = bars[i];
          if (o[1] !== b[1] || o[2] !== b[2] || o[3] !== b[3] || o[4] !== b[4] || o[5] !== b[5]) {
            bars[i] = b;
            changed = true;
          }
        }
      }
    }
    return { changed: changed, appended: appended };
  }

  function medianStep(bars, from, to) {
    const d = [];
    for (let i = from + 1; i <= to; i++) {
      const v = bars[i][0] - bars[i - 1][0];
      if (v > 0) d.push(v);
    }
    if (!d.length) return 60;
    d.sort(function (a, b) { return a - b; });
    return d[d.length >> 1];
  }

  // Correspondance temps (secondes) <-> index fractionnaire de barre.
  // Entre deux barres : interpolation lineaire ; avant la 1re / apres la derniere :
  // extrapolation avec le pas habituel. Un dessin ancre sur le TEMPS retombe donc
  // au bon endroit quelle que soit l'unite de temps affichee.
  function timeMap(bars) {
    const n = bars.length;
    if (!n) return { toIdx: function () { return 0; }, toTime: function () { return 0; } };
    const s0 = n > 1 ? medianStep(bars, 0, Math.min(n - 1, 20)) : 60;
    const s1 = n > 1 ? medianStep(bars, Math.max(0, n - 21), n - 1) : 60;
    return {
      toIdx: function (t) {
        if (t <= bars[0][0]) return (t - bars[0][0]) / s0;
        if (t >= bars[n - 1][0]) return n - 1 + (t - bars[n - 1][0]) / s1;
        let lo = 0, hi = n - 1;
        while (hi - lo > 1) {
          const mid = (lo + hi) >> 1;
          if (bars[mid][0] <= t) lo = mid; else hi = mid;
        }
        return lo + (t - bars[lo][0]) / (bars[lo + 1][0] - bars[lo][0]);
      },
      toTime: function (idx) {
        if (idx <= 0) return bars[0][0] + idx * s0;
        if (idx >= n - 1) return bars[n - 1][0] + (idx - (n - 1)) * s1;
        const i = Math.floor(idx);
        return bars[i][0] + (idx - i) * (bars[i + 1][0] - bars[i][0]);
      }
    };
  }

  return { merge: merge, indexOfTime: indexOfTime, timeMap: timeMap };
})();
