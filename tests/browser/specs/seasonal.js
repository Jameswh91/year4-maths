/* Seasonal items: sold all year in the Seasonal tab, with the seasons that are on now first and labelled. They are bought, worn,
   saved for and swapped like anything else. The test clock starts on 2 December, so winter and Christmas are on. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const prof = (extra) => ({ name: 'Mia', skills: {}, badges: { 'first-steps': 1 }, stars: 5, coins: 100, earned: 100, ...extra });
const withProf = (extra) => ({ 'y4maths.v2': H.seedDB(prof(extra)) });
const me = (page) => page.evaluate(() => { const d = JSON.parse(localStorage.getItem('y4maths.v2')); return d.profiles[d.current]; });
const toSeasonal = async (page) => { await page.click('#meGo'); await page.waitForSelector('.shop'); await page.click('[data-tab="season"]'); };
const headings = (page) => page.locator('#shopRoot h3.season').allInnerTexts().then((a) => a.map((t) => t.replace(/\s+/g, ' ').trim()));

module.exports = (test) => {
  test('seasonal: the shop has a Seasonal tab with all 14 items, grouped by season', async ({ open, url }) => {
    const page = await open({ storage: withProf() });
    await H.load(page, url);
    await toSeasonal(page);
    assert.strictEqual(await page.getAttribute('[data-tab="season"]', 'aria-pressed'), 'true');
    assert.strictEqual(await page.locator('#shopRoot .shopitem').count(), 14);
    assert.strictEqual((await headings(page)).length, 7, 'seven groups');
    for (const id of ['hat-santa', 'top-jumper', 'hat-witch', 'bg-haunted', 'hat-bunny', 'top-egg', 'hat-flowers', 'bg-blossom', 'gl-heart', 'bg-sunset', 'hat-leaf', 'bg-leaves', 'hat-bobble', 'bg-snow']) {
      assert.strictEqual(await page.locator('[data-item="' + id + '"]').count(), 1, id);
    }
  });

  test('seasonal: the seasons that are on now come first and say so, the rest follow without the label', async ({ open, url }) => {
    const page = await open({ storage: withProf() });
    await H.load(page, url);
    await toSeasonal(page);
    const h = await headings(page);
    assert.ok(h.slice(0, 2).every((t) => /In season now/.test(t)) && h.slice(0, 2).some((t) => /Christmas/.test(t)) && h.slice(0, 2).some((t) => /Winter/.test(t)), h.join(' | '));
    assert.ok(h.slice(2).every((t) => !/In season now/.test(t)), 'the others carry no label: ' + h.join(' | '));
    assert.strictEqual(await page.locator('.seasonnow').count(), 2);
  });

  test('seasonal: in July the summer things come first, and everything is still for sale', async ({ open, url }) => {
    const page = await open({ storage: withProf() });
    await H.load(page, url);
    await page.clock.setSystemTime(new Date('2026-07-10T12:00:00'));
    await toSeasonal(page);
    const h = await headings(page);
    assert.match(h[0], /Summer In season now/);
    assert.strictEqual(await page.locator('.seasonnow').count(), 1);
    assert.strictEqual(await page.locator('#shopRoot .shopitem').count(), 14, 'Christmas things are still there in July');
  });

  test('seasonal: try one on, buy it, and it is worn and kept; it also shows in its own slot tab', async ({ open, url }) => {
    const page = await open({ storage: withProf() });
    await H.load(page, url);
    await toSeasonal(page);
    await page.click('[data-item="hat-santa"]');
    assert.match(await H.text(page, '.shopact'), /Santa hat/);
    assert.strictEqual((await me(page)).avatar.worn.hat, null, 'only trying it on');
    await page.click('#shopBuy');
    const p = await me(page);
    assert.strictEqual(p.avatar.worn.hat, 'hat-santa');
    assert.deepStrictEqual(p.avatar.owned, ['hat-santa']);
    assert.strictEqual(p.coins, 60);
    assert.match(await H.text(page, '[data-item="hat-santa"]'), /Wearing/);
    await page.click('[data-tab="hat"]');
    assert.match(await H.text(page, '[data-item="hat-santa"]'), /Wearing/, 'she can swap it from the Hats tab');
    assert.strictEqual(await page.locator('[data-item="hat-witch"]').count(), 0, 'but ones she has not bought are only sold in Seasonal');
    await page.click('[data-item="hat-cap"]');
    await page.click('#shopBuy');
    assert.strictEqual((await me(page)).avatar.worn.hat, 'hat-cap');
    await page.click('[data-item="hat-santa"]');
    await page.click('#shopWear');
    assert.strictEqual((await me(page)).avatar.worn.hat, 'hat-santa', 'swapped back');
  });

  test('seasonal: a seasonal hat can be taken off from the Seasonal tab', async ({ open, url }) => {
    const page = await open({ storage: withProf({ coins: 100, avatar: { look: { skin: 1, hair: 1, style: 0, face: 0, body: 1 }, owned: ['hat-bunny'], worn: { hat: 'hat-bunny' } } }) });
    await H.load(page, url);
    await toSeasonal(page);
    await page.click('[data-item="hat-bunny"]');
    await page.click('#shopOff');
    assert.strictEqual((await me(page)).avatar.worn.hat, null);
  });

  test('seasonal: a dear one can be saved for, and "See it" opens the Seasonal tab on it', async ({ open, url }) => {
    const page = await open({ storage: withProf({ coins: 10, earned: 10 }) });
    await H.load(page, url);
    await toSeasonal(page);
    await page.click('[data-item="hat-witch"]');
    await page.click('#shopGoal');
    assert.match(await H.text(page, '#goalCard'), /Saving for: Witch hat/);
    await page.click('[data-tab="me"]');
    await page.click('#goalSee');
    assert.strictEqual(await page.getAttribute('[data-tab="season"]', 'aria-pressed'), 'true', 'back on the Seasonal tab');
    assert.strictEqual(await page.getAttribute('[data-item="hat-witch"]', 'aria-pressed'), 'true');
    // and from the home screen
    await page.click('#back');
    await page.waitForSelector('#goalGo');
    await page.click('#goalGo');
    assert.strictEqual(await page.getAttribute('[data-tab="season"]', 'aria-pressed'), 'true');
    assert.strictEqual(await page.getAttribute('[data-item="hat-witch"]', 'aria-pressed'), 'true');
  });

  test('seasonal: the first-time "make your character" screen has no tabs and no seasonal items', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await page.fill('#nm', 'Mia');
    await page.click('#nameForm button[type=submit]');
    await page.waitForSelector('#charStart');
    assert.strictEqual(await page.locator('[data-tab="season"]').count(), 0);
    assert.strictEqual(await page.locator('[data-item]').count(), 0);
  });

  test('seasonal: the tab passes the accessibility and contrast scans in light and dark', async ({ open, url }) => {
    for (const theme of ['light', 'dark']) {
      const db = JSON.parse(H.seedDB(prof())); db.prefs.theme = theme;
      const page = await open({ storage: { 'y4maths.v2': JSON.stringify(db) } });
      await H.load(page, url);
      await toSeasonal(page);
      assert.deepStrictEqual(await H.axeViolations(page), [], theme);
      assert.deepStrictEqual(await H.lowContrast(page), [], theme + ' contrast');
    }
  });

  test('seasonal: a backup keeps what she bought and what she wears', async ({ open, url }) => {
    const page = await open({ storage: withProf({ avatar: { look: { skin: 1, hair: 1, style: 0, face: 0, body: 1 }, owned: ['top-jumper', 'bg-snow'], worn: { top: 'top-jumper', bg: 'bg-snow' } } }) });
    await H.load(page, url);
    await H.goParent(page, 'settings');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bkAll')]);
    const file = JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8'));
    assert.deepStrictEqual(file.learners[0].avatar.owned.sort(), ['bg-snow', 'top-jumper']);
    assert.strictEqual(file.learners[0].avatar.worn.top, 'top-jumper');
  });
};
