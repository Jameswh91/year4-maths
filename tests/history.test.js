/* Run with:  node tests/history.test.js
   Tests the progress history: logging, seeding, the first-check-up baseline, the story, and cleaning untrusted data. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
['core.js', 'visuals.js', 'support.js', 'skills-number.js', 'skills-other.js', 'mtc.js', 'diagnostic.js', 'scheme.js', 'rewards.js', 'flags.js', 'review.js', 'history.js', 'together.js', 'backup.js']
  .forEach((f) => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));
const M = globalThis.Maths, H = M.history, R = M.review, B = M.backup;
let failures = 0;
const chk = (name, cond, extra) => { if (!cond) { failures++; console.log('FAIL', name, extra || ''); } };
const ids = new Set(); M.topics.forEach((t) => t.skills.forEach((s) => ids.add(s.id)));
const [A, Bk, C] = [...ids]; // three real skill ids
const TODAY = '2026-03-18'; // a Wednesday
const day = (n) => R.addDays(TODAY, n);
/* log k first-try answers, the first `right` of them right */
const answers = (h, d, id, k, right, before = 1, after = 1) => { for (let i = 0; i < k; i++) H.answer(h, d, id, i < right, before, after); };
const story = (h, skills = {}, diag = {}) => H.story(h, skills, diag, M.topics, TODAY);

/* ---------- create and seed ---------- */
(function seeding() {
  const h = H.create(TODAY, { [A]: { n: 20, c: 15, lvl: 2 }, [Bk]: { n: 0, c: 0, lvl: 1 } }, { [A]: { status: 'secure', lvl: 2, ts: new Date(2026, 1, 3, 15).getTime() } });
  chk('create: seeds only skills that were practised', Object.keys(h.seed).join() === A && h.seed[A].n === 20 && h.seed[A].c === 15 && h.seed[A].lvl === 2);
  chk('create: existing check-up becomes an approximate baseline on its own day', h.base[A].status === 'secure' && h.base[A].day === '2026-02-03' && h.base[A].approx === true, JSON.stringify(h.base));
  chk('create: starts today with no days', h.start === TODAY && Object.keys(h.days).length === 0);
  const e = H.create(TODAY, {}, {});
  chk('create: a new learner has an empty seed', Object.keys(e.seed).length === 0 && Object.keys(e.base).length === 0);
  const bad = H.create(TODAY, { [A]: { n: 5, c: 99 } }, { [A]: { status: 'nonsense' } });
  chk('create: clamps c to n, ignores unknown status', bad.seed[A].c === 5 && !bad.base[A]);
})();

/* ---------- writing ---------- */
(function writing() {
  const h = H.create(TODAY, {}, {});
  answers(h, TODAY, A, 4, 3, 1, 2);
  H.support(h, TODAY, A, true, 2); H.support(h, TODAY, A, false, 2);
  const e = h.days[TODAY][A];
  chk('answer: counts first tries and right', e.n === 4 && e.c === 3);
  chk('answer: level at start and end of day', e.l0 === 1 && e.l === 2);
  chk('support: kept apart from first tries', e.sn === 2 && e.sc === 1 && e.n === 4);
  H.checkup(h, TODAY, Bk, 'gap', 2, 1);
  chk('checkup: first result is the baseline', h.base[Bk].status === 'gap' && h.base[Bk].lvl === 1 && h.base[Bk].day === TODAY && !h.base[Bk].approx);
  chk('checkup: status recorded but no first tries', h.days[TODAY][Bk].st === 'gap' && h.days[TODAY][Bk].n === 0);
  H.checkup(h, day(10), Bk, 'secure', 1, 2);
  chk('checkup: a retake never replaces the baseline', h.base[Bk].status === 'gap' && h.base[Bk].day === TODAY);
  H.level(h, day(11), C, 3);
  chk('level: set by hand is logged without answers', h.days[day(11)][C].l === 3 && h.days[day(11)][C].n === 0);
  // pruning keeps the newest days
  const p = H.create('2030-01-01', {}, {});
  for (let i = 0; i < H.MAX_DAYS + 30; i++) H.answer(p, R.addDays('2027-01-01', i), A, true, 1, 1);
  const keys = Object.keys(p.days).sort();
  chk('prune: capped at MAX_DAYS, oldest dropped', keys.length === H.MAX_DAYS && keys[0] === R.addDays('2027-01-01', 30) && keys[keys.length - 1] === R.addDays('2027-01-01', H.MAX_DAYS + 29), keys.length);
})();

