# Plans

A plan of record for a feature lives here as `docs/plans/<slug>/`, added through a pull request titled `Plan: <title>`. Plans are historical once built: the code and README win. Working notes go in `.plans/` (gitignored), never here.

```
docs/plans/<slug>/
  spec.md          scope, design, behaviour, slices, acceptance criteria, cross-cutting checks
  test-cases.md    written from the spec, never from the code
  prototype/       approved static mock (only when the feature has a screen)
  intent.md        a copy of the idea as promoted
sizing-anchors.md  merged work used to size new ideas (story points)
```

## The lifecycle

```
idea ──▶ build-queue ──▶ idea-sizing ──▶ idea-promote ──▶ plan PR merged ──▶ build ──▶ qe-review ──▶ merge ──▶ release-announce
(ideas branch)  (ranked)    (points)      (spec, mock,       (owner)       (tests first) (fresh agent            (drafts, claims
                                           test cases,                                    validates)               checked, owner
                                           spec-review)                                                            approves)
```

| Stage | Skill | Output |
|---|---|---|
| Capture | `idea` | `ideas/<slug>/intent.md` on the `ideas` branch |
| Rank | `build-queue` | A dashboard artifact built from the `ideas` branch |
| Track | `stage-roadmap` | A roadmap artifact: every idea and plan in the stage it has reached, worked out from git and GitHub |
| Size | `idea-sizing` | `size:` (1 to 5 points) in the intent |
| Plan | `idea-promote` | PR adding `docs/plans/<slug>/` |
| Check the plan | `spec-review` | A findings report; the spec is fixed |
| Write test cases | `test-cases` | `test-cases.md` from the spec |
| Build | plan mode, `test-writer`, `year4-reviewer` | A normal feature PR citing the plan folder |
| Verify | `qe-review` | Evidence against each AC, validated by a fresh agent |
| Announce | `release-announce` | `docs/marketing/releases/<date>-<slug>.md`: copy, claims with sources, approval record |

## Rules common to every skill

- Read `.claude/sdlc.yml` first. If it is missing, stop.
- UK English, no em dashes. Ask one question at a time. Never invent detail. Say plainly what you could not verify.
- Never push to `main`. Skills push only their own branches (`ideas`, `docs/plans/<slug>`, `docs/sizing-anchors-<date>`, `docs/release-<date>-<slug>`).
- Use a temporary git worktree for any branch the skill writes, so the owner's checkout is untouched. Find an existing worktree by branch, not by path.
- Claude recommends; the owner decides (sizes, verdicts, promotion, test cases, approvals). Nothing is posted, merged, sent or deployed without the owner confirming the exact action.
- Authors are written `<git user.name> (@<gh login>)`, never an email address.

## Branches and commit messages

| Branch | Purpose | Merged? |
|---|---|---|
| `ideas` | `ideas/<slug>/intent.md`, optional `research/`. Orphan branch with only a README | Never |
| `docs/plans/<slug>` | One squashed commit adding the plan folder | Yes, by PR |
| `docs/sizing-anchors-<YYYY-MM-DD>` | Anchor table updates | Yes, by PR |
| `docs/release-<YYYY-MM-DD>-<slug>` | One release record from `release-announce`, pushed only when the owner asks | Yes, by PR |
| feature branches | Code | Yes, by PR |

Commit messages the skills use: `Idea: <title>`, `Promoted: <title>`, `Promotion withdrawn: <title>`, `docs(plans): <title>`, `Test cases: <title>`, `docs(marketing): release <title>`.

## Numbering that must not change

- Acceptance criteria are `AC-01`, `AC-02`... across the whole spec. Never restart or reuse. Before the plan merges, renumber freely. **After it merges, never renumber**: retire in place as `- **AC-<NN> Removed <YYYY-MM-DD>:** <reason>`.
- Slice numbers freeze at merge. New slices go on the end.
- Test cases are `TC-01`... each traced to ACs, retired the same way.

## Story points

| Points | Effort |
|---|---|
| 1 | A small, contained change: one screen or one skill, a day or less of directed work |
| 2 | One feature touching a few files and tests |
| 3 | A feature across several areas (data, screens, tests), or one that changes stored data |
| 4 | Large: new stored data plus several screens, or a new kind of question or lesson |
| 5 | Needs breaking down |

Size by relative scope against merged work in `sizing-anchors.md`, not calendar time (the work is built with Claude, so elapsed time misleads). A slice in a spec is 1 to 4 points; a 5 is split.
