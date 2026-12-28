/* cat-3d.js: the same cats as cat.js, as solid ones you can walk around. Needs three.js and cat.js.

   const c = Cat3D(THREE, shared)      shared: uniforms and shader code from the page (fog, sun, camera)
   scene.add(c.group)                  group: put it where the paws touch the ground; it faces local +x
   c.wear(DeskCat.decode(code))        makes the coat, head and size of that cat
   c.pose(dt, {pose, t, step, blink, look:[yaw, pitch], still})
                                       moves it; a change of pose is eased. look turns the head, in radians

   Sizes, proportions, colors, markings and eyes are cat.js's own numbers. A style is an object with
   painters (body, strip, ear, head), a line width and a shade: Cat3D.styles.ink is the cartoon and
   .water the watercolor. Add another there and pass its name to wear(looks, 'name').

   How it works: the body is 15 round bones, and every point of the skin is slid onto one smooth
   surface around all of them (in the vertex shader), so legs grow out of the body in any pose. */
(function (root) {
'use strict';
const PI = Math.PI, TAU = PI * 2, H = Math.hypot, sin = Math.sin, cos = Math.cos, mix = (a, b, k) => a + (b - a) * k, cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const W = '#fbf7ef', N = 15;
const lum = h => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) / 255; };

/* ---------- the drawn style ---------- */
const EX = 13, EY = -20, U0 = -.08, U1 = 1.24, V0 = -1.35, V1 = 1.35, HT = 60, HY = 8, LEGH = 44; // what the pictures cover: body, head (units, and its middle), legs
const banded = c => /tabby|marbled|spotted/.test(c.pattern);
const oval = (x, a, b, rx, ry, r) => { x.beginPath(); x.ellipse(a, b, Math.abs(rx), Math.abs(ry), r || 0, 0, TAU); x.fill(); };
const ink = {
  line: 1.3, shade: .2,
  // one side of the body: x runs from tail to chest, y from the back down to the belly. side 1 is the one cat.js draws
  // one ear: its color all over, and the pink inside it
  ear(x, c, s) { const p = c.pattern, hs = shapes(c); x.fillStyle = p === 'pointed' ? c.point[0] : p === 'calico' ? (s === c.facePatch[0] ? c.dark[0] : c.orange[0]) : p === 'patched' && s === c.facePatch[0] ? c.second[0] : p === 'smoke' ? c.mark : p === 'tortoiseshell' && s > 0 ? c.orange[0] : c.base; x.fillRect(-60, -60, 120, 120); if (!hs.fold) { x.beginPath(); hs.inner(s).forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.fillStyle = c.fluff > .5 ? '#f3d9cf' : '#e3a79d'; x.fill(); } },
  body(x, c, len, th, side) {
    const g = c.genes, p = c.pattern, wh = c.white; x.lineCap = 'round'; x.fillStyle = c.base; x.fillRect(U0 * len, V0 * th, (U1 - U0) * len, (V1 - V0) * th);
    if (p === 'tabby') { x.strokeStyle = c.mark; for (const [u, d, w, s] of c.stripes) { x.lineWidth = w; x.beginPath(); x.moveTo(u * len, -th * 1.4); x.lineTo(u * len, -th - 1); x.quadraticCurveTo((u + s) * len + 3, -th * .2, (u + s * .6) * len - 1, -th + th * 2 * d); x.stroke(); } x.fillStyle = c.mark; x.globalAlpha = .55; x.fillRect(U0 * len, -th * 1.4, len * 1.4, th * .4 + 3); }
    if (p === 'marbled') { x.strokeStyle = c.mark; x.lineWidth = 3.6; const s = g.seed % 7 - 3; x.beginPath(); x.ellipse(len * .36, -th * .05, len * .17, th * .55, .2, 0, TAU); x.moveTo(len * .4, -th * .05); x.ellipse(len * .36, -th * .05, len * .05, th * .18, .2, 0, TAU); x.moveTo(-.1 * len, -th * .75); x.bezierCurveTo(len * .4, -th * 1.1 + s, len * .6, -th * .6, len * 1.2, -th * .8); x.moveTo(len * .66, -th * .5); x.bezierCurveTo(len * .62, th * .2, len * .8, th * .1, len * .74, th * .8); x.stroke(); }
    if (p === 'spotted') { x.fillStyle = c.mark; for (const [u, v, r] of c.spots) oval(x, u * len, v * th, r * 1.25, r, .3); }
    if (p === 'calico' || p === 'patched') { for (const [u, v, r, n, a] of c.patch) { x.fillStyle = p === 'patched' ? c.second[0] : n % 2 ? c.dark[0] : c.orange[0]; oval(x, u * len, v * th, r, r * .78, a * 2); oval(x, u * len + 6, v * th - 5, r * .7, r * .6, a); }
      if (side < 0) { const [u, , r, n, a] = c.patch[1]; x.fillStyle = p === 'patched' ? c.second[0] : n % 2 ? c.orange[0] : c.dark[0]; oval(x, (1 - u * .8) * len, th * .25, r * .6, r * .45, a); } }
    if (p === 'tortoiseshell') { x.fillStyle = c.orange[0]; c.fleck.forEach(([u, v, r], i) => oval(x, (side < 0 && v > -.5 ? (u * 1.7 + .31) % 1 : u) * len, v * th, r * 1.3, r * .7, u * 6)); }
    if (p === 'smoke') { const q = x.createLinearGradient(0, -th, 0, th); q.addColorStop(.3, c.mark); q.addColorStop(1, c.base); x.fillStyle = q; x.fillRect(U0 * len, V0 * th, len * 2, th * 3); }
    if (p === 'pointed') { const q = x.createLinearGradient(0, 0, len * .5, 0); q.addColorStop(0, c.point[0]); q.addColorStop(1, c.point[0] + '00'); x.globalAlpha = .35; x.fillStyle = q; x.fillRect(U0 * len, V0 * th, len, th * 3); }
    x.globalAlpha = 1; if (!/none|toes|socks/.test(wh)) { x.fillStyle = W; const big = wh === 'half' ? .1 : wh === 'tuxedo' ? .34 : .62, bib = wh === 'bib' || wh === 'blaze'; oval(x, len * (bib ? .97 : .66), th * (1 + big * .5), len * (bib ? .26 : .5), th * (1.25 - big)); if (wh !== 'half') oval(x, len * .98, th * .5, len * .14, th * .8); x.fillRect(len * 1.02, th * -.15, len, th * 2); } },
  // four legs, then the tail: x runs from the paw up (LEGH units), or from the tail's root to its tip
  strip(x, c, w, row) {
    const p = c.pattern, wh = c.white, k = w / LEGH, sock = { toes: 5.2, socks: 11, tuxedo: 7, half: 15, blaze: 5.2 }[wh] || 0, point = p === 'pointed';
    for (let i = 0; i < 4; i++) { const y = i * row; x.fillStyle = point ? c.point[0] : p === 'smoke' ? c.mark : c.base; x.fillRect(0, y, w, row);
      if (banded(c)) { x.fillStyle = c.mark; x.globalAlpha = .8; for (const h of [12, 17, 22]) x.fillRect((h - 1) * k, y, 2 * k, row); x.globalAlpha = 1; }
      if (p === 'tortoiseshell' && i % 2) { x.fillStyle = c.orange[0]; x.fillRect(7 * k, y, 8 * k, row); }
      if (sock && (c.sock[i] || wh !== 'socks')) { x.fillStyle = W; x.fillRect(0, y, (sock + 2) * k, row); } }
    const y = 4 * row; x.fillStyle = point ? c.point[0] : p === 'calico' ? c.dark[0] : p === 'patched' ? c.second[0] : p === 'smoke' ? c.mark : c.base; x.fillRect(0, y, w, row);
    if (banded(c) && c.tail[0] > 20) { x.fillStyle = c.mark; for (let i = 5; i < 28; i += 5) x.fillRect(w * i / 30 - w * .025, y, w * .05, row); x.fillRect(w * .89, y, w, row); }
    if (p === 'tortoiseshell') { x.fillStyle = c.orange[0]; x.fillRect(w * .26, y, w * .09, row); x.fillRect(w * .62, y, w * .07, row); }
    if (c.tip && !point && wh !== 'none') { x.fillStyle = W; x.fillRect(w * .82, y, w, row); } },
  // the head from the front, or its back. Nought is the middle of the head
  head(x, c, back, S) {
    const R = c.headR, h = R * .86, p = c.pattern, wh = c.white, m = c.mark, line = c.line, point = p === 'pointed'; x.lineCap = x.lineJoin = 'round'; x.fillStyle = c.base; x.fillRect(-40, -50, 80, 100);
        if (p === 'calico' || p === 'patched') { const [s, r, both] = c.facePatch; x.fillStyle = p === 'patched' ? c.second[0] : c.dark[0]; oval(x, s * R * .62, -h * .55, r, r * .95, s * .5); if (both && p === 'calico') { x.fillStyle = c.orange[0]; oval(x, -s * R * .7, -h * .6, r * .9, r * .85); } }
    if (p === 'tortoiseshell') { x.fillStyle = c.orange[0]; for (const [a, b, r] of c.headFleck) oval(x, a * R * (back ? -1 : 1), b * h, r * 1.3, r * .8, a * 3); }
    if (p === 'smoke') { x.fillStyle = m; oval(x, 0, -h * .5, R * 1.3, h * (back ? 2 : .9)); }
    if (point && !back) { const q = x.createRadialGradient(0, 3, 1, 0, 3, R * .95); q.addColorStop(0, c.point[0]); q.addColorStop(.45, c.point[0]); q.addColorStop(1, c.point[0] + '00'); x.globalAlpha = .85; x.fillStyle = q; x.fillRect(-R * 1.3, -R * 1.2, R * 2.6, R * 2.4); x.globalAlpha = 1; }
    if (banded(c)) { x.strokeStyle = m; x.lineWidth = 2.3; x.beginPath(); for (const a of [-5, 0, 5]) { x.moveTo(a, -h - 2); x.lineTo(a * .8, back ? h * .25 : -h * (a ? .5 : .42)); } for (const s of [-1, 1]) for (const y of [2, 6.5]) { x.moveTo(s * R * 1.1, y - 1); x.lineTo(s * R * (back ? .8 : .74), y); } x.stroke(); }
    if (!/none|toes|socks/.test(wh)) { x.fillStyle = W; const half = wh === 'half'; oval(x, 0, h * .78, R * (half ? .86 : wh === 'bib' ? .5 : .66), h * (half ? .72 : .5)); if (!back && (half || wh === 'blaze')) { x.beginPath(); x.moveTo(0, -h * .95); x.quadraticCurveTo(1.5, 0, 7, h * .6); x.lineTo(-7, h * .6); x.quadraticCurveTo(-1.5, 0, 0, -h * .95); x.fill(); } }
    else if (!point && !back) { x.fillStyle = W; x.globalAlpha = .2; oval(x, 0, h * .62, R * .45, h * .36); x.globalAlpha = 1; }
    if (back) return;
    const shut = S.blink, ex = R * .43, ey = 1.2, er = 4.5 + R * .03, dark = lum(point ? c.point[0] : c.base) < .34, night = dark ? '#0c0b10' : line;
    for (const s of [-1, 1]) { const a = s * ex; if (shut > .75) { x.strokeStyle = dark ? '#efe6da' : line; x.lineWidth = 1.7; x.beginPath(); x.arc(a, ey - 1.6, er * .8, .35, PI - .35); x.stroke(); continue; }
      x.save(); x.beginPath(); x.ellipse(a, ey, er, er * 1.04 * (1 - shut), 0, 0, TAU); x.strokeStyle = night; x.lineWidth = 1.3; x.stroke(); x.fillStyle = c.eyes[s < 0 ? 0 : 1][0]; x.fill(); x.clip();
      const X = a + S.x * 1.5, Y = ey + S.y * 1.3; x.fillStyle = '#17131a'; oval(x, X, Y, 3, 3.9); x.fillStyle = '#fff'; oval(x, X - 1.2, Y - 1.6, 1.3, 1.3); x.fillStyle = night; oval(x, a - s, ey - er * 1.42, er * 1.5, er * .72, s * .2); x.restore(); }
    const ny = ey + 5.6; x.fillStyle = c.nose; x.beginPath(); x.moveTo(-2.4, ny - 1.2); x.quadraticCurveTo(0, ny - 2, 2.4, ny - 1.2); x.quadraticCurveTo(.8, ny + 1.6, 0, ny + 1.5); x.quadraticCurveTo(-.8, ny + 1.6, -2.4, ny - 1.2); x.fill();
    x.strokeStyle = dark && (wh === 'none' || point) ? '#d9cfc4' : line; x.lineWidth = 1.1; x.globalAlpha = .75; x.beginPath(); x.moveTo(0, ny + 1.4); x.quadraticCurveTo(-.4, ny + 3.8, -3, ny + 3.2); x.moveTo(0, ny + 1.4); x.quadraticCurveTo(.4, ny + 3.8, 3, ny + 3.2); x.stroke(); x.globalAlpha = 1; }
};

