'use strict';
// Cas d'usage : recherche d'actifs par nom ou symbole.

const ports = require('../domain/ports');

function createSearchSymbols(deps) {
  const market = deps.market;
  return async function searchSymbols(input) {
    const q = String((input && input.q) || '').trim();
    if (!q) throw new ports.HttpErr(400, 'Recherche vide');
    if (q.length > ports.MAX_QUERY) {
      throw new ports.HttpErr(400, 'Recherche trop longue (maximum ' + ports.MAX_QUERY + ' caractères)');
    }
    return market.search(q);
  };
}

module.exports = { createSearchSymbols: createSearchSymbols };
