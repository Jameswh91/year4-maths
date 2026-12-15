# Sizing anchors

Merged work used to size new ideas by comparison. Filled by `idea-sizing` in calibrate mode, and changed only through a pull request.

Aim for ten to fifteen rows from Tiny to Very large. Leave out dependency bumps, CI-only changes and wording-only fixes.

| Work | Pull requests | Scope | Story points | Notes |
|---|---|---|---|---|
| Fix Parent view contrast | [#31](https://github.com/Jameswh91/year4-maths/pull/31) | 2 files, +65 lines | 1 | A fix with a scan test. No new data or screen. |
| Declutter the sidebar | [#6](https://github.com/Jameswh91/year4-maths/pull/6) | 3 files, +64/-19 | 1 | One screen, markup and styling only. |
| Anonymous visit counting | [#14](https://github.com/Jameswh91/year4-maths/pull/14) | 5 files, +130 | 1 | A small script, a header and a privacy test. No learner data. |
| Rooms in the shop | [#42](https://github.com/Jameswh91/year4-maths/pull/42) | 9 files, +212 | 2 | Reuses the shop's existing items and slots. Pets ([#41](https://github.com/Jameswh91/year4-maths/pull/41)) and seasonal items ([#40](https://github.com/Jameswh91/year4-maths/pull/40)) are the same size. |
| Read aloud on practice and check-up questions | [#25](https://github.com/Jameswh91/year4-maths/pull/25) | 12 files, +353 | 2 | A new capability on two screens. Would be 3 if it saved a new kind of learner data. |
| Saving goals in the shop | [#39](https://github.com/Jameswh91/year4-maths/pull/39) | 9 files, +255 | 3 | One new saved field shown on several screens and kept in backups, so it touches data, screens and restore. |
| Weekly parent summary | [#29](https://github.com/Jameswh91/year4-maths/pull/29) | 12 files, +414 | 3 | New week calculation, a card, copy and print. No new saved data, but three areas plus tests. |
| Mark answers kindly and stop random answers earning rewards | [#28](https://github.com/Jameswh91/year4-maths/pull/28) | 13 files, +365/-63 | 3 | Changes how existing answers are judged and rewarded across logic, screens and tests. |
| Guided step after "your turn" | [#16](https://github.com/Jameswh91/year4-maths/pull/16) | 8 files, +418 | 3 | A hint ladder with results recorded apart from first tries, plus its screen flow. |
| Word problems: choose the operation | [#12](https://github.com/Jameswh91/year4-maths/pull/12) | 13 files, +639/-39 | 4 | A new kind of question with a bar model and two separate results (operation and calculation). Touches generators, marking, the progress log and the Parent view. |
| Mini-lessons | [#15](https://github.com/Jameswh91/year4-maths/pull/15) | 14 files, +868 | 4 | A new kind of content with its own screens, 8 pilot lessons, and a rule that it never counts as practice. |
| My path: topic checkpoints | [#46](https://github.com/Jameswh91/year4-maths/pull/46) | 17 files, +643/-37 | 4 | New saved data, a new page, a home card, topic cards, two badges, the Parent view and backups. |
| Make practice feel chosen: preview, skill checks, fact-and-story | [#48](https://github.com/Jameswh91/year4-maths/pull/48) | 24 files, +1200 | 5 | Three features in one PR. Today it would be split into three ideas. |
| Quick facts: harder levels, missing numbers and practice papers | [#45](https://github.com/Jameswh91/year4-maths/pull/45) | 19 files, +1116/-93 | 5 | Two features in one PR. Would be split. |

Scope shows files changed and lines added or removed, for context only: they include tests and docs and do not set the size. Points follow the scale in `docs/plans/README.md`. The 5-point rows are pull requests that bundled several features; they show what to break down, not what to build. Left out: dependency bumps, CI-only changes, wording fixes, plans and SDLC changes, and the first build (greenfield, so nothing to compare). Calibrated 2026-12-15 from the 54 merged pull requests at that date, from their titles, the README and the roadmap; the diffs were not read, so check any size that feels off.
