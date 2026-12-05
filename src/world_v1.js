// The tharavadu compound: geometry, colliders, hiding covers and bot hiding spots.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const BASE = {x: -8, z: 14, r: 2.1};             // the mango tree everyone counts at
export const COUNT_POS = {x: -8, z: 12.55, yaw: 0};      // seeker stands here facing the trunk (+z)
export const BOUNDS = {x0: -39.4, x1: 39.4, z0: -35.4, z1: 37.4};
export const HOUSE = {x0: -11, x1: 11, z0: -19, z1: 1};
export const FLOOR_Y = 0.45;

export const BOX = [];   // {x0,z0,x1,z1,op}  op = blocks sight
export const CIRC = [];  // {x,z,r,op}
export const COVER = []; // {x0,z0,x1,z1 | x,z,r, f, cr, ex?}
export const SPOTS = []; // {x,z,cr}

export function heightAt(x, z) {
  if (x > -11.3 && x < 11.3 && z > -19.3 && z < 1.3) return FLOOR_Y;
  if (x > -5.5 && x < 5.5 && z >= 1.3 && z < 5.0) return FLOOR_Y;
  if (x > -1.6 && x < 1.6 && z >= 5.0 && z < 5.9) return 0.22;
  return 0;
}
export function inPaddy(x, z) { return x > 26.2; }
export function insideHouse(x, z) { return x > HOUSE.x0 && x < HOUSE.x1 && z > HOUSE.z0 && z < HOUSE.z1; }

// ---------- small helpers ----------
let seed = 7;
export const srand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function vnoise(x, z) {
  const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
}
const fbm = (x, z) => vnoise(x, z) * .6 + vnoise(x * 2.3, z * 2.3) * .3 + vnoise(x * 5.1, z * 5.1) * .1;

function canvasTex(w, h, draw, rep = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4; return t;
}

// static geometry is merged per material
const bins = new Map();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
function boxUV(g, sc = .5) { // world-space box mapping
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v; if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); } else if (ax >= az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u * sc; uv[i * 2 + 1] = v * sc;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
function put(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, keepUV = false) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  _e.set(rx, ry, rz); _q.setFromEuler(_e); _s.set(sx, sy, sz); _p.set(x, y, z); _m.compose(_p, _q, _s);
  g.applyMatrix4(_m);
  if (!keepUV) boxUV(g, mat.userData.uvs || .5);
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
  if (!bins.has(mat)) bins.set(mat, []);
  bins.get(mat).push(g);
}
const BG = new THREE.BoxGeometry(1, 1, 1);
function B(mat, x0, y0, z0, x1, y1, z1, ry = 0) { put(BG, mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, 0, ry, 0, x1 - x0, y1 - y0, z1 - z0); }
const cylCache = {};
function cyl(rt, rb, h, seg) { const k = rt + ',' + rb + ',' + h + ',' + seg; return cylCache[k] || (cylCache[k] = new THREE.CylinderGeometry(rt, rb, h, seg)); }
function C(mat, x, y0, z, r, h, seg = 8, rt = r) { put(cyl(rt, r, h, seg), mat, x, y0 + h / 2, z); }
const colBox = (x0, z0, x1, z1, op = true) => BOX.push({x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), op});
const colCirc = (x, z, r, op = false) => CIRC.push({x, z, r, op});

// ---------- materials ----------
export function makeMats(lowGfx) {
  const L = (c, o = {}) => new THREE.MeshLambertMaterial(Object.assign({color: c}, o));
  const lat = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#a3532e'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 * 32; x < w + 64; x += 64) {
      g.fillStyle = `hsl(${14 + Math.random() * 8},${45 + Math.random() * 15}%,${33 + Math.random() * 9}%)`; g.fillRect(x - 62, y + 1, 61, 30);
    }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(40,12,5,${Math.random() * .35})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 2); }
  });
  const lime = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#ece3d0'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(120,100,70,${Math.random() * .025})`; const r = 8 + Math.random() * 30; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, r, 0, 7); g.fill(); }
    const gr = g.createLinearGradient(0, h, 0, h * .55); gr.addColorStop(0, 'rgba(90,70,40,.22)'); gr.addColorStop(1, 'rgba(90,70,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  lime.wrapT = THREE.ClampToEdgeWrapping;
  const wood = canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#4b2a17'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(${20 + Math.random() * 30},10,4,${.2 + Math.random() * .3})`; g.lineWidth = 1 + Math.random() * 2; const x = Math.random() * w; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 6, h * .3, x - 6, h * .6, x + 3, h); g.stroke(); }
  });
  const tile = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#9c4126'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 22) {
      const l = 30 + Math.random() * 12;
      const gr = g.createLinearGradient(x, 0, x + 22, 0); gr.addColorStop(0, `hsl(14,52%,${l - 8}%)`); gr.addColorStop(.5, `hsl(16,55%,${l + 6}%)`); gr.addColorStop(1, `hsl(13,50%,${l - 10}%)`);
      g.fillStyle = gr; g.fillRect(x + 1, y, 20, 15);
      g.fillStyle = 'rgba(30,8,4,.55)'; g.fillRect(x, y + 13, 22, 3);
    }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(25,30,10,${Math.random() * .25})`; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 10 + Math.random() * 30, 6 + Math.random() * 10, 0, 0, 7); g.fill(); }
  });
  const floor = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#7b2b1c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,200,180' : '30,5,2'},${Math.random() * .06})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
  });
  const ring = canvasTex(64, 256, (g, w, h) => {
    g.fillStyle = '#6e6150'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 9 + Math.random() * 6) { g.fillStyle = `rgba(30,22,15,${.3 + Math.random() * .3})`; g.fillRect(0, y, w, 2 + Math.random() * 2); }
    for (let i = 0; i < 200; i++) { g.fillStyle = `rgba(160,150,130,${Math.random() * .15})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 1); }
  });
  const frond = canvasTex(128, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineCap = 'round';
    g.lineWidth = 5; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
    g.lineWidth = 4;
    for (let y = 14; y < h - 6; y += 11) {
      const len = (w / 2 - 4) * Math.sin(Math.PI * (y / h) * .92 + .15);
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 + s * len * .5, y + 10, w / 2 + s * len, y + 26); g.stroke(); }
    }
  }, false);
  const banana = canvasTex(128, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w / 2, 0);
    g.bezierCurveTo(w + 10, h * .15, w, h * .8, w / 2, h); g.bezierCurveTo(0, h * .8, -10, h * .15, w / 2, 0); g.fill();
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 9; i++) { const y = h * (.2 + Math.random() * .7), s = Math.random() < .5 ? 0 : w; g.fillRect(Math.min(s, s + (s ? -40 : 40)), y, 40 + Math.random() * 10, 2); }
    g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(0,0,0,.0)';
  }, false);
  const bleafCol = canvasTex(128, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#4f7f2a'); gr.addColorStop(.5, '#79a83f'); gr.addColorStop(1, '#4f7f2a');
    g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#c8d48a'; g.fillRect(w / 2 - 3, 0, 6, h);
    for (let y = 0; y < h; y += 6) { g.fillStyle = 'rgba(40,60,20,.25)'; g.fillRect(0, y, w, 1); }
    g.fillStyle = 'rgba(140,110,50,.5)'; for (let i = 0; i < 6; i++) g.fillRect(Math.random() < .5 ? 0 : w - 14, Math.random() * h, 14, 30);
  }, false);
  const M = {
    lat: L(0xffffff, {map: lat}), lime: L(0xffffff, {map: lime}), band: L(0x8a3520), wood: L(0xffffff, {map: wood}),
    darkwood: L(0x2b170d), roof: L(0xffffff, {map: tile, side: THREE.DoubleSide}), floor: new THREE.MeshPhongMaterial({map: floor, shininess: 60, specular: 0x553322}),
    stone: L(0x6f6a5e), straw: L(0xc9a04a, {flatShading: true}), leaf: L(0x34602a, {flatShading: true}), leaf2: L(0x4d7d2c, {flatShading: true}),
    bark: L(0x4a3426, {flatShading: true}), trunk: L(0xffffff, {map: ring}), frond: L(0x5e8a32, {alphaMap: frond, alphaTest: .5, side: THREE.DoubleSide}),
    banana: L(0xffffff, {map: bleafCol, alphaMap: banana, alphaTest: .5, side: THREE.DoubleSide}), bstem: L(0x6c7a3a, {flatShading: true}),
    water: new THREE.MeshPhongMaterial({color: 0x1d3340, shininess: 90, specular: 0xffb070}),
    clay: L(0x9a4a2a, {flatShading: true}), brass: new THREE.MeshPhongMaterial({color: 0xc8962e, shininess: 80, specular: 0xffe0a0}),
    white: L(0xf3ecdf), cow: L(0x8a5a3a, {flatShading: true}), black: L(0x1a1410), red: L(0xc0262a), tulsi: L(0x3e6a2a, {flatShading: true}),
    flame: new THREE.MeshBasicMaterial({color: 0xffc860}), bamboo: L(0x9c8a4a), mud: L(0x5a4a2e),
  };
  M.lat.userData.uvs = .45; M.lime.userData.uvs = .3; M.wood.userData.uvs = .8;
  for (const k of ['frond', 'banana', 'roof']) M[k].userData.keep = true;
  return M;
}

