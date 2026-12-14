---
title: Smoke test of the live site after each deploy
slug: live-site-smoke-test
status: proposed
signal_type: Technical debt
originator: James Whittle-Hall (@Jameswh91)
created: 2026-12-14
parent:
blocked_by: 
rejection_reason:
reach:
impact:
confidence:
po_confidence:
size:
override:
job: 
---

# Smoke test of the live site after each deploy

## Problem or opportunity
CI tests the code, but nothing checks the deployed site. The whole vercel.app site sits behind Vercel login, so an automated check needs a protection-bypass secret in GitHub.

## Who it affects
The owner, who learns of a broken deploy from a child.

## Desired outcome
A check after each deploy that the live site opens, loads its scripts under the real headers, and registers the service worker.

## Success criteria
Not yet defined (seeded from ROADMAP.md).

## Examples
None recorded yet.

## Constraints and out of scope
The secret must never be committed or logged. Must not send any learner data.

## Dependencies
None.

## Scoring
Not yet scored. Reach, Impact and Confidence are the owner's to set.

## Open questions
- Whether to use a Vercel protection-bypass secret or another way past the login.
- Reach, Impact and Confidence, success criteria and examples are not yet set (seeded from ROADMAP.md). Complete them with the idea skill.
