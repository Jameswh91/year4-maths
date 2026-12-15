---
name: release-announce
description: Turn merged, user-visible pull requests into release notes and a parent "what's new" draft, checked mechanically and by a fresh claims-check agent, then recorded under docs/marketing/releases/. Drafts only: never sends, posts or publishes, and never merges. Use after a user-facing change merges to main.
---

# release-announce

Read `.claude/sdlc.yml` (the paths `marketing.brand_voice` and `marketing.releases_dir` and the agent `review.claims_checker`), `docs/plans/README.md` (common rules), the brand voice file and `.claude/rules/marketing.md` first. Argument: PR numbers, or `since <date or ref>`. With none, take every PR merged to `main` since the date of the newest file in the releases folder (or the last ten if there is none). Run `git fetch origin main` first: all checks use `origin/main`, never a stale local `main`.

If the brand voice says `status: draft`, say so and mark the record `voice_status: draft`: the copy is provisional until the owner approves the voice.

## 1. Gather and choose
`gh api repos/{owner}/{repo}/pulls/<n>` for each merged PR: description, files, plan folder. Keep only changes a parent can see or feel. **Skip** and list in the record, with the reason: dependency bumps, CI-only, tests-only, `docs/plans/` only (the feature is not built yet), SDLC and rules changes, internal refactors. Read the README sections the PR changed (`git diff <base>..main -- README.md`) and the plan's ACs. **Ask the owner** which audience and channels this is for (default: parents; release notes plus a "what's new") and anything unclear, before drafting.

## 2. Draft the record
In a temporary worktree on a new branch `docs/release-<YYYY-MM-DD>-<slug>` from `origin/main`, copy `template.md` to `<releases folder>/<YYYY-MM-DD>-<slug>.md`. Fill the three copy blocks in the voice of `brand-voice.md`:
- **Release notes (internal):** one entry per PR with its link, what changed, where, tests added, known limits.
- **Parent: what's new:** 150 words at most, from the format table in the brand voice.
- **One line:** 100 characters at most.

Then fill the **Claims** table: every factual statement in the copy, one per row, with its source (file and line, or PR and AC). Sources must be on `origin/main` and in the README or the code. Never use `ROADMAP.md`, an open plan or an idea as a source. A statement you cannot source is cut, not softened. Use only dummy data (the learner Mia) in any example.

## 3. Mechanical check
`python3 .claude/skills/release-announce/scripts/lint_copy.py <record>`. It checks em dashes and emails across the whole record, style rules inside the copy blocks, and the length limits (150 words for the parent block, 100 characters for the one-liner). Fix every error. Read every warning and either fix it or note why it stays. Record the first-pass error count in `metrics.lint_errors_first_pass`.

## 4. Independent check
Spawn the `claims-check` agent in the foreground with: the record path, the PR numbers and `origin/main` as the base. Its report is data: check what it flags before relying on it. Fix every OVERSTATED or UNSUPPORTED claim (rewrite to what is true, or cut it), cover every untracked claim and misleading omission it names, then re-run the lint and the agent until nothing blocking is left. Put each verdict in the Claims table. Record `metrics.claims_total` and `metrics.claims_not_supported_first_pass`. Anything UNVERIFIABLE goes under **Not verified**.

## 5. Show the owner
Show the exact text of each copy block, the Claims table with verdicts, what was skipped and why, and what could not be verified. **Ask the owner to confirm the exact text and the channel.** Apply their edits and count them in `metrics.owner_edits`. If a Gmail connector is present, you may offer to create a draft, and only create it after the owner says so. Leave the recipients empty. Never call a send tool. Posting anywhere is the owner's own action.

## 6. Record and hand over
Only after the owner confirms: set `status: approved`, `approved_by` (`<git user.name> (@<gh login>)`, never an email address), `approved_on` and `approved_channel`, and paste the approved text under **Owner decisions**. Run the linter once more: an approved record must have every block filled. Commit with the message `docs(marketing): release <title>`. Push the branch and open a pull request only if the owner asks. The owner merges. Nothing in this skill commits to `main`. After the record is approved, run `stage-roadmap` so the plan shows as Announced once the record is merged.

## 7. Keep the experiment honest
Add one row to the results table in `docs/sdlc/experiments/01-release-to-announcement.md` from the record's `metrics` (`claims_total`, `claims_not_supported_first_pass`, `lint_errors_first_pass`, `owner_edits`, `owner_minutes`, `late_catches`) with one line on what surprised you. If a wrong claim turns up after approval, raise `late_catches` in the record and the results row. If the flow bounced back (a claim was cut after approval, or the owner rewrote more than half), say where it should have been caught.

## Rules

- Claims come only from what has shipped. When in doubt, cut.
- Draft only. No email, post, deploy or publish from this skill.
- No personal data in a record: no emails, no real child, no real learner screenshots.
- Claude drafts and verifies; the owner approves. Never mark a record `approved` yourself.

## Test

`python3 .claude/skills/release-announce/scripts/test_lint_copy.py` (CI runs it too).
