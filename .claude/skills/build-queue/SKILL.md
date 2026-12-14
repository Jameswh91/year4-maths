---
name: build-queue
description: Rebuild the ranked Build Queue dashboard from the ideas branch and publish it as an artifact. Run after every push to ideas. Shows open ideas by value, blockers first, gaps flagged, plans in flight and rejected ideas.
---

# build-queue

Read `.claude/sdlc.yml` first.

## Run

1. `python3 .claude/skills/build-queue/scripts/build.py --out <scratchpad>/build-queue.html`. It fetches `origin/ideas` and `origin/main`, reads each `ideas/<slug>/intent.md`, asks `gh` for open `docs/plans/*` PRs (falls back to "unknown" if it cannot) and writes one self-contained HTML page. If the `ideas` branch does not exist it says so; offer to create it through the `idea` skill.
2. The script drops the originator and anything that looks like an email address, because the page is published. Do not add them back.
3. Publish with the artifact tools (read `guide` with `topic: pages` before the first publish of a session). If `build_queue.artifact_url` in `.claude/sdlc.yml` is `""`, create a new artifact titled "Year 4 Maths: Build Queue" and tell the owner to paste its URL into `sdlc.yml` through a PR. Otherwise republish to the same artifact (`get_artifact`, then `publish_version` with its `base_version`).
4. Report the counts the script printed (open, total, gaps) and list the gaps.

## How it ranks

- **Value** = reach × impact × confidence. Reach: Occasionally 1, Weekly 2, Daily 4, Constantly 8. Impact: Minimal 0.25, Low 0.5, Medium 1, High 2, Massive 3. Confidence is a percentage; `po_confidence` replaces `confidence` when set.
- **Order:** open ideas by value. Any `override` (data-loss, security, accessibility, wrong-answer) goes to the top. An idea that blocks others is placed by the highest value among those it blocks, and always before them. Loops are broken and flagged.
- **Gaps flagged:** missing or unknown ratings, not sized, size not 1 to 5 (or 5: break it down), open questions, rejected with no reason, a `parent` or `blocked_by` slug that matches nothing, a promoted idea whose plan is not on `main` and has no open PR.
- Promoted ideas show as "Plan in review" or "Plan merged".

The ranking is a prompt for the owner's judgement, not a decision. If the order looks wrong, change the ratings with the `idea` skill; do not edit the dashboard.

## Test

`python3 .claude/skills/build-queue/scripts/test_build.py` checks ranking, blockers, overrides, loops, gaps, escaping and that emails never reach the page.
