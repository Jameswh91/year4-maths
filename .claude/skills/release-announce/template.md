---
date: YYYY-MM-DD
status: draft            # draft or approved. approved only after the owner confirms the exact text
voice_status: draft      # copied from docs/marketing/brand-voice.md at the time
prs: []
audience: parents
metrics:                 # filled in as the flow runs; the experiment reads these
  claims_total: 0
  claims_not_supported_first_pass: 0
  lint_errors_first_pass: 0
  owner_edits: 0
  owner_minutes: 0       # the owner's own estimate, from start to approval
  late_catches: 0        # wrong claims found after approval; update this later if one turns up
approved_by: ""          # <git user.name> (@<gh login>), set only when the owner confirms
approved_on: ""          # YYYY-MM-DD, set with approved_by
approved_channel: ""     # for example "email draft to self", "post"
---

# Release: TITLE

## Skipped

| PR | Why it is not announced |
|---|---|

## Release notes (internal)

<!-- copy:start name=release-notes -->
<!-- copy:end -->

## Parent: what's new

<!-- copy:start name=parent max-words=150 -->
<!-- copy:end -->

## One line

<!-- copy:start name=one-line max-chars=100 -->
<!-- copy:end -->

## Claims

Every factual statement in the copy above, one per row. A claim with no source is cut.

| # | Claim, as written | Source (file:line, or PR and AC) | claims-check |
|---|---|---|---|

## Not verified

What could not be checked (a real device, a real child, a teacher).

## Owner decisions

What the owner changed or cut, and the exact text approved.
