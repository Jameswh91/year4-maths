/* Practice papers: a ladder up to a full paper. No feedback while taking one, marks and explanations after, steps that open at 80%. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const stored = (page) => page.evaluate(() => { const db = JSON.parse(localStorage.getItem('y4maths.v2')); return db.profiles[db.current]; });
const saved = (extra) => ({ 'y4maths.v2': H.seedDB({ name: 'Mia', skills: {}, badges: { 'first-steps': 1 }, stars: 5, coins: 20, earned: 20, ...extra }) });
const openPapers = async (page) => { await H.goNav(page, 'Practice papers'); await page.waitForSelector('#papers-arith'); };
/* the app builds the whole paper at once, so remember it to know the right answers */
const watch = (page) => page.evaluate(() => { const P = window.Maths.papers, b = P.build; P.build = function () { const r = b.apply(this, arguments); window.__paper = r; return r; }; });
const at = (page) => page.evaluate(() => { const n = Number(document.querySelector('.progress').getAttribute('aria-valuenow')), q = window.__paper[n]; return { n, kind: q.kind, answer: String(q.answer), skill: q.skill, prompt: q.prompt }; });
const wrongFor = (q) => H.wrongFor({ kind: q.kind, answer: q.answer });
const start = async (page, type, step) => { await page.click(`[data-paper="${type}"][data-step="${step}"]`); await page.waitForSelector('.qcard .prompt'); };
/* answer the question on screen (right or wrong) and move on; no feedback screen to wait for */
const go = async (page, right) => {
  const q = await at(page);
  await page.fill('#a', right ? q.answer : wrongFor(q));
  await page.click('#check');
  return q;
};
/* the whole paper: pattern is a list of true/false, or true for every question right */
const take = async (page, count, pattern) => { for (let i = 0; i < count; i++) await go(page, pattern === true || pattern[i]); await page.waitForSelector('.result'); };
const PROGRESS = (steps) => ({ papers: { arith: { steps, history: [] } } });
const passed = (best, total) => ({ best, total, tries: 1, passed: true });

