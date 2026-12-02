'use strict';
// Domaine : contrats (ports), erreur HTTP, regles de validation.
// Ce fichier ne depend de RIEN (ni reseau, ni framework, ni fournisseur).
//
// MarketDataPort (implemente par server/adapters/out/market/*) :
//   id: string
//   capabilities: { assets:[...], tfs:[...] }
//   getChart(symbol, tf, live) -> { symbol, tf, live,
//       meta:{ name, cur, exch, dec, price },
//       bars:[[t_sec, o, h, l, c, v], ...] }   (ordre croissant, t en secondes)
//   getQuote(symbol) -> { symbol, name, cur, price, prev, chg, pct, dec }
//   search(q) -> { results:[{ symbol, name, exch, type }] }
// Erreurs : HttpErr(code, message) : 400, 403, 404, 429, 502.

class HttpErr extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'HttpErr';
    this.code = code;
  }
}

// Identifiants d'unites de temps (partout dans l'appli, y compris /api/chart?tf=).
const TIMEFRAMES = ['1m', '5m', '15m', '30m', '1h', '4h', '1d', '1w'];

const SYMBOL_RE = /^[A-Za-z0-9^=.\-_]{1,24}$/;
const MAX_QUOTES = 40;
const MAX_QUERY = 40;

function isValidSymbol(s) {
  return typeof s === 'string' && SYMBOL_RE.test(s);
}

function isValidTf(tf) {
  return TIMEFRAMES.indexOf(tf) !== -1;
}

const MARKET_METHODS = ['getChart', 'getQuote', 'search'];

// Verifie qu'un objet respecte la forme du MarketDataPort.
function assertMarketPort(adapter) {
  if (!adapter || typeof adapter.id !== 'string' || !adapter.id) {
    throw new Error('Adaptateur de marche invalide : id manquant');
  }
  if (!adapter.capabilities || typeof adapter.capabilities !== 'object') {
    throw new Error('Adaptateur ' + adapter.id + ' : capabilities manquant');
  }
  MARKET_METHODS.forEach(function (m) {
    if (typeof adapter[m] !== 'function') {
      throw new Error('Adaptateur ' + adapter.id + ' : methode ' + m + ' manquante');
    }
  });
  return adapter;
}

module.exports = {
  HttpErr: HttpErr,
  TIMEFRAMES: TIMEFRAMES,
  MAX_QUOTES: MAX_QUOTES,
  MAX_QUERY: MAX_QUERY,
  isValidSymbol: isValidSymbol,
  isValidTf: isValidTf,
  assertMarketPort: assertMarketPort
};
