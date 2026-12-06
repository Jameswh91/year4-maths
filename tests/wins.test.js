/* Run with:  node tests/wins.test.js
   Skill checks ("Show you've got it"): the five-question check on one skill, how a pass sets the come-back check, and what a
   come-back check does. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
['core.js', 'visuals.js', 'support.js', 'skills-number.js', 'skills-other.js', 'review.js', 'papers.js', 'wins.js'].forEach((f) => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));
const M = globalThis.Maths, W = M.wins;
let failures = 0;
const chk = (name, cond, extra) => { if (!cond) { failures++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
const SK = {}; M.topics.forEach((t) => t.skills.forEach((s) => { SK[s.id] = { skill: s, topic: t }; }));
const gen = (id, lvl) => SK[id].skill.gen(lvl);
const ALL = Object.keys(SK);

chk('a check is 5 questions and four right passes', W.COUNT === 5 && W.NEED === 4 && W.LEVELS.length === 5);
chk('levels run easy to hard', W.LEVELS.join() === '1,2,2,2,3');
const t0 = M.topics[0], s0 = t0.skills[0], st = W.step(s0, t0);
chk('the step has no clock and names the skill', st.type === 'skill' && st.count === 5 && st.timed === false && st.ms === null && st.skillId === s0.id && st.title.includes(s0.name));

// every skill makes a good check: five different questions, all that skill, easy to hard
ALL.forEach((id) => {
  for (let run = 0; run < 5; run++) {
    const qs = W.build(id, gen);
    chk(id + ': five questions of that skill', qs.length === 5 && qs.every((q) => q.skill === id), qs.map((q) => q.skill));
    chk(id + ': easy to hard', qs.every((q, i) => q.lvl === W.LEVELS[i]));
    chk(id + ': no question twice', new Set(qs.map((q) => q.prompt + (q.visual || ''))).size === 5, qs.map((q) => q.prompt));
  }
});

// the record
const D0 = '2026-12-01', day = (n) => M.review.addDays(D0, n);
let rec = W.blank();
chk('nothing tried: state none, no come-back checks', W.state(rec, 'a', D0) === 'none' && W.back(rec, D0).length === 0 && W.count(rec) === 0 && W.result(rec, 'a', D0) === 'Not tried');
let r = W.record(rec, 'a', 3, 5, D0, 1000);
chk('3 of 5 does not pass; it is kept as the best', !r.passed && r.kind === 'miss' && rec.skills.a.best === 3 && rec.skills.a.tries === 1 && !rec.skills.a.passed && W.state(rec, 'a', D0) === 'tried');
r = W.record(rec, 'a', 4, 5, D0, 2000);
chk('4 of 5 passes for the first time and sets the come-back check 3 days on', r.passed && r.kind === 'first' && rec.skills.a.day === D0 && rec.skills.a.due === day(3) && rec.skills.a.best === 4 && rec.skills.a.tries === 2);
chk('passed: waiting, not yet due', W.state(rec, 'a', D0) === 'passed' && W.state(rec, 'a', day(2)) === 'passed' && !W.isBack(rec, 'a', day(2)) && W.back(rec, day(2)).length === 0);
chk('the come-back check opens on the due day and stays open', W.state(rec, 'a', day(3)) === 'back' && W.state(rec, 'a', day(9)) === 'back' && W.back(rec, day(9))[0].id === 'a' && W.back(rec, day(9))[0].since === 6);
r = W.record(rec, 'a', 5, 5, day(1), 3000);
chk('passing again before it is due is counted but changes nothing', r.kind === 'again' && rec.skills.a.due === day(3) && rec.skills.a.alone === 0 && rec.skills.a.best === 5);
r = W.record(rec, 'a', 2, 5, day(3), 4000);
chk('missing the come-back check: asked again in 3 days, still passed, not "held"', r.kind === 'slipped' && rec.skills.a.due === day(6) && rec.skills.a.passed && rec.skills.a.alone === 0 && W.state(rec, 'a', day(4)) === 'passed');
r = W.record(rec, 'a', 4, 5, day(6), 5000);
chk('passing the come-back check: held, done, nothing waiting', r.kind === 'held' && rec.skills.a.alone === 1 && rec.skills.a.aloneDay === day(6) && rec.skills.a.due === '' && W.state(rec, 'a', day(20)) === 'held' && W.back(rec, day(20)).length === 0 && W.heldCount(rec) === 1);
r = W.record(rec, 'a', 4, 5, day(20), 6000);
chk('after it is held, another pass is just counted', r.kind === 'again' && rec.skills.a.alone === 1 && rec.skills.a.due === '');
chk('a miss after it was passed never undoes the pass', (W.record(rec, 'a', 0, 5, day(21), 7000), rec.skills.a.passed && W.count(rec) === 1));
chk('result words', W.result(rec, 'a', day(21)).includes('still there') && W.result(W.fix({ skills: { b: { best: 4, total: 5, tries: 1, passed: true, day: D0, due: day(3), alone: 0 } } }), 'b', D0).includes('in 3 days'));

// the longest-waiting come-back check comes first; the history is kept and capped
rec = W.blank();
['x1', 'x2', 'x3'].forEach((id, i) => W.record(rec, id, 5, 5, day(-10 + i), 1));
chk('back: longest waiting first', W.back(rec, day(0)).map((b) => b.id).join() === 'x1,x2,x3', W.back(rec, day(0)));
for (let i = 0; i < 80; i++) W.record(rec, 'y', 1, 5, D0, 100 + i);
chk('history is capped at 60', rec.history.length === W.HISTORY_KEPT && rec.history[rec.history.length - 1].ts === 179);
chk('within: first passes and held checks in the stretch', JSON.stringify(W.within({ history: [{ ts: 5, skill: 'a', kind: 'first' }, { ts: 6, skill: 'a', kind: 'miss' }, { ts: 7, skill: 'b', kind: 'held' }, { ts: 99, skill: 'c', kind: 'first' }] }, 0, 10)) === JSON.stringify([{ skill: 'a', kind: 'first' }, { skill: 'b', kind: 'held' }]));
chk('fix: unknown skills and rubbish are dropped', JSON.stringify(W.fix({ skills: { a: { passed: true }, zz: { passed: true } }, history: 'x' }, ['a'])) === JSON.stringify({ skills: { a: { passed: true } }, history: [] }) && JSON.stringify(W.fix(null)) === JSON.stringify(W.blank()));

if (failures) { console.log(failures + ' wins test(s) failed ✘'); process.exit(1); }
console.log('wins tests passed ✔');
