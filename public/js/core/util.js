'use strict';
// Objet global unique de l'application : GT. Charge en premier.
window.GT = window.GT || {};

GT.renderers = {};          // registre des types de graphique (chart/renderers/*)
GT.state = { settings: null, panels: [], active: 0, tool: 'cursor' };
GT.activePanel = function () { return GT.state.panels[GT.state.active]; };

// Unites de temps : meme identifiants que le serveur (/api/chart?tf=).
GT.TFS = [
  { id: '1m', label: '1 min' },
  { id: '5m', label: '5 min' },
  { id: '15m', label: '15 min' },
  { id: '30m', label: '30 min' },
  { id: '1h', label: '1 h' },
  { id: '4h', label: '4 h' },
  { id: '1d', label: '1 j' },
  { id: '1w', label: '1 sem' }
];

GT.util = {
  clamp: function (v, a, b) { return v < a ? a : (v > b ? b : v); },

  el: function (tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  },

  validSymbol: function (s) {
    return typeof s === 'string' && /^[A-Za-z0-9^=.\-_]{1,24}$/.test(s);
  },

  // Saisie rapide : "eur/usd" -> "EURUSD=X" ; sinon majuscules.
  normSymbol: function (q) {
    const s = String(q || '').trim();
    const m = s.match(/^([A-Za-z]{3})\s*\/\s*([A-Za-z]{3})$/);
    if (m) return (m[1] + m[2]).toUpperCase() + '=X';
    return s.toUpperCase();
  },

  debounce: function (fn, ms) {
    let t = null;
    return function () {
      const args = arguments;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(null, args); }, ms);
    };
  }
};
