/* Skill checks ("Show you've got it"): a five-question check on ONE skill, a win she can reach in a single sitting, and the same
   check again a few days later to see whether she can still do it on her own. Pure logic (no DOM) so it can be tested in node.

   Like a checkpoint it is a measure, not practice: no hints while she answers, and it changes none of her levels or review
   schedule. It is never locked: any skill she has tried can be checked, so a strong child is not held back.

   Her record: { skills: { id: { best, total, tries, passed, day, due, alone, aloneDay } }, history: [...] }
     passed    she has passed it at least once (80%: four out of five)
     day       the day she first passed
     due       the day the come-back check opens ('' when none is waiting)
     alone     how many come-back checks she has passed
     aloneDay  the day she last passed one */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const P = M.papers, R = M.review;
  const W = (M.wins = {});

  W.COUNT = 5;                 // questions in a check
  W.LEVELS = [1, 2, 2, 2, 3];  // skill Level of each question: easy to hard, the same for everyone so two checks compare
  W.PASS = P.PASS;             // four out of five
  W.NEED = Math.ceil(W.PASS * W.COUNT - 1e-9);
  W.RETRY_DAYS = 3;            // days after a pass before it is asked again
  W.HISTORY_KEPT = 60;

  W.blank = () => ({ skills: {}, history: [] });
  W.fix = function (x, ids) {
    const out = W.blank(); x = x && typeof x === 'object' ? x : {};
    if (x.skills && typeof x.skills === 'object') Object.keys(x.skills).forEach((id) => { if (!ids || ids.indexOf(id) !== -1) out.skills[id] = x.skills[id]; });
    if (Array.isArray(x.history)) out.history = x.history;
    return out;
  };

  /* The check, described like a paper step so the paper screens can run it */
  W.step = (skill, topic) => ({ type: 'skill', skillId: skill.id, topicId: topic.id, n: 1, name: 'Skill check', note: skill.name, title: skill.name + ' check', count: W.COUNT, timed: false, ms: null });
  W.build = (id, gen) => P.buildFrom([[id, 1]], W.COUNT, W.LEVELS.slice(), gen);

  /* ---------- where a skill stands ---------- */
  const get = (rec, id) => (rec && rec.skills && rec.skills[id]) || null;
  W.isPassed = (rec, id) => !!(get(rec, id) && get(rec, id).passed);
  W.tries = (rec, id) => (get(rec, id) ? get(rec, id).tries : 0);
  /* The come-back check is open: she passed, enough days have gone by, and she has not yet shown it again */
  W.isBack = (rec, id, today) => { const x = get(rec, id); return !!(x && x.passed && x.due && x.due <= today); };
  /* 'none' (not tried), 'tried' (not yet passed), 'passed' (waiting for the come-back check), 'back' (come-back check open) or 'held' (shown it again) */
  W.state = function (rec, id, today) {
    const x = get(rec, id);
    if (!x) return 'none';
    if (!x.passed) return 'tried';
    if (W.isBack(rec, id, today)) return 'back';
    return x.due ? 'passed' : x.alone ? 'held' : 'passed';
  };
  /* The skills whose come-back check is open, longest waiting first: [{ id, since (days past due), day (the day she first passed) }] */
  W.back = function (rec, today) {
    return Object.keys((rec && rec.skills) || {}).filter((id) => W.isBack(rec, id, today))
      .map((id) => ({ id, since: R.daysBetween(rec.skills[id].due, today), day: rec.skills[id].day }))
      .sort((a, b) => b.since - a.since || (a.id < b.id ? -1 : 1));
  };
  W.count = (rec) => Object.keys((rec && rec.skills) || {}).filter((id) => rec.skills[id].passed).length;
  W.heldCount = (rec) => Object.keys((rec && rec.skills) || {}).filter((id) => rec.skills[id].alone > 0).length;

  /* ---------- writing a result ----------
     Returns { passed, kind } where kind is
       'first'    passed for the first time: the come-back check is set for RETRY_DAYS days on
       'held'     passed again once the come-back check was open: she can still do it on her own
       'slipped'  missed it once the come-back check was open: it is asked again in RETRY_DAYS days
       'again'    passed again before the come-back check was open, or after it was done: counted, nothing else changes
       'miss'     not passed yet */
  W.record = function (rec, id, score, total, today, now) {
    const prev = get(rec, id) || { best: 0, total: 0, tries: 0, passed: false, day: '', due: '', alone: 0, aloneDay: '' };
    const better = total > 0 && (prev.total === 0 || score / total > prev.best / prev.total);
    const passed = P.passes(score, total), wasBack = W.isBack(rec, id, today);
    const next = { best: better ? score : prev.best, total: better ? total : prev.total, tries: prev.tries + 1, passed: prev.passed || passed, day: prev.day, due: prev.due, alone: prev.alone, aloneDay: prev.aloneDay };
    let kind;
    if (!prev.passed) {
      if (passed) { next.day = today; next.due = R.addDays(today, W.RETRY_DAYS); kind = 'first'; } else kind = 'miss';
    } else if (wasBack) {
      if (passed) { next.alone = prev.alone + 1; next.aloneDay = today; next.due = ''; kind = 'held'; } else { next.due = R.addDays(today, W.RETRY_DAYS); kind = 'slipped'; }
    } else kind = passed ? 'again' : 'miss';
    rec.skills[id] = next;
    rec.history.push({ ts: now, skill: id, score, total, kind });
    if (rec.history.length > W.HISTORY_KEPT) rec.history.splice(0, rec.history.length - W.HISTORY_KEPT);
    return { passed, kind };
  };

  /* What happened between two times (ms), for the weekly summary: [{ skill, kind: 'first' | 'held' }], oldest first */
  W.within = function (rec, from, to) {
    return ((rec && rec.history) || []).filter((h) => (h.kind === 'first' || h.kind === 'held') && h.ts >= from && h.ts <= to).map((h) => ({ skill: h.skill, kind: h.kind }));
  };

  /* A skill's result in a few words, for the Parent view and the topic page */
  W.result = function (rec, id, today) {
    const x = get(rec, id), s = W.state(rec, id, today);
    if (!x) return 'Not tried';
    const best = 'best ' + x.best + ' out of ' + x.total;
    if (s === 'tried') return 'Not passed yet, ' + best;
    if (s === 'back') return 'Passed, ' + best + '. Come-back check ready';
    if (s === 'held') return 'Passed, and still there on her own (' + best + ')';
    const d = R.daysBetween(today, x.due);
    return 'Passed, ' + best + '. Come-back check ' + (d <= 1 ? 'tomorrow' : 'in ' + d + ' days');
  };
})(typeof window !== 'undefined' ? window : globalThis);
