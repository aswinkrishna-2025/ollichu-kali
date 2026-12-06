import * as THREE from 'three';
import {buildWorld, BASE, COUNT_POS, heightAt, inPaddy, ceilAt, FLOOR_Y, MAPS, MAP, HIDES} from './world.js';
import {makeKid, animKid, LOOKS} from './kid.js';
import {collide, losClear, rayHit, coverAt, seeRate, newGame, addPlayer, startRound, step, applyHuman, resetNav, nearHide, hideOwner, BOTN, SPEED, COUNT_T} from './sim.js';
import {makeHost, makeClient, inArtifact, onlineCounter} from './net.js';
import * as A from './audio.js';

const $ = s => document.querySelector(s);
const hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v, now = () => performance.now();
const cleanName = s => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 12) || 'Kid';
const coarse = matchMedia('(pointer:coarse)').matches;
const lowGfx = coarse || /Android|iPhone|iPad/i.test(navigator.userAgent);
const ML = ['ഒന്ന്', 'രണ്ട്', 'മൂന്ന്', 'നാല്', 'അഞ്ച്', 'ആറ്', 'ഏഴ്', 'എട്ട്', 'ഒമ്പത്', 'പത്ത്', 'പതിനൊന്ന്', 'പന്ത്രണ്ട്', 'പതിമൂന്ന്', 'പതിനാല്', 'പതിനഞ്ച്', 'പതിനാറ്', 'പതിനേഴ്', 'പതിനെട്ട്', 'പത്തൊമ്പത്', 'ഇരുപത്'];
const hex = c => '#' + c.toString(16).padStart(6, '0');

// ---------------- renderer, scene, light ----------------
const renderer = new THREE.WebGLRenderer({canvas: $('#cv'), antialias: !lowGfx, powerPreference: 'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, lowGfx ? 1.3 : 1.75));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, .1, 900);
scene.fog = new THREE.Fog(0xe8a77c, 50, 260);
const hemi = new THREE.HemisphereLight(0xffd2a8, 0x4a3a30, 1.3); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffb070, 2.6); sun.castShadow = true;
sun.shadow.mapSize.set(lowGfx ? 1024 : 2048, lowGfx ? 1024 : 2048);
Object.assign(sun.shadow.camera, {left: -50, right: 50, top: 50, bottom: -50, near: 1, far: 260}); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05;
scene.add(sun, sun.target);
const lamps = [0, 1, 2].map(() => new THREE.PointLight(0xff9a40, 0, 11, 1.6)); for (const l of lamps) scene.add(l);

const skyU = {top: {value: new THREE.Color()}, mid: {value: new THREE.Color()}, hor: {value: new THREE.Color()}, sunC: {value: new THREE.Color()}, sunDir: {value: new THREE.Vector3()}};
const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;gl_Position.z=gl_Position.w;}',
  fragmentShader: `uniform vec3 top,mid,hor,sunC,sunDir;varying vec3 vW;
  void main(){vec3 d=normalize(vW-cameraPosition);float h=d.y;vec3 c=mix(hor,mid,smoothstep(0.,.16,h));c=mix(c,top,smoothstep(.12,.62,h));
  float s=max(dot(d,normalize(sunDir)),0.);c+=sunC*(pow(s,900.)*4.+pow(s,24.)*.45+pow(s,4.)*.12);if(h<0.)c=mix(hor,hor*.7,clamp(-h*6.,0.,1.));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }`,
}));
sky.renderOrder = -1; scene.add(sky);
// stars for late dusk
const starG = new THREE.BufferGeometry(); { const p = []; for (let i = 0; i < 260; i++) { const a = Math.random() * 6.28, e = .25 + Math.random() * 1.2; p.push(Math.cos(a) * Math.cos(e) * 500, Math.sin(e) * 500, Math.sin(a) * Math.cos(e) * 500); } starG.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); }
const starM = new THREE.PointsMaterial({color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false});
const stars = new THREE.Points(starG, starM); scene.add(stars);


// fireflies
const FF = 70, ffG = new THREE.BufferGeometry(), ffP = new Float32Array(FF * 3), ffB = [];
// ---- map loading ----
let W = null, worldRoot = null, curMap = -1;
function disposeTree(o) { o.traverse(c => { if (c.geometry) c.geometry.dispose(); }); }
function loadMap(i) {
  i = clamp(i | 0, 0, MAPS.length - 1); if (i === curMap) return;
  if (worldRoot) { scene.remove(worldRoot); disposeTree(worldRoot); }
  if (loadMap.ready) { const f = $('#fade'); f.classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => f.classList.remove('on'))); }
  worldRoot = new THREE.Group(); scene.add(worldRoot); curMap = i;
  W = buildWorld(worldRoot, i, lowGfx); resetNav();
  lamps.forEach((l, k) => { const p = W.lampPos[k]; l.visible = !!p; if (p) l.position.copy(p); });
  ffB.length = 0; for (let k = 0; k < FF; k++) { const z = MAP.ff[k % MAP.ff.length]; ffB.push({x: z[0] + (Math.random() - .5) * z[2] * 2, z: z[1] + (Math.random() - .5) * z[2] * 2, y: .4 + Math.random() * 1.6, ph: Math.random() * 6}); }
  if (typeof clearKids === 'function') clearKids();
}
ffG.setAttribute('position', new THREE.BufferAttribute(ffP, 3));
const ffTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,200,1)'); r.addColorStop(.3, 'rgba(220,255,120,.6)'); r.addColorStop(1, 'rgba(200,255,100,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
const ffM = new THREE.PointsMaterial({map: ffTex, size: .35, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xd8ff8a});
scene.add(new THREE.Points(ffG, ffM));
// crows flying home
const birds = []; { const bm = new THREE.MeshBasicMaterial({color: 0x1a1218, side: THREE.DoubleSide, fog: false});
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 0, 0, .35, 0, 0, -.2, 1, 0, 0, 0, 0, .35, 0, 0, -.2], 3));
  for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(bg, bm); m.scale.setScalar(.9); scene.add(m); birds.push({m, x: -160 - Math.random() * 120 - (i % 3) * 8, z: -60 + (i / 3 | 0) * 30 + Math.random() * 6, y: 32 + Math.random() * 14, v: 9 + Math.random() * 3, ph: Math.random() * 6}); } }

// time of day: d 0 golden hour -> 1 dusk
const PAL = [
  {hor: 0xffb46a, mid: 0xf2a07c, top: 0x6c7ab0, sunC: 0xffd690, fog: 0xe6a47a, sun: 0xffb874, si: 2.7, el: .2, hs: 0xffd6ae, hg: 0x5a4636, hi: 1.25, lamp: 0},
  {hor: 0xff7d48, mid: 0xd8728a, top: 0x484e8e, sunC: 0xff9a5a, fog: 0xc8786c, sun: 0xff8a50, si: 1.9, el: .085, hs: 0xf2a49a, hg: 0x40303a, hi: .95, lamp: 1.4},
  {hor: 0xa8546a, mid: 0x62457e, top: 0x232650, sunC: 0xff6a3a, fog: 0x56405e, sun: 0xb090d0, si: .5, el: .03, hs: 0x9a8ac8, hg: 0x2c2236, hi: .95, lamp: 2.8},
];
const _c1 = new THREE.Color(), _c2 = new THREE.Color();
function lerpCol(a, b, t) { return _c1.set(a).lerp(_c2.set(b), t); }
function setDusk(d) {
  d = clamp(d, 0, 1); const k = d < .5 ? 0 : 1, t = d < .5 ? d * 2 : (d - .5) * 2, A0 = PAL[k], B0 = PAL[k + 1], L = (a, b) => a + (b - a) * t;
  skyU.hor.value.copy(lerpCol(A0.hor, B0.hor, t)); skyU.mid.value.copy(lerpCol(A0.mid, B0.mid, t)); skyU.top.value.copy(lerpCol(A0.top, B0.top, t)); skyU.sunC.value.copy(lerpCol(A0.sunC, B0.sunC, t));
  scene.fog.color.copy(lerpCol(A0.fog, B0.fog, t)); scene.fog.near = L(50, 30) ; scene.fog.far = L(260, 170);
  sun.color.copy(lerpCol(A0.sun, B0.sun, t)); sun.intensity = L(A0.si, B0.si);
  hemi.color.copy(lerpCol(A0.hs, B0.hs, t)); hemi.groundColor.copy(lerpCol(A0.hg, B0.hg, t)); hemi.intensity = L(A0.hi, B0.hi);
  const el = L(A0.el, B0.el), az = 2.75; const dir = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el) * .45).normalize();
  skyU.sunDir.value.copy(dir); sun.position.copy(dir).multiplyScalar(120); sun.position.y = Math.max(sun.position.y, 9); sun.target.position.set(0, 0, 0);
  const li = L(A0.lamp, B0.lamp); lamps.forEach((l, i) => { l.intensity = li * (i ? .8 : 1) * 3 * (MAP.idx === 2 ? 1.6 : 1); });
  starM.opacity = clamp((d - .55) * 2.2, 0, .9); ffM.opacity = clamp((d - .45) * 2, 0, 1);
  A.wind(1 - d);
  scene.userData.dusk = d;
}
setDusk(.3);

