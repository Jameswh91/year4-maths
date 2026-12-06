/* Fact and story: a times tables fact and a story with the same numbers, where she chooses the operation first. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const TODAY = '2026-12-02';      // the browser clock starts here (helpers START_TIME)
const stored = (page) => page.evaluate(() => { const db = JSON.parse(localStorage.getItem('y4maths.v2')); return db.profiles[db.current]; });
const saved = (extra) => ({ 'y4maths.v2': H.seedDB({ name: 'Mia', skills: {}, badges: { 'first-steps': 1 }, stars: 5, coins: 20, earned: 20, ...extra }) });
const day = (n) => { const d = new Date(TODAY.replace(/-/g, '/') + ' 12:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
/* the app makes the round at once, so remember it to know the right answers */
const watch = (page) => page.evaluate(() => { const P = window.Maths.pairs, r = P.round, f = P.fresh; P.round = function () { const x = r.apply(this, arguments); window.__round = x; window.__args = arguments[0]; return x; }; P.fresh = function () { const x = f.apply(this, arguments); window.__twin = x; return x; }; });
const cur = (page) => page.evaluate(() => { const n = Number(document.querySelector('.progress').getAttribute('aria-valuenow')), q = window.__round[n]; return { n, part: q.pair.part, op: q.pair.op, a: q.pair.a, b: q.pair.b, answer: String(q.answer), prompt: q.prompt, hasOp: !!q.op }; });
const wrongNum = (x) => String(Number(x) + 1);
const nextOp = (op) => (op === '÷' ? '×' : '÷');
/* one pair: the fact (right or wrong), then the story (the operation she picks: 'right', 'wrong' or a symbol, then the calculation) */
const playPair = async (page, { fact = true, op = 'right', calc = true } = {}) => {
  let q = await cur(page);
  assert.strictEqual(q.part, 'fact');
  assert.strictEqual(await page.locator('#opStep').count(), 0, 'no operation step on the fact');
  await page.fill('#a', fact ? q.answer : wrongNum(q.answer));
  await page.click('#check');
  await page.waitForSelector('#fb .fb');
  await page.click('#next');
  q = await cur(page);
  assert.strictEqual(q.part, 'story');
  assert.strictEqual(await page.locator('#opStep').count(), 1, 'the story asks for the operation first');
  assert.ok(await page.locator('#a').isDisabled(), 'she cannot type before choosing');
  const sym = op === 'right' ? q.op : op === 'wrong' ? nextOp(q.op) : op;
  await page.click('#opStep [data-op="' + sym + '"]');
  await page.waitForFunction(() => !document.getElementById('a').disabled);
  await page.fill('#a', calc ? q.answer : wrongNum(q.answer));
  await page.click('#check');
  await page.waitForSelector('#fb .fb');
  return { q, sym };
};
const openMuldiv = async (page) => { await page.click('.card[data-topic="muldiv"]'); await page.waitForSelector('#pairTopic'); };
const pairRec = (day0, over) => ({ day: day0, op: '÷', a: 4, b: 6, factOk: true, opOk: false, calcOk: false, chose: '×', follow: false, ...over });

