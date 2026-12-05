/* Run with:  node tests/keypad.test.js
   The number pad: which keys each kind of question gets, what each key does to the answer box, and (the important one)
   that for every question the app can ask, the right answer can be typed using only the keys the pad offers, and the
   checker accepts it. If a new kind of answer needs a character the pad lacks, this fails before a child gets stuck. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
['core.js', 'visuals.js', 'support.js', 'skills-number.js', 'skills-other.js', 'mtc.js', 'keypad.js']
  .forEach((f) => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));
const M = globalThis.Maths, K = M.keypad;
const ITER = Number(process.env.ITER || 60);
let failures = 0;
const chk = (name, cond, extra) => { if (!cond) { failures++; if (failures <= 40) console.log('FAIL', name, extra === undefined ? '' : extra); } };
const eq = (name, got, want) => chk(name, JSON.stringify(got) === JSON.stringify(want), 'got ' + JSON.stringify(got) + ', wanted ' + JSON.stringify(want));
const typed = (q, text) => {
  // press the keys for each character of text, one after another, as a child would
  let v = '', caret = 0;
  for (const tok of text.match(/am|pm|./g) || []) {
    const key = tok === '−' ? '-' : tok;
    if (!K.keys(q).includes(key)) return { missing: key };
    const r = K.press(v, caret, caret, key); v = r.value; caret = r.caret;
  }
  return { value: v };
};

/* ---------- layouts ---------- */
eq('plain number: digits, a decimal point and delete', K.keys({ kind: 'number' }), ['7', '8', '9', '4', '5', '6', '1', '2', '3', '.', '0', 'back']);
eq('a number that can be below zero gets a minus, not a point', K.keys({ kind: 'number', neg: true }).slice(9), ['-', '0', 'back']);
eq('money', K.keys({ kind: 'money' }).slice(9), ['.', '0', 'back']);
eq('fraction', K.keys({ kind: 'fraction' }).slice(9), ['/', '0', 'back']);
eq('coordinates', K.keys({ kind: 'coords' }).slice(9), [',', '0', 'back']);
eq('24-hour time has a colon and no am/pm', K.keys({ kind: 'time', hint: 'Type the time like 15:30' }).slice(9), [':', '0', 'back']);
eq('12-hour time adds am and pm when the question asks for them', K.keys({ kind: 'time', hint: 'Type the time like 7:40pm' }).slice(9), [':', '0', 'back', 'am', 'pm']);
eq('times tables check: whole numbers only', K.keys({ kind: 'whole' }).slice(9), ['0', 'back']);
eq('the timed check has an Enter key where the other pads have a spare key', K.keys({ kind: 'whole', enter: true }).slice(9), ['enter', '0', 'back']);
eq('Enter changes nothing in the box', K.press('12', 2, 2, 'enter'), { value: '12', caret: 2 });
chk('an Enter key is never added to a question that has its own Check button', !K.keys({ kind: 'number' }).includes('enter'));
eq('words (a shape name) get no pad: the device keyboard is used', K.layout({ kind: 'text' }), null);
eq('no question, no pad', K.layout(null), null);
chk('the rows are 3 keys wide (and a row of am / pm)', K.layout({ kind: 'time', hint: 'like 7:40pm' }).map((r) => r.length).join() === '3,3,3,3,2');
chk('every key has a name a screen reader can say', K.layout({ kind: 'number', neg: true }).flat().filter((x) => !x.blank).every((x) => /^[a-z0-9 ]+$/.test(x.aria)));
chk('pressing never leaves the pad blank for kinds that need no extra key', K.layout({ kind: 'whole' })[3][0].blank === true);

