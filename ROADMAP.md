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
| **1. Identify** | Adaptive "Find my gaps" check-ups; Weak spots from recent accuracy; first-try answers kept apart from answers after help; skills that slip are caught by review; **for word problems, the operation and the calculation are recorded apart, so a stuck skill says why**; small samples are tagged as early indications | The *why* only exists for word problems (two skills, 10 templates). Other skills still say *which* but not *why*. Few questions per skill in a check-up |
| **2. Build** | Adaptive levels 1 to 3; **short lessons (idea, two worked examples, your turn) before practising a weak skill, then three guided questions with a hint ladder**; worked steps and a similar question after a mistake; Today's practice with spaced review; workings pad | Lessons exist for 8 skills only, are offered only after a check-up, and have not been reviewed by a teacher. Only three levels. The guided step is only reachable from a lesson |
| **3. Document** | Progress log (per skill per day) and a **Progress journey** you can open up: headline "N of 50 skills secure, up from M" with start-vs-now bars, a card per topic, a milestones list, then topic and skill pages with each skill's own story, plus weekly chart, what moved, what is stuck, what to do next. The first check-up is kept as the baseline. Parent view tables for the detail | A one-page printable report for parents' evening. History only starts from the day this shipped (older practice is one approximate starting point). The story is about skills, not yet about *why* a skill is stuck |

**The foundation for pillar 3 is the progress log** (a compact record per skill per day: first tries and right, after-help, level, check-up status), now built. On top of it: the progress story and the printable one-page report (both built).

## Next up

CI: a smoke test of the live site after each deploy (needs a Vercel protection-bypass secret in GitHub, because the whole `vercel.app` site sits behind Vercel login) and a Playwright browser cache (needs an `actions/cache` commit to pin). Product: nothing queued. Candidates: teacher review of the 8 pilot lessons (needs a person, not code), parent-set weekly focus, or celebrations. Printing a real report and using the site for a week will say which matters most.

## Learning

- **Lessons: teacher review, then the rest.** A teacher reads the 8 pilot lessons (wording, method, examples) and the format is adjusted before more are written. Then lessons for the other skills, in the order children struggle most.
- **Lessons on demand.** A "Show me how" button on topic pages and during practice, once the content has been reviewed.
- **Guided step: next.** Hand-written, per-skill hints (the first release reuses the worked steps), questions that fade the support (most steps filled in, then fewer, then none), a calculation step for word problems (only the operation is asked), and a way in from weak skills outside a lesson.

- **More worked-step pictures.** The place value chart covers place value more/less and column add/subtract. Next: fractions as bars, times tables as arrays, bar models for word problems.
- **Operation step: next.** More word-problem templates (fractions, money, measures, time), two-step problems asked as two operation steps, pairing `6 × 4 = 24` with "24 stickers shared between 6 children", and the bar model as a hint on request or on the workings pad.
- **A "why" for other skills.** The word-problem split is the first one. Others worth having: carrying/exchanging vs the basic fact in column methods, and which times-table facts break a written method.
- **Hints before answering.** One step at a time, on request. Would need to be recorded (first try, with a hint, after help) so it does not inflate her level.
- **Show the steps again** during the similar question, as an explicit hint (currently the steps are hidden so she tries it alone).
- **More visual models:** number lines, place value charts for more skills, arrays, drag and drop.
- **Tap-to-answer, part two: tappable choices** for the skills whose answer is a word (shape names, triangles and quadrilaterals, angle types, Roman numerals, reading a table), which still use the device keyboard. They need a list of plausible wrong options per question. Also the foundation for Year 1.
- **Reasoning questions:** spot the mistake, multi-step word problems, "explain why".
- **Check-up results:** an optional "see the questions I missed" view with the answers.

## For the parent

- **Be clear about what counts:** how stars are earned (participation), and that answers in an unfinished round already move the topic card and levels (stars only arrive when a round is finished).
- **Weekly summary:** built (see Done); a way to pick a goal together is still open.
- **Parent-set mission:** pin a few skills as this week's focus.
- **Keep a few workings for wrong answers** so a parent can see the method (this would mean storing data).

## Motivation and praise

