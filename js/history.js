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
              xc,xf,xs,xe  column addition and subtraction only (first tries, wrong answers only): how many wrong answers looked like a
                    forgotten carry, a basic fact slip, the smaller digit taken from the larger, or an exchange that did not reduce
                    the next column (see support.js S.slip). Never more than n - c together; the rest of the wrong answers have no label.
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
  H.SLIP_MIN = 3;        // wrong answers of one slip needed before a column skill's "why" names it...
  H.SLIP_SHARE = 0.5;    // ...and it must be at least this share of all her wrong first tries in the window
  H.HELP_DAYS = 7;       // a skill is flagged as "needed help" from guided practice for this many days
  H.STATE_MIN = 5;       // recent first tries needed before practice (not just a check-up) can say where a skill stands

  H.SLIP_SKILLS = ['as-add', 'as-sub'];                                          // the skills whose wrong answers are sorted into slips
  const SLIP_KEYS = { carry: 'xc', fact: 'xf', smaller: 'xs', exchange: 'xe' };  // slip name -> its count on a day record
  const SLIP_ORDER = ['xc', 'xf', 'xs', 'xe'];                                   // the order a damaged record is cut in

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
  /* A wrong first-try answer on a column skill that looked like a named slip (see support.js S.slip). Only a count is kept.
     Call it after H.answer, so n and c already include this answer. */
  H.slip = function (h, day, id, kind, lvl) {
    if (!own(SLIP_KEYS, kind) || H.SLIP_SKILLS.indexOf(id) === -1) return;
    const e = ent(h, day, id, lvl || 1), k = SLIP_KEYS[kind];
    e[k] = (e[k] || 0) + 1;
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
  /* The latest day she answered first-try questions on a skill (null if she has not, or only has the before-tracking total) */
  H.lastPracticed = function (h, id) {
    let best = null;
    Object.keys((h && h.days) || {}).forEach((d) => { const e = h.days[d][id]; if (e && e.n > 0 && (best === null || d > best)) best = d; });
    return best;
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
        if (H.SLIP_SKILLS.indexOf(id) !== -1) { // the slip counts together never exceed the wrong answers; cut in a fixed order
          let left = n - o.c;
          SLIP_ORDER.forEach((k) => { const v = Math.min(left, int(e[k], 0, 10000, 0)); if (v) { o[k] = v; left -= v; } });
        }
        out[id] = o;
      });
      if (Object.keys(out).length) h.days[day] = out;
    });
    return h;
  };

  /* ---------- where a skill stands ---------- */
  /* One word per skill, in the check-up's own words, so "start" and "now" can be counted the same way.
       recent  {n, c}: her latest first tries on the skill (or null)   lvl: her level on it   status: the latest check-up result (or null)
     Practice speaks once there are STATE_MIN answers behind it: working at level 3 with 8 in 10 right is Strong, level 2 or 3
     with 7 in 10 is Secure, half right is Getting there ('building'), less is Practise next ('gap'). Otherwise the check-up says,
     and with neither the skill is not tried yet (null). */
  H.state = function (recent, lvl, status) {
    if (recent && recent.n >= H.STATE_MIN) {
      const a = recent.c / recent.n;
      if (lvl >= 3 && a >= 0.8) return 'strong';
      if (lvl >= 2 && a >= 0.7) return 'secure';
      return a >= 0.5 ? 'building' : 'gap';
    }
    return own(RANK, status) ? status : null;
  };
  H.isSecure = (st) => st === 'secure' || st === 'strong';
  /* The same, from what the app stores for a skill: r is store.skills[id] ({ recent: [1,0,...], lvl }), d is store.diag.skills[id] ({ status }) */
  H.stateOf = function (r, d) {
    const recent = r && Array.isArray(r.recent) && r.recent.length ? { n: r.recent.length, c: r.recent.reduce((a, b) => a + b, 0) } : null;
    return H.state(recent, r && r.lvl ? r.lvl : 1, d ? d.status : null);
  };

  /* ---------- the story ---------- */
  const weekStart = (key) => {
    const [y, m, d] = key.split('-').map(Number), dow = new Date(y, m - 1, d, 12).getDay();
    return R().addDays(key, -((dow + 6) % 7)); // weeks start on Monday
  };
  /* The last WEEKS Mondays up to this week, empty, oldest first */
  const makeWeeks = (today) => {
    const thisWeek = weekStart(today), weeks = [];
    for (let i = H.WEEKS - 1; i >= 0; i--) weeks.push({ start: R().addDays(thisWeek, -7 * i), n: 0, c: 0, acc: null });
    return weeks;
  };
  const acc = (n, c) => (n ? c / n : null);
  const blankSum = () => ({ n: 0, c: 0, sn: 0, sc: 0, on: 0, ow: 0, cw: 0, xc: 0, xf: 0, xs: 0, xe: 0, gc: 0, gh: 0, gs: 0, days: 0 });
  function add(t, e) { t.gc += e.gc || 0; t.gh += e.gh || 0; t.gs += e.gs || 0; t.n += e.n; t.c += e.c; t.sn += e.sn; t.sc += e.sc; t.on += e.on || 0; t.ow += e.ow || 0; t.cw += e.cw || 0; t.xc += e.xc || 0; t.xf += e.xf || 0; t.xs += e.xs || 0; t.xe += e.xe || 0; if (e.n) t.days++; }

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

  /* Why a column addition or subtraction skill is going wrong, from its slip counts over a window, or null when there is not
     enough to say. The most common slip is named only when it has at least SLIP_MIN wrong answers, is at least SLIP_SHARE of
     all her wrong first tries in the window (so unlabelled wrong answers count against it), and no other slip is as large.
     Returns { kind: 'carry' | 'fact' | 'smaller' | 'exchange', n: that slip's count, m: wrong first tries, first: first tries }. */
  H.slips = function (t) {
    const m = t ? (t.n || 0) - (t.c || 0) : 0;
    if (m < H.SLIP_MIN) return null;
    let best = null, top = 0, tie = false;
    Object.keys(SLIP_KEYS).forEach((kind) => {
      const v = t[SLIP_KEYS[kind]] || 0;
      if (v > top) { top = v; best = kind; tie = false; } else if (v > 0 && v === top) tie = true;
    });
    return best && !tie && top >= H.SLIP_MIN && top >= m * H.SLIP_SHARE ? { kind: best, n: top, m, first: t.n } : null;
  };
  /* The "why" for a skill from its sums over a window: slips for the two column skills, the operation step for word problems */
  H.whyFor = (id, t) => (H.SLIP_SKILLS.indexOf(id) !== -1 ? H.slips(t) : H.why(t));

  /* What happened, ready to show.
       skills: her live skill records   diag: her check-up results   topics: M.topics   today: 'YYYY-MM-DD' */
  H.story = function (h, skills, diag, topics, today) {
    const Rv = R(), days = Object.keys(h.days).sort();
    const w14 = [Rv.addDays(today, -13), today], p14 = [Rv.addDays(today, -27), Rv.addDays(today, -14)], w21 = [Rv.addDays(today, -20), today];
    const inR = (d, r) => d >= r[0] && d <= r[1];
    const per = {}, all = blankSum(), recent = blankSum(), prior = blankSum();
    const weeks = makeWeeks(today);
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

    /* where every skill stood at the start and stands now (see H.state), counted overall and per topic */
    const sumRecent = (r) => (r && r.recent && r.recent.length ? { n: r.recent.length, c: r.recent.reduce((a, b) => a + b, 0) } : null);
    const states = {};
    topics.forEach((t) => t.skills.forEach((s) => {
      const r = skills && skills[s.id], d = diag && diag[s.id], b = h.base[s.id], sd = h.seed[s.id];
      states[s.id] = {
        s0: b ? b.status : sd ? H.state({ n: sd.n, c: sd.c }, sd.lvl, null) : null,
        s1: H.stateOf(r, d),
      };
    }));
    const counts = (ids, k) => { const c = { strong: 0, secure: 0, building: 0, gap: 0, new: 0 }; ids.forEach((id) => { c[states[id][k] || 'new']++; }); return c; };
    const secureOf = (c) => c.strong + c.secure;
    const allIds = Object.keys(states);
    const mastery = { total: allIds.length, start: counts(allIds, 's0'), now: counts(allIds, 's1') };
    mastery.secure0 = secureOf(mastery.start); mastery.secure1 = secureOf(mastery.now);

    /* by topic: average level, then and now, for skills where the start is known */
    const byTopic = topics.map((t) => {
      const xs = t.skills.map((s) => info[s.id]).filter((x) => x && x.start != null && x.now != null);
      const avg = (k) => (xs.length ? xs.reduce((a, x) => a + x[k], 0) / xs.length : null);
      const ids = t.skills.map((s) => s.id), c0 = counts(ids, 's0'), c1 = counts(ids, 's1');
      return { id: t.id, title: t.title, icon: t.icon, known: xs.length, from: avg('start'), to: avg('now'), up: moved.filter((x) => t.skills.some((s) => s.id === x.id)).length,
        total: ids.length, start: c0, now: c1, secure0: secureOf(c0), secure1: secureOf(c1) };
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
    return { since: h.start, activeDays, all, recent, prior, weeks, info, moved, stuck, byTopic, next, ops, lessons, guided, mastery, states, milestones: H.milestones(h),
      seed: { skills: seedSkills.length, n: seedN }, earlyAll: all.n < H.EARLY_ALL, earlyRecent: recent.n < H.EARLY_ALL || prior.n < H.EARLY_ALL };
  };
  /* ---------- the last seven days ---------- */
  /* A short look at the 7 days up to and including today, against the 7 before. Pure data: the screen decides the words.
       h: her history   topics: M.topics   today: 'YYYY-MM-DD'   opts.mtc: her times tables rounds [{ts}]
     Returns { from, to, activeDays, cur {n, c, acc}, prev {n, c, acc}, early, skills, topics [{id, title, icon, n, c}] (most
     practised first, at most 3), clicked [{day, id, kind, from?, to?}] (newest first), tablesRounds }.
     A day counts as practised when she answered a question or finished a times tables round. */
  H.week = function (h, topics, today, opts) {
    const Rv = R(), from = Rv.addDays(today, -6), prevFrom = Rv.addDays(today, -13), prevTo = Rv.addDays(today, -7);
    const inR = (d, a, b) => d >= a && d <= b;
    const cur = { n: 0, c: 0 }, prev = { n: 0, c: 0 }, skills = new Set(), days = new Set(), per = {}, topicOf = {};
    topics.forEach((t) => t.skills.forEach((s) => { topicOf[s.id] = t.id; }));
    Object.keys(h.days).forEach((d) => {
      const now = inR(d, from, today), before = inR(d, prevFrom, prevTo);
      if (!now && !before) return;
      Object.keys(h.days[d]).forEach((id) => {
        const e = h.days[d][id];
        if (before) { prev.n += e.n; prev.c += e.c; return; }
        cur.n += e.n; cur.c += e.c;
        if (e.n > 0) {
          skills.add(id); days.add(d);
          const t = topicOf[id];
          if (t) { const x = per[t] || (per[t] = { n: 0, c: 0 }); x.n += e.n; x.c += e.c; }
        }
      });
    });
    let tablesRounds = 0;
    ((opts && opts.mtc) || []).forEach((x) => { const d = Rv.dayKey(new Date(x.ts)); if (inR(d, from, today)) { tablesRounds++; days.add(d); } });
    [cur, prev].forEach((t) => { t.acc = acc(t.n, t.c); });
    return {
      from, to: today, activeDays: days.size, cur, prev, skills: skills.size, tablesRounds,
      early: cur.n < H.EARLY_ALL || (prev.n > 0 && prev.n < H.EARLY_ALL),
      topics: topics.filter((t) => per[t.id]).map((t) => ({ id: t.id, title: t.title, icon: t.icon, n: per[t.id].n, c: per[t.id].c })).sort((a, b) => b.n - a.n).slice(0, 3),
      clicked: H.milestones(h).filter((m) => inR(m.day, from, today)),
    };
  };

  /* ---------- moments worth a mention ---------- */
  /* Newest first. {day, id, kind}:
       'level'   she moved up a level while practising ({from, to}); a level set by hand is not one, and neither is a check-up
       'status'  a later check-up beat the one before it ({from, to}); the first check-up is the baseline, not a moment
       'lesson'  she finished a mini-lesson on the skill */
  H.milestones = function (h) {
    const out = [], last = {};
    Object.keys(h.base).forEach((id) => { if (h.base[id].approx) last[id] = h.base[id].status; }); // a check-up from before tracking began
    Object.keys(h.days).sort().forEach((day) => {
      Object.keys(h.days[day]).sort().forEach((id) => {
        const e = h.days[day][id];
        if (e.n > 0 && e.l > e.l0) out.push({ day, id, kind: 'level', from: e.l0, to: e.l });
        if (e.st) {
          if (last[id] && RANK[e.st] > RANK[last[id]]) out.push({ day, id, kind: 'status', from: last[id], to: e.st });
          last[id] = e.st;
        }
        if (e.ls) out.push({ day, id, kind: 'lesson' });
      });
    });
    return out.reverse();
  };

  /* One skill on its own: weekly first-try figures (same shape as story().weeks), totals, the last 3 weeks, and its days newest first */
  H.skillStory = function (h, id, today) {
    const Rv = R(), weeks = makeWeeks(today), w21 = [Rv.addDays(today, -20), today], all = blankSum(), recent = blankSum(), days = [];
    Object.keys(h.days).sort().forEach((d) => {
      const e = h.days[d][id];
      if (!e) return;
      add(all, e); if (d >= w21[0] && d <= w21[1]) add(recent, e);
      days.push(Object.assign({ day: d }, e));
      const k = Math.floor(Rv.daysBetween(weeks[0].start, d) / 7);
      if (k >= 0 && k < H.WEEKS) { weeks[k].n += e.n; weeks[k].c += e.c; }
    });
    weeks.forEach((w) => { w.acc = acc(w.n, w.c); });
    return { all, w21: recent, weeks, days: days.reverse(), why: H.why(all), whyRecent: H.why(recent), slips: H.slips(recent), early: all.n < H.EARLY_SKILL };
  };
})(typeof window !== 'undefined' ? window : globalThis);
