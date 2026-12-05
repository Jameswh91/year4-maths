/* Pets: six to buy in the Pets tab, one at a time, sitting beside her in the picture. Bought, brought along, swapped and sent
   home like clothes, kept in backups, and readable in light and dark. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const prof = (extra) => ({ name: 'Mia', skills: {}, badges: { 'first-steps': 1 }, stars: 5, coins: 200, earned: 200, ...extra });
const withProf = (extra) => ({ 'y4maths.v2': H.seedDB(prof(extra)) });
const me = (page) => page.evaluate(() => { const d = JSON.parse(localStorage.getItem('y4maths.v2')); return d.profiles[d.current]; });
const av = (owned, pet) => ({ look: { skin: 1, hair: 1, style: 0, face: 0, body: 1 }, owned, worn: { pet } });
const toPets = async (page) => { await page.click('#meGo'); await page.waitForSelector('.shop'); await page.click('[data-tab="pet"]'); };
const IDS = ['pet-hamster', 'pet-duckling', 'pet-bunny', 'pet-kitten', 'pet-puppy', 'pet-dragon'];

module.exports = (test) => {
  test('pets: the shop has a Pets tab with six pets and their prices', async ({ open, url }) => {
    const page = await open({ storage: withProf() });
    await H.load(page, url);
    await toPets(page);
    assert.strictEqual(await page.getAttribute('[data-tab="pet"]', 'aria-pressed'), 'true');
    assert.deepStrictEqual(await page.locator('#shopRoot .shopitem').evaluateAll((els) => els.map((e) => e.dataset.item)), IDS);
    const prices = await page.locator('#shopRoot .shopitem small').allInnerTexts();
    assert.deepStrictEqual(prices.map((t) => Number(t.replace(/\D/g, ''))), [40, 40, 60, 60, 60, 90]);
    assert.strictEqual(await page.locator('#shopRoot .shopitem .thumb svg').count(), 6, 'each is drawn');
  });

  test('pets: try one on beside her, buy it, and it stays; nothing is spent for trying', async ({ open, url }) => {
    const page = await open({ storage: withProf() });
    await H.load(page, url);
    await toPets(page);
    await page.click('[data-item="pet-puppy"]');
    assert.match(await page.getAttribute('.shopview svg', 'aria-label'), /with a puppy to try/);
    assert.strictEqual((await me(page)).coins, 200);
    assert.strictEqual((await me(page)).avatar.worn.pet, null);
    await page.click('#shopBuy');
    assert.match(await H.text(page, '.shopact'), /Bought! Puppy is now with you\./);
    const p = await me(page);
    assert.strictEqual(p.avatar.worn.pet, 'pet-puppy');
    assert.strictEqual(p.coins, 140);
    assert.match(await page.getAttribute('.shopview svg', 'aria-label'), /with a puppy/);
    assert.match(await H.text(page, '[data-item="pet-puppy"]'), /With you/);
    await H.reload(page);
    await page.click('#meGo');
    assert.match(await page.getAttribute('.shopview svg', 'aria-label'), /with a puppy/, 'remembered');
  });

  test('pets: only one at a time; a new one takes the place of the old, and the old can be brought back for free', async ({ open, url }) => {
    const page = await open({ storage: withProf({ avatar: av(['pet-puppy'], 'pet-puppy') }) });
    await H.load(page, url);
    await toPets(page);
    await page.click('[data-item="pet-dragon"]');
    await page.click('#shopBuy');
    assert.strictEqual((await me(page)).avatar.worn.pet, 'pet-dragon');
    assert.match(await H.text(page, '[data-item="pet-puppy"]'), /Yours/);
    await page.click('[data-item="pet-puppy"]');
    assert.match(await H.text(page, '#shopRoot .shopact'), /Bring it along/);
    await page.click('#shopWear');
    assert.match(await H.text(page, '.shopact'), /Puppy is with you\./);
    const p = await me(page);
    assert.strictEqual(p.avatar.worn.pet, 'pet-puppy');
    assert.strictEqual(p.coins, 200 - 90, 'bringing it back cost nothing');
  });

  test('pets: a pet can be sent home, and is kept for later', async ({ open, url }) => {
    const page = await open({ storage: withProf({ avatar: av(['pet-bunny'], 'pet-bunny') }) });
    await H.load(page, url);
    await toPets(page);
    await page.click('[data-item="pet-bunny"]');
    assert.match(await H.text(page, '.shopact'), /This pet is with you\./);
    await page.click('#shopOff');
    assert.match(await H.text(page, '.shopact'), /gone home for now/);
    const p = await me(page);
    assert.strictEqual(p.avatar.worn.pet, null);
    assert.deepStrictEqual(p.avatar.owned, ['pet-bunny']);
    assert.doesNotMatch(await page.getAttribute('.shopview svg', 'aria-label'), /with a/);
  });

  test('pets: not enough coins says how many more, and she can save up for one', async ({ open, url }) => {
    const page = await open({ storage: withProf({ coins: 30, earned: 30 }) });
    await H.load(page, url);
    await toPets(page);
    await page.click('[data-item="pet-dragon"]');
    assert.match(await H.text(page, '.shopact'), /You need 60 more coins/);
    await page.click('#shopGoal');
    assert.match(await H.text(page, '#goalCard'), /Saving for: Baby dragon/);
    await page.click('[data-tab="me"]');
    await page.click('#goalSee');
    assert.strictEqual(await page.getAttribute('[data-tab="pet"]', 'aria-pressed'), 'true');
    assert.strictEqual(await page.getAttribute('[data-item="pet-dragon"]', 'aria-pressed'), 'true');
  });

  test('pets: the home screen character shows the pet, and the picture description names it', async ({ open, url }) => {
    const page = await open({ storage: withProf({ avatar: av(['pet-hamster'], 'pet-hamster') }) });
    await H.load(page, url);
    await page.click('#meGo');
    assert.match(await page.getAttribute('.shopview svg', 'aria-label'), /with a hamster/);
    assert.ok(await page.locator('.shopview svg g[transform*="translate(156 266)"]').count() === 1, 'the pet is drawn in front');
  });

  test('pets: the tab passes the accessibility and contrast scans in light and dark', async ({ open, url }) => {
    for (const theme of ['light', 'dark']) {
      const db = JSON.parse(H.seedDB(prof({ avatar: av(['pet-kitten'], 'pet-kitten') }))); db.prefs.theme = theme;
      const page = await open({ storage: { 'y4maths.v2': JSON.stringify(db) } });
      await H.load(page, url);
      await toPets(page);
      await page.click('[data-item="pet-kitten"]');
      assert.deepStrictEqual(await H.axeViolations(page), [], theme);
      assert.deepStrictEqual(await H.lowContrast(page), [], theme + ' contrast');
    }
  });

  test('pets: a backup keeps the pets she bought and the one with her', async ({ open, url }) => {
    const page = await open({ storage: withProf({ avatar: av(['pet-duckling', 'pet-kitten'], 'pet-kitten') }) });
    await H.load(page, url);
    await H.goParent(page, 'settings');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bkAll')]);
    const file = JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8'));
    assert.deepStrictEqual(file.learners[0].avatar.owned.sort(), ['pet-duckling', 'pet-kitten']);
    assert.strictEqual(file.learners[0].avatar.worn.pet, 'pet-kitten');
  });
};
