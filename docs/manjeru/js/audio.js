// All sound is made here with oscillators and noise, nothing is downloaded. The tunes are old carols that belong to everybody:
// Deck the Halls (Welsh, 16th century), Jingle Bells (Pierpont, 1857), Joy to the World (Mason, 1839), We Wish You a Merry Christmas (English, traditional)
// and Carol of the Bells (Leontovych, 1916) when the storm closes in. A small band plays them: bells, plucked lead, bass, strings, chenda and ilathalam.
const R = Math.random, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
let ac = null, out, sfx, rev, mus, musR, amb, noise, muted = false, vol = {s: 1, m: 1}; const MUS = .46, now = () => ac.currentTime;
let windG, windF, fireG, windV = 0, fireV = 0;

export const A = {
  get ready() { return !!ac && ac.state === 'running'; }, get muted() { return muted; }, get ctx() { return ac; },
  unlock() {
    if (!ac) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C({latencyHint: 'interactive'}); out = ac.createDynamicsCompressor(); out.threshold.value = -17; out.knee.value = 14; out.ratio.value = 3; out.attack.value = .004; out.release.value = .18; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -6; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .09; const m = A.m = ac.createGain(); m.gain.value = muted ? 0 : .9; out.connect(lim); lim.connect(m); m.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
      // the space around you: a short echo like a snowy yard with houses
      const len = ac.sampleRate * 1.7 | 0, ir = ac.createBuffer(2, len, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len, k = .55 - t * .42; lp += ((R() * 2 - 1) - lp) * k; q[i] = lp * Math.pow(1 - t, 3.2) * (i < 900 ? i / 900 : 1); } } const cv = ac.createConvolver(); cv.buffer = ir; const cg = ac.createGain(); cg.gain.value = .9; cv.connect(cg); cg.connect(out);
      sfx = ac.createGain(); sfx.gain.value = .95 * vol.s; sfx.connect(out); rev = ac.createGain(); rev.gain.value = vol.s; rev.connect(cv); mus = ac.createGain(); mus.gain.value = MUS * vol.m; mus.connect(out); musR = ac.createGain(); musR.gain.value = .22; mus.connect(musR); musR.connect(cv); amb = ac.createGain(); amb.gain.value = vol.s; amb.connect(out);
      const loop = (f, q, type) => { const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(amb); s.start(0, R()); return [g, fl]; }; [windG, windF] = loop(420, 1.1, 'bandpass'); [fireG] = loop(900, .6, 'bandpass');
      setInterval(() => { if (!A.ready) return; const t = now(), k = .55 + .45 * Math.sin(t * .37) * Math.sin(t * .83 + 1); windG.gain.setTargetAtTime(windV * k, t, .5); windF.frequency.setTargetAtTime(300 + 420 * k * (1 + windV * 2), t, .6); fireG.gain.setTargetAtTime(fireV * .12, t, .2); if (fireV > .05) for (let i = 0; i < 2; i++) if (R() < .6) hiss(2400 + R() * 2600, 1500, 3, .02 + R() * .03, .35 * fireV * R(), 'bandpass', t + R() * .2, amb, .001); }, 220);
    }
    if (ac.state !== 'running') ac.resume().catch(() => {});
  },
  mute(v) { muted = v; if (ac) A.m.gain.setTargetAtTime(v ? 0 : .9, now(), .03); },
  volume(s, m) { vol = {s, m}; if (ac) { sfx.gain.value = .95 * s; rev.gain.value = s; amb.gain.value = s; mus.gain.cancelScheduledValues(now()); mus.gain.setTargetAtTime(MUS * m, now(), .05); } },
  suspend(v) { if (ac) { if (v) ac.suspend().catch(() => {}); else ac.resume().catch(() => {}); } },
  duck(k = .35, s = .5) { if (ac) { const g = mus.gain, t = now(); g.cancelScheduledValues(t); g.setTargetAtTime(MUS * vol.m * k, t, .03); g.setTargetAtTime(MUS * vol.m, t + s, .3); } },
  wind(v) { windV = v; }, fire(v) { fireV = v; },
};
const env = (g, t, a, v, d) => { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(Math.max(.0002, v), t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
let D = null; // where the sound being made right now goes: its own volume, side and echo
function tone(f0, f1, d, v, type = 'sine', t = now(), dst = D, a = .004) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); env(g, t, a, v, d); o.connect(g); g.connect(dst); o.start(t); o.stop(t + a + d + .05); }
function hiss(f0, f1, q, d, v, type = 'bandpass', t = now(), dst = D, a = .004) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + d); env(g, t, a, v, d); s.connect(f); f.connect(g); g.connect(dst); s.start(t, R()); s.stop(t + a + d + .05); }
// a small cartoon voice: a buzzing source through three moving mouth filters. seq: [[time, f0, F1, F2, loudness], ...]
function voice(seq, v = .5, t = now(), dst = D) {
  const o = ac.createOscillator(), vib = ac.createOscillator(), vg = ac.createGain(), g = ac.createGain(), F = [0, 1, 2].map(i => { const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = [7, 9, 10][i]; return f; }), L = [1, .75, .22].map(x => { const k = ac.createGain(); k.gain.value = x; return k; }); o.type = 'sawtooth'; vib.frequency.value = 6.5; vg.gain.value = 5; vib.connect(vg); vg.connect(o.frequency);
  seq.forEach(([dt, f, f1, f2, a], i) => { const T = t + dt, set = i ? 'linearRampToValueAtTime' : 'setValueAtTime'; o.frequency[set](f, T); F[0].frequency[set](f1, T); F[1].frequency[set](f2, T); F[2].frequency[set](2900, T); g.gain[set](Math.max(.0001, a * v), T); });
  F.forEach((f, i) => { o.connect(f); f.connect(L[i]); L[i].connect(g); }); g.connect(dst); const e = t + seq[seq.length - 1][0] + .05; o.start(t); vib.start(t); o.stop(e); vib.stop(e);
}
const chenda = (t, v = .5, hi = 1, dst = D) => { tone(390 * hi, 190 * hi, .09, v * .7, 'triangle', t, dst, .001); hiss(2600 * hi, 900, 1.2, .035, v * .6, 'bandpass', t, dst, .001); };
const elathalam = (t, v = .3, d = .5, dst = D) => { for (const f of [3170, 4230, 5610, 7340]) tone(f * (1 + R() * .01), f, d * (.5 + R() * .6), v * .1, 'square', t, dst, .001); hiss(7800, 6200, .7, d, v * .5, 'highpass', t, dst, .001); };
const bell = (f, t, v = .25, d = .5, dst = D) => { tone(f, f, d, v, 'sine', t, dst, .002); tone(f * 2.76, f * 2.76, d * .4, v * .3, 'sine', t, dst, .002); tone(f * 5.4, f * 5.4, d * .18, v * .12, 'sine', t, dst, .002); };
const st = (f, n) => f * 2 ** (n / 12);

