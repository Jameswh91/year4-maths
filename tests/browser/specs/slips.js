/* A "why" for column addition and subtraction (plan: docs/plans/why-for-other-skills).
   A wrong first try on Adding or Subtracting (column method) is sorted into a slip from the digits, only a count is kept, and the
   parent is told the most common slip where the word-problem "why" already shows. Test cases TC-09 to TC-27. */
'use strict';
const assert = require('assert');
const H = require('../helpers');

const KEY = 'y4maths.v2';
const store = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
const me = async (page) => { const db = await store(page); return db.profiles[db.current]; };
const dayRec = async (page, id) => { const p = await me(page); const out = {}; Object.keys(p.hist.days).forEach((d) => { if (p.hist.days[d][id]) Object.assign(out, p.hist.days[d][id]); }); return out; };

/* Independent digit-by-digit models of the wrong answers (not the app's own) */
const digs = (x) => String(x).split('').reverse().map(Number);
const build = (cols) => Number(cols.slice().reverse().join(''));
const model = {
  carry: (a, b) => { const A = digs(a), B = digs(b), o = []; for (let i = 0; i < Math.max(A.length, B.length); i++) o.push(((A[i] || 0) + (B[i] || 0)) % 10); return build(o); },
  smaller: (a, b) => { const A = digs(a), B = digs(b), o = []; for (let i = 0; i < A.length; i++) o.push(Math.abs(A[i] - (B[i] || 0))); return build(o); },
  exchange: (a, b) => { const A = digs(a), B = digs(b), o = []; for (let i = 0; i < A.length; i++) { const y = B[i] || 0; o.push((A[i] < y ? A[i] + 10 : A[i]) - y); } return build(o); },
};
const right = (m) => (m.kind === 'add' ? m.a + m.b : m.a - m.b);
const LINE = {
  xc: 'Most wrong answers (4 of 6) look like a forgotten carry: the digits in each column were added, but the extra 1 was not carried across.',
  xs: 'Most wrong answers (4 of 6) look like taking the smaller digit from the larger in a column, instead of exchanging.',
  xe: 'Most wrong answers (4 of 6) look like exchanging but not taking 1 off the next column.',
  xf: 'Most wrong answers (4 of 6) were out by a small amount in one column, which points to a basic number fact more than to the method.',
};
const TIP = {
  xc: 'A way to help: ask her to write the small carried 1 above the next column before adding it.',
  xs: 'A way to help: use 10 ones sticks and 1 ten stick (or coins) to show swapping one ten for ten ones when the top digit is too small.',
  xe: 'A way to help: cross out the digit she borrowed from and write the new, smaller one above it.',
  xf: 'A way to help: a few minutes of Quick facts (add and subtract to 20 and over a ten) before the next column round.',
};
const SKILL_OF = { xc: 'as-add', xf: 'as-add', xs: 'as-sub', xe: 'as-sub' };

/* ---------- a learner with a history ---------- */
const put = (days, d, id, e) => { (days[d] = days[d] || {})[id] = Object.assign({ n: 0, c: 0, sn: 0, sc: 0, l0: 1, l: 1 }, e); };
function profile(days, extra) {
  const tot = {};
  Object.keys(days).forEach((d) => Object.keys(days[d]).forEach((id) => { const t = tot[id] || (tot[id] = { n: 0, c: 0 }); t.n += days[d][id].n; t.c += days[d][id].c; }));
  const skills = {};
  Object.keys(tot).forEach((id) => { const t = tot[id], recent = []; for (let i = 0; i < Math.min(10, t.n); i++) recent.push(i < t.n - t.c ? 0 : 1); skills[id] = { lvl: 1, n: t.n, c: t.c, streak: 0, recent }; });
  return Object.assign({ name: 'Mia', skills, hist: { v: 1, start: '2026-11-01', seed: {}, base: {}, days } }, extra || {});
}
const seeded = (open, prof, opts) => open(Object.assign({ storage: { [KEY]: H.seedDB(prof) } }, opts || {}));
/* the standard stuck pattern: 8 first tries, 2 right, over two days */
const stuckSub = (counts, shift) => {
  const days = {}, d1 = shift || '2026-11-30', d2 = shift ? shift : '2026-12-01';
  put(days, d1, 'as-sub', { n: 4, c: 1, xe: 2 });
  put(days, d2 === d1 ? '2026-12-01' : d2, 'as-sub', Object.assign({ n: 4, c: 1, xe: 2, xs: 1 }, counts || {}));
  return days;
};

