# Year 4 Maths Practice

A small local website of practice questions covering the England Year 4 National Curriculum maths topics. No install, no server, no accounts.

Built in about a day by directing an AI coding agent (Claude Code), with me as product owner, QA and delivery lead. [How this was built](#how-this-was-built) says what that meant in practice, including what the tests caught and what is still unproven.

## Product story (60-second version)

- **Problem:** a Year 4 child needs practice, and a parent needs to know what is actually working, not just a score.
- **Product in three jobs:** find the child's weak spots, build those skills, show the parent honest progress. Every feature had to serve one of them.
- **Feedback shaped the plan:** input from a child, a parent and a former teacher changed the roadmap. A teacher asked "does it actually include any teaching?", so mini-lessons became the next build.
- **Trade-offs I chose:** no accounts and no tracking (it's a child's data); first-try answers kept apart from answers after help; small samples labelled "early indication"; accounts and sync deferred until losing data on one device genuinely hurts.
- **How AI was used:** Claude Code wrote the code, tests and docs. I set the goals, the order of work, what "done" meant and the quality bar.
- **Quality evidence:** 408 browser tests across Chromium and WebKit, generated-question tests, CI on every pull request, and deliberately breaking the app to check the tests notice.
- **Still unproven:** real-device testing, sustained use, teacher review of the lessons, and a screen reader pass. Details in [What is still unproven](#what-is-still-unproven).
- **Next:** see [ROADMAP.md](ROADMAP.md).

## Run it

- **Easiest:** double-click `index.html` (works from the file system).
- **Or** serve it (better for tablets on your home wifi):
  ```
  python3 -m http.server 8000
  ```
  then open http://localhost:8000, or `http://<your-computer's-IP>:8000` on another device on the same network.

Progress is saved in that browser on that device (localStorage). A different browser or device starts fresh.

## Number pad (tap to answer)

On a tablet or phone a number pad sits under the answer box, so a child taps the answer instead of fighting the device keyboard (which also stops it covering the question). It has digits and delete, plus one extra key for the kind of answer: a decimal point (numbers and money), a minus (questions that can go below zero), `/` (fractions), `:` with `am` and `pm` when the question asks for them (times), and `,` (coordinates). The times tables check uses a digits-only pad, and the timed check, which has no Check button, gets an Enter key. It works in practice, check-ups, lessons and guided practice. A hardware keyboard still types into the box and Enter still checks.

The **Parent view > Answering** setting is *Automatic* (touch screens only, so a laptop with a mouse is unchanged), *Always on* or *Off*. Questions whose answer is a word (shape names, Roman numerals, angle types, table questions) still use the device keyboard for now. `tests/keypad.test.js` generates thousands of questions for every skill and checks that each right answer can be tapped in with only the keys the pad offers, so a new kind of answer cannot be added without its key.

## Install it as an app (works offline)

On the hosted site (https) it can be installed like an app and used with no connection: on Android or desktop Chrome use the browser's **Install app** (or the button in the Parent view), and on an iPad or iPhone use **Share, then Add to Home Screen**. The **Parent view** has an "Install and keep safe" panel that says which applies. Once opened or installed, the site saves its own files (`sw.js`) and then opens offline, and a new version is picked up the next time it is opened online. Nothing about a learner passes through it. Opening `index.html` from a file, or the site from a home-network address, still works but cannot be installed (browsers only allow that on https or `localhost`).

After a learner's first finished round the browser is asked to keep this site's storage rather than clear it when the device is short of space. Browsers decide that quietly, and the Parent view says whether this one agreed. A backup file is still the safe copy.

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

## Appearance and read aloud

**Parent view > Appearance** (saved on the device, shared by every learner on it):

- **Colour:** Automatic (follows the device, and switches live when it does), Light or Dark. A sun/moon button at the top of the menu flips it. Print and the printed report stay light. `js/theme.js` runs in `<head>`, before the page paints, so a dark device never flashes white.
- **Text size:** Normal, Large (+15%) or Larger (+30%). Everything is in `rem`, so it also follows the browser's own text-size setting.
- **Font:** Standard (Figtree) or **Easy-read** ([Atkinson Hyperlegible](https://github.com/googlefonts/atkinson-hyperlegible), SIL Open Font License, `fonts/AtkinsonHyperlegible-OFL.txt`), bundled in `css/font-readable.css` and only downloaded when switched on.
- **Read aloud:** a **Listen** button on practice and check-up questions reads the question with the device's own voice (nothing is sent anywhere); press it again to stop. Switch on *Read every question aloud* to have each one read as it appears, and *Slower* to slow the voice. There is a *Hear a sample* button. Only the words are read, never the picture (a clock or chart is the thing being asked about, so describing it would give the answer away). **Listen also reads the explanation after a wrong answer** (the answer and the worked steps, in words, without the picture) **and each page of a lesson** (the idea, or the example with the steps shown so far, or the "your turn" and any hint). These are read only when she taps Listen: *Read every question aloud* still does the questions only. It is not offered in the times tables check, or on a device with no voice. `js/speech.js` first turns the question into words a voice says well (`3 × 4 = ?` becomes "3 times 4 equals what", `1/2` "one half", `£2.50` "2 pounds 50", an empty box "blank", `XIV` "X I V"); `tests/speech.test.js` runs that over every question the app can ask, and over every explanation, worked step and lesson card.

## Parent view tabs

The **Parent view** has three tabs, and always opens on **Progress**:

- **Progress**: Needs most practice (at the top), Recommended next, This week, practice days, times tables check, recent sessions, the progress journey, the printable report, a one-line coins summary and, last, **What counts**.
- **Skills**: all skills (levels and results), check-up results and the review schedule.
- **Settings**: learner, school term, appearance, read aloud, answering (number pad), install, back up and restore, reported questions, and **Reset** last, in a panel of its own.

Longer explanations sit behind **How does this work?** toggles. The tabs are a standard tab strip (`role="tablist"`): Left and Right arrows (and Home and End) move between them, only the chosen tab is in the Tab order, and they sit side by side on a 320px phone (wrapping only at the largest text size). The strip is sticky: it stays in view while the page scrolls (under the phone's top bar, or at the very top on a laptop), and choosing a tab from down the page starts that tab at its top. On a phone held on its side, where height is short, it scrolls away instead. Which tab is showing is not saved: nothing about the tabs is in the browser's storage, so saved progress is exactly as before.

## What counts (Parent view)

The last panel on the Parent view's **Progress** tab says, in plain words and in one place, what each kind of activity changes. It is a plain list (visible, nothing to open), with nine rows: stars, coins and badges (a finished round or check with at least half right; under half earns none); levels (after every first-try answer, even in a round she stops); the **skill stars** that make up the total on each home-screen topic card (0 to 3 a skill, following her level, so it moves during a round); practice days (a finished round counts, a stopped one does not, except the 2-minute go); the review schedule; which activities change no level (Quick facts, times tables, papers, checkpoints, skill checks, Fact and story) and which earn nothing (lessons and guided practice); skill labels; first tries kept apart from help; and when a figure is tagged "early indication". The Levels fold on the Skills tab and the Coins fold on the Progress tab each end with a pointer to it. It is static text: it changes nothing about how anything is counted and saves nothing (so it is not in a backup). The wording is `COUNTS_ROWS` in `js/app.js`; `tests/browser/specs/counts.js` holds the same wording and proves the stars, levels, practice-day and stopped-round statements by driving the real app, so the panel fails a test if either side changes. The statements about check-ups, Quick facts, times tables, checkpoints, skill checks, labels and the "early indication" thresholds were checked against the code when it was written but no test ties them to it: change one of those and update the panel with it. The plan is `docs/plans/parent-clear-what-counts/`.

## This week (Parent view)

A short summary of the last 7 days (rolling, up to and including today) sits on the Parent view's **Progress** tab, straight after "Recommended next". It says: how many of the 7 days she practised and how many questions she answered first time and got right (against the 7 days before, with an "early indication" tag when under 20 questions); the topics she spent most time on; **what clicked** (a level-up, a better check-up or a mini-lesson finished that week, using the same milestones as the Progress journey); her times tables rounds and how many map squares are fast; and **one thing to try together**: the stuck skill (or the check-up gap) from "what to do next", with a hands-on idea away from the screen for that topic. **Copy as text** puts exactly what is shown on the clipboard to paste into a message (if the browser refuses, the text appears selected so it can be copied by hand), and **Print or save as PDF** opens the same summary as one A4 page. The site has no accounts or server, so nothing is sent anywhere. It is never shown on her own screens. The week's numbers are `History.week` in `js/history.js` (tested in `tests/history.test.js`); the offline ideas, two per topic, are in `js/together.js` and **have not been reviewed by a teacher**.

## Times tables map and the 2-minute go

The **Times tables** page (menu, "More ways to play", or the Multiplication topic page) has a map of every fact from 2 × 2 to 12 × 12 and a **2-minute go**. Each square is one fact (7 × 8 and 8 × 7 share a square). It is coloured by how quickly she has answered it *right*, the way TT Rockstars' heatmap works: the average of her last three right answers, under 3 seconds is **Fast** (dark green), under 6 seconds (the real check's limit) is **Good**, slower is **Getting quicker** (striped amber, so it does not rely on colour alone) and a fact with no right answer yet is grey. There is no red. **Wrong answers never change a colour**, and no time is kept for them. Times are kept only for right answers (the last 5 per fact, clamped between 0.3 s and 20 s so a mashed key or a long wait cannot distort the map), in practice mode and the timed check as well as the go.

The **2-minute go** asks as many questions as she can in two minutes. A right answer moves straight on; a wrong one shows the answer and a memory trick, and the clock waits while she looks. About 4 in 5 questions are facts she is still learning (no right answer yet, slow, or missed recently) and the rest are known facts to keep them fresh. Facts she has never answered come in table order (2, 10, 5, 3, 4, 11, 6, 9, 7, 8, 12), a little at a time. It earns stars and coins like any round (under half right earns none), and the results screen outlines the squares that moved up. The Parent view shows the same map with the exact thresholds, and one line for the parent that in England Year 4 pupils take the official check each June; nothing about a test is on her own screens. The logic is in `js/mtc.js` (`band`, `nextGo`) and tested in `tests/logic.test.js`.

## Quick facts (rote practice against the clock)

Some things are learnt by doing them a lot, not by seeing them explained: why is 9 − 7 = 2? Because it is. **Quick facts** (menu, or "More ways to play") is the "lots of at bats" page. A round is **10 facts against the clock** and she tries to **beat her best time**. There are five rounds: **Add**, **Subtract**, **Times**, **Divide** and **Mixed** (a bit of each).

- **The facts.** Times: the 66 facts of the times tables map, 2 × 2 to 12 × 12. Divide: the same turned round (56 ÷ 7). Add and subtract have **three levels**, chosen under "Make it harder" (one choice for adding, one for taking away, each remembered):
  - **Level 1, facts to 20:** every sum to 20 then whole tens to 100 (7 + 8, 30 + 70; 15 − 7, 100 − 70).
  - **Level 2, over a ten and bonds to 100:** 38 + 5 and 52 − 7 (the units go over, or back over, a ten) and 37 + 63 / 100 − 37.
  - **Level 3, two-digit and hundreds:** 48 + 27 and 83 − 56 (with and without carrying or borrowing) and whole hundreds (400 + 600, 1000 − 300).
  The over-a-ten and two-digit facts are *patterns*: the fact is "ending in 8, plus 7" and the tens are chosen fresh every time, so 48 + 7 and 18 + 7 are one fact to learn. Add and times are asked either way round.
- **Style.** The same choice panel has a **style**: the answer at the end (7 + 8 = ?), a **missing number** (7 + ? = 15, ? × 8 = 56, 56 ÷ ? = 8), or both mixed. A missing number makes her turn the fact round, which is harder and teaches the inverse. It has its own record (`fluency.miss`), so it never colours the times tables map, and "fast" is judged half as long again.
- **Best times** are kept per round type, **level and style** (a Level 3 time is never compared with a Level 1 time). Two quick, accurate rounds in a row at a level (9 or more right, under about 2.5 s a question at Level 1, longer at higher levels) put "Quick and accurate: try Level 2" on the card and "Try this next" on the choice. It only suggests: she is never moved up.
- **What comes up.** About 4 in 5 questions are facts she is still learning (no right answer yet, slow, or missed lately) and the rest are known ones, so it stays fresh. Facts she has never met come in a little at a time, easiest first, so a new learner is not thrown at 17 − 9 or 12 × 12.
- **A miss is plain.** The answer is shown (no worked steps, no hint, no memory trick: the point is to know it) and the fact **comes back two questions later**, at most twice, so a round always ends. The round ends when every fact has been answered right, so a miss costs time, and guessing does not pay. The clock waits while she reads an answer.
- **The race.** Her time is kept per round type. The time to beat is shown during the round and on its card, and the results say **New best!** with the time it beat. A first round just says "that's your time to beat". Stopping part way saves no time (the facts she answered still count).
- **Rewards.** Stars and coins as for any round, on the questions right at the first try (under half earns none, as everywhere). Ten out of ten is a Perfect round. Two new badges: **Beat the clock** (a new best) and **Fact fan** (a round of each of the four kinds).
- **Her record.** Times uses the times tables record, so a Times round colours the map. A right answer after a miss counts but sets no speed (she has just seen the answer). Add, subtract and divide have their own record (`fluency` in her saved data, in backups), with speed bands: under 2 s is fast for adding and subtracting at Level 1 (twice and three times that at Levels 2 and 3; under 3 s for times and divide), under 4 s (6 s) is good.

The logic is in `js/fluency.js` (the facts, how a round is picked, how a miss comes back, times and best times) with `tests/fluency.test.js`; the screens are in `js/app.js` and `tests/browser/specs/fluency.js`.

## My path (progress, from a skill to the full papers)

The point of the whole app is that she **progresses and can see it**, and that the tests are the pinnacle: once she answers them confidently she is sorted. **My path** (menu, and a card on the home screen) is that route:

1. **Work through a topic.** Each topic's skills get harder as she goes (Levels 1 to 3). A skill counts as **Secure** by the same measure the Parent view uses (`History.state` / `stateOf` in `js/history.js`: most of her recent first-try answers right at Level 2 or 3, or a check-up result when there is no practice yet).
2. **Take the topic's checkpoint.** It opens when **every skill in the topic is Secure**, and then stays open. It is a 10-question practice paper made only from that topic's skills, easy to hard (2, 5 and 3 questions at Levels 1, 2 and 3), with no hints, no feedback and no clock; marks and every explanation come afterwards, as with a practice paper. 80% passes. A checkpoint is a measure: it changes none of her levels or review schedule. Its results show marks by skill, "Fix these first" and every question with "Show me why". Passing earns the **Checkpoint** badge, and passing all eight earns **Whole path**.
3. **Finish with the full papers.** When all eight checkpoints are passed the path says she is ready for the full practice papers (see the next section), which are open from the start but are the finale.

**What is closed and what is not.** Only a checkpoint is ever closed. Every topic, skill, practice round and full paper is open all the time, so a strong child or a parent who wants to try a paper early is never blocked; the path is where the app says what is next, and the Next step is always the first topic whose checkpoint is not yet passed (practise its skills that are not Secure, or take its checkpoint).

**Where it shows.** Her screens: the **My path** page (the trail of eight topics with a bar of Secure skills, the checkpoint state, and the full papers at the end), a card on the home screen with the next step, a checkpoint card on each topic page, and a note on the Practice papers page. The Parent view: **Progress > My path: topics and checkpoints** (skills secure, checkpoint result and tries for each topic) beside the practice-papers table, and backups keep it. **The climb for the parent, in the places she already looks:** the **weekly summary** (and its Copy as text and printed page) has a "My path" line (checkpoints passed, what is next, and which step of each practice paper she is on) and lists a checkpoint or paper step passed in the last 7 days under "What clicked"; the **Progress journey** has the same line under its headline and a checkpoint result on every topic card; and the **printable report** has a Topic checkpoint column in its by-topic table and the line beneath it. All of it comes from `Path.line`, `Path.result` and `Papers.line` so the wording is the same everywhere. A pass counts as new the first time it appears in the kept history (the last 60 tries). The logic is in `js/path.js` (the checkpoint, what opens it, what is next, the wording) with `tests/path.test.js`; the screens are in `js/app.js` and `tests/browser/specs/path.js`.

## Skill checks ("Show you've got it")

A win she can reach in one sitting, and a way to see whether it lasts. On a skill she has tried, **Show you've got it** is a five-question check on just that skill: the same easy-to-hard mix every time (Levels 1, 2, 2, 2, 3), no hints or feedback while she answers, four right to pass. It is offered on each skill row of a topic page and on the results of a single-skill round that went well (60% or more). A pass says "You've got it!", earns the **Got it!** badge, and sets a **come-back check** three days on. When that is due, **Today's practice** offers it first ("Can you still do it on your own?") and the skill's row says **Check it still sticks**. Pass it and the skill is "still there on her own"; miss it and it is asked again three days later (the first pass is never taken away). Like a checkpoint it is a measure: it changes none of her levels or review schedule, and stopping part-way saves nothing.

For the parent: **Progress > Skill checks** (what has been passed, how many were still there a few days on, the come-back checks that are ready), the weekly summary's "What clicked" (a skill passed, or one that held), and backups. The logic is in `js/wins.js` with `tests/wins.test.js`; the screens reuse the practice-paper screens in `js/app.js` and are tested in `tests/browser/specs/wins.js`.

## Fact and story (the same numbers, twice)

A times table fact is not the same as knowing when to use it. **Fact and story** asks a fact (`24 ÷ 6`) and then a short story with the very same numbers ("24 stickers are shared equally between 6 children"), where she chooses the operation (+ − × ÷) before she works anything out. A round is three pairs, times and divide only, with no timer; it is a measure, so it changes none of her levels, skill records or review schedule.

It is offered after a 2-minute go or a Quick facts round with times or divide (using the facts she just got right), and on the Multiplication & division topic page. If she knows the fact but picks the wrong operation she sees why, with the story drawn as a bar model, then a worked example and a fresh story of the same kind with different numbers; the pair is kept, and a follow-up is set for 3 days on, which Today's practice offers with that kind of story first. A wrong fact is never blamed on the operation.

For the parent: **Progress > Fact and story** (pairs by kind of story, how often the operation was right when the fact was, what was chosen instead, a follow-up if one is waiting). When at least three pairs had the fact right and 40% or more of those had the wrong operation, the **weekly summary's "One thing to try together"** says so in plain words and suggests something to do away from the screen ("Share it out, then write it"), and "What clicked" notes a tricky one that came right on the follow-up. Backups keep it. The logic is in `js/pairs.js` with `tests/pairs.test.js` and `tests/browser/specs/pairs.js`; the story's bar model for "bags of 6" is `fit` in `js/visuals.js`.

## Practice papers (work your way up to a full paper)

**Practice papers** (menu, or "More ways to play") is a ladder up to a full Year 4 paper, in the shape of the papers schools use: an **Arithmetic** paper of quick calculations and a **Reasoning** paper of word problems, measures, shapes and charts. They are separate ladders because they train different things. Every question is one this app made itself from its own 50 skills: nothing is copied from a published test, and the screens say they are practice papers, not the real tests.

- **Four steps for each paper:** Warm-up (a third of a paper, no timer), Short paper (half, no timer), Timed half paper (half, against half the time) and the Full paper (full length, full time). A step opens when she scores **80% or more** on the one before; steps stay open once opened, so nothing locks her out again. Try again as often as she likes.
- **Lengths and times** are a best guess (arithmetic 30 questions in 30 minutes, reasoning 20 in 40) kept in one place, `P.FULL` in `js/papers.js`, to be checked against a real paper.
- **Taking one.** A paper has a fixed mix of easy, middle and harder questions, easy to hard, spread over topics, so two papers can be compared (it does not use her own levels). No hints, no right or wrong feedback and no worked steps while she takes it; **Skip** counts as not right. A timed step shows the clock counting down, and when time is up the questions she has not reached are marked not answered. Leaving a paper part way saves nothing.
- **After a paper.** The marks out of the total, the marks by topic, a **Fix these first** list (a normal practice round on the skills that lost marks, with hints and explanations) and every question with her answer and the right one, with "Show me why". A paper is a measure, not practice: it changes none of her skill levels or review schedule. Stars and coins are earned as for any round (under half right earns none).
- **Badges:** **Paper climber** (pass any step) and **Full paper** (pass step 4).
- **Parent view > Progress** has a Practice papers table (best mark and tries for each step), and a backup keeps it.

The logic is in `js/papers.js` (the ladder, building a paper, marking by topic) with `tests/papers.test.js`; the screens are in `js/app.js` and `tests/browser/specs/papers.js`.

## Times tables check

A separate mode (one tap from the Times tables page) modelled on the Year 4 check: 25 questions on tables up to 12 × 12, **6 seconds** per answer with a short pause between, and no feedback until the end.

- **Practice (no timer):** shows the answer and a memory trick after each question.
- **Timed check:** like the real thing. Unanswered questions count as wrong at the end.
- Tracks which facts are tricky (recent accuracy under 70%) and offers a focused round on them, plus a personal best.
- This is practice only, not the official check, and the timings follow the DfE's published format, which isn't verified against the live test.

## This term

The home screen highlights the topics normally taught this term, with a **This term** practice round, and topic pages pin the skills. Skills are mapped to terms using the White Rose Year 4 scheme (see `js/scheme.js`). Schools differ, so it only highlights and never hides anything. It follows today's date by default; set the class's term (or switch it off) in the Parent view.

## Rewards

A finished round earns 1-3 stars: 1 for half right or more, 2 for 70%+ and 3 for 90%+. **Under half right earns no stars, no coins and no badge**, so answering at random for the rewards does not pay. That round is still recorded: it moves her levels and review schedule as usual and counts for the day streak (turning up counts), and the results screen says kindly what it takes to earn them. Check-ups always earn their stars, because an honest low result is the point of a check-up. **Ranks.** A named ladder of ten (Spark, Explorer, Climber, Tracker, Ranger, Pathfinder, Trailblazer, Champion, Wizard, Legend) worked out from the coins she has **earned in total**, so spending coins in the shop never lowers it, and since coins only come from finishing a round well enough to earn a star (plus small bonuses), guessing and rushing do not move it. About three rounds reach Explorer and roughly a hundred reach Legend. Nothing extra is saved, so every existing learner and backup already has a rank, and is placed on the ladder quietly (no fake rank-up). It is called a *rank* because *Level 1 to 3* already means how hard a skill's questions are. It shows on the home screen (name and a bar to the next), beside her name in the menu, as the whole ladder on **Trophies**, as a line under Coins in the Parent view, in the weekly summary and on the report. A round that crosses a line shows **New rank!** on its results screen, with the big confetti. `js/ranks.js` is the ladder and `tests/ranks.test.js` checks it.

**Celebrations:** a perfect round (8 or more questions, all right) or a new rank drops a big fall of confetti, a new badge a medium one and a level-up a small one; a check-up is only cheered for a new badge, and a 2-minute go never counts as perfect. The confetti is decoration: hidden from screen readers, it never takes a tap, and it is not drawn at all when the device asks for reduced motion or when **Parent view > Settings > Appearance > Celebrations** is set to Calm. `js/celebrate.js` decides what is worth a cheer (`tests/celebrate.test.js`) and draws it. **Tango the tiger:** a friendly cub drawn at the top of the home screen with a line in a speech bubble (a welcome for a new learner, a streak of 3 or more days, skills ready to review, or a plain hello that stays the same all day), and on every results screen with a line that fits how the round went: a cheer for a perfect or great round, a smile for a good one, and a kind word, with a smile and both paws down, for a hard one. He only ever encourages: no line says wrong, bad or sad, none mentions a missed day, and `tests/mascot.test.js` checks every line for that. The picture is hidden from screen readers and takes no tap, and the words are real text. **Parent view > Settings > Appearance > Tiger mascot** switches him off everywhere. All the art is in `js/mascot.js` (`T.art`) and nothing else in the app knows what it looks like, so it can be swapped for a designer's drawing: keep a 200 by 200 picture with the moods `happy`, `cheer` and `kind`. The name is `T.NAME`. **Sounds:** off until a parent switches them on in **Parent view > Settings > Appearance > Sounds**. Then a right answer gets a bright two-note chirp, a wrong one a low, soft, short “oh” (never a buzzer), and the same moments that get confetti get a cheer of the same size. They are made on the spot with WebAudio, so there are no sound files to download and they work offline, and they only play where the screen shows feedback (a timed check or a check-up stays silent, like its screen). Sounds are independent of Celebrations: Calm turns the confetti off and leaves the sound alone. A device with no audio does not show the switch. `js/sound.js` holds the tunes (`tests/sound.test.js`). There is a day streak with a calendar, and 25 badges (first round, perfect round, level 3, times tables check scores, and so on) on the **My trophies** page. The parent view shows which days she practised.

**Coins and My character.** Finishing a round with at least one star also earns coins: 5 for finishing plus 5 per star, with small bonuses for each new badge, bouncing back after a mistake, and the first round on a day when she is on a streak. Coins are for finishing a round well enough to earn a star, never per answer, so rushing or guessing earns nothing, and they never affect her questions or level. She spends them in **My character** on a character she builds and dresses herself (35 everyday items across hats, glasses, tops, trousers and skirts, shoes and backgrounds, from 20 to 120 coins, plus 14 seasonal ones, 6 pets and 6 rooms; her look is free: 10 hairstyles, 8 hair colours, 6 skin tones, 4 faces and 3 body shapes, none labelled by gender). She can try anything on first and nothing is spent until she presses Buy. **Rooms:** six whole rooms to stand in, sold in the Backgrounds tab under a **Rooms** heading: Cosy bedroom (80 coins), Library and Art studio (90), Treehouse (100), Spaceship (110) and Castle hall (120). A room is a background, so it replaces the sky or meadow and is bought, worn, swapped back for free, saved for and backed up like any other, and it sits behind her clothes and her pet. The furniture is at the sides so it never hides her. The art is in `js/avatar.js` (`bg-room-` items). **Pets:** a **Pets** tab with six to buy (Hamster and Duckling 40 coins, Bunny, Kitten and Puppy 60, Baby dragon 90). One pet at a time sits beside her right foot in the picture; buying one brings it along, a second takes its place (the first is kept and comes back free from the tab), and **Send it home** puts it away. Pets are decoration only: they do not react to her practice, so missing a day never makes one sad. They are in backups, can be a saving goal, and the picture's description says "with a puppy". The art is in `js/avatar.js` (`pet-` items). **Seasonal tab:** 14 themed items, two for each of Spring, Easter, Summer, Autumn, Halloween, Winter and Christmas (a flower crown, bunny ears, heart sunglasses, a witch hat, a Santa hat, a Christmas jumper, backgrounds like Haunted night and Snowy hills, and so on, 40 to 70 coins). They are for sale **all year**, so nothing is ever missed; the seasons that are on now (by month on the device's clock) are listed first with an **In season now** label. They are bought, tried on, worn, saved for and kept in backups like anything else, and once she owns one it also shows in its own tab (Hats, Tops, Backgrounds) so she can swap it there. `A.SEASONS`, `A.inSeason` and `A.seasonal` in `js/avatar.js`. **Saving goal:** when she tries on something she cannot afford yet, **Save up for this** makes it her goal (one at a time; pick another to change it, or **Stop saving**). A bar and "12 of 40 coins" then show in My character, on the home screen (tap it to open the shop on that item), under the coins on every results screen ("28 coins to go for the Golden crown", then "You have enough!" with a **Buy it** button), and as a line in the Parent view. It is only a reminder: no coins are set aside, so she can still spend them elsewhere and the bar just goes back down, and buying the goal clears it. It is kept in the character, so it is in backups too (`A.setGoal` and `A.goalInfo` in `js/avatar.js`). Each learner has their own coins and character, they are kept in backups, and the Parent view's Progress tab shows coins earned, spent and saved in one line. Learners saved before this existed start with 8 coins for each star they already had.

## How answers are marked

The checker (`M.mark` in `js/core.js`) is generous about *how* an answer is written and strict about the maths:

- **Accepted:** `3 4`, `3,4` and `(3, 4)` for a point; `a square`, `isosceles triangle` and `obtuse angle` for a shape or angle name (an article, or the word "triangle", "shape" or "angle", is ignored, but never if that would leave nothing); `50p` or `£0.50` for fifty pence; `14:30` for 2:30pm; the unit when it is the right one (`3000 m`, `24 cm²`, `90 mins`), a pound sign on a pence answer, commas in big numbers.
- **Sent back, not marked wrong:** a 12-hour time with no am/pm, a number with letters or an unknown unit in it, a fraction or point that cannot be read, and a **wrong unit** (`3000 km` for `3000 m`). A short, kind note says what to change and the question is still open: twice for a format or am/pm slip, once for a wrong unit. If she types the same thing again it is marked as typed, so a wrong unit is still a real mistake. Nothing is recorded for the first attempt, so the slip does not cost her the first try. It works in practice, check-ups, lessons and guided practice.
- **Still wrong:** misspellings (`isoceles`) and anything that is a different number, shape or time. Tapping a choice for shape names is on the roadmap so the geometry is tested rather than the spelling.

`tests/generators.test.js` has a table of inputs for every kind of answer, and a sweep over every generated question that checks each wrong unit comes back as a unit slip, a 12-hour time without am/pm is sent back, every way of writing a point works, and no shape or angle name can be accepted for another.

## How it behaves

- **Practice modes:** a topic (10 questions), a single skill, mixed, or **Weak spots** (skills with recent accuracy under 75%).
- **Adaptive levels (1–3) per skill:** up after 4 right in a row, down after 2 wrong in the last 3. Parents can also set a level by hand in the **Parent view**, which also shows accuracy per skill and recent sessions.
- **Answer formats:** numbers (units, £ and commas are optional), fractions (`3/8`, equivalent fractions accepted), times (`4:35`, `7:40pm`, `15:30`), coordinates (`3,4`) and shape names.

## Tests

The site itself needs no install. The tests are the only thing that does (`npm ci` fetches Playwright, the browser driver, and axe-core, the accessibility checker).

```
sh tests/run-all.sh             # logic and question tests (plain Node, nothing to install)
npm ci && npx playwright install chromium webkit    # once, for the browser tests
node tests/browser/run.js       # drives the real site in Chromium
BROWSER=webkit node tests/browser/run.js    # the same tests in WebKit (Safari's engine, as on an iPad)
npm test                        # both
```

**Logic tests** (plain Node):

```
node tests/generators.test.js   # question generators
node tests/logic.test.js        # times tables check, term mapping, rewards, review scheduler
node tests/history.test.js      # progress log, baseline, journey figures, operation-vs-calculation, lessons, backup cleaning
node tests/slips.test.js        # column why: a wrong answer sorted into a slip (checked against an independent digit-by-digit model), the counts kept and cleaned, when the parent is told
node tests/lessons.test.js      # mini-lessons: step builders checked against plain arithmetic, every lesson well formed
node tests/pwa.test.js          # offline and install files agree: every file the page loads is saved, icons are the size the manifest says
node tests/keypad.test.js       # number pad: keys per kind of question, what each key does, every right answer can be tapped in
node tests/ranks.test.js        # ranks: the ladder, thresholds, where she is on it, moving up
node tests/celebrate.test.js    # celebrations: which moments get confetti and how big, and none under reduced motion
node tests/mascot.test.js       # the tiger: every line is kind and short, which line fits which moment, every mood draws
node tests/sound.test.js        # sounds: every tune exists, is short and soft, the wrong-answer sound is gentle, nothing plays without audio
node tests/summary.test.js      # the GitHub job summary the browser tests write
node tests/speech.test.js       # read aloud: the spoken wording of awkward questions, and no symbol or tag left in any generated question, explanation, worked step or lesson card
node tests/vercel.test.js       # vercel.json: strict Content-Security-Policy, sw.js never cached, nothing in the page the policy would block
node tests/ai-table.test.js     # the AI table in Privacy: files it names exist, the page only talks to its own site, no app code calls an AI service, and the page-view counter is the only request the app makes
```

`generators.test.js` also checks, for every word problem with the operation step, that the operation and bar model it names really produce the stored answer and that the picture does not print it. It generates 400 questions for every skill at every level and checks each is well formed, that its stored answer passes the checker, and (for the core arithmetic skills) that the answer matches an independent calculation from the question text. `run-all.sh` repeats the date-based tests in time zones that have clock changes.

**Browser tests** (`tests/browser/`, 408 of them, about three minutes) open the real page, from a local server and straight from `file://`, and do what a child and a parent do:

- Every one of the 50 skills draws a question at level 1 and level 3 with no junk text (`undefined`, `NaN`), and the right answer is accepted.
- A round start to finish: wrong answer, worked steps, similar question (recorded apart from her level), results, stopping part-way, levels moving up.
- Check-ups, the times tables check (including the 6-second timeout), the workings pad, reporting a question.
- Mini-lessons: offered after a check-up for weak skills, step-by-step cards, always skippable, nothing counted as practice, every pilot lesson played through on a laptop and a 320px phone, and the parent's before/since view.
- Column why: a wrong first try on Adding or Subtracting is counted as a slip, once, and changes no level, star or coin. The similar question, a check-up, other skills, an answer sent back to be rewritten and an answer that fits no slip add none. The counts survive a backup and restore.
- Column why, on screen: the line and tip read word for word for each slip, with the 3-and-half rule, the 21-day window and the early-indication tag at 10 first tries. It shows on the skill page, the stuck list, What to do next, the recommended card and the printed report (and the tip in the weekly summary), in light and dark, at every text size on a 320px phone, and offline.
- Word problems: the answer box stays locked until an operation is chosen, a wrong choice shows the bar model (and never the answer) and still counts as a miss, the operation and calculation are recorded apart, similar questions are not counted, every kind of bar model fits a 320px phone, and the parent sees the reason.
- What counts (Parent view): the panel is last on Progress for a new learner, one with progress and a damaged save, each row reads exactly as planned, and the stars, levels, practice-day, 2-minute go and stopped-round statements are proved against the real app (changing the wording or the behaviour fails a test), plus accessibility at every text size and 320px, no saved-data change and no request to another site.
- Parent view: levels, backup download, restore (preview, add, replace, rejecting bad files), several learners, migrating an old save, and surviving a damaged one.
- Privacy: the visit-counting script loads only on the public `vercel.app` site, never from a file, `localhost` or a home-network address, never when Do Not Track is on, never carries a learner's name, and the site works if it is blocked.
- Offline and install: once opened the site works with the network switched off and still remembers the learner, only the site's own files are saved (never the visit counter), the parent view explains how to install on this browser, an iPad or a file, and the browser is asked to keep the data once, after the first finished round, never on load.
- Number pad: appears by itself on a touch screen and not on a laptop, taps type and delete, Check and a hardware keyboard still work, the right keys for times, fractions, coordinates and the timed check, dimmed until a word problem's operation is chosen, in lessons and check-ups, the Parent view setting is remembered, and it fits a 360px phone with every key at least 44px.
- **Accessibility (axe-core):** every main screen is scanned against WCAG 2.x levels A and AA (names, roles, labels, contrast, landmarks), in light and dark, on a laptop and on a phone, plus a lesson page, a check-up question and the results. Anything axe finds fails the test and names the rule, the element and the screen. `KNOWN` in `tests/browser/specs/a11y.js` is where an exception would go, with its reason; it is empty. A guard test checks that axe really does flag a picture with no description and a button with no name. The first run found: progress bars with no name, the learner and My character buttons whose names left out words shown on them, dimmed menu items too faint to read, and number pad keys named "seven" while showing "7" (voice control says what it sees).
- Phone, tablet and laptop widths: nothing scrolls sideways on any main screen, the phone menu slides in and out, the sidebar folds, keyboard-only use, every control has a name a screen reader can read.

Each test starts with empty storage, a fixed date (2 Dec 2026) and a seeded `Math.random`, so a failure replays. Every pull request runs them in both Chromium and WebKit. A test can opt out of an engine with `skip('reason')`; skips are listed in the output. Options: `BROWSER=webkit` (or `chromium`, the default), `-g text` runs only tests whose name contains the text, `HEADED=1` shows the browser, `SEED=123` changes the random sequence. A failing test saves a screenshot and the page HTML to `tests/browser/artifacts/`. To read the question on screen the tests wrap each skill's generator after the page loads; the app is not changed for them.

**On GitHub:** `.github/workflows/ci.yml` runs both on every pull request and every push to `main`. The browser tests run with `RETRIES=1`: a test that fails and then passes on a second go is called **flaky**. The job stays green, but the test is named in a warning, in the run's **job summary** (totals, flaky tests with how they failed, failures, slowest tests) and its first failure is kept; a test that fails twice fails the job. Screenshots and page HTML of any failure or first-failure are kept for 14 days. Locally `RETRIES` is 0, so a flaky test shows up straight away.

## Today's practice (spaced review)

Skills she has got right come back after about **1 day, 1 week, 2 weeks and 2 months** (then every 4 months), so they stay learned instead of fading. **Today's practice** (sidebar, home screen, Parent view) is a ten-question mix: up to three skills that are due for review (two questions each, marked "Remember this?"), then weak spots and this term's work. It opens on a short preview first: each skill in the mix with how many questions, when she last practised it and why it was picked (a refresher, tricky last time, this term's work), then Start plays exactly that mix.

- **Joining the schedule:** a skill enters when, in a finished round, she gets at least 2 first-try answers and at least 75% of them right. It is then due the next day.
- **A review** (a due skill, 2 or more first-try answers): 75% or better moves it to the next gap; below that, it drops a stage and comes back tomorrow. Practising a skill *before* it is due never moves it on (spacing needs time); doing very badly early brings it forward. After a long break it moves up one stage at a time, from today.
- **Only first tries count**, so worked steps and similar questions cannot push a skill further out, and **a round that is not finished changes nothing**.
- **Not overwhelming:** at most 3 skills are reviewed a day, due skills that are waiting are never used as filler, and no more than 4 skills are scheduled for the same day (extras are nudged a day or two later).
- The results screen has a **Memory check** ("you remembered it! Next review in 7 days" / "a bit rusty, we will check it again tomorrow"), the sidebar shows how many skills are due, and the Parent view has a **Review schedule** and a **Next review** column. Passing a review after two weeks or more earns the **Long memory** badge.
- The logic is in `js/review.js`; the intervals and limits are constants at the top of that file.

## Learning from a mistake

After a wrong answer in practice she sees the question worked out step by step, then is offered **Try a similar one** (Enter does the same; **Skip** carries on). The similar question is a *twin*: the same skill and level with the same structure, so a missed "10 more than 493" (which crosses a hundred) gets another that crosses a hundred, not an easy one like 586 + 10.

- **Worked steps** are drawn as counters in a place value chart for place value (10, 100, 1000 more or less, including swapping ten tens for a hundred) and for column addition and subtraction (the first carry or exchange). Other skills show their written explanation for now, and still get a twin.
- **Recorded separately.** The first answer counts for her level, streak, weak spots, stars and the round's score exactly as before. The similar question is stored on the skill as "after help" (shown in the Parent view's All skills table) and never changes her level, so getting the twin right is not treated as mastery. The round's results list them in their own section, and a **Bounce back** badge rewards getting one right.
- A twin is not one of the round's ten questions, so the progress bar does not move. Check-ups and the times tables check do not offer it.
- To give a skill worked steps and a structure-matched twin, its generator adds `sig` (a short structure label) and `meta` (the numbers) to its questions; see `js/support.js`.

## Word problems: choose the operation

Most addition/subtraction and multiplication/division word problems are asked in **two steps**: first she picks the operation (**+ − × ÷**, by tapping or with the keys + - * /), then she works it out. The answer box is locked until she has chosen.

- **Wrong operation:** she is told which one the story needs and why ("Sharing equally means splitting into equal groups, so divide"), sees the story drawn as a **bar model** (parts joined, a whole with a part taken away, two bars compared, equal groups, or a total shared out), and can still work out the answer. The picture never shows the answer.
- **Counts as right first time only if both steps are right.** So her level, stars and streak are as honest as before.
- **Recorded in two parts:** operation chosen right or wrong, and, only when the operation was right, whether the calculation was right. A sum after a wrong operation is not held against her calculation, because the operation had been shown by then. The similar question after a mistake also asks for the operation, but is stored as "after help" like any other.
- **Not every problem has the step.** A problem that needs two different operations (for example "buy 4 packets of 6 cards, give 5 away") is asked as before. Check-ups and the times tables check never show the step: they measure, they do not teach.
- **For the parent:** on the Progress journey, a stuck word-problem skill says why ("Chose the wrong operation 4 of 6 times; when it was right, the calculation was right 2 of 2" or "Chose the right operation 5 of 6 times, but the calculation was wrong 4 of those 5"), with a tip that matches the cause, and a **Word problems** panel shows both figures for each skill. A reason is only given from at least 3 questions and tagged *early indication* under 10. The logic is `History.why` in `js/history.js`.
- To give a word-problem template the step, wrap its question with `wp(Q(...), op, model, why)` in `js/skills-number.js`; `tests/generators.test.js` checks the operation and the model really produce the stored answer.

## A "why" for column addition and subtraction

A stuck word-problem skill says whether the operation or the calculation is going wrong. Adding and Subtracting (column method) now say **which slip** their wrong answers look like. Plan: `docs/plans/why-for-other-skills/`.

- **What is counted.** In a practice round, each wrong first-try answer on those two skills is compared with the numbers in the question (`Support.slip` in `js/support.js`; nothing new is asked of her). The first rule that fits names it: **forgot to carry** (each column added with nothing carried), **took the smaller digit from the larger** (subtracting, no exchange), **exchanged but did not reduce** (the ten was added but the next column was not taken down by 1), or a **basic fact slip** (out by 1 or 2 in one column). An answer that fits none is still wrong and just gets no label. The similar question after a mistake, hints, check-ups, papers, checkpoints, skill checks and Fact and story never count.
- **What is kept.** Four counts per skill per day on the progress log (`xc`, `xf`, `xs`, `xe`), never the typed answer. They are in backups and cleaned on restore (together never more than that day's wrong answers). They change no level, star, coin, badge or review date.
- **What the parent sees.** Over the last 21 days, the most common slip is named when it has at least 3 wrong answers, is at least half of all her wrong first tries and no other slip is as large ("Most wrong answers (4 of 6) look like exchanging but not taking 1 off the next column."), with a one-line tip, tagged "early indication" under 10 first tries. It shows where the word-problem line does: the skill page, the stuck list, "What to do next", the Recommended next card and the printed report (the weekly summary shows the tip). A mixed picture, a tie or too few shows nothing.
- It says "look like": a slip is a guess from the digits. Parent only: the child's screens do not change.

## Mini-lessons (teaching before practice)

After a check-up, a weak skill that has a lesson is offered a short one before the exercises: **Learn first**. Practising stays one click away, and every card has **Skip**. A lesson is a few cards:

1. **The idea**, in a few plain sentences, usually with a picture (fraction bars, an area model, bar models).
2. **Two worked examples**, each revealed **one step at a time** (tap "Next step"). Column subtraction walks through every exchange, including across zeros; division shows the chunks; place value and column addition show the counters chart.
3. **Your turn**: one question with a hint on request. A wrong answer gets a kind message and the worked answer, and the lesson carries on to practice.

- **Where it is offered:** the check-up results screen, and the check-up hub's "Practise these next" panel. Up to 3 lessons at a time, weakest skill first. It is not on the home screen or topic pages. An on-demand "show me how" button is an easy next step once the teaching has been reviewed.
- **Pilot set (8 skills):** column addition, column subtraction, 10/100/1000 more or less, multiplying 2- and 3-digit numbers, dividing with chunks, equivalent fractions, adding and subtracting fractions, and choosing the operation in word problems. The teaching text was drafted by Claude and edited by me, and lives in `js/lessons.js` and is meant to be read and corrected by a teacher.
- **Examples are generated,** from the same question generators as practice, so each lesson shows fresh, correct examples. The step-by-step builders for subtraction and division are checked against plain arithmetic on 30,000 random cases each.
- **A lesson never counts as practice.** Answers inside a lesson are not first tries and cannot change her level, stars or streak. Finishing a lesson is logged per skill per day (skipping or stopping is not).
- **For the parent:** the Progress journey has **Lessons: what happened next?**, showing first-try accuracy on each skill before the lesson and since, with early-indication tags and a plain note that it shows what followed a lesson, not that the lesson caused it.
- To add a lesson, add an entry to `DEFS` in `js/lessons.js` (title, idea, hint, optional picture). If its explanation is not already step by step, add a step builder like `subSteps`.

## Find my gaps (check-ups)

One short, adaptive check-up per topic that finds what she already knows and what to work on. Each skill gets 2 or 3 questions, starting in the middle:

- level 2 right, then level 3 right: **Strong**
- level 2 right, level 3 wrong, level 2 right again: **Secure**
- anything in between: **Getting there**
- level 2 wrong and level 1 wrong: **Practise next**

"Secure" needs level 2 right twice, so one slip or one lucky guess can't settle a skill. There is no right/wrong feedback during a check-up (so it measures rather than teaches) and a **Not sure** button counts as a miss without guessing. Each skill's result sets its starting practice level, feeds **Weak spots**, and shows on the topic page, the check-up hub and the parent view. Quitting keeps the skills already finished. Topics from this term come first.

## Workings pad

A **Workings** button on practice and check-up questions opens a pad for jotting working out (column sums, partitioning, number lines), on squared or plain paper. It works with a finger, a stylus or a mouse (when a stylus is in use, a resting palm is ignored), with three pen colours, a rubber, undo and clear (undo also brings back a cleared pad). It sits beside the question on wide screens and below it on phones, stays visible next to the explanation after checking, and clears for the next question. Whether it is open, and the paper type, are remembered per device. It is deliberately left out of the times tables check, which has no workings in the real one. Workings are not saved.

## Back up and restore

Progress lives only in the browser, so the Parent view has a **Back up and restore** panel: download a backup file (everything, or just the current learner) and restore it later or on another device. Restoring shows a preview first, then lets you **add** the learners from the file as new ones (nothing is overwritten, and clashing names get "(restored)") or **replace** everything on the device. The file is treated as untrusted: it is checked and cleaned (types, ranges, only known skills and badges, no scripts or prototype tricks), anything that isn't a backup is refused with a reason and nothing changes, and files over 5 MB or with more than 12 learners are limited. Backups are plain JSON and contain no device settings.

## Reporting a question

Questions are generated, so some will be odd. Every practice and check-up question has a small **Report** button (not in the timed times tables check): pick what's wrong (answer, unclear, picture, difficulty, other), add an optional note, save. The Parent view lists the reports, with **Copy for sending** (readable text with the skill id, level, question, expected answer and what she typed) and **Download with pictures** (JSON including the SVG, for picture problems). Reports are about the questions, not the child: they hold no name and are shared by every learner on the device. The newest 60 are kept.

## Progress journey

The Parent view opens a **Progress journey** page that shows progress over time, built on a progress log that is kept from now on.

- **The log.** For each skill and each day: first tries and how many were right, similar questions after a mistake and how many were right, her level at the start and end of the day, and any check-up status. It is kept for about a year, lives on the learner's profile and is included in backups (a damaged or missing history in a backup is replaced, never trusted). Check-up questions are not counted as practice, only their result.
- **Baseline.** The first check-up result for each skill is kept for good, even if the check-up is retaken. Practice from before the log existed can't be recovered, so existing learners get one approximate starting point (their old totals and check-up, labelled as such), not a made-up history.
- **The page, from the big picture to one skill.** Three levels, each with a back button:
  1. **Overview.** The headline first: **"30 of 50 skills secure, up from 10"**, a bar for the start and one for now (Strong, Secure, Getting there, Practise next, Not tried yet) with the exact counts in a table under it. Then a card for each of the 8 topics (its own count and bar), a **Milestones** list (moved up a level in practice, a later check-up better than the one before, a finished lesson; the first check-up and levels set by hand are not milestones), then the existing detail: right-first-time accuracy week by week, **what to do next**, **what has moved**, **what is stuck** (at least 6 first-try questions over 2+ days in the last 3 weeks, under 60% right) and the lesson, guided-practice and word-problem panels. Skill names in the lists open that skill.
  2. **Topic.** The topic's own start-vs-now bars and each skill as a row: start and now status, level, accuracy and a *stuck* tag.
  3. **Skill.** Where it started and stands, its level, accuracy overall and over the last 3 weeks with a weekly chart, the operation-or-calculation "why" for word problems, the lesson before/since and guided-practice help, its own milestones, a **Day by day** table and a **Practise this skill** button.
- **What "secure" means.** One word per skill, in the check-up's own words (`History.state` in `js/history.js`), worked out the same way for the start and for now so the two are comparable. Where she has answered at least 5 questions first time on a skill, practice decides: working at Level 3 with 8 in 10 right is Strong; Level 2 or 3 with 7 in 10 is Secure; half right is Getting there; less is Practise next. Otherwise the check-up result is used, and a skill with neither is Not tried yet. The headline counts Secure and Strong together. "At the start" is her first check-up, or (for older learners) what she had done before tracking began. The figures are an indication, and the page says how they are worked out.
- **Printable report.** **Printable report for parents' evening** (on the journey page and the Parent view) opens a one-page A4 summary: the learner's name and date, the headline (skills secure, start vs now) with the two bars, the last 2 weeks against the 2 before, the weekly chart, a row per topic with its secure count from start to now and a bar, the top skills that moved and the top that are stuck (each list capped, with "and N more"), and one suggested next step. It uses the same data and the same *early indication* tags as the journey, and only first-try answers. **Print or save as PDF** uses the browser's own print window, and the file is named after the learner and date. A browser test prints it to PDF and checks it is one page even with every list full. On a 320px phone it never scrolls sideways at any text size (Normal, Large or Larger); a browser test checks that. It does not appear until something has been recorded.
- **Recommended next (Parent view).** The first card in the Parent view gives one suggestion with its evidence and a **Practise this skill** button, e.g. "Value of a digit: 2 of 8 right first time over the last 3 weeks, and 2 of 4 right after a worked example", with the *early indication* tag when it rests on few questions and the operation-or-calculation "why" for word problems. It is the same suggestion, in the same words, as "What to do next" on the journey (they share one function, `nextStepBody`). It is a stuck skill, else a check-up gap she hasn't practised since, and the card is left out when there is no evidence rather than inventing one.
- **Honest about small samples.** Figures built on few questions are tagged *early indication*. Levels set by hand don't count as moving up, and after-help answers are shown but never mixed into first-try accuracy.

## Learners

More than one child can use the same browser: the sidebar footer switches learner or adds one, and each has their own levels, stars, badges and check-up results. Older single-learner saves are migrated automatically. Progress is still stored only in that browser on that device. Removing a learner or resetting progress is in the Parent view.

## Navigation

A left sidebar holds the options: Home; Practise (Find my gaps, This term, Mixed practice, Weak spots, Times tables check); a single **Topics** row that unfolds the eight topics (folded to start with, and it opens by itself when she goes into a topic); and Trophies, Parent view and the learner switcher pinned at the bottom. With the topics folded it fits without scrolling on windows down to 600px tall; if the topics are open on a short window only the middle list scrolls and the top and bottom stay put. It can be folded down to icons (remembered per browser), and on phones it is a slide-out menu. It hides during a round so the question has the whole screen; the ✕ button leaves the round.

**Tooltips** are a small themed pill beside the item (not the browser's own tooltip), on mouse hover and keyboard focus, never on touch. With the menu folded to icons they name each item; in the full menu they only appear where there is something extra to say ("Unlocks after a few rounds", "3 skills to review", "Taught this term", "Switch learner"). The same extra text is given to screen readers all the time, and every menu button has an `aria-label`, so the folded menu still has names. Every other hint in the app (Listen, Report a problem, the workings pad tools, the streak calendar dates) uses the same pill, below the button and kept on screen. To add one, give an element `data-tip="text"` (never `title`, which brings back the browser's own box; a test fails if one appears), plus `data-tip-label` for icon-only items and an `aria-description` where the element has a visible name.

## Privacy

- **Progress stays in the browser.** Names, answers, levels, stars and history are stored on the device (localStorage). Nothing is sent anywhere. Backup and restore is how progress moves between devices.
- **The offline worker handles the site's own files only.** It never sees a learner, an answer or a request to another site, and it leaves the visit counter alone.
- **No accounts, no cookies, no ads.** The font is bundled, so there are no requests to Google either.
- **Anonymous visit counting on the public site only.** The hosted site (on `vercel.app`) uses Vercel Web Analytics to count page views: how many visits, which country, device and referring site. It sets no cookies and never sees a learner's name, answers or progress, because the app makes no custom events. It is skipped when the browser sends Do Not Track, and it does nothing at all when the site is opened from a file, from `localhost` or from a home-network address. The code is `js/analytics.js`.

### Where AI is and is not used

No AI runs inside the site, and nothing about a child is ever sent to one. AI was used to build the site and to check it. I decide what ships.

| Where | AI used? | What happens | Why |
|---|---|---|---|
| Marking a child's answer | No | Fixed rules in `js/core.js` (`M.mark`) decide right, wrong or "sent back". | A mark must be the same every time, and a wrong stored answer is the worst bug. |
| Making the questions | No | Generators in `js/skills-number.js` and `js/skills-other.js` build each question from rules and random numbers. Tests check that each stored answer passes the checker, and for the core arithmetic skills that it matches an independent calculation. | So the maths can be checked, not trusted. |
| The Parent view's figures, "why" lines and tips | No | Counted and worded by fixed rules in the code (for example `js/history.js`). Small samples are labelled "early indication". The wording of the lines and tips is fixed text written during the build, with Claude's help like the code, and has not been reviewed by a teacher. | A parent should see counts, not a guess. |
| A child's name, answers and progress | Never leave the device | They stay in the browser on the device. `vercel.json` only lets the page talk to its own site (`connect-src 'self'`), and the app makes no network request for them. | Child data stays on the device. |
| Anything that runs while a child uses the site | No | The app does not call an AI service. Its only other request is the anonymous page-view count on the public site (see above), which never carries a child's data. It works with the network off. | Predictable, private, and free of ongoing cost. |
| Writing the code, tests and documentation | Yes | Claude Code wrote and refactored them under my direction. I set the goals and the order, and I decide what is safe to ship. | To build faster, with a person responsible for what counts as done. |
| Checking the work | Yes | Fresh Claude agents review a change, test it and check release wording against the code (`.claude/agents/`). Their reports are advice: I read them and decide. | A second look catches slips. It can miss things, so it does not replace my review. |
| The first draft of the 8 pilot lesson texts | Yes, then edited by me | Claude drafted the wording in `js/lessons.js` and I edited it. The numbers and steps in the worked examples are computed by code, not written by AI. | Lessons are hard to write well. **No teacher has reviewed them yet**, and this row stays until one has. |
| Release notes and "what's new" copy | Drafts only | Claude drafts, every claim is checked against the code, and I approve the exact text. Nothing is sent or posted by a tool. | Words for parents must be true, and I am answerable for them. |

Marks, questions and figures are rules, so a parent can check each against the code. If AI is ever added to the app, a row is added here in the same change.

## Hosting: headers and a custom domain

`vercel.json` sets the headers the hosted site is served with: a strict Content-Security-Policy (scripts only from the site itself, nothing from other hosts, no framing), `nosniff`, a referrer policy, the offline worker `sw.js` always revalidated so an update reaches the tablet, and moderate caching for fonts and icons. The test server applies the same file, so every browser test runs under the real policy and a blocked script, style or font fails the test (this caught the font, which is embedded as a `data:` URL, before it shipped). `tests/vercel.test.js` also checks the page has no inline scripts or `onclick=` attributes. Anything new that loads from another site has to be added to the policy on purpose.

**Moving to a custom domain** (checklist):
1. Add the domain in Vercel (Project, Settings, Domains) and set it as production.
2. Add the hostname to `PUBLIC` in `js/analytics.js`, or visit counting silently stops (it only counts on `*.vercel.app` today). Update the privacy tests and the Privacy section to match.
3. Installed copies on a tablet belong to the old address, so they would need installing again, and progress (stored per address) would need a backup and restore. Do this move once, early.
4. A custom domain is public by default, so the Vercel login in front of `vercel.app` addresses no longer applies to it.

## Design and font

The look is a small token-based stylesheet (`css/style.css`, colours and sizes as CSS variables at the top). The font is [Figtree](https://github.com/erikdkennedy/figtree) (SIL Open Font License, see `fonts/Figtree-OFL.txt`), bundled and inlined in `css/font.css` so it works offline and from `file://`, with no requests to Google. To swap fonts, replace `css/font.css` and the `--font` variable.

## How this was built

My background is front-end QA, product management and engineering delivery. I built this by **directing Claude Code**: I set the goal, made the product decisions, decided the order of work and what counted as done, and held the quality bar. Claude wrote the code, and every commit credits it as co-author. The whole thing, from first commit to the tests and CI described below, took about a day. This section is about that process, not just the product.

### The product, in three jobs
Every feature had to serve one of these, in this order (the roadmap's table scores progress against them):

1. **Find the child's weak spots.** Adaptive check-ups, and a "weak spots" list from recent accuracy.
2. **Build those skills.** Adaptive levels, worked steps and a similar question after a mistake, spaced review, and a two-step word problem with a bar model.
3. **Show the parent honestly.** A progress journey: where she started, what moved, what is stuck and what to do next.

### How I ran it
- **Small, reviewable pull requests.** One purpose each, merged to `main` (12 at the time of writing). The history reads as a sequence of decisions.
- **Alignment before building.** Before each piece I answered questions about audience, priority and scope, then agreed the order. For example, I put CI and browser tests before more features, and put the printable report after the "why" data it needs.
- **Evidence over enthusiasm.** The roadmap sits next to the code. It records what feedback came from where (a child, a parent, a former teacher and a general review), and it notes where I chose to wait: accounts and sync are on hold until losing data on one device actually hurts.
- **Feedback changes the plan.** A friend who is a former teacher asked a simple question: "does it actually include any teaching?" It did not. Practice came with explanations only after a wrong answer. Mini-lessons became the next thing built, designed around her suggestion (a short lesson with examples after the check-up, before the exercises).
- **A use-it-first pause.** The plan includes a stretch of real use before the next feature, so the next decision rests on what a child actually does rather than on a guess.

### Decisions that were mine, and why
| Decision | Why |
|---|---|
| First-try answers are kept apart from answers after help | So help can't inflate a level, a streak or a "mastered" label. |
| Small samples are tagged "early indication" | A parent shouldn't read a trend into five questions. |
| Word problems are two steps: choose the operation, then calculate | The cheapest way to tell "wrong operation" from "wrong sum" without extra screens. |
| A question counts right only if both steps are right | Levels and stars keep their meaning. |
| A sum after a wrong operation is not held against her calculation | She had been shown the operation by then, so it would blur the diagnosis. |
| Problems needing two operations keep the old format | There is no single right operation to ask for. |
| Check-ups and the times tables check never show the step | They measure; they don't teach. |
| No accounts, no tracking, progress stays on the device | It's a child's data. Backup and restore covers moving between devices. |
| The "why" is only built for word problems so far | One honest, tested example before generalising. |
| A lesson never counts as practice, and skipping is always allowed | Watching a lesson must not change a level, a streak or a star, and teaching should never block practice. |
| Lessons start as a pilot of 8 skills, offered only after a check-up | Teaching content needs a teacher's eye; get the format right on a few before writing 50. |

### Quality gates
- **Generated-question tests.** Every skill at every level, 400 questions each, checked for well-formedness, that the stored answer passes the checker, and (for core arithmetic) that it matches an independent calculation from the question text. Word problems also check that the operation and bar model they declare really produce the stored answer, and that the picture never prints it.
- **Logic tests in six time zones**, because date arithmetic (streaks, the review schedule, weekly history) only goes wrong where clocks change.
- **408 browser tests** driving the real site in Chromium and WebKit (Safari's engine), under the same headers the hosted site sends: every skill at two levels, full rounds, backup and restore with hostile files, damaged and old saves, and phone, tablet and laptop widths.
- **CI on every pull request** runs both suites. See [Tests](#tests).
- **Break it on purpose.** After writing tests I had the app deliberately broken (four ways for the first browser suite, five for the word-problem feature) to check the tests noticed.

### What the quality gates found
- The Parent view scrolled sideways on phones (a select sized to its longest option).
- The Progress journey chart scrolled sideways on a 320px phone once it had data.
- The progress bar never told screen readers how far through a round the child was.
- Add/subtract word problems could have an answer of 0 (about 1 in 400, when two random numbers matched).
- **One of my own tests was silently not testing anything.** A scripted edit failed without an error, so the "bar model never shows the answer" check didn't exist. Breaking the app on purpose exposed it. That is why the break-it step is there.

### What the AI did, and what it didn't
The table under [Privacy](#where-ai-is-and-is-not-used) sets this out row by row. In short: Claude wrote and refactored the code, the tests and the documentation, and it ran the checks. It did not decide what to build, in what order, what "done" meant, or what was safe to ship. It also made mistakes I had to catch: scripts that silently did nothing, and a helper that stripped the field a test needed. Treating it like a fast developer who needs clear acceptance criteria and a test suite worked better than treating it as an oracle.

### What is still unproven
- **Real devices.** Tested on Chrome and emulated phone sizes. A real tablet, Safari, and finger or stylus input on the workings pad are not yet checked.
- **Real use.** A few sessions so far. The levels, the question difficulty and the parent view haven't had sustained use.
- **Content review.** The questions and the 8 pilot lessons (teaching text drafted by Claude and edited by me, and worked-example steps that are computed and tested) have not been reviewed by a teacher, and skills are not yet mapped to the national curriculum statements. Whether the lessons actually help is also unproven: the parent view shows what followed a lesson, not that the lesson caused it.
- **Accessibility.** Names, keyboard use and reduced motion are tested. A colour contrast audit and a screen reader pass are not.
- **Structure.** `js/app.js` holds most of the screens (about 1,400 lines) and is only covered through the browser. The tests also reach into the app by wrapping the generators. If that structure changes, the test helper needs updating.

### Where it could go
See [ROADMAP.md](ROADMAP.md). Next are a printable one-page report for parents' evening, worked-step pictures for more skills, and a "why" for written multiplication and division (column addition and subtraction have one now).

## Files

- `js/core.js`: random helpers, number formatting, answer checking
- `js/visuals.js`: SVG/HTML for clocks, shapes, grids, charts, bar models
- `js/skills-number.js`, `js/skills-other.js`: the question generators, one function per skill
- `js/mtc.js`: times tables check questions, timings and tricky-fact tracking
- `js/fluency.js`: Quick facts (add, subtract, times, divide): the facts, how a round is picked, how a missed fact comes back, best times
- `js/path.js`: My path: topic checkpoints, what opens them, and the next step through the topics to the full papers
- `js/pairs.js`: Fact and story: a times tables fact and a story with the same numbers, and what her choice of operation says
- `js/wins.js`: skill checks ("Show you've got it"): the five-question check on one skill and the come-back check three days later
- `js/papers.js`: Practice papers: the four-step ladder for the arithmetic and reasoning papers, building a paper from the skills, marking by topic
- `js/review.js`: the spaced review scheduler and the plan for Today's practice
- `js/lessons.js`: the mini-lessons (teaching text, worked-example steps, step builders)
- `js/support.js`: twin questions, worked place-value steps for the "learning from a mistake" flow, and the column-slip classifier (`slip`)
- `js/diagnostic.js`: the check-up engine (which question next, and what each result means)
- `js/history.js`: the progress log and the journey figures (pure logic)
- `js/scheme.js`: skills per term (White Rose Year 4)
- `js/rewards.js`: stars, day streak and badges
- `js/avatar.js`: coins, the shop and the character (drawn as SVG, no image files)
- `js/keypad.js`: the number pad (which keys a question needs, what a key does, and the code that puts it on the page)
- `js/speech.js`: read aloud (turns a question into spoken words, then uses the browser's voice)
- `js/ranks.js`: the rank ladder, worked out from coins earned
- `js/celebrate.js`: confetti for a perfect round, a new badge or a level-up (what deserves a cheer, and the drawing)
- `js/mascot.js`: Tango the tiger (his lines, which fits which moment, and all of his art)
- `js/sound.js`: the optional sounds (a right-answer chirp, a gentle wrong-answer tone and three cheers), made with WebAudio
- `js/theme.js`: dark mode, text size and font, applied before the page paints
- `js/pwa.js`, `sw.js`, `manifest.webmanifest`, `icons/`: installing as an app, the offline worker, and asking the browser to keep the data. When you add a file the page loads, add it to `PRECACHE` in `sw.js` (`tests/pwa.test.js` fails if you forget) and bump `VERSION`
- `js/analytics.js`: anonymous visit counting, public site only (see [Privacy](#privacy))
- `css/style.css`, `css/font.css`, `css/font-readable.css`: theme and the bundled fonts
- `js/app.js`: screens, sessions, levels, saved progress
- To add a skill: write a `gen(level)` function returning `Q(prompt, answer, {kind, explain, ...})` and list it in its topic.
- `CLAUDE.md`, `.claude/`, `docs/plans/`: how work is planned and checked (ideas, plans of record, spec and QE review by Claude agents). See `docs/plans/README.md`; ideas live on the never-merged `ideas` branch
