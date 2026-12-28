// A made-up body that gives the same 33 points as the camera.
// The keyboard drives it in the game, and the tests use it too.
const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k, clamp01 = v => Math.max(0, Math.min(1, v));
export const mix = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k) });

// Places in torsos (half a metre), from the middle of the hips, for a body facing forward.
// x: the person's left is +. y: down is +. z: forward is -.
const GUARD = s => ({ x: s * 0.24, y: -0.66, z: -0.44 });     // hands at the chest, where real boxers rest them. Higher is a block
const DOWN = s => ({ x: s * 0.52, y: 0.10, z: -0.05 });
const BLOCK = s => ({ x: s * 0.17, y: -1.36, z: -0.42 });
const STRAIGHT = s => ({ x: s * 0.12, y: -1.04, z: -1.22 });
const SIDE = s => ({ x: s * 1.42, y: -1.0, z: -0.15 });
const HOOK = s => ({ x: s * -0.45, y: -1.08, z: -0.62 });
const UPPER = s => ({ x: s * 0.1, y: -1.55, z: -0.7 });
const HIGH = s => ({ x: s * 0.42, y: -2.05, z: -0.1 });
export const SHAPES = { guard: GUARD, down: DOWN, block: BLOCK, straight: STRAIGHT, side: SIDE, hook: HOOK, upper: UPPER, high: HIGH };

// Longer moves: [seconds, where the hand is]. An uppercut dips first and then goes up
const DIP = s => ({ x: s * 0.26, y: -0.22, z: -0.32 }), TOP = s => ({ x: s * 0.10, y: -1.72, z: -0.78 });
const OVER = s => ({ x: s * .22, y: -2.02, z: -.12 }), SLAM = s => ({ x: s * .10, y: -.98, z: -.92 }), SHOVE = s => ({ x: s * .20, y: -.96, z: -1.12 });
const PATHS = { upper: [[.10, DIP], [.23, TOP]], hammer: [[.16, OVER], [.21, OVER], [.29, SLAM]] };
// where a kicking foot goes: x out, y up, z forward
const FEET = { front: { x: 0, y: 1.0, z: -.95 }, high: { x: -.25, y: 1.72, z: -.85 }, low: { x: -.62, y: .20, z: -.72 }, knee: { x: 0, y: .88, z: -.34 } };

// Middle joint of two equal bones. `way` is the side it bends to.
function joint(s, w, way, len) {
  const m = mix(s, w, 0.5), d = Math.hypot(w.x - s.x, w.y - s.y, w.z - s.z) || 1e-6, h = Math.sqrt(Math.max(0, len * len - d * d / 4));
  const n = { x: (w.x - s.x) / d, y: (w.y - s.y) / d, z: (w.z - s.z) / d }, dot = way.x * n.x + way.y * n.y + way.z * n.z;
  const p = { x: way.x - dot * n.x, y: way.y - dot * n.y, z: way.z - dot * n.z }, l = Math.hypot(p.x, p.y, p.z) || 1;
  return { x: m.x + p.x / l * h, y: m.y + p.y / l * h, z: m.z + p.z / l * h };
}
const reach = (s, w, max) => { const d = Math.hypot(w.x - s.x, w.y - s.y, w.z - s.z); return d > max ? mix(s, w, max / d) : w; };

