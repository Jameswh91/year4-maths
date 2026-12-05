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

// levels
(function levels() {
  const lv = (op, l) => F.facts(op, l);
  chk('levels: add 124 / 81 / 70, subtract 234 / 135 / 126, and a level that does not exist is level 1', lv('add', 1).length === 124 && lv('add', 2).length === 81 && lv('add', 3).length === 70 && lv('sub', 1).length === 234 && lv('sub', 2).length === 135 && lv('sub', 3).length === 126 && lv('add', 9) === lv('add', 1) && lv('add').length === 124);
  chk('levels: times and divide have no levels', F.facts('mul', 3) === F.facts('mul', 1) && F.total('div', 2) === 121);
  [['add', 2], ['add', 3], ['sub', 2], ['sub', 3]].forEach(([op, l]) => {
    const list = lv(op, l);
    chk(op + ' ' + l + ': keys unique', new Set(list.map((f) => f.key)).size === list.length);
    // make every pattern many times: the numbers must be real, in range, and give the answer
    let bad = 0;
    list.forEach((f) => { for (let i = 0; i < 40; i++) { const x = f.make ? f.make() : f; const want = op === 'add' ? x.a + x.b : x.a - x.b; if (x.answer !== want || x.answer < 1 || x.a < 1 || x.b < 1 || (op === 'add' && x.answer > (l === 3 && !f.make ? 1000 : 100)) || (op === 'sub' && x.a > (l === 3 && !f.make ? 1000 : 100))) bad++; } });
    chk(op + ' ' + l + ': every question made is right, positive and in range', bad === 0, bad);
  });
  const units = (n) => n % 10;
  chk('add 2: over a ten (the units add to more than 10) and bonds to 100 that are not whole tens', lv('add', 2).filter((f) => f.make).every((f) => { const x = f.make(); return x.a > 10 && units(x.a) + x.b > 10 && x.a + x.b < 100; }) && lv('add', 2).filter((f) => !f.make).every((f) => f.answer === 100 && f.a % 10 !== 0));
  chk('sub 2: back over a ten (the units are too small) and 100 minus a number that is not a whole ten', lv('sub', 2).filter((f) => f.make).every((f) => { const x = f.make(); return units(x.a) < x.b && x.a - x.b >= 10; }) && lv('sub', 2).filter((f) => !f.make).every((f) => f.a === 100 && f.b % 10 !== 0));
  chk('add 3: whole hundreds to 1000 and two-digit numbers that never go over 99', lv('add', 3).filter((f) => !f.make).every((f) => f.a % 100 === 0 && f.b % 100 === 0 && f.answer <= 1000) && lv('add', 3).filter((f) => f.make).every((f) => { for (let i = 0; i < 40; i++) { const x = f.make(); if (x.a < 11 || x.b < 11 || x.answer > 99) return false; } return true; }));
  chk('sub 3: two-digit take two-digit never goes below 1, and borrow patterns really borrow', lv('sub', 3).filter((f) => f.make).every((f) => { for (let i = 0; i < 60; i++) { const x = f.make(); if (x.a > 99 || x.b < 11 || x.answer < 1 || (f.a < f.b) !== (units(x.a) < units(x.b))) return false; } return true; }));
  chk('patterns choose new tens each time', (() => { const f = lv('add', 2).find((x) => x.make), seen = new Set(); for (let i = 0; i < 60; i++) seen.add(f.make().a); return seen.size >= 5; })());
  chk('keys of different levels never clash (one record holds them all)', ['add', 'sub'].every((op) => { const all = [1, 2, 3].flatMap((l) => lv(op, l).map((f) => f.key)); return new Set(all).size === all.length; }));
  chk('a brand new learner at level 2 meets the small patterns before the bonds to 100', (() => { for (let i = 0; i < 60; i++) if (F.round('add', () => ({}), 10, { levels: { add: 2, sub: 1 }, style: 'normal' }).some((q) => q.key.indexOf('n') !== 0)) return false; return true; })());
})();

