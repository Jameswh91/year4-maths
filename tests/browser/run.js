/* Browser tests: drives the real site in Chromium (Playwright).
 *
 *   node tests/browser/run.js              run everything
 *   node tests/browser/run.js -g backup    only tests whose name contains "backup"
 *   BROWSER=webkit node tests/browser/run.js   run in WebKit (Safari's engine, as on an iPad); also chromium (default), firefox
 *   HEADED=1 node tests/browser/run.js     watch it happen
 *   SEED=123 node tests/browser/run.js     replay a different random sequence
 *   RETRIES=1 node tests/browser/run.js    run a failing test once more before calling it failed (CI sets this)
 *
 * Each test gets a fresh browser context (empty storage), a fixed start date and a seeded Math.random.
 * A failing test saves a screenshot and the page HTML to tests/browser/artifacts/.
 *
 * A test that fails and then passes on the retry is "flaky": the run still passes, but the test is named in the output, as a
 * warning annotation and in the GitHub job summary (GITHUB_STEP_SUMMARY), with its first failure kept in the artifacts, so a
 * flaky test is seen and fixed instead of quietly re-run for ever. A test that fails every time fails the run, as before.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const playwright = require('playwright');
const { serve } = require('./server');
const { SEED, openPage } = require('./helpers');
const { markdownSummary } = require('./summary');

const ENGINE = process.env.BROWSER || 'chromium';
if (!['chromium', 'webkit', 'firefox'].includes(ENGINE)) { console.error('BROWSER must be chromium, webkit or firefox (got "' + ENGINE + '")'); process.exit(2); }
const ARTIFACTS = path.join(__dirname, 'artifacts');
const TIMEOUT_MS = 60000;
const RETRIES = Math.max(0, Number(process.env.RETRIES) || 0);

const specs = [];
const test = (name, fn) => specs.push({ name, fn });
['smoke', 'practice', 'wordproblems', 'parent', 'layout', 'privacy', 'lessons', 'shop', 'report', 'reco', 'pwa', 'keypad', 'headers', 'theme', 'speech', 'tooltips', 'journey', 'kidui', 'tables', 'week', 'celebrate', 'a11y', 'ranks', 'sound', 'goal', 'seasonal', 'pets', 'rooms', 'mascot', 'fluency', 'papers', 'path', 'wins', 'pairs', 'counts', 'slips'].forEach((f) => require('./specs/' + f)(test));

const grep = process.argv.includes('-g') ? process.argv[process.argv.indexOf('-g') + 1] : null;
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
// a test calls skip('why') to opt out in this browser; it is listed in the output and not counted as passed or failed
const skip = (why) => { throw Object.assign(new Error(why), { skipped: true }); };
const withTimeout = (p, ms, name) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timed out after ' + ms / 1000 + 's: ' + name)), ms))]);

(async () => {
  const { server, url, root } = await serve();
  const browser = await playwright[ENGINE].launch({ headless: !process.env.HEADED });
  const env = { url, fileUrl: 'file://' + path.join(root, 'index.html'), browser, browserName: ENGINE, server };
  fs.rmSync(ARTIFACTS, { recursive: true, force: true });

  const todo = specs.filter((s) => !grep || s.name.toLowerCase().includes(grep.toLowerCase()));
  console.log('Browser tests (' + todo.length + ' of ' + specs.length + '), ' + ENGINE + ' ' + browser.version() + ', seed ' + SEED);
  let failed = 0, skipped = 0;
  const flaky = [], failures = [], timings = [];
  const t0 = Date.now();

  /* One go at a test, in fresh pages. Returns { err } (undefined when it passed) or { skipped } with the reason. */
  async function attempt(spec, n) {
    server.setDown(false); // a test that failed while "offline" must not take the next one down with it
    const pages = [];
    // tests ask for pages through this, so we can check them all for stray errors and photograph them if the test fails
    const open = async (opts) => { const p = await openPage(browser, opts); pages.push(p); return p; };
    try {
      await withTimeout(spec.fn(Object.assign({}, env, { open, skip })), TIMEOUT_MS, spec.name);
      const noisy = pages.filter((p) => p.errors.length);
      if (noisy.length) throw new Error('the page reported errors:\n    ' + noisy.map((p) => p.errors.join('\n    ')).join('\n    '));
      return {};
    } catch (err) {
      if (err && err.skipped) return { skipped: err.message };
      fs.mkdirSync(ARTIFACTS, { recursive: true });
      for (let i = 0; i < pages.length; i++) {
        const base = path.join(ARTIFACTS, slug(spec.name) + (n > 1 ? '-attempt' + n : '') + (pages.length > 1 ? '-' + i : ''));
        await pages[i].screenshot({ path: base + '.png', fullPage: true }).catch(() => {});
        await pages[i].content().then((h) => fs.writeFileSync(base + '.html', h)).catch(() => {});
      }
      return { err };
    } finally {
      for (const p of pages) await p.context().close().catch(() => {});
    }
  }
  const brief = (err) => String(err && err.stack || err).split('\n').slice(0, 8).join('\n    ');

  for (const spec of todo) {
    const started = Date.now();
    let r = await attempt(spec, 1), tries = 1, first = r.err;
    if (r.skipped !== undefined) { skipped++; console.log('  - skipped: ' + spec.name + '\n    (' + r.skipped + ')'); continue; }
    while (r.err && tries <= RETRIES) {
      console.log('  ↻ failed, trying once more: ' + spec.name + '\n    ' + brief(r.err).split('\n').slice(0, 2).join('\n    '));
      tries++; r = await attempt(spec, tries);
    }
    const ms = Date.now() - started;
    timings.push({ name: spec.name, ms });
    if (!r.err) {
      if (tries > 1) { flaky.push({ name: spec.name, err: first, tries }); console.log('  ⚠ flaky (failed, then passed): ' + spec.name + ' (' + ms + ' ms)'); }
      else console.log('  ✔ ' + spec.name + ' (' + ms + ' ms)');
    } else {
      failed++; failures.push({ name: spec.name, err: r.err });
      console.log('  ✘ ' + spec.name + '\n    ' + brief(r.err));
    }
  }

  await browser.close();
  server.close();
  const summary = markdownSummary({ engine: ENGINE, version: browser.version(), ran: todo.length - skipped, failed, skipped, flaky, failures, timings, secs: (Date.now() - t0) / 1000 });
  if (process.env.GITHUB_STEP_SUMMARY) { try { fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary); } catch (e) { console.log('(could not write the job summary: ' + e.message + ')'); } }
  // a warning on the run's page for each flaky test, and a note that the run itself is green
  if (process.env.GITHUB_ACTIONS) flaky.forEach((f) => console.log('::warning title=Flaky browser test (' + ENGINE + ')::' + f.name.replace(/[\r\n]+/g, ' ') + ' failed once and passed on retry'));
  console.log('\n' + (failed ? failed + ' of ' + (todo.length - skipped) + ' browser tests failed ✘ (screenshots in tests/browser/artifacts/)' : 'All ' + (todo.length - skipped) + ' browser tests passed ✔' + (skipped ? ' (' + skipped + ' skipped in ' + ENGINE + ')' : '')) + '  [' + ((Date.now() - t0) / 1000).toFixed(1) + 's]');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
