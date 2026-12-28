/* cat.js: makes, stores and draws a cat. Plain JavaScript, no dependencies.

   Load it with a script tag, or paste it inline. It gives a global DeskCat.

   const code = DeskCat.random()             a new cat, as text such as "CAT-7K2M-P0QX-93DA-WT"
   const cat  = DeskCat.decode(code)         its looks, or null if the code is mistyped
   DeskCat.parse(pastedText)                 finds a code in any text: {code, name} or null
   DeskCat.label(code, "Miso")               text to copy: "Miso CAT-7K2M-..." (parse reads it back)
   DeskCat.describe(cat)                     "Fluffy ginger tabby with white toes and green eyes"
   DeskCat.draw(ctx, cat, options)           draws one frame

   options, all optional:
     x, y      where the paws touch the ground (the middle of the cat), default 0, 0
     scale     1 makes a cat about 95 wide and 85 tall; default 1
     dir       1 faces right, -1 faces left
     pose      one of DeskCat.poses: stand walk sit loaf sleep stretch wash climb jump fall
     t         seconds, any steady clock: moves the tail, breath and steps
     step      walking only: the place in the stride, 0 to 1 repeating. One stride is DeskCat.stride
               units long, so step = distance / (DeskCat.stride * scale) keeps the paws from sliding
     look      {x, y} from -1 to 1: where the eyes point (x is toward the front of the cat)
     blink     0 open to 1 shut
     rim       color of the thin edge that keeps it readable on dark and light, or null for none
     shadow    true draws a soft shadow on the ground

   climb: the cat goes up a wall. (x, y) is where its middle touches the wall, which is on its
   dir side (dir 1: the wall is to the right). It takes about 95 upward and 65 across.

   The code format is fixed: 14 genes in 60 bits plus a check, in letters without I, L, O or U.
*/
(function (root) {
'use strict';
const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
// gene name, bits. Never reorder or resize: codes people saved depend on it.
const GENES = [['coat', 4], ['pattern', 4], ['second', 4], ['white', 3], ['eyes', 4], ['odd', 4], ['build', 3], ['legs', 2],
  ['head', 2], ['ears', 3], ['tail', 3], ['fur', 2], ['size', 2], ['seed', 16], ['nose', 2], ['spare', 2]];
// base, dark (markings), outline, name
const COATS = [
  ['#33323b', '#1d1c24', '#141319', 'black'], ['#858c9b', '#5d6373', '#2f333d', 'gray'], ['#aab4c4', '#7d889b', '#3d4554', 'silver'],
  ['#e8964a', '#c26a26', '#5d2f12', 'ginger'], ['#f2c48b', '#d99a57', '#6e4522', 'cream'], ['#f7f1e6', '#d9cfbf', '#5b5148', 'white'],
  ['#8a6144', '#5c3c28', '#2e1c12', 'chocolate'], ['#b98d5f', '#80573a', '#402816', 'cinnamon'], ['#a4917a', '#5f4c3d', '#30251d', 'brown'],
  ['#c9ab7c', '#7d5c37', '#40301c', 'golden'], ['#6b6f85', '#474a5e', '#252735', 'blue'], ['#c7b6ae', '#9b857c', '#4c3e39', 'lilac'],
  ['#dd7b3c', '#a94c1b', '#4e220c', 'red'], ['#5b4a42', '#33271f', '#1c1410', 'dark brown'], ['#ddd3c3', '#a3927c', '#4d4236', 'oat'], ['#4c5160', '#2c2f3a', '#191b22', 'charcoal']];
const EYES = [['#f3c13a', 'gold'], ['#9ccb4a', 'green'], ['#58b7d8', 'blue'], ['#e98f2c', 'amber'], ['#6fcfa4', 'sea green'], ['#d8d84f', 'yellow'], ['#c9743a', 'copper'], ['#7f9be8', 'pale blue']];
const PATTERNS = ['solid', 'tabby', 'spotted', 'calico', 'tortoiseshell', 'pointed', 'solid', 'tabby', 'tabby', 'patched', 'calico', 'smoke', 'marbled', 'solid', 'spotted', 'pointed'];
const WHITE = ['none', 'none', 'toes', 'bib', 'socks', 'tuxedo', 'half', 'blaze'];
const NOSES = ['#e58f8b', '#c96f6c', '#6b4a45', '#3a2c2e'];
const stride = 62;

/* ---------- code ---------- */
const sum = d => { let a = 7, b = 3; for (const n of d) { a = (a * 5 + n) % 32; b = (b * 11 + a + n * 3) % 32; } return ABC[a] + ABC[b]; };
function encode(g) {
  let bits = ''; for (const [k, n] of GENES) bits += ((g[k] | 0) & ((1 << n) - 1)).toString(2).padStart(n, '0');
  const d = []; for (let i = 0; i < 60; i += 5) d.push(parseInt(bits.slice(i, i + 5), 2));
  const s = d.map(n => ABC[n]).join('');
  return 'CAT-' + s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8) + '-' + sum(d);
}
const FIND = /CAT[-\s]*([0-9A-Z]{4})[-\s]*([0-9A-Z]{4})[-\s]*([0-9A-Z]{4})[-\s]*([0-9A-Z]{2})(?![0-9A-Z])/i;
function decode(text) {
  const m = FIND.exec(String(text || '')); if (!m) return null;
  const s = (m[1] + m[2] + m[3] + m[4]).toUpperCase().replace(/[IL]/g, '1').replace(/O/g, '0').replace(/U/g, 'V');
  const d = [...s.slice(0, 12)].map(c => ABC.indexOf(c)); if (d.some(n => n < 0) || sum(d) !== s.slice(12)) return null;
  const bits = d.map(n => n.toString(2).padStart(5, '0')).join(''); const g = {}; let i = 0;
  for (const [k, n] of GENES) { g[k] = parseInt(bits.slice(i, i + n), 2); i += n; }
  return build(g);
}
function random(rng) {
  const r = rng || Math.random, n = k => Math.floor(r() * k), g = {};
  for (const [k, b] of GENES) g[k] = n(1 << b);
  g.spare = 0; if (r() < .9) g.odd = 0;            // odd eyes are rare
  if (r() < .5) g.build = 2 + n(3);                // most cats are middling
  if (g.ears === 7 && r() < .6) g.ears = n(6);     // folded ears are rarer
  if (g.tail === 7 && r() < .6) g.tail = n(6);     // and so are bobtails
  return encode(g);
}
function parse(text) {
  const s = String(text || ''), m = FIND.exec(s), cat = m && decode(m[0]); if (!cat) return null;
  return { code: cat.code, name: s.slice(0, m.index).split('\n').pop().replace(/["“”:]/g, ' ').trim().slice(0, 24) };
}
const label = (code, name) => (name ? name + ' ' : '') + code;

/* ---------- looks ---------- */
function build(g) {
  const pattern = PATTERNS[g.pattern]; let c = COATS[g.coat], s = COATS[g.second];
  if (pattern === 'pointed') c = [[ '#f1e6d3', '#dfceb4', '#55463a'], ['#ece5dd', '#d8cec4', '#4c4643']][g.second & 1].concat('cream');
  if (pattern === 'calico') { c = COATS[5]; }
  if (pattern === 'tortoiseshell') c = COATS[[0, 13, 15, 10][g.coat & 3]];
  const orange = COATS[[3, 12, 4, 3][g.second & 3]], dark = COATS[[0, 13, 1, 15][g.coat & 3]];
  const point = COATS[[13, 1, 6, 12, 10, 0][g.second % 6]];
  if (pattern === 'patched' && s === c) s = COATS[5];
  let e1 = EYES[g.eyes & 7], e2 = e1; if (g.odd) { e1 = EYES[2]; e2 = EYES[[0, 1, 3, 5][g.odd & 3]]; }
  if (pattern === 'pointed') e1 = e2 = EYES[g.eyes & 1 ? 2 : 7];
  const fat = g.build / 7, fluff = [0, .15, .55, 1][g.fur];
  const cat = { genes: g, code: encode(g), pattern, base: c[0], mark: c[1], line: c[2], coat: c[3], second: s, orange, dark, point, eyes: [e1, e2],
    white: pattern === 'pointed' ? 'none' : pattern === 'calico' ? 'half' : WHITE[g.white], nose: g.coat % 3 === 0 && g.white < 3 ? NOSES[2 + (g.nose & 1)] : NOSES[g.nose & 1],
    fat, fluff, leg: [15, 18, 20, 23][g.legs], headR: [15.5, 16.5, 17.5, 18.5][g.head], size: [.9, 1, 1.06, 1.14][g.size],
    ear: [[15, 0], [17, 0], [20, 0], [13, 0], [16, .15], [19, .15], [22, .1], [8, 1]][g.ears], tufts: g.ears === 6 || (g.fur === 3 && g.ears > 2),
    tail: [[46, 4.2], [54, 4], [60, 4.4], [40, 5], [52, 5.2], [64, 3.8], [50, 4.6], [15, 6]][g.tail], tailUp: g.tail % 3 };
  cat.tailW = cat.tail[1] * (1 + fluff * 1.15);
  if (cat.white === 'half' && pattern !== 'calico' && cat.base === COATS[5][0]) cat.white = 'none';
  // fixed spots, stripes and patches for this cat
  let k = g.seed + 1; const r = () => (k = (k * 16807 + 11) % 2147483647) / 2147483647; for (let i = 0; i < 4; i++) r();
  cat.stripes = []; const ns = 5 + Math.floor(r() * 3); for (let i = 0; i < ns; i++) cat.stripes.push([(i + .5 + (r() - .5) * .45) / ns, .5 + r() * .55, 2.6 + r() * 1.7, (r() - .5) * .16]);
  cat.spots = []; for (let i = 0; i < 26; i++) cat.spots.push([(i % 9 + .5 + (r() - .5) * .6) / 9, -.85 + Math.floor(i / 9) * .58 + (r() - .5) * .22, 1.7 + r() * 1.7]);
  cat.patch = []; const np = 3 + Math.floor(r() * 2); for (let i = 0; i < np; i++) cat.patch.push([(i + .2 + r() * .6) / np, -.75 + r() * .55, 11 + r() * 8, i + (g.seed & 1), r()]);
  cat.fleck = []; for (let i = 0; i < 30; i++) cat.fleck.push([r(), -1 + r() * 2, 2 + r() * 4.5]);
  cat.facePatch = [r() < .5 ? -1 : 1, 7 + r() * 5, r() < .65]; cat.sock = [r(), r(), r(), r()].map(v => v < .75); cat.tip = r() < .4; cat.headFleck = []; for (let i = 0; i < 9; i++) cat.headFleck.push([-1 + r() * 2, -1 + r() * 1.7, 2 + r() * 3.2]);
  return cat;
}
function describe(cat) {
  const p = cat.pattern, w = { none: '', toes: ' with white toes', bib: ' with a white bib', socks: ' with white socks', tuxedo: ' in a tuxedo', half: ' and white', blaze: ' with a white blaze' }[cat.white];
  const kind = p === 'calico' ? 'calico' : p === 'tortoiseshell' ? 'tortoiseshell' : p === 'pointed' ? ({ black: 'seal', 'dark brown': 'seal' }[cat.point[3]] || cat.point[3]) + ' point' : p === 'patched' ? cat.coat + ' and ' + cat.second[3] : p === 'solid' ? cat.coat : p === 'smoke' ? cat.coat + ' smoke' : cat.coat + ' ' + p + (p === 'tabby' ? '' : ' tabby');
  const first = [cat.fluff > .5 ? 'fluffy' : '', cat.fat > .8 ? 'round' : cat.fat < .1 ? 'slim' : ''].filter(Boolean).join(', ');
  const ww = p === 'calico' || (p === 'patched' && /white/.test(kind)) || cat.coat === 'white' ? '' : w, eyes = cat.eyes[0] === cat.eyes[1] ? cat.eyes[0][1] + ' eyes' : 'one ' + cat.eyes[0][1] + ' and one ' + cat.eyes[1][1] + ' eye';
  const extra = [cat.ear[1] === 1 ? 'folded ears' : '', cat.tail[0] < 20 ? 'a bobtail' : '', eyes].filter(Boolean), start = ww.startsWith(' with') ? ww + (extra.length > 1 ? ', ' : ' and ') : ww + ' with ';
  const s = (first ? first + ' ' : '') + kind + start + (extra.length > 1 ? extra.slice(0, -1).join(', ') + ' and ' + extra[extra.length - 1] : extra[0]);
  return s[0].toUpperCase() + s.slice(1);
}

/* ---------- shapes ---------- */
const TAU = Math.PI * 2, mix = (a, b, k) => a + (b - a) * k;
function hull(a, b, back, belly) { // two circles [x, y, r] joined by curves; back and belly push the sides out
  const p = new Path2D(), dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = uy, ny = -ux, th = Math.atan2(dy, dx);
  const q = (c, s) => [c[0] + nx * c[2] * s, c[1] + ny * c[2] * s], a1 = q(a, 1), b1 = q(b, 1), a2 = q(a, -1), b2 = q(b, -1), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, R = (a[2] + b[2]) / 2;
  p.moveTo(...a1); p.quadraticCurveTo(mx + nx * (R + back * 2), my + ny * (R + back * 2), ...b1); p.arc(b[0], b[1], b[2], th - Math.PI / 2, th + Math.PI / 2);
  p.quadraticCurveTo(mx - nx * (R + belly * 2), my - ny * (R + belly * 2), ...a2); p.arc(a[0], a[1], a[2], th + Math.PI / 2, th + Math.PI * 1.5); p.closePath();
  return { p, frame: [a[0] - ux * a[2], a[1] - uy * a[2], th, L + a[2] + b[2], R + 3] };
}
const oval = (x, y, rx, ry, a) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, a || 0, 0, TAU); return p; };
function limb(pts, w0, w1, foot) { // a leg along pts, with a paw
  const p = new Path2D(), n = 14, at = u => { const a = pts[0], b = pts[1], c = pts[2], v = 1 - u; return [v * v * a[0] + 2 * u * v * b[0] + u * u * c[0], v * v * a[1] + 2 * u * v * b[1] + u * u * c[1]]; };
  for (let i = 0; i <= n; i++) { const [x, y] = at(i / n), r = mix(w0, w1, Math.min(1, i / n * 1.25)); p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU); }
  const f = pts[2], a = foot || 0; p.moveTo(f[0] + 9, f[1]); p.ellipse(f[0] + 2.2 * Math.cos(a), f[1] + .4 + 2.2 * Math.sin(a), 6.2, 4.3, a, 0, TAU); return p;
}
function tailPath(pts, w, fluff, floor) { // cubic through 4 points, w is the half width; floor keeps a thick tail above the ground
  const p = new Path2D(), n = 30, dots = [];
  for (let i = 0; i <= n; i++) { const u = i / n, v = 1 - u, f = k => v * v * v * pts[0][k] + 3 * v * v * u * pts[1][k] + 3 * v * u * u * pts[2][k] + u * u * u * pts[3][k];
    const r = w * (fluff > .3 ? .55 + .75 * Math.sin(Math.PI * Math.min(1, .12 + u * .86)) : 1 - u * .25), x = f(0), y = floor ? Math.min(f(1), .5 - r) : f(1); dots.push([x, y, r]);
    p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU); }
  return { p, dots };
}

