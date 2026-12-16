/* The Parent view's "What counts" panel (docs/plans/parent-clear-what-counts): its place and wording, and each statement
 * about stars, levels and practice days proved by driving the real app, so the panel cannot go out of date quietly.
 * The wording below is copied from the plan's spec, not from the app: if either side changes, a test here fails. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const H = require('../helpers');

const KEY = 'y4maths.v2';
const TOPIC = 'place', SK = 'pv-order';
const DAYS = { '2026-11-28': 1, '2026-11-29': 1, '2026-11-30': 1 };
const POINTER = 'What counts for stars, levels and days is in one place: see What counts on the Progress tab.';

const ROWS = [
  ['Stars, coins and badges', 'Only when a round or check is finished with at least half right: 1 star for half right or better, 2 for 7 in 10 or better, 3 for 9 in 10 or better. Under half earns none, so guessing does not pay. A finished check-up (Find my gaps) always earns stars.'],
  ['Levels', "Practice rounds move a skill's level after every first-try answer, even in a round she stops: up after 4 right in a row, down after 2 wrong in her last 3. A check-up (Find my gaps) sets each skill's level from its result as soon as that skill is done, and you can set one yourself on the Skills tab."],
  ['Skill stars', 'Each topic card on the home screen shows a total of stars. Each skill adds 0 to 3: 0 if she has no recorded answers on it yet, 1 at Level 1, 2 at Level 2, and 2 at Level 3 until she has 6 or more recent answers with at least 8 in 10 right, then 3. The total follows her levels, so it moves during a round, not only when it ends.'],
  ['Practice days', 'Finishing a round counts that day as a practice day, even a round with under half right. A round she stops part-way does not, except the 2-minute go, which counts when the clock runs out or she presses Finish (a 2-minute go with no answers adds none).'],
  ['Review schedule', 'Practice rounds only: the Review schedule on the Skills tab changes when a round is finished, using first tries.'],
  ['Other activities', "Quick facts, times tables, the 2-minute go, practice papers, checkpoints, skill checks (Show you've got it) and Fact and story never change a skill's level or the review schedule. A paper, checkpoint or skill check she stops is not marked or saved. Lessons and guided practice earn no stars, coins or day."],
  ['Skill labels', 'The Progress journey labels each skill Strong, Secure, Getting there or Practise next. Practice decides once she has at least 5 recent answers on it; before that, her latest check-up does; with neither it says Not tried yet. On a topic page she sees New, Getting there or Got it (Got it is Secure or Strong).'],
  ['First tries and help', 'Hints, worked steps, the similar question after a mistake and guided answers are kept apart. They never move a level or a label. An answer sent back to be written differently is not counted.'],
  ['Early indication', 'In the weekly summary and the Progress journey, a figure is tagged "early indication" when it rests on few answers: fewer than 10 first tries on a skill, fewer than 20 overall, or fewer than 6 guided answers.'],
];

/* Mia with some progress: 90 coins earned, three practice days (none for 2 Dec 2026), a few skills at mixed levels */
const BASE_SKILLS = {
  'pv-digit': { lvl: 1, n: 5, c: 3, streak: 0, recent: [1, 0, 1, 1, 0] },
  'as-add': { lvl: 2, n: 8, c: 6, streak: 1, recent: [1, 1, 0, 1, 1, 0, 1, 1] },
};
const prof = (skills, extra) => ({ name: 'Mia', skills: Object.assign({}, BASE_SKILLS, skills || {}), badges: { 'first-steps': 1 }, stars: 5, coins: 50, earned: 90, days: DAYS, ...extra });
const saved = (skills, extra, prefs) => {
  const db = JSON.parse(H.seedDB(prof(skills, extra)));
  Object.assign(db.prefs, prefs || {});
  return { [KEY]: JSON.stringify(db) };
};
const L2_ABOUT_TO_GO_UP = { [SK]: { lvl: 2, n: 10, c: 8, streak: 3, recent: [1, 0, 1, 1, 0, 1, 1, 1, 1, 1] } };
const L2_TWO_IN_A_ROW = { [SK]: { lvl: 2, n: 10, c: 7, streak: 2, recent: [1, 1, 0, 1, 0, 1, 1, 0, 1, 1] } };
const L3_EIGHT_IN_TEN = { [SK]: { lvl: 3, n: 10, c: 8, streak: 3, recent: [0, 1, 1, 1, 0, 1, 1, 1, 1, 1] } };

