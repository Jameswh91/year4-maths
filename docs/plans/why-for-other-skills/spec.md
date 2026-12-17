---
title: A "why" for column addition and subtraction
slug: why-for-other-skills
intent: intent.md
prototype: approved 2026-12-17
author: James Whittle-Hall (@Jameswh91)
created: 2026-12-17
---

# A "why" for column addition and subtraction: spec

## Scope

**In:** for the two column-method skills, `as-add` (Adding, column method) and `as-sub` (Subtracting, column method), sort each wrong first-try answer in a practice round into a named slip by comparing what she typed with the numbers in the question; keep a count per slip per day in the progress log; and tell the parent the most common slip, with a one-line tip, in the places where the word-problem "why" already shows. The four counts are kept in backups. README and ROADMAP updated.

**Out:** any change to the child's screens, to levels, marking, rewards or the review schedule; a new Parent view panel; word problems (they keep their operation-or-calculation "why"); written multiplication and division; which times-table facts break a written method; a "why" for any other skill.

**Later (follow-up ideas):**
- why-for-written-multiplication: the same method for `md-written` (a times-table fact slip against a place-value or carrying slip), and which facts break a written method. It needs a record of facts missed inside a written method.
- why-slips-in-the-child-explanation: after a wrong answer, tailor the worked steps to the slip (for example highlight the carry). This touches the child's screens.
- why-slips-panel: a Parent view panel with the counts per slip for each column skill (the Enhanced direction explored in the prototype and not chosen).

## Design

**Job served:** find the child's weak spots. Today a stuck column skill says *which* skill is stuck but not *why*. The first "why" (word problems) proved the pattern. Column addition and subtraction are next because a column slip has a specific, parent-sized fix: practise carrying, practise exchanging, or practise the number facts.

**Approach (stored data, then logic, then screens).**

1. *Nothing new is asked of the child.* Each column question already carries `meta: { kind: 'add' | 'sub', a, b }`, and the typed answer is in hand at marking time. A wrong answer is classified from those once, and only a count is stored, never the typed answer.
2. *Four named slips.* A wrong first-try answer `t` (a whole number; commas and spaces are ignored) is checked against these rules in this order, and the first that fits wins. An answer that fits none gets no label; it is still wrong and counts as before.

| Order | Slip (key) | Skill | The rule, with `a` and `b` as in the question | Example (answer in brackets) |
|---|---|---|---|---|
| 1 | Forgot to carry (`xc`) | adding | Column by column from the ones, `t`'s digit is (digit of `a` + digit of `b`) modulo 10, with nothing carried | 3,487 + 2,546 typed as 5,923 (6,033) |
| 2 | Took the smaller from the larger (`xs`) | subtracting | Column by column, `t`'s digit is the difference between the digit of `a` and the digit of `b`, whichever is larger (the absolute difference) | 5,004 − 2,678 typed as 3,674 (2,326) |
| 3 | Exchanged but did not reduce (`xe`) | subtracting | Column by column from the ones, `t`'s digit is the digit of `a` (plus 10 when it is smaller than the digit of `b`) minus the digit of `b`, and the next column is never reduced by 1 | 5,004 − 2,678 typed as 3,436 (2,326) |
| 4 | A basic fact slip (`xf`) | both | `t` differs from the answer by 1, 2, 10, 20, 100, 200, 1,000 or 2,000 (one column out by 1 or 2) | 427 + 358 typed as 795 (785) |

3. *Counts per day per skill*, on the existing day record in the progress log: `xc`, `xf`, `xs`, `xe`, each a whole number written only when above zero (as `on`, `ow` and `cw` are today). They count wrong first tries in practice rounds only, so `xc + xf + xs + xe` can never exceed the day's wrong first tries `n − c`. The rest of the wrong answers have no label.
4. *When a skill gets a "why".* Over the last 21 days (the 21 days ending today, today and the 20 before it, which is the window the stuck list uses), let M be the skill's wrong first tries (`n − c`) and N the count of its most common slip. A line is shown only when N is at least 3, N is at least half of M, and no other slip has as many as N. So a mixed picture, a tie, or a pile of unlabelled wrong answers says nothing, rather than guessing. The line is tagged "early indication" when the skill has fewer than 10 first tries in the same window, like the word-problem line.
5. *One place decides.* Today `H.why` is the only function that gives a "why", and it works from the word-problem counts. A second function gives the slip "why" from the four counts, and the app asks for "the why for this skill" by skill id: the two word-problem skills use the operation-step counts, `as-add` and `as-sub` use the slip counts, and every other skill has none. The skill page, the stuck lists, "What to do next", the recommended-next card, the weekly "One thing to try" tip and the printed report all take it from there.

