/* Run with:  node tests/lessons.test.js
   Mini-lessons: the step-by-step builders are checked against plain arithmetic, and every lesson is generated many times
   to check its cards are well formed and its worked examples are right. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
['core.js', 'visuals.js', 'support.js', 'skills-number.js', 'skills-other.js', 'lessons.js']
  .forEach((f) => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));
const M = globalThis.Maths, L = M.lessons;
const ITER = Number(process.env.ITER || 200);
let failures = 0;
const chk = (name, cond, extra) => { if (!cond) { failures++; if (failures <= 40) console.log('FAIL', name, extra === undefined ? '' : extra); } };
const plain = (s) => String(s).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const JUNK = /\bundefined\b|\bNaN\b|\[object |Infinity|\bnull\b/;
const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;

/* ---------- column subtraction: steps and answer match a - b ---------- */
(function sub() {
  const awkward = [[5004, 2678], [1000, 999], [300, 1], [700, 456], [9000, 8999], [4003, 1], [10000, 1], [602, 357], [5000, 4], [3638, 2658], [425, 271], [1001, 2], [20000, 19999]];
  for (const [a, b] of awkward) {
    const r = L.subSteps(a, b);
    chk(`subSteps ${a} - ${b}`, r.answer === a - b, `got ${r.answer}`);
    chk(`subSteps ${a} - ${b} has no junk`, !JUNK.test(plain(r.steps.join(' '))), plain(r.steps.join(' ')));
    chk(`subSteps ${a} - ${b} ends with the answer and a check`, plain(r.steps[r.steps.length - 1]).replace(/,/g, '').includes(String(a - b)) && /Check by adding/.test(r.steps[r.steps.length - 1]));
  }
  let bad = 0;
  for (let i = 0; i < 30000; i++) {
    const len = rnd(2, 5), a = rnd(Math.pow(10, len - 1), Math.pow(10, len) - 1), b = rnd(1, a - 1);
    const r = L.subSteps(a, b);
    if (r.answer !== a - b || r.steps.length < 3 || JUNK.test(plain(r.steps.join(' ')))) { if (bad++ < 5) console.log('   bad sub', a, b, r.answer); }
  }
  chk('subSteps matches a - b on 30,000 random pairs (2 to 5 digits)', bad === 0, bad + ' wrong');
  chk('subSteps explains an exchange only when one is needed', !/exchange/i.test(L.subSteps(468, 231).steps.join(' ')) && /exchange/i.test(L.subSteps(425, 271).steps.join(' ')) && /exchange/i.test(L.subSteps(5004, 2678).steps.join(' ')));
  chk('subSteps says what to do through zeros', /nothing to give/.test(L.subSteps(5004, 2678).steps.join(' ')));
})();

/* ---------- division in chunks: quotient and remainder match / and % ---------- */
(function div() {
  let bad = 0;
  for (let i = 0; i < 30000; i++) {
    const d = rnd(2, 9), t = rnd(d, 999), r = L.divSteps(t, d);
    if (r.quotient !== Math.floor(t / d) || r.remainder !== t % d || r.steps.length < 2 || JUNK.test(plain(r.steps.join(' ')))) { if (bad++ < 5) console.log('   bad div', t, d, r.quotient, r.remainder); }
    // the chunks really do add up: d * quotient + remainder = total
    if (d * r.quotient + r.remainder !== t) bad++;
  }
  chk('divSteps matches floor(n/d) and n%d on 30,000 random cases', bad === 0, bad + ' wrong');
  const s = L.divSteps(76, 4).steps.map(plain).join(' | ');
  chk('divSteps 76 / 4 shows the 40 chunk then the 36 chunk', /4 × 10 = 40/.test(s) && /4 × 9 = 36/.test(s) && /10 \+ 9 = 19/.test(s), s);
  const r = L.divSteps(99, 6);
  chk('divSteps 99 / 6 names the remainder', r.quotient === 16 && r.remainder === 3 && /remainder/.test(r.steps.join(' ')));
  chk('divSteps with nothing left does not mention a remainder', !/remainder/.test(L.divSteps(70, 5).steps.join(' ')));
})();

