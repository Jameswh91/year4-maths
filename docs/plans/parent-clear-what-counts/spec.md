---
title: Be clear about what counts
slug: parent-clear-what-counts
intent: intent.md
prototype: approved 2026-12-14
author: James Whittle-Hall (@Jameswh91)
created: 2026-12-14
---

# Be clear about what counts: spec

## Scope

**In:** one new panel, **What counts**, at the end of the Parent view's Progress tab, saying in plain words what each kind of activity changes: stars, coins and badges; levels; the star total on the home screen's topic cards; practice days; the review schedule; the activities that change none of these; skill labels; first tries versus help; and "early indication". A one-sentence pointer to it from the two existing folds that already explain part of this (Levels on the Skills tab, Coins on the Progress tab). README and ROADMAP updated.

**Out:** any change to how anything is counted or scored; any change to the child's screens, including the results screen; any new saved data; the Journey, report and weekly summary pages.

**Later (follow-up ideas):**
- stopped-round-counts: decide whether a round the learner stops part-way should add a practice day (today it does not, except the 2-minute go; this spec only documents that).
- what-counts-worked-example: a folded worked example of a stopped round under the panel (explored in the prototype, not chosen).

## Design

**Job served:** show the parent honest progress. Progress is only honest if the parent knows what the numbers count. Today the rules are spread across five separate "How does this work?" folds (Needs most practice, Levels, Review schedule, Coins and rank, and the child's My rank on Trophies), so a parent cannot see in one place that stars need a finished round with at least half right, while levels and the star total on the topic cards move on every answer.

**Approach.** The panel is plain, fixed text. It is **visible** (not folded away), because hiding it behind a fold is the current problem. It is the last panel on the Progress tab, after Coins, and has one row per thing that can change. Each row says what changes and exactly when, **by kind of activity**, because the activities differ: only ordinary practice rounds change levels and the review schedule, while Quick facts, times tables, papers, checkpoints, skill checks and Fact and story change neither. Rows, in order, with the exact wording the panel and its tests use (a mock may show nothing else):

| Row | Wording |
|---|---|
| Stars, coins and badges | Only when a round or check is finished with at least half right: 1 star for half right or better, 2 for 7 in 10 or better, 3 for 9 in 10 or better. Under half earns none, so guessing does not pay. A finished check-up (Find my gaps) always earns stars. |
| Levels | Practice rounds move a skill's level after every first-try answer, even in a round she stops: up after 4 right in a row, down after 2 wrong in her last 3. A check-up (Find my gaps) sets each skill's level from its result as soon as that skill is done, and you can set one yourself on the Skills tab. |
| Skill stars | Each topic card on the home screen shows a total of stars. Each skill adds 0 to 3: 0 if she has no recorded answers on it yet, 1 at Level 1, 2 at Level 2, and 2 at Level 3 until she has 6 or more recent answers with at least 8 in 10 right, then 3. The total follows her levels, so it moves during a round, not only when it ends. |
| Practice days | Finishing a round counts that day as a practice day, even a round with under half right. A round she stops part-way does not, except the 2-minute go, which counts when the clock runs out or she presses Finish (a 2-minute go with no answers adds none). |
| Review schedule | Practice rounds only: the Review schedule on the Skills tab changes when a round is finished, using first tries. |
| Other activities | Quick facts, times tables, the 2-minute go, practice papers, checkpoints, skill checks (Show you've got it) and Fact and story never change a skill's level or the review schedule. A paper, checkpoint or skill check she stops is not marked or saved. Lessons and guided practice earn no stars, coins or day. |
| Skill labels | The Progress journey labels each skill Strong, Secure, Getting there or Practise next. Practice decides once she has at least 5 recent answers on it; before that, her latest check-up does; with neither it says Not tried yet. On a topic page she sees New, Getting there or Got it (Got it is Secure or Strong). |
| First tries and help | Hints, worked steps, the similar question after a mistake and guided answers are kept apart. They never move a level or a label. An answer sent back to be written differently is not counted. |
| Early indication | In the weekly summary and the Progress journey, a figure is tagged "early indication" when it rests on few answers: fewer than 10 first tries on a skill, fewer than 20 overall, or fewer than 6 guided answers. |

The rows are shown as a plain list, a bold term then its text (the approved **basic** direction). A table with a folded worked example of a stopped round was explored and not chosen.

**Decisions.**
- *No new data.* It is static text, so nothing is saved, migrated or backed up.
- *Wording tied to the behaviour by a test.* A browser spec reads each statement from the panel and proves it by driving the real app (AC-10), so the panel cannot quietly go out of date. A Node test cannot do this: `js/app.js` is not loaded by any Node test and the level rule is inline in `record()`. The alternative of extracting constants from `record()` was rejected because it touches the scoring path.
- *Where.* Progress tab, because it is the tab the Parent view always opens on, and the stars, coins and days it explains live there.
- *Topic-card stars get their own row.* They are a second kind of "star" (a total of 0 to 3 per skill, `RW.skillStars`, drawn as `got/total` on each home-screen topic card) that follows the level and moves mid-round. Leaving them out would leave the original confusion in place.

**Alternatives rejected.** A line on the results screen (the owner chose a Parent-view-only fix). Rewriting each existing fold in place (that keeps the rules scattered, which is the problem). Documenting it only in the README (a parent does not read it). Describing only ordinary practice rounds (true, but silent on the 2-minute go, papers and check-ups, where the rules differ).

## Behaviour

- The panel shows for every learner, including a brand-new one with no progress, and for a learner with a damaged or missing save (it depends on no saved data).
- It is static text rendered by the existing Parent view code. It has no buttons, no settings and no saved state.
- The Levels fold (Skills tab) and the Coins fold (Progress tab) each end with: "What counts for stars, levels and days is in one place: see What counts on the Progress tab."
- It follows the Parent view's existing panel look in light and dark, at every text size, and at 320px. The list styling is a small new rule set in `css/style.css` (the prototype's `.whatlist`, see `prototype/basic/BasicProto.css`).
- The panel has the id `countsPanel`, like the other panels (the existing panel-order test in `tests/browser/specs/parent.js` lists ids). Each row is a list item, with its term in bold followed by its text, and the list keeps list semantics for screen readers (a list styled with no bullets still needs an explicit list role in Safari).
- Nothing about the panel is sent anywhere or added to the backup file.

## Prototype

Approved 2026-12-14: the **basic** direction, a plain list. The owner chose it over a table with a worked example, for simplicity and because it adds no extra wording to keep in step with the code. The nine rows were then corrected after spec review (by kind of activity, and the skill stars row added). See `prototype/README.md`. Pages: `basic/BasicMain.html` (AC-01 to AC-09, AC-12), `basic/BasicEmpty.html` (AC-01), `basic/BasicPointer.html` (AC-11).

## Slices and acceptance criteria

### Slice 1: What counts panel
One new panel on the Progress tab, two pointer sentences, a CSS rule set, tests and docs.
**Story points:** 2

Wording in AC-02 to AC-09 is exactly the wording of the matching row in the Design table.

- **AC-01** Given any learner (new, with progress, or with a damaged save), when the parent opens Parent view and stays on Progress, then a panel headed "What counts" is the last panel on the tab, after Coins, and shows the nine rows in the order of the Design table.
- **AC-02** Given the panel, when the parent reads the Stars, coins and badges row, then it states that stars need a finished round or check with at least half right: 1 star for half right or better, 2 for 7 in 10 or better, 3 for 9 in 10 or better, none under half, and that a finished check-up (Find my gaps) always earns stars.
- **AC-03** Given the panel, when the parent reads the Levels row, then it states that practice rounds move a level after every first-try answer even in a round she stops, up after 4 right in a row and down after 2 wrong in her last 3, that a check-up sets each skill's level from its result as soon as that skill is done, and that the parent can set a level on the Skills tab.
- **AC-04** Given the panel, when the parent reads the Skill stars row, then it states that each home-screen topic card shows a total of stars, that each skill adds 0 with no recorded answers, 1 at Level 1, 2 at Level 2, and at Level 3 either 2 or 3 (3 once she has 6 or more recent answers with at least 8 in 10 right), and that the total moves during a round.
- **AC-05** Given the panel, when the parent reads the Practice days row, then it states that finishing a round counts that day as a practice day, even under half right, that a round she stops part-way does not, and that the 2-minute go counts when the clock runs out or she presses Finish (but adds nothing with no answers).
- **AC-06** Given the panel, when the parent reads the Review schedule and Other activities rows, then they state that only practice rounds change the Review schedule on the Skills tab, when finished and using first tries; that Quick facts, times tables, the 2-minute go, practice papers, checkpoints, skill checks (Show you’ve got it) and Fact and story never change a skill's level or the review schedule; that a stopped paper, checkpoint or skill check is not marked or saved; and that lessons and guided practice earn no stars, coins or day.
- **AC-07** Given the panel, when the parent reads the Skill labels row, then it says the Progress journey labels each skill Strong, Secure, Getting there or Practise next, that practice decides from 5 recent answers and the latest check-up decides before that, and that with neither it says Not tried yet, and that a topic page shows New, Getting there or Got it (Got it is Secure or Strong).
- **AC-08** Given the panel, when the parent reads the First tries and help row, then it states that hints, worked steps, the similar question after a mistake and guided answers never move a level or label, and that an answer sent back to be written differently is not counted.
- **AC-09** Given the panel, when the parent reads the Early indication row, then it states that in the weekly summary and the Progress journey a figure is tagged "early indication" when it rests on fewer than 10 first tries on a skill, fewer than 20 overall, or fewer than 6 guided answers.
- **AC-10** Given browser specs that drive the real app, when they finish rounds scoring 4, 5, 7 and 9 of 10, answer 4 right in a row and then 2 wrong in 3 on one skill, stop a practice round part-way, press Finish in the 2-minute go (with and without answers), and stop a paper part-way, then: stars are 0, 1, 2 and 3 and finishing a round counts that day as a practice day; the level goes up after the 4th and down after the 2nd wrong in 3; the stopped practice round keeps its level changes and adds no day; the 2-minute go adds a day only with answers; the stopped paper changes nothing; and each of these matches the statement in the panel, so the spec fails if either the behaviour or the panel wording changes. Statements the panel makes beyond these behaviours are not driven by a test (see Risks).
- **AC-11** Given the Levels fold on the Skills tab and the Coins fold on the Progress tab, when each is opened, then each ends with the pointer sentence from Behaviour.
- **AC-12** Given the panel, when it is shown in light and dark, at each text size (Normal, Large and Larger, set in Parent view > Settings > Appearance), and at 320px width, then it has no accessibility violation under axe, nothing scrolls sideways, and the panel heading and each row's term are readable by a screen reader.
- **AC-13** Given a saved learner, when the parent opens Parent view and each of its tabs, then the learner's saved data in the browser is identical before and after.

## Technical discovery

**Existing:**
- Stars: `RW.starsFor(score, total)` in `js/rewards.js:35` (3 at 0.9, 2 at 0.7, 1 at `R.FLOOR` = 0.5, else 0). `reward()` at `js/app.js:493` returns no stars, coins or badges below half; a check-up passes `stars: 2` (`js/app.js:2264`) and only if finished.
- Days: `reward()` writes `store.days` when a round ends (`js/app.js:495`; `blank()` at `js/app.js:16` and restore in `js/backup.js:152` also write it). `reward()` is called only when a round ends: practice `results()` (`js/app.js:1153`), check-up (`2264`), skill check, checkpoint and paper (`2511`), the 2-minute go (`2924`), Quick facts (`3066`) and times tables (`3190`). Lessons and guided practice never call it. A finished Fact and story round goes through practice `results()`, so it earns stars, coins and a day, but its answers are excluded from the levels (`js/app.js:1027`) and from the review schedule's `attempts` (`js/app.js:1150`), so it changes neither. A 2-minute go with no answers returns to the tables page without calling it (`js/app.js:2919`).
- Stopping: practice `#quit` (`js/app.js:939`) goes home with answers saved and no reward; check-up (`2242`) keeps finished skills; paper, checkpoint and skill check (`2481`) are "not marked or saved"; lesson (`2649`); Quick facts (`3029`) and times tables (`3140`) go back with no reward (the timed times tables check says "This attempt will not be saved"). The 2-minute go is different: its close button is labelled "Finish" and calls `goFinish` (`js/app.js:2890`), which calls `reward()` for the answers so far, as does the clock reaching zero (`2867`).
- Levels: `record(id, ok)` (`js/app.js:1125`), called only from the practice flow (`js/app.js:1028`), moves a level on each first-try answer: up at a streak of 4 (below Level 3), down when 2 of the last 3 are wrong (above Level 1). A check-up sets a level through `D.apply` (`js/diagnostic.js:39`, called at `js/app.js:2191`) as soon as each skill is done, even if the check-up is later stopped. A parent can set one (`js/app.js:1246`).
- Topic-card stars: `RW.skillStars` (`js/rewards.js:37`): 0 with no recorded answers, else `min(2, level)`, or 3 at Level 3 with 6 or more recent answers and at least 0.8 right. It is summed per topic (`js/app.js:749`) and drawn as `got/total` on each home-screen topic card (`js/app.js:756`); it is also used by the Topic master badge (`js/rewards.js:59`). There is no per-skill star display.
- Sent back, not counted: `markOrNudge` returns null for a slip in how an answer is written, for example a 12-hour time with no am or pm, or a wrong unit such as `3000 km` for `3000 m`, and the caller returns before recording (`js/app.js:1012-1013`).
- Help kept apart: a twin question goes to `recordSupport` (`js/app.js:1021`); pair answers never change a level, a record or the review (`js/app.js:1027`).
- Review schedule: `Rv.evaluate` runs in `results()` (`js/app.js:1151`), finished practice rounds only, first tries only (twins and pairs excluded).
- Labels: `History.state` (`js/history.js:177`) uses `STATE_MIN = 5` (`js/history.js:39`): Strong is Level 3 with 8 in 10, Secure is Level 2 or 3 with 7 in 10, Getting there is half right or more, Practise next is below half; otherwise the check-up status. Shown as labels in the Progress journey (`stateChip`, `js/app.js:1593`); My path only counts secure skills (`pathStateOf`, `js/app.js:2303`); a topic page shows New, Getting there or Got it (`js/app.js:107`). Check-up answers also join a skill's recent answers (`D.apply`, `js/diagnostic.js:39`), so they count towards the 5 and 6 recent-answer rules. Early indication: `EARLY_SKILL = 10`, `EARLY_GUIDED = 6`, `EARLY_ALL = 20` (`js/history.js:29-31`), tagged by `earlyTag` (`js/app.js:1383`) in This week, Recommended next, Fact and story and the Progress journey.
- Parent view Progress tab is `progressTab()` (`js/app.js:1280`), ending with `coinsLine()` (`js/app.js:710`). Existing folds use `how()` (`js/app.js:163`): Coins and rank (`715`), Levels (`1336`), Needs most practice (`1301`), Review schedule (`1844`), My rank (`543`).
- Tests: Node tests load individual `js/` files into a VM and never `js/app.js`, so a Node test cannot read the panel text. Browser specs can, and `tests/browser/specs/a11y.js` already scans the Progress tab.

**Hard constraints:** classic scripts, no inline script or handlers (CSP); the panel uses the existing `panel`, `ptitle` and CSS variables; UK English; both themes; saved data unchanged.

**Affected areas:** `js/app.js` (new panel in `progressTab()`; pointer sentences in the Coins and Levels folds), `css/style.css` (the list rule set), `tests/browser/specs/` (one new spec, split into several tests because a test has a 60-second timeout, for AC-01 to AC-13, registered in `tests/browser/run.js`; and `tests/browser/specs/parent.js`, whose test of the Progress panel order ends at `coinsPanel` and must expect the new panel after it), `README.md` (Parent view tabs bullet, Tests counts), `ROADMAP.md` (move from "For the parent" to Done). No new file is loaded by the page, so `sw.js` `PRECACHE` and `VERSION` are unchanged.

## Cross-cutting checks

| Check | Outcome | Notes |
|---|---|---|
| Learning value | Pass | Serves "show the parent honest progress" |
| Child data and privacy | Pass | Static text; nothing saved or sent (AC-13) |
| Data and migration | Not applicable | No new saved fields |
| Errors and edge states | Pass | Shows for a new learner and a damaged save (AC-01) |
| Frontend | Pass | Existing panel markup and variables; no inline script; one small CSS rule set |
| Accessibility | Action needed | Slice 1, AC-12 |
| Content correctness | Action needed | Slice 1: wording matches behaviour (AC-02 to AC-10) |
| Offline and install | Not applicable | No file added, renamed or removed; network first |
| Performance | Not applicable | A few lines of static markup |
| Rollout | Pass | Static text; an existing learner sees it the next time the site opens online |
| Testing | Action needed | Slice 1: browser spec in both engines (AC-10) |
| Documentation | Action needed | Slice 1: README, ROADMAP, test counts |

## Risks and dependencies

- Wording drifts from behaviour later. Mitigated by AC-10.
- The practice-day and "other activities" rows document behaviour the owner may later want to change (Later: stopped-round-counts). If it changes, the rows change with it, and the AC-10 spec will say so.
- Residual risk (outside AC-10): the statements about check-ups, Quick facts, times tables, checkpoints, skill checks, Fact and story, the topic-card star formula and the label and early-indication thresholds are checked against the code at plan time. The code behind them has its own tests (for example `tests/logic.test.js` and `tests/history.test.js`), but no test ties the panel's wording to those functions, so a change there would not fail a test. A later change there must update the panel.
- No dependencies.

## Open questions

- None
