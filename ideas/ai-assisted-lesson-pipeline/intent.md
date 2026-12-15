---
title: AI-assisted lesson pipeline
slug: ai-assisted-lesson-pipeline
status: proposed
signal_type: Internal observation
originator: James Whittle-Hall (@Jameswh91)
created: 2026-12-15
parent: more-mini-lessons
blocked_by: lesson-teacher-review
rejection_reason:
reach: Weekly
impact: High
confidence: 80
po_confidence:
size:
override:
job: build-skills
---

# AI-assisted lesson pipeline

## Problem or opportunity
Lessons exist for 8 of 50 skills and none has been read by a teacher. Writing 42 more by hand is slow, and unreviewed teaching content is a risk to a child's learning and to a parent's trust. AI can draft quickly, but only if what it writes is checked before a child sees it.

## Who it affects
A child with a weak skill that has no lesson, and the parent who needs to trust the teaching. Also the owner, who has one teacher to hand and limited time.

## Desired outcome
A repeatable build-time process: AI drafts a lesson (idea, worked examples, "your turn"), an independent check verifies every number, a written rubric scores the draft, and the teacher reviews what passes. Nothing ships without the teacher's sign-off, and each lesson records how it was made and reviewed.

## Success criteria
- Every worked example and "your turn" answer is verified by code or a separate agent against an independent calculation before the teacher sees the lesson.
- No lesson ships until the teacher has reviewed it. Each lesson records who reviewed it, when, and what they changed.
- A written rubric (clear, correct method, age-appropriate, kind wording, UK English) scores every draft. Drafts below the threshold are rejected and redrafted.
- The share of drafts rejected by the checks and the share of teacher edits are reported, compared with the 8 hand-written pilot lessons.

## Examples
The 8 pilot lessons are the baseline to compare against.

## Constraints and out of scope
- Build time only: no AI runs in the app, no child data is used, no server.
- Numbers come from deterministic code, never from the AI's own arithmetic.
- A lesson stays flagged "not yet teacher reviewed" until signed off (`.claude/rules/content.md`).
- Out of scope: AI explaining or marking at runtime, designing the solution, the review of the 8 pilot lessons (that is `lesson-teacher-review`).

## Dependencies
- `lesson-teacher-review` blocks it: the teacher's view of the pilot format comes first.
- Follow-up to `more-mini-lessons`, which it would be the method for.

## Scoring
- Reach Weekly: 42 of 50 skills have no lesson, so a weak skill without one comes up most weeks.
- Impact High: teaching before practice is pillar 2, and it was the teacher's own question.
- Confidence 80: a strong signal from the roadmap and the teacher's feedback, not measured.

## Open questions
- The teacher's capacity and how they review (on screen, printed or a call).
- Which model drafts, and where the rubric and the checker live.
