// The player in the ring, two ways: Hero, a drawn fighter who copies your body, and Me, your own picture cut out of the room.
import { body, limb, bend, smear, glove, shoe, shadow, dice, tint, Cloth, Foot, Rag, INK, FAR, GOLD, BONE, RED, clamp, lerp, smooth, mix2, rand, TAU } from './ink.js';

const TORSO = .30, NECK = .132, ARM = .166, LEG = .252, SHO = .055, HIPS = .013, METRE = .571;   // body parts, in body heights

const mask = (c, R, rnd, INK) => {           // cloth over the whole head but the eyes
  c.save(); c.beginPath(); c.arc(0, 0, R * 1.01, 0, TAU); c.clip(); c.fillStyle = '#2c3a38'; c.beginPath(); c.moveTo(-R * 1.2, -R * 1.2); c.lineTo(R * 1.2, -R * 1.2); c.lineTo(R * 1.2, -R * (.30 + rnd() * .05)); c.quadraticCurveTo(0, -R * .52, -R * 1.2, -R * .22); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(-R * 1.2, R * .30); c.quadraticCurveTo(0, R * (.06 + rnd() * .05), R * 1.2, R * .20); c.lineTo(R * 1.2, R * 1.2); c.lineTo(-R * 1.2, R * 1.2); c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = R * .05; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-R * .8 + i * R * .4, R * (.5 + i * .06)); c.lineTo(-R * .5 + i * R * .42, R * (.72 + i * .05)); c.stroke(); } c.restore();
};
const visor = col => (c, R, rnd, INK) => { c.save(); c.beginPath(); c.arc(0, 0, R, 0, TAU); c.clip(); c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = R * .06; c.beginPath(); c.moveTo(-R * 1.1, -R * .34); c.quadraticCurveTo(0, -R * (.62 + rnd() * .04), R * 1.1, -R * .30); c.lineTo(R * 1.1, R * .12); c.quadraticCurveTo(R * .35, R * .34, R * .1, R * .10); c.quadraticCurveTo(-R * .2, R * .30, -R * 1.1, R * .12); c.closePath(); c.fill(); c.stroke(); c.restore(); };
export const OUTFITS = [
  { name: 'Scarf', col: '#f5b52e', cloth: 'scarf', brow: 1 },
  { name: 'Ninja', col: '#2fae83', cloth: 'tails', wear: mask, noMouth: true },
  { name: 'Cape', col: '#8f5bd6', cloth: 'cape', wear: visor('#8f5bd6'), eyes: '#fff' }
];

// The same outfit in red, for a friend who has chosen the same as you
export const twin = o => ({ ...o, col: '#e2493a', wear: o.cloth === 'cape' ? visor('#e2493a') : o.wear });

// Seconds: out to the target, there, and back. Every move has its own path further down, so an uppercut looks like an uppercut
const PLAN = { straight: [.065, .045, .19], hook: [.065, .05, .20], upper: [.075, .20, .24], head: [.09, .06, .24], down: [.09, .06, .24], low: [.12, .08, .24], front: [.12, .07, .26], side: [.12, .07, .26], high: [.125, .09, .28], knee: [.12, .10, .26], stomp: [.13, .07, .26],
  elbow: [.075, .06, .22], body: [.07, .05, .20], dash: [.085, .07, .25], rising: [.09, .24, .26], flypunch: [.14, .08, .25], flykick: [.15, .13, .26], slidekick: [.14, .15, .30], hammer: [.11, .09, .26], push: [.08, .10, .24], throw: [.12, .20, .28] };
export const lands = how => (PLAN[how] || PLAN.straight)[0];
const CALM = { x: 0, y: 0, u: 0, w: 0, c: 0, d: 0, b: 0, e: 0 };
const STANCE = { wide: .27, soft: .034, hop: .013, lean: .022 };
const TOP = ['sh', 'shF', 'shB', 'chest', 'neck', 'head'], ARMS = ['eF', 'eB', 'hF', 'hB'], HIP3 = ['hip', 'hipF', 'hipB'], UPPER = [...HIP3, ...TOP, ...ARMS], ease = q => 1 - (1 - q) ** 2, curve = (a, b, c, q) => { const r = 1 - q; return [r * r * a[0] + 2 * r * q * b[0] + q * q * c[0], r * r * a[1] + 2 * r * q * b[1] + q * q * c[1]]; };
const GLOW = '#fff0bd';

// What both kinds share: being pushed about, and strikes that shoot out to their target.
class Player {
  constructor() { this.at = -.6; this.reset(); }
  reset() { this.S = []; this.K = { x: 0, v: 0, r: 0, w: 0 }; this.red = this.flash = this.power = 0; this.ghosts = []; this.ghost = this.ghostT = 0; this.sl = null; this.slw = 0; this.rag = null; this.down = false; this.seed = 1; this.boil = 0; this.t = 0; }
  // e: the move. aim: gives the place to hit. ok: he is near enough. how: what kind it is by now, because a move gets its final name a moment after it starts
  // off: the camera was wrong, it was no strike after all
  strike(e, aim, ok, how = () => e.kind, off) { const kick = e.type === 'kick', k = e.side === 'left' ? 'F' : 'B'; this.S = this.S.filter(s => s.k !== k || s.kick !== kick); this.S.push({ k, kick, how, t: 0, q: 0, w: 0, aim, ok, off, trail: [] }); }
  knock(d, r = 0) { this.K.v -= d; this.K.w -= r; }
  // a quick slide over the floor. d: 1 to him, -1 away. way: how your style does it { dip, lean, stride }
  slide(d, way = {}) { this.sl = { d, t: 0, len: .38, dip: .05, lean: .08, stride: .10, ...way }; this.ghost = .30; this.ghostT = 0; }
  // pale copies of you stay behind for a moment
  haunt(dt) { for (const g of this.ghosts) g.t += dt; this.ghosts = this.ghosts.filter(g => g.t < .24); if (this.ghost > 0) { this.ghost -= dt; if ((this.ghostT -= dt) <= 0) { this.ghostT = .042; this.ghosts.push({ ...this.snap(), t: 0 }); } } }
  tick(dt) {
    this.t += dt; this.boil += dt; if (this.boil > .115) { this.boil = 0; this.seed = (this.seed * 73 + 41) % 9973; } this.red = Math.max(0, this.red - dt * 1.8); this.flash = Math.max(0, this.flash - dt); this.big = (this.big || 1) + ((this.power > 0 ? 1.55 : 1) - (this.big || 1)) * Math.min(1, dt * 9);
    const K = this.K; for (let i = 0; i < 4; i++) { const h = dt / 4; K.v += (-K.x * 70 - K.v * 11) * h; K.x += K.v * h; K.w += (-K.r * 150 - K.w * 13) * h; K.r += K.w * h; }
    let lunge = 0; for (const s of this.S) { const [out, hold, back] = PLAN[s.how()] || PLAN.straight; s.t += dt; s.end = out + hold + back; s.out = out; const q = clamp(s.t / out); s.q = q; s.on = clamp((s.t - out) / hold); s.w = s.t < out + hold ? 1 - (1 - q) ** 2.2 : 1 - smooth((s.t - out - hold) / back); lunge = Math.max(lunge, (s.lunge || 0) * s.w); for (const p of s.trail) p[2] -= dt; while (s.trail.length && s.trail[0][2] <= 0) s.trail.shift(); }
    this.S = this.S.filter(s => s.t < s.end && !s.off?.()); this.lunge = lunge; if (this.sl) { this.sl.t += dt; const q = this.sl.t / this.sl.len; this.slw = q < 1 ? Math.sin(Math.min(1, q * 1.15) ** .7 * Math.PI) : 0; if (q >= 1) this.sl = null; } else this.slw = 0;
  }
  busy(k, kick) { return this.S.find(s => s.k === k && s.kick === kick && s.how() !== 'head'); }
}

