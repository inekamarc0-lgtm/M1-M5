'use strict';
// Formatage des nombres et des dates (affichage seulement).
GT.format = (function () {
  const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const UNITS = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
  const ABBR_MIN = 10000;   // les prix sous 10 000 ne sont jamais abreges
  const INTRADAY = { '1m': 1, '5m': 1, '15m': 1, '30m': 1, '1h': 1, '4h': 1 };

  function pad2(n) { return n < 10 ? '0' + n : String(n); }

  // Retire les zeros inutiles : 100.00 -> 100 ; 1.10000 -> 1.1
  function trim(s) {
    const t = s.indexOf('.') < 0 ? s : s.replace(/\.?0+$/, '');
    return t === '-0' || t === '' ? '0' : t;
  }

  // Texte "complet" : sert a mesurer la largeur de l'axe des prix.
  function full(v, dec) { return v.toFixed(dec); }

  // Prix affiche. st.abbr : K/M/B ; st.trim : zeros inutiles en moins.
  function price(v, dec, st) {
    if (!Number.isFinite(v)) return '';
    const s = st || {};
    if (s.abbr && Math.abs(v) >= ABBR_MIN) {   // 3 decimales : les graduations restent distinctes
      const a = Math.abs(v);
      for (let i = 0; i < UNITS.length; i++) {
        if (a >= UNITS[i][0]) {
          const t = (v / UNITS[i][0]).toFixed(3);
          return (s.trim ? trim(t) : t) + UNITS[i][1];
        }
      }
    }
    const t = v.toFixed(dec);
    return s.trim ? trim(t) : t;
  }

  function pct(v) {
    if (!Number.isFinite(v)) return '';
    return (v > 0 ? '+' : '') + v.toFixed(2) + '%';
  }

  function volume(v) {
    if (!Number.isFinite(v)) return '';
    const a = Math.abs(v);
    for (let i = 0; i < UNITS.length; i++) {
      if (a >= UNITS[i][0]) return trim((v / UNITS[i][0]).toFixed(2)) + UNITS[i][1];
    }
    return String(Math.round(v));
  }

  // Date complete (etiquette du viseur), fuseau de l'appareil.
  function date(tf, t) {
    const d = new Date(t * 1000);
    const day = d.getDate() + ' ' + MONTHS[d.getMonth()];
    if (INTRADAY[tf]) return day + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    return day + ' ' + d.getFullYear();
  }

  // Duree en secondes -> "2 j 4 h", "3 h 20 min", "45 min"
  function duration(sec) {
    const s = Math.abs(sec);
    const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
    if (d) return d + ' j' + (h ? ' ' + h + ' h' : '');
    if (h) return h + ' h' + (m ? ' ' + m + ' min' : '');
    return m + ' min';
  }

  return { duration: duration, MONTHS: MONTHS, INTRADAY: INTRADAY, pad2: pad2, trim: trim, full: full, price: price, pct: pct, volume: volume, date: date };
})();
