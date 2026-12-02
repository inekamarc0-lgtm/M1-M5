'use strict';
// Aiguillage des gestes du graphique : creation, edition d'un dessin selectionne,
// ou selection par un appui. Ce module est branche AVANT GT.interaction : quand il
// prend un geste, il l'arrete (stopImmediatePropagation) et le graphique ne defile pas.
GT.drawInput = (function () {
  const TAP_MS = 300;
  const TAP_PX = 8;

  function setTool(id) {
    GT.state.tool = GT.tools.byId[id] ? id : 'cursor';
    const p = GT.activePanel();
    GT.state.panels.forEach(function (q) {
      GT.drawCreate.reset(q);
      if (GT.state.tool !== 'cursor') GT.drawEdit.select(q, null);
    });
    if (p) {
      if (GT.state.tool === 'cursor') GT.drawCreate.clearHint(p); else GT.drawCreate.hint(p);
    }
    if (GT.toolbox) GT.toolbox.refresh();
  }

  function attach(p) {
    const cv = p.canvas;
    let owner = null;       // { id, mode: 'create' | 'edit' }
    let tap = null;         // appui candidat a la selection

    function local(e) {
      const r = cv.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    function own(e, mode) {
      owner = { id: e.pointerId, mode: mode };
      cv.setPointerCapture(e.pointerId);
      e.stopImmediatePropagation();
    }

    cv.addEventListener('pointerdown', function (e) {
      if (!p.geo) return;
      if (owner) {                                    // 2e doigt pendant un geste de dessin : ignore
        if (owner.id !== e.pointerId) e.stopImmediatePropagation();
        return;
      }
      const l = local(e);
      if (GT.state.tool !== 'cursor') {
        own(e, 'create');
        GT.drawCreate.down(p, l);
        return;
      }
      const hit = GT.drawEdit.pickSelected(p, l.x, l.y);
      if (hit) {
        own(e, 'edit');
        GT.drawEdit.down(p, l, hit);
        return;
      }
      tap = { id: e.pointerId, x: l.x, y: l.y, t: Date.now() };
    });

    cv.addEventListener('pointermove', function (e) {
      const l = local(e);
      if (owner && owner.id === e.pointerId) {
        e.stopImmediatePropagation();
        if (owner.mode === 'create') GT.drawCreate.move(p, l); else GT.drawEdit.move(p, l);
        return;
      }
      if (!owner && GT.state.tool !== 'cursor' && e.pointerType === 'mouse' && p.geo) GT.drawCreate.hover(p, l);
      if (tap && tap.id === e.pointerId && Math.hypot(l.x - tap.x, l.y - tap.y) > TAP_PX) tap = null;
    });

    function end(e, cancelled) {
      if (owner && owner.id === e.pointerId) {
        e.stopImmediatePropagation();
        const l = local(e);
        const mode = owner.mode;
        owner = null;
        if (mode === 'create') {
          if (cancelled) GT.drawCreate.reset(p); else GT.drawCreate.up(p, l);
        } else {
          GT.drawEdit.up(p);
        }
        return;
      }
      if (tap && tap.id === e.pointerId) {
        const t = tap;
        tap = null;
        if (!cancelled && Date.now() - t.t < TAP_MS && GT.state.tool === 'cursor') {
          const d = GT.drawEdit.pickAny(p, t.x, t.y);
          if (d || p.sel) GT.drawEdit.select(p, d ? d.uid : null);   // appui sur le vide = deselection
        }
      }
    }
    cv.addEventListener('pointerup', function (e) { end(e, false); });
    cv.addEventListener('pointercancel', function (e) { end(e, true); });
  }

  return { attach: attach, setTool: setTool };
})();
