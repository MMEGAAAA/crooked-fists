// Webcam + body model. Pictures are read, turned into points and dropped. Nothing is recorded or sent.
import { PoseLandmarker, FilesetResolver } from '../vendor/vision_bundle.js';
import { Cutter } from './cutout.js';

let files, model, kind = '', masks = false, stage;
// The program of the body tracker lies here zipped, so there is less to load. The browser unpacks it
async function unpack(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); let b = await r.arrayBuffer(); const [x, y] = new Uint8Array(b, 0, 2);
  if (x === 31 && y === 139) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return URL.createObjectURL(new Blob([b], { type: 'application/wasm' }));
}
async function load(which, withMask) {
  if (!files) { const f = await FilesetResolver.forVisionTasks('vendor/wasm'); f.wasmBinaryPath = await unpack('vendor/wasm/vision_wasm_internal.wasm.gz'); files = f; }
  const make = delegate => { stage = document.createElement('canvas'); return PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: `vendor/${which}.task`, delegate }, canvas: stage, runningMode: 'VIDEO', numPoses: 1, outputSegmentationMasks: withMask,
    minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5
  }); };
  let m; try { m = await make('GPU'); } catch { m = await make('CPU'); }
  kind = which; masks = withMask; return m;
}

export class Camera {
  constructor(onPose) {
    this.onPose = onPose; this.on = false; this.cost = []; this.wantCut = false; this.cutter = null; this.light = 120; this.fps = 30;
    const v = this.video = document.createElement('video'); v.muted = true; v.playsInline = true;
    this.frame = document.createElement('canvas'); this.f = this.frame.getContext('2d', { alpha: false });
  }
  get kind() { return kind; }
  // a dark room makes the camera slow and the picture blurry: fast punches get lost
  get dark() { return this.n > 60 && (this.light < 60 || this.fps < 21 && this.light < 95 && !(this.ms > 28)); }
  // too few pictures a second although there is enough light: other programs keep the computer busy. Quick moves can fall between two pictures
  get busy() { return this.n > 60 && !this.dark && this.fps < 17; }
  get cut() { return this.wantCut && this.cutter?.ready ? this.cutter.out : null; }

