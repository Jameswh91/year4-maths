/* Installing and working offline: the service worker saves the site, the site then opens with no connection and still
 * remembers the learner, and the parent view explains how to install and whether the browser will keep the data. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

/* The offline worker has taken control and has saved every file it should */
async function workerReady(page) {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(async () => {
    const names = await caches.keys();
    if (!names.length) return false;
    const c = await caches.open(names[0]);
    return (await c.keys()).length >= 25;
  }, null, { timeout: 15000 });
}

/* Count calls to the browser's "keep this data" request, and say what it answers */
const stubStorage = (page, answer) => page.context().addInitScript((ans) => {
  window.__persistCalls = 0;
  // on the prototype, not the object: WebKit hands out a fresh wrapper for navigator.storage, so a stub set on one is lost
  const s = Object.getPrototypeOf(navigator.storage);
  s.persist = () => { window.__persistCalls++; return Promise.resolve(ans); };
  s.persisted = () => Promise.resolve(ans);
}, answer);

module.exports = (test) => {
  test('offline: once opened, the site works with no connection and remembers the learner', async ({ open, url, server, browserName, skip }) => {
    // In WebKit, about 1 reload in 5 with the connection down sends the page's scripts past the service worker, so they fail
    // (the page itself is served from the saved copy). Seen with Playwright's WebKit build; not yet checked on a real iPad.
    // Check by hand: open the site once, switch on airplane mode, close and reopen it. See ROADMAP.
    if (browserName === 'webkit') skip('flaky in WebKit: scripts sometimes bypass the service worker on an offline reload');
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await workerReady(page);
    server.setDown(true); // the connection drops
    await H.reload(page);
    assert.match(await H.text(page, '.welcome h1'), /Hi Mia/, 'progress is still there');
    assert.strictEqual(await page.locator('.card[data-topic]').count(), 8);
    // a whole question works: generators, checking and feedback all came from the saved files
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    await H.answer(page, true);
    // and a link with tracking tags opens the home page offline too
    await page.goto(url + '?utm_source=linkedin');
    await page.waitForSelector('#app .welcome');
    assert.strictEqual(await page.locator('.card[data-topic]').count(), 8);
    server.setDown(false);
  });

  test('offline: the saved copy is only the site\'s own files (no visit counter, nothing from other sites)', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await workerReady(page);
    const urls = await page.evaluate(async () => {
      const out = [];
      for (const n of await caches.keys()) { const c = await caches.open(n); (await c.keys()).forEach((r) => out.push(r.url)); }
      return out;
    });
    assert.ok(urls.length >= 25);
    urls.forEach((u) => { assert.ok(u.startsWith(url), 'same origin only: ' + u); assert.ok(!u.includes('/_vercel/'), 'not the visit counter: ' + u); });
    // the learner's data is not in the cache: only files
    assert.ok(urls.every((u) => /\.(html|js|css|png|woff2|webmanifest)$|\/$/.test(new URL(u).pathname)), 'only site files');
  });

  test('install: the page is installable (manifest and icons load) and says so in the parent view', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    const href = await page.getAttribute('link[rel=manifest]', 'href');
    const res = await page.request.get(new URL(href, url).href);
    assert.strictEqual(res.status(), 200);
    const m = await res.json();
    for (const i of m.icons) assert.strictEqual((await page.request.get(new URL(i.src, url).href)).status(), 200, i.src);
    assert.strictEqual(await page.evaluate(() => window.Maths.pwa.supported()), true, 'localhost counts as secure');
    await H.goParent(page, 'settings');
    const panel = await H.text(page, '#installPanel');
    assert.match(panel, /Install and keep safe/);
    assert.match(panel, /Install app|Add to Home|Install on this device/, 'tells a parent how to install: ' + panel);
  });

  test('install: opened from a file or a home-network address, it says installing needs https and carries on', async ({ open, fileUrl }) => {
    const page = await open();
    await H.load(page, fileUrl);
    assert.strictEqual(await page.evaluate(() => window.Maths.pwa.supported()), false);
    assert.strictEqual(await page.evaluate(() => navigator.serviceWorker ? navigator.serviceWorker.controller : null), null, 'no worker from a file');
    await H.nameIs(page, 'Mia');
    await H.goParent(page, 'settings');
    assert.match(await H.text(page, '#installPanel'), /needs the secure web address/);
  });

  test('install: on an iPad the parent is told to use Share, then Add to Home Screen', async ({ open, url }) => {
    const page = await open();
    await page.context().addInitScript(() => Object.defineProperty(Navigator.prototype, 'userAgent', { get: () => 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1' }));
    await H.load(page, url);
    await H.goParent(page, 'settings');
    assert.match(await H.text(page, '#installPanel'), /Share.*Add to Home Screen/);
  });

  test('install: when the browser offers its own install prompt, a button uses it', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await page.evaluate(() => {
      window.__prompted = 0;
      const e = new Event('beforeinstallprompt', { cancelable: true });
      e.prompt = () => { window.__prompted++; };
      e.userChoice = Promise.resolve({ outcome: 'accepted' });
      window.dispatchEvent(e);
    });
    await H.goParent(page, 'settings');
    await page.click('#installBtn');
    await page.waitForFunction(() => window.__prompted === 1);
  });

  test('storage: the browser is asked to keep the data once, after the first finished round, never on load', async ({ open, url }) => {
    const page = await open();
    await stubStorage(page, true);
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    assert.strictEqual(await page.evaluate(() => window.__persistCalls), 0, 'not asked on load');
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    for (let i = 0; i < 3; i++) { await H.answer(page, true); await page.click('#next'); }
    assert.strictEqual(await page.evaluate(() => window.__persistCalls), 0, 'not asked mid-round');
    await H.playRound(page, [true, true, true, true, true, true, true]);
    assert.strictEqual(await page.evaluate(() => window.__persistCalls), 1, 'asked after the round');
    await page.click('#again');
    await H.playRound(page, [true, true, true, true, true, true, true, true, true, true]);
    assert.strictEqual(await page.evaluate(() => window.__persistCalls), 1, 'not asked again');
    await H.reload(page);
    await H.goParent(page, 'settings');
    await page.waitForFunction(() => /agreed to keep/.test(document.getElementById('storageNote').textContent));
  });

  test('storage: if the browser will not promise, the parent view says so and points to the backup', async ({ open, url }) => {
    const page = await open();
    await stubStorage(page, false);
    await H.load(page, url);
    await H.goParent(page, 'settings');
    await page.waitForFunction(() => /may clear this site/.test(document.getElementById('storageNote').textContent));
    assert.match(await H.text(page, '#storageNote'), /backup/);
  });

  test('storage: a browser with no storage API changes nothing', async ({ open, url }) => {
    const page = await open();
    await page.context().addInitScript(() => { Object.defineProperty(Navigator.prototype, 'storage', { get: () => undefined }); });
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    await H.playRound(page, [true, true, true, true, true, true, true, true, true, true]);
    await H.goParent(page, 'settings');
    assert.strictEqual(await H.text(page, '#storageNote'), '', 'says nothing it cannot know');
  });

  test('install: the parent view panel fits a 320px phone without sideways scrolling', async ({ open, url }) => {
    const page = await open({ viewport: { width: 320, height: 640 } });
    await H.load(page, url);
    await H.goParent(page, 'settings');
    await page.waitForSelector('#installPanel');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 0, 'page scrolls sideways by ' + overflow + 'px');
  });
};
