'use strict';
// Limiteur par IP : fenetre fixe d'une minute, sans minuteur de fond.

function createRateLimiter(perMinute, now) {
  const clock = now || Date.now;
  const hits = new Map();
  const WINDOW = 60000;

  function allow(ip) {
    const t = clock();
    if (hits.size > 5000) {
      hits.forEach(function (v, k) { if (t - v.start >= WINDOW) hits.delete(k); });
    }
    let h = hits.get(ip);
    if (!h || t - h.start >= WINDOW) {
      h = { start: t, n: 0 };
      hits.set(ip, h);
    }
    h.n++;
    return h.n <= perMinute;
  }

  return { allow: allow };
}

// IP du client (Render place l'IP reelle en tete de x-forwarded-for).
function clientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (xff) return String(xff).split(',')[0].trim();
  return (req.socket && req.socket.remoteAddress) || 'inconnu';
}

module.exports = { createRateLimiter: createRateLimiter, clientIp: clientIp };
