'use strict';
// Magasin des dessins, PAR ACTIF (cle gt.drawings.<symbole>), points ancres sur le
// temps. Annuler/retablir par instantanes. onChange() previent tous les panneaux :
// c'est ce qui synchronisera plusieurs panneaux du meme actif (jalon M9).
GT.drawings = (function () {
  const cache = {};
  const listeners = [];
  const GROUPS = { '1m': 'min', '5m': 'min', '15m': 'min', '30m': 'min', '1h': 'hr', '4h': 'hr', '1d': 'day', '1w': 'day' };
  const MAX_UNDO = 60;

  function valid(d) {
    return d && typeof d === 'object' && typeof d.uid === 'string' && GT.tools.byId[d.type] &&
      Array.isArray(d.pts) && d.pts.length >= 1 &&
      d.pts.every(function (q) { return q && Number.isFinite(q.t) && Number.isFinite(q.p); });
  }

  function load(sym) {
    const v = GT.storage.get('drawings.' + sym, []);
    return (Array.isArray(v) ? v : []).filter(valid).map(function (d) {
      d.style = Object.assign({ color: '#2962ff', w: 2, dash: 0, op: 1 }, d.style || {});
      if (!Array.isArray(d.vis)) d.vis = ['min', 'hr', 'day'];
      return d;
    });
  }

  function entry(sym) {
    if (!cache[sym]) cache[sym] = { list: load(sym), undo: [], redo: [] };
    return cache[sym];
  }

  function save(sym) { GT.storage.set('drawings.' + sym, entry(sym).list); }
  function emit(sym) { listeners.forEach(function (f) { f(sym); }); }

  // Instantane AVANT une modification (et vide la pile "retablir").
  function begin(sym) {
    const e = entry(sym);
    e.undo.push(JSON.stringify(e.list));
    if (e.undo.length > MAX_UNDO) e.undo.shift();
    e.redo = [];
  }

  function get(sym, uid) {
    return entry(sym).list.find(function (d) { return d.uid === uid; }) || null;
  }

  function add(sym, d) {
    begin(sym);
    entry(sym).list.push(d);
    save(sym);
    emit(sym);
  }

  // changes : champs a modifier (style fusionne). opts.silent : pas d'instantane,
  // pas de sauvegarde (pendant un glisser ; terminer par end()).
  function patch(sym, uid, changes, opts) {
    const d = get(sym, uid);
    if (!d) return;
    const silent = !!(opts && opts.silent);
    if (!silent) begin(sym);
    Object.keys(changes).forEach(function (k) {
      d[k] = k === 'style' ? Object.assign({}, d.style, changes.style) : changes[k];
    });
    if (!silent) save(sym);
    emit(sym);
  }

  function end(sym) { save(sym); emit(sym); }

  function remove(sym, uid) {
    begin(sym);
    const e = entry(sym);
    e.list = e.list.filter(function (d) { return d.uid !== uid; });
    save(sym);
    emit(sym);
  }

  function clear(sym) {
    begin(sym);
    entry(sym).list = [];
    save(sym);
    emit(sym);
  }

  function restore(sym, from, to) {
    const e = entry(sym);
    if (!e[from].length) return;
    e[to].push(JSON.stringify(e.list));
    e.list = JSON.parse(e[from].pop());
    save(sym);
    emit(sym);
  }

  function hideAll(sym) { return !!(GT.storage.get('drawhide', {}) || {})[sym]; }

  function setHideAll(sym, on) {
    const all = GT.storage.get('drawhide', {}) || {};
    all[sym] = !!on;
    GT.storage.set('drawhide', all);
    emit(sym);
  }

  function group(tf) { return GROUPS[tf] || 'day'; }

  // Dessins a afficher pour cet actif et cette unite (ni masques, ni "tout masquer").
  function visibleList(sym, tf) {
    if (!sym || hideAll(sym)) return [];
    const g = group(tf);
    return entry(sym).list.filter(function (d) { return !d.hidden && d.vis.indexOf(g) !== -1; });
  }

  return {
    list: function (sym) { return entry(sym).list; },
    get: get, add: add, patch: patch, begin: begin, end: end, remove: remove, clear: clear,
    undo: function (sym) { restore(sym, 'undo', 'redo'); },
    redo: function (sym) { restore(sym, 'redo', 'undo'); },
    canUndo: function (sym) { return entry(sym).undo.length > 0; },
    canRedo: function (sym) { return entry(sym).redo.length > 0; },
    hideAll: hideAll, setHideAll: setHideAll, group: group, visibleList: visibleList,
    onChange: function (f) { listeners.push(f); }
  };
})();
