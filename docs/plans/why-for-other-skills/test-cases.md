---
title: "A why for column addition and subtraction: test cases"
slug: why-for-other-skills
spec: spec.md
author: James Whittle-Hall (@Jameswh91)
created: 2026-12-17
---

# A "why" for column addition and subtraction: test cases

Written from `spec.md` and the approved `prototype/basic/` pages only. Nothing here was taken from the code.

How to read these cases:

- "The classifier" means the function that sorts a wrong column answer into a slip. "A slip line" means the sentence beginning "Why:" and "its tip" means the hint paragraph under it, as in the Design wording table.
- Every Automated (browser) case runs in Chromium and again in WebKit (Safari's engine). It passes only if it passes in both. Automated (logic) cases run in plain Node.
- Today's date in every browser case is the fixed date **2 Dec 2026**. "The last 21 days" means 12 Nov to 2 Dec 2026 inclusive (today and the 20 days before).
- A "day record" is the progress log entry for one skill on one day: first tries `n`, right `c`, and the four slip counts `xc`, `xf`, `xs`, `xe` (an absent count is zero).
- Column examples are worked out by hand from the rules in the spec. Where a case says "typed", it is what the learner types into the answer box.

## Shared test data

All learners are called Mia. Skills: **Adding** is `as-add` (Adding, column method), **Subtracting** is `as-sub`. Day records are given as `day: n first tries, c right, slips`.

- **Mia with no progress.** A brand-new learner.
- **Mia with a subtraction pattern.** Subtracting, on two days so the existing "stuck" rule is met (6 or more first tries on at least 2 days in the last 21, under 60% right). 30 Nov 2026: 4 first tries, 1 right, `xe` 2. 1 Dec 2026: 4 first tries, 1 right, `xe` 2, `xs` 1 (the other wrong answer has no label). Level 1. No other skill has answers. So over the window: 8 first tries, 2 right, M = 6 wrong first tries, and the most common slip is `xe`, 4 of 6.
- **Mia with a mixed adding pattern.** Adding, 30 Nov 2026: 12 first tries, 5 right, `xc` 2, `xf` 2 (three wrong answers have no label). M = 7; the top count is 2.
- **Mia from before this change.** A save with first tries on Adding and Subtracting (for example 12 first tries, 4 right on each) and no `xc`, `xf`, `xs` or `xe` anywhere.
- **Mia with exactly half.** Adding, 1 Dec 2026: 10 first tries, 4 right, `xc` 3 (M = 6, so 3 of 6).
- **Mia with a tie.** Subtracting, 1 Dec 2026: 10 first tries, 4 right, `xs` 3, `xe` 3 (M = 6).
- **Mia with a thin pattern.** Subtracting, 1 Dec 2026: 10 first tries, 3 right, `xs` 3 (M = 7, so 3 of 7, under half).
- **Mia with too few.** Adding, 1 Dec 2026: 7 first tries, 5 right, `xc` 2 (M = 2).
- **Mia with a word-problem pattern.** One of the word-problem skills with 6 first tries on the operation step, 4 wrong operation, across two days, as in the existing word-problem "why".

The four slip kinds, with their line and tip, are the rows of the Design wording table in `spec.md`. A case that says "the line for `xe` with N of M" means that row's sentence with N and M filled in.

## Slice 1: Sort a wrong column answer into a slip

### TC-01 A forgotten carry in adding is recognised
- **Covers:** AC-01
- **Type:** Positive
- **Automation:** Automated (logic)
- **Preconditions:** None.
- **Steps:**
  1. Classify these typed answers for 3,487 + 2,546 (answer 6,033): `5923`, `5,923`, `5 923`.
  2. Classify `624` for 456 + 278 (answer 734).
- **Expected result:** Every one is a forgotten carry. (3,487 + 2,546 added with nothing carried gives 5,923; 456 + 278 gives 624.)
- **Prototype:** BasicWordings.html

### TC-02 Taking the smaller digit from the larger in subtracting is recognised
- **Covers:** AC-02
- **Type:** Positive
- **Automation:** Automated (logic)
- **Preconditions:** None.
- **Steps:**
  1. Classify `3674` for 5,004 − 2,678 (answer 2,326).
  2. Classify `7333` for 8,345 − 1,678 (answer 6,667).
- **Expected result:** Both are "took the smaller from the larger".
- **Prototype:** BasicWordings.html

### TC-03 Exchanging without reducing the next column is recognised
- **Covers:** AC-03
- **Type:** Positive
- **Automation:** Automated (logic)
- **Preconditions:** None.
- **Steps:**
  1. Classify `3436` for 5,004 − 2,678 (answer 2,326).
  2. Classify `7777` for 8,345 − 1,678 (answer 6,667).
- **Expected result:** Both are "exchanged but did not reduce".
- **Prototype:** BasicWordings.html

### TC-04 A basic fact slip is recognised, at and either side of its boundary
- **Covers:** AC-04, AC-06
- **Type:** Boundary
- **Automation:** Automated (logic)
- **Preconditions:** None.
- **Steps:**
  1. Classify `795` for 427 + 358 (answer 785, out by 10).
  2. Classify `787` for 427 + 358 (out by 2), and `6053`, `5933` and `6043` for 3,487 + 2,546 (out by 20, 100 and 10).
  3. Classify `366` for 723 − 358 (answer 365, out by 1).
  4. Classify `6036` for 3,487 + 2,546 (out by 3) and `6063` (out by 30).
- **Expected result:** Steps 1 to 3 are each a basic fact slip. Step 4 has no slip (out by 3 and by 30 are not allowed differences). Nothing throws.
- **Prototype:** BasicWordings.html

### TC-05 When a wrong answer fits two rules, the first in the order wins
- **Covers:** AC-05
- **Type:** Boundary
- **Automation:** Automated (logic)
- **Preconditions:** None.
- **Steps:**
  1. Classify `455` for 523 − 178 (answer 345). Both "smaller from larger" and "did not reduce" give 455.
  2. Classify `775` for 427 + 358. Both "forgot to carry" and a basic fact slip (out by 10) fit.
  3. Classify `7777` for 8,345 − 1,678 (only "did not reduce" fits).
- **Expected result:** Step 1 is "took the smaller from the larger". Step 2 is "forgot to carry". Step 3 is "exchanged but did not reduce".
- **Prototype:** Not applicable

### TC-06 Answers that are right, unreadable or fit nothing get no slip
- **Covers:** AC-06
- **Type:** Negative
- **Automation:** Automated (logic)
- **Preconditions:** None.
- **Steps:**
  1. For 3,487 + 2,546 classify: `6033` (right), an empty answer, `abc`, `5.5`, `-3`, `9999`.
  2. For 5,004 − 2,678 classify: `2326` (right), `   `, `2,3x6`, `2326.5`, `0`.
- **Expected result:** Every one has no slip and nothing throws.
- **Prototype:** Not applicable

### TC-07 Only column addition and subtraction questions are classified
- **Covers:** AC-07
- **Type:** Negative
- **Automation:** Automated (logic)
- **Preconditions:** None.
- **Steps:**
  1. Classify `54` for a times table question 7 × 8 (no column numbers).
  2. Classify `1016` for a written multiplication question 342 × 3 (answer 1,026).
  3. Classify `1141` for 3,487 + 2,546 (the digit-by-digit differences, a subtraction pattern).
  4. Classify `9913` for 8,345 − 1,678 (the digit-by-digit sums with nothing carried, an adding pattern).
- **Expected result:** Steps 1 and 2 have no slip. Step 3 is not a subtraction slip and step 4 is not a forgotten carry (each has no slip): an adding question never gets a subtraction slip and the reverse.
- **Prototype:** Not applicable

### TC-08 Independent digit-by-digit check over generated questions
- **Covers:** AC-08
- **Type:** Positive
- **Automation:** Automated (logic)
- **Preconditions:** Several thousand questions generated for Adding and Subtracting at each of levels 1, 2 and 3.
- **Steps:**
  1. For each question, build a typed answer with a separate digit-by-digit calculation of each slip that applies to that skill (forgot to carry for Adding; smaller from larger and did not reduce for Subtracting; and, for both, the right answer plus and minus 1, 2, 10 and 20).
  2. Classify each.
  3. Also classify a random wrong number for each question.
- **Expected result:** Each built answer is classified as the slip it was built to be, or as the first rule in the order when two rules fit it. Right answers have no slip. No random wrong number makes the classifier throw.
- **Prototype:** Not applicable

## Slice 2: Record the slip and keep it in backups

### TC-09 A named wrong first try is counted, and nothing else changes
- **Covers:** AC-09, AC-15
- **Type:** Positive
- **Automation:** Automated (browser)
- **Preconditions:** Mia with no progress. Light theme, wide screen. A practice round on Subtracting.
- **Steps:**
  1. Start a practice round on Subtracting. Read the first question's two numbers.
  2. Type the "smaller from larger" answer for those numbers (worked out in the test from the digits) and press Check.
  3. Read Mia's day record for Subtracting from the saved data.
  4. Answer the other nine questions correctly and finish the round. Note Mia's levels, Review schedule, stars, coins and badges.
  5. In a second fresh run with the same fixed random sequence (so the same questions come up), type `99999` for the first question (it fits no slip), answer the other nine correctly and finish. Read the same record and the same numbers.
- **Expected result:** In step 3 the record shows 1 first try, 0 right, `xs` 1. In step 5 it shows 1 first try, 0 right, no slip counts, and every other number (levels, Review schedule, stars, coins, badges) is identical to step 4.
- **Prototype:** Not applicable

### TC-10 The other answers never write a slip
- **Covers:** AC-10
- **Type:** Negative
- **Automation:** Automated (browser)
- **Preconditions:** Mia with no progress. One test per row of Steps, each from fresh data.
- **Steps:**
  1. Practice on Adding: answer the question correctly.
  2. Practice on Subtracting: answer wrongly with a "smaller from larger" answer, then, on the similar question offered after the mistake, answer wrongly with a "smaller from larger" answer again.
  3. Complete a lesson's guided practice on Adding and use a hint, answering wrongly with a forgotten-carry answer.
  4. Take a check-up on the Addition and subtraction topic and answer a column question with a forgotten-carry answer.
  5. Take a practice paper, a checkpoint and a skill check covering column questions and answer one column question each with a forgotten-carry or smaller-from-larger answer.
  6. Play Fact and story.
  7. In practice, answer with `99999` (fits no slip).
- **Expected result:** Step 1: no slip. Step 2: exactly 1 slip (`xs` 1, from the first answer only). Steps 3 to 7: no slip counts anywhere in Mia's saved data.
- **Prototype:** Not applicable

### TC-11 An answer sent back to be rewritten records one slip, once
- **Covers:** AC-11
- **Type:** Boundary
- **Automation:** Automated (browser)
- **Preconditions:** Mia with no progress. A practice round on Adding. The test uses an entry the app sends back to be written differently on a number question (the test notes which one the app accepts as "sent back"; for example text that is not a number).
- **Steps:**
  1. Submit the sent-back entry. Read Mia's day record for Adding.
  2. Then submit the forgotten-carry answer for the same question.
  3. Read the record again.
- **Expected result:** After step 1 the record has no first try and no slip. After step 3 it has 1 first try, 0 right, `xc` 1.
- **Prototype:** Not applicable

### TC-12 Other skills carry no slip fields
- **Covers:** AC-12, AC-21
- **Type:** Negative
- **Automation:** Automated (browser)
- **Preconditions:** Mia with no progress.
- **Steps:**
  1. Answer several questions wrongly in practice on a word-problem skill (choosing a wrong operation), on Multiplying 2- and 3-digit numbers (a wrong product) and on Times table facts.
  2. Read the day records for those skills.
- **Expected result:** The records have first tries and, for word problems, the existing operation counts, and no `xc`, `xf`, `xs` or `xe`.
- **Prototype:** Not applicable

### TC-13 A round she stops keeps the slips already recorded
- **Covers:** AC-09
- **Type:** State
- **Automation:** Automated (browser)
- **Preconditions:** Mia with no progress. A 10-question practice round on Subtracting.
- **Steps:**
  1. Answer two questions with "did not reduce" answers.
  2. Stop the round before the end and go home.
  3. Read the day record for Subtracting.
- **Expected result:** 2 first tries, 0 right, `xe` 2 (the answers were wrong in a named way), exactly as the levels also keep those two answers.
- **Prototype:** Not applicable

### TC-14 A save from before this change still opens
- **Covers:** AC-13
- **Type:** State
- **Automation:** Automated (browser)
- **Preconditions:** Mia from before this change.
- **Steps:**
  1. Open the site and open Parent view, then the Progress journey and the Subtracting skill page.
  2. Do a practice round on Subtracting, answering one question with a "did not reduce" answer.
  3. Reload and read the record.
- **Expected result:** Steps 1: the site opens with nothing lost (same levels, same figures) and the page shows no slip line. Step 3: the new count is present and the old figures are unchanged. No page error is raised.
- **Prototype:** BasicEmpty.html (state 2)

### TC-15 Slip counts survive a reload and a backup then restore
- **Covers:** AC-14
- **Type:** Persistence
- **Automation:** Automated (browser)
- **Preconditions:** Mia with a subtraction pattern.
- **Steps:**
  1. Reload and read the day record for Subtracting.
  2. In Parent view, make a backup. Choose Replace and restore that backup into a fresh browser context.
  3. Read the record and open the Subtracting skill page.
- **Expected result:** After the reload and after the restore the record has 8 first tries, 2 right, `xe` 4, `xs` 1, and the skill page shows the slip line for `xe` (4 of 6).
- **Prototype:** BasicMain.html

### TC-16 Damaged counts in a backup are cleaned, and the rest of the file is read
- **Covers:** AC-14
- **Type:** Negative
- **Automation:** Automated (logic)
- **Preconditions:** A backup file for Mia with these day records for Adding on 1 Dec 2026: record A has 10 first tries, 5 right and `xc` -2, `xf` "x", `xs` 99999, `xe` 3; record B has 10 first tries, 5 right, `xc` 4, `xf` 4, `xs` 0, `xe` 0 (the four add to 8, above the 5 wrong answers).
- **Steps:**
  1. Restore the file (in the test, run it through the cleaning step).
  2. Read the two records.
- **Expected result:** Record A keeps first tries 10 and right 5; `xc` and `xf` are dropped (negative and not a number); `xs` is cut to 5 (the 5 wrong answers) and `xe` is then cut to 0. Record B has `xc` 4 and `xf` 1 (cut in that order so they total 5), the other counts 0. No other part of the file is lost and nothing throws.
- **Prototype:** Not applicable

### TC-17 Slip counts change no level, star, coin, badge or review date
- **Covers:** AC-15
- **Type:** Positive
- **Automation:** Automated (browser)
- **Preconditions:** Mia with no progress. The same 10-question practice round on Subtracting, run twice from fresh data with the same fixed random sequence.
- **Steps:**
  1. In run 1, answer 4 questions with "smaller from larger" or "did not reduce" answers and 6 correctly. Finish.
  2. In run 2, answer the same 4 questions with `99999` and the same 6 correctly. Finish.
  3. Compare Mia's levels, stars, coins, badges, practice days and Review schedule between the runs.
- **Expected result:** Everything in step 3 is identical between the two runs. Only the slip counts differ (4 in run 1, none in run 2).
- **Prototype:** Not applicable

## Slice 3: Tell the parent

### TC-18 The line and tip for each slip, with N and M filled in
- **Covers:** AC-16
- **Type:** Positive
- **Automation:** Automated (browser)
- **Preconditions:** Four runs, each one skill with 10 first tries, 4 right (M = 6) in the 21 days: Adding with `xc` 4; Subtracting with `xs` 4; Subtracting with `xe` 4; Adding with `xf` 4. Light theme.
- **Steps:**
  1. For each run open Parent view, then the Progress journey, then the skill's page.
  2. Read the "Why:" line and the hint paragraph below it.
- **Expected result:** The line is, word for word and with 4 of 6: `xc` "Most wrong answers (4 of 6) look like a forgotten carry: the digits in each column were added, but the extra 1 was not carried across."; `xs` "Most wrong answers (4 of 6) look like taking the smaller digit from the larger in a column, instead of exchanging."; `xe` "Most wrong answers (4 of 6) look like exchanging but not taking 1 off the next column."; `xf` "Most wrong answers (4 of 6) were out by a small amount in one column, which points to a basic number fact more than to the method." The tip under it is the matching "A way to help: ..." sentence from the Design table. "Why:" is bold.
- **Prototype:** BasicMain.html, BasicWordings.html

### TC-19 Boundary: exactly half and at least 3 shows a line
- **Covers:** AC-16, AC-17
- **Type:** Boundary
- **Automation:** Automated (browser)
- **Preconditions:** Mia with exactly half (Adding, `xc` 3, M = 6).
- **Steps:** Open the Progress journey and the Adding skill page.
- **Expected result:** The page shows the `xc` line with "3 of 6" and its tip.
- **Prototype:** BasicMain.html

### TC-20 Boundaries below the rule show no line
- **Covers:** AC-17
- **Type:** Boundary
- **Automation:** Automated (logic)
- **Preconditions:** The slip decision run on these totals over a window: (a) `xc` 2 of M 2; (b) `xs` 3, M 7 (under half); (c) `xs` 3 and `xe` 3, M 6 (a tie); (d) M 0 and no slip counts; (e) `xe` 3, M 6; (f) `xe` 3, `xs` 2, M 6.
- **Steps:** Ask for the "why" for each.
- **Expected result:** (a) none (fewer than 3). (b) none (under half). (c) none (tie). (d) none. (e) the `xe` line, 3 of 6. (f) the `xe` line, 3 of 6 (no other slip is as large).
- **Prototype:** BasicStuck.html

### TC-21 No line and no tip anywhere when the pattern is mixed or thin
- **Covers:** AC-17
- **Type:** State
- **Automation:** Automated (browser)
- **Preconditions:** Mia with a mixed adding pattern, then Mia with a tie, Mia with a thin pattern, Mia with too few, and Mia with no progress, each from fresh data.
- **Steps:**
  1. For each, open the Progress journey (stuck list and "What to do next"), the Adding or Subtracting skill page, the Parent view's recommended-next card, the weekly summary and the printed report.
  2. Read each place where a "Why:" line or a "A way to help" tip could appear.
- **Expected result:** No slip line and no tip appears anywhere, nothing appears in its place, and each page looks exactly as it does today, including the figures such as "5 of 12 right first time in the last 3 weeks (42%)" for the mixed adding pattern.
- **Prototype:** BasicStuck.html, BasicEmpty.html

### TC-22 Only the last 21 days count
- **Covers:** AC-16, AC-17
- **Type:** Boundary
- **Automation:** Automated (browser)
- **Preconditions:** Subtracting, 10 first tries, 4 right, `xe` 4 (M = 6) on one day. Run it on 12 Nov 2026 (20 days before today, inside the window) and on 11 Nov 2026 (21 days before, outside it), each from fresh data.
- **Steps:** Open the Progress journey and the Subtracting skill page.
- **Expected result:** With 12 Nov the page shows the `xe` line (4 of 6). With 11 Nov it shows no line, because no answers are left in the window.
- **Prototype:** Not applicable

### TC-23 The line shows in every place the word-problem line shows
- **Covers:** AC-18
- **Type:** Positive
- **Automation:** Automated (browser)
- **Preconditions:** Mia with a subtraction pattern (stuck: 2 of 8 right first time in the last 3 weeks). Both days are within the last 7 days, so the weekly summary can name the skill. Light theme.
- **Steps:**
  1. Open the Progress journey's stuck list.
  2. Read the journey's "What to do next".
  3. Read the Parent view's recommended-next card.
  4. Read the weekly summary's "One thing to try" area.
  5. Open the printed report (the print view) and read its stuck list and its suggested next step.
- **Expected result:** The `xe` line with "4 of 6" and its tip show in steps 1 to 3. The printed report's stuck list shows the line (no tip), and its suggested next step shows the tip only. The weekly summary shows the tip only. These match the word-problem line and tip in the same places today, with the same markup (a bold "Why:", then the tag when it applies).
- **Prototype:** BasicStuck.html, BasicNext.html, BasicReport.html

### TC-24 The early-indication tag follows the 10-first-try boundary
- **Covers:** AC-19
- **Type:** Boundary
- **Automation:** Automated (browser)
- **Preconditions:** Three runs on Subtracting in the last 21 days: 9 first tries (3 right, `xe` 4, M = 6); 10 first tries (4 right, `xe` 4, M = 6); 11 first tries (5 right, `xe` 4, M = 6).
- **Steps:** Open the skill page for each and look at the end of the "Why:" line.
- **Expected result:** With 9 first tries the line is followed by the "early indication" tag. With 10 and with 11 it is not.
- **Prototype:** BasicMain.html

### TC-25 Accessibility, themes, text sizes and a phone
- **Covers:** AC-20
- **Type:** Accessibility
- **Automation:** Automated (browser)
- **Preconditions:** Mia with a subtraction pattern, stuck. Light and dark themes; text size Normal, Large and Larger; a 320px wide phone and a laptop.
- **Steps:**
  1. In each combination, open the Subtracting skill page, the stuck list and the printed report view.
  2. Run the accessibility scan (axe) on each.
  3. Check for sideways scrolling.
  4. Read all slip line and tip text for the four slips.
- **Expected result:** No accessibility violation, no sideways scrolling, the line and tip are readable text in both themes. The wording is UK English with no em dash.
- **Prototype:** BasicMain.html, BasicStuck.html, BasicReport.html

### TC-26 Word-problem and other skills are unchanged
- **Covers:** AC-21
- **Type:** Positive
- **Automation:** Automated (browser)
- **Preconditions:** Mia with a word-problem pattern, and Mia with a stuck skill that is neither a word-problem skill nor a column skill (for example Multiplying 2- and 3-digit numbers, with first tries on two days and under 60% right).
- **Steps:** Open the Progress journey's stuck list, "What to do next" and the skill pages.
- **Expected result:** The word-problem skill shows its existing operation-or-calculation line and tip, exactly as before. The other skill shows no "Why:" line and no tip.
- **Prototype:** Not applicable

### TC-27 The line works offline
- **Covers:** AC-16
- **Type:** Offline
- **Automation:** Automated (browser)
- **Preconditions:** Mia with a subtraction pattern. The site has been opened once online.
- **Steps:** Turn the network off, reload, open the Subtracting skill page.
- **Expected result:** The skill page opens and shows the `xe` line (4 of 6) and its tip, with no failed request.
- **Prototype:** BasicMain.html

### TC-28 README, ROADMAP and test counts
- **Covers:** AC-22
- **Type:** Positive
- **Automation:** Manual
- **Preconditions:** The built change, ready for review.
- **Steps:** Read the README's section on the Progress journey and on the stuck-skill "why", the Tests section's counts, and the ROADMAP.
- **Expected result:** The README describes the four slips, the "at least 3 and at least half" rule and where the line shows; the test counts match the tests run; the ROADMAP's "A why for other skills" entry is in Done, with the follow-ups (written multiplication, a tailored explanation for the child, a slips panel) listed as not built.
- **Prototype:** Not applicable

## Manual only

- **Real iPad.** Open the Progress journey on an iPad (Safari) and read a slip line at normal and larger text. Not covered by an emulated engine.
- **Real use.** After a week of real practice by a child, read the Progress journey with the learner's own parent and ask whether the line and tip read as fair and useful. A teacher's look at the wording of the four tips is also a manual review.

## Coverage

| AC | Test cases |
|---|---|
| AC-01 | TC-01 |
| AC-02 | TC-02 |
| AC-03 | TC-03 |
| AC-04 | TC-04 |
| AC-05 | TC-05 |
| AC-06 | TC-04, TC-06 |
| AC-07 | TC-07 |
| AC-08 | TC-08 |
| AC-09 | TC-09, TC-13 |
| AC-10 | TC-10 |
| AC-11 | TC-11 |
| AC-12 | TC-12 |
| AC-13 | TC-14 |
| AC-14 | TC-15, TC-16 |
| AC-15 | TC-09, TC-17 |
| AC-16 | TC-18, TC-19, TC-22, TC-27 |
| AC-17 | TC-19, TC-20, TC-21, TC-22 |
| AC-18 | TC-23 |
| AC-19 | TC-24 |
| AC-20 | TC-25 |
| AC-21 | TC-12, TC-26 |
| AC-22 | TC-28 |
