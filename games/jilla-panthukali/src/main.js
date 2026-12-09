import * as THREE from 'three';
import {DISTRICTS, byId} from './districts.js';
import {buildWorld, makePlayer, GW, GH, PR} from './world.js';
import {createBoard} from './lb.js';
import * as A from './audio.js';

const $ = s => document.querySelector(s);
const show = (el, on = true) => { (typeof el === 'string' ? $(el) : el).hidden = !on; };
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = a => a[(Math.random() * a.length) | 0];
const Q = new URLSearchParams(location.search);

// ── renderer ──
const cv = $('#cv');
const renderer = new THREE.WebGLRenderer({canvas: cv, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('cap')});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 900);
let W = 1, H = 1;
function resize() {
  W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); cam.aspect = W / H;
  // keep the whole goal (plus a bit) in view on tall phones
  const needH = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(30)) / cam.aspect);
  cam.fov = clamp(THREE.MathUtils.radToDeg(Math.max(THREE.MathUtils.degToRad(46), needH)), 46, 82); cam.updateProjectionMatrix();
  trail.width = W * devicePixelRatio; trail.height = H * devicePixelRatio;
}
const trail = $('#trail'), tg = trail.getContext('2d');
addEventListener('resize', resize);

let world, ball, ballShadow, kicker, keeper, ring;
const BALL_R = 0.11, SPOT = new THREE.Vector3(0, BALL_R, 11);

// ── state ──
const store = {get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }};
let myD = store.get('jf_dist', null); if (!byId[myD]) myD = null;
let challenge = null;
{ const c = Q.get('c'), s = +Q.get('s'); if (byId[c] && s >= 0 && s <= 5) challenge = {d: c, s}; }
let G = null; // current match
let mode = 'load'; // load | menu | aim | run | fly | after | end
let board = null, sortK = 'g';

// ── scene setup ──
function setup() {
  world = buildWorld(scene);
  const bt = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#f7f7f2'; g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#1b1b1b'; for (let i = 0; i < 14; i++) { const x = (i % 7) * 37 + (i > 6 ? 18 : 0), y = i > 6 ? 84 : 30; g.beginPath(); for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; g.lineTo(x + Math.cos(a) * 13, y + Math.sin(a) * 13); } g.fill(); }
    g.fillStyle = '#ff7a2e'; g.fillRect(0, 58, 256, 10); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 24, 18), new THREE.MeshStandardMaterial({map: bt, roughness: 0.45}));
  ball.castShadow = true; scene.add(ball); ball.position.copy(SPOT);
  ballShadow = new THREE.Mesh(new THREE.CircleGeometry(BALL_R * 1.1, 16), new THREE.MeshBasicMaterial({color: 0, transparent: true, opacity: 0.35, depthWrite: false}));
  ballShadow.rotation.x = -Math.PI / 2; scene.add(ballShadow);
  ring = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.31, 40), new THREE.MeshBasicMaterial({color: 0xffc35c, transparent: true, opacity: 0.8, depthWrite: false}));
  ring.rotation.x = -Math.PI / 2; ring.position.set(SPOT.x, 0.02, SPOT.z); scene.add(ring);
}
function dressPlayers() {
  if (kicker) scene.remove(kicker.g); if (keeper) scene.remove(keeper.g);
  const me = byId[G ? G.me : myD || 'tsr'], riv = byId[G ? G.riv : 'mlp'];
  kicker = makePlayer({c1: me.c1, c2: me.c2, num: '10', label: me.short}); scene.add(kicker.g);
  keeper = makePlayer({c1: riv.c1, c2: riv.c2, num: '1', label: riv.short, keeper: true, skin: '#7b4a2e'}); scene.add(keeper.g);
  resetPlayers();
}
function resetPlayers() {
  kicker.g.position.set(-1.05, 0, 12.35); kicker.g.rotation.y = 0.4; pose(kicker, 0);
  keeper.g.position.set(0, 0, 0.25); keeper.g.rotation.set(0, 0, 0); keeper.hips.position.y = 0.95; keeper.hips.rotation.y = Math.PI;
  K.x = 0; K.y = 0.95; K.tilt = 0; K.diving = false; K.side = 0;
}
// limb pose helpers
function pose(p, t, kick = 0) {
  const s = Math.sin(t);
  p.legL.rotation.x = s * 0.7; p.legR.rotation.x = -s * 0.7 - kick; p.armL.rotation.x = -s * 0.6; p.armR.rotation.x = s * 0.6;
  p.armL.rotation.z = 0.1; p.armR.rotation.z = -0.1;
}

