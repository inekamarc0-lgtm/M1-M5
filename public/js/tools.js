'use strict';
// Catalogue des outils de dessin : nom, icone, geste de creation, style par defaut.
// kind : 'n1' = un appui ; 'n2' = deux points ; 'poly' = ligne brisee (n points).
GT.tools = (function () {
  const LIST = [
    { id: 'cursor', label: 'Curseur', kind: 'none' },
    { id: 'trend', label: 'Ligne de tendance', kind: 'n2' },
    { id: 'ray', label: 'Demi-droite', kind: 'n2' },
    { id: 'extended', label: 'Droite prolongée', kind: 'n2' },
    { id: 'hline', label: 'Ligne horizontale', kind: 'n1' },
    { id: 'vline', label: 'Ligne verticale', kind: 'n1' },
    { id: 'rect', label: 'Rectangle', kind: 'n2' },
    { id: 'fib', label: 'Retracement de Fibonacci', kind: 'n2' },
    { id: 'measure', label: 'Règle de mesure', kind: 'n2' },
    { id: 'long', label: 'Position longue', kind: 'n2' },
    { id: 'short', label: 'Position courte', kind: 'n2' },
    { id: 'arrow', label: 'Flèche', kind: 'n2' },
    { id: 'poly', label: 'Ligne brisée', kind: 'poly' },
    { id: 'text', label: 'Texte', kind: 'n1' }
  ];
  const byId = {};
  LIST.forEach(function (t) { byId[t.id] = t; });

  // Icones 24x24 (trait). Les actions du panneau d'outils y figurent aussi.
  const ICONS = {
    cursor: '<path d="M5 3l12 8-5 1.5L9.5 18z"/>',
    trend: '<path d="M4 18L20 6"/><circle cx="4" cy="18" r="2"/><circle cx="20" cy="6" r="2"/>',
    ray: '<path d="M4 18L22 7"/><circle cx="4" cy="18" r="2"/>',
    extended: '<path d="M2 21L22 3"/><circle cx="9" cy="15" r="2"/><circle cx="15" cy="9.500" r="2"/>',
    hline: '<path d="M2 12h20"/><circle cx="12" cy="12" r="2"/>',
    vline: '<path d="M12 2v20"/><circle cx="12" cy="12" r="2"/>',
    rect: '<rect x="4" y="6" width="16" height="12"/>',
    fib: '<path d="M3 5h18M3 10h18M3 15h18M3 20h18"/>',
    measure: '<path d="M4 20L20 4M4 20h7M20 4v7"/>',
    long: '<rect x="4" y="4" width="16" height="9" opacity="0.5"/><rect x="4" y="13" width="16" height="7"/>',
    short: '<rect x="4" y="4" width="16" height="7"/><rect x="4" y="11" width="16" height="9" opacity="0.5"/>',
    arrow: '<path d="M4 20L19 5M19 5h-8M19 5v8"/>',
    poly: '<path d="M3 18l6-10 6 8 6-12"/>',
    text: '<path d="M5 6h14M12 6v13"/>',
    magnet: '<path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4z"/>',
    undo: '<path d="M9 6L4 11l5 5M4 11h10a5 5 0 0 1 0 10h-3"/>',
    redo: '<path d="M15 6l5 5-5 5M20 11H10a5 5 0 0 0 0 10h3"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM3 3l18 18"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    list: '<path d="M4 6h16M4 12h16M4 18h16"/>'
  };

  function icon(id) {
    return '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" ' +
      'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[id] || '') + '</svg>';
  }

  const COLORS = { fib: '#ff9800', rect: '#9c27b0', text: '#ffeb3b', arrow: '#ef5350', poly: '#26a69a', hline: '#ff9800' };

  // Style par defaut : celui que l'utilisateur a choisi pour cet outil, sinon le standard.
  function defaultStyle(type) {
    const base = { color: COLORS[type] || '#2962ff', w: 2, dash: 0, op: 1 };
    const saved = GT.storage.get('toolstyles', {});
    return Object.assign(base, saved && saved[type] ? saved[type] : {});
  }

  function saveStyle(type, style) {
    const saved = GT.storage.get('toolstyles', {});
    const all = saved && typeof saved === 'object' ? saved : {};
    all[type] = { color: style.color, w: style.w, dash: style.dash, op: style.op };
    GT.storage.set('toolstyles', all);
  }

  // Points saisis (depart, arrivee) -> points du dessin.
  // Position longue/courte : objectif et stop, a distance egale (rapport 1), de part et d'autre.
  function build(type, pts) {
    const c = pts.map(function (q) { return { t: q.t, p: q.p }; });
    if (type !== 'long' && type !== 'short') return c;
    const a = c[0], b = c[c.length - 1];
    let dist = Math.abs(b.p - a.p);
    if (!(dist > 0)) dist = Math.abs(a.p) * 0.005 || 1;
    const sign = type === 'long' ? 1 : -1;
    return [a, { t: b.t, p: a.p + sign * dist }, { t: b.t, p: a.p - sign * dist }];
  }

  function uid() {
    return 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function create(type, pts) {
    const d = {
      uid: uid(), type: type, pts: pts, style: defaultStyle(type),
      locked: false, hidden: false, vis: ['min', 'hr', 'day']
    };
    if (type === 'text') d.text = '';
    return d;
  }

  return { LIST: LIST, byId: byId, icon: icon, defaultStyle: defaultStyle, saveStyle: saveStyle, build: build, create: create };
})();
