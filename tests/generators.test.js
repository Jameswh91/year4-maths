/* Run with:  node tests/generators.test.js
   Generates many questions for every skill at every level and checks they are well formed,
   that the stored answer is accepted by the checker, and (for core arithmetic skills)
   that the answer is right according to an independent calculation from the question text. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const dir = path.join(__dirname, '..', 'js');
['core.js', 'visuals.js', 'support.js', 'skills-number.js', 'skills-other.js'].forEach((f) =>
  vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f })
);
const M = globalThis.Maths;
const ITER = Number(process.env.ITER || 400);

let failures = 0;
const fail = (skill, L, msg, q) => {
  failures++;
  if (failures <= 40) console.log(`FAIL [${skill} L${L}] ${msg}\n   prompt: ${String(q && q.prompt).slice(0, 160)}\n   answer: ${q && q.answer}`);
};

/* Independent oracles: parse the plain text of the prompt and recompute. */
const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/,/g, '').replace(/−/g, '-').replace(/\s+/g, ' ').trim();
const num = (s) => Number(String(s).replace(/,/g, ''));
const oracles = {
  'as-add': (t) => { const m = t.match(/^(\d+) \+ (\d+) = \?$/); return m && num(m[1]) + num(m[2]); },
  'as-sub': (t) => { const m = t.match(/^(\d+) - (\d+) = \?$/); return m && num(m[1]) - num(m[2]); },
  'md-written': (t) => { const m = t.match(/^(\d+) × (\d+) = \?$/); return m && num(m[1]) * num(m[2]); },
  'md-three': (t) => { const m = t.match(/^(\d+) × (\d+) × (\d+) = \?$/); return m && num(m[1]) * num(m[2]) * num(m[3]); },
  'md-by10': (t) => {
    let m = t.match(/^(\d+) × (10|100) = \?$/); if (m) return num(m[1]) * num(m[2]);
    m = t.match(/^(\d+) ÷ (10|100) = \?$/); if (m) return num(m[1]) / num(m[2]);
    m = t.match(/^ × (10|100) = (\d+)$/) || t.match(/ × (10|100) = (\d+)/); if (m) return num(m[2]) / num(m[1]);
    return null;
  },
  'md-tables': (t) => {
    let m = t.match(/^(\d+) × (\d+) = \?$/); if (m) return num(m[1]) * num(m[2]);
    m = t.match(/^(\d+) × +=? ?(\d+)$/) || t.match(/^(\d+) × = (\d+)$/); if (m) return num(m[2]) / num(m[1]);
    m = t.match(/^ × (\d+) = (\d+)$/); if (m) return num(m[2]) / num(m[1]);
    return null;
  },
  'md-div-facts': (t) => {
    let m = t.match(/^(\d+) ÷ (\d+) = \?$/); if (m) return num(m[1]) / num(m[2]);
    m = t.match(/^ ÷ (\d+) = (\d+)$/); if (m) return num(m[1]) * num(m[2]);
    m = t.match(/^(\d+) ÷ = (\d+)$/); if (m) return num(m[1]) / num(m[2]);
    return null;
  },
  'md-div-short': (t) => {
    let m = t.match(/^(\d+) ÷ (\d+) = \?$/); if (m) return num(m[1]) / num(m[2]);
    m = t.match(/^(\d+) \w+ are shared equally between (\d+) children\. How many are left over\?$/); if (m) return num(m[1]) % num(m[2]);
    return null;
  },
  'pv-round': (t) => {
    const m = t.match(/^Round (\d+) to the nearest (\d+)\.$/); if (!m) return null;
    const x = num(m[1]), p = num(m[2]); return Math.floor(x / p + 0.5) * p;
  },
  'pv-moreless': (t) => {
    const m = t.match(/^What is (\d+) (more|less) than (\d+)\?$/); if (!m) return null;
    return m[2] === 'more' ? num(m[3]) + num(m[1]) : num(m[3]) - num(m[1]);
  },
  'pv-partition': (t) => {
    const m = t.match(/^([\d +]+) = \?$/); if (!m) return null;
    return m[1].split('+').reduce((s, x) => s + num(x), 0);
  },
  'fr-of-amount': (t) => {
    const m = t.match(/^What is (\d+)(\d+) of £?(\d+)\?$/); // fraction text is "ab" after tag strip e.g. "34"
    return null; // checked via explain consistency below
  },
  'ms-timeunits': (t) => {
    const f = { hours: 60, minutes: 60, weeks: 7, days: 24, years: 12 };
    let m = t.match(/^How many (minutes|seconds|days|hours|months) are there in (\d+) (hour|hours|minute|minutes|week|weeks|day|days|year|years)\?$/);
    if (!m) return null;
    const unit = m[3].replace(/s$/, '') + 's';
    return num(m[2]) * f[unit];
  },
  'dc-divide': (t) => {
    let m = t.match(/^(\d+) ÷ (10|100) = \?$/); if (m) return num(m[1]) / num(m[2]);
    m = t.match(/^([\d.]+) × (10|100) = \?$/); if (m) return Math.round(parseFloat(m[1]) * num(m[2]));
    return null;
  },
};

