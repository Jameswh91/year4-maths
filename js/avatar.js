/* Avatar and coins. A character she can dress with coins earned by finishing rounds.
   Pure logic and SVG strings (no DOM) so it can be tested in node. The art is plain SVG built from shapes, so it works
   offline and is easy to swap. Coins are earned for finishing a round, not for each answer, so rushing does not pay. */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const A = (M.avatar = {});

  /* ---------- the look she chooses for free ---------- */
  A.SKIN = [['#fde0c8', 'Very light'], ['#f5c9a1', 'Light'], ['#e0a97a', 'Medium'], ['#c68642', 'Tan'], ['#8d5524', 'Brown'], ['#5c3a1e', 'Dark brown']];
  A.HAIR = [['#2b2118', 'Black'], ['#6b4423', 'Brown'], ['#b5541c', 'Ginger'], ['#e0b84a', 'Blonde'], ['#8f4bbf', 'Purple'], ['#e35d8f', 'Pink']];

  /* ---------- the shop ---------- */
  A.SLOTS = [
    { id: 'hat', label: 'Hats', icon: '🎩', optional: true },
    { id: 'glasses', label: 'Glasses', icon: '👓', optional: true },
    { id: 'top', label: 'Tops', icon: '👕' },
    { id: 'shoes', label: 'Shoes', icon: '👟' },
    { id: 'bg', label: 'Backgrounds', icon: '🌄' },
  ];
  /* What part of the picture shows in a shop thumbnail: [x, y, width, height] of the 200 x 240 drawing */
  A.CROP = { hat: [30, 0, 140, 125], glasses: [50, 55, 100, 70], top: [30, 108, 140, 125], shoes: [45, 190, 110, 50], bg: [0, 0, 200, 240], me: [30, 10, 140, 150] };

  const star = (cx, cy, R, r, n) => {
    const pts = [];
    for (let i = 0; i < n * 2; i++) { const a = (Math.PI * i) / n - Math.PI / 2, d = i % 2 ? r : R; pts.push((cx + d * Math.cos(a)).toFixed(1) + ',' + (cy + d * Math.sin(a)).toFixed(1)); }
    return pts.join(' ');
  };
  const dots = (list, fill, r) => list.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="${p[2] || r}" fill="${fill}"/>`).join('');

  /* Each item: id, slot, name, price (0 = she starts with it) and art(). Art for tops returns {back, front, sleeve}. */
  const tee = (fill, o) => Object.assign({ fill }, o || {});
  A.ITEMS = [
    // hats
    { id: 'hat-cap', slot: 'hat', name: 'Baseball cap', price: 30, art: () => '<path d="M62 76Q62 42 100 42Q138 42 138 76Z" fill="#e03131"/><path d="M118 74Q152 68 162 80Q142 86 118 82Z" fill="#c92a2a"/><circle cx="100" cy="42" r="4" fill="#c92a2a"/>' },
    { id: 'hat-bow', slot: 'hat', name: 'Big bow', price: 30, art: () => '<path d="M72 56L48 40V72Z" fill="#f06595"/><path d="M72 56L96 40V72Z" fill="#f06595"/><circle cx="72" cy="56" r="7" fill="#d6336c"/>' },
    { id: 'hat-sun', slot: 'hat', name: 'Sun hat', price: 40, art: () => '<path d="M70 62Q70 34 100 34Q130 34 130 62Z" fill="#f2cc8f"/><ellipse cx="100" cy="62" rx="60" ry="12" fill="#e9b872"/><path d="M70 54H130V62H70Z" fill="#e03131"/>' },
    { id: 'hat-top', slot: 'hat', name: 'Top hat', price: 60, art: () => '<rect x="72" y="12" width="56" height="46" rx="4" fill="#212529"/><rect x="72" y="42" width="56" height="9" fill="#e03131"/><ellipse cx="100" cy="58" rx="42" ry="9" fill="#212529"/>' },
    { id: 'hat-cowboy', slot: 'hat', name: 'Cowboy hat', price: 60, art: () => '<path d="M74 58Q72 26 100 32Q128 26 126 58Z" fill="#b9772f"/><path d="M40 62Q66 78 100 68Q134 78 160 62Q152 52 128 56L72 56Q48 52 40 62Z" fill="#a0662b"/><rect x="76" y="48" width="48" height="7" fill="#5c3a1e"/>' },
    { id: 'hat-wizard', slot: 'hat', name: 'Wizard hat', price: 90, art: () => `<path d="M68 60L100 4L132 60Z" fill="#5f3dc4"/><ellipse cx="100" cy="60" rx="50" ry="10" fill="#4c2fa8"/>${dots([[96, 36, 3], [110, 48, 3], [88, 52, 2.5]], '#ffd43b')}` },
    { id: 'hat-grad', slot: 'hat', name: 'Graduation cap', price: 80, art: () => '<path d="M76 52V66Q100 76 124 66V52Z" fill="#343a40"/><polygon points="100,26 158,46 100,66 42,46" fill="#212529"/><path d="M152 48V72" stroke="#f5b800" stroke-width="3"/><circle cx="152" cy="74" r="4" fill="#f5b800"/>' },
    { id: 'hat-crown', slot: 'hat', name: 'Golden crown', price: 120, art: () => `<path d="M64 58L70 28L86 44L100 24L114 44L130 28L136 58Z" fill="#f5b800" stroke="#e08e00" stroke-width="2" stroke-linejoin="round"/>${dots([[100, 40, 4], [78, 50, 3], [122, 50, 3]], '#e03131')}` },
    // glasses
    { id: 'gl-round', slot: 'glasses', name: 'Round glasses', price: 30, art: () => '<g fill="rgba(255,255,255,.3)" stroke="#212529" stroke-width="3"><circle cx="86" cy="94" r="12"/><circle cx="114" cy="94" r="12"/></g><path d="M98 93H102M74 93L62 91M126 93L138 91" stroke="#212529" stroke-width="3" fill="none"/>' },
    { id: 'gl-sun', slot: 'glasses', name: 'Cool sunglasses', price: 50, art: () => '<rect x="71" y="85" width="27" height="19" rx="7" fill="#212529"/><rect x="102" y="85" width="27" height="19" rx="7" fill="#212529"/><path d="M98 91H102M71 90L62 89M129 90L138 89" stroke="#212529" stroke-width="3" fill="none"/><path d="M76 89L84 89M107 89L115 89" stroke="#fff" stroke-width="2" opacity=".5"/>' },
    { id: 'gl-star', slot: 'glasses', name: 'Star shades', price: 70, art: () => `<g fill="#f06595" stroke="#c2255c" stroke-width="2" stroke-linejoin="round"><polygon points="${star(85, 94, 15, 7, 5)}"/><polygon points="${star(115, 94, 15, 7, 5)}"/></g><path d="M100 93H100M72 92L62 91M128 92L138 91" stroke="#c2255c" stroke-width="3" fill="none"/>` },
    // tops
    { id: 'top-blue', slot: 'top', name: 'Blue tee', price: 0, art: () => tee('#4c6ef5') },
    { id: 'top-red', slot: 'top', name: 'Red tee', price: 20, art: () => tee('#e03131') },
    { id: 'top-green', slot: 'top', name: 'Green tee', price: 20, art: () => tee('#2f9e44') },
    { id: 'top-stripe', slot: 'top', name: 'Stripy top', price: 40, art: () => tee('#f8f9fa', { stripe: '#f03e3e' }) },
    { id: 'top-hoodie', slot: 'top', name: 'Purple hoodie', price: 60, art: () => tee('#7950f2', { hoodie: '#6741d9' }) },
    { id: 'top-hero', slot: 'top', name: 'Superhero outfit', price: 100, art: () => tee('#1971c2', { cape: '#e03131', badge: true }) },
    { id: 'top-gold', slot: 'top', name: 'Sparkly gold top', price: 120, art: () => tee('#f5b800', { sparkle: true }) },
    // shoes
    { id: 'sh-train', slot: 'shoes', name: 'Trainers', price: 0, art: () => ({ fill: '#f1f3f8', accent: '#4263eb' }) },
    { id: 'sh-boots', slot: 'shoes', name: 'Red boots', price: 30, art: () => ({ fill: '#e03131', accent: '#fff' }) },
    { id: 'sh-rainbow', slot: 'shoes', name: 'Rainbow trainers', price: 60, art: () => ({ fill: '#fff', accent: '#f76707', stripes: ['#e03131', '#fab005', '#4263eb'] }) },
    { id: 'sh-gold', slot: 'shoes', name: 'Golden shoes', price: 90, art: () => ({ fill: '#f5b800', accent: '#fff3bf' }) },
    // backgrounds (they sit behind the character; the lower strip is the ground)
    { id: 'bg-sky', slot: 'bg', name: 'Sunny sky', price: 0, art: () => `<rect width="200" height="240" fill="#cfe8ff"/><circle cx="160" cy="38" r="17" fill="#ffd43b"/><ellipse cx="44" cy="40" rx="26" ry="9" fill="#fff"/><ellipse cx="60" cy="34" rx="16" ry="9" fill="#fff"/><rect y="206" width="200" height="34" fill="#8ce99a"/>` },
    { id: 'bg-meadow', slot: 'bg', name: 'Flower meadow', price: 30, art: () => `<rect width="200" height="240" fill="#d3f9d8"/><rect y="200" width="200" height="40" fill="#69db7c"/>${dots([[24, 214, 4], [60, 226, 4], [150, 216, 4], [182, 228, 4], [18, 190, 3], [176, 196, 3]], '#f06595')}${dots([[40, 218, 3], [130, 230, 3], [100, 214, 3]], '#ffd43b')}` },
    { id: 'bg-beach', slot: 'bg', name: 'Beach', price: 50, art: () => '<rect width="200" height="240" fill="#a5d8ff"/><rect y="140" width="200" height="56" fill="#4dabf7"/><rect y="196" width="200" height="44" fill="#ffe8a3"/><circle cx="40" cy="44" r="16" fill="#ffd43b"/><path d="M0 160Q25 152 50 160T100 160T150 160T200 160" fill="none" stroke="#fff" stroke-width="3" opacity=".7"/>' },
    { id: 'bg-night', slot: 'bg', name: 'Night sky', price: 60, art: () => `<rect width="200" height="240" fill="#1c2541"/><circle cx="158" cy="44" r="17" fill="#fff3bf"/><circle cx="165" cy="39" r="15" fill="#1c2541"/>${dots([[30, 30, 1.8], [64, 62, 1.4], [100, 24, 1.8], [24, 100, 1.4], [176, 110, 1.6], [120, 70, 1.2]], '#fff')}<rect y="206" width="200" height="34" fill="#2f5233"/>` },
    { id: 'bg-space', slot: 'bg', name: 'Outer space', price: 90, art: () => `<rect width="200" height="240" fill="#0b0b2e"/><circle cx="150" cy="52" r="22" fill="#f76707"/><ellipse cx="150" cy="52" rx="34" ry="8" fill="none" stroke="#ffd8a8" stroke-width="3"/>${dots([[26, 28, 1.8], [60, 80, 1.4], [96, 30, 1.6], [24, 130, 1.4], [178, 140, 1.8], [120, 100, 1.2], [70, 20, 1.2]], '#fff')}<rect y="208" width="200" height="32" fill="#495057"/>` },
    { id: 'bg-rainbow', slot: 'bg', name: 'Rainbow', price: 100, art: () => `<rect width="200" height="240" fill="#e7f5ff"/>${['#e03131', '#f76707', '#fab005', '#40c057', '#4263eb', '#7950f2'].map((c, i) => `<path d="M${-6 + i * 8} 214A${106 - i * 8} ${106 - i * 8} 0 0 1 ${206 - i * 8} 214" fill="none" stroke="${c}" stroke-width="9"/>`).join('')}<rect y="206" width="200" height="34" fill="#8ce99a"/>` },
  ];
  const BY_ID = {};
  A.ITEMS.forEach((it) => { BY_ID[it.id] = it; });
  A.item = (id) => (Object.prototype.hasOwnProperty.call(BY_ID, id) ? BY_ID[id] : null);
  A.itemsFor = (slot) => A.ITEMS.filter((it) => it.slot === slot);
  A.slot = (id) => A.SLOTS.filter((s) => s.id === id)[0];

  /* ---------- state: what she owns and wears ---------- */
  A.blank = () => ({ look: { skin: 1, hair: 1 }, owned: [], worn: { hat: null, glasses: null, top: 'top-blue', shoes: 'sh-train', bg: 'bg-sky' } });
  const int = (v, lo, hi, d) => { v = Number(v); if (!Number.isFinite(v)) return d; return Math.min(hi, Math.max(lo, Math.round(v))); };
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  A.owns = (av, id) => { const it = A.item(id); return !!it && (it.price === 0 || av.owned.indexOf(id) !== -1); };

  /* Anything -> a valid avatar. Only known items, only ones she owns can be worn. Safe on untrusted data. */
  A.sanitize = function (raw) {
    const av = A.blank();
    if (!isObj(raw)) return av;
    if (isObj(raw.look)) { av.look.skin = int(raw.look.skin, 0, A.SKIN.length - 1, 1); av.look.hair = int(raw.look.hair, 0, A.HAIR.length - 1, 1); }
    if (Array.isArray(raw.owned)) raw.owned.slice(0, 200).forEach((id) => { const it = A.item(id); if (it && it.price > 0 && av.owned.indexOf(id) === -1) av.owned.push(id); });
    if (isObj(raw.worn)) A.SLOTS.forEach((s) => {
      const id = raw.worn[s.id], it = A.item(id);
      if (it && it.slot === s.id && A.owns(av, id)) av.worn[s.id] = id;
    });
    return av;
  };

  /* ---------- coins ---------- */
  /* 5 for finishing + 5 per star, then small bonuses. Returns { total, parts: [{label, coins}] } */
  A.coinsFor = function (o) {
    const stars = Math.max(1, Math.min(3, o.stars || 1)), parts = [{ label: 'finishing the round', coins: 5 }, { label: stars + (stars === 1 ? ' star' : ' stars'), coins: 5 * stars }];
    if (o.badges) parts.push({ label: o.badges === 1 ? 'a new badge' : o.badges + ' new badges', coins: 10 * o.badges });
    if (o.recovered) parts.push({ label: 'bouncing back', coins: 5 });
    if (o.firstToday && o.streak >= 2) parts.push({ label: 'a ' + o.streak + ' day streak', coins: 5 });
    return { total: parts.reduce((a, p) => a + p.coins, 0), parts };
  };
  /* Someone who already has stars from before the shop existed starts with coins for them */
  A.startingCoins = (stars) => Math.max(0, Math.round(stars || 0)) * 8;
  A.spent = (av) => av.owned.reduce((a, id) => a + (A.item(id) ? A.item(id).price : 0), 0);

  /* Make a learner object consistent: valid avatar, whole-number coins. Old saves get starting coins once. */
  A.fix = function (p) {
    const seed = p.coins === undefined || p.coins === null;
    p.avatar = A.sanitize(p.avatar);
    p.coins = seed ? A.startingCoins(p.stars) : int(p.coins, 0, 10000000, 0);
    p.earned = seed ? p.coins : int(p.earned, 0, 10000000, p.coins);
    if (p.earned < p.coins) p.earned = p.coins;
    return p;
  };
  A.award = (p, n) => { p.coins += n; p.earned += n; return n; };

  /* Buy an item (and wear it). Returns { ok } or { ok: false, reason } */
  A.buy = function (p, id) {
    const it = A.item(id);
    if (!it) return { ok: false, reason: 'unknown' };
    if (A.owns(p.avatar, id)) return { ok: false, reason: 'owned' };
    if (p.coins < it.price) return { ok: false, reason: 'short', need: it.price - p.coins };
    p.coins -= it.price;
    p.avatar.owned.push(id);
    p.avatar.worn[it.slot] = id;
    return { ok: true };
  };
  A.wear = function (p, id) {
    const it = A.item(id);
    if (!it || !A.owns(p.avatar, id)) return false;
    p.avatar.worn[it.slot] = id;
    return true;
  };
  /* Hats and glasses can come off; tops, shoes and backgrounds can only be swapped */
  A.takeOff = function (p, slot) {
    const s = A.slot(slot);
    if (!s || !s.optional) return false;
    p.avatar.worn[slot] = null;
    return true;
  };

  /* ---------- drawing ---------- */
  /* The character as an SVG string. opts: crop (a slot id or 'me'), label, cls. */
  A.render = function (av, opts) {
    opts = opts || {};
    const skin = A.SKIN[av.look.skin][0], hair = A.HAIR[av.look.hair][0];
    const worn = (slot) => (av.worn[slot] && A.item(av.worn[slot])) || null;
    const top = (worn('top') || A.item('top-blue')).art(), shoes = (worn('shoes') || A.item('sh-train')).art(), bg = worn('bg') || A.item('bg-sky');
    const hat = worn('hat'), gl = worn('glasses');
    const fill = top.fill, dark = top.hoodie || '#00000026';
    let s = bg.art();
    if (top.cape) s += `<path d="M66 140Q36 190 50 224L150 224Q164 190 134 140Z" fill="${top.cape}"/>`;
    if (top.hoodie) s += `<path d="M68 136Q100 102 132 136Q100 150 68 136Z" fill="${top.hoodie}"/>`;
    s += `<ellipse cx="100" cy="90" rx="46" ry="48" fill="${hair}"/>`;                                      // hair behind the head
    s += `<rect x="79" y="194" width="18" height="30" rx="5" fill="#2b3a67"/><rect x="103" y="194" width="18" height="30" rx="5" fill="#2b3a67"/>`; // legs
    s += `<ellipse cx="88" cy="228" rx="18" ry="9" fill="${shoes.fill}"/><ellipse cx="112" cy="228" rx="18" ry="9" fill="${shoes.fill}"/>`;
    s += `<path d="M72 230Q88 234 104 230M96 230Q112 234 128 230" stroke="${shoes.accent}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    if (shoes.stripes) s += shoes.stripes.map((c, i) => `<path d="M${74 + i * 2} ${224 + i * 2.5}H${102 - i * 2}M${98 + i * 2} ${224 + i * 2.5}H${126 - i * 2}" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`).join('');
    s += `<rect x="46" y="146" width="26" height="48" rx="13" fill="${fill}"/><rect x="128" y="146" width="26" height="48" rx="13" fill="${fill}"/>`; // sleeves
    s += `<rect x="66" y="138" width="68" height="64" rx="20" fill="${fill}"/>`;
    if (top.stripe) s += [150, 164, 178, 192].map((y) => `<rect x="68" y="${y}" width="64" height="6" fill="${top.stripe}"/>`).join('') + [156, 170].map((y) => `<rect x="48" y="${y}" width="22" height="6" fill="${top.stripe}"/><rect x="130" y="${y}" width="22" height="6" fill="${top.stripe}"/>`).join('');
    if (top.hoodie) s += `<rect x="80" y="178" width="40" height="17" rx="7" fill="${dark}"/><path d="M92 142V162M108 142V162" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>`;
    if (top.badge) s += `<polygon points="${star(100, 168, 13, 6, 5)}" fill="#ffd43b" stroke="#e08e00" stroke-width="1.5" stroke-linejoin="round"/>`;
    if (top.sparkle) s += `<g fill="#fff">${[[84, 156, 5], [114, 150, 4], [104, 176, 6], [80, 186, 4], [124, 190, 4]].map((p) => `<polygon points="${star(p[0], p[1], p[2], p[2] / 2.4, 4)}"/>`).join('')}</g>`;
    s += `<circle cx="59" cy="196" r="9" fill="${skin}"/><circle cx="141" cy="196" r="9" fill="${skin}"/>`;       // hands
    s += `<rect x="91" y="122" width="18" height="22" rx="6" fill="${skin}"/>`;                                    // neck
    s += `<circle cx="58" cy="94" r="8" fill="${skin}"/><circle cx="142" cy="94" r="8" fill="${skin}"/>`;           // ears
    s += `<circle cx="100" cy="90" r="42" fill="${skin}"/>`;
    s += `<path d="M58 88Q54 44 100 44Q146 44 142 88Q124 62 100 64Q76 62 58 88Z" fill="${hair}"/>`;                // fringe
    s += `<circle cx="86" cy="96" r="4.8" fill="#212529"/><circle cx="114" cy="96" r="4.8" fill="#212529"/><circle cx="87.5" cy="94.5" r="1.5" fill="#fff"/><circle cx="115.5" cy="94.5" r="1.5" fill="#fff"/>`;
    s += `<path d="M88 110Q100 122 112 110" stroke="#212529" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="76" cy="108" r="6" fill="#ff8787" opacity=".35"/><circle cx="124" cy="108" r="6" fill="#ff8787" opacity=".35"/>`;
    if (gl) s += gl.art();
    if (hat) s += hat.art();
    const c = A.CROP[opts.crop] || [0, 0, 200, 240];
    const names = ['top', 'shoes', 'hat', 'glasses', 'bg'].map((k) => worn(k)).filter((it) => it && it.price > 0).map((it) => it.name);
    const label = opts.label != null ? opts.label : 'Your character' + (names.length ? ', wearing ' + names.join(', ') : '');
    const a11y = opts.hidden ? 'aria-hidden="true"' : `role="img" aria-label="${label.replace(/"/g, '')}"`;
    return `<svg class="${opts.cls || 'avsvg'}" viewBox="${c.join(' ')}" ${a11y} xmlns="http://www.w3.org/2000/svg">${s}</svg>`;
  };
})(typeof window !== 'undefined' ? window : globalThis);