// ── keeper ──
const K = {x: 0, y: 0.95, tilt: 0, diving: false, side: 0, tx: 0, ty: 1, delay: 0, speed: 6, t: 0};
function keeperIdle(t) {
  if (K.diving) return;
  const sway = Math.sin(t * 2.1) * 0.55;
  K.x += (sway - K.x) * 0.05; keeper.g.position.x = K.x;
  keeper.hips.position.y = 0.95 + Math.abs(Math.sin(t * 4.2)) * 0.04;
  keeper.armL.rotation.z = 0.7 + Math.sin(t * 3) * 0.1; keeper.armR.rotation.z = -0.7 - Math.sin(t * 3) * 0.1;
  keeper.legL.rotation.z = 0.18; keeper.legR.rotation.z = -0.18; keeper.g.rotation.z = 0;
}
// decide where to dive once the ball is struck. Like the original KICKD keeper: half the time he
// reads it, a fifth of the time he guesses the wrong way, otherwise he reacts late.
function keeperDecide(px, py, n) {
  const r = Math.random(), lvl = clamp(n / 4, 0, 1);
  if (r < 0.48 + lvl * 0.06) { K.tx = px + rnd(-0.5, 0.5); K.ty = py + rnd(-0.3, 0.3); K.delay = rnd(0.06, 0.16); K.speed = 6.4 + lvl * 0.8; }
  else if (r < 0.7) { K.tx = Math.abs(px) < 1 ? (Math.random() < .5 ? -2.2 : 2.2) : -Math.sign(px) * rnd(1.6, 3); K.ty = rnd(0.5, 1.6); K.delay = rnd(0.05, 0.12); K.speed = 6.5; }
  else { K.tx = px; K.ty = py; K.delay = rnd(0.28, 0.38); K.speed = 4.6 + lvl * 0.6; }
  K.tx = clamp(K.tx, -3.0, 3.0); K.ty = clamp(K.ty, 0.25, 2.2); K.diving = true; K.t = 0; K.p = undefined; K.x0 = K.x; K.side = Math.sign(K.tx - K.x) || 1;
}
function keeperStep(dt) {
  if (!K.diving) return;
  K.t += dt; if (K.t < K.delay) return;
  if (K.p === undefined || K.t - dt < K.delay) {
    // plan the dive: the body is a 2.2 m line from the feet to the gloves, tipped by theta
    const dist = Math.abs(K.tx - K.x0), far = dist > 1.0 || K.ty < 1.0;
    K.lift = clamp(K.ty - 2.05, 0, 0.45);
    const d = far ? 2.15 : 1.25; K.th = Math.acos(clamp((K.ty - K.lift) / d, 0, 1));
    K.fx = clamp(K.tx - K.side * d * Math.sin(K.th), K.x0 - 1.5, K.x0 + 1.5);
    K.dur = (0.3 + 0.16 * dist) * 6.4 / K.speed; K.up = K.ty > 1.2 || far;
  }
  K.p = clamp((K.t - K.delay) / K.dur, 0, 1); const e = 1 - Math.pow(1 - K.p, 2.2);
  K.x = K.x0 + (K.fx - K.x0) * e; K.tilt = -K.side * K.th * e;
  keeper.g.position.x = K.x; keeper.g.position.y = K.lift * Math.sin(Math.min(1, K.p * 1.2) * Math.PI / 2); keeper.g.rotation.z = K.tilt;
  const ar = K.up ? 2.6 + 0.3 * e : 1.0 + e; keeper.armL.rotation.z = ar; keeper.armR.rotation.z = -ar;
  keeper.legL.rotation.z = 0.3; keeper.legR.rotation.z = -0.3;
}
// the keeper's body as a capsule (feet to gloves) plus the gloves themselves
function gloves() {
  keeper.g.updateMatrixWorld(true);
  const a = new THREE.Vector3(0, -0.66, 0).applyMatrix4(keeper.armL.matrixWorld), b = new THREE.Vector3(0, -0.66, 0).applyMatrix4(keeper.armR.matrixWorld);
  const feet = new THREE.Vector3(0, 0.15, 0).applyMatrix4(keeper.g.matrixWorld), head = new THREE.Vector3(0, 0.84, 0).applyMatrix4(keeper.hips.matrixWorld);
  const top = a.clone().add(b).multiplyScalar(0.5);
  return {a, b, feet, head, top, body: head};
}
function segDist(px, py, a, b) { const vx = b.x - a.x, vy = b.y - a.y; const t = clamp(((px - a.x) * vx + (py - a.y) * vy) / (vx * vx + vy * vy || 1), 0, 1); return Math.hypot(px - (a.x + vx * t), py - (a.y + vy * t)); }

// ── match ──
const PHR = {
  goal: [['ഗോൾ!!!', 'GOAL'], ['എന്താ ഷോട്ട്! 🔥', 'GOAL'], ['വല കുലുങ്ങി! ⚽', 'GOAL'], ['കിടിലൻ ഗോൾ!', 'GOAL']],
  save: [['സേവ്! 🧤', 'SAVED'], ['കീപ്പർ തടുത്തു!', 'SAVED'], ['അയ്യോ… പിടിച്ചു!', 'SAVED']],
  post: [['പോസ്റ്റ്! 😱', 'OFF THE POST'], ['ബാറിൽ തട്ടി! 😱', 'OFF THE WOODWORK']],
  over: [['മേലേക്ക് പോയി! 🙈', 'OVER THE BAR']], wide: [['പുറത്തേക്ക്! 🙈', 'WIDE']],
};
const ENDMSG = ['ഒന്നും വീണില്ല… അടുത്ത തവണ നോക്കാം 💪', 'ഒരെണ്ണം കേറി! തുടങ്ങിയതല്ലേ ഉള്ളൂ', 'കൊള്ളാം, പക്ഷേ ജില്ലയ്ക്ക് ഇത് പോരാ!', 'നല്ല കളി! ജില്ല അഭിമാനിക്കും 👏', 'കിടിലൻ! ഏതാണ്ട് പെർഫക്റ്റ് 🔥', 'ഇതിഹാസം! 5/5, നാട്ടിലെ ഹീറോ 🏆'];

