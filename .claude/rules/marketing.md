---
paths:
  - "docs/marketing/**"
---

# Release copy and claims

Applies to anything written for a parent, a post or a release note. The voice is `docs/marketing/brand-voice.md`.

- **Claims come only from what has shipped.** A claim is true if it is on `main` and in the code or the README. Never use `ROADMAP.md`, an open plan, an idea or "ideas not built" as a source.
- **Every claim carries its source** in the record's Claims table (file and line, or a PR and AC). A sentence with no source is cut.
- **Claims are checked by a fresh agent.** `claims-check` must have run on the final text, and every claim it marked OVERSTATED or UNSUPPORTED is fixed or cut, before the owner approves.
- **Mechanical checks run first.** `python3 .claude/skills/release-announce/scripts/lint_copy.py <record>` passes with no errors.
- **Draft, never send.** Nothing is emailed, posted or published by a skill. The owner confirms the exact text and the channel, and the record keeps who approved what and when.
- **No child data.** No real child's name, answers or progress, and no screenshots of a real learner. Use the dummy learner Mia and made-up numbers.
- **No outcome promises and no endorsement.** See "Claims we never make" in the brand voice.
- **UK English, kind wording, no em dashes.** The linter enforces the mechanical part.
- **Legal-style content needs a person.** A privacy notice, an accessibility statement or anything that reads as a legal or regulatory claim is drafted only as a starting point and reviewed by someone qualified before use.