function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 75 : 62; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// ---------------- input ----------------
const keys = new Set();
const IN = {mx: 0, mz: 0, walk: false, cr: false};
const stick = {on: false, id: -1, ox: 0, oy: 0, x: 0, y: 0};
const look = {id: -1, x: 0, y: 0};
const cam = {yaw: Math.PI, pitch: .32, dist: 5.2, ty: 1.3};
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return; keys.add(e.code);
  if ((e.code === 'KeyC' || e.code === 'Space' || e.code === 'ControlLeft') && !e.repeat) { IN.cr = !IN.cr; syncCrouchBtn(); e.preventDefault(); }
  if (e.code.startsWith('Arrow')) e.preventDefault();
  if ((e.code === 'KeyE' || e.code === 'KeyF') && !e.repeat) doAct();
  if (e.code === 'KeyQ' && !e.repeat) doWhistleReq();
  if (e.code === 'KeyH' && !e.repeat && ROLE) toggleHelp();
  if (e.code === 'Escape' && !$('#help').hidden) toggleHelp(false);
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
const cv = $('#cv');
let dragging = false, lx = 0, ly = 0;
cv.addEventListener('mousedown', e => { if (!inGame()) return; A.init(); if (!document.pointerLockElement && !coarse) { try { cv.requestPointerLock(); } catch (er) {} } dragging = true; lx = e.clientX; ly = e.clientY; });
addEventListener('mouseup', () => dragging = false);
addEventListener('mousemove', e => {
  if (document.pointerLockElement === cv) { cam.yaw -= e.movementX * .0032; cam.pitch = clamp(cam.pitch + e.movementY * .0026, -.15, 1.25); }
  else if (dragging) { cam.yaw -= (e.clientX - lx) * .006; cam.pitch = clamp(cam.pitch + (e.clientY - ly) * .005, -.15, 1.25); lx = e.clientX; ly = e.clientY; }
});
cv.addEventListener('wheel', e => { cam.dist = clamp(cam.dist + Math.sign(e.deltaY) * .5, 2.6, 9); }, {passive: true});
const knob = $('#knob');
$('#stick').addEventListener('pointerdown', e => { A.init(); stick.id = e.pointerId; stick.on = true; stick.ox = e.clientX; stick.oy = e.clientY; stick.x = stick.y = 0; e.target.setPointerCapture(e.pointerId); knob.style.display = 'block'; knob.style.left = e.clientX + 'px'; knob.style.top = e.clientY + 'px'; knob.firstChild.style.transform = ''; });
$('#stick').addEventListener('pointermove', e => { if (!stick.on || e.pointerId !== stick.id) return; let dx = (e.clientX - stick.ox) / 52, dy = (e.clientY - stick.oy) / 52; const m = hyp(dx, dy); if (m > 1) { dx /= m; dy /= m; } stick.x = dx; stick.y = dy; knob.firstChild.style.transform = `translate(${dx * 35}px,${dy * 35}px)`; });
const stEnd = e => { if (e.pointerId !== stick.id) return; stick.on = false; stick.x = stick.y = 0; knob.style.display = 'none'; };
$('#stick').addEventListener('pointerup', stEnd); $('#stick').addEventListener('pointercancel', stEnd);
$('#look').addEventListener('pointerdown', e => { A.init(); look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; e.target.setPointerCapture(e.pointerId); });
$('#look').addEventListener('pointermove', e => { if (e.pointerId !== look.id) return; cam.yaw -= (e.clientX - look.x) * .0075; cam.pitch = clamp(cam.pitch + (e.clientY - look.y) * .006, -.15, 1.25); look.x = e.clientX; look.y = e.clientY; });
const lkEnd = e => { if (e.pointerId === look.id) look.id = -1; };
$('#look').addEventListener('pointerup', lkEnd); $('#look').addEventListener('pointercancel', lkEnd);
$('#tCrouch').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); A.init(); IN.cr = !IN.cr; syncCrouchBtn(); });
const tapBtn = (id, fn) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); A.init(); fn(); });
tapBtn('#tAct', () => doAct()); tapBtn('#tWh', () => doWhistleReq());
// what the action button does right now: 'hide' | 'out' | 'search' | ''
function actKind() {
  const p = myPlayer(); if (!p || !V || (V.ph !== 'count' && V.ph !== 'seek')) return {k: ''};
  if (p.st === 'hide') {
    if (p.hid >= 0) return {k: 'out', i: p.hid};
    const i = nearHide(me.x, me.z, 2.2); if (i < 0) return {k: ''};
    const o = hideOwner(V, i); if (o && o.id !== p.id) return {k: 'full', i, o};
    return {k: 'hide', i};
  }
  if (p.st === 'seek' && V.ph === 'seek') { const i = nearHide(me.x, me.z, 2.4); return i < 0 ? {k: ''} : {k: 'search', i}; }
  return {k: ''};
}
let actCd = 0;
function doAct() {
  if (actCd > 0) return; const a = actKind();
  if (a.k === 'hide') { me.hi = a.i; me.hr++; actCd = .4; }
  else if (a.k === 'out') { me.hr++; actCd = .4; }
  else if (a.k === 'search') { me.sr++; actCd = .7; A.S.creak(); }
}
function doWhistleReq() {
  const p = myPlayer(); if (!p || p.st !== 'hide' || !V || V.ph !== 'seek' || me.whCd > 0) return;
  me.wr++; me.whCd = 5;
}
function toggleHelp(on) {
  const h = $('#help'); on = on === undefined ? h.hidden : on;
  if (on) { $('#helpCard').innerHTML = $('#howTpl').innerHTML; if (document.pointerLockElement) document.exitPointerLock(); }
  h.hidden = !on;
}
$('#help').addEventListener('click', e => { if (e.target.id === 'help' || e.target.closest('[data-close]')) toggleHelp(false); });
$('#help').addEventListener('pointerdown', e => e.stopPropagation());
function syncCrouchBtn() { $('#tCrouch').classList.toggle('on', IN.cr); $('#tCrouch').textContent = IN.cr ? 'Crouching' : 'Crouch'; }
function readInput() {
  let x = 0, z = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) z += 1; if (keys.has('KeyS') || keys.has('ArrowDown')) z -= 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1; if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  let walk = keys.has('ShiftLeft') || keys.has('ShiftRight');
  if (stick.on) { x = stick.x; z = -stick.y; walk = hyp(x, z) < .8; }
  const m = hyp(x, z); if (m > 1) { x /= m; z /= m; }
  // camera-relative: forward = (sin yaw, cos yaw), right = (-cos yaw, sin yaw)
  const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw);
  IN.mx = fx * z - fz * x; IN.mz = fz * z + fx * x; IN.walk = walk; IN.mag = Math.min(1, m);
}

// ---------------- app state ----------------
let ROLE = null;     // null title | 'host' | 'client'
let NET = null, CODE = '', G = null, demo = null, hostTimer = null, sendTimer = null;
const LOBBY = {k: 6, s: 120, map: 0, pub: false, cd: -1, alone: 0}; const CLI = new Map();
let lastSnap = null, V = null;
const me = {x: 0, z: 0, yaw: 0, ly: 0, cr: 0, run: 0, tp: -1, vx: 0, vz: 0, n: 'Kid', look: 0, sp: 0, hr: 0, hi: -1, wr: 0, sr: 0, whCd: 0};
let myKey = 'H';
const inGame = () => ROLE && V && V.ph !== 'lobby';