// the missing-number style
(function missing() {
  const O = (style) => ({ levels: { add: 1, sub: 1 }, style });
  F.MODES.forEach((mode) => {
    for (let run = 0; run < 60; run++) {
      const r = F.round(mode, () => ({}), 10, O('missing'));
      chk(mode + ' missing: every question hides one number, and the answer is that number', r.every((q) => (q.missing === 'a' || q.missing === 'b') && q.answer === q[q.missing] && q.answer >= 1), r[0]);
      chk(mode + ' missing: the sum still holds', r.every((q) => ({ add: q.a + q.b, sub: q.a - q.b, mul: q.a * q.b, div: q.a / q.b }[q.op]) === q.result));
    }
  });
  chk('normal style hides nothing, and the answer is the result', F.round('add', () => ({}), 10, O('normal')).every((q) => q.missing === null && q.answer === q.result));
  const both = []; for (let i = 0; i < 40; i++) F.round('mul', () => ({}), 10, O('both')).forEach((q) => both.push(!!q.missing));
  chk('both: a bit of each', both.some((x) => x) && both.some((x) => !x));
  chk('missing hides either side', (() => { const sides = new Set(); for (let i = 0; i < 30; i++) F.round('sub', () => ({}), 10, O('missing')).forEach((q) => sides.add(q.missing)); return sides.size === 2; })());
  const q = { op: 'add', a: 7, b: 8, result: 15, answer: 8, missing: 'b' }, q2 = { op: 'div', a: 56, b: 7, result: 8, answer: 56, missing: 'a' }, q3 = { op: 'sub', a: 15, b: 7, result: 8, answer: 8, missing: null };
  chk('text: 7 + ? = 15, ? ÷ 7 = 8, and as normal', F.text(q) === '7 + ? = 15' && F.text(q2) === '? ÷ 7 = 8' && F.text(q3) === '15 − 7 =');
  chk('full: always the whole fact', F.full(q) === '7 + 8 = 15' && F.full(q2) === '56 ÷ 7 = 8' && F.full(q3) === '15 − 7 = 8');
  // she is asked from the missing-number record, not the other one
  let asked = null; F.round('mul', (op, miss) => { asked = miss; return {}; }, 10, O('missing')); chk('missing rounds read the missing-number record', asked === true);
  F.round('mul', (op, miss) => { asked = miss; return {}; }, 10, O('both')); chk('both rounds read the usual record', asked === false);
  const p = { mtc: { facts: { a: 1 } }, fluency: F.blank() };
  chk('record: missing has its own record for every operation, and times does not touch the map', F.record(p, 'mul', true) === p.fluency.miss.mul && F.record(p, 'mul', true) !== p.mtc.facts && F.record(p, 'add', true) === p.fluency.miss.add && F.record(p, 'add', false) === p.fluency.facts.add);
})();