module.exports = (test) => {
  test('papers: two ladders of four steps, only the first open, in the menu and on the home screen', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await openPapers(page);
    assert.match(await H.text(page, 'h1'), /Practice papers/);
    for (const type of ['arith', 'reason']) {
      assert.strictEqual(await page.locator(`#papers-${type} .rung`).count(), 4);
      assert.strictEqual(await page.locator(`#papers-${type} [data-paper]`).count(), 1, 'only step 1 can be started');
      assert.strictEqual(await page.locator(`#papers-${type} .rung.locked`).count(), 3);
    }
    assert.match(await H.text(page, '#papers-arith'), /Step 1: Warm-up 10 questions · no timer/);
    assert.match(await H.text(page, '#papers-arith'), /Step 3: Timed half paper 15 questions · 15 minutes/);
    assert.match(await H.text(page, '#papers-reason'), /Step 4: Full paper 20 questions · 40 minutes/);
    assert.match(await H.text(page, '.note'), /not the real tests/);
    assert.match(await page.getAttribute('.nitem[aria-current="page"]', 'data-tip-label'), /Practice papers/);
  });

  test('papers: no feedback while taking one; a perfect warm-up shows the marks, passes, opens step 2 and earns a badge', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await watch(page);
    await openPapers(page);
    await start(page, 'arith', 1);
    assert.match(await H.text(page, '.counter'), /1\s*\/\s*10/);
    assert.strictEqual(await page.locator('#ppClock').count(), 0, 'no clock on an untimed step');
    await go(page, false);
    assert.strictEqual(await page.locator('#fb .fb').count(), 0, 'a wrong answer is not marked while she is taking the paper');
    assert.strictEqual(await page.locator('#next').count(), 0);
    assert.match(await H.text(page, '.qmeta'), /Arithmetic · Warm-up · Question 2 of 10/i);
    for (let i = 1; i < 10; i++) await go(page, true);
    await page.waitForSelector('.result');
    const text = await H.text(page, '.result');
    assert.match(text, /9 \/ 10/, 'the one wrong answer is the only mark lost');
    assert.match(text, /90%/);
    assert.match(text, /Step passed!/);
    assert.match(text, /Step 2 is open/);
    assert.match(text, /Paper climber/, 'a first badge for passing a step');
    assert.strictEqual(await page.locator('.ppreview > li').count(), 10);
    assert.strictEqual(await page.locator('.ppreview .mark.n').count(), 1);
    assert.match(await H.text(page, '#ppNext'), /Next: Short paper/);
    const me = await stored(page);
    assert.deepStrictEqual(me.papers.arith.steps['1'], { best: 9, total: 10, tries: 1, passed: true });
    assert.strictEqual(me.papers.arith.history.length, 1);
    assert.deepStrictEqual(me.skills, {}, 'a paper never changes her levels or review schedule');
    assert.ok(me.stars >= 1 && me.coins > 20, 'a good paper earns like any other round');
    await page.click('#ppNext');
    await page.waitForSelector('.qcard .prompt');
    assert.match(await H.text(page, '.counter'), /1\s*\/\s*15/, 'step 2 is a 15-question paper');
  });

  test('papers: under 80% opens nothing, says what it takes, and "Fix these first" practises the skills that lost marks', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await watch(page);
    await openPapers(page);
    await start(page, 'reason', 1);
    assert.match(await H.text(page, '.counter'), /1\s*\/\s*7/);
    const pattern = [true, true, true, false, false, true, false];
    const lost = [];
    for (let i = 0; i < 7; i++) { const q = await go(page, pattern[i]); if (!pattern[i]) lost.push(q.skill); }
    await page.waitForSelector('.result');
    const text = await H.text(page, '.result');
    assert.match(text, /4 \/ 7/);
    assert.doesNotMatch(text, /Step passed/);
    assert.doesNotMatch(text, /is open/);
    assert.match(text, /Score 80% \(6 out of 7\) to open the next step/);
    assert.strictEqual(await page.locator('#ppNext').count(), 0);
    assert.strictEqual(await page.locator('.ppreview details.how').count(), 3, 'a "show me why" for each mistake only');
    assert.strictEqual(await page.locator('.ptitle', { hasText: 'Fix these first' }).count(), 1);
    assert.ok(await page.locator('.stats tbody tr').count() >= 1, 'marks by topic');
    assert.strictEqual((await stored(page)).papers.reason.steps['1'].passed, false);
    await page.click('#ppFix');
    await page.waitForSelector('.qcard .prompt');
    assert.ok(lost.includes((await H.currentQuestion(page)).skill), 'the practice is on a skill that lost a mark');
    const me = await stored(page);
    assert.strictEqual(me.papers.reason.history[0].score, 4);
    await page.click('#quit'); await page.waitForSelector('.welcome');
    await openPapers(page);
    assert.strictEqual(await page.locator('#papers-reason [data-paper]').count(), 1, 'step 2 is still shut');
  });

  test('papers: "Show me why" shows the explanation as formatted text, never as raw tags', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await watch(page);
    await openPapers(page);
    await start(page, 'arith', 1);
    for (let i = 0; i < 10; i++) await go(page, false);
    await page.waitForSelector('.result');
    const asked = await page.evaluate(() => window.__paper.map((q) => q.explain || ''));
    const boxes = page.locator('.ppreview details.how');
    assert.strictEqual(await boxes.count(), 10, 'a "show me why" for every mistake');
    for (let i = 0; i < 10; i++) await boxes.nth(i).locator('summary').click();
    const bodies = await page.locator('.ppreview .howbody').evaluateAll((els) => els.map((e) => ({ text: e.textContent, bold: e.querySelectorAll('b').length })));
    bodies.forEach((b, i) => assert.doesNotMatch(b.text, /<\/?[a-z][^>]*>/i, 'question ' + (i + 1) + ' shows raw tags: ' + b.text));
    assert.ok(asked.some((e) => e.includes('<b>')), 'this paper has a bold answer in an explanation to check');
    asked.forEach((e, i) => { if (e.includes('<b>') && !bodies[i].bold) assert.fail('question ' + (i + 1) + ' lost its bold answer: ' + bodies[i].text); });
    assert.deepStrictEqual(page.errors, []);
  });

  test('papers: a timed step counts down, and when time is up what she has not reached is marked not answered', async ({ open, url }) => {
    const page = await open({ storage: saved(PROGRESS({ 1: passed(10, 10), 2: passed(14, 15) })) });
    await H.load(page, url);
    await watch(page);
    await openPapers(page);
    assert.strictEqual(await page.locator('#papers-arith [data-paper]').count(), 3, 'steps 1 to 3 can be started');
    await start(page, 'arith', 3);
    assert.match(await H.text(page, '#ppClock'), /^(15:00|14:5\d)$/);
    for (let i = 0; i < 4; i++) await go(page, true);
    await page.clock.fastForward(8 * 60000);
    assert.match(await H.text(page, '#ppClock'), /^[67]:\d\d$/, 'it counts down');
    await page.clock.fastForward(8 * 60000);
    await page.waitForSelector('.result');
    const text = await H.text(page, '.result');
    assert.match(text, /4 \/ 15/);
    assert.match(text, /time was up/);
    assert.match(text, /11 questions not answered/);
    assert.match(text, /15:00/, 'she is never shown more than the time she had');
    assert.strictEqual(await page.locator('.ppreview > li').count(), 15);
    assert.strictEqual(await page.locator('.ppreview .mark.n').count(), 11);
    assert.match(await H.text(page, '.ppreview > li:nth-child(5)'), /Not answered/);
    assert.deepStrictEqual(page.errors, []);
  });

  test('papers: finishing a timed paper early stops the clock for good, and the full paper is the top of the ladder', async ({ open, url }) => {
    const page = await open({ storage: saved(PROGRESS({ 1: passed(10, 10), 2: passed(14, 15), 3: passed(14, 15) })) });
    await H.load(page, url);
    await watch(page);
    await openPapers(page);
    await start(page, 'arith', 4);
    assert.match(await H.text(page, '.counter'), /30:00|29:5\d/);
    await page.clock.fastForward(10 * 60000);
    await take(page, 30, true);
    const text = await H.text(page, '.result');
    assert.match(text, /30 \/ 30/);
    assert.match(text, /You passed the full paper!/);
    assert.match(text, /Full paper/, 'the badge');
    assert.strictEqual(await page.locator('#ppNext').count(), 0, 'nothing above the full paper');
    assert.match(text, /\b(10|11):\d\d\b/, 'about ten minutes taken');
    await page.clock.fastForward(40 * 60000);
    assert.strictEqual(await page.locator('.result').count(), 1, 'the old clock does not fire again');
    assert.strictEqual((await stored(page)).papers.arith.history.length, 1);
    assert.deepStrictEqual(page.errors, []);
  });

  test('papers: an empty answer is sent back; Skip counts as not right; stopping saves nothing', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await watch(page);
    await openPapers(page);
    await start(page, 'arith', 1);
    await page.click('#check');
    assert.strictEqual((await at(page)).n, 0, 'still on question 1');
    await page.click('#skip');
    assert.strictEqual((await at(page)).n, 1);
    await page.click('#quit');
    await page.waitForSelector('#papers-arith');
    assert.strictEqual((await stored(page)).papers.arith.history.length, 0, 'nothing saved');
    assert.strictEqual((await stored(page)).sessions.length, 0);
    await start(page, 'arith', 1);
    await page.click('#skip');
    for (let i = 1; i < 10; i++) await go(page, true);
    await page.waitForSelector('.result');
    assert.match(await H.text(page, '.ppreview > li:first-child'), /Skipped/);
    page.dialogAnswer = false;
    await page.click('#ppAgain'); await page.waitForSelector('.qcard .prompt');
    await page.click('#quit');
    assert.strictEqual(await page.locator('.qcard').count(), 1, 'saying no to "stop?" keeps her in the paper');
  });

  test('papers: the Parent view shows the ladder, and a backup keeps it', async ({ open, url }) => {
    const page = await open({ storage: saved(PROGRESS({ 1: passed(9, 10), 2: { best: 10, total: 15, tries: 2, passed: false } })) });
    await H.load(page, url);
    await H.goParent(page);
    const rows = await page.locator('#papersPanel tbody tr').evaluateAll((trs) => trs.map((r) => [...r.cells].map((c) => c.textContent.trim())));
    assert.deepStrictEqual(rows, [['Arithmetic', '1. Warm-up', '9 / 10 (passed)', '1'], ['Arithmetic', '2. Short paper', '10 / 15', '2']]);
    assert.match(await H.text(page, '#papersPanel'), /not the real tests/);
    const before = await stored(page);
    const out = await page.evaluate((p) => JSON.stringify(window.Maths.backup.sanitizeProfile(JSON.parse(p)).papers), JSON.stringify(before));
    assert.deepStrictEqual(JSON.parse(out), before.papers);
    await page.click('#pvPapers');
    await page.waitForSelector('#papers-arith');
  });

  test('papers: with nothing taken the Parent view says what they are; the home tile opens them; a phone has no side-to-side scrolling', async ({ open, url }) => {
    const page = await open({ storage: saved(), viewport: { width: 360, height: 740 }, touch: true });
    await H.load(page, url);
    await page.click('#moreWays summary');
    await page.click('#papersTile');
    await page.waitForSelector('#papers-arith');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'fits a phone');
    await start(page, 'arith', 1);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await page.click('#quit'); await page.waitForSelector('#papers-arith');
    await H.goParent(page);
    assert.match(await H.text(page, '#papersPanel'), /No practice papers taken yet/);
  });

  test('papers: the number pad works in a paper on a touch screen', async ({ open, url }) => {
    const page = await open({ storage: saved(), touch: true, viewport: { width: 820, height: 1180 } });
    await H.load(page, url);
    await watch(page);
    await H.goNav(page, 'Practice papers');
    await page.waitForSelector('#papers-arith');
    await start(page, 'arith', 1);
    assert.strictEqual(await page.locator('.kpad').count(), 1);
    const q = await at(page);
    for (const k of q.answer.replace('−', '-').match(/./g)) await page.tap('.kpad .kkey[data-k="' + k + '"]');
    await page.tap('#check');
    assert.strictEqual((await at(page)).n, 1);
  });
};
