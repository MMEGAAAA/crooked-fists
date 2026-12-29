// The match: rounds, hits, the opponent's brain, the camera view, and everything between the menu and the last bell.
import { Moves, placement } from './moves.js';
import { Sim, build } from './simpose.js';
import { Stick, ATTACKS, dazed } from './stick.js';
import { Hero, Me, OUTFITS, lands, shield } from './player.js';
import { Arena, EDGE } from './arena.js';
import { FX, text } from './fx.js';
import { FOES, LEVELS, tuned } from './foes.js';
import { DOWN, MOVE, STYLES, LEARN, Chain, named, weigh, HARD } from './rules.js';
import { Menu } from './menu.js';
import { Duel, link, invited } from './duel.js';
import { possible } from './net.js';
import { View, INK, BONE, GOLD, BLUE, RED, TAU, clamp, lerp, rand, pick, smooth } from './ink.js';
import * as snd from './sound.js';
const { sfx } = snd, $ = id => document.getElementById(id);
if (!$('v7')) { location.replace('./?v=7&t=' + Date.now() + location.hash); await new Promise(() => 0); }      // the browser kept the page from before an update: get the new one

const ROUND = 60, STEP = { far: .22, fast: 1.5 }, METRE = .95;                 // a step of one metre moves you this far in the ring
const PUNCH = MOVE.straight.reach;
const TIPS = ['Hit hard: it hurts him twice as much', 'Both fists up in front of your face stop every attack', 'Punch, punch, uppercut: a combo', 'One quick step to him, then punch: slide punch', 'Duck, then punch up: he flies higher', 'He hides behind his hands? Kick his legs', 'Hit him while he is in the air', 'Jump and kick: flying kick', 'Mix your moves: the same one gets weaker', 'Fist over your head, then down: hammer', 'Hands up just before he hits: perfect block', 'He is on the floor? Hit him there', 'Power full? Lift both hands'];
const FULL = 7;                                // seconds of full power