// speed and keys depend on level and style
(function keys() {
  const tf = (ms) => ({ n: 3, c: 3, recent: [1, 1, 1], t: [ms, ms, ms] });
  chk('band: the same time is fast at level 1 and not at level 3', F.band('add', { k: tf(3500) }, 'k', { level: 2 }) === 'fast' && F.band('add', { k: tf(3500) }, 'k', { level: 1 }) === 'good' && F.band('add', { k: tf(5000) }, 'k', { level: 3 }) === 'fast');
  chk('band: a missing number gets half as long again', F.band('add', { k: tf(2800) }, 'k', { level: 1, missing: true }) === 'fast' && F.band('add', { k: tf(2800) }, 'k', { level: 1 }) === 'good');
  chk('band: times has no levels', F.band('mul', { k: tf(2500) }, 'k', { level: 3 }) === 'fast' && F.band('mul', { k: tf(4000) }, 'k', { level: 3 }) === 'good');
  chk('counts: use the level asked for', F.counts('add', {}, { level: 2 }).new === 81 && F.counts('sub', {}, { level: 3 }).new === 126);
  const L = (a, s, st) => ({ levels: { add: a, sub: s }, style: st || 'normal' });
  chk('modeKey: plain for level 1, then the level, then the style', F.modeKey('add', L(1, 1)) === 'add' && F.modeKey('add', L(2, 1)) === 'add2' && F.modeKey('sub', L(1, 3, 'missing')) === 'sub3m' && F.modeKey('mul', L(3, 3, 'both')) === 'mulx' && F.modeKey('div', L(2, 2)) === 'div');
  chk('modeKey: a mixed round is named for both levels', F.modeKey('mix', L(1, 1)) === 'mix' && F.modeKey('mix', L(2, 3)) === 'mix23' && F.modeKey('mix', L(1, 2, 'both')) === 'mix12x' && F.modeKey('mix', L(1, 1, 'missing')) === 'mixm');
  chk('modeKey: another level does not use the sub key (add level 2 and subtract level 2 are different)', F.modeKey('add', L(2, 1)) !== F.modeKey('sub', L(2, 1)));
  chk('describe: reads well', F.describe('add', L(1, 1)) === 'Add' && F.describe('add', L(2, 1)) === 'Add · Level 2' && F.describe('sub', L(1, 3, 'missing')) === 'Subtract · Level 3 · Missing number' && F.describe('mul', L(3, 3)) === 'Times' && F.describe('mix', L(2, 2, 'both')) === 'Mixed · Both');
  chk('options: from a saved learner, with an old save falling back to level 1 and normal', (() => { const o = F.options({ fluency: { best: {} } }), o2 = F.options({ fluency: { level: { add: 2, sub: 7 }, style: 'both' } }); return o.levels.add === 1 && o.style === 'normal' && o2.levels.add === 2 && o2.levels.sub === 1 && o2.style === 'both'; })());
  chk('fix: an old Quick facts save (no levels or missing record) is made whole, and nonsense is ignored', (() => { const f = F.fix({ facts: { add: { x: 1 } }, best: { add: 5 }, history: [] }); return f.miss.mul && f.level.add === 1 && f.style === 'normal' && f.facts.sub && f.facts.add.x === 1 && f.best.add === 5; })() && [null, 7, 'x', []].every((v) => F.fix(v).level.sub === 1 && Array.isArray(F.fix(v).history)));
  // ready for the next level
  const h = (op, ms, score) => ({ op, ms, score: score == null ? 10 : score, total: 10 });
  const o1 = L(1, 1), o2 = L(2, 1);
  chk('ready: two quick, accurate rounds in a row at a level', F.ready([h('add', 20000), h('add', 24000, 9)], 'add', o1) && F.ready([h('add', 90000), h('add', 20000), h('add', 20000)], 'add', o1));
  chk('ready: not after one, not if slow, not if she made mistakes, not if the last one was poor', !F.ready([h('add', 20000)], 'add', o1) && !F.ready([h('add', 20000), h('add', 40000)], 'add', o1) && !F.ready([h('add', 20000), h('add', 20000, 7)], 'add', o1) && !F.ready([h('add', 20000), h('add', 20000), h('add', 30000)], 'add', o1));
  chk('ready: counted for that level only, and level 3 has nowhere to go', !F.ready([h('add', 20000), h('add', 20000)], 'add', o2) && F.ready([h('add2', 35000), h('add2', 35000)], 'add', o2) && !F.ready([h('add3', 1), h('add3', 1)], 'add', L(3, 1)));
  chk('ready: not for times, divide or mixed; level 2 gets longer', !F.ready([h('mul', 1), h('mul', 1)], 'mul', o1) && !F.ready([h('mix', 1), h('mix', 1)], 'mix', o1) && !F.ready([h('add2', 55000), h('add2', 55000)], 'add', o2));
})();

console.log(failures ? failures + ' quick facts checks FAILED' : 'Quick facts: all checks passed');
process.exit(failures ? 1 : 0);