/* ---------- the story ---------- */
(function storyTests() {
  const h = H.create(TODAY, {}, {});
  chk('story: empty history is quiet', story(h).all.n === 0 && story(h).moved.length === 0 && story(h).stuck.length === 0 && story(h).next === null);

  // overall windows: last 14 days vs the 14 before
  answers(h, day(-2), A, 10, 8);   // recent: 8/10
  answers(h, day(-20), A, 10, 5);  // prior: 5/10
  answers(h, day(-40), A, 10, 10); // older, outside both windows
  let st = story(h);
  chk('story: recent window', st.recent.n === 10 && st.recent.c === 8 && st.recent.acc === 0.8, JSON.stringify(st.recent));
  chk('story: prior window', st.prior.n === 10 && st.prior.c === 5, JSON.stringify(st.prior));
  chk('story: totals and active days', st.all.n === 30 && st.activeDays === 3);
  chk('story: window edges (13 days back is in, 14 is prior)', (() => {
    const g = H.create(TODAY, {}, {}); answers(g, day(-13), A, 1, 1); answers(g, day(-14), A, 1, 0);
    const s = story(g); return s.recent.n === 1 && s.prior.n === 1 && s.recent.c === 1 && s.prior.c === 0;
  })());

  // weeks: Monday start, 12 of them, ending with this week
  chk('story: 12 weeks ending this week, starting on Mondays', st.weeks.length === 12 && st.weeks[11].start === '2026-03-16' && st.weeks.every((w) => new Date(w.start.replace(/-/g, '/')).getDay() === 1));
  chk('story: weekly buckets add up', (() => {
    const g = H.create(TODAY, {}, {});
    answers(g, '2026-03-16', A, 2, 2); answers(g, '2026-03-22', A, 2, 1); // Mon and Sun of this week
    answers(g, '2026-03-15', A, 3, 3);                                    // the Sunday before
    const s = story(g); return s.weeks[11].n === 4 && s.weeks[11].c === 3 && s.weeks[10].n === 3 && s.weeks[10].c === 3 && s.weeks[9].acc === null;
  })());

  // moved up: level rose from the start (baseline from a check-up), with practice behind it
  const m = H.create(TODAY, {}, {});
  H.checkup(m, day(-30), A, 'building', 1, 1);
  answers(m, day(-5), A, 8, 7, 1, 2);
  const mv = story(m, { [A]: { lvl: 2 } }, { [A]: { status: 'building' } });
  chk('moved: level above the check-up start', mv.moved.length === 1 && mv.moved[0].id === A && mv.moved[0].start === 1 && mv.moved[0].now === 2);
  // a level set by hand is not progress
  const hand = H.create(TODAY, {}, {}); H.checkup(hand, day(-30), A, 'gap', 1, 1); H.level(hand, day(-2), A, 3);
  chk('moved: a level set by hand is not counted', story(hand, { [A]: { lvl: 3 } }, { [A]: { status: 'gap' } }).moved.length === 0);
  // a better retake counts
  const rt = H.create(TODAY, {}, {}); H.checkup(rt, day(-30), A, 'gap', 1, 1); H.checkup(rt, day(-2), A, 'secure', 1, 2);
  chk('moved: a better later check-up counts', story(rt, { [A]: { lvl: 2 } }, { [A]: { status: 'secure' } }).moved.length === 1);
  // seed level is the start when there is no check-up
  const sd = H.create(TODAY, { [A]: { n: 12, c: 6, lvl: 1 } }, {}); answers(sd, day(-3), A, 6, 6, 1, 2);
  const sdm = story(sd, { [A]: { lvl: 2 } }, {});
  chk('moved: starts from the seeded level when there is no check-up', sdm.moved.length === 1 && sdm.moved[0].start === 1 && sdm.moved[0].now === 2);
  chk('story: seed shown separately and not in the totals', sdm.seed.n === 12 && sdm.seed.skills === 1 && sdm.all.n === 6);

  // stuck: needs enough questions, over enough days, under the accuracy line, inside 21 days
  const sk = (k, right, d = [-1]) => { const g = H.create(TODAY, {}, {}); d.forEach((x) => answers(g, day(x), A, k / d.length, right / d.length)); return story(g, { [A]: { lvl: 1 } }); };
  chk('stuck: 8 questions, 3 right over 2 days', sk(8, 3, [-1, -3]).stuck.length === 1);
  chk('stuck: not on a single day', sk(8, 3, [-1]).stuck.length === 0);
  chk('stuck: not with too few questions', sk(4, 0, [-1, -3]).stuck.length === 0);
  chk('stuck: not when she is getting them right', sk(8, 6, [-1, -3]).stuck.length === 0);
  chk('stuck: old struggles drop away after 3 weeks', (() => { const g = H.create(TODAY, {}, {}); answers(g, day(-21), A, 4, 0); answers(g, day(-22), A, 4, 0); return story(g).stuck.length === 0; })());
  const early = sk(8, 3, [-1, -3]).stuck[0];
  chk('stuck: small samples are flagged as early', early.early === true && early.w21.n === 8);

  // next: the stuck skill wins; else an untouched check-up gap; else nothing
  const nx = H.create(TODAY, {}, {}); answers(nx, day(-1), A, 4, 1); answers(nx, day(-3), A, 4, 1);
  H.support(nx, day(-1), A, true, 1); H.support(nx, day(-1), A, false, 1);
  const n1 = story(nx, { [A]: { lvl: 1 } }, { [Bk]: { status: 'gap', lvl: 1 } }).next;
  chk('next: a stuck skill comes first, with after-help figures', n1 && n1.kind === 'stuck' && n1.id === A && n1.sn === 2 && n1.sc === 1, JSON.stringify(n1 && n1.kind));
  const n2 = story(H.create(TODAY, {}, {}), {}, { [Bk]: { status: 'gap', lvl: 1 }, [C]: { status: 'building', lvl: 1 } }).next;
  chk('next: otherwise the weakest untouched check-up skill', n2 && n2.kind === 'untouched' && n2.id === Bk && n2.status === 'gap');
  const touched = H.create(TODAY, {}, {}); answers(touched, day(-2), Bk, 4, 4);
  chk('next: a gap she has since practised is not nagged about', story(touched, {}, { [Bk]: { status: 'gap', lvl: 1 } }).next === null);
  chk('next: nothing when there is nothing to say', story(H.create(TODAY, {}, {}), {}, { [A]: { status: 'strong', lvl: 3 } }).next === null);

  // topics
  const tp = story(m, { [A]: { lvl: 2 } }, { [A]: { status: 'building' } }).byTopic;
  const owner = M.topics.find((t) => t.skills.some((s) => s.id === A)).id;
  const row = tp.find((t) => t.id === owner);
  chk('byTopic: average level start and now, moved count', row.known === 1 && row.from === 1 && row.to === 2 && row.up === 1, JSON.stringify(row));
  chk('byTopic: topics without data show no average', tp.filter((t) => t.id !== owner).every((t) => t.known === 0 && t.from === null));
  chk('early: overall flag follows the sample size', story(m).earlyAll === true);
})();

