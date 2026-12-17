/* App: screens, practice sessions, adaptive levels and progress tracking (saved in this browser only). */
(function () {
  'use strict';
  const M = window.Maths, U = M.util;
  const $app = document.getElementById('app');
  const SESSION_LEN = 10;

  /* ---------- skill lookup ---------- */
  const SK = {};
  M.topics.forEach((t) => t.skills.forEach((s) => { SK[s.id] = { skill: s, topic: t }; }));
  const ALL = Object.keys(SK);

  /* ---------- storage: one or more learners on this device ---------- */
  const KEY = 'y4maths.v2', KEY_V1 = 'y4maths.v1';
  const todayKey = () => M.review.dayKey(new Date());
  function blank() { return { name: null, skills: {}, sessions: [], mtc: { history: [], facts: {} }, fluency: M.fluency.blank(), papers: M.papers.blank(), path: M.path.blank(), wins: M.wins.blank(), pairs: M.pairs.blank(), term: 'auto', stars: 0, coins: 0, earned: 0, avatar: M.avatar.blank(), badges: {}, days: {}, diag: { skills: {} }, hist: M.history.create(todayKey(), {}, {}) }; }
  function withDefaults(p) {
    const b = blank(), o = Object.assign(b, p);
    if (p.coins == null) o.coins = undefined; // saved before the shop existed: starting coins for the stars she already has
    o.mtc = Object.assign(blank().mtc, p.mtc || {});
    o.fluency = M.fluency.fix(p.fluency);
    o.papers = M.papers.fix(p.papers);
    o.path = M.path.fix(p.path, M.topics.map((t) => t.id));
    o.wins = M.wins.fix(p.wins, ALL);
    o.pairs = M.pairs.fix(p.pairs);
    o.diag = Object.assign({ skills: {} }, p.diag || {});
    // history: keep what is saved; older saves get one seeded from the totals they already have (once, then it grows)
    o.hist = M.history.sanitize(p.hist, new Set(ALL)) || M.history.create(todayKey(), o.skills, o.diag.skills);
    M.avatar.fix(o);
    return o;
  }
  const newUid = () => 'q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const newId = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  let needsSave = false; // set when an older save gains a progress history, so its starting point is written down at once
  function loadDB() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY));
      if (raw && raw.profiles && raw.order && raw.order.length) {
        Object.keys(raw.profiles).forEach((id) => { if (!raw.profiles[id] || !raw.profiles[id].hist || raw.profiles[id].coins == null) needsSave = true; raw.profiles[id] = withDefaults(raw.profiles[id]); });
        if (!raw.profiles[raw.current]) raw.current = raw.order[0];
        raw.prefs = Object.assign({ navCollapsed: false, workings: false, paper: 'grid' }, raw.prefs || {});
        raw.flags = M.flags.sanitize(raw.flags);
        return raw;
      }
    } catch (e) { /* corrupt or private mode: start fresh */ }
    let first = blank();
    try { const old = JSON.parse(localStorage.getItem(KEY_V1)); if (old && typeof old === 'object') first = withDefaults(old); } catch (e) { /* nothing saved before */ }
    const id = newId();
    return { v: 2, current: id, order: [id], profiles: { [id]: first }, prefs: { navCollapsed: false, workings: false, paper: 'grid' }, flags: [] };
  }
  let db = loadDB();
  let store = db.profiles[db.current]; // the current learner's progress
  const SP = M.speech && M.speech.supported() ? M.speech : null; // read aloud (the device's own voice), or nothing if it has none
  const RK = M.ranks;                 // the rank ladder, from coins earned (see js/ranks.js)
  const CE = M.celebrate || null;     // confetti for the big moments (decoration; see js/celebrate.js)
  const SD = M.sound && M.sound.supported() ? M.sound : null; // short synthesised sounds, off until a parent switches them on (see js/sound.js)
  const MA = M.mascot || null;        // the tiger, Tango: a hello on the home screen and a word after a round (see js/mascot.js)
  const sfx = (name) => { if (SD && prefs.sound === 'on') SD.play(name); };
  const TH = window.Y4Theme || { apply() {}, resolved: () => 'light', THEMES: [], SIZES: [], FONTS: [] };
  const prefs = db.prefs;              // device settings shared by every learner
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* ignore */ } }
  try { if (!localStorage.getItem(KEY) || needsSave) save(); } catch (e) { /* private mode */ } // write the new format straight away after migrating an old save
  const rec = (id) => store.skills[id] || (store.skills[id] = { lvl: 1, n: 0, c: 0, streak: 0, recent: [] });
  const recentAcc = (r) => (r.recent.length ? r.recent.reduce((a, b) => a + b, 0) / r.recent.length : null);

  const WIN = M.wins, PAIRS = M.pairs, LSN = M.lessons, RW = M.rewards, D = M.diag, F = M.flags, B = M.backup, Rv = M.review, HX = M.history, TG = M.together;
  const today = () => Rv.dayKey(new Date());
  /* 'tomorrow', 'in 5 days', 'on 12 Dec' */
  const whenText = (due) => { const d = Rv.daysBetween(today(), due); return d <= 0 ? 'today' : d === 1 ? 'tomorrow' : d <= 14 ? 'in ' + d + ' days' : 'on ' + new Date(due.replace(/-/g, '/')).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };
  /* Stars per skill (0-3) shown on topic cards */
  const stars = (id) => RW.skillStars(store.skills[id]);

  /* ---------- state ---------- */
  let screen = { name: 'home' };
  let S = null; // current practice session
  const hasWeakData = () => weakPool().length > 0;

  /* Skills needing practice: tried at least twice and recent accuracy under 75% */
  function weakPool() {
    const help = new Set(HX.needsHelp(store.hist, today())); // guided practice needed the answer: weak even before any first tries
    const acc = (id) => { const r = store.skills[id]; return r && r.n >= 2 ? recentAcc(r) : null; };
    return ALL.filter((id) => (acc(id) !== null && acc(id) < 0.75) || help.has(id))
      .sort((a, b) => (acc(a) === null ? -1 : acc(a)) - (acc(b) === null ? -1 : acc(b)));
  }

  /* ---------- this term (scheme) ---------- */
  const SC = M.scheme;
  /* store.term: 'auto' (from today's date), 'autumn' | 'spring' | 'summer', or 'off' */
  function currentTerm() {
    const t = store.term || 'auto';
    if (t === 'off') return null;
    return t === 'auto' ? SC.termForDate(new Date()) : (SC.terms[t] ? t : null);
  }
  const termSkills = () => { const t = currentTerm(); return t ? SC.terms[t].skills : []; };
  const inTerm = (id) => termSkills().indexOf(id) !== -1;

  /* ---------- rendering helpers ---------- */
  const esc = U.esc;
  function set(html) { hideTip(); if (SP) SP.stop(); $app.innerHTML = html; $app.classList.toggle('playing', screen.name === 'play' || screen.name === 'lesson'); syncShell(); window.scrollTo(0, 0); }
  function on(sel, ev, fn) { const el = $app.querySelector(sel); if (el) el.addEventListener(ev, fn); }
  function onAll(sel, ev, fn) { $app.querySelectorAll(sel).forEach((el) => el.addEventListener(ev, () => fn(el))); }
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
  const pips = (lvl, color) => `<span class="pips" style="--c:${color}" aria-label="Level ${lvl} of 3">${[1, 2, 3].map((i) => `<i class="pip${i <= lvl ? ' on' : ''}"></i>`).join('')}</span>`;
  const statusPill = (id) => { const d = store.diag.skills[id]; return d ? `<span class="pill s-${d.status}" data-tip="From the check-up" aria-description="From the check-up">${D.STATUS[d.status].label}</span>` : ''; };
  /* What the child sees for a skill: New, Getting there or Got it. No percentages, no red. The detail stays in the Parent view.
     "Got it" is the journey's Secure (or Strong), worked out in one place by History.state. */
  const MASTERY = { new: { label: 'New', icon: 'sparkle' }, going: { label: 'Getting there', icon: 'rise' }, got: { label: 'Got it', icon: 'check' } };
  const masteryOf = (id) => {
    const r = store.skills[id], d = store.diag.skills[id];
    if ((!r || !r.n) && !d) return 'new';
    const recent = r && r.recent && r.recent.length ? { n: r.recent.length, c: r.recent.reduce((a, b) => a + b, 0) } : null;
    return M.history.isSecure(M.history.state(recent, r ? r.lvl : 1, d ? d.status : null)) ? 'got' : 'going';
  };
  const masteryTag = (id) => { const k = masteryOf(id), m = MASTERY[k]; return `<span class="mast ${k}">${ico(m.icon, 15)}${m.label}</span>`; };
  const pillFor = (acc, n) => (n ? `<span class="pill ${acc >= 0.8 ? 'g' : acc >= 0.6 ? 'a' : 'r'}">${Math.round(acc * 100)}%</span>` : '<span class="pill n">–</span>');


  /* ---------- icons (inline SVG so they match the font and colour) ---------- */
  const ICON_PATHS = {
    back: '<path d="M15 18l-6-6 6-6"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7.7-2z"/>',
    rise: '<path d="M4 18l5-5 4 3 7-8M15 8h5v5"/>',
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
    shuffle: '<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
    pin: '<path d="M12 17v5M9 3h6l-1 6 3 3H7l3-3-1-6z"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    play: '<path d="M7 5l12 7-12 7V5z"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"/>',
    chev: '<path d="M6 9l6 6 6-6"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
    upload: '<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    pencil: '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1z"/><path d="M14.5 6.5l3 3"/>',
    eraser: '<path d="M7 21h12M5.5 13.5l7-7a2.1 2.1 0 0 1 3 0l3 3a2.1 2.1 0 0 1 0 3L11 20H8l-2.5-2.5a2.1 2.1 0 0 1 0-3z"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    grid: '<path d="M4 4h16v16H4zM4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
    home: '<path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1v-9z"/>',
    shirt: '<path d="M8 3L3 6l2.5 4L8 9v12h8V9l2.5 1L21 6l-5-3a4 4 0 0 1-8 0z"/>',
    speaker: '<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  };
  const ICON_FILLED = {
    star: '<path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.2 1.2-6.5L2.5 9.5l6.6-.9L12 2.6z"/>',
    coin: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 3.2a6.8 6.8 0 1 1 0 13.6 6.8 6.8 0 0 1 0-13.6zM12 8l1.2 2.5 2.8.4-2 2 .5 2.8L12 14.3l-2.5 1.4.5-2.8-2-2 2.8-.4L12 8z"/>',
    flame: '<path d="M12 2c.7 3.3-1.4 4.7-3 6.6C7.6 10.3 6.5 12 6.5 14.4A5.5 5.5 0 0 0 12 20.5a5.5 5.5 0 0 0 5.5-5.6c0-2.1-1-3.5-2.1-4.7-.4 1 .1 2.4-.9 3C14.7 9.1 14.3 4.6 12 2z"/>',
  };
  const ico = (name, size, cls) => ICON_FILLED[name]
    ? `<svg class="ico ${cls || ''}" width="${size || 20}" height="${size || 20}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ICON_FILLED[name]}</svg>`
    : `<svg class="ico ${cls || ''}" width="${size || 20}" height="${size || 20}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name]}</svg>`;
  const backBtn = (label) => `<button class="back" id="back">${ico('back', 18)}<span>${label}</span></button>`;
  const pageHead = (tile, title, sub, color) => `<header class="pagehead" style="--c:${color}"><span class="tile big">${tile}</span><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div></header>`;
  /* A long explanation folded away behind a "How does this work?" toggle (a native <details>, so the keyboard and screen readers get it for free) */
  const how = (html) => `<details class="how"><summary>How does this work?</summary><div class="howbody">${html}</div></details>`;
  /* progress ring used on the results screens */
  const ring = (score, total) => {
    const C = 2 * Math.PI * 52, p = total ? score / total : 0;
    return `<div class="ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="ring-track" cx="60" cy="60" r="52"/><circle class="ring-fill" cx="60" cy="60" r="52" transform="rotate(-90 60 60)" style="stroke-dasharray:${C.toFixed(1)};stroke-dashoffset:${(C * (1 - p)).toFixed(1)};--full:${C.toFixed(1)}"/></svg><div class="score">${score} / ${total}</div></div>`;
  };


  /* ---------- SIDEBAR ---------- */
  const navEl = document.getElementById('nav'), shellEl = document.getElementById('shell');
  let lastNav = '';
  let topicsOpen = false; // the Topics group in the sidebar: closed to start with, opens when she goes into a topic
  const goMixed = () => start('Mixed practice', ALL);
  const goWeak = () => {
    const pool = weakPool();
    if (!pool.length) { alert('No weak spots yet! Do some practice in a few topics first and this will find the tricky ones.'); return; }
    start('Weak spots', pool);
  };
  /* A mix of skills due for review, weak spots and this term's work */
  /* Today's practice opens on a short preview (what and why), and Start begins the round with that same mix */
  const goToday = () => {
    const mix = Rv.plan({ skills: store.skills, today: today(), termSkills: termSkills().length ? termSkills() : ALL, weak: weakPool(), all: ALL });
    todayView(mix);
  };
  function todayView(mix) {
    stopMtc(); DG = null;
    screen = { name: 'today' };
    if (!mix.plan.length) { start("Today's practice", ALL); return; }
    const items = Rv.preview(mix, (id) => HX.lastPracticed(store.hist, id), today()), hasTerm = termSkills().length > 0;
    const total = mix.plan.length, back = WIN.back(store.wins, today()).slice(0, 2), pairDue = PAIRS.dueNow(store.pairs, today());
    set(`
      ${pageHead(ico('history', 26), "Today's practice", 'Here is what you will practise today, and why.', '#0ea5e9')}
      ${back.map((b) => `<section class="panel winback" data-back="${b.id}"><div><h2 class="ptitle">${ico('history', 16, 'inline')} ${esc(SK[b.id].skill.name)}</h2>
        <p>You showed you've got this. Can you still do it on your own? Five questions, no hints.</p></div>
        <button class="btn" data-win="${b.id}">Check it still sticks${ico('arrow', 18)}</button></section>`).join('')}
      ${pairDue ? `<section class="panel winback" id="pairBack"><div><h2 class="ptitle">${ico('shuffle', 16, 'inline')} Fact and story</h2>
        <p>A ${pairDue.op === '÷' ? 'sharing' : 'groups'} story was tricky a few days ago. Here it is again with new numbers. Choose the operation first.</p></div>
        <button class="btn" id="pairBackGo">Try it${ico('arrow', 18)}</button></section>` : ''}
      <section class="panel" id="todayPlan"><h2 class="ptitle">${plural(total, 'question')}</h2>
        <ul class="planlist">${items.map((it) => { const t = SK[it.id].topic; return `<li class="planitem ${it.kind}" data-skill="${it.id}" style="--c:${t.color}">
          <span class="rungicon" aria-hidden="true">${t.icon}</span>
          <span class="rungtext"><b>${esc(SK[it.id].skill.name)}</b><small>${esc(Rv.reason(it, hasTerm))}</small></span>
          <span class="planq">${plural(it.n, 'question')}</span></li>`; }).join('')}</ul></section>
      <div class="cta-row"><button class="btn big" id="todayStart">Start${ico('arrow', 18)}</button> <button class="btn ghost" id="todayBack">Back</button></div>`);
    onAll('[data-win]', 'click', (el) => winStart(el.dataset.win));
    on('#pairBackGo', 'click', () => pairStart());
    on('#todayStart', 'click', () => start("Today's practice", Array.from(new Set(mix.plan)), { plan: mix.plan, reviewIds: mix.reviewIds }));
    on('#todayBack', 'click', home);
  }
  const goTerm = () => start(SC.terms[currentTerm()].label, termSkills(), { term: true });

  function activeNav() {
    switch (screen.name) {
      case 'home': return 'home';
      case 'topic': return 'topic:' + screen.id;
      case 'tables': case 'tables-results': case 'mtc': case 'mtc-results': return 'tables';
      case 'fluency': case 'fluency-results': return 'fluency';
      case 'papers': return 'papers';
      case 'paper-results': return screen.win ? 'topic:' + screen.topic : screen.cp ? 'path' : 'papers';
      case 'path': return 'path';
      case 'today': return 'today';
      case 'diag': case 'diag-results': case 'lesson': return 'diag';
      case 'trophies': return 'trophies';
      case 'shop': return 'shop';
      case 'parent': case 'week': return 'parent';
      default: return null;
    }
  }
  function navHTML() {
    const act = activeNav(), term = currentTerm(), dueCount = Rv.due(store.skills, today()).length;
    // Tooltips are drawn by the code below (not the browser's title): o.tip is the extra line, shown in the menu's full mode
    // and in the icon-only mode, where the label is hidden and aria-label keeps the name for a screen reader
    let tipN = 0;
    const item = (key, go, icon, label, o) => {
      o = o || {};
      const id = 'navd' + (++tipN);
      // a count or a coin balance sits beside the label, so its description joins the accessible name (which must contain every
      // word shown) instead of being a hidden extra that would repeat the number
      const named = !!o.count || o.coins != null;
      return `<button class="nitem${act === key ? ' on' : ''}${o.dim ? ' dim' : ''}${o.sub ? ' sub' : ''}" ${go} aria-label="${named ? `${label}, ${esc(o.tip || (o.count != null ? o.count : o.coins))}` : label}" data-tip-label="${label}"${o.tip ? ` data-tip="${esc(o.tip)}"${named ? '' : ` aria-describedby="${id}"`}` : ''}${act === key ? ' aria-current="page"' : ''}>
        <span class="nico${o.emoji ? ' emoji' : ''}"${o.color ? ` style="--c:${o.color}"` : ''}>${icon}</span><span class="nlabel">${label}</span> ${o.dot ? '<span class="ndot"></span>' : ''}${o.count ? `<span class="ncount">${o.count}</span>` : ''}${o.coins != null ? `<span class="ncoins">${ico('coin', 13)}${o.coins}</span>` : ''}${o.tip && !named ? `<span class="vh" id="${id}">${esc(o.tip)}</span>` : ''}</button>`;
    };
    const streak = RW.dayStreak(store.days, new Date());
    const nm = store.name ? esc(store.name) : 'Practising';
    return `
      <div class="sbrand"><span class="brand"><span class="logo" aria-hidden="true"><i>+</i><i>−</i><i>×</i><i>÷</i></span><span class="nlabel">Year 4 Maths</span></span>
        <span class="sbtools">${(() => { const dark = TH.resolved() === 'dark', tip = dark ? 'Switch to light mode' : 'Switch to dark mode'; return `<button class="sbtoggle" data-act="theme" aria-label="${tip}" data-tip="${tip}">${ico(dark ? 'sun' : 'moon', 18)}</button>`; })()}
        <button class="sbtoggle" id="navToggle" aria-label="${prefs.navCollapsed ? 'Expand menu' : 'Collapse menu'}" data-tip="${prefs.navCollapsed ? 'Expand menu' : 'Collapse menu'}">${ico(prefs.navCollapsed ? 'next' : 'back', 18)}</button></span></div>
      <div class="snav">
        ${item('home', 'data-go="home"', ico('home', 18), 'Home')}
        ${item('path', 'data-go="path"', ico('flag', 18), 'My path')}
        <div class="ngroup">Practise</div>
        ${item('today', 'data-go="today"', ico('history', 18), "Today's practice", { count: dueCount, tip: dueCount ? dueCount + ' skill' + (dueCount === 1 ? '' : 's') + ' to review' : '' })}
        ${item('diag', 'data-go="diag"', ico('search', 18), 'Find my gaps')}
        ${term ? item('term', 'data-go="term"', ico('pin', 18), 'This term', { tip: SC.terms[term].label + ' topics' }) : ''}
        ${item('mixed', 'data-go="mixed"', ico('shuffle', 18), 'Mixed practice')}
        ${item('weak', 'data-go="weak"', ico('target', 18), 'Weak spots', hasWeakData() ? {} : { dim: true, tip: 'Unlocks after a few rounds' })}
        ${item('tables', 'data-go="tables"', ico('clock', 18), 'Times tables')}
        ${item('fluency', 'data-go="fluency"', ico('play', 18), 'Quick facts')}
        ${item('papers', 'data-go="papers"', ico('pencil', 18), 'Practice papers')}
        <div class="ngroup">Browse</div>
        <button class="nitem${act && act.indexOf('topic:') === 0 && !topicsOpen ? ' on-soft' : ''}" data-act="topics" aria-expanded="${topicsOpen}" aria-controls="navTopics" aria-label="Topics" data-tip-label="Topics"${term && !topicsOpen ? ' data-tip="Some are taught this term" aria-describedby="navdTopics"' : ''}>
          <span class="nico">${ico('grid', 18)}</span><span class="nlabel">Topics</span>${term && !topicsOpen ? '<span class="ndot"></span><span class="vh" id="navdTopics">Some are taught this term</span>' : ''}<span class="nchev${topicsOpen ? ' open' : ''}">${ico('chev', 16)}</span></button>
        ${topicsOpen ? `<div class="nsub" id="navTopics">${M.topics.map((t) => item('topic:' + t.id, `data-topic="${t.id}"`, t.icon, esc(t.title), { emoji: true, sub: true, color: t.color, dot: !!term && t.skills.some((k) => inTerm(k.id)), tip: term && t.skills.some((k) => inTerm(k.id)) ? 'Taught this term' : '' })).join('')}</div>` : ''}
      </div>
      <div class="nfoot">
        ${item('shop', 'data-go="shop"', ico('shirt', 18), 'My character', { coins: store.coins, tip: store.coins + (store.coins === 1 ? ' coin' : ' coins') })}
        ${item('trophies', 'data-go="trophies"', ico('trophy', 18), 'Trophies')}
        ${item('parent', 'data-go="parent"', ico('user', 18), 'Parent view')}
        <button class="nme" data-go="profiles" aria-label="${nm}, ${plural(store.stars, 'star')}, ${streak} day streak, ${rankNow().name} rank. Switch learner" data-tip-label="${nm}" data-tip="Switch learner"><span class="avatar" aria-hidden="true"${store.name ? ` data-i="${esc(store.name.trim().charAt(0).toUpperCase())}"` : ''}>${store.name ? '' : ico('user', 16)}</span>
          <span class="nlabel nmeta"><b data-rk="${esc(rankNow().name)}">${nm}</b> <small>${plural(store.stars, 'star')} <span class="sep"></span>${streak} day streak</small></span></button>
      </div>`;
  }
  function closeDrawer() { shellEl.classList.remove('open'); const b = document.getElementById('menuBtn'); if (b) b.setAttribute('aria-expanded', 'false'); }
  /* Redraw the menu in place (used for folding/unfolding), keeping keyboard focus on the same control */
  function renderNav() {
    shellEl.classList.toggle('collapsed', !!prefs.navCollapsed);
    const html = navHTML();
    if (html === lastNav) return;
    hideTip();
    const f = document.activeElement;
    let sel = null;
    if (f && navEl.contains(f)) {
      if (f.id) sel = '#' + f.id;
      else if (f.dataset.act) sel = `[data-act="${f.dataset.act}"]`;
      else if (f.dataset.go) sel = `[data-go="${f.dataset.go}"]`;
      else if (f.dataset.topic) sel = `[data-topic="${f.dataset.topic}"]`;
    }
    navEl.innerHTML = html; lastNav = html;
    if (sel) { const again = navEl.querySelector(sel); if (again) again.focus(); }
  }
  /* Called after every screen render: hides the sidebar during a round, closes the phone drawer, and refreshes the menu */
  function syncShell() {
    shellEl.classList.toggle('focus', screen.name === 'play' || screen.name === 'lesson');
    closeDrawer();
    renderNav();
  }
  /* ---------- Tooltips ----------
     The browser's own title tooltips look like the operating system, wait a second, and repeat what is already on screen.
     This is a small themed pill instead. Put data-tip="text" on any element. On mouse hover and keyboard focus (never touch)
     it appears beside a sidebar item and below (or above, near the bottom) anything else. A sidebar item also has a
     data-tip-label: in the icon-only menu, where the label is hidden, the pill names it and adds the data-tip line; in the full
     menu it only shows where there is a data-tip line. Where a tip adds something a screen reader would miss, the element also
     has aria-description or aria-describedby. The pill lives on <body> (the menu clips its contents) and is placed from the
     element's rectangle. */
  const tipEl = document.createElement('div');
  tipEl.className = 'tip'; tipEl.id = 'tip'; tipEl.setAttribute('role', 'tooltip');
  document.body.appendChild(tipEl);
  let tipFor = null, tipPending = null, tipTimer = 0, tipLastShown = 0;
  const TIP_SEL = '[data-tip], [data-tip-label]';
  const iconOnly = () => shellEl.classList.contains('collapsed') && window.matchMedia('(min-width: 900px)').matches;
  function tipLines(el) {
    const label = el.dataset.tipLabel, extra = el.dataset.tip || '';
    if (label == null) return [extra, ''];        // anywhere else: just the text
    return iconOnly() ? [label, extra] : [extra, '']; // a sidebar item
  }
  function hideTip() { clearTimeout(tipTimer); tipFor = tipPending = null; tipEl.classList.remove('on'); }
  function showTip(el) {
    const [main, sub] = tipLines(el);
    if (!main || !el.isConnected) { hideTip(); return; }
    tipFor = el;
    tipEl.innerHTML = sub ? `<b>${esc(main)}</b><span>${esc(sub)}</span>` : `<b>${esc(main)}</b>`;
    const r = el.getBoundingClientRect(), t = tipEl.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight, gap = 10;
    let side, left, top;
    if (el.closest('#nav')) { // beside a sidebar item
      side = 'r'; left = r.right + gap; top = Math.min(Math.max(r.top + r.height / 2 - t.height / 2, 8), vh - t.height - 8);
    } else {                  // below it, or above if there is no room
      side = r.bottom + gap + t.height <= vh - 8 ? 'b' : 'a';
      left = Math.min(Math.max(r.left + r.width / 2 - t.width / 2, 8), Math.max(8, vw - t.width - 8));
      top = side === 'b' ? r.bottom + gap : r.top - gap - t.height;
    }
    tipEl.className = 'tip on ' + side;
    tipEl.style.left = Math.round(left) + 'px';
    tipEl.style.top = Math.round(top) + 'px';
    tipEl.style.setProperty('--ax', Math.round(Math.min(Math.max(r.left + r.width / 2 - left, 14), t.width - 14)) + 'px'); // the arrow points at the middle of the element
    tipLastShown = Date.now();
  }
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const el = e.target.closest ? e.target.closest(TIP_SEL) : null;
    if (!el) { if (tipFor && !tipFor.isConnected) hideTip(); return; }
    if (el === tipFor) return;
    clearTimeout(tipTimer);
    tipPending = el;
    // the first tip waits a moment; moving along a row of them shows the next one straight away
    tipTimer = setTimeout(() => showTip(el), Date.now() - tipLastShown < 500 ? 0 : 350);
  });
  document.addEventListener('pointerout', (e) => { const el = e.target.closest ? e.target.closest(TIP_SEL) : null; if (el && !el.contains(e.relatedTarget)) { hideTip(); tipLastShown = Date.now(); } });
  document.addEventListener('focusin', (e) => { const el = e.target.closest ? e.target.closest(TIP_SEL) : null; if (el && el.matches(':focus-visible')) { clearTimeout(tipTimer); showTip(el); } });
  document.addEventListener('focusout', hideTip);
  document.addEventListener('click', hideTip, true);
  // the page scrolling moves what a tip points at, except for the sidebar, which stays put; a scrolling list inside the menu does move it
  document.addEventListener('scroll', (e) => { const cur = tipFor || tipPending; if (cur && cur.closest('#nav') && e.target === document) return; hideTip(); }, true);
  window.addEventListener('resize', hideTip);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideTip(); });
  navEl.addEventListener('click', (e) => {
    const t = e.target.closest('[data-go],[data-topic],[data-act],#navToggle');
    if (!t) return;
    if (t.dataset.act === 'topics') { topicsOpen = !topicsOpen; renderNav(); return; }
    if (t.dataset.act === 'theme') { prefs.theme = TH.resolved() === 'dark' ? 'light' : 'dark'; save(); TH.apply(prefs); return; }
    if (t.id === 'navToggle') { prefs.navCollapsed = !prefs.navCollapsed; save(); renderNav(); return; }
    closeDrawer();
    if (t.dataset.topic) { topicView(t.dataset.topic); return; }
    ({ home, today: goToday, term: goTerm, mixed: goMixed, weak: goWeak, tables: tablesView, fluency: fluencyView, papers: papersView, path: pathView, mtc: mtcHome, diag: diagHub, profiles: profilesView, trophies, shop, parent: parentView }[t.dataset.go] || home)();
  });
  $app.addEventListener('click', (e) => { if (e.target.closest('[data-shop]')) shop(); });
  document.getElementById('menuBtn').addEventListener('click', () => {
    const open = shellEl.classList.toggle('open');
    document.getElementById('menuBtn').setAttribute('aria-expanded', String(open));
  });
  document.getElementById('scrim').addEventListener('click', closeDrawer);
  /* How tall the phone's top bar is right now (0 on a laptop, where it is hidden), so anything that sticks under it knows where to sit.
     It is measured because the text-size setting changes it. */
  { const tb = document.querySelector('.topbar'), setH = () => document.documentElement.style.setProperty('--topbar-h', (tb ? tb.offsetHeight : 0) + 'px');
    setH(); if (tb && window.ResizeObserver) new ResizeObserver(setH).observe(tb); }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrawer(); });


  /* ---------- WORKINGS (a scratch pad for jotting working out) ---------- */
  const PAD = { strokes: [], tool: 'pen', color: '#172033', penSeen: false, cleared: null };
  const PAD_COLORS = [['#172033', 'Black'], ['#4263eb', 'Blue'], ['#d6452a', 'Red']];
  let padObserver = null;
  const padReset = () => { PAD.strokes = []; PAD.cleared = null; };

  /* Toggle button for the question screens */
  const workBtn = () => `<button class="btn big ghost" id="workBtn" type="button" aria-pressed="${prefs.workings ? 'true' : 'false'}" data-tip="Show or hide the workings pad" aria-description="Show or hide the workings pad">${ico('pencil', 18)}Workings</button>`;
  const workingsHTML = () => `
    <aside class="workings" aria-label="Workings pad">
      <div class="wtools">
        <span class="wtitle">Workings</span>
        <span class="wgroup" role="group" aria-label="Pen colour">${PAD_COLORS.map(([c, n]) => `<button class="swatch${PAD.tool === 'pen' && PAD.color === c ? ' on' : ''}" type="button" data-color="${c}" style="--sw:${c}" aria-label="${n} pen" data-tip="${n} pen"></button>`).join('')}</span>
        <button class="wbtn${PAD.tool === 'eraser' ? ' on' : ''}" type="button" id="padEraser" aria-label="Rubber" data-tip="Rubber">${ico('eraser', 18)}</button>
        <button class="wbtn" type="button" id="padUndo" aria-label="Undo" data-tip="Undo">${ico('undo', 18)}</button>
        <button class="wbtn" type="button" id="padClear" aria-label="Clear everything" data-tip="Clear everything">${ico('trash', 18)}</button>
        <button class="wbtn" type="button" id="padPaper" aria-label="Switch between squared and plain paper" data-tip="Squared or plain paper">${ico('grid', 18)}</button>
        <button class="wbtn wclose" type="button" id="padClose" aria-label="Hide workings" data-tip="Hide workings">${ico('close', 18)}</button>
      </div>
      <div class="wpaper ${prefs.paper === 'plain' ? 'plain' : 'grid'}"><canvas id="padCanvas" aria-label="Drawing area for your workings"></canvas></div>
      <p class="hint">Use your finger, a pen or the mouse. It clears for the next question.</p>
    </aside>`;

  /* Wire up the pad after a question screen has been rendered */
  function initPad() {
    if (padObserver) { padObserver.disconnect(); padObserver = null; }
    const cv = $app.querySelector('#padCanvas'), wrap = $app.querySelector('.qwrap');
    if (!cv || !wrap) return;
    const ctx = cv.getContext('2d');
    const box = () => cv.getBoundingClientRect();
    const setStyle = (st) => {
      ctx.globalCompositeOperation = st.tool === 'eraser' ? 'destination-out' : 'source-over';
      ctx.strokeStyle = st.color; ctx.fillStyle = st.color; ctx.lineWidth = st.w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    };
    function redraw() {
      const r = box();
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.restore();
      PAD.strokes.forEach((st) => {
        setStyle(st);
        const pts = st.pts.map((q) => [q[0] * r.width, q[1] * r.height]);
        ctx.beginPath();
        if (pts.length === 1) { ctx.arc(pts[0][0], pts[0][1], st.w / 2, 0, Math.PI * 2); ctx.fill(); return; }
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.quadraticCurveTo(pts[i - 1][0], pts[i - 1][1], (pts[i - 1][0] + pts[i][0]) / 2, (pts[i - 1][1] + pts[i][1]) / 2);
        ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
        ctx.stroke();
      });
    }
    function fit() { // match the canvas to its on-screen size (and the screen's pixel density), then repaint
      const r = box(); if (!r.width || !r.height) return;
      const d = window.devicePixelRatio || 1;
      cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      redraw();
    }
    padObserver = new ResizeObserver(fit); padObserver.observe(cv);
    fit();

    const norm = (e) => { const r = box(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
    let cur = null;
    cv.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'pen') PAD.penSeen = true;
      if (e.pointerType === 'touch' && PAD.penSeen) return; // palm rejection when a stylus is in use
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* synthetic or already released */ }
      const st = { tool: PAD.tool, color: PAD.color, w: PAD.tool === 'eraser' ? 26 : 3.2, pts: [norm(e)], id: e.pointerId };
      PAD.strokes.push(st); PAD.cleared = null; cur = st;
      const r = box(); setStyle(st); ctx.beginPath(); ctx.arc(st.pts[0][0] * r.width, st.pts[0][1] * r.height, st.w / 2, 0, Math.PI * 2); ctx.fill();
    });
    cv.addEventListener('pointermove', (e) => {
      if (!cur || e.pointerId !== cur.id) return;
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      (evs.length ? evs : [e]).forEach((ev) => {
        const p = norm(ev), prev = cur.pts[cur.pts.length - 1], r = box();
        cur.pts.push(p);
        setStyle(cur); ctx.beginPath(); ctx.moveTo(prev[0] * r.width, prev[1] * r.height); ctx.lineTo(p[0] * r.width, p[1] * r.height); ctx.stroke();
      });
    });
    const end = (e) => { if (cur && e.pointerId === cur.id) { cur = null; if (e.pointerType === 'mouse') refocus(); } };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    cv.addEventListener('contextmenu', (e) => e.preventDefault());

    const refocus = () => { const i = $app.querySelector('#a'); if (i && !i.disabled) i.focus(); };
    const mark = () => {
      $app.querySelectorAll('[data-color]').forEach((b) => b.classList.toggle('on', PAD.tool === 'pen' && b.dataset.color === PAD.color));
      const er = $app.querySelector('#padEraser'); if (er) er.classList.toggle('on', PAD.tool === 'eraser');
    };
    onAll('[data-color]', 'click', (el) => { PAD.tool = 'pen'; PAD.color = el.dataset.color; mark(); });
    on('#padEraser', 'click', () => { PAD.tool = PAD.tool === 'eraser' ? 'pen' : 'eraser'; mark(); });
    on('#padUndo', 'click', () => {
      if (PAD.strokes.length) PAD.strokes.pop();
      else if (PAD.cleared) { PAD.strokes = PAD.cleared; PAD.cleared = null; }
      redraw();
    });
    on('#padClear', 'click', () => { if (PAD.strokes.length) { PAD.cleared = PAD.strokes; PAD.strokes = []; redraw(); } });
    on('#padPaper', 'click', () => {
      prefs.paper = prefs.paper === 'plain' ? 'grid' : 'plain'; save();
      const paper = $app.querySelector('.wpaper'); paper.classList.toggle('plain', prefs.paper === 'plain'); paper.classList.toggle('grid', prefs.paper !== 'plain');
    });
    const setOpen = (open) => {
      prefs.workings = open; save();
      wrap.classList.toggle('open', open);
      const b = $app.querySelector('#workBtn'); if (b) b.setAttribute('aria-pressed', String(open));
      refocus();
    };
    on('#padClose', 'click', () => setOpen(false));
    on('#workBtn', 'click', () => setOpen(!prefs.workings));
  }

  /* ---------- REWARDS ---------- */
  /* Called when a round is finished: logs the day, awards stars and any new badges */
  function reward(ctx) {
    const key = RW.dayKey(new Date()), earnedBefore = store.earned;
    store.days[key] = (store.days[key] || 0) + 1; // turning up still counts for the day streak
    const firstToday = store.days[key] === 1;
    const n = ctx.stars != null ? ctx.stars : RW.starsFor(ctx.score, ctx.total);
    const streak = RW.dayStreak(store.days, new Date());
    // under half right earns no stars, coins or badges, so answering at random for the rewards does not pay
    if (n < 1) { save(); return { stars: 0, below: true, fresh: [], streak, coins: 0, coinParts: [] }; }
    store.stars += n;
    const fresh = RW.evaluate(store, ctx);
    // coins are for finishing a round well enough to earn a star (never per answer, so rushing does not pay)
    const coins = M.avatar.coinsFor({ stars: n, badges: fresh.length, recovered: ctx.recovered, firstToday, streak });
    M.avatar.award(store, coins.total);
    save();
    return { stars: n, fresh, streak, coins: coins.total, coinParts: coins.parts, rankUp: RK.crossed(earnedBefore, store.earned) };
  }
  const rewardHTML = (r) => r.below ? `
    ${r.streak >= 2 ? `<p><span class="chip streakchip">${ico('flame', 14)} ${r.streak} days in a row</span></p>` : ''}
    <p class="noreward"><b>No stars or coins this time.</b><br><small class="muted">Get at least half of a round right to earn them. This round still counted for your levels.</small></p>` : `
    <div class="stars" role="img" aria-label="${r.stars} out of 3 stars">${[1, 2, 3].map((i) => `<span class="star${i <= r.stars ? ' on' : ''}" style="animation-delay:${0.25 + i * 0.18}s">${ico('star', 40)}</span>`).join('')}</div>
    ${r.streak >= 2 ? `<p><span class="chip streakchip">${ico('flame', 14)} ${r.streak} days in a row</span></p>` : ''}
    <p class="coinline"><span class="chip coinchip">${ico('coin', 14)} +${r.coins} coins</span><br><small class="muted">${r.coinParts.map((x) => x.coins + ' for ' + x.label).join(' + ')}</small></p>
    ${r.fresh.map((b) => `<div class="newbadge"><span class="bi">${b.icon}</span><div><b>New badge: ${esc(b.name)}</b><br><small>${esc(b.desc)}</small></div></div>`).join('')}
    ${r.rankUp ? rankUpHTML(r.rankUp) : ''}
    ${goalResult()}
    <p><button class="btn ghost small" data-shop>${ico('shirt', 16)}${AV.goalInfo(store) && AV.goalInfo(store).ready ? 'Buy it' : 'Spend my coins'}</button></p>`;
  /* A new rank: shown once, on the results screen of the round that crossed the line */
  const rankUpHTML = (k) => `<div class="rankup" role="status"><span class="bi" aria-hidden="true">${k.icon}</span><div><b>New rank: ${esc(k.name)}!</b><br><small>${k.max ? 'You have reached the top rank.' : esc(k.next.name) + ' is next, ' + plural(k.next.at - k.at, 'coin') + ' away.'}</small></div></div>`;
  /* Where she is on the ladder: used on the home screen, Trophies and the Parent view */
  const rankNow = () => RK.forCoins(store.earned);
  const rankLine = (k) => k.max ? 'You have reached the top rank!' : plural(k.toNext, 'more coin') + ' to ' + k.next.name;
  /* A cheer for a perfect round, a new badge or a level-up. Switched off by Calm in Parent view, and by reduced motion. */
  function celebrate(rw, e) {
    if (!CE) return;
    const kind = CE.kind({ score: e.score, total: e.total, fresh: rw.fresh.length, ups: e.ups, noPerfect: e.noPerfect, rankUp: !!rw.rankUp });
    if (!kind) return;
    sfx(kind);                                                     // the sound has its own switch, apart from Calm
    if (prefs.celebrate !== 'off') CE.burst(kind);
  }
  const calendarHTML = (n) => `<div class="cal" role="img" aria-label="Days practised in the last ${n} days">${RW.recentDays(store.days, n).map((d) =>
    `<span class="calday"><i class="${d.on ? 'on' : ''}${d.today ? ' today' : ''}" data-tip="${d.key}"></i><small>${d.label}</small></span>`).join('')}</div>`;
  const badgeCount = () => Object.keys(store.badges).length;

  /* The whole ladder, her place on it marked, with what the next step needs */
  function ranksPanel() {
    const k = rankNow();
    return `<section class="panel" id="ranksPanel"><h2 class="ptitle">My rank</h2>
      <p class="rankhead"><span class="rkicon" aria-hidden="true">${k.icon}</span><span><b>${esc(k.name)}</b> <span class="muted">· rank ${k.n} of ${RK.RANKS.length}</span><br><small class="muted">${esc(rankLine(k))}</small></span></p>
      <div class="meter" role="img" aria-label="${k.max ? 'Top rank reached' : k.pct + ' percent of the way to ' + esc(k.next.name)}"><i style="width:${k.pct}%"></i></div>
      <ol class="ranks">${RK.RANKS.map((r) => `<li class="${r.n < k.n ? 'done' : r.n === k.n ? 'now' : ''}"${r.n === k.n ? ' aria-current="step"' : ''}><span class="rkicon" aria-hidden="true">${r.n <= k.n ? r.icon : ico('lock', 18)}</span><b>${esc(r.name)}</b><small>${r.at ? r.at + ' coins' : 'where you start'}</small></li>`).join('')}</ol>
      ${how('<p>Your rank goes up as you earn coins, and coins are earned for finishing rounds well (never for a single answer). Spending coins in the shop does not lower your rank.</p>')}</section>`;
  }
  function trophies() {
    stopMtc();
    screen = { name: 'trophies' };
    const streak = RW.dayStreak(store.days, new Date());
    set(`
      ${backBtn('Back')}
      ${pageHead('🏆', 'My trophies', `${plural(store.stars, 'star')} · ${streak} day${streak === 1 ? '' : 's'} in a row · ${badgeCount()} of ${RW.BADGES.length} badges`, '#f59f00')}
      ${ranksPanel()}
      <section class="panel"><h2 class="ptitle">Last 14 days</h2>${calendarHTML(14)}
        <p class="hint">A filled circle means you practised that day. Even one round counts!</p></section>
      <section class="panel"><h2 class="ptitle">Badges</h2><div class="trophy-grid">${RW.BADGES.map((b) => {
        const got = store.badges[b.id];
        return `<div class="trophy${got ? ' got' : ''}"><span class="bi">${got ? b.icon : ico('lock', 26)}</span><b>${esc(b.name)}</b><small>${esc(b.desc)}</small>${got ? `<small class="when">${new Date(got).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</small>` : ''}</div>`;
      }).join('')}</div></section>`);
    on('#back', 'click', home);
  }

  /* ---------- MY CHARACTER (the shop) ---------- */
  const AV = M.avatar;
  let shopUI = { tab: 'hat', pick: null, msg: '', first: false };
  const coinAmt = (n) => `<span class="coinamt">${ico('coin', 15)}<b>${n}</b></span>`;
  /* ---------- saving goal: one thing to save up for, with a bar (see A.setGoal in js/avatar.js) ---------- */
  const goalWords = (g) => g.ready ? 'You have enough to buy it!' : plural(g.need, 'more coin') + ' to go';
  /* In the shop: what she is saving for, how far along, and a way in (or out) */
  function goalCard() {
    const g = AV.goalInfo(store);
    if (!g) return '';
    const thumb = JSON.parse(JSON.stringify(store.avatar)); thumb.worn[g.item.slot] = g.item.id;
    return `<div class="goalcard" id="goalCard"><span class="thumb" aria-hidden="true">${AV.render(thumb, { crop: g.item.slot, hidden: true })}</span>
      <div class="gbody"><p class="gname"><b>Saving for: ${esc(g.item.name)}</b></p>
        <p class="gnum">${g.have} of ${g.price} coins · ${goalWords(g)}</p>
        <div class="meter" aria-hidden="true"><i style="width:${g.pct}%"></i></div></div>
      <button type="button" class="btn ghost small" id="goalSee">See it</button></div>`;
  }
  /* On the home screen: the same, as one tap into the shop at that item */
  function goalBar() {
    const g = AV.goalInfo(store);
    if (!g) return '';
    return `<button type="button" class="goalbar" id="goalGo"><span class="gico" aria-hidden="true">${ico('target', 22)}</span>
      <span class="gbody"><span class="gname"><b>Saving for: ${esc(g.item.name)}</b> <span class="gnum">${g.have} of ${g.price} coins</span></span>
        <span class="meter" aria-hidden="true"><i style="width:${g.pct}%"></i></span></span></button>`;
  }
  /* On the results screen, right under the coins she has just earned */
  const goalResult = () => { const g = AV.goalInfo(store); return g ? `<p class="goalline" id="goalResult">${ico('target', 15)} ${g.ready ? `You have enough for the <b>${esc(g.item.name)}</b>!` : `<b>${plural(g.need, 'coin')}</b> to go for the <b>${esc(g.item.name)}</b>.`}</p>` : ''; };
  /* opts.first: she has just entered her name, so make the character before anything else (just the free "Me" look, and a way to skip) */
  function shop(opts) {
    stopMtc();
    screen = { name: 'shop' };
    shopUI.pick = null; shopUI.msg = '';
    shopUI.first = !!(opts && opts.first);
    if (shopUI.first) shopUI.tab = 'me';
    const want = opts && opts.pick ? AV.item(opts.pick) : null; // from her saving goal: open on that item
    if (want) { shopUI.tab = AV.tabFor(want); shopUI.pick = want.id; }
    set(shopUI.first ? `
      ${pageHead(ico('shirt', 26), 'Make your character', 'Pick how you look. You can change it any time.', '#f59f00')}
      <div id="shopRoot"></div>
      <div class="cta-row charcta"><button class="btn big good" id="charStart">${ico('play', 18)}Start practising</button><button class="link" id="charSkip">Skip</button></div>` : `
      ${backBtn('Back')}
      ${pageHead(ico('shirt', 26), 'My character', 'Earn coins, then spend them here.', '#f59f00')}
      <div id="shopRoot"></div>`);
    on('#back', 'click', home);
    on('#charStart', 'click', home);
    on('#charSkip', 'click', home);
    const root = $app.querySelector('#shopRoot');
    root.addEventListener('click', (e) => {
      const t = e.target.closest('[data-tab],[data-item],[data-skin],[data-hair],[data-style],[data-face],[data-body],#shopBuy,#shopWear,#shopOff,#shopGoal,#shopGoalStop,#goalSee');
      if (!t) return;
      if (t.dataset.tab) { shopUI.tab = t.dataset.tab; shopUI.pick = null; shopUI.msg = ''; paintShop(`[data-tab="${t.dataset.tab}"]`); return; }
      if (t.dataset.item) { shopUI.pick = shopUI.pick === t.dataset.item ? null : t.dataset.item; shopUI.msg = ''; paintShop(`[data-item="${t.dataset.item}"]`); return; }
      const lk = ['skin', 'hair', 'style', 'face', 'body'].filter((k) => t.dataset[k] !== undefined)[0];
      if (lk) { store.avatar.look[lk] = Number(t.dataset[lk]); save(); paintShop(`[data-${lk}="${t.dataset[lk]}"]`); return; }
      const it = AV.item(shopUI.pick);
      if (t.id === 'shopBuy' && it) {
        const r = AV.buy(store, it.id);
        shopUI.msg = r.ok ? (it.slot === 'pet' ? `Bought! ${it.name} is now with you.` : `Bought! You are now wearing the ${it.name}.`) : r.reason === 'short' ? `You need ${r.need} more coins for that.` : '';
        shopUI.pick = null; save(); renderNav(); paintShop(`[data-item="${it.id}"]`);
      } else if (t.id === 'shopWear' && it) {
        AV.wear(store, it.id); shopUI.msg = it.slot === 'pet' ? `${it.name} is with you.` : `You are wearing the ${it.name}.`; shopUI.pick = null; save(); paintShop(`[data-item="${it.id}"]`);
      } else if (t.id === 'shopGoal' && it) {
        AV.setGoal(store, it.id); shopUI.msg = `Saving up for the ${it.name}.`; shopUI.pick = null; save(); paintShop(`[data-item="${it.id}"]`);
      } else if (t.id === 'shopGoalStop') {
        AV.clearGoal(store); shopUI.msg = 'Stopped saving for that.'; shopUI.pick = null; save(); paintShop(`[data-tab="${shopUI.tab}"]`);
      } else if (t.id === 'goalSee') {
        const g = AV.goalInfo(store); if (g) { shopUI.tab = AV.tabFor(g.item); shopUI.pick = g.item.id; shopUI.msg = ''; paintShop(`[data-item="${g.item.id}"]`); }
      } else if (t.id === 'shopOff') {
        const slot = it ? it.slot : shopUI.tab; AV.takeOff(store, slot); shopUI.msg = slot === 'pet' ? 'Your pet has gone home for now.' : 'Taken off.'; shopUI.pick = null; save(); paintShop(`[data-tab="${slot}"]`);
      }
    });
    paintShop();
  }
  function paintShop(focusSel) {
    const root = $app.querySelector('#shopRoot');
    if (!root) return;
    const av = store.avatar, tab = shopUI.tab, pick = AV.item(shopUI.pick);
    const copy = (o) => JSON.parse(JSON.stringify(o));
    const view = copy(av);
    if (pick) view.worn[pick.slot] = pick.id;
    const tabs = AV.SLOTS.concat([{ id: 'season', label: 'Seasonal', icon: '🎃' }, { id: 'me', label: 'Me', icon: '🙂' }]);
    // what the try-on bar says
    let act;
    if (pick) {
      const owned = AV.owns(av, pick.id), on = av.worn[pick.slot] === pick.id, need = pick.price - store.coins;
      act = `<p><b>${esc(pick.name)}</b>${owned ? '' : ' · ' + coinAmt(pick.price)}</p>` + (on
        ? `<p class="muted">${pick.slot === 'pet' ? 'This pet is with you.' : 'You are wearing this.'}</p>${AV.slot(pick.slot).optional ? `<button class="btn ghost" id="shopOff">${pick.slot === 'pet' ? 'Send it home' : 'Take it off'}</button>` : ''}`
        : owned ? `<button class="btn good" id="shopWear">${pick.slot === 'pet' ? 'Bring it along' : 'Wear it'}</button>`
        : need <= 0 ? `<p class="muted">Just trying it on. Happy with it?</p><button class="btn good" id="shopBuy">Buy for ${pick.price} coins</button>`
        : av.goal === pick.id ? `<p class="muted">You are saving up for this. You need <b>${need}</b> more coin${need === 1 ? '' : 's'}.</p><button class="link" id="shopGoalStop">Stop saving for this</button>`
        : `<p class="muted">Just trying it on. You need <b>${need}</b> more coin${need === 1 ? '' : 's'}: finish a round to earn some.</p><button class="btn ghost" id="shopGoal">${ico('target', 18)}Save up for this</button>`);
    } else if (shopUI.msg) {
      act = `<p class="boughtmsg"><b>${esc(shopUI.msg)}</b></p>`;
    } else {
      act = tab === 'me' ? '<p class="muted">Mix it however you like. It is free.</p>' : '<p class="muted">Tap something to try it on. You only spend coins when you press Buy.</p>';
    }
    // what is on offer
    let body;
    if (tab === 'me') {
      // her look: free, and not labelled boy or girl. Thumbnails show each option on her own character
      const opt = (key, i, name, crop, tweak) => {
        const t = copy(av); t.look[key] = i; if (tweak) tweak(t);
        return `<button class="shopitem${av.look[key] === i ? ' wearing' : ''}" data-${key}="${i}" aria-pressed="${av.look[key] === i}"><span class="thumb">${AV.render(t, { crop, hidden: true })}</span><b>${name}</b></button>`;
      };
      const bare = (t) => { t.worn.hat = null; t.worn.glasses = null; };
      const sw = (key, list, word) => `<div class="swatchrow"><span class="swlabel">${word}</span>${list.map((c, i) => `<button class="swatch${av.look[key] === i ? ' on' : ''}" data-${key}="${i}" style="--sw:${c[0]}" aria-label="${c[1]} ${word.toLowerCase()}" aria-pressed="${av.look[key] === i}"></button>`).join('')}</div>`;
      body = `<h3 class="melabel">Hairstyle</h3><div class="shopgrid small">${AV.STYLES.map((n, i) => opt('style', i, n, 'head', bare)).join('')}</div>
        ${sw('hair', AV.HAIR, 'Hair')}${sw('skin', AV.SKIN, 'Skin')}
        <h3 class="melabel">Face</h3><div class="shopgrid small">${AV.FACES.map((n, i) => opt('face', i, n, 'head', bare)).join('')}</div>
        <h3 class="melabel">Body shape</h3><div class="shopgrid small">${AV.BODIES.map((n, i) => opt('body', i, n, 'full', bare)).join('')}</div>`;
    } else {
      const itemBtn = (it) => {
        const owned = AV.owns(av, it.id), wearing = av.worn[it.slot] === it.id, trying = shopUI.pick === it.id;
        const thumb = copy(av); thumb.worn[it.slot] = it.id;
        return `<button class="shopitem${wearing ? ' wearing' : owned ? ' owned' : ''}${trying ? ' trying' : ''}" data-item="${it.id}" aria-pressed="${trying}">
          <span class="thumb">${AV.render(thumb, { crop: it.slot, hidden: true })}</span><b>${esc(it.name)}</b>
          <small>${wearing ? (it.slot === 'pet' ? '✓ With you' : '✓ Wearing') : owned ? 'Yours' : coinAmt(it.price)}</small></button>`;
      };
      if (tab === 'season') {
        // everything is for sale all year; the seasons that are on now come first, with a label
        const now = new Date(), live = AV.SEASONS.filter((x) => AV.inSeason(x.id, now)), rest = AV.SEASONS.filter((x) => !AV.inSeason(x.id, now));
        body = `<p class="hint seasonhint">Everything here is for sale all year. The things for the time of year are at the top.</p>` + live.concat(rest).map((x) => `<h3 class="melabel season"><span aria-hidden="true">${x.icon}</span> ${x.label}${live.includes(x) ? ' <span class="seasonnow">In season now</span>' : ''}</h3>
          <div class="shopgrid">${AV.seasonal().filter((it) => it.season === x.id).map(itemBtn).join('')}</div>`).join('');
      } else if (tab === 'bg') {
        // whole rooms are backgrounds too, so they are sold here, under their own heading
        const all = AV.itemsFor('bg', av);
        body = `<div class="shopgrid">${all.filter((it) => !it.room).map(itemBtn).join('')}</div>
          <h3 class="melabel season">Rooms</h3><p class="hint seasonhint">A whole room to stand in, instead of the sky.</p>
          <div class="shopgrid">${all.filter((it) => it.room).map(itemBtn).join('')}</div>`;
      } else body = `<div class="shopgrid">${AV.itemsFor(tab, av).map(itemBtn).join('')}</div>`;
    }
    root.innerHTML = `
      <section class="panel shop">
        <div class="shoptop">
          <div class="shopview">${AV.render(view, pick ? { label: pick.slot === 'pet' ? 'Your character, with a ' + pick.name.toLowerCase() + ' to try' : 'Your character, trying on the ' + pick.name } : {})}</div>
          <div class="shopside">
            ${shopUI.first ? '' : `<p class="bank">${ico('coin', 22)}<b>${store.coins}</b> coin${store.coins === 1 ? '' : 's'}</p>`}
            <div class="shopact" aria-live="polite">${act}</div>
          </div>
        </div>
        ${shopUI.first ? '' : goalCard()}
        ${shopUI.first ? '' : `<div class="shoptabs" role="group" aria-label="What to change">${tabs.map((s) => `<button class="shoptab${s.id === tab ? ' on' : ''}" data-tab="${s.id}" aria-pressed="${s.id === tab}"><span aria-hidden="true">${s.icon}</span>${s.label}</button>`).join('')}</div>`}
        ${body}
      </section>
      ${shopUI.first ? '' : '<p class="hint">Finish a round to earn coins.</p>'}`;
    if (focusSel) { const f = root.querySelector(focusSel); if (f) f.focus({ preventScroll: true }); }
  }
  /* The parent's view of coins: one line (earned, spent, saved), with the reasoning behind a toggle */
  function coinsLine() {
    return `<div class="panel" id="coinsPanel"><h2 class="ptitle">Coins</h2>
      <p><b>${store.earned}</b> coins earned · <b>${AV.spent(store.avatar)}</b> spent in the shop · <b>${store.coins}</b> saved</p>
      ${AV.goalInfo(store) ? `<p id="goalLine">Saving for: <b>${esc(AV.goalInfo(store).item.name)}</b> (${AV.goalInfo(store).have} of ${AV.goalInfo(store).price} coins)</p>` : ''}
      <p id="rankLine">Rank: <b>${esc(rankNow().name)}</b> (${rankNow().n} of ${RK.RANKS.length})${rankNow().max ? '' : '. ' + esc(rankLine(rankNow())) + '.'}</p>
      ${how('<p>Her rank (Spark up to Legend) goes up with the coins earned in total, so spending coins never lowers it. It is different from a skill\'s Level 1 to 3, which is how hard its questions are.</p><p>Coins are earned for finishing a round (more for more stars, plus small bonuses for a new badge, bouncing back and practising days in a row), never per answer, so rushing or guessing earns nothing extra. They never change the questions or her level.</p>' + COUNTS_POINTER)}</div>`;
  }
  /* What counts: the rules for stars, levels, days and labels in one place, in plain words. Static text, nothing saved.
   * Each statement is tied to the real behaviour by tests/browser/specs/counts.js, so change them together. */
  const COUNTS_POINTER = '<p>What counts for stars, levels and days is in one place: see What counts on the Progress tab.</p>';
  const COUNTS_ROWS = [
    ['Stars, coins and badges', 'Only when a round or check is finished with at least half right: 1 star for half right or better, 2 for 7 in 10 or better, 3 for 9 in 10 or better. Under half earns none, so guessing does not pay. A finished check-up (Find my gaps) always earns stars.'],
    ['Levels', 'Practice rounds move a skill\'s level after every first-try answer, even in a round she stops: up after 4 right in a row, down after 2 wrong in her last 3. A check-up (Find my gaps) sets each skill\'s level from its result as soon as that skill is done, and you can set one yourself on the Skills tab.'],
    ['Skill stars', 'Each topic card on the home screen shows a total of stars. Each skill adds 0 to 3: 0 if she has no recorded answers on it yet, 1 at Level 1, 2 at Level 2, and 2 at Level 3 until she has 6 or more recent answers with at least 8 in 10 right, then 3. The total follows her levels, so it moves during a round, not only when it ends.'],
    ['Practice days', 'Finishing a round counts that day as a practice day, even a round with under half right. A round she stops part-way does not, except the 2-minute go, which counts when the clock runs out or she presses Finish (a 2-minute go with no answers adds none).'],
    ['Review schedule', 'Practice rounds only: the Review schedule on the Skills tab changes when a round is finished, using first tries.'],
    ['Other activities', 'Quick facts, times tables, the 2-minute go, practice papers, checkpoints, skill checks (Show you\'ve got it) and Fact and story never change a skill\'s level or the review schedule. A paper, checkpoint or skill check she stops is not marked or saved. Lessons and guided practice earn no stars, coins or day.'],
    ['Skill labels', 'The Progress journey labels each skill Strong, Secure, Getting there or Practise next. Practice decides once she has at least 5 recent answers on it; before that, her latest check-up does; with neither it says Not tried yet. On a topic page she sees New, Getting there or Got it (Got it is Secure or Strong).'],
    ['First tries and help', 'Hints, worked steps, the similar question after a mistake and guided answers are kept apart. They never move a level or a label. An answer sent back to be written differently is not counted.'],
    ['Early indication', 'In the weekly summary and the Progress journey, a figure is tagged "early indication" when it rests on few answers: fewer than 10 first tries on a skill, fewer than 20 overall, or fewer than 6 guided answers.'],
  ];
  function countsPanel() {
    return `<section class="panel" id="countsPanel"><h2 class="ptitle">What counts</h2>
      <ul class="whatlist" role="list">${COUNTS_ROWS.map(([term, text]) => `<li><b>${term}</b> ${text}</li>`).join('')}</ul></section>`;
  }

  /* ---------- the tiger: a few kind words, switched off in the Parent view's Appearance ---------- */
  /* kind: 'home' or 'results'. For the home screen o is { brandNew, streak, due }; for a round it is { score, total, noPerfect }. */
  function mascotHTML(kind, o) {
    if (!MA || prefs.mascot === 'off') return '';
    let group, pick;
    if (kind === 'home') { group = MA.homeKind(o); const day = Math.floor(Date.now() / 864e5); pick = (a) => a[day % a.length]; } // the same hello all day
    else group = MA.resultKind(o.score, o.total, o.noPerfect);
    const say = MA.say(group, o, pick);
    return `<div class="mascot ${kind}"><span class="tiger">${MA.art(say.mood)}</span><p class="bubble"><b>${MA.NAME} says:</b> ${esc(say.text)}</p></div>`;
  }

  /* ---------- HOME ---------- */
  function rankBar() {
    const k = rankNow();
    return `<section class="rankbar" aria-label="Your rank"><span class="rkicon" aria-hidden="true">${k.icon}</span>
      <div class="rkbody"><div class="rkname"><b>${esc(k.name)}</b><span class="rknext">${esc(rankLine(k))}</span></div>
        <div class="meter" role="img" aria-label="${k.max ? 'Top rank reached' : k.pct + ' percent of the way to ' + esc(k.next.name)}"><i style="width:${k.pct}%"></i></div></div></section>`;
  }
  const action = (id, icon, title, sub, color, extra) => `<button class="action${extra || ''}" id="${id}" style="--c:${color}"><span class="tile">${ico(icon, 22)}</span><span class="atext"><b>${title}</b><small>${sub}</small></span></button>`;

  function home() {
    stopMtc();
    screen = { name: 'home' };
    const nm = store.name;
    const askName = nm === null;
    const term = currentTerm();
    const showDiagCallout = D.topicsComplete(M.topics, store.diag.skills) === 0;
    const brandNew = showDiagCallout && !store.sessions.length; // nothing done yet: the check-up is the best first step, so it gets the big button
    const dueNow = Rv.due(store.skills, today());
    const cards = M.topics.map((t) => {
      const total = t.skills.length * 3;
      const got = t.skills.reduce((a, s) => a + stars(s.id), 0);
      const tried = t.skills.filter((s) => (store.skills[s.id] || {}).n).length;
      const nTerm = t.skills.filter((s) => inTerm(s.id)).length;
      return `<button class="card" data-topic="${t.id}" style="--c:${t.color}">
        ${nTerm ? `<span class="badge-term">${ico('pin', 12)}${nTerm === t.skills.length ? 'This term' : nTerm + ' of ' + t.skills.length + ' skills this term'}</span>` : ''}
        <span class="tile">${t.icon}</span><h3>${t.title}</h3>
        <div class="meter" role="img" aria-label="${got} of ${total} stars"><i style="width:${Math.round((got / total) * 100)}%"></i></div>
        <div class="cardfoot"><span>${tried ? tried + ' of ' + t.skills.length + ' started' : 'Not started'}</span><span class="mstars">${ico('star', 13)}${got}/${total}</span></div></button>`;
    }).join('');
    set(`
      ${askName ? `<form class="name-form card-form" id="nameForm"><label for="nm"><b>Who's practising today?</b></label>
        <input id="nm" maxlength="30" placeholder="Type a first name (optional)" autocomplete="off"><button class="btn" type="submit">Let's go</button>
        <button class="link" type="button" id="skipName">Skip</button></form>` : ''}
      <section class="welcome hasme"><div><h1>${nm ? 'Hi ' + esc(nm) + '!' : 'Welcome!'}</h1>
        <p>Ready to practise?</p></div>
        <button class="homeme" id="meGo" aria-label="My character: ${store.coins} coins to spend">${M.avatar.render(store.avatar, { crop: 'me', hidden: true })}<span class="coinpill">${ico('coin', 14)}${store.coins}</span></button></section>
      ${mascotHTML('home', { brandNew, streak: RW.dayStreak(store.days, new Date()), due: dueNow.length })}
      ${brandNew
        ? `<button class="hero" id="diagGo"><span class="tile">${ico('search', 30)}</span><span class="htext"><b>Find my gaps</b><small>Start here</small></span><span class="hgo" aria-hidden="true">${ico('play', 26)}</span></button>`
        : `<button class="hero" id="todayGo"><span class="tile">${ico('history', 30)}</span><span class="htext"><b>Today's practice</b><small>${dueNow.length ? plural(dueNow.length, 'skill') + ' to review' : 'A quick mix of questions'}</small></span><span class="hgo" aria-hidden="true">${ico('play', 26)}</span></button>`}
      ${pathCard()}
      ${rankBar()}
      ${goalBar()}
      <section class="rewardbar" aria-label="Your progress">
        <div class="stat"><span class="si gold">${ico('star', 20)}</span><span><b>${store.stars}</b> star${store.stars === 1 ? '' : 's'}</span></div>
        <div class="stat"><span class="si coin">${ico('coin', 20)}</span><span><b>${store.coins}</b> coins</span></div>
        <div class="stat"><span class="si fire">${ico('flame', 20)}</span><span><b>${RW.dayStreak(store.days, new Date())}</b> day streak</span></div>
        <div class="stat"><span class="si blue">${ico('trophy', 20)}</span><span><b>${badgeCount()}</b>/${RW.BADGES.length} badges</span></div>
        ${calendarHTML(7)}
      </section>
      <details class="more" id="moreWays"><summary>More ways to play</summary>
        <section class="actions-grid">
          ${term ? action('term', 'pin', 'This term', `${SC.terms[term].label} topics`, '#7950f2') : ''}
          ${brandNew ? action('todayTile', 'history', "Today's practice", 'A quick mix of questions', '#0ea5e9') : action('diagTile', 'search', 'Find my gaps', 'Short check-ups', '#7950f2')}
          ${action('mtc', 'clock', 'Times tables', 'Fill in your map', '#12a35e')}
          ${action('fluencyTile', 'play', 'Quick facts', 'Beat your best time', '#e8590c')}
          ${action('papersTile', 'pencil', 'Practice papers', 'Work up to a full paper', '#0b7285')}
          ${action('weak', 'target', 'Weak spots', hasWeakData() ? 'Extra practice where it is needed' : 'Unlocks after a few rounds', '#f76707', hasWeakData() ? '' : ' dim')}
          ${action('mixed', 'shuffle', 'Mixed practice', '10 questions from every topic', '#4263eb')}
        </section>
      </details>
      ${term ? `<p class="note">${ico('pin', 14, 'inline')} <b>${SC.terms[term].label}</b> topics are marked. <button class="link" id="termChange">Change</button></p>` : ''}
      <h2 class="section">Topics</h2>
      <div class="grid">${cards}</div>`);
    on('#meGo', 'click', () => shop());
    on('#goalGo', 'click', () => { const g = AV.goalInfo(store); shop(g ? { pick: g.item.id } : undefined); });
    on('#nameForm', 'submit', (e) => { e.preventDefault(); store.name = $app.querySelector('#nm').value.trim(); save(); shop({ first: true }); });
    on('#skipName', 'click', () => { store.name = ''; save(); shop({ first: true }); });
    on('#mixed', 'click', goMixed);
    on('#weak', 'click', goWeak);
    on('#mtc', 'click', tablesView);
    on('#fluencyTile', 'click', fluencyView);
    on('#papersTile', 'click', papersView);
    on('#pathCard', 'click', pathView);
    on('#diagGo', 'click', diagHub);
    on('#todayGo', 'click', goToday);
    on('#todayTile', 'click', goToday);
    on('#diagTile', 'click', diagHub);
    on('#term', 'click', goTerm);
    on('#termChange', 'click', () => parentView('settings'));
    onAll('.card', 'click', (el) => topicView(el.dataset.topic));
  }

  /* ---------- TOPIC ---------- */
  function topicView(id) {
    stopMtc();
    const t = M.topics.find((x) => x.id === id);
    screen = { name: 'topic', id };
    topicsOpen = true;
    set(`
      ${backBtn('All topics')}
      ${pageHead(t.icon, t.title, t.blurb, t.color)}
      <div class="cta-row"><button class="btn big" id="go">${ico('play', 18)}Start 10 questions</button>
        ${id === 'muldiv' ? `<button class="btn big good" id="mtcGo">${ico('clock', 18)}Times tables</button><button class="btn big ghost" id="pairTopic">${ico('shuffle', 18)}Fact and story</button>` : ''}</div>
      ${checkpointCard(t)}
      <section class="panel"><h2 class="ptitle">Pick a skill</h2>
        ${t.skills.some((s) => inTerm(s.id)) ? `<p class="hint" style="margin:-2px 0 6px">${ico('pin', 13, 'inline')} = taught this term</p>` : ''}
        ${t.skills.map((s) => `<div class="skill"><span class="nm">${inTerm(s.id) ? `<span class="pinmark" role="img" data-tip="Taught this term" aria-label="Taught this term">${ico('pin', 14)}</span>` : ''}${esc(s.name)}</span>${masteryTag(s.id)}${winControl(s.id)}<button class="btn ghost small" data-skill="${s.id}">Practise</button></div>`).join('')}</section>`);
    on('#back', 'click', home);
    on('#go', 'click', () => start(t.title, t.skills.map((s) => s.id)));
    on('#mtcGo', 'click', tablesView);
    on('#pairTopic', 'click', () => pairStart());
    on('#cpGo', 'click', () => checkpointStart(id));
    onAll('[data-skill]', 'click', (el) => start(SK[el.dataset.skill].skill.name, [el.dataset.skill]));
    onAll('[data-win]', 'click', (el) => winStart(el.dataset.win));
  }
  /* "Show you've got it": on a skill she has tried, a five-question check on that skill (see js/wins.js) */
  function winControl(id) {
    const s = WIN.state(store.wins, id, today()), name = esc(SK[id].skill.name);
    if (s === 'back') return `<button class="btn small" data-win="${id}" aria-label="Check that ${name} still sticks">Check it still sticks</button>`;
    if (s === 'passed' || s === 'held') return `<span class="wintag" role="img" aria-label="Skill check passed: ${name}">${ico('check', 14)}${s === 'held' ? 'Still got it' : 'Checked'}</span>`;
    if (!(store.skills[id] || {}).n) return '';
    return `<button class="btn ghost small" data-win="${id}" aria-label="Show you've got it: ${name}">Show you've got it</button>`;
  }

  /* ---------- PRACTICE ---------- */
  function start(label, pool, opts) {
    stopMtc(); DG = null;
    S = { label, pool, opts: opts || {}, i: 0, total: SESSION_LEN, results: [], streak: 0, best: 0, used: {}, seen: new Set(), changes: [], q: null, answered: false, opChoice: null, isTwin: false, offerTwin: false, supported: [], plan: (opts && opts.plan && opts.plan.length) ? opts.plan : null, reviewSet: new Set((opts && opts.reviewIds) || []) };
    if (S.plan) S.total = Math.min(SESSION_LEN, S.plan.length);
    if (opts && opts.fixed) { S.fixed = opts.fixed; S.total = opts.fixed.length; S.pairTmp = {}; S.pairLog = []; }
    nextQuestion();
  }

  function pickSkill() {
    const last = S.results.length ? S.results[S.results.length - 1].skill : null;
    let cands = S.pool;
    if (cands.length > 1) cands = cands.filter((id) => id !== last);
    const weights = cands.map((id) => {
      const r = store.skills[id], acc = r && r.recent.length ? recentAcc(r) : 0.6;
      return (1 + 2 * (1 - acc)) / (1 + 0.8 * (S.used[id] || 0));
    });
    let x = Math.random() * U.sum(weights);
    for (let i = 0; i < cands.length; i++) { x -= weights[i]; if (x <= 0) return cands[i]; }
    return cands[cands.length - 1];
  }

  function nextQuestion() {
    S.isTwin = false; S.offerTwin = false; S.opChoice = null;
    if (S.i >= S.total) return results();
    if (S.fixed) { // Fact and story: the questions are already made (see js/pairs.js)
      const q = S.fixed[S.i], id = q.pair.part === 'story' ? 'md-word' : q.pair.op === '×' ? 'md-tables' : 'md-div-facts';
      q.skill = id; q.lvl = rec(id).lvl; q.uid = newUid(); q.review = false;
      S.q = q; S.answered = false;
      drawQuestion();
      return;
    }
    let q, id, tries = 0;
    do {
      id = S.plan ? S.plan[S.i % S.plan.length] : pickSkill();
      q = SK[id].skill.gen(rec(id).lvl);
      tries++;
    } while (S.seen.has(q.prompt + (q.visual || '')) && tries < 15);
    S.seen.add(q.prompt + (q.visual || ''));
    q.skill = id; q.lvl = rec(id).lvl; q.uid = newUid(); q.review = S.reviewSet.has(id);
    S.used[id] = (S.used[id] || 0) + 1;
    S.q = q; S.answered = false;
    drawQuestion();
  }

  function inputMode(q) {
    if (q.kind === 'number' && !q.neg) return 'decimal';
    if (q.kind === 'money') return 'decimal';
    return 'text';
  }

  /* Tap-to-answer: put the number pad under the answer box where the question has one (see js/keypad.js).
     prefs.keypad is 'auto' (touch screens), 'on' or 'off', and is set in the Parent view. */
  function mountPad(q, sel) { return M.keypad ? M.keypad.mount($app.querySelector(sel || '#a'), q, prefs.keypad) : null; }

  function drawQuestion() {
    screen = { name: 'play' };
    const q = S.q, t = SK[q.skill].topic;
    const pct = Math.round((S.i / S.total) * 100);
    const hint = q.hint || (q.kind === 'fraction' ? 'Type a fraction like 3/8' : q.kind === 'time' ? 'Type the time like 4:35' : q.kind === 'coords' ? 'Type like 3,4' : '');
    const wide = ['text', 'fraction', 'time', 'coords'].includes(q.kind);
    padReset();
    set(`
      <div class="playbar">
        <button class="iconbtn" id="quit" aria-label="Stop practising">${ico('close', 20)}</button>
        <div class="progress" role="progressbar" aria-label="Questions answered in this round" aria-valuemin="0" aria-valuemax="${S.total}" aria-valuenow="${S.i}"><i style="width:${pct}%"></i></div>
        <div class="counter">${S.isTwin ? 'Similar question' : `<b>${S.i + 1}</b>/${S.total}`}</div>
        <div class="streak">${streakHTML(S.streak)}</div>
      </div>
      <div class="qwrap${prefs.workings ? ' open' : ''}">
      <div class="qcard">
        ${qhead(esc(t.title))}
        ${S.isTwin ? '<div class="twinbanner">Your turn: a similar one. Use what you just saw.</div>' : q.review ? '<div class="twinbanner revbanner">Remember this? A quick review</div>' : ''}
        <div class="prompt">${q.prompt}</div>
        ${q.visual ? `<div class="visual">${q.visual}</div>` : ''}
        ${q.op ? opStepHTML() : ''}
        <form id="ans" autocomplete="off">
          <div class="inrow">
            ${q.prefix ? `<span class="affix">${q.prefix}</span>` : ''}
            <input id="a" class="${wide ? 'wide' : ''}" type="text" inputmode="${inputMode(q)}" enterkeyhint="done"
              autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="${q.op ? 'Your answer (choose the operation first)' : 'Your answer'}"${q.op ? ' disabled' : ''}>
            ${q.suffix ? `<span class="affix">${q.suffix}</span>` : ''}
          </div>
          ${hint ? `<div class="hint">${esc(hint)}</div>` : ''}
          <div class="actions"><button class="btn big" id="check" type="submit">Check</button>${workBtn()}</div>
        </form>
        <div id="fb" role="status"></div>
        ${flagPanel()}
      </div>
      ${workingsHTML()}
      </div>`);
    initPad();
    mountPad(q);
    initListen(q);
    initFlag(() => S.q, () => ({ answered: S.answered }));
    on('#quit', 'click', () => { if (confirm('Stop this practice? Your answers so far are saved.')) { S = null; home(); } });
    on('#ans', 'submit', (e) => { e.preventDefault(); S.answered ? advance() : submitAnswer(); });
    if (q.op) {
      onAll('.opbtn', 'click', (el) => chooseOp(el.dataset.op));
      on('#opStep', 'keydown', (e) => { const sym = OPKEYS[e.key]; if (sym && e.target.classList.contains('opbtn')) { e.preventDefault(); chooseOp(sym); } });
      const first = $app.querySelector('.opbtn'); if (first) first.focus();
      return;
    }
    const input = $app.querySelector('#a');
    if (input) input.focus();
  }

  /* ---------- the operation step of a word problem: choose + − × ÷, then work it out ---------- */
  const OPNAME = { '+': 'addition', '−': 'subtraction', '×': 'multiplication', '÷': 'division' };
  const OPVERB = { '+': 'Add', '−': 'Subtract', '×': 'Multiply', '÷': 'Divide' };
  const OPKEYS = { '+': '+', '-': '−', '−': '−', '*': '×', x: '×', X: '×', '/': '÷' };
  const opStepHTML = () => `<div class="opstep" id="opStep" role="group" aria-labelledby="opLabel">
      <div class="oplabel" id="opLabel"><span class="stepno">1</span>Which operation will solve it?</div>
      <div class="opbtns">${Object.keys(OPNAME).map((o) => `<button type="button" class="opbtn" data-op="${o}" aria-label="${OPVERB[o]}">${o}</button>`).join('')}</div>
      <div id="opFb" role="status"></div></div>
    <div class="oplabel step2" id="opLabel2"><span class="stepno">2</span>Now work it out</div>`;

  /* She picks the operation first. Right: carry on. Wrong: say so, show the story as a bar model, and let her carry on
     (the calculation is still worth seeing). Either way the choice is kept so the answer can be judged in two parts. */
  function chooseOp(sym) {
    if (!S || S.answered || S.opChoice || !S.q.op) return;
    const q = S.q, ok = sym === q.op;
    S.opChoice = { chosen: sym, ok };
    $app.querySelectorAll('.opbtn').forEach((b) => {
      b.disabled = true;
      if (b.dataset.op === sym) { b.classList.add(ok ? 'ok' : 'bad'); b.setAttribute('aria-pressed', 'true'); }
      else if (b.dataset.op === q.op && !ok) b.classList.add('right');
    });
    $app.querySelector('#opFb').innerHTML = ok
      ? `<div class="opmsg ok"><b>Yes, ${OPNAME[q.op]}.</b> ${esc(q.opWhy)}</div>`
      : `<div class="opmsg bad"><b>Not quite. This one needs ${OPNAME[q.op]} (${q.op}), not ${OPNAME[sym]}.</b> ${esc(q.opWhy)}
          <div class="visual">${M.visuals.barModel(q.model)}</div><p class="hint">The picture shows the story. Now work out the answer.</p></div>`;
    const input = $app.querySelector('#a');
    input.disabled = false; input.setAttribute('aria-label', 'Your answer'); input.focus();
    const l2 = $app.querySelector('#opLabel2'); if (l2) l2.classList.add('on');
  }

  const streakHTML = (n) => (n >= 2 ? `${ico('flame', 16)}<b>${n}</b>` : '');
  const PRAISE = ['Brilliant!', 'Spot on!', 'Great work!', 'Nice one!', 'Correct!', 'Yes!', 'Superb!'];
  const TRY = ['Not quite.', 'Nearly!', 'Good try.', 'Have another look.'];

  /* An answer written in a way we cannot read (no am/pm, a wrong unit, letters in a number) is not a maths mistake. Ask her to
     look again instead of marking it wrong: twice for a format or am/pm slip, once for a unit, then it is marked as typed.
     Returns true or false, or null when she was asked to try again (the caller must stop and record nothing). */
  const NUDGES = { ampm: 2, format: 2, unit: 1 };
  function markOrNudge(q, val, input) {
    const m = M.mark(q, val);
    if (!m.retry) return m.ok;
    q.nudged = q.nudged || {};
    if ((q.nudged[m.retry] || 0) >= NUDGES[m.retry]) return false;
    q.nudged[m.retry] = (q.nudged[m.retry] || 0) + 1;
    const host = input.closest('form') || input.parentNode;
    let el = host.querySelector('.nudge');
    if (!el) {
      el = document.createElement('p'); el.className = 'nudge'; el.setAttribute('role', 'status'); host.appendChild(el);
      input.addEventListener('input', () => { el.hidden = true; });
    }
    el.hidden = false; el.textContent = '';
    setTimeout(() => { el.innerHTML = m.msg; }, 30); // after the element is in the page, so a screen reader reads it
    input.classList.add('shake'); setTimeout(() => input.classList.remove('shake'), 350); input.focus();
    return null;
  }

  function submitAnswer() {
    if (S.q.op && !S.opChoice) { const g = $app.querySelector('#opStep'); if (g) { g.classList.add('shake'); setTimeout(() => g.classList.remove('shake'), 350); } return; }
    const input = $app.querySelector('#a');
    const val = input.value.trim();
    if (!val) { input.classList.add('shake'); setTimeout(() => input.classList.remove('shake'), 350); input.focus(); return; }
    const calcOk = markOrNudge(S.q, val, input);
    if (calcOk === null) return; // asked to write it differently: nothing is recorded yet
    if (SP) SP.stop(); // quiet once she has answered
    // a question with the operation step is right first time only if both parts are: the operation, then the calculation
    const q = S.q, twin = !!S.isTwin, opOk = !q.op || S.opChoice.ok, ok = opOk && calcOk;
    S.answered = true;
    sfx(ok ? 'right' : 'wrong');
    if (twin) {
      // a supported retry: kept apart from her first-try answers, so help cannot inflate her level or score
      recordSupport(q.skill, ok);
      S.supported.push({ skill: q.skill, ok });
    } else {
      S.results.push({ skill: q.skill, ok, given: val, prompt: q.prompt, answer: M.answerHTML(q), op: q.op ? { chosen: S.opChoice.chosen, right: q.op } : null, pair: !!q.pair });
      S.streak = ok ? S.streak + 1 : 0;
      S.best = Math.max(S.best, S.streak);
      if (q.pair) recordPair(q, ok, opOk, calcOk); // a measure: it never changes a level, a skill's record or the review schedule
      else { record(q.skill, ok); if (q.op) recordOp(q.skill, opOk, calcOk); if (!ok) recordSlip(q, val); }
      S.i++;
    }
    input.disabled = true;
    const last = S.i >= S.total;
    S.offerTwin = !ok && !twin && !(q.pair && q.pair.part === 'fact');
    const worked = !ok ? M.support.worked(q) : null;
    const fb = $app.querySelector('#fb');
    let headline = twin ? (ok ? 'Yes! You have got the idea.' : 'Not quite this time.') : ok ? U.pick(PRAISE) + (S.streak >= 3 ? ' ' + S.streak + ' in a row!' : '') : U.pick(TRY);
    // say which part went wrong, kindly: it is the point of the two steps
    const opSlip = q.op && !opOk;
    if (opSlip && calcOk) headline = 'You got the answer, but not the right operation first time.';
    const opNote = q.op && opOk && !calcOk ? '<div class="opnote">You chose the right operation. It was the calculation that slipped.</div>'
      : opSlip && calcOk ? '<div class="opnote">You worked it out once the operation was shown. Next time, choose it before you start.</div>' : '';
    fb.innerHTML = `<div class="fb ${ok ? 'ok' : 'bad'}"><span class="fbicon">${ico(ok ? 'check' : 'close', 18)}</span><div>
      <strong class="t">${headline}</strong>${opNote}
      ${ok ? '' : `<div>The answer is <b>${M.answerHTML(q)}</b>.</div>`}
      ${worked ? `<div class="worked"><p class="wk-title">Let's look at it step by step</p>${worked.html}${worked.keepExplain ? `<div class="why">${q.explain || ''}</div>` : ''}</div>` : `<div class="why">${ok ? '' : (q.explain || '')}</div>`}
      ${ok && twin ? '<div class="why">That is the same idea as the one you just missed, and you did it by yourself.</div>' : ''}
      ${SP && !ok ? `<div class="fbtools">${listenHTML('fbListen', 'the explanation')}</div>` : ''}</div></div>
      <div class="actions">${S.offerTwin ? `<button class="btn big" id="twinBtn" type="button">Try a similar one${ico('arrow', 18)}</button>` : ''}
        <button class="btn big${S.offerTwin ? ' ghost' : ''}" id="next" type="button">${last ? 'See my results' : S.offerTwin ? 'Skip' : 'Next'}${S.offerTwin ? '' : ico('arrow', 18)}</button></div>`;
    wireListen($app.querySelector('#fbListen'), () => SP.readable($app.querySelector('#fb .fb > div')), 'the explanation');
    const chk = $app.querySelector('#check'); if (chk) chk.classList.add('hide');
    const next = $app.querySelector('#next'), twinBtn = $app.querySelector('#twinBtn');
    next.addEventListener('click', () => { S.offerTwin = false; nextQuestion(); });
    if (twinBtn) twinBtn.addEventListener('click', startTwin);
    setTimeout(() => (twinBtn || next).focus(), 30);
    // update progress bar + streak display
    const bar = $app.querySelector('.progress > i'); if (bar) bar.style.width = Math.round((S.i / S.total) * 100) + '%';
    const pb = $app.querySelector('.progress'); if (pb) pb.setAttribute('aria-valuenow', S.i); // keep the screen-reader value in step with the bar
    const st = $app.querySelector('.streak'); if (st) st.innerHTML = streakHTML(S.streak);
  }

  /* A similar question with the same structure, after a mistake. It does not use up one of the round's questions. */
  function startTwin() {
    const orig = S.q, info = SK[orig.skill], lvl = orig.lvl || rec(orig.skill).lvl;
    const tw = orig.pair ? PAIRS.fresh(orig.pair) : M.support.twin(info.skill, orig, lvl); // after a wrong story: a fresh one of the same kind
    tw.skill = orig.skill; tw.lvl = lvl; tw.uid = newUid();
    S.isTwin = true; S.offerTwin = false; S.opChoice = null; S.q = tw; S.answered = false;
    drawQuestion();
  }

  /* Enter after a mistake goes to the similar question; after anything else, to the next one */
  function advance() { if (!S || !S.answered) return; if (S.offerTwin) startTwin(); else nextQuestion(); }

  /* Supported retries (similar questions after a mistake) are counted separately from first tries */
  function recordSupport(id, ok) {
    const r = rec(id);
    r.sup = r.sup || { n: 0, c: 0 };
    r.sup.n++; if (ok) r.sup.c++;
    HX.support(store.hist, today(), id, ok, r.lvl);
    save();
  }

  /* Fact and story: the fact is answered first, then the story with the same numbers. Once both are in, the pair is kept. */
  function recordPair(q, ok, opOk, calcOk) {
    const p = q.pair;
    if (p.part === 'fact') { S.pairTmp[p.id] = { factOk: ok }; return; }
    const factOk = !!(S.pairTmp[p.id] && S.pairTmp[p.id].factOk);
    const e = { op: p.op, a: p.a, b: p.b, factOk, opOk, calcOk, chose: S.opChoice.chosen };
    const r = PAIRS.record(store.pairs, e, today());
    S.pairLog.push(Object.assign({ id: p.id, tpl: p.tpl }, e, r));
    save();
  }
  /* The facts she has just got right in a round of times tables or Quick facts, as [a, b] pairs (a × b), to reuse in a story */
  function pairFacts(rs) {
    const out = [], seen = new Set();
    rs.forEach((r) => {
      const q = r.q; if (!r.ok || !q) return;
      let f = null;
      if (q.op === 'div') f = [q.answer, q.b]; else if (q.op === 'mul') f = [q.a, q.b]; else if (q.a && q.b && q.answer === q.a * q.b) f = [q.a, q.b];
      if (f && f[0] >= 2 && f[1] >= 2 && !seen.has(f[0] * f[1])) { seen.add(f[0] * f[1]); out.push(f); }
    });
    return out;
  }
  function pairStart(facts) {
    const due = PAIRS.dueNow(store.pairs, today());
    start('Fact and story', ['md-tables', 'md-div-facts', 'md-word'], { fixed: PAIRS.round({ facts: facts || [], first: due ? due.op : undefined }), pairs: true });
  }
  const pairCard = (facts) => `<section class="panel" id="pairCard"><h2 class="ptitle">${ico('shuffle', 16, 'inline')} Fact and story</h2>
    <p>Try a story that uses the same numbers as a fact. Choose the operation first, then work it out. No timer.</p>
    <button class="btn" id="pairGo" data-facts="${esc(JSON.stringify((facts || []).slice(0, 6)))}">Try a story with the same numbers</button></section>`;
  const wirePair = () => on('#pairGo', 'click', (e) => { let f = []; try { f = JSON.parse(e.currentTarget.dataset.facts || '[]'); } catch (x) { f = []; } pairStart(f); });

  /* The operation step of a first try, kept apart from the answer: did she choose the right operation, and if she did,
     was the calculation right? A calculation after a wrong operation is not counted, because she had been told the
     operation by then. This explains why a word-problem skill is stuck; it does not change her level (record() does that). */
  function recordOp(id, opOk, calcOk) {
    const r = rec(id), o = r.op || (r.op = { n: 0, w: 0, cw: 0 });
    o.n++;
    if (!opOk) o.w++; else if (!calcOk) o.cw++;
    HX.operation(store.hist, today(), id, opOk, calcOk);
    save();
  }

  /* A wrong first try on column addition or subtraction: if what she typed looks like a named slip (forgot to carry, took the
     smaller digit from the larger, exchanged without reducing, or a small fact slip), keep one count. The typed answer itself is
     never kept. This explains why a column skill is stuck; it does not change her level (record() does that). */
  function recordSlip(q, typed) {
    const kind = M.support.slip(q, typed);
    if (!kind) return;
    HX.slip(store.hist, today(), q.skill, kind, rec(q.skill).lvl);
    save();
  }

  /* Update stored progress and adapt the level for this skill */
  function record(id, ok) {
    const r = rec(id), before = r.lvl;
    r.n++; if (ok) r.c++;
    r.recent.push(ok ? 1 : 0); if (r.recent.length > 10) r.recent.shift();
    r.streak = ok ? r.streak + 1 : 0;
    if (ok && r.streak >= 4 && r.lvl < 3) {
      r.lvl++; r.streak = 0;
      S.changes.push({ id, dir: 'up', lvl: r.lvl });
    } else if (!ok && r.lvl > 1 && r.recent.slice(-3).filter((x) => !x).length >= 2) {
      r.lvl--; r.streak = 0;
      S.changes.push({ id, dir: 'down', lvl: r.lvl });
    }
    HX.answer(store.hist, today(), id, ok, before, r.lvl);
    save();
  }

  /* ---------- RESULTS ---------- */
  function results() {
    const score = S.results.filter((r) => r.ok).length;
    store.sessions.push({ ts: Date.now(), label: S.label, score, total: S.total });
    if (store.sessions.length > 60) store.sessions.shift();
    save();
    askToKeepData();
    const recovered = S.supported.filter((x) => x.ok).length;
    // review schedule: only first-try answers count; an unfinished round never reaches here, so it changes nothing
    const attempts = {}; S.results.filter((r) => !r.pair).forEach((r) => { (attempts[r.skill] = attempts[r.skill] || []).push(r.ok ? 1 : 0); });
    const events = Rv.evaluate(store.skills, attempts, today());
    const longReview = events.some((e) => e.type === 'promoted' && e.from >= 2);
    const rw = reward({ kind: 'session', score, total: S.total, best: S.best, term: !!S.opts.term, recovered, longReview });
    const msg = score === S.total ? 'Perfect score!' : score >= 8 ? 'Fantastic work!' : score >= 6 ? 'Really good effort!' : score >= 4 ? 'Good try. Practice makes progress!' : 'Every go makes you better. Try again!';
    const wrong = S.results.filter((r) => !r.ok);
    const ups = S.changes.filter((c) => c.dir === 'up');
    const bySkill = {};
    S.results.forEach((r) => { (bySkill[r.skill] = bySkill[r.skill] || { ok: 0, n: 0 }); bySkill[r.skill].n++; if (r.ok) bySkill[r.skill].ok++; });
    const pool = S.pool, label = S.label, opts = S.opts, supported = S.supported.slice();
    const entered = events.filter((e) => e.type === 'entered'), checked = events.filter((e) => e.type !== 'entered');
    const total = S.total, pairLog = S.pairLog || null;
    // a round on one skill that went well is the moment to offer the check ("Show you've got it"), unless it is already passed and waiting
    const winId = pool.length === 1 && score / total >= 0.6 && ['none', 'tried', 'back'].indexOf(WIN.state(store.wins, pool[0], today())) !== -1 ? pool[0] : null;
    screen = { name: 'results' };
    set(`
      <section class="panel result">
        <div class="qmeta">${esc(label)}</div>
        ${ring(score, S.total)}
        <h2>${msg}</h2>
        ${mascotHTML('results', { score, total: S.total })}
        ${rewardHTML(rw)}
        <p class="muted">Best streak: <b>${S.best}</b> in a row</p>
        ${ups.map((c) => `<span class="chip lvlup">Level ${c.lvl}: ${esc(SK[c.id].skill.name)}</span>`).join('')}
        <div class="cta-row center">
          ${winId ? `<button class="btn big" id="winGo">${ico('check', 18)}${WIN.state(store.wins, winId, today()) === 'back' ? 'Check it still sticks' : "Show you've got it"}</button>` : ''}
          <button class="btn big${winId ? ' ghost' : ''}" id="again">Practise again</button>
          <button class="btn big ghost" id="home">All topics</button></div>
      </section>
      ${wrong.length ? `<section class="panel"><h2 class="ptitle">Have another look at these</h2><ul class="review">${wrong.map((r) =>
        `<li><span class="mark n">${ico('close', 16)}</span><div>${r.prompt}<br><small>You typed: ${esc(r.given)} · Answer: <b>${r.answer}</b>${r.op && r.op.chosen !== r.op.right ? ' · You chose ' + esc(r.op.chosen) + ', it needed ' + esc(r.op.right) : ''}</small></div></li>`).join('')}</ul></section>` : ''}
      ${supported.length ? `<section class="panel"><h2 class="ptitle">After a worked example</h2><p class="hint" style="margin-top:-4px">These were extra, similar questions after a mistake. They do not change your score.</p><ul class="review">${supported.map((x) =>
        `<li><span class="mark ${x.ok ? 'y' : 'a'}">${x.ok ? ico('check', 16) : '~'}</span><div>${esc(SK[x.skill].skill.name)} <small>· ${x.ok ? 'you got the next one' : 'still tricky, try it again soon'}</small></div></li>`).join('')}</ul></section>` : ''}
      ${checked.length || entered.length ? `<section class="panel" id="memoryCheck"><h2 class="ptitle">Memory check</h2><p class="hint" style="margin-top:-4px">Skills come back after a day, a week, two weeks and two months so they stay in your memory.</p><ul class="review">${checked.map((e) =>
        `<li><span class="mark ${e.type === 'promoted' ? 'y' : 'a'}">${e.type === 'promoted' ? ico('check', 16) : '~'}</span><div>${esc(SK[e.id].skill.name)} <small>· ${e.type === 'promoted' ? 'you remembered it! Next review ' + whenText(e.due) : 'a bit rusty, so we will check it again ' + whenText(e.due)}</small></div></li>`).join('')}${entered.length ? `<li><span class="mark y">${ico('history', 16)}</span><div>${entered.length} skill${entered.length === 1 ? '' : 's'} added to your reviews <small>· ${entered.map((e) => esc(SK[e.id].skill.name)).slice(0, 3).join(', ')}${entered.length > 3 ? ' and more' : ''}</small></div></li>` : ''}</ul></section>` : ''}
      ${pairLog ? pairResultsHTML(pairLog) : `<section class="panel"><h2 class="ptitle">How each skill went</h2><ul class="review">${Object.keys(bySkill).map((id) =>
        `<li><span class="mark ${bySkill[id].ok === bySkill[id].n ? 'y' : bySkill[id].ok ? 'a' : 'n'}">${bySkill[id].ok === bySkill[id].n ? ico('check', 16) : bySkill[id].ok ? '~' : ico('close', 16)}</span><div>${esc(SK[id].skill.name)} <small>· ${bySkill[id].ok}/${bySkill[id].n}</small></div></li>`).join('')}</ul></section>`}`);
    S = null;
    celebrate(rw, { score, total, ups: ups.length });
    on('#again', 'click', () => (pairLog ? pairStart() : start(label, pool, opts)));
    on('#winGo', 'click', () => winStart(winId));
    on('#home', 'click', home);
  }

  /* The end of a Fact and story round: for each pair, the fact, the operation she chose for the story, and what that says */
  function pairResultsHTML(log) {
    const gaps = log.filter((x) => x.factOk && !x.opOk);
    return `<section class="panel" id="pairResults"><h2 class="ptitle">Fact and story</h2>
      <ul class="review">${log.map((x) => {
        const good = x.factOk && x.opOk;
        const fact = x.op === '×' ? x.a + ' × ' + x.b : x.a * x.b + ' ÷ ' + x.b;
        return `<li><span class="mark ${good ? 'y' : x.factOk || x.opOk ? 'a' : 'n'}">${good ? ico('check', 16) : x.factOk || x.opOk ? '~' : ico('close', 16)}</span><div><b>${fact}</b>
          <small>· fact ${x.factOk ? 'right' : 'to practise'} · story: you chose ${esc(x.chose)}, it needed ${x.op}${x.opOk ? '' : ''}</small></div></li>`;
      }).join('')}</ul>
      ${gaps.length ? `<p class="opnote">You knew ${gaps.length === 1 ? 'a fact' : 'some facts'} but chose a different operation for the story. A story with the same numbers still uses the same fact: sharing or putting into bags of is ÷, and equal groups or rows is ×. It will come back in ${PAIRS.RETRY_DAYS} days.</p>` : '<p class="hint">The same numbers, two ways: the fact, and the story.</p>'}</section>`;
  }

  /* ---------- PARENT VIEW ---------- */
  /* Three tabs: Progress (opens first), Skills and Settings. Which tab is showing is only remembered while the page is open;
     it is not part of what is saved, so saved progress is exactly as it was. */
  const PARENT_TABS = [['progress', 'Progress'], ['skills', 'Skills'], ['settings', 'Settings']];
  let parentTab = 'progress';
  const refreshParent = () => parentView(parentTab); // after a change on a tab: draw the same tab again (parentView() alone opens Progress)

  function parentView(tab) {
    stopMtc();
    screen = { name: 'parent' };
    // a click handler hands over an Event as the first argument, so anything that is not a tab name means Progress
    parentTab = PARENT_TABS.some(([id]) => id === tab) ? tab : 'progress';
    const tabs = PARENT_TABS.map(([id, label]) => `<button type="button" class="ptab" role="tab" id="ptab-${id}" data-ptab="${id}" aria-controls="ppanel-${id}" aria-selected="${id === parentTab}" tabindex="${id === parentTab ? 0 : -1}">${label}</button>`).join('');
    const panel = (id, html) => `<section class="ptabpanel" role="tabpanel" id="ppanel-${id}" data-ppanel="${id}" aria-labelledby="ptab-${id}" tabindex="0"${id === parentTab ? '' : ' hidden'}>${html}</section>`;
    set(`
      ${backBtn('Back')}
      ${pageHead(ico('user', 26), 'Parent view', 'Progress is saved in this browser on this device only.', '#4263eb')}
      ${noticeHTML()}
      <div class="ptabsbar"><div class="ptabs" role="tablist" aria-label="Parent view sections">${tabs}</div></div>
      <div class="ppanels" aria-live="off">
        ${panel('progress', progressTab())}
        ${panel('skills', skillsTab())}
        ${panel('settings', settingsTab())}
      </div>`);
    wireParentTabs();
    wireParentTools();
    on('#switchLearner', 'click', profilesView);
    on('#delLearner', 'click', () => { if (confirm('Remove ' + (store.name || 'this learner') + ' and all their progress from this device? This cannot be undone.')) { deleteProfile(db.current); home(); } });
    onAll('#termSel', 'change', (el) => { store.term = el.value; save(); refreshParent(); });
    on('#back', 'click', home);
    on('#pvDiag', 'click', diagHub);
    on('#pvPapers', 'click', papersView);
    on('#pvPath', 'click', pathView);
    on('#pvToday', 'click', goToday);
    on('#pvJourney', 'click', journey);
    on('#pvReco', 'click', () => { const nx = story().next; if (nx) start(SK[nx.id].skill.name, [nx.id]); });
    on('#wkCopy', 'click', weekCopy);
    on('#wkPrint', 'click', weekView);
    on('#pvReport', 'click', report);
    onAll('.lvlsel', 'change', (el) => { if (!el.dataset.lvl) return; /* the term picker shares this class */ const r = rec(el.dataset.lvl); r.lvl = Number(el.value); r.streak = 0; HX.level(store.hist, today(), el.dataset.lvl, r.lvl); save(); });
    on('#weak', 'click', () => start('Weak spots', weakPool()));
    on('#saveName', 'click', () => { store.name = $app.querySelector('#nm').value.trim(); save(); refreshParent(); });
    on('#reset', 'click', () => { if (confirm('Delete all of ' + (store.name || 'this learner') + "'s saved progress? This cannot be undone.")) { const nm = store.name; store = db.profiles[db.current] = blank(); store.name = nm; save(); home(); } });
  }

  /* The tab strip: the tabs and panels are all drawn once and the inactive panels are hidden, so switching is instant, nothing is
     redrawn, and what a parent has typed or opened stays put. Arrow keys move between tabs (Home and End jump), as in a native tab bar. */
  function wireParentTabs() {
    const list = $app.querySelector('.ptabs');
    if (!list) return;
    const tabs = [...list.querySelectorAll('[role=tab]')], bar = list.parentNode;
    // the strip stays in view while the page scrolls; panels keep clear of it when something inside them takes focus
    if (window.ResizeObserver) new ResizeObserver(() => $app.style.setProperty('--ptabs-h', bar.offsetHeight + 'px')).observe(bar);
    const select = (id, focus) => {
      const stuck = bar.getBoundingClientRect().top <= (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--topbar-h')) || 0) + 1 && window.scrollY > 0;
      parentTab = id;
      tabs.forEach((t) => { const on = t.dataset.ptab === id; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus({ preventScroll: true }); });
      $app.querySelectorAll('[data-ppanel]').forEach((p) => { p.hidden = p.dataset.ppanel !== id; });
      // scrolled down: start the new tab at its top, just under the strip, not part-way down
      if (stuck) window.scrollBy(0, $app.querySelector('#ppanel-' + id).getBoundingClientRect().top - bar.getBoundingClientRect().bottom);
    };
    tabs.forEach((t) => t.addEventListener('click', () => select(t.dataset.ptab)));
    list.addEventListener('keydown', (e) => {
      const i = tabs.indexOf(document.activeElement);
      if (i < 0 || e.altKey || e.ctrlKey || e.metaKey) return;
      const to = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      select(tabs[to].dataset.ptab, true);
    });
  }

  /* ----- Progress ----- */
  function progressTab() {
    return `${needsPanel()}
      ${recoCard()}
      ${weekCard()}
      ${pathParentPanel()}
      ${papersParentPanel()}
      ${winsParentPanel()}
      ${pairsParentPanel()}
      ${daysPanel()}
      ${mtcParentPanel()}
      ${sessionsPanel()}
      ${journeyTeaser()}
      ${reportPanel()}
      ${coinsLine()}
      ${countsPanel()}`;
  }
  function needsPanel() {
    const weak = weakPool();
    return `<div class="panel" id="needsPanel"><h2 class="ptitle">Needs most practice</h2>
      ${weak.length ? `<p>${weak.slice(0, 6).map((id) => `<span class="chip">${esc(SK[id].skill.name)} · ${store.skills[id] && store.skills[id].n >= 2 ? Math.round(recentAcc(store.skills[id]) * 100) + '%' : 'needed help in a lesson'}</span>`).join('')}</p>
        <button class="btn alt" id="weak">${ico('target', 18)}Practise weak spots</button>`
        : '<p>Nothing flagged yet.</p>'}
      ${how('<p>A skill shows here once it has been tried 2+ times with recent accuracy under 75%, or when she needed the answer shown in the guided questions after a lesson.</p>')}
    </div>`;
  }
  function daysPanel() {
    return `<div class="panel" id="daysPanel"><h2 class="ptitle">Practice days</h2>${calendarHTML(14)}
      <p>Practised on <b>${RW.recentDays(store.days, 14).filter((d) => d.on).length}</b> of the last 14 days · ${plural(store.stars, 'star')} · ${plural(badgeCount(), 'badge')}</p></div>`;
  }
  function sessionsPanel() {
    const sessions = store.sessions.slice(-10).reverse();
    return `<div class="panel" id="sessionsPanel"><h2 class="ptitle">Recent sessions</h2>
      ${sessions.length ? `<div class="tablewrap"><table class="stats"><thead><tr><th>When</th><th>What</th><th>Score</th></tr></thead><tbody>${sessions.map((x) =>
        `<tr><td>${new Date(x.ts).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td><td>${esc(x.label)}</td><td>${x.score}/${x.total}</td></tr>`).join('')}</tbody></table></div>` : '<p>No sessions yet.</p>'}
    </div>`;
  }
  /* The printable one-page report for parents' evening (only once there is something to report) */
  function reportPanel() {
    if (!story().all.n) return '';
    return `<div class="panel" id="reportPanel"><h2 class="ptitle">Printable report</h2><p>One page for parents' evening.</p>
      <div class="cta-row" style="margin:8px 0 0"><button class="btn ghost" id="pvReport">${ico('download', 18)}Open the printable report</button></div></div>`;
  }

  /* ----- Skills ----- */
  function skillsTab() {
    const rows = M.topics.map((t) => {
      const head = `<tr class="tp"><td colspan="7">${t.icon} ${t.title}</td></tr>`;
      const body = t.skills.map((s) => {
        const r = store.skills[s.id];
        return `<tr><td>${esc(s.name)}</td><td><select class="lvlsel" data-lvl="${s.id}" aria-label="Level for ${esc(s.name)}">${[1, 2, 3].map((l) => `<option value="${l}"${(r ? r.lvl : 1) === l ? ' selected' : ''}>Level ${l}</option>`).join('')}</select></td><td>${r && r.n ? pillFor(recentAcc(r), r.n) : pillFor(0, 0)}</td><td>${r && r.n ? Math.round((r.c / r.n) * 100) + '% of ' + r.n : '–'}</td><td data-tip="Similar questions answered right after a worked example" aria-description="Similar questions answered right after a worked example">${r && r.sup && r.sup.n ? r.sup.c + ' of ' + r.sup.n : '–'}</td><td>${r && r.rev ? whenText(r.rev.due) : '–'}</td><td>${statusPill(s.id) || '<span class="pill n">–</span>'}</td></tr>`;
      }).join('');
      return head + body;
    }).join('');
    return `<details class="panel fold" id="allSkills" open>
        <summary><h2 class="ptitle">All skills</h2><span class="hint">${ALL.length} skills · levels and results</span><span class="nchev">${ico('chev', 18)}</span></summary>
        <p>Set a starting level for any skill, or leave it and it adjusts by itself.</p>
        <div class="tablewrap"><table class="stats"><thead><tr><th>Skill</th><th>Level</th><th>Recent</th><th>Overall</th><th>After help</th><th>Next review</th><th>Check-up</th></tr></thead><tbody>${rows}</tbody></table></div>
        ${how('<p>Levels adjust automatically: up after 4 right in a row, down after 2 wrong in the last 3. You can also set a starting level yourself. "Recent" is the last 10 answers.</p>' + COUNTS_POINTER)}
      </details>
      ${diagParentPanel()}
      ${reviewPanel()}`;
  }

  /* ----- Settings ----- */
  function settingsTab() {
    return `${learnerPanel()}
      ${termPanel()}
      ${appearancePanel()}
      ${readAloudPanel()}
      ${keypadPanel()}
      ${installPanel()}
      ${backupPanel()}
      ${flagsPanel()}
      ${resetPanel()}`;
  }
  function learnerPanel() {
    return `<div class="panel" id="learnerPanel"><h2 class="ptitle">Learner</h2>
      <div class="name-form inline"><span><b>${esc(store.name || 'Not named yet')}</b>${db.order.length > 1 ? ` · ${db.order.length} learners on this device` : ''}</span><button class="btn ghost small" id="switchLearner">Switch or add a learner</button></div>
      <div class="name-form inline" style="margin-bottom:0"><label for="nm"><b>Name:</b></label>
        <input id="nm" maxlength="30" value="${esc(store.name || '')}"><button class="btn ghost" id="saveName">Save name</button></div>
    </div>`;
  }
  function termPanel() {
    return `<div class="panel" id="termPanel"><h2 class="ptitle">School term</h2>
      <div class="name-form inline" style="margin-bottom:0"><label for="termSel"><b>Class is on:</b></label>
        <select id="termSel" class="lvlsel">
          <option value="auto"${(store.term || 'auto') === 'auto' ? ' selected' : ''}>Automatic (${SC.terms[SC.termForDate(new Date())].label}, from today's date)</option>
          ${Object.keys(SC.terms).map((k) => `<option value="${k}"${store.term === k ? ' selected' : ''}>${SC.terms[k].label}</option>`).join('')}
          <option value="off"${store.term === 'off' ? ' selected' : ''}>Don't highlight a term</option></select></div>
      ${how(`<p>${esc(SC.note)}</p>`)}
    </div>`;
  }
  /* Reset is the last thing on the Settings tab, in a panel of its own, away from the everyday settings */
  function resetPanel() {
    return `<div class="panel danger" id="resetPanel"><h2 class="ptitle">Reset</h2>
      <p>These cannot be undone. You are asked to confirm first.</p>
      <div class="cta-row" style="margin:0"><button class="btn ghost" id="reset">Reset ${esc(store.name || 'this learner')}'s progress…</button>
        ${db.order.length > 1 ? '<button class="btn ghost" id="delLearner">Remove this learner…</button>' : ''}</div></div>`;
  }


  /* ---------- PROGRESS JOURNEY (parent view) ---------- */
  const pct = (x) => Math.round(x * 100) + '%';
  const dayText = (key) => new Date(key.replace(/-/g, '/')).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const earlyTag = '<span class="pill n early" data-tip="Based on only a few questions, so it may change" aria-description="Based on only a few questions, so it may change">early indication</span>';
  const story = () => HX.story(store.hist, store.skills, store.diag.skills, M.topics, today());

  /* The evidence for the one suggested next skill (no button), shared by the Parent view card and the journey */
  function nextStepBody(nx) {
    if (nx.kind === 'stuck') {
      const w = HX.whyFor(nx.id, nx.w21);
      return `<p><b>${esc(SK[nx.id].skill.name)}</b>: ${nx.w21.c} of ${nx.w21.n} right first time over the last 3 weeks${nx.sn ? `, and ${nx.sc} of ${nx.sn} right after a worked example` : ''}. ${nx.w21.n < HX.EARLY_SKILL ? earlyTag : ''}${whyHTML(w)}</p>${whyTip(w)}`;
    }
    return `<p><b>${esc(SK[nx.id].skill.name)}</b> was marked <b>${D.STATUS[nx.status].label}</b> in the check-up and has had little practice in the last 3 weeks.</p>`;
  }
  function recoCard() {
    const nx = story().next;
    if (!nx) return '';
    return `<div class="panel reco" id="recoCard"><h2 class="ptitle">Recommended next</h2>${nextStepBody(nx)}
      <button class="btn" id="pvReco">${ico('target', 18)}Practise this skill</button></div>`;
  }

  /* ---------- THIS WEEK (parent view): a short summary of the last 7 days ---------- */
  /* Everything the summary says, once, as text and as HTML, so what is copied is what is shown. */
  function weekModel() {
    const w = HX.week(store.hist, M.topics, today(), { mtc: store.mtc.history }), st = story();
    const raw = store.name || '', title = raw ? raw + "'s week" : 'This week';
    const range = dayText(w.from) + ' to ' + dayText(w.to);
    const nameOf = (id) => SK[id].skill.name;
    // 1. what she practised
    const d = w.cur.n && w.prev.n ? Math.round((w.cur.acc - w.prev.acc) * 100) : null;
    const cmp = d == null ? '' : ` (${Math.abs(d) < 3 ? 'about the same as' : d > 0 ? 'up from' : 'down from'} ${pct(w.prev.acc)} the week before)`;
    const practised = w.activeDays === 0
      ? { text: 'No practice was recorded in the last 7 days.' }
      : { text: `Practised on ${w.activeDays} of the last 7 days${w.cur.n ? `, answering ${plural(w.cur.n, 'question')} first time with ${pct(w.cur.acc)} right${cmp}` : ''}.`, early: w.cur.n > 0 && w.early };
    const mostly = w.topics.length ? { text: 'Most practice: ' + w.topics.map((t) => t.title).join(', ') + '.' } : null;
    const rk = rankNow(), rank = { text: `Rank: ${rk.name} (${rk.n} of ${RK.RANKS.length}), from coins earned for finishing rounds.` };
    // 2. what clicked
    const wk0 = new Date(w.from.replace(/-/g, '/')).getTime(), wk1 = new Date(w.to.replace(/-/g, '/')).getTime() + 86399999;
    const pov = pathOv();
    const passedNow = PATH.passedIn(store.path, wk0, wk1).map((id) => ({ text: `${M.topics.find((t) => t.id === id).title}: passed the topic checkpoint` }))
      .concat(PPR.passedIn(store.papers, wk0, wk1).map((x) => ({ text: x.step === PPR.stepCount ? `${PPR.NAME[x.type]} paper: passed the full paper` : `${PPR.NAME[x.type]} paper: passed step ${x.step}, ${PPR.STEPS[x.step - 1].name}` })));
    const winsNow = WIN.within(store.wins, wk0, wk1).map((x) => ({ text: x.kind === 'held' ? `${nameOf(x.skill)}: still there on her own a few days later` : `${nameOf(x.skill)}: passed the skill check` }));
    const pairFixed = PAIRS.fixedIn(store.pairs, w.from, w.to);
    const pairsNow = pairFixed ? [{ text: `Times and divide stories: chose the right operation when a tricky one came back` }] : [];
    const clickedAll = winsNow.concat(pairsNow).concat(passedNow).concat(w.clicked.map((m) => ({
      text: m.kind === 'level' ? `${nameOf(m.id)}: moved up from Level ${m.from} to Level ${m.to}`
        : m.kind === 'status' ? `${nameOf(m.id)}: check-up went from ${D.STATUS[m.from].label} to ${D.STATUS[m.to].label}`
        : `${nameOf(m.id)}: finished a mini-lesson`,
    })));
    const clicked = clickedAll.slice(0, 4), moreClicked = Math.max(0, clickedAll.length - 4);
    const pathLine = { text: PATH.line(pov) + ' ' + PPR.line(store.papers) };
    const noneClicked = 'Nothing moved up this week. Levels go up after a run of right answers, so a quiet week is normal.';
    const c = TM.counts(store.mtc.facts), tablesOn = w.tablesRounds > 0 || c.fast + c.good + c.slow > 0;
    const tables = tablesOn ? { text: `Times tables: ${plural(w.tablesRounds, 'round')} this week, and ${c.fast} of ${TM.TABLES.length * TM.TABLES.length} squares fast now.` } : null;
    // 3. one thing to try together
    const nx = st.next;
    let skillLine = null, topicId = null;
    if (nx) {
      topicId = M.topics.find((t) => t.skills.some((k) => k.id === nx.id)).id;
      skillLine = nx.kind === 'stuck'
        ? { text: `${nameOf(nx.id)}: ${nx.w21.c} of ${nx.w21.n} right first time over the last 3 weeks.`, early: nx.w21.n < HX.EARLY_SKILL, tip: whyTip(HX.whyFor(nx.id, nx.w21)) }
        : { text: `${nameOf(nx.id)} was marked ${D.STATUS[nx.status].label} in the check-up and has had little practice lately.` };
    } else if (w.topics.length) {
      topicId = w.topics.slice().sort((a, b) => a.c / a.n - b.c / b.n)[0].id; // nothing stands out: the topic that went least well this week
    }
    let idea = topicId ? TG.pick(topicId, today()) : null;
    // the fact is known but the operation for a story with the same numbers is not: that is the most specific thing to try
    const pairS = PAIRS.summary(store.pairs, today());
    if (pairS.kind === 'gap') { skillLine = { text: PAIRS.line(pairS), early: pairS.n < HX.EARLY_SKILL }; idea = PAIRS.idea(pairS); }
    const nothing = !skillLine && !idea ? 'Nothing stands out. A little regular practice, even 10 minutes on three or four days, is plenty.' : null;
    const text = [
      `${title} (${range})`, '',
      practised.text + (practised.early ? ' (an early indication: only a few questions)' : ''),
      mostly ? mostly.text : null,
      rank.text,
      pathLine.text, '',
      'What clicked',
      ...(clicked.length ? clicked.map((x) => '- ' + x.text).concat(moreClicked ? [`- and ${moreClicked} more`] : []) : [noneClicked]),
      tables ? '' : null, tables ? tables.text : null, '',
      'One thing to try together',
      skillLine ? skillLine.text : null,
      idea ? `Away from the screen, "${idea.title}": ${idea.text}` : null,
      nothing,
    ].filter((x) => x !== null).join('\n');
    return { w, title, range, practised, mostly, rank, pathLine, clicked, moreClicked, noneClicked, tables, skillLine, idea, nothing, nx, text };
  }
  /* The summary's body as HTML. The same for the card and the printed page. */
  function weekBody(m) {
    const li = (x) => `<li><span class="mark y">${ico('check', 16)}</span><div>${esc(x.text)}</div></li>`;
    return `<p>${esc(m.practised.text)}${m.practised.early ? ' ' + earlyTag : ''}</p>
      ${m.mostly ? `<p>${esc(m.mostly.text)}</p>` : ''}
      <p>${esc(m.rank.text)}</p>
      <p id="wkPath">${esc(m.pathLine.text)}</p>
      <h3 class="melabel">What clicked</h3>
      ${m.clicked.length ? `<ul class="review">${m.clicked.map(li).join('')}</ul>${m.moreClicked ? `<p class="hint">And ${m.moreClicked} more.</p>` : ''}` : `<p>${esc(m.noneClicked)}</p>`}
      ${m.tables ? `<p>${esc(m.tables.text)}</p>` : ''}
      <h3 class="melabel">One thing to try together</h3>
      ${m.skillLine ? `<p>${esc(m.skillLine.text)}${m.skillLine.early ? ' ' + earlyTag : ''}</p>${m.skillLine.tip || ''}` : ''}
      ${m.idea ? `<div class="wkidea"><b>Away from the screen: ${esc(m.idea.title)}</b><p>${esc(m.idea.text)}</p></div>` : ''}
      ${m.nothing ? `<p>${esc(m.nothing)}</p>` : ''}`;
  }
  function weekCard() {
    const m = weekModel();
    return `<div class="panel week" id="weekCard"><h2 class="ptitle">${esc(m.title)}</h2><p class="hint" style="margin:-4px 0 8px">${esc(m.range)}</p>
      ${weekBody(m)}
      <div class="cta-row" style="margin:12px 0 0"><button class="btn" id="wkCopy">${ico('check', 18)}Copy as text</button><button class="btn ghost" id="wkPrint">${ico('download', 18)}Print or save as PDF</button></div>
      <p class="hint" id="wkMsg" role="status"></p></div>`;
  }
  /* Copy the summary so it can be pasted into a message. If the browser will not allow it, show the text selected to copy by hand. */
  function weekCopy() {
    const text = weekModel().text, msg = $app.querySelector('#wkMsg');
    const manual = () => {
      if (!msg) return;
      msg.innerHTML = 'Your browser would not copy it. Select the text below and copy it yourself.<textarea class="wktext" readonly rows="10" aria-label="This week, as text"></textarea>';
      const ta = msg.querySelector('textarea'); ta.value = text; ta.focus(); ta.select();
    };
    const ok = () => { if (msg) msg.textContent = 'Copied. Paste it into a message.'; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, manual); else manual();
  }
  /* The printable page: the same summary on A4, like the progress report */
  function weekView() {
    stopMtc();
    screen = { name: 'week' };
    const m = weekModel();
    set(`
      <div class="noprint reportbar">${backBtn('Parent view')}<button class="btn" id="wkDoPrint">${ico('download', 18)}Print or save as PDF</button></div>
      <p class="hint noprint">This is how the page will look on paper (A4). In the print window choose "Save as PDF" to keep a copy.</p>
      <article class="report weekreport" id="weekReport" aria-label="This week">
        <header class="rhead"><div><h1>Year 4 maths: ${esc(m.title)}</h1><p class="rwho"><b>${esc(m.range)}</b></p></div><p class="rdate">${longDay(today())}</p></header>
        <section>${weekBody(m)}</section>
        <footer class="rfoot">First-try answers only. "Early indication" means fewer questions than we would want for a firm conclusion. This is practice on one device, not an assessment.</footer>
      </article>`);
    on('#back', 'click', () => parentView('progress'));
    on('#wkDoPrint', 'click', () => window.print());
  }

  function journeyTeaser() {
    const st = story();
    const line = !st.all.n
      ? 'History starts filling in as she practises: where she started, what has moved, what is stuck and what to do next.'
      : `Practised on <b>${st.activeDays}</b> day${st.activeDays === 1 ? '' : 's'} since ${dayText(st.since)} · <b>${st.moved.length}</b> skill${st.moved.length === 1 ? '' : 's'} moved up · <b>${st.stuck.length}</b> stuck.`;
    return `<div class="panel" id="journeyPanel"><h2 class="ptitle">Progress journey</h2><p>${line}</p>
      <div class="cta-row" style="margin:8px 0 0"><button class="btn" id="pvJourney">${ico('trend', 18)}Open the journey</button></div></div>`;
  }

  /* weekly first-try accuracy as bars: one series, so no legend; the table below gives the exact figures */
  function weeksChart(weeks, compact) {
    const label = (w) => w.n ? `Week of ${dayText(w.start)}: ${pct(w.acc)} right first time (${w.c} of ${w.n})` : `Week of ${dayText(w.start)}: no questions`;
    const cols = weeks.map((w) => `<div class="jcol" role="listitem" data-tip="${esc(label(w))}" aria-label="${esc(label(w))}">${w.n ? `<i class="jbar${w.n < 5 ? ' early' : ''}" style="height:${Math.max(2, Math.round(w.acc * 100))}%"></i>` : ''}</div>`).join('');
    const xs = weeks.map((w, i) => `<span>${(weeks.length - 1 - i) % 2 === 0 ? dayText(w.start) : ''}</span>`).join('');
    return `<div class="jchart"><div class="jy" aria-hidden="true"><span>100%</span><span>50%</span><span>0</span></div>
      <div><div class="jplot" role="list" aria-label="Right first time, week by week">${cols}</div><div class="jx" aria-hidden="true">${xs}</div></div></div>
      <p class="hint">Right first time, week by week (weeks start on Monday). Paler bars are weeks with fewer than 5 questions: a rough guide only.</p>
      ${compact ? '' : `<details class="jtable"><summary>Show as a table</summary><div class="tablewrap"><table class="stats"><thead><tr><th>Week of</th><th>Questions</th><th>Right first time</th></tr></thead><tbody>${weeks.slice().reverse().map((w) =>
        `<tr><td>${dayText(w.start)}</td><td>${w.n || '–'}</td><td>${w.n ? pct(w.acc) + ' (' + w.c + ')' : '–'}</td></tr>`).join('')}</tbody></table></div></details>`}`;
  }

  /* What the parent is told about a column skill's wrong answers (H.slips), and a way to help. {n} of {m}: that slip's wrong answers
     out of all her wrong first tries in the last 3 weeks. Worded as "look like", because a slip is a guess from the digits. */
  const SLIP_WORDS = {
    carry: { line: (w) => `Most wrong answers (${w.n} of ${w.m}) look like a forgotten carry: the digits in each column were added, but the extra 1 was not carried across.`,
      tip: 'A way to help: ask her to write the small carried 1 above the next column before adding it.' },
    smaller: { line: (w) => `Most wrong answers (${w.n} of ${w.m}) look like taking the smaller digit from the larger in a column, instead of exchanging.`,
      tip: 'A way to help: use 10 ones sticks and 1 ten stick (or coins) to show swapping one ten for ten ones when the top digit is too small.' },
    exchange: { line: (w) => `Most wrong answers (${w.n} of ${w.m}) look like exchanging but not taking 1 off the next column.`,
      tip: 'A way to help: cross out the digit she borrowed from and write the new, smaller one above it.' },
    fact: { line: (w) => `Most wrong answers (${w.n} of ${w.m}) were out by a small amount in one column, which points to a basic number fact more than to the method.`,
      tip: 'A way to help: a few minutes of Quick facts (add and subtract to 20 and over a ten) before the next column round.' },
  };
  const isSlip = (w) => !!w && Object.prototype.hasOwnProperty.call(SLIP_WORDS, w.kind);

  /* One plain sentence on why a skill is going wrong, from H.whyFor (null when there is not enough to say): the operation or the
     calculation for a word problem, the slip for column addition and subtraction */
  function whyHTML(w) {
    if (!w) return '';
    const tag = (isSlip(w) ? w.first : w.on) < HX.EARLY_SKILL ? ' ' + earlyTag : '';
    const txt = isSlip(w) ? SLIP_WORDS[w.kind].line(w) : w.kind === 'operation'
      ? `Chose the wrong operation ${w.ow} of ${w.on} times.${w.cn ? ` When the operation was right, the calculation was right ${w.cn - w.cw} of ${w.cn} times.` : ''}`
      : w.kind === 'calculation'
        ? `Chose the right operation ${w.cn} of ${w.on} times, but the calculation was wrong ${w.cw} of those ${w.cn}.`
        : `Both: chose the wrong operation ${w.ow} of ${w.on} times, and the calculation was wrong ${w.cw} of the ${w.cn} times the operation was right.`;
    return `<br><small class="whyline"><b>Why:</b> ${txt}</small>${tag}`;
  }
  const whyTip = (w) => (isSlip(w) ? `<p class="hint">${SLIP_WORDS[w.kind].tip}</p>` : w && w.kind === 'operation'
    ? '<p class="hint">A way to help: before calculating, ask "are the amounts being joined, taken away, shared into equal groups, or repeated?" Drawing the story as a bar helps.</p>'
    : w && w.kind === 'calculation' ? '<p class="hint">The operation is usually right, so the practice that helps is the calculation itself: try the column or times table skill behind it.</p>' : '');

  /* Skills she has had a mini-lesson on: first-try accuracy before the lesson and since. What followed, not proof of cause. */
  function lessonsPanel(st) {
    if (!st.lessons.length) return '';
    const rows = st.lessons.map((l) => {
      const b = l.before, a = l.after;
      const before = b.n ? `${b.c} of ${b.n} (${pct(b.c / b.n)})` : l.statusFrom ? `no practice yet · check-up: ${D.STATUS[l.statusFrom].label}` : '–';
      const since = a.n ? `${a.c} of ${a.n} (${pct(a.c / a.n)})${l.early ? ' ' + earlyTag : ''}` : 'not practised since';
      return `<tr><td>${esc(SK[l.id].skill.name)}</td><td>${dayText(l.day)}</td><td>${before}</td><td>${since}</td></tr>`;
    }).join('');
    return `<div class="panel" id="lessonsPanel"><h2 class="ptitle">Lessons: what happened next?</h2>
      <p>After a check-up she can take a short lesson on a weak skill before practising it. This shows how her first-try answers on each skill compare before the lesson and since.</p>
      <div class="tablewrap"><table class="stats"><thead><tr><th>Skill</th><th>Lesson</th><th>Right first time before</th><th>Right first time since</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="hint">First tries only. Practice on the day of the lesson counts as "since". Answers inside a lesson are not counted. This shows what followed a lesson, not that the lesson caused it, and a few questions is only an early indication.</p></div>`;
  }

  /* Guided practice after a lesson: right with no hint, right with hints, needed the answer. Never first tries. */
  function guidedPanel(st) {
    if (!st.guided.length) return '';
    const rows = st.guided.map((g) => `<tr><td>${esc(SK[g.id].skill.name)}</td><td>${g.clean}</td><td>${g.hinted}</td><td>${g.shown}${g.early ? ' ' + earlyTag : ''}</td></tr>`).join('');
    return `<div class="panel" id="guidedPanel"><h2 class="ptitle">Guided practice: how much help?</h2>
      <p>After a lesson she tries a few questions with hints on request. Over time the first column should grow and the last should shrink.</p>
      <div class="tablewrap"><table class="stats"><thead><tr><th>Skill</th><th>Right, no hint</th><th>Right, with hints</th><th>Needed the answer</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="hint">These do not count as first tries and do not change her level. A skill where she needed the answer more often than she got it right unaided shows up in Weak spots for a week.</p></div>`;
  }

  /* Word problems with the operation step: is it choosing the operation, or the calculation? */
  function opsPanel(st) {
    if (!st.ops.length) return '';
    const rows = st.ops.map((o) => {
      const cn = o.on - o.ow;
      return `<tr><td>${esc(SK[o.id].skill.name)}${o.on < HX.EARLY_SKILL ? ' ' + earlyTag : ''}</td><td>${o.on - o.ow} of ${o.on} (${pct((o.on - o.ow) / o.on)})</td><td>${cn ? (cn - o.cw) + ' of ' + cn + ' (' + pct((cn - o.cw) / cn) + ')' : '–'}</td></tr>`;
    }).join('');
    return `<div class="panel" id="opsPanel"><h2 class="ptitle">Word problems: the operation or the calculation?</h2>
      <p>Each word problem is two steps: choose the operation, then work it out. This shows which step is going wrong.</p>
      <div class="tablewrap"><table class="stats"><thead><tr><th>Skill</th><th>Chose the right operation</th><th>Calculation right, once the operation was right</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="hint">First tries only. A calculation after a wrong operation is not counted, because the operation had been shown by then.</p></div>`;
  }

  /* ---------- Skills secure: where every skill started and where it stands now ---------- */
  const STATE_KEYS = ['strong', 'secure', 'building', 'gap', 'new'];
  const stateLabel = (k) => (k === 'new' ? 'Not tried yet' : D.STATUS[k].label);
  const stateChip = (k) => (k ? `<span class="pill s-${k}">${D.STATUS[k].label}</span>` : '<span class="pill n">Not tried yet</span>');
  /* One bar for a set of skills: a segment per state, in order, with a small gap between. The legend table has the numbers. */
  function stateBar(c, name) {
    const ks = STATE_KEYS.filter((k) => c[k]);
    return `<div class="sbar" role="img" aria-label="${esc(name)}: ${esc(ks.map((k) => c[k] + ' ' + stateLabel(k)).join(', '))}">${ks.map((k) => `<i class="sg sg-${k}" style="flex-grow:${c[k]}"></i>`).join('')}</div>`;
  }
  /* "19 of 50 skills secure, up from 6": m is story().mastery or one of story().byTopic. Secure counts Strong too. */
  function masteryBlock(m, o) {
    o = o || {};
    const d = m.secure1 - m.secure0;
    const trend = d > 0 ? `<span class="pill up">${ico('trend', 14)} +${d}</span> up from <b>${m.secure0}</b> at the start`
      : d < 0 ? `<span class="pill a">${d}</span> down from <b>${m.secure0}</b> at the start` : m.secure1 ? 'the same as at the start' : '';
    const row = (lab, c, n) => `<div class="srow"><span class="slab">${lab}</span><span class="snum"><b>${n}</b> secure</span>${stateBar(c, lab)}</div>`;
    return `<p class="jbig"><b>${m.secure1}</b> of ${m.total} ${o.noun || 'skills'} secure</p>
      ${trend ? `<p class="jtrend">${trend}</p>` : ''}
      ${row('At the start', m.start, m.secure0)}${row('Now', m.now, m.secure1)}
      ${o.table === false ? '' : `<div class="tablewrap"><table class="stats sstats"><thead><tr><th>Where each skill stands</th><th>At the start</th><th>Now</th></tr></thead><tbody>${STATE_KEYS.map((k) =>
        `<tr><td><i class="sg sg-${k} sw"></i>${stateLabel(k)}</td><td>${m.start[k]}</td><td>${m.now[k]}</td></tr>`).join('')}</tbody></table></div>`}`;
  }
  const masteryHint = '<p class="hint">Secure counts Strong too. Where she has answered at least 5 questions first time on a skill, practice decides (working at Level 2 or 3 with about 7 in 10 right is Secure); otherwise the check-up result is used. "At the start" is her first check-up, or what she had done before tracking began. A skill with neither is "Not tried yet".</p>';

  /* Moments worth a cheer: level-ups, a better check-up, a finished lesson. link: skill names open that skill's page. */
  const skillLink = (id) => `<button class="jlink" data-jskill="${id}">${esc(SK[id].skill.name)}</button>`;
  function milestoneItem(x, link) {
    const nm = link ? skillLink(x.id) : '';
    const text = x.kind === 'level' ? `Moved up to <b>Level ${x.to}</b>${link ? ' in ' + nm : ''}`
      : x.kind === 'status' ? `${link ? nm + ': ' : ''}<b>${stateLabel(x.from)} <span class="arrow" aria-hidden="true">→</span><span class="vh"> to </span> ${stateLabel(x.to)}</b> in a check-up`
        : `Finished a lesson${link ? ' on ' + nm : ''}`;
    return `<li><span class="mark y">${ico(x.kind === 'lesson' ? 'play' : 'check', 14)}</span><div>${text} <small>· ${dayText(x.day)}</small></div></li>`;
  }
  const MILESTONES_SHOWN = 5, MILESTONES_MAX = 60;
  function milestonesPanel(list, o) {
    o = o || {};
    const items = list.slice(0, MILESTONES_MAX), head = items.slice(0, MILESTONES_SHOWN), rest = items.slice(MILESTONES_SHOWN);
    const ul = (xs) => `<ul class="review">${xs.map((x) => milestoneItem(x, o.link)).join('')}</ul>`;
    return `<div class="panel" id="${o.id || 'winsPanel'}"><h2 class="ptitle">${o.title || 'Milestones'}</h2>${list.length
      ? `${ul(head)}${rest.length ? `<details class="jtable"><summary>Show ${rest.length} more${list.length > MILESTONES_MAX ? ' (newest ' + MILESTONES_MAX + ' of ' + list.length + ')' : ''}</summary>${ul(rest)}</details>` : ''}`
      : `<p>${o.empty || 'Nothing yet. A level-up in practice, a better check-up result or a finished lesson shows up here.'}</p>`}</div>`;
  }
  const wireJourneyLinks = (topicId) => onAll('[data-jskill]', 'click', (el) => journeySkill(el.dataset.jskill, topicId));

  /* A topic: its skills, each with where it started, where it is now, and how practice is going */
  function journeyTopic(id) {
    stopMtc();
    screen = { name: 'jtopic', id };
    const t = M.topics.find((x) => x.id === id), st = story(), bt = st.byTopic.find((x) => x.id === id);
    const stuckIds = new Set(st.stuck.map((x) => x.id));
    const lvlTxt = (x) => (x == null ? '–' : x.toFixed(1));
    const rows = t.skills.map((s) => {
      const z = st.states[s.id], x = st.info[s.id], r = store.skills[s.id], n = x ? x.n : 0;
      const chips = z.s0 !== z.s1 ? `${stateChip(z.s0)}<span class="arrow" aria-hidden="true">→</span><span class="vh"> to </span>${stateChip(z.s1)}` : stateChip(z.s1);
      return `<li><button class="jrow" data-jskill="${s.id}"><span class="jname">${esc(s.name)}${stuckIds.has(s.id) ? ' <span class="pill a">stuck</span>' : ''}</span>
        <span class="jstate">${chips}</span>
        <span class="jmeta">${r && r.n ? pips(r.lvl, t.color) : ''} ${n ? pct(x.c / x.n) + ' right first time (' + plural(n, 'question') + ')' : 'no practice recorded yet'}</span>${ico('arrow', 16)}</button></li>`;
    }).join('');
    set(`
      ${backBtn('Progress journey')}
      ${pageHead(t.icon, esc(t.title), 'Progress by skill: tap one for its story', t.color)}
      <div class="panel" id="topicHero">${masteryBlock(bt, { table: false })}
        ${bt.known ? `<p class="hint">Average level across the skills where the start is known: ${lvlTxt(bt.from)} <span aria-hidden="true">→</span><span class="vh"> to </span> ${lvlTxt(bt.to)}. Levels run from 1 to 3.</p>` : ''}</div>
      <div class="panel" id="topicSkills"><h2 class="ptitle">Skills</h2><ul class="jlist">${rows}</ul></div>
      ${milestonesPanel(st.milestones.filter((x) => SK[x.id].topic.id === id), { link: true, id: 'topicWins', title: 'Milestones in this topic' })}`);
    on('#back', 'click', journey);
    wireJourneyLinks(id);
  }

  /* One skill: where it started and stands, how practice went week by week, why it is stuck, lessons, and its milestones */
  function journeySkill(id, topicId) {
    stopMtc();
    screen = { name: 'jskill', id };
    const sk = SK[id], st = story(), z = st.states[id], x = st.info[id] || {}, ss = HX.skillStory(store.hist, id, today());
    const stuck = st.stuck.find((y) => y.id === id), op = st.ops.find((y) => y.id === id), les = st.lessons.find((y) => y.id === id), gd = st.guided.find((y) => y.id === id);
    const lvlOf = (v) => (v == null ? '–' : 'Level ' + v);
    const early = ss.early ? ' ' + earlyTag : '';
    const stat = `<div class="jstatus"><div><small>At the start</small>${stateChip(z.s0)}</div><span class="arrow" aria-hidden="true">→</span><span class="vh"> to </span><div><small>Now</small>${stateChip(z.s1)}</div>
      <div class="jlevel"><small>Level</small>${lvlOf(x.start)} <span class="arrow" aria-hidden="true">→</span><span class="vh"> to </span> ${lvlOf(x.now)}</div></div>`;
    const lines = [];
    if (ss.all.n) {
      lines.push(`<p><b>${ss.all.c} of ${ss.all.n}</b> right first time since tracking began (${pct(ss.all.c / ss.all.n)}).${early}</p>`);
      lines.push(ss.w21.n ? `<p>Last 3 weeks: <b>${ss.w21.c} of ${ss.w21.n}</b> (${pct(ss.w21.c / ss.w21.n)}).</p>` : '<p>Not practised in the last 3 weeks.</p>');
      if (ss.all.sn) lines.push(`<p>After a worked example: ${ss.all.sc} of ${ss.all.sn} right.</p>`);
    } else {
      lines.push(`<p>No practice on this skill has been recorded since tracking began on ${dayText(st.since)}.${z.s1 ? ' Its status comes from ' + (store.diag.skills[id] ? 'her check-up.' : 'what she had done before.') : ''}</p>`);
    }
    if (stuck) lines.push(`<p><span class="pill a">stuck</span> Under ${Math.round(HX.STUCK_ACC * 100)}% right first time over the last 3 weeks.</p>`);
    const sw = HX.SLIP_SKILLS.indexOf(id) !== -1 ? ss.slips : ss.why; // column skills: the last 3 weeks; word problems: as before
    const why = sw ? `<p>${whyHTML(sw).replace(/^<br>/, '')}</p>${whyTip(sw)}` : '';
    const opLine = op ? `<p class="hint">Word problem steps: chose the right operation ${op.on - op.ow} of ${op.on} times${op.on - op.ow ? `; the calculation was right ${op.on - op.ow - op.cw} of those ${op.on - op.ow}` : ''}.</p>` : '';
    const help = [];
    if (les) {
      const b = les.before, a = les.after;
      help.push(`<p>Lesson on ${dayText(les.day)}: ${b.n ? `${b.c} of ${b.n} right first time before` : 'no practice before'}, ${a.n ? `${a.c} of ${a.n} since` : 'not practised since'}.${les.early && a.n ? ' ' + earlyTag : ''}</p>`);
    }
    if (gd) help.push(`<p>Guided practice after the lesson: <b>${gd.clean}</b> right with no hint, <b>${gd.hinted}</b> right with hints, <b>${gd.shown}</b> needed the answer.${gd.early ? ' ' + earlyTag : ''}</p>`);
    const dayRows = ss.days.slice(0, 14).map((d) => `<tr><td>${dayText(d.day)}</td><td>${d.n ? d.c + ' of ' + d.n : '–'}</td><td>${d.l0 === d.l ? 'Level ' + d.l : 'Level ' + d.l0 + ' → ' + d.l}</td><td>${[d.st ? 'check-up: ' + D.STATUS[d.st].label : '', d.ls ? 'lesson' : '', d.gc || d.gh || d.gs ? 'guided practice' : ''].filter(Boolean).join(', ') || '–'}</td></tr>`).join('');
    set(`
      ${backBtn(topicId ? esc(SK[id].topic.title) : 'Progress journey')}
      ${pageHead(sk.topic.icon, esc(sk.skill.name), esc(sk.topic.title), sk.topic.color)}
      <div class="panel" id="skillHead"><h2 class="ptitle">Where it stands</h2>${stat}
        <div class="cta-row" style="margin:12px 0 0"><button class="btn" id="jsPractise">${ico('target', 18)}Practise this skill</button></div></div>
      <div class="panel" id="skillPractice"><h2 class="ptitle">How practice is going</h2>${lines.join('')}${why}${opLine}${ss.all.n ? weeksChart(ss.weeks) : ''}</div>
      ${help.length ? `<div class="panel" id="skillHelp"><h2 class="ptitle">Lesson and help</h2>${help.join('')}<p class="hint">This shows what followed a lesson, not that the lesson caused it.</p></div>` : ''}
      ${milestonesPanel(st.milestones.filter((m) => m.id === id), { link: false, id: 'skillWins', title: 'Milestones on this skill' })}
      ${dayRows ? `<details class="panel jtable" id="skillDays"><summary>Day by day</summary><div class="tablewrap"><table class="stats"><thead><tr><th>Day</th><th>Right first time</th><th>Level</th><th>Also</th></tr></thead><tbody>${dayRows}</tbody></table></div>${ss.days.length > 14 ? `<p class="hint">Showing the latest 14 of ${ss.days.length} days.</p>` : ''}</details>` : ''}`);
    on('#back', 'click', () => (topicId ? journeyTopic(topicId) : journey()));
    on('#jsPractise', 'click', () => start(sk.skill.name, [id]));
  }

  function journey() {
    stopMtc();
    screen = { name: 'journey' };
    const st = story(), nm = esc(store.name || 'She');
    let head;
    if (!st.all.n) {
      head = `<p>No practice has been recorded since tracking began on <b>${dayText(st.since)}</b>. This page fills in as ${nm === 'She' ? 'she' : nm} practises.</p>`;
    } else {
      const cmp = st.recent.n && st.prior.n
        ? (() => { const d = Math.round((st.recent.acc - st.prior.acc) * 100); return ` That is ${Math.abs(d) < 3 ? 'about the same as' : d > 0 ? '<b>up</b> from' : '<b>down</b> from'} <b>${pct(st.prior.acc)}</b> in the 2 weeks before (${plural(st.prior.n, 'question')}).`; })()
        : '';
      head = `<p>Since <b>${dayText(st.since)}</b> ${nm === 'She' ? 'she has' : nm + ' has'} practised on <b>${plural(st.activeDays, 'day')}</b> and answered <b>${plural(st.all.n, 'question')}</b> first time, <b>${pct(st.all.acc)}</b> right.</p>
        ${st.recent.n ? `<p>In the last 2 weeks: <b>${pct(st.recent.acc)}</b> right first time (${plural(st.recent.n, 'question')}).${cmp} ${st.earlyRecent ? earlyTag : ''}</p>` : '<p>Nothing practised in the last 2 weeks.</p>'}`;
    }
    const seedNote = st.seed.n ? `<p class="hint">Before tracking began she had already answered ${st.seed.n} questions across ${plural(st.seed.skills, 'skill')}. Those set her starting point, but they are not in the figures above because nothing was recorded day by day.</p>` : '';

    const m = st.mastery, color = (id) => M.topics.find((t) => t.id === id).color;
    const wins14 = st.milestones.filter((x) => x.day >= Rv.addDays(today(), -13)).length;
    const hero = `<div class="panel" id="journeyHero"><h2 class="ptitle">How many skills are secure</h2>${masteryBlock(m)}
      <p class="jpath" id="jPath">${esc(PATH.line(pathOv()))} ${esc(PPR.line(store.papers))}</p>
      ${wins14 ? `<p class="jwins">${ico('star', 16)}<span><b>${plural(wins14, 'milestone')}</b> in the last 2 weeks: see below.</span></p>` : ''}${masteryHint}</div>`;
    const topicCards = `<div class="panel" id="topicsPanel"><h2 class="ptitle">By topic: tap one to look closer</h2><div class="jtopics">${st.byTopic.map((t) => {
      const d = t.secure1 - t.secure0, pt = pathOv().topics.find((x) => x.id === t.id);
      return `<button class="jtopic" data-jtopic="${t.id}" style="--c:${color(t.id)}"><span class="jthead"><span class="tile">${t.icon}</span><b>${esc(t.title)}</b>${ico('arrow', 16)}</span>
        <span class="jtcount"><b>${t.secure1}</b> of ${t.total} secure${d > 0 ? ` <span class="pill up">+${d}</span>` : d < 0 ? ` <span class="pill a">${d}</span>` : ''}</span>${stateBar(t.now, t.title)}<small class="jtcp">Checkpoint: ${esc(PATH.result(pt))}</small></button>`;
    }).join('')}</div></div>`;

    const lvl = (x) => x == null ? '' : 'Level ' + x;
    const movedList = st.moved.length ? `<ul class="review">${st.moved.slice(0, 10).map((x) => {
      const bits = [];
      if (x.start != null && x.now != null && x.now > x.start && x.n > 0) bits.push(`${lvl(x.start)} → ${lvl(x.now)}`);
      if (x.statusFrom && x.statusTo && x.statusFrom !== x.statusTo && D.STATUS[x.statusTo].rank > D.STATUS[x.statusFrom].rank) bits.push(`check-up: ${D.STATUS[x.statusFrom].label} → ${D.STATUS[x.statusTo].label}`);
      return `<li><span class="mark y">${ico('check', 16)}</span><div>${skillLink(x.id)} <small>· ${bits.join(' · ')}${x.n ? ' · ' + pct(x.c / x.n) + ' right first time (' + x.n + ' questions)' : ''}</small> ${x.early ? earlyTag : ''}</div></li>`;
    }).join('')}</ul>${st.moved.length > 10 ? `<p class="hint">Showing 10 of ${st.moved.length}.</p>` : ''}`
      : '<p>Nothing has moved up yet. A skill shows here when its level goes up after practice, or a later check-up result is better than her first.</p>';

    const stuckList = st.stuck.length ? `<ul class="review">${st.stuck.slice(0, 8).map((x) =>
      `<li><span class="mark a">~</span><div>${skillLink(x.id)} <small>· ${x.w21.c} of ${x.w21.n} right first time in the last 3 weeks (${pct(x.w21.c / x.w21.n)})${x.sn ? ' · after a worked example: ' + x.sc + ' of ' + x.sn : ''}</small> ${x.w21.n < HX.EARLY_SKILL ? earlyTag : ''}${whyHTML(HX.whyFor(x.id, x.w21))}</div></li>`).join('')}</ul>`
      : `<p>Nothing is stuck. A skill shows here when, over the last 3 weeks, she has had at least ${HX.STUCK_MIN} first-try questions on it across ${HX.STUCK_DAYS} or more days and got under ${Math.round(HX.STUCK_ACC * 100)}% right.</p>`;

    let nextBox;
    const nx = st.next;
    if (nx) {
      nextBox = `${nextStepBody(nx)}
        <button class="btn" id="jPractise">${ico('target', 18)}Practise this skill</button>`;
    } else {
      nextBox = `<p>Nothing stands out right now. Keep going with Today's practice, and take a check-up in any topic she hasn't done.</p><button class="btn ghost" id="pvToday2">${ico('history', 18)}Start today's practice</button>`;
    }

    set(`
      <button class="back" id="back">${ico('back', 18)}<span>Parent view</span></button>
      ${pageHead(ico('trend', 26), 'Progress journey', esc(store.name || 'This learner') + ': where she started, what has moved and what to do next', '#12a35e')}
      ${hero}
      ${topicCards}
      ${milestonesPanel(st.milestones, { link: true })}
      <div class="panel" id="journeyHead"><h2 class="ptitle">How practice is going</h2>${head}${st.all.n ? weeksChart(st.weeks) : ''}${seedNote}
        ${st.all.n ? `<div class="cta-row" style="margin:8px 0 0"><button class="btn ghost" id="jReport">${ico('download', 18)}Printable report for parents' evening</button></div>` : ''}</div>
      <div class="panel"><h2 class="ptitle">What to do next</h2>${nextBox}</div>
      <div class="panel"><h2 class="ptitle">What has moved</h2>${movedList}</div>
      <div class="panel"><h2 class="ptitle">What is stuck</h2>${stuckList}</div>
      ${opsPanel(st)}
      ${lessonsPanel(st)}
      ${guidedPanel(st)}
      <p class="hint">History is kept per skill per day on this device, for about a year, and is included in backups. Resetting a learner's progress clears it.</p>`);
    on('#back', 'click', () => parentView('progress'));
    on('#jPractise', 'click', () => start(SK[nx.id].skill.name, [nx.id]));
    on('#pvToday2', 'click', goToday);
    on('#jReport', 'click', report);
    onAll('[data-jtopic]', 'click', (el) => journeyTopic(el.dataset.jtopic));
    wireJourneyLinks(null);
  }


  /* ---------- PRINTABLE REPORT (one page for parents' evening) ---------- */
  const longDay = (key) => new Date(key.replace(/-/g, '/')).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  /* While the report is open the PDF/print file is named after the learner and the date */
  let printTitle = null;
  window.addEventListener('beforeprint', () => { if (screen.name === 'week') { printTitle = document.title; document.title = (store.name || 'Learner') + ' - Year 4 maths this week - ' + today(); } if (screen.name === 'report') { printTitle = document.title; document.title = (store.name || 'Learner') + ' - Year 4 maths progress report - ' + today(); } });
  window.addEventListener('afterprint', () => { if (printTitle !== null) { document.title = printTitle; printTitle = null; } });

  function report() {
    stopMtc();
    screen = { name: 'report' };
    const st = story(), who = store.name ? esc(store.name) : 'This learner', lvlTxt = (x) => x == null ? '–' : x.toFixed(1);
    const lvl = (x) => (x == null ? '' : 'Level ' + x);
    let summary;
    if (!st.all.n) {
      summary = `<p>No practice has been recorded since tracking began on <b>${longDay(st.since)}</b>, so there is nothing to report yet.</p>`;
    } else {
      const d = st.recent.n && st.prior.n ? Math.round((st.recent.acc - st.prior.acc) * 100) : null;
      const cmp = d == null ? '' : ` ${Math.abs(d) < 3 ? 'About the same as' : d > 0 ? 'Up from' : 'Down from'} <b>${pct(st.prior.acc)}</b> in the 2 weeks before.`;
      summary = `<p>Since <b>${longDay(st.since)}</b>, ${who} has practised on <b>${plural(st.activeDays, 'day')}</b> and answered <b>${plural(st.all.n, 'question')}</b> first time, <b>${pct(st.all.acc)}</b> right.${st.earlyAll ? ' ' + earlyTag : ''}</p>
        <p>${st.recent.n ? `In the last 2 weeks: <b>${pct(st.recent.acc)}</b> right first time (${plural(st.recent.n, 'question')}).${cmp}${st.earlyRecent ? ' ' + earlyTag : ''}` : 'Nothing practised in the last 2 weeks.'}</p>`;
    }
    const mm = st.mastery, dm = mm.secure1 - mm.secure0;
    const rrow = (lab, c, n) => `<div class="srow"><span class="slab">${lab}</span><span class="snum"><b>${n}</b> secure</span>${stateBar(c, lab)}</div>`;
    const headline = `<section class="rmastery"><p class="jbig"><b>${mm.secure1}</b> of ${mm.total} skills secure${dm > 0 ? `, <span class="rtrend">up from <b>${mm.secure0}</b> at the start</span>` : dm < 0 ? `, <span class="rtrend">down from <b>${mm.secure0}</b> at the start</span>` : mm.secure1 ? ', the same as at the start' : ''}</p>
      ${rrow('At the start', mm.start, mm.secure0)}${rrow('Now', mm.now, mm.secure1)}
      <p class="rkey">${STATE_KEYS.map((k) => `<span><i class="sg sg-${k} sw"></i>${stateLabel(k)} ${mm.now[k]}</span>`).join('')}</p></section>`;
    const pov = pathOv();
    const topicRows = st.byTopic.map((t) => `<tr><td>${t.icon} ${esc(t.title)}</td><td>${t.secure0} <span aria-hidden="true">→</span><span class="vh"> to </span> ${t.secure1} of ${t.total}</td><td class="rbar">${stateBar(t.now, t.title)}</td><td>${esc(PATH.short(pov.topics.find((x) => x.id === t.id)))}</td></tr>`).join('');
    const MAXM = 5, MAXS = 4;
    const moved = st.moved.length ? `<ul class="review">${st.moved.slice(0, MAXM).map((x) => {
      const bits = [];
      if (x.start != null && x.now != null && x.now > x.start && x.n > 0) bits.push(`${lvl(x.start)} → ${lvl(x.now)}`);
      if (x.statusFrom && x.statusTo && x.statusFrom !== x.statusTo && D.STATUS[x.statusTo].rank > D.STATUS[x.statusFrom].rank) bits.push(`check-up: ${D.STATUS[x.statusFrom].label} → ${D.STATUS[x.statusTo].label}`);
      return `<li><span class="mark y">${ico('check', 16)}</span><div>${esc(SK[x.id].skill.name)} <small>· ${bits.join(' · ')}</small>${x.early ? ' ' + earlyTag : ''}</div></li>`;
    }).join('')}</ul>${st.moved.length > MAXM ? `<p class="hint">And ${st.moved.length - MAXM} more.</p>` : ''}` : '<p>Nothing has moved up yet.</p>';
    const stuck = st.stuck.length ? `<ul class="review">${st.stuck.slice(0, MAXS).map((x) =>
      `<li><span class="mark a">~</span><div>${esc(SK[x.id].skill.name)} <small>· ${x.w21.c} of ${x.w21.n} right first time in the last 3 weeks (${pct(x.w21.c / x.w21.n)})</small>${x.w21.n < HX.EARLY_SKILL ? ' ' + earlyTag : ''}${whyHTML(HX.whyFor(x.id, x.w21))}</div></li>`).join('')}</ul>${st.stuck.length > MAXS ? `<p class="hint">And ${st.stuck.length - MAXS} more.</p>` : ''}`
      : '<p>Nothing is stuck right now.</p>';
    const nx = st.next;
    const next = nx && nx.kind === 'stuck'
      ? `<p><b>${esc(SK[nx.id].skill.name)}</b>: ${nx.w21.c} of ${nx.w21.n} right first time over the last 3 weeks.${nx.w21.n < HX.EARLY_SKILL ? ' ' + earlyTag : ''}</p>${whyTip(HX.whyFor(nx.id, nx.w21))}`
      : nx ? `<p><b>${esc(SK[nx.id].skill.name)}</b> was marked <b>${D.STATUS[nx.status].label}</b> in the check-up and has had little practice in the last 3 weeks.</p>`
      : '<p>Nothing stands out. Keep going with a little regular practice.</p>';

    set(`
      <div class="noprint reportbar">
        ${backBtn('Progress journey')}
        <button class="btn" id="rPrint">${ico('download', 18)}Print or save as PDF</button>
      </div>
      <p class="hint noprint">This is how the page will look on paper (A4). In the print window choose "Save as PDF" to keep a copy.</p>
      <article class="report" id="report" aria-label="Progress report">
        <header class="rhead"><div><h1>Year 4 maths: progress report</h1><p class="rwho"><b>${who}</b> · rank ${esc(rankNow().name)}</p></div><p class="rdate">${longDay(today())}</p></header>
        ${headline}
        <section>${summary}${st.all.n ? weeksChart(st.weeks, true) : ''}</section>
        <section><h2>By topic: skills secure, at the start and now</h2>
          <table class="stats"><thead><tr><th>Topic</th><th>Secure, start → now</th><th>All skills in the topic, now</th><th>Checkpoint</th></tr></thead><tbody>${topicRows}</tbody></table>
          <p class="hint">Secure includes Strong. "At the start" is the first check-up, or what she had done before tracking began.</p>
          <p id="rPath"><b>${esc(PATH.line(pov))}</b> ${esc(PPR.line(store.papers))}</p></section>
        <div class="rcols"><section><h2>What has moved</h2>${moved}</section><section><h2>What is stuck</h2>${stuck}</section></div>
        <section><h2>Suggested next step</h2>${next}</section>
        <footer class="rfoot">First-try answers only. "Early indication" means fewer questions than we would want for a firm conclusion. Paler bars in the chart are weeks with fewer than 5 questions. Recorded from ${longDay(st.since)} on one device; this is practice, not an assessment. Checkpoint: a ${PATH.COUNT}-question practice paper on one topic, passed at ${Math.round(PATH.PASS * 100)}%.</footer>
      </article>`);
    on('#back', 'click', journey);
    on('#rPrint', 'click', () => window.print());
  }


  /* ---------- REVIEW SCHEDULE (parent view) ---------- */
  const STAGE = ['1st review', '2nd review', '3rd review', '4th review'];
  function reviewPanel() {
    const t = today(), sm = Rv.summary(store.skills, t), due = Rv.due(store.skills, t), up = Rv.upcoming(store.skills, t);
    const why = how('<p>Skills come back about 1 day, 1 week, 2 weeks and 2 months after she last got them right. A good review pushes the next one further away and a poor one brings it back sooner. Only first-try answers count, and a round that is not finished changes nothing.</p>');
    if (!sm.scheduled) return `<div class="panel" id="reviewPanel"><h2 class="ptitle">Review schedule</h2><p>Nothing is scheduled yet.</p>${how('<p>A skill joins the schedule when she gets at least 2 first-try answers in a round and 75% of them right.</p>') + why}</div>`;
    const rows = due.slice(0, 8).map((d) => ({ id: d.id, box: d.box, text: d.overdue > 0 ? 'overdue by ' + d.overdue + ' day' + (d.overdue === 1 ? '' : 's') : 'due today' }))
      .concat(up.slice(0, Math.max(0, 8 - due.length)).map((u) => ({ id: u.id, box: u.box, text: whenText(u.due) })));
    return `<div class="panel" id="reviewPanel"><h2 class="ptitle">Review schedule</h2>
      <p><span class="chip">${sm.dueNow} due now</span><span class="chip">${sm.thisWeek} in the next 7 days</span><span class="chip">${sm.scheduled} in the schedule</span></p>
      <div class="tablewrap"><table class="stats"><thead><tr><th>Skill</th><th>Next review</th><th>Stage</th></tr></thead><tbody>${rows.map((r) =>
        `<tr><td>${esc(SK[r.id].skill.name)}</td><td>${r.text}</td><td>${r.box < STAGE.length ? STAGE[r.box] : 'Long-term'}</td></tr>`).join('')}</tbody></table></div>
      ${sm.scheduled > rows.length ? `<p class="hint">Showing the next ${rows.length} of ${sm.scheduled}. The full list is in the All skills table.</p>` : ''}
      <div class="cta-row" style="margin:8px 0 0"><button class="btn" id="pvToday">${ico('history', 18)}Start today's practice</button></div>${why}</div>`;
  }

  /* ---------- REPORT A PROBLEM WITH A QUESTION ---------- */
  /* A Listen button (only on a device that can speak). what: the words for the tip, e.g. "the question". */
  const listenHTML = (id, what) => `<button class="flagbtn listenbtn" id="${id}" type="button" aria-pressed="false" data-tip="Read ${what} aloud" aria-description="Read ${what} aloud">${ico('speaker', 16)}<span>Listen</span></button>`;
  const qhead = (title) => `<div class="qhead"><div class="qmeta">${title}</div>
    <div class="qtools">${SP ? listenHTML('listenBtn', 'the question') : ''}
    <button class="flagbtn" id="flagBtn" type="button" aria-expanded="false" aria-controls="flagForm" data-tip="Report a problem with this question" aria-description="Report a problem with this question">${ico('flag', 15)}<span>Report</span></button></div></div>`;
  /* The Listen button: reads the question aloud, and stops if pressed again. "Read every question" (Parent view) does it by itself. */
  function initListen(q) {
    const start = wireListen($app.querySelector('#listenBtn'), () => q.prompt, 'the question');
    if (start && prefs.readAuto === 'on') start();
  }
  /* Make a Listen button read aloud, and stop if pressed again. what() gives the HTML to read and is looked at when the button is
     pressed, so a lesson step revealed since is read too. Returns the function that starts reading (or null with no button). */
  function wireListen(btn, what, noun) {
    if (!btn || !SP) return null;
    const label = (on) => { btn.setAttribute('aria-pressed', String(on)); btn.dataset.tip = on ? 'Stop reading' : 'Read ' + noun + ' aloud'; btn.querySelector('span').textContent = on ? 'Stop' : 'Listen'; };
    const start = () => { label(true); if (!SP.speak(what(), { speed: prefs.readSpeed, onend: () => { if (btn.isConnected) label(false); } })) label(false); };
    btn.addEventListener('click', () => { if (btn.getAttribute('aria-pressed') === 'true') { SP.stop(); label(false); } else start(); });
    return start;
  }
  const flagPanel = () => `
    <form class="flagpanel hide" id="flagForm" autocomplete="off">
      <p class="flagq"><b>What is wrong with this question?</b></p>
      <div class="reasons">${Object.keys(F.REASONS).map((k, i) => `<label class="reason"><input type="radio" name="reason" value="${k}"${i === 0 ? ' checked' : ''}><span>${esc(F.REASONS[k])}</span></label>`).join('')}</div>
      <input class="flagnote" name="note" maxlength="200" placeholder="Add a note (optional)" aria-label="Note about the problem">
      <div class="actions"><button class="btn small" type="submit">Save report</button><button class="btn ghost small" type="button" id="flagCancel">Cancel</button></div>
    </form>
    <p class="flagthanks hide" id="flagThanks" role="status">Thanks, saved. A grown-up can see it in the Parent view.</p>`;

  function initFlag(getQ, ctx) {
    const btn = $app.querySelector('#flagBtn'), form = $app.querySelector('#flagForm'), thanks = $app.querySelector('#flagThanks');
    if (!btn || !form) return;
    const close = () => { form.classList.add('hide'); btn.setAttribute('aria-expanded', 'false'); };
    btn.addEventListener('click', () => {
      const open = form.classList.contains('hide');
      form.classList.toggle('hide', !open); thanks.classList.add('hide');
      btn.setAttribute('aria-expanded', String(open));
      if (open) { const r = form.querySelector('input[type=radio]:checked'); if (r) r.focus(); }
    });
    form.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); btn.focus(); } });
    $app.querySelector('#flagCancel').addEventListener('click', () => { close(); btn.focus(); });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = getQ(), c = ctx(), input = $app.querySelector('#a');
      const info = SK[q.skill];
      db.flags = F.add(db.flags, F.make({
        q, uid: q.uid, topicTitle: info.topic.title, skillName: info.skill.name, level: q.lvl,
        given: input ? input.value.trim() : '', answered: c.answered, reason: form.elements.reason.value, note: form.elements.note.value, answerText: F.plain(M.answerHTML(q)),
      }));
      save();
      close(); thanks.classList.remove('hide');
      btn.classList.add('done'); btn.querySelector('span').textContent = 'Reported';
      btn.focus();
    });
  }

  /* ---------- BACKUP, RESTORE AND REPORTED QUESTIONS (parent view) ---------- */
  let notice = null;
  const noticeHTML = () => { const n = notice; notice = null; return n ? `<div class="notice" role="status">${esc(n)}</div>` : ''; };
  const day = () => RW.dayKey(new Date());
  const slug = (t) => String(t || 'learner').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 20) || 'learner';
  function downloadFile(text, name, type) {
    const url = URL.createObjectURL(new Blob([text], { type: type || 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  const fmtDate = (ts) => new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  /* After a first finished round, ask the browser not to clear this site's storage (once per device; Chrome and Safari decide quietly). */
  function askToKeepData() {
    if (prefs.persistAsked || !M.pwa) return;
    prefs.persistAsked = true; save();
    M.pwa.protect();
  }

  /* Appearance: device settings (every learner on this device), applied by js/theme.js */
  const APPEARANCE = [
    ['theme', 'auto', 'Colour', [['auto', 'Automatic', 'follows this device'], ['light', 'Light', ''], ['dark', 'Dark', 'easier on the eyes in the evening']]],
    ['textSize', 'normal', 'Text size', [['normal', 'Normal', ''], ['large', 'Large', ''], ['larger', 'Larger', '']]],
    ['font', 'default', 'Font', [['default', 'Standard', ''], ['readable', 'Easy-read', 'clearer letter shapes']]],
    ['mascot', 'on', 'Tiger mascot', [['on', 'On', 'says hello and cheers you on'], ['off', 'Off', 'no tiger']], 'mascot'],
    ['celebrate', 'on', 'Celebrations', [['on', 'On', 'confetti for big moments'], ['off', 'Calm', 'no confetti']]],
    ['sound', 'off', 'Sounds', [['off', 'Off', 'silent'], ['on', 'On', 'short sounds for answers and big moments']], 'sound'],
    ['readAuto', 'off', 'Read every question aloud', [['off', 'Off', 'tap Listen to hear one'], ['on', 'On', 'as each question appears']], 'speech'],
    ['readSpeed', 'normal', 'Speaking speed', [['normal', 'Normal', ''], ['slow', 'Slower', '']], 'speech'],
  ].filter((r) => (r[4] !== 'speech' || SP) && (r[4] !== 'sound' || SD) && (r[4] !== 'mascot' || MA));
  const choiceRows = (rows) => rows.map(([key, dflt, label, opts]) => `<p class="plabel" id="ap-${key}">${label}</p>
      <div class="choices" role="group" aria-labelledby="ap-${key}">${opts.map(([v, t, sub]) => `<button type="button" class="choicebtn" data-appearance="${key}" data-value="${v}" aria-pressed="${(prefs[key] || dflt) === v ? 'true' : 'false'}">${t}${sub ? `<small>${sub}</small>` : ''}</button>`).join('')}</div>`).join('');
  function appearancePanel() {
    return `<div class="panel" id="appearancePanel"><h2 class="ptitle">Appearance</h2>
      <p>Saved on this device, for every learner on it.</p>
      ${choiceRows(APPEARANCE.filter((r) => r[4] !== 'speech'))}
      ${SD ? `<div class="cta-row" style="margin-top:6px"><button type="button" class="btn ghost small" id="soundTest">${ico('speaker', 16)}Hear the sounds</button></div>` : ''}
    </div>`;
  }
  /* Only on a device that can speak; otherwise there is nothing to set */
  function readAloudPanel() {
    if (!SP) return '';
    return `<div class="panel" id="readAloudPanel"><h2 class="ptitle">Read aloud</h2>
      ${choiceRows(APPEARANCE.filter((r) => r[4] === 'speech'))}
      <p class="plabel">Try the voice</p><div class="cta-row"><button type="button" class="btn ghost small" id="speechTest">${ico('speaker', 16)}Hear a sample</button></div>
      ${how("<p>It uses this device's own voice, so it sounds different on a tablet, phone or laptop. Listen reads the question, the explanation after a wrong answer, and each page of a lesson, but only ever the words, never the picture. <i>Read every question</i> does the questions by itself; the rest is read when she taps Listen.</p>")}
    </div>`;
  }
  // keep the buttons and the menu in step with the setting, whoever changed it (this panel, the menu toggle, or the device)
  function syncAppearance() {
    $app.querySelectorAll('[data-appearance]').forEach((b) => {
      const row = APPEARANCE.find((r) => r[0] === b.dataset.appearance);
      b.setAttribute('aria-pressed', String((prefs[row[0]] || row[1]) === b.dataset.value));
    });
  }
  document.addEventListener('y4theme', () => { renderNav(); syncAppearance(); });
  const KEYPAD_CHOICES = [['auto', 'Automatic', 'on touch screens'], ['on', 'Always on', ''], ['off', 'Off', 'use the keyboard']];
  function keypadPanel() {
    const cur = prefs.keypad === 'on' || prefs.keypad === 'off' ? prefs.keypad : 'auto';
    return `<div class="panel" id="keypadPanel"><h2 class="ptitle">Answering</h2>
      <p>Number pad under the answer box</p>
      <div class="choices" role="group" aria-label="Number pad">${KEYPAD_CHOICES.map(([v, t, sub]) => `<button type="button" class="choicebtn" data-keypad="${v}" aria-pressed="${cur === v ? 'true' : 'false'}">${t}${sub ? `<small>${sub}</small>` : ''}</button>`).join('')}</div>
      ${how('<p>A number pad can sit under the answer box, so a child taps the answer instead of using the device keyboard. Automatic shows it on tablets and phones and not on a laptop with a mouse.</p>')}</div>`;
  }

  function installPanel() {
    const P = M.pwa;
    let how;
    if (!P) how = '';
    else if (P.standalone()) how = '<p><b>Installed.</b> It opens like an app and works without internet.</p>';
    else if (P.canPrompt()) how = `<p>Put it on this device's home screen or app list, so it opens like an app and works without internet.</p>
      <div class="cta-row" style="margin-bottom:8px"><button class="btn" id="installBtn">${ico('download', 18)}Install on this device</button></div>`;
    else if (P.isApple()) how = '<p>To put it on the home screen: tap the <b>Share</b> button in Safari, then <b>Add to Home Screen</b>. It then opens like an app and works without internet.</p>';
    else if (P.supported()) how = `<p>To install it: open the browser's menu and choose <b>Install app</b> or <b>Add to Home screen</b>. It then opens like an app and works without internet.</p>`;
    else how = '<p>Installing needs the secure web address (https). A file on the computer, or a home-network address, can still be used in the browser.</p>';
    return `<div class="panel" id="installPanel"><h2 class="ptitle">Install and keep safe</h2>${how}
      <p class="hint" id="storageNote" role="status"></p></div>`;
  }

  function wireInstallPanel() {
    on('#installBtn', 'click', () => { M.pwa.promptInstall().then(refreshParent); });
    const note = $app.querySelector('#storageNote');
    if (!note || !M.pwa) return;
    M.pwa.isProtected().then((ok) => {
      const el = $app.querySelector('#storageNote'); if (!el) return;
      el.textContent = ok === true ? 'This browser has agreed to keep your data unless you clear it yourself. A backup is still the safe copy.'
        : ok === false ? "This browser may clear this site's data if the device runs short of space or the site isn't opened for a while. A backup file below is the safe copy."
        : '';
    });
  }

  function backupPanel() {
    const hasWork = db.order.some((id) => { const pr = db.profiles[id]; return pr.sessions.length + pr.mtc.history.length >= 3; });
    return `<div class="panel" id="backupPanel"><h2 class="ptitle">Back up and restore</h2>
      <p class="hint" style="margin-top:-2px">${prefs.lastBackup ? 'Last backup: ' + fmtDate(prefs.lastBackup) + '.' : 'No backup yet.'}${hasWork && (!prefs.lastBackup || Date.now() - prefs.lastBackup > 14 * 864e5) ? ' <b>It is worth making one.</b>' : ''}</p>
      <div class="cta-row" style="margin-bottom:8px">
        <button class="btn" id="bkAll">${ico('download', 18)}Download backup (${db.order.length > 1 ? 'all ' + db.order.length + ' learners' : 'everything'})</button>
        ${db.order.length > 1 ? `<button class="btn ghost" id="bkOne">${ico('download', 18)}${esc(store.name || 'This learner')} only</button>` : ''}
        <button class="btn ghost" id="restoreBtn">${ico('upload', 18)}Restore from a file…</button>
        <input type="file" id="restoreFile" accept=".json,application/json" class="vh" aria-label="Choose a backup file" tabindex="-1">
      </div>
      <div id="restoreOut" role="status"></div>
      ${how("<p>Everything is stored in this browser only, so clearing the browser's data would lose it. A backup file is a safe copy, and also a way to move a learner to another device.</p>")}</div>`;
  }

  function flagsPanel() {
    const fl = db.flags.slice().reverse();
    if (!fl.length) return `<div class="panel" id="flagsPanel"><h2 class="ptitle">Reported questions</h2><p>None yet.</p>${how('<p>If a question looks wrong or confusing, the <b>Report</b> button on it saves it here so it can be fixed.</p>')}</div>`;
    return `<div class="panel" id="flagsPanel"><h2 class="ptitle">Reported questions <span class="chip">${fl.length}</span></h2>
      <p class="hint" style="margin-top:-2px">Copy these and send them to whoever looks after the site, so the questions can be fixed.</p>
      <ul class="review flaglist">${fl.slice(0, 10).map((f) => `<li><span class="mark a">${ico('flag', 14)}</span>
        <div><b>${esc(f.topic)} › ${esc(f.skillName || f.skill)}</b>${f.level ? ` <small>· level ${f.level}</small>` : ''}<br>
          <span class="pill s-gap">${esc(F.REASONS[f.reason] || f.reason)}</span> ${esc(f.prompt)}<br>
          <small>Expected: <b>${esc(f.answerText || f.answer)}</b>${f.given ? ' · typed: ' + esc(f.given) : ''}${f.note ? ' · “' + esc(f.note) + '”' : ''} · ${fmtDate(f.ts)}</small></div>
        <button class="iconbtn flagdel" data-flagdel="${esc(f.id)}" aria-label="Remove this report" data-tip="Remove this report">${ico('close', 16)}</button></li>`).join('')}</ul>
      ${fl.length > 10 ? `<p class="hint">Showing the latest 10 of ${fl.length}. Copying includes all of them.</p>` : ''}
      <div class="cta-row" style="margin:8px 0 0"><button class="btn" id="flagCopy">Copy for sending</button>
        <button class="btn ghost" id="flagDownload">${ico('download', 18)}Download with pictures</button><button class="btn ghost" id="flagClear">Clear all…</button></div>
      <div id="flagCopyOut"></div></div>`;
  }

  function readFileText(file) {
    return new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.onerror = () => reject(r.error); r.readAsText(file); });
  }

  function wireParentTools() {
    wireInstallPanel();
    onAll('[data-appearance]', 'click', (el) => { prefs[el.dataset.appearance] = el.dataset.value; save(); TH.apply(prefs); if (el.dataset.appearance === 'sound') sfx('right'); }); // switching it on answers with a sound
    on('#soundTest', 'click', () => { if (SD) { SD.play('right'); setTimeout(() => SD.play('wrong'), 600); setTimeout(() => SD.play('medium'), 1300); } });
    on('#speechTest', 'click', () => { if (SP) SP.speak('3 × 4 = ?', { speed: prefs.readSpeed }); });
    // the buttons change in place (no redraw), so keyboard focus stays where it was
    onAll('[data-keypad]', 'click', (el) => { prefs.keypad = el.dataset.keypad; save(); $app.querySelectorAll('[data-keypad]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.keypad === prefs.keypad))); });
    // --- reported questions
    onAll('[data-flagdel]', 'click', (el) => { db.flags = db.flags.filter((f) => f.id !== el.dataset.flagdel); save(); refreshParent(); });
    on('#flagClear', 'click', () => { if (confirm('Remove all ' + db.flags.length + ' reported questions?')) { db.flags = []; save(); refreshParent(); } });
    on('#flagDownload', 'click', () => downloadFile(JSON.stringify({ format: 'year4-maths-reported-questions', version: 1, exported: new Date().toISOString(), flags: db.flags }, null, 1), 'year4-maths-reported-questions-' + day() + '.json'));
    on('#flagCopy', 'click', async () => {
      const text = F.toText(db.flags, new Date()), out = $app.querySelector('#flagCopyOut');
      out.innerHTML = '<textarea class="copybox" id="copyBox" readonly rows="9" aria-label="The reported questions as text"></textarea><p class="hint" id="copyMsg"></p>';
      const box = $app.querySelector('#copyBox'); box.value = text; box.focus(); box.select();
      let copied = false;
      try { await navigator.clipboard.writeText(text); copied = true; } catch (e) { /* not allowed here: the text is selected for a manual copy */ }
      $app.querySelector('#copyMsg').textContent = copied ? 'Copied. Paste it into a message.' : 'Select all of the text above and copy it.';
    });

    // --- backup
    on('#bkAll', 'click', () => {
      downloadFile(B.stringify(B.make(db.order.map((id) => db.profiles[id]), db.flags)), 'year4-maths-backup-' + day() + '.json');
      prefs.lastBackup = Date.now(); save(); notice = 'Backup downloaded. Keep the file somewhere safe.'; refreshParent();
    });
    on('#bkOne', 'click', () => {
      downloadFile(B.stringify(B.make([store], [])), 'year4-maths-' + slug(store.name) + '-' + day() + '.json');
      prefs.lastBackup = Date.now(); save(); notice = 'Backup of ' + (store.name || 'this learner') + ' downloaded. Keep the file somewhere safe.'; refreshParent();
    });

    // --- restore
    const out = $app.querySelector('#restoreOut'), fileIn = $app.querySelector('#restoreFile');
    if (!fileIn) return;
    const problem = (msg) => { out.innerHTML = `<div class="notice bad" role="alert">${esc(msg)}</div>`; };
    on('#restoreBtn', 'click', () => { fileIn.value = ''; fileIn.click(); });
    fileIn.addEventListener('change', async () => {
      const file = fileIn.files && fileIn.files[0];
      if (!file) return;
      if (file.size > B.MAX_BYTES) { problem('That file is too big to be a backup.'); return; }
      let text;
      try { text = await readFileText(file); } catch (e) { problem("That file couldn't be read."); return; }
      const r = B.parse(text);
      if (!r.ok) { problem(r.error); return; }
      out.innerHTML = `<div class="restorebox"><b>Backup from ${r.exported ? esc(fmtDate(Date.parse(r.exported) || Date.now())) : 'an unknown date'}</b> · ${r.learners.length} learner${r.learners.length === 1 ? '' : 's'}${r.flags.length ? ' · ' + r.flags.length + ' reported question' + (r.flags.length === 1 ? '' : 's') : ''}
        <ul>${r.learners.map((l) => { const d = B.describe(l); return `<li><b>${esc(d.name)}</b> · ${plural(d.stars, 'star')} · ${d.skills} skills practised · ${d.checked} of ${M.topics.length} topics checked</li>`; }).join('')}</ul>
        ${r.truncated ? `<p class="hint">Only the first ${B.MAX_LEARNERS} learners in the file are used.</p>` : ''}
        <div class="cta-row" style="margin:6px 0 0"><button class="btn" id="rsAdd">Add as new learner${r.learners.length === 1 ? '' : 's'}</button>
          <button class="btn ghost" id="rsReplace">Replace everything on this device…</button><button class="link" id="rsCancel" type="button">Cancel</button></div>
        <p class="hint">“Add” keeps everything already on this device. “Replace” swaps it all for the backup.</p></div>`;
      on('#rsCancel', 'click', () => { out.innerHTML = ''; });
      on('#rsAdd', 'click', () => {
        if (db.order.length + r.learners.length > B.MAX_LEARNERS) {
          // keep the choices on screen: the message points at "Replace"
          let w = out.querySelector('#restoreWarn');
          if (!w) { w = document.createElement('div'); w.id = 'restoreWarn'; w.className = 'notice bad'; w.setAttribute('role', 'alert'); out.querySelector('.restorebox').prepend(w); }
          w.textContent = `There is room for ${B.MAX_LEARNERS} learners on a device. Remove one first, or choose Replace.`;
          return;
        }
        const taken = db.order.map((id) => db.profiles[id].name);
        r.learners.forEach((l) => { l.name = B.uniqueName(l.name, taken); taken.push(l.name); const id = newId(); db.profiles[id] = l; db.order.push(id); });
        db.flags = F.merge(db.flags, r.flags); save(); lastNav = '';
        notice = `Added ${r.learners.length} learner${r.learners.length === 1 ? '' : 's'} from the backup. Switch learner from the bottom of the sidebar.`; refreshParent();
      });
      on('#rsReplace', 'click', () => {
        if (!confirm('This replaces everything on this device (all learners, their progress and reported questions) with the backup. It cannot be undone. Continue?')) return;
        db.profiles = {}; db.order = [];
        r.learners.forEach((l) => { const id = newId(); db.profiles[id] = l; db.order.push(id); });
        db.current = db.order[0]; store = db.profiles[db.current]; db.flags = r.flags; save(); lastNav = '';
        notice = `Restored ${r.learners.length} learner${r.learners.length === 1 ? '' : 's'} from the backup.`; refreshParent();
      });
    });
  }

  /* ---------- LEARNERS (more than one child on a device) ---------- */
  function switchProfile(id) { if (!db.profiles[id]) return; stopMtc(); db.current = id; store = db.profiles[id]; lastNav = ''; save(); home(); }
  function addProfile() { stopMtc(); const id = newId(); db.profiles[id] = blank(); db.order.push(id); db.current = id; store = db.profiles[id]; lastNav = ''; save(); home(); }
  function deleteProfile(id) {
    if (db.order.length < 2) return;
    delete db.profiles[id]; db.order = db.order.filter((x) => x !== id);
    if (db.current === id) { db.current = db.order[0]; store = db.profiles[db.current]; lastNav = ''; }
    save();
  }
  function profilesView() {
    stopMtc(); DG = null;
    screen = { name: 'profiles' };
    set(`
      ${backBtn('Back')}
      ${pageHead(ico('user', 26), "Who's practising?", 'Each learner has their own levels, stars and check-up results on this device.', '#4263eb')}
      <section class="panel"><div class="learners">${db.order.map((id) => {
        const pr = db.profiles[id];
        return `<button class="learner${id === db.current ? ' on' : ''}" data-learner="${id}"><span class="avatar" aria-hidden="true" data-i="${pr.name ? esc(pr.name.trim().charAt(0).toUpperCase()) : '?'}"></span>
          <span class="lmeta"><b>${esc(pr.name || 'New learner')}</b><small>${plural(pr.stars, 'star')}</small></span>${id === db.current ? '<span class="chip">Current</span>' : ''}</button>`;
      }).join('')}
        <button class="learner add" id="addLearner"><span class="avatar plus" aria-hidden="true">+</span><span class="lmeta"><b>Add a learner</b><small>For a friend or sibling</small></span></button></div></section>`);
    on('#back', 'click', home);
    onAll('[data-learner]', 'click', (el) => switchProfile(el.dataset.learner));
    on('#addLearner', 'click', addProfile);
  }

  /* ---------- FIND MY GAPS (check-ups) ---------- */
  let DG = null; // current check-up run
  const termFirst = () => M.topics.slice().sort((a, b) => b.skills.filter((k) => inTerm(k.id)).length - a.skills.filter((k) => inTerm(k.id)).length);
  const diagPill = (status) => `<span class="pill s-${status}">${D.STATUS[status].label}</span>`;
  const fmtDay = (ts) => new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

  function diagHub() {
    stopMtc(); DG = null;
    screen = { name: 'diag' };
    const ds = store.diag.skills;
    const done = D.topicsComplete(M.topics, ds), focus = D.focus(ds);
    set(`
      ${backBtn('Home')}
      ${pageHead(ico('search', 26), 'Find my gaps', 'Short check-ups that show what you already know and what to practise next. It is not a test score, and some questions will be harder. That is normal. Say "Not sure" if you do not know.', '#7950f2')}
      <section class="panel">
        <div class="diagtop"><span><b>${done} of ${M.topics.length}</b> topics checked</span><div class="meter" style="--c:#7950f2;max-width:260px"><i style="width:${Math.round((done / M.topics.length) * 100)}%"></i></div></div>
        ${focus.length ? `<h2 class="ptitle" style="margin-top:16px">Practise these next</h2>
          <p>${focus.slice(0, 8).map((id) => `<span class="chip">${esc(SK[id].skill.name)}</span>`).join('')}${focus.length > 8 ? `<span class="chip">+${focus.length - 8} more</span>` : ''}</p>
          ${LSN.forSkills(focus).length ? `<button class="btn" id="diagLearn">${ico('play', 18)}Learn first</button> ` : ''}<button class="btn${LSN.forSkills(focus).length ? ' ghost' : ''}" id="diagPractice">${ico('play', 18)}Practise these</button>` : ''}
      </section>
      <section class="panel"><h2 class="ptitle">Check-ups</h2>
        ${termFirst().map((t) => {
          const sum = D.topicSummary(t, ds), pin = t.skills.some((k) => inTerm(k.id));
          const when = sum.complete ? Math.max(...t.skills.map((k) => ds[k.id].ts || 0)) : 0;
          return `<div class="drow"><span class="tile" style="--c:${t.color}">${t.icon}</span>
            <div class="dtext"><div class="dhead"><b>${t.title}</b>${pin ? `<span class="badge-inline">${ico('pin', 12)}This term</span>` : ''}</div>
              <div class="dbar" role="img" aria-label="${sum.checked} of ${sum.total} skills checked">${t.skills.map((k) => `<i class="seg ${ds[k.id] ? ds[k.id].status : 'none'}" data-tip="${esc(k.name)}${ds[k.id] ? ': ' + D.STATUS[ds[k.id].status].label : ''}"></i>`).join('')}</div>
              <small>${sum.complete ? 'Done ' + fmtDay(when) : sum.checked ? sum.checked + ' of ' + sum.total + ' skills checked' : 'Not started · about ' + Math.round(sum.total * 2.5) + ' questions'}</small></div>
            <button class="btn small${sum.complete ? ' ghost' : ''}" data-diag="${t.id}" data-mode="${sum.complete ? 'redo' : 'go'}">${sum.complete ? 'Do again' : sum.checked ? 'Continue' : 'Start'}</button></div>`;
        }).join('')}
        <p class="hint">${['strong', 'secure', 'building', 'gap'].map((k) => `<span class="legend"><i class="seg ${k}"></i>${D.STATUS[k].label}</span>`).join('')}<span class="legend"><i class="seg none"></i>Not checked</span></p>
      </section>`);
    on('#back', 'click', home);
    on('#diagPractice', 'click', () => start('Practise next', focus.slice(0, 12)));
    on('#diagLearn', 'click', () => lessonStart(LSN.forSkills(focus), focus.slice(0, 12), 'Practise next'));
    onAll('[data-diag]', 'click', (el) => diagStart(el.dataset.diag, el.dataset.mode === 'redo'));
  }

  function diagStart(topicId, redo) {
    stopMtc();
    const t = M.topics.find((x) => x.id === topicId);
    let queue = t.skills.map((k) => k.id);
    const pending = queue.filter((id) => !store.diag.skills[id]);
    if (!redo && pending.length) queue = pending;
    DG = { topicId, queue, idx: 0, hist: [], seen: new Set(), asked: 0, correct: 0, newly: {}, q: null };
    diagNext();
  }

  /* Move on to the next question, finishing any skill whose check is complete */
  function diagNext() {
    for (;;) {
      if (DG.idx >= DG.queue.length) return diagFinish();
      const id = DG.queue[DG.idx], plan = D.plan(DG.hist);
      if (plan.done) {
        const before = rec(id).lvl;
        D.apply(rec(id), plan.done, DG.hist);
        store.diag.skills[id] = { status: plan.done, lvl: D.STATUS[plan.done].lvl, ts: Date.now() };
        HX.checkup(store.hist, today(), id, plan.done, before, rec(id).lvl);
        DG.newly[id] = plan.done; DG.idx++; DG.hist = []; save();
        continue;
      }
      let q, tries = 0;
      do { q = SK[id].skill.gen(plan.ask); tries++; } while (DG.seen.has(q.prompt + (q.visual || '')) && tries < 15);
      DG.seen.add(q.prompt + (q.visual || ''));
      q.skill = id; q.askLvl = plan.ask; q.lvl = plan.ask; q.uid = newUid();
      DG.q = q;
      return diagDraw();
    }
  }

  function diagDraw() {
    screen = { name: 'play' };
    const q = DG.q, t = M.topics.find((x) => x.id === DG.topicId), n = DG.queue.length;
    const pct = Math.round(((DG.idx + DG.hist.length / 3) / n) * 100);
    const hint = q.hint || (q.kind === 'fraction' ? 'Type a fraction like 3/8' : q.kind === 'time' ? 'Type the time like 4:35' : q.kind === 'coords' ? 'Type like 3,4' : '');
    const wide = ['text', 'fraction', 'time', 'coords'].includes(q.kind);
    padReset();
    set(`
      <div class="playbar">
        <button class="iconbtn" id="quit" aria-label="Stop the check-up">${ico('close', 20)}</button>
        <div class="progress" role="progressbar" aria-label="Questions answered in this check-up" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${DG.idx}"><i style="width:${pct}%"></i></div>
        <div class="counter">Skill <b>${DG.idx + 1}</b>/${n}</div>
      </div>
      <div class="qwrap${prefs.workings ? ' open' : ''}">
      <div class="qcard">
        ${qhead(esc(t.title) + ' check-up')}
        <div class="prompt">${q.prompt}</div>
        ${q.visual ? `<div class="visual">${q.visual}</div>` : ''}
        <form id="ans" autocomplete="off">
          <div class="inrow">
            ${q.prefix ? `<span class="affix">${q.prefix}</span>` : ''}
            <input id="a" class="${wide ? 'wide' : ''}" type="text" inputmode="${inputMode(q)}" enterkeyhint="done" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Your answer">
            ${q.suffix ? `<span class="affix">${q.suffix}</span>` : ''}
          </div>
          ${hint ? `<div class="hint">${esc(hint)}</div>` : ''}
          <div class="actions"><button class="btn big" id="check" type="submit">Next${ico('arrow', 18)}</button>
            <button class="btn big ghost" id="unsure" type="button">Not sure</button>${workBtn()}</div>
        </form>
        ${flagPanel()}
      </div>
      ${workingsHTML()}
      </div>`);
    initPad();
    mountPad(q);
    initListen(q);
    initFlag(() => DG.q, () => ({ answered: false }));
    on('#quit', 'click', () => { if (confirm('Stop the check-up? Skills you have finished are saved.')) { DG = null; diagHub(); } });
    on('#ans', 'submit', (e) => { e.preventDefault(); diagAnswer(false); });
    on('#unsure', 'click', () => diagAnswer(true));
    const input = $app.querySelector('#a'); if (input) input.focus();
  }

  function diagAnswer(unsure) {
    const input = $app.querySelector('#a'), val = input ? input.value.trim() : '';
    if (!unsure && !val) { input.classList.add('shake'); setTimeout(() => input.classList.remove('shake'), 350); input.focus(); return; }
    const ok = unsure ? false : markOrNudge(DG.q, val, input);
    if (ok === null) return;
    DG.hist.push({ lvl: DG.q.askLvl, ok });
    DG.asked++; if (ok) DG.correct++;
    diagNext();
  }

  function diagFinish() {
    const t = M.topics.find((x) => x.id === DG.topicId), ds = store.diag.skills;
    const asked = DG.asked, correct = DG.correct, label = 'Check-up: ' + t.title;
    store.sessions.push({ ts: Date.now(), label, score: correct, total: asked, diag: true });
    if (store.sessions.length > 60) store.sessions.shift();
    save();
    const rw = reward({ kind: 'diag', score: correct, total: asked, stars: 2 });
    const topicFocus = t.skills.filter((k) => ds[k.id] && (ds[k.id].status === 'gap' || ds[k.id].status === 'building')).map((k) => k.id);
    const next = termFirst().find((x) => x.id !== t.id && !D.topicSummary(x, ds).complete);
    const sum = D.topicSummary(t, ds);
    // weakest first, then only the skills that have a lesson
    const lessonIds = LSN.forSkills(topicFocus.slice().sort((a, b) => D.STATUS[ds[a].status].rank - D.STATUS[ds[b].status].rank));
    screen = { name: 'diag-results' };
    DG = null;
    set(`
      <section class="panel result">
        <div class="qmeta">${esc(t.title)} check-up</div>
        <div class="tile big" style="--c:${t.color};margin:4px auto 8px">${t.icon}</div>
        <h2>${sum.counts.gap + sum.counts.building === 0 ? 'Brilliant, no gaps here!' : 'All done. Here is your map'}</h2>
        <p class="muted">${sum.counts.strong + sum.counts.secure} of ${sum.total} skills are secure or strong${sum.counts.gap + sum.counts.building ? ` · ${sum.counts.gap + sum.counts.building} to practise` : ''}</p>
        ${rewardHTML(rw)}
      </section>
      <section class="panel"><h2 class="ptitle">Your map</h2><ul class="review">${t.skills.map((k) => {
        const d = ds[k.id];
        return `<li><span class="mark ${!d ? 'n' : d.status === 'strong' || d.status === 'secure' ? 'y' : 'a'}">${!d ? '–' : d.status === 'strong' || d.status === 'secure' ? ico('check', 16) : '~'}</span><div>${esc(k.name)} ${d ? diagPill(d.status) : '<span class="pill n">Not checked</span>'}</div></li>`;
      }).join('')}</ul></section>
      ${lessonIds.length ? '<p class="hint center">Short lessons with worked examples first, then practice. You can skip a lesson at any time.</p>' : ''}
      <div class="cta-row">
        ${lessonIds.length ? `<button class="btn big" id="dgLearn">${ico('play', 18)}Learn first${lessonIds.length > 1 ? ' (' + Math.min(lessonIds.length, LS_MAX) + ' short lessons)' : ''}</button>` : ''}
        ${topicFocus.length ? `<button class="btn big${lessonIds.length ? ' ghost' : ''}" id="dgPractice">${ico('play', 18)}Practise these ${topicFocus.length}</button>` : ''}
        ${next ? `<button class="btn big ${topicFocus.length ? 'ghost' : ''}" id="dgNext">Next check-up: ${esc(next.title)}${ico('arrow', 18)}</button>` : ''}
        <button class="btn big ghost" id="dgHub">All check-ups</button></div>`);
    on('#dgPractice', 'click', () => start('Practise: ' + t.title, topicFocus));
    celebrate(rw, { noPerfect: true }); // a check-up is a map, not a score: only a new badge is cheered
    on('#dgLearn', 'click', () => lessonStart(lessonIds, topicFocus, 'Practise: ' + t.title));
    on('#dgNext', 'click', () => diagStart(next.id, false));
    on('#dgHub', 'click', diagHub);
  }

  /* ---------- PRACTICE PAPERS: a ladder up to a full paper ---------- */
  /* ---------- MY PATH ---------- */
  /* The route through the year (js/path.js): make each topic's skills Secure, pass the topic's checkpoint (a short practice paper on
     just that topic), and when every checkpoint is passed the full practice papers are the finale. Only the checkpoint is ever
     closed, and it opens when every skill in the topic is Secure; everything else is open all the time. */
  const PATH = M.path;
  const pathStateOf = (id) => HX.stateOf(store.skills[id], store.diag.skills[id]);
  const pathOv = () => PATH.overview(M.topics, pathStateOf, store.path, store.papers);
  const pc = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  /* What to do next, in words: { title, sub, button } */
  function pathNext(ov) {
    const n = ov.next;
    if (n.kind === 'checkpoint') return { title: n.topic.title + ' checkpoint', sub: n.topic.tries ? 'Best so far ' + n.topic.best + ' out of ' + n.topic.outOf + '. Try again when you are ready.' : 'Every skill in ' + n.topic.title + ' is secure. Show it in a ' + PATH.COUNT + '-question paper.', button: n.topic.tries ? 'Try the checkpoint' : 'Start the checkpoint' };
    if (n.kind === 'practise') return { title: n.topic.title, sub: n.topic.secure + ' of ' + n.topic.total + ' skills secure. Practise the rest, then take the checkpoint.', button: 'Continue' };
    if (n.kind === 'papers') return { title: 'The full practice papers', sub: 'Every topic checkpoint is passed. The full papers are the finale.', button: 'Practice papers' };
    return { title: 'You have done it!', sub: 'Every checkpoint and both full papers are passed. Answering them confidently means you are ready.', button: 'Practice papers' };
  }
  function pathDo() {
    const n = pathOv().next;
    if (n.kind === 'checkpoint') checkpointStart(n.topic.id);
    else if (n.kind === 'practise') start(n.topic.title, n.skills);
    else papersView();
  }
  /* The card on the home screen */
  function pathCard() {
    const ov = pathOv(), nx = pathNext(ov);
    return `<button class="pathcard" id="pathCard">
      <span class="tile">${ico('flag', 24)}</span>
      <span class="ptext"><b>My path</b><small>Next: ${esc(nx.title)}</small>
        <span class="meter" aria-hidden="true"><i style="width:${pc(ov.secure, ov.skills)}%"></i></span>
        <small>${ov.secure} of ${ov.skills} skills secure · ${ov.passed} of ${ov.count} checkpoints passed</small></span>
      <span class="hgo" aria-hidden="true">${ico('arrow', 22)}</span></button>`;
  }
  /* A topic's checkpoint, on its page */
  function checkpointCard(t) {
    const x = PATH.topic(t, pathStateOf, store.path);
    const line = x.passed ? `Passed. Best ${x.best} out of ${x.outOf}.`
      : x.tries ? `Best so far ${x.best} out of ${x.outOf}. Score ${Math.ceil(PATH.PASS * PATH.COUNT - 1e-9)} out of ${PATH.COUNT} to pass.`
      : x.open ? `Every skill is secure. Show it in a ${PATH.COUNT}-question paper with no hints.`
      : `Opens when every skill here is secure (${x.secure} of ${x.total} now). Keep practising.`;
    return `<section class="panel cpcard${x.passed ? ' done' : ''}" id="cpCard"><h2 class="ptitle">${ico(x.passed ? 'check' : x.open ? 'flag' : 'lock', 16, 'inline')} Topic checkpoint</h2>
      <p>${line}</p>${x.open ? `<div class="cta-row" style="margin:6px 0 0"><button class="btn${x.passed || x.tries ? ' ghost' : ''}" id="cpGo">${x.tries ? 'Try the checkpoint again' : 'Start the checkpoint'}</button></div>` : ''}</section>`;
  }
  function pathView() {
    stopMtc(); stopPaper();
    screen = { name: 'path' };
    const ov = pathOv(), nx = pathNext(ov);
    const stop = (t) => {
      const line = t.passed ? `Checkpoint passed · best ${t.best} out of ${t.outOf}`
        : t.tries ? `Checkpoint: best ${t.best} out of ${t.outOf}, ${Math.ceil(PATH.PASS * PATH.COUNT - 1e-9)} to pass`
        : t.open ? 'Checkpoint ready' : 'Checkpoint opens when every skill is secure';
      return `<li class="rung stop ${t.status}${ov.next.topic && ov.next.topic.id === t.id ? ' now' : ''}" id="stop-${t.id}" style="--c:${t.color}">
        <span class="rungicon" aria-hidden="true">${t.passed ? ico('check', 18) : t.icon}</span>
        <span class="rungtext"><b>${esc(t.title)}</b><small>${t.secure} of ${t.total} skills secure</small>
          <span class="meter" role="img" aria-label="${t.secure} of ${t.total} skills secure"><i style="width:${pc(t.secure, t.total)}%"></i></span>
          <small>${line}</small></span>
        <span class="stopbtns"><button class="btn small ghost" data-topicgo="${t.id}" aria-label="Open topic ${esc(t.title)}">Open topic</button>
          ${t.open ? `<button class="btn small${t.passed ? ' ghost' : ''}" data-cpgo="${t.id}" aria-label="${t.tries ? 'Try' : 'Start'} the ${esc(t.title)} checkpoint">${t.tries ? 'Try again' : 'Checkpoint'}</button>` : ''}</span></li>`;
    };
    const full = PPR.TYPES.map((type) => PPR.isPassed(store.papers, type, PPR.stepCount) ? PPR.NAME[type] + ': full paper passed' : PPR.NAME[type] + ': step ' + PPR.open(store.papers, type) + ' of ' + PPR.stepCount).join(' · ');
    set(`
      ${pageHead(ico('flag', 26), 'My path', 'Make the skills in each topic secure, then take its checkpoint. When every checkpoint is passed, the full practice papers are the finale.', '#4263eb')}
      <section class="panel pathnext" id="pathNext"><div><small class="muted">${ov.next.kind === 'done' ? 'All done' : 'Next'}</small><h2>${esc(nx.title)}</h2><p>${esc(nx.sub)}</p></div>
        <button class="btn big" id="pathGo">${esc(nx.button)}${ico('arrow', 18)}</button></section>
      <section class="panel" id="pathTrail"><h2 class="ptitle">${ov.passed} of ${ov.count} topic checkpoints passed</h2>
        <div class="meter" role="img" aria-label="${ov.secure} of ${ov.skills} skills secure"><i style="width:${pc(ov.secure, ov.skills)}%"></i></div>
        <p class="hint">${ov.secure} of ${ov.skills} skills secure. A skill is secure when you get most of its questions right at Level 2 or 3.</p>
        <ol class="ladder trail">${ov.topics.map(stop).join('')}
          <li class="rung stop finale${ov.ready ? ' now' : ''}" id="stop-papers"><span class="rungicon" aria-hidden="true">${ico('pencil', 18)}</span>
            <span class="rungtext"><b>The full practice papers</b><small>${ov.ready ? 'Every checkpoint is passed. You are ready for the full papers.' : (ov.count - ov.passed) + ' topic checkpoint' + (ov.count - ov.passed === 1 ? '' : 's') + ' to go. The papers are open any time, but they are the finale.'}</small><small>${esc(full)}</small></span>
            <span class="stopbtns"><button class="btn small${ov.ready ? '' : ' ghost'}" id="pathPapers">Practice papers</button></span></li></ol></section>
      <p class="note">Checkpoints and papers are practice made by this app, not the real tests. They never change your levels.</p>`);
    on('#pathGo', 'click', pathDo);
    on('#pathPapers', 'click', papersView);
    onAll('[data-topicgo]', 'click', (el) => topicView(el.dataset.topicgo));
    onAll('[data-cpgo]', 'click', (el) => checkpointStart(el.dataset.cpgo));
  }
  /* Parent view: where she is on the path */
  function pathParentPanel() {
    const ov = pathOv();
    return `<div class="panel" id="pathPanel"><h2 class="ptitle">My path: topics and checkpoints</h2>
      <p>${ov.passed} of ${ov.count} topic checkpoints passed · ${ov.secure} of ${ov.skills} skills secure. ${ov.finished ? 'Every checkpoint and both full papers are passed.' : ov.ready ? 'Ready for the full practice papers.' : 'The full practice papers are the finale, once the checkpoints are passed.'}</p>
      <div class="tablewrap" tabindex="0" role="region" aria-label="Topics and checkpoints"><table class="stats"><thead><tr><th>Topic</th><th>Skills secure</th><th>Checkpoint</th><th>Tries</th></tr></thead><tbody>${ov.topics.map((t) =>
        `<tr><td>${t.icon} ${esc(t.title)}</td><td>${t.secure} of ${t.total}</td><td>${PATH.result(t)}</td><td>${t.tries}</td></tr>`).join('')}</tbody></table></div>
      <p class="hint">A checkpoint is a ${PATH.COUNT}-question practice paper on one topic, made by the app. It opens when every skill in the topic is secure and is passed at ${Math.round(PATH.PASS * 100)}%. It does not change her levels.</p>
      <div class="cta-row" style="margin:8px 0 0"><button class="btn ghost" id="pvPath">Open My path</button></div></div>`;
  }

  /* Arithmetic and reasoning papers in the shape of the ones used in school, made from this app's own skills (js/papers.js).
     Taking one: no feedback, no hints, answers marked at the end, a clock on the timed steps. A paper does not change her levels or
     review schedule: it is a measure, not practice. What it finds goes into "Fix these first" (a normal round on those skills). */
  const PPR = M.papers;
  let PP = null;
  function stopPaper() { if (PP) { clearInterval(PP.tick); PP = null; } }
  const ppTitle = (st) => (st.type === 'topic' || st.type === 'skill' ? st.title : PPR.NAME[st.type] + ' · ' + st.name);
  const ppBack = (st) => (st.type === 'skill' ? topicView(st.topicId) : st.type === 'topic' ? pathView() : papersView());

  function papersView() {
    stopMtc();
    screen = { name: 'papers' };
    const rec = store.papers;
    const ladder = (type) => {
      const open = PPR.open(rec, type);
      return `<section class="panel paperpanel" id="papers-${type}"><h2 class="ptitle">${PPR.NAME[type]} paper</h2><p class="muted">${PPR.BLURB[type]}</p>
        <ol class="ladder">${PPR.STEPS.map((x) => {
          const st = PPR.step(type, x.n), r = rec[type].steps[x.n], isOpen = x.n <= open, done = !!(r && r.passed);
          const status = done ? `Passed · best ${r.best} out of ${r.total}` : r && r.tries ? `Best so far ${r.best} out of ${r.total}` : isOpen ? 'Ready' : 'Opens when you pass the step before';
          return `<li class="rung${done ? ' done' : ''}${isOpen ? '' : ' locked'}"><span class="rungicon" aria-hidden="true">${done ? ico('check', 18) : isOpen ? x.n : ico('lock', 16)}</span>
            <span class="rungtext"><b>Step ${x.n}: ${x.name}</b><small>${st.count} questions · ${st.timed ? PPR.minutes(st.ms) : 'no timer'}</small><small>${status}</small></span>
            ${isOpen ? `<button class="btn small${done || x.n < open ? ' ghost' : ''}" data-paper="${type}" data-step="${x.n}" aria-label="${done || r ? 'Try' : 'Start'} ${st.name}, ${PPR.NAME[type]} paper">${done || r ? 'Try again' : 'Start'}</button>` : ''}</li>`;
        }).join('')}</ol></section>`;
    };
    set(`
      ${backBtn('Back')}
      ${pageHead(ico('pencil', 26), 'Practice papers', 'Work your way up to a full paper, one step at a time. Score ' + Math.round(PPR.PASS * 100) + '% to open the next step. There are no hints during a paper, and every answer is explained afterwards.', '#0b7285')}
      <p class="hint" id="papersPathNote">${(() => { const ov = pathOv(); return ov.ready ? 'Every topic checkpoint on My path is passed, so you are ready for the full papers.' : ov.passed + ' of ' + ov.count + ' topic checkpoints on My path are passed. These papers are open any time, and they are the finale.'; })()}</p>
      ${PPR.TYPES.map(ladder).join('')}
      <p class="note">These are practice papers made by this app. They are not the real tests, and they never change your levels.</p>`);
    on('#back', 'click', home);
    onAll('[data-paper]', 'click', (el) => paperStart(el.dataset.paper, Number(el.dataset.step)));
  }

  function paperStart(type, stepNo) { paperBegin(PPR.step(type, stepNo), PPR.build(type, stepNo, (id, lvl) => SK[id].skill.gen(lvl))); }
  /* A topic checkpoint runs on the same screens as a paper (st.type is 'topic') */
  function checkpointStart(topicId) {
    const t = M.topics.find((x) => x.id === topicId);
    paperBegin(PATH.step(t), PATH.build(t, (id, lvl) => SK[id].skill.gen(lvl)));
  }
  /* A skill check runs on the same screens as a paper too (st.type is 'skill') */
  function winStart(skillId) {
    const k = SK[skillId];
    paperBegin(WIN.step(k.skill, k.topic), WIN.build(skillId, (id, lvl) => SK[id].skill.gen(lvl)));
  }
  function paperBegin(st, qs) {
    stopMtc(); S = null; DG = null;
    qs.forEach((q) => { q.uid = newUid(); });
    PP = { st, qs, i: 0, results: [], q: null, startedAt: Date.now(), deadline: st.timed ? Date.now() + st.ms : null, tick: null };
    if (st.timed) PP.tick = setInterval(ppTick, 500);
    paperDraw();
  }
  const ppLeft = () => PP.deadline - Date.now();
  function ppTick() {
    if (!PP) return;
    if (screen.name !== 'play') { stopPaper(); return; } // she went somewhere else
    const left = ppLeft(), el = $app.querySelector('#ppClock');
    if (el) el.textContent = PPR.clock(left);
    if (left <= 0) paperFinish(true);
  }

  function paperDraw() {
    screen = { name: 'play' };
    const q = PP.q = PP.qs[PP.i], st = PP.st, n = PP.qs.length, last = PP.i === n - 1;
    const hint = q.hint || (q.kind === 'fraction' ? 'Type a fraction like 3/8' : q.kind === 'time' ? 'Type the time like 4:35' : q.kind === 'coords' ? 'Type like 3,4' : '');
    const wide = ['text', 'fraction', 'time', 'coords'].includes(q.kind);
    padReset();
    set(`
      <div class="playbar">
        <button class="iconbtn" id="quit" aria-label="${st.type === 'skill' ? 'Stop the check' : st.type === 'topic' ? 'Stop the checkpoint' : 'Stop the paper'}">${ico('close', 20)}</button>
        <div class="progress" role="progressbar" aria-label="Questions answered in this ${st.type === 'skill' ? 'check' : 'paper'}" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${PP.i}"><i style="width:${Math.round((PP.i / n) * 100)}%"></i></div>
        <div class="counter">${st.timed ? `<span class="vh">Time left </span><b id="ppClock">${PPR.clock(ppLeft())}</b>` : `<b>${PP.i + 1}</b>/${n}`}</div>
      </div>
      <div class="qwrap${prefs.workings ? ' open' : ''}">
      <div class="qcard">
        ${qhead(esc(ppTitle(st)) + ' · Question ' + (PP.i + 1) + ' of ' + n)}
        <div class="prompt">${q.prompt}</div>
        ${q.visual ? `<div class="visual">${q.visual}</div>` : ''}
        <form id="ans" autocomplete="off">
          <div class="inrow">
            ${q.prefix ? `<span class="affix">${q.prefix}</span>` : ''}
            <input id="a" class="${wide ? 'wide' : ''}" type="text" inputmode="${inputMode(q)}" enterkeyhint="done" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Your answer">
            ${q.suffix ? `<span class="affix">${q.suffix}</span>` : ''}
          </div>
          ${hint ? `<div class="hint">${esc(hint)}</div>` : ''}
          <div class="actions"><button class="btn big" id="check" type="submit">${last ? (st.type === 'skill' ? 'Finish check' : 'Finish paper') : 'Next'}${last ? '' : ico('arrow', 18)}</button>
            <button class="btn big ghost" id="skip" type="button">${last ? 'Finish without answering' : 'Skip'}</button>${workBtn()}</div>
        </form>
        ${flagPanel()}
      </div>
      ${workingsHTML()}
      </div>`);
    initPad();
    mountPad(q);
    initListen(q);
    initFlag(() => PP && PP.q, () => ({ answered: false }));
    on('#quit', 'click', () => { if (confirm(st.type === 'skill' ? 'Stop this check? It will not be marked or saved.' : st.type === 'topic' ? 'Stop this checkpoint? It will not be marked or saved.' : 'Stop this paper? It will not be marked or saved.')) { stopPaper(); ppBack(st); } });
    on('#ans', 'submit', (e) => { e.preventDefault(); paperAnswer(false); });
    on('#skip', 'click', () => paperAnswer(true));
    const input = $app.querySelector('#a'); if (input) input.focus();
  }

  function paperAnswer(skip) {
    if (!PP) return;
    const input = $app.querySelector('#a'), val = input ? input.value.trim() : '', q = PP.q;
    if (!skip && !val) { input.classList.add('shake'); setTimeout(() => input.classList.remove('shake'), 350); input.focus(); return; }
    const ok = skip ? false : markOrNudge(q, val, input);
    if (ok === null) return; // asked to write it differently: nothing is recorded yet
    PP.results.push({ skill: q.skill, ok, given: skip ? '' : val, q });
    PP.i++;
    if (PP.i >= PP.qs.length) paperFinish(false); else paperDraw();
  }

  function paperFinish(timeUp) {
    const g = PP; if (!g) return;
    stopPaper();
    const spent = Math.min(Date.now() - g.startedAt, g.st.timed ? g.st.ms : Infinity);
    // time ran out: what she had not reached counts as not answered
    const unanswered = g.qs.slice(g.results.length).map((q) => ({ skill: q.skill, ok: false, given: '', q, unanswered: true }));
    const all = g.results.concat(unanswered), an = PPR.analyse(all, (id) => SK[id].topic.id);
    const cp = g.st.type === 'topic', win = g.st.type === 'skill';
    const out = win ? WIN.record(store.wins, g.st.skillId, an.score, an.total, today(), Date.now())
      : cp ? PATH.record(store.path, g.st.topicId, an.score, an.total, spent, Date.now()) : PPR.record(store.papers, g.st.type, g.st.n, an.score, an.total, spent, Date.now());
    store.sessions.push({ ts: Date.now(), label: (win ? 'Skill check: ' : cp ? 'Topic checkpoint: ' : 'Practice paper: ') + ppTitle(g.st), score: an.score, total: an.total, paper: true });
    if (store.sessions.length > 60) store.sessions.shift();
    save();
    const rw = reward({ kind: win ? 'skillcheck' : cp ? 'checkpoint' : 'paper', score: an.score, total: an.total, passed: out.passed, step: g.st.n });
    const fixIds = win ? [] : an.lost.slice(0, 8).map((x) => x.skill);
    const nextOpen = cp || win ? 0 : out.opened || (g.st.n < PPR.stepCount && out.passed ? g.st.n + 1 : 0);
    const pct = Math.round((an.score / an.total) * 100);
    const dueText = win && out.kind === 'first' ? whenText(store.wins.skills[g.st.skillId].due) : '';
    const winMsg = { first: "You've got it!", held: 'Still got it, on your own!', slipped: 'That one slipped a little. Have another look and try again.', again: "You've got it!", miss: pct >= 50 ? 'A good go. Nearly there.' : 'Good practice. Every try makes the next one easier.' }[out.kind];
    const msg = win ? winMsg : cp ? (out.passed ? (out.first ? 'Checkpoint passed! This topic is done.' : 'Checkpoint passed again!') : pct >= 50 ? 'A good go. Nearly there.' : 'Good practice. Every try makes the next one easier.')
      : out.passed ? (g.st.n === PPR.stepCount ? 'You passed the full paper!' : 'Step passed!') : pct >= 50 ? 'A good go. Nearly there.' : 'Good practice. Every paper makes the next one easier.';
    screen = { name: 'paper-results', cp, win, topic: g.st.topicId };
    set(`
      <section class="panel result">
        <div class="qmeta">${esc(ppTitle(g.st))}</div>
        ${ring(an.score, an.total)}
        <h2>${msg}</h2>
        <p class="muted">${pct}% · ${PPR.clock(spent)}${timeUp ? ' · time was up' : ''}${unanswered.length ? ' · ' + plural(unanswered.length, 'question') + ' not answered' : ''}</p>
        ${out.opened ? `<p><span class="chip lvlup">${ico('lock', 14)} Step ${out.opened} is open</span></p>` : ''}
        ${out.kind === 'first' ? `<p><span class="chip lvlup">${ico('history', 14)} I will ask again ${dueText} to see if it sticks</span></p>` : ''}
        ${out.kind === 'held' ? `<p><span class="chip lvlup">${ico('check', 14)} Still there after a few days</span></p>` : ''}
        ${out.kind === 'slipped' ? `<p class="muted">It will come back in ${WIN.RETRY_DAYS} days.</p>` : ''}
        ${win && !out.passed ? `<p class="muted">${WIN.NEED} out of ${an.total} to pass. Practise it a little, then try again whenever you like.</p>` : ''}
        ${!win && !out.passed ? `<p class="muted">Score ${Math.round(PPR.PASS * 100)}% (${Math.ceil(PPR.PASS * an.total - 1e-9)} out of ${an.total}) ${cp ? 'to pass this checkpoint. It stays open, so you can try again whenever you like.' : 'to open the next step.'}</p>` : ''}
        ${cp && out.first ? `<p><span class="chip lvlup">${ico('check', 14)} ${PATH.overview(M.topics, pathStateOf, store.path, store.papers).passed} of ${M.topics.length} topics passed</span></p>` : ''}
        ${rewardHTML(rw)}
        <div class="cta-row center">
          ${win ? `${out.passed ? '' : `<button class="btn big" id="ppPractise">${ico('play', 18)}Practise this skill</button>`}<button class="btn big${out.passed ? '' : ' ghost'}" id="ppTopic">${esc(SK[g.st.skillId].topic.title)}${ico('arrow', 18)}</button><button class="btn big ghost" id="ppAgain">Try this check again</button>` : `
          ${cp && out.passed ? `<button class="btn big" id="ppPath">My path${ico('arrow', 18)}</button>` : ''}
          ${nextOpen ? `<button class="btn big" id="ppNext">Next: ${esc(PPR.step(g.st.type, nextOpen).name)}${ico('arrow', 18)}</button>` : ''}
          ${fixIds.length ? `<button class="btn big${nextOpen ? ' ghost' : ''}" id="ppFix">${ico('target', 18)}Fix these first</button>` : ''}
          <button class="btn big ghost" id="ppAgain">${cp ? 'Try this checkpoint again' : 'Try this paper again'}</button>${cp && out.passed ? '' : `<button class="btn big ghost" id="ppHome">${cp ? 'My path' : 'All papers'}</button>`}`}</div>
      </section>
      ${win ? '' : cp ? `<section class="panel"><h2 class="ptitle">Marks by skill</h2><div class="tablewrap"><table class="stats"><thead><tr><th>Skill</th><th>Marks</th></tr></thead><tbody>${SK[g.qs[0].skill].topic.skills.filter((k) => all.some((r) => r.skill === k.id)).map((k) => {
        const rs = all.filter((r) => r.skill === k.id); return `<tr><td>${esc(k.name)}</td><td>${rs.filter((r) => r.ok).length} out of ${rs.length}</td></tr>`;
      }).join('')}</tbody></table></div></section>`
      : `<section class="panel"><h2 class="ptitle">Marks by topic</h2><div class="tablewrap"><table class="stats"><thead><tr><th>Topic</th><th>Marks</th></tr></thead><tbody>${M.topics.filter((t) => an.byTopic[t.id]).map((t) => {
        const b = an.byTopic[t.id]; return `<tr><td>${t.icon} ${esc(t.title)}</td><td>${b.score} out of ${b.total}</td></tr>`;
      }).join('')}</tbody></table></div></section>`}
      ${fixIds.length ? `<section class="panel"><h2 class="ptitle">Fix these first</h2><p>${an.lost.slice(0, 8).map((x) => `<span class="chip">${esc(SK[x.skill].skill.name)}${x.lost > 1 ? ' (' + x.lost + ' marks)' : ''}</span>`).join('')}</p>
        <p class="hint">A normal practice round on just these, with hints and explanations.</p></section>` : ''}
      <section class="panel"><h2 class="ptitle">Every question</h2>
        <ol class="review ppreview">${all.map((r, i) => `<li><span class="mark ${r.ok ? 'y' : 'n'}">${r.ok ? ico('check', 16) : ico('close', 16)}</span><div>
          <div class="ppq"><b>${i + 1}.</b> ${r.q.prompt}</div>${r.q.visual ? `<div class="visual">${r.q.visual}</div>` : ''}
          <div>${r.ok ? 'You wrote' : r.unanswered ? 'Not answered' : r.given ? 'You wrote' : 'Skipped'}${r.given ? ` <b>${esc(r.given)}</b>` : ''}${r.ok ? '' : `. The answer is <b>${M.answerHTML(r.q)}</b>.`}</div>
          ${r.ok ? '' : `<details class="how"><summary>Show me why</summary><div class="howbody">${M.support.worked(r.q) ? M.support.worked(r.q).html : (r.q.explain || '')}</div></details>`}</div></li>`).join('')}</ol></section>`);
    celebrate(rw, { score: an.score, total: an.total });
    on('#ppNext', 'click', () => paperStart(g.st.type, nextOpen));
    on('#ppFix', 'click', () => start('Fix these first', fixIds));
    on('#ppAgain', 'click', () => (win ? winStart(g.st.skillId) : cp ? checkpointStart(g.st.topicId) : paperStart(g.st.type, g.st.n)));
    on('#ppPractise', 'click', () => start(SK[g.st.skillId].skill.name, [g.st.skillId]));
    on('#ppTopic', 'click', () => topicView(g.st.topicId));
    on('#ppPath', 'click', pathView);
    on('#ppHome', 'click', cp ? pathView : papersView);
  }

  /* Parent view: the skill checks ("Show you've got it") she has taken, and whether the skills she passed were still there a few days on */
  function winsParentPanel() {
    const rec = store.wins, ids = ALL.filter((id) => WIN.tries(rec, id) > 0), t = today();
    const rows = ids.sort((a, b) => (rec.skills[b].day || '').localeCompare(rec.skills[a].day || '') || (a < b ? -1 : 1)).slice(0, 12);
    const held = WIN.heldCount(rec), passed = WIN.count(rec), back = WIN.back(rec, t).length;
    return `<div class="panel" id="winsPanel"><h2 class="ptitle">Skill checks: "Show you've got it"</h2>
      ${ids.length ? `<p>${passed} skill${passed === 1 ? '' : 's'} passed${passed ? `, ${held} of them still there on her own after a few days` : ''}${back ? `. ${back} come-back check${back === 1 ? ' is' : 's are'} ready` : ''}.</p>
      <div class="tablewrap" tabindex="0" role="region" aria-label="Skill checks"><table class="stats"><thead><tr><th>Skill</th><th>Result</th><th>Tries</th></tr></thead><tbody>${rows.map((id) =>
        `<tr><td>${esc(SK[id].skill.name)}</td><td>${esc(WIN.result(rec, id, t))}</td><td>${rec.skills[id].tries}</td></tr>`).join('')}</tbody></table></div>
      ${ids.length > rows.length ? `<p class="hint">The ${rows.length} most recent are shown.</p>` : ''}`
      : '<p>No skill checks yet. After practising a skill she can take a five-question check on it, and a few days later it comes back to see whether she can still do it on her own.</p>'}
      <p class="hint">A check is ${WIN.COUNT} questions on one skill with no hints, passed at ${WIN.NEED} right. It does not change her levels.</p></div>`;
  }

  /* Parent view: Fact and story: when the times tables fact is right, is the operation for a story with the same numbers? */
  function pairsParentPanel() {
    const rec = store.pairs, t = today(), s = PAIRS.summary(rec, t), due = PAIRS.dueNow(rec, t);
    const rows = PAIRS.OPS.map((op) => `<tr><td>${op === '÷' ? 'Sharing and bags of (÷)' : 'Equal groups and rows (×)'}</td><td>${s.byOp[op].pairs}</td><td>${s.byOp[op].n}</td><td>${s.byOp[op].n ? (s.byOp[op].n - s.byOp[op].wrong) + ' of ' + s.byOp[op].n : '–'}</td></tr>`).join('');
    const idea = PAIRS.idea(s);
    return `<div class="panel" id="pairsPanel"><h2 class="ptitle">Fact and story: does she know when to use it?</h2>
      ${rec.history.length ? `<p>${s.pairs ? `${plural(s.pairs, 'pair')} in the last ${PAIRS.WINDOW} days. ` : ''}${s.kind === 'gap' ? esc(PAIRS.line(s)) + (s.n < HX.EARLY_SKILL ? ' ' + earlyTag : '') : s.kind === 'fine' ? 'When she knew the fact she mostly chose the right operation for the story.' : 'Too few pairs yet to say whether the operation is the sticking point.'}</p>
      <div class="tablewrap" tabindex="0" role="region" aria-label="Fact and story by kind of story"><table class="stats"><thead><tr><th>Story</th><th>Pairs</th><th>Fact right</th><th>Right operation (fact right)</th></tr></thead><tbody>${rows}</tbody></table></div>
      ${idea ? `<div class="wkidea"><b>To try together: ${esc(idea.title)}</b><p>${esc(idea.text)}</p></div>` : ''}
      ${due ? `<p class="hint">A follow-up story is ready for her${rec.due < t ? '' : ' today'}. Today's practice offers it.</p>` : rec.due ? `<p class="hint">A follow-up story is set for ${whenText(rec.due)}.</p>` : ''}
      ${rec.fixed ? `<p class="hint">She has got ${plural(rec.fixed, 'follow-up')} right after it had been tricky.</p>` : ''}`
      : '<p>No rounds yet. Fact and story pairs a times tables fact (24 ÷ 6) with a story that uses the same numbers, and asks her to choose the operation before working anything out. If she knows the fact but chooses the wrong operation, that is a specific thing to work on.</p>'}
      <p class="hint">Times and divide only. Each round is ${PAIRS.COUNT} pairs. It does not change her levels. The operation only counts when the fact was right, so a wrong fact is never blamed on the operation.</p></div>`;
  }

  /* Parent view: where she is on each ladder */
  function papersParentPanel() {
    const rec = store.papers, tried = PPR.TYPES.some((t) => Object.keys(rec[t].steps).length);
    return `<div class="panel" id="papersPanel"><h2 class="ptitle">Practice papers</h2>
      ${tried ? `<div class="tablewrap" tabindex="0" role="region" aria-label="Practice paper steps"><table class="stats"><thead><tr><th>Paper</th><th>Step</th><th>Best</th><th>Tries</th></tr></thead><tbody>${PPR.TYPES.map((t) => PPR.STEPS.map((x) => {
        const r = rec[t].steps[x.n]; if (!r) return '';
        return `<tr><td>${PPR.NAME[t]}</td><td>${x.n}. ${x.name}</td><td>${r.best} / ${r.total}${r.passed ? ' (passed)' : ''}</td><td>${r.tries}</td></tr>`;
      }).join('')).join('')}</tbody></table></div>
      <p class="hint">Steps open at ${Math.round(PPR.PASS * 100)}%. These are practice papers made by the app, not the real tests, and they do not change her levels.</p>`
      : '<p>No practice papers taken yet. They are a four-step ladder, for arithmetic and for reasoning, that ends in a full paper.</p>'}
      <div class="cta-row" style="margin:8px 0 0"><button class="btn ghost" id="pvPapers">Open practice papers</button></div></div>`;
  }

  /* ---------- MINI-LESSONS: a short lesson before practising a weak skill ---------- */
  const LS_MAX = 3; // lessons in one go, so it never turns into a wall of teaching
  let LS = null;
  /* ids: skills to teach, in order. practiceIds / label: what to practise once the lessons are done (or skipped). */
  function lessonStart(ids, practiceIds, label) {
    stopMtc(); DG = null; S = null;
    LS = { ids: ids.slice(0, LS_MAX), i: 0, practice: practiceIds, label, cards: null, c: 0, shown: 0 };
    lessonOpen();
  }
  function lessonOpen() { LS.cards = LSN.cards(LS.ids[LS.i]); LS.c = 0; LS.shown = 0; LS.recorded = false; lessonDraw(); }
  const lessonToPractice = () => { const l = LS; LS = null; start(l.label, l.practice); };
  /* Finishing the "your turn" is what records a lesson (so the parent can see what followed it); nothing in a lesson
     counts as a first try. The guided questions that follow are recorded apart (HX.guided). */
  function lessonRecord() {
    if (LS.recorded) return; // coming back to the "your turn" with Back must not record it twice
    LS.recorded = true;
    const id = LS.ids[LS.i];
    HX.lesson(store.hist, today(), id, store.skills[id] ? store.skills[id].lvl : 1); // reading, not rec(id): a lesson must not create practice data
    save();
  }
  /* On to the next lesson, or into practice when that was the last one */
  function lessonNext() { if (LS.i + 1 < LS.ids.length) { LS.i++; lessonOpen(); } else lessonToPractice(); }
  /* The "your turn" is done: on to the guided questions if this lesson has them, else the next lesson */
  function lessonFinished() {
    lessonRecord();
    if (LS.cards[LS.c + 1] && LS.cards[LS.c + 1].type === 'guided') { LS.c++; LS.shown = 0; lessonDraw(); } else lessonNext();
  }

  function lessonDraw() {
    screen = { name: 'lesson' };
    const id = LS.ids[LS.i], sk = SK[id], total = LS.cards.length;
    set(`
      <div class="playbar">
        <button class="iconbtn" id="quit" aria-label="Stop the lesson">${ico('close', 20)}</button>
        <div class="progress" role="progressbar" aria-label="Pages in this lesson" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${LS.c + 1}"><i style="width:${Math.round(((LS.c + 1) / total) * 100)}%"></i></div>
        <div class="counter">Lesson <b>${LS.i + 1}</b>/${LS.ids.length}</div>
      </div>
      <div class="qcard lesson">
        <div class="qhead"><div class="qmeta">Lesson: ${esc(sk.skill.name)}</div>${SP ? `<div class="qtools">${listenHTML('lListen', 'this page')}</div>` : ''}</div>
        <div id="lBody"></div>
        <div class="actions" id="lActions"></div>
        <div class="lfoot">${LS.c && LS.cards[LS.c].type !== 'guided' ? '<button class="link" id="lBack" type="button">Back</button>' : ''}<button class="link" id="lSkip" type="button">Skip, go to practice</button></div>
      </div>`);
    on('#quit', 'click', () => { if (confirm('Stop the lesson? You can practise instead.')) { LS = null; diagHub(); } });
    on('#lBack', 'click', () => { LS.c--; LS.shown = 0; lessonDraw(); });
    on('#lSkip', 'click', lessonToPractice);
    wireListen($app.querySelector('#lListen'), () => SP.readable($app.querySelector('#lBody')), 'this page');
    lessonFill();
  }

  /* Fill the current card. Also used to reveal the next step of an example without redrawing (so the page does not jump). */
  function lessonFill() {
    const card = LS.cards[LS.c], body = $app.querySelector('#lBody'), act = $app.querySelector('#lActions');
    const go = (label) => `${label}${ico('arrow', 18)}`;
    if (card.type === 'idea') {
      body.innerHTML = `<h2 class="ltitle">${esc(card.title)}</h2><div class="lbody">${card.html}</div>${card.visual ? `<div class="visual lvisual">${card.visual}</div>` : ''}`;
      act.innerHTML = `<button class="btn big" id="lNext">${go('Show me an example')}</button>`;
      on('#lNext', 'click', () => { LS.c++; LS.shown = 0; lessonDraw(); });
      focusIn('#lNext');
    } else if (card.type === 'example') {
      const nEx = LS.cards.filter((c) => c.type === 'example').indexOf(card) + 1, steps = card.steps, shown = LS.shown, done = shown >= steps.length;
      body.innerHTML = `<div class="lkind">Example ${nEx}</div><div class="prompt">${card.q.prompt}</div>${card.q.visual ? `<div class="visual">${card.q.visual}</div>` : ''}
        <ol class="lsteps">${steps.slice(0, shown).map((x, i) => `<li class="lstep${i === shown - 1 ? ' new' : ''}">${x}</li>`).join('')}</ol>
        ${done && card.picture ? `<div class="lpic"><b>In pictures</b>${card.picture}</div>` : ''}`;
      act.innerHTML = done ? `<button class="btn big" id="lNext">${go(nEx === 1 ? 'Next example' : 'Your turn')}</button>`
        : `<button class="btn big" id="lStep">${go(shown ? 'Next step' : 'Show the first step')}</button>`;
      on('#lNext', 'click', () => { LS.c++; LS.shown = 0; lessonDraw(); });
      on('#lStep', 'click', () => { LS.shown++; lessonFill(); });
      focusIn(done ? '#lNext' : '#lStep');
    } else if (card.type === 'guided') {
      guidedFill(card, body, act);
    } else if (card.opOnly) {
      const q = card.q;
      body.innerHTML = `<div class="lkind">Your turn</div><div class="prompt">${q.prompt}</div>
        <div class="opstep"><div class="oplabel"><span class="stepno">?</span>Which operation will solve it?</div>
          <div class="opbtns">${['+', '−', '×', '÷'].map((o) => `<button type="button" class="opbtn" data-lop="${o}" aria-label="${OPVERB[o]}">${o}</button>`).join('')}</div></div>
        <div class="lhint hide" id="lHintBox">${card.hint}</div><div id="lFb" role="status"></div>`;
      act.innerHTML = '<button class="btn ghost big" id="lHint" type="button">Need a hint?</button>';
      on('#lHint', 'click', () => { $app.querySelector('#lHintBox').classList.remove('hide'); });
      onAll('.opbtn', 'click', (el) => lessonOp(el.dataset.lop));
      focusIn('.opbtn');
    } else {
      const q = card.q, wide = ['text', 'fraction', 'time', 'coords'].includes(q.kind);
      body.innerHTML = `<div class="lkind">Your turn</div><div class="prompt">${q.prompt}</div>${q.visual ? `<div class="visual">${q.visual}</div>` : ''}
        <form id="lAns" autocomplete="off"><div class="inrow">${q.prefix ? `<span class="affix">${q.prefix}</span>` : ''}
          <input id="lA" class="${wide ? 'wide' : ''}" type="text" inputmode="${inputMode(q)}" enterkeyhint="done" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Your answer">${q.suffix ? `<span class="affix">${q.suffix}</span>` : ''}</div>
          <div class="actions"><button class="btn big" id="lCheck" type="submit">Check</button><button class="btn ghost big" id="lHint" type="button">Need a hint?</button></div></form>
        <div class="lhint hide" id="lHintBox">${card.hint}</div><div id="lFb" role="status"></div>`;
      act.innerHTML = '';
      on('#lHint', 'click', () => { $app.querySelector('#lHintBox').classList.remove('hide'); });
      on('#lAns', 'submit', (e) => { e.preventDefault(); lessonCheck(); });
      mountPad(q, '#lA');
      focusIn('#lA');
    }
    function focusIn(sel) { const el = $app.querySelector(sel); if (el) el.focus({ preventScroll: true }); }
  }

  /* What follows a "your turn": say how it went, show the worked answer, then move on. Nothing here counts as a first try. */
  function lessonAfterTry(ok, extra) {
    sfx(ok ? 'right' : 'wrong');
    const card = LS.cards[LS.c], q = card.q, hasGuided = !!(LS.cards[LS.c + 1] && LS.cards[LS.c + 1].type === 'guided');
    const nextLabel = hasGuided ? 'Guided practice' : LS.i + 1 < LS.ids.length ? 'Next lesson' : 'Start practising';
    $app.querySelector('#lFb').innerHTML = `<div class="fb ${ok ? 'ok' : 'bad'}"><span class="fbicon">${ico(ok ? 'check' : 'close', 18)}</span><div>
      <strong class="t">${ok ? U.pick(PRAISE) : 'Not quite, and that is fine.'}</strong>${extra || ''}
      ${ok ? '' : `<div>The answer is <b>${M.answerHTML(q)}</b>.</div>`}<div class="why">${q.explain || ''}</div>
      ${ok ? '' : `<div class="why">Look back at the steps above. ${hasGuided ? 'Next you will try some with hints to help.' : 'You will get to practise it next.'}</div>`}</div></div>`;
    const hint = $app.querySelector('#lHint'); if (hint) hint.classList.add('hide');
    $app.querySelector('#lActions').innerHTML = `<button class="btn big" id="lDone">${nextLabel}${ico('arrow', 18)}</button>`;
    on('#lDone', 'click', lessonFinished);
    const d = $app.querySelector('#lDone'); if (d) d.focus({ preventScroll: true });
  }
  /* ---- guided practice: a few questions after the lesson, with a hint ladder (the worked steps for THIS question, one at
     a time). One attempt each. Recorded as right with no hint / right with hints / needed the answer, apart from first tries. ---- */
  function guidedFill(card, body, act) {
    const q = card.q, all = LS.cards.filter((c) => c.type === 'guided'), k = all.indexOf(card) + 1, wide = ['text', 'fraction', 'time', 'coords'].includes(q.kind);
    LS.g = { hints: 0, over: false };
    const entry = card.opOnly
      ? `<div class="opstep"><div class="oplabel"><span class="stepno">?</span>Which operation will solve it?</div>
          <div class="opbtns">${['+', '−', '×', '÷'].map((o) => `<button type="button" class="opbtn" data-lop="${o}" aria-label="${OPVERB[o]}">${o}</button>`).join('')}</div></div>`
      : `<form id="lAns" autocomplete="off"><div class="inrow">${q.prefix ? `<span class="affix">${q.prefix}</span>` : ''}
          <input id="lA" class="${wide ? 'wide' : ''}" type="text" inputmode="${inputMode(q)}" enterkeyhint="done" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Your answer">${q.suffix ? `<span class="affix">${q.suffix}</span>` : ''}</div>
          <div class="actions"><button class="btn big" id="lCheck" type="submit">Check</button></div></form>`;
    body.innerHTML = `<div class="lkind">Guided practice ${k} of ${all.length}</div>
      ${k === 1 ? '<p class="lsub">Have a go. If you get stuck, ask for a hint. You get one hint at a time.</p>' : ''}
      <div class="prompt">${q.prompt}</div>${q.visual ? `<div class="visual">${q.visual}</div>` : ''}
      ${entry}
      <ol class="lsteps" id="gSteps" aria-live="polite"></ol><div id="lFb" role="status"></div>`;
    act.innerHTML = '<button class="btn ghost big" id="gHint" type="button"></button><button class="btn ghost big" id="gShow" type="button">Show me the answer</button>';
    guidedHintLabel(card);
    on('#gHint', 'click', () => {
      LS.g.hints++;
      const list = $app.querySelector('#gSteps'), li = document.createElement('li');
      list.querySelectorAll('.new').forEach((x) => x.classList.remove('new'));
      li.className = 'lstep new'; li.innerHTML = card.ladder[LS.g.hints - 1]; list.appendChild(li);
      guidedHintLabel(card);
    });
    on('#gShow', 'click', () => guidedResolve(false, 'shown'));
    on('#lAns', 'submit', (e) => {
      e.preventDefault();
      const input = $app.querySelector('#lA'), val = input.value.trim();
      if (!val) { input.classList.add('shake'); setTimeout(() => input.classList.remove('shake'), 350); input.focus(); return; }
      const ok = markOrNudge(q, val, input);
      if (ok !== null) guidedResolve(ok, 'answer');
    });
    onAll('.opbtn', 'click', (el) => guidedResolve(el.dataset.lop === q.op, 'answer', el.dataset.lop));
    if (!card.opOnly) mountPad(q, '#lA');
    const first = $app.querySelector('#lA, .opbtn'); if (first) first.focus({ preventScroll: true });
  }
  function guidedHintLabel(card) {
    const b = $app.querySelector('#gHint'), left = card.ladder.length - LS.g.hints;
    if (!left) { b.classList.add('hide'); return; }
    b.textContent = LS.g.hints ? `Another hint (${left} left)` : 'Show me a hint';
  }
  function guidedResolve(ok, how, picked) {
    if (LS.g.over) return;
    LS.g.over = true;
    sfx(ok ? 'right' : 'wrong');
    const card = LS.cards[LS.c], q = card.q, id = LS.ids[LS.i];
    const outcome = !ok ? 'shown' : LS.g.hints ? 'hinted' : 'clean';
    HX.guided(store.hist, today(), id, outcome, store.skills[id] ? store.skills[id].lvl : 1);
    save();
    $app.querySelectorAll('#lA, .opbtn, #lCheck, #gHint, #gShow').forEach((el) => { el.disabled = true; });
    $app.querySelectorAll('#gHint, #gShow, #lCheck').forEach((el) => el.classList.add('hide'));
    if (card.opOnly) $app.querySelectorAll('.opbtn').forEach((b) => {
      if (b.dataset.lop === picked) { b.classList.add(ok ? 'ok' : 'bad'); b.setAttribute('aria-pressed', 'true'); } else if (b.dataset.lop === q.op && !ok) b.classList.add('right');
    });
    const title = how === 'shown' ? 'Here is the answer.' : ok ? (outcome === 'hinted' ? 'Well done. You got there with a hint.' : U.pick(PRAISE)) : 'Not quite, and that is fine.';
    const op = card.opOnly ? `<div>${ok ? `Yes, ${OPNAME[q.op]}.` : `This one needs ${OPNAME[q.op]} (${q.op})${picked ? `, not ${OPNAME[picked]}` : ''}.`} ${esc(q.opWhy)}</div>${ok ? '' : `<div class="visual">${M.visuals.barModel(q.model)}</div>`}` : '';
    $app.querySelector('#lFb').innerHTML = `<div class="fb ${ok ? 'ok' : 'bad'}"><span class="fbicon">${ico(ok ? 'check' : 'close', 18)}</span><div>
      <strong class="t">${title}</strong>${op}
      ${ok ? '' : `<div>The answer is <b>${M.answerHTML(q)}</b>.</div><div class="why">${q.explain || ''}</div>`}</div></div>`;
    const lastQ = !(LS.cards[LS.c + 1]);
    const label = !lastQ ? 'Next question' : LS.i + 1 < LS.ids.length ? 'Next lesson' : 'Start practising';
    $app.querySelector('#lActions').innerHTML = `<button class="btn big" id="lDone">${label}${ico('arrow', 18)}</button>`;
    on('#lDone', 'click', () => { if (!lastQ) { LS.c++; LS.shown = 0; lessonDraw(); } else lessonNext(); });
    const d = $app.querySelector('#lDone'); if (d) d.focus({ preventScroll: true });
  }
  function lessonCheck() {
    const input = $app.querySelector('#lA'), val = input.value.trim();
    if (!val) { input.classList.add('shake'); setTimeout(() => input.classList.remove('shake'), 350); input.focus(); return; }
    const ok = markOrNudge(LS.cards[LS.c].q, val, input);
    if (ok === null) return;
    input.disabled = true; const chk = $app.querySelector('#lCheck'); if (chk) chk.classList.add('hide');
    lessonAfterTry(ok);
  }
  function lessonOp(sym) {
    const q = LS.cards[LS.c].q, ok = sym === q.op;
    $app.querySelectorAll('.opbtn').forEach((b) => {
      b.disabled = true;
      if (b.dataset.lop === sym) { b.classList.add(ok ? 'ok' : 'bad'); b.setAttribute('aria-pressed', 'true'); }
      else if (b.dataset.lop === q.op && !ok) b.classList.add('right');
    });
    lessonAfterTry(ok, `<div>${ok ? `Yes, ${OPNAME[q.op]}.` : `This one needs ${OPNAME[q.op]} (${q.op}), not ${OPNAME[sym]}.`} ${esc(q.opWhy)}</div>${ok ? '' : `<div class="visual">${M.visuals.barModel(q.model)}</div>`}`);
  }

  function diagParentPanel() {
    const ds = store.diag.skills, done = D.topicsComplete(M.topics, ds), focus = D.focus(ds);
    if (!Object.keys(ds).length) return `<div class="panel" id="diagPanel"><h2 class="ptitle">Check-up results</h2><p>No check-ups done yet. They take about 10 minutes per topic and set a starting level for every skill.</p><button class="btn ghost" id="pvDiag">Open check-ups</button></div>`;
    return `<div class="panel" id="diagPanel"><h2 class="ptitle">Check-up results</h2>
      <p>${done} of ${M.topics.length} topics fully checked. ${focus.length ? `<b>${focus.length}</b> skills to practise next.` : 'No gaps found so far.'}</p>
      <div class="tablewrap"><table class="stats"><thead><tr><th>Topic</th><th>Strong</th><th>Secure</th><th>Getting there</th><th>Practise next</th><th>Checked</th></tr></thead><tbody>${M.topics.map((t) => {
        const sm = D.topicSummary(t, ds);
        return `<tr><td>${t.icon} ${esc(t.title)}</td><td>${sm.counts.strong}</td><td>${sm.counts.secure}</td><td>${sm.counts.building}</td><td>${sm.counts.gap}</td><td>${sm.checked}/${sm.total}</td></tr>`;
      }).join('')}</tbody></table></div>
      ${focus.length ? `<p style="margin-top:12px"><b>Focus on:</b> ${focus.slice(0, 8).map((id) => `<span class="chip">${esc(SK[id].skill.name)}</span>`).join('')}</p>` : ''}
      <div class="cta-row" style="margin:8px 0 0"><button class="btn ghost" id="pvDiag">Open check-ups</button></div></div>`;
  }

  /* ---------- TIMES TABLES CHECK ---------- */
  const TM = M.mtc;
  let MT = null; // current times-tables-check run
  function stopMtc() { if (MT) { clearTimeout(MT.timer); clearTimeout(MT.pause); MT = null; } stopGo(); stopFl(); stopPaper(); }

  /* ---------- TIMES TABLES: the map and the 2-minute go ---------- */
  /* The map: one square per fact, coloured by how quickly she answers it right (see Maths.mtc.band). Squares are read out in words. */
  function tableMap(up) {
    up = up || {};
    const facts = store.mtc.facts;
    return `<div class="tmapwrap"><table class="tmap"><caption class="vh">Times tables map. Each square is one fact, coloured by how fast she answers it.</caption>
      <thead><tr><th><span class="vh">times</span></th>${TM.TABLES.map((n) => `<th scope="col">${n}</th>`).join('')}</tr></thead>
      <tbody>${TM.TABLES.map((a) => `<tr><th scope="row">${a}</th>${TM.TABLES.map((b) => { const k = TM.key(a, b), band = TM.band(facts, k); return `<td class="tm-${band}${up[k] ? ' tm-up' : ''}"><span class="vh">${a} times ${b}: ${TM.BAND_LABEL[band]}${up[k] ? ', moved up' : ''}</span></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  const mapLegend = (secs) => `<ul class="tmlegend" aria-label="Colours">${['new', 'slow', 'good', 'fast'].map((b) => `<li><i class="tm-${b}" aria-hidden="true"></i>${TM.BAND_LABEL[b]}${secs ? ' ' + ({ new: '(no right answer yet)', slow: '(over ' + TM.GOOD_MS / 1000 + ' s)', good: '(' + TM.FAST_MS / 1000 + ' to ' + TM.GOOD_MS / 1000 + ' s)', fast: '(under ' + TM.FAST_MS / 1000 + ' s)' }[b]) : ''}</li>`).join('')}</ul>`;

  function tablesView() {
    stopMtc();
    screen = { name: 'tables' };
    const c = TM.counts(store.mtc.facts), started = c.fast + c.good + c.slow > 0;
    set(`
      ${backBtn('Back')}
      ${pageHead(ico('clock', 26), 'Times tables', 'Answer quickly to turn the squares green.', '#12a35e')}
      <button class="hero" id="goStart"><span class="tile">${ico('clock', 30)}</span><span class="htext"><b>2-minute go</b><small>As many as you can</small></span><span class="hgo" aria-hidden="true">${ico('play', 26)}</span></button>
      <section class="panel"><h2 class="ptitle">My map</h2>
        <p class="mapsum">${started ? `<b>${c.fast}</b> of ${TM.TABLES.length * TM.TABLES.length} squares fast` : 'Every square starts grey. Do a 2-minute go to fill it in.'}</p>
        ${tableMap()}${mapLegend()}</section>
      <div class="cta-row"><button class="btn ghost" id="checkGo">${ico('clock', 18)}Times tables check</button><span class="note" style="margin:0;align-self:center">25 questions, 6 seconds each</span></div>`);
    on('#back', 'click', home);
    on('#goStart', 'click', goStart);
    on('#checkGo', 'click', mtcHome);
  }

  /* The 2-minute go: as many questions as she can in two minutes, mostly on facts still being learnt (Maths.mtc.nextGo).
     A right answer moves straight on. A wrong one shows the answer and a trick, and the clock waits while she looks. */
  let GO = null;
  function stopGo() { if (GO) { clearInterval(GO.tick); GO = null; } }
  function goStart() {
    stopMtc();
    const before = {};
    TM.allKeys().forEach((k) => { before[k] = TM.band(store.mtc.facts, k); });
    GO = { before, total: TM.go.seconds * 1000, left: TM.go.seconds * 1000, last: null, q: null, results: [], answered: false, running: false, clockFrom: 0, shownAt: 0 };
    GO.tick = setInterval(goTick, 250);
    goShow();
  }
  const clockText = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function goTick() {
    if (!GO) return;
    if (screen.name !== 'play') { stopGo(); return; } // she went somewhere else
    if (GO.running) { const now = Date.now(); GO.left -= now - GO.clockFrom; GO.clockFrom = now; }
    const el = $app.querySelector('#goClock'), bar = $app.querySelector('.progress > i');
    if (el) el.textContent = clockText(GO.left);
    if (bar) bar.style.width = Math.max(0, Math.round((GO.left / GO.total) * 100)) + '%';
    if (GO.left <= 0) goFinish();
  }
  function goShow() {
    if (!GO) return;
    screen = { name: 'play' };
    const q = GO.q = TM.nextGo(store.mtc.facts, GO.last);
    GO.last = q.key; GO.answered = false;
    const right = GO.results.filter((r) => r.ok).length;
    set(`
      <div class="playbar">
        <button class="iconbtn" id="quit" aria-label="Finish">${ico('close', 20)}</button>
        <div class="progress" role="img" aria-label="Time left"><i style="width:${Math.max(0, Math.round((GO.left / GO.total) * 100))}%"></i></div>
        <div class="counter"><b id="goClock">${clockText(GO.left)}</b></div>
      </div>
      <div class="qcard mtc">
        <div class="qmeta">2-minute go · ${right} right</div>
        <form id="ans" autocomplete="off">
          <div class="mtc-row"><span class="mtc-q">${q.a} × ${q.b} =</span>
            <input id="a" type="text" inputmode="numeric" pattern="[0-9]*" enterkeyhint="done" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Your answer"></div>
          <div class="actions"><button class="btn big" id="check" type="submit">Check</button></div>
        </form>
        <div id="fb" role="status"></div>
      </div>`);
    on('#quit', 'click', goFinish);
    on('#ans', 'submit', (e) => { e.preventDefault(); if (GO && GO.answered) goShow(); else goSubmit(); });
    mountPad({ kind: 'whole' });
    const input = $app.querySelector('#a'); if (input) input.focus();
    GO.shownAt = GO.clockFrom = Date.now(); GO.running = true;
  }
  function goSubmit() {
    if (!GO || GO.answered) return;
    const input = $app.querySelector('#a'), val = input ? input.value.trim() : '', q = GO.q;
    if (!val) { input.classList.add('shake'); setTimeout(() => input.classList.remove('shake'), 350); input.focus(); return; }
    const ok = /^\d+$/.test(val) && Number(val) === q.answer, ms = Date.now() - GO.shownAt;
    TM.record(store.mtc.facts, q.key, ok, ms);
    GO.results.push({ q, given: val, ok, ms });
    save();
    sfx(ok ? 'right' : 'wrong');
    if (ok) { goTick(); if (GO) goShow(); return; }
    GO.answered = true; GO.running = false; // the clock waits while she looks at the answer
    input.disabled = true;
    $app.querySelector('#fb').innerHTML = `<div class="fb bad"><span class="fbicon">${ico('close', 18)}</span><div>
      <strong class="t">${U.pick(TRY)}</strong><div>${q.a} × ${q.b} = <b>${q.answer}</b></div>
      <div class="why">Memory trick: ${TM.tip(q.a, q.b)}</div></div></div>
      <div class="actions"><button class="btn big" id="next" type="button">Next${ico('arrow', 18)}</button></div>`;
    const chk = $app.querySelector('#check'); if (chk) chk.classList.add('hide');
    const next = $app.querySelector('#next'); next.addEventListener('click', goShow);
    setTimeout(() => next.focus(), 30);
  }
  function goFinish() {
    const g = GO; if (!g) return;
    stopGo();
    if (!g.results.length) { tablesView(); return; }
    const score = g.results.filter((r) => r.ok).length, total = g.results.length;
    store.mtc.history.push({ ts: Date.now(), mode: 'practice', focus: false, go: true, score, total });
    if (store.mtc.history.length > 40) store.mtc.history.shift();
    save();
    const rw = reward({ kind: 'mtc', mode: 'practice', focus: false, score, total });
    const up = {};
    TM.allKeys().forEach((k) => { if (TM.BAND_RANK[TM.band(store.mtc.facts, k)] > TM.BAND_RANK[g.before[k]]) up[k] = true; });
    const nUp = Object.keys(up).length, msg = score === total ? 'Perfect!' : score >= total * 0.85 ? 'Fantastic!' : score >= total * 0.6 ? 'Really good effort!' : 'Good practice. These will stick!';
    screen = { name: 'tables-results' };
    set(`
      <section class="panel result">
        <div class="qmeta">2-minute go</div>
        <p class="jbig"><b>${score}</b> right</p>
        <h2>${msg}</h2>
        ${mascotHTML('results', { score, total, noPerfect: true })}
        ${rewardHTML(rw)}
        ${nUp ? `<p><span class="chip">${plural(nUp, 'square')} moved up</span></p>` : ''}
        <div class="cta-row center"><button class="btn big" id="again">Go again</button><button class="btn big ghost" id="home">My map</button></div>
      </section>
      ${pairFacts(g.results.map((r) => ({ q: r.q, ok: r.ok }))).length ? pairCard(pairFacts(g.results.map((r) => ({ q: r.q, ok: r.ok })))) : ''}
      <section class="panel"><h2 class="ptitle">My map</h2>${tableMap(up)}${mapLegend()}${nUp ? '<p class="hint">Squares with a blue outline moved up.</p>' : ''}</section>`);
    celebrate(rw, { score, total, noPerfect: true }); // a 2-minute go has no fixed length, so "everything right" is not a perfect round
    wirePair();
    on('#again', 'click', goStart);
    on('#home', 'click', tablesView);
  }

  /* ---------- QUICK FACTS: rote "at bats" against the clock ---------- */
  /* Ten facts, as fast as she can, and try to beat her best time. A fact she misses shows its answer (no steps, no hints: the point is
     to know it) and comes back a few questions later, so a miss costs her time. The clock waits while she looks at an answer.
     Adding, taking away and dividing are kept in store.fluency; times is the times tables record, so the map fills in too. */
  const FLU = M.fluency;
  let FL = null;
  function stopFl() { if (FL) { clearInterval(FL.tick); FL = null; } }
  const FL_INFO = { add: ['➕', 'Add', '#4263eb'], sub: ['➖', 'Subtract', '#e8590c'], mul: ['✖️', 'Times', '#12a35e'], div: ['➗', 'Divide', '#7950f2'], mix: ['🎲', 'Mixed', '#0ea5e9'] };
  const upText = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  /* every fact of the operations a mode uses, with its colour band now: what "moved up" is measured against */
  const flBands = (mode, o) => { const out = {}, missing = o.style === 'missing'; (mode === 'mix' ? FLU.OPS : [mode]).forEach((op) => { const facts = FLU.record(store, op, missing), bo = { level: o.levels[op], missing }; FLU.facts(op, bo.level).forEach((f) => { out[op + ':' + f.key] = FLU.band(op, facts, f.key, bo); }); }); return out; };

  function fluencyView(focusId) {
    stopMtc();
    screen = { name: 'fluency' };
    const fl = store.fluency, o = FLU.options(store), best = fl.best;
    const card = (mode) => {
      const [tile, name, color] = FL_INFO[mode];
      const lvl = (mode === 'add' || mode === 'sub') && o.levels[mode] > 1 ? ' · Level ' + o.levels[mode] : '';
      const sub = mode === 'mix' ? 'A bit of each' : (() => { const c = FLU.counts(mode, FLU.record(store, mode, o.style === 'missing'), { level: o.levels[mode], missing: o.style === 'missing' }); return c.fast + ' of ' + FLU.total(mode, o.levels[mode]) + ' facts fast'; })();
      const t = best[FLU.modeKey(mode, o)];
      return `<button class="option" id="fl-${mode}" data-mode="${mode}" style="--c:${color}"><span class="tile" aria-hidden="true">${tile}</span><b>${name}${lvl}</b>
        <small>${t ? 'Best time ' + FLU.fmt(t) : 'No time yet'}</small><small>${sub}</small>${FLU.ready(fl.history, mode, o) ? `<small class="tryit">Quick and accurate: try Level ${o.levels[mode] + 1}</small>` : ''}</button>`;
    };
    const radios = (name, legend, items, cur, next) => `<fieldset class="lvlset"><legend>${legend}</legend><div class="lvlrow">${items.map((it) => `<label class="lvl"><input type="radio" name="${name}" value="${it.v}"${it.v === cur ? ' checked' : ''}><span><b>${it.title}</b><small>${it.sub}</small>${it.v === next ? '<em class="tryit">Try this next</em>' : ''}</span></label>`).join('')}</div></fieldset>`;
    const lvlItems = (op) => FLU.LEVELS.map((v) => ({ v, title: 'Level ' + v, sub: FLU.LEVEL_NAME[v] + ' · ' + FLU.LEVEL_EG[op][v] }));
    set(`
      ${backBtn('Back')}
      ${pageHead('⚡', 'Quick facts', '10 facts, as fast as you can. Beat your best time!', '#e8590c')}
      <section class="options">${FLU.MODES.map(card).join('')}</section>
      <section class="panel" id="flOptions"><h2 class="ptitle">Make it harder</h2>
        ${radios('lvl-add', 'Adding', lvlItems('add'), o.levels.add, FLU.ready(fl.history, 'add', o) ? o.levels.add + 1 : 0)}
        ${radios('lvl-sub', 'Taking away', lvlItems('sub'), o.levels.sub, FLU.ready(fl.history, 'sub', o) ? o.levels.sub + 1 : 0)}
        ${radios('style', 'Style of question', FLU.STYLES.map((v) => ({ v, title: FLU.STYLE_NAME[v], sub: FLU.STYLE_EG[v] })), o.style, 0)}
        <p class="hint">Each level and style keeps its own best time. Missing numbers are harder: you have to turn the fact round.</p></section>
      <p class="note">Getting one wrong shows the answer and it comes back a bit later, so it adds to your time. Facts you know well turn green as you get quicker.</p>`);
    on('#back', 'click', home);
    onAll('.option[data-mode]', 'click', (el) => fluencyStart(el.dataset.mode));
    onAll('#flOptions input[type=radio]', 'change', (el) => {
      if (el.name === 'style') store.fluency.style = el.value;
      else store.fluency.level[el.name === 'lvl-add' ? 'add' : 'sub'] = Number(el.value);
      save(); fluencyView(el.name);
    });
    if (focusId) { const el = $app.querySelector('#flOptions input[name="' + focusId + '"]:checked'); if (el) el.focus({ preventScroll: true }); }
  }

  function fluencyStart(mode) {
    stopMtc();
    const o = FLU.options(store), key = FLU.modeKey(mode, o);
    const rest = FLU.round(mode, (op, missing) => FLU.record(store, op, missing), FLU.COUNT, o);
    FL = { mode, o, key, label: FLU.describe(mode, o), rest, total: rest.length, q: null, done: 0, results: [], spent: 0, shownAt: 0, running: false, answered: false, before: flBands(mode, o), prevBest: store.fluency.best[key] };
    FL.tick = setInterval(flTick, 250);
    flShow();
  }
  const flElapsed = () => FL.spent + (FL.running ? Date.now() - FL.shownAt : 0);
  function flTick() {
    if (!FL) return;
    if (screen.name !== 'play') { stopFl(); return; } // she went somewhere else
    const el = $app.querySelector('#flClock'); if (el) el.textContent = upText(flElapsed());
  }
  function flShow() {
    if (!FL) return;
    if (!FL.rest.length) { flFinish(); return; }
    screen = { name: 'play' };
    const q = FL.q = FL.rest.shift();
    FL.answered = false;
    const best = FL.prevBest;
    set(`
      <div class="playbar">
        <button class="iconbtn" id="quit" aria-label="Stop">${ico('close', 20)}</button>
        <div class="progress" role="progressbar" aria-label="Facts answered in Quick facts" aria-valuemin="0" aria-valuemax="${FL.total}" aria-valuenow="${FL.done}"><i style="width:${Math.round((FL.done / FL.total) * 100)}%"></i></div>
        <div class="counter" aria-hidden="true"><b id="flClock">${upText(flElapsed())}</b></div>
      </div>
      <div class="qcard mtc">
        <div class="qmeta">Quick facts · ${FL.label} · ${FL.done + 1} of ${FL.total}${best ? ' · Best ' + FLU.fmt(best) : ''}</div>
        <form id="ans" autocomplete="off">
          <div class="mtc-row"><span class="mtc-q">${FLU.text(q)}</span>
            <input id="a" type="text" inputmode="numeric" pattern="[0-9]*" enterkeyhint="done" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Your answer"></div>
          <div class="actions"><button class="btn big" id="check" type="submit">Check</button></div>
        </form>
        <div id="fb" role="status"></div>
      </div>`);
    on('#quit', 'click', () => { stopFl(); fluencyView(); });
    on('#ans', 'submit', (e) => { e.preventDefault(); if (FL && FL.answered) flShow(); else flSubmit(); });
    mountPad({ kind: 'whole' });
    const input = $app.querySelector('#a'); if (input) input.focus();
    FL.shownAt = Date.now(); FL.running = true;
  }
  function flSubmit() {
    if (!FL || FL.answered) return;
    const input = $app.querySelector('#a'), val = input ? input.value.trim() : '', q = FL.q;
    if (!val) { input.classList.add('shake'); setTimeout(() => input.classList.remove('shake'), 350); input.focus(); return; }
    const ok = /^\d+$/.test(val) && Number(val) === q.answer, ms = Date.now() - FL.shownAt;
    FL.spent += ms; FL.running = false;
    // a fact she has just seen the answer to is not recalled quickly, so a second go counts as a right answer but sets no speed
    TM.record(FLU.record(store, q.op, !!q.missing), q.key, ok, q.again ? undefined : ms);
    FL.results.push({ q, given: val, ok, ms });
    save();
    sfx(ok ? 'right' : 'wrong');
    if (ok) { FL.done++; flShow(); return; }
    FL.rest = FLU.requeue(FL.rest, q);
    FL.answered = true;
    input.disabled = true;
    $app.querySelector('#fb').innerHTML = `<div class="fb bad"><span class="fbicon">${ico('close', 18)}</span><div>
      <strong class="t">${U.pick(TRY)}</strong><div>${q.missing ? esc(FLU.full(q)) + '<br>The missing number is <b>' + q.answer + '</b>' : esc(FLU.text(q)) + ' <b>' + q.answer + '</b>'}</div>
      ${q.misses < FLU.MAX_MISSES ? '<div class="why">This one comes back in a moment.</div>' : ''}</div></div>
      <div class="actions"><button class="btn big" id="next" type="button">Next${ico('arrow', 18)}</button></div>`;
    const chk = $app.querySelector('#check'); if (chk) chk.classList.add('hide');
    const next = $app.querySelector('#next'); next.addEventListener('click', flShow);
    setTimeout(() => next.focus(), 30);
  }
  function flFinish() {
    const g = FL; if (!g) return;
    stopFl();
    const sum = FLU.summary(g.results, g.total), fl = store.fluency, nb = FLU.newBest(g.prevBest, sum.ms);
    fl.best[g.key] = nb.best;
    fl.history.push({ ts: Date.now(), op: g.key, ms: sum.ms, score: sum.score, total: sum.total });
    if (fl.history.length > FLU.TIME_KEPT) fl.history.shift();
    save();
    const rw = reward({ kind: 'fluency', mode: g.key, score: sum.score, total: sum.total, newBest: nb.isBest });
    const after = flBands(g.mode, g.o);
    const nUp = Object.keys(after).filter((k) => TM.BAND_RANK[after[k]] > TM.BAND_RANK[g.before[k]]).length;
    const msg = sum.score === sum.total ? 'Perfect!' : sum.score >= sum.total * 0.8 ? 'Fantastic!' : sum.score >= sum.total * 0.6 ? 'Really good effort!' : 'Good practice. These will stick!';
    screen = { name: 'fluency-results' };
    set(`
      <section class="panel result">
        <div class="qmeta">Quick facts · ${g.label}</div>
        <p class="jbig"><b>${FLU.fmt(sum.ms)}</b></p>
        <h2>${msg}</h2>
        <p>${nb.first ? "That's your time to beat." : nb.isBest ? `<span class="chip lvlup">New best!</span> It was ${FLU.fmt(nb.was)}.` : `Your best is ${FLU.fmt(nb.best)}. Can you beat it?`}</p>
        <p>${sum.score} of ${sum.total} right first time${nUp ? ` <span class="chip">${plural(nUp, 'fact')} got quicker</span>` : ''}</p>
        ${rewardHTML(rw)}
        ${sum.missed.length ? `<div class="flmiss"><h3>Look at these again</h3><p>${sum.missed.map((q) => `<span class="chip">${esc(FLU.full(q))}</span>`).join('')}</p></div>` : ''}
        <div class="cta-row center"><button class="btn big" id="again">Go again</button><button class="btn big ghost" id="home">Quick facts</button></div>
      </section>
      ${pairFacts(g.results).length ? pairCard(pairFacts(g.results)) : ''}`);
    celebrate(rw, { score: sum.score, total: sum.total });
    wirePair();
    on('#again', 'click', () => fluencyStart(g.mode));
    on('#home', 'click', fluencyView);
  }

  function mtcHome() {
    stopMtc();
    screen = { name: 'mtc' };
    const timedRuns = store.mtc.history.filter((x) => x.mode === 'timed' && !x.focus);
    const best = timedRuns.length ? Math.max(...timedRuns.map((x) => x.score)) : null;
    const tricky = TM.tricky(store.mtc.facts);
    set(`
      ${backBtn('Times tables')}
      ${pageHead(ico('clock', 26), 'Times tables check', 'The real Year 4 check is on a screen: 25 questions, 6 seconds for each, with a short pause in between. Practise here first, with no pressure.', '#12a35e')}
      <section class="options">
        <button class="option" id="mtcPractice" style="--c:#4263eb"><span class="tile">🧠</span><b>Practice</b><small>No timer. Shows the answer and a memory trick after every question.</small></button>
        <button class="option" id="mtcTimed" style="--c:#f76707"><span class="tile">⏱️</span><b>Timed check</b><small>25 questions, 6 seconds each, just like the real thing. Answers at the end.</small></button>
      </section>
      ${best !== null ? `<p class="note">Your best timed score: <b>${best} / ${TM.COUNT}</b></p>` : ''}
      ${tricky.length ? `<section class="panel"><h2 class="ptitle">Tricky facts</h2>
        <p>${tricky.slice(0, 12).map((k) => `<span class="chip">${TM.label(k)}</span>`).join('')}</p>
        <button class="btn good" id="mtcTricky">${ico('target', 18)}Practise tricky facts</button></section>` : ''}
      <p class="note">This is practice, not the official check, so the score is just for you.</p>`);
    on('#back', 'click', tablesView);
    on('#mtcPractice', 'click', () => mtcStart('practice'));
    on('#mtcTimed', 'click', () => mtcStart('timed'));
    on('#mtcTricky', 'click', () => mtcStart('practice', tricky.slice(0, 10)));
  }

  function mtcStart(mode, focus) {
    stopMtc();
    const count = focus ? Math.min(20, Math.max(8, focus.length * 2)) : TM.COUNT;
    MT = { mode, focus: !!focus, qs: TM.make(count, focus), i: 0, results: [], answered: false, timer: null, pause: null };
    mtcShow();
  }

  function mtcShow() {
    if (MT.i >= MT.qs.length) return mtcFinish();
    screen = { name: 'play' };
    const q = MT.qs[MT.i], timed = MT.mode === 'timed', n = MT.qs.length;
    set(`
      <div class="playbar">
        <button class="iconbtn" id="quit" aria-label="Stop">${ico('close', 20)}</button>
        <div class="progress" role="progressbar" aria-label="Questions answered in the times tables check" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${MT.i}"><i style="width:${Math.round((MT.i / n) * 100)}%"></i></div>
        <div class="counter"><b>${MT.i + 1}</b>/${n}</div>
      </div>
      <div class="qcard mtc">
        <div class="qmeta">${timed ? 'Timed check' : 'Practice'}</div>
        <form id="ans" autocomplete="off">
          <div class="mtc-row"><span class="mtc-q">${q.a} × ${q.b} =</span>
            <input id="a" type="text" inputmode="numeric" pattern="[0-9]*" enterkeyhint="done" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Your answer"></div>
          ${timed ? `<div class="timer" aria-hidden="true"><i style="animation-duration:${TM.timing.answerMs}ms"></i></div>`
            : '<div class="actions"><button class="btn big" id="check" type="submit">Check</button></div>'}
        </form>
        <div id="fb" role="status"></div>
      </div>`);
    on('#quit', 'click', () => { if (!timed || confirm('Stop the check? This attempt will not be saved.')) { stopMtc(); mtcHome(); } });
    on('#ans', 'submit', (e) => { e.preventDefault(); if (MT.answered) { mtcNext(); } else { mtcSubmit(false); } });
    mountPad({ kind: 'whole', enter: timed }); // the timed check has no Check button, so its pad has an Enter key
    const input = $app.querySelector('#a'); if (input) input.focus();
    MT.shownAt = Date.now();
    if (timed) MT.timer = setTimeout(() => mtcSubmit(true), TM.timing.answerMs);
  }

  function mtcSubmit(timeUp) {
    if (!MT || MT.answered) return;
    const input = $app.querySelector('#a');
    const val = input ? input.value.trim() : '';
    const q = MT.qs[MT.i], timed = MT.mode === 'timed';
    if (!timed && !val) { input.classList.add('shake'); setTimeout(() => input.classList.remove('shake'), 350); input.focus(); return; }
    clearTimeout(MT.timer);
    MT.answered = true;
    const ok = /^\d+$/.test(val) && Number(val) === q.answer;
    MT.results.push({ q, given: val, ok });
    TM.record(store.mtc.facts, q.key, ok, Date.now() - MT.shownAt); // how long a right answer took is what colours her map
    save();
    if (input) input.disabled = true;
    const bar = $app.querySelector('.progress > i'); if (bar) bar.style.width = Math.round(((MT.i + 1) / MT.qs.length) * 100) + '%';
    const pb = $app.querySelector('.progress'); if (pb) pb.setAttribute('aria-valuenow', MT.i + 1);
    if (timed) {
      // no feedback in the timed check: blank pause, then the next question
      const card = $app.querySelector('.qcard'); if (card) card.innerHTML = '<div class="mtc-pause" aria-hidden="true">•</div>';
      MT.pause = setTimeout(mtcNext, TM.timing.pauseMs);
      return;
    }
    sfx(ok ? 'right' : 'wrong');
    $app.querySelector('#fb').innerHTML = `<div class="fb ${ok ? 'ok' : 'bad'}"><span class="fbicon">${ico(ok ? 'check' : 'close', 18)}</span><div>
      <strong class="t">${ok ? U.pick(PRAISE) : U.pick(TRY)}</strong>
      ${ok ? '' : `<div>${q.a} × ${q.b} = <b>${q.answer}</b></div>`}
      <div class="why">${ok ? '' : 'Memory trick: '}${ok ? '' : TM.tip(q.a, q.b)}</div></div></div>
      <div class="actions"><button class="btn big" id="next" type="button">${MT.i + 1 >= MT.qs.length ? 'See my results' : 'Next'}${ico('arrow', 18)}</button></div>`;
    const chk = $app.querySelector('#check'); if (chk) chk.classList.add('hide');
    const next = $app.querySelector('#next'); next.addEventListener('click', mtcNext);
    setTimeout(() => next.focus(), 30);
  }

  function mtcNext() { if (!MT || !MT.answered) return; MT.i++; MT.answered = false; mtcShow(); }

  function mtcFinish() {
    const results = MT.results, mode = MT.mode, focus = MT.focus;
    const score = results.filter((r) => r.ok).length, total = results.length;
    const prev = store.mtc.history.filter((x) => x.mode === 'timed' && !x.focus).map((x) => x.score);
    const newBest = mode === 'timed' && !focus && score > Math.max(0, ...prev);
    store.mtc.history.push({ ts: Date.now(), mode, focus, score, total });
    if (store.mtc.history.length > 40) store.mtc.history.shift();
    save();
    const rw = reward({ kind: 'mtc', mode, focus, score, total });
    stopMtc();
    const wrong = results.filter((r) => !r.ok);
    const tricky = TM.tricky(store.mtc.facts);
    const msg = score === total ? 'Perfect!' : score >= total * 0.85 ? 'Fantastic!' : score >= total * 0.6 ? 'Really good effort!' : 'Good practice. These will stick!';
    screen = { name: 'mtc-results' };
    set(`
      <section class="panel result">
        <div class="qmeta">${mode === 'timed' ? 'Timed check' : focus ? 'Tricky facts' : 'Practice'}</div>
        ${ring(score, total)}
        <h2>${msg}</h2>
        ${mascotHTML('results', { score, total })}
        ${rewardHTML(rw)}
        ${newBest ? '<p><span class="chip">New personal best!</span></p>' : ''}
        <div class="cta-row center">
          <button class="btn big" id="again">Go again</button>
          ${tricky.length ? `<button class="btn big good" id="tricky">${ico('target', 18)}Tricky facts</button>` : ''}
          <button class="btn big ghost" id="home">All topics</button></div>
      </section>
      ${wrong.length ? `<section class="panel"><h2 class="ptitle">Have another look at these</h2><div class="chips">${wrong.map((r) =>
        `<span class="rchip n">${r.q.a} × ${r.q.b} = <b>${r.q.answer}</b><small>${r.given ? ' (you typed ' + esc(r.given) + ')' : ' (no answer)'}</small></span>`).join('')}</div></section>` : ''}`);
    celebrate(rw, { score, total });
    on('#again', 'click', () => (focus ? mtcStart('practice', tricky.slice(0, 10)) : mtcStart(mode)));
    on('#tricky', 'click', () => mtcStart('practice', tricky.slice(0, 10)));
    on('#home', 'click', home);
  }

  function mtcParentPanel() {
    const h = store.mtc.history;
    const timed = h.filter((x) => x.mode === 'timed' && !x.focus);
    const best = timed.length ? Math.max(...timed.map((x) => x.score)) : null;
    const tricky = TM.tricky(store.mtc.facts);
    const recent = h.slice(-5).reverse();
    const c = TM.counts(store.mtc.facts);
    return `<div class="panel" id="mtcPanel"><h2 class="ptitle">Times tables check</h2>
      <p><b>${c.fast}</b> of ${TM.TABLES.length * TM.TABLES.length} squares fast · ${c.good} good · ${c.slow} getting quicker · ${c.new} not yet</p>
      ${tableMap()}${mapLegend(true)}
      ${how(`<p>Each square is one fact (7 × 8 and 8 × 7 share a colour). It is coloured by how quickly she has answered it <em>right</em> recently: the average of her last three right answers, under ${TM.FAST_MS / 1000} seconds is Fast, under ${TM.GOOD_MS / 1000} is Good (the real check's limit), slower is Getting quicker. Wrong answers never change a colour, but a fact she keeps missing is practised more in the 2-minute go. In England, Year 4 pupils take the official multiplication tables check in June; this is practice for it, not a prediction.</p>`)}
      <h3 class="melabel">Check and 2-minute go history</h3>
      ${h.length ? `<p>Best timed score: <b>${best === null ? '–' : best + ' / ' + TM.COUNT}</b> · attempts: ${h.length}</p>
        <div class="tablewrap"><table class="stats"><thead><tr><th>When</th><th>Mode</th><th>Score</th></tr></thead><tbody>${recent.map((x) =>
          `<tr><td>${new Date(x.ts).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td><td>${x.mode === 'timed' ? 'Timed' : x.go ? '2-minute go' : x.focus ? 'Tricky facts' : 'Practice'}</td><td>${x.score}/${x.total}</td></tr>`).join('')}</tbody></table></div>`
        : '<p>No attempts yet.</p>'}
      ${tricky.length ? `<p style="margin-top:10px"><b>Tricky facts:</b> ${tricky.slice(0, 12).map((k) => `<span class="chip">${TM.label(k)}</span>`).join('')}</p>` : ''}
    </div>`;
  }

  /* Enter always moves on once an answer has been checked (unless the Next button itself has focus, which handles Enter natively) */
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || (e.target && e.target.tagName === 'BUTTON')) return;
    if (e.target && e.target.closest && e.target.closest('.flagpanel')) return;
    if (S && S.answered) { e.preventDefault(); advance(); }
    else if (MT && MT.mode === 'practice' && MT.answered) { e.preventDefault(); mtcNext(); }
    else if (GO && GO.answered) { e.preventDefault(); goShow(); }
  });

  window.MathsApp = { get session() { return S; }, get mtc() { return MT; }, get store() { return store; }, start, home, mtcHome, mtcStart, trophies, diagHub, diagStart, get diag() { return DG; }, get db() { return db; }, get pad() { return PAD; }, parentView };
  home();
})();
