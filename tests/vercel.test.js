/* vercel.json: the headers the hosted site is served with. Checks the file is well formed, the Content-Security-Policy is
 * strict where it matters, the service worker is never cached, and nothing in the page would be blocked by the policy
 * (an inline script or an on-click attribute would work locally and break only on the hosted site). */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
ok(Array.isArray(cfg.headers) && cfg.headers.length, 'vercel.json has header rules');
for (const r of cfg.headers) {
  ok(typeof r.source === 'string' && r.source.startsWith('/'), 'every rule has a source path: ' + r.source);
  const keys = r.headers.map((h) => h.key.toLowerCase());
  ok(new Set(keys).size === keys.length, 'no header set twice in one rule: ' + r.source);
  ok(r.headers.every((h) => h.key && typeof h.value === 'string' && h.value.length), 'every header has a value: ' + r.source);
}
const rule = (src) => cfg.headers.find((r) => r.source === src);
const get = (r, k) => (r.headers.find((h) => h.key.toLowerCase() === k.toLowerCase()) || {}).value;

// Content-Security-Policy
const csp = get(rule('/(.*)'), 'Content-Security-Policy');
ok(csp, 'every page has a Content-Security-Policy');
const dir = Object.fromEntries(csp.split(';').map((d) => d.trim()).filter(Boolean).map((d) => { const [k, ...v] = d.split(/\s+/); return [k, v]; }));
ok(dir['default-src'] && dir['default-src'].join(' ') === "'self'", "default-src is 'self'");
ok(dir['script-src'].join(' ') === "'self'", "scripts only from this site: no 'unsafe-inline', no 'unsafe-eval', no other host");
ok(dir['object-src'].join(' ') === "'none'", 'no plugins');
ok(dir['frame-ancestors'].join(' ') === "'none'", 'the site cannot be framed');
ok(dir['base-uri'].join(' ') === "'self'" && dir['form-action'].join(' ') === "'self'", 'base-uri and form-action are locked');
for (const [k, v] of Object.entries(dir)) ok(!v.some((x) => /^https?:|\*/.test(x)), k + ' names no outside host and no wildcard (add one on purpose, with a reason)');
ok(get(rule('/(.*)'), 'X-Content-Type-Options') === 'nosniff', 'nosniff');

// the offline worker must always be re-checked, or an update would never reach the tablet
ok(/max-age=0/.test(get(rule('/sw.js'), 'Cache-Control')) && /must-revalidate|no-cache/.test(get(rule('/sw.js'), 'Cache-Control')), 'sw.js is always revalidated');
// nothing with a changing name may be cached for a long time
for (const r of cfg.headers) {
  const cc = get(r, 'Cache-Control');
  if (cc && /max-age=(\d+)/.test(cc) && Number(cc.match(/max-age=(\d+)/)[1]) > 2592000) ok(false, 'cache too long for an unhashed file: ' + r.source);
  if (cc && /immutable/.test(cc)) ok(false, 'files here are not renamed when they change, so never "immutable": ' + r.source);
}
ok(true, 'caching is sensible');

// what the policy would block, looked for in the files themselves
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
ok(!/<script(?![^>]*\bsrc=)[^>]*>/i.test(html), 'index.html has no inline <script> (the policy would block it)');
ok(!/\son[a-z]+\s*=/i.test(html.replace(/<script[\s\S]*?<\/script>/gi, '')), 'index.html has no inline event attributes (onclick=...)');
ok(!/<(link|script|img|iframe)[^>]+(src|href)=["']https?:/i.test(html), 'index.html loads nothing from another site');
const files = fs.readdirSync(path.join(ROOT, 'js')).map((f) => path.join('js', f)).concat('sw.js');
for (const f of files) {
  const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
  ok(!/\son(click|change|input|submit|keydown|keyup|load|error)\s*=\s*["']/.test(src), f + ' builds no inline event attributes');
  ok(!/\beval\s*\(|new Function\s*\(|javascript:/.test(src), f + ' uses no eval, new Function or javascript: links');
}
console.log('vercel.json tests passed ✔ (' + n + ' checks)');
