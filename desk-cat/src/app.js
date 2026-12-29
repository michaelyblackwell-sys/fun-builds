{
const $ = q => document.querySelector(q), root = document.documentElement, D = DeskCat, now = () => performance.now() / 1000, rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const NAMES = 'Miso,Pickle,Biscuit,Olive,Tofu,Pepper,Mochi,Clementine,Beans,Waffle,Juniper,Noodle,Figgy,Plum,Sesame,Dumpling,Marble,Otis,Pip,Sorrel,Button,Maple,Nutmeg,Radish,Toast,Poppy,Gus,Barley,Fern,Domino,Ziggy,Turnip,Socks,Mabel,Cricket,Peanut,Widget,Moss,Crouton,Tilly'.split(',');
// what a cat can do: [what you teach, what it did]
const ACTS = { sit: ['sit', 'sat down'], loaf: ['lie down', 'lay down'], sleep: ['sleep', 'went to sleep'], stretch: ['stretch', 'stretched'], wash: ['wash', 'washed its face'], walk: ['go for a walk', 'went for a walk'], come: ['come to the pointer', 'came to the pointer'], away: ['go to the far side', 'went to the far side'], climb: ['climb the side of the screen', 'climbed the side of the screen'], jump: ['jump', 'jumped'], turn: ['turn around', 'turned around'], perch: ['hop onto a folder or perch', 'hopped onto something'] };
const WHEN = { near: 'the pointer comes close', still: 'the pointer has been still for 5 minutes', back: 'you come back after that', bored: 'a few quiet minutes have passed', time: 'it is a certain time' };

/* ---------- what is kept ---------- */
const make = (code, name) => ({ id: 'c' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), code, name: name || NAMES[(D.decode(code).genes.seed + D.decode(code).genes.coat) % NAMES.length], raised: false, words: {}, habits: [], at: 0 });
let st = { cats: [], cur: null, loose: null, prev: null, opt: { size: 1, stay: matchMedia('(prefers-reduced-motion:reduce)').matches, away: '', wins: false, screen: 0, perches: {}, off: { x: 0, y: 0 }, art: 'cartoon', energy: 'lively', box: true } };
try { const s = JSON.parse(localStorage.getItem('desk-cat')); if (s && s.opt) st = Object.assign(st, s, { opt: Object.assign(st.opt, s.opt) }); } catch (e) {}
const alive = () => st.cats.filter(c => !c.gone), saved = () => alive().find(c => c.id === st.cur), cur = () => saved() || st.loose;
if (!cur() || !D.decode(cur().code)) { st.cur = null; st.loose = make(D.random()); }
let looks = D.decode(cur().code), db = null, chain = Promise.resolve(), appUp = () => {};
const keep = () => { try { localStorage.setItem('desk-cat', JSON.stringify(st)); } catch (e) {} };
const push = c => { if (!db) return; const doc = { at: c.at, data: JSON.stringify(c) }; chain = chain.then(() => db.doc('cats/' + c.id).set(doc)).catch(e => console.error(e)); };
const touch = c => { if (st.cats.includes(c)) { c.at = Date.now(); push(c); } };
const commit = c => { if (c) touch(c); keep(); render(); appUp(); };
function use(c) { // c becomes the cat on the screen
  const old = cur(); if (old && old !== c && !st.cats.includes(old)) st.prev = old; if (st.cats.includes(c)) { st.cur = c.id; st.loose = null; } else { st.cur = null; st.loose = c; }
  looks = D.decode(c.code); heard = null; if (st.opt.away === 'house') st.opt.away = ''; steps = []; y = seg ? seg.y : H; pose = 'sit'; commit(); wake(); }
function keepCat() { const c = cur(); if (!st.cats.includes(c)) { st.cats.push(c); st.cur = c.id; st.loose = null; if (st.prev && st.prev.id === c.id) st.prev = null; commit(c); return true; } return false; }
// the same cats in the browser and in the app, through the page's private store
function merge(docs) { let ch = false; for (const d of docs) { let c; try { c = JSON.parse(d.data); } catch (e) { continue; } if (!c || !c.id || !D.decode(c.code)) continue; const i = st.cats.findIndex(x => x.id === c.id); if (i < 0) { st.cats.push(c); ch = true; } else if (c.at > st.cats[i].at) { Object.assign(st.cats[i], c); ch = true; } }
  if (st.cur && !saved()) { st.cur = null; st.loose = make(D.random()); looks = D.decode(st.loose.code); } if (ch) commit(); }
async function link() { try { if (!window.claude || !claude.use) return; const x = await claude.use('db'); if (!x) return; let first = true;
    x.collection('cats').onSnapshot(s => { if (s.metadata && s.metadata.fromCache) return; const docs = s.docs.map(d => d.data()); merge(docs); if (first) { first = false; db = x; for (const c of st.cats) { const o = docs.find(d => { try { return JSON.parse(d.data).id === c.id; } catch (e) { return 0; } }); if (!o || o.at < c.at) push(c); } } }, e => console.error(e)); } catch (e) { console.error(e); } }

const ARTS = { cartoon: 'Cartoon', water: 'Watercolor' }, sketch = (g, c, o) => (st.opt.art === 'water' ? D.watercolor : D.draw)(g, c, o), setArt = a => { st.opt.art = a; wake(); commit(); face(); litter(); }; // the same cat, two ways to draw it

// how much it does by itself: rest shortens every pause, far is the shortest walk as a share of the screen, box is about how many seconds pass between box tricks, and the rest are the odds of picking each thing next
const ENERGY = { sleepy: { name: 'Sleepy', rest: 1, far: .13, sit: 4, wash: 2, loaf: 3, sleep: .6, tired: .5, night: 2.4, walk: 5, again: 1, climb: .5, mount: 4.5, box: 7200 },
  lively: { name: 'Lively', rest: .55, far: .25, sit: 2.5, wash: 1.5, loaf: 1.5, sleep: .12, tired: .05, night: .4, walk: 6, again: 3, climb: 1, mount: 13, box: 1500 },
  restless: { name: 'Restless', rest: .25, far: .35, sit: 1.6, wash: .8, loaf: .4, sleep: .04, tired: .02, night: .04, walk: 6, again: 5, climb: 1.6, mount: 24, box: 480 } }, E = () => ENERGY[st.opt.energy] || ENERGY.lively;
const setEnergy = e => { const up = ENERGY[e].rest < E().rest; st.opt.energy = e; if (up && !cur().raised && steps[0] && steps[0].k === 'be' && !(steps[1] && moving(steps[1]))) steps = []; tired = 0; wake(); commit(); };

/* ---------- The Transported Cat ---------- */
/*BOX*/
// The cat's window is too small to show both edges at once, so the trick never needs to: the first cabinet folds away before the second one stands up, and the window crosses the screen while there is nothing to see.
const TRICK = [['slide', .35], ['rise', .45], ['open', .4], ['in', 0], ['face', .9], ['shut', .3], ['hush', 1], ['fold', .35], ['gone', .3], ['rise', .4], ['hush', .55], ['open', .35], ['face', 1], ['out', 0], ['shut', .3], ['fold', .35], ['slide', .35]]; // slide: the window shifts to make room for the cabinet beside the cat. 0 means as long as the walk takes
let since = 0, luck = 1; // seconds since the last trick, and how far off the usual wait the next one is
const stagey = () => W > 560 * K, onstage = () => steps[0] && steps[0].k === 'box' ? steps[0] : null, boxX = s => s < 0 ? 75 * K : W - 75 * K;
function trick(s, dt) { // one step of the trick. s.side is where the cabinet stands now, -1 left and 1 right
  if (s.i == null) { s.i = 0; s.u = 0; dir = s.side; } const [what, len] = TRICK[s.i], bx = boxX(s.side), far = BOX.away * K; seg = null; y = H; s.u += dt; let done = len ? s.u >= len : false; const p = len ? Math.min(1, s.u / len) : 0;
  if (what === 'slide') { s.v = s.i ? 1 - p : p; s.pop = 0; if (!s.i) { x = bx - s.side * far; pose = 'stand'; } }
  else if (what === 'rise') { s.pop = 1 - Math.pow(1 - p, 3) * (1 + 1.4 * p); s.door = 0; s.out = 0; if (s.i > 1) { x = bx; pose = 'sit'; } else { x = bx - s.side * far; pose = 'stand'; } }
  else if (what === 'open') s.door = p; else if (what === 'shut') s.door = 1 - p; else if (what === 'hush') s.shake = s.i < 8 && p > .35 && p < .7 ? Math.sin(s.u * 42) * 1.3 : 0;
  else if (what === 'fold') { s.pop = 1 - p; s.out = 1; } else if (what === 'gone') { if (!s.moved) { s.moved = 1; s.side = -s.side; x = boxX(s.side); dir = -s.side; } }
  else if (what === 'face') { pose = 'sit'; x = bx; } else { pose = 'walk'; const v = 46 * K * dt, to = what === 'in' ? bx : bx - s.side * far, d = to - x; if (Math.abs(d) <= v) { x = to; done = true; pose = what === 'in' ? 'sit' : 'stand'; } else { dir = d > 0 ? 1 : -1; x += dir * v; dist += v; } }
  s.cat = s.i < 7 ? s.door > 0 || s.i < 3 : s.i > 10; if (done) { s.i++; s.u = 0; if (s.i >= TRICK.length) steps.shift(); } }

