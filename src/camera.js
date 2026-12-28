// Webcam. Every picture goes straight to the body tracker in the background (eyes.js) and is dropped there. Nothing is recorded or sent.
const clock = () => performance.now();
// which way of looking suited this computer. After two days it is tried out again
const past = { get() { try { const [w, t] = (localStorage.getItem('sf-eyes') || '').split(' '); return Date.now() - t < 1.7e8 ? w : ''; } catch { return ''; } }, set(w) { try { localStorage.setItem('sf-eyes', `${w} ${Date.now()}`); } catch { /* private window */ } } };

export class Camera {
  constructor(onPose) {
    this.onPose = onPose; this.on = false; this.wantCut = false; this.light = 120; this.fps = 30; this.ms = 0; this.n = 0; this.kind = this.how = ''; this.frame = this.pic = null; this.box = this.here = null;
    const v = this.video = document.createElement('video'); v.muted = true; v.playsInline = true;
  }
  // a dark room makes the camera slow and the picture blurry: fast punches get lost
  get dark() { return this.n > 60 && (this.light < 60 || this.fps < 21 && this.light < 95 && !(this.ms > 28)); }
  // too few pictures a second although there is enough light: other programs keep the computer busy. Quick moves can fall between two pictures
  get busy() { return this.n > 60 && !this.dark && this.fps < 17; }
  get cut() { return this.wantCut ? this.pic : null; }

