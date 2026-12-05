/* Ranks: a named ladder she climbs by finishing rounds. Pure logic (no DOM) so it can be tested in node.
 *
 * Her rank comes from the coins she has EARNED in total (never the coins she has left after shopping), and coins are only
 * earned for finishing a round well enough to earn a star, plus small bonuses for badges, bouncing back and day streaks.
 * So a rank rewards effort and milestones, never a single answer, and guessing does not move it. Nothing extra is saved:
 * the rank is worked out from `earned`, so older saves and backups already have one.
 *
 * It is called a rank, not a level, because "Level 1 to 3" already means how hard a skill's questions are. */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const R = (M.ranks = {});

  /* at: total coins earned to reach it. About 25 coins a round: Explorer after three rounds, Legend after roughly 100. */
  R.RANKS = [
    { n: 1, name: 'Spark', icon: '✨', at: 0 },
    { n: 2, name: 'Explorer', icon: '🧭', at: 60 },
    { n: 3, name: 'Climber', icon: '🧗', at: 150 },
    { n: 4, name: 'Tracker', icon: '🐾', at: 280 },
    { n: 5, name: 'Ranger', icon: '🌲', at: 450 },
    { n: 6, name: 'Pathfinder', icon: '🗺️', at: 700 },
    { n: 7, name: 'Trailblazer', icon: '🔥', at: 1000 },
    { n: 8, name: 'Champion', icon: '🏆', at: 1400 },
    { n: 9, name: 'Wizard', icon: '🧙', at: 1900 },
    { n: 10, name: 'Legend', icon: '👑', at: 2500 },
  ];

  /* Where she is on the ladder for this many coins earned:
     { n, name, icon, at, next (the next rank, or null at the top), toNext (coins still to earn), pct (0-100 of the way to next), max } */
  R.forCoins = function (earned) {
    const e = Math.max(0, Math.floor(Number(earned) || 0));
    let i = 0;
    while (i + 1 < R.RANKS.length && e >= R.RANKS[i + 1].at) i++;
    const cur = R.RANKS[i], next = R.RANKS[i + 1] || null;
    return Object.assign({}, cur, {
      next, max: !next,
      toNext: next ? next.at - e : 0,
      pct: next ? Math.min(100, Math.round(((e - cur.at) / (next.at - cur.at)) * 100)) : 100,
    });
  };

  /* The new rank if earning coins took her from `before` to `after`, otherwise null (several ranks at once gives the highest) */
  R.crossed = function (before, after) {
    const a = R.forCoins(before), b = R.forCoins(after);
    return b.n > a.n ? b : null;
  };
})(typeof window !== 'undefined' ? window : globalThis);
