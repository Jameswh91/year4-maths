/* What a child does: answer questions, get it wrong, try a similar one, finish a round, do a check-up, use the pad. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const ALL_RIGHT = Array(10).fill(true);
const store = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('y4maths.v2')));
const me = async (page) => { const db = await store(page); return db.profiles[db.current]; };

module.exports = (test) => {
  test('name is asked once and remembered after a reload', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    assert.strictEqual(await page.locator('#nameForm').count(), 0, 'form goes away');
    await H.reload(page);
    assert.match(await H.text(page, '.welcome h1'), /Hi Mia/);
    assert.match(await H.text(page, '#nav .nme'), /Mia/);
  });

  test('a perfect round: 10/10, stars awarded, progress survives a reload', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    assert.match(await H.text(page, '.counter'), /1\s*\/\s*10/);
    await H.playRound(page, ALL_RIGHT);
    assert.match(await H.text(page, '.result h2'), /Perfect score/);
    assert.match(await H.text(page, '.result'), /10/);
    const p = await me(page);
    assert.ok(p.stars >= 3, 'a perfect round earns 3 stars, saw ' + p.stars);
    assert.strictEqual(p.sessions.length, 1);
    assert.strictEqual(p.sessions[0].score, 10);
    await H.reload(page);
    assert.match(await H.text(page, '#nav .nme'), /\d+ stars/);
    assert.ok((await me(page)).stars >= 3);
  });

  test('empty answer does not count; Enter submits; progress bar moves', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    await page.click('#check'); // nothing typed
    assert.strictEqual(await page.locator('#fb .fb').count(), 0, 'no feedback for an empty answer');
    assert.strictEqual(await page.getAttribute('.progress', 'aria-valuenow'), '0');
    const q = await H.currentQuestion(page);
    await page.fill('#a', String(q.answer));
    await page.press('#a', 'Enter');
    await page.waitForSelector('#fb .fb.ok');
    assert.strictEqual(await page.getAttribute('.progress', 'aria-valuenow'), '1');
    // focus lands on Next, so Enter alone carries on
    await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'next');
    await page.keyboard.press('Enter');
    assert.match(await H.text(page, '.counter'), /2\s*\/\s*10/);
  });

  test('a wrong answer shows the answer and an explanation, then offers a similar question', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    const q = await H.answer(page, false);
    const fb = await H.text(page, '#fb');
    assert.match(fb, /The answer is/);
    assert.ok(await page.locator('#twinBtn').isVisible(), 'similar question is offered');
    assert.match(await H.text(page, '#next'), /Skip/);
    // the similar question is not one of the ten, and is recorded apart from her first try
    await page.click('#twinBtn');
    await page.waitForSelector('.twinbanner');
    assert.match(await H.text(page, '.counter'), /Similar question/);
    const tw = await H.answer(page, true);
    assert.strictEqual(tw.skill, q.skill, 'same skill');
    assert.strictEqual(tw.lvl, q.lvl, 'same level');
    await page.click('#next');
    assert.match(await H.text(page, '.counter'), /2\s*\/\s*10/, 'carries on with question 2, not 3');
    const p = await me(page);
    const r = p.skills[q.skill];
    assert.strictEqual(r.n, 1, 'one first try');
    assert.strictEqual(r.c, 0, 'the first try was wrong');
    assert.deepStrictEqual(r.sup, { n: 1, c: 1 }, 'the similar question is stored as after-help');
    assert.strictEqual(r.lvl, 1, 'getting the similar one right does not raise her level');
  });

  /* Keep restarting a skill until its question suits the test */
  async function openSkill(page, topic, skill, want) {
    for (let i = 0; i < 40; i++) {
      await page.click('.card[data-topic="' + topic + '"]');
      await page.click('[data-skill="' + skill + '"]');
      await page.waitForSelector('.qcard .prompt');
      const q = await page.evaluate(() => { const q = window.__q; return { kind: q.kind, answer: q.answer, suffix: q.suffix || '', skill: q.skill }; });
      if (want(q)) return q;
      await page.click('#quit');
      await page.waitForSelector('.welcome');
    }
    throw new Error('no suitable question turned up for ' + skill);
  }

  test('a wrong unit is sent back once, kindly, and then marked wrong; nothing is recorded for the first try', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    const q = await openSkill(page, 'measure', 'ms-convert', (x) => x.suffix === 'm' || x.suffix === 'cm');
    const wrongUnit = q.suffix === 'm' ? 'km' : 'm';
    await page.fill('#a', q.answer + ' ' + wrongUnit);
    await page.click('#check');
    await page.waitForSelector('.nudge:not([hidden])');
    await page.waitForFunction(() => /unit/i.test(document.querySelector('.nudge').textContent));
    assert.strictEqual(await page.locator('#fb .fb').count(), 0, 'not marked');
    assert.strictEqual(await page.getAttribute('.progress', 'aria-valuenow'), '0', 'the question is still the first');
    assert.strictEqual((await me(page)).skills['ms-convert'], undefined, 'nothing recorded yet');
    assert.strictEqual(await page.locator('#a').isDisabled(), false, 'she can type again');
    // the same unit again is a real mistake
    await page.click('#check');
    await page.waitForSelector('#fb .fb.bad');
    const r = (await me(page)).skills['ms-convert'];
    assert.strictEqual(r.n, 1); assert.strictEqual(r.c, 0);
  });

  test('a wrong unit corrected on the second go is right first time', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    const q = await openSkill(page, 'measure', 'ms-convert', (x) => x.suffix === 'm' || x.suffix === 'cm');
    await page.fill('#a', q.answer + ' km');
    await page.click('#check');
    await page.waitForSelector('.nudge:not([hidden])');
    await page.fill('#a', q.answer + ' ' + q.suffix);
    await page.click('#check');
    await page.waitForSelector('#fb .fb.ok');
    const r = (await me(page)).skills['ms-convert'];
    assert.strictEqual(r.n, 1); assert.strictEqual(r.c, 1, 'the slip did not cost her the first try');
  });

  test('a 12-hour time without am or pm is sent back, and a number question is not marked wrong for letters', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    const q = await openSkill(page, 'measure', 'ms-duration', (x) => x.kind === 'time' && /(am|pm)$/i.test(x.answer));
    await page.fill('#a', q.answer.replace(/\s*(am|pm)$/i, ''));
    await page.click('#check');
    await page.waitForSelector('.nudge:not([hidden])');
    await page.waitForFunction(() => /am|pm/i.test(document.querySelector('.nudge').textContent));
    assert.strictEqual(await page.locator('#fb .fb').count(), 0, 'not marked wrong');
    await page.fill('#a', q.answer);
    await page.click('#check');
    await page.waitForSelector('#fb .fb.ok');
    assert.strictEqual(await page.locator('.nudge:not([hidden])').count(), 0, 'the note is gone once she is right');
    await page.click('#quit');
    const n = await openSkill(page, 'place', 'pv-round', (x) => x.kind === 'number');
    await page.fill('#a', 'lots');
    await page.click('#check');
    await page.waitForSelector('.nudge:not([hidden])');
    assert.strictEqual(await page.locator('#fb .fb').count(), 0);
    assert.strictEqual((await me(page)).skills[n.skill], undefined);
  });

  test('coordinates typed without brackets or a comma are accepted', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    const q = await openSkill(page, 'geometry', 'ge-coords', (x) => x.kind === 'coords');
    await page.fill('#a', q.answer.replace(/[(),]/g, ' ').replace(/\s+/g, ' ').trim());
    await page.click('#check');
    await page.waitForSelector('#fb .fb.ok');
  });

  test('a round answered at random earns no stars, coins or badge; half right earns a star; it all still counts as practice', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    await H.playRound(page, Array(10).fill(false));
    const body = await H.text(page, '.result');
    assert.match(body, /No stars or coins this time/);
    assert.match(body, /at least half/);
    assert.strictEqual(await page.locator('.result .coinline, .result .stars, .result .newbadge').count(), 0);
    let p = await me(page);
    assert.strictEqual(p.stars, 0); assert.strictEqual(p.coins, 0); assert.deepStrictEqual(p.badges, {});
    assert.strictEqual(p.sessions.length, 1, 'the round is still recorded');
    assert.ok(Object.values(p.skills).some((r) => r.n > 0), 'and the answers still move her levels');
    // 4 of 10 is still under the line, 5 of 10 is over it
    await page.click('#again');
    await H.playRound(page, [true, true, true, true, false, false, false, false, false, false]);
    assert.match(await H.text(page, '.result'), /No stars or coins this time/);
    await page.click('#again');
    await H.playRound(page, [true, true, true, true, true, false, false, false, false, false]);
    assert.strictEqual(await page.locator('.result .star.on').count(), 1, 'one star for half right');
    p = await me(page);
    assert.strictEqual(p.stars, 1);
    assert.ok(p.coins >= 10, 'coins for the star, saw ' + p.coins);
    assert.ok(p.badges['first-steps'], 'the first round that earned something is the first step');
  });

  test('a finished round lists mistakes and similar questions separately', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    const missed = await H.answer(page, false);
    await page.click('#twinBtn');
    await H.answer(page, true);
    await page.click('#next');
    await H.playRound(page, Array(9).fill(true));
    assert.match(await H.text(page, '.result'), /9/);
    const body = await H.text(page, '#app');
    assert.match(body, /Have another look at these/);
    assert.match(body, /After a worked example/);
    assert.ok(body.includes('You typed: ' + H.wrongFor(missed)), 'shows what she typed');
  });

  test('Skip after a mistake carries straight on', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    await H.answer(page, false);
    await page.click('#next'); // "Skip"
    assert.match(await H.text(page, '.counter'), /2\s*\/\s*10/);
    assert.strictEqual(await page.locator('.twinbanner').count(), 0);
  });

  test('stopping asks first; Cancel keeps going, OK saves answers so far and goes home', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    const q = await H.answer(page, true);
    await page.click('#next');
    page.dialogAnswer = false;
    await page.click('#quit');
    assert.match(page.dialogs[0], /Stop this practice/);
    assert.ok(await page.locator('#ans').isVisible(), 'still in the round');
    page.dialogAnswer = true;
    await page.click('#quit');
    await page.waitForSelector('.welcome');
    const p = await me(page);
    assert.strictEqual(p.skills[q.skill].n, 1, 'the answer already given is kept');
    assert.strictEqual(p.sessions.length, 0, 'but an unfinished round is not recorded as a session');
  });

  test('four right in a row on one skill raises its level to 2', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await page.click('.card[data-topic="place"]');
    await page.click('[data-skill]');
    let q;
    for (let i = 0; i < 4; i++) { q = await H.answer(page, true); await page.click('#next'); }
    await page.click('#quit');
    assert.strictEqual((await me(page)).skills[q.skill].lvl, 2);
    // she sees a word, not a level or a percentage: four answers is not enough to say "Got it"
    await page.click('.card[data-topic="place"]');
    assert.strictEqual(await H.text(page, '.skill:has([data-skill="' + q.skill + '"]) .mast'), 'Getting there');
  });

  test('check-up: all right gives Strong; "Not sure" throughout gives Practise next', async ({ open, url }) => {
    for (const mode of ['right', 'unsure']) {
      const page = await open();
      await H.load(page, url);
      await H.goNav(page, 'Find my gaps');
      await page.click('[data-diag="place"]');
      for (let guard = 0; guard < 60 && !(await page.locator('.result').count()); guard++) {
        await page.waitForSelector('#a');
        assert.strictEqual(await page.locator('#fb .fb').count(), 0, 'no right/wrong feedback during a check-up');
        if (mode === 'right') { const q = await H.currentQuestion(page); await page.fill('#a', String(q.answer)); await page.click('#check'); } else await page.click('#unsure');
        await page.waitForSelector('.result, #a');
      }
      await page.waitForSelector('.result');
      const pills = await page.$$eval('.review .pill', (els) => els.map((e) => e.textContent.trim()));
      assert.ok(pills.length >= 8, 'a pill per skill, saw ' + pills.length);
      assert.ok(pills.every((t) => (mode === 'right' ? /Strong/ : /Practise next/).test(t)), mode + ': got ' + [...new Set(pills)].join(', '));
      const p = await me(page);
      assert.ok(Object.keys(p.diag.skills).length >= 8, 'results are saved on the learner');
      await page.click('#dgHub');
      assert.match(await H.text(page, '.diagtop'), /1 of 8 topics checked/);
    }
  });

  test('times tables check: practice mode accepts right answers and shows a trick for wrong ones', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.goMtc(page);
    await page.click('#mtcPractice');
    for (let i = 0; i < 3; i++) {
      await page.waitForSelector('.mtc-q');
      const [a, b] = (await H.text(page, '.mtc-q')).match(/\d+/g).map(Number);
      const right = i !== 1;
      await page.fill('#a', String(right ? a * b : a * b + 1));
      await page.click('#check');
      await page.waitForSelector('#fb .fb.' + (right ? 'ok' : 'bad'));
      if (!right) assert.match(await H.text(page, '#fb'), new RegExp(String(a * b)));
      await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'next');
      await page.keyboard.press('Enter');
    }
  });

  test('times tables check: the timed check marks an unanswered question wrong when the 6 seconds run out', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.goMtc(page);
    await page.click('#mtcTimed');
    await page.waitForSelector('.mtc-q');
    assert.match(await H.text(page, '.counter'), /1\s*\/\s*25/);
    assert.ok(await page.locator('.timer').count(), 'a timer bar is shown');
    await page.clock.fastForward(7000); // the 6 second answer window passes with nothing typed
    await page.waitForFunction(() => /^2\s*\/\s*25/.test(document.querySelector('.counter').textContent.trim()), null, { timeout: 5000 }).catch(async () => {
      await page.clock.fastForward(2000); // and the short pause between questions
      await page.waitForFunction(() => /^2\s*\/\s*25/.test(document.querySelector('.counter').textContent.trim()));
    });
  });

  test('report a question: it is saved and appears in the Parent view', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    const q = await H.currentQuestion(page);
    await page.click('#flagBtn');
    assert.ok(await page.locator('#flagForm').isVisible());
    await page.locator('#flagForm input[type=radio]').nth(1).check();
    await page.fill('#flagForm [name=note]', 'Looks odd');
    await page.click('#flagForm button[type=submit]');
    await page.waitForSelector('#flagThanks:not(.hide)');
    assert.match(await H.text(page, '#flagBtn'), /Reported/);
    const db = await store(page);
    assert.strictEqual(db.flags.length, 1);
    assert.strictEqual(db.flags[0].note, 'Looks odd');
    assert.ok(!JSON.stringify(db.flags[0]).includes('"name"'), 'reports hold no learner name');
    await page.click('#quit');
    await H.goParent(page, 'settings');
    assert.match(await H.text(page, '#flagsPanel'), /Reported questions\s*1/);
    assert.ok(await page.locator('#flagCopy').isVisible());
    assert.ok(q.prompt.length > 0);
  });

  test('workings pad: opens, takes pen strokes, clears, and remembers it was open', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    assert.strictEqual(await page.locator('#padCanvas:visible').count(), 0, 'closed to start with');
    await page.click('#workBtn');
    await page.waitForSelector('#padCanvas', { state: 'visible' });
    const blank = await page.evaluate(() => { const c = document.getElementById('padCanvas'); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v) => v !== 0); });
    const box = await page.locator('#padCanvas').boundingBox();
    await page.mouse.move(box.x + 30, box.y + 30);
    await page.mouse.down();
    await page.mouse.move(box.x + 120, box.y + 90, { steps: 6 });
    await page.mouse.up();
    const inked = () => page.evaluate(() => { const c = document.getElementById('padCanvas'); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v !== 0); });
    assert.ok(await inked(), 'a stroke leaves ink on the pad (paper aside, blank=' + blank + ')');
    await page.click('#padUndo');
    assert.ok(!(await inked()), 'undo takes the stroke away');
    await page.click('#padPaper');
    // it stays open for the next question and after a reload
    await page.click('#padClose').catch(() => {});
    await page.click('#workBtn');
    await H.reload(page);
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    await page.waitForSelector('#padCanvas', { state: 'visible' });
  });

  test('workings pad is left out of the times tables check', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.goMtc(page);
    await page.click('#mtcPractice');
    await page.waitForSelector('.mtc-q');
    assert.strictEqual(await page.locator('#workBtn, #padCanvas').count(), 0);
  });

  test("Today's practice, This term, Mixed and Weak spots all start a round", async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    for (const label of ["Today's practice", 'This term', 'Mixed practice']) {
      await H.goNav(page, label);
      if (label === "Today's practice") { await page.waitForSelector('#todayPlan'); await page.click('#todayStart'); } // it opens on a preview first
      await page.waitForSelector('#a');
      assert.match(await H.text(page, '.counter'), /1\s*\/\s*10/, label);
      await page.click('#quit');
      await page.waitForSelector('.welcome');
    }
    // Weak spots only unlocks after a few rounds; before that it does not start one
    assert.ok(await page.locator('#nav .nitem.dim', { hasText: 'Weak spots' }).count(), 'Weak spots looks locked at first');
  });
};
