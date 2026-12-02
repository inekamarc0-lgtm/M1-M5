'use strict';
// Reglages du graphique : type, echelle, options d'affichage, taille de police.
// apply() est le SEUL point par lequel un reglage change (memorise + redessine).
GT.settings = (function () {
  function typeLabel() {
    const r = GT.renderers[GT.state.settings.ct] || GT.renderers.bougies;
    return r.label;
  }

  function apply(changes) {
    const s = GT.state.settings;
    Object.assign(s, changes);
    if ('fs' in changes) s.fs = GT.util.clamp(Math.round(Number(s.fs)) || 11, 5, 16);
    GT.storage.saveSettings(s);
    if ('sc' in changes) {
      GT.state.panels.forEach(function (p) { p.vman = null; });   // l'ancienne echelle n'a plus de sens
    }
    GT.state.panels.forEach(function (p) { GT.render.schedule(p); });
    if ('ct' in changes && GT.topbar) GT.topbar.setType(typeLabel());
  }

  function openType() {
    const items = Object.keys(GT.renderers).map(function (k) {
      return { v: k, l: GT.renderers[k].label };
    });
    GT.sheets.openList('Type de graphique', items, GT.state.settings.ct, function (v) { apply({ ct: v }); });
  }

  function segRow(body, label, key, options) {
    const el = GT.util.el;
    const row = el('div', 'row');
    const seg = el('div', 'seg');
    const btns = options.map(function (o) {
      const b = el('button', GT.state.settings[key] === o.v ? 'on' : '', o.l);
      b.type = 'button';
      b.addEventListener('click', function () {
        apply({ [key]: o.v });
        btns.forEach(function (x, i) { x.classList.toggle('on', options[i].v === o.v); });
      });
      seg.append(b);
      return b;
    });
    row.append(el('span', '', label), seg);
    body.append(row);
  }

  function switchRow(body, label, key) {
    const el = GT.util.el;
    const row = el('label', 'row');
    const input = el('input', 'sw');
    input.type = 'checkbox';
    input.checked = !!GT.state.settings[key];
    input.addEventListener('change', function () { apply({ [key]: input.checked }); });
    row.append(el('span', '', label), input);
    body.append(row);
  }

  function sliderRow(body, label, key, min, max) {
    const el = GT.util.el;
    const row = el('div', 'row');
    const input = el('input', 'range');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = '1';
    input.value = String(GT.state.settings[key]);
    const val = el('span', 'range-val', input.value + ' px');
    input.addEventListener('input', function () {
      apply({ [key]: Number(input.value) });
      val.textContent = GT.state.settings[key] + ' px';
    });
    row.append(el('span', '', label), input, val);
    body.append(row);
  }

  function openSettings() {
    const s = GT.sheets.open('Réglages du graphique');
    segRow(s.body, 'Échelle des prix', 'sc', [{ v: 'auto', l: 'Auto' }, { v: 'log', l: 'Log' }, { v: 'pct', l: '%' }]);
    switchRow(s.body, 'Volumes', 'vol');
    switchRow(s.body, 'Grille', 'grid');
    switchRow(s.body, 'Dernier prix', 'last');
    switchRow(s.body, 'Légende O / H / L / C', 'leg');
    switchRow(s.body, 'Abréviations (K / M / B)', 'abbr');
    switchRow(s.body, 'Zéros inutiles en moins', 'trim');
    sliderRow(s.body, 'Taille des axes', 'fs', 5, 16);
  }

  return { apply: apply, typeLabel: typeLabel, openType: openType, openSettings: openSettings };
})();