/* ---------- the cat on the screen ---------- */
const stage = $('#stage'), cv = $('#stage canvas'), cx = cv.getContext('2d'), bub = $('#bubble');
const CW = 240, CH = 232; // the cat's canvas, in cat units, and in the app the whole window
let org = { x: 0, y: 0 }, area = null, carry = null, shifting = false; // where the window is on the screen, the screen's size, how to move the window
let W = innerWidth, H = innerHeight, K = 1, x = rnd(.2, .7) * innerWidth, y = H, dir = 1, pose = 'sit', steps = [], seg = null, dist = 0, look = { x: 0, y: 0 }, nextBlink = 3, blink = 0, timer = 0, last = now(), ledges = [], tired = 0, bubT = 0;
let mouse = null, nearN = 0, nearAt = -99, movedAt = now(), wasStill = false, boredAt = now(), minute = '';
const moving = s => s.k !== 'be' && s.k !== 'turn', M = () => 62 * K, hide = () => !!st.opt.away;
function fit() { W = area ? area.width : innerWidth; H = area ? area.height : innerHeight; K = st.opt.size; const d = Math.min(2, devicePixelRatio || 1), w = CW * K, h = CH * K; if (cv.width !== Math.round(w * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); cv.style.width = w + 'px'; cv.style.height = h + 'px'; } x = clamp(x, M(), Math.max(M(), W - M())); if (!seg && !(steps[0] && moving(steps[0]))) y = H; }
const go = (tx, run) => ({ k: 'go', x: clamp(tx, M(), Math.max(M(), W - M())), run }), be = (p, s) => ({ k: 'be', p, s });
function plan(a) { // an action, as steps
  if (a === 'perch') return ledges.length ? mount() : plan('jump'); if (seg && seg.low && (a === 'sit' || a === 'wash')) a = 'loaf';
  const floor = seg ? [{ k: 'hop', x: clamp(x + dir * 70, M(), W - M()), y: null }] : [];
  if (a === 'walk') { if (seg && seg.b - seg.a > 200) return [go(rnd(seg.a + 30, seg.b - 30)), be('sit', 3)]; let t = rnd(M(), W - M()); const f = Math.max(200, W * E().far); if (Math.abs(t - x) < f) t = x > W / 2 ? x - rnd(f, f + 300) : x + rnd(f, f + 300); return [...floor, go(t, Math.random() < .25 - E().rest * .25), be('stand', .6)]; }
  if (a === 'box') { const e = x > W / 2 ? 1 : -1; since = 0; luck = rnd(.6, 1.4); return stagey() ? [...floor, go(boxX(e) - e * BOX.away * K, Math.abs(x - boxX(e)) > W * .3), { k: 'box', side: e }, be('sit', 4)] : plan('jump'); }
  if (a === 'come') return [...floor, go(mouse ? mouse.x : W / 2), be('sit', 4)];
  if (a === 'away') return [...floor, go(x > W / 2 ? 0 : W, true), be('sit', 3)];
  if (a === 'climb') { const r = x > W / 2; return [...floor, go(r ? W : 0), { k: 'climb', x: r ? W : 0, dir: r ? 1 : -1, y: H - Math.min(H * .7, rnd(170, 380) * K) }, { k: 'hop', x: r ? W - M() - 50 * K : M() + 50 * K, y: null }, be('sit', 3)]; }
  if (a === 'jump') return [{ k: 'hop', x: clamp(x + dir * 46 * K, seg ? seg.a : M(), seg ? seg.b : W - M()), y: 0, up: 1 }, be('stand', .5)];
  if (a === 'turn') return [{ k: 'turn' }, be('sit', 2)];
  return [be(a, { stretch: 3.4, wash: rnd(5, 9), sit: rnd(6, 20) * E().rest, loaf: rnd(20, 60) * E().rest, sleep: rnd(100, 280) * Math.max(.3, E().rest) }[a])]; }
function perform(a) { if (onstage()) return; /* never cut off mid-trick */ steps = plan(a); if (st.opt.stay) steps = steps.filter(s => !moving(s)); if (!steps.length) steps = [be('sit', 2)]; boredAt = now(); wake(); }
let been = [];
function mount() { // onto a window, a folder or a perch. Climbs a window's side, or the side of the screen, when it's too high to jump
  let o = ledges.filter(L => !(seg && L.id === seg.id && Math.abs(L.a - seg.a) < 9)); { const n = o.filter(L => !been.includes(L.id)); if (n.length) o = n; } if (!o.length) return seg ? [{ k: 'hop', x: clamp(x + dir * 70, M(), W - M()), y: null }, be('stand', .6)] : plan('sit');
  const here = seg ? seg.y : H, up = L => here - L.y, near = L => up(L) < 230 * K && (up(L) > 24 || Math.abs(L.y - here) < 24 || seg) && Math.abs(clamp(x, L.a, L.b) - x) < 420, easy = seg ? o.filter(near) : [], L = easy.length && Math.random() < .75 ? easy[Math.floor(Math.random() * easy.length)] : o[Math.floor(Math.random() * o.length)]; been.push(L.id); while (been.length > Math.min(8, Math.floor(ledges.length / 2))) been.shift(); // somewhere it hasn't just been
  const small = L.b - L.a < 200, left = Math.abs(L.a - x) < Math.abs(L.b - x), e = left ? L.a : L.b, d = left ? 1 : -1, inn = small ? (L.a + L.b) / 2 : clamp(e + d * 60 * K, L.a + 20, L.b - 20), on = { k: 'hop', x: inn, y: L.y, seg: L }, rest = L.low ? be('loaf', rnd(15, 40) * Math.max(.4, E().rest)) : be('sit', rnd(6, 14) * Math.max(.4, E().rest));
  if (seg && near(L)) return [on, rest]; const down = seg ? [{ k: 'hop', x: clamp(x + dir * 70, M(), W - M()), y: null }] : [], high = H - L.y;
  if (high < 230 * K) return [...down, go(small ? inn - d * 95 * K : e - d * 90 * K), on, rest];
  if (!L.perch && e - d * 70 * K > 0 && e - d * 70 * K < W) return [...down, go(e - d * 50 * K), { k: 'climb', x: e, dir: d, y: L.y + 50 * K, quick: 1 }, on, rest];
  const r = inn > W / 2, way = o.find(l => l !== L && l.perch && H - l.y < 230 * K && Math.abs((l.a + l.b) / 2 - inn) < 260 && l.y - L.y < 230 * K); // a lower one to step up from
  if (way) { const m = (way.a + way.b) / 2; return [...down, go(m + (r ? -95 : 95) * K), { k: 'hop', x: m, y: way.y, seg: way }, be(way.low ? 'loaf' : 'sit', 1.2), on, rest]; }
  return [...down, go(r ? W : 0), { k: 'climb', x: r ? W : 0, dir: r ? 1 : -1, y: clamp(L.y + 30 * K, 95 * K, H - 50 * K), quick: 1 }, on, rest]; }
