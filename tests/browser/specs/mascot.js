/* The tiger mascot (Tango): a hello on the home screen and a kind word after a round. Decoration with a few words: hidden from
   screen readers, never takes a tap, never negative, and switched off by one setting. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const prof = (extra) => ({ name: 'Mia', skills: {}, badges: { 'first-steps': 1 }, stars: 5, coins: 20, earned: 20, ...extra });
const withProf = (extra, prefs) => { const db = JSON.parse(H.seedDB(prof(extra))); Object.assign(db.prefs, prefs || {}); return { 'y4maths.v2': JSON.stringify(db) }; };
const startPlace = async (page) => { await page.click('.card[data-topic="place"]'); await page.click('#go'); await page.waitForSelector('.counter'); };
const CHEER = 'M76 84Q84 74 92 84';        // the closed, smiling eyes of a cheer
const BOTH_DOWN = 'M142 168Q160 180 156 196'; // the second paw down: the kind pose
const say = (page) => H.text(page, '.mascot .bubble');
const art = (page) => page.locator('.mascot .tigersvg').first().innerHTML();
const MIXED = [true, true, false, true, true, true, false, true, true, false]; // 7/10

module.exports = (test) => {
  test('tiger: the home screen has the tiger and a line in a bubble, and the picture is hidden from screen readers', async ({ open, url }) => {
    const page = await open({ storage: withProf() });
    await H.load(page, url);
    assert.strictEqual(await page.locator('.mascot.home').count(), 1);
    assert.match(await say(page), /^Tango says: .{15,}/);
    assert.strictEqual(await page.getAttribute('.mascot .tigersvg', 'aria-hidden'), 'true');
    assert.strictEqual(await page.locator('.mascot a, .mascot button, .mascot [tabindex]').count(), 0, 'nothing to tap or tab to');
  });

  test('tiger: a brand new learner is welcomed by name, and the line stays the same when she comes back to the home screen', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    assert.match(await say(page), /I'm Tango/);
    const page2 = await open({ storage: withProf() });
    await H.load(page2, url);
    const a = await say(page2);
    await H.goNav(page2, 'Parent view');
    await H.goNav(page2, 'Home');
    assert.strictEqual(await say(page2), a, 'the same hello all day');
  });

  test('tiger: three days in a row gets a streak line and a cheer', async ({ open, url }) => {
    const page = await open({ storage: withProf({ sessions: [{ ts: 1, label: 'Place value', score: 7, total: 10 }], days: { '2026-12-02': 1, '2026-12-01': 1, '2026-11-30': 1 } }) });
    await H.load(page, url);
    assert.match(await say(page), /3 days in a row/);
    assert.ok((await art(page)).includes(CHEER), 'cheering');
  });

  test('tiger: a perfect round is cheered, and a mixed round gets a smile', async ({ open, url }) => {
    const page = await open({ storage: withProf() });
    await H.load(page, url);
    await startPlace(page);
    await H.playRound(page, Array(10).fill(true));
    assert.strictEqual(await page.locator('.result .mascot.results').count(), 1);
    assert.match(await say(page), /Perfect! Every single one|Not one slip/);
    assert.ok((await art(page)).includes(CHEER), 'both paws up');
    await page.click('#again');
    await page.waitForSelector('.counter');
    await H.playRound(page, MIXED);
    assert.match(await say(page), /Really good|Nice going/);
    assert.ok(!(await art(page)).includes(CHEER), 'a smile, not a cheer');
  });

  test('tiger: a hard round gets a kind line and the kind pose, never anything sad', async ({ open, url }) => {
    const page = await open({ storage: withProf() });
    await H.load(page, url);
    await startPlace(page);
    await H.playRound(page, Array(10).fill(false));
    const text = await say(page);
    assert.match(text, /tricky one|Thanks for trying/);
    assert.ok(!/wrong|bad|fail|sad|disappoint/i.test(text), text);
    const svg = await art(page);
    assert.ok(svg.includes(BOTH_DOWN) && !svg.includes(CHEER), 'both paws down, eyes open and smiling');
  });

  test('tiger: Parent view > Settings > Appearance switches it off everywhere, and it is remembered', async ({ open, url }) => {
    const page = await open({ storage: withProf() });
    await H.load(page, url);
    await H.goParent(page, 'settings');
    assert.strictEqual(await page.getAttribute('[data-appearance="mascot"][data-value="on"]', 'aria-pressed'), 'true', 'on by default');
    await page.click('[data-appearance="mascot"][data-value="off"]');
    await H.reload(page);
    await H.goParent(page, 'settings');
    assert.strictEqual(await page.getAttribute('[data-appearance="mascot"][data-value="off"]', 'aria-pressed'), 'true', 'saved');
    await H.goNav(page, 'Home');
    assert.strictEqual(await page.locator('.mascot').count(), 0, 'not on home');
    await startPlace(page);
    await H.playRound(page, MIXED);
    assert.strictEqual(await page.locator('.mascot').count(), 0, 'not on results');
    assert.strictEqual(await page.locator('.result h2').count(), 1, 'the rest of the results are untouched');
  });

  test('tiger: it passes the accessibility and contrast scans on home and results, in light and dark', async ({ open, url }) => {
    for (const theme of ['light', 'dark']) {
      const page = await open({ storage: withProf({}, { theme }) });
      await H.load(page, url);
      assert.deepStrictEqual(await H.axeViolations(page), [], theme + ' home');
      assert.deepStrictEqual(await H.lowContrast(page), [], theme + ' home contrast');
      await startPlace(page);
      await H.playRound(page, MIXED);
      assert.deepStrictEqual(await H.axeViolations(page), [], theme + ' results');
      assert.deepStrictEqual(await H.lowContrast(page), [], theme + ' results contrast');
    }
  });

  test('tiger: it fits a small phone without sideways scrolling', async ({ open, url }) => {
    const page = await open({ storage: withProf() });
    await page.setViewportSize({ width: 320, height: 640 });
    await H.load(page, url);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'home');
    await startPlace(page);
    await H.playRound(page, MIXED);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'results');
  });
};
