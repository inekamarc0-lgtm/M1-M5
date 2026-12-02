'use strict';
// Liste des dessins de l'actif : afficher / masquer, verrouiller, supprimer.
// C'est aussi le seul endroit pour retrouver un dessin masque.
GT.drawingsList = (function () {
  const el = GT.util.el;
  let subscribed = false;
  let live = null;        // { sym, list, render } de la feuille ouverte (un seul abonnement au magasin)

  function icoBtn(label, html, fn) {
    const b = el('button', 'fb');
    b.type = 'button';
    b.setAttribute('aria-label', label);
    if (html.charAt(0) === '<') b.innerHTML = html; else b.textContent = html;
    b.addEventListener('click', fn);
    return b;
  }

  function open(p) {
    const sym = p.sym;
    const s = GT.sheets.open('Dessins · ' + sym);
    const list = el('ul', 'sheet-list');
    s.body.append(list);

    function render() {
      list.textContent = '';
      const all = GT.drawings.list(sym);
      if (!all.length) { list.append(el('li', 'empty', 'Aucun dessin sur cet actif.')); return; }
      const shown = GT.drawings.visibleList(sym, p.tf);
      all.forEach(function (d) {
        const li = el('li', 'dl-row');
        const tool = GT.tools.byId[d.type];
        const note = d.hidden ? 'masqué' : (shown.indexOf(d) === -1 ? 'masqué pour cette unité' : '');
        const name = el('div', 'dl-name');
        name.append(el('b', '', tool.label + (d.text ? ' · ' + d.text : '')), el('small', '', note));
        li.append(name,
          icoBtn(d.hidden ? 'Afficher' : 'Masquer', GT.tools.icon(d.hidden ? 'eye' : 'eyeoff'), function () {
            GT.drawings.patch(sym, d.uid, { hidden: !d.hidden });
          }),
          icoBtn(d.locked ? 'Déverrouiller' : 'Verrouiller', d.locked ? '🔒' : '🔓', function () {
            GT.drawings.patch(sym, d.uid, { locked: !d.locked });
          }),
          icoBtn('Supprimer', GT.tools.icon('trash'), function () { GT.drawings.remove(sym, d.uid); })
        );
        list.append(li);
      });
    }

    render();
    live = { sym: sym, list: list, render: render };
    if (!subscribed) {
      subscribed = true;
      GT.drawings.onChange(function (changed) {
        if (live && live.sym === changed && live.list.isConnected) live.render();   // feuille fermee : rien
      });
    }
  }

  return { open: open };
})();
