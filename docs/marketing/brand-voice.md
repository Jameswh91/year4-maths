---
status: draft        # draft until the owner changes this to approved. Skills treat draft copy as provisional.
owner: product owner
---

# Brand voice

Read by `release-announce` and any other skill that writes words for a parent. Changes only through a pull request. Facts about the product come from the code and the README, never from this file.

## Who we write to

- **A parent or carer of a Year 4 child (England).** Busy, wants to know what is actually helping, not a score. Not a teacher, so no jargon.
- A child reads the app, not announcements. Child-facing wording lives in the code and follows `docs/design/year4-maths-design.md`.

## What the product is, in one line

A summary for orientation, to be checked against the README before it is used in copy: a small practice site that finds a child's weak spots, builds those skills, and shows the parent honest progress. No accounts, no tracking, progress stays on the device.

## How it sounds

| Be | Not |
|---|---|
| Kind and calm | Urgent, pushy, "don't miss out" |
| Plain and short | Jargon, long sentences, hype |
| Specific (what changed, where to find it) | Vague ("improved the experience") |
| Honest about limits ("early indication", "not yet teacher reviewed") | Promising results ("will raise her score") |
| Respectful of the child | Any shame for a wrong answer or a missed day |

## Wording

- UK English: colour, practise (verb), practice (noun), maths, Year 4, programme only for a TV show.
- No em dashes. Use a comma, colon or full stop.
- Say "first-try answers" and "after help" the way the app does. Say "early indication" for small samples.
- Say what a screen is called in the app, so a parent can find it.
- Money, accounts, logging in and syncing do not exist. Do not imply them.

## Claims we can make

Only what is built and on `main`, and only if it is in the README or the code. Every claim in a draft carries its source.

## Claims we never make

- Learning outcomes ("improves marks", "raises confidence", "SATs ready").
- Endorsement ("teacher approved", "curriculum aligned", "official"). The pilot lessons are not yet teacher reviewed and skills are not mapped to curriculum statements.
- Anything on the roadmap, in an open plan, or "coming soon".
- Anything about a real child, or built from real learner data. Screenshots use the dummy learner Mia.

## Formats and lengths

| Format | Length | Shape |
|---|---|---|
| Parent "what's new" | 150 words at most | One sentence on what changed, two or three bullets a parent can use, where to find it, one honest limit if there is one |
| One line (subject or post) | 100 characters at most | What a parent can now do |
| Release notes (internal) | As needed | Per pull request: what changed, where, tests, known limits |

## Example (dummy, never sent)

> **What's new: Today's practice shows its plan first**
> Today's practice now opens on a short preview. It lists each skill in the mix, how many questions it has and why it was picked, such as a refresher or something that was tricky last time. Press Start to play exactly that mix. You can find it in the sidebar and on the home screen.
