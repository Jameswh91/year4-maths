/* The on-screen number pad: tap-to-answer for tablets and phones, where a child would otherwise fight the device keyboard.
 *
 * The logic (which keys a question needs, and what a key press does to the answer box) is plain functions with no DOM, so
 * tests/keypad.test.js can check that every question's right answer can be typed using only the keys it offers. mount() is
 * the only part that touches the page. The answer box stays a normal text input, so a hardware keyboard, Enter to check and
 * the tests that type into it all still work; the pad just adds keys and keeps the on-screen keyboard from popping up. */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const K = (M.keypad = {});

  const MAX_LEN = 12;
  const DIGITS = [['7', '8', '9'], ['4', '5', '6'], ['1', '2', '3']];
  const KEY = {
    '.': { label: '.', aria: 'decimal point' },
    '/': { label: '/', aria: 'fraction line' },
    ':': { label: ':', aria: 'colon' },
    ',': { label: ',', aria: 'comma' },
    '-': { label: '−', aria: 'minus' },
    am: { label: 'am', aria: 'a m' },
    pm: { label: 'pm', aria: 'p m' },
  };
  const DIGIT_NAMES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

  /* Which keys a question needs, as rows: [{ k, label, aria }]. null = no pad for this question (words, e.g. a shape name),
     so the device keyboard is used. 'whole' is the times tables check: whole numbers only. Every key is on offer whether or
     not the answer uses it, so the keys never give the answer away (a decimal point is always there for a number question). */
  K.layout = function (q) {
    if (!q) return null;
    let extra = null, tail = [];
    switch (q.kind) {
      case 'whole': break;
      case 'number': extra = q.neg ? '-' : '.'; break;
      case 'money': extra = '.'; break;
      case 'fraction': extra = '/'; break;
      case 'coords': extra = ','; break;
      case 'time':
        extra = ':';
        if (/(\d|\b)(am|pm)\b/i.test(q.hint || '')) tail = ['am', 'pm']; // only when the question itself says to use them
        break;
      default: return null;
    }
    const digit = (d) => ({ k: d, label: d, aria: DIGIT_NAMES[Number(d)] });
    const rows = DIGITS.map((r) => r.map(digit));
    // bottom left: the extra key this question needs; or, in the timed times tables check (which has no Check button), Enter
    const spare = extra ? Object.assign({ k: extra }, KEY[extra]) : q.enter ? { k: 'enter', label: '✓', aria: 'enter', enter: true } : { k: '', label: '', aria: '', blank: true };
    rows.push([spare, digit('0'), { k: 'back', label: '⌫', aria: 'delete', back: true }]);
    if (tail.length) rows.push(tail.map((t) => Object.assign({ k: t }, KEY[t])));
    return rows;
  };
  K.keys = (q) => { const rows = K.layout(q); return rows ? rows.flat().filter((x) => !x.blank).map((x) => x.k) : null; };

  /* What pressing a key does: the new text and where the caret goes. start/end are the selection (equal = just a caret). */
  K.press = function (value, start, end, key) {
    value = String(value == null ? '' : value);
    if (key === 'enter') return { value, caret: end == null ? value.length : end }; // submitting is the page's job
    start = Math.max(0, Math.min(value.length, start == null ? value.length : start));
    end = Math.max(start, Math.min(value.length, end == null ? start : end));
    if (key === 'back') {
      if (end > start) return { value: value.slice(0, start) + value.slice(end), caret: start };
      if (start === 0) return { value, caret: 0 };
      const cut = /(am|pm)$/.test(value.slice(0, start)) ? 2 : 1; // am and pm go as one key
      return { value: value.slice(0, start - cut) + value.slice(start), caret: start - cut };
    }
    if (key === 'am' || key === 'pm') {
      // one of them, at the end: pressing the other changes it
      const base = value.replace(/(am|pm)$/, '');
      if (!base) return { value, caret: start };
      return { value: base + key, caret: (base + key).length };
    }
    if (/(am|pm)$/.test(value) && start === value.length && end === start) return { value, caret: start }; // nothing after am/pm
    const next = value.slice(0, start) + key + value.slice(end);
    if (next.length > MAX_LEN) return { value, caret: start };
    return { value: next, caret: start + key.length };
  };

  /* Should the pad show? prefs.keypad: 'on', 'off' or 'auto' (touch screens only). */
  K.wanted = function (setting) {
    if (setting === 'on') return true;
    if (setting === 'off') return false;
    try { return !!(root.matchMedia && root.matchMedia('(pointer: coarse)').matches); } catch (e) { return false; }
  };

  /* Put the pad under the answer box. Returns the pad element, or null if this question has none. */
  K.mount = function (input, q, setting) {
    if (!input || !root.document || !K.wanted(setting)) return null;
    const rows = K.layout(q);
    if (!rows) return null;
    const form = input.closest('form') || input.parentNode;
    const anchor = form.querySelector('.hint') || input.closest('.inrow') || input;
    const pad = root.document.createElement('div');
    pad.className = 'kpad';
    pad.setAttribute('role', 'group');
    pad.setAttribute('aria-label', 'Number pad');
    pad.innerHTML = rows.map((r) => `<div class="krow">${r.map((x) => x.blank ? '<span class="kkey blank" aria-hidden="true"></span>'
      : `<button type="button" class="kkey${x.back ? ' kback' : ''}${x.enter ? ' kenter' : ''}${x.k === 'am' || x.k === 'pm' ? ' kword' : ''}" data-k="${x.k}" aria-label="${x.aria}">${x.label}</button>`).join('')}</div>`).join('');
    anchor.parentNode.insertBefore(pad, anchor.nextSibling);

    input.setAttribute('inputmode', 'none');       // no on-screen keyboard; a hardware keyboard still types
    const h = form.querySelector('.hint');
    if (h) h.textContent = h.textContent.replace(/^Type\b/, 'Tap');

    // keep focus (and the caret) in the answer box instead of letting a tap on a key take it away. This is mousedown, not
    // pointerdown: in WebKit (iPad Safari) cancelling pointerdown also cancels the click that follows a tap, so no key would type.
    pad.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
    pad.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-k]');
      if (!b || input.disabled) return;
      if (b.dataset.k === 'enter') { if (form.requestSubmit) form.requestSubmit(); else form.dispatchEvent(new root.Event('submit', { bubbles: true, cancelable: true })); return; }
      const r = K.press(input.value, input.selectionStart, input.selectionEnd, b.dataset.k);
      input.value = r.value;
      try { input.focus({ preventScroll: true }); input.setSelectionRange(r.caret, r.caret); } catch (err) { /* not focusable yet */ }
      input.dispatchEvent(new root.Event('input', { bubbles: true }));
    });

    // dim while the answer box is locked (a word problem waiting for its operation), and tuck away once it has been answered
    let usable = !input.disabled;
    const sync = () => {
      if (!input.disabled) { usable = true; pad.classList.remove('off', 'gone'); } else pad.classList.add(usable ? 'gone' : 'off');
      pad.querySelectorAll('button').forEach((b) => { b.disabled = input.disabled; });
    };
    new root.MutationObserver(sync).observe(input, { attributes: true, attributeFilter: ['disabled'] });
    sync();
    return pad;
  };
})(typeof window !== 'undefined' ? window : globalThis);
