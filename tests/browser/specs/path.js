/* My path: work through a topic's skills until they are secure, pass its checkpoint, and the full papers are the finale. */
'use strict';
const assert = require('assert');
const fs = require('fs'), nodePath = require('path'), vm = require('vm');
const H = require('../helpers');

// the topics and skills, read the same way the app reads them, so the seeds below use real ids
const dir = nodePath.join(__dirname, '..', '..', '..', 'js');
['core.js', 'visuals.js', 'support.js', 'skills-number.js', 'skills-other.js'].forEach((f) => vm.runInThisContext(fs.readFileSync(nodePath.join(dir, f), 'utf8'), { filename: f }));
const TOPICS = globalThis.Maths.topics;
const ids = (topic) => TOPICS.find((t) => t.id === topic).skills.map((s) => s.id);
const secure = (...topics) => { const o = {}; topics.forEach((t) => ids(t).forEach((id) => { o[id] = { lvl: 2, n: 10, c: 9, streak: 3, recent: [1, 1, 1, 1, 1, 1, 1, 1, 1, 0] }; })); return o; };
const passedTopic = { best: 9, total: 10, tries: 1, passed: true };

const stored = (page) => page.evaluate(() => { const db = JSON.parse(localStorage.getItem('y4maths.v2')); return db.profiles[db.current]; });
const saved = (extra) => ({ 'y4maths.v2': H.seedDB({ name: 'Mia', skills: {}, badges: { 'first-steps': 1 }, stars: 5, coins: 20, earned: 20, ...extra }) });
const openPath = async (page) => { await H.goNav(page, 'My path'); await page.waitForSelector('#pathTrail'); };
/* the app builds the checkpoint at once, so remember it to know the right answers */
const watch = (page) => page.evaluate(() => { const P = window.Maths.path, b = P.build; P.build = function () { const r = b.apply(this, arguments); window.__paper = r; return r; }; });
const at = (page) => page.evaluate(() => { const n = Number(document.querySelector('.progress').getAttribute('aria-valuenow')), q = window.__paper[n]; return { n, kind: q.kind, answer: String(q.answer), skill: q.skill }; });
const go = async (page, right) => {
  const q = await at(page);
  await page.fill('#a', right ? q.answer : H.wrongFor({ kind: q.kind, answer: q.answer }));
  await page.click('#check');
  return q;
};
const take = async (page, pattern) => { for (let i = 0; i < 10; i++) await go(page, pattern === true || pattern[i]); await page.waitForSelector('.result'); };
const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

