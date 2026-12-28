/* The magician's cabinet, for The Transported Cat. Drawn in code in both art styles.
   cabinet(ctx, layer, { x, y, art, pop, door, t, shake })   x, y: the middle of its foot. pop 0 gone to 1 standing. door 0 shut to 1 open.
   layer 'back' goes under the cat, 'front' over it. An open door is folded back, so it is part of the back. */
const BOX = { half: 56, inn: 47, top: 124, away: 113 }; // half its width, half the opening, height of the opening, how far off the cat waits
const cabinet = (() => {
  const TAU = Math.PI * 2, wave = (t, s) => (Math.sin(t * .9 + s) + .6 * Math.sin(t * 2.3 + s * 1.7)) / 1.6;
  const C = { ink: '#2a1c30', wood: '#5b3a86', dark: '#472b6d', gold: '#f3b83f', red: '#c23a4e', black: '#21162b' }, A = { ink: '#7a4634', wood: '#8d78b4', dark: '#74609f', gold: '#e6b458', red: '#c9685f', black: '#4b3b58' };
  const pen = (g, art) => { const c = art === 'water' ? A : C; // one way to fill a shape in each style
    const path = p => { const o = new Path2D(); p.forEach((q, i) => i ? o.lineTo(...q) : o.moveTo(...q)); o.closePath(); return o; };
    if (art !== 'water') return { c, fill(p, col, thin) { const o = path(p); g.fillStyle = c[col]; g.fill(o); g.strokeStyle = c.ink; g.lineWidth = thin ? 1.6 : 2.6; g.stroke(o); } };
    return { c, fill(p, col, thin) { const q = [], s = p[0][0] * .13 + p[0][1] * .07; p.forEach((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = Math.max(1, Math.round(l / 7)); for (let j = 0; j < n; j++) { const k = j / n, w = wave((k * l + i * 31) * .14, s) * (thin ? .35 : .8); q.push([a[0] + (b[0] - a[0]) * k + (b[1] - a[1]) / l * w, a[1] + (b[1] - a[1]) * k - (b[0] - a[0]) / l * w]); } });
      const o = path(q); g.fillStyle = '#fffaf1'; g.fill(o); g.save(); g.clip(o); g.fillStyle = c[col]; g.globalAlpha = .86; g.fill(o); const xs = q.map(a => a[0]), ys = q.map(a => a[1]), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y;
      if (!thin) for (let i = 0; i < 7; i++) { g.globalAlpha = .13; g.fillStyle = i % 2 ? '#fff6e6' : c.ink; g.beginPath(); g.ellipse(x + w * (.5 + .5 * wave(i * 2.1, s)), y + h * (i + .5) / 7, w * .32 + 2, h * .1 + 3, i, 0, TAU); g.fill(); } // where the paint settled
      g.globalAlpha = .38; g.strokeStyle = c.ink; g.lineWidth = thin ? 1.4 : 3; g.stroke(o); g.restore(); g.save(); g.strokeStyle = c.ink; g.globalAlpha = .6; g.lineWidth = thin ? .6 : .9; g.setLineDash([17, 1.5, 9, 2.5]); g.stroke(o); g.restore(); } }; };
  const star = (x, y, r, sx) => Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU - TAU / 4, k = i % 2 ? r * .45 : r; return [x + Math.cos(a) * k * (sx || 1), y + Math.sin(a) * k]; });
  const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  function leaf(b, s, door) { // one door, hinged at the side s
    const a = door * 1.92, w = BOX.inn, hx = s * w, ex = hx - s * w * Math.cos(a), lean = Math.sin(a) * 5, T = -BOX.top, B = -9, at = (u, v) => [hx + (ex - hx) * u, (T + (B - T) * v) + (v - .5) * 2 * lean * u]; // u from the hinge, v from the top
    b.fill([at(0, 0), at(1, 0), at(1, 1), at(0, 1)], 'wood'); if (Math.abs(ex - hx) < 7) return; const sx = Math.abs(Math.cos(a));
    b.fill([at(.16, .07), at(.84, .07), at(.84, .93), at(.16, .93)], 'dark', 1); const [mx, my] = at(.5, .34); b.fill(star(mx, my, 10, sx), 'gold', 1); for (const [u, v, r] of [[.36, .58, 4], [.64, .7, 5], [.4, .83, 3.4], [.62, .16, 3.4]]) b.fill(star(...at(u, v), r, sx), 'gold', 1);
    if (a < 1.5) { const [kx, ky] = at(.92, .52); b.fill(Array.from({ length: 10 }, (_, i) => [kx + Math.cos(i / 10 * TAU) * 2.7 * sx, ky + Math.sin(i / 10 * TAU) * 2.7]), 'gold', 1); } }
  return (g, layer, o) => { if (o.pop <= 0) return; const b = pen(g, o.art), h = BOX.half, n = BOX.inn, T = -BOX.top, open = o.door > .8; g.save(); g.lineJoin = g.lineCap = 'round'; g.translate(o.x + (o.shake || 0), o.y); const k = o.pop; g.scale(.35 + .65 * k, k);
    if (layer === 'back') { b.fill(rect(-n - 2, T - 2, 2 * n + 4, BOX.top - 6), 'black'); g.save(); g.globalAlpha = .5; for (const x of [-30, -10, 10, 30]) b.fill(rect(x - 1, T + 12, 2, BOX.top - 24), 'dark', 1); g.restore(); if (open) { leaf(b, -1, o.door); leaf(b, 1, o.door); } }
    if (layer === 'front') { if (!open) { leaf(b, -1, o.door); leaf(b, 1, o.door); }
      b.fill(rect(-h, T - 4, h - n, BOX.top - 2), 'wood'); b.fill(rect(n, T - 4, h - n, BOX.top - 2), 'wood'); b.fill([[-n - 1, T - 3], [n + 1, T - 3], ...[5, 4, 3, 2, 1, 0].flatMap(i => { const w = 2 * (n + 1) / 6, x = -n - 1 + i * w; return [[x + w, T + 5], [x + w * .75, T + 11], [x + w * .25, T + 11], [x, T + 5]]; })], 'red', 1); // a short curtain along the top
      b.fill([[-h - 3, T - 4], [-h - 3, T - 13], [-24, T - 15], [-13, T - 27], [13, T - 27], [24, T - 15], [h + 3, T - 13], [h + 3, T - 4]], 'wood'); b.fill(star(0, T - 15, 8.5), 'gold', 1); b.fill(rect(-h - 3, -10, 2 * h + 6, 9), 'dark'); }
    g.restore();
    if (layer === 'front' && k < 1) { const p = pen(g, o.art), u = k; for (let i = 0; i < 9; i++) { const a = -Math.PI * (i + .5) / 9, r = 34 + 52 * (o.out ? 1 - u : u); g.globalAlpha = Math.min(1, 4 * u * (1 - u) + .1); p.fill(star(o.x + Math.cos(a) * r * .7, o.y - 48 + Math.sin(a) * r, 3 + i % 3 * 1.6), i % 3 ? 'gold' : 'red', 1); } g.globalAlpha = 1; } };
})();