/* ---------- the watercolor style, after watercolor.js ---------- */
const PAPER = '#fffaf1', rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }, blend = (a, b, k) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(mix(v, q[i], k)).toString(16).padStart(2, '0')).join(''); };
const wave = (t, s) => (sin(t * .9 + s) + .6 * sin(t * 2.3 + s * 1.7) + .35 * sin(t * 5.3 + s * 2.9)) / 1.95;
function curve(c, open) { const out = [], n = c.length, at = i => open ? c[cl(i, 0, n - 1)] : c[(i + n) % n]; for (let i = 0; i < (open ? n - 1 : n); i++) { const a = at(i - 1), b = at(i), d = at(i + 1), e = at(i + 2), k = Math.max(3, Math.ceil(H(d[0] - b[0], d[1] - b[1]) / 2.6)); for (let j = 0; j < k; j++) { const t = j / k, u = t * t, v = u * t; out.push([0, 1].map(m => .5 * (2 * b[m] + (d[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * d[m] - e[m]) * u + (3 * b[m] - a[m] - 3 * d[m] + e[m]) * v))); } } if (open) out.push(c[n - 1]); return out; }
const wob = (p, amp, s) => { let d = 0; const n = p.length; return p.map((q, i) => { const a = p[(i + n - 1) % n], b = p[(i + 1) % n]; if (i) d += H(q[0] - a[0], q[1] - a[1]); const l = H(b[0] - a[0], b[1] - a[1]) || 1, w = wave(d * .15, s) * amp * 1.5; return [q[0] + (b[1] - a[1]) / l * w, q[1] - (b[0] - a[0]) / l * w]; }); };
const blob = (x, y, rx, ry, a, s, amp) => { const n = Math.max(12, Math.round((rx + ry) * 1.1)), c = cos(a || 0), d = sin(a || 0); return Array.from({ length: n }, (_, i) => { const t = i / n * TAU, k = 1 + (amp || 0) * wave(t * 1.3 + 1, s || 1), u = cos(t) * rx * k, v = sin(t) * ry * k; return [x + u * c - v * d, y + u * d + v * c]; }); };
const brush = (p, w, end) => { const n = p.length, l = [], r = []; for (let i = 0; i < n; i++) { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], d = H(b[0] - a[0], b[1] - a[1]) || 1, t = i / (n - 1), k = w * (typeof end === 'function' ? end(t) : mix(1, end, t * t)), x = -(b[1] - a[1]) / d * k, y = (b[0] - a[0]) / d * k; l.push([p[i][0] + x, p[i][1] + y]); r.unshift([p[i][0] - x, p[i][1] - y]); } return l.concat(r); };
const path = (x, p) => { const n = p.length; x.beginPath(); x.moveTo((p[n - 1][0] + p[0][0]) / 2, (p[n - 1][1] + p[0][1]) / 2); for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; x.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } x.closePath(); };
const deep = c => lum(c) < .3 ? blend(c, '#1d1512', .55) : blend(c, '#5a2c1c', .5), warm = c => c === '#f7f1e6' ? PAPER : lum(c) < .3 ? blend(c, '#4a423c', .3) : blend(c, '#e8b37a', .06), markOf = c => lum(c.base) < .3 ? blend(c.mark, '#100c0c', .3) : blend(c.mark, '#6b3418', .12);
const wash = (x, p, c, a = 1) => { x.save(); path(x, p); x.globalAlpha = a; x.fillStyle = c; x.fill(); x.clip(); x.globalAlpha = a * (lum(c) > .9 ? .12 : .34); x.strokeStyle = deep(c); x.lineWidth = 2; x.stroke(); x.restore(); }; // paint gathers at the edge
const stroke = (x, p, w, end, c, a, s) => wash(x, wob(brush(curve(p, true), w, end), .5, s), c, a);
const water = {
  line: .8, shade: .16, soft: 1,
  ink: c => lum(c.base) < .3 && c.white !== 'half' ? '#4a2c26' : blend(blend('#93503c', c.line, .3), c.base, .18), whisker: c => lum(c.pattern === 'pointed' ? c.point[0] : c.base) < .34 ? '#cdbcae' : '#94705f', tuft: c => /none|toes|socks/.test(c.white) ? warm(c.base) : PAPER, whiskers: [[-.8, -3], [1.2, .2], [3, 3]],
  shapes(c) { const R = c.headR * 1.19, Y = R * .87, q = c.fluff * .05, [e0, fold] = c.ear, eh = 7.5 + (e0 - 8) * .36, flip = (s, p) => p.map(([a, b]) => [s * a, b]);
    const face = wob(curve([[0, -Y], [R * .55, -Y * .9], [R * (.98 + q), -Y * .34], [R * (1.08 + q), Y * .24], [R * .78, Y * .78], [R * .3, Y * .99], [-R * .3, Y * .99], [-R * .78, Y * .78], [-R * (1.08 + q), Y * .24], [-R * (.98 + q), -Y * .34], [-R * .55, -Y * .9]]), .16 + c.fluff * .5, 2.2);
    const ear = s => flip(s, curve(fold === 1 ? [[R * .28, -Y * .84], [R * .52, -Y * 1.13], [R * .86, -Y * .84], [R * .84, -Y * .5], [R * .56, -Y * .72]] : [[R * .26, -Y * .82], [R * .46, -Y * .9 - eh * .62], [R * .66 + fold * 8, -Y * .8 - eh], [R * .8 + fold * 3, -Y * .72 - eh * .4], [R * .93, -Y * .42], [R * .6, -Y * .5]]));
    const m = [R * .62, -Y * .74 - eh * .16], k = c.fluff * 2.4 + .6, w = R * 1.06;
    return { R, h: Y, w, face, ear, inner: s => ear(s).map(([a, b]) => [mix(s * m[0], a, .56), mix(m[1], b, .56)]), cheek: s => flip(s, [[w * .45, Y * .1], [w * .9, Y * .1], [w + k, Y * .5], [w * .86, Y * .52], [w + k * .1, Y * .82], [w * .45, Y * .8]]), fold: fold === 1, tip: [R * .66 + fold * 8, -Y * .8 - eh] }; },
  ear(x, c, s) { const p = c.pattern, hs = water.shapes(c); x.fillStyle = p === 'smoke' ? blend(warm(c.base), markOf(c), .6) : warm(p === 'pointed' ? c.point[0] : p === 'calico' ? (s === c.facePatch[0] ? c.dark[0] : c.orange[0]) : p === 'patched' && s === c.facePatch[0] ? c.second[0] : p === 'tortoiseshell' && s > 0 ? c.orange[0] : c.base); x.fillRect(-60, -60, 120, 120); if (!hs.fold) wash(x, hs.inner(s), '#eda59b', .8); },
  body(x, c, len, th, side) {
    const p = c.pattern, wh = c.white, base = warm(c.base), mark = markOf(c), sd = c.genes.seed % 97 + (side < 0 ? 5 : 0), P = (u, v) => [u * len, v * th]; x.lineJoin = x.lineCap = 'round'; x.fillStyle = base; x.fillRect(U0 * len, V0 * th, (U1 - U0) * len, (V1 - V0) * th);
    if (p === 'tabby') c.stripes.forEach(([u, d, wd, s], i) => { const e = -1.15 + 1.15 * d * 1.5; stroke(x, [P(u, -1.5), P(u, -1), P(u + s * .4 + .015, -.7), P(u + s * .6 - .01, e)], wd * .82, .3, mark, .86, i + 3); if (i % 2 === 0) stroke(x, [P(u + s * .5 - .015, e + .28), P(u + s * .5 - .035, e + .72)], wd * .5, .4, mark, .74, i + 40); });
    if (p === 'marbled') { stroke(x, [P(-.1, -.62), P(.3, -.8), P(.62, -.62), P(1.2, -.7)], 2.5, .6, mark, .84, sd); stroke(x, [P(.2, .1), P(.26, -.36), P(.44, -.36), P(.5, .06), P(.38, .36), P(.28, .14)], 2.2, .5, mark, .84, sd + 3); stroke(x, [P(.72, -.4), P(.68, .1), P(.76, .55)], 2.6, .4, mark, .82, sd + 5); }
    if (p === 'spotted') c.spots.forEach(([u, v, r], i) => wash(x, blob(...P(u, v), r * 1.45, r * 1.05, .5, i + sd, .16), mark, .85));
    if (p === 'calico' || p === 'patched') { c.patch.forEach(([u, v, r, n, a], i) => wash(x, blob(...P(u * .94, v * .8), r * .92, r * .74, a * 2, i + 4, .15), warm(p === 'patched' ? c.second[0] : n % 2 ? c.dark[0] : c.orange[0]), .95)); if (side < 0) { const [u, , r, n, a] = c.patch[1]; wash(x, blob(...P(1 - u * .8, .25), r * .6, r * .45, a, 9, .15), warm(p === 'patched' ? c.second[0] : n % 2 ? c.orange[0] : c.dark[0]), .95); } }
    if (p === 'tortoiseshell') c.fleck.forEach(([u, v, r], i) => wash(x, blob(...P(side < 0 && v > -.5 ? (u * 1.7 + .31) % 1 : u, v), r * 1.35, r * .85, u * 6, i, .22), warm(c.orange[0]), .88));
    if (p === 'smoke') wash(x, blob(...P(.45, -.95), len * .8, th * 1.1, 0, 3, .08), mark, .5);
    if (p === 'pointed') { const q = x.createLinearGradient(0, 0, len * .45, 0), k = warm(c.point[0]); q.addColorStop(0, k); q.addColorStop(1, k + '00'); x.globalAlpha = .4; x.fillStyle = q; x.fillRect(U0 * len, V0 * th, len, th * 3); x.globalAlpha = 1; }
    if (!/none|toes|socks/.test(wh) && p !== 'calico') { const big = wh === 'half', bib = wh === 'bib' || wh === 'blaze'; if (!bib) wash(x, blob(...P(.6, big ? .92 : 1.15), len * .5, th * (big ? .92 : .7), 0, 5, .09), PAPER); wash(x, blob(...P(1.06, .5), len * .28, th * (bib ? .85 : 1), 0, 7, .1), PAPER); } },
  strip(x, c, w, row) {
    const p = c.pattern, wh = c.white, k = w / LEGH, base = warm(c.base), mark = markOf(c), point = p === 'pointed', sock = { toes: 7, socks: 13, tuxedo: 10, half: 18, blaze: 7 }[wh] || 0, bar = (a, b, y, col, al) => { x.globalAlpha = al; x.fillStyle = col; x.fillRect(a, y, b - a, row); x.fillStyle = deep(col); x.globalAlpha = al * .3; x.fillRect(a, y, 2, row); x.fillRect(b - 2, y, 2, row); x.globalAlpha = 1; };
    for (let i = 0; i < 4; i++) { const y = i * row; x.fillStyle = point ? warm(c.point[0]) : base; x.fillRect(0, y, w, row); if (banded(c)) for (const h of [12, 17.5]) bar((h - 1) * k, (h + 1.6) * k, y, mark, .78); if (p === 'tortoiseshell' && i % 2) bar(10 * k, 18 * k, y, warm(c.orange[0]), .88); if (sock && (c.sock[i] || wh !== 'socks')) bar(-9, sock * k, y, PAPER, 1); }
    const y = 4 * row; x.fillStyle = point ? warm(c.point[0]) : p === 'calico' ? warm(c.dark[0]) : p === 'patched' ? warm(c.second[0]) : p === 'smoke' ? blend(base, mark, .6) : base; x.fillRect(0, y, w, row);
    if (banded(c) && c.tail[0] > 20) { for (let i = .2; i < .82; i += .15) bar(w * (i - .035), w * (i + .035), y, mark, .84); bar(w * .92, w + 9, y, mark, .84); } if (p === 'tortoiseshell') { bar(w * .24, w * .37, y, warm(c.orange[0]), .9); bar(w * .62, w * .74, y, warm(c.orange[0]), .9); } if (c.tip && !point && wh !== 'none') bar(w * .84, w + 9, y, PAPER, 1); },
  head(x, c, back, S) {
    const { R, h } = water.shapes(c), p = c.pattern, wh = c.white, base = warm(c.base), mark = markOf(c), point = p === 'pointed', sd = c.genes.seed % 97; x.lineCap = x.lineJoin = 'round'; x.fillStyle = base; x.fillRect(-40, -50, 80, 100);
    if (p === 'calico' || p === 'patched') { const [s, r, both] = c.facePatch; wash(x, blob(s * R * .6, -h * .5, r * 1.2, r * 1.05, s * .5, sd, .13), warm(p === 'patched' ? c.second[0] : c.dark[0]), .95); if (both && p === 'calico') wash(x, blob(-s * R * .62, -h * .55, r * 1.1, r, 0, sd + 1, .13), warm(c.orange[0]), .95); }
    if (p === 'tortoiseshell') c.headFleck.forEach(([a, b, r], i) => wash(x, blob(a * R * (back ? -1 : 1), b * h, r * 1.4, r, a * 3, i, .2), warm(c.orange[0]), .88));
    if (p === 'smoke') wash(x, blob(0, -h * .5, R * 1.3, h * (back ? 2 : .8), 0, 2, .06), mark, .45);
    if (point && !back) { const q = x.createRadialGradient(0, 3, 1, 0, 3, R * .92), k = warm(c.point[0]); q.addColorStop(0, k); q.addColorStop(.4, k); q.addColorStop(1, k + '00'); x.globalAlpha = .72; x.fillStyle = q; x.fillRect(-R * 1.4, -R * 1.4, R * 2.8, R * 2.8); x.globalAlpha = 1; }
    if (banded(c)) { [[-5.6, .5], [0, .42], [5.6, .5]].forEach(([a, e], i) => stroke(x, [[a, -h - 1], [a * .84, back ? h * .2 : -h * e]], 1.35, .5, mark, .85, i)); for (const s of [-1, 1]) for (const y of [1.5, 6.6]) stroke(x, [[s * R * 1.12, y - 1.6], [s * R * (back ? .85 : .74), y]], 1.15, .35, mark, .76, y); }
    if (!/none|toes|socks/.test(wh)) { const b = wh === 'half'; wash(x, blob(0, h * .74, R * (b ? .92 : wh === 'bib' ? .56 : .74), h * (b ? .6 : .46), 0, sd, .09), PAPER); if (!back && (b || wh === 'blaze')) { x.save(); x.shadowColor = PAPER; wash(x, wob(curve([[0, -h], [2, -h * .4], [4.8, h * .4], [-4.8, h * .4], [-2, -h * .4]]), .4, sd), PAPER); x.restore(); } }
    else if (!point && !back && lum(base) < .82) { x.globalAlpha = .26; x.fillStyle = PAPER; path(x, blob(0, h * .6, R * .5, h * .4, 0, 3, .1)); x.fill(); x.globalAlpha = 1; }
    if (back) return;
    const dark = lum(point ? c.point[0] : c.base) < .34, ex = R * .42, ey = .4, r = 1 + (R - 17) * .02, k = 1 - S.blink * .9;
    for (const s of [-1, 1]) { const a = s * R * .58, q = x.createRadialGradient(a, 7.2, .5, a, 7.2, 5.4); q.addColorStop(0, dark && wh === 'none' ? 'rgba(226,120,110,.4)' : 'rgba(240,128,120,.6)'); q.addColorStop(1, 'rgba(240,128,120,0)'); x.fillStyle = q; x.fillRect(a - 6, 1, 12, 12); }
    for (const s of [-1, 1]) { const a = s * ex; if (S.blink > .75) { stroke(x, [[a - 4.1, ey - .2], [a, ey + 2.2], [a + 4.1, ey - .2]], .85, v => .35 + .75 * sin(PI * v), dark ? '#f1dcc6' : '#4a2c26', .95, 1); continue; }
      const e = curve([[-3.9, .5], [-2.4, -2.5], [.5, -3.2], [3.1, -1.9], [3.9, .7], [1.8, 3], [-1.7, 3]].map(([m, n]) => [a + m * s * r, ey + n * k * r])); if (dark) { path(x, e); x.strokeStyle = '#e9d9b8'; x.globalAlpha = .4; x.lineWidth = 1.5; x.stroke(); x.globalAlpha = 1; } wash(x, e, blend(c.eyes[s < 0 ? 0 : 1][0], '#fff3b0', .16));
      x.save(); path(x, e); x.clip(); const X = a + S.x * 1.5, Y = ey + S.y; x.fillStyle = '#231a18'; oval(x, X, Y, 1.75, 2.75); x.fillStyle = '#fffdf5'; oval(x, X - .8, Y - 1.3, .75, .75); x.restore();
      stroke(x, [[a - 3.9 * s, ey + .5 * k], [a - 2.3 * s, ey - 2.6 * k], [a + .5 * s, ey - 3.3 * k], [a + 3.4 * s, ey - 1.7 * k]], .6, v => .55 + .6 * sin(PI * v), dark ? '#120d0c' : '#3a231d', .95, 2); }
    const y = ey + 6; wash(x, curve([[-1.9, y - 1], [0, y - 1.5], [1.9, y - 1], [.3, y + 1], [-.3, y + 1]]), lum(c.nose) < .35 ? '#a8564e' : '#dd6f68'); x.strokeStyle = dark && wh === 'none' ? '#ecd8c6' : '#6f3b30'; x.lineWidth = .85; x.globalAlpha = .85; x.beginPath(); x.moveTo(0, y + 1); x.lineTo(0, y + 2.4); x.moveTo(-1.7, y + 3.1); x.quadraticCurveTo(-.5, y + 3.4, 0, y + 2.4); x.quadraticCurveTo(.5, y + 3.4, 1.7, y + 3.1); x.stroke(); x.globalAlpha = 1; }
};


