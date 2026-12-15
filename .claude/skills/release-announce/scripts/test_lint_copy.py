#!/usr/bin/env python3
"""Tests for lint_copy.py. Run: python3 .claude/skills/release-announce/scripts/test_lint_copy.py"""
import os
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import lint_copy  # noqa: E402

EM = chr(0x2014)
EN = chr(0x2013)


def run(text, name="draft.md"):
    """Write text to a temp file, lint it, and return (findings, problems, checked)."""
    with tempfile.TemporaryDirectory() as folder:
        path = os.path.join(folder, name)
        with open(path, "w", encoding="utf-8") as handle:
            handle.write(text)
        return lint_copy.check_file(path)


def rules(findings, level=None):
    return sorted({rule for _, lvl, rule, _, _ in findings if level is None or lvl == level})


class Clean(unittest.TestCase):
    def test_clean_copy_has_no_findings(self):
        findings, problems, checked = run("Today's practice now opens on a preview of each skill.\n")
        self.assertEqual(findings, [])
        self.assertEqual(problems, [])
        self.assertEqual(checked, 1)

    def test_maths_and_practise_are_fine(self):
        findings, _, _ = run("Maths practice for Year 4. Practise a skill, then check the colour of the bar.\n")
        self.assertEqual(findings, [])


class Errors(unittest.TestCase):
    def test_em_dash(self):
        self.assertIn("em-dash", rules(run("A new screen %s it is called Today.\n" % EM)[0], "ERROR"))

    def test_spaced_en_dash_but_not_a_range(self):
        self.assertIn("spaced-en-dash", rules(run("A new screen %s it is called Today.\n" % EN.join([" ", " "]))[0]))
        self.assertEqual(run("Years 3%s4 are covered.\n" % EN)[0], [])

    def test_email(self):
        self.assertIn("email", rules(run("Write to someone@example.com\n")[0], "ERROR"))

    def test_placeholder(self):
        self.assertIn("placeholder", rules(run("Find it under TODO.\n")[0], "ERROR"))
        self.assertIn("placeholder", rules(run("Hello <name>, here is what is new.\n")[0], "ERROR"))

    def test_us_spelling(self):
        for text in ("Pick a color.", "Her favorite skill.", "A math game.", "The center column.", "In 4th grade."):
            self.assertIn("us-spelling", rules(run(text + "\n")[0], "ERROR"), text)

    def test_outcome_promises(self):
        for text in ("Guaranteed to help.", "This will improve her marks.", "It boosts exam scores.", "A proven method."):
            self.assertIn("outcome-promise", rules(run(text + "\n")[0], "ERROR"), text)

    def test_endorsement(self):
        for text in ("Teacher approved lessons.", "Curriculum aligned.", "An official practice site.", "Teacher-reviewed."):
            self.assertIn("endorsement", rules(run(text + "\n")[0], "ERROR"), text)


class Warnings(unittest.TestCase):
    def test_pressure_is_a_warning_not_an_error(self):
        findings = run("Don't miss out, hurry.\n")[0]
        self.assertIn("pressure", rules(findings, "WARN"))
        self.assertEqual(rules(findings, "ERROR"), [])

    def test_not_built_warns_unless_negated(self):
        self.assertIn("not-built", rules(run("Log in to sync your child's progress.\n")[0], "WARN"))
        self.assertEqual(rules(run("There are no accounts and nothing syncs.\n")[0]), [])
        self.assertEqual(rules(run("It works without an account.\n")[0]), [])

    def test_superlative_and_external_body(self):
        self.assertIn("superlative", rules(run("The best way to practise.\n")[0], "WARN"))
        self.assertIn("accreditation", rules(run("In the style of the SATs.\n")[0], "WARN"))


