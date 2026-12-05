/* Sounds: short, soft, made on the spot with WebAudio (no sound files, so nothing to download and it works offline).
 *
 * Off until a parent switches it on in Parent view > Settings > Appearance > Sounds. A right answer gets a bright two-note
 * chirp, a wrong one a low gentle "oh" (never a buzzer), and a new badge, level-up, rank or perfect round gets a cheer of its
 * own size. The tunes are plain data (S.TUNES) so tests/sound.test.js can check them in node; play() is the only part that
 * touches the device.
 *
 * Browsers only let a page make sound after a tap, and every sound here follows one (answering, the Sounds switch, the sample
 * button), so the audio context is made on the first sound and not before. */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const S = (M.sound = {});

  /* A note: f = pitch (Hz), t = when it starts (seconds), d = how long it rings, g = loudness (0 to 1), w = wave shape */
  const n = (f, t, d, g, w) => ({ f, t, d, g: g == null ? 0.2 : g, w: w || 'sine' });
  const C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5, E6 = 1318.5, G6 = 1568;
  S.TUNES = {
    right: [n(G5, 0, 0.16, 0.2, 'triangle'), n(C6, 0.09, 0.26, 0.2, 'triangle')],          // bright, quick, going up
    wrong: [n(293.66, 0, 0.18, 0.14), n(246.94, 0.14, 0.3, 0.12)],                         // low, soft, only a step down: "oh", not "no"
    small: [n(C5, 0, 0.14), n(E5, 0.1, 0.14), n(G5, 0.2, 0.3)],                           // a level-up: three steps up
    medium: [n(C5, 0, 0.14), n(E5, 0.1, 0.14), n(G5, 0.2, 0.14), n(C6, 0.3, 0.4, 0.22), n(E6, 0.42, 0.4, 0.14)], // a new badge
    big: [n(C5, 0, 0.16, 0.2, 'triangle'), n(E5, 0.12, 0.16, 0.2, 'triangle'), n(G5, 0.24, 0.16, 0.2, 'triangle'), n(C6, 0.36, 0.3, 0.22, 'triangle'),
      n(G5, 0.62, 0.9, 0.12), n(C6, 0.62, 0.9, 0.14), n(E6, 0.62, 0.9, 0.12), n(G6, 0.7, 0.8, 0.08)], // a perfect round or a new rank
  };
  S.NAMES = Object.keys(S.TUNES);
  S.MASTER = 0.6; // overall loudness, so the loudest note is well below the top of the speaker

  /* A celebration size from celebrate.js becomes the tune of the same name; anything else is silent */
  S.forKind = (kind) => (kind === 'big' || kind === 'medium' || kind === 'small' ? kind : null);
  /* How long a tune takes from the first note to the last fading out (seconds) */
  S.length = (name) => (S.TUNES[name] || []).reduce((m, x) => Math.max(m, x.t + x.d), 0);

  const Ctor = () => root.AudioContext || root.webkitAudioContext || null;
  S.supported = () => !!Ctor();

  let ctx = null;
  function context() {
    if (ctx) return ctx;
    const A = Ctor();
    if (!A) return null;
    try { ctx = new A(); } catch (e) { ctx = null; }
    return ctx;
  }

  /* Play a tune. Returns the number of notes scheduled (0 when there is nothing to play or the device cannot). */
  S.play = function (name) {
    const tune = S.TUNES[name];
    const c = tune && !(root.document && root.document.hidden) ? context() : null;
    if (!c) return 0;
    try {
      if (c.state === 'suspended' && c.resume) c.resume();
      const t0 = c.currentTime + 0.02;
      for (const x of tune) {
        const o = c.createOscillator(), g = c.createGain(), at = t0 + x.t, peak = x.g * S.MASTER;
        o.type = x.w; o.frequency.value = x.f;
        g.gain.setValueAtTime(0.0001, at);
        g.gain.linearRampToValueAtTime(peak, at + 0.015);          // a soft start, so there is no click
        g.gain.exponentialRampToValueAtTime(0.0001, at + x.d);     // and a smooth fade
        o.connect(g); g.connect(c.destination);
        o.start(at); o.stop(at + x.d + 0.05);
      }
      return tune.length;
    } catch (e) { return 0; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
