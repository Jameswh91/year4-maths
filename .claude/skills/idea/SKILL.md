---
name: idea
description: Capture a product idea as ideas/<slug>/intent.md on the ideas branch. Use when the owner has a new feature, bug, complaint, feedback or technical-debt item to record. Interviews one question at a time; does not design the solution or estimate effort.
---

# idea

Output: `ideas/<slug>/intent.md` pushed directly to the `ideas` branch, then a `build-queue` refresh.

Read `.claude/sdlc.yml` and the "Rules common to every skill" in `docs/plans/README.md` first.

## Flow

1. **Overlap check.** List existing ideas (`git fetch origin ideas`, `git ls-tree -r --name-only origin/ideas`), plans (`docs/plans/`), open `docs/plans/*` PRs and `ROADMAP.md`. If something similar exists, show it and ask whether to extend it, link it as `parent`, or continue.
2. **Interview**, one question at a time. Use `AskUserQuestion` for choices. Order: problem or opportunity, signal type and where it came from (a child, a parent, a teacher, own observation, test or CI finding), who it affects, desired outcome, success criteria, examples, constraints and out of scope, dependencies (and which are blockers), then the originator's own **Reach, Impact and Confidence**, offered without a recommended answer.
3. **Draft** the file from the template below. Show it. Make the changes asked for.
4. **Confirm**, then push from a one-shot worktree:
   ```
   WT=$(mktemp -d); git worktree add --detach "$WT" origin/ideas
   # write ideas/<slug>/intent.md in $WT, git add, commit "Idea: <title>"
   git -C "$WT" push origin HEAD:ideas
   git worktree remove --force "$WT"
   ```
   If `origin/ideas` does not exist, tell the owner and offer to create it as an orphan branch containing only a `README.md` (one line: "Ideas for Year 4 Maths. Never merged."). Create it only after they say yes.
5. Run `build-queue` and `stage-roadmap`. Confirm with a link to the file and the dashboard.

It does **not** design the solution, estimate effort, or decide how data is stored.

## Reach, Impact, Confidence

For a single-family product, reach is how often the situation occurs for the learner or parent.

- **Reach:** Occasionally (under 10 times in four weeks), Weekly (10 to 49), Daily (50 to 249), Constantly (250 or more). When there are no usage numbers, ask how often it happens in a normal week and map it.
- **Impact:** Massive, High, Medium, Low, Minimal (effect on one of the three product jobs when it happens).
- **Confidence:** 100 (seen it, have evidence), 80, 50, 20 (a hunch).

## intent.md

```markdown
---
title: <Human-readable name>
slug: <kebab-case, 3 to 5 words, starts with a letter, unique across ideas and plans>
status: proposed                # proposed | promoted | rejected (only the owner changes it)
signal_type: <Feature request | Bug or defect | Child feedback | Parent feedback | Teacher feedback | Technical debt | Accessibility | Internal observation>
originator: <git user.name> (@<gh login>)
created: <YYYY-MM-DD>
parent:                         # set only on a follow-up idea
blocked_by:                     # idea slugs or plain text, separated by ";"
rejection_reason:
reach: <Occasionally | Weekly | Daily | Constantly>
impact: <Massive | High | Medium | Low | Minimal>
confidence: <100 | 80 | 50 | 20>
po_confidence:                  # the owner's override of confidence
size:                           # story points 1 to 5, set by idea-sizing
override:                       # data-loss | security | accessibility | wrong-answer: jumps the queue
job:                            # which product job it serves: weak-spots | build-skills | parent-progress
---

# <Title>
## Problem or opportunity      (2 to 3 sentences)
## Who it affects
## Desired outcome
## Success criteria
## Examples
## Constraints and out of scope
## Dependencies
## Scoring                     (one line of reasoning per rating)
## Open questions
```

Frontmatter values are plain text with no trailing comments. Use "None" under Open questions when there are none.