const cv = $('c'), c = cv.getContext('2d', { alpha: false }), v = new View(), arena = new Arena(), fx = new FX(), calm = matchMedia('(prefers-reduced-motion:reduce)');
const moves = new Moves(), sim = new Sim(), hero = new Hero(), me = new Me(), puppet = new Stick(FOES[0].look);
let stick = puppet, duel = null;                  // duel: the fight against a friend, see duel.js. Then stick is your friend's fighter
const keep = { get(k, d) { try { return localStorage.getItem('sf-' + k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('sf-' + k, v); } catch { /* private window */ } } };
const G = window.__game = {
  state: 'menu', mode: null, look: 'hero', outfit: 0, style: 0, level: 1, slide: null, steps: [], chain: new Chain(), train: null, view: true, foe: 0, round: 1, wins: [0, 0], me: 100, him: 80, clock: ROUND, t: 0, real: 0, px: -.6, base: -.6,
  freeze: 0, slow: 0, shake: 0, red: 0, zoom: 0, combo: 0, comboT: 0, best: 0, landed: 0, thrown: 0, dodged: 0, blocked: 0, power: 0, fire: 0, miss: 0, floored: 0, dazed: 0,
  ai: null, fly: [], lastBlock: -9, did: {}, lastFar: -9, poseAt: -9, seenFor: 0, lostFor: 0, okFor: 0, noLegs: 0, wait: 0
};
let cam = null, pose = null, aspect = 16 / 9, W = 0, H = 0;
let tune = null; const foe = () => { if (duel) return duel.foe; const F = FOES[G.foe], L = LEVELS[G.level]; return tune?.theme === F && tune.level === L ? tune : tune = tuned(F, L); };
const speed = () => .94 ** (G.round - 1), gap = () => stick.x - G.px;
const real = () => !duel && G.look === 'me' && G.mode === 'cam' && !!cam?.cut, who = () => real() ? me : hero;       // until the cut-out is ready, the character stands in
me.src = () => cam?.cut; me.box = hero.box = [-EDGE - .25, 9];

// ---------- size
// ---------- a slow computer gets a slightly coarser picture instead of a stuttering one
const FINE = [1, .8, .64, .5], pace = G.pace = { step: 0, t: 0, n: 0, even: 0, skip: 1, was: 0, dull: 0, good: 0, up: false, stay: false, asked: false, off: false };
function size() { const d = Math.min(2, devicePixelRatio || 1, Math.sqrt(3.6e6 / (W * H))) * FINE[pace.step]; cv.width = Math.round(W * d); cv.height = Math.round(H * d); c.setTransform(d, 0, 0, d, 0, 0); }
function coarser(n) { pace.step = clamp(n, 0, FINE.length - 1); pace.skip = .4; size(); keep.set('fine', `${pace.step} ${Date.now()}`); }
{ const [n, t] = String(keep.get('fine', '')).split(' '); if (Date.now() - t < 1.7e8) pace.step = clamp(+n || 0, 0, FINE.length - 1); }      // what suited this computer the last time
function watchPace(ms) {
  if (pace.off || ms > 700 || document.hidden || G.state === 'menu' || G.state === 'paused') { pace.t = pace.n = pace.even = 0; pace.skip = Math.max(pace.skip, .6); return; }
  if (pace.skip > 0) { pace.skip -= ms / 1000; return; }
  pace.t += ms; pace.n++; if (Math.abs(ms - 33.3) < 3) pace.even++; if (pace.t < 900 || pace.n < 8) return;
  const mean = pace.t / pace.n, capped = pace.even > pace.n * .85; pace.t = pace.n = pace.even = 0;
  if (mean < 20.5) {                                       // smooth: after a while try a finer picture again
    pace.was = pace.dull = 0; pace.up = false; if (mean < 18 && pace.step && !pace.stay && ++pace.good > 6) { pace.good = 0; pace.up = true; coarser(pace.step - 1); } return;
  }
  pace.good = 0; if (pace.up) { pace.up = false; pace.stay = true; return coarser(pace.step + 1); }      // finer was too much
  pace.dull = pace.was && mean > pace.was * .93 ? pace.dull + 1 : 0; pace.was = mean;
  if (pace.dull > 1 && capped) { pace.off = true; return coarser(0); }                                   // a browser that saves battery draws 30 a second, whatever the size
  if ((pace.dull > 1 || pace.step === FINE.length - 1) && !pace.asked) { pace.asked = true; pace.was = pace.dull = 0; pace.skip = 2.5; return cam?.strain(); }      // not the size: the body tracker is in the way
  if (pace.step < FINE.length - 1) coarser(pace.step + 1);
}
function layout() {
  W = innerWidth; H = innerHeight; size(); v.fit(W, H); arena.paint(foe().theme, v); fx.calm = calm.matches;
}

// ---------- the camera (or the keyboard) moves you
function onPose(lm, world, asp, t) {
  moves.dark = !!cam?.dark; moves.keen = G.mode !== 'cam' || G.state !== 'fight' && G.state !== 'setup' ? 0 : (stick.rag ? Math.abs(stick.B.hip[0] - G.px) : gap()) < 1.4 ? 1 : -1;
  const dt = clamp(t - (G.poseT ?? t - .033), .004, .2); G.poseT = t; pose = lm; aspect = asp; G.poseAt = performance.now() / 1000;
  const ev = moves.push(t, lm, world, asp); hero.feed(lm, world, moves.state, dt); me.feed(lm, world, moves.state, dt, asp); quick(t); for (const e of ev) strike(e); duel?.pose(lm, world, t);
}
// One quick step is a slide: it takes you further than the step itself
function quick(t) {
  const st = moves.state, L = G.steps; if (!st.seen) { L.length = 0; return; } L.push([t, st.near]); while (t - L[0][0] > .26) L.shift(); if (t - L[0][0] < .06) return;
  const far = st.near - L[0][1], q = L.find(o => t - o[0] < .12) || L[0], v = (st.near - q[1]) / Math.max(.03, t - q[0]); if (Math.abs(far) > STEP.far && v * Math.sign(far) > STEP.fast && G.real - (G.slide?.t ?? -9) > .55) slide(Math.sign(far));
}
function slide(d) {
  const P = who(); if (P.tossed || G.state !== 'fight') return; G.slide = { d, t: G.real }; const room = d > 0 ? (stick.rag ? .3 : gap() - .46) : G.px + EDGE - .2; G.base += d * clamp(room, 0, .22); G.rush = .2; if (d < 0) { G.did.dash = G.t; if (G.ai?.s === 'wind') G.ai.left = true; }                  // you slid away from his blow: he does not come after you
  hero.slide(d, STYLES[G.style].slide); me.slide(d, STYLES[G.style].slide); sfx.slide(); fx.dust(G.px, 0, 8, 1.25, -d); fx.speed(G.px, d);
}
function walk(dt) {
  const st = moves.state, F = stick.rag ? stick.B.hip[0] : stick.x, near = .40, want = G.base + clamp(st.near * METRE, -1.2, 2.4); G.rush = Math.max(0, (G.rush || 0) - dt); let x = G.px + (want - G.px) * (1 - Math.exp(-dt * (G.rush > 0 ? 34 : 14 + 22 * clamp(Math.abs(want - G.px) * 9))));
  if (['menu', 'won', 'lost'].includes(G.state) || G.hold) x = G.px;
  if (duel) { const top = F - near; if (!stick.rag && duel.here && x > top) x = G.px <= top ? top : G.px + (top - G.px) * (1 - Math.exp(-dt * 7)); }      // your friend decides where your friend is. If you both came too close, you both give way
  else if (!stick.rag && x > F - near) { stick.x = Math.min(EDGE - .1, x + near); x = stick.x - near; }                    // walking into him pushes him back
  if (x < -EDGE + .1) { if (G.px > -EDGE + .1 && G.real - (G.ropeT || 0) > .6) { G.ropeT = G.real; arena.twang(-EDGE, .7); sfx.rope(.5); } x = -EDGE + .1; }
  G.vx = (x - G.px) / Math.max(.001, dt); G.px = x;
}

// ---------- your strikes
const extra = () => G.fire > 0 ? .14 : 0, CHASE = .62;                        // CHASE: a strike carries you this much further, so fast punches keep landing while he is pushed back
function strike(e) {
  G.lastEvent = e; G.sawT = G.real; if (['won', 'lost'].includes(G.state)) { if (G.wait <= 0) next(); return; }
  if (!['setup', 'fight', 'intro'].includes(G.state)) return; const P = who(); if (P.tossed) { P.stand(G.px); return; }                       // a punch or a kick gets you up at once
  if (duel && G.state === 'setup' && (G.okFor > .4 || G.mode === 'key')) duel.go();
  const kick = e.type === 'kick', R = stick.rag, B = stick.B, d = R ? B.hip[0] - G.px : gap(), st = moves.state, now = k => G.t - (G.did[k] ?? -9), fight = G.state === 'fight';
  // a strike is seen so early that the quick step or the jump it belongs to may only show a picture later, and a low hand may still come up. So its name can change until it lands
  const q = {}, look = () => { q.low = st.dodge === 'duck' || moves.now?.[e.side === 'left' ? 0 : 1]?.wy > .22; const slid = !!G.slide && G.real - G.slide.t < .6; q.slide ||= slid && G.slide.d > 0; q.air ||= (st.air > .2 || now('sky') < .12) && !(slid && st.air < .32); q.duck ||= st.dodge === 'duck' || now('duck') < .5; q.d = Math.min(q.d ?? d, R ? d : gap()); }; look();
  const name = () => { if (e.live) look(); return named(e, q.d, q); }, f = { e, t: 0, at: null, high: !q.low && (e.kind === 'hook' || Math.random() < .78) }, M = MOVE[name()];
  if (R) { f.on = R.air ? 'air' : 'floor'; f.part = f.on === 'air' ? 'chest' : ['hip', 'chest', 'head'].reduce((a, b) => Math.abs(B[b][0] - G.px - .2) < Math.abs(B[a][0] - G.px - .2) ? b : a); const far = B[f.part][0] - G.px - (f.on === 'air' ? .86 : .98) - Math.max(0, M.reach - .9) - extra(); f.ok = fight && far < (f.on === 'air' ? .75 : .5) && (f.on === 'air' || R.down || R.t > .5); if (f.ok) chase(far); }
  else { const far = d - M.reach - extra(); f.ok = far <= (fight ? CHASE : .25); if (f.ok && fight) { if (!evade(f, name())) chase(far); } }
  f.how = () => f.on === 'floor' ? (kick ? 'stomp' : 'down') : f.on === 'air' && kick ? (q.air ? 'flykick' : 'high') : name(); if (fight) G.thrown++; sfx.whoosh(); for (const side of e.side === 'both' && e.type === 'punch' ? ['left', 'right'] : [e.side]) P.strike({ ...e, side }, () => f.at || target(f), f.ok, f.how, () => e.off); duel?.struck(f, e); if (f.ok) G.fly.push(f); else if (!R && (!duel || fight)) far();
}
// On the harder levels he gets out of the way of a single hit. Never in the middle of your combo, so many quick hits always pay
function evade(f, how) {
  const A = G.ai, L = foe().level; if (!L.dodge || G.train || A.s !== 'idle' || stick.re || G.combo && G.comboT > .7 || G.t - (A.evadeT ?? -9) < 2.2 || Math.random() > L.dodge * (G.prev === how && G.same > 1 ? 1.7 : 1)) return false;
  A.evadeT = G.t; A.s = 'evade'; A.t = .40; f.dodged = true; const jump = how === 'low' || how === 'slidekick', dip = !jump && ['straight', 'hook', 'high', 'head', 'elbow', 'flypunch', 'dash'].includes(how) && Math.random() < .6; stick.walk = 0;
  if (jump) { stick.set('tuck', 420, 26); stick.jump(1.3); } else if (dip) stick.set('dip', 460, 27); else { stick.set('slip', 460, 27); stick.dash(1, 1.5); } sfx.dodge(); fx.word(jump ? 'He jumped!' : dip ? 'He ducked!' : 'He leaned back!', stick.x, 1.16, BONE, .8); return true;
}
// He is a little too far away: you go after him with the strike
function chase(d) { if (d <= -.03) return; const go = Math.min(d + .05, EDGE - .5 - G.px); if (go <= 0) return; G.base += go; G.rush = .16; if (go > .12) fx.dust(G.px, 0, 4, .9, -1); }
// the place on his body
function target(f) {
  const B = stick.B, how = f.how(), at = (q, x, y) => [q[0] + x, q[1] + y]; if (f.on === 'floor') return at(B[f.part], -.01, .035); if (f.on === 'air' || stick.rag) return at(B.chest, -.05, -.02);
  switch (how) {
    case 'low': case 'slidekick': return [Math.min(stick.feet.F.x, stick.feet.B.x + .2) - .035, .075]; case 'knee': return at(B.hip, -.05, .10); case 'body': return at(B.chest, -.03, -.13); case 'push': case 'throw': return at(B.chest, -.05, -.01); case 'flykick': return at(B.chest, -.05, .02);
    case 'upper': case 'rising': return at(B.head, -.03, -.085); case 'head': case 'dash': case 'flypunch': return at(B.head, -.085, -.01); case 'high': return at(B.head, -.08, -.02); case 'elbow': return at(B.head, -.06, -.015); case 'hammer': return at(B.head, -.02, .08);
  }
  return f.e.type === 'kick' ? at(B.chest, -.03, -.08) : f.high ? at(B.head, -.082, -.01) : at(B.chest, -.03, 0);
}
function far() {
  G.miss++; if (G.real - G.lastFar < 1.1) return; G.lastFar = G.real; fx.word('Step closer', G.px + .42, 1.12, BONE, .72);
}

const TOP = ['upper', 'rising', 'elbow', 'hammer', 'flypunch'];
function land(f) {
  if (f.dodged || f.e.off && !duel) return; if (f.e.off) return duel.off(f);
  if (G.state === 'fight') { if (stick.rag && !f.on) { f.on = stick.rag.air ? 'air' : 'floor'; f.part = 'chest'; } else if (!stick.rag) f.on = ''; }                          // he fell, or got up, while it was on its way: it still hits him
  const e = f.e, p = e.power, how = f.how(), kick = e.type === 'kick', M = MOVE[how] || MOVE.straight, A = G.ai, hot = G.fire > 0, S = STYLES[G.style], at = target(f), punch = !kick && e.type !== 'head', high = punch ? f.high && how !== 'body' || TOP.includes(how) : how === 'high' || how === 'head'; f.at = at;
  if (duel) return G.state === 'fight' && duel.land(f, { how, p, M, hot, at, high, kick });
  if (G.state === 'setup') { stick.hit(how, p, high); stick.face = 'hurt'; hitSound(M, p); fx.hit(at[0] + .035, at[1], (M.big || .95) + p * .3); arena.cheer(.3); if (G.okFor > .4 || G.mode === 'key') begin(); return; }
  if (G.state !== 'fight') return; if (stick.rag) return loose(f, how, p, at);
  G.landed++; G.lastHit = how; G.miss = 0; const d = gap(), up = A.s === 'guard', shove = how === 'push' || how === 'throw', wall = up && !M.under && !shove, force = weigh(p, kick), hard = p > HARD;                 // hands up do not help against a kick to the legs, a hit in the belly or a push
  if (punch && G.mode === 'cam' && e.speed > (G.hardest || 0)) G.hardest = e.speed;
  if (wall) {
    A.wall -= (hot ? 3 : M.wall) * (hard ? 2 : 1); stick.vx += kick ? .9 : hard ? .7 : .3; G.freeze = hard ? .06 : .03; const D = M.dmg * force * .2; G.him -= D; sfx.thud(); fx.block(...at, BONE); fx.num(D, at[0], at[1], 0, '#b9c4d6'); stick.shiver = .05; charge(2); if (!A.told) { A.told = true; fx.word('He blocks!', stick.x - .1, 1.16, '#b9c4d6', .8); }
    if (A.wall <= 0) { sfx.guardBreak(); fx.word('Guard broken', at[0], at[1] + .22, BONE); stagger(foe().level.broken); G.shake = 10; arena.cheer(.35); snd.cheer(.35); }
    bars(); if (G.him <= 0) endRound(true, how, p); return;
  }
  const safe = G.t < (A.safe || 0), open = !safe && (A.s === 'stagger' || A.s === 'taunt'), busy = A.s === 'strike' || A.s === 'late'; let D = M.dmg * force * (S.mul[how] || 1); if (open) D *= 1.5; else if (A.s === 'rise') D *= .6; else if (A.s === 'wind' && A.atk.heavy) D *= .7; if (punch && d < .60 && !shove) D *= 1.2; if (hot) D *= 1.5; D *= lerp(Math.max(.5, 1 - Math.max(0, G.combo - 4) * .05), 1, clamp((p - .4) * 2));        // a long flurry gets weaker, but not its hard hits
  G.same = G.prev === how ? (G.same || 1) + 1 : 1; G.prev = how; if (M.big) D *= Math.max(.5, 1 - Math.max(0, G.same - 2) * .17);                                       // so does the same big move again and again. Another move brings it back
  const C = G.chain.add(how, G.real); if (C) D += C.dmg * (S.combo || 1);
  const was = G.him, limp = stick.limp > 0; G.him -= D; learn(how); score(M.big ? 5 : 3.2); if (C) combo(C); A.press += M.big ? 2 : 1;
  stick.hit(how, p + (hot ? .4 : 0), high); stick.face = 'hurt'; A.ouch = .3; feel(M, p, hot); hitSound(M, p); fx.hit(at[0] + .035, at[1], (M.big || .7 + p * .75) + (hot ? .4 : 0) + (open ? .15 : 0), 1, hard ? '#ff8a2a' : GOLD); fx.num(D, at[0], at[1] + .05, p); if (hard) { G.hards = (G.hards || 0) + 1; sfx.heavyHit(); stick.vx += .5; if (!M.big) { G.freeze += .05; G.shake = Math.max(G.shake, 15); fx.streaks(at[0], at[1], 1, false); if (!M.say) fx.word('Hard hit!', at[0] + .06, Math.max(.34, at[1] + .24), '#ff8a2a', .9); } } if (high && (M.big || p > .5)) fx.sweat(at[0] + .12, at[1] + .04, 1); if (kick) fx.dust(stick.x + .1, 0, how === 'low' ? 8 : 5, 1, 1); if (M.sound === 'sweep') fx.streaks(at[0], 0, 1, false); if (['dash', 'flypunch', 'flykick', 'push'].includes(how)) fx.speed(at[0] - .1, 1, at[1]);
  if (M.big || G.combo % 5 === 0) { arena.cheer(.25 + (M.big ? .2 : 0)); snd.cheer(M.big ? .3 : .2); }
  if (G.him <= 0) { bars(); return endRound(true, how, p); }
  // Off his feet. An uppercut throws him, a second kick at the legs takes them away, a strong high kick turns him over. For a while after he gets up he only stumbles
  const half = was > foe().hp / 2 && G.him <= foe().hp / 2, easy = open || hot, flat = ['upper', 'rising', 'throw', 'slidekick', 'flykick'].includes(how) || how === 'low' && (limp || easy || p > .85 || S.sweep) || how === 'high' && (easy || p > .55) || how === 'flypunch' && (easy || p > .5) || how === 'hook' && p > .9 || (how === 'front' || how === 'side') && (hot || open && p > .55) || half && !shove && (M.big || open || p > .55);
  if (flat && !busy && !(safe && !half) && A.s !== 'rise') { bars(); return floor_(DOWN[how] || 'back', p + (hot ? .5 : 0), M.say); }
  if (M.say) fx.word(M.say, at[0] + .06, Math.max(.34, at[1] + .2), GOLD, .85);
  if (shove) { G.pushT = G.t; if (up) { sfx.guardBreak(); return stagger(1.2), bars(); } }
  if (M.daze && !busy && !safe) return stagger(1.0), bars();                                                                              // he sees stars
  if (M.stop && A.s === 'wind' && (!A.atk.heavy || shove)) { fx.word('Stopped', at[0], at[1] + .2, GOLD); idle(.75); }
  else if (A.s === 'idle' || A.s === 'taunt' || A.s === 'guard' || A.s === 'evade') { if (A.s !== 'idle') idle(.5); A.t = Math.max(A.t, M.big ? .34 : .18); if (A.press > foe().patience) pressed(); }
  bars();
}
// You keep hitting him: he hides, hits back at once, or slides out of it
function pressed() {
  const F = foe(); G.ai.press = 0; if (Math.random() < F.level.slip && stick.x < EDGE - .35) { Object.assign(G.ai, { s: 'evade', t: .34 }); stick.walk = 0; stick.re = null; stick.set('slip', 460, 27); return stick.dash(1, 1.9); } Math.random() < .35 + F.guard ? guard() : wind(1, true);
}
const feel = (M, p, hot) => { G.freeze = M.freeze + p * .035 + (hot ? .03 : 0); G.shake = Math.max(G.shake, M.shake + p * 6); G.zoom = Math.max(G.zoom, M.zoom + p * .02); }, hitSound = (M, p) => { M.sound ? sfx[M.sound](p) : sfx.punch(p); if (G.fire > 0) sfx.heavyHit(); };
function combo(C) { sfx.combo(); G.slow = Math.max(G.slow, .10); G.landedCombos = (G.landedCombos || 0) + 1; fx.word(C.name, G.px - .16, 1.26, '#fff', 1.05); charge(6); arena.cheer(.45); snd.cheer(.4); }
const score = n => { G.combo++; G.comboT = 1.6; G.best = Math.max(G.best, G.combo); charge(n); };
// He is in the air or on the floor: a few more hits, each a little weaker
function loose(f, how, p, at) {
  const A = G.ai, R = stick.rag, S = STYLES[G.style], hot = G.fire > 0, air = f.on === 'air' && R.air; if (f.on === 'air' && !air) f.on = 'floor'; G.landed++; G.lastHit = air ? 'air' : 'floor'; const n = air ? A.air = (A.air || 0) + 1 : A.floor = (A.floor || 0) + 1, kick = f.e.type === 'kick'; const weak = Math.max(.12, 1 - (n - 1) * .22), slam = air && how === 'hammer', C = G.chain.add(air ? how : '-', G.real); if (C) combo(C); learn(how); const D = (slam ? 9 : 0) + (C ? C.dmg * (S.combo || 1) : 0) + (air ? (kick ? 8.2 : 6.2) : (kick ? 4.8 : 3.8)) * weigh(p, kick) * weak * (S.mul[air ? how : f.how()] || 1) * (hot ? 1.4 : 1); G.him -= D; fx.num(D, at[0], at[1] + .05, p); score(3 * weak);
  if (slam) { R.go(.12, -2.8, 0, 1, 0); A.air = 9; fx.word('Slammed!', at[0] + .1, at[1] + .24, GOLD, 1); fx.dust(at[0], 0, 8, 1.4); }
  else if (air && n >= foe().level.air) { if (n === foe().level.air) { R.go(1.15 + p * .4, .62, 1.6, 1, 0); G.slow = Math.max(G.slow, .22); fx.word('And away!', at[0] + .1, at[1] + .24, GOLD, 1); fx.speed(at[0], 1, at[1]); } }
  else if (air) { const up = f.e.kind === 'upper'; R.go(.26 + p * .12, Math.max(.2, (up ? 1.5 : 1.2) - n * .20), .6, 1, .1); for (const k of ['hF', 'hB', 'fF', 'fB']) R.nudge(k, rand(-.4, .4), rand(-.5, .5)); G.slow = Math.max(G.slow, .16); if (n < 6) fx.word(n === 1 ? 'In the air!' : n === 2 ? 'Again!' : `${n} in the air!`, at[0] + .1, at[1] + .24, GOLD, .9); fx.streaks(at[0], at[1], 1); } else { R.nudge(f.part, .3, .95); R.nudge('head', 0, .5); fx.dust(at[0], 0, 6, 1.1); }
  G.freeze = slam ? .12 : air ? .08 : .06; G.shake = Math.max(G.shake, slam ? 24 : air ? 14 : 11); G.zoom = Math.max(G.zoom, .04); kick ? sfx.kick(p) : sfx.punch(p + .3); fx.hit(at[0], at[1], air ? 1.3 : 1.0, 1, GOLD); arena.cheer(.3); snd.cheer(.25); bars(); if (G.him <= 0) endRound(true, how, p);
}
// The power meter fills as you hit, block and dodge.
function charge(n) { if (G.fire > 0) return; const was = G.power; G.power = clamp(G.power + n, 0, 100); if (was < 100 && G.power >= 100) { sfx.full(); fx.word('Both hands up!', G.px + .1, 1.24, GOLD, .9); } }
function ignite() {
  G.fire = FULL; G.power = 100; G.slow = .4; G.shake = 14; G.zoom = .05; sfx.power(); arena.cheer(.8); snd.cheer(.8); const h = who().head; fx.block(h[0], h[1] - .12, '#fff'); fx.focus(h[0], h[1] - .15, 1.6); fx.dust(G.px, 0, 10, 1.5); fx.word('Full power', G.px + .15, 1.2, GOLD); stick.vx += .9;
}

// ---------- the opponent's brain
function idle(t = rand(...foe().gap) * speed()) { Object.assign(G.ai, { s: 'idle', t, foot: 0 }); stick.set('idle'); stick.reach = null; stick.cue = null; stick.shiver = 0; }
function guard() { Object.assign(G.ai, { s: 'guard', t: rand(.9, 1.5), wall: foe().level.wall, told: false }); stick.set('guard', 320, 24); stick.cue = null; }
function stagger(t) { Object.assign(G.ai, { s: 'stagger', t, press: 0 }); stick.set('stagger', 90, 9); stick.reach = null; stick.cue = null; stick.walk = 0; stick.shiver = 0; stick.dizzy = t; }
function taunt() { Object.assign(G.ai, { s: 'taunt', t: 1.1 }); stick.set('taunt', 160, 15); stick.face = 'glad'; }
// how: 'up' thrown by an uppercut, 'feet' legs taken away, 'over' turned over by a high kick, 'back' pushed over
function floor_(how, p, say) {
  const A = G.ai, c0 = stick.B.chest; Object.assign(A, { s: 'floor', t: 99, press: 0, air: 0, floor: 0, ouch: 0 }); stick.walk = 0; stick.cue = null; if (how === 'up') stick.snapTo('launch', .85); if (how === 'feet') stick.snapTo('swept', .8);
  stick.fall(p, rand(.85, 1.15) * foe().level.up, [-9, EDGE + .06], how === 'back' ? '' : how); G.floored++; G.slow = how === 'up' ? .34 : how === 'feet' ? .16 : .26; G.freeze = how === 'up' ? .15 : .12; G.shake = 22; G.zoom = .08; fx.word(say || 'Knocked down!', stick.x - .05, how === 'feet' ? .72 : 1.02, GOLD, 1.1); fx.focus(c0[0], c0[1], 2); if (how === 'up') { fx.streaks(c0[0], c0[1], 1); fx.dust(stick.x, 0, 9, 1.4); } if (how === 'feet') { fx.streaks(stick.x, 0, 1, false); fx.dust(stick.x, 0, 9, 1.5); } arena.cheer(.8); snd.cheer(.9); charge(8);
}
stick.onRise = () => { const A = G.ai; if (!A || G.state !== 'fight') return; A.s = 'rise'; A.t = .7; A.safe = G.t + (G.train ? .8 : .7 + foe().level.safe); stick.dizzy = .8; };
// chain: how many blows came before this one. light: only a quick one
function wind(chain = 0, light = false) {
  const F = foe(), g = gap(); let heavy = !light && Math.random() < F.heavy, names = F.moves.filter(m => ATTACKS[m].heavy === heavy); if (!names.length) { names = [...F.moves]; heavy = ATTACKS[names[0]].heavy; } const near = names.filter(m => ATTACKS[m].start > g - .3), other = names.length > 1 ? names.filter(m => m !== G.ai.name) : names; if (near.length) names = near; if (heavy && other.length && names.includes(G.ai.name) && names.length > 1) names = names.filter(m => m !== G.ai.name); const name = pick(names), atk = ATTACKS[name];
  const len = Math.max(F.min, F.wind * speed() * (heavy ? 1.12 : 1) * (chain ? .74 : 1));
  Object.assign(G.ai, { s: 'wind', left: false, id: (G.ai.id || 0) + 1, t: len, len, atk, name, chain, gap0: g, feint: !chain && Math.random() < F.feint }); stick.set(atk.up, 130, 15); stick.face = 'mad'; stick.cue = heavy ? RED : BLUE; heavy ? sfx.heavy(len) : sfx.light();
}
// A quick slide in or out, instead of walking
function hop(g, want) { const d = g > want + .16 ? -1 : g < want - .04 || Math.random() < .35 ? 1 : 0; if (!d || stick.y > 0) return; stick.dash(d, clamp(Math.abs(g - want) * 6 + .5, 1.1, 2.3)); if (d < 0 && foe().level.wind < 1) G.ai.t = Math.min(G.ai.t, .25); }
const go = (want, fast) => { const d = G.px + want - stick.x; stick.walk = clamp(d * 5, -fast, fast * (d > 0 ? .8 : 1)); };
// what you did last, and when
function notes() {
  const st = moves.state; if (st.block) { if (G.t - G.lastBlock > .12) G.blockAt = G.t; G.lastBlock = G.t; } if (st.dodge) G.did[st.dash && !st.side ? 'dash' : st.dodge] = G.t; if (st.air > .12) G.did.air = G.t; if (st.air > .2) G.did.sky = G.t;
}
function think(dt) {
  const A = G.ai, F = foe(), g = gap(); A.t -= dt; A.press = Math.max(0, A.press - dt * .9); if (A.ouch > 0 && (A.ouch -= dt) <= 0) stick.face = A.s === 'wind' ? 'mad' : 'calm';
  const P = who(), slowed = stick.limp > 0 ? .55 : 1;
  if (A.s === 'idle' || A.s === 'guard') {                                                            // footwork: in and out, and nearer if you cannot reach him
    A.foot = (A.foot || 0) - dt; if (A.foot <= 0) { A.foot = rand(.45, 1.2); A.want = G.train ? (['elbow', 'knee', 'throw', 'head'].includes(G.train.list[G.train.i].id) ? .50 : .90) : F.pushy + rand(-.20, .15) - Math.min(.22, G.miss * .055); if (A.s === 'idle' && !G.train && A.t > .25 && slowed === 1 && Math.random() < F.level.hop) hop(g, A.want); } go(A.want, F.walk * slowed);
  }
  if (G.train) { train(dt); if (A.s === 'idle') { A.t = 1; return; } }
  if (A.s === 'idle' && A.t <= 0) { if (g > (F.moves.includes('slide') || F.moves.includes('leap') || F.moves.includes('fly') ? 1.75 : 1.45)) A.t = .1; else if (G.t - (A.tauntT ?? 0) > 11 && G.combo === 0 && Math.random() < .3) { A.tauntT = G.t; taunt(); } else Math.random() < F.guard * .5 ? guard() : wind(); }
  else if (A.s === 'taunt') { go(.95, .3); if (A.t <= 0) { stick.face = 'calm'; wind(); } }
  else if (A.s === 'evade') { stick.walk = 0; if (A.t <= 0) Math.random() < F.level.counter ? wind(1, true) : idle(rand(.25, .6)); }       // he got away, and hits back
  else if (A.s === 'guard' && A.t <= 0) wind();
  else if (A.s === 'stagger' && A.t <= 0) { stick.face = 'calm'; idle(rand(.4, .9)); }
  else if (A.s === 'rise') { stick.walk = 0; if (A.t < .35 && stick.pose === 'rise') stick.set('stagger', 110, 12); if (A.t <= 0) { stick.face = 'mad'; idle(rand(.5, .9)); } }
  else if (A.s === 'wind') {
    if (A.feint && A.t < A.len * .4) { A.feint = false; wind(1); return; }
    const k = 1 - A.t / A.len; stick.shiver = k > .55 ? (k - .55) * (A.atk.heavy ? .05 : .03) : 0;
    if (A.t > .18) go(A.atk.close, (F.walk * 1.35 + (A.atk.air ? .5 : 0) + (A.atk.close < .5 ? .25 : 0)) * slowed * (A.left ? .12 : 1)); else stick.walk = A.atk.heavy ? .25 : .1;               // the last moment is yours to step back
    if (A.t <= 0) { A.s = 'strike'; A.t = A.atk.time || .12; A.gap1 = g; A.px1 = G.px; const h = P.head, b = P.chest, at = A.atk.at; A.aim = at === 'feet' ? P.low : at === 'belly' ? [b[0] + .05, b[1] - .14] : A.name === 'foot' ? [b[0] + .03, b[1] + .02] : A.name === 'butt' ? [h[0] + .15, h[1] + .01] : A.name === 'hammer' || A.name === 'axe' ? [h[0] + .03, h[1] + .06] : A.name === 'upper' ? [h[0] + .05, h[1] - .06] : [h[0] + .06, h[1]]; stick.shiver = 0; stick.set(A.atk.go, 1500, 62); sfx.whoosh(); if (A.atk.air) stick.jump(1.15); if (A.atk.run) { stick.ghost = .3; sfx.slide(); fx.speed(stick.x, -1, .2); } fx.dust(stick.x + .12, 0, 3, .8, 1); }
  } else if (A.s === 'strike') {
    const up = A.name === 'upper', miss = g > A.atk.reach + .03, l = A.atk.reach - (up ? .25 : .12); stick.walk = A.atk.run && g > .5 ? -A.atk.run : g > l ? -1.5 : 0;                                         // a short lunge
    const x = miss ? stick.x - A.atk.reach + .1 : A.aim[0]; const k = up ? clamp(A.t / .10) : 0; stick.reach = { limb: A.atk.limb, x: lerp(x, stick.x - .20, k), y: A.aim[1] - .50 * k };      // an uppercut comes from below
    if (A.t <= 0) { A.s = 'late'; A.t = F.level.late; }                                                       // a little extra time, because the camera is always slightly behind
  } else if (A.s === 'late') { stick.walk = 0; if (A.t <= 0) resolve(); }
  else if (A.s === 'recover') { go(.92, .5); if (A.t <= 0) { if (Math.random() < F.chain && A.chain < 2) wind(A.chain + 1); else idle(); } }
}
function resolve() {
  const A = G.ai, K = A.atk, hv = K.heavy, at = A.aim, g = gap(), away = g > K.reach + .03, no = K.no || '', did = (k, w = .2) => !no.includes(k) && G.t - (G.did[k] ?? -9) < w, dodged = did('duck') || did('left') || did('right') || did('back') || did('dash') || did('air', K.say === 'Jump!' ? .6 : .2), blocked = G.t - G.lastBlock < .2, perfect = blocked && G.t - G.blockAt < (hv ? .3 : .36), D = (K.dmg ?? (hv ? 18 : 9)) * foe().dmg, P = who(); stick.reach = null; stick.cue = null;
  if (P.tossed) { A.s = 'recover'; A.t = .8; stick.set('idle', 120, 14); return; }                  // never while you are down
  if (dodged || away) {
    if (dodged || (A.left || g - A.gap1 > -.05 || G.px < A.px1 - .06) && G.px < stick.x - A.atk.reach) { const good = dodged || A.near0 !== false; if (good) { G.dodged++; sfx.dodge(); fx.word(K.say === 'Jump!' && dodged ? 'Over it, hit him!' : dodged ? 'Dodged, hit him!' : 'He missed, get him!', G.px + .3, 1.14, GOLD, .9); G.slow = .28; stick.face = 'hurt'; charge(9); arena.cheer(.25); return stagger((hv ? 1.7 : 1.15) * foe().level.open); } }
    A.s = 'recover'; A.t = .5; stick.set('idle', 120, 14); return;
  }
  if (perfect) { G.blocked++; G.perfects = (G.perfects || 0) + 1; sfx.perfect(); fx.block(at[0] + .05, at[1], '#fff'); fx.word('Perfect block!', G.px + .3, 1.16, '#9cc0ff', .95); P.knock(.3); G.freeze = .09; G.shake = 9; G.slow = .25; stick.face = 'hurt'; stick.vx += .9; charge(12); return stagger(1.1 * Math.max(.7, foe().level.open)); }      // hands up at the last moment
  // hands up helps against everything. A heavy blow still pushes you back and hurts a little, so getting out of its way is better
  if (blocked) {
    const feet = K.at === 'feet'; G.blocked++; sfx.block(); if (hv) sfx.thud(); fx.block(at[0] + .05, at[1], '#5b93ff'); fx.word('Blocked!', G.px + .3, 1.14, '#9cc0ff', hv ? .95 : .8); P.knock(hv ? 1.5 : .7); G.freeze = hv ? .09 : .06; G.shake = hv ? 14 : 7; charge(hv ? 8 : 6); if (hv || K.push) { G.base -= hv ? .16 : .12; G.rush = .2; fx.dust(G.px, 0, 4, .9, -1); } hurt(D * (feet ? .3 : hv ? .2 : .1));
    if (G.state === 'fight') { A.s = 'recover'; A.t = hv ? .75 : .6; A.chain = Math.max(A.chain, 1); stick.set('stagger', 120, 12); stick.vx += .75; } return;
  }
  const toss = K.toss || '', far1 = at[0] > G.px + .5 ? [G.px + .12, at[1]] : at; toss === 'up' ? sfx.upper(1) : toss === 'feet' ? sfx.sweep() : A.name === 'knee' || A.name === 'butt' ? sfx.crack() : 0; sfx.hurt(hv); fx.hit(...far1, hv ? 1.7 : 1.1, -1, '#ff5a42'); if (K.high) fx.sweat(at[0] - .1, at[1] + .04, -1); arena.cheer(hv ? .3 : .15); snd.cheer(hv ? .35 : .18);
  G.freeze = hv ? .12 : .07; G.shake = hv ? 24 : 13; G.red = hv ? .6 : .42; if (!toss) P.knock(hv ? 2.6 : 1.5, hv ? 2.4 : 1.2); P.hurt(hv ? 1.5 : .9, A.name === 'hammer' || A.name === 'axe' ? 'top' : K.at === 'feet' ? 'feet' : K.high ? 'head' : 'belly'); G.combo = 0; charge(4); hurt(D);
  if (G.state === 'fight') { A.s = 'recover'; A.t = hv ? .8 : .45; stick.set('idle', 120, 14); if (toss) { P.toss(toss); A.t = 1.7; G.slow = Math.max(G.slow, .2); fx.word(toss === 'up' ? 'Uppercut!' : 'Swept!', at[0] + .1, toss === 'up' ? 1.05 : .6, '#ff6b55', .95); fx.dust(G.px, 0, 8, 1.3); if (toss === 'up') fx.streaks(at[0], at[1], -1); else fx.streaks(at[0], 0, -1, false); } if (K.daze) G.dazed = G.t + 1.1; if (K.push) { G.base -= K.push; G.rush = .25; A.t = .3; A.chain = 1; fx.word('Pushed!', G.px + .1, 1.1, '#ff6b55', .85); fx.dust(G.px, 0, 6, 1, -1); } }
}
function hurt(d) { G.me -= d; bars(); if (G.me <= 0) endRound(false); }
stick.onBump = (x, s) => { sfx.fall(clamp(s * .5, .35, 1)); G.shake = Math.max(G.shake, 5 + s * 5); fx.dust(x, 0, 7, 1.3); };
stick.onDash = (x, d) => { sfx.slide(.55); fx.dust(x, 0, 5, 1, -d); };
stick.onWall = (y, s) => { arena.twang(EDGE, 1.2); sfx.rope(1); };
stick.onStep = (x, k) => { if (k === 2) { sfx.fall(.5); fx.dust(x, 0, 6, 1.1); G.shake = Math.max(G.shake, 7); } else { sfx.step(foe().look.thick > 1.2 ? 1.1 : .55); fx.dust(x, 0, 1, .55); } };
hero.onStep = (x, k) => { if (['fight', 'setup', 'intro'].includes(G.state) && !real()) { sfx.step(k ? 1 : .6); fx.dust(x, 0, k ? 3 : 1, k ? .9 : .5); } };
hero.onBump = me.onBump = (x, s) => { sfx.fall(clamp(s * .5, .4, 1)); G.shake = Math.max(G.shake, 6 + s * 5); fx.dust(x, 0, 7, 1.3); };

// ---------- flow
const ALL = ['menu', 'invite', 'setup', 'hud', 'shout', 'over', 'pause', 'keys', 'teach'];
function show(...ids) { for (const i of ALL) $(i).hidden = !ids.includes(i); document.activeElement?.blur?.(); }
const hudIds = () => ['hud', ...(G.train ? ['teach'] : G.mode === 'key' ? ['keys'] : [])];
function shout(a, b) { const s = $('shout'); s.hidden = true; s.children[0].textContent = a; s.children[1].textContent = b || ''; s.children[1].hidden = !b; void s.offsetWidth; s.hidden = false; }
function bars() {
  const f = foe(); [['.me', G.me / 100], ['.him', G.him / f.hp]].forEach(([q, k], i) => { document.querySelectorAll(`${q} .bar i`).forEach(e => e.style.transform = `scaleX(${clamp(k)})`); document.querySelectorAll(`${q} .pips i`).forEach((e, n) => e.classList.toggle('on', G.wins[i] > n)); }); $('name').textContent = f.name; $('lv').textContent = f.level.name; $('lv').hidden = !f.level.name;
}
function begin() { if (duel) return duel.go(); G.train = null; clean(); fight(); }
function clean() { Object.assign(G, { hards: 0, hardest: 0, best: 0, landed: 0, landedCombos: 0, thrown: 0, dodged: 0, blocked: 0, floored: 0, power: 0 }); }
function fight() { if (duel) return; G.wins = [0, 0]; G.round = 1; G.power = Math.min(G.power, 100); stick.look = foe().look; if (arena.theme !== foe().theme) arena.paint(foe().theme, v); fx.clear(); startRound(); }
function startRound() {
  G.chain.clear(); G.steps.length = 0; Object.assign(G, { slide: null, pushT: -9, blockAt: -9, same: 0, prev: '', state: 'intro', wait: G.round === 1 ? 2.6 : 1.7, me: 100, him: foe().hp, clock: ROUND, combo: 0, slow: 0, fire: 0, miss: 0, fly: [], hold: false, ko: null, ai: { s: 'idle', t: 1, press: 0 } });
  G.base = -.56; moves.centre(); G.px = -.56; hero.at = me.at = G.px; hero.reset(); me.reset(); hero.update(.001, G.px); me.update(.001, G.px); stick.reset(G.round === 1 ? 1.5 : .95); stick.dizzy = 0; stick.cue = null; fx.bits = []; fx.words = [];
  show(...hudIds()); bars(); $('clock').textContent = G.train ? '' : ROUND; snd.stopMusic(); snd.startMusic(foe().bpm); snd.room(true); arena.cheer(.5); snd.cheer(.4); if (duel) return duel.intro(); if (G.train) return shout('Practice', 'Do each move once. He does not hit back.'); shout(G.round === 1 ? foe().name : `Round ${G.round}`, G.round === 1 ? `${foe().style}. ${foe().line}` : TIPS[(G.tip = (G.tip ?? -1) + 1) % TIPS.length]);
}
function endRound(won, how = '', p = .5) {
  if (G.state !== 'fight') return; G.state = 'down'; G.wins[won ? 0 : 1]++; G.wait = 3; G.slow = 1.1; G.freeze = .18; G.shake = 28; G.fire = 0; sfx.ko(); snd.stopMusic(); arena.cheer(1); snd.cheer(1); G.ko = { t: 0, won }; stick.cue = null; stick.reach = null; stick.walk = 0;
  if (won) {
    G.him = 0; const B = stick.B, at = how === 'low' || how === 'slidekick' ? [stick.x, .1] : ['front', 'side', 'knee', 'body', 'push', 'throw', 'flykick'].includes(how) ? B.chest : B.head, R = stick.rag; fx.linesAt = -9; fx.hit(...at, 2.5); if (G.wins[0] === 2) fx.confetti(G.px + .4);
    if (R) { stick.upAt = 0; if (R.air) R.go(.8, 1.7, 1.2, 1); else for (const k of ['chest', 'hip']) R.nudge(k, .4, 1.3); }
    else { const f = DOWN[how] || ''; if (f === 'up') stick.snapTo('launch', .85); if (f === 'feet') stick.snapTo('swept', .8); stick.fall(f ? 1 + p * .5 : ['front', 'side', 'flykick', 'flypunch'].includes(how) ? 1.6 : 1 + p * .45, 0, [-9, EDGE + .06], f); if (f === 'up') fx.streaks(...B.chest, 1); }
  }
  else { G.me = 0; who().fall(1); if (who() !== hero) hero.fall(1); stick.set('win', 110, 11); stick.face = 'glad'; }
  bars(); shout(won ? 'Knockout' : 'You are down');
}
function timeUp() {
  G.state = 'down'; G.wait = 2.6; G.fire = 0; const won = G.me / 100 >= G.him / foe().hp; G.wins[won ? 0 : 1]++; sfx.bell(3); snd.stopMusic(); arena.cheer(.6); snd.cheer(.6); bars(); stick.reach = null; stick.cue = null; stick.walk = 0;
  if (!stick.rag) stick.set(won ? 'stagger' : 'win', 100, 11); stick.face = won ? 'hurt' : 'glad'; if (won && G.wins[0] === 2) fx.confetti(G.px + .4); shout("Time's up", won ? 'You win the round' : `${foe().name} wins the round`);
}
function afterRound() {
  if (duel) return duel.afterRound();
  if (G.wins[0] < 2 && G.wins[1] < 2) { G.round++; return startRound(); }
  const won = G.wins[0] === 2, last = G.foe === FOES.length - 1, how = G.mode === 'cam' ? 'Throw a punch' : 'Press J';
  G.state = won ? 'won' : 'lost'; G.wait = 1; show('over'); won ? sfx.win() : sfx.lose(); snd.room(false); if (won) { fx.confetti(G.px + .5, 60); hero.face = 'glad'; }
  $('oTitle').textContent = won ? (last ? 'You beat them all' : `${foe().name} is done`) : `${foe().name} wins`;
  $('oText').textContent = won ? (last ? `On ${foe().level.name}. ${G.level < LEVELS.length - 1 ? `Now try ${LEVELS[G.level + 1].name}? ` : ''}${how} to start from the top.` : `${FOES[G.foe + 1].name} is next. ${how} to go on.`) : `${how} to try again.`;
  $('again').textContent = won ? (last ? 'Play again' : `Fight ${FOES[G.foe + 1].name}`) : 'Try again';
  stats();
}
function stats() {
  $('stats').innerHTML = ''; for (const [a, b] of [['Hits landed', G.landed], ['Best streak', G.best], ['Combos', G.landedCombos], ['Blocked', G.blocked], ['Dodged', G.dodged], ['Knock-downs', G.floored], ['Hard hits', G.hards], ['Fastest punch', G.hardest ? `${Math.round(G.hardest * 3.6)} km/h` : '-']]) { const x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; y.textContent = b; $('stats').append(x, y); }
}
function next() { if (duel) return duel.go(); if (G.state === 'won') { G.foe = ring(G.foe + 1, FOES.length); keep.set('foe', G.foe); if (!G.foe) return begin(); } fight(); }
function menu(say) {
  if (duel) { duel.close(); duel = null; stick = puppet; G.look = keep.get('look', 'hero'); }
  cam?.stop(); snd.stopMusic(); snd.room(false); G.state = 'menu'; G.mode = null; G.train = null; G.fire = 0; pose = null; moves.reset(); stick.look = foe().look; stick.reset(.95); if (arena.theme !== foe().theme) arena.paint(foe().theme, v); dress(); fx.clear(); G.fly = []; G.ai = null; show('menu'); $('msg').hidden = !say; $('msg').textContent = say || '';
}

// ---------- practice: he stands there, and you do every move once
function practice() { const legs = G.mode === 'key' || moves.state.kicks; G.train = { list: LEARN.filter(q => legs || !q.legs), i: 0, t: 0, done: new Set() }; G.back = null; G.power = 0; fight(); teach(); }
function teach() {
  const T = G.train, q = T.list[T.i]; $('tName').textContent = q.name; $('tHow').textContent = q.how; $('tKey').textContent = q.key; $('tKey').hidden = G.mode !== 'key'; $('tDots').innerHTML = ''; T.list.forEach((m, i) => { const d = document.createElement('i'); d.className = T.done.has(m.id) ? 'on' : i === T.i ? 'now' : ''; $('tDots').append(d); }); $('tCount').textContent = `${T.done.size} of ${T.list.length}`;
}
function another() { const T = G.train, n = T.list.length; for (let k = 1; k <= n; k++) { const i = (T.i + k) % n; if (!T.done.has(T.list[i].id)) { T.i = i; break; } } T.t = 0; teach(); }
function train(dt) {
  const T = G.train; G.him = foe().hp; G.me = 100; G.ai.press = 0; if (T.end) { if ((T.end -= dt) <= 0) begin(); return; } T.t += dt; T.up = moves.state.block ? (T.up || 0) + dt : 0; if (T.up > .35) learn('block'); if (T.wait > 0 && (T.wait -= dt) <= 0) another(); else if (T.t > 18) another();      // cannot do it? The next one
}
function learn(how) {
  const T = G.train; if (!T || T.end) return; if (how === 'side') how = 'front'; if (T.done.has(how) || !T.list.some(q => q.id === how)) return; T.done.add(how); sfx.full(); if (T.list[T.i].id === how) { T.wait = .9; $('tHow').textContent = 'Yes, that is it!'; }
  if (T.done.size === T.list.length) { T.end = 3; shout('You know them all', 'Now fight him.'); snd.cheer(1); arena.cheer(1); } $('tCount').textContent = `${T.done.size} of ${T.list.length}`; $('tDots').children[T.list.findIndex(q => q.id === how)].className = 'on';
}
function pause(title = 'Paused', line = '') {
  if (!['fight', 'intro'].includes(G.state)) return; if (duel && title) duel.stop(line ? 'view' : 'stop'); Object.assign($('pTitle').dataset, { t: title, l: line }); $('resume').hidden = false;
  G.back = G.state; G.state = 'paused'; G.auto = !!line; snd.stopMusic(); snd.room(false); $('pTitle').textContent = title; $('pText').textContent = line; $('pText').hidden = !line; dress(); show(...hudIds(), 'pause'); paint();
}
function resume() {
  if (G.state !== 'paused') return; if (duel) { G.auto = false; if (!duel.free()) return; G.base = G.px; moves.centre(); G.state = 'intro'; G.wait = 1.4; show(...hudIds()); shout('Go on!'); snd.startMusic(foe().bpm); snd.room(true); return sfx.ready(); }
  G.state = G.back; show(...hudIds()); if (G.state === 'fight' && ['wind', 'strike', 'late'].includes(G.ai.s)) idle(1); if (G.auto) { G.base = G.px; moves.centre(); } snd.startMusic(foe().bpm); snd.room(true); sfx.ready(); }

// ---------- how you look
function setLook(l) { G.look = l; keep.set('look', l); if (G.mode === 'cam') cam?.setCut(l === 'me'); dress(); }
const ring = (i, n) => (i % n + n) % n;
function setStyle(i) { G.style = ring(i, STYLES.length); keep.set('style', G.style); dress(); }
// the level can change in the middle of a fight: he keeps his share of health
function setLevel(i) { const k = G.him / foe().hp; G.level = i; keep.set('level', i); G.him = k * foe().hp; bars(); dress(); }
function setFoe(i) { G.foe = ring(i, FOES.length); keep.set('foe', G.foe); if (G.state === 'paused') { fight(); return; } stick.look = foe().look; arena.paint(foe().theme, v); dress(); }
function setOutfit(i) { G.outfit = (i + OUTFITS.length) % OUTFITS.length; keep.set('outfit', G.outfit); hero.wear(OUTFITS[G.outfit]); dress(); }
function dress() {
  document.querySelectorAll('[data-look]').forEach(b => b.setAttribute('aria-pressed', b.dataset.look === G.look)); document.querySelectorAll('.looks').forEach(e => e.hidden = !!duel || G.mode !== 'cam'); document.body.classList.toggle('duo', !!duel); $('begin').textContent = duel ? 'I am ready' : 'Start now'; $('s3').textContent = duel ? 'Your friend is here' : 'Close enough to hit him'; if (duel) duel.dressed(); else $('begin').disabled = $('again').disabled = false;
  document.querySelectorAll('.levels').forEach(e => e.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', i === G.level))); document.querySelectorAll('.lvline').forEach(e => e.textContent = LEVELS[G.level].line);
  document.querySelectorAll('.stline').forEach(e => e.textContent = STYLES[G.style].line); document.querySelectorAll('.step').forEach(e => e.querySelector('b').textContent = e.dataset.step === 'style' ? STYLES[G.style].name : `Against ${FOES[G.foe].name}`);
  document.querySelectorAll('.fits').forEach(e => { e.hidden = !duel && G.look === 'me' && G.mode === 'cam'; e.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', i === G.outfit)); });
}
document.querySelectorAll('.fits').forEach(e => OUTFITS.forEach((o, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'dot'; b.style.setProperty('--col', o.col); b.setAttribute('aria-label', o.name); b.title = o.name; b.onclick = () => setOutfit(i); e.append(b); }));
document.querySelectorAll('.levels').forEach(e => LEVELS.forEach((o, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = o.name; b.onclick = () => setLevel(i); e.append(b); }));
document.querySelectorAll('.step').forEach(e => { const st = e.dataset.step === 'style', [a, b] = e.querySelectorAll('button'), go = d => st ? setStyle(G.style + d) : setFoe(G.foe + d); a.onclick = () => go(-1); b.onclick = () => go(1); });
document.querySelectorAll('[data-look]').forEach(b => b.onclick = () => setLook(b.dataset.look));

// Before the first round: you see yourself, and check that the camera sees you
function stage() {
  snd.stopMusic(); snd.room(false); G.state = 'setup'; G.okFor = G.noLegs = G.miss = 0; G.base = G.px = -.56; G.fire = 0; G.fly = []; G.ai = null; if (duel) stick = duel.rival; stick.reset(.62); hero.at = me.at = G.px; hero.reset(); me.reset(); fx.clear(); sayNow = ''; if (arena.theme !== foe().theme) arena.paint(foe().theme, v); dress(); show('setup', ...(G.mode === 'key' ? ['keys'] : [])); duel?.kit.paint();
}
async function useCamera(look) {
  snd.wake(); const b = $(duel ? 'iCam' : look), all = [$('hero'), $('me'), $('iCam')], msg = $(duel ? 'iMsg' : 'msg'), was = duel; if (b.disabled) return; all.forEach(q => q.disabled = true); b.classList.add('wait'); if (duel) b.textContent = 'Starting camera…'; msg.hidden = true; G.look = look; if (!duel) keep.set('look', look);
  try {
    const { Camera } = await import('./camera.js'); cam = cam || new Camera(onPose); cam.onLost = () => menu('The camera stopped. Check that it is plugged in and try again.');
    await cam.start(look === 'me'); if (duel !== was) { cam.stop(); throw Object.assign(new Error('left'), { name: 'Left' }); } moves.reset(); moves.even = 0; G.mode = 'cam'; me.pts = null; stage();
  } catch (e) {
    if (e.name !== 'Left') console.warn('camera:', e.name, e.message, e.cause || '');
    const m = { NotAllowedError: 'The camera is blocked. Allow it in the browser’s address bar, then try again.', NotFoundError: 'No camera found. Plug one in, or use the keyboard.', NotReadableError: 'Another app is using the camera. Close it, then try again.', ModelError: e.cause?.message === 'graphics off' ? 'The graphics of this browser are switched off. Turn on “graphics acceleration” in its settings, or use the keyboard.' : /^(localhost|127\.)/.test(location.hostname) ? 'The body tracking did not load. Start the game with start.command, then try again.' : 'The body tracking did not load. Check the internet, reload the page and try again.' };
    if (e.name !== 'Left') { msg.textContent = m[e.name] || 'The camera did not start. Try again, or use the keyboard.'; msg.hidden = false; }
  }
  all.forEach(q => q.disabled = false); b.classList.remove('wait'); $('iCam').textContent = 'Turn on my camera';
}
$('hero').onclick = () => useCamera('hero'); $('me').onclick = () => useCamera('me');
const keyboard = () => { snd.wake(); G.mode = 'key'; moves.reset(); moves.even = .45; sim.hold = {}; sim.x = 0; sim.side = false; G.poseT = undefined; };
$('kbd').onclick = () => { keyboard(); begin(); };
const taps = {};      // two quick taps on an arrow are a slide
$('begin').onclick = begin; $('learn').onclick = $('plearn').onclick = practice; $('tSkip').onclick = another; $('tFight').onclick = begin; $('back').onclick = $('quit').onclick = $('pquit').onclick = () => menu(); $('again').onclick = next; $('resume').onclick = resume; $('restart').onclick = fight;

const KEYS = { Space: 'block', ArrowLeft: 'away', ArrowRight: 'closer', ArrowDown: 'duck', KeyU: 'high', KeyQ: 'leanL', KeyE: 'leanR' };
addEventListener('keydown', e => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) { if (KEYS[e.code] && G.mode) e.preventDefault(); return; }
  const inGame = ['fight', 'intro', 'down', 'paused', 'won', 'lost'].includes(G.state);
  if (e.code === 'KeyM') return snd.mute(); if (e.code === 'KeyV') { G.view = !G.view; return; } if (e.code === 'KeyC' && G.state !== 'menu') return setOutfit(G.outfit + 1);
  if (inGame && e.code === 'KeyR') return fight();
  if (e.code === 'KeyP') return G.state === 'paused' ? resume() : pause();
  if (e.code === 'Escape' && !$('invite').hidden) return menu(); if (e.code === 'Escape') return G.state === 'fight' || G.state === 'intro' ? pause() : G.state !== 'menu' && menu();
  if (G.mode !== 'key') return;
  if (KEYS[e.code] && !(document.activeElement instanceof HTMLButtonElement)) { sim.hold[KEYS[e.code]] = true; e.preventDefault(); }
  const way = { ArrowRight: 1, ArrowLeft: -1 }[e.code]; if (way) { if (G.real - (taps[way] ?? -9) < .28) { sim.dash(way); taps[way] = -9; } else taps[way] = G.real; } if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') sim.dash(sim.hold.away ? -1 : 1);
  if (e.code === 'ArrowUp') { sim.jump(); e.preventDefault(); } if (e.code === 'KeyJ') sim.punch(0, pick(['straight', 'straight', 'hook'])); if (e.code === 'KeyK') sim.punch(1, pick(['straight', 'straight', 'side'])); if (e.code === 'KeyI') sim.punch(1, 'upper'); if (e.code === 'KeyL') sim.kick(1); if (e.code === 'KeyN') sim.kick(1, 'low'); if (e.code === 'KeyO') sim.kick(1, 'high'); if (e.code === 'KeyG') sim.kick(1, 'knee'); 
  if (e.code === 'KeyY' && G.real - (G.hamT ?? -9) > .45) { G.hamT = G.real; strike({ type: 'punch', side: 'right', kind: 'hammer', power: .6, live: false }); }
  if (e.code === 'KeyF' && G.real - (G.shoveT ?? -9) > .5) { G.shoveT = G.real; sim.push(); if (!sim.side) strike({ type: 'punch', side: 'both', kind: 'push', power: .5, live: false }); }
  if (e.code === 'KeyH' && G.real - (G.buttT ?? -9) > .8) { G.buttT = G.real; sim.butt(); strike({ type: 'head', side: 'both', kind: 'head', power: .6, live: false }); } if (e.code === 'KeyT') sim.side = !sim.side;
});
addEventListener('keyup', e => { if (KEYS[e.code]) sim.hold[KEYS[e.code]] = false; });
addEventListener('blur', () => { sim.hold = {}; });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); else { document.title = TITLE; duel?.line.wake(); } });
addEventListener('resize', layout);

