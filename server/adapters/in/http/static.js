'use strict';
// Sert les fichiers de public/ (jamais en dehors de ce dossier).

const fs = require('fs');
const path = require('path');
const respond = require('./respond');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
};

function createStatic(publicDir) {
  const root = path.resolve(publicDir);

  function resolvePath(urlPath) {
    let p;
    try { p = decodeURIComponent(urlPath); } catch (e) { return null; }
    if (p.indexOf('\0') !== -1) return null;
    if (p === '/' || p === '') p = '/index.html';
    const full = path.normalize(path.join(root, p));
    if (full !== root && !full.startsWith(root + path.sep)) return null;
    return full;
  }

  return function serve(req, res, url) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return respond.sendJson(res, 405, { error: 'Méthode non autorisée' });
    }
    const file = resolvePath(url.pathname);
    if (!file) return respond.sendJson(res, 403, { error: 'Accès interdit' });
    fs.readFile(file, function (err, data) {
      if (err) return respond.sendJson(res, 404, { error: 'Fichier introuvable' });
      const ext = path.extname(file).toLowerCase();
      const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream' };
      if (path.basename(file) === 'manifest.json') headers['Content-Type'] = 'application/manifest+json; charset=utf-8';
      if (ext === '.html' || path.basename(file) === 'manifest.json') {
        headers['Cache-Control'] = 'no-cache';
      }
      res.writeHead(200, headers);
      res.end(req.method === 'HEAD' ? undefined : data);
    });
  };
}

module.exports = { createStatic: createStatic };
