/* Core helpers: random utilities, formatting and answer checking.
   Classic script (no modules) so the site works by double-clicking index.html. */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const U = (M.util = {});

  U.rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
  U.pick = (arr) => arr[U.rnd(0, arr.length - 1)];
  U.chance = (p) => Math.random() < p;
  U.shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = U.rnd(0, i);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  U.sample = (arr, k) => U.shuffle(arr).slice(0, k);
  U.gcd = (a, b) => (b === 0 ? a : U.gcd(b, a % b));
  U.sum = (arr) => arr.reduce((s, x) => s + x, 0);

  U.names = ['Maya', 'Leo', 'Aisha', 'Tom', 'Priya', 'Sam', 'Zara', 'Ben', 'Ella', 'Omar', 'Chloe', 'Jack', 'Nia', 'Alfie'];

  /* Number to display text: commas from 10,000 (UK schools leave 4-digit numbers alone). */
  U.n = (x) => {
    let s = String(x);
    if (Number.isInteger(x) && Math.abs(x) >= 10000) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return s.replace('-', '−');
  };
  /* Pence (integer) to £ text. Whole pounds drop the .00 */
  U.gbp = (p) => '£' + (p % 100 === 0 ? String(p / 100) : (p / 100).toFixed(2));
  U.pence2 = (p) => (p / 100).toFixed(2);
  U.frac = (n, d) => `<span class="frac"><span>${n}</span><span>${d}</span></span>`;
  U.box = '<span class="box"></span>';
  U.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* Question constructor. kind: number | money | fraction | time | coords | text */
  M.Q = (prompt, answer, o) => Object.assign({ prompt, answer: String(answer), kind: 'number' }, o || {});

  /* ---------- Answer checking ----------
     M.mark(q, raw) -> { ok, retry, msg }. A harmless slip in how an answer is written (no am/pm on a 12-hour time, an unreadable
     number, the wrong unit) is not a maths mistake, so it comes back as retry: 'ampm' | 'format' | 'unit' with a kind message, and
     the app asks again instead of marking it wrong. M.check(q, raw) is the plain yes/no (a retry counts as not right). */
  const UNITS = {
    km: 'km', m: 'm', metre: 'm', metres: 'm', meter: 'm', meters: 'm', cm: 'cm', mm: 'mm',
    kg: 'kg', g: 'g', gram: 'g', grams: 'g', ml: 'ml', l: 'l', litre: 'l', litres: 'l', liter: 'l', liters: 'l',
    cm2: 'cm2', sqcm: 'cm2', m2: 'm2',
    hour: 'hour', hours: 'hour', hr: 'hour', hrs: 'hour', h: 'hour', minute: 'minute', minutes: 'minute', min: 'minute', mins: 'minute',
    second: 'second', seconds: 'second', sec: 'second', secs: 'second', s: 'second',
    day: 'day', days: 'day', week: 'week', weeks: 'week', month: 'month', months: 'month', year: 'year', years: 'year',
    '%': '%', percent: '%', p: 'p', pence: 'p', penny: 'p',
    '°': 'deg', degree: 'deg', degrees: 'deg', deg: 'deg', '°c': 'degc', '℃': 'degc', celsius: 'degc', '°celsius': 'degc',
  };
  const canonUnit = (u) => UNITS[String(u || '').toLowerCase().replace(/²/g, '2').replace(/\^2/g, '2').replace(/[\s.]/g, '')] || '';
  // a degrees sign is harmless on a temperature, but °C is wrong on an angle
  const unitFits = (typed, want) => typed === want || (want === 'degc' && typed === 'deg');

  /* '£3,000 m' -> { value, unit (canonical, '' if none), pound }. null if it is not a number; bad = a unit we do not know */
  function parseNumberUnit(s) {
    s = String(s).toLowerCase().replace(/[−–—]/g, '-').replace(/[,\s]/g, '');
    const pound = s.indexOf('£') !== -1;
    s = s.replace(/£/g, '');
    const m = s.match(/^(-?(?:\d+\.?\d*|\.\d+))(.*)$/);
    if (!m) return null;
    const u = m[2] ? canonUnit(m[2]) : '';
    if (m[2] && !u) return { bad: true };
    return { value: Number(m[1]), unit: u, pound };
  }
  function parseFraction(s) {
    s = String(s).toLowerCase().replace(/\s/g, '').replace(/[−–—]/g, '-');
    let m = s.match(/^(-?\d+)\/(\d+)$/);
    if (m) return Number(m[2]) === 0 ? null : [Number(m[1]), Number(m[2])];
    m = s.match(/^-?\d+$/);
    if (m) return [Number(s), 1];
    return null;
  }
  /* Returns {min, ap, h24} where min = minutes from midnight (24h), ap = true if am/pm was given and h24 = true when a 24-hour
     time is plain from the hour alone (13 to 24, or 0), so it needs no am/pm */
  function parseTime(s) {
    s = String(s).toLowerCase().replace(/\s/g, '').replace(/a\.?m\.?/, 'am').replace(/p\.?m\.?/, 'pm');
    const m = s.match(/^(\d{1,2})(?:[:.h](\d{2}))?(am|pm)?$/);
    if (!m) return null;
    let h = Number(m[1]);
    const mi = m[2] === undefined ? 0 : Number(m[2]);
    if (mi > 59 || h > 24) return null;
    if (m[3]) {
      if (h < 1 || h > 12) return null;
      if (m[3] === 'am' && h === 12) h = 0;
      if (m[3] === 'pm' && h < 12) h += 12;
    }
    return { min: h * 60 + mi, ap: !!m[3], h24: !m[3] && (h >= 13 || m[1] === '0' || m[1] === '00') };
  }
  /* "(3, 4)", "3,4" and "3 4" all mean the same point */
  function parseCoords(s) {
    const parts = String(s).replace(/[−–—]/g, '-').replace(/[()]/g, ' ').trim().split(/\s*,\s*|\s+/);
    if (parts.length !== 2) return null;
    const a = Number(parts[0]), b = Number(parts[1]);
    if (parts[0] === '' || parts[1] === '' || isNaN(a) || isNaN(b)) return null;
    return [a, b];
  }

  /* Words that only repeat the question: "a square", "obtuse angle", "isosceles triangle". They are dropped from both the answer
     and what she typed, but never if that would leave nothing (the answer to "which shape?" can be "triangle" itself). */
  const ARTICLES = { a: 1, an: 1, the: 1 };
  const FILLER = { triangle: 1, triangles: 1, shape: 1, shapes: 1, angle: 1, angles: 1, quadrilateral: 1, polygon: 1 };
  const normText = (s) => {
    let w = String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
    if (w.length > 1 && ARTICLES[w[0]]) w = w.slice(1);
    const rest = w.filter((x) => !FILLER[x]);
    w = rest.length ? rest : w.slice(0, 1); // "triangle shape" is still "triangle"
    return w.join('').replace(/s$/, '');
  };

  const FORMAT_MSG = {
    number: 'Type the answer as a number, like 12 or 3.5.',
    money: 'Write the money like £2.50 or 50p.',
    fraction: 'Write the fraction like 3/4.',
    time: 'Write the time like 3:45 or 3:45pm.',
    coords: 'Write the point like (3, 4).',
  };
  const retry = (why, msg) => ({ ok: false, retry: why, msg });
  const yes = { ok: true, retry: null }, no = { ok: false, retry: null };
  const fix = (v) => Math.abs(v) < 1e-9 ? 0 : v;

  M.mark = function (q, raw) {
    const input = String(raw == null ? '' : raw).trim();
    if (!input) return no;
    switch (q.kind) {
      case 'number': {
        const p = parseNumberUnit(input);
        if (!p || p.bad) return retry('format', FORMAT_MSG.number);
        const want = canonUnit(q.suffix);
        if (p.unit && want && !unitFits(p.unit, want)) return retry('unit', `This answer is in <b>${q.suffix}</b>. Check the unit and try again.`);
        const v = p.pound && want === 'p' ? Math.round(p.value * 100) : p.value; // £0.50 on a pence question
        return Math.abs(v - Number(q.answer)) < 1e-9 ? yes : no;
      }
      case 'money': {
        const p = parseNumberUnit(input);
        if (!p || p.bad || (p.unit && p.unit !== 'p') || (p.unit === 'p' && p.pound)) return retry('format', FORMAT_MSG.money);
        const v = p.unit === 'p' ? p.value / 100 : p.value; // 50p is £0.50
        return Math.abs(fix(v) - Number(q.answer)) < 1e-9 ? yes : no;
      }
      case 'fraction': {
        const a = parseFraction(input), b = parseFraction(q.answer);
        if (!a) return retry('format', FORMAT_MSG.fraction);
        return b && a[0] * b[1] === b[0] * a[1] ? yes : no;
      }
      case 'time': {
        const a = parseTime(input), b = parseTime(q.answer);
        if (!a) return retry('format', FORMAT_MSG.time);
        if (!b) return no;
        if (b.ap && !a.ap && !a.h24) return retry('ampm', 'Add <b>am</b> or <b>pm</b> to your time, then check again.'); // a 12-hour answer needs am/pm
        return a.min === b.min ? yes : no;
      }
      case 'coords': {
        const a = parseCoords(input), b = parseCoords(q.answer);
        if (!a) return retry('format', FORMAT_MSG.coords);
        return b && a[0] === b[0] && a[1] === b[1] ? yes : no;
      }
      default: {
        const cands = [q.answer].concat(q.accept || []).map(normText);
        return cands.indexOf(normText(input)) !== -1 ? yes : no;
      }
    }
  };
  M.check = (q, raw) => M.mark(q, raw).ok;

  /* Pretty (HTML) version of the correct answer for feedback */
  M.answerHTML = function (q) {
    if (q.display) return q.display;
    const a = q.answer;
    const sfx = q.suffix ? (/^(p|°.*|%)$/.test(q.suffix) ? q.suffix : ' ' + q.suffix) : '';
    switch (q.kind) {
      case 'number': return (q.prefix || '') + U.n(Number(a)) + sfx;
      case 'money': return '£' + a;
      case 'fraction': {
        const f = parseFraction(a);
        return f && f[1] !== 1 ? U.frac(f[0], f[1]) : a;
      }
      case 'coords': { const c = parseCoords(a); return `(${c[0]}, ${c[1]})`; }
      default: return a;
    }
  };

  M.topics = M.topics || [];
})(typeof window !== 'undefined' ? window : globalThis);