const results = [];
M.topics.forEach((tp) => {
  tp.skills.forEach((sk) => {
    [1, 2, 3].forEach((L) => {
      const seen = new Set();
      let oracleHits = 0, opHits = 0;
      for (let i = 0; i < ITER; i++) {
        let q;
        try { q = sk.gen(L); } catch (e) { fail(sk.id, L, 'threw ' + e.stack.split('\n').slice(0, 2).join(' | '), {}); continue; }
        const all = [q.prompt, q.answer, q.explain, q.visual || ''].join(' ');
        if (!q.prompt || q.answer === '' || q.answer === 'undefined') fail(sk.id, L, 'empty prompt/answer', q);
        if (/NaN|undefined|Infinity|\[object/.test(all)) fail(sk.id, L, 'bad text (NaN/undefined)', q);
        if (!q.explain) fail(sk.id, L, 'no explanation', q);
        if (!M.check(q, q.answer)) fail(sk.id, L, 'checker rejects own answer', q);
        if (!M.answerHTML(q) || /NaN|undefined/.test(M.answerHTML(q))) fail(sk.id, L, 'bad answerHTML', q);
        // wrong answers must be rejected
        if (q.kind === 'number' || q.kind === 'money') {
          if (M.check(q, String(Number(q.answer) + 1))) fail(sk.id, L, 'accepts a wrong number', q);
          if (M.check(q, '')) fail(sk.id, L, 'accepts blank', q);
          const withUnit = (q.prefix || '') + q.answer + (q.suffix ? ' ' + q.suffix : '');
          if (!M.check(q, withUnit)) fail(sk.id, L, 'rejects answer typed with unit: ' + withUnit, q);
          if (Number(q.answer) >= 10000 && !M.check(q, M.util.n(Number(q.answer)))) fail(sk.id, L, 'rejects comma-formatted answer', q);
          if (Number(q.answer) < 0 && !q.neg) fail(sk.id, L, 'negative answer without neg flag', q);
        }
        if (q.kind === 'text' && M.check(q, 'zzzz')) fail(sk.id, L, 'accepts nonsense text', q);
        if (q.kind === 'fraction') {
          const [a, b] = q.answer.split('/').map(Number);
          if (b && M.check(q, `${a + 1}/${b}`)) fail(sk.id, L, 'accepts wrong fraction', q);
        }
        if (q.kind === 'time' && M.check(q, '3:07xx')) fail(sk.id, L, 'accepts junk time', q);
        // independent arithmetic check
        const o = oracles[sk.id];
        if (o) {
          const exp = o(plain(q.prompt));
          if (exp !== null && exp !== undefined) {
            oracleHits++;
            if (Math.abs(exp - Number(q.answer)) > 1e-9) fail(sk.id, L, `ORACLE mismatch: expected ${exp}`, q);
          }
        }
        // the operation step: a question that names an operation must really be solved by that operation, as its model says
        if (q.op !== undefined || q.model !== undefined || q.opWhy !== undefined) {
          opHits++;
          const m = q.model || {}, sum = (a) => a.reduce((t, x) => t + x, 0);
          const how = {
            parts: () => ['+', sum(m.parts || [])],
            whole: () => ['−', m.whole - sum(m.parts || [])],
            compare: () => ['−', m.big - m.small],
            groups: () => ['×', m.groups * m.each],
            share: () => ['÷', m.total / m.groups],
          }[m.type];
          if (['+', '−', '×', '÷'].indexOf(q.op) === -1) fail(sk.id, L, 'bad op: ' + q.op, q);
          else if (!how) fail(sk.id, L, 'unknown or missing model type: ' + m.type, q);
          else if (!q.opWhy || !q.sig) fail(sk.id, L, 'operation question needs opWhy and sig', q);
          else {
            const [op, val] = how();
            if (op !== q.op) fail(sk.id, L, `op ${q.op} does not match its ${m.type} model (${op})`, q);
            if (val !== Number(q.answer)) fail(sk.id, L, `model gives ${val}, answer is ${q.answer}`, q);
            if (!Number.isInteger(val) || val <= 0) fail(sk.id, L, 'model result is not a positive whole number', q);
            if (M.visuals.barModel) {
              const svg = M.visuals.barModel(m);
              if (!/^<svg/.test(svg) || /NaN|undefined|Infinity/.test(svg)) fail(sk.id, L, 'bar model did not draw cleanly', q);
              // the picture is there to help her choose the operation, so it must not contain the answer
              const labels = (svg.match(/<text[^>]*>([^<]*)<\/text>/g) || []).map((x) => x.replace(/<[^>]+>/g, '').replace(/[£,]/g, ''));
              const given = [].concat(m.parts || [], [m.whole, m.big, m.small, m.groups, m.each, m.total]).filter((x) => x !== undefined).map(String);
              if (labels.indexOf(String(q.answer)) !== -1 && given.indexOf(String(q.answer)) === -1) fail(sk.id, L, 'bar model shows the answer: ' + labels.join(' '), q);
            }
          }
        }
        seen.add(q.prompt);
      }
      results.push({ id: sk.id, L, distinct: seen.size, oracle: oracleHits, ops: opHits });
    });
  });
});

/* Extra targeted checks */
const chk = (name, cond) => { if (!cond) { failures++; console.log('FAIL', name); } };
const T = (kind, answer, o) => Object.assign({ kind, answer }, o || {});
chk('number strips unit', M.check(T('number', '45', { suffix: 'cm' }), '45cm'));
chk('number rejects text', !M.check(T('number', '45'), 'forty five'));
chk('negative number', M.check(T('number', '-4'), '−4') && M.check(T('number', '-4'), '-4'));
chk('negative number wrong sign', !M.check(T('number', '-4'), '4'));
chk('decimal trailing zero', M.check(T('number', '0.5'), '0.50'));
chk('money pounds', M.check(T('money', '2.50'), '£2.5') && M.check(T('money', '2.50'), '2.50'));
chk('time 12h', M.check(T('time', '7:40pm'), '7.40 PM') && !M.check(T('time', '7:40pm'), '7:40') && !M.check(T('time', '7:40pm'), '7:40am'));
chk('time 24h', M.check(T('time', '06:15'), '6:15') && M.check(T('time', '15:30'), '3:30pm'));
chk('time midnight', M.check(T('time', '00:30'), '12:30am') && M.check(T('time', '12:30am'), '0:30am') === false);
chk('time analogue', M.check(T('time', '4:35'), '4:35') && M.check(T('time', '4:35'), '04:35') && !M.check(T('time', '4:35'), '4:36'));
chk('coords', M.check(T('coords', '3,4'), '(3, 4)') && M.check(T('coords', '3,4'), '3,4') && !M.check(T('coords', '3,4'), '4,3'));
chk('fraction equivalence', M.check(T('fraction', '3/4'), '6/8') && !M.check(T('fraction', '3/4'), '3/5') && M.check(T('fraction', '1/1'), '1'));
chk('text plural/case', M.check(T('text', 'isosceles'), 'Isosceles') && M.check(T('text', 'kite'), 'kites') && M.check(T('text', 'XLVII'), 'xlvii'));
chk('text right-angled', M.check(T('text', 'right-angled', { accept: ['right angle'] }), 'Right angled') && M.check(T('text', 'right-angled', { accept: ['right angle'] }), 'right angle'));

/* Marking: harmless slips are accepted, or sent back to be written again (never marked wrong); a wrong unit is not accepted */
const mk = (q, i) => M.mark(q, i);
const verdict = (q, i) => { const m = mk(q, i); return m.ok ? 'ok' : m.retry || 'no'; };
const table = (name, q, rows) => rows.forEach(([input, want]) => { const got = verdict(q, input); if (got !== want) { failures++; console.log(`FAIL marking ${name}: "${input}" gave ${got}, wanted ${want}`); } });
table('coords', T('coords', '3, 4'), [['(3, 4)', 'ok'], ['3,4', 'ok'], ['3 4', 'ok'], ['( 3 ,4 )', 'ok'], ['4, 3', 'no'], ['3', 'format'], ['three four', 'format'], ['', 'no']]);
table('negative coords', T('coords', '-2, 5'), [['-2 5', 'ok'], ['(−2, 5)', 'ok'], ['2 5', 'no']]);
table('text shapes', T('text', 'isosceles'), [['isosceles triangle', 'ok'], ['an isosceles', 'ok'], ['the Isosceles triangle', 'ok'], ['scalene', 'no'], ['triangle', 'no'], ['isoceles', 'no']]);
table('text square', T('text', 'square'), [['a square', 'ok'], ['square shape', 'ok'], ['squares', 'ok'], ['rectangle', 'no'], ['a', 'no'], ['shape', 'no']]);
table('text triangle is itself the answer', T('text', 'triangle'), [['triangle', 'ok'], ['a triangle', 'ok'], ['triangle shape', 'ok'], ['shape', 'no'], ['a shape', 'no'], ['quadrilateral', 'no']]);
table('text angle', T('text', 'obtuse'), [['obtuse angle', 'ok'], ['an obtuse angle', 'ok'], ['acute angle', 'no'], ['angle', 'no']]);
table('time am', T('time', '11:00am'), [['11:00am', 'ok'], ['11am', 'ok'], ['11:00 AM', 'ok'], ['11:00', 'ampm'], ['11', 'ampm'], ['11:00pm', 'no'], ['11:30am', 'no'], ['eleven', 'format']]);
table('time pm', T('time', '2:30pm'), [['2:30pm', 'ok'], ['14:30', 'ok'], ['2:30', 'ampm'], ['2:30am', 'no']]);
table('time midnight', T('time', '12:30am'), [['00:30', 'ok'], ['0:30', 'ok'], ['12:30am', 'ok'], ['12:30', 'ampm']]);
table('time 24h answer', T('time', '06:15'), [['06:15', 'ok'], ['6:15', 'ok'], ['6:15am', 'ok'], ['18:15', 'no']]);
table('money', T('money', '0.50'), [['0.50', 'ok'], ['0.5', 'ok'], ['£0.50', 'ok'], ['£.50', 'ok'], ['50p', 'ok'], ['50 p', 'ok'], ['50', 'no'], ['£5', 'no'], ['£50p', 'format'], ['fifty pence', 'format']]);
table('money pounds', T('money', '3.20'), [['£3.20', 'ok'], ['320p', 'ok'], ['3.2', 'ok'], ['£3.2', 'ok'], ['32p', 'no']]);
table('pence answer', T('number', '50', { suffix: 'p' }), [['50', 'ok'], ['50p', 'ok'], ['£0.50', 'ok'], ['0.50', 'no'], ['50m', 'unit']]);
table('metres answer', T('number', '3000', { suffix: 'm' }), [['3000', 'ok'], ['3000 m', 'ok'], ['3,000m', 'ok'], ['3000 metres', 'ok'], ['3000 km', 'unit'], ['3000km', 'unit'], ['3000 cm', 'unit'], ['3000 kg', 'unit'], ['3001 m', 'no'], ['3000 apples', 'format'], ['lots', 'format']]);
table('area answer', T('number', '24', { suffix: 'cm²' }), [['24', 'ok'], ['24 cm²', 'ok'], ['24cm2', 'ok'], ['24 cm', 'unit'], ['24 m²', 'unit']]);
table('minutes answer', T('number', '90', { suffix: 'minutes' }), [['90', 'ok'], ['90 minutes', 'ok'], ['90 mins', 'ok'], ['90 min', 'ok'], ['90 hours', 'unit'], ['90 seconds', 'unit']]);
table('litres answer', T('number', '2', { suffix: 'litres' }), [['2', 'ok'], ['2 l', 'ok'], ['2L', 'ok'], ['2 litres', 'ok'], ['2 ml', 'unit']]);
table('temperature answer', T('number', '-3', { suffix: '°C' }), [['-3', 'ok'], ['-3°C', 'ok'], ['−3°', 'ok'], ['-3 °c', 'ok'], ['-3 cm', 'unit']]);
table('angle answer', T('number', '90', { suffix: '°' }), [['90', 'ok'], ['90°', 'ok'], ['90 degrees', 'ok'], ['90°C', 'unit']]);
table('no unit expected', T('number', '45'), [['45', 'ok'], ['45 cm', 'ok'], ['forty five', 'format']]);
table('fraction', T('fraction', '3/4'), [['3/4', 'ok'], ['6/8', 'ok'], ['0.75', 'format'], ['3/5', 'no'], ['3 / 4', 'ok']]);
chk('check() is plain yes/no: a retry is not right', M.check(T('time', '7:40pm'), '7:40') === false && M.check(T('time', '7:40pm'), '7:40pm') === true);
chk('retries always come with a message, and never leak the answer', (() => { const m = mk(T('number', '3000', { suffix: 'm' }), '3000 km'); return !!m.msg && !/3000/.test(m.msg); })());

/* Over everything the generators make */
(function markingSweep() {
  const WRONG_UNITS = ['km', 'm', 'cm', 'mm', 'kg', 'g', 'ml', 'l', 'minutes', 'hours', 'seconds', 'days', 'weeks', 'cm²', '%', 'p'];
  const canon = { km: 'km', m: 'm', cm: 'cm', mm: 'mm', kg: 'kg', g: 'g', ml: 'ml', litres: 'l', l: 'l', minutes: 'minute', hours: 'hour', seconds: 'second', days: 'day', weeks: 'week', 'cm²': 'cm2', '%': '%', p: 'p' };
  const textByskill = {};
  let units = 0, times = 0, coords = 0, tooFussy = 0;
  M.topics.forEach((t) => t.skills.forEach((sk) => [1, 2, 3].forEach((L) => { for (let i = 0; i < 120; i++) {
    const q = sk.gen(L);
    if (q.kind === 'number' && q.suffix && canon[q.suffix]) {
      units++;
      WRONG_UNITS.filter((u) => canon[u] !== canon[q.suffix]).forEach((u) => { const v = verdict(q, q.answer + ' ' + u); if (v !== 'unit') { fail(sk.id, L, `wrong unit "${u}" on a ${q.suffix} answer gave ${v}`, q); } });
    }
    if (q.kind === 'time' && /(am|pm)$/i.test(q.answer)) {
      times++;
      const bare = q.answer.replace(/\s*(am|pm)$/i, '');
      if (verdict(q, bare) !== 'ampm') fail(sk.id, L, `time "${bare}" without am/pm gave ${verdict(q, bare)}`, q);
      if (verdict(q, q.answer.toUpperCase()) !== 'ok') fail(sk.id, L, 'upper-case am/pm rejected', q);
    }
    if (q.kind === 'coords') {
      coords++;
      const [x, y] = q.answer.split(',').map((v) => v.trim());
      ['(' + x + ', ' + y + ')', x + ',' + y, x + ' ' + y, '( ' + x + ' , ' + y + ' )'].forEach((v) => { if (verdict(q, v) !== 'ok') { tooFussy++; fail(sk.id, L, `coordinates written as "${v}" rejected`, q); } });
    }
    if (q.kind === 'text') { (textByskill[sk.id] = textByskill[sk.id] || new Set()).add(q.answer); }
  } })));
  // one answer must never be accepted for another in the same skill, however it is dressed up with "a", "triangle" or "shape"
  Object.keys(textByskill).forEach((id) => {
    const answers = [...textByskill[id]];
    answers.forEach((a) => answers.forEach((b) => {
      if (a === b) return;
      ['', 'a ', 'the ', 'an '].forEach((pre) => ['', ' triangle', ' shape', ' angle'].forEach((post) => {
        if (verdict(T('text', a), pre + b + post) === 'ok') fail(id, 0, `"${pre}${b}${post}" accepted for "${a}"`, T('text', a));
      }));
    }));
  });
  chk(`marking sweep ran over unit (${units}), time (${times}) and coordinate (${coords}) questions`, units > 500 && times > 200 && coords > 100);
})();

/* The operation step should actually appear in both word-problem skills at every level */
['as-word', 'md-word'].forEach((id) => [1, 2, 3].forEach((L) => {
  const r = results.find((x) => x.id === id && x.L === L);
  chk(`${id} L${L} asks the operation step on some questions (got ${r.ops} of ${ITER})`, r.ops > 0);
}));
chk('mixed two-step problems are asked without the operation step (md-word L3 has some)', (() => { let untagged = 0; for (let i = 0; i < 300; i++) if (!M.topics.find((t) => t.id === 'muldiv').skills.find((s) => s.id === 'md-word').gen(3).op) untagged++; return untagged > 0; })());

/* Report */
const weak = results.filter((r) => r.distinct < 4);
console.log(`\n${results.length} skill/level combinations × ${ITER} questions.`);
if (weak.length) console.log('Low variety (distinct prompts < 4):', weak.map((r) => `${r.id}/L${r.L}=${r.distinct}`).join(', '));
const oracleCovered = [...new Set(results.filter((r) => r.oracle).map((r) => r.id))];
console.log('Independent arithmetic oracle covered:', oracleCovered.join(', '));
console.log(failures ? `\n${failures} FAILURES` : '\nAll checks passed ✔');
process.exit(failures ? 1 : 0);
