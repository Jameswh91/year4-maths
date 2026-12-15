---
paths:
  - "tests/**"
  - "js/**"
  - "sw.js"
  - "index.html"
---

# Tests

Every change ships with tests. If a test fails because the feature is unfinished, finish the feature; change the test only for a genuine test bug.

## Skill scripts

Scripts under `.claude/skills/*/scripts/` have their own Python tests (`test_*.py`, standard library only). CI runs every one; run them with the loop in `CLAUDE.md` before pushing a change to a skill script.

## Two layers

- **Logic tests** (`tests/*.test.js`, plain Node, nothing to install). Each file is run by `tests/run-all.sh`, so **a new test file must be added there**. `logic.test.js` and `history.test.js` run in six time zones because date arithmetic only breaks in zones with clock changes.
- **Browser tests** (`tests/browser/specs/<name>.js`, Playwright). A new spec file must be added to the list in `tests/browser/run.js`. Each spec exports `(test) => { test('name', async ({ open, url, fileUrl, skip }) => ... ) }`.

## Browser test conventions

- Open pages with `open()` (never `browser.newPage()`): it gives a fresh context with empty storage, a fixed clock (2 Dec 2026), a seeded `Math.random` and collection of page errors. Any `pageerror`, `console.error` or failed request fails the test.
- Use the helpers in `tests/browser/helpers.js` (`H.load`, `H.nameIs`, `H.reload`, `H.text`, `H.axeViolations`) before writing a new way to do the same thing. Seed state through `open({ storage })` rather than clicking through setup.
- Run in both engines. Chromium is Chrome and Android; WebKit is what every iPad and iPhone browser uses. Use `skip('reason')` only when an engine genuinely cannot do the thing, and say why.
- Test names start with the area (`privacy: ...`, `a11y: ...`) so `-g area` selects them.
- Phone width is 320px, touch screens use `open({ touch: true })`. A new screen gets a smoke test (it opens, no page errors, no `undefined` or `NaN` text) and is added to the axe tour in `specs/a11y.js`.
- `KNOWN` in `specs/a11y.js` is empty on purpose. An exception needs a written reason and is re-read each term.
- A test that fails then passes on retry is flaky. Fix it; do not rely on `RETRIES`.

## Question generators

Generators are tested by generating thousands of questions per skill and level (`tests/generators.test.js`) and checking the stored answer against an independent calculation. A new skill or question type needs: an independent check of its answer, an entry in `tests/keypad.test.js` (every right answer must be typeable on the pad) and `tests/speech.test.js` (no symbol or tag left in the read-aloud text).

## Before pushing

```
sh tests/run-all.sh
node tests/browser/run.js                 # add BROWSER=webkit for the second engine; -g <text> for one area
for f in js/*.js sw.js tests/*.js tests/browser/*.js tests/browser/specs/*.js; do node --check "$f" || break; done
```

CI runs all of this on every pull request in both engines. Counts in the README ("160 browser tests", "50 skills") must be updated in the same change that alters them.
