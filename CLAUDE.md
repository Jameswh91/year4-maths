# Year 4 Maths

A static practice site for the England Year 4 maths curriculum: vanilla JavaScript, no build step, no accounts, no server. Hosted on Vercel (every push to `main` deploys). The product has three jobs: find a child's weak spots, build those skills, show the parent honest progress (see `ROADMAP.md`). Every feature must serve one.

## Layout

- `index.html`, `css/`, `js/` (classic scripts on `root.Maths`, no modules), `sw.js` (offline), `vercel.json` (headers and CSP).
- `tests/*.test.js` logic tests; `tests/browser/` Playwright specs. `README.md` documents every feature; `ROADMAP.md` holds the product direction.
- `docs/plans/<slug>/` plans of record; `docs/sdlc/` SDLC experiments; `docs/marketing/` brand voice and release records; `.claude/` rules, agents and skills.

## Commands

```
sh tests/run-all.sh                       # logic tests (plain Node)
npm ci && npx playwright install chromium webkit    # once
node tests/browser/run.js                 # browser tests; BROWSER=webkit for Safari's engine; -g <text> for one area
npm test                                  # both
for t in .claude/skills/*/scripts/test_*.py; do python3 "$t" || exit 1; done   # SDLC skill scripts (CI runs these too)
python3 -m http.server 8000               # serve the site
```

CI (`.github/workflows/ci.yml`) runs the same on every pull request in Chromium and WebKit. Run them before pushing.

## Principles

- **Child data stays on the device.** No accounts, no tracking, no third-party requests (`.claude/rules/child-data.md`).
- **Every change ships with tests.** Happy path, edge cases, accessibility, both browser engines (`.claude/rules/tests.md`).
- **Honest progress.** First-try answers are kept apart from answers after help; small samples are "early indication".
- **No framework, no build, no modules.** Double-clicking `index.html` must keep working (`.claude/rules/frontend.md`).
- **UK English**, kind wording, no em dashes in copy.

## Workflow

- **Small change:** implement, test, run `year4-reviewer`, stage, commit, pull request.
- **Large or uncertain change:** plan mode first, approval, failing tests, then implement. Plan-mode notes go in `.plans/` (gitignored).
- **A feature that has a plan:** build from `docs/plans/<slug>/` (spec and test cases) and cite it by folder in the PR. Update the README section and `ROADMAP.md` in the same PR. Where code and docs disagree, the code wins; fix the doc.
- A PR that changes only `docs/plans/<slug>/` is reviewed with `spec-review`, not the code reviewer.
- Claude never merges, and never posts a review or comment without the owner confirming the exact text.

<!-- sdlc:begin (written by the SDLC setup; edit through it or keep the markers) -->
## Ideas and plans (SDLC)

- The plan of record for a feature is `docs/plans/<slug>/` (`spec.md`, `test-cases.md`, an approved `prototype/` when it has a screen), added through a `docs/plans/<slug>` pull request to `main`. Plans are historical once built; the code and README win.
- Ideas live on the `ideas` branch as `ideas/<slug>/intent.md`. It is never merged to `main`.
- The repository's SDLC config is `.claude/sdlc.yml`. The owner holds every role; independence comes from fresh Claude agents (`year4-reviewer`, `qe-validator`, `claims-check`), not a second person.
- Skills: `idea`, `build-queue`, `idea-sizing`, `idea-promote`, `stage-roadmap`, `spec-review`, `test-cases`, `test-writer`, `qe-review`, `release-announce` (in `.claude/skills/`).
- Working notes go in `.plans/` (gitignored). Never in `docs/plans/`, never cited from code or committed docs.
- The idea and plan skills may commit and push their own branches (`ideas`, `docs/plans/<slug>`). Every other change follows this repository's normal rules: feature branch, pull request, owner merges.
- After any push to `ideas`, run `build-queue` and `stage-roadmap`. Run `stage-roadmap` again when a plan or feature pull request is opened, a QE verdict is posted, a pull request merges or a release record is approved.
- After a user-visible change merges, run `release-announce`. It drafts and records; it never sends or posts.
- A pull request that changes only `docs/plans/<slug>/` is reviewed with `spec-review` before it is pushed, in place of `year4-reviewer`.
<!-- sdlc:end -->

## Where conventions live

| What | Where |
|---|---|
| Tests, generators, browser helpers | `.claude/rules/tests.md` |
| Child data, storage, analytics, backup | `.claude/rules/child-data.md` |
| Classic scripts, CSP, themes, accessibility, UK English | `.claude/rules/frontend.md` |
| Service worker `PRECACHE` and `VERSION` | `.claude/rules/offline-pwa.md` |
| Question and lesson content | `.claude/rules/content.md` |
| Cross-cutting spec checks | `.claude/rules/plan-review.md` |
| Release copy, claims, brand voice | `.claude/rules/marketing.md` |
| Code review, test writing, QE validation, prototypes | `.claude/agents/` |
| Idea to plan to QE process | `.claude/skills/`, `docs/plans/README.md` |

When you change a convention, update its rule or this file in the same PR.
