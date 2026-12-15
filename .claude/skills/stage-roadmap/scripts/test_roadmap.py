#!/usr/bin/env python3
"""Self-test for roadmap.py: python3 -I test_roadmap.py"""
import datetime, os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import roadmap  # noqa: E402

TODAY = datetime.date(2026, 12, 15)
BASE = "https://github.com/o/r/pull/"


def idea(slug, **kw):
    fm = {"title": slug.upper(), "slug": slug, "status": "proposed", "reach": "Weekly", "impact": "Low", "confidence": "80",
          "size": "2", "created": "2026-12-01", "originator": "A Person (@someone) a.person@example.com"}
    fm.update(kw)
    return "---\n" + "\n".join("%s: %s" % (k, v) for k, v in fm.items() if v is not None) + "\n---\n\n# T\n## Problem or opportunity\nSome problem.\n"


def pr(n, head, state="open", merged=None, body="", draft=False, created="2026-12-10T09:00:00Z", title="t"):
    return dict(number=n, title=title, url=BASE + str(n), state=state, draft=draft, merged_at=merged, created_at=created, head=head, body=body)


def rel(prs, status="approved", date="2026-12-14"):
    return dict(name="x.md", date=date, status=status, prs=set(prs))


def stage(ideas, plans=(), prs=(), qe=None, releases=(), want=None, prs_known=True):
    import build as bq
    open_plans = {p["head"][len("docs/plans/"):] for p in prs if p["head"].startswith("docs/plans/") and p["state"] == "open"}
    items, _ = bq.build(ideas, set(plans), open_plans if prs_known else None)
    items = roadmap.classify(items, set(plans), list(prs) if prs_known else None, qe or {}, list(releases), TODAY)
    return items if want is None else items[want]


class Stages(unittest.TestCase):
    def test_unsized_idea_is_captured_and_sized_idea_is_sized(self):
        it = stage({"a": idea("a", size=""), "b": idea("b")})
        self.assertEqual((it["a"]["stage"], it["b"]["stage"]), ("captured", "sized"))

    def test_open_plan_pr_is_plan_in_review(self):
        i = stage({"a": idea("a", status="promoted")}, prs=[pr(7, "docs/plans/a")], want="a")
        self.assertEqual(i["stage"], "plan-review")
        self.assertEqual(i["links"], [("#7", BASE + "7")])
        self.assertEqual(i["since"], "2026-12-10")

    def test_merged_plan_is_ready_to_build_dated_from_the_plan_pr(self):
        i = stage({"a": idea("a", status="promoted")}, plans=["a"], prs=[pr(7, "docs/plans/a", "closed", "2026-12-12T10:00:00Z")], want="a")
        self.assertEqual((i["stage"], i["since"]), ("ready", "2026-12-12"))

    def test_open_pr_citing_the_plan_is_building_and_draft_is_noted(self):
        i = stage({"a": idea("a", status="promoted")}, plans=["a"], prs=[pr(9, "claude/x", body="Plan: docs/plans/a/", draft=True)], want="a")
        self.assertEqual(i["stage"], "building")
        self.assertIn("Draft", i["note"])

    def test_qe_verdict_moves_it_to_qe(self):
        base = dict(ideas={"a": idea("a", status="promoted")}, plans=["a"], prs=[pr(9, "claude/x", body="docs/plans/a")], want="a")
        ok = stage(qe={9: ("Approved", "2026-12-14")}, **base)
        self.assertEqual((ok["stage"], ok["verdict"], ok["since"]), ("qe", "Approved", "2026-12-14"))
        self.assertEqual(ok["flags"], [])
        bad = stage(qe={9: ("Changes needed", "2026-12-14")}, **base)
        self.assertIn("QE: changes needed", bad["flags"])

    def test_merged_then_announced_only_when_an_approved_record_lists_every_pr(self):
        p = [pr(9, "claude/x", "closed", "2026-12-13T10:00:00Z", body="docs/plans/a")]
        ideas = {"a": idea("a", status="promoted")}
        self.assertEqual(stage(ideas, ["a"], p, want="a")["stage"], "merged")
        self.assertEqual(stage(ideas, ["a"], p, releases=[rel([9])], want="a")["stage"], "announced")
        draft = stage(ideas, ["a"], p, releases=[rel([9], status="draft")], want="a")
        self.assertEqual(draft["stage"], "merged")
        self.assertIn("not yet approved", draft["note"])
        self.assertEqual(stage(ideas, ["a"], p + [pr(10, "claude/y", "closed", "2026-12-14T10:00:00Z", body="docs/plans/a")], releases=[rel([9])], want="a")["stage"], "merged")

    def test_open_slice_wins_over_merged_slice(self):
        p = [pr(9, "c/x", "closed", "2026-12-13T10:00:00Z", body="docs/plans/a"), pr(10, "c/y", body="docs/plans/a")]
        i = stage({"a": idea("a", status="promoted")}, ["a"], p, want="a")
        self.assertEqual(i["stage"], "building")
        self.assertIn("1 other slice already merged", i["note"])

    def test_closed_unmerged_pr_is_ignored(self):
        i = stage({"a": idea("a", status="promoted")}, ["a"], [pr(9, "c/x", "closed", None, body="docs/plans/a")], want="a")
        self.assertEqual(i["stage"], "ready")

    def test_first_cited_plan_is_the_one_built(self):
        ideas = {"a": idea("a", status="promoted"), "b": idea("b", status="promoted")}
        it = stage(ideas, ["a", "b"], [pr(9, "c/x", body="Builds docs/plans/a. Follows docs/plans/b.")])
        self.assertEqual((it["a"]["stage"], it["b"]["stage"]), ("building", "ready"))

    def test_pr_citing_an_unknown_folder_is_not_attached(self):
        it = stage({"a": idea("a")}, prs=[pr(9, "c/x", body="see docs/plans/sizing-anchors.md")])
        self.assertEqual(it["a"]["stage"], "sized")

    def test_pr_citing_a_plan_that_is_not_on_main_is_flagged(self):
        i = stage({"a": idea("a", status="promoted")}, [], [pr(9, "c/x", body="docs/plans/a")], want="a")
        self.assertEqual(i["stage"], "building")
        self.assertTrue(any("not on main" in g for g in i["gaps"]))

    def test_rejected_is_its_own_stage_whatever_else_matches(self):
        i = stage({"a": idea("a", status="rejected", rejection_reason="no")}, want="a")
        self.assertEqual(i["stage"], "rejected")
        self.assertFalse(i["recent"])

    def test_plan_with_no_idea_still_appears(self):
        it = stage({}, plans=["old-plan"])
        self.assertEqual((it["old-plan"]["stage"], it["old-plan"]["title"]), ("ready", "Old plan"))

    def test_github_unreadable_does_not_invent_stages(self):
        i = stage({"a": idea("a", status="promoted")}, ["a"], prs_known=False, want="a")
        self.assertEqual(i["stage"], "ready")
        self.assertIn("could not be read", i["note"])


