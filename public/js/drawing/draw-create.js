'use strict';
// Creation d'un dessin. Deux facons de faire (au choix de l'utilisateur) :
//   - appui-glisser : on pose le 1er point, on glisse, on leve le doigt = 2e point ;
//   - deux appuis   : un appui pose le 1er point, un 2e appui (ou glisser puis lever) le 2e.
// Ligne brisee : glisser, et MAINTENIR le doigt immobile = nouveau segment ; lever = fin.
// (Aussi possible appui par appui, avec le bouton "Terminer".)
GT.drawCreate = (function () {
  const MOVE = 10;        // px : au-dela, c'est un glisser et non un simple appui
  const HOLD_MS = 450;
  const HINTS = {
    n1: 'Touchez le graphique pour placer',
    n2: 'Touchez le 1er point, ou glissez',
    poly: 'Glissez ; maintenez pour un nouveau segment'
  };
  let st = null;

  function tool() { return GT.tools.byId[GT.state.tool]; }

  function ptAt(p, x, y) {
    return GT.state.settings.mag ? GT.coords.snap(p, x, y) : GT.coords.fromScreen(p, x, y);
  }

  function sdist(p, a, b) {
    return GT.hit.dist(GT.coords.toScreen(p, a), GT.coords.toScreen(p, b));
  }

  function base() {
    return st.committed.length ? st.committed : [st.start];
  }

  function updateDraft(p) {
    if (!st || !st.start) { p.draft = null; GT.render.schedule(p); return; }
    const pts = base().slice();
    if (st.cur) pts.push(st.cur);
    if (pts.length === 1 && st.kind !== 'n1') pts.push(pts[0]);
    p.draft = { type: st.tool, pts: GT.tools.build(st.tool, pts), style: GT.tools.defaultStyle(st.tool) };
    GT.render.schedule(p);
  }

  function reset(p) {
    if (st) clearTimeout(st.timer);
    st = null;
    p.draft = null;
    GT.floating.hideCreation(p);
    GT.render.schedule(p);
  }

  function hint(p) {
    const T = tool();
    if (T && HINTS[T.kind]) p.setMsg(HINTS[T.kind]);
  }

  function clearHint(p) { p.setMsg(''); }

  function cancel(p) {
    reset(p);
    clearHint(p);
    GT.drawInput.setTool('cursor');
  }

  function finish(p, pts) {
    const type = st.tool;
    reset(p);
    clearHint(p);
    const d = GT.tools.create(type, GT.tools.build(type, pts));
    GT.drawings.add(p.sym, d);
    GT.drawInput.setTool('cursor');
    GT.drawEdit.select(p, d.uid);
    if (type === 'text') {
      GT.drawStyle.promptText(p, d, function () { GT.drawings.remove(p.sym, d.uid); });
    }
  }

  function showWaiting(p) {
    GT.floating.showCreation(p, {
      finish: st.kind === 'poly' && st.committed.length >= 2 ? function () { finishPoly(p); } : null,
      cancel: function () { cancel(p); }
    });
  }

  function finishPoly(p) {
    if (st.committed.length >= 2) finish(p, st.committed); else cancel(p);
  }

  // Ligne brisee : un appui maintenu fixe le sommet courant et demarre un nouveau segment.
  function armHold(p) {
    clearTimeout(st.timer);
    st.timer = setTimeout(function () {
      if (!st || !st.downAt || !st.cur) return;
      const last = st.committed.length ? st.committed[st.committed.length - 1] : st.start;
      if (sdist(p, last, st.cur) <= 6) return;
      if (!st.committed.length) st.committed.push(st.start);
      st.committed.push(st.cur);
      if (navigator.vibrate) navigator.vibrate(15);
      updateDraft(p);
    }, HOLD_MS);
  }

  function down(p, l) {
    const T = tool();
    if (!T || T.kind === 'none') return;
    if (!st) st = { tool: T.id, kind: T.kind, committed: [], start: null, cur: null, downAt: null, moved: false, timer: 0, holdAt: null, tapMode: false };
    st.cur = ptAt(p, l.x, l.y);
    if (!st.committed.length) st.start = st.cur;
    st.downAt = { x: l.x, y: l.y };
    st.holdAt = { x: l.x, y: l.y };
    st.moved = false;
    if (st.kind === 'poly') armHold(p);
    updateDraft(p);
  }

  function move(p, l) {
    if (!st || !st.downAt) return;
    st.cur = ptAt(p, l.x, l.y);
    if (Math.hypot(l.x - st.downAt.x, l.y - st.downAt.y) > MOVE) st.moved = true;
    if (st.kind === 'poly' && Math.hypot(l.x - st.holdAt.x, l.y - st.holdAt.y) > 6) {
      st.holdAt = { x: l.x, y: l.y };
      armHold(p);
    }
    updateDraft(p);
  }

  // Souris (sans bouton) : apercu du 2e point apres un premier appui.
  function hover(p, l) {
    if (!st || st.downAt || !st.committed.length) return;
    st.cur = ptAt(p, l.x, l.y);
    updateDraft(p);
  }

  function up(p, l) {
    if (!st || !st.downAt) return;
    clearTimeout(st.timer);
    st.cur = ptAt(p, l.x, l.y);
    const moved = st.moved;
    st.downAt = null;
    if (st.kind === 'n1') { finish(p, [st.cur]); return; }
    if (st.kind === 'n2') {
      if (st.committed.length === 0) {
        if (moved) { finish(p, [st.start, st.cur]); return; }
        st.committed = [st.start];            // simple appui : on attend le 2e point
        st.cur = null;
        updateDraft(p);
        showWaiting(p);
        return;
      }
      finish(p, [st.committed[0], st.cur]);
      return;
    }
    // Ligne brisee
    if (!st.committed.length && !moved) {      // simple appui : mode appui par appui
      st.committed = [st.start];
      st.tapMode = true;
      st.cur = null;
      updateDraft(p);
      showWaiting(p);
      return;
    }
    if (st.tapMode) {
      const last = st.committed[st.committed.length - 1];
      if (sdist(p, last, st.cur) < 8) { finishPoly(p); return; }   // appui sur le dernier sommet = fin
      st.committed.push(st.cur);
      st.cur = null;
      updateDraft(p);
      showWaiting(p);
      return;
    }
    const pts = st.committed.length ? st.committed.slice() : [st.start];
    if (sdist(p, pts[pts.length - 1], st.cur) > 6) pts.push(st.cur);
    if (pts.length >= 2) { st.committed = pts; finishPoly(p); } else cancel(p);
  }

  return { down: down, move: move, up: up, hover: hover, reset: reset, hint: hint, clearHint: clearHint, active: function () { return st !== null; } };
})();
