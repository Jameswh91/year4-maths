/* Appearance: dark mode (automatic, or chosen), text size and the easy-read font. Saved on the device, applied before the
   page paints, readable in both themes, and print stays light. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const theme = (page) => page.evaluate(() => document.documentElement.dataset.theme);
const bodyBg = (page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const barColour = (page) => page.evaluate(() => document.querySelector('meta[name="theme-color"]').content);
const openParent = async (page) => { await page.evaluate(() => document.querySelector('#nav [data-go="parent"]').click()); await page.waitForSelector('#appearancePanel'); };
const choose = (page, key, value) => page.click('[data-appearance="' + key + '"][data-value="' + value + '"]');
const pressed = (page, key, value) => page.getAttribute('[data-appearance="' + key + '"][data-value="' + value + '"]', 'aria-pressed');

module.exports = (test) => {
  test('automatic: follows the device, and follows it when it changes', async ({ open, url }) => {
    const page = await open({ colorScheme: 'dark' });
    await H.load(page, url);
    assert.strictEqual(await theme(page), 'dark');
    assert.strictEqual(await bodyBg(page), 'rgb(14, 19, 34)');
    assert.strictEqual(await barColour(page), '#0e1322', 'the browser toolbar colour follows too');
    await page.emulateMedia({ colorScheme: 'light' });
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'light', null, { timeout: 5000 }).catch(() => {});
    assert.strictEqual(await theme(page), 'light', 'switches live when the device does');
    assert.strictEqual(await barColour(page), '#4263eb');
    assert.strictEqual(await bodyBg(page), 'rgb(246, 247, 251)');
  });

  test('a chosen theme beats the device, survives a reload, and is set before the app runs', async ({ open, url }) => {
    const page = await open({ colorScheme: 'light' });
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await openParent(page);
    assert.strictEqual(await pressed(page, 'theme', 'auto'), 'true', 'Automatic is the default');
    await choose(page, 'theme', 'dark');
    assert.strictEqual(await theme(page), 'dark');
    assert.strictEqual(await pressed(page, 'theme', 'dark'), 'true');
    assert.strictEqual(await pressed(page, 'theme', 'auto'), 'false');
    await H.reload(page);
    assert.strictEqual(await theme(page), 'dark', 'still dark after a reload, whatever the device says');
    // no flash: theme.js runs in <head>, so the very first paint is already dark
    await page.addInitScript(() => { window.__firstTheme = null; document.addEventListener('DOMContentLoaded', () => { window.__firstTheme = document.documentElement.dataset.theme; }); });
    await page.reload(); await page.waitForSelector('#app .welcome');
    assert.strictEqual(await page.evaluate(() => window.__firstTheme), 'dark');
    await openParent(page);
    await choose(page, 'theme', 'light');
    assert.strictEqual(await theme(page), 'light');
  });

  test('the menu toggle flips light and dark, says what it will do, and the Parent view stays in step', async ({ open, url }) => {
    const page = await open({ colorScheme: 'light', viewport: { width: 1280, height: 800 } });
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    const tip = () => page.getAttribute('#nav [data-act="theme"]', 'aria-label');
    assert.strictEqual(await tip(), 'Switch to dark mode');
    await page.click('#nav [data-act="theme"]');
    assert.strictEqual(await theme(page), 'dark');
    assert.strictEqual(await tip(), 'Switch to light mode');
    await openParent(page);
    assert.strictEqual(await pressed(page, 'theme', 'dark'), 'true', 'the Parent view shows the toggle’s choice');
    await page.click('#nav [data-act="theme"]');
    assert.strictEqual(await theme(page), 'light');
    assert.strictEqual(await pressed(page, 'theme', 'light'), 'true', 'and updates while it is open');
  });

  test('the menu still fits without scrolling at laptop height, in both themes', async ({ open, url }) => {
    for (const colorScheme of ['light', 'dark']) {
      const page = await open({ colorScheme, viewport: { width: 1280, height: 720 } });
      await H.load(page, url);
      await H.nameIs(page, 'Mia');
      const fits = await page.evaluate(() => { const n = document.getElementById('nav'); return n.scrollHeight <= n.clientHeight + 1; });
      assert.ok(fits, 'the sidebar scrolls at 1280x720 (' + colorScheme + ')');
    }
  });

  // Every screen a child or parent reads, in both themes: nothing below WCAG AA.
  for (const colorScheme of ['light', 'dark']) {
    test('text is readable (WCAG AA contrast) on every main screen: ' + colorScheme, async ({ open, url }) => {
      const prof = { name: 'Mia', skills: {}, stars: 40, coins: 120 };
      const page = await open({ colorScheme, storage: { 'y4maths.v2': H.seedDB(prof) } });
      await H.load(page, url);
      const bad = [];
      const scan = async (where) => { for (const m of await H.lowContrast(page)) bad.push(where + ': ' + m); };
      const go = async (g) => { await page.evaluate((g) => document.querySelector('#nav [data-go="' + g + '"]').click(), g); await page.waitForTimeout(150); };
      await scan('home');
      for (const g of ['today', 'diag', 'mtc', 'trophies', 'shop', 'parent', 'profiles']) { await go(g); await scan(g); }
      await go('parent'); await page.click('#pvJourney'); await page.waitForTimeout(150); await scan('journey');
      await go('home'); await page.click('.card[data-topic="fractions"]'); await page.waitForSelector('#go'); await scan('topic page');
      await page.click('#go'); await scan('question');
      await H.answer(page, false); await scan('feedback after a wrong answer');
      await page.click('#quit').catch(() => {});
      assert.deepStrictEqual(bad, [], 'low contrast text:\n    ' + bad.join('\n    '));
    });

    // The Parent view looks different once a learner has practised: accuracy pills (green / amber / red), status pills, "Practise weak spots"
    test('text is readable (WCAG AA contrast) in the Parent view for a learner with practice data: ' + colorScheme, async ({ open, url }) => {
      const page = await open({ colorScheme });
      await H.load(page, url);
      const all = await H.allSkills(page);
      const topic = all[0].topic, [A, B, C, D] = all.filter((s) => s.topic === topic).slice(0, 4);
      const prof = {
        name: 'Mia', stars: 40, coins: 120,
        skills: {
          [A.id]: { lvl: 2, n: 12, c: 12, streak: 6, recent: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1] }, // 100%: green
          [B.id]: { lvl: 1, n: 8, c: 6, streak: 1, recent: [1, 1, 0, 1, 1, 1, 0, 1] },          // amber
          [C.id]: { lvl: 1, n: 8, c: 2, streak: 0, recent: [0, 0, 0, 1, 0, 0, 1, 0] },          // 25%: red
          [D.id]: { lvl: 1, n: 3, c: 0, streak: 0, recent: [0, 0, 0] },                          // 0%: red, and a weak spot
        },
      };
      await page.evaluate(([db]) => localStorage.setItem('y4maths.v2', db), [H.seedDB(prof)]);
      await H.reload(page);
      const bad = [];
      const scan = async (where) => { for (const m of await H.lowContrast(page)) bad.push(where + ': ' + m); };
      await page.evaluate(() => document.querySelector('#nav [data-go="parent"]').click());
      await page.waitForSelector('#appearancePanel');
      await scan('parent view');
      for (const cls of ['.pill.g', '.pill.r', '.btn.alt']) assert.ok(await page.locator('#app ' + cls).count() > 0, 'the seeded learner shows ' + cls + ' (otherwise this scan proves nothing)');
      await page.click('#pvJourney'); await page.waitForSelector('#journeyHero'); await scan('journey');
      assert.deepStrictEqual(bad, [], 'low contrast text:\n    ' + bad.join('\n    '));
    });
  }

  test('text size: Large and Larger scale the page and nothing runs off a small phone', async ({ open, url }) => {
    const page = await open({ viewport: { width: 320, height: 640 } });
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    const px = () => page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize));
    const base = await px();
    await openParent(page);
    await choose(page, 'textSize', 'large');
    assert.ok(Math.abs(await px() / base - 1.15) < 0.02, 'Large is about 15% bigger');
    await choose(page, 'textSize', 'larger');
    assert.ok(Math.abs(await px() / base - 1.3) < 0.02, 'Larger is about 30% bigger');
    // The page must not scroll sideways, and nothing may poke out of its own box (Safari counts that as page overflow; Chrome lets it slide)
    const noSideways = async (where) => {
      const o = await page.evaluate(() => ({
        w: document.documentElement.scrollWidth, i: window.innerWidth,
        pokes: [...document.querySelectorAll('#app *')].filter((e) => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'visible' && !e.closest('table, .vh') && !e.matches('.qhead')) // .qhead: the Report button's padding is pulled into the card's padding on purpose
          .map((e) => e.tagName.toLowerCase() + '.' + e.className).slice(0, 5),
      }));
      assert.ok(o.w <= o.i, where + ' scrolls sideways at Larger text (' + o.w + ' > ' + o.i + ')');
      assert.deepStrictEqual(o.pokes, [], where + ': content pokes out of its box at Larger text');
    };
    await noSideways('parent view');
    await H.goNav(page, 'Home'); await noSideways('home');
    await page.click('.card[data-topic="geometry"]'); await noSideways('topic page');
    await page.click('#go'); await noSideways('question');
    await H.reload(page);
    assert.ok(Math.abs(await px() / base - 1.3) < 0.02, 'kept after a reload');
  });

  test('easy-read font: loaded only when switched on, used everywhere, kept after a reload', async ({ open, url }) => {
    const page = await open();
    const requested = [];
    page.on('request', (r) => requested.push(r.url()));
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    assert.ok(!requested.some((u) => /font-readable/.test(u)), 'not downloaded for everyone');
    const family = () => page.evaluate(() => getComputedStyle(document.querySelector('#app h1, #app h2')).fontFamily);
    assert.match(await family(), /^Figtree/);
    await openParent(page);
    await choose(page, 'font', 'readable');
    // fonts.check() is also true when the font is not declared yet, so wait for the stylesheet itself, then for the font
    const loaded = () => page.evaluate(async () => { await new Promise((ok) => { const t = setInterval(() => { const l = document.getElementById('fontReadable'); if (l && l.sheet) { clearInterval(t); ok(); } }, 20); }); await Promise.all([document.fonts.load('16px "Atkinson Hyperlegible"'), document.fonts.load('700 16px "Atkinson Hyperlegible"')]); return document.fonts.check('700 16px "Atkinson Hyperlegible"'); });
    assert.ok(await loaded(), 'the font file loads');
    assert.match(await family(), /^"?Atkinson Hyperlegible/);
    await H.reload(page);
    assert.ok(await loaded(), 'and again after a reload');
    assert.match(await family(), /^"?Atkinson Hyperlegible/, 'kept after a reload');
    await openParent(page);
    await choose(page, 'font', 'default');
    assert.match(await family(), /^Figtree/);
  });

  test('print is always light, even in dark mode (and the printed report keeps its own white page on screen)', async ({ open, url }) => {
    const page = await open({ colorScheme: 'dark' });
    await H.load(page, url);
    assert.strictEqual(await theme(page), 'dark');
    await page.emulateMedia({ media: 'print' });
    assert.strictEqual(await bodyBg(page), 'rgb(255, 255, 255)');
    const ink = await page.evaluate(() => getComputedStyle(document.body).color);
    assert.strictEqual(ink, 'rgb(23, 32, 51)', 'dark text on white paper');
    await page.emulateMedia({ media: 'screen' });
    assert.strictEqual(await bodyBg(page), 'rgb(14, 19, 34)');
  });

  test('settings are in backups and a bad saved value falls back to the defaults', async ({ open, url }) => {
    const db = JSON.parse(H.seedDB({ name: 'Mia', skills: {} }));
    db.prefs.theme = 'purple'; db.prefs.textSize = 'huge'; db.prefs.font = 'comic';
    const page = await open({ storage: { 'y4maths.v2': JSON.stringify(db) } });
    await H.load(page, url);
    const attrs = await page.evaluate(() => ({ t: document.documentElement.dataset.theme, s: document.documentElement.dataset.size, f: document.documentElement.dataset.font }));
    assert.deepStrictEqual(attrs, { t: 'light', s: 'normal', f: 'default' });
  });
};