function startMatch() {
  if (!myD) { openPick(); return; }
  store.set('jf_dist', myD);
  let riv = challenge && challenge.d !== myD ? challenge.d : pick(DISTRICTS.filter(d => d.id !== myD)).id;
  timers.length = 0; RU = null; G = {me: myD, riv, res: [], n: 0};
  dressPlayers(); hideAll(); show('#hud'); show('#bQuit'); renderHud();
  A.whistle(0.5); camGo('aim', 1.0); after(900, () => toAim());
}
function toAim() {
  mode = 'aim'; ball.position.copy(SPOT); ball.rotation.set(0, 0, 0); B.v.set(0, 0, 0); B.state = 'rest'; B.crossed = false; B.outcome = null; B.t = 0;
  resetPlayers(); show('#hint'); $('#hint').textContent = G.n === 0 ? '⚽ പന്തിൽ നിന്ന് ഗോളിലേക്ക് വരയ്ക്കൂ' : pick(['⚽ വരച്ച് അടിക്കൂ', '↪ വളച്ച് വരച്ചാൽ പന്ത് വളയും', '⚡ വേഗത്തിൽ വരച്ചാൽ പവർ കൂടും']);
  A.tension(true); renderHud();
}
function renderHud() {
  const me = byId[G.me], rv = byId[G.riv];
  $('#hMe').innerHTML = `<i style="background:${me.c1};color:${me.c2}">${me.short}</i>${me.ml}`;
  $('#hRiv').innerHTML = `🧤 ${rv.ml}<i style="background:${rv.c1};color:${rv.c2}">${rv.short}</i>`;
  $('#hSc').textContent = G.res.filter(r => r === 'goal').length;
  $('#hDots').innerHTML = Array.from({length: 5}, (_, i) => { const r = G.res[i]; return `<b class="${r === 'goal' ? 'g' : r ? 'x' : i === G.n && mode === 'aim' ? 'now' : ''}">${r === 'goal' ? '⚽' : r ? '✕' : ''}</b>`; }).join('');
}

// ── ball flight ──
const B = {v: new THREE.Vector3(), ax: 0, state: 'rest', crossed: false, outcome: null, t: 0, spin: new THREE.Vector3()};
const GRAV = 9.81;
// plan a shot that reaches (px, py) on the goal line after T seconds with sideways bend `bend` (m at mid-flight)
function shoot(px, py, T, bend) {
  const p0 = SPOT; const ax = -8 * bend / (T * T);
  B.ax = ax; B.v.set((px - p0.x - 0.5 * ax * T * T) / T, (py - p0.y + 0.5 * GRAV * T * T) / T, (0 - p0.z) / T);
  B.state = 'fly'; B.crossed = false; B.outcome = null; B.t = 0; B.T = T; B.px = px; B.py = py;
  B.spin.set(rnd(-20, -12), ax * 2, 0);
  keeperDecide(px, py, G ? G.n : 0);
  mode = 'fly'; A.kick(); A.tension(false); show('#hint', false);
}
function ballStep(dt) {
  if (B.state === 'rest') return;
  const p = ball.position; const prevZ = p.z;
  if (B.state === 'fly') B.v.x += B.ax * dt;
  B.v.y -= GRAV * dt; p.addScaledVector(B.v, dt); B.t += dt;
  ball.rotation.x += B.spin.x * dt; ball.rotation.y += B.spin.y * dt;
  // ground
  if (p.y < BALL_R) { p.y = BALL_R; if (B.v.y < 0) B.v.y = -B.v.y * 0.45; B.v.x *= 0.85; B.v.z *= 0.85; B.spin.multiplyScalar(0.8); }
  if (B.state === 'fly' && !B.crossed && prevZ > 0 && p.z <= 0) cross(dt);
  // after a goal: the net catches it
  if (B.outcome === 'goal' && p.z < -0.15) {
    const back = -2.0 * (1 - clamp(p.y / GH, 0, 1)) + 0.15; // net slopes back to the ground
    if (p.z < back) { if (!B.netted) { B.netted = true; world.goal.hitNet(p.x, p.y, clamp(-B.v.z * 0.08, 0.25, 0.9)); A.net(); } p.z = back; B.v.z = -B.v.z * 0.12; B.v.x *= 0.3; B.ax = 0; }
    p.x = clamp(p.x, -GW + BALL_R, GW - BALL_R);
  }
  if (B.outcome === 'save' && B.state !== 'loose') { B.state = 'loose'; }
  // keep it in the ground
  if (p.z < -6) { p.z = -6; B.v.z = Math.abs(B.v.z) * 0.3; }
}
function cross(dt) {
  B.crossed = true;
  const p = ball.position; const x = p.x, y = p.y;
  // keeper first: gloves, body, head
  const gl = gloves(); const hitR = BALL_R + 0.2;
  const near = (v, r) => Math.hypot(v.x - x, v.y - y) < r;
  const saved = near(gl.a, hitR + 0.06) || near(gl.b, hitR + 0.06) || segDist(x, y, gl.feet, gl.top) < BALL_R + 0.22;
  const ax = Math.abs(x);
  const inMouth = ax < GW - BALL_R * 0.3 && y < GH - BALL_R * 0.3;
  const postHit = (Math.abs(ax - (GW + PR)) < BALL_R + PR && y < GH + PR) || (Math.abs(y - (GH + PR)) < BALL_R + PR && ax < GW + PR * 2);
  let out;
  if (saved && (inMouth || postHit)) { out = 'save'; B.v.z = rnd(3, 7); B.v.x = (x - gl.body.x) * 3 + rnd(-2, 2); B.v.y = rnd(1, 4); B.ax = 0; }
  else if (postHit) { out = 'post'; B.v.z = Math.abs(B.v.z) * 0.55; B.v.x = -B.v.x * 0.4 + Math.sign(x) * 1.5; B.ax = 0; A.post(); }
  else if (inMouth) out = 'goal';
  else out = y >= GH ? 'over' : 'wide';
  if (out !== 'goal' && out !== 'save' && out !== 'post') B.ax *= 0.3;
  B.outcome = out; B.netted = false;
  if (!window.__jfSim) after(out === 'goal' ? 350 : 250, () => result(out));
}

