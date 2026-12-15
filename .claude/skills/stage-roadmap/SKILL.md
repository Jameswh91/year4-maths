---
name: stage-roadmap
description: Rebuild the stage roadmap from git and GitHub and publish it as an artifact. Every idea and plan sits in the stage it has reached (captured, sized, plan in review, ready to build, building, QE, merged, announced), with what moved this week. Run whenever a stage moves.
---

# stage-roadmap

Read `.claude/sdlc.yml` first. The Build Queue answers "what should we build next". This answers "where is everything now". Nothing is stored or edited by hand: stages are worked out from the sources each run, so the page is right as soon as you regenerate it.

## Run

1. `python3 .claude/skills/stage-roadmap/scripts/roadmap.py --out <scratchpad>/stage-roadmap.html`. It fetches `origin/ideas` and `origin/main`, reads each `ideas/<slug>/intent.md`, `docs/plans/*` and `docs/marketing/releases/*.md`, asks `gh api` for pull requests and for QE verdicts on the open ones, and writes one self-contained HTML page. If GitHub cannot be read it says so on the page and in the output, and stages after "Ready to build" are not shown. Do not report them as empty.
2. The script drops the originator, pull request authors and anything that looks like an email address, because the page is published. Do not add them back.
3. Publish with the artifact tools (read `guide` with `topic: pages` before the first publish of a session). If `stage_roadmap.artifact_url` in `.claude/sdlc.yml` is `""`, create a new artifact titled "Year 4 Maths: Stage Roadmap" and tell the owner to paste its URL into `sdlc.yml` through a PR. Otherwise republish to the same artifact (`get_artifact`, then `publish_version` with its `base_version`).
4. Report the counts the script printed, name what moved in the last 7 days, and list any gaps and any card showing "QE: changes needed".

## How a stage is worked out

| Stage | Evidence |
|---|---|
| Captured | `ideas/<slug>/intent.md`, `status: proposed`, no `size:` |
| Sized | the same with `size:` set |
| Plan in review | an open pull request whose branch is `docs/plans/<slug>` |
| Ready to build | `docs/plans/<slug>/spec.md` is on `main` and no pull request cites it |
| Building | an open pull request (not a `docs/plans/` branch) whose description or title cites `docs/plans/<slug>` |
| QE | that pull request has a review starting `QE verdict: Approved` or `QE verdict: Changes needed` (what `qe-review` posts). The latest wins |
| Merged | every pull request citing the plan is merged. `main` deploys, so it is live |
| Announced | an approved record in `docs/marketing/releases/` lists every one of those pull requests in `prs:` |
| Rejected | `status: rejected`; shown apart from the board |

- An open slice outranks merged slices: a plan with one slice merged and one open is still Building.
- A pull request that cites several plans builds the **first** one named. Cite the plan it builds first.
- A plan on `main` with no idea behind it still appears, titled from its `intent.md`.
- "Since" is the date of the event that put it in its stage (idea created, pull request opened, plan merged, QE verdict, merge, release record). "Moved in the last 7 days" is the items whose "since" falls in that window.
- Rating, sizing and open-question gaps stay on the Build Queue. This page shows only gaps about where an item sits (promoted with no plan, a pull request citing a plan that is not on `main`, a broken `parent` or `blocked_by`).

## Keeping it current

Run it after anything that moves a stage: a push to `ideas`, `idea-sizing`, opening a plan or feature pull request, a QE verdict, a merge, an approved release record. The skills that cause those moves end with this step. Merges are made by the owner, so the first run after a merge picks them up. If the page looks stale, regenerate it; do not edit it.

## Test

`python3 -I .claude/skills/stage-roadmap/scripts/test_roadmap.py` checks every stage, multi-slice plans, unmerged and unknown pull requests, release matching, GitHub being unreadable, escaping, link safety and that the originator and emails never reach the page.
