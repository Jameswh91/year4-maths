/* Mini-lessons: a short bit of teaching for a skill, shown BEFORE practising it.
   Pure logic (no DOM) so it can be tested in node. A lesson is a short run of cards:
     idea     the idea in a few plain sentences, usually with a picture
     example  a worked example, revealed one step at a time. It is made from the skill's own question generator, so it
              is a fresh, correct example each time and is checked by the same tests as the questions
     try      "your turn": one question with a hint on request
     guided   three questions with a hint ladder: "Show me a hint" reveals the worked steps for THAT question one at a
              time, built by the same code as the examples. She answers once; there is no retry. Recorded apart from first tries
   Only skills listed in DEFS have a lesson. The teaching text in DEFS was drafted by Claude, edited by the owner, and is meant to be read and
   corrected by a teacher. Everything else (the numbers, the steps) is computed. */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const L = (M.lessons = {});
  const U = M.util, n = (x) => U.n(x);

  const NAMES = ['ones', 'tens', 'hundreds', 'thousands', 'ten thousands'];
  const ONE = ['one', 'ten', 'hundred', 'thousand', 'ten thousand'];
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const digits = (x) => String(x).split('').reverse().map(Number); // little-endian: [ones, tens, ...]

  /* ---------- step builders (the two skills whose written explanation is not step by step) ---------- */

  /* Column subtraction, one column at a time, with exchanges (including through zeros).
     Returns { steps: [html], answer }. The answer is rebuilt from the digits, so a test can compare it with a - b. */
  L.subSteps = function (a, b) {
    const top = digits(a), bot = digits(b), len = top.length, steps = [], res = [];
    steps.push(`Write ${n(a)} on top and ${n(b)} underneath with the digits lined up: ones under ones, tens under tens. Start with the <b>ones</b>.`);
    for (let i = 0; i < len; i++) {
      const col = cap(NAMES[i]);
      if (i >= bot.length) {
        res[i] = top[i];
        if (top[i] > 0) steps.push(`${col}: there is nothing to take away, so bring down <b>${top[i]}</b>.`);
        continue;
      }
      if (top[i] >= bot[i]) {
        res[i] = top[i] - bot[i];
        steps.push(`${col}: ${top[i]} − ${bot[i]} = <b>${res[i]}</b>.`);
        continue;
      }
      // the top digit is smaller: exchange from the nearest column to the left that has something to give
      const was = top[i];
      let j = i + 1; while (top[j] === 0) j++;
      top[j] -= 1;
      for (let k = i + 1; k < j; k++) top[k] = 9;
      top[i] += 10;
      res[i] = top[i] - bot[i];
      const verb = j === i + 1
        ? `<b>Exchange</b>: take 1 ${ONE[j]} from the ${NAMES[j]} and swap it for 10 ${NAMES[i]}. The ${NAMES[j]} go down by 1.`
        : `The ${NAMES[i + 1]} column has nothing to give, so go to the ${NAMES[j]}: <b>exchange</b> 1 ${ONE[j]} for 10 ${NAMES[j - 1]}, and keep passing 1 down until the ${NAMES[i]} get their 10. The zero columns in between each become 9.`;
      steps.push(`${col}: you cannot take ${bot[i]} from ${was}. ${verb} Now ${top[i]} − ${bot[i]} = <b>${res[i]}</b>.`);
    }
    const answer = res.reduce((s, v, i) => s + v * Math.pow(10, i), 0);
    steps.push(`The answer is <b>${n(answer)}</b>. Check by adding: ${n(answer)} + ${n(b)} = ${n(answer + b)}.`);
    return { steps, answer };
  };

  /* Division in chunks, biggest chunks first (hundreds, tens, then ones of groups).
     Returns { steps, quotient, remainder }. */
  L.divSteps = function (total, d) {
    const steps = [`How many groups of ${d} are in ${n(total)}? Take away chunks of ${d}, the biggest chunks first.`];
    let rem = total, q = 0; const chunks = [];
    [100, 10, 1].forEach((p) => {
      const k = Math.floor(rem / (d * p));
      if (k <= 0) return;
      const groups = k * p, take = d * groups;
      steps.push(`${d} × ${n(groups)} = ${n(take)}. Take it away: ${n(rem)} − ${n(take)} = <b>${n(rem - take)}</b> left.`);
      rem -= take; q += groups; chunks.push(groups);
    });
    if (chunks.length > 1) steps.push(`Add up the chunks: ${chunks.map(n).join(' + ')} = <b>${n(q)}</b>.`);
    steps.push(rem > 0
      ? `${rem} is left, and it is smaller than ${d}, so it cannot make another group. That is the <b>remainder</b>: ${n(total)} ÷ ${d} = <b>${n(q)} remainder ${rem}</b>.`
      : `Nothing is left, so ${n(total)} ÷ ${d} = <b>${n(q)}</b>. Check by multiplying back: ${d} × ${n(q)} = ${n(d * q)}.`);
    return { steps, quotient: q, remainder: rem };
  };

  /* ---------- the lessons ---------- */
  const frac = (a, b) => U.frac(a, b);
  const bar = (a, b) => `<figure class="lfig">${M.visuals.fraction(a, b, 'bar', 0)}<figcaption>${frac(a, b)}</figcaption></figure>`;

  const DEFS = {
    'as-add': {
      title: 'Adding with the column method',
      idea: `<p><b>Line up the digits</b>: ones under ones, tens under tens, and so on.</p>
        <p>Start with the <b>ones</b>. If a column makes <b>10 or more</b>, write the ones digit and <b>carry</b> the ten to the next column.</p>
        <p class="lrem">Tip: round the numbers first to guess roughly what the answer should be. Then you can tell if your answer looks sensible.</p>`,
      hint: 'Start with the ones column. Did it make 10 or more? Carry the ten to the tens column.',
    },
    'as-sub': {
      title: 'Subtracting with the column method',
      idea: `<p><b>Line up the digits</b>, then start with the <b>ones</b>.</p>
        <p>If the top digit is <b>smaller</b> than the digit underneath, you cannot take it away yet. <b>Exchange</b>: take 1 from the next column to the left and swap it for 10 in this column. Then subtract.</p>
        <p class="lrem">Check by adding: your answer plus the number you took away should give you the number you started with.</p>`,
      hint: 'Look at the ones column. Is the top digit smaller than the bottom one? If so, exchange 1 ten for 10 ones.',
    },
    'pv-moreless': {
      title: '10, 100 or 1000 more or less',
      idea: `<p><b>10 more</b> changes the <b>tens</b> digit by 1. <b>100 more</b> changes the <b>hundreds</b> digit by 1. <b>1000 more</b> changes the <b>thousands</b> digit by 1. "Less" works the same way, going down.</p>
        <p>Only one digit changes, unless you cross over: 10 tens make 100, so 495 + 10 = 505.</p>`,
      hint: 'Find the digit in the column you are changing. Add or take away 1 there. If it goes past 9 or below 0, swap with the next column.',
    },
    'md-written': {
      title: 'Multiplying bigger numbers',
      idea: `<p><b>Split</b> the bigger number into hundreds, tens and ones.</p>
        <p><b>Multiply</b> each part by the single digit, then <b>add</b> the answers together.</p>`,
      hint: 'Split the big number into hundreds, tens and ones. Multiply each part, then add.',
    },
    'md-div-short': {
      title: 'Dividing with chunks',
      idea: `<p>To divide, take away <b>chunks</b> of the number you are dividing by. Take the <b>biggest chunks</b> you can first (like 10 groups at a time), then smaller ones.</p>
        <p>Add up the chunks to find how many groups. If a bit is left that is too small to make another group, that is the <b>remainder</b>.</p>`,
      hint: 'How many tens of groups fit? Take that chunk away, then see how many more single groups fit in what is left.',
    },
    'fr-equiv': {
      title: 'Equivalent fractions',
      idea: `<p>Equivalent fractions are the <b>same amount</b> written in different ways.</p>
        <p><b>Multiply</b> the top and the bottom by the <b>same number</b> and the fraction keeps its value. You can <b>divide</b> top and bottom by the same number too.</p>`,
      visual: () => `<div class="lfigs">${bar(1, 2)}${bar(2, 4)}${bar(4, 8)}</div>`,
      pre: ['Look at what happened to the bottom number (the denominator). Whatever was done to it has to be done to the top number as well.'],
      hint: 'Compare the two bottom numbers: what do you multiply by to get from one to the other? Do the same to the top.',
    },
    'fr-addsub': {
      title: 'Adding and subtracting fractions',
      idea: `<p>When the <b>bottom numbers</b> (denominators) are the same, the pieces are the same size. So you only <b>add the top numbers</b>.</p>
        <p>The bottom number stays the same, because the pieces are still the same size. Subtracting works the same way.</p>`,
      visual: () => `<div class="lfigs">${bar(1, 4)}<div class="lop">+</div>${bar(2, 4)}<div class="lop">=</div>${bar(3, 4)}</div>`,
      pre: ['Check the bottom numbers (denominators). They are the same, so the pieces are the same size.'],
      hint: 'Add (or take away) the top numbers only. Leave the bottom number as it is.',
    },
    'md-word': {
      title: 'Which operation?',
      idea: `<p>Before you calculate, <b>picture the story</b>. Ask: what is happening?</p>
        <ul class="lcues"><li><b>The same amount in each group</b>, or "times as many": <b>multiply</b> (×).</li>
          <li><b>Sharing equally</b> or splitting into equal groups: <b>divide</b> (÷).</li></ul>
        <p>Drawing a bar can help you see it.</p>`,
      visual: () => `<div class="lfigs col"><figure class="lfig">${M.visuals.barModel({ type: 'groups', groups: 4, each: 6 })}<figcaption>Equal groups, total unknown: <b>×</b></figcaption></figure>
        <figure class="lfig">${M.visuals.barModel({ type: 'share', total: 24, groups: 4 })}<figcaption>A total shared into equal groups: <b>÷</b></figcaption></figure></div>`,
      hint: 'Is the same amount repeated (multiply), or is a total being shared into equal groups (divide)?',
      tryOp: true,
    },
  };

  const skillOf = (id) => { for (const t of M.topics) for (const s of t.skills) if (s.id === id) return s; return null; };
  L.ids = Object.keys(DEFS);
  L.has = (id) => Object.prototype.hasOwnProperty.call(DEFS, id);
  L.title = (id) => (L.has(id) ? DEFS[id].title : '');

  const splitSteps = (html) => { const out = []; String(html).replace(/<li class="wk-step">([\s\S]*?)<\/li>/g, (_, x) => { out.push(x); return ''; }); return out; };

  /* A worked example: a fresh question from the skill's generator, with its steps ready to reveal one at a time.
     Returns { q, steps: [html], picture: html, answer } */
  L.example = function (id, level, avoid) {
    const sk = skillOf(id), def = DEFS[id];
    let q, g = 0;
    do { q = sk.gen(level); } while (avoid && q.prompt === avoid && g++ < 30);
    let steps, picture = '';
    const m = q.meta || {};
    if (id === 'as-sub' && m.kind === 'sub') {
      steps = L.subSteps(m.a, m.b).steps;
      const w = M.support.worked(q); if (w) picture = w.html;
    } else if (id === 'md-div-short' && m.kind === 'div') {
      steps = L.divSteps(m.n, m.d).steps;
    } else if (id === 'pv-moreless' && M.support.worked(q)) {
      steps = splitSteps(M.support.worked(q).html);
    } else if (id === 'md-written' && m.kind === 'mul') {
      steps = String(q.explain).split('<br>');
      const parts = steps[0].replace(/^.*into /, '').replace(/:$/, '').split(' + ').map((x) => Number(x.replace(/,/g, '')));
      picture = M.visuals.partition(parts, m.d);
    } else if (id === 'md-word' && q.op) {
      steps = ['Read the story. What is it asking for? What do you already know?',
        `Draw it:<div class="visual">${M.visuals.barModel(q.model)}</div>`,
        `Choose the operation: <b>${q.op}</b>. ${q.opWhy}`, q.explain];
    } else {
      steps = String(q.explain).split('<br>');
      if (id === 'as-add' && m.kind === 'add') {
        // the written explanation opens with a bare "Add in columns:"; say something a child can act on instead
        steps[0] = `Write ${n(m.a)} on top and ${n(m.b)} underneath with the digits lined up: ones under ones, tens under tens. Start with the <b>ones</b>.`;
        const w = M.support.worked(q); if (w) picture = w.html;
      }
    }
    if (def.pre) steps = def.pre.concat(steps);
    return { q, steps, picture, answer: M.answerHTML(q) };
  };

  /* The cards for one lesson (freshly generated each time), or null if the skill has no lesson */
  L.cards = function (id) {
    const def = DEFS[id], sk = skillOf(id);
    if (!def || !sk) return null;
    const cards = [{ type: 'idea', title: def.title, html: def.idea, visual: def.visual ? def.visual() : '' }];
    const e1 = L.example(id, 1);
    cards.push(Object.assign({ type: 'example' }, e1));
    cards.push(Object.assign({ type: 'example' }, L.example(id, 2, e1.q.prompt)));
    const q = sk.gen(1);
    cards.push({ type: 'try', q, hint: def.hint, opOnly: !!(def.tryOp && q.op) });
    L.guided(id, cards.filter((c) => c.q).map((c) => c.q.prompt)).forEach((g) => cards.push(g));
    return cards;
  };

  /* The guided step: a few questions between the lesson and independent practice, easier first (levels 1, 1, 2).
     Each has a hint ladder: the worked steps for that very question, minus the last one (the answer itself), so a hint
     can show how to start without handing over the answer. A word problem asks for the operation only, and its ladder
     stops before the step that names it. avoid = prompts already used in this lesson, so nothing repeats. */
  L.GUIDED = 3;
  L.guided = function (id, avoid) {
    const def = DEFS[id];
    if (!def) return null;
    const seen = new Set(avoid || []), out = [];
    [1, 1, 2].slice(0, L.GUIDED).forEach((lvl) => {
      let e, g = 0;
      do { e = L.example(id, lvl); } while ((seen.has(e.q.prompt) || (def.tryOp && !e.q.op)) && ++g < 40);
      seen.add(e.q.prompt);
      const opOnly = !!(def.tryOp && e.q.op);
      out.push({ type: 'guided', q: e.q, opOnly, ladder: opOnly ? e.steps.slice(0, 2) : e.steps.slice(0, -1) });
    });
    return out;
  };

  /* Of these skills, the ones that have a lesson, in the same order */
  L.forSkills = (ids) => ids.filter(L.has);
})(typeof window !== 'undefined' ? window : globalThis);