**Parent wording (UK English, kind, no em dashes; the product shows nothing else).**

| Slip | The line (N of M) | The tip |
|---|---|---|
| `xc` | Most wrong answers (N of M) look like a forgotten carry: the digits in each column were added, but the extra 1 was not carried across. | A way to help: ask her to write the small carried 1 above the next column before adding it. |
| `xs` | Most wrong answers (N of M) look like taking the smaller digit from the larger in a column, instead of exchanging. | A way to help: use 10 ones sticks and 1 ten stick (or coins) to show swapping one ten for ten ones when the top digit is too small. |
| `xe` | Most wrong answers (N of M) look like exchanging but not taking 1 off the next column. | A way to help: cross out the digit she borrowed from and write the new, smaller one above it. |
| `xf` | Most wrong answers (N of M) were out by a small amount in one column, which points to a basic number fact more than to the method. | A way to help: a few minutes of Quick facts (add and subtract to 20 and over a ten) before the next column round. |

The line is introduced exactly as the word-problem one is ("Why:" in bold, small text, then the early-indication tag) and the tip is the same hint paragraph.

**Decisions and why.**
- *Classify from the typed answer, not from a new screen.* The word-problem split needed a screen because the operation is a separate choice. A column slip leaves its signature in the digits, so nothing is added to the child's flow or time.
- *Four slips (owner's choice).* Two buckets are too vague to act on; six or more need more rules and tests than a first release should carry.
- *Counts only.* Keeps stored data tiny and keeps a child's wrong work off the device's record (`child-data.md`). Keeping workings is a separate roadmap idea.
- *At least 3, at least half, strictly the largest.* "The usual slip" must not be claimed from 2 of 9 wrong answers, and a tie is not a pattern.
- *The recent window, everywhere.* The slip counts use the last 21 days on the skill page too, so a habit she has fixed stops being reported. (The word-problem line on the skill page uses all time today; that is left as it is.)
- *Ambiguous answers.* When one wrong number fits two rules, the order above wins. Checked over 20,000 random questions per rule: about 6% of "did not reduce" answers also fit "smaller from larger" and are labelled that way. Both are exchange slips and their tips are close cousins.
- *Repeated early-indication tag.* In the stuck list and the next-step card the existing figures already carry the tag, and the line carries its own, as the word-problem line does today. This is accepted so the two "why" lines behave identically; tidying both is a separate change.
- *The printed report.* Its stuck list shows the line, and its suggested next step shows the tip only, exactly as it does for word problems today.

**Alternatives rejected.** Asking the child what she did (a new screen, slows her). Storing the typed answer to classify later (keeps a child's wrong work). Showing it to the child now (owner chose parent only). A Parent view table of counts per slip (a follow-up).

## Behaviour

- **First run and old saves.** A learner with no column practice sees nothing new. A save from before this change has no `xc/xf/xs/xe`; a missing count is zero, so no line shows and nothing needs migrating beyond that default.
- **Small samples.** Fewer than 3 labelled slips, or none at half of the wrong answers, or a tie, shows no line. Under 10 first tries in the window, the line carries "early indication".
- **Errors.** A blank, non-numeric, decimal or negative answer is not classified. An answer sent back to be written differently is not recorded as a first try, as today, so it writes no slip.
- **Part-way through a round.** Slips are recorded answer by answer, like levels, so a round she stops keeps them.
- **Help kept apart.** Only a wrong first try in a practice round writes a slip. The similar question after a mistake, hints, guided practice, check-ups, papers, checkpoints, skill checks and Fact and story never do.
- **Backup and restore.** The four counts sit on the day record, so backups carry them and restore cleans them: each a whole number from 0 to 10,000, and the four together never more than that day's `n − c` for the skill (otherwise each is cut in the order `xc`, `xf`, `xs`, `xe` to what is left of `n − c`). A damaged value loses the count, never the app.
- **Offline and rollout.** No file is added, so `sw.js` `PRECACHE` is unchanged and `VERSION` is bumped only if the build rule requires it. A learner with an older cached copy of the site ignores the new fields (they are extra keys on an object it already reads), and a learner on the new code with an old save sees zeros.
- **Themes, sizes, phone.** The line reuses the existing "why" markup, so light, dark, text sizes and 320px follow the existing styles.
- **Privacy.** Four small counts join the one stored object. Nothing is sent anywhere.
- **No line.** When no line shows, nothing is shown in its place.

## Prototype

Approved 2026-12-17: the **basic** direction. See `prototype/README.md`. Pages: `basic/BasicMain.html` (AC-16, AC-18, AC-19), `basic/BasicStuck.html` (AC-17, AC-18), `basic/BasicNext.html` (AC-18), `basic/BasicReport.html` (AC-18), `basic/BasicEmpty.html` (AC-13, AC-17), `basic/BasicWordings.html` (AC-16). The Enhanced direction (a counts-per-slip strip and a worked example) was not chosen; it is the follow-up why-slips-panel.

## Slices and acceptance criteria

### Slice 1: Sort a wrong column answer into a slip
A pure function in `js/support.js` that takes a question and the typed answer and returns `carry`, `smaller`, `exchange`, `fact` or nothing, by the rules above.
**Story points:** 1

- **AC-01** Given an adding question whose answer needs at least one carry, when the typed answer is the result of adding each column with nothing carried (for example 3,487 + 2,546 typed as 5,923, or `5923` or `5 923`), then it is classified as a forgotten carry.
- **AC-02** Given a subtracting question that needs at least one exchange, when the typed answer takes the smaller digit from the larger in every column (5,004 − 2,678 typed as 3,674), then it is classified as taking the smaller from the larger.
- **AC-03** Given a subtracting question that needs at least one exchange, when the typed answer adds 10 for each exchange but does not reduce the digit it was taken from (5,004 − 2,678 typed as 3,436), then it is classified as exchanged but did not reduce.
- **AC-04** Given an adding or subtracting question, when the typed answer is out by 1, 2, 10, 20, 100, 200, 1,000 or 2,000 and no rule above it fits (427 + 358 typed as 795), then it is classified as a basic fact slip.
- **AC-05** Given a wrong answer that fits more than one rule, when it is classified, then the first rule in the Design order wins (forgot to carry, then smaller from larger, then did not reduce, then fact slip).
- **AC-06** Given the right answer, a blank, non-numeric, decimal or negative answer, or a wrong number that fits no rule, when it is classified, then there is no slip and nothing throws.
- **AC-07** Given a question that is not column addition or subtraction (no `meta`, or `meta.kind` other than `add` or `sub`), when it is classified, then there is no slip, and an adding question is never given a subtraction slip nor the reverse.
- **AC-08** Given thousands of questions generated for `as-add` and `as-sub` at every level, when a typed answer is made by an independent digit-by-digit model of each slip, then the classifier names that slip (or the first rule in the order when two fit), and a random wrong answer never throws.

### Slice 2: Record the slip and keep it in backups
`recordSlip` beside `recordOp` in the practice flow, `H.slip` in `js/history.js`, the four fields in the day record, the story sums, and cleaning in `H.sanitize`.
**Story points:** 3

- **AC-09** Given a practice round on a column skill, when she submits a wrong first-try answer that the classifier names, then that day's record for the skill gains 1 on the matching count, and `n` and `c` change exactly as they did before this change.
- **AC-10** Given a right answer, the similar question after a mistake, hints or guided practice, a check-up, a paper, a checkpoint, a skill check, Fact and story, or a wrong answer the classifier does not name, when it is submitted, then no slip count changes.
- **AC-11** Given an answer sent back to be written differently, when she resubmits and is wrong in a named way, then exactly one slip is recorded for that question.
- **AC-12** Given a skill other than `as-add` and `as-sub` (including the word-problem skills), when a wrong first try is recorded, then the day record carries no slip fields.
- **AC-13** Given a save from before this change, when the site opens, then it loads with nothing lost, a skill's slip counts read as zero, and no slip line shows.
- **AC-14** Given a backup made with slip counts, when it is restored, then the counts are kept; and given a backup whose counts are negative, not numbers, above 10,000 or together more than that day's `n − c`, when it is restored, then they are cleaned to fit (in the order `xc`, `xf`, `xs`, `xe`), the rest of the file is read as normal and nothing crashes.
- **AC-15** Given a round with named slips, when it ends, then her levels, stars, coins, badges and review schedule are exactly what the same answers gave before this change.

### Slice 3: Tell the parent
The slip "why" function, the by-skill choice, the line and the tip in the six existing places, README and ROADMAP.
**Story points:** 2

- **AC-16** Given a column skill with, in the 21 days ending today, wrong first tries M, a most common slip N of M with N at least 3 and at least half of M, and no other slip as large, when the parent opens the skill's page, then the line for that slip from the Design table is shown, with N and M filled in, followed by its tip.
- **AC-17** Given a column skill with fewer than 3 of its most common slip, or that slip under half of M, or two slips with the same top count, or no wrong first tries, or a learner with no column practice, when the parent looks anywhere a "why" can show, then no line and no tip show, and the skill is displayed exactly as before.
- **AC-18** Given a column skill that has a line, when the parent opens the Progress journey's stuck list and "What to do next", the Parent view's recommended-next card, the weekly summary's "One thing to try", or the printed report, then each shows what the word-problem line or tip shows today: the line and its tip in the journey's stuck list, the printed report's stuck list (line only there, as today), the Parent view's recommended-next card and the journey's "What to do next"; and the tip alone in the weekly summary and under the printed report's suggested next step.
- **AC-19** Given a skill with fewer than 10 first tries in the last 21 days, when its line shows, then it carries the "early indication" tag; with 10 or more it does not.
- **AC-20** Given the line and tip, when they are shown in light and dark, at each text size and at 320px, then there is no accessibility violation under axe, nothing scrolls sideways, and the wording uses UK English with no em dashes.
- **AC-21** Given a word-problem skill, when it is stuck, then its operation-or-calculation line and tip are exactly as before, and a skill with no "why" (any other skill) shows none.
- **AC-22** Given the README, ROADMAP and test counts, when this feature is built, then the README describes the slips and where they show, the ROADMAP's "A why for other skills" entry moves to Done with the follow-ups listed as not built, and the test counts are correct.

## Technical discovery

**Existing:**
- Question shape: `asAdd` and `asSub` in `js/skills-number.js` (lines 183 to 206) return `Q(..., { meta: { kind: 'add' | 'sub', a, b }, sig })`. They are the only two column skills; `md-written` carries `meta: { kind: 'mul', a, d }`. The carry and exchange columns are already worked out by `S.carryCols` and `S.borrowCols` in `js/support.js:30-44`.
- Marking and recording: in the practice flow (`js/app.js:1030-1050`) a first-try answer calls `record(q.skill, ok)` and, for word problems, `recordOp(q.skill, opOk, calcOk)` (`js/app.js:1134`), which calls `HX.operation` (`js/history.js:82`). The typed answer is `val` at that point. A twin (similar question after help) goes to `recordSupport`, and a pair never records. Check-ups, papers, checkpoints, skill checks, the timed tables check and Quick facts have their own flows and do not call `record`.
- Day record: `n, c, sn, sc, l0, l, st, ls, gc, gh, gs, on, ow, cw` (`js/history.js:3-20`). `H.sanitize` (`js/history.js:136`) cleans each, including `on/ow/cw` clamped by `n`. `blankSum` and `add` (`js/history.js:205-206`) sum a skill's counts over a window; `H.why` (`js/history.js:211`) decides the word-problem line; `H.story` returns `why` and `whyRecent` per skill (`js/history.js:309`, `397`), and the per-skill story that the skill page reads also carries the 21-day sums `w21` (`js/history.js:397`), so the slip counts for the recent window are already at hand wherever the word-problem line is built.
- Showing it: `whyHTML` and `whyTip` (`js/app.js:1557-1569`), called from `nextStepBody` (`js/app.js:1409`, the recommended-next card and "What to do next"), the weekly summary tip (`js/app.js:1459`), the skill page (`js/app.js:1697`), the journey stuck list (`js/app.js:1756`) and the printed report (`js/app.js:1828`, `1832`). `earlyTag` is at `js/app.js:1402`; `EARLY_SKILL = 10` at `js/history.js:29`.
- Backups: `js/backup.js` runs `H.sanitize` over the history it reads.
- Tests: `tests/history.test.js` (the progress log, `why`, sanitize; six time zones), `tests/logic.test.js` (support helpers), `tests/generators.test.js` (generated questions), `tests/browser/specs/wordproblems.js` and `journey.js` (the existing "why" on screen), `specs/a11y.js` (axe tour).

**Hard constraints:** classic scripts, no module, no inline script or handler (CSP); counts only, in the one stored object, with a default and cleaning on restore; first tries kept apart from help; small samples tagged "early indication"; UK English, no em dashes; works from `file://` and offline.

**Affected areas:** `js/support.js` (the classifier), `js/history.js` (`H.slip`, `H.slips`, `blankSum`, `add`, `sanitize`, story output), `js/app.js` (`recordSlip`, the by-skill "why", the six call sites), `tests/logic.test.js` or a new `tests/slips.test.js` (added to `tests/run-all.sh`), `tests/history.test.js`, `tests/browser/specs/journey.js`, `README.md`, `ROADMAP.md`. No new file is loaded by the page.

## Cross-cutting checks

| Check | Outcome | Notes |
|---|---|---|
| Learning value | Pass | Serves "find the child's weak spots": a stuck column skill says why |
| Child data and privacy | Pass | Four small counts in the one stored object, never the typed answer; nothing is sent (AC-09, AC-14) |
| Data and migration | Action needed | Slice 2: defaults, old save loads, backup carries and cleans the counts, first tries only (AC-10, AC-13, AC-14) |
| Errors and edge states | Action needed | Slices 1 and 3: bad input, new learner, small samples, ties, a stopped round (AC-06, AC-11, AC-17) |
| Frontend | Pass | Existing markup and classes, no inline script, no new CSS expected |
| Accessibility | Action needed | Slice 3, AC-20 (axe in both themes, sizes and 320px) |
| Content correctness | Action needed | Slice 1: an independent digit-by-digit check of every slip (AC-08); Slice 3: wording in UK English (AC-20) |
| Offline and install | Pass | No file added or renamed, so `PRECACHE` is unchanged; `VERSION` follows the offline rule |
| Performance | Pass | Four more numbers summed in the existing pass over the log; nothing new on load |
| Rollout | Pass | Additive fields: an old cached copy ignores them, new code reads zero from an old save (Behaviour) |
| Testing | Action needed | Logic tests for AC-01 to AC-08, AC-14, AC-16, AC-17, AC-19; a browser spec for AC-09 to AC-12, AC-15, AC-18, AC-20, AC-21, in Chromium and WebKit |
| Documentation | Action needed | Slice 3, AC-22 |

## Risks and dependencies

- **A named slip is a guess.** A wrong answer can fit a pattern by chance, so the line says "look like" and never "she did". The majority rule keeps it from being shown on a thin pattern.
- **About 6% of "did not reduce" answers are labelled "smaller from larger" (Design, ambiguous answers).** Accepted; both are exchange slips.
- **Zeros in the top digit (for example 5,004 − 2,678).** Exchanging through a zero has its own errors, but those that do not fit a rule are simply unlabelled. A rule for them can follow if real use shows many.
- **The classifier knows only the digits.** It cannot tell a slip from a typo. That is why a single answer never produces a line.
- No dependencies. It does not depend on `lesson-teacher-review` or any other idea.

## Open questions

- None
