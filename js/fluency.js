/* Quick facts: rote "at bats" for the number facts she should just know (add, subtract, times, divide).
   A round is 10 questions against the clock; she tries to beat her best time. Pure logic (no DOM) so it can be tested in node.

   The facts:
     add   a + b with the answer no more than 20 (1 + 1 up to 10 + 10, 1 + 19 ...), then whole tens up to 100 (30 + 70)
     sub   the same facts the other way round (17 - 9, 100 - 70)
     mul   the times tables 2 to 12 (the same facts, and the same record, as the times tables map)
     div   the same tables the other way round (56 / 7)
   Keys are plain strings: '7+8', '17-9', '7x8' (as the times tables map), '56/7'. The first of an add pair is the smaller one. */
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
  F.MAX_MISSES = 2;      // a missed fact comes back at most this many times in one round, so a round always ends
  F.COMEBACK = 3;        // ... after about this many other questions
  F.TIME_KEPT = 40;      // rounds remembered
  F.LEARNING = 0.8;      // share of a round taken from facts she is still learning

  /* How quick counts as "fast" and "good" (ms): adding and subtracting small numbers should be faster than a tables fact */
  F.SPEED = { add: [2000, 4000], sub: [2000, 4000], mul: [T.FAST_MS, T.GOOD_MS], div: [T.FAST_MS, T.GOOD_MS] };

  /* ---------- the facts ---------- */
  const cache = {};
  const bucket = (n) => Math.ceil(n / 5); // 1 to 5 -> 1, 6 to 10 -> 2 ... so a new learner meets a spread of small facts first
  const ORDER = [2, 10, 5, 3, 4, 11, 6, 9, 7, 8, 12]; // the order tables are usually met in (as in the times tables go)

  function build(op) {
    const out = [];
    const add = (key, a, b, answer, hard) => out.push({ op, key, a, b, answer, hard });
    if (op === 'add' || op === 'sub') {
      const pairs = [];
      for (let a = 1; a <= 10; a++) for (let b = a; a + b <= 20; b++) pairs.push([a, b, bucket(b)]);
      for (let a = 10; a <= 50; a += 10) for (let b = a; a + b <= 100; b += 10) if (a + b > 20) pairs.push([a, b, 5]); // whole tens: 30 + 70
      pairs.forEach(([a, b, h]) => {
        if (op === 'add') add(a + '+' + b, a, b, a + b, h);
        else { add(a + b + '-' + a, a + b, a, b, h); if (a !== b) add(a + b + '-' + b, a + b, b, a, h); }
      });
    } else {
      T.allKeys().forEach((k) => {
        const [a, b] = k.split('x').map(Number), h = Math.max(ORDER.indexOf(a), ORDER.indexOf(b)) + 1;
        if (op === 'mul') add(k, a, b, a * b, h);
        else { add(a * b + '/' + a, a * b, a, b, h); if (a !== b) add(a * b + '/' + b, a * b, b, a, h); }
      });
    }
    return out;
  }
  /* Every fact for an operation, once each. 7 + 8 and 8 + 7 are the same fact; 15 - 7 and 15 - 8 are two. */
  F.facts = (op) => cache[op] || (cache[op] = build(op));
  const byKey = {};
  F.fact = (op, key) => { if (!byKey[op]) { byKey[op] = {}; F.facts(op).forEach((f) => { byKey[op][f.key] = f; }); } return byKey[op][key]; };
  F.total = (op) => F.facts(op).length;

  /* How a question is written and said: 7 + 8 =, 15 − 7 =, 7 × 8 =, 56 ÷ 7 = */
  F.text = (q) => q.a + ' ' + F.SIGN[q.op] + ' ' + q.b + ' =';

  /* ---------- her record ---------- */
  F.blank = () => ({ facts: { add: {}, sub: {}, div: {} }, best: {}, history: [] });
  /* her facts for an operation. Times uses the times tables record, so the map and a Quick facts round are one and the same. */
  F.record = (p, op) => (op === 'mul' ? p.mtc.facts : p.fluency.facts[op]);

  F.band = function (op, facts, key) {
    const f = facts[key];
    if (!f || !f.c) return 'new';
    const ms = T.avgTime(f), s = F.SPEED[op];
    return ms == null ? 'slow' : ms <= s[0] ? 'fast' : ms <= s[1] ? 'good' : 'slow';
  };
  F.counts = function (op, facts) {
    const c = { new: 0, slow: 0, good: 0, fast: 0 };
    F.facts(op).forEach((f) => { c[F.band(op, facts, f.key)]++; });
    return c;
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
  F.pick = function (op, facts, n) {
    const tricky = new Set(T.tricky(facts));
    const all = F.facts(op), isNew = (f) => !(facts[f.key] && facts[f.key].n);
    const want = Math.round(n * F.LEARNING);
    const learn = [], known = [], later = [], fresh = [];
    all.forEach((f) => {
      const b = F.band(op, facts, f.key);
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

  /* A question from a fact: add and times are asked either way round (3 + 8 or 8 + 3) */
  const ask = (f) => {
    const flip = (f.op === 'add' || f.op === 'mul') && U.chance(0.5);
    return { op: f.op, key: f.key, a: flip ? f.b : f.a, b: flip ? f.a : f.b, answer: f.answer, misses: 0 };
  };

  /* The questions for a round. mode is an operation or 'mix'. getFacts(op) gives her record for that operation.
     No fact twice in a round. */
  F.round = function (mode, getFacts, count) {
    count = count || F.COUNT;
    let facts;
    if (mode === 'mix') {
      const share = F.OPS.map((op, i) => Math.floor(count / 4) + (i < count % 4 ? 1 : 0));
      facts = [];
      F.OPS.forEach((op, i) => F.pick(op, getFacts(op), share[i]).forEach((f) => facts.push(f)));
    } else facts = F.pick(mode, getFacts(mode), count);
    return U.shuffle(facts.map(ask));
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