// ── drawing the shot ──
let path = null;
const ballScreen = () => { const v = ball.position.clone().project(cam); return {x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H}; };
function toGoalPlane(sx, sy) {
  const nd = new THREE.Vector2(sx / W * 2 - 1, -(sy / H) * 2 + 1); const r = new THREE.Raycaster(); r.setFromCamera(nd, cam);
  const t = -r.ray.origin.z / r.ray.direction.z; return r.ray.origin.clone().addScaledVector(r.ray.direction, t);
}
cv.addEventListener('pointerdown', e => {
  if (mode !== 'aim' || camS.t < 1) return; A.unlock();
  const b = ballScreen(); const d = Math.hypot(e.clientX - b.x, e.clientY - b.y);
  if (d > Math.max(90, H * 0.12) && e.clientY < H * 0.55) return; // start near the ball (or anywhere low on the screen)
  path = [{x: e.clientX, y: e.clientY, t: performance.now()}]; cv.setPointerCapture(e.pointerId); show('#hint', false);
});
cv.addEventListener('pointermove', e => { if (!path) return; const l = path[path.length - 1]; if (Math.hypot(e.clientX - l.x, e.clientY - l.y) > 4) path.push({x: e.clientX, y: e.clientY, t: performance.now()}); drawTrail(path, 1); });
const endPath = e => {
  if (!path) return; const P = path; path = null;
  const s = P[0], f = P[P.length - 1]; const len = Math.hypot(f.x - s.x, f.y - s.y);
  if (P.length < 3 || len < H * 0.06 || f.y > s.y - 10) { clearTrail(); show('#hint'); $('#hint').textContent = '⬆ ഗോളിലേക്ക് മുകളിലോട്ട് വരയ്ക്കൂ'; return; }
  fireFromPath(P); fadeTrail(P);
};
cv.addEventListener('pointerup', endPath); cv.addEventListener('pointercancel', endPath);

function fireFromPath(P) {
  const s = P[0], f = P[P.length - 1]; const len = Math.hypot(f.x - s.x, f.y - s.y);
  // where the line ends, projected on the goal line; a short flick keeps its direction
  let ex = f.x, ey = f.y;
  const gb = new THREE.Vector3(0, 0.4, 0).project(cam); const gy = (1 - gb.y) / 2 * H;
  if (ey > gy) { const k = (s.y - gy) / Math.max(1, s.y - ey); ex = s.x + (ex - s.x) * k; ey = gy; }
  const tgt = toGoalPlane(ex, ey);
  let px = clamp(tgt.x, -9, 9), py = clamp(tgt.y, BALL_R, 5.5);
  // bend: biggest sideways bulge of the drawn line from its chord, in screen units, made into metres
  const ux = (f.x - s.x) / len, uy = (f.y - s.y) / len; let dev = 0;
  for (const q of P) { const d = (q.x - s.x) * uy - (q.y - s.y) * ux; if (Math.abs(d) > Math.abs(dev)) dev = d; }
  const bend = clamp(-(dev / len) * 4.2, -1.8, 1.8);
  const dur = Math.max(60, f.t - s.t); const speed = (len / H) / (dur / 1000);
  const T = clamp(1.02 - speed * 0.17, 0.5, 1.0);
  runUp(() => shoot(px, py, T, bend));
}
let RU = null;
function runUp(then) { mode = 'run'; RU = {t: 0, from: kicker.g.position.clone(), to: new THREE.Vector3(-0.34, 0, 11.4), then}; }
function runStep(dt) {
  if (!RU) return; RU.t += dt; const k = clamp(RU.t / 0.38, 0, 1);
  kicker.g.position.lerpVectors(RU.from, RU.to, k); pose(kicker, k * 9, k > 0.8 ? (k - 0.8) * 8 : 0);
  if (k >= 1) { const f = RU.then; RU = null; pose(kicker, 0, 1.3); f(); after(300, () => pose(kicker, 0, 0)); }
}
function drawTrail(P, a) {
  tg.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); tg.clearRect(0, 0, W, H); if (P.length < 2) return;
  tg.lineCap = tg.lineJoin = 'round';
  tg.beginPath(); tg.moveTo(P[0].x, P[0].y); for (const q of P) tg.lineTo(q.x, q.y);
  tg.strokeStyle = `rgba(255,190,80,${0.35 * a})`; tg.lineWidth = 16; tg.stroke();
  tg.strokeStyle = `rgba(255,255,255,${0.95 * a})`; tg.lineWidth = 5; tg.setLineDash([14, 10]); tg.stroke(); tg.setLineDash([]);
  const l = P[P.length - 1], pr = P[Math.max(0, P.length - 4)], an = Math.atan2(l.y - pr.y, l.x - pr.x);
  tg.save(); tg.translate(l.x, l.y); tg.rotate(an); tg.beginPath(); tg.moveTo(8, 0); tg.lineTo(-12, -10); tg.lineTo(-12, 10); tg.closePath(); tg.fillStyle = `rgba(255,255,255,${a})`; tg.fill(); tg.restore();
}
function clearTrail() { tg.setTransform(1, 0, 0, 1, 0, 0); tg.clearRect(0, 0, trail.width, trail.height); }
function fadeTrail(P) { let a = 1; const f = () => { a -= 0.06; if (a <= 0) return clearTrail(); drawTrail(P, a); requestAnimationFrame(f); }; f(); }

