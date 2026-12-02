'use strict';
// UNE seule minuterie pour toute l'application (jamais une par panneau).
// Les mises a jour sont suspendues quand l'onglet est cache.
GT.live = (function () {
  let timer = null;
  let getPanels = function () { return []; };

  function tick() {
    if (document.hidden) return;
    getPanels().forEach(function (p) { p.refreshLive(); });
  }

  function start(getter, everyMs) {
    stop();
    getPanels = getter;
    timer = setInterval(tick, everyMs || 5000);
  }

  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && timer) tick();   // rattrapage immediat au retour
  });

  return { start: start, stop: stop };
})();