const profile = (page) => page.evaluate((k) => { const db = JSON.parse(localStorage.getItem(k)); return db.profiles[db.current]; }, KEY);
const rowText = (page, term) => page.locator('#countsPanel li').filter({ has: page.locator('b', { hasText: term }) })
  .evaluate((li) => li.textContent.replace(li.querySelector('b').textContent, '').trim());
const panelTerms = (page) => page.$$eval('#countsPanel li > b', (bs) => bs.map((b) => b.textContent));
const panelIds = (page) => page.$$eval('#ppanel-progress > .panel, #ppanel-progress > section, #ppanel-progress > div[id]', (els) => els.map((e) => e.id).filter(Boolean));
const coinsEarned = async (page) => Number((await H.text(page, '#coinsPanel')).match(/(\d+) coins earned/)[1]);
const dayCount = async (page) => Number((await H.text(page, '#daysPanel')).match(/Practised on (\d+) of the last 14 days/)[1]);
const todayOn = async (page) => (await page.locator('#daysPanel .calday i.today.on').count()) === 1;
const levelOf = async (page, id) => { await H.goParent(page, 'skills'); return Number(await page.$eval('select[data-lvl="' + id + '"]', (e) => e.value)); };
const openParent = async (page) => { await H.goParent(page); await page.waitForSelector('#countsPanel'); };
/* the statement the panel makes in this row must contain these words (the test reads it from the live panel) */
const claim = async (page, term, ...fragments) => {
  await openParent(page);
  const t = await rowText(page, term);
  for (const f of fragments) assert.ok(t.includes(f), 'the "' + term + '" row should say "' + f + '" but reads: ' + t);
};
const home = (page) => H.goNav(page, 'Home');
const startSkill = async (page, id) => { await page.click('.card[data-topic="' + TOPIC + '"]'); await page.click('[data-skill="' + id + '"]'); await page.waitForSelector('.qcard .prompt'); };
/* a first-try answer, then on to the next question (a wrong answer skips the similar question) */
const answerAndNext = async (page, right) => { await H.answer(page, right); await page.click('#next'); await page.waitForSelector('.qcard .prompt'); };
const stop = async (page) => { await page.click('#quit'); await page.waitForSelector('.welcome'); };
const fullRound = async (page, pattern) => { await page.click('.card[data-topic="' + TOPIC + '"]'); await page.click('#go'); await page.waitForSelector('.qcard .prompt'); await H.playRound(page, pattern); };
const pat = (right) => Array.from({ length: 10 }, (_, i) => i < right);