const S = {
  click() { tone(760, 520, .05, .22, 'triangle'); hiss(3200, 2200, 2, .03, .12); }, over() { tone(980, 900, .03, .08, 'triangle'); }, pop() { tone(420, 900, .07, .3); },
  // the FrameDrop opening: a rising swell, a deep hit, a warm chord and a sparkle of bells
  logo() { const t = now(); hiss(220, 5200, .8, 1.15, .32, 'bandpass', t, D, .95); tone(46, 92, 1.1, .3, 'sawtooth', t, D, 1); const h = t + 1.15; tone(98, 34, 1.7, 1, 'sine', h, D, .004); tone(62, 40, 1.1, .5, 'triangle', h); hiss(1500, 90, .6, .7, .85, 'lowpass', h); for (const [n, v] of [[-24, .2], [-12, .16], [-5, .12], [0, .12], [4, .1], [7, .09], [12, .06]]) for (const d of [-.6, .7]) { const f = st(293.7, n) * (1 + d * .004); tone(f, f, 3.2, v * .5, 'sawtooth', h, lp(), .07); } [0, 7, 12, 16, 19, 24].forEach((n, i) => bell(st(587.3, n), h + .25 + i * .085, .11, 1.5)); },
  start() { const t = now(); tone(110, 38, .9, .8); hiss(900, 120, .6, .5, .6, 'lowpass'); elathalam(t, .8, 1.3); [0, 4, 7, 12].forEach((n, i) => bell(st(523, n), t + .05 + i * .07, .2, .8)); for (let i = 0; i < 5; i++) chenda(t + i * .07, .4 + i * .1, 1 + i * .05); },
  whoosh() { hiss(300, 2600, 1, .4, .3, 'bandpass', now(), D, .2); },
  throw() { hiss(700, 2800, 1.4, .13, .5); tone(300, 540, .08, .1); hiss(5200, 3400, .8, .05, .12); },
  big() { hiss(260, 1300, 1, .3, .75); tone(130, 320, .24, .3); tone(80, 60, .2, .3); },
  splat() { const k = .9 + R() * .25; hiss(2400 * k, 420, .8, .13, .65, 'lowpass'); hiss(4200 * k, 1800, .7, .05, .3); tone(170 * k, 70, .09, .4); },
  hitMe() { hiss(1800, 240, .7, .26, 1, 'lowpass'); tone(150, 48, .24, .9); hiss(5000, 2200, .6, .08, .45); tone(68, 40, .3, .5, 'triangle'); },
  hit(n = 0) { const t = now(); tone(1150 + n * 60, 900, .05, .24, 'square'); bell(720 + n * 90, t, .22, .2); tone(200, 90, .1, .4); }, head() { const t = now(); tone(1900, 1500, .06, .26, 'square'); bell(1320, t, .3, .5); bell(1980, t + .05, .24, .6); tone(170, 60, .16, .6); hiss(3400, 700, .7, .14, .5, 'lowpass'); },
  ko(n = 1) { const t = now(); tone(120, 40, .4, .8); hiss(1800, 200, .7, .35, .6, 'lowpass'); [0, 4, 7, 12, 16].forEach((s, i) => bell(st(523, s + Math.min(6, n * 2)), t + .05 + i * .055, .28, .6)); elathalam(t + .3, .45, .8); },
  freeze() { const t = now(); tone(120, 40, .35, .7); hiss(900, 200, .7, .3, .7, 'lowpass'); for (let i = 0; i < 9; i++) bell(1900 + R() * 2600, t + i * .028, .06, .35); },
  out() { const t = now(); A.duck(.15, 1.6); tone(140, 30, 1.3, 1); hiss(1400, 90, .7, .8, .9, 'lowpass'); [0, -2, -5, -8].forEach((n, i) => { tone(st(330, n), st(330, n), .3, .16, 'triangle', t + .25 + i * .2); tone(st(165, n), st(165, n), .34, .14, 'sawtooth', t + .25 + i * .2, lp(600)); }); },
  dump() { hiss(420, 90, .6, .95, 1.1, 'lowpass', now(), D, .1); tone(90, 32, .55, .9, 'sine', now() + .34); hiss(2600, 500, .7, .4, .6, 'lowpass', now() + .36); }, roll() { hiss(140, 90, .8, .5, .9, 'lowpass', now(), D, .15); tone(48, 42, .4, .5, 'triangle'); }, bump() { tone(120, 40, .4, 1); hiss(900, 160, .7, .3, .9, 'lowpass'); },
  shake() { hiss(3600, 2200, 1, .2, .3); }, rustle() { for (let i = 0; i < 4; i++) hiss(3000 + R() * 2400, 1800, 1.4, .06, .22, 'bandpass', now() + i * .05); }, empty() { tone(230, 180, .05, .2, 'square'); tone(180, 140, .05, .16, 'square', now() + .07); },
  block() { tone(520, 300, .1, .3, 'triangle'); bell(1400, now(), .16, .3); hiss(1800, 700, 2, .09, .4); }, wall() { const t = now(); for (let i = 0; i < 4; i++) { hiss(700 + i * 120, 260, 1, .1, .6, 'lowpass', t + i * .045); tone(120 + i * 20, 70, .08, .4, 'sine', t + i * .045); } }, crack() { hiss(1600, 300, .8, .3, .8, 'lowpass'); for (let i = 0; i < 5; i++) hiss(2600, 900, 1, .04, .4, 'bandpass', now() + R() * .16); tone(110, 50, .2, .5); },
  step(ice) { if (ice) { hiss(5200 + R() * 900, 3400, 2, .05, .16); return; } const k = .85 + R() * .3; hiss(1500 * k, 700, 1.2, .05, .3, 'bandpass'); hiss(3300 * k, 1700, 1.6, .06, .16, 'bandpass', now() + .025); }, wood() { tone(150 + R() * 40, 90, .06, .3, 'triangle'); hiss(900, 400, 1.4, .04, .16); }, slide() { hiss(2400, 700, .9, .5, .4, 'bandpass', now(), D, .03); }, jump() { hiss(900, 1800, 1.2, .12, .2); tone(200, 330, .1, .12); }, land() { hiss(1200, 300, .9, .1, .45, 'lowpass'); tone(110, 60, .09, .35); }, boing() { const t = now(); tone(140, 520, .22, .5, 'triangle', t); tone(280, 900, .2, .16, 'square', t, lp(1800)); chenda(t, .9, .8); },
  can(k = 0) { const t = now(); hiss(6400, 3400, 1.4, .22, .3, 'highpass'); tone(1900, 1200, .03, .3, 'square'); (k === 0 ? [0, 4, 7, 12] : k === 1 ? [0, 3, 7, 10, 12] : k === 2 ? [0, 5, 10, 15] : k === 3 ? [0, 7, 12] : [-12, -5, 0]).forEach((s, i) => bell(st(784, s), t + .1 + i * .06, .2, .45)); }, burp() { voice([[0, 95, 420, 900, 0], [.03, 110, 520, 950, 1], [.16, 84, 480, 860, .9], [.3, 70, 400, 760, 0]], .8); }, sneeze() { voice([[0, 300, 700, 1200, 0], [.08, 360, 800, 1300, .6], [.22, 420, 860, 1350, .7], [.26, 430, 860, 1350, 0]], .6); hiss(4200, 1200, .7, .22, .8, 'bandpass', now() + .28); },
  hide() { hiss(2600, 1200, 1.2, .16, .3); tone(420, 210, .14, .16, 'triangle'); }, heart() { const t = now(); tone(62, 44, .13, .8, 'sine', t); tone(56, 40, .15, .6, 'sine', t + .19); }, warn() { const t = now(); for (let i = 0; i < 2; i++) { tone(196, 185, .42, .2, 'sawtooth', t + i * .55, lp(900), .05); tone(294, 277, .42, .13, 'sawtooth', t + i * .55, lp(900), .05); } hiss(300, 900, .8, 1.2, .4, 'bandpass', t, D, .5); },
  gift() { const t = now(); [0, 4, 7, 12, 19].forEach((s, i) => bell(st(784, s), t + i * .06, .2, .4)); }, unlock() { const t = now(); [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => bell(st(523, s), t + i * .07, .24, .7)); elathalam(t + .45, .4, 1); },
  santa() { const t = now(); for (let i = 0; i < 26; i++) hiss(6800 + R() * 1800, 5200, 3, .05, .22 * Math.sin((i + 1) / 27 * 3.14), 'bandpass', t + i * .16); for (const [d, l] of [[.25, .13], [.45, .32]]) { tone(520, 505, l, .2, 'square', t + d); tone(660, 640, l, .14, 'square', t + d); } for (let i = 0; i < 3; i++) { const T = 1.15 + i * .34; voice([[0, 128 - i * 8, 420, 800, 0], [.05, 132 - i * 8, 480, 860, 1], [.2, 104 - i * 6, 420, 780, .7], [.27, 96, 400, 740, 0]], .9, t + T); } },
  count(n) { const t = now(); chenda(t, .9, n > 1 ? 1 : 1.15); chenda(t + .09, .5, 1.3); tone(90, 50, .2, .6); }, go() { const t = now(); for (let i = 0; i < 6; i++) chenda(t + i * .05, .5 + i * .07, 1 + i * .06); elathalam(t + .3, .9, 1.1); bell(1046, t + .3, .3, .7); tone(100, 40, .5, .8, 'sine', t + .3); }, left() { const t = now(); bell(880, t, .2, .4); bell(660, t + .12, .2, .5); },
  end() { const t = now(); tone(110, 36, .9, .8); elathalam(t, .9, 1.6); S.crowd(); }, win() { const t = now(); [[0, 0], [0, .15], [0, .3], [4, .45], [7, .75], [12, 1.05]].forEach(([n, d]) => { for (const o of [0, 4, 7]) tone(st(392, n + o - (o ? 0 : 0)), st(392, n + o), d > 1 ? 1.1 : .16, .11, 'sawtooth', t + d, lp(2600), .01); chenda(t + d, .8, 1); }); elathalam(t + 1.05, 1, 1.6); }, lose() { const t = now(); [0, -1, -2, -7].forEach((n, i) => tone(st(294, n), st(294, n) * (i > 2 ? .94 : 1), i > 2 ? .8 : .22, .2, 'sawtooth', t + i * .26, lp(1100), .02)); },
  crowd() { const t = now(); hiss(900, 1300, .7, 1.8, .34, 'bandpass', t, D, .35); hiss(1900, 2300, .9, 1.5, .16, 'bandpass', t, D, .3); for (let i = 0; i < 7; i++) { const f = 240 + R() * 260; voice([[0, f, 500, 1500, 0], [.1, f * 1.2, 760, 1500, 1], [.5, f * 1.4, 820, 1600, .8], [.8, f * 1.1, 700, 1400, 0]], .12, t + R() * .6); } for (let i = 0; i < 26; i++) hiss(1500 + R() * 1400, 900, 1.5, .03, .14, 'bandpass', t + .2 + R() * 1.6); },
  boomf() { const t = now(); tone(90, 34, .6, .6); hiss(700, 90, .6, .7, .5, 'lowpass'); for (let i = 0; i < 10; i++) hiss(3200 + R() * 3000, 2000, 2, .04, .16, 'bandpass', t + .25 + R() * .6); },
  // little voices
  ayyo(p = 1) { const f = 330 * p; voice([[0, f, 850, 1250, 0], [.04, f * 1.18, 900, 1300, 1], [.15, f * 1.1, 330, 2300, .8], [.24, f * 1.32, 520, 950, 1], [.46, f * .84, 420, 800, .8], [.56, f * .7, 400, 760, 0]], .75); }, ha(p = 1) { for (let i = 0; i < 4; i++) { const f = (400 - i * 22) * p; voice([[0, f, 800, 1400, 0], [.025, f * 1.1, 880, 1450, 1], [.085, f * .92, 780, 1350, .5], [.11, f * .9, 760, 1300, 0]], .55, now() + i * .125); } },
  yay(p = 1) { const f = 360 * p; voice([[0, f, 330, 2300, 0], [.05, f * 1.1, 420, 2200, .8], [.16, f * 1.5, 820, 1700, 1], [.5, f * 1.7, 860, 1650, .9], [.66, f * 1.3, 800, 1600, 0]], .6); }, oi(p = 1) { const f = 300 * p; voice([[0, f, 480, 900, 0], [.04, f * 1.2, 520, 920, 1], [.18, f * 1.35, 360, 2100, .9], [.3, f * 1.1, 320, 2200, 0]], .7); }, ow(p = 1) { const f = 340 * p; voice([[0, f, 800, 1200, 0], [.02, f * 1.3, 860, 1250, 1], [.12, f, 500, 900, .7], [.2, f * .8, 420, 800, 0]], .5); },
};
function lp(f = 1500) { const b = ac.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.connect(D); return b; }
// v: how loud (0..1), pan: -1 left to 1 right, far: more echo, a: anything the sound itself wants to know
A.play = (k, v = 1, pan = 0, far = 0, a) => {
  if (!ac || ac.state !== 'running' || muted || !S[k] || v < .02) return; const g = ac.createGain(), e = ac.createGain(); g.gain.value = Math.min(1.4, v); let last = g; if (ac.createStereoPanner && Math.abs(pan) > .03) { const p = ac.createStereoPanner(); p.pan.value = clamp(pan, -1, 1) * .85; g.connect(p); last = p; } last.connect(sfx); e.gain.value = .12 + far * .5; last.connect(e); e.connect(rev); D = g; try { S[k](a); } catch {} setTimeout(() => { try { last.disconnect(); g.disconnect(); e.disconnect(); } catch {} }, 5200);
};