// b: hands [l,r], feet [l,r] as { x out, y up, z forward - }, lean (to their left +), bend (forward +), duck,
//    twist (left shoulder forward +), nod (head forward, radians), turn (0 faces the camera, 90 degrees faces the stickman)
export function skeleton(b = {}) {
  const { lean = 0, duck = 0, bend = 0, twist = 0, turn = 0, nod = 0 } = b, cn = Math.cos(nod), sn = Math.sin(nod), p = Array(33), put = (i, x, y, z) => { p[i] = { x, y, z }; };
  const top = { x: lean, y: -1 + duck * 0.12 + Math.abs(bend) * 0.12 + Math.abs(lean) * 0.12, z: -bend };
  for (const [i, x, y, z] of [[0, 0, -.42, -.22], [1, .04, -.48, -.19], [2, .07, -.48, -.18], [3, .1, -.48, -.17], [4, -.04, -.48, -.19], [5, -.07, -.48, -.18], [6, -.1, -.48, -.17],
    [7, .16, -.45, .0], [8, -.16, -.45, .0], [9, .05, -.33, -.18], [10, -.05, -.33, -.18]]) put(i, top.x + x + lean * .15, top.y + y * cn - z * sn, top.z + z * cn + y * sn - bend * .1);
  for (const k of [0, 1]) {
    const s = k ? -1 : 1, ct = Math.cos(twist), st = Math.sin(twist), S = { x: top.x + s * .36 * ct, y: top.y, z: top.z - s * .36 * st };
    let w = b.hands ? b.hands[k] : GUARD(s); w = reach(S, { x: w.x + lean, y: w.y + top.y + 1, z: w.z - bend }, 1.17);
    const e = joint(S, w, { x: s * .35, y: 1, z: .1 }, .59); put(11 + k, S.x, S.y, S.z); put(13 + k, e.x, e.y, e.z); put(15 + k, w.x, w.y, w.z);
    const l = Math.hypot(w.x - e.x, w.y - e.y, w.z - e.z) || 1; for (const f of [17, 19, 21]) put(f + k, w.x + (w.x - e.x) / l * .15, w.y + (w.y - e.y) / l * .15, w.z + (w.z - e.z) / l * .15);
    const c2 = Math.cos(twist * .4), s2 = Math.sin(twist * .4), H = { x: s * .2 * c2, y: 0, z: -s * .2 * s2 }, f = b.feet?.[k] || { x: 0, y: 0, z: 0 };
    const A = reach(H, { x: s * .32 + f.x, y: 1.66 - duck * .85 - f.y, z: (f.z || 0) + (b.stagger || 0) * -s }, 1.71), n = joint(H, A, { x: s * .25, y: 0, z: -1 }, .86);
    put(23 + k, H.x, H.y, H.z); put(25 + k, n.x, n.y, n.z); put(27 + k, A.x, A.y, A.z); put(29 + k, A.x, A.y + .1, A.z + .1); put(31 + k, A.x + s * .05, A.y + .14, A.z - .3);
  }
  const c = Math.cos(turn), q = Math.sin(turn);
  return p.map(o => ({ x: o.x * c + o.z * q, y: o.y, z: -o.x * q + o.z * c }));
}

// Points as the camera would give them. x, y: where the hips are in the picture, size: a torso in picture heights.
// walk: metres moved { x: to the picture's right, z: away from the camera }
const FOCAL = 1.25;
export function build(b, view = {}) {
  const V = { x: 0.5, y: 0.52, size: 0.24, aspect: 16 / 9, noise: 0, zNoise: 0, zScale: 1, legs: true, rand: Math.random, ...view };
  const g = () => { let s = 0; for (let i = 0; i < 4; i++) s += V.rand(); return (s - 2) * 1.7; };
  const pts = skeleton(b), Z0 = FOCAL * .5 / V.size, camY = (.5 - V.y) * Z0 / FOCAL, w = b.walk || { x: 0, z: 0 }, drop = (b.duck || 0) * .85 * .5 - (b.jump || 0);
  const side = Math.abs(Math.sin(b.turn || 0)), farArm = Math.sin(b.turn || 0) > 0 ? 1 : 0;
  const landmarks = pts.map((p, i) => {
    const Z = Math.max(.4, Z0 + w.z + p.z * .5), n = V.noise * V.size;
    const y = .5 + FOCAL * (p.y * .5 + drop - camY) / Z + g() * n, x = V.x + (FOCAL * (p.x * .5 + w.x) / Z + g() * n) / V.aspect;
    let v = .97; if (i >= 25 && (!V.legs || y > 1)) v = .1;
    if (side > .7 && [13, 15, 17, 19, 21].includes(i - farArm) && Math.abs(p.x) < .3) v = .35;   // the far arm hides behind the body
    return { x, y, z: p.z * V.size, visibility: v };
  });
  const world = pts.map((p, i) => ({ x: (p.x + g() * V.noise) * .5, y: (p.y + g() * V.noise) * .5, z: (p.z * V.zScale + g() * V.zNoise) * .5, visibility: landmarks[i].visibility }));
  return { landmarks, worldLandmarks: world };
}

