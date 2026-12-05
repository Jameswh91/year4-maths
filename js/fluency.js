/* Quick facts: rote "at bats" for the number facts she should just know (add, subtract, times, divide).
   A round is 10 questions against the clock; she tries to beat her best time. Pure logic (no DOM) so it can be tested in node.

   The facts. Add and subtract have three levels (she picks), times and divide one:
     add 1   a + b with the answer no more than 20 (1 + 1 up to 10 + 10, 1 + 19 ...), then whole tens up to 100 (30 + 70)
     add 2   over a ten (38 + 5) and bonds to 100 (37 + 63)
     add 3   two-digit numbers (48 + 27) and whole hundreds (400 + 600)
     sub     the same, the other way round (15 - 7, 52 - 7, 100 - 37, 83 - 56, 1000 - 300)
     mul     the times tables 2 to 12 (the same facts, and the same record, as the times tables map)
     div     the same tables the other way round (56 / 7)
   A question can also hide a number instead of the answer: 7 + ? = 15, ? x 8 = 56 (the "missing number" style).

   Keys are plain strings: '7+8', '17-9', '7x8' (as the times tables map), '56/7'. The first of an add pair is the smaller one.
   Some facts are patterns, with the tens chosen fresh each time: 'n8+7' is "a number ending in 8, plus 7" (48 + 7, 18 + 7 ...),
   'n2-7' is "a number ending in 2, take 7", 'm8+7' and 'm2-7' are two two-digit numbers with those units (48 + 27, 83 - 56). */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const U = M.util;
  const T = M.mtc;
  const F = (M.fluency = {});

  F.COUNT = 10;
  F.OPS = ['add', 'sub', 'mul', 'div'];   // a round is one of these or 'mix' (a bit of each)
  F.MODES = ['add', 'sub', 'mul', 'div', 'mix'];
  F.LABEL = { add: 'Add', sub: 'Subtract', mul: 'Times', div: 'Divide', mix: 'Mixed' };
  F.SIGN = { add: '+', sub: '−', mul: '×', div: '÷' };
  F.LEVELS = [1, 2, 3];
  F.LEVEL_NAME = { 1: 'Facts to 20', 2: 'Over a ten, bonds to 100', 3: 'Two-digit and hundreds' };
  F.LEVEL_EG = { add: { 1: '7 + 8, 30 + 70', 2: '38 + 5, 37 + 63', 3: '48 + 27, 400 + 600' }, sub: { 1: '15 − 7, 100 − 70', 2: '52 − 7, 100 − 37', 3: '83 − 56, 1000 − 300' } };
  F.STYLES = ['normal', 'missing', 'both'];
  F.STYLE_NAME = { normal: 'Answer at the end', missing: 'Missing number', both: 'Both' };
  F.STYLE_EG = { normal: '7 + 8 = ?', missing: '7 + ? = 15', both: 'A bit of each' };
  F.MAX_MISSES = 2;      // a missed fact comes back at most this many times in one round, so a round always ends
  F.COMEBACK = 3;        // ... after about this many other questions
  F.TIME_KEPT = 40;      // rounds remembered
  F.LEARNING = 0.8;      // share of a round taken from facts she is still learning

  /* How quick counts as "fast" and "good" (ms): adding and subtracting small numbers should be faster than a tables fact. Bigger
     numbers (levels 2 and 3) get longer, and so does a missing number (she has to turn the fact round first). */
  F.SPEED = { add: [2000, 4000], sub: [2000, 4000], mul: [T.FAST_MS, T.GOOD_MS], div: [T.FAST_MS, T.GOOD_MS] };
  const LEVEL_TIME = { 1: 1, 2: 2, 3: 3 }, MISSING_TIME = 1.5;
  const levelOf = (op, o) => ((op === 'add' || op === 'sub') && o && F.LEVELS.indexOf(o.level) !== -1 ? o.level : 1);
  const limits = (op, o) => { const k = LEVEL_TIME[levelOf(op, o)] * (o && o.missing ? MISSING_TIME : 1); return F.SPEED[op].map((x) => Math.round(x * k)); };

  /* ---------- the facts ---------- */
  const cache = {};
  const bucket = (n) => Math.ceil(n / 5); // 1 to 5 -> 1, 6 to 10 -> 2 ... so a new learner meets a spread of small facts first
  const ORDER = [2, 10, 5, 3, 4, 11, 6, 9, 7, 8, 12]; // the order tables are usually met in (as in the times tables go)

  const rnd = (a, b) => U.rnd(a, b);
  function build(op, level) {
    const out = [];
    const put = (key, a, b, answer, hard, make) => { const f = { op, key, a, b, answer, hard }; if (make) f.make = make; out.push(f); };
    if (op === 'add' || op === 'sub') {
      const plus = op === 'add';
      /* a fact given as an addition (a + b = s): the add fact, or the two subtractions that undo it */
      const pair = (a, b, hard) => {
        if (plus) put(a + '+' + b, a, b, a + b, hard);
        else { put(a + b + '-' + a, a + b, a, b, hard); if (a !== b) put(a + b + '-' + b, a + b, b, a, hard); }
      };
      if (level === 1) {
        for (let a = 1; a <= 10; a++) for (let b = a; a + b <= 20; b++) pair(a, b, bucket(b));
        for (let a = 10; a <= 50; a += 10) for (let b = a; a + b <= 100; b += 10) if (a + b > 20) pair(a, b, 5); // whole tens: 30 + 70
      } else if (level === 2) {
        if (plus) { // 38 + 5: the units go over the next ten
          for (let u = 2; u <= 9; u++) for (let b = 2; b <= 9; b++) if (u + b > 10) put('n' + u + '+' + b, u, b, 0, 1, () => { const a = rnd(1, 8) * 10 + u; return { a, b, answer: a + b }; });
        } else {    // 52 - 7: the units are not enough, so cross back over a ten
          for (let u = 0; u <= 8; u++) for (let b = u + 1; b <= 9; b++) put('n' + u + '-' + b, u, b, 0, 1, () => { const a = rnd(2, 9) * 10 + u; return { a, b, answer: a - b }; });
        }
        for (let a = 1; a <= 49; a++) if (a % 10) pair(a, 100 - a, 2); // bonds to 100: 37 + 63
      } else {
        for (let a = 100; a <= 500; a += 100) for (let b = a; a + b <= 1000; b += 100) pair(a, b, 1); // 400 + 600
        for (let ua = 1; ua <= 9; ua++) for (let ub = plus ? ua : 1; ub <= 9; ub++) {
          const over = plus ? ua + ub >= 10 : ua < ub; // a carry, or a borrow
          if (plus) put('m' + ua + '+' + ub, ua, ub, 0, over ? 2 : 1, () => { let a, b; do { a = rnd(1, 8) * 10 + ua; b = rnd(1, 8) * 10 + ub; } while (a + b > 99); return { a, b, answer: a + b }; });
          else put('m' + ua + '-' + ub, ua, ub, 0, over ? 2 : 1, () => {
            const tb = rnd(1, 8), ta = rnd(ua > ub ? tb : tb + 1, 9) /* equal units need more tens too, or the answer would be 0 */, a = ta * 10 + ua, b = tb * 10 + ub;
            return { a, b, answer: a - b };
          });
        }
      }
    } else {
      T.allKeys().forEach((k) => {
        const [a, b] = k.split('x').map(Number), h = Math.max(ORDER.indexOf(a), ORDER.indexOf(b)) + 1;
        if (op === 'mul') put(k, a, b, a * b, h);
        else { put(a * b + '/' + a, a * b, a, b, h); if (a !== b) put(a * b + '/' + b, a * b, b, a, h); }
      });
    }
    return out;
  }
  /* Every fact for an operation (and level, for add and subtract), once each. 7 + 8 and 8 + 7 are the same fact; 15 - 7 and 15 - 8 are two. */
  F.facts = (op, level) => { const l = levelOf(op, { level }), k = op + l; return cache[k] || (cache[k] = build(op, l)); };
  const byKey = {};
  F.fact = (op, key, level) => { const l = levelOf(op, { level }), k = op + l; if (!byKey[k]) { byKey[k] = {}; F.facts(op, l).forEach((f) => { byKey[k][f.key] = f; }); } return byKey[k][key]; };
  F.total = (op, level) => F.facts(op, level).length;

  /* How a question is written and said: 7 + 8 =, 15 − 7 =, 7 × 8 =, 56 ÷ 7 =, and with a number hidden, 7 + ? = 15 */
  F.text = (q) => (q.missing ? (q.missing === 'a' ? '?' : q.a) + ' ' + F.SIGN[q.op] + ' ' + (q.missing === 'b' ? '?' : q.b) + ' = ' + q.result : q.a + ' ' + F.SIGN[q.op] + ' ' + q.b + ' =');
  /* ... and written out in full, for showing the answer: 7 + 8 = 15, 7 + 8 = 15 */
  F.full = (q) => q.a + ' ' + F.SIGN[q.op] + ' ' + q.b + ' = ' + q.result;

  /* ---------- her record ---------- */
  F.blank = () => ({ facts: { add: {}, sub: {}, div: {} }, miss: { add: {}, sub: {}, mul: {}, div: {} }, best: {}, history: [], level: { add: 1, sub: 1 }, style: 'normal' });
  /* Whatever was saved (an older save has less) made whole again */
  F.fix = function (x) {
    const b = F.blank(); x = x && typeof x === 'object' ? x : {};
    const lvl = (v) => (F.LEVELS.indexOf(v) !== -1 ? v : 1);
    return {
      facts: Object.assign(b.facts, x.facts), miss: Object.assign(b.miss, x.miss), best: x.best && typeof x.best === 'object' ? x.best : {},
      history: Array.isArray(x.history) ? x.history : [], level: { add: lvl(x.level && x.level.add), sub: lvl(x.level && x.level.sub) },
      style: F.STYLES.indexOf(x.style) !== -1 ? x.style : 'normal',
    };
  };
  /* her facts for an operation. Times uses the times tables record, so the map and a Quick facts round are one and the same.
     A missing-number question is a different skill from the answer at the end, so it has its own record and never colours the map. */
  F.record = (p, op, missing) => (missing ? p.fluency.miss[op] : op === 'mul' ? p.mtc.facts : p.fluency.facts[op]);

  /* o: { level, missing } */
  F.band = function (op, facts, key, o) {
    const f = facts[key];
    if (!f || !f.c) return 'new';
    const ms = T.avgTime(f), s = limits(op, o);
    return ms == null ? 'slow' : ms <= s[0] ? 'fast' : ms <= s[1] ? 'good' : 'slow';
  };
  F.counts = function (op, facts, o) {
    const c = { new: 0, slow: 0, good: 0, fast: 0 };
    F.facts(op, o && o.level).forEach((f) => { c[F.band(op, facts, f.key, o)]++; });
    return c;
  };

  /* What a learner has chosen: the level for adding and for taking away, and the style of question */
  F.options = (p) => { const f = F.fix(p.fluency); return { levels: f.level, style: f.style }; };
  /* The name her best time is kept under: it must change with the level and the style, or a time at Level 3 would be compared with Level 1 */
  F.modeKey = function (mode, o) {
    const suffix = { normal: '', missing: 'm', both: 'x' }[o.style] || '', l = o.levels || { add: 1, sub: 1 };
    if (mode === 'mix') return 'mix' + (l.add > 1 || l.sub > 1 ? '' + l.add + l.sub : '') + suffix;
    return mode + ((mode === 'add' || mode === 'sub') && l[mode] > 1 ? l[mode] : '') + suffix;
  };
  /* "Add", "Add · Level 2", "Add · Level 2 · Missing number" */
  F.describe = function (mode, o) {
    const l = o.levels || { add: 1, sub: 1 };
    return F.LABEL[mode] + ((mode === 'add' || mode === 'sub') && l[mode] > 1 ? ' · Level ' + l[mode] : '') + (o.style === 'normal' ? '' : ' · ' + F.STYLE_NAME[o.style]);
  };
  /* Quick and accurate twice running at a level: time to try the next one. Only for add and subtract, below Level 3. */
  F.ready = function (history, mode, o) {
    if (mode !== 'add' && mode !== 'sub') return false;
    const level = o.levels[mode], key = F.modeKey(mode, o);
    if (level >= 3) return false;
    const last = history.filter((h) => h.op === key).slice(-2);
    const quick = limits(mode, { level, missing: o.style === 'missing' })[0] * 1.25;
    return last.length === 2 && last.every((h) => h.total > 0 && h.score >= h.total - 1 && h.ms <= quick * h.total);
  };

  /* ---------- a round ---------- */
  function weighted(list, n) { // n distinct picks from [[item, weight]]
    const pool = list.slice(), out = [];
    while (out.length < n && pool.length) {
      let x = Math.random() * pool.reduce((s, p) => s + p[1], 0), i = 0;
      for (; i < pool.length - 1; i++) { x -= pool[i][1]; if (x <= 0) break; }
      out.push(pool.splice(i, 1)[0][0]);
    }
    return out;
  }
  /* n distinct facts for an operation: mostly ones she is still learning (new, slow, or missed lately), some she knows so they stay
     fresh. Facts she has never met come in a little at a time, easiest first, so she is not thrown at 17 - 9 before 7 + 2. */
  F.pick = function (op, facts, n, o) {
    const tricky = new Set(T.tricky(facts));
    const all = F.facts(op, o && o.level), isNew = (f) => !(facts[f.key] && facts[f.key].n);
    const want = Math.round(n * F.LEARNING);
    const learn = [], known = [], later = [], fresh = [];
    all.forEach((f) => {
      const b = F.band(op, facts, f.key, o);
      if (!tricky.has(f.key) && (b === 'fast' || b === 'good')) known.push([f, 1]);
      else if (isNew(f)) fresh.push(f);
      else learn.push([f, (tricky.has(f.key) ? 3 : 1) * (b === 'slow' ? 2 : 1)]);
    });
    // facts she has never met come in easiest first: as many steps up as it takes to have enough to learn
    let reach = fresh.length ? Math.min(...fresh.map((f) => f.hard)) : 0;
    const maxHard = fresh.length ? Math.max(...fresh.map((f) => f.hard)) : 0;
    while (reach < maxHard && learn.length + fresh.filter((f) => f.hard <= reach).length < want) reach++;
    fresh.forEach((f) => { (f.hard <= reach ? learn : later).push([f, 2]); });
    const nLearn = Math.min(learn.length, Math.round(n * F.LEARNING));
    const picked = weighted(learn, nLearn).concat(weighted(known, n - nLearn));
    // too few of one kind (a new learner knows nothing yet; a star knows everything): fill from whatever is left
    [learn, known, later].forEach((pool) => {
      if (picked.length >= n) return;
      weighted(pool.filter((p) => picked.indexOf(p[0]) === -1), n - picked.length).forEach((f) => picked.push(f));
    });
    return picked;
  };

  /* A question from a fact: add and times are asked either way round (3 + 8 or 8 + 3). With the missing-number style a number is
     hidden instead of the answer (7 + ? = 15): answer is always the number she types, result is the fact's own answer. */
  const ask = (f, style) => {
    const inst = f.make ? f.make() : { a: f.a, b: f.b, answer: f.answer };
    let a = inst.a, b = inst.b;
    if ((f.op === 'add' || f.op === 'mul') && U.chance(0.5)) { const t = a; a = b; b = t; }
    const hide = style === 'missing' || (style === 'both' && U.chance(0.5)) ? (U.chance(0.5) ? 'a' : 'b') : null;
    return { op: f.op, key: f.key, a, b, result: inst.answer, answer: hide === 'a' ? a : hide === 'b' ? b : inst.answer, missing: hide, misses: 0 };
  };

  /* The questions for a round. mode is an operation or 'mix'. getFacts(op, missing) gives her record for that operation (the
     missing-number one when missing is true). o: { levels: { add, sub }, style }. No fact twice in a round. */
  F.round = function (mode, getFacts, count, o) {
    count = count || F.COUNT;
    o = o || { levels: { add: 1, sub: 1 }, style: 'normal' };
    const levels = o.levels || { add: 1, sub: 1 }, style = F.STYLES.indexOf(o.style) !== -1 ? o.style : 'normal';
    const one = (op, n) => F.pick(op, getFacts(op, style === 'missing'), n, { level: levels[op], missing: style === 'missing' });
    let facts;
    if (mode === 'mix') {
      const share = F.OPS.map((op, i) => Math.floor(count / 4) + (i < count % 4 ? 1 : 0));
      facts = [];
      F.OPS.forEach((op, i) => one(op, share[i]).forEach((f) => facts.push(f)));
    } else facts = one(mode, count);
    return U.shuffle(facts.map((f) => ask(f, style)));
  };

  /* A fact she got wrong comes back a few questions later (not at once: that would be copying the answer she has just seen).
     `rest` is the questions still to come; returns the new list. A fact comes back at most F.MAX_MISSES times. */
  F.requeue = function (rest, q) {
    if (q.misses >= F.MAX_MISSES) return rest;
    const again = Object.assign({}, q, { misses: q.misses + 1, again: true });
    const out = rest.slice();
    out.splice(Math.min(out.length, F.COMEBACK - 1), 0, again);
    return out;
  };

  /* ---------- a finished round ---------- */
  /* results: [{ q, ok, ms }] in the order answered. A round ends when every question has been answered right, so its time
     already includes the cost of any misses (the facts that came back). score is the questions right at the first try. */
  F.summary = function (results, total) {
    const time = results.reduce((s, r) => s + (Number.isFinite(r.ms) ? r.ms : 0), 0);
    const firstTry = results.filter((r) => r.ok && !r.q.again && !r.q.misses).length;
    const missed = [], seen = new Set(); // the facts she got wrong, once each, as the questions she was asked
    results.forEach((r) => { const id = r.q.op + ':' + r.q.key; if (!r.ok && !seen.has(id)) { seen.add(id); missed.push(r.q); } });
    return { ms: Math.round(time / 100) * 100, score: Math.min(total, firstTry), total, missed };
  };
  /* Her best time for a mode, kept to a tenth of a second. Returns { best, isBest, first, was } */
  F.newBest = function (prev, ms) {
    const was = Number.isFinite(prev) && prev > 0 ? prev : null;
    return { was, first: was == null, isBest: was != null && ms < was, best: was == null || ms < was ? ms : was };
  };

  /* "12.4 s" under a minute, "1:05" after */
  F.fmt = function (ms) {
    if (!Number.isFinite(ms)) return '';
    if (ms < 60000) return (ms / 1000).toFixed(1) + ' s';
    const s = Math.round(ms / 1000);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };
  /* said aloud: "12.4 seconds", "1 minute 5 seconds" */
  F.say = function (ms) {
    if (!Number.isFinite(ms)) return '';
    if (ms < 60000) return (ms / 1000).toFixed(1) + ' seconds';
    const s = Math.round(ms / 1000), m = Math.floor(s / 60), r = s % 60;
    return m + (m === 1 ? ' minute' : ' minutes') + (r ? ' ' + r + (r === 1 ? ' second' : ' seconds') : '');
  };
})(typeof window !== 'undefined' ? window : globalThis);
