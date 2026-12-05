/* Read aloud: the browser's built-in voice reads a question to the child.
 *
 * Voices say maths badly (they skip × ÷ and − or read "1/2" as a date), so toSpeech() first turns the question's HTML into
 * plain words ("3 times 4", "minus 2", "one half", "2 pounds 50", "blank"). That part is pure text work with no DOM, so
 * tests/speech.test.js can run it over every question the app can ask. Only the speaking part touches the page.
 *
 * Only the words are read, never the picture: a clock or chart is the thing being asked about, so describing it would give
 * the answer away. Nothing is sent anywhere: the voice is the device's own. */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const S = (M.speech = {});

  const NAMES = { 2: ['half', 'halves'], 3: ['third', 'thirds'], 4: ['quarter', 'quarters'], 5: ['fifth', 'fifths'], 6: ['sixth', 'sixths'], 7: ['seventh', 'sevenths'], 8: ['eighth', 'eighths'], 9: ['ninth', 'ninths'], 10: ['tenth', 'tenths'], 12: ['twelfth', 'twelfths'], 100: ['hundredth', 'hundredths'], 1000: ['thousandth', 'thousandths'] };
  const ONE = 'one';

  /* "3" over "4" -> "3 quarters"; "1" over "2" -> "one half"; anything that is not a plain number ("blank") -> "blank over 8" */
  function fraction(n, d) {
    n = n.trim(); d = d.trim();
    if (/^(\d+|blank)$/.test(n) && /^\d+$/.test(d) && NAMES[Number(d)]) return (n === '1' ? ONE : n) + ' ' + NAMES[Number(d)][n === '1' ? 0 : 1];
    return n + ' over ' + d;
  }

  const UNITS = [
    ['cm²', 'square centimetres'], ['m²', 'square metres'], ['km', 'kilometres'], ['cm', 'centimetres'], ['mm', 'millimetres'],
    ['kg', 'kilograms'], ['ml', 'millilitres'], ['m', 'metres'], ['g', 'grams'], ['l', 'litres'], ['L', 'litres'],
  ];
  const ENT = { '&nbsp;': ' ', '&amp;': ' and ', '&lt;': ' less than ', '&gt;': ' greater than ', '&quot;': '"', '&#39;': "'" };

  /* A question's HTML, as the words a person would say. */
  S.toSpeech = function (html) {
    let s = String(html == null ? '' : html);
    s = s.replace(/<svg[\s\S]*?<\/svg>/gi, ' ');
    // fractions: <span class="frac"><span>n</span><span>d</span></span>, where n or d may hold an empty box
    const BOX = '<span class="box"></span>';
    s = s.split(BOX).join('blank');
    s = s.replace(/<span class="frac"><span>([\s\S]*?)<\/span><span>([\s\S]*?)<\/span><\/span>/g, (m, n, d) => ' ' + fraction(n.replace(/<[^>]+>/g, ''), d.replace(/<[^>]+>/g, '')) + ' ');
    s = s.replace(/<span class="bigletter">([\s\S]*?)<\/span>/g, ', $1, '); // "capital letter, A, have": commas stop "A" being read as the word "a"
    s = s.replace(/(\d)\s*(?:&nbsp;\s*)+(?=\d)/g, '$1, ');                    // a row of numbers: pause between them
    s = s.replace(/<br\s*\/?>/gi, '\n');
    s = s.replace(/<\/?(?:p|div|li|ul|ol|tr|td|th|table|thead|tbody)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, ''); // inline tags (bold, spans) add no gap; blocks do
    s = s.replace(/([?!])(?=[A-Za-z0-9£−-])|(:)(?=[A-Za-z])/g, (m) => m + ' ');
    s = s.replace(/&(nbsp|amp|lt|gt|quot|#39);/g, (m) => ENT[m]);

    s = s.replace(/(\d),(?=\d{3}(?!\d))/g, '$1');                      // 15,200 -> 15200
    s = s.replace(/£(\d+)\.(\d\d)\b/g, (m, p, c) => (p === '0' ? Number(c) + ' pence' : p + (p === '1' ? ' pound ' : ' pounds ') + c));
    s = s.replace(/£(\d+)\b/g, (m, p) => p + (p === '1' ? ' pound' : ' pounds'));
    s = s.replace(/(\d)\s?p\b/g, '$1 pence');
    s = s.replace(/(\d{1,2}):(\d\d)\s?(am|pm)\b/gi, (m, h, mi, ap) => h + ':' + mi + ' ' + ap.toLowerCase().split('').join(' '));
    s = s.replace(/(\d)\s?°\s?C\b/g, '$1 degrees Celsius');
    s = s.replace(/°\s?C\b/g, ' degrees Celsius');
    s = s.replace(/(\d)\s?°/g, '$1 degrees');                               // angles: 90°
    s = s.replace(/(\d)\s?%/g, '$1 percent');
    // "7 km", and the unit after a gap in "7 km = ? m"; a single one is singular ("1 metre")
    for (const [u, w] of UNITS) s = s.replace(new RegExp('(^|[^\\d.])(\\d+(?:\\.\\d+)?|\\?)\\s?' + u + '(?![A-Za-z²])', 'g'), (m, pre, n) => pre + n + ' ' + (n === '1' ? w.replace(/s$/, '') : w));

    // Roman numerals: say the letters (a voice might say "fourteen" for XIV, which is the answer)
    s = s.replace(/(number is )([IVXLCDM]+)\b/g, (m, a, r) => a + r.split('').join(' '));
    s = s.replace(/×/g, ' times ').replace(/÷/g, ' divided by ').replace(/\+/g, ' plus ').replace(/−/g, ' minus ');
    s = s.replace(/(^|\s)-(?=\d)/g, '$1 minus ').replace(/(\d)\s+-\s+(\d)/g, '$1 minus $2').replace(/\s-\s/g, ' minus ');
    s = s.replace(/(\d)\s*→\s*(?=[\d£−-])/g, '$1 becomes ').replace(/\s*→\s*/g, ', '); // "749 → 750" is "749 becomes 750"; "14 → write 4" just pauses
    s = s.replace(/½/g, ' one half ').replace(/¼/g, ' one quarter ').replace(/¾/g, ' 3 quarters ');
    s = s.replace(/≠/g, ' is not equal to ').replace(/=/g, ' equals ');

    // an unknown: "= ?" , "35, 42, ?" and "? m" all mean "what"; a "?" ending a sentence stays a question mark
    s = s.replace(/(^|[\s,])\?(?=\s*[,A-Za-z0-9])/g, '$1what').replace(/(equals|,)\s*\?\s*$/g, '$1 what.').replace(/(equals)\s*\?/g, '$1 what');
    s = s.replace(/[:,]\s*\n/g, '.\n').replace(/([.?!])\s*\n\s*/g, '$1 ').replace(/\s*\n\s*/g, '. '); // a line break is a pause, not a double full stop
    s = s.replace(/\s+/g, ' ').replace(/\s+([.,?!])/g, '$1').replace(/\.(\s*\.)+/g, '.').replace(/,\s*,/g, ',').trim();
    if (s && !/[.?!]\)?$/.test(s)) s += '.';
    return s;
  };

  /* ----- the speaking part (browser only) ----- */
  const synth = () => (root.speechSynthesis && root.SpeechSynthesisUtterance ? root.speechSynthesis : null);
  S.supported = () => !!synth();

  let current = null; // keep a reference: some browsers stop speaking an utterance that has been garbage collected
  const RATES = { normal: 0.95, slow: 0.72 };

  function voice() {
    const vs = synth().getVoices() || [];
    return vs.find((v) => /^en[-_]GB$/i.test(v.lang) && v.localService) || vs.find((v) => /^en[-_]GB$/i.test(v.lang)) || vs.find((v) => /^en/i.test(v.lang)) || null;
  }

  S.stop = function () { const y = synth(); current = null; if (y) { try { y.cancel(); } catch (e) { /* ignore */ } } };
  S.speaking = () => !!current;

  /* Text that is already on the page (the explanation after a wrong answer, a lesson card), as HTML ready for speak().
     Pictures, charts, answer boxes, buttons and anything hidden are left out (a chart is the thing being shown, and reading it
     could give the answer away). A pause goes between blocks so a heading is not run into the sentence after it. */
  const LEAVE_OUT = 'svg, canvas, form, button, input, select, textarea, .visual, .lvisual, .lpic, .pvc, .fbicon, .stepno, .opbtns, .hide, [hidden], [aria-hidden="true"], .wk-step > :not(.wk-text)';
  S.readable = function (el) {
    if (!el || !el.cloneNode) return '';
    const c = el.cloneNode(true);
    c.querySelectorAll(LEAVE_OUT).forEach((n) => n.remove());
    c.querySelectorAll('p, li, div, h1, h2, h3, h4, tr').forEach((n) => n.insertAdjacentHTML('afterend', '<br>'));
    return c.innerHTML;
  };

  /* Speak a question's HTML. opts: speed ('normal' | 'slow'), onend (called when it finishes or is stopped). Returns false if it cannot. */
  S.speak = function (html, opts) {
    opts = opts || {};
    const y = synth(); if (!y) return false;
    const text = S.toSpeech(html); if (!text) return false;
    S.stop();
    const u = new root.SpeechSynthesisUtterance(text);
    u.lang = 'en-GB';
    u.rate = RATES[opts.speed] || RATES.normal;
    const v = voice(); if (v) u.voice = v;
    const done = () => { if (current === u) current = null; if (opts.onend) opts.onend(); };
    u.onend = done; u.onerror = done;
    current = u;
    y.speak(u);
    return true;
  };
})(typeof window !== 'undefined' ? window : globalThis);