// ---------- walls with doorways ----------
const WH = 3.2, WT = .36;
function wall(M, x0, z0, x1, z1, doors = [], {h = WH, y = FLOOR_Y, out = false} = {}) {
  const horiz = z0 === z1, a0 = horiz ? Math.min(x0, x1) : Math.min(z0, z1), a1 = horiz ? Math.max(x0, x1) : Math.max(z0, z1), c = horiz ? z0 : x0;
  const segs = []; let s = a0 - WT / 2; const dw = 1.5;
  for (const d of doors.slice().sort((p, q) => p - q)) { segs.push([s, d - dw / 2]); s = d + dw / 2; }
  segs.push([s, a1 + WT / 2]);
  const mk = (p0, p1, yy0, yy1, mat) => horiz ? B(mat, p0, yy0, c - WT / 2, p1, yy1, c + WT / 2) : B(mat, c - WT / 2, yy0, p0, c + WT / 2, yy1, p1);
  for (const [p0, p1] of segs) {
    if (p1 - p0 < .01) continue;
    mk(p0, p1, y, y + .55, M.band); mk(p0, p1, y + .55, y + h, M.lime);
    if (horiz) colBox(p0, c - WT / 2, p1, c + WT / 2, true); else colBox(c - WT / 2, p0, c + WT / 2, p1, true);
  }
  for (const d of doors) { // dark wood frame + lintel
    const p0 = d - dw / 2, p1 = d + dw / 2;
    mk(p0, p1, y + 2.25, y + h, M.lime); mk(p0 - .02, p1 + .02, y + 2.15, y + 2.32, M.darkwood);
    mk(p0 - .02, p0 + .1, y, y + 2.2, M.darkwood); mk(p1 - .1, p1 + .02, y, y + 2.2, M.darkwood);
  }
}
function windowAt(M, x, z, horiz, outSign) { // wooden barred window on an outer wall (visual)
  const w = 1.3, y0 = FLOOR_Y + 1.0, y1 = FLOOR_Y + 2.1, d = WT / 2 + .03;
  if (horiz) {
    B(M.darkwood, x - w / 2, y0, z - d, x + w / 2, y1, z + d);
    for (let i = 0; i < 6; i++) { const bx = x - w / 2 + .12 + i * (w - .24) / 5; B(M.wood, bx - .03, y0 + .05, z - d - .04, bx + .03, y1 - .05, z + d + .04); }
    B(M.wood, x - w / 2 - .1, y1, z - d - .05, x + w / 2 + .1, y1 + .12, z + d + .05); B(M.wood, x - w / 2 - .1, y0 - .1, z - d - .05, x + w / 2 + .1, y0, z + d + .05);
  } else {
    B(M.darkwood, x - d, y0, z - w / 2, x + d, y1, z + w / 2);
    for (let i = 0; i < 6; i++) { const bz = z - w / 2 + .12 + i * (w - .24) / 5; B(M.wood, x - d - .04, y0 + .05, bz - .03, x + d + .04, y1 - .05, bz + .03); }
    B(M.wood, x - d - .05, y1, z - w / 2 - .1, x + d + .05, y1 + .12, z + w / 2 + .1); B(M.wood, x - d - .05, y0 - .1, z - w / 2 - .1, x + d + .05, y0, z + w / 2 + .1);
  }
}

