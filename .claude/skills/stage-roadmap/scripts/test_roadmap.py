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


def lanes_for(ideas, plans=(), prs=(), qe=None, releases=(), next_size=5):
    import build as bq
    open_plans = {p["head"][len("docs/plans/"):] for p in prs if p["head"].startswith("docs/plans/") and p["state"] == "open"}
    items, ranked = bq.build(ideas, set(plans), open_plans)
    items = roadmap.classify(items, set(plans), list(prs), qe or {}, list(releases), TODAY)
    return roadmap.lanes(items, ranked, next_size), items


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
        self.assertEqual(ok["note"], "Waiting for you to merge.")
        bad = stage(qe={9: ("Changes needed", "2026-12-14")}, **base)
        self.assertEqual((bad["stage"], bad["verdict"]), ("qe", "Changes needed"))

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

    def test_github_unreadable_lists_everything_after_sizing_as_unknown(self):
        it = stage({"a": idea("a", status="promoted"), "b": idea("b"), "c": idea("c", size="")}, ["a"], prs_known=False)
        self.assertEqual((it["a"]["stage"], it["b"]["stage"], it["c"]["stage"]), ("unknown", "sized", "captured"))
        self.assertIn("could not be read", it["a"]["note"])
        self.assertEqual(stage({}, ["old"], prs_known=False)["old"]["stage"], "unknown")

    def test_docs_branches_are_never_build_slices(self):
        ideas = {"a": idea("a", status="promoted")}
        build = pr(9, "claude/x", "closed", "2026-12-13T10:00:00Z", body="docs/plans/a")
        record = pr(10, "docs/release-2026-12-14-a", "closed", "2026-12-14T10:00:00Z", body="Release record for docs/plans/a")
        sizing = pr(11, "docs/sizing-anchors-2026-12-15", body="mentions docs/plans/a")
        self.assertEqual(stage(ideas, ["a"], [build, record, sizing], releases=[rel([9])], want="a")["stage"], "announced")

    def test_one_slice_without_a_verdict_hides_nothing(self):
        ideas = {"a": idea("a", status="promoted")}
        p = [pr(9, "c/x", body="docs/plans/a"), pr(10, "c/y", body="docs/plans/a")]
        mixed = stage(ideas, ["a"], p, qe={9: ("Approved", "2026-12-14")}, want="a")
        self.assertEqual(mixed["stage"], "building")
        self.assertIn("not all", mixed["note"])
        both = stage(ideas, ["a"], p, qe={9: ("Approved", "2026-12-14"), 10: ("Approved", "2026-12-13")}, want="a")
        self.assertEqual((both["stage"], both["verdict"]), ("qe", "Approved"))
        worst = stage(ideas, ["a"], p, qe={9: ("Approved", "2026-12-14"), 10: ("Changes needed", "2026-12-13")}, want="a")
        self.assertEqual(worst["verdict"], "Changes needed")

    def test_pr_title_is_used_when_the_description_cites_nothing(self):
        i = stage({"a": idea("a", status="promoted")}, ["a"], [pr(9, "c/x", body="", title="Build docs/plans/a")], want="a")
        self.assertEqual(i["stage"], "building")


class Lanes(unittest.TestCase):
    def test_in_flight_work_is_now_ordered_qe_then_building_then_ready(self):
        ideas = {s: idea(s, status="promoted") for s in "abc"}
        prs = [pr(1, "c/a", body="docs/plans/a"), pr(2, "c/b", body="docs/plans/b")]
        lm, _ = lanes_for(ideas, "abc", prs, qe={2: ("Approved", "2026-12-14")})
        self.assertEqual(lm["now"], ["b", "a", "c"])

    def test_recently_merged_is_just_shipped_and_old_merges_are_in_no_lane(self):
        ideas = {"new": idea("new", status="promoted"), "old": idea("old", status="promoted")}
        prs = [pr(1, "c/n", "closed", "2026-12-14T09:00:00Z", body="docs/plans/new"), pr(2, "c/o", "closed", "2026-11-01T09:00:00Z", body="docs/plans/old")]
        lm, items = lanes_for(ideas, ["new", "old"], prs)
        self.assertEqual(lm["shipped"], ["new"])
        self.assertEqual(items["old"]["lane"], "")

    def test_next_is_plans_in_review_then_top_ranked_ideas_up_to_the_limit(self):
        ideas = {"plan": idea("plan", status="promoted"), "hi": idea("hi", reach="Daily", impact="High"), "mid": idea("mid", reach="Daily"), "lo": idea("lo", impact="Minimal")}
        lm, _ = lanes_for(ideas, prs=[pr(1, "docs/plans/plan")], next_size=3)
        self.assertEqual(lm["next"], ["plan", "hi", "mid"])
        self.assertEqual(lm["later"], ["lo"])

    def test_many_plans_in_review_fill_next_and_push_every_idea_to_later(self):
        ideas = {"p1": idea("p1", status="promoted"), "p2": idea("p2", status="promoted"), "x": idea("x")}
        lm, _ = lanes_for(ideas, prs=[pr(1, "docs/plans/p1"), pr(2, "docs/plans/p2")], next_size=2)
        self.assertEqual((sorted(lm["next"]), lm["later"]), (["p1", "p2"], ["x"]))

    def test_unsized_ideas_still_rank_into_next(self):
        lm, items = lanes_for({"a": idea("a", size="")})
        self.assertEqual(lm["next"], ["a"])
        self.assertEqual(items["a"]["lane"], "next")

    def test_an_open_idea_with_a_plan_in_review_is_not_listed_twice(self):
        lm, _ = lanes_for({"a": idea("a")}, prs=[pr(1, "docs/plans/a")])
        self.assertEqual(lm["next"], ["a"])
        self.assertEqual(lm["later"], [])

    def test_rejected_and_unknown_are_in_no_lane(self):
        import build as bq
        items, ranked = bq.build({"r": idea("r", status="rejected", rejection_reason="no"), "u": idea("u", status="promoted")}, set(), None)
        items = roadmap.classify(items, set(), None, {}, [], TODAY)
        lm = roadmap.lanes(items, ranked)
        self.assertEqual([s for v in lm.values() for s in v], [])

    def test_page_shows_the_three_lanes_and_just_shipped(self):
        ideas = {"s": idea("s", status="promoted"), "q": idea("q")}
        lm, items = lanes_for(ideas, ["s"], [pr(1, "c/s", "closed", "2026-12-14T09:00:00Z", body="docs/plans/s")])
        out = roadmap.render(items, "abc1234", TODAY, True, [], lm)
        for word in ("Now", "Next", "Later", "Just shipped", "Stage board"):
            self.assertIn(word, out)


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
        return roadmap.render(items, "abc1234", TODAY, True)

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
        out = roadmap.render(items, "abc1234", TODAY, True)
        self.assertNotIn("javascript:", out)
        self.assertIn(BASE + "9", out)

    def test_warns_when_github_could_not_be_read_and_lists_unknowns_apart(self):
        items = stage({"a": idea("a", status="promoted")}, ["a"], prs_known=False)
        out = roadmap.render(items, "abc1234", TODAY, False)
        self.assertIn("Only Captured and Sized are reliable", out)
        self.assertIn("Stage unknown", out)

    def test_extra_warnings_are_shown(self):
        out = roadmap.render(stage({"a": idea("a")}), "abc1234", TODAY, True, ["QE verdicts could not be read for #9."])
        self.assertIn("QE verdicts could not be read for #9.", out)

    def test_emails_in_override_parent_and_blocked_by_never_reach_the_page(self):
        out = self.page({"a": idea("a", override="data-loss x@example.com", parent="gone@example.com", blocked_by="y@example.com z-missing")})
        self.assertNotIn("@example.com", out)

    def test_repository_name_is_not_written(self):
        self.assertNotIn("o/r", self.page({"a": idea("a")}))


