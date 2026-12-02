'use strict';
// Charge EN PREMIER. Si un script manque (404) ou plante, affiche un bandeau rouge qui
// dit lequel, au lieu d'une page blanche muette.
(function () {
  function banner(text) {
    let b = document.getElementById('boot-error');
    if (!b) {
      b = document.createElement('div');
      b.id = 'boot-error';
      b.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99;padding:10px 12px;' +
        'background:#b71c1c;color:#fff;font:13px/1.4 sans-serif;word-break:break-all;white-space:pre-wrap';
      document.body.appendChild(b);
    }
    b.textContent = (b.textContent ? b.textContent + '\n' : '') + text;
  }
  // Echec de chargement d'un fichier (script ou feuille de style).
  window.addEventListener('error', function (e) {
    const t = e.target;
    if (t && (t.src || t.href) && t !== window) {
      banner('Fichier introuvable : ' + String(t.src || t.href).replace(location.origin, ''));
    } else if (e && e.message) {
      banner('Erreur : ' + e.message + (e.filename ? ' (' + String(e.filename).replace(location.origin, '') + ':' + e.lineno + ')' : ''));
    }
  }, true);
  window.addEventListener('unhandledrejection', function (e) {
    banner('Erreur : ' + (e.reason && e.reason.message ? e.reason.message : String(e.reason)));
  });
})();
