---
title: Ask an AI about this report
slug: ask-ai-about-report
status: proposed
signal_type: Internal observation
originator: James Whittle-Hall (@Jameswh91)
created: 2026-12-15
parent:
blocked_by:
rejection_reason:
reach: Weekly
impact: High
confidence: 80
po_confidence:
size:
override:
job: parent-progress
---

# Ask an AI about this report

## Problem or opportunity
The Parent view shows what happened and one thing to try together, but a parent may want to talk it through: what does a stuck skill mean, what could we do at home this week. The site cannot answer follow-up questions without a server or sending child data anywhere, which it deliberately never does.

## Who it affects
A parent or carer reading the weekly summary or the Progress journey.

## Desired outcome
A parent can copy a ready-made prompt, built from the This week summary, and paste it into an AI tool of their own choosing. The site itself makes no request and runs no AI.

## Success criteria
- The copied text never includes the child's name or any other identifier. It says "my child".
- The site makes no network request when it is used (`connect-src 'self'` stays as it is).
- The text keeps first-try answers apart from answers after help, and small samples are labelled "early indication".
- Further criteria on whether it helps a parent: not yet defined.

## Examples
Today's This week card has **Copy as text**, which copies exactly what is shown. This would be a second action beside it that adds a prompt around the same facts.

## Constraints and out of scope
- No server, no AI in the app, nothing sent by the site. The parent chooses where to paste it.
- No name or identifier in the text. Opting in to include a name is not wanted.
- Out of scope: any AI answers shown inside the site, and designing the prompt wording.

## Dependencies
Builds on the built This week card and Copy as text (README, "This week (Parent view)"). No blockers.

## Scoring
- Reach Weekly: a parent reads the weekly summary roughly once a week and may want a follow-up.
- Impact High: it helps a parent act on the report, which is pillar 3.
- Confidence 80: a reasonable belief, not measured.

## Open questions
- How the owner would know it helps a parent (what to measure with no analytics).
- Which facts from the report the prompt should include, and the wording of its guard rails.
