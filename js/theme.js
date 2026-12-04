/* Appearance: dark mode, text size and an easy-read font.
 *
 * Loaded in <head>, before the page paints, so a dark device never flashes white. It reads the saved device settings
 * (db.prefs.theme / textSize / font) straight from localStorage, sets data-theme, data-size and data-font on <html>, and
 * the CSS does the rest. The app calls Y4Theme.apply(prefs) when the Parent view or the menu toggle changes a setting.
 *
 *   theme: 'auto' (follow the device, the default) | 'light' | 'dark'
 *   textSize: 'normal' | 'large' | 'larger'
 *   font: 'default' | 'readable' (Atkinson Hyperlegible, loaded only when switched on)
 */
(function (root) {
  'use strict';
  var KEY = 'y4maths.v2';
  var THEMES = ['auto', 'light', 'dark'], SIZES = ['normal', 'large', 'larger'], FONTS = ['default', 'readable'];
  var BAR = { light: '#4263eb', dark: '#0e1322' }; // browser toolbar colour (meta theme-color)
  var mq = root.matchMedia ? root.matchMedia('(prefers-color-scheme: dark)') : null;
  var cur = { theme: 'auto', size: 'normal', font: 'default' };

  var pick = function (v, ok, d) { return ok.indexOf(v) >= 0 ? v : d; };
  function resolved() { return cur.theme === 'dark' || (cur.theme === 'auto' && mq && mq.matches) ? 'dark' : 'light'; }

  function paint() {
    var el = document.documentElement, r = resolved();
    el.setAttribute('data-theme', r);
    el.setAttribute('data-size', cur.size);
    el.setAttribute('data-font', cur.font);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', BAR[r]);
    if (cur.font === 'readable' && !document.getElementById('fontReadable')) {
      var l = document.createElement('link');
      l.id = 'fontReadable'; l.rel = 'stylesheet'; l.href = 'css/font-readable.css';
      document.head.appendChild(l);
    }
  }

  function set(prefs) {
    prefs = prefs || {};
    cur = { theme: pick(prefs.theme, THEMES, 'auto'), size: pick(prefs.textSize, SIZES, 'normal'), font: pick(prefs.font, FONTS, 'default') };
    paint();
  }

  var saved = {};
  try { var db = JSON.parse(root.localStorage.getItem(KEY) || 'null'); saved = (db && db.prefs) || {}; } catch (e) { /* private mode or no save yet: use the defaults */ }
  set(saved);

  // the device switches between light and dark (sunset, or the person changes it): follow, if the setting is Automatic
  var onDevice = function () { if (cur.theme === 'auto') { paint(); document.dispatchEvent(new Event('y4theme')); } };
  if (mq) { if (mq.addEventListener) mq.addEventListener('change', onDevice); else if (mq.addListener) mq.addListener(onDevice); }

  root.Y4Theme = {
    apply: function (prefs) { set(prefs); document.dispatchEvent(new Event('y4theme')); },
    resolved: resolved,
    THEMES: THEMES, SIZES: SIZES, FONTS: FONTS,
  };
})(window);
