#!/usr/bin/env python3
"""Build the stage roadmap (one self-contained HTML file): every idea and plan, in the stage it has reached.

  python3 roadmap.py --out roadmap.html                  read origin/ideas, origin/main and GitHub
  python3 roadmap.py --out roadmap.html --ideas-dir DIR  read DIR/ideas, DIR/docs/plans, DIR/docs/marketing/releases
  python3 roadmap.py --json                              print the classified data instead of writing HTML

Nothing is stored: a stage is worked out from the sources each time, so it moves when they move.

  Captured / Sized   intent.md on the ideas branch, size set or not
  Plan in review     an open pull request from docs/plans/<slug>
  Ready to build     docs/plans/<slug>/spec.md is on main and nothing cites it yet
  Building           an open pull request whose description cites docs/plans/<slug>
  QE                 that pull request has a review starting "QE verdict:"
  Merged             every pull request citing the plan is merged (so it is live: Vercel deploys main)
  Announced          an approved release record under docs/marketing/releases lists those pull requests

Python 3 standard library only. The originator, pull request authors and anything that looks like an email address
are never written, because the page is published. Reuses the idea parsing and ranking from build-queue.
"""
import argparse, datetime, html, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "build-queue", "scripts"))
import build as bq  # noqa: E402

STAGES = [
    ("captured", "Captured", "On the ideas branch, not yet sized"),
    ("sized", "Sized", "Has a size, waiting for a plan"),
    ("plan-review", "Plan in review", "A docs/plans pull request is open"),
    ("ready", "Ready to build", "Plan merged, no build started"),
    ("building", "Building", "A pull request citing the plan is open"),
    ("qe", "QE", "A QE verdict has been posted on the open pull request"),
    ("merged", "Merged", "Merged to main, so live"),
    ("announced", "Announced", "Release notes approved"),
]
ORDER = [s[0] for s in STAGES]
PLAN_REF = re.compile(r"docs/plans/([a-z][a-z0-9-]*)")
VERDICT = re.compile(r"QE verdict:\s*(Approved|Changes needed)", re.I)
GH_URL = re.compile(r"^https://github\.com/[\w.-]+/[\w.-]+/(pull|issues)/\d+$")
RECENT_DAYS = 7
NEXT_SIZE = 5  # plans in review plus the top ranked ideas, up to this many
# Ratings, sizes and open questions are the Build Queue's job. The roadmap keeps only gaps about where an item sits.
STAGE_GAP = re.compile(r"plan|promoted|status|rejected with no reason|blocked_by|parent '")


def day(ts):
    return (ts or "")[:10]


# ---------- reading the sources ----------

def repo_name():
    try:
        url = bq.sh("git", "remote", "get-url", "origin").strip()
        m = re.search(r"github\.com[:/]+([\w.-]+/[\w.-]+?)(?:\.git)?/?$", url) or re.search(r"([\w.-]+/[\w.-]+?)(?:\.git)?$", url)
        if m:
            return m.group(1)
    except Exception:
        pass
    return bq.sh("gh", "repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner").strip()


def fetch_prs():
    """All recent pull requests (open and closed), newest first. None when GitHub cannot be read."""
    try:
        repo = repo_name()
        out, full = [], False
        for page in range(1, 6):
            raw = bq.sh("gh", "api", "repos/%s/pulls?state=all&per_page=100&page=%d" % (repo, page), "--jq",
                        '[.[]|{number,title,url:.html_url,state,draft,merged_at,created_at,head:.head.ref,body:((.body//"")[0:4000])}]')
            chunk = json.loads(raw or "[]")
            out += chunk
            full = len(chunk) == 100
            if not full:
                break
        return out, repo, full  # full: the last page was full, so older pull requests may be missing
    except Exception:
        return None, None, False


def fetch_qe(prs, repo):
    """({pr number: (verdict, date)}, [numbers that could not be read]) for open pull requests with a review
    containing 'QE verdict:'. The latest review wins."""
    qe, failed = {}, []
    for p in prs:
        if p["state"] != "open":
            continue
        try:
            raw = bq.sh("gh", "api", "repos/%s/pulls/%d/reviews?per_page=100" % (repo, p["number"]), "--jq",
                        '[.[]|{body:(.body//""),submitted_at}]')
            for r in json.loads(raw or "[]"):
                m = VERDICT.search(r["body"] or "")
                if m and (p["number"] not in qe or day(r["submitted_at"]) >= qe[p["number"]][1]):
                    qe[p["number"]] = ("Approved" if m.group(1).lower() == "approved" else "Changes needed", day(r["submitted_at"]))
        except Exception:
            failed.append(p["number"])
    return qe, failed


