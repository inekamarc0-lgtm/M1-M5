'use strict';
// Sert /service-worker.js avec la version du deploiement et la liste
// des fichiers a precacher (parcours automatique de public/).

const fs = require('fs');
const path = require('path');
const respond = require('./respond');

const SW_FILE = 'service-worker.js';

// Liste des URL de public/ (sans le service worker ni les fichiers caches).
function listFiles(root) {
  const out = [];
  (function walk(dir, prefix) {
    fs.readdirSync(dir, { withFileTypes: true }).forEach(function (d) {
      if (d.name.charAt(0) === '.') return;
      if (d.isDirectory()) return walk(path.join(dir, d.name), prefix + d.name + '/');
      const url = prefix + d.name;
      if (url === SW_FILE || url === 'index.html') return;
      out.push('/' + url);
    });
  })(root, '');
  out.sort();
  return ['/'].concat(out);      // '/' = la page d'accueil (index.html)
}

function cleanVersion(v) {
  return String(v || 'dev').replace(/[^A-Za-z0-9._-]/g, '').slice(0, 40) || 'dev';
}

function createServiceWorkerHandler(publicDir, version) {
  const root = path.resolve(publicDir);
  const ver = cleanVersion(version);
  return function serve(req, res) {
    fs.readFile(path.join(root, SW_FILE), 'utf8', function (err, tpl) {
      if (err) return respond.sendJson(res, 404, { error: 'Fichier introuvable' });
      let body;
      try {
        const files = JSON.stringify(listFiles(root));
        body = tpl.replace('__VERSION__', function () { return ver; })
          .replace('__PRECACHE__', function () { return files; });
      } catch (e) {
        return respond.sendJson(res, 500, { error: 'Erreur interne du serveur' });
      }
      res.writeHead(200, {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': 'no-cache, no-store, must-revalidate'
      });
      res.end(req.method === 'HEAD' ? undefined : body);
    });
  };
}

module.exports = { createServiceWorkerHandler: createServiceWorkerHandler, listFiles: listFiles };
