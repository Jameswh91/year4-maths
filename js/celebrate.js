/* Celebrations: a short fall of confetti for the moments worth a cheer (a perfect round, a new badge, a level-up).
 *
 * kind() is pure logic so tests/celebrate.test.js can check what deserves a cheer in node. burst() is the only part that
 * touches the page. The confetti is decoration: it is hidden from screen readers, never takes a tap, and is not drawn at all
 * when the device asks for reduced motion or the parent has chosen Calm in Parent view > Settings > Appearance. */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const C = (M.celebrate = {});

  /* How big a cheer: 'big' for a perfect round or a new rank, 'medium' for a new badge, 'small' for a level-up, null for nothing.
     A perfect round needs 8 or more questions, the same as the Perfect round badge, so a one-question round is not a party. */
  C.PERFECT_MIN = 8;
  C.kind = function (e) {
    e = e || {};
    if (e.total >= C.PERFECT_MIN && e.score === e.total && !e.noPerfect) return 'big';
    if (e.rankUp) return 'big';
    if (e.fresh > 0) return 'medium';
    if (e.ups > 0) return 'small';
    return null;
  };

  /* How many pieces, and how long the longest one takes to fall (seconds) */
  C.SIZES = { big: { n: 90, secs: 3.4 }, medium: { n: 60, secs: 3 }, small: { n: 36, secs: 2.6 } };
  const COLOURS = ['#f59f00', '#4263eb', '#e64980', '#12b886', '#7950f2', '#fa5252', '#15aabf'];

  const calm = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let live = null; // the one overlay on screen, so a second cheer replaces the first rather than piling up

  C.clear = function () { if (live) { clearTimeout(live.timer); live.el.remove(); live = null; } };

  /* Drop the confetti. Returns the number of pieces drawn (0 when nothing was drawn). */
  C.burst = function (kind) {
    const size = C.SIZES[kind], doc = root.document;
    if (!size || !doc || !doc.body || calm()) return 0;
    C.clear();
    const el = doc.createElement('div');
    el.className = 'confetti';
    el.setAttribute('aria-hidden', 'true');
    const r = Math.random;
    let html = '';
    for (let i = 0; i < size.n; i++) {
      const t = (size.secs * (0.55 + r() * 0.45)).toFixed(2), d = (r() * size.secs * 0.3).toFixed(2);
      html += `<i style="--x:${(r() * 100).toFixed(1)}%;--dx:${Math.round((r() - 0.5) * 240)}px;--r:${Math.round((r() - 0.5) * 1080)}deg;--w:${6 + Math.round(r() * 6)}px;--h:${9 + Math.round(r() * 8)}px;--c:${COLOURS[Math.floor(r() * COLOURS.length)]};--t:${t}s;--d:${d}s"></i>`;
    }
    el.innerHTML = html;
    doc.body.appendChild(el);
    // the longest piece lands by secs * 1.3 seconds at the most; clear up shortly after
    live = { el, timer: setTimeout(C.clear, Math.ceil(size.secs * 1.3 * 1000) + 400) };
    return size.n;
  };
})(typeof window !== 'undefined' ? window : globalThis);
