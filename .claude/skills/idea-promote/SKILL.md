---
name: idea-promote
description: Promote an idea to a plan of record. Orchestrates technical discovery, scope and design, a static HTML mock, slices with acceptance criteria, cross-cutting checks, spec-review, test cases and sizing check, then opens a docs/plans/<slug> PR. Running it IS the promotion decision; merging the PR is acceptance of the plan.
---

# idea-promote

Read `.claude/sdlc.yml` and `docs/plans/README.md` first. Output: **one PR to `main` adding `docs/plans/<slug>/`**. Ask one question at a time with `AskUserQuestion`.

## Steps

| Step | What happens |
|---|---|
| 1 | Confirm the owner is running it (`gh api user --jq .login` is in `team[].github`). Choose an idea (open ones on `origin/ideas`, ranked as the build queue ranks them). **Blocker check:** its `parent` and every `blocked_by` slug; if one is not yet built or planned, say so and ask whether to continue |
| 2 | Create or resume a worktree on branch `docs/plans/<slug>` (find it by branch, not path; use `git worktree list`), e.g. `/tmp/year4-maths-plan-<slug>`. Copy `intent.md` into the plan folder |
| 3 | **Technical discovery.** Read `CLAUDE.md`, the README section for the area, the code in `sizing.code_paths` that the idea touches, the stored-data shape in `js/app.js`, and `sw.js`. Present facts to confirm: what exists, hard constraints, affected places. **Do not design yet.** |
| 4a | **Scope** (in, out, and **Later**: deferred scope that becomes follow-up ideas), **design approach** (stored data first, then screens, then content), **behaviour** (states, errors, empty and first-run, small samples, offline, backup and restore, themes). Write a draft `spec.md` as the mock's brief |
| 4b | **Static mock** through the `ui-prototyper` agent, run in the **foreground**. Two directions (`basic`, `enhanced`); the owner picks one, tweaks it, approves it. Skipped with a recorded reason if there is no screen or `prototypes: false`; can be waived (dated, with the reason) |
| 4c | **Slices** (independently deliverable, each 1 to 4 points; a 5 is split) and **acceptance criteria** in Given/When/Then, citing prototype pages |
| 5 | **Cross-cutting checks** table using the headings of `.claude/rules/plan-review.md`, each with a real outcome: Pass, Action needed, or Not applicable with a reason |
| 6a | Complete the spec, run `spec-review`, fix findings, then show the owner and get confirmation |
| 6b | Run `test-cases`, then `spec-review` again, then confirm the cases with the owner |
| 7 | Re-run `spec-review` if anything changed; run `idea-sizing` in **check** mode; set the copied intent to `status: promoted` with `promoted:` and `plan:`; squash to one commit `docs(plans): <title>`; push; mark the idea promoted on `ideas` (commit `Promoted: <title>`) and write any follow-up ideas with `parent:` set; run `build-queue`; open the PR titled `Plan: <title>`, then run `stage-roadmap` so it shows "Plan in review" |

## Hard rules

- No open questions may remain: the spec's **Open questions** says "None".
- Never change the intent without the owner agreeing.
- Keep the spec proportional: a small idea gets a short spec with "Not applicable" where a section does not apply.
- The PR is not opened until `intent.md`, `spec.md`, `test-cases.md` and, when required, the approved prototype are all committed.
- Never force-push. If a push fails, keep the worktree and report.
- Do not merge. The owner merges; that is the acceptance.
- This is a solo repo: there is no separate Tech Lead or QE Lead to request. Instead run `spec-review` in a fresh agent context as the independent check, and put a one-line "Review checklist for the owner" in the PR body: spec read, test cases read, mock approved.

## spec.md template

```markdown
---
title: <Human-readable name>
slug: <slug>
intent: intent.md
prototype: <approved YYYY-MM-DD | not applicable | waived YYYY-MM-DD>
author: <git user.name> (@<gh login>)
created: <YYYY-MM-DD>
---

# <Title>: spec

## Scope
**In:** ...
**Out:** ...
**Later (follow-up ideas):** <new-slug: the deferred scope, one per line, or "None">

## Design          (approach, key decisions with reasons, alternatives rejected)
## Behaviour       (states, errors, empty and first run, stored data changes, themes, offline)
## Prototype       (path, chosen direction and why, each page and the ACs it illustrates; or "Not applicable: <reason>")

## Slices and acceptance criteria
### Slice 1: <name>
<one or two sentences>
**Story points:** <1 to 4>
- **AC-01** Given <context>, when <action>, then <outcome>.

## Technical discovery
**Existing:** ...   **Hard constraints:** ...   **Affected areas:** ...

## Cross-cutting checks
| Check | Outcome | Notes |

## Risks and dependencies
## Open questions
- None
```

Which product job it serves (weak spots, build skills, parent progress) is stated in the first lines of **Design**.