// ---------------- snapshots ----------------
const ST = ['hide', 'seek', 'caught', 'safe'];
function gameSnap(G) {
  const r = v => Math.round(v * 100);
  return {ph: G.ph, t: Math.round(G.t * 10) / 10, dk: Math.round(G.dark * 100) / 100, sk: G.sk, r: G.round, st: G.seekT, ev: G.ev, sm: G.summary, mp: G.map,
    P: G.pl.map(p => [r(p.x), r(p.z), r(p.yaw), r(p.ly), (p.cr ? 1 : 0) | (p.run ? 2 : 0) | (ST.indexOf(p.st) << 2), Math.round(p.spot * 100), p.tp, p.score, p.hid]),
    N: G.pl.map(p => [p.name, p.look, p.hk])};
}
function lobbySnap() { const L = [['H', me.n, me.look]]; for (const [k, c] of CLI) L.push([k, c.n, c.look]); return {ph: 'lobby', L, k: LOBBY.k, s: LOBBY.s, m: LOBBY.map, on: !!NET, pub: LOBBY.pub ? 1 : 0, cd: LOBBY.cd >= 0 ? Math.ceil(LOBBY.cd) : -1}; }
function decode(s) {
  if (s.ph === 'lobby') return s;
  return {ph: s.ph, t: s.t, dark: s.dk, sk: s.sk, round: s.r, seekT: s.st, ev: s.ev || [], summary: s.sm, map: s.mp | 0,
    pl: s.P.map((a, i) => ({id: i, x: a[0] / 100, z: a[1] / 100, yaw: a[2] / 100, ly: a[3] / 100, cr: a[4] & 1, run: (a[4] >> 1) & 1, st: ST[a[4] >> 2], spot: a[5] / 100, tp: a[6], score: a[7], hid: a[8] === undefined ? -1 : a[8], name: s.N[i][0], look: s.N[i][1], hk: s.N[i][2]}))};
}
function hostView() { return {ph: G.ph, t: G.t, dark: G.dark, sk: G.sk, round: G.round, seekT: G.seekT, ev: G.ev, summary: G.summary, map: G.map, pl: G.pl}; }

// ---------------- host ----------------
const MAXH = 8;
const usedLooks = () => new Set([me.look, ...[...CLI.values()].map(c => c.look)]);
const hostH = {
  onMsg(key, m) {
    if (!m || typeof m !== 'object') return;
    let c = CLI.get(key); const fresh = !c;
    if (fresh && CLI.size + 1 >= MAXH) return; // full: the newcomer sees itself missing and tries another group
    if (!c) { c = {n: '', look: 0, m: null, seen: 0}; CLI.set(key, c); const u = usedLooks(); c.look = (m.lk | 0) % LOOKS.length; let g = 0; while (u.has(c.look) && g++ < 12) c.look = (c.look + 1) % LOOKS.length; }
    c.seen = now(); c.n = cleanName(m.n); c.m = m;
    if (G) {
      let p = G.pl.find(q => q.hk === key);
      if (!p) { // take a bot's place, preferably a hider
        p = G.pl.find(q => !q.hk && q.st === 'hide') || G.pl.find(q => !q.hk && q.st !== 'seek') || G.pl.find(q => !q.hk);
        if (p) { p.hk = key; p.ai = null; } else { p = addPlayer(G, key, c.n, c.look); p.st = 'caught'; }
        p.look = c.look; p.tp++;
      }
      p.name = c.n;
      applyHuman(G, p, m);
    }
    if (fresh) { toast(c.n + ' joined'); A.S.join(); if (!G) renderLobby(lobbySnap()); }
  },
  onLeave(key) {
    const c = CLI.get(key); if (!c) return; CLI.delete(key);
    if (G) for (const p of G.pl) if (p.hk === key) { p.hk = ''; p.ai = null; }
    toast(c.n + ' left'); if (!G) renderLobby(lobbySnap());
  },
};
let lastTick = 0, tickN = 0;
function hostTick() {
  const t = now(); let dt = (t - lastTick) / 1000; lastTick = t; if (dt > .12) dt = .12;
  if (LOBBY.pub && !G) { // public quick-play lobby: start when friends gather, or with bots after a short wait
    const humans = 1 + CLI.size;
    if (humans === 1 && !merging && t - mergeT > 5000) { mergeT = t; mergeCheck(); }
    if (humans >= 2 && LOBBY.cd < 0) LOBBY.cd = humans >= 4 ? 8 : 15;
    const rdt = Math.min(1.5, (t - (hostTick.lt || t)) / 1000); hostTick.lt = t;
    if (humans < 2) { LOBBY.alone += rdt; if (LOBBY.alone > 30 && LOBBY.cd < 0) LOBBY.cd = 5; }
    let go = false;
    if (LOBBY.cd >= 0) { LOBBY.cd -= rdt; if (humans >= 4 && LOBBY.cd > 8) LOBBY.cd = 8; if (LOBBY.cd <= 0) { LOBBY.cd = 0; go = true; } }
    const msg = LOBBY.cd >= 0 ? `Starting in ${Math.max(0, Math.ceil(LOBBY.cd))}... (${humans} player${humans > 1 ? 's' : ''})` : `Waiting for players... starting with bots in ${Math.max(0, Math.ceil(30 - LOBBY.alone))}`;
    if ($('#lMsg').textContent !== msg) $('#lMsg').textContent = msg;
    if (go) { LOBBY.cd = -1; startGame(); }
  }
  for (const [k, c] of CLI) if (t - c.seen > 15000) hostH.onLeave(k);
  if (G) {
    const p = G.pl.find(q => q.hk === 'H'); if (p) applyHuman(G, p, meMsg());
    let r = dt; while (r > 0) { const h = Math.min(r, 1 / 30); step(G, h); r -= h; }
    V = hostView();
  }
  if (NET && (++tickN % (NET.kind === 'room' ? 3 : 2) === 0)) NET.send(G ? gameSnap(G) : lobbySnap());
}
function startGame() {
  loadMap(LOBBY.map); G = newGame(LOBBY.k, LOBBY.s); G.auto = true; G.map = LOBBY.map;
  const used = new Set();
  const add = (hk, n, lk) => { addPlayer(G, hk, n, lk); used.add(lk); };
  add('H', me.n, me.look); for (const [k, c] of CLI) add(k, c.n, c.look);
  const names = BOTN.filter(n => !G.pl.some(p => p.name.toLowerCase() === n.toLowerCase())).sort(() => Math.random() - .5);
  let lk = 0; while (G.pl.length < LOBBY.k) { while (used.has(lk % LOOKS.length) && lk < 30) lk++; add('', names.pop() || 'Kid', lk % LOOKS.length); lk++; }
  startRound(G); V = hostView(); enterGame();
}

// ---------------- client ----------------
const clientH = {
  onSnap(s) { if (!s || typeof s !== 'object') return; lastSnap = s; const v = decode(s);
    if (v.ph === 'lobby') { V = v; if (ROLE === 'client') { if (QP.on && v.L.length >= MAXH && !v.L.some(r => r[0] === myKey) && now() - QP.t0 > 2500) { fullGroup(); return; } if ($('#sLobby').hidden) showScreen('sLobby'); renderLobby(v); if (v.pub) $('#lMsg').textContent = v.cd >= 0 ? `Starting in ${v.cd}... (${v.L.length} players)` : `In a public group with ${v.L.length} player${v.L.length > 1 ? 's' : ''}. Waiting for more...`; } return; }
    if (QP.on && ROLE === 'client' && v.pl.filter(p => p.hk).length >= MAXH && !v.pl.some(p => p.hk === myKey) && now() - QP.t0 > 3500) { fullGroup(); return; }
    if (v.map !== curMap) loadMap(v.map); const wasLobby = !V || V.ph === 'lobby'; V = v; if (wasLobby) enterGame();
  },
  onGone() { if (ROLE !== 'client') return; if (QP.on) { requeue('The host of that group left. Finding you a new group...'); } else leave('The host left or the connection dropped.'); },
};
function meMsg() { return {n: me.n, lk: me.look, x: Math.round(me.x * 100) / 100, z: Math.round(me.z * 100) / 100, yaw: Math.round(me.yaw * 100) / 100, ly: Math.round(cam.yaw * 100) / 100, cr: me.cr, run: me.run, tp: me.tp, hr: me.hr, hi: me.hi, wr: me.wr, sr: me.sr}; }

// ---------------- local player ----------------
function myPlayer() { return V && V.pl ? V.pl.find(p => p.hk === myKey) : null; }
function updateMe(dt) {
  const p = myPlayer(); if (!p) return;
  if (p.tp !== me.tp) { me.x = p.x; me.z = p.z; me.yaw = p.yaw; me.tp = p.tp; me.vx = me.vz = 0; if (p.st === 'seek' || p.st === 'hide') { cam.yaw = p.yaw; cam.pitch = .3; } IN.cr = false; syncCrouchBtn(); }
  me.whCd = Math.max(0, me.whCd - dt); actCd = Math.max(0, actCd - dt);
  const locked = p.st === 'caught' || p.st === 'safe' || (p.st === 'seek' && V.ph === 'count') || V.ph === 'end' || p.hid >= 0;
  if (locked) { if (p.hid >= 0 && IN.cr) { IN.cr = false; syncCrouchBtn(); } me.x = p.x; me.z = p.z; me.yaw = p.yaw; me.vx = me.vz = 0; me.sp = 0; me.cr = 0; me.run = 0; return; }
  readInput();
  me.cr = IN.cr ? 1 : 0;
  let v = me.cr ? SPEED.crouch : IN.walk ? SPEED.walk : SPEED.run; if (inPaddy(me.x, me.z)) v *= .78;
  v *= IN.mag || 0;
  const tx = IN.mx * v, tz = IN.mz * v, a = Math.min(1, dt * 10);
  me.vx += (tx - me.vx) * a; me.vz += (tz - me.vz) * a;
  const ox = me.x, oz = me.z; me.x += me.vx * dt; me.z += me.vz * dt; collide(me);
  me.sp = hyp(me.x - ox, me.z - oz) / Math.max(dt, 1e-4);
  me.run = !me.cr && !IN.walk && me.sp > 4.5 ? 1 : 0;
  if (me.sp > .3) { const ty = Math.atan2(me.vx, me.vz); let d = ty - me.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; me.yaw += d * Math.min(1, dt * 12); }
  if (p.st === 'seek') me.ly = cam.yaw;
}

