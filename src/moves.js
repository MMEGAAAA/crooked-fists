// Turns body points into moves: punch, kick, headbutt, block, dodge, walking, turning.
// Whether an arm or a leg is striking is decided by brain.js, which has learned it from recordings of real people. The rest is measured here.
// A punch is a 'straight', a 'hook', an 'upper' (from down to up) or a 'hammer' (from over the head down). A 'push' is both hands forward, when you stand turned to him. A kick is 'low' (at his legs), 'front' or 'side', 'high', or a 'knee'.
// A strike is reported at once. While `live` is true its kind, its speed and its power still get better.
// Works on MediaPipe's 33 points. Nothing here knows about the camera or the game,
// so tests can feed it filmed or made-up bodies.
import { Sense, Soft, arm as ARM, leg as LEG } from './brain.js';
export { Soft };

const NOSE = 0, SH = [11, 12], EL = [13, 14], WR = [15, 16], HIP = [23, 24], KNEE = [25, 26], ANK = [27, 28], KIND = ['straight', 'hook', 'upper', 'hammer', 'push'], KICK = ['low', 'front', 'high', 'knee'];

// Distances are in "torsos" (shoulder to hip, about half a metre), so they hold at any distance from the camera.
export const TUNE = {
  sure: .5, calm: .3,          // the brain is this sure of a punch: it counts. It must fall under the second before the same arm can hit again
  keen: .1,                    // he is in reach: a punch is likely, so this much less is enough. He is far away: this much more is needed
  kick: .5, kickCalm: .3,      // the same for a leg
  kickBlind: .6,               // your feet are cut off, but your knees show: a kick still counts, it only has to be clearer
  both: .3,                    // both fists went up at least this much together: that was a block. If it looked like a punch, the punch is taken back (off) before it lands
  twin: .3, same: .12,         // both fists went up together at least this much, and now both are high: a block, never a punch
  dim: .2,                     // in a dark room hands jump about in the picture: this much more is needed
  hook: 1.5, upper: 1.15,      // these two look a lot like a straight punch from the front: their name gets a little help
  punchGap: .15, kickGap: .42, // seconds between two punches of one hand, and between two kicks
  other: .09,                  // nobody hits with both hands within a tenth of a second: that is one punch, read twice
  foot: .16,                   // a kicking foot moves at least this far in the picture. The leg you stand on does not
  lowKick: .50, highKick: 1.5, // how high the foot goes: below the first it is a low kick, above the second a high one
  guard: .05, stay: .17,       // block: both wrists are higher than this under the middle of the shoulders. Easier to stay in than to enter
  soon: .07,                   // a hand on its way up counts this many seconds early
  butt: .48,                   // headbutts: the head snaps this far to the front
  lean: .40, back: .27, step: .60, duck: .34,
  see: .5
};
const NORMAL = { punch: 5.6, low: 7, front: 9, side: 9, high: 12, knee: 6 };      // metres a second of an ordinary punch or kick
const PUSH = 4, FOCAL = 1.25;      // a usual webcam: focal length in picture heights

// The name of a kick. say: what the brain thinks. geo: what the height of the foot says. It only has the last word when the two are far apart
const NAME = (geo, say, lift) => say === 'low' && lift > .8 ? geo : say !== 'high' && lift > 1.6 ? 'high' : say;
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const trim = (h, t, w) => { while (h.length && t - h[0].t > w) h.shift(); };

export class Moves {
  // even: set it for a made-up body, which has no real strength: every hit is this hard. keen: 1 when a punch is likely, -1 when it is not. dark: the room is dark
  constructor() { this.even = 0; this.keen = 0; this.dark = false; this.usual = { punch: [[NORMAL.punch, 1], [NORMAL.punch, 1]], kick: [[1, 1], [1, 1]], fist: [[11, 2], [11, 2]] }; this.reset(); }

  reset() {
    this.t = -1; this.size = 0; this.ground = null; this.home = null; this.stand = 0; this.origin = null; this.legsSeen = 0; this.kneesSeen = 0; this.highT = 0; this.path = []; this.dashT = -9;
    this.sense = new Sense(); this.arm = [0, 1].map(() => ({ z: [], ready: true, last: -9, sure: 0, ev: null }));
    this.leg = [0, 1].map(() => ({ ready: true, last: -9, sure: 0, rest: 0 })); this.feet = []; this.kicking = null; this.nods = []; this.buttT = -9;
    this.sx = new Soft(1.5, 4); this.sz = new Soft(.8, 3); this.tx = new Soft(1, 2); this.tz = new Soft(1, 2);
    this.state = { seen: false, legs: false, kicks: false, block: false, dodge: null, high: false, side: false, turn: 0, near: 0, torso: 0, home: null, hands: [null, null] };
  }
  // Where the player stands now becomes the middle of their floor.
  centre() { this.origin = null; }

