/* Skill checks, "Show you've got it": five questions on one skill with no hints, a win in one sitting, and the same check
   coming back three days later to see whether she can still do it on her own. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const SKILL = 'pv-digit';       // Place value, first skill
const TODAY = '2026-12-02';      // the browser clock starts here (helpers START_TIME)
const tried = { lvl: 1, n: 6, c: 5, streak: 2, recent: [1, 1, 0, 1, 1, 1] };
const stored = (page) => page.evaluate(() => { const db = JSON.parse(localStorage.getItem('y4maths.v2')); return db.profiles[db.current]; });
const saved = (extra) => ({ 'y4maths.v2': H.seedDB({ name: 'Mia', skills: { [SKILL]: tried }, badges: { 'first-steps': 1 }, stars: 5, coins: 20, earned: 20, ...extra }) });
const PHONE = { viewport: { width: 390, height: 844 }, touch: true };
/* the app builds the check at once, so remember it to know the right answers */
const watch = (page) => page.evaluate(() => { const W = window.Maths.wins, b = W.build; W.build = function () { const r = b.apply(this, arguments); window.__paper = r; return r; }; });
const at = (page) => page.evaluate(() => { const n = Number(document.querySelector('.progress').getAttribute('aria-valuenow')), q = window.__paper[n]; return { n, kind: q.kind, answer: String(q.answer) }; });
const take = async (page, pattern) => {
  for (let i = 0; i < 5; i++) {
    const q = await at(page);
    await page.fill('#a', pattern[i] ? q.answer : H.wrongFor({ kind: q.kind, answer: q.answer }));
    await page.click('#check');
  }
  await page.waitForSelector('.result');
};
const openTopic = async (page) => { await page.click('.card[data-topic="place"]'); await page.waitForSelector('#go'); };
const day = (n) => { const d = new Date(TODAY.replace(/-/g, '/') + ' 12:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const passedWin = (over) => ({ skills: { [SKILL]: { best: 4, total: 5, tries: 1, passed: true, day: day(-4), due: day(-1), alone: 0, aloneDay: '', ...over } }, history: [{ ts: Date.parse(TODAY + 'T12:00:00') - 4 * 864e5, skill: SKILL, score: 4, total: 5, kind: 'first' }] });

module.exports = (test) => {
  test('skill check: only a skill she has tried offers "Show you\'ve got it"; a check is five questions with no feedback', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await openTopic(page);
    assert.strictEqual(await page.locator('[data-win]').count(), 1, 'one skill has been tried, so one check is offered');
    assert.strictEqual(await page.locator('[data-win="' + SKILL + '"]').count(), 1);
    await watch(page);
    await page.click('[data-win="' + SKILL + '"]');
    await page.waitForSelector('.qcard .prompt');
    assert.match(await H.text(page, '.counter'), /1\s*\/\s*5/);
    assert.match(await H.text(page, '.qcard'), /check/i);
    assert.strictEqual(await page.locator('#fb .fb').count(), 0, 'no feedback while taking it');
    assert.strictEqual(await page.locator('#hintBtn, #showSteps').count(), 0, 'no hints');
  });

  test('skill check: four out of five passes, saves it, sets the come-back check 3 days on, earns the badge and shows on the topic page', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await openTopic(page);
    await watch(page);
    await page.click('[data-win="' + SKILL + '"]');
    await take(page, [true, true, false, true, true]);
    assert.match(await H.text(page, '.result h2'), /You've got it/);
    assert.match(await H.text(page, '.result'), /ask again/);
    assert.match(await H.text(page, '.result'), /Got it!/, 'the badge');
    const p = await stored(page);
    assert.deepStrictEqual(p.wins.skills[SKILL], { best: 4, total: 5, tries: 1, passed: true, day: TODAY, due: day(3), alone: 0, aloneDay: '' });
    assert.ok(p.badges['skill-win']);
    assert.strictEqual(p.skills[SKILL].n, 6, 'a check changes none of her practice record');
    assert.strictEqual(p.skills[SKILL].lvl, 1);
    await page.click('#ppTopic');
    await page.waitForSelector('#go');
    assert.match(await H.text(page, '.wintag'), /Checked/);
    assert.strictEqual(await page.locator('[data-win]').count(), 0);
  });

  test('skill check: under four does not pass, says so, keeps the best, and offers practice', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await openTopic(page);
    await watch(page);
    await page.click('[data-win="' + SKILL + '"]');
    await take(page, [true, true, true, false, false]);
    assert.doesNotMatch(await H.text(page, '.result h2'), /You've got it/);
    assert.match(await H.text(page, '.result'), /4 out of 5 to pass/);
    const w = (await stored(page)).wins.skills[SKILL];
    assert.deepStrictEqual([w.best, w.tries, w.passed, w.due], [3, 1, false, '']);
    await page.click('#ppPractise');
    await page.waitForSelector('.qcard .prompt');
    assert.match(await H.text(page, '.counter'), /1\s*\/\s*10/);
  });

  test('skill check: stopping part-way saves nothing', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await openTopic(page);
    await page.click('[data-win="' + SKILL + '"]');
    await page.waitForSelector('.qcard .prompt');
    page.dialogAnswer = false;
    await page.click('#quit');
    assert.strictEqual(await page.locator('.qcard').count(), 1, 'still in it');
    page.dialogAnswer = true;
    await page.click('#quit');
    await page.waitForSelector('#go');
    const p = await stored(page);
    assert.deepStrictEqual(p.wins, { skills: {}, history: [] });
    assert.ok(!p.sessions.length);
  });

  test('skill check: a single-skill round that went well offers the check on its results', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await openTopic(page);
    await page.click('[data-skill="' + SKILL + '"]');
    await H.playRound(page, Array(10).fill(true));
    assert.match(await H.text(page, '#winGo'), /Show you've got it/);
    await watch(page);
    await page.click('#winGo');
    await page.waitForSelector('.qcard .prompt');
    assert.match(await H.text(page, '.counter'), /1\s*\/\s*5/);
  });

  test('skill check: a round on a whole topic, or one that went badly, does not push the check', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await openTopic(page);
    await page.click('#go');
    await H.playRound(page, Array(10).fill(true));
    assert.strictEqual(await page.locator('#winGo').count(), 0, 'a topic round is not about one skill');
    await H.goNav(page, 'Home');
    await openTopic(page);
    await page.click('[data-skill="' + SKILL + '"]');
    await H.playRound(page, Array(10).fill(false));
    assert.strictEqual(await page.locator('#winGo').count(), 0, 'not after a bad round');
  });

  test('come-back check: when it is due, Today\'s practice offers it first, and passing it says she still has it on her own', async ({ open, url }) => {
    const page = await open({ storage: saved({ wins: passedWin() }) });
    await H.load(page, url);
    await openTopic(page);
    assert.match(await H.text(page, '[data-win]'), /Check it still sticks/);
    await H.goNav(page, "Today's practice");
    await page.waitForSelector('#todayPlan');
    assert.strictEqual(await page.locator('.winback').count(), 1);
    assert.match(await H.text(page, '.winback'), /still do it on your own/);
    await watch(page);
    await page.click('.winback [data-win]');
    await page.waitForSelector('.qcard .prompt');
    await take(page, [true, true, true, true, false]);
    assert.match(await H.text(page, '.result h2'), /Still got it, on your own/);
    const w = (await stored(page)).wins.skills[SKILL];
    assert.deepStrictEqual([w.alone, w.aloneDay, w.due], [1, TODAY, '']);
    await H.goNav(page, "Today's practice");
    await page.waitForSelector('#todayPlan');
    assert.strictEqual(await page.locator('.winback').count(), 0, 'nothing more waiting');
  });

  test('come-back check: a miss asks again in 3 days and the pass stays', async ({ open, url }) => {
    const page = await open({ storage: saved({ wins: passedWin() }) });
    await H.load(page, url);
    await openTopic(page);
    await watch(page);
    await page.click('[data-win="' + SKILL + '"]');
    await take(page, [true, false, false, true, false]);
    assert.match(await H.text(page, '.result h2'), /slipped/);
    assert.match(await H.text(page, '.result'), /3 days/);
    const w = (await stored(page)).wins.skills[SKILL];
    assert.deepStrictEqual([w.passed, w.alone, w.due], [true, 0, day(3)]);
  });

  test('come-back check: not due yet means it is not offered', async ({ open, url }) => {
    const page = await open({ storage: saved({ wins: passedWin({ due: day(2) }) }) });
    await H.load(page, url);
    await H.goNav(page, "Today's practice");
    await page.waitForSelector('#todayPlan');
    assert.strictEqual(await page.locator('.winback').count(), 0);
    await H.goNav(page, 'Home');
    await openTopic(page);
    assert.strictEqual(await page.locator('[data-win]').count(), 0);
    assert.match(await H.text(page, '.wintag'), /Checked/);
  });

  test('skill checks: the Parent view lists them, the weekly summary says what clicked, and a backup keeps them', async ({ open, url }) => {
    const wins = passedWin({ alone: 1, aloneDay: TODAY, due: '' });
    wins.history.push({ ts: Date.parse(TODAY + 'T11:00:00'), skill: SKILL, score: 5, total: 5, kind: 'held' });
    const page = await open({ storage: saved({ wins }) });
    await H.load(page, url);
    await H.goParent(page);
    assert.match(await H.text(page, '#winsPanel'), /1 skill passed, 1 of them still there on her own/);
    const rows = await page.locator('#winsPanel tbody tr').evaluateAll((trs) => trs.map((r) => [...r.cells].map((c) => c.textContent.trim())));
    assert.strictEqual(rows.length, 1);
    assert.match(rows[0][1], /still there on her own/);
    assert.match(await H.text(page, '#weekCard'), /still there on her own a few days later/);
    const before = await stored(page);
    const out = await page.evaluate((p) => JSON.stringify(window.Maths.backup.sanitizeProfile(JSON.parse(p)).wins), JSON.stringify(before));
    assert.deepStrictEqual(JSON.parse(out), before.wins);
    const cleaned = await page.evaluate(() => JSON.stringify(window.Maths.backup.sanitizeProfile({ name: 'x', wins: { skills: { 'pv-digit': { best: 99, total: 5, tries: 2, passed: 'yes', day: 'x' }, evil: { best: 1, total: 1, tries: 1, passed: true } }, history: [{ skill: 'evil', score: 1, total: 1, kind: 'first' }, { skill: 'pv-digit', score: 50, total: 5, ts: 1, kind: 'miss' }] } }).wins));
    assert.deepStrictEqual(JSON.parse(cleaned), { skills: { 'pv-digit': { best: 5, total: 5, tries: 2, passed: false, day: '', due: '', alone: 0, aloneDay: '' } }, history: [{ ts: 1, skill: 'pv-digit', score: 5, total: 5, kind: 'miss' }] });
  });

  test('skill checks: with none taken the Parent view says what they are; an old save loads', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await H.goParent(page);
    assert.match(await H.text(page, '#winsPanel'), /No skill checks yet/);
    assert.deepStrictEqual((await stored(page)).wins, { skills: {}, history: [] });
  });

  test('skill checks: a phone has no side-to-side scrolling on the topic page or in a check, and the number pad works', async ({ open, url }) => {
    const page = await open({ ...PHONE, storage: saved({ wins: passedWin() }) });
    await H.load(page, url);
    await openTopic(page);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'topic page');
    await page.click('[data-win="' + SKILL + '"]');
    await page.waitForSelector('.qcard .prompt');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'a check');
    assert.strictEqual(await page.locator('.kpad').count(), 1, 'the number pad is there');
  });
};