// How closely the character follows you. dir: how fast a bone turns to where yours points. arm, body: how fast the joints go there. lead: looks this many seconds ahead, which takes away some of the camera's delay. cap: but never further than this. calm: slower than this is only the shaking of the picture
export const FOLLOW = { dir: 1, arm: 44, body: 36, lead: .03, cap: .05, calm: .25 };
// a direction in the body's own frame (forward, to their left, up), calm when still and quick when quick
class Dir { constructor() { this.v = null; this.s = 0; } push(a, dt, slow = 5, quick = 9) { const l = Math.hypot(...a) || 1; a = a.map(q => q / l); if (!this.v) return this.v = a; const d = Math.hypot(a[0] - this.v[0], a[1] - this.v[1], a[2] - this.v[2]) / dt; this.s += (d - this.s) * Math.min(1, dt * 14); const k = 1 - Math.exp(-dt * (slow + quick * this.s) * FOLLOW.dir); return this.v = this.v.map((q, i) => q + (a[i] - q) * k); } }
const REST = { torso: [.05, 0, 1], neck: [.12, 0, .99], sho: [0, 1, 0], face: [.98, 0, -.17], uF: [.45, .1, -.88], lF: [.62, -.25, .74], uB: [.55, -.1, -.82], lB: [.70, .25, .66], tF: [.10, .12, -.99], sF: [-.10, .06, -.99], tB: [.16, -.12, -.98], sB: [-.08, -.06, -.99] };

export class Hero extends Player {
  constructor(o = OUTFITS[0]) { super(); this.wear(o); this.fresh(); }
  wear(o) {
    this.outfit = o; this.look = { gloves: o.col, shoes: o.col, wear: o.wear, noMouth: o.noMouth, brow: o.brow }; this.cloths = o.cloth === 'cape' ? [new Cloth(7, .058)] : [new Cloth(8, .04), new Cloth(6, .04)];
  }
  fresh() {
    this.D = {}; for (const k in REST) { this.D[k] = new Dir(); this.D[k].v = [...REST[k]]; } this.yaw = .5; this.phi = 1; this.J = this.JP = null; this.JV = {}; this.news = 0; this.hipY = .465; this.wake = 0; this.lead = 1; this.ready = 0; this.air = 0; this.legs = false; this.duck = 0; this.roll = 0; this.lon = .4; this.lat = 0; this.face = 'calm'; this.blink = 2;
    this.feet = { F: new Foot(this.at - .09), B: new Foot(this.at + .11) }; for (const k of ['F', 'B']) { this.feet[k].step = x => this.onStep?.(x, 0); this.feet[k].land = x => this.onStep?.(x, 1); } this.H = { ...CALM };
  }
  reset() { super.reset(); this.wake = 0; if (this.feet) { this.J = this.JP = null; this.JV = {}; this.face = 'calm'; this.H = { ...CALM }; this.feet.F.x = this.at - .09; this.feet.B.x = this.at + .11; } }

