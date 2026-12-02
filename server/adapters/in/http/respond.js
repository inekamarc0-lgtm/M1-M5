'use strict';
// Reponses JSON communes aux adaptateurs HTTP d'entree.

// retryAfter (secondes, optionnel) : delai conseille avant de reessayer.
function sendJson(res, code, obj, retryAfter) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  };
  if (retryAfter > 0) headers['Retry-After'] = String(retryAfter);
  res.writeHead(code, headers);
  res.end(JSON.stringify(obj));
}

module.exports = { sendJson: sendJson };
