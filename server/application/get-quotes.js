'use strict';
// Cas d'usage : cotations de plusieurs symboles (echecs partiels tolérés).

const ports = require('../domain/ports');

const CHUNK = 8; // requetes simultanees maximum vers le fournisseur

function createGetQuotes(deps) {
  const market = deps.market;
  return async function getQuotes(input) {
    const raw = (input && input.symbols) || [];
    const symbols = raw.filter(function (s, i) { return raw.indexOf(s) === i; });
    if (symbols.length === 0) throw new ports.HttpErr(400, 'Aucun symbole demandé');
    if (symbols.length > ports.MAX_QUOTES) {
      throw new ports.HttpErr(400, 'Trop de symboles (maximum ' + ports.MAX_QUOTES + ')');
    }
    const quotes = [];
    const errors = [];
    for (let i = 0; i < symbols.length; i += CHUNK) {
      const part = symbols.slice(i, i + CHUNK);
      const done = await Promise.allSettled(part.map(function (sym) {
        if (!ports.isValidSymbol(sym)) {
          return Promise.reject(new ports.HttpErr(400, 'Symbole invalide'));
        }
        return market.getQuote(sym);
      }));
      done.forEach(function (r, k) {
        if (r.status === 'fulfilled') {
          quotes.push(r.value);
        } else {
          const e = r.reason;
          errors.push({
            symbol: part[k],
            error: e instanceof ports.HttpErr ? e.message : 'Erreur interne'
          });
        }
      });
    }
    return { quotes: quotes, errors: errors };
  };
}

module.exports = { createGetQuotes: createGetQuotes };