module.exports = (test) => {
  test('path: a new learner sees My path in the menu and on home, starts at the first topic, and nothing but the checkpoint is closed', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    assert.match(await H.text(page, '#pathCard'), /My path\s+Next: Place value\s+0 of 50 skills secure · 0 of 8 checkpoints passed/);
    await openPath(page);
    assert.match(await page.getAttribute('.nitem[aria-current="page"]', 'data-tip-label'), /My path/);
    assert.match(await H.text(page, 'h1'), /My path/);
    assert.strictEqual(await page.locator('#pathTrail .rung.stop').count(), 9, 'eight topics and the full papers');
    assert.strictEqual(await page.locator('[data-cpgo]').count(), 0, 'no checkpoint is open yet');
    assert.strictEqual(await page.locator('[data-topicgo]').count(), 8, 'every topic can be opened any time');
    assert.match(await H.text(page, '#pathNext'), /Next\s+Place value\s+0 of 8 skills secure/);
    assert.match(await H.text(page, '#stop-addsub'), /Checkpoint opens when every skill is secure/);
    assert.match(await H.text(page, '#stop-papers'), /8 topic checkpoints to go. The papers are open any time/);
    assert.strictEqual(await page.locator('#pathPapers').count(), 1, 'the papers can be opened from the path at any time');
    await page.click('#pathGo');
    await page.waitForSelector('.qcard .prompt');
    const placeIds = await page.evaluate(() => window.Maths.topics[0].skills.map((s) => s.id));
    assert.ok(placeIds.includes((await H.currentQuestion(page)).skill), 'a practice round on the first topic starts');
  });

  test('path: when every skill in a topic is secure its checkpoint opens, on the topic page and on the path, and is next', async ({ open, url }) => {
    const page = await open({ storage: saved({ skills: secure('place') }) });
    await H.load(page, url);
    assert.match(await H.text(page, '#pathCard'), /Next: Place value checkpoint\s+8 of 50 skills secure/);
    await page.click('.card[data-topic="place"]');
    assert.match(await H.text(page, '#cpCard'), /Every skill is secure/);
    assert.strictEqual(await page.locator('#cpGo').count(), 1);
    await page.click('#back');
    await page.click('.card[data-topic="addsub"]');
    assert.match(await H.text(page, '#cpCard'), /Opens when every skill here is secure \(0 of 5 now\)/);
    assert.strictEqual(await page.locator('#cpGo').count(), 0);
    await openPath(page);
    assert.match(await H.text(page, '#pathNext'), /Place value checkpoint\s+Every skill in Place value is secure/);
    assert.match(await H.text(page, '#stop-place'), /8 of 8 skills secure\s+Checkpoint ready/);
    assert.strictEqual(await page.locator('[data-cpgo]').count(), 1);
    assert.ok(await page.locator('#stop-place.now').count());
  });

  test('path: a checkpoint is 10 questions from the topic with no feedback; a pass says so, saves it, earns a badge and moves the path on', async ({ open, url }) => {
    const page = await open({ storage: saved({ skills: secure('place') }) });
    await H.load(page, url);
    await watch(page);
    await openPath(page);
    await page.click('#pathGo');
    await page.waitForSelector('.qcard .prompt');
    assert.match(await H.text(page, '.counter'), /1\s*\/\s*10/);
    assert.strictEqual(await page.locator('#ppClock').count(), 0, 'no clock');
    assert.match(await H.text(page, '.qmeta'), /Place value checkpoint · Question 1 of 10/i);
    const placeIds = await page.evaluate(() => window.Maths.topics[0].skills.map((s) => s.id));
    const q0 = await go(page, false);
    assert.strictEqual(await page.locator('#fb .fb').count(), 0, 'a wrong answer is not marked while she is taking it');
    assert.ok(placeIds.includes(q0.skill));
    for (let i = 1; i < 10; i++) { const q = await go(page, true); assert.ok(placeIds.includes(q.skill), 'every question is from the topic'); }
    await page.waitForSelector('.result');
    // 9 of 10 passes
    const text = await H.text(page, '.result');
    assert.match(text, /9 \/ 10/);
    assert.match(text, /Checkpoint passed! This topic is done\./);
    assert.match(text, /1 of 8 topics passed/);
    assert.match(text, /Checkpoint/, 'the new badge');
    assert.match(await H.text(page, '.panel:nth-of-type(2)'), /Marks by skill/);
    assert.match(await page.getAttribute('.nitem[aria-current="page"]', 'data-tip-label'), /My path/);
    const p = await stored(page);
    assert.deepStrictEqual(p.path.topics.place, { best: 9, total: 10, tries: 1, passed: true });
    assert.ok(p.badges.checkpoint, 'the Checkpoint badge');
    assert.ok(p.sessions.some((s) => /Topic checkpoint: Place value checkpoint/.test(s.label)));
    // a checkpoint is a measure: levels and answers are untouched
    assert.deepStrictEqual(Object.keys(p.skills).sort(), ids('place').sort(), 'it did not add skill records');
    assert.ok(ids('place').every((id) => p.skills[id].n === 10 && p.skills[id].lvl === 2), 'it changed none of her levels or counts');
    await page.click('#ppPath');
    await page.waitForSelector('#pathTrail');
    assert.match(await H.text(page, '#stop-place'), /Checkpoint passed · best 9 out of 10/);
    assert.match(await H.text(page, '#pathNext'), /Next\s+Addition & subtraction/);
    assert.match(await H.text(page, '#pathTrail h2'), /1 of 8 topic checkpoints passed/);
  });

  test('path: under 80% passes nothing, says what it takes, keeps the checkpoint open, and Fix these first practises what lost marks', async ({ open, url }) => {
    const page = await open({ storage: saved({ skills: secure('place') }) });
    await H.load(page, url);
    await watch(page);
    await page.click('.card[data-topic="place"]');
    await page.click('#cpGo');
    await page.waitForSelector('.qcard .prompt');
    const lost = [];
    for (let i = 0; i < 10; i++) { const right = i < 6; const q = await go(page, right); if (!right) lost.push(q.skill); }
    await page.waitForSelector('.result');
    const text = await H.text(page, '.result');
    assert.match(text, /6 \/ 10/);
    assert.match(text, /Score 80% \(8 out of 10\) to pass this checkpoint\. It stays open/);
    assert.ok(!/Checkpoint passed/.test(text));
    let p = await stored(page);
    assert.deepStrictEqual(p.path.topics.place, { best: 6, total: 10, tries: 1, passed: false });
    assert.strictEqual(p.badges.checkpoint, undefined, 'no badge');
    await page.click('#ppFix');
    await page.waitForSelector('.qcard .prompt');
    assert.ok(lost.includes((await H.currentQuestion(page)).skill), 'the practice is on a skill that lost a mark');
    await page.click('#quit');
    // back on the path the checkpoint is still open and the best is kept
    await H.goNav(page, 'My path');
    assert.match(await H.text(page, '#stop-place'), /Checkpoint: best 6 out of 10, 8 to pass/);
    assert.match(await page.locator('[data-cpgo="place"]').innerText(), /Try again/);
    // a second, better try passes, and a worse one afterwards does not undo it
    await page.click('[data-cpgo="place"]');
    await page.waitForSelector('.qcard .prompt');
    await take(page, true);
    assert.match(await H.text(page, '.result'), /Checkpoint passed! This topic is done\./);
    p = await stored(page);
    assert.deepStrictEqual(p.path.topics.place, { best: 10, total: 10, tries: 2, passed: true });
    await page.click('#ppAgain'); await page.waitForSelector('.qcard .prompt');
    await take(page, [false, false, false, false, false, false, false, false, false, false]);
    assert.match(await H.text(page, '.result'), /0 \/ 10/);
    p = await stored(page);
    assert.deepStrictEqual(p.path.topics.place, { best: 10, total: 10, tries: 3, passed: true });
  });

  test('path: leaving a checkpoint saves nothing, and "no" keeps her in it', async ({ open, url }) => {
    const page = await open({ storage: saved({ skills: secure('place') }) });
    await H.load(page, url);
    await page.click('.card[data-topic="place"]');
    await page.click('#cpGo'); await page.waitForSelector('.qcard .prompt');
    page.dialogAnswer = false;
    await page.click('#quit');
    assert.strictEqual(await page.locator('.qcard').count(), 1, 'still in it');
    page.dialogAnswer = true;
    await page.click('#quit');
    await page.waitForSelector('#pathTrail');
    const p = await stored(page);
    assert.deepStrictEqual(p.path, { topics: {}, history: [] });
    assert.ok(!p.sessions.length);
  });

  test('path: every checkpoint passed means ready for the full papers, which say so', async ({ open, url }) => {
    const topics = {}; TOPICS.forEach((t) => { topics[t.id] = passedTopic; });
    const page = await open({ storage: saved({ skills: secure(...TOPICS.map((t) => t.id)), path: { topics, history: [] } }) });
    await H.load(page, url);
    assert.match(await H.text(page, '#pathCard'), /Next: The full practice papers\s+50 of 50 skills secure · 8 of 8 checkpoints passed/);
    await openPath(page);
    assert.match(await H.text(page, '#pathNext'), /The full practice papers\s+Every topic checkpoint is passed/);
    assert.match(await H.text(page, '#stop-papers'), /Every checkpoint is passed\. You are ready for the full papers\.\s+Arithmetic: step 1 of 4 · Reasoning: step 1 of 4/);
    assert.strictEqual(await page.locator('.rung.stop.passed').count(), 8);
    await page.click('#pathGo');
    await page.waitForSelector('#papers-arith');
    assert.match(await H.text(page, '#papersPathNote'), /Every topic checkpoint on My path is passed, so you are ready for the full papers/);
  });

  test('path: passing the last checkpoint says all eight are done and earns Whole path', async ({ open, url }) => {
    const topics = {}; TOPICS.filter((t) => t.id !== 'stats').forEach((t) => { topics[t.id] = passedTopic; });
    const page = await open({ storage: saved({ skills: secure(...TOPICS.map((t) => t.id)), path: { topics, history: [] } }) });
    await H.load(page, url);
    await watch(page);
    await openPath(page);
    assert.match(await H.text(page, '#pathNext'), /Statistics checkpoint|Stat\w* .*checkpoint/);
    await page.click('#pathGo'); await page.waitForSelector('.qcard .prompt');
    await take(page, true);
    assert.match(await H.text(page, '.result'), /8 of 8 topics passed/);
    const p = await stored(page);
    assert.ok(p.badges['path-done'] && p.badges.checkpoint, 'both badges');
  });

  test('path: the papers say how many checkpoints are done, and both full papers passed after every checkpoint ends the path', async ({ open, url }) => {
    let page = await open({ storage: saved({ path: { topics: { place: passedTopic, addsub: passedTopic }, history: [] } }) });
    await H.load(page, url);
    await H.goNav(page, 'Practice papers');
    assert.match(await H.text(page, '#papersPathNote'), /2 of 8 topic checkpoints on My path are passed\. These papers are open any time, and they are the finale/);
    const topics = {}; TOPICS.forEach((t) => { topics[t.id] = passedTopic; });
    const full = (t) => ({ steps: { 4: { best: 28, total: 30, tries: 1, passed: true } }, history: [] });
    page = await open({ storage: saved({ skills: secure(...TOPICS.map((t) => t.id)), path: { topics, history: [] }, papers: { arith: full(), reason: full() } }) });
    await H.load(page, url);
    await openPath(page);
    assert.match(await H.text(page, '#pathNext'), /All done\s+You have done it!/);
    assert.match(await H.text(page, '#stop-papers'), /Arithmetic: full paper passed · Reasoning: full paper passed/);
  });

  test('path: the Parent view shows each topic and its checkpoint, and a backup keeps it', async ({ open, url }) => {
    const page = await open({ storage: saved({ skills: secure('place'), path: { topics: { place: passedTopic, addsub: { best: 5, total: 10, tries: 2, passed: false } }, history: [{ ts: 5, topic: 'place', score: 9, total: 10, ms: 1000 }] } }) });
    await H.load(page, url);
    await H.goParent(page);
    assert.match(await H.text(page, '#pathPanel'), /1 of 8 topic checkpoints passed · 8 of 50 skills secure/);
    const rows = await page.locator('#pathPanel tbody tr').evaluateAll((trs) => trs.map((r) => [...r.cells].map((c) => c.textContent.trim())));
    assert.strictEqual(rows.length, 8);
    assert.deepStrictEqual(rows[0].slice(1), ['8 of 8', 'Passed · 9 out of 10', '1']);
    assert.deepStrictEqual(rows[1].slice(1), ['0 of 5', 'Best 5 out of 10', '2']);
    assert.deepStrictEqual(rows[2].slice(1), ['0 of 8', 'Not open yet', '0']);
    const before = await stored(page);
    const out = await page.evaluate((p) => JSON.stringify(window.Maths.backup.sanitizeProfile(JSON.parse(p)).path), JSON.stringify(before));
    assert.deepStrictEqual(JSON.parse(out), before.path);
    // junk in a backup is cleaned: unknown topics dropped, marks kept in range
    const cleaned = await page.evaluate(() => JSON.stringify(window.Maths.backup.sanitizeProfile({ name: 'x', path: { topics: { place: { best: 99, total: 10, tries: 2, passed: 'yes' }, evil: { best: 1, total: 1, tries: 1, passed: true } }, history: [{ topic: 'evil', score: 1, total: 1 }, { topic: 'place', score: 50, total: 10, ts: 1, ms: 5 }] } }).path));
    assert.deepStrictEqual(JSON.parse(cleaned), { topics: { place: { best: 10, total: 10, tries: 2, passed: false } }, history: [{ ts: 1, topic: 'place', score: 10, total: 10, ms: 5 }] });
    await page.click('#pvPath');
    await page.waitForSelector('#pathTrail');
  });

  test('path: an old save with no path loads, and the Parent view says nothing is passed yet', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    const p = await stored(page);
    assert.ok(p.path === undefined || (p.path.topics && Object.keys(p.path.topics).length === 0));
    await H.goParent(page);
    assert.match(await H.text(page, '#pathPanel'), /0 of 8 topic checkpoints passed · 0 of 50 skills secure/);
  });

  /* ---- the climb, in the places a parent looks ---- */
  const ts = (d, h) => new Date(d + 'T' + (h || '10') + ':00:00').getTime();     // "today" in these tests is Wed 2 Dec 2026
  const CLIMB = () => ({
    skills: secure('place'),
    path: { topics: { place: { best: 9, total: 10, tries: 2, passed: true }, addsub: { best: 5, total: 10, tries: 1, passed: false } },
      history: [{ ts: ts('2026-11-20'), topic: 'addsub', score: 5, total: 10, ms: 1 }, { ts: ts('2026-11-30'), topic: 'place', score: 6, total: 10, ms: 1 }, { ts: ts('2026-12-01'), topic: 'place', score: 9, total: 10, ms: 1 }] },
    papers: { arith: { steps: { 1: { best: 9, total: 10, tries: 1, passed: true } }, history: [{ ts: ts('2026-12-01', '16'), type: 'arith', step: 1, score: 9, total: 10, ms: 1 }, { ts: ts('2026-11-10'), type: 'reason', step: 1, score: 7, total: 7, ms: 1 }] },
      reason: { steps: { 1: { best: 7, total: 7, tries: 1, passed: true } }, history: [{ ts: ts('2026-11-10'), type: 'reason', step: 1, score: 7, total: 7, ms: 1 }] } },
  });
  const LINE = 'My path: 1 of 8 topic checkpoints passed. Next: the Addition & subtraction checkpoint. Practice papers: Arithmetic step 2 of 4, Reasoning step 2 of 4.';

  test('path in the weekly summary: where she is, and what was passed that week (not before)', async ({ open, url }) => {
    let page = await open({ storage: saved() });
    await H.load(page, url);
    await H.goParent(page);
    assert.strictEqual(await H.text(page, '#wkPath'), 'My path: 0 of 8 topic checkpoints passed. Next: Place value, 0 of 8 skills secure. Practice papers: Arithmetic step 1 of 4, Reasoning step 1 of 4.');
    page = await open({ storage: saved(CLIMB()) });
    await H.load(page, url);
    await H.goParent(page);
    assert.strictEqual(await H.text(page, '#wkPath'), LINE);
    const card = await H.text(page, '#weekCard');
    assert.match(card, /Place value: passed the topic checkpoint/);
    assert.match(card, /Arithmetic paper: passed step 1, Warm-up/);
    assert.ok(!/Reasoning paper: passed/.test(card), 'a paper passed 3 weeks ago is not this week');
    assert.ok(!/Addition & subtraction: passed/.test(card), 'a checkpoint that did not pass is not a win');
    // the printed page says the same
    await page.click('#wkPrint');
    await page.waitForSelector('#weekReport');
    assert.strictEqual(await H.text(page, '#weekReport #wkPath'), LINE);
    assert.match(await H.text(page, '#weekReport'), /Place value: passed the topic checkpoint/);
  });

  test('path in the weekly summary: "Copy as text" carries the same line and the same wins', async ({ open, url }) => {
    const page = await open({ storage: saved(CLIMB()) });
    await page.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t) => { window.__copied = t; return Promise.resolve(); } }, configurable: true }); });
    await H.load(page, url);
    await H.goParent(page);
    await page.click('#wkCopy');
    await page.waitForFunction(() => window.__copied);
    const text = await page.evaluate(() => window.__copied);
    assert.ok(text.includes(LINE), text);
    assert.match(text, /- Place value: passed the topic checkpoint/);
    assert.match(text, /- Arithmetic paper: passed step 1, Warm-up/);
  });

  test('path in the progress journey: a line under the headline and a checkpoint on every topic card', async ({ open, url }) => {
    const page = await open({ storage: saved(CLIMB()) });
    await H.load(page, url);
    await H.goParent(page);
    await page.click('#pvJourney');
    await page.waitForSelector('#topicsPanel');
    assert.strictEqual(await H.text(page, '#jPath'), LINE);
    const chips = await page.locator('.jtopic .jtcp').allInnerTexts();
    assert.strictEqual(chips.length, 8);
    assert.strictEqual(chips[0], 'Checkpoint: Passed · 9 out of 10');
    assert.strictEqual(chips[1], 'Checkpoint: Best 5 out of 10');
    assert.strictEqual(chips[2], 'Checkpoint: Not open yet');
  });

  test('path in the printable report: a Checkpoint column in the topic table and the path line', async ({ open, url }) => {
    const hist = { v: 1, start: '2026-11-01', seed: {}, base: {}, days: { '2026-11-30': { 'pv-digit': { n: 6, c: 6, sn: 0, sc: 0, l0: 1, l: 2 } } } };
    const page = await open({ storage: saved({ ...CLIMB(), hist }) });
    await H.load(page, url);
    await H.goParent(page);
    await page.click('#pvJourney');
    await page.click('#jReport');
    await page.waitForSelector('#report');
    assert.strictEqual(await H.text(page, '#rPath'), LINE);
    const heads = await page.locator('#report table.stats th').allInnerTexts();
    assert.ok(heads.some((h) => /^checkpoint$/i.test(h)), heads.join());
    const rows = await page.locator('#report table.stats tbody tr').evaluateAll((trs) => trs.map((r) => r.cells[r.cells.length - 1].textContent.trim()));
    assert.deepStrictEqual(rows.slice(0, 3), ['Passed 9/10', 'Best 5/10', 'Not open']);
    assert.match(await H.text(page, '.rfoot'), /Checkpoint: a 10-question practice paper on one topic, passed at 80%/);
  });

  test('path: a phone has no side-to-side scrolling on the path, the topic page or a checkpoint, and the number pad works', async ({ open, url }) => {
    const page = await open({ storage: saved({ skills: secure('place') }), viewport: { width: 360, height: 740 }, touch: true });
    await H.load(page, url);
    assert.ok(await noSideScroll(page), 'home');
    await page.click('#pathCard');
    await page.waitForSelector('#pathTrail');
    assert.ok(await noSideScroll(page), 'the path');
    await page.click('[data-topicgo="place"]');
    await page.waitForSelector('#cpCard');
    assert.ok(await noSideScroll(page), 'the topic page');
    await watch(page);
    await page.click('#cpGo'); await page.waitForSelector('.qcard .prompt');
    assert.ok(await noSideScroll(page), 'a checkpoint question');
    assert.strictEqual(await page.locator('.kpad').count(), 1);
  });
};
