// A fight against a friend on another computer.
// Each computer looks after its own player: where you are, whether your hands were up, how much a hit hurt. So what your own camera sees of you is what counts.
// Your friend's computer gets your body points about 30 times a second, never the picture, and draws a fighter from them.
import { Line, CODE, newCode } from './net.js';
import { Hero, OUTFITS, twin, shield } from './player.js';
import { MOVE, STYLES, DUEL, COMBOS, KICKS, Chain, judge, HARD } from './rules.js';
import { EDGE } from './arena.js';
import { FOES } from './foes.js';
import { dazed } from './stick.js';
import { clamp, rand, pick, GOLD, BONE } from './ink.js';

export const VERSION = 7;                      // both players need the same
const LATE = .08;                              // so many seconds your camera gets to show a block or a step that you did in time
const FRESH = { duck: 1.1, left: .7, right: .7, back: .7, dash: 9, air: 9 };      // nobody can lean out of the way for ever: after this many seconds it does not help any more
const HOME = 'https://mmegaaaa.github.io/crooked-fists/', PAGE = /^(localhost$|127\.|\[::1)/.test(location.hostname) ? HOME : location.origin + location.pathname;      // a friend cannot open a page on your own computer
const TIPS = ['Fists up in front of your face stop most hits', 'Hands up do not stop a low kick or a body punch', 'Punch, punch, uppercut: a combo', 'Step back, and the hit goes past you', 'Hands up at the last moment: perfect block', 'A push goes through every guard', 'Power full? Lift both hands'];
const num = (v, a, b, d = a) => typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : d, int = (v, a, b, d) => Math.round(num(v, a, b, d)), short = v => Math.round(v * 1000) / 1000;

// ---------- the room: the code is in the part of the link after #, which no web server ever gets to see
const store = { get() { try { return JSON.parse(sessionStorage.getItem('sf-room')) || {}; } catch { return {}; } }, set(v) { try { sessionStorage.setItem('sf-room', JSON.stringify(v)); } catch { /* private window */ } } };
export const link = code => `${PAGE}#fight=${code}`, invited = () => { const m = /^#fight=([a-z0-9-]+)$/.exec(location.hash); return m && CODE.test(m[1]) ? m[1] : ''; };
// The same link as long as this tab is open, so it still works after you reload the page
const mine = () => { const s = store.get(); if (!CODE.test(s.code || '')) s.code = newCode(); s.who ||= newCode(); store.set(s); return s; };

// ---------- the body, 116 bytes
const POINTS = [0, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28], ARMS = [13, 14, 15, 16], FLAGS = ['seen', 'side', 'legs', 'block', 'high', 'hot', 'down', 'dodge'], SIZE = 26 + POINTS.length * 6;
export function pack(q, n) {
  const d = new DataView(new ArrayBuffer(SIZE)), i16 = (at, v) => d.setInt16(at, clamp(Math.round(v) || 0, -32767, 32767)); let f = 0; FLAGS.forEach((k, i) => { if (q[k]) f |= 1 << i; });
  d.setUint8(0, VERSION); d.setUint8(1, f); d.setUint16(2, n & 65535); d.setUint32(4, q.t * 1000 >>> 0); i16(8, q.x * 1e4); i16(10, q.turn * 1e4); i16(12, q.dy * 1e3); d.setUint8(14, clamp(q.air || 0, 0, 2.5) * 100); d.setUint8(15, clamp(q.hp, 0, 100) * 2); d.setUint8(16, clamp(q.power, 0, 100)); d.setUint16(18, clamp(q.clock, 0, 600) * 100);
  if (q.seen) { ARMS.forEach((p, i) => d.setUint8(20 + i, clamp(q.lm[p].visibility ?? 1) * 255)); POINTS.forEach((p, i) => { const w = q.w[p]; i16(26 + i * 6, w.x * 1000); i16(28 + i * 6, w.y * 1000); i16(30 + i * 6, w.z * 1000); }); } return d.buffer;
}
export function unpack(b) {
  if (b?.byteLength !== SIZE) return null; const d = new DataView(b), q = { n: d.getUint16(2), t: d.getUint32(4) / 1000, x: clamp(d.getInt16(8) / 1e4, -EDGE, EDGE), turn: d.getInt16(10) / 1e4, dy: d.getInt16(12) / 1e3, air: d.getUint8(14) / 100, hp: Math.min(100, d.getUint8(15) / 2), power: d.getUint8(16), clock: d.getUint16(18) / 100, lm: [], w: [] }, f = d.getUint8(1); if (d.getUint8(0) !== VERSION) return null;
  FLAGS.forEach((k, i) => { q[k] = !!(f >> i & 1); }); ARMS.forEach((p, i) => { q.lm[p] = { visibility: d.getUint8(20 + i) / 255 }; }); POINTS.forEach((p, i) => { q.w[p] = { x: d.getInt16(26 + i * 6) / 1000, y: d.getInt16(28 + i * 6) / 1000, z: d.getInt16(30 + i * 6) / 1000 }; }); return q;
}

// Where a move goes in: the place on the body of P, who looks to the right
const spot = (P, how, high) => {
  const h = P.head, b = P.chest, at = (q, x, y) => [q[0] + x, q[1] + y];
  switch (how) { case 'low': case 'slidekick': return [P.low[0], .075]; case 'knee': return at(b, .06, -.17); case 'body': return at(b, .04, -.13); case 'push': case 'throw': case 'front': case 'side': case 'flykick': return at(b, .05, 0); case 'upper': case 'rising': return at(h, .04, -.08); case 'hammer': return at(h, .02, .08); case 'stomp': case 'down': return at(b, .02, .04); }
  return high || how === 'high' || how === 'head' ? at(h, .08, -.01) : at(b, .04, 0);
};
const part = (how, high) => how === 'low' || how === 'slidekick' ? 'feet' : how === 'hammer' ? 'top' : high ? 'head' : 'belly';

// Your friend's fighter on your screen. The game treats it like the stickman. Inside is the same figure as your own. It lives in your friend's ring, where the player always looks to the right, so on your side everything is mirrored
export class Rival {
  constructor() { this.hero = new Hero(OUTFITS[1]); this.hero.box = [-EDGE - .25, 9]; this.reset(); }
  reset() { const h = this.hero; Object.assign(this, { x: .56, to: .56, vx: 0, walk: 0, flash: 0, dizzy: 0, block: false, dodge: false, high: false, hot: false, down: false, lay: false, out: false, last: 0, M: null }); h.at = -.56; h.reset(); h.update(.001, -.56); }
  // a new picture of the body. dt comes from your friend's own clock, so an uneven line does not shake the figure
  feed(q) { const dt = clamp(q.t - this.last, .004, .2); this.last = q.t; this.to = -q.x; for (const k of ['block', 'dodge', 'high', 'hot', 'down', 'seen']) this[k] = q[k]; if (q.seen) this.hero.feed(q.lm, q.w, q, dt); }
  strike(e, aim, ok, how, off) { this.hero.strike(e, () => { const a = aim(); return [-a[0], a[1]]; }, ok, how, off); }
  hurt(how, p, high) { const h = this.hero, big = MOVE[how]?.big; if (h.rag) return; h.hurt(big ? 1.5 : .9, part(how, high)); h.knock(big ? 2.2 : 1.3, big ? 2 : 1); }
  toss(how) { this.hero.toss(how); this.hero.upAt = 0; this.lay = false; }
  fall(p, up, box, how) { const h = this.hero; if (how && !h.rag) h.toss(how); else h.fall(p); h.upAt = 0; this.out = true; }
  update(dt) {
    if (!(dt > 0)) return; const h = this.hero, R = h.rag; this.M = null; this.dizzy = Math.max(0, this.dizzy - dt); this.x += (this.to - this.x) * (1 - Math.exp(-dt * 24));
    if (R && !this.out) { if (this.down) this.lay = true; if (this.lay && !this.down && R.t > .3 || R.t > 4) { R.down ||= R.t; this.lay = false; h.stand(-this.x); } }      // your friend is on his feet again
    if (h.faceT > 0 && (h.faceT -= dt) <= 0) h.face = 'calm'; h.power = this.hot ? 1 : 0; h.update(dt, -this.x);
  }
  get B() { if (this.M) return this.M; const h = this.hero, B = h.rag ? h.rag.B : h.B, o = {}; for (const k in B) o[k] = [-B[k][0], B[k][1]]; return this.M = o; }
  get feet() { const f = this.hero.feet; return { F: { x: -f.F.x }, B: { x: -f.B.x } }; }
  get rag() { const R = this.hero.rag; return R && { air: R.air, down: R.down, t: R.t, go: (x, y, turn = 0, flat = 0, keep = 0) => R.go(-x, y, -turn, -flat, keep), nudge: (k, x, y) => R.nudge(k, -x, y) }; }
  get face() { return this.hero.face; } set face(f) { this.hero.face = f; }
  set() {} snapTo() {} jump() {} dash() {}                                       // his own computer moves him
  draw(c, v) { if (!this.here) return; c.save(); c.translate(2 * v.X(0), 0); c.scale(-1, 1); this.hero.draw(c, v); if (this.block && !this.hero.rag) shield(c, v, this.hero.head); if (this.dizzy > 0 && !this.hero.rag) dazed(c, v, v.at(this.hero.head), this.hero.t, this.hero.seed); c.restore(); }
}

const WORDS = { calling: 'Connecting…', waiting: 'Waiting for your friend…', joining: 'Connecting to your friend…', open: 'Connecting to your friend…', absent: 'Your friend is not there yet. Trying again…', lost: 'The connection is gone. Trying again…', offline: 'The meeting service does not answer. Trying again…', blocked: 'Your two networks do not let you connect. Try another one, like the hotspot of a phone.', busy: 'Somebody else is in this fight already.' };

export class Duel {
  // kit: what this needs from the game. code: of the friend who invited you. Without it you invite somebody yourself
  constructor(kit, code = '') {
    const s = mine(); Object.assign(this, { kit, host: !code, code: code || s.code, run: newCode(), rival: new Rival(), his: null, here: false, ready: false, live: false, id: 0, ring: 0, seq: 0, got: -1, poured: -9, load: 0, n: 0, sent: new Map(), odd: false, hold: '', held: '', cut: false, gone: false });
    this.foe = { name: 'Friend', hp: 100, bpm: 112, theme: FOES[0], look: {}, level: { name: '' } }; this.fresh(); this.line = new Line(this.host, this.code, s.who, { state: () => this.lineState(), hear: m => this.hear(m), pour: b => this.body(b) });
  }
  tell(m) { if (this.here || m.k === 'hello') this.line.tell(m); }
  close() { this.line.close(); }
  // a new round: nobody has done anything yet
  fresh() { Object.assign(this, { wall: DUEL.wall, wallT: -9, openT: -9, safeT: -9, limpT: -9, perfectT: -9, dodgeT: -9, hitT: -9, row: 0, same: 0, prev: '', chain: new Chain(), due: [], since: {}, on: {}, air: 0, floor: 0, wasDown: false, both: false, slow: false, late: null, blows: 0 }); this.sent.clear(); this.swings = new Map(); }

  // ---------- coming together
  lineState() { const s = this.line.state; if (s === 'open') { this.got = -1; this.line.tell({ k: 'hello', v: VERSION, run: this.run, knows: this.his?.run || '', fit: this.kit.G.outfit, style: this.kit.G.style }); } else { this.here = this.rival.here = false; if (this.his) this.his.ready = false; } this.kit.paint(); }
  hello(m) {
    if (m.v !== VERSION) { this.odd = true; this.here = this.rival.here = false; return this.kit.paint(); } const known = this.his && m.run === this.his.run && m.knows === this.run; this.odd = this.gone = this.cut = false;
    this.his = { run: String(m.run).slice(0, 20), ready: false, fit: int(m.fit, 0, OUTFITS.length - 1), style: int(m.style, 0, STYLES.length - 1) }; this.here = this.rival.here = true; this.held = ''; this.wear(); this.kit.arrived();
    if (this.live && known) { if (this.host && this.kit.G.state !== 'down') this.round(); } else if (this.live) { this.live = false; this.ready = false; this.kit.stage(); } else if (this.ready) { this.ready = false; }      // only the line was broken: the same round again. Somebody loaded the page again: from the start
    this.kit.paint();
  }
  left() { this.here = this.rival.here = this.live = this.ready = false; this.his = null; this.gone = true; this.held = ''; if (this.kit.G.mode) this.kit.stage(); this.kit.paint(); }
  words() { return this.odd ? 'Your friend has another version of the game. Load the page again, both of you.' : this.here ? 'Your friend is here!' : this.gone && ['waiting', 'absent', 'lost', 'calling', 'joining'].includes(this.line.state) ? this.host ? 'Your friend left. The link still works.' : 'Your friend left. Trying again…' : WORDS[this.line.state] || WORDS.calling; }
  wear() { if (this.his) this.rival.hero.wear(this.his.fit === this.kit.G.outfit ? twin(OUTFITS[this.his.fit]) : OUTFITS[this.his.fit]); }
  dressed() { const { G } = this.kit, now = `${G.outfit} ${G.style}`; if (now === this.worn) return; this.worn = now; this.wear(); this.tell({ k: 'fit', fit: G.outfit, style: G.style }); }
  go() { if (!this.here || this.ready) return; this.ready = true; this.tell({ k: 'ready' }); this.kit.sfx.ready(); this.kit.paint(); this.start(); }
  start() { if (this.host && this.here && this.ready && this.his.ready) { this.ring = pick([0, 1, 2, 3, 4, 5].filter(i => i !== this.ring)); this.kit.G.wins = [0, 0]; this.first = true; this.round(); } }

  // ---------- the rounds. Who sent the link keeps the time and the score
  round() { const { G } = this.kit; this.id++; this.tell({ k: 'round', id: this.id, w: G.wins, ring: this.ring, first: !!this.first }); this.begin(!!this.first); this.first = false; }
  begin(first) { const { G } = this.kit; Object.assign(this, { live: true, ready: false, hold: '', held: '', cut: false }); this.his.ready = false; this.foe.theme = FOES[this.ring]; G.round = G.wins[0] + G.wins[1] + 1; this.fresh(); this.kit.round(first); if (document.hidden) this.kit.hide(); }
  intro() { const { G, shout } = this.kit; G.round === 1 ? shout('Fight your friend', 'Who wins two rounds wins') : shout(`Round ${G.round}`, TIPS[(this.tip = (this.tip ?? -1) + 1) % TIPS.length]); }
  afterRound() {
    const { G, shout } = this.kit; if (this.host && this.here && !this.held && !this.hold) { if (Math.max(...G.wins) < 2) return this.round(); this.tell({ k: 'over', w: G.wins }); return this.finish(); }
    if (G.wait < -1.5 && !this.slow) { this.slow = true; shout('Waiting for your friend…'); }
  }
  finish() {
    const { G, $, show, sfx, fx, snd, stats, hero } = this.kit, won = G.wins[0] > G.wins[1]; this.live = this.ready = false; if (this.his) this.his.ready = false; G.state = won ? 'won' : 'lost'; G.wait = 1; show('over'); won ? sfx.win() : sfx.lose(); snd.room(false); if (won) { fx.confetti(G.px + .5, 60); hero.face = 'glad'; }
    $('oTitle').textContent = won ? 'You win!' : 'Your friend wins'; stats(); this.kit.paint();
  }
  timeUp(win) {
    const { G, sfx, snd, arena, fx, shout, bars } = this.kit; if (win === undefined) { if (!this.host || this.sent.size && G.clock > -.5) return; const d = G.me - G.him; win = Math.abs(d) < 1 ? 0 : Math.sign(d); this.tell({ k: 'time', id: this.id, win }); }
    G.state = 'down'; G.ko = null; G.wait = 2.6; G.fire = 0; if (win) G.wins[win > 0 ? 0 : 1]++; sfx.bell(3); snd.stopMusic(); arena.cheer(.6); snd.cheer(.6); bars(); if (win > 0 && G.wins[0] === 2) fx.confetti(G.px + .4); shout("Time's up", win > 0 ? 'You win the round' : win < 0 ? 'Your friend wins the round' : 'Nobody wins this round');
  }
  // one of the two is down. Both at the same moment: nobody gets the round
  ko(mine_, how, p) {
    const { G, endRound, shout, bars } = this.kit; if (G.state === 'fight') { if (!mine_) this.rival.out = true; return endRound(!mine_, how, p); }
    if (['paused', 'intro'].includes(G.state)) this.late = [mine_, how, p];                                       // somebody stopped at just that moment: it counts when the fight goes on
    if (G.state === 'down' && !this.both && G.ko && G.ko.won === mine_) { this.both = true; G.wins[mine_ ? 0 : 1]--; if (!mine_) this.rival.fall(1); bars(); shout('Double knockout', 'Nobody gets this round'); }
  }

  // ---------- when somebody stops for a moment
  stop(why) { this.hold = why; this.tell({ k: 'hold', why }); this.kit.paint(); }
  // may the fight go on? Only when both are there
  free() { if (this.hold) { this.hold = ''; this.tell({ k: 'go' }); } this.kit.paint(); return !this.held && !this.cut; }
  watch() {
    const { G, pause, resume } = this.kit, bad = !this.here || this.line.quiet > 2.5; const t = performance.now(); if (!(t - this.loadT < 1000)) { this.loadT = t; this.load = 0; }
    if (bad && !this.cut && ['fight', 'intro', 'paused'].includes(G.state)) { this.cut = true; if (G.state !== 'paused') pause(); this.kit.paint(); } else if (this.cut && !bad) { this.cut = false; this.kit.paint(); if (G.state === 'paused' && !this.hold && !this.held) resume(); }
  }
  why() {
    if (this.cut) return ['No connection', `${this.here ? 'The line is slow.' : WORDS[this.line.state] || ''} The fight goes on when it is back.`]; if (this.held && !this.hold) return [this.held === 'view' ? 'Where is your friend?' : 'Your friend stopped', this.held === 'view' ? 'Your friend is not in the picture. The fight goes on in a moment.' : 'The fight goes on when your friend is back.']; return null;
  }

  // ---------- what goes over the line
  // your body, about 30 times a second
  pose(lm, w, t) {
    if (!this.here) return; const now = performance.now() / 1000; if (now - this.poured < .022) return; this.poured = now; const { G, moves, hero } = this.kit, st = moves.state;
    this.line.pour(pack({ t, lm, w, seen: st.seen && !!w, side: st.side, legs: st.legs, block: st.block && G.t > this.openT, high: st.high, hot: G.fire > 0, down: hero.tossed, dodge: this.away(), x: G.px, turn: st.turn, dy: st.dy || 0, air: st.air, hp: G.me, power: G.power, clock: G.clock }, this.seq++));
  }
  body(b) {
    const q = unpack(b); if (!q || !this.here) return; if (this.got >= 0 && (q.n - this.got & 65535) > 32768 || q.n === this.got) return; this.got = q.n; const { G } = this.kit; this.rival.feed(q);      // an old one that comes late is of no use
    if (G.state === 'fight' && !this.host && Math.abs(q.clock - G.clock) > .3) G.clock = q.clock;
  }
  // Nothing that comes from the other computer is trusted: every number is checked, and none of its text is ever shown
  hear(m) {
    if (m.k === 'hello') return this.hello(m); if (m.k === 'bye') return this.left(); if (!this.here || ++this.load > 80) return; const { G, kit = this.kit } = this.kit, how = n => typeof n === 'string' && Object.hasOwn(MOVE, n) || n === 'down' || n === 'stomp' ? n : 'straight';
    switch (m.k) {
      case 'fit': this.his.fit = int(m.fit, 0, OUTFITS.length - 1); this.his.style = int(m.style, 0, STYLES.length - 1); this.wear(); break;
      case 'ready': if (!this.live) { this.his.ready = true; kit.paint(); this.start(); } break;
      case 'round': if (!this.host && kit.G.mode) { this.id = int(m.id, 0, 1e9); this.ring = int(m.ring, 0, FOES.length - 1); G.wins = [int(m.w?.[1], 0, 2), int(m.w?.[0], 0, 2)]; this.begin(!!m.first); } break;
      case 'time': if (!this.host && m.id === this.id && G.state === 'fight') this.timeUp(-int(m.win, -1, 1, 0)); break;
      case 'over': if (!this.host && this.live) { G.wins = [int(m.w?.[1], 0, 2), int(m.w?.[0], 0, 2)]; this.finish(); } break;
      case 'hold': this.held = m.why === 'view' ? 'view' : 'stop'; if (['fight', 'intro'].includes(G.state)) kit.pause(); kit.paint(); break;
      case 'go': this.held = ''; if (document.hidden && this.live && !this.hold) this.stop('stop'); kit.paint(); if (G.state === 'paused' && !this.hold && !this.cut) kit.resume(); break;
      case 's': this.swing(int(m.i, 0, 1e9), m, how(m.n)); break;
      case 'n': { const q = this.swings.get(m.i); if (q) q.n = how(m.n); break; }
      case 'x': { const q = this.swings.get(m.i); if (q) q.off = true; break; }
      case 'b': { const n = how(m.n), q = this.swings.get(m.i); if (q) q.n = n; const b = { i: int(m.i, 0, 1e9), how: n in MOVE ? n : 'straight', p: num(m.p, 0, 1, .4), kick: !!m.y, high: !!m.h, hot: !!m.hot, S: STYLES[this.his.style], x: num(m.x, -EDGE, EDGE, -this.rival.to) }; if (G.state !== 'fight' || this.blows > 7) this.tell({ k: 'r', i: b.i, r: 'gone', hp: short(G.me) }); else { this.blows++; this.due.push({ b, t: LATE }); } break; }
      case 'r': this.result(m); break;
    }
  }

  // ---------- your own strikes
  struck(f, e) { f.id = ++this.n; f.named = f.how(); this.tell({ k: 's', i: f.id, y: e.type, d: e.side, n: f.named, ok: !!f.ok, h: !!f.high }); }
  off(f) { if (!f.took) { f.took = true; this.tell({ k: 'x', i: f.id }); } }      // the camera was wrong, it was no strike
  // It landed. The spark, the sound and the shaking show at once. What it really did comes back from your friend's computer a moment later
  land(f, q) {
    const { G } = this.kit, { how, M } = q, R = this.rival; q.shove = how === 'push' || how === 'throw'; q.on = f.on; q.guess = f.on ? 'hit' : R.block && !M.under && !q.shove ? 'block' : R.dodge ? '' : 'hit'; this.sent.set(f.id, q); if (this.sent.size > 40) this.sent.delete(this.sent.keys().next().value);
    this.tell({ k: 'b', i: f.id, n: how, p: short(q.p), y: q.kick, h: q.high, hot: q.hot, x: short(G.px) }); if (q.guess === 'hit') this.impact(q); else if (q.guess) this.clank(q);
  }
  impact({ how, p, M, hot, at, high, kick, on }) {
    const { G, fx, sfx, feel, hitSound, arena, snd } = this.kit, hard = p > HARD; feel(M, p, hot); hitSound(M, p); this.rival.hurt(how, p, high); fx.hit(at[0] + (on ? 0 : .035), at[1], on ? 1.1 : (M.big || .7 + p * .75) + (hot ? .4 : 0), 1, hard ? '#ff8a2a' : GOLD);
    if (hard) { sfx.heavyHit(); if (!M.big) { G.freeze += .03; G.shake = Math.max(G.shake, 15); fx.streaks(at[0], at[1], 1, false); } } if (high && (M.big || p > .5)) fx.sweat(at[0] + .12, at[1] + .04, 1); if (kick) fx.dust(this.rival.x + .1, 0, 5, 1, 1); if (M.big) { arena.cheer(.4); snd.cheer(.3); }
  }
  clank({ at, p }) { const { G, fx, sfx } = this.kit; sfx.thud(); fx.block(...at, BONE); G.freeze = p > HARD ? .05 : .02; }
  result(m) {
    const q = this.sent.get(m.i), { G, fx, sfx, arena, snd, score, combo, charge, bars, hero } = this.kit; if (!q) return; this.sent.delete(m.i); const { how, p, M, at, hot } = q, R = this.rival, say = (s, col = GOLD, y = at[1] + .22, size = .85) => fx.word(s, at[0] + .06, Math.max(.34, y), col, size), d = num(m.d, 0, 99); G.him = num(m.hp, 0, 100, G.him); bars();
    if (m.r === 'hit') {
      if (q.guess !== 'hit') this.impact(q); G.landed++; G.lastHit = how; G.miss = 0; fx.num(d, at[0], at[1] + .05, p); score(M.big ? 5 : 3.2); if (p > HARD) G.hards++; const C = COMBOS[int(m.c, 0, COMBOS.length) - 1]; if (C) combo(C); if (G.him <= 0) return this.ko(false, how, p); const down = ['up', 'feet', 'over', 'back'].includes(m.to) ? m.to : '';
      if (m.f === 'air') { const n = int(m.n, 1, 9); R.hero.float(p, n, !!m.a); fx.streaks(at[0], at[1], 1); say(m.a ? 'And away!' : n === 1 ? 'In the air!' : n === 2 ? 'Again!' : `${n} in the air!`, GOLD, at[1] + .24, .95); if (m.a) fx.speed(at[0], 1, at[1]); arena.cheer(.3); }
      else if (m.f === 'floor') { const Q = R.hero.rag; if (Q) { Q.nudge('chest', -.3, .95); Q.nudge('head', 0, .5); } fx.dust(at[0], 0, 6, 1.1); }
      else if (down) { G.floored++; R.toss(down); G.freeze = .08; G.shake = 22; G.zoom = .08; const B = R.B.chest; say(M.say || 'Knocked down!', GOLD, down === 'feet' ? .72 : 1.02, 1.1); fx.focus(B[0], B[1], 2); if (down === 'up') { fx.streaks(B[0], B[1], 1); fx.dust(R.x, 0, 9, 1.4); } if (down === 'feet') { fx.streaks(R.x, 0, 1, false); fx.dust(R.x, 0, 9, 1.5); } arena.cheer(.8); snd.cheer(.9); charge(8); }
      else { if (M.say) say(M.say); else if (p > HARD) say('Hard hit!', '#ff8a2a', at[1] + .24, .9); if (m.z) R.dizzy = 1; }
    } else if (m.r === 'block') { if (q.guess !== 'block') this.clank(q); fx.num(d, at[0], at[1], 0, '#b9c4d6'); charge(2); if (m.g) { sfx.guardBreak(); say('Guard broken!', BONE, at[1] + .22, 1); R.dizzy = DUEL.open; G.shake = 10; arena.cheer(.35); } else if (!(G.t - this.sayT < 1.2)) { this.sayT = G.t; say('Blocked', '#b9c4d6', 1.14, .8); } }
    else if (m.r === 'perfect') { sfx.guardBreak(); say('Perfect block!', '#b9c4d6', 1.16, .95); hero.knock(1.6, 1.2); this.openT = G.dazed = G.t + .9; G.shake = 9; }                       // your guard is open for a moment
    else if (m.r === 'dodge' && !(G.t - this.sayT < .8)) { this.sayT = G.t; say('Dodged', BONE, 1.14, .8); }
    if (m.r !== 'gone' && hot) G.power = Math.max(G.power, 1);
  }

  // ---------- your friend's strikes
  swing(i, m, n) { const q = { n, off: false }, type = ['kick', 'head'].includes(m.y) ? m.y : 'punch', { hero, sfx } = this.kit; this.swings.set(i, q); if (this.swings.size > 24) this.swings.delete(this.swings.keys().next().value); for (const side of m.d === 'both' && type === 'punch' ? ['left', 'right'] : [m.d === 'left' ? 'left' : 'right']) this.rival.strike({ type, side, kind: n }, () => spot(hero, q.n, !!m.h), !!m.ok, () => q.n, () => q.off); sfx.whoosh(); }
  // did you get out of the way? Only for a moment: see FRESH
  ago(t) { return this.kit.G.t - (t ?? -9); }
  dodges() { const { G } = this.kit, o = {}; for (const k in FRESH) o[k] = this.ago(this.since[k]) < FRESH[k] ? this.ago(G.did[k]) : 9; return o; }
  away() { const d = this.dodges(); return ['duck', 'left', 'right', 'back', 'dash'].some(k => d[k] < .1); }
  me(x) { const { G, hero } = this.kit, down = hero.tossed ? hero.aloft ? 'air' : 'floor' : ''; return { did: this.dodges(), block: this.ago(G.lastBlock), up: this.ago(G.blockAt), rest: this.ago(this.perfectT), gap: -x - G.px, hp: G.me, wall: this.wall, open: G.t < this.openT, safe: G.t < this.safeT, limp: G.t < this.limpT, down, n: down === 'air' ? this.air : this.floor, same: this.same, run: this.row }; }
  think(r) {
    if (this.late) return this.ko(...this.late); const { G, hero, moves, arena, sfx } = this.kit; for (const k in FRESH) { const on = this.ago(G.did[k]) < .06; if (on && !this.on[k]) this.since[k] = G.t; this.on[k] = on; } this.blows = Math.max(0, this.blows - r * 9); if (this.ago(this.wallT) > .8) this.wall = Math.min(DUEL.wall, this.wall + r * 2.5); if (this.ago(this.hitT) > 1.6) { this.row = 0; this.prev = ''; }
    if (this.wasDown && !hero.tossed) { this.safeT = G.t + DUEL.safe; this.air = this.floor = 0; const K = hero.K, d = clamp(K.x, -.45, .1) * .75; G.base += d; G.px += d; K.x -= d; } this.wasDown = hero.tossed;                       // you stand up where you landed
    for (const f of G.fly) if (f.id) { if (f.e.off) this.off(f); const n = f.how(); if (n !== f.named) { f.named = n; this.tell({ k: 'n', i: f.id, n }); } }
    if (this.rival.x > EDGE - .12 && this.rival.to > EDGE - .12) { if (!this.roped) { this.roped = true; arena.twang(EDGE, .8); sfx.rope(.6); } } else this.roped = false;
    for (const q of this.due) { q.t -= r; const j = judge(q.b, this.me(q.b.x)); if (j.r !== 'hit' || q.t <= 0) { q.done = true; this.take(q.b, j); if (G.state !== 'fight') break; } } this.due = this.due.filter(q => !q.done);
  }
  take(b, j) {
    const { G, fx, sfx, arena, snd, hero, charge, bars } = this.kit, M = MOVE[b.how], big = !!M.big, at = spot(hero, j.down ? 'down' : b.how, b.high), out = { k: 'r', i: b.i, r: j.r }, say = (s, col, size = .9, y = 1.14) => fx.word(s, G.px + .3, y, col, size), back = d => { G.base -= d; G.rush = .2; if (d > .05) fx.dust(G.px, 0, 4, .9, -1); }, lose = d => { out.d = Math.round(d * 10) / 10; G.me = Math.max(0, G.me - d / DUEL.hp * 100); };
    if (j.r === 'dodge') { if (this.ago(this.dodgeT) > .9) { this.dodgeT = G.t; G.dodged++; sfx.dodge(); say('Dodged!', GOLD); charge(8); arena.cheer(.25); } }
    else if (j.r === 'perfect') { this.perfectT = G.t; G.blocked++; G.perfects = (G.perfects || 0) + 1; sfx.perfect(); fx.block(at[0] + .05, at[1], '#fff'); say('Perfect block!', '#9cc0ff', .95, 1.16); hero.knock(.3); G.freeze = .05; G.shake = 9; charge(12); this.rival.dizzy = .9; this.rival.hero.knock(1.4, 1); }
    else if (j.r === 'block') {
      G.blocked++; this.wall = j.wall; this.wallT = G.t; sfx.block(); if (big) sfx.thud(); fx.block(at[0] + .05, at[1], '#5b93ff'); hero.knock(big ? 1.5 : .7); G.freeze = big ? .05 : .02; G.shake = big ? 14 : 7; charge(big ? 7 : 4); back(j.back); lose(j.d);
      if (j.broken) { out.g = true; this.wall = DUEL.wall; this.openT = G.dazed = G.t + DUEL.open; sfx.guardBreak(); say('Your guard is broken!', '#ff6b55', .9, 1.16); arena.cheer(.35); } else if (this.ago(this.blockT) > .7) { this.blockT = G.t; say('Blocked!', '#9cc0ff', big ? .95 : .8); }
    } else if (j.r === 'hit') {
      const C = this.chain.add(j.down === 'floor' ? '-' : b.how, G.real); this.row++; this.same = this.prev === b.how ? this.same + 1 : 1; this.prev = b.how; this.hitT = G.t; if (C) out.c = COMBOS.indexOf(C) + 1; lose(j.d + (C ? C.dmg * (b.S.combo || 1) : 0)); if (b.how === 'low') this.limpT = G.t + 2.4; const to = j.to;
      to === 'up' ? sfx.upper(1) : to === 'feet' ? sfx.sweep() : ['knee', 'head', 'elbow', 'hammer'].includes(b.how) ? sfx.crack() : 0; sfx.hurt(big); fx.hit(...at, big ? 1.7 : 1.1, -1, '#ff5a42'); if (b.high) fx.sweat(at[0] - .1, at[1] + .04, -1); arena.cheer(big ? .3 : .15); snd.cheer(big ? .3 : .15); G.freeze = big ? .07 : .04; G.shake = big ? 22 : 12; G.red = big ? .6 : .42; G.combo = 0; charge(4);
      if (j.down) { out.f = j.down; out.n = j.n; if (j.down === 'air') { this.air = j.n; out.a = j.away; hero.float(b.p, j.n, j.away); } else { this.floor = j.n; const R = hero.rag; R?.nudge('chest', -.3, .9); } }
      else if (to) { out.to = to; this.air = this.floor = 0; hero.toss(to); fx.word(to === 'up' ? 'Uppercut!' : to === 'feet' ? 'Swept!' : 'Knocked down!', at[0] + .1, to === 'feet' ? .6 : 1.05, '#ff6b55', .95); fx.dust(G.px, 0, 8, 1.3); fx.streaks(at[0], to === 'feet' ? 0 : at[1], -1, to !== 'feet'); }
      else { hero.knock(big ? 2.6 : 1.5, big ? 2.4 : 1.2); hero.hurt(big ? 1.5 : .9, part(b.how, b.high)); back(j.back); if (b.how === 'push') { say('Pushed!', '#ff6b55', .85, 1.1); fx.dust(G.px, 0, 6, 1, -1); } if (j.daze) { out.z = true; this.openT = G.dazed = G.t + 1; } }
    }
    out.hp = short(G.me); if (G.me > 0 && out.hp <= 0) out.hp = .1; bars(); this.tell(out); if (G.me <= 0) this.ko(true);
  }

  // ---------- before the fight. p: how your camera sees you
  setup(p) {
    const { $, say } = this.kit; $('s3').classList.toggle('yes', this.here); say(!p.ok ? p.say : !this.here ? this.words() : this.ready ? 'Waiting until your friend is ready…' : this.his.ready ? 'Your friend is ready. Punch to start!' : 'Punch when you are ready!');
  }
}
