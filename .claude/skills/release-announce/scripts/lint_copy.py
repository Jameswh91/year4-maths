#!/usr/bin/env python3
"""Mechanical checks for release copy (the cheap checks that need no judgement).

Usage: lint_copy.py <file.md> [<file.md> ...]

Style rules run on the lines between <!-- copy:start ... --> and <!-- copy:end -->, with backtick
code spans removed (release notes quote code). A file with no markers is checked whole. A start
marker may carry limits, for example:

    <!-- copy:start name=parent max-words=150 -->
    <!-- copy:start name=one-line max-chars=100 -->

The parent block is never allowed more than 150 words and the one-line block more than 100
characters, whatever the marker says (see docs/marketing/brand-voice.md).

Em dashes and email addresses are checked on the whole file, because a record is a committed
document (front matter, claims table and owner decisions included).

A record whose front matter says `status: approved` must have its release-notes, parent and
one-line blocks filled. In a draft they are only warnings.

Errors fail the run (exit 1). Warnings are printed and need a human look. Exit 2 means the markers
are malformed or a file could not be read. Semantic checks (is the claim true?) belong to the
claims-check agent.
"""
import re
import sys

START = re.compile(r"<!--\s*copy:start(?P<attrs>[^>]*?)-->")
END = re.compile(r"<!--\s*copy:end\s*-->")
CODE_SPAN = re.compile(r"`[^`\n]*`")

REQUIRED_BLOCKS = ("release-notes", "parent", "one-line")
DEFAULT_LIMITS = {"parent": {"max-words": 150}, "one-line": {"max-chars": 100}}