function instinct() { // left alone, a cat mostly rests
  const hr = new Date().getHours(), night = hr < 7 || hr > 21, was = pose, e = E(), o = [['sit', e.sit], ['wash', e.wash], ['loaf', e.loaf], ['sleep', tired * e.tired + e.sleep + (night ? e.night : 0)], ['turn', .5]];
  if (was === 'sleep') { tired = 0; return perform(seg && seg.low ? 'loaf' : 'stretch'); } if (!st.opt.stay) { if (st.opt.box && since > e.box * luck && stagey()) return perform('box'); o.push(['walk', was === 'stand' ? e.again : e.walk], ['climb', e.climb]); if (ledges.length) o.push(['mount', e.mount]); }
  let n = Math.random() * o.reduce((a, b) => a + b[1], 0), a = 'sit'; for (const [k, w] of o) if ((n -= w) < 0) { a = k; break; } tired++; if (a === 'mount') { steps = mount(); wake(); } else perform(a); }
function drop() { let best = null; for (const L of ledges) if (x > L.a && x < L.b && L.y > y + 6 && (!best || L.y < best.y)) best = L; return best; }
function update(dt) {
  since += dt;  const c = cur(), s = steps[0]; if (!s) { if (!c.raised) instinct(); else if (!['sit', 'loaf', 'sleep'].includes(pose)) pose = seg && seg.low ? 'loaf' : 'sit'; return; }
  if (s.k === 'be') { pose = seg && seg.low && s.p !== 'sleep' ? 'loaf' : s.p; s.s -= dt; if (s.s <= 0) steps.shift(); }
  else if (s.k === 'box') trick(s, dt);
  else if (s.k === 'turn') { dir = -dir; steps.shift(); }
  else if (s.k === 'go') { if (seg && (s.x < seg.a || s.x > seg.b)) { steps.unshift({ k: 'hop', x: clamp(x + Math.sign(s.x - x) * 80, M(), W - M()), y: null }); return; }
    const v = (s.run ? 118 : 46) * K, d = s.x - x; pose = 'walk'; if (Math.abs(d) <= v * dt) { x = s.x; steps.shift(); pose = 'stand'; } else { dir = d > 0 ? 1 : -1; x += dir * v * dt; dist += v * dt; } }
  else if (s.k === 'climb') { if (!s.on) { s.on = 1; x = s.x; dir = s.dir; y = (seg ? seg.y : H) - 50 * K; seg = null; s.wait = s.quick ? .2 : rnd(1, 3); } pose = 'climb'; if (y > s.y) { const v = (s.quick ? 88 : 52) * K * dt; y -= v; dist += v; } else if ((s.wait -= dt) <= 0) { steps.shift(); x -= s.dir * 36 * K; y += 40 * K; } }
  else if (s.k === 'hop') { if (!s.on) { s.on = 1; s.u = 0; s.x0 = x; s.y0 = y; if (s.up) { s.y = y; s.seg = seg; } else if (s.y == null) { const L = drop(); s.y = L && s.x > L.a && s.x < L.b ? L.y : H; s.seg = s.y === H ? null : L; } const rise = Math.max(0, s.y0 - s.y); s.h = rise * .25 + 34 * K; s.T = .45 + Math.sqrt(Math.abs(s.y - s.y0)) * .028 + Math.abs(s.x - x) * .0006; if (Math.abs(s.x - x) > 2) dir = s.x > x ? 1 : -1; seg = null; }
    s.u = Math.min(1, s.u + dt / s.T); x = s.x0 + (s.x - s.x0) * s.u; y = s.y0 + (s.y - s.y0) * s.u - Math.sin(Math.PI * s.u) * s.h; pose = s.u < .5 ? 'jump' : 'fall'; if (s.u >= 1) { y = s.y; seg = s.seg || null; steps.shift(); pose = seg && seg.low ? 'loaf' : 'stand'; } }
}
let skip = false, was = ''; // watercolor takes more work, so a walking cat is repainted every other time it moves
function paint(t) { const d = cv.width / (CW * K), climb = pose === 'climb', ox = 120 * K, oy = (climb ? 132 : 185) * K, r = carry ? 1 : 2, b = onstage(), bx = b && boxX(b.side), px = Math.round((x - ox + (b && b.v ? b.v * (bx - (b.side < 0 ? 64 : 176) * K - x + ox) : 0)) * r) / r, at = b ? (x - px) / K : 120, py = Math.round((y - oy) * r) / r; if (carry) carry(px, py); const k = pose + dir + looks.code + K; skip = !skip && !b && k === was && st.opt.art === 'water' && (pose === 'walk' || climb); was = k;
  if (!skip) { cx.setTransform(d * K, 0, 0, d * K, 0, 0); cx.clearRect(0, 0, CW, CH); const c = b && b.pop != null && { x: (bx - px) / K, y: 184, art: st.opt.art, pop: b.pop, door: b.door, shake: b.shake, out: b.out }; if (c) cabinet(cx, 'back', c); if (!b || b.cat !== false) { cx.save(); if (c && pose === 'sit') { cx.beginPath(); cx.rect(c.x - BOX.half, 0, 2 * BOX.half, CH); cx.clip(); } // its tail stays inside
  sketch(cx, looks, { x: at, y: climb ? 132 : 182, scale: 1, dir, pose, t, step: (dist / (D.stride * K * looks.size)) % 1, look: { x: look.x * dir, y: look.y }, blink }); cx.restore(); } if (c) cabinet(cx, 'front', c); }
  cv.style.transform = `translate(${px - org.x}px,${py - org.y}px)`;
  if (!bub.hidden) { if (t > bubT) bub.hidden = true; else { const w = bub.offsetWidth, tall = { sleep: 50, loaf: 62, stretch: 60 }[pose] || 104; bub.style.transform = `translate(${clamp(x + dir * 24 * K - w / 2 - org.x, 2, Math.max(2, innerWidth - w - 2))}px,${Math.max(2, y - tall * K * looks.size - 34 - org.y)}px)`; } } }
const asking = () => root.classList.contains('ask'); // the opening screen, in an ordinary window: no cat walks there and nothing moves the window
const pauseMotion=document.createElement('button');
pauseMotion.type='button';
const motionLabel=()=>{pauseMotion.textContent=st.opt.paused?'Resume walking':'Pause walking'};
if(st.opt.paused===undefined)st.opt.paused=matchMedia('(prefers-reduced-motion:reduce)').matches;
motionLabel();pauseMotion.onclick=()=>{st.opt.paused=!st.opt.paused;keep();motionLabel();wake()};
document.getElementById('desc').after(pauseMotion);
function frame() { timer = 0; if(st.opt.paused){paint(now());return} if (hide() || document.hidden || asking()) return; const t = now(), dt = Math.min(.12, t - last); last = t; update(pose === 'sleep' || pose === 'loaf' || pose === 'sit' ? Math.min(1, dt * 1) : dt);
  if (t > nextBlink) { blink = 1; if (t > nextBlink + .14) { blink = 0; nextBlink = t + rnd(2.5, 7); } } paint(t);
  const s = steps[0]; clearTimeout(timer); timer = setTimeout(frame, s && moving(s) ? 33 : !bub.hidden || pose === 'wash' || pose === 'stretch' || pose === 'stand' ? 60 : pose === 'sleep' ? 240 : 120); }
function wake() { stage.hidden = hide() || shifting || asking(); clearTimeout(timer); timer = 0; if (!hide() && !document.hidden && !asking()) { last = now(); timer = setTimeout(frame, 0); } }
function bubble(s, secs) { bub.textContent = s; bub.hidden = false; bubT = now() + (secs || 2.6); wake(); }
document.addEventListener('visibilitychange', wake); addEventListener('resize', () => { fit(); relay(); wake(); });