/* the outlines of the face, ears and cheeks, as cat.js has them, with the face in the middle (y is down) */
function shapes(c) { // {R, w, h: size of the face; face, ear, inner, cheek: outlines}
  const R = c.headR, h = R * .86, w = R * (1.06 + c.fluff * .05), [eh, fold] = c.ear, bez = (p, n) => Array.from({ length: n }, (_, i) => { const t = i / n, v = 1 - t; return p.length === 4 ? [0, 1].map(k => v * v * v * p[0][k] + 3 * v * v * t * p[1][k] + 3 * v * t * t * p[2][k] + t * t * t * p[3][k]) : [0, 1].map(k => v * v * p[0][k] + 2 * v * t * p[1][k] + t * t * p[2][k]); });
  const face = [...bez([[0, -h], [w * .72, -h], [w, -h * .42], [w, h * .12]], 14), ...bez([[w, h * .12], [w, h * .72], [w * .5, h], [0, h]], 14), ...bez([[0, h], [-w * .5, h], [-w, h * .72], [-w, h * .12]], 14), ...bez([[-w, h * .12], [-w, -h * .42], [-w * .72, -h], [0, -h]], 14)];
  const y = -h * .55, flip = (s, q) => q.map(([a, b]) => [s * a, b]), X = R * .62;
  const ear = s => flip(s, fold === 1 ? [...bez([[X - 7, y - 6], [X + 2, y - 12], [X + 8, y - 1]], 7), ...bez([[X + 8, y - 1], [X + 7, y + 4], [X + 1, y - 1]], 6), ...bez([[X + 1, y - 1], [X - 3, y - 4], [X - 7, y - 6]], 4)]
    : [...bez([[X - R * .5, y - 2], [X - 1, y - eh * .8], [X + 3 + fold * 22, y - eh]], 9), ...bez([[X + 3 + fold * 22, y - eh], [X + R * .42 + fold * 8, y - eh * .45], [X + R * .4, y + 5]], 9), ...bez([[X + R * .4, y + 5], [X, y + 5], [X - R * .5, y - 2]], 6)]);
  const inner = s => flip(s, [...bez([[X - R * .24, y - 3], [X, y - eh * .6], [X + 3 + fold * 20, y - eh * .8]], 8), ...bez([[X + 3 + fold * 20, y - eh * .8], [X + R * .3, y - eh * .35], [X + R * .26, y + 1]], 8)]);
  const k = c.fluff * 4 + 1, cheek = s => flip(s, [[w * .45, h * .1], [w * .9, h * .02], [w + k, h * .5], [w * .88, h * .5], [w + k * .4, h * .86], [w * .45, h * .8]]);
  return { face, ear, inner, cheek, fold: fold === 1, tip: [X + 3 + fold * 22, y - eh], R, w, h };
}
Object.assign(ink, { shapes, soft: 0, ink: c => c.line, whisker: c => lum(c.pattern === 'pointed' ? c.point[0] : c.base) < .34 ? '#cfc8bd' : c.line, tuft: c => /none|toes|socks/.test(c.white) ? c.base : W, whiskers: [[-.5, -1.5], [1.6, 1.8]] });
const styles = { ink, water };

