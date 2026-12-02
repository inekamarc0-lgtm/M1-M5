'use strict';
// Detection de toucher : distances (en pixels ecran) entre un point et une forme.
GT.hit = (function () {
  // Distance au segment [t0, t1] de la droite (x1,y1)-(x2,y2) (t = 0..1 : le segment).
  function param(px, py, x1, y1, x2, y2, t0, t1) {
    const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
    let t = l2 ? ((px - x1) * dx + (py - y1) * dy) / l2 : 0;
    t = Math.max(t0, Math.min(t1, t));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function seg(px, py, x1, y1, x2, y2) { return param(px, py, x1, y1, x2, y2, 0, 1); }

  // Distance au contour d'un rectangle.
  function rect(px, py, x1, y1, x2, y2) {
    const a = Math.min(x1, x2), b = Math.max(x1, x2), c = Math.min(y1, y2), d = Math.max(y1, y2);
    return Math.min(seg(px, py, a, c, b, c), seg(px, py, a, d, b, d), seg(px, py, a, c, a, d), seg(px, py, b, c, b, d));
  }

  return {
    seg: seg,
    ray: function (px, py, x1, y1, x2, y2) { return param(px, py, x1, y1, x2, y2, 0, Infinity); },
    line: function (px, py, x1, y1, x2, y2) { return param(px, py, x1, y1, x2, y2, -Infinity, Infinity); },
    rect: rect,
    dist: function (a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  };
})();
