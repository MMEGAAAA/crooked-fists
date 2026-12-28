// Turns camera pictures into body points, on this computer only. A picture is read once and dropped; nothing is recorded or sent.
// Runs in the background helper (eyes.js), or in the page itself where a browser cannot do that.
import { PoseLandmarker, FilesetResolver } from '../vendor/vision_bundle.js';
import { Cutter, SoftCutter, sheet } from './cutout.js';

const V = new URL('../vendor/', import.meta.url).href;
// The ways to look, from exact to light: model, who computes, how wide the picture is. A graphics chip does the exact model in about 10 ms.
// Without one the processor is five times quicker than a pretend chip, and a weak chip is better kept free for the drawing.
const WAYS = { exact: ['full', 'GPU', 1280], light: ['lite', 'CPU', 640], chip: ['lite', 'GPU', 960], solid: ['full', 'CPU', 640] };
const mid = a => [...a].sort((x, y) => x - y)[a.length >> 1];

let files;
// The program of the body model lies here zipped, so there is less to load. The browser unpacks it
async function unpack(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); let b = await r.arrayBuffer(); const [x, y] = new Uint8Array(b, 0, 2);
  if (x === 31 && y === 139) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return URL.createObjectURL(new Blob([b], { type: 'application/wasm' }));
}
async function program() { if (!files) { const f = await FilesetResolver.forVisionTasks(V + 'wasm'); f.wasmBinaryPath = await unpack(V + 'wasm/vision_wasm_internal.wasm.gz'); files = f; } return files; }

// What draws here? 0: a pretend chip, the processor does its work and is slow at it. 1: a small chip that has enough to do with the drawing. 2: a good one, or one we do not know. null: no 3D graphics at all
function chip() {
  try {
    const g = sheet(1, 1).getContext('webgl2'); if (!g) return null; const e = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext();
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(n) ? 0 : /\bU?HD Graphics|\bGMA\b|Mali|PowerVR|Adreno[^0-9]*[1-6]\d\d\b/i.test(n) ? 1 : 2;
  } catch { return null; }
}

export class Tracker {
  constructor() { this.model = null; this.way = ''; this.tried = {}; this.cost = []; this.n = 0; this.light = 120; this.want = false; this.frame = sheet(16, 9); this.small = sheet(480, 270); this.sc = this.small.getContext('2d', { alpha: false }); }
  get kind() { return WAYS[this.way]?.[0] || ''; }
  get how() { return WAYS[this.way]?.[1] || ''; }

  // way: what worked best here the last time
  async load(cut, way) {
    this.want = !!cut; if (this.model && this.masks === this.want) return;
    if (!this.way) { this.chip = chip(); if (this.chip === null) throw new Error('graphics off'); }
    const w = this.way || (WAYS[way] ? way : this.chip > 1 ? 'exact' : 'light'); try { await this.take_up(w); } catch (e) { if (w === 'light') throw e; await this.take_up('light'); }
  }
  async take_up(way, data) {
    const [kind, how] = WAYS[way], stage = sheet(1, 1), masks = this.want; this.swapping = true;
    try {
      const m = await PoseLandmarker.createFromOptions(await program(), { baseOptions: { ...(data ? { modelAssetBuffer: data } : { modelAssetPath: `${V}${kind}.task` }), delegate: how }, canvas: stage, runningMode: 'VIDEO', numPoses: 1, outputSegmentationMasks: masks, minPoseDetectionConfidence: .5, minPosePresenceConfidence: .5, minTrackingConfidence: .5 });
      this.model?.close(); this.model = m; this.stage = stage; this.way = way; this.masks = masks; this.cutter = null; this.cost = []; this.warm = 4; this.ts = 0; this.slow = 0;
      const F = this.frame; this.frame = sheet(F.width, F.height); this.f = this.frame.getContext('2d', { alpha: false, willReadFrequently: how === 'CPU' });
    } finally { this.swapping = false; }
  }
  setCut(on) { this.want = !!on; }                                // the next picture sees to it
  rest() { this.cost = []; this.n = 0; }