/* ---------- untrusted data ---------- */
(function untrusted() {
  const h = H.create(TODAY, {}, {}); answers(h, day(-1), A, 5, 4, 1, 2); H.support(h, day(-1), A, true, 2); H.checkup(h, day(-2), Bk, 'gap', 1, 1);
  const copy = H.sanitize(JSON.parse(JSON.stringify(h)), ids);
  chk('sanitize: a good history round-trips', require('util').isDeepStrictEqual(copy, h), JSON.stringify(copy).slice(0, 200));
  chk('sanitize: missing or wrong-shaped data gives null', [undefined, null, 5, 'x', [], {}, { days: {}, base: {}, seed: {}, start: 'nope' }, { days: [], base: {}, seed: {}, start: TODAY }].every((v) => H.sanitize(v, ids) === null));
  const evil = JSON.parse(`{"v":1,"start":"${TODAY}","seed":{"${A}":{"n":"9","c":1000,"lvl":9},"nope":{"n":3,"c":3,"lvl":1}},"base":{"${A}":{"status":"strong","lvl":7,"day":"2026-01-02","approx":"yes"},"${Bk}":{"status":"__proto__","lvl":1,"day":"2026-01-02"}},
    "days":{"${day(-1)}":{"${A}":{"n":5,"c":99,"sn":-4,"sc":2,"l0":0,"l":99,"st":"hax"},"constructor":{"n":1},"__proto__":{"n":1},"zzz":{"n":9}},"2026-13-45x":{"${A}":{"n":1}},"__proto__":{"${A}":{"n":1}}}}`);
  const clean = H.sanitize(evil, ids), e = clean.days[day(-1)][A];
  chk('sanitize: clamps numbers, c never above n', e.n === 5 && e.c === 5 && e.sn === 0 && e.sc === 0 && e.l0 === 1 && e.l === 3 && e.st === undefined, JSON.stringify(e));
  chk('sanitize: unknown skills and days dropped', Object.keys(clean.days[day(-1)]).join() === A && Object.keys(clean.days).join() === day(-1) && !('nope' in clean.seed));
  chk('sanitize: seed and base clamped, bad status dropped, approx must be exactly true', clean.seed[A].n === 9 && clean.seed[A].c === 9 && clean.seed[A].lvl === 3 && clean.base[A].lvl === 3 && !('approx' in clean.base[A]) && !clean.base[Bk]);
  chk('sanitize: no prototype pollution', ({}).n === undefined && !Object.prototype.hasOwnProperty.call(clean.days, '__proto__'));
  const many = { v: 1, start: TODAY, seed: {}, base: {}, days: {} };
  for (let i = 0; i < H.MAX_DAYS + 50; i++) many.days[R.addDays('2027-01-01', i)] = { [A]: { n: 1, c: 1, sn: 0, sc: 0, l0: 1, l: 1 } };
  chk('sanitize: keeps only the newest MAX_DAYS', Object.keys(H.sanitize(many, ids).days).length === H.MAX_DAYS);
})();

/* ---------- backups carry the history ---------- */
(function backups() {
  const profile = B.sanitizeProfile({ name: 'Ada', skills: { [A]: { lvl: 2, n: 10, c: 7, streak: 0, recent: [1, 0, 1] } }, diag: { skills: { [A]: { status: 'secure', lvl: 2, ts: Date.now() } } } });
  chk('backup: an old backup without history gets one seeded from its totals', profile.hist && profile.hist.seed[A] && profile.hist.seed[A].n === 10 && profile.hist.base[A].approx === true);
  answers(profile.hist, day(-1), A, 3, 2);
  const file = B.stringify(B.make([profile], []));
  const back = B.parse(file);
  chk('backup: history survives a backup and restore', back.ok && back.learners[0].hist.days[day(-1)][A].n === 3 && back.learners[0].hist.seed[A].n === 10);
  const tampered = JSON.parse(file); tampered.learners[0].hist = { days: 'oops' };
  const rep = B.parse(JSON.stringify(tampered));
  chk('backup: a damaged history is replaced, the rest of the backup still restores', rep.ok && rep.learners[0].skills[A].n === 10 && rep.learners[0].hist.seed[A].n === 10 && Object.keys(rep.learners[0].hist.days).length === 0);
})();

