// The pen: everything hand-drawn starts here. World units: 1 is a fighter's height. x to the right, y up from the floor.
export const INK = '#14110f', FAR = '#322b29', BONE = '#f6f1e8', GOLD = '#f5b52e', BLUE = '#2f6bea', RED = '#e23d28', TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, mix2 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
export const rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], smooth = k => { k = clamp(k); return k * k * (3 - 2 * k); };
// The same "random" wobble until the seed changes, about nine times a second, so lines boil like a drawn film.
export const dice = seed => { let s = seed % 2147483646 + 1; return () => { s = s * 16807 % 2147483647; return s / 2147483647 - .5; }; };

// Where the world is on the screen.
export class View {
  constructor() { this.x = 0; this.z = 1; this.kick = 0; this.sx = this.sy = 0; }
  fit(W, H) { this.W = W; this.H = H; this.floor = H * .875; this.base = Math.min(H * .60, W * .47); }
  get u() { return this.base * this.z; }
  X(x) { return this.W / 2 + (x - this.x) * this.u; }
  Y(y) { return this.floor - y * this.u; }
  at(p) { return [this.X(p[0]), this.Y(p[1])]; }
}

// A limb: thick to thin, a little crooked, with light on one side. P and W: points and widths in pixels.
export function limb(c, P, W, col, rnd, { crook = .05, shine = .22 } = {}) {
  const C = [], R = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1], k = crook * (i % 2 ? -.8 : 1) + rnd() * .035, mx = (a[0] + b[0]) / 2 - (b[1] - a[1]) * k, my = (a[1] + b[1]) / 2 + (b[0] - a[0]) * k;
    for (let t = 0; t < .99; t += .2) { const q = 1 - t; C.push([q * q * a[0] + 2 * q * t * mx + t * t * b[0], q * q * a[1] + 2 * q * t * my + t * t * b[1]]); R.push(lerp(W[i], W[i + 1], t) * (1 + rnd() * .16)); }
  }
  C.push(P[P.length - 1]); R.push(W[W.length - 1]);
  for (let i = 1; i < C.length - 1; i++) C[i] = [(C[i - 1][0] + C[i][0] * 2 + C[i + 1][0]) / 4, (C[i - 1][1] + C[i][1] * 2 + C[i + 1][1]) / 4];
  const N = C.map((p, i) => { const a = C[Math.max(0, i - 1)], b = C[Math.min(C.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l * R[i] / 2, (b[0] - a[0]) / l * R[i] / 2]; });
  c.fillStyle = col; c.beginPath(); C.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0] + N[i][0], p[1] + N[i][1])); for (let i = C.length - 1; i >= 0; i--) c.lineTo(C[i][0] - N[i][0], C[i][1] - N[i][1]); c.closePath(); c.fill();
  for (const i of [0, 5, C.length - 1]) if (C[i]) { c.beginPath(); c.arc(C[i][0], C[i][1], R[i] / 2, 0, TAU); c.fill(); }
  if (shine) { c.strokeStyle = `rgba(255,255,255,${shine})`; c.lineWidth = W[0] * .19; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 1; i < C.length - 1; i++) c[i > 1 ? 'lineTo' : 'moveTo'](C[i][0] - R[i] * .2, C[i][1] - R[i] * .2); c.stroke(); }
}