// annular hip roof between rings (each ring: [hx, hz, y]) around (cx, cz)
function ringRoof(M, cx, cz, rings) {
  const pos = [], uv = [];
  const corner = (r, i) => { const s = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i]; return [cx + s[0] * r[0], r[2], cz + s[1] * r[1]]; };
  for (let k = 0; k < rings.length - 1; k++) {
    const A = rings[k], Bq = rings[k + 1];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, a0 = corner(A, i), a1 = corner(A, j), b0 = corner(Bq, i), b1 = corner(Bq, j);
      const along = i % 2 === 0 ? 0 : 2; // side 0,2 run along x; 1,3 along z
      const slope = p => Math.hypot(p[0] - cx, p[2] - cz) * .0 + (i % 2 === 0 ? Math.abs(p[2] - cz) : Math.abs(p[0] - cx));
      const U = p => p[along] * .45, V = p => slope(p) * .55;
      for (const p of [a0, a1, b1, a0, b1, b0]) { pos.push(...p); uv.push(U(p), V(p)); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  put(g, M.roof, 0, 0, 0, 0, 0, 0, 1, 1, 1, true);
}
function slabRoof(M, x0, x1, zHigh, yHigh, zLow, yLow) {
  const pos = [x0, yHigh, zHigh, x1, yHigh, zHigh, x1, yLow, zLow, x0, yHigh, zHigh, x1, yLow, zLow, x0, yLow, zLow];
  const uv = []; for (let i = 0; i < 6; i++) uv.push(pos[i * 3] * .45, Math.abs(pos[i * 3 + 2] - zHigh) * .55 + (yHigh - pos[i * 3 + 1]) * .2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  put(g, M.roof, 0, 0, 0, 0, 0, 0, 1, 1, 1, true);
}
function slabRoofX(M, z0, z1, xHigh, yHigh, xLow, yLow) {
  const pos = [xHigh, yHigh, z0, xHigh, yHigh, z1, xLow, yLow, z1, xHigh, yHigh, z0, xLow, yLow, z1, xLow, yLow, z0];
  const uv = []; for (let i = 0; i < 6; i++) uv.push(pos[i * 3 + 2] * .45, Math.abs(pos[i * 3] - xHigh) * .55);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  put(g, M.roof, 0, 0, 0, 0, 0, 0, 1, 1, 1, true);
}

function buildHouse(M) {
  const Y = FLOOR_Y;
  // plinths and floors
  B(M.lat, -11.4, 0, -19.4, 11.4, Y, 1.4); B(M.lat, -5.6, 0, 1.4, 5.6, Y, 5.1); B(M.lat, -1.6, 0, 5.1, 1.6, .22, 5.9);
  B(M.floor, -11.2, Y, -19.2, 11.2, Y + .02, 1.2); B(M.floor, -5.5, Y, 1.2, 5.5, Y + .02, 5.0);
  // courtyard (nadumuttam): sunken stone square
  B(M.stone, -2.5, Y + .01, -11.5, 2.5, Y + .03, -6.5);
  B(M.lat, -2.7, Y, -11.7, 2.7, Y + .14, -11.45); B(M.lat, -2.7, Y, -6.55, 2.7, Y + .14, -6.3); B(M.lat, -2.7, Y, -11.7, -2.45, Y + .14, -6.3); B(M.lat, 2.45, Y, -11.7, 2.7, Y + .14, -6.3);
  // brass uruli with flowers in the middle of the courtyard
  C(M.brass, 0, Y, -9, .55, .3, 14, .75); C(M.water, 0, Y + .26, -9, .68, .03, 14); colCirc(0, -9, .8, false);
  // outer walls
  wall(M, -11, 1, 11, 1, [0]); wall(M, -11, -19, 11, -19, [0]); wall(M, -11, -19, -11, 1, [-9]); wall(M, 11, -19, 11, 1, [-9]);
  // walls around the inner verandah
  wall(M, -5, -4, 5, -4, [0]); wall(M, -5, -14, 5, -14, [0]); wall(M, -5, -14, -5, -4, [-9]); wall(M, 5, -14, 5, -4, [-9]);
  // room dividers
  wall(M, -5, -4, -5, 1, [-1.6]); wall(M, 5, -4, 5, 1, [-1.6]); wall(M, -5, -19, -5, -14, [-16.4]); wall(M, 5, -19, 5, -14, [-16.4]);
  wall(M, -11, -4, -5, -4, [-8]); wall(M, 5, -4, 11, -4, [8]); wall(M, -11, -14, -5, -14, [-8]); wall(M, 5, -14, 11, -14, [8]);
  // windows
  for (const x of [-8, -3, 3, 8]) windowAt(M, x, 1, true); for (const x of [-8, 8, -2.5, 2.5]) windowAt(M, x, -19, true);
  for (const z of [-15.5, -2]) { windowAt(M, -11, z, false); windowAt(M, 11, z, false); }
  // verandah pillars around the courtyard
  for (const [x, z] of [[-2.5, -11.5], [2.5, -11.5], [-2.5, -6.5], [2.5, -6.5], [0, -11.5], [0, -6.5], [-2.5, -9], [2.5, -9]]) {
    if (x === 0 || z === -9) continue;
    C(M.wood, x, Y, z, .16, WH, 10); B(M.lat, x - .25, Y, z - .25, x + .25, Y + .25, z + .25); colCirc(x, z, .22, false);
  }
  // wooden ceiling over rooms and verandah
  const cy = Y + WH;
  B(M.darkwood, -11.2, cy, -19.2, 11.2, cy + .08, -11.5); B(M.darkwood, -11.2, cy, -6.5, 11.2, cy + .08, 1.2);
  B(M.darkwood, -11.2, cy, -11.5, -2.5, cy + .08, -6.5); B(M.darkwood, 2.5, cy, -11.5, 11.2, cy + .08, -6.5);
  // main ring roof (outer eave, ridge, inner eave)
  ringRoof(M, 0, -9, [[12.6, 11.6, 3.55], [7.6, 6.6, 7.4], [3.1, 3.1, 3.75]]);
  // inner eave trim and outer fascia
  // poomukham (front verandah) roof + pillars + charupady benches
  slabRoof(M, -6.3, 6.3, -.2, 5.6, 6.4, 3.35);
  for (const x of [-5, -1.75, 1.75, 5]) { C(M.wood, x, Y, 4.65, .17, 3.25, 10); B(M.lat, x - .28, Y, 4.37, x + .28, Y + .3, 4.93); colCirc(x, 4.65, .24, false); }
  for (const s of [-1, 1]) {
    const x = s * 5.15; B(M.wood, x - .25, Y, 1.2, x + .25, Y + .45, 4.4); B(M.darkwood, x - .3, Y + .45, 1.2, x + .3, Y + .52, 4.4);
    B(M.darkwood, x + s * .2 - .05, Y + .52, 1.2, x + s * .2 + .05, Y + .95, 4.4); colBox(x - .3, 1.2, x + .3, 4.4, false);
  }
  B(M.darkwood, -5.6, Y + WH - .1, 4.45, 5.6, Y + WH + .1, 4.85);
  // nilavilakku (oil lamp) at the front door
  C(M.brass, 1.1, Y, 2.0, .18, .05, 10); C(M.brass, 1.1, Y + .05, 2.0, .04, .7, 6); C(M.brass, 1.1, Y + .72, 2.0, .16, .06, 10, .1);
  // pathayam (grain chest) and cots inside rooms
  B(M.wood, -10.6, Y, -18.6, -7.6, Y + 1.1, -17.0); colBox(-10.6, -18.6, -7.6, -17.0, false);
  B(M.darkwood, 6.2, Y + .5, -12.6, 10.4, Y + .62, -10.4); for (const [x, z] of [[6.3, -12.5], [10.3, -12.5], [6.3, -10.5], [10.3, -10.5]]) B(M.darkwood, x - .07, Y, z - .07, x + .07, Y + .5, z + .07);
  colBox(6.2, -12.6, 10.4, -10.4, false);
  B(M.darkwood, -10.4, Y + .5, -2.9, -6.2, Y + .62, -.6); colBox(-10.4, -2.9, -6.2, -.6, false);
  // kitchen: clay pots and a hearth in the north rooms
  B(M.lat, 6, Y, -18.6, 9.5, Y + .7, -17.6); colBox(6, -18.6, 9.5, -17.6, false);
  for (const [x, z, r] of [[-3.8, -18.3, .35], [-3.2, -18.4, .28], [3.6, -18.2, .4]]) { put(new THREE.SphereGeometry(r, 8, 6), M.clay, x, Y + r, z); colCirc(x, z, r, false); }
  // covers: dim rooms (not the open verandah/hall)
  COVER.push({x0: -11, z0: -19, x1: 11, z1: 1, f: .62, ex: {x0: -5, z0: -14, x1: 5, z1: -4}});
  COVER.push({x0: 6.2, z0: -12.6, x1: 10.4, z1: -10.4, f: .3, cr: true}); COVER.push({x0: -10.4, z0: -2.9, x1: -6.2, z1: -.6, f: .3, cr: true});
  // steps decoration
  B(M.lat, -1.6, .22, 5.0, 1.6, Y, 5.3);
}

function buildCompoundWall(M) {
  const seg = (x0, z0, x1, z1) => {
    const h = 1.35, t = .45;
    if (z0 === z1) { B(M.lat, x0, 0, z0 - t / 2, x1, h, z0 + t / 2); B(M.white, x0 - .05, h, z0 - t / 2 - .05, x1 + .05, h + .12, z0 + t / 2 + .05); }
    else { B(M.lat, x0 - t / 2, 0, z0, x0 + t / 2, h, z1); B(M.white, x0 - t / 2 - .05, h, z0 - .05, x0 + t / 2 + .05, h + .12, z1 + .05); }
  };
  seg(-40.2, -36, 26, -36); seg(-40.2, 38, -3.2, 38); seg(3.2, 38, 26, 38); seg(-40.2, -36, -40.2, 38);
  // padippura gatehouse
  const Y = 0;
  B(M.lat, -3.4, 0, 36.8, -2.4, 2.5, 39.2); B(M.lat, 2.4, 0, 36.8, 3.4, 2.5, 39.2);
  B(M.lime, -3.4, .5, 36.8, -2.4, 2.5, 39.2); B(M.lime, 2.4, .5, 36.8, 3.4, 2.5, 39.2);
  B(M.darkwood, -3.5, 2.5, 36.6, 3.5, 2.75, 39.4);
  slabRoof(M, -4.4, 4.4, 38, 4.6, 35.6, 2.6); slabRoof(M, -4.4, 4.4, 38, 4.6, 40.4, 2.6);
  B(M.wood, -2.35, 0, 36.9, -2.25, 2.3, 38.0, 0); B(M.wood, 2.25, 0, 36.9, 2.35, 2.3, 38.0);
  colBox(-3.4, 36.8, -2.4, 39.2); colBox(2.4, 36.8, 3.4, 39.2);
  // bamboo fences across the paddy edges
  for (const z of [-36, 38]) for (let x = 26.5; x < 40; x += .7) C(M.bamboo, x, 0, z, .05, 1.3 + srand() * .2, 5);
  for (const z of [-36, 38]) { B(M.bamboo, 26, .5, z - .04, 40, .58, z + .04); B(M.bamboo, 26, 1.0, z - .04, 40, 1.08, z + .04); }
}

// ---------- trees and plants ----------
function makeCrownGeo(M) {
  const parts = [];
  const leaf = new THREE.PlaneGeometry(1.15, 3.8, 1, 8); leaf.translate(0, 1.9, 0);
  const p = leaf.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = y / 3.8; p.setZ(i, -t * t * 2.0 + t * .6); p.setX(i, p.getX(i) * (1 - t * .3)); }
  leaf.rotateX(-Math.PI / 2); leaf.computeVertexNormals();
  for (let i = 0; i < 13; i++) {
    const g = leaf.clone(); const tilt = i < 6 ? .18 : -.15;
    g.rotateX(tilt + (i % 3) * .08); g.rotateY(i / 13 * Math.PI * 2 + (i % 2) * .2); parts.push(g);
  }
  const crown = mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g));
  const nuts = []; for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const s = new THREE.SphereGeometry(.17, 6, 5); s.translate(Math.cos(a) * .3, -.25, Math.sin(a) * .3); nuts.push(s.toNonIndexed()); }
  return {crown, nuts: mergeGeometries(nuts)};
}
function trunkGeo(bend) {
  const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(bend * .15, 3, 0), new THREE.Vector3(bend * .55, 6, 0), new THREE.Vector3(bend, 8.6, 0)];
  const curve = new THREE.CatmullRomCurve3(pts); const g = new THREE.TubeGeometry(curve, 10, .2, 7, false);
  const p = g.attributes.position; // taper
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), c = curve.getPoint(Math.max(0, Math.min(1, y / 8.6))), k = 1.25 - y / 8.6 * .45; p.setX(i, c.x + (p.getX(i) - c.x) * k); p.setZ(i, c.z + (p.getZ(i) - c.z) * k); }
  g.computeVertexNormals(); return {g, top: pts[3]};
}