class Verdict(unittest.TestCase):
    def test_verdict_is_found_in_plain_and_bold_review_text(self):
        for body, want in (("QE verdict: Approved\n\nAll ACs pass.", "Approved"), ("**QE verdict: Changes needed**", "Changes needed"), ("qe verdict:approved", "approved")):
            self.assertEqual(roadmap.VERDICT.search(body).group(1).lower(), want.lower())
        self.assertIsNone(roadmap.VERDICT.search("Looks good to me"))


class Fetching(unittest.TestCase):
    """fetch_prs and fetch_qe with the gh calls replaced by canned JSON."""
    def setUp(self):
        self.real = roadmap.bq.sh

    def tearDown(self):
        roadmap.bq.sh = self.real

    def fake(self, routes):
        def sh(*cmd, check=True):
            if cmd[0] == "git":
                return "git@github.com:o/r.git"
            url = cmd[2]
            for key, val in routes.items():
                if key in url:
                    if isinstance(val, Exception):
                        raise val
                    return val
            raise RuntimeError("no route " + url)
        roadmap.bq.sh = sh

    def test_fetch_prs_returns_none_when_github_fails(self):
        self.fake({"pulls?": RuntimeError("boom")})
        self.assertEqual(roadmap.fetch_prs(), (None, None, False))

    def test_fetch_prs_reads_a_short_page_and_flags_a_full_last_page(self):
        one = '[{"number":1,"head":"x","state":"open"}]'
        self.fake({"page=1": one})
        prs, repo, full = roadmap.fetch_prs()
        self.assertEqual((len(prs), repo, full), (1, "o/r", False))
        self.fake({"pulls?": "[" + ",".join(['{"number":1}'] * 100) + "]"})
        prs, _, full = roadmap.fetch_prs()
        self.assertEqual((len(prs), full), (500, True))

    def test_fetch_qe_takes_the_latest_verdict_on_open_prs_only_and_reports_failures(self):
        prs = [dict(number=1, state="open"), dict(number=2, state="closed"), dict(number=3, state="open")]
        self.fake({"pulls/1/reviews": '[{"body":"QE verdict: Changes needed","submitted_at":"2026-12-12T09:00:00Z"},{"body":"**QE verdict: Approved**","submitted_at":"2026-12-14T09:00:00Z"},{"body":"thanks","submitted_at":"2026-12-15T09:00:00Z"}]',
                   "pulls/3/reviews": RuntimeError("boom")})
        qe, failed = roadmap.fetch_qe(prs, "o/r")
        self.assertEqual(qe, {1: ("Approved", "2026-12-14")})
        self.assertEqual(failed, [3])


class Releases(unittest.TestCase):
    def test_release_record_front_matter_is_read(self):
        r = roadmap.parse_release("2026-12-14-thing.md", "---\ndate: 2026-12-14\nstatus: approved   # note\nprs: [12, 13]\n---\n# R\n")
        self.assertEqual((r["date"], r["status"], r["prs"]), ("2026-12-14", "approved", {12, 13}))

    def test_empty_prs_and_missing_date_fall_back_to_the_file_name(self):
        r = roadmap.parse_release("2026-12-14-thing.md", "---\nstatus: draft\nprs: []\n---\n")
        self.assertEqual((r["date"], r["prs"]), ("2026-12-14", set()))


if __name__ == "__main__":
    unittest.main()
