/* Browser tests: drives the real site in Chromium (Playwright).
 *
 *   node tests/browser/run.js              run everything
 *   node tests/browser/run.js -g backup    only tests whose name contains "backup"
 *   HEADED=1 node tests/browser/run.js     watch it happen
 *   SEED=123 node tests/browser/run.js     replay a different random sequence
 *
 * Each test gets a fresh browser context (empty storage), a fixed start date and a seeded Math.random.
 * A failing test saves a screenshot and the page HTML to tests/browser/artifacts/.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { serve } = require('./server');
const { SEED, openPage } = require('./helpers');

const ARTIFACTS = path.join(__dirname, 'artifacts');
const TIMEOUT_MS = 60000;

const specs = [];
const test = (name, fn) => specs.push({ name, fn });
['smoke', 'practice', 'wordproblems', 'parent', 'layout', 'privacy', 'lessons', 'shop', 'report', 'reco', 'pwa', 'keypad'].forEach((f) => require('./specs/' + f)(test));

const grep = process.argv.includes('-g') ? process.argv[process.argv.indexOf('-g') + 1] : null;
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const withTimeout = (p, ms, name) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timed out after ' + ms / 1000 + 's: ' + name)), ms))]);

(async () => {
  const { server, url, root } = await serve();
  const browser = await chromium.launch({ headless: !process.env.HEADED });
  const env = { url, fileUrl: 'file://' + path.join(root, 'index.html'), browser };
  fs.rmSync(ARTIFACTS, { recursive: true, force: true });

  const todo = specs.filter((s) => !grep || s.name.toLowerCase().includes(grep.toLowerCase()));
  console.log('Browser tests (' + todo.length + ' of ' + specs.length + '), seed ' + SEED + ', ' + browser.version());
  let failed = 0;
  const t0 = Date.now();

  for (const spec of todo) {
    const started = Date.now();
    const pages = [];
    // tests ask for pages through this, so we can check them all for stray errors and photograph them if the test fails
    const open = async (opts) => { const p = await openPage(browser, opts); pages.push(p); return p; };
    try {
      await withTimeout(spec.fn(Object.assign({}, env, { open })), TIMEOUT_MS, spec.name);
      const noisy = pages.filter((p) => p.errors.length);
      if (noisy.length) throw new Error('the page reported errors:\n    ' + noisy.map((p) => p.errors.join('\n    ')).join('\n    '));
      console.log('  ✔ ' + spec.name + ' (' + (Date.now() - started) + ' ms)');
    } catch (err) {
      failed++;
      console.log('  ✘ ' + spec.name + '\n    ' + String(err && err.stack || err).split('\n').slice(0, 8).join('\n    '));
      fs.mkdirSync(ARTIFACTS, { recursive: true });
      for (let i = 0; i < pages.length; i++) {
        const base = path.join(ARTIFACTS, slug(spec.name) + (pages.length > 1 ? '-' + i : ''));
        await pages[i].screenshot({ path: base + '.png', fullPage: true }).catch(() => {});
        await pages[i].content().then((h) => fs.writeFileSync(base + '.html', h)).catch(() => {});
      }
    } finally {
      for (const p of pages) await p.context().close().catch(() => {});
    }
  }

  await browser.close();
  server.close();
  console.log('\n' + (failed ? failed + ' of ' + todo.length + ' browser tests failed ✘ (screenshots in tests/browser/artifacts/)' : 'All ' + todo.length + ' browser tests passed ✔') + '  [' + ((Date.now() - t0) / 1000).toFixed(1) + 's]');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
