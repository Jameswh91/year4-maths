/* Mini-lessons: offered after a check-up for weak skills, step-through cards, always skippable, never counted as practice. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const IDS = ['as-add', 'as-sub', 'pv-moreless', 'md-written', 'md-div-short', 'fr-equiv', 'fr-addsub', 'md-word'];
const store = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('y4maths.v2')));
const me = async (page) => { const db = await store(page); return db.profiles[db.current]; };
/* a learner whose check-up marked these skills "Practise next" */
const weak = (ids) => {
  const prof = { name: 'Sam', skills: {}, diag: { skills: {} } };
  ids.forEach((id) => { prof.diag.skills[id] = { status: 'gap', lvl: 1, ts: 1 }; });
  return { 'y4maths.v2': H.seedDB(prof) };
};
/* A lesson's cards are all generated when it opens, so "the last generated question" is no longer the one on screen.
   Remember the cards instead, and find the one whose prompt is showing. */
async function spyCards(page) {
  await page.evaluate(() => { const L = window.Maths.lessons, f = L.cards; window.__lcards = []; L.cards = function () { const c = f.apply(this, arguments); window.__lcards.push(...c); return c; }; });
}
const cardQ = (page) => page.evaluate(() => {
  const shown = document.querySelector('.prompt').innerHTML, c = window.__lcards.find((x) => x.q && x.q.prompt === shown);
  return c && { kind: c.q.kind, answer: c.q.answer, op: c.q.op || null, ladder: c.ladder ? c.ladder.length : 0, opOnly: !!c.opOnly };
});
async function openLesson(page, url) {
  await H.load(page, url);
  await spyCards(page);
  await H.goNav(page, 'Find my gaps');
  await page.click('#diagLearn');
  await page.waitForSelector('#lBody');
}
const noSideways = async (page, where) => {
  const o = await page.evaluate(() => ({ s: document.documentElement.scrollWidth, w: window.innerWidth }));
  assert.ok(o.s <= o.w, where + ' scrolls sideways (' + o.s + ' > ' + o.w + ')');
};

/* Idea card -> both examples, a step at a time -> "your turn". Stops on the try card. Returns facts about what it saw. */
async function walkToTry(page, check) {
  const saw = { steps: [], pictures: 0 };
  assert.strictEqual(await page.locator('.ltitle').count(), 1, 'starts with the idea card');
  assert.ok((await H.text(page, '.lbody')).length > 40, 'the idea has some words');
  if (check) await check('idea');
  await page.click('#lNext');
  for (const ex of [1, 2]) {
    await page.waitForSelector('.lkind:has-text("Example ' + ex + '")');
    assert.strictEqual(await page.locator('.lstep').count(), 0, 'no steps are shown before she asks');
    let n = 0;
    while (await page.locator('#lStep').count()) {
      await page.click('#lStep'); n++;
      assert.strictEqual(await page.locator('.lstep').count(), n, 'one more step each time');
      assert.ok(n < 25, 'runaway steps');
    }
    assert.ok(n >= 2, 'an example has at least two steps');
    if (await page.locator('.lpic').count()) saw.pictures++;
    saw.steps.push(n);
    assert.ok(!H.BAD_TEXT.test(await H.text(page, '#lBody')), 'junk text in example ' + ex);
    if (check) await check('example ' + ex);
    await page.click('#lNext');
  }
  await page.waitForSelector('.lkind:has-text("Your turn")');
  if (check) await check('try');
  return saw;
}
/* Answer the "your turn" (right or wrong) and read the feedback */
async function tryIt(page, right) {
  const q = await cardQ(page);
  if (await page.locator('[data-lop]').count()) {
    const sym = right ? q.op : ['+', '−', '×', '÷'].find((o) => o !== q.op);
    await page.click('[data-lop="' + sym + '"]');
  } else {
    await page.fill('#lA', right ? String(q.answer) : H.wrongFor(q));
    await page.click('#lCheck');
  }
  await page.waitForSelector('#lFb .fb.' + (right ? 'ok' : 'bad'));
  return q;
}

/* The three guided questions. plan: 'clean' (right straight away), 'hinted' (one hint, then right), 'shown' (asks for the
   answer), 'wrong' (a wrong answer). Clicks the button after each one. last = what the final button should say. */
