/* Run with:  node tests/pwa.test.js
   The offline/install files agree with each other: every file the page loads is in the service worker's saved list, the
   saved list names only files that exist, and the manifest points at real icons of the size it claims. Without this, a new
   script added to index.html would work online but break offline, and nobody would notice until the wifi dropped. */
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
let failures = 0;
const chk = (name, cond, extra) => { if (!cond) { failures++; console.log('FAIL', name, extra === undefined ? '' : extra); } };
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

const sw = read('sw.js');
const list = (sw.match(/const PRECACHE = \[([\s\S]*?)\];/) || [])[1];
chk('sw.js has a PRECACHE list', !!list);
const cached = (list || '').match(/'[^']+'/g).map((s) => s.slice(1, -1));
const norm = (f) => (f === './' ? 'index.html' : f);

// every saved file exists, and none is listed twice
const seen = new Set();
cached.forEach((f) => {
  chk('PRECACHE lists ' + f + ' only once', !seen.has(f)); seen.add(f);
  chk('PRECACHE file exists: ' + f, fs.existsSync(path.join(root, norm(f))));
});

// everything index.html loads is saved
const html = read('index.html');
const loaded = [];
html.replace(/<script[^>]+src="([^"]+)"/g, (m, f) => loaded.push(f));
html.replace(/<link[^>]+href="([^"#]+)"/g, (m, f) => { if (!/^data:|^https?:/.test(f)) loaded.push(f); });
chk('index.html loads scripts', loaded.filter((f) => f.endsWith('.js')).length > 10);
loaded.forEach((f) => chk('saved for offline: ' + f, seen.has(f), 'add it to PRECACHE in sw.js'));
chk('the home page is saved', seen.has('./') && seen.has('index.html'));

// every js, css, font and icon file in the repo is saved (nothing is left out by accident)
['js', 'css', 'icons'].forEach((d) => fs.readdirSync(path.join(root, d)).forEach((f) => chk('saved for offline: ' + d + '/' + f, seen.has(d + '/' + f))));
fs.readdirSync(path.join(root, 'fonts')).filter((f) => f.endsWith('.woff2')).forEach((f) => chk('saved for offline: fonts/' + f, seen.has('fonts/' + f)));

// the manifest
const m = JSON.parse(read('manifest.webmanifest'));
chk('manifest has a name and short name', !!m.name && !!m.short_name && m.short_name.length <= 12);
chk('manifest starts inside its scope', m.start_url === './' && m.scope === './');
chk('manifest is standalone', m.display === 'standalone');
chk('manifest theme matches the page', m.theme_color === (html.match(/name="theme-color" content="([^"]+)"/) || [])[1]);
chk('index.html links the manifest', /<link rel="manifest" href="manifest\.webmanifest">/.test(html));
chk('index.html has an Apple touch icon', /rel="apple-touch-icon" href="icons\/apple-touch-icon\.png"/.test(html));
chk('manifest saved for offline', seen.has('manifest.webmanifest'));
const sizeOf = (buf) => ({ w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) });
const purposes = new Set();
m.icons.forEach((i) => {
  const f = path.join(root, i.src);
  chk('icon exists: ' + i.src, fs.existsSync(f));
  if (!fs.existsSync(f)) return;
  const buf = fs.readFileSync(f), s = sizeOf(buf);
  chk('icon is a PNG: ' + i.src, buf.slice(1, 4).toString() === 'PNG');
  chk('icon is the size it says: ' + i.src, i.sizes === s.w + 'x' + s.h, s.w + 'x' + s.h);
  purposes.add(i.purpose);
});
chk('there is an "any" icon and a maskable icon', purposes.has('any') && purposes.has('maskable'));
chk('there is a 192 and a 512 icon', ['192x192', '512x512'].every((z) => m.icons.some((i) => i.sizes === z)));

// the worker never touches the visit counter or other sites, and never handles anything but GET
chk('sw leaves /_vercel/ alone', /url\.pathname\.startsWith\('\/_vercel\/'\)/.test(sw));
chk('sw only handles its own origin', /url\.origin !== self\.location\.origin/.test(sw));
chk('sw only handles GET', /req\.method !== 'GET'/.test(sw));

console.log(failures ? failures + ' pwa checks failed ✘' : 'pwa tests passed ✔');
process.exit(failures ? 1 : 0);
