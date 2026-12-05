// Small procedural sound kit: crickets, birds, footsteps, heartbeat, stings, the evening conch.
let AC = null, noise = null, master = null;
export let muted = false;
export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 1; }
export function init() {
  try {
    if (!AC) {
      AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.connect(AC.destination); master.gain.value = muted ? 0 : 1;
      noise = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      startWind(); startAmb(); loadBeds();
    }
    if (AC.state === 'suspended') AC.resume();
  } catch (e) { AC = null; }
}
const T = () => AC.currentTime;
function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + dec); }
function osc(type, f0, f1, dur, vol, delay = 0, a = .005) {
  if (!AC) return; const t = T() + delay, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur); env(g, t, a, vol, dur); o.connect(g).connect(master); o.start(t); o.stop(t + a + dur + .05); return o;
}
function nz(type, f, q, dur, vol, a = .005, delay = 0) {
  if (!AC) return; const t = T() + delay, s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = noise; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; env(g, t, a, vol, dur); s.connect(fl).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + a + dur + .05);
}
let windG = null;
function startWind() {
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(); windG = AC.createGain(); s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 380; windG.gain.value = .025;
  s.connect(f).connect(windG).connect(master); s.start();
}
export const S = {
  step(paddy) { if (paddy) nz('bandpass', 1400 + Math.random() * 500, 1.2, .09, .05); else nz('lowpass', 260 + Math.random() * 120, .8, .07, .09); },
  rustle() { nz('highpass', 2500, .6, .25, .05, .04); },
  tick(i) { osc('triangle', 520 + (i % 2) * 40, 300, .09, .16); nz('bandpass', 1800, 3, .03, .08); },
  go() { [392, 494, 587].forEach((f, i) => osc('square', f, 0, .16, .06, i * .11)); nz('lowpass', 160, .7, .5, .25, .01, .33); },
  kandu(me) { osc('triangle', 784, 0, .18, .2); osc('triangle', 523, 0, .4, .2, .16); if (me) { osc('sine', 110, 55, .6, .35); } nz('bandpass', 900, .8, .6, .08, .1); },
  safe() { [523, 659, 784, 1046].forEach((f, i) => osc('sine', f, 0, .3, .12, i * .07)); },
  heart(v) { osc('sine', 62, 40, .12, .3 * v); osc('sine', 58, 38, .1, .22 * v, .17); },
  conch() { // evening shankh: low, breathy, a slow swell
    if (!AC) return; const t = T(), o = AC.createOscillator(), o2 = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain(), l = AC.createOscillator(), lg = AC.createGain();
    o.type = 'sawtooth'; o2.type = 'sawtooth'; o.frequency.value = 233; o2.frequency.value = 234.6; f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = 2;
    l.frequency.value = 5; lg.gain.value = 3; l.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07, t + .6); g.gain.setValueAtTime(.07, t + 1.6); g.gain.linearRampToValueAtTime(0, t + 2.6);
    o.connect(f); o2.connect(f); f.connect(g).connect(master); for (const x of [o, o2, l]) { x.start(t); x.stop(t + 2.7); }
  },
  cricket(v) { for (let i = 0; i < 3; i++) osc('sine', 4300 + Math.random() * 500, 0, .03, .02 * v, i * .055); },
  bird() { const f = 1800 + Math.random() * 1400; osc('sine', f, f * 1.4, .07, .03); osc('sine', f * 1.2, f * .9, .08, .025, .1); },
  crow() { nz('bandpass', 900, 4, .22, .05, .02); nz('bandpass', 850, 4, .2, .04, .02, .3); },
  whistle(vol = 1, pan = 0) { // two-note teasing whistle: wheeet-whoo
    if (!AC) return; const t = T(), o = AC.createOscillator(), g = AC.createGain(), pn = AC.createStereoPanner ? AC.createStereoPanner() : null;
    o.type = 'sine'; o.frequency.setValueAtTime(1500, t); o.frequency.exponentialRampToValueAtTime(2300, t + .22); o.frequency.setValueAtTime(2300, t + .3); o.frequency.exponentialRampToValueAtTime(1350, t + .62);
    const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = 7; lg.gain.value = 25; l.connect(lg).connect(o.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.13 * vol, t + .04); g.gain.setValueAtTime(.13 * vol, t + .24); g.gain.linearRampToValueAtTime(.02 * vol, t + .29); g.gain.linearRampToValueAtTime(.12 * vol, t + .33); g.gain.exponentialRampToValueAtTime(.0001, t + .66);
    if (pn) { pn.pan.value = Math.max(-1, Math.min(1, pan)); o.connect(g).connect(pn).connect(master); } else o.connect(g).connect(master);
    for (const x of [o, l]) { x.start(t); x.stop(t + .7); }
  },
  creak() { nz('bandpass', 380, 6, .25, .12, .02); osc('triangle', 140, 90, .2, .08); },
  warn() { osc('square', 880, 0, .07, .05); },
  join() { osc('sine', 660, 0, .12, .1); osc('sine', 880, 0, .14, .1, .1); },
};

