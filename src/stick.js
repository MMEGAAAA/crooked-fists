// The opponent. Springs pull his joints to a pose, his feet step by themselves, and a hard blow turns him into a loose body.
import { body, bend, smear, dice, Foot, Rag, INK, clamp, rand } from './ink.js';

// Joint places in body heights from where he stands. +x is towards the player, +y is up.
export const POSE = {
  idle:   { hip: [0, .465], chest: [.03, .725], head: [.07, .90], hF: [.215, .765], hB: [.135, .70], fF: [.13, 0], fB: [-.15, 0] },
  guard:  { hip: [-.02, .43], chest: [.02, .68], head: [.02, .84], hF: [.17, .90], hB: [.13, .80], fF: [.13, 0], fB: [-.16, 0] },
  stagger:{ hip: [-.03, .44], chest: [-.10, .68], head: [-.17, .82], hF: [.03, .45], hB: [-.24, .45], fF: [.16, 0], fB: [-.15, 0] },
  win:    { hip: [0, .485], chest: [0, .755], head: [.01, .935], hF: [.20, 1.12], hB: [-.20, 1.10], fF: [.11, 0], fB: [-.11, 0] },
  taunt:  { hip: [-.02, .47], chest: [-.03, .735], head: [.0, .91], hF: [.30, .80], hB: [-.13, .50], fF: [.12, 0], fB: [-.13, 0] },
  rise:   { hip: [-.03, .21], chest: [.09, .40], head: [.17, .53], hF: [.24, .06], hB: [.06, .07], fF: [.10, 0], fB: [-.17, 0] },
  // what a blow does to him, for a moment
  snap:   { hip: [.01, .455], chest: [-.07, .715], head: [-.20, .85], hF: [.10, .60], hB: [-.20, .60], fF: [.15, 0], fB: [-.17, 0] },
  turned: { hip: [-.01, .44], chest: [-.09, .685], head: [-.20, .80], hF: [-.12, .62], hB: [-.28, .66], fF: [.14, 0], fB: [-.18, 0] },
  up:     { hip: [-.01, .485], chest: [-.10, .75], head: [-.19, .955], hF: [.06, .52], hB: [-.24, .50], fF: [.12, 0], fB: [-.15, 0] },
  fold:   { hip: [-.13, .42], chest: [.02, .625], head: [.12, .735], hF: [.13, .46], hB: [.07, .44], fF: [.13, 0], fB: [-.20, 0] },
  launch: { hip: [-.02, .53], chest: [-.09, .795], head: [-.21, .965], hF: [.12, .56], hB: [-.24, .50], fF: [.07, .05], fB: [-.10, .035] },
  swept:  { hip: [-.07, .45], chest: [-.14, .69], head: [-.16, .86], hF: [.10, .86], hB: [-.36, .78], fF: [.30, .15], fB: [.14, .10] },
  buckle: { hip: [-.03, .345], chest: [.07, .575], head: [.15, .72], hF: [.22, .36], hB: [-.22, .66], fF: [-.03, .035], fB: [-.21, 0] },
  bent:   { hip: [-.17, .44], chest: [.01, .60], head: [.15, .655], hF: [.11, .40], hB: [.05, .38], fF: [.05, .03], fB: [-.24, 0] },
  face:   { hip: [-.05, .44], chest: [-.13, .68], head: [-.22, .815], hF: [-.12, .76], hB: [-.20, .72], fF: [.13, 0], fB: [-.20, 0] },
  kneel:  { hip: [-.04, .27], chest: [.05, .49], head: [.13, .63], hF: [.15, .30], hB: [.02, .33], fF: [.13, 0], fB: [-.23, 0] },
  // attacks: the warning, then the blow
  jabUp:  { hip: [-.06, .44], chest: [-.09, .69], head: [-.05, .86], hF: [.20, .80], hB: [-.36, .75], fF: [.14, 0], fB: [-.20, 0] },
  jab:    { hip: [.07, .445], chest: [.15, .69], head: [.17, .86], hF: [.00, .66], hB: [.46, .80], fF: [.25, 0], fB: [-.20, 0] },
  hookUp: { hip: [-.04, .40], chest: [-.05, .64], head: [.01, .81], hF: [-.16, .38], hB: [.13, .77], fF: [.15, 0], fB: [-.17, 0] },
  hook:   { hip: [.07, .465], chest: [.13, .725], head: [.13, .895], hF: [.42, .90], hB: [-.02, .64], fF: [.23, 0], fB: [-.18, 0] },
  footUp: { hip: [-.05, .465], chest: [-.15, .71], head: [-.16, .88], hF: [.10, .70], hB: [-.24, .60], fF: [.10, .32], fB: [-.08, 0] },
  foot:   { hip: [.06, .48], chest: [-.12, .70], head: [-.18, .855], hF: [.04, .60], hB: [-.32, .58], fF: [.50, .66], fB: [-.08, 0] },
  bigUp:  { hip: [-.10, .39], chest: [-.20, .64], head: [-.17, .81], hF: [.17, .74], hB: [-.36, 1.10], fF: [.16, 0], fB: [-.25, 0] },
  big:    { hip: [.12, .41], chest: [.24, .62], head: [.27, .77], hF: [-.10, .50], hB: [.50, .70], fF: [.33, 0], fB: [-.24, 0] },
  upperUp:{ hip: [-.07, .30], chest: [-.05, .525], head: [.04, .675], hF: [.17, .60], hB: [-.12, .20], fF: [.15, 0], fB: [-.21, 0] },
  upper:  { hip: [.10, .50], chest: [.15, .765], head: [.12, .945], hF: [-.05, .56], hB: [.38, 1.06], fF: [.22, 0], fB: [-.08, .03] },
  sweepUp:{ hip: [-.12, .27], chest: [-.02, .465], head: [.07, .59], hF: [.13, .38], hB: [-.27, .14], fF: [.05, 0], fB: [-.33, .015] },
  sweep:  { hip: [.02, .225], chest: [-.13, .40], head: [-.15, .555], hF: [.03, .47], hB: [-.31, .05], fF: [.56, .05], fB: [-.13, 0] },
  kneeUp: { hip: [-.08, .45], chest: [-.05, .70], head: [.0, .865], hF: [.27, .88], hB: [.24, .80], fF: [-.13, .05], fB: [.02, 0] },
  knee:   { hip: [.13, .505], chest: [.05, .765], head: [.03, .935], hF: [.33, .82], hB: [.30, .74], fF: [.11, .295], fB: [-.03, 0] },
  buttUp: { hip: [-.05, .43], chest: [-.12, .665], head: [-.20, .815], hF: [.25, .74], hB: [.20, .68], fF: [.13, 0], fB: [-.19, 0] },
  butt:   { hip: [.09, .43], chest: [.21, .645], head: [.345, .755], hF: [.20, .56], hB: [.13, .53], fF: [.22, 0], fB: [-.21, 0] },
  roundUp:{ hip: [-.06, .46], chest: [-.09, .715], head: [-.05, .885], hF: [.14, .82], hB: [-.24, .70], fF: [.08, 0], fB: [-.27, .20] },
  round:  { hip: [.05, .50], chest: [-.15, .685], head: [-.23, .81], hF: [-.02, .60], hB: [-.38, .56], fF: [-.03, 0], fB: [.50, .87] },
  elbowUp:{ hip: [-.05, .44], chest: [-.09, .685], head: [-.05, .855], hF: [.17, .84], hB: [-.13, .84], fF: [.14, 0], fB: [-.19, 0] },
  elbow:  { hip: [.10, .45], chest: [.19, .695], head: [.16, .865], hF: [-.02, .62], hB: [.20, .83], fF: [.26, 0], fB: [-.19, 0] },
  bodyUp: { hip: [-.06, .35], chest: [-.03, .575], head: [.06, .725], hF: [.19, .74], hB: [-.27, .47], fF: [.16, 0], fB: [-.22, 0] },
  body:   { hip: [.08, .35], chest: [.21, .55], head: [.27, .70], hF: [.07, .70], hB: [.49, .55], fF: [.29, 0], fB: [-.21, 0] },
  spinUp: { hip: [-.05, .44], chest: [-.04, .69], head: [-.13, .855], hF: [-.33, .70], hB: [-.20, .78], fF: [.0, 0], fB: [-.17, 0] },      // wound up, his back to you
  spin:   { hip: [.07, .46], chest: [.10, .715], head: [.0, .885], hF: [.48, .87], hB: [-.28, .66], fF: [.20, 0], fB: [-.13, 0] },
  axeUp:  { hip: [-.04, .48], chest: [-.17, .70], head: [-.23, .855], hF: [.05, .66], hB: [-.35, .62], fF: [.22, .97], fB: [-.06, 0] },
  axe:    { hip: [.05, .46], chest: [.0, .70], head: [.0, .87], hF: [.14, .54], hB: [-.24, .56], fF: [.49, .52], fB: [-.12, 0] },
  slideUp:{ hip: [-.15, .28], chest: [-.19, .50], head: [-.13, .655], hF: [.11, .54], hB: [-.40, .40], fF: [.09, 0], fB: [-.34, .015] },
  slide:  { hip: [-.03, .125], chest: [-.23, .295], head: [-.26, .455], hF: [-.05, .44], hB: [-.43, .035], fF: [.50, .05], fB: [.13, .035] },
  flyUp:  { hip: [-.10, .28], chest: [-.03, .50], head: [.05, .655], hF: [.16, .62], hB: [-.25, .40], fF: [.12, 0], fB: [-.23, 0] },
  fly:    { hip: [.11, .53], chest: [.03, .785], head: [.01, .95], hF: [.28, .92], hB: [.10, .68], fF: [.12, .33], fB: [-.21, .20] },
  hammerUp:{ hip: [-.06, .485], chest: [-.13, .75], head: [-.10, .915], hF: [-.05, 1.15], hB: [-.12, 1.13], fF: [.13, 0], fB: [-.19, 0] },
  hammer: { hip: [.07, .36], chest: [.21, .55], head: [.24, .70], hF: [.47, .58], hB: [.43, .54], fF: [.25, 0], fB: [-.23, 0] },
  shoveUp:{ hip: [-.05, .42], chest: [-.09, .665], head: [-.02, .83], hF: [.11, .74], hB: [.07, .70], fF: [.15, 0], fB: [-.19, 0] },
  shove:  { hip: [.09, .44], chest: [.17, .68], head: [.13, .85], hF: [.46, .74], hB: [.44, .70], fF: [.26, 0], fB: [-.21, 0] },
  // getting out of your way
  slip:   { hip: [-.09, .42], chest: [-.21, .635], head: [-.32, .765], hF: [.03, .72], hB: [-.13, .64], fF: [.14, 0], fB: [-.23, 0] },
  dip:    { hip: [-.05, .26], chest: [.03, .445], head: [.12, .565], hF: [.20, .60], hB: [.12, .54], fF: [.15, 0], fB: [-.19, 0] },
  tuck:   { hip: [.0, .46], chest: [.05, .69], head: [.09, .855], hF: [.20, .76], hB: [.10, .66], fF: [.10, .20], fB: [-.07, .16] },
  shoved: { hip: [-.10, .43], chest: [.0, .665], head: [.06, .81], hF: [.30, .72], hB: [.26, .64], fF: [.20, .02], fB: [-.12, 0] },
  leapUp: { hip: [-.09, .25], chest: [-.02, .47], head: [.05, .63], hF: [-.24, .40], hB: [-.30, .48], fF: [.12, 0], fB: [-.21, 0] },
  leap:   { hip: [.02, .55], chest: [-.13, .74], head: [-.16, .90], hF: [.10, .86], hB: [-.36, .72], fF: [.52, .60], fB: [.0, .34] }
};
// close: how near he comes while warning. reach: how far the blow gets, centre to centre. start: how near he must be to begin
// at: where it hits. toss: what it does to you. say: what to do about it. no: what does not help
export const ATTACKS = {
  jab: { up: 'jabUp', go: 'jab', limb: 'hB', heavy: false, start: 1.0, close: .64, reach: .80, high: true },
  hook: { up: 'hookUp', go: 'hook', limb: 'hF', heavy: false, start: .95, close: .58, reach: .74, high: true },
  foot: { up: 'footUp', go: 'foot', limb: 'fF', heavy: false, start: 1.1, close: .74, reach: .92, high: false },
  big: { up: 'bigUp', go: 'big', limb: 'hB', heavy: true, start: 1.05, close: .66, reach: .86, high: true },
  leap: { up: 'leapUp', go: 'leap', limb: 'fF', heavy: true, air: true, start: 1.4, close: .98, reach: 1.18, high: true },
  upper: { up: 'upperUp', go: 'upper', limb: 'hB', heavy: true, start: .95, close: .52, reach: .76, high: true, toss: 'up', say: 'Lean away!', no: 'duck air', dmg: 15 },
  sweep: { up: 'sweepUp', go: 'sweep', limb: 'fF', heavy: true, start: 1.15, close: .76, reach: .94, high: false, at: 'feet', toss: 'feet', say: 'Jump!', no: 'duck left right', dmg: 11 },
  round: { up: 'roundUp', go: 'round', limb: 'fB', heavy: true, start: 1.15, close: .76, reach: .95, high: true, say: 'Duck!' },
  knee: { up: 'kneeUp', go: 'knee', limb: 'kF', heavy: false, start: .86, close: .45, reach: .64, high: false, at: 'belly', dmg: 10 },
  butt: { up: 'buttUp', go: 'butt', limb: 'head', heavy: false, start: .82, close: .47, reach: .66, high: true, daze: true, dmg: 9 },
  elbow: { up: 'elbowUp', go: 'elbow', limb: 'eB', heavy: false, start: .86, close: .46, reach: .66, high: true, dmg: 11 },
  body: { up: 'bodyUp', go: 'body', limb: 'hB', heavy: false, start: 1.0, close: .62, reach: .79, high: false, at: 'belly', dmg: 9 },
  shove: { up: 'shoveUp', go: 'shove', limb: 'hF', heavy: false, start: .85, close: .50, reach: .74, high: false, at: 'belly', dmg: 4, push: .34 },
  spin: { up: 'spinUp', go: 'spin', limb: 'hF', heavy: true, start: 1.05, close: .66, reach: .86, high: true, say: 'Duck!', dmg: 15 },
  axe: { up: 'axeUp', go: 'axe', limb: 'fF', heavy: true, start: 1.1, close: .72, reach: .90, high: true, say: 'Step back!', no: 'duck', dmg: 17 },
  slide: { up: 'slideUp', go: 'slide', limb: 'fF', heavy: true, start: 1.7, close: 1.10, reach: 1.22, run: 2.9, time: .20, high: false, at: 'feet', toss: 'feet', say: 'Jump!', no: 'duck left right', dmg: 12 },
  fly: { up: 'flyUp', go: 'fly', limb: 'kF', heavy: true, air: true, start: 1.35, close: .92, reach: 1.06, run: 2.2, high: false, at: 'belly', say: 'Step aside!', dmg: 16 },
  hammer: { up: 'hammerUp', go: 'hammer', limb: 'hF', heavy: true, start: 1.0, close: .60, reach: .81, high: true, say: 'Lean away!', no: 'duck air', daze: true, dmg: 17 }
};
const SOFT = ['hip', 'chest', 'head', 'hF', 'hB'], ARM = .167, LEG = .252;

