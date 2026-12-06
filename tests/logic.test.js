/* Run with:  node tests/logic.test.js
   Tests the pure logic modules: times tables check, term scheme, rewards. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f });
['core.js', 'visuals.js', 'support.js', 'skills-number.js', 'skills-other.js', 'mtc.js', 'diagnostic.js'].concat(fs.existsSync(path.join(dir, 'scheme.js')) ? ['scheme.js'] : [], fs.existsSync(path.join(dir, 'rewards.js')) ? ['rewards.js'] : [], ['avatar.js', 'flags.js', 'review.js', 'backup.js']).forEach(load);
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

/* ---------- Spaced review ---------- */
(function review() {
  const Rv = M.review;
  const lcg = (seed) => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const J = JSON.stringify;
  // ---- days
  chk('review.addDays: month end, year end, leap day', Rv.addDays('2026-12-31', 1) === '2027-01-01' && Rv.addDays('2026-11-30', 1) === '2026-12-01' && Rv.addDays('2028-02-28', 1) === '2028-02-29' && Rv.addDays('2028-02-29', 1) === '2028-03-01' && Rv.addDays('2027-02-28', 1) === '2027-03-01' && Rv.addDays('2026-12-01', -1) === '2026-11-30');
  chk('review.addDays: UK clock-change days do not skip or repeat a day', Rv.addDays('2027-03-27', 1) === '2027-03-28' && Rv.addDays('2027-03-28', 1) === '2027-03-29' && Rv.addDays('2027-10-30', 1) === '2027-10-31' && Rv.addDays('2027-10-31', 1) === '2027-11-01' && Rv.addDays('2027-03-20', 14) === '2027-04-03' && Rv.addDays('2027-10-01', 60) === '2027-11-30');
  chk('review.addDays and daysBetween agree for every day of two years (including clock changes)', (() => { let d = '2026-01-01'; for (let i = 0; i < 730; i++) { const nx = Rv.addDays(d, 1); if (Rv.daysBetween(d, nx) !== 1 || Rv.daysBetween(nx, d) !== -1) return false; d = nx; } return d === '2028-01-01'; })());
  chk('review.daysBetween', Rv.daysBetween('2026-12-01', '2026-12-08') === 7 && Rv.daysBetween('2026-12-08', '2026-12-01') === -7 && Rv.daysBetween('2026-12-01', '2026-12-01') === 0 && Rv.daysBetween('2026-01-01', '2027-01-01') === 365);
  chk('review.dayKey / isDay', Rv.dayKey(new Date(2026, 2, 5)) === '2026-03-05' && Rv.isDay('2026-03-05') && !Rv.isDay('2026-3-5') && !Rv.isDay(5) && !Rv.isDay(null) && !Rv.isDay('2026-03-05T00'));
  chk('review.intervalFor: 1, 7, 14, 60 days, then 120', [0, 1, 2, 3, 4, 5, 9].map(Rv.intervalFor).join() === '1,7,14,60,120,120,120');
  const rec = () => ({ lvl: 1, n: 4, c: 4, streak: 0, recent: [1, 1, 1, 1] });
  const recs = (...ids) => { const o = {}; ids.forEach((id) => { o[id] = rec(); }); return o; };
  // ---- entering the schedule
  let sk = recs('a'); let ev = Rv.evaluate(sk, { a: [1, 1] }, '2026-12-01');
  chk('review: two right first tries enter the schedule, due tomorrow', sk.a.rev && sk.a.rev.box === 0 && sk.a.rev.due === '2026-12-02' && sk.a.rev.last === '2026-12-01' && ev.length === 1 && ev[0].type === 'entered', J(sk.a.rev));
  sk = recs('a'); Rv.evaluate(sk, { a: [1, 0] }, '2026-12-01'); chk('review: 1 of 2 does not enter (below 75%)', !sk.a.rev);
  sk = recs('a'); Rv.evaluate(sk, { a: [1] }, '2026-12-01'); chk('review: a single answer never enters (needs 2 first tries)', !sk.a.rev);
  sk = recs('a'); Rv.evaluate(sk, { a: [1, 1, 1, 0] }, '2026-12-01'); chk('review: 3 of 4 (75%) enters', !!sk.a.rev);
  sk = recs('a'); Rv.evaluate(sk, { a: [0, 0] }, '2026-12-01'); chk('review: 0 of 2 does not enter', !sk.a.rev);
  sk = recs('a'); Rv.evaluate(sk, { a: [] }, '2026-12-01'); Rv.evaluate(sk, { zzz: [1, 1] }, '2026-12-01'); Rv.evaluate(sk, { a: 'x' }, '2026-12-01'); chk('review: empty, unknown or junk attempts are ignored', !sk.a.rev && !sk.zzz);
  // ---- the ladder over time
  sk = recs('a'); let day = '2026-12-01'; const seen = [];
  Rv.evaluate(sk, { a: [1, 1] }, day); seen.push(sk.a.rev.due);
  for (let i = 0; i < 5; i++) { day = sk.a.rev.due; const e = Rv.evaluate(sk, { a: [1, 1] }, day); seen.push(sk.a.rev.due); if (e[0].type !== 'promoted') seen.push('BAD'); }
  chk('review ladder: +1 day, +7, +14, +60, then +120 every time', J(seen) === J(['2026-12-02', '2026-12-09', '2026-12-23', '2027-02-21', '2027-06-21', '2027-10-19']), J(seen));
  chk('review ladder: box counts passes', sk.a.rev.box === 5);
  // ---- failing a review
  sk = recs('a'); sk.a.rev = { box: 2, due: '2026-12-10', last: '2026-11-26' }; ev = Rv.evaluate(sk, { a: [0, 1] }, '2026-12-10');
  chk('review: failing a due review drops a stage and brings it back tomorrow', sk.a.rev.box === 1 && sk.a.rev.due === '2026-12-11' && ev[0].type === 'demoted' && ev[0].from === 2, J(sk.a.rev));
  sk = recs('a'); sk.a.rev = { box: 0, due: '2026-12-10', last: '2026-12-09' }; Rv.evaluate(sk, { a: [0, 0] }, '2026-12-10');
  chk('review: failing at the first stage stays there, back tomorrow', sk.a.rev.box === 0 && sk.a.rev.due === '2026-12-11');
  // ---- practising when it is not due
  sk = recs('a'); sk.a.rev = { box: 1, due: '2026-12-20', last: '2026-12-13' }; Rv.evaluate(sk, { a: [1, 1, 1] }, '2026-12-15');
  chk('review: doing well early does NOT move it on (spacing needs time)', J(sk.a.rev) === J({ box: 1, due: '2026-12-20', last: '2026-12-13' }));
  Rv.evaluate(sk, { a: [1, 0] }, '2026-12-15'); chk('review: a middling early result changes nothing', sk.a.rev.box === 1 && sk.a.rev.due === '2026-12-20');
  ev = Rv.evaluate(sk, { a: [0, 0, 1] }, '2026-12-15');
  chk('review: doing badly early pulls it forward (a stage down, tomorrow)', sk.a.rev.box === 0 && sk.a.rev.due === '2026-12-16' && ev[0].type === 'pulled', J(sk.a.rev));
  sk = recs('a'); sk.a.rev = { box: 1, due: '2026-12-10', last: '2026-12-03' }; const before = J(sk.a);
  Rv.evaluate(sk, { a: [1] }, '2026-12-10'); chk('review: only one answer on a due skill leaves it still due', J(sk.a) === before);
  // ---- long absence: one step at a time
  sk = recs('a'); sk.a.rev = { box: 1, due: '2026-12-08', last: '2026-12-01' }; ev = Rv.evaluate(sk, { a: [1, 1] }, '2027-01-17');
  chk('review: a skill 40 days overdue moves up one stage only, from today', sk.a.rev.box === 2 && sk.a.rev.due === '2027-01-31' && ev[0].overdue === 40, J(sk.a.rev) + ev[0].overdue);
  // ---- what is due
  const many = { a: rec(), b: rec(), c: rec(), d: rec(), e: rec(), f: rec() };
  many.a.rev = { box: 2, due: '2026-12-01', last: '' }; many.b.rev = { box: 0, due: '2026-12-01', last: '' }; many.c.rev = { box: 1, due: '2026-11-20', last: '' };
  many.d.rev = { box: 0, due: '2026-12-02', last: '' }; many.e.rev = { box: 3, due: '2026-12-09', last: '' };
  chk('review.due: most overdue first, then shakiest, includes today, excludes the future', Rv.due(many, '2026-12-01').map((x) => x.id).join() === 'c,b,a' && Rv.due(many, '2026-12-01')[0].overdue === 11, Rv.due(many, '2026-12-01').map((x) => x.id).join());
  chk('review.upcoming: soonest first with days to go', Rv.upcoming(many, '2026-12-01').map((x) => x.id + ':' + x.inDays).join() === 'd:1,e:8');
  chk('review.summary', J(Rv.summary(many, '2026-12-01')) === J({ dueNow: 3, thisWeek: 1, scheduled: 5 }), J(Rv.summary(many, '2026-12-01')));
  chk('review.due: skills with no schedule or junk records are ignored', Rv.due({ a: { n: 1 }, b: null, c: undefined }, '2026-12-01').length === 0);
  // ---- spreading the load
  const ten = {}; for (let i = 0; i < 10; i++) ten['s' + i] = rec();
  const att = {}; Object.keys(ten).forEach((id) => { att[id] = [1, 1]; });
  Rv.evaluate(ten, att, '2026-12-01');
  const perDay = {}; Object.keys(ten).forEach((id) => { perDay[ten[id].rev.due] = (perDay[ten[id].rev.due] || 0) + 1; });
  chk('review: 10 skills entering at once are spread (at most 4 a day): ' + J(perDay), J(perDay) === J({ '2026-12-02': 4, '2026-12-03': 4, '2026-12-04': 2 }));
  const full = {}; ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q'].forEach((id, i) => { full[id] = rec(); full[id].rev = { box: 0, due: Rv.addDays('2026-12-02', Math.floor(i / 4)), last: '' }; });
  chk('review.place: a full day nudges later to the next day with room (within 3 days)', Rv.place(full, '2026-12-04', 'zz') === '2026-12-06' && Rv.place(full, '2026-12-05', 'zz') === '2026-12-06' && Rv.place(full, '2026-12-06', 'zz') === '2026-12-06', [Rv.place(full, '2026-12-04', 'zz'), Rv.place(full, '2026-12-05', 'zz')].join());
  chk('review.place: four full days in a row (02 to 05) leave it where it was, rather than pushing it further', Rv.place(full, '2026-12-02', 'zz') === '2026-12-02');
  const jam = {}; for (let i = 0; i < 16; i++) { jam['j' + i] = rec(); jam['j' + i].rev = { box: 0, due: Rv.addDays('2026-12-02', Math.floor(i / 4)), last: '' }; }
  chk('review.place: when every nearby day is full, the original day is used', Rv.place(jam, '2026-12-02', 'zz') === '2026-12-02' && Rv.place(jam, '2026-12-05', 'zz') === '2026-12-06' && Rv.place(jam, '2026-12-06', 'zz') === '2026-12-06');
  chk('review.place: a skill does not count itself when it is rescheduled', (() => { const o = {}; ['a', 'b', 'c', 'd'].forEach((id) => { o[id] = rec(); o[id].rev = { box: 0, due: '2026-12-02', last: '' }; }); return Rv.place(o, '2026-12-02', 'a') === '2026-12-02' && Rv.place(o, '2026-12-02', 'zz') === '2026-12-03'; })());
  // ---- Today's practice
  const ids = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10', 's11', 's12'];
  const skills = {}; ids.forEach((id) => { skills[id] = rec(); });
  ['s1', 's2', 's3', 's4', 's5'].forEach((id, i) => { skills[id].rev = { box: i % 2, due: Rv.addDays('2026-12-01', -i), last: '' }; });
  const planOf = (seed) => Rv.plan({ skills, today: '2026-12-01', termSkills: ['s8', 's9', 's10', 's11', 's12'], weak: ['s6', 's7'], all: ids, rng: lcg(seed) });
  let pl = planOf(1);
  const cnt = {}; pl.plan.forEach((x) => { cnt[x] = (cnt[x] || 0) + 1; });
  chk('review.plan: 10 questions', pl.plan.length === 10);
  chk('review.plan: says why each skill is there (review, weak, term)', pl.reviewIds.every((id) => pl.why[id] === 'review') && pl.why.s6 === 'weak' && pl.why.s7 === 'weak' && Object.keys(pl.why).length === new Set(pl.plan).size && pl.plan.every((id) => pl.why[id]), J(pl.why));
  const pvw = Rv.preview(pl, (id) => (id === 's6' ? '2026-11-29' : id === 's5' ? '2026-12-01' : null), '2026-12-01');
  chk('review.preview: one line per skill with its question count, reviews first then weak spots', pvw.length === new Set(pl.plan).size && pvw.reduce((a, x) => a + x.n, 0) === 10 && pvw[0].kind === 'review' && pvw.map((x) => x.kind).join() === pvw.map((x) => x.kind).sort((a, b) => ({ review: 0, weak: 1, term: 2, other: 3 }[a] - { review: 0, weak: 1, term: 2, other: 3 }[b])).join(), J(pvw));
  chk('review.preview: days since she last practised it (null when never)', pvw.find((x) => x.id === 's6').ago === 2 && pvw.find((x) => x.id === 's5').ago === 0 && pvw.find((x) => x.id === 's7').ago === null);
  chk('review.reason: plain words, and "this term" only when a term is in use', Rv.reason({ kind: 'weak', ago: 1 }, true) === 'You practised this yesterday. It was a bit tricky, so it gets another go.' && Rv.reason({ kind: 'term', ago: null }, true).includes('this term') && !Rv.reason({ kind: 'term', ago: null }, false).includes('this term') && Rv.reason({ kind: 'review', ago: 3 }, false).includes('3 days ago'));
  chk('review.plan: the 3 most overdue skills are reviewed, twice each', J(pl.reviewIds) === J(['s5', 's4', 's3']) && pl.reviewIds.every((id) => cnt[id] === 2), J(pl.reviewIds) + J(cnt));
  chk('review.plan: the other 4 slots come from weak spots first, then this term', cnt.s6 === 2 && cnt.s7 === 2 && !cnt.s1 && !cnt.s2, J(cnt));
  chk('review.plan: never the same skill twice in a row', (() => { for (let seed = 1; seed < 200; seed++) { const a = planOf(seed).plan; for (let i = 1; i < a.length; i++) if (a[i] === a[i - 1]) return false; } return true; })());
  chk('review.plan: the same seed gives the same plan, a different seed a different order', J(planOf(7).plan) === J(planOf(7).plan) && new Set([1, 2, 3, 4, 5, 6].map((x) => J(planOf(x).plan))).size > 1);
  const none = Rv.plan({ skills: recs('a', 'b'), today: '2026-12-01', termSkills: ['t1', 't2', 't3', 't4', 't5', 't6'], weak: ['w1'], all: ['t1', 't2', 't3', 't4', 't5', 't6', 'w1', 'x1'], rng: lcg(3) });
  chk('review.plan: with nothing due it is a mix of weak spots and this term, no reviews', none.plan.length === 10 && none.reviewIds.length === 0 && none.plan.includes('w1') && none.plan.every((x) => ['t1', 't2', 't3', 't4', 't5', 't6', 'w1'].includes(x)), J(none.plan));
  const tiny = Rv.plan({ skills: {}, today: '2026-12-01', termSkills: ['a'], weak: [], all: ['a', 'b'], rng: lcg(5) });
  chk('review.plan: with very few skills it repeats them to fill 10 (and does not hang)', tiny.plan.length === 10 && tiny.plan.every((x) => x === 'a' || x === 'b'));
  chk('review.plan: nothing to draw on gives an empty plan', Rv.plan({ skills: {}, today: '2026-12-01', all: [] }).plan.length === 0 && Rv.plan({ today: '2026-12-01' }).plan.length === 0);
  chk('review.plan: size can be changed', Rv.plan({ skills, today: '2026-12-01', termSkills: ids, all: ids, size: 6, rng: lcg(2) }).plan.length === 6);
  chk('review.plan: due skills that are not picked today are NOT used as filler (they wait, and the schedule only moves for labelled reviews)', (() => {
    for (let seed = 1; seed < 300; seed++) { const p = Rv.plan({ skills, today: '2026-12-01', termSkills: [], weak: [], all: ids, rng: lcg(seed) }); const c = new Set(p.plan); if (c.has('s1') || c.has('s2')) return false; if (p.plan.length !== 10 || p.reviewIds.join() !== 's5,s4,s3') return false; }
    for (let seed = 1; seed < 100; seed++) { const p = Rv.plan({ skills, today: '2026-12-01', termSkills: ['s1', 's2', 's8'], weak: ['s1'], all: ids, rng: lcg(seed) }); if (p.plan.includes('s1') || p.plan.includes('s2')) return false; }
    return true; })());
  chk('review.plan: if only due skills exist, it still fills the ten by repeating the reviews', (() => { const sk2 = {}; ['q1', 'q2', 'q3', 'q4'].forEach((id) => { sk2[id] = rec(); sk2[id].rev = { box: 0, due: '2026-11-30', last: '' }; }); const p = Rv.plan({ skills: sk2, today: '2026-12-01', all: ['q1', 'q2', 'q3', 'q4'], rng: lcg(2) }); return p.plan.length === 10 && !p.plan.includes('q4') && p.reviewIds.length === 3; })());
  chk('review.plan: a due skill is not also picked as a weak or term skill (no doubling up)', (() => { for (let seed = 1; seed < 100; seed++) { const p = Rv.plan({ skills, today: '2026-12-01', termSkills: ids, weak: ['s5', 's6'], all: ids, rng: lcg(seed) }); const c = {}; p.plan.forEach((x) => { c[x] = (c[x] || 0) + 1; }); if (Object.values(c).some((v) => v > 2)) return false; } return true; })());
  const il = Rv.interleave(['a', 'a', 'a', 'b'], lcg(1));
  chk('review.interleave: when adjacency cannot be avoided it still returns every question', il.slice().sort().join('') === 'aaab');
  chk('review.interleave: keeps the same questions, and avoids neighbours wherever it can', (() => { for (let seed = 1; seed < 300; seed++) { const src = ['a', 'a', 'b', 'b', 'c', 'c', 'd', 'd']; const o = Rv.interleave(src, lcg(seed)); if (o.slice().sort().join('') !== src.join('') || o.some((x, i) => i && x === o[i - 1])) return false; } return true; })());
  // ---- a whole simulated term: every day she does Today's practice and gets it right
  const sim = {}; ['x', 'y', 'z'].forEach((id) => { sim[id] = rec(); });
  let today = '2026-12-01'; Rv.evaluate(sim, { x: [1, 1], y: [1, 1], z: [1, 1] }, today);
  const log = { x: [], y: [], z: [] };
  for (let d = 1; d <= 130; d++) {
    today = Rv.addDays('2026-12-01', d);
    const due = Rv.due(sim, today).map((x) => x.id);
    if (!due.length) continue;
    const a = {}; due.slice(0, Rv.REVIEW_SKILLS).forEach((id) => { a[id] = [1, 1]; log[id].push(d); });
    Rv.evaluate(sim, a, today);
  }
  chk('review: three skills practised on day 0 come back on days 1, 8, 22, 82 and 202 (all on schedule): ' + J(log.x), J(log.x) === J([1, 8, 22, 82]) && J(log.y) === J([1, 8, 22, 82]) && J(log.z) === J([1, 8, 22, 82]));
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
  const rv = B.sanitizeProfile({ skills: { 'md-tables': { lvl: 1, n: 5, c: 3, rev: { box: 2, due: '2026-12-10', last: '2026-11-26' } }, 'pv-round': { lvl: 1, n: 2, c: 1, rev: { box: 99, due: '2026-12-10' } }, 'as-add': { lvl: 1, n: 1, c: 0, rev: { box: 1, due: 'tomorrow' } }, 'as-sub': { lvl: 1, n: 1, c: 1, rev: 'x' }, 'as-missing': { lvl: 1, n: 1, c: 1, rev: { box: -3, due: '2026-12-10', last: 'soon' } } } });
  chk('backup.sanitize: review schedules are kept, with the stage clamped; a bad or missing due date drops the schedule', J(rv.skills['md-tables'].rev) === '{"box":2,"due":"2026-12-10","last":"2026-11-26"}' && rv.skills['pv-round'].rev.box === 20 && !('rev' in rv.skills['as-add']) && !('rev' in rv.skills['as-sub']) && J(rv.skills['as-missing'].rev) === '{"box":0,"due":"2026-12-10","last":""}' && J(B.sanitizeProfile(rv)) === J(rv), J(rv.skills));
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
  chk('stars: 1 for half right or more, none below (random answers earn nothing)', R.starsFor(5, 10) === 1 && R.starsFor(6, 10) === 1 && R.starsFor(4, 10) === 0 && R.starsFor(0, 10) === 0 && R.starsFor(12, 25) === 0 && R.starsFor(13, 25) === 1 && R.starsFor(0, 0) === 0);
  chk('stars: earns() matches the floor', R.earns(5, 10) && !R.earns(4, 10) && !R.earns(0, 10) && !R.earns(0, 0));
  let st0 = fresh(); st0.sessions.push({ score: 0, total: 10 }); st0.mtc.history.push({ score: 3, total: 25 });
  chk('badges: a round answered at random is not a round finished (no First steps)', R.evaluate(st0, { kind: 'session', score: 0, total: 10 }).length === 0);
  st0.sessions.push({ score: 5, total: 10 });
  chk('badges: a round that earned a star is', R.evaluate(st0, { kind: 'session', score: 5, total: 10 }).map((b) => b.id).join() === 'first-steps');
  st0 = fresh(); st0.sessions.push({ diag: true, score: 1, total: 10 });
  chk('badges: a check-up counts however it went', R.evaluate(st0, { kind: 'diag', score: 1, total: 10 }).map((b) => b.id).includes('first-steps'));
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
  st = fresh(); st.sessions.push({ score: 6, total: 10 }); got = R.evaluate(st, { kind: 'session', score: 5, total: 5, best: 5 }).map((b) => b.id);
  chk('badges: perfect needs a proper-length round', !got.includes('perfect'));
  st = fresh(); st.sessions.push({ score: 6, total: 10 }); st.days = days(D(2026, 12, 8), D(2026, 12, 9), new Date());
  const t0 = new Date(); st.days = days(new Date(t0.getTime() - 2 * 864e5), new Date(t0.getTime() - 864e5), t0);
  chk('badges: 3-day streak', R.evaluate(st, { kind: 'session', score: 5, total: 10 }).some((b) => b.id === 'streak-3'));
  st = fresh(); st.sessions.push({ score: 6, total: 10 }); st.skills['md-tables'] = { lvl: 3, n: 8, c: 8, streak: 0, recent: [1, 1, 1, 1, 1, 1] };
  chk('badges: level climber', R.evaluate(st, { kind: 'session', score: 5, total: 10 }).some((b) => b.id === 'level-3'));
  st = fresh(); st.mtc.history.push({}); 
  chk('badges: mtc 20 needs timed, unfocused', R.evaluate(st, { kind: 'mtc', mode: 'practice', score: 25, total: 25 }).every((b) => b.id !== 'mtc-20' && b.id !== 'mtc-25'));
  chk('badges: mtc 20 / 25', (() => { const g = R.evaluate(st, { kind: 'mtc', mode: 'timed', score: 25, total: 25 }).map((b) => b.id); return g.includes('mtc-20') && g.includes('mtc-25'); })());
  st = fresh(); st.mtc.history.push({}); chk('badges: mtc 22 gets 20 but not 25', (() => { const g = R.evaluate(st, { kind: 'mtc', mode: 'timed', score: 22, total: 25 }).map((b) => b.id); return g.includes('mtc-20') && !g.includes('mtc-25'); })());
  st = fresh(); st.mtc.history.push({}); chk('badges: tricky-fact focus run does not earn mtc badges', R.evaluate(st, { kind: 'mtc', mode: 'timed', focus: true, score: 25, total: 25 }).every((b) => !b.id.startsWith('mtc')));
  st = fresh(); st.sessions.push({ score: 6, total: 10 }); chk('badges: this term needs 7+', !R.evaluate(st, { kind: 'session', term: true, score: 6, total: 10 }).some((b) => b.id === 'term-keen') && R.evaluate(st, { kind: 'session', term: true, score: 7, total: 10 }).some((b) => b.id === 'term-keen'));
  st = fresh(); st.sessions.push({ score: 6, total: 10 }); M.topics.forEach((t) => { st.skills[t.skills[0].id] = { lvl: 1, n: 1, c: 1, streak: 1, recent: [1] }; });
  chk('badges: explorer after trying every topic', R.evaluate(st, { kind: 'session', score: 5, total: 10 }).some((b) => b.id === 'explorer'));
  st = fresh(); st.sessions.push({ score: 6, total: 10 }); M.topics[0].skills.forEach((k) => { st.skills[k.id] = { lvl: 2, n: 5, c: 5, streak: 0, recent: [1, 1, 1] }; });
  chk('badges: topic master', R.evaluate(st, { kind: 'session', score: 5, total: 10 }).some((b) => b.id === 'topic-master'));
  st = fresh(); st.sessions.push({ score: 6, total: 10 }); st.stars = 25; chk('badges: star collector', R.evaluate(st, { kind: 'session', score: 5, total: 10 }).some((b) => b.id === 'stars-25'));
  st = fresh(); st.sessions.push({ score: 6, total: 10 }); M.topics[1].skills.forEach((k) => { st.diag.skills[k.id] = { status: 'secure' }; });
  got = R.evaluate(st, { kind: 'diag', score: 5, total: 10 }).map((b) => b.id);
  chk('badges: gap finder after one full topic check-up, not detective', got.includes('checkup') && !got.includes('detective'), got.join());
  st = fresh(); st.sessions.push({ score: 6, total: 10 }); M.topics.forEach((t) => t.skills.forEach((k) => { st.diag.skills[k.id] = { status: 'gap' }; }));
  chk('badges: detective after every topic', R.evaluate(st, { kind: 'diag', score: 5, total: 10 }).some((b) => b.id === 'detective'));
  st = fresh(); st.sessions.push({ score: 6, total: 10 }); M.topics[0].skills.slice(0, 2).forEach((k) => { st.diag.skills[k.id] = { status: 'secure' }; });
  chk('badges: a partly finished check-up earns nothing', !R.evaluate(st, { kind: 'diag', score: 2, total: 4 }).some((b) => b.id === 'checkup'));
  st = fresh(); st.sessions.push({ score: 6, total: 10 });
  chk('badges: bounce back needs a similar question got right after a mistake', !R.evaluate(st, { kind: 'session', score: 5, total: 10 }).some((b) => b.id === 'bounce') && !R.evaluate(st, { kind: 'session', score: 5, total: 10, recovered: 0 }).some((b) => b.id === 'bounce') && R.evaluate(st, { kind: 'session', score: 5, total: 10, recovered: 1 }).some((b) => b.id === 'bounce'));
  st = fresh(); st.sessions.push({ score: 6, total: 10 });
  chk('badges: long memory needs a review passed after two weeks or more', !R.evaluate(st, { kind: 'session', score: 5, total: 10 }).some((b) => b.id === 'long-memory') && !R.evaluate(st, { kind: 'session', score: 5, total: 10, longReview: false }).some((b) => b.id === 'long-memory') && R.evaluate(st, { kind: 'session', score: 5, total: 10, longReview: true }).some((b) => b.id === 'long-memory'));
  chk('skillStars: 0 untried, 3 needs level 3 + 80% recent', R.skillStars(undefined) === 0 && R.skillStars({ lvl: 3, n: 9, recent: [1, 1, 1, 1, 1, 0] }) === 3 && R.skillStars({ lvl: 3, n: 9, recent: [1, 0, 0, 1, 1, 0] }) === 2 && R.skillStars({ lvl: 1, n: 2, recent: [1, 1] }) === 1);
})();

