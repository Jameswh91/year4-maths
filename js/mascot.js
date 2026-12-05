/* The tiger mascot: Tango, a friendly cub who says hello on the home screen and has a word at the end of a round.
 *
 * It only ever encourages. A hard round gets a kind line and a smile, never a sad face. It is decoration with a few words:
 * the picture is hidden from screen readers and the words are real text, so nothing depends on seeing the art.
 *
 * All the art is in art() below and nothing else in the app knows what it looks like, so a designer can replace the drawing
 * (keep a 200 x 200 picture, with moods 'happy', 'cheer' and 'kind') without touching anything else. The lines are plain data
 * so tests/mascot.test.js can check every one of them in node. The Parent view's Appearance setting switches it off. */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const T = (M.mascot = {});

  T.NAME = 'Tango';
  T.MOODS = ['happy', 'cheer', 'kind'];

  /* ---------- what it says ---------- */
  T.LINES = {
    // the home screen, when there is something particular to say (most specific first), then plain hellos
    newcomer: ["Hello! I'm Tango. Let's find out what you already know."],
    streak: ['{n} days in a row! You are on a roll.', "{n} days in a row. I'm so proud of you!"],
    review: ['{what} ready to review today. A quick go will keep it fresh.', 'Some old friends are waiting: {what} to review today.'],
    hello: ["Ready when you are!", "Let's learn something new today.", 'A little practice goes a long way.', "I'm ready if you are!"],
    // the end of a round, by how it went
    perfect: ["Perfect! Every single one. I'm cheering for you!", "Not one slip! That was brilliant."],
    great: ['Fantastic! You really know this.', "Brilliant work! Look how far you've come."],
    good: ['Really good! Look at the ones to check, then have another go.', 'Nice going. Your practice is working.'],
    fair: ['Good effort. Each go makes the next one easier.', 'You earned your stars. Keep going!'],
    tricky: ["That was a tricky one, and that's okay. Every go helps you learn.", "Thanks for trying. We'll get it next time, together."],
  };
  T.MOOD_OF = { newcomer: 'happy', streak: 'cheer', review: 'happy', hello: 'happy', perfect: 'cheer', great: 'cheer', good: 'happy', fair: 'happy', tricky: 'kind' };

  /* Which group of lines fits a round. total 0 or an unfinished round gets the plain hello. noPerfect: a round with no fixed
     length (a 2-minute go) is cheered as "great", never "perfect". */
  T.resultKind = function (score, total, noPerfect) {
    if (!(total > 0) || !(score >= 0)) return 'hello';
    const f = score / total;
    if (f >= 1 && total >= 8 && !noPerfect) return 'perfect';
    if (f >= 0.85) return 'great';
    if (f >= 0.6) return 'good';
    if (f >= 0.5) return 'fair';
    return 'tricky';
  };
  /* Which group of lines fits the home screen. streak is days in a row, due is how many skills are ready for review. */
  T.homeKind = function (o) {
    o = o || {};
    if (o.brandNew) return 'newcomer';
    if (o.streak >= 3) return 'streak';
    if (o.due > 0) return 'review';
    return 'hello';
  };
  /* A line for a group: { mood, text }. pick(list) chooses one (random by default; the home screen passes a steady one so the
     line does not change every time she comes back to it). */
  T.say = function (kind, o, pick) {
    const list = T.LINES[kind] || T.LINES.hello;
    const choose = pick || ((a) => a[Math.floor(Math.random() * a.length)]);
    o = o || {};
    const what = o.due === 1 ? '1 skill is' : (o.due || 0) + ' skills are';
    const text = String(choose(list)).replace('{n}', String(o.streak || 0)).replace('{what}', what);
    return { mood: T.MOOD_OF[T.LINES[kind] ? kind : 'hello'], text };
  };

  /* ---------- the drawing: a friendly cub, head and shoulders, 200 x 200 ---------- */
  const O = '#f59f1c', CREAM = '#fff4e0', INK = '#2b2118', STRIPE = '#3a2a1a';
  const path = (d, stroke, w) => `<path d="${d}" stroke="${stroke}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  const ell = (x, y, rx, ry, f, extra) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}"${extra ? ' ' + extra : ''}/>`;
  const circ = (x, y, r, f, extra) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"${extra ? ' ' + extra : ''}/>`;
  const paw = (x, y) => circ(x, y, 11, O) + ell(x, y + 2, 6, 5, CREAM) + circ(x - 4, y - 3, 1.8, '#d6a56a') + circ(x, y - 5, 1.8, '#d6a56a') + circ(x + 4, y - 3, 1.8, '#d6a56a');
  const eyes = (mood) => (mood === 'cheer'
    ? path('M76 84Q84 74 92 84', INK, 4) + path('M108 84Q116 74 124 84', INK, 4)
    : [78, 122].map((x) => ell(x, 84, 9, 11, '#fff', `stroke="${STRIPE}" stroke-width="1.5"`) + circ(x, 86, 6.2, INK) + circ(x + 2, 83, 2.2, '#fff')).join(''));
  const mouth = (mood) => (mood === 'cheer'
    ? `<path d="M84 114Q100 142 116 114Z" fill="#7a1f2b" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>` + ell(100, 128, 9, 5.5, '#ff8787') + path('M100 106V113', INK, 2.6)
    : path('M100 106V113M88 114Q94 122 100 114Q106 122 112 114', INK, 2.8));
  const head = (mood) =>
    circ(54, 54, 17, O) + circ(54, 55, 9, '#ffc9c9') + circ(146, 54, 17, O) + circ(146, 55, 9, '#ffc9c9') +
    circ(100, 90, 54, O) +
    path('M100 40V58M82 43L86 58M118 43L114 58', STRIPE, 5) + path('M48 84L63 87M49 98L64 96M152 84L137 87M151 98L136 96', STRIPE, 4.6) +
    ell(100, 112, 30, 22, CREAM) + `<path d="M92 99H108L100 108Z" fill="#e64980" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>` +
    [[86, 112], [82, 118], [114, 112], [118, 118]].map((p) => circ(p[0], p[1], 1.3, '#c8a97a')).join('') +
    eyes(mood) + mouth(mood) + circ(66, 106, 6.5, '#ff8787', 'opacity=".28"') + circ(134, 106, 6.5, '#ff8787', 'opacity=".28"');
  const arms = (mood) => {
    if (mood === 'cheer') return path('M58 166Q28 150 30 104', O, 20) + path('M142 166Q172 150 170 104', O, 20) + paw(30, 98) + paw(170, 98); // both paws up
    if (mood === 'kind') return path('M58 168Q40 180 44 196', O, 20) + path('M142 168Q160 180 156 196', O, 20) + paw(44, 196) + paw(156, 196);   // both paws down
    return path('M58 168Q40 180 44 196', O, 20) + paw(44, 196) + path('M142 166Q172 156 168 118', O, 20) + paw(168, 110);                         // waving
  };
  const shirt = '<path d="M54 200V168Q54 146 100 144Q146 146 146 168V200Z" fill="#4dabf7"/><polygon points="100,164 104,172 112,173 106,179 108,187 100,183 92,187 94,179 88,173 96,172" fill="#ffd43b" stroke="#e08e00" stroke-width="1.4" stroke-linejoin="round"/>';

  /* The picture for a mood, as an SVG string (hidden from screen readers; it is decoration) */
  T.art = function (mood) {
    if (T.MOODS.indexOf(mood) === -1) mood = 'happy';
    return `<svg class="tigersvg" viewBox="0 0 200 200" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">${arms(mood)}${shirt}${head(mood)}</svg>`;
  };
})(typeof window !== 'undefined' ? window : globalThis);