// ---------------- kids in the scene ----------------
const kids = new Map(); // id -> {mesh, x, z, y, yaw, sp, tag, eye}
function kidFor(p) {
  let k = kids.get(p.id);
  if (k && k.look !== p.look) { scene.remove(k.mesh); k.tag.remove(); k.eye.remove(); kids.delete(p.id); k = null; }
  if (!k) {
    const mesh = makeKid(p.look); scene.add(mesh);
    const tag = document.createElement('div'); tag.className = 'tag'; $('#tags').appendChild(tag);
    const eye = document.createElement('div'); eye.className = 'eye'; eye.hidden = true; $('#tags').appendChild(eye);
    k = {mesh, x: p.x, z: p.z, y: heightAt(p.x, p.z), yaw: p.yaw, sp: 0, tag, eye, look: p.look, stepT: 0}; kids.set(p.id, k);
  }
  return k;
}
function clearKids() { for (const k of kids.values()) { scene.remove(k.mesh); k.tag.remove(); k.eye.remove(); } kids.clear(); }
const _v = new THREE.Vector3();
function angLerp(a, b, t) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; }
function drawKids(dt, t) {
  const seen = new Set(); const mine = myPlayer(); const iAmSeeker = mine && mine.st === 'seek';
  for (const p of V.pl) {
    seen.add(p.id); const k = kidFor(p); const isMe = mine && p.id === mine.id;
    const tx = isMe ? me.x : p.x, tz = isMe ? me.z : p.z, tyaw = isMe ? me.yaw : p.yaw;
    const ox = k.x, oz = k.z;
    if (isMe || hyp(tx - k.x, tz - k.z) > 4) { k.x = tx; k.z = tz; k.yaw = tyaw; }
    else { const a = Math.min(1, dt * 14); k.x += (tx - k.x) * a; k.z += (tz - k.z) * a; k.yaw = angLerp(k.yaw, tyaw, Math.min(1, dt * 12)); }
    const sp = hyp(k.x - ox, k.z - oz) / Math.max(dt, 1e-4); k.sp += (Math.min(sp, 8) - k.sp) * Math.min(1, dt * 8);
    const gy = heightAt(k.x, k.z) + (p.st === 'caught' ? .25 : 0); k.y += (gy - k.y) * Math.min(1, dt * 14);
    k.mesh.position.set(k.x, k.y, k.z); k.mesh.rotation.y = k.yaw; k.mesh.visible = !(p.hid >= 0);
    const mode = p.st === 'caught' ? 'sit' : p.st === 'safe' && V.ph !== 'end' ? 'cheer' : (p.st === 'seek' && V.ph === 'count') ? 'count' : 'idle';
    animKid(k.mesh, dt, k.sp, isMe ? me.cr : p.cr, mode, t);
    if (isMe && k.sp > .5) { k.stepT -= dt * k.sp; if (k.stepT < 0) { k.stepT = 2.2; A.S.step(inPaddy(k.x, k.z)); if (coverAt(k.x, k.z, true) < .5 && Math.random() < .3) A.S.rustle(); } }
    // name tags: hiders see everyone's; the seeker only sees found / safe kids
    let showTag = !isMe && (ROLE !== null);
    if (iAmSeeker && p.st === 'hide') showTag = false;
    if (demo && !ROLE) showTag = false;
    const head = _v.set(k.x, k.y + (p.st === 'caught' ? 1.25 : 1.75 - (p.cr ? .35 : 0)), k.z).project(camera);
    const vis = head.z < 1 && Math.abs(head.x) < 1.1 && Math.abs(head.y) < 1.1;
    const dist = hyp(k.x - camera.position.x, k.z - camera.position.z);
    if (showTag && vis && dist < 45) { k.tag.hidden = false; k.tag.textContent = p.name + (p.st === 'seek' ? ' (seeker)' : p.st === 'safe' ? ' ✓' : p.hid >= 0 ? ' (hiding)' : ''); k.tag.className = 'tag' + (p.st === 'seek' ? ' sk' : ''); k.tag.style.transform = `translate(${(head.x + 1) * innerWidth / 2}px,${(1 - head.y) * innerHeight / 2}px) translate(-50%,-100%)`; }
    else k.tag.hidden = true;
    // spotting ring for the seeker
    if (iAmSeeker && p.st === 'hide' && p.hid < 0 && p.spot > .02 && vis) { k.eye.hidden = false; k.eye.style.setProperty('--p', Math.round(p.spot * 100)); const c = _v.set(k.x, k.y + .8, k.z).project(camera); k.eye.style.transform = `translate(${(c.x + 1) * innerWidth / 2}px,${(1 - c.y) * innerHeight / 2}px)`; }
    else k.eye.hidden = true;
  }
  for (const [id, k] of kids) if (!seen.has(id)) { scene.remove(k.mesh); k.tag.remove(); k.eye.remove(); kids.delete(id); }
}

// ---------------- camera ----------------
const camPos = new THREE.Vector3(30, 14, 30), camLook = new THREE.Vector3();
function cinematic(t, dt, cx = -2, cz = -2, r = 36, h = 13) {
  const a = t * .045; const tx = cx + Math.cos(a) * r, tz = cz + Math.sin(a) * r * .85, ty = h + Math.sin(t * .07) * 3;
  camPos.lerp(_v.set(tx, ty, tz), Math.min(1, dt * 2)); camera.position.copy(camPos); camLook.lerp(_v.set(cx, 2.5, cz), Math.min(1, dt * 2)); camera.lookAt(camLook);
}
function followCam(dt, tx, ty, tz, snap) {
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw);
  let d = cam.dist;
  const hit = rayHit(tx, tz, tx - fx * cp * d, tz - fz * cp * d); if (hit < 1) d = Math.max(.6, d * hit - .35);
  let px = tx - fx * cp * d, py = ty + sp * d, pz = tz - fz * cp * d;
  const ceil = Math.max(ceilAt(tx, tz), ceilAt(px, pz));
  if (ceil > 0) py = Math.min(py, ceil - .3);
  py = Math.max(py, heightAt(px, pz) + .35);
  _v.set(px, py, pz);
  if (snap) camPos.copy(_v); else camPos.lerp(_v, Math.min(1, dt * 14));
  camera.position.copy(camPos);
  camLook.set(tx, ty, tz); camera.lookAt(camLook);
}

