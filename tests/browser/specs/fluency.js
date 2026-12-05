/* Quick facts: ten facts against the clock, beat your best time. A miss shows the answer and the fact comes back later. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const stored = (page) => page.evaluate(() => { const db = JSON.parse(localStorage.getItem('y4maths.v2')); return db.profiles[db.current]; });
const SUM = { '+': (a, b) => a + b, '−': (a, b) => a - b, '×': (a, b) => a * b, '÷': (a, b) => a / b };
/* the question on screen, read the way a child reads it */
const ask = async (page) => {
  const m = (await page.innerText('.mtc-q')).match(/(\d+)\s*([+−×÷])\s*(\d+)/);
  const a = Number(m[1]), b = Number(m[3]);
  return { a, op: m[2], b, answer: SUM[m[2]](a, b), text: `${a} ${m[2]} ${b}` };
};
const say = async (page, val) => { await page.fill('#a', String(val)); await page.press('#a', 'Enter'); };
/* answer the question on screen right after `wait` ms of (fake) time */
const right = async (page, wait) => { const q = await ask(page); if (wait) await page.clock.fastForward(wait); await say(page, q.answer); return q; };
const openFacts = async (page) => { await H.goNav(page, 'Quick facts'); await page.waitForSelector('#fl-add'); };
/* a whole round, every answer right, each taking `wait` ms */
const roundOf = async (page, mode, wait) => {
  await openFacts(page);
  await page.click('#fl-' + mode);
  await page.waitForSelector('.mtc-q');
  for (let i = 0; i < 10; i++) await right(page, wait);
  await page.waitForSelector('.result');
};
/* the fake clock keeps running between our steps, so a time is a little over what we fast-forwarded: compare to within a fifth of a second */
const near = (got, want, msg) => assert.ok(got >= want && got < want + 400, (msg || 'time') + ': ' + got + ' is not about ' + want);
const MODES = { add: '+', sub: '−', mul: '×', div: '÷' };

