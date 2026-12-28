// The part that has learned what a punch and a kick look like.
// It was trained on recorded movements of real people (CMU motion library), filmed by the same body tracker the game uses.
// Sense turns the body points into numbers that do not depend on your size, your place or which way you face. Three small networks then say how sure they are that this arm or leg is striking right now, what kind of strike it is, and how fast.
import { ARM, LEG } from './learned.js';

const STEPS = 9, GRID = 1 / 30, ALL = [0, 11, 12, 23, 24, 25, 26, 27, 28];      // it looks at the last 9 thirtieths of a second
// Smooth when slow, quick when fast (a "one euro" filter).
export class Soft {
  constructor(slow = 1.2, quick = 6) { this.slow = slow; this.quick = quick; this.v = null; this.d = 0; }
  push(v, dt) {
    if (this.v === null || !(dt > 0)) { this.v = v; this.d = 0; return v; }
    const k = c => 1 / (1 + 1 / (6.283 * c * dt)), dv = (v - this.v) / dt; this.d += (dv - this.d) * k(1.5);
    return this.v += (v - this.v) * k(this.slow + this.quick * Math.abs(this.d));
  }
}

export class Sense {
  constructor() { this.clear(); }
  clear() { this.rows = []; this.size = 0; this.sx = new Soft(1, 2); this.sz = new Soft(1, 2); this.raw = null; this.floor = null; }
  push(t, lm, world, aspect) {
    const L = this.rows, last = L[L.length - 1], dt = last ? Math.max(.001, t - last.t) : GRID, x = i => lm[i].x * aspect, y = i => lm[i].y, vis = i => lm[i].visibility ?? 1;
    // how big a torso (half a metre) is in the picture
    const use = ALL.filter(i => i < 23 || vis(i) > .5), n = use.length, m = f => use.reduce((s, i) => s + f(i), 0) / n, mx = m(x), my = m(y), wx = m(i => world[i].x), wy = m(i => world[i].y); let up = 0, lo = 1e-6;
    for (const i of use) { const X = world[i].x - wx, Y = world[i].y - wy; up += (x(i) - mx) * X + (y(i) - my) * Y; lo += X * X + Y * Y; } const unit = Math.max(.08, Math.min(2, up / lo)) * .5; this.size = last ? this.size + (unit - this.size) * Math.min(1, dt * 3) : unit; const u = this.size;
    // which way the chest looks
    const rx = this.sx.push(world[11].x - world[12].x, dt), rz = this.sz.push(world[11].z - world[12].z, dt), yaw = this.yaw = Math.atan2(-rz, rx); let raw = Math.atan2(world[12].z - world[11].z, world[11].x - world[12].x); if (this.raw !== null) raw += Math.round((this.raw - raw) / 6.2831853) * 6.2831853; this.raw = raw;
    const c = Math.cos(yaw), s = Math.sin(yaw), P = i => { const w = world[i]; return [(w.x * c - w.z * s) * 2, w.y * 2, -(w.x * s + w.z * c) * 2]; }, sx = (x(11) + x(12)) / 2, sy = (y(11) + y(12)) / 2, hx = (x(23) + x(24)) / 2, hy = (y(23) + y(24)) / 2, sh = [P(11), P(12)];
    this.floor ||= [y(27), y(28)]; const fl = [0, 1].map(k => { const a = y(27 + k), g = this.floor[k]; this.floor[k] = a > g ? a : g + (a - g) * Math.min(1, dt * .9); return (this.floor[k] - a) / u; });
    const row = { t, arm: [], leg: [], g: [], now: [] };
    for (const k of [0, 1]) {      // the right side is looked at in the mirror, so one brain serves both
      const q = k ? -1 : 1, o = 1 - k, A = [], G = [], arm = [11 + k, 13 + k, 15 + k, 11 + o, 13 + o, 15 + o, 0], leg = [25 + k, 27 + k, 25 + o, 27 + o];
      for (const i of arm) A.push(q * (x(i) - sx) / u, (y(i) - sy) / u); A.push(q * (hx - sx) / u, (hy - sy) / u); for (const i of arm) { const p = P(i); A.push(q * p[0], p[1], p[2]); } for (const i of [13 + k, 15 + k, 13 + o, 15 + o]) A.push(vis(i));
      for (const i of leg) G.push(q * (x(i) - hx) / u, (y(i) - hy) / u); G.push(q * (sx - hx) / u, (sy - hy) / u); for (const i of leg) { const p = P(i); G.push(q * p[0], p[1], p[2]); } G.push(q * (sh[0][0] + sh[1][0]) / 2, (sh[0][1] + sh[1][1]) / 2, (sh[0][2] + sh[1][2]) / 2); for (const i of leg) G.push(vis(i)); G.push(fl[k], fl[o]);
      row.arm.push(A); row.leg.push(G); row.g.push([q * hx, hy, q * raw, Math.log(unit)]); row.now.push([q * s, c]); row.u = u;
    }
    L.push(row); while (L.length > 3 && t - L[1].t > STEPS * GRID) L.shift();
  }
  // everything the brain gets to see of one arm or leg. what: 'arm' or 'leg'
  window(what, k) {
    const L = this.rows, now = L[L.length - 1], n = now[what][k].length, out = new Float32Array(STEPS * n + (STEPS - 1) * 4 + 2); let e = STEPS * n;
    for (let i = 0; i < STEPS; i++) {
      const q = now.t - i * GRID; let j = L.length - 1; while (j > 1 && L[j - 1].t >= q - 1e-6) j--; const a = L[Math.max(0, j - 1)], b = L[j], f = j ? Math.max(0, Math.min(1, (q - a.t) / Math.max(1e-6, b.t - a.t))) : 1, A = a[what][k], B = b[what][k]; for (let m = 0; m < n; m++) out[i * n + m] = A[m] * (1 - f) + B[m] * f;
      if (i) { const ga = a.g[k], gb = b.g[k], g0 = now.g[k]; for (let m = 0; m < 4; m++) out[e++] = (ga[m] * (1 - f) + gb[m] * f - g0[m]) / (m < 2 ? now.u : 1); }
    }
    // the newest place, and from there how much it changed from step to step: speeds say more than places
    for (let i = STEPS - 1; i > 0; i--) { for (let m = 0; m < n; m++) out[i * n + m] = out[(i - 1) * n + m] - out[i * n + m]; if (i > 1) for (let m = 0; m < 4; m++) out[STEPS * n + (i - 1) * 4 + m] -= out[STEPS * n + (i - 2) * 4 + m]; }
    out[e++] = now.now[k][0]; out[e++] = now.now[k][1]; return out;
  }
}