class Markers(unittest.TestCase):
    def test_style_rules_only_apply_inside_markers(self):
        text = "Notes outside say color and center.\n<!-- copy:start name=a -->\nClean line.\n<!-- copy:end -->\nMore color outside.\n"
        findings, problems, checked = run(text)
        self.assertEqual(findings, [])
        self.assertEqual(problems, [])
        self.assertEqual(checked, 1)

    def test_em_dash_and_email_are_checked_everywhere(self):
        text = "Outside %s here.\nWrite to a.b@example.com\n<!-- copy:start name=a -->\nClean.\n<!-- copy:end -->\n" % EM
        self.assertEqual(rules(run(text)[0], "ERROR"), ["em-dash", "email"])

    def test_problem_inside_marker_reports_its_line(self):
        text = "x\n<!-- copy:start name=a -->\nFine.\nBad %s here.\n<!-- copy:end -->\n" % EM
        findings, _, _ = run(text)
        self.assertEqual([(number, rule) for number, _, rule, _, _ in findings], [(4, "em-dash")])

    def test_unclosed_and_stray_markers(self):
        self.assertTrue(run("<!-- copy:start name=a -->\ntext\n")[1])
        self.assertTrue(run("text\n<!-- copy:end -->\n")[1])
        self.assertTrue(run("<!-- copy:start name=a -->\n<!-- copy:start name=b -->\n<!-- copy:end -->\n")[1])

    def test_max_words(self):
        body = " ".join(["word"] * 12)
        over = run("<!-- copy:start name=p max-words=10 -->\n%s\n<!-- copy:end -->\n" % body)[0]
        self.assertIn("too-long", rules(over, "ERROR"))
        exact = run("<!-- copy:start name=p max-words=12 -->\n%s\n<!-- copy:end -->\n" % body)[0]
        self.assertEqual(exact, [])

    def test_max_chars(self):
        over = run("<!-- copy:start name=o max-chars=10 -->\n%s\n<!-- copy:end -->\n" % ("x" * 11))[0]
        self.assertIn("too-long", rules(over, "ERROR"))
        self.assertEqual(run("<!-- copy:start name=o max-chars=10 -->\n%s\n<!-- copy:end -->\n" % ("x" * 10))[0], [])

    def test_empty_block_warns(self):
        findings = run("<!-- copy:start name=p -->\n<!-- copy:end -->\n")[0]
        self.assertEqual(rules(findings), ["empty-block"])
        self.assertEqual(rules(findings, "ERROR"), [])


