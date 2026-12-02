'use strict';
// Barre d'outils laterale (ouverte par le bouton ✎) : outils de dessin et actions globales.
GT.toolbox = (function () {
  const el = GT.util.el;
  const btns = {};
  let box = null;

  function sym() { const p = GT.activePanel(); return p ? p.sym : null; }

  function mk(id, label, icon, fn) {
    const b = el('button', 'tb');
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.title = label;
    b.innerHTML = GT.tools.icon(icon);
    b.addEventListener('click', fn);
    btns[id] = b;
    box.append(b);
    return b;
  }

  function sep() { box.append(el('hr', 'tb-sep')); }

  function build() {
    GT.tools.LIST.forEach(function (t) {
      mk('t-' + t.id, t.label, t.id, function () {
        GT.drawInput.setTool(GT.state.tool === t.id ? 'cursor' : t.id);
      });
    });
    sep();
    mk('mag', 'Aimant (OHLC)', 'magnet', function () { GT.settings.apply({ mag: !GT.state.settings.mag }); GT.toolbox.refresh(); });
    mk('undo', 'Annuler', 'undo', function () { const s = sym(); if (s) GT.drawings.undo(s); });
    mk('redo', 'Rétablir', 'redo', function () { const s = sym(); if (s) GT.drawings.redo(s); });
    mk('hideall', 'Tout masquer / afficher', 'eyeoff', function () {
      const s = sym();
      if (s) GT.drawings.setHideAll(s, !GT.drawings.hideAll(s));
    });
    mk('list', 'Liste des dessins', 'list', function () { const p = GT.activePanel(); if (p && p.sym) GT.drawingsList.open(p); });
    mk('clear', 'Tout supprimer', 'trash', function () {
      const s = sym();
      if (!s || !GT.drawings.list(s).length) return;
      GT.sheets.confirm('Supprimer tous les dessins de ' + s + ' ?', 'Tout supprimer', function () { GT.drawings.clear(s); });
    });
  }

  function refresh() {
    if (!box) return;
    GT.tools.LIST.forEach(function (t) { btns['t-' + t.id].classList.toggle('on', GT.state.tool === t.id); });
    btns.mag.classList.toggle('on', !!GT.state.settings.mag);
    const s = sym();
    btns.undo.disabled = !s || !GT.drawings.canUndo(s);
    btns.redo.disabled = !s || !GT.drawings.canRedo(s);
    const hidden = !!s && GT.drawings.hideAll(s);
    btns.hideall.classList.toggle('on', hidden);
    btns.hideall.innerHTML = GT.tools.icon(hidden ? 'eye' : 'eyeoff');
  }

  function show(on) {
    box.hidden = !on;
    GT.storage.set('toolbox', on);
    document.getElementById('btn-tools').classList.toggle('on', on);
    if (!on) GT.drawInput.setTool('cursor');
  }

  function init() {
    box = document.getElementById('toolbox');
    build();
    refresh();
    document.getElementById('btn-tools').addEventListener('click', function () { show(box.hidden); });
    show(GT.storage.get('toolbox', false) === true);
  }

  return { init: init, refresh: refresh };
})();
