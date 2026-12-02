'use strict';
// Tests PWA cote serveur : node server/tests/run-m3.js

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { buildServer } = require('../../server');

let total = 0;
const failed = [];
function check(cond, msg) { total++; if (!cond) failed.push(msg); }

function listen(server) {
  return new Promise(function (r) {
    server.listen(0, '127.0.0.1', function () { r('http://127.0.0.1:' + server.address().port); });
  });
}

function pngSize(file) {      // lit la taille dans l'en-tete PNG
  const b = fs.readFileSync(file);
  const ok = b.slice(0, 8).toString('hex') === '89504e470d0a1a0a';
  return { ok: ok, w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

async function main() {
  const PUB = path.join(__dirname, '..', '..', 'public');
  const a = buildServer({ RENDER_GIT_COMMIT: 'abc123def' });
  const base = await listen(a.server);

  // Service worker : version et liste injectees par le serveur
  let r = await fetch(base + '/service-worker.js');
  let body = await r.text();
  check(r.status === 200 && /javascript/.test(r.headers.get('content-type')), 'sw : type JavaScript');
  check(/no-cache|no-store/.test(r.headers.get('cache-control')), 'sw : jamais mis en cache par le navigateur');
  check(body.indexOf("'abc123def'") !== -1, 'sw : version du deploiement injectee');
  check(body.indexOf('__VERSION__') === -1 && body.indexOf('__PRECACHE__') === -1, 'sw : plus de marqueur');
  let ok = true;
  try { new vm.Script(body); } catch (e) { ok = false; }
  check(ok, 'sw : JavaScript valide apres injection');
  const m = body.match(/const PRECACHE = (\[.*\]);/);
  const list = m ? JSON.parse(m[1]) : [];
  ['/', '/manifest.json', '/css/base.css', '/js/main.js', '/js/pwa-register.js', '/icons/icon-192.png', '/icons/icon-512.png']
    .forEach(function (u) { check(list.indexOf(u) !== -1, 'precache contient ' + u); });
  check(list.indexOf('/service-worker.js') === -1 && list.indexOf('/index.html') === -1, 'precache : ni le sw ni index.html en double');
  check(list.every(function (u) { return u === '/' || fs.existsSync(path.join(PUB, u)); }), 'precache : tous les fichiers existent');

  // Deux deploiements = deux versions differentes (sans variable : date de demarrage)
  const b1 = buildServer({}); const b2 = buildServer({});
  check(/start-\d+/.test(b1.config.version), 'version de repli : date de demarrage');
  const c = buildServer({ RENDER_GIT_COMMIT: '../"x";alert(1)' });
  const cb = await listen(c.server);
  body = await (await fetch(cb + '/service-worker.js')).text();
  check(/const VERSION = '[A-Za-z0-9._-]*';/.test(body), 'version nettoyee (aucun caractere dangereux)');

  // Manifeste
  r = await fetch(base + '/manifest.json');
  check(/manifest\+json/.test(r.headers.get('content-type')), 'manifeste : bon type MIME');
  const mf = await r.json();
  check(mf.name && mf.short_name && mf.start_url === '/' && mf.scope === '/', 'manifeste : nom, start_url, scope');
  check(mf.display === 'standalone' && mf.lang === 'fr', 'manifeste : standalone, fr');
  check(/^#[0-9a-f]{6}$/i.test(mf.theme_color) && /^#[0-9a-f]{6}$/i.test(mf.background_color), 'manifeste : couleurs');
  [['192x192', 'any'], ['512x512', 'any'], ['192x192', 'maskable'], ['512x512', 'maskable']].forEach(function (x) {
    const ic = mf.icons.find(function (i) { return i.sizes === x[0] && i.purpose === x[1]; });
    check(!!ic, 'manifeste : icone ' + x[0] + ' ' + x[1]);
    if (ic) {
      const s = pngSize(path.join(PUB, ic.src));
      check(s.ok && x[0] === s.w + 'x' + s.h, 'icone ' + ic.src + ' : vrai PNG ' + x[0]);
    }
  });
  const ir = await fetch(base + '/icons/icon-512.png');
  check(ir.status === 200 && ir.headers.get('content-type') === 'image/png', 'icone servie en image/png');

  // La page declare manifeste + enregistrement
  const html = await (await fetch(base + '/')).text();
  check(html.indexOf('rel="manifest"') !== -1 && html.indexOf('pwa-register.js') !== -1, 'index : manifeste et enregistrement');
  check(html.indexOf('apple-touch-icon') !== -1, 'index : icone iOS');
  // /api/ n'est jamais intercepte comme page
  r = await fetch(base + '/api/health');
  check(r.headers.get('cache-control') === 'no-store', '/api/ reste en no-store');

  a.server.close(); c.server.close();
  console.log(total + ' verifications, ' + failed.length + ' echec(s)');
  failed.forEach(function (f) { console.log(' - ECHEC : ' + f); });
  process.exit(failed.length ? 1 : 0);
}

main().catch(function (e) { console.log('Erreur de test : ' + (e && e.stack)); process.exit(1); });