export class Stick {
  constructor(look, f = -1) { this.look = look; this.f = f; this.reset(0); }
  reset(x = this.x) {
    this.x = x; this.y = this.vy = this.vx = this.walk = this.go = 0; this.p = {}; this.v = {}; for (const j of SOFT) { this.p[j] = [...POSE.idle[j]]; this.v[j] = [0, 0]; }
    this.feet = { F: new Foot(x + this.f * .13), B: new Foot(x - this.f * .15) }; for (const k of ['F', 'B']) { this.feet[k].step = q => this.onStep?.(q, 0); this.feet[k].land = q => this.onStep?.(q, 1); }
    this.pose = 'idle'; this.stiff = 190; this.damp = 17; this.re = null; this.rag = null; this.flash = this.squash = this.dizzy = this.shiver = this.limp = 0; this.face = 'calm'; this.reach = null; this.twist = 0; this.trail = []; this.ghosts = []; this.ghost = this.ghostT = 0; this.seed = 1; this.boil = 0; this.t = rand(0, 9); this.blink = 2;
  }
  set(pose, stiff = 190, damp = 17) { this.pose = pose; this.stiff = stiff; this.damp = damp; }
  react(pose, t, stiff = 560, damp = 27) { this.re = { pose, t, stiff, damp }; }
  jump(v) { this.vy = v; this.y = Math.max(this.y, .001); }
  // a quick slide over the floor. d: 1 to the right, -1 to the left
  dash(d, v = 1.9) { this.vx += d * v; this.ghost = .26; this.onDash?.(this.x, d); if (this.y <= 0) this.jump(.34); }

