// The ring: a painted place, a crowd that reacts, ropes that give, and the light.
import { INK, BONE, rand, clamp, lerp, tint, TAU, dice } from './ink.js';
export const EDGE = 1.62;                       // how far the fighters can go from the middle
const POST = 1.92, ROPES = [.23, .41, .59];

const rough = (x, P, o = {}) => {               // a shape with an unsteady hand
  const j = o.j ?? 2, R = () => rand(-j, j); x.beginPath(); P.forEach((p, i) => { if (!i) return x.moveTo(p[0] + R(), p[1] + R()); const q = P[i - 1]; x.quadraticCurveTo((p[0] + q[0]) / 2 + R() * 1.5, (p[1] + q[1]) / 2 + R() * 1.5, p[0] + R(), p[1] + R()); });
  if (o.close !== false) x.closePath(); if (o.fill) { x.fillStyle = o.fill; x.fill(); } if (o.line) { x.strokeStyle = o.line; x.lineWidth = o.w || 3; x.lineJoin = x.lineCap = 'round'; x.stroke(); }
};
const box = (a, b, w, h) => [[a, b], [a + w, b], [a + w, b + h], [a, b + h]];
const disc = (x, a, b, r, o) => rough(x, Array.from({ length: 18 }, (_, i) => [a + Math.cos(i / 18 * TAU) * r, b + Math.sin(i / 18 * TAU) * r]), o);

