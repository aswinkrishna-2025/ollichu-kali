// The players: eight characters, one skinned mesh each, built from coloured shapes. Big heads, big hats, easy to tell apart from far away.
import * as THREE from '../vendor/three.module.min.js';
import {Build, lit, litSide, paperStar, srand, rr} from './geo.js';

const PI = Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k;
export const TOPS = [0xe2362f, 0x2f7bea, 0x2fa45a, 0xf7b81f, 0x8b46d6, 0xf4752a, 0xf06aa8, 0x17a5a2, 0x9ccc2e, 0x3a3550];
export const TRIM = [0xfff4e4, 0xffd34a, 0xff5a4a, 0x2f6fd8, 0xffcf4a, 0x14787c, 0xffffff, 0xffa53a, 0x7a3fc0, 0xffc83a];
export const CSS = ['#ff5a50', '#4d95ff', '#3fc672', '#ffc93a', '#a765f0', '#ff8c42', '#ff85bd', '#28c4c0', '#b4e04a', '#8a84a8'];
export const HATS = 10, SNOW = 0xf6f9ff;
const HAIR = 0x1f1822, GREY = 0xd9dbe6, WHITE = 0xffffff, BOOT = 0x4a2f3c, CLOTH = 0xfdf8ec, GOLDB = 0xe0a92e;

// who you can play as. st: speed, power, toughness out of 5. The numbers that matter in the fight are in sim.js
export const CHARS = [
  {n: 'UNNI', t: 'All-rounder', d: 'Carries 8 snowballs instead of 6', sk: 0xdb9a66, st: [3, 3, 3], c: 0, h: 0},
  {n: 'AMMU', t: 'Quick feet', d: 'Runs and slides faster than anyone', sk: 0xf2be94, st: [5, 3, 2], c: 6, h: 2},
  {n: 'KUTTAPPAN', t: 'Tough one', d: 'Starts with 125 health, a little slower', sk: 0xc98652, st: [2, 3, 5], c: 2, h: 1},
  {n: 'AMMACHI', t: 'Deadly aim', d: 'Her headshots hurt much more', sk: 0xdb9a66, st: [2, 5, 3], c: 4, h: -1},
  {n: 'CAPTAIN JOY', t: 'Strong arm', d: 'Snowballs fly faster and hit harder', sk: 0x8c5535, st: [3, 5, 2], c: 1, h: -1},
  {n: 'CHAYA RAJAN', t: 'Hot tea', d: 'Health comes back twice as fast', sk: 0xb97747, st: [3, 3, 4], c: 7, h: -1},
  {n: 'FROSTY', t: 'Snow master', d: 'Builds 4 snow walls instead of 2', sk: SNOW, st: [3, 3, 3], c: 5, h: 6},
  {n: 'SANTA', t: 'Lucky bag', d: 'Every can works better and lasts longer', sk: 0xf2be94, st: [2, 4, 4], c: 0, h: 0},
];
export const HATN = ['Santa cap', 'Elf cap', 'Reindeer', 'Farmer hat', 'Paper star', 'Tender coconut', 'Plum cake', 'Elephant', 'Umbrella', 'Champion crown'];

