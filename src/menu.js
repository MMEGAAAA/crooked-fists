// The two pictures on the start screen. Small frame: you, in your room. Big picture: what the game makes of you.
import { build, Sim } from './simpose.js';
import { Moves } from './moves.js';
import { Hero, OUTFITS } from './player.js';
import { Arena } from './arena.js';
import { FOES } from './foes.js';
import { View, limb, glove, smear, shadow, dice, INK, BONE, GOLD, TAU, clamp } from './ink.js';

const SKIN = '#a06a45', HAIR = '#2b1c16', SHIRT = '#d8573f', TROUSERS = '#46506e';
// A drawn person from the body points. P: the points in pixels, u: shoulder to hip in pixels
export function person(c, P, u, seed, { rim = 0, gloves = false } = {}) {
  const m = (a, b, k = .5) => [P[a][0] + (P[b][0] - P[a][0]) * k, P[a][1] + (P[b][1] - P[a][1]) * k], S = m(11, 12), H = m(23, 24), E = m(7, 8), n = P[0], hx = E[0] + (n[0] - E[0]) * .25, hy = E[1] - u * .06, far = P[11][2] > P[12][2] ? [11, 12] : [12, 11];
  const paint = (grow, one) => {
    const rnd = dice(seed), L = (pts, w, col, o = {}) => { if (!one) limb(c, pts, w.map(q => q * u + u * .05), INK, rnd, { crook: .03, shine: 0 }); limb(c, pts, w.map(q => q * u + grow), one || col, dice(seed + pts.length), { crook: .03, shine: one ? 0 : .10, ...o }); };
    const arm = s => { const k = s - 11; L([P[s], P[13 + k], P[15 + k]], [.20, .15, .12], SKIN); L([P[s], [P[s][0] + (P[13 + k][0] - P[s][0]) * .55, P[s][1] + (P[13 + k][1] - P[s][1]) * .55]], [.25, .23], SHIRT); if (!gloves) { c.fillStyle = one || SKIN; c.beginPath(); c.arc(P[15 + k][0], P[15 + k][1], u * .085 + grow / 2, 0, TAU); c.fill(); } };
    const leg = s => { const k = s - 11; L([P[23 + k], P[25 + k], P[27 + k]], [.30, .22, .16], TROUSERS); const f = P[27 + k], t = P[31 + k], d = Math.sign(t[0] - f[0]) || 1; c.fillStyle = one || '#efe8da'; c.strokeStyle = INK; c.lineWidth = u * .03; c.beginPath(); c.ellipse(f[0] + d * u * .07, f[1] + u * .05, u * .17 + grow / 2, u * .075 + grow / 2, 0, 0, TAU); if (!one) c.stroke(); c.fill(); };
    arm(far[0]); leg(far[0]); leg(far[1]);
    const w = Math.max(.17, Math.abs(P[11][0] - P[12][0]) / u / 2 + .07); if (!one) limb(c, [S, H], [w * 2 * u + u * .05, w * 1.7 * u + u * .05], INK, rnd, { crook: 0, shine: 0 }); limb(c, [S, H], [w * 2 * u + grow, w * 1.7 * u + grow], one || SHIRT, rnd, { crook: 0, shine: one ? 0 : .08 });
    L([S, [hx, hy + u * .1]], [.15, .15], SKIN);
    c.save(); c.translate(hx, hy); c.rotate(Math.atan2(hx - S[0], S[1] - hy) * .7); const oval = (rx, ry, y = 0) => { c.beginPath(); c.ellipse(0, y, rx * u + grow / 2, ry * u + grow / 2, 0, 0, TAU); }; if (one) { c.fillStyle = one; oval(.205, .27, -u * .015); c.fill(); }
    else {
      const look = clamp((n[0] - E[0]) / u / .2, -1, 1); c.fillStyle = INK; oval(.215, .28, -u * .015); c.fill(); c.fillStyle = SKIN; oval(.185, .24, u * .01); c.fill(); c.fillStyle = HAIR; c.beginPath(); c.moveTo(-u * .2, u * .02 * (1 + look)); c.quadraticCurveTo(-u * .24, -u * .3, 0, -u * .275); c.quadraticCurveTo(u * .24, -u * .3, u * .2, u * .02 * (1 - look)); c.quadraticCurveTo(u * (.12 + look * .06), -u * .1, u * look * .08, -u * .11); c.quadraticCurveTo(-u * (.12 - look * .06), -u * .1, -u * .2, u * .02 * (1 + look)); c.fill();
      c.fillStyle = c.strokeStyle = INK; c.lineCap = 'round'; c.lineWidth = u * .022; for (const s of [-1, 1]) { const x = u * (look * .11 + s * .065 * (1 - Math.abs(look) * .3)); c.beginPath(); c.ellipse(x, u * .0, u * .016, u * .026, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(x - u * .035, -u * .055 + s * look * u * .008); c.lineTo(x + u * .035, -u * .055 - s * look * u * .008); c.stroke(); } c.beginPath(); c.moveTo(u * (look * .1 - .045), u * .115); c.quadraticCurveTo(u * look * .1, u * .135, u * (look * .1 + .045), u * .108); c.stroke();
    }
    c.restore(); arm(far[1]);
  };
  if (rim) { paint(rim * 2 + u * .05, INK); paint(rim * 2, BONE); } paint(0);
  if (gloves) for (const [w, e] of [[far[0] + 4, far[0] + 2], [far[1] + 4, far[1] + 2]]) { const a = Math.atan2(P[w][1] - P[e][1], P[w][0] - P[e][0]); glove(c, P[w][0] + Math.cos(a) * u * .1, P[w][1] + Math.sin(a) * u * .1, u * .15, a, w === far[0] + 4 ? '#d99a1c' : GOLD); }
}

const ACTS = [[.7, 'j'], [1.1, 'k'], [1.6, 'u'], [2.6, 'n'], [3.5, 'l'], [4.4, 'duck'], [4.9, 'rise'], [5.3, 'side'], [5.9, 'j'], [6.3, 'u'], [7.3, 'n'], [8.2, 'front']], LOOP = 9.0, AIM = { upper: [.44, .84], low: [.60, .08], high: [.56, .92], front: [.60, .70], side: [.60, .70], knee: [.40, .56] };
export class Menu {
  constructor(a, b) { this.cards = [{ cv: a, foe: 3, me: false }, { cv: b, foe: 1, me: true }].map(q => ({ ...q, c: q.cv.getContext('2d'), v: new View(), arena: new Arena(), w: 0 })); this.sim = new Sim(); this.moves = new Moves(); this.hero = new Hero(OUTFITS[1]); this.t = 0; this.i = 0; this.fit = 1; this.seed = 1; this.boil = 0; this.hero.at = .16; }
  step(dt) {
    if (!(dt > 0)) return; this.t += dt; this.boil += dt; if (this.boil > .115) { this.boil = 0; this.seed = (this.seed * 73 + 41) % 9973; } const S = this.sim;
    if (this.t > LOOP) { this.t = 0; this.i = 0; this.fit = (this.fit + 1) % OUTFITS.length; this.hero.wear(OUTFITS[this.fit]); }
    while (this.i < ACTS.length && ACTS[this.i][0] < this.t) { const a = ACTS[this.i++][1]; if (a === 'j') S.punch(0); if (a === 'k') S.punch(1); if (a === 'u') S.punch(this.fit % 2, 'upper'); if (a === 'n') S.kick(1, 'low'); if (a === 'l') S.kick(1, 'high'); if (a === 'side' || a === 'front') S.side = a === 'side'; if (a === 'duck' || a === 'rise') S.hold.duck = a === 'duck'; }
    this.clock = (this.clock || 0) + dt; const b = S.at(this.clock), p = build(b, { aspect: 1, size: .24, y: .52 }), st = this.moves; for (const e of st.push(this.clock, p.landmarks, p.worldLandmarks, 1)) this.hero.strike(e, () => { const a = AIM[e.kind] || [.62, .84]; return [.16 + a[0], a[1]]; }, true);
    this.hero.feed(p.landmarks, p.worldLandmarks, st.state, dt); this.hero.update(dt, .16); this.lm = p.landmarks; for (const q of this.cards) this.draw(q, dt);
  }
  // the points of the body, mirrored, in a square of side s
  points(x, y, s) { return this.lm.map(p => [x + (1 - p.x) * s, y + p.y * s, p.z]); }
  draw(q, dt) {
    const { cv, c, v, arena } = q, d = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (!W) return; if (q.w !== W || q.h !== H) { q.w = W; q.h = H; cv.width = W * d; cv.height = H * d; v.fit(W, H); v.base = H * .80; v.floor = H * .945; arena.paint(FOES[q.foe], v); arena.hype = .3; } c.setTransform(d, 0, 0, d, 0, 0);
    arena.step(dt); v.x = -.10; arena.back(c, v);
    if (q.me) { const s = v.u * .98, u = s * .24, P = this.points(v.X(.18) - s / 2, v.floor - s * .955, s); shadow(c, v, .18, 0, .26); person(c, P, u, this.seed, { rim: u * .085, gloves: true }); } else this.hero.draw(c, v);
    arena.front(c, v, false);
    // the camera picture in the corner
    const h = H * .47, w = h * .82, x = H * .05, y = H - h - H * .05; c.save(); c.translate(x, y); c.rotate(-.025); c.fillStyle = 'rgba(0,0,0,.32)'; c.fillRect(3, 5, w + 6, h + 6); c.fillStyle = BONE; c.fillRect(-4, -4, w + 8, h + 8); c.beginPath(); c.rect(0, 0, w, h); c.clip();
    if (q.me) { c.fillStyle = '#3fae5a'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,40,10,.14)'; for (let i = 0; i < 5; i++) c.fillRect(w * (.12 + i * .2), 0, w * .05, h * .86); c.fillStyle = 'rgba(0,40,10,.20)'; c.fillRect(0, h * .86, w, h); }
    else { c.fillStyle = '#dcc9a8'; c.fillRect(0, 0, w, h); c.fillStyle = '#a07a52'; c.fillRect(0, h * .84, w, h); c.fillStyle = '#bfe0e6'; c.strokeStyle = '#7a5a3c'; c.lineWidth = 3; c.fillRect(w * .08, h * .12, w * .26, h * .28); c.strokeRect(w * .08, h * .12, w * .26, h * .28); c.beginPath(); c.moveTo(w * .21, h * .12); c.lineTo(w * .21, h * .4); c.stroke(); c.fillStyle = '#5d7f4e'; c.beginPath(); c.ellipse(w * .88, h * .6, w * .1, h * .16, .2, 0, TAU); c.fill(); c.fillStyle = '#b5633f'; c.fillRect(w * .82, h * .72, w * .13, h * .13); }
    const s = h * .97; person(c, this.points(w / 2 - s / 2, h * .01, s), s * .24, this.seed); c.restore();
  }
}
