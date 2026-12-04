/* The hosted site's headers (vercel.json, applied by the test server): the Content-Security-Policy is really enforced, and
 * the whole site works under it (every other test runs under it too, and a blocked script or style would fail them). */
'use strict';
const assert = require('assert');
const H = require('../helpers');

module.exports = (test) => {
  test('headers: the page is served with a strict Content-Security-Policy and the service worker is never cached', async ({ open, url }) => {
    const page = await open();
    const res = await page.goto(url);
    const csp = res.headers()['content-security-policy'] || '';
    assert.match(csp, /script-src 'self'(;|$)/, 'scripts only from this site');
    assert.strictEqual(res.headers()['x-content-type-options'], 'nosniff');
    const sw = await page.request.get(url + 'sw.js');
    assert.match(sw.headers()['cache-control'] || '', /max-age=0/, 'sw.js is always revalidated');
  });

  test('headers: the policy is enforced (an injected inline script does not run) and the app still starts', async ({ open, url }) => {
    const page = await open({ serviceWorkers: 'block' });
    await H.load(page, url);
    const ran = await page.evaluate(() => new Promise((resolve) => {
      document.addEventListener('securitypolicyviolation', () => resolve('blocked'), { once: true });
      const s = document.createElement('script');
      s.textContent = 'window.__injected = true';
      document.head.appendChild(s);
      setTimeout(() => resolve(window.__injected ? 'ran' : 'silent'), 1500);
    }));
    assert.strictEqual(ran, 'blocked', 'the browser refused the inline script');
    assert.strictEqual(await page.evaluate(() => !!window.__injected), false);
    page.errors.length = 0; // that refusal is the point of this test, not a fault
    await H.nameIs(page, 'Mia');
  });
};