/* ---------- the pointer and the clock ---------- */
function pointer(px, py) { const t = now(); if (!mouse || Math.hypot(px - mouse.x, py - mouse.y) > 3) { if (t - movedAt > 300) { wasStill = false; habit('back'); } movedAt = t; } mouse = { x: px, y: py }; }
function sense() { // about twice a second
  if (hide()) return; const t = now(), c = cur(); if (mouse) { const dx = mouse.x - x, dy = mouse.y - (y - 60 * K), far = Math.hypot(dx, dy); look = far < 700 && t - movedAt < 20 ? { x: clamp(dx / 160, -1, 1), y: clamp(dy / 160, -1, 1) } : { x: dir * .3, y: 0 };
    const close = Math.abs(dx) < 80 * K && mouse.y > y - 115 * K && mouse.y < y + 12; nearN = close ? nearN + 1 : 0;
    if (nearN >= 2 && t - nearAt > (c.raised ? 20 : 7) && !(steps[0] && moving(steps[0]))) { nearAt = t; if (c.raised) habit('near'); else if (!st.opt.stay) { const a = dx > 0 ? -1 : 1; let tx = x + a * rnd(240, 460); if (tx < M() || tx > W - M()) tx = x - a * rnd(300, 520); steps = seg && (tx < seg.a || tx > seg.b) ? [{ k: 'hop', x: clamp(x + a * 90, M(), W - M()), y: null }, go(tx, true), be('sit', 4)] : [go(tx, true), be('sit', 4)]; wake(); } } }
  if (t - movedAt > 300 && !wasStill) { wasStill = true; habit('still'); }
  if (t - boredAt > 150 && !steps.length) { boredAt = t + rnd(-40, 60); habit('bored'); }
  const n = new Date(), m = String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0'); if (m !== minute) { const first = !minute; minute = m; if (!first) habit('time', m); }
}

/* ---------- Raised by Hand ---------- */
let heard = null;
const clean = w => w.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 24), best = w => { let a = null, n = 0; for (const k in w || {}) if (ACTS[k] && w[k] > n) { n = w[k]; a = k; } return [a, n]; };
function hear(raw) { const w = clean(raw), c = cur(); if (!w || !c.raised) return; if (st.opt.away || onstage()) return; const has = Object.prototype.hasOwnProperty.call(c.words, w) ? c.words[w] : null, [a, n] = best(has); let act = a;
  if (!a || Math.random() > [0, .7, .9, 1][Math.min(3, n)]) { const all = Object.keys(ACTS), open = all.filter(k => k !== a && !(has && has[k] < 0)); const pool = open.length ? open : all; act = pool[Math.floor(Math.random() * pool.length)]; }
  heard = { w, act, n }; perform(act); if (!a) bubble('?', 1.4); render(); }
function teach(v, act) { const c = cur(); if (!heard) return; const h = heard; if (!Object.prototype.hasOwnProperty.call(c.words, h.w)) { if (Object.keys(c.words).length >= 80) return say('That is 80 words. Take one away first.'); c.words[h.w] = {}; } const W = c.words[h.w];
  if (act) { c.words[h.w] = { [act]: 3 }; heard = null; perform(act); bubble('♥'); } else if (v > 0) { W[h.act] = Math.min(3, Math.max(0, W[h.act] || 0) + 1); bubble('♥'); heard = null; } else { W[h.act] = (W[h.act] || 0) > 1 ? W[h.act] - 1 : -1; heard = null; }
  const fresh = keepCat(); commit(c); say(fresh ? c.name + ' is saved now, so it keeps what it learns.' : ''); }
function habit(when, at) { const c = cur(); if (!c.raised) return; const h = c.habits.filter(h => h.when === when && (when !== 'time' || h.at === at)); if (!h.length) return; const one = h[Math.floor(Math.random() * h.length)]; perform(one.act);
  for (const w in c.words) if (best(c.words[w])[0] === one.act && best(c.words[w])[1] >= 3) { bubble(w); break; } }

/* ---------- the panel ---------- */
const el = (t, p, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; }, say = s => { $('#msg').textContent = s; };
const onoff = (id, v) => $(id).setAttribute('aria-checked', String(!!v));
function portrait(c, look, pose, k, t) { const d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (!w) return; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); sketch(g, look, { x: w / 2 + 6 * k, y: h - 7 * k, scale: k / look.size, pose, t: t || 0, shadow: k > 1 }); }
const face = () => portrait($('#face'), looks, 'sit', $('#face').clientHeight / 108, now());
setInterval(() => { if (!document.hidden && (!root.classList.contains('app') || root.classList.contains('open'))) face(); }, 125);
let drawn = '';
function render() { const c = cur(), o = st.opt, list = alive(), isSaved = st.cats.includes(c), n = c.name; const nm = $('#name'); if (document.activeElement !== nm) nm.value = n;
  $('#desc').textContent = D.describe(looks) + '.'; $('#face').setAttribute('aria-label', D.describe(looks)); $('#code').textContent = c.code; $('#save').textContent = isSaved ? 'Saved' : 'Save this cat'; $('#save').disabled = isSaved; $('#save').className = isSaved ? '' : 'go'; $('#back').hidden = !st.prev || st.prev.id === c.id;
  $('#house').textContent = o.away === 'house' ? 'Call ' + n + ' back' : 'Send to The House';
  onoff('#raised', c.raised); $('#teach').hidden = !c.raised; $('#rnote').textContent = c.raised ? n + ' has no instincts now, only what you teach it. Say a word and see what it tries. Three treats and it knows the word for good.' : 'Off, so ' + n + ' does as cats do. Switch it on and ' + n + ' starts knowing nothing, and does only what you teach it.';
  $('#heard').hidden = !heard; if (heard) $('#htext').textContent = `You said “${heard.w}”. ${n} ${ACTS[heard.act][1]}. Was that it?`;
  hints(); onoff('#stay', o.stay); onoff('#hide', o.away); onoff('#box', o.box); onoff('#wins', o.wins); { const k = (o.perches[o.screen] || []).length; $('#mark').textContent = k ? 'Change your perches' : 'Mark perches on your folders'; $('#pnote').textContent = k ? n + ' has ' + k + (k === 1 ? ' perch' : ' perches') + ' to hop on. If you move a folder, move its perch.' : 'Click your folders once each, or anything else on the desktop, and ' + n + ' will hop up there. No extra access needed.'; }
  const key = JSON.stringify([list.map(c => [c.id, c.name, c.code]), c.id, c.words, c.habits, o.size, c.raised, o.art, o.energy]); if (key === drawn) return; drawn = key;
  $('#words').replaceChildren(...Object.keys(c.words).filter(w => best(c.words[w])[0]).map(w => { const [a, k] = best(c.words[w]); return el('li', {}, el('span', {}, el('b', { textContent: w }), el('small', { textContent: ACTS[a][0] + (k > 2 ? '' : k === 2 ? ', nearly sure' : ', still learning') })), el('button', { type: 'button', className: 'small', textContent: 'Say', onclick: () => hear(w) }), el('button', { type: 'button', className: 'small', textContent: 'Forget', ariaLabel: 'Forget ' + w, onclick: () => { delete c.words[w]; commit(c); } })); }));
  $('#habits').replaceChildren(...c.habits.map((h, i) => el('li', {}, el('span', { textContent: 'When ' + (h.when === 'time' ? 'it is ' + clock(h.at) : WHEN[h.when]) + ': ' + ACTS[h.act][0] }), el('button', { type: 'button', className: 'small', textContent: 'Forget', onclick: () => { c.habits.splice(i, 1); commit(c); } }))));
  $('#none').hidden = !!list.length; $('#saved').replaceChildren(...list.map(k => { const v = el('canvas', {}), rm = el('button', { type: 'button', className: 'small', textContent: 'Remove', ariaLabel: 'Remove ' + k.name, onclick: () => { if (!rm.dataset.sure) { rm.dataset.sure = 1; rm.textContent = 'Sure?'; setTimeout(() => { delete rm.dataset.sure; rm.textContent = 'Remove'; }, 4000); return; } const mine = k === c; k.gone = true; k.words = {}; k.habits = []; touch(k); if (mine) { st.cur = null; st.loose = make(D.random()); looks = D.decode(st.loose.code); } commit(); } });
    const li = el('li', {}, v, el('span', {}, el('b', { textContent: k.name }), el('small', { textContent: (k === c ? 'Out now' : D.describe(D.decode(k.code)).split(' with ')[0]) + (Object.keys(k.words).length ? ', ' + Object.keys(k.words).length + (Object.keys(k.words).length === 1 ? ' word' : ' words') : '') })), ...(k === c ? [] : [el('button', { type: 'button', className: 'small', textContent: 'Let out', ariaLabel: 'Let ' + k.name + ' out', onclick: () => use(k) })]), rm); requestAnimationFrame(() => portrait(v, D.decode(k.code), 'sit', .46)); return li; }));
  $('#arts').replaceChildren(...Object.keys(ARTS).map(k => el('button', { type: 'button', id: 'art-' + k, textContent: ARTS[k], className: o.art === k ? 'on' : '', ariaPressed: String(o.art === k), onclick: () => setArt(k) })));
  $('#energy').replaceChildren(...Object.keys(ENERGY).map(k => el('button', { type: 'button', id: 'energy-' + k, textContent: ENERGY[k].name, className: E() === ENERGY[k] ? 'on' : '', ariaPressed: String(E() === ENERGY[k]), onclick: () => setEnergy(k) })));
  $('#sizes').replaceChildren(...[['Small', .75], ['Medium', 1], ['Large', 1.4]].map(([t, v]) => el('button', { type: 'button', textContent: t, className: o.size === v ? 'on' : '', ariaPressed: String(o.size === v), onclick: () => { o.size = v; fit(); wake(); commit(); } }))); }
