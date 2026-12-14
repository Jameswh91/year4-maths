---
name: test-writer
description: Procedure for writing tests in this repo: choose the level, build state, follow the helpers, run both engines. Used by test-writer-agent, or directly after implementing a change or from a plan's test-cases.md.
---

# test-writer

Conventions are in `.claude/rules/tests.md`; read it first.

## Choose the level

| What is being proved | Level | Where |
|---|---|---|
| A pure function, generator, scheduler, scoring or wording rule | Logic test | `tests/<area>.test.js`, registered in `tests/run-all.sh` |
| Something only a real page shows (layout, focus, storage, offline, accessibility, a flow) | Browser spec | `tests/browser/specs/<area>.js`, registered in `tests/browser/run.js` |
| A new question type | Both: generator check plus keypad and speech entries, and the smoke tour |

Prefer the logic level when the behaviour is pure. Mirror the existing file for the area (read two neighbours before writing).

## Procedure

1. If there is a plan, read `spec.md` and `test-cases.md` only; name each test with its id (`TC-07: ...`) so coverage can be traced.
2. Read the helper and one similar spec. Reuse `H.*` and `open({ storage, touch, viewport, colorScheme, reducedMotion })`.
3. Build state by seeding storage, not by clicking through setup. A profile looks like `{ name: 'Mia', skills: {...}, stars, coins }` (see `specs/a11y.js`).
4. Assert on what a child or parent sees (text, roles, visibility), not on private internals. Wait for conditions, not fixed times; the clock is fake and fixed.
5. Prove the test can fail: break the behaviour once and watch the test go red, then restore it.
6. Run: the new test in Chromium and WebKit (`BROWSER=webkit node tests/browser/run.js -g <text>`), then `sh tests/run-all.sh`, then `node --check` on the new files.
7. Stage the new files. Do not commit.

## Never

Change application code to make a test pass (report the bug), weaken an existing assertion, add a fixed sleep, add a `KNOWN` axe exception without a written reason.
