/* Saving goals: pick one thing in the shop to save up for, see a bar on the shop, home and results screens, and the Parent view.
   Only a reminder: no coins are set aside, and buying the goal clears it. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const prof = (extra) => ({ name: 'Mia', skills: {}, badges: { 'first-steps': 1 }, stars: 5, coins: 20, earned: 20, ...extra });
const withProf = (extra) => ({ 'y4maths.v2': H.seedDB(prof(extra)) });
const me = (page) => page.evaluate(() => { const d = JSON.parse(localStorage.getItem('y4maths.v2')); return d.profiles[d.current]; });
const goal = { look: { skin: 1, hair: 1, style: 0, face: 0, body: 1 }, owned: [], worn: {}, goal: 'hat-crown' }; // Golden crown, 120 coins
const startPlace = async (page) => { await page.click('.card[data-topic="place"]'); await page.click('#go'); await page.waitForSelector('.counter'); };
const toShop = async (page) => { await page.click('#meGo'); await page.waitForSelector('.shop'); };
const MIXED = [true, true, false, true, true, true, false, true, true, false];

module.exports = (test) => {
  test('goals: with none set, nothing is shown on home or in the shop', async ({ open, url }) => {
    const page = await open({ storage: withProf() });
    await H.load(page, url);
    assert.strictEqual(await page.locator('#goalGo').count(), 0);
    await toShop(page);
    assert.strictEqual(await page.locator('#goalCard').count(), 0);
  });

  test('goals: try on something dear, tap "Save up for this", and the goal is set, shown and saved', async ({ open, url }) => {
    const page = await open({ storage: withProf() });
    await H.load(page, url);
    await toShop(page);
    await page.click('[data-item="hat-crown"]');
    assert.match(await H.text(page, '.shopact'), /You need 100 more coins/);
    await page.click('#shopGoal');
    assert.match(await H.text(page, '.shopact'), /Saving up for the Golden crown/);
    assert.match(await H.text(page, '#goalCard'), /Saving for: Golden crown/);
    assert.match(await H.text(page, '#goalCard'), /20 of 120 coins · 100 more coins to go/);
    assert.strictEqual((await me(page)).avatar.goal, 'hat-crown');
    assert.strictEqual((await me(page)).coins, 20, 'no coins are taken');
    await H.reload(page);
    await toShop(page);
    assert.match(await H.text(page, '#goalCard'), /Saving for: Golden crown/, 'remembered');
  });

  test('goals: the shop tells her she is saving for it, and she can stop', async ({ open, url }) => {
    const page = await open({ storage: withProf({ avatar: goal }) });
    await H.load(page, url);
    await toShop(page);
    await page.click('[data-item="hat-crown"]');
    assert.match(await H.text(page, '.shopact'), /You are saving up for this/);
    assert.strictEqual(await page.locator('#shopGoal').count(), 0, 'no second "save up" button on the goal itself');
    await page.click('#shopGoalStop');
    assert.strictEqual(await page.locator('#goalCard').count(), 0);
    assert.strictEqual((await me(page)).avatar.goal, null);
  });

  test('goals: it can be changed to something else, and only one is kept', async ({ open, url }) => {
    const page = await open({ storage: withProf({ avatar: goal }) });
    await H.load(page, url);
    await toShop(page);
    await page.click('[data-item="hat-phones"]');
    await page.click('#shopGoal');
    assert.match(await H.text(page, '#goalCard'), /Saving for: Headphones/);
    assert.strictEqual((await me(page)).avatar.goal, 'hat-phones');
  });

  test('goals: the home screen shows the bar, and tapping it opens the shop on that item', async ({ open, url }) => {
    const page = await open({ storage: withProf({ avatar: goal, coins: 60, earned: 60 }) });
    await H.load(page, url);
    assert.match(await H.text(page, '#goalGo'), /Saving for: Golden crown 60 of 120 coins/);
    assert.strictEqual(await page.getAttribute('#goalGo .meter', 'aria-hidden'), 'true', 'the numbers say it; the bar is decoration');
    await page.click('#goalGo');
    await page.waitForSelector('.shop');
    assert.strictEqual(await page.getAttribute('[data-item="hat-crown"]', 'aria-pressed'), 'true', 'the crown is already being tried on');
    assert.match(await H.text(page, '.shopact'), /You are saving up for this/);
  });

  test('goals: a round says how many coins are left, and when there is enough it says so', async ({ open, url }) => {
    const page = await open({ storage: withProf({ avatar: goal, coins: 10, earned: 10 }) });
    await H.load(page, url);
    await startPlace(page);
    await H.playRound(page, MIXED);
    const earned = (await me(page)).coins - 10;
    assert.ok(earned > 0);
    assert.match(await H.text(page, '#goalResult'), new RegExp(String(120 - 10 - earned) + ' coins to go for the Golden crown'));
    assert.match(await H.text(page, '[data-shop]'), /Spend my coins/);
    // with enough coins already
    const rich = await open({ storage: withProf({ avatar: goal, coins: 130, earned: 130 }) });
    await H.load(rich, url);
    await startPlace(rich);
    await H.playRound(rich, MIXED);
    assert.match(await H.text(rich, '#goalResult'), /You have enough for the Golden crown!/);
    assert.match(await H.text(rich, '[data-shop]'), /Buy it/);
  });

  test('goals: a round under half right earns nothing, and shows no goal line (there is nothing to report)', async ({ open, url }) => {
    const page = await open({ storage: withProf({ avatar: goal }) });
    await H.load(page, url);
    await startPlace(page);
    await H.playRound(page, Array(10).fill(false));
    assert.strictEqual(await page.locator('#goalResult').count(), 0);
  });

  test('goals: with enough coins she can buy it, and the goal clears itself', async ({ open, url }) => {
    const page = await open({ storage: withProf({ avatar: goal, coins: 125, earned: 125 }) });
    await H.load(page, url);
    assert.match(await H.text(page, '#goalGo'), /125 of 120|120 of 120/);
    await page.click('#goalGo');
    await page.waitForSelector('#shopBuy');
    await page.click('#shopBuy');
    const p = await me(page);
    assert.strictEqual(p.avatar.goal, null);
    assert.ok(p.avatar.owned.includes('hat-crown'));
    assert.strictEqual(p.coins, 5);
    assert.strictEqual(await page.locator('#goalCard').count(), 0);
  });

  test('goals: spending on something else keeps the goal, and the bar just goes down', async ({ open, url }) => {
    const page = await open({ storage: withProf({ avatar: goal, coins: 70, earned: 70 }) });
    await H.load(page, url);
    await toShop(page);
    await page.click('[data-item="hat-cap"]');
    await page.click('#shopBuy');
    assert.match(await H.text(page, '#goalCard'), /Saving for: Golden crown/);
    assert.match(await H.text(page, '#goalCard'), /40 of 120 coins/);
  });

  test('goals: the Parent view shows it, and it is kept by a backup', async ({ open, url }) => {
    const page = await open({ storage: withProf({ avatar: goal, coins: 45, earned: 45 }) });
    await H.load(page, url);
    await H.goParent(page, 'progress');
    assert.match(await H.text(page, '#goalLine'), /Saving for: Golden crown \(45 of 120 coins\)/);
    await H.goParent(page, 'settings');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bkAll')]);
    const file = JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8'));
    assert.strictEqual(file.learners[0].avatar.goal, 'hat-crown');
  });

  test('goals: accessible, readable in light and dark (home, shop and results)', async ({ open, url }) => {
    for (const theme of ['light', 'dark']) {
      const db = JSON.parse(H.seedDB(prof({ avatar: goal, coins: 60, earned: 60 }))); db.prefs.theme = theme;
      const page = await open({ storage: { 'y4maths.v2': JSON.stringify(db) } });
      await H.load(page, url);
      assert.deepStrictEqual(await H.axeViolations(page), [], theme + ' home');
      assert.deepStrictEqual(await H.lowContrast(page), [], theme + ' home contrast');
      await toShop(page);
      assert.deepStrictEqual(await H.axeViolations(page), [], theme + ' shop');
      assert.deepStrictEqual(await H.lowContrast(page), [], theme + ' shop contrast');
      await page.click('#back'); // the shop's Back goes home
      await page.waitForSelector('.welcome');
      await startPlace(page);
      await H.playRound(page, MIXED);
      assert.deepStrictEqual(await H.axeViolations(page), [], theme + ' results');
      assert.deepStrictEqual(await H.lowContrast(page), [], theme + ' results contrast');
    }
  });
};
