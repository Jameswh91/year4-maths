# Roadmap

Ideas that came out of using the site and from feedback (a child, a parent, a former teacher and a general review). Nothing here is promised; it is a list to pick from. Done items move to the bottom.

## Product vision

The site does three things, in this order:

1. **Identify the child's weaknesses.**
2. **Build her knowledge of those weaker areas with increasingly difficult questions.**
3. **Document that progression in a compelling way for the parent.**

Every feature should serve one of these. Where we are:

| | Have | Gap |
|---|---|---|
| **1. Identify** | Adaptive "Find my gaps" check-ups; Weak spots from recent accuracy; first-try answers kept apart from answers after help; skills that slip are caught by review | Finds *which* skill, not *why* (wrong operation vs wrong calculation). Few questions per skill; small samples are not labelled as early indications |
| **2. Build** | Adaptive levels 1 to 3; worked steps and a similar question after a mistake; Today's practice with spaced review; workings pad | Only three levels. No structured path for a weak skill (teach, then guided, then independent, then mixed, then review). Worked steps for few skills |
| **3. Document** | Parent view: check-up results, practice days, review schedule, after-help figures, all-skills table | It is a set of tables, not a story. **No history is kept:** only the last 10 answers per skill and the last 60 rounds, so there is no before-and-after, no timeline, nothing to chart. The baseline from the first check-up is not kept as a baseline |

**The foundation for pillar 3 is a progress log** (a compact record per skill per day: first tries and right, after-help, level, check-up status). It cannot be recovered afterwards, so every day without it is data lost. On top of it: a progress story (where she started, what moved, what is stuck, what to do next), a one-page report for parents' evening, and the evidence-backed recommendation below.

## Next up

### Progress log and parent progress story  *(pillar 3: next)*
Keep a compact history so progress can be shown over time: baseline at the first check-up, then per skill per day. Then a parent "journey" view and a printable one-page report. See the vision above.

### Spaced review ("Today's practice")  *(built, in review)*
Bring older skills back at widening gaps (about a day, a week, two weeks, two months after she last got them right) mixed with this term's work and weak spots. Only first-try answers count.

## Learning

- **More worked-step pictures.** The place value chart covers place value more/less and column add/subtract. Next: fractions as bars, times tables as arrays, bar models for word problems.
- **Choose the operation.** A two-step question: pick +, −, × or ÷ for a short word problem, then calculate. Separates "chose the wrong operation" from "got the sum wrong". Pair `6 × 4 = 24` with "24 stickers shared between 6 children". The bar model could be shown with the problem, or sketched on the workings pad.
- **Hints before answering.** One step at a time, on request. Would need to be recorded (first try, with a hint, after help) so it does not inflate her level.
- **Show the steps again** during the similar question, as an explicit hint (currently the steps are hidden so she tries it alone).
- **More visual models:** number lines, place value charts for more skills, arrays, drag and drop or tap-to-answer input where typing is awkward.
- **Reasoning questions:** spot the mistake, multi-step word problems, "explain why".
- **Check-up results:** an optional "see the questions I missed" view with the answers.

## For the parent

- **One recommendation at the top of the Parent view,** backed by evidence, e.g. "Adding across a hundred: 2 of 4 right first try, 2 right after help" with a **Practise this skill** button. Results from only a few questions labelled as an early indication.
- **Be clear about what counts:** how stars are earned (participation), and that answers in an unfinished round already move the topic card and levels (stars only arrive when a round is finished).
- **Weekly summary** and a printable one-page progress sheet for parents' evening.
- **Parent-set mission:** pin a few skills as this week's focus.
- **Keep a few workings for wrong answers** so a parent can see the method (this would mean storing data).

## Motivation and praise

- **Celebrations:** confetti for perfect rounds, new badges and level-ups.
- **A friendly mascot** (a tiger was suggested) that cheers and encourages, e.g. after a bounce-back. The art should be swappable.
- **Points that build into named levels,** rewarding effort and milestones rather than every answer.
- **Optional sound and a celebration setting** so it can be calmed down. Reduced-motion is already respected.
- Let each learner choose their own mascot or avatar.

## Reach and accessibility

- **Read-aloud** on questions (the browser's built-in voice).
- **Readable-font and text-size options,** and a **dark mode** (the colours are already CSS variables).
- **Alt text** for charts and clocks beyond the current labels, and a proper contrast check.
- **Install as an app** (works offline).

## Quality

- Put the browser tests (currently scratch scripts) in the repo with automatic checks on each pull request.
- A teacher's look over the generated questions, and a coverage map from each skill to the national curriculum statements.
- Use the **Report** button on real use and fix what it turns up.
- **Hold:** accounts and sync across devices. It would mean storing a child's data online; only worth it if progress being stuck on one device really hurts. Backup and restore covers the common need for now.

## Done

- Times tables check, "this term" highlighting, stars, streaks and badges
- Modern look, a collapsible sidebar (with the topics folded away so it never scrolls)
- "Find my gaps" check-ups and learner profiles
- A workings pad
- Backup and restore, and a Report button for bad questions
- Worked steps and a similar question after a mistake
- Spaced review: "Today's practice" brings skills back after a day, a week, two weeks and two months
