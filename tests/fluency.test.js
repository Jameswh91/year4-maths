/* Run with:  node tests/fluency.test.js
   Quick facts: the fact lists, how a round is picked, how a missed fact comes back, the time and the best time. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
['core.js', 'mtc.js', 'fluency.js'].forEach((f) => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));
const M = globalThis.Maths, F = M.fluency, T = M.mtc;
let failures = 0;
const chk = (name, cond, extra) => { if (!cond) { failures++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
const fresh = () => ({ add: {}, sub: {}, mul: {}, div: {} });

// the facts: every one is right, none repeated, each in the range a Year 4 child is asked
F.OPS.forEach((op) => {
  const list = F.facts(op);
  chk(op + ': keys are unique', new Set(list.map((f) => f.key)).size === list.length, list.length);
  chk(op + ': every answer is right for its sum', list.every((f) => f.answer === { add: f.a + f.b, sub: f.a - f.b, mul: f.a * f.b, div: f.a / f.b }[op]));
  chk(op + ': every answer is a whole number of at least 1', list.every((f) => Number.isInteger(f.answer) && f.answer >= 1));
  chk(op + ': hardness is 1 or more', list.every((f) => f.hard >= 1));
  chk(op + ': a key tells you the fact', list.every((f) => f.key === { add: f.a + '+' + f.b, sub: f.a + '-' + f.b, mul: Math.min(f.a, f.b) + 'x' + Math.max(f.a, f.b), div: f.a + '/' + f.b }[op]));
  chk(op + ': F.fact finds a fact by key', list.every((f) => F.fact(op, f.key) === f));
  chk(op + ': total matches', F.total(op) === list.length);
});
chk('add: answers stay within 20, then whole tens up to 100', F.facts('add').every((f) => f.answer <= 20 || (f.a % 10 === 0 && f.b % 10 === 0 && f.answer <= 100)));
chk('add: 1 + 1 and 7 + 8 and 10 + 10 and 30 + 70 are facts, 8 + 7 is the same as 7 + 8', ['1+1', '7+8', '10+10', '30+70'].every((k) => F.fact('add', k)) && !F.fact('add', '8+7'));
chk('add: 9 + 12 is not (the answer is over 20 and 12 is not a whole ten)', !F.fact('add', '9+12'));
chk('sub: 9 - 7 and 17 - 9 and 100 - 70 are facts; nothing goes below 1', ['9-7', '17-9', '100-70'].every((k) => F.fact('sub', k)) && F.facts('sub').every((f) => f.b < f.a));
chk('sub: exactly two facts for each add fact, except doubles that give one', F.total('sub') === F.facts('add').reduce((s, f) => s + (f.a === f.b ? 1 : 2), 0));
chk('mul: the 66 facts of the times tables map, under the map\'s own keys', F.total('mul') === 66 && F.facts('mul').every((f) => T.allKeys().includes(f.key)));
chk('div: two facts for each times fact, one for each square', F.total('div') === 11 + 2 * 55, F.total('div'));
chk('div: 56 / 7 and 56 / 8 and 144 / 12 are facts', ['56/7', '56/8', '144/12'].every((k) => F.fact('div', k)));
chk('text reads the way a child reads it', F.text({ op: 'sub', a: 15, b: 7 }) === '15 − 7 =' && F.text({ op: 'div', a: 56, b: 7 }) === '56 ÷ 7 =' && F.text({ op: 'mul', a: 7, b: 8 }) === '7 × 8 =');

// bands: the add speed is stricter than the times speed
const tf = (ms) => ({ n: 3, c: 3, recent: [1, 1, 1], t: [ms, ms, ms] });
chk('band: no right answer is new', F.band('add', {}, '1+1') === 'new' && F.band('add', { '1+1': { n: 2, c: 0, recent: [0, 0] } }, '1+1') === 'new');
chk('band: 1.5 s is fast for adding, 2.5 s is not', F.band('add', { 'k': tf(1500) }, 'k') === 'fast' && F.band('add', { 'k': tf(2500) }, 'k') === 'good');
chk('band: 2.5 s is fast for times, 5 s good, 7 s slow', F.band('mul', { k: tf(2500) }, 'k') === 'fast' && F.band('mul', { k: tf(5000) }, 'k') === 'good' && F.band('mul', { k: tf(7000) }, 'k') === 'slow');
chk('band: right answers with no times are slow, not fast', F.band('add', { k: { n: 2, c: 2, recent: [1, 1] } }, 'k') === 'slow');
const cn = F.counts('add', { '1+1': tf(1000) });
chk('counts: add up to the number of facts', cn.fast === 1 && cn.new === F.total('add') - 1 && cn.fast + cn.good + cn.slow + cn.new === F.total('add'), cn);

// a round
F.MODES.forEach((mode) => {
  for (let run = 0; run < 100; run++) {
    const r = F.round(mode, () => ({}), F.COUNT);
    chk(mode + ': ten questions', r.length === 10, r.length);
    chk(mode + ': none twice', new Set(r.map((q) => q.op + q.key)).size === 10);
    chk(mode + ': each answer is right', r.every((q) => q.answer === { add: q.a + q.b, sub: q.a - q.b, mul: q.a * q.b, div: q.a / q.b }[q.op]));
    chk(mode + ': operation is one that was asked for', r.every((q) => (mode === 'mix' ? F.OPS.includes(q.op) : q.op === mode)));
    chk(mode + ': starts with no misses', r.every((q) => q.misses === 0 && !q.again));
  }
});
const mixed = F.round('mix', () => ({}), 10), ops = {};
mixed.forEach((q) => { ops[q.op] = (ops[q.op] || 0) + 1; });
chk('mix: a bit of each (3, 3, 2, 2)', F.OPS.every((o) => ops[o] >= 2 && ops[o] <= 3), ops);
// add and times are asked both ways round
const sides = new Set();
for (let i = 0; i < 80; i++) F.round('add', () => ({}), 10).forEach((q) => { if (q.a !== q.b) sides.add(q.a < q.b ? 'small first' : 'big first'); });
chk('add: asked both ways round (3 + 8 and 8 + 3)', sides.size === 2);
chk('sub and div are never turned round', (() => { for (let i = 0; i < 40; i++) if (F.round('sub', () => ({}), 10).some((q) => q.a <= q.b) || F.round('div', () => ({}), 10).some((q) => q.a < q.b)) return false; return true; })());

// a new learner meets the small facts first, not 19 - 3 or 12 x 12
let hardSeen = 0;
for (let i = 0; i < 100; i++) F.round('add', () => ({}), 10).forEach((q) => { if (q.a + q.b > 20) hardSeen++; });
chk('add: a brand new learner gets nothing over 20 and no tens yet', hardSeen === 0, hardSeen);
chk('mul: a brand new learner starts with the early tables (2, 10, 5, 3), not 12 x 12', (() => { for (let i = 0; i < 100; i++) if (F.round('mul', () => ({}), 10).some((q) => ![2, 10, 5, 3].some((t) => q.a === t || q.b === t))) return false; return true; })());
chk('every mode can still make a full round if the early facts run out', (() => {
  // she knows every early fact well: the round still has 10
  const known = {};
  F.facts('add').filter((f) => f.hard <= 2).forEach((f) => { known[f.key] = tf(1000); });
  return F.round('add', () => known, 10).length === 10;
})());

// she has met everything and knows it: still a full round, from known facts
const allKnown = {};
['add', 'sub', 'mul', 'div'].forEach((op) => { allKnown[op] = {}; F.facts(op).forEach((f) => { allKnown[op][f.key] = tf(900); }); });
F.MODES.forEach((m) => chk(m + ': a learner who knows everything still gets ten', F.round(m, (op) => allKnown[op], 10).length === 10));

// the facts she is learning come up more than the ones she knows
(function weighting() {
  const facts = {};
  F.facts('mul').forEach((f) => { facts[f.key] = tf(1000); });          // knows them all ...
  facts['7x8'] = { n: 6, c: 2, recent: [0, 0, 1, 0, 0, 1] };           // ... but 7 x 8 and 6 x 9
  facts['6x9'] = { n: 6, c: 2, recent: [0, 0, 1, 0, 0, 1] };
  let hit = 0;
  for (let i = 0; i < 200; i++) if (F.round('mul', () => facts, 10).some((q) => q.key === '7x8')) hit++;
  chk('a missed fact is in most rounds (not a one in six chance)', hit > 150, hit);
})();

// a missed fact comes back, a few questions later, and then it stops
(function requeue() {
  const q = { op: 'add', key: '3+4', a: 3, b: 4, answer: 7, misses: 0 };
  const rest = [1, 2, 3, 4, 5].map((n) => ({ op: 'add', key: n + '+9', a: n, b: 9, answer: n + 9, misses: 0 }));
  const once = F.requeue(rest, q);
  chk('requeue: comes back after a couple of others, not at once', once.length === 6 && once[2].key === '3+4' && once[0].key !== '3+4' && once[1].key !== '3+4');
  chk('requeue: the copy is marked as a second go, and the list she had is untouched', once[2].again === true && once[2].misses === 1 && rest.length === 5);
  const twice = F.requeue(once.slice(0, 2), once[2]);
  chk('requeue: with only two left it goes at the end', twice.length === 3 && twice[2].key === '3+4' && twice[2].misses === 2);
  chk('requeue: on an empty list it still comes back', F.requeue([], q).length === 1);
  chk('requeue: at most twice, so the round always ends', F.requeue([], { ...q, misses: 2 }).length === 0);
})();

// a whole round played badly always ends
(function ends() {
  for (let run = 0; run < 50; run++) {
    let rest = F.round('mix', () => ({}), 10), asked = 0;
    while (rest.length && asked < 500) { const q = rest.shift(); asked++; rest = F.requeue(rest, q); } // every answer wrong
    chk('a round of nothing but wrong answers still ends', rest.length === 0 && asked <= 30, asked);
  }
})();

// the summary
(function summary() {
  const q = (key, extra) => Object.assign({ op: 'add', key, misses: 0 }, extra);
  const s1 = F.summary([{ q: q('1+2'), ok: true, ms: 1234 }, { q: q('3+4'), ok: true, ms: 2000 }], 2);
  chk('summary: time is the sum, to a tenth of a second', s1.ms === 3200, s1);
  chk('summary: all right first time', s1.score === 2 && s1.total === 2 && s1.missed.length === 0);
  const s2 = F.summary([
    { q: q('1+2'), ok: false, ms: 3000 }, { q: q('3+4'), ok: true, ms: 2000 },
    { q: q('1+2', { misses: 1, again: true }), ok: true, ms: 1000 },
  ], 2);
  chk('summary: a miss that came back right is not "first time", and is named', s2.score === 1 && s2.missed.map((m) => m.key).join() === '1+2' && s2.ms === 6000, s2);
  chk('summary: a fact missed twice is named once', F.summary([{ q: q('1+2'), ok: false, ms: 1 }, { q: q('1+2', { misses: 1, again: true }), ok: false, ms: 1 }], 1).missed.length === 1);
  chk('summary: score can never be more than the total', F.summary([{ q: q('a'), ok: true, ms: 1 }, { q: q('b'), ok: true, ms: 1 }], 1).score === 1);
  chk('summary: no results is a zero time, not a crash', F.summary([], 10).ms === 0);
})();

// best times
chk('best: the first time is the time to beat, not a "new best"', (() => { const b = F.newBest(undefined, 40000); return b.first && !b.isBest && b.best === 40000; })());
chk('best: quicker is a new best', (() => { const b = F.newBest(40000, 38000); return b.isBest && b.best === 38000 && b.was === 40000; })());
chk('best: slower keeps the old one, and so does a tie', (() => { const a = F.newBest(40000, 45000), b = F.newBest(40000, 40000); return !a.isBest && a.best === 40000 && !b.isBest && b.best === 40000; })());
chk('best: nonsense saved time is treated as none', [null, 0, -5, 'x', NaN].every((v) => F.newBest(v, 30000).first));

// how a time reads
chk('fmt: under a minute to a tenth, then minutes and seconds', F.fmt(12400) === '12.4 s' && F.fmt(59900) === '59.9 s' && F.fmt(65000) === '1:05' && F.fmt(600000) === '10:00');
chk('say: spoken out', F.say(12400) === '12.4 seconds' && F.say(65000) === '1 minute 5 seconds' && F.say(120000) === '2 minutes');
chk('fmt: nothing for nonsense', F.fmt(NaN) === '' && F.say(undefined) === '');

// her record
(function record() {
  const p = { mtc: { facts: { '7x8': 1 } }, fluency: F.blank() };
  chk('record: times is the times tables record', F.record(p, 'mul') === p.mtc.facts);
  chk('record: the others are kept apart', F.record(p, 'add') === p.fluency.facts.add && F.record(p, 'sub') !== F.record(p, 'div'));
  chk('blank: nothing yet', Object.keys(F.blank().best).length === 0 && F.blank().history.length === 0);
})();

console.log(failures ? failures + ' quick facts checks FAILED' : 'Quick facts: all checks passed');
process.exit(failures ? 1 : 0);