/* ---------- where the bones go: units, facing +x, y up, z to its right-hand side as drawn ---------- */
function bones(c, pose, t, step) {
  const L = c.leg, f = c.fat, fl = c.fluff, rh = 12.5 + f * 4 + fl * 1.5, rc = 11.5 + f * 3 + fl * 1.5, br = sin(t * 2.1) * .5, wag = sin(t * 1.7), wag2 = sin(t * 1.7 - 1), T = c.tail[0], Y = L + rh - 4, lw = 5.6 + f * 1.1, le = 4.3 + f * .4, bob = T < 20;
  const o = { P: [], haunch: 0, low: 0, shut: 0, tuft: 1, pitch: 0, yaw: 0, floor: 0 }, P = o.P; // P: [x, y, z, r, x, y, z, r]
  const body = (h, m, q) => { P[0] = [...h, ...m]; P[1] = [...m, ...q]; o.hip = h; o.chest = q; };
  const mid = (h, q, back, belly, z = 0) => [(h[0] + q[0]) / 2, (h[1] + q[1]) / 2 + (back - belly) / 2, z, (h[3] + q[3]) / 2 + (back + belly) / 2 - .6];
  const limb = (i, a, b, e, w0, foot = 0, r = le) => { const m = [0, 1, 2].map(k => .25 * a[k] + .5 * b[k] + .25 * e[k]), wm = mix(w0, r, .6); P[3 + i * 3] = [...a, w0, ...m, wm]; P[4 + i * 3] = [...m, wm, ...e, r]; const u = cos(foot), v = sin(foot); P[5 + i * 3] = [e[0] + .2 * u, e[1] + .2 * v, e[2], 4.1, e[0] + 4.4 * u, e[1] + 4.4 * v, e[2], 4]; };
  const zh = rh * .5, zf = rc * .46, up = (x, y, k) => bob ? [[x, y, 0], [x - 5, y + 3, 0], [x - 9, y + 6, wag * .6], [x - 12, y + 8, wag]] : [[x, y, 0], [x - T * .42, y - 6, 0], [x - T * .5, y + T * .5 * k, wag * 3], [x - T * (.38 + c.tailUp * .13), y + T * .85 * k, wag * 6 + wag2 * 3]];
  if (pose === 'walk' || pose === 'stand') {
    const w = pose === 'walk', b = w ? sin(step * TAU * 2) * 1.1 : 0, h = [-21, Y - b, 0, rh], q = [19, Y + .5 + b, 0, rc]; body(h, mid(h, q, 0, f * 4 + 1), q);
    [[-20, h[1] - 3, zh, 0, 1], [22, q[1] - 3, zf, .75, 0], [-20, h[1] - 3, -zh, .5, 1], [22, q[1] - 3, -zf, .25, 0]].forEach(([x, y, z, ph, back], i) => { const u = ((step + ph) % 1 + 1) % 1, S = 15.5; let dx = 0, lift = 0; if (w) { if (u < .6) dx = mix(S, -S, u / .6); else { const v = (u - .6) / .4; dx = mix(-S, S, v * v * (3 - 2 * v)); lift = sin(v * PI) * 6; } }
      limb(i, [x, y, z], [x + (back ? -5 : 3) + dx * .35 + lift * .5, y * .5 + 3, z], [x + dx, 4 + lift, z * .92], back ? lw + 1.6 : lw, lift ? -.25 : 0); });
    o.head = [33, Y + 17 + b * .5 + (w ? 0 : br * .5), 0]; o.pitch = w ? -.02 : 0; o.tail = up(-31, Y + 3, 1); }
  else if (pose === 'jump' || pose === 'fall') {
    const j = pose === 'jump', h = [-19, Y + (j ? -7 : 7), 0, rh], q = [19, Y + (j ? 8 : -7), 0, rc]; body(h, mid(h, q, 2, 0), q);
    const k = (i, a, dx, dy, back, z) => limb(i, [a[0], a[1] - 3, z], [a[0] + dx * .35 + (back ? 3 : 0), a[1] - 9 - dy * .3, z], [a[0] + dx, a[1] - dy, z * .9], back ? lw + 1.6 : lw, j ? (back ? -.9 : .4) : -.7);
    if (j) { k(0, h, -25, 13, 1, zh); k(1, q, 21, 9, 0, zf); k(2, h, -19, 17, 1, -zh); k(3, q, 26, 3, 0, -zf); } else { k(0, h, -21, 11, 1, zh); k(1, q, 13, 23, 0, zf); k(2, h, -15, 15, 1, -zh); k(3, q, 20, 19, 0, -zf); }
    o.head = [34, q[1] + 15, 0]; o.pitch = j ? .16 : -.14; o.tail = up(-29, h[1] + 4, j ? .25 : 1.1); }
  else if (pose === 'sit' || pose === 'wash') {
    const w = pose === 'wash', lick = w ? sin(t * 5) : 0, h = [-8, rh + 4.5, 0, rh + 3.4], q = [8, rh + 25 + L * .2 - br * .3, 0, rc]; body(h, mid(h, q, 1, 0), q); const cx = q[0], hy = q[1] + rc + 6 - br * .5 - (w ? 5 + lick : 0);
    for (const s of [1, -1]) { const i = s > 0 ? 0 : 2, z = s * rh * .56; P[3 + i * 3] = [-9, rh * .82 + 2, z, rh * .74, -2, rh * .8 + 1, z * 1.05, rh * .66]; P[4 + i * 3] = [-6, 5.5, z * 1.15, 5, 1, 4.6, z * 1.2, 4.6]; P[5 + i * 3] = [0, 4.2, z * 1.2, 4.2, 9, 4.1, z * 1.12, 4.1];
      if (w && s > 0) limb(1, [cx + 2, q[1] - 6, zf], [cx + 21, q[1] - 18, zf + 3], [cx + 19 + lick, hy - c.headR * .82 + lick * 2, 4], lw, 1.1); else limb(i + 1, [cx + 1, q[1] - 7, s * zf], [cx + 6, 17, s * 7], [cx + 5, 4, s * 6.6], lw); }
    o.haunch = 1; o.head = [cx + 7, hy, 0]; o.shut = w; o.pitch = w ? -.2 : 0; o.floor = 1; const lift = wag > .3 ? (wag - .3) * 9 : 0;
    o.tail = bob ? [[-22, 8, 0], [-27, 7, 0], [-31, 7, wag], [-33, 9, wag * 2]] : [[-20, 9, 0], [-24 - T * .32, 1, 1], [-20 - T * .55, 5, 10], [-10 - T * .5, 6 + lift, 20 + wag2 * 2]]; }
  else if (pose === 'loaf') {
    const g = 25 + f * 5 + fl * 2, h = [-15, g * .5 + .5, 0, g * .5], q = [12, g * .5, 0, g * .5 - 1]; body(h, mid(h, q, 2 - br * .5, 0), q);
    for (const s of [1, -1]) { const i = s > 0 ? 0 : 2, z = s * g * .3; P[3 + i * 3] = [-17, g * .36, z, g * .34, -10, g * .35, z * 1.08, g * .31]; P[4 + i * 3] = [-10, 5, z * 1.2, 4.6, -4, 4.4, z * 1.3, 4.2]; P[5 + i * 3] = [-6, 4, z * 1.4, 3.9, 0, 3.9, z * 1.4, 3.8];
      P[6 + i * 3] = [12, g * .34, s * g * .26, g * .25, 17, 7, s * 7, 6]; P[7 + i * 3] = [16, 5, s * 7, 4.6, 21, 4.2, s * 6, 4.2]; P[8 + i * 3] = [20, 4, s * 5.6, 4, 26, 3.9, s * 4.6, 3.9]; }
    o.haunch = o.low = 1; o.head = [25, g + 6 - br * .7, 0]; o.tuft = 0; o.floor = 1; const z = g * .5 + 5;
    o.tail = bob ? [[-27, 6, 0], [-31, 5, 0], [-34, 5, 1], [-37, 6, 2]] : [[-27, 6, 2], [-40, 2, z * 1.1], [-14, 2, z * 1.35], [-22 + T * .52, 4.5 + (wag > .5 ? (wag - .5) * 5 : 0), z]]; }
  else { // asleep, curled up on its left side
    const b = sin(t * 1.15), g = 27 + f * 6 + fl * 3, h = [-10, g * .5, 0, g * .5], q = [10, g * .5 - 1.5, 2, g * .5 - 2.5]; body(h, mid(h, q, 1.5 - b * .9, 0, -5), q);
    for (const s of [1, -1]) { const i = s > 0 ? 0 : 2; P[3 + i * 3] = s > 0 ? [-13, g * .37, 6, g * .38, -5, g * .32, 11, g * .3] : [-10, g * .4, -5, g * .35, -6, g * .36, -4, g * .33]; P[4 + i * 3] = s > 0 ? [-4, 5.5, 14, 5, 3, 4.4, 17, 4.3] : [-4, 7, 0, 5, 2, 6, 2, 5]; P[5 + i * 3] = s > 0 ? [1, 4.1, 17, 4, 7, 4, 17, 3.9] : [0, 6, 2, 4, 4, 6, 3, 4];
      P[6 + i * 3] = [10, g * .3, s > 0 ? 6 : 0, g * .22, 13, 6, 9, 5]; P[7 + i * 3] = [12, 5, s > 0 ? 12 : 5, 4.6, 13, 4.2, s > 0 ? 17 : 12, 4.2]; P[8 + i * 3] = [13, 4, s > 0 ? 17 : 11, 4, 16, 4, s > 0 ? 21 : 14, 3.9]; }
    o.haunch = o.low = o.shut = 1; o.head = [21, 14.6 - b * .3, 10]; o.yaw = -.95; o.pitch = -.16; o.tuft = 0; o.floor = 1;
    o.tail = bob ? [[-26, 7, 2], [-30, 5, 4], [-33, 5, 6], [-35, 6, 7]] : [[-24, 8, 2], [-40, 3, 20], [-16, 3, 34], [Math.min(17, -28 + T * .8), 4.5, 27]]; }
  const n = o.head, q = o.chest; P[2] = [q[0] + 1, q[1] + 2, q[2], q[3] * .72, n[0] - 5 * cos(o.yaw), n[1] - 4, n[2] + 5 * sin(o.yaw), c.headR * .6];
  return o;
}

