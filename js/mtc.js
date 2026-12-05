/* Multiplication Tables Check (MTC) logic: question set, timings, tricky-fact tracking.
   The real Year 4 check is on-screen: 25 questions on tables up to 12 x 12, 6 seconds to answer each,
   with a 3-second pause between questions. */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const U = M.util;
  const T = (M.mtc = {});

  T.COUNT = 25;
  T.timing = { answerMs: 6000, pauseMs: 3000 }; // tests may shorten these
  T.key = (a, b) => Math.min(a, b) + 'x' + Math.max(a, b);

  const HARD = [6, 7, 8, 9, 11, 12]; // the tables children find hardest are weighted higher
  const EASY = [2, 3, 4, 5, 10];

  /* Build a question set: all ordered pairs distinct. focusKeys (e.g. ['7x8']) are included first, in both orders. */
  T.make = function (count, focusKeys) {
    count = count || T.COUNT;
    const out = [], seen = new Set();
    const add = (a, b) => {
      const k = a + 'x' + b;
      if (seen.has(k) || out.length >= count) return;
      seen.add(k);
      out.push({ a, b, answer: a * b, key: T.key(a, b) });
    };
    (focusKeys || []).forEach((k) => {
      const [a, b] = k.split('x').map(Number);
      add(a, b); add(b, a);
    });
    let guard = 0;
    while (out.length < count && guard++ < 5000) {
      const hard = () => (U.chance(0.65) ? U.pick(HARD) : U.pick(EASY));
      let a = hard(), b = U.chance(0.7) ? U.rnd(2, 12) : hard();
      if (U.chance(0.5)) [a, b] = [b, a];
      add(a, b);
    }
    return U.shuffle(out);
  };

  /* Facts store: { '7x8': { n, c, recent: [0/1 ...], t: [ms ...] } }
     t holds how long her last few CORRECT answers took (wrong answers and time-outs add nothing), so the map shows speed
     the way TT Rockstars' heatmap does. ms is optional: older saves and callers without a clock leave t alone. */
  T.TIMES_KEPT = 5;
  T.TIME_MIN = 300;    // nobody recalls a fact faster than this: a mashed key must not look like lightning recall
  T.TIME_MAX = 20000;  // a long wait is a distraction, not slow recall: count it as "slow", no worse
  T.record = function (facts, key, ok, ms) {
    const f = facts[key] || (facts[key] = { n: 0, c: 0, recent: [] });
    f.n++; if (ok) f.c++;
    f.recent.push(ok ? 1 : 0);
    if (f.recent.length > 6) f.recent.shift();
    if (ok && Number.isFinite(ms) && ms >= 0) {
      (f.t = f.t || []).push(Math.round(Math.min(T.TIME_MAX, Math.max(T.TIME_MIN, ms))));
      if (f.t.length > T.TIMES_KEPT) f.t.shift();
    }
  };

  /* ---------- the times tables map ---------- */
  T.TABLES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]; // as in the Year 4 check: 2 to 12
  T.FAST_MS = 3000;  // average of her last 3 correct answers at or under this: fast
  T.GOOD_MS = 6000;  // at or under this (the check's own limit): good; over it: still getting quicker
  T.avgTime = function (f) {
    const t = f && f.t && f.t.slice(-3);
    return t && t.length ? t.reduce((s, x) => s + x, 0) / t.length : null;
  };
  /* 'new' (no right answer yet), 'slow' (right, but slower than the check allows), 'good' or 'fast'.
     A fact from before times were kept (right answers, no times) counts as 'slow' until she answers it again. */
  T.band = function (facts, key) {
    const f = facts[key];
    if (!f || !f.c) return 'new';
    const ms = T.avgTime(f);
    return ms == null ? 'slow' : ms <= T.FAST_MS ? 'fast' : ms <= T.GOOD_MS ? 'good' : 'slow';
  };
  T.BAND_LABEL = { new: 'Not yet', slow: 'Getting quicker', good: 'Good', fast: 'Fast' };
  T.BAND_RANK = { new: 0, slow: 1, good: 2, fast: 3 };
  /* every fact on the map, once (7 x 8 and 8 x 7 are the same fact) */
  T.allKeys = function () {
    const out = [];
    T.TABLES.forEach((a) => T.TABLES.forEach((b) => { if (a <= b) out.push(T.key(a, b)); }));
    return out;
  };
  T.counts = function (facts) {
    const c = { new: 0, slow: 0, good: 0, fast: 0 };
    T.TABLES.forEach((a) => T.TABLES.forEach((b) => { c[T.band(facts, T.key(a, b))]++; })); // squares, as drawn
    return c;
  };

  /* ---------- the 2-minute go ---------- */
  T.go = { seconds: 120, learning: 0.8 }; // tests may shorten the seconds
  const ORDER = [2, 10, 5, 3, 4, 11, 6, 9, 7, 8, 12]; // the order tables are usually met in
  const hardness = (key) => Math.max(...key.split('x').map((n) => ORDER.indexOf(Number(n))));
  /* The next question for a go: mostly facts she is still learning (no right answer yet, slow, or missed recently), now and then
     one she already knows so it stays fresh. Facts she has never answered come in table order, a little at a time, so she is
     not thrown at 7 x 8 before she has met 2 x 3. Never the same fact twice in a row. */
  T.nextGo = function (facts, lastKey) {
    const keys = T.allKeys().filter((k) => k !== lastKey);
    const tricky = new Set(T.tricky(facts));
    const isUnseen = (k) => !(facts[k] && facts[k].n);
    const unseen = keys.filter(isUnseen);
    const reach = unseen.length ? Math.min(...unseen.map(hardness)) + 1 : 0;
    const learn = [], known = [];
    keys.forEach((k) => {
      const b = T.band(facts, k);
      if (!tricky.has(k) && (b === 'fast' || b === 'good')) { known.push([k, 1]); return; } // missed lately: still being learnt, whatever colour it is
      if (isUnseen(k) && hardness(k) > reach) return; // not time for this one yet
      learn.push([k, (tricky.has(k) ? 3 : 1) * (b === 'slow' ? 2 : 1) * (b === 'new' ? 2 : 1)]);
    });
    let pool = U.chance(T.go.learning) ? learn : known;
    if (!pool.length) pool = learn.length ? learn : known;
    let x = Math.random() * pool.reduce((s, p) => s + p[1], 0), key = pool[pool.length - 1][0];
    for (const [k, w] of pool) { x -= w; if (x <= 0) { key = k; break; } }
    let [a, b] = key.split('x').map(Number);
    if (U.chance(0.5)) [a, b] = [b, a];
    return { a, b, answer: a * b, key };
  };
  const acc = (f) => f.recent.reduce((s, x) => s + x, 0) / f.recent.length;
  /* Facts that need work: recent accuracy under 70% (worst first) */
  T.tricky = function (facts) {
    return Object.keys(facts)
      .filter((k) => facts[k].recent.length && acc(facts[k]) < 0.7)
      .sort((x, y) => acc(facts[x]) - acc(facts[y]) || facts[y].n - facts[x].n);
  };

  /* A memory trick for a fact, shown after a wrong answer in practice mode */
  T.tip = function (a, b) {
    const has = (n) => a === n || b === n;
    const o = (n) => (a === n ? b : a);
    if (has(9)) { const x = o(9); return `${x} × 9 = ${x} × 10 − ${x} = ${x * 10} − ${x} = <b>${x * 9}</b>`; }
    if (has(11)) { const x = o(11); return `${x} × 11 = ${x} × 10 + ${x} = ${x * 10} + ${x} = <b>${x * 11}</b>`; }
    if (has(12)) { const x = o(12); return `${x} × 12 = ${x} × 10 + ${x} × 2 = ${x * 10} + ${x * 2} = <b>${x * 12}</b>`; }
    if (has(6)) { const x = o(6); return `${x} × 6 = ${x} × 5 + ${x} = ${x * 5} + ${x} = <b>${x * 6}</b>`; }
    if (has(8)) { const x = o(8); return `Double three times: ${x} → ${x * 2} → ${x * 4} → <b>${x * 8}</b>`; }
    if (has(7)) { const x = o(7); return `${x} × 7 = ${x} × 5 + ${x} × 2 = ${x * 5} + ${x * 2} = <b>${x * 7}</b>`; }
    return `${a} × ${b} = <b>${a * b}</b>. Remember ${b} × ${a} is the same.`;
  };

  /* Pretty label of a fact key: '7x8' -> '7 × 8' */
  T.label = (k) => k.replace('x', ' × ');
})(typeof window !== 'undefined' ? window : globalThis);
