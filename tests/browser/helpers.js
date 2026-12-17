/* Shared helpers for the browser tests.
 *
 * The app is one closure, so its state (the current question) is private. To know the right answer we wrap each
 * skill's generator after the page loads and remember the question it made last. Nothing in the app changes for this.
 * Randomness is seeded and the clock starts at a fixed date, so a failure can be replayed (SEED=n node tests/browser/run.js).
 */
'use strict';
const assert = require('assert');
const fs = require('fs');

const START_TIME = '2026-12-02T12:00:00'; // a Wednesday in the autumn term; the clock then runs normally from here
const SEED = Number(process.env.SEED) || 20261202;

const seedScript = (seed) => `(function () {
  let a = ${seed} >>> 0;
  Math.random = function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
})();`;

/* Open a fresh page in its own browser context (so each test starts with empty storage).
 * opts: viewport, storage ({ key: value } written before the app first runs), reducedMotion,
 * touch (a phone or tablet: touch screen, coarse pointer), colorScheme ('light' or 'dark': what the device asks for),
 * serviceWorkers ('block' to stop the offline worker registering, for tests that pretend to be another host) */
async function openPage(browser, opts) {
  opts = opts || {};
  const ctx = await browser.newContext({
    viewport: opts.viewport || { width: 1280, height: 800 },
    acceptDownloads: true,
    reducedMotion: opts.reducedMotion || 'no-preference',
    serviceWorkers: opts.serviceWorkers || 'allow',
    colorScheme: opts.colorScheme || 'light', // the device's light/dark setting
    hasTouch: !!opts.touch,
    isMobile: !!opts.touch,
    locale: 'en-GB',
    timezoneId: 'Europe/London',
  });
  const page = await ctx.newPage();
  page.errors = [];
  page.dialogs = [];
  page.dialogAnswer = true; // what to do with confirm() boxes; a test can set it to false
  page.on('pageerror', (e) => page.errors.push('page error: ' + e.message));
  // WebKit will not fetch the web manifest for a page opened from a file (a CORS rule for file: pages). Harmless: the site
  // works and installing needs https anyway, so this is not counted as an error. Only that one case is ignored.
  const manifestOnFile = (url) => /^file:/.test(page.url()) && /manifest\.webmanifest/.test(url || '');
  page.on('console', (m) => { if (m.type() === 'error' && !(/Origin null is not allowed/.test(m.text()) && /^file:/.test(page.url()))) page.errors.push('console.error: ' + m.text()); });
  page.on('requestfailed', (r) => { if (!manifestOnFile(r.url())) page.errors.push('request failed: ' + r.url()); });
  page.on('dialog', (d) => { page.dialogs.push(d.message()); (page.dialogAnswer ? d.accept() : d.dismiss()).catch(() => {}); });
  await page.clock.install({ time: new Date(START_TIME) });
  await ctx.addInitScript(seedScript(SEED));
  if (opts.storage) {
    // only on the first load of the tab, so a later reload keeps whatever the app saved in the meantime
    await ctx.addInitScript((items) => {
      try { if (!sessionStorage.getItem('__seeded')) { sessionStorage.setItem('__seeded', '1'); Object.keys(items).forEach((k) => localStorage.setItem(k, items[k])); } } catch (e) { /* ignore */ }
    }, opts.storage);
  }
  return page;
}

/* Load the app and wrap the generators so tests can read the question on screen. */
async function load(page, url) {
  await page.goto(url);
  await page.waitForSelector('#app .welcome');
  await instrument(page);
}
async function reload(page) {
  await page.reload();
  await page.waitForSelector('#app .welcome');
  await instrument(page);
}
function instrument(page) {
  return page.evaluate(() => {
    window.Maths.topics.forEach((t) => t.skills.forEach((s) => {
      const gen = s.gen;
      s.gen = function () { const q = gen.apply(this, arguments); window.__q = q; return q; };
    }));
  });
}

/* The question the app is showing (as last generated), reduced to plain data */
function currentQuestion(page) {
  return page.evaluate(() => { const q = window.__q; return q && { kind: q.kind, answer: q.answer, prompt: q.prompt, skill: q.skill, lvl: q.lvl, op: q.op || null, opWhy: q.opWhy || null, meta: q.meta || null }; });
}

