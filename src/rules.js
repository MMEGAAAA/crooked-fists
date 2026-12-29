// The rules of the fight: what each of your moves does, the fight styles, the combos, and how you do each move.

// reach: how near he must be, middle to middle. dmg: damage of a normal hit; how hard you really hit makes it less or a lot more, see weigh(). wall: how much of his guard it breaks.
// under: goes past his hands when he guards. daze: he sees stars. stop: ends the blow he is getting ready for. freeze, shake, zoom, big: how heavy it feels
export const MOVE = {
  straight: { reach: .86, dmg: 3.7, wall: 1, freeze: .042, shake: 6, zoom: .015 },
  hook: { reach: .85, dmg: 4.6, wall: 1, freeze: .055, shake: 9, zoom: .02 },
  upper: { reach: .86, dmg: 8.8, wall: 2, freeze: .13, shake: 18, zoom: .06, big: 1.5, sound: 'upper', say: 'Uppercut!', stop: true },
  body: { reach: .84, dmg: 6.3, wall: 1, under: true, freeze: .065, shake: 9, zoom: .025 },
  elbow: { reach: .70, dmg: 8.3, wall: 2, freeze: .11, shake: 16, zoom: .05, big: 1.3, sound: 'crack', say: 'Elbow!', stop: true },
  hammer: { reach: .86, dmg: 10.8, wall: 4, freeze: .14, shake: 21, zoom: .06, big: 1.5, sound: 'crack', say: 'Hammer!', daze: true, stop: true },
  rising: { reach: .88, dmg: 11.8, wall: 3, freeze: .15, shake: 21, zoom: .07, big: 1.7, sound: 'upper', say: 'Rising uppercut!', stop: true },
  dash: { reach: 1.10, dmg: 8.3, wall: 2, freeze: .09, shake: 14, zoom: .045, big: 1.25, sound: 'dash', say: 'Slide punch!', stop: true },
  flypunch: { reach: 1.15, dmg: 10.8, wall: 3, freeze: .13, shake: 19, zoom: .06, big: 1.55, sound: 'kick', say: 'Flying punch!', stop: true },
  push: { reach: .90, dmg: 2.5, wall: 9, freeze: .05, shake: 10, zoom: .02, sound: 'push', say: 'Push!', stop: true },
  throw: { reach: .66, dmg: 11.3, wall: 9, freeze: .12, shake: 20, zoom: .06, big: 1.5, sound: 'push', say: 'Throw!', stop: true },
  head: { reach: .70, dmg: 9.3, wall: 2, freeze: .13, shake: 19, zoom: .065, big: 1.4, sound: 'crack', say: 'Headbutt!', daze: true, stop: true },
  low: { reach: 1.04, dmg: 6.3, wall: 0, under: true, freeze: .075, shake: 11, zoom: .03, big: 1.1, sound: 'sweep', say: 'Low kick!' },
  front: { reach: 1.06, dmg: 9.8, wall: 3, freeze: .11, shake: 17, zoom: .055, big: 1.55, sound: 'kick', stop: true },
  high: { reach: 1.05, dmg: 11.2, wall: 2, freeze: .13, shake: 19, zoom: .06, big: 1.6, sound: 'kick', say: 'High kick!', stop: true },
  knee: { reach: .70, dmg: 10.8, wall: 3, freeze: .12, shake: 17, zoom: .06, big: 1.45, sound: 'crack', say: 'Knee!', stop: true },
  slidekick: { reach: 1.25, dmg: 8.3, wall: 0, under: true, freeze: .10, shake: 15, zoom: .045, big: 1.3, sound: 'sweep', say: 'Slide kick!', stop: true },
  flykick: { reach: 1.30, dmg: 14.2, wall: 4, freeze: .15, shake: 23, zoom: .07, big: 1.75, sound: 'kick', say: 'Flying kick!', stop: true }
};
MOVE.side = MOVE.front;
// How much a hit counts. p: how hard, from 0 to 1; .4 is your normal hit. A soft one does less than half the damage, one with all your strength almost three times as much
export const HARD = .7, weigh = (p, kick) => { const w = p < .4 ? .4 + p * 1.5 : 1 + (p - .4) * 2.85; return kick ? 1 + (w - 1) * .6 : w; };
export const DOWN = { upper: 'up', rising: 'up', low: 'feet', slidekick: 'feet', high: 'over', throw: 'over' };      // how a hit takes somebody off his feet
export const KICKS = ['low', 'front', 'side', 'high', 'knee', 'slidekick', 'flykick'];

// The name of a move. d: how far away he is. q: what you were doing when it began { air, slide, duck, low }
export function named(e, d, q = {}) {
  const k = e.kind; if (e.type === 'head') return 'head';
  if (e.type === 'kick') return q.air ? 'flykick' : q.slide && k !== 'high' ? 'slidekick' : k === 'knee' ? (d < .74 ? 'knee' : 'front') : k !== 'low' && k !== 'high' && d < .52 ? 'knee' : k;
  if (k === 'push') return d < .62 ? 'throw' : 'push';
  if (k === 'hammer') return k;
  if (q.air) return 'flypunch';
  if (k === 'upper') return q.duck ? 'rising' : q.slide && !(e.deep > .25) ? 'dash' : k;
  return q.slide ? 'dash' : k === 'hook' && d < .60 ? 'elbow' : q.low ? 'body' : k;
}