  async start(cut) {
    if (this.on) return this.setCut(cut);
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no camera'), { name: 'NotFoundError' });
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60, min: 15 } }
    });
    // Some cameras zoom and turn after you. Then a step looks like no step, so switch that off where the browser can
    const tr0 = this.stream.getVideoTracks()[0]; try { if (tr0?.getCapabilities?.().faceFraming?.includes(false)) await tr0.applyConstraints({ faceFraming: false }); } catch { /* it stays on */ }
    this.video.srcObject = this.stream;
    await this.video.play();
    this.wantCut = cut;
    try { if (!model || masks !== cut) { model?.close(); model = null; this.cutter = null; model = await load(kind || 'full', cut); } }
    catch (e) { this.stop(); throw Object.assign(new Error('model'), { name: 'ModelError', cause: e }); }
    this.on = true; this.ts = 0; this.n = 0; this.lag = undefined; if (!await this.direct()) this.next();
    for (const tr of this.stream.getVideoTracks()) tr.onended = () => { this.stop(); this.onLost?.(); };
  }
  // Switch the cut-out on or off while playing.
  async setCut(cut) {
    this.wantCut = cut; if (masks === cut || this.swapping) return; this.swapping = true;
    try { const old = model; model = await load(kind || 'full', cut); this.cutter = null; old?.close(); } finally { this.swapping = false; }
  }
  // Chrome can hand over every camera picture the moment it arrives. That is sooner than waiting for the screen, and it goes on when the browser saves battery and draws half as often.
  async direct() {
    const tr = this.stream.getVideoTracks()[0]; if (!window.MediaStreamTrackProcessor || !tr) return false;
    try { this.reader = new MediaStreamTrackProcessor({ track: tr, maxBufferSize: 1 }).readable.getReader(); } catch { return false; }
    const run = async () => { while (this.on) { const { value, done } = await this.reader.read(); if (done) break; if (!value) continue; try { if (this.on && !this.swapping && model) this.take(value, value.displayWidth, value.displayHeight, value.timestamp / 1000); } finally { value.close(); } } }; run().catch(e => { if (this.on) { console.warn('camera pictures:', e.message); this.reader = null; this.next(); } }); return true;
  }
  next() {
    if (!this.on) return;
    const go = () => { if (this.on) { this.read(); this.next(); } };
    if (this.video.requestVideoFrameCallback) this.video.requestVideoFrameCallback(go); else requestAnimationFrame(go);
  }
  read() {
    const v = this.video; if (!v.videoWidth || this.swapping || !model) return;
    if (!v.requestVideoFrameCallback && v.currentTime === this.was) return;
    this.was = v.currentTime; this.take(v, v.videoWidth, v.videoHeight);
  }
  // shot: when the camera took the picture. Its own clock is steadier than ours, so speeds come out right
  take(v, vw, vh, shot) {
    const now = performance.now(), late = shot === undefined ? 0 : now - shot; if (shot !== undefined) { this.lag = this.lag === undefined || Math.abs(late - this.lag) > 400 ? late : Math.min(late, this.lag + .05); } const at = shot === undefined ? now : shot + this.lag, last = this.ts; this.ts = Math.max(this.ts + 1, Math.round(now)); if (last) this.fps += (1000 / (this.ts - last) - this.fps) * .05;
    // One still copy, so the points and the cut-out come from the same moment. Dark rooms get a little help.
    const k = Math.min(1, 1280 / vw), W = Math.round(vw * k), H = Math.round(vh * k), F = this.frame; if (F.width !== W || F.height !== H) { F.width = W; F.height = H; }
    this.f.filter = this.light < 75 ? `brightness(${Math.min(1.9, 105 / Math.max(40, this.light)).toFixed(2)}) contrast(1.06)` : 'none'; this.f.drawImage(v, 0, 0, W, H);
    try {
      model.detectForVideo(F, this.ts, r => {
        const lm = r.landmarks[0] || null, world = r.worldLandmarks[0] || null;
        if (lm && this.n++ % 45 === 0) { this.light = (this.cutter ? this.cutter.look(F, lm) : this.dim(F)) / (this.light < 75 ? 1.4 : 1); }
        if (this.wantCut && lm && r.segmentationMasks?.[0]) { this.cutter = this.cutter || new Cutter(stage.getContext('webgl2')); const u = Math.hypot((lm[11].y + lm[12].y - lm[23].y - lm[24].y) / 2, (lm[11].x + lm[12].x - lm[23].x - lm[24].x) / 2 * W / H); this.cutter.cut(F, r.segmentationMasks[0], Math.max(.08, Math.min(.5, u))); this.cutter.ready = true; }
        this.cost.push(performance.now() - now); if (this.cost.length === 60) this.judge();
        this.onPose(lm, world, W / H, at / 1000);
      });
    } catch (e) { if (!this.told) { this.told = true; console.warn('tracking:', e); } }
  }
  dim(F) { const t = this.small = this.small || Object.assign(document.createElement('canvas'), { width: 32, height: 18 }), c = this.sc = this.sc || t.getContext('2d', { willReadFrequently: true }); c.drawImage(F, 0, 0, 32, 18); const d = c.getImageData(0, 0, 32, 18).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * .3 + d[i + 1] * .6 + d[i + 2] * .1; return s / 576; }

  // Slow computer: change to the smaller, faster model once.
  async judge() {
    const mid = this.cost.sort((a, b) => a - b)[30]; this.cost = []; this.ms = mid; this.slow = mid > 28 ? (this.slow || 0) + 1 : 0;
    if (this.slow > 1 && kind === 'full' && !this.swapping) {                 // slow for a few seconds, not just one hiccup
      this.swapping = true;
      try { const m = await load('lite', masks); model.close(); model = m; this.cutter = null; } catch { /* keep the one that works */ }
      this.swapping = false;
    }
  }
  stop() { this.on = false; this.reader?.cancel().catch(() => 0); this.reader = null; this.stream?.getTracks().forEach(t => t.stop()); this.video.srcObject = null; }
}
