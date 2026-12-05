/* Avatar and coins. A character she can dress with coins earned by finishing rounds.
   Pure logic and SVG strings (no DOM) so it can be tested in node. The art is plain SVG built from shapes, so it works
   offline and is easy to swap. Coins are earned for finishing a round, not for each answer, so rushing does not pay. */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const A = (M.avatar = {});

  /* ---------- the look she chooses for free (nothing here is labelled boy or girl) ---------- */
  A.SKIN = [['#fde0c8', 'Very light'], ['#f5c9a1', 'Light'], ['#e0a97a', 'Medium'], ['#c68642', 'Tan'], ['#8d5524', 'Brown'], ['#5c3a1e', 'Dark brown']];
  A.HAIR = [['#2b2118', 'Black'], ['#6b4423', 'Brown'], ['#b5541c', 'Ginger'], ['#e0b84a', 'Blonde'], ['#8f4bbf', 'Purple'], ['#e35d8f', 'Pink'], ['#3b82f6', 'Blue'], ['#c9ced6', 'Silver']];
  A.STYLES = ['Short crop', 'Side sweep', 'Long and straight', 'Ponytail', 'Bun', 'Curly', 'Braids', 'Bob', 'Spiky', 'Wavy'];
  A.FACES = ['Happy', 'Big grin', 'Chilled', 'Wink'];
  A.BODIES = ['Slim', 'Medium', 'Broad'];
  const BODY_W = [26, 30, 35]; // half the shoulder width

  /* ---------- the shop ---------- */
  A.SLOTS = [
    { id: 'hat', label: 'Hats', icon: '🎩', optional: true },
    { id: 'glasses', label: 'Glasses', icon: '👓', optional: true },
    { id: 'top', label: 'Tops', icon: '👕' },
    { id: 'bottoms', label: 'Trousers and skirts', icon: '👖' },
    { id: 'shoes', label: 'Shoes', icon: '👟' },
    { id: 'bg', label: 'Backgrounds', icon: '🌄' },
    { id: 'pet', label: 'Pets', icon: '🐾', optional: true },
  ];
  /* What part of the picture shows in a thumbnail: [x, y, width, height] of the 200 x 290 drawing */
  A.CROP = { hat: [40, 0, 120, 107], glasses: [52, 28, 96, 86], top: [30, 92, 140, 125], bottoms: [40, 140, 120, 107], shoes: [40, 183, 120, 107], bg: [0, 40, 200, 178], pet: [100, 168, 100, 110], me: [30, 5, 140, 140], head: [50, 14, 100, 100], full: [0, 0, 200, 290] };

  const star = (cx, cy, R, r, n) => {
    const pts = [];
    for (let i = 0; i < n * 2; i++) { const a = (Math.PI * i) / n - Math.PI / 2, d = i % 2 ? r : R; pts.push((cx + d * Math.cos(a)).toFixed(1) + ',' + (cy + d * Math.sin(a)).toFixed(1)); }
    return pts.join(' ');
  };
  const dots = (list, fill, r) => list.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="${p[2] || r}" fill="${fill}"/>`).join('');

  /* Each item: id, slot, name, price (0 = she starts with it) and art(). Art for tops returns {back, front, sleeve}. */
  const wr = (x, y, w, h, f, extra) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"${extra ? ' ' + extra : ''}/>`;
  const wc = (x, y, rad, f, extra) => `<circle cx="${x}" cy="${y}" r="${rad}" fill="${f}"${extra ? ' ' + extra : ''}/>`;
  const wplanks = (y0, y1, dark, light) => wr(0, y0, 200, y1 - y0, light) + [0, 1, 2, 3, 4].map((i) => wr(0, y0 + 4 + i * 11.5, 200, 1.6, dark)).join('') + [30, 90, 150, 70, 130].map((x, i) => wr(x, y0 + i * 11.5 + 4, 1.6, 11.5, dark)).join('');
  const petEye = (x, y, r = 2.4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#212529"/><circle cx="${x + r * 0.35}" cy="${y - r * 0.4}" r="${r * 0.38}" fill="#fff"/>`;
  const petShadow = '<ellipse cx="0" cy="1" rx="22" ry="4" fill="#00000022"/>';
  const flower = (x, y, c) => dots([[x, y - 4], [x + 4, y - 1], [x + 2.5, y + 3.5], [x - 2.5, y + 3.5], [x - 4, y - 1]], c, 3.2) + `<circle cx="${x}" cy="${y}" r="2.4" fill="#ffd43b"/>`;
  const tee = (fill, o) => Object.assign({ fill }, o || {});
  A.ITEMS = [
    // hats (the head is centred at 100,62; the top of the hair is at about y 30)
    { id: 'hat-cap', slot: 'hat', name: 'Baseball cap', price: 30, art: () => '<path d="M75 52Q75 26 100 26Q125 26 125 52Z" fill="#e03131"/><path d="M106 49Q138 44 148 55Q126 60 106 55Z" fill="#c92a2a"/><circle cx="100" cy="26" r="3" fill="#c92a2a"/>' },
    { id: 'hat-beanie', slot: 'hat', name: 'Beanie', price: 30, art: () => '<path d="M76 48Q76 18 100 18Q124 18 124 48Z" fill="#37b24d"/><path d="M74 40H126V52Q100 56 74 52Z" fill="#2f9e44"/><path d="M82 41V54M91 41V55M100 41V56M109 41V55M118 41V54" stroke="#2b8a3e" stroke-width="2"/><circle cx="100" cy="15" r="6" fill="#51cf66"/>' },
    { id: 'hat-bow', slot: 'hat', name: 'Hair bow', price: 30, art: () => '<path d="M84 40L64 30V50Z" fill="#f06595"/><path d="M84 40L104 30V50Z" fill="#f06595"/><circle cx="84" cy="40" r="5" fill="#d6336c"/>' },
    { id: 'hat-sun', slot: 'hat', name: 'Sun hat', price: 40, art: () => '<path d="M78 46Q78 20 100 20Q122 20 122 46Z" fill="#f2cc8f"/><ellipse cx="100" cy="46" rx="50" ry="9" fill="#e9b872"/><path d="M78 38H122V46H78Z" fill="#e03131"/>' },
    { id: 'hat-phones', slot: 'hat', name: 'Headphones', price: 50, art: () => '<path d="M76 64Q74 24 100 24Q126 24 124 64" fill="none" stroke="#212529" stroke-width="5" stroke-linecap="round"/><rect x="69" y="56" width="12" height="22" rx="6" fill="#4263eb"/><rect x="119" y="56" width="12" height="22" rx="6" fill="#4263eb"/>' },
    { id: 'hat-top', slot: 'hat', name: 'Top hat', price: 60, art: () => '<rect x="80" y="2" width="40" height="42" rx="3" fill="#212529"/><rect x="80" y="30" width="40" height="8" fill="#e03131"/><ellipse cx="100" cy="44" rx="33" ry="6" fill="#212529"/>' },
    { id: 'hat-cowboy', slot: 'hat', name: 'Cowboy hat', price: 60, art: () => '<path d="M80 46Q78 20 100 26Q122 20 120 46Z" fill="#b9772f"/><path d="M54 50Q80 62 100 54Q120 62 146 50Q138 42 122 44H78Q62 42 54 50Z" fill="#a0662b"/><rect x="80" y="38" width="40" height="6" fill="#5c3a1e"/>' },
    { id: 'hat-wizard', slot: 'hat', name: 'Wizard hat', price: 90, art: () => `<path d="M78 46L100 2L122 46Z" fill="#5f3dc4"/><ellipse cx="100" cy="46" rx="40" ry="7" fill="#4c2fa8"/>${dots([[97, 26, 2.6], [106, 36, 2.6], [92, 38, 2]], '#ffd43b')}` },
    { id: 'hat-grad', slot: 'hat', name: 'Graduation cap', price: 80, art: () => '<path d="M80 38V50Q100 58 120 50V38Z" fill="#343a40"/><polygon points="100,16 150,32 100,48 50,32" fill="#212529"/><path d="M144 34V58" stroke="#f5b800" stroke-width="3"/><circle cx="144" cy="60" r="4" fill="#f5b800"/>' },
    { id: 'hat-crown', slot: 'hat', name: 'Golden crown', price: 120, art: () => `<path d="M78 46L82 22L92 34L100 16L108 34L118 22L122 46Z" fill="#f5b800" stroke="#e08e00" stroke-width="2" stroke-linejoin="round"/>${dots([[100, 34, 3.4], [86, 41, 2.4], [114, 41, 2.4]], '#e03131')}` },
    // glasses (the eyes are at 90,62 and 110,62)
    { id: 'gl-round', slot: 'glasses', name: 'Round glasses', price: 30, art: () => '<g fill="rgba(255,255,255,.25)" stroke="#212529" stroke-width="2.6"><circle cx="90" cy="62" r="10"/><circle cx="110" cy="62" r="10"/></g><path d="M100 61H100M80 61L75 60M120 61L125 60" stroke="#212529" stroke-width="2.6" fill="none"/>' },
    { id: 'gl-square', slot: 'glasses', name: 'Square frames', price: 40, art: () => '<g fill="rgba(255,255,255,.25)" stroke="#e03131" stroke-width="2.8" stroke-linejoin="round"><rect x="79" y="54" width="21" height="16" rx="3"/><rect x="100" y="54" width="21" height="16" rx="3"/></g><path d="M79 58L75 57M121 58L125 57" stroke="#e03131" stroke-width="2.6"/>' },
    { id: 'gl-sun', slot: 'glasses', name: 'Cool sunglasses', price: 50, art: () => '<path d="M78 55H100V63Q100 71 90 71Q78 71 78 63Z" fill="#212529"/><path d="M100 55H122V63Q122 71 110 71Q100 71 100 63Z" fill="#212529"/><path d="M99 57H101M78 57L74 56M122 57L126 56" stroke="#212529" stroke-width="2.6" fill="none"/><path d="M82 58L88 58M104 58L110 58" stroke="#fff" stroke-width="1.8" opacity=".5"/>' },
    { id: 'gl-star', slot: 'glasses', name: 'Star shades', price: 70, art: () => `<g fill="#f06595" stroke="#c2255c" stroke-width="1.8" stroke-linejoin="round"><polygon points="${star(89, 62, 13, 6, 5)}"/><polygon points="${star(111, 62, 13, 6, 5)}"/></g><path d="M78 60L74 59M122 60L126 59" stroke="#c2255c" stroke-width="2.4"/>` },
    // tops: parameters, drawn on whichever body shape she chose. fill = the body, sleeve = the arms if different
    { id: 'top-blue', slot: 'top', name: 'Blue tee', price: 0, art: () => tee('#4c6ef5') },
    { id: 'top-red', slot: 'top', name: 'Red tee', price: 20, art: () => tee('#e03131') },
    { id: 'top-green', slot: 'top', name: 'Green tee', price: 20, art: () => tee('#2f9e44') },
    { id: 'top-stripe', slot: 'top', name: 'Stripy top', price: 40, art: () => tee('#f8f9fa', { stripe: '#1c3a7a' }) },
    { id: 'top-hoodie', slot: 'top', name: 'Purple hoodie', price: 60, art: () => tee('#7950f2', { hoodie: '#6741d9' }) },
    { id: 'top-denim', slot: 'top', name: 'Denim jacket', price: 70, art: () => tee('#f8f9fa', { jacket: '#4a78b8', sleeve: '#4a78b8' }) },
    { id: 'top-hero', slot: 'top', name: 'Superhero outfit', price: 100, art: () => tee('#1971c2', { cape: '#e03131', badge: true }) },
    { id: 'top-gold', slot: 'top', name: 'Sparkly gold top', price: 120, art: () => tee('#f5b800', { sparkle: true }) },
    // trousers, shorts and skirts: kind is long, shorts or skirt; the legs show as skin for the last two
    { id: 'bt-jeans', slot: 'bottoms', name: 'Jeans', price: 0, art: () => ({ kind: 'long', fill: '#2f4a8a' }) },
    { id: 'bt-joggers', slot: 'bottoms', name: 'Grey joggers', price: 20, art: () => ({ kind: 'long', fill: '#868e96', cuff: '#6c757d' }) },
    { id: 'bt-shorts', slot: 'bottoms', name: 'Khaki shorts', price: 30, art: () => ({ kind: 'shorts', fill: '#c8a96a' }) },
    { id: 'bt-black', slot: 'bottoms', name: 'Black trousers', price: 40, art: () => ({ kind: 'long', fill: '#25272b' }) },
    { id: 'bt-denim', slot: 'bottoms', name: 'Denim skirt', price: 40, art: () => ({ kind: 'skirt', fill: '#4a78b8', stitch: '#ffffff88' }) },
    { id: 'bt-tartan', slot: 'bottoms', name: 'Tartan skirt', price: 50, art: () => ({ kind: 'skirt', fill: '#c92a2a', plaid: '#ffffff55' }) },
    { id: 'bt-sparkle', slot: 'bottoms', name: 'Sparkly skirt', price: 90, art: () => ({ kind: 'skirt', fill: '#7048e8', sparkle: true }) },
    // shoes
    { id: 'sh-train', slot: 'shoes', name: 'Trainers', price: 0, art: () => ({ fill: '#f1f3f8', accent: '#4263eb', sole: '#cfd6e6' }) },
    { id: 'sh-boots', slot: 'shoes', name: 'Red boots', price: 30, art: () => ({ fill: '#e03131', accent: '#fff', sole: '#7a1a1a' }) },
    { id: 'sh-rainbow', slot: 'shoes', name: 'Rainbow trainers', price: 60, art: () => ({ fill: '#fff', accent: '#f76707', sole: '#cfd6e6', stripes: ['#e03131', '#fab005', '#4263eb'] }) },
    { id: 'sh-gold', slot: 'shoes', name: 'Golden shoes', price: 90, art: () => ({ fill: '#f5b800', accent: '#fff3bf', sole: '#b98400' }) },
    // backgrounds (they sit behind the character; the strip from y 262 down is the ground)
    { id: 'bg-sky', slot: 'bg', name: 'Sunny sky', price: 0, art: () => `<rect width="200" height="290" fill="#cfe8ff"/><circle cx="162" cy="44" r="18" fill="#ffd43b"/><ellipse cx="44" cy="50" rx="28" ry="9" fill="#fff"/><ellipse cx="62" cy="43" rx="17" ry="9" fill="#fff"/><rect y="262" width="200" height="28" fill="#8ce99a"/>` },
    { id: 'bg-meadow', slot: 'bg', name: 'Flower meadow', price: 30, art: () => `<rect width="200" height="290" fill="#d3f9d8"/><rect y="256" width="200" height="34" fill="#69db7c"/>${dots([[24, 268, 4], [60, 280, 4], [150, 270, 4], [182, 282, 4], [18, 246, 3], [176, 250, 3]], '#f06595')}${dots([[40, 274, 3], [130, 284, 3], [100, 268, 3]], '#ffd43b')}` },
    { id: 'bg-beach', slot: 'bg', name: 'Beach', price: 50, art: () => '<rect width="200" height="290" fill="#a5d8ff"/><rect y="170" width="200" height="82" fill="#4dabf7"/><rect y="252" width="200" height="38" fill="#ffe8a3"/><circle cx="40" cy="50" r="17" fill="#ffd43b"/><path d="M0 190Q25 182 50 190T100 190T150 190T200 190" fill="none" stroke="#fff" stroke-width="3" opacity=".7"/>' },
    { id: 'bg-night', slot: 'bg', name: 'Night sky', price: 60, art: () => `<rect width="200" height="290" fill="#1c2541"/><circle cx="160" cy="48" r="18" fill="#fff3bf"/><circle cx="167" cy="43" r="16" fill="#1c2541"/>${dots([[30, 30, 1.8], [64, 70, 1.4], [100, 22, 1.8], [24, 120, 1.4], [176, 130, 1.6], [120, 80, 1.2], [40, 190, 1.2], [168, 200, 1.4]], '#fff')}<rect y="262" width="200" height="28" fill="#2f5233"/>` },
    { id: 'bg-space', slot: 'bg', name: 'Outer space', price: 90, art: () => `<rect width="200" height="290" fill="#0b0b2e"/><circle cx="150" cy="58" r="23" fill="#f76707"/><ellipse cx="150" cy="58" rx="36" ry="8" fill="none" stroke="#ffd8a8" stroke-width="3"/>${dots([[26, 28, 1.8], [60, 90, 1.4], [96, 30, 1.6], [24, 150, 1.4], [178, 160, 1.8], [120, 110, 1.2], [70, 20, 1.2], [36, 220, 1.4]], '#fff')}<rect y="264" width="200" height="26" fill="#495057"/>` },
    { id: 'bg-rainbow', slot: 'bg', name: 'Rainbow', price: 100, art: () => `<rect width="200" height="290" fill="#e7f5ff"/>${['#e03131', '#f76707', '#fab005', '#40c057', '#4263eb', '#7950f2'].map((c, i) => `<path d="M${-6 + i * 8} 262A${106 - i * 8} ${106 - i * 8} 0 0 1 ${206 - i * 8} 262" fill="none" stroke="${c}" stroke-width="9"/>`).join('')}<rect y="262" width="200" height="28" fill="#8ce99a"/>` },
    // rooms: whole rooms for a background (the wall runs down to y 232 and the floor is 232 to 290; she stands in the middle, x 57 to 143, so the furniture sits at the sides)
    { id: 'bg-room-bedroom', slot: 'bg', room: true, name: 'Cosy bedroom', price: 80, art: () =>
    wr(0, 0, 200, 290, '#dbe7ff') + wr(0, 228, 200, 62, '#e0b27a') + [236, 247, 258, 269, 280].map((y) => wr(0, y, 200, 1.6, '#c99a60')).join('') + wr(0, 226, 200, 5, '#fff') +
    // window with curtains
    wr(136, 34, 50, 62, '#fff') + wr(140, 38, 42, 54, '#a5d8ff') + wc(160, 52, 9, '#ffe066') + `<ellipse cx="170" cy="76" rx="12" ry="5" fill="#fff"/>` + wr(160, 38, 2, 54, '#fff') + wr(140, 64, 42, 2, '#fff') +
    `<path d="M128 30H146V104Q137 100 128 104Z" fill="#f783ac"/><path d="M176 30H194V104Q185 100 176 104Z" fill="#f783ac"/>` + wr(124, 28, 74, 5, '#c2255c') +
    // framed picture
    wr(14, 44, 40, 30, '#fff') + wr(18, 48, 32, 22, '#d0ebff') + `<path d="M18 70L28 58L36 66L42 60L50 70Z" fill="#69db7c"/>` + wc(42, 55, 4, '#ffd43b') +
    // bed
    wr(0, 168, 8, 78, '#8a5a3b') + wr(8, 196, 54, 14, '#fff') + wr(8, 206, 54, 28, '#4dabf7') + wr(8, 206, 54, 6, '#74c0fc') + `<path d="M16 206V234M30 206V234M44 206V234" stroke="#339af0" stroke-width="2"/>` + wr(8, 188, 24, 10, '#fff3bf', 'rx="4"') + wr(4, 234, 6, 14, '#8a5a3b') + wr(56, 234, 6, 14, '#8a5a3b') +
    // rug
    `<ellipse cx="100" cy="268" rx="66" ry="13" fill="#f783ac"/><ellipse cx="100" cy="268" rx="52" ry="9.5" fill="#fcc2d7"/><ellipse cx="100" cy="268" rx="36" ry="6" fill="#f783ac"/>` +
    // bedside table and lamp
    wr(162, 204, 28, 38, '#c08457') + wr(162, 204, 28, 5, '#d9a066') + wr(172, 216, 8, 3, '#7c4a1e') + wr(174, 186, 4, 18, '#868e96') + `<path d="M164 188L188 188L182 168H170Z" fill="#ffe066"/>` },
    { id: 'bg-room-library', slot: 'bg', room: true, name: 'Library', price: 90, art: () =>
    wr(0, 0, 200, 290, '#f1e0c5') + wr(0, 230, 200, 60, '#8a5a3b') + [238, 247, 256, 266, 277].map((y) => wr(0, y, 200, 1.6, '#6d4428')).join('') + wr(0, 228, 200, 5, '#5c3a1e') +
    // bookshelves, left and right
    [0, 152].map((x0) => wr(x0, 10, 48, 220, '#6d4428') + wr(x0 + 3, 14, 42, 212, '#8a5a3b') + [0, 1, 2, 3, 4].map((i) => {
      const y = 14 + i * 42, cols = ['#e03131', '#4263eb', '#2f9e44', '#f08c00', '#7048e8', '#c2255c', '#1098ad'];
      let books = '', x = x0 + 5;
      for (let k = 0; k < 7; k++) { const w = 4 + ((k * 3 + i) % 3) * 1.5, h = 24 + ((k * 5 + i * 2) % 4) * 3; books += wr(x, y + 38 - h, w, h, cols[(k + i * 2 + (x0 ? 3 : 0)) % cols.length]); x += w + 0.8; }
      return books + wr(x0 + 3, y + 38, 42, 4, '#5c3a1e');
    }).join('')).join('') +
    // pendant lamp
    wr(99, 0, 2, 7, '#5c3a1e') + `<path d="M88 20L112 20L106 7H94Z" fill="#fcc419"/><ellipse cx="100" cy="21" rx="12" ry="2.5" fill="#ffe066"/>` +
    // globe on a stand, bottom left of centre isn't needed: a stool and a stack of books at the right
    wr(166, 232, 24, 6, '#c92a2a') + wr(168, 226, 20, 6, '#4263eb') + wr(164, 220, 24, 6, '#2f9e44') +
    // rug
    `<ellipse cx="100" cy="268" rx="66" ry="13" fill="#c92a2a"/><ellipse cx="100" cy="268" rx="54" ry="10" fill="#f8f9fa" opacity=".25"/><ellipse cx="100" cy="268" rx="46" ry="8" fill="#c92a2a"/>` },
    { id: 'bg-room-studio', slot: 'bg', room: true, name: 'Art studio', price: 90, art: () =>
    wr(0, 0, 200, 290, '#f8f9fa') + wr(0, 232, 200, 58, '#dee2e6') + wr(0, 230, 200, 4, '#ced4da') +
    // paper bunting
    `<path d="M0 12Q100 30 200 12" stroke="#868e96" stroke-width="1.5" fill="none"/>` + [[16, '#ff6b6b'], [40, '#ffd43b'], [64, '#69db7c'], [88, '#4dabf7'], [112, '#da77f2'], [136, '#ff922b'], [160, '#38d9a9'], [184, '#ff6b6b']].map((p, i) => `<polygon points="${p[0] - 8},${14 + Math.sin(i / 7 * Math.PI) * 4 + 4} ${p[0] + 8},${14 + Math.sin(i / 7 * Math.PI) * 4 + 4} ${p[0]},${34 + Math.sin(i / 7 * Math.PI) * 4}" fill="${p[1]}"/>`).join('') +
    // paint splats on the wall
    dots([[24, 120, 9], [150, 108, 7], [170, 150, 11], [34, 170, 6]], '#ffa8a8') + dots([[44, 100, 6], [180, 100, 5], [140, 176, 6]], '#a5d8ff') + dots([[18, 150, 5], [160, 128, 5]], '#ffe066') +
    // easel and canvas (left)
    `<path d="M10 236L26 120L42 236M26 120V236" stroke="#8a5a3b" stroke-width="4" fill="none" stroke-linecap="round"/>` + wr(6, 150, 40, 40, '#fff', 'stroke="#8a5a3b" stroke-width="3"') + `<path d="M10 186Q26 162 42 186Z" fill="#69db7c"/><path d="M10 186Q26 168 42 186" stroke="#ff6b6b" stroke-width="3" fill="none"/>` + wc(36, 160, 5, '#ffd43b') + wr(8, 198, 36, 4, '#8a5a3b') +
    // table with paint pots (right)
    wr(150, 196, 48, 5, '#c08457') + wr(154, 201, 4, 42, '#8a5a3b') + wr(190, 201, 4, 42, '#8a5a3b') + wr(158, 182, 10, 14, '#ff6b6b') + wr(171, 184, 10, 12, '#4dabf7') + wr(184, 180, 10, 16, '#ffd43b') + `<path d="M162 182L158 166M175 184L178 168M189 180L192 164" stroke="#5c3a1e" stroke-width="2" stroke-linecap="round"/>` +
    // floor splatters
    dots([[30, 252, 4], [58, 276, 3], [150, 262, 5], [176, 280, 3], [110, 284, 3]], '#ffa8a8') + dots([[18, 274, 3], [138, 276, 4], [170, 250, 3]], '#74c0fc') },
    { id: 'bg-room-treehouse', slot: 'bg', room: true, name: 'Treehouse', price: 100, art: () =>
    wplanks(0, 232, '#a9743a', '#c8955a') + [1, 2, 3, 4, 5, 6, 7, 8].map((i) => wr(i * 22 - 1, 0, 1.6, 232, '#a9743a')).join('') + wr(0, 232, 200, 58, '#8a5a3b') + [240, 250, 261, 272, 283].map((y) => wr(0, y, 200, 1.6, '#6d4428')).join('') + wr(0, 228, 200, 6, '#6d4428') +
    // round window with leaves and sky
    wc(152, 78, 34, '#6d4428') + wc(152, 78, 29, '#a5d8ff') + `<ellipse cx="146" cy="96" rx="20" ry="7" fill="#fff" opacity=".8"/>` + dots([[132, 60, 11], [140, 52, 9], [168, 100, 12], [176, 90, 9], [128, 86, 8]], '#51cf66') + dots([[138, 66, 7], [172, 94, 7]], '#2f9e44') + `<path d="M164 62Q168 58 172 62Q176 58 180 62" stroke="#212529" stroke-width="1.8" fill="none"/>` + wr(151, 49, 2, 58, '#6d4428') + wr(123, 77, 58, 2, '#6d4428') +
    // pennants
    `<path d="M0 10Q50 24 100 10" stroke="#5c3a1e" stroke-width="1.5" fill="none"/>` + [[14, '#e03131'], [40, '#fcc419'], [66, '#2f9e44'], [92, '#4263eb']].map((p) => `<polygon points="${p[0] - 8},${14} ${p[0] + 8},${14} ${p[0]},${34}" fill="${p[1]}"/>`).join('') +
    // lantern on a hook and a shelf with jars
    wr(23, 52, 2, 22, '#5c3a1e') + wr(14, 74, 20, 22, '#fff3bf', 'rx="4"') + wr(14, 72, 20, 4, '#495057') + wr(14, 94, 20, 4, '#495057') + wc(24, 85, 6, '#ffd43b') +
    wr(10, 150, 40, 5, '#6d4428') + wr(14, 134, 12, 16, '#a5d8ff', 'rx="3"') + wr(30, 138, 12, 12, '#ffa8a8', 'rx="3"') + wc(20, 142, 3, '#fff') +
    // rope and a cushion / log seat
    `<path d="M178 232V190" stroke="#d9b36b" stroke-width="3"/>` + wr(166, 214, 26, 20, '#c0392b', 'rx="6"') + wr(170, 218, 18, 4, '#e8590c', 'rx="2"') + `<ellipse cx="100" cy="268" rx="62" ry="12" fill="#6d9a4d"/><ellipse cx="100" cy="268" rx="50" ry="9" fill="#8bb85a"/>` },
    { id: 'bg-room-spaceship', slot: 'bg', room: true, name: 'Spaceship', price: 110, art: () =>
    wr(0, 0, 200, 290, '#1b2340') + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => wr(i * 26, 0, 1.4, 230, '#2a3560')).join('') + wr(0, 230, 200, 60, '#495b82') + wr(0, 228, 200, 6, '#ffd43b') + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => `<polygon points="${i * 22},228 ${i * 22 + 11},228 ${i * 22 + 5},234 ${i * 22 - 6},234" fill="#212529"/>`).join('') + [244, 256, 270, 284].map((y) => wr(0, y, 200, 1.6, '#3b4a70')).join('') +
    // portholes
    wc(36, 62, 28, '#8896ba') + wc(36, 62, 23, '#0b0b2e') + dots([[26, 52, 1.4], [44, 70, 1.4], [38, 48, 1.4], [28, 74, 1.4], [48, 58, 1.4]], '#fff') + wc(40, 68, 9, '#f76707') + `<ellipse cx="40" cy="68" rx="14" ry="3.4" fill="none" stroke="#ffd8a8" stroke-width="2"/>` +
    wc(166, 100, 24, '#8896ba') + wc(166, 100, 19, '#0b0b2e') + dots([[158, 92, 1.4], [174, 108, 1.4], [170, 88, 1.4], [160, 110, 1.4]], '#fff') + wc(172, 104, 10, '#4dabf7') + `<path d="M163 100Q170 98 172 104Q168 108 163 106Z" fill="#69db7c"/>` +
    // pipes and lights
    wr(0, 150, 200, 6, '#5c6a96') + wr(0, 152, 200, 2, '#8896ba') + dots([[20, 140, 3], [34, 140, 3]], '#ff6b6b') + dots([[160, 140, 3], [174, 140, 3], [188, 140, 3]], '#69db7c') +
    // control panel (right) and a screen (left)
    wr(150, 176, 50, 58, '#2a3560') + wr(154, 180, 42, 18, '#0b0b2e') + `<path d="M156 192L164 186L172 190L182 183L192 188" stroke="#69db7c" stroke-width="2" fill="none"/>` + dots([[160, 210, 3], [172, 210, 3], [184, 210, 3], [160, 222, 3], [172, 222, 3]], '#ffd43b') + dots([[184, 222, 3], [194, 210, 2.4]], '#ff6b6b') +
    wr(0, 190, 40, 44, '#2a3560') + wr(4, 194, 32, 22, '#0b0b2e') + `<polygon points="20,198 30,212 10,212" fill="none" stroke="#4dabf7" stroke-width="2"/>` + dots([[10, 226, 3], [20, 226, 3], [30, 226, 3]], '#4dabf7') },
    { id: 'bg-room-castle', slot: 'bg', room: true, name: 'Castle hall', price: 120, art: () =>
    wr(0, 0, 200, 290, '#adb5bd') + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => wr(0, 20 + i * 20, 200, 1.6, '#868e96')).join('') + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => [0, 1, 2, 3, 4, 5, 6, 7].map((k) => wr(((k * 30) + (i % 2 ? 15 : 0)), 20 + i * 20, 1.6, 20, '#868e96')).join('')).join('') +
    // floor of tiles with a red carpet
    wr(0, 232, 200, 58, '#868e96') + [0, 1, 2, 3, 4, 5, 6].map((i) => [0, 1, 2, 3].map((k) => ((i + k) % 2 ? wr(k * 56 - 20 + (i % 2) * 0, 232 + i * 9, 56, 9, '#adb5bd') : '')).join('')).join('') + wr(0, 228, 200, 6, '#495057') +
    `<polygon points="70,232 130,232 160,290 40,290" fill="#c92a2a"/><polygon points="70,232 74,232 46,290 40,290" fill="#ffd43b"/><polygon points="126,232 130,232 160,290 154,290" fill="#ffd43b"/>` +
    // arched window with a night sky (left)
    `<path d="M10 150V70Q10 44 30 44Q50 44 50 70V150Z" fill="#364fc7" stroke="#495057" stroke-width="5"/>` + wc(30, 70, 9, '#fff3bf') + wc(34, 67, 8, '#364fc7') + dots([[20, 100, 1.4], [40, 90, 1.4], [26, 120, 1.4], [42, 130, 1.4]], '#fff') +
    // banners (right) and torches
    wr(156, 20, 34, 3, '#ffd43b') + `<path d="M160 23H186V96L173 84L160 96Z" fill="#c92a2a"/>` + `<polygon points="${[0, 1, 2, 3, 4].map((i) => { const a = Math.PI * i * 2 / 5 - Math.PI / 2, b = a + Math.PI / 5; return (173 + 8 * Math.cos(a)).toFixed(1) + ',' + (50 + 8 * Math.sin(a)).toFixed(1) + ' ' + (173 + 3.4 * Math.cos(b)).toFixed(1) + ',' + (50 + 3.4 * Math.sin(b)).toFixed(1); }).join(' ')}" fill="#ffd43b"/>` +
    wr(58, 96, 5, 22, '#5c3a1e') + `<path d="M54 92Q60 70 66 92Z" fill="#ff922b"/><path d="M56 92Q60 78 64 92Z" fill="#ffd43b"/>` + wr(137, 96, 5, 22, '#5c3a1e') + `<path d="M133 92Q139 70 145 92Z" fill="#ff922b"/><path d="M135 92Q139 78 143 92Z" fill="#ffd43b"/>` +
    // a shield and sword on the wall (right, lower) and a barrel
    `<path d="M164 130H188V150Q176 162 164 150Z" fill="#4263eb" stroke="#ffd43b" stroke-width="2.4"/><path d="M168 134L184 134" stroke="#ffd43b" stroke-width="2"/>` + wr(168, 190, 24, 42, '#8a5a3b', 'rx="5"') + wr(168, 200, 24, 3, '#495057') + wr(168, 218, 24, 3, '#495057') },
    // pets: one at a time, sitting beside her right foot (drawn from the middle of the ground under it, about 50 wide; the picture scales it up)
    { id: 'pet-hamster', slot: 'pet', name: 'Hamster', price: 40, art: () => petShadow +
    '<ellipse cx="0" cy="-19" rx="20" ry="18" fill="#f4a261"/><ellipse cx="0" cy="-14" rx="12" ry="12" fill="#fff4e0"/>' +
    '<path d="M-14 -34Q-6 -42 0 -41Q-10 -36 -16 -26Z" fill="#e07a2f" opacity=".6"/>' +
    '<circle cx="-14" cy="-37" r="6.5" fill="#f4a261"/><circle cx="14" cy="-37" r="6.5" fill="#f4a261"/><circle cx="-14" cy="-37" r="3.4" fill="#ffc9c9"/><circle cx="14" cy="-37" r="3.4" fill="#ffc9c9"/>' +
    '<ellipse cx="0" cy="-27" rx="15" ry="12" fill="#fff4e0"/><circle cx="-12" cy="-26" r="6.5" fill="#ffdcc4" opacity=".7"/><circle cx="12" cy="-26" r="6.5" fill="#ffdcc4" opacity=".7"/>' + petEye(-6, -31, 2.6) + petEye(6, -31, 2.6) +
    '<ellipse cx="0" cy="-26" rx="2.6" ry="2" fill="#f783ac"/><path d="M0 -24V-22M-3 -22Q0 -19 3 -22" stroke="#6c757d" stroke-width="1.2" fill="none" stroke-linecap="round"/>' +
    '<ellipse cx="-6" cy="-5" rx="3.6" ry="2.6" fill="#ffdcc4"/><ellipse cx="6" cy="-5" rx="3.6" ry="2.6" fill="#ffdcc4"/>' +
    '<ellipse cx="-9" cy="0" rx="5" ry="3" fill="#ffdcc4"/><ellipse cx="9" cy="0" rx="5" ry="3" fill="#ffdcc4"/>' },
    { id: 'pet-duckling', slot: 'pet', name: 'Duckling', price: 40, art: () => petShadow +
    '<path d="M-8 0V-6M8 0V-6" stroke="#fd7e14" stroke-width="3.4" stroke-linecap="round"/><ellipse cx="-9" cy="-1" rx="6" ry="2.6" fill="#fd7e14"/><ellipse cx="9" cy="-1" rx="6" ry="2.6" fill="#fd7e14"/>' +
    '<ellipse cx="0" cy="-17" rx="17" ry="14" fill="#ffd43b"/><path d="M-17 -18Q-23 -14 -15 -10Q-14 -16 -15 -18Z" fill="#fcc419"/><path d="M-12 -20Q-4 -12 6 -18Q0 -26 -12 -20Z" fill="#fab005"/>' +
    '<path d="M14 -24Q26 -26 28 -16Q22 -20 16 -16Z" fill="#fcc419"/>' +
    '<circle cx="0" cy="-37" r="13" fill="#ffd43b"/><circle cx="-8" cy="-33" r="3.4" fill="#ff8787" opacity=".35"/><circle cx="8" cy="-33" r="3.4" fill="#ff8787" opacity=".35"/>' + petEye(-5, -39) + petEye(5, -39) +
    '<path d="M-6 -33Q0 -29 6 -33Q4 -27 0 -27Q-4 -27 -6 -33Z" fill="#fd7e14"/><path d="M-6 -33Q0 -31.5 6 -33" stroke="#e8590c" stroke-width="1" fill="none"/>' +
    '<path d="M-2 -50Q0 -56 3 -51" stroke="#fcc419" stroke-width="2.4" fill="none" stroke-linecap="round"/>' },
    { id: 'pet-bunny', slot: 'pet', name: 'Bunny', price: 60, art: () => petShadow +
    '<circle cx="17" cy="-9" r="6" fill="#fff" stroke="#dee2e6" stroke-width="1.2"/>' +
    '<ellipse cx="0" cy="-14" rx="16" ry="15" fill="#f8f9fa" stroke="#dee2e6" stroke-width="1.2"/>' +
    '<ellipse cx="-8" cy="-1" rx="6.5" ry="4" fill="#fff" stroke="#dee2e6" stroke-width="1.2"/><ellipse cx="8" cy="-1" rx="6.5" ry="4" fill="#fff" stroke="#dee2e6" stroke-width="1.2"/>' +
    '<g transform="rotate(-7 -7 -44)"><ellipse cx="-7" cy="-58" rx="5.5" ry="16" fill="#f8f9fa" stroke="#dee2e6" stroke-width="1.2"/><ellipse cx="-7" cy="-57" rx="2.8" ry="11" fill="#ffc9c9"/></g>' +
    '<g transform="rotate(7 7 -44)"><ellipse cx="7" cy="-58" rx="5.5" ry="16" fill="#f8f9fa" stroke="#dee2e6" stroke-width="1.2"/><ellipse cx="7" cy="-57" rx="2.8" ry="11" fill="#ffc9c9"/></g>' +
    '<circle cx="0" cy="-33" r="13.5" fill="#f8f9fa" stroke="#dee2e6" stroke-width="1.2"/><circle cx="-8" cy="-28" r="3.5" fill="#ffc9c9" opacity=".6"/><circle cx="8" cy="-28" r="3.5" fill="#ffc9c9" opacity=".6"/>' + petEye(-5.5, -35) + petEye(5.5, -35) +
    '<path d="M-2.5 -30.5H2.5L0 -27.5Z" fill="#f783ac"/><path d="M0 -27.5V-25M-3.5 -25Q0 -22 3.5 -25" stroke="#868e96" stroke-width="1.2" fill="none" stroke-linecap="round"/>' },
    { id: 'pet-kitten', slot: 'pet', name: 'Kitten', price: 60, art: () => petShadow +
    '<path d="M16 -4Q36 -2 32 -24Q31 -32 26 -30" stroke="#868e96" stroke-width="6" fill="none" stroke-linecap="round"/>' +
    '<ellipse cx="0" cy="-15" rx="15" ry="16" fill="#adb5bd"/><ellipse cx="0" cy="-9" rx="8.5" ry="10" fill="#f1f3f5"/>' +
    '<path d="M-14 -22H-9M-15 -15H-10M14 -22H9M15 -15H10" stroke="#868e96" stroke-width="2" stroke-linecap="round"/>' +
    '<ellipse cx="-8" cy="-1" rx="6" ry="4" fill="#f1f3f5"/><ellipse cx="8" cy="-1" rx="6" ry="4" fill="#f1f3f5"/>' +
    '<path d="M-15 -46L-13 -58L-3 -49Z" fill="#adb5bd"/><path d="M15 -46L13 -58L3 -49Z" fill="#adb5bd"/><path d="M-13 -48L-12 -54L-7 -49Z" fill="#ffc9c9"/><path d="M13 -48L12 -54L7 -49Z" fill="#ffc9c9"/>' +
    '<circle cx="0" cy="-36" r="15" fill="#adb5bd"/><path d="M-4 -50V-45M0 -51V-46M4 -50V-45" stroke="#868e96" stroke-width="2" stroke-linecap="round"/>' +
    '<ellipse cx="-6" cy="-37" rx="3" ry="3.4" fill="#94d82d"/><ellipse cx="6" cy="-37" rx="3" ry="3.4" fill="#94d82d"/><ellipse cx="-6" cy="-37" rx="1.2" ry="2.6" fill="#212529"/><ellipse cx="6" cy="-37" rx="1.2" ry="2.6" fill="#212529"/>' +
    '<path d="M-2 -32H2L0 -29.5Z" fill="#f783ac"/><path d="M0 -29.5V-27M-4 -27Q0 -24 4 -27" stroke="#495057" stroke-width="1.3" fill="none" stroke-linecap="round"/>' +
    '<path d="M-8 -30L-20 -32M-8 -28L-20 -26M8 -30L20 -32M8 -28L20 -26" stroke="#495057" stroke-width="1" stroke-linecap="round"/>' },
    { id: 'pet-puppy', slot: 'pet', name: 'Puppy', price: 60, art: () => petShadow +
    '<path d="M18 -8Q34 -10 30 -26Q28 -30 25 -26" stroke="#c98a4b" stroke-width="6" fill="none" stroke-linecap="round"/>' +
    '<ellipse cx="0" cy="-15" rx="17" ry="16" fill="#d9a066"/><ellipse cx="0" cy="-10" rx="10" ry="11" fill="#f1d5a8"/>' +
    '<ellipse cx="-9" cy="-1" rx="7" ry="4.5" fill="#f1d5a8"/><ellipse cx="9" cy="-1" rx="7" ry="4.5" fill="#f1d5a8"/>' +
    '<circle cx="0" cy="-36" r="15" fill="#d9a066"/>' +
    '<path d="M-12 -46Q-26 -44 -22 -26Q-14 -26 -10 -34Z" fill="#8a5a3b"/><path d="M12 -46Q26 -44 22 -26Q14 -26 10 -34Z" fill="#8a5a3b"/>' +
    '<ellipse cx="0" cy="-30" rx="9" ry="7" fill="#f1d5a8"/>' + petEye(-6, -38) + petEye(6, -38) +
    '<ellipse cx="0" cy="-33" rx="3.6" ry="2.6" fill="#212529"/><path d="M0 -30.5V-27M-4 -27Q0 -23 4 -27" stroke="#212529" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M-2 -25.5Q0 -20 2 -25.5Z" fill="#ff8787"/>' },
    { id: 'pet-dragon', slot: 'pet', name: 'Baby dragon', price: 90, art: () => petShadow +
    '<path d="M14 -6Q30 -4 29 -20Q27 -24 24 -20Q25 -14 12 -12Z" fill="#37b24d"/><polygon points="27,-24 33,-20 27,-16" fill="#ffd43b"/>' +
    '<path d="M-12 -24Q-34 -42 -30 -20Q-20 -22 -12 -14Z" fill="#74c69d"/><path d="M12 -24Q34 -42 30 -20Q20 -22 12 -14Z" fill="#74c69d"/>' +
    '<ellipse cx="0" cy="-16" rx="16" ry="16" fill="#51cf66"/><ellipse cx="0" cy="-11" rx="9.5" ry="11" fill="#d8f5a2"/><path d="M-5 -14H5M-6 -9H6M-5 -4H5" stroke="#a9e34b" stroke-width="1.3"/>' +
    '<ellipse cx="-8" cy="-1" rx="6" ry="4" fill="#51cf66"/><ellipse cx="8" cy="-1" rx="6" ry="4" fill="#51cf66"/>' +
    '<polygon points="-3,-32 0,-39 3,-32" fill="#ffd43b"/><polygon points="-9,-33 -6,-40 -2,-33" fill="#ffd43b" opacity="0"/>' +
    '<circle cx="0" cy="-38" r="14" fill="#51cf66"/><path d="M-9 -49L-12 -60L-4 -52Z" fill="#fab005"/><path d="M9 -49L12 -60L4 -52Z" fill="#fab005"/>' +
    '<ellipse cx="0" cy="-32" rx="9" ry="6.5" fill="#d8f5a2"/><circle cx="-3" cy="-33" r="1.1" fill="#2b8a3e"/><circle cx="3" cy="-33" r="1.1" fill="#2b8a3e"/>' + petEye(-6.5, -42, 2.6) + petEye(6.5, -42, 2.6) +
    '<path d="M-4 -29Q0 -26 4 -29" stroke="#2b8a3e" stroke-width="1.3" fill="none" stroke-linecap="round"/>' },
    // seasonal: for sale all year in the shop's Seasonal tab, and marked "in season now" in their own months (see A.SEASONS)
    { id: 'hat-flowers', slot: 'hat', season: 'spring', name: 'Flower crown', price: 40, art: () => `<path d="M74 44Q100 28 126 44" stroke="#40c057" stroke-width="5" fill="none" stroke-linecap="round"/>${[[79, 41, '#f783ac'], [90, 37, '#fff3bf'], [100, 36, '#f783ac'], [110, 37, '#fff3bf'], [121, 41, '#f783ac']].map((f) => flower(f[0], f[1], f[2])).join('')}` },
    { id: 'bg-blossom', slot: 'bg', season: 'spring', name: 'Blossom garden', price: 50, art: () => `<rect width="200" height="290" fill="#e7f5ff"/><rect y="256" width="200" height="34" fill="#8ce99a"/><rect x="26" y="150" width="9" height="108" fill="#8a5a3b"/><rect x="166" y="170" width="8" height="90" fill="#8a5a3b"/>${dots([[30, 138, 26], [14, 156, 18], [46, 156, 18], [30, 124, 16], [170, 154, 22], [156, 170, 15], [186, 170, 15], [170, 142, 13]], '#ffc9de')}${dots([[22, 132, 6], [44, 146, 5], [166, 148, 5], [178, 162, 5]], '#fff')}${dots([[70, 80, 2.5], [120, 110, 2.5], [90, 190, 2.5], [140, 60, 2.5], [60, 230, 2.5], [128, 214, 2.5]], '#ffc9de')}` },
    { id: 'hat-bunny', slot: 'hat', season: 'easter', name: 'Bunny ears', price: 40, art: () => '<g transform="rotate(-9 84 42)"><ellipse cx="84" cy="21" rx="9" ry="21" fill="#f8f9fa" stroke="#ced4da" stroke-width="1.5"/><ellipse cx="84" cy="23" rx="4.5" ry="15" fill="#ffc9c9"/></g><g transform="rotate(9 116 42)"><ellipse cx="116" cy="21" rx="9" ry="21" fill="#f8f9fa" stroke="#ced4da" stroke-width="1.5"/><ellipse cx="116" cy="23" rx="4.5" ry="15" fill="#ffc9c9"/></g><path d="M75 44Q100 34 125 44" stroke="#f783ac" stroke-width="4" fill="none" stroke-linecap="round"/>' },
    { id: 'top-egg', slot: 'top', season: 'easter', name: 'Easter egg top', price: 60, art: () => tee('#ffec99', { motif: '<path d="M100 114Q88 114 88 138Q88 156 100 156Q112 156 112 138Q112 114 100 114Z" fill="#a5d8ff"/><path d="M88.4 134H111.6M88.4 144H111.6" stroke="#f783ac" stroke-width="3.2"/>' + dots([[94, 126, 2], [106, 126, 2], [100, 150, 2]], '#ffd43b') }) },
    { id: 'gl-heart', slot: 'glasses', season: 'summer', name: 'Heart sunglasses', price: 50, art: () => '<g fill="#e64980" stroke="#a61e4d" stroke-width="1.8" stroke-linejoin="round"><path d="M89 73L78 62Q74 56 79 53Q85 51 89 57Q93 51 99 53Q104 56 100 62Z"/><path d="M111 73L100 62Q96 56 101 53Q107 51 111 57Q115 51 121 53Q126 56 122 62Z"/></g><path d="M78 56L74 55M122 56L126 55" stroke="#a61e4d" stroke-width="2.4"/><path d="M82 57Q84 55 86 56M104 57Q106 55 108 56" stroke="#fff" stroke-width="1.8" fill="none" opacity=".6"/>' },
    { id: 'bg-sunset', slot: 'bg', season: 'summer', name: 'Seaside sunset', price: 60, art: () => `<rect width="200" height="290" fill="#ffd8a8"/><rect y="70" width="200" height="60" fill="#ffc078" opacity=".7"/><rect y="150" width="200" height="40" fill="#ffa94d" opacity=".5"/><circle cx="162" cy="190" r="28" fill="#ff6b6b"/><rect y="190" width="200" height="62" fill="#5c7cfa"/><rect x="128" y="198" width="68" height="3" rx="1.5" fill="#ffc9c9"/><rect x="140" y="208" width="44" height="3" rx="1.5" fill="#ffc9c9"/><rect x="150" y="218" width="24" height="3" rx="1.5" fill="#ffc9c9"/><rect y="252" width="200" height="38" fill="#f1d9a4"/>` },
    { id: 'hat-leaf', slot: 'hat', season: 'autumn', name: 'Autumn beret', price: 40, art: () => '<path d="M74 46Q70 22 100 22Q130 22 126 46Q100 38 74 46Z" fill="#c2410c"/><path d="M76 45Q100 37 124 45" stroke="#9a3412" stroke-width="2" fill="none"/><rect x="98" y="15" width="4" height="9" rx="2" fill="#7c2d12"/><path d="M112 34Q122 24 132 32Q128 44 112 34Z" fill="#fab005"/><path d="M114 34Q124 32 130 33" stroke="#e67700" stroke-width="1.4" fill="none"/>' },
    { id: 'bg-leaves', slot: 'bg', season: 'autumn', name: 'Falling leaves', price: 50, art: () => `<rect width="200" height="290" fill="#fff4e6"/><rect y="252" width="200" height="38" fill="#e8b878"/><rect x="150" y="120" width="12" height="140" fill="#7c4a1e"/>${dots([[156, 100, 34], [128, 120, 22], [184, 122, 22], [156, 72, 20]], '#f76707')}${dots([[140, 90, 12], [176, 104, 12], [150, 128, 11]], '#fab005')}${[[30, 60, '#e03131'], [66, 120, '#f76707'], [24, 170, '#fab005'], [90, 210, '#e03131'], [44, 236, '#f76707'], [118, 160, '#fab005'], [76, 40, '#fab005']].map((l) => `<ellipse cx="${l[0]}" cy="${l[1]}" rx="7" ry="4" fill="${l[2]}" transform="rotate(35 ${l[0]} ${l[1]})"/>`).join('')}` },
    { id: 'hat-witch', slot: 'hat', season: 'halloween', name: 'Witch hat', price: 60, art: () => '<ellipse cx="100" cy="45" rx="44" ry="8" fill="#212529"/><path d="M80 45L97 12Q101 4 108 6Q116 8 114 14Q108 12 107 18L120 45Z" fill="#343a40"/><path d="M82 39H119L120 45H80Z" fill="#f76707"/><rect x="95" y="37" width="10" height="9" rx="1.5" fill="none" stroke="#fcc419" stroke-width="2"/>' },
    { id: 'bg-haunted', slot: 'bg', season: 'halloween', name: 'Haunted night', price: 70, art: () => `<rect width="200" height="290" fill="#2b1b4a"/><circle cx="148" cy="60" r="26" fill="#ffa94d"/><rect y="252" width="200" height="38" fill="#1a1030"/><path d="M10 252V196L24 178L38 196V252Z" fill="#120a24"/><path d="M26 252V212H64V252Z" fill="#120a24"/><path d="M60 212L76 196V252H60Z" fill="#120a24"/><rect x="34" y="222" width="7" height="9" fill="#ffd43b"/><rect x="48" y="222" width="7" height="9" fill="#ffd43b"/><path d="M60 80Q66 70 72 80Q76 74 80 80Q76 84 70 82Q64 84 60 80Z" fill="#0b0618"/><path d="M110 120Q116 110 122 120Q126 114 130 120Q126 124 120 122Q114 124 110 120Z" fill="#0b0618"/>${dots([[30, 40, 1.4], [80, 30, 1.4], [110, 70, 1.4], [20, 110, 1.4], [176, 140, 1.4]], '#fff3bf')}` },
    { id: 'hat-bobble', slot: 'hat', season: 'winter', name: 'Snowflake bobble hat', price: 40, art: () => `<path d="M76 48Q76 18 100 18Q124 18 124 48Z" fill="#4dabf7"/><rect x="74" y="40" width="52" height="12" rx="5" fill="#e7f5ff"/><polygon points="${star(100, 29, 7, 3, 6)}" fill="#fff"/><circle cx="100" cy="13" r="7" fill="#fff" stroke="#e7f5ff" stroke-width="1"/>` },
    { id: 'bg-snow', slot: 'bg', season: 'winter', name: 'Snowy hills', price: 60, art: () => `<rect width="200" height="290" fill="#bac8ff"/><ellipse cx="40" cy="228" rx="86" ry="46" fill="#f1f3f5"/><ellipse cx="170" cy="236" rx="78" ry="40" fill="#e9ecef"/><rect y="252" width="200" height="38" fill="#fff"/><polygon points="170,150 154,196 186,196" fill="#2b8a3e"/><polygon points="170,172 150,224 190,224" fill="#2f9e44"/><rect x="167" y="224" width="6" height="10" fill="#7c4a1e"/>${dots([[24, 40, 2.2], [60, 90, 2.2], [100, 30, 2.2], [130, 120, 2.2], [20, 150, 2.2], [88, 170, 2.2], [150, 60, 2.2], [112, 220, 2.2], [44, 196, 2.2]], '#fff')}` },
    { id: 'hat-santa', slot: 'hat', season: 'christmas', name: 'Santa hat', price: 40, art: () => '<path d="M78 42Q76 16 104 14Q126 14 134 36Q118 26 122 42Z" fill="#e03131"/><rect x="74" y="39" width="52" height="13" rx="6.5" fill="#fff"/><circle cx="134" cy="35" r="7" fill="#fff"/>' },
    { id: 'top-jumper', slot: 'top', season: 'christmas', name: 'Christmas jumper', price: 70, art: () => tee('#c92a2a', { motif: `<polygon points="100,120 92,138 108,138" fill="#2f9e44"/><polygon points="100,128 88,150 112,150" fill="#2f9e44"/><polygon points="100,136 85,164 115,164" fill="#2b8a3e"/><rect x="97" y="164" width="6" height="8" fill="#7c4a1e"/><polygon points="${star(100, 119, 5, 2.2, 5)}" fill="#ffd43b"/>${dots([[96, 142, 2], [106, 152, 2], [92, 158, 2], [110, 160, 2]], '#ffd43b')}` }) },
  ];
  const BY_ID = {};
  A.ITEMS.forEach((it) => { BY_ID[it.id] = it; });
  A.item = (id) => (Object.prototype.hasOwnProperty.call(BY_ID, id) ? BY_ID[id] : null);
  /* The slot tabs sell the everyday things; seasonal things are sold in the Seasonal tab. Seasonal things she owns are listed in their slot too, so she can swap them like anything else. */
  A.itemsFor = (slot, av) => A.ITEMS.filter((it) => it.slot === slot && (!it.season || (av && A.owns(av, it.id))));
  A.seasonal = () => A.ITEMS.filter((it) => it.season);
  A.tabFor = (it) => (it.season ? 'season' : it.slot); // which shop tab sells it
  /* Seasons and the months they are "in season now" (for sale all year, only highlighted in these) */
  A.SEASONS = [
    { id: 'spring', label: 'Spring', icon: '🌸', months: [3, 4, 5] },
    { id: 'easter', label: 'Easter', icon: '🐣', months: [3, 4] },
    { id: 'summer', label: 'Summer', icon: '☀️', months: [6, 7, 8] },
    { id: 'autumn', label: 'Autumn', icon: '🍂', months: [9, 10, 11] },
    { id: 'halloween', label: 'Halloween', icon: '🎃', months: [10] },
    { id: 'winter', label: 'Winter', icon: '❄️', months: [12, 1, 2] },
    { id: 'christmas', label: 'Christmas', icon: '🎄', months: [12] },
  ];
  A.inSeason = (id, date) => { const s = A.SEASONS.filter((x) => x.id === id)[0]; return !!s && s.months.indexOf((date || new Date()).getMonth() + 1) !== -1; };
  A.slot = (id) => A.SLOTS.filter((s) => s.id === id)[0];

  /* ---------- state: what she owns and wears ---------- */
  A.blank = () => ({ look: { skin: 1, hair: 1, style: 0, face: 0, body: 1 }, owned: [], worn: { hat: null, glasses: null, top: 'top-blue', bottoms: 'bt-jeans', shoes: 'sh-train', bg: 'bg-sky', pet: null }, goal: null });
  const int = (v, lo, hi, d) => { v = Number(v); if (!Number.isFinite(v)) return d; return Math.min(hi, Math.max(lo, Math.round(v))); };
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  A.owns = (av, id) => { const it = A.item(id); return !!it && (it.price === 0 || av.owned.indexOf(id) !== -1); };

  /* Anything -> a valid avatar. Only known items, only ones she owns can be worn. Safe on untrusted data. */
  A.sanitize = function (raw) {
    const av = A.blank();
    if (!isObj(raw)) return av;
    if (isObj(raw.look)) {
      const l = raw.look;
      av.look.skin = int(l.skin, 0, A.SKIN.length - 1, 1); av.look.hair = int(l.hair, 0, A.HAIR.length - 1, 1);
      av.look.style = int(l.style, 0, A.STYLES.length - 1, 0); av.look.face = int(l.face, 0, A.FACES.length - 1, 0); av.look.body = int(l.body, 0, A.BODIES.length - 1, 1);
    }
    if (Array.isArray(raw.owned)) raw.owned.slice(0, 200).forEach((id) => { const it = A.item(id); if (it && it.price > 0 && av.owned.indexOf(id) === -1) av.owned.push(id); });
    if (isObj(raw.worn)) A.SLOTS.forEach((s) => {
      const id = raw.worn[s.id], it = A.item(id);
      if (it && it.slot === s.id && A.owns(av, id)) av.worn[s.id] = id;
    });
    // what she is saving up for: one item she does not own yet (anything else is dropped)
    if (typeof raw.goal === 'string') { const g = A.item(raw.goal); if (g && g.price > 0 && av.owned.indexOf(g.id) === -1) av.goal = g.id; }
    return av;
  };

  /* ---------- saving goals ---------- */
  /* One thing at a time to save up for. It is only a reminder and a progress bar: coins are never set aside, so she can still
     spend them on something else, and the bar just goes back down. Buying the goal clears it. */
  A.setGoal = function (p, id) {
    const it = A.item(id);
    if (!it || it.price <= 0) return { ok: false, reason: 'unknown' };
    if (A.owns(p.avatar, id)) return { ok: false, reason: 'owned' };
    p.avatar.goal = id;
    return { ok: true };
  };
  A.clearGoal = (p) => { p.avatar.goal = null; };
  /* Where she is on it: null with no goal, else { item, price, have (coins towards it), need (still to find), pct, ready } */
  A.goalInfo = function (p) {
    const it = p.avatar.goal ? A.item(p.avatar.goal) : null;
    if (!it || A.owns(p.avatar, it.id)) return null;
    const have = Math.min(p.coins, it.price);
    return { item: it, price: it.price, have, need: it.price - have, pct: Math.floor((have / it.price) * 100), ready: p.coins >= it.price };
  };

  /* ---------- coins ---------- */
  /* 5 for finishing + 5 per star, then small bonuses. A round with no stars (under half right) earns no coins at all.
     Returns { total, parts: [{label, coins}] } */
  A.coinsFor = function (o) {
    if (!(o.stars >= 1)) return { total: 0, parts: [] };
    const stars = Math.min(3, Math.round(o.stars)), parts = [{ label: 'finishing the round', coins: 5 }, { label: stars + (stars === 1 ? ' star' : ' stars'), coins: 5 * stars }];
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
    if (p.avatar.goal === id) p.avatar.goal = null; // she got there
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
  /* Hairstyles: { back (behind the head), front (over it), tall (sticks up, so a hat swaps it for the short crop) } */
  const hairStyles = (c) => [
    { front: `<path d="M76 62Q72 30 100 30Q128 30 124 62Q122 48 112 44Q100 40 88 44Q78 48 76 62Z" fill="${c}"/>` },
    { front: `<path d="M76 64Q68 26 104 27Q134 30 124 64Q124 54 118 50Q100 54 80 48Q77 54 76 64Z" fill="${c}"/>` },
    { back: `<path d="M73 58Q72 28 100 28Q128 28 127 58L131 128Q100 136 69 128Z" fill="${c}"/>`, front: `<path d="M75 64Q74 34 100 33Q126 34 125 64Q118 46 100 44Q82 46 75 64Z" fill="${c}"/>` },
    { back: `<path d="M118 38Q160 34 156 84Q154 112 140 106Q148 74 122 58Z" fill="${c}"/><circle cx="123" cy="44" r="4.5" fill="#f06595"/>`, front: `<path d="M76 62Q72 30 100 30Q128 30 124 62Q116 44 100 42Q84 44 76 62Z" fill="${c}"/>` },
    { back: `<circle cx="100" cy="22" r="13" fill="${c}"/>`, front: `<path d="M76 62Q72 30 100 30Q128 30 124 62Q116 44 100 42Q84 44 76 62Z" fill="${c}"/>`, tall: true },
    { back: `<ellipse cx="100" cy="52" rx="35" ry="32" fill="${c}"/>${dots([[70, 58, 13], [130, 58, 13], [78, 36, 14], [122, 36, 14], [100, 26, 14]], c)}`, front: dots([[84, 42, 7], [100, 38, 8], [116, 42, 7]], c) },
    { back: dots([[72, 78, 6], [70, 90, 6], [72, 102, 6], [70, 114, 6], [72, 126, 6], [128, 78, 6], [130, 90, 6], [128, 102, 6], [130, 114, 6], [128, 126, 6]], c), front: `<path d="M75 64Q74 34 100 33Q126 34 125 64Q118 46 100 44Q82 46 75 64Z" fill="${c}"/>` },
    { back: `<path d="M72 60Q70 28 100 28Q130 28 128 60L130 98Q100 106 70 98Z" fill="${c}"/>`, front: `<path d="M75 60Q74 34 100 33Q126 34 125 60L125 56Q100 46 75 56Z" fill="${c}"/>` },
    { front: `<path d="M80 40L82 14L92 32L100 10L108 32L118 14L120 40Z" fill="${c}"/><path d="M76 62Q72 30 100 30Q128 30 124 62Q122 48 112 44Q100 40 88 44Q78 48 76 62Z" fill="${c}"/>`, tall: true },
    { back: `<path d="M72 58Q68 28 100 28Q132 28 128 58Q136 82 126 98Q132 108 120 116L82 116Q68 108 74 98Q64 82 72 58Z" fill="${c}"/>`, front: `<path d="M76 64Q68 26 104 27Q134 30 124 64Q124 54 118 50Q100 54 80 48Q77 54 76 64Z" fill="${c}"/>` },
  ];

  const faceSvg = (n, c) => {
    const eye = (x) => `<ellipse cx="${x}" cy="62" rx="2.8" ry="3.6" fill="#212529"/><circle cx="${x + 1}" cy="60.6" r="1" fill="#fff"/>`;
    const brows = `<path d="M84 54Q90 51 96 54M104 54Q110 51 116 54" stroke="${c}" stroke-width="2.3" fill="none" stroke-linecap="round" opacity=".85"/>`;
    const nose = '<path d="M100 64Q97 71 101 71" stroke="#00000030" stroke-width="1.8" fill="none" stroke-linecap="round"/>';
    const cheeks = '<circle cx="84" cy="72" r="5" fill="#ff8787" opacity=".25"/><circle cx="116" cy="72" r="5" fill="#ff8787" opacity=".25"/>';
    const eyes = [eye(90) + eye(110) + brows,
      eye(90) + eye(110) + brows,
      '<path d="M85 62Q90 59 95 62M105 62Q110 59 115 62" stroke="#212529" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M85 64Q90 68 95 64M105 64Q110 68 115 64" stroke="#212529" stroke-width="0" fill="none"/>' + `<path d="M84 55Q90 53 96 55M104 54Q110 52 116 55" stroke="${c}" stroke-width="2.3" fill="none" stroke-linecap="round" opacity=".85"/>`,
      eye(90) + '<path d="M105 62Q110 57 115 62" stroke="#212529" stroke-width="2.4" fill="none" stroke-linecap="round"/>' + brows][n];
    const mouth = ['<path d="M93 77Q100 83 107 77" stroke="#212529" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
      '<path d="M91 75Q100 89 109 75Z" fill="#fff" stroke="#212529" stroke-width="2.2" stroke-linejoin="round"/>',
      '<path d="M94 78Q101 81 108 76" stroke="#212529" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
      '<path d="M93 77Q100 83 107 77" stroke="#212529" stroke-width="2.4" fill="none" stroke-linecap="round"/>'][n];
    return eyes + nose + mouth + cheeks;
  };

  /* A top, drawn on the body shape she chose. Returns { back (behind everything), arms, body (over the torso) } */
  const drawTop = (t, sx, ex, skin) => {
    const sleeve = t.sleeve || t.fill;
    let back = '', arms = '', body = '';
    if (t.cape) back += `<path d="M${sx + 6} 104Q${sx - 22} 190 ${sx - 8} 254H${ex + 8}Q${ex + 22} 190 ${ex - 6} 104Z" fill="${t.cape}"/>`;
    if (t.hoodie) back += `<path d="M${sx + 6} 102Q100 76 ${ex - 6} 102Q100 120 ${sx + 6} 102Z" fill="${t.hoodie}"/>`;
    arms += `<rect x="${sx - 11}" y="103" width="13" height="74" rx="6.5" fill="${sleeve}"/><rect x="${ex - 2}" y="103" width="13" height="74" rx="6.5" fill="${sleeve}"/>`;
    const torso = `M${sx} 112Q${sx} 100 ${sx + 12} 100H${ex - 12}Q${ex} 100 ${ex} 112L${ex - 3} 182H${sx + 3}Z`;
    body += `<path d="${torso}" fill="${t.fill}"/>`;
    if (t.stripe) {
      body += [112, 126, 140, 154, 168].map((y) => `<rect x="${sx + 3}" y="${y}" width="${ex - sx - 6}" height="6" fill="${t.stripe}"/>`).join('');
      arms += [112, 126, 140, 154, 168].map((y) => `<rect x="${sx - 11}" y="${y}" width="13" height="6" fill="${t.stripe}"/><rect x="${ex - 2}" y="${y}" width="13" height="6" fill="${t.stripe}"/>`).join('');
    }
    if (t.jacket) body += `<path d="M${sx} 112Q${sx} 100 ${sx + 12} 100H90L94 182H${sx + 3}Z" fill="${t.jacket}"/><path d="M${ex} 112Q${ex} 100 ${ex - 12} 100H110L106 182H${ex - 3}Z" fill="${t.jacket}"/><path d="M90 100L96 116L100 104L104 116L110 100" fill="${t.jacket}" stroke="#00000022" stroke-width="1"/><path d="M${sx + 8} 140H${sx + 20}M${ex - 8} 140H${ex - 20}" stroke="#ffffff66" stroke-width="2" stroke-dasharray="3 3"/>`;
    body += `<path d="M100 100H${ex - 12}Q${ex} 100 ${ex} 112L${ex - 3} 182H100Z" fill="#00000012"/>`; // a little shading on one side
    if (!t.jacket) body += `<path d="M91 100Q100 114 109 100Z" fill="${skin}"/>`;
    if (t.hoodie) body += `<rect x="84" y="152" width="32" height="18" rx="6" fill="${t.hoodie}"/><path d="M93 106V128M107 106V128" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`;
    if (t.badge) body += `<polygon points="${star(100, 134, 13, 6, 5)}" fill="#ffd43b" stroke="#e08e00" stroke-width="1.5" stroke-linejoin="round"/>`;
    if (t.motif) body += t.motif; // a picture on the chest, drawn around the middle (x 100, y 112 to 165)
    if (t.sparkle) body += `<g fill="#fff">${[[86, 122, 5], [114, 118, 4], [102, 146, 6], [84, 160, 4], [118, 168, 4]].map((q) => `<polygon points="${star(q[0], q[1], q[2], q[2] / 2.4, 4)}"/>`).join('')}</g>`;
    return { back, arms, body };
  };

  /* The character as an SVG string. opts: crop (a slot id, 'me', 'head' or 'full'), label, cls, hidden. */
  A.render = function (av, opts) {
    opts = opts || {};
    const lk = av.look, skin = A.SKIN[lk.skin][0], hair = A.HAIR[lk.hair][0], bw = BODY_W[lk.body], sx = 100 - bw, ex = 100 + bw, d = Math.round((bw - 30) / 3);
    const worn = (slot) => (av.worn[slot] && A.item(av.worn[slot])) || null;
    const top = (worn('top') || A.item('top-blue')).art(), shoes = (worn('shoes') || A.item('sh-train')).art(), bg = worn('bg') || A.item('bg-sky');
    const hat = worn('hat'), gl = worn('glasses');
    const styles = hairStyles(hair);
    let hs = styles[lk.style];
    if (hat && hs.tall) hs = styles[0]; // a hat sits on flat hair
    const t = drawTop(top, sx, ex, skin);
    let s = bg.art() + t.back + (hs.back || '');
    // legs and what she wears on them, then shoes
    const bot = (worn('bottoms') || A.item('bt-jeans')).art(), lx = 79 - d, rx = 101 + d;
    const longLegs = bot.kind === 'long';
    s += `<rect x="${lx}" y="176" width="20" height="86" rx="7" fill="${longLegs ? bot.fill : skin}"/><rect x="${rx}" y="176" width="20" height="86" rx="7" fill="${longLegs ? bot.fill : skin}"/>`;
    if (longLegs) s += `<path d="M${89 - d} 190V260M${111 + d} 190V260" stroke="#00000022" stroke-width="2"/>` + (bot.cuff ? `<rect x="${lx - 1}" y="248" width="22" height="9" rx="4" fill="${bot.cuff}"/><rect x="${rx - 1}" y="248" width="22" height="9" rx="4" fill="${bot.cuff}"/>` : '');
    else s += `<path d="M${lx + 10} 232V260M${rx + 10} 232V260" stroke="#00000014" stroke-width="2"/>`;
    if (bot.kind === 'shorts') s += `<rect x="${lx - 1}" y="176" width="22" height="48" rx="6" fill="${bot.fill}"/><rect x="${rx - 1}" y="176" width="22" height="48" rx="6" fill="${bot.fill}"/><path d="M100 178V200" stroke="#00000022" stroke-width="2"/>`;
    if (bot.kind === 'skirt') {
      const pleats = [-3, -2, -1, 0, 1, 2, 3].map((k) => `M${100 + k * 5} 180L${100 + k * 11.5} 226`).join('');
      s += `<path d="M${sx + 3} 176L${sx - 5} 228Q100 236 ${ex + 5} 228L${ex - 3} 176Z" fill="${bot.fill}"/>`;
      if (bot.stitch) s += `<path d="M${sx - 3} 222Q100 229 ${ex + 3} 222" stroke="${bot.stitch}" stroke-width="2" fill="none" stroke-dasharray="4 3"/>`;
      s += `<path d="${pleats}" stroke="${bot.plaid ? bot.plaid : '#00000020'}" stroke-width="2" fill="none"/>`;
      if (bot.plaid) s += `<path d="M${sx} 192H${ex}M${sx - 2} 208H${ex + 2}" stroke="${bot.plaid}" stroke-width="2"/>`;
      if (bot.sparkle) s += `<g fill="#fff">${[[84, 194, 4], [112, 202, 5], [96, 216, 3.5], [124, 190, 3.5], [76, 214, 3]].map((q) => `<polygon points="${star(q[0], q[1], q[2], q[2] / 2.4, 4)}"/>`).join('')}</g>`;
    }
    const shoe = `<path d="M${78 - d} 254H${99 - d}V268Q${99 - d} 275 ${92 - d} 275H${72 - d}Q${65 - d} 275 ${65 - d} 269Q${65 - d} 262 ${78 - d} 254Z" fill="${shoes.fill}"/><path d="M${65 - d} 268H${99 - d}V272Q${99 - d} 276 ${93 - d} 276H${71 - d}Q${65 - d} 276 ${65 - d} 272Z" fill="${shoes.sole}"/><path d="M${80 - d} 260L${92 - d} 260" stroke="${shoes.accent}" stroke-width="3" stroke-linecap="round"/>${(shoes.stripes || []).map((c, i) => `<path d="M${68 - d} ${263 + i * 3}H${84 - d}" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`).join('')}`;
    s += shoe + `<g transform="translate(200 0) scale(-1 1)">${shoe}</g>`;
    s += t.arms + `<circle cx="${sx - 4.5}" cy="182" r="6.5" fill="${skin}"/><circle cx="${ex + 4.5}" cy="182" r="6.5" fill="${skin}"/>`;
    s += t.body;
    s += `<rect x="92" y="84" width="16" height="20" rx="5" fill="${skin}"/><path d="M92 88H108V94Q100 99 92 94Z" fill="#0000001f"/>`; // neck and its shadow
    s += `<ellipse cx="77" cy="65" rx="4" ry="6" fill="${skin}"/><ellipse cx="123" cy="65" rx="4" ry="6" fill="${skin}"/>`;           // ears
    s += `<ellipse cx="100" cy="62" rx="23" ry="28" fill="${skin}"/>`;
    s += (hs.front || '') + faceSvg(lk.face, hair);
    if (gl) s += gl.art();
    if (hat) s += hat.art();
    const pet = worn('pet');
    if (pet) s += `<g transform="translate(156 266) scale(1.25)">${pet.art()}</g>`; // in front, beside her right foot
    const c = A.CROP[opts.crop] || A.CROP.full;
    const names = ['top', 'bottoms', 'shoes', 'hat', 'glasses', 'bg'].map((k) => worn(k)).filter((it) => it && it.price > 0).map((it) => it.name);
    const label = opts.label != null ? opts.label : 'Your character' + (names.length ? ', wearing ' + names.join(', ') : '') + (pet ? (names.length ? ' and ' : ', ') + 'with a ' + pet.name.toLowerCase() : '');
    const a11y = opts.hidden ? 'aria-hidden="true"' : `role="img" aria-label="${label.replace(/"/g, '')}"`;
    return `<svg class="${opts.cls || 'avsvg'}" viewBox="${c.join(' ')}" ${a11y} xmlns="http://www.w3.org/2000/svg">${s}</svg>`;
  };
})(typeof window !== 'undefined' ? window : globalThis);
