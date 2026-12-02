'use strict';
// Reglages lus dans les variables d'environnement (jamais de secret ici).

function toInt(v, def) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n > 0 ? n : def;
}

function loadConfig(env) {
  const e = env || {};
  const bases = String(e.YAHOO_BASE_URLS || '')
    .split(',')
    .map(function (s) { return s.trim(); })
    .filter(Boolean);
  return {
    port: toInt(e.PORT, 3000),
    rateLimit: toInt(e.RATE_LIMIT, 300),
    providers: String(e.DATA_PROVIDERS || 'yahoo')
      .split(',')
      .map(function (s) { return s.trim().toLowerCase(); })
      .filter(Boolean),
    // Pause (secondes) apres un refus du fournisseur ; elle double a chaque echec. 0 = desactive.
    cooldownS: e.COOLDOWN_S === undefined ? 30 : Math.max(0, parseInt(e.COOLDOWN_S, 10) || 0),
    yahooBases: bases, // vide = adresses officielles de Yahoo
    // Version du deploiement (Render la fournit) ; sinon, date de demarrage.
    version: String(e.RENDER_GIT_COMMIT || e.APP_VERSION || 'start-' + Date.now())
  };
}

module.exports = { loadConfig: loadConfig };
