---
title: "Be clear about what counts: test cases"
slug: parent-clear-what-counts
spec: spec.md
author: James Whittle-Hall (@Jameswh91)
created: 2026-12-14
---

# Be clear about what counts: test cases

Written from `spec.md` and the approved `prototype/basic/` pages only. Nothing here was taken from the code.

How to read these cases:

- "The panel" means the new **What counts** panel at the end of the Parent view's Progress tab. "The fold" means a "How does this work?" fold.
- Every Automated (browser) case runs in Chromium and again in WebKit (Safari's engine). A case passes only if it passes in both.
- Today's date in every case is the fixed date **2 Dec 2026**, as the browser tests use.
- Each AC-10 case quotes the panel sentence it is checked against. The test reads that sentence from the live panel and compares it with the quoted text, so the case fails if either the behaviour or the wording changes.
- A round means a practice round of 10 questions. One test has a 60 second timeout, so each behaviour below is its own case and starts from fresh data.
- Where the case says "read" a number, the places are: stars on the round's results screen; coins on the Coins panel (Progress tab); practice days on the Practice days panel (Progress tab); levels and the Review schedule on the Skills tab. Where each number is read is a test note, see "Resolved questions and test notes".

## Shared test data

All learners are called Mia. Fixed date: 2 Dec 2026.

- **Mia with no progress.** A brand-new learner. No answers, no rounds, 0 coins earned, no practice days. Rank Spark (1 of 10).
- **Mia with some progress.** 90 coins earned, 40 spent in the shop, 50 saved, saving for the Tiger hat (50 of 80 coins), rank Explorer (2 of 10). Three practice days recorded: 28, 29 and 30 Nov 2026 (none for 2 Dec 2026). Answers recorded on several skills in more than one topic, with a mix of levels.
- **Mia with a damaged save.** Mia's saved data in the browser has been cut off part-way so it cannot be read in full. (A save that is missing altogether is the same as Mia with no progress.)
- **Mia with a skill at Level 2 about to go up.** As "Mia with some progress", plus one named skill at Level 2 whose last 3 first-try answers are all right. The next right answer is the 4th in a row. (When seeding, the stored streak must be 3, because the app moves a level up when the streak reaches 4.)
- **Mia with a skill at Level 2, 2 right in a row.** As "Mia with some progress", plus one named skill at Level 2 whose last 2 first-try answers are right and the answer before them was wrong. The next right answer is the 3rd in a row, not the 4th.
- **Mia with a skill at Level 1 about to go up.** As "Mia with some progress", plus one named skill at Level 1 whose last 3 first-try answers are right, in a topic where the topic card star total can be worked out from the Skills tab.
- **Mia with a skill at Level 3 with 8 in 10 recent right.** As "Mia with some progress", plus one named skill at Level 3 with 10 recent answers, 8 right, the last 3 all right. Used when a level can go down.

## Slice 1: What counts panel

### Where the panel is and what rows it has (AC-01)

### TC-01 The panel is last on the Progress tab for a brand-new learner
- **Covers:** AC-01
- **Type:** State
- **Automation:** Automated (browser)
- **Preconditions:** Mia with no progress. Light theme, default text size, wide screen.
- **Steps:**
  1. Open the site and open Parent view. It opens on the Progress tab.
  2. List the panels on the tab from top to bottom by heading.
  3. Read the panel after Coins.
  4. List the bold term at the start of each row in the panel.
- **Expected result:** The last panel on the tab is headed "What counts". The panel directly before it is headed "Coins". Nothing comes after "What counts". The panel has nine rows, with these terms in this order: "Stars, coins and badges", "Levels", "Skill stars", "Practice days", "Review schedule", "Other activities", "Skill labels", "First tries and help", "Early indication".
- **Prototype:** BasicEmpty.html

### TC-02 The panel is last on the Progress tab for a learner with progress
- **Covers:** AC-01
- **Type:** Positive
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress. Light theme, default text size, wide screen.
- **Steps:**
  1. Open the site and open Parent view on the Progress tab.
  2. List the panels from top to bottom by heading.
  3. List the bold term at the start of each row in the "What counts" panel.
- **Expected result:** "What counts" is the last panel, directly after "Coins". The Coins panel still shows 90 coins earned, 40 spent, 50 saved. The panel has the same nine terms in the same order as TC-01.
- **Prototype:** BasicMain.html

### TC-03 The panel shows for a learner with a damaged save
- **Covers:** AC-01
- **Type:** State
- **Automation:** Automated (browser)
- **Preconditions:** Mia with a damaged save. Light theme, default text size.
- **Steps:**
  1. Open the site.
  2. Open Parent view on the Progress tab.
  3. List the panels and the nine row terms as in TC-01.
- **Expected result:** The Parent view opens without an error screen. "What counts" is the last panel, after "Coins", with the same nine terms in the same order as TC-01. The row text is identical to the text for Mia with no progress.
- **Prototype:** BasicEmpty.html (its note says a damaged or missing save looks the same)

### TC-04 The panel is plain visible text with no buttons or settings
- **Covers:** AC-01
- **Type:** Negative
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress.
- **Steps:**
  1. Open Parent view on the Progress tab. Do not click anything.
  2. Look at the "What counts" panel.
  3. Look for any fold ("How does this work?"), button, link, switch or field inside the panel.
- **Expected result:** All nine rows are visible straight away without opening anything. The panel contains no button, link, switch, field or fold. Each row is a bold term with its text beneath.
- **Prototype:** BasicMain.html

### TC-05 The panel is still last and unchanged after a reload
- **Covers:** AC-01
- **Type:** Persistence
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress.
- **Steps:**
  1. Open Parent view on the Progress tab and read the text of the "What counts" panel.
  2. Reload the page. Open Parent view again.
  3. Read the panel again.
- **Expected result:** After the reload the panel is still the last panel after "Coins", with the same nine rows and exactly the same text as before.
- **Prototype:** BasicMain.html

### TC-06 The existing Progress-tab panel order test now expects the new panel
- **Covers:** AC-01
- **Type:** Positive
- **Automation:** Manual (steps 1 to 3 are the existing automated test; step 4 is a one-off check)
- **Preconditions:** The existing browser spec `parent.js` has a test of the Progress panel order. Run it in Chromium and in WebKit.
- **Steps:**
  1. Open the test of the Progress panel order in `parent.js`.
  2. Read the list of panels it expects.
  3. Run it in both engines.
  4. As a one-off check in a scratch copy only, remove the "What counts" panel and run the test again.
- **Expected result:** The expected list ends with the Coins panel followed by the "What counts" panel (it no longer ends at Coins). The test passes in both engines. In the scratch copy without the panel the test fails.
- **Prototype:** Not applicable

### What each row says (AC-02 to AC-09)

Each of these cases reads the row's text from the panel and compares it with the exact wording of the matching row in the spec's Design table. Run each with Mia with no progress, then repeat the read with Mia with some progress and with Mia with a damaged save: the text must be identical for all three.

### TC-07 Stars, coins and badges row wording
- **Covers:** AC-02
- **Type:** Positive
- **Automation:** Automated (browser)
- **Preconditions:** Mia with no progress; repeat with Mia with some progress and Mia with a damaged save.
- **Steps:**
  1. Open Parent view on the Progress tab.
  2. Read the first row of the "What counts" panel.
- **Expected result:** The bold term is "Stars, coins and badges". The text is exactly: "Only when a round or check is finished with at least half right: 1 star for half right or better, 2 for 7 in 10 or better, 3 for 9 in 10 or better. Under half earns none, so guessing does not pay. A finished check-up (Find my gaps) always earns stars."
- **Prototype:** BasicMain.html

### TC-08 Levels row wording
- **Covers:** AC-03
- **Type:** Positive
- **Automation:** Automated (browser)
- **Preconditions:** As TC-07.
- **Steps:**
  1. Open Parent view on the Progress tab.
  2. Read the second row of the panel.
- **Expected result:** The bold term is "Levels". The text is exactly: "Practice rounds move a skill's level after every first-try answer, even in a round she stops: up after 4 right in a row, down after 2 wrong in her last 3. A check-up (Find my gaps) sets each skill's level from its result as soon as that skill is done, and you can set one yourself on the Skills tab."
- **Prototype:** BasicMain.html

### TC-09 Skill stars row wording
- **Covers:** AC-04
- **Type:** Positive
- **Automation:** Automated (browser)
- **Preconditions:** As TC-07.
- **Steps:**
  1. Open Parent view on the Progress tab.
  2. Read the third row of the panel.
- **Expected result:** The bold term is "Skill stars". The text is exactly: "Each topic card on the home screen shows a total of stars. Each skill adds 0 to 3: 0 if she has no recorded answers on it yet, 1 at Level 1, 2 at Level 2, and 2 at Level 3 until she has 6 or more recent answers with at least 8 in 10 right, then 3. The total follows her levels, so it moves during a round, not only when it ends."
- **Prototype:** BasicMain.html

### TC-10 Practice days row wording
- **Covers:** AC-05
- **Type:** Positive
- **Automation:** Automated (browser)
- **Preconditions:** As TC-07.
- **Steps:**
  1. Open Parent view on the Progress tab.
  2. Read the fourth row of the panel.
- **Expected result:** The bold term is "Practice days". The text is exactly: "Finishing a round counts that day as a practice day, even a round with under half right. A round she stops part-way does not, except the 2-minute go, which counts when the clock runs out or she presses Finish (a 2-minute go with no answers adds none)."
- **Prototype:** BasicMain.html

### TC-11 Review schedule row wording
- **Covers:** AC-06
- **Type:** Positive
- **Automation:** Automated (browser)
- **Preconditions:** As TC-07.
- **Steps:**
  1. Open Parent view on the Progress tab.
  2. Read the fifth row of the panel.
- **Expected result:** The bold term is "Review schedule". The text is exactly: "Practice rounds only: the Review schedule on the Skills tab changes when a round is finished, using first tries."
- **Prototype:** BasicMain.html

### TC-12 Other activities row wording
- **Covers:** AC-06
- **Type:** Positive
- **Automation:** Automated (browser)
- **Preconditions:** As TC-07.
- **Steps:**
  1. Open Parent view on the Progress tab.
  2. Read the sixth row of the panel.
- **Expected result:** The bold term is "Other activities". The text is exactly: "Quick facts, times tables, the 2-minute go, practice papers, checkpoints, skill checks (Show you've got it) and Fact and story never change a skill's level or the review schedule. A paper, checkpoint or skill check she stops is not marked or saved. Lessons and guided practice earn no stars, coins or day."
- **Prototype:** BasicMain.html

### TC-13 Skill labels row wording
- **Covers:** AC-07
- **Type:** Positive
- **Automation:** Automated (browser)
- **Preconditions:** As TC-07.
- **Steps:**
  1. Open Parent view on the Progress tab.
  2. Read the seventh row of the panel.
- **Expected result:** The bold term is "Skill labels". The text is exactly: "The Progress journey labels each skill Strong, Secure, Getting there or Practise next. Practice decides once she has at least 5 recent answers on it; before that, her latest check-up does; with neither it says Not tried yet. On a topic page she sees New, Getting there or Got it (Got it is Secure or Strong)."
- **Prototype:** BasicMain.html

### TC-14 First tries and help row wording
- **Covers:** AC-08
- **Type:** Positive
- **Automation:** Automated (browser)
- **Preconditions:** As TC-07.
- **Steps:**
  1. Open Parent view on the Progress tab.
  2. Read the eighth row of the panel.
- **Expected result:** The bold term is "First tries and help". The text is exactly: "Hints, worked steps, the similar question after a mistake and guided answers are kept apart. They never move a level or a label. An answer sent back to be written differently is not counted."
- **Prototype:** BasicMain.html

### TC-15 Early indication row wording
- **Covers:** AC-09
- **Type:** Positive
- **Automation:** Automated (browser)
- **Preconditions:** As TC-07.
- **Steps:**
  1. Open Parent view on the Progress tab.
  2. Read the ninth row of the panel.
- **Expected result:** The bold term is "Early indication". The text is exactly: "In the weekly summary and the Progress journey, a figure is tagged "early indication" when it rests on few answers: fewer than 10 first tries on a skill, fewer than 20 overall, or fewer than 6 guided answers."
- **Prototype:** BasicMain.html

### The wording proved against behaviour (AC-10)

### TC-16 A round with 4 of 10 right earns no stars or coins
- **Covers:** AC-10, AC-02
- **Type:** Boundary (just under half)
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress. Coins earned start at 90.
- **Steps:**
  1. Start a practice round on any skill and answer all 10 questions on the first try: 4 right and 6 wrong. (If a similar question appears after a mistake, answer it and carry on.)
  2. Finish the round and read the results screen.
  3. Open Parent view on the Progress tab and read "coins earned" in the Coins panel.
- **Expected result:** The results screen says "No stars or coins this time." and shows no stars. The Coins panel still says 90 coins earned. This matches the Stars, coins and badges row: "Under half earns none, so guessing does not pay."
- **Prototype:** BasicMain.html

### TC-17 A round with exactly 5 of 10 right earns 1 star
- **Covers:** AC-10, AC-02
- **Type:** Boundary (exactly half)
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress. Coins earned start at 90.
- **Steps:**
  1. Start a practice round on any skill and answer all 10 questions on the first try: 5 right and 5 wrong.
  2. Finish the round and read the stars on the results screen.
  3. Open Parent view on the Progress tab and read "coins earned".
- **Expected result:** The results screen shows 1 star. The Coins panel shows more than 90 coins earned. This matches the Stars, coins and badges row: "Only when a round or check is finished with at least half right: 1 star for half right or better, 2 for 7 in 10 or better, 3 for 9 in 10 or better."
- **Prototype:** BasicMain.html

### TC-18 A round with 7 of 10 right earns 2 stars
- **Covers:** AC-10, AC-02
- **Type:** Positive
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress. Coins earned start at 90.
- **Steps:**
  1. Start a practice round on any skill and answer all 10 questions on the first try: 7 right and 3 wrong.
  2. Finish the round and read the stars on the results screen.
  3. Open Parent view on the Progress tab and read "coins earned".
- **Expected result:** The results screen shows 2 stars. The Coins panel shows more than 90 coins earned. This matches the Stars, coins and badges row: "2 for 7 in 10 or better".
- **Prototype:** BasicMain.html

### TC-19 A round with 9 of 10 right earns 3 stars
- **Covers:** AC-10, AC-02
- **Type:** Positive
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress. Coins earned start at 90.
- **Steps:**
  1. Start a practice round on any skill and answer all 10 questions on the first try: 9 right and 1 wrong.
  2. Finish the round and read the stars on the results screen.
  3. Open Parent view on the Progress tab and read "coins earned".
- **Expected result:** The results screen shows 3 stars. The Coins panel shows more than 90 coins earned. This matches the Stars, coins and badges row: "3 for 9 in 10 or better".
- **Prototype:** BasicMain.html

### TC-20 A finished round adds a practice day
- **Covers:** AC-10, AC-05
- **Type:** Positive
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress (3 practice days, none for 2 Dec 2026).
- **Steps:**
  1. Open Parent view on the Progress tab and read the Practice days panel. Note 3 days.
  2. Go back and finish one practice round with 7 of 10 right.
  3. Open Parent view on the Progress tab and read the Practice days panel.
- **Expected result:** The Practice days panel now shows 4 days and includes 2 Dec 2026. This matches the Practice days row: "Finishing a round counts that day as a practice day, even a round with under half right".
- **Prototype:** BasicMain.html

### TC-21 A finished round with under half right still adds a practice day
- **Covers:** AC-10, AC-05
- **Type:** Boundary (under half)
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress (3 practice days, none for 2 Dec 2026).
- **Steps:**
  1. Note the Practice days panel (3 days).
  2. Finish one practice round with 4 of 10 right.
  3. Read the Practice days panel again.
- **Expected result:** The Practice days panel shows 4 days and includes 2 Dec 2026, even though the round earned no stars. This matches the Practice days row: "Finishing a round counts that day as a practice day, even a round with under half right."
- **Prototype:** BasicMain.html

### TC-22 A level does not go up after 3 right in a row
- **Covers:** AC-10, AC-03
- **Type:** Boundary (below)
- **Automation:** Automated (browser)
- **Preconditions:** Mia with a skill at Level 2, 2 right in a row.
- **Steps:**
  1. On the Skills tab, read the level of the named skill (Level 2).
  2. Start a practice round on that skill. Answer the first question right on the first try.
  3. Leave the round part-way and open the Skills tab. Read the level of the named skill.
- **Expected result:** The skill is still Level 2 (this was only the 3rd right in a row). This matches the Levels row: "up after 4 right in a row".
- **Prototype:** BasicMain.html

### TC-23 A level goes up after the 4th right in a row
- **Covers:** AC-10, AC-03
- **Type:** Boundary (at)
- **Automation:** Automated (browser)
- **Preconditions:** Mia with a skill at Level 2 about to go up.
- **Steps:**
  1. On the Skills tab, read the level of the named skill (Level 2).
  2. Start a practice round on that skill. Answer the first question right on the first try (the 4th right in a row).
  3. Leave the round part-way and open the Skills tab. Read the level.
- **Expected result:** The skill is now Level 3. This matches the Levels row: "Practice rounds move a skill's level after every first-try answer, even in a round she stops: up after 4 right in a row".
- **Prototype:** BasicMain.html

### TC-24 A level goes down after 2 wrong in her last 3 (wrong, then wrong)
- **Covers:** AC-10, AC-03
- **Type:** Boundary (below, then at)
- **Automation:** Automated (browser)
- **Preconditions:** Mia with a skill at Level 3 with 8 in 10 recent right.
- **Steps:**
  1. On the Skills tab, read the level of the named skill (Level 3).
  2. Start a practice round on that skill. Answer the first question wrong on the first try. (If a similar question appears, answer it and carry on.)
  3. Stop the round and read the level on the Skills tab.
  4. Start a new round on the same skill and answer the first question wrong on the first try.
  5. Stop the round and read the level on the Skills tab.
- **Expected result:** After the first wrong answer (1 wrong in her last 3) the skill is still Level 3. After the second wrong answer (2 wrong in her last 3) it is Level 2. This matches the Levels row: "down after 2 wrong in her last 3".
- **Prototype:** BasicMain.html

### TC-25 A level goes down after 2 wrong in her last 3 (wrong, right, wrong)
- **Covers:** AC-10, AC-03
- **Type:** Boundary (the 3 need not be in a row)
- **Automation:** Automated (browser)
- **Preconditions:** Mia with a skill at Level 3 with 8 in 10 recent right.
- **Steps:**
  1. Start a practice round on the named skill.
  2. Answer 3 questions on the first try in this order: wrong, right, wrong.
  3. Stop the round and read the level on the Skills tab.
  4. Repeat from a fresh start, but stop after the first two answers (wrong, right) and read the level.
- **Expected result:** The skill is Level 2 after the last wrong answer, and was still Level 3 after wrong then right. This matches the Levels row: "down after 2 wrong in her last 3".
- **Prototype:** BasicMain.html

### TC-26 A stopped practice round keeps its level rise and adds no practice day
- **Covers:** AC-10, AC-03, AC-05
- **Type:** State
- **Automation:** Automated (browser)
- **Preconditions:** Mia with a skill at Level 2 about to go up. 3 practice days, none for 2 Dec 2026. Coins earned 90.
- **Steps:**
  1. Start a practice round on the named skill. Answer the first question right on the first try.
  2. Stop the round part-way using the round's own leave button (confirm if the app asks).
  3. Open Parent view. Read the Practice days panel and the coins earned on the Progress tab, then the level on the Skills tab.
- **Expected result:** The skill is Level 3. Practice days still shows 3 and does not include 2 Dec 2026. Coins earned is still 90. No stars were awarded. This matches the Levels row: "even in a round she stops", and the Practice days row: "A round she stops part-way does not [add a practice day]".
- **Prototype:** BasicMain.html

### TC-27 A stopped practice round keeps its level fall and adds no practice day
- **Covers:** AC-10, AC-03, AC-05
- **Type:** State
- **Automation:** Automated (browser)
- **Preconditions:** Mia with a skill at Level 3 with 8 in 10 recent right. 3 practice days, none for 2 Dec 2026. Coins earned 90.
- **Steps:**
  1. Start a practice round on the named skill. Answer two questions wrong on the first try.
  2. Stop the round part-way using the round's own leave button.
  3. Read the level on the Skills tab, then the Practice days panel and coins earned on the Progress tab.
- **Expected result:** The skill is Level 2. Practice days still shows 3. Coins earned is still 90. This matches the Levels row ("even in a round she stops: ... down after 2 wrong in her last 3") and the Practice days row ("A round she stops part-way does not").
- **Prototype:** BasicMain.html

### TC-28 The 2-minute go pressed Finish with answers adds a practice day
- **Covers:** AC-10, AC-05
- **Type:** Positive
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress (3 practice days, none for 2 Dec 2026). Note the Review schedule and the skill levels on the Skills tab.
- **Steps:**
  1. Open the 2-minute go from the times tables page.
  2. Answer at least one question.
  3. Press the button labelled "Finish" before the clock runs out.
  4. Open Parent view. Read the Practice days panel on the Progress tab. Compare the Skills tab levels and Review schedule with the notes.
- **Expected result:** Practice days shows 4 days and includes 2 Dec 2026. No skill level and nothing in the Review schedule has changed. This matches the Practice days row: "except the 2-minute go, which counts when the clock runs out or she presses Finish".
- **Prototype:** BasicMain.html

### TC-29 The 2-minute go pressed Finish with no answers adds no practice day
- **Covers:** AC-10, AC-05
- **Type:** Negative
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress (3 practice days, none for 2 Dec 2026). Coins earned 90.
- **Steps:**
  1. Open the 2-minute go from the times tables page.
  2. Do not answer anything. Press "Finish".
  3. Open Parent view. Read the Practice days panel and the coins earned.
- **Expected result:** You are taken back to the times tables page. Practice days still shows 3. Coins earned is still 90. This matches the Practice days row: "a 2-minute go with no answers adds none".
- **Prototype:** BasicMain.html

### TC-30 The 2-minute go counts when the clock runs out
- **Covers:** AC-05
- **Type:** Positive
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress (3 practice days, none for 2 Dec 2026). The test moves the browser clock on by 2 minutes instead of waiting.
- **Steps:**
  1. Open the 2-minute go. Answer one question right (a wrong answer pauses the clock, so the clock would not run out).
  2. Let the 2 minutes run out (move the clock on).
  3. Open Parent view and read the Practice days panel.
- **Expected result:** Practice days shows 4 days and includes 2 Dec 2026. This matches the Practice days row: "counts when the clock runs out".
- **Prototype:** BasicMain.html

### TC-31 A stopped practice paper changes nothing
- **Covers:** AC-10, AC-06
- **Type:** Negative
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress. Before starting, note: coins earned (90), Practice days (3), every skill level on the Skills tab, the Review schedule, and the Practice papers panel on the Progress tab.
- **Steps:**
  1. Start a practice paper. Answer several questions, some right and some wrong.
  2. Stop the paper part-way using its own leave button (confirm if asked).
  3. Open Parent view and compare each noted item with the notes.
- **Expected result:** Every noted item is exactly as before. The Practice papers panel shows no new result for this paper. This matches the Other activities row: "A paper, checkpoint or skill check she stops is not marked or saved."
- **Prototype:** BasicMain.html

### TC-32 Changing the panel wording or the behaviour makes the spec fail
- **Covers:** AC-10
- **Type:** Negative
- **Automation:** Manual
- **Preconditions:** A scratch copy of the finished work, run only by the QE, never committed.
- **Steps:**
  1. In the scratch copy change one word in the Stars, coins and badges row. Run the AC-10 browser spec in Chromium.
  2. Put it back. Change the Levels row so it says "up after 5 right in a row". Run the spec.
  3. Put it back. Change the star rule in the app so 4 of 10 earns a star. Run the spec.
  4. Put everything back and run the spec once more.
- **Expected result:** Steps 1, 2 and 3 each make at least one AC-10 test fail, naming the sentence or behaviour that no longer matches. Step 4 passes.
- **Prototype:** Not applicable

### Activities the panel says change nothing (AC-06, AC-04, AC-07, AC-08, AC-09, AC-03)

The spec says no test drives these statements (see its Risks section). They are written from the spec's wording so a QE can check them by hand before release.

### TC-33 Quick facts leaves levels and the Review schedule unchanged
- **Covers:** AC-06
- **Type:** Negative
- **Automation:** Manual
- **Preconditions:** Mia with some progress. Note every skill level on the Skills tab and the Review schedule.
- **Steps:**
  1. Finish a round of Quick facts (find it by name on the home screen).
  2. Open Parent view and compare the Skills tab levels and Review schedule with the notes.
- **Expected result:** No skill level and nothing in the Review schedule has changed. This matches the Other activities row: "Quick facts ... never change a skill's level or the review schedule."
- **Prototype:** BasicMain.html

### TC-34 A times tables round leaves levels and the Review schedule unchanged
- **Covers:** AC-06
- **Type:** Negative
- **Automation:** Manual
- **Preconditions:** As TC-33.
- **Steps:**
  1. Finish a round on the times tables page (not the 2-minute go).
  2. Open Parent view and compare the Skills tab levels and Review schedule with the notes.
- **Expected result:** No skill level and nothing in the Review schedule has changed. This matches the Other activities row: "times tables ... never change a skill's level or the review schedule."
- **Prototype:** BasicMain.html

### TC-35 A finished practice paper leaves levels and the Review schedule unchanged
- **Covers:** AC-06
- **Type:** Negative
- **Automation:** Manual
- **Preconditions:** As TC-33.
- **Steps:**
  1. Finish a practice paper (answer every question and submit it).
  2. Open Parent view and compare the Skills tab levels and Review schedule with the notes.
- **Expected result:** The paper's result appears on the Practice papers panel, but no skill level and nothing in the Review schedule has changed. This matches the Other activities row: "practice papers ... never change a skill's level or the review schedule."
- **Prototype:** BasicMain.html

### TC-36 Lessons and guided practice earn no stars, coins or practice day
- **Covers:** AC-06
- **Type:** Negative
- **Automation:** Manual
- **Preconditions:** Mia with some progress (coins earned 90, 3 practice days, none for 2 Dec 2026).
- **Steps:**
  1. Open a topic page and go through one lesson to the end, including its guided practice.
  2. Open Parent view. Read the coins earned and the Practice days panel.
- **Expected result:** Coins earned is still 90 and Practice days still shows 3. No stars were awarded. This matches the Other activities row: "Lessons and guided practice earn no stars, coins or day."
- **Prototype:** BasicMain.html

### TC-37 A parent can set a skill's level on the Skills tab
- **Covers:** AC-03
- **Type:** Positive
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress.
- **Steps:**
  1. Open Parent view and the Skills tab. Open the "All skills" fold.
  2. Choose a skill that is at Level 1 and set its level to Level 3 using the level control in its row.
  3. Reload the page and open the Skills tab again.
- **Expected result:** The skill shows Level 3 straight after setting it and after the reload. This matches the Levels row: "you can set one yourself on the Skills tab."
- **Prototype:** BasicPointer.html (shows the "All skills" fold: "Set a starting level for any skill, or leave it and it adjusts by itself.")

### TC-38 The topic card total follows a level change made in a stopped round
- **Covers:** AC-04
- **Type:** State
- **Automation:** Manual
- **Preconditions:** Mia with a skill at Level 1 about to go up. Work out from the Skills tab how many stars each skill in that skill's topic adds, and the expected topic total.
- **Steps:**
  1. On the home screen, read the star total on that skill's topic card.
  2. Start a practice round on the named skill. Answer one question right on the first try (it goes to Level 2).
  3. Stop the round part-way and go to the home screen.
  4. Read the star total on the same topic card.
- **Expected result:** The total has gone up by 1 (the skill adds 2 stars at Level 2 instead of 1 at Level 1), though the round was never finished. This matches the Skill stars row: "The total follows her levels, so it moves during a round, not only when it ends."
- **Prototype:** BasicMain.html

### TC-39 A skill adds 0, 1 or 2 stars by level
- **Covers:** AC-04
- **Type:** Positive
- **Automation:** Manual
- **Preconditions:** Mia with some progress, with a topic that has: one skill with no recorded answers, one at Level 1, one at Level 2 and none at Level 3. (Skills need recorded answers to have a level above 0 stars, so seed the answers rather than only setting levels on the Skills tab.)
- **Steps:**
  1. On the Skills tab, note each skill's level in that topic and which have recorded answers.
  2. Work out the total from the Skill stars row (0 for no recorded answers, 1 at Level 1, 2 at Level 2).
  3. On the home screen read the topic card's star total.
- **Expected result:** The topic card total equals the total worked out in step 2. This matches the Skill stars row: "0 if she has no recorded answers on it yet, 1 at Level 1, 2 at Level 2".
- **Prototype:** BasicMain.html

### TC-40 A Level 3 skill adds 3 stars at 8 in 10 right and 2 at 7 in 10
- **Covers:** AC-04
- **Type:** Boundary
- **Automation:** Manual
- **Preconditions:** Mia with a skill at Level 3 with 8 in 10 recent right.
- **Steps:**
  1. Work out the skill's topic total with the skill counted as 3 stars. Read the topic card total on the home screen.
  2. Change the skill's recent answers so only 7 of its last 10 are right (use a second learner called Mia whose same skill has 10 recent answers with 7 right) and read the topic card total again.
- **Expected result:** With 8 in 10 the card total includes 3 stars for the skill. With 7 in 10 it includes 2. This matches the Skill stars row: "2 at Level 3 until she has 6 or more recent answers with at least 8 in 10 right, then 3."
- **Prototype:** BasicMain.html

### TC-41 A Level 3 skill with only 5 recent answers adds 2 stars
- **Covers:** AC-04
- **Type:** Boundary (below 6 answers)
- **Automation:** Manual
- **Preconditions:** Two learners called Mia, each with one skill at Level 3 with every recent answer right: the first has exactly 5 recent answers, the second exactly 6.
- **Steps:**
  1. For each learner read the topic card total for that skill's topic and work out the rest of the topic's stars from the Skills tab.
- **Expected result:** With 5 recent answers the skill adds 2 stars. With 6 it adds 3. This matches the Skill stars row: "until she has 6 or more recent answers with at least 8 in 10 right".
- **Prototype:** BasicMain.html

### TC-42 Skill labels use the four journey words and the three topic page words
- **Covers:** AC-07
- **Type:** Positive
- **Automation:** Manual
- **Preconditions:** Mia with some progress, with skills at a mix of levels and recent results.
- **Steps:**
  1. Open the Progress journey on the Progress tab and list every label shown on a skill.
  2. Open the topic page for a topic whose skills appear in the journey and list the label shown on each skill.
  3. For each skill, compare the journey label with the topic page label.
- **Expected result:** Journey labels are only "Strong", "Secure", "Getting there", "Practise next" or, for a skill with no answers and no check-up result, "Not tried yet". Topic page labels are only "New", "Getting there" or "Got it". A skill labelled Strong or Secure in the journey shows "Got it" on its topic page.
- **Prototype:** BasicMain.html

### TC-43 A learner with very few answers sees "early indication"
- **Covers:** AC-09
- **Type:** State
- **Automation:** Manual
- **Preconditions:** Mia with no progress.
- **Steps:**
  1. Finish one practice round of 10 questions on one skill.
  2. Open Parent view on the Progress tab. Read the weekly summary and the Progress journey.
- **Expected result:** At least one figure in the weekly summary and one in the Progress journey is tagged "early indication", because it rests on fewer than 10 first tries on a skill. One round of 10 gives exactly 10 first tries, so only the "fewer than 20 overall" rule applies to the overall figure.
- **Prototype:** BasicMain.html

### TC-44 The similar question after a mistake does not move a level
- **Covers:** AC-08
- **Type:** Boundary
- **Automation:** Manual
- **Preconditions:** Mia with a skill at Level 3 with 8 in 10 recent right.
- **Steps:**
  1. Start a practice round on the named skill. Answer the first question wrong on the first try.
  2. When the similar question appears, answer it wrong too.
  3. Stop the round and read the level on the Skills tab.
- **Expected result:** The skill is still Level 3. Only the first-try answer counted (1 wrong in her last 3), so the second wrong answer did not drop the level. This matches the First tries and help row: "the similar question after a mistake ... never move a level or a label."
- **Prototype:** BasicMain.html

### The pointer sentences (AC-11)

### TC-45 The Levels fold on the Skills tab ends with the pointer sentence
- **Covers:** AC-11
- **Type:** Positive
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress; repeat with Mia with no progress.
- **Steps:**
  1. Open Parent view and the Skills tab.
  2. Open the "All skills" fold, then open the "How does this work?" fold inside it.
  3. Read the text of the fold.
- **Expected result:** The fold reads: "Levels adjust automatically: up after 4 right in a row, down after 2 wrong in the last 3. You can also set a starting level yourself. "Recent" is the last 10 answers." and then, as its last paragraph: "What counts for stars, levels and days is in one place: see What counts on the Progress tab." The pointer is in the same style as the rest of the fold text (not bold).
- **Prototype:** BasicPointer.html

### TC-46 The Coins fold on the Progress tab ends with the pointer sentence
- **Covers:** AC-11
- **Type:** Positive
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress; repeat with Mia with no progress.
- **Steps:**
  1. Open Parent view on the Progress tab.
  2. In the Coins panel open "How does this work?".
  3. Read the text of the fold.
- **Expected result:** The fold has its two existing paragraphs (starting "Her rank (Spark up to Legend) goes up with the coins earned in total" and "Coins are earned for finishing a round") and then, as its last paragraph: "What counts for stars, levels and days is in one place: see What counts on the Progress tab." The pointer is in the same style as the rest of the fold text (not bold). The sentence appears once in the fold.
- **Prototype:** BasicPointer.html

### Accessibility (AC-12)

Run TC-47 to TC-53 in Chromium and in WebKit.

### TC-47 No axe violations in the light theme
- **Covers:** AC-12
- **Type:** Accessibility
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress. Light theme, default text size, wide screen.
- **Steps:**
  1. Open Parent view on the Progress tab.
  2. Run the axe accessibility scan over the page.
- **Expected result:** axe reports no violation, including none for the "What counts" panel.
- **Prototype:** BasicMain.html

### TC-48 No axe violations in the dark theme
- **Covers:** AC-12
- **Type:** Accessibility
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress. Dark theme chosen, default text size.
- **Steps:**
  1. Open Parent view on the Progress tab.
  2. Check the page is in the dark theme.
  3. Run the axe scan.
- **Expected result:** axe reports no violation (including colour contrast of the bold terms and row text). The panel is readable against its background.
- **Prototype:** BasicMain.html with the dark theme switched on

### TC-49 No axe violations and no sideways scroll at each text size
- **Covers:** AC-12
- **Type:** Accessibility
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress. For each text size the site offers, in the light theme and again in the dark theme.
- **Steps:**
  1. Choose the text size.
  2. Open Parent view on the Progress tab and scroll to the "What counts" panel.
  3. Run the axe scan.
  4. Check whether the page can be scrolled sideways.
- **Expected result:** For every text size in both themes: no axe violation, the page does not scroll sideways, and all nine rows are fully readable (no cut-off text).
- **Prototype:** BasicMain.html

### TC-50 Nothing scrolls sideways at 320px
- **Covers:** AC-12
- **Type:** Accessibility
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress. Screen width 320px. Run in the light theme and the dark theme, default text size.
- **Steps:**
  1. Open Parent view on the Progress tab.
  2. Scroll to the "What counts" panel and read every row.
  3. Check whether the page scrolls sideways.
  4. Run the axe scan.
- **Expected result:** The page does not scroll sideways. Each row's text wraps onto several lines and no word is cut off. No axe violation.
- **Prototype:** BasicMain.html

### TC-51 Nothing scrolls sideways at 320px with the largest text size
- **Covers:** AC-12
- **Type:** Accessibility
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress. Screen width 320px, the largest text size the site offers, light theme and dark theme.
- **Steps:**
  1. Open Parent view on the Progress tab.
  2. Scroll to the "What counts" panel and read every row.
  3. Check whether the page scrolls sideways.
  4. Run the axe scan.
- **Expected result:** The page does not scroll sideways. The longest row (Skill stars) wraps fully and is readable. No axe violation.
- **Prototype:** BasicMain.html

### TC-52 The heading and each row's term are exposed to a screen reader
- **Covers:** AC-12
- **Type:** Accessibility
- **Automation:** Automated (browser)
- **Preconditions:** Mia with no progress; repeat with Mia with some progress.
- **Steps:**
  1. Open Parent view on the Progress tab.
  2. Read the page's accessibility tree (the structure a screen reader uses) for the "What counts" panel.
- **Expected result:** There is a level 2 heading "What counts". Below it is one list with 9 items. Each item's text starts with its term ("Stars, coins and badges", "Levels", "Skill stars", "Practice days", "Review schedule", "Other activities", "Skill labels", "First tries and help", "Early indication") followed by its row text, all as readable text.
- **Prototype:** BasicMain.html

### TC-53 The panel has nothing to tab to and does not trap the keyboard
- **Covers:** AC-12
- **Type:** Accessibility
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress.
- **Steps:**
  1. Open Parent view on the Progress tab and use only the Tab key from the Coins fold's "How does this work?" control.
  2. Press Tab repeatedly past the "What counts" panel.
- **Expected result:** No control inside the "What counts" panel takes focus. Focus moves on past the panel (to the next control, or out of the page's controls) without getting stuck, and the panel can be scrolled to and read with the keyboard.
- **Prototype:** BasicMain.html

### TC-54 A screen reader reads the panel clearly (real device)
- **Covers:** AC-12
- **Type:** Accessibility
- **Automation:** Manual
- **Preconditions:** Mia with some progress. A real screen reader (VoiceOver on an iPhone or iPad, or NVDA with a desktop browser).
- **Steps:**
  1. Open Parent view on the Progress tab with the screen reader on.
  2. Move by headings to "What counts".
  3. Move through the panel item by item.
  4. Open the Coins "How does this work?" fold and read to the end.
- **Expected result:** The reader announces the heading "What counts" and a list of 9 items. Each item is read as its term followed by its text, in order, with nothing skipped or read twice. The pointer sentence at the end of the Coins fold is read.
- **Prototype:** BasicMain.html

### TC-55 The panel works on a real iPad (real device)
- **Covers:** AC-12
- **Type:** Accessibility
- **Automation:** Manual
- **Preconditions:** A real iPad in Safari with Mia with some progress. Light and dark appearance.
- **Steps:**
  1. Open Parent view on the Progress tab and scroll to "What counts".
  2. Read the panel in the iPad's normal (portrait) orientation.
  3. Switch the iPad to dark appearance and look again.
  4. Increase the text size and look again.
- **Expected result:** In every case the panel is the last on the tab, the page does not scroll sideways, all nine rows are fully readable, and the text is clear against the background.
- **Prototype:** BasicMain.html

### Nothing is saved or sent (AC-13)

### TC-56 Saved data is identical after opening every Parent view tab (learner with progress)
- **Covers:** AC-13
- **Type:** Persistence
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress.
- **Steps:**
  1. Before opening Parent view, record everything the site has saved in the browser for Mia.
  2. Open Parent view. Open the Progress tab, then the Skills tab, then the Settings tab. Open the "What counts" panel's page area and both pointer folds without changing anything.
  3. Record everything saved in the browser again.
- **Expected result:** The two records are identical, character for character.
- **Prototype:** Not applicable

### TC-57 Saved data is identical after opening every Parent view tab (brand-new learner)
- **Covers:** AC-13
- **Type:** Persistence
- **Automation:** Automated (browser)
- **Preconditions:** Mia with no progress.
- **Steps:**
  1. Record everything the site has saved in the browser.
  2. Open Parent view. Open the Progress, Skills and Settings tabs in turn.
  3. Record everything saved again.
- **Expected result:** The two records are identical. Opening Parent view saves nothing new.
- **Prototype:** Not applicable

### TC-58 A backup and restore does not carry the panel
- **Covers:** AC-13
- **Type:** Persistence
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress.
- **Steps:**
  1. Open Parent view and read the "What counts" panel.
  2. Make a backup of Mia's progress from the Settings tab and save the file.
  3. Search the backup file for any of the panel's wording (for example "guessing does not pay").
  4. Restore the backup. Open Parent view on the Progress tab.
- **Expected result:** The backup file contains none of the panel's wording. After the restore, Mia's coins, days and levels are as before and the panel is still last after Coins with the same text.
- **Prototype:** Not applicable

### TC-59 Opening the panel makes no request to another site
- **Covers:** AC-13
- **Type:** Persistence
- **Automation:** Automated (browser)
- **Preconditions:** Mia with some progress.
- **Steps:**
  1. Start recording the page's network requests.
  2. Open Parent view on the Progress tab and scroll to "What counts". Open the Coins fold and the Skills tab "How does this work?" fold.
- **Expected result:** Every request is to the site itself. None goes to any other address, and nothing about the panel or Mia is sent anywhere.
- **Prototype:** Not applicable

## Coverage
| AC | Test cases |
|---|---|
| AC-01 | TC-01, TC-02, TC-03, TC-04, TC-05, TC-06 |
| AC-02 | TC-07, TC-16, TC-17, TC-18, TC-19 |
| AC-03 | TC-08, TC-22, TC-23, TC-24, TC-25, TC-26, TC-27, TC-37 |
| AC-04 | TC-09, TC-38, TC-39, TC-40, TC-41 |
| AC-05 | TC-10, TC-20, TC-21, TC-26, TC-27, TC-28, TC-29, TC-30 |
| AC-06 | TC-11, TC-12, TC-31, TC-33, TC-34, TC-35, TC-36 |
| AC-07 | TC-13, TC-42 |
| AC-08 | TC-14, TC-44 |
| AC-09 | TC-15, TC-43 |
| AC-10 | TC-16 to TC-29, TC-31, TC-32 |
| AC-11 | TC-45, TC-46 |
| AC-12 | TC-47 to TC-55 |
| AC-13 | TC-56, TC-57, TC-58, TC-59 |

## Not covered by a test

The spec's Risks section already records these as a residual risk: the panel's statements here are checked against the code at plan time but have no test that fails if the code later changes. A later change to that behaviour must update the panel.

| Statement | Why no case |
|---|---|
| A finished check-up always earns stars; a check-up sets each skill's level as soon as that skill is done, even if later stopped | The spec does not say how a check-up is started, how many skills it covers or what Mia must answer, so the steps would be guesses. |
| Checkpoints and skill checks never change a level or the review schedule; a stopped one is not marked or saved | The spec names them but not how to start one or what a normal result looks like. TC-31 covers the stopped paper only. |
| Fact and story never change a level or the review schedule | The spec does not say how to start a Fact and story round or what a normal result looks like. |
| Practice rounds change the Review schedule when finished, using first tries | The spec does not say what the Review schedule shows, so a QE cannot tell a change from no change. The "unchanged" side is checked in TC-28 and TC-31 to TC-35. |
| Skill label thresholds (practice decides from 5 recent answers; the latest check-up decides before that); what makes a skill Strong, Secure, Getting there or Practise next | The panel gives only the 5 answer rule, and checking it needs a check-up result on a skill. TC-42 covers the label words only. |
| Early indication thresholds (fewer than 10 first tries on a skill, fewer than 20 overall, fewer than 6 guided answers) | The spec does not say which figure carries the tag, so a boundary case cannot name the figure to read. TC-43 covers the tag appearing for a new learner only. |
| Hints, worked steps and guided answers never move a level or label; an answer sent back to be written differently is not counted | The spec does not say what an answer after a hint is recorded as, or how to provoke a sent-back answer in a test. TC-44 covers the similar question after a mistake only. |
| A stopped Quick facts or times tables round earns nothing | The panel makes no statement about it (only about stopped practice rounds, papers, checkpoints and skill checks). |

## Resolved questions and test notes

Questions raised while writing the cases, and how each was resolved. None remain open.

| # | Question | Resolution |
|---|---|---|
| 1 | Does Fact and story change the review schedule? | No. The spec's Technical discovery now says a finished Fact and story round earns stars, coins and a day, but its answers are excluded from levels and from the review schedule. No case, because the spec does not say how to start one (see Not covered by a test). |
| 2 | Where is each number read? | Test note: stars on the round's results screen; coins on the Coins panel; practice days on the Practice days panel; levels and the Review schedule on the Skills tab. |
| 3 | What does "of 10" count? | Test note: a round is its 10 first-try questions. The similar question after a mistake is a separate, supported answer and is not part of the 10. |
| 4 | Two rounds on one date? | Spec fixed: "Finishing a round counts that day as a practice day." A second round on the same date adds no further day. Cases start from a clean day. |
| 5 | What is the leave button called? | Test note: the cases say "the round's own leave button". Its label and confirmation are found when the test is built, and are not part of the spec. |
| 6 | Which text sizes? | Spec fixed: AC-12 lists Normal, Large and Larger, set in Parent view > Settings > Appearance. |
| 7 | Is an answer after a hint a first try? | Not covered by a test (see above). The panel says hints never move a level or label. |
| 8 | What gets "sent back"? | Spec fixed: the Technical discovery gives examples (a 12-hour time with no am or pm; a wrong unit). A case can be added when a test is built; not covered for now. |
| 9 | What do 6 and 8 of 10 earn? | Spec fixed: thresholds read "half right or better", "7 in 10 or better", "9 in 10 or better", so 6 of 10 earns 1 star and 8 of 10 earns 2. |
| 10 | Is 8 in 10 "at least"? | Spec fixed: "at least 8 in 10 right" (TC-40 holds). |
| 11 | Check-up versus skill check | Spec fixed: the rows now say "check-up (Find my gaps)" and "skill checks (Show you've got it)". |
| 12 | Moving the clock in TC-30 | Test note: browser specs run on a controlled clock, so advancing it by 2 minutes is allowed. |