  // how: the kind of strike. He goes with it: up from an uppercut, down when his leg is hit, round from a hook
  hit(how, power, high) {
    const v = this.v, f = this.f, leg = ['low', 'front', 'side', 'high', 'knee', 'flykick', 'slidekick'].includes(how), k = (leg ? 2.2 : 1.25) * (.7 + power * .7), wild = (q = 1) => { v.hF[0] += (Math.random() - .3) * 2 * k * q; v.hF[1] += Math.random() * 2 * k * q; v.hB[0] -= 2 * k * q; v.hB[1] += Math.random() * 1.6 * k * q; }; let push = leg ? 1.7 : .34;
    if (how === 'upper' || how === 'rising') { v.head[1] += 3.4 * k; v.head[0] -= 2 * k; v.chest[1] += 1.2 * k; v.hip[1] += .8 * k; this.react('launch', .46); this.jump(1.5 + power * .4); push = .5; }
    else if (how === 'elbow') { v.head[0] -= 4.2 * k; v.head[1] -= 1.2 * k; v.chest[0] -= 1.6 * k; this.react('turned', .42, 480, 25); push = .8; }
    else if (how === 'hammer') { v.head[1] -= 4.2 * k; v.head[0] += .8 * k; v.chest[1] -= 2 * k; v.hip[1] -= 1.6 * k; this.react('buckle', .55, 520, 26); push = .3; }
    else if (how === 'push') { v.head[0] += 1.4 * k; this.react('shoved', .55, 420, 24); push = 4.6; }
    else if (how === 'body') { v.hip[0] -= 2.4 * k; v.head[0] += 2 * k; v.head[1] -= 2 * k; this.react('bent', .40); push = .4; }
    else if (how === 'flypunch' || how === 'dash') { v.head[0] -= 4.4 * k; v.head[1] += .6 * k; v.chest[0] -= 2.2 * k; this.react('snap', .36); push = how === 'dash' ? 1.2 : 1.7; }
    else if (how === 'hook') { v.head[0] -= 3 * k; v.head[1] -= 1.6 * k; v.chest[0] -= 1.1 * k; this.react('turned', .25); }
    else if (how === 'low' || how === 'slidekick') { v.hip[1] -= 1.5 * k; v.head[0] += 1.1 * k; v.head[1] -= .9 * k; const F = this.feet.F; F.x -= f * .13; F.y = .07; F.k = 1; this.react('buckle', .46, 420, 24); this.limp = 2.4; push = .35; }
    else if (how === 'knee') { v.hip[0] -= 2.3 * k; v.hip[1] += .7 * k; v.head[0] += 1.6 * k; v.head[1] -= 2 * k; this.react('bent', .52); this.y = Math.max(this.y, .001); this.vy = .55; push = .8; }
    else if (how === 'head') { v.head[0] -= 3.4 * k; v.chest[0] -= 1.2 * k; this.react('face', .5, 420, 25); push = 1.5; }
    else if (high) { v.head[0] -= 3.6 * k; v.head[1] += .9 * k; v.chest[0] -= 1.5 * k; this.react('snap', leg ? .34 : .2); }
    else { v.hip[0] -= 2.6 * k; v.chest[0] -= .8 * k; v.head[0] += 1.4 * k; v.head[1] -= 1.4 * k; this.react('fold', leg ? .38 : .24); }
    wild(how === 'head' || how === 'knee' ? .2 : 1); this.vx -= f * push * (.6 + power * .7); this.flash = leg || !['straight', 'hook', 'body', 'push'].includes(how) ? .055 : 0; this.squash = high ? 1 : .4; if (this.re && !['straight', 'hook'].includes(how)) this.snapTo(this.re.pose, .5); if (how === 'push') this.ghost = .3;
  }
  // jumps most of the way into a pose at once, so the frozen moment of a big hit shows it
  snapTo(pose, k = .8) { const T = POSE[pose]; for (const j of SOFT) { this.p[j] = this.p[j].map((q, i) => q + (T[j][i] - q) * k); } for (const n of ['F', 'B']) { const F = this.feet[n], t = T['f' + n]; F.x += (this.x + this.f * t[0] - F.x) * k; F.y += (t[1] + this.y - F.y) * k; } }

