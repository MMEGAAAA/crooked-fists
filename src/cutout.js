// Cuts the player out of the camera picture, like a green screen but without the cloth.
// The body model says roughly where the person is; this shader snaps that shape to the real edges
// and draws a paper-white border round it. If there is a real green cloth behind, it uses that too.
const VS = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D img, mask; uniform vec2 px; uniform float flip, rim, green, warm; in vec2 uv; layout(location=0) out vec4 o;
float M(vec2 p){ p = clamp(p, vec2(.001), vec2(.999)); return texture(mask, vec2(p.x, mix(p.y, 1.-p.y, flip))).r; }
float key(vec3 c){ return green * smoothstep(.06, .16, c.g - max(c.r, c.b)); }
void main(){
  vec3 c = texture(img, uv).rgb; float s = 0., w = 0.;
  for (int i=-2;i<=2;i++) for (int j=-2;j<=2;j++) { vec2 q = uv + vec2(i,j)*px*2.6; vec3 d = texture(img,q).rgb - c; float k = exp(-dot(d,d)*70. - float(i*i+j*j)*.13); s += k*M(q); w += k; }
  float a = smoothstep(.36, .64, s/w) * (1. - key(c));
  float e = 0., e2 = 0.; for (int i=0;i<20;i++) { float t = float(i)*.31416; vec2 d = vec2(cos(t),sin(t))*px; e = max(e, M(uv+d*rim)); e2 = max(e2, M(uv+d*rim*1.32)); e = max(e, M(uv+d*rim*.5)); }
  e = max(smoothstep(.42,.58,e), a); e2 = max(smoothstep(.42,.58,e2), e);
  if (green > .5) c.g = min(c.g, max(c.r, c.b)*1.04 + .01);
  c = mix(c, c*c*(3.-2.*c), .35); c *= mix(vec3(1.), vec3(1.05,1.0,.93), warm);                 // a little more contrast and warmth, to sit in the painted ring
  float bottom = smoothstep(0., .012, 1.-uv.y), side = smoothstep(0., .008, uv.x)*smoothstep(0., .008, 1.-uv.x);
  vec3 ink = vec3(.078,.067,.059), bone = vec3(.965,.945,.91);
  vec3 col = mix(mix(ink, bone, e), c, a); float al = e2*bottom*side;
  o = vec4(col*al, al);
}`;

// a canvas, in the page or in the background helper
export const sheet = (w, h) => { if (typeof document === 'undefined') return new OffscreenCanvas(w, h); const k = document.createElement('canvas'); k.width = w; k.height = h; return k; };
const fit = (k, w, h) => { if (k.width !== w || k.height !== h) { k.width = w; k.height = h; } return k; };

export class Cutter {
  constructor(gl) {
    const g = this.gl = gl, mk = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x)); return x; };
    const P = this.P = g.createProgram(); g.attachShader(P, mk(g.VERTEX_SHADER, VS)); g.attachShader(P, mk(g.FRAGMENT_SHADER, FS)); g.linkProgram(P);
    if (!g.getProgramParameter(P, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(P));
    this.u = {}; for (const n of ['img', 'mask', 'px', 'flip', 'rim', 'green', 'warm']) this.u[n] = g.getUniformLocation(P, n);
    this.keepState(() => {
      this.vao = g.createVertexArray(); g.bindVertexArray(this.vao); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
      const l = g.getAttribLocation(P, 'p'); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 2, g.FLOAT, false, 0, 0);
      this.pic = this.tex(g.LINEAR); this.own = this.tex(g.LINEAR);
    });
    this.green = false;
  }
  tex(f) { const g = this.gl, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, f); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, f); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); return t; }

  // The body model draws in the same place, so put everything back as it was.
  keepState(f) {
    const g = this.gl, q = n => g.getParameter(g[n]), was = { p: q('CURRENT_PROGRAM'), v: q('VERTEX_ARRAY_BINDING'), b: q('ARRAY_BUFFER_BINDING'), d: q('DRAW_FRAMEBUFFER_BINDING'), r: q('READ_FRAMEBUFFER_BINDING'), a: q('ACTIVE_TEXTURE'), w: q('VIEWPORT'), fl: q('UNPACK_FLIP_Y_WEBGL'), pm: q('UNPACK_PREMULTIPLY_ALPHA_WEBGL'), al: q('UNPACK_ALIGNMENT') };
    const caps = ['BLEND', 'SCISSOR_TEST', 'DEPTH_TEST', 'CULL_FACE', 'STENCIL_TEST'].map(n => [g[n], g.isEnabled(g[n])]), tx = [0, 1].map(i => { g.activeTexture(g.TEXTURE0 + i); return [q('TEXTURE_BINDING_2D'), g.getParameter(g.SAMPLER_BINDING)]; });
    try { for (const [n] of caps) g.disable(n); for (const i of [0, 1]) g.bindSampler(i, null); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); f(); }
    finally {
      tx.forEach(([t, s], i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t); g.bindSampler(i, s); }); g.activeTexture(was.a); for (const [n, on] of caps) on ? g.enable(n) : g.disable(n);
      g.useProgram(was.p); g.bindVertexArray(was.v); g.bindBuffer(g.ARRAY_BUFFER, was.b); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, was.d); g.bindFramebuffer(g.READ_FRAMEBUFFER, was.r); g.viewport(...was.w);
      g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, was.fl); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, was.pm); g.pixelStorei(g.UNPACK_ALIGNMENT, was.al);
    }
  }

  // frame: a canvas with the picture. mask: the model's person mask. body: torso size in picture heights
  cut(frame, mask, body) {
    const g = this.gl, W = frame.width, H = frame.height, cv = g.canvas; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    this.keepState(() => {
      g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, W, H); g.useProgram(this.P); g.bindVertexArray(this.vao);
      g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.pic); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, frame);
      g.activeTexture(g.TEXTURE1); let flip = 0;
      if (mask.hasWebGLTexture()) g.bindTexture(g.TEXTURE_2D, mask.getAsWebGLTexture());
      else { g.bindTexture(g.TEXTURE_2D, this.own); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texImage2D(g.TEXTURE_2D, 0, g.R8, mask.width, mask.height, 0, g.RED, g.UNSIGNED_BYTE, mask.getAsUint8Array()); }
      const u = this.u; g.uniform1i(u.img, 0); g.uniform1i(u.mask, 1); g.uniform2f(u.px, 1 / W, 1 / H); g.uniform1f(u.flip, this.flip ?? flip); g.uniform1f(u.rim, Math.max(3, body * H * .058)); g.uniform1f(u.green, this.green ? 1 : 0); g.uniform1f(u.warm, 1);
      g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.drawArrays(g.TRIANGLES, 0, 3);
    });
    if (cv.transferToImageBitmap) return cv.transferToImageBitmap(); const o = fit(this.out = this.out || sheet(W, H), W, H), c = o.getContext('2d'); c.globalCompositeOperation = 'copy'; c.drawImage(cv, 0, 0); return o;
  }
}

// The same without a graphics chip: made from plain pictures, in a few milliseconds. The edge is a little softer
export class SoftCutter {
  constructor() {
    const tab = this.tab = new Uint32Array(256); for (let i = 0; i < 256; i++) { const t = Math.max(0, Math.min(1, (i / 255 - .36) / .28)); tab[i] = (Math.round(t * t * (3 - 2 * t) * 255) << 24 | 0xe8f1f6) >>> 0; }
    const mk = o => { const k = sheet(16, 9); return [k, k.getContext('2d', o)]; }; this.shape = mk({ willReadFrequently: true }); this.half = mk({ willReadFrequently: true }); this.line = mk({ willReadFrequently: true }); this.body = mk({ willReadFrequently: true }); this.out = mk({ willReadFrequently: true });
  }
  cut(frame, mask, body) {
    const W = frame.width, H = frame.height, w = mask.width, h = mask.height, a = mask.getAsUint8Array(), [S, s] = this.shape, [Q, q] = this.half, [L, l] = this.line, [B, b] = this.body, [O, o] = this.out, hw = W >> 1, hh = H >> 1, r = Math.max(2, body * hh * .058);
    if (!this.id || this.id.width !== w || this.id.height !== h) { this.id = s.createImageData(w, h); this.px = new Uint32Array(this.id.data.buffer); } const px = this.px, tab = this.tab; for (let i = 0; i < px.length; i++) px[i] = tab[a[i]];
    fit(S, w, h); s.putImageData(this.id, 0, 0); fit(Q, hw, hh); q.globalCompositeOperation = 'copy'; q.drawImage(S, 0, 0, hw, hh);
    // the border: the shape pushed out to all sides, first dark, then paper white
    fit(L, hw, hh); l.globalCompositeOperation = 'source-over'; l.clearRect(0, 0, hw, hh); const ring = (d, n) => { for (let i = 0; i < n; i++) l.drawImage(Q, Math.round(Math.cos(i / n * 6.283) * d), Math.round(Math.sin(i / n * 6.283) * d)); };
    ring(r * 1.32, 10); l.globalCompositeOperation = 'source-in'; l.fillStyle = '#14110f'; l.fillRect(0, 0, hw, hh); l.globalCompositeOperation = 'source-over'; ring(r, 10); ring(r * .5, 4);
    fit(B, W, H); b.globalCompositeOperation = 'copy'; b.drawImage(frame, 0, 0); b.globalCompositeOperation = 'destination-in'; b.drawImage(S, 0, 0, W, H);
    fit(O, W, H); o.globalCompositeOperation = 'copy'; o.drawImage(L, 0, 0, W, H); o.globalCompositeOperation = 'source-over'; o.drawImage(B, 0, 0); return O.transferToImageBitmap ? O.transferToImageBitmap() : O;
  }
}