/* ---------- the operation step: operation vs calculation ---------- */
(function operationStep() {
  const h = H.create(TODAY, {}, {});
  // 6 word-problem first tries: 4 wrong operation; 2 right operation (1 right sum, 1 wrong sum)
  for (let i = 0; i < 6; i++) H.answer(h, TODAY, A, false, 1, 1);
  [[false, false], [false, true], [false, true], [false, false], [true, true], [true, false]].forEach(([opOk, calcOk]) => H.operation(h, TODAY, A, opOk, calcOk));
  const e = h.days[TODAY][A];
  chk('operation: counts asked, wrong operation, and wrong calculation after a right operation', e.on === 6 && e.ow === 4 && e.cw === 1, JSON.stringify(e));
  chk('operation: a calculation after a WRONG operation is not counted against her sums', e.on - e.ow === 2 && e.cw <= e.on - e.ow);
  chk('operation: skills without the step carry no operation fields', (() => { const g = H.create(TODAY, {}, {}); answers(g, TODAY, Bk, 3, 2); const x = g.days[TODAY][Bk]; return !('on' in x) && !('ow' in x) && !('cw' in x); })());

  // why
  chk('why: too few questions to say', H.why({ on: 2, ow: 2, cw: 0 }) === null && H.why({}) === null && H.why(null) === null);
  chk('why: wrong operation, sums fine', (() => { const w = H.why({ on: 6, ow: 4, cw: 0 }); return w && w.kind === 'operation' && w.on === 6 && w.ow === 4 && w.cn === 2; })());
  chk('why: right operation, slips in the calculation', (() => { const w = H.why({ on: 6, ow: 1, cw: 3 }); return w && w.kind === 'calculation' && w.cn === 5 && w.cw === 3; })());
  chk('why: both going wrong', (() => { const w = H.why({ on: 10, ow: 4, cw: 3 }); return w && w.kind === 'both'; })());
  chk('why: no clear pattern when neither is bad', H.why({ on: 10, ow: 1, cw: 1 }) === null);
  chk('why: a couple of right-operation sums are too few to blame the calculation', (() => { const w = H.why({ on: 6, ow: 4, cw: 2 }); return w && w.kind === 'operation'; })());
  chk('why: all operations wrong with no right ones is "operation", not a divide by zero', (() => { const w = H.why({ on: 5, ow: 5, cw: 0 }); return w && w.kind === 'operation' && w.cn === 0; })());

  // the story carries it, by skill
  const g = H.create(TODAY, {}, {});
  for (let d = 0; d < 3; d++) { for (let i = 0; i < 3; i++) { H.answer(g, day(-d), A, false, 1, 1); H.operation(g, day(-d), A, false, false); } }
  const st = story(g);
  chk('story: ops lists skills with operation data', st.ops.length === 1 && st.ops[0].id === A && st.ops[0].on === 9 && st.ops[0].ow === 9, JSON.stringify(st.ops));
  chk('story: a stuck skill with operation data is explained', st.stuck.length === 1 && H.why(st.stuck[0].w21).kind === 'operation');
  chk('story: ops carries the recent (3 week) reading too', st.ops[0].recent && st.ops[0].recent.kind === 'operation');
  chk('story: nothing recorded means no ops', story(H.create(TODAY, {}, {})).ops.length === 0);

  // reading it back: damaged or hostile values never break the invariants
  const raw = { v: 1, start: TODAY, seed: {}, base: {}, days: {
    [day(-1)]: { [A]: { n: 5, c: 1, sn: 0, sc: 0, l0: 1, l: 1, on: 99, ow: 50, cw: 99 } },
    [day(-2)]: { [A]: { n: 5, c: 1, sn: 0, sc: 0, l0: 1, l: 1, on: 'x', ow: -4, cw: NaN } },
    [day(-3)]: { [A]: { n: 5, c: 1, sn: 0, sc: 0, l0: 1, l: 1, on: 4, ow: 1, cw: 9 } },
    [day(-4)]: { [A]: { n: 5, c: 1, sn: 0, sc: 0, l0: 1, l: 1 } },
  } };
  const clean = H.sanitize(raw, ids);
  const d1 = clean.days[day(-1)][A], d2 = clean.days[day(-2)][A], d3 = clean.days[day(-3)][A], d4 = clean.days[day(-4)][A];
  chk('sanitize: operation counts never exceed the first tries they belong to', d1.on === 5 && d1.ow === 5 && d1.cw === 0, JSON.stringify(d1));
  chk('sanitize: junk operation values are dropped, not turned into zeros that look real', !('on' in d2) && !('ow' in d2) && !('cw' in d2), JSON.stringify(d2));
  chk('sanitize: wrong sums cannot exceed right operations', d3.on === 4 && d3.ow === 1 && d3.cw === 3, JSON.stringify(d3));
  chk('sanitize: old history (no operation fields) loads unchanged', !('on' in d4) && d4.n === 5);
  const back = H.sanitize(JSON.parse(JSON.stringify(h)), ids);
  chk('sanitize: a good history round-trips including operation counts', back.days[TODAY][A].on === 6 && back.days[TODAY][A].ow === 4 && back.days[TODAY][A].cw === 1);
})();

/* ---------- backups carry the operation counts too ---------- */
(function operationBackups() {
  const p = B.sanitizeProfile({ name: 'Ada', skills: { [A]: { lvl: 1, n: 10, c: 4, streak: 0, recent: [], op: { n: 8, w: 5, cw: 2 } }, [Bk]: { lvl: 1, n: 5, c: 3, streak: 0, recent: [], op: { n: 99999999, w: -1, cw: 'x' } }, [C]: { lvl: 1, n: 5, c: 3, streak: 0, recent: [] } } });
  chk('backup: operation counts on a skill survive', p.skills[A].op && p.skills[A].op.n === 8 && p.skills[A].op.w === 5 && p.skills[A].op.cw === 2, JSON.stringify(p.skills[A].op));
  chk('backup: operation counts are clamped to sane values', p.skills[Bk].op.n <= 100000 && p.skills[Bk].op.w === 0 && p.skills[Bk].op.cw === 0, JSON.stringify(p.skills[Bk].op));
  chk('backup: a skill without the step has none', !('op' in p.skills[C]));
  const file = B.parse(B.stringify(B.make([p], [])));
  chk('backup: operation counts survive a backup and restore', file.ok && file.learners[0].skills[A].op.w === 5);
})();

