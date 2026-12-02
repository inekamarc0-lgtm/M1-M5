'use strict';
// Enregistre le service worker. Quand une NOUVELLE version prend la main,
// la page se recharge toute seule (jamais a la toute premiere installation).
GT.pwa = (function () {
  const CHECK_EVERY = 30 * 60 * 1000;   // verification de mise a jour : 30 min

  function init() {
    if (!('serviceWorker' in navigator)) return;
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;

    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController || reloaded) return;   // 1re installation : pas de rechargement
      reloaded = true;
      location.reload();
    });

    navigator.serviceWorker.register('/service-worker.js', { updateViaCache: 'none' })
      .then(function (reg) {
        reg.update().catch(function () { /* hors ligne : on reessaie plus tard */ });
        setInterval(function () {
          reg.update().catch(function () { /* idem */ });
        }, CHECK_EVERY);
      })
      .catch(function () { /* l'appli fonctionne sans service worker */ });
  }

  return { init: init };
})();
