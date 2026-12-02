'use strict';
// Reponses JSON communes aux adaptateurs HTTP d'entree.

function sendJson(res, code, obj) {
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(obj));
}

module.exports = { sendJson: sendJson };
