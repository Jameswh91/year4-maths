---
date: 2026-12-16
status: approved         # draft or approved. approved only after the owner confirms the exact text
voice_status: draft      # copied from docs/marketing/brand-voice.md at the time
prs: [58]
audience: parents
metrics:                 # filled in as the flow runs; the experiment reads these
  claims_total: 14
  claims_not_supported_first_pass: 3
  lint_errors_first_pass: 0
  owner_edits: 0
  owner_minutes: 0       # the owner's own estimate, from start to approval
  late_catches: 0        # wrong claims found after approval; update this later if one turns up
approved_by: "James Whittle-Hall (@Jameswh91)"          # <git user.name> (@<gh login>), set only when the owner confirms
approved_on: "2026-12-16"          # YYYY-MM-DD, set with approved_by
approved_channel: "email draft to self"     # for example "email draft to self", "post"
---

# Release: What counts panel (Parent view)

## Skipped

| PR | Why it is not announced |
|---|---|
| 57 | Adds the stage-roadmap skill: SDLC tooling, not visible to a parent. |
| 56 | Calibrates sizing anchors in `docs/plans/`: planning docs only. |
| 55 | Adds the release-announce flow: SDLC tooling. |
| 54 | Adds a solo-owner SDLC (rules, agents, skills): SDLC tooling. |
| 53 | Plan for "Be clear about what counts": `docs/plans/` only, the feature was not built until PR 58. |
| 52 | Bumps actions/setup-node: dependency bump. |
| 51 | Caches the Playwright browsers in CI: CI only. |
| 50 | Adds a 60-second product story to the README: README only, no change to the site. |
| 49 | Fixes raw bold tags in the practice paper "Show me why": visible, but not chosen for this announcement by the owner. |

## Release notes (internal)