/* ---------- what a key does ---------- */
eq('append', K.press('12', 2, 2, '3'), { value: '123', caret: 3 });
eq('insert in the middle', K.press('13', 1, 1, '2'), { value: '123', caret: 2 });
eq('replace a selection', K.press('999', 0, 3, '4'), { value: '4', caret: 1 });
eq('delete the digit before the caret', K.press('123', 3, 3, 'back'), { value: '12', caret: 2 });
eq('delete in the middle', K.press('123', 2, 2, 'back'), { value: '13', caret: 1 });
eq('delete a selection', K.press('1234', 1, 3, 'back'), { value: '14', caret: 1 });
eq('delete at the start does nothing', K.press('12', 0, 0, 'back'), { value: '12', caret: 0 });
eq('delete on an empty box does nothing', K.press('', 0, 0, 'back'), { value: '', caret: 0 });
eq('am and pm are deleted as one key', K.press('7:40pm', 6, 6, 'back'), { value: '7:40', caret: 4 });
eq('pm after a time', K.press('7:40', 4, 4, 'pm'), { value: '7:40pm', caret: 6 });
eq('pressing the other one changes it', K.press('7:40pm', 6, 6, 'am'), { value: '7:40am', caret: 6 });
eq('pm on an empty box does nothing', K.press('', 0, 0, 'pm'), { value: '', caret: 0 });
eq('nothing can follow am or pm', K.press('7:40pm', 6, 6, '5'), { value: '7:40pm', caret: 6 });
eq('the box is capped so a leaning elbow cannot fill it', K.press('123456789012', 12, 12, '3'), { value: '123456789012', caret: 12 });
eq('missing selection means the end', K.press('12', undefined, undefined, '3'), { value: '123', caret: 3 });
eq('a stale caret past the end is pulled back', K.press('12', 99, 99, '3'), { value: '123', caret: 3 });

/* ---------- when it shows ---------- */
chk("'on' always shows", K.wanted('on') === true);
chk("'off' never shows", K.wanted('off') === false);
chk("'auto' with no screen to ask is off (a plain script, not a tablet)", K.wanted('auto') === false && K.wanted(undefined) === false);
const saved = globalThis.matchMedia;
globalThis.matchMedia = (q) => ({ matches: q === '(pointer: coarse)' });
chk("'auto' on a touch screen shows", K.wanted('auto') === true && K.wanted(undefined) === true);
chk("'off' beats a touch screen", K.wanted('off') === false);
globalThis.matchMedia = () => ({ matches: false });
chk("'auto' with a mouse is off", K.wanted('auto') === false);
globalThis.matchMedia = saved;
chk('mount does nothing without a page', K.mount({}, { kind: 'number' }, 'on') === null);

/* ---------- every question the app can ask: the right answer can be tapped in ---------- */
const byKind = {}; const textSkills = new Set(); let padded = 0, total = 0;
M.topics.forEach((t) => t.skills.forEach((s) => {
  for (let lvl = 1; lvl <= 3; lvl++) {
    for (let i = 0; i < ITER; i++) {
      const q = s.gen(lvl); total++;
      if (!K.layout(q)) { textSkills.add(s.id); chk(s.id + ' L' + lvl + ': a question with no pad must have a word answer', !/^[\d.:/,\-− ]+(am|pm)?$/.test(q.answer), q.answer); continue; }
      padded++; byKind[q.kind] = (byKind[q.kind] || 0) + 1;
      const answer = String(q.answer).replace(/[()\s]/g, '');
      const r = typed(q, answer);
      if (r.missing) { chk(s.id + ' L' + lvl + ': the pad has the key "' + r.missing + '" for ' + q.kind + ' answer ' + q.answer, false); continue; }
      chk(s.id + ' L' + lvl + ': tapping "' + answer + '" is accepted (' + q.kind + ')', M.check(q, r.value), 'typed ' + r.value + ' for ' + q.prompt.replace(/<[^>]+>/g, ' ').slice(0, 80));
      // and a wrong tap is not: the pad must not make wrong answers right
      const wrong = typed(q, answer + '7');
      if (wrong.value !== undefined && /^\d+$/.test(answer) && q.kind === 'number') chk(s.id + ': an extra digit is a wrong answer', !M.check(q, wrong.value) || Number(wrong.value) === Number(q.answer));
    }
  }
}));
chk('most questions have a pad', padded / total > 0.8, padded + ' of ' + total);
chk('the kinds seen include numbers, money, fractions, time and coordinates', ['number', 'money', 'fraction', 'time', 'coords'].every((k) => byKind[k] > 0), JSON.stringify(byKind));

/* the times tables check: every table fact */
for (const q of M.mtc.make(25)) {
  const r = typed({ kind: 'whole' }, String(q.answer));
  chk('times tables ' + q.a + ' x ' + q.b, r.value === String(q.answer), JSON.stringify(r));
}

console.log('pad checked on ' + padded + ' of ' + total + ' questions (' + Object.keys(byKind).map((k) => k + ' ' + byKind[k]).join(', ') + '); no pad, device keyboard: ' + [...textSkills].join(', '));
console.log(failures ? failures + ' keypad checks failed ✘' : 'keypad tests passed ✔');
process.exit(failures ? 1 : 0);
