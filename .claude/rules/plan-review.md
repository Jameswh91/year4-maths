---
paths:
  - "docs/plans/**"
---

# Plan review: what each cross-cutting check means here

`product spec-review` and `idea-promote` apply these headings to every spec. Each gets a real outcome in the spec's table: **Pass**, **Action needed** (with the slice that handles it) or **Not applicable** (with a reason). A spec is checked against these rules exactly as the code that builds it will be.

| Check | What it means in this repo | Detail in |
|---|---|---|
| Learning value | Which of the three jobs it serves: find weak spots, build skills, show the parent honest progress. If none, say why it is worth building | `ROADMAP.md` |
| Child data and privacy | Nothing about a learner leaves the device; no new tracking; no new third party | `child-data.md` |
| Data and migration | New saved fields have defaults; an old save still loads; backup and restore include it; first-try vs after-help kept apart | `child-data.md` |
| Errors and edge states | Empty, first run, damaged storage, private mode, offline, very small samples, a learner part-way through a round | `child-data.md`, `frontend.md` |
| Frontend | Classic scripts, CSP, both themes, UK English, no framework | `frontend.md` |
| Accessibility | Names, keyboard, contrast, reduced motion, 320px, touch targets, read aloud | `frontend.md` |
| Content correctness | Curriculum scope, independent answer check, explanation, typeable answers | `content.md` |
| Offline and install | `PRECACHE` and `VERSION`, works with the network off | `offline-pwa.md` |
| Performance | Old tablet; nothing that scales with history on load | `frontend.md` |
| Rollout | Vercel deploys `main` automatically: how does a learner mid-use, with an old cached copy and an old save, get the change safely? | `offline-pwa.md` |
| Testing | Which logic and browser tests prove each AC; both engines | `tests.md` |
| Documentation | README sections and counts, ROADMAP moved to Done, feature notes | `CLAUDE.md` |

Plans-only PRs (only `docs/plans/<slug>/` changed) are reviewed as a spec, not as code.
