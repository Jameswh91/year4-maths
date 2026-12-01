# Year 4 Maths Practice

A small local website of practice questions covering the England Year 4 National Curriculum maths topics. No install, no server, no accounts.

## Run it

- **Easiest:** double-click `index.html` (works from the file system).
- **Or** serve it (better for tablets on your home wifi):
  ```
  python3 -m http.server 8000
  ```
  then open http://localhost:8000, or `http://<your-computer's-IP>:8000` on another device on the same network.

Progress is saved in that browser on that device (localStorage). A different browser or device starts fresh.

## What's in it

8 topics, 50 skills, endless generated questions with typed answers and a worked explanation after each one.

| Topic | Skills |
|---|---|
| Place value | digit value, partitioning, ±10/100/1000, rounding, ordering, Roman numerals, negatives, counting in 6/7/9/25/1000 |
| Addition & subtraction | column add/subtract, missing numbers, estimating, word problems |
| Multiplication & division | tables to 12×12, division facts, ×÷10/100, written multiplication, short division and remainders, three-number products, factors, word problems |
| Fractions | fractions of shapes, equivalents, add/subtract (same denominator), fractions of amounts, comparing |
| Decimals | tenths/hundredths, fraction–decimal equivalents, place value, rounding, comparing, ÷10/100 |
| Measurement | money, analogue clocks, 12/24-hour time, units of time, time problems, unit conversion, perimeter, area |
| Geometry | polygons, triangles, quadrilaterals, angles, symmetry, coordinates and translation |
| Statistics | tables, bar charts, pictograms, line graphs |

## Times tables check

A separate mode (home screen, or the Multiplication topic page) modelled on the Year 4 check: 25 questions on tables up to 12 × 12, **6 seconds** per answer with a short pause between, and no feedback until the end.

- **Practice (no timer):** shows the answer and a memory trick after each question.
- **Timed check:** like the real thing. Unanswered questions count as wrong at the end.
- Tracks which facts are tricky (recent accuracy under 70%) and offers a focused round on them, plus a personal best.
- This is practice only, not the official check, and the timings follow the DfE's published format, which isn't verified against the live test.

## This term

The home screen highlights the topics normally taught this term, with a **This term** practice round, and topic pages pin the skills. Skills are mapped to terms using the White Rose Year 4 scheme (see `js/scheme.js`). Schools differ, so it only highlights and never hides anything. It follows today's date by default; set the class's term (or switch it off) in the Parent view.

## Rewards

Every finished round earns 1-3 stars (3 for 90%+). There is a day streak with a calendar, and 15 badges (first round, perfect round, level 3, times tables check scores, and so on) on the **My trophies** page. The parent view shows which days she practised.

## How it behaves

- **Practice modes:** a topic (10 questions), a single skill, mixed, or **Weak spots** (skills with recent accuracy under 75%).
- **Adaptive levels (1–3) per skill:** up after 4 right in a row, down after 2 wrong in the last 3. Parents can also set a level by hand in the **Parent view**, which also shows accuracy per skill and recent sessions.
- **Answer formats:** numbers (units, £ and commas are optional), fractions (`3/8`, equivalent fractions accepted), times (`4:35`, `7:40pm`, `15:30`), coordinates (`3,4`) and shape names.

## Tests

```
node tests/generators.test.js   # question generators
node tests/logic.test.js        # times tables check, term mapping, rewards
```

`generators.test.js` generates 400 questions for every skill at every level and checks each is well formed, that its stored answer passes the checker, and (for the core arithmetic skills) that the answer matches an independent calculation from the question text.

## Navigation

A left sidebar holds the options (Home, This term, Mixed practice, Weak spots, Times tables check, the eight topics, Trophies, Parent view). It can be folded down to icons (remembered per browser), and on phones it is a slide-out menu. It hides during a round so the question has the whole screen; the ✕ button leaves the round.

## Design and font

The look is a small token-based stylesheet (`css/style.css`, colours and sizes as CSS variables at the top). The font is [Figtree](https://github.com/erikdkennedy/figtree) (SIL Open Font License, see `fonts/Figtree-OFL.txt`), bundled and inlined in `css/font.css` so it works offline and from `file://`, with no requests to Google. To swap fonts, replace `css/font.css` and the `--font` variable.

## Files

- `js/core.js`: random helpers, number formatting, answer checking
- `js/visuals.js`: SVG/HTML for clocks, shapes, grids, charts
- `js/skills-number.js`, `js/skills-other.js`: the question generators, one function per skill
- `js/mtc.js`: times tables check questions, timings and tricky-fact tracking
- `js/scheme.js`: skills per term (White Rose Year 4)
- `js/rewards.js`: stars, day streak and badges
- `css/style.css`, `css/font.css`: theme and bundled font
- `js/app.js`: screens, sessions, levels, saved progress
- To add a skill: write a `gen(level)` function returning `Q(prompt, answer, {kind, explain, ...})` and list it in its topic.