const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
class Net {
  constructor(D) { const all = new Int16Array(bytes(D.data).buffer); let i = 0, q = 0; const take = n => { const o = new Float32Array(n), k = D.scale[q++]; for (let j = 0; j < n; j++) o[j] = all[i++] * k; return o; }, S = D.sizes; this.mean = take(S[0]); this.width = take(S[0]); this.layers = S.slice(1).map((n, l) => ({ w: take(S[l] * n), b: take(n) })); }
  run(x) {
    let h = new Float64Array(x.length); for (let i = 0; i < x.length; i++) h[i] = Math.max(-6, Math.min(6, (x[i] - this.mean[i]) / this.width[i]));
    for (let l = 0; l < this.layers.length; l++) {
      const { w, b } = this.layers[l], n = b.length, m = h.length, o = Float64Array.from(b); let i = 0;
      for (; i + 3 < m; i += 4) { const v = h[i], v1 = h[i + 1], v2 = h[i + 2], v3 = h[i + 3], q = i * n, q1 = q + n, q2 = q1 + n, q3 = q2 + n; for (let j = 0; j < n; j++) o[j] += v * w[q + j] + v1 * w[q1 + j] + v2 * w[q2 + j] + v3 * w[q3 + j]; }      // four at a time is much quicker
      for (; i < m; i++) { const v = h[i], q = i * n; for (let j = 0; j < n; j++) o[j] += v * w[q + j]; }
      if (l < this.layers.length - 1) for (let j = 0; j < n; j++) if (o[j] < 0) o[j] *= .1; h = o;
    }
    return h;
  }
}
class Limb {
  constructor(D) { this.hits = [D.hit].flat().map(d => new Net(d)); this.kinds = new Net(D.kind); this.speeds = new Net(D.speed); }
  sure(x) { return this.hits.reduce((s, n) => s + 1 / (1 + Math.exp(-n.run(x)[0])), 0) / this.hits.length; }      // 0 to 1
  kind(x) { const e = Array.from(this.kinds.run(x), Math.exp), s = e.reduce((a, b) => a + b); return e.map(v => v / s); }      // how likely each kind is
  speed(x) { return this.speeds.run(x)[0] * 6; }      // metres a second at the fastest moment
}
export const arm = new Limb(ARM), leg = new Limb(LEG);
