/* Run with:  node tests/slips.test.js
   Plan: docs/plans/why-for-other-skills (test cases TC-01 to TC-08, TC-16, TC-20).
   Tests the "why" for column addition and subtraction: sorting a wrong answer into a slip, recording and cleaning the counts,
   and deciding when the parent is told. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
['core.js', 'visuals.js', 'support.js', 'skills-number.js', 'skills-other.js', 'mtc.js', 'diagnostic.js', 'scheme.js', 'rewards.js', 'flags.js', 'review.js', 'history.js', 'together.js', 'backup.js']
  .forEach((f) => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));
const M = globalThis.Maths, S = M.support, H = M.history, B = M.backup;
let failures = 0;
const chk = (name, cond, extra) => { if (!cond) { failures++; console.log('FAIL', name, extra || ''); } };
const add = (a, b) => ({ meta: { kind: 'add', a, b } });
const sub = (a, b) => ({ meta: { kind: 'sub', a, b } });
const slip = (q, typed) => S.slip(q, typed);

/* ---------- TC-01 to TC-03: the three method slips ---------- */
chk('carry: 3,487 + 2,546 typed 5923, 5,923 and 5 923', ['5923', '5,923', '5 923'].every((t) => slip(add(3487, 2546), t) === 'carry'));
chk('carry: 456 + 278 typed 624', slip(add(456, 278), '624') === 'carry');
chk('smaller: 5,004 - 2,678 typed 3674 and 8,345 - 1,678 typed 7333', slip(sub(5004, 2678), '3674') === 'smaller' && slip(sub(8345, 1678), '7333') === 'smaller');
chk('exchange: 5,004 - 2,678 typed 3436 and 8,345 - 1,678 typed 7777', slip(sub(5004, 2678), '3436') === 'exchange' && slip(sub(8345, 1678), '7777') === 'exchange');

/* ---------- TC-04: the fact slip and its boundary ---------- */
chk('fact: 427 + 358 typed 795 (out by 10) and 787 (out by 2)', slip(add(427, 358), '795') === 'fact' && slip(add(427, 358), '787') === 'fact');
chk('fact: out by 20, 100 and 10 on 3,487 + 2,546', ['6053', '5933', '6043'].every((t) => slip(add(3487, 2546), t) === 'fact'));
chk('fact: 723 - 358 typed 366 (out by 1)', slip(sub(723, 358), '366') === 'fact');
chk('fact: out by 3 or by 30 is not a fact slip', slip(add(3487, 2546), '6036') === null && slip(add(3487, 2546), '6063') === null);
chk('fact: every allowed difference, both ways', [1, 2, 10, 20, 100, 200, 1000, 2000].every((d) => slip(add(2222, 3333), String(5555 + d)) === 'fact' && slip(add(2222, 3333), String(5555 - d)) === 'fact'));
chk('fact: 4 and 11 are not allowed differences', slip(add(2222, 3333), '5559') === null && slip(add(2222, 3333), '5566') === null);

/* ---------- TC-05: the first rule in the order wins ---------- */
chk('order: 455 for 523 - 178 fits two rules and is "smaller"', slip(sub(523, 178), '455') === 'smaller');
chk('order: 775 for 427 + 358 fits carry and fact and is "carry"', slip(add(427, 358), '775') === 'carry');
chk('order: 7777 for 8,345 - 1,678 is only "exchange"', slip(sub(8345, 1678), '7777') === 'exchange');

/* ---------- TC-06: nothing to say ---------- */
['6033', '', '   ', 'abc', '5.5', '-3', '9999', '6,0x3', ' '].forEach((t) => chk('none: 3,487 + 2,546 typed ' + JSON.stringify(t), slip(add(3487, 2546), t) === null));
['2326', '   ', '2,3x6', '2326.5', '0', '-2326'].forEach((t) => chk('none: 5,004 - 2,678 typed ' + JSON.stringify(t), slip(sub(5004, 2678), t) === null));
chk('none: a typed answer that is not text does not throw', slip(add(3487, 2546), undefined) === null && slip(add(3487, 2546), null) === null && slip(add(3487, 2546), 5923) === 'carry');

