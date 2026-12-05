/* Ranks: a named ladder from the coins she has earned in total. Shown on home, in the menu, on Trophies, in the Parent view,
   the weekly summary and the report; celebrated once, when a round crosses a line; never moved by guessing or by shopping. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const prof = (extra) => ({ name: 'Mia', skills: {}, badges: { 'first-steps': 1 }, stars: 5, coins: 0, earned: 0, ...extra });
const withProf = (extra) => ({ 'y4maths.v2': H.seedDB(prof(extra)) });
const store = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('y4maths.v2')));
const me = async (page) => { const db = await store(page); return db.profiles[db.current]; };
const startPlace = async (page) => { await page.click('.card[data-topic="place"]'); await page.click('#go'); await page.waitForSelector('.counter'); };
const MIXED = [true, true, false, true, true, true, false, true, true, false]; // 7/10: earns a star, no perfect, no level-up
const WRONG = Array(10).fill(false);

module.exports = (test) => {
  test('ranks: a new learner starts as a Spark with a bar to the next rank', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    assert.match(await H.text(page, '.rankbar'), /Spark/);
    assert.match(await H.text(page, '.rankbar'), /60 more coins to Explorer/);
    assert.strictEqual(await page.getAttribute('.rankbar .meter', 'aria-label'), '0 percent of the way to Explorer');
    assert.match(await page.getAttribute('#nav .nme', 'aria-label'), /Spark rank/);
    assert.strictEqual(await page.getAttribute('#nav .nme b', 'data-rk'), 'Spark');
  });

  test('ranks: a learner who already has coins is placed on the ladder quietly, with no fake level-up', async ({ open, url }) => {
    const page = await open({ storage: withProf({ coins: 40, earned: 300 }) });
    await H.load(page, url);
    assert.match(await H.text(page, '.rankbar'), /Tracker/);
    assert.match(await H.text(page, '.rankbar'), /150 more coins to Ranger/);
    assert.strictEqual(await page.locator('.rankup, .confetti').count(), 0, 'nothing is cheered just for opening the site');
    await H.reload(page);
    assert.strictEqual(await page.locator('.rankup, .confetti').count(), 0);
  });

  test('ranks: a round that crosses a line shows the new rank once, with a big cheer, then it is just her rank', async ({ open, url }) => {
    const page = await open({ storage: withProf({ coins: 50, earned: 50 }) });
    await H.load(page, url);
    await startPlace(page);
    await H.playRound(page, MIXED);
    assert.match(await H.text(page, '.rankup'), /New rank: Explorer!/);
    assert.match(await H.text(page, '.rankup'), /Climber is next/);
    assert.ok(await page.locator('.confetti i').count() >= 60, 'a new rank gets the big confetti');
    assert.strictEqual(await page.locator('.rankup').getAttribute('role'), 'status');
    assert.deepStrictEqual(await H.axeViolations(page), [], 'the results screen with a new rank is accessible');
    assert.ok((await me(page)).earned >= 60);
    await page.click('#again'); await page.waitForSelector('.counter'); await page.click('#quit');
    await page.waitForSelector('.rankbar');
    assert.match(await H.text(page, '.rankbar'), /Explorer/);
    assert.strictEqual(await page.locator('.rankup').count(), 0, 'it is not shown again');
    assert.strictEqual(await page.getAttribute('#nav .nme b', 'data-rk'), 'Explorer', 'and the menu has caught up');
    assert.match(await page.getAttribute('#nav .nme', 'aria-label'), /Explorer rank/);
  });

  test('ranks: a round that stays inside a rank says nothing about ranks', async ({ open, url }) => {
    const page = await open({ storage: withProf({ coins: 70, earned: 70 }) });
    await H.load(page, url);
    await startPlace(page);
    await H.playRound(page, MIXED);
    assert.strictEqual(await page.locator('.rankup').count(), 0);
    assert.strictEqual(await page.locator('.confetti').count(), 0);
  });

  test('ranks: guessing never moves it (a round under half right earns nothing), and neither does shopping', async ({ open, url }) => {
    const page = await open({ storage: withProf({ coins: 55, earned: 55 }) });
    await H.load(page, url);
    await startPlace(page);
    await H.playRound(page, WRONG);
    assert.match(await H.text(page, '.result'), /No stars or coins this time/);
    assert.strictEqual(await page.locator('.rankup').count(), 0);
    assert.strictEqual((await me(page)).earned, 55, 'no coins, so no rank');
    // she has spent nearly everything, but earned a lot: the rank is about what she earned
    const rich = await open({ storage: withProf({ coins: 3, earned: 900 }) });
    await H.load(rich, url);
    assert.match(await H.text(rich, '.rankbar'), /Pathfinder/, 'earned 900 means Pathfinder even with 3 coins left');
  });

  test('ranks: the top rank says so, and has no next step', async ({ open, url }) => {
    const page = await open({ storage: withProf({ coins: 10, earned: 3200 }) });
    await H.load(page, url);
    assert.match(await H.text(page, '.rankbar'), /Legend/);
    assert.match(await H.text(page, '.rankbar'), /top rank/i);
    assert.strictEqual(await page.getAttribute('.rankbar .meter', 'aria-label'), 'Top rank reached');
  });

  test('ranks: Trophies shows the whole ladder, her place on it, and what is still locked', async ({ open, url }) => {
    const page = await open({ storage: withProf({ coins: 5, earned: 460 }) });
    await H.load(page, url);
    await H.goNav(page, 'Trophies');
    await page.waitForSelector('#ranksPanel');
    assert.match(await H.text(page, '#ranksPanel .rankhead'), /Ranger.*rank 5 of 10/);
    assert.strictEqual(await page.locator('#ranksPanel .ranks li').count(), 10);
    assert.strictEqual(await page.locator('#ranksPanel .ranks li[aria-current="step"]').count(), 1);
    assert.match(await H.text(page, '#ranksPanel .ranks li[aria-current="step"]'), /Ranger/);
    assert.strictEqual(await page.locator('#ranksPanel .ranks li.done').count(), 4);
    assert.strictEqual(await page.locator('#ranksPanel .ranks li:not(.done):not(.now) svg').count(), 5, 'a lock on each rank still to come');
    assert.match(await H.text(page, '#ranksPanel .ranks li:last-child'), /Legend.*2500 coins/);
    assert.deepStrictEqual(await H.axeViolations(page, { scope: '#ranksPanel' }), [], 'accessible');
  });

  test('ranks: the Parent view, the weekly summary and the report all say her rank', async ({ open, url }) => {
    const page = await open({ storage: withProf({ coins: 5, earned: 300 }) });
    await H.load(page, url);
    await startPlace(page);
    await H.playRound(page, MIXED); // the report only appears once there is something to report
    await page.click('#home');
    await H.goParent(page, 'progress');
    assert.match(await H.text(page, '#rankLine'), /Rank: Tracker \(4 of 10\)\. \d+ more coins to Ranger\./);
    assert.match(await H.text(page, '#weekCard'), /Rank: Tracker \(4 of 10\)/);
    await page.click('#wkPrint');
    await page.waitForSelector('#weekReport');
    assert.match(await H.text(page, '#weekReport'), /Rank: Tracker \(4 of 10\)/);
    await H.goParent(page, 'progress');
    await page.click('#pvReport');
    await page.waitForSelector('#report');
    assert.match(await H.text(page, '#report .rhead'), /rank Tracker/);
  });

  test('ranks: it survives a backup and a restore (it comes from the coins, which are kept)', async ({ open, url }) => {
    const page = await open({ storage: withProf({ coins: 20, earned: 700 }) });
    await H.load(page, url);
    await H.goParent(page, 'settings');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bkAll')]);
    const file = JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8'));
    assert.strictEqual(file.learners[0].earned, 700, 'the coins earned are in the backup');
    const fresh = await open();
    await H.load(fresh, url);
    await fresh.evaluate((f) => { window.__f = f; }, file);
    assert.strictEqual(await fresh.evaluate(() => window.Maths.ranks.forCoins(window.__f.learners[0].earned).name), 'Pathfinder');
  });
};
