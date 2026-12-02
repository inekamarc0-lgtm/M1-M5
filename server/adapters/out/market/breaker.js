'use strict';
// Disjoncteur du fournisseur de donnees. Quand le fournisseur refuse ou ne repond pas
// (429, 403, panne), on ARRETE de l'appeler pendant un delai qui double a chaque echec
// (30 s, 60 s, 2 min... jusqu'a 5 min). Pendant ce delai, aucune requete ne part chez lui :
// les demandes recoivent tout de suite une erreur avec "retryAfter" (secondes).
// Les erreurs 404/400 (symbole inconnu) ne comptent pas : le fournisseur va bien.

const ports = require('../../../domain/ports');

function createBreaker(opts) {
  const o = opts || {};
  const now = o.now || Date.now;
  const baseMs = o.baseMs === undefined ? 30000 : o.baseMs;
  const maxMs = o.maxMs || 300000;
  let fails = 0;
  let until = 0;
  let code = 502;

  // A appeler AVANT chaque requete reseau : leve l'erreur si on est en pause.
  function check() {
    if (!baseMs) return;
    const t = now();
    if (t >= until) return;
    const e = new ports.HttpErr(code === 429 ? 429 : 503,
      'Fournisseur de données indisponible, nouvel essai dans ' + Math.ceil((until - t) / 1000) + ' s');
    e.retryAfter = Math.ceil((until - t) / 1000);
    throw e;
  }

  function ok() { fails = 0; until = 0; }

  // A appeler quand la requete reseau a echoue.
  function fail(err) {
    if (!baseMs) return;
    const c = err && err.code;
    if (c === 404 || c === 400) { ok(); return; }
    if (now() < until) return;            // une rafale d'echecs simultanes = un seul echec
    fails++;
    const strong = c === 429 || c === 403;
    until = now() + Math.min(maxMs, baseMs * (strong ? 2 : 1) * Math.pow(2, fails - 1));
    code = c || 502;
  }

  return { check: check, ok: ok, fail: fail, state: function () { return { fails: fails, until: until }; } };
}

module.exports = { createBreaker: createBreaker };
