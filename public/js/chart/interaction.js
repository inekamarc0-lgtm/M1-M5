'use strict';
// Gestes : defilement au doigt, pincement, molette, glisser sur l'axe des dates
// (largeur des bougies) et sur l'axe des prix (echelle verticale), double appui
// pour recentrer, appui long (ou survol a la souris) pour le viseur.
GT.interaction = (function () {
  const LONG_PRESS_MS = 350;
  const MOVE_TOL = 6;

  function attach(p) {
    const cv = p.canvas;
    const pts = new Map();
    let drag = null;       // { x, y, right, bw, zone, moved, cross, timer, a, b }
    let pinch = null;      // { dist, bw, idx }
    let lastTap = { t: 0, x: 0, y: 0 };

    function local(e) {
      const r = cv.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    function redraw() { GT.render.schedule(p); }

    function setCross(l) {
      const g = p.geo;
      if (!g) return;
      p.cross = { x: GT.scale.clamp(l.x, 0, g.plotW), y: GT.scale.clamp(l.y, 0, g.plotH) };
      redraw();
    }

    function hideCross() {
      if (p.cross) { p.cross = null; redraw(); }
    }

    function zoomAt(x, bw2) {
      const n = p.bars.length;
      if (!n) return;
      const bw = GT.scale.clampBw(bw2);
      const i = GT.scale.indexAt(n, p.right, p.plotW, p.bw, x);
      p.bw = bw;
      p.right = GT.scale.rightFor(i, n, p.plotW, bw, x);
      redraw();
    }

    // Echelle verticale manuelle : on part de la plage actuellement affichee.
    function setManual(a, b) {
      if (!(Number.isFinite(a) && Number.isFinite(b) && b > a)) return;
      p.vman = { a: a, b: b };
      redraw();
    }

    function startPinch() {
      const a = Array.from(pts.values());
      const cx = (a[0].x + a[1].x) / 2;
      pinch = {
        dist: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1,
        bw: p.bw,
        idx: GT.scale.indexAt(p.bars.length, p.right, p.plotW, p.bw, cx)
      };
      if (drag) clearTimeout(drag.timer);
      drag = null;
      hideCross();
    }

    cv.addEventListener('pointerdown', function (e) {
      if (!p.geo) return;
      cv.setPointerCapture(e.pointerId);
      const l = local(e);
      pts.set(e.pointerId, l);
      if (pts.size === 2) { startPinch(); return; }
      const g = p.geo;
      const zone = l.y > g.plotH ? 'time' : (l.x > g.plotW ? 'price' : 'plot');
      drag = { x: l.x, y: l.y, right: p.right, bw: p.bw, zone: zone, moved: false, cross: false, timer: 0, a: g.a, b: g.b };
      if (zone === 'plot' && e.pointerType !== 'mouse') {
        drag.timer = setTimeout(function () {          // appui long : viseur
          if (!drag || drag.moved || pts.size !== 1) return;
          drag.cross = true;
          if (navigator.vibrate) navigator.vibrate(10);
          setCross(l);
        }, LONG_PRESS_MS);
      }
    });

    cv.addEventListener('pointermove', function (e) {
      const l = local(e);
      if (!pts.has(e.pointerId)) {                      // survol (souris) : viseur
        if (e.pointerType === 'mouse' && p.geo && l.x <= p.geo.plotW && l.y <= p.geo.plotH) setCross(l);
        else if (e.pointerType === 'mouse') hideCross();
        return;
      }
      pts.set(e.pointerId, l);
      const n = p.bars.length;
      if (pinch && pts.size >= 2) {
        const a = Array.from(pts.values());
        const cx = (a[0].x + a[1].x) / 2;
        const dist = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1;
        const bw = GT.scale.clampBw(pinch.bw * dist / pinch.dist);
        p.bw = bw;
        p.right = GT.scale.rightFor(pinch.idx, n, p.plotW, bw, cx);
        redraw();
        return;
      }
      if (!drag) return;
      if (drag.cross) { setCross(l); return; }
      const dx = l.x - drag.x, dy = l.y - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > MOVE_TOL) {
        drag.moved = true;
        clearTimeout(drag.timer);
        if (drag.zone === 'plot') hideCross();
      }
      if (!drag.moved) return;
      if (drag.zone === 'plot') {
        p.right = drag.right - dx / p.bw;
        if (p.vman) {                                   // echelle manuelle : defilement vertical aussi
          const per = (drag.b - drag.a) / Math.max(1, p.geo.plotH - 12);
          const r = GT.scale.panRange(drag.a, drag.b, dy * per);
          p.vman = { a: r[0], b: r[1] };
        }
        redraw();
      } else if (drag.zone === 'time') {
        zoomAt(p.plotW, drag.bw * Math.exp(dx / 150));
      } else if (drag.zone === 'price') {
        const r = GT.scale.zoomRange(drag.a, drag.b, Math.exp(dy / 200), p.geo.mode === 'log' ? 300 : 1e15);
        setManual(r[0], r[1]);
      }
    });

    function end(e) {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pinch && pts.size < 2) pinch = null;
      if (drag && pts.size === 0) {
        clearTimeout(drag.timer);
        const l = local(e);
        const now = Date.now();
        if (!drag.moved && !drag.cross && drag.zone === 'plot') {
          if (p.cross) {
            hideCross();                                // un appui simple masque le viseur
          } else if (now - lastTap.t < 300 && Math.hypot(l.x - lastTap.x, l.y - lastTap.y) < 30) {
            p.resetView();                              // double appui : recentrer
            lastTap.t = 0;
          } else {
            lastTap = { t: now, x: l.x, y: l.y };
          }
        }
        drag = null;                                    // le viseur d'un appui long reste affiche
      } else if (pts.size === 1) {
        const rest = Array.from(pts.values())[0];       // le doigt restant reprend le defilement
        drag = { x: rest.x, y: rest.y, right: p.right, bw: p.bw, zone: 'plot', moved: true, cross: false, timer: 0, a: p.geo ? p.geo.a : 0, b: p.geo ? p.geo.b : 1 };
      }
    }
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('pointerleave', function (e) {
      if (e.pointerType === 'mouse' && !pts.has(e.pointerId)) hideCross();
    });

    cv.addEventListener('wheel', function (e) {
      if (!p.geo) return;
      e.preventDefault();
      const l = local(e);
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        p.right -= e.deltaX / p.bw;
        redraw();
      } else {
        zoomAt(l.x, p.bw * Math.exp(-e.deltaY * 0.0015));
      }
    }, { passive: false });
  }

  return { attach: attach };
})();
