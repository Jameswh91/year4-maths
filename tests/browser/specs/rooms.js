/* Rooms: six whole rooms to stand in, sold in the Backgrounds tab under their own heading. They are backgrounds, so they are
   bought, worn, swapped, saved for and backed up like the sky and the meadow, and they work with her clothes and her pet. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const prof = (extra) => ({ name: 'Mia', skills: {}, badges: { 'first-steps': 1 }, stars: 5, coins: 200, earned: 200, ...extra });
const withProf = (extra) => ({ 'y4maths.v2': H.seedDB(prof(extra)) });
const me = (page) => page.evaluate(() => { const d = JSON.parse(localStorage.getItem('y4maths.v2')); return d.profiles[d.current]; });
const av = (owned, worn) => ({ look: { skin: 1, hair: 1, style: 0, face: 0, body: 1 }, owned, worn });
const toBg = async (page) => { await page.click('#meGo'); await page.waitForSelector('.shop'); await page.click('[data-tab="bg"]'); };
const ROOMS = ['bg-room-bedroom', 'bg-room-library', 'bg-room-studio', 'bg-room-treehouse', 'bg-room-spaceship', 'bg-room-castle'];

module.exports = (test) => {
  test('rooms: the Backgrounds tab has a Rooms heading with six rooms and their prices, after the sky and the others', async ({ open, url }) => {
    const page = await open({ storage: withProf() });
    await H.load(page, url);
    await toBg(page);
    assert.match(await H.text(page, '#shopRoot h3.season'), /^Rooms$/);
    const ids = await page.locator('#shopRoot .shopitem').evaluateAll((els) => els.map((e) => e.dataset.item));
    assert.deepStrictEqual(ids.slice(-6), ROOMS, 'the rooms come last');
    assert.ok(ids.includes('bg-sky') && ids.includes('bg-meadow'), 'the old backgrounds are still there');
    const prices = await page.locator('#shopRoot .shopitem:not(.owned) small').allInnerTexts();
    assert.deepStrictEqual(prices.slice(-6).map((t) => Number(t.replace(/\D/g, ''))), [80, 90, 90, 100, 110, 120]);
    // the heading sits between the two groups
    assert.strictEqual(await page.locator('#shopRoot .shopgrid').count(), 2);
    assert.strictEqual(await page.locator('#shopRoot .shopgrid').nth(1).locator('.shopitem').count(), 6);
  });

  test('rooms: try one on, buy it, and it replaces the sky; nothing is spent for trying', async ({ open, url }) => {
    const page = await open({ storage: withProf() });
    await H.load(page, url);
    await toBg(page);
    await page.click('[data-item="bg-room-library"]');
    assert.match(await page.getAttribute('.shopview svg', 'aria-label'), /trying on the Library/);
    assert.strictEqual((await me(page)).coins, 200);
    assert.strictEqual((await me(page)).avatar.worn.bg, 'bg-sky');
    await page.click('#shopBuy');
    const p = await me(page);
    assert.strictEqual(p.avatar.worn.bg, 'bg-room-library');
    assert.strictEqual(p.coins, 110);
    assert.match(await page.getAttribute('.shopview svg', 'aria-label'), /wearing Library/);
    assert.match(await H.text(page, '[data-item="bg-room-library"]'), /Wearing/);
    await H.reload(page);
    await page.click('#meGo');
    assert.match(await page.getAttribute('.shopview svg', 'aria-label'), /wearing Library/, 'remembered');
  });

  test('rooms: she can go back to the sky for free, and back to the room', async ({ open, url }) => {
    const page = await open({ storage: withProf({ avatar: av(['bg-room-castle'], { bg: 'bg-room-castle' }) }) });
    await H.load(page, url);
    await toBg(page);
    await page.click('[data-item="bg-sky"]');
    await page.click('#shopWear');
    assert.strictEqual((await me(page)).avatar.worn.bg, 'bg-sky');
    await page.click('[data-item="bg-room-castle"]');
    await page.click('#shopWear');
    assert.strictEqual((await me(page)).avatar.worn.bg, 'bg-room-castle');
    assert.strictEqual((await me(page)).coins, 200, 'swapping costs nothing');
  });

  test('rooms: not enough coins says how many more, and she can save up for one', async ({ open, url }) => {
    const page = await open({ storage: withProf({ coins: 50, earned: 50 }) });
    await H.load(page, url);
    await toBg(page);
    await page.click('[data-item="bg-room-spaceship"]');
    assert.match(await H.text(page, '.shopact'), /You need 60 more coins/);
    await page.click('#shopGoal');
    assert.match(await H.text(page, '#goalCard'), /Saving for: Spaceship/);
    await page.click('[data-tab="me"]');
    await page.click('#goalSee');
    assert.strictEqual(await page.getAttribute('[data-tab="bg"]', 'aria-pressed'), 'true');
    assert.strictEqual(await page.getAttribute('[data-item="bg-room-spaceship"]', 'aria-pressed'), 'true');
  });

  test('rooms: a room works with her clothes and her pet, and the description lists them all', async ({ open, url }) => {
    const worn = { bg: 'bg-room-treehouse', hat: 'hat-crown', pet: 'pet-dragon' };
    const page = await open({ storage: withProf({ avatar: av(['bg-room-treehouse', 'hat-crown', 'pet-dragon'], worn) }) });
    await H.load(page, url);
    await page.click('#meGo');
    const label = await page.getAttribute('.shopview svg', 'aria-label');
    assert.match(label, /Golden crown/);
    assert.match(label, /Treehouse/);
    assert.match(label, /with a baby dragon/);
  });

  test('rooms: every room draws, and the Backgrounds tab passes the accessibility and contrast scans in light and dark', async ({ open, url }) => {
    for (const theme of ['light', 'dark']) {
      const db = JSON.parse(H.seedDB(prof({ avatar: av(ROOMS, { bg: 'bg-room-castle' }) }))); db.prefs.theme = theme;
      const page = await open({ storage: { 'y4maths.v2': JSON.stringify(db) } });
      await H.load(page, url);
      await toBg(page);
      await page.click('[data-item="bg-room-spaceship"]');
      assert.strictEqual(await page.locator('#shopRoot .shopitem .thumb svg').count() >= 6, true);
      assert.deepStrictEqual(await H.axeViolations(page), [], theme);
      assert.deepStrictEqual(await H.lowContrast(page), [], theme + ' contrast');
    }
  });

  test('rooms: a backup keeps the rooms she bought and the one she is in', async ({ open, url }) => {
    const page = await open({ storage: withProf({ avatar: av(['bg-room-bedroom', 'bg-room-studio'], { bg: 'bg-room-studio' }) }) });
    await H.load(page, url);
    await H.goParent(page, 'settings');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bkAll')]);
    const file = JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8'));
    assert.deepStrictEqual(file.learners[0].avatar.owned.sort(), ['bg-room-bedroom', 'bg-room-studio']);
    assert.strictEqual(file.learners[0].avatar.worn.bg, 'bg-room-studio');
  });
};
