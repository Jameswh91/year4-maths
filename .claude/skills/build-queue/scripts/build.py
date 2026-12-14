#!/usr/bin/env python3
"""Build the Build Queue dashboard (one self-contained HTML file) from the ideas branch.

  python3 build.py --out queue.html                    read origin/ideas and origin/main
  python3 build.py --out queue.html --ideas-dir DIR    read DIR/ideas/*/intent.md (a checkout) instead of git
  python3 build.py --json                              print the ranked data instead of writing HTML

Python 3 standard library only. The originator and anything that looks like an email address are never written,
because the page is published.
"""
import argparse, datetime, html, json, re, subprocess, sys

REACH = {"occasionally": 1, "weekly": 2, "daily": 4, "constantly": 8}
IMPACT = {"minimal": 0.25, "low": 0.5, "medium": 1, "high": 2, "massive": 3}
CONF = {"100", "80", "50", "20"}
SLUG = re.compile(r"^[a-z][a-z0-9-]*$")
EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")


def sh(*cmd, check=True):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if check and r.returncode:
        raise RuntimeError(" ".join(cmd) + ": " + r.stderr.strip())
    return r.stdout


def parse(text):
    """Split an intent.md into (frontmatter dict, sections dict). Frontmatter is flat key: value."""
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n?(.*)$", text, re.S)
    if not m:
        return {}, {}
    fm = {}
    for line in m.group(1).splitlines():
        if not line.strip() or line.lstrip().startswith("#") or ":" not in line:
            continue
        k, v = line.split(":", 1)
        k = k.strip()
        if k not in ("title", "slug"):
            v = re.sub(r"\s+#\s.*$", "", v)
        v = v.strip().strip('"').strip("'")
        fm[k] = v
    sections, cur, buf = {}, None, []
    for line in m.group(2).splitlines():
        h = re.match(r"^##\s+(.*?)\s*$", line)
        if h:
            if cur:
                sections[cur] = "\n".join(buf).strip()
            cur, buf = h.group(1).lower(), []
        elif cur:
            buf.append(line)
    if cur:
        sections[cur] = "\n".join(buf).strip()
    return fm, sections


def clean(s):
    return EMAIL.sub("", s or "").strip()


def first_para(s, n=240):
    s = re.sub(r"\(.*?\)\s*$", "", (s or "").strip().split("\n\n")[0]).strip()
    s = clean(re.sub(r"\s+", " ", s))
    return s if len(s) <= n else s[: n - 1].rstrip() + "…"


def load_git(ideas_ref, default_ref):
    sh("git", "fetch", "origin", "ideas", "main", check=False)
    names = sh("git", "ls-tree", "-r", "--name-only", ideas_ref).split()
    ideas = {}
    for n in names:
        m = re.match(r"^ideas/([^/]+)/intent\.md$", n)
        if m:
            ideas[m.group(1)] = sh("git", "show", ideas_ref + ":" + n)
    plans = set()
    for n in sh("git", "ls-tree", "-r", "--name-only", default_ref, "docs/plans/", check=False).split():
        m = re.match(r"^docs/plans/([^/]+)/spec\.md$", n)
        if m:
            plans.add(m.group(1))
    sha = sh("git", "rev-parse", "--short", ideas_ref).strip()
    return ideas, plans, sha


def load_dir(d):
    import os
    ideas = {}
    root = os.path.join(d, "ideas")
    if os.path.isdir(root):
        for slug in sorted(os.listdir(root)):
            p = os.path.join(root, slug, "intent.md")
            if os.path.isfile(p):
                ideas[slug] = open(p, encoding="utf-8").read()
    plans = set()
    proot = os.path.join(d, "docs", "plans")
    if os.path.isdir(proot):
        for slug in os.listdir(proot):
            if os.path.isfile(os.path.join(proot, slug, "spec.md")):
                plans.add(slug)
    return ideas, plans, "local"


def open_plan_prs():
    """Slugs that have an open docs/plans/<slug> pull request. None when gh cannot tell us."""
    try:
        repo = sh("gh", "repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner").strip()
        out = sh("gh", "api", "repos/%s/pulls?state=open&per_page=100" % repo, "--jq", ".[].head.ref")
        return {r[len("docs/plans/"):] for r in out.split() if r.startswith("docs/plans/")}
    except Exception:
        return None


