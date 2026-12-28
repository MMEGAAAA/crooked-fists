// Every sound is made here in code; there are no audio files.
let ac, out, music, crowd, roar, noise, timer, step = 0, nextT = 0, bpm = 96, playing = false;
export let muted = false;

export function wake() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 6; lim.connect(ac.destination);
    out = ac.createGain(); out.gain.value = 0.9; out.connect(lim);
    music = ac.createGain(); music.gain.value = 0.2; music.connect(out);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // the crowd: a murmur that swells when something happens
    crowd = ac.createGain(); crowd.gain.value = 0; crowd.connect(out); roar = ac.createGain(); roar.gain.value = 0.05; roar.connect(crowd);
    for (const [f, q, v] of [[420, .9, 1], [980, 1.4, .55], [2300, 2, .14]]) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); s.buffer = noise; s.loop = true; s.playbackRate.value = .8 + q * .11; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = v; l.frequency.value = .23 * q + .4; lg.gain.value = v * .35; l.connect(lg).connect(g.gain); s.connect(b).connect(g).connect(roar); s.start(); l.start(); }
  }
  if (ac.state === 'suspended') ac.resume();
}
export function mute(v = !muted) { muted = v; if (out) out.gain.setTargetAtTime(v ? 0 : 0.9, ac.currentTime, 0.02); return muted; }

function tone(f0, f1, len, vol, type = 'sine', at = 0, to = out) {
  if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  o.connect(g).connect(to); o.start(t); o.stop(t + len + 0.02);
}
function hiss(f0, f1, len, vol, q = 1, type = 'bandpass', at = 0, to = out, attack = 0.002) {
  if (!ac) return; const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  s.connect(f).connect(g).connect(to); s.start(t, Math.random() * 0.8); s.stop(t + len + 0.02);
}
// The room is only heard while there is a fight on.
export function room(on) { if (crowd) crowd.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, 0.5); }
// a: 0.2 a murmur, 1 the whole hall
export function cheer(a = 0.5) {
  if (!ac) return; const t = ac.currentTime, g = roar.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0.05 + a * 0.42, t, 0.07); g.setTargetAtTime(0.05, t + 0.25 + a * 0.6, 0.45);
  for (let i = 0; i < a * 9; i++) { const at = Math.random() * .22, f = 170 + Math.random() * 260, len = .35 + Math.random() * .6 * a, o = ac.createOscillator(), b = ac.createBiquadFilter(), v = ac.createGain(), s = t + at; o.type = 'sawtooth'; o.frequency.setValueAtTime(f, s); o.frequency.linearRampToValueAtTime(f * (1.25 + Math.random() * .3), s + len * .35); o.frequency.linearRampToValueAtTime(f * .9, s + len); b.type = 'bandpass'; b.frequency.value = 620 + Math.random() * 700; b.Q.value = 3; v.gain.setValueAtTime(.0001, s); v.gain.linearRampToValueAtTime(.05, s + .07); v.gain.exponentialRampToValueAtTime(.0006, s + len); o.connect(b).connect(v).connect(crowd); o.start(s); o.stop(s + len + .05); }
}
export const sfx = {
  step: (v = 1) => { hiss(620, 220, 0.05, 0.13 * v, 0.8); tone(115, 58, 0.06, 0.16 * v); },
  rope: (p = 1) => { tone(98, 74, 0.4, 0.4 * p, 'triangle'); tone(196, 150, 0.28, 0.12 * p, 'sawtooth'); hiss(700, 300, 0.09, 0.25 * p); },
  fall: (p = 1) => { tone(92, 28, 0.36, 0.9 * p); hiss(520, 90, 0.26, 0.8 * p, 0.5, 'lowpass'); },
  full: () => [0, 7, 12].forEach((n, i) => tone(392 * 2 ** (n / 12), 392 * 2 ** (n / 12), 0.2, 0.16, 'triangle', i * 0.07)),
  power: () => { for (const [i, f] of [[0, 150], [1, 130], [2, 110], [3, 88], [4, 88]]) { const at = i < 4 ? i * 0.085 : 0.42; tone(f, f * .42, 0.22, i < 4 ? 0.75 : 1, 'sine', at); hiss(900, 260, 0.07, 0.4, 0.6, 'bandpass', at); } },
  heavyHit: () => { hiss(3400, 260, 0.2, 0.75, 0.5); tone(120, 26, 0.4, 0.9); },
  upper: p => { hiss(3000, 420, 0.09, 0.8, 0.7); tone(230, 40, 0.26, 1); tone(900, 240, 0.05, 0.4, 'square'); hiss(420, 3400, 0.42, 0.34 + p * .1, 1.1, 'bandpass', 0.06, out, 0.16); },
  sweep: () => { hiss(1700, 260, 0.2, 0.7, 0.8); tone(150, 48, 0.2, 0.8); tone(520, 170, 0.05, 0.3, 'square'); },
  crack: () => { tone(1150, 330, 0.05, 0.5, 'square'); hiss(2600, 700, 0.07, 0.8, 0.8); tone(190, 42, 0.24, 0.95); },
  whoosh: () => hiss(500, 2200, 0.13, 0.22, 1.2, 'bandpass', 0, out, 0.04),
  punch: p => { hiss(2600, 500, 0.07, 0.6 + p * 0.3, 0.7); tone(210 + p * 40, 48, 0.17, 0.85); hiss(5200, 3000, 0.025, 0.4); },
  kick: p => { hiss(1500, 200, 0.16, 0.8, 0.6); tone(150, 32, 0.32, 1); tone(420, 90, 0.07, 0.35, 'square'); },
  thud: () => { tone(260, 130, 0.08, 0.5, 'triangle'); hiss(900, 400, 0.05, 0.35); },
  block: () => { tone(330, 180, 0.12, 0.6, 'triangle'); hiss(1800, 700, 0.08, 0.5); tone(780, 700, 0.18, 0.12); },
  guardBreak: () => { hiss(4000, 600, 0.3, 0.6, 0.5); tone(500, 70, 0.3, 0.5, 'sawtooth'); },
  hurt: h => { tone(h ? 120 : 160, 35, h ? 0.4 : 0.25, 1); hiss(700, 150, 0.2, 0.8, 0.5); if (h) tone(1900, 1700, 0.9, 0.035); },
  slide: (v = 1) => { hiss(380, 1500, 0.2, 0.34 * v, 0.9, 'bandpass', 0, out, 0.03); tone(1250, 1750, 0.07, 0.05 * v, 'triangle', 0.02); tone(120, 62, 0.09, 0.22 * v, 'sine', 0.13); },
  dash: p => { hiss(700, 3000, 0.12, 0.35, 1.1, 'bandpass', 0, out, 0.05); hiss(2600, 420, 0.1, 0.75, 0.7, 'bandpass', 0.02); tone(235, 40, 0.24, 1, 'sine', 0.01); },
  push: () => { tone(150, 52, 0.2, 0.9); hiss(700, 240, 0.16, 0.7, 0.6); hiss(400, 1500, 0.25, 0.2, 1, 'bandpass', 0.05, out, 0.08); },
  combo: () => { [0, 5, 12].forEach((n, i) => tone(494 * 2 ** (n / 12), 494 * 2 ** (n / 12), 0.13, 0.2, 'triangle', i * 0.05)); hiss(4200, 1500, 0.12, 0.28, 0.8); },
  perfect: () => { for (const [m, q] of [[1, .24], [1.5, .16], [2.02, .12], [3.4, .06]]) tone(1180 * m, 1170 * m, 0.5, q, 'triangle'); hiss(5200, 2400, 0.07, 0.5); tone(260, 120, 0.1, 0.5, 'triangle'); },
  dodge: () => { hiss(900, 3800, 0.22, 0.35, 1.5, 'bandpass', 0, out, 0.08); tone(520, 1040, 0.16, 0.16, 'triangle', 0.05); },
  light: () => { tone(620, 640, 0.09, 0.22, 'triangle'); tone(830, 850, 0.1, 0.2, 'triangle', 0.09); },
  heavy: len => { tone(70, 190, len, 0.5, 'sawtooth'); tone(300, 290, 0.14, 0.2, 'square'); tone(300, 290, 0.14, 0.2, 'square', 0.17); },
  bell: (n = 1) => { for (let i = 0; i < n; i++) for (const [m, v] of [[1, 0.35], [2.76, 0.18], [5.4, 0.08]]) tone(620 * m, 612 * m, 1.1, v, 'sine', i * 0.24); },
  ko: () => { tone(110, 24, 1.3, 1); hiss(1400, 90, 0.9, 0.9, 0.4, 'lowpass'); },
  ready: () => { tone(440, 440, 0.1, 0.2, 'triangle'); tone(660, 660, 0.16, 0.2, 'triangle', 0.1); },
  win: () => [0, 4, 7, 12].forEach((n, i) => tone(330 * 2 ** (n / 12), 330 * 2 ** (n / 12), 0.35, 0.22, 'triangle', i * 0.11)),
  lose: () => [0, -3, -7].forEach((n, i) => tone(260 * 2 ** (n / 12), 255 * 2 ** (n / 12), 0.45, 0.22, 'triangle', i * 0.18))
};