async function guidedRun(page, plan, last, from) {
  from = from || 0;
  for (let k = 0; k < plan.length; k++) {
    await page.waitForSelector('.lkind:has-text("Guided practice ' + (from + k + 1) + ' of 3")');
    const q = await cardQ(page), how = plan[k];
    if (how === 'shown') await page.click('#gShow');
    else {
      if (how === 'hinted') { await page.click('#gHint'); assert.strictEqual(await page.locator('#gSteps .lstep').count(), 1, 'one hint at a time'); }
      if (q.opOnly) await page.click('[data-lop="' + (how === 'wrong' ? ['+', '−', '×', '÷'].find((o) => o !== q.op) : q.op) + '"]');
      else { await page.fill('#lA', how === 'wrong' ? H.wrongFor(q) : String(q.answer)); await page.click('#lCheck'); }
    }
    await page.waitForSelector('#lFb .fb.' + (how === 'clean' || how === 'hinted' ? 'ok' : 'bad'));
    if (from + k === 2 && last) assert.match(await H.text(page, '#lDone'), last);
    await page.click('#lDone');
  }
}
/* From the feedback on "your turn" through the guided questions (all right, no hints) and out into the next lesson or practice */
async function afterTry(page, plan) { await page.click('#lDone'); await guidedRun(page, plan || ['clean', 'clean', 'clean']); }

