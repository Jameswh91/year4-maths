/* Practice papers: a ladder up to a full Year 4 paper (an arithmetic paper of quick calculations and a reasoning paper of word
   problems and multi-step questions), in the shape of the papers schools use. Pure logic (no DOM) so it can be tested in node.

   Every question is one this app made itself, from its own 50 skills: nothing is copied from a published test. A paper changes
   nothing about her levels or review schedule (it is a measure, not practice), and it shows no hints or worked steps while she is
   taking it: the explanations come afterwards.

   The ladder has four steps for each paper, and the next opens when she scores PASS or more on the one before:
     1 Warm-up           a third of a paper, no timer
     2 Short paper       half a paper, no timer
     3 Timed half paper  half a paper, against half the time
     4 Full paper        the full length and the full time
   The full lengths and times below are a best guess at the real papers and are meant to be checked (see ROADMAP.md). */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const U = M.util;
  const P = (M.papers = {});

  P.TYPES = ['arith', 'reason'];
  P.NAME = { arith: 'Arithmetic', reason: 'Reasoning' };
  P.BLURB = { arith: 'Quick calculations: adding, taking away, times, dividing, fractions and decimals.', reason: 'Word problems, measures, shapes and charts. Read each one carefully.' };
  P.FULL = { arith: { n: 30, minutes: 30 }, reason: { n: 20, minutes: 40 } };
  P.PASS = 0.8;              // the share of marks that opens the next step
  P.HISTORY_KEPT = 60;
  P.STEPS = [
    { n: 1, name: 'Warm-up', frac: 1 / 3, timed: false, note: 'No timer. A gentle start.' },
    { n: 2, name: 'Short paper', frac: 1 / 2, timed: false, note: 'No timer. Half a paper.' },
    { n: 3, name: 'Timed half paper', frac: 1 / 2, timed: true, note: 'Half a paper against the clock.' },
    { n: 4, name: 'Full paper', frac: 1, timed: true, note: 'The whole thing, with the full time.' },
  ];
  /* How hard each step is: the share of questions at skill Level 1, 2 and 3. A paper has a fixed mix (not her own level) so two
     papers can be compared; it runs easy to hard, as a real paper does. */
  P.MIX = { 1: [0.5, 0.4, 0.1], 2: [0.3, 0.45, 0.25], 3: [0.3, 0.45, 0.25], 4: [0.3, 0.45, 0.25] };

  /* Which skills each paper draws on, and how often (relative weights) */
  P.BLUEPRINT = {
    arith: [
      ['as-add', 3], ['as-sub', 3], ['as-missing', 2], ['md-tables', 3], ['md-div-facts', 2], ['md-by10', 2], ['md-written', 3], ['md-div-short', 3],
      ['md-three', 1], ['fr-of-amount', 2], ['fr-equiv', 1], ['fr-addsub', 2], ['dc-divide', 1], ['dc-fracdec', 1], ['pv-moreless', 1], ['pv-round', 1],
      ['ms-convert', 1], ['dc-round', 1],
    ],
    reason: [
      ['as-word', 3], ['md-word', 3], ['ms-money', 2], ['ms-duration', 2], ['ms-timeunits', 1], ['ms-perimeter', 2], ['ms-area', 2], ['ms-clock', 1],
      ['ms-clock24', 1], ['st-table', 1], ['st-bar', 2], ['st-picto', 1], ['st-line', 1], ['fr-shaded', 1], ['fr-compare', 1], ['pv-order', 1],
      ['pv-negative', 1], ['pv-count', 1], ['as-estimate', 1], ['md-factors', 1], ['dc-compare', 1], ['dc-place', 1], ['ge-coords', 1], ['ge-angles', 1],
      ['ge-symmetry', 1], ['ge-shapes', 1], ['ge-triangles', 1], ['ge-quads', 1],
    ],
  };

  /* ---------- the ladder ---------- */
  /* One step of one paper: how many questions, whether it is timed, and for how long (ms) */
  P.step = function (type, n) {
    const s = P.STEPS.find((x) => x.n === n), full = P.FULL[type];
    if (!s || !full) return null;
    return { type, n, name: s.name, note: s.note, count: Math.max(1, Math.round(full.n * s.frac)), timed: s.timed, ms: s.timed ? Math.round(full.minutes * 60000 * s.frac) : null };
  };
  P.stepCount = P.STEPS.length;

  /* Her record: { steps: { '1': { best, total, tries, passed } }, history: [{ ts, type, step, score, total, ms }] } for each paper */
  P.blank = () => ({ arith: { steps: {}, history: [] }, reason: { steps: {}, history: [] } });
  P.fix = function (x) {
    const out = P.blank(); x = x && typeof x === 'object' ? x : {};
    P.TYPES.forEach((t) => {
      const r = x[t]; if (!r || typeof r !== 'object') return;
      if (r.steps && typeof r.steps === 'object') Object.assign(out[t].steps, r.steps);
      if (Array.isArray(r.history)) out[t].history = r.history;
    });
    return out;
  };
  const passes = (score, total) => total > 0 && score / total >= P.PASS - 1e-9;
  P.isPassed = (rec, type, n) => !!(rec && rec[type] && rec[type].steps[n] && rec[type].steps[n].passed);
  /* The steps she can take: always the first, then one more for each step passed in a row. Nothing is ever locked again once opened. */
  P.open = function (rec, type) {
    let n = 1;
    while (n < P.stepCount && P.isPassed(rec, type, n)) n++;
    return n;
  };
  /* Write a finished paper into her record. Returns { passed, opened } where opened is the step it unlocked (or 0) */
  P.record = function (rec, type, n, score, total, ms, now) {
    const r = rec[type], before = P.open(rec, type), prev = r.steps[n] || { best: 0, total: 0, tries: 0, passed: false };
    const better = total > 0 && (prev.total === 0 || score / total > prev.best / prev.total);
    r.steps[n] = { best: better ? score : prev.best, total: better ? total : prev.total, tries: prev.tries + 1, passed: prev.passed || passes(score, total) };
    r.history.push({ ts: now, type, step: n, score, total, ms: Number.isFinite(ms) ? Math.round(ms) : 0 });
    if (r.history.length > P.HISTORY_KEPT) r.history.splice(0, r.history.length - P.HISTORY_KEPT);
    const after = P.open(rec, type);
    return { passed: passes(score, total), opened: after > before ? after : 0 };
  };
  P.passes = passes;
  /* The steps she passed for the first time (as far as the kept history goes) between two times (ms), oldest first: [{ type, step }] */
  P.passedIn = function (rec, from, to) {
    const out = [];
    P.TYPES.forEach((t) => {
      const seen = new Set();
      ((rec && rec[t] && rec[t].history) || []).forEach((h) => {
        if (!passes(h.score, h.total) || seen.has(h.step)) return;
        seen.add(h.step);
        if (h.ts >= from && h.ts <= to) out.push({ type: t, step: h.step, ts: h.ts });
      });
    });
    return out.sort((a, b) => a.ts - b.ts).map((x) => ({ type: x.type, step: x.step }));
  };
  /* "Practice papers: Arithmetic step 2 of 4, Reasoning full paper passed." */
  P.line = function (rec) {
    const bit = (t) => P.NAME[t] + (P.isPassed(rec, t, P.stepCount) ? ' full paper passed' : ' step ' + P.open(rec, t) + ' of ' + P.stepCount);
    return 'Practice papers: ' + P.TYPES.map(bit).join(', ') + '.';
  };

  /* ---------- making a paper ---------- */
  /* The level of each question, easy to hard: [1, 1, 1, 2, 2, 2, 2, 3, 3 ...] */
  P.levels = function (count, step) {
    const m = P.MIX[step] || P.MIX[4], n1 = Math.round(count * m[0]), n3 = Math.round(count * m[2]);
    const out = [];
    for (let i = 0; i < count; i++) out.push(i < n1 ? 1 : i >= count - n3 ? 3 : 2);
    return out;
  };
  /* gen(skillId, level) -> a question, as the app's skills make them. Returns the paper's questions, each tagged with its skill and
     level: a spread across topics, no skill too often, never the same skill twice running, never the same question twice. */
  P.build = function (type, stepNo, gen) {
    const st = P.step(type, stepNo);
    return P.buildFrom(P.BLUEPRINT[type], st.count, P.levels(st.count, stepNo), gen);
  };
  /* The same from any list of [skill id, weight] and a list of levels (one per question): the topic checkpoints use this too */
  P.buildFrom = function (bp, count, levels, gen) {
    const total = bp.reduce((s, b) => s + b[1], 0), cap = {}, used = {};
    bp.forEach(([id, w]) => { cap[id] = Math.max(1, Math.ceil(1.5 * count * w / total)); used[id] = 0; });
    const out = [], seen = new Set();
    for (let i = 0; i < count; i++) {
      let cands = bp.filter(([id]) => used[id] < cap[id] && (!out.length || bp.length < 2 || out[out.length - 1].skill !== id));
      if (!cands.length) cands = bp.filter(([id]) => !out.length || bp.length < 2 || out[out.length - 1].skill !== id);
      let x = Math.random() * cands.reduce((s, c) => s + c[1] / (1 + used[c[0]]), 0), id = cands[cands.length - 1][0];
      for (const [cid, w] of cands) { x -= w / (1 + used[cid]); if (x <= 0) { id = cid; break; } }
      let q, tries = 0;
      do { q = gen(id, levels[i]); tries++; } while (seen.has(q.prompt + (q.visual || '')) && tries < 20);
      seen.add(q.prompt + (q.visual || ''));
      q.skill = id; q.lvl = levels[i]; q.paperNo = i + 1;
      used[id]++; out.push(q);
    }
    return out;
  };

  /* ---------- marking a paper ---------- */
  /* results: [{ skill, ok }] for every question (an unanswered one is { ok: false }). topicOf(skill) gives a topic id.
     Returns the score, the marks by topic, and the skills that lost her marks, the costliest first. */
  P.analyse = function (results, topicOf) {
    const byTopic = {}, lostBy = {};
    results.forEach((r) => {
      const t = topicOf(r.skill), b = byTopic[t] || (byTopic[t] = { score: 0, total: 0 });
      b.total++; if (r.ok) b.score++;
      if (!r.ok) lostBy[r.skill] = (lostBy[r.skill] || 0) + 1;
    });
    const lost = Object.keys(lostBy).map((id) => ({ skill: id, lost: lostBy[id] })).sort((a, b) => b.lost - a.lost || (a.skill < b.skill ? -1 : 1));
    return { score: results.filter((r) => r.ok).length, total: results.length, byTopic, lost };
  };

  /* "12:30" for a time taken or left, from milliseconds */
  P.clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  P.minutes = (ms) => { const m = Math.round(ms / 60000); return m + (m === 1 ? ' minute' : ' minutes'); };
})(typeof window !== 'undefined' ? window : globalThis);
