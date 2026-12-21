---
date: 2026-12-21
status: approved         # draft or approved. approved only after the owner confirms the exact text
voice_status: approved   # copied from docs/marketing/brand-voice.md at the time
prs: [62]
audience: parents
metrics:                 # filled in as the flow runs; the experiment reads these
  claims_total: 14
  claims_not_supported_first_pass: 3
  lint_errors_first_pass: 0
  owner_edits: 0
  owner_minutes: 0       # the owner's own estimate, from start to approval
  late_catches: 0        # wrong claims found after approval; update this later if one turns up
approved_by: "James Whittle-Hall (@Jameswh91)"          # <git user.name> (@<gh login>), set only when the owner confirms
approved_on: "2026-12-21"          # YYYY-MM-DD, set with approved_by
approved_channel: "email draft to self"     # for example "email draft to self", "post"
---

# Release: A "why" for column addition and subtraction

## Skipped

| PR | Why it is not announced |
|---|---|
| 63 | Fixes the printed report scrolling sideways on a 320px phone at Large and Larger text: visible, but a small layout fix. Held for the owner to decide. |
| 61 | Plan for this feature: `docs/plans/` only, the feature was not built until PR 62. |
| 60 | Approves the brand voice: docs only. |
| 59 | The release record for PR 58: docs only. |

## Release notes (internal)