def build(ideas_raw, plans, prs):
    items = {}
    for folder, text in ideas_raw.items():
        fm, sec = parse(text)
        slug = fm.get("slug") or folder
        reach = fm.get("reach", "").lower()
        impact = fm.get("impact", "").lower()
        conf = fm.get("po_confidence") or fm.get("confidence") or ""
        value = None
        if reach in REACH and impact in IMPACT and conf.isdigit():
            value = REACH[reach] * IMPACT[impact] * int(conf) / 100.0
        oq = sec.get("open questions", "")
        items[slug] = dict(
            slug=slug, folder=folder, title=clean(fm.get("title") or slug),
            status=(fm.get("status") or "proposed").lower(), signal=clean(fm.get("signal_type", "")),
            reach=fm.get("reach", ""), impact=fm.get("impact", ""), confidence=fm.get("confidence", ""),
            po_confidence=fm.get("po_confidence", ""), size=fm.get("size", ""), override=fm.get("override", ""),
            job=fm.get("job", ""), parent=fm.get("parent", ""), rejection=clean(fm.get("rejection_reason", "")),
            blocked_raw=[b.strip() for b in fm.get("blocked_by", "").split(";") if b.strip()],
            value=value, problem=first_para(sec.get("problem or opportunity", "")),
            open_questions=oq, created=fm.get("created", ""),
        )

    known = set(items) | set(plans)
    for it in items.values():
        it["blockers"], it["blocker_text"], it["gaps"] = [], [], []
        for b in it["blocked_raw"]:
            if b in items:
                it["blockers"].append(b)
            elif SLUG.match(b) and b not in known:
                it["gaps"].append("blocked_by '%s' matches no idea or plan" % b)
            elif b in known:
                pass  # blocked by something already planned: not a queue constraint
            else:
                it["blocker_text"].append(clean(b))
        if it["parent"] and it["parent"] not in known:
            it["gaps"].append("parent '%s' matches no idea or plan" % it["parent"])

    open_ids = [s for s, i in items.items() if i["status"] == "proposed"]
    openset = set(open_ids)
    blocks = {s: [] for s in open_ids}  # blocker -> ideas it blocks (open only)
    for s in open_ids:
        for b in items[s]["blockers"]:
            if b in openset:
                blocks[b].append(s)

    memo, state = {}, {}
    loops = set()

    def eff(s):
        if s in memo:
            return memo[s]
        if state.get(s) == 1:
            loops.add(s)
            return (items[s]["value"] or 0.0, bool(items[s]["override"]))
        state[s] = 1
        v = items[s]["value"] or 0.0
        ov = bool(items[s]["override"])
        for t in blocks[s]:
            ev, eo = eff(t)
            v, ov = max(v, ev), ov or eo
        state[s] = 2
        memo[s] = (v, ov)
        return memo[s]

    depth = {}

    def dep(s, seen=()):
        if s in depth:
            return depth[s]
        if s in seen:
            loops.update(seen[seen.index(s):])
            return 0
        bs = [b for b in items[s]["blockers"] if b in openset]
        depth[s] = 0 if not bs else 1 + max(dep(b, seen + (s,)) for b in bs)
        return depth[s]

    for s in open_ids:
        eff(s), dep(s)
    for s in loops:
        items[s]["gaps"].append("blocked_by loop: order may be wrong")

    def key(s):
        v, ov = memo[s]
        return (0 if ov else 1, -v, depth[s], -(items[s]["value"] or 0), s)

    ranked = sorted(open_ids, key=key)

    for s, it in items.items():
        g = it["gaps"]
        if it["status"] == "proposed":
            for f in ("reach", "impact", "confidence"):
                if not it[f]:
                    g.append("missing " + f)
            if it["reach"] and it["reach"].lower() not in REACH:
                g.append("reach '%s' is not a known band" % it["reach"])
            if it["impact"] and it["impact"].lower() not in IMPACT:
                g.append("impact '%s' is not a known band" % it["impact"])
            if it["confidence"] and it["confidence"] not in CONF:
                g.append("confidence '%s' is not 100, 80, 50 or 20" % it["confidence"])
            if not it["size"]:
                g.append("not sized")
            elif not (it["size"].isdigit() and 1 <= int(it["size"]) <= 5):
                g.append("size '%s' is not 1 to 5" % it["size"])
            elif it["size"] == "5":
                g.append("size 5: needs breaking down")
            oq = it["open_questions"].strip().lower().strip("-* .")
            if oq and oq not in ("none", "n/a"):
                g.append("has open questions")
        if it["status"] == "rejected" and not it["rejection"]:
            g.append("rejected with no reason")
        if it["status"] == "promoted":
            if s in plans:
                it["plan_state"] = "Plan merged"
            elif prs is not None and s in prs:
                it["plan_state"] = "Plan in review"
            elif prs is None:
                it["plan_state"] = "Plan state unknown"
            else:
                it["plan_state"] = "No plan found"
                g.append("promoted but the plan is not on main and has no open PR")
        if it["status"] not in ("proposed", "promoted", "rejected"):
            g.append("status '%s' is not proposed, promoted or rejected" % it["status"])
    return items, ranked


