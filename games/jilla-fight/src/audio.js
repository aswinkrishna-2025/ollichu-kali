// All sounds are made live with Web Audio: crowd bed, kick, whistle, post clang, net,
// crowd roar and a short chenda melam burst for goals.
let ctx = null, master = null, crowdG = null, muted = false, noiseBuf = null;
export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    crowdBed();
  }
  if (ctx.state === 'suspended') ctx.resume();
}
export function setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.05); }
export const isMuted = () => muted;
const now = () => ctx.currentTime;
function noise(dur, t = now()) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.start(t, Math.random()); s.stop(t + dur + 0.05); return s; }
function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function filt(type, f, q = 1) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }

function crowdBed() {
  // murmur: band-passed noise with a slow swell
  crowdG = ctx.createGain(); crowdG.gain.value = 0.05; crowdG.connect(master);
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const b1 = filt('bandpass', 520, 0.7), b2 = filt('lowpass', 1400);
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.13; lg.gain.value = 0.015; lfo.connect(lg); lg.connect(crowdG.gain); lfo.start();
  s.connect(b1); b1.connect(b2); b2.connect(crowdG); s.start();
}
export function tension(on) { if (crowdG) crowdG.gain.setTargetAtTime(on ? 0.085 : 0.05, now(), 0.4); }

export function kick() {
  if (!ctx) return; const t = now();
  const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
  env(g, t, 0.004, 0.9, 0.16); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.2);
  const n = noise(0.06, t), ng = ctx.createGain(), f = filt('bandpass', 1800, 0.8); env(ng, t, 0.002, 0.5, 0.05); n.connect(f); f.connect(ng); ng.connect(master);
}
export function whistle(len = 0.45, t0 = 0) {
  if (!ctx) return; const t = now() + t0;
  const o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
  o.type = 'sine'; o.frequency.value = 2950; l.frequency.value = 38; lg.gain.value = 90; l.connect(lg); lg.connect(o.frequency);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.02); g.gain.setValueAtTime(0.22, t + len - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g); g.connect(master); o.start(t); l.start(t); o.stop(t + len + 0.05); l.stop(t + len + 0.05);
}
export function post() {
  if (!ctx) return; const t = now();
  for (const [f, a] of [[880, .35], [1320, .22], [2210, .14], [3170, .08]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; env(g, t, 0.002, a, 0.9); o.connect(g); g.connect(master); o.start(t); o.stop(t + 1); }
}
export function net() {
  if (!ctx) return; const t = now(); const n = noise(0.4, t), g = ctx.createGain(), f = filt('highpass', 2500); env(g, t, 0.01, 0.25, 0.35); n.connect(f); f.connect(g); g.connect(master);
}
export function roar(big = true) {
  if (!ctx) return; const t = now(); const d = big ? 3.2 : 1.6;
  const n = noise(d, t), g = ctx.createGain(), f = filt('bandpass', 900, 0.5), f2 = filt('lowpass', 3000);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(big ? 0.55 : 0.3, t + 0.18); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  n.connect(f); f.connect(f2); f2.connect(g); g.connect(master);
}
export function groan() {
  if (!ctx) return; const t = now(); const n = noise(1.5, t), g = ctx.createGain(), f = filt('bandpass', 700, 1.2);
  f.frequency.setValueAtTime(800, t); f.frequency.exponentialRampToValueAtTime(260, t + 1.3);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
  n.connect(f); f.connect(g); g.connect(master);
}
// chenda: deep "thom" on the bass side, sharp "ta" on the rim; ilathalam cymbals
function thom(t, a = 1) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(58, t + 0.2); env(g, t, 0.003, 0.5 * a, 0.3); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.4); }
function ta(t, a = 1) { const n = noise(0.08, t), g = ctx.createGain(), f = filt('bandpass', 3200, 1.4); env(g, t, 0.001, 0.32 * a, 0.07); n.connect(f); f.connect(g); g.connect(master); }
function ila(t) { for (const fr of [3150, 4210, 5340]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = fr; env(g, t, 0.002, 0.018, 0.4); const hp = filt('highpass', 2500); o.connect(hp); hp.connect(g); g.connect(master); o.start(t); o.stop(t + 0.5); } }
export function melam(beats = 16) {
  if (!ctx) return; const t0 = now() + 0.05, b = 0.12;
  for (let i = 0; i < beats; i++) { const t = t0 + i * b; if (i % 4 === 0) thom(t, 1); ta(t + b * 0.5, 0.8); ta(t, i % 2 ? 0.6 : 1); if (i % 2 === 0) ila(t); }
  // fast roll at the end
  for (let i = 0; i < 10; i++) ta(t0 + beats * b + i * 0.045, 0.5 + i * 0.05);
  thom(t0 + beats * b + 0.5, 1.2); ila(t0 + beats * b + 0.5);
}
export function tick() { if (!ctx) return; const t = now(); const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 1200; env(g, t, 0.002, 0.08, 0.05); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.08); }
