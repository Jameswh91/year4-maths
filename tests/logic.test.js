/* Run with:  node tests/logic.test.js
   Tests the pure logic modules: times tables check, term scheme, rewards. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f });
['core.js', 'visuals.js', 'support.js', 'skills-number.js', 'skills-other.js', 'mtc.js', 'diagnostic.js'].concat(fs.existsSync(path.join(dir, 'scheme.js')) ? ['scheme.js'] : [], fs.existsSync(path.join(dir, 'rewards.js')) ? ['rewards.js'] : [], ['flags.js', 'backup.js']).forEach(load);
const M = globalThis.Maths;
let failures = 0;
const chk = (name, cond, extra) => { if (!cond) { failures++; console.log('FAIL', name, extra || ''); } };

/* ---------- Times tables check ---------- */
(function mtc() {
  const T = M.mtc;
  for (let run = 0; run < 300; run++) {
    const qs = T.make();
    chk('mtc: 25 questions', qs.length === 25, qs.length);
    chk('mtc: all ordered pairs distinct', new Set(qs.map((q) => q.a + 'x' + q.b)).size === 25);
    chk('mtc: factors within 2..12 and answers right', qs.every((q) => q.a >= 2 && q.a <= 12 && q.b >= 2 && q.b <= 12 && q.answer === q.a * q.b));
  }
  // weighting: harder tables (6,7,8,9,11,12) should appear more often than easy ones overall
  const counts = {};
  for (let i = 0; i < 200; i++) T.make().forEach((q) => [q.a, q.b].forEach((f) => { counts[f] = (counts[f] || 0) + 1; }));
  const hard = [6, 7, 8, 9, 11, 12].reduce((s, f) => s + counts[f], 0) / 6, easy = [2, 3, 4, 5, 10].reduce((s, f) => s + counts[f], 0) / 5;
  chk('mtc: hard tables weighted at least as often as easy', hard >= easy * 0.9, `${hard} vs ${easy}`);
  chk('mtc: every table 2..12 appears', [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].every((f) => counts[f] > 0));
  // focus facts
  const f = T.make(8, ['7x8', '6x9', '12x4', '3x11']);
  chk('mtc: focus facts included both orders', ['7x8', '8x7', '6x9', '9x6', '12x4', '4x12', '3x11', '11x3'].every((k) => f.some((q) => q.a + 'x' + q.b === k)));
  chk('mtc: focus count respected', f.length === 8);
  // tracking
  const facts = {};
  T.record(facts, '7x8', false); T.record(facts, '7x8', false); T.record(facts, '2x3', true); T.record(facts, '6x9', true); T.record(facts, '6x9', false);
  const tr = T.tricky(facts);
  chk('mtc: tricky facts = wrong ones, worst first', tr[0] === '7x8' && tr.includes('6x9') && !tr.includes('2x3'), JSON.stringify(tr));
  for (let i = 0; i < 5; i++) T.record(facts, '7x8', true);
  chk('mtc: fact recovers after being right', !T.tricky(facts).includes('7x8'));
  chk('mtc: key is order independent', T.key(8, 7) === '7x8' && T.key(7, 8) === '7x8');
  // memory tricks are arithmetically right for every fact
  for (let a = 2; a <= 12; a++) for (let b = 2; b <= 12; b++) {
    const tip = T.tip(a, b), nums = [...tip.matchAll(/<b>(\d+)<\/b>/g)].map((m) => Number(m[1]));
    chk(`mtc: tip ${a}x${b} ends with right answer`, nums.length && nums[nums.length - 1] === a * b, tip);
  }
})();

/* ---------- Diagnostic engine ---------- */
(function diagnostic() {
  const D = M.diag;
  /* Walk every possible answer path and check it ends within 3 questions, with the right verdict */
  const expect = {
    'Y':   null, 'N': null,
    'YY':  'strong',                      // L2 right, L3 right
    'YNY': 'secure',                      // L2 right, L3 wrong, L2 right again
    'YNN': 'building',                    // L2 right, L3 wrong, L2 wrong
    'NN':  'gap',                         // L2 wrong, L1 wrong
    'NYY': 'building',                    // L2 wrong, L1 right, L2 right
    'NYN': 'building',                    // L2 wrong, L1 right, L2 wrong
  };
  const run = (path) => {
    const hist = []; let guard = 0;
    for (const ch of path) {
      const p = D.plan(hist);
      if (p.done) return { done: p.done, hist, early: true };
      hist.push({ lvl: p.ask, ok: ch === 'Y' });
      if (guard++ > 5) break;
    }
    return { plan: D.plan(hist), hist };
  };
  Object.keys(expect).forEach((path) => {
    const r = run(path);
    if (expect[path]) chk('diag: path ' + path + ' -> ' + expect[path], r.plan && r.plan.done === expect[path], JSON.stringify(r.plan));
    else chk('diag: path ' + path + ' asks another question', r.plan && r.plan.ask, JSON.stringify(r.plan));
  });
  chk('diag: first question is level 2', D.plan([]).ask === 2);
  chk('diag: after L2 right, asks L3', D.plan([{ lvl: 2, ok: true }]).ask === 3);
  chk('diag: after L2 wrong, asks L1', D.plan([{ lvl: 2, ok: false }]).ask === 1);
  chk('diag: re-check after a wobble asks L2', D.plan([{ lvl: 2, ok: true }, { lvl: 3, ok: false }]).ask === 2 && D.plan([{ lvl: 2, ok: false }, { lvl: 1, ok: true }]).ask === 2);
  // exhaustive: every sequence of answers terminates in at most 3 questions and never asks outside levels 1-3
  for (let mask = 0; mask < 8; mask++) {
    const hist = []; let asked = 0;
    for (let i = 0; i < 6; i++) {
      const p = D.plan(hist); if (p.done) break;
      chk('diag: asks a valid level', [1, 2, 3].includes(p.ask), p.ask);
      hist.push({ lvl: p.ask, ok: !!((mask >> i) & 1) }); asked++;
    }
    chk('diag: terminates within 3 questions (mask ' + mask + ')', asked <= 3 && D.plan(hist).done, asked);
  }
  // one lucky guess or slip cannot settle a skill: 'secure' always needs two level-2 answers right
  chk('diag: a single L2 right never gives secure', !['Y', 'YN'].some((p) => run(p).plan && run(p).plan.done === 'secure'));
  // applying results to a skill record
  const rec = { lvl: 1, n: 5, c: 4, streak: 3, recent: [1, 1, 1, 1, 1, 1, 1, 1, 1] };
  D.apply(rec, 'gap', [{ lvl: 2, ok: false }, { lvl: 1, ok: false }]);
  chk('diag.apply: gap sets level 1, counts the answers and resets streak', rec.lvl === 1 && rec.n === 7 && rec.c === 4 && rec.streak === 0 && rec.recent.length === 10 && rec.recent.slice(-2).join() === '0,0', JSON.stringify(rec));
  const r2 = D.apply({ lvl: 1, n: 0, c: 0, streak: 0, recent: [] }, 'strong', [{ lvl: 2, ok: true }, { lvl: 3, ok: true }]);
  chk('diag.apply: strong sets level 3', r2.lvl === 3 && r2.n === 2 && r2.c === 2);
  // topic summary and focus
  const t = M.topics.find((x) => x.id === 'fractions');
  const ds = {}; t.skills.slice(0, 3).forEach((s, i) => { ds[s.id] = { status: ['strong', 'gap', 'building'][i] }; });
  const sum = D.topicSummary(t, ds);
  chk('diag.topicSummary: counts and completeness', sum.checked === 3 && sum.total === t.skills.length && !sum.complete && sum.counts.gap === 1 && sum.counts.strong === 1 && sum.counts.building === 1);
  t.skills.forEach((s) => { ds[s.id] = ds[s.id] || { status: 'secure' }; });
  chk('diag.topicSummary: complete when every skill checked', D.topicSummary(t, ds).complete && D.topicsComplete(M.topics, ds) === 1);
  chk('diag.focus: gaps before building, strong/secure excluded', D.focus(ds).join() === [t.skills[1].id, t.skills[2].id].join(), D.focus(ds).join());
})();