CSS = """
:root{color-scheme:light dark;--bg:#fbfaf7;--fg:#1d1d1b;--mut:#6b6a65;--line:#e4e1d8;--card:#fff;--acc:#2a5db0;--warn:#a15c00;--bad:#b3261e}
@media(prefers-color-scheme:dark){:root{--bg:#161614;--fg:#eeede8;--mut:#a3a199;--line:#33322d;--card:#1f1f1c;--acc:#7fa8ee;--warn:#e0a23c;--bad:#f2867f}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,sans-serif}
main{max-width:1000px;margin:0 auto;padding:24px 16px 48px}h1{font-size:24px;margin:0 0 4px}h2{font-size:17px;margin:32px 0 8px}
.sub{color:var(--mut);margin:0 0 16px}.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin:8px 0}
.row{display:flex;gap:12px;align-items:flex-start}.rank{font-weight:700;color:var(--mut);min-width:1.6em;text-align:right}
.body{flex:1;min-width:0}.title{font-weight:600}.meta{color:var(--mut);font-size:13px;margin-top:2px}
.pill{display:inline-block;font-size:12px;border:1px solid var(--line);border-radius:99px;padding:0 8px;margin-right:4px}
.val{font-weight:700;color:var(--acc)}.gap{color:var(--warn);font-size:13px;margin-top:4px}.ovr{color:var(--bad);font-weight:700}
.stats{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 8px}.stat{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:6px 12px}
.stat b{font-size:20px;display:block}.empty{color:var(--mut)}code{font-size:13px}
"""


