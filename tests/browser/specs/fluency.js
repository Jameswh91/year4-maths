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

  /* a question written as the child sees it, with a number hidden or not: { text, hidden: 'a' | 'b' | null, answer } */
  const readQ = async (page) => {
    const m = (await page.innerText('.mtc-q')).match(/(\d+|\?)\s*([+−×÷])\s*(\d+|\?)(?:\s*=\s*(\d+))?/);
    const a = m[1] === '?' ? null : Number(m[1]), b = m[3] === '?' ? null : Number(m[3]), r = m[4] == null ? null : Number(m[4]);
    if (r == null) return { hidden: null, answer: SUM[m[2]](a, b), op: m[2], a, b, text: m[0] };
    const answer = a == null ? { '+': r - b, '−': r + b, '×': r / b, '÷': r * b }[m[2]] : { '+': r - a, '−': a - r, '×': r / a, '÷': a / r }[m[2]];
    return { hidden: a == null ? 'a' : 'b', answer, op: m[2], a, b, result: r, text: m[0] };
  };
  const saved = (extra) => ({ 'y4maths.v2': H.seedDB({ name: 'Mia', skills: {}, badges: { 'first-steps': 1 }, stars: 5, coins: 20, earned: 20, ...extra }) });
  const choose = async (page, name, value) => { await page.check('#flOptions input[name="' + name + '"][value="' + value + '"]'); await page.waitForSelector('#flOptions input[name="' + name + '"][value="' + value + '"]:checked'); };

  test('quick facts: Level 2 and 3 of adding and taking away ask harder questions, and each level keeps its own best time', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await openFacts(page);
    assert.strictEqual(await page.locator('#flOptions input[name="lvl-add"]').count(), 3);
    assert.strictEqual(await page.locator('#flOptions input[name="lvl-add"]:checked').getAttribute('value'), '1', 'everyone starts at Level 1');
    await choose(page, 'lvl-add', 2);
    assert.match(await H.text(page, '#fl-add'), /Add · Level 2/);
    assert.match(await H.text(page, '#fl-sub'), /Subtract No time yet/, 'taking away is its own choice');
    await page.click('#fl-add');
    await page.waitForSelector('.mtc-q');
    const seen = [];
    for (let i = 0; i < 10; i++) { const q = await readQ(page); seen.push(q.text); assert.ok(q.a > 10 || q.b > 10, 'bigger than Level 1: ' + q.text); await page.clock.fastForward(1000); await say(page, q.answer); }
    await page.waitForSelector('.result');
    assert.match(await H.text(page, '.qmeta'), /Add · Level 2/i);
    const me = await stored(page);
    assert.deepStrictEqual(Object.keys(me.fluency.best), ['add2'], 'saved under its own name');
    assert.strictEqual(me.fluency.history[0].op, 'add2');
    assert.ok(Object.keys(me.fluency.facts.add).every((k) => /^n\d\+\d$/.test(k) || /^\d+\+\d+$/.test(k)), Object.keys(me.fluency.facts.add).join());
    assert.strictEqual(me.fluency.level.add, 2, 'and the level is remembered');
    await page.click('#home');
    await page.waitForSelector('#fl-add');
    assert.match(await H.text(page, '#fl-add'), /Add · Level 2 Best time \d+\.\d s/);
    await choose(page, 'lvl-add', 1);
    assert.match(await H.text(page, '#fl-add'), /Add No time yet/, 'Level 1 has no time of its own yet');
    await choose(page, 'lvl-sub', 3);
    await page.click('#fl-sub'); await page.waitForSelector('.mtc-q');
    for (let i = 0; i < 10; i++) { const q = await readQ(page); assert.ok(q.a >= 11, 'Level 3 subtraction starts from a two-digit or hundreds number: ' + q.text); await say(page, q.answer); }
    await page.waitForSelector('.result');
    assert.ok((await stored(page)).fluency.best.sub3 > 0);
  });

  test('quick facts: the missing-number style hides a number, accepts the missing number, and keeps its own record and best time', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await openFacts(page);
    await choose(page, 'style', 'missing');
    assert.match(await H.text(page, '#fl-mul'), /No time yet/);
    await page.click('#fl-mul');
    await page.waitForSelector('.mtc-q');
    const first = await readQ(page);
    assert.ok(first.hidden, 'a number is hidden: ' + first.text);
    assert.match(await page.innerText('.mtc-q'), /\?/);
    await page.clock.fastForward(1200);
    await say(page, first.answer);
    const miss = await readQ(page);
    await say(page, miss.answer + 1);
    await page.waitForSelector('#next');
    assert.match(await H.text(page, '#fb'), /The missing number is/);
    assert.match(await H.text(page, '#fb'), new RegExp(String(miss.answer)));
    await page.click('#next');
    for (let i = 0; i < 14 && !(await page.locator('.result').count()); i++) { const q = await readQ(page); assert.ok(q.hidden); await say(page, q.answer); }
    await page.waitForSelector('.result');
    const me = await stored(page);
    assert.deepStrictEqual(Object.keys(me.fluency.best), ['mulm']);
    assert.deepStrictEqual(me.mtc.facts, {}, 'a missing-number round does not colour the times tables map');
    assert.ok(Object.keys(me.fluency.miss.mul).length >= 2, 'it has its own record');
    assert.match(await H.text(page, '.result'), /Look at these again/);
    assert.match(await H.text(page, '.result'), /\d+ × \d+ = \d+/, 'missed facts are written out in full');
    await page.click('#home');
    await page.waitForSelector('#fl-mul');
    assert.match(await H.text(page, '#fl-mul'), /Best time \d/);
    await choose(page, 'style', 'normal');
    assert.match(await H.text(page, '#fl-mul'), /No time yet/, 'the usual style has its own time');
  });

  test('quick facts: "both" mixes the two styles, in every mode', async ({ open, url }) => {
    const page = await open({ storage: saved({ fluency: { level: { add: 2, sub: 2 }, style: 'both' } }) });
    await H.load(page, url);
    await openFacts(page);
    assert.strictEqual(await page.locator('#flOptions input[name="style"]:checked').getAttribute('value'), 'both');
    await page.click('#fl-mix');
    await page.waitForSelector('.mtc-q');
    const hidden = [], ops = new Set();
    for (let i = 0; i < 10; i++) { const q = await readQ(page); hidden.push(!!q.hidden); ops.add(q.op); await say(page, q.answer); }
    await page.waitForSelector('.result');
    assert.deepStrictEqual(page.errors, []);
    assert.ok(ops.size === 4, 'a bit of each operation');
    assert.ok((await stored(page)).fluency.best.mix22x > 0, 'named for both levels and the style');
    assert.match(await H.text(page, '.qmeta'), /Mixed · Both/i);
  });

  test('quick facts: two quick, accurate rounds suggest the next level; choosing it clears the nudge', async ({ open, url }) => {
    const rounds = [1, 2].map((i) => ({ ts: 1000 * i, op: 'add', ms: 22000, score: 10, total: 10 }));
    const page = await open({ storage: saved({ fluency: { best: { add: 22000 }, history: rounds } }) });
    await H.load(page, url);
    await openFacts(page);
    assert.match(await H.text(page, '#fl-add'), /Quick and accurate: try Level 2/);
    assert.match(await H.text(page, '#flOptions'), /Try this next/);
    assert.doesNotMatch(await H.text(page, '#fl-sub'), /try Level/);
    await choose(page, 'lvl-add', 2);
    assert.doesNotMatch(await H.text(page, '#fl-add'), /try Level/, 'Level 2 has no rounds of its own yet');
  });

  test('quick facts: choosing a level with the keyboard works and keeps the focus; an old save from before levels loads', async ({ open, url }) => {
    const old = { best: { add: 21400 }, history: [{ ts: 5, op: 'add', ms: 21400, score: 9, total: 10 }], facts: { add: { '3+4': { n: 1, c: 1, recent: [1] } }, sub: {}, div: {} } }; // exactly what the first version saved
    const page = await open({ storage: saved({ fluency: old }) });
    await H.load(page, url);
    await openFacts(page);
    assert.match(await H.text(page, '#fl-add'), /Best time 21\.4 s/, 'her old time is still there');
    await page.focus('#flOptions input[name="lvl-sub"]:checked');
    await page.keyboard.press('ArrowRight');
    assert.strictEqual(await page.locator('#flOptions input[name="lvl-sub"]:checked').getAttribute('value'), '2');
    assert.strictEqual(await page.evaluate(() => document.activeElement && document.activeElement.name), 'lvl-sub', 'focus stays on the radio after the page redraws');
    assert.strictEqual((await stored(page)).fluency.level.sub, 2);
    assert.deepStrictEqual(page.errors, []);
  });

  test('quick facts: restoring a backup keeps the levels, the style and the missing-number record', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await openFacts(page);
    await choose(page, 'lvl-add', 3); await choose(page, 'style', 'missing');
    await page.click('#fl-add'); await page.waitForSelector('.mtc-q');
    for (let i = 0; i < 10; i++) await say(page, (await readQ(page)).answer);
    await page.waitForSelector('.result');
    const before = await stored(page);
    const out = await page.evaluate((p) => JSON.stringify(window.Maths.backup.sanitizeProfile(JSON.parse(p)).fluency), JSON.stringify(before));
    assert.deepStrictEqual(JSON.parse(out), before.fluency);
    assert.strictEqual(before.fluency.style, 'missing');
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