class Gaps(unittest.TestCase):
    def test_rating_gaps_stay_with_the_build_queue_but_stage_gaps_show(self):
        it = stage({"a": idea("a", reach=None, size=""), "b": idea("b", status="promoted")})
        self.assertEqual(it["a"]["gaps"], [])
        self.assertTrue(any("plan is not on main" in g for g in it["b"]["gaps"]))


class Recent(unittest.TestCase):
    def test_recent_is_the_last_seven_days(self):
        it = stage({"new": idea("new", created="2026-12-10"), "old": idea("old", created="2026-12-01")})
        self.assertTrue(it["new"]["recent"])
        self.assertFalse(it["old"]["recent"])


class Page(unittest.TestCase):
    def page(self, ideas, **kw):
        items = stage(ideas, **kw)
        return roadmap.render(items, "abc1234", "o/r", TODAY, True)

    def test_page_has_every_stage_column_and_never_the_originator_or_an_email(self):
        out = self.page({"a": idea("a")})
        for _, name, _ in roadmap.STAGES:
            self.assertIn(name, out)
        self.assertNotIn("a.person@example.com", out)
        self.assertNotIn("someone", out)

    def test_titles_and_notes_are_escaped(self):
        out = self.page({"a": idea("a", title="<script>alert(1)</script>")})
        self.assertNotIn("<script>alert", out)
        self.assertIn("&lt;script&gt;", out)

    def test_only_github_pull_request_links_are_written(self):
        items = stage({"a": idea("a", status="promoted")}, ["a"], [pr(9, "c/x", body="docs/plans/a")])
        items["a"]["links"] = [("#9", "javascript:alert(1)"), ("#9", BASE + "9")]
        out = roadmap.render(items, "abc1234", "o/r", TODAY, True)
        self.assertNotIn("javascript:", out)
        self.assertIn(BASE + "9", out)

    def test_warns_when_github_could_not_be_read(self):
        items = stage({"a": idea("a")}, prs_known=False)
        self.assertIn("GitHub could not be read", roadmap.render(items, "abc1234", "o/r", TODAY, False))


class Verdict(unittest.TestCase):
    def test_verdict_is_found_in_plain_and_bold_review_text(self):
        for body, want in (("QE verdict: Approved\n\nAll ACs pass.", "Approved"), ("**QE verdict: Changes needed**", "Changes needed"), ("qe verdict:approved", "approved")):
            self.assertEqual(roadmap.VERDICT.search(body).group(1).lower(), want.lower())
        self.assertIsNone(roadmap.VERDICT.search("Looks good to me"))


class Releases(unittest.TestCase):
    def test_release_record_front_matter_is_read(self):
        r = roadmap.parse_release("2026-12-14-thing.md", "---\ndate: 2026-12-14\nstatus: approved   # note\nprs: [12, 13]\n---\n# R\n")
        self.assertEqual((r["date"], r["status"], r["prs"]), ("2026-12-14", "approved", {12, 13}))

    def test_empty_prs_and_missing_date_fall_back_to_the_file_name(self):
        r = roadmap.parse_release("2026-12-14-thing.md", "---\nstatus: draft\nprs: []\n---\n")
        self.assertEqual((r["date"], r["prs"]), ("2026-12-14", set()))


if __name__ == "__main__":
    unittest.main()