module.exports = (test) => {
  test('fact and story: a round is three pairs; each story uses the fact\'s numbers and asks for the operation first; nothing touches her levels', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await openMuldiv(page);
    await watch(page);
    await page.click('#pairTopic');
    await page.waitForSelector('.qcard .prompt');
    assert.match(await H.text(page, '.counter'), /1\s*\/\s*6/);
    const round = await page.evaluate(() => window.__round.map((q) => ({ part: q.pair.part, op: q.pair.op, a: q.pair.a, b: q.pair.b, prompt: q.prompt })));
    for (let i = 0; i < 3; i++) {
      assert.strictEqual(round[i * 2].a, round[i * 2 + 1].a);
      assert.strictEqual(round[i * 2].b, round[i * 2 + 1].b);
      const nums = round[i * 2 + 1].prompt.replace(/<[^>]+>/g, ' ').match(/\d+/g).map(Number);
      assert.ok(nums.includes(round[i * 2].b), 'the story uses the fact\'s numbers: ' + round[i * 2 + 1].prompt);
    }
    for (let i = 0; i < 3; i++) {
      await playPair(page);
      assert.match(await H.text(page, '#fb'), /Yes|Brilliant|Spot on|Great|Nice|Correct|Superb/);
      await page.click('#next');
    }
    await page.waitForSelector('#pairResults');
    const p = await stored(page);
    assert.strictEqual(p.pairs.history.length, 3);
    assert.ok(p.pairs.history.every((h) => h.factOk && h.opOk && h.calcOk && !h.follow));
    assert.strictEqual(p.pairs.due, '');
    ['md-tables', 'md-div-facts', 'md-word'].forEach((id) => assert.ok(!p.skills[id] || (p.skills[id].n === 0 && p.skills[id].lvl === 1), id + ' is untouched'));
    assert.ok(!p.wins || Object.keys(p.wins.skills).length === 0);
    assert.strictEqual(await page.locator('#pairResults li').count(), 3);
    assert.match(await H.text(page, '#pairResults'), /The same numbers, two ways/);
  });

  test('fact and story: the fact right but the wrong operation is the finding: a worked example, a fresh retry, and a follow-up 3 days on', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await openMuldiv(page);
    await watch(page);
    await page.click('#pairTopic');
    await page.waitForSelector('.qcard .prompt');
    const { q } = await playPair(page, { op: 'wrong' });
    assert.match(await H.text(page, '#fb'), /not the right operation first time/);
    assert.strictEqual(await page.locator('.opmsg.bad').count(), 1, 'the picture and the reason are shown');
    assert.strictEqual(await page.locator('.opmsg.bad .visual svg').count(), 1);
    await page.click('#twinBtn');
    await page.waitForSelector('#opStep');
    const tw = await page.evaluate(() => ({ op: window.__twin.op, a: window.__twin.pair.a, b: window.__twin.pair.b, answer: String(window.__twin.answer), tpl: window.__twin.pair.tpl }));
    assert.strictEqual(tw.op, q.op, 'the fresh retry is the same kind of story');
    assert.ok(tw.a * tw.b !== q.a * q.b, 'with different numbers');
    await page.click('#opStep [data-op="' + tw.op + '"]');
    await page.waitForFunction(() => !document.getElementById('a').disabled);
    await page.fill('#a', tw.answer); await page.click('#check'); await page.waitForSelector('#fb .fb.ok');
    await page.click('#next');
    // pair 2: the fact wrong and the operation wrong: not an operation problem
    await playPair(page, { fact: false, op: 'wrong', calc: false });
    await page.click('#next');
    await playPair(page);
    await page.click('#next');
    await page.waitForSelector('#pairResults');
    assert.match(await H.text(page, '#pairResults'), /You knew a fact but chose a different operation for the story/);
    assert.match(await H.text(page, '#pairResults'), /come back in 3 days/);
    const p = await stored(page);
    assert.strictEqual(p.pairs.history.length, 3);
    assert.deepStrictEqual([p.pairs.history[0].factOk, p.pairs.history[0].opOk], [true, false]);
    assert.deepStrictEqual([p.pairs.history[1].factOk, p.pairs.history[1].opOk], [false, false]);
    assert.strictEqual(p.pairs.history[0].chose, nextOp(p.pairs.history[0].op));
    assert.strictEqual(p.pairs.due, day(3));
    assert.strictEqual(p.pairs.dueOp, p.pairs.history[0].op);
    assert.ok(!p.skills['md-word'] || (p.skills['md-word'].n === 0 && !p.skills['md-word'].op), 'the story did not feed the word problem record');
  });

  test('fact and story: a wrong fact gets no similar question and no blame on the operation', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await openMuldiv(page);
    await watch(page);
    await page.click('#pairTopic');
    await page.waitForSelector('.qcard .prompt');
    const q = await cur(page);
    await page.fill('#a', wrongNum(q.answer)); await page.click('#check'); await page.waitForSelector('#fb .fb.bad');
    assert.strictEqual(await page.locator('#twinBtn').count(), 0);
    assert.match(await H.text(page, '#fb'), /answer is/);
  });

  test('fact and story: when the follow-up is due Today\'s practice offers it, with that kind of story first; getting it right clears it', async ({ open, url }) => {
    const page = await open({ storage: saved({ pairs: { history: [pairRec(day(-4))], due: day(-1), dueOp: '×', fixed: 0 } }) });
    await H.load(page, url);
    await H.goNav(page, "Today's practice");
    await page.waitForSelector('#todayPlan');
    assert.strictEqual(await page.locator('#pairBack').count(), 1);
    assert.match(await H.text(page, '#pairBack'), /groups story was tricky/);
    await watch(page);
    await page.click('#pairBackGo');
    await page.waitForSelector('.qcard .prompt');
    assert.strictEqual(await page.evaluate(() => window.__args.first), '×');
    for (let i = 0; i < 3; i++) { await playPair(page); await page.click('#next'); }
    await page.waitForSelector('#pairResults');
    const p = await stored(page);
    assert.strictEqual(p.pairs.due, '');
    assert.strictEqual(p.pairs.fixed, 1);
    assert.ok(p.pairs.history.some((h) => h.follow && h.opOk));
    await H.goNav(page, "Today's practice");
    await page.waitForSelector('#todayPlan');
    assert.strictEqual(await page.locator('#pairBack').count(), 0, 'nothing more waiting');
    await H.goParent(page);
    assert.match(await H.text(page, '#weekCard'), /Times and divide stories: chose the right operation when a tricky one came back/);
  });

  test('fact and story: a follow-up missed again is asked again in 3 days; one not due yet is not offered', async ({ open, url }) => {
    const page = await open({ storage: saved({ pairs: { history: [pairRec(day(-4), { op: '×', chose: '÷' })], due: day(-1), dueOp: '×', fixed: 0 } }) });
    await H.load(page, url);
    await openMuldiv(page);
    await watch(page);
    await page.click('#pairTopic');
    await page.waitForSelector('.qcard .prompt');
    await playPair(page, { op: 'wrong' });
    await page.click('#next');
    const p = await stored(page);
    assert.strictEqual(p.pairs.due, day(3));
    assert.strictEqual(p.pairs.fixed, 0);
    const page2 = await open({ storage: saved({ pairs: { history: [pairRec(day(-1))], due: day(2), dueOp: '÷', fixed: 0 } }) });
    await H.load(page2, url);
    await H.goNav(page2, "Today's practice");
    await page2.waitForSelector('#todayPlan');
    assert.strictEqual(await page2.locator('#pairBack').count(), 0);
  });

  test('fact and story: the Parent view says what it found and what to try, the weekly summary leads with it, and a backup keeps it', async ({ open, url }) => {
    const hist = [pairRec(day(-5)), pairRec(day(-4)), pairRec(day(-2), { op: '×', opOk: true, calcOk: true, chose: '×' }), pairRec(day(-1))];
    const page = await open({ storage: saved({ pairs: { history: hist, due: day(1), dueOp: '÷', fixed: 0 } }) });
    await H.load(page, url);
    await H.goParent(page);
    assert.match(await H.text(page, '#pairsPanel'), /4 pairs in the last 21 days/);
    assert.match(await H.text(page, '#pairsPanel'), /wrong 3 of 4 times/);
    assert.match(await H.text(page, '#pairsPanel'), /division story, where she chose ×/);
    assert.match(await H.text(page, '#pairsPanel'), /Share it out, then write it/);
    assert.match(await H.text(page, '#pairsPanel'), /follow-up story is set for tomorrow/);
    const rows = await page.locator('#pairsPanel tbody tr').evaluateAll((trs) => trs.map((r) => [...r.cells].map((c) => c.textContent.trim())));
    assert.deepStrictEqual(rows[0].slice(1), ['3', '3', '0 of 3']);
    assert.deepStrictEqual(rows[1].slice(1), ['1', '1', '1 of 1']);
    // the weekly summary: the specific finding and idea take the place of the generic ones
    const week = await H.text(page, '#weekCard');
    assert.match(week, /operation for the story with the same numbers was wrong 3 of 4 times/);
    assert.match(week, /Share it out, then write it/);
    // a backup keeps it, and rubbish in a backup is cleaned
    const before = await stored(page);
    const out = await page.evaluate((p) => JSON.stringify(window.Maths.backup.sanitizeProfile(JSON.parse(p)).pairs), JSON.stringify(before));
    assert.deepStrictEqual(JSON.parse(out), before.pairs);
    const cleaned = await page.evaluate(() => JSON.stringify(window.Maths.backup.sanitizeProfile({ name: 'x', pairs: { due: '2026-12-09', dueOp: '+', fixed: -4, history: [{ day: 'x', op: '÷' }, { day: '2026-12-01', op: '÷', a: 99, b: 1, factOk: 'yes', opOk: true, calcOk: false, chose: 'evil' }] } }).pairs));
    assert.deepStrictEqual(JSON.parse(cleaned), { history: [{ day: '2026-12-01', op: '÷', a: 12, b: 2, factOk: false, opOk: true, calcOk: false, chose: '', follow: false }], due: '', dueOp: '', fixed: 0 });
  });

  test('fact and story: with none taken the Parent view says what it is; one wrong operation among a few is not called a pattern', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await H.goParent(page);
    assert.match(await H.text(page, '#pairsPanel'), /No rounds yet/);
    assert.deepStrictEqual((await stored(page)).pairs, { history: [], due: '', dueOp: '', fixed: 0 });
    const ok = (d) => pairRec(d, { opOk: true, calcOk: true, chose: '÷' });
    const page2 = await open({ storage: saved({ pairs: { history: [ok(day(-3)), ok(day(-2)), ok(day(-1)), pairRec(day(-1))], due: '', dueOp: '', fixed: 0 } }) });
    await H.load(page2, url);
    await H.goParent(page2);
    assert.match(await H.text(page2, '#pairsPanel'), /mostly chose the right operation/);
    assert.doesNotMatch(await H.text(page2, '#weekCard'), /operation for the story/);
  });

  test('fact and story: after the 2-minute go it offers a story using the facts she just got right', async ({ open, url }) => {
    const page = await open({ storage: saved() });
    await H.load(page, url);
    await H.goNav(page, 'Times tables');
    await page.waitForSelector('.tmap');
    await page.click('#goStart');
    await page.waitForSelector('.mtc-q');
    const done = [];
    for (let i = 0; i < 6; i++) {
      const [a, b] = (await page.innerText('.mtc-q')).match(/\d+/g).map(Number);
      done.push(a * b);
      await page.fill('#a', String(a * b)); await page.press('#a', 'Enter');
    }
    await page.clock.fastForward(121000);
    await page.waitForSelector('.result');
    assert.strictEqual(await page.locator('#pairCard').count(), 1);
    await watch(page);
    await page.click('#pairGo');
    await page.waitForSelector('.qcard .prompt');
    const used = await page.evaluate(() => window.__round.filter((q) => q.pair.part === 'fact').map((q) => q.pair.a * q.pair.b));
    assert.ok(used.filter((p) => done.includes(p)).length >= 1, 'at least one of the facts she had just got right is used: ' + used + ' vs ' + done);
  });

  test('fact and story: a phone has no side-to-side scrolling in a round and its results, and the number pad works', async ({ open, url }) => {
    const page = await open({ viewport: { width: 390, height: 844 }, touch: true, storage: saved() });
    await H.load(page, url);
    await openMuldiv(page);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'topic page');
    await watch(page);
    await page.click('#pairTopic');
    await page.waitForSelector('.qcard .prompt');
    assert.strictEqual(await page.locator('.kpad').count(), 1);
    for (let i = 0; i < 3; i++) { await playPair(page, { op: i === 0 ? 'wrong' : 'right' }); await page.click('#next'); }
    await page.waitForSelector('#pairResults');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'results');
  });
};