module.exports = (test) => {
  test('lessons: after a check-up, weak skills with a lesson are offered "Learn first", practice stays one click away', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.goNav(page, 'Find my gaps');
    await page.click('[data-diag="addsub"]');
    for (let i = 0; i < 60 && !(await page.locator('.result').count()); i++) { await page.waitForSelector('#unsure, .result'); if (await page.locator('#unsure').count()) await page.click('#unsure'); }
    await page.waitForSelector('.result');
    const learn = await H.text(page, '#dgLearn');
    assert.match(learn, /Learn first \(2 short lessons\)/, learn);
    assert.ok(await page.locator('#dgPractice.ghost').count(), 'practising is still offered, as the quieter button');
    assert.match(await H.text(page, '#app'), /skip a lesson at any time/);
    // a topic with no lessons gets no lesson button
    await page.click('#dgHub');
    await page.click('[data-diag="stats"]');
    for (let i = 0; i < 60 && !(await page.locator('.result').count()); i++) { await page.waitForSelector('#unsure, .result'); if (await page.locator('#unsure').count()) await page.click('#unsure'); }
    await page.waitForSelector('.result');
    assert.strictEqual(await page.locator('#dgLearn').count(), 0, 'no lessons written for statistics yet');
    assert.ok(await page.locator('#dgPractice:not(.ghost)').count());
  });

  test('lessons: not forced and not elsewhere: none on the home screen or a topic page', async ({ open, url }) => {
    const page = await open({ storage: weak(['as-sub']) });
    await H.load(page, url);
    assert.strictEqual(await page.locator('#diagLearn, #dgLearn, [id^="lesson"]').count(), 0);
    await page.click('.card[data-topic="addsub"]');
    assert.strictEqual(await page.locator('#diagLearn, #dgLearn').count(), 0);
  });

  test('lessons: the check-up hub offers them for weak skills, and not for skills without a lesson', async ({ open, url }) => {
    const withLesson = await open({ storage: weak(['as-sub']) });
    await H.load(withLesson, url);
    await H.goNav(withLesson, 'Find my gaps');
    assert.strictEqual(await withLesson.locator('#diagLearn').count(), 1);
    const without = await open({ storage: weak(['as-estimate']) });
    await H.load(without, url);
    await H.goNav(without, 'Find my gaps');
    assert.strictEqual(await without.locator('#diagLearn').count(), 0, 'no lesson for estimating yet');
    assert.strictEqual(await without.locator('#diagPractice').count(), 1);
  });

  test('lessons: a whole lesson, step by step, then straight into practice; nothing counts as a first try', async ({ open, url }) => {
    const page = await open({ storage: weak(['as-add', 'as-sub']) });
    await openLesson(page, url);
    assert.ok(!(await H.navShown(page)) || !(await page.locator('#nav').isVisible()), 'the sidebar is out of the way, like a round');
    assert.match(await H.text(page, '.counter'), /Lesson 1\/2/);
    const first = await walkToTry(page);
    assert.ok(first.steps.every((n) => n >= 2));
    await tryIt(page, true);
    assert.match(await H.text(page, '#lDone'), /Guided practice/, 'the guided step comes before the next lesson');
    await page.click('#lDone');
    await guidedRun(page, ['clean', 'clean', 'clean'], /Next lesson/);
    await page.waitForSelector('.ltitle');
    assert.match(await H.text(page, '.counter'), /Lesson 2\/2/);
    await walkToTry(page);
    await tryIt(page, false);
    const kind = await H.text(page, '#lFb');
    assert.match(kind, /Not quite, and that is fine/);
    assert.match(kind, /The answer is/);
    assert.match(kind, /Next you will try some with hints/);
    assert.match(await H.text(page, '#lDone'), /Guided practice/);
    // nothing so far counts as practice
    const before = await me(page);
    assert.ok(Object.values(before.skills).every((r) => !r.n), 'lesson answers are not first tries');
    await page.click('#lDone');
    await guidedRun(page, ['clean', 'clean', 'clean'], /Start practising/);
    await page.waitForSelector('#a');
    assert.match(await H.text(page, '.counter'), /1\s*\/\s*10/, 'practice starts');
    const q = await H.currentQuestion(page);
    assert.ok(['as-add', 'as-sub'].includes(q.skill), 'practising the skills she was just taught');
    const p = await me(page);
    const day = Object.keys(p.hist.days)[0];
    assert.strictEqual(p.hist.days[day]['as-add'].ls, 1);
    assert.strictEqual(p.hist.days[day]['as-sub'].ls, 1);
    assert.ok(!p.hist.days[day]['as-add'].n, 'a lesson is not a question');
    assert.ok(!p.hist.days[day]['as-add'].c && !p.hist.days[day]['as-add'].sn, 'neither is guided practice');
    assert.strictEqual(p.hist.days[day]['as-add'].gc, 3, 'but the three guided answers are kept apart');
  });

  test('lessons: Skip goes straight to practice and records nothing', async ({ open, url }) => {
    const page = await open({ storage: weak(['as-sub']) });
    await openLesson(page, url);
    await page.click('#lSkip');
    await page.waitForSelector('#a');
    assert.match(await H.text(page, '.counter'), /1\s*\/\s*10/);
    await H.answer(page, true); // the first answer triggers a save, so anything wrongly recorded by the skip reaches storage
    const p = await me(page);
    assert.ok(!JSON.stringify(p.hist.days).includes('"ls"'), 'a skipped lesson is not recorded as seen');
  });

  test('lessons: Back goes to the card before; the stop button asks first', async ({ open, url }) => {
    const page = await open({ storage: weak(['md-written']) });
    await openLesson(page, url);
    assert.strictEqual(await page.locator('#lBack').count(), 0, 'no Back on the first card');
    await page.click('#lNext');
    await page.waitForSelector('.lkind:has-text("Example 1")');
    await page.click('#lBack');
    assert.strictEqual(await page.locator('.ltitle').count(), 1, 'back to the idea');
    page.dialogAnswer = false;
    await page.click('#quit');
    assert.match(page.dialogs[0], /Stop the lesson/);
    assert.strictEqual(await page.locator('#lBody').count(), 1, 'cancelled: still in the lesson');
    page.dialogAnswer = true;
    await page.click('#quit');
    await page.waitForSelector('#diagLearn');
    await page.click('#diagPractice');
    await page.waitForSelector('#a');
    await H.answer(page, true); // triggers a save, so anything wrongly recorded by quitting would reach storage
    const p = await me(page);
    assert.ok(!JSON.stringify(p.hist.days).includes('"ls"'), 'an unfinished lesson is not recorded');
  });

  test('lessons: Enter alone works the whole way (focus follows the button)', async ({ open, url }) => {
    const page = await open({ storage: weak(['fr-addsub']) });
    await openLesson(page, url);
    await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'lNext');
    await page.keyboard.press('Enter');
    for (let ex = 1; ex <= 2; ex++) {
      await page.waitForSelector('.lkind:has-text("Example ' + ex + '")');
      for (let i = 0; i < 20 && (await page.locator('#lStep').count()); i++) {
        await page.waitForFunction(() => document.activeElement && ['lStep', 'lNext'].includes(document.activeElement.id));
        await page.keyboard.press('Enter');
      }
      await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'lNext');
      await page.keyboard.press('Enter');
    }
    await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'lA');
    const q = await cardQ(page);
    await page.keyboard.type(String(q.answer));
    await page.keyboard.press('Enter');
    await page.waitForSelector('#lFb .fb.ok');
    // and through the guided questions: the box is focused on arrival, Enter checks, Enter moves on
    await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'lDone');
    await page.keyboard.press('Enter');
    for (let k = 1; k <= 3; k++) {
      await page.waitForSelector('.lkind:has-text("Guided practice ' + k + ' of 3")');
      await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'lA');
      const g = await cardQ(page);
      await page.keyboard.type(String(g.answer));
      await page.keyboard.press('Enter');
      await page.waitForSelector('#lFb .fb.ok');
      await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'lDone');
      await page.keyboard.press('Enter');
    }
    await page.waitForSelector('#a');
  });

  test('lessons: "Need a hint?" shows the hint only when asked', async ({ open, url }) => {
    const page = await open({ storage: weak(['pv-moreless']) });
    await openLesson(page, url);
    await walkToTry(page);
    assert.ok(await page.locator('#lHintBox.hide').count(), 'hidden at first');
    await page.click('#lHint');
    assert.strictEqual(await page.locator('#lHintBox.hide').count(), 0);
    assert.ok((await H.text(page, '#lHintBox')).length > 10);
  });

  test('lessons: the word-problem lesson asks for the operation, and shows the bar model after a wrong one', async ({ open, url }) => {
    const page = await open({ storage: weak(['md-word']) });
    await openLesson(page, url);
    assert.strictEqual(await page.locator('.lfig svg.barmodel').count(), 2, 'the idea shows a multiply and a divide picture');
    await walkToTry(page);
    assert.strictEqual(await page.locator('[data-lop]').count(), 4);
    await tryIt(page, false);
    assert.strictEqual(await page.locator('#lFb svg.barmodel').count(), 1);
    assert.match(await H.text(page, '#lFb'), /needs (multiplication|division)/);
  });

  test('lessons: every pilot lesson plays through, with clean text, on a laptop and on a 320px phone', async ({ open, url }) => {
    for (const viewport of [{ width: 1280, height: 800 }, { width: 320, height: 640 }]) {
      for (const id of IDS) {
        const page = await open({ viewport, storage: weak([id]) });
        await openLesson(page, url);
        await walkToTry(page, (where) => noSideways(page, id + ' ' + where + ' @' + viewport.width));
        await tryIt(page, true);
        await noSideways(page, id + ' feedback @' + viewport.width);
        assert.ok(!H.BAD_TEXT.test(await H.text(page, '#lFb')), id + ' feedback has junk text');
        await page.click('#lDone');
        // the guided questions too: a hint, the answer shown, and a wrong answer all fit on the screen
        await page.waitForSelector('.lkind:has-text("Guided practice 1 of 3")');
        await noSideways(page, id + ' guided @' + viewport.width);
        await page.click('#gHint');
        await noSideways(page, id + ' guided hint @' + viewport.width);
        assert.ok(!H.BAD_TEXT.test(await H.text(page, '#lBody')), id + ' guided question has junk text');
        await page.click('#gShow');
        await page.waitForSelector('#lFb .fb.bad');
        await noSideways(page, id + ' guided answer shown @' + viewport.width);
        assert.ok(!H.BAD_TEXT.test(await H.text(page, '#lFb')), id + ' guided feedback has junk text');
        await page.click('#lDone');
        await guidedRun(page, ['wrong', 'clean'], null, 1);
        await page.waitForSelector('#a');
        await page.context().close();
      }
    }
  });

  test('parent view: after a lesson and some practice, "what happened next?" shows before and since', async ({ open, url }) => {
    const page = await open({ storage: weak(['as-sub']) });
    await openLesson(page, url);
    await walkToTry(page);
    await tryIt(page, true);
    await afterTry(page);
    await page.waitForSelector('#a');
    await H.playRound(page, [true, true, true, false, true, true, true, true, false, true]);
    await page.click('#home');
    await H.goNav(page, 'Parent view');
    await page.click('#pvJourney');
    await page.waitForSelector('#lessonsPanel');
    const t = await H.text(page, '#lessonsPanel');
    assert.match(t, /Subtracting \(column method\)/);
    assert.match(t, /check-up: Practise next/, 'before: no practice yet, but the check-up said where she started');
    assert.match(t, /8 of 10 \(80%\)/, 'since: her ten first tries');
    assert.match(t, /not that the lesson caused it/);
    assert.ok(!H.BAD_TEXT.test(t));
    await page.setViewportSize({ width: 320, height: 700 });
    await noSideways(page, 'journey with the lessons panel');
  });

  test('guided practice: three questions after "your turn", hints one at a time, recorded apart from first tries', async ({ open, url }) => {
    const page = await open({ storage: weak(['as-sub']) });
    await openLesson(page, url);
    await walkToTry(page);
    await tryIt(page, true);
    await page.click('#lDone');
    await page.waitForSelector('.lkind:has-text("Guided practice 1 of 3")');
    assert.strictEqual(await page.locator('#lBack').count(), 0, 'no Back inside guided practice (it would allow answering twice)');
    assert.match(await H.text(page, '#lBody'), /ask for a hint/i);
    assert.match(await H.text(page, '#gHint'), /^Show me a hint$/);
    assert.strictEqual(await page.locator('#gSteps .lstep').count(), 0, 'no hint until she asks');
    const q = await cardQ(page);
    // every hint, one at a time; never the "answer" step; the button says how many are left, then goes
    let shown = 0;
    while (await page.locator('#gHint:not(.hide)').count()) {
      await page.click('#gHint'); shown++;
      assert.strictEqual(await page.locator('#gSteps .lstep').count(), shown);
      assert.ok(shown < 25, 'runaway hints');
    }
    assert.strictEqual(shown, q.ladder, 'the ladder has as many rungs as the card says');
    assert.ok(shown >= 1);
    assert.ok(!/The answer is/.test(await H.text(page, '#gSteps')), 'hints stop short of "The answer is"');
    assert.ok(!H.BAD_TEXT.test(await H.text(page, '#gSteps')));
    // right after hints
    await page.fill('#lA', String(q.answer));
    await page.click('#lCheck');
    await page.waitForSelector('#lFb .fb.ok');
    assert.match(await H.text(page, '#lFb'), /with a hint/);
    assert.strictEqual(await page.locator('#lCheck:not(.hide)').count(), 0, 'the question is closed once answered');
    assert.strictEqual(await page.locator('#gHint:not(.hide), #gShow:not(.hide)').count(), 0, 'no more hint buttons');
    assert.match(await H.text(page, '#lDone'), /Next question/);
    await page.click('#lDone');
    // second: wrong answer, so the answer is shown and she moves on
    await page.waitForSelector('.lkind:has-text("Guided practice 2 of 3")');
    const q2 = await cardQ(page);
    await page.fill('#lA', H.wrongFor(q2));
    await page.click('#lCheck');
    await page.waitForSelector('#lFb .fb.bad');
    const bad = await H.text(page, '#lFb');
    assert.match(bad, /Not quite, and that is fine/);
    assert.ok(bad.replace(/,/g, '').includes(String(q2.answer)), 'the answer is shown: ' + bad);
    await page.click('#lDone');
    // third: asks for the answer
    await page.waitForSelector('.lkind:has-text("Guided practice 3 of 3")');
    await page.click('#gShow');
    assert.match(await H.text(page, '#lFb'), /Here is the answer/);
    assert.match(await H.text(page, '#lDone'), /Start practising/);
    // nothing so far counts as practice, but the three are kept
    let p = await me(page);
    const e = () => p.hist.days['2026-12-02']['as-sub'];
    assert.ok(Object.values(p.skills).every((r) => !r.n), 'guided answers are not first tries');
    p = await me(page);
    assert.deepStrictEqual(['gc', 'gh', 'gs'].map((k) => e()[k] || 0), [0, 1, 2], 'one right with hints, two needed the answer');
    assert.ok(!e().n && !e().c && !e().sn, 'and not a first try or a similar question');
    assert.strictEqual(e().l, 1, 'her level is untouched');
    await page.click('#lDone');
    await page.waitForSelector('#a');
  });

  test('guided practice: a skill that needed the answer more often than it went right shows in Weak spots, and the journey says how much help', async ({ open, url }) => {
    const page = await open({ storage: weak(['fr-addsub']) });
    await openLesson(page, url);
    await walkToTry(page);
    await tryIt(page, true);
    await afterTry(page, ['shown', 'wrong', 'clean']);
    await page.waitForSelector('#a');
    await page.click('#quit').catch(() => {});
    await H.goNav(page, 'Parent view');
    const need = await H.text(page, '#weak');
    assert.match(need, /Practise weak spots/);
    assert.match(await H.text(page, '.panel:has(#weak)'), /Adding & subtracting fractions · needed help in a lesson/);
    await page.click('#pvJourney');
    await page.waitForSelector('#guidedPanel');
    const t = await H.text(page, '#guidedPanel');
    assert.match(t, /Adding & subtracting fractions\s+1\s+0\s+2/, t);
    assert.match(t, /early indication/);
    assert.match(t, /do not count as first tries/);
    await page.setViewportSize({ width: 320, height: 700 });
    await noSideways(page, 'journey with the guided panel');
  });

  test('guided practice: getting it right with no hints does not flag the skill', async ({ open, url }) => {
    const page = await open({ storage: weak(['fr-addsub']) });
    await openLesson(page, url);
    await walkToTry(page);
    await tryIt(page, true);
    await afterTry(page, ['clean', 'hinted', 'shown']);
    await page.waitForSelector('#a');
    await page.click('#quit').catch(() => {});
    await H.goNav(page, 'Parent view');
    assert.strictEqual(await page.locator('#weak').count(), 0, 'one clean and one shown: not more shown than clean');
  });

  test('guided practice: the word-problem lesson asks for the operation, and the hints never name it', async ({ open, url }) => {
    const page = await open({ storage: weak(['md-word']) });
    await openLesson(page, url);
    await walkToTry(page);
    await tryIt(page, true);
    await page.click('#lDone');
    await page.waitForSelector('.lkind:has-text("Guided practice 1 of 3")');
    assert.strictEqual(await page.locator('[data-lop]').count(), 4);
    while (await page.locator('#gHint:not(.hide)').count()) await page.click('#gHint');
    assert.strictEqual(await page.locator('#gSteps .lstep').count(), 2, 'read it, then draw it');
    assert.strictEqual(await page.locator('#gSteps svg.barmodel').count(), 1, 'the hint draws the bar');
    assert.ok(!/Choose the operation/i.test(await H.text(page, '#gSteps')));
    const q = await cardQ(page);
    const wrong = ['+', '−', '×', '÷'].find((o) => o !== q.op);
    await page.click('[data-lop="' + wrong + '"]');
    await page.waitForSelector('#lFb .fb.bad');
    assert.match(await H.text(page, '#lFb'), /needs (multiplication|division)/);
    assert.strictEqual(await page.locator('.opbtn:disabled').count(), 4, 'buttons close once she has chosen');
  });

  test('guided practice: Skip still goes to practice, and an unfinished guided step records only what was answered', async ({ open, url }) => {
    const page = await open({ storage: weak(['as-add']) });
    await openLesson(page, url);
    await walkToTry(page);
    await tryIt(page, true);
    await page.click('#lDone');
    await page.waitForSelector('.lkind:has-text("Guided practice 1 of 3")');
    await page.click('#gShow');
    await page.click('#lDone');
    await page.waitForSelector('.lkind:has-text("Guided practice 2 of 3")');
    await page.click('#lSkip');
    await page.waitForSelector('#a');
    await H.answer(page, true); // a save, so anything not yet written would reach storage
    const p = await me(page);
    const e = p.hist.days['2026-12-02']['as-add'];
    assert.strictEqual(e.gs, 1, 'only the one she answered');
    assert.ok(!e.gc && !e.gh);
  });

  test('parent view: no lessons, no panel', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.goNav(page, 'Parent view');
    await page.click('#pvJourney');
    await page.waitForSelector('#journeyHead');
    assert.strictEqual(await page.locator('#lessonsPanel').count(), 0);
    assert.strictEqual(await page.locator('#guidedPanel').count(), 0);
  });

  test('backup keeps which lessons were seen', async ({ open, url }) => {
    const page = await open({ storage: weak(['as-add']) });
    await openLesson(page, url);
    await walkToTry(page);
    await tryIt(page, true);
    await afterTry(page, ['clean', 'hinted', 'shown']);
    await page.waitForSelector('#a');
    await page.click('#quit');
    await H.goNav(page, 'Parent view');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bkAll')]);
    const text = require('fs').readFileSync(await dl.path(), 'utf8');
    const file = JSON.parse(text);
    assert.strictEqual(file.learners[0].hist.days['2026-12-02']['as-add'].ls, 1);
    assert.deepStrictEqual([1, 1, 1], ['gc', 'gh', 'gs'].map((k) => file.learners[0].hist.days['2026-12-02']['as-add'][k]), 'guided practice is in the backup');
    const other = await open();
    await H.load(other, url);
    await H.goNav(other, 'Parent view');
    await other.setInputFiles('#restoreFile', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    await other.click('#rsAdd');
    await other.waitForSelector('.notice');
    const db = await store(other);
    const restored = db.order.map((id) => db.profiles[id]).find((p) => p.hist.days['2026-12-02']);
    assert.strictEqual(restored.hist.days['2026-12-02']['as-add'].ls, 1);
    assert.strictEqual(restored.hist.days['2026-12-02']['as-add'].gs, 1, 'and comes back on restore');
  });
};