/* ---------- Avatar and coins ---------- */
(function avatar() {
  const A = M.avatar, B = M.backup, J = JSON.stringify;
  const learner = (o) => A.fix(Object.assign({ stars: 0, avatar: undefined }, o || {}));
  // the shop itself
  chk('avatar: every item has a known slot, a unique id, a whole price and drawable art', A.ITEMS.every((it) => A.slot(it.slot) && Number.isInteger(it.price) && it.price >= 0 && typeof it.art === 'function') && new Set(A.ITEMS.map((i) => i.id)).size === A.ITEMS.length);
  chk('avatar: every slot has a free item to start with and something to buy', A.SLOTS.every((s) => A.itemsFor(s.id).some((i) => i.price > 0)) && ['top', 'bottoms', 'shoes', 'bg'].every((s) => A.itemsFor(s).some((i) => i.price === 0)));
  chk('avatar: a new learner wears only free things', Object.values(A.blank().worn).every((id) => id === null || A.item(id).price === 0));
  chk('avatar: the shop has room to grow (cheapest is within one round, dearest needs many)', Math.min.apply(null, A.ITEMS.filter((i) => i.price).map((i) => i.price)) <= 30 && Math.max.apply(null, A.ITEMS.map((i) => i.price)) >= 100);
  // drawing: every item and look draws, with no junk text
  A.ITEMS.forEach((it) => { const av = A.blank(); av.worn[it.slot] = it.id; const svg = A.render(av, { crop: it.slot }); chk('avatar: ' + it.id + ' draws', /^<svg[\s\S]*<\/svg>$/.test(svg) && !/undefined|NaN|\[object/.test(svg), svg.slice(0, 80)); });
  const looks = A.blank(); A.SKIN.forEach((s, i) => A.HAIR.forEach((h, j) => { looks.look = { skin: i, hair: j, style: 0, face: 0, body: 1 }; chk('avatar: look ' + i + '/' + j + ' draws', !/undefined|NaN/.test(A.render(looks))); }));
  // every hairstyle, face and body shape draws, with and without a hat, and the drawings differ from each other
  const seen = { style: new Set(), face: new Set(), body: new Set() };
  [['style', A.STYLES], ['face', A.FACES], ['body', A.BODIES]].forEach(([k, list]) => list.forEach((n, i) => [null, 'hat-crown'].forEach((hat) => {
    const av = A.blank(); av.look[k] = i; av.worn.hat = hat; const svg = A.render(av);
    chk('avatar: ' + k + ' ' + n + (hat ? ' with a hat' : '') + ' draws', /^<svg[\s\S]*<\/svg>$/.test(svg) && !/undefined|NaN|\[object/.test(svg), n);
    if (!hat) seen[k].add(svg);
  })));
  chk('avatar: every hairstyle, face and body shape looks different', seen.style.size === A.STYLES.length && seen.face.size === A.FACES.length && seen.body.size === A.BODIES.length, [seen.style.size, seen.face.size, seen.body.size].join());
  chk('avatar: nothing in the look options is labelled by gender', !/\b(boy|girl|male|female|man|woman|masculine|feminine)\b/i.test([].concat(A.STYLES, A.FACES, A.BODIES, A.SKIN.map((s) => s[1]), A.HAIR.map((s) => s[1])).join(' ')));
  const bun = A.blank(); bun.look.style = 4; const bunHat = A.blank(); bunHat.look.style = 4; bunHat.worn.hat = 'hat-cap';
  chk('avatar: tall hair (a bun) gives way to flat hair under a hat', A.render(bun).indexOf('cy="22" r="13"') !== -1 && A.render(bunHat).indexOf('cy="22" r="13"') === -1);
  chk('avatar: a decorative drawing is hidden from screen readers, a lone one is named', /aria-hidden="true"/.test(A.render(A.blank(), { hidden: true })) && /role="img" aria-label="Your character"/.test(A.render(A.blank())));
  const dressed = A.blank(); dressed.worn.hat = 'hat-crown';
  chk('avatar: the label says what she is wearing', /wearing Golden crown/.test(A.render(dressed)));
  // trousers, shorts and skirts
  const wearing = (id, skinIdx) => { const av = A.blank(); av.look.skin = skinIdx; av.worn.bottoms = id; return A.render(av); };
  const legSkin = (svg, skinIdx) => (svg.match(new RegExp('<rect x="\\d+" y="176" width="20" height="86" rx="7" fill="' + A.SKIN[skinIdx][0] + '"/>', 'g')) || []).length;
  chk('bottoms: there are trousers, shorts and skirts to buy, and jeans are free', A.itemsFor('bottoms').length >= 6 && A.item('bt-jeans').price === 0 && A.itemsFor('bottoms').some((i) => /skirt/i.test(i.name)) && A.itemsFor('bottoms').some((i) => /shorts/i.test(i.name)) && A.itemsFor('bottoms').some((i) => /trousers|joggers/i.test(i.name)));
  chk('bottoms: trousers cover the legs, shorts and skirts show them in her skin colour', legSkin(wearing('bt-black', 3), 3) === 0 && legSkin(wearing('bt-joggers', 3), 3) === 0 && legSkin(wearing('bt-shorts', 3), 3) === 2 && legSkin(wearing('bt-denim', 3), 3) === 2 && legSkin(wearing('bt-sparkle', 5), 5) === 2);
  chk('bottoms: every one draws on every body shape', A.itemsFor('bottoms').every((it) => A.BODIES.every((n, b) => { const av = A.blank(); av.look.body = b; av.worn.bottoms = it.id; return !/undefined|NaN/.test(A.render(av)); })));
  chk('bottoms: they can be bought, worn and swapped, but not taken off', (() => { const p = A.fix({ stars: 0, coins: 100, earned: 100 }); return A.buy(p, 'bt-denim').ok && p.avatar.worn.bottoms === 'bt-denim' && p.coins === 60 && A.wear(p, 'bt-jeans') && p.avatar.worn.bottoms === 'bt-jeans' && !A.takeOff(p, 'bottoms') && p.avatar.worn.bottoms === 'bt-jeans'; })());
  chk('bottoms: a save from before them is wearing jeans, and the label names what is worn', A.sanitize({ worn: { top: 'top-blue' } }).worn.bottoms === 'bt-jeans' && /wearing Tartan skirt/.test(A.render(Object.assign(A.blank(), { worn: Object.assign(A.blank().worn, { bottoms: 'bt-tartan' }) }))));
  // rooms: whole rooms for backgrounds
  (() => {
    const rooms = A.ITEMS.filter((i) => i.room), prices = rooms.map((i) => i.price);
    chk('rooms: six, all backgrounds, 80 to 120 coins', rooms.length === 6 && rooms.every((i) => i.slot === 'bg' && i.price >= 80 && i.price <= 120) && Math.min(...prices) === 80 && Math.max(...prices) === 120, rooms.map((i) => i.name + ' ' + i.price));
    chk('rooms: they are sold in the Backgrounds tab, with the sky and meadow', rooms.every((i) => A.tabFor(i) === 'bg') && rooms.every((i) => A.itemsFor('bg').includes(i)));
    chk('rooms: they are bought and worn like any background, and replace the sky', (() => { const p = A.fix({ stars: 0, coins: 100, earned: 100 }); return A.buy(p, 'bg-room-bedroom').ok && p.avatar.worn.bg === 'bg-room-bedroom' && p.coins === 20 && A.wear(p, 'bg-sky') && p.avatar.worn.bg === 'bg-sky' && A.wear(p, 'bg-room-bedroom'); })());
    chk('rooms: a saved one is kept only if she owns it', A.sanitize({ worn: { bg: 'bg-room-castle' } }).worn.bg === 'bg-sky' && A.sanitize({ owned: ['bg-room-castle'], worn: { bg: 'bg-room-castle' } }).worn.bg === 'bg-room-castle');
    chk('rooms: they draw behind her on every body shape, and with a pet and a hat, with no junk text', rooms.every((it) => A.BODIES.every((n, b) => { const av = A.blank(); av.look.body = b; av.worn.bg = it.id; av.worn.pet = 'pet-puppy'; av.worn.hat = 'hat-crown'; const svg = A.render(av); return !/undefined|NaN|\[object/.test(svg) && svg.indexOf(it.art().slice(0, 40)) !== -1; })));
    chk('rooms: the description names the room', /wearing Spaceship/.test((() => { const av = A.blank(); av.worn.bg = 'bg-room-spaceship'; return A.render(av); })()));
    chk('rooms: the floor starts at y 232 so her feet stand on it', rooms.every((it) => /y="23\d(\.\d+)?"|y="228"|y="230"/.test(it.art())));
    chk('rooms: they can be a saving goal', (() => { const p = A.fix({ stars: 0, coins: 20, earned: 20 }); return A.setGoal(p, 'bg-room-castle').ok && A.goalInfo(p).need === 100; })());
  })();
  // pets: one at a time, beside her right foot
  (() => {
    const pets = A.itemsFor('pet');
    chk('pets: six, all for sale, cheapest 40 and dearest 90', pets.length === 6 && pets.every((i) => i.price >= 40 && i.price <= 90 && i.slot === 'pet') && Math.min(...pets.map((i) => i.price)) === 40 && Math.max(...pets.map((i) => i.price)) === 90, pets.map((i) => i.name));
    chk('pets: a pet slot that can be emptied, and a new learner has none', A.slot('pet').optional === true && A.blank().worn.pet === null && A.SLOTS.some((s) => s.id === 'pet'));
    chk('pets: buying one has her bring it along, and a second replaces the first', (() => { const p = A.fix({ stars: 0, coins: 500, earned: 500 }); return A.buy(p, 'pet-puppy').ok && p.avatar.worn.pet === 'pet-puppy' && A.buy(p, 'pet-bunny').ok && p.avatar.worn.pet === 'pet-bunny' && p.avatar.owned.includes('pet-puppy') && A.wear(p, 'pet-puppy') && p.avatar.worn.pet === 'pet-puppy'; })());
    chk('pets: they can be sent home', (() => { const p = A.fix({ stars: 0, coins: 500, earned: 500 }); A.buy(p, 'pet-kitten'); return A.takeOff(p, 'pet') !== false && p.avatar.worn.pet === null && p.avatar.owned.includes('pet-kitten'); })());
    chk('pets: she cannot bring one she does not own (a saved or imported file cannot give one away)', A.sanitize({ worn: { pet: 'pet-dragon' } }).worn.pet === null && A.sanitize({ owned: ['pet-dragon'], worn: { pet: 'pet-dragon' } }).worn.pet === 'pet-dragon' && A.sanitize({ owned: ['pet-dragon'], worn: { hat: 'pet-dragon' } }).worn.hat === null);
    chk('pets: a save from before pets has none', A.fix({ stars: 0, avatar: { look: {}, owned: [], worn: { hat: null } } }).avatar.worn.pet === null);
    chk('pets: they draw, with the pet named in the picture description', pets.every((it) => { const av = A.blank(); av.owned = [it.id]; av.worn.pet = it.id; const svg = A.render(av); return /^<svg[\s\S]*<\/svg>$/.test(svg) && !/undefined|NaN|\[object/.test(svg) && svg.includes('with a ' + it.name.toLowerCase()); }));
    chk('pets: they draw on every body shape and beside every kind of clothes, and show in their own thumbnail', pets.every((it) => A.BODIES.every((n, b) => { const av = A.blank(); av.look.body = b; av.worn.pet = it.id; av.worn.bottoms = 'bt-denim'; return !/undefined|NaN|\[object/.test(A.render(av)) && /viewBox="100 168 100 110"/.test(A.render(av, { crop: 'pet' })); })));
    chk('pets: the description lists clothes then the pet', (() => { const av = A.blank(); av.worn.hat = 'hat-crown'; av.worn.pet = 'pet-hamster'; return /wearing Golden crown and with a hamster/.test(A.render(av)); })());
    chk('pets: they can be a saving goal', (() => { const p = A.fix({ stars: 0, coins: 5, earned: 5 }); return A.setGoal(p, 'pet-dragon').ok && A.goalInfo(p).item.name === 'Baby dragon' && A.tabFor(A.item('pet-dragon')) === 'pet'; })());
  })();
  // seasonal items: for sale all year in their own tab, highlighted in their months
  (() => {
    const seasonal = A.seasonal(), ids = A.SEASONS.map((x) => x.id);
    chk('seasonal: there are items for every season, two each', ids.every((id) => seasonal.filter((i) => i.season === id).length === 2), ids.map((id) => seasonal.filter((i) => i.season === id).length));
    chk('seasonal: every one belongs to a known season and costs coins', seasonal.every((i) => ids.includes(i.season) && i.price > 0));
    chk('seasonal: they are bought in the Seasonal tab, not in the slot tabs', seasonal.every((i) => A.tabFor(i) === 'season') && A.ITEMS.filter((i) => !i.season).every((i) => A.tabFor(i) === i.slot) && A.SLOTS.every((sl) => A.itemsFor(sl.id).every((i) => !i.season)));
    chk('seasonal: ones she owns are listed in their slot too, so she can swap them', (() => { const p = A.fix({ stars: 0, coins: 500, earned: 500 }); A.buy(p, 'hat-santa'); return A.itemsFor('hat', p.avatar).some((i) => i.id === 'hat-santa') && !A.itemsFor('hat', A.blank()).some((i) => i.id === 'hat-santa') && !A.itemsFor('top', p.avatar).some((i) => i.id === 'top-jumper'); })());
    chk('seasonal: buying and wearing one works like anything else', (() => { const p = A.fix({ stars: 0, coins: 100, earned: 100 }); return A.buy(p, 'bg-snow').ok && p.avatar.worn.bg === 'bg-snow' && p.coins === 40 && A.buy(p, 'bg-snow').reason === 'owned'; })());
    chk('seasonal: a saved one survives sanitising, and it can be a saving goal', (() => { const a = A.sanitize({ owned: ['hat-witch'], worn: { hat: 'hat-witch' }, goal: 'top-jumper' }); return a.worn.hat === 'hat-witch' && a.goal === 'top-jumper'; })());
    const d = (m) => new Date(2026, m - 1, 15);
    chk('seasonal: in season in their own months', A.inSeason('christmas', d(12)) && A.inSeason('halloween', d(10)) && A.inSeason('winter', d(1)) && A.inSeason('winter', d(12)) && A.inSeason('summer', d(7)) && A.inSeason('easter', d(4)) && A.inSeason('spring', d(5)) && A.inSeason('autumn', d(11)));
    chk('seasonal: and not out of them', !A.inSeason('christmas', d(7)) && !A.inSeason('halloween', d(11)) && !A.inSeason('summer', d(12)) && !A.inSeason('easter', d(9)) && !A.inSeason('nope', d(1)));
    chk('seasonal: every month of the year has at least one season on', Array.from({ length: 12 }, (_, i) => ids.some((id) => A.inSeason(id, d(i + 1)))).every(Boolean));
    chk('seasonal: they all draw on every body shape, with no junk text', seasonal.every((it) => A.BODIES.every((n, b) => { const av = A.blank(); av.look.body = b; av.worn[it.slot] = it.id; return !/undefined|NaN|\[object/.test(A.render(av)); })));
  })();
  // saving goals: one thing to save up for, only a reminder and a bar
  (() => {
    const crown = A.item('hat-crown'), cap = A.item('hat-cap');
    const pl = (coins, goal) => { const p = A.fix({ stars: 0, coins, earned: coins }); if (goal) p.avatar.goal = goal; return p; };
    chk('goal: a new learner has none', A.blank().goal === null && A.goalInfo(pl(50)) === null);
    chk('goal: it can be set on something she does not own, and not on a free item or a made-up one', (() => { const p = pl(0); return A.setGoal(p, 'hat-crown').ok && p.avatar.goal === 'hat-crown' && !A.setGoal(p, 'top-blue').ok && !A.setGoal(p, 'nope').ok && p.avatar.goal === 'hat-crown'; })());
    chk('goal: not on something she already owns', (() => { const p = pl(500); A.buy(p, 'hat-cap'); return A.setGoal(p, 'hat-cap').reason === 'owned'; })());
    chk('goal: progress is her coins out of the price, capped at the price', (() => { const g = A.goalInfo(pl(20, 'hat-crown')); return g.item === crown && g.price === crown.price && g.have === 20 && g.need === crown.price - 20 && g.pct === Math.floor(2000 / crown.price) && !g.ready; })());
    chk('goal: with enough coins it is ready, full, and nothing is still needed', (() => { const g = A.goalInfo(pl(crown.price + 40, 'hat-crown')); return g.ready && g.have === crown.price && g.need === 0 && g.pct === 100; })());
    chk('goal: no coins are set aside: spending elsewhere just lowers the bar', (() => { const p = pl(100, 'hat-crown'); A.buy(p, 'hat-cap'); return p.coins === 100 - cap.price && A.goalInfo(p).have === p.coins && p.avatar.goal === 'hat-crown'; })());
    chk('goal: buying the goal clears it', (() => { const p = pl(crown.price, 'hat-crown'); return A.buy(p, 'hat-crown').ok && p.avatar.goal === null && A.goalInfo(p) === null; })());
    chk('goal: a failed purchase keeps it', (() => { const p = pl(5, 'hat-crown'); return !A.buy(p, 'hat-crown').ok && p.avatar.goal === 'hat-crown'; })());
    chk('goal: it can be cleared', (() => { const p = pl(5, 'hat-crown'); A.clearGoal(p); return p.avatar.goal === null; })());
    chk('goal: a saved goal that is not valid (unknown, free, owned, wrong type) is dropped', [{ goal: 'nope' }, { goal: 'top-blue' }, { goal: 7 }, { goal: { id: 1 } }, { goal: ['hat-crown'] }, { owned: ['hat-crown'], goal: 'hat-crown' }].every((r) => A.sanitize(r).goal === null) && A.sanitize({ goal: 'hat-crown' }).goal === 'hat-crown');
    chk('goal: it survives a save and a backup', (() => { const p = pl(5, 'hat-crown'); return A.sanitize(JSON.parse(J(p.avatar))).goal === 'hat-crown'; })());
    chk('goal: a save from before goals has none', A.fix({ stars: 0, avatar: { look: {}, owned: [], worn: {} } }).avatar.goal === null);
  })();
  // coins
  const c = (o) => A.coinsFor(o).total;
  chk('coins: 10, 15 and 20 for 1, 2 and 3 stars', c({ stars: 1 }) === 10 && c({ stars: 2 }) === 15 && c({ stars: 3 }) === 20);
  chk('coins: bonuses for a badge each, bouncing back, and the first round of a streak day', c({ stars: 2, badges: 2 }) === 35 && c({ stars: 2, recovered: 1 }) === 20 && c({ stars: 2, firstToday: true, streak: 3 }) === 20 && c({ stars: 2, firstToday: true, streak: 1 }) === 15 && c({ stars: 2, firstToday: false, streak: 5 }) === 15);
  chk('coins: the parts add up to the total and say why', (() => { const r = A.coinsFor({ stars: 3, badges: 1, recovered: 1, firstToday: true, streak: 2 }); return r.parts.reduce((a, p) => a + p.coins, 0) === r.total && r.parts.every((p) => p.label && p.coins > 0); })());
  chk('coins: an odd star count is kept in range', c({ stars: 9 }) === 20 && c({ stars: 1.4 }) === 10);
  chk('coins: no stars (under half right) means no coins at all, bonuses included', c({ stars: 0 }) === 0 && c({}) === 0 && c({ stars: 0, badges: 2, recovered: 1, firstToday: true, streak: 5 }) === 0 && A.coinsFor({ stars: 0 }).parts.length === 0);
  // earlier stars carry over once
  const old = learner({ stars: 14 });
  chk('coins: a save from before the shop starts with coins for its stars, and earned matches', old.coins === 112 && old.earned === 112 && old.avatar.worn.top === 'top-blue');
  const again = A.fix(JSON.parse(J(Object.assign({}, old, { coins: 5, earned: 112 }))));
  chk('coins: starting coins are given once (a save that already has coins keeps them)', again.coins === 5 && again.earned === 112);
  chk('coins: a new learner with no stars starts with none', learner({ stars: 0 }).coins === 0);
  // buying
  let p = learner({ stars: 0, coins: 40, earned: 40 });
  chk('shop: cannot buy without enough coins, and nothing changes', (() => { const r = A.buy(p, 'hat-crown'); return !r.ok && r.reason === 'short' && r.need === 80 && p.coins === 40 && !p.avatar.owned.length; })());
  chk('shop: buying takes the coins, adds it to what she owns and wears it', (() => { const r = A.buy(p, 'hat-cap'); return r.ok && p.coins === 10 && p.avatar.owned.join() === 'hat-cap' && p.avatar.worn.hat === 'hat-cap' && p.earned === 40; })());
  chk('shop: cannot buy the same thing twice or a free thing, or something that does not exist', !A.buy(p, 'hat-cap').ok && p.coins === 10 && A.buy(p, 'top-blue').reason === 'owned' && A.buy(p, 'nope').reason === 'unknown' && A.buy(p, '__proto__').reason === 'unknown');
  chk('shop: spent adds up what she bought', A.spent(p.avatar) === 30);
  chk('shop: swapping within a slot, and taking a hat off', (() => { A.award(p, 100); A.buy(p, 'hat-bow'); const bow = p.avatar.worn.hat === 'hat-bow'; A.wear(p, 'hat-cap'); const cap = p.avatar.worn.hat === 'hat-cap'; return bow && cap && A.takeOff(p, 'hat') && p.avatar.worn.hat === null; })());
  chk('shop: tops, shoes and backgrounds cannot be taken off, only swapped', !A.takeOff(p, 'top') && !A.takeOff(p, 'shoes') && !A.takeOff(p, 'bg') && p.avatar.worn.top === 'top-blue');
  chk('shop: cannot wear what she does not own', !A.wear(p, 'hat-crown') && p.avatar.worn.hat === null);
  // untrusted data
  const evil = A.sanitize({ look: { skin: 99, hair: -4, style: 99, face: -1, body: 'x' }, owned: ['hat-crown', 'hat-crown', 'top-blue', 'nope', 7, null, '__proto__'], worn: { hat: 'hat-cap', top: 'hat-crown', bottoms: 'top-red', shoes: 'sh-gold', bg: 'bg-night', glasses: 'gl-sun', extra: 'x' } });
  chk('avatar.sanitize: look clamped, unknown and duplicate items dropped, free items not "owned"', evil.look.skin === 5 && evil.look.hair === 0 && evil.look.style === 9 && evil.look.face === 0 && evil.look.body === 1 && evil.owned.join() === 'hat-crown', J(evil));
  chk('avatar.sanitize: a look saved before hairstyles existed keeps its colours and gets the default style', (() => { const o = A.sanitize({ look: { skin: 3, hair: 4 } }).look; return o.skin === 3 && o.hair === 4 && o.style === 0 && o.face === 0 && o.body === 1; })());
  chk('avatar.sanitize: only owned items in the right slot are worn', evil.worn.hat === null && evil.worn.top === 'top-blue' && evil.worn.bottoms === 'bt-jeans' && evil.worn.shoes === 'sh-train' && evil.worn.bg === 'bg-sky' && evil.worn.glasses === null && !('extra' in evil.worn), J(evil.worn));
  chk('avatar.sanitize: junk gives a fresh character', J(A.sanitize('x')) === J(A.blank()) && J(A.sanitize(null)) === J(A.blank()) && J(A.sanitize([1])) === J(A.blank()));
  // backup keeps it all
  const prof = B.sanitizeProfile({ name: 'Raya', stars: 20, coins: 55, earned: 300, avatar: { look: { skin: 3, hair: 4 }, owned: ['hat-crown', 'top-hero'], worn: { hat: 'hat-crown', top: 'top-hero' } } });
  chk('backup: coins, earned and the character survive', prof.coins === 55 && prof.earned === 300 && prof.avatar.look.skin === 3 && prof.avatar.worn.hat === 'hat-crown' && prof.avatar.owned.length === 2, J(prof.avatar));
  chk('backup: a round trip through the file changes nothing', (() => { const r = B.parse(B.stringify(B.make([prof], [], new Date(2026, 11, 2)))); return r.ok && J(r.learners[0]) === J(prof) && J(B.sanitizeProfile(prof)) === J(prof); })());
  const oldFile = B.sanitizeProfile({ name: 'Mia', stars: 10 });
  chk('backup: a file from before the shop gets starting coins for its stars', oldFile.coins === 80 && oldFile.earned === 80 && oldFile.avatar.worn.top === 'top-blue');
  const big = B.sanitizeProfile({ name: 'X', coins: 9e99, earned: -5, avatar: { worn: { hat: 'hat-crown' } } });
  chk('backup: silly coin numbers are clamped and earned is never below what is saved', big.coins === 10000000 && big.earned >= big.coins && big.avatar.worn.hat === null, J([big.coins, big.earned]));
  chk('backup: earned never lags the coins in the bank', B.sanitizeProfile({ stars: 0, coins: 50, earned: 10 }).earned === 50);
})();

/* ---------- Times tables map and the 2-minute go ---------- */
(function tablesMap() {
  const T = M.mtc, B = M.backup;
  const rec = (facts, key, oks, ms) => oks.forEach((ok, i) => T.record(facts, key, ok, ms == null ? undefined : Array.isArray(ms) ? ms[i] : ms));
  let facts = {};
  chk('map: a fact never answered is not yet', T.band(facts, '7x8') === 'new');
  rec(facts, '7x8', [false, false], 1000);
  chk('map: wrong answers never colour a square, however quick', T.band(facts, '7x8') === 'new' && !facts['7x8'].t, JSON.stringify(facts['7x8']));
  rec(facts, '7x8', [true], 2000);
  chk('map: a right answer in 2s is fast', T.band(facts, '7x8') === 'fast');
  rec(facts, '7x8', [false], 500);
  chk('map: a wrong answer afterwards leaves the colour alone', T.band(facts, '7x8') === 'fast' && facts['7x8'].t.length === 1);
  rec(facts, '3x4', [true], 4500); chk('map: 4.5s is good', T.band(facts, '3x4') === 'good');
  rec(facts, '3x6', [true], 9000); chk('map: 9s is still getting quicker', T.band(facts, '3x6') === 'slow');
  rec(facts, '3x9', [true], 3000); chk('map: exactly 3s is fast', T.band(facts, '3x9') === 'fast');
  rec(facts, '3x12', [true], 6000); chk('map: exactly 6s is good', T.band(facts, '3x12') === 'good');
  rec(facts, '2x2', [true], 10); chk('map: a mashed key is not faster than 0.3s', facts['2x2'].t[0] === T.TIME_MIN);
  rec(facts, '2x3', [true], 600000); chk('map: a very long wait is capped, so it counts as slow and no worse', facts['2x3'].t[0] === T.TIME_MAX && T.band(facts, '2x3') === 'slow');
  rec(facts, '4x4', [true, true, true, true, true, true, true], [9000, 9000, 9000, 9000, 1000, 1000, 1000]);
  chk('map: only the last 5 times are kept, and the last 3 decide', facts['4x4'].t.length === 5 && T.band(facts, '4x4') === 'fast', JSON.stringify(facts['4x4'].t));
  rec(facts, '5x5', [true], undefined); chk('map: a right answer from before times were kept is "getting quicker" until she answers again', T.band(facts, '5x5') === 'slow');
  chk('map: T.record without a time still counts the answer', facts['5x5'].n === 1 && facts['5x5'].c === 1 && !facts['5x5'].t);
  chk('map: 11 tables x 11 = 121 squares and 66 facts', T.counts({}).new === 121 && T.allKeys().length === 66);
  const cs = T.counts(facts); chk('map: counts add up to 121', cs.new + cs.slow + cs.good + cs.fast === 121);

  // the go: never the same fact twice running, only 2..12, mostly facts she is still learning
  let last = null, bad = 0;
  for (let i = 0; i < 2000; i++) { const q = T.nextGo({}, last); if (q.key === last || q.a < 2 || q.a > 12 || q.b < 2 || q.b > 12 || q.answer !== q.a * q.b || T.key(q.a, q.b) !== q.key) bad++; last = q.key; }
  chk('go: never repeats the previous fact, stays in 2..12 with right answers', bad === 0, bad);
  // a brand-new learner meets the easy tables first
  const first = new Set(); for (let i = 0; i < 400; i++) { const q = T.nextGo({}, null); first.add(q.key); }
  chk('go: a new learner is not thrown at the hardest facts first', !first.has('12x12') && !first.has('7x8') && !first.has('8x9') && first.has('2x2'), [...first].sort().join(' '));
  // with everything known except a few facts, the go leans on those
  const known = {}; T.allKeys().forEach((k) => rec(known, k, [true, true, true], 1500));
  rec(known, '6x7', [false, false, false]); delete known['6x7'].t; known['6x7'].c = 0; // never right
  rec(known, '7x8', [true], 9000); known['7x8'].t = [9000, 9000, 9000]; // slow
  let hits = 0, N = 3000; last = null;
  for (let i = 0; i < N; i++) { const q = T.nextGo(known, last); if (q.key === '6x7' || q.key === '7x8') hits++; last = q.key; }
  chk('go: mostly the facts she is still learning, a few known ones as well', hits / N > 0.6 && hits / N < 0.95, hits / N);
  // every fact known: it still asks (from the known ones)
  const all = {}; T.allKeys().forEach((k) => rec(all, k, [true, true, true], 1500));
  chk('go: when everything is known it still asks something', T.nextGo(all, null).answer > 0);
  // a fact she keeps missing is asked more than one she has just got slowly right
  const mix = {}; T.allKeys().forEach((k) => rec(mix, k, [true, true, true], 1500));
  rec(mix, '6x8', [false, false, false, false]); rec(mix, '6x9', [true], 9000); mix['6x9'].t = [9000, 9000, 9000]; mix['6x9'].recent = [1, 1, 1];
  const seen = {}; last = null; for (let i = 0; i < 4000; i++) { const q = T.nextGo(mix, last); seen[q.key] = (seen[q.key] || 0) + 1; last = q.key; }
  chk('go: a fact she keeps missing comes up more than one she is merely slow on', seen['6x8'] > seen['6x9'], JSON.stringify([seen['6x8'], seen['6x9']]));

  // backups keep the times, and clean up anything silly
  const p = B.sanitizeProfile({ name: 'X', mtc: { history: [{ ts: 1, mode: 'practice', go: true, score: 8, total: 10 }, { ts: 2, mode: 'practice', score: 1, total: 2 }], facts: { '7x8': { n: 3, c: 3, recent: [1, 1, 1], t: [1500, 'x', 99999999, -4, 2000, 2200, 2400] }, '3x4': { n: 1, c: 1, recent: [1] } } } });
  chk('backup: kept times are clamped, at most 5, and non-numbers fixed', p.mtc.facts['7x8'].t.length === 5 && p.mtc.facts['7x8'].t.every((x) => x >= 300 && x <= 20000), JSON.stringify(p.mtc.facts['7x8'].t));
  chk('backup: a fact with no times stays without', p.mtc.facts['3x4'].t === undefined);
  chk('backup: the go flag on a round is kept (and absent means not a go)', p.mtc.history[0].go === true && p.mtc.history[1].go === false);
})();

/* ---------- Quick facts in backups ---------- */
(function quickFacts() {
  const B = M.backup;
  const good = { facts: { add: { '3+4': { n: 4, c: 3, recent: [0, 1, 1, 1], t: [1500, 1800, 2000] }, 'n8+7': { n: 1, c: 1, recent: [1] }, 'm8+7': { n: 1, c: 1, recent: [1] }, '37+63': { n: 1, c: 1, recent: [1] }, '400+600': { n: 1, c: 1, recent: [1] } }, sub: { '7-3': { n: 1, c: 1, recent: [1], t: [900] }, 'n2-7': { n: 1, c: 1, recent: [1] }, '1000-300': { n: 1, c: 1, recent: [1] } }, div: { '56/7': { n: 2, c: 2, recent: [1, 1] } } },
    miss: { add: { '3+4': { n: 2, c: 1, recent: [0, 1], t: [3000] } }, sub: {}, mul: { '7x8': { n: 1, c: 1, recent: [1] } }, div: {} },
    best: { add: 21400, add2m: 30000, sub3x: 50000, mix: 60500, mix23: 70000, mulm: 40000 }, history: [{ ts: 5, op: 'add2', ms: 21400, score: 9, total: 10 }], level: { add: 2, sub: 3 }, style: 'missing' };
  const a = B.sanitizeProfile({ name: 'Q', fluency: good });
  chk('backup: Quick facts survive unchanged (every kind of fact, level and style)', JSON.stringify(a.fluency) === JSON.stringify(good), JSON.stringify(a.fluency));
  chk('backup: a backup from before Quick facts has none, and is not given one (the app adds a blank on load)', B.sanitizeProfile({ name: 'Q' }).fluency === undefined);
  const bad = B.sanitizeProfile({ name: 'Q', fluency: {
    facts: { add: { '__proto__': { n: 1, c: 1, recent: [1] }, 'x+y': { n: 1 }, '3+4': { n: 2, c: 99, recent: [1, 0, 1, 1, 1, 1, 1, 1, 1], t: [1, 'x', 99999999, 2000, 2000, 2000, 2000] }, '3+': 5 }, sub: 'nope', div: { '56/7': 'x', '7x8': { n: 1, c: 1, recent: [1] } }, constructor: { x: 1 } },
    best: { add: -5, sub: 'fast', mul: 25000.6, div: 99999999999, mix: 0, bogus: 5, add4: 5, mixm: 20000, __proto__x: 4 },
    history: [{ op: 'bogus', ms: 5 }, { ts: 1, op: 'sub', ms: -3, score: 50, total: 10 }, 'x', null],
    miss: { add: { '3+4': { n: 2, c: 99, recent: [1] }, 'q8+7': { n: 1 } }, mul: { '7+8': { n: 1 }, '7x8': { n: 1, c: 1, recent: [1] } }, constructor: { x: 1 } },
    level: { add: 9, sub: 'x' }, style: 'sideways',
  } });
  chk('backup: Quick facts keys that are not facts are dropped (and no prototype tricks)', Object.keys(bad.fluency.facts.add).join() === '3+4' && Object.getPrototypeOf(bad.fluency.facts.add) === Object.prototype && ({}).n === undefined && Object.keys(bad.fluency.facts.div).length === 0 && Object.keys(bad.fluency.facts.sub).length === 0, JSON.stringify(bad.fluency.facts));
  chk('backup: Quick facts counts and times are clamped', bad.fluency.facts.add['3+4'].c === 2 && bad.fluency.facts.add['3+4'].recent.length === 6 && bad.fluency.facts.add['3+4'].t.length === 5 && bad.fluency.facts.add['3+4'].t.every((x) => x >= 300 && x <= 20000), JSON.stringify(bad.fluency.facts.add['3+4']));
  chk('backup: best times are kept only when they are real times, for known modes', JSON.stringify(bad.fluency.best) === JSON.stringify({ mul: 25001, div: 3600000, mixm: 20000 }), JSON.stringify(bad.fluency.best));
  chk('backup: missing-number facts are checked the same way', Object.keys(bad.fluency.miss.add).join() === '3+4' && bad.fluency.miss.add['3+4'].c === 2 && Object.keys(bad.fluency.miss.mul).join() === '7x8', JSON.stringify(bad.fluency.miss));
  chk('backup: a level out of range or not a number, and a style that is not one, come back as the defaults', bad.fluency.level.add === 3 && bad.fluency.level.sub === 1 && bad.fluency.style === 'normal', JSON.stringify([bad.fluency.level, bad.fluency.style]));
  chk('backup: a round with an unknown mode is dropped, scores clamped to the total', bad.fluency.history.length === 1 && bad.fluency.history[0].score === 10 && bad.fluency.history[0].ms === 0, JSON.stringify(bad.fluency.history));
  chk('backup: at most 40 Quick facts rounds are kept', B.sanitizeProfile({ fluency: { history: Array.from({ length: 90 }, (_, i) => ({ ts: i, op: 'mul', ms: 1000, score: 1, total: 10 })) } }).fluency.history.length === 40);
  chk('backup: Quick facts that are not an object are ignored', [null, 5, 'x', []].every((v) => B.sanitizeProfile({ fluency: v }).fluency === undefined));
  chk('rewards: Beat the clock needs a new best in Quick facts, and Fact fan a round of each kind', (() => {
    const R2 = M.rewards, fresh = () => ({ skills: {}, sessions: [], mtc: { history: [], facts: {} }, days: {}, stars: 0, badges: {}, diag: { skills: {} }, fluency: { best: {} } });
    const s1 = fresh(); const none = R2.evaluate(s1, { kind: 'fluency', score: 10, total: 10, newBest: false }).map((b) => b.id);
    const s2 = fresh(); const yes = R2.evaluate(s2, { kind: 'fluency', score: 10, total: 10, newBest: true }).map((b) => b.id);
    const s3 = fresh(); s3.fluency.best = { add2: 1, sub3m: 1, mul: 1 }; const three = R2.evaluate(s3, { kind: 'fluency', score: 5, total: 10 }).map((b) => b.id);
    s3.fluency.best.divx = 1; const four = R2.evaluate(s3, { kind: 'fluency', score: 5, total: 10 }).map((b) => b.id);
    const s4 = fresh(); const noStore = R2.evaluate({ ...s4, fluency: undefined }, { kind: 'session', score: 5, total: 10 }).map((b) => b.id);
    return !none.includes('beat-clock') && yes.includes('beat-clock') && !three.includes('fact-fan') && four.includes('fact-fan') && !noStore.includes('fact-fan');
  })());
})();

console.log(failures ? `\n${failures} FAILURES` : '\nlogic tests passed ✔');
process.exit(failures ? 1 : 0);