function hat(b, h, top, trim) {
  if (h === 0) { b.tor(0xffffff, 0, 1.4, -.02, .3, .085, PI / 2 - .12, 14); b.cyl(0xd9262b, 0, 1.56, -.06, .3, .32, .17, 12, 0, -.16, 0, 0, true); b.rod(0xd9262b, [0, 1.7, -.1], [.2, 1.84, -.2], .17, .1, 9, 0); b.rod(0xc51f25, [.2, 1.84, -.2], [.42, 1.66, -.22], .1, .06, 8, 0); b.sph(0xffffff, .45, 1.6, -.22, .11, .11, .11, 9, 0); }
  else if (h === 1) { b.tor(0xd9262b, 0, 1.4, -.02, .31, .075, PI / 2 - .1, 14); b.cyl(0x1f9a4c, 0, 1.68, -.06, .31, .56, .03, 10, 0, -.16, 0, 0, true); b.sph(0xffd34a, 0, 1.98, -.11, .08, .08, .08, 8, 0); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; b.cyl(0xffd34a, Math.cos(a) * .3, 1.33, Math.sin(a) * .3 - .02, .01, .14, .07, 4, a, 0, 0, 0); } for (const s of [-1, 1]) b.cyl(0xf2be94, s * .42, 1.24, 0, .08, .26, .001, 6, 0, 0, -s * 1.1, 0); }
  else if (h === 2) { b.tor(0x8a5530, 0, 1.4, -.02, .32, .07, PI / 2 - .1, 14); for (const s of [-1, 1]) { b.rod(0x9a6438, [s * .2, 1.42, -.04], [s * .36, 1.8, -.08], .055, .045, 6, 0); b.rod(0x9a6438, [s * .3, 1.64, -.06], [s * .54, 1.74, .02], .045, .03, 6, 0); b.rod(0x9a6438, [s * .36, 1.8, -.08], [s * .28, 2, -.04], .045, .025, 6, 0); b.rod(0x9a6438, [s * .36, 1.8, -.08], [s * .56, 1.96, -.12], .045, .025, 6, 0); b.sph(0xa87042, s * .38, 1.36, -.02, .14, .08, .05, 7, 0, 0, s * .5); } b.sph(0xff2d2d, 0, 1.17, .37, .085, .085, .085, 9, 0); }
  else if (h === 3) { b.cyl(0xd9b06a, 0, 1.53, -.02, .66, .3, .06, 16, 0, -.08, 0, 0); b.tor(0xb98a44, 0, 1.4, 0, .65, .03, PI / 2 - .08, 18); b.tor(0xb98a44, 0, 1.53, -.02, .35, .02, PI / 2 - .08, 14); b.tor(0xd9262b, 0, 1.46, -.01, .5, .022, PI / 2 - .08, 16); b.sph(0xb98a44, 0, 1.7, -.04, .06, .05, .06, 7, 0); }
  else if (h === 4) { b.tor(0xffd34a, 0, 1.4, -.02, .3, .05, PI / 2 - .1, 14); b.rod(0x8a5530, [0, 1.42, -.03], [0, 1.62, -.04], .03, .03, 5, 0); b.push(0, 1.92, -.04); paperStar(b, .42, 0xff4a3a, 0xffd34a, false); b.pop(); }
  else if (h === 5) { b.dome(0x5fa23c, 0, 1.4, -.02, .4, .38, .39, 12, 0); b.dome(0x76b84a, 0, 1.52, -.02, .32, .32, .31, 10, 0); b.cyl(0xfdfbf0, 0, 1.84, -.03, .13, .05, .12, 10, 0, 0, 0, 0); b.rod(0xff4a4a, [.03, 1.84, 0], [.14, 2.14, .04], .025, .025, 6, 0); b.rod(0xffffff, [.14, 2.14, .04], [.26, 2.18, .08], .025, .025, 6, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; b.tri([0xffd34a, 0xff5a8a][i % 2], [-.12, 2.1, -.06], [-.12 + Math.cos(a) * .17, 2.02, -.06 + Math.sin(a) * .17], [-.12 + Math.cos(a + 1.047) * .17, 2.02, -.06 + Math.sin(a + 1.047) * .17], true, 0); } b.rod(0x8a5530, [-.06, 1.84, -.04], [-.12, 2.1, -.06], .012, .012, 4, 0); }
  else if (h === 6) { b.cyl(0x5a2f1c, 0, 1.5, -.03, .36, .26, .34, 16, 0, -.08, 0, 0, true); b.cyl(0xfff6ea, 0, 1.65, -.04, .365, .1, .33, 16, 0, -.08, 0, 0, true); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; b.sph(0xfff6ea, Math.cos(a) * .345, 1.56 - (i % 3) * .035, Math.sin(a) * .345 - .03, .065, .1, .05, 7, 0); } for (let i = 0; i < 7; i++) { const a = i * 2.4; b.sph([0xd9262b, 0x2fa45a, 0xffc53a][i % 3], Math.cos(a) * .22, 1.71, Math.sin(a) * .22 - .04, .045, .04, .045, 6, 0); } b.cyl(0xffffff, 0, 1.82, -.05, .035, .22, .035, 7, 0, 0, 0, 0); b.sph(0xffb52a, 0, 1.98, -.05, .04, .08, .04, 7, 0); }
  else if (h === 7) { const E = 0x8a879e; b.dome(E, 0, 1.36, -.04, .39, .36, .39, 12, 0); for (const s of [-1, 1]) { b.sph(0x9c99b2, s * .46, 1.48, -.06, .24, .27, .05, 9, 0, 0, s * .15); b.sph(0xf3b9c4, s * .47, 1.47, -.02, .15, .18, .03, 8, 0, 0, s * .15); b.sph(0x17131c, s * .15, 1.58, .27, .04, .05, .03, 6, 0); b.rod(0xfff4e0, [s * .13, 1.44, .34], [s * .17, 1.46, .54], .035, .012, 5, 0); } b.rod(E, [0, 1.5, .32], [0, 1.54, .54], .1, .08, 7, 0); b.rod(E, [0, 1.54, .54], [0, 1.78, .64], .08, .06, 7, 0); b.sph(0xffc83a, 0, 1.64, .28, .1, .14, .05, 7, 0); b.sph(0xd9262b, 0, 1.66, .32, .035, .035, .03, 6, 0); }
  else if (h === 8) { b.rod(0x8a5530, [0, 1.42, -.03], [0, 1.78, -.03], .025, .025, 5, 0); b.tor(0x3a3550, 0, 1.42, -.02, .3, .04, PI / 2 - .1, 12); const c = [0xe2362f, 0xffd34a, 0x2fa45a, 0x2f7bea]; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, a2 = (i + 1) / 8 * 6.283, m = [Math.cos(a) * .4, 1.8, Math.sin(a) * .4 - .03], n = [Math.cos(a2) * .4, 1.8, Math.sin(a2) * .4 - .03], p = [Math.cos(a) * .68, 1.6, Math.sin(a) * .68 - .03], q = [Math.cos(a2) * .68, 1.6, Math.sin(a2) * .68 - .03]; b.tri(c[i % 4], [0, 1.9, -.03], n, m, true, 0); b.quad(c[i % 4], m, n, q, p, true, 0); } b.sph(0xffd34a, 0, 1.94, -.03, .05, .07, .05, 6, 0); }
  else if (h === 9) { b.cyl(0xffc42e, 0, 1.45, -.03, .31, .16, .34, 14, 0, -.08, 0, 0); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + PI / 2; b.cyl(0xffd34a, Math.cos(a) * .33, 1.62, Math.sin(a) * .33 - .04, .095, .24, .001, 4, a, 0, 0, 0); b.sph([0xff4a6a, 0x59c8ff, 0x7dff9a][i % 3], Math.cos(a) * .335, 1.47, Math.sin(a) * .335 - .03, .045, .045, .045, 6, 0); } b.push(0, 1.72, .28); paperStar(b, .24, 0xfff2a8, 0xffb01e, false); b.pop(); b.dome(0xd9262b, 0, 1.46, -.03, .28, .22, .28, 10, 0); }
}
function face(b, e, sk, o = {}) {
  const x = o.dz || 0, br = o.brow || HAIR; for (const s of [-1, 1]) { e.sph(0x1b1322, s * .125, 1.2, .285 + x, .052, .078, .04, 9, 0); e.sph(WHITE, s * .125 + .018, 1.232, .318 + x, .018, .022, .012, 6, 0); b.box(br, s * .13, 1.325, .3 + x, .11, o.thick ? .04 : .026, .03, 0, 0, s * (o.sad ? -.35 : o.bold ? .2 : -.12), 0); b.sph(0xff8a80, s * .215, 1.105, .248 + x, .058, .036, .03, 7, 0); }
  if (!o.carrot) b.sph(sk, 0, 1.135, .335 + x, .04, .032, .035, 7, 0); if (o.beard) return; if (o.sad) b.sph(0x6a2430, 0, 1.04, .29 + x, .05, .04, .03, 8, 0); else { b.sph(0x7a2432, 0, 1.055, .286 + x, .078, .042, .034, 9, 0); b.box(WHITE, 0, 1.08, .305 + x, .1, .022, .03, 0, 0, 0, 0); }
}
const geos = new Map();
function skin(parts) {
  const P = [], N = [], C = [], I = [], W = []; for (const [b, k] of parts) { for (const v of b.pos) P.push(v); for (const v of b.nor) N.push(v); for (const v of b.col) C.push(v); for (let i = 0; i < b.pos.length / 3; i++) { I.push(k, 0, 0, 0); W.push(1, 0, 0, 0); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4)); return g;
}
const hatOf = L => L.h >= 0 && L.h < HATS ? L.h : CHARS[L.k % 8].h;
function kidGeo(L) {
  const key = 'k' + [L.k, L.c, L.h]; if (geos.has(key)) return geos.get(key);
  const k = L.k % 8, T = TOPS[L.c % 10], R = TRIM[L.c % 10], sk = CHARS[k].sk, h = hatOf(L), B = new Build(0), H = new Build(0), A = [new Build(0), new Build(0)], G = [new Build(0), new Build(0)], E = new Build(0), bw = [1, .95, 1.24, 1.04, 1.02, 1.05, 1.2, 1.26][k];
  // body
  const shirt = k === 3 ? CLOTH : k === 5 ? 0xf2f0ea : k === 6 ? SNOW : T; B.sph(shirt, 0, .7, k === 7 || k === 2 ? .02 : 0, .275 * bw, .3, .225 * bw, 14, 0);
  if (k === 0 || k === 1) { B.tor(R, 0, .64, 0, .262 * bw, .036, PI / 2, 16); B.tor(R, 0, .92, .01, .19, .075, PI / 2 + .1, 14); B.rod(R, [-.1, .9, .2], [-.16, .62, .27], .06, .05, 6, 0); B.box(R, -.165, .58, .275, .1, .08, .04, 0, -.1, 0, 0); }
  if (k === 2) { for (const y of [.58, .7, .82]) B.tor(R, 0, y, .02, .335 - Math.abs(y - .7) * .3, .026, PI / 2, 16); B.tor(T, 0, .93, .01, .2, .06, PI / 2, 14); }
  if (k === 3) { B.tor(T, 0, .84, .02, .24, .09, PI / 2 + .25, 14); B.rod(T, [-.2, .84, .12], [.12, .46, .24], .09, .07, 7, 0); B.rod(T, [.2, .86, -.05], [-.1, .5, -.24], .09, .06, 7, 0); B.tor(0xffd34a, 0, .93, .04, .15, .02, PI / 2 + .3, 12); }
  if (k === 4) { B.box(WHITE, 0, .72, .222, .05, .2, .03, 0, 0, -.2, 0); B.box(WHITE, -.035, .81, .222, .13, .04, .03, 0, 0, 0, 0); B.box(WHITE, .0, .74, -.226, .06, .24, .03, 0, 0, .2, 0); B.box(WHITE, -.02, .85, -.222, .16, .05, .03, 0, 0, 0, 0); B.tor(R, 0, .93, .01, .17, .045, PI / 2, 14); for (const s of [-1, 1]) B.rod(R, [s * .24, .9, .06], [s * .26, .52, .06], .03, .03, 5, 0); }
  if (k === 5) { B.box(T, -.13, .72, .2, .14, .42, .08, .3, 0, 0, 0); B.box(T, .13, .72, .2, .14, .42, .08, -.3, 0, 0, 0); B.sph(T, 0, .71, -.03, .29, .29, .22, 12, 0); for (const z of [.13, -.16]) B.rod(0xe2362f, [-.19, .97, z * .4], [-.24, .56, z * 1.7], .075, .06, 6, 0); B.box(WHITE, -.235, .6, .22, .13, .03, .04, 0, 0, 0, 0); }
  if (k === 6) { B.sph(SNOW, 0, .44, 0, .36, .27, .34, 14, 0); for (const y of [.62, .73, .84]) B.sph(0x2a2230, 0, y, .3 - Math.abs(y - .7) * .2, .03, .03, .02, 6, 0); B.tor(T, 0, .95, .01, .21, .075, PI / 2 + .1, 14); B.rod(T, [-.12, .92, .2], [-.18, .6, .32], .06, .05, 6, 0); B.box(R, -.185, .57, .32, .11, .07, .04, 0, -.1, 0, 0); }
  if (k === 7) { B.tor(WHITE, 0, .46, .02, .34, .055, PI / 2, 16); B.box(WHITE, 0, .72, .285, .09, .44, .04, 0, -.05, 0, 0); B.tor(0x201820, 0, .62, .02, .338, .035, PI / 2, 16); B.box(0xffd34a, 0, .62, .365, .13, .1, .04, 0, 0, 0, 0); B.sph(0x8a5533, .04, .74, -.36, .24, .28, .2, 11, 0); B.tor(0xe0a92e, .04, 1, -.36, .08, .03, PI / 2, 9); B.rod(0x6e4027, [-.22, .9, .16], [.12, .92, -.24], .025, .025, 5, 0); }
  // below the waist
  if (k === 1) { B.cyl(T, 0, .47, 0, .37, .3, .22, 14, 0, 0, 0, 0, true); B.cyl(R, 0, .335, 0, .378, .05, .365, 14, 0, 0, 0, 0); } else if (k === 0) { B.cyl(CLOTH, 0, .46, 0, .27, .3, .245, 12, 0, 0, 0, 0, true); B.cyl(GOLDB, 0, .33, 0, .276, .045, .272, 12, 0, 0, 0, 0); B.box(GOLDB, .05, .46, .255, .05, .28, .02, 0, 0, 0, 0); }
  else if (k === 3) { B.cyl(CLOTH, 0, .4, 0, .31, .42, .25, 13, 0, 0, 0, 0, true); B.cyl(GOLDB, 0, .22, 0, .315, .05, .31, 13, 0, 0, 0, 0); for (let i = 0; i < 3; i++) B.box(0xeee6d4, 0, .4, -.26 - i * .03, .2 - i * .05, .36, .03, 0, .08, 0, 0); } else if (k === 5) { B.cyl(0x2f5fa8, 0, .44, 0, .29, .34, .25, 13, 0, 0, 0, 0, true); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; B.box(0xdfe8ff, Math.cos(a) * .275, .44, Math.sin(a) * .275, .025, .33, .025, -a, 0, 0, 0); } for (const y of [.34, .5]) B.tor(0xdfe8ff, 0, y, 0, .285 - (y - .34) * .1, .012, PI / 2, 14); }
  else if (k === 2 || k === 4) B.cyl(k === 4 ? WHITE : 0x3a4a78, 0, .47, 0, .27 * bw, .24, .25 * bw, 12, 0, 0, 0, 0, true); else if (k === 7) B.cyl(T, 0, .42, 0, .31, .2, .32, 12, 0, 0, 0, 0, true);
  G.forEach((b, i) => { const s = i ? 1 : -1, x = s * (k === 2 || k === 7 ? .15 : .125); if (k === 6) { b.sph(SNOW, x, .16, .03, .15, .16, .17, 10, 0); return; } b.cap(k === 1 ? R : k === 4 ? R : k === 7 ? T : k === 3 ? CLOTH : sk, x, .27, 0, k === 2 || k === 7 ? .092 : .078, .2, 7); b.sph(k === 5 || k === 3 ? 0x6a4428 : k === 4 ? 0xffd34a : k === 7 ? 0x201820 : BOOT, x, .09, .045, .1, .085, .15, 9, 0); if (k !== 5 && k !== 3) b.tor(k === 4 ? T : WHITE, x, .175, .01, .085, .03, PI / 2, 9); });
  // arms
  A.forEach((b, i) => { const s = i ? 1 : -1, w = .24 * (bw > 1.15 ? 1.12 : 1); if (k === 6) { b.rod(0x6a4428, [s * w, .85, 0], [s * .36, .56, .03], .035, .03, 6, 0); b.sph(R, s * .375, .49, .035, .1, .1, .1, 9, 0); b.tor(T, s * .36, .565, .03, .075, .03, PI / 2 - .1, 8); return; }
    const sl = k === 3 ? CLOTH : k === 5 || k === 4 || k === 2 ? T : T; b.rod(sl, [s * w, .85, 0], k === 4 || k === 5 ? [s * .3, .7, .015] : [s * .36, .56, .03], .098, .088, 8, 0); b.sph(sl, s * w, .85, 0, .1, .1, .1, 8, 0); if (k === 4 || k === 5) { b.rod(sk, [s * .3, .7, .015], [s * .36, .56, .03], .07, .065, 7, 0); if (k === 5) b.tor(0xffd34a, s * .355, .55, .03, .07, .014, PI / 2 - .1, 8); else b.tor(WHITE, s * .355, .57, .03, .074, .03, PI / 2 - .1, 8); } else b.tor(k === 7 ? WHITE : R, s * .355, .565, .03, .085, .032, PI / 2 - .1, 8); b.sph(k === 7 ? 0x201820 : k === 3 || k === 4 || k === 5 ? sk : R, s * .375, .49, .035, .1, .1, .1, 9, 0); });
  // head
  H.sph(sk, 0, 1.2, 0, k === 2 ? .37 : .345, .33, .325, 16, 0); if (k !== 6) for (const s of [-1, 1]) H.sph(sk, s * (k === 2 ? .37 : .345), 1.17, -.01, .06, .085, .05, 7, 0); const nohat = h < 0;
  if (k === 6) { H.cyl(0xff8a2a, 0, 1.135, .46, .05, .3, .004, 7, 0, PI / 2, 0, 0); if (nohat) { H.cyl(0x201820, 0, 1.44, -.02, .34, .04, .34, 16, 0, -.08, 0, 0); H.cyl(0x201820, 0, 1.6, -.04, .22, .3, .22, 14, 0, -.08, 0, 0); H.cyl(T, 0, 1.49, -.03, .226, .06, .226, 14, 0, -.08, 0, 0); } }
  else { const hc = k === 3 || k === 7 ? GREY : HAIR; if (k === 2) { H.dome(hc, 0, 1.235, -.03, .385, .33, .35, 14, 0, -.28); H.sph(hc, 0, 1.19, -.12, .345, .28, .26, 12, 0); } else { H.dome(hc, 0, 1.225, -.035, .368, .35, .355, 14, 0, -.34); H.sph(hc, 0, 1.17, -.12, .335, .3, .26, 12, 0); }
    if (k === 1) for (const s of [-1, 1]) { H.sph(hc, s * .39, 1.08, -.1, .11, .13, .11, 8, 0); H.sph(hc, s * .43, .93, -.1, .085, .11, .085, 8, 0); H.sph(R, s * .37, 1.2, -.08, .075, .06, .075, 7, 0); }
    if (k === 3) { H.sph(hc, 0, nohat ? 1.52 : 1.22, nohat ? -.14 : -.42, .15, .13, .14, 10, 0); for (const s of [-1, 1]) { H.tor(0x3a3440, s * .13, 1.19, .315, .092, .016, 0, 14); H.sph(0xffd34a, s * .37, 1.06, 0, .035, .045, .035, 6, 0); } H.box(0x3a3440, 0, 1.2, .335, .07, .016, .016, 0, 0, 0, 0); if (nohat) H.sph(WHITE, .1, 1.54, -.02, .05, .04, .05, 6, 0); }
    if (k === 4) { if (nohat) { for (let i = 0; i < 12; i++) { const a = i * 2.399, r = Math.sqrt(i / 12) * .27; H.cyl(hc, Math.cos(a) * r, 1.52 - r * .5, Math.sin(a) * r - .06, .07, .2, .005, 5, a, Math.sin(a) * .5, -Math.cos(a) * .5, 0); } H.tor(T, 0, 1.37, -.02, .34, .045, PI / 2 - .16, 18); H.sph(WHITE, 0, 1.415, .32, .05, .04, .02, 7, 0); } }
    if (k === 5) { for (const s of [-1, 1]) { H.rod(HAIR, [0, 1.09, .325], [s * .15, 1.075, .285], .045, .03, 7, 0); H.rod(HAIR, [s * .15, 1.075, .285], [s * .2, 1.12, .25], .03, .012, 6, 0); } if (nohat) { H.dome(hc, .04, 1.36, .05, .3, .2, .26, 12, 0, .15, -.12); H.box(0xc8342c, 0, 1.33, .325, .035, .04, .02, 0, 0, 0, 0); } }
    if (k === 2) { for (const s of [-1, 1]) H.sph(sk, s * .2, 1.07, .2, .12, .1, .1, 9, 0); }
    if (k === 7) { H.sph(WHITE, 0, .99, .17, .27, .24, .16, 12, 0); H.sph(WHITE, 0, .86, .2, .17, .18, .11, 10, 0); for (const s of [-1, 1]) { H.sph(WHITE, s * .09, 1.075, .32, .1, .05, .05, 8, 0); H.sph(WHITE, s * .29, 1.08, .06, .1, .18, .12, 8, 0); } H.sph(0xff9f80, 0, 1.135, .35, .055, .05, .05, 7, 0); }
    if (k === 0 && (nohat || h === 4 || h === 2)) for (let i = 0; i < 4; i++) H.sph(HAIR, -.12 + i * .08, 1.5, .1, .07, .07, .09, 6, 0); }
  face(H, E, sk, {brow: k === 3 || k === 7 ? WHITE : HAIR, thick: k === 5 || k === 7 || k === 2, bold: k === 4, beard: k === 7, carrot: k === 6}); if (!nohat) hat(H, h, T, R); if (k === 1) for (const s of [-1, 1]) for (const q of [0, 1]) E.box(0x1b1322, s * (.165 + q * .018), 1.245 - q * .03, .292, .035, .012, .012, 0, 0, s * .5, 0);
  const g = skin([[B, 0], [H, 1], [A[0], 2], [A[1], 3], [G[0], 4], [G[1], 5], [E, 6]]); geos.set(key, g); return g;
}
function snowGeo(lv) { // snow stuck on a player who took hits
  const key = 's' + lv; if (geos.has(key)) return geos.get(key); const B = new Build(0), H = new Build(0), A = [new Build(0), new Build(0)]; srand(5 + lv);
  const bl = (b, x, y, z, r) => { b.ico(SNOW, x, y, z, r, r * .86, r, rr(0, 3), 1, 0); };
  if (lv === 1) { bl(H, -.24, 1.36, .14, .15); bl(H, -.32, 1.2, .1, .11); bl(H, -.1, 1.44, .2, .1); bl(B, .17, .78, .16, .14); bl(B, .08, .68, .22, .09); bl(B, -.06, .76, -.2, .15); bl(A[0], -.3, .74, .02, .12); }
  else { bl(H, .26, 1.34, .12, .17); bl(H, .33, 1.16, .08, .13); bl(H, -.27, 1.36, .1, .17); bl(H, 0, 1.46, .18, .14); bl(H, .02, .95, .2, .11); bl(H, -.32, 1.15, .1, .13); bl(H, .1, 1.3, -.3, .16); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; bl(B, Math.cos(a) * .28, rr(.5, .82), Math.sin(a) * .23, rr(.12, .17)); } for (const s of [0, 1]) { const k = s ? 1 : -1; bl(A[s], k * .28, .78, 0, .13); bl(A[s], k * .34, .62, .03, .12); } }
  const g = skin([[B, 0], [H, 1], [A[0], 2], [A[1], 3]]); geos.set(key, g); return g;
}
// a snowman: decoys that stand around, players who pretend to be one, and players who are out (those get a sad face)
export function snowman(b, L, stuck) {
  const R = TRIM[(L.c || 0) % 10], T = TOPS[(L.c || 0) % 10], h = L.h >= 0 && L.h < HATS ? L.h : 0;
  b.sph(SNOW, 0, .4, 0, .58, .5, .56, 16, 0); b.sph(SNOW, 0, .9, 0, .43, .36, .41, 14, 0); for (let i = 0; i < 7; i++) { const a = i * 2.4; b.sph(0xe4ebff, Math.cos(a) * .42, .18 + (i * .37 % 1) * .42, Math.sin(a) * .4, .15, .12, .15, 7, 0); }
  b.push(0, .16, 0); b.sph(SNOW, 0, 1.2, -.03, .4, .37, .37, 16, 0); if (stuck) { const sk = CHARS[L.k % 8].sk; b.sph(sk, 0, 1.165, .1, .27, .22, .24, 12, 0); face(b, b, sk, {sad: true, carrot: true}); } else { for (const s of [-1, 1]) b.sph(0x1b1322, s * .125, 1.25, .31, .05, .055, .035, 8, 0); for (let i = 0; i < 5; i++) b.sph(0x1b1322, -.14 + i * .07, 1.08 - Math.sin(i / 4 * PI) * .045, .325, .024, .024, .02, 5, 0); }
  b.cyl(0xff8a2a, 0, 1.15, .48, .05, .3, .004, 7, 0, PI / 2, 0, 0); hat(b, h, T, R); b.pop();
  b.tor(T, 0, 1.06, .02, .3, .085, PI / 2 + .08, 14); b.rod(T, [-.14, 1.02, .3], [-.2, .7, .42], .07, .06, 6, 0); for (const [y, z] of [[.92, .4], [.76, .42], [.5, .55]]) b.sph(0x2a2230, 0, y, z, .045, .045, .03, 7, 0);
  for (const s of [-1, 1]) { b.rod(0x6a4428, [s * .36, .92, 0], [s * .8, 1.14, .06], .035, .025, 5, 0); b.rod(0x6a4428, [s * .68, 1.08, .04], [s * .8, 1, .12], .02, .015, 4, 0); b.rod(0x6a4428, [s * .72, 1.1, .05], [s * .76, 1.28, .04], .02, .015, 4, 0); }
}
function manGeo(L, stuck) { const key = (stuck ? 'q' : 'm') + [L.k, L.c, L.h]; if (geos.has(key)) return geos.get(key); const b = new Build(0); snowman(b, {...L, h: hatOf(L)}, stuck); const g = b.geometry(); geos.set(key, g); return g; }
let extra = null;
function extras() {
  if (extra) return extra; const ball = new Build(0); ball.ico(0xffffff, 0, 0, 0, 1, 1, 1, 0, 1, 0); const can = new Build(0); can.cyl(0xe2362f, 0, 0, 0, .07, .2, .07, 10, 0, 0, 0, 0); can.cyl(0xd8dce8, 0, .11, 0, .065, .03, .055, 10, 0, 0, 0, 0); can.cyl(0xffffff, 0, 0, 0, .072, .05, .072, 10, 0, 0, 0, 0);
  const bubM = new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {uT: {value: 0}, uH: {value: 0}}, vertexShader: 'varying vec3 vN,vP;void main(){vN=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec3 vN,vP;uniform float uT,uH;void main(){float f=1.-abs(dot(normalize(vN),normalize(vP)));float a=pow(f,2.4)*.95+.09+uH*.4;vec3 c=mix(vec3(.45,.85,1.),vec3(.95,.8,1.),.5+.5*sin(vN.y*7.+uT*3.));gl_FragColor=vec4(c,a);}'});
  return extra = {ball: ball.geometry(), can: can.geometry(), ring: new THREE.RingGeometry(.5, .62, 36), bub: new THREE.SphereGeometry(1, 22, 16), bubM, ballM: new THREE.MeshLambertMaterial({color: 0xffffff, emissive: 0x8fa6e8, emissiveIntensity: .35})};
}