/* ---------- Support after a mistake: twins and worked steps ---------- */
(function support() {
  const S = M.support, V = M.visuals;
  const skill = (id) => { for (const t of M.topics) for (const k of t.skills) if (k.id === id) return k; };
  const val = (c) => c.reduce((a, v, i) => a + v * Math.pow(10, i), 0);
  const plain = (h) => h.replace(/<[^>]+>/g, '').replace(/,/g, '');
  // ---- independent structure checks (digit strings, not the module's own arithmetic)
  const carryIdx = (a, b) => { const A = String(a).split('').reverse().map(Number), B = String(b).split('').reverse().map(Number), out = []; let c = 0; for (let i = 0; i < Math.max(A.length, B.length); i++) { const s = (A[i] || 0) + (B[i] || 0) + c; c = s >= 10 ? 1 : 0; if (c) out.push(i); } return out; };
  const borrowIdx = (a, b) => { const A = String(a).split('').reverse().map(Number), B = String(b).split('').reverse().map(Number), out = []; let br = 0; for (let i = 0; i < A.length; i++) { const x = A[i] - br, y = B[i] || 0; if (x < y) { br = 1; out.push(i); } else br = 0; } return out; };

  // ---- the counter simulation: value is conserved by every exchange, and the end is the right answer
  const check = (base, step, more) => {
    const r = S.simulate(base, step, more), want = more ? base + step : base - step;
    chk(`simulate ${base} ${more ? '+' : '-'} ${step}: ends at ${want}`, r.answer === want && val(r.states[r.states.length - 1].counts) === want, JSON.stringify(r.answer));
    chk(`simulate ${base} ${more ? '+' : '-'} ${step}: starts at the number`, val(r.states[0].counts) === base);
    for (let i = 2; i < r.states.length; i++) {
      const exchange = /swap/i.test(r.states[i].note);
      if (exchange) chk(`simulate ${base}: an exchange keeps the value (${base} ${more ? '+' : '-'} ${step}, step ${i})`, val(r.states[i].counts) === val(r.states[i - 1].counts));
    }
    // the digit of the step column moves by exactly one at the start
    return r;
  };
  let r = check(493, 10, true);
  chk('simulate 493 + 10: add, make ten tens, swap', r.states.length === 3 && r.states[1].counts[1] === 10 && r.states[1].over.join() === '1' && r.states[2].counts.slice(0, 4).join() === '3,0,5,0' && /10 tens/.test(r.states[1].note + r.states[2].note), JSON.stringify(r.states.map((x) => x.counts.slice(0, 4))));
  r = check(586, 10, true); chk('simulate 586 + 10: no exchange needed (2 steps, 596)', r.states.length === 2 && r.states[1].counts.slice(0, 4).join() === '6,9,5,0');
  r = check(503, 10, false); chk('simulate 503 - 10: swap a hundred for ten tens first', r.states.length === 3 && /no tens to take away/.test(r.states[1].note) && r.states[1].counts[1] === 10 && r.states[1].counts[2] === 4 && r.states[2].counts.slice(0, 4).join() === '3,9,4,0');
  r = check(4993, 10, true); chk('simulate 4993 + 10: chain of exchanges to 5003', r.states.length === 4 && r.answer === 5003);
  r = check(1003, 10, false); chk('simulate 1003 - 10: exchange passes through a zero (to 993)', r.answer === 993 && r.states.length === 4);
  r = check(9000, 1000, true); chk('simulate 9000 + 1000 reaches 10,000 (ten thousands column)', r.answer === 10000 && r.states[r.states.length - 1].counts[4] === 1);
  check(5000, 100, false); check(9990, 10, true); check(9999, 1, true) || 0;
  let simCount = 0;
  for (let i = 0; i < 3000; i++) {
    const step = [10, 100, 1000][i % 3], more = i % 2 === 0; let base;
    do { base = 100 + Math.floor(Math.random() * 9900); } while (more ? base + step > 10000 : base - step < 1);
    const rr = S.simulate(base, step, more); simCount++;
    if (rr.answer !== (more ? base + step : base - step) || rr.states.some((x) => x.counts.some((v) => v < 0 || !Number.isInteger(v)))) { chk(`simulate random ${base} ${more ? '+' : '-'} ${step}`, false, JSON.stringify(rr.answer)); break; }
  }
  chk('simulate: 3000 random cases all correct with no negative or fractional counters', simCount === 3000);
  chk('support.carryCols and borrowCols agree with an independent digit-by-digit check', (() => { for (let i = 0; i < 4000; i++) { const a = 100 + Math.floor(Math.random() * 9899), b = 100 + Math.floor(Math.random() * 9899); if (S.carryCols(a, b).join() !== carryIdx(a, b).join()) return false; const hi = Math.max(a, b), lo = Math.min(a, b); if (hi !== lo && S.borrowCols(hi, lo).join() !== borrowIdx(hi, lo).join()) return false; } return true; })());

  // ---- the question generators describe their structure correctly
  let crossed = 0, total = 0, badSig = 0;
  for (const L of [1, 2, 3]) for (let i = 0; i < 600; i++) {
    const q = skill('pv-moreless').gen(L), m = q.meta, ans = Number(q.answer);
    const parsed = q.prompt.match(/What is <b>(\d+)<\/b> (more|less) than <b>(\d+)<\/b>/);
    const step = Number(parsed[1]), more = parsed[2] === 'more', base = Number(parsed[3]);
    const cross = step < 1000 && Math.floor(base / (step * 10)) !== Math.floor(ans / (step * 10));
    if (q.sig !== `ml:${more ? '+' : '-'}${step}:${cross ? 'x' : '-'}` || m.base !== base || m.step !== step || m.more !== more) badSig++;
    if (L === 1) { total++; if (cross) crossed++; }
    if (ans < 1 || ans > 10000) badSig++;
  }
  chk('pv-moreless: sig and meta always match the question', badSig === 0, badSig);
  chk('pv-moreless: about 45% of level 1 questions cross a boundary (the tricky case): ' + Math.round(100 * crossed / total) + '%', crossed / total > 0.3 && crossed / total < 0.6);
  chk('pv-moreless: 1000s never claim to cross (no thousands boundary in range)', (() => { for (let i = 0; i < 300; i++) { const q = skill('pv-moreless').gen(3); if (q.meta.step === 1000 && q.sig.endsWith('x')) return false; } return true; })());
  chk('as-add / as-sub: sig is the carry / exchange pattern, checked independently', (() => { for (const L of [1, 2, 3]) for (let i = 0; i < 400; i++) {
    const qa = skill('as-add').gen(L), pa = qa.prompt.replace(/,/g, '').match(/(\d+) \+ (\d+)/); if (qa.sig !== 'ad:' + carryIdx(Number(pa[1]), Number(pa[2])).join('')) return false;
    const qs = skill('as-sub').gen(L), ps = qs.prompt.replace(/,/g, '').match(/(\d+) − (\d+)/); const cols = borrowIdx(Number(ps[1]), Number(ps[2])); if (!qs.sig.startsWith('sb:' + cols.join(''))) return false;
  } return true; })());

  // ---- twins
  const test = (id, L) => {
    let bad = 0;
    for (let i = 0; i < 150; i++) { const q = skill(id).gen(L), t = S.twin(skill(id), q, L); if (t.prompt === q.prompt || t.sig !== q.sig || !M.check(t, t.answer) || t.skill === 'x') bad++; }
    chk(`twin ${id} level ${L}: a different question with the same structure`, bad === 0, bad);
  };
  [1, 2, 3].forEach((L) => { test('pv-moreless', L); test('as-add', L); test('as-sub', L); });
  chk('twin of "adding across a hundred" is also across a hundred, never a plain one like 586 + 10', (() => {
    for (let i = 0; i < 300; i++) { const q = skill('pv-moreless').gen(1); if (!q.sig.endsWith(':x')) continue; const t = S.twin(skill('pv-moreless'), q, 1); const m = t.meta; if (!t.sig.endsWith(':x') || Math.floor(m.base / (m.step * 10)) === Math.floor((m.more ? m.base + m.step : m.base - m.step) / (m.step * 10)) || t.meta.more !== q.meta.more) return false; } return true; })());
  let twinBad = 0;
  M.topics.forEach((t) => t.skills.forEach((k) => [1, 2, 3].forEach((L) => { for (let i = 0; i < 10; i++) { const q = k.gen(L), tw = S.twin(k, q, L); if (!tw || !tw.prompt || !M.check(tw, tw.answer)) twinBad++; } })));
  chk('twin works for all 50 skills at every level (valid, answerable question)', twinBad === 0, twinBad);
  const fake = { gen: () => ({ prompt: 'only one', answer: '1', kind: 'number' }) };
  const t0 = Date.now(); const ft = S.twin(fake, fake.gen(), 1);
  chk('twin of a skill that can only make one question still returns (no hang)', ft.prompt === 'only one' && Date.now() - t0 < 2000);

  // ---- worked steps
  const wk = (id, L, pred) => { for (let i = 0; i < 400; i++) { const q = skill(id).gen(L); if (!pred || pred(q)) return q; } return null; };
  const charts = (h) => (h.match(/class="pvc"/g) || []).length;
  let w = S.worked(wk('pv-moreless', 1, (q) => q.sig === 'ml:+10:x'));
  chk('worked 493 + 10 style: three steps, three charts, exchange explained', w && charts(w.html) === 3 && /10 tens/.test(plain(w.html)) && /swap/.test(plain(w.html)) && !w.keepExplain, w && plain(w.html));
  w = S.worked(wk('pv-moreless', 1, (q) => q.sig === 'ml:+10:-'));
  chk('worked 586 + 10 style: two steps, no exchange', w && charts(w.html) === 2 && !/swap/.test(plain(w.html)));
  w = S.worked(wk('pv-moreless', 1, (q) => q.sig === 'ml:-10:x'));
  chk('worked 503 - 10 style: swap a hundred for ten tens', w && /no tens to take away/.test(plain(w.html)) && charts(w.html) >= 3);
  let wBad = 0;
  for (const id of ['pv-moreless', 'as-add', 'as-sub']) for (const L of [1, 2, 3]) for (let i = 0; i < 200; i++) {
    const q = skill(id).gen(L), x = S.worked(q);
    if (!x || !x.html || /NaN|undefined|Infinity|\[object|null/.test(x.html) || charts(x.html) < 2) { wBad++; continue; }
    if (id === 'pv-moreless' && !plain(x.html).includes(String(q.answer))) wBad++;
  }
  chk('worked steps exist, are well formed and (for more/less) show the answer, for every generated question', wBad === 0, wBad);
  w = S.worked(wk('as-add', 1)); const sum = (plain(w.html).match(/(\d+) \+ (\d+) = (\d+) /) || []);
  chk('worked add: shows the first column that carries, with the right column total', w.keepExplain && sum.length && Number(sum[1]) + Number(sum[2]) === Number(sum[3]) && Number(sum[3]) >= 10, plain(w.html).slice(0, 160));
  w = S.worked(wk('as-sub', 1)); chk('worked subtract: shows the exchange and the new total for the column', w.keepExplain && /cannot take/.test(plain(w.html)) && /Swap 1/.test(plain(w.html)), plain(w.html).slice(0, 200));
  chk('worked steps are null for skills without them, and for junk', S.worked(skill('md-tables').gen(1)) === null && S.worked(null) === null && S.worked({}) === null && S.worked({ meta: { kind: 'nope' } }) === null);
  chk('worked: a missing exchange (no carry) degrades to nothing instead of throwing', S.worked({ meta: { kind: 'add', a: 11, b: 22 } }) === null && S.worked({ meta: { kind: 'sub', a: 55, b: 22 } }) === null);

  // ---- the chart
  const c13 = V.pvChart([13, 0, 0, 0, 0], { cols: [1, 0], over: [0] });
  chk('pvChart: 13 counters with ten grouped, and an accessible description', (c13.match(/class="disc d0"/g) || []).length === 13 && c13.includes('class="grp"') && c13.includes('aria-label="Place value chart: 0 tens, 13 ones"'), c13.slice(0, 160));
  const c4 = V.pvChart([3, 9, 4, 0, 0], {}); chk('pvChart: four columns by default, no group under ten, digits shown', (c4.match(/class="pvcell/g) || []).length === 4 && !c4.includes('class="grp"') && c4.includes('<b class="pvn">9</b>'));
  chk('pvChart: highlights the changed columns', (V.pvChart([0, 1, 0, 0, 0], { changed: [1] }).match(/pvcell chg/g) || []).length === 1);
})();

/* ---------- Reported questions (flags) ---------- */
(function flags() {
  const F = M.flags;
  chk('flags.plain: fractions, boxes, breaks, tags, entities', F.plain('What is <span class="frac"><span>3</span><span>8</span></span> of <b>24</b>?<br>Fill <span class="box"></span> &lt; &amp; &nbsp;x') === 'What is 3/8 of 24? Fill [ ] < & x', F.plain('What is <span class="frac"><span>3</span><span>8</span></span> of <b>24</b>?<br>Fill <span class="box"></span> &lt; &amp; &nbsp;x'));
  chk('flags.plain: copes with null/undefined/numbers', F.plain(null) === '' && F.plain(undefined) === '' && F.plain(5) === '5');
  chk('flags.visualKind', F.visualKind('<svg class="viz clock">') === 'clock' && F.visualKind('<svg class="viz bar-shape">') === 'bar-shape' && F.visualKind('<div class="picto"><table class="data">') === 'pictogram' && F.visualKind('<table class="data">') === 'table' && F.visualKind('') === '' && F.visualKind('<svg>') === 'picture');
  const q = { skill: 'ms-clock', kind: 'time', prompt: 'What time? <b>now</b>', answer: '4:35', explain: 'It is <b>4:35</b>.', visual: '<svg class="viz clock"></svg>' };
  const r = F.make({ q, uid: 'u1', topicTitle: 'Measurement', skillName: 'Telling the time', level: 2, given: '4:30', answered: true, reason: 'answer', note: '  clock hands look wrong  ', answerText: '4:35' });
  chk('flags.make: fields', r.skill === 'ms-clock' && r.topic === 'Measurement' && r.level === 2 && r.prompt === 'What time? now' && r.answer === '4:35' && r.given === '4:30' && r.answered && r.reason === 'answer' && r.note === 'clock hands look wrong' && r.visualKind === 'clock' && r.visual.includes('viz clock') && r.explain === 'It is 4:35.' && r.id, JSON.stringify(r));
  chk('flags.make: unknown reason becomes other, level clamped, junk level 0', F.make({ q, reason: 'nope', level: 99 }).reason === 'other' && F.make({ q, level: 99 }).level === 3 && F.make({ q, level: 'x' }).level === 0 && F.make({ q, level: -4 }).level === 0);
  const big = F.make({ q: Object.assign({}, q, { prompt: 'x'.repeat(5000), visual: '<svg>' + 'y'.repeat(F.MAX_VISUAL + 1) + '</svg>' }), note: 'n'.repeat(900) });
  chk('flags.make: long text and pictures are capped', big.prompt.length === 600 && big.visual === '' && big.note.length === 200 && big.visualKind === 'picture');
  chk('flags.make: control characters removed', !/[\u0000-\u0008]/.test(F.make({ q: { prompt: 'a\u0000b' }, note: 'c\u0001d' }).prompt + F.make({ q, note: 'c\u0001d' }).note));
  chk('flags.make: no typed answer is an empty string', F.make({ q, given: null }).given === '' && F.make({ q }).answered === false);
  // add / cap / dedupe
  let list = [];
  list = F.add(list, F.make({ q, uid: 'a', reason: 'answer' })); list = F.add(list, F.make({ q, uid: 'b' })); list = F.add(list, F.make({ q, uid: 'a', reason: 'unclear' }));
  chk('flags.add: flagging the same question again replaces the report', list.length === 2 && list[1].uid === 'a' && list[1].reason === 'unclear');
  for (let i = 0; i < 80; i++) list = F.add(list, F.make({ q, uid: 'q' + i }));
  chk('flags.add: only the newest ' + F.MAX + ' are kept', list.length === F.MAX && list[list.length - 1].uid === 'q79' && list[0].uid === 'q20');
  // sanitize untrusted
  chk('flags.sanitize: non-arrays and junk entries', F.sanitize(null).length === 0 && F.sanitize({}).length === 0 && F.sanitize('x').length === 0 && F.sanitize([1, null, 'a', [], {}]).length === 1);
  const dirty = F.sanitize([{ id: 'abc123', ts: 5, skill: 'ms-clock', prompt: '<img src=x onerror=alert(1)>', reason: 'answer', evil: 'x', __proto__: { polluted: true }, level: 7, visual: 5, answered: 'yes' }])[0];
  chk('flags.sanitize: whitelists fields, clamps, keeps a valid id, ignores bad types', dirty.id === 'abc123' && dirty.level === 3 && dirty.visual === '' && !('evil' in dirty) && dirty.answered === true && ({}).polluted === undefined && !/<img/.test(dirty.prompt), JSON.stringify(dirty));
  chk('flags.sanitize: a bad id is replaced', F.sanitize([{ id: '<script>', prompt: 'x' }])[0].id !== '<script>');
  chk('flags.sanitize: keeps at most ' + F.MAX, F.sanitize(Array.from({ length: 200 }, () => ({ prompt: 'x' }))).length === F.MAX);
  const m = F.merge([{ id: 'a', ts: 2 }, { id: 'b', ts: 1 }], [{ id: 'b', ts: 1 }, { id: 'c', ts: 3 }]);
  chk('flags.merge: no duplicate ids, oldest first', m.map((x) => x.id).join() === 'b,a,c', m.map((x) => x.id).join());
  const txt = F.toText([r, F.make({ q: Object.assign({}, q, { visual: '' }), reason: 'other' })], new Date(2026, 11, 2));
  chk('flags.toText: has what is needed to find and fix the question', txt.includes('2 reported questions') && txt.includes('2 December 2026') && txt.includes('skill id: ms-clock') && txt.includes('Telling the time') && txt.includes('level 2') && txt.includes('clock hands look wrong') && txt.includes('[picture: clock]') && txt.includes('Expected answer: 4:35') && txt.includes('She typed: 4:30') && txt.includes('(not yet answered)'), txt);
  chk('flags.toText: singular wording', F.toText([r], new Date()).includes('1 reported question ('));
})();

/* ---------- Backup and restore ---------- */
(function backup() {
  const B = M.backup, R = M.rewards;
  const full = () => ({
    name: 'Ella', skills: { 'md-tables': { lvl: 2, n: 9, c: 8, streak: 3, recent: [1, 1, 0, 1, 1, 1, 1, 1, 1] }, 'fr-equiv': { lvl: 1, n: 2, c: 0, streak: 0, recent: [0, 0] } },
    sessions: [{ ts: 1780000000000, label: 'Mixed practice', score: 7, total: 10 }, { ts: 1780000100000, label: 'Check-up: Fractions', score: 5, total: 12, diag: true }],
    mtc: { history: [{ ts: 1780000200000, mode: 'timed', focus: false, score: 18, total: 25 }], facts: { '7x8': { n: 3, c: 1, recent: [0, 1, 0] } } },
    term: 'spring', stars: 14, badges: { 'first-steps': 1780000000000, perfect: 1780000300000 }, days: { '2026-12-01': 2, '2026-12-02': 1 },
    diag: { skills: { 'fr-equiv': { status: 'gap', lvl: 1, ts: 1780000400000 }, 'fr-shaded': { status: 'strong', lvl: 3, ts: 1780000500000 } } },
  });
  const J = JSON.stringify;
  const a = B.sanitizeProfile(full());
  chk('backup: a good profile survives sanitising unchanged', J(a) === J(B.sanitizeProfile(a)) && a.name === 'Ella' && a.stars === 14 && a.skills['md-tables'].lvl === 2 && a.diag.skills['fr-equiv'].status === 'gap' && a.term === 'spring' && a.sessions[1].diag === true && a.mtc.facts['7x8'].n === 3 && a.days['2026-12-01'] === 2, J(a).slice(0, 200));
  // round trip through a file
  const file = B.stringify(B.make([a, B.sanitizeProfile({ name: 'Sam' })], M.flags.sanitize([{ prompt: 'q', reason: 'answer' }]), new Date(2026, 11, 2)));
  const back = B.parse(file);
  chk('backup: file round trip keeps learners and flags', back.ok && back.learners.length === 2 && J(back.learners[0]) === J(a) && back.learners[1].name === 'Sam' && back.flags.length === 1 && back.exported.startsWith('2026-12-0') && !back.truncated, back.error);
  // rejecting bad files
  const err = (t, frag) => { const r = B.parse(t); chk('backup.parse rejects: ' + frag, !r.ok && r.error.toLowerCase().includes(frag.toLowerCase()), J(r)); };
  err('', 'empty'); err('   \n', 'empty'); err('{nope', "couldn't be read"); err('[1,2]', "doesn't look like"); err('"hello"', "doesn't look like"); err('null', "doesn't look like");
  err(J({ format: 'something-else', version: 1, learners: [{}] }), "doesn't look like");
  err(J({ format: B.FORMAT, version: 0, learners: [{}] }), 'version'); err(J({ format: B.FORMAT, version: 'x', learners: [{}] }), 'version'); err(J({ format: B.FORMAT, version: 1.5, learners: [{}] }), 'version');
  err(J({ format: B.FORMAT, version: 2, learners: [{}] }), 'newer version');
  err(J({ format: B.FORMAT, version: 1 }), 'no learners'); err(J({ format: B.FORMAT, version: 1, learners: [] }), 'no learners'); err(J({ format: B.FORMAT, version: 1, learners: [1, 'a', null, []] }), 'no learners');
  err('x'.repeat(B.MAX_BYTES + 1), 'too big');
  // clamping and hostile values
  const h = B.sanitizeProfile({ name: '<img src=x onerror=alert(1)>' + 'z'.repeat(80), stars: 9e99, term: 'winter', skills: {
    'md-tables': { lvl: 99, n: -5, c: 50, streak: 1e9, recent: 'nope' }, 'pv-round': { lvl: '2', n: '10', c: '12', streak: -1, recent: [1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1] },
    'not-a-skill': { lvl: 2, n: 1, c: 1 }, '__proto__': { lvl: 3 }, 'constructor': { lvl: 3 }, 'as-add': 'x', 'as-sub': null, 'as-missing': [] },
    badges: { perfect: 'abc', 'on-fire': 5, 'made-up': 1, '__proto__': 1 }, days: { '2026-12-01': 99999, '2026-12-1': 3, '<b>': 1, 'x': 1 },
    diag: { skills: { 'fr-equiv': { status: 'evil', lvl: 2 }, 'fr-shaded': { status: 'secure', lvl: 9 }, 'bogus': { status: 'gap' } } },
    sessions: [null, 5, { label: 'x'.repeat(500), score: 99, total: 3, ts: 'soon' }], mtc: { history: [{ mode: 'weird', score: 500, total: 25 }, 'x'], facts: { '7x8': { n: 2, c: 9 }, '<x>': { n: 1 }, '7x88x': { n: 1 } } } });
  chk('backup.sanitize: name length capped, text kept as text', h.name.length === 30 && h.name.startsWith('<img'), h.name);
  chk('backup.sanitize: stars, term, levels, counts are clamped', h.stars === 1000000 && h.term === 'auto' && h.skills['md-tables'].lvl === 3 && h.skills['md-tables'].n === 0 && h.skills['md-tables'].c === 0 && h.skills['md-tables'].streak === 50 && J(h.skills['md-tables'].recent) === '[]', J(h.skills['md-tables']));
  chk('backup.sanitize: numeric strings are accepted, c <= n, recent is the last 10 bits, streak floor', h.skills['pv-round'].lvl === 2 && h.skills['pv-round'].n === 10 && h.skills['pv-round'].c === 10 && h.skills['pv-round'].streak === 0 && h.skills['pv-round'].recent.length === 10, J(h.skills['pv-round']));
  const sup = B.sanitizeProfile({ skills: { 'md-tables': { lvl: 1, n: 5, c: 3, sup: { n: 3, c: 9 } }, 'pv-round': { lvl: 1, n: 2, c: 1, sup: 'x' }, 'as-add': { lvl: 1, n: 1, c: 0, sup: { n: -4, c: 'a' } }, 'as-sub': { lvl: 1, n: 1, c: 1 } } });
  chk('backup.sanitize: supported-retry counts are kept, clamped (c <= n), and junk is dropped', J(sup.skills['md-tables'].sup) === '{"n":3,"c":3}' && !('sup' in sup.skills['pv-round']) && J(sup.skills['as-add'].sup) === '{"n":0,"c":0}' && !('sup' in sup.skills['as-sub']) && J(B.sanitizeProfile(sup)) === J(sup), J(sup.skills));
  chk('backup.sanitize: unknown skills and junk records dropped', Object.keys(h.skills).sort().join() === 'md-tables,pv-round', Object.keys(h.skills).join());
  chk('backup.sanitize: prototype pollution attempts have no effect', ({}).lvl === undefined && ({}).polluted === undefined && Object.getPrototypeOf(h.skills) === Object.prototype && !Object.keys(h.skills).includes('__proto__') && !Object.keys(h.skills).includes('constructor') && !Object.keys(h.badges).includes('__proto__'));
  chk('backup.sanitize: badges only known ids with numeric stamps', Object.keys(h.badges).sort().join() === 'on-fire,perfect' && h.badges['on-fire'] === 5 && h.badges.perfect === 0, J(h.badges));
  chk('backup.sanitize: days keep only well-formed dates, counts clamped', J(h.days) === J({ '2026-12-01': 1000 }), J(h.days));
  chk('backup.sanitize: check-up results need a real status, levels clamped', J(Object.keys(h.diag.skills)) === J(['fr-shaded']) && h.diag.skills['fr-shaded'].lvl === 3, J(h.diag));
  chk('backup.sanitize: sessions repaired (score <= total, label capped, junk dropped)', h.sessions.length === 1 && h.sessions[0].score === 3 && h.sessions[0].label.length === 80 && h.sessions[0].ts === 0, J(h.sessions));
  chk('backup.sanitize: tables-check history and facts repaired', h.mtc.history.length === 1 && h.mtc.history[0].mode === 'practice' && h.mtc.history[0].score === 25 && Object.keys(h.mtc.facts).join() === '7x8' && h.mtc.facts['7x8'].c === 2, J(h.mtc));
  chk('backup.sanitize: junk in place of a profile gives a clean empty one', J(B.sanitizeProfile(null)) === J(B.sanitizeProfile({})) && B.sanitizeProfile('x').name === null && B.sanitizeProfile([]).stars === 0 && B.sanitizeProfile({ name: 5 }).name === null);
  // a pollution payload through the whole parse path
  const evil = '{"format":"year4-maths-backup","version":1,"learners":[{"name":"x","__proto__":{"polluted":"yes"},"skills":{"__proto__":{"lvl":3}},"constructor":{"prototype":{"polluted":"yes"}}}],"flags":[{"__proto__":{"polluted":"yes"},"prompt":"p"}]}';
  const ev = B.parse(evil);
  chk('backup.parse: a prototype-pollution payload is harmless', ev.ok && ({}).polluted === undefined && Object.keys(ev.learners[0].skills).length === 0 && ev.flags.length === 1);
  const many = B.parse(J({ format: B.FORMAT, version: 1, learners: Array.from({ length: 30 }, (x, i) => ({ name: 'L' + i })) }));
  chk('backup.parse: at most ' + B.MAX_LEARNERS + ' learners, and says it was cut', many.ok && many.learners.length === B.MAX_LEARNERS && many.truncated);
  chk('backup.parse: missing flags is fine', B.parse(J({ format: B.FORMAT, version: 1, learners: [{ name: 'a' }] })).flags.length === 0);
  chk('backup.describe', J(B.describe(a)) === J({ name: 'Ella', stars: 14, skills: 2, checked: 0, rounds: 3 }), J(B.describe(a)));
  chk('backup.uniqueName', B.uniqueName('Ella', ['Sam']) === 'Ella' && B.uniqueName('Ella', ['ella']) === 'Ella (restored)' && B.uniqueName('Ella', ['Ella', 'Ella (restored)']) === 'Ella (restored 2)' && B.uniqueName(null, []) === null && B.uniqueName(null, ['Restored learner']) === 'Restored learner (restored)');
  chk('backup.make: shape', (() => { const m = B.make([a], [], new Date(2026, 0, 2)); return m.format === B.FORMAT && m.version === 1 && Array.isArray(m.learners) && typeof m.exported === 'string' && Array.isArray(m.flags); })());
  chk('backup: knows every badge id the app has (so none are lost on restore)', R.BADGES.every((b) => B.sanitizeProfile({ badges: { [b.id]: 5 } }).badges[b.id] === 5));
  chk('backup: knows every skill id the app has', M.topics.every((t) => t.skills.every((k) => B.sanitizeProfile({ skills: { [k.id]: { lvl: 2, n: 1, c: 1 } } }).skills[k.id])));
})();

/* ---------- Term scheme (added in a later commit) ---------- */
if (M.scheme) (function scheme() {
  const ids = new Set(); M.topics.forEach((t) => t.skills.forEach((s) => ids.add(s.id)));
  const covered = new Set();
  Object.keys(M.scheme.terms).forEach((k) => M.scheme.terms[k].skills.forEach((id) => { chk('scheme: skill exists ' + id, ids.has(id)); covered.add(id); }));
  ids.forEach((id) => chk('scheme: skill assigned to a term ' + id, covered.has(id)));
  chk('scheme: three terms', Object.keys(M.scheme.terms).length === 3);
  const d = (y, m, day) => new Date(y, m - 1, day);
  chk('scheme: Sept = autumn', M.scheme.termForDate(d(2026, 9, 10)) === 'autumn');
  chk('scheme: Dec = autumn', M.scheme.termForDate(d(2026, 12, 1)) === 'autumn');
  chk('scheme: Jan = spring', M.scheme.termForDate(d(2027, 1, 12)) === 'spring');
  chk('scheme: Mar = spring', M.scheme.termForDate(d(2027, 3, 20)) === 'spring');
  chk('scheme: May = summer', M.scheme.termForDate(d(2027, 5, 20)) === 'summer');
  chk('scheme: Jul = summer', M.scheme.termForDate(d(2027, 7, 5)) === 'summer');
  chk('scheme: Aug (holiday) = autumn next', M.scheme.termForDate(d(2027, 8, 15)) === 'autumn');
})();

/* ---------- Rewards (added in a later commit) ---------- */
if (M.rewards) (function rewards() {
  const R = M.rewards;
  const D = (y, m, d) => new Date(y, m - 1, d, 9, 0);
  const fresh = () => ({ skills: {}, sessions: [], mtc: { history: [], facts: {} }, days: {}, stars: 0, badges: {}, diag: { skills: {} } });
  chk('rewards: dayKey format', R.dayKey(D(2026, 3, 5)) === '2026-03-05');
  const days = (...ds) => { const o = {}; ds.forEach((d) => { o[R.dayKey(d)] = 1; }); return o; };
  const today = D(2026, 12, 10);
  chk('streak: none = 0', R.dayStreak({}, today) === 0);
  chk('streak: today only = 1', R.dayStreak(days(today), today) === 1);
  chk('streak: yesterday + today = 2', R.dayStreak(days(D(2026, 12, 9), today), today) === 2);
  chk('streak: yesterday only still alive = 1', R.dayStreak(days(D(2026, 12, 9)), today) === 1);
  chk('streak: two days ago only = 0', R.dayStreak(days(D(2026, 12, 8)), today) === 0);
  chk('streak: gap breaks it', R.dayStreak(days(D(2026, 12, 6), D(2026, 12, 7), D(2026, 12, 9), today), today) === 2);
  chk('streak: across month end', R.dayStreak(days(D(2026, 11, 29), D(2026, 11, 30), D(2026, 12, 1), D(2026, 12, 2)), D(2026, 12, 2)) === 4);
  chk('streak: across year end', R.dayStreak(days(D(2026, 12, 31), D(2027, 1, 1)), D(2027, 1, 1)) === 2);
  chk('streak: across clocks changing (UK spring forward)', R.dayStreak(days(D(2027, 3, 27), D(2027, 3, 28), D(2027, 3, 29)), D(2027, 3, 29)) === 3);
  const rd = R.recentDays(days(today), 7, today);
  chk('recentDays: 7 entries, last is today and on', rd.length === 7 && rd[6].today && rd[6].on && !rd[0].on);
  chk('stars: 3 for 90%+', R.starsFor(10, 10) === 3 && R.starsFor(9, 10) === 3 && R.starsFor(23, 25) === 3);
  chk('stars: 2 for 70-89%', R.starsFor(8, 10) === 2 && R.starsFor(7, 10) === 2 && R.starsFor(18, 25) === 2);
  chk('stars: at least 1 for finishing', R.starsFor(0, 10) === 1 && R.starsFor(5, 10) === 1);
  chk('badges: unique ids and complete definitions', new Set(R.BADGES.map((b) => b.id)).size === R.BADGES.length && R.BADGES.every((b) => b.icon && b.name && b.desc && typeof b.test === 'function'));
  // awarding
  let st = fresh();
  chk('badges: nothing before any session', R.evaluate(st, { kind: 'session', score: 0, total: 10 }).length === 0);
  st.sessions.push({ score: 6, total: 10 });
  let got = R.evaluate(st, { kind: 'session', score: 6, total: 10, best: 3 }).map((b) => b.id);
  chk('badges: first steps after first session', got.join() === 'first-steps', got.join());
  chk('badges: not awarded twice', R.evaluate(st, { kind: 'session', score: 6, total: 10 }).length === 0);
  got = R.evaluate(st, { kind: 'session', score: 10, total: 10, best: 10 }).map((b) => b.id);
  chk('badges: perfect + on fire', got.includes('perfect') && got.includes('on-fire'), got.join());
  st = fresh(); st.sessions.push({}); got = R.evaluate(st, { kind: 'session', score: 5, total: 5, best: 5 }).map((b) => b.id);
  chk('badges: perfect needs a proper-length round', !got.includes('perfect'));
  st = fresh(); st.sessions.push({}); st.days = days(D(2026, 12, 8), D(2026, 12, 9), new Date());
  const t0 = new Date(); st.days = days(new Date(t0.getTime() - 2 * 864e5), new Date(t0.getTime() - 864e5), t0);
  chk('badges: 3-day streak', R.evaluate(st, { kind: 'session', score: 5, total: 10 }).some((b) => b.id === 'streak-3'));
  st = fresh(); st.sessions.push({}); st.skills['md-tables'] = { lvl: 3, n: 8, c: 8, streak: 0, recent: [1, 1, 1, 1, 1, 1] };
  chk('badges: level climber', R.evaluate(st, { kind: 'session', score: 5, total: 10 }).some((b) => b.id === 'level-3'));
  st = fresh(); st.mtc.history.push({}); 
  chk('badges: mtc 20 needs timed, unfocused', R.evaluate(st, { kind: 'mtc', mode: 'practice', score: 25, total: 25 }).every((b) => b.id !== 'mtc-20' && b.id !== 'mtc-25'));
  chk('badges: mtc 20 / 25', (() => { const g = R.evaluate(st, { kind: 'mtc', mode: 'timed', score: 25, total: 25 }).map((b) => b.id); return g.includes('mtc-20') && g.includes('mtc-25'); })());
  st = fresh(); st.mtc.history.push({}); chk('badges: mtc 22 gets 20 but not 25', (() => { const g = R.evaluate(st, { kind: 'mtc', mode: 'timed', score: 22, total: 25 }).map((b) => b.id); return g.includes('mtc-20') && !g.includes('mtc-25'); })());
  st = fresh(); st.mtc.history.push({}); chk('badges: tricky-fact focus run does not earn mtc badges', R.evaluate(st, { kind: 'mtc', mode: 'timed', focus: true, score: 25, total: 25 }).every((b) => !b.id.startsWith('mtc')));
  st = fresh(); st.sessions.push({}); chk('badges: this term needs 7+', !R.evaluate(st, { kind: 'session', term: true, score: 6, total: 10 }).some((b) => b.id === 'term-keen') && R.evaluate(st, { kind: 'session', term: true, score: 7, total: 10 }).some((b) => b.id === 'term-keen'));
  st = fresh(); st.sessions.push({}); M.topics.forEach((t) => { st.skills[t.skills[0].id] = { lvl: 1, n: 1, c: 1, streak: 1, recent: [1] }; });
  chk('badges: explorer after trying every topic', R.evaluate(st, { kind: 'session', score: 5, total: 10 }).some((b) => b.id === 'explorer'));
  st = fresh(); st.sessions.push({}); M.topics[0].skills.forEach((k) => { st.skills[k.id] = { lvl: 2, n: 5, c: 5, streak: 0, recent: [1, 1, 1] }; });
  chk('badges: topic master', R.evaluate(st, { kind: 'session', score: 5, total: 10 }).some((b) => b.id === 'topic-master'));
  st = fresh(); st.sessions.push({}); st.stars = 25; chk('badges: star collector', R.evaluate(st, { kind: 'session', score: 5, total: 10 }).some((b) => b.id === 'stars-25'));
  st = fresh(); st.sessions.push({}); M.topics[1].skills.forEach((k) => { st.diag.skills[k.id] = { status: 'secure' }; });
  got = R.evaluate(st, { kind: 'diag', score: 5, total: 10 }).map((b) => b.id);
  chk('badges: gap finder after one full topic check-up, not detective', got.includes('checkup') && !got.includes('detective'), got.join());
  st = fresh(); st.sessions.push({}); M.topics.forEach((t) => t.skills.forEach((k) => { st.diag.skills[k.id] = { status: 'gap' }; }));
  chk('badges: detective after every topic', R.evaluate(st, { kind: 'diag', score: 5, total: 10 }).some((b) => b.id === 'detective'));
  st = fresh(); st.sessions.push({}); M.topics[0].skills.slice(0, 2).forEach((k) => { st.diag.skills[k.id] = { status: 'secure' }; });
  chk('badges: a partly finished check-up earns nothing', !R.evaluate(st, { kind: 'diag', score: 2, total: 4 }).some((b) => b.id === 'checkup'));
  st = fresh(); st.sessions.push({});
  chk('badges: bounce back needs a similar question got right after a mistake', !R.evaluate(st, { kind: 'session', score: 5, total: 10 }).some((b) => b.id === 'bounce') && !R.evaluate(st, { kind: 'session', score: 5, total: 10, recovered: 0 }).some((b) => b.id === 'bounce') && R.evaluate(st, { kind: 'session', score: 5, total: 10, recovered: 1 }).some((b) => b.id === 'bounce'));
  chk('skillStars: 0 untried, 3 needs level 3 + 80% recent', R.skillStars(undefined) === 0 && R.skillStars({ lvl: 3, n: 9, recent: [1, 1, 1, 1, 1, 0] }) === 3 && R.skillStars({ lvl: 3, n: 9, recent: [1, 0, 0, 1, 1, 0] }) === 2 && R.skillStars({ lvl: 1, n: 2, recent: [1, 1] }) === 1);
})();

console.log(failures ? `\n${failures} FAILURES` : '\nlogic tests passed ✔');
process.exit(failures ? 1 : 0);