/* ---------- poses: where everything goes, in units, facing right, ground at y = 0 ---------- */
function layout(cat, pose, t, step) {
  const L = cat.leg, f = cat.fat, br = Math.sin(t * 2.1) * .5, rh = 12.5 + f * 4 + cat.fluff * 1.5, rc = 11.5 + f * 3 + cat.fluff * 1.5, wag = Math.sin(t * 1.7), wag2 = Math.sin(t * 1.7 - 1), T = cat.tail[0], o = { tail: [], far: [], near: [] };
  const Y = -(L + rh - 4), lw = 5.6 + f * 1.1, le = 4.3 + f * .4;
  const upTail = (x, y, k) => cat.tail[0] < 20 ? [[x, y], [x - 5, y - 3], [x - 9, y - 6], [x - 12, y - 8 + wag]] : [[x, y], [x - T * .42, y + 6], [x - T * .5 + wag * 2, y - T * .5 * k], [x - T * (.38 + cat.tailUp * .13) + wag * 7, y - T * .85 * k + wag2 * 2]];
  const stand = (hip, chest, phase, lift) => { // four legs under a standing body
    const leg = (x, y0, ph, back) => { let u = ((phase + ph) % 1 + 1) % 1, dx, up = 0; const S = stride / 4;
      if (phase === null || lift === 0) { dx = 0; } else if (u < .6) dx = mix(S, -S, u / .6); else { const w = (u - .6) / .4; dx = mix(-S, S, w * w * (3 - 2 * w)); up = Math.sin(w * Math.PI) * 6; }
      const fx = x + dx, fy = -4 - up; return limb([[x, y0], [x + (back ? -5 : 3) + dx * .35 + up * .5, y0 * .5 - 3], [fx, fy]], back ? lw + 1.6 : lw, le, up ? .25 : 0); };
    const fx = chest[0] + 1, hx = hip[0] - 1;
    o.far = [leg(hx + 7, hip[1] + 3, .5, 1), leg(fx + 6, chest[1] + 3, .25, 0)]; o.near = [leg(hx, hip[1] + 3, 0, 1), leg(fx, chest[1] + 3, .75, 0)]; };
  if (pose === 'walk' || pose === 'stand' || pose === 'climb') {
    const w = pose !== 'stand', bob = w ? Math.sin(step * TAU * 2) * 1.1 : 0, hip = [-21, Y + bob, rh], chest = [19, Y - .5 - bob, rc];
    o.body = hull(hip, chest, 0, f * 4 + 1); stand(hip, chest, w ? step : 0, w ? 1 : 0);
    o.head = [32, Y - 17 - bob * .5 + (w ? 0 : br * .5), w ? .02 : 0]; o.neck = chest; o.tail = upTail(-31, Y - 3, 1); }
  else if (pose === 'jump' || pose === 'fall') {
    const j = pose === 'jump', hip = [-19, Y + (j ? 7 : -7), rh], chest = [19, Y + (j ? -8 : 7), rc]; o.body = hull(hip, chest, 2, 0);
    const k = (a, dx, dy, back) => limb([[a[0], a[1] + 3], [a[0] + dx * .35 + (back ? 3 : 0), a[1] + 9 + dy * .3], [a[0] + dx, a[1] + dy]], back ? lw + 1.6 : lw, le, j ? (back ? .9 : -.4) : .7);
    o.far = j ? [k(hip, -19, 17, 1), k(chest, 26, 3)] : [k(hip, -15, 15, 1), k(chest, 20, 19)]; o.near = j ? [k(hip, -25, 13, 1), k(chest, 21, 9)] : [k(hip, -21, 11, 1), k(chest, 13, 23)];
    o.head = [33, chest[1] - 15, j ? -.16 : .14]; o.neck = chest; o.tail = upTail(-29, hip[1] - 4, j ? .25 : 1.1); }
  else if (pose === 'stretch') {
    const k = .5 + .5 * Math.sin(t * 1.4), hip = [-20, Y - 3, rh], chest = [15, -rc - 5 + k, rc - 1]; o.body = hull(hip, chest, -2, 1);
    const b = x => limb([[x, hip[1] + 4], [x - 6, hip[1] * .5], [x - 1, -4]], lw + 1.6, le), a = (x, y) => limb([[chest[0] + 2, chest[1] + 3], [x - 14, -5], [x + k * 3, y]], lw, le);
    o.far = [b(-13), a(47, -5.5)]; o.near = [b(-21), a(41, -4)]; o.head = [32, -24 + k * 2, .1]; o.neck = chest; o.shut = k > .35; o.tail = upTail(-29, Y - 9, 1.15); }
  else if (pose === 'sit' || pose === 'wash') {
    const w = pose === 'wash', lick = w ? Math.sin(t * 5) : 0, hip = [-8, -(rh + 5), rh + 4.5], chest = [8, -(rh + 5) - 20 - L * .2 + br * .3, rc]; o.body = hull(hip, chest, 1, 0);
    const cx = chest[0]; o.far = [limb([[cx + 5, chest[1] + 6], [cx + 8, -16], [cx + 9, -4]], lw, le)];
    o.front = [w ? limb([[cx + 1, chest[1] + 7], [cx + 17, chest[1] + 15], [cx + 15 + lick, chest[1] - 3 + lick * 2.4]], lw, le, -1.1) : limb([[cx - 1, chest[1] + 7], [cx + 2, -16], [cx + 1.5, -4]], lw, le)];
    o.haunch = [oval(-7, -(rh * .82 + 2.5), rh * .98, rh * .86, -.35), oval(4.5, -4, 9, 4.3)];
    o.head = [cx + 6, chest[1] - rc - 6 + br * .5 + (w ? 5 + lick : 0), w ? .16 : 0]; o.neck = chest; o.shut = w; o.tailFront = 1;
    o.tail = T < 20 ? [[-22, -8], [-27, -7], [-31, -7], [-33, -9 + wag]] : [[-20, -9], [-24 - T * .32, 2], [-20 - T * .55, -6 - T * .06], [-16 - T * .62 + wag2, -14 - T * .12 - (wag > .3 ? (wag - .3) * 9 : 0)]]; }
  else if (pose === 'loaf') {
    const h = 25 + f * 5 + cat.fluff * 2, hip = [-15, -h * .5 - 1, h * .5], chest = [12, -h * .5 - .5, h * .5 - 1]; o.body = hull(hip, chest, 2 + br * .5, 0); o.low = 1;
    o.near = [oval(20, -4, 7, 4)]; o.far = [oval(26, -3.6, 6, 3.6)]; o.haunch = [oval(-15, -h * .36, h * .44, h * .35, -.15)];
    o.head = [27, -h - 6 + br * .7, 0]; o.neck = chest; o.tailFront = 1; o.tail = T < 20 ? [[-27, -6], [-31, -5], [-34, -5], [-37, -6]] : [[-27, -6], [-34, -1], [-14, -2], [-22 + T * .52, -4.5 + (wag > .5 ? -(wag - .5) * 5 : 0)]]; }
  else { // sleep: curled up
    const b2 = Math.sin(t * 1.15), h = 27 + f * 6 + cat.fluff * 3, hip = [-10, -h * .5, h * .5], chest = [9, -h * .5 + 1, h * .5 - 2]; o.body = hull(hip, chest, 1.5 + b2 * .9, 0); o.low = 1; o.shut = 1; o.curl = 1;
    o.near = [oval(9, -4, 8, 4)]; o.far = []; o.haunch = [oval(-12, -h * .37, h * .46, h * .36, -.1)]; o.head = [24, -14.5 + b2 * .3, .2]; o.neck = null; o.tailFront = 2;
    o.tail = T < 20 ? [[-26, -7], [-30, -5], [-33, -5], [-35, -6]] : [[-25, -9], [-35, 1], [-10, 0], [Math.min(22, -25 + T * .8), -4.5]]; }
  return o;
}

