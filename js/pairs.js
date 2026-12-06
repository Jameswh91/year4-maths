/* Fact and story: the same numbers twice. A times-tables fact (24 ÷ 6) and then a short story that uses those very numbers
   ("24 stickers are shared equally between 6 children"), where she chooses the operation BEFORE she works anything out.
   If she knows the fact but picks the wrong operation for the story, that is a specific thing to work on: knowing the fact is
   not the same as knowing when to use it. Pure logic (no DOM) so it can be tested in node.

   Times and divide only. A round is three pairs. Like a check it is a measure: it changes none of her levels or review schedule.

   Her record: { history: [{ day, op, a, b, factOk, opOk, calcOk, chose, follow }], due, dueOp, fixed }
     a, b      the fact is a × b (or a × b ÷ b)
     chose     the operation she chose for the story
     due       when a wrong operation (with the fact right) is asked about again, 'dueOp' being which kind of story
     follow    this pair was the follow-up that was due
     fixed     follow-ups she got right */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const U = M.util, Q = M.Q, R = M.review;
  const P = (M.pairs = {});

  P.COUNT = 3;          // pairs in a round
  P.RETRY_DAYS = 3;     // days until a wrong operation (with the fact right) is asked about again
  P.WINDOW = 21;        // days of history the Parent view looks at
  P.MIN = 3;            // pairs with the fact right needed before we say anything about the operation
  P.RATE = 0.4;         // the operation "goes wrong" when at least this share of those pairs did (the same bar as a word problem's "why")
  P.KEPT = 60;
  P.OPS = ['÷', '×'];
  P.THINGS = ['apples', 'biscuits', 'marbles', 'pencils', 'stickers', 'shells'];
  P.TEMPLATES = { '÷': ['share', 'fit'], '×': ['bags', 'rows', 'packs'] };
  P.NAME = { '÷': 'division', '×': 'multiplication' };

  P.blank = () => ({ history: [], due: '', dueOp: '', fixed: 0 });
  P.fix = function (x) {
    const out = P.blank(); x = x && typeof x === 'object' ? x : {};
    if (Array.isArray(x.history)) out.history = x.history;
    if (typeof x.due === 'string') out.due = x.due;
    if (P.OPS.indexOf(x.dueOp) !== -1) out.dueOp = x.dueOp;
    if (Number.isFinite(x.fixed)) out.fixed = x.fixed;
    return out;
  };

  /* ---------- the questions ---------- */
  /* The fact: a × b = ?  or  (a × b) ÷ b = ?  */
  P.fact = function (op, a, b) {
    const c = a * b;
    return op === '×'
      ? Q(`${a} × ${b} = ?`, c, { explain: `${a} × ${b} = <b>${c}</b>. Tip: ${b} × ${a} gives the same answer.`, sig: 'pair-fact' })
      : Q(`${c} ÷ ${b} = ?`, a, { explain: `Use the times table: ${a} × ${b} = ${c}, so ${c} ÷ ${b} = <b>${a}</b>.`, sig: 'pair-fact' });
  };

  const wp = (q, op, model, why, tpl) => Object.assign(q, { op, model, opWhy: why, sig: 'pair:' + op + ':' + tpl });
  /* The story with the same numbers as the fact (a × b = c). tpl is one of P.TEMPLATES[op]. */
  P.story = function (op, a, b, tpl, thing) {
    const c = a * b;
    if (op === '÷') {
      if (tpl === 'fit') return wp(Q(`<b>${c}</b> ${thing} are put into bags of <b>${b}</b>. How many bags are needed?`, a, { explain: `Bags of ${b}: how many ${b}s fit into ${c}? ${c} ÷ ${b} = <b>${a}</b>.` }),
        '÷', { type: 'fit', total: c, each: b }, `Putting a total into equal groups of a size, and asking how many groups, means dividing.`, tpl);
      return wp(Q(`<b>${c}</b> ${thing} are shared equally between <b>${b}</b> children. How many does each child get?`, a, { explain: `Sharing equally means dividing: ${c} ÷ ${b} = <b>${a}</b>.` }),
        '÷', { type: 'share', total: c, groups: b }, 'Sharing equally means splitting into equal groups, so divide.', tpl);
    }
    if (tpl === 'rows') return wp(Q(`There are <b>${a}</b> rows of chairs with <b>${b}</b> chairs in each row. How many chairs are there altogether?`, c, { explain: `${a} rows of ${b}: ${a} × ${b} = <b>${c}</b>.` }),
      '×', { type: 'groups', groups: a, each: b }, 'Equal rows: the same number in each row, so multiply.', tpl);
    if (tpl === 'packs') return wp(Q(`A pack has <b>${b}</b> ${thing}. How many ${thing} are in <b>${a}</b> packs?`, c, { explain: `${a} packs of ${b}: ${a} × ${b} = <b>${c}</b>.` }),
      '×', { type: 'groups', groups: a, each: b }, 'Each pack has the same number, so many packs means multiply.', tpl);
    return wp(Q(`There are <b>${a}</b> bags with <b>${b}</b> ${thing} in each bag. How many ${thing} are there altogether?`, c, { explain: `${a} groups of ${b}: ${a} × ${b} = <b>${c}</b>.` }),
      '×', { type: 'groups', groups: a, each: b }, 'Equal groups: the same number in each bag, so multiply.', tpl);
  };

  /* A round: three pairs, each a fact then its story, as a flat list of questions. Every question carries
     .pair = { id, part: 'fact' | 'story', op, a, b, tpl, thing }.
     o.facts   facts she has just got right: [[a, b], ...] (each 2 to 12), used before any random ones
     o.first   '÷' or '×': which kind of story comes first (the one that is due to be asked again; ÷ otherwise) */
  P.round = function (o) {
    o = o || {};
    const first = P.OPS.indexOf(o.first) !== -1 ? o.first : '÷', other = first === '÷' ? '×' : '÷';
    const ops = [first, other, first], seen = new Set(), pool = U.shuffle((o.facts || []).filter((f) => f && f[0] >= 2 && f[1] >= 2 && f[0] <= 12 && f[1] <= 12 && f[0] !== f[1]).map((f) => f.slice(0, 2)));
    const qs = [];
    ops.forEach((op, i) => {
      let a, b, g = 0;
      do {
        const f = pool.shift();
        if (f) [a, b] = f; else { a = U.rnd(2, 12); b = U.rnd(2, 12); }
        g++;
      } while ((a === b || seen.has(a * b)) && g < 60);
      seen.add(a * b);
      const tpl = U.pick(P.TEMPLATES[op]), thing = U.pick(P.THINGS), id = 'p' + (i + 1);
      const fq = P.fact(op, a, b), sq = P.story(op, a, b, tpl, thing);
      fq.pair = { id, part: 'fact', op, a, b, tpl, thing };
      sq.pair = { id, part: 'story', op, a, b, tpl, thing };
      qs.push(fq, sq);
    });
    return qs;
  };
  /* A fresh story of the same kind with different numbers, for a retry after a worked example */
  P.fresh = function (info) {
    let a, b, g = 0;
    do { a = U.rnd(2, 12); b = U.rnd(2, 12); g++; } while ((a === b || (a === info.a && b === info.b) || a * b === info.a * info.b) && g < 60);
    const q = P.story(info.op, a, b, info.tpl, info.thing);
    q.pair = Object.assign({}, info, { a, b, part: 'story' });
    return q;
  };

  /* ---------- her record ---------- */
  /* e: { op, a, b, factOk, opOk, calcOk, chose } for one pair. Returns { gap, follow, fixed } */
  P.record = function (rec, e, today) {
    const gap = !!e.factOk && !e.opOk;
    const follow = !!(rec.due && rec.due <= today && rec.dueOp === e.op && e.factOk);
    rec.history.push({ day: today, op: e.op, a: e.a, b: e.b, factOk: !!e.factOk, opOk: !!e.opOk, calcOk: !!e.calcOk, chose: e.chose || '', follow });
    if (rec.history.length > P.KEPT) rec.history.splice(0, rec.history.length - P.KEPT);
    let fixed = false;
    if (follow) {
      if (e.opOk) { rec.due = ''; rec.dueOp = ''; rec.fixed = (rec.fixed || 0) + 1; fixed = true; } else rec.due = R.addDays(today, P.RETRY_DAYS);
    } else if (gap && !rec.due) { rec.due = R.addDays(today, P.RETRY_DAYS); rec.dueOp = e.op; }
    return { gap, follow, fixed };
  };
  /* Is a follow-up due? { op } or null */
  P.dueNow = (rec, today) => (rec && rec.due && rec.dueOp && rec.due <= today ? { op: rec.dueOp } : null);

  /* What the last PERIOD days say. n: pairs where the fact was right; wrong: of those, the operation was wrong.
       kind: 'gap' (knows the facts, picks the wrong operation), 'fine' (enough pairs, no pattern) or 'early' (too few to say)
       op: the kind of story that goes wrong most; chose: what she most often chose instead */
  P.summary = function (rec, today) {
    const from = R.addDays(today, -(P.WINDOW - 1)), h = ((rec && rec.history) || []).filter((x) => x.day >= from && x.day <= today);
    const known = h.filter((x) => x.factOk), wrong = known.filter((x) => !x.opOk);
    const out = { pairs: h.length, factOk: known.length, n: known.length, wrong: wrong.length, kind: 'early', op: null, chose: null, byOp: {} };
    P.OPS.forEach((op) => { const k = known.filter((x) => x.op === op); out.byOp[op] = { pairs: h.filter((x) => x.op === op).length, n: k.length, wrong: k.filter((x) => !x.opOk).length }; });
    if (known.length < P.MIN) return out;
    if (wrong.length / known.length < P.RATE) { out.kind = 'fine'; return out; }
    out.kind = 'gap';
    out.op = P.OPS.slice().sort((a, b) => out.byOp[b].wrong - out.byOp[a].wrong)[0];
    const counts = {};
    wrong.filter((x) => x.op === out.op && x.chose).forEach((x) => { counts[x.chose] = (counts[x.chose] || 0) + 1; });
    out.chose = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || null;
    return out;
  };
  /* The finding in a sentence: "Knows the fact but chose the wrong operation for the story 3 of 4 times (for a division story she chose × most often)." */
  P.line = function (s) {
    if (s.kind !== 'gap') return '';
    return 'When the times tables fact was right, the operation for the story with the same numbers was wrong ' + s.wrong + ' of ' + s.n + ' times'
      + (s.op && s.chose ? ' (most often for a ' + P.NAME[s.op] + ' story, where she chose ' + s.chose + ')' : '') + '.';
  };
  /* Something to try together for the finding, away from the screen */
  P.IDEAS = {
    '÷': { title: 'Share it out, then write it', text: 'Take 24 raisins and share them out between 6 plates, one at a time. Ask "which sum is that?" before writing anything, then write 24 ÷ 6 = 4. Next, ask "if each plate had 6 raisins, how many plates?". The numbers are the same and it is still a division.' },
    '×': { title: 'Make the groups, then write it', text: 'Make 6 groups of 4 raisins on plates. Ask "which sum is that?" before writing anything, then write 6 × 4 = 24. Swap it round ("4 groups of 6") and see that the answer does not change.' },
  };
  P.idea = (s) => (s && s.kind === 'gap' ? P.IDEAS[s.op] : null);

  /* Follow-ups got right between two day keys: how many */
  P.fixedIn = (rec, from, to) => ((rec && rec.history) || []).filter((x) => x.follow && x.opOk && x.day >= from && x.day <= to).length;
})(typeof window !== 'undefined' ? window : globalThis);