/* ---------- mini-lessons ---------- */
(function lessonLog() {
  const h = H.create(TODAY, {}, {});
  answers(h, day(-5), A, 5, 1);                 // before the lesson: 1 of 5 right
  H.lesson(h, day(-3), A, 1);                    // the lesson
  answers(h, day(-3), A, 4, 3);                  // practice the same day counts as "since"
  answers(h, day(-1), A, 6, 5);
  H.lesson(h, day(-1), Bk, 2);                   // a lesson on a skill never practised before
  const e = h.days[day(-3)][A];
  chk('lesson: recorded as seen, and it is not a first try', e.ls === 1 && e.n === 4 && e.c === 3, JSON.stringify(e));
  chk('lesson: a lesson alone makes an entry with no questions', h.days[day(-1)][Bk].ls === 1 && h.days[day(-1)][Bk].n === 0 && h.days[day(-1)][Bk].l0 === 2);
  H.lesson(h, day(-3), A, 1);
  chk('lesson: seen twice in a day adds up', h.days[day(-3)][A].ls === 2);
  const st = story(h);
  const la = st.lessons.find((x) => x.id === A), lb = st.lessons.find((x) => x.id === Bk);
  chk('story: before and since the first lesson day', la && la.day === day(-3) && la.before.n === 5 && la.before.c === 1 && la.after.n === 10 && la.after.c === 8, JSON.stringify(la));
  chk('story: ten questions since the lesson is enough to stop being an early indication', la.early === false);
  chk('story: a lesson with no practice since has an empty "since"', lb && lb.after.n === 0 && lb.before.n === 0 && lb.early === true);
  chk('story: lessons are listed by skill', st.lessons.length === 2);
  chk('story: no lessons means none listed', story(H.create(TODAY, {}, {})).lessons.length === 0);
  chk('story: a lesson does not count as practice (accuracy and question totals unchanged)', st.all.n === 15 && st.all.c === 9, JSON.stringify([st.all.n, st.all.c]));
  const base = H.create(TODAY, {}, { [A]: { status: 'gap', lvl: 1, ts: Date.now() } });
  H.lesson(base, TODAY, A, 1);
  chk('story: the check-up status before a lesson is carried along', story(base).lessons[0].statusFrom === 'gap');

  const raw = { v: 1, start: TODAY, seed: {}, base: {}, days: {
    [day(-1)]: { [A]: { n: 3, c: 1, sn: 0, sc: 0, l0: 1, l: 1, ls: 2 } },
    [day(-2)]: { [A]: { n: 3, c: 1, sn: 0, sc: 0, l0: 1, l: 1, ls: 'lots' } },
    [day(-3)]: { [A]: { n: 3, c: 1, sn: 0, sc: 0, l0: 1, l: 1, ls: -5 } },
    [day(-4)]: { [A]: { n: 3, c: 1, sn: 0, sc: 0, l0: 1, l: 1, ls: 99999999 } },
    [day(-5)]: { [A]: { n: 3, c: 1, sn: 0, sc: 0, l0: 1, l: 1 } },
  } };
  const clean = H.sanitize(raw, ids);
  chk('sanitize: a sensible lesson count is kept', clean.days[day(-1)][A].ls === 2);
  chk('sanitize: junk and negative lesson counts are dropped', !('ls' in clean.days[day(-2)][A]) && !('ls' in clean.days[day(-3)][A]));
  chk('sanitize: a huge lesson count is clamped', clean.days[day(-4)][A].ls === 1000);
  chk('sanitize: old history with no lessons loads unchanged', !('ls' in clean.days[day(-5)][A]) && clean.days[day(-5)][A].n === 3);
  const back = H.sanitize(JSON.parse(JSON.stringify(h)), ids);
  chk('sanitize: lessons survive a backup round trip', back.days[day(-3)][A].ls === 2 && back.days[day(-1)][Bk].ls === 1);
})();

