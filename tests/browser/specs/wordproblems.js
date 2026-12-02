/* Word problems: step 1 choose the operation, step 2 work it out. Recorded in two parts so a parent can see which is going wrong. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const store = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('y4maths.v2')));
const me = async (page) => { const db = await store(page); return db.profiles[db.current]; };

/* Open a word-problem skill and keep restarting until the question has (or, with plain, does not have) the operation step */
async function openWord(page, topic, skill, plain) {
  for (let i = 0; i < 60; i++) {
    await page.click('.card[data-topic="' + topic + '"]');
    await page.click('[data-skill="' + skill + '"]');
    await page.waitForSelector('.qcard .prompt');
    const has = (await page.locator('#opStep').count()) > 0;
    if (has !== !!plain) return H.currentQuestion(page);
    await page.click('#quit');
    await page.waitForSelector('.welcome');
  }
  throw new Error('no ' + (plain ? 'plain' : 'operation-step') + ' question turned up for ' + skill);
}
const level3 = async (open, url, ids) => {
  const prof = { name: 'Sam', skills: {} };
  ids.forEach((id) => { prof.skills[id] = { lvl: 3, n: 0, c: 0, streak: 0, recent: [] }; });
  const page = await open({ storage: { 'y4maths.v2': H.seedDB(prof) } });
  await H.load(page, url);
  return page;
};