// A dry drum and bass loop, a little faster for each opponent.
const KICKS = [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0, 0], SNARE = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1];
const BASS = [0, null, 0, null, null, 3, null, 0, null, null, 5, null, 6, 5, 3, null];
function tick() {
  while (nextT < ac.currentTime + 0.12) {
    const at = Math.max(0, nextT - ac.currentTime), i = step % 16, bar = Math.floor(step / 16) % 4;
    if (KICKS[i]) tone(130, 40, 0.2, 0.9, 'sine', at, music);
    if (SNARE[i]) hiss(1900, 1200, 0.13, 0.7, 0.6, 'bandpass', at, music);
    if (i % 2 === 0) hiss(8000, 7000, 0.035, 0.25, 0.8, 'highpass', at, music);
    if (BASS[i] !== null) { const f = 55 * 2 ** ((BASS[i] + (bar === 3 ? -2 : 0)) / 12); tone(f, f * 0.98, 0.17, 0.55, 'sawtooth', at, music); }
    step++; nextT += 60 / bpm / 4;
  }
}
export function startMusic(speed) {
  if (!ac) return; bpm = speed; if (playing) return;
  playing = true; step = 0; nextT = ac.currentTime + 0.06; timer = setInterval(tick, 40);
}
export function stopMusic() { playing = false; clearInterval(timer); }
