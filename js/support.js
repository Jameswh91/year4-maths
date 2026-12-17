/* Support after a mistake: a "twin" question with the same structure, and worked steps shown in a place value
   chart. Pure logic (no DOM) so it can be tested in node. Generators describe their questions with
     sig:  a short string for the structure (e.g. "adding across a hundred"), used to match a twin
     meta: the numbers, used to draw the worked steps */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const S = (M.support = {});
  const n = (x) => M.util.n(x);

  const SING = ['one', 'ten', 'hundred', 'thousand', 'ten thousand'];
  const PLUR = ['ones', 'tens', 'hundreds', 'thousands', 'ten thousands'];

  /* ---------- twin question ---------- */
  /* A different question from the same skill and level with the same structure (sig). Falls back gracefully. */
  S.twin = function (skill, q, level) {
    const same = (c) => c.prompt === q.prompt && String(c.visual || '') === String(q.visual || '');
    for (let i = 0; i < 400; i++) {
      const c = skill.gen(level);
      if (same(c)) continue;
      if (!q.sig || c.sig === q.sig) return c;
    }
    for (let i = 0; i < 60; i++) { const c = skill.gen(level); if (!same(c)) return c; }
    return skill.gen(level);
  };

  /* ---------- columns ---------- */
  const digitsOf = (x) => { const d = [0, 0, 0, 0, 0]; for (let i = 0; i < 5; i++) { d[i] = x % 10; x = Math.floor(x / 10); } return d; };
  const value = (c) => c.reduce((s, v, i) => s + v * Math.pow(10, i), 0);
  /* columns (0 = ones) where adding a + b carries into the next column */
  S.carryCols = function (a, b) {
    const out = []; let c = 0;
    for (let i = 0; i < 5; i++) { const s = ((a / Math.pow(10, i)) | 0) % 10 + ((b / Math.pow(10, i)) | 0) % 10 + c; c = s >= 10 ? 1 : 0; if (c) out.push(i); }
    return out;
  };
  /* columns where a - b needs an exchange (the top digit, after any earlier exchange, is smaller) */
  S.borrowCols = function (a, b) {
    const out = []; let br = 0;
    for (let i = 0; i < 5; i++) { const x = (((a / Math.pow(10, i)) | 0) % 10) - br, y = ((b / Math.pow(10, i)) | 0) % 10; if (x < y) { br = 1; out.push(i); } else br = 0; }
    return out;
  };
  /* does an exchange have to pass through a zero (e.g. 5004 - 2678)? */
  S.borrowThroughZero = function (a, b) { return S.borrowCols(a, b).some((i) => ((a / Math.pow(10, i + 1)) | 0) % 10 === 0 && Math.floor(a / Math.pow(10, i + 1)) > 0); };

  /* ---------- why a column answer was wrong ----------
     S.slip(q, typed) sorts a WRONG typed answer to a column addition or subtraction into the slip it looks like, from the numbers
     in the question alone (q.meta = { kind: 'add' | 'sub', a, b }). Nothing about the answer is kept, only the name:
       'carry'     adding: each column's digits added with nothing carried
       'smaller'   subtracting: in every column the smaller digit taken from the larger
       'exchange'  subtracting: ten added to a column that needed it, but the next column never reduced by 1
       'fact'      either: out by 1 or 2 in a single column (1, 2, 10, 20, 100, 200, 1000 or 2000)
     The first rule that fits wins, in that order. A right answer, an unreadable one or one that fits no rule gives null. */
  const FACT_SLIPS = [1, 2, 10, 20, 100, 200, 1000, 2000];
  const wholeNumber = (raw) => {
    if (typeof raw === 'number') return Number.isInteger(raw) && raw >= 0 ? raw : null;
    const s = String(raw == null ? '' : raw).replace(/[,\s]/g, '');
    return /^\d{1,9}$/.test(s) ? Number(s) : null;
  };
  S.slip = function (q, typed) {
    const m = q && q.meta;
    if (!m || (m.kind !== 'add' && m.kind !== 'sub')) return null;
    const t = wholeNumber(typed);
    if (t === null) return null;
    const A = digitsOf(m.a), B = digitsOf(m.b), right = m.kind === 'add' ? m.a + m.b : m.a - m.b;
    if (t === right) return null;
    if (m.kind === 'add') {
      if (t === value(A.map((x, i) => (x + B[i]) % 10))) return 'carry';
    } else {
      if (t === value(A.map((x, i) => Math.abs(x - B[i])))) return 'smaller';
      if (t === value(A.map((x, i) => (x < B[i] ? x + 10 : x) - B[i]))) return 'exchange';
    }
    return FACT_SLIPS.indexOf(Math.abs(t - right)) !== -1 ? 'fact' : null;
  };

  /* ---------- 10 / 100 / 1000 more or less, as counters ---------- */
  /* Returns {states:[{counts, note, changed, over}], answer}. Counts are conserved by every exchange. */
  S.simulate = function (base, step, more) {
    const p = Math.round(Math.log10(step));
    const c = digitsOf(base);
    const st = (note, changed, over) => ({ counts: c.slice(), note, changed: changed || [], over: over || [] });
    const states = [st(`Start with <b>${n(base)}</b>.`)];
    if (more) {
      c[p] += 1;
      states.push(st(`Add 1 ${SING[p]}.${c[p] >= 10 ? ` Now there are <b>10 ${PLUR[p]}</b>.` : ''}`, [p], c[p] >= 10 ? [p] : []));
      let q = p;
      while (c[q] >= 10) {
        c[q] -= 10; c[q + 1] += 1;
        states.push(st(`10 ${PLUR[q]} make 1 ${SING[q + 1]}, so swap them.`, [q, q + 1], c[q + 1] >= 10 ? [q + 1] : []));
        q++;
      }
    } else {
      if (c[p] === 0) {
        let q = p + 1; while (q < 5 && c[q] === 0) q++;
        for (let r = q; r > p; r--) {
          c[r] -= 1; c[r - 1] += 10;
          states.push(st(`There are no ${PLUR[p]} to take away, so swap 1 ${SING[r]} for <b>10 ${PLUR[r - 1]}</b>.`, [r, r - 1], [r - 1]));
        }
      }
      c[p] -= 1;
      states.push(st(`Take away 1 ${SING[p]}.`, [p]));
    }
    return { states, answer: value(c) };
  };

  const colsFor = (states) => { let hi = 3; states.forEach((s) => s.counts.forEach((v, i) => { if (v > 0 && i > hi) hi = i; })); const out = []; for (let i = hi; i >= 0; i--) out.push(i); return out; };
  const stepHTML = (text, chart) => `<li class="wk-step"><div class="wk-text">${text}</div>${chart}</li>`;

  /* Worked steps for a question, or null if there are none for this skill yet.
     Returns { html, keepExplain } (keepExplain: also show the question's own written explanation). */
  S.worked = function (q) {
    const V = M.visuals, m = q && q.meta;
    if (!m || !V || !V.pvChart) return null;
    if (m.kind === 'moreless') {
      const sim = S.simulate(m.base, m.step, m.more), cols = colsFor(sim.states);
      const items = sim.states.map((s, i) => stepHTML(s.note + (i === sim.states.length - 1 ? ` The answer is <b>${n(sim.answer)}</b>.` : ''), V.pvChart(s.counts, { cols, changed: s.changed, over: s.over })));
      return { html: `<ol class="wk-steps">${items.join('')}</ol>`, keepExplain: false };
    }
    if (m.kind === 'add') {
      const i = S.carryCols(m.a, m.b)[0];
      if (i === undefined) return null;
      const da = ((m.a / Math.pow(10, i)) | 0) % 10, db = ((m.b / Math.pow(10, i)) | 0) % 10, sum = da + db;
      const before = [0, 0, 0, 0, 0], after = [0, 0, 0, 0, 0]; before[i] = sum; after[i] = sum - 10; after[i + 1] = 1;
      const cols = [i + 1, i];
      return {
        html: `<ol class="wk-steps">${stepHTML(`${PLUR[i][0].toUpperCase() + PLUR[i].slice(1)}: ${da} + ${db} = <b>${sum} ${PLUR[i]}</b>. That is too many for one column.`, V.pvChart(before, { cols, over: [i] }))}` +
          `${stepHTML(`Swap 10 ${PLUR[i]} for 1 ${SING[i + 1]}: carry it into the ${PLUR[i + 1]} column. Now there are <b>${sum - 10} ${PLUR[i]}</b> left.`, V.pvChart(after, { cols, changed: [i, i + 1] }))}</ol>`,
        keepExplain: true,
      };
    }
    if (m.kind === 'sub') {
      const i = S.borrowCols(m.a, m.b)[0];
      if (i === undefined) return null;
      const dig = (x, k) => ((x / Math.pow(10, k)) | 0) % 10;
      let j = i + 1; while (j < 5 && dig(m.a, j) === 0) j++;
      if (j >= 5) return null;
      const before = [0, 0, 0, 0, 0], after = [0, 0, 0, 0, 0];
      for (let k = i; k <= j; k++) { before[k] = dig(m.a, k); after[k] = k === i ? dig(m.a, k) + 10 : k === j ? dig(m.a, k) - 1 : 9; }
      const cols = []; for (let k = j; k >= i; k--) cols.push(k);
      const da = dig(m.a, i), db = dig(m.b, i);
      return {
        html: `<ol class="wk-steps">${stepHTML(`${PLUR[i][0].toUpperCase() + PLUR[i].slice(1)}: you cannot take ${db} from ${da}.`, V.pvChart(before, { cols, changed: [i] }))}` +
          `${stepHTML(`Swap 1 ${SING[j]} for 10 ${PLUR[j - 1]}${j - i > 1 ? ' and pass it down' : ''}. Now there are <b>${da + 10} ${PLUR[i]}</b>, and ${da + 10} − ${db} = ${da + 10 - db}.`, V.pvChart(after, { cols, changed: [i, j] }))}</ol>`,
        keepExplain: true,
      };
    }
    return null;
  };
})(typeof window !== 'undefined' ? window : globalThis);
