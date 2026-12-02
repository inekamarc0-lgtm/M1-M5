'use strict';
// Racine de composition : cree les adaptateurs et les cas d'usage, les branche,
// puis demarre le serveur. Aucune dependance npm, aucun secret.

const http = require('http');
const path = require('path');

const ports = require('./server/domain/ports');
const { loadConfig } = require('./server/config/config');
const { createMemoryCache } = require('./server/adapters/out/cache/memory-cache');
const { createBreaker } = require('./server/adapters/out/market/breaker');
const { createYahoo } = require('./server/adapters/out/market/yahoo');
const { createGetChart } = require('./server/application/get-chart');
const { createGetQuotes } = require('./server/application/get-quotes');
const { createSearchSymbols } = require('./server/application/search-symbols');
const { createApiHandler } = require('./server/adapters/in/http/routes-api');
const { createRateLimiter } = require('./server/adapters/in/http/ratelimit');
const { createStatic } = require('./server/adapters/in/http/static');
const { createServiceWorkerHandler } = require('./server/adapters/in/http/pwa');
const respond = require('./server/adapters/in/http/respond');

// Construit le serveur HTTP (sans l'ecouter) : utilisable par les tests.
function buildServer(env) {
  const config = loadConfig(env);
  const cache = createMemoryCache();

  // M1 : un seul fournisseur. Le registre multi-fournisseurs arrive au jalon M7.
  const market = ports.assertMarketPort(
    createYahoo({
      cache: cache, bases: config.yahooBases,
      breaker: createBreaker({ baseMs: config.cooldownS * 1000 })
    })
  );

  const api = createApiHandler({
    limiter: createRateLimiter(config.rateLimit),
    sources: [market.id],
    getChart: createGetChart({ market: market }),
    getQuotes: createGetQuotes({ market: market }),
    searchSymbols: createSearchSymbols({ market: market })
  });
  const publicDir = path.join(__dirname, 'public');
  const serveStatic = createStatic(publicDir);
  const serveWorker = createServiceWorkerHandler(publicDir, config.version);

  const server = http.createServer(function (req, res) {
    let url;
    try {
      url = new URL(req.url, 'http://localhost');
    } catch (e) {
      return respond.sendJson(res, 400, { error: 'Adresse invalide' });
    }
    if (url.pathname.startsWith('/api/')) {
      api(req, res, url).catch(function () {
        respond.sendJson(res, 500, { error: 'Erreur interne du serveur' });
      });
    } else if (url.pathname === '/service-worker.js') {
      serveWorker(req, res);
    } else {
      serveStatic(req, res, url);
    }
  });
  return { server: server, config: config };
}

if (require.main === module) {
  const app = buildServer(process.env);
  app.server.listen(app.config.port, function () {
    console.log('Serveur démarré sur le port ' + app.config.port);
  });
}

module.exports = { buildServer: buildServer };