module.exports = (test) => {
  test('operation step: the answer box is locked until she chooses; Check does nothing meanwhile', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    const q = await openWord(page, 'muldiv', 'md-word');
    assert.strictEqual(await page.locator('#opStep .opbtn').count(), 4, '+ − × ÷');
    assert.ok(await page.isDisabled('#a'), 'answer box locked');
    assert.strictEqual(await page.evaluate(() => document.activeElement.className), 'opbtn', 'focus starts on the operation buttons');
    await page.click('#check');
    assert.strictEqual(await page.locator('#fb .fb').count(), 0, 'no feedback, nothing recorded');
    assert.strictEqual((await me(page)).skills[q.skill], undefined);
    const names = await page.$$eval('.opbtn', (bs) => bs.map((b) => b.getAttribute('aria-label')));
    assert.deepStrictEqual(names, ['Add', 'Subtract', 'Multiply', 'Divide'], 'screen readers get words, not symbols');
    await page.click('#opStep [data-op="' + q.op + '"]');
    assert.ok(await page.isEnabled('#a'), 'unlocked');
    assert.strictEqual(await page.evaluate(() => document.activeElement.id), 'a', 'focus moves to the answer box');
    assert.strictEqual(await page.locator('.opbtn:enabled').count(), 0, 'one choice only');
    assert.strictEqual(await page.getAttribute('#opStep [data-op="' + q.op + '"]', 'aria-pressed'), 'true');
  });

  test('operation step: the keyboard can choose too (+ - * /)', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    const q = await openWord(page, 'muldiv', 'md-word');
    const key = { '+': '+', '−': '-', '×': '*', '÷': '/' }[q.op];
    await page.keyboard.press(key);
    await page.waitForSelector('#opFb .opmsg.ok');
    assert.ok(await page.isEnabled('#a'));
  });

  test('right operation, right sum: counts as right first time, no picture needed', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    const q = await openWord(page, 'muldiv', 'md-word');
    await H.answer(page, true);
    assert.match(await H.text(page, '#opFb'), /^Yes, /);
    assert.strictEqual(await page.locator('#opFb svg').count(), 0, 'the bar model is only for a wrong choice');
    const r = (await me(page)).skills[q.skill];
    assert.deepStrictEqual({ n: r.n, c: r.c }, { n: 1, c: 1 });
    assert.deepStrictEqual(r.op, { n: 1, w: 0, cw: 0 });
  });

  test('wrong operation: she is told, sees the story as a bar model, can still work it out, and it counts as a miss', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    const q = await openWord(page, 'muldiv', 'md-word');
    const wrong = ['+', '−', '×', '÷'].find((o) => o !== q.op);
    await page.click('#opStep [data-op="' + wrong + '"]');
    const msg = await H.text(page, '#opFb');
    assert.match(msg, /Not quite/);
    assert.ok(msg.includes(q.opWhy), 'says why: ' + q.opWhy);
    assert.strictEqual(await page.locator('#opFb svg.barmodel').count(), 1, 'the bar model appears');
    assert.ok(await page.locator('.opbtn.bad').count() === 1 && await page.locator('.opbtn.right').count() === 1, 'wrong one red, right one outlined');
    assert.ok(await page.isEnabled('#a'), 'she can still carry on');
    // the picture helps her choose the operation; it must not hand over the answer
    const labels = await page.$$eval('#opFb svg text', (ts) => ts.map((t) => t.textContent.replace(/,/g, '')));
    const given = await page.evaluate(() => { const m = window.__q.model; return [].concat(m.parts || [], m.whole, m.big, m.small, m.groups, m.each, m.total).filter((x) => x != null).map(String); });
    assert.ok(!labels.includes(String(q.answer)) || given.includes(String(q.answer)), 'bar model shows the answer: ' + labels.join(' '));
    // she types the right sum anyway
    await page.fill('#a', String(q.answer));
    await page.click('#check');
    await page.waitForSelector('#fb .fb.bad');
    const fb = await H.text(page, '#fb');
    assert.match(fb, /got the answer, but not the right operation first time/);
    assert.match(fb, /choose it before you start/);
    const r = (await me(page)).skills[q.skill];
    assert.deepStrictEqual({ n: r.n, c: r.c, lvl: r.lvl }, { n: 1, c: 0, lvl: 1 }, 'a miss, and her level did not rise');
    assert.deepStrictEqual(r.op, { n: 1, w: 1, cw: 0 }, 'the calculation after a wrong operation is not held against her sums');
  });

  test('right operation, wrong sum: the feedback says the calculation slipped', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    const q = await openWord(page, 'muldiv', 'md-word');
    await H.answer(page, false);
    const fb = await H.text(page, '#fb');
    assert.match(fb, /right operation\. It was the calculation that slipped/);
    assert.match(fb, /The answer is/);
    assert.deepStrictEqual((await me(page)).skills[q.skill].op, { n: 1, w: 0, cw: 1 });
  });

  test('wrong operation and wrong sum: an ordinary miss, with the right operation named', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    const q = await openWord(page, 'addsub', 'as-word');
    await H.answer(page, false, { wrongOp: true });
    assert.match(await H.text(page, '#opFb'), new RegExp('needs (addition|subtraction)'));
    assert.match(await H.text(page, '#fb'), /The answer is/);
    assert.deepStrictEqual((await me(page)).skills[q.skill].op, { n: 1, w: 1, cw: 0 });
  });

  test('the similar question after a miss has the operation step too, and is not recorded as a first try', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    const q = await openWord(page, 'muldiv', 'md-word');
    await H.answer(page, false);
    await page.click('#twinBtn');
    await page.waitForSelector('.twinbanner');
    assert.strictEqual(await page.locator('#opStep').count(), 1, 'asked to choose the operation again');
    const tw = await H.answer(page, true);
    assert.strictEqual(tw.op, q.op, 'the similar question uses the same operation');
    const r = (await me(page)).skills[q.skill];
    assert.deepStrictEqual(r.op, { n: 1, w: 0, cw: 1 }, 'only the first try counts toward the operation figures');
    assert.deepStrictEqual(r.sup, { n: 1, c: 1 }, 'the twin is stored as after-help');
  });

  test('results list says which operation she chose when it was wrong', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    const q = await openWord(page, 'muldiv', 'md-word');
    const wrong = ['+', '−', '×', '÷'].find((o) => o !== q.op);
    await H.answer(page, true, { wrongOp: true });
    await page.click('#next');
    for (let i = 0; i < 9; i++) { await H.answer(page, true); await page.click('#next'); } // the rest of the ten (some may be word problems)
    await page.waitForSelector('.result');
    const list = await H.text(page, '.review');
    assert.ok(list.includes('You chose ' + wrong + ', it needed ' + q.op), list.slice(0, 200));
  });

  test('a problem that needs two different operations is asked as before, without the operation step', async ({ open, url }) => {
    const page = await level3(open, url, ['md-word']);
    const q = await openWord(page, 'muldiv', 'md-word', true);
    assert.strictEqual(await page.locator('#opStep').count(), 0);
    assert.ok(await page.isEnabled('#a'));
    assert.strictEqual(q.op, null);
    await H.answer(page, true);
    assert.strictEqual((await me(page)).skills[q.skill].op, undefined, 'nothing about operations recorded');
  });

  test('check-ups do not ask the operation step (they measure, they do not teach)', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.goNav(page, 'Find my gaps');
    await page.click('[data-diag="muldiv"]');
    for (let i = 0; i < 40 && !(await page.locator('.result').count()); i++) {
      await page.waitForSelector('#a');
      assert.strictEqual(await page.locator('#opStep').count(), 0, 'no operation step in a check-up');
      assert.ok(await page.isEnabled('#a'));
      await page.click('#unsure');
      await page.waitForSelector('.result, #a');
    }
  });

  test('the bar model fits on a 320px phone for every kind of word problem, and every kind turns up', async ({ open, url }) => {
    const probe = await open();
    await H.load(probe, url);
    const types = new Set();
    for (const [topic, skill, want] of [['addsub', 'as-word', ['parts', 'whole', 'compare']], ['muldiv', 'md-word', ['groups', 'share']]]) {
      const page = await level3(open, url, [skill]);
      await page.setViewportSize({ width: 320, height: 700 });
      const seen = new Set();
      for (let i = 0; i < 120 && want.some((t) => !seen.has(t)); i++) {
        await page.click('.card[data-topic="' + topic + '"]');
        await page.click('[data-skill="' + skill + '"]');
        await page.waitForSelector('.qcard .prompt');
        if (await page.locator('#opStep').count()) {
          const q = await H.currentQuestion(page);
          const type = await page.evaluate(() => window.__q.model.type);
          if (!seen.has(type)) {
            seen.add(type); types.add(type);
            await page.click('#opStep [data-op="' + ['+', '−', '×', '÷'].find((o) => o !== q.op) + '"]');
            await page.waitForSelector('#opFb svg.barmodel');
            const o = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, win: window.innerWidth, svg: document.querySelector('#opFb svg').getBoundingClientRect().width, card: document.querySelector('.qcard').getBoundingClientRect().width }));
            assert.ok(o.page <= o.win, type + ' makes the page scroll sideways at 320px');
            assert.ok(o.svg <= o.card, type + ' picture is wider than its card');
            const tiny = await page.$$eval('#opFb svg text', (ts) => ts.filter((t) => { const r = t.getBoundingClientRect(); return r.height < 8; }).length);
            assert.strictEqual(tiny, 0, type + ' has text too small to read at 320px');
          }
        }
        await page.click('#quit');
        await page.waitForSelector('.welcome');
      }
      assert.deepStrictEqual(want.filter((t) => !seen.has(t)), [], skill + ' should show every kind of bar model; missing');
    }
    assert.strictEqual(types.size, 5);
  });

  test('parent view: a stuck word-problem skill is explained (operation vs calculation), with an early-indication tag', async ({ open, url }) => {
    // two skills, three days each: one where she keeps choosing the wrong operation, one where she picks right but slips in the sums
    const day = (d, o) => ({ n: 3, c: 0, sn: 0, sc: 0, l0: 1, l: 1, on: 3, ow: o.ow, cw: o.cw });
    const days = {};
    ['2026-11-28', '2026-11-30', '2026-12-01'].forEach((d) => { days[d] = { 'md-word': day(d, { ow: 3, cw: 0 }), 'as-word': day(d, { ow: 0, cw: 3 }) }; });
    const rec = (op) => ({ lvl: 1, n: 9, c: 0, streak: 0, recent: [0, 0, 0, 0, 0, 0, 0, 0, 0], op });
    const prof = { name: 'Mia', skills: { 'md-word': rec({ n: 9, w: 9, cw: 0 }), 'as-word': rec({ n: 9, w: 0, cw: 9 }) }, hist: { v: 1, start: '2026-11-01', seed: {}, base: {}, days } };
    const page = await open({ storage: { 'y4maths.v2': H.seedDB(prof) } });
    await H.load(page, url);
    await H.goNav(page, 'Parent view');
    await page.click('#pvJourney');
    await page.waitForSelector('#opsPanel');
    const stuck = await H.text(page, '.panel:has(h2:has-text("What is stuck"))');
    assert.match(stuck, /Multiplication & division word problems/);
    assert.match(stuck, /Why: Chose the wrong operation 9 of 9 times/);
    assert.match(stuck, /Why: Chose the right operation 9 of 9 times, but the calculation was wrong 9 of those 9/);
    assert.match(stuck, /early indication/, 'nine questions is a small sample');
    const next = await H.text(page, '.panel:has(h2:has-text("What to do next"))');
    assert.match(next, /Why:/);
    assert.match(next, /calculation itself/, 'the tip matches the cause (as-word sorts first, and its problem is the calculation)');
    const ops = await H.text(page, '#opsPanel');
    assert.match(ops, /Addition & subtraction word problems|Word problems/);
    assert.match(ops, /0 of 9/, 'operation right 0 of 9 for the multiplication skill');
    assert.ok(!H.BAD_TEXT.test(await H.text(page, '#app')), 'no junk text');
    // on a phone the wide table scrolls inside its card, not the page
    await page.setViewportSize({ width: 320, height: 700 });
    const o = await page.evaluate(() => ({ s: document.documentElement.scrollWidth, w: window.innerWidth }));
    assert.ok(o.s <= o.w, 'journey fits at 320px with the new panel');
  });

  test('parent view: with no word-problem practice there is no operation panel and nothing is invented', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await page.click('.card[data-topic="place"]');
    await page.click('#go');
    await H.playRound(page, Array(10).fill(true));
    await page.click('#home');
    await H.goNav(page, 'Parent view');
    await page.click('#pvJourney');
    await page.waitForSelector('#journeyHead');
    assert.strictEqual(await page.locator('#opsPanel').count(), 0);
    assert.ok(!/Why:/.test(await H.text(page, '#app')));
  });

  test('backup and restore keep the operation figures', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    const q = await openWord(page, 'muldiv', 'md-word');
    await H.answer(page, false, { wrongOp: true });
    await page.click('#quit');
    await H.goNav(page, 'Parent view');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bkAll')]);
    const text = require('fs').readFileSync(await dl.path(), 'utf8');
    const file = JSON.parse(text);
    assert.deepStrictEqual(file.learners[0].skills[q.skill].op, { n: 1, w: 1, cw: 0 });
    assert.strictEqual(file.learners[0].hist.days['2026-12-02'][q.skill].ow, 1);
    // restore into a fresh device
    const other = await open();
    await H.load(other, url);
    await H.goNav(other, 'Parent view');
    await other.setInputFiles('#restoreFile', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    await other.click('#rsAdd');
    await other.waitForSelector('.notice');
    const db = await store(other);
    const restored = db.order.map((id) => db.profiles[id]).find((p) => p.skills[q.skill]);
    assert.deepStrictEqual(restored.skills[q.skill].op, { n: 1, w: 1, cw: 0 });
  });
};
