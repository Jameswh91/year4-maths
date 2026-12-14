---
name: spec-review
description: Review a plan folder (docs/plans/<slug>/) against the code and the repo's rules before it is merged. Use on any PR that changes only docs/plans/<slug>/, and from idea-promote. Verifies claims in the spec against the code; reads path-scoped rules explicitly.
---

# spec-review

Read `.claude/sdlc.yml` and `docs/plans/README.md` first. Review the whole plan folder against the **code**, not against the spec's own claims. Write the report outside the repo, to the scratchpad or `/tmp`, as `spec_review_results_<slug>.md`.

## Load

The plan folder (`intent.md`, `spec.md`, `test-cases.md`, `prototype/`), `CLAUDE.md`, **every rule in `.claude/rules/`** (in a temporary worktree path-scoped rules do not auto-load, so read them explicitly, especially `plan-review.md`, `child-data.md`, `frontend.md`, `offline-pwa.md`, `content.md`, `tests.md`), the `year4-reviewer` agent definition, the README sections for the affected feature, and the code in the spec's affected areas.

## Checks A to I

| | Checks |
|---|---|
| A | **Child data**: anything leaving the device, a second storage key, new tracking, a third party, backup and restore not covering new data |
| B | **Claims match the code**: every named function, file, constant, storage field, screen and quoted number exists as stated; every affected place is listed |
| C | **Rules at design level**: frontend (CSP, classic scripts, themes), accessibility, offline and `PRECACHE`, performance on an old tablet, first-try vs after-help kept apart |
| D | **Data and migration**: new fields have defaults, an old save loads, damaged storage degrades, a learner mid-round is safe, a cached old service worker copy still works |
| E | **Rollout**: Vercel deploys `main` automatically; how an existing learner gets the change; `VERSION` bump; nothing that needs a second deploy step |
| F | **Acceptance criteria**: complete, Given/When/Then with concrete values, unique and gap-free ids, empty, error and small-sample ACs present, slices deliverable and 1 to 4 points |
| G | **Fidelity and form**: delivers the intent, deferred scope on the literal **Later** line, no hidden TBDs, proportional to the idea, UK English, no em dashes, the three-jobs link stated |
| H | **Prototype**: status valid, every field traces to the spec, every state has a page, naming rules, no JavaScript, links resolve |
| I | **Test cases**: every live AC covered, no case for unspecified behaviour, both browser engines considered, accessibility and 320px cases where there is a screen |

## Severity and verdict

- **Major**: could not be built as written, data leaves the device, loses a learner's data or shows a wrong answer, a renumbered merged AC, a change that breaks an old save.
- **Minor**, **Nitpick**.
- Verdict: **Not ready** (any Major), **Ready after fixes** (Minor only), **Ready**.

Each finding: file and heading or line, why it matters, the concrete fix.

## Behaviour

- Run from `idea-promote`, fix the findings in the spec and re-run until no Major remains.
- Run alone, report and **ask before editing**.
- Never invent a claim to check; if you cannot verify something, say "unverified" and why.
