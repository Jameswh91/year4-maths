/* Visit counting and privacy: the analytics script loads on the public site only, never sees a learner, and is never needed. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const PUBLIC = 'https://year4-maths.vercel.app';
const SCRIPT = '/_vercel/insights/script.js';

/* Make a pretend public host serve the local site, so the "on vercel.app" behaviour can be tested without the internet.
 * hits collects every request made to it; the analytics script itself is a harmless stub. */
async function pretendHost(page, localUrl, host, hits, opts) {
  opts = opts || {};
  await page.route(host + '/**', async (route) => {
    const u = new URL(route.request().url());
    hits.push(u.pathname + u.search);
    if (u.pathname === SCRIPT) return opts.block ? route.abort() : route.fulfill({ contentType: 'text/javascript', body: 'window.__insightsLoaded = true;' });
    const resp = await route.fetch({ url: localUrl.replace(/\/$/, '') + u.pathname + u.search });
    return route.fulfill({ response: resp });
  });
}
const watch = (page) => { const seen = []; page.on('request', (r) => { if (r.url().includes('/_vercel/')) seen.push(r.url()); }); return seen; };

module.exports = (test) => {
  test('privacy: no analytics request when run locally (localhost)', async ({ open, url }) => {
    const page = await open();
    const seen = watch(page);
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    assert.deepStrictEqual(seen, [], 'nothing leaves the machine');
    assert.strictEqual(await page.evaluate(() => typeof window.va), 'undefined');
  });

  test('privacy: no analytics request when opened from a file', async ({ open, fileUrl }) => {
    const page = await open();
    const seen = watch(page);
    await H.load(page, fileUrl);
    assert.deepStrictEqual(seen, []);
  });

  test('privacy: no analytics request from a home-network address (the README\'s tablet-on-wifi setup)', async ({ open, url }) => {
    const page = await open();
    const hits = [], seen = watch(page);
    await pretendHost(page, url, 'http://192.168.1.50:8000', hits);
    await H.load(page, 'http://192.168.1.50:8000/');
    assert.deepStrictEqual(seen, [], 'LAN address is not the public site');
  });

  test('privacy: on the public vercel.app site the script is requested once, from its own origin, with nothing about the learner', async ({ open, url }) => {
    const page = await open({ serviceWorkers: 'block' });
    const hits = [];
    await pretendHost(page, url, PUBLIC, hits);
    await H.load(page, PUBLIC + '/');
    await page.waitForFunction(() => window.__insightsLoaded === true);
    assert.deepStrictEqual(hits.filter((h) => h.startsWith('/_vercel/')), [SCRIPT], 'exactly the analytics script, no query string');
    // practise a round with a name: still only the one request, and no custom events were queued for the script
    await H.nameIs(page, 'Mia');
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    await H.playRound(page, [true, false, true, true, true, true, true, true, true, true]);
    assert.deepStrictEqual(hits.filter((h) => h.startsWith('/_vercel/')), [SCRIPT]);
    assert.ok(!hits.some((h) => /mia/i.test(h)), 'the learner\'s name is never in a request');
    assert.strictEqual(await page.evaluate(() => (window.vaq || []).length), 0, 'the app records no custom events');
  });

  test('privacy: Do Not Track switches it off even on the public site', async ({ open, url }) => {
    const page = await open({ serviceWorkers: 'block' });
    await page.context().addInitScript(() => Object.defineProperty(Navigator.prototype, 'doNotTrack', { get: () => '1' }));
    const hits = [];
    await pretendHost(page, url, PUBLIC, hits);
    await H.load(page, PUBLIC + '/');
    assert.deepStrictEqual(hits.filter((h) => h.startsWith('/_vercel/')), []);
  });

  test('privacy: if the analytics script is blocked (an ad blocker), the site works exactly as before', async ({ open, url }) => {
    const page = await open({ serviceWorkers: 'block' });
    const hits = [];
    await pretendHost(page, url, PUBLIC, hits, { block: true });
    await H.load(page, PUBLIC + '/');
    await H.nameIs(page, 'Mia');
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    await H.answer(page, true);
    // the blocked request is expected, so it is not an error for this test
    page.errors = page.errors.filter((e) => !/_vercel|Failed to load resource|ERR_FAILED/.test(e));
  });

  test('a link with tracking tags (?utm_source=linkedin) opens the site normally', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url + '?utm_source=linkedin&utm_medium=social&utm_campaign=year4-maths');
    assert.strictEqual(await page.locator('.card[data-topic]').count(), 8);
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    await H.answer(page, true);
  });
};