// ── result ──
let confetti = null;
function result(out) {
  const goal = out === 'goal';
  G.res.push(goal ? 'goal' : out); G.n++;
  board.shot(G.me, goal);
  const ph = pick(PHR[out]); const fl = $('#flash'); fl.className = goal ? 'goal' : out === 'save' ? 'save' : 'miss';
  fl.querySelector('b').textContent = ph[0]; fl.querySelector('span').textContent = ph[1]; show(fl, false); void fl.offsetWidth; show(fl);
  if (goal) { A.roar(true); A.melam(14); world.crowd.cheer(3); burst(byId[G.me]); } else if (out === 'save') { A.groan(); world.crowd.cheer(1.2); } else { A.groan(); }
  renderHud(); mode = 'after';
  after(goal ? 2300 : 1800, () => { show(fl, false); if (G.n >= 5) endMatch(); else { camGo('aim', 0.6); toAim(); } });
}
function burst(d) {
  const N = 260; const geo = new THREE.BufferGeometry(); const pos = new Float32Array(N * 3), col = new Float32Array(N * 3); const vel = [];
  const c1 = new THREE.Color(d.c1), c2 = new THREE.Color(d.c2), c3 = new THREE.Color('#ffd65a');
  for (let i = 0; i < N; i++) { pos.set([rnd(-3, 3), rnd(2, 3.5), rnd(-1, 0.5)], i * 3); const c = [c1, c2, c3][i % 3]; col.set([c.r, c.g, c.b], i * 3); vel.push(new THREE.Vector3(rnd(-4, 4), rnd(3, 8), rnd(0, 5))); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (confetti) scene.remove(confetti.pts);
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({size: 0.12, vertexColors: true})); scene.add(pts); confetti = {pts, vel, t: 0};
}
function confettiStep(dt) {
  if (!confetti) return; confetti.t += dt; const a = confetti.pts.geometry.attributes.position;
  for (let i = 0; i < confetti.vel.length; i++) { const v = confetti.vel[i]; v.y -= 4 * dt; v.multiplyScalar(0.985); a.array[i * 3] += v.x * dt; a.array[i * 3 + 1] = Math.max(0.02, a.array[i * 3 + 1] + v.y * dt); a.array[i * 3 + 2] += v.z * dt; }
  a.needsUpdate = true; if (confetti.t > 4) { scene.remove(confetti.pts); confetti = null; }
}

function endMatch() {
  mode = 'end'; A.whistle(0.35); A.whistle(0.35, 0.45); A.whistle(0.7, 0.9);
  const g = G.res.filter(r => r === 'goal').length; store.set('jf_best', Math.max(g, store.get('jf_best', 0)));
  const me = byId[G.me];
  hideAll(); show('#end'); show('#top');
  $('#eT').innerHTML = `<span class="tmi" style="display:inline-grid;place-items:center;padding:2px 8px;border-radius:8px;background:${me.c1};color:${me.c2};font-size:13px">${me.short}</span>${me.ml}`;
  $('#eG').textContent = g;
  $('#eDots').innerHTML = G.res.map(r => `<b class="${r === 'goal' ? 'g' : 'x'}">${r === 'goal' ? '⚽' : '✕'}</b>`).join('');
  $('#eMsg').textContent = ENDMSG[g];
  $('#eCon').textContent = g ? `+${g} ഗോൾ ${me.ml} ജില്ലയുടെ അക്കൗണ്ടിൽ!` : `${me.ml} ജില്ലയ്ക്ക് വേണ്ടി വീണ്ടും ശ്രമിക്കൂ`;
  if (challenge && challenge.d && g > challenge.s) $('#eCon').textContent += ' · ചലഞ്ച് ജയിച്ചു! 🏆';
  const rank = ranking('g').findIndex(r => r.id === me.id) + 1; $('#eRank').textContent = `ലീഡർബോർഡിൽ ${me.ml}: #${rank} / 14`;
  camGo('menu', 2.5);
}