def parse_release(name, text):
    fm, _ = bq.parse(text)
    prs = {int(n) for n in re.findall(r"\d+", fm.get("prs", ""))}
    m = re.match(r"^(\d{4}-\d{2}-\d{2})", os.path.basename(name))
    return dict(name=os.path.basename(name), date=fm.get("date") or (m.group(1) if m else ""),
                status=(fm.get("status") or "draft").lower(), prs=prs)


def load_releases_git(ref):
    out = []
    names = bq.sh("git", "ls-tree", "-r", "--name-only", ref, "docs/marketing/releases/", check=False).split()
    for n in names:
        if n.endswith(".md") and os.path.basename(n) != "README.md":
            out.append(parse_release(n, bq.sh("git", "show", ref + ":" + n)))
    return out


def load_releases_dir(d):
    out = []
    root = os.path.join(d, "docs", "marketing", "releases")
    if os.path.isdir(root):
        for n in sorted(os.listdir(root)):
            if n.endswith(".md") and n != "README.md":
                out.append(parse_release(n, open(os.path.join(root, n), encoding="utf-8").read()))
    return out


def plan_title_git(ref, slug):
    fm, _ = bq.parse(bq.sh("git", "show", "%s:docs/plans/%s/intent.md" % (ref, slug), check=False))
    return bq.clean(fm.get("title", ""))


def plan_title_dir(d, slug):
    p = os.path.join(d, "docs", "plans", slug, "intent.md")
    return bq.clean(bq.parse(open(p, encoding="utf-8").read())[0].get("title", "")) if os.path.isfile(p) else ""


# ---------- working out the stage ----------

