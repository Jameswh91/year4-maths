/* Run with:  node tests/celebrate.test.js
   Confetti is for the moments worth a cheer: a perfect round, a new badge, a level-up. This checks which moments get one,
   and that nothing is drawn where there is no page (the logic runs in node) or when the device asks for less motion. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

let failures = 0;
const chk = (name, cond, extra) => { if (!cond) { failures++; console.log('FAIL', name, extra === undefined ? '' : extra); } };
const load = () => { delete globalThis.Maths; vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'celebrate.js'), 'utf8'), { filename: 'celebrate.js' }); return globalThis.Maths.celebrate; };
let C = load();

// which moments get a cheer, and how big
chk('a perfect 10/10 is the big one', C.kind({ score: 10, total: 10 }) === 'big');
chk('a perfect 25/25 is the big one', C.kind({ score: 25, total: 25 }) === 'big');
chk('9/10 on its own is not cheered', C.kind({ score: 9, total: 10 }) === null);
chk('a short round cannot be "perfect" (same bar as the Perfect round badge)', C.kind({ score: 7, total: 7 }) === null && C.kind({ score: 1, total: 1 }) === null);
chk('a new rank is a big cheer, even in a check-up', C.kind({ score: 6, total: 10, rankUp: true }) === 'big' && C.kind({ rankUp: true, noPerfect: true }) === 'big');
chk('a new badge is a medium cheer', C.kind({ score: 6, total: 10, fresh: 1 }) === 'medium');
chk('a level-up is a small cheer', C.kind({ score: 6, total: 10, ups: 1 }) === 'small');
chk('perfect beats badge beats level-up', C.kind({ score: 10, total: 10, fresh: 2, ups: 2 }) === 'big' && C.kind({ score: 6, total: 10, fresh: 1, ups: 1 }) === 'medium');
chk('a check-up (no score) is cheered only for a badge', C.kind({ fresh: 1, noPerfect: true }) === 'medium' && C.kind({ noPerfect: true }) === null);
chk('a round with no fixed length can opt out of "perfect"', C.kind({ score: 12, total: 12, noPerfect: true }) === null);
chk('nothing at all is not cheered', C.kind() === null && C.kind({}) === null);

// every kind has a size, and bigger moments are bigger
chk('three sizes', ['big', 'medium', 'small'].every((k) => C.SIZES[k] && C.SIZES[k].n > 0 && C.SIZES[k].secs > 0));
chk('big > medium > small', C.SIZES.big.n > C.SIZES.medium.n && C.SIZES.medium.n > C.SIZES.small.n);

// no page: nothing is drawn and nothing throws
chk('no page, no confetti', C.burst('big') === 0);
chk('an unknown kind draws nothing', C.burst('huge') === 0 && C.burst(null) === 0);

// a tiny stand-in page: pieces are drawn, replaced rather than piled up, hidden from screen readers, and cleared
const made = [];
const fakeDoc = () => { const body = { kids: [], appendChild(e) { this.kids.push(e); e.parent = this; } };
  return { body, createElement: () => { const e = { attrs: {}, className: '', setAttribute(k, v) { this.attrs[k] = v; }, remove() { const i = body.kids.indexOf(this); if (i >= 0) body.kids.splice(i, 1); } }; made.push(e); return e; } }; };
globalThis.document = fakeDoc();
globalThis.matchMedia = () => ({ matches: false });
C = load();
chk('draws the pieces for the size', C.burst('small') === C.SIZES.small.n);
chk('on the page, hidden from screen readers', globalThis.document.body.kids.length === 1 && made[0].attrs['aria-hidden'] === 'true' && made[0].className === 'confetti');
chk('one piece per <i>', (made[0].innerHTML.match(/<i /g) || []).length === C.SIZES.small.n);
chk('every piece has its own position, colour and timing', /--x:[\d.]+%;--dx:-?\d+px;--r:-?\d+deg;--w:\d+px;--h:\d+px;--c:#[0-9a-f]{6};--t:[\d.]+s;--d:[\d.]+s/.test(made[0].innerHTML));
C.burst('big');
chk('a second cheer replaces the first', globalThis.document.body.kids.length === 1 && made.length === 2);
C.clear();
chk('clear removes it', globalThis.document.body.kids.length === 0);

// reduced motion: nothing is drawn
globalThis.matchMedia = () => ({ matches: true });
C = load();
chk('reduced motion: no confetti', C.burst('big') === 0 && globalThis.document.body.kids.length === 0);

console.log(failures ? failures + ' celebrate checks FAILED' : 'Celebrations: all checks passed');
process.exit(failures ? 1 : 0);
