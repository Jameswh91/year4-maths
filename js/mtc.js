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

  /* Facts store: { '7x8': { n, c, recent: [0/1 ...] } } */
  T.record = function (facts, key, ok) {
    const f = facts[key] || (facts[key] = { n: 0, c: 0, recent: [] });
    f.n++; if (ok) f.c++;
    f.recent.push(ok ? 1 : 0);
    if (f.recent.length > 6) f.recent.shift();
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