<!-- copy:start name=release-notes -->
**PR 62: A "why" for column addition and subtraction** ([#62](https://github.com/Jameswh91/year4-maths/pull/62))
- What changed: a wrong first-try answer on Adding and Subtracting (column method) in a practice round is sorted into one of four slips from the question's digits and the typed answer: forgot to carry, took the smaller digit from the larger, exchanged but did not reduce, or a basic fact slip. The parent sees the most common slip, with a one-line way to help, on a skill's page. For a skill that is also stuck, it shows in What to do next, the Recommended next card and the Printable report's stuck list (the report's next-step box and the weekly summary show only the tip).
- Where: `js/support.js` (`slip`), `js/history.js` (four counts per skill per day, `slips`, `whyFor`), `js/app.js` (`recordSlip`, `SLIP_WORDS`), README section "A why for column addition and subtraction".
- What did not change: the child's screens, marking, levels, stars, coins and badges. The typed answer is never saved, only four small counts, which are in backups and cleaned on restore. No new file, so `sw.js` is unchanged.
- Tests added: `tests/slips.test.js` (checked against an independent digit-by-digit calculation) and 28 browser tests in `tests/browser/specs/slips.js`, including light and dark, 320px at three text sizes, offline, and backup and restore.
- Known limits: a slip is a guess from the digits, so the wording says "look like". WebKit was not run on the build machine; CI ran it on the merge and passed. Check-ups, papers, checkpoints, skill checks, guided practice and Fact and story do not record slips, by design (README says they never count), so a column skill practised only there shows no line.
<!-- copy:end -->

## Parent: what's new

<!-- copy:start name=parent max-words=150 -->
**What's new: Why a column sum went wrong**
When a child's wrong answers on Adding or Subtracting (column method) mostly come from one slip, the Parent view can now say which, with one way to help. For example: "Most wrong answers (4 of 6) look like exchanging but not taking 1 off the next column."
- It counts wrong first tries in practice rounds from now on, over the last 3 weeks. Earlier answers are not counted.
- A line appears only when one slip clearly leads. A mixed picture shows nothing.
- Find it on a skill's page in the Progress journey. A stuck skill can also show it in What to do next and on the Printable report.

It is a guess from the digits, and fewer than 10 first tries is marked early indication. The child's screens do not change.
<!-- copy:end -->

## One line

<!-- copy:start name=one-line max-chars=100 -->
Column adding and subtracting can now show which slip a child's wrong answers look like.
<!-- copy:end -->

## Claims

Every factual statement in the copy above, one per row. A claim with no source is cut.

| # | Claim, as written | Source (file:line, or PR and AC) | claims-check |
|---|---|---|---|
| 1 | When a child's wrong answers on Adding or Subtracting (column method) mostly come from one slip, the Parent view can now say which. | `js/history.js:46` (`SLIP_SKILLS`); `js/history.js:244-252`; `js/skills-number.js:276-277` (the two skill names) | OVERSTATED in draft 1 ("now tell a parent", unconditional); SUPPORTED after rewrite |
| 2 | The line comes with one way to help. | `js/app.js:1568-1577` (a `tip` for each slip); `js/app.js:1592` (`whyTip`) | SUPPORTED |
| 3 | Example: "Most wrong answers (4 of 6) look like exchanging but not taking 1 off the next column." | `js/app.js:1573` (`exchange.line`); `README.md:275`; `tests/browser/specs/slips.js:25` | SUPPORTED |
| 4 | It counts wrong first tries in practice rounds from now on, over the last 3 weeks. Earlier answers are not counted. | `js/app.js:1046` (the only call to `recordSlip`, in a practice round); `js/history.js:261`, `434` (21 days ending today); `tests/browser/specs/slips.js:204` (an old save has no counts), `slips.js:266`; `README.md:273` | OVERSTATED in pass 2 ("reads the last 3 weeks"); SUPPORTED after rewrite |
| 5 | A line appears only when one slip clearly leads. | `js/history.js:244-252` (3 or more, at least half, no tie) | SUPPORTED |
| 6 | A mixed picture shows nothing. | `js/history.js:246`, `252`; `README.md:275`; `tests/browser/specs/slips.js:234-241` | SUPPORTED |
| 7 | Find it on a skill's page in the Progress journey. | `js/app.js:1722-1723` (any column skill with a clear leader, no stuck needed) | SUPPORTED |
| 8 | A stuck skill can also show it in What to do next. | `js/app.js:1416-1419` (`nextStepBody`, only for `kind === 'stuck'`); `js/history.js:36-38` | OVERSTATED in draft 1 (shown for any skill); SUPPORTED after rewrite |
| 9 | A stuck skill can also show it on the Printable report. | `js/app.js:1854` (stuck list, line and tip); `tests/browser/specs/slips.js:305-309` | OVERSTATED in draft 1 (printed report, any skill); SUPPORTED after rewrite |
| 10 | The line is a guess from the digits. | `js/app.js:1567`; `README.md:276` | SUPPORTED |
| 11 | Fewer than 10 first tries is marked early indication. | `js/history.js:32` (`EARLY_SKILL = 10`); `js/app.js:1584`; `tests/browser/specs/slips.js:276-286` | SUPPORTED (counted over the same 3 weeks) |
| 12 | The child's screens do not change. | `README.md:276`; PR 62 description and file list | SUPPORTED |
| 13 | One-line: column adding and subtracting can now show which slip a child's wrong answers look like. | as rows 1 and 10 | OVERSTATED in draft 1 ("now say"); SUPPORTED after rewrite |
| 14 | Skipped table: PR 63 fixes the printed report scrolling sideways at 320px at Large and Larger text. | PR 63 description and files (`css/style.css`, `tests/browser/specs/report.js`) | SUPPORTED by the PR description (not run here) |

## Not verified

- Nothing tried on a real device, with a real screen reader or with a real child's data.
- WebKit was not run on the build machine. CI runs it.
- Release-note facts not in the Claims table (the four slip names, counts kept and in backups, `sw.js` unchanged, 28 browser tests, CI green on the merge) were read by `claims-check` and found SUPPORTED.
- The weekly summary and the Recommended next card are not named in the parent copy, so their wording was not checked here.
- The README sentence "It shows where the word-problem line does" (line 275) is looser than the code: for a stuck skill only. The copy follows the code. The README wants a one-line fix.
- At exactly half (3 of 6) the app still says "Most wrong answers". That is the app's wording, repeated by the example, which uses 4 of 6.
- The `fact` line does not say "look like"; the copy does not claim it does.

## Owner decisions

The owner confirmed the text below exactly as drafted (no edits) for the channel "email draft to self". Voice status: approved. PR 63 stays unannounced (the owner did not ask for it).

**Parent: what's new**

**What's new: Why a column sum went wrong**
When a child's wrong answers on Adding or Subtracting (column method) mostly come from one slip, the Parent view can now say which, with one way to help. For example: "Most wrong answers (4 of 6) look like exchanging but not taking 1 off the next column."
- It counts wrong first tries in practice rounds from now on, over the last 3 weeks. Earlier answers are not counted.
- A line appears only when one slip clearly leads. A mixed picture shows nothing.
- Find it on a skill's page in the Progress journey. A stuck skill can also show it in What to do next and on the Printable report.

It is a guess from the digits, and fewer than 10 first tries is marked early indication. The child's screens do not change.

**One line**

Column adding and subtracting can now show which slip a child's wrong answers look like.
