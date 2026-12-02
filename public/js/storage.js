'use strict';
// SEULE couche qui touche localStorage. Toutes les cles sont prefixees "gt.".
// Lecture protegee : valeur par defaut si absente ou corrompue.
GT.storage = (function () {
  const PREFIX = 'gt.';

  const DEFAULT_SETTINGS = {
    sc: 'auto', dec: null, abbr: false, trim: false, fs: 11,
    ct: 'bougies', vol: false, grid: true, last: true, leg: true,
    up: '#26a69a', dn: '#ef5350', mag: true
  };

  function get(key, def) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      if (raw === null) return def;
      return JSON.parse(raw);
    } catch (e) {
      return def;
    }
  }

  function set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  function settings() {
    const s = get('settings', {});
    return Object.assign({}, DEFAULT_SETTINGS, s && typeof s === 'object' ? s : {});
  }

  return {
    get: get,
    set: set,
    settings: settings,
    saveSettings: function (s) { return set('settings', s); }
  };
})();
