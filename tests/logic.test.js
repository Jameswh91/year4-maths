/* Run with:  node tests/logic.test.js
   Tests the pure logic modules: times tables check, term scheme, rewards. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f });
['core.js', 'visuals.js', 'skills-number.js', 'skills-other.js', 'mtc.js', 'diagnostic.js'].concat(fs.existsSync(path.join(dir, 'scheme.js')) ? ['scheme.js'] : [], fs.existsSync(path.join(dir, 'rewards.js')) ? ['rewards.js'] : []).forEach(load);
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
  chk('skillStars: 0 untried, 3 needs level 3 + 80% recent', R.skillStars(undefined) === 0 && R.skillStars({ lvl: 3, n: 9, recent: [1, 1, 1, 1, 1, 0] }) === 3 && R.skillStars({ lvl: 3, n: 9, recent: [1, 0, 0, 1, 1, 0] }) === 2 && R.skillStars({ lvl: 1, n: 2, recent: [1, 1] }) === 1);
})();

console.log(failures ? `\n${failures} FAILURES` : '\nlogic tests passed ✔');
process.exit(failures ? 1 : 0);