// ---------- a fight against a friend: the invitation
const TITLE = document.title, kit = { G, $, fx, snd, sfx, arena, moves, hero, show, shout, say, bars, stats, score, combo, charge, feel, hitSound, endRound, resume, stage, paint, pause: () => pause(''), hide: () => pause(),
  round(first) { if (first) clean(); G.train = null; fx.clear(); if (arena.theme !== foe().theme) arena.paint(foe().theme, v); startRound(); },
  arrived() { if (document.hidden) document.title = 'Your friend is here!'; if (['menu', 'setup'].includes(G.state)) sfx.full(); } };
function friend(code) {
  snd.wake(); duel = new Duel(kit, code); duel.rival.hero.onStep = (x, k) => { if (['fight', 'setup', 'intro'].includes(G.state)) { sfx.step(k ? .8 : .4); fx.dust(-x, 0, k ? 3 : 1, k ? .9 : .5); } }; duel.rival.hero.onBump = (x, s) => hero.onBump(-x, s); $('iLink').value = link(duel.code); $('iCopy').textContent = $('sCopy').textContent = 'Copy link'; $('iMsg').hidden = true; dress(); card(!code); paint();
}
// yours: you invite somebody. If not, somebody has invited you
function card(yours) { $('iTitle').textContent = yours ? 'Fight a friend' : 'You are invited to a fight'; $('iText').textContent = yours ? 'Send this link to your friend, and leave this page open.' : 'Your friend is waiting for you in the ring.'; $('iRow').hidden = !yours; show('invite'); }
function paint() {
  if (!duel) return; const s = duel.words(), why = duel.why(); $('iSay').textContent = s; $('iSay').classList.toggle('yes', duel.here); $('begin').disabled = !duel.here || duel.ready; $('sCopy').hidden = !duel.host || duel.here;
  if (G.state === 'paused') { const [a, b] = why || [$('pTitle').dataset.t || 'Paused', $('pTitle').dataset.l || '']; $('pTitle').textContent = a; $('pText').textContent = b; $('pText').hidden = !b; $('resume').hidden = !duel.hold; }
  if (['won', 'lost'].includes(G.state)) { const how = G.mode === 'cam' ? 'Throw a punch' : 'Press J', him = duel.his?.ready; $('oText').textContent = !duel.here ? s : duel.ready ? 'Waiting for your friend…' : `${him ? 'Your friend wants to fight again. ' : ''}${how} to fight again.`; $('again').textContent = 'Fight again'; $('again').disabled = !duel.here || duel.ready; }
}
async function copy(b) { const f = $('iLink'); try { await navigator.clipboard.writeText(f.value); } catch { f.hidden = false; f.select(); document.execCommand('copy'); } b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy link'; }, 2500); }
$('friend').onclick = () => friend(''); $('friend').hidden = !possible(); $('iCopy').onclick = $('sCopy').onclick = e => copy(e.currentTarget); $('iLink').onclick = e => e.currentTarget.select(); $('iBack').onclick = () => menu();
$('iCam').onclick = () => { if (!duel) friend(invited()); useCamera('hero'); }; $('iKey').onclick = () => { if (!duel) friend(invited()); keyboard(); stage(); };
addEventListener('pagehide', () => duel?.close()); addEventListener('pageshow', e => { if (e.persisted && duel) menu(); });

// ---------- setup and "where did you go"
let sayT = 0, sayNow = '';
function say(s) { if (s !== sayNow && G.real - sayT > .5) { $('say').textContent = sayNow = s; sayT = G.real; } }
function setupStep(dt) {
  const p = G.mode === 'key' ? { ok: true, legs: true } : placement(pose); G.okFor = p.ok ? G.okFor + dt : 0; G.noLegs = p.ok && !p.legs ? G.noLegs + dt : 0; const near = gap() <= PUNCH;
  $('s1').classList.toggle('yes', p.ok); $('s2').classList.toggle('yes', p.legs); $('s3').classList.toggle('yes', p.ok && near); if (duel) return duel.setup(p);
  if (!p.ok) say(p.say); else if (!p.legs && G.noLegs < 5) say(p.say); else say(near ? 'Now punch him to start!' : 'Step closer to him.');
  if (p.ok) go(G.miss > 3 ? .7 : 1.12, .35); else stick.walk = 0; G.stepT = (G.stepT || 0) + dt; if (G.okFor > 9) go(.75, .35);                // no room to walk: he comes to you
}
function watch(dt) {
  if (G.mode !== 'cam') return;
  const seen = moves.state.seen && performance.now() / 1000 - G.poseAt < .8; G.lostFor = seen ? 0 : G.lostFor + dt; G.seenFor = seen ? G.seenFor + dt : 0;
  if (G.state === 'fight' && G.lostFor > 1) pause('Where did you go?', 'Step back into view to keep fighting.');
  if (G.state === 'paused' && G.auto && G.seenFor > .8) resume();
  const x = seen && pose ? (pose[23].x + pose[24].x) / 2 : .5; G.edge = G.state === 'fight' && Math.abs(x - .5) > .5 - moves.state.torso / aspect ? (G.edge || 0) + dt : 0; if (G.edge > .5) { G.edge = -1.6; fx.word('Move to the middle', G.px + .2, 1.2, BONE, .8); }      // about to punch outside the picture
}

// ---------- each frame
let was = performance.now();
let odd = false;
let shown = 0;
function frame(now) { requestAnimationFrame(frame); if (shown && !G.fast) watchPace(now - shown); shown = now; odd = !odd; if (!G.fast && !(odd && G.state === 'menu')) tick(now); }      // the menu is happy with half the pictures, and the fan stays quiet
G.tick = (ms, paint = false) => { tick(was + ms, paint); };      // for tests: run the game without waiting for the screen
function tick(now, paint = true) {
  const r = Math.min(.05, Math.max(0, (now - was) / 1000)); was = now; G.real += r;
  if (G.mode === 'key') { const p = build(sim.at(now / 1000), { aspect: 16 / 9, size: .235, y: .53 }); onPose(p.landmarks, p.worldLandmarks, 16 / 9, now / 1000); }
  step(r); if (paint) draw();
}
function step(r) {
  duel?.watch(); watch(r); if (G.state === 'paused') return; if (duel && G.state === 'fight') G.slow = 0;      // two clocks cannot go slow together
  let dt = r; G.slow = Math.max(0, G.slow - r); if (G.slow > 0) dt *= .28; if (G.freeze > 0) { G.freeze -= r; dt = 0; stick.flash = Math.max(0, stick.flash - r); }
  G.t += dt; G.shake *= Math.exp(-r * 9); G.red = Math.max(0, G.red - r * 1.5); G.zoom *= Math.exp(-r * 6); if (G.ko) G.ko.t += r;
  if (G.state === 'setup') { notes(); setupStep(r); }
  if (['won', 'lost', 'intro', 'down'].includes(G.state)) {
    G.wait -= r; if (G.state === 'intro') { const far = G.round === 1 && G.wait > .9; go(1.1, far ? .75 : .6); if (G.round === 1) { if (G.wait < .95 && G.wait > .3 && stick.pose !== 'taunt') { stick.set('taunt', 160, 15); stick.face = 'mad'; } else if (G.wait <= .3 && stick.pose === 'taunt') { stick.set('idle'); stick.face = 'calm'; } } }
    if (G.wait <= 0) { if (G.state === 'intro') { G.state = 'fight'; $('shout').hidden = true; sfx.bell(); idle(rand(.8, 1.3)); } else if (G.state === 'down') afterRound(); }
  }
  if (G.state === 'fight') {
    notes(); duel ? duel.think(r) : think(dt); if (G.state === 'fight' && !G.train) { G.clock -= duel ? r : dt; $('clock').textContent = Math.max(0, Math.ceil(G.clock)); if (G.clock <= 0) duel ? duel.timeUp() : timeUp(); }
    if (G.comboT > 0 && (G.comboT -= dt) <= 0) G.combo = 0; if (G.fire > 0) { G.fire = Math.max(0, G.fire - dt); G.power = G.fire / FULL * 100; } else if (G.power >= 100 && moves.state.high) ignite();
  }
  if (G.state === 'menu') {
    cards.step(r); G.warm = (G.warm || 1.5) - dt; if (G.warm <= 0) { if (G.pr) { stick.set('idle'); G.pr = 0; G.warm = rand(.7, 1.6); } else { stick.set(ATTACKS[pick(['jab', 'hook', 'foot'])].go, 500, 30); G.pr = 1; G.warm = .22; } }
  }
  walk(r); hero.power = me.power = G.fire > 0 ? 1 : 0; const P = who(), body = G.freeze > 0 ? 0 : r * (G.slow > 0 && G.state !== 'fight' ? .3 : 1); if (body) { if (hero.faceT > 0 && (hero.faceT -= r) <= 0) hero.face = 'calm'; hero.update(body, G.px); me.update(body, G.px); }
  stick.update(duel ? body : dt); if (!duel && !stick.rag && stick.x > EDGE - .08) { const hard = stick.vx > .5; stick.x = EDGE - .08; if (stick.vx > .15) { arena.twang(EDGE, clamp(stick.vx, .3, 1.2)); sfx.rope(clamp(stick.vx, .3, 1)); stick.vx *= -.55; if (hard && G.state === 'fight' && G.ai.s === 'idle') { const pushed = G.t - (G.pushT ?? -9) < 1.1; stagger(pushed ? 1.2 : .6); if (pushed) { fx.word('Into the ropes!', stick.x - .25, 1.12, GOLD, .9); charge(4); } } } }
  for (const f of G.fly) { f.t += r; if (f.t >= lands(f.how()) && !(f.e.live && f.t < .16 && f.e.type === 'kick') && !f.done) { f.done = true; land(f); } } G.fly = G.fly.filter(f => !f.done);
  arena.step(r); fx.step(dt, r);
  look(r);
}

// ---------- where the camera of the game looks
const fallen = () => who() === hero ? hero.rag?.B.hip[0] ?? G.px : G.px - (me.down ? .3 : 0);
function look(r) {
  let x, z; const F = stick.rag ? stick.B.hip[0] : stick.x, span = Math.abs(F - G.px) + .58, tall = stick.rag?.air || who().tossed ? H * .58 : H * .72, wide = clamp(W * .62 / span, Math.min(H * .55, W * .86 / span), tall) / v.base; let floor = H * .875;
  if (G.state === 'menu') {
    const asks = !$('invite').hidden; x = .95 + W * (!asks ? -.36 : W > 760 ? .20 : 0) / v.base; z = 1; if (asks && W <= 760) { if (!(G.real < G.cardAt + .15)) { G.cardAt = G.real; G.cardTop = $('invite').getBoundingClientRect().top || H; } floor = Math.min(floor, G.cardTop - H * .03); z = Math.max(H * .16, (floor - H * .06) / 1.06) / v.base; }
  }
  else if (G.state === 'setup' || G.state === 'won' || G.state === 'lost') { const card = W > 760 ? Math.min(430, W * .46) + W * .04 : 0; const me0 = G.state === 'lost' && (who().down || who().rag) ? fallen() - .3 : G.px, end = G.state !== 'setup', F1 = clamp(F, me0, me0 + (end ? 2.2 : 1.5)), room = end ? .95 : .7; z = clamp((W - card) * (end ? .82 : .66) / (F1 - me0 + (end ? .95 : .6)), H * (end ? .28 : .42), H * .62) / v.base; x = (me0 + F1) / 2 + card / 2 / (v.base * z);
    // a small or square window has the card at the bottom: the ring moves up, so the fighters stand above it
    if (!card) { if (!(G.real < G.cardAt + .15)) { G.cardAt = G.real; G.cardTop = $(G.state === 'setup' ? 'setup' : 'over').getBoundingClientRect().top || H; } floor = Math.min(floor, G.cardTop - H * .03); const top = G.state === 'setup' && G.mode === 'cam' ? H * .06 + Math.min(W * .27, H * .42) / aspect : H * .06; z = Math.max(H * .16, Math.min(W * .86 / (F1 - me0 + room), (floor - top) / 1.06)) / v.base; } }
  else { x = (F + G.px) / 2; z = G.ai?.s === 'wind' && ['big', 'upper', 'hammer', 'axe'].includes(G.ai.name) || G.state === 'fight' && moves.state.high ? Math.min(wide, H * .6 / v.base) : wide; if (G.ko) { const k = smooth(G.ko.t / .25) * (1 - smooth((G.ko.t - 1.6) / 1)); x = lerp(x, G.ko.won ? F : fallen(), k * .7); z = lerp(z, H * .66 / v.base, k); } if (G.train) { if (!(G.real < G.teachAt + .4)) { G.teachAt = G.real; G.teachTop = $('teach').getBoundingClientRect().top || H; } floor = Math.min(floor, G.teachTop - H * .04); z = Math.min(z, (floor - H * .17) / 1.06 / v.base); } }
  const k = v.set ? 1 - Math.exp(-r * (G.ko ? 7 : 4.2)) : 1; v.set = true; v.floor += (floor - v.floor) * k; v.x += (x - v.x) * k; v.zz = (v.zz || z) + (z - (v.zz || z)) * k; v.z = v.zz * (1 + (calm.matches ? 0 : G.zoom));
}

function draw() {
  c.save(); const sh = calm.matches ? 0 : G.shake; if (sh > .5) { c.translate(rand(-sh, sh), rand(-sh, sh) * .6); }
  arena.back(c, v); fx.floor(c, v); if (G.state === 'fight' || G.state === 'setup') mark(); fx.under(c, v);
  if (G.state !== 'menu') { const P = who(); if (stick.rag) stick.draw(c, v); if (P === me ? !me.draw(c, v) : true) hero.draw(c, v); if (!stick.rag) stick.draw(c, v); if (P === me) me.over(c, v); if (G.t < G.dazed) dazed(c, v, v.at(P.head), G.real, P.seed); guardArc(P); } else stick.draw(c, v);
  cue(); fx.over(c, v); arena.front(c, v); fx.say(c, v);
  if (G.red > 0) { const g = c.createRadialGradient(W / 2, H / 2, H * .52, W / 2, H / 2, W * .68); g.addColorStop(0, 'rgba(226,61,40,0)'); g.addColorStop(1, `rgba(226,61,40,${Math.min(.6, G.red)})`); c.fillStyle = g; c.fillRect(-40, -40, W + 80, H + 80); }
  c.restore(); if (G.combo > 2 && G.state === 'fight') { const p = 1 + Math.max(0, G.comboT - 1.45) * 2.4; text(c, `${G.combo} hits`, W * .035 + 6, H * .27, Math.min(64, W * .055) * p, G.combo > 9 ? '#ff8a2a' : GOLD, { align: 'left', tilt: -.05 }); }
  if (G.state !== 'menu') { meter(); camView(); }
}
// The ring under his feet turns gold when you can hit him.
function mark() {
  if (stick.rag) return; const near = gap() <= PUNCH + extra(), X = v.X(stick.x), y = v.floor + v.u * .012; c.save(); c.translate(X, y); c.scale(1, .2); c.lineCap = 'round'; c.strokeStyle = near ? GOLD : 'rgba(255,255,255,.55)'; c.lineWidth = v.u * (near ? .03 : .018); if (!near) c.setLineDash([v.u * .05, v.u * .06]); c.beginPath(); c.arc(0, 0, v.u * .27, 0, TAU); c.stroke(); c.restore();
}
function guardArc(P) { if (moves.state.block && ['fight', 'setup', 'intro'].includes(G.state)) shield(c, v, P.head); }
function cue() {                                        // the warning: a ring closes on the fist or foot about to strike
  const A = G.ai; if (G.state !== 'fight' || !A || A.s !== 'wind' && A.s !== 'strike' || stick.rag) return;
  const hv = A.atk.heavy, col = hv ? RED : BLUE, k = A.s === 'wind' ? Math.max(0, A.t / A.len) : 0, B = stick.B, p = v.at(B[A.atk.limb]), u = v.u, r = u * .042;
  c.fillStyle = col; c.strokeStyle = BONE; c.lineWidth = u * .008; c.beginPath(); c.arc(p[0], p[1], r, 0, TAU); c.fill(); c.stroke();
  c.strokeStyle = INK; c.lineWidth = u * .024; c.beginPath(); c.arc(p[0], p[1], r + u * .012 + k * u * .16, 0, TAU); c.stroke(); c.strokeStyle = col; c.lineWidth = u * .013; c.stroke();
  const h = v.at(B.head), pulse = 1 + Math.sin(G.real * 18) * .04; const K = A.atk, legs = G.mode === 'key' || moves.state.legs, say = !hv ? 'Block!' : K.say === 'Jump!' ? (!legs ? 'Step back!' : A.s === 'wind' && A.t > .62 ? 'Low kick...' : 'Jump!') : K.say || 'Dodge!'; text(c, say, h[0] - u * .02, Math.max(H * .17, h[1] - u * .17), Math.min(76, W * .06) * pulse, hv ? '#ff6b55' : '#7fb0ff', { tilt: -.04 });
}
function meter() {
  if (!['fight', 'intro', 'down', 'paused'].includes(G.state)) return; const e = $('power'), k = G.power / 100; e.style.setProperty('--k', k.toFixed(3)); e.classList.toggle('full', k >= 1 || G.fire > 0); $('pnote').textContent = G.fire > 0 ? 'Full power' : k >= 1 ? 'Both hands up!' : 'Power';
}
// A small mirror that shows what the camera understands: your body lines, the hand or foot that hits, your guard in blue, and the last move with its strength.
const BONES = [[11, 13], [13, 15], [12, 14], [14, 16], [11, 12], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]], SAY = { straight: 'Punch', hook: 'Hook', upper: 'Uppercut', hammer: 'Hammer', push: 'Push', low: 'Low kick', front: 'Kick', side: 'Kick', high: 'High kick', knee: 'Knee', head: 'Headbutt' }, HOT = '#ff8a2a', SHIELD = '#5b93ff';
const limbs = e => { const both = e.side === 'both', q = e.type === 'kick' ? [[23, 25, 27], [24, 26, 28]] : e.type === 'punch' ? [[11, 13, 15], [12, 14, 16]] : []; return both ? q.flat() : q[e.side === 'right' ? 1 : 0] || []; };
function camView() {
  if (G.mode !== 'cam' || !cam?.frame?.width || !G.view || ['won', 'lost'].includes(G.state) || G.state === 'down' && G.me <= 0 || G.state === 'paused' && W <= 760) return; const setup = G.state === 'setup', st = moves.state, e = G.lastEvent?.off ? null : G.lastEvent, ago = G.real - (G.sawT ?? -9), hit = e && ago < .4, shows = e && ago < 1.3;
  const w = setup ? Math.min(W * .27, H * .42) : clamp(W * (G.look === 'me' ? .16 : .2), 132, 250), h = w / aspect, bar = Math.max(20, w * .13), x = W * .025, floor = G.train && G.state !== 'setup' ? (G.teachTop || H) - 6 : H, y = setup ? H * .035 : floor - h - bar - H * .03; c.save(); c.translate(x, y); c.rotate(-.008); const seen = pose && st.seen, frame = !seen ? RED : st.block ? SHIELD : hit ? HOT : BONE; c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(4, 6, w + 8, h + bar + 8); c.fillStyle = frame; c.fillRect(-5, -5, w + 10, h + bar + 10);
  c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip(); c.translate(w, 0); c.scale(-1, 1); c.drawImage(cam.frame, 0, 0, w, h);
  if (seen) {
    const own = hit ? limbs(e) : [], up = st.hands || [], col = (a, b, v) => own.includes(a) && own.includes(b) ? HOT : (a === 13 || a === 14) && (st.block || up[a - 13] === 'up') ? SHIELD : v > .5 ? GOLD : '#c9b27a'; c.lineCap = 'round';
    for (const [lw, dark] of [[w * .026, 1], [w * .014, 0]]) for (const [a, b] of BONES) { const p = pose[a], q = pose[b], v = Math.min(p.visibility, q.visibility); if (v < .2) continue; const k = col(a, b, v); c.strokeStyle = dark ? INK : k; c.lineWidth = lw * (k === HOT ? 1.6 : 1); c.beginPath(); c.moveTo(p.x * w, p.y * h); c.lineTo(q.x * w, q.y * h); c.stroke(); }
    if (hit) for (const i of own.filter(i => i === 15 || i === 16 || i === 27 || i === 28)) { const p = pose[i], r = w * (.03 + e.power * .05) * (1 + (.4 - ago) * 1.2); c.fillStyle = HOT; c.strokeStyle = INK; c.lineWidth = w * .008; c.beginPath(); c.arc(p.x * w, p.y * h, r, 0, TAU); c.fill(); c.stroke(); }
  }
  c.restore(); c.fillStyle = INK; c.fillRect(0, h, w, bar); const size = bar * .72, line = (s, col, k = 0) => { if (k) { c.fillStyle = col; c.fillRect(2, h + 2, (w - 4) * clamp(k, .04, 1), bar - 4); } text(c, s, bar * .3, h + bar * .54, size, k ? BONE : col, { align: 'left', line: .22, max: w - bar * .55 }); };
  if (!seen) line('I cannot see you', '#ff8a78'); else if (shows) line(`${SAY[e.kind] || 'Punch'}${e.speed > 1 && e.type === 'punch' ? `  ${Math.round(e.speed * 3.6)} km/h` : ''}`, e.power > HARD ? '#e8501a' : '#b06a14', .12 + e.power * .88); else if (st.block) line('Block', '#9cc0ff'); else if (st.dodge) line(st.dodge === 'duck' ? 'Duck' : st.dodge === 'back' ? 'Lean back' : 'Lean', BONE); else line(cam.dark ? 'Too dark: add light' : cam.busy ? 'Computer too busy' : setup || st.legs ? 'I see you' : st.kicks ? 'Feet not in view' : 'No legs: punches only', cam.dark || cam.busy ? '#ffd27a' : 'rgba(246,241,232,.6)');
  c.restore();
}

const cards = new Menu($('pHero'), $('pMe'));
G.outfit = clamp(+keep.get('outfit', 0) || 0, 0, OUTFITS.length - 1); G.style = clamp(+keep.get('style', 0) || 0, 0, STYLES.length - 1); G.level = clamp(Math.round(+keep.get('level', 1)), 0, LEVELS.length - 1) || 0; G.foe = clamp(Math.round(+keep.get('foe', 0)) || 0, 0, FOES.length - 1); hero.wear(OUTFITS[G.outfit]); layout(); menu(); dress(); if (invited()) { if (possible()) { card(false); $('iSay').textContent = ''; } else { $('msg').textContent = 'This browser cannot connect you to a friend. Open the link in Chrome.'; $('msg').hidden = false; } } requestAnimationFrame(frame);
Object.assign(G, { size, hero, meP: me, moves, sim, fx, arena, viewport: v, begin, practice, setLevel, setFoe, slide, retune: () => { tune = null; } }); for (const [k, get] of [['cam', () => cam], ['stick', () => stick], ['duel', () => duel]]) Object.defineProperty(G, k, { get });      // for the tests