const clock = t => { const [h, m] = t.split(':'); return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
const fresh = () => { use(make(D.random())); say(''); }, flip = k => { st.opt[k] = !st.opt[k]; if (k === 'stay' && st.opt.stay) steps = steps.filter(s => !moving(s) || s.k === 'hop'); wake(); commit(); }, setAway = v => { st.opt.away = v; wake(); commit(); };
const raise = () => { const c = cur(); c.raised = !c.raised; heard = null; steps = steps.filter(s => s.on); if (c.raised && !steps.length) pose = 'sit'; commit(c); wake(); };
for (const [k, v] of Object.entries(ACTS)) { $('#mean').append(new Option(v[0], k)); $('#then').append(new Option(v[0], k)); } for (const k in WHEN) $('#when').append(new Option('When ' + WHEN[k], k));
$('#new').onclick = fresh; $('#back').onclick = () => { const p = st.prev; st.prev = null; use(p); }; $('#save').onclick = () => { if (keepCat()) say(cur().name + ' is saved.'); };
$('#name').oninput = e => { const c = cur(); c.name = e.target.value.trim().slice(0, 24) || 'Cat'; clearTimeout(e.target.t); keep(); e.target.t = setTimeout(() => commit(c), 500); };
const copy = async () => { const s = D.label(cur().code, cur().name); try { await navigator.clipboard.writeText(s); return true; } catch (e) { getSelection().selectAllChildren($('#code')); return document.execCommand('copy'); } };
$('#copy').onclick = async () => say(await copy() ? 'Copied. Paste it in The House, or anywhere.' : 'Copying was refused. The code is selected, so press Command C.');
$('#house').onclick = async () => { if (st.opt.away === 'house') { setAway(''); return say(cur().name + ' is back.'); } const ok = await copy(); keepCat(); setAway('house'); say(ok ? cur().name + "'s code is copied. Paste it in The House." : 'Copy the code above by hand and paste it in The House.'); };
$('#bring').onclick = () => { const p = D.parse($('#paste').value); if (!p) return say("That code doesn't check out. Look for a missing or changed letter."); const k = alive().find(c => c.code === p.code); $('#paste').value = ''; use(k || make(p.code, p.name)); say(cur().name + (k ? ' was already saved, and is out now.' : ' is here. Press Save to keep it.')); };
$('#paste').onkeydown = e => { if (e.key === 'Enter') $('#bring').click(); };
$('#raised').onclick = raise; $('#sayf').onsubmit = e => { e.preventDefault(); const w = $('#word'); if (st.opt.away) { say(cur().name + ' is not on the screen.'); return; } hear(w.value); w.value = ''; }; $('#treat').onclick = () => teach(1); $('#no').onclick = () => teach(-1); $('#show').onclick = () => teach(1, $('#mean').value);
$('#when').onchange = () => { $('#at').hidden = $('#when').value !== 'time'; };
$('#habf').onsubmit = e => { e.preventDefault(); const c = cur(), h = { when: $('#when').value, act: $('#then').value }; if (h.when === 'time') h.at = $('#at').value || '22:00'; if (c.habits.length < 20) c.habits.push(h); keepCat(); commit(c); };
$('#box').onclick = () => flip('box'); $('#stay').onclick = () => flip('stay'); $('#hide').onclick = () => setAway(st.opt.away ? '' : 'hidden');

/* ---------- in the installed app ---------- */
const menuCat = (c, w) => { c.width = c.height = w; const g = c.getContext('2d'), k = w / 18; g.scale(k, k); g.beginPath(); g.moveTo(2.2, 2); g.lineTo(6.4, 5); g.quadraticCurveTo(9, 4.3, 11.6, 5); g.lineTo(15.8, 2); g.quadraticCurveTo(16.8, 7, 16, 10); g.bezierCurveTo(15.4, 17.4, 2.6, 17.4, 2, 10); g.quadraticCurveTo(1.2, 7, 2.2, 2); g.fill(); g.globalCompositeOperation = 'destination-out'; for (const X of [6.2, 11.8]) { g.beginPath(); g.ellipse(X, 9.4, 1.15, 1.6, 0, 0, 7); g.fill(); } g.beginPath(); g.moveTo(8, 12); g.lineTo(10, 12); g.lineTo(9, 13.2); g.fill(); return c.toDataURL(); };
function icon() { const c = el('canvas', { width: 256, height: 256 }), g = c.getContext('2d'); g.fillStyle = '#f4b93a'; g.beginPath(); g.roundRect(12, 12, 232, 232, 54); g.fill(); g.save(); g.clip(); D.draw(g, D.decode('CAT-1B2M-25M8-5H04-P5'), { x: 124, y: 236, scale: 2.15, pose: 'sit', look: { x: .4, y: 0 } }); g.restore(); return c.toDataURL('image/png'); }
const LOOK = { frame: false, transparent: true, hasShadow: false, alwaysOnTop: true, dragHeight: 0, movable: false, resizable: false, maximizable: false, minimizable: false, fullscreenable: false, roundedCorners: false, width: 460, height: 600, minWidth: 120, minHeight: 120 };
// prints the windows on the screen every 2 seconds, front to back, for 10 minutes. Positions only.
const SEE = `ObjC.import('CoreGraphics');ObjC.import('Foundation');function run(){const out=$.NSFileHandle.fileHandleWithStandardOutput;for(let i=0;i<300;i++){const l=ObjC.deepUnwrap(ObjC.castRefToObject($.CGWindowListCopyWindowInfo(17,0)))||[];const r=l.filter(w=>w.kCGWindowLayer===0&&w.kCGWindowAlpha>0.1&&!['WindowManager','Window Server','Dock','Control Center','Notification Center','loginwindow'].includes(w.kCGWindowOwnerName)).map(w=>[w.kCGWindowNumber,w.kCGWindowBounds.X,w.kCGWindowBounds.Y,w.kCGWindowBounds.Width,w.kCGWindowBounds.Height]);out.writeData($(JSON.stringify(r)+'\\n').dataUsingEncoding(4));$.NSThread.sleepForTimeInterval(2)}}`;
// most windows start near the top of the screen: there it lies across the title bar, also when the window fills the screen and hides every icon. Above the menu bar means a full-screen app, which it stays out of
function shelves(list, at) { // the parts of window tops that nothing in front covers
  const out = []; list.forEach(([id, X, Y, w, h], i) => { const y0 = Y - at.y; if (w < 160 || h < 80 || y0 > H - 60 || y0 < -10) return; const low = y0 < 112 * K, y = low ? Math.max(y0, 72 * K) : y0;
    let parts = [[X - at.x, X - at.x + w]]; for (const [, a, b, c, d] of list.slice(0, i)) if (Y > b - 4 && Y < b + d) { const l = a - at.x, r = l + c; parts = parts.flatMap(([p, q]) => r <= p || l >= q ? [[p, q]] : [[p, l], [r, q]].filter(([m, n]) => n > m)); }
    for (let [p, q] of parts) { p = Math.max(p, 40); q = Math.min(q, W - 40); if (q - p > 140 * K) out.push({ id, a: p, b: q, y, low }); } }); return out; }
let winL = [], rects = [], icons = [], isize = 64; const mine = () => root.classList.contains('app') && st.opt.perches[st.opt.screen] || [];
// a perch by hand is {id, x, y, w}; one on the right half also keeps r, its distance from the right edge, since that is where a Mac lines its icons up
const spot = (id, a, y, w) => { const low = y < 112 * K; return { id, a, b: a + w, y: low ? Math.max(y, 72 * K) : y, low, perch: 1 }; }, left = p => p.r != null ? W - p.r : p.x;
const found = () => icons.map(([a, b], i) => ({ id: 'i' + i, x: a - isize / 2 - 8 + st.opt.off.x, y: b - isize / 2 + st.opt.off.y, w: isize + 16 })), inside = p => p.y > 0 && p.y < H - 30 && p.x > -p.w / 2 && p.x + p.w / 2 < W;
function relay() { // everything it can stand on now
  const free = p => !rects.some(([, a, b, w, h]) => p.x + p.w / 2 > a && p.x + p.w / 2 < a + w && p.y > b && p.y < b + h);
  ledges = [...winL, ...mine().map(p => ({ id: p.id, x: left(p), y: p.y, w: p.w })).filter(inside).map(p => spot(p.id, p.x, p.y, p.w)), ...found().filter(p => inside(p) && free(p)).map(p => spot(p.id, p.x, p.y, p.w))];
  if (seg) { const s = ledges.find(L => Math.abs(L.y - seg.y) < 3 && x > L.a - 6 && x < L.b + 6); if (s) seg = s; else if (!(steps[0] && steps[0].k === 'hop')) { steps = [{ k: 'hop', x, y: null }, be('sit', 3)]; seg = null; wake(); } } }
let nWin = 0; function gotWindows(list, at) { list = list.filter(([, a, b, w, h], i) => !(w >= W && h > H + 20 && b < at.y - 10 && list.slice(i + 1).some(o => o[4] < H))); /* a helper's see-through sheet over the whole screen hides nothing */ nWin = list.length; winL = shelves(list, at); rects = list.map(([i, a, b, w, h]) => [i, a - at.x, b - at.y, w, h]); relay(); }
// asks Finder for the size of desktop icons and where each one's middle is. No names.
const ICONS = `tell application "Finder"
set s to 64
try
set s to icon size of icon view options of window of desktop
end try
set o to s as text
repeat with p in (get desktop position of every item of desktop)
try
set o to o & ";" & ((item 1 of p) as integer) & "," & ((item 2 of p) as integer)
end try
end repeat
return o
end tell`;
function gotIcons(text, at) { const l = String(text).trim().split(';'), n = parseFloat(l[0]); if (!(n > 8 && n < 600)) return false; isize = n; icons = l.slice(1).map(s => s.split(',').map(Number)).filter(p => p.length === 2 && p.every(isFinite) && p[1] > -1).map(([a, b]) => [a - at.x, b - at.y]).slice(0, 300); relay(); return true; }

/* ---------- what it can see, in words ---------- */
let eyes = {}; // what the two lookups last answered
const ago = t => { const s = Math.round((Date.now() - t) / 1000); return s < 3 ? 'just now' : s < 90 ? s + ' seconds ago' : Math.round(s / 60) + ' minutes ago'; };
function hints() { const o = st.opt, on = o.wins && root.classList.contains('app'), see = $('#wsee'); see.hidden = !on; $('#wlook').hidden = !on;
  if (on) { const f = icons.length ? found().filter(inside) : [], u = ledges.filter(L => /^i\d/.test(L.id)).length, wins = new Set(winL.map(L => L.id)).size, late = t => t && Date.now() - t > 15000;
    $('#wsee1').textContent = eyes.off ? 'Windows: not looking, because full access is off for this version. Switch this off and on again, and choose Allow.' : eyes.w === 'ok' ? 'Windows: ' + nWin + ' open, room to climb on ' + wins + '. Looked ' + ago(eyes.wAt) + '.' : eyes.w === 'fail' ? 'Windows: no answer from macOS (' + eyes.wWhy + '). ' + (eyes.wWhy === 'no access' ? 'Switch this off and on again, and choose Allow.' : 'Trying again in 5 minutes.') : late(eyes.wAsk) ? 'Windows: asked ' + ago(eyes.wAsk) + ', and macOS has not answered.' : 'Windows: looking.';
    $('#wsee2').textContent = eyes.off ? 'Folders and icons: not looking, for the same reason.' : eyes.i === 'ok' ? 'Folders and icons: ' + icons.length + ' found, ' + u + ' it can reach now' + (f.length > u ? ', ' + (f.length - u) + ' behind windows' : '') + (icons.length > f.length ? ', ' + (icons.length - f.length) + ' off this screen' : '') + '. Looked ' + ago(eyes.iAt) + '.' : eyes.i === 'fail' ? 'Folders and icons: Finder said no (' + eyes.iWhy + '). ' + (eyes.iWhy === '-1743' ? 'In System Settings, Privacy & Security, Automation, let Claude control Finder. If it is not listed there, mark perches instead.' : eyes.iWhy === 'no access' ? 'Switch this off and on again, and choose Allow.' : 'Mark perches instead, and tell Claude the number in brackets.') : late(eyes.iAsk) ? 'Folders and icons: asked ' + ago(eyes.iAsk) + ', no answer yet. macOS may be waiting for you to let Claude control Finder.' : 'Folders and icons: looking.'; }
  const c = cur(), e = $('#ehint'); e.textContent = c.raised ? c.name + ' is Raised by Hand, so it does only what you teach it, at any energy.' : o.stay ? 'Stay in one place is on, so ' + c.name + ' won\'t walk at any energy.' : root.classList.contains('app') && !ledges.length ? icons.length ? 'Windows are covering all your folders and icons, so ' + c.name + ' has nowhere to climb right now.' : c.name + ' has nowhere to climb yet. Mark perches gives it places to go.' : ''; e.hidden = !e.textContent; }
setInterval(() => { if (root.classList.contains('open')) hints(); }, 1000);

/* ---------- marking perches ---------- */
function marks(done) { // shows them all to drag about; done() runs at the end
  const box = $('#marks'), list = $('#mlist'), all = st.opt.perches[st.opt.screen] = mine().map(p => ({ ...p, x: left(p) }));
  const drag = (e, el, move) => { e.preventDefault(); e.stopPropagation(); const x0 = e.clientX, y0 = e.clientY; el.setPointerCapture(e.pointerId); const mv = v => move(v.clientX - x0, v.clientY - y0), up = () => { el.removeEventListener('pointermove', mv); }; el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up, { once: true }); el.addEventListener('pointercancel', up, { once: true }); };
  const put = (n, p) => { n.style.left = p.x + 'px'; n.style.top = p.y + 'px'; n.style.width = p.w + 'px'; n.style.height = Math.min(76, p.w) + 'px'; };
  const show = () => { list.replaceChildren(...all.map((p, i) => { const end = el('i', {}), n = el('div', { className: 'perch', tabIndex: 0, role: 'group', ariaLabel: 'Perch ' + (i + 1) + ', move it with the arrow keys' }, end, el('button', { type: 'button', textContent: 'Remove', onclick: () => { all.splice(all.indexOf(p), 1); show(); } })); put(n, p);
      const set = (a, b) => { p.x = clamp(a, 0, W - 40); p.y = clamp(b, 4, H - 30); put(n, p); };
      n.onpointerdown = e => { if (e.target.closest('button')) return; const a = p.x, b = p.y; drag(e, n, (dx, dy) => set(a + dx, b + dy)); n.focus(); }; end.onpointerdown = e => { const w = p.w; drag(e, end, dx => { p.w = clamp(w + dx, 50, W - p.x); put(n, p); }); };
      n.onkeydown = e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], q = e.shiftKey ? 10 : 2; if (k) { e.preventDefault(); set(p.x + k[0] * q, p.y + k[1] * q); } }; return n; }),
    ...found().filter(inside).map(p => { const n = el('div', { className: 'perch found' }); put(n, p); n.onpointerdown = e => { const o = { ...st.opt.off }, all = [...list.querySelectorAll('.found')], was = all.map(q => [q.offsetLeft, q.offsetTop]); drag(e, n, (dx, dy) => { st.opt.off = { x: o.x + dx, y: o.y + dy }; all.forEach((q, i) => { q.style.left = was[i][0] + dx + 'px'; q.style.top = was[i][1] + dy + 'px'; }); }); }; return n; })); $('#mfound').hidden = !icons.length; };
  const n0 = Date.now().toString(36); let n = 0; box.onpointerdown = e => { if (e.target !== box && e.target !== list || all.length >= 80) return; e.preventDefault(); all.push({ id: 'p' + n0 + n++, x: clamp(e.clientX - 40, 0, W - 80), y: clamp(e.clientY - 26, 4, H - 30), w: 80 }); show(); };
  const end = () => { for (const p of all) { if (p.x + p.w / 2 > W / 2) p.r = W - p.x; else delete p.r; } box.hidden = true; removeEventListener('keydown', esc); relay(); commit(); if (ledges.some(L => L.perch) && !cur().raised && !st.opt.stay && !hide()) { ledges = ledges.filter(L => L.perch); steps = mount(); for (const s of steps) if (s.k === 'go') s.run = true; relay(); wake(); } done(); }, esc = e => { if (e.key === 'Escape') { e.stopImmediatePropagation(); end(); } };
  $('#mclear').onclick = () => { all.length = 0; show(); }; $('#mdone').onclick = end; addEventListener('keydown', esc); box.hidden = false; show(); }