/* ---------- every lesson, generated many times ---------- */
(function lessons() {
  const known = new Set(); M.topics.forEach((t) => t.skills.forEach((s) => known.add(s.id)));
  chk('there is a pilot set of 6 to 8 lessons', L.ids.length >= 6 && L.ids.length <= 8, L.ids.length);
  L.ids.forEach((id) => {
    chk(id + ' is a real skill', known.has(id));
    chk(id + ' has a title', L.title(id).length > 3);
    let guidedBad = 0, shapeBad = 0, junkBad = 0, answerBad = 0, sameBad = 0, pictureBad = 0, tryBad = 0;
    for (let i = 0; i < ITER; i++) {
      const cards = L.cards(id);
      if (!cards || cards.map((c) => c.type).join() !== 'idea,example,example,try,guided,guided,guided') { shapeBad++; continue; }
      const [idea, e1, e2, tr, ...gs] = cards;
      if (!idea.html || plain(idea.html).length < 40 || JUNK.test(plain(idea.html + idea.visual))) junkBad++;
      if (e1.q.prompt === e2.q.prompt) sameBad++;
      [e1, e2].forEach((e) => {
        if (e.steps.length < 2 || e.steps.some((s) => !plain(s)) || JUNK.test(plain(e.steps.join(' ') + e.picture))) junkBad++;
        if (!M.check(e.q, e.q.answer)) answerBad++;
        // a numeric worked example must end up at its own stored answer
        if (e.q.kind === 'number' && !plain(e.steps.join(' ')).replace(/,/g, '').includes(String(e.q.answer))) answerBad++;
        if (e.picture && !/^<(svg|ol)/.test(e.picture.trim())) pictureBad++;
      });
      if (!tr.q || !tr.hint || !M.check(tr.q, tr.q.answer)) tryBad++;
      if (id === 'md-word' && !(tr.opOnly && tr.q.op && tr.q.model)) tryBad++;
      // guided questions: valid, all different, each with a ladder that stops short of the answer
      const prompts = new Set([e1.q.prompt, e2.q.prompt, tr.q.prompt]);
      gs.forEach((g) => {
        if (prompts.has(g.q.prompt)) guidedBad++;
        prompts.add(g.q.prompt);
        if (!g.q || !M.check(g.q, g.q.answer) || !Array.isArray(g.ladder) || g.ladder.length < 1 || g.ladder.some((x) => !plain(x))) guidedBad++;
        if (JUNK.test(plain(g.ladder.join(' ')))) guidedBad++;
        if (g.opOnly !== (id === 'md-word') || (g.opOnly && !(g.q.op && g.q.model))) guidedBad++;
        // a hint must not hand over the answer: the last rung is never the "The answer is" step of a numeric question
        if (g.q.kind === 'number' && !g.opOnly && /The answer is/i.test(plain(g.ladder[g.ladder.length - 1]))) guidedBad++;
        if (g.opOnly && g.ladder.some((x) => /Choose the operation/i.test(plain(x)))) guidedBad++;
      });
    }
    chk(`${id}: always idea, example, example, try, then three guided`, shapeBad === 0, shapeBad);
    chk(`${id}: text and steps are clean`, junkBad === 0, junkBad);
    chk(`${id}: worked examples reach their own answer`, answerBad === 0, answerBad);
    chk(`${id}: the two examples are different questions`, sameBad === 0, sameBad);
    chk(`${id}: pictures are well formed`, pictureBad === 0, pictureBad);
    chk(`${id}: the try-it question is valid`, tryBad === 0, tryBad);
    chk(`${id}: the three guided questions are valid, different, and hints stop short of the answer`, guidedBad === 0, guidedBad);
  });
  // no worked example may open with a step that says nothing (such as a bare "Add in columns:")
  let bare = 0;
  for (let i = 0; i < ITER; i++) L.ids.forEach((id) => L.cards(id).filter((c) => c.type === 'example').forEach((c) => { { const f = plain(c.steps[0]); if (/:$/.test(f) && f.split(' ').length <= 3) bare++; } }));
  chk('every worked example opens with a step worth showing', bare === 0, bare);
  chk('guided practice is asked for no skill without a lesson', L.guided('as-estimate') === null);
  chk('a skill without a lesson has none', !L.has('as-estimate') && L.cards('as-estimate') === null);
  chk('forSkills keeps order and drops skills with no lesson', JSON.stringify(L.forSkills(['as-estimate', 'as-sub', 'pv-roman', 'as-add'])) === JSON.stringify(['as-sub', 'as-add']));
})();

/* ---------- pictures ---------- */
(function pictures() {
  const V = M.visuals;
  const p = V.partition([200, 90, 7], 4);
  chk('partition draws the products and never NaN', /^<svg/.test(p) && />800</.test(p) && />360</.test(p) && />28</.test(p) && !/NaN|undefined/.test(p));
  chk('fraction can start from the left, repeatably', V.fraction(1, 4, 'bar', 0) === V.fraction(1, 4, 'bar', 0));
})();

console.log(failures ? failures + ' FAILED' : 'lessons tests passed ✔');
process.exit(failures ? 1 : 0);