// ---------------- HUD ----------------
let lastEv = 0, bannerT = 0, hbT = 0, lastCount = -1, ambT = 0, birdT = 0;
function banner(t, s, ms) { $('#bnT').textContent = t; $('#bnS').textContent = s || ''; $('#banner').style.opacity = 1; clearTimeout(banner.t); banner.t = setTimeout(() => $('#banner').style.opacity = 0, ms || 1800); }
function toast(t) { if (!G) { $('#lMsg').textContent = t; return; } banner('', t, 1600); }
const fmt = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function nameOf(id) { const p = V.pl[id]; return p ? p.name : '?'; }
const mapName = () => MAPS[Math.max(0, curMap)].name;
const baseName = () => BASE.name.replace(/^the /, '');
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
function showIntro(r, t, g) { $('#inR').textContent = r; $('#inT').textContent = t; $('#inG').textContent = g; const el = $('#intro'); el.classList.remove('out'); clearTimeout(showIntro.t); showIntro.t = setTimeout(() => el.classList.add('out'), 3800); }
function placeAt(el, x, y, z) { const c = _v.set(x, y, z).project(camera); let sx = (c.x + 1) / 2, sy = (1 - c.y) / 2; if (c.z > 1) { sx = 1 - sx; sy = .5; } sx = clamp(sx, .04, .96); sy = clamp(sy, .08, .9); el.style.left = sx * innerWidth + 'px'; el.style.top = sy * innerHeight + 'px'; }
function whistleFx(id, wx, wz) {
  const mine = myPlayer(), isMe = mine && mine.id === id, iAmSeeker = mine && mine.st === 'seek';
  const lx = isMe || !mine ? camera.position.x : me.x, lz = isMe || !mine ? camera.position.z : me.z;
  let jx = wx, jz = wz; if (iAmSeeker) { jx += (Math.random() - .5) * 5; jz += (Math.random() - .5) * 5; }
  const dx = jx - lx, dz = jz - lz, d = hyp(dx, dz);
  const right = -dx * Math.cos(cam.yaw) + dz * Math.sin(cam.yaw);
  A.S.whistle(isMe ? .8 : clamp(1.1 - d / 45, .12, 1), isMe ? 0 : clamp(right / Math.max(d, 1), -1, 1) * .8);
  const n = document.createElement('div'); n.className = 'note'; n.textContent = '♪'; $('#tags').appendChild(n); placeAt(n, jx, heightAt(jx, jz) + 1.8, jz); setTimeout(() => n.remove(), 1700);
  if (iAmSeeker) banner('', `${nameOf(id)} whistled at you, ${d < 12 ? 'very close!' : d < 25 ? 'somewhere nearby' : 'far away'}`, 1500);
  else if (isMe) banner('', 'You whistled. ' + (mine.hid >= 0 ? 'The seeker heard that...' : 'Now get out of sight!'), 1300);
}
function handleEvents() {
  for (const [n, k, id, x] of V.ev) {
    if (n <= lastEv) continue; lastEv = n; if (!ROLE) continue;
    const mine = myPlayer(), isMe = mine && mine.id === id;
    if (k === 'round') { lastCount = -1; lastWarn = -1; $('#eL').textContent = `Round ${V.round || 1} · you are the seeker · eyes closed, you can't move until twenty`;
      if (!isMe) showIntro(`Round ${V.round || 1} · ${mapName()}`, isMe ? 'You are the seeker' : 'You are hiding',
        isMe ? `Eyes shut at ${BASE.name} while you count to twenty. Then find everyone.` : `${nameOf(id)} is counting to twenty. Hide inside something or stay out of sight, then touch ${BASE.name}.`); A.S.tick(1); }
    if (k === 'go') { A.S.go(); banner('ഞാൻ വരുന്നേ!', isMe ? '"Here I come!" Go and find them.' : nameOf(id) + ' is coming. Ready or not!', 2200); }
    if (k === 'caught') { A.S.kandu(isMe); banner('കണ്ടു!', isMe ? nameOf(x) + ' found you!' : (mine && mine.id === x ? 'You found ' + nameOf(id) + '!' : nameOf(x) + ' found ' + nameOf(id)), 2000); }
    if (k === 'safe') { A.S.safe(); banner(isMe ? 'Safe!' : nameOf(id) + ' is safe', isMe ? `You touched ${BASE.name} first` : `Touched ${BASE.name}!`, 1800); }
    if (k === 'in' && isMe) { A.S.creak(); const h = HIDES[x]; if (h) banner('', `You squeezed ${h.name}. Keep still.`, 1500); }
    if (k === 'empty' && isMe) { A.S.creak(); const h = HIDES[x]; banner('', `Nobody ${h ? h.name : 'there'}`, 1300); }
    if (k === 'wh' && Array.isArray(x)) whistleFx(id, +x[0], +x[1]);
    if (k === 'end') { A.S.conch(); }
  }
}
let lastWarn = -1;
const PROMPT = {hide: 'Hide', out: 'Get out', search: 'Search'};
function updateHud(dt) {
  const mine = myPlayer(); if (!mine) return;
  const sk = V.pl[V.sk];
  let ph = '', c = '', frac = 0;
  if (V.ph === 'count') { ph = (mine.st === 'seek' ? 'You are counting' : (sk ? sk.name : '') + ' is counting'); c = fmt(V.t); frac = V.t / COUNT_T; }
  else if (V.ph === 'seek') { ph = mine.st === 'seek' ? 'Find them' : 'Until amma calls'; c = fmt(V.t); frac = V.t / (V.seekT || 120); }
  else { ph = 'Round over'; c = ''; }
  $('#phT').textContent = ph; $('#phC').textContent = c;
  const hot = V.ph === 'seek' && V.t <= 10; $('#phC').classList.toggle('hot', hot);
  if (hot) { const w = Math.ceil(V.t); if (w !== lastWarn) { lastWarn = w; A.S.warn(); } }
  $('#barI').style.width = clamp(frac * 100, 0, 100).toFixed(1) + '%';
  $('#mtN').textContent = `${mapName()} · ${MAPS[Math.max(0, curMap)].ml}`; $('#mtR').textContent = `Round ${V.round || 1} · base: ${baseName()}`;
  const row = $('#kidsRow'); const html = V.pl.map(p => `<span class="${p.st}"><i style="background:${hex(LOOKS[p.look % LOOKS.length].shirt)}"></i>${p.name.replace(/[<&]/g, '')}${p.st === 'seek' ? ' 👁' : p.st === 'safe' ? ' ✓' : ''}</span>`).join('');
  if (row._h !== html) { row.innerHTML = html; row._h = html; }
  const role = mine.st === 'seek' ? (V.ph === 'count' ? 'You are the seeker' : 'You are the seeker') : mine.st === 'hide' ? (mine.hid >= 0 ? 'Hidden ' + (HIDES[mine.hid] ? HIDES[mine.hid].name : '') : V.ph === 'count' ? 'Hide!' : 'Stay hidden') : mine.st === 'caught' ? 'Found. Watching from the side' : `Safe at ${BASE.name}`;
  $('#role').textContent = role;
  // counting overlay: the seeker's screen is blurred and they can't move
  const counting = V.ph === 'count';
  const n = Math.min(20, Math.max(1, Math.floor(COUNT_T - V.t) + 1));
  if (counting && n !== lastCount) { lastCount = n; A.S.tick(n); if (mine.st === 'seek' || hyp(me.x - BASE.x, me.z - BASE.z) < 18) A.say(ML[n - 1]); }
  const eyes = $('#eyes'); eyes.hidden = !(counting && mine.st === 'seek');
  if (!eyes.hidden) { $('#eN').textContent = n; $('#eW').textContent = ML[n - 1]; $('#eS').textContent = `Face pressed to ${BASE.name}. Everyone is running to hide...`; }
  // contextual action
  const a = actKind();
  const tAct = $('#tAct'); tAct.hidden = !PROMPT[a.k]; if (PROMPT[a.k]) tAct.textContent = PROMPT[a.k];
  const canWh = mine.st === 'hide' && V.ph === 'seek'; const tWh = $('#tWh'); tWh.hidden = !canWh; if (canWh) { tWh.textContent = me.whCd > 0 ? 'Whistle ' + Math.ceil(me.whCd) : 'Whistle'; tWh.disabled = me.whCd > 0; }
  $('#tCrouch').hidden = mine.hid >= 0 || mine.st !== 'hide' && mine.st !== 'seek';
  const K = (k, tap) => coarse ? `Tap ${tap}` : `${k}`;
  let pr = '';
  if (a.k === 'hide') pr = `${K('E', 'Hide')} · climb ${HIDES[a.i].name}`;
  else if (a.k === 'full') pr = `Someone is already ${HIDES[a.i].name}`;
  else if (a.k === 'out') pr = coarse ? '' : `E to climb out${canWh ? ' · Q to whistle and tease' : ''}`;
  else if (a.k === 'search') pr = `${K('E', 'Search')} · look ${HIDES[a.i].name}`;
  const pe = $('#prompt'); pe.hidden = !pr; if (pr && pe.textContent !== pr) pe.textContent = pr;
  $('#tuck').hidden = !(mine.hid >= 0);
  // compass to the base for hiders
  const cp = $('#compass'); const showC = mine.st === 'hide' && mine.hid < 0 && (V.ph === 'seek' || V.ph === 'count');
  cp.hidden = !showC;
  if (showC) { const dx = BASE.x - me.x, dz = BASE.z - me.z, d = hyp(dx, dz); const f = dx * Math.sin(cam.yaw) + dz * Math.cos(cam.yaw), r = -dx * Math.cos(cam.yaw) + dz * Math.sin(cam.yaw);
    $('#cArrow').style.transform = `rotate(${(Math.atan2(r, f) * 180 / Math.PI).toFixed(0)}deg)`; const tx = `${cap(baseName())} · ${Math.round(d)} m`; if ($('#cTxt').textContent !== tx) $('#cTxt').textContent = tx; }
  // hint line
  let hint = '';
  if (V.ph === 'count' && mine.st === 'hide') hint = `${sk ? sk.name : 'The seeker'} is counting: ${n} · ${ML[n - 1]}. Run and hide!`;
  else if (V.ph === 'seek' && mine.st === 'hide') {
    if (mine.hid >= 0) hint = '';
    else { const cv = coverAt(me.x, me.z, me.cr); hint = cv < .5 ? 'Well hidden. Keep still.' : inPaddy(me.x, me.z) && !me.cr ? 'Crouch in the paddy to vanish' : `Climb into a hiding place, or sneak back to ${BASE.name}`; }
  } else if (V.ph === 'seek' && mine.st === 'seek') hint = V.t > V.seekT - 10 ? 'Keep your eyes on a kid to catch them. Search pathayams, cots and tables.' : '';
  else if (mine.st === 'caught' && V.ph === 'seek') hint = 'Watching the seeker. Drag to look around.';
  const h = $('#hint'); h.hidden = !hint; if (hint && h.textContent !== hint) h.textContent = hint;
  // danger vignette + heartbeat for hiders
  let danger = 0;
  if (mine.st === 'hide' && V.ph === 'seek' && sk) {
    danger = mine.spot;
    const d = hyp(sk.x - me.x, sk.z - me.z);
    const near = d < 9 && (mine.hid >= 0 || losClear(sk.x, sk.z, me.x, me.z)) ? 1 - d / 9 : 0;
    const lvl = Math.max(danger, near * .6);
    if (lvl > .05) { hbT -= dt; if (hbT <= 0) { hbT = 1.1 - lvl * .7; A.S.heart(.5 + lvl * .5); } }
  }
  $('#vig').style.opacity = clamp(danger * 1.2, 0, 1);
}
const _r = new THREE.Vector3();
let eleT = 12, bellT = 20, splT = 6;
function srcMix(x, z, fall) { const lx = camera.position.x, lz = camera.position.z, dx = x - lx, dz = z - lz, d = hyp(dx, dz) || 1; _r.setFromMatrixColumn(camera.matrixWorld, 0); return {v: 1 / (1 + d / fall), pan: (dx * _r.x + dz * _r.z) / d, d}; }
function ambience(dt, dusk) {
  birdT -= dt; if (birdT < 0) { birdT = 4 + Math.random() * 8; if (Math.random() > dusk + .2) A.S.crow(); }
  const S = MAP.snd || [], quiet = V && V.ph === 'seek' ? .7 : 1;
  const wsrc = S.find(s => s.k === 'water'), wNear = wsrc ? clamp(1 - Math.abs(camera.position.z - (MAP.shore || wsrc.z)) / 35, .15, 1) : 0;
  A.beds({birds: clamp(1 - dusk * 1.3, 0, 1) * .55 * quiet, crickets: clamp((dusk - .25) * 1.6, 0, 1) * .5, water: wNear * .5});
  // evening temple song: starts as the sun sets (sandhya), always on at the festival
  const tp = S.find(s => s.k === 'temple');
  if (tp) { const m = srcMix(tp.x, tp.z, tp.melam ? 22 : 30); const eve = tp.melam ? 1 : clamp((dusk - .12) * 3.5, .25, 1); const w = S.find(s => s.k === 'water');
    A.ambient({music: (tp.melam ? .55 : .5) * m.v * eve * quiet, pan: m.pan, melam: tp.melam, water: 0}); }
  const pick = k => { const a = S.filter(s => s.k === k); return a[Math.random() * a.length | 0]; };
  eleT -= dt; if (eleT < 0) { eleT = 22 + Math.random() * 30; const c = pick('ele'); if (c) { const m = srcMix(c.x, c.z, 14); A.L.trumpet(Math.min(1, m.v * 1.4) * quiet, m.pan); } }
  bellT -= dt; if (bellT < 0) { bellT = 18 + Math.random() * 25; if (tp) { const m = srcMix(tp.x, tp.z, 25); A.L.bell(Math.min(1, m.v * 1.5), m.pan); } }
  splT -= dt; if (splT < 0) { splT = 4 + Math.random() * 7; const c = pick('boat') || pick('water'); if (c) { const m = srcMix(c.x + (Math.random() - .5) * 20, c.z, 10); A.L.splash(m.v, m.pan); } }
}

