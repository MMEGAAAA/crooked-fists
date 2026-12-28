// Everything that bursts, flies and puffs. Places are in the ring (see ink.js), so it all moves with the camera.
import { INK, BONE, GOLD, TAU, rand, clamp, lerp, pick, dice, tint } from './ink.js';
import { star } from './stick.js';

const FONT = '"Avenir Next Condensed","Roboto Condensed","Arial Narrow",Impact,sans-serif';
export function text(c, s, x, y, size, col, { a = 1, tilt = 0, line = .2, align = 'center', max = 0 } = {}) {      // max: never wider than this
  c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(tilt); c.font = `900 ${size}px ${FONT}`; if (max) { const w = c.measureText(s).width; if (w > max) { size *= max / w; c.font = `900 ${size}px ${FONT}`; } } c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = size * line; c.strokeStyle = INK; c.strokeText(s, 0, 0); c.fillStyle = col; c.fillText(s, 0, 0); c.restore();
}
export class FX {
  constructor() { this.calm = false; this.clear(); }
  clear() { for (const k of ['drops', 'marks', 'puffs', 'stars', 'rings', 'words', 'bits', 'sparks', 'nums']) this[k] = []; this.lines = null; this.linesAt = -9; this.t = 0; }

  // d: which way the blow went (1 right). size: 1 is a normal punch
  hit(x, y, size = 1, d = 1, col = GOLD) {
    this.stars.push({ x, y, r: .072 * size, a: rand(0, 6), t: 0, len: .13 + size * .035, col, n: 8 + Math.round(size * 2), s: rand(1, 999) }); this.rings.push({ x, y, r: .05 * size, to: .20 * size, t: 0, len: .24, col: BONE });
    for (let i = 0; i < 5 + 7 * size; i++) { const a = rand(-1.05, 1.0), v = rand(.35, 1.5) * (.55 + size * .5); this.drops.push({ x, y, vx: Math.cos(a) * v * d, vy: Math.sin(a) * v + .35, r: rand(.0035, .0095) * (.7 + size * .35), col: INK, life: 2 }); }
    for (let i = 0; i < 4 + 3 * size; i++) { const a = rand(-.9, .9), v = rand(1.4, 3) * (.6 + size * .4); this.sparks.push({ x, y, vx: Math.cos(a) * v * d, vy: Math.sin(a) * v, t: 0, len: rand(.09, .2), w: .006 * size, col: i % 2 ? '#fff' : col }); }
    if (size > 1.5) this.focus(x, y, size);
  }
  // Lines that shoot in from the edges for the biggest moments.
  focus(x, y, size = 1.6) { if (this.calm || this.t - this.linesAt < .7) return; this.linesAt = this.t; this.lines = { x, y, t: 0, len: .14 + size * .03, s: rand(1, 999) }; }
  // Streaks that go up with him, or along the floor when his legs are swept away. d: which way
  streaks(x, y, d, up = true) { for (let i = 0; i < 12; i++) this.sparks.push(up ? { x: x + rand(-.14, .20) * d, y: y + rand(-.55, .15), vx: rand(.1, .5) * d, vy: rand(1.8, 4.2), t: 0, len: rand(.16, .34), w: rand(.004, .009), col: i % 3 ? '#fff' : GOLD } : { x: x + rand(-.25, .1) * d, y: rand(.02, .16), vx: rand(1.6, 3.6) * d, vy: rand(-.05, .25), t: 0, len: rand(.14, .28), w: rand(.004, .009), col: i % 3 ? '#fff' : GOLD }); }
  // Long flat lines behind somebody who slides or flies. d: which way he goes
  speed(x, d, y = .45) { for (let i = 0; i < 11; i++) this.sparks.push({ x: x - d * rand(.02, .34), y: y + rand(-.36, .42), vx: d * rand(2.2, 5), vy: 0, t: 0, len: rand(.12, .26), w: rand(.003, .008), col: i % 3 ? '#fff' : BONE }); }
  block(x, y, col) { this.rings.push({ x, y, r: .05, to: .24, t: 0, len: .26, col }, { x, y, r: .02, to: .15, t: 0, len: .2, col: '#fff' }); for (let i = 0; i < 8; i++) { const a = rand(0, TAU), v = rand(1, 2.2); this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, len: rand(.1, .2), w: .006, col: i % 2 ? '#fff' : col }); } }
  dust(x, y = 0, n = 4, size = 1, d = 0) { for (let i = 0; i < n; i++) { const s = d || (i % 2 ? 1 : -1); this.puffs.push({ x: x + rand(-.02, .02), y: y + .008, vx: s * rand(.08, .42) * size, vy: rand(.03, .22) * size, r: rand(.013, .026) * size, t: 0, len: rand(.3, .6), a: rand(0, 6) }); } }
  sweat(x, y, d) { for (let i = 0; i < 5; i++) this.drops.push({ x, y, vx: d * rand(.4, 1.5), vy: rand(.4, 1.3), r: rand(.004, .007), col: '#cfe6f2', life: 1.2, wet: true }); }
  word(s, x, y, col = GOLD, size = 1) { this.words = this.words.filter(w => Math.abs(w.x - x) > .75); this.words.push({ s, x, y, col, size, t: 0, a: rand(-.07, .07) }); }
  // how much damage a hit did: the harder, the bigger
  num(n, x, y, p, col = p > .7 ? '#ff8a2a' : p < .2 ? BONE : GOLD) { this.nums.push({ s: String(Math.max(1, Math.round(n))), x: x + rand(.10, .16), y: y + .03, vx: rand(.25, .45), vy: rand(.45, .65), size: .55 + p * .95, col, t: 0, a: rand(-.12, .12) }); if (this.nums.length > 7) this.nums.shift(); }
  confetti(x, n = 90) { for (let i = 0; i < n; i++) this.bits.push({ x: x + rand(-1.5, 1.5), y: rand(1.3, 2.4), vx: rand(-.2, .2), vy: rand(-.5, -.1), a: rand(0, 6), va: rand(-7, 7), p: rand(0, 6), w: rand(.012, .024), col: pick([GOLD, '#e8573f', '#3f7bf0', '#2fae83', BONE]) }); }

  step(dt, real) {
    this.t += real; const age = (A, d) => { for (const q of A) q.t += d; return A.filter(q => q.t < q.len); };
    this.stars = age(this.stars, real); this.rings = age(this.rings, real); if (this.lines && (this.lines.t += real) > this.lines.len) this.lines = null;
    for (const q of this.nums) { q.t += real; q.x += q.vx * real; q.y += q.vy * real; q.vy -= 1.1 * real; } this.nums = this.nums.filter(q => q.t < .8);
    for (const w of this.words) w.t += real; this.words = this.words.filter(w => w.t < 1.05);
    for (const p of this.sparks) { p.t += real; p.x += p.vx * real; p.y += p.vy * real; p.vx *= Math.exp(-real * 5); p.vy *= Math.exp(-real * 5); } this.sparks = this.sparks.filter(p => p.t < p.len);
    for (const p of this.drops) { p.vy -= 3.4 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; if (p.y < 0 && p.vy < 0) { p.life = 0; if (!p.wet && Math.random() < .6) this.marks.push({ x: p.x, z: rand(-.35, 1), r: p.r * rand(.8, 1.6), a: rand(-.3, .3), t: 0, len: rand(3, 6) }); } } this.drops = this.drops.filter(p => p.life > 0); this.marks = age(this.marks, dt);
    for (const p of this.puffs) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.exp(-dt * 4.5); p.vy *= Math.exp(-dt * 3); } this.puffs = this.puffs.filter(p => p.t < p.len);
    for (const p of this.bits) { p.vy += (-.32 - p.vy) * Math.min(1, dt * 2); p.x += (p.vx + Math.sin(this.t * 2.2 + p.p) * .10) * dt; p.y += p.vy * dt; if (p.y < 0) { p.y = 0; p.vx = 0; p.gone = (p.gone || 0) + dt; } else p.a += p.va * dt; } this.bits = this.bits.filter(p => !(p.gone > 3));
  }

  floor(c, v) { c.fillStyle = '#140e0e'; for (const m of this.marks) { c.globalAlpha = .42 * Math.min(1, (m.len - m.t) * .8); c.beginPath(); c.ellipse(v.X(m.x), v.floor + m.z * v.u * .06, m.r * 1.8 * v.u, m.r * .55 * v.u, m.a, 0, TAU); c.fill(); } c.globalAlpha = 1; }
  over(c, v) {
    const u = v.u;
    for (const p of this.puffs) { const k = p.t / p.len, r = p.r * u * (1 + k * 1.9), X = v.X(p.x), Y = v.Y(p.y); c.globalAlpha = (1 - k) * .75; c.fillStyle = '#e9dfcf'; c.beginPath(); c.arc(X, Y, r, 0, TAU); c.fill(); c.globalAlpha = (1 - k) * .6; c.strokeStyle = 'rgba(40,28,22,.8)'; c.lineWidth = Math.max(1, u * .0032); c.beginPath(); c.arc(X, Y, r, p.a, p.a + 3.6); c.stroke(); } c.globalAlpha = 1;
    for (const p of this.drops) { c.fillStyle = p.col; c.beginPath(); c.ellipse(v.X(p.x), v.Y(p.y), p.r * u * (1 + Math.hypot(p.vx, p.vy) * .5), p.r * u * .8, Math.atan2(-p.vy, p.vx), 0, TAU); c.fill(); }
    for (const r of this.rings) { const k = r.t / r.len, q = 1 - (1 - k) ** 2.4, R = lerp(r.r, r.to, q) * u; for (const [w, col] of [[.030, INK], [.017, r.col]]) { c.globalAlpha = 1 - k * k; c.strokeStyle = col; c.lineWidth = Math.max(.5, w * u * (1 - k)); c.beginPath(); c.arc(v.X(r.x), v.Y(r.y), R, 0, TAU); c.stroke(); } } c.globalAlpha = 1;
    c.lineCap = 'round'; for (const p of this.sparks) { const k = p.t / p.len, X = v.X(p.x), Y = v.Y(p.y), l = .035 * u * (1 - k); for (const [w, col] of [[2.2, INK], [1, p.col]]) { c.strokeStyle = col; c.lineWidth = p.w * u * w * (1 - k * .7); c.beginPath(); const h = Math.hypot(p.vx, p.vy) || 1; c.moveTo(X, Y); c.lineTo(X - p.vx / h * l * h * .7, Y + p.vy / h * l * h * .7); c.stroke(); } }
    for (const s of this.stars) { const k = s.t / s.len, rnd = dice(s.s), g = k < .22 ? .55 + k * 2.4 : 1.08 - (k - .22) * .25, X = v.X(s.x), Y = v.Y(s.y), R = s.r * u * g; c.globalAlpha = k > .7 ? (1 - k) / .3 : 1; star(c, X, Y, R * 1.18, s.a, s.col, rnd, s.n, .52, .16); if (k < .62) star(c, X, Y, R * .74, s.a + .3, '#fff', rnd, s.n, .55, .0001); } c.globalAlpha = 1;
    for (const p of this.bits) { c.save(); c.translate(v.X(p.x), v.Y(p.y)); c.rotate(p.a); c.scale(1, p.gone ? .35 : Math.cos(this.t * 6 + p.p)); c.fillStyle = p.col; c.globalAlpha = p.gone > 2 ? 3 - p.gone : 1; c.fillRect(-p.w * u / 2, -p.w * u * .32, p.w * u, p.w * u * .64); c.restore(); }
  }
  // words go on top of the light, and stay on the screen
  say(c, v) {
    const u = v.u; for (const w of this.words) { const p = w.t < .1 ? 1.5 - w.t * 5 : 1, size = Math.min(v.W * .062, u * .092) * w.size * p, X = v.X(w.x); c.font = `900 ${size}px ${FONT}`; const h = c.measureText(w.s).width / 2 + size * .3; text(c, w.s, clamp(X, h, v.W - h), Math.max(v.H * .19, v.Y(w.y)) - w.t * u * .06, size, w.col, { a: Math.min(1, (1.05 - w.t) * 4), tilt: w.a }); }
    for (const q of this.nums) { const k = q.t < .08 ? 1.7 - q.t * 8.75 : 1; text(c, q.s, v.X(q.x), Math.max(v.H * .16, v.Y(q.y)), Math.min(v.W * .085, v.u * .115) * q.size * k, q.col, { a: Math.min(1, (.8 - q.t) * 5), tilt: q.a }); }
  }
  // drawn between the ring and the fighters, so they stay readable
  under(c, v) {
    const L = this.lines; if (!L) return; const k = L.t / L.len, rnd = dice(L.s + Math.floor(L.t / .045)), X = v.X(L.x), Y = v.Y(L.y), far = Math.hypot(v.W, v.H), near = v.u * (.34 + k * .3); c.save(); c.globalAlpha = (1 - k) * .8;
    for (let i = 0; i < 54; i++) { const a = i / 54 * TAU + rnd() * .1, w = .012 + (rnd() + .5) * .026, r = near * (1 + (rnd() + .5) * .9); c.fillStyle = i % 3 ? 'rgba(255,250,238,.85)' : INK; c.beginPath(); c.moveTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); c.lineTo(X + Math.cos(a - w) * far, Y + Math.sin(a - w) * far); c.lineTo(X + Math.cos(a + w) * far, Y + Math.sin(a + w) * far); c.fill(); } c.restore();
  }
}