/* A wrong answer that is still written the way the question asks for it. (Typing letters into a number question is not
 * marked wrong, it is sent back to be written again, so a test that wants a mark of "wrong" must type a real wrong answer.) */
function wrongFor(q) {
  const a = String(q.answer);
  if (q.kind === 'number' || q.kind === 'money') return String(Number(a) + 1);
  if (q.kind === 'fraction') return '99/100';
  if (q.kind === 'coords') return '99, 99';
  if (q.kind === 'time') return /(am|pm)$/i.test(a) ? '4:56am' : '04:56';
  return 'zzz';
}

/* Answer the question on screen, right or wrong, and wait for the feedback. Returns the question.
 * A word problem has an operation step first: by default the right operation is chosen, so "right" means the
 * whole question is right. opts.wrongOp chooses a wrong operation instead (the question is then wrong whatever is typed). */
async function answer(page, right, opts) {
  opts = opts || {};
  const q = await currentQuestion(page);
  const shown = await page.$eval('.prompt', (el) => el.innerHTML);
  assert.strictEqual(shown, q.prompt, 'the question on screen should be the one the generator just made');
  if (q.op && (await page.locator('#opStep').count())) {
    const sym = opts.wrongOp ? ['+', '\u2212', '\u00d7', '\u00f7'].find((o) => o !== q.op) : q.op;
    await page.click('#opStep [data-op="' + sym + '"]');
    await page.waitForFunction(() => !document.getElementById('a').disabled);
  }
  await page.fill('#a', right ? String(q.answer) : wrongFor(q));
  await page.click('#check');
  await page.waitForSelector(right && !opts.wrongOp ? '#fb .fb.ok' : '#fb .fb.bad');
  return q;
}

/* Play a round of ten: pattern is an array of true/false (right/wrong). Wrong answers are skipped past (no similar question). */
async function playRound(page, pattern) {
  for (let i = 0; i < pattern.length; i++) {
    await answer(page, pattern[i]);
    await page.click('#next');
  }
  await page.waitForSelector('.result');
}