// ---------------- living evening: positional one-shots + temple music ----------------
function bus(vol, pan) { const g = AC.createGain(); g.gain.value = vol; let n = g; if (AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan || 0)); g.connect(p); n = p; } n.connect(master); return g; }
function oscTo(dst, type, f0, f1, t, dur, vol, a = .01) { const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur); env(g, t, a, vol, dur); o.connect(g).connect(dst); o.start(t); o.stop(t + a + dur + .05); return o; }
function nzTo(dst, type, f, q, t, dur, vol, a = .004) { const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noise; fl.type = type; fl.frequency.value = f; fl.Q.value = q; env(g, t, a, vol, dur); s.connect(fl).connect(g).connect(dst); s.start(t, Math.random() * 1.5); s.stop(t + a + dur + .05); }
function bellTo(dst, t, f, vol) { for (const [m, v, d] of [[1, 1, 2.6], [2.76, .5, 1.6], [5.4, .3, .9], [8.9, .15, .5]]) oscTo(dst, 'sine', f * m, 0, t, d, vol * v, .002); }
export const L = {
  moo(vol, pan) { // a cow calling from the shed: nasal "mm" opening into "aaoo"
    if (!AC || vol < .01) return; const t = T() + Math.random() * .1, b = bus(vol, pan), f = AC.createBiquadFilter(), f2 = AC.createBiquadFilter(), g = AC.createGain();
    f.type = 'lowpass'; f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(1100, t + .5); f.frequency.linearRampToValueAtTime(500, t + 1.7); f.Q.value = 3;
    f2.type = 'peaking'; f2.frequency.value = 700; f2.gain.value = 8;
    const base = 95 + Math.random() * 30;
    for (const det of [1, 1.006]) { const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(base * .8 * det, t); o.frequency.linearRampToValueAtTime(base * det, t + .35); o.frequency.linearRampToValueAtTime(base * .78 * det, t + 1.8); o.connect(f); o.start(t); o.stop(t + 2); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.16, t + .25); g.gain.setValueAtTime(.16, t + 1.2); g.gain.linearRampToValueAtTime(0, t + 1.9);
    f.connect(f2).connect(g).connect(b);
  },
  trumpet(vol, pan) { if (!AC || vol < .01) return; const t = T(), b = bus(vol, pan), f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.2; f.connect(b);
    oscTo(f, 'sawtooth', 380, 720, t, .5, .22, .05); oscTo(f, 'sawtooth', 720, 520, t + .45, .7, .2, .02); nzTo(b, 'bandpass', 1400, 1, t, 1.1, .05, .05); },
  bell(vol, pan) { if (!AC || vol < .01) return; const b = bus(vol, pan); const t = T(); for (let i = 0; i < 3; i++) bellTo(b, t + i * .45, 1240 + (i % 2) * 40, .07); },
  splash(vol, pan) { if (!AC || vol < .01) return; const b = bus(vol, pan), t = T(); nzTo(b, 'lowpass', 700, .7, t, .5, .12, .06); nzTo(b, 'bandpass', 1800, 2, t + .08, .15, .04); },
};
// temple music: nadaswaram melody in Mohanam over a sruti drone, with thavil, or a full chenda melam at the festival
let musG = null, musP = null, waterG = null, musOn = 0, melamOn = 0, nextT = 0, beat = 0, phrase = [], lastF = 0;
const SA = 293.7, SC = [0, 2, 4, 7, 9, 12, 14, 16, 19], BEAT = .34;
function startAmb() {
  musG = AC.createGain(); musG.gain.value = 0; musP = AC.createStereoPanner ? AC.createStereoPanner() : null;
  if (musP) { musG.connect(musP); musP.connect(master); } else musG.connect(master);
  // sruti drone (Sa + Pa)
  const df = AC.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 700; const dg = AC.createGain(); dg.gain.value = .035; df.connect(dg).connect(musG);
  for (const f of [SA / 2, SA * .75, SA / 2 * 1.003]) { const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(df); o.start(); }
  // water lapping bed
  const ws = AC.createBufferSource(), wf = AC.createBiquadFilter(), lfo = AC.createOscillator(), lg = AC.createGain(); waterG = AC.createGain(); waterG.gain.value = 0;
  ws.buffer = noise; ws.loop = true; wf.type = 'lowpass'; wf.frequency.value = 520; lfo.frequency.value = .35; lg.gain.value = 260; lfo.connect(lg).connect(wf.frequency);
  ws.connect(wf).connect(waterG).connect(master); ws.start(); lfo.start();
  setInterval(schedule, 90);
}
function nNote(t, f, dur, from) { // nadaswaram-ish reed with gamaka slide and vibrato
  const o = AC.createOscillator(), o2 = AC.createOscillator(), fl = AC.createBiquadFilter(), pk = AC.createBiquadFilter(), g = AC.createGain(), v = AC.createOscillator(), vg = AC.createGain();
  o.type = 'sawtooth'; o2.type = 'square'; fl.type = 'lowpass'; fl.frequency.value = 2900; pk.type = 'peaking'; pk.frequency.value = 1250; pk.gain.value = 9; pk.Q.value = 1.4;
  o.frequency.setValueAtTime(from || f, t); o.frequency.exponentialRampToValueAtTime(f, t + Math.min(.12, dur * .4)); o2.frequency.setValueAtTime((from || f) * 2.002, t); o2.frequency.exponentialRampToValueAtTime(f * 2.002, t + Math.min(.12, dur * .4));
  v.frequency.value = 5.6; vg.gain.value = f * .007; v.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency);
  const g2 = AC.createGain(); g2.gain.value = .25; o2.connect(g2).connect(fl); o.connect(fl); fl.connect(pk).connect(g).connect(musG);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.11, t + .04); g.gain.setValueAtTime(.1, t + dur - .06); g.gain.linearRampToValueAtTime(0, t + dur);
  for (const x of [o, o2, v]) { x.start(t); x.stop(t + dur + .05); }
}
function newPhrase() { // random walk on the scale, resolving on Sa or Pa
  const out = []; let i = 3 + (Math.random() * 3 | 0), n = 6 + (Math.random() * 7 | 0);
  for (let k = 0; k < n; k++) { i = Math.max(0, Math.min(SC.length - 1, i + [-2, -1, -1, 1, 1, 2, 0][Math.random() * 7 | 0])); out.push([SC[i], [.5, .5, 1, 1, 1.5, 2][Math.random() * 6 | 0]]); }
  out.push([Math.random() < .5 ? 0 : 7, 3]); out.push([null, 1 + (Math.random() * 3 | 0)]); return out;
}
function schedule() {
  if (!AC || musOn < .005) { nextT = 0; return; }
  if (nextT < T()) nextT = T() + .05;
  while (nextT < T() + .5) {
    const t = nextT, b = beat % 8;
    if (melamOn) { // chenda melam: rolling sticks, accents, ilathalam on the beat
      nzTo(musG, 'bandpass', 620 + Math.random() * 120, 1.6, t, .07, b % 2 ? .1 : .2); if (b % 4 === 0) oscTo(musG, 'sine', 120, 60, t, .2, .22);
      nzTo(musG, 'bandpass', 680, 1.6, t + BEAT / 4, .05, .08); if (Math.random() < .5) nzTo(musG, 'bandpass', 640, 1.6, t + BEAT * .75, .05, .1);
      if (b % 2 === 0) nzTo(musG, 'highpass', 6500, .7, t, .35, .05);
      if (beat % 64 === 0 && Math.random() < .7) { oscTo(musG, 'sawtooth', 220, 330, t, 1.2, .06, .15); }
    } else { // thavil keeping time under the nadaswaram
      if (b === 0 || b === 3 || b === 6) oscTo(musG, 'sine', 95, 55, t, .18, .2); if (b === 2 || b === 5 || b === 7) nzTo(musG, 'bandpass', 2200, 1.5, t, .06, .12);
    }
    if (beat % 48 === 0 && Math.random() < .6) bellTo(musG, t, 1180, .05);
    // melody
    if (!phrase.length) phrase = newPhrase();
    if (!schedule.mt || schedule.mt <= t) { const [st, d] = phrase.shift(); const dur = d * BEAT * (melamOn ? .8 : 1); if (st !== null) { const f = SA * Math.pow(2, st / 12); nNote(t, f, dur, lastF && Math.random() < .6 ? lastF : 0); lastF = f; } schedule.mt = t + dur; }
    nextT += BEAT / (melamOn ? 1.25 : 1); beat++;
  }
}
// real recorded beds (CC0, see CREDITS.md): birds at golden hour, crickets at dusk, water by the backwaters
const BEDS = {birds: 'sounds/birds.mp3', crickets: 'sounds/crickets.mp3', water: 'sounds/water.mp3'}, bedG = {};
function loadBeds() {
  for (const [k, url] of Object.entries(BEDS)) {
    const g = AC.createGain(); g.gain.value = 0; g.connect(master); bedG[k] = g;
    fetch(url).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => AC.decodeAudioData(b)).then(buf => {
      const s = AC.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = .06; s.loopEnd = buf.duration - .06; s.connect(g); s.start(0, Math.random() * buf.duration * .8);
    }).catch(() => {});
  }
}
export function beds(o) { if (!AC) return; const t = T(); for (const k in bedG) bedG[k].gain.setTargetAtTime(muted ? 0 : (o[k] || 0), t, .8); }
export function ambient(o) { // o: {music, pan, melam, water}
  if (!AC) return; const t = T();
  musOn = muted ? 0 : o.music; melamOn = o.melam ? 1 : 0;
  musG.gain.setTargetAtTime(musOn, t, .4); if (musP) musP.pan.setTargetAtTime(Math.max(-.9, Math.min(.9, o.pan || 0)), t, .3);
  waterG.gain.setTargetAtTime(muted ? 0 : (o.water || 0) * .09, t, .5);
}
export function wind(v) { if (windG) windG.gain.value = .02 + v * .02; }

// Malayalam counting voice, when the device has one
let mlVoice;
function voice() { if (mlVoice !== undefined) return mlVoice; try { const vs = speechSynthesis.getVoices(); if (!vs.length) return null; mlVoice = vs.find(v => /^ml/i.test(v.lang)) || null; } catch (e) { mlVoice = null; } return mlVoice; }
try { speechSynthesis.onvoiceschanged = () => { mlVoice = undefined; voice(); }; } catch (e) {}
export function say(text) {
  if (muted) return; const v = voice(); if (!v) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.rate = 1.15; u.pitch = 1.3; speechSynthesis.speak(u); } catch (e) {}
}
