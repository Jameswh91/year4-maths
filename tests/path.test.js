/* Run with:  node tests/path.test.js
   My path: the topic checkpoints, what opens them, what is next, and how a checkpoint is recorded. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
['core.js', 'visuals.js', 'support.js', 'skills-number.js', 'skills-other.js', 'review.js', 'papers.js', 'history.js', 'path.js'].forEach((f) => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));
const M = globalThis.Maths, P = M.papers, Path = M.path, H = M.history;
let failures = 0;
const chk = (name, cond, extra) => { if (!cond) { failures++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
const SK = {}; M.topics.forEach((t) => t.skills.forEach((s) => { SK[s.id] = { skill: s, topic: t }; }));
const gen = (id, lvl) => SK[id].skill.gen(lvl);
const T = (id) => M.topics.find((t) => t.id === id);

// the state of a skill from what the app stores
chk('stateOf: nothing stored is not tried', H.stateOf(undefined, undefined) === null);
chk('stateOf: a check-up result counts when there is no practice', H.stateOf(undefined, { status: 'secure' }) === 'secure');
chk('stateOf: level 2 with 7 in 10 right is secure', H.stateOf({ lvl: 2, recent: [1, 1, 1, 1, 1, 1, 1, 0, 0, 0] }, null) === 'secure');
chk('stateOf: level 1 never gets past building, however well it goes', H.stateOf({ lvl: 1, recent: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1] }, null) === 'building');
chk('stateOf: level 3 with 9 in 10 is strong; fewer than 5 answers falls back to the check-up', H.stateOf({ lvl: 3, recent: [1, 1, 1, 1, 1, 1, 1, 1, 1, 0] }, null) === 'strong' && H.stateOf({ lvl: 3, recent: [1, 1, 1] }, { status: 'gap' }) === 'gap');

// the checkpoint paper
chk('a checkpoint is 10 questions with no clock', Path.COUNT === 10 && Path.step(T('place')).count === 10 && Path.step(T('place')).timed === false && Path.step(T('place')).ms === null);
chk('levels run easy to hard: 2, 5 and 3 of 10', Path.levels(10).join() === '1,1,2,2,2,2,2,3,3,3', Path.levels(10));
M.topics.forEach((t) => {
  for (let run = 0; run < 20; run++) {
    const qs = Path.build(t, gen), ids = t.skills.map((s) => s.id);
    chk(t.id + ': 10 questions, all from the topic, easy to hard', qs.length === 10 && qs.every((q) => ids.indexOf(q.skill) !== -1) && qs.every((q, i) => i === 0 || q.lvl >= qs[i - 1].lvl), qs.map((q) => q.skill + q.lvl));
    chk(t.id + ': no skill twice running; no question twice', qs.every((q, i) => i === 0 || q.skill !== qs[i - 1].skill) && new Set(qs.map((q) => q.prompt + (q.visual || ''))).size === 10);
    chk(t.id + ': no skill takes more than 6 of the 10 marks (a spread)', Math.max.apply(null, ids.map((id) => qs.filter((q) => q.skill === id).length)) <= Math.ceil(1.5 * 10 / ids.length), qs.map((q) => q.skill));
  }
});
chk('a full paper still builds the way it did', P.build('arith', 4, gen).length === 30 && P.build('reason', 2, gen).length === 10);

// recording
const rec = Path.blank();
chk('blank record: nothing passed, nothing tried', !Path.isPassed(rec, 'place') && Path.tries(rec, 'place') === 0);
let out = Path.record(rec, 'place', 6, 10, 90000, 1000);
chk('6 of 10 is not a pass', out.passed === false && out.first === false && rec.topics.place.tries === 1 && rec.topics.place.best === 6 && !Path.isPassed(rec, 'place'));
out = Path.record(rec, 'place', 8, 10, 80000, 2000);
chk('8 of 10 passes, and is the first time', out.passed && out.first && Path.isPassed(rec, 'place') && rec.topics.place.best === 8 && rec.topics.place.tries === 2);
out = Path.record(rec, 'place', 3, 10, 80000, 3000);
chk('a worse try later changes neither the best nor the pass', !out.passed && !out.first && rec.topics.place.best === 8 && rec.topics.place.passed && rec.topics.place.tries === 3);
out = Path.record(rec, 'place', 10, 10, 80000, 4000);
chk('a pass after a pass is not "first"', out.passed && !out.first && rec.topics.place.best === 10);
chk('history keeps each try, newest last', rec.history.length === 4 && rec.history[3].score === 10 && rec.history[0].topic === 'place');
for (let i = 0; i < 80; i++) Path.record(rec, 'addsub', 5, 10, 1000, i);
chk('history is capped', rec.history.length === Path.HISTORY_KEPT);
chk('fix: an old save with no path loads blank, junk is dropped, unknown topics are dropped', JSON.stringify(Path.fix(undefined)) === JSON.stringify(Path.blank()) && JSON.stringify(Path.fix('x', ['place'])) === JSON.stringify(Path.blank()) && Object.keys(Path.fix({ topics: { place: { best: 1 }, nope: {} } }, ['place']).topics).join() === 'place');

// where she is, topic by topic
const states = {}; const stateOf = (id) => (id in states ? states[id] : null);
const setTopic = (id, st) => T(id).skills.forEach((s) => { states[s.id] = st; });
const blankRec = () => Path.blank();
let ov = Path.overview(M.topics, stateOf, blankRec(), P.blank());
chk('a new learner: every topic is new, none open, next is to practise the first topic', ov.topics.every((t) => t.status === 'new' && !t.open) && ov.next.kind === 'practise' && ov.next.topic.id === M.topics[0].id && ov.next.skills.length === T('place').skills.length, ov.next);
T('place').skills.slice(0, 2).forEach((s) => { states[s.id] = 'secure'; });
states[T('place').skills[2].id] = 'building';
ov = Path.overview(M.topics, stateOf, blankRec(), P.blank());
chk('part way: working, 2 secure, checkpoint not open, and the next skills are the ones not secure', ov.topics[0].status === 'working' && ov.topics[0].secure === 2 && !ov.topics[0].open && ov.next.kind === 'practise' && ov.next.skills.length === T('place').skills.length - 2 && ov.next.skills.indexOf(T('place').skills[0].id) === -1, ov.next);
setTopic('place', 'strong');
ov = Path.overview(M.topics, stateOf, blankRec(), P.blank());
chk('every skill secure or strong opens the checkpoint, and it is next', ov.topics[0].status === 'ready' && ov.topics[0].open && ov.next.kind === 'checkpoint' && ov.next.topic.id === 'place');
const r2 = blankRec(); Path.record(r2, 'place', 5, 10, 1, 1);
states[T('place').skills[0].id] = 'gap';
ov = Path.overview(M.topics, stateOf, r2, P.blank());
chk('once she has tried a checkpoint it stays open, even if a skill slips', ov.topics[0].open && ov.topics[0].status === 'ready' && ov.topics[0].tries === 1 && ov.next.kind === 'checkpoint');
Path.record(r2, 'place', 9, 10, 1, 2);
ov = Path.overview(M.topics, stateOf, r2, P.blank());
chk('passing it makes the topic passed, and next moves on to the next topic', ov.topics[0].status === 'passed' && ov.passed === 1 && ov.next.topic.id === M.topics[1].id && ov.next.kind === 'practise', ov.next);
chk('a passed topic keeps its marks', ov.topics[0].best === 9 && ov.topics[0].outOf === 10);

// the end of the path
const all = blankRec(); M.topics.forEach((t) => Path.record(all, t.id, 8, 10, 1, 1));
ov = Path.overview(M.topics, stateOf, all, P.blank());
chk('every checkpoint passed: ready for the full papers, which are next', ov.ready && ov.passed === M.topics.length && !ov.finished && ov.next.kind === 'papers');
const pr = P.blank(); P.record(pr, 'arith', 4, 26, 30, 1, 1);
ov = Path.overview(M.topics, stateOf, all, pr);
chk('one full paper passed is not the end', !ov.finished && ov.fullPassed.join() === 'arith' && ov.next.kind === 'papers');
P.record(pr, 'reason', 4, 18, 20, 1, 1);
ov = Path.overview(M.topics, stateOf, all, pr);
chk('both full papers passed after every checkpoint: done', ov.finished && ov.next.kind === 'done');
const pr2 = P.blank(); P.record(pr2, 'arith', 4, 28, 30, 1, 1); P.record(pr2, 'reason', 4, 19, 20, 1, 1);
ov = Path.overview(M.topics, stateOf, blankRec(), pr2);
chk('full papers passed early do not finish the path: the topics still come first', !ov.finished && ov.next.kind === 'practise');
chk('the counts add up', ov.count === 8 && ov.skills === 50 && ov.secure <= 50);


// what the Parent view says: wording, and what was passed in a given stretch of time
const DAY = 86400000;
const hist = Path.blank();
Path.record(hist, 'place', 6, 10, 1, 1 * DAY);     // a try that did not pass
Path.record(hist, 'place', 9, 10, 1, 3 * DAY);     // first pass
Path.record(hist, 'place', 10, 10, 1, 8 * DAY);    // a later pass is not "new"
Path.record(hist, 'addsub', 8, 10, 1, 9 * DAY);
chk('passedIn: the first pass in the stretch, not a failed try or a repeat', Path.passedIn(hist, 0, 5 * DAY).join() === 'place' && Path.passedIn(hist, 5 * DAY, 20 * DAY).join() === 'addsub' && Path.passedIn(hist, 0, 20 * DAY).join() === 'place,addsub');
chk('passedIn: nothing when nothing was passed, or with no history', Path.passedIn(hist, 100 * DAY, 200 * DAY).length === 0 && Path.passedIn(undefined, 0, 1).length === 0);
chk('result: passed, best so far, ready, and not open', Path.result({ passed: true, best: 9, outOf: 10 }) === 'Passed · 9 out of 10' && Path.result({ passed: false, tries: 2, best: 5, outOf: 10 }) === 'Best 5 out of 10' && Path.result({ passed: false, tries: 0, open: true }) === 'Ready' && Path.result({ passed: false, tries: 0, open: false }) === 'Not open yet');
let lineOv = Path.overview(M.topics, () => null, Path.blank(), P.blank());
chk('line: a new learner', Path.line(lineOv) === 'My path: 0 of 8 topic checkpoints passed. Next: Place value, 0 of 8 skills secure.', Path.line(lineOv));
const lineStates = {}; T('place').skills.forEach((k) => { lineStates[k.id] = 'secure'; });
lineOv = Path.overview(M.topics, (id) => lineStates[id] || null, Path.blank(), P.blank());
chk('line: a checkpoint ready', Path.line(lineOv) === 'My path: 0 of 8 topic checkpoints passed. Next: the Place value checkpoint.');
const allPassed = Path.blank(); M.topics.forEach((t) => Path.record(allPassed, t.id, 9, 10, 1, 1));
chk('line: ready for the papers, then done', /Ready for the full practice papers\.$/.test(Path.line(Path.overview(M.topics, () => null, allPassed, P.blank()))));
const bothFull = P.blank(); P.record(bothFull, 'arith', 4, 28, 30, 1, 1); P.record(bothFull, 'reason', 4, 19, 20, 1, 1);
chk('line: done', /both full papers are passed\.$/.test(Path.line(Path.overview(M.topics, () => null, allPassed, bothFull))));
// the papers
const pr3 = P.blank();
chk('papers line: a new learner is at step 1 of each', P.line(pr3) === 'Practice papers: Arithmetic step 1 of 4, Reasoning step 1 of 4.');
P.record(pr3, 'arith', 1, 9, 10, 1, 1 * DAY); P.record(pr3, 'arith', 2, 14, 15, 1, 3 * DAY); P.record(pr3, 'arith', 2, 15, 15, 1, 9 * DAY); P.record(pr3, 'reason', 1, 3, 7, 1, 4 * DAY); P.record(pr3, 'reason', 1, 7, 7, 1, 5 * DAY);
chk('papers line: the step she is on, and a passed full paper', P.line(pr3) === 'Practice papers: Arithmetic step 3 of 4, Reasoning step 2 of 4.' && /Reasoning full paper passed/.test(P.line(bothFull)));
chk('papers passedIn: first passes in the stretch only, oldest first', JSON.stringify(P.passedIn(pr3, 0, 5 * DAY).map((x) => x.type + x.step)) === JSON.stringify(['arith1', 'arith2', 'reason1']), P.passedIn(pr3, 0, 5 * DAY));
chk('papers passedIn: a repeat pass later is not new', P.passedIn(pr3, 6 * DAY, 20 * DAY).length === 0);

if (failures) { console.log(failures + ' path test(s) failed ✘'); process.exit(1); }
console.log('path tests passed ✔');
