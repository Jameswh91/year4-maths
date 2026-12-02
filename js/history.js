/* Progress history: a compact record per skill per day, so progress can be shown over time.
   Pure logic (no DOM). Days are local calendar days as 'YYYY-MM-DD' (see review.js).

   A learner's history lives on their profile as  hist = { v, start, seed, days, base }:
     start  the day tracking began
     seed   { skill: {n, c, lvl} }  what she had done *before* tracking (approximate, from the old totals)
     days   { day: { skill: {n, c, sn, sc, l0, l, st?} } }
              n,c   first tries and how many were right (the answers that set her level)
              sn,sc similar questions after a mistake ("after help") and how many were right
              l0,l  her level at the start and the end of the day
              st    check-up status set that day
              ls    mini-lessons finished that day (a lesson is not a first try, so it never changes n or c)
              gc,gh,gs  guided practice after a lesson (never a first try, so never n or c): right with no hint,
                    right after using hints, and wrong or needed the answer shown
              on,ow,cw  word problems with the operation step (first tries only): asked, wrong operation chosen, and
                    wrong calculation after the right operation. (Right-operation count is on - ow, so it is not stored.
                    A calculation after a wrong operation is not counted: she had been told the operation by then.)
     base   { skill: {status, lvl, day, approx?} }  the FIRST check-up result per skill, kept for good
              (approx = taken from the check-up on record when tracking began, which may not have been the first)
   Check-up questions are not counted in n/c: they are adaptive and would skew practice accuracy. Only the status is kept. */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const H = (M.history = {});
  const R = () => M.review;

  H.VERSION = 1;
  H.MAX_DAYS = 400;      // days of history kept (a school year and a bit)
  H.EARLY_SKILL = 10;    // first tries needed on a skill before its figures stop being an "early indication"
  H.EARLY_GUIDED = 6;    // guided answers on a skill before its figures stop being an "early indication"
  H.EARLY_ALL = 20;      // the same for the overall figures
  H.WEEKS = 12;          // weeks shown on the chart
  H.STUCK_MIN = 6;       // first tries in the last 21 days before a skill can be called stuck...
  H.STUCK_DAYS = 2;      // ...across at least this many days...
  H.STUCK_ACC = 0.6;     // ...with accuracy under this
  H.WHY_MIN = 3;         // operation-step questions needed before we say whether it is the operation or the calculation
  H.WHY_RATE = 0.4;      // a part "goes wrong" when at least this share of its attempts did
  H.HELP_DAYS = 7;       // a skill is flagged as "needed help" from guided practice for this many days

  const STATUSES = ['strong', 'secure', 'building', 'gap'];
  const RANK = { gap: 0, building: 1, secure: 2, strong: 3 };
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const int = (v, lo, hi, d) => { v = Number(v); if (!Number.isFinite(v)) return d; return Math.min(hi, Math.max(lo, Math.round(v))); };
  const dayOf = (ts, fallback) => { const t = Number(ts); return Number.isFinite(t) && t > 0 ? R().dayKey(new Date(t)) : fallback; };

  /* ---------- create ---------- */
  /* A fresh history. Anything she had already done becomes the "before tracking" starting point. */
  H.create = function (today, skills, diag) {
    const h = { v: H.VERSION, start: today, seed: {}, days: {}, base: {} };
    Object.keys(skills || {}).forEach((id) => {
      const r = skills[id];
      if (r && r.n > 0) h.seed[id] = { n: r.n, c: Math.min(r.n, r.c || 0), lvl: r.lvl || 1 };
    });
    Object.keys(diag || {}).forEach((id) => {
      const d = diag[id];
      if (d && own(RANK, d.status)) h.base[id] = { status: d.status, lvl: d.lvl || 1, day: dayOf(d.ts, today), approx: true };
    });
    return h;
  };

  /* ---------- writing ---------- */
  function prune(h) {
    const keys = Object.keys(h.days);
    if (keys.length <= H.MAX_DAYS) return;
    keys.sort().slice(0, keys.length - H.MAX_DAYS).forEach((k) => { delete h.days[k]; });
  }
  function ent(h, day, id, lvl) {
    if (!h.days[day]) { h.days[day] = {}; prune(h); }
    const d = h.days[day];
    if (!d[id]) d[id] = { n: 0, c: 0, sn: 0, sc: 0, l0: lvl, l: lvl };
    return d[id];
  }
  /* A first-try answer. before/after = her level on this skill before and after the answer. */
  H.answer = function (h, day, id, ok, before, after) {
    const e = ent(h, day, id, before);
    e.n++; if (ok) e.c++;
    e.l = after;
  };
  /* The operation step of a word problem (a first try): did she choose the right operation, and if so was the calculation right? */
  H.operation = function (h, day, id, opOk, calcOk) {
    const e = ent(h, day, id, 1);
    e.on = (e.on || 0) + 1;
    if (!opOk) e.ow = (e.ow || 0) + 1;
    else if (!calcOk) e.cw = (e.cw || 0) + 1;
  };
  /* A finished mini-lesson on a skill. lvl = her level on it now (only used if this creates the day's entry). */
  H.lesson = function (h, day, id, lvl) {
    const e = ent(h, day, id, lvl || 1);
    e.ls = (e.ls || 0) + 1;
  };
  /* A guided question after a lesson: outcome is 'clean' (right, no hint), 'hinted' (right, used hints) or 'shown'
     (wrong, or she asked for the answer). Never a first try, so it never moves n, c or her level. */
  const GKEY = { clean: 'gc', hinted: 'gh', shown: 'gs' };
  H.guided = function (h, day, id, outcome, lvl) {
    if (!own(GKEY, outcome)) return;
    const e = ent(h, day, id, lvl || 1), k = GKEY[outcome];
    e[k] = (e[k] || 0) + 1;
  };
  /* Skills whose guided practice in the last HELP_DAYS days needed the answer more often than it went right with no
     hint. Used to nudge them into Weak spots, since they may have no first-try data yet. */
  H.needsHelp = function (h, today) {
    const from = R().addDays(today, -(H.HELP_DAYS - 1)), t = {};
    Object.keys(h.days).forEach((d) => {
      if (d < from || d > today) return;
      Object.keys(h.days[d]).forEach((id) => {
        const e = h.days[d][id], x = t[id] || (t[id] = { c: 0, s: 0 });
        x.c += e.gc || 0; x.s += e.gs || 0;
      });
    });
    return Object.keys(t).filter((id) => t[id].s > t[id].c).sort();
  };
  /* A similar question after a mistake */
  H.support = function (h, day, id, ok, lvl) {
    const e = ent(h, day, id, lvl);
    e.sn++; if (ok) e.sc++;
  };
  /* A level set by hand in the Parent view */
  H.level = function (h, day, id, lvl) { ent(h, day, id, lvl).l = lvl; };
  /* A finished check-up on a skill. The first one is kept as the baseline. */
  H.checkup = function (h, day, id, status, before, after) {
    const e = ent(h, day, id, before);
    e.st = status; e.l = after;
    if (!h.base[id]) h.base[id] = { status, lvl: after, day };
  };

  /* ---------- reading untrusted data (backups) or our own saves ---------- */
  /* Returns a clean history, or null if there isn't one (the caller then creates it). ids = Set of known skill ids. */
  H.sanitize = function (raw, ids) {
    if (!isObj(raw) || !isObj(raw.days) || !isObj(raw.base) || !isObj(raw.seed) || !R().isDay(raw.start)) return null;
    const h = { v: H.VERSION, start: raw.start, seed: {}, days: {}, base: {} };
    ids.forEach((id) => {
      if (own(raw.seed, id) && isObj(raw.seed[id])) {
        const s = raw.seed[id], n = int(s.n, 0, 100000, 0);
        if (n > 0) h.seed[id] = { n, c: Math.min(n, int(s.c, 0, 100000, 0)), lvl: int(s.lvl, 1, 3, 1) };
      }
      if (own(raw.base, id) && isObj(raw.base[id]) && STATUSES.indexOf(raw.base[id].status) !== -1 && R().isDay(raw.base[id].day)) {
        const b = raw.base[id];
        h.base[id] = { status: b.status, lvl: int(b.lvl, 1, 3, 1), day: b.day };
        if (b.approx === true) h.base[id].approx = true;
      }
    });
    Object.keys(raw.days).filter(R().isDay).sort().slice(-H.MAX_DAYS).forEach((day) => {
      const src = raw.days[day];
      if (!isObj(src)) return;
      const out = {};
      ids.forEach((id) => {
        if (!own(src, id) || !isObj(src[id])) return;
        const e = src[id], n = int(e.n, 0, 10000, 0), sn = int(e.sn, 0, 10000, 0);
        const o = { n, c: Math.min(n, int(e.c, 0, 10000, 0)), sn, sc: Math.min(sn, int(e.sc, 0, 10000, 0)), l0: int(e.l0, 1, 3, 1), l: int(e.l, 1, 3, 1) };
        if (STATUSES.indexOf(e.st) !== -1) o.st = e.st;
        const ls = int(e.ls, 0, 1000, 0);
        if (ls) o.ls = ls;
        ['gc', 'gh', 'gs'].forEach((k) => { const v = int(e[k], 0, 1000, 0); if (v) o[k] = v; });
        const on = Math.min(n, int(e.on, 0, 10000, 0));
        if (on) { const ow = Math.min(on, int(e.ow, 0, 10000, 0)); o.on = on; o.ow = ow; o.cw = Math.min(on - ow, int(e.cw, 0, 10000, 0)); }
        out[id] = o;
      });
      if (Object.keys(out).length) h.days[day] = out;
    });
    return h;
  };

  /* ---------- the story ---------- */
  const weekStart = (key) => {
    const [y, m, d] = key.split('-').map(Number), dow = new Date(y, m - 1, d, 12).getDay();
    return R().addDays(key, -((dow + 6) % 7)); // weeks start on Monday
  };
  const acc = (n, c) => (n ? c / n : null);
  const blankSum = () => ({ n: 0, c: 0, sn: 0, sc: 0, on: 0, ow: 0, cw: 0, gc: 0, gh: 0, gs: 0, days: 0 });
  function add(t, e) { t.gc += e.gc || 0; t.gh += e.gh || 0; t.gs += e.gs || 0; t.n += e.n; t.c += e.c; t.sn += e.sn; t.sc += e.sc; t.on += e.on || 0; t.ow += e.ow || 0; t.cw += e.cw || 0; if (e.n) t.days++; }

  /* Why a word-problem skill is going wrong, from its operation-step totals (on, ow, cw), or null when there is not
     enough to say or no clear pattern.  kind: 'operation' (chooses the wrong operation, sums are fine),
     'calculation' (chooses the right operation, slips in the sum) or 'both'. */
  H.why = function (t) {
    const on = (t && t.on) || 0, ow = (t && t.ow) || 0, cw = (t && t.cw) || 0, cn = on - ow;
    if (on < H.WHY_MIN) return null;
    const opBad = ow / on >= H.WHY_RATE;
    const calcKnown = cn >= H.WHY_MIN, calcBad = calcKnown && cw / cn >= H.WHY_RATE;
    const kind = opBad && calcBad ? 'both' : opBad ? 'operation' : calcBad ? 'calculation' : null;
    return kind && { kind, on, ow, cn, cw };
  };

  /* What happened, ready to show.
       skills: her live skill records   diag: her check-up results   topics: M.topics   today: 'YYYY-MM-DD' */
  H.story = function (h, skills, diag, topics, today) {
    const Rv = R(), days = Object.keys(h.days).sort();
    const w14 = [Rv.addDays(today, -13), today], p14 = [Rv.addDays(today, -27), Rv.addDays(today, -14)], w21 = [Rv.addDays(today, -20), today];
    const inR = (d, r) => d >= r[0] && d <= r[1];
    const per = {}, all = blankSum(), recent = blankSum(), prior = blankSum();
    const thisWeek = weekStart(today);
    const weeks = [];
    for (let i = H.WEEKS - 1; i >= 0; i--) weeks.push({ start: Rv.addDays(thisWeek, -7 * i), n: 0, c: 0, acc: null });
    let activeDays = 0;
    days.forEach((d) => {
      let any = false;
      Object.keys(h.days[d]).forEach((id) => {
        const e = h.days[d][id];
        const p = per[id] || (per[id] = { all: blankSum(), w21: blankSum(), first: null, last: null });
        add(p.all, e); if (inR(d, w21)) add(p.w21, e);
        if (e.ls && !p.lesson) p.lesson = d; // the first day a lesson was finished on this skill
        if (!p.first) p.first = { day: d, l0: e.l0 };
        p.last = { day: d, l: e.l };
        add(all, e); if (inR(d, w14)) add(recent, e); if (inR(d, p14)) add(prior, e);
        if (e.n) any = true;
      });
      if (any) activeDays++;
      const k = Math.floor(Rv.daysBetween(weeks[0].start, d) / 7);
      if (k >= 0 && k < H.WEEKS) Object.keys(h.days[d]).forEach((id) => { weeks[k].n += h.days[d][id].n; weeks[k].c += h.days[d][id].c; });
    });
    weeks.forEach((w) => { w.acc = acc(w.n, w.c); });
    [all, recent, prior].forEach((t) => { t.acc = acc(t.n, t.c); });

    /* per skill: where she started, where she is now */
    const info = {};
    Object.keys(h.base).concat(Object.keys(h.seed), Object.keys(per)).forEach((id) => {
      if (info[id]) return;
      const p = per[id], b = h.base[id], s = h.seed[id];
      const start = b ? b.lvl : p && p.first ? p.first.l0 : s ? s.lvl : null;
      const now = skills && skills[id] ? skills[id].lvl : p && p.last ? p.last.l : null;
      const t = p ? p.all : blankSum(), w = p ? p.w21 : blankSum();
      info[id] = { id, start, now, n: t.n, c: t.c, sn: t.sn, sc: t.sc, daysUsed: t.days, w21: w, early: t.n < H.EARLY_SKILL,
        statusFrom: b ? b.status : null, statusTo: diag && diag[id] ? diag[id].status : null, approxBase: !!(b && b.approx) };
    });

    const moved = [], stuck = [];
    Object.keys(info).forEach((id) => {
      const x = info[id];
      const lvlUp = x.start != null && x.now != null && x.now > x.start && x.n > 0;
      const stUp = x.statusFrom && x.statusTo && RANK[x.statusTo] > RANK[x.statusFrom];
      if (lvlUp || stUp) moved.push(x);
      if (x.w21.n >= H.STUCK_MIN && x.w21.days >= H.STUCK_DAYS && x.w21.c / x.w21.n < H.STUCK_ACC) stuck.push(x);
    });
    moved.sort((a, b) => ((b.now - b.start) || 0) - ((a.now - a.start) || 0) || (a.id < b.id ? -1 : 1));
    stuck.sort((a, b) => a.w21.c / a.w21.n - b.w21.c / b.w21.n || b.w21.n - a.w21.n || (a.id < b.id ? -1 : 1));

    /* by topic: average level, then and now, for skills where the start is known */
    const byTopic = topics.map((t) => {
      const xs = t.skills.map((s) => info[s.id]).filter((x) => x && x.start != null && x.now != null);
      const avg = (k) => (xs.length ? xs.reduce((a, x) => a + x[k], 0) / xs.length : null);
      return { id: t.id, title: t.title, icon: t.icon, known: xs.length, from: avg('start'), to: avg('now'), up: moved.filter((x) => t.skills.some((s) => s.id === x.id)).length };
    });

    /* one thing to do next: the stuck skill with the weakest figures, else a gap from a check-up she has not touched since */
    let next = null;
    if (stuck.length) next = Object.assign({ kind: 'stuck' }, stuck[0]);
    else {
      const order = [];
      topics.forEach((t) => t.skills.forEach((s) => order.push(s.id)));
      const cand = order.filter((id) => diag && diag[id] && (diag[id].status === 'gap' || diag[id].status === 'building') && (!info[id] || info[id].w21.n < 3))
        .sort((a, b) => RANK[diag[a].status] - RANK[diag[b].status]);
      if (cand.length) next = Object.assign({ kind: 'untouched', status: diag[cand[0]].status }, info[cand[0]] || { id: cand[0], n: 0, c: 0, sn: 0, sc: 0, w21: blankSum(), early: true });
    }

    /* word problems: the operation step, over everything recorded, for the parent's overview */
    const ops = Object.keys(per).filter((id) => per[id].all.on > 0).sort()
      .map((id) => ({ id, on: per[id].all.on, ow: per[id].all.ow, cw: per[id].all.cw, why: H.why(per[id].all), recent: H.why(per[id].w21) }));

    /* lessons: for each skill she has had a lesson on, first-try accuracy before the lesson day and since (that day
       included, because practice usually follows the lesson). Not proof the lesson caused a change; just what happened. */
    const lessons = Object.keys(per).filter((id) => per[id].lesson).sort().map((id) => {
      const day = per[id].lesson, before = { n: 0, c: 0 }, after = { n: 0, c: 0 };
      days.forEach((d) => { const e = h.days[d][id]; if (!e) return; const t = d < day ? before : after; t.n += e.n; t.c += e.c; });
      return { id, day, before, after, early: after.n < H.EARLY_SKILL, statusFrom: h.base[id] ? h.base[id].status : null };
    });

    /* guided practice after a lesson: how it went, per skill (right with no hint / with hints / needed the answer) */
    const guided = Object.keys(per).filter((id) => per[id].all.gc + per[id].all.gh + per[id].all.gs > 0).sort()
      .map((id) => ({ id, clean: per[id].all.gc, hinted: per[id].all.gh, shown: per[id].all.gs, early: per[id].all.gc + per[id].all.gh + per[id].all.gs < H.EARLY_GUIDED }));

    const seedSkills = Object.keys(h.seed), seedN = seedSkills.reduce((a, id) => a + h.seed[id].n, 0);
    return { since: h.start, activeDays, all, recent, prior, weeks, info, moved, stuck, byTopic, next, ops, lessons, guided,
      seed: { skills: seedSkills.length, n: seedN }, earlyAll: all.n < H.EARLY_ALL, earlyRecent: recent.n < H.EARLY_ALL || prior.n < H.EARLY_ALL };
  };
})(typeof window !== 'undefined' ? window : globalThis);