const openJourney = async (page) => { await H.goNav(page, 'Parent view'); await page.click('#pvJourney'); await page.waitForSelector('#journeyHero'); };
const openSkill = async (page, id) => {
  await openJourney(page);
  await page.click('[data-jtopic="addsub"]');
  await page.click('[data-jskill="' + id + '"]');
  await page.waitForSelector('#skillHead');
};
const startSkill = async (page, id) => {
  await page.click('.card[data-topic="addsub"]');
  await page.click('[data-skill="' + id + '"]');
  await page.waitForSelector('.qcard .prompt');
  return H.currentQuestion(page);
};
const fs = require('fs');
const submit = async (page, typed) => { await page.fill('#a', String(typed)); await page.click('#check'); await page.waitForSelector('#fb .fb'); };

module.exports = (test) => {
  /* ---------- recording ---------- */
  test('slips: a wrong first try that looks like a forgotten carry is counted once, and nothing else changes', async ({ open, url }) => {
    const snapshot = async (page) => { const p = await me(page); return { skills: p.skills, stars: p.stars, coins: p.coins, earned: p.earned, badges: Object.keys(p.badges || {}).sort(), sessions: (p.sessions || []).length, hist: await dayRec(page, 'as-add') }; };
    const run = async (slipped) => {
      const page = await open();
      await H.load(page, url);
      let q = await startSkill(page, 'as-add');
      const typed = slipped ? model.carry(q.meta.a, q.meta.b) : 99999;
      assert.notStrictEqual(typed, right(q.meta), 'a carry slip is a wrong answer');
      await submit(page, typed);
      const afterFirst = await dayRec(page, 'as-add');
      await page.click('#next');
      for (let i = 1; i < 10; i++) { await H.answer(page, true); await page.click('#next'); }
      await page.waitForSelector('.result');
      return { afterFirst, end: await snapshot(page), errors: page.errors };
    };
    const a = await run(true), b = await run(false);
    assert.strictEqual(a.afterFirst.n, 1); assert.strictEqual(a.afterFirst.c, 0); assert.strictEqual(a.afterFirst.xc, 1, 'one forgotten carry');
    assert.ok(!('xf' in a.afterFirst) && !('xs' in a.afterFirst) && !('xe' in a.afterFirst), 'no other count');
    assert.strictEqual(b.afterFirst.n, 1); assert.ok(!('xc' in b.afterFirst), 'an answer that fits no slip adds no count');
    const strip = (s) => { const x = JSON.parse(JSON.stringify(s)); ['xc', 'xf', 'xs', 'xe'].forEach((k) => { delete x.hist[k]; }); return x; };
    assert.deepStrictEqual(strip(a.end), strip(b.end), 'levels, stars, coins, badges and sessions are the same with or without the slip');
    assert.deepStrictEqual(a.errors, []);
  });

  test('slips: subtracting slips are told apart; fits-no-slip answers, right answers and the similar question after a mistake add none', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    let q = await startSkill(page, 'as-sub');
    const want = { xs: 0, xe: 0 };
    // 1: the smaller digit from the larger
    const t1 = model.smaller(q.meta.a, q.meta.b); assert.notStrictEqual(t1, right(q.meta));
    want.xs++; await submit(page, t1); await page.click('#next');
    // 2: exchanged without reducing (the first rule that fits wins, so it may legitimately be counted as "smaller" when both give the same number)
    q = await H.currentQuestion(page);
    const t2 = model.exchange(q.meta.a, q.meta.b); assert.notStrictEqual(t2, right(q.meta));
    if (t2 === model.smaller(q.meta.a, q.meta.b)) want.xs++; else want.xe++;
    await submit(page, t2); await page.click('#next');
    // 3: a wrong answer that fits no slip, then the similar question after the mistake answered with a slip: neither adds a count
    await submit(page, 99999);
    await page.click('#twinBtn'); await page.waitForSelector('.twinbanner');
    const tq = await H.currentQuestion(page);
    await submit(page, model.smaller(tq.meta.a, tq.meta.b));
    let rec = await dayRec(page, 'as-sub');
    assert.strictEqual(rec.xs || 0, want.xs, 'smaller: ' + JSON.stringify(rec)); assert.strictEqual(rec.xe || 0, want.xe, 'exchange: ' + JSON.stringify(rec));
    assert.strictEqual(rec.n, 3, 'three first tries; the similar question is not one'); assert.strictEqual(rec.sn, 1, 'the similar question is recorded apart');
    assert.deepStrictEqual(page.errors, []);
  });

  test('slips: an answer sent back to be written differently records nothing, then one slip once she rewrites it', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    const q = await startSkill(page, 'as-add');
    await page.fill('#a', 'abc'); await page.click('#check');
    await page.waitForSelector('.nudge');
    assert.strictEqual((await me(page)).hist.days ? Object.keys((await me(page)).hist.days).length : 0, 0, 'nothing recorded: no first try, no slip');
    assert.strictEqual(await page.locator('#fb .fb').count(), 0, 'and no marking');
    await submit(page, model.carry(q.meta.a, q.meta.b));
    const rec = await dayRec(page, 'as-add');
    assert.deepStrictEqual([rec.n, rec.c, rec.xc], [1, 0, 1], JSON.stringify(rec));
  });

  test('slips: a check-up never writes a slip, even when its answers look like one', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    await H.goNav(page, 'Find my gaps');
    await page.click('[data-diag="addsub"]');
    let slipAnswers = 0;
    for (let guard = 0; guard < 60 && !(await page.locator('.result').count()); guard++) {
      await page.waitForSelector('#a');
      const q = await H.currentQuestion(page);
      const k = q.meta && q.meta.kind === 'add' ? 'carry' : q.meta && q.meta.kind === 'sub' ? 'smaller' : null;
      if (k) slipAnswers++;
      await page.fill('#a', k ? String(model[k](q.meta.a, q.meta.b)) : '99999');
      await page.click('#check');
      await page.waitForSelector('.result, #a');
    }
    await page.waitForSelector('.result');
    assert.ok(slipAnswers >= 1, 'the check-up asked at least one column question');
    const p = await me(page);
    const written = [];
    Object.keys(p.hist.days).forEach((d) => Object.keys(p.hist.days[d]).forEach((id) => ['xc', 'xf', 'xs', 'xe'].forEach((k) => { if (k in p.hist.days[d][id]) written.push(id + ':' + k); })));
    assert.deepStrictEqual(written, [], 'no slip counts from a check-up');
  });

  test('slips: the counts survive a backup and a Replace restore into a fresh browser, and the line is still there', async ({ open, url }) => {
    const page = await seeded(open, profile(stuckSub()));
    await H.load(page, url);
    await H.goParent(page, 'settings');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bkAll')]);
    const text = fs.readFileSync(await dl.path(), 'utf8');
    const fresh = await open();
    await H.load(fresh, url);
    await H.goParent(fresh, 'settings');
    fresh.dialogAnswer = true;
    await fresh.setInputFiles('#restoreFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    await fresh.waitForSelector('.restorebox');
    await fresh.click('#rsReplace');
    await fresh.waitForSelector('.notice');
    const rec = await dayRec(fresh, 'as-sub');
    assert.deepStrictEqual([rec.n, rec.c, rec.xe, rec.xs], [4, 1, 2, 1], 'the latest day, restored');
    await openSkill(fresh, 'as-sub');
    assert.ok((await H.text(fresh, '#skillPractice')).includes('Why: Most wrong answers (4 of 6) look like exchanging but not taking 1 off the next column.'));
    assert.deepStrictEqual(fresh.errors, []);
  });

  test('slips: a round she stops keeps the slips already recorded', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    let q = await startSkill(page, 'as-add');
    await submit(page, model.carry(q.meta.a, q.meta.b)); await page.click('#next');
    q = await H.currentQuestion(page);
    await submit(page, model.carry(q.meta.a, q.meta.b));
    await page.click('#quit'); await page.waitForSelector('.welcome');
    const rec = await dayRec(page, 'as-add');
    assert.deepStrictEqual([rec.n, rec.c, rec.xc], [2, 0, 2]);
  });

  test('slips: other skills (word problems, written multiplication, times tables) carry no slip fields', async ({ open, url }) => {
    const page = await open();
    await H.load(page, url);
    for (const [topic, id] of [['muldiv', 'md-written'], ['muldiv', 'md-tables']]) {
      await page.click('.card[data-topic="' + topic + '"]');
      await page.click('[data-skill="' + id + '"]');
      await page.waitForSelector('.qcard .prompt');
      await H.answer(page, false);
      await page.click('#quit'); await page.waitForSelector('.welcome');
      const rec = await dayRec(page, id);
      assert.strictEqual(rec.n, 1, id);
      assert.ok(!['xc', 'xf', 'xs', 'xe'].some((k) => k in rec), id + ' has no slip fields: ' + JSON.stringify(rec));
    }
  });

  test('slips: a save from before this change opens, shows no line, and the new counts start from zero', async ({ open, url }) => {
    const days = {}; put(days, '2026-11-30', 'as-sub', { n: 6, c: 2 }); put(days, '2026-12-01', 'as-sub', { n: 6, c: 2 });
    const page = await seeded(open, profile(days));
    await H.load(page, url);
    await openSkill(page, 'as-sub');
    assert.match(await H.text(page, '#skillPractice'), /4 of 12 right first time/, 'the old figures are untouched');
    assert.ok(!/Why:|A way to help/.test(await H.text(page, '#app')), 'no line from counts that are not there');
    assert.deepStrictEqual(page.errors, []);
  });

  /* ---------- the line ---------- */
  for (const k of ['xc', 'xs', 'xe', 'xf']) {
    test('slips: the line and tip for ' + k + ', word for word, with N of M filled in', async ({ open, url }) => {
      const id = SKILL_OF[k], days = {};
      put(days, '2026-12-01', id, { n: 10, c: 4, [k]: 4 });
      const page = await seeded(open, profile(days));
      await H.load(page, url);
      await openSkill(page, id);
      const body = await H.text(page, '#skillPractice');
      assert.ok(body.includes('Why: ' + LINE[k]), body);
      assert.ok(body.includes(TIP[k]), 'the tip');
      assert.strictEqual(await page.locator('#skillPractice .whyline b').first().innerText(), 'Why:');
      assert.ok(!H.BAD_TEXT.test(await H.text(page, '#app')));
      // it survives a reload (it is in the saved log, not the page)
      await H.reload(page);
      await openSkill(page, id);
      assert.ok((await H.text(page, '#skillPractice')).includes('Why: ' + LINE[k]), 'after a reload');
    });
  }

  const NOLINE = {
    'a mixed pattern (2 and 2 of 7)': [{ n: 12, c: 5, xc: 2, xf: 2 }, 'as-add'],
    'a tie (3 and 3 of 6)': [{ n: 10, c: 4, xs: 3, xe: 3 }, 'as-sub'],
    'under half (3 of 7)': [{ n: 10, c: 3, xs: 3 }, 'as-sub'],
    'too few (2 of 2)': [{ n: 7, c: 5, xc: 2 }, 'as-add'],
    'no wrong answers': [{ n: 10, c: 10 }, 'as-add'],
  };
  Object.keys(NOLINE).forEach((label) => {
    test('slips: no line and no tip for ' + label, async ({ open, url }) => {
      const [rec, id] = NOLINE[label], days = {};
      put(days, '2026-12-01', id, rec);
      const page = await seeded(open, profile(days));
      await H.load(page, url);
      await openSkill(page, id);
      const text = await H.text(page, '#app');
      assert.ok(!/Why:|A way to help/.test(text), text);
      await H.goNav(page, 'Parent view');
      assert.ok(!/Why:|A way to help/.test(await H.text(page, '#app')), 'nor on the Parent view');
    });
  });

  test('slips: exactly half and at least 3 shows a line (3 of 6), and a bigger slip beats a smaller one (3 and 2 of 6)', async ({ open, url }) => {
    let days = {}; put(days, '2026-12-01', 'as-add', { n: 10, c: 4, xc: 3 });
    let page = await seeded(open, profile(days));
    await H.load(page, url); await openSkill(page, 'as-add');
    assert.ok((await H.text(page, '#skillPractice')).includes('Most wrong answers (3 of 6) look like a forgotten carry'));
    days = {}; put(days, '2026-12-01', 'as-sub', { n: 10, c: 4, xe: 3, xs: 2 });
    page = await seeded(open, profile(days));
    await H.load(page, url); await openSkill(page, 'as-sub');
    assert.ok((await H.text(page, '#skillPractice')).includes('Most wrong answers (3 of 6) look like exchanging but not taking 1 off the next column.'));
  });

  test('slips: only the last 21 days count (12 Nov is in, 11 Nov is out)', async ({ open, url }) => {
    for (const [day, shows] of [['2026-11-12', true], ['2026-11-11', false]]) {
      const days = {}; put(days, day, 'as-sub', { n: 10, c: 4, xe: 4 });
      const page = await seeded(open, profile(days));
      await H.load(page, url);
      await openSkill(page, 'as-sub');
      assert.strictEqual((await H.text(page, '#app')).includes('look like exchanging but not taking 1 off the next column'), shows, day);
    }
  });

  test('slips: the early-indication tag follows the 10 first tries boundary', async ({ open, url }) => {
    for (const [n, tagged] of [[9, true], [10, false], [11, false]]) {
      const days = {}; put(days, '2026-12-01', 'as-sub', { n, c: n - 6, xe: 4 });
      const page = await seeded(open, profile(days));
      await H.load(page, url);
      await openSkill(page, 'as-sub');
      const tags = await page.locator('#skillPractice .whyline + .pill.early').count();
      assert.strictEqual(tags, tagged ? 1 : 0, n + ' first tries');
    }
  });

  /* ---------- where it shows ---------- */
  test('slips: the line shows wherever the word-problem line shows (journey, next step, recommended card, weekly summary, report)', async ({ open, url }) => {
    const page = await seeded(open, profile(stuckSub()));
    await H.load(page, url);
    const line = 'Most wrong answers (4 of 6) look like exchanging but not taking 1 off the next column.';
    await openJourney(page);
    const panel = (title) => page.locator('#app .panel', { has: page.locator('h2', { hasText: title }) }).first();
    const stuck = (await panel('What is stuck').innerText()).replace(/\s+/g, ' ');
    assert.ok(stuck.includes('Why: ' + line), 'stuck list: ' + stuck);
    const next = (await panel('What to do next').innerText()).replace(/\s+/g, ' ');
    assert.ok(next.includes('Why: ' + line) && next.includes(TIP.xe), 'what to do next: ' + next);
    await page.click('#back').catch(() => {});
    await H.goNav(page, 'Parent view');
    const reco = await H.text(page, '#recoCard');
    assert.ok(reco.includes('Why: ' + line) && reco.includes(TIP.xe), 'recommended next: ' + reco);
    const week = await H.text(page, '#weekCard');
    assert.ok(week.includes(TIP.xe) && !week.includes('Why:'), 'weekly summary: the tip only, as for word problems. ' + week);
    await openJourney(page);
    await page.click('#jReport');
    await page.waitForSelector('#report');
    const rep = (await H.text(page, '#report'));
    assert.ok(rep.includes('Why: ' + line), 'printed report stuck list');
    assert.ok(rep.includes(TIP.xe) && rep.split(TIP.xe).length === 2, 'and the tip once, under the suggested next step');
    assert.deepStrictEqual(page.errors, []);
  });

  test('slips: word problems keep their own why, and a stuck skill with no why shows none', async ({ open, url }) => {
    const all = (await (async () => { const p = await open(); await H.load(p, url); return H.allSkills(p); })());
    const word = all.find((s) => s.topic === 'addsub' && /word/i.test(s.name));
    assert.ok(word, 'a word-problem skill in Addition and subtraction');
    const days = {};
    put(days, '2026-11-30', word.id, { n: 3, c: 0, on: 3, ow: 2 }); put(days, '2026-12-01', word.id, { n: 3, c: 1, on: 3, ow: 2 });
    put(days, '2026-11-30', 'md-written', { n: 3, c: 1 }); put(days, '2026-12-01', 'md-written', { n: 3, c: 1 });
    const page = await seeded(open, profile(days));
    await H.load(page, url);
    await openJourney(page);
    const stuck = (await page.locator('#app .panel', { has: page.locator('h2', { hasText: 'What is stuck' }) }).first().innerText()).replace(/\s+/g, ' ');
    assert.match(stuck, /Why: Chose the wrong operation 4 of 6 times/, stuck);
    assert.ok(!/forgotten carry|smaller digit|exchanging|small amount in one column/.test(stuck), 'no slip wording on a word problem');
    const items = await page.locator('#app .panel', { has: page.locator('h2', { hasText: 'What is stuck' }) }).first().locator('li').allInnerTexts();
    const mw = items.find((t) => /Multiplying 2- and 3-digit numbers/.test(t));
    assert.ok(mw, 'written multiplication is stuck too: ' + items.join(' | '));
    assert.ok(!/Why:/.test(mw), 'and has no why: ' + mw);
  });

  /* ---------- looks ---------- */
  for (const colorScheme of ['light', 'dark']) {
    test('slips: the line is readable and passes axe on the skill page, the stuck list and the report (' + colorScheme + ')', async ({ open, url }) => {
      const page = await seeded(open, profile(stuckSub()), { colorScheme });
      await H.load(page, url);
      const bad = [], scan = async (where) => { for (const m of await H.lowContrast(page)) bad.push(where + ': ' + m); for (const v of await H.axeViolations(page)) bad.push(where + ': axe ' + v.rule + ' ' + v.where); };
      await openJourney(page); await scan('journey');
      await page.click('[data-jtopic="addsub"]'); await page.click('[data-jskill="as-sub"]'); await page.waitForSelector('#skillHead'); await scan('skill');
      await page.click('#back'); await page.click('#back'); await page.click('#jReport'); await page.waitForSelector('#report'); await scan('report');
      assert.deepStrictEqual(bad, []);
    });
  }

  for (const size of ['normal', 'large', 'larger']) {
    test('slips: at ' + size + ' text on a 320px phone nothing runs off the side and axe is clean (skill page, stuck list, report)', async ({ open, url }) => {
      const page = await seeded(open, profile(stuckSub()), { viewport: { width: 320, height: 640 } });
      await H.load(page, url);
      await page.evaluate((z) => document.documentElement.setAttribute('data-size', z), size);
      const wide = () => page.evaluate(() => ({ s: document.documentElement.scrollWidth, w: window.innerWidth }));
      // the printed report is an A4 page and already scrolls sideways at Large text on a phone (with or without a slip line), so only its accessibility is checked here
      const bad = [], check = async (where) => { const o = await wide(); if (o.s > o.w && where !== 'report') bad.push(where + ' scrolls sideways ' + o.s + ' > ' + o.w); for (const v of await H.axeViolations(page)) bad.push(where + ': axe ' + v.rule + ' ' + v.where); };
      await openJourney(page); await check('journey');
      await page.click('[data-jtopic="addsub"]'); await page.click('[data-jskill="as-sub"]'); await page.waitForSelector('#skillHead'); await check('skill');
      assert.ok((await H.text(page, '#skillPractice')).includes('Why:'), 'the line is there');
      await page.click('#back'); await page.click('#back'); await page.click('#jReport'); await page.waitForSelector('#report'); await check('report');
      assert.deepStrictEqual(bad, []);
    });
  }

  test('slips: the line works offline', async ({ open, url, server, browserName, skip }) => {
    if (browserName === 'webkit') skip('flaky in WebKit: scripts sometimes bypass the service worker on an offline reload (see specs/pwa.js)');
    const page = await seeded(open, profile(stuckSub()));
    await H.load(page, url);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(async () => { const n = await caches.keys(); if (!n.length) return false; return (await (await caches.open(n[0])).keys()).length >= 25; }, null, { timeout: 15000 });
    server.setDown(true);
    await H.reload(page);
    await openSkill(page, 'as-sub');
    assert.ok((await H.text(page, '#skillPractice')).includes('Why: Most wrong answers (4 of 6)'), 'the line, with no connection');
  });
};