const SETS = {
  gym(x, w, h, t) {                              // tall window, hanging bags
    const L = 'rgba(20,17,15,.34)'; rough(x, box(0, h * .62, w, h * .5), { fill: 'rgba(0,0,0,.10)' }); rough(x, box(0, h * .60, w, 9), { fill: 'rgba(255,255,255,.12)' });
    for (const a of [.20, .64]) { const W = w * .15, X = w * a, Y = h * .10, Hh = h * .44; rough(x, box(X - 8, Y - 8, W + 16, Hh + 16), { fill: 'rgba(20,30,32,.35)', line: L, w: 4 }); for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) rough(x, box(X + i * W / 3 + 4, Y + k * Hh / 4 + 4, W / 3 - 8, Hh / 4 - 8), { fill: `rgba(226,240,228,${rand(.42, .62)})`, j: 1.5 }); x.fillStyle = 'rgba(240,248,225,.09)'; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + W, Y); x.lineTo(X + W * 1.9, h); x.lineTo(X + W * .5, h); x.fill(); }
    for (const [a, l] of [[.10, .30], [.46, .26], [.86, .33]]) { const X = w * a, Y = h * l, r = h * .055; rough(x, [[X, 0], [X + 3, Y]], { close: false, line: L, w: 5 }); rough(x, [[X - r, Y], [X + r, Y], [X + r * 1.08, Y + h * .33], [X, Y + h * .36], [X - r * 1.08, Y + h * .33]], { fill: '#8d4a3a', line: L, w: 5 }); rough(x, box(X - r, Y + h * .10, r * 2, h * .03), { fill: 'rgba(246,241,232,.5)' }); rough(x, box(X - r * .7, Y + 6, r * .4, h * .28), { fill: 'rgba(255,255,255,.14)' }); }
  },
  yard(x, w, h, t) {                              // low sun, fence, lanterns
    const L = 'rgba(40,22,8,.36)'; const g = x.createRadialGradient(w * .5, h * .42, 10, w * .5, h * .42, h * .62); g.addColorStop(0, 'rgba(255,236,178,.85)'); g.addColorStop(.35, 'rgba(255,214,130,.35)'); g.addColorStop(1, 'rgba(255,200,110,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); disc(x, w * .5, h * .42, h * .17, { fill: 'rgba(255,240,196,.95)', j: 3 });
    for (let i = 0, X = -10; X < w; i++) { const W = rand(38, 60), Y = h * .50 + rand(-14, 14); rough(x, [[X, Y + 12], [X + W / 2, Y - 8], [X + W, Y + 12], [X + W, h], [X, h]], { fill: `rgba(${rand(108, 132) | 0},${rand(70, 86) | 0},38,.92)`, line: L, w: 3 }); if (i % 3 === 0) disc(x, X + W * .5, Y + rand(60, 150), 5, { line: L, w: 2 }); X += W + rand(1, 6); }
    for (const y of [.10, .20]) { const n = 9; for (let i = 0; i < n; i++) { const X = w * (i + .5) / n, Y = h * y + Math.sin(i * 1.1) * 14 + 22; if (i % 2 === (y > .15 ? 1 : 0)) { rough(x, [[X, Y - 26], [X, Y]], { close: false, line: L, w: 3 }); disc(x, X, Y + 20, 21, { fill: i % 3 ? '#d9694a' : '#f0d9a0', line: L, w: 4 }); x.strokeStyle = L; x.lineWidth = 2; for (const q of [-8, 0, 8]) { x.beginPath(); x.ellipse(X, Y + 20, Math.abs(q) + 3, 21, 0, 0, TAU); x.stroke(); } } } rough(x, Array.from({ length: 24 }, (_, i) => [w * i / 23, h * y + Math.sin(i * .9) * 7 - 4]), { close: false, line: L, w: 4 }); }
  },
  hall(x, w, h, t) {                              // a sports hall: high windows, pennants, a wall of bars
    const L = 'rgba(16,24,40,.34)'; rough(x, box(0, h * .60, w, h * .5), { fill: 'rgba(120,84,46,.42)' }); for (let i = 0; i < 26; i++) rough(x, box(w * i / 26, h * .60, 3, h * .5), { fill: 'rgba(20,14,10,.22)', j: 1 }); rough(x, box(0, h * .585, w, 12), { fill: 'rgba(255,255,255,.24)' });
    for (let i = 0; i < 6; i++) { const X = w * (.05 + i * .158), W = w * .11, Y = h * .07, Hh = h * .20; rough(x, box(X - 6, Y - 6, W + 12, Hh + 12), { fill: 'rgba(20,30,46,.35)', line: L, w: 4 }); for (let k = 0; k < 2; k++) rough(x, box(X + k * W / 2 + 4, Y + 4, W / 2 - 8, Hh - 8), { fill: `rgba(236,244,255,${rand(.5, .72)})`, j: 1.5 }); }
    for (const a of [.10, .72]) for (let i = 0; i < 7; i++) rough(x, box(w * a, h * (.34 + i * .036), w * .16, 7), { fill: '#b98a54', line: L, w: 2, j: 1 }); for (const a of [.095, .26, .715, .88]) rough(x, box(w * a, h * .32, 11, h * .28), { fill: '#8f683d', line: L, w: 2 });
    { const N = 15, P = []; for (let i = 0; i <= N; i++) P.push([w * i / N, h * .30 + Math.sin(i / N * Math.PI * 3) ** 2 * 26]); rough(x, P, { close: false, line: L, w: 3 }); P.slice(0, -1).forEach((p, i) => { const q = P[i + 1], m = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2; rough(x, [[p[0] + 8, p[1] + 2], [q[0] - 8, q[1] + 2], [m, y + 44]], { fill: ['#d8573f', '#efe0b4', '#3f7bb0'][i % 3], line: L, w: 3 }); }); }
    disc(x, w * .5, h * .43, h * .095, { fill: 'rgba(246,241,232,.85)', line: L, w: 5 }); disc(x, w * .5, h * .43, h * .06, { line: '#27518a', w: 9 }); rough(x, [[w * .5 - h * .03, h * .46], [w * .5, h * .40], [w * .5 + h * .03, h * .46]], { close: false, line: '#27518a', w: 8 });
  },
  gate(x, w, h, t) {                              // a round gate, bamboo, hills in the evening
    const L = 'rgba(36,14,22,.36)', g = x.createLinearGradient(0, 0, 0, h * .8); g.addColorStop(0, 'rgba(255,196,150,.42)'); g.addColorStop(1, 'rgba(255,170,150,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); disc(x, w * .74, h * .20, h * .075, { fill: 'rgba(255,236,206,.92)', j: 2 });
    for (const [y, col, n] of [[.44, 'rgba(118,72,92,.75)', 5], [.54, 'rgba(92,52,72,.85)', 4]]) { const P = [[-20, h]]; for (let i = 0; i <= n * 4; i++) P.push([w * i / (n * 4), h * (y - .10 * Math.sin(i / (n * 4) * Math.PI * n + y * 20) ** 2)]); P.push([w + 20, h]); rough(x, P, { fill: col, line: L, w: 3 }); }
    rough(x, box(-10, h * .50, w + 20, h * .5), { fill: '#a45a50', line: L, w: 5 }); rough(x, box(-10, h * .475, w + 20, h * .035), { fill: '#4d6b62', line: L, w: 4 }); for (let i = 0; i < 40; i++) disc(x, w * (i + .5) / 40, h * .512, w * .010, { fill: '#3f5a52', line: L, w: 2 });
    { const X = w * .5, Y = h * .50, R = h * .235; disc(x, X, Y, R + 16, { fill: '#e2cdb2', line: L, w: 6 }); disc(x, X, Y, R, { fill: '#6b3f55', line: L, w: 5 }); disc(x, X, Y + R * .1, R * .80, { fill: 'rgba(255,206,170,.42)', j: 3 }); rough(x, [[X - R * .7, Y + R * .72], [X - R * .15, Y + R * .1], [X + R * .3, Y + R * .5], [X + R * .75, Y + R * .66]], { close: false, line: 'rgba(60,26,44,.6)', w: 7 }); }
    for (const a of [.07, .11, .16, .84, .89, .94]) { const X = w * a + rand(-8, 8), W = rand(11, 16); rough(x, box(X, -10, W, h * 1.1), { fill: Math.random() < .5 ? '#7d9a63' : '#6a8755', line: L, w: 3 }); for (let y = rand(20, 60); y < h; y += rand(54, 84)) { rough(x, [[X - 3, y], [X + W + 3, y]], { close: false, line: 'rgba(30,44,24,.6)', w: 4 }); if (Math.random() < .6) { const s = Math.random() < .5 ? -1 : 1; rough(x, [[X + W / 2, y], [X + s * 34, y - 18], [X + s * 62, y + 2], [X + s * 30, y - 5]], { fill: '#8bab6c', line: L, w: 2 }); } } }
    for (const a of [.27, .73]) { const X = w * a, Y = h * .30; rough(x, [[X, 0], [X, Y]], { close: false, line: L, w: 4 }); rough(x, [[X - 26, Y], [X + 26, Y], [X + 34, Y + 34], [X + 22, Y + 66], [X - 22, Y + 66], [X - 34, Y + 34]], { fill: '#d8543f', line: L, w: 4 }); rough(x, box(X - 28, Y + 27, 56, 13), { fill: 'rgba(255,220,150,.75)', j: 1 }); rough(x, [[X, Y + 66], [X, Y + 96]], { close: false, line: '#e8b04a', w: 5 }); }
  },
  boiler(x, w, h, t) {                            // bricks, pipes, a furnace
    const L = 'rgba(30,10,10,.40)'; for (let r = 0; r < 26; r++) for (let k = 0; k < 40; k++) if (Math.random() < .34) { const X = k * 62 + (r % 2) * 31 - 20, Y = r * 27; rough(x, box(X, Y, 56, 21), { fill: `rgba(${rand(0, 1) < .5 ? '255,200,170' : '30,5,5'},${rand(.03, .10)})`, line: 'rgba(30,10,10,.14)', w: 2, j: 1.5 }); }
    const F = [w * .5, h * .46], g = x.createRadialGradient(...F, 10, ...F, h * .55); g.addColorStop(0, 'rgba(255,176,84,.65)'); g.addColorStop(1, 'rgba(255,140,60,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); disc(x, ...F, h * .20, { fill: '#5b2c28', line: L, w: 8 }); disc(x, ...F, h * .155, { fill: '#ffb35c', line: L, w: 6 }); for (let i = -2; i <= 2; i++) rough(x, box(F[0] + i * h * .055 - 6, F[1] - h * .15, 12, h * .30), { fill: '#5b2c28' }); for (let i = 0; i < 10; i++) disc(x, F[0] + Math.cos(i / 10 * TAU) * h * .178, F[1] + Math.sin(i / 10 * TAU) * h * .178, 5, { fill: '#caa08c', j: 1 });
    for (const [y, r] of [[.09, .034], [.20, .022]]) { rough(x, box(-10, h * (y - r), w + 20, h * r * 2), { fill: '#7b8a86', line: L, w: 5 }); rough(x, box(0, h * (y - r * .55), w, h * r * .4), { fill: 'rgba(255,255,255,.20)' }); for (let i = 0; i < 6; i++) rough(x, box(w * (.08 + i * .18), h * (y - r * 1.3), 20, h * r * 2.6), { fill: '#66736f', line: L, w: 4 }); }
    for (const a of [.13, .27, .78, .9]) { rough(x, box(w * a, h * .22, h * .05, h * .8), { fill: '#6d7c78', line: L, w: 5 }); rough(x, box(w * a + 6, h * .22, h * .012, h * .8), { fill: 'rgba(255,255,255,.18)' }); disc(x, w * a + h * .025, h * .44, h * .045, { fill: BONE, line: L, w: 5 }); rough(x, [[w * a + h * .025, h * .44], [w * a + h * .045, h * .415]], { close: false, line: '#b3261a', w: 5 }); }
  },
  roof(x, w, h, t) {                              // moon and a city with its lights on
    const L = 'rgba(15,15,30,.34)'; const M = [w * .5, h * .34], g = x.createRadialGradient(...M, 10, ...M, h * .7); g.addColorStop(0, 'rgba(236,236,255,.75)'); g.addColorStop(.3, 'rgba(200,204,235,.34)'); g.addColorStop(1, 'rgba(160,165,205,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); disc(x, ...M, h * .185, { fill: '#eeeef2', j: 3 }); for (const [a, b, r] of [[-.06, -.04, .035], [.05, .05, .045], [.07, -.08, .02], [-.03, .09, .025]]) disc(x, M[0] + a * h, M[1] + b * h, r * h, { fill: 'rgba(120,122,150,.25)' });
    for (const [lo, hi, col, n] of [[.36, .54, '#70738a', 15], [.50, .68, '#5a5c73', 11]]) for (let i = 0; i < n; i++) { const W = w / n * rand(.8, 1.15), X = w / n * i, Y = h * rand(lo, hi); rough(x, box(X, Y, W, h), { fill: col, line: L, w: 4 }); for (let a = X + 12; a < X + W - 16; a += 24) for (let b = Y + 16; b < h; b += 30) if (Math.random() < .42) rough(x, box(a, b, 11, 16), { fill: Math.random() < .7 ? 'rgba(255,222,140,.75)' : 'rgba(200,210,255,.35)', j: 1 }); }
    const T = [w * .19, h * .36]; rough(x, [[T[0] - 40, T[1]], [T[0] + 40, T[1]], [T[0] + 36, T[1] + 74], [T[0] - 36, T[1] + 74]], { fill: '#66566a', line: L, w: 5 }); rough(x, [[T[0] - 48, T[1]], [T[0], T[1] - 34], [T[0] + 48, T[1]]], { fill: '#55475a', line: L, w: 5 }); for (const d of [-32, 32]) rough(x, [[T[0] + d, T[1] + 74], [T[0] + d * 1.3, T[1] + 170]], { close: false, line: '#4a3f50', w: 8 });
    for (const y of [.13, .17]) rough(x, Array.from({ length: 14 }, (_, i) => [w * i / 13, h * y + Math.sin(i / 13 * Math.PI) * 38]), { close: false, line: 'rgba(20,20,35,.45)', w: 3 });
  }
};

export class Arena {
  constructor() { this.t = 0; this.hype = .15; this.rope = { x: 0, a: 0, t: 0 }; this.fans = []; this.motes = Array.from({ length: 22 }, () => ({ x: Math.random(), y: Math.random(), s: rand(.4, 1), p: rand(0, 9) })); }
  cheer(a = .5) { this.hype = clamp(this.hype + a, 0, 1); }
  twang(x, a = 1) { this.rope = { x, a: Math.min(1.4, a), t: 0 }; }

  paint(theme, v) {
    this.theme = theme; const q = Math.min(1.5, devicePixelRatio || 1), W = v.W, H = v.H, make = (w, h) => { const k = document.createElement('canvas'); k.width = Math.ceil(w * q); k.height = Math.ceil(h * q); const x = k.getContext('2d'); x.scale(q, q); return [k, x]; };
    // wall
    const w = this.ww = W * 1.36, h = this.wh = H * .84; let [k, x] = make(w, h); this.wall = k; let g = x.createRadialGradient(w / 2, h * .45, 20, w / 2, h * .5, w * .62); g.addColorStop(0, theme.wall[0]); g.addColorStop(1, theme.wall[1]); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { x.strokeStyle = Math.random() < .5 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.05)'; x.lineWidth = rand(4, 28); const a = rand(0, w), b = rand(0, h); x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + rand(20, 100), b + rand(-16, 16), a + rand(80, 230), b + rand(-24, 24)); x.stroke(); }
    SETS[theme.set](x, w, h, theme); x.fillStyle = theme.haze; x.fillRect(0, 0, w, h);       // haze pushes the painting back, so the fighters stand out
    for (let i = 0; i < 900; i++) { x.fillStyle = Math.random() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.07)'; x.fillRect(rand(0, w), rand(0, h), 2, 2); }
    // mat, painted for the widest zoom: 5.6 body heights wide, .46 deep
    const U = this.mu = v.base * 1.2, mw = U * 5.6, mh = U * .52; [k, x] = make(mw, mh); this.mat = k; this.mw = mw; this.mh = mh; const X = a => mw / 2 + a * U, corner = [[X(-POST - .04), 0], [X(POST + .04), 0], [X(2.62), mh], [X(-2.62), mh]];
    x.fillStyle = tint(theme.floor, -.45); x.fillRect(0, 0, mw, mh); x.save(); rough(x, corner, { fill: theme.floor }); x.clip();
    g = x.createRadialGradient(mw / 2, mh * .42, 10, mw / 2, mh * .42, U * 1.7); g.addColorStop(0, 'rgba(255,246,222,.62)'); g.addColorStop(.5, 'rgba(255,240,210,.22)'); g.addColorStop(1, 'rgba(20,10,10,.28)'); x.save(); x.translate(0, mh * .42); x.scale(1, .42); x.translate(0, -mh * .42); x.fillStyle = g; x.fillRect(0, -mh * 3, mw, mh * 9); x.restore();
    for (let i = 0; i < 190; i++) { x.strokeStyle = Math.random() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(40,20,10,.06)'; x.lineWidth = rand(3, 14); const a = rand(0, mw), b = rand(0, mh); x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + rand(30, 90), b + rand(-4, 4), a + rand(90, 240), b + rand(-6, 6)); x.stroke(); }
    x.strokeStyle = 'rgba(30,18,12,.22)'; x.lineWidth = 3; for (const a of [-1.2, 0, 1.2]) { x.beginPath(); x.moveTo(X(a), 0); x.quadraticCurveTo(X(a * 1.13) + rand(-3, 3), mh / 2, X(a * 1.3), mh); x.stroke(); }
    x.strokeStyle = theme.mark; x.globalAlpha = .5; x.lineWidth = U * .022; x.beginPath(); x.ellipse(mw / 2, mh * .44, U * .58, mh * .27, 0, .05, TAU + .02); x.stroke(); x.lineWidth = U * .008; x.beginPath(); x.ellipse(mw / 2, mh * .44, U * .52, mh * .24, 0, .3, TAU + .1); x.stroke(); x.globalAlpha = 1; x.restore();
    rough(x, [[X(-POST - .04), 2], [X(POST + .04), 2]], { close: false, line: 'rgba(20,12,10,.55)', w: 6 }); for (const s of [-1, 1]) rough(x, [[X(s * (POST + .04)), 0], [X(s * 2.62), mh]], { close: false, line: 'rgba(20,12,10,.55)', w: 7 });
    // light and dark edges, small and stretched
    [k, x] = make(W / 4, H / 4); this.dark = k; g = x.createRadialGradient(W / 8, H / 8, H / 12, W / 8, H / 8, W / 6.4); g.addColorStop(0, 'rgba(255,238,200,.10)'); g.addColorStop(.45, 'rgba(255,238,200,0)'); g.addColorStop(1, 'rgba(10,6,14,.46)'); x.fillStyle = g; x.fillRect(0, 0, W / 4, H / 4); g = x.createLinearGradient(0, 0, 0, H / 24); g.addColorStop(0, 'rgba(10,6,14,.42)'); g.addColorStop(1, 'rgba(10,6,14,0)'); x.fillStyle = g; x.fillRect(0, 0, W / 4, H / 24);
    this.fans = []; for (const [row, n] of [[0, 25], [1, 21]]) for (let i = 0; i < n; i++) this.fans.push({ row, x: (i - (n - 1) / 2) * (row ? .205 : .18) + rand(-.03, .03), y: rand(-.02, .02), s: rand(.88, 1.12), p: rand(0, 9), f: rand(.7, 1.3), hat: Math.random() < .22 ? 1 + (Math.random() * 3 | 0) : 0, up: 0 });
  }

  // the shade over everything, kept in exactly the size of the picture: much quicker to draw than a small one stretched
  shade(c) {
    const { width: w, height: h } = c.canvas; let k = this.big; if (!k || this.bigOf !== this.dark || k.width !== w || k.height !== h) { k = this.big = k || document.createElement('canvas'); k.width = w; k.height = h; k.getContext('2d').drawImage(this.dark, 0, 0, w, h); this.bigOf = this.dark; }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(k, 0, 0); c.restore();
  }
  step(dt) { this.t += dt; this.hype += (.14 - this.hype) * Math.min(1, dt * .8); this.rope.t += dt; for (const f of this.fans) f.up += ((this.hype > .38 && Math.sin(f.p * 7 + this.t * f.f * 1.3) > .5 - this.hype * 1.3 ? 1 : 0) - f.up) * Math.min(1, dt * 8); }

  back(c, v) {
    const W = v.W, H = v.H, u = v.u, yh = v.floor - .19 * u, T = this.theme, zz = Math.max(1 + (v.z - 1) * .4, (yh + 60) / this.wh);
    const w = this.ww * zz, h = this.wh * zz; c.drawImage(this.wall, clamp(W / 2 - w / 2 - v.x * u * .28, W - w, 0), yh + 24 - h, w, h);
    // crowd: ball heads in the dark, bobbing, arms up when something happens
    const cu = v.base * (1 + (v.z - 1) * .7), hy = this.hype;
    for (const f of this.fans) {
      const k = (f.row ? .86 : .72) * f.s, X = W / 2 + (f.x * 1.06 - v.x * (f.row ? .78 : .66)) * cu; if (X < -60 || X > W + 60) continue; const j = Math.max(0, Math.sin(this.t * (5 + f.f * 3 + hy * 4) + f.p)) * (.008 + hy * .05) * cu, y = yh - (f.row ? .10 : .27) * cu - f.y * cu - j, r = .062 * cu * k;
      c.fillStyle = f.row ? T.crowd[1] : T.crowd[0]; c.beginPath(); c.arc(X, y, r, 0, TAU); c.fill(); c.beginPath(); c.moveTo(X - r * 1.5, y + r * 5); c.quadraticCurveTo(X - r * 1.6, y + r * 1.3, X, y + r * 1.05); c.quadraticCurveTo(X + r * 1.6, y + r * 1.3, X + r * 1.5, y + r * 5); c.fill();
      if (f.hat === 1) c.fillRect(X - r * .8, y - r * 1.75, r * 1.6, r * 1.1), c.fillRect(X - r * 1.35, y - r * .85, r * 2.7, r * .25); else if (f.hat === 2) { c.beginPath(); c.arc(X, y - r * 1.15, r * .4, 0, TAU); c.fill(); } else if (f.hat === 3) { c.beginPath(); c.moveTo(X - r, y - r * .4); c.lineTo(X, y - r * 2); c.lineTo(X + r, y - r * .4); c.fill(); }
      if (f.up > .05) { c.strokeStyle = c.fillStyle; c.lineWidth = r * .42; c.lineCap = 'round'; for (const s of [-1, 1]) { const wv = Math.sin(this.t * 11 + f.p + s) * r * .5; c.beginPath(); c.moveTo(X + s * r * 1.2, y + r * 1.7); c.quadraticCurveTo(X + s * r * 2.1, y + r * (1.2 - f.up), X + s * r * 1.75 + wv, y + r * (1.7 - f.up * 3.6)); c.stroke(); } }
    }
    let g = c.createLinearGradient(0, yh - .34 * u, 0, yh + 4); g.addColorStop(0, 'rgba(15,10,16,0)'); g.addColorStop(1, 'rgba(15,10,16,.30)'); c.fillStyle = g; c.fillRect(0, yh - .34 * u, W, .34 * u + 6);
    // mat
    const s = u / this.mu, mw = this.mw * s, mh = this.mh * s; c.fillStyle = tint(T.floor, -.45); c.fillRect(0, yh, W, H - yh); c.drawImage(this.mat, v.X(0) - mw / 2, yh, mw, mh);
    // far ropes and posts
    const A = this.rope, wob = x => A.a * Math.exp(-A.t * 4) * Math.exp(-(((x - A.x) / .5) ** 2)) * Math.sin(A.t * 46) * .055; c.lineCap = c.lineJoin = 'round';
    ROPES.forEach((r, i) => { const N = 26, P = []; for (let n = 0; n <= N; n++) { const x = -POST + n / N * POST * 2; P.push([v.X(x), yh - (r - Math.sin(n / N * Math.PI) * .014 + wob(x) * (1 - i * .1)) * u]); } for (const [d, col, lw] of [[u * .008, 'rgba(10,6,10,.30)', u * .016], [0, i === 1 ? T.rope : '#efe8da', u * .0135], [-u * .003, 'rgba(255,255,255,.35)', u * .003]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); P.forEach((p, n) => c[n ? 'lineTo' : 'moveTo'](p[0], p[1] + d)); c.stroke(); } });
    for (const sd of [-1, 1]) { this.sideRopes(c, v, sd, yh, 0, .52); this.post(c, v, sd * POST, yh, u, .70); }
  }
  post(c, v, x, y, u, h) { const X = v.X(x); c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = u * .052; c.beginPath(); c.moveTo(X, y + 3); c.quadraticCurveTo(X + u * .008, y - h * u * .5, X - u * .004, y - h * u); c.stroke(); c.strokeStyle = this.theme.rope; c.lineWidth = u * .034; c.stroke(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = u * .007; c.beginPath(); c.moveTo(X - u * .01, y - u * .02); c.lineTo(X - u * .012, y - h * u); c.stroke(); c.fillStyle = BONE; c.strokeStyle = INK; c.lineWidth = u * .008; c.beginPath(); c.arc(X, y - h * u, u * .034, 0, TAU); c.fill(); c.stroke(); }
  // the ropes at the two ends run from the far post towards us
  sideRopes(c, v, sd, yh, a, b) {
    const u = v.u, A = this.rope, near = Math.abs(A.x) > 1.3 && Math.sign(A.x) === sd ? A.a * Math.exp(-A.t * 5) * Math.cos(A.t * 34) * .13 : 0, P = (r, k) => [v.X(sd * (POST + .70 * k + Math.sin(k * Math.PI) * near)), lerp(yh - r * u, v.floor + .33 * u - r * 1.55 * u, k)];
    for (const r of ROPES) for (const [lw, col] of [[u * .022, INK], [u * .015, r === ROPES[1] ? this.theme.rope : '#efe8da']]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); for (let i = 0; i <= 8; i++) c[i ? 'lineTo' : 'moveTo'](...P(r, lerp(a, b, i / 8))); c.stroke(); }
  }
  front(c, v, light = true) {
    const yh = v.floor - .19 * v.u; for (const sd of [-1, 1]) this.sideRopes(c, v, sd, yh, .52, 1); if (!light) return;
    c.fillStyle = '#fff6dc'; for (const m of this.motes) { const x = ((m.x + this.t * .006 * m.s - v.x * .05) % 1 + 1) % 1, y = ((m.y - this.t * .010 * m.s) % 1 + 1) % 1; c.globalAlpha = .16 + .14 * Math.sin(this.t * 1.3 + m.p); c.beginPath(); c.arc(x * v.W, y * v.H * .86, 1 + m.s * 1.6, 0, TAU); c.fill(); } c.globalAlpha = 1; this.shade(c);
  }
}