  // lm: points on the picture (0..1). world: the same points in metres. aspect: picture width / height.
  push(t, lm, world, aspect) {
    const out = [], st = this.state, T = TUNE;
    if (!lm || lm.length < 33 || !world) { this.lose(); return out; }
    if (t <= this.t) { if (this.t - t < 1) return out; this.t = -1; this.clear(); }                 // a clock that jumped back must not switch the detector off
    const dt = this.t < 0 ? 0.033 : t - this.t;
    if (dt > 0.35) this.clear();
    this.t = t;
    const P = i => ({ x: lm[i].x * aspect, y: lm[i].y, v: lm[i].visibility ?? 1 });
    const ok = i => (lm[i].visibility ?? 1) > T.see;
    const s = SH.map(P), e = EL.map(P), w = WR.map(P), h = HIP.map(P), a = ANK.map(P), nose = P(NOSE);
    const sm = mid(s[0], s[1]), hm = mid(h[0], h[1]);
    st.seen = (ok(SH[0]) || ok(SH[1])) && ok(NOSE);
    if (!st.seen) { this.lose(); return out; }

    // --- size: how many picture heights a metre is, from every point that is in view. It holds when the body turns.
    const use = [0, 11, 12, 23, 24, 25, 26, 27, 28].filter(i => i < 23 || ok(i)); let n = 0, mx = 0, my = 0, wx = 0, wy = 0;
    for (const i of use) { n++; mx += lm[i].x * aspect; my += lm[i].y; wx += world[i].x; wy += world[i].y; } mx /= n; my /= n; wx /= n; wy /= n;
    let up = 0, lo = 1e-6; for (const i of use) { const X = world[i].x - wx, Y = world[i].y - wy; up += (lm[i].x * aspect - mx) * X + (lm[i].y - my) * Y; lo += X * X + Y * Y; }
    const scale = clamp(up / lo, .08, 2), unit = scale * .5;
    this.size = this.size ? this.size + (unit - this.size) * Math.min(1, dt * 3) : unit;
    const u = st.torso = this.size;

    // --- which way the body faces. 0: the camera. 90 degrees: the stickman (the picture's left before it is mirrored)
    const rx = this.tx.push(world[11].x - world[12].x, dt), rz = this.tz.push(world[11].z - world[12].z, dt);
    st.turn = Math.atan2(-rz, rx); const sideways = Math.abs(Math.sin(st.turn));
    st.side = sideways > (st.side ? .55 : .7);
    this.sense.push(t, lm, world, aspect);

    // --- walking, in metres from where the fight started
    const X = this.sx.push((hm.x - aspect / 2) / u * .5, dt), Z = this.sz.push(FOCAL * .5 / u, dt);
    if (!this.origin) this.origin = { X, Z };
    st.near = -(X - this.origin.X) + (this.origin.Z - Z) * .8;

    // --- legs count only after they have been in view for a moment
    const inFrame = i => lm[i].y < 1.0 && lm[i].x > -0.02 && lm[i].x < 1.02;
    const legs = ANK.every(i => (lm[i].visibility ?? 1) > .3 && inFrame(i)) && KNEE.some(ok);
    this.legsSeen = clamp(this.legsSeen + (legs ? dt : -dt), -0.4, 0.6);
    if (this.legsSeen >= 0.35) st.legs = true;
    if (this.legsSeen <= -0.1) st.legs = false;
    const knees = legs || KNEE.every(i => ok(i) && inFrame(i)); this.kneesSeen = clamp(this.kneesSeen + (knees ? dt : -dt), -.4, .6); st.kicks = st.legs || this.kneesSeen > (st.kicks ? -.1 : .35);

    // --- both feet off the floor
    // Each foot has its own floor: when you stand turned, the far foot looks higher in the picture
    if (legs) { let up = 9; for (const k of [0, 1]) { const y = a[k].y, g = this.ground?.[k]; (this.ground ||= [])[k] = g === undefined || y > g ? y : g + (y - g) * Math.min(1, dt * .9); up = Math.min(up, (this.ground[k] - y) / u - .04); } st.air = Math.max(0, up); } else { this.ground = null; st.air = 0; }

    // --- kicks first, so a kick's arm swing is not read as a punch
    const wh = { x: (world[23].x + world[24].x) / 2, y: (world[23].y + world[24].y) / 2, z: (world[23].z + world[24].z) / 2 }; let kicked = false;
    if (st.kicks && knees) {
      const F = this.feet, leg = k => { const A = world[ANK[k]], K = lm[KNEE[k]]; return { x: (a[k].x - hm.x) / u, y: (a[k].y - hm.y) / u, ky: (K.y - hm.y) / u, ax: a[k].x / u, ay: a[k].y / u, kx: K.x * aspect / u, kz: K.y / u, up: (a[1 - k].y - a[k].y) / u, X: (A.x - wh.x) * 2, Y: (A.y - wh.y) * 2, Z: (A.z - wh.z) * 2 }; };
      const q0 = { t, f: [leg(0), leg(1)] }; F.push(q0); trim(F, t, .30);
      const S = [0, 1].map(k => this.sense.window('leg', k)), sure = S.map(x => LEG.sure(x)), need = st.legs && legs ? T.kick : T.kickBlind;
      for (const k of [0, 1]) {
        const L = this.leg[k], O = this.leg[1 - k], raw = q0.f[k].up; L.rest += (clamp(raw, -.35, .35) - L.rest) * Math.min(1, dt * (Math.abs(raw - L.rest) < .2 ? 1.5 : .5)); if (sure[k] < T.kickCalm) L.ready = true;
        const path = Math.max(...F.map(b => Math.max(Math.hypot(q0.f[k].ax - b.f[k].ax, q0.f[k].ay - b.f[k].ay), Math.hypot(q0.f[k].kx - b.f[k].kx, q0.f[k].kz - b.f[k].kz))));
        if (!kicked && L.ready && sure[k] > need && sure[k] >= sure[1 - k] && path > T.foot && t - L.last > T.kickGap && t - O.last > T.kickGap) {
          const e = { type: 'kick', side: k ? 'right' : 'left', power: .4, speed: 0, kind: 'low', lift: 0, live: true, t }; L.ready = false; L.last = t; kicked = true; out.push(e); this.kicking = { e, k, t, base: F[0].f[k], top: -9, at: t, votes: [0, 0, 0, 0], geo: 'low' };
        }
      }
      // while the foot is on its way the kick gets its name and its power
      const K = this.kicking; if (K) {
        const n = q0.f[K.k], b = K.base, e = K.e, lift = n.up - this.leg[K.k].rest, reach = Math.hypot(n.X - b.X, n.Z - b.Z), d = Math.hypot(n.X - b.X, n.Y - b.Y, n.Z - b.Z) + Math.max(0, lift);
        if (d > K.top) { K.top = d; K.at = t; const shin = n.y - n.ky; e.lift = Math.max(e.lift, lift); K.geo = e.lift < (reach > .5 ? T.lowKick + .12 : T.lowKick - .04) ? 'low' : e.lift > T.highKick ? 'high' : reach < .5 && shin > .44 && b.ky - n.ky < 1 ? 'knee' : Math.abs(n.x) > .75 && !st.side ? 'side' : 'front'; }
        const x = S[K.k]; LEG.kind(x).forEach((p, i) => K.votes[i] += p * (.02 + t - K.t)); const say = KICK[K.votes.indexOf(Math.max(...K.votes))]; e.kind = NAME(K.geo, say, e.lift);
        K.v = (K.v || 0) + LEG.speed(x); K.n = (K.n || 0) + 1; e.speed = K.v / K.n; e.power = this.force('kick', e.speed / NORMAL[e.kind], K.k);
        if (d < K.top * .93 && t - K.at > .05 || t - K.t > .32) { this.note('kick', e.speed / NORMAL[e.kind], K.k); e.live = false; this.kicking = null; }
      }
    } else { this.feet.length = 0; if (this.kicking && t - this.kicking.t > .25) { this.kicking.e.live = false; this.kicking = null; } }      // a high foot may leave the picture for a moment
    const kicking = kicked || this.leg.some(L => t - L.last < .3);

    // --- arms
    const fx = -Math.sin(st.turn), fz = -Math.cos(st.turn);
    const now = [0, 1].map(k => {
      const v = Math.min(w[k].v, e[k].v), S = world[SH[k]], E = world[EL[k]], W = world[WR[k]], ahead = A => ((A.x - S.x) * fx + (A.z - S.z) * fz) * 2;      // how far in front of the shoulder
      const d3 = (A, B) => Math.hypot(A.x - B.x, A.y - B.y, A.z - B.z);
      return { t, v, ex: (e[k].x - s[k].x) / u, ey: (e[k].y - s[k].y) / u, wx: (w[k].x - s[k].x) / u, wy: (w[k].y - s[k].y) / u, r2: Math.hypot(w[k].x - s[k].x, w[k].y - s[k].y) / u,
        fw: ahead(W), fe: ahead(E), lat: ((W.x - S.x) * Math.cos(st.turn) - (W.z - S.z) * Math.sin(st.turn)) * (k ? -2 : 2), rh: Math.hypot(W.x - S.x, W.z - S.z) * 2, eh: Math.hypot(E.x - S.x, E.z - S.z) * 2, r3: d3(S, W) / Math.max(.05, d3(S, E) + d3(E, W)), bx: (w[k].x - sm.x) / u, by: (w[k].y - sm.y) / u };
    });
    this.now = now; this.faceX = -Math.sin(st.turn); this.far = sideways > .5 ? (st.turn > 0 ? 1 : 0) : -1;      // the arm on the far side of the body
    const look = [0, 1].map(k => this.sense.window('arm', k)), sure = look.map(x => ARM.sure(x)); let best = -1; const need = T.sure - T.keen * this.keen + (this.dark ? T.dim : 0);
    for (const k of [0, 1]) { this.arm[k].z.push(now[k]); trim(this.arm[k].z, t, .25); }
    const [r0, r1] = this.arm.map((A, k) => Math.max(...A.z.map(q => q.by)) - now[k].by), twin = Math.min(r0, r1) > T.twin && (Math.abs(r0 - r1) < T.same || now.some(q => q.v < .3)) && Math.abs(now[0].by - now[1].by) < T.same && now.every(q => q.by < .1);
    for (const k of [0, 1]) {
      const A = this.arm[k], e = A.ev; A.sure = sure[k]; if (sure[k] < T.calm) A.ready = true;
      if (e?.live) { this.grow(A, look[k], t); if (t - e.t > .13) { e.live = false; if (e.kind !== 'push') { this.note('punch', e.speed, k); this.note('fist', A.fast, k); } } }
      if (!twin && A.ready && sure[k] > need && t - A.last > T.punchGap && !kicking && now[k].v > .04 && (best < 0 || sure[k] > sure[best])) best = k;
    }
    // both hands at the same moment, and it looks like a push: one push, not two punches
    const both = !kicking && [0, 1].every(k => sure[k] > .35 && (this.arm[k].ready || t - this.arm[k].last < .13)) && ARM.kind(look[0])[PUSH] + ARM.kind(look[1])[PUSH] > 1.4, old = [0, 1].map(k => this.arm[k].ev).find(e => e?.live && t - e.t < .13);
    if (both && (old ? old.kind !== 'push' : this.arm.some((A, k) => A.ready && sure[k] > need && t - A.last > T.punchGap))) {
      for (const A of this.arm) { A.ready = false; A.last = t; } const e = old || { type: 'punch', t }; Object.assign(e, { side: 'both', kind: 'push', speed: Math.max(ARM.speed(look[0]), ARM.speed(look[1])), live: false }); e.power = this.force('punch', e.speed); if (!old) out.push(e);
    } else if (best >= 0 && t - this.arm[1 - best].last > T.other) {
      const A = this.arm[best]; Object.assign(A, { ready: false, last: t, votes: [0, 0, 0, 0, 0], v: 0, n: 0, fast: 0 }); A.ev = { type: 'punch', side: best ? 'right' : 'left', kind: 'straight', power: .5, speed: 0, live: true, t, deep: Math.max(...A.z.map(q => q.wy)) }; this.grow(A, look[best], t); out.push(A.ev);
    }

    // --- block: both hands up in front of the face, or a guard under the chin. high: both hands over the head
    const dirX = -Math.sin(st.turn), near = k => { const d = (w[k].x - nose.x) / u, f = d * dirX; return Math.abs(d) < .66 || f > 0 && f < .9; };
    const rise = k => { const z = this.arm[k].z, p = z[Math.max(0, z.length - 4)], v = (now[k].by - p.by) / Math.max(.03, t - p.t); return now[k].by + clamp(v * T.soon, -.16, 0); };
    const isUp = k => { const y = rise(k); return y < (st.block ? T.stay : T.guard) && now[k].by > -1.1 && near(k) && e[k].y - w[k].y > -.02 * u && (now[k].r3 < .95 || now[k].by < -.25); }, dim = k => now[k].v < .3 || st.side && k === this.far && now[k].v < .62;      // the hidden hand only has to be near
    const over = k => (w[k].y - nose.y) / u < -.42, busy = k => { const A = this.arm[k]; return A.ev?.live && (A.sure > T.calm || t - A.ev.t < .05); };      // fists that went up so fast that it looked like a punch are a block at once
    this.highT = over(0) && over(1) || st.side && (over(0) && dim(1) || over(1) && dim(0)) ? this.highT + dt : 0; st.high = this.highT > .12;
    st.block = !busy(0) && !busy(1) && (st.high || (isUp(0) || dim(0) && now[0].by < .35) && (isUp(1) || dim(1) && now[1].by < .35) && !(dim(0) && dim(1) && !st.block));
    if (st.block && this.arm.every((A, k) => A.z[0].by - now[k].by > T.both)) for (const A of this.arm) if (A.ev && t - A.ev.t < .13) { A.ev.off = true; A.ev.live = false; }
    st.hands = [0, 1].map(k => busy(k) ? 'hit' : isUp(k) ? 'up' : null);

    // --- dodge: lean, duck or a quick step to the side
    const c = { x: (sm.x + nose.x) / 2, y: (sm.y + nose.y) / 2 }, tilt = (c.x - hm.x) / u, tall = legs ? (Math.max(a[0].y, a[1].y) - c.y) / u : 0;
    if (!this.home) this.home = { x: c.x, y: c.y, tilt };
    const H = this.home, dx = (c.x - H.x) / u, was = st.dodge, ease = q => was ? q * 0.7 : q;           // easier to stay in than to enter
    if (tall) this.stand = this.stand ? this.stand + (tall - this.stand) * Math.min(1, dt * (tall > this.stand ? 1.6 : was ? .3 : .7)) : tall;
    const drop = tall ? this.stand - tall : (c.y - H.y) / u, sway = tilt - H.tilt;
    // leaning back shows in depth, a little, and only when the body is turned
    const wm = (i, j, q) => (world[i][q] + world[j][q]) / 2, bx = wm(11, 12, 'x') - wm(23, 24, 'x'), bz = wm(11, 12, 'z') - wm(23, 24, 'z'), fwd = (-bx * Math.sin(st.turn) - bz * Math.cos(st.turn)) * 2;
    if (H.fwd === undefined) H.fwd = fwd; const back = H.fwd - fwd;
    // --- headbutt: the head and chest snap to the front together. Only seen when you are turned to him; straight at the camera a head hardly moves in the picture
    const N = this.nods, nod = { t, head: ((world[0].x - wh.x) * fx + (world[0].z - wh.z) * fz) * 2, chest: fwd, x: (nose.x - hm.x) / u }; N.push(nod); trim(N, t, .2);
    if (sideways > .55 && !out.length && !kicking && t - this.buttT > .9 && this.arm.every(A => t - A.last > .3) && fwd - H.fwd > .22) for (const b of N) {
      const f = nod.head - b.head; if (f > T.butt && f / Math.max(.05, t - b.t) > 3.2 && fwd - b.chest > .3 && Math.abs(nod.x - b.x) > .38) { this.buttT = t; out.push({ type: 'head', side: 'both', kind: 'head', power: clamp((f / Math.max(.05, t - b.t) - 3) / 4), live: false, t }); break; }
    }
    this.path.push({ t, x: c.x / u }); trim(this.path, t, .36); const dash = c.x / u - this.path[0].x; if (!st.side && dash > T.step) this.dashT = t;                  // a quick step away from him. Stepping in is not a dodge
    st.dash = t - this.dashT < .22; st.dodge = drop > ease(T.duck) ? 'duck' : Math.abs(sway) > ease(T.lean) ? (sway > 0 ? 'left' : 'right') : back > ease(T.back) && sideways > .5 ? 'back' : st.dash ? 'left' : null;
    const rate = Math.min(1, dt * (st.dodge ? 0.35 : 1.1));                   // home follows slowly, so a player who has moved for good is not dodging for ever
    H.x += (c.x - H.x) * rate; H.y += (c.y - H.y) * Math.min(1, dt * (drop < 0 ? 1.6 : st.dodge ? .35 : .9)); H.tilt += (tilt - H.tilt) * rate; H.fwd += (fwd - H.fwd) * rate;
    st.home = H; st.dx = dx; st.dy = drop; st.sway = sway;
    return out;
  }

