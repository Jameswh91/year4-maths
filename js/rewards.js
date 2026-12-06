/* Rewards: stars per session, a day streak and badges. Pure logic (no DOM) so it can be tested in node. */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const R = (M.rewards = {});

  /* ---------- days and streaks ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  R.dayKey = (d) => { d = d || new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  /* Consecutive days practised. Still alive if she practised yesterday but hasn't yet today. */
  R.dayStreak = function (days, today) {
    const d = new Date(today || new Date());
    d.setHours(12, 0, 0, 0);
    if (!days[R.dayKey(d)]) d.setDate(d.getDate() - 1);
    let n = 0;
    while (days[R.dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  };
  /* Last n days oldest-first: [{key, on, today, label}] */
  R.recentDays = function (days, n, today) {
    const out = [], d = new Date(today || new Date());
    d.setHours(12, 0, 0, 0);
    for (let i = n - 1; i >= 0; i--) {
      const x = new Date(d); x.setDate(d.getDate() - i);
      out.push({ key: R.dayKey(x), on: !!days[R.dayKey(x)], today: i === 0, label: 'SMTWTFS'[x.getDay()] });
    }
    return out;
  };

  /* ---------- stars ---------- */
  /* A round earns stars only if at least half of it was right: 1 star for 50%+, 2 for 70%+, 3 for 90%+. Below that it earns
     nothing (so answering at random for coins does not pay), but the round still counts toward her levels and review schedule. */
  R.FLOOR = 0.5;
  R.earns = (score, total) => total > 0 && score / total >= R.FLOOR;
  R.starsFor = (score, total) => { const p = total ? score / total : 0; return p >= 0.9 ? 3 : p >= 0.7 ? 2 : p >= R.FLOOR ? 1 : 0; };
  /* Stars per skill (0-3) used for progress meters and the topic badges */
  R.skillStars = function (r) {
    if (!r || !r.n) return 0;
    const acc = r.recent.length ? r.recent.reduce((a, b) => a + b, 0) / r.recent.length : 0;
    if (r.lvl >= 3 && r.recent.length >= 6 && acc >= 0.8) return 3;
    return Math.min(2, r.lvl);
  };

  /* ---------- badges ---------- */
  // only rounds that earned something count as rounds finished (a check-up always does)
  const sessionsDone = (s) => s.sessions.filter((x) => x.diag || R.earns(x.score, x.total)).length + s.mtc.history.filter((x) => R.earns(x.score, x.total)).length;
  const checkedTopics = (s) => M.topics.filter((t) => t.skills.every((k) => s.diag && s.diag.skills[k.id])).length;
  const topicTried = (s, t) => t.skills.some((k) => (s.skills[k.id] || {}).n);
  R.BADGES = [
    { id: 'first-steps', icon: '🌱', name: 'First steps', desc: 'Finish your first round', test: (s) => sessionsDone(s) >= 1 },
    { id: 'regular', icon: '🔁', name: 'Regular', desc: 'Finish 10 rounds', test: (s) => sessionsDone(s) >= 10 },
    { id: 'dedicated', icon: '🏋️', name: 'Dedicated', desc: 'Finish 30 rounds', test: (s) => sessionsDone(s) >= 30 },
    { id: 'perfect', icon: '💯', name: 'Perfect round', desc: 'Get every question right in a round', test: (s, c) => c.total >= 8 && c.score === c.total },
    { id: 'on-fire', icon: '🔥', name: 'On fire', desc: 'Get 8 right in a row', test: (s, c) => (c.best || 0) >= 8 },
    { id: 'streak-3', icon: '📅', name: '3 days running', desc: 'Practise 3 days in a row', test: (s) => R.dayStreak(s.days) >= 3 },
    { id: 'streak-7', icon: '🗓️', name: 'A whole week', desc: 'Practise 7 days in a row', test: (s) => R.dayStreak(s.days) >= 7 },
    { id: 'level-3', icon: '⬆️', name: 'Level climber', desc: 'Reach Level 3 in any skill', test: (s) => Object.keys(s.skills).some((k) => s.skills[k].lvl >= 3) },
    { id: 'explorer', icon: '🧭', name: 'Explorer', desc: 'Try every topic', test: (s) => M.topics.every((t) => topicTried(s, t)) },
    { id: 'topic-master', icon: '🏅', name: 'Topic master', desc: 'Get 2 stars or more on every skill in a topic', test: (s) => M.topics.some((t) => t.skills.every((k) => R.skillStars(s.skills[k.id]) >= 2)) },
    { id: 'term-keen', icon: '📌', name: 'On the case', desc: 'Score 7 or more in a This term round', test: (s, c) => !!c.term && c.score >= 7 },
    { id: 'mtc-20', icon: '⏱️', name: 'Quick thinker', desc: 'Score 20 or more in a timed times tables check', test: (s, c) => c.kind === 'mtc' && c.mode === 'timed' && !c.focus && c.score >= 20 },
    { id: 'mtc-25', icon: '🏆', name: 'Tables champion', desc: 'Get 25 out of 25 in a timed times tables check', test: (s, c) => c.kind === 'mtc' && c.mode === 'timed' && !c.focus && c.score === 25 },
    { id: 'beat-clock', icon: '⚡', name: 'Beat the clock', desc: 'Beat your own best time in Quick facts', test: (s, c) => c.kind === 'fluency' && !!c.newBest },
    { id: 'fact-fan', icon: '🎯', name: 'Fact fan', desc: 'Finish a Quick facts round of adding, taking away, times and dividing', test: (s) => !!(s.fluency && s.fluency.best && ['add', 'sub', 'mul', 'div'].every((o) => Object.keys(s.fluency.best).some((k) => k.indexOf(o) === 0 && s.fluency.best[k] > 0))) },
    { id: 'paper-step', icon: '🪜', name: 'Paper climber', desc: 'Pass a step of a practice paper', test: (s, c) => c.kind === 'paper' && !!c.passed },
    { id: 'paper-full', icon: '📜', name: 'Full paper', desc: 'Pass a full practice paper', test: (s, c) => c.kind === 'paper' && !!c.passed && c.step === 4 },
    { id: 'checkpoint', icon: '🚩', name: 'Checkpoint', desc: 'Pass a topic checkpoint', test: (s, c) => c.kind === 'checkpoint' && !!c.passed },
    { id: 'skill-win', icon: '🙌', name: 'Got it!', desc: "Pass a skill check: show you've got it", test: (s, c) => c.kind === 'skillcheck' && !!c.passed },
    { id: 'path-done', icon: '🗺️', name: 'Whole path', desc: 'Pass the checkpoint in every topic', test: (s) => !!(s.path && s.path.topics) && M.topics.every((t) => !!(s.path.topics[t.id] && s.path.topics[t.id].passed)) },
    { id: 'bounce', icon: '💪', name: 'Bounce back', desc: 'Get a similar question right after a mistake', test: (s, c) => (c.recovered || 0) >= 1 },
    { id: 'long-memory', icon: '🧠', name: 'Long memory', desc: 'Pass a review of a skill after two weeks or more', test: (s, c) => !!c.longReview },
    { id: 'checkup', icon: '🔍', name: 'Gap finder', desc: 'Finish a check-up in one topic', test: (s) => checkedTopics(s) >= 1 },
    { id: 'detective', icon: '🕵️', name: 'Detective', desc: 'Finish a check-up in every topic', test: (s) => checkedTopics(s) >= M.topics.length },
    { id: 'stars-25', icon: '⭐', name: 'Star collector', desc: 'Collect 25 stars', test: (s) => s.stars >= 25 },
    { id: 'stars-100', icon: '🌟', name: 'Superstar', desc: 'Collect 100 stars', test: (s) => s.stars >= 100 },
  ];

  /* Award any newly earned badges (mutates store.badges); returns the new badge definitions */
  R.evaluate = function (store, ctx) {
    const fresh = [];
    R.BADGES.forEach((b) => {
      if (store.badges[b.id]) return;
      if (b.test(store, ctx || {})) { store.badges[b.id] = Date.now(); fresh.push(b); }
    });
    return fresh;
  };
})(typeof window !== 'undefined' ? window : globalThis);