/* ---------- TC-07: only column addition and subtraction ---------- */
chk('scope: a question with no meta has no slip', slip({}, '54') === null && slip(null, '54') === null && slip(undefined, '54') === null);
chk('scope: written multiplication has no slip', slip({ meta: { kind: 'mul', a: 342, d: 3 } }, '1016') === null);
chk('scope: an adding question never gets a subtraction slip, nor the reverse', slip(add(3487, 2546), '1141') === null && slip(sub(8345, 1678), '9913') === null);

/* ---------- TC-08: an independent digit-by-digit check over generated questions ---------- */
(function generated() {
  const digs = (x) => String(x).split('').reverse().map(Number);
  const build = (cols) => Number(cols.slice().reverse().join(''));
  const model = {
    carry: (a, b) => { const A = digs(a), B = digs(b), out = []; for (let i = 0; i < Math.max(A.length, B.length); i++) out.push(((A[i] || 0) + (B[i] || 0)) % 10); return build(out); },
    smaller: (a, b) => { const A = digs(a), B = digs(b), out = []; for (let i = 0; i < A.length; i++) out.push(Math.abs(A[i] - (B[i] || 0))); return build(out); },
    exchange: (a, b) => { const A = digs(a), B = digs(b), out = []; for (let i = 0; i < A.length; i++) { const y = B[i] || 0; out.push((A[i] < y ? A[i] + 10 : A[i]) - y); } return build(out); },
  };
  const skills = {}; M.topics.forEach((t) => t.skills.forEach((s) => { skills[s.id] = s; }));
  let bad = 0, checked = 0, threw = 0;
  ['as-add', 'as-sub'].forEach((id) => [1, 2, 3].forEach((L) => {
    for (let i = 0; i < 1500; i++) {
      const q = skills[id].gen(L), { kind, a, b } = q.meta, right = kind === 'add' ? a + b : a - b;
      if (String(right) !== q.answer) bad++;
      const kinds = kind === 'add' ? ['carry'] : ['smaller', 'exchange'];
      kinds.forEach((k) => {
        const t = model[k](a, b); if (t === right) return;
        checked++;
        const got = slip(q, String(t));
        // the first rule in the order wins, so "exchange" may legitimately come back as "smaller" when both give the same number
        const want = k === 'exchange' && t === model.smaller(a, b) ? 'smaller' : k;
        if (got !== want) { bad++; if (bad < 4) console.log('  generated mismatch', id, L, a, b, k, t, got); }
      });
      [1, 2, 10, 20, 100, 200, 1000, 2000].forEach((d) => [right + d, right - d].forEach((t) => { if (t >= 0 && slip(q, String(t)) === null && !kinds.some((k) => model[k](a, b) === t)) bad++; }));
      try { slip(q, String(right)); slip(q, String(Math.floor(Math.random() * 99999))); slip(q, 'x' + i); } catch (e) { threw++; }
    }
  }));
  chk('generated: every modelled slip is named as it should be, and every right answer has none', bad === 0 && checked > 3000, bad + ' bad, ' + checked + ' checked');
  chk('generated: a random or odd answer never throws', threw === 0);
})();

/* ---------- recording and summing (Slice 2) ---------- */
const TODAY = '2026-12-02';
const day = (n) => M.review.addDays(TODAY, n);
(function recording() {
  const h = H.create(TODAY, {}, {});
  H.answer(h, TODAY, 'as-sub', false, 1, 1); H.slip(h, TODAY, 'as-sub', 'exchange', 1);
  H.answer(h, TODAY, 'as-sub', false, 1, 1); H.slip(h, TODAY, 'as-sub', 'smaller', 1);
  H.answer(h, TODAY, 'as-sub', true, 1, 1);
  const e = h.days[TODAY]['as-sub'];
  chk('record: a named wrong first try adds 1 to its count and leaves n and c alone', e.xe === 1 && e.xs === 1 && e.n === 3 && e.c === 1, JSON.stringify(e));
  chk('record: a slip never creates counts for the other kinds', !('xc' in e) && !('xf' in e));
  chk('record: an ordinary skill carries no slip fields', (() => { const g = H.create(TODAY, {}, {}); H.answer(g, TODAY, 'md-written', false, 1, 1); const x = g.days[TODAY]['md-written']; return !('xc' in x) && !('xe' in x); })());
  chk('record: an unknown slip name writes nothing', (() => { const g = H.create(TODAY, {}, {}); H.answer(g, TODAY, 'as-add', false, 1, 1); H.slip(g, TODAY, 'as-add', 'nonsense', 1); return !('undefined' in g.days[TODAY]['as-add']) && Object.keys(g.days[TODAY]['as-add']).join() === 'n,c,sn,sc,l0,l'; })());
})();