<!-- copy:start name=release-notes -->
**PR 58: Parent view: What counts panel** ([#58](https://github.com/Jameswh91/year4-maths/pull/58))
- What changed: the last panel on the Parent view's Progress tab is now **What counts**, a visible list of nine plain rows saying what each kind of activity changes. The Levels explanation (How does this work? on the Skills tab) and the Coins explanation (How does this work? on the Progress tab) each end with a pointer to it.
- Where: `js/app.js` (`COUNTS_ROWS`, `countsPanel()`, `COUNTS_POINTER`), `css/style.css` (`.whatlist`), README section "What counts (Parent view)".
- What did not change: how anything is counted or scored. It is static text, saves nothing (so nothing is in a backup) and adds no file, so `sw.js` is unchanged.
- Tests added: 39 browser tests in `tests/browser/specs/counts.js`. They tie the stars, levels, practice-day, 2-minute go and stopped-round wording to the real app, and cover accessibility at every text size and 320px in both themes.
- Known limits: the statements about check-ups, Quick facts, times tables, checkpoints, skill checks, skill labels and the "early indication" thresholds were checked against the code but no test ties them to it. A real screen reader and a real iPad were not tested.
<!-- copy:end -->

## Parent: what's new

<!-- copy:start name=parent max-words=150 -->
**What's new: What counts, in one place**
The Parent view's Progress tab now ends with a **What counts** panel. It says in plain words what each kind of activity changes. For example:
- A finished practice round with at least half right earns stars and coins. Under half right earns none. A finished check-up (Find my gaps) always earns stars.
- In a practice round, a skill's level is checked after every first-try answer: up after 4 right in a row, down after 2 wrong in the last 3.
- A finished round counts as a practice day, even with under half right. A round stopped part-way does not (its answers still count towards levels), except the 2-minute go.

There are nine rows in all, and the Coins and Levels explanations (under How does this work?) point to it. It explains the rules; it does not change them.
<!-- copy:end -->

## One line

<!-- copy:start name=one-line max-chars=100 -->
The Parent view now explains in one place what counts towards stars, levels and practice days.
<!-- copy:end -->

## Claims

Every factual statement in the copy above, one per row. A claim with no source is cut.

| # | Claim, as written | Source (file:line, or PR and AC) | claims-check |
|---|---|---|---|
| 1 | The Parent view's Progress tab now ends with a What counts panel. | `js/app.js:1312` (`countsPanel()` last in `progressTab()`, which starts at 1298; `countsPanel()` is defined at 731); `README.md:69` | SUPPORTED |
| 2 | The panel says in plain words what each kind of activity changes. | `js/app.js:720-730` (`COUNTS_ROWS`); PR 58 description | SUPPORTED |
| 3 | A finished practice round with at least half right earns stars and coins. | `js/app.js:721`; `js/rewards.js:33-35`; `js/app.js:499-500` | OVERSTATED in draft 1, rewritten; SUPPORTED in pass 2 |
| 4 | Under half right earns none. | `js/app.js:721`, `js/app.js:499-500` | OVERSTATED in draft 1 ("guessing does not pay" cut); SUPPORTED in pass 2 |
| 5 | A finished check-up (Find my gaps) always earns stars. | `js/app.js:721`; `js/app.js:2283` (`stars: 2`); `README.md:162` | SUPPORTED in pass 2 |
| 6 | In a practice round, a skill's level is checked after every first-try answer. | `js/app.js:722`; `js/app.js:1045-1046` | OVERSTATED in draft 1, rewritten; SUPPORTED in pass 2 |
| 7 | Up after 4 right in a row, down after 2 wrong in the last 3. | `js/app.js:722`; `js/app.js:1148`, `1151`; `js/app.js:1355` | SUPPORTED |
| 8 | A finished round counts as a practice day, even with under half right. | `js/app.js:724`; `js/app.js:495` (before the under-half return at 499-500) | SUPPORTED |
| 9 | A round stopped part-way does not count as a practice day, except the 2-minute go. | `js/app.js:724` | SUPPORTED |
| 10 | A stopped round's answers still count towards levels. | `js/app.js:722` ("even in a round she stops") | SUPPORTED in pass 2; the pass-2 doubt about saving was checked: `record()` calls `save()` at `js/app.js:1159` |
| 11 | There are nine rows in all. | `js/app.js:720-730` (nine entries); `README.md:77` | SUPPORTED |
| 12 | The Coins and Levels explanations (under How does this work?) point to it. | `js/app.js:715`, `js/app.js:719` (`COUNTS_POINTER`), `js/app.js:1355` | SUPPORTED |
| 13 | It explains the rules; it does not change them. | PR 58 description ("Nothing about how anything is counted or scored changes"); `README.md:77` | SUPPORTED |
| 14 | The Parent view now explains in one place what counts towards stars, levels and practice days. | `js/app.js:719-733`; `README.md:75-77` | SUPPORTED |

## Not verified

- Nothing tried on a real device or with a real screen reader (PR 58 says TC-54 and TC-55 were not run).
- The nine rows were not read against every code path by this skill: only the rows quoted in the copy (stars, levels, practice days) were checked, and the tests in `counts.js` cover those.

## Owner decisions

The owner confirmed the text below exactly as drafted (no edits) for the channel "email draft to self". The brand voice was still `status: draft`, so the copy is provisional.

**Parent: what's new**

**What's new: What counts, in one place**
The Parent view's Progress tab now ends with a **What counts** panel. It says in plain words what each kind of activity changes. For example:
- A finished practice round with at least half right earns stars and coins. Under half right earns none. A finished check-up (Find my gaps) always earns stars.
- In a practice round, a skill's level is checked after every first-try answer: up after 4 right in a row, down after 2 wrong in the last 3.
- A finished round counts as a practice day, even with under half right. A round stopped part-way does not (its answers still count towards levels), except the 2-minute go.

There are nine rows in all, and the Coins and Levels explanations (under How does this work?) point to it. It explains the rules; it does not change them.

**One line**

The Parent view now explains in one place what counts towards stars, levels and practice days.
