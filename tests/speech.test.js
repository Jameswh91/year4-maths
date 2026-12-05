/* Run with:  node tests/speech.test.js
   Read aloud turns a question's HTML into words (js/speech.js). This checks the wording of the awkward cases, and then runs
   every question the app can ask, at every level, to be sure no symbol, tag or entity is left for the voice to mangle. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const dir = path.join(__dirname, '..', 'js');
['core.js', 'visuals.js', 'support.js', 'skills-number.js', 'skills-other.js', 'lessons.js', 'speech.js'].forEach((f) =>
  vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f })
);
const M = globalThis.Maths, say = M.speech.toSpeech;
let failures = 0;
const fail = (msg) => { failures++; if (failures <= 40) console.log('FAIL ' + msg); };
const frac = (n, d) => `<span class="frac"><span>${n}</span><span>${d}</span></span>`;
const box = '<span class="box"></span>';

/* the wording of the awkward cases */
const cases = [
  ['3 × 5 = ?', '3 times 5 equals what.'],
  ['16 ÷ 2 = ?', '16 divided by 2 equals what.'],
  ['350 − 111 = ?', '350 minus 111 equals what.'],
  [`${box} + 800 + 6 = <b>5806</b><br>What is the missing number?`, 'blank plus 800 plus 6 equals 5806. What is the missing number?'],
  ['The temperature is <b>−4°C</b>. It rises by <b>2°C</b>. What is it now?', 'The temperature is minus 4 degrees Celsius. It rises by 2 degrees Celsius. What is it now?'],
  [`What is ${frac(1, 2)} of <b>£16</b>?`, 'What is one half of 16 pounds?'],
  [`${frac(3, 4)} of 20`, '3 quarters of 20.'],
  [`${frac(2, 5)} = ${frac(box, 15)}`, '2 fifths equals blank over 15.'],
  [`<b>0.28</b> = ${frac(box, 100)}`, '0.28 equals blank hundredths.'],
  ['Round <b>£2.89</b> to the nearest pound.', 'Round 2 pounds 89 to the nearest pound.'],
  ['How many pence is <b>£1.95</b>?', 'How many pence is 1 pound 95?'],
  ['<b>£1</b> and <b>£0.45</b> and <b>80p</b>', '1 pound and 45 pence and 80 pence.'],
  ['Write <b>4:45pm</b> in 24-hour time.', 'Write 4:45 p m in 24-hour time.'],
  ['<b>15:40</b> in 12-hour time', '15:40 in 12-hour time.'],
  ['<b>7 km</b> = ? m', '7 kilometres equals what metres.'],
  ['<b>1 m</b> = ? cm', '1 metre equals what centimetres.'],
  ['The area is <b>48 cm²</b>', 'The area is 48 square centimetres.'],
  ['<b>15,200</b> ÷ 100 = ?', '15200 divided by 100 equals what.'],
  ['Find the missing number:<br><span class="bignums">27, 36, <b>?</b>, 54, 63</span>', 'Find the missing number. 27, 36, what, 54, 63.'],
  ['Which is the <b>smallest</b> number?<br><span class="bignums">119 &nbsp; 335 &nbsp; 552</span>', 'Which is the smallest number? 119, 335, 552.'],
  ['Which of these is a factor of <b>20</b>?<span class="bignums">8, 5, 3</span>', 'Which of these is a factor of 20? 8, 5, 3.'],
  ['What number is <b>XIV</b>?', 'What number is X I V?'],
  ['How many lines of symmetry does the capital letter <span class="bigletter">A</span> have?', 'How many lines of symmetry does the capital letter, A, have?'],
  ['What is the <b>perimeter</b>? <small>(Not every side is labelled.)</small>', 'What is the perimeter? (Not every side is labelled.)'],
  ['A drawing <svg viewBox="0 0 10 10"><text>99</text></svg> of a clock', 'A drawing of a clock.'],
  ['Round: 749 → 750. Ones: 6 + 8 = 14 → write 4, carry 1', 'Round: 749 becomes 750. Ones: 6 plus 8 equals 14, write 4, carry 1.'],
  ['½ = 0.5, ¼ = 0.25, ¾ = 0.75', 'one half equals 0.5, one quarter equals 0.25, 3 quarters equals 0.75.'],
  ['', ''],
];
for (const [html, want] of cases) { const got = say(html); if (got !== want) fail(`"${html.slice(0, 60)}"\n   wanted: ${want}\n   got:    ${got}`); }

