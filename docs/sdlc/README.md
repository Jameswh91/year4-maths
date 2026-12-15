# SDLC experiments

This repository doubles as a lab. The product is a Year 4 maths site; the experiment is how a small team, with Claude agents in some roles, could build, check and release work with fewer bounce-backs and fewer surprises. The aim is a pattern a real Scrum team could lift, with evidence.

Each experiment is one file in `experiments/` with the same headings:

1. **Hypothesis** and why it might be true.
2. **Change**: which skills, agents, rules and gates.
3. **Metrics**: what is counted, and how.
4. **Results**: one row per run, honest, including failures.
5. **Transfer notes**: what would change for a team of five, with real handoffs, permissions and audit.

The pattern every experiment uses: a skill drafts from sources of truth, a mechanical check catches the cheap errors, a fresh agent tries to contradict the result, and the owner approves the exact outward-facing action.

## Autonomy levels

| Level | Meaning |
|---|---|
| 1 | The owner starts it and every stage stops at a gate. Agents draft and check |
| 2 | The owner starts it, stages run in sequence and stop only at human gates |
| 3 | Events (a merge, a schedule) start it and the results queue for approval |
| 4 | Agents complete low-risk steps alone, with a track record and a rollback |

## Experiments

| # | Flow | Status |
|---|---|---|
| 01 | [Release to announcement](experiments/01-release-to-announcement.md): merged PR to release notes and a parent update, claims checked | Built, not yet run on a real release |

## Flows still to try

| Flow | Sketch |
|---|---|
| Feedback to idea | Parent or teacher feedback is triaged into bug, idea or reply, and lands on the `ideas` branch |
| Bug to fix | A live error or QE finding becomes a failing test, a fix branch, a review and a post-deploy check |
| Weekly rhythm | Flow metrics, a status digest and retro prep, so findings become rule changes |