// ---------------- screens ----------------
const show = (id, on) => { $(id).hidden = !on; };
function showScreen(id) { document.body.classList.remove('ingame'); show('#topbar', id === 'sTitle'); if (id === 'sTitle') renderHome(); $('#menu').hidden = false; for (const s of ['sTitle', 'sLobby', 'sEnd']) show('#' + s, s === id); show('#hud', false); show('#hudR', false); show('#hint', false); for (const q of ['#compass', '#mapTag', '#prompt', '#tuck', '#help']) show(q, false); $('#intro').classList.add('out'); $('#touch').style.display = 'none'; $('#eyes').hidden = true; $('#vig').style.opacity = 0; if (document.pointerLockElement) document.exitPointerLock(); }
function enterGame() { enterGameUI(); me.tp = -1; lastEv = V && V.ev && V.ev.length ? V.ev[V.ev.length - 1][0] - 1 : 0; clearKids(); demo = null; }
function renderLobby(L) {
  const host = ROLE === 'host';
  const pub = L.pub || (host && LOBBY.pub);
  $('#lTitle').textContent = pub ? 'Quick play · public group' : host ? (NET ? 'Your game' : 'Practice with bots') : 'Waiting for the host';
  $('#lCodeBox').hidden = !NET || pub; $('#lCode').textContent = CODE;
  $('#lWa').href = 'https://wa.me/?text=' + encodeURIComponent(invite());
  $('#hostOpts').hidden = !host;
  for (const b of document.querySelectorAll('[data-k]')) b.classList.toggle('on', +b.dataset.k === L.k);
  for (const b of document.querySelectorAll('[data-s]')) b.classList.toggle('on', +b.dataset.s === L.s);
  const ul = $('#lKids'); ul.textContent = '';
  const rows = L.L.map(([k, n, lk]) => ({n: n + (k === 'H' ? ' (host)' : '') + ((host && k === 'H') || (!host && NET && k === NET.key) ? ' · you' : ''), lk, bot: false}));
  let bi = 0; while (rows.length < L.k) rows.push({n: BOTN[bi++] + ' (bot)', lk: (rows.length * 3) % LOOKS.length, bot: true});
  for (const r of rows) { const li = document.createElement('li'); if (r.bot) li.className = 'bot'; const i = document.createElement('i'); i.style.background = hex(LOOKS[r.lk % LOOKS.length].shirt); li.append(i, r.n); ul.appendChild(li); }
  if (L.m !== undefined && L.m !== curMap) loadMap(L.m);
  mapCards($('#lMaps'), L.m | 0, host, i => { if (ROLE !== 'host') return; LOBBY.map = i; loadMap(i); renderLobby(lobbySnap()); });
  show('#bStart', host); $('#bStart').textContent = pub ? 'Start now' : 'Start counting';
  if (!host && !pub) $('#lMsg').textContent = 'The host picks the settings and starts the game.';
}
function showLobby() { showScreen('sLobby'); G = null; V = {ph: 'lobby'}; clearKids(); $('#lMsg').textContent = LOBBY.pub ? 'Waiting for players...' : NET ? 'Send the code to your friends. Keep this tab open: your phone or laptop runs the game.' : ''; renderLobby(lobbySnap()); }
function showEnd() {
  const s = V.summary; if (!s) return;
  showScreen('sEnd'); const sk = nameOf(s.sk), list = a => a.map(nameOf).join(', ');
  $('#enT').textContent = s.why === 'all' ? `${sk} found everyone!` : s.hid.length ? 'Still hidden when amma called' : 'Kali kazhinju';
  const parts = [];
  if (s.found.length) parts.push(`${sk} found ${list(s.found)}.`);
  if (s.safe.length) parts.push(`${list(s.safe)} touched ${BASE.name}.`);
  if (s.hid.length) parts.push(`${list(s.hid)} stayed hidden.`);
  parts.push(s.found.length ? `${nameOf(s.next)} was found first, so ${nameOf(s.next)} counts next.` : `Nobody was found, so ${sk} counts again.`);
  $('#enS').textContent = parts.join(' ');
  const tbl = $('#enTbl'); tbl.textContent = '';
  for (const p of V.pl.slice().sort((a, b) => b.score - a.score)) { const tr = document.createElement('tr'); const a = document.createElement('td'), b = document.createElement('td'); a.textContent = p.name + (p.hk === myKey ? ' (you)' : ''); b.textContent = p.score; tr.append(a, b); tbl.appendChild(tr); }
  show('#bNext', ROLE === 'host'); $('#enM').textContent = '';
}
function invite() { const base = location.href.split('#')[0].split('?')[0]; return inArtifact ? `Ollichu kali? Open the Ollichu Kali page and join with code ${CODE}` : `Ollichu kali tonight? Join my hide and seek: ${base}#${CODE}  (code ${CODE})`; }
function genCode() { const A0 = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; let s = ''; for (let i = 0; i < 4; i++) s += A0[Math.floor(Math.random() * A0.length)]; return s; }
function leave(msg) {
  clearInterval(hostTimer); clearInterval(sendTimer); hostTimer = sendTimer = null;
  if (NET) try { NET.close(); } catch (e) {}
  NET = null; ROLE = null; G = null; V = null; lastSnap = null; CLI.clear(); clearKids(); myKey = 'H'; LOBBY.pub = false; LOBBY.cd = -1; LOBBY.alone = 0; if (!leave.keepQP) QP.on = false;
  showScreen('sTitle'); $('#msg').textContent = msg || ''; startDemo();
}
function setName() { me.n = cleanName($('#nm').value); try { localStorage.setItem('ok_name', me.n); localStorage.setItem('ok_look', me.look); } catch (e) {} }
try { $('#nm').value = localStorage.getItem('ok_name') || ''; me.look = (+localStorage.getItem('ok_look') || 0) % LOOKS.length; } catch (e) {}
const syncLook = () => { $('#lookSw').style.background = hex(LOOKS[me.look].shirt); };
syncLook();
$('#bLook').onclick = () => { me.look = (me.look + 1) % LOOKS.length; syncLook(); setName(); };
const h0 = (location.hash || '').replace('#', '').toUpperCase(); if (/^[A-Z]{4}$/.test(h0)) $('#code').value = h0;
$('#bHow').onclick = () => toggleHelp(true); $('#bHelp').onclick = () => toggleHelp();
// loading screen: the lamp is lit while the world builds, then "Tap to start" (which also unlocks sound)
const TIPS = ['Tip: one kid fits in each pathayam, so find yours early.', 'Tip: whistle when the seeker is close to earn a brave point.', 'Tip: crouch in the paddy at dusk and you almost vanish.', 'Tip: the seeker can look inside hiding places. Listen for footsteps.'];
function finishLoading() {
  const lb = $('#lbar'); lb.classList.add('done'); $('#lTip').textContent = TIPS[Math.random() * TIPS.length | 0];
  setTimeout(() => { const b = $('#bEnter'); b.hidden = false; b.focus(); }, 350);
}
$('#bEnter').onclick = () => { A.init(); $('#load').classList.add('out'); setTimeout(() => $('#load').remove(), 1000); };
const syncSnd = () => { $('#bSnd').textContent = A.muted ? '🔇 Sound off' : '🔊 Sound on'; $('#bMute').textContent = A.muted ? 'Sound off' : 'Sound on'; };
$('#bSnd').onclick = () => { A.init(); A.setMuted(!A.muted); syncSnd(); };
function mapCards(box, sel, enabled, pick) {
  if (!box.childElementCount) MAPS.forEach((m, i) => { const b = document.createElement('button'); b.style.setProperty('--c1', m.c1); b.style.setProperty('--c2', m.c2); b.innerHTML = `<b>${m.name}</b><span>${m.ml}</span><small>${m.blurb}</small>`; b.onclick = () => box._pick && box._pick(i); box.appendChild(b); });
  box._pick = pick; [...box.children].forEach((b, i) => { b.classList.toggle('on', i === sel); b.disabled = !enabled; b.setAttribute('aria-pressed', i === sel); });
}
const LIVE = ['evening at the tharavadu', 'sunset on the backwaters', 'festival night at the temple', 'after the bell at the village school'];
function renderHome() { mapCards($('#hMaps'), LOBBY.map, true, i => { if (i === LOBBY.map) return; LOBBY.map = i; startDemo(); renderHome(); }); $('#liveTxt').textContent = 'Live · ' + LIVE[LOBBY.map]; }
renderHome();