// ---------------- music ----------------
const N = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11}, hz = s => { const m = /^([A-G])([b#]?)(\d)$/.exec(s); return 440 * 2 ** ((N[m[1]] + (m[2] === 'b' ? -1 : m[2] ? 1 : 0) + (m[3] - 4) * 12 - 9) / 12); };
const parse = s => { const o = []; let p = 0; for (const w of s.trim().split(/\s+/)) { const [n, l] = w.split(':'); if (n !== '-') o.push([p, hz(n), +l]); p += +l; } return {n: o, len: Math.round(p)}; }; // lengths in eighth notes
const deckA = 'C5:3 Bb4:1 A4:2 G4:2 F4:2 G4:2 A4:2 F4:2 G4:1 A4:1 Bb4:1 G4:1 A4:3 G4:1 F4:2 E4:2 F4:4 ', deckB = 'G4:3 A4:1 Bb4:2 G4:2 A4:3 Bb4:1 C5:2 G4:2 A4:1 B4:1 C5:2 D5:1 E5:1 F5:2 E5:2 D5:2 C5:4 ', deckC = 'C5:3 Bb4:1 A4:2 G4:2 F4:2 G4:2 A4:2 F4:2 D5:1 D5:1 D5:1 D5:1 C5:3 Bb4:1 A4:2 G4:2 F4:4 ';
const jb1 = 'A4:2 A4:2 A4:4 A4:2 A4:2 A4:4 A4:2 C5:2 F4:3 G4:1 A4:8 Bb4:2 Bb4:2 Bb4:3 Bb4:1 Bb4:2 A4:2 A4:2 A4:1 A4:1 ';
const joy = 'C5:2 B4:1.5 A4:.5 G4:3 F4:1 E4:2 D4:2 C4:3 G4:1 A4:3 A4:1 B4:3 B4:1 C5:3 C5:1 C5:1 B4:1 A4:1 G4:1 G4:1.5 F4:.5 E4:1 C5:1 C5:1 B4:1 A4:1 G4:1 G4:1.5 F4:.5 E4:1 E4:1 E4:1 E4:1 E4:1 E4:.5 F4:.5 G4:3 F4:.5 E4:.5 D4:1 D4:1 D4:1 D4:.5 E4:.5 F4:3 E4:.5 D4:.5 C4:1 C5:2 A4:1 G4:1.5 F4:.5 E4:1 F4:1 E4:2 D4:2 C4:4 -:4 ';
const wish = 'F4:2 F4:1 G4:1 F4:1 E4:1 D4:2 D4:2 D4:2 G4:2 G4:1 A4:1 G4:1 F4:1 E4:2 C4:2 C4:2 A4:2 A4:1 Bb4:1 A4:1 G4:1 F4:2 D4:2 C4:1 C4:1 D4:2 G4:2 E4:2 F4:4 C4:2 ', wish2 = 'F4:2 F4:2 F4:2 E4:4 E4:2 F4:2 E4:2 D4:2 C4:4 G4:2 A4:2 G4:2 F4:2 C5:2 C4:2 C4:1 C4:1 D4:2 G4:2 E4:2 F4:4 C4:2 ';
const m4 = (a, b, c, d) => `${a}:2 ${b}:1 ${a}:1 ${c}:2 `.repeat(d || 4), bells = m4('Bb4', 'A4', 'G4') + m4('Bb4', 'A4', 'G4') + m4('D5', 'C5', 'Bb4') + 'G5:2 F5:1 G5:1 D5:2 Eb5:2 D5:1 Eb5:1 C5:2 D5:2 C5:1 D5:1 Bb4:2 A4:2 G4:1 A4:1 F#4:2 ' + 'G4:1 A4:1 Bb4:1 C5:1 D5:1 Eb5:1 F5:2 Eb5:1 D5:1 C5:2 Bb4:1 C5:1 D5:1 Bb4:1 A4:1 G4:1 F#4:1 G4:1 A4:1 Bb4:1 A4:1 F#4:1 ';
const SONGS = {
  deck: {m: parse(deckA + deckA + deckB + deckC), b: 4, c: 'F F F F C F C F  F F F F C F C F  C C F F F G C C  F F F F Bb F C F'}, jingle: {m: parse(jb1 + 'A4:2 G4:2 G4:2 A4:2 G4:4 C5:4 ' + jb1 + 'C5:2 C5:2 Bb4:2 G4:2 F4:8 '), b: 4, c: 'F F F F F F F F Bb Bb F F G G C C  F F F F F F F F Bb Bb F F C C F F'},
  joy: {m: parse(joy), b: 4, c: 'Cm Cm G Cm F G Cm Cm Cm Cm Cm Cm Cm G G Cm Cm G Cm Cm'}, wish: {m: parse(wish + wish + wish2 + wish), b: 6, c: 'F Bb G C A Dm Bb F F Bb G C A Dm Bb F F C G C F F C F F Bb G C A Dm Bb F'}, bells: {m: parse(bells), b: 6, c: 'Gm Gm Gm Gm Gm F Eb D Gm F Eb D Gm Eb Cm2 D Gm Bb Gm D'},
};
const CH = {F: ['F2', 'A3', 'C4', 'F4'], C: ['C2', 'G3', 'Bb3', 'E4'], Cm: ['C2', 'G3', 'C4', 'E4'], G: ['G2', 'G3', 'B3', 'D4'], Bb: ['Bb2', 'Bb3', 'D4', 'F4'], A: ['A2', 'A3', 'C#4', 'E4'], Dm: ['D2', 'A3', 'D4', 'F4'], Gm: ['G2', 'G3', 'Bb3', 'D4'], Eb: ['Eb2', 'G3', 'Bb3', 'Eb4'], D: ['D2', 'A3', 'C4', 'F#4'], Cm2: ['C2', 'G3', 'C4', 'Eb4']}; for (const k in CH) CH[k] = CH[k].map(hz); for (const k in SONGS) SONGS[k].c = SONGS[k].c.trim().split(/\s+/);
// how each place sounds: song, beats per minute, who plays the tune, how hard the drums go
const STY = {
  title: {s: 'deck', bpm: 92, lead: 'bell', drum: 0, pad: 1}, room: {s: 'deck', bpm: 112, lead: 'pluck', drum: .4, pad: 0},
  m0: {s: 'jingle', bpm: 136, lead: 'pluck', drum: 1, pad: 0}, m1: {s: 'joy', bpm: 118, lead: 'marimba', drum: .7, pad: 1}, m2: {s: 'deck', bpm: 142, lead: 'flute', drum: .8, pad: 0}, m3: {s: 'wish', bpm: 176, lead: 'organ', drum: .9, pad: 0},
  storm: {s: 'bells', bpm: 190, lead: 'bell2', drum: 1.2, pad: 1}, end: {s: 'jingle', bpm: 126, lead: 'pluck', drum: 1, pad: 0},
};
let mode = '', stepN = 0, next = 0, timer = 0, quiet = 1;
const LEAD = {
  bell: (f, t, l) => bell(f * 2, t, .28, .4 + l * .16, mus), bell2: (f, t, l) => { bell(f * 2, t, .24, .22 + l * .1, mus); tone(f, f, .1 + l * .06, .14, 'sawtooth', t, lpm(1700), .004); tone(f / 2, f / 2, .1 + l * .06, .14, 'sawtooth', t, lpm(900), .004); },
  pluck: (f, t, l) => { const d = .2 + l * .09; tone(f * 2, f * 2, d, .4, 'triangle', t, mus, .003); tone(f * 4, f * 4, d * .5, .13, 'sine', t, mus, .002); tone(f, f, d, .2, 'triangle', t, mus, .003); }, marimba: (f, t, l) => { tone(f * 2, f * 2, .22 + l * .05, .45, 'sine', t, mus, .002); tone(f * 7.9, f * 7.9, .05, .14, 'sine', t, mus, .001); tone(f, f, .3, .2, 'sine', t, mus, .002); },
  flute: (f, t, l) => { const d = .1 + l * .13; tone(f * 2, f * 2, d, .27, 'triangle', t, mus, .03); tone(f * 4, f * 4, d, .05, 'sine', t, mus, .04); hiss(f * 4, f * 4, 9, d * .6, .1, 'bandpass', t, mus, .02); }, organ: (f, t, l) => { const d = .08 + l * .1; for (const [k, v] of [[1, .12], [2, .16], [2.01, .12], [4, .05]]) tone(f * k, f * k, d, v, 'square', t, lpm(2400), .012); },
};
let lpN = {}; const lpm = f => { if (!lpN[f]) { lpN[f] = ac.createBiquadFilter(); lpN[f].type = 'lowpass'; lpN[f].frequency.value = f; lpN[f].connect(mus); } return lpN[f]; };
function sched() {
  if (!ac || ac.state !== 'running' || !mode || muted || vol.m < .02) { if (ac) next = Math.max(next, now() + .05); return; } if (next < now() - .3) next = now() + .05;
  while (next < now() + .18) {
    const q = STY[mode], s = SONGS[q.s], e8 = 60 / q.bpm / 2, k = stepN, t = next, B = s.b, bar = k % (B === 4 ? 8 : 6), ch = CH[s.c[(k / B | 0) % s.c.length]], dr = q.drum;
    for (const [p, f, l] of s.m.n) if (p >= k && p < k + 1) LEAD[q.lead](f, t + (p - k) * e8, l);
    if (q.pad && k % B === 0) for (const f of ch.slice(1)) for (const d of [.997, 1.003]) tone(f * d, f * d, e8 * B * .95, .045, 'sawtooth', t, lpm(700), .25);
    if (B === 4) { if (k % 2 === 0) tone(ch[0] * (bar === 6 ? 1.5 : 1), ch[0], dr ? .2 : .7, dr ? .6 : .3, 'triangle', t, mus, .005); if (k % 2 && dr) for (const f of ch.slice(1)) tone(f, f, .07, .1, 'square', t, lpm(2400), .003); }
    else { if (bar === 0 || (mode === 'storm' && bar === 3)) tone(ch[0], ch[0], .3, .7, 'triangle', t, mus, .005); if (bar === 2 || bar === 4) for (const f of ch.slice(1)) tone(f, f, .08, .1, 'square', t, lpm(2400), .003); }
    hiss(7800, 6600, 2.5, .045, (k % 2 ? .13 : .26) * (dr ? 1 : .55), 'bandpass', t, mus);
    if (dr) { const pat = B === 4 ? [1, 0, .5, .5, 1, .4, .7, .5] : [1, 0, .5, .4, .7, .4], v = pat[bar] * dr; if (v) chenda(t, .46 * v, B === 4 && bar === 4 ? .86 : 1.08, mus); if (dr > .8 && bar % 2) chenda(t + e8 / 2, .18 * dr, 1.3, mus); if (bar === (B === 4 ? 4 : 3)) elathalam(t, .2 * dr, .16, mus); if (dr > 1 && bar % 3 === 0) tone(95, 44, .22, .8, 'sine', t, mus, .002); if (k % (B * 8) === B * 7) for (let i = 0; i < 6; i++) chenda(t + i * e8 * .66, .3 + i * .05, 1 + i * .07, mus); }
    next += e8; stepN++; if (stepN >= s.m.len) stepN = 0;
  }
}
A.music = m => { if (m === mode) return; if (!mode || STY[m] === undefined || STY[m].s !== STY[mode].s) stepN = 0; mode = STY[m] ? m : ''; if (!timer) timer = setInterval(sched, 40); }; void quiet;
