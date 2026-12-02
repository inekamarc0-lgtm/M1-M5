'use strict';
// Routes /api/* : traduit HTTP <-> cas d'usage. Aucune logique metier ici.

const respond = require('./respond');
const ratelimit = require('./ratelimit');
const ports = require('../../../domain/ports');

function createApiHandler(deps) {
  const limiter = deps.limiter;
  const sources = deps.sources || [];

  const routes = {
    '/api/health': async function () {
      return { ok: true, source: sources };
    },
    '/api/chart': function (q) {
      return deps.getChart({
        symbol: q.get('symbol'),
        tf: q.get('tf'),
        live: q.get('live') === '1'
      });
    },
    '/api/quotes': function (q) {
      const list = String(q.get('symbols') || '')
        .split(',')
        .map(function (s) { return s.trim(); })
        .filter(Boolean);
      return deps.getQuotes({ symbols: list });
    },
    '/api/search': function (q) {
      return deps.searchSymbols({ q: q.get('q') });
    }
  };

  // Retourne une promesse ; le serveur l'appelle pour toute URL /api/*.
  return async function handle(req, res, url) {
    if (req.method !== 'GET') {
      return respond.sendJson(res, 405, { error: 'Méthode non autorisée' });
    }
    if (!limiter.allow(ratelimit.clientIp(req))) {
      return respond.sendJson(res, 429, { error: 'Trop de requêtes' });
    }
    const route = routes[url.pathname];
    if (!route) return respond.sendJson(res, 404, { error: 'Route inconnue' });
    try {
      const body = await route(url.searchParams);
      respond.sendJson(res, 200, body);
    } catch (e) {
      if (e instanceof ports.HttpErr) {
        const body = { error: e.message };
        if (e.retryAfter > 0) body.retryAfter = e.retryAfter;
        respond.sendJson(res, e.code, body, e.retryAfter);
      } else {
        console.error('Erreur interne sur ' + url.pathname + ' : ' + (e && e.name));
        respond.sendJson(res, 500, { error: 'Erreur interne du serveur' });
      }
    }
  };
}

module.exports = { createApiHandler: createApiHandler };
