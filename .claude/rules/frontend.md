---
paths:
  - "js/**"
  - "css/**"
  - "index.html"
  - "docs/plans/**/prototype/**"
---

# Front end

- **Classic scripts, no modules, no build step.** Every file is an IIFE attached to `root.Maths`, so double-clicking `index.html` works. No `import`, no bundler, no framework, no npm runtime dependency (Playwright and axe-core are test-only).
- **Script order matters.** A new script is added to `index.html` in dependency order, to `PRECACHE` in `sw.js` (see `offline-pwa.md`), and to the `node --check` list in CI if it sits outside `js/`, `tests/` or `tests/browser/`.
- **The Content-Security-Policy blocks inline scripts and `on*` attributes.** `script-src 'self'`. Inline styles are allowed but avoid them; use `css/style.css` and its variables. `tests/vercel.test.js` fails if the page would be blocked by its own policy.
- **Both themes.** Colours come from the CSS variables, never literals. Check light and dark, and the high-contrast and large-text preferences.
- **Accessibility is a test, not a hope.** WCAG 2.x A and AA through axe-core on every main screen. Every control has a name a screen reader can read, and the name contains the words shown on it. Keyboard use works. Reduced motion is respected (celebrations, sound, animation).
- **Touch first.** Targets at least 44px, nothing scrolls sideways at 320px, the number pad (`js/keypad.js`) covers every typed answer.
- **UK English** in everything a child or parent reads: "colour", "practise" (verb), "maths", "Year 4". No em dashes in copy.
- **Read aloud.** Anything displayed must also read sensibly through `js/speech.js` (no raw symbols or tags).
- **Performance.** Assume an old tablet. No work on load that scales with history; large lists render lazily.
