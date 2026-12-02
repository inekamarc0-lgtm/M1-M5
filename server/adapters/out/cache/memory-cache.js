'use strict';
// Cache memoire avec duree de vie, et partage des requetes identiques
// simultanees. Une erreur n'est JAMAIS mise en cache.

function createMemoryCache(now) {
  const clock = now || Date.now;
  const store = new Map();
  const inflight = new Map();
  const MAX = 500;

  function prune() {
    if (store.size <= MAX) return;
    const t = clock();
    store.forEach(function (v, k) { if (v.exp <= t) store.delete(k); });
    while (store.size > MAX) {
      store.delete(store.keys().next().value);
    }
  }

  // Retourne la valeur en cache si fraiche, sinon appelle fn() (une seule fois
  // meme si plusieurs appels simultanes) et memorise le resultat ttlMs.
  function wrap(key, ttlMs, fn) {
    const hit = store.get(key);
    if (hit && hit.exp > clock()) return Promise.resolve(hit.value);
    if (inflight.has(key)) return inflight.get(key);
    const p = (async function () {
      try {
        const value = await fn();
        store.set(key, { value: value, exp: clock() + ttlMs });
        prune();
        return value;
      } finally {
        inflight.delete(key);
      }
    })();
    inflight.set(key, p);
    return p;
  }

  // Derniere valeur connue, meme perimee (utile pour un repli en cas de quota).
  function peek(key) {
    const hit = store.get(key);
    return hit ? hit.value : undefined;
  }

  return { wrap: wrap, peek: peek };
}

module.exports = { createMemoryCache: createMemoryCache };
