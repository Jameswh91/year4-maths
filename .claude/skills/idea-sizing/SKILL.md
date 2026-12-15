---
name: idea-sizing
description: Give an idea a story-point size (1 to 5) by comparing it with merged work in docs/plans/sizing-anchors.md. Modes size, calibrate (fill the anchor table from merged PRs) and check (confirm a size still fits a finished spec). Claude recommends; the owner decides.
---

# idea-sizing

Read `.claude/sdlc.yml` and `docs/plans/README.md` (story point scale, common rules) first.

## Modes

**size** (default). Choose an idea on `origin/ideas` with `status: proposed`, or take a slug. Then:
1. Read the intent and `docs/plans/sizing-anchors.md`. If the anchor table is empty, offer **calibrate** first.
2. Look for the touchpoints in `sizing.code_paths` (which files, tests, stored data and screens the idea would touch). Report what you found.
3. Compare with two or three anchors by relative scope. State the comparison in one line each.
4. **Recommend** a size with the reasoning and what would push it up or down. Size assuming the idea's `blocked_by` items exist, and say what changes if not.
5. The owner chooses. Only then write `size:` into the intent (the only field this skill edits) via a one-shot worktree on `ideas`, commit `Idea: <title> sized`, push, run `build-queue` and `stage-roadmap`.

**calibrate.** Read merged PRs (`gh api repos/{owner}/{repo}/pulls?state=closed&per_page=100`, merged only) and propose ten to fifteen anchor rows from Tiny to Very large: Work, PR links, Scope, Story points, Notes. Leave out dependency bumps, CI-only work and wording fixes. The owner edits the table; it changes only through a PR from `docs/sizing-anchors-<YYYY-MM-DD>`.

**check.** Run by `idea-promote` just before promotion. Compare the finished spec with the recorded size and the slice points. Say whether the size still fits; if not, recommend a new one and let the owner decide.

## Rules

- Size by relative scope against merged work, never calendar time.
- A size of 5 means "break it down": propose slices and stop.
- Claude recommends; never write a size the owner did not choose.
- The anchors file changes only through a PR.