  async start(cut) {
    if (this.on) return this.setCut(cut);
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no camera'), { name: 'NotFoundError' });
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60, min: 15 } }
    });
    // Some cameras zoom and turn after you. Then a step looks like no step, so switch that off where the browser can
    const tr = this.stream.getVideoTracks()[0]; try { if (tr?.getCapabilities?.().faceFraming?.includes(false)) await tr.applyConstraints({ faceFraming: false }); } catch { /* it stays on */ }
    this.wantCut = !!cut; this.pic = null;
    try { await this.wake(); } catch (e) { this.stop(); throw Object.assign(new Error('model'), { name: 'ModelError', cause: e }); }
    this.on = true; this.n = 0; this.last = this.skew = undefined; this.heard = clock() + 9000; this.again = this.calm = 0;       // the first picture may take long
    if (!this.direct()) await this.bySight();
    clearInterval(this.guard); this.guard = setInterval(() => this.check(), 1000);
    for (const t of this.stream.getVideoTracks()) t.onended = () => { this.stop(); this.onLost?.(); };
  }

  // The tracker works in the background. Browsers that cannot do that get it in the page.
  // The helper is started from a line made here, not from its file: only then the page's lock against other servers (top of index.html) holds for it too
  async wake(inPage) {
    if (!inPage && !this.here && window.Worker && window.OffscreenCanvas) {
      try { if (!this.box) { const w = this.box = new Worker(this.boot = this.boot || URL.createObjectURL(new Blob([`importScripts(${JSON.stringify(new URL('eyes.js', import.meta.url).href)})`], { type: 'text/javascript' }))); w.onmessage = e => this.hear(e.data); w.onerror = e => { e.preventDefault?.(); this.fail?.(new Error(e.message || 'helper')); }; } this.kind = ''; await this.ask({ type: 'load', cut: this.wantCut, way: past.get() }); return; }
      catch (e) { console.warn('background helper:', e.message); this.box?.terminate(); this.box = null; }
    }
    if (!this.here) { const { Tracker } = await import('./tracker.js'); this.here = new Tracker(); } await this.here.load(this.wantCut, past.get());
  }
  ask(m) { return new Promise((ok, no) => { this.ok = ok; this.fail = no; this.box.postMessage(m); }); }
  hear(m) {
    if (m.type === 'pose') { const s = clock() - m.now; this.skew = this.skew === undefined || Math.abs(s - this.skew) > 400 ? s : Math.min(s, this.skew + .02); this.take(m, this.skew); }     // the helper's clock starts later than ours
    else if (m.type === 'free') this.sent = false; else if (m.type === 'ready') { this.kind = m.kind; this.how = m.how; this.ok?.(); }
    else if (m.type === 'swap') this.heard = clock() + 6000; else if (m.type === 'blind') { if (this.on) { console.warn('camera pictures:', m.why); this.retap(); } } else if (m.type === 'error') { console.warn('tracking:', m.at, m.why); if (m.at === 'load') this.fail?.(new Error(m.why)); }
  }

  // Chrome can hand over every camera picture the moment it arrives, without the page: sooner than waiting for the screen, and it goes on when the browser saves battery and draws half as often
  direct() {
    const tr = this.stream?.getVideoTracks()[0]; if (!this.box || !window.MediaStreamTrackProcessor || !tr) return false; this.loop = (this.loop || 0) + 1;
    try { this.tap = new MediaStreamTrackProcessor({ track: tr, maxBufferSize: 1 }); const s = this.tap.readable; this.box.postMessage({ type: 'stream', stream: s }, [s]); return true; } catch (e) { console.warn('camera pictures:', e.message); this.tap = null; return false; }
  }
  async bySight() { this.tap = null; this.sent = false; this.video.srcObject = this.stream; await this.video.play(); this.next(this.loop = (this.loop || 0) + 1); }
  next(me) {
    if (!this.on || this.tap || me !== this.loop) return; const v = this.video, go = () => { if (me !== this.loop) return; this.read().catch(e => { if (!this.told) { this.told = true; console.warn('tracking:', e); } }).then(rest => rest ? setTimeout(() => this.next(me), rest) : this.next(me)); };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(go); else requestAnimationFrame(go);
  }
  async read() {
    const v = this.video, t = clock(); if (!this.on || !v.videoWidth || !v.requestVideoFrameCallback && v.currentTime === this.was) return 0; this.was = v.currentTime;
    if (this.here) { const r = await this.here.take(v, v.videoWidth, v.videoHeight, t); this.take(r, 0); return r && r.ms > 14 ? r.ms * .6 : 0; }      // the page needs time to draw as well
    if (this.sent && t - this.sentAt < 3000) return 0; this.sent = true; this.sentAt = t; const pic = await createImageBitmap(v); this.box.postMessage({ type: 'picture', pic, age: clock() - t }, [pic]); return 0;
  }
  check() { const tr = this.stream?.getVideoTracks()[0]; if (this.on && !document.hidden && tr?.readyState === 'live' && !tr.muted && clock() - this.heard > 3500) this.retap(); }
  // The pictures stopped although the camera is on: first a new tap, then a new helper, then the way over the video, at last the tracker in the page
  async retap() {
    const n = ++this.again; this.heard = clock(); if (n === 1 && this.tap && this.direct()) return; this.heard += 9000; console.warn('tracking: start again', n);
    this.box?.terminate(); this.box = this.tap = null; try { await this.wake(n > 3); if (this.on && (n > 2 || !this.direct())) await this.bySight(); } catch (e) { console.warn('tracking:', e.message); }
  }

  take(r, skew) {
    if (!r) return; if (!this.on) { r.view?.close?.(); r.cut?.close?.(); return; }
    const now = this.heard = clock(); if (this.last) this.fps += (1000 / Math.max(1, now - this.last) - this.fps) * .05; this.last = now; this.ms = this.ms ? this.ms + (r.ms - this.ms) * .1 : r.ms; this.light = r.light; this.kind = r.kind; this.how = r.how; if (r.lm) this.n++; if (this.again && ++this.calm > 200) this.again = this.calm = 0; if (r.way && r.way !== this.way) past.set(this.way = r.way);
    if (this.frame !== r.view) { this.frame?.close?.(); this.frame = r.view; } if (r.cut && this.pic !== r.cut) { this.pic?.close?.(); this.pic = r.cut; }
    this.onPose(r.lm, r.world, r.aspect, (r.at + skew) / 1000);
  }
  // Switch the cut-out on or off while playing
  setCut(cut) { if (this.wantCut === !!cut) return; this.wantCut = !!cut; if (!cut) { this.pic?.close?.(); this.pic = null; } if (this.box) this.box.postMessage({ type: 'cut', on: !!cut }); else this.here?.setCut(cut); }
  // The drawing stutters: the tracker should leave the graphics chip alone
  strain() { if (this.box) this.box.postMessage({ type: 'strain' }); else this.here?.ease(); }

  stop() {
    this.on = false; clearInterval(this.guard); this.box?.postMessage({ type: 'stop' }); this.here?.rest(); this.tap = null; this.stream?.getTracks().forEach(t => t.stop()); this.video.srcObject = null;
    this.frame?.close?.(); this.pic?.close?.(); this.frame = this.pic = null;
  }
}
