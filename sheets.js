'use strict';
// Feuilles modales (bottom sheets). M2 : recherche d'actif.
GT.sheets = (function () {
  function root() { return document.getElementById('sheet-root'); }

  let onClose = null;     // appele a la fermeture de la feuille generique (si fournie)

  function close() {
    const f = onClose;
    onClose = null;
    root().textContent = '';
    if (f) f();
  }

  // onPick(symbole) est appele quand l'utilisateur choisit un actif.
  function openSearch(onPick) {
    const el = GT.util.el;
    const r = root();
    r.textContent = '';
    const back = el('div', 'sheet-back');
    const sheet = el('div', 'sheet');
    const head = el('div', 'sheet-head');
    const input = el('input', 'sheet-input');
    input.type = 'text';
    input.placeholder = 'Actif ou symbole (ex. EUR/USD, AAPL, or)';
    input.autocapitalize = 'none';
    input.autocomplete = 'off';
    input.spellcheck = false;
    const x = el('button', 'sheet-close', '✕');
    x.type = 'button';
    const status = el('div', 'sheet-status', 'Tapez un nom ou un symbole. Entrée = ouvrir tel quel.');
    const list = el('ul', 'sheet-list');
    head.append(input, x);
    sheet.append(head, status, list);
    back.append(sheet);
    r.append(back);
    input.focus();

    function pick(sym) {
      close();
      onPick(sym);
    }

    let token = 0;
    const run = GT.util.debounce(async function () {
      const q = input.value.trim();
      const tok = ++token;
      list.textContent = '';
      if (!q) { status.textContent = 'Tapez un nom ou un symbole.'; return; }
      status.textContent = 'Recherche…';
      try {
        const res = await GT.api.search(q);
        if (tok !== token) return;
        status.textContent = res.results.length ? '' : 'Aucun résultat';
        res.results.forEach(function (it) {
          const li = el('li');
          li.append(el('b', '', it.symbol), el('small', '', it.name + (it.exch ? ' · ' + it.exch : '') + (it.type ? ' · ' + it.type : '')));
          li.addEventListener('click', function () { pick(it.symbol); });
          list.append(li);
        });
      } catch (e) {
        if (tok === token) status.textContent = e.message;
      }
    }, 350);

    input.addEventListener('input', run);
    input.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      const sym = GT.util.normSymbol(input.value);
      if (GT.util.validSymbol(sym)) pick(sym);
    });
    x.addEventListener('click', close);
    back.addEventListener('click', function (e) { if (e.target === back) close(); });
  }

  // Feuille generique : titre + corps defilant. Retourne { body, close }.
  function open(title, closeCb) {
    const el = GT.util.el;
    close();
    const r = root();
    onClose = closeCb || null;
    const back = el('div', 'sheet-back');
    const sheet = el('div', 'sheet');
    const head = el('div', 'sheet-head');
    const x = el('button', 'sheet-close', '✕');
    x.type = 'button';
    head.append(el('b', 'sheet-title', title), x);
    const body = el('div', 'sheet-body');
    sheet.append(head, body);
    back.append(sheet);
    r.append(back);
    x.addEventListener('click', close);
    back.addEventListener('click', function (e) { if (e.target === back) close(); });
    return { body: body, close: close };
  }

  // Liste de choix : items [{ v, l }], l'element courant est marque.
  function openList(title, items, current, onPick) {
    const s = open(title);
    const list = GT.util.el('ul', 'sheet-list');
    items.forEach(function (it) {
      const li = GT.util.el('li', it.v === current ? 'cur' : '');
      li.append(GT.util.el('b', '', it.l));
      li.addEventListener('click', function () { close(); onPick(it.v); });
      list.append(li);
    });
    s.body.append(list);
  }

  // Confirmation : message + Annuler / bouton d'action (rouge).
  function confirm(msg, okLabel, onOk) {
    const el = GT.util.el;
    const s = open('Confirmation');
    s.body.append(el('p', 'confirm-msg', msg));
    const row = el('div', 'confirm-row');
    const no = el('button', 'btn', 'Annuler');
    const ok = el('button', 'btn danger', okLabel);
    no.type = ok.type = 'button';
    no.addEventListener('click', close);
    ok.addEventListener('click', function () { close(); onOk(); });
    row.append(no, ok);
    s.body.append(row);
  }

  return { openSearch: openSearch, open: open, openList: openList, confirm: confirm, close: close };
})();