class Reviewed(unittest.TestCase):
    """Fixes from the first code review."""

    def test_honest_limits_pass_but_claims_fail(self):
        for text in ("The lessons are not yet teacher reviewed.", "This is not official.", "Not curriculum aligned."):
            self.assertEqual(rules(run(text + "\n")[0], "ERROR"), [], text)
        for text in ("Teacher reviewed lessons.", "Now official.", "Lessons are teacher approved."):
            self.assertIn("endorsement", rules(run(text + "\n")[0], "ERROR"), text)

    def test_code_spans_are_not_style_checked(self):
        text = "<!-- copy:start name=release-notes -->\nUses `--color-bg`, `align-items: center` and `Math.floor` in `js/math.js`.\n<!-- copy:end -->\n"
        self.assertEqual(run(text)[0], [])
        self.assertIn("us-spelling", rules(run("<!-- copy:start name=a -->\nPick a color.\n<!-- copy:end -->\n")[0]))

    def test_sats_ready_is_an_error(self):
        self.assertIn("outcome-promise", rules(run("She will be SATs ready.\n")[0], "ERROR"))
        self.assertIn("outcome-promise", rules(run("A SATs-ready site.\n")[0], "ERROR"))

    def test_money_and_hyphenated_login_warn(self):
        for text in ("Free for a month.", "A premium plan.", "Sign-in with email.", "A log-in screen."):
            self.assertIn("not-built", rules(run(text + "\n")[0], "WARN"), text)
        self.assertEqual(rules(run("There is no premium plan and nothing to pay.\n")[0]), [])
        self.assertEqual(rules(run("Take it into account.\n")[0]), [])

    def test_limits_for_named_blocks_cannot_be_removed(self):
        long_parent = "<!-- copy:start name=parent -->\n%s\n<!-- copy:end -->\n" % " ".join(["word"] * 151)
        self.assertIn("too-long", rules(run(long_parent)[0], "ERROR"))
        long_line = "<!-- copy:start name=one-line -->\n%s\n<!-- copy:end -->\n" % ("x" * 101)
        self.assertIn("too-long", rules(run(long_line)[0], "ERROR"))

    def test_marker_may_only_tighten_the_limit(self):
        loose = "<!-- copy:start name=parent max-words=999 -->\n%s\n<!-- copy:end -->\n" % " ".join(["word"] * 151)
        self.assertIn("too-long", rules(run(loose)[0], "ERROR"))

    def test_markdown_tokens_are_not_words(self):
        bullets = "\n".join(["- **%s**" % w for w in ["one", "two", "three"]]) + "\n" + " ".join(["word"] * 147)
        text = "<!-- copy:start name=parent -->\n%s\n<!-- copy:end -->\n" % bullets
        self.assertEqual(run(text)[0], [])

    def record(self, status, parent="Something a parent can use."):
        return (
            "---\nstatus: %s\nmetrics:\n  claims_total: 1\n---\n"
            "<!-- copy:start name=release-notes -->\nNotes.\n<!-- copy:end -->\n"
            "<!-- copy:start name=parent -->\n%s\n<!-- copy:end -->\n"
            "<!-- copy:start name=one-line -->\nA line.\n<!-- copy:end -->\n" % (status, parent)
        )

    def test_draft_with_empty_blocks_only_warns(self):
        findings = run(self.record("draft", parent=""))[0]
        self.assertEqual(rules(findings, "ERROR"), [])
        self.assertIn("empty-block", rules(findings, "WARN"))

    def test_approved_record_needs_every_block_filled(self):
        self.assertEqual(run(self.record("approved"))[0], [])
        self.assertIn("empty-block", rules(run(self.record("approved", parent=""))[0], "ERROR"))

    def test_approved_record_needs_every_block_present(self):
        text = "---\nstatus: approved\nmetrics:\n  claims_total: 1\n---\n<!-- copy:start name=parent -->\nHi.\n<!-- copy:end -->\n"
        self.assertEqual(rules(run(text)[0], "ERROR"), ["missing-block"])

    def test_front_matter_is_checked_for_email_and_em_dash(self):
        text = self.record("draft").replace("status: draft", "status: draft\napproved_by: a@b.co %s" % EM)
        self.assertEqual(rules(run(text)[0], "ERROR"), ["em-dash", "email"])


class Cli(unittest.TestCase):
    def cli(self, text):
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, "draft.md")
            with open(path, "w", encoding="utf-8") as handle:
                handle.write(text)
            return subprocess.run([sys.executable, os.path.join(HERE, "lint_copy.py"), path], capture_output=True, text=True)

    def test_exit_codes(self):
        self.assertEqual(self.cli("Fine.\n").returncode, 0)
        self.assertEqual(self.cli("Bad %s here.\n" % EM).returncode, 1)
        self.assertEqual(self.cli("<!-- copy:start -->\nunclosed\n").returncode, 2)
        self.assertEqual(subprocess.run([sys.executable, os.path.join(HERE, "lint_copy.py")], capture_output=True, text=True).returncode, 2)

    def test_missing_file_exits_2_without_a_traceback(self):
        result = subprocess.run([sys.executable, os.path.join(HERE, "lint_copy.py"), "/no/such/file.md"], capture_output=True, text=True)
        self.assertEqual(result.returncode, 2)
        self.assertNotIn("Traceback", result.stderr)

    def test_warnings_do_not_fail(self):
        result = self.cli("Hurry, the best practice.\n")
        self.assertEqual(result.returncode, 0)
        self.assertIn("WARN pressure", result.stdout)

    def test_the_shipped_template_lints_clean_of_errors(self):
        template = os.path.join(HERE, "..", "template.md")
        result = subprocess.run([sys.executable, os.path.join(HERE, "lint_copy.py"), template], capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stdout)


if __name__ == "__main__":
    unittest.main()