/* every question the app can ask */
const ITER = Number(process.env.ITER || 150);
const LEFTOVER = /[<>&×÷−+=°£²%]|\d\s?(?:km|cm|mm|kg|ml)\b|undefined|NaN|\[object|\bnull\b|\s{2,}|\s[.,?!]|\.\./;
let checked = 0;
for (const topic of M.topics) {
  for (const sk of topic.skills) {
    for (const L of [1, 2, 3]) {
      for (let i = 0; i < ITER; i++) {
        const q = sk.gen(L), out = say(q.prompt);
        checked++;
        if (!out) fail(`[${sk.id} L${L}] nothing to say for: ${q.prompt.slice(0, 100)}`);
        else if (LEFTOVER.test(out)) fail(`[${sk.id} L${L}] "${out.slice(0, 120)}" (from ${q.prompt.slice(0, 100)})`);
        else if (!/[.?!)]$/.test(out)) fail(`[${sk.id} L${L}] no ending: ${out}`);
        else if (/\bwhat\b/.test(out) && !/(equals|,|metres|litres|grams|centimetres|millilitres|kilograms|kilometres|millimetres|pounds|pence)\s+what\b|\bwhat\b/.test(out)) fail(`[${sk.id}] odd "what": ${out}`);
        // the answer is never spelled out for the child by a rewrite we do (only by the question itself)
        if (/\bblank over blank\b/.test(out)) fail(`[${sk.id} L${L}] two blanks in one fraction: ${out}`);
      }
    }
  }
}
/* the words after a mistake and in lessons are read too (Listen on the explanation and on each lesson page): the same rules apply.
   Pictures are left out by the page (SP.readable), so they are taken out here the same way. */
const noPictures = (h) => String(h).replace(/<div class="(?:visual|lvisual|lpic)[^"]*">[\s\S]*?<\/svg><\/div>/g, '').replace(/<div class="pvc"[\s\S]*?<\/div><\/div><\/div>/g, '');
const wkText = (h) => (String(h).match(/<div class="wk-text">[\s\S]*?<\/div>/g) || []);
let explained = 0, worked = 0, lessonBits = 0;
const checkWords = (tag, html) => {
  const out = say(noPictures(html));
  if (!out) return;
  if (LEFTOVER.test(out) || /[^\x00-\x7F’‘“”–—…]/.test(out)) fail(`${tag} "${out.slice(0, 140)}"`);
};
for (const topic of M.topics) for (const sk of topic.skills) for (const L of [1, 2, 3]) for (let i = 0; i < Math.min(ITER, 60); i++) {
  const q = sk.gen(L);
  if (q.explain) { explained++; checkWords(`[${sk.id} L${L}] explain`, q.explain); }
  const w = M.support.worked(q);
  if (w) { worked++; wkText(w.html).forEach((t) => checkWords(`[${sk.id} L${L}] worked step`, t)); }
}
for (const topic of M.topics) for (const sk of topic.skills) {
  if (!M.lessons.has(sk.id)) continue;
  for (let i = 0; i < 40; i++) {
    for (const c of M.lessons.cards(sk.id)) {
      lessonBits++;
      if (c.type === 'idea') { checkWords(`[${sk.id}] lesson title`, c.title); checkWords(`[${sk.id}] lesson idea`, c.html); }
      if (c.type === 'example') c.steps.forEach((t) => checkWords(`[${sk.id}] example step`, t));
      if (c.hint) checkWords(`[${sk.id}] hint`, c.hint);
      if (c.ladder) c.ladder.forEach((t) => checkWords(`[${sk.id}] guided hint`, t));
      if (c.q && c.q.explain) checkWords(`[${sk.id}] lesson answer`, c.q.explain);
    }
  }
}
console.log(failures ? failures + ' speech checks failed ✘' : `speech tests passed ✔ (${cases.length} wordings, ${checked} generated questions, ${explained} explanations, ${worked} worked examples, ${lessonBits} lesson cards)`);
process.exit(failures ? 1 : 0);