  // Every camera picture: which way each bone points.
  feed(lm, w, st, dt) {
    if (!lm || !st.seen) return; const D = this.D, q = v => (lm[v].visibility ?? 1), sub = (a, b) => [a.x - b.x, a.y - b.y, a.z - b.z], mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 });
    let d = st.turn - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 3.4); const s = Math.sin(this.yaw), c = Math.cos(this.yaw), B = v => [-v[0] * s - v[2] * c, v[0] * c - v[2] * s, -v[1]];
    const S = mid(w[11], w[12]), H = mid(w[23], w[24]), E = mid(w[7], w[8]);
    D.torso.push(B(sub(S, H)), dt, 6); D.neck.push(B(sub(E, S)), dt, 6); D.sho.push(B(sub(w[11], w[12])), dt, 5); D.face.push(B(sub(w[0], E)), dt, 5);
    for (const [k, i] of [['F', 0], ['B', 1]]) {
      // an arm hidden behind the body is only a guess, so it waits in guard
      const seen = Math.min(q(13 + i), q(15 + i)), hid = seen < .3 && st.side, a = B(sub(w[13 + i], w[11 + i])), b = B(sub(w[15 + i], w[13 + i]));
      D['u' + k].push(hid ? REST['u' + k] : a, dt, hid ? 3 : 7, hid ? 0 : 10); D['l' + k].push(hid ? REST['l' + k] : b, dt, hid ? 3 : 7, hid ? 0 : 10);
      if (st.legs) { D['t' + k].push(B(sub(w[25 + i], w[23 + i])), dt, 4, 8); D['s' + k].push(B(sub(w[27 + i], w[25 + i])), dt, 4, 8); } else { D['t' + k].push(REST['t' + k], dt, 4, 0); D['s' + k].push(REST['s' + k], dt, 4, 0); }
    }
    this.news += dt; this.legs = st.legs; this.duck = st.legs ? 0 : clamp(st.dy || 0, 0, .9); this.air = st.air || 0;
    const e = sub(w[7], w[8]), fr = clamp(Math.cos(this.yaw)); this.roll += (Math.atan2(e[1], Math.hypot(e[0], e[2]) || .1) * fr * .9 - this.roll) * Math.min(1, dt * 10);
  }

  update(dt, x) {
    if (!(dt > 0)) return;
    this.tick(dt); this.blink -= dt; if (this.blink < -.11) this.blink = rand(1.6, 4.5); this.at = x + this.K.x + this.lunge; const H = this.H;
    for (let i = 0; i < 4; i++) { const h = dt / 4; H.u += (-H.x * 190 - H.u * 15) * h; H.w += (-H.y * 190 - H.w * 15) * h; H.d += (-H.c * 150 - H.d * 15) * h; H.e += (-H.b * 130 - H.e * 14) * h; H.x += H.u * h; H.y += H.w * h; H.c += H.d * h; H.b += H.e * h; }
    if (this.rag) { const R = this.rag; R.step(dt); this.cloth(dt, R.B); if (this.upAt && (R.down && R.t - R.down > this.upAt || R.t > 2.5)) this.stand(x); else return; } this.wake = Math.max(0, this.wake - dt); const lazy = 1 - this.wake * 1.7;
    // The fighter always faces his opponent, but turns with you: open when you face the camera, side-on when you are.
    const y = this.yaw, phi = y > 1.6 ? 1.5 + (y - 1.6) * .8 : y < 0 ? .88 + y * .32 : .88 + .62 * smooth(y / 1.45); this.phi += (phi - this.phi) * Math.min(1, dt * 9);
    const s = Math.sin(this.phi), c = Math.cos(this.phi), pr = v => [v[0] * s - v[1] * c, v[2]], D = {}; for (const k in this.D) D[k] = this.D[k].v; const add = (a, b, l) => [a[0] + b[0] * l, a[1] + b[1] * l], open = clamp(Math.cos(y)) ** 2, J = {};
    J.sh = add([0, 0], pr(D.torso), TORSO); J.neck = add(J.sh, pr(D.neck), NECK * .42); J.head = add(J.sh, pr(D.neck), NECK); J.shF = add(J.sh, pr(D.sho), SHO); J.shB = add(J.sh, pr(D.sho), -SHO); J.chest = [J.sh[0] * .82, J.sh[1] * .82]; J.hipF = add([0, 0], pr(D.sho), HIPS); J.hipB = add([0, 0], pr(D.sho), -HIPS);
    for (const k of ['F', 'B']) { J['e' + k] = add(J['sh' + k], pr(D['u' + k]), ARM); J['h' + k] = add(J['e' + k], pr(D['l' + k]), ARM); const f = add(add(J['hip' + k], pr(D['t' + k]), LEG), pr(D['s' + k]), LEG); f[0] += (k === 'F' ? -.055 : .06) * (.35 + open * .65); J['f' + k] = f; }
    // a new picture: how fast is each joint going? Between two pictures it goes on that way for a moment
    this.since = (this.since || 0) + dt; if (this.news) { const T = Math.max(.012, this.news), was = this.JP; this.news = 0; this.since = 0; if (was) for (const k in J) { const w = this.JV[k] || [0, 0], a = [(J[k][0] - was[k][0]) / T, (J[k][1] - was[k][1]) / T], same = a[0] * w[0] + a[1] * w[1] >= 0; this.JV[k] = mix2(w, a, same ? .7 : 1); } this.JP = J; }
    const ahead = this.wake > 0 ? 0 : Math.min(.06, FOLLOW.lead + this.since) * (FOLLOW.lead > 0 ? 1 : 0) * clamp(1 - (this.since - .06) * 12);
    if (!this.J) this.J = J; for (const k in J) { const r = 1 - Math.exp(-dt * (/^[eh][FB]/.test(k) ? FOLLOW.arm : FOLLOW.body) * lazy * lazy), V = this.JV[k]; let to = J[k]; if (ahead && V) { const sp = Math.hypot(V[0], V[1]) || 1, d = sp * ahead, q = Math.min(1, FOLLOW.cap / d) * Math.max(0, 1 - FOLLOW.calm / sp); to = [to[0] + V[0] * ahead * q, to[1] + V[1] * ahead * q]; } this.J[k] = mix2(this.J[k], to, r); } const Q = { ...this.J };
    const low = this.legs ? clamp(-Math.min(Q.fF[1], Q.fB[1]), .16, .50) : .465 - this.duck * .285; this.hipY += (low - this.hipY) * (1 - Math.exp(-dt * 22 * lazy)); const air = this.air > .1 ? this.air * .285 : 0; this.lift = (this.lift || 0) + (air - (this.lift || 0)) * (1 - Math.exp(-dt * 24));
    // A fighter never stands like a pole: feet apart, knees soft, head a little forward. Your own legs decide as soon as you lift one
    const lead = Q.fB[0] - Q.fF[0]; if (Math.abs(lead) > .03) this.lead += ((lead > 0 ? 1 : -1) - this.lead) * Math.min(1, dt * 9); const high = Math.max(Q.fF[1], Q.fB[1]) + this.hipY, calm = clamp(1 - (high - .03) / .10) * (1 - clamp(this.lift * 12)); this.ready += (calm - this.ready) * Math.min(1, dt * (calm < this.ready ? 30 : 8));
    const wide = Math.max(0, STANCE.wide - Math.abs(lead)) / 2 * this.ready * lazy, soft = STANCE.soft * this.ready * lazy, hop = STANCE.hop * this.ready * lazy * Math.abs(Math.sin(this.t * 5.2)); Q.fF = [Q.fF[0] - wide * this.lead, Q.fF[1]]; Q.fB = [Q.fB[0] + wide * this.lead, Q.fB[1]];
    const ox = this.at, oy = this.hipY + this.lift - soft + hop, B = {}; for (const k in Q) B[k] = [ox + Q[k][0], oy + Q[k][1]]; B.hip = [ox, oy]; for (const k of TOP) B[k][0] += STANCE.lean * (k === 'chest' ? .6 : k === 'neck' ? 1.2 : k === 'head' ? 1.35 : 1) * lazy; for (const k of ARMS) B[k][0] += STANCE.lean * lazy;
    const bob = Math.sin(this.t * 5.2 * 2 - 1.1) * .005 * this.ready; for (const k of ['sh', 'neck', 'head', 'shF', 'shB', 'chest', 'eF', 'eB', 'hF', 'hB']) B[k][1] += bob;
    for (const k of ['head', 'neck']) { const m = k === 'head' ? 1 : .55; B[k][0] += H.x * m; B[k][1] += H.y * m; } for (const k of HIP3) B[k][0] += H.b; for (const k of ['sh', 'shF', 'shB', 'chest', 'eF', 'eB', 'hF', 'hB']) B[k][1] += Math.min(0, H.y) * .6; for (const k of ['sh', 'shF', 'shB', 'chest', 'neck', 'head', 'eF', 'eB', 'hF', 'hB']) B[k][0] += H.c * (k === 'chest' ? .7 : 1);
    for (const k of ['F', 'B']) { const F = this.feet[k], fy = Math.max(0, this.hipY + Q['f' + k][1] - (this.ready > .5 ? .012 : 0)) + this.lift; F.go(dt, B['f' + k][0], fy < .05 && this.lift < .02 ? 0 : fy, this.lift > .02); B['f' + k] = [F.x, F.y]; }
    if (this.sl) {                                              // low and wide over the floor: one foot shoots ahead, the other one stays behind
      const s = this.sl, w = this.slw, d = s.d, q = Math.min(1, w * 1.7), up = Math.max(0, -s.dip); for (const [L, x, y] of [[TOP, -d * s.lean * w, -s.dip * 1.1 * w], [ARMS, -d * s.lean * .7 * w, -s.dip * w], [HIP3, 0, -s.dip * w]]) for (const j of L) { B[j][0] += x; B[j][1] += y; }
      for (const [k, x] of [[this.lead > 0 ? 'B' : 'F', .12 + s.stride * (d > 0 ? 1.25 : .55)], [this.lead > 0 ? 'F' : 'B', -.12 - s.stride * (d > 0 ? .55 : 1.25)]]) { const f = mix2(B['f' + k], [ox + x, up * w * (x * d > 0 ? 1.3 : .8)], q); B['f' + k] = f; this.feet[k].x = f[0]; this.feet[k].y = f[1]; }
    }
    // strikes: the fist, foot, knee or head leaves your real pose, goes to the target and comes back to it
    const move = (L, dx, dy) => { for (const j of L) { B[j][0] += dx; B[j][1] += dy; } }, hopUp = (z, h) => Math.sin(clamp(z.t / (z.end * .9)) * Math.PI) * h;
    for (const z of this.S) {
      let T = z.aim(); const how = z.how(), w = z.w, q = z.q, k = z.k, o = k === 'F' ? 'B' : 'F', out = z.t < z.out, first = (v, max) => { if (out || z.lunge === undefined) z.lunge = clamp(v + this.lunge, 0, z.ok ? max : .10); };
      if (how === 'head') {                                     // back, and then forehead first into his face
        first(T[0] - B.head[0] - .20, .4); const back = out ? Math.sin(Math.min(1, q / .45) * Math.PI) * .07 : 0, go = out ? clamp((q - .3) / .7) ** 1.4 : w; move(HIP3, .05 * go, -.025 * go); move(ARMS, -.05 * go, -.10 * go); for (const [j, m, d] of [['chest', .10, .02], ['sh', .15, .035], ['shF', .15, .035], ['shB', .15, .035], ['neck', .20, .055], ['head', .27, .075]]) { B[j][0] += m * go - back * (m / .27); B[j][1] -= d * go; } z.trail.push([B.head[0], B.head[1], .10]);
      } else if (z.kick) {
        const h = B['hip' + k], len = LEG * 2, F = this.feet[k], low = how === 'low'; let f;
        if (how === 'flykick') {                                // up in the air: one leg straight at him, the other one tucked in
          const up = hopUp(z, .22), rest = B['f' + o]; first(T[0] - h[0] - len * .93, .95); move(UPPER, 0, up); move(TOP, -.13 * w, -.01 * w); move(ARMS, -.10 * w, -.02 * w); move(HIP3, .05 * w, .03 * w); const d = Math.hypot(T[0] - h[0], T[1] - h[1]) || 1, l = Math.min(1, len / d);
          f = mix2([F.x, F.y + up], [h[0] + (T[0] - h[0]) * l, h[1] + (T[1] - h[1]) * l], out ? ease(q) : w); B['f' + o] = mix2([rest[0], rest[1] + up], [h[0] - .02, h[1] - .25], w); B['h' + o] = mix2(B['h' + o], [B.sh[0] + .20, B.sh[1] + .04], w); B['h' + k] = mix2(B['h' + k], [B.sh[0] - .24, B.sh[1] - .06], w); z.trail.push([f[0], f[1], .17]);
        } else if (how === 'slidekick') {                       // down on the hip, over the floor, into his feet
          first(T[0] - B.hip[0] - .45, .95); move(UPPER, 0, (.15 - B.hip[1]) * w); move(TOP, -.23 * w, -.07 * w); move(ARMS, -.18 * w, -.05 * w); f = mix2([F.x, F.y], [T[0], .05], out ? ease(q) : w); B['f' + o] = mix2(B['f' + o], [B.hip[0] + .13, .03], w); B['h' + o] = mix2(B['h' + o], [B.hip[0] - .30, .03], w); z.trail.push([f[0], f[1] + .01, .20]);
        } else if (how === 'knee') {                                   // both hands pull him down onto it
          first(T[0] - h[0] - .27, .4); move(HIP3, .05 * w, .02 * w); move(TOP, -.03 * w, .01 * w); const kn = [h[0] + .245, h[1] + .06]; f = mix2([F.x, F.y], [kn[0] - .10, kn[1] - .23], w); for (const [n, d] of [['F', .02], ['B', -.03]]) { const g = [T[0] + .03 + d, T[1] + .30 + d]; B['h' + n] = mix2(B['h' + n], g, w * .95); B['e' + n] = mix2(B['e' + n], bend(B['sh' + n], B['h' + n], Math.max(ARM, Math.hypot(B['h' + n][0] - B['sh' + n][0], B['h' + n][1] - B['sh' + n][1]) / 2 + .001), -1), w); } z.trail.push([kn[0], kn[1], .10]);
        } else {
          const lean = low ? .05 : how === 'high' ? .16 : how === 'stomp' ? -.04 : .10, dip = low ? .075 : 0; first(T[0] - h[0] - Math.sqrt(Math.max(.02, (len * .97) ** 2 - (h[1] - dip - T[1]) ** 2)), .5); if (!z.ok) { const d = Math.hypot(T[0] - h[0], T[1] - h[1]) || 1; T = [h[0] + (T[0] - h[0]) / d * len * .96, low ? T[1] : h[1] + (T[1] - h[1]) / d * len * .96]; }
          const from = [F.x, F.y], via = how === 'stomp' ? [T[0] - .10, T[1] + .36] : [B.hip[0] + .13, B.hip[1] + .02];
          f = !out ? mix2(from, T, w) : low ? mix2(from, T, ease(q)) : q < .4 ? mix2(from, via, q / .4) : mix2(via, T, how === 'stomp' ? ((q - .4) / .6) ** 1.6 : ease((q - .4) / .6)); if (low && out) f[1] += Math.sin(q * Math.PI) * .03;      // a low kick stays near the floor all the way
          move(TOP, -lean * w, -.012 * w - dip * w); move(ARMS, -(lean + .04) * w, -.05 * w - dip * w); move(HIP3, .04 * w, .02 * w - dip * w); B['h' + k][0] -= .05 * w; z.trail.push([f[0], f[1], low ? .16 : .12]);
        }
        B['f' + k] = f;
      } else {
        const S = B['sh' + k]; let h;
        if (how === 'upper' || how === 'rising') {              // knees bend, then everything goes up: from the hip, through his chin, high over the head
          const deepR = how === 'rising' ? 1 : 0; if (deepR) { const up = z.on ** .7 * w * .13; move(UPPER, 0, up); B.fF[1] += up; B.fB[1] += up; } const dip = out ? Math.sin(q * Math.PI) * (.06 + deepR * .07) : 0, up = z.on ** .6 * w; first(T[0] - S[0] - .19, .55); move(HIP3, .03 * w, up * .055 - dip); move(TOP, .045 * w, up * .075 - dip * 1.15); S[0] += .03 * w; S[1] += .03 * up; B['f' + k][1] += .055 * up; B['f' + o][1] += .035 * up; B['h' + o][0] -= .06 * w; B['h' + o][1] -= .10 * w;
          const from = B['h' + k], deep = [S[0] + .10, B.hip[1] - .04], top = [S[0] + .13, S[1] + ARM * 1.93], c1 = 1 - q; if (!z.ok) T = [S[0] + .22, S[1] + .16];
          h = out ? [c1 * c1 * from[0] + 2 * c1 * q * deep[0] + q * q * T[0], c1 * c1 * from[1] + 2 * c1 * q * (deep[1] - .12) + q * q * T[1]] : mix2(from, mix2(T, top, ease(z.on)), w); z.trail.push([h[0], h[1], .20]);
        } else if (how === 'hammer') {                          // up over the head, and down on his
          const down = out ? clamp((q - .55) / .45) : w; first(T[0] - S[0] - .25, .6); move(TOP, -.03 * (1 - down) * w + .09 * down * w, (.03 * (1 - down) - .10 * down) * w); move(ARMS, .05 * down * w, -.06 * down * w); move(HIP3, .03 * w, -.05 * down * w); const from = B['h' + k]; h = out ? curve(from, [S[0] + .02, S[1] + .52], T, q) : mix2(from, [T[0] + .02 * z.on, T[1] - .30 * ease(z.on)], w); z.trail.push([h[0], h[1], .20]);
        } else if (how === 'flypunch') {                        // off the floor, the whole body behind the fist
          const up = hopUp(z, .19), a = B['f' + o], b = B['f' + k]; first(T[0] - S[0] - .05 - ARM * 2, .95); move(UPPER, 0, up); move(TOP, .11 * w, -.02 * w); move(ARMS, .07 * w, 0); B['f' + o] = mix2([a[0], a[1] + up], [B.hip[0] - .33, B.hip[1] - .17], w); B['f' + k] = mix2([b[0], b[1] + up], [B.hip[0] + .02, B.hip[1] - .30], w); if (!z.ok) T = [S[0] + ARM * 1.8, S[1] - .08]; h = out ? curve(B['h' + k], [S[0] + .02, S[1] + .34], T, ease(q)) : mix2(B['h' + k], T, w); z.trail.push([h[0], h[1], .17]);
        } else if (how === 'elbow') {                           // the hand stays at the chin, the elbow goes in
          first(T[0] - S[0] - .15, .5); move(TOP, .06 * w, -.005 * w); h = mix2(B['h' + k], [S[0] + .02, S[1] + .075], w); const el = mix2(B['e' + k], [Math.min(T[0], S[0] + ARM), T[1] - .02], w); if (out) el[1] += Math.sin(q * Math.PI) * .07; B['h' + k] = h; B['e' + k] = el; z.trail.push([el[0], el[1], .12]); continue;
        } else if (how === 'push' || how === 'throw') {         // both hands on his chest. A throw lifts him over
          const lift = how === 'throw' ? ease(z.on) : 0; first(T[0] - S[0] - .05 - ARM * 1.85, .6); move(TOP, (.07 - .13 * lift) * w, -.02 * w); move(HIP3, .05 * w, -.02 * w); B['f' + o][0] -= .05 * w; T = [T[0] - .01 + lift * .02, T[1] + (k === 'F' ? .035 : -.035) + lift * .42]; if (!z.ok) T = [S[0] + ARM * 1.9, S[1] - .02]; h = mix2(B['h' + k], T, w); z.trail.push([h[0], h[1], .11]);
        } else if (how === 'down') {                            // down on one knee, and down on him
          first(T[0] - S[0] - .30, .5); move(HIP3, .05 * w, -.17 * w); move(TOP, .15 * w, -.29 * w); move(ARMS, .12 * w, -.27 * w); const d = Math.hypot(T[0] - S[0], T[1] - S[1]) || 1, l = Math.min(1, ARM * 2 / d); h = mix2(B['h' + k], [S[0] + (T[0] - S[0]) * l, S[1] + (T[1] - S[1]) * l], w); if (out) h[1] += Math.sin(q * Math.PI) * .10; z.trail.push([h[0], h[1], .10]);
        } else {
          if (how === 'body') { move(HIP3, .03 * w, -.07 * w); move(TOP, .08 * w, -.14 * w); move(ARMS, .05 * w, -.10 * w); } if (how === 'dash') { move(TOP, .07 * w, -.03 * w); move(HIP3, .05 * w, -.04 * w); B['f' + o][0] -= .11 * w; B['f' + k][0] += .09 * w; }
          for (const [j, m] of [['sh', .05], ['shF', .05], ['shB', .05], ['chest', .035], ['neck', .055], ['head', .055], ['hip', .02], ['hipF', .02], ['hipB', .02]]) B[j][0] += m * w; S[0] += .045 * w;
          first(T[0] - S[0] - .05 - ARM * 2.02, .55); if (!z.ok) { const d = Math.hypot(T[0] - S[0], T[1] - S[1]); T = [S[0] + (T[0] - S[0]) / d * ARM * 2, S[1] + (T[1] - S[1]) / d * ARM * 2]; }
          h = mix2(B['h' + k], T, w); if (how === 'hook' && out) h[1] += Math.sin(q * Math.PI) * .09; z.trail.push([h[0], h[1], how === 'dash' ? .18 : .10]);
        }
        B['h' + k] = h; B['e' + k] = mix2(B['e' + k], bend(S, h, Math.max(ARM, Math.hypot(h[0] - S[0], h[1] - S[1]) / 2 + .001), -1), Math.min(1, w * 1.4));
      }
    }
    for (const k of ['F', 'B']) { const h = B['hip' + k], f = B['f' + k]; B['k' + k] = bend(h, f, Math.max(LEG, Math.hypot(h[0] - f[0], h[1] - f[1]) / 2 + .001), 1); }
    this.B = B; this.cloth(dt, B); this.haunt(dt);
    const F = D.face, a = Math.atan2(F[0] * s - F[1] * c, F[0] * c + F[1] * s); this.lon += (clamp(a * .42, -.7, .75) - this.lon) * Math.min(1, dt * 12); this.lat += (clamp((F[2] + .17) * 1.1, -.5, .5) - this.lat) * Math.min(1, dt * 12);
  }
  cloth(dt, B) {
    const n = B.neck, h = B.head, o = this.outfit.cloth, a = Math.atan2(h[0] - n[0], h[1] - n[1]); if (o === 'cape') this.cloths[0].step(dt, (B.shB || B.sh)[0] - .02, (B.shB || B.sh)[1] + .01); else if (o === 'tails') this.cloths.forEach((q, i) => q.step(dt, h[0] - Math.cos(a) * .072, h[1] + Math.sin(a) * .07 + .012 - i * .014)); else this.cloths.forEach((q, i) => q.step(dt, n[0] - .03, n[1] + .012 - i * .012));
  }
  // where: 'head' throws your head back, 'belly' folds you over it, 'top' pushes your head down
  hurt(p, where) { const H = this.H, [x, y, c, b] = { head: [-4.2, .9, -1.6, .2], belly: [1.7, -3.0, .3, -2.9], top: [.9, -4.6, .2, -.8], feet: [.8, -1.2, .4, -1.6] }[where]; H.u += x * p; H.w += y * p; H.d += c * p; H.e += b * p; this.red = 1; this.face = 'hurt'; this.faceT = .35 + p * .1; }
  // Off your feet for a moment. how: 'up' thrown by an uppercut, 'feet' legs kicked away, 'over' turned over, 'back' pushed over
  toss(how) {
    if (this.rag) return; this.S = []; this.rag = new Rag(this.full(), () => [0, 0], this.box || [-1.75, 9]); const R = this.rag; if (how === 'up') { R.go(-.42, 1.55, -2.4, -1); for (const k of ['hF', 'hB', 'fF', 'fB']) R.nudge(k, rand(-.3, .3), rand(-.8, -.3)); } else if (how === 'over') { R.go(-.85, .9, -3.6, -1); R.nudge('head', -.9, -.4); } else if (how === 'back') { R.go(-.95, .62, -2.2, -1); R.nudge('head', -.5, .1); } else { R.go(-.08, .22, -4.8, -1); for (const k of ['fF', 'fB']) R.nudge(k, 1.5, 1.1); for (const k of ['hF', 'hB']) R.nudge(k, rand(-.4, .4), 1); }
    R.bump = (x, v) => this.onBump?.(x, v); this.upAt = .22; this.face = 'out'; this.faceT = 0;
  }
  get aloft() { return !!this.rag?.air; }
  // hit again while you fly. away: the last one sends you off
  float(p, n, away) { const R = this.rag; if (!R) return; if (away) return R.go(-.95 - p * .4, .62, -1.6, -1, 0); R.go(-.22 - p * .12, Math.max(.35, 1.35 - n * .22), -.6, -1, .1); for (const k of ['hF', 'hB', 'fF', 'fB']) R.nudge(k, rand(-.4, .4), rand(-.5, .5)); }
  // back on your feet: from where he lies into your own pose
  stand(x = this.at) {
    const B = this.rag?.B; if (!B || !this.rag.down && this.rag.t < 2.5) return; this.rag = null; this.upAt = 0; this.K.x = clamp(B.hip[0] - x, -.6, .3); this.K.v = 0; this.at = x + this.K.x; this.hipY = B.hip[1]; this.lift = 0; this.wake = .55; this.face = 'hurt'; this.faceT = .5; const n = k => [B[k][0] - B.hip[0], B[k][1] - B.hip[1]], J = this.J || {};
    for (const k in J) J[k] = B[k] ? n(k) : /^sh/.test(k) ? n('sh') : [0, 0]; for (const k of ['F', 'B']) { this.feet[k].x = B['f' + k][0]; this.feet[k].y = B['f' + k][1]; this.feet[k].k = 1; }
  }
  get tossed() { return !!this.rag; }
  get low() { const B = this.rag ? this.rag.B : this.B; return B ? [Math.max(B.fF[0], B.fB[0]) + .02, .06] : [this.at + .1, .06]; }
  fall(p = 1) { if (this.rag) { this.upAt = 0; this.face = 'out'; return; } this.upAt = 0; this.rag = new Rag(this.full(), (k, x, y) => [-(.7 + y * 1.3) * (.7 + p * .4), (.5 + Math.random() * .3) * (.4 + y * .8)], this.box || [-1.75, 9]); this.rag.bump = (x, v) => this.onBump?.(x, v); this.face = 'out'; }
  snap() { return { B: this.B }; }
  full() { const B = { ...this.B }; delete B.shF; delete B.shB; delete B.hipF; delete B.hipB; return B; }
  get head() { return (this.rag ? this.rag.B : this.B || { head: [this.at, .9] }).head; }
  get chest() { const B = this.rag ? this.rag.B : this.B; return B ? B.chest : [this.at, .7]; }
  hand(k) { return (this.rag ? this.rag.B : this.B)?.['h' + k]; }
  draw(c, v) {
    const B = this.rag ? this.rag.B : this.B; if (!B) return; const o = this.outfit, col = o.col;
    for (const g of this.ghosts) { c.globalAlpha = .34 * (1 - g.t / .24); body(c, v, g.B, { look: {}, seed: this.seed, d: 1, ghost: col, rag: true }); } c.globalAlpha = 1;
    for (const z of this.S) if (z.trail.length > 1 && (z.on < 1 || z.w > .8)) smear(c, v, z.trail, (['upper', 'rising', 'hammer'].includes(z.how()) ? .052 : z.how() === 'head' ? .06 : z.kick ? .036 : .034) * (this.power > 0 ? 1.4 : 1), this.power > 0 ? GLOW : z.how() === 'head' ? '#fff' : col, .6);
    const tails = (c, v, wh) => { if (o.cloth === 'cape') this.cloths[0].draw(c, v, .10, .19, col, wh); else { this.cloths[1].draw(c, v, .026, .034, tint(col, -.25), wh); this.cloths[0].draw(c, v, .03, .042, col, wh); } };
    const scarf = o.cloth === 'tails' ? null : (c, v, P, wh) => { const n = P.neck, r = v.u * (o.cloth === 'cape' ? .03 : .04); c.save(); c.translate(n[0], n[1]); c.rotate(Math.atan2(P.head[0] - n[0], n[1] - P.head[1])); c.fillStyle = wh ? '#fff' : col; c.strokeStyle = INK; c.lineWidth = v.u * .006; c.beginPath(); c.ellipse(0, r * .15, r, r * .52, .12, 0, TAU); c.fill(); c.stroke(); if (!wh) { c.lineWidth = v.u * .003; c.beginPath(); c.arc(-r * .1, -r * .5, r * .8, .7, 2.2); c.stroke(); } c.restore(); };
    if (this.power > 0 && !this.rag) for (const k of ['B', 'F']) strong(c, v, v.at(B['h' + k]), v.u * .075, this.seed + (k === 'F' ? 0 : 7));
    body(c, v, B, { look: this.look, fists: this.big, seed: this.seed, d: 1, face: this.face, lon: this.rag ? .3 : this.lon, lat: this.rag ? 0 : this.lat, roll: Math.atan2(v.X(B.head[0]) - v.X(B.neck[0]), v.Y(B.neck[1]) - v.Y(B.head[1])) * .8 - (this.rag ? 0 : this.roll), white: this.flash > 0, up: this.rag ? 0 : this.lift || 0, rag: !!this.rag, tails, scarf, blink: this.blink < 0 && this.face === 'calm' });
  }
}

