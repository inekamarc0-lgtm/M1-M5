'use strict';
// Service worker. A chaque envoi, le SERVEUR remplace les deux marqueurs des
// lignes ci-dessous (version du deploiement + liste des fichiers de public/) :
// ajouter un fichier sur GitHub suffit, ce fichier ne se modifie jamais.
const VERSION = '__VERSION__';
const PRECACHE = __PRECACHE__;
const CACHE = 'gt-' + VERSION;

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      // cache: 'reload' = on ne reprend jamais une vieille copie du cache HTTP
      return Promise.all(PRECACHE.map(function (url) {
        return cache.add(new Request(url, { cache: 'reload' }));
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/api/') === 0) return;          // /api/ : jamais en cache
  if (url.pathname === '/service-worker.js') return;

  if (req.mode === 'navigate') {
    // Page HTML : reseau d'abord, repli sur le cache hors ligne.
    event.respondWith(
      fetch(req).then(function (res) {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put('/', copy); });
        }
        return res;
      }).catch(function () { return caches.match('/'); })
    );
    return;
  }

  // Fichiers statiques : cache d'abord, sinon reseau (puis mise en cache).
  event.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      });
    })
  );
});
