// The eyes of the game: a helper in the background. It gets the camera pictures, finds the body in them and sends back the points.
// So the game itself never waits for the body model, and keeps moving smoothly on slow computers too.
let T = null, reader = null, run = 0, busy = false, next = null;
const say = (m, move) => postMessage(m, move || []), wall = () => performance.now();
const tell = r => r && say({ type: 'pose', now: wall(), ...r }, [r.view, r.cut].filter(Boolean));

// Every picture comes straight from the camera; while one is being read, only the newest one waits.
async function follow(stream) {
  const me = ++run; reader = stream.getReader();
  try {
    while (me === run) {
      const { value: v, done } = await reader.read(); if (done) break;
      try { if (me === run) tell(await T.take(v, v.displayWidth, v.displayHeight, wall(), v.timestamp / 1000)); } finally { v.close(); }
      await new Promise(r => setTimeout(r));                      // let messages in, whatever the speed
    }
  } catch (e) { if (me === run) say({ type: 'blind', why: String(e?.message || e) }); return; }
  if (me === run) say({ type: 'blind', why: 'end' });
}
async function single(m) {                                        // browsers that hand over one picture at a time
  if (busy) { next?.pic.close(); next = m; return; } busy = true;
  try { tell(await T.take(m.pic, m.pic.width, m.pic.height, wall() - m.age)); } finally { m.pic.close(); busy = false; say({ type: 'free' }); }
  if (next) { const n = next; next = null; single(n); }
}
onmessage = async ({ data: m }) => {
  try {
    if (m.type === 'load') { const { Tracker } = await import('./tracker.js'); if (!T) { T = new Tracker(); T.onswap = way => say({ type: 'swap', way }); } await T.load(m.cut, m.way); say({ type: 'ready', kind: T.kind, how: T.how }); }
    else if (m.type === 'stream') follow(m.stream);
    else if (m.type === 'picture') single(m);
    else if (m.type === 'cut') await T?.setCut(m.on);
    else if (m.type === 'strain') await T?.ease();
    else if (m.type === 'stop') { run++; reader?.cancel().catch(() => 0); reader = null; next?.pic.close(); next = null; T?.rest(); }
  } catch (e) { say({ type: 'error', at: m.type, why: String(e?.message || e) }); }
};
