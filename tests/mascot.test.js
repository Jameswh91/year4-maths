/* Run with:  node tests/mascot.test.js
   The tiger only ever encourages. This checks every line it can say (kind words, short, no leftovers), which line fits which
   moment, that a hard round gets a kind mood and never a sad one, and that every mood draws. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

let failures = 0;
const chk = (name, cond, extra) => { if (!cond) { failures++; console.log('FAIL', name, extra === undefined ? '' : extra); } };
delete globalThis.Maths;
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'mascot.js'), 'utf8'), { filename: 'mascot.js' });
const T = globalThis.Maths.mascot;

const first = (a) => a[0], last = (a) => a[a.length - 1];
const all = Object.keys(T.LINES);
chk('there are lines for a hello, a streak, a review, a newcomer and every kind of round', ['newcomer', 'streak', 'review', 'hello', 'perfect', 'great', 'good', 'fair', 'tricky'].every((k) => T.LINES[k] && T.LINES[k].length >= 1), all);
chk('every group has a mood the art can draw', all.every((k) => T.MOODS.includes(T.MOOD_OF[k])), T.MOOD_OF);
chk('the tiger has a name', T.NAME === 'Tango');

// every line it can say, filled in
const lines = [];
all.forEach((k) => T.LINES[k].forEach((_, i) => lines.push({ k, text: T.say(k, { streak: 5, due: 3 }, (a) => a[i]).text })));
chk('every line says something, in a sentence', lines.every((l) => l.text.length >= 15 && /[.!?]$/.test(l.text)), lines.filter((l) => !(l.text.length >= 15 && /[.!?]$/.test(l.text))));
chk('every line is short enough for a bubble (under 80 characters)', lines.every((l) => l.text.length < 80), lines.filter((l) => l.text.length >= 80).map((l) => l.text.length + ' ' + l.text));
chk('no line leaves a {placeholder} behind', lines.every((l) => !/[{}]/.test(l.text)), lines.filter((l) => /[{}]/.test(l.text)));
chk('no line is ever negative: nothing wrong, bad, fail, sad or disappointed', lines.every((l) => !/\b(wrong|bad|fail|failed|sad|disappoint\w*|worse|worst|terrible|stupid|silly|lazy|give up|never)\b/i.test(l.text)), lines.filter((l) => /\b(wrong|bad|fail|failed|sad|disappoint\w*|worse|worst|terrible|stupid|silly|lazy|give up|never)\b/i.test(l.text)).map((l) => l.text));
chk('no line shames a missed day or tells her off', lines.every((l) => !/(missed|haven't|have not|where have you|come back|should)/i.test(l.text)));
chk('no line asks for a name or anything personal', lines.every((l) => !/\b(your name|address|school|age)\b/i.test(l.text)));

// which group fits which round
const rk = (s, t, np) => T.resultKind(s, t, np);
chk('a perfect 10 out of 10 is "perfect"', rk(10, 10) === 'perfect' && rk(8, 8) === 'perfect');
chk('a short round cannot be "perfect" (same bar as the Perfect round badge)', rk(7, 7) === 'great' && rk(1, 1) === 'great');
chk('a 2-minute go with everything right is "great", never "perfect"', rk(12, 12, true) === 'great');
chk('85%, 60%, 50% and under 50% each get their own group', rk(9, 10) === 'great' && rk(6, 10) === 'good' && rk(5, 10) === 'fair' && rk(4, 10) === 'tricky' && rk(0, 10) === 'tricky');
chk('an empty or odd round gets a plain hello', rk(0, 0) === 'hello' && rk(NaN, 10) === 'hello' && rk(3, -1) === 'hello');
chk('a hard round is met with the kind mood, never a sad one', T.say('tricky').mood === 'kind' && T.MOODS.every((m) => !/sad|cry|frown/.test(m)));
chk('a great round is a cheer, a good one a smile', T.say('perfect').mood === 'cheer' && T.say('great').mood === 'cheer' && T.say('good').mood === 'happy' && T.say('fair').mood === 'happy');

// the home screen
const hk = (o) => T.homeKind(o);
chk('a brand new learner is welcomed first', hk({ brandNew: true, streak: 9, due: 4 }) === 'newcomer');
chk('a streak of 3 days or more is mentioned, then reviews, then a plain hello', hk({ streak: 3, due: 2 }) === 'streak' && hk({ streak: 2, due: 2 }) === 'review' && hk({ streak: 1, due: 0 }) === 'hello' && hk() === 'hello');
chk('the streak line says how many days', T.say('streak', { streak: 7 }, first).text.includes('7 days'));
chk('the review line says how many skills, with the right grammar', /\b1 skill is\b/.test(T.say('review', { due: 1 }, first).text) && /\b4 skills are\b/.test(T.say('review', { due: 4 }, first).text));
chk('the same hello can be picked all day (the home screen passes a steady picker)', T.say('hello', {}, (a) => a[1]).text === T.say('hello', {}, (a) => a[1]).text);
chk('an unknown group falls back to a hello', T.say('nope').text.length > 10 && T.say('nope').mood === 'happy');
chk('the default picker returns one of the lines', T.LINES.hello.includes(T.say('hello').text));

// the drawing
chk('every mood draws a picture hidden from screen readers', T.MOODS.every((m) => { const s = T.art(m); return /^<svg[\s\S]*<\/svg>$/.test(s) && /aria-hidden="true"/.test(s) && !/undefined|NaN|\[object/.test(s) && /viewBox="0 0 200 200"/.test(s); }));
chk('the three moods look different', new Set(T.MOODS.map((m) => T.art(m))).size === 3);
chk('an unknown mood draws the happy tiger', T.art('nope') === T.art('happy'));
chk('the art has no text in it for a screen reader or a translator to trip over', !/<text|<title|<desc/.test(T.MOODS.map(T.art).join('')));

console.log(failures ? failures + ' mascot check(s) failed' : 'Mascot: all checks passed');
process.exit(failures ? 1 : 0);