def classify(items, plans, prs, qe, releases, today, plan_titles=None):
    """items: from build-queue's build(); plans: slugs with a spec on main; prs: list or None (GitHub unreadable);
    qe: {number: (verdict, date)}; releases: [{name,date,status,prs}]; today: a date. Returns the items, each with a stage."""
    plan_titles = plan_titles or {}
    for slug in sorted(plans):
        if slug not in items:  # a plan with no idea behind it (older work, or the idea was removed)
            items[slug] = dict(slug=slug, folder=slug, title=plan_titles.get(slug) or slug.replace("-", " ").capitalize(),
                               status="promoted", size="", value=None, gaps=[], blockers=[], plan_only=True)
    known = set(items)

    plan_open, plan_merged, feat = {}, {}, {}
    for p in prs or []:
        head = p.get("head") or ""
        if head.startswith("docs/plans/"):
            slug = head[len("docs/plans/"):]
            if p["state"] == "open":
                plan_open[slug] = p
            elif p.get("merged_at"):
                plan_merged[slug] = max(plan_merged.get(slug, ""), day(p["merged_at"]))
            continue
        if head.startswith("docs/"):
            continue  # release records, sizing anchors and other docs-only branches are not build slices
        if p["state"] != "open" and not p.get("merged_at"):
            continue  # closed without merging
        # the first plan the description cites is the plan this pull request builds; one that is merely mentioned later does not count
        for text in (p.get("body") or "", p.get("title") or ""):
            slug = next((s for s in PLAN_REF.findall(text) if s in known), None)
            if slug:
                feat.setdefault(slug, []).append(p)
                break

    for slug, it in items.items():
        it["gaps"] = [bq.clean(g) for g in it["gaps"] if STAGE_GAP.search(g)]
        it["override"] = bq.clean(it.get("override", ""))
        it.setdefault("links", [])
        it["note"], it["since"], it["verdict"] = "", "", ""
        st = (it.get("status") or "proposed")
        mine = feat.get(slug, [])
        opens = [p for p in mine if p["state"] == "open"]
        merged = [p for p in mine if p.get("merged_at")]
        link = lambda p: (("#%d" % p["number"]), p["url"])  # noqa: E731

        if st == "rejected":
            it["stage"], it["since"] = "rejected", it.get("created", "")
        elif prs is None and (st == "promoted" or slug in plans):
            it["stage"], it["since"], it["note"] = "unknown", "", "GitHub could not be read, so the stage after sizing is unknown."
        elif opens:
            verdicts = [qe[p["number"]] for p in opens if p["number"] in qe]
            it["links"] = [link(p) for p in opens]
            bad = [x for x in verdicts if x[0] != "Approved"]
            if bad or (verdicts and len(verdicts) == len(opens)):
                # the worst verdict shows; Approved only when every open slice is approved
                v, d = max(bad or verdicts, key=lambda x: x[1])
                it["stage"], it["verdict"], it["since"] = "qe", v, d
                it["note"] = "Waiting for you to merge." if v == "Approved" else ""
            else:
                it["stage"], it["since"] = "building", max(day(p["created_at"]) for p in opens)
                if all(p.get("draft") for p in opens):
                    it["note"] = "Draft pull request."
                elif verdicts:
                    it["note"] = "Some slices have a QE verdict, not all."
            if merged:
                it["note"] = (it["note"] + " " if it["note"] else "") + "%d other slice%s already merged." % (len(merged), "" if len(merged) == 1 else "s")
            if slug not in plans:
                it["gaps"].append("a pull request cites the plan but docs/plans/%s is not on main" % slug)
        elif merged:
            it["links"] = [link(p) for p in merged]
            nums = {p["number"] for p in merged}
            full = [r for r in releases if nums <= r["prs"]]
            approved = [r for r in full if r["status"] == "approved"]
            if approved:
                it["stage"], it["since"] = "announced", max(r["date"] for r in approved)
            else:
                it["stage"], it["since"] = "merged", max(day(p["merged_at"]) for p in merged)
                if full:
                    it["note"] = "Release notes drafted, not yet approved."
        elif slug in plans:
            it["stage"], it["since"] = "ready", plan_merged.get(slug, "")
        elif slug in plan_open:
            p = plan_open[slug]
            it["stage"], it["since"], it["links"] = "plan-review", day(p["created_at"]), [link(p)]
        else:
            it["stage"] = "sized" if str(it.get("size", "")).isdigit() else "captured"
            it["since"] = it.get("created", "")  # a promoted idea with no plan is flagged by build-queue

    cutoff = (today - datetime.timedelta(days=RECENT_DAYS)).isoformat()
    for it in items.values():
        it["recent"] = bool(it["since"]) and it["since"] >= cutoff and it["stage"] != "rejected"
    return items


def lanes(items, ranked, next_size=NEXT_SIZE):
    """Now / Next / Later, worked out from the stage and the Build Queue ranking. Returns {lane: [slugs]} and sets it["lane"].
    Now: ready to build, building, QE. Shipped: merged or announced in the last 7 days (shown under Now).
    Next: plans in review, then the top ranked open ideas, up to next_size. Later: the rest of the open ideas.
    Items with an unknown stage and rejected ones are in no lane."""
    for it in items.values():
        it["lane"] = ""
    by = lambda stage: [i for i in items.values() if i["stage"] == stage]  # noqa: E731
    newest = lambda lst: sorted(lst, key=lambda i: (i["since"], i["title"].lower()), reverse=True)  # noqa: E731
    out = {"now": [], "shipped": [], "next": [], "later": []}
    for stage in ("qe", "building", "ready"):
        out["now"] += [i["slug"] for i in newest(by(stage))]
    out["shipped"] = [i["slug"] for i in newest(by("merged") + by("announced")) if i["recent"]]
    out["next"] = [i["slug"] for i in newest(by("plan-review"))]
    for slug in ranked:
        if items[slug]["stage"] not in ("captured", "sized"):
            continue  # an open idea already on its way (for example a plan in review) is placed by its stage
        (out["next"] if len(out["next"]) < next_size else out["later"]).append(slug)
    for lane, slugs in out.items():
        for slug in slugs:
            items[slug]["lane"] = lane
    return out


# ---------- page ----------

