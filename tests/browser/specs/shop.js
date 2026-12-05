/* Coins and the character: earned by finishing rounds, spent in My character, kept across reloads, shown to the parent. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const me = (page) => page.evaluate(() => { const d = JSON.parse(localStorage.getItem('y4maths.v2')); return d.profiles[d.current]; });
const seed = (p) => ({ 'y4maths.v2': H.seedDB(Object.assign({ name: 'Raya' }, p)) });
const coinsOnScreen = async (page) => Number((await H.text(page, '.bank b')));

module.exports = (test) => {
  test('coins: finishing a round earns them and says why; the balance shows on home, in the menu and on My character', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Raya');
    assert.strictEqual((await me(page)).coins, 0);
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    await H.playRound(page, [true, true, true, true, true, true, true, true, true, true]);
    const line = await H.text(page, '.coinline');
    assert.match(line, /^\+\d+ coins/);
    assert.match(line, /5 for finishing the round \+ 15 for 3 stars/);
    const p = await me(page);
    assert.ok(p.coins >= 20, 'a perfect round earns at least 20 coins, saw ' + p.coins);
    assert.strictEqual(p.coins, p.earned);
    assert.strictEqual(Number(line.match(/\+(\d+) coins/)[1]), p.coins);
    await page.click('#home');
    await page.waitForSelector('.welcome');
    assert.match(await H.text(page, '.rewardbar'), new RegExp('\\b' + p.coins + ' coins'));
    assert.match(await H.text(page, '#nav .nitem:has-text("My character")'), new RegExp('' + p.coins));
    await page.click('#meGo');
    await page.waitForSelector('.shop');
    assert.strictEqual(await coinsOnScreen(page), p.coins);
  });

  test('coins: a round with half or more right earns coins, a round under half earns none, and an unfinished round earns nothing', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Raya');
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    await H.answer(page, true); await page.click('#next');
    await H.answer(page, true); await page.click('#next');
    await page.click('#quit');
    await page.waitForSelector('.welcome');
    assert.strictEqual((await me(page)).coins, 0, 'quitting early earns no coins');
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    await H.playRound(page, [true, true, true, true, false, false, false, false, false, false]);
    assert.strictEqual((await me(page)).coins, 0, 'under half right: no coins, so answering at random does not pay');
    await page.click('#again');
    await H.playRound(page, [true, true, true, true, true, false, false, false, false, false]);
    const p = await me(page);
    assert.ok(p.coins >= 10, 'half right earns a star and its coins: at least 10, saw ' + p.coins);
  });

  test('shop: try before you buy; spending only happens on Buy; it is worn, saved and survives a reload', async ({ open, url }) => {
    const page = await open({ storage: seed({ stars: 0, coins: 100, earned: 100 }) });
    await H.load(page, url);
    await H.goNav(page, 'My character');
    await page.waitForSelector('.shop');
    assert.strictEqual(await coinsOnScreen(page), 100);
    // trying on spends nothing and changes nothing saved
    await page.click('[data-item="hat-crown"]');
    assert.match(await H.text(page, '.shopact'), /Golden crown/);
    assert.match(await H.text(page, '.shopact'), /You need 20 more coins|more coin/);
    assert.strictEqual(await page.locator('#shopBuy').count(), 0, 'cannot buy a 120 coin crown with 100');
    assert.strictEqual((await me(page)).coins, 100);
    assert.strictEqual((await me(page)).avatar.worn.hat, null);
    // something she can afford
    await page.click('[data-item="hat-cap"]');
    assert.match(await H.text(page, '.shopact'), /Baseball cap/);
    assert.strictEqual((await me(page)).coins, 100, 'still just trying it on');
    await page.click('#shopBuy');
    assert.match(await H.text(page, '.shopact'), /Bought! You are now wearing the Baseball cap/);
    assert.strictEqual(await coinsOnScreen(page), 70);
    let p = await me(page);
    assert.strictEqual(p.coins, 70);
    assert.strictEqual(p.earned, 100);
    assert.deepStrictEqual(p.avatar.owned, ['hat-cap']);
    assert.strictEqual(p.avatar.worn.hat, 'hat-cap');
    assert.match(await H.text(page, '[data-item="hat-cap"]'), /Wearing/);
    assert.match(await H.text(page, '#nav .nitem:has-text("My character")'), /70/);
    // a free top, then back to one she bought
    await page.click('[data-tab="top"]');
    await page.click('[data-item="top-green"]');
    await page.click('#shopBuy');
    await page.click('[data-item="top-blue"]');
    await page.click('#shopWear');
    assert.strictEqual((await me(page)).avatar.worn.top, 'top-blue');
    assert.strictEqual((await me(page)).coins, 50, 'wearing something she owns is free');
    // reload keeps it
    await H.reload(page);
    await H.goNav(page, 'My character');
    p = await me(page);
    assert.strictEqual(p.coins, 50);
    assert.strictEqual(await coinsOnScreen(page), 50);
    assert.match(await page.locator('.shopview svg').getAttribute('aria-label'), /wearing .*Baseball cap/);
    await page.click('[data-tab="hat"]');
    assert.match(await H.text(page, '[data-item="hat-cap"]'), /Wearing/);
    // take the hat off: hats can; tops cannot
    await page.click('[data-item="hat-cap"]');
    await page.click('#shopOff');
    assert.strictEqual((await me(page)).avatar.worn.hat, null);
    assert.match(await H.text(page, '[data-item="hat-cap"]'), /Yours/);
    await page.click('[data-tab="top"]');
    await page.click('[data-item="top-blue"]');
    assert.strictEqual(await page.locator('#shopOff').count(), 0, 'a top cannot be taken off');
    assert.ok(!H.BAD_TEXT.test(await H.text(page, '#app')), 'no junk text on My character');
  });

  test('shop: trousers, shorts and skirts have their own tab; buy a skirt, wear it, swap back to jeans, and it cannot be taken off', async ({ open, url }) => {
    const page = await open({ storage: seed({ stars: 0, coins: 100, earned: 100 }) });
    await H.load(page, url);
    await H.goNav(page, 'My character');
    await page.click('[data-tab="bottoms"]');
    assert.ok((await page.locator('[data-item^="bt-"]').count()) >= 6);
    assert.match(await H.text(page, '[data-item="bt-jeans"]'), /Wearing/);
    await page.click('[data-item="bt-denim"]');
    assert.strictEqual((await me(page)).avatar.worn.bottoms, 'bt-jeans', 'trying on changes nothing');
    await page.click('#shopBuy');
    let p = await me(page);
    assert.strictEqual(p.avatar.worn.bottoms, 'bt-denim');
    assert.strictEqual(p.coins, 60);
    assert.match(await page.locator('.shopview svg').getAttribute('aria-label'), /wearing .*Denim skirt/);
    await page.click('[data-item="bt-jeans"]');
    assert.strictEqual(await page.locator('#shopOff').count(), 0, 'bottoms cannot be taken off');
    await page.click('#shopWear');
    p = await me(page);
    assert.strictEqual(p.avatar.worn.bottoms, 'bt-jeans');
    assert.strictEqual(p.coins, 60, 'wearing something she owns is free');
    assert.ok(!H.BAD_TEXT.test(await H.text(page, '#app')));
  });

  test('shop: she can choose her own skin and hair for free', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Raya');
    await H.goNav(page, 'My character');
    await page.click('[data-tab="me"]');
    assert.strictEqual(await page.locator('[data-style]').count(), 10, 'ten hairstyles');
    assert.strictEqual(await page.locator('[data-face]').count(), 4);
    assert.strictEqual(await page.locator('[data-body]').count(), 3);
    await page.click('[data-skin="4"]');
    await page.click('[data-hair="5"]');
    await page.click('[data-style="3"]');
    await page.click('[data-face="1"]');
    await page.click('[data-body="2"]');
    const p = await me(page);
    assert.deepStrictEqual(p.avatar.look, { skin: 4, hair: 5, style: 3, face: 1, body: 2 });
    assert.strictEqual(await page.locator('[data-style="3"]').getAttribute('aria-pressed'), 'true');
    assert.strictEqual(await page.locator('[data-style="0"]').getAttribute('aria-pressed'), 'false');
    await H.reload(page);
    await H.goNav(page, 'My character');
    await page.click('[data-tab="me"]');
    assert.strictEqual(await page.locator('[data-body="2"]').getAttribute('aria-pressed'), 'true', 'the look is kept');
    assert.strictEqual(p.coins, 0);
    assert.strictEqual(await page.locator('[data-skin="4"]').getAttribute('aria-pressed'), 'true');
    assert.match(await page.locator('[data-skin="4"]').getAttribute('aria-label'), /skin/);
  });

  test('coins: a learner saved before the shop existed keeps their stars and starts with coins for them, once', async ({ open, url }) => {
    const page = await open({ storage: seed({ stars: 7 }) });
    await H.load(page, url);
    assert.match(await H.text(page, '.rewardbar'), /\b56 coins/);
    let p = await me(page);
    assert.strictEqual(p.coins, 56);
    assert.strictEqual(p.stars, 7);
    // spend some, reload: the starting gift is not given again
    await H.goNav(page, 'My character');
    await page.click('[data-item="hat-cap"]');
    await page.click('#shopBuy');
    await H.reload(page);
    p = await me(page);
    assert.strictEqual(p.coins, 26);
  });

  test('coins: each learner has their own coins and character', async ({ open, url }) => {
    const page = await open({ storage: seed({ stars: 0, coins: 60, earned: 60 }) });
    await H.load(page, url);
    await H.goNav(page, 'My character');
    await page.click('[data-item="hat-cap"]');
    await page.click('#shopBuy');
    await H.goLearners(page);
    await page.click('#addLearner');
    await H.nameIs(page, 'Sam');
    const p = await me(page);
    assert.strictEqual(p.coins, 0);
    assert.deepStrictEqual(p.avatar.owned, []);
    assert.strictEqual(p.avatar.worn.hat, null);
  });

  test('parent view: one line of coins earned, spent and saved, with the reason coins are fair behind a toggle', async ({ open, url }) => {
    const page = await open({ storage: seed({ stars: 0, coins: 90, earned: 90 }) });
    await H.load(page, url);
    await H.goNav(page, 'My character');
    await page.click('[data-item="hat-cap"]');
    await page.click('#shopBuy');
    await H.goNav(page, 'Parent view');
    const panel = await H.text(page, '#coinsPanel');
    assert.match(panel, /90 coins earned/);
    assert.match(panel, /30 spent/);
    assert.match(panel, /60 saved/);
    assert.ok(!/never per answer/.test(panel), 'the reasoning is folded away until asked for');
    await page.click('#coinsPanel summary');
    assert.match(await H.text(page, '#coinsPanel'), /never per answer/);
  });

  test('backup keeps coins and the character', async ({ open, url }) => {
    const fs = require('fs');
    const page = await open({ storage: seed({ stars: 0, coins: 90, earned: 90 }) });
    await H.load(page, url);
    await H.goNav(page, 'My character');
    await page.click('[data-item="hat-cap"]');
    await page.click('#shopBuy');
    await H.goParent(page, 'settings');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bkAll')]);
    const text = fs.readFileSync(await dl.path(), 'utf8');
    const learner = JSON.parse(text).learners[0];
    assert.strictEqual(learner.coins, 60);
    assert.strictEqual(learner.earned, 90);
    assert.deepStrictEqual(learner.avatar.owned, ['hat-cap']);
    assert.strictEqual(learner.avatar.worn.hat, 'hat-cap');
  });

  test('shop: works with the keyboard alone, and the pictures are named for a screen reader', async ({ open, url }) => {
    const page = await open({ storage: seed({ stars: 0, coins: 50, earned: 50 }) });
    await H.load(page, url);
    await H.goNav(page, 'My character');
    await page.focus('[data-item="hat-cap"]');
    await page.keyboard.press('Enter');
    assert.strictEqual(await page.locator('[data-item="hat-cap"]').getAttribute('aria-pressed'), 'true');
    assert.strictEqual(await page.evaluate(() => document.activeElement.getAttribute('data-item')), 'hat-cap', 'focus stays on the item after a press');
    await page.focus('#shopBuy');
    await page.keyboard.press('Enter');
    assert.strictEqual((await me(page)).avatar.worn.hat, 'hat-cap');
    assert.match(await page.locator('.shopview svg').getAttribute('aria-label'), /wearing Baseball cap/);
    assert.strictEqual(await page.locator('.shopitem .thumb svg[aria-hidden="true"]').count(), await page.locator('.shopitem').count(), 'thumbnails are decoration; the button text names them');
  });
};