/* ---------- guided practice after a lesson ---------- */
(function guided() {
  const h = H.create(TODAY, {}, {});
  H.guided(h, TODAY, A, 'clean', 1); H.guided(h, TODAY, A, 'hinted', 1); H.guided(h, TODAY, A, 'shown', 1); H.guided(h, TODAY, A, 'shown', 1);
  H.guided(h, TODAY, A, 'nonsense', 1); H.guided(h, TODAY, A, '__proto__', 1);
  const e = h.days[TODAY][A];
  chk('guided: each outcome is counted apart', e.gc === 1 && e.gh === 1 && e.gs === 2, JSON.stringify(e));
  chk('guided: an unknown outcome is ignored', Object.keys(e).sort().join() === 'c,gc,gh,gs,l,l0,n,sc,sn', Object.keys(e).join());
  chk('guided: never a first try, so never n, c or the level', e.n === 0 && e.c === 0 && e.l === 1 && e.sn === 0);
  const st = story(h);
  chk('story: guided totals per skill', st.guided.length === 1 && st.guided[0].id === A && st.guided[0].clean === 1 && st.guided[0].hinted === 1 && st.guided[0].shown === 2 && st.guided[0].early === true);
  chk('story: guided practice alone is not "all first-try practice"', st.all.n === 0 && st.stuck.length === 0 && st.moved.length === 0);
  chk('story: no guided practice, none listed', story(H.create(TODAY, {}, {})).guided.length === 0);
  // needs help: needed the answer more often than right with no hint, in the last 7 days
  chk('needsHelp: 2 shown vs 1 clean flags the skill', H.needsHelp(h, TODAY).join() === A);
  H.guided(h, TODAY, A, 'clean', 1); H.guided(h, TODAY, A, 'clean', 1);
  chk('needsHelp: stops flagging once she gets more right with no hint', H.needsHelp(h, TODAY).length === 0);
  const old = H.create(TODAY, {}, {});
  H.guided(old, day(-7), A, 'shown', 1); H.guided(old, day(-6), Bk, 'shown', 1); H.guided(old, TODAY, C, 'hinted', 1);
  chk('needsHelp: only the last 7 days count, and hints alone do not flag', H.needsHelp(old, TODAY).join() === Bk, H.needsHelp(old, TODAY).join());
  chk('needsHelp: empty history is fine', H.needsHelp(H.create(TODAY, {}, {}), TODAY).length === 0);
  // a lesson recorded with guided practice does not confuse the lessons list
  H.lesson(h, TODAY, A, 1);
  chk('story: guided practice and a lesson live together', story(h).lessons.length === 1 && story(h).guided.length === 1);
  // sanitize
  const raw = { v: 1, start: TODAY, seed: {}, base: {}, days: {
    [day(-1)]: { [A]: { n: 0, c: 0, sn: 0, sc: 0, l0: 1, l: 1, gc: 2, gh: 1, gs: 3 } },
    [day(-2)]: { [A]: { n: 0, c: 0, sn: 0, sc: 0, l0: 1, l: 1, gc: -4, gh: 'x', gs: 99999999 } },
    [day(-3)]: { [A]: { n: 3, c: 1, sn: 0, sc: 0, l0: 1, l: 1 } },
  } };
  const clean = H.sanitize(raw, ids);
  chk('sanitize: sensible guided counts are kept', clean.days[day(-1)][A].gc === 2 && clean.days[day(-1)][A].gh === 1 && clean.days[day(-1)][A].gs === 3);
  chk('sanitize: junk is dropped and a huge count clamped', !('gc' in clean.days[day(-2)][A]) && !('gh' in clean.days[day(-2)][A]) && clean.days[day(-2)][A].gs === 1000);
  chk('sanitize: old history with no guided practice loads unchanged', !('gc' in clean.days[day(-3)][A]) && clean.days[day(-3)][A].n === 3);
  const back = H.sanitize(JSON.parse(JSON.stringify(h)), ids);
  chk('sanitize: guided counts survive a backup round trip', back.days[TODAY][A].gc === 3 && back.days[TODAY][A].gs === 2);
})();

/* ---------- where a skill stands, and the start vs now counts ---------- */
(function mastery() {
  const S = H.state;
  chk('state: no evidence is "not tried"', S(null, 1, null) === null && S({ n: 3, c: 3 }, 3, null) === null);
  chk('state: a check-up speaks until there are enough answers', S({ n: 4, c: 4 }, 3, 'building') === 'building' && S(null, 1, 'gap') === 'gap');
  chk('state: ignores an unknown status', S(null, 1, 'nonsense') === null && S(null, 1, '__proto__') === null);
  chk('state: level 3 with 8 in 10 right is strong', S({ n: 10, c: 8 }, 3, 'secure') === 'strong');
  chk('state: level 3 with 7 in 10 is only secure', S({ n: 10, c: 7 }, 3, null) === 'secure');
  chk('state: level 2 with 7 in 10 is secure, 6 in 10 is getting there', S({ n: 10, c: 7 }, 2, null) === 'secure' && S({ n: 10, c: 6 }, 2, null) === 'building');
  chk('state: level 1 never reads as secure, however accurate', S({ n: 10, c: 10 }, 1, null) === 'building');
  chk('state: under half right is practise next, even if a check-up said secure', S({ n: 10, c: 4 }, 2, 'secure') === 'gap');
  chk('state: five answers is enough, four is not', S({ n: 5, c: 4 }, 2, null) === 'secure' && S({ n: 4, c: 4 }, 2, null) === null);
  chk('isSecure: secure and strong only', H.isSecure('secure') && H.isSecure('strong') && !H.isSecure('building') && !H.isSecure('gap') && !H.isSecure(null));

  // a learner: A was a gap at the first check-up and is now secure from practice; Bk was secure and stays so; C untouched
  const h = H.create(TODAY, {}, {});
  H.checkup(h, day(-30), A, 'gap', 2, 1); H.checkup(h, day(-30), Bk, 'secure', 2, 2);
  const skills = { [A]: { lvl: 2, n: 20, c: 15, streak: 0, recent: [1, 1, 0, 1, 1, 1, 0, 1, 1, 1] }, [Bk]: { lvl: 2, n: 2, c: 2, streak: 0, recent: [1, 1] } };
  const diag = { [A]: { status: 'gap' }, [Bk]: { status: 'secure' } };
  const st = story(h, skills, diag);
  chk('story: every skill has a start and now state', Object.keys(st.states).length === ids.size);
  chk('story: gap at the first check-up, secure from practice now', st.states[A].s0 === 'gap' && st.states[A].s1 === 'secure', JSON.stringify(st.states[A]));
  chk('story: a skill with only a check-up keeps its check-up result', st.states[Bk].s0 === 'secure' && st.states[Bk].s1 === 'secure');
  chk('story: an untouched skill is not tried at both ends', st.states[C].s0 === null && st.states[C].s1 === null);
  const m = st.mastery;
  chk('mastery: counts add up to every skill, start and now', m.total === ids.size && Object.values(m.start).reduce((a, b) => a + b, 0) === m.total && Object.values(m.now).reduce((a, b) => a + b, 0) === m.total);
  chk('mastery: secure goes from 1 to 2', m.secure0 === 1 && m.secure1 === 2 && m.start.gap === 1 && m.now.gap === 0, JSON.stringify(m));
  chk('mastery: topic counts add up to that topic', st.byTopic.every((t) => Object.values(t.now).reduce((a, b) => a + b, 0) === t.total && t.total > 0));
  chk('mastery: topics add up to the overall secure count', st.byTopic.reduce((a, t) => a + t.secure1, 0) === m.secure1 && st.byTopic.reduce((a, t) => a + t.secure0, 0) === m.secure0);

  // before tracking: old practice totals give an approximate start
  const old = H.create(TODAY, { [A]: { n: 20, c: 16, lvl: 2 }, [Bk]: { n: 3, c: 3, lvl: 1 } }, {});
  const so = story(old, {}, {});
  chk('mastery: the old totals give a start (enough answers), too few give none', so.states[A].s0 === 'secure' && so.states[Bk].s0 === null, JSON.stringify(so.states[A]));
  chk('mastery: nothing recorded, nothing secure', story(H.create(TODAY, {}, {}), {}, {}).mastery.secure1 === 0);
  chk('mastery: tolerates missing skills and check-ups', (() => { try { return story(h, undefined, undefined).mastery.total === ids.size; } catch (e) { return false; } })());
})();