CSS = bq.CSS + """
.lanes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;align-items:start}
@media(max-width:800px){.lanes{grid-template-columns:1fr}}
.lane h3{font-size:16px;margin:0}.lane .hint{color:var(--mut);font-size:13px;margin:0 0 6px}
.lane h4{font-size:13px;color:var(--mut);margin:12px 0 2px;font-weight:600}.lane .card.small{padding:7px 12px}

main{max-width:1500px}.board{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(170px,1fr);gap:10px;overflow-x:auto;padding-bottom:8px}
.col{min-width:0}.col h3{font-size:14px;margin:0 0 2px;display:flex;justify-content:space-between;gap:8px}
.col .hint{color:var(--mut);font-size:12px;margin:0 0 6px;min-height:2.6em}
.col .card{margin:6px 0;padding:10px 12px}.cnt{color:var(--mut);font-weight:400}
.track{display:flex;gap:2px;margin:6px 0 2px}.track i{flex:1;height:4px;border-radius:2px;background:var(--line)}.track i.on{background:var(--acc)}
.flag{color:var(--bad);font-weight:700;font-size:13px}.ok{color:var(--acc);font-weight:700;font-size:13px}
a{color:var(--acc)}.when{color:var(--mut);font-size:12px}
"""


def render(items, sha, today, github_ok, warnings=(), lane_map=None):
    e = html.escape
    by = {k: [] for k in ORDER}
    rejected, unknown = [], []
    for it in items.values():
        if it["stage"] == "rejected":
            rejected.append(it)
        elif it["stage"] == "unknown":
            unknown.append(it)
        else:
            by[it["stage"]].append(it)

    def order(it):
        v = it.get("value")
        return (-(v if v is not None else -1), it["title"].lower()) if it["stage"] in ("captured", "sized") else (-int(re.sub(r"\D", "", it["since"]) or 0), it["title"].lower())

    gaps = sum(len(i["gaps"]) for i in items.values())
    live = sum(len(v) for v in by.values()) + len(unknown)
    recent = sorted([i for i in items.values() if i["recent"]], key=lambda i: (i["since"], i["title"]), reverse=True)
    stage_name = {k: n for k, n, _ in STAGES}
    stage_name["unknown"] = "Unknown"

    lane_map = lane_map or {"now": [], "shipped": [], "next": [], "later": []}
    stage_label = lambda i: stage_name.get(i["stage"], "")  # noqa: E731

    def lane_card(slug, small=False):
        i = items[slug]
        bits = ["<span class=pill>%s</span>" % e(stage_label(i))]
        if i.get("size"):
            bits.append("<span class=pill>%s pt</span>" % e(str(i["size"])))
        elif i["stage"] in ("captured", "sized"):
            bits.append("<span class=pill>Not sized</span>")
        if i.get("override"):
            bits.append("<span class=ovr>Override: %s</span>" % e(i["override"]))
        links = " ".join("<a href='%s' target=_blank rel='noopener noreferrer' aria-label='Pull request %s'>%s</a>" % (e(u), e(t.lstrip("#")), e(t)) for t, u in i["links"] if GH_URL.match(u))
        extra = ""
        if not small:
            if i.get("problem"):
                extra += "<div class=meta>%s</div>" % e(i["problem"])
            blockers = [items[b]["title"] for b in i.get("blockers", []) if b in items]
            if blockers:
                extra += "<div class=meta>Blocked by: %s</div>" % e(", ".join(blockers))
            if i["verdict"]:
                extra += "<div class=%s>QE verdict: %s</div>" % ("ok" if i["verdict"] == "Approved" else "flag", e(i["verdict"]))
            if i["note"]:
                extra += "<div class=meta>%s</div>" % e(i["note"])
            if i["since"] and i["stage"] not in ("captured", "sized"):
                extra += "<div class=when>Since %s</div>" % e(i["since"])
        extra += "".join("<div class=gap>Gap: %s</div>" % e(g) for g in i["gaps"])
        return "<div class='card%s'><div class=title>%s</div><div class=meta>%s %s</div>%s</div>" % (" small" if small else "", e(i["title"]), " ".join(bits), links, extra)

    def lane(key, name, hint, shipped=False):
        h = ["<section class=lane aria-labelledby=l-%s><h3 id=l-%s>%s <span class=cnt>%d</span></h3><p class=hint>%s</p>" % (key, key, e(name), len(lane_map[key]), e(hint))]
        for slug in lane_map[key]:
            h.append(lane_card(slug, small=key == "later"))
        if not lane_map[key] and not (shipped and lane_map["shipped"]):
            h.append("<p class=empty>Nothing here.</p>")
        if shipped and lane_map["shipped"]:
            h.append("<h4>Just shipped (last %d days)</h4>" % RECENT_DAYS)
            h += [lane_card(slug, small=True) for slug in lane_map["shipped"]]
        h.append("</section>")
        return "".join(h)

    out = ["<!DOCTYPE html><html lang=en-GB><head><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'>",
           "<title>Year 4 Maths: Roadmap</title><meta name='claude:search' content='A now, next and later roadmap for a maths practice site. Now holds work being built, in QE or ready to build, plus what just shipped. Next is the shortlist: plans in review and the top ranked ideas. Later is the rest of the queue. Below it is a stage board showing every idea and plan from captured to announced, with pull request links. A roadmap, pipeline or kanban view.'><style>%s</style></head><body><main>" % CSS,
           "<h1>Roadmap</h1><p class=sub>Year 4 Maths. Built %s from the ideas branch (%s), main and GitHub pull requests. Lanes and stages are worked out from those each time. Regenerate with the stage-roadmap skill.</p>" % (today.isoformat(), e(sha))]
    if not github_ok:
        out.append("<p class=gap>GitHub could not be read. Only Captured and Sized are reliable; everything else is listed as Unknown.</p>")
    for w in warnings:
        out.append("<p class=gap>%s</p>" % e(w))
    out.append("<div class=stats><div class=stat><b>%d</b>ideas and plans</div><div class=stat><b>%d</b>moved in %d days</div><div class=stat><b>%d</b>rejected</div><div class=stat><b>%d</b>gaps</div></div>" % (live, len(recent), RECENT_DAYS, len(rejected), gaps))

    out.append("<h2>Now, next, later</h2><div class=lanes>")
    out.append(lane("now", "Now", "Being built, in QE or ready to build", shipped=True))
    out.append(lane("next", "Next", "Plans in review, then the top %d by value" % NEXT_SIZE))
    out.append(lane("later", "Later", "The rest of the queue, by value"))
    out.append("</div>")

    out.append("<h2>Stage board</h2><div class=board tabindex=0 role=region aria-label='Stage board, scrolls sideways'>")
    for n, (k, name, hint) in enumerate(STAGES):
        out.append("<section class=col aria-labelledby=c-%s><h3 id=c-%s>%s <span class=cnt>%d</span></h3><p class=hint>%s</p>" % (k, k, e(name), len(by[k]), e(hint)))
        for i in sorted(by[k], key=order):
            bits = []
            if i.get("size"):
                bits.append("<span class=pill>%s pt</span>" % e(str(i["size"])))
            if i.get("override"):
                bits.append("<span class=ovr>Override: %s</span>" % e(i["override"]))
            links = " ".join("<a href='%s' target=_blank rel='noopener noreferrer' aria-label='Pull request %s'>%s</a>" % (e(u), e(t.lstrip("#")), e(t)) for t, u in i["links"] if GH_URL.match(u))
            verdict = ""
            if i["verdict"]:
                verdict = "<div class=%s>QE verdict: %s</div>" % ("ok" if i["verdict"] == "Approved" else "flag", e(i["verdict"]))
            out.append("<div class=card><div class=title>%s</div><div class=meta><code>%s</code> %s %s</div>%s%s%s%s<div class=track role=img aria-label='Stage %d of %d: %s'>%s</div></div>" % (
                e(i["title"]), e(bq.clean(i["slug"])), " ".join(bits), links,
                verdict,
                ("<div class=meta>%s</div>" % e(i["note"])) if i["note"] else "",
                ("<div class=when>Since %s</div>" % e(i["since"])) if i["since"] else "",
                "".join("<div class=gap>Gap: %s</div>" % e(g) for g in i["gaps"]),
                n + 1, len(STAGES), e(name), "".join("<i class=%s></i>" % ("on" if j <= n else "off") for j in range(len(STAGES)))))
        if not by[k]:
            out.append("<p class=empty>None.</p>")
        out.append("</section>")
    out.append("</div>")

    out.append("<h2>Moved in the last %d days</h2>" % RECENT_DAYS)
    if not recent:
        out.append("<p class=empty>Nothing has moved.</p>")
    for i in recent[:10]:
        out.append("<div class=card><span class=title>%s</span> <span class=pill>%s</span> <span class=when>%s</span></div>" % (e(i["title"]), e(stage_name[i["stage"]]), e(i["since"])))

    if len(recent) > 10:
        out.append("<p class=sub>and %d more.</p>" % (len(recent) - 10))

    if unknown:
        out.append("<h2>Stage unknown</h2>")
        for i in sorted(unknown, key=lambda i: i["title"].lower()):
            out.append("<div class=card><div class=title>%s</div><div class=meta><code>%s</code></div><div class=meta>%s</div></div>" % (e(i["title"]), e(bq.clean(i["slug"])), e(i["note"])))

    out.append("<h2>Rejected</h2>")
    if not rejected:
        out.append("<p class=empty>None.</p>")
    for i in sorted(rejected, key=lambda i: i["title"].lower()):
        out.append("<div class=card><div class=title>%s</div><div class=meta>%s</div></div>" % (e(i["title"]), e(i.get("rejection") or "No reason recorded")))
    out.append("<p class=sub>Where a pull request cites more than one plan, the first one named is the plan it builds. Branches starting docs/ never count as builds.</p>")
    out.append("</main></body></html>")
    return "".join(out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--ideas-dir")
    ap.add_argument("--ideas-ref", default="origin/ideas")
    ap.add_argument("--default-ref", default="origin/main")
    ap.add_argument("--no-prs", action="store_true", help="do not ask GitHub for pull requests")
    ap.add_argument("--today", help="YYYY-MM-DD, for tests")
    a = ap.parse_args()
    if not a.out and not a.json:
        ap.error("give --out FILE or --json")
    today = datetime.date.fromisoformat(a.today) if a.today else datetime.date.today()
    try:
        if a.ideas_dir:
            ideas, plans, sha = bq.load_dir(a.ideas_dir)
            releases = load_releases_dir(a.ideas_dir)
            titles = {s: plan_title_dir(a.ideas_dir, s) for s in plans}
        else:
            ideas, plans, sha = bq.load_git(a.ideas_ref, a.default_ref)
            releases = load_releases_git(a.default_ref)
            titles = {s: plan_title_git(a.default_ref, s) for s in plans}
    except RuntimeError as err:
        sys.exit("Could not read the ideas branch: %s\nHas the ideas branch been created and pushed?" % err)
    prs, repo, qe, warnings = None, None, {}, []
    if not a.no_prs:
        prs, repo, truncated = fetch_prs()
        if prs is not None:
            qe, failed = fetch_qe(prs, repo)
            if failed:
                warnings.append("QE verdicts could not be read for %s, so those may show as Building." % ", ".join("#%d" % n for n in failed))
            if truncated:
                warnings.append("Only the 500 newest pull requests were read, so older plans may show an earlier stage than they have reached.")
    plan_open = {p["head"][len("docs/plans/"):] for p in prs or [] if p["head"].startswith("docs/plans/") and p["state"] == "open"}
    items, ranked = bq.build(ideas, plans, plan_open if prs is not None else None)
    items = classify(items, plans, prs, qe, releases, today, titles)
    lane_map = lanes(items, ranked)
    if a.json:
        print(json.dumps(items, indent=2, default=str))
    if a.out:
        open(a.out, "w", encoding="utf-8").write(render(items, sha, today, prs is not None, warnings, lane_map))
        counts = {k: sum(1 for i in items.values() if i["stage"] == k) for k in ORDER + ["rejected"]}
        print("wrote %s: %s; %d moved in %d days; %d gaps" % (
            a.out, ", ".join("%d %s" % (counts[k], k) for k in ORDER + ["rejected"] if counts[k]) or "nothing",
            sum(1 for i in items.values() if i["recent"]), RECENT_DAYS, sum(len(i["gaps"]) for i in items.values())))
        print("lanes: %s" % ", ".join("%d %s" % (len(v), k) for k, v in lane_map.items()))
        for w in warnings:
            print(w)
        if prs is None:
            print("GitHub was not read: stages after sizing are listed as Unknown.")


if __name__ == "__main__":
    main()
