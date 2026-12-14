---
title: A stopped round counts as a practice day
slug: stopped-round-counts
status: proposed
signal_type: Internal observation
originator: James Whittle-Hall (@Jameswh91)
created: 2026-12-14
parent: parent-clear-what-counts
blocked_by: parent-clear-what-counts
rejection_reason:
reach:
impact:
confidence:
po_confidence:
size:
override:
job: parent-progress
---

# A stopped round counts as a practice day

## Problem or opportunity
When a learner stops a practice round part-way, her answers are saved and her levels move, but no practice day is logged, the day streak is not extended and no session is recorded. Only a finished round reaches the code that logs the day (`reward()` in `js/app.js`).

## Who it affects
A learner who practises but stops early, and the parent reading the Practice days calendar and streak.

## Desired outcome
A decision on whether a stopped round should add a practice day, and the change if so.

## Success criteria
Not yet defined (follow-up from the parent-clear-what-counts plan).

## Examples
None recorded yet.

## Constraints and out of scope
Must not award stars, coins or badges for an unfinished round (guessing must not pay). Any change must keep the day streak honest, and the "What counts" panel row and its wording test must change with it.

## Dependencies
Follows the "What counts" panel, which documents the behaviour this idea is about.

## Scoring
Not yet scored. Reach, Impact and Confidence are the owner's to set.

## Open questions
- Whether turning up should count even if she stops after one question, or only after some number of answers.