# Rules that apply to the whole file, not only the copy blocks.
WHOLE_FILE = [
    ("em-dash", re.compile("\u2014"), "No em dashes. Use a comma, colon or full stop."),
    ("email", re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+"), "No email addresses in a record."),
]

# (rule, pattern, message, negatable). A negatable rule is skipped when the match follows "no", "not",
# "without" and so on, so the honest sentence "not yet teacher reviewed" passes.
# Escapes are used so this file never contains an em dash itself.
ERRORS = [
    ("spaced-en-dash", re.compile("\\s\u2013\\s"), "A spaced en dash reads as an em dash. Use a comma, colon or full stop.", False),
    ("placeholder", re.compile(r"\b(?:TODO|TBD|XXX|lorem ipsum)\b|\[\.\.\.\]|</?[a-z][a-z ]*>", re.I),
     "Placeholder or markup left in the copy.", False),
    ("us-spelling", re.compile(
        r"\b(?:color(?:s|ed|ing|ful)?|favorites?|centers?|centered|organiz\w+|recogniz\w+|behavior|"
        r"meters?|liters?|math|mom|elementary school|4th grade|fourth grade|grade 4)\b", re.I),
     "US spelling or term. Use UK English (colour, centre, maths, Year 4).", False),
    ("outcome-promise", re.compile(
        r"\bguarantee[sd]?\b|\bproven\b|\bclinically\b|\bSATs?[- ]ready\b|"
        r"\bwill (?:improve|boost|raise|increase|transform)\b|"
        r"\b(?:improves?|boosts?|raises?|increases?)\b[^.]{0,30}\b(?:grades?|scores?|results?|marks?|SATs?|confidence)\b", re.I),
     "Outcome promise. The brand voice never promises results.", False),
    ("endorsement", re.compile(
        r"\bteacher[- ](?:approved|reviewed|recommended|tested|designed)\b|\bcurriculum[- ](?:aligned|approved|mapped)\b|"
        r"\b(?:official|endorsed|certified|accredited)\b", re.I),
     "Endorsement claim. The pilot lessons are not teacher reviewed and skills are not mapped to curriculum statements. "
     "Saying so, as in 'not yet teacher reviewed', is fine.", True),
]

WARNINGS = [
    ("us-spelling-maybe", re.compile(r"\b(?:practiced|practicing|grades?)\b", re.I),
     "Possibly US usage (practised, practising, Year 4).", False),
    ("pressure", re.compile(
        r"\b(?:falling behind|fall behind|behind (?:her|his|their|other)|don'?t miss|last chance|limited time|hurry|"
        r"running out|urgent)\b", re.I),
     "Pressure wording. The brand voice is calm and never shames.", False),
    ("not-built", re.compile(
        r"(?<!into )\b(?:accounts?|log[ -]?in|sign[ -]?in|sign[ -]?up|sync(?:s|ed|ing)?|cloud|leaderboards?|subscriptions?|"
        r"app store|play store|free|prices?|pay|paid|premium)\b", re.I),
     "Names something the product does not have (accounts, logging in, syncing, money). Fine only when it says the product has none.", True),
    ("superlative", re.compile(
        r"\bthe (?:only|first|best|most)\b|\b(?:ultimate|revolutionary|world-class|perfect|amazing|magic|instantly|effortless)\b|#1", re.I),
     "Superlative or hype. Needs a source or should go.", False),
    ("accreditation", re.compile(r"\b(?:NFER|SATs?|KS2)\b"),
     "Names an external test or body. Check the claim is only a similarity and says so.", False),
]

NEGATION = re.compile(r"\b(?:no|not|without|never|none|nothing)\b\W+(?:\w+\W+){0,2}$", re.I)


def parse_attrs(text):
    attrs = {}
    for token in text.split():
        if "=" in token:
            key, value = token.split("=", 1)
            attrs[key] = value
    return attrs


def extract(lines):
    """Return (blocks, problems). A block is {name, start, attrs, lines: [(lineno, text)]}."""
    blocks, problems, current = [], [], None
    has_markers = any(START.search(line) or END.search(line) for line in lines)
    if not has_markers:
        return [{"name": "whole file", "start": 1, "attrs": {}, "lines": list(enumerate(lines, 1))}], problems
    for number, line in enumerate(lines, 1):
        start = START.search(line)
        if start:
            if current:
                problems.append((number, "copy:start inside an open block (opened at line %d)" % current["start"]))
            attrs = parse_attrs(start.group("attrs"))
            current = {"name": attrs.get("name", "copy"), "start": number, "attrs": attrs, "lines": []}
        elif END.search(line):
            if not current:
                problems.append((number, "copy:end with no copy:start"))
            else:
                blocks.append(current)
                current = None
        elif current:
            current["lines"].append((number, line))
    if current:
        problems.append((current["start"], "copy:start never closed"))
    return blocks, problems


def words(text):
    """Count words, ignoring markdown tokens such as list dashes and bold markers."""
    return len([token for token in text.split() if re.search(r"\w", token)])


def check_style(number, text, findings):
    visible = CODE_SPAN.sub(" ", text)
    for level, rules in (("ERROR", ERRORS), ("WARN", WARNINGS)):
        for rule, pattern, message, negatable in rules:
            for match in pattern.finditer(visible):
                if negatable and NEGATION.search(visible[: match.start()]):
                    continue
                findings.append((number, level, rule, message, match.group(0)))


def limit(block, key):
    values = [int(v) for v in (block["attrs"].get(key), DEFAULT_LIMITS.get(block["name"], {}).get(key)) if v]
    return min(values) if values else None


def front_matter(lines):
    if not lines or lines[0].strip() != "---":
        return {}
    data = {}
    for line in lines[1:]:
        if line.strip() == "---":
            break
        match = re.match(r"^([a-z_]+):\s*([^#\s][^#]*?)?\s*(?:#.*)?$", line)
        if match:
            data[match.group(1)] = (match.group(2) or "").strip()
    return data


def check_file(path):
    """Return (findings, problems, checked). findings: (line, level, rule, message, snippet)."""
    with open(path, encoding="utf-8") as handle:
        lines = handle.read().splitlines()
    blocks, problems = extract(lines)
    findings, checked = [], 0

    for number, text in enumerate(lines, 1):
        for rule, pattern, message in WHOLE_FILE:
            for match in pattern.finditer(text):
                findings.append((number, "ERROR", rule, message, match.group(0)))

    for block in blocks:
        body = [text for _, text in block["lines"] if text.strip()]
        checked += len(body)
        for number, text in block["lines"]:
            check_style(number, text, findings)
        joined = "\n".join(body)
        max_words, max_chars = limit(block, "max-words"), limit(block, "max-chars")
        if max_words and words(joined) > max_words:
            findings.append((block["start"], "ERROR", "too-long",
                             "'%s' is %d words, the limit is %d." % (block["name"], words(joined), max_words), ""))
        squashed = " ".join(joined.split())
        if max_chars and len(squashed) > max_chars:
            findings.append((block["start"], "ERROR", "too-long",
                             "'%s' is %d characters, the limit is %d." % (block["name"], len(squashed), max_chars), ""))

    meta = front_matter(lines)
    is_record = any(line.strip().startswith("claims_total:") for line in lines[:40])
    if not is_record:
        for block in blocks:
            if block["name"] != "whole file" and not any(text.strip() for _, text in block["lines"]):
                findings.append((block["start"], "WARN", "empty-block", "'%s' has no copy yet." % block["name"], ""))
    if is_record and not problems:
        approved = meta.get("status") == "approved"
        level = "ERROR" if approved else "WARN"
        seen = {block["name"]: block for block in blocks}
        for name in REQUIRED_BLOCKS:
            if name not in seen:
                findings.append((1, level, "missing-block", "A release record needs a '%s' copy block." % name, ""))
            elif not any(text.strip() for _, text in seen[name]["lines"]):
                findings.append((seen[name]["start"], level, "empty-block",
                                 "'%s' has no copy yet%s." % (name, " and the record is approved" if approved else ""), ""))
    return sorted(findings), problems, checked


def main(argv):
    if not argv:
        print(__doc__)
        return 2
    errors = warnings = 0
    malformed = False
    for path in argv:
        try:
            findings, problems, checked = check_file(path)
        except OSError as problem:
            print("%s: cannot read (%s)" % (path, problem.strerror or problem))
            malformed = True
            continue
        for number, message in problems:
            print("%s:%d: MARKER %s" % (path, number, message))
            malformed = True
        for number, level, rule, message, snippet in findings:
            shown = ' "%s"' % snippet if snippet else ""
            print("%s:%d: %s %s: %s%s" % (path, number, level, rule, message, shown))
            if level == "ERROR":
                errors += 1
            else:
                warnings += 1
        print("%s: %d copy lines checked" % (path, checked))
    print("%d errors, %d warnings" % (errors, warnings))
    if malformed:
        return 2
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
