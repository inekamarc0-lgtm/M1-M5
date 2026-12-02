'use strict';
// Petite barre flottante dans le panneau : actions sur le dessin selectionne
// (style, verrou, masquer, supprimer, fermer) ou, pendant la creation, Terminer / Annuler.
GT.floating = (function () {
  function bar(p) {
    if (!p.floatEl) {
      p.floatEl = GT.util.el('div', 'float-bar');
      p.floatEl.hidden = true;
      p.root.append(p.floatEl);
    }
    return p.floatEl;
  }

  function btn(label, html, fn, cls) {
    const b = GT.util.el('button', 'fb' + (cls ? ' ' + cls : ''));
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.title = label;
    if (html.charAt(0) === '<') b.innerHTML = html; else b.textContent = html;
    b.addEventListener('click', fn);
    return b;
  }

  function selected(p) {
    return p.sel ? GT.drawings.get(p.sym, p.sel) : null;
  }

  // Affiche la barre qui correspond a l'etat courant (creation > selection > rien).
  function refresh(p) {
    const el = bar(p);
    el.textContent = '';
    if (p.creating) {
      el.hidden = false;
      if (p.creating.finish) el.append(btn('Terminer', 'Terminer', p.creating.finish, 'wide'));
      el.append(btn('Annuler', 'Annuler', p.creating.cancel, 'wide'));
      return;
    }
    const d = selected(p);
    if (!d) { el.hidden = true; return; }
    el.hidden = false;
    el.append(
      btn('Style', 'Style', function () { GT.drawStyle.open(p, d); }, 'wide'),
      btn(d.locked ? 'Déverrouiller' : 'Verrouiller', d.locked ? '🔒' : '🔓', function () {
        GT.drawings.patch(p.sym, d.uid, { locked: !d.locked });
      }),
      btn('Masquer', GT.tools.icon('eyeoff'), function () {
        GT.drawings.patch(p.sym, d.uid, { hidden: true });
      }),
      btn('Supprimer', GT.tools.icon('trash'), function () {
        GT.drawings.remove(p.sym, d.uid);
      }),
      btn('Fermer', '✕', function () { GT.drawEdit.select(p, null); })
    );
  }

  function showCreation(p, cbs) { p.creating = cbs; refresh(p); }
  function hideCreation(p) { p.creating = null; refresh(p); }

  return { refresh: refresh, showCreation: showCreation, hideCreation: hideCreation };
})();
