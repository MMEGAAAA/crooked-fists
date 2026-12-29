// The line between two players. The two browsers talk to each other directly. A free meeting service (PeerJS) only brings them together:
// it passes on where each computer can be reached. It never gets anything of the fight.
export const MEET = { url: 'wss://0.peerjs.com/peerjs?key=peerjs', beat: 8000 };       // an object, so that tests can use a service of their own
// Tells a computer how it looks from outside its home network. Without it, only two computers in the same home find each other
const ICE = [{ urls: 'stun:stun.cloudflare.com:3478' }];
const ROOM = 'crooked-fists-', LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';
const word = n => [...crypto.getRandomValues(new Uint8Array(n))].map(q => LETTERS[q % LETTERS.length]).join('');
export const CODE = /^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/, newCode = () => [4, 4, 4].map(word).join('-');       // nobody can guess it: there are 700 thousand million million of them
export const possible = () => typeof RTCPeerConnection === 'function' && typeof WebSocket === 'function';

// What the line is doing (state): 'calling' the meeting service, 'waiting' for a friend, 'absent' the friend who invited you is not there, 'joining', 'open', 'lost' it was open, and tries again,
// 'offline' the meeting service does not answer, 'blocked' the two computers cannot reach each other, 'busy' somebody else is in this fight already
export class Line {
  // host: waits in the room. The other one comes in. who: stays the same when you reload the page, so you get your place back. on: { state, hear, pour }
  constructor(host, code, who, on) {
    Object.assign(this, { host, on, who, state: '', far: host ? null : ROOM + code, id: host ? ROOM + code : `${ROOM}guest-${word(14)}`, token: host ? who : word(10), over: false, tries: 0, fails: 0, rtt: 0, heard: 0, post: [], early: [] }); queueMicrotask(() => this.meet());
  }
  set(s) { if (s === this.state || this.over) return; this.state = s; this.on.state(s); }
  get open() { return this.state === 'open'; }
  get quiet() { return (performance.now() - this.heard) / 1000; }                      // seconds since the last sign of life