/* Text of an element once it exists */
async function text(page, sel) { return (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim(); }

/* The "learner has just landed on the home screen and been asked their name" shortcut */
async function nameIs(page, name) {
  await page.fill('#nm', name);
  await page.click('#nameForm button[type=submit]');
  await page.click('#charStart'); // a new learner makes her character first
  await page.waitForSelector('.welcome h1:has-text("Hi ' + name + '")');
}

/* Open the 25-question check: Times tables in the menu, then its Times tables check button */
async function goMtc(page) { await goNav(page, 'Times tables'); await page.click('#checkGo'); await page.waitForSelector('#mtcPractice'); }

/* Is the sidebar actually on screen? (On a phone it slides in from the left, so "visible" in the DOM is not enough.) */
async function navShown(page) {
  const box = await page.locator('#nav').boundingBox();
  const vw = page.viewportSize().width;
  return !!box && box.width > 0 && box.x + box.width > 1 && box.x < vw - 1;
}
async function openNav(page) { if (!(await navShown(page))) await page.click('#menuBtn'); }

/* Click a sidebar item by its label (on a phone, open the menu first) */
async function goNav(page, label) {
  await openNav(page);
  await page.locator('#nav .nitem', { hasText: label }).first().click();
  await settleNav(page);
}
/* On a phone the menu slides away after a choice; wait until it has gone so the next click is not aimed at a moving target */
async function settleNav(page) {
  if (await page.locator('#menuBtn').isVisible()) await page.waitForFunction(() => document.getElementById('nav').getBoundingClientRect().right <= 1);
}
/* Open the Parent view, and then one of its tabs ('progress' opens first by itself; 'skills' and 'settings' are one click away) */
async function goParent(page, tab) {
  await goNav(page, 'Parent view');
  if (tab) await parentTab(page, tab);
}
async function parentTab(page, tab) {
  await page.click('#ptab-' + tab);
  await page.waitForSelector('#ppanel-' + tab + ':not([hidden])');
}
/* The learner button at the bottom of the sidebar (opens the "Who's practising?" screen) */
async function goLearners(page) {
  await openNav(page);
  await page.click('#nav .nme');
  await page.waitForSelector('[data-learner]');
  await settleNav(page);
}

/* All skills as [{ id, name, topic }] straight from the app's data */
function allSkills(page) {
  return page.evaluate(() => window.Maths.topics.flatMap((t) => t.skills.map((s) => ({ id: s.id, name: s.name, topic: t.id }))));
}

/* A saved learner in the app's storage format; the app fills in everything not given */
function seedDB(profile) {
  const id = 'pseed1';
  return JSON.stringify({ v: 2, current: id, order: [id], profiles: { [id]: profile }, prefs: { navCollapsed: false, workings: false, paper: 'grid' }, flags: [] });
}


/* Text on screen that is hard to read: below WCAG AA (4.5:1, or 3:1 for large text) against the colour behind it.
 * Emoji are skipped (they carry their own colours), and so is anything inside a picture (the character art). */
function lowContrast(page, scope) {
  return page.evaluate((scope) => {
    const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)|color\(srgb ([^)]+)\)/); if (!m) return null; if (m[2]) { const q = m[2].split(/[ \/]+/).map(Number); return { r: q[0] * 255, g: q[1] * 255, b: q[2] * 255, a: q[3] === undefined ? 1 : q[3] }; } const p = m[1].split(/[ ,\/]+/).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] === undefined ? 1 : p[3] }; };
    const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
    const bgOf = (el) => {
      const layers = [];
      for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) { layers.push(c); if (c.a === 1) break; } }
      let base = parse(getComputedStyle(document.body).backgroundColor) || { r: 255, g: 255, b: 255, a: 1 };
      for (const c of layers.reverse()) base = { r: c.r * c.a + base.r * (1 - c.a), g: c.g * c.a + base.g * (1 - c.a), b: c.b * c.a + base.b * (1 - c.a), a: 1 };
      return base;
    };
    const out = [];
    document.querySelectorAll(scope || '#app *, #nav *').forEach((el) => {
      const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
      if (!own || !/[\p{L}\p{N}]/u.test(own.replace(/\p{Extended_Pictographic}|\uFE0F/gu, ''))) return;
      if (el.closest('svg, .avsvg, canvas')) return;
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity === 0) return;
      let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity; if (op < 0.99) return; // dimmed on purpose (locked items)
      const fg = parse(cs.color), bg = bgOf(el); if (!fg) return;
      const mix = { r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a) };
      const a = lum(mix), b = lum(bg), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const size = parseFloat(cs.fontSize), large = size >= 24 || (size >= 18.66 && +cs.fontWeight >= 700);
      if (ratio < (large ? 3 : 4.5)) out.push((el.className || el.tagName) + ' "' + own.slice(0, 30) + '" ' + ratio.toFixed(2) + ':1 (' + cs.color + ' on ' + cs.backgroundColor + ')');
    });
    return out;
  }, scope);
}

/* Accessibility problems on the screen as it is now, found by axe-core (the engine behind most accessibility checkers), against
 * WCAG 2.x levels A and AA. axe is run inside the page through the browser's own protocol, so the site's strict
 * Content-Security-Policy is not weakened for it. Returns [{ rule, impact, where, help }], one per element. */
const AXE_SRC = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
async function axeViolations(page, opts) {
  opts = opts || {};
  if (!(await page.evaluate(() => !!window.axe))) await page.evaluate(AXE_SRC);
  return page.evaluate(async ([tags, scope, skip]) => {
    const r = await window.axe.run(scope ? document.querySelector(scope) : document, { runOnly: { type: 'tag', values: tags }, rules: Object.fromEntries(skip.map((id) => [id, { enabled: false }])), resultTypes: ['violations'] });
    return r.violations.flatMap((v) => v.nodes.map((n) => ({ rule: v.id, impact: v.impact, where: n.target.join(' '), help: v.help })));
  }, [AXE_TAGS, opts.scope || null, opts.skip || []]);
}

/* Anything the app wrote into the page that looks like a bug rather than content */
const BAD_TEXT = /\bundefined\b|\bNaN\b|\[object |\bnull\b|Infinity/;

module.exports = { START_TIME, SEED, openPage, load, reload, currentQuestion, wrongFor, answer, playRound, text, nameIs, navShown, goNav, goParent, parentTab, goMtc, goLearners, allSkills, seedDB, lowContrast, axeViolations, BAD_TEXT };
