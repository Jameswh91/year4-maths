---
title: AI decisions table in the README
slug: ai-decisions-table
status: proposed
signal_type: Internal observation
originator: James Whittle-Hall (@Jameswh91)
created: 2026-12-15
parent:
blocked_by:
rejection_reason:
reach: Weekly
impact: Medium
confidence: 80
po_confidence:
size:
override:
job: parent-progress
---

# AI decisions table in the README

## Problem or opportunity
The README says what the AI did and didn't do while building the site, but nowhere says plainly where AI is and is not part of the product itself. A parent deciding whether to trust the site with a child's practice, and anyone reading how the product was made, has to infer it.

## Who it affects
A parent who wants to know how their child's data and marks are handled, and anyone reading the README to understand how AI was used.

## Desired outcome
A short table in the README listing each place AI is used (building the product: code, tests, documentation and the SDLC agents), each place it is deliberately not used (a child's data, marking answers, running inside the app), and the reason for each.

## Success criteria
- Every row is true and can be checked against the code, the privacy rules or `vercel.json`.
- The table agrees with the Privacy section and with "What the AI did, and what it didn't".
- Each deliberate "not used" row says why in a sentence.
- Further criteria, such as how a reader finds it: not yet defined.

## Examples
The README already has "What the AI did, and what it didn't" under "How this was built". The table would sit beside it or extend it.

## Constraints and out of scope
- Claims must match what is built. If an AI feature from another idea ships, its row is added in the same change.
- Out of scope: adding any AI to the app, and the wording of other README sections.

## Dependencies
None. Rows for `ai-assisted-lesson-pipeline` and `ask-ai-about-report` would be added if those ship.

## Scoring
- Reach Weekly: someone reads the README or Privacy section about this roughly once a week.
- Impact Medium: it adds trust and clarity, but the README already covers part of it.
- Confidence 80: a strong signal, not measured.

## Open questions
- Whether the table is for parents, for readers of the README, or both, which sets its tone and where it sits.