/* ---------- skin ---------- */
const BODY = `uniform vec4 uA[${N}],uB[${N}],uTail[4];uniform float uBd[${N}],uTw,uTf,uFloor,uTuft;attribute vec4 aD;attribute float aP;varying vec3 vP;varying vec3 vL;varying float vBody,vTail;float sf=1.;
void skin(inout vec3 p,out vec3 g,out float bw){float best=0.;for(int k=0;k<4;k++){float s=0.;bw=0.;best=0.;g=vec3(0.);for(int i=0;i<${N};i++){vec3 a=uA[i].xyz,ab=uB[i].xyz-a;float t=clamp(dot(p-a,ab)/max(dot(ab,ab),1e-3),0.,1.);vec3 q=p-a-ab*t;float l=length(q),w=exp(clamp((mix(uA[i].w,uB[i].w,t)-l)/1.5,-30.,30.));s+=w;g+=w*q/max(l,1e-3);bw+=w*uBd[i];if(i>2&&w>best){best=w;int leg=(i-3)/3;vec3 f=uB[4+leg*3].xyz,kn=uA[4+leg*3].xyz-f;vL=vec3(float(leg),4.+dot(p-f,normalize(kn+vec3(0.,1e-3,0.))),0.);}}
 float d=-1.5*log(s);g=normalize(g+vec3(0.,1e-5,0.));bw/=s;if(k==0)sf=smoothstep(-9.,-4.,d);if(k<3)p-=d*g*smoothstep(-13.,-7.,d);}}
void frame(vec3 y,out vec3 x,out vec3 z){x=normalize(cross(y,abs(y.z)<.9?vec3(0.,0.,1.):vec3(1.,0.,0.)));z=cross(x,y);}
void build(out vec3 p,out vec3 n){vec3 x,z;vL=vec3(0.,40.,0.);vBody=1.;vTail=-1.;
 if(aP<14.5){int i=int(aP+.5);vec3 a=uA[i].xyz,b=uB[i].xyz,y=b-a;float l=length(y);y=l<.01?vec3(1.,0.,0.):y/l;frame(y,x,z);n=x*aD.x+y*aD.y+z*aD.z;p=mix(a,b,aD.w)+n*mix(uA[i].w,uB[i].w,aD.w);skin(p,n,vBody);}
 else if(aP<15.5){float u=aD.w,v=1.-u;vec3 c=v*v*v*uTail[0].xyz+3.*v*v*u*uTail[1].xyz+3.*v*u*u*uTail[2].xyz+u*u*u*uTail[3].xyz,y=normalize(v*v*(uTail[1].xyz-uTail[0].xyz)+2.*u*v*(uTail[2].xyz-uTail[1].xyz)+u*u*(uTail[3].xyz-uTail[2].xyz)+vec3(1e-4));float r=uTw*mix(1.-u*.25,.55+.75*sin(3.14159*min(1.,.12+u*.86)),uTf);if(uFloor>.0)c.y=max(c.y,(r+.3)*uFloor);frame(y,x,z);n=x*aD.x+y*aD.y+z*aD.z;p=c+n*r;vTail=u;}
 else{float k=aP-16.,sd=mod(k,5.)-2.,rw=floor(k/5.);vec3 c=uB[1].xyz,f=normalize(c-uA[1].xyz+vec3(20.,0.,0.));float b=sd*.42+(rw-.5)*.3,a=.25-rw*.62-abs(sd)*.12;vec3 e=vec3(cos(a)*cos(b),sin(a),cos(a)*sin(b)),tp=normalize(e+vec3(0.,-.55,0.));float R=uB[1].w;vec3 p0=c+e*R*.62,p1=c+tp*(R+3.5+3.*uTuft)+vec3(0.,-2.5,0.),y=normalize(p1-p0);frame(y,x,z);p=mix(p0,p1,aD.w)+(x*aD.x+z*aD.z)*4.6*(1.-aD.w);n=normalize(mix(e,x*aD.x+z*aD.z,.35));if(uTuft<.01)p=c;vTail=-2.;}}`;
