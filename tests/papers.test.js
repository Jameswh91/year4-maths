/* Run with:  node tests/papers.test.js
   Practice papers: the ladder, how a paper is built, how it is marked and recorded. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
['core.js', 'visuals.js', 'support.js', 'skills-number.js', 'skills-other.js', 'papers.js'].forEach((f) => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));
const M = globalThis.Maths, P = M.papers;
let failures = 0;
const chk = (name, cond, extra) => { if (!cond) { failures++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
const SK = {}; M.topics.forEach((t) => t.skills.forEach((s) => { SK[s.id] = { skill: s, topic: t }; }));
const gen = (id, lvl) => SK[id].skill.gen(lvl);

// the ladder
chk('steps: four, numbered 1 to 4', P.STEPS.length === 4 && P.STEPS.every((s, i) => s.n === i + 1) && P.stepCount === 4);
chk('arithmetic lengths: 10, 15, 15 and 30', [1, 2, 3, 4].map((n) => P.step('arith', n).count).join() === '10,15,15,30', [1, 2, 3, 4].map((n) => P.step('arith', n).count));
chk('reasoning lengths: 7, 10, 10 and 20', [1, 2, 3, 4].map((n) => P.step('reason', n).count).join() === '7,10,10,20');
chk('only steps 3 and 4 are timed; half the time for the half paper, all of it for the full', [1, 2].every((n) => !P.step('arith', n).timed && P.step('arith', n).ms === null) && P.step('arith', 3).ms === 15 * 60000 && P.step('arith', 4).ms === 30 * 60000 && P.step('reason', 3).ms === 20 * 60000 && P.step('reason', 4).ms === 40 * 60000);
chk('a step that does not exist is nothing', P.step('arith', 0) === null && P.step('arith', 5) === null && P.step('nope', 1) === null);
chk('each step is longer than the one before, or the same length with a clock', ['arith', 'reason'].every((t) => [2, 3, 4].every((n) => P.step(t, n).count >= P.step(t, n - 1).count)));
chk('pass mark is 80 percent', P.PASS === 0.8 && P.passes(12, 15) && !P.passes(11, 15) && P.passes(8, 10) && !P.passes(7, 10) && !P.passes(0, 0));

// the blueprints use real skills, once each, and the two papers share none
['arith', 'reason'].forEach((t) => {
  const ids = P.BLUEPRINT[t].map((b) => b[0]);
  chk(t + ': every skill exists', ids.every((id) => SK[id]), ids.filter((id) => !SK[id]));
  chk(t + ': none listed twice, weights are positive whole numbers', new Set(ids).size === ids.length && P.BLUEPRINT[t].every((b) => Number.isInteger(b[1]) && b[1] > 0));
  chk(t + ': covers at least five topics', new Set(ids.map((id) => SK[id].topic.id)).size >= 5);
});
chk('the two papers share no skill', P.BLUEPRINT.arith.every(([id]) => !P.BLUEPRINT.reason.some(([r]) => r === id)));

// levels run easy to hard in the mix asked for
[1, 2, 3, 4].forEach((n) => [7, 10, 15, 20, 30].forEach((c) => {
  const l = P.levels(c, n);
  chk('levels step ' + n + ' of ' + c + ': right length, only 1 to 3, never getting easier', l.length === c && l.every((x) => x >= 1 && x <= 3) && l.every((x, i) => i === 0 || x >= l[i - 1]), l);
}));
chk('the warm-up is mostly Level 1, a real paper mostly Level 2', P.levels(10, 1).filter((x) => x === 1).length === 5 && P.levels(20, 4).filter((x) => x === 2).length === 9 && P.levels(20, 4).filter((x) => x === 3).length === 5);

// building a paper, many times
['arith', 'reason'].forEach((type) => [1, 2, 3, 4].forEach((step) => {
  const st = P.step(type, step), total = P.BLUEPRINT[type].reduce((s, b) => s + b[1], 0);
  let bad = '';
  for (let run = 0; run < 60 && !bad; run++) {
    const qs = P.build(type, step, gen);
    const count = {}; qs.forEach((q) => { count[q.skill] = (count[q.skill] || 0) + 1; });
    if (qs.length !== st.count) bad = 'length ' + qs.length;
    else if (new Set(qs.map((q) => q.prompt + (q.visual || ''))).size !== qs.length) bad = 'a question twice';
    else if (qs.some((q, i) => i && q.skill === qs[i - 1].skill)) bad = 'same skill twice running';
    else if (qs.some((q) => !P.BLUEPRINT[type].some((b) => b[0] === q.skill))) bad = 'a skill from outside the blueprint';
    else if (Object.keys(count).some((id) => count[id] > Math.max(1, Math.ceil(1.5 * st.count * P.BLUEPRINT[type].find((b) => b[0] === id)[1] / total)))) bad = 'a skill too often ' + JSON.stringify(count);
    else if (qs.some((q, i) => q.lvl !== P.levels(st.count, step)[i] || q.paperNo !== i + 1)) bad = 'levels or numbering';
    else if (qs.some((q) => !M.mark(q, String(q.answer)).ok)) bad = 'the right answer is not marked right: ' + qs.find((q) => !M.mark(q, String(q.answer)).ok).prompt;
    else if (qs.some((q) => q.op === undefined && false)) bad = '';
  }
  chk(type + ' step ' + step + ': 60 papers are the right length, varied, in blueprint, easy to hard, and every answer marks right', !bad, bad);
}));
chk('a full arithmetic paper spreads over many topics', (() => { const t = new Set(); for (let i = 0; i < 20; i++) P.build('arith', 4, gen).forEach((q) => t.add(SK[q.skill].topic.id)); return t.size >= 5; })());
chk('a paper still builds if every question comes out the same (it gives up after 20 tries rather than looping)', P.build('arith', 1, () => ({ prompt: 'same', answer: 1, kind: 'number' })).length === 10);

// marking a paper
const topicOf = (id) => SK[id].topic.id;
(function analyse() {
  const r = [{ skill: 'as-add', ok: true }, { skill: 'as-sub', ok: false }, { skill: 'as-sub', ok: false }, { skill: 'md-tables', ok: false }, { skill: 'md-tables', ok: true }, { skill: 'fr-equiv', ok: true }];
  const a = P.analyse(r, topicOf);
  chk('analyse: score and total', a.score === 3 && a.total === 6);
  chk('analyse: marks by topic', JSON.stringify(a.byTopic) === JSON.stringify({ addsub: { score: 1, total: 3 }, muldiv: { score: 1, total: 2 }, fractions: { score: 1, total: 1 } }), a.byTopic);
  chk('analyse: the skills that lost marks, costliest first, none that lost nothing', JSON.stringify(a.lost) === JSON.stringify([{ skill: 'as-sub', lost: 2 }, { skill: 'md-tables', lost: 1 }]), a.lost);
  chk('analyse: nothing answered is nothing, not a crash', (() => { const z = P.analyse([], topicOf); return z.score === 0 && z.total === 0 && z.lost.length === 0; })());
  chk('analyse: a perfect paper loses nothing', P.analyse([{ skill: 'as-add', ok: true }], topicOf).lost.length === 0);
})();

// recording and opening the ladder
(function ladder() {
  const rec = P.blank(), now = 1000;
  chk('ladder: a new learner has step 1 open on both papers', P.open(rec, 'arith') === 1 && P.open(rec, 'reason') === 1);
  let r = P.record(rec, 'arith', 1, 7, 10, 90000, now);
  chk('ladder: under 80 percent opens nothing, and the try is kept', !r.passed && r.opened === 0 && P.open(rec, 'arith') === 1 && rec.arith.steps[1].tries === 1 && rec.arith.steps[1].best === 7 && !rec.arith.steps[1].passed);
  r = P.record(rec, 'arith', 1, 8, 10, 80000, now + 1);
  chk('ladder: 8 out of 10 passes and opens step 2', r.passed && r.opened === 2 && P.open(rec, 'arith') === 2 && P.isPassed(rec, 'arith', 1));
  chk('ladder: the other paper is untouched', P.open(rec, 'reason') === 1 && rec.reason.history.length === 0);
  r = P.record(rec, 'arith', 1, 10, 10, 70000, now + 2);
  chk('ladder: passing a step again opens nothing new', r.passed && r.opened === 0 && P.open(rec, 'arith') === 2 && rec.arith.steps[1].best === 10 && rec.arith.steps[1].tries === 3);
  P.record(rec, 'arith', 1, 5, 10, 70000, now + 3);
  chk('ladder: a worse try later never takes a pass or the best away', P.isPassed(rec, 'arith', 1) && rec.arith.steps[1].best === 10 && P.open(rec, 'arith') === 2);
  P.record(rec, 'arith', 3, 15, 15, 1, now + 4);
  chk('ladder: passing step 3 does not open 4 while step 2 is not passed (no skipping)', P.open(rec, 'arith') === 2);
  P.record(rec, 'arith', 2, 12, 15, 1, now + 5); P.record(rec, 'arith', 3, 12, 15, 1, now + 6);
  chk('ladder: passing in order opens each step, up to the full paper', P.open(rec, 'arith') === 4);
  r = P.record(rec, 'arith', 4, 28, 30, 1500000, now + 7);
  chk('ladder: the full paper is the top: passing it opens nothing more', r.passed && r.opened === 0 && P.open(rec, 'arith') === 4);
  chk('ladder: best is compared as a share, not a number of marks (a longer paper does not beat a shorter one by being longer)', (() => { const x = P.blank(); P.record(x, 'arith', 1, 9, 10, 1, 1); P.record(x, 'arith', 1, 9, 12, 1, 2); return x.arith.steps[1].best === 9 && x.arith.steps[1].total === 10; })());
  chk('ladder: history keeps the time, and at most 60 papers', (() => { const x = P.blank(); for (let i = 0; i < 80; i++) P.record(x, 'reason', 1, 1, 7, 1234.6, i); return x.reason.history.length === 60 && x.reason.history[59].ms === 1235 && x.reason.history[0].ts === 20; })());
  chk('ladder: nonsense time is kept as 0', (() => { const x = P.blank(); P.record(x, 'arith', 1, 1, 7, NaN, 1); return x.arith.history[0].ms === 0; })());
  chk('fix: an old save with nothing is made whole; nonsense is ignored', (() => { const f = P.fix(undefined); const g = P.fix({ arith: 5, reason: { steps: { 1: { best: 1, total: 2, tries: 1, passed: false } }, history: 'x' } }); return f.arith.steps && f.reason.history.length === 0 && g.reason.steps[1].best === 1 && Array.isArray(g.reason.history) && g.arith.history.length === 0; })());
})();

chk('clock reads minutes and seconds, and never goes below zero', P.clock(125000) === '2:05' && P.clock(59001) === '1:00' && P.clock(0) === '0:00' && P.clock(-5000) === '0:00');
chk('minutes read in words', P.minutes(60000) === '1 minute' && P.minutes(1800000) === '30 minutes');

console.log(failures ? failures + ' papers checks FAILED' : 'Papers: all checks passed');
process.exit(failures ? 1 : 0);
