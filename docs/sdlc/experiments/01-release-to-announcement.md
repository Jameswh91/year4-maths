# Experiment 01: release to announcement

## Hypothesis

A small team with no marketing function can announce releases accurately and quickly if the copy is drafted from merged work, every claim is traced to a source, and a fresh agent tries to disprove each claim before a human approves.

What would make it false: the owner rewrites most drafts anyway, claims-check misses claims a human then catches, or the checking costs more time than writing the copy by hand.

## Change

| Part | File | Role it plays in a real team |
|---|---|---|
| Voice and limits | `docs/marketing/brand-voice.md` | Brand guidelines, owned by product |
| Rule | `.claude/rules/marketing.md` | The review checklist for external copy |
| Author | `.claude/skills/release-announce/` | A marketing or product-marketing writer |
| Mechanical check | `scripts/lint_copy.py` | A copy editor's style pass |
| Independent check | `.claude/agents/claims-check.md` | A reviewer who knows the product and wants to find overstatement |
| Approval | the owner confirms exact text and channel | Product or comms sign-off |
| Record | `docs/marketing/releases/<date>-<slug>.md` | The audit trail |

```
PR merged to main
  -> release-announce: choose user-visible PRs, skip the rest (listed with reasons)
  -> draft release notes, parent "what's new", one line, and a Claims table with sources
  -> lint_copy.py: fix every error
  -> claims-check (fresh agent): SUPPORTED / OVERSTATED / UNSUPPORTED / UNVERIFIABLE per claim
  -> fix, re-run until nothing blocking
  -> owner confirms exact text and channel   [human gate]
  -> record committed through a PR; sending or posting is the owner's own action
```

Autonomy level: 1 (the owner starts it, every stage stops at a gate; levels are defined in [the README](../README.md)). Nothing is sent by a skill.

## Metrics

Recorded in each release record's front matter and copied to the results table.

| Metric | Meaning | Good looks like |
|---|---|---|
| `claims_total` | Factual statements in the copy | Context only |
| `claims_not_supported_first_pass` | Claims claims-check marked OVERSTATED or UNSUPPORTED on the first draft | Falls over time as the author learns the rules |
| `lint_errors_first_pass` | Mechanical errors in the first draft | Near zero |
| `owner_edits` | Changes the owner made to the checked draft | Few, and small |
| Owner minutes | Time the owner spent from start to approval | Less than writing by hand |
| Late catches | A wrong claim found after approval, by anyone | Zero |

The most useful number is **late catches**: a claim that got through every gate shows which gate to tighten.

## Results

| Date | PRs | claims | not supported (1st pass) | lint errors (1st pass) | owner edits | owner minutes | Late catches | Notes |
|---|---|---|---|---|---|---|---|---|
| 2026-12-16 | 58 | 14 | 3 | 0 | 0 | not given | 0 | claims-check caught a check-up exception (always earns stars) and an "every answer" overstatement that I had written from the row text; its second pass wrongly doubted saving on stop, which the code disproved. |
| 2026-12-21 | 62 | 14 | 3 | 0 | 0 | not given | 0 | claims-check caught that the line shows on the skill page for any column skill but in What to do next and the report only for a stuck skill, and (pass 2) that earlier answers are not counted. It also showed my own PR note that other flows "share the path" was wrong: they never record slips. The final one-bullet fix was not re-checked by a third run. |
| | | | | | | | | |

## Known limits

- One person plays every role, so the handoffs between a product owner, a marketer and a reviewer are not tested, only the checks.
- claims-check is an agent. It can miss things. It reduces the chance of an overstated claim; it does not remove the owner's responsibility.
- The brand voice is a draft until the owner approves it.
- No analytics (a child-data rule), so "did the announcement land" is a manual check.

## Transfer notes (for a team of five)

- **Ownership.** The brand voice and the claims rules need a named owner. Here it is the product owner; in a team it is probably product marketing, with product approving claims.
- **Approval.** A real company needs a named approver and an audit log. The record is that log; keep it in the repository so changes to copy go through review like code.
- **Permissions.** The skill drafts only. Connecting it to email or a social account is a separate decision with a separate credential and a stricter gate, and should start as "create a draft".
- **Source of truth.** The pattern relies on the README and plans being accurate. In a team this is a documentation discipline, and claims-check will expose drift between docs and product.
- **Legal and regulated claims** (privacy, accessibility, safety, children) need a qualified human. The agent only drafts and checks consistency.
- **Cost.** Each run is one drafting pass and one checking pass. Measure owner minutes, not just agent time.
- **Next layers.** `demo-assets` (screenshots from the real site with dummy data), a content calendar and a launch kit all reuse the same record, rule and claims gate.
