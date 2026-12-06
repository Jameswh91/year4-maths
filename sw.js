/* Service worker: makes the site work with no connection once it has been opened (or installed) once.
 *
 * Strategy: every file the app needs is saved on first visit (PRECACHE). After that, a request goes to the network first so
 * a new version always wins when online, and falls back to the saved copy when the network is down or slow. Nothing about a
 * learner passes through here: progress lives in localStorage and this only handles the site's own files.
 *
 * When you add, rename or remove a file the app loads, update PRECACHE (tests/pwa.test.js fails if the list and the files
 * on disk disagree) and bump VERSION so older saved copies are cleared. */
'use strict';
const VERSION = '21';
const CACHE = 'year4-maths-v' + VERSION;
const PRECACHE = [
  './', 'index.html', 'manifest.webmanifest',
  'css/font.css', 'css/font-readable.css', 'css/style.css',
  'fonts/figtree-latin-wght-normal.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
  'js/theme.js', 'js/core.js', 'js/visuals.js', 'js/support.js', 'js/skills-number.js', 'js/skills-other.js', 'js/lessons.js', 'js/mtc.js', 'js/fluency.js', 'js/papers.js',
  'js/diagnostic.js', 'js/scheme.js', 'js/rewards.js', 'js/avatar.js', 'js/ranks.js', 'js/review.js', 'js/history.js', 'js/path.js', 'js/wins.js', 'js/pairs.js', 'js/together.js', 'js/flags.js',
  'js/backup.js', 'js/pwa.js', 'js/keypad.js', 'js/speech.js', 'js/celebrate.js', 'js/sound.js', 'js/mascot.js', 'js/app.js', 'js/analytics.js',
];
const NETWORK_WAIT_MS = 4000; // on a poor connection, use the saved copy rather than make a child wait

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('year4-maths-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request, url = new URL(req.url);
  // only the site's own files; never the visit counter (/_vercel/...) or anything on another origin
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/_vercel/')) return;
  event.respondWith(networkThenSaved(req));
});

async function networkThenSaved(req) {
  const cache = await caches.open(CACHE);
  // a link like /?utm_source=... is still the home page
  const saved = () => cache.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? cache.match('index.html') : undefined));
  try {
    const fresh = await Promise.race([
      fetch(req),
      new Promise((_, reject) => setTimeout(() => reject(new Error('slow')), NETWORK_WAIT_MS)),
    ]);
    if (fresh && fresh.ok && fresh.type === 'basic') cache.put(req, fresh.clone());
    return fresh;
  } catch (err) {
    const hit = await saved();
    if (hit) return hit;
    throw err;
  }
}
