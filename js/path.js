/* My path: the route through the year. Work through each topic's skills until they are all secure, take that topic's checkpoint
   (a short NFER-style practice paper on just that topic), and when every topic has its checkpoint passed the full practice papers
   (js/papers.js) are the finale. Pure logic (no DOM) so it can be tested in node.

   Nothing here is locked except the checkpoint, and that only opens when every skill in the topic is Secure (the app's own
   measure, History.state): she can practise any topic, take any paper, at any time. The path is where the app says "this is next",
   and it is what the child's screens and the Parent view both show.

   A checkpoint is a measure, not practice: it changes none of her levels or review schedule. */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const P = M.papers, H = M.history;
  const Path = (M.path = {});

  Path.COUNT = 10;                 // questions in a checkpoint
  Path.MIX = [0.2, 0.5, 0.3];      // the share at skill Level 1, 2 and 3: easy to hard, and harder than a warm-up
  Path.HISTORY_KEPT = 60;
  Path.PASS = P.PASS;

  /* ---------- her record ---------- */
  /* { topics: { place: { best, total, tries, passed } }, history: [{ ts, topic, score, total, ms }] } */
  Path.blank = () => ({ topics: {}, history: [] });
  Path.fix = function (x, topicIds) {
    const out = Path.blank(); x = x && typeof x === 'object' ? x : {};
    if (x.topics && typeof x.topics === 'object') Object.keys(x.topics).forEach((id) => { if (!topicIds || topicIds.indexOf(id) !== -1) out.topics[id] = x.topics[id]; });
    if (Array.isArray(x.history)) out.history = x.history;
    return out;
  };
  Path.isPassed = (rec, id) => !!(rec && rec.topics[id] && rec.topics[id].passed);
  Path.tries = (rec, id) => (rec && rec.topics[id] ? rec.topics[id].tries : 0);
  /* Write a finished checkpoint into her record. Returns { passed, first } where first is true the first time it is passed */
  Path.record = function (rec, id, score, total, ms, now) {
    const prev = rec.topics[id] || { best: 0, total: 0, tries: 0, passed: false };
    const better = total > 0 && (prev.total === 0 || score / total > prev.best / prev.total);
    const passed = P.passes(score, total);
    rec.topics[id] = { best: better ? score : prev.best, total: better ? total : prev.total, tries: prev.tries + 1, passed: prev.passed || passed };
    rec.history.push({ ts: now, topic: id, score, total, ms: Number.isFinite(ms) ? Math.round(ms) : 0 });
    if (rec.history.length > Path.HISTORY_KEPT) rec.history.splice(0, rec.history.length - Path.HISTORY_KEPT);
    return { passed, first: passed && !prev.passed };
  };

  /* The topics whose checkpoint she passed for the first time (as far as the kept history goes) between two times (ms), oldest first */
  Path.passedIn = function (rec, from, to) {
    const seen = new Set(), out = [];
    ((rec && rec.history) || []).forEach((h) => {
      if (!P.passes(h.score, h.total) || seen.has(h.topic)) return;
      seen.add(h.topic);
      if (h.ts >= from && h.ts <= to) out.push(h.topic);
    });
    return out;
  };
  /* A topic's checkpoint in a few words, for the Parent view, the weekly summary and the report */
  Path.result = (t) => (t.passed ? 'Passed · ' + t.best + ' out of ' + t.outOf : t.tries ? 'Best ' + t.best + ' out of ' + t.outOf : t.open ? 'Ready' : 'Not open yet');
  /* The same, shorter, for the one-page report */
  Path.short = (t) => (t.passed ? 'Passed ' + t.best + '/' + t.outOf : t.tries ? 'Best ' + t.best + '/' + t.outOf : t.open ? 'Ready' : 'Not open');
  /* "My path: 2 of 8 topic checkpoints passed. Next: Fractions, 3 of 5 skills secure." (the overview is Path.overview's) */
  Path.line = function (ov) {
    const n = ov.next;
    const next = n.kind === 'checkpoint' ? ' Next: the ' + n.topic.title + ' checkpoint.'
      : n.kind === 'practise' ? ' Next: ' + n.topic.title + ', ' + n.topic.secure + ' of ' + n.topic.total + ' skills secure.'
      : n.kind === 'papers' ? ' Ready for the full practice papers.' : ' Every checkpoint and both full papers are passed.';
    return 'My path: ' + ov.passed + ' of ' + ov.count + ' topic checkpoints passed.' + next;
  };

  /* ---------- the checkpoint paper ---------- */
  /* Described like a paper step (see P.step) so the same screens can run it */
  Path.step = (topic) => ({ type: 'topic', topicId: topic.id, n: 1, name: 'Checkpoint', note: topic.title, title: topic.title + ' checkpoint', count: Path.COUNT, timed: false, ms: null });
  Path.levels = function (count) {
    const n1 = Math.round(count * Path.MIX[0]), n3 = Math.round(count * Path.MIX[2]), out = [];
    for (let i = 0; i < count; i++) out.push(i < n1 ? 1 : i >= count - n3 ? 3 : 2);
    return out;
  };
  Path.build = (topic, gen) => P.buildFrom(topic.skills.map((s) => [s.id, 1]), Path.COUNT, Path.levels(Path.COUNT), gen);

  /* ---------- where she is ---------- */
  /* One topic: how many of its skills are Secure, whether the checkpoint is open, and where she stands.
       status  'new' (nothing tried), 'working', 'ready' (checkpoint open, not passed) or 'passed'
     A checkpoint that has been opened stays open (she has taken it), even if a skill slips back. */
  Path.topic = function (topic, stateOf, rec) {
    const states = topic.skills.map((s) => stateOf(s.id));
    const secure = states.filter((st) => H.isSecure(st)).length, started = states.filter((st) => st !== null).length;
    const r = rec && rec.topics[topic.id], passed = !!(r && r.passed), tries = r ? r.tries : 0;
    const open = secure === topic.skills.length || tries > 0;
    return {
      id: topic.id, title: topic.title, icon: topic.icon, color: topic.color, total: topic.skills.length, secure, started, open, passed, tries,
      best: r ? r.best : 0, outOf: r ? r.total : 0,
      status: passed ? 'passed' : open ? 'ready' : started ? 'working' : 'new',
      todo: topic.skills.filter((s, i) => !H.isSecure(states[i])).map((s) => s.id), // the skills still to make Secure
    };
  };

  /* The whole path. papersRec is her practice-papers record; the full papers (step 4) are the finale.
       next: the one thing to do now
         { kind: 'checkpoint', topic } | { kind: 'practise', topic, skills } | { kind: 'papers' } | { kind: 'done' } */
  Path.overview = function (topics, stateOf, rec, papersRec) {
    const list = topics.map((t) => Path.topic(t, stateOf, rec));
    const passed = list.filter((t) => t.passed).length, all = passed === list.length;
    const fullPassed = P.TYPES.filter((t) => P.isPassed(papersRec, t, P.stepCount)), finished = all && fullPassed.length === P.TYPES.length;
    let next;
    const t = list.find((x) => !x.passed);
    if (t) next = t.open ? { kind: 'checkpoint', topic: t } : { kind: 'practise', topic: t, skills: t.todo };
    else next = finished ? { kind: 'done' } : { kind: 'papers' };
    const secure = list.reduce((a, x) => a + x.secure, 0), skills = list.reduce((a, x) => a + x.total, 0);
    return { topics: list, passed, count: list.length, ready: all, finished, fullPassed, next, secure, skills };
  };
})(typeof window !== 'undefined' ? window : globalThis);