function stopDemo() { demo = null; clearKids(); }
function startHosting() { ROLE = 'host'; myKey = 'H'; lastTick = now(); clearInterval(hostTimer); hostTimer = setInterval(hostTick, 1000 / 30); stopDemo(); showLobby(); }
$('#bPrac').onclick = () => { A.init(); setName(); NET = null; CODE = ''; LOBBY.pub = false; startHosting(); };
$('#bCreate').onclick = async () => {
  QP.on = false; A.init(); setName(); const b = $('#bCreate'); b.disabled = true; $('#msg').textContent = 'Opening a game...';
  for (let tries = 0; tries < 3; tries++) { CODE = genCode(); try { NET = await makeHost(CODE, hostH); break; } catch (e) { NET = null; if (e.message !== 'retry') { $('#msg').textContent = e.message; b.disabled = false; return; } } }
  b.disabled = false; if (!NET) { $('#msg').textContent = 'Could not open a game. Try again.'; return; }
  $('#msg').textContent = ''; LOBBY.pub = false; startHosting();
};
$('#bJoin').onclick = async () => {
  QP.on = false; A.init(); setName(); const code = $('#code').value.trim().toUpperCase(); if (!/^[A-Z]{4}$/.test(code)) { $('#msg').textContent = 'Enter the 4-letter code your friend sent.'; return; }
  const b = $('#bJoin'); b.disabled = true; $('#msg').textContent = 'Finding ' + code + '...';
  try {
    CODE = code; ROLE = 'client'; stopDemo(); NET = await makeClient(code, clientH, meMsg()); myKey = NET.key;
    $('#msg').textContent = ''; clearInterval(sendTimer); sendTimer = setInterval(() => NET && NET.send(meMsg()), NET.kind === 'room' ? 100 : 66);
    if (!V || V.ph === 'lobby') { showScreen('sLobby'); renderLobby(V && V.L ? V : {k: 6, s: 120, L: []}); $('#lMsg').textContent = 'Connected. Waiting for the host...'; }
  } catch (e) { ROLE = null; NET = null; $('#msg').textContent = e.message; if (!demo) startDemo(); }
  b.disabled = false;
};
// ---------------- quick play: join a public group with waiting players, or open one ----------------
const QP = {on: false, t0: 0, skip: new Set(), busy: false};
const SLOTS = 6;
async function quickPlay() {
  if (QP.busy) return; QP.busy = true; QP.on = true; A.init(); setName();
  const b = $('#bQuick'); b.disabled = true; const say = t => { $('#msg').textContent = t; if (!$('#sLobby').hidden) $('#lMsg').textContent = t; };
  say('Looking for players online...'); stopDemo();
  try {
    for (let pass = 0; pass < 3 && QP.on; pass++) {
      // 1) look in every public group at once and join the first one that answers
      const codes = []; for (let i = 1; i <= SLOTS; i++) if (!QP.skip.has('PUB' + i)) codes.push('PUB' + i);
      let win = null; const pend = {};
      const w = await probeGroups(codes);
      if (w) { adopt(w); say(''); return; }
      if (!QP.on) return;
      // 2) open the first free public group and wait there for others
      for (const code of codes) {
        try { NET = await makeHost(code, hostH); CODE = code; LOBBY.pub = true; LOBBY.cd = -1; LOBBY.alone = 0; LOBBY.k = Math.max(LOBBY.k, 6); say(''); startHosting(); return; }
        catch (e2) { NET = null; if (e2.message !== 'retry') break; }
      }
    }
    say('Could not reach the online server. Try again, or play with bots.'); QP.on = false; ROLE = null; if (!demo) startDemo();
  } finally { QP.busy = false; b.disabled = false; }
}
// look in several public groups at once; resolve with the first that answers, or null
async function probeGroups(codes) {
  let win = null; const pend = {};
  const tries = codes.map(code => makeClient(code, {
    onSnap(sn) { if (win && win.code === code && win.live) clientH.onSnap(sn); else if (!win || win.code === code) pend[code] = sn; },
    onGone() { if (win && win.code === code && win.live) clientH.onGone(); },
  }, meMsg(), true).then(net => { if (win || !QP.on) { try { net.close(); } catch (e) {} throw new Error('late'); } win = {code, net, pend}; return win; }));
  try { return await Promise.any(tries); } catch (e) { return null; }
}
function adopt(w) {
  ROLE = 'client'; CODE = w.code; NET = w.net; myKey = NET.key; V = null; QP.t0 = now(); w.live = true;
  clearInterval(sendTimer); sendTimer = setInterval(() => NET && NET.send(meMsg()), NET.kind === 'room' ? 100 : 66);
  if (w.pend[w.code]) clientH.onSnap(w.pend[w.code]);
  if (!V || V.ph === 'lobby') { showScreen('sLobby'); renderLobby(V && V.L ? V : {k: 6, s: 120, L: [], pub: 1}); }
}
// a lone public host keeps checking lower-numbered groups, so split groups merge back together
let mergeT = 0, merging = false;
async function mergeCheck() {
  const my = +CODE.slice(3), codes = []; for (let i = 1; i < my; i++) codes.push('PUB' + i);
  if (!codes.length) return; merging = true;
  const w = await probeGroups(codes);
  if (w) { if (ROLE === 'host' && LOBBY.pub && !G && CLI.size === 0) { clearInterval(hostTimer); hostTimer = null; try { NET.close(); } catch (e) {} LOBBY.pub = false; adopt(w); } else try { w.net.close(); } catch (e) {} }
  merging = false;
}
function fullGroup() { QP.skip.add(CODE); requeue('That group is full. Trying another...'); }
function requeue(msg) { leave.keepQP = true; leave(msg); leave.keepQP = false; QP.on = true; setTimeout(quickPlay, 300 + Math.random() * 1500); }
$('#bQuick').onclick = () => { QP.skip.clear(); quickPlay(); };
$('#code').addEventListener('keydown', e => { if (e.key === 'Enter') $('#bJoin').click(); });
for (const b of document.querySelectorAll('[data-k]')) b.onclick = () => { LOBBY.k = +b.dataset.k; renderLobby(lobbySnap()); };
for (const b of document.querySelectorAll('[data-s]')) b.onclick = () => { LOBBY.s = +b.dataset.s; renderLobby(lobbySnap()); };
$('#bStart').onclick = () => { A.init(); startGame(); };
$('#bLeave').onclick = () => leave(); $('#bQuit').onclick = () => leave(); $('#bEndLeave').onclick = () => leave();
$('#bNext').onclick = () => { if (G) { startRound(G); V = hostView(); } };
$('#bCopy').onclick = async () => { try { await navigator.clipboard.writeText(invite()); $('#lMsg').textContent = 'Invite copied. Paste it in your WhatsApp group.'; } catch (e) { $('#lMsg').textContent = 'Code: ' + CODE; } };
$('#bMute').onclick = () => { A.setMuted(!A.muted); syncSnd(); };
addEventListener('pointerdown', () => A.init(), {once: true});