/* ---------- milestones ---------- */
(function milestones() {
  const h = H.create(TODAY, {}, {});
  answers(h, day(-9), A, 5, 5, 1, 2);                      // moved up a level while practising
  answers(h, day(-8), A, 5, 5, 2, 2);                      // no change
  H.level(h, day(-7), Bk, 3);                              // by hand: not a moment
  H.checkup(h, day(-6), C, 'gap', 2, 1);                   // the baseline: not a moment
  H.checkup(h, day(-3), C, 'building', 1, 1);              // better than before
  H.checkup(h, day(-2), C, 'gap', 1, 1);                   // worse: nothing
  H.checkup(h, day(-1), C, 'secure', 1, 2);                // better than the last one
  H.lesson(h, day(-4), Bk, 1);
  const ms = H.milestones(h);
  const kinds = ms.map((x) => x.kind + ':' + x.id + ':' + x.day);
  chk('milestones: newest first', ms.every((x, i) => i === 0 || ms[i - 1].day >= x.day), kinds.join());
  chk('milestones: a level-up while practising', ms.some((x) => x.kind === 'level' && x.id === A && x.day === day(-9) && x.from === 1 && x.to === 2));
  chk('milestones: a day with no change is not one', !ms.some((x) => x.day === day(-8)));
  chk('milestones: a level set by hand is not one', !ms.some((x) => x.id === Bk && x.kind === 'level'));
  chk('milestones: the first check-up is the baseline, not a moment', !ms.some((x) => x.kind === 'status' && x.day === day(-6)));
  chk('milestones: a later, better check-up is one', ms.some((x) => x.kind === 'status' && x.id === C && x.day === day(-3) && x.from === 'gap' && x.to === 'building'));
  chk('milestones: a worse check-up is not, and a rise after it is measured from it', !ms.some((x) => x.day === day(-2)) && ms.some((x) => x.kind === 'status' && x.day === day(-1) && x.from === 'gap' && x.to === 'secure'));
  chk('milestones: a finished lesson is one', ms.some((x) => x.kind === 'lesson' && x.id === Bk && x.day === day(-4)));
  chk('milestones: exactly those four', ms.length === 4, kinds.join());
  chk('milestones: story carries them', story(h).milestones.length === 4);
  // a check-up from before tracking began counts as the thing to beat
  const pre = H.create(TODAY, {}, { [A]: { status: 'building', lvl: 1, ts: new Date(2026, 0, 5, 12).getTime() } });
  H.checkup(pre, day(-1), A, 'secure', 1, 2);
  chk('milestones: beats a check-up from before tracking', H.milestones(pre).length === 1 && H.milestones(pre)[0].from === 'building');
  chk('milestones: empty history has none', H.milestones(H.create(TODAY, {}, {})).length === 0);
})();

/* ---------- one skill on its own ---------- */
(function skillStory() {
  const h = H.create(TODAY, {}, {});
  answers(h, day(-1), A, 10, 7); answers(h, day(-30), A, 4, 1); answers(h, day(-1), Bk, 5, 5);
  H.operation(h, day(-1), A, true, false);
  const s = H.skillStory(h, A, TODAY);
  chk('skillStory: only this skill', s.all.n === 14 && s.all.c === 8, JSON.stringify(s.all));
  chk('skillStory: last 3 weeks only', s.w21.n === 10 && s.w21.c === 7);
  chk('skillStory: days newest first', s.days.length === 2 && s.days[0].day === day(-1) && s.days[1].day === day(-30));
  chk('skillStory: 12 weekly buckets that add up', s.weeks.length === 12 && s.weeks.reduce((a, w) => a + w.n, 0) === 14);
  chk('skillStory: early indication under 10 first tries on the skill', H.skillStory(h, Bk, TODAY).early === true && s.early === false);
  chk('skillStory: a skill with no history is quiet', (() => { const q = H.skillStory(h, C, TODAY); return q.all.n === 0 && q.days.length === 0 && q.why === null; })());
})();