/* ---------- drawing ---------- */
function draw(ctx, cat, opt) {
  opt = opt || {}; let pose = opt.pose || 'sit'; const t = opt.t || 0, S = (opt.scale || 1) * cat.size, dir = opt.dir < 0 ? -1 : 1, climb = pose === 'climb', step = opt.step == null ? t * .9 : opt.step;
  const o = layout(cat, pose, t, step), g = cat.genes, px = 1 / S, line = cat.line, rim = opt.rim === undefined ? '#fbf6ea' : opt.rim;
  ctx.save(); ctx.translate(opt.x || 0, opt.y || 0); ctx.scale(dir * S, S); if (climb) ctx.rotate(-Math.PI / 2);
  ctx.lineJoin = ctx.lineCap = 'round';
  if (opt.shadow && !climb) { ctx.fillStyle = 'rgba(10,10,20,.2)'; ctx.fill(oval(0, 0, o.low ? 34 : 33, 3.2)); }
  // the head, in its own space
  const R = cat.headR, H = o.head, headM = new DOMMatrix().translate(H[0], H[1]).rotate((H[2] + (climb ? 1.05 : 0)) * 57.3), headY = R * .86;
  const face = new Path2D(); { const w = R * (1.06 + cat.fluff * .05), h = headY; // a cat's head: wide cheeks, softer top
    face.moveTo(0, -h); face.bezierCurveTo(w * .72, -h, w, -h * .42, w, h * .12); face.bezierCurveTo(w, h * .72, w * .5, h, 0, h); face.bezierCurveTo(-w * .5, h, -w, h * .72, -w, h * .12); face.bezierCurveTo(-w, -h * .42, -w * .72, -h, 0, -h); face.closePath();
    if (cat.fluff > .3) for (const s of [-1, 1]) { const c = cat.fluff * 4 + 1, q = [[w * .5, 0], [w * .9, h * .02], [w + c, h * .5], [w * .86, h * .5], [w + c * .4, h * .86], [w * .45, h * .86]]; if (s < 0) q.reverse(); // same winding as the face, or it cuts a hole
      q.forEach(([a, b], i) => i ? face.lineTo(s * a, b) : face.moveTo(s * a, b)); face.closePath(); } }
  const [eh, fold] = cat.ear, ear = s => { const p = new Path2D(), x = s * R * .62, y = -headY * .55; if (fold === 1) { p.moveTo(x - s * 7, y - 6); p.quadraticCurveTo(x + s * 2, y - 12, x + s * 8, y - 1); p.quadraticCurveTo(x + s * 7, y + 4, x + s * 1, y - 1); p.closePath(); return p; }
    p.moveTo(x - s * R * .5, y - 2); p.quadraticCurveTo(x - s * 1, y - eh * .8, x + s * (3 + fold * 22), y - eh); p.quadraticCurveTo(x + s * (R * .42 + fold * 8), y - eh * .45, x + s * R * .4, y + 5); p.closePath(); return p; };
  const inner = s => { const p = new Path2D(), x = s * R * .62, y = -headY * .55; p.moveTo(x - s * R * .24, y - 3); p.quadraticCurveTo(x, y - eh * .6, x + s * (3 + fold * 20), y - eh * .8); p.quadraticCurveTo(x + s * R * .3, y - eh * .35, x + s * R * .26, y + 1); p.closePath(); return p; };
  const headShape = new Path2D(); for (const p of [face, ear(-1), ear(1)]) headShape.addPath(p, headM);
  const T = tailPath(o.tail, cat.tailW, cat.fluff, o.tailFront), chestTuft = new Path2D();
  if (cat.fluff > .3 && o.neck && !o.low) { const [cx, cy, r] = o.neck, s = cat.fluff; for (let i = 0; i < 4; i++) { const a = -.35 + i * .42; chestTuft.moveTo(cx + Math.cos(a - .3) * r * .8, cy + Math.sin(a - .3) * r * .8); chestTuft.lineTo(cx + Math.cos(a) * (r + 3 + 3 * s), cy + Math.sin(a) * (r + 3 + 3 * s) + 2); chestTuft.lineTo(cx + Math.cos(a + .35) * r * .8, cy + Math.sin(a + .35) * r * .8); chestTuft.closePath(); } }
  const all = [T.p, ...o.far, o.body.p, chestTuft, ...o.near, ...(o.front || []), ...(o.haunch || []), headShape];
  if (rim) { ctx.strokeStyle = rim; ctx.lineWidth = 5.4; for (const p of all) ctx.stroke(p); }
  ctx.strokeStyle = line; ctx.lineWidth = 2.6; for (const p of all) ctx.stroke(p);

  const pat = cat.pattern, W = '#fbf7ef', pointed = pat === 'pointed', wh = cat.white, legCol = pointed ? cat.point[0] : cat.base;
  const clip = (p, fn) => { ctx.save(); ctx.clip(p); fn(); ctx.restore(); }, soft = (p, a) => { ctx.save(); ctx.globalAlpha = a == null ? .5 : a; ctx.strokeStyle = line; ctx.lineWidth = 1.5; ctx.stroke(p); ctx.restore(); };
  const fill = (p, c) => { ctx.fillStyle = c; ctx.fill(p); };
  // coat markings inside a part. f = [x, y, angle, length, half thickness]
  const coat = (p, f, part) => clip(p, () => { ctx.save(); ctx.translate(f[0], f[1]); ctx.rotate(f[2]); const len = f[3], th = f[4];
    if (pat === 'tabby') { ctx.strokeStyle = cat.mark; for (const [u, d, w, s] of cat.stripes) { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(u * len, -th - 4); ctx.quadraticCurveTo((u + s) * len + 3, -th * .2, (u + s * .6) * len - 1, -th + th * 2 * d); ctx.stroke(); } ctx.fillStyle = cat.mark; ctx.globalAlpha = .55; ctx.fillRect(0, -th - 4, len, 6); }
    if (pat === 'marbled') { ctx.strokeStyle = cat.mark; ctx.lineWidth = 3.6; const s = g.seed % 7 - 3; ctx.beginPath(); ctx.ellipse(len * .36, -th * .05, len * .17, th * .55, .2, 0, TAU); ctx.moveTo(len * .4, -th * .05); ctx.ellipse(len * .36, -th * .05, len * .05, th * .18, .2, 0, TAU); ctx.moveTo(0, -th * .75); ctx.bezierCurveTo(len * .4, -th * 1.1 + s, len * .6, -th * .6, len, -th * .8); ctx.moveTo(len * .66, -th * .5); ctx.bezierCurveTo(len * .62, th * .2, len * .8, th * .1, len * .74, th * .8); ctx.stroke(); }
    if (pat === 'spotted') { ctx.fillStyle = cat.mark; for (const [u, v, r] of cat.spots) ctx.fill(oval(u * len, v * th, r * 1.25, r, .3)); }
    if (pat === 'calico' || pat === 'patched') for (const [u, v, r, n, a] of cat.patch) { ctx.fillStyle = pat === 'patched' ? cat.second[0] : n % 2 ? cat.dark[0] : cat.orange[0]; ctx.fill(oval(u * len, v * th, r, r * .78, a * 2)); ctx.fill(oval(u * len + 6, v * th - 5, r * .7, r * .6, a)); }
    if (pat === 'tortoiseshell') { ctx.fillStyle = cat.orange[0]; for (const [u, v, r] of cat.fleck) ctx.fill(oval(u * len, v * th, r * 1.3, r * .7, u * 6)); }
    if (pat === 'smoke') { const q = ctx.createLinearGradient(0, -th, 0, th); q.addColorStop(.3, cat.mark); q.addColorStop(1, cat.base); ctx.fillStyle = q; ctx.fillRect(-9, -th - 9, len + 18, th * 2 + 18); }
    if (pointed) { const q = ctx.createLinearGradient(0, 0, len * .5, 0); q.addColorStop(0, cat.point[0]); q.addColorStop(1, 'rgba(255,255,255,0)'); ctx.globalAlpha = .35; ctx.fillStyle = q; ctx.fillRect(-9, -th - 9, len, th * 2 + 18); }
    ctx.globalAlpha = 1; if (part === 'body' && wh !== 'none' && wh !== 'toes' && wh !== 'socks') { ctx.fillStyle = W; const big = wh === 'half' ? .1 : wh === 'tuxedo' ? .34 : .62; ctx.fill(oval(len * (wh === 'bib' || wh === 'blaze' ? .97 : .66), th * (1 + big * .5), len * (wh === 'bib' || wh === 'blaze' ? .26 : .5), th * (1.25 - big))); if (wh !== 'half') ctx.fill(oval(len * .98, th * .5, len * .14, th * .8)); }
    ctx.restore(); });
  const sock = { toes: 5.2, socks: 11, tuxedo: 7, half: 15, blaze: 5.2 }[wh] || 0;
  const leg = (p, i, far, paw) => { fill(p, legCol); clip(p, () => { if (pat === 'tabby' || pat === 'spotted' || pat === 'marbled') { ctx.strokeStyle = cat.mark; ctx.lineWidth = 2; ctx.beginPath(); for (const y of [-17, -12]) { ctx.moveTo(-90, y); ctx.lineTo(90, y - 2); } ctx.globalAlpha = .8; ctx.stroke(); ctx.globalAlpha = 1; }
      if (pat === 'tortoiseshell' && i % 2) { ctx.fillStyle = cat.orange[0]; ctx.fillRect(-90, -15, 180, 8); }
      if (sock && !paw && (cat.sock[i] || wh !== 'socks')) { ctx.fillStyle = W; ctx.fillRect(-90, -sock, 180, sock + 9); } if (sock && paw) { ctx.fillStyle = W; ctx.fill(oval(paw[0], paw[1], sock + 2, sock + 2)); }
      if (far) { ctx.fillStyle = line; ctx.globalAlpha = .2; ctx.fillRect(-90, -120, 180, 140); } }); };
  const drawTail = () => { soft(T.p, .85); fill(T.p, pointed ? cat.point[0] : pat === 'calico' ? cat.dark[0] : pat === 'patched' ? cat.second[0] : pat === 'smoke' ? cat.mark : cat.base); clip(T.p, () => { const d = T.dots;
      if ((pat === 'tabby' || pat === 'marbled' || pat === 'spotted') && cat.tail[0] > 20) { ctx.strokeStyle = cat.mark; ctx.lineWidth = 3; for (let i = 5; i < 28; i += 5) { const [x, y, r] = d[i], a = Math.atan2(d[i + 1][1] - d[i - 1][1], d[i + 1][0] - d[i - 1][0]) + Math.PI / 2; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * (r + 2), y + Math.sin(a) * (r + 2)); ctx.lineTo(x - Math.cos(a) * (r + 2), y - Math.sin(a) * (r + 2)); ctx.stroke(); } ctx.fillStyle = cat.mark; for (const [x, y, r] of d.slice(27)) ctx.fill(oval(x, y, r + 1, r + 1)); }
      if (pat === 'tortoiseshell') { ctx.fillStyle = cat.orange[0]; for (const i of [8, 9, 10, 19, 20]) ctx.fill(oval(d[i][0], d[i][1], d[i][2] + 1, d[i][2] + 1)); }
      if (cat.tip && !pointed && wh !== 'none') { ctx.fillStyle = W; for (const [x, y, r] of d.slice(25)) ctx.fill(oval(x, y, r + 1, r + 1)); } }); };

  if (!o.tailFront) drawTail(); else if (o.tailFront === 1 && pose !== 'loaf') drawTail();
  o.far.forEach((p, i) => { soft(p, .6); leg(p, 2 + i, 1); });
  if (!o.low && !o.haunch) o.near.forEach(p => soft(p, .5));
  fill(o.body.p, cat.base); fill(chestTuft, wh === 'none' || wh === 'toes' || wh === 'socks' ? cat.base : W); coat(o.body.p, o.body.frame, 'body');
  // legs that belong to the near side: soft edge only below the belly line, so the top melts into the body
  if (!o.low) o.near.forEach((p, i) => { ctx.save(); ctx.beginPath(); ctx.rect(-90, Math.max(-cat.leg - 3, -30), 180, 60); if (pose === 'stretch' || pose === 'jump' || pose === 'fall') { ctx.beginPath(); ctx.rect(-90, -90, 180, 100); ctx.globalAlpha = .7; } ctx.clip(); soft(p, .55); ctx.restore(); leg(p, i); });
  if (o.front) o.front.forEach((p, i) => { soft(p, .5); leg(p, i, 0, pose === 'wash' ? [o.neck[0] + 15, o.neck[1] - 3] : null); });
  if (o.low) o.near.concat(o.far).forEach((p, i) => { soft(p, .6); leg(p, i); });
  if (o.haunch) { soft(o.haunch[0], .38); fill(o.haunch[0], cat.base); coat(o.haunch[0], o.body.frame, 'haunch'); if (wh === 'half' && pat !== 'calico' ) clip(o.haunch[0], () => { ctx.fillStyle = W; ctx.fillRect(-60, -9, 120, 12); }); if (o.haunch[1]) { soft(o.haunch[1], .6); leg(o.haunch[1], 0); } }
  if (pose === 'loaf') drawTail();
  // head
  ctx.save(); ctx.translate(H[0], H[1]); ctx.rotate(H[2] + (climb ? 1.05 : 0)); const fx = climb ? 1.5 : 3.2; // the face sits a little toward the front
  const earCol = s => pointed ? cat.point[0] : pat === 'calico' ? (s === cat.facePatch[0] ? cat.dark[0] : cat.orange[0]) : pat === 'patched' && s === cat.facePatch[0] ? cat.second[0] : pat === 'smoke' ? cat.mark : pat === 'tortoiseshell' && s > 0 ? cat.orange[0] : cat.base;
  const under = new Path2D(); under.addPath(face); ctx.save(); soft(under, .55); ctx.restore();
  for (const s of [-1, 1]) { const p = ear(s); if (fold !== 1) { soft(p, .7); fill(p, earCol(s)); fill(inner(s), cat.fluff > .5 ? '#f3d9cf' : '#e3a79d'); if (cat.tufts) { ctx.strokeStyle = line; ctx.lineWidth = 1.6; const x = s * R * .62 + s * (3 + fold * 22), y = -headY * .55 - eh; ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.lineTo(x + s * 1.6, y - 5); ctx.stroke(); } } }
  fill(face, cat.base);
  clip(face, () => { const m = cat.mark;
    if (pat === 'calico' || pat === 'patched') { const [s, r, both] = cat.facePatch; ctx.fillStyle = pat === 'patched' ? cat.second[0] : cat.dark[0]; ctx.fill(oval(s * R * .62, -headY * .55, r, r * .95, s * .5)); if (both && pat === 'calico') { ctx.fillStyle = cat.orange[0]; ctx.fill(oval(-s * R * .7, -headY * .6, r * .9, r * .85, 0)); } }
    if (pat === 'tortoiseshell') { ctx.fillStyle = cat.orange[0]; for (const [x, y, r] of cat.headFleck) ctx.fill(oval(x * R, y * headY, r * 1.3, r * .8, x * 3)); }
    if (pat === 'smoke') { ctx.fillStyle = m; ctx.fill(oval(0, -headY * .5, R * 1.2, headY * .9)); }
    if (pointed) { const q = ctx.createRadialGradient(fx + 1, 3, 1, fx + 1, 3, R * .95); q.addColorStop(0, cat.point[0]); q.addColorStop(.45, cat.point[0]); q.addColorStop(1, 'rgba(255,255,255,0)'); ctx.globalAlpha = .85; ctx.fillStyle = q; ctx.fillRect(-R * 1.3, -R * 1.2, R * 2.6, R * 2.4); ctx.globalAlpha = 1; }
    if (pat === 'tabby' || pat === 'marbled' || pat === 'spotted') { ctx.strokeStyle = m; ctx.lineWidth = 2.3; ctx.beginPath(); for (const x of [-5, 0, 5]) { ctx.moveTo(fx * .6 + x, -headY - 2); ctx.lineTo(fx * .8 + x * .8, -headY * (x ? .5 : .42)); } for (const s of [-1, 1]) for (const y of [2, 6.5]) { ctx.moveTo(s * R * 1.1, y - 1); ctx.lineTo(s * R * .74 + 1, y); } ctx.stroke(); }
    if (wh !== 'none' && wh !== 'toes' && wh !== 'socks') { ctx.fillStyle = W; ctx.fill(oval(fx + 1, headY * .78, R * (wh === 'half' ? .86 : wh === 'bib' ? .5 : .66), headY * (wh === 'half' ? .72 : .5))); if (wh === 'blaze' || wh === 'half') { ctx.beginPath(); ctx.moveTo(fx + .5, -headY * .95); ctx.quadraticCurveTo(fx + 2, 0, fx + 8, headY * .6); ctx.lineTo(fx - 6, headY * .6); ctx.quadraticCurveTo(fx - 1, 0, fx + .5, -headY * .95); ctx.fill(); } }
    else if (!pointed) { ctx.fillStyle = W; ctx.globalAlpha = .2; ctx.fill(oval(fx + 1, headY * .62, R * .45, headY * .36)); ctx.globalAlpha = 1; } });
  if (fold === 1) for (const s of [-1, 1]) { const p = ear(s); soft(p, .8); fill(p, earCol(s)); }
  // eyes
  const shut = Math.max(o.shut ? 1 : 0, opt.blink || 0), ex = R * .43, ey = 1.2, er = 4.5 + R * .03, lk = opt.look || { x: 0, y: 0 }, cl = v => Math.max(-1, Math.min(1, v || 0)); const darkFace = lum(pointed ? cat.point[0] : cat.base) < .34;
  for (const s of [-1, 1]) { const x = fx + s * ex + (s > 0 ? .4 : 0), w = s > 0 ? er * .95 : er; if (shut > .75) { ctx.strokeStyle = darkFace ? '#efe6da' : line; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.arc(x, ey - 1.6, w * .8, .35, Math.PI - .35); ctx.stroke(); continue; }
    const e = oval(x, ey, w, er * 1.04 * (1 - shut)); ctx.strokeStyle = darkFace ? '#0c0b10' : line; ctx.lineWidth = 1.3; ctx.stroke(e); fill(e, cat.eyes[s < 0 ? 0 : 1][0]); clip(e, () => { ctx.fillStyle = '#17131a'; const X = x + cl(lk.x) * 1.5, Yy = ey + cl(lk.y) * 1.3; ctx.fill(oval(X, Yy, 3, 3.9)); ctx.fillStyle = '#fff'; ctx.fill(oval(X - 1.2, Yy - 1.6, 1.3, 1.3)); ctx.fillStyle = darkFace ? '#0c0b10' : line; ctx.fill(oval(x - s * 1, ey - er * 1.42, w * 1.5, er * .72, s * .2)); }); }
  // nose, mouth, whiskers
  const ny = ey + 5.6, nx = fx + 1; ctx.fillStyle = cat.nose; ctx.beginPath(); ctx.moveTo(nx - 2.4, ny - 1.2); ctx.quadraticCurveTo(nx, ny - 2, nx + 2.4, ny - 1.2); ctx.quadraticCurveTo(nx + .8, ny + 1.6, nx, ny + 1.5); ctx.quadraticCurveTo(nx - .8, ny + 1.6, nx - 2.4, ny - 1.2); ctx.fill();
  ctx.strokeStyle = darkFace && wh === 'none' || pointed && darkFace ? '#d9cfc4' : line; ctx.lineWidth = 1.1; ctx.globalAlpha = .75; ctx.beginPath(); ctx.moveTo(nx, ny + 1.4); ctx.quadraticCurveTo(nx - .4, ny + 3.8, nx - 3, ny + 3.2); ctx.moveTo(nx, ny + 1.4); ctx.quadraticCurveTo(nx + .4, ny + 3.8, nx + 3, ny + 3.2); ctx.stroke();
  ctx.globalAlpha = .6; ctx.lineWidth = .9; ctx.strokeStyle = darkFace ? '#efe9df' : line; ctx.beginPath(); for (const s of [-1, 1]) for (const [a, b] of [[-.5, -1.5], [1.6, 1.8]]) { ctx.moveTo(nx + s * 7, ny + a); ctx.lineTo(nx + s * (R + 3.5), ny + a + b); } ctx.stroke(); ctx.globalAlpha = 1;
  ctx.restore();
  if (o.tailFront === 2) drawTail();
  ctx.restore();
}
const lum = h => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) / 255; };
root.DeskCat = { random, encode, decode, parse, label, describe, draw, stride, poses: ['stand', 'walk', 'sit', 'loaf', 'sleep', 'stretch', 'wash', 'climb', 'jump', 'fall'] };
})(typeof window !== 'undefined' ? window : globalThis);
