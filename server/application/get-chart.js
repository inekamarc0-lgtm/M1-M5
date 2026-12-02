'use strict';
// Cas d'usage : obtenir un graphique. Valide, puis demande au port de marche.

const ports = require('../domain/ports');

function createGetChart(deps) {
  const market = deps.market;
  return async function getChart(input) {
    const symbol = input && input.symbol;
    const tf = input && input.tf;
    if (!ports.isValidSymbol(symbol)) throw new ports.HttpErr(400, 'Symbole invalide');
    if (!ports.isValidTf(tf)) throw new ports.HttpErr(400, 'Unité de temps invalide');
    return market.getChart(symbol, tf, !!(input && input.live));
  };
}

module.exports = { createGetChart: createGetChart };