/* ---------- the last seven days ---------- */
(function week() {
  const h = H.create(TODAY, {}, {});
  const topicOf = (id) => M.topics.find((t) => t.skills.some((s) => s.id === id)).id;
  const w0 = H.week(h, M.topics, TODAY, {});
  chk('week: a learner with no history has a quiet week', w0.activeDays === 0 && w0.cur.n === 0 && w0.prev.n === 0 && w0.topics.length === 0 && w0.clicked.length === 0 && w0.tablesRounds === 0 && w0.early);
  chk('week: it covers the 7 days up to and including today', w0.from === day(-6) && w0.to === TODAY);

  answers(h, day(-6), A, 10, 8, 1, 1);   // the first day in the window
  answers(h, day(-7), A, 10, 2, 1, 1);   // the day before the window: the week before
  answers(h, day(-13), A, 10, 4, 1, 1);  // the earliest day of the week before
  answers(h, day(-14), A, 10, 10, 1, 1); // outside both
  answers(h, day(-2), Bk, 5, 4, 1, 2);   // moved up a level this week
  answers(h, TODAY, Bk, 5, 5, 2, 2);
  H.lesson(h, day(-3), C, 1);
  const w = H.week(h, M.topics, TODAY, {});
  chk('week: this week is the last 7 days only', w.cur.n === 20 && w.cur.c === 17, JSON.stringify(w.cur));
  chk('week: the week before is the 7 days before that, and nothing older', w.prev.n === 20 && w.prev.c === 6, JSON.stringify(w.prev));
  chk('week: accuracy is worked out for both', Math.abs(w.cur.acc - 17 / 20) < 1e-9 && Math.abs(w.prev.acc - 0.3) < 1e-9);
  chk('week: days practised counts days with answers (a lesson-only day is not one)', w.activeDays === 3, w.activeDays);
  chk('week: skills practised', w.skills === 2, w.skills);
  chk('week: 20 questions is enough to not be an early indication', w.early === false);
  chk('week: what clicked is only what happened this week, newest first', w.clicked.length === 2 && w.clicked[0].kind === 'level' && w.clicked[0].id === Bk && w.clicked[1].kind === 'lesson' && w.clicked[1].id === C, JSON.stringify(w.clicked));
  chk('week: topics are the most practised first, with their figures', w.topics.length >= 1 && w.topics[0].n >= w.topics[w.topics.length - 1].n && w.topics.every((t) => t.title && t.n > 0) && w.topics.reduce((a, t) => a + t.n, 0) === 20, JSON.stringify(w.topics));
  chk('week: at most three topics', w.topics.length <= 3);
  const thin = H.create(TODAY, {}, {}); answers(thin, day(-1), A, 5, 5, 1, 1);
  chk('week: fewer than 20 questions is an early indication', H.week(thin, M.topics, TODAY, {}).early === true);

  // times tables rounds count as practice days and are counted
  const at = (d, hh) => new Date(d.slice(0, 4), Number(d.slice(5, 7)) - 1, Number(d.slice(8)), hh).getTime();
  const wt = H.week(thin, M.topics, TODAY, { mtc: [{ ts: at(day(-4), 9) }, { ts: at(day(-4), 17) }, { ts: at(day(-1), 12) }, { ts: at(day(-20), 12) }] });
  chk('week: times tables rounds in the window are counted, older ones are not', wt.tablesRounds === 3, wt.tablesRounds);
  chk('week: a day with only a times tables round is a practice day', wt.activeDays === 2, wt.activeDays);
})();

/* ---------- things to try together ---------- */
(function together() {
  const T = M.together;
  chk('together: every topic has two ideas, each with a title and some words', M.topics.every((t) => T.IDEAS[t.id] && T.IDEAS[t.id].length === 2 && T.IDEAS[t.id].every((i) => i.title.length > 3 && i.text.length > 40)));
  chk('together: no ideas for a topic that does not exist, and no crash', T.pick('nope', TODAY) === null);
  const wk = ['2026-03-16', '2026-03-17', '2026-03-18', '2026-03-19', '2026-03-20', '2026-03-21', '2026-03-22'].map((d) => T.pick('fractions', d).title);
  chk('together: the idea is the same from Monday to Sunday', new Set(wk).size === 1, wk.join());
  chk('together: and a different one on the next Monday (and the Sunday before)', T.pick('fractions', '2026-03-23').title !== wk[0] && T.pick('fractions', '2026-03-15').title !== wk[0]);
  const seen = new Set(); for (let i = 0; i < 28; i += 7) seen.add(T.pick('fractions', R.addDays('2026-03-02', i)).title);
  chk('together: it changes from week to week', seen.size === 2, [...seen].join());
  chk('together: nothing in the ideas needs a screen or a purchase', M.topics.every((t) => T.IDEAS[t.id].every((i) => !/\b(app|website|buy|download|tablet|phone)\b/i.test(i.text))));
})();

console.log(failures ? failures + ' FAILED' : 'history tests passed');
process.exit(failures ? 1 : 0);