const SHADE = `uniform vec3 uLine,uTint;uniform float uShade,uSoft;uniform sampler2D uNoise;varying vec3 vQ;
vec3 drawn(vec3 c,vec3 n,vec3 w){vec3 l=normalize(vec3(0.,1.15,0.)+uSun*vec3(.8,.5,.8)+normalize(uCam-w)*.55);float k=dot(n,l);c=mix(mix(c,uLine,uShade),c,smoothstep(.0,.09,k));c=mix(c,uLine,uShade*.55*smoothstep(-.2,-.75,n.y));if(uSoft>.5){vec3 m=n*n;vec4 a=texture2D(uNoise,vQ.zy/105.)*m.x+texture2D(uNoise,vQ.xz/105.)*m.y+texture2D(uNoise,vQ.xy/105.)*m.z;float v=(a.r-.5)*1.1+(a.g-.5)*.4,b=dot(c,vec3(.3,.6,.1));c=v<0.?mix(c,vec3(.061,.023,.021),min(-v*.55,.4)):mix(c,vec3(1.,.92,.79),min(v*mix(.25,.75,smoothstep(.02,.3,b)),.45));float e=1.-max(dot(n,normalize(uCam-w)),0.);c=mix(c,c*vec3(.62,.42,.36),.55*e*e*e);}return c*uTint;}
float dry(vec3 p){float t=p.x*.42+p.y*.36+p.z*.39;return (sin(t*.9+1.)+.6*sin(t*2.3+p.y*.1)+.35*sin(t*5.3+2.9))/1.95;}`;
const OUT = `vec3 near=gl_FragColor.rgb;gl_FragColor.rgb=airy(near,vW);
#ifdef TONE_MAPPING
vec3 far=toneMapping(gl_FragColor.rgb);gl_FragColor.rgb=mix(near,far,1.-exp(-max(length(vW-uCam)-10.,0.)*.03));
#endif
#include <encodings_fragment>
`;