  // The brain looks again while the arm is still on its way: later looks count more
  grow(A, x, t) { const e = A.ev, w = .02 + t - e.t; ARM.kind(x).forEach((p, i) => { if (i !== PUSH) A.votes[i] += p * w * (TUNE[KIND[i]] || 1); }); e.kind = KIND[A.votes.indexOf(Math.max(...A.votes))]; A.v += ARM.speed(x); A.n++; e.speed = A.v / A.n;
    for (const [i, n] of A.z.entries()) { const b = A.z.findLast((q, j) => j < i && n.t - q.t > .045); if (b && t - n.t < .13 && n.t - b.t < .13) A.fast = Math.max(A.fast, Math.hypot(n.bx - b.bx, n.by - b.by) / (n.t - b.t)); }
    const k = e.side === 'right' ? 1 : 0, p = this.force('punch', e.speed, k, A.fast); e.power = this.even || p > .4 ? p : p + (.4 - p) * (1 - clamp((this.now[k].v - .15) / .35)); }      // an arm behind your body hides how fast it is: it counts as a normal hit at least
  // How hard: mostly how it compares with your own usual speed, and a little the speed itself, so it works for slow and for fast people. .4 is a normal hit, 1 is as hard as you can.
  // From a camera a hard punch looks only about half as much faster than it really is. That is why own counts so much.
  // Each arm and each leg has its own usual speed: when you stand turned, the far arm always looks slower than the near one
  // fist: how fast the fist crossed the picture. When you stand turned that says more than the learned speed
  force(what, v, k = 0, fist = 0) {
    if (this.even) return this.even; const n = what === 'punch' ? NORMAL.punch : 1, U = this.usual[what], Q = this.usual.fist, own = v / (U[k][0] * .7 + U[1 - k][0] * .3) - 1.06, s = fist ? .6 * clamp((Math.abs(Math.sin(this.state.turn)) - .35) / .45) : 0;
    return clamp(.4 + own * 2.4 * (1 - s) + (s ? s * 2 * (fist / (Q[k][0] * .85 + Q[1 - k][0] * .15) - 1) : 0) + (v / n - 1) * .3);
  }
  // Your usual speed. It goes up very slowly: who hits hard all the time also does more damage all the time
  note(what, v, k) { const U = this.usual[what][k]; U[1]++; U[0] += (v - U[0]) * Math.max(v < U[0] ? 1 / 16 : 1 / 80, U[1] < 12 ? 1 / U[1] : 0); }
  lose() { const st = this.state; st.seen = st.block = st.high = st.dash = false; st.hands = [null, null]; st.dodge = null; st.air = 0; this.highT = 0; this.clear(); }
  clear() { this.sense.clear(); this.feet.length = 0; for (const A of this.arm) { A.z.length = 0; if (A.ev) A.ev.live = false; } }
}

// Setup check: what should the player change?
export function placement(lm) {
  if (!lm || lm.length < 33) return { ok: false, legs: false, say: 'Step into view' };
  const v = (i, q = .5) => (lm[i].visibility ?? 1) > q, inside = i => lm[i].x > 0.02 && lm[i].x < 0.98 && lm[i].y > 0.0 && lm[i].y < 0.995;
  if (!v(NOSE) || !(v(11) || v(12))) return { ok: false, legs: false, say: 'Step into view' };
  if (lm[NOSE].y < 0.06) return { ok: false, legs: false, say: 'Step back, your head is cut off' };
  const x = (lm[11].x + lm[12].x) / 2;
  if (x < 0.22 || x > 0.78) return { ok: false, legs: false, say: 'Move to the middle' };
  if (!HIP.every(i => v(i) && inside(i))) return { ok: false, legs: false, say: 'Step back a little' };
  const legs = ANK.every(i => v(i, .3) && inside(i));
  return { ok: true, legs, say: legs ? 'Good spot' : 'Step back until your feet show' };
}
