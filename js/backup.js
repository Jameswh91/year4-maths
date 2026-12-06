/* Backup and restore. A backup is a JSON file of the learners' progress (and any reported questions).
   Restoring treats the file as untrusted: every field is checked and clamped, only known skill, badge and
   topic ids are kept, and anything unexpected is dropped. Pure logic (no DOM) so it can be tested in node. */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const B = (M.backup = {});

  B.FORMAT = 'year4-maths-backup';
  B.VERSION = 1;
  B.MAX_BYTES = 5 * 1024 * 1024;
  B.MAX_LEARNERS = 12;

  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const int = (v, lo, hi, d) => { v = Number(v); if (!Number.isFinite(v)) return d; return Math.min(hi, Math.max(lo, Math.round(v))); };
  const str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, '').trim().slice(0, n) : '');
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const skillIds = () => { const s = new Set(); M.topics.forEach((t) => t.skills.forEach((k) => s.add(k.id))); return s; };
  const badgeIds = () => new Set(((M.rewards && M.rewards.BADGES) || []).map((b) => b.id));
  const STATUSES = ['strong', 'secure', 'building', 'gap'];
  const TERMS = ['auto', 'autumn', 'spring', 'summer', 'off'];
  const bits = (a, n) => (Array.isArray(a) ? a.slice(-n).map((x) => (x ? 1 : 0)) : []);

  /* One learner from untrusted data -> the shape the app uses */
  B.sanitizeProfile = function (raw) {
    raw = isObj(raw) ? raw : {};
    const ids = skillIds(), badges = badgeIds();
    const p = { name: null, skills: {}, sessions: [], mtc: { history: [], facts: {} }, term: 'auto', stars: 0, badges: {}, days: {}, diag: { skills: {} } };
    const nm = str(raw.name, 30); p.name = nm || null;

    if (isObj(raw.skills)) ids.forEach((id) => {
      if (!own(raw.skills, id) || !isObj(raw.skills[id])) return;
      const r = raw.skills[id], n = int(r.n, 0, 100000, 0);
      p.skills[id] = { lvl: int(r.lvl, 1, 3, 1), n, c: Math.min(n, int(r.c, 0, 100000, 0)), streak: int(r.streak, 0, 50, 0), recent: bits(r.recent, 10) };
      if (isObj(r.sup)) { const sn = int(r.sup.n, 0, 100000, 0); p.skills[id].sup = { n: sn, c: Math.min(sn, int(r.sup.c, 0, 100000, 0)) }; }
      if (isObj(r.op)) { const on = int(r.op.n, 0, 100000, 0), ow = Math.min(on, int(r.op.w, 0, 100000, 0)); p.skills[id].op = { n: on, w: ow, cw: Math.min(on - ow, int(r.op.cw, 0, 100000, 0)) }; }
      if (isObj(r.rev) && M.review && M.review.isDay(r.rev.due)) p.skills[id].rev = { box: int(r.rev.box, 0, 20, 0), due: r.rev.due, last: M.review.isDay(r.rev.last) ? r.rev.last : '' };
    });
    if (Array.isArray(raw.sessions)) raw.sessions.slice(-60).forEach((s) => {
      if (!isObj(s)) return;
      const total = int(s.total, 0, 1000, 0);
      const o = { ts: int(s.ts, 0, 4102444800000, 0), label: str(s.label, 80), score: Math.min(total, int(s.score, 0, 1000, 0)), total };
      if (s.diag === true) o.diag = true;
      p.sessions.push(o);
    });
    if (isObj(raw.mtc)) {
      if (Array.isArray(raw.mtc.history)) raw.mtc.history.slice(-40).forEach((h) => {
        if (!isObj(h)) return;
        const total = int(h.total, 0, 100, 0);
        p.mtc.history.push({ ts: int(h.ts, 0, 4102444800000, 0), mode: h.mode === 'timed' ? 'timed' : 'practice', focus: !!h.focus, go: !!h.go, score: Math.min(total, int(h.score, 0, 100, 0)), total });
      });
      if (isObj(raw.mtc.facts)) Object.keys(raw.mtc.facts).slice(0, 200).forEach((k) => {
        const f = raw.mtc.facts[k];
        if (!/^\d{1,2}x\d{1,2}$/.test(k) || !isObj(f)) return;
        const n = int(f.n, 0, 100000, 0);
        p.mtc.facts[k] = { n, c: Math.min(n, int(f.c, 0, 100000, 0)), recent: bits(f.recent, 6) };
        if (Array.isArray(f.t)) p.mtc.facts[k].t = f.t.slice(-5).map((x) => int(x, 300, 20000, 20000)); // how long her last right answers took
      });
    }
    // Quick facts: her record for each operation (times answered at the end is in mtc.facts above), the missing-number record, best
    // times, recent rounds, and the level and style she chose. Only written when the backup has them, so a backup from before
    // Quick facts comes back exactly as it was.
    if (isObj(raw.fluency)) {
      const fl = raw.fluency;
      const KEY = { add: /^[nm]?\d{1,4}\+\d{1,4}$/, sub: /^[nm]?\d{1,4}-\d{1,4}$/, mul: /^\d{1,2}x\d{1,2}$/, div: /^\d{1,3}\/\d{1,3}$/ };
      const MODE = /^(?:(?:add|sub)[23]?|mul|div|mix(?:[123][123])?)[mx]?$/; // a best time is kept per round type, level and style
      const record = (src, op, into) => {
        if (!isObj(src) || !own(src, op) || !isObj(src[op])) return;
        Object.keys(src[op]).slice(0, 800).forEach((k) => {
          const f = src[op][k];
          if (!KEY[op].test(k) || !isObj(f)) return;
          const n = int(f.n, 0, 100000, 0);
          into[k] = { n, c: Math.min(n, int(f.c, 0, 100000, 0)), recent: bits(f.recent, 6) };
          if (Array.isArray(f.t)) into[k].t = f.t.slice(-5).map((x) => int(x, 300, 20000, 20000));
        });
      };
      p.fluency = { facts: { add: {}, sub: {}, div: {} }, miss: { add: {}, sub: {}, mul: {}, div: {} }, best: {}, history: [], level: { add: 1, sub: 1 }, style: 'normal' };
      ['add', 'sub', 'div'].forEach((op) => record(fl.facts, op, p.fluency.facts[op]));
      ['add', 'sub', 'mul', 'div'].forEach((op) => record(fl.miss, op, p.fluency.miss[op]));
      if (isObj(fl.best)) Object.keys(fl.best).slice(0, 200).forEach((m) => { if (MODE.test(m) && int(fl.best[m], 0, 3600000, 0) > 0) p.fluency.best[m] = int(fl.best[m], 1, 3600000, 1); });
      if (Array.isArray(fl.history)) fl.history.slice(-40).forEach((h) => {
        if (!isObj(h) || typeof h.op !== 'string' || !MODE.test(h.op)) return;
        const total = int(h.total, 0, 100, 0);
        p.fluency.history.push({ ts: int(h.ts, 0, 4102444800000, 0), op: h.op, ms: int(h.ms, 0, 3600000, 0), score: Math.min(total, int(h.score, 0, 100, 0)), total });
      });
      if (isObj(fl.level)) ['add', 'sub'].forEach((op) => { p.fluency.level[op] = int(fl.level[op], 1, 3, 1); });
      if (['normal', 'missing', 'both'].indexOf(fl.style) !== -1) p.fluency.style = fl.style;
    }
    // Practice papers: how far up each ladder she is. Only written when the backup has them.
    if (isObj(raw.papers)) {
      p.papers = { arith: { steps: {}, history: [] }, reason: { steps: {}, history: [] } };
      ['arith', 'reason'].forEach((t) => {
        const r = raw.papers[t]; if (!own(raw.papers, t) || !isObj(r)) return;
        if (isObj(r.steps)) [1, 2, 3, 4].forEach((n) => {
          const x = r.steps[n]; if (!own(r.steps, n) || !isObj(x)) return;
          const total = int(x.total, 1, 100, 1), tries = int(x.tries, 1, 100000, 1);
          p.papers[t].steps[n] = { best: Math.min(total, int(x.best, 0, 100, 0)), total, tries, passed: x.passed === true };
        });
        if (Array.isArray(r.history)) r.history.slice(-60).forEach((h) => {
          if (!isObj(h) || [1, 2, 3, 4].indexOf(Number(h.step)) === -1) return;
          const total = int(h.total, 0, 100, 0);
          p.papers[t].history.push({ ts: int(h.ts, 0, 4102444800000, 0), type: t, step: Number(h.step), score: Math.min(total, int(h.score, 0, 100, 0)), total, ms: int(h.ms, 0, 36000000, 0) });
        });
      });
    }
    // My path: the topic checkpoints she has passed. Only written when the backup has them.
    if (isObj(raw.path)) {
      p.path = { topics: {}, history: [] };
      const ids = M.topics.map((t) => t.id);
      if (isObj(raw.path.topics)) ids.forEach((id) => {
        const x = raw.path.topics[id]; if (!own(raw.path.topics, id) || !isObj(x)) return;
        const total = int(x.total, 1, 100, 1);
        p.path.topics[id] = { best: Math.min(total, int(x.best, 0, 100, 0)), total, tries: int(x.tries, 1, 100000, 1), passed: x.passed === true };
      });
      if (Array.isArray(raw.path.history)) raw.path.history.slice(-60).forEach((h) => {
        if (!isObj(h) || ids.indexOf(h.topic) === -1) return;
        const total = int(h.total, 0, 100, 0);
        p.path.history.push({ ts: int(h.ts, 0, 4102444800000, 0), topic: h.topic, score: Math.min(total, int(h.score, 0, 100, 0)), total, ms: int(h.ms, 0, 36000000, 0) });
      });
    }
    // Skill checks ("Show you've got it"): the skills she has passed and when the come-back check is due. Only written when the backup has them.
    if (isObj(raw.wins)) {
      p.wins = { skills: {}, history: [] };
      const day = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
      if (isObj(raw.wins.skills)) Object.keys(raw.wins.skills).forEach((id) => {
        const x = raw.wins.skills[id]; if (!ids.has(id) || !own(raw.wins.skills, id) || !isObj(x)) return;
        const total = int(x.total, 1, 100, 1), passed = x.passed === true;
        p.wins.skills[id] = { best: Math.min(total, int(x.best, 0, 100, 0)), total, tries: int(x.tries, 1, 100000, 1), passed, day: passed ? day(x.day) : '', due: passed ? day(x.due) : '', alone: int(x.alone, 0, 100000, 0), aloneDay: day(x.aloneDay) };
      });
      if (Array.isArray(raw.wins.history)) raw.wins.history.slice(-60).forEach((h) => {
        if (!isObj(h) || !ids.has(h.skill) || ['first', 'held', 'slipped', 'again', 'miss'].indexOf(h.kind) === -1) return;
        const total = int(h.total, 0, 100, 0);
        p.wins.history.push({ ts: int(h.ts, 0, 4102444800000, 0), skill: h.skill, score: Math.min(total, int(h.score, 0, 100, 0)), total, kind: h.kind });
      });
    }
    // Fact and story: pairs of a times tables fact and a story, and when a follow-up is due. Only written when the backup has them.
    if (isObj(raw.pairs)) {
      const OPS = ['÷', '×'], day = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
      p.pairs = { history: [], due: day(raw.pairs.due), dueOp: OPS.indexOf(raw.pairs.dueOp) !== -1 ? raw.pairs.dueOp : '', fixed: int(raw.pairs.fixed, 0, 100000, 0) };
      if (!p.pairs.dueOp) p.pairs.due = '';
      if (Array.isArray(raw.pairs.history)) raw.pairs.history.slice(-60).forEach((h) => {
        if (!isObj(h) || OPS.indexOf(h.op) === -1 || !day(h.day)) return;
        p.pairs.history.push({ day: h.day, op: h.op, a: int(h.a, 2, 12, 2), b: int(h.b, 2, 12, 2), factOk: h.factOk === true, opOk: h.opOk === true, calcOk: h.calcOk === true, chose: ['+', '−', '×', '÷'].indexOf(h.chose) !== -1 ? h.chose : '', follow: h.follow === true });
      });
    }
    p.term = TERMS.indexOf(raw.term) !== -1 ? raw.term : 'auto';
    p.stars = int(raw.stars, 0, 1000000, 0);
    // coins and the character; a backup from before the shop gets starting coins for the stars it already has
    p.coins = raw.coins; p.earned = raw.earned; p.avatar = raw.avatar;
    if (M.avatar) M.avatar.fix(p);
    if (isObj(raw.badges)) badges.forEach((id) => { if (own(raw.badges, id)) p.badges[id] = int(raw.badges[id], 0, 4102444800000, 0); });
    if (isObj(raw.days)) Object.keys(raw.days).slice(0, 800).forEach((k) => { if (/^\d{4}-\d{2}-\d{2}$/.test(k)) p.days[k] = int(raw.days[k], 1, 1000, 1); });
    if (isObj(raw.diag) && isObj(raw.diag.skills)) ids.forEach((id) => {
      if (!own(raw.diag.skills, id) || !isObj(raw.diag.skills[id])) return;
      const d = raw.diag.skills[id];
      if (STATUSES.indexOf(d.status) === -1) return;
      p.diag.skills[id] = { status: d.status, lvl: int(d.lvl, 1, 3, 1), ts: int(d.ts, 0, 4102444800000, 0) };
    });
    // the progress history; backups made before it existed get a fresh one seeded from the totals above
    p.hist = (M.history && M.history.sanitize(raw.hist, ids)) || (M.history ? M.history.create(M.review.dayKey(new Date()), p.skills, p.diag.skills) : undefined);
    return p;
  };

  /* Build the file contents. profiles: array of learner objects; flags: reported questions */
  B.make = function (profiles, flags, now) {
    return { format: B.FORMAT, version: B.VERSION, exported: (now || new Date()).toISOString(), learners: profiles, flags: flags || [] };
  };
  B.stringify = (obj) => JSON.stringify(obj, null, 1);

  /* Read a file's text. Returns {ok:true, learners, flags, exported, truncated} or {ok:false, error} */
  B.parse = function (text) {
    const fail = (error) => ({ ok: false, error });
    if (typeof text !== 'string' || !text.trim()) return fail('The file is empty.');
    if (text.length > B.MAX_BYTES) return fail('That file is too big to be a backup.');
    let data;
    try { data = JSON.parse(text); } catch (e) { return fail("That file couldn't be read. Is it a backup from this site?"); }
    if (!isObj(data) || data.format !== B.FORMAT) return fail("That doesn't look like a Year 4 Maths backup.");
    if (!Number.isInteger(data.version) || data.version < 1) return fail("That backup's version isn't recognised.");
    if (data.version > B.VERSION) return fail('That backup was made by a newer version of the site. Update the site and try again.');
    if (!Array.isArray(data.learners) || !data.learners.length) return fail('That backup has no learners in it.');
    const list = data.learners.filter(isObj);
    if (!list.length) return fail('That backup has no learners in it.');
    return {
      ok: true,
      learners: list.slice(0, B.MAX_LEARNERS).map(B.sanitizeProfile),
      flags: M.flags ? M.flags.sanitize(data.flags) : [],
      exported: str(data.exported, 40),
      truncated: list.length > B.MAX_LEARNERS,
    };
  };

  /* A short description of a learner for the restore preview */
  B.describe = function (p) {
    const checked = M.topics.filter((t) => t.skills.every((k) => p.diag.skills[k.id])).length;
    return { name: p.name || 'Unnamed', stars: p.stars, skills: Object.keys(p.skills).length, checked, rounds: p.sessions.length + p.mtc.history.length };
  };

  /* Give restored learners names that don't clash with ones already on this device */
  B.uniqueName = function (name, taken) {
    const base = name || 'Restored learner';
    const has = (n) => taken.some((t) => (t || '').toLowerCase() === n.toLowerCase());
    if (!has(base)) return name;
    let i = 2, n = `${base} (restored)`;
    while (has(n)) n = `${base} (restored ${i++})`;
    return n.slice(0, 30);
  };
})(typeof window !== 'undefined' ? window : globalThis);