root.Cat3D = function (T, sh) {
  const V3 = T.Vector3, group = new T.Group(), headG = new T.Group(), low = sh.small ? .7 : 1; headG.rotation.order = 'YZX';
  const lin = h => new T.Color(h).convertSRGBToLinear(), tex = (w, h, mips) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = mips ? 4 : 1; if (!mips) { t.generateMipmaps = false; t.minFilter = T.LinearFilter; } t.x = c.getContext('2d'); return t; };
  const BT = tex(1024, 1024, 1), ST = tex(256, 80), HTx = tex(1024, 768, 1);
  const U = { ...sh.uniforms, uA: { value: Array.from({ length: N }, () => new T.Vector4()) }, uB: { value: Array.from({ length: N }, () => new T.Vector4()) }, uTail: { value: Array.from({ length: 4 }, () => new T.Vector4()) }, uBd: { value: Array(N).fill(0) }, uTw: { value: 4 }, uTf: { value: 0 }, uFloor: { value: 0 }, uTuft: { value: 0 }, uBT: { value: BT }, uST: { value: ST }, uHT: { value: HTx }, uF: { value: new T.Vector4() }, uG: { value: new T.Vector4() }, uTuftC: { value: new T.Color() }, uLine: { value: new T.Color() }, uTint: { value: new T.Color(1, 1, 1) }, uSoft: { value: 0 }, uShade: { value: .2 }, uW: { value: 1.3 }, uS: { value: 1 } };
  const line = `uniform float uW,uS,uSoft;void put(vec3 p,vec3 n){vQ=p;vec4 w=modelMatrix*vec4(p,1.);float d=length(uCam-w.xyz)/uS;p+=n*mix(-4.,max(d*.0011,uW*(1.+uSoft*.45*sin(p.x*.38+p.y*.33+p.z*.35))),sf);w=modelMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;vec3 e=w.xyz-uCam;w.xyz+=normalize(e)*uS*4.;vec4 q=projectionMatrix*viewMatrix*w;gl_Position.z=q.z/q.w*gl_Position.w;}`;
  const flat = `void put(vec3 p,vec3 n){vQ=p;vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, com = 'varying vec3 vW,vN;', both = 'varying vec3 vQ;';
  const make = (vert, main, frag, hull) => new T.ShaderMaterial({ uniforms: U, side: hull ? T.BackSide : T.FrontSide, vertexShader: 'uniform vec3 uCam;' + com + both + vert + (hull ? line : flat) + `void main(){vec3 p,n;${main}vN=normalize(mat3(modelMatrix)*n);put(p,n);}`, fragmentShader: com + sh.airy + SHADE + (hull ? `void main(){if(uSoft>.5&&dry(vQ)<-.5)discard;gl_FragColor=vec4(uLine*uTint,1.);${OUT}}` : frag) });
  const bodyF = `uniform sampler2D uBT,uST;uniform vec4 uF,uG;uniform vec3 uTuftC;varying vec3 vP,vL;varying float vBody,vTail;void main(){vec3 c;if(vTail<-1.5)c=uTuftC;else if(vTail>-.5)c=texture2D(uST,vec2(vTail,.1)).rgb;else{vec2 q=vP.xy-uF.xy;vec2 uv=vec2(dot(q,uF.zw)/uG.x,-dot(q,vec2(-uF.w,uF.z))/uG.y);uv=clamp((uv-vec2(${U0.toFixed(2)},${V0.toFixed(2)}))/vec2(${(U1 - U0).toFixed(2)},${(V1 - V0).toFixed(2)}),.004,.996);vec3 a=texture2D(uBT,vec2(uv.x,1.-uv.y*.5)).rgb,b=texture2D(uBT,vec2(uv.x,.5-uv.y*.5)).rgb;a=mix(b,a,step(uG.z,vP.z));vec3 l=texture2D(uST,vec2(clamp(vL.y/${LEGH}.,.003,.997),.9-.2*floor(vL.x+.5))).rgb;c=mix(l,a,smoothstep(.38,.62,vBody));}gl_FragColor=vec4(drawn(c,normalize(vN),vW),1.);${OUT}}`;
  const bodyV = 'build(p,n);vP=p;', headF = `uniform sampler2D uHT;varying vec2 vU;void main(){gl_FragColor=vec4(drawn(texture2D(uHT,vU).rgb,normalize(vN),vW),1.);${OUT}}`, headV = 'varying vec2 vU;', headM = 'p=position;n=normal;vU=uv;';
  const M = { body: make(BODY, bodyV, bodyF), bodyL: make(BODY, bodyV, '', 1), head: make(headV, headM, headF), headL: make(headV + 'float sf=1.;', headM, '', 1), ink: make('', 'p=position;n=normal;', `void main(){gl_FragColor=vec4(uLine*uTint,1.);${OUT}}`) };
  const whisk = M.ink.clone(); whisk.uniforms = { ...U, uLine: { value: new T.Color() } }; whisk.side = T.DoubleSide;
  // the skin's points: a ball for each bone, a tube for the tail, and tufts for the chest
  const bodyGeo = (() => { const D = [], P = [], I = [];
    const ball = (part, nu, nv, span) => { const b = D.length / 4, rows = []; for (let i = 0; i <= nv; i++) rows.push([PI * i / nv * .5, 0]); for (let i = 1; i < span; i++) rows.push([PI / 2, i / span]); for (let i = 0; i <= nv; i++) rows.push([PI / 2 + PI / 2 * i / nv, 1]);
      rows.forEach(([a, m]) => { for (let j = 0; j <= nu; j++) { const t = j / nu * TAU; D.push(sin(a) * cos(t), -cos(a), sin(a) * sin(t), m); P.push(part); } }); for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < nu; j++) { const q = b + i * (nu + 1) + j, r = q + nu + 1; I.push(q, r, q + 1, q + 1, r, r + 1); } };
    const k = n => Math.max(6, Math.round(n * low)); ball(0, k(34), k(9), k(10)); ball(1, k(34), k(9), k(10)); ball(2, k(24), k(5), k(8)); for (let i = 0; i < 4; i++) { ball(3 + i * 3, k(26), k(7), k(9)); ball(4 + i * 3, k(20), k(5), k(9)); ball(5 + i * 3, k(18), k(6), 3); }
    const tube = (nu, n) => { const b = D.length / 4, rows = []; for (let i = 0; i < 4; i++) rows.push([PI / 2 * i / 4, 0]); for (let i = 0; i <= n; i++) rows.push([PI / 2, i / n]); for (let i = 1; i <= 5; i++) rows.push([PI / 2 + PI / 2 * i / 5, 1]); rows.forEach(([a, m]) => { for (let j = 0; j <= nu; j++) { const t = j / nu * TAU; D.push(sin(a) * cos(t), -cos(a), sin(a) * sin(t), m); P.push(15); } }); for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < nu; j++) { const q = b + i * (nu + 1) + j, r = q + nu + 1; I.push(q, r, q + 1, q + 1, r, r + 1); } }; tube(k(16), k(34));
    for (let s = 0; s < 10; s++) { const b = D.length / 4; for (let i = 0; i <= 3; i++) for (let j = 0; j <= 7; j++) { const t = j / 7 * TAU; D.push(cos(t), 0, sin(t), i / 3); P.push(16 + s); } for (let i = 0; i < 3; i++) for (let j = 0; j < 7; j++) { const q = b + i * 8 + j, r = q + 8; I.push(q, r, q + 1, q + 1, r, r + 1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(P.length * 3), 3)); g.setAttribute('aD', new T.Float32BufferAttribute(D, 4)); g.setAttribute('aP', new T.Float32BufferAttribute(P, 1)); g.setIndex(I); return g; })();
  const mesh = (g, m, o) => { const q = new T.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 1; (o || group).add(q); return q; };
  mesh(bodyGeo, M.body); mesh(bodyGeo, M.bodyL); group.add(headG); const headMs = [mesh(new T.BufferGeometry(), M.head, headG), mesh(new T.BufferGeometry(), M.headL, headG)], whiskM = mesh(new T.BufferGeometry(), whisk, headG);

  /* the head: the drawn face given depth, with ears and cheeks as thin leaves */
  function headGeo(c) {
    const s = S.shapes(c), R = s.R, P = [], NN = [], UV = [], I = [], uv = (x, y, back) => UV.push((x / HT + .5) * .5 + (back ? .5 : 0), 1 - ((y + HY) / HT + .5) * 2 / 3); // x as painted, y down
    const F = s.face, n = F.length, Df = R * .8, Db = R * .84, K = Math.round(15 * low + 3), top = 3.3;
    const depth = (x, y, r, back) => back ? -Db * Math.sqrt(Math.max(0, 1 - r * r)) : Df * Math.pow(Math.max(0, 1 - Math.pow(r, 2.5)), .5) + top * Math.exp(-(x * x / 40 + (y - 8.4) * (y - 8.4) / 22)) * (1 - r ** 4);
    const sheets = []; // for smooth normals across the seam
    for (const back of [0, 1]) { const b = P.length / 3; for (let i = 0; i <= K; i++) { const r = sin(PI / 2 * i / K); for (let j = 0; j <= n; j++) { const q = F[j % n], x = q[0] * r, y = q[1] * r; P.push(depth(x, y, r, back), -y, -x); uv(x, y, back); } } for (let i = 0; i < K; i++) for (let j = 0; j < n; j++) { const a = b + i * (n + 1) + j, d = a + n + 1; back ? I.push(a, d, a + 1, a + 1, d, d + 1) : I.push(a, a + 1, d, a + 1, d + 1, d); } }
    const m0 = P.length / 3; { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const q = g.attributes.normal.array, at = new Map; for (let i = 0; i < m0; i++) { const k = [0, 1, 2].map(e => Math.round(P[i * 3 + e] * 50)).join(); const a = at.get(k) || [0, 0, 0]; for (let e = 0; e < 3; e++) a[e] += q[i * 3 + e]; at.set(k, a); } for (let i = 0; i < m0; i++) { const a = at.get([0, 1, 2].map(e => Math.round(P[i * 3 + e] * 50)).join()), l = H(...a) || 1; NN.push(a[0] / l, a[1] / l, a[2] / l); } }
    const leaf = (q, x0, x1, tf, tb, dish, sd) => { const cx = q.reduce((a, p) => a + p[0], 0) / q.length, cy = q.reduce((a, p) => a + p[1], 0) / q.length, lo = Math.max(...q.map(p => p[1])), hi = Math.min(...q.map(p => p[1])), turn = q.reduce((a, p, i) => { const d = q[(i + 1) % q.length]; return a + p[0] * d[1] - d[0] * p[1]; }, 0) > 0;
      for (const back of [0, 1]) { const b = P.length / 3; for (let i = 0; i <= 5; i++) { const r = i / 5; for (let j = 0; j <= q.length; j++) { const p = q[j % q.length], x = mix(cx, p[0], r), y = mix(cy, p[1], r), k = (lo - y) / (lo - hi || 1), th = (1 - r * r) * (back ? -tb : tf) + (back || !dish ? 0 : -dish * (1 - r * r)); P.push(mix(x0, x1, k) + th * (1.15 - k * .7), -y, -x); if (!sd) uv(x, y, back); else UV.push(back ? (sd > 0 ? .26 : .01) : ((x - sd * EX) / 40 + .5) / 4 + (sd > 0 ? .25 : 0), back ? .325 : (.5 - (y - EY) / 40) / 3); const ox = p[0] - cx, oy = p[1] - cy, l = H(ox, oy) || 1, e = r * r, v = [(back ? -1 : 1) * (1 - e) + .001, -oy / l * e, -ox / l * e], L = H(...v); NN.push(v[0] / L, v[1] / L, v[2] / L); } }
        for (let i = 0; i < 5; i++) for (let j = 0; j < q.length; j++) { const a = b + i * (q.length + 1) + j, d = a + q.length + 1; (!back) !== turn ? I.push(a, d, a + 1, a + 1, d, d + 1) : I.push(a, a + 1, d, a + 1, d + 1, d); } } };
    for (const e of [-1, 1]) { if (s.fold) leaf(s.ear(e), R * .62, R * .28, 2.2, 2.5, 0, e); else leaf(s.ear(e), R * .16, -R * .06, 2.6, 8.5, 3.4, e); if (c.fluff > .3) leaf(s.cheek(e), -R * .02, R * .05, 4, 4, 0); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(NN, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setIndex(I);
    // whiskers and ear tufts
    const w = [], hair = (a, b, r) => { const d = new V3(...b).sub(new V3(...a)), u = new V3(1, .01, 0).cross(d).normalize().multiplyScalar(r), v = d.clone().cross(u).normalize().multiplyScalar(r); for (const k of [0, 1, 2]) { const p = [0, 1].map(e => { const t = (k + e) / 3 * TAU; return [a[0] + u.x * cos(t) + v.x * sin(t), a[1] + u.y * cos(t) + v.y * sin(t), a[2] + u.z * cos(t) + v.z * sin(t)]; }); w.push(...p[0], ...p[1], ...b); } };
    for (const e of [-1, 1]) { for (const [a, b] of S.whiskers) { const x = 6.2, y = 6.8 + a; hair([depth(x, y, H(x / s.w, y / s.h), 0) - .3, -y, -e * x], [Df * .62, -(y + b), -e * (R + 5)], S.soft ? .26 : .42); } if (c.tufts && !s.fold) { const [x, y] = s.tip; hair([-R * .08, -(y + 2), -e * x], [-R * .1, -(y - 6), -e * (x + 1.8)], .9); } }
    const h = new T.BufferGeometry(); h.setAttribute('position', new T.Float32BufferAttribute(w, 3)); h.computeVertexNormals(); return [g, h];
  }

  let c = null, S = ink, cur = null, off = null, was = '', face = '', yaw = 0, pit = 0;
  function wear(looks, style = 'ink') {
    c = looks; S = styles[style] || ink; face = ''; was = ''; const x = BT.x, th = 100, len = 220; // the painters work in the cat's own units, so take the standing body's
    const b = bones(c, 'stand', 0, 0), f = frame(b), sx = 1024 / ((U1 - U0) * f.len), sy = 512 / ((V1 - V0) * f.th);
    for (const side of [1, -1]) { x.save(); x.beginPath(); x.rect(0, side > 0 ? 0 : 512, 1024, 512); x.clip(); x.translate(0, side > 0 ? 0 : 512); x.scale(sx, sy); x.translate(-U0 * f.len, -V0 * f.th); S.body(x, c, f.len, f.th, side); x.restore(); } BT.needsUpdate = true;
    ST.x.save(); S.strip(ST.x, c, 256, 16); ST.x.restore(); ST.needsUpdate = true; half(1); for (const s of [-1, 1]) { const x = HTx.x; x.save(); x.beginPath(); x.rect(s > 0 ? 256 : 0, 512, 256, 256); x.clip(); x.translate(s > 0 ? 384 : 128, 640); x.scale(6.4, 6.4); x.translate(-s * EX, -EY); S.ear(x, c, s); x.restore(); }
    const [g, h] = headGeo(c); headMs[0].geometry.dispose(); headMs.forEach(m => m.geometry = g); whiskM.geometry.dispose(); whiskM.geometry = h;
    U.uLine.value.copy(lin(S.ink(c))); whisk.uniforms.uLine.value.copy(lin(S.whisker(c))); U.uTuftC.value.copy(lin(S.tuft(c))); U.uSoft.value = S.soft; U.uTw.value = c.tailW; U.uTf.value = c.fluff > .3 ? 1 : 0; U.uShade.value = S.shade; U.uW.value = S.line;
    group.scale.setScalar(c.size * sh.unit); U.uS.value = c.size * sh.unit;
  }
  const half = (back, s) => { const x = HTx.x; x.save(); x.beginPath(); x.rect(back ? 512 : 0, 0, 512, 512); x.clip(); x.translate(back ? 768 : 256, 256); x.scale(512 / HT, 512 / HT); x.translate(0, HY); S.head(x, c, back, s); x.restore(); HTx.needsUpdate = true; };
  function frame(o) { const a = o.hip, b = o.chest, dx = b[0] - a[0], dy = b[1] - a[1], L = H(dx, dy) || 1, ux = dx / L, uy = dy / L; return { x: a[0] - ux * a[3], y: a[1] - uy * a[3], ux, uy, len: L + a[3] + b[3], th: (a[3] + b[3]) / 2 + 3 }; }
  function pose(dt, s) {
    if (!c) return; const o = bones(c, s.pose, s.t, s.step || 0), f = frame(o), low = o.low, now = [...o.P.flat(), ...o.tail.flat(), ...o.head, o.pitch, o.yaw, f.x, f.y, Math.atan2(f.uy, f.ux), f.len, f.th, o.haunch, o.floor, o.tuft * (c.fluff > .3 ? c.fluff : 0), o.chest[2] * .5 + P0(o)];
    if (s.pose !== was) { off = cur && was && !s.still ? cur.map((v, i) => v - now[i]) : null; was = s.pose; }
    if (off) { const k = Math.exp(-dt * 8); let m = 0; for (let i = 0; i < off.length; i++) { off[i] *= k; m = Math.max(m, Math.abs(off[i])); } if (m < .02) off = null; }
    cur = off ? now.map((v, i) => v + off[i]) : now; let i = 0; const g = () => cur[i++];
    for (let k = 0; k < N; k++) { U.uA.value[k].set(g(), g(), g(), g()); U.uB.value[k].set(g(), g(), g(), g()); } for (let k = 0; k < 4; k++) U.uTail.value[k].set(g(), g(), g(), 0);
    headG.position.set(g(), g(), g()); const pi = g(), ya = g(); U.uF.value.x = g(); U.uF.value.y = g(); const an = g(); U.uF.value.z = cos(an); U.uF.value.w = sin(an); U.uG.value.x = g(); U.uG.value.y = g(); const hn = g(); U.uFloor.value = cl(g()); U.uTuft.value = Math.max(0, g()); U.uG.value.z = g();
    for (let k = 0; k < N; k++) U.uBd.value[k] = k < 3 ? 1 : k === 3 || k === 9 ? hn : low && (k === 6 || k === 12) ? 1 : 0;
    const e = s.still ? 1 : 1 - Math.exp(-dt * 5), free = !/sleep|wash/.test(s.pose), look = s.look || [0, 0]; yaw += ((free ? cl(look[0], -1.25, 1.25) : 0) - yaw) * e; pit += ((free ? cl(look[1], -.5, .6) : 0) - pit) * e; headG.rotation.set(0, ya + yaw, pi + pit);
    const B = o.shut ? 1 : Math.round(cl(s.blink || 0) * 6) / 6, X = B > .75 ? 0 : Math.round(cl((look[0] - yaw) * -1.5, -1, 1) * 4) / 4, Y = B > .75 ? 0 : Math.round(cl((pit - look[1]) * 2, -1, 1) * 4) / 4, key = B + ',' + X + ',' + Y;
    if (key !== face) { face = key; half(0, { blink: B, x: X, y: Y }); }
  }
  const P0 = o => (o.P[0][2] + o.P[0][6]) * .25;
  return { group, wear, pose, tint: U.uTint.value, see(p) { U.uCam.value.copy(p); }, get reach() { return cur ? { x0: U.uA.value[0].x - U.uA.value[0].w, x1: headG.position.x + c.headR * .6, low: U.uFloor.value } : null; } };
};
root.Cat3D.styles = styles;
})(typeof window !== 'undefined' ? window : globalThis);