  // One picture. now: our clock; shot: the camera's own clock, which is steadier, so speeds come out right
  async take(v, vw, vh, now, shot) {
    if (!this.model || this.swapping || !vw) return null; if (this.due) await this.turn(); if (this.masks !== this.want) await this.take_up(this.way); const t0 = performance.now(), late = shot === undefined ? 0 : now - shot; if (shot !== undefined) this.lag = this.lag === undefined || Math.abs(late - this.lag) > 400 ? late : Math.min(late, this.lag + .05); const at = shot === undefined ? now : shot + this.lag;
    // One still copy, so the points and the cut-out come from the same moment. Dark rooms get a little help
    const k = Math.min(1, WAYS[this.way][2] / vw), W = Math.round(vw * k), H = Math.round(vh * k), F = this.frame; if (F.width !== W || F.height !== H) { F.width = W; F.height = H; }
    this.f.filter = this.light < 75 ? `brightness(${Math.min(1.9, 105 / Math.max(40, this.light)).toFixed(2)}) contrast(1.06)` : 'none'; this.f.drawImage(v, 0, 0, W, H);
    this.ts = Math.max((this.ts || 0) + 1, Math.round(now)); let out = null;
    this.model.detectForVideo(F, this.ts, r => {
      const lm = r.landmarks[0] || null, world = r.worldLandmarks[0] || null, mask = this.want && lm && r.segmentationMasks?.[0]; let cut = null;
      if (lm && this.n++ % 45 === 0) { const q = this.look(F, lm); this.light = q.light / (this.light < 75 ? 1.4 : 1); this.green = q.green; }
      if (mask) { const C = this.cutter = this.cutter || (this.how === 'CPU' ? new SoftCutter() : new Cutter(this.stage.getContext('webgl2'))), u = Math.hypot((lm[11].y + lm[12].y - lm[23].y - lm[24].y) / 2, (lm[11].x + lm[12].x - lm[23].x - lm[24].x) / 2 * W / H); C.green = this.green; cut = C.cut(F, mask, Math.max(.08, Math.min(.5, u))); }
      out = { lm, world, aspect: W / H, at, cut };
    });
    if (!out) return null; const ms = performance.now() - t0; this.sc.drawImage(F, 0, 0, this.small.width, this.small.height); out.view = this.small.transferToImageBitmap ? this.small.transferToImageBitmap() : this.small;
    Object.assign(out, { ms, light: this.light, kind: this.kind, how: this.how, way: this.known && !this.coming ? this.way : '' }); if (out.lm) { this.cost.push(ms); this.judge(); } return out;
  }

  // Too slow for the camera? Then change to a lighter way of looking: soon after the start, or later when it gets slow. Every way is tried once at most, and the best one stays
  judge() {
    const c = this.cost, first = !this.known; if (this.coming) { this.cost = []; return; } if (this.warm > 0) { this.warm--; c.pop(); return; } if (c.length < (first ? 14 : 45) && !(first && c.length > 4 && Math.min(...c) > 60)) return;
    const m = mid(c); this.cost = []; this.known = true; this.tried[this.way] = this.ms = m; this.slow = m > 34 ? this.slow + 1 : 0;
    if (this.way === 'light' && !this.chip && !this.tried.solid && m < 13) return this.change('solid');          // no graphics chip but a strong processor: it can do the exact model
    if (this.slow > (first ? 0 : 1)) this.ease();
  }
  // Too slow, or the drawing stutters because both share a weak graphics chip
  ease() {
    if (this.swapping || this.coming || !this.model) return; const T = this.tried, w = this.way; T[w] = this.ms || T[w] || 99;
    const to = w === 'light' ? this.chip && !T.chip && T.light > 45 ? 'chip' : '' : w === 'chip' && !(T.light < T.chip * 1.3) ? '' : 'light'; if (to && !(T[to] > 900)) this.change(to);
  }
  // The other model is fetched while this one goes on looking; the next picture then makes the change
  async change(way) { this.coming = way; try { const r = await fetch(`${V}${WAYS[way][0]}.task`); if (!r.ok) throw new Error(String(r.status)); this.due = [way, new Uint8Array(await r.arrayBuffer())]; } catch (e) { console.warn('body model:', e?.message || e); this.tried[way] = 999; this.coming = null; } }
  async turn() { const [way, data] = this.due; this.due = null; this.onswap?.(way); try { await this.take_up(way, data); this.known = false; } catch (e) { console.warn('body model:', e?.message || e); this.tried[way] = 999; } this.coming = null; }

  // How bright is it, and is there a green cloth behind the player? Looks at a tiny copy of the picture now and then
  look(F, lm) {
    const t = this.tiny = this.tiny || sheet(48, 27), c = this.tc = this.tc || t.getContext('2d', { willReadFrequently: true }); c.drawImage(F, 0, 0, 48, 27); const d = c.getImageData(0, 0, 48, 27).data; let n = 0, g = 0, sum = 0; const x0 = Math.min(...lm.map(p => p.x)) - .06, x1 = Math.max(...lm.map(p => p.x)) + .06;
    for (let y = 0; y < 24; y++) for (let x = 0; x < 48; x++) { const i = (y * 48 + x) * 4, u = (x + .5) / 48; sum += d[i] * .3 + d[i + 1] * .6 + d[i + 2] * .1; if (u > x0 && u < x1) continue; n++; if (d[i + 1] > 60 && d[i + 1] > Math.max(d[i], d[i + 2]) * 1.35) g++; }
    return { green: n > 60 && g / n > .55, light: sum / (48 * 24) };
  }
}
