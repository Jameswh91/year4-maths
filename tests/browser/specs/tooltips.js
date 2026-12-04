/* Sidebar tooltips: a themed pill instead of the browser's own title tooltip. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const tip = (page) => page.evaluate(() => { const t = document.getElementById('navTip'); return t && t.classList.contains('on') ? t.innerText.replace(/\s+/g, ' ').trim() : null; });
const shown = (page, text) => page.waitForFunction((x) => { const t = document.getElementById('navTip'); return t && t.classList.contains('on') && t.innerText.replace(/\s+/g, ' ').trim() === x; }, text, { timeout: 4000 });
const gone = (page) => page.waitForFunction(() => !document.getElementById('navTip').classList.contains('on'), null, { timeout: 4000 });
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
    const where = await page.evaluate(() => { const t = document.getElementById('navTip').getBoundingClientRect(), i = document.querySelector('#nav [data-go="weak"]').getBoundingClientRect(); return { gap: t.left - i.right, dy: Math.abs((t.top + t.height / 2) - (i.top + i.height / 2)), bg: getComputedStyle(document.getElementById('navTip')).backgroundColor }; });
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
        const t = document.getElementById('navTip'), cs = getComputedStyle(t), p = (c) => c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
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
};