// ---------------- title demo: a bots-only game behind the menu ----------------
function startDemo() { loadMap(LOBBY.map); demo = newGame(6, 90); demo.auto = true; const names = BOTN.slice().sort(() => Math.random() - .5); for (let i = 0; i < 6; i++) addPlayer(demo, '', names[i], (i * 3 + 1) % LOOKS.length); startRound(demo); demo.t = 4; }
startDemo();
function setOnline(n) { document.querySelectorAll('.onl').forEach(e => e.hidden = false); document.querySelectorAll('.onlN').forEach(e => e.textContent = n); }
onlineCounter(setOnline);

// ---------------- main loop ----------------
let lastF = now(), T0 = now(), endShown = false, stepAcc = 0;
function frame() {
  requestAnimationFrame(frame);
  const t = now(), dt = Math.min(.05, (t - lastF) / 1000); lastF = t; const tt = (t - T0) / 1000;
  let dusk = .3;
  if (!ROLE && demo) {
    step(demo, dt); const DV = {ph: demo.ph, t: demo.t, dark: demo.dark, sk: demo.sk, round: demo.round, seekT: demo.seekT, ev: demo.ev, summary: demo.summary, pl: demo.pl};
    V = DV; drawKids(dt, tt); V = null; dusk = .22 + demo.dark * .55; cinematic(tt, dt);
  } else if (ROLE && V && V.ph !== 'lobby') {
    handleEvents();
    updateMe(dt);
    if (ROLE === 'client' && NET) { /* sent on timer */ }
    drawKids(dt, tt);
    dusk = V.ph === 'count' ? .12 + (1 - V.t / COUNT_T) * .1 : V.ph === 'seek' ? .22 + V.dark * .64 : .88;
    const mine = myPlayer();
    if (V.ph === 'end') {
      if (!endShown) { endShown = true; showEnd(); }
      if (ROLE === 'host' && G) $('#enM').textContent = `Next round in ${Math.max(0, Math.ceil(G.t))}...`; else $('#enM').textContent = `Next round in ${Math.max(0, Math.ceil(V.t))}...`;
      cinematic(tt, dt, -1, 3, 16, 6);
    } else {
      if (endShown) { endShown = false; showScreen(null); enterGameUI(); }
      if (mine && mine.st === 'seek' && V.ph === 'count') { // facing the tree
        camPos.lerp(_v.set(COUNT_POS.x + .15, heightAt(COUNT_POS.x, COUNT_POS.z) + 1.6, COUNT_POS.z - 1.6), Math.min(1, dt * 4)); camera.position.copy(camPos); camera.lookAt(BASE.x, 1.5, BASE.z);
      } else if (mine && mine.hid >= 0 && HIDES[mine.hid]) {
        const h = HIDES[mine.hid], tall = /almirah/.test(h.name), bx = h.x + (h.ex - h.x) * .55, bz = h.z + (h.ez - h.z) * .55, y = heightAt(h.ex, h.ez) + (tall ? 1.25 : .42);
        cam.pitch = clamp(cam.pitch, .05, .6); camPos.set(bx, y, bz); camera.position.copy(camPos);
        camera.lookAt(bx + Math.sin(cam.yaw) * 4, y + .2 - (cam.pitch - .3) * 2.5, bz + Math.cos(cam.yaw) * 4); followCam.tp = -2;
      } else if (mine && (mine.st === 'caught' || mine.st === 'safe')) {
        const s = V.pl[V.sk]; const k = s && kids.get(s.id); const tx = k ? k.x : BASE.x, tz = k ? k.z : BASE.z;
        cam.dist = Math.max(cam.dist, 6); followCam(dt, tx, heightAt(tx, tz) + 1.4, tz);
      } else if (mine) {
        const tx = me.x, tz = me.z; followCam(dt, tx, heightAt(tx, tz) + (me.cr ? .95 : 1.35), tz, me.tp !== followCam.tp); followCam.tp = me.tp;
      }
      updateHud(dt);
    }
  } else {
    cinematic(tt, dt);
  }
  dusk = Math.min(.96, dusk + MAP.dusk0 * (1 - dusk));
  setDusk(scene.userData.dusk === undefined ? dusk : scene.userData.dusk + (dusk - scene.userData.dusk) * Math.min(1, dt * 1.5));
  // sky follows the camera; shadow box follows the action
  sky.position.copy(camera.position); stars.position.copy(camera.position);
  // lamp flicker
  const fl = 1 + Math.sin(tt * 13) * .06 + Math.sin(tt * 31) * .04; for (const l of lamps) l.intensity *= fl;
  for (const f of W.flames) f.scale.y = .85 + Math.sin(tt * 17 + f.id) * .15;
  // fireflies + birds
  if (ffM.opacity > 0) { for (let i = 0; i < FF; i++) { const b = ffB[i]; ffP[i * 3] = b.x + Math.sin(tt * .5 + b.ph) * 1.2; ffP[i * 3 + 1] = b.y + Math.sin(tt * .9 + b.ph * 2) * .4; ffP[i * 3 + 2] = b.z + Math.cos(tt * .4 + b.ph) * 1.2; } ffG.attributes.position.needsUpdate = true; ffM.size = .25 + Math.sin(tt * 3) * .08; }
  const dk = scene.userData.dusk;
  for (const b of birds) { b.x += b.v * dt; if (b.x > 220) b.x = -220 - Math.random() * 100; b.m.position.set(b.x, b.y, b.z); b.m.rotation.y = -Math.PI / 2; b.m.scale.set(.9, .9 * (1 + Math.sin(tt * 8 + b.ph) * .5), .9); b.m.visible = dk < .8; }
  if (ROLE || demo) ambience(dt, dk);
  renderer.render(scene, camera);
}
function enterGameUI() { document.body.classList.add('ingame'); show('#topbar', false); $('#menu').hidden = true; show('#hud', true); show('#hudR', true); show('#mapTag', true); if (coarse) $('#touch').style.display = 'block'; }
requestAnimationFrame(frame);
requestAnimationFrame(() => { renderer.compile(scene, camera); loadMap.ready = true; const wait = Math.max(0, 1900 - performance.now()); setTimeout(finishLoading, wait); });

// debug hook for tests
window.__ok = {onl: n => setOnline(n), startRound: g => startRound(g), ff(g, sec) { for (let i = 0; i < sec * 30; i++) step(g, 1 / 30); }, get V() { return V; }, get G() { return G; }, me, cam, get ROLE() { return ROLE; }, get CODE() { return CODE; }, setDusk, HIDES, A, act: () => doAct(), wh: () => doWhistleReq(), tpMe(x, z, yaw) { const p = G.pl.find(q => q.hk === "H"); p.x = x; p.z = z; p.yaw = yaw || 0; p.tp++; cam.yaw = yaw || 0; }};