def render(items, ranked, sha, prs_known):
    e = html.escape
    now = datetime.date.today().isoformat()
    promoted = sorted([i for i in items.values() if i["status"] == "promoted"], key=lambda i: i["title"])
    rejected = sorted([i for i in items.values() if i["status"] == "rejected"], key=lambda i: i["title"])
    gaps = sum(len(items[s]["gaps"]) for s in items)
    out = ["<!DOCTYPE html><html lang=en-GB><head><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'>",
           "<title>Year 4 Maths: Build Queue</title><meta name='claude:search' content='A ranked backlog of product ideas for a maths practice site. Each idea shows its value score from reach, impact and confidence, its size in story points, what blocks it, and gaps to fix, with sections for planned and rejected ideas. A dashboard, backlog or roadmap view.'><style>%s</style></head><body><main>" % CSS,
           "<h1>Build Queue</h1><p class=sub>Year 4 Maths. Built %s from the ideas branch (%s). Value = reach × impact × confidence. Regenerate with the build-queue skill.</p>" % (now, e(sha)),
           "<div class=stats><div class=stat><b>%d</b>open</div><div class=stat><b>%d</b>planned</div><div class=stat><b>%d</b>rejected</div><div class=stat><b>%d</b>gaps</div></div>" % (len(ranked), len(promoted), len(rejected), gaps)]

    out.append("<h2>Ranked queue</h2>")
    if not ranked:
        out.append("<p class=empty>No open ideas. Raise one with the idea skill.</p>")
    for n, s in enumerate(ranked, 1):
        i = items[s]
        v = "%.2f" % i["value"] if i["value"] is not None else "unscored"
        bits = ["<span class=val>%s</span>" % v]
        for k, label in (("reach", "Reach"), ("impact", "Impact")):
            if i[k]:
                bits.append("<span class=pill>%s %s</span>" % (label, e(i[k])))
        conf = i["po_confidence"] or i["confidence"]
        if conf:
            bits.append("<span class=pill>Confidence %s%%%s</span>" % (e(conf), " (owner)" if i["po_confidence"] else ""))
        if i["size"]:
            bits.append("<span class=pill>%s pt</span>" % e(i["size"]))
        if i["job"]:
            bits.append("<span class=pill>%s</span>" % e(i["job"]))
        if i["signal"]:
            bits.append("<span class=pill>%s</span>" % e(i["signal"]))
        if i["override"]:
            bits.append("<span class=ovr>Override: %s</span>" % e(i["override"]))
        meta = []
        if i["blockers"]:
            meta.append("Blocked by: " + ", ".join(e(items[b]["title"]) for b in i["blockers"]))
        if i["blocker_text"]:
            meta.append("Waiting on: " + "; ".join(e(t) for t in i["blocker_text"]))
        if i["parent"]:
            meta.append("Follow-up of <code>%s</code>" % e(i["parent"]))
        out.append("<div class=card><div class=row><div class=rank>%d</div><div class=body><div class=title>%s</div><div class=meta>%s</div>%s%s%s</div></div></div>" % (
            n, e(i["title"]), " ".join(bits),
            ("<div class=meta>%s</div>" % e(i["problem"])) if i["problem"] else "",
            ("<div class=meta>%s</div>" % " · ".join(meta)) if meta else "",
            "".join("<div class=gap>Gap: %s</div>" % e(g) for g in i["gaps"])))

    out.append("<h2>Planned</h2>")
    if not promoted:
        out.append("<p class=empty>Nothing promoted yet.</p>")
    for i in promoted:
        out.append("<div class=card><div class=title>%s</div><div class=meta><span class=pill>%s</span><code>docs/plans/%s</code></div>%s</div>" % (
            e(i["title"]), e(i.get("plan_state", "")), e(i["slug"]), "".join("<div class=gap>Gap: %s</div>" % e(g) for g in i["gaps"])))

    out.append("<h2>Rejected</h2>")
    if not rejected:
        out.append("<p class=empty>None.</p>")
    for i in rejected:
        out.append("<div class=card><div class=title>%s</div><div class=meta>%s</div>%s</div>" % (
            e(i["title"]), e(i["rejection"] or "No reason recorded"), "".join("<div class=gap>Gap: %s</div>" % e(g) for g in i["gaps"])))
    if not prs_known:
        out.append("<p class=sub>Open pull requests could not be read, so plan state may be out of date.</p>")
    out.append("</main></body></html>")
    return "".join(out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--ideas-dir")
    ap.add_argument("--ideas-ref", default="origin/ideas")
    ap.add_argument("--default-ref", default="origin/main")
    ap.add_argument("--no-prs", action="store_true", help="do not ask GitHub for open plan PRs")
    a = ap.parse_args()
    if not a.out and not a.json:
        ap.error("give --out FILE or --json")
    try:
        ideas, plans, sha = load_dir(a.ideas_dir) if a.ideas_dir else load_git(a.ideas_ref, a.default_ref)
    except RuntimeError as err:
        sys.exit("Could not read the ideas branch: %s\nHas the ideas branch been created and pushed?" % err)
    prs = None if a.no_prs else open_plan_prs()
    items, ranked = build(ideas, plans, prs)
    if a.json:
        print(json.dumps({"ranked": ranked, "items": items}, indent=2, default=str))
    if a.out:
        open(a.out, "w", encoding="utf-8").write(render(items, ranked, sha, prs is not None))
        print("wrote %s: %d open, %d total, %d gaps" % (a.out, len(ranked), len(items), sum(len(i["gaps"]) for i in items.values())))


if __name__ == "__main__":
    main()
