---
name: test-cases
description: Write docs/plans/<slug>/test-cases.md from the spec and approved prototype only, never from the implementation. Run by idea-promote, or by hand to add or retire cases on a merged plan.
---

# test-cases

Read `.claude/sdlc.yml` and `docs/plans/README.md` first.

**Inputs: `spec.md` and the approved `prototype/` only. Do not read the implementation**, so a test cannot be shaped to pass whatever was built.

## Rules

- Every live AC has at least one case. A case covering no AC is either a spec gap or scope creep: raise it with the owner.
- If writing a case exposes an ambiguity in the spec, stop and resolve it as a spec change first.
- Types: **Positive, Negative, Boundary** (at, below, above), **State** (empty, first run, small sample, damaged storage), **Accessibility** (keyboard, screen reader name, 320px, reduced motion, light and dark), **Offline** (network off after first load), **Persistence** (reload, backup then restore).
- Each case says whether it is **Automated** (a Playwright or Node test) or **Manual** (real device, real child, teacher review). Manual-only things (a real iPad, a screen reader pass) are listed as such, not hidden.
- Test data is plainly made up (a learner called Mia, a fixed date of 2 Dec 2026 as the browser tests use) but looks like the product's own data.
- Written for someone who has not read the code: plain steps, concrete values, the exact message and where it appears.

## Format

```markdown
---
title: "<plan title>: test cases"
slug: <slug>
spec: spec.md
author: <git user.name> (@<gh login>)
created: <YYYY-MM-DD>
---

# <Plan title>: test cases

## Shared test data
<learner profiles and stored state used by several cases, in the form `open({ storage })` takes>

## Slice 1: <name>

### TC-01 <what is being proved, as a short sentence>
- **Covers:** AC-01, AC-02
- **Type:** Positive
- **Automation:** Automated (browser) | Automated (logic) | Manual
- **Preconditions:** <stored state, theme, viewport, online or offline>
- **Steps:**
  1. ...
- **Expected result:** <including the exact wording and where it appears>
- **Prototype:** <page name or "Not applicable">

### TC-03 Removed 2026-11-02: <original title>
- **Removed:** <reason>

## Coverage
| AC | Test cases |
|---|---|
| AC-01 | TC-01, TC-02 |
```

A later change to a merged plan's cases is its own PR on a fresh `docs/plans/<slug>` branch, titled `Test cases: <title>`. Retire in place; never renumber a merged case.

After writing, the cases go through `spec-review` check I, then the owner confirms them.