- **Celebrations, next:** a cheer during practice at the moment of a level-up (today it comes on the results screen).
- **Shop: more to buy.** A room she can decorate with furniture (a bigger piece: slots, art, a new screen). A goal that unlocks after a streak. More seasonal items (only 2 per theme so far), more pets, and named pets.

## Reach and accessibility

- **Read-aloud, next:** reading a chart or table in words without giving the answer away; reading the feedback or a lesson page by itself (today only the questions can be automatic); the "your turn" feedback in a lesson is read but has had no teacher's ear on its wording.
- **Alt text** for charts and clocks beyond the current labels (axe checks that pictures have a text alternative, not that it is a good one).

## Quality

- A teacher's look over the generated questions, and a coverage map from each skill to the national curriculum statements.
- Use the **Report** button on real use and fix what it turns up.
- **Hold:** accounts and sync across devices. It would mean storing a child's data online; only worth it if progress being stuck on one device really hurts. Backup and restore covers the common need for now.

## Done

- Quick facts: rote "at bats" against the clock, from a teacher's feedback (some of this is learnt by doing it a lot, so make it a race). Five rounds (Add, Subtract, Times, Divide, Mixed) of 10 facts, beat your best time; a miss shows the answer with no steps and the fact comes back two questions later, so it costs time; two new badges (Beat the clock, Fact fan). Add and subtract are every sum to 20 then whole tens to 100. Times shares the times tables map's record. **Ideas not built:** race a grown-up (the parent's time on the same ten, entered by hand), a ghost marker showing where her best time would be, bonds to 100 that are not whole tens (37 + 63), Quick facts in the Parent view and the weekly summary, a daily "one round" goal
- Rooms: six ready-made rooms (Cosy bedroom, Library, Art studio, Treehouse, Spaceship, Castle hall, 80 to 120 coins) as backgrounds, sold in the Backgrounds tab under a Rooms heading, and working with clothes and pets. **Not built:** a room she decorates piece by piece, rooms that change with the time of day, more rooms
- Pets: a Pets tab with six (Hamster, Duckling, Bunny, Kitten, Puppy, Baby dragon, 40 to 90 coins), one at a time beside her right foot, drawn 1.25 times the size. Bought, swapped, sent home and saved for like clothes, and in backups. Decoration only: they do not react to practice (a pet that gets sad when she misses a day was rejected). **Not built:** naming a pet, a pet that moves, pets on the home screen outside the character picture
- Seasonal items: a Seasonal tab in the shop with 14 items (two each for Spring, Easter, Summer, Autumn, Halloween, Winter, Christmas), for sale all year with the seasons that are on now listed first and labelled "In season now". Owned ones also show in their slot tab for swapping. Uses the existing slots (hat, glasses, top, background), plus a small `motif` option for pictures on tops. **Not built:** limited-time availability (decided against: no missing out), a nudge on the home screen when a season starts, seasonal items for shoes and trousers
- Saving goal: pick one item in the shop to save up for. A bar shows in the shop, on home (tap to open the shop on it), under the coins on results (with "You have enough" and a Buy it button) and in the Parent view. A reminder only: no coins are set aside, buying clears it, and it is kept in backups. **Not built:** a goal set from the home screen without opening the shop, a cheer when the goal is reached, and several goals at once
- Ranks (the named levels): ten ranks from Spark to Legend, worked out from coins earned in total (so shopping never lowers it and guessing earns nothing), shown on home with a bar to the next, in the menu, as the whole ladder on Trophies, in the Parent view, the weekly summary and the report, and cheered once with the big confetti when a round crosses a line. Called ranks so they are not confused with a skill's Level 1 to 3. **Not built:** rank-linked unlocks in the shop, a different cheer per rank, and the mascot reacting to a new rank
- CI hardening: axe-core accessibility checks over every main screen (light, dark, phone, a lesson, a check-up, results) that fail on any new problem, and it found and fixed progress bars with no name, two buttons whose names left out words shown on them, dimmed menu items too faint to read, and number pad keys named "seven" while showing "7". Flaky-test retries (one retry in CI) that keep the job green but name the test in a warning and a job summary and keep its first failure. **Not built:** a smoke test of the live site after each deploy (the site is behind Vercel login, so it needs a bypass secret), and a Playwright browser cache (needs a pinned `actions/cache`)
- Read aloud, part two: Listen on the explanation after a wrong answer (the answer and the worked steps, in words, with the place value chart left out) and on every lesson page (idea, example with the steps shown so far, your turn and its hint, guided practice and its hints). On request only; "Read every question" still reads questions only. The wording check now runs over every explanation, worked step and lesson card, and found two things a voice would have said badly (arrows such as 749 → 750, and ½ ¼ ¾), now fixed for questions too
- Tango the tiger: a friendly cub on the home screen (a hello that fits the day) and on every results screen (a cheer, a smile or a kind word to match the round). Only encourages, text is real and the picture is hidden from screen readers, art is swappable in one file, and one Appearance setting turns him off. **Not built:** a tiger that reacts to a new rank or badge, one on the lesson or check-up screens, the tiger in the menu, a name the child chooses, other moods (thinking, sleeping), animation
- Sounds: optional (off by default; Parent view > Settings > Appearance > Sounds). A right-answer chirp, a low gentle wrong-answer tone and three cheers (level-up, badge, perfect round or rank), synthesised with WebAudio so there are no files and it works offline. Only where feedback is shown (not the timed check or a check-up), independent of Calm, and the switch is hidden on a device with no audio. **Not built:** a volume control, a quick mute on the child's screen, a different tune per badge or rank
- Celebrations: confetti on the results screen for a perfect round (big), a new badge (medium) and a level-up (small, with the level chip popping in); a check-up is only cheered for a new badge. Decoration only (hidden from screen readers, never takes a tap), not drawn under reduced motion, and a Celebrations On/Calm setting in Parent view > Settings > Appearance. **Not built:** a cheer in the middle of a round; a different cheer per badge
- Weekly parent summary: a "This week" card in the Parent view (last 7 days against the 7 before, what clicked, times tables, one thing to try together with an idea away from the screen), Copy as text for pasting into a message, and a one-page print. **Open:** the 16 offline ideas (two per topic) need a teacher's or parent's eye; ideas per skill rather than per topic; remembering last week's idea so it is not repeated; a "goal for next week" chosen together
- Times tables map and 2-minute go: a 2 to 12 map coloured by how fast right answers are (wrong answers never change a colour), a two-minute round weighted to the facts she is still learning, speed kept in the existing per-fact record and in backups, the same map in the Parent view with the exact thresholds and a June note for the parent. The 25-question check moved one tap inside the Times tables page. **Ideas not built:** tap a row or column to practise just that table; a goal such as "turn five more squares green this week"; counting 1 × facts and division facts on the map
- Child-facing UI pass (from a general review: "a tidy dashboard for an adult"): the home screen has one big button (Today's practice, or Find my gaps on a brand-new profile) with the other modes under "More ways to play"; topic cards and the welcome lost their explanations; a skill on a topic page says New, Getting there or Got it (no percentages, levels or red; the Parent view keeps the numbers); the question is bigger on laptop screens; a new learner makes her character straight after entering her name (skippable); "1 stars" fixed. **Still open from that review:** a 12 × 12 times tables map, number lines, mixed numbers and improper fractions, fractions beyond one whole, hands-on questions (drag, tap, set the clock), and mini-lessons for the other 42 skills
- Marking and rewards, from an outside review: slips in how an answer is written (`3 4` for a point, `a square`, `isosceles triangle`, `50p`, `14:30`) are accepted; a missing am/pm, unreadable input or a wrong unit is sent back with a note instead of being marked wrong (a wrong unit once, then marked as typed); a wrong unit such as `3000 km` for `3000 m` is no longer accepted. A round under half right earns no stars, coins or badge (it still counts for levels and review), so answering at random no longer pays. Still open from that review: tappable choices for shape names, more variety at Level 1 for some skills, "1 minutes" wording and odd word problems, neutral wording and a Progress/Settings split in the Parent view, and fuller chart descriptions for screen readers
- Progress journey you can drill into: the overview leads with skills secure now against the start (bars and a table), a card for each topic, and milestones (level-ups, better check-ups, lessons); each topic opens to its skills, and each skill to its own story (start and now, weekly chart, why, lesson and help, day by day, Practise). The printed report leads with the same headline and has a secure count and bar per topic, still one page. "Secure" is defined in one place (`History.state`) and works the same for the start and now
- Read aloud: a Listen button on practice and check-up questions (the device's own voice, maths symbols turned into words, a "read every question" option and a slower speed), checked over every generated question
- Dark mode (automatic, light or dark), text size (normal, large, larger) and an easy-read font (Atkinson Hyperlegible), all in Parent view > Appearance; muted text now passes WCAG AA, and a browser test checks contrast on every main screen in both themes
- Hosting headers in `vercel.json`: strict Content-Security-Policy, nosniff, referrer policy, `sw.js` always revalidated, caching for fonts and icons; the test server applies them so every browser test runs under the real policy. A custom-domain checklist is in the README (the visit-counting script needs the new hostname)
- Browser tests also run in WebKit (Safari's engine, as on an iPad) on every pull request, with the GitHub Actions pinned to commits and kept current by Dependabot. The first WebKit run found a real bug: the number pad did not type on a touch screen in WebKit (it cancelled the tap's click), so it would have been dead on an iPad. Fixed. One offline test is skipped in WebKit because the reload is flaky there; **check by hand on the iPad: open the site, switch on airplane mode, close and reopen it** (and try the number pad)
- Recommended next card at the top of the Parent view: one suggestion with its evidence, early-indication tags and a Practise button, the same words as the journey's "What to do next"
- Printable one-page report for parents' evening: from the Progress journey and the Parent view, A4, named by learner and date, capped lists with early-indication tags, and a browser test that prints it to PDF and checks it is one page
- Number pad (tap to answer): digits plus the one extra key a question needs (decimal point, minus, fraction line, colon with am/pm, comma), automatic on touch screens with an Automatic / Always / Off setting in the Parent view, in practice, check-ups, lessons, guided practice and the times tables check (with an Enter key in the timed check, which has no Check button). A test checks that every right answer the app can ask can be tapped in. Not yet checked on a real tablet
- Installable and offline: web manifest, icons and a service worker that saves the site's own files (network first, saved copy as the fallback); an "Install and keep safe" panel in the Parent view (install button where the browser offers one, Share > Add to Home Screen on iPad); the browser is asked to keep the storage after a first finished round. Chosen first because a tablet is the main device and losing progress would undo the whole progress story
- Coins and My character: coins for finishing a round (not per answer), a character she dresses with 35 items (including trousers, shorts and skirts), and her own hairstyle, face, body shape and colours, try-before-you-buy, per learner, kept in backups, with a coins summary for the parent. Suggested after a child tried the site and said TT Rockstars has an avatar you dress with coins
- Times tables check, "this term" highlighting, stars, streaks and badges
- Modern look, a collapsible sidebar (with the topics folded away so it never scrolls)
- "Find my gaps" check-ups and learner profiles
- A workings pad
- Backup and restore, and a Report button for bad questions
- Worked steps and a similar question after a mistake
- Spaced review: "Today's practice" brings skills back after a day, a week, two weeks and two months
- Mini-lessons: a short lesson (idea, two worked examples revealed a step at a time, your turn) offered after a check-up for weak skills, 8 pilot skills, never counted as practice, with a before/since view for the parent. Suggested by a teacher friend
- Choose the operation: word problems in two steps (operation, then calculation), a bar model for a wrong choice, the two parts recorded apart, and a "why" on stuck word-problem skills in the Progress journey
- Guided step after a lesson: three questions (levels 1, 1, 2) with a hint ladder that reveals the worked steps for that question one at a time, stopping short of the answer. One attempt each, then the answer is shown. Recorded as right with no hint, right with hints, or needed the answer, apart from first tries so it never moves her level. A skill that needed the answer more often than it went right unaided shows in Weak spots for a week, and the Progress journey has a "how much help?" table
- Progress log and progress journey: history per skill per day, the first check-up kept as the baseline, and a parent page showing the trend, what moved, what is stuck and what to do next
- Browser tests in the repo (96, all 50 skills, phone to laptop widths) and automatic checks on every pull request. The first run found three real bugs, now fixed: the Parent view and the Progress journey scrolled sideways on phones, and the progress bar did not tell screen readers how far through she was