async function app(d) {
  root.classList.add('app'); $('#winrow').hidden = false; $('#quit').hidden = false; d.app.dock.setIcon(icon()).catch(console.error);
  const ask = (h, p, b, fn) => { root.classList.remove('app'); root.classList.add('ask'); stage.hidden = true; $('#ask h2').textContent = h; $('#ask p').textContent = p; const B = $('#ask button'); B.hidden = !b; B.textContent = b || ''; $('#ask').scrollTop = 0; B.onclick = fn; ready = false; portrait($('#ask canvas'), looks, 'sit', 1.5); };
  // The opening screen needs room for its button. A window left at cat size, or one that can't be resized, gets a plain window's options back; if that is refused it is just made bigger, and tried again whenever it comes to the front.
  const PLAIN = { titleBarStyle: 'default', resizable: true, movable: true, minimizable: true, maximizable: true, fullscreenable: false, width: 460, height: 600, minWidth: 400, minHeight: 460 }, roomy = async () => { const b = await d.window.getBounds(); return b.width >= 400 && b.height >= 440; };
  let ready = false, growing = false; const grow = async plain => { if (growing || !asking() || document.hidden) return; growing = true; try { if (await roomy()) return;
      if (plain) { let l = []; try { l = JSON.parse(localStorage.getItem('desk-cat-plain') || '[]').filter(t => Date.now() - t < 60000); } catch (e) {} if (l.length < 2) { let kept = false; try { localStorage.setItem('desk-cat-plain', JSON.stringify([...l, Date.now()])); kept = true; } catch (e) {} if (kept) try { const r = await d.window.setOptions(PLAIN); if (r && r.reloading) return; } catch (e) { console.warn(e); } } } // counted, so it can never reload in a circle
      for (const go of [() => d.window.place({ anchor: 'center', width: 460, height: 600 }), () => d.window.setBounds({ x: 120, y: 80, width: 460, height: 600 })]) { if (!asking() || await roomy()) return; try { await go(); await new Promise(r => setTimeout(r, 120)); } catch (e) { console.warn(e); } } } catch (e) { console.warn(e); } finally { growing = false; } };
  let plainly = false; for (const [t, e] of [[window, 'focus'], [document, 'visibilitychange']]) t.addEventListener(e, () => { if (asking()) grow(plainly); });
  const start = async () => { const s = await d.permissions.state('overlay').catch(() => 'unavailable');
    if (s === 'granted') return out(); if (s === 'unavailable') { ask('One moment', 'The Claude app is still signing in.', 'Try again', () => location.reload()); setTimeout(async () => { if (await d.permissions.state('overlay').catch(() => '') !== 'unavailable') start(); else { grow(false); setTimeout(start, 3000); } }, 3000); return; }
    plainly = true; setTimeout(() => grow(true), 0);
    if (s === 'denied') return ask(cur().name + ' is stuck in here', 'It needs permission to float over other windows.', 'Open permissions', () => d.permissions.manage().then(start, console.error));
    ask(cur().name + ' is ready', st.opt.wins ? 'Claude will ask up to three times: to float over your other windows, for a small cat face in the menu bar, and for full access, because Find folders and windows by itself is on.' : 'Claude will ask twice: once to float over your other windows, and once for a small cat face in the menu bar, which is how you reach the cat.', 'Let the cat out', async () => { try { await d.permissions.request(['overlay', 'menu-bar', ...(st.opt.wins ? ['full-access'] : [])]); } catch (e) { console.error(e); } start(); }); };
  let at = { x: 0, y: 0 }, screens = 1, open = false, ignoring = null, busy = false, marking = false, tray = false, proc = null, lastMenu = '';
  const through = v => { if (v === ignoring) return; ignoring = v; d.window.setIgnoreMouseEvents(v).catch(e => { ignoring = null; console.error(e); }); };
  // The window is only as big as the cat and moves with it, since macOS takes the Install button off its pop-ups while another app's window covers them.
  // It fills the screen only while the panel or the perches are open. If the Claude app won't move it, it stays full size.
  let full = false, always = false, sent = '', want = null, pumping = null, fails = 0, least = [0, 0];
  const pump = async () => { await null; while (want) { const b = want; want = null; const k = JSON.stringify(b); if (k === sent) continue; sent = k; try { await d.window.setBounds(b); fails = 0; } catch (e) { sent = ''; console.error(e); if (++fails > 2 && !always) { always = true; want = whole(); } else if (fails > 5) break; } } pumping = null; };
  const send = b => { want = b; return pumping = pumping || pump(); }, whole = () => ({ x: at.x, y: at.y, width: W, height: H });
  const size = () => [Math.min(W, Math.max(Math.round(CW * K), least[0])), Math.min(H, Math.max(Math.round(CH * K), least[1]))], little = (px, py) => { const [w, h] = size(); org = { x: clamp(px, 0, W - w), y: clamp(py, 0, H - h) }; return send({ x: at.x + org.x, y: at.y + org.y, width: w, height: h }); };
  carry = (px, py) => { if (!ready) { org = { x: 0, y: 0 }; return; } if (full || always) { org = { x: 0, y: 0 }; return; } little(px, py); };
  const measure = async () => { if (full || always || least[2] === K) return; least = [0, 0]; await little(Math.round(x - 120 * K), Math.round(y - 185 * K)); const b = await d.window.getBounds(), [w, h] = size(); if (full) return; least = [Math.ceil(b.width) > w + 1 ? Math.ceil(b.width) : 0, Math.ceil(b.height) > h + 1 ? Math.ceil(b.height) : 0, K]; if (b.width < w - 2 || b.height < h - 2) { always = true; org = { x: 0, y: 0 }; send(whole()); } }; // the app may keep a window from getting so small
  const spread = async () => { if (shifting) return; shifting = true; stage.hidden = true; while (full !== (open || marking)) { full = open || marking; if (full) { org = { x: 0, y: 0 }; await send(whole()); } else { least[2] = 0; if (!hide()) paint(now()); else little(0, H); await pumping; } await new Promise(r => setTimeout(r, 50)); } shifting = false; wake(); };
  const place = async () => { if (!ready) return; const all = await d.screen.getAllDisplays(); screens = all.length; $('#screen').hidden = screens < 2; const a = all[st.opt.screen % all.length].workArea, moved = a.x !== at.x || a.y !== at.y || !area || a.width !== W || a.height !== H; at = { x: a.x, y: a.y }; area = { width: a.width, height: a.height }; if (moved) { fit(); relay(); sent = ''; if (full || always) await send(whole()); else wake(); } await measure(); };
  const panel = async v => { open = v; if (v) { await spread(); if (!open) return; root.classList.add('open'); through(false); d.window.show().catch(console.error); drawn = ''; render(); loop(); } else { root.classList.remove('open'); through(true); if (document.activeElement) document.activeElement.blur(); loop(); await spread(); } };
  let pt = 0; const poll = async () => { if (!busy) { busy = true; try { const p = await d.screen.getCursorScreenPoint(); pointer(p.x - at.x, p.y - at.y); if (marking) through(false); else if (open && root.classList.contains('open')) { const r = $('main').getBoundingClientRect(); through(!(mouse.x >= r.left && mouse.x <= r.right && mouse.y >= r.top && mouse.y <= r.bottom)); } } catch (e) { console.error(e); } busy = false; } loop(); };
  const loop = () => { clearTimeout(pt); if (open || !hide()) pt = setTimeout(poll, open ? 120 : pose === 'sleep' && !cur().raised ? 1200 : 500); };
  const mark = async () => { if (marking) return; marking = true; if (open) panel(false); await spread(); through(false); d.window.show().catch(console.error); marks(() => { marking = false; through(true); loop(); spread(); }); loop(); };
  let it = 0; const seek = () => { clearTimeout(it); if (!st.opt.wins) return; if (hide() && !marking) { it = setTimeout(seek, 60000); return; } let o = ''; let er = ''; const p = d.childProcess.spawn('/usr/bin/osascript', ['-e', ICONS]); eyes.iAsk = Date.now(); p.stdout.on('data', s => { o += s; }); p.stderr.on('data', s => { er = (er + s).slice(-400); }); p.on('error', e => { console.error(e); eyes.i = 'fail'; eyes.iWhy = 'no access'; hints(); });
    p.on('exit', c => { if (!st.opt.wins) return; const ok = c === 0 && gotIcons(o, at), m = /\((-\d{2,6})\)/.exec(er); eyes.i = ok ? 'ok' : 'fail'; eyes.iWhy = m ? m[1] : c === 0 ? 'an answer I could not read' : 'code ' + c; if (ok) eyes.iAt = Date.now(); hints(); it = setTimeout(seek, ok ? 45000 : 300000); }); };
  const look = async () => { if (!st.opt.wins || proc) return; let buf = ''; const p = proc = d.childProcess.spawn('/usr/bin/osascript', ['-l', 'JavaScript', '-e', SEE]); let got = false; eyes.w = 'wait'; eyes.wAsk = Date.now(); hints();
    p.stdout.on('data', s => { buf += s; const l = buf.split('\n'); buf = l.pop(); if (l.length) try { gotWindows(JSON.parse(l[l.length - 1]), at); got = true; eyes.w = 'ok'; eyes.wAt = Date.now(); } catch (e) {} });
    const end = ok => { if (proc !== p) return; proc = null; if (st.opt.wins && got && ok !== false) return void setTimeout(look, 1000); winL = []; rects = []; relay(); eyes.w = 'fail'; eyes.wWhy = why; hints(); if (st.opt.wins) setTimeout(look, 300000); }; // it stops every 10 minutes and starts again
    let why = ''; p.stderr.on('data', s => { const m = /\((-\d{2,6})\)/.exec(s); if (m) why = m[1]; }); p.on('exit', c => { why = why || 'code ' + c; end(); }); p.on('error', e => { console.error(e); why = 'no access'; end(false); }); };
  $('#wins').onclick = () => { st.opt.wins = !st.opt.wins; if (st.opt.wins) { eyes = {}; look(); seek(); } else { clearTimeout(it); icons = []; eyes = {}; if (proc) { const p = proc; proc = null; p.kill().catch(() => {}); } gotWindows([], at); } commit(); };
  $('#screen').onclick = () => { st.opt.screen = (st.opt.screen + 1) % screens; keep(); seg = null; place().then(render, console.error); }; $('#mark').onclick = mark; $('#wlook').onclick = () => { if (!proc) { eyes = {}; look(); } seek(); hints(); }; $('#close').onclick = () => panel(false); addEventListener('keydown', e => { if (e.key === 'Escape' && open) panel(false); });
  const items = () => { const c = cur(), o = st.opt, w = Object.keys(c.words).filter(w => best(c.words[w])[0]).slice(0, 30), l = alive(); return [{ label: 'Open Desk Cat', click: () => panel(true) }, { type: 'separator' }, o.away ? { label: 'Bring ' + c.name + ' back', click: () => setAway('') } : { label: 'Hide ' + c.name, click: () => setAway('hidden') }, ...(o.away || o.stay ? [] : [{ label: 'Do the box trick', click: () => perform('box') }]), { label: 'Mark perches', click: mark }, { label: 'Stay in one place', type: 'checkbox', checked: !!o.stay, click: () => flip('stay') },
      ...(c.raised && w.length && !o.away ? [{ label: 'Say', submenu: w.map(k => ({ label: k, click: () => hear(k) })) }] : []), { label: 'Raised by Hand', type: 'checkbox', checked: !!c.raised, click: raise }, { type: 'separator' }, { label: 'Art style', submenu: Object.keys(ARTS).map(k => ({ label: ARTS[k], type: 'radio', checked: o.art === k, click: () => setArt(k) })) }, { label: 'Energy', submenu: Object.keys(ENERGY).map(k => ({ label: ENERGY[k].name, type: 'radio', checked: E() === ENERGY[k], click: () => setEnergy(k) })) }, { label: 'New random cat', click: fresh }, ...(l.length ? [{ label: 'Saved cats', submenu: l.map(k => ({ label: k.name, type: 'radio', checked: k === c, click: () => use(k) })) }] : [])]; };
  const out = async () => { try { const r = await d.window.setOptions(LOOK); if (r && r.reloading) return; if (r && r.applied === 'next_open') { ask('Almost there', 'Quit Desk Cat and open it again.', '', null); return grow(false); } root.classList.remove('ask'); root.classList.add('app'); ready = true; through(true); await d.window.setVisibleOnAllWorkspaces(true).catch(console.error); await place(); fit(); x = rnd(.2, .7) * W; y = H; seg = null; relay(); }
    catch (e) { console.error(e); ask('That did not work', 'The Claude app said no to a see-through window. Try again, or check for an update to the Claude app.', 'Try again', start); return grow(false); }
    const pic = menuCat(el('canvas'), 72); appUp = () => { const m = items(), k = JSON.stringify(m); loop(); if (ready && hide() && !full && !always) little(0, H); if (k === lastMenu) return; lastMenu = k; d.Menu.setApplicationMenu([{ label: 'Cat', submenu: [...m, { type: 'separator' }, { role: 'hideOthers' }] }, { role: 'editMenu' }]).catch(console.error); d.tray.set({ icon: pic, toolTip: 'Desk Cat', menu: m }).then(() => { tray = true; }, e => { tray = false; console.error(e); }); };
    DeskCatApp.go = place; appUp(); wake(); addEventListener('focus', () => { if (!tray && !open) panel(true); }); setInterval(() => place().catch(console.error), 30000);
    if (st.opt.wins && await d.permissions.state('full-access').catch(() => '') === 'granted') { look(); seek(); } else if (st.opt.wins) { eyes = { off: 1 }; hints(); }
    let said = 0; try { said = localStorage.getItem('desk-cat-out'); localStorage.setItem('desk-cat-out', '1'); } catch (e) {} if (!said) panel(true); };
  start();
}