module.exports = (test) => {
  /* ---------- where the panel is and what it says (AC-01 to AC-09) ---------- */
  test('counts: a brand-new learner sees What counts last on Progress, after Coins, with nine plain rows and nothing to press', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await openParent(page);
    const ids = await panelIds(page);
    assert.deepStrictEqual(ids.slice(-2), ['coinsPanel', 'countsPanel'], 'order: ' + ids.join(', '));
    assert.strictEqual(await H.text(page, '#countsPanel h2'), 'What counts');
    assert.deepStrictEqual(await panelTerms(page), ROWS.map((r) => r[0]));
    assert.strictEqual(await page.locator('#countsPanel li').count(), 9);
    assert.strictEqual(await page.locator('#countsPanel li:visible').count(), 9, 'all nine rows are visible without opening anything');
    assert.strictEqual(await page.locator('#countsPanel button, #countsPanel a, #countsPanel input, #countsPanel select, #countsPanel details, #countsPanel [tabindex]').count(), 0, 'plain text: nothing to press, fold or fill in');
    assert.strictEqual(await page.locator('#countsPanel ul[role="list"]').count(), 1, 'the list keeps list semantics');
  });

  test('counts: with progress the panel is still last after Coins, the Coins panel is unchanged, and the text survives a reload', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await openParent(page);
    const ids = await panelIds(page);
    assert.deepStrictEqual(ids.slice(-2), ['coinsPanel', 'countsPanel']);
    assert.match(await H.text(page, '#coinsPanel'), /90 coins earned · 0 spent in the shop · 50 saved/);
    const before = await H.text(page, '#countsPanel');
    await H.reload(page);
    await openParent(page);
    assert.deepStrictEqual((await panelIds(page)).slice(-2), ['coinsPanel', 'countsPanel']);
    assert.strictEqual(await H.text(page, '#countsPanel'), before);
  });

  test('counts: a damaged save still shows the panel, worded the same', async ({ open, url }) => {
    const page = await open({ storage: { [KEY]: '{"v":2,"current":"pseed1","order":["pseed1"],"profiles":{"pseed1":{"name":"Mi' } });
    await page.goto(url);
    await page.waitForSelector('#app .welcome');
    await H.nameIs(page, 'Mia'); // a damaged save falls back to a fresh start, which asks for a name
    await openParent(page);
    assert.deepStrictEqual((await panelIds(page)).slice(-2), ['coinsPanel', 'countsPanel']);
    assert.deepStrictEqual(await panelTerms(page), ROWS.map((r) => r[0]));
    for (const [term, text] of ROWS) assert.strictEqual(await rowText(page, term), text, 'row "' + term + '"');
  });

  test('counts: each row says exactly what the plan says, the same for a new learner and one with progress', async ({ open, url }) => {
    for (const storage of [undefined, saved()]) {
      const page = await open(storage ? { storage } : undefined);
      await H.load(page, url);
      if (!storage) await H.nameIs(page, 'Mia');
      await openParent(page);
      for (const [term, text] of ROWS) assert.strictEqual(await rowText(page, term), text, 'row "' + term + '"');
    }
  });

  /* ---------- the wording proved against behaviour (AC-10): stars, coins and practice days ---------- */
  for (const [right, stars, label] of [[4, 0, 'just under half earns no stars or coins'], [5, 1, 'exactly half earns 1 star'], [7, 2, '7 in 10 earns 2 stars'], [9, 3, '9 in 10 earns 3 stars']]) {
    test('counts: a finished round of ' + right + ' in 10: ' + label + ', and the day still counts', async ({ open, url }) => {
      const page = await open({ storage: saved() });
      await H.load(page, url);
      await openParent(page);
      assert.strictEqual(await dayCount(page), 3);
      assert.strictEqual(await coinsEarned(page), 90);
      await home(page);
      await fullRound(page, pat(right));
      if (stars === 0) {
        assert.match(await H.text(page, '.result'), /No stars or coins this time/);
        assert.strictEqual(await page.locator('.result .stars').count(), 0);
      } else {
        assert.strictEqual(await page.getAttribute('.result .stars', 'aria-label'), stars + ' out of 3 stars');
      }
      await openParent(page);
      if (stars === 0) assert.strictEqual(await coinsEarned(page), 90, 'no coins');
      else assert.ok((await coinsEarned(page)) > 90, 'coins were earned');
      assert.strictEqual(await dayCount(page), 4, 'a finished round is a practice day even with under half right');
      assert.ok(await todayOn(page), '2 Dec 2026 is marked');
      await claim(page, 'Stars, coins and badges', '1 star for half right or better, 2 for 7 in 10 or better, 3 for 9 in 10 or better', 'Under half earns none');
      await claim(page, 'Practice days', 'Finishing a round counts that day as a practice day, even a round with under half right');
    });
  }

  /* ---------- levels (AC-10) ---------- */
  test('counts: 3 right in a row does not raise a level', async ({ open, url }) => {
    const page = await open({ storage: saved(L2_TWO_IN_A_ROW) });
    await H.load(page, url);
    assert.strictEqual(await levelOf(page, SK), 2);
    await home(page);
    await startSkill(page, SK);
    await H.answer(page, true);
    await stop(page);
    assert.strictEqual(await levelOf(page, SK), 2, 'the 3rd right in a row is not enough');
    await claim(page, 'Levels', 'up after 4 right in a row');
  });

  test('counts: the 4th right in a row raises a level, even in a round she stops, and a stopped round adds no day or coins', async ({ open, url }) => {
    const page = await open({ storage: saved(L2_ABOUT_TO_GO_UP) });
    await H.load(page, url);
    assert.strictEqual(await levelOf(page, SK), 2);
    await home(page);
    await startSkill(page, SK);
    await H.answer(page, true);
    await stop(page);
    assert.strictEqual(await levelOf(page, SK), 3, 'the stopped round kept its level rise');
    await openParent(page);
    assert.strictEqual(await dayCount(page), 3, 'a stopped round is not a practice day');
    assert.ok(!(await todayOn(page)));
    assert.strictEqual(await coinsEarned(page), 90, 'and earns nothing');
    await claim(page, 'Levels', "Practice rounds move a skill's level after every first-try answer, even in a round she stops", 'up after 4 right in a row');
    await claim(page, 'Practice days', 'A round she stops part-way does not');
  });

  test('counts: a level goes down after 2 wrong in her last 3 (wrong, then wrong), kept when the round is stopped', async ({ open, url }) => {
    const page = await open({ storage: saved(L3_EIGHT_IN_TEN) });
    await H.load(page, url);
    assert.strictEqual(await levelOf(page, SK), 3);
    await home(page);
    await startSkill(page, SK);
    await H.answer(page, false);
    await stop(page);
    assert.strictEqual(await levelOf(page, SK), 3, '1 wrong in her last 3 is not enough');
    await home(page);
    await startSkill(page, SK);
    await H.answer(page, false);
    await stop(page);
    assert.strictEqual(await levelOf(page, SK), 2, '2 wrong in her last 3');
    await openParent(page);
    assert.strictEqual(await dayCount(page), 3);
    assert.strictEqual(await coinsEarned(page), 90);
    await claim(page, 'Levels', 'down after 2 wrong in her last 3');
  });

  test('counts: wrong, right, wrong also lowers a level (the 3 need not be in a row)', async ({ open, url }) => {
    const page = await open({ storage: saved(L3_EIGHT_IN_TEN) });
    await H.load(page, url);
    await startSkill(page, SK);
    await answerAndNext(page, false);
    await answerAndNext(page, true);
    await stop(page);
    assert.strictEqual(await levelOf(page, SK), 3, 'wrong then right is still Level 3');
    await home(page);
    await startSkill(page, SK);
    await H.answer(page, false);
    await stop(page);
    assert.strictEqual(await levelOf(page, SK), 2, 'wrong, right, wrong is 2 wrong in her last 3');
    await claim(page, 'Levels', 'down after 2 wrong in her last 3');
  });

  /* ---------- the 2-minute go (AC-10, AC-05) ---------- */
  const goFact = async (page) => { const [a, b] = (await page.innerText('.mtc-q')).match(/\d+/g).map(Number); return a * b; };
  const goRight = async (page) => { const ans = await goFact(page); await page.fill('#a', String(ans)); await page.press('#a', 'Enter'); };
  const startGo = async (page) => { await H.goNav(page, 'Times tables'); await page.waitForSelector('.tmap'); await page.click('#goStart'); await page.waitForSelector('.mtc-q'); };

  test('counts: the 2-minute go counts as a practice day when she presses Finish after answering, and changes no level or review', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    const before = JSON.stringify((await profile(page)).skills);
    await startGo(page);
    await goRight(page);
    await page.click('#quit'); // labelled Finish
    await page.waitForSelector('.result');
    await openParent(page);
    assert.strictEqual(await dayCount(page), 4);
    assert.ok(await todayOn(page));
    assert.strictEqual(JSON.stringify((await profile(page)).skills), before, 'no skill level or review changed (the review schedule is stored on each skill)');
    await claim(page, 'Practice days', 'except the 2-minute go, which counts when the clock runs out or she presses Finish');
    await claim(page, 'Other activities', 'the 2-minute go');
  });

  test('counts: the 2-minute go with no answers adds no practice day and no coins', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await startGo(page);
    await page.click('#quit');
    await page.waitForSelector('.tmap');
    await openParent(page);
    assert.strictEqual(await dayCount(page), 3);
    assert.strictEqual(await coinsEarned(page), 90);
    await claim(page, 'Practice days', 'a 2-minute go with no answers adds none');
  });

  test('counts: the 2-minute go counts when the clock runs out', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await startGo(page);
    await goRight(page); // a right answer: a wrong one would pause the clock
    await page.clock.fastForward(121000);
    await page.waitForSelector('.result');
    await openParent(page);
    assert.strictEqual(await dayCount(page), 4);
    assert.ok(await todayOn(page));
    await claim(page, 'Practice days', 'counts when the clock runs out');
  });

  /* ---------- a stopped practice paper (AC-10, AC-06) ---------- */
  test('counts: a practice paper she stops is not marked or saved, and changes no level, review, coin or day', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await page.evaluate(() => { const P = window.Maths.papers, b = P.build; P.build = function () { const r = b.apply(this, arguments); window.__paper = r; return r; }; });
    const watched = ['skills', 'coins', 'earned', 'stars', 'days', 'papers', 'sessions', 'badges'];
    const snapshot = async () => { const p = await profile(page); return JSON.stringify(watched.map((k) => p[k])); };
    const before = await snapshot();
    await H.goNav(page, 'Practice papers');
    await page.waitForSelector('#papers-arith');
    await page.click('[data-paper="arith"][data-step="1"]');
    await page.waitForSelector('.qcard .prompt');
    for (const right of [true, false, true, false]) {
      const q = await page.evaluate(() => { const n = Number(document.querySelector('.progress').getAttribute('aria-valuenow')), x = window.__paper[n]; return { kind: x.kind, answer: String(x.answer) }; });
      await page.fill('#a', right ? q.answer : H.wrongFor(q));
      await page.click('#check');
    }
    await page.click('#quit');
    await page.waitForSelector('#papers-arith');
    assert.strictEqual(await snapshot(), before, 'nothing about the learner changed');
    await openParent(page);
    assert.strictEqual(await dayCount(page), 3);
    assert.strictEqual(await coinsEarned(page), 90);
    await claim(page, 'Other activities', 'A paper, checkpoint or skill check she stops is not marked or saved');
  });

  // This tests the test: it shows claim() really compares against the live panel. The tie between wording and behaviour is the
  // claim() calls in the tests above (and TC-32, a manual check that breaking either side fails the spec).
  test('counts: the wording and the behaviour are tied: a changed sentence fails the comparison', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await openParent(page);
    // the claim helper really does compare against the live panel: a sentence that is not there must fail
    await assert.rejects(claim(page, 'Levels', 'up after 5 right in a row'), /should say/);
    await assert.rejects(claim(page, 'Stars, coins and badges', '1 star for under half right'), /should say/);
  });

  /* ---------- the pointers in the two existing folds (AC-11) ---------- */
  const lastPara = (page, scope) => page.$eval(scope + ' .howbody p:last-child', (p) => ({ text: p.textContent, bold: !!p.querySelector('b, strong'), weight: getComputedStyle(p).fontWeight }));
  for (const [label, storage] of [['with progress', saved()], ['for a new learner', undefined]]) {
    test('counts: the Coins fold ends with the pointer to What counts ' + label, async ({ open, url }) => {
      const page = await open(storage ? { storage } : undefined);
      await H.load(page, url);
      if (!storage) await H.nameIs(page, 'Mia');
      await openParent(page);
      await page.click('#coinsPanel details.how summary');
      const body = await H.text(page, '#coinsPanel .howbody');
      assert.match(body, /^Her rank \(Spark up to Legend\) goes up with the coins earned in total/);
      assert.ok(body.includes('Coins are earned for finishing a round'));
      assert.ok(body.endsWith(POINTER), 'the pointer is the last sentence');
      assert.strictEqual(body.split(POINTER).length - 1, 1, 'once');
      const last = await lastPara(page, '#coinsPanel');
      assert.strictEqual(last.text, POINTER);
      assert.ok(!last.bold);
      assert.strictEqual(last.weight, await page.$eval('#coinsPanel .howbody p:first-child', (p) => getComputedStyle(p).fontWeight), 'same style as the rest of the fold');
    });
  }

  test('counts: the Levels fold on the Skills tab ends with the pointer to What counts', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await H.goParent(page, 'skills');
    await page.click('#allSkills details.how summary');
    const body = await H.text(page, '#allSkills .howbody');
    assert.ok(body.startsWith('Levels adjust automatically: up after 4 right in a row, down after 2 wrong in the last 3.'));
    assert.ok(body.endsWith(POINTER));
    assert.strictEqual(body.split(POINTER).length - 1, 1);
    const last = await lastPara(page, '#allSkills');
    assert.ok(!last.bold);
  });

  /* ---------- accessibility (AC-12) ---------- */
  const noSidewaysScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1 && document.getElementById('countsPanel').scrollWidth <= document.getElementById('countsPanel').clientWidth + 1);
  for (const colorScheme of ['light', 'dark']) {
    test('counts: no axe violations in the ' + colorScheme + ' theme', async ({ open, url }) => {
      const page = await open({ colorScheme, storage: saved() });
      await H.load(page, url);
      await openParent(page);
      const found = await H.axeViolations(page);
      assert.deepStrictEqual(found, [], JSON.stringify(found));
      assert.deepStrictEqual(await H.lowContrast(page, '#countsPanel *'), []);
    });
  }

  for (const colorScheme of ['light', 'dark']) {
    for (const size of ['normal', 'large', 'larger']) {
      test('counts: ' + colorScheme + ' theme, text size ' + size + ': no axe violations, readable, nothing scrolls sideways', async ({ open, url }) => {
        const page = await open({ colorScheme, storage: saved(null, null, { textSize: size }) });
        await H.load(page, url);
        await openParent(page);
        assert.deepStrictEqual(await H.axeViolations(page), []);
        assert.deepStrictEqual(await H.lowContrast(page, '#countsPanel *'), []);
        assert.ok(await noSidewaysScroll(page), 'no sideways scroll');
      });
    }

    for (const size of ['normal', 'larger']) {
      test('counts: at 320px, ' + colorScheme + ' theme, ' + size + ' text: nothing scrolls sideways and the panel is readable', async ({ open, url }) => {
        const page = await open({ colorScheme, touch: true, viewport: { width: 320, height: 640 }, storage: saved(null, null, { textSize: size }) });
        await H.load(page, url);
        await H.goParent(page);
        await page.waitForSelector('#countsPanel');
        assert.ok(await noSidewaysScroll(page), 'no sideways scroll at 320px');
        assert.deepStrictEqual(await H.axeViolations(page, { scope: '#countsPanel' }), []);
        assert.deepStrictEqual(await H.lowContrast(page, '#countsPanel *'), []);
      });
    }
  }

  test('counts: a screen reader gets the heading and each row as a list item with its term', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await openParent(page);
    const tree = await page.locator('#countsPanel').ariaSnapshot();
    assert.match(tree, /heading "What counts"/);
    assert.match(tree, /list:/);
    assert.strictEqual((tree.match(/listitem/g) || []).length, 9);
    for (const [term] of ROWS) assert.ok(tree.includes(term), term + ' is exposed');
  });

  test('counts: there is nothing in the panel to tab to, and the keyboard is not trapped', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await openParent(page);
    const stops = [], where = new Set();
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Tab');
      const at = await page.evaluate(() => { const a = document.activeElement; return { inside: !!(a && a.closest('#countsPanel')), id: a ? (a.id || a.tagName + ':' + (a.textContent || '').slice(0, 20)) : '' }; });
      stops.push(at.inside); where.add(at.id);
    }
    assert.ok(!stops.includes(true), 'no tab stop inside the panel');
    assert.ok(where.size > 3, 'Tab keeps moving through the page, so the keyboard is not trapped');
  });

  /* ---------- nothing saved, nothing sent (AC-13) ---------- */
  const rawSave = (page) => page.evaluate((k) => localStorage.getItem(k), KEY);
  for (const [label, withProgress] of [['a learner with progress', true], ['a brand-new learner', false]]) {
    test('counts: opening every Parent view tab leaves the saved data identical (' + label + ')', async ({ open, url }) => {
      const page = await open(withProgress ? { storage: saved() } : undefined);
      await H.load(page, url);
      if (!withProgress) await H.nameIs(page, 'Mia');
      const before = await rawSave(page); // straight after load (and the name), before the Parent view is opened
      await openParent(page);
      await page.click('#coinsPanel details.how summary');
      for (const tab of ['skills', 'settings', 'progress']) { await H.parentTab(page, tab); }
      await H.parentTab(page, 'skills');
      await page.click('#allSkills details.how summary');
      assert.strictEqual(await rawSave(page), before, 'opening the Parent view, its tabs and both folds wrote nothing');
      await H.reload(page);
      await openParent(page);
      assert.strictEqual(await rawSave(page), before);
    });
  }

  test('counts: a backup file does not carry the panel, and a restore leaves the numbers and the panel as they were', async ({ open, url }) => {
    const page = await open({ storage: saved(L2_ABOUT_TO_GO_UP) });
    await H.load(page, url);
    await H.goParent(page, 'settings');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bkAll')]);
    const text = fs.readFileSync(await dl.path(), 'utf8');
    assert.ok(!/What counts|countsPanel|whatlist/.test(text));
    for (const [, body] of ROWS) assert.ok(!text.includes(body.slice(0, 40)));
    const level = await levelOf(page, SK);
    await openParent(page);
    const [coins, days] = [await coinsEarned(page), await dayCount(page)];
    await H.goParent(page, 'settings');
    await page.setInputFiles('#restoreFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    await page.waitForSelector('#rsReplace');
    await page.click('#rsReplace');
    await page.waitForSelector('#ptab-progress');
    await H.goParent(page);
    assert.deepStrictEqual((await panelIds(page)).slice(-2), ['coinsPanel', 'countsPanel']);
    assert.deepStrictEqual([await coinsEarned(page), await dayCount(page), await levelOf(page, SK)], [coins, days, level]);
    await openParent(page);
    for (const [term, body] of ROWS) assert.strictEqual(await rowText(page, term), body);
  });

  test('counts: a parent can still set a skill level on the Skills tab (also covered in parent.js)', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await H.goParent(page, 'skills');
    await page.selectOption('select[data-lvl="' + SK + '"]', '3');
    assert.strictEqual(await levelOf(page, SK), 3);
    await H.reload(page);
    assert.strictEqual(await levelOf(page, SK), 3, 'it sticks');
  });

  test('counts: opening the panel makes no request to another site and none to analytics', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    const seen = [];
    page.on('request', (r) => seen.push(r.url()));
    await openParent(page);
    const origin = new URL(url).origin;
    const strays = seen.filter((u) => !u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:'));
    assert.deepStrictEqual(strays, []);
    assert.deepStrictEqual(seen.filter((u) => u.includes('/_vercel/')), []);
  });
};
