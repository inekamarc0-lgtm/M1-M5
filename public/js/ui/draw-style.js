'use strict';
// Feuille de style d'un dessin (couleur, epaisseur, trait, opacite, visibilite) et saisie du texte.
GT.drawStyle = (function () {
  const el = GT.util.el;
  const COLORS = ['#2962ff', '#26a69a', '#ef5350', '#ff9800', '#ffeb3b', '#9c27b0', '#e91e63', '#00bcd4', '#d1d4dc', '#787b86'];
  const GROUPS = [{ v: 'min', l: 'Minutes (1–30 min)' }, { v: 'hr', l: 'Heures (1 h, 4 h)' }, { v: 'day', l: 'Jours / semaines' }];

  // Un curseur = un seul instantane d'annulation, sauvegarde a la fin du geste.
  function liveRange(input, p, uid, apply) {
    let began = false;
    input.addEventListener('input', function () {
      if (!began) { GT.drawings.begin(p.sym); began = true; }
      GT.drawings.patch(p.sym, uid, apply(Number(input.value)), { silent: true });
    });
    input.addEventListener('change', function () {
      if (began) GT.drawings.end(p.sym);
      began = false;
      remember(p, uid);
    });
  }

  function remember(p, uid) {
    const d = GT.drawings.get(p.sym, uid);
    if (d) GT.tools.saveStyle(d.type, d.style);
  }

  function row(body, label, node) {
    const r = el('div', 'row');
    r.append(el('span', '', label), node);
    body.append(r);
  }

  function open(p, d0) {
    const uid = d0.uid;
    const cur = function () { return GT.drawings.get(p.sym, uid); };
    const s = GT.sheets.open(GT.tools.byId[d0.type].label);
    const b = s.body;
    const d = cur();
    if (!d) return;

    if (d.type === 'text') {
      const t = el('input', 'sheet-input');
      t.type = 'text';
      t.value = d.text || '';
      t.maxLength = 120;
      t.addEventListener('change', function () { GT.drawings.patch(p.sym, uid, { text: t.value }); });
      row(b, 'Texte', t);
    }

    const sw = el('div', 'swatches');
    COLORS.forEach(function (c) {
      const x = el('button', 'swatch' + (c === d.style.color ? ' on' : ''));
      x.type = 'button';
      x.style.background = c;
      x.setAttribute('aria-label', c);
      x.addEventListener('click', function () {
        GT.drawings.patch(p.sym, uid, { style: { color: c } });
        remember(p, uid);
        Array.prototype.forEach.call(sw.children, function (n) { n.classList.toggle('on', n === x); });
      });
      sw.append(x);
    });
    b.append(sw);

    const isText = d.type === 'text';
    const w = el('input', 'range');
    w.type = 'range';
    w.min = isText ? '10' : '1';
    w.max = isText ? '40' : '8';
    w.step = '1';
    w.value = String(d.style.w);
    liveRange(w, p, uid, function (v) { return { style: { w: v } }; });
    row(b, isText ? 'Taille du texte' : 'Épaisseur', w);

    if (!isText) {
      const seg = el('div', 'seg');
      [{ v: 0, l: 'Plein' }, { v: 1, l: 'Tirets' }].forEach(function (o) {
        const x = el('button', d.style.dash === o.v ? 'on' : '', o.l);
        x.type = 'button';
        x.addEventListener('click', function () {
          GT.drawings.patch(p.sym, uid, { style: { dash: o.v } });
          remember(p, uid);
          Array.prototype.forEach.call(seg.children, function (n) { n.classList.toggle('on', n === x); });
        });
        seg.append(x);
      });
      row(b, 'Trait', seg);
    }

    const op = el('input', 'range');
    op.type = 'range';
    op.min = '10';
    op.max = '100';
    op.step = '5';
    op.value = String(Math.round(d.style.op * 100));
    liveRange(op, p, uid, function (v) { return { style: { op: v / 100 } }; });
    row(b, 'Opacité', op);

    b.append(el('div', 'sheet-status', 'Afficher ce dessin sur :'));
    GROUPS.forEach(function (g) {
      const r = el('label', 'row');
      const c = el('input', 'sw');
      c.type = 'checkbox';
      c.checked = d.vis.indexOf(g.v) !== -1;
      c.addEventListener('change', function () {
        const now = cur();
        if (!now) return;
        const vis = now.vis.filter(function (v) { return v !== g.v; });
        if (c.checked) vis.push(g.v);
        GT.drawings.patch(p.sym, uid, { vis: vis });
      });
      r.append(el('span', '', g.l), c);
      b.append(r);
    });

    const del = el('button', 'btn danger full', 'Supprimer ce dessin');
    del.type = 'button';
    del.addEventListener('click', function () {
      GT.sheets.close();
      GT.drawings.remove(p.sym, uid);
    });
    b.append(del);
  }

  // Saisie du texte d'un dessin "texte" juste apres sa creation. Fermer sans valider l'annule.
  function promptText(p, d, onCancel) {
    let done = false;
    const s = GT.sheets.open('Texte', function () { if (!done) onCancel(); });
    const t = el('input', 'sheet-input full');
    t.type = 'text';
    t.placeholder = 'Votre texte';
    t.maxLength = 120;
    const ok = el('button', 'btn primary full', 'Ajouter');
    ok.type = 'button';
    function validate() {
      const v = t.value.trim();
      if (!v) return;
      done = true;
      GT.drawings.patch(p.sym, d.uid, { text: v });
      GT.sheets.close();
    }
    ok.addEventListener('click', validate);
    t.addEventListener('keydown', function (e) { if (e.key === 'Enter') validate(); });
    s.body.append(t, ok);
    t.focus();
  }

  return { open: open, promptText: promptText };
})();
