/* Run with:  node tests/ranks.test.js
   Ranks come from the coins earned in total. This checks the ladder, the way between two ranks, and moving up. */
const fs = require('fs'), path = require('path'), vm = require('vm');
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'ranks.js'), 'utf8'), { filename: 'ranks.js' });
const R = globalThis.Maths.ranks;
let failures = 0;
const chk = (name, cond, extra) => { if (!cond) { failures++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };

// the ladder itself
chk('ten ranks, numbered 1 to 10', R.RANKS.length === 10 && R.RANKS.every((r, i) => r.n === i + 1));
chk('thresholds start at 0 and only go up', R.RANKS[0].at === 0 && R.RANKS.every((r, i) => i === 0 || r.at > R.RANKS[i - 1].at));
chk('every rank has a name and an icon, none repeated', R.RANKS.every((r) => r.name && r.icon) && new Set(R.RANKS.map((r) => r.name)).size === 10 && new Set(R.RANKS.map((r) => r.icon)).size === 10);
chk('the gaps get wider (the early ranks come quickly)', R.RANKS.slice(2).every((r, i) => r.at - R.RANKS[i + 1].at >= R.RANKS[i + 1].at - R.RANKS[i].at), R.RANKS.map((r) => r.at));
chk('the first rank is reached within about three rounds (25 coins each)', R.RANKS[1].at <= 75);

// forCoins at and around every threshold
R.RANKS.forEach((r, i) => {
  chk('exactly ' + r.at + ' coins is ' + r.name, R.forCoins(r.at).n === r.n);
  if (r.at > 0) chk('one coin short of ' + r.name + ' is the rank below', R.forCoins(r.at - 1).n === r.n - 1);
});
const mid = R.forCoins(100);
chk('100 coins: Explorer, 50 to go to Climber, 44 percent of the way', mid.name === 'Explorer' && mid.next.name === 'Climber' && mid.toNext === 50 && mid.pct === 44, mid);
chk('start of a rank is 0 percent', R.forCoins(60).pct === 0 && R.forCoins(0).pct === 0);
chk('the top rank has no next, is max and is full', R.forCoins(2500).max && R.forCoins(2500).next === null && R.forCoins(2500).pct === 100 && R.forCoins(2500).toNext === 0);
chk('far past the top stays at the top', R.forCoins(1e9).name === 'Legend');
chk('nonsense input is the first rank, never a crash', ['x', null, undefined, -50, NaN, {}].every((v) => R.forCoins(v).n === 1));
chk('fractions are rounded down', R.forCoins(59.9).n === 1 && R.forCoins(60.2).n === 2);
chk('percent never goes outside 0 to 100', [0, 1, 59, 60, 149, 150, 2499, 2500, 99999].every((c) => R.forCoins(c).pct >= 0 && R.forCoins(c).pct <= 100));

// moving up
chk('crossing a threshold gives the new rank', R.crossed(55, 80).name === 'Explorer');
chk('landing exactly on a threshold counts', R.crossed(55, 60).name === 'Explorer');
chk('staying in a rank gives nothing', R.crossed(61, 140) === null && R.crossed(0, 59) === null);
chk('jumping several ranks gives the highest', R.crossed(0, 300).name === 'Tracker');
chk('going down or standing still gives nothing', R.crossed(300, 100) === null && R.crossed(100, 100) === null);

console.log(failures ? failures + ' rank checks FAILED' : 'Ranks: all checks passed');
process.exit(failures ? 1 : 0);