export class Me extends Player {
  constructor() { super(); this.k = 1.2; this.ax = .89; this.g = .95; this.pts = null; this.u = .24; this.lean = 0; this.leanV = 0; this.legs = true; this.feet = { F: new Foot(), B: new Foot() }; }
  reset() { super.reset(); this.still = null; this.lean = this.leanV = 0; this.T = null; this.G = { y: 0, r: 0, s: 0 }; }
  feed(lm, w, st, dt, aspect) {
    if (!lm || !st.seen || this.still) return; const P = lm.map(p => [p.x * aspect, p.y, p.visibility ?? 1]), first = !this.pts; this.pts = P; this.u = st.torso; this.k += (1 / (3.5 * st.torso) - this.k) * (first ? 1 : Math.min(1, dt * 5));
    const hx = (P[23][0] + P[24][0]) / 2, hy = (P[23][1] + P[24][1]) / 2; this.ax += (hx - this.ax) * (first ? 1 : Math.min(1, dt * 11)); this.legs = st.legs;
    const low = st.legs ? Math.max(...[27, 28, 29, 30, 31, 32].map(i => lm[i].visibility > .3 || i < 29 ? P[i][1] : 0)) - st.torso * .02 : hy + 1.84 * st.torso; this.g += (low - this.g) * (first ? 1 : Math.min(1, dt * (st.legs ? low > this.g ? 12 : 1.6 : 1.1)));
  }
  get turned() { return this.lean + this.K.r * .5 + this.G.r; }
  map(p) { const G = this.G, a = this.turned, x = -(p[0] - this.ax) * this.k * (1 - G.s * .5), y = (this.g - p[1]) * this.k * (1 + G.s), c = Math.cos(a), s = Math.sin(a); return [this.at + x * c + y * s, y * c - x * s + G.y]; }      // a point of the picture, moved with it
  update(dt, x) {
    if (!(dt > 0)) return;
    this.tick(dt); this.at = x + this.K.x + this.lunge;
    if (this.down) { this.leanV += (1.2 + Math.abs(this.lean) * 9) * dt; this.lean -= this.leanV * dt; if (this.lean < -1.5) { this.lean = -1.5; if (this.leanV > .8) this.onBump?.(this.at - .5, this.leanV * .6); this.leanV *= -.28; } }
    for (const [k, d] of [['F', -.085], ['B', .095]]) this.feet[k].go(dt, this.at + d, 0, false);
    if (this.T) {                                               // thrown: up and over, flat on the back, and up again
      const T = this.T, up = T.how === 'up', fly = up ? .72 : .36; T.t += dt; const q = clamp(T.t / fly), lie = T.t - fly; this.lean = -1.42 * (up ? smooth(q) : q * q) * (1 - smooth((lie - .30) / .34)); T.y = Math.sin(q * Math.PI) * (up ? .46 : .12); if (q >= 1 && !T.hit) { T.hit = true; this.onBump?.(this.at - .4, 1.4); } if (lie > .64) { this.T = null; this.lean = 0; }
    }
    const SL = this.sl, sw = this.slw;
    // the picture itself goes along: it crouches, stretches, hops and leans with the move
    const G = { y: this.T?.y || 0, r: 0, s: 0 }; for (const z of this.S) { const how = z.how(), w = z.w, dip = z.t < z.out ? Math.sin(z.q * Math.PI) : 0; if (how === 'upper') { G.s += z.on * w * .07 - dip * .07; G.y += z.on ** .6 * w * .06; G.r += .03 * w; } else if (how === 'low') { G.s -= .05 * w; G.r -= .05 * w; } else if (how === 'high') G.r -= .10 * w; else if (how === 'knee') { G.y += .03 * w; G.r -= .04 * w; } else if (how === 'down') { G.s -= .15 * w; G.r += .10 * w; } else if (how === 'head') G.r += .26 * w - dip * .20;
      else if (how === 'rising') { G.s += z.on * w * .08 - dip * .16; G.y += z.on ** .6 * w * .17; } else if (how === 'flypunch' || how === 'flykick') { G.y += Math.sin(clamp(z.t / (z.end * .9)) * Math.PI) * .20; G.r += (how === 'flypunch' ? .20 : -.30) * w; } else if (how === 'slidekick') { G.s -= .16 * w; G.r -= .62 * w; G.y -= .02 * w; }
      else if (how === 'hammer') { G.s += dip * .05 - .07 * w * z.on; G.r += .15 * w * z.on - dip * .05; } else if (how === 'push') G.r += .06 * w; else if (how === 'throw') G.r += (.05 - .13 * z.on) * w; else if (how === 'elbow') G.r += .10 * w; else if (how === 'body') { G.s -= .11 * w; G.r += .07 * w; } else if (how === 'dash') { G.r += .13 * w; G.s -= .03 * w; } }
    if (SL) { G.r -= SL.d * SL.lean * 1.5 * sw; G.s -= SL.dip * 1.4 * sw; } if (this.squeeze > .002) { G.s -= this.squeeze; this.squeeze *= Math.exp(-dt * 7); } this.G = G;
    for (const z of this.S) {
      const how = z.how(), kick = z.kick, q = z.q, out = z.t < z.out, w = z.w; let T = z.aim(), from = kick ? this.foot(z.k) : this.hand(z.k) || [this.at, .7]; if (how === 'knee') from = [this.at + .04, .40]; if (how === 'elbow') from = [this.at + .10, .74]; if (how === 'head') { from = this.head; T = [from[0] + .1, from[1] - .04]; }
      if (out || z.lunge === undefined) z.lunge = clamp(z.aim()[0] - from[0] + this.lunge - ({ head: .20, knee: .22, upper: .2, rising: .2, elbow: .2, hammer: .24, throw: .24 }[how] || .2), 0, z.ok ? ({ head: .4, knee: .4, upper: .4, rising: .45, elbow: .4, hammer: .45, push: .35, throw: .4, dash: .5, flypunch: .7, flykick: .7, slidekick: .7 }[how] || .32) : .06); if (!z.ok) { const d = Math.hypot(T[0] - from[0], T[1] - from[1]) || 1, l = kick ? .5 : .36; if (d > l) T = [from[0] + (T[0] - from[0]) / d * l, from[1] + (T[1] - from[1]) / d * l]; }
      const arc = out ? Math.sin(q * Math.PI) : 0; let p = mix2(from, T, w), life = .11;
      if (how === 'hammer') { p = out ? curve(from, [this.at + .10, 1.30], T, q) : mix2(from, [T[0] + .02, T[1] - .28 * ease(z.on)], w); life = .20; } else if (how === 'flypunch') { p = out ? curve(from, [this.at + .12, 1.18], T, ease(q)) : mix2(from, T, w); life = .17; } else if (how === 'push' || how === 'throw') { const l = how === 'throw' ? ease(z.on) * .36 : 0; p = mix2(from, [T[0] - .01, T[1] + (z.k === 'F' ? .045 : -.045) + l], w); }
      else if (how === 'slidekick') { p = mix2([from[0], Math.min(from[1], .08)], T, w); life = .20; } else if (how === 'flykick') { p[1] += arc * .04; life = .17; } else if (how === 'dash') { life = .18; } else if (how === 'elbow') { p[1] += arc * .06; }
      else if (how === 'upper' || how === 'rising') { const a = [this.at + .14, .36], c1 = 1 - q; p = out ? [c1 * c1 * a[0] + 2 * c1 * q * (a[0] + .08) + q * q * T[0], c1 * c1 * a[1] + 2 * c1 * q * (a[1] - .06) + q * q * T[1]] : mix2(from, [T[0] - .03 * z.on, T[1] + .30 * ease(z.on)], w); life = .20; }
      else if (how === 'hook') p[1] += arc * .10; else if (how === 'low') { p = mix2([from[0], Math.min(from[1], .10)], T, w); p[1] += arc * .03; life = .16; } else if (how === 'stomp') { const via = [T[0] - .08, T[1] + .40]; p = !out ? mix2(from, T, w) : q < .45 ? mix2(from, via, q / .45) : mix2(via, T, ((q - .45) / .55) ** 1.6); } else if (how === 'down') p[1] += arc * .10; else p[1] += kick ? -arc * .05 : arc * .02;
      const o = z.p; z.p = p; if (how === 'push' || how === 'throw') z.dir = how === 'throw' ? -z.on : 0; else if (o && Math.hypot(p[0] - o[0], p[1] - o[1]) > .012 && z.w > .3 && z.on < 1) z.dir = Math.atan2(-(p[1] - o[1]), p[0] - o[0]); z.trail.push([p[0], p[1], life]);
    }
    this.haunt(dt);
  }
  snap() { return { at: this.at, a: this.turned, G: this.G }; }
  toss(how) { if (this.T || this.down) return; this.S = []; this.T = { t: 0, how: how === 'over' ? 'up' : how, y: 0 }; }
  get aloft() { return !!this.T && !this.T.hit; }
  float(p, n, away) { if (this.aloft) this.T.t = Math.min(this.T.t, away ? .36 : .27); }
  stand() { if (this.T && this.T.hit) this.T.t = Math.max(this.T.t, (this.T.how === 'up' ? .72 : .36) + .30); }
  get tossed() { return !!this.T; }
  get low() { return [this.at + .09, .06]; }
  hurt(p, where) { this.red = 1; this.K.w += (where === 'head' ? -1.8 : where === 'belly' ? 1.5 : where === 'top' ? .9 : -.6) * p; this.squeeze = where === 'top' ? .20 : where === 'belly' ? .10 : 0; }
  fall() { if (this.down) return; this.T = null; this.down = true; this.red = Math.min(this.red, .3); this.leanV = .5; const s = this.src?.(); if (s) { this.still = document.createElement('canvas'); this.still.width = s.width; this.still.height = s.height; const x = this.still.getContext('2d'); x.drawImage(s, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(60,40,50,.35)'; x.fillRect(0, 0, s.width, s.height); } }
  get head() { return this.pts ? this.map(this.pts[0]) : [this.at, .9]; }
  get chest() { if (!this.pts) return [this.at, .7]; const P = this.pts; return this.map([(P[11][0] + P[12][0] + P[23][0] + P[24][0]) / 4, (P[11][1] + P[12][1]) * .35 + (P[23][1] + P[24][1]) * .15]); }
  hand(k) { return this.pts ? this.map(this.pts[k === 'F' ? 15 : 16]) : null; }
  foot(k) { return this.legs && this.pts ? this.map(this.pts[k === 'F' ? 27 : 28]) : [this.feet[k].x, .06]; }
  draw(c, v) {
    const src = this.still || this.src?.(); if (!src || !this.pts) return false; const s = this.k * v.u / src.height, X = v.X(this.at), rnd = dice(this.seed), P = this.pts;
    const G = this.G; shadow(c, v, this.at + this.lean * .3, G.y, .24 - this.lean * .22);
    for (const g of this.ghosts) { c.save(); c.globalAlpha = .28 * (1 - g.t / .24); c.translate(v.X(g.at), v.floor - g.G.y * v.u); c.rotate(g.a); c.scale(-s * (1 - g.G.s * .5), s * (1 + g.G.s)); c.drawImage(src, -this.ax * src.height, -this.g * src.height); c.restore(); }
    c.save(); c.translate(X, v.floor - G.y * v.u); c.rotate(this.turned);
    if (!this.legs) {                                        // no feet in the picture: he gets drawn legs
      const h = [(P[23][0] + P[24][0]) / 2, (P[23][1] + P[24][1]) / 2], hip = [-(h[0] - this.ax) * this.k * v.u, -(this.g - h[1]) * this.k * v.u];
      for (const [k, dx, col, m] of [['B', .035, FAR, .92], ['F', -.035, INK, 1]]) { const f = [(this.feet[k].x - this.at) * v.u, -this.feet[k].y * v.u], a = [hip[0] + dx * v.u, hip[1]], kn = bend(a, f, Math.max(LEG * v.u, Math.hypot(a[0] - f[0], a[1] - f[1]) / 2 + 1), -1); limb(c, [a, kn, f], [v.u * .05 * m, v.u * .036 * m, v.u * .024 * m], col, rnd); shoe(c, kn, f, 1, v.u * .04, k === 'B' ? tint(GOLD, -.25) : GOLD, true, rnd); }
    }
    c.scale(-s * (1 - G.s * .5), s * (1 + G.s)); let pic = src; if (this.red > .05 || this.flash > 0) { const t = this.tmp = this.tmp || document.createElement('canvas'); if (t.width !== src.width || t.height !== src.height) { t.width = src.width; t.height = src.height; } const x = t.getContext('2d'); x.globalCompositeOperation = 'copy'; x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = this.flash > 0 ? 'rgba(255,255,255,.85)' : `rgba(226,61,40,${(this.red * .6).toFixed(2)})`; x.fillRect(0, 0, t.width, t.height); pic = t; }
    c.drawImage(pic, -this.ax * src.height, -this.g * src.height); c.restore();
    if (this.down) return true;
    for (const [k, w, e] of [['B', 16, 14], ['F', 15, 13]]) { if (this.busy(k, false) || P[w][2] < .3) continue; const a = v.at(this.map(P[w])), b = v.at(this.map(P[e])), r = Math.atan2(a[1] - b[1], a[0] - b[0]), q = v.u * (this.power > 0 ? .064 : .042); if (this.power > 0) strong(c, v, a, v.u * .085, this.seed + (k === 'F' ? 0 : 7)); glove(c, a[0] + Math.cos(r) * q * .5, a[1] + Math.sin(r) * q * .5, q, r, k === 'B' ? tint2(GOLD) : GOLD); }
    return true;
  }
  // flying fists, knees and boots go over everything
  over(c, v) {
    for (const z of this.S) if (z.p) {
      const how = z.how(), big = this.power > 0 ? 1.4 : 1; if (z.on < 1 || z.w > .8) smear(c, v, z.trail, (how === 'upper' || how === 'rising' || how === 'hammer' ? .06 : how === 'head' ? .07 : z.kick ? .044 : .04) * big, this.power > 0 ? GLOW : how === 'head' ? '#fff' : GOLD, .6); if (how === 'head') continue;
      const b = v.at(z.p), r = z.dir ?? 0, q = v.u * .05 * (z.kick ? 1 : big); c.globalAlpha = clamp(z.w * 3);
      if (how === 'knee' || how === 'elbow') { c.save(); c.translate(b[0], b[1]); if (how === 'elbow') { c.rotate(1.35); c.scale(.8, .8); } c.fillStyle = GOLD; c.strokeStyle = INK; c.lineWidth = q * .16; c.beginPath(); c.roundRect(-q * .95, -q * 1.05, q * 1.9, q * 2.1, q * .8); c.fill(); c.stroke(); c.lineWidth = q * .11; for (const y of [-.38, .02, .42]) { c.beginPath(); c.moveTo(-q * .55, y * q); c.lineTo(q * .55, (y - .06) * q); c.stroke(); } c.restore(); }
      else if (!z.kick) glove(c, b[0], b[1], q, r, GOLD);
      else { c.save(); c.translate(b[0], b[1]); if (how === 'stomp') c.rotate(.15); else if (how === 'low' || how === 'slidekick') c.rotate(-.05); else c.rotate(r); c.fillStyle = GOLD; c.strokeStyle = INK; c.lineWidth = q * .16; c.lineJoin = 'round'; c.beginPath(); if (how === 'low' || how === 'stomp' || how === 'slidekick') { c.moveTo(-q * .7, -q * 1.5); c.lineTo(q * .35, -q * 1.5); c.lineTo(q * .45, -q * .45); c.quadraticCurveTo(q * 1.65, -q * .35, q * 1.6, q * .6); c.lineTo(-q * .8, q * .6); } else { c.moveTo(-q * 1.2, -q * .55); c.lineTo(q * .3, -q * 1.55); c.quadraticCurveTo(q, -q * 1.6, q * .95, -q * .8); c.lineTo(q * .95, q * .7); c.lineTo(-q * 1.1, q * .55); } c.closePath(); c.fill(); c.stroke(); c.fillStyle = INK; if (how === 'low' || how === 'stomp' || how === 'slidekick') c.fillRect(-q * .82, q * .42, q * 2.45, q * .28); else c.fillRect(q * .72, -q * 1.45, q * .3, q * 2.1); c.restore(); } c.globalAlpha = 1;
    }
  }
}
// the blue arc in front of a face with both hands up
export function shield(c, v, head) { const h = v.at(head), r = v.u * .17; c.save(); c.strokeStyle = '#5b93ff'; c.lineCap = 'round'; for (const [q, w, a] of [[0, .016, .95], [.026, .008, .5]]) { c.globalAlpha = a; c.lineWidth = v.u * w; c.beginPath(); c.arc(h[0] - v.u * .02, h[1] + r * .25, r + q * v.u, -.85, .85); c.stroke(); } c.restore(); }
// full power: short ink strokes around a big fist, like in a comic
function strong(c, v, p, r, seed) { c.save(); c.lineCap = 'round'; for (const [w, col] of [[.013, INK], [.006, '#fff']]) { const d = dice(seed * 31 + 7); c.strokeStyle = col; c.lineWidth = v.u * w; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + d() * .5, l = r * (1.0 + d() * .16), m = l + r * (.34 + d() * .25); c.beginPath(); c.moveTo(p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l); c.lineTo(p[0] + Math.cos(a) * m, p[1] + Math.sin(a) * m); c.stroke(); } } c.restore(); }
const tint2 = () => '#d99a1c';