// Plays moves over time: punch out in 100 ms, back in 170 ms, like a real quick jab.
export class Sim {
  constructor() { this.hold = {}; this.act = []; this.lean = this.duck = this.b = this.up = this.t = this.x = this.v = this.turn = this.step = 0; this.side = false; this.jumpT = this.buttT = this.dashT = -9; this.dashD = 0; }
  punch(k, shape = 'straight', out = 0.10) { if (!this.act.some(a => a.hand === k)) this.act.push({ hand: k, path: PATHS[shape] || [[out, SHAPES[shape]]], back: shape === 'upper' ? .26 : out * 1.7, t0: this.t }); }
  push() { if (!this.act.some(a => a.hand !== undefined)) for (const k of [0, 1]) this.act.push({ hand: k, path: [[.11, SHOVE]], back: .24, t0: this.t, flat: true }); }
  // one quick step. d: 1 to him, -1 away
  dash(d) { if (this.t - this.dashT > .3) { this.dashT = this.t; this.dashD = d; } }
  kick(k, how = 'front') { if (!this.act.some(a => a.foot !== undefined)) this.act.push({ foot: k, to: FEET[how], t0: this.t, out: { low: .21, high: .21, knee: .17 }[how] || .18, back: .27 }); }
  jump() { if (this.t - this.jumpT > .6) this.jumpT = this.t; }
  butt() { if (this.t - this.buttT > .6) this.buttT = this.t; }
  at(t) {
    const dt = Math.min(0.1, Math.max(0, t - this.t)), H = this.hold; this.t = t;
    const go = (v, to, s) => v + (to - v) * Math.min(1, dt * s);
    this.lean = go(this.lean, (H.leanL ? .75 : 0) - (H.leanR ? .75 : 0), 16); this.duck = go(this.duck, H.duck ? 0.75 : 0, 16);
    // human: seconds an arm needs to come up, for tests
    if (this.human) { const to = H.block ? 1 : 0; if (to !== this.bTo) Object.assign(this, { bTo: to, b0: this.b, bT: t }); const q = clamp01((t - this.bT) / this.human); this.b = this.b0 + (to - this.b0) * q * q * q * (10 + q * (6 * q - 15)); } else this.b = go(this.b, H.block ? 1 : 0, 20); this.up = go(this.up, H.high ? 1 : 0, 14); this.turn = go(this.turn, this.side === true ? 1.45 : +this.side || 0, 9);
    // walking: closer is towards the stickman, who stands on the picture's left before it is mirrored
    this.v = t - this.dashT < .17 ? this.dashD * 2.7 : go(this.v, ((H.closer ? 1 : 0) - (H.away ? 1 : 0)) * 1.5, t - this.dashT < .4 ? 22 : 12); this.x = Math.max(-1.1, Math.min(1.1, this.x + this.v * dt)); this.step += Math.abs(this.v) * dt;
    const bob = Math.sin(t * TAU * 1.1) * 0.015, hands = [1, -1].map(s => mix(mix(GUARD(s), BLOCK(s), this.b), HIGH(s), this.up));
    const w = Math.min(1, Math.abs(this.v) * 1.4), feet = [0, 1].map(k => ({ x: 0, y: Math.max(0, Math.sin(this.step * 9 + k * Math.PI)) * .12 * w, z: Math.cos(this.step * 9 + k * Math.PI) * .22 * w * (this.v < 0 ? -1 : 1) * Math.sin(this.turn) }));
    let twist = 0;
    this.act = this.act.filter(a => {
      const q = t - a.t0, end = a.path ? a.path[a.path.length - 1][0] : a.out, m = q < end ? 1 : Math.max(0, 1 - (q - end - .03) / a.back); if (m <= 0) return false;
      if (a.to) { const v = q < end ? Math.sin(q / end * Math.PI / 2) : Math.min(1, m); feet[a.foot] = { x: a.to.x * v, y: a.to.y * v, z: a.to.z * v }; return true; }
      const s = a.hand ? -1 : 1; let p = hands[a.hand], t0 = 0, v = 1; for (const [t1, to] of a.path) { if (q < t1) { v = Math.sin(clamp01((q - t0) / (t1 - t0)) * Math.PI / 2); p = mix(p, to(s), v); break; } p = to(s); t0 = t1; } if (q >= end) p = mix(hands[a.hand], p, Math.min(1, m));
      hands[a.hand] = p; if (!a.flat) twist += s * .45 * Math.min(1, q < end ? q / end : m); return true;
    });
    for (const h of hands) h.y += bob;
    const j = (t - this.jumpT) / .44, n = (t - this.buttT) / .34, bump = n > 0 && n < 1 ? Math.sin(n * Math.PI) : 0;
    return { hands, feet, twist, lean: this.lean, duck: this.duck, turn: this.turn, walk: { x: -this.x, z: 0 }, stagger: .12, jump: j > 0 && j < 1 ? Math.sin(j * Math.PI) * .24 : 0, bend: bump * .42, nod: bump * .5 };
  }
}
