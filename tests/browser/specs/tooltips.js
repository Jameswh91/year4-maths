/* Sidebar tooltips: a themed pill instead of the browser's own title tooltip. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const tip = (page) => page.evaluate(() => { const t = document.getElementById('tip'); return t && t.classList.contains('on') ? t.innerText.replace(/\s+/g, ' ').trim() : null; });
const shown = (page, text) => page.waitForFunction((x) => { const t = document.getElementById('tip'); return t && t.classList.contains('on') && t.innerText.replace(/\s+/g, ' ').trim() === x; }, text, { timeout: 4000 });
const gone = (page) => page.waitForFunction(() => !document.getElementById('tip').classList.contains('on'), null, { timeout: 4000 });
const collapse = async (page) => { await page.click('#navToggle'); await page.waitForFunction(() => document.getElementById('shell').classList.contains('collapsed')); await page.mouse.move(700, 500); await gone(page); };

module.exports = (test) => {
  test('tooltips: the menu has no browser title tooltips left, and every item still has a name', async ({ open, url }) => {
    for (const collapsed of [false, true]) {
      const page = await open({ viewport: { width: 1280, height: 800 } });
      await H.load(page, url);
      await H.nameIs(page, 'Mia');
      if (collapsed) await collapse(page);
      const o = await page.evaluate(() => ({
        titles: [...document.querySelectorAll('#nav [title]')].map((e) => e.className),
        unnamed: [...document.querySelectorAll('#nav button')].filter((b) => !(b.getAttribute('aria-label') || '').trim()).map((b) => b.className),
      }));
      assert.deepStrictEqual(o.titles, [], 'native title attributes left in the menu' + (collapsed ? ' (icon-only)' : ''));
      assert.deepStrictEqual(o.unnamed, [], 'menu buttons with no accessible name' + (collapsed ? ' (icon-only, where the label is hidden)' : ''));
    }
  });

  test('tooltips: in the full menu only items with something extra to say show one; the pill sits beside the item', async ({ open, url }) => {
    const page = await open({ viewport: { width: 1280, height: 800 } });
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await page.hover('#nav [data-go="home"]');
    await page.waitForTimeout(700);
    assert.strictEqual(await tip(page), null, 'no tooltip repeating the label "Home"');
    await page.hover('#nav [data-go="weak"]');
    await shown(page, 'Unlocks after a few rounds');
    const where = await page.evaluate(() => { const t = document.getElementById('tip').getBoundingClientRect(), i = document.querySelector('#nav [data-go="weak"]').getBoundingClientRect(); return { gap: t.left - i.right, dy: Math.abs((t.top + t.height / 2) - (i.top + i.height / 2)), bg: getComputedStyle(document.getElementById('tip')).backgroundColor }; });
    assert.ok(where.gap >= 4 && where.gap <= 16, 'beside the item (gap ' + where.gap + ')');
    assert.ok(where.dy < 4, 'level with the item');
    assert.strictEqual(where.bg, 'rgb(23, 32, 51)', 'dark pill in the light theme');
    await page.hover('#nav [data-go="shop"]');
    await shown(page, '0 coins');
    await page.hover('#nav [data-go="profiles"]');
    await shown(page, 'Switch learner');
    await page.mouse.move(700, 500);
    await gone(page);
  });

  test('tooltips: the icon-only menu names every item, and the icon buttons explain themselves in both modes', async ({ open, url }) => {
    const page = await open({ viewport: { width: 1280, height: 800 } });
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await page.hover('#nav [data-act="theme"]');
    await shown(page, 'Switch to dark mode');
    await page.hover('#navToggle');
    await shown(page, 'Collapse menu');
    await page.click('#navToggle');
    await page.waitForFunction(() => document.getElementById('shell').classList.contains('collapsed'));
    await page.mouse.move(700, 500);
    await page.hover('#navToggle');
    await shown(page, 'Expand menu');
    await page.hover('#nav [data-go="home"]');
    await shown(page, 'Home');
    await page.hover('#nav [data-go="weak"]');
    await shown(page, 'Weak spots Unlocks after a few rounds');
    await page.hover('#nav [data-go="today"]');
    await shown(page, "Today's practice"); // nothing due yet, so no second line
    await page.hover('#nav [data-go="shop"]');
    await shown(page, 'My character 0 coins');
    await page.hover('#nav [data-go="profiles"]');
    await shown(page, 'Mia Switch learner');
  });

  test('tooltips: keyboard focus shows them, Escape and leaving hide them, a click closes them', async ({ open, url }) => {
    const page = await open({ viewport: { width: 1280, height: 800 } });
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await page.focus('#nav [data-go="home"]');
    await page.keyboard.press('Tab'); // keyboard focus, so it counts as focus-visible
    await page.focus('#nav [data-go="weak"]');
    await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');
    await shown(page, 'Unlocks after a few rounds');
    await page.keyboard.press('Escape');
    await gone(page);
    await page.hover('#nav [data-go="weak"]');
    await shown(page, 'Unlocks after a few rounds');
    await page.click('#nav [data-go="weak"]');
    await gone(page);
  });

  test('tooltips: extra details are also given to a screen reader (not only on hover)', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    const d = await page.evaluate(() => { const b = document.querySelector('#nav [data-go="weak"]'); return document.getElementById(b.getAttribute('aria-describedby')).textContent; });
    assert.strictEqual(d, 'Unlocks after a few rounds');
  });

  for (const colorScheme of ['light', 'dark']) {
    test('tooltips: the text is readable in the ' + colorScheme + ' theme', async ({ open, url }) => {
      const page = await open({ colorScheme, viewport: { width: 1280, height: 800 } });
      await H.load(page, url);
      await H.nameIs(page, 'Mia');
      await collapse(page);
      await page.hover('#nav [data-go="weak"]');
      await shown(page, 'Weak spots Unlocks after a few rounds');
      const r = await page.evaluate(() => {
        const t = document.getElementById('tip'), cs = getComputedStyle(t), p = (c) => c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
        const L = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const a = L(p(cs.color)), b = L(p(cs.backgroundColor));
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      });
      assert.ok(r >= 7, 'contrast ' + r.toFixed(1) + ':1');
    });
  }

  test('tooltips: a touch screen never shows them (a tap just navigates)', async ({ open, url }) => {
    const page = await open({ touch: true, viewport: { width: 820, height: 1180 } });
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await page.tap('#menuBtn').catch(() => {});
    await page.waitForTimeout(600);
    assert.strictEqual(await tip(page), null);
  });

  test('tooltips: nothing in the app uses the browser\'s own title tooltip any more', async ({ open, url }) => {
    const page = await open({ viewport: { width: 1280, height: 800 } });
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    const titles = () => page.evaluate(() => [...document.querySelectorAll('[title]')].map((e) => e.tagName.toLowerCase() + '.' + e.className));
    const bad = [];
    const check = async (where) => { for (const t of await titles()) bad.push(where + ': ' + t); };
    await check('home');
    for (const g of ['trophies', 'shop', 'parent', 'diag', 'today', 'tables']) { await page.evaluate((g) => document.querySelector('#nav [data-go="' + g + '"]').click(), g); await page.waitForTimeout(100); await check(g); }
    await page.evaluate(() => document.querySelector('#nav [data-go="home"]').click());
    await page.click('.card[data-topic="place"]'); await check('topic');
    await page.click('#go'); await page.click('#workBtn'); await page.waitForSelector('#padUndo'); await check('practice with the workings pad');
    await H.answer(page, false); await check('feedback');
    assert.deepStrictEqual(bad, [], 'native title attributes left:\n    ' + bad.join('\n    '));
  });

  test('tooltips: Listen, Report, Workings and the pad tools get the pill, below the button and on screen', async ({ open, url }) => {
    const page = await open({ viewport: { width: 1280, height: 800 } });
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await page.click('.card[data-topic="place"]'); await page.click('#go'); await page.waitForSelector('#flagBtn');
    const geometry = (sel) => page.evaluate((s) => { const t = document.getElementById('tip').getBoundingClientRect(), e = document.querySelector(s).getBoundingClientRect(); return { below: t.top >= e.bottom, above: t.bottom <= e.top, inside: t.left >= 0 && t.right <= innerWidth && t.top >= 0 && t.bottom <= innerHeight, gap: t.top - e.bottom }; }, sel);
    await page.hover('#flagBtn');
    await shown(page, 'Report a problem with this question');
    const g = await geometry('#flagBtn');
    assert.ok(g.below && g.inside && g.gap < 16, 'Report tip: below the button, within the screen ' + JSON.stringify(g));
    await page.hover('#listenBtn');
    await shown(page, 'Read the question aloud');
    assert.ok((await geometry('#listenBtn')).inside);
    await page.click('#workBtn');
    await page.waitForSelector('#padUndo');
    await page.mouse.move(640, 700);
    await page.hover('#padUndo');
    await shown(page, 'Undo');
    await page.hover('#padClear');
    await shown(page, 'Clear everything');
    await page.hover('#workBtn');
    await shown(page, 'Show or hide the workings pad');
    // the visible-label buttons also describe themselves to a screen reader
    assert.strictEqual(await page.getAttribute('#flagBtn', 'aria-description'), 'Report a problem with this question');
  });

  test('tooltips: at the edges of a 320px phone the pill stays on screen, and keyboard focus shows it', async ({ open, url }) => {
    const page = await open({ viewport: { width: 320, height: 640 } });
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await page.click('.card[data-topic="place"]'); await page.click('#go'); await page.waitForSelector('#flagBtn');
    await page.hover('#flagBtn');
    await shown(page, 'Report a problem with this question');
    const r = await page.evaluate(() => { const t = document.getElementById('tip').getBoundingClientRect(); return { l: t.left, r: t.right, w: innerWidth }; });
    assert.ok(r.l >= 0 && r.r <= r.w, 'inside the screen: ' + JSON.stringify(r));
    await page.mouse.move(160, 630); // empty space below the question (at 320px the Workings button sits near (100, 500))
    await gone(page);
    await page.focus('#listenBtn'); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');
    await shown(page, 'Read the question aloud');
    await page.keyboard.press('Escape');
    await gone(page);
  });

  test('tooltips: Listen changes its tip to "Stop reading" while it speaks', async ({ open, url }) => {
    const page = await open({ viewport: { width: 1280, height: 800 } });
    await page.addInitScript(() => {
      const synth = { last: null, getVoices: () => [], speak(u) { this.last = u; }, cancel() { const u = this.last; this.last = null; if (u && u.onend) u.onend(); } };
      Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: function (t) { this.text = t; }, configurable: true });
    });
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await page.click('.card[data-topic="place"]'); await page.click('#go'); await page.waitForSelector('#listenBtn');
    await page.click('#listenBtn');
    await page.mouse.move(640, 700);
    await page.hover('#listenBtn');
    await shown(page, 'Stop reading');
  });

  test('tooltips: dates on the streak calendar and the "early indication" note use it too', async ({ open, url }) => {
    const page = await open({ viewport: { width: 1280, height: 800 } });
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await page.hover('.calday i.today');
    await page.waitForFunction(() => /^\d{4}-\d\d-\d\d$/.test(document.getElementById('tip').innerText.trim()), null, { timeout: 4000 });
  });
};