  // ---------- the meeting service
  meet() {
    if (this.over || this.ws) return; if (!this.open && this.state !== 'lost' && this.state !== 'offline') this.set('calling');
    let ws; try { ws = this.ws = new WebSocket(`${MEET.url}&id=${this.id}&token=${this.token}&version=1.5.5`); } catch { this.set('offline'); this.again = setTimeout(() => this.meet(), 12000); return; }
    const slow = setTimeout(() => ws.close(), 9000); let ok = false;
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m?.type === 'OPEN') { ok = true; clearTimeout(slow); } if (this.ws === ws && !this.over) this.mail(m || {}); };
    ws.onerror = () => setTimeout(() => ws.onclose(), 400);                            // a browser that forbids the way there says nothing more after this
    ws.onclose = () => { clearTimeout(slow); if (this.ws !== ws) return; clearInterval(this.beat); this.ws = null; if (this.over || this.open && !this.host) return; if (!ok && ++this.tries > 1 && !this.open) this.set('offline'); this.again = setTimeout(() => this.meet(), Math.min(12, 1 + this.tries * 2) * 1000); };
    clearInterval(this.beat); this.beat = setInterval(() => this.send({ type: 'HEARTBEAT' }), MEET.beat);
  }
  // the page was hidden: browsers let hidden pages sleep
  wake() { if (!this.over && !this.open && !this.ws) { clearTimeout(this.again); this.meet(); } }
  send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); else if (m.dst) this.post.push(m); }
  mail(m) {
    const p = m.payload || {}, src = typeof m.src === 'string' ? m.src : '';
    switch (m.type) {
      case 'OPEN': this.tries = 0; for (const q of this.post.splice(0)) this.send(q); if (this.host) { if (!this.open && this.state !== 'lost') this.set('waiting'); } else if (!this.open) this.call(); break;
      case 'ID-TAKEN': case 'ERROR': case 'INVALID-KEY': this.tries++; this.ws?.close(); break;
      case 'OFFER': if (this.host && src) this.answer(src, p); break;
      case 'ANSWER': if (!this.host && src === this.far && p.connectionId === this.cid) this.pc?.setRemoteDescription(p.sdp).then(() => this.catchUp()).catch(() => 0); break;
      case 'CANDIDATE': if (src === this.far && p.connectionId === this.cid && p.candidate) { if (p.candidate.sdpMid === 'busy') { if (!this.host) { this.hang(); this.set('busy'); this.later(3000); } } else if (this.pc?.remoteDescription) this.pc.addIceCandidate(p.candidate).catch(() => 0); else this.early.push(p.candidate); } break;
      case 'EXPIRE': if (!this.host && !this.open) { this.hang(); this.set(this.state === 'lost' ? 'lost' : 'absent'); this.later(2500); } break;
    }
  }
  catchUp() { for (const q of this.early.splice(0)) this.pc?.addIceCandidate(q).catch(() => 0); }
  later(ms) { clearTimeout(this.redo); this.redo = setTimeout(() => { if (this.over || this.open) return; this.ws ? this.call() : this.meet(); }, ms); }

  // ---------- the direct way. The guest calls, the host answers
  peer() {
    const pc = this.pc = new RTCPeerConnection({ iceServers: ICE }); this.sure = pc.createDataChannel('sure', { negotiated: true, id: 1 }); this.fast = pc.createDataChannel('fast', { negotiated: true, id: 2, ordered: false, maxRetransmits: 0 }); this.fast.binaryType = 'arraybuffer';       // sure: everything arrives, in order. fast: the newest picture counts, a lost one is not sent again
    pc.onicecandidate = e => { if (e.candidate && this.pc === pc) this.send({ type: 'CANDIDATE', dst: this.far, payload: { candidate: e.candidate.toJSON(), type: 'data', connectionId: this.cid } }); };
    pc.onconnectionstatechange = () => { if (this.pc === pc && ['failed', 'closed'].includes(pc.connectionState)) this.drop(); };
    this.sure.onopen = () => { if (this.pc !== pc) return; clearTimeout(this.give); this.fails = 0; this.heard = performance.now(); this.set('open'); clearInterval(this.pulse); this.pulse = setInterval(() => { if (this.quiet > 8) return this.drop(); this.tell({ k: 'ping', t: performance.now() }); }, 1000); this.tell({ k: 'ping', t: performance.now() }); if (!this.host) { clearInterval(this.beat); const w = this.ws; this.ws = null; w?.close(); } };       // the guest does not need the meeting service any more
    this.sure.onclose = () => { if (this.pc === pc) this.drop(); };
    this.sure.onmessage = e => { if (this.pc !== pc || typeof e.data !== 'string' || e.data.length > 1500) return; let m; try { m = JSON.parse(e.data); } catch { return; } if (!m || typeof m !== 'object') return; this.heard = performance.now(); if (m.k === 'ping') this.tell({ k: 'pong', t: m.t }); else if (m.k === 'pong') { const d = this.heard - m.t; if (d >= 0 && d < 9000) this.rtt = this.rtt ? this.rtt + (d - this.rtt) * .3 : d; } else this.on.hear(m); };
    this.fast.onmessage = e => { if (this.pc !== pc || !(e.data instanceof ArrayBuffer)) return; this.heard = performance.now(); this.on.pour(e.data); };
    return pc;
  }
  async call() {
    this.hang(); if (!['lost', 'absent', 'blocked'].includes(this.state)) this.set('joining'); const pc = this.peer(); this.cid = `dc_${word(10)}`;
    this.give = setTimeout(() => { if (this.pc !== pc || this.open) return; this.hang(); if (++this.fails > 1) this.set('blocked'); this.later(1500); }, 10000);
    try { await pc.setLocalDescription(await pc.createOffer()); } catch { return; } if (this.pc === pc) this.send({ type: 'OFFER', dst: this.far, payload: { sdp: { type: 'offer', sdp: pc.localDescription.sdp }, type: 'data', connectionId: this.cid, metadata: { who: this.who }, label: this.cid, reliable: true, serialization: 'json' } });      // exactly the form PeerJS itself uses: the service hangs up on any other
  }
  async answer(src, p) {
    if (typeof p.connectionId !== 'string' || p.sdp?.type !== 'offer') return; const who = p.metadata?.who; if (this.open && this.guest !== who && this.quiet < 6) return this.send({ type: 'CANDIDATE', dst: src, payload: { candidate: { candidate: '', sdpMid: 'busy', sdpMLineIndex: 0 }, type: 'data', connectionId: p.connectionId } });
    const now = performance.now(); if (this.pc && !this.open && now - this.began > 7000 && ++this.fails > 1) this.set('blocked');       // he has to call again and again
    this.hang(); this.far = src; this.cid = p.connectionId; this.guest = who; this.began = now; const pc = this.peer(); if (!['lost', 'blocked'].includes(this.state)) this.set('joining'); this.give = setTimeout(() => { if (this.pc !== pc || this.open) return; this.hang(); this.set('waiting'); }, 16000);
    try { await pc.setRemoteDescription(p.sdp); this.catchUp(); await pc.setLocalDescription(await pc.createAnswer()); } catch { return; } if (this.pc === pc) this.send({ type: 'ANSWER', dst: src, payload: { sdp: { type: 'answer', sdp: pc.localDescription.sdp }, type: 'data', connectionId: this.cid } });
  }
  hang() { clearTimeout(this.give); clearTimeout(this.redo); clearInterval(this.pulse); const pc = this.pc; this.pc = null; this.early = []; if (pc) { try { pc.close(); } catch { /* already gone */ } } if (this.open) this.set('lost'); }
  drop() { this.hang(); if (this.over) return; if (!this.host) this.later(700); else { if (!this.ws) this.meet(); } }

  // ---------- talking
  tell(m) { if (this.sure?.readyState === 'open') this.sure.send(JSON.stringify(m)); }
  pour(b) { if (this.fast?.readyState === 'open' && this.fast.bufferedAmount < 4000) this.fast.send(b); }      // a slow line: rather leave a picture out than be late
  close() {
    if (this.over) return; this.tell({ k: 'bye' }); this.over = true; clearInterval(this.beat); clearInterval(this.pulse); clearTimeout(this.give); clearTimeout(this.redo); clearTimeout(this.again); const { pc, ws } = this; this.pc = this.ws = null; setTimeout(() => { try { pc?.close(); ws?.close(); } catch { /* already gone */ } }, 250);
  }
}