module.exports = (test) => {
  test('quick facts: a page of five rounds with no times yet, in the menu and on the home screen', async ({ open, url }) => {
    const page = await open({ viewport: { width: 390, height: 844 }, touch: true }); // the home tiles are for a phone; a laptop has the menu
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await page.click('#moreWays summary');
    await page.click('#fluencyTile');
    await page.waitForSelector('#fl-add');
    assert.match(await H.text(page, 'h1'), /Quick facts/);
    assert.deepStrictEqual(await page.locator('.option[data-mode]').evaluateAll((els) => els.map((e) => e.dataset.mode)), ['add', 'sub', 'mul', 'div', 'mix']);
    assert.strictEqual((await page.locator('.option small', { hasText: 'No time yet' }).count()), 5);
    await page.click('#back');
    await page.waitForSelector('.welcome .hero, .hero');
    await openFacts(page);
    assert.match(await page.getAttribute('.nitem[aria-current="page"]', 'data-tip-label'), /Quick facts/);
  });

  test('quick facts: each mode asks ten of its own kind, and mixed asks a bit of everything', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    for (const mode of Object.keys(MODES)) {
      await openFacts(page);
      await page.click('#fl-' + mode);
      await page.waitForSelector('.mtc-q');
      const seen = new Set();
      for (let i = 0; i < 10; i++) { const q = await right(page, 0); assert.strictEqual(q.op, MODES[mode], mode); seen.add(q.text); }
      assert.strictEqual(seen.size, 10, mode + ': no question twice');
      await page.waitForSelector('.result');
    }
    await openFacts(page);
    await page.click('#fl-mix');
    await page.waitForSelector('.mtc-q');
    const ops = new Set();
    for (let i = 0; i < 10; i++) ops.add((await right(page, 0)).op);
    assert.strictEqual(ops.size, 4, 'adding, taking away, times and dividing all come up in a mixed round');
  });

  test('quick facts: a clean round shows the time, sets the time to beat, earns stars and is kept', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await roundOf(page, 'add', 2000);
    const text = await H.text(page, '.result');
    assert.match(text, /^QUICK FACTS · ADD 2\d\.\d s/i, 'ten answers of 2 s each: about 20 seconds');
    assert.match(text, /your time to beat/i);
    assert.match(text, /10 of 10 right first time/);
    assert.match(text, /stars?/i);
    const me = await stored(page);
    near(me.fluency.best.add, 20000);
    assert.deepStrictEqual(me.fluency.history.map((h) => [h.op, h.score, h.total]), [['add', 10, 10]]);
    assert.strictEqual(me.fluency.history[0].ms, me.fluency.best.add);
    assert.ok(me.stars >= 3 && me.coins > 0, 'a perfect round earns like any other');
    assert.ok(me.badges.perfect, 'ten out of ten is a perfect round');
    await page.click('#home');
    await page.waitForSelector('#fl-add');
    assert.match(await H.text(page, '#fl-add'), /Best time 2\d\.\d s/);
    assert.match(await H.text(page, '#fl-sub'), /No time yet/);
    assert.deepStrictEqual(me.fluency.facts.sub, {}, 'taking away is kept apart from adding');
  });

  test('quick facts: a wrong answer shows the answer, stops the clock, and the fact comes back a few questions later', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await openFacts(page);
    await page.click('#fl-add');
    await page.waitForSelector('.mtc-q');
    await right(page, 0);
    await right(page, 0);
    const miss = await ask(page);
    await say(page, miss.answer + 1);
    await page.waitForSelector('#next');
    assert.match(await H.text(page, '#fb'), new RegExp(miss.text.replace('+', '\\+') + ' = ' + miss.answer));
    assert.match(await H.text(page, '#fb'), /comes back/);
    assert.doesNotMatch(await H.text(page, '#fb'), /Memory trick|trick|hint/i, 'rote: the answer and nothing else');
    await page.click('#next');
    // it comes back after two others, not at once
    const order = [];
    for (let i = 0; i < 12 && await page.locator('.mtc-q').count(); i++) {
      const q = await ask(page); order.push(q.text);
      await say(page, q.answer);
      if (await page.locator('.result').count()) break;
    }
    const back = order.indexOf(miss.text), flipped = order.indexOf(miss.text.split(' + ').reverse().join(' + '));
    const at = back >= 0 ? back : flipped;
    assert.ok(at === 2, 'the missed fact came back after two other questions (position ' + at + ' in ' + JSON.stringify(order) + ')');
    await page.waitForSelector('.result');
    const text = await H.text(page, '.result');
    assert.match(text, /9 of 10 right first time/, 'the miss does not count as first time, even though she got it on the second go');
    assert.match(text, /Look at these again/);
    assert.match(text, new RegExp(String(miss.answer)));
    const me = await stored(page);
    assert.strictEqual(me.fluency.history[0].total, 10);
  });

  test('quick facts: the clock waits while she reads an answer, then runs again', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await openFacts(page);
    await page.click('#fl-sub');
    await page.waitForSelector('.mtc-q');
    assert.strictEqual(await H.text(page, '#flClock'), '0:00');
    await page.clock.fastForward(3000);
    const q = await ask(page);
    await say(page, q.answer + 1);
    await page.waitForSelector('#next');
    await page.clock.fastForward(60000);
    await page.click('#next');
    await page.waitForSelector('#a:not([disabled])');
    assert.match(await H.text(page, '#flClock'), /^0:0[3-4]$/, 'the minute she spent looking at the answer is not on her time');
    for (let i = 0; i < 12 && !(await page.locator('.result').count()); i++) { const n = await ask(page); await say(page, n.answer); }
    await page.waitForSelector('.result');
    const me = await stored(page);
    assert.ok(me.fluency.best.sub >= 3000 && me.fluency.best.sub < 10000, 'best time ' + me.fluency.best.sub);
  });

  test('quick facts: beating your best says so and earns a badge; a slower round keeps the old best', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await roundOf(page, 'mul', 3000);
    const first = (await stored(page)).fluency.best.mul;
    near(first, 30000);
    await page.click('#again');
    await page.waitForSelector('.mtc-q');
    assert.match(await H.text(page, '.qmeta'), /Best 30\.\d s/i, 'the time to beat is shown during the round');
    for (let i = 0; i < 10; i++) await right(page, 2000);
    await page.waitForSelector('.result');
    const text = await H.text(page, '.result');
    assert.match(text, /^QUICK FACTS · TIMES 2\d\.\d s/i);
    assert.match(text, /New best/);
    assert.match(text, /It was 30\.\d s/);
    assert.match(text, /Beat the clock/, 'a new badge');
    const second = (await stored(page)).fluency.best.mul;
    assert.ok(second < first);
    near(second, 20000);
    await page.click('#again');
    await page.waitForSelector('.mtc-q');
    for (let i = 0; i < 10; i++) await right(page, 5000);
    await page.waitForSelector('.result');
    assert.match(await H.text(page, '.result'), /Your best is 2\d\.\d s\. Can you beat it\?/);
    assert.doesNotMatch(await H.text(page, '.result'), /New best/);
    assert.strictEqual((await stored(page)).fluency.best.mul, second);
    assert.strictEqual((await stored(page)).fluency.history.length, 3);
  });

  test('quick facts: times uses the times tables map, so speed shows there; a right answer after a miss sets no speed', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await openFacts(page);
    await page.click('#fl-mul');
    await page.waitForSelector('.mtc-q');
    const first = await right(page, 1000);
    const miss = await ask(page);
    await say(page, miss.answer + 1);
    await page.click('#next');
    for (let i = 0; i < 14 && !(await page.locator('.result').count()); i++) { const q = await ask(page); await say(page, q.answer); }
    await page.waitForSelector('.result');
    const me = await stored(page), key = (a, b) => Math.min(a, b) + 'x' + Math.max(a, b);
    near(me.mtc.facts[key(first.a, first.b)].t[0], 1000, 'the time is kept for the map');
    assert.ok(me.mtc.facts[key(miss.a, miss.b)].c >= 1 && me.mtc.facts[key(miss.a, miss.b)].t === undefined, 'she got it right second time, which counts, but with no speed');
    assert.deepStrictEqual(me.fluency.facts.add, {});
    await H.goNav(page, 'Times tables');
    await page.waitForSelector('.tmap');
    assert.ok(await page.locator('.tmap td.tm-fast').count() >= 1, 'the square she answered in a second is green');
  });

  test('quick facts: stopping part way saves no time, but the facts she answered still count', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await openFacts(page);
    await page.click('#fl-div');
    await page.waitForSelector('.mtc-q');
    const q = await right(page, 1500);
    await page.click('#quit');
    await page.waitForSelector('#fl-div');
    const me = await stored(page);
    assert.deepStrictEqual(me.fluency.best, {});
    assert.deepStrictEqual(me.fluency.history, []);
    assert.strictEqual(Object.keys(me.fluency.facts.div).length, 1);
    near(me.fluency.facts.div[q.a + '/' + q.b].t[0], 1500);
  });

  test('quick facts: an empty answer is sent back, not marked wrong; leaving the screen stops the clock quietly', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await openFacts(page);
    await page.click('#fl-add');
    await page.waitForSelector('.mtc-q');
    await page.press('#a', 'Enter');
    assert.strictEqual(await page.locator('#next').count(), 0);
    assert.strictEqual((await stored(page)).fluency.facts.add && Object.keys((await stored(page)).fluency.facts.add).length, 0);
    await say(page, (await ask(page)).answer);
    await page.click('#quit');
    await page.waitForSelector('#fl-add');
    await page.clock.fastForward(5000);
    assert.strictEqual(await page.locator('#flClock').count(), 0);
    assert.deepStrictEqual(page.errors, []);
  });

  test('quick facts: restoring a backup keeps her times and facts', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await roundOf(page, 'sub', 1500);
    const before = await stored(page);
    const out = await page.evaluate((p) => JSON.stringify(window.Maths.backup.sanitizeProfile(JSON.parse(p)).fluency), JSON.stringify(before));
    assert.deepStrictEqual(JSON.parse(out), before.fluency);
  });

  test('quick facts: the number pad types the answers on a touch screen, and a round can be played with taps alone', async ({ open, url }) => {
    const page = await open({ touch: true, viewport: { width: 820, height: 1180 } });
    await H.load(page, url);
    await H.nameIs(page, 'Mia');
    await H.goNav(page, 'Quick facts');
    await page.waitForSelector('#fl-add');
    await page.tap('#fl-add');
    await page.waitForSelector('.mtc-q');
    assert.strictEqual(await page.locator('.kpad').count(), 1, 'a number pad is on screen');
    for (let i = 0; i < 10; i++) {
      const q = await ask(page);
      for (const d of String(q.answer)) await page.tap('.kpad .kkey[data-k="' + d + '"]');
      await page.tap('#check');
    }
    await page.waitForSelector('.result');
    assert.match(await H.text(page, '.result'), /10 of 10 right first time/);
  });
};