/* ---------- TC-13 / TC-14: an old save, and cleaning damaged counts (TC-16) ---------- */
(function cleaning() {
  const ids = new Set(); M.topics.forEach((t) => t.skills.forEach((s) => ids.add(s.id)));
  const raw = (days) => ({ v: 1, start: day(-30), seed: {}, base: {}, days });
  const old = H.sanitize(raw({ [day(-1)]: { 'as-add': { n: 12, c: 4, sn: 0, sc: 0, l0: 1, l: 1 } } }), ids);
  chk('clean: a save from before this change loads, with no slip fields', old && !('xc' in old.days[day(-1)]['as-add']) && old.days[day(-1)]['as-add'].n === 12);
  const dmg = H.sanitize(raw({
    [day(-1)]: { 'as-add': { n: 10, c: 5, sn: 0, sc: 0, l0: 1, l: 1, xc: -2, xf: 'x', xs: 99999, xe: 3 } },
    [day(-2)]: { 'as-add': { n: 10, c: 5, sn: 0, sc: 0, l0: 1, l: 1, xc: 4, xf: 4, xs: 0, xe: 0 } },
  }), ids);
  const a = dmg.days[day(-1)]['as-add'], b = dmg.days[day(-2)]['as-add'];
  chk('clean: negative and non-number counts are dropped, a huge one is cut to the wrong answers, the next is cut to nothing', a.n === 10 && a.c === 5 && !a.xc && !a.xf && a.xs === 5 && !a.xe, JSON.stringify(a));
  chk('clean: counts that total more than n - c are cut in the order xc, xf, xs, xe', b.xc === 4 && b.xf === 1 && !b.xs && !b.xe, JSON.stringify(b));
  chk('clean: counts never exceed the wrong answers', Object.keys(dmg.days).every((d) => { const x = dmg.days[d]['as-add']; return (x.xc || 0) + (x.xf || 0) + (x.xs || 0) + (x.xe || 0) <= x.n - x.c; }));
  const other = H.sanitize(raw({ [day(-1)]: { 'md-written': { n: 10, c: 2, sn: 0, sc: 0, l0: 1, l: 1, xc: 3 } } }), ids);
  chk('clean: a skill that has no slips keeps none', !('xc' in other.days[day(-1)]['md-written']));
  const kept = H.sanitize(raw({ [day(-1)]: { 'as-sub': { n: 8, c: 2, sn: 0, sc: 0, l0: 1, l: 1, xe: 4, xs: 1 } } }), ids);
  chk('clean: good counts are kept exactly', kept.days[day(-1)]['as-sub'].xe === 4 && kept.days[day(-1)]['as-sub'].xs === 1);
  chk('clean: the counts survive a backup and restore', (() => {
    const p = B.sanitizeProfile({ name: 'Mia', skills: {}, hist: raw({ [day(-1)]: { 'as-sub': { n: 8, c: 2, sn: 0, sc: 0, l0: 1, l: 1, xe: 4, xs: 1 } } }) });
    const back = B.parse(B.stringify(B.make([p], [])));
    const x = back.ok && back.learners[0].hist.days[day(-1)]['as-sub'];
    return x && x.xe === 4 && x.xs === 1 && x.n === 8 && x.c === 2;
  })());
})();