  update(dt) {
    this.t += dt; this.boil += dt; if (this.boil > .115) { this.boil = 0; this.seed = (this.seed * 73 + 41) % 9973; }
    this.flash = Math.max(0, this.flash - dt); this.squash *= Math.exp(-dt * 11); this.dizzy = Math.max(0, this.dizzy - dt); this.blink -= dt; if (this.blink < -.11) this.blink = rand(1.4, 4);
    for (const q of this.trail) q[2] -= dt; while (this.trail.length && this.trail[0][2] <= 0) this.trail.shift();
    for (const g of this.ghosts) g.t += dt; this.ghosts = this.ghosts.filter(g => g.t < .22); if (this.ghost > 0 && dt > 0) { this.ghost -= dt; if ((this.ghostT -= dt) <= 0) { this.ghostT = .038; this.ghosts.push({ B: this.B, t: 0 }); } }
    if (this.rag) { const R = this.rag; R.step(dt); if (this.upAt && (R.down && R.t - R.down > this.upAt || R.t > 5)) this.rise(); return; } this.limp = Math.max(0, this.limp - dt);
    if (this.y > 0 || this.vy > 0) { this.vy -= 5.6 * dt; this.y += this.vy * dt; if (this.y <= 0) { this.y = this.vy = 0; this.onStep?.(this.x, 2); this.v.hip[1] -= 1.6; this.v.head[1] -= 1.2; } }
    this.twist += ((this.pose === 'spinUp' ? 2.5 : 0) - this.twist) * (1 - Math.exp(-dt * (this.pose === 'spinUp' ? 11 : 30))); const re = this.re; if (re && (re.t -= dt) <= 0) this.re = null; const A = this.re || this, T = POSE[A.pose], calm = !this.re && ['idle', 'guard', 'taunt'].includes(this.pose), w = this.look.wobble || 0, f = this.f;
    this.go += (this.walk - this.go) * Math.min(1, dt * 9); const pull = (this.go * .5 + this.vx * .5) * f;
    const n = Math.max(1, Math.ceil(dt / .006)), h = dt / n, sh = this.shiver;
    for (let s = 0; s < n; s++) {
      for (const j of SOFT) {
        let [tx, ty] = T[j]; const high = ty;
        if (calm) { const beat = this.look.beat || 3.3, spring = this.look.spring ?? 1; ty += (Math.abs(Math.sin(this.t * beat - (j[0] === 'h' && j.length === 2 ? .5 : 0))) - .6) * .030 * spring; if (this.pose === 'guard') { const a = Math.sin(this.t * 2.9); tx += a * .055 * (j === 'head' ? 1 : j === 'chest' ? .55 : .3); ty -= a * a * .030 * (j === 'hip' ? .4 : 1); } tx += Math.sin(this.t * 2.6 + (j === 'head' ? .5 : 0)) * (.014 + w * .04) * high; if (j === 'hF') tx += Math.sin(this.t * 3.7) * .020; if (j === 'hB') tx += Math.sin(this.t * 3.7 + 2) * .012; if (this.pose === 'taunt' && j === 'hF') ty += Math.sin(this.t * 13) * .045; }
        else if (this.pose === 'stagger' && !this.re) { tx += Math.sin(this.t * 3.4 + high) * .05 * high; ty += Math.cos(this.t * 6.8) * .012; }
        else if (this.pose === 'win') { ty += Math.abs(Math.sin(this.t * 7)) * .045; }
        if (this.limp > 0 && calm) ty -= Math.max(0, Math.sin(this.t * 9)) * .035 * Math.min(1, this.limp) * (j === 'hip' || j === 'chest' || j === 'head' ? 1 : .5);
        if (sh > 0) { tx += (Math.random() - .5) * sh * high; ty += (Math.random() - .5) * sh * .5; }
        tx -= pull * .10 * high;                                                   // the top of the body trails behind the feet
        if (this.reach?.limb === j) { tx = (this.reach.x - this.x) * f; ty = this.reach.y - this.y; }
        const p = this.p[j], v = this.v[j]; v[0] += ((tx - p[0]) * A.stiff - v[0] * A.damp) * h; v[1] += ((ty - p[1]) * A.stiff - v[1] * A.damp) * h; p[0] += v[0] * h; p[1] += v[1] * h; if (p[1] + this.y < .02) p[1] = .02 - this.y;
      }
      this.vx *= Math.exp(-h * 5.5); this.x += (this.vx + this.go) * h;
    }
    for (const k of ['F', 'B']) {
      const t = T['f' + k], R = this.reach?.limb === 'f' + k ? this.reach : null; this.feet[k].go(dt, R ? R.x : this.x + f * t[0], R ? R.y : t[1] + this.y, !!R || t[1] > 0 || this.y > .01, R ? 60 : t[1] > 0 ? 22 : 34);
    }
    if (this.reach) { const b = this.B[this.reach.limb]; this.trail.push([b[0], b[1], .13]); }
  }