// ── share ──
function shareText(g) { const me = byId[G.me]; const url = `${location.origin}${location.pathname}?c=${me.id}&s=${g}`; return {text: `⚽ ജില്ലാ പന്തുകളി: ഞാൻ ${me.ml} ജില്ലയ്ക്ക് വേണ്ടി 5-ൽ ${g} ഗോൾ അടിച്ചു! 🔥\nനിന്റെ ജില്ലയ്ക്ക് വേണ്ടി ഇതിനേക്കാൾ അടിക്കാമോ? 👇\n`, url}; }
function shareCard(g) {
  const me = byId[G.me]; const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 0, 1350); gr.addColorStop(0, '#2a1432'); gr.addColorStop(0.6, '#5a1e2a'); gr.addColorStop(1, '#ff7a2e'); x.fillStyle = gr; x.fillRect(0, 0, 1080, 1350);
  x.drawImage(renderer.domElement, 0, 0, renderer.domElement.width, renderer.domElement.height * 0.7, 0, 380, 1080, 1080 * renderer.domElement.height * 0.7 / renderer.domElement.width);
  const sh = x.createLinearGradient(0, 300, 0, 1350); sh.addColorStop(0, 'rgba(30,12,36,1)'); sh.addColorStop(0.3, 'rgba(30,12,36,.2)'); sh.addColorStop(0.75, 'rgba(30,12,36,.85)'); x.fillStyle = sh; x.fillRect(0, 300, 1080, 1050);
  x.textAlign = 'center'; x.fillStyle = '#ffc35c'; { let fs = 120; do { x.font = `800 ${fs}px "Baloo Chettan 2"`; fs -= 4; } while (x.measureText('ജില്ലാ പന്തുകളി').width > 980); } x.fillText('ജില്ലാ പന്തുകളി', 540, 190);
  x.fillStyle = '#fff'; x.font = '700 40px "Baloo Chettan 2"'; x.fillText('JILLA PANTHUKALI · KERALA PENALTY SHOOTOUT', 540, 260);
  x.fillStyle = me.c1; x.beginPath(); x.roundRect(290, 880, 500, 90, 45); x.fill(); x.fillStyle = me.c2; x.font = '800 54px "Baloo Chettan 2"'; x.fillText(me.ml, 540, 945);
  x.fillStyle = '#fff'; x.font = '800 230px "Baloo Chettan 2"'; x.fillText(`${g}/5`, 540, 1170);
  x.font = '700 42px "Baloo Chettan 2"'; x.fillText('തോൽപ്പിക്കാമോ? · play.framedropinteractive.in', 540, 1260);
  const lg = $('#load img'); try { x.drawImage(lg, 880, 1270, 70, 72); } catch (e) {}
  return new Promise(r => c.toBlob(r, 'image/png'));
}
async function doShare() {
  A.unlock(); const g = G.res.filter(r => r === 'goal').length; const {text, url} = shareText(g);
  try {
    const blob = await shareCard(g); const file = new File([blob], 'jilla-panthukali.png', {type: 'image/png'});
    if (navigator.canShare && navigator.canShare({files: [file]})) { await navigator.share({files: [file], text: text + url}); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  open('https://wa.me/?text=' + encodeURIComponent(text + url), '_blank');
}

// ── leaderboard ──
function ranking(k) {
  const tot = board.totals();
  return DISTRICTS.map(d => ({...d, g: tot[d.id][0], s: tot[d.id][1], a: tot[d.id][1] ? Math.round(100 * tot[d.id][0] / tot[d.id][1]) : 0}))
    .sort((p, q) => k === 'a' ? (q.a - p.a || q.s - p.s) : (q.g - p.g || q.a - p.a));
}
function renderBoard() {
  const rows = ranking(sortK); const max = Math.max(1, ...rows.map(r => sortK === 'a' ? r.a : r.g));
  $('#bList').innerHTML = rows.map((r, i) => `<div class="lr ${r.id === myD ? 'me' : ''}"><div class="bar" style="width:${(100 * (sortK === 'a' ? r.a : r.g) / max).toFixed(1)}%;background:${r.c1}"></div>
    <div class="n">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</div><div class="nm"><b>${r.ml}</b><span>${r.en} · ${r.tag}</span></div>
    <div class="v">${sortK === 'a' ? r.a + '%' : r.g}<span>${sortK === 'a' ? r.g + '/' + r.s : r.a + '% · ' + r.s + ' shots'}</span></div></div>`).join('');
  $('#bLive').textContent = board.live ? `● Live · ${board.online} online now` : '● Saved scores · reconnecting…';
}
function renderLead() {
  const r = ranking('g').filter(x => x.g > 0).slice(0, 3);
  $('#hLead').innerHTML = r.length ? r.map((x, i) => `<span><b style="background:${x.c1};color:${x.c2}">${i + 1}</b>${x.ml} · ${x.g}</span>`).join('') : '<span>🏆 ആദ്യ ഗോൾ നിന്റെ ജില്ലയുടേതാകട്ടെ!</span>';
}

// ── screens ──
function hideAll() { for (const s of ['#home', '#pick', '#end', '#board', '#how', '#hud', '#hint', '#bQuit', '#flash']) show(s, false); }
function goHome() {
  timers.length = 0; RU = null; B.state = 'rest'; K.diving = false;
  mode = 'menu'; G = null; hideAll(); show('#home'); show('#top'); camGo('menu', 1.5); renderLead();
  $('#bPlay').innerHTML = myD ? `⚽ ${byId[myD].ml}-നായി കളിക്കൂ`.replace('-നായി', ' ജില്ലയ്ക്കായി') + `<small>${byId[myD].en}</small>` : '⚽ കളിക്കൂ<small>Pick your district</small>';
  if (challenge) { const c = byId[challenge.d]; show('#chal'); $('#chal').innerHTML = `📣 <span style="color:${c.c1 === '#0d1b4c' ? '#ff6f3c' : c.c1}">${c.ml}</span> ജില്ലക്കാരുടെ ചലഞ്ച്: <b>${challenge.s}/5</b>. തോൽപ്പിക്കാമോ?`; }
}
function openPick() {
  hideAll(); show('#pick'); show('#top'); let sel = myD;
  const grid = $('#dGrid'); grid.innerHTML = DISTRICTS.map(d => `<button class="dist ${d.id === sel ? 'sel' : ''}" data-id="${d.id}" style="--a:${d.c1};--b:${d.c2}"><em>${d.short}</em><b>${d.ml}</b><span>${d.en}</span><span>${d.tag}</span></button>`).join('');
  grid.onclick = e => { const b = e.target.closest('.dist'); if (!b) return; A.unlock(); A.tick(); sel = b.dataset.id; grid.querySelectorAll('.dist').forEach(x => x.classList.toggle('sel', x === b)); myD = sel; store.set('jf_dist', sel); if (kicker) dressPlayers(); };
}

// ── camera ──
const CAMS = {
  aim: {p: new THREE.Vector3(0.35, 2.0, 15.6), l: new THREE.Vector3(0, 1.0, 0)},
  menu: {p: new THREE.Vector3(9, 4.2, 20), l: new THREE.Vector3(0, 1.6, 2)},
};
const camS = {from: null, to: null, t: 1, d: 1, name: 'menu'};
function camGo(name, d) { camS.from = {p: cam.position.clone(), l: camS.look ? camS.look.clone() : CAMS.menu.l.clone()}; camS.name = name; camS.t = 0; camS.d = d; }
function camStep(dt, t) {
  let tp, tl;
  if (camS.name === 'menu') { const a = t * 0.07; tp = new THREE.Vector3(Math.sin(a) * 15, 4.0 + Math.sin(t * 0.2) * 0.6, 9 + Math.cos(a) * 15); tl = new THREE.Vector3(0, 1.4, 1.5); }
  else {
    tp = CAMS.aim.p.clone(); tl = CAMS.aim.l.clone();
    if (mode === 'fly' || (mode === 'after' && B.outcome)) { // fly over the kicker and follow the ball in
      const k0 = clamp(B.t / 0.75, 0, 1), k = k0 * k0 * (3 - 2 * k0);
      tp.lerp(new THREE.Vector3(clamp(ball.position.x, -4, 4) * 0.3, 2.45, 8.6), k);
      tl.x += clamp(ball.position.x, -4, 4) * 0.4 * k; tl.y += (clamp(ball.position.y, 0, 3) - 1) * 0.3 * k;
    }
  }
  if (camS.t < 1) { camS.t = Math.min(1, camS.t + dt / camS.d); const e = camS.t * camS.t * (3 - 2 * camS.t); cam.position.lerpVectors(camS.from.p, tp, e); camS.look = camS.from.l.clone().lerp(tl, e); }
  else { cam.position.lerp(tp, Math.min(1, dt * 5)); camS.look = (camS.look || tl).clone().lerp(tl, Math.min(1, dt * 5)); }
  cam.lookAt(camS.look);
}

// ── main loop ──
let last = performance.now(), T = 0, slow = 1;
const timers = []; function after(ms, fn) { timers.push({t: T + ms / 1000, fn}); }
function runTimers() { for (let i = timers.length - 1; i >= 0; i--) if (timers[i].t <= T) { const f = timers[i].fn; timers.splice(i, 1); f(); } }
function frame(now) {
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  // slow motion as the ball reaches the goal
  const z = ball.position.z; const wantSlow = mode === 'fly' && !B.crossed && z < 3.2 && z > -0.3 ? 0.32 : 1; slow += (wantSlow - slow) * Math.min(1, dt * 10);
  const sdt = dt * slow; T += dt;
  step(sdt, T);
  renderer.render(scene, cam);
  if (!Q.has('cap')) requestAnimationFrame(frame);
}
function step(sdt, t) {
  runTimers(); runStep(sdt);
  const n = Math.max(1, Math.ceil(sdt / 0.008)); for (let i = 0; i < n; i++) { ballStep(sdt / n); keeperStep(sdt / n); }
  if (!K.diving && keeper) keeperIdle(t);
  ballShadow.position.set(ball.position.x, 0.012, ball.position.z); ballShadow.material.opacity = 0.35 * clamp(1 - ball.position.y / 4, 0.1, 1);
  if (mode === 'aim' && camS.t >= 1) { const r = Math.sin(t * 4) * 0.5 + 0.5; ball.scale.setScalar(1 + r * 0.04); ring.visible = true; ring.scale.setScalar(1 + r * 0.25); ring.material.opacity = 0.9 - r * 0.5; } else { ball.scale.setScalar(1); ring.visible = false; }
  if (kicker && mode === 'aim') { kicker.hips.position.y = 0.95 + Math.sin(t * 3) * 0.01; }
  confettiStep(sdt); world.update(t, sdt); camStep(sdt, t);
}

// ── boot ──
async function boot() {
  resize();
  try { await Promise.race([Promise.all(['500', '700', '800'].map(w => document.fonts.load(`${w} 40px "Baloo Chettan 2"`, 'ജില്ലാ പന്തുകളി A'))), new Promise(r => setTimeout(r, 2500))]); } catch (e) {}
  setup(); dressPlayers();
  board = createBoard(DISTRICTS.map(d => d.id), st => { $('#onlN').textContent = st.online; if (!$('#board').hidden) renderBoard(); if (!$('#home').hidden) renderLead(); });
  camS.name = 'menu'; camS.t = 1; requestAnimationFrame(t => { last = t; frame(t); });
  show('#lBall', false); $('#lTip').textContent = '14 ജില്ലകൾ. 5 പെനാൽറ്റി. ആരാണ് കേമൻ?'; show('#bEnter');
  if (Q.has('cap')) window.__jf.ready = true;
}
$('#bEnter').onclick = () => { A.unlock(); A.whistle(0.3); $('#load').classList.add('out'); goHome(); };
$('#bPlay').onclick = () => { A.unlock(); myD ? startMatch() : openPick(); };
$('#bPick').onclick = () => { A.unlock(); openPick(); };
$('#bPickBack').onclick = goHome;
$('#bPickGo').onclick = () => { if (!myD) { toast('ആദ്യം ഒരു ജില്ല തിരഞ്ഞെടുക്കൂ'); return; } startMatch(); };
$('#bBoard').onclick = $('#bEBoard').onclick = () => { hideAll(); show('#board'); show('#top'); renderBoard(); };
$('#bBBack').onclick = () => (G && mode === 'end' ? (hideAll(), show('#end')) : goHome());
$('#bBPlay').onclick = () => startMatch();
$('#bHow').onclick = () => { hideAll(); show('#how'); };
$('#bHowOk').onclick = goHome;
$('#bAgain').onclick = () => startMatch();
$('#bEHome').onclick = goHome;
$('#bShare').onclick = doShare;
$('#bQuit').onclick = () => { B.state = 'rest'; K.diving = false; RU = null; timers.length = 0; goHome(); };
$('#bSnd').onclick = () => { A.unlock(); A.setMuted(!A.isMuted()); $('#bSnd').textContent = A.isMuted() ? '🔇' : '🔊'; };
document.querySelectorAll('#board .tabs button').forEach(b => b.onclick = () => { sortK = b.dataset.k; document.querySelectorAll('#board .tabs button').forEach(x => x.classList.toggle('on', x === b)); renderBoard(); });
function toast(m) { const t = $('#toast'); t.textContent = m; show(t); clearTimeout(toast.t); toast.t = setTimeout(() => show(t, false), 1800); }

// hooks for tests and for recording the promo reel
window.__jf = {
  get G() { return G; }, get mode() { return mode; }, get B() { return B; }, K, get board() { return board; },
  shoot: (px, py, T, bend) => runUp(() => shoot(px, py, T, bend)),
  fire: P => fireFromPath(P),
  setD(d) { myD = d; store.set('jf_dist', d); }, start: startMatch, home: goHome, pick: openPick, showBoard: () => $('#bBoard').onclick(),
  keeper(kind) { window.__jfKeeper = kind; },
  step(ms) { const n = Math.round(ms / (1000 / 60)); for (let i = 0; i < n; i++) { const dt = 1 / 60; const z = ball.position.z; const ws = mode === 'fly' && !B.crossed && z < 3.2 && z > -0.3 ? 0.32 : 1; slow += (ws - slow) * Math.min(1, dt * 10); T += dt; step(dt * slow, T); } renderer.render(scene, cam); },
  cam, scene, ballScreen,
  sim(px, py, T, bend, n = 0) { window.__jfSim = 1; if (!G) G = {me: 'tsr', riv: 'mlp', res: [], n: 0}; G.n = n; ball.position.copy(SPOT); resetPlayers(); K.x = rnd(-0.5, 0.5); keeper.g.position.x = K.x;
    shoot(px, py, T, bend); let i = 0; while (!B.crossed && i++ < 2000) { ballStep(1 / 240); keeperStep(1 / 240); } window.__jfSim = 0; B.state = 'rest'; mode = 'menu'; return B.outcome; },
};
// recording hook: force the keeper's choice for a scripted shot
const _decide = keeperDecide;
keeperDecide = function (px, py, n) { const k = window.__jfKeeper; if (!k) return _decide(px, py, n); window.__jfKeeper = null;
  if (k === 'wrong') { K.tx = -Math.sign(px || 1) * 2.4; K.ty = 1.0; K.delay = 0.08; K.speed = 6.5; }
  else if (k === 'save') { K.tx = px; K.ty = py; K.delay = 0.05; K.speed = 8; }
  else if (k === 'late') { K.tx = px * 0.7; K.ty = py; K.delay = 0.3; K.speed = 4; }
  K.tx = clamp(K.tx, -3, 3); K.ty = clamp(K.ty, 0.25, 2.2); K.diving = true; K.t = 0; K.p = undefined; K.x0 = K.x; K.side = Math.sign(K.tx - K.x) || 1; };
boot();
