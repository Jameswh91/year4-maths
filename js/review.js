/* Spaced review: bring a skill back about 1 day, 1 week, 2 weeks and 2 months after she last got it right.
   Pure logic (no DOM). Days are local calendar days as 'YYYY-MM-DD' strings, so they sort and compare as text.

   A skill's schedule lives on its record as  rec.rev = { box, due, last }:
     box = how many reviews she has passed in a row (0 = just entered)
     due = the day it is next due   last = the day it was last reviewed or entered
   Only first-try answers feed this (the same ones that set her level), so help cannot push a skill further out. */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const R = (M.review = {});

  R.LADDER = [1, 7, 14, 60]; // days until the next review after entering (box 0), then after each pass
  R.LONG = 120;              // days between reviews once the ladder is done
  R.PASS = 0.75;             // first-try accuracy needed to enter or pass a review
  R.POOR = 0.5;              // below this when practised early: bring the review forward
  R.MIN_ATTEMPTS = 2;        // first-try answers needed before a result counts
  R.REVIEW_SKILLS = 3;       // skills reviewed in one Today's practice...
  R.PER_SKILL = 2;           // ...with this many questions each
  R.DAY_CAP = 4;             // skills scheduled for one day before the rest are nudged later
  R.MAX_SHIFT = 3;           // how many days a skill may be nudged

  /* ---------- days ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const noon = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12, 0, 0); };
  R.dayKey = (d) => { d = d || new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  R.addDays = (key, n) => { const d = noon(key); d.setDate(d.getDate() + n); return R.dayKey(d); }; // noon avoids clock-change days
  R.daysBetween = (a, b) => Math.round((noon(b) - noon(a)) / 864e5);
  R.isDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
  R.intervalFor = (box) => (box < R.LADDER.length ? R.LADDER[box] : R.LONG);

  /* ---------- what is due ---------- */
  /* Skills due on or before today: most overdue first, then the shakiest, then by id */
  R.due = function (skills, today) {
    return Object.keys(skills).filter((id) => skills[id] && skills[id].rev && skills[id].rev.due <= today)
      .map((id) => ({ id, box: skills[id].rev.box, due: skills[id].rev.due, overdue: R.daysBetween(skills[id].rev.due, today) }))
      .sort((a, b) => b.overdue - a.overdue || a.box - b.box || (a.id < b.id ? -1 : 1));
  };
  R.upcoming = function (skills, today) {
    return Object.keys(skills).filter((id) => skills[id] && skills[id].rev && skills[id].rev.due > today)
      .map((id) => ({ id, box: skills[id].rev.box, due: skills[id].rev.due, inDays: R.daysBetween(today, skills[id].rev.due) }))
      .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.id < b.id ? -1 : 1));
  };
  R.summary = function (skills, today) {
    const dueNow = R.due(skills, today).length, up = R.upcoming(skills, today);
    return { dueNow, thisWeek: up.filter((u) => u.inDays <= 7).length, scheduled: dueNow + up.length };
  };

  /* Spread a day's reviews out: if that day already has DAY_CAP skills due, nudge later (a few days at most) */
  R.place = function (skills, day, exceptId) {
    const load = (d) => Object.keys(skills).filter((id) => id !== exceptId && skills[id] && skills[id].rev && skills[id].rev.due === d).length;
    for (let s = 0; s <= R.MAX_SHIFT; s++) { const d = R.addDays(day, s); if (load(d) < R.DAY_CAP) return d; }
    return day;
  };

  /* ---------- after a session ----------
     skills:   { id: record }       (records are changed in place)
     attempts: { id: [1,0,1,...] }  first-try results from this session, in order
     Returns a list of events for the results screen. */
  R.evaluate = function (skills, attempts, today) {
    const events = [];
    Object.keys(attempts).forEach((id) => {
      const rec = skills[id], a = attempts[id];
      if (!rec || !Array.isArray(a) || a.length < R.MIN_ATTEMPTS) return;
      const acc = a.reduce((s, x) => s + (x ? 1 : 0), 0) / a.length, tomorrow = R.addDays(today, 1);
      if (!rec.rev) {
        if (acc >= R.PASS) {
          rec.rev = { box: 0, due: '', last: today };
          rec.rev.due = R.place(skills, R.addDays(today, R.intervalFor(0)), id);
          events.push({ id, type: 'entered', box: 0, due: rec.rev.due });
        }
        return;
      }
      const rev = rec.rev, prev = rev.box, wasDue = rev.due <= today, overdue = R.daysBetween(rev.due, today);
      if (wasDue && acc >= R.PASS) {
        rev.box = prev + 1; rev.last = today;
        rev.due = R.place(skills, R.addDays(today, R.intervalFor(rev.box)), id);
        events.push({ id, type: 'promoted', from: prev, box: rev.box, due: rev.due, overdue });
      } else if (wasDue) {
        rev.box = Math.max(0, prev - 1); rev.last = today;
        rev.due = R.place(skills, tomorrow, id);
        events.push({ id, type: 'demoted', from: prev, box: rev.box, due: rev.due, overdue });
      } else if (acc < R.POOR) { // practised early and it went badly: look again sooner
        rev.box = Math.max(0, prev - 1);
        rev.due = R.place(skills, tomorrow, id);
        events.push({ id, type: 'pulled', from: prev, box: rev.box, due: rev.due });
      }
    });
    return events;
  };

  /* ---------- Today's practice ----------
     o: { skills, today, termSkills, weak, all, size, rng }
     Returns { plan: [skill ids in question order], reviewIds: [skills being reviewed], why: { id: 'review' | 'weak' | 'term' | 'other' } }
     (why says which part of the mix each skill came from, so the preview can tell her why it was chosen).
     Up to REVIEW_SKILLS due skills (2 questions each), then this term's weak skills, then this term's skills, then anything. */
  R.plan = function (o) {
    const size = o.size || 10, rng = o.rng || Math.random;
    const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const dueAll = R.due(o.skills || {}, o.today).map((d) => d.id);
    const review = dueAll.slice(0, R.REVIEW_SKILLS);
    // skills that are due but not picked today wait their turn: they are not used as filler, so every skill that gets
    // reviewed is one the child is told about ("Remember this?") and the schedule only moves for those
    const slots = [], why = {}, used = new Set(dueAll.slice(R.REVIEW_SKILLS));
    const take = (id, kind) => { why[id] = kind; used.add(id); for (let k = 0; k < R.PER_SKILL && slots.length < size; k++) slots.push(id); };
    review.forEach((id) => take(id, 'review'));
    let weakTaken = 0;
    (o.weak || []).forEach((id) => { if (slots.length < size && weakTaken < 2 && !used.has(id)) { take(id, 'weak'); weakTaken++; } });
    shuffle(o.termSkills || []).forEach((id) => { if (slots.length < size && !used.has(id)) take(id, 'term'); });
    shuffle(o.all || []).forEach((id) => { if (slots.length < size && !used.has(id)) take(id, 'other'); });
    const base = Array.from(new Set(slots)); // tiny pools: repeat what we have
    for (let i = 0; slots.length < size && base.length; i++) slots.push(base[i % base.length]);
    return { plan: R.interleave(slots, rng), reviewIds: review, why };
  };

  /* What Today's practice will ask, one line per skill, in the order the reasons are explained: reviews, weak spots, this term, the rest.
     lastOf(id) gives the day she last practised the skill (or null); today is a day key.
     Returns [{ id, n (questions), kind, ago (days since she last practised it, or null) }] */
  R.preview = function (mix, lastOf, today) {
    const n = {}; mix.plan.forEach((id) => { n[id] = (n[id] || 0) + 1; });
    const order = { review: 0, weak: 1, term: 2, other: 3 };
    return Object.keys(n).map((id) => {
      const last = lastOf ? lastOf(id) : null;
      return { id, n: n[id], kind: (mix.why && mix.why[id]) || 'other', ago: last && R.isDay(last) ? Math.max(0, R.daysBetween(last, today)) : null };
    }).sort((a, b) => order[a.kind] - order[b.kind] || (a.id < b.id ? -1 : 1));
  };
  /* "earlier today", "yesterday", "3 days ago" */
  R.ago = (d) => (d === 0 ? 'earlier today' : d === 1 ? 'yesterday' : d + ' days ago');
  /* The reason, in a sentence for the child. hasTerm: the school term's skills are in use, so "this term" means something */
  R.reason = function (it, hasTerm) {
    const last = it.ago === null ? '' : 'You practised this ' + R.ago(it.ago) + '. ';
    if (it.kind === 'review') return last + 'A quick refresher so it sticks.';
    if (it.kind === 'weak') return last + 'It was a bit tricky, so it gets another go.';
    if (it.kind === 'term') return hasTerm ? last + "It's from what you're learning this term." : last + 'Keeping it fresh.';
    return last + 'Something different to keep it fresh.';
  };

  /* Shuffle so the same skill is never asked twice in a row (when that is possible) */
  R.interleave = function (slots, rng) {
    rng = rng || Math.random;
    const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const clean = (a) => a.every((x, i) => i === 0 || x !== a[i - 1]);
    for (let t = 0; t < 300; t++) { const a = shuffle(slots); if (clean(a)) return a; }
    const left = slots.slice(), out = [];   // fall back: greedily pick something different from the last
    while (left.length) {
      let k = left.findIndex((x) => x !== out[out.length - 1]);
      if (k === -1) k = 0;
      out.push(left.splice(k, 1)[0]);
    }
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