// Your way to fight. mul: makes some of your moves stronger. sweep: every low kick drops him. combo: combos hurt this much more. slide: how you go over the floor
export const STYLES = [
  { name: 'Boxing', line: 'Punches hit harder.', mul: { straight: 1.25, hook: 1.25, upper: 1.35, body: 1.35, dash: 1.2, rising: 1.2 }, slide: { dip: .03, lean: .03, stride: .07, len: .30 } },
  { name: 'Karate', line: 'Kicks hit harder. A low kick drops him.', mul: { low: 1.25, front: 1.25, high: 1.25, flypunch: 1.25 }, sweep: true, slide: { dip: .07, lean: .02, stride: .17, len: .40 } },
  { name: 'Street', line: 'Your head, hammer and hits on the floor are stronger.', mul: { head: 1.45, hammer: 1.35, hook: 1.15, down: 1.8, stomp: 1.8 }, slide: { dip: .05, lean: .15, stride: .09, len: .38 } },
  { name: 'Thai boxing', line: 'Knees and elbows hit much harder.', mul: { knee: 1.5, elbow: 1.6, low: 1.25, throw: 1.2 }, slide: { dip: .01, lean: -.03, stride: .13, len: .34 } },
  { name: 'Taekwondo', line: 'High and flying kicks hit much harder.', mul: { high: 1.4, flykick: 1.45, front: 1.15 }, slide: { dip: -.05, lean: .05, stride: .13, len: .34 } },
  { name: 'Kung fu', line: 'Combos hurt twice as much.', mul: { body: 1.2, hammer: 1.2, elbow: 1.2 }, combo: 2, slide: { dip: .12, lean: .05, stride: .19, len: .46 } },
  { name: 'Mixed', line: 'Throws, pushes and slides are stronger.', mul: { throw: 1.6, push: 2.5, slidekick: 1.45, dash: 1.35, down: 1.4, stomp: 1.4 }, slide: { dip: .10, lean: .17, stride: .12, len: .40 } }
];
STYLES.forEach(S => { if (S.mul.front) S.mul.side = S.mul.front; });

// Hits that follow each other quickly. Each hit is one letter, the newest is last. dmg: extra damage
const LETTER = { straight: 's', hook: 'h', upper: 'u', rising: 'u', body: 'b', elbow: 'e', hammer: 'm', dash: 'd', flypunch: 'f', head: 'x', low: 'l', slidekick: 'l', front: 'k', side: 'k', high: 'K', flykick: 'K', knee: 'n' };
export const COMBOS = [
  { re: /[shdb]{2}u$/, name: 'One, two, up!', dmg: 7 }, { re: /[shdb]{2}[kKl]$/, name: 'One, two, kick!', dmg: 7 }, { re: /bu$/, name: 'Body and chin!', dmg: 6 }, { re: /l[Kk]$/, name: 'Low and high!', dmg: 7 },
  { re: /[ne][nex]$|x[ne]$/, name: 'Close fight!', dmg: 7 }, { re: /um$/, name: 'Up and down!', dmg: 8 }, { re: /[shb]{5}$/, name: 'Fast hands!', dmg: 5 }
];
export class Chain {
  constructor() { this.clear(); }
  clear() { this.s = ''; this.t = -9; }
  // gives the combo that this hit completes
  add(how, t) { if (t - this.t > 1.25) this.s = ''; this.t = t; this.s = (this.s + (LETTER[how] || '-')).slice(-6); const c = COMBOS.find(q => q.re.test(this.s)); if (c) this.s = ''; return c; }
}