  // every joint as a place in the ring
  get B() {
    if (this.rag) return this.rag.B; const P = this.p, f = this.f, W = q => [this.x + f * q[0], this.y + q[1]], sh = [P.chest[0], P.chest[1] + .045], a = this.look.arm || 1;
    const b = { head: W(P.head), neck: W([P.chest[0] * .55 + P.head[0] * .45, P.chest[1] * .55 + P.head[1] * .45]), chest: W(P.chest), sh: W(sh), hip: W(P.hip) };
    for (const k of ['F', 'B']) { const F = this.feet[k], l = [(F.x - this.x) * f, F.y - this.y], near = Math.hypot(l[0] - P.hip[0], l[1] - P.hip[1]) / 2; b['h' + k] = W(P['h' + k]); b['e' + k] = W(bend(sh, P['h' + k], ARM * a, -1)); b['f' + k] = [F.x, F.y]; b['k' + k] = W(bend(P.hip, l, Math.max(LEG, near), 1)); }
    return b;
  }

  // power: how hard. up: get up again this many seconds after he hits the floor (0: stays down). how: 'up' thrown by an uppercut, 'feet' legs taken away, 'over' turned over by a high kick
  fall(power = 1, up = 0, box = [-9, 9], how = '') {
    const f = this.f; this.rag = new Rag(this.B, how ? () => [0, 0] : (k, x, y) => [-f * (.8 + y * 1.35) * (.75 + power * .5) + this.vx * .4, (.55 + Math.random() * .3) * (.5 + y * .75) * (.8 + power * .35)], box); const R = this.rag;
    if (how === 'up') { R.go(-f * (.16 + power * .16), 1.62 + power * .38, -f * 2.4, -f); for (const k of ['hF', 'hB', 'fF', 'fB']) R.nudge(k, rand(-.3, .3), rand(-.9, -.4)); }
    else if (how === 'feet') { R.go(-f * .08, .14 + power * .14, -f * 4.8, -f); for (const k of ['fF', 'fB']) R.nudge(k, f * 1.5, 1.1); for (const k of ['hF', 'hB']) R.nudge(k, rand(-.4, .4), 1); }
    else if (how === 'over') { R.go(-f * (.75 + power * .4), .75 + power * .25, -f * 3.6, -f); R.nudge('head', -f * .9, -.4); }
    R.bump = (x, v) => this.onBump?.(x, v); R.wall = (y, v) => this.onWall?.(y, v); this.upAt = up; this.reach = null; this.re = null; this.face = 'out'; this.limp = 0;
  }
  rise() {
    const B = this.rag.B; this.rag = null; this.upAt = 0; this.x = B.hip[0]; this.y = this.vy = this.vx = this.go = this.walk = 0; for (const j of SOFT) { this.p[j] = [(B[j][0] - this.x) * this.f, B[j][1]]; this.v[j] = [0, 0]; }
    for (const k of ['F', 'B']) { this.feet[k].x = B['f' + k][0]; this.feet[k].y = B['f' + k][1]; this.feet[k].k = 1; } this.set('rise', 70, 13); this.face = 'hurt'; this.onRise?.();
  }

