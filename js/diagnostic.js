/* "Find my gaps": a short adaptive check-up per skill. Pure logic (no DOM) so it can be tested in node.

   Each skill gets 2 or 3 questions, starting in the middle (level 2):
     level 2 right  -> try level 3.  Right: STRONG.  Wrong: re-check level 2.  Right: SECURE.  Wrong: BUILDING.
     level 2 wrong  -> try level 1.   Wrong: GAP.    Right: re-check level 2.  Right or wrong: BUILDING.
   Secure needs level 2 right twice, so one slip or one lucky guess cannot settle a skill on its own. */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const D = (M.diag = {});

  /* label shown to the child and parent, plus the practice level each verdict starts her at */
  D.STATUS = {
    strong: { label: 'Strong', lvl: 3, rank: 3 },
    secure: { label: 'Secure', lvl: 2, rank: 2 },
    building: { label: 'Getting there', lvl: 1, rank: 1 },
    gap: { label: 'Practise next', lvl: 1, rank: 0 },
  };

  /* hist = [{lvl, ok}, ...] answers so far for one skill.
     Returns {ask: level} for the next question, or {done: 'strong'|'secure'|'building'|'gap'} */
  D.plan = function (hist) {
    const n = hist.length;
    if (n === 0) return { ask: 2 };
    const a = hist[0], b = hist[1], c = hist[2];
    if (a.ok) {
      if (n === 1) return { ask: 3 };
      if (b.ok) return { done: 'strong' };
      if (n === 2) return { ask: 2 };
      return { done: c.ok ? 'secure' : 'building' };
    }
    if (n === 1) return { ask: 1 };
    if (!b.ok) return { done: 'gap' };
    if (n === 2) return { ask: 2 };
    return { done: 'building' };
  };

  /* Write a finished skill's result into a skill record (the same shape the practice engine uses) */
  D.apply = function (rec, status, hist) {
    rec.lvl = D.STATUS[status].lvl;
    rec.streak = 0;
    hist.forEach((h) => { rec.n++; if (h.ok) rec.c++; rec.recent.push(h.ok ? 1 : 0); });
    while (rec.recent.length > 10) rec.recent.shift();
    return rec;
  };

  /* Summary of one topic's check-up from store.diag.skills */
  D.topicSummary = function (topic, diagSkills) {
    const counts = { strong: 0, secure: 0, building: 0, gap: 0 };
    let checked = 0;
    topic.skills.forEach((s) => { const d = diagSkills[s.id]; if (d) { checked++; counts[d.status]++; } });
    return { counts, checked, total: topic.skills.length, complete: checked === topic.skills.length };
  };

  /* Skills to practise next: gaps first, then "getting there"; oldest/lowest first within a group */
  D.focus = function (diagSkills) {
    return Object.keys(diagSkills)
      .filter((id) => diagSkills[id].status === 'gap' || diagSkills[id].status === 'building')
      .sort((x, y) => D.STATUS[diagSkills[x].status].rank - D.STATUS[diagSkills[y].status].rank);
  };

  D.topicsComplete = (topics, diagSkills) => topics.filter((t) => D.topicSummary(t, diagSkills).complete).length;
})(typeof window !== 'undefined' ? window : globalThis);