export function buildWorld(scene, lowGfx) {
  const M = makeMats(lowGfx);
  const objs = {};
  buildHouse(M);
  buildCompoundWall(M);

  // tulsi thara in the front yard (the evening lamp sits here)
  const TT = {x: 0, z: 9};
  B(M.lat, TT.x - .9, 0, TT.z - .9, TT.x + .9, .45, TT.z + .9); B(M.lime, TT.x - .7, .45, TT.z - .7, TT.x + .7, 1.05, TT.z + .7); B(M.band, TT.x - .78, 1.05, TT.z - .78, TT.x + .78, 1.15, TT.z + .78);
  for (let i = 0; i < 9; i++) put(new THREE.IcosahedronGeometry(.22 + srand() * .12, 0), M.tulsi, TT.x + (srand() - .5) * .5, 1.35 + srand() * .55, TT.z + (srand() - .5) * .5);
  C(M.clay, TT.x + .55, .45, TT.z + .95, .1, .08, 8); colBox(TT.x - .9, TT.z - .9, TT.x + .9, TT.z + .9, false);

  // the mango tree: counting base
  C(M.bark, BASE.x, 0, BASE.z, .55, 3.2, 9, .42);
  for (const [a, l, t] of [[.4, 2.4, .6], [2.4, 2.2, .7], [4.2, 2.6, .55]]) {
    const g = new THREE.CylinderGeometry(.14, .28, l, 6); g.translate(0, l / 2, 0); g.rotateZ(t); g.rotateY(a); put(g, M.bark, BASE.x, 2.7, BASE.z);
  }
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2, r = i === 0 ? 0 : 2.1 + srand() * .8, s = 1.6 + srand() * .9;
    put(new THREE.IcosahedronGeometry(1, 1), i % 2 ? M.leaf : M.leaf2, BASE.x + Math.cos(a) * r, 5.9 + srand() * 1.4 + (i === 0 ? 1.2 : 0), BASE.z + Math.sin(a) * r, srand(), srand(), 0, s * 1.15, s * .8, s * 1.15);
  }
  colCirc(BASE.x, BASE.z, .62, false);
  // worn earth around base + a few stones kids sit on
  for (const [dx, dz] of [[-2.6, -.6], [2.4, .9], [1.3, -2.4]]) { put(new THREE.IcosahedronGeometry(.35, 0), M.stone, BASE.x + dx, .15, BASE.z + dz, 0, srand() * 3, 0, 1.2, .55, 1); colCirc(BASE.x + dx, BASE.z + dz, .38, false); }

  // jackfruit tree behind the house
  const JF = {x: -14, z: -27};
  C(M.bark, JF.x, 0, JF.z, .6, 4.2, 9, .45);
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28, r = i ? 2.2 : 0; put(new THREE.IcosahedronGeometry(1, 1), M.leaf, JF.x + Math.cos(a) * r, 5.6 + srand() * 1.5 + (i ? 0 : 1.3), JF.z + Math.sin(a) * r, 0, 0, 0, 2.2, 1.6, 2.2); }
  for (let i = 0; i < 5; i++) { const a = srand() * 6.28; put(new THREE.SphereGeometry(.28, 7, 6), M.bstem, JF.x + Math.cos(a) * .62, 1.2 + srand() * 2.4, JF.z + Math.sin(a) * .62, 0, 0, 0, 1, 1.6, 1); }
  colCirc(JF.x, JF.z, .7, false);

  // the well
  const WL = {x: -17, z: 3};
  C(M.lat, WL.x, 0, WL.z, 1.15, .95, 16); C(M.white, WL.x, .95, WL.z, 1.2, .1, 16); C(M.water, WL.x, .7, WL.z, .9, .02, 16);
  B(M.wood, WL.x - 1.15, 0, WL.z - .1, WL.x - .95, 2.4, WL.z + .1); B(M.wood, WL.x + .95, 0, WL.z - .1, WL.x + 1.15, 2.4, WL.z + .1);
  B(M.wood, WL.x - 1.2, 2.3, WL.z - .07, WL.x + 1.2, 2.42, WL.z + .07);
  put(new THREE.CylinderGeometry(.22, .22, .1, 12), M.darkwood, WL.x, 2.15, WL.z, Math.PI / 2, 0, 0);
  B(M.black, WL.x - .01, .9, WL.z - .01, WL.x + .01, 2.15, WL.z + .01);
  C(M.brass, WL.x + .75, 1.05, WL.z + .55, .17, .26, 10, .2);
  colCirc(WL.x, WL.z, 1.25, false);

  // haystacks (vaikkol thuru)
  const HS = [{x: -21, z: -8}, {x: -25.5, z: -4}, {x: 15, z: 18}];
  for (const h of HS) {
    const pts = [[0, 0], [1.9, 0], [2.05, .8], [2.0, 2.0], [1.5, 3.1], [.8, 3.9], [.12, 4.4], [0, 4.5]].map(p => new THREE.Vector2(p[0], p[1]));
    put(new THREE.LatheGeometry(pts, 11), M.straw, h.x, 0, h.z, 0, srand() * 3, 0, 1 + srand() * .1, .95 + srand() * .15, 1);
    C(M.darkwood, h.x, 4.2, h.z, .05, 1.0, 5); colCirc(h.x, h.z, 2.0, true);
    const dx = h.x - BASE.x, dz = h.z - BASE.z, d = Math.hypot(dx, dz);
    SPOTS.push({x: h.x + dx / d * 2.7, z: h.z + dz / d * 2.7, cr: true});
  }

  // cowshed (thozhuthu)
  const CS = {x0: -31, z0: -23, x1: -22, z1: -16.5};
  B(M.lat, CS.x0, 0, CS.z0, CS.x1, 2.4, CS.z0 + .3); colBox(CS.x0, CS.z0, CS.x1, CS.z0 + .3);
  B(M.lat, CS.x0, 0, CS.z0, CS.x0 + .3, 2.4, CS.z1); colBox(CS.x0, CS.z0, CS.x0 + .3, CS.z1);
  B(M.lat, CS.x1 - .3, 0, CS.z0, CS.x1, 2.4, CS.z1 - 2.2); colBox(CS.x1 - .3, CS.z0, CS.x1, CS.z1 - 2.2);
  for (const x of [CS.x0 + .3, (CS.x0 + CS.x1) / 2, CS.x1 - .3]) { C(M.wood, x, 0, CS.z1 - .1, .12, 2.6, 6); colCirc(x, CS.z1 - .1, .16, false); }
  B(M.mud, CS.x0, 0, CS.z0, CS.x1, .06, CS.z1);
  slabRoof(M, CS.x0 - .6, CS.x1 + .6, CS.z0 - .5, 3.6, CS.z1 + 1.2, 2.4);
  // cow
  const cw = {x: -27.5, z: -20.6};
  B(M.cow, cw.x - 1.1, .75, cw.z - .38, cw.x + .9, 1.55, cw.z + .38); B(M.cow, cw.x + .8, 1.25, cw.z - .22, cw.x + 1.4, 1.7, cw.z + .22);
  for (const [dx, dz] of [[-.9, -.25], [-.9, .25], [.7, -.25], [.7, .25]]) B(M.cow, cw.x + dx - .08, 0, cw.z + dz - .08, cw.x + dx + .08, .8, cw.z + dz + .08);
  B(M.black, cw.x + 1.1, 1.7, cw.z - .2, cw.x + 1.16, 1.95, cw.z - .14); B(M.black, cw.x + 1.1, 1.7, cw.z + .14, cw.x + 1.16, 1.95, cw.z + .2);
  colBox(cw.x - 1.1, cw.z - .4, cw.x + 1.4, cw.z + .4, false);
  put(new THREE.IcosahedronGeometry(1, 1), M.straw, -29.6, .3, -21.6, 0, 0, 0, 1.3, .8, 1.1); colCirc(-29.6, -21.6, 1.0, true);
  COVER.push({x0: CS.x0, z0: CS.z0, x1: CS.x1, z1: CS.z1, f: .45});
  SPOTS.push({x: -28.6, z: -19.4, cr: true}, {x: -23.2, z: -21.8, cr: true}, {x: -32.2, z: -19.5, cr: false});

  // banana grove
  const BG0 = {x: 19, z: -24};
  const bleaf = new THREE.PlaneGeometry(.7, 2.6, 1, 6); bleaf.translate(0, 1.3, 0);
  { const p = bleaf.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / 2.6; p.setZ(i, -t * t * 1.3); } bleaf.computeVertexNormals(); }
  const bpos = [];
  for (let i = 0; i < 11; i++) {
    const a = srand() * 6.28, r = i ? 1 + srand() * 3.4 : 0, x = BG0.x + Math.cos(a) * r, z = BG0.z + Math.sin(a) * r;
    if (bpos.some(p => Math.hypot(p.x - x, p.z - z) < 1.2)) continue; bpos.push({x, z});
    const h = 1.7 + srand() * .8; C(M.bstem, x, 0, z, .17, h, 7, .12);
    for (let k = 0; k < 7; k++) put(bleaf, M.banana, x, h - .1, z, -.5 - srand() * .7, k / 7 * 6.28 + srand(), 0, 1, 1, 1, true);
    if (srand() < .3) put(new THREE.SphereGeometry(.25, 6, 6), M.leaf2, x + .25, h - .5, z, 0, 0, 0, 1, 1.6, 1);
    colCirc(x, z, .25, false);
  }
  COVER.push({x: BG0.x, z: BG0.z, r: 4.6, f: .28});
  SPOTS.push({x: 18.2, z: -23.3, cr: true}, {x: 20.6, z: -25.4, cr: false}, {x: 21.2, z: -21.8, cr: true});
  // a second small banana patch near the pond
  for (let i = 0; i < 4; i++) { const x = -34 + i * 1.6, z = 14 + (i % 2) * 1.4, h = 1.8 + srand() * .6; C(M.bstem, x, 0, z, .17, h, 7, .12); for (let k = 0; k < 6; k++) put(bleaf, M.banana, x, h - .1, z, -.5 - srand() * .7, k / 6 * 6.28 + srand(), 0, 1, 1, 1, true); colCirc(x, z, .25, false); }
  COVER.push({x: -31.6, z: 14.7, r: 3.0, f: .3}); SPOTS.push({x: -32, z: 15.2, cr: true});

  // hibiscus hedges along the path to the gate
  const hedge = (x0, z0, x1, z1) => {
    for (let x = x0; x <= x1 + .01; x += .9) for (let z = z0; z <= z1 + .01; z += .9) {
      put(new THREE.IcosahedronGeometry(.62, 0), srand() < .5 ? M.leaf : M.leaf2, x + (srand() - .5) * .2, .55 + srand() * .2, z + (srand() - .5) * .2, srand(), srand(), 0, 1, .9 + srand() * .3, 1);
      if (srand() < .5) put(new THREE.SphereGeometry(.09, 5, 4), M.red, x + (srand() - .5) * .8, .8 + srand() * .5, z + (srand() - .5) * .8);
    }
    colBox(x0 - .5, z0 - .5, x1 + .5, z1 + .5, false);
    COVER.push({x0: x0 - 1.5, z0: z0 - 1.2, x1: x1 + 1.5, z1: z1 + 1.2, f: .32, cr: true});
  };
  hedge(-3.2, 21, -3.2, 32); hedge(3.2, 21, 3.2, 32); hedge(-15, 30, -9, 30); hedge(9, -30, 15, -30);
  SPOTS.push({x: -4.6, z: 25, cr: true}, {x: 4.6, z: 29, cr: true}, {x: -12, z: 31.4, cr: true}, {x: 12, z: -31.4, cr: true});

  // firewood stack behind the house
  for (let row = 0; row < 4; row++) for (let i = 0; i < 9; i++) put(new THREE.CylinderGeometry(.16, .16, 1.4, 6), M.bark, 6 + i * .38 + (row % 2) * .19, .18 + row * .3, -24, Math.PI / 2, 0, 0);
  colBox(5.6, -24.8, 9.6, -23.2, true); SPOTS.push({x: 7.6, z: -25.4, cr: true});
  // clay pots near the back door
  for (const [x, z, r] of [[-3, -21.5, .4], [-2.2, -22.1, .32], [-3.6, -22.4, .3]]) { put(new THREE.SphereGeometry(r, 8, 6), M.clay, x, r * .9, z, 0, 0, 0, 1, .9, 1); colCirc(x, z, r, false); }

  // pond (kulam) with laterite steps
  const PD = {x0: -32, z0: 18, x1: -22, z1: 26};
  for (let k = 0; k < 4; k++) {
    const i = k * .7, y = -k * .3;
    B(M.lat, PD.x0 + i, y - .3, PD.z0 + i, PD.x1 - i, y, PD.z0 + i + .7); B(M.lat, PD.x0 + i, y - .3, PD.z1 - i - .7, PD.x1 - i, y, PD.z1 - i);
    B(M.lat, PD.x0 + i, y - .3, PD.z0 + i, PD.x0 + i + .7, y, PD.z1 - i); B(M.lat, PD.x1 - i - .7, y - .3, PD.z0 + i, PD.x1 - i, y, PD.z1 - i);
  }
  const pw = new THREE.Mesh(new THREE.PlaneGeometry(PD.x1 - PD.x0, PD.z1 - PD.z0), M.water); pw.rotation.x = -Math.PI / 2; pw.position.set((PD.x0 + PD.x1) / 2, -.75, (PD.z0 + PD.z1) / 2); scene.add(pw);
  B(M.white, PD.x0 - .3, 0, PD.z0 - .3, PD.x1 + .3, .35, PD.z0); B(M.white, PD.x0 - .3, 0, PD.z1, PD.x1 + .3, .35, PD.z1 + .3);
  B(M.white, PD.x0 - .3, 0, PD.z0, PD.x0, .35, PD.z1); B(M.white, PD.x1, 0, PD.z0, PD.x1 + .3, .35, PD.z1);
  colBox(PD.x0 - .3, PD.z0 - .3, PD.x1 + .3, PD.z1 + .3, false);
  SPOTS.push({x: -21, z: 27.2, cr: true}, {x: -33.2, z: 22, cr: true});

  // scarecrow in the paddy
  const SC = {x: 33, z: 4};
  C(M.bamboo, SC.x, 0, SC.z, .06, 2.4, 5); B(M.bamboo, SC.x - .9, 1.75, SC.z - .04, SC.x + .9, 1.83, SC.z + .04);
  B(M.white, SC.x - .45, 1.1, SC.z - .2, SC.x + .45, 1.85, SC.z + .2); put(new THREE.SphereGeometry(.3, 8, 6), M.clay, SC.x, 2.25, SC.z);
  B(M.white, SC.x - .1, 2.2, SC.z + .26, SC.x - .03, 2.3, SC.z + .3); B(M.white, SC.x + .03, 2.2, SC.z + .26, SC.x + .1, 2.3, SC.z + .3);
  colCirc(SC.x, SC.z, .3, false);

  // ---- bot hiding spots around the house and compound ----
  SPOTS.push(
    {x: -9.2, z: -1.4, cr: true}, {x: -9.8, z: -12.5, cr: false}, {x: -9.6, z: -15.8, cr: true}, {x: -3.5, z: -17.8, cr: true}, {x: 3.4, z: -17.6, cr: false},
    {x: 9.6, z: -16.2, cr: true}, {x: 9.6, z: -6, cr: false}, {x: 8.3, z: -11.5, cr: true}, {x: 9.2, z: -1.6, cr: true},
    {x: -18.6, z: 4.6, cr: true}, {x: -13.2, z: -27.8, cr: false}, {x: 0, z: 37.2, cr: false}, {x: -38.2, z: -34, cr: true},
    {x: 24.4, z: -34.2, cr: true}, {x: -38.2, z: 36.2, cr: true}, {x: 24.5, z: 36.2, cr: true}, {x: -12.2, z: -20.4, cr: true}, {x: 12.4, z: -20.2, cr: true},
    {x: 12.6, z: 2.6, cr: true}, {x: -12.8, z: -7.2, cr: true},
  );
  for (const [x, z] of [[29, -12], [34, 12], [30, 26], [36, -27], [37.5, 0], [28, 6], [31, -30], [36, 32]]) SPOTS.push({x, z, cr: true, paddy: true});
  COVER.push({x0: 26.2, z0: -40, x1: 45, z1: 40, f: .3, cr: true});

  // ---- merge static geometry ----
  for (const [mat, list] of bins) {
    const g = mergeGeometries(list); const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = !(mat === M.floor || mat === M.stone || mat === M.mud || mat === M.water);
    mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; scene.add(mesh);
  }
  bins.clear();

  // ---- ground ----
  const S = 240, N = 120;
  const gg = new THREE.PlaneGeometry(S, S, N, N); gg.rotateX(-Math.PI / 2);
  const gp = gg.attributes.position, col = new Float32Array(gp.count * 3), c = new THREE.Color(), c2 = new THREE.Color();
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i), n = fbm(x * .08, z * .08), n2 = fbm(x * .4 + 9, z * .4);
    const yard = (x > -18 && x < 16 && z > 1 && z < 22) || (Math.abs(x) < 2 && z > 20) || (x > -13 && x < 13 && z > -23 && z < 3);
    if (yard) { c.setRGB(.62, .44, .3).lerp(c2.setRGB(.55, .36, .23), n2); }
    else { c.setRGB(.34, .42, .16).lerp(c2.setRGB(.5, .45, .22), n * .9); c.lerp(c2.setRGB(.25, .33, .12), n2 * .4); }
    if (x > 25.5) c.setRGB(.3, .3, .18);
    if (Math.abs(x) > 42 || z < -38 || z > 40) c.lerp(c2.setRGB(.28, .32, .14), .6);
    col.set([c.r, c.g, c.b], i * 3);
    if (x > PD.x0 - .1 && x < PD.x1 + .1 && z > PD.z0 - .1 && z < PD.z1 + .1) gp.setY(i, -1.2);
  }
  gg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const ground = new THREE.Mesh(gg, new THREE.MeshLambertMaterial({vertexColors: true}));
  ground.receiveShadow = true; ground.matrixAutoUpdate = false; scene.add(ground);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshLambertMaterial({color: 0x34401c})); far.rotation.x = -Math.PI / 2; far.position.y = -.08; scene.add(far);

  // ---- paddy ----
  const water = new THREE.Mesh(new THREE.PlaneGeometry(260, 320), new THREE.MeshPhongMaterial({color: 0x4a5a2a, shininess: 30, specular: 0x664422}));
  water.rotation.x = -Math.PI / 2; water.position.set(26.2 + 130, .03, 0); water.receiveShadow = true; scene.add(water);
  { // bund along the paddy
    const bund = new THREE.Mesh(new THREE.BoxGeometry(.9, .3, 80), M.mud); bund.position.set(26, .15, 1); bund.receiveShadow = true; scene.add(bund);
    for (const z of [-60, -20, 20, 60]) { const b2 = new THREE.Mesh(new THREE.BoxGeometry(220, .2, .6), M.mud); b2.position.set(136, .1, z); scene.add(b2); }
  }
  const tuft = (() => {
    const parts = []; for (let i = 0; i < 4; i++) { const g = new THREE.ConeGeometry(.05, 1, 3, 1, true); g.translate(0, .5, 0); g.rotateZ((i % 2 ? .25 : -.25)); g.rotateY(i * 1.6); parts.push(g.toNonIndexed()); }
    const g = mergeGeometries(parts); const p = g.attributes.position, cc = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const t = p.getY(i); cc.set([.25 + t * .35, .38 + t * .38, .1 + t * .08], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); return g;
  })();
  const tps = [];
  const step = lowGfx ? .85 : .62;
  for (let x = 27; x < 39.8; x += step) for (let z = -35.6; z < 37.8; z += step) tps.push([x + (srand() - .5) * .2, z + (srand() - .5) * .2, .85 + srand() * .35]);
  for (let x = 40.5; x < 70; x += step * 1.7) for (let z = -60; z < 60; z += step * 1.7) tps.push([x + (srand() - .5) * .4, z + (srand() - .5) * .4, .8 + srand() * .4]);
  const paddy = new THREE.InstancedMesh(tuft, new THREE.MeshLambertMaterial({vertexColors: true}), tps.length);
  { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), cc = new THREE.Color();
    tps.forEach(([x, z, h], i) => { e.set(0, srand() * 6, 0); q.setFromEuler(e); m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(1, h, 1)); paddy.setMatrixAt(i, m); paddy.setColorAt(i, cc.setHSL(.2 + srand() * .04, .5, .5 + srand() * .15)); }); }
  paddy.receiveShadow = true; scene.add(paddy);
  // stream beyond the paddy edge
  const stream = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 320), M.water); stream.rotation.x = -Math.PI / 2; stream.position.set(40.6, .06, 0); scene.add(stream);

  // ---- coconut palms (instanced) ----
  const {crown, nuts} = makeCrownGeo(M);
  const trunks = [trunkGeo(1.1), trunkGeo(2.2), trunkGeo(.4)];
  const near = [], farP = [];
  const okSpot = (x, z) => !(x > -13 && x < 13 && z > -21 && z < 7) && !(Math.abs(x) < 4.5 && z > 6) && Math.hypot(x - BASE.x, z - BASE.z) > 5 && !(x > -33 && x < -20 && z > 16 && z < 28) && Math.hypot(x - WL.x, z - WL.z) > 3 && !(x > -32 && x < -21 && z > -24 && z < -15) && Math.hypot(x - BG0.x, z - BG0.z) > 5 && !HS.some(h => Math.hypot(x - h.x, z - h.z) < 3.5);
  for (const [x, z] of [[-14, 10], [12, 8], [16, -6], [-16, -14], [-30, 6], [-35, -10], [-35, 30], [-15, 28], [14, 28], [22, 12], [22, -10], [-6, -30], [6, -32], [20, -32], [-26, -30], [-36, -28], [-22, 34], [10, 34], [23, 30], [-38, 4], [24, 0], [18, 22]]) if (okSpot(x, z)) near.push([x, z]);
  for (let i = 0; i < (lowGfx ? 90 : 170); i++) {
    const a = srand() * 6.28, r = 46 + srand() * 90; let x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (x > 40 && Math.abs(z) < 70 && srand() < .8) { z = (srand() < .5 ? -1 : 1) * (58 + srand() * 6); x = 45 + srand() * 120; } // palms line the paddy bunds
    farP.push([x, z]);
  }
  const tmats = [], m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler();
  const mkPalms = (list, cast) => {
    const per = trunks.map(() => []);
    list.forEach((p, i) => per[i % trunks.length].push(p));
    per.forEach((ps, ti) => {
      if (!ps.length) return;
      const tm = new THREE.InstancedMesh(trunks[ti].g, M.trunk, ps.length), cm = new THREE.InstancedMesh(crown, M.frond, ps.length), nm = new THREE.InstancedMesh(nuts, M.bstem, ps.length);
      ps.forEach(([x, z], i) => {
        const s = .85 + srand() * .45, ry = srand() * 6.28; e4.set(0, ry, 0); q4.setFromEuler(e4);
        m4.compose(new THREE.Vector3(x, 0, z), q4, new THREE.Vector3(s, s, s)); tm.setMatrixAt(i, m4);
        const top = trunks[ti].top.clone().multiplyScalar(s).applyQuaternion(q4).add(new THREE.Vector3(x, 0, z));
        e4.set(0, srand() * 6.28, 0); q4.setFromEuler(e4); m4.compose(top, q4, new THREE.Vector3(s, s, s)); cm.setMatrixAt(i, m4); nm.setMatrixAt(i, m4);
        if (cast) colCirc(x, z, .32, false);
      });
      for (const m of [tm, cm, nm]) { m.castShadow = cast; m.receiveShadow = cast; scene.add(m); }
    });
  };
  mkPalms(near, true); mkPalms(farP, false);

  // distant hills
  const hillM = new THREE.MeshLambertMaterial({color: 0x3b3550, fog: true});
  for (let i = 0; i < 9; i++) { const a = -1.2 + i * .35 + srand() * .2, r = 330 + srand() * 60; const h = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6, 0, 6.28, 0, Math.PI / 2), hillM); h.position.set(Math.cos(a) * r, -2, -Math.abs(Math.sin(a) * r) - 40); h.scale.set(60 + srand() * 50, 22 + srand() * 26, 40); scene.add(h); }

  // ---- lamps (flames) ----
  const flames = [];
  const fl = (x, y, z) => { const f = new THREE.Mesh(new THREE.ConeGeometry(.045, .16, 6), M.flame); f.position.set(x, y, z); scene.add(f); flames.push(f); return f; };
  fl(1.1, FLOOR_Y + .86, 2.0); fl(1.2, FLOOR_Y + .86, 2.0); fl(1.0, FLOOR_Y + .86, 2.0);
  fl(TT.x + .55, .62, TT.z + .95);
  objs.flames = flames;
  objs.lampPos = [new THREE.Vector3(1.1, FLOOR_Y + 1.1, 2.4), new THREE.Vector3(TT.x + .55, .9, TT.z + 1.3)];
  objs.mats = M;
  return objs;
}

// seats where found kids sit (poomukham charupady benches)
export const SEATS = [];
for (let i = 0; i < 4; i++) SEATS.push({x: -5.15, z: 1.6 + i * .9, yaw: Math.PI / 2});
for (let i = 0; i < 4; i++) SEATS.push({x: 5.15, z: 1.6 + i * .9, yaw: -Math.PI / 2});
// where kids gather at round start (around the mango tree)
export const GATHER = [];
for (let i = 0; i < 10; i++) { const a = Math.PI * 1.05 + i * .26; GATHER.push({x: BASE.x + Math.cos(a) * 4.2 + 1.2, z: BASE.z + Math.sin(a) * 3.4 - 1.2}); }
// where safe kids stand
export const SAFE = [];
for (let i = 0; i < 10; i++) { const a = -.3 + i * .38; SAFE.push({x: BASE.x + Math.cos(a) * 1.6, z: BASE.z + .3 + Math.sin(a) * 1.6}); }
