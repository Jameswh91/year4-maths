/* Run with:  node tests/pairs.test.js
   Fact and story: a times tables fact and a story with the same numbers, and what her answers say about the operation. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
['core.js', 'visuals.js', 'support.js', 'skills-number.js', 'skills-other.js', 'review.js', 'pairs.js'].forEach((f) => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));
const M = globalThis.Maths, P = M.pairs, R = M.review;
let failures = 0;
const chk = (name, cond, extra) => { if (!cond) { failures++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
const strip = (h) => h.replace(/<[^>]+>/g, '');
const nums = (h) => (strip(h).match(/\d+/g) || []).map(Number);

// every story uses exactly the fact's numbers, and has the right answer for its operation
for (let a = 2; a <= 12; a++) for (let b = 2; b <= 12; b++) {
  if (a === b) continue;
  P.OPS.forEach((op) => {
    const f = P.fact(op, a, b);
    chk(`fact ${op} ${a},${b}: answer`, Number(f.answer) === (op === '×' ? a * b : a) && f.kind === 'number', f);
    P.TEMPLATES[op].forEach((tpl) => {
      const s = P.story(op, a, b, tpl, 'apples');
      const used = nums(s.prompt);
      chk(`story ${op} ${tpl} ${a},${b}: uses the fact's numbers`, op === '×' ? used.includes(a) && used.includes(b) : used.includes(a * b) && used.includes(b), s.prompt);
      chk(`story ${op} ${tpl} ${a},${b}: answer`, Number(s.answer) === (op === '×' ? a * b : a), s);
      chk(`story ${op} ${tpl}: carries the operation step`, s.op === op && s.model && s.opWhy && s.sig.indexOf('pair:' + op) === 0);
      chk(`story ${op} ${tpl}: the bar model draws`, M.visuals.barModel(s.model).includes('<svg'));
    });
  });
}
// the bar model for "bags of 6" never gives the number of bags away by drawing that many boxes
const fit1 = M.visuals.barModel({ type: 'fit', total: 24, each: 6 }), fit2 = M.visuals.barModel({ type: 'fit', total: 60, each: 6 });
chk('fit model: the same picture however many groups there are', (fit1.match(/<rect/g) || []).length === (fit2.match(/<rect/g) || []).length && (fit1.match(/<rect/g) || []).length === 3);

// a round
for (let run = 0; run < 100; run++) {
  const qs = P.round({});
  chk('a round is three pairs, a fact then its story', qs.length === 6 && qs.every((q, i) => q.pair.part === (i % 2 ? 'story' : 'fact') && q.pair.id === 'p' + (Math.floor(i / 2) + 1)));
  chk('pairs share their numbers, ÷ and × both come up, no number twice', qs.filter((q, i) => i % 2 === 0).every((f, i) => f.pair.a === qs[i * 2 + 1].pair.a && f.pair.b === qs[i * 2 + 1].pair.b) && qs.filter((q) => q.pair.part === 'story').map((q) => q.pair.op).join('') === '÷×÷' && new Set(qs.map((q) => q.pair.a * q.pair.b)).size === 3);
  chk('story questions have the operation step, facts do not', qs.every((q) => (q.pair.part === 'story') === !!q.op));
}
chk('the kind that is due comes first', P.round({ first: '×' }).filter((q) => q.pair.part === 'story').map((q) => q.pair.op).join('') === '×÷×');
const got = P.round({ facts: [[6, 7], [8, 9], [4, 12]] });
chk('facts she just got right are used first', got.filter((q) => q.pair.part === 'fact').every((q) => [42, 72, 48].includes(q.pair.a * q.pair.b)), got.map((q) => q.prompt));
chk('rubbish facts are ignored', P.round({ facts: [[1, 5], [13, 2], null, [5, 5]] }).length === 6);
const fr = P.fresh({ id: 'p1', part: 'story', op: '÷', a: 4, b: 6, tpl: 'share', thing: 'apples' });
chk('a fresh story: same kind of story, different numbers', fr.op === '÷' && fr.pair.tpl === 'share' && fr.pair.a * fr.pair.b !== 24 && Number(fr.answer) === fr.pair.a);

// her record
const D0 = '2026-12-01', day = (n) => R.addDays(D0, n);
const e = (op, factOk, opOk, o) => Object.assign({ op, a: 4, b: 6, factOk, opOk, calcOk: opOk, chose: opOk ? op : '×' }, o);
let rec = P.blank();
let r = P.record(rec, e('÷', true, true), D0);
chk('right fact and right operation: nothing to follow up', !r.gap && rec.due === '' && P.dueNow(rec, day(10)) === null);
r = P.record(rec, e('÷', false, false), D0);
chk('a wrong fact is a fact to learn, not an operation problem: no follow-up', !r.gap && rec.due === '');
r = P.record(rec, e('÷', true, false), D0);
chk('fact right, operation wrong: follow-up set 3 days on for that kind of story', r.gap && rec.due === day(3) && rec.dueOp === '÷' && P.dueNow(rec, day(2)) === null && P.dueNow(rec, day(3)).op === '÷');
P.record(rec, e('÷', true, false), D0);
chk('a second gap the same day does not move the date', rec.due === day(3));
r = P.record(rec, e('×', true, true), day(3));
chk('another kind of story on the due day is not the follow-up', !r.follow && rec.due === day(3));
r = P.record(rec, e('÷', true, false), day(3));
chk('a follow-up that goes wrong again: asked again in 3 days', r.follow && !r.fixed && rec.due === day(6) && rec.fixed === 0);
r = P.record(rec, e('÷', true, true), day(6));
chk('a follow-up got right: cleared, and counted as fixed', r.follow && r.fixed && rec.due === '' && rec.dueOp === '' && rec.fixed === 1 && P.fixedIn(rec, day(5), day(7)) === 1 && P.fixedIn(rec, day(0), day(4)) === 0);
for (let i = 0; i < 80; i++) P.record(rec, e('÷', true, true), D0);
chk('history is capped', rec.history.length === P.KEPT);
chk('fix: rubbish is dropped', JSON.stringify(P.fix({ history: 'x', due: 5, dueOp: '+', fixed: 'a' })) === JSON.stringify(P.blank()) && JSON.stringify(P.fix(null)) === JSON.stringify(P.blank()));

// what it says
rec = P.blank();
chk('nothing yet is "early"', P.summary(rec, D0).kind === 'early' && P.line(P.summary(rec, D0)) === '' && P.idea(P.summary(rec, D0)) === null);
P.record(rec, e('÷', true, false), D0); P.record(rec, e('÷', true, false), D0);
chk('two pairs are too few to say anything', P.summary(rec, D0).kind === 'early');
P.record(rec, e('×', true, true), D0);
let s = P.summary(rec, D0);
chk('three pairs with the fact right and 2 operations wrong: a gap, in division, where she chose ×', s.kind === 'gap' && s.n === 3 && s.wrong === 2 && s.op === '÷' && s.chose === '×' && s.byOp['÷'].wrong === 2 && s.byOp['×'].wrong === 0, s);
chk('the sentence names the counts, the kind of story and what she chose', /wrong 2 of 3 times/.test(P.line(s)) && /division story, where she chose ×/.test(P.line(s)), P.line(s));
chk('and gives a division idea to try', P.idea(s).title.includes('Share') && P.idea(s).text.includes('which sum'));
rec = P.blank();
for (let i = 0; i < 5; i++) P.record(rec, e('×', true, i === 0 ? false : true), D0);
s = P.summary(rec, D0);
chk('one in five wrong is not a pattern', s.kind === 'fine' && P.line(s) === '' && P.idea(s) === null, s);
rec = P.blank();
for (let i = 0; i < 6; i++) P.record(rec, e('÷', i < 2 ? false : true, false), D0);
s = P.summary(rec, D0);
chk('only pairs with the fact right count: 2 wrong facts are left out', s.n === 4 && s.wrong === 4 && s.kind === 'gap' && s.pairs === 6, s);
rec = P.blank();
for (let i = 0; i < 4; i++) P.record(rec, e('×', true, false, { chose: '+' }), R.addDays(D0, -30));
chk('old history (over 3 weeks) is not looked at', P.summary(rec, D0).kind === 'early' && P.summary(rec, R.addDays(D0, -30)).kind === 'gap' && P.idea(P.summary(rec, R.addDays(D0, -30))).title.includes('groups'));

if (failures) { console.log(failures + ' pairs test(s) failed ✘'); process.exit(1); }
console.log('pairs tests passed ✔');