export function shadow(c, v, x, up = 0, wide = .2, a = .5) {
  const X = v.X(x), y = v.floor + v.u * .012, g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(12,8,12,${a * (1 - clamp(up * 1.6, 0, .75))})`); g.addColorStop(.55, `rgba(12,8,12,${a * .5 * (1 - clamp(up * 1.6, 0, .75))})`); g.addColorStop(1, 'rgba(12,8,12,0)');
  c.save(); c.translate(X, y); c.scale(v.u * wide, v.u * .042); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fill(); c.restore();
}

export function glove(c, x, y, r, a, col = GOLD, white = false) {
  const flip = Math.abs(a) > Math.PI / 2; c.save(); c.translate(x, y); c.rotate(a); if (flip) c.scale(1, -1);
  const g = c.createRadialGradient(-r * .1, -r * .4, r * .1, 0, 0, r * 1.35); if (white) g.addColorStop(0, '#fff'); else { g.addColorStop(0, tint(col, .55)); g.addColorStop(.55, col); g.addColorStop(1, tint(col, -.38)); }
  c.lineJoin = 'round'; c.fillStyle = INK; c.beginPath(); c.roundRect(-r * 1.35, -r * .55, r * .72, r * 1.1, r * .15); c.fill();
  c.fillStyle = white ? '#fff' : g; c.strokeStyle = INK; c.lineWidth = Math.max(2, r * .13); c.beginPath(); c.moveTo(-r * .8, -r * .62); c.bezierCurveTo(-r * .1, -r * 1.12, r * 1.12, -r * .95, r * 1.12, 0); c.bezierCurveTo(r * 1.1, r * .8, r * .1, r * .97, -r * .8, r * .62); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.ellipse(-r * .02, -r * .5, r * .5, r * .26, -.25, 0, TAU); c.fill(); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = r * .1; c.lineCap = 'round'; c.beginPath(); c.arc(r * .35, -r * .05, r * .55, -1.35, -.5); c.stroke(); c.restore();
}
export function tint(hex, k) { const n = parseInt(hex.slice(1), 16), f = q => Math.round(k > 0 ? q + (255 - q) * k : q * (1 + k)); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; }

function fist(c, p, r, col, rnd) {
  c.fillStyle = col; c.beginPath(); c.ellipse(p[0], p[1], r * (1.04 + rnd() * .16), r * (.95 + rnd() * .16), rnd(), 0, TAU); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.34)'; c.lineWidth = r * .13; c.lineCap = 'round'; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(p[0] - r * .1 + i * r * .06, p[1] + (i - 1) * r * .42, r * .34, 2.5, 4.1); c.stroke(); }
}
// A shoe: flat on the floor, or following the shin in the air. d: which way the toes point
export function shoe(c, k, f, d, s, col, ground, rnd) {
  const shin = Math.atan2(f[1] - k[1], f[0] - k[0]), a = ground ? (d > 0 ? 0 : Math.PI) : shin - d * 1.35;
  c.save(); c.translate(f[0], f[1]); c.rotate(a); if (d < 0) c.scale(1, -1);
  c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = s * .13; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-s * .42, -s * .42); c.quadraticCurveTo(-s * .62, s * .2, -s * .4, s * .3); c.lineTo(s * 1.25, s * .3); c.quadraticCurveTo(s * 1.5, s * (.02 + rnd() * .1), s * 1.02, -s * .2); c.quadraticCurveTo(s * .5, -s * .34, s * .34, -s * .55); c.closePath(); c.fill(); if (col !== INK && col !== FAR) c.stroke();
  c.strokeStyle = col === INK || col === FAR ? 'rgba(255,255,255,.3)' : INK; c.lineWidth = s * .1; c.beginPath(); c.moveTo(-s * .38, s * .14); c.lineTo(s * 1.22, s * .14); c.stroke(); c.restore();
}

// The white ball head. lon, lat: where the face looks, in radians (0,0 is at us). tilt: rolled over
export function ballHead(c, x, y, R, o, rnd) {
  const { tilt = 0, lon = -.31, lat = 0, face = 'calm', look = {}, squash = 0, blink = false } = o;
  c.save(); c.translate(x, y); c.rotate(tilt + (look.tilt || 0)); c.scale(1 - squash * .24, 1 + squash * .16);
  const blob = r => { c.beginPath(); const a0 = rnd() * 2, n = rnd() * .02; for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU, q = r * (1 + Math.sin(a * 2 + 1) * .026 + Math.sin(a * 3 + a0) * .013 + Math.sin(a * 5 + a0) * n); c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); };
  look.behind?.(c, R, rnd, INK);
  const g = c.createRadialGradient(-R * .38, -R * .45, R * .1, 0, 0, R * 1.08); g.addColorStop(0, '#fff'); g.addColorStop(.55, '#f4f1ec'); g.addColorStop(.85, '#cfc8c2'); g.addColorStop(1, '#a59c98');
  c.lineJoin = 'round'; blob(R); c.fillStyle = g; c.fill(); c.strokeStyle = INK; c.lineWidth = R * .11; c.stroke(); blob(R * 1.015); c.lineWidth = R * .05; c.stroke();
  c.strokeStyle = 'rgba(20,17,15,.35)'; c.lineWidth = R * .036; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(R * (.42 + i * .11), R * (.72 - i * .17)); c.lineTo(R * (.66 + i * .07), R * (.42 - i * .15)); c.stroke(); }
  look.wear?.(c, R, rnd, INK);
  const f = face, ly = -R * (.06 + Math.sin(lat) * .8), ink = INK; c.strokeStyle = c.fillStyle = ink; c.lineCap = 'round'; c.lineWidth = R * .1;
  for (const s of [-1, 1]) {
    const L = lon + s * .27, X = R * Math.sin(L), w = Math.max(.25, Math.cos(L)), Y = ly, out = s * Math.sign(lon || 1) > 0; if (Math.cos(L) < .12) continue;
    if (f === 'out' || f === 'hurt') { const k = R * .13; c.beginPath(); if (f === 'out') { c.moveTo(X - k * w, Y - k); c.lineTo(X + k * w, Y + k); c.moveTo(X + k * w, Y - k); c.lineTo(X - k * w, Y + k); } else { c.moveTo(X - k * w, Y - (s < 0 ? k : 0)); c.lineTo(X + k * w, Y - (s < 0 ? 0 : k)); } c.stroke(); }
    else if (blink) { c.beginPath(); c.moveTo(X - R * .09 * w, Y); c.lineTo(X + R * .09 * w, Y); c.stroke(); }
    else {
      c.beginPath(); c.ellipse(X, Y, R * .085 * w, R * (f === 'mad' ? .11 : .155), 0, 0, TAU); c.fill(); if (f !== 'mad') { c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(X - R * .02, Y - R * .06, R * .028, 0, TAU); c.fill(); c.fillStyle = ink; }
      if (f === 'mad' || look.brow) { c.beginPath(); c.moveTo(X - R * .17 * w, Y - R * (s < 0 ? .34 : .19)); c.lineTo(X + R * .17 * w, Y - R * (s < 0 ? .19 : .34)); c.stroke(); }
    }
  }
  if (look.noMouth) { c.restore(); return; }
  c.beginPath(); const mx = R * Math.sin(lon) * .96, my = ly + R * .48, w = Math.max(.35, Math.cos(lon));
  if (f === 'mad') { c.moveTo(mx - R * .24 * w, my + R * .04); c.lineTo(mx - R * .08 * w, my - R * .06); c.lineTo(mx + R * .08 * w, my + R * .05); c.lineTo(mx + R * .24 * w, my - R * .04); }
  else if (f === 'hurt' || f === 'out') c.ellipse(mx, my, R * .13 * w, R * .16, 0, 0, TAU);
  else if (f === 'glad') c.arc(mx, my - R * .12, R * .24 * w, .2, 2.9);
  else { c.moveTo(mx - R * .17 * w, my); c.lineTo(mx + R * .17 * w, my - R * .05); }
  c.stroke(); c.restore();
}

// Middle joint of an arm or leg. way: +1 or -1, the side it bends to
export function bend(a, b, len, way) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1e-4, h = Math.sqrt(Math.max(.0004, len * len - d * d / 4));
  return [(a[0] + b[0]) / 2 - dy / d * h * way, (a[1] + b[1]) / 2 + dx / d * h * way];
}

// Draws one fighter from his joints. d: 1 faces right, -1 faces left. F limbs are nearest to us.
export function body(c, v, B, o) {
  const { look = {}, seed = 1, d = -1, white = false, up = 0, hide, ghost } = o, u = v.u, w = u * .021 * (look.thick || 1), rnd = dice(seed), P = {}; for (const k in B) P[k] = v.at(B[k]);
  const ink = ghost || (white ? '#fff' : INK), far = ghost || (white ? '#fff' : FAR), G = look.gloves, Sh = look.shoes, low = k => B['f' + k][1] < .035 && !o.rag;
  if (!ghost) shadow(c, v, (B.hip[0] + B.chest[0]) / 2, up, o.rag ? Math.max(.2, Math.abs(B.head[0] - B.fF[0]) * .75) : .2 + Math.abs(B.fF[0] - B.fB[0]) * .35);
  const arm = (k, col, s) => { if (hide === 'h' + k) return; limb(c, [P['sh' + k] || P.sh, P['e' + k], P['h' + k]], [w * .98 * s, w * .84 * s, w * .7 * s], col, rnd, { crook: .05 * (k === 'F' ? 1 : -1) }); const p = P['h' + k], e = P['e' + k]; if (G) glove(c, p[0], p[1], u * .034 * s * (o.fists || 1), Math.atan2(p[1] - e[1], p[0] - e[0]), G, white); else fist(c, p, w * 1.42 * s, col, rnd); };
  const leg = (k, col, s) => { limb(c, [P['hip' + k] || P.hip, P['k' + k], P['f' + k]], [w * 1.12 * s, w * .95 * s, w * .74 * s], col, rnd, { crook: -.045 * d * -1 }); shoe(c, P['k' + k], P['f' + k], d, u * .037 * s, white ? '#fff' : Sh ? (k === 'B' ? tint(Sh, -.25) : Sh) : col, low(k), rnd); };
  arm('B', far, .92); leg('B', far, .92); o.tails?.(c, v, white);
  limb(c, [P.neck, P.chest, P.hip], [w * .85, w * 1.4, w * 1.16], ink, rnd, { crook: .05 * d }); if (look.belt) { c.fillStyle = white ? '#fff' : look.belt; c.strokeStyle = INK; c.lineWidth = u * .005; const h = P.hip, q = mix2(P.hip, P.chest, .16); c.beginPath(); c.ellipse((h[0] + q[0]) / 2, (h[1] + q[1]) / 2, w * 1.0, w * .62, Math.atan2(q[1] - h[1], q[0] - h[0]) + 1.57, 0, TAU); c.fill(); c.stroke(); }
  leg('F', ink, 1);
  limb(c, [P.head, P.neck], [w * .8, w * .8], ink, rnd, { crook: 0, shine: 0 });
  const roll = o.roll ?? Math.atan2(P.head[0] - P.neck[0], P.neck[1] - P.head[1]); if (ghost) { c.fillStyle = ghost; c.beginPath(); c.arc(P.head[0], P.head[1], u * .083 * (look.head || 1), 0, TAU); c.fill(); } else ballHead(c, P.head[0], P.head[1], u * .083 * (look.head || 1), { ...o, tilt: roll, look }, rnd); o.scarf?.(c, v, P, white);
  arm('F', ink, 1); return P;
}

// The blur a fast hand or foot leaves behind: thin at the old end, wide at the new one.
export function smear(c, v, T, w, col, a = .5) {
  if (T.length < 2) return; const Q = T.map(p => v.at(p)), n = Q.length - 1, L = [], R = [];
  Q.forEach((p, i) => { const q = Q[Math.max(0, i - 1)], z = Q[Math.min(n, i + 1)], l = Math.hypot(z[0] - q[0], z[1] - q[1]) || 1, r = w * v.u * (i / n) ** .8; L.push([p[0] - (z[1] - q[1]) / l * r, p[1] + (z[0] - q[0]) / l * r]); R.unshift([p[0] + (z[1] - q[1]) / l * r, p[1] - (z[0] - q[0]) / l * r]); });
  c.globalAlpha = a; c.fillStyle = col; c.beginPath(); [...L, ...R].forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...p)); c.closePath(); c.fill(); c.globalAlpha = 1;
}

// A strip of cloth hung from one point: scarf ends, cape, head-band tails.
export class Cloth {
  constructor(n = 7, len = .042) { this.n = n; this.len = len; this.q = null; this.t = Math.random() * 9; }
  step(dt, x, y, back = -1) {
    if (!this.q || Math.hypot(this.q[0].x - x, this.q[0].y - y) > .7) this.q = Array.from({ length: this.n }, (_, i) => ({ x: x + back * i * this.len * .7, y: y - i * this.len * .7, px: x + back * i * this.len * .7, py: y - i * this.len * .7 }));
    this.t += dt; const Q = this.q, h = Math.min(.033, dt), wind = back * (.9 + Math.sin(this.t * 2.3) * .5);
    Q.forEach((p, i) => { if (!i) return; const vx = (p.x - p.px) * .965, vy = (p.y - p.py) * .965; p.px = p.x; p.py = p.y; p.x += vx + (wind + Math.sin(this.t * 9 - i * .9) * .8) * h * h; p.y += vy - (1.7 + Math.sin(this.t * 7 - i) * .8) * h * h; if (p.y < .012) p.y = .012; });
    for (let k = 0; k < 4; k++) { Q[0].x = x; Q[0].y = y; for (let i = 1; i < Q.length; i++) { const a = Q[i - 1], b = Q[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-4, f = (d - this.len) / d; if (i === 1) { b.x -= dx * f; b.y -= dy * f; } else { a.x += dx * f / 2; a.y += dy * f / 2; b.x -= dx * f / 2; b.y -= dy * f / 2; } } }
  }
  draw(c, v, w0, w1, col, white) {
    if (!this.q) return; const Q = this.q.map(p => v.at([p.x, p.y])), L = [], R = [];
    Q.forEach((p, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = lerp(w0, w1, i / (Q.length - 1)) * v.u / 2; L.push([p[0] - (b[1] - a[1]) / l * w, p[1] + (b[0] - a[0]) / l * w]); R.push([p[0] + (b[1] - a[1]) / l * w, p[1] - (b[0] - a[0]) / l * w]); });
    c.beginPath(); L.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...p)); const e = Q[Q.length - 1], z = Q[Q.length - 2]; c.lineTo(e[0] - (e[0] - z[0]) * .5, e[1] - (e[1] - z[1]) * .5); R.reverse().forEach(p => c.lineTo(...p)); c.closePath();
    c.fillStyle = white ? '#fff' : col; c.strokeStyle = INK; c.lineWidth = v.u * .006; c.lineJoin = 'round'; c.fill(); c.stroke();
  }
}

// A foot that stays put on the floor until the body has moved too far, then takes a step.
export class Foot {
  constructor(x = 0) { this.x = x; this.y = 0; this.k = 1; }
  go(dt, x, y, loose, quick = 26) {
    if (loose || y > .045) { this.x += (x - this.x) * (1 - Math.exp(-dt * quick)); this.y += (y - this.y) * (1 - Math.exp(-dt * quick * 1.15)); this.k = 1; this.air = this.y > .03; return; }
    const far = x - this.x; if (this.k >= 1 && Math.abs(far) > .075) { this.a = this.x; this.k = 0; this.lead = clamp(far * .3, -.06, .06); }
    if (this.k < 1) { this.k += dt / clamp(.17 - Math.abs(far) * .25, .08, .17); const q = Math.min(1, this.k), e = smooth(q); this.x = this.a + (x + this.lead - this.a) * e; this.y = Math.max(this.y * Math.exp(-dt * 30), Math.sin(q * Math.PI) * .042); if (this.k >= 1) this.step?.(this.x); }
    else { if (this.air && this.y < .02) { this.air = false; this.land?.(this.x); } this.y *= Math.exp(-dt * 24); }
  }
}

// A loose body: knocked out, or knocked down for a moment. push(joint, x, y) gives its starting speed.
export class Rag {
  constructor(B, push, box) {
    this.q = {}; this.flat = 0; this.down = 0; this.box = box; this.acc = 0; this.bumps = 0; this.t = 0; for (const k in B) { const [vx, vy] = push(k, B[k][0], B[k][1]); this.q[k] = { x: B[k][0], y: B[k][1], px: B[k][0] - vx / 120, py: B[k][1] - vy / 120 }; }
    const L = [['head', 'neck'], ['neck', 'chest'], ['chest', 'sh'], ['neck', 'sh'], ['chest', 'hip'], ['neck', 'hip'], ['head', 'chest'], ['sh', 'hip'], ...['F', 'B'].flatMap(k => [['sh', 'e' + k], ['e' + k, 'h' + k], ['hip', 'k' + k], ['k' + k, 'f' + k]])];
    this.L = L.map(([a, b]) => [a, b, Math.hypot(this.q[a].x - this.q[b].x, this.q[a].y - this.q[b].y)]); this.far = [['head', 'hip', .30], ['hF', 'chest', .05], ['hB', 'chest', .05], ['fF', 'hip', .16], ['fB', 'hip', .16], ['kF', 'chest', .14], ['kB', 'chest', .14]];
  }
  // Throws the whole body. turn: how fast it turns over (+ is head to the right). flat: which way the head should point while he flies (1 right, -1 left), so he comes down on his back
  go(vx, vy, turn = 0, flat = 0, keep = 0) { const [cx, cy] = this.mid(); for (const p of Object.values(this.q)) { const ox = (p.x - p.px) * keep, oy = (p.y - p.py) * keep; p.px = p.x - ox - (vx + turn * (p.y - cy)) / 120; p.py = p.y - oy - (vy - turn * (p.x - cx)) / 120; } this.flat = flat; this.down = 0; this.bumps = 0; }
  nudge(k, vx, vy) { const p = this.q[k]; p.px -= vx / 120; p.py -= vy / 120; }
  mid() { let x = 0, y = 0, n = 0; for (const k of ['hip', 'chest', 'neck']) { x += this.q[k].x; y += this.q[k].y; n++; } return [x / n, y / n]; }
  get air() { return !this.down && Math.min(this.q.hip.y, this.q.chest.y, this.q.neck.y) > .10; }
  level() {                                                      // turns him flat in the air
    const Q = this.q, a = Q.hip, b = Q.neck, dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy || 1, now = (((b.x - b.px) - (a.x - a.px)) * dy - ((b.y - b.py) - (a.y - a.py)) * dx) / l * 120; let e = Math.atan2(dy, dx) - (this.flat > 0 ? .10 : Math.PI - .10); e = Math.atan2(Math.sin(e), Math.cos(e));
    const add = (clamp(e * 5.5, -5, 5) - now) * .07, [cx, cy] = this.mid(); for (const p of Object.values(Q)) { p.px -= add * (p.y - cy) / 120; p.py += add * (p.x - cx) / 120; }
    for (const [k, x, y] of [['kF', .21, .06], ['kB', .20, -.01], ['fF', .43, .10], ['fB', .42, -.03]]) { const p = Q[k], pull = (d, v) => (clamp(d * 9, -3, 3) - v * 120) * .035 / 120; p.px -= pull(a.x - this.flat * x - p.x, p.x - p.px - a.x + a.px); p.py -= pull(a.y + y - p.y, p.y - p.py - a.y + a.py); }      // and the legs out straight, so he does not land on them
  }
  step(dt) {
    this.acc += dt; this.t += dt;
    while (this.acc > 1 / 120) {
      this.acc -= 1 / 120; const Q = this.q; if (!this.down && this.t > .12) { const low = Math.min(Q.hip.y, Q.chest.y, Q.neck.y); if (low < .06 || low < .2 && this.t > .4 && Math.abs(Q.hip.y - Q.hip.py) * 120 < .12) this.down = this.t; } if (this.flat && !this.down) this.level();
      for (const k in Q) {
        const p = Q[k], r = k === 'head' ? .074 : k[0] === 'h' && k.length === 2 ? .02 : .012, vx = (p.x - p.px) * .9975, vy = (p.y - p.py) * .9975; p.px = p.x; p.py = p.y; p.x += vx; p.y += vy - 3.7 / 14400;
        if (p.y < r) { if (vy < -.006 && this.bumps < 4 && this.t - (this.lastB || -1) > .12) { this.lastB = this.t; this.bumps++; this.bump?.(p.x, -vy * 120); } p.y = r; p.py = p.y + vy * .34; p.px = p.x - vx * .74; }
        if (p.x > this.box[1]) { if (vx > .008) this.wall?.(p.y, vx * 120); p.x = this.box[1]; p.px = p.x + vx * .45; } if (p.x < this.box[0]) { p.x = this.box[0]; p.px = p.x + vx * .45; }
      }
      const pull = (a, b, l, only) => { const A = Q[a], B = Q[b], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1e-4; if (only && d > l) return; const f = (d - l) / d / 2; A.x += dx * f; A.y += dy * f; B.x -= dx * f; B.y -= dy * f; };
      for (let i = 0; i < 7; i++) { for (const [a, b, l] of this.L) pull(a, b, l); for (const [a, b, l] of this.far) pull(a, b, l, true); }
    }
  }
  get B() { const o = {}; for (const k in this.q) o[k] = [this.q[k].x, this.q[k].y]; return o; }
}