// ---------- two people against each other
// hp: how much damage somebody can take. wall: what his guard holds before it breaks. open: seconds without a guard after that. safe: seconds after getting up in which nothing throws him again
// air, floor: so many hits count while he flies, and while he lies there. block, perfect, dodge: his hands were up this short ago, came up this short ago, he got out of the way this short ago
export const DUEL = { hp: 170, wall: 8, open: 1.3, safe: 2, air: 4, floor: 2, block: .2, perfect: .3, dodge: .22 };
const HEAD = ['duck', 'left', 'right', 'back', 'dash'], BODY = ['left', 'right', 'back', 'dash'], LEGS = ['air', 'back', 'dash'], AWAY = { upper: BODY, rising: BODY, hammer: BODY, body: BODY, front: BODY, side: BODY, knee: BODY, push: BODY, throw: BODY, low: LEGS, slidekick: LEGS };      // what gets you away from which move
// What a blow does to the one it reaches. His own computer decides it, so his own hands and his own steps always count.
// b: the blow { how, p: how hard, 0 to 1, kick, high: at the head, hot: full power, S: the style of the one who hits }
// s: the one who is hit { did: { duck, left...: seconds since he did it }, block, up: seconds since his hands were up, and since they came up, rest: since his last perfect block, gap, hp: 0 to 100, wall, open, safe, limp, down: 'air' or 'floor' when he is off his feet, n: hits since then, same, run: how often this move came in a row, and how many hits }
export function judge(b, s) {
  const how = b.how, p = b.p, M = MOVE[how] || MOVE.straight, S = b.S || STYLES[0], force = weigh(p, b.kick), shove = how === 'push' || how === 'throw', hot = b.hot ? 1.5 : 1;
  if (s.down) {
    const air = s.down === 'air', n = s.n + 1, most = air ? DUEL.air : DUEL.floor; if (n > most) return { r: 'gone' };
    return { r: 'hit', down: s.down, n, away: air && n === most, d: (air ? b.kick ? 8.2 : 6.2 : b.kick ? 4.8 : 3.8) * force * Math.max(.3, 1 - (n - 1) * .22) * hot * (S.mul[air ? how : b.kick ? 'stomp' : 'down'] || 1), to: '', back: 0 };
  }
  const way = (AWAY[how] || (b.high ? HEAD : BODY)).find(k => s.did[k] < DUEL.dodge); if (way) return { r: 'dodge', way };
  if (s.gap > M.reach + .45) return { r: 'gone' };                              // he had left before it came
  const up = s.block < DUEL.block && !s.open;
  if (up && !M.under && !shove) {
    if (s.up < DUEL.perfect && s.rest > 1.5) return { r: 'perfect' };
    const wall = s.wall - (b.hot ? 3 : M.wall) * (p > HARD ? 2 : 1); return { r: 'block', d: M.dmg * force * (M.big ? .16 : .08), wall, broken: wall <= 0, back: M.big ? .10 : .03 };
  }
  const tired = (M.big ? Math.max(.5, 1 - Math.max(0, (s.same || 0) - 2) * .17) : 1) * Math.min(1, Math.max(.5, 1 - Math.max(0, (s.run || 0) - 4) * .05) + Math.max(0, p - .4));      // the same big move again and again gets weaker, and so does a long flurry of soft punches
  const d = M.dmg * force * (S.mul[how] || 1) * hot * tired * (s.open ? 1.35 : 1) * (s.safe ? .6 : 1), half = s.hp > 50 && s.hp - d / DUEL.hp * 100 <= 50, easy = s.open || b.hot;
  const flat = ['upper', 'rising', 'throw', 'slidekick', 'flykick'].includes(how) || how === 'low' && (s.limp || easy || p > .85 || S.sweep) || how === 'high' && (easy || p > .55) || how === 'flypunch' && (easy || p > .5) || how === 'hook' && p > .9 || (how === 'front' || how === 'side') && (b.hot || s.open && p > .55) || half && !shove && (M.big || s.open || p > .55);
  return { r: 'hit', d, to: flat && !s.safe ? DOWN[how] || 'back' : '', daze: !!M.daze && !s.safe || up && shove, back: how === 'push' ? .36 : M.big ? .09 : .025 };
}

// Practice: every move, and how you do it in front of the camera and on the keyboard. side: turn to him first
export const LEARN = [
  { id: 'block', name: 'Block', how: 'Both fists up in front of your face.', key: 'Space' },
  { id: 'straight', name: 'Punch', how: 'Punch straight at him.', key: 'J' }, { id: 'hook', name: 'Hook', how: 'Swing your fist in from the side.', key: 'J' }, { id: 'upper', name: 'Uppercut', how: 'Punch from down to up.', key: 'I' },
  { id: 'body', name: 'Body punch', how: 'Go down a little and punch low.', key: '↓ + J' }, { id: 'rising', name: 'Rising uppercut', how: 'Duck, then punch up as you stand.', key: '↓ then I' }, { id: 'hammer', name: 'Hammer', how: 'Fist high over your head, then hit down.', key: 'Y' },
  { id: 'dash', name: 'Slide punch', how: 'One quick step to him, and punch.', key: 'Shift then J' }, { id: 'flypunch', name: 'Flying punch', how: 'Jump and punch.', key: '↑ then J' }, { id: 'elbow', name: 'Elbow', how: 'Stand very close and swing your arm.', key: '→ then J' },
  { id: 'front', name: 'Kick', how: 'Kick him in the belly.', key: 'L', legs: true }, { id: 'low', name: 'Low kick', how: 'Swing your foot across, near the floor.', key: 'N', legs: true }, { id: 'high', name: 'High kick', how: 'Kick as high as you can.', key: 'O', legs: true },
  { id: 'knee', name: 'Knee', how: 'Stand very close and lift your knee fast.', key: '→ then G', legs: true }, { id: 'slidekick', name: 'Slide kick', how: 'One quick step to him, and kick low.', key: 'Shift then N', legs: true }, { id: 'flykick', name: 'Flying kick', how: 'Jump and kick.', key: '↑ then L', legs: true },
  { id: 'push', name: 'Push', how: 'Push with both hands at once.', key: 'F' }, { id: 'throw', name: 'Throw', how: 'Stand very close and push with both hands.', key: '→ then F' }, { id: 'head', name: 'Headbutt', how: 'Turn to him, stand very close, head to the front.', key: '→ then H' }
];
