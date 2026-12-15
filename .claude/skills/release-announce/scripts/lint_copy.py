#!/usr/bin/env python3
"""Mechanical checks for release copy (the cheap checks that need no judgement).

Usage: lint_copy.py <file.md> [<file.md> ...]

Only the lines between <!-- copy:start ... --> and <!-- copy:end --> are checked. A file with no
markers is checked whole. A start marker may carry limits, for example:

    <!-- copy:start name=parent max-words=150 -->
    <!-- copy:start name=one-line max-chars=100 -->

Errors fail the run (exit 1). Warnings are printed and need a human look. Exit 2 means the markers
are malformed. The semantic checks (is the claim true?) belong to the claims-check agent.
"""
import re
import sys

START = re.compile(r"<!--\s*copy:start(?P<attrs>[^>]*?)-->")
END = re.compile(r"<!--\s*copy:end\s*-->")

# (rule, pattern, message). Escapes are used so this file never contains an em dash itself.
ERRORS = [
    ("em-dash", re.compile("\u2014"), "No em dashes in copy. Use a comma, colon or full stop."),
    ("spaced-en-dash", re.compile("\\s\u2013\\s"), "A spaced en dash reads as an em dash. Use a comma, colon or full stop."),
    ("email", re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+"), "No email addresses in copy."),
    ("placeholder", re.compile(r"\b(?:TODO|TBD|XXX|lorem ipsum)\b|\[\.\.\.\]|</?[a-z][a-z ]*>", re.I),
     "Placeholder or markup left in the copy."),
    ("us-spelling", re.compile(
        r"\b(?:color(?:s|ed|ing|ful)?|favorites?|centers?|centered|organiz\w+|recogniz\w+|behavior|"
        r"meters?|liters?|math|mom|elementary school|4th grade|fourth grade|grade 4)\b", re.I),
     "US spelling or term. Use UK English (colour, centre, maths, Year 4)."),
    ("outcome-promise", re.compile(
        r"\bguarantee[sd]?\b|\bproven\b|\bclinically\b|\bwill (?:improve|boost|raise|increase|transform)\b|"
        r"\b(?:improves?|boosts?|raises?|increases?)\b[^.]{0,30}\b(?:grades?|scores?|results?|marks?|SATs?|confidence)\b", re.I),
     "Outcome promise. The brand voice never promises results."),
    ("endorsement", re.compile(
        r"\bteacher[- ](?:approved|reviewed|recommended|tested|designed)\b|\bcurriculum[- ](?:aligned|approved|mapped)\b|"
        r"\b(?:official|endorsed|certified|accredited)\b", re.I),
     "Endorsement claim. The pilot lessons are not teacher reviewed and skills are not mapped to curriculum statements."),
]

WARNINGS = [
    ("us-spelling-maybe", re.compile(r"\b(?:practiced|practicing|grades?)\b", re.I),
     "Possibly US usage (practised, practising, Year 4)."),
    ("pressure", re.compile(
        r"\b(?:falling behind|fall behind|behind (?:her|his|their|other)|don'?t miss|last chance|limited time|hurry|"
        r"running out|urgent)\b", re.I),
     "Pressure wording. The brand voice is calm and never shames."),
    ("not-built", re.compile(
        r"\b(?:accounts?|log ?in|sign ?in|sign ?up|sync(?:s|ed|ing)?|cloud|leaderboards?|subscriptions?|app store|play store)\b", re.I),
     "Names something the product does not have. Fine only when it says the product has none."),
    ("superlative", re.compile(
        r"\bthe (?:only|first|best|most)\b|\b(?:ultimate|revolutionary|world-class|perfect|amazing|magic|instantly|effortless)\b|#1", re.I),
     "Superlative or hype. Needs a source or should go."),
    ("accreditation", re.compile(r"\b(?:NFER|SATs?|KS2)\b"),
     "Names an external test or body. Check the claim is only a similarity and says so."),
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


def check_text(number, text, findings):
    for level, rules in (("ERROR", ERRORS), ("WARN", WARNINGS)):
        for rule, pattern, message in rules:
            for match in pattern.finditer(text):
                if rule == "not-built" and NEGATION.search(text[: match.start()]):
                    continue
                findings.append((number, level, rule, message, match.group(0)))


def check_file(path):
    """Return (findings, problems, summary). findings: (line, level, rule, message, snippet)."""
    with open(path, encoding="utf-8") as handle:
        lines = handle.read().splitlines()
    blocks, problems = extract(lines)
    findings, checked = [], 0
    for block in blocks:
        body = [text for _, text in block["lines"] if text.strip()]
        checked += len(body)
        for number, text in block["lines"]:
            check_text(number, text, findings)
        joined = "\n".join(body)
        limit_words = block["attrs"].get("max-words")
        limit_chars = block["attrs"].get("max-chars")
        if limit_words and len(joined.split()) > int(limit_words):
            findings.append((block["start"], "ERROR", "too-long",
                             "'%s' is %d words, the limit is %s." % (block["name"], len(joined.split()), limit_words), ""))
        if limit_chars and len(" ".join(joined.split())) > int(limit_chars):
            findings.append((block["start"], "ERROR", "too-long",
                             "'%s' is %d characters, the limit is %s." % (block["name"], len(" ".join(joined.split())), limit_chars), ""))
        if not body and block["name"] != "whole file":
            findings.append((block["start"], "WARN", "empty-block", "'%s' has no copy yet." % block["name"], ""))
    return findings, problems, checked


def main(argv):
    if not argv:
        print(__doc__)
        return 2
    errors = warnings = 0
    malformed = False
    for path in argv:
        findings, problems, checked = check_file(path)
        for number, message in problems:
            print("%s:%d: MARKER %s" % (path, number, message))
            malformed = True
        for number, level, rule, message, snippet in sorted(findings):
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
