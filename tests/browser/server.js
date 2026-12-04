/* A tiny static file server for the browser tests (no dependencies). Serves the repo root on a random free port. */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };

/* The headers Vercel will add (vercel.json), applied here too so every browser test runs under the real Content-Security-Policy:
   a blocked script or style then shows up as a console error and fails the test. Only the "source" forms we use are handled:
   an exact path, or a path ending in (.*). */
const RULES = (JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')).headers || []).map((r) => ({
  re: new RegExp('^' + r.source.split('(.*)').map((p) => p.replace(/[.+?^${}|[\]\\]/g, '\\$&')).join('.*') + '$'),
  headers: r.headers,
}));
function vercelHeaders(urlPath) {
  const out = {};
  for (const r of RULES) if (r.re.test(urlPath)) for (const h of r.headers) out[h.key] = h.value;
  return out;
}

function serve() {
  // server.setDown(true) drops every connection, like a lost network connection. Used for the offline tests instead of
  // Playwright's setOffline, which WebKit cannot combine with a service worker.
  let down = false;
  const server = http.createServer((req, res) => {
    if (down) { req.socket.destroy(); return; }
    const url = decodeURIComponent(req.url.split('?')[0]);
    const file = path.resolve(ROOT, '.' + (url === '/' ? '/index.html' : url));
    if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, Object.assign({ 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }, vercelHeaders(url)));
    fs.createReadStream(file).pipe(res);
  });
  server.setDown = (v) => { down = !!v; };
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, url: 'http://127.0.0.1:' + server.address().port + '/', root: ROOT })));
}

module.exports = { serve, ROOT, vercelHeaders };
