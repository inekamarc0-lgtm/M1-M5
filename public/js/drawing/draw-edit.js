'use strict';
// Selection, deplacement et modification (poignees) des dessins existants.
// Un dessin se SELECTIONNE d'un appui ; ensuite on le deplace en le glissant par
// son trait, ou on modifie un point en glissant sa poignee.
GT.drawEdit = (function () {
  const HANDLE_R = 22;    // zone tactile d'une poignee (px)
  const TOL = 14;         // tolerance de toucher sur un trait (px)
  let drag = null;

  function visibleList(p) { return GT.drawings.visibleList(p.sym, p.tf); }

  function hitDist(p, d, x, y, sp) {
    return GT.shapes[d.type].hit(d, sp, x, y, p.geo, p);
  }

  function pointAt(p, x, y) {
    return GT.state.settings.mag ? GT.coords.snap(p, x, y) : GT.coords.fromScreen(p, x, y);
  }

  // Poignee ou trait du dessin DEJA selectionne (sinon null : le graphique defile).
  function pickSelected(p, x, y) {
    if (!p.sel) return null;
    const d = visibleList(p).find(function (q) { return q.uid === p.sel; });
    if (!d || d.locked) return null;
    const sp = GT.drawRender.screenPts(p, d);
    const shape = GT.shapes[d.type];
    const hs = shape.handles ? shape.handles(d, sp, p.geo) : sp;
    for (let i = 0; i < hs.length; i++) {
      if (Math.hypot(hs[i].x - x, hs[i].y - y) <= HANDLE_R) return { d: d, part: 'handle', i: i };
    }
    return hitDist(p, d, x, y, sp) <= TOL ? { d: d, part: 'body' } : null;
  }

  // Dessin le plus haut sous le doigt (selection par appui).
  function pickAny(p, x, y) {
    const list = visibleList(p);
    for (let k = list.length - 1; k >= 0; k--) {
      const sp = GT.drawRender.screenPts(p, list[k]);
      if (hitDist(p, list[k], x, y, sp) <= TOL) return list[k];
    }
    return null;
  }

  function select(p, uid) {
    p.sel = uid || null;
    GT.floating.refresh(p);
    GT.render.schedule(p);
  }

  // Deselectionne si le dessin n'existe plus ou n'est plus visible (suppression, masquage, unite).
  function validate(p) {
    if (p.sel && !visibleList(p).some(function (d) { return d.uid === p.sel; })) p.sel = null;
    GT.floating.refresh(p);
  }

  function down(p, l, hit) {
    drag = {
      d: hit.d, part: hit.part, i: hit.i, start: l, started: false,
      origPts: hit.d.pts.map(function (q) { return { t: q.t, p: q.p }; }),
      origSp: GT.drawRender.screenPts(p, hit.d)
    };
  }

  function move(p, l) {
    if (!drag) return;
    const dx = l.x - drag.start.x, dy = l.y - drag.start.y;
    if (!drag.started) {
      if (Math.hypot(dx, dy) < 4) return;
      drag.started = true;
      GT.drawings.begin(p.sym);                       // un seul instantane par geste
    }
    let pts;
    if (drag.part === 'handle') {
      const nd = { type: drag.d.type, pts: drag.origPts.map(function (q) { return { t: q.t, p: q.p }; }) };
      const pt = pointAt(p, l.x, l.y);
      const shape = GT.shapes[nd.type];
      if (shape.moveHandle) shape.moveHandle(nd, drag.i, pt); else nd.pts[drag.i] = pt;
      pts = nd.pts;
    } else {
      pts = drag.origSp.map(function (q) { return GT.coords.fromScreen(p, q.x + dx, q.y + dy); });
    }
    GT.drawings.patch(p.sym, drag.d.uid, { pts: pts }, { silent: true });
  }

  function up(p) {
    if (drag && drag.started) GT.drawings.end(p.sym);
    drag = null;
  }

  return { pickSelected: pickSelected, pickAny: pickAny, select: select, validate: validate, down: down, move: move, up: up };
})();
