---
paths:
  - "js/skills-*.js"
  - "js/lessons.js"
  - "js/papers.js"
  - "js/mtc.js"
  - "js/fluency.js"
  - "js/diagnostic.js"
  - "js/support.js"
  - "js/visuals.js"
  - "js/pairs.js"
---

# Maths content

- **Scope is the England Year 4 National Curriculum.** A question outside it needs a reason in the spec.
- **A wrong stored answer is the worst bug.** Every generator is checked against an independent calculation (`tests/generators.test.js`). A new generator gets that check in the same change.
- **Every question has a worked explanation** shown after the answer, and the explanation must not print the answer before the child has tried when it is used as a hint.
- **Typed answers must be typeable.** Every right answer can be entered with the keys the pad offers for that kind of answer (`tests/keypad.test.js`). Equivalent forms are accepted by the checker (`js/core.js`); say which in the spec.
- **No junk text.** `undefined`, `NaN`, stray tags or symbols fail the smoke and speech tests.
- **Pilot lessons are unreviewed.** Content that teaches a method (lessons, hints) is flagged "not yet teacher reviewed" in the plan until a person has read it.
- **Counts stay true.** "8 topics, 50 skills" and similar claims in the README are updated in the same change.
