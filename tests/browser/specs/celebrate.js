/* Celebrations: confetti for a perfect round, a new badge or a level-up; calm when asked; never in the way. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const pieces = (page) => page.locator('.confetti i').count();
const startTopic = async (page, topic) => { await page.click('.card[data-topic="' + (topic || 'place') + '"]'); await page.click('#go'); await page.waitForSelector('.counter'); };
// a learner who already has the first-round badges, so an ordinary round brings nothing new
const veteran = (extra) => JSON.stringify((() => {
  const db = JSON.parse(H.seedDB(Object.assign({ name: 'Mia', skills: {}, badges: { 'first-steps': 1 } }, extra && extra.profile)));
  Object.assign(db.prefs, (extra && extra.prefs) || {});
  return db;
})());
const MIXED = [true, true, false, true, true, true, false, true, true, false]; // 7/10, never four right in a row

module.exports = (test) => {
  test('celebrations: a perfect round drops confetti that is decoration only, then clears away', async ({ open, url }) => {
    const page = await open({ storage: { 'y4maths.v2': veteran() } });
    await H.load(page, url);
    await startTopic(page);
    await H.playRound(page, Array(10).fill(true));
    await page.waitForSelector('.confetti');
    assert.ok(await pieces(page) >= 60, 'a good handful of pieces: ' + await pieces(page));
    assert.strictEqual(await page.getAttribute('.confetti', 'aria-hidden'), 'true', 'hidden from screen readers');
    assert.strictEqual(await page.evaluate(() => getComputedStyle(document.querySelector('.confetti')).pointerEvents), 'none', 'it never takes a tap');
    await page.click('#again'); // she can act straight away, through the confetti
    await page.waitForSelector('.counter');
    await page.clock.fastForward(8000);
    assert.strictEqual(await page.locator('.confetti').count(), 0, 'it clears itself away');
  });

  test('celebrations: a new badge is cheered on a first round; an ordinary round is not', async ({ open, url }) => {
    const first = await open();
    await H.load(first, url);
    await first.click('.card[data-topic="place"]');
    await first.click('#go');
    await H.playRound(first, MIXED);
    assert.match(await H.text(first, '.newbadge'), /First steps/);
    assert.ok(await pieces(first) > 0, 'a first badge gets confetti');
    const plain = await open({ storage: { 'y4maths.v2': veteran() } });
    await H.load(plain, url);
    await startTopic(plain);
    await H.playRound(plain, MIXED);
    assert.strictEqual(await plain.locator('.newbadge').count(), 0, 'nothing new earned');
    assert.strictEqual(await plain.locator('.confetti').count(), 0, 'so no confetti');
    assert.strictEqual(await plain.locator('.chip.lvlup').count(), 0);
  });

  test('celebrations: a level-up is cheered with a small burst, and the level chip pops', async ({ open, url }) => {
    // every place value skill is one right answer away from Level 2
    const probe = await open();
    await H.load(probe, url);
    const ids = (await H.allSkills(probe)).filter((k) => k.topic === 'place').map((k) => k.id);
    const skills = {}; ids.forEach((id) => { skills[id] = { lvl: 1, n: 3, c: 3, streak: 3, recent: [1, 1, 1] }; });
    const page = await open({ storage: { 'y4maths.v2': veteran({ profile: { skills } }) } });
    await H.load(page, url);
    await startTopic(page);
    await H.playRound(page, [true, true, true, true, true, false, true, true, true, true]);
    assert.ok(await page.locator('.chip.lvlup').count() >= 1, 'she moved up a level');
    assert.strictEqual(await page.locator('.newbadge').count(), 0, 'no badge, so this is the level-up cheer on its own: ' + await page.locator('.newbadge').allInnerTexts());
    const n = await pieces(page);
    assert.ok(n > 0 && n <= 36, 'a small burst, not a big one: ' + n);
  });

  test('celebrations: Calm in the Parent view switches the confetti off, and it is remembered', async ({ open, url }) => {
    const page = await open({ storage: { 'y4maths.v2': veteran() } });
    await H.load(page, url);
    await H.goParent(page, 'settings');
    assert.strictEqual(await page.getAttribute('[data-appearance="celebrate"][data-value="on"]', 'aria-pressed'), 'true', 'on by default');
    await page.click('[data-appearance="celebrate"][data-value="off"]');
    await H.reload(page);
    await H.goParent(page, 'settings');
    assert.strictEqual(await page.getAttribute('[data-appearance="celebrate"][data-value="off"]', 'aria-pressed'), 'true', 'saved');
    await H.reload(page);
    await startTopic(page);
    await H.playRound(page, Array(10).fill(true));
    assert.match(await H.text(page, '.result h2'), /Perfect/);
    assert.strictEqual(await page.locator('.confetti').count(), 0, 'Calm means no confetti, even for a perfect round');
  });

  test('celebrations: none at all when the device asks for reduced motion', async ({ open, url }) => {
    const page = await open({ storage: { 'y4maths.v2': veteran() }, reducedMotion: 'reduce' });
    await H.load(page, url);
    await startTopic(page);
    await H.playRound(page, Array(10).fill(true));
    assert.match(await H.text(page, '.result h2'), /Perfect/);
    assert.strictEqual(await page.locator('.confetti').count(), 0);
  });

  test('celebrations: a check-up is a map, not a score, so it is cheered only for a new badge', async ({ open, url }) => {
    const checkUp = async (page) => {
      await H.load(page, url);
      await H.goNav(page, 'Find my gaps');
      await page.click('[data-diag="place"]');
      for (let guard = 0; guard < 60 && !(await page.locator('.result').count()); guard++) {
        await page.waitForSelector('#a');
        const q = await H.currentQuestion(page);
        await page.fill('#a', String(q.answer)); await page.click('#check');
        await page.waitForSelector('.result, #a');
      }
      await page.waitForSelector('.result');
    };
    const fresh = await open({ storage: { 'y4maths.v2': veteran() } });
    await checkUp(fresh);
    assert.ok((await fresh.locator('.newbadge').allInnerTexts()).some((t) => /Gap finder/.test(t)), 'the check-up badge');
    assert.ok(await pieces(fresh) > 0, 'the Gap finder badge is cheered');
    const seen = await open({ storage: { 'y4maths.v2': veteran({ profile: { badges: { 'first-steps': 1, checkup: 1, perfect: 1, 'level-3': 1, 'topic-master': 1 } } }) } });
    await checkUp(seen);
    assert.strictEqual(await seen.locator('.newbadge').count(), 0, (await seen.locator('.newbadge').allInnerTexts()).join(' / '));
    assert.strictEqual(await seen.locator('.confetti').count(), 0, 'nothing new, no confetti');
  });
};