/* ---------- summing over a window ---------- */
(function summing() {
  const h = H.create(TODAY, {}, {});
  h.days[day(-1)] = { 'as-sub': { n: 4, c: 1, sn: 0, sc: 0, l0: 1, l: 1, xe: 2 } };
  h.days[TODAY] = { 'as-sub': { n: 4, c: 1, sn: 0, sc: 0, l0: 1, l: 1, xe: 2, xs: 1 } };
  const ss = H.skillStory(h, 'as-sub', TODAY);
  chk('sums: the skill story adds the counts over the last 21 days', ss.w21.xe === 4 && ss.w21.xs === 1 && ss.w21.xc === 0 && ss.w21.n === 8 && ss.w21.c === 2, JSON.stringify(ss.w21));
  const st = H.story(h, {}, {}, M.topics, TODAY);
  const x = st.stuck.find((s) => s.id === 'as-sub');
  chk('sums: the stuck list carries the counts too', x && x.w21.xe === 4 && x.w21.xs === 1, JSON.stringify(x && x.w21));
  chk('sums: the skill story gives the line for the recent window', ss.slips && ss.slips.kind === 'exchange' && ss.slips.n === 4 && ss.slips.m === 6, JSON.stringify(ss.slips));
  const oldDay = H.create(TODAY, {}, {});
  oldDay.days[day(-20)] = { 'as-sub': { n: 10, c: 4, sn: 0, sc: 0, l0: 1, l: 1, xe: 4 } };
  oldDay.days[day(-21)] = { 'as-add': { n: 10, c: 4, sn: 0, sc: 0, l0: 1, l: 1, xc: 4 } };
  chk('window: 20 days back is inside the 21 days, 21 days back is outside', H.skillStory(oldDay, 'as-sub', TODAY).slips !== null && H.skillStory(oldDay, 'as-add', TODAY).slips === null);
})();

/* ---------- TC-20: when the parent is told ---------- */
(function deciding() {
  const t = (o) => Object.assign({ n: 10, c: 0, xc: 0, xf: 0, xs: 0, xe: 0 }, o);
  const w = (n, c, o) => H.slips(t(Object.assign({ n, c }, o)));
  chk('rule: fewer than 3 of a slip says nothing', w(4, 2, { xc: 2 }) === null);
  chk('rule: 3 but under half of the wrong answers says nothing (3 of 7)', w(10, 3, { xs: 3 }) === null);
  chk('rule: a tie says nothing (3 and 3 of 6)', w(10, 4, { xs: 3, xe: 3 }) === null);
  chk('rule: no wrong answers says nothing', w(10, 10, {}) === null && H.slips(null) === null && H.slips({}) === null);
  chk('rule: exactly half of the wrong answers and at least 3 is shown (3 of 6)', (() => { const r = w(10, 4, { xe: 3 }); return r && r.kind === 'exchange' && r.n === 3 && r.m === 6; })());
  chk('rule: the biggest slip is shown when no other is as large (3 and 2 of 6)', (() => { const r = w(10, 4, { xe: 3, xs: 2 }); return r && r.kind === 'exchange' && r.n === 3 && r.m === 6; })());
  chk('rule: it reports the first tries behind it, for the early-indication tag', (() => { const r = w(9, 3, { xc: 4 }); return r && r.first === 9 && r.kind === 'carry' && r.n === 4 && r.m === 6; })());
  chk('rule: each key names its slip', [['xc', 'carry'], ['xf', 'fact'], ['xs', 'smaller'], ['xe', 'exchange']].every(([k, kind]) => { const r = w(10, 4, { [k]: 4 }); return r && r.kind === kind; }));
  chk('rule: only the two column skills use it, the others use the word-problem why', H.whyFor('as-add', t({ c: 4, xc: 4 })) && H.whyFor('as-add', t({ c: 4, xc: 4 })).kind === 'carry'
    && H.whyFor('md-written', t({ c: 4, xc: 4 })) === null && H.whyFor('as-word', { on: 6, ow: 4, cw: 0 }) && H.whyFor('as-word', { on: 6, ow: 4, cw: 0 }).kind === 'operation');
})();

if (failures) { console.log(failures + ' failed'); process.exit(1); }
console.log('slips tests: all passed');