  draw(c, v) {
    for (const g of this.ghosts) { c.globalAlpha = .30 * (1 - g.t / .22); body(c, v, g.B, { look: { ...this.look, wear: null, gloves: null, belt: null }, seed: this.seed, d: this.f, ghost: this.cue || '#1b1716', rag: true }); } c.globalAlpha = 1;
    if (this.trail.length > 1 && this.cue) smear(c, v, this.trail, .034, this.cue, .55);
    const P = body(c, v, this.B, { look: this.look, seed: this.seed, d: this.f, face: this.face, lon: this.f * .31 + Math.sin(this.t * .9) * .06 + this.f * this.twist, squash: this.squash, white: this.flash > 0, up: this.y, rag: !!this.rag, blink: this.blink < 0 && this.face === 'calm' }); this.last = P;
    if (this.dizzy > 0) dazed(c, v, P.head, this.t, this.seed);
  }
}
// little stars around a head
export function dazed(c, v, h, t, seed) { const R = v.u * .11, rnd = dice(seed); for (let i = 0; i < 4; i++) { const a = t * 5 + i * 1.57, x = h[0] + Math.cos(a) * R, y = h[1] - v.u * .10 + Math.sin(a) * R * .28; star(c, x, y, v.u * .019 * (1 + Math.sin(a) * .25), a, '#ffd766', rnd); } }
export function star(c, x, y, r, a, col, rnd, n = 5, deep = .45, line = .26) {
  c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); for (let i = 0; i < n * 2; i++) { const q = i / n * Math.PI, l = r * (i % 2 ? deep : 1) * (1 + (rnd ? rnd() * .3 : 0)); c[i ? 'lineTo' : 'moveTo'](Math.cos(q) * l, Math.sin(q) * l); } c.closePath(); c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = r * line; c.lineJoin = 'round'; c.stroke(); c.fill(); c.restore();
}