/* ---------- begin ---------- */
const litter = () => { const c = $('#litter'), w = c.clientWidth, h = c.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!w) return; c.width = w * d; c.height = h * d; const g = c.getContext('2d'), k = h / 112, n = Math.max(2, Math.floor(w / (120 * k))); g.scale(d, d); for (let i = 0; i < n; i++) sketch(g, D.decode(c.codes[i % 6]), { x: w * (i + .54) / n, y: h - 5, scale: k, pose: ['walk', 'sit', 'loaf', 'stretch', 'wash', 'sleep'][i % 6], t: i * 2, step: .15, look: { x: .4, y: 0 } }); };
$('#litter').codes = [1, 2, 3, 4, 5, 6].map(() => D.random()); litter(); addEventListener('resize', litter);
fit(); y = H; render(); face(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(face); wake(); setInterval(sense, 500);
window.DeskCatApp = { tick: update, paint, canvas: cv, jump: v => { x = v; y = H; seg = null; }, setEnergy, get st() { return st; }, get cat() { return { x, y, dir, pose, steps, seg, ledges, since }; }, perform, hear, habit, gotWindows, gotIcons, go: null, mount: () => { steps = mount(); wake(); }, set clock(v) { movedAt -= v; boredAt -= v; }, best };
addEventListener('pointermove', e => pointer(e.clientX, e.clientY)); link();
const seen = setTimeout(() => root.classList.remove('wait'), 5000);
(async () => { let d = null; try { d = window.claude && claude.use ? await claude.use('desktop') : null; } catch (e) { console.error(e); } if (d && d.window) { clearTimeout(seen); app(d); root.classList.remove('wait'); } else { root.classList.remove('wait'); const s = d && d.install ? await d.install.state().catch(() => '') : ''; if (s === 'available' || (s === 'installed' && d.install.open)) { const b = $('#inst'); b.hidden = false; b.textContent = s === 'installed' ? 'Open the app' : 'Install as app'; b.onclick = () => d.install[s === 'installed' ? 'open' : 'request']().catch(console.error); } } })();
}
