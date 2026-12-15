---
name: stage-roadmap
description: Rebuild the Now / Next / Later roadmap, with a stage board underneath, from git and GitHub and publish it as an artifact. Lanes and stages are worked out from where each idea and plan has got to, so they move as stages move. Run whenever a stage moves.
---

# stage-roadmap

Read `.claude/sdlc.yml` first. The Build Queue ranks ideas. This page answers "what is happening now, what is next, what is later", with a stage board underneath showing where everything has got to. Nothing is stored or edited by hand: lanes and stages are worked out from the sources each run, so the page is right as soon as you regenerate it.

## Run

1. `python3 .claude/skills/stage-roadmap/scripts/roadmap.py --out <scratchpad>/stage-roadmap.html`. It fetches `origin/ideas` and `origin/main`, reads each `ideas/<slug>/intent.md`, `docs/plans/*` and `docs/marketing/releases/*.md`, asks `gh api` for pull requests and for QE verdicts on the open ones, and writes one self-contained HTML page. If GitHub cannot be read it says so on the page and in the output, and every promoted idea and plan is listed as "Unknown". Only Captured and Sized are reliable then; do not report the rest as empty. It also warns when QE verdicts could not be read for a pull request, or when more than 500 pull requests exist and older ones were not read.
2. The script drops the originator, pull request authors and anything that looks like an email address, because the page is published. Do not add them back.
3. Publish with the artifact tools (read `guide` with `topic: pages` before the first publish of a session). If `stage_roadmap.artifact_url` in `.claude/sdlc.yml` is `""`, create a new artifact titled "Year 4 Maths: Roadmap" and tell the owner to paste its URL into `sdlc.yml` through a PR. Otherwise republish to the same artifact (`get_artifact`, then `publish_version` with its `base_version`).
4. Report the counts the script printed, name what moved in the last 7 days, and list any gaps, any warnings, and any card showing "QE verdict: Changes needed".

## Now, Next, Later

Worked out from the stage and the Build Queue ranking. There is no field to set.

| Lane | What is in it |
|---|---|
| Now | Ready to build, Building and QE (QE first, then Building, then Ready to build). Under it, "Just shipped": merged or announced in the last 7 days |
| Next | Plans in review, then the top ranked open ideas, until there are 5 (`NEXT_SIZE`). Unsized ideas count: an idea is ranked before it is sized |
| Later | The rest of the open ideas, in rank order |
| No lane | Rejected, merged or announced more than 7 days ago (they stay on the stage board), and anything "Unknown" because GitHub could not be read |

To change what is in Next, change the ideas' ratings with the `idea` skill and run the Build Queue; do not edit the page. Ranking is a prompt for the owner's judgement, as it is in `build-queue`.

## How a stage is worked out

| Stage | Evidence |
|---|---|
| Captured | `ideas/<slug>/intent.md`, `status: proposed`, no `size:` |
| Sized | the same with `size:` set |
| Plan in review | an open pull request whose branch is `docs/plans/<slug>` |
| Ready to build | `docs/plans/<slug>/spec.md` is on `main` and no pull request cites it |
| Building | an open pull request whose description or title cites `docs/plans/<slug>`. Branches starting `docs/` (plans, release records, sizing anchors) never count as builds |
| QE | that pull request has a review starting `QE verdict: Approved` or `QE verdict: Changes needed` (what `qe-review` posts). The latest review wins. With several open slices, the worst verdict shows and Approved needs every slice approved |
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

`python3 -I .claude/skills/stage-roadmap/scripts/test_roadmap.py` checks the lanes, every stage, multi-slice plans and mixed verdicts, docs branches and unmerged or unknown pull requests, release matching, the `gh` reads (with canned JSON: failure, pagination, latest verdict), the Unknown state, escaping, link safety, and that the originator, emails and the repository name never reach the page.
