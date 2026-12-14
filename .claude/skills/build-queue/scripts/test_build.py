#!/usr/bin/env python3
"""Self-test for build.py: python3 -I test_build.py"""
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build  # noqa: E402


def idea(slug, **kw):
    fm = {"title": slug, "slug": slug, "status": "proposed", "reach": "Weekly", "impact": "Low", "confidence": "80", "size": "2"}
    fm.update(kw)
    return "---\n" + "\n".join("%s: %s" % (k, v) for k, v in fm.items() if v is not None) + "\n---\n\n# T\n## Problem or opportunity\nSome problem.\n"


def run(ideas, plans=(), prs=None):
    return build.build(ideas, set(plans), prs)


class Ranking(unittest.TestCase):
    def test_value_orders_ideas(self):
        _, r = run({"lo": idea("lo", impact="Low"), "hi": idea("hi", reach="Daily", impact="High")})
        self.assertEqual(r, ["hi", "lo"])

    def test_po_confidence_overrides_confidence(self):
        items, _ = run({"a": idea("a", reach="Daily", impact="Medium", confidence="100", po_confidence="50")})
        self.assertAlmostEqual(items["a"]["value"], 2.0)

    def test_blocker_is_placed_before_what_it_blocks(self):
        _, r = run({"base": idea("base", impact="Minimal"), "top": idea("top", reach="Constantly", impact="Massive", blocked_by="base"), "mid": idea("mid", reach="Daily")})
        self.assertLess(r.index("base"), r.index("top"))
        self.assertLess(r.index("top"), r.index("mid"))

    def test_override_jumps_the_queue_and_pulls_its_blockers(self):
        _, r = run({"big": idea("big", reach="Constantly", impact="Massive"), "bug": idea("bug", reach="Occasionally", impact="Minimal", override="data-loss", blocked_by="fix"), "fix": idea("fix", impact="Minimal")})
        self.assertEqual(r[:2], ["fix", "bug"])

    def test_loops_are_flagged_on_both_ideas_and_do_not_crash(self):
        items, r = run({"a": idea("a", blocked_by="b"), "b": idea("b", blocked_by="a")})
        self.assertEqual(sorted(r), ["a", "b"])
        for s in "ab":
            self.assertTrue(any("loop" in g for g in items[s]["gaps"]))

    def test_only_proposed_ideas_are_ranked(self):
        _, r = run({"p": idea("p", status="promoted"), "x": idea("x", status="rejected", rejection_reason="no"), "o": idea("o")})
        self.assertEqual(r, ["o"])


class Gaps(unittest.TestCase):
    def gaps(self, **kw):
        items, _ = run({"a": idea("a", **kw)})
        return items["a"]["gaps"]

    def test_clean_idea_has_no_gaps(self):
        self.assertEqual(self.gaps(), [])

    def test_missing_and_unknown_ratings(self):
        g = self.gaps(reach=None, impact="Huge", confidence="75")
        self.assertIn("missing reach", g)
        self.assertTrue(any("impact 'Huge'" in x for x in g))
        self.assertTrue(any("confidence '75'" in x for x in g))

    def test_size_gaps(self):
        self.assertIn("not sized", self.gaps(size=None))
        self.assertTrue(any("not 1 to 5" in x for x in self.gaps(size="9")))
        self.assertTrue(any("breaking down" in x for x in self.gaps(size="5")))

    def test_dangling_slug_is_a_gap_but_free_text_blocker_is_not(self):
        g = self.gaps(blocked_by="ghost-idea; waiting for the teacher", parent="nope")
        self.assertTrue(any("ghost-idea" in x for x in g))
        self.assertTrue(any("parent 'nope'" in x for x in g))
        self.assertFalse(any("teacher" in x for x in g))

    def test_rejected_needs_a_reason(self):
        self.assertIn("rejected with no reason", self.gaps(status="rejected"))
        self.assertEqual(self.gaps(status="rejected", rejection_reason="out of scope"), [])

    def test_promoted_needs_a_plan_or_open_pr(self):
        i, _ = run({"p": idea("p", status="promoted")}, plans=[], prs=set())
        self.assertTrue(any("no open PR" in g for g in i["p"]["gaps"]))
        i, _ = run({"p": idea("p", status="promoted")}, plans=["p"], prs=set())
        self.assertEqual(i["p"]["plan_state"], "Plan merged")
        i, _ = run({"p": idea("p", status="promoted")}, plans=[], prs={"p"})
        self.assertEqual(i["p"]["plan_state"], "Plan in review")

    def test_open_questions_flagged_unless_none(self):
        text = idea("a") + "## Open questions\n- Should it be red?\n"
        items, _ = run({"a": text})
        self.assertIn("has open questions", items["a"]["gaps"])
        items, _ = run({"a": idea("a") + "## Open questions\nNone\n"})
        self.assertNotIn("has open questions", items["a"]["gaps"])


class Published(unittest.TestCase):
    def test_page_has_no_emails_or_originator_and_escapes_html(self):
        text = idea("a", title="Bad <b>x</b>", originator="Jo Bloggs (@jo)") .replace("Some problem.", "Mail jo@example.com now.")
        items, r = run({"a": text})
        page = build.render(items, r, "abc123", True)
        self.assertNotIn("jo@example.com", page)
        self.assertNotIn("Jo Bloggs", page)
        self.assertIn("Bad &lt;b&gt;x&lt;/b&gt;", page)
        self.assertNotIn("<b>x</b>", page)


if __name__ == "__main__":
    unittest.main()