export class Kid {
  constructor(look, o = {}) {
    const X = extras(); this.g = new THREE.Group(); this.g.rotation.order = 'YXZ'; const bn = () => new THREE.Bone(); const b = this.b = {body: bn(), head: bn(), al: bn(), ar: bn(), ll: bn(), lr: bn(), eye: bn()};
    b.body.position.set(0, .42, 0); b.head.position.set(0, .53, 0); b.al.position.set(-.24, .43, 0); b.ar.position.set(.24, .43, 0); b.ll.position.set(-.125, .4, 0); b.lr.position.set(.125, .4, 0); b.eye.position.set(0, .25, .28); b.head.add(b.eye); b.body.add(b.head, b.al, b.ar);
    this.root = new THREE.Bone(); this.root.add(b.body, b.ll, b.lr); this.sk = new THREE.Skeleton([b.body, b.head, b.al, b.ar, b.ll, b.lr, b.eye]);
    this.mat = o.mat || lit; const mk = g => { const m = new THREE.SkinnedMesh(g, this.mat); m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; return m; };
    this.m = mk(kidGeo(look)); this.m.add(this.root); this.g.add(this.m); this.m.updateMatrixWorld(true); this.sk.calculateInverses(); this.m.bind(this.sk, this.m.matrixWorld);
    this.s1 = mk(snowGeo(1)); this.s2 = mk(snowGeo(2)); for (const s of [this.s1, this.s2]) { s.bind(this.sk, this.m.matrixWorld); s.visible = false; s.castShadow = false; this.g.add(s); }
    this.sm = new THREE.Mesh(manGeo(look), lit); this.sm.castShadow = true; this.sm.visible = false; this.g.add(this.sm);
    this.hand = new THREE.Mesh(X.ball, X.ballM); this.hand.position.set(.15, -.42, .06); this.hand.scale.setScalar(.12); b.ar.add(this.hand); this.can = new THREE.Mesh(X.can, lit); this.can.position.set(-.13, -.42, .1); this.can.visible = false; b.al.add(this.can);
    this.bub = new THREE.Mesh(X.bub, X.bubM); this.bub.position.y = .85; this.bub.scale.set(.85, 1.02, .85); this.bub.visible = false; this.bub.renderOrder = 6; this.g.add(this.bub);
    this.tri = new THREE.Group(); for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(X.ball, X.ballM); m.scale.setScalar(.11); m.position.set(Math.cos(i * 2.094) * .62, 1.1, Math.sin(i * 2.094) * .62); this.tri.add(m); } this.tri.visible = false; this.g.add(this.tri);
    if (o.ring) { this.ringM = new THREE.MeshBasicMaterial({color: o.ring, transparent: true, opacity: .8, depthWrite: false}); this.ring = new THREE.Mesh(X.ring, this.ringM); this.ring.rotation.x = -PI / 2; this.ring.position.y = .035; this.ring.renderOrder = 1; this.g.add(this.ring); }
    this.look = {...look}; this.ph = Math.random() * 6; this.t = Math.random() * 9; this.thr = 9; this.hurt = 9; this.hx = this.hz = 0; this.blink = 2; this.sp = 0; this.pop = 0; this.wig = 0; this.dance = Math.random() * 4 | 0; this.chg = 0; this.man = 0; this.cr = 0; this.air = 0; this.sld = 0; this.hip = 0; this.drink = 9; this.push = 9; this.ap = 0; this.land = 9; this.foot = 0; this.y0 = 0;
  }
  setLook(l) { const a = this.look; if (a.k === l.k && a.c === l.c && a.h === l.h) return; this.look = {...l}; this.m.geometry = kidGeo(l); this.man = -1; }
  throwAnim() { this.thr = 0; }
  drinkAnim() { this.drink = 0; }
  pushAnim() { this.push = 0; }
  landAnim() { this.land = 0; }
  hit(dx, dz) { this.hurt = 0; this.hx = dx; this.hz = dz; }
  // s: x, y, z, yaw, vx, vz, cr crouch, sl slide, air, vy, ap aim up or down, ch wind-up 0..1, big giant ball ready, am has snow, snow 0..2 stuck on, dis pretending to be a snowman, out, hid inside something, sh shield, pw power throw, pose 0 play 1 win 2 lose 3 show
  update(dt, s) {
    this.t += dt; this.thr += dt; this.hurt += dt; this.drink += dt; this.push += dt; this.land += dt; const t = this.t, b = this.b, g = this.g, man = s.out ? 2 : s.dis ? 1 : 0; g.position.set(s.x, s.y || 0, s.z); let d = s.yaw - g.rotation.y; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; g.rotation.y += d * Math.min(1, dt * (s.snap ? 60 : 18));
    const v0 = Math.hypot(s.vx || 0, s.vz || 0); this.sp += (Math.min(1.6, v0 / 5.6) - this.sp) * Math.min(1, dt * 12); const v = this.sp;
    if (man !== this.man) { if (man) this.sm.geometry = manGeo(this.look, man === 2); this.man = man; this.pop = 1; } this.pop = Math.max(0, this.pop - dt * 3.2); const pk = this.pop * this.pop, show = !s.hid;
    this.m.visible = !man && show; this.s1.visible = this.m.visible && s.snow === 1; this.s2.visible = this.m.visible && s.snow === 2; this.sm.visible = !!man && show; this.bub.visible = !!s.sh && show && !man; this.tri.visible = !!s.pw && show && !man; if (this.tri.visible) this.tri.rotation.y = t * 4; if (this.ring) this.ring.visible = show; if (this.bub.visible) { const q = 1 + Math.sin(t * 5) * .02 + (this.hurt < .3 ? .12 : 0); this.bub.scale.set(.85 * q, 1.02 * q, .85 * q); }
    if (man) { // a snowman slides along in little hops, and bends when hit
      const go = v > .04 ? 1 : 0; this.ph += dt * (go ? 8 : 0); const h = Math.abs(Math.sin(this.ph)) * go; this.wig = Math.max(0, this.wig - dt * 4); const q = 1 + pk * .28 * Math.sin(this.pop * 14); this.sm.position.y = h * .16; this.sm.scale.set((1 + (1 - h) * .03) / Math.sqrt(q), q * (.97 + h * .05), (1 + (1 - h) * .03) / Math.sqrt(q)); this.sm.rotation.set(0, 0, Math.sin(t * 40) * .08 * this.wig + Math.sin(this.ph) * .06 * go); return;
    }
    const pose = s.pose || 0, E = (k, to, r) => this[k] += (to - this[k]) * Math.min(1, dt * r); E('cr', s.cr ? 1 : 0, 14); E('air', s.air ? 1 : 0, 16); E('sld', s.sl ? 1 : 0, 16); E('ap', pose ? 0 : s.ap || 0, 18); const cr = this.cr, air = this.air, sl = this.sld;
    // the legs run where you are going, the chest looks where you are aiming
    const cy = Math.cos(g.rotation.y), sy = Math.sin(g.rotation.y), fw = (s.vx || 0) * sy + (s.vz || 0) * cy, sd = (s.vx || 0) * cy - (s.vz || 0) * sy; let hip = v0 > .5 && !pose ? Math.atan2(sd, fw) : 0, dir = 1; if (Math.abs(hip) > 1.75) { hip -= Math.sign(hip) * PI; dir = -1; } this.hip += (clamp(hip, -1.3, 1.3) - this.hip) * Math.min(1, dt * 12);
    this.ph += dt * (3 + v * 11.5) * (v > .06 ? 1 : 0) * dir; const run = clamp(v * 1.4, 0, 1) * (1 - air * .8) * (1 - sl), sn = Math.sin(this.ph), cs = Math.cos(this.ph); let by = .42, rx = 0, rz = 0, ry = 0, hx = 0, hz = 0, hy = 0, aL = [0, 0, -.12], aR = [0, 0, .12], lL = 0, lR = 0, sq = 1 + pk * .3 * Math.sin(this.pop * 12), jump = 0, leg = 1, ly = 0;
    lL = sn * .95 * run; lR = -sn * .95 * run; by += Math.abs(cs) * .075 * run; rx = .2 * run * dir; rz = sn * .06 * run; aL[0] = -sn * .95 * run; aR[0] = sn * .95 * run; aL[2] -= .18 * run; aR[2] += .18 * run; const idle = 1 - run; by += Math.sin(t * 2.6) * .012 * idle; hz += Math.sin(t * 1.3) * .05 * idle; hy += Math.sin(t * .7) * .1 * idle; aL[2] -= Math.sin(t * 2.6) * .05 * idle; aR[2] += Math.sin(t * 2.6) * .05 * idle; if (s.snow === 2) { rz += Math.sin(t * 46) * .014; }
    if (!pose) { // ready to throw: right hand up beside the head
      const u = .35 + .65 * (s.ch || 0); aR = [lerp(aR[0], -1.95 - .5 * (s.ch || 0), u), 0, lerp(aR[2], .42, u)]; aL[0] = lerp(aL[0], -.7, .5); ry -= .3 * u; hy += .3 * u; if (s.ch > .9) rz += Math.sin(t * 52) * .02; rx -= this.ap * .45; hx -= this.ap * .4; aR[0] -= this.ap * .5; }
    if (cr > .01) { by -= .15 * cr; rx += .3 * cr; hx -= .22 * cr; leg = 1 - .36 * cr; lL += -.5 * cr * (1 - run * .5); lR += .55 * cr * (1 - run * .5); }
    if (air > .01) { const up = clamp((s.vy || 0) / 5, -1, 1); aL = [lerp(aL[0], -1.1, air), 0, lerp(aL[2], -1.1 - up * .3, air)]; lL = lerp(lL, -.75, air); lR = lerp(lR, .5, air); by += .03 * air; rx += .1 * air * up; leg *= 1 - .1 * air; }
    if (sl > .01) { by -= .2 * sl; ly -= .05 * sl; rx = lerp(rx, -.62, sl); hx += .5 * sl; lL = lerp(lL, -1.35, sl); lR = lerp(lR, -1.05, sl); aL = [lerp(aL[0], .5, sl), 0, lerp(aL[2], -.9, sl)]; leg *= 1 + .1 * sl; }
    if (this.land < .25) { const k = 1 - this.land / .25; sq *= 1 - .16 * k; by -= .05 * k; }
    this.chg = s.ch || 0; if (this.thr < .32 && pose === 0) { const u = this.thr / .32, k = u < .2 ? u / .2 : 1 - (u - .2) / .8; aR = [lerp(-2.6, .35, Math.min(1, u / .32)) - this.ap * .5, 0, .1]; if (u > .5) aR[0] = lerp(aR[0], -1.5, (u - .5) / .5); ry += .65 * k; rx += .26 * k; hy -= .5 * k; }
    if (this.push < .4 && !pose) { const k = Math.sin(this.push / .4 * PI); aL = [-1.5 * k, 0, .1]; aR = [lerp(aR[0], -1.5, k), 0, -.1]; rx += .3 * k; }
    if (this.drink < 1.1 && !pose) { const k = Math.sin(Math.min(1, this.drink / 1.1) * PI); aL = [-2.35 * k, 0, .5 * k]; hx -= .35 * k; } this.can.visible = this.drink < 1.05 && !man;
    if (this.hurt < .42) { const k = 1 - this.hurt / .42, a = Math.atan2(this.hx, this.hz) - g.rotation.y, f = Math.cos(a), r = Math.sin(a); rx += f * .5 * k; rz -= r * .5 * k; hx += f * .35 * k; aL[2] -= .9 * k; sq *= 1 - .12 * k * Math.sin(this.hurt * 30); }
    if (pose === 1) { const p = t * 7.4, u = this.dance; jump = Math.abs(Math.sin(p)) * .3; if (u === 0) { aL = [-2.9, 0, -.35 + Math.sin(p * 2) * .2]; aR = [-2.9, 0, .35 - Math.sin(p * 2) * .2]; ry = Math.sin(p) * .3; } else if (u === 1) { aL = [-2.4 + Math.sin(p) * .6, 0, -.7]; aR = [-2.4 - Math.sin(p) * .6, 0, .7]; rz = Math.sin(p) * .2; lL = Math.sin(p) * .5; lR = -lL; } else if (u === 2) { ry = p * .9; aL = [-1.6, 0, -1.1]; aR = [-1.6, 0, 1.1]; } else { const f = Math.sin(p * 2) > 0 ? 1 : -1; aL = [-1.3, 0, .7 * f]; aR = [-1.3, 0, .7 * f]; rz = f * .12; lL = f * .3; lR = f * .3; jump *= .4; } hz = Math.sin(p) * .12; }
    else if (pose === 2) { rx = .16; hx = .34 + Math.sin(t * 2) * .05; hy = Math.sin(t * 1.1) * .22; aL = [-.2, 0, -.05]; aR = [-.2, 0, .05]; if (this.dance === 1) { const p = Math.sin(t * 9) * .3; aL = [-1.15, 0, .42 + p]; aR = [-1.15, 0, -.42 - p]; hx = .05; rx = 0; } }
    else if (pose === 3) { const w = Math.sin(t * .55) > .2; aR = w ? [-2.75, 0, .4 + Math.sin(t * 7) * .35] : [-.5, 0, .5]; aL = [-.25, 0, -.42]; hz += Math.sin(t * 2) * .08; hy = Math.sin(t * .8) * .14; }
    const hp = this.hip; this.root.rotation.y = hp; this.root.position.y = ly; b.body.position.y = by; b.body.rotation.set(rx, ry - hp, rz, 'YXZ'); b.body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)); b.head.rotation.set(hx - rx * .6, hy - (pose ? 0 : ry * .5), hz - rz * .5, 'YXZ'); b.al.rotation.set(aL[0], aL[1], aL[2]); b.ar.rotation.set(aR[0], aR[1], aR[2]); b.ll.rotation.x = lL; b.lr.rotation.x = lR; b.ll.scale.y = b.lr.scale.y = leg; const lb = .4 - (1 - leg) * .4; b.ll.position.y = lb + Math.max(0, -cs) * .05 * run; b.lr.position.y = lb + Math.max(0, cs) * .05 * run; g.position.y += jump;
    this.blink -= dt; if (this.blink < 0) this.blink = 1.6 + Math.random() * 3; b.eye.scale.y = this.blink < .1 ? .12 : this.hurt < .4 ? .3 : 1;
    const hr = pose || !s.am || this.drink < 0 ? 0 : s.big ? .34 : .115 + (s.ch || 0) * .015; this.hand.visible = hr > 0 && this.thr > .24 && !s.sl; this.hand.scale.setScalar(Math.max(.001, hr)); this.hand.position.y = s.big ? -.62 : -.42;
    if (run > .3 && !air) { const f = Math.floor(this.ph / PI); if (f !== this.foot) { this.foot = f; this.stepped = 1; } }
  }
  dispose() { this.g.removeFromParent(); if (this.ringM) this.ringM.dispose(); this.sk.dispose(); }
}
export const bubbleTime = t => { if (extra) extra.bubM.uniforms.uT.value = t; };
