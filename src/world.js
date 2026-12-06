// Ollichu Kali worlds: three Kerala maps built from shared pieces.
// Each map fills the shared collider / cover / spot lists and the MAP description.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const FLOOR_Y = 0.45;
export const BASE = {x: 0, z: 0, r: 2.1, tr: .6, name: 'the mango tree'};
export const COUNT_POS = {x: 0, z: 0, yaw: 0};
export const BOUNDS = {x0: -39.4, x1: 39.4, z0: -35.4, z1: 37.4};
export const MAP = {idx: 0, floors: [], indoor: [], paddyX: null, ff: [], lamps: [], dusk0: 0, noTree: [], snd: []};
export const BOX = [], CIRC = [], COVER = [], SPOTS = [], SEATS = [], GATHER = [], SAFE = [];
export const HIDES = []; // {x,z: where the kid tucks in, ex,ez: where they climb out, name}

export const MAPS = [
  {key: 'tharavadu', name: 'Tharavadu', ml: 'തറവാട്', base: 'mango tree', blurb: 'A big nalukettu house with eight dark rooms, a cowshed, haystacks, a well and the paddy beyond.', c1: '#ff9a4a', c2: '#6c3a5c'},
  {key: 'kayal', name: 'Kayal', ml: 'കായൽ', base: 'tamarind tree', blurb: 'A backwater village: a moored houseboat, Chinese fishing nets, upturned canoes and a tea shop.', c1: '#ffb36a', c2: '#2f5a6e'},
  {key: 'ulsavam', name: 'Ulsavam', ml: 'ഉത്സവം', base: 'banyan aalthara', blurb: 'Temple festival night: the lamp tower lit, elephants under their shed, stalls, and the long oottupura hall.', c1: '#ffcf5a', c2: '#3a1f4e'},
  {key: 'school', name: 'Pallikkoodam', ml: 'പള്ളിക്കൂടം', base: 'jackfruit tree', blurb: 'The village school after the bell: classrooms, the assembly stage, the kanji kitchen, the school bus and the playground.', c1: '#7fd0a0', c2: '#2c4a6a'},
];

export function heightAt(x, z) {
  let y = 0;
  for (const f of MAP.floors) {
    const inside = f.r ? Math.hypot(x - f.x, z - f.z) < f.r : (x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1);
    if (inside && f.y > y) y = f.y;
  }
  return y;
}
export function ceilAt(x, z) { for (const r of MAP.indoor) if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return r.y; return 0; }
export function inPaddy(x, z) { return MAP.paddyX !== null && x > MAP.paddyX; }
export function insideHouse(x, z) { return ceilAt(x, z) > 0; }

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


// =================== shared building blocks ===================
let M = null;
function extraMats(M) {
  const L = (c, o = {}) => new THREE.MeshLambertMaterial(Object.assign({color: c}, o));
  Object.assign(M, {
    copper: new THREE.MeshPhongMaterial({color: 0x3f8f78, shininess: 40, specular: 0x88ccb0, flatShading: true}),
    gold: new THREE.MeshPhongMaterial({color: 0xd9a632, shininess: 90, specular: 0xfff0b0}),
    ele: L(0x55504e, {flatShading: true}), tusk: L(0xf1ead8),
    thatch: L(0xa98a4c, {flatShading: true}), hull: L(0x3a2414, {flatShading: true}),
    lake: new THREE.MeshPhongMaterial({color: 0x2a4a58, shininess: 120, specular: 0xffc080}),
    net: L(0x3a3a30, {transparent: true, opacity: .35, side: THREE.DoubleSide}),
    tarpR: L(0xc8323a, {side: THREE.DoubleSide}), tarpB: L(0x2f6fb8, {side: THREE.DoubleSide}), tarpY: L(0xe8b02a, {side: THREE.DoubleSide}), tarpG: L(0x3a9a5a, {side: THREE.DoubleSide}),
    bulb: new THREE.MeshBasicMaterial({color: 0xffd27a}), bulbR: new THREE.MeshBasicMaterial({color: 0xff6a5a}), bulbG: new THREE.MeshBasicMaterial({color: 0x9aff8a}), bulbB: new THREE.MeshBasicMaterial({color: 0x7ac8ff}),
    sand: L(0xb89a72), coir: L(0x7a5434, {flatShading: true}), fish: L(0xa8a8a0),
  });
  M.thatch.userData.uvs = .6;
}
const floor = f => MAP.floors.push(f);
const indoor = (x0, z0, x1, z1, y) => MAP.indoor.push({x0, z0, x1, z1, y});
const cover = c => COVER.push(c);
const spot = (x, z, cr = true) => SPOTS.push({x, z, cr});
const hide = (x, z, ex, ez, name) => HIDES.push({x, z, ex, ez, name});

// Kerala nalukettu: rooms ring around an open courtyard, front poomukham verandah.
function nalukettu({cx, cz, W, D, I, Cq}) {
  const Y = FLOOR_Y, x0 = cx - W, x1 = cx + W, z0 = cz - D, z1 = cz + D;
  B(M.lat, x0 - .4, 0, z0 - .4, x1 + .4, Y, z1 + .4); B(M.floor, x0 - .2, Y, z0 - .2, x1 + .2, Y + .02, z1 + .2);
  const P = I + .5, pz1 = z1 + 4.6;
  B(M.lat, cx - P - .1, 0, z1 + .4, cx + P + .1, Y, pz1); B(M.floor, cx - P, Y, z1, cx + P, Y + .02, pz1 - .1); B(M.lat, cx - 1.6, 0, pz1, cx + 1.6, .22, pz1 + .8);
  floor({x0: x0 - .4, z0: z0 - .4, x1: x1 + .4, z1: z1 + .4, y: Y}); floor({x0: cx - P, z0: z1, x1: cx + P, z1: pz1, y: Y}); floor({x0: cx - 1.6, z0: pz1, x1: cx + 1.6, z1: pz1 + .8, y: .22});
  // courtyard
  B(M.stone, cx - Cq, Y + .01, cz - Cq, cx + Cq, Y + .03, cz + Cq);
  for (const s of [-1, 1]) { B(M.lat, cx - Cq - .2, Y, cz + s * Cq - .12, cx + Cq + .2, Y + .14, cz + s * Cq + .12); B(M.lat, cx + s * Cq - .12, Y, cz - Cq - .2, cx + s * Cq + .12, Y + .14, cz + Cq + .2); }
  C(M.brass, cx, Y, cz, .55, .3, 14, .75); C(M.water, cx, Y + .26, cz, .68, .03, 14); colCirc(cx, cz, .8, false);
  put(new THREE.IcosahedronGeometry(.3, 0), M.tulsi, cx + Cq - .7, Y + .3, cz - Cq + .7);
  // walls
  wall(M, x0, z1, x1, z1, [cx]); wall(M, x0, z0, x1, z0, [cx]); wall(M, x0, z0, x0, z1, [cz]); wall(M, x1, z0, x1, z1, [cz]);
  wall(M, cx - I, cz + I, cx + I, cz + I, [cx]); wall(M, cx - I, cz - I, cx + I, cz - I, [cx]); wall(M, cx - I, cz - I, cx - I, cz + I, [cz]); wall(M, cx + I, cz - I, cx + I, cz + I, [cz]);
  const mzS = (cz + I + z1) / 2, mzN = (cz - I + z0) / 2, mxW = (cx - I + x0) / 2, mxE = (cx + I + x1) / 2;
  wall(M, cx - I, cz + I, cx - I, z1, [mzS]); wall(M, cx + I, cz + I, cx + I, z1, [mzS]); wall(M, cx - I, z0, cx - I, cz - I, [mzN]); wall(M, cx + I, z0, cx + I, cz - I, [mzN]);
  wall(M, x0, cz + I, cx - I, cz + I, [mxW]); wall(M, cx + I, cz + I, x1, cz + I, [mxE]); wall(M, x0, cz - I, cx - I, cz - I, [mxW]); wall(M, cx + I, cz - I, x1, cz - I, [mxE]);
  for (const x of [cx - I * .55, cx + I * .55, mxW, mxE]) { windowAt(M, x, z1, true); windowAt(M, x, z0, true); }
  for (const z of [mzS, mzN]) { windowAt(M, x0, z, false); windowAt(M, x1, z, false); }
  // courtyard pillars
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = cx + sx * Cq, z = cz + sz * Cq; C(M.wood, x, Y, z, .17, WH, 10); B(M.lat, x - .26, Y, z - .26, x + .26, Y + .25, z + .26); colCirc(x, z, .23, false); }
  // ceiling over rooms and verandah, open over courtyard
  const cy = Y + WH;
  B(M.darkwood, x0 - .2, cy, z0 - .2, x1 + .2, cy + .08, cz - Cq); B(M.darkwood, x0 - .2, cy, cz + Cq, x1 + .2, cy + .08, z1 + .2);
  B(M.darkwood, x0 - .2, cy, cz - Cq, cx - Cq, cy + .08, cz + Cq); B(M.darkwood, cx + Cq, cy, cz - Cq, x1 + .2, cy + .08, cz + Cq);
  const oh = 1.7, rx = (W + Cq) / 2 + .6, rz = (D + Cq) / 2 + .6, ry = 3.55 + (W + oh - rx) * .78;
  ringRoof(M, cx, cz, [[W + oh, D + oh, 3.55], [rx, rz, ry], [Cq + .6, Cq + .6, 3.75]]);
  // ridge ornaments at the four corners
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(new THREE.ConeGeometry(.16, .9, 6), M.gold, cx + sx * rx, ry + .4, cz + sz * rz);
  // poomukham roof, pillars, benches
  const yH = 3.55 + (oh + .3) * .78;
  slabRoof(M, cx - P - .8, cx + P + .8, z1 - .3, yH, pz1 + 1.3, 3.25);
  for (const x of [cx - P + .45, cx - P / 3, cx + P / 3, cx + P - .45]) { C(M.wood, x, Y, pz1 - .45, .17, 3.1, 10); B(M.lat, x - .28, Y, pz1 - .73, x + .28, Y + .3, pz1 - .17); colCirc(x, pz1 - .45, .24, false); }
  B(M.darkwood, cx - P - .1, Y + 3.0, pz1 - .65, cx + P + .1, Y + 3.2, pz1 - .25);
  for (const s of [-1, 1]) {
    const x = cx + s * (P - .35); B(M.wood, x - .25, Y, z1 + .2, x + .25, Y + .45, pz1 - .9); B(M.darkwood, x - .3, Y + .45, z1 + .2, x + .3, Y + .52, pz1 - .9);
    B(M.darkwood, x + s * .2 - .05, Y + .52, z1 + .2, x + s * .2 + .05, Y + .95, pz1 - .9); colBox(x - .3, z1 + .2, x + .3, pz1 - .9, false);
    for (let i = 0; i < 4; i++) SEATS.push({x, z: z1 + .8 + i * (pz1 - z1 - 1.6) / 3.5, yaw: -s * Math.PI / 2});
  }
  // nilavilakku at the door
  const lx = cx + 1.1, lz = z1 + 1.0;
  C(M.brass, lx, Y, lz, .18, .05, 10); C(M.brass, lx, Y + .05, lz, .04, .7, 6); C(M.brass, lx, Y + .72, lz, .16, .06, 10, .1); flame(lx, Y + .86, lz); flame(lx + .1, Y + .86, lz); flame(lx - .1, Y + .86, lz);
  MAP.lamps.push([lx, Y + 1.1, lz + .4]);
  // room furniture + hiding spots
  const rooms = [[x0, cz + I, cx - I, z1], [cx + I, cz + I, x1, z1], [x0, z0, cx - I, cz - I], [cx + I, z0, x1, cz - I], [x0, cz - I, cx - I, cz + I], [cx + I, cz - I, x1, cz + I], [cx - I, z0, cx + I, cz - I], [cx - I, cz + I, cx + I, z1]];
  rooms.forEach(([a0, b0, a1, b1], i) => {
    const w = a1 - a0, d = b1 - b0, pad = .55;
    if (i === 7) { // front hall: a low dining table with a cloth
      const tx = (a0 + a1) / 2 + 3.2, tz = (b0 + b1) / 2; B(M.darkwood, tx - 1.2, Y + .7, tz - .7, tx + 1.2, Y + .8, tz + .7); B(M.white, tx - 1.25, Y + .35, tz - .75, tx + 1.25, Y + .8, tz - .72); B(M.white, tx - 1.25, Y + .35, tz + .72, tx + 1.25, Y + .8, tz + .75);
      for (const [qx, qz] of [[-1.1, -.6], [1.1, -.6], [-1.1, .6], [1.1, .6]]) B(M.darkwood, tx + qx - .06, Y, tz + qz - .06, tx + qx + .06, Y + .7, tz + qz + .06);
      colBox(tx - 1.2, tz - .7, tx + 1.2, tz + .7, false); hide(tx, tz, tx - 2, tz, 'under the table'); return;
    }
    const kind = ['cot', 'chest', 'almirah', 'sacks', 'cot', 'almirah', 'kitchen'][i];
    if (kind === 'cot') { const px = a0 + pad, pz = b0 + pad; B(M.darkwood, px, Y + .5, pz, px + 3.4, Y + .62, pz + 1.9); for (const [qx, qz] of [[px, pz], [px + 3.4, pz], [px, pz + 1.9], [px + 3.4, pz + 1.9]]) B(M.darkwood, qx - .07, Y, qz - .07, qx + .07, Y + .5, qz + .07); colBox(px, pz, px + 3.4, pz + 1.9, false); cover({x0: px, z0: pz, x1: px + 3.4, z1: pz + 1.9, f: .25, cr: true}); hide(px + 1.7, pz + .95, px + 1.7, pz + 2.6, 'under the cot'); }
    if (kind === 'chest') { const px = a0 + pad, pz = b0 + pad; B(M.wood, px, Y, pz, px + 3, Y + 1.15, pz + 1.5); B(M.darkwood, px - .05, Y + 1.15, pz - .05, px + 3.05, Y + 1.25, pz + 1.55); colBox(px, pz, px + 3, pz + 1.5, true); hide(px + 1.5, pz + .75, px + 1.5, pz + 2.2, 'inside the pathayam'); }
    if (kind === 'almirah') { const px = a1 - pad - 1.6, pz = b0 + pad; B(M.wood, px, Y, pz, px + 1.6, Y + 2.4, pz + .7); B(M.brass, px + .75, Y + 1.1, pz + .7, px + .85, Y + 1.3, pz + .74); colBox(px, pz, px + 1.6, pz + .7, true); hide(px + .8, pz + .35, px + .8, pz + 1.3, 'inside the almirah'); spot(px - .5, pz + .5, true); }
    if (kind === 'sacks') { for (let k = 0; k < 5; k++) { const sx = a0 + pad + .5 + (k % 3) * .8, sz = b1 - pad - .5 - (k / 3 | 0) * .8; put(new THREE.IcosahedronGeometry(.42, 1), M.straw, sx, Y + .35, sz, 0, k, 0, 1, .8, 1); colCirc(sx, sz, .38, false); } cover({x0: a0, z0: b1 - 3, x1: a0 + 3.5, z1: b1, f: .3, cr: true}); spot(a0 + 2.8, b1 - 2.4, true); }
    if (kind === 'kitchen') { B(M.lat, a0 + pad, Y, b0 + pad, a0 + pad + 3.2, Y + .75, b0 + pad + 1); colBox(a0 + pad, b0 + pad, a0 + pad + 3.2, b0 + pad + 1, false); for (const [qx, r] of [[1, .4], [1.8, .32], [2.6, .36]]) put(new THREE.SphereGeometry(r, 8, 6), M.clay, a0 + pad + qx, Y + .75 + r * .8, b0 + pad + .5); spot(a1 - 1.2, b0 + 1.2, true); }
    spot(i % 2 ? a1 - 1.1 : a0 + 1.1, (b0 + b1) / 2, false);
  });
  cover({x0, z0, x1, z1, f: .62, ex: {x0: cx - I, z0: cz - I, x1: cx + I, z1: cz + I}});
  indoor(x0 - .3, z0 - .3, x1 + .3, z1 + .3, Y + WH - .15); indoor(cx - P, z1, cx + P, pz1 - .2, Y + 2.9);
  MAP.noTree.push({x0: x0 - 3, z0: z0 - 3, x1: x1 + 3, z1: pz1 + 2});
  return {front: pz1 + .8};
}

// a smaller village house with a hip roof and front verandah, two rooms
function smallHouse(cx, cz, w, d, rot = 0) {
  const Y = FLOOR_Y, x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, vz = z1 + 2.6;
  B(M.lat, x0 - .3, 0, z0 - .3, x1 + .3, Y, vz); B(M.floor, x0 - .1, Y, z0 - .1, x1 + .1, Y + .02, vz - .1);
  floor({x0: x0 - .3, z0: z0 - .3, x1: x1 + .3, z1: vz, y: Y});
  wall(M, x0, z1, x1, z1, [cx - w / 4]); wall(M, x0, z0, x1, z0, [cx + w / 4]); wall(M, x0, z0, x0, z1, [cz]); wall(M, x1, z0, x1, z1, []);
  wall(M, cx, z0, cx, z1, [cz + d / 5]);
  windowAt(M, cx + w / 4, z1, true); windowAt(M, x1, cz, false); windowAt(M, cx - w / 4, z0, true);
  B(M.darkwood, x0 - .1, Y + WH, z0 - .1, x1 + .1, Y + WH + .08, z1 + .1);
  const oh = 1.3, H = 3.55, rr = Math.max(.02, (w - d) / 2);
  ringRoof(M, cx, cz + 1.0, [[w / 2 + oh, d / 2 + oh + 1.0, H], [rr, .02, H + (d / 2 + oh) * .85]]);
  for (const x of [x0 + .3, cx, x1 - .3]) { C(M.wood, x, Y, vz - .35, .14, 2.9, 8); colCirc(x, vz - .35, .2, false); }
  B(M.wood, x1 - 2.2, Y, z1 + .4, x1 - .4, Y + .45, z1 + 1.0); colBox(x1 - 2.2, z1 + .4, x1 - .4, z1 + 1.0, false);
  { const px = x0 + .5, pz = z0 + .5; B(M.darkwood, px, Y + .5, pz, px + 2.6, Y + .62, pz + 1.6); for (const [qx, qz] of [[px, pz], [px + 2.6, pz], [px, pz + 1.6], [px + 2.6, pz + 1.6]]) B(M.darkwood, qx - .07, Y, qz - .07, qx + .07, Y + .5, qz + .07); colBox(px, pz, px + 2.6, pz + 1.6, false); hide(px + 1.3, pz + .8, px + 1.3, pz + 2.3, 'under the cot'); }
  { const px = x1 - 3, pz = z0 + .5; B(M.wood, px, Y, pz, px + 2.5, Y + 1.1, pz + 1.3); colBox(px, pz, px + 2.5, pz + 1.3, true); hide(px + 1.25, pz + .65, px + 1.25, pz + 2, 'inside the pathayam'); }
  cover({x0, z0, x1, z1, f: .6}); indoor(x0 - .3, z0 - .3, x1 + .3, z1 + .3, Y + WH - .15);
  spot(x0 + .9, z0 + .9, true); spot(x1 - .9, z0 + .9, true); spot(x0 + .9, z1 - .9, false); spot(x1 - .9, (cz + z1) / 2, true);
  MAP.noTree.push({x0: x0 - 3, z0: z0 - 3, x1: x1 + 3, z1: vz + 2});
  return {lamp: [cx - w / 4 + 1, Y + .9, z1 + 1]};
}

const flames = [];
function flame(x, y, z) { flames.push([x, y, z]); }

function bigTree(x, z, {trunk = .55, h = 3.2, crown = 2.4, cy = 5.9, n = 9, mat2 = true} = {}) {
  C(M.bark, x, 0, z, trunk, h, 9, trunk * .76);
  for (const [a, l, t] of [[.4, 2.4, .6], [2.4, 2.2, .7], [4.2, 2.6, .55]]) { const g = new THREE.CylinderGeometry(.14, .28, l, 6); g.translate(0, l / 2, 0); g.rotateZ(t); g.rotateY(a); put(g, M.bark, x, h - .5, z); }
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = i === 0 ? 0 : crown * (.85 + srand() * .35), s = 1.6 + srand() * .9; put(new THREE.IcosahedronGeometry(1, 1), (i % 2 && mat2) ? M.leaf : M.leaf2, x + Math.cos(a) * r, cy + srand() * 1.4 + (i === 0 ? 1.2 : 0), z + Math.sin(a) * r, srand(), srand(), 0, s * 1.15, s * .8, s * 1.15); }
  colCirc(x, z, trunk + .07, false);
}
function haystack(x, z, toward) {
  const pts = [[0, 0], [1.9, 0], [2.05, .8], [2.0, 2.0], [1.5, 3.1], [.8, 3.9], [.12, 4.4], [0, 4.5]].map(p => new THREE.Vector2(p[0], p[1]));
  put(new THREE.LatheGeometry(pts, 11), M.straw, x, 0, z, 0, srand() * 3, 0, 1 + srand() * .1, .95 + srand() * .15, 1);
  C(M.darkwood, x, 4.2, z, .05, 1.0, 5); colCirc(x, z, 2.0, true);
  const dx = x - toward.x, dz = z - toward.z, d = Math.hypot(dx, dz) || 1; spot(x + dx / d * 2.7, z + dz / d * 2.7, true);
  hide(x + dx / d * 1.2, z + dz / d * 1.2, x + dx / d * 2.7, z + dz / d * 2.7, 'inside the haystack');
}
let bleaf = null;
function banana(x, z) {
  if (!bleaf) { bleaf = new THREE.PlaneGeometry(.7, 2.6, 1, 6); bleaf.translate(0, 1.3, 0); const p = bleaf.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / 2.6; p.setZ(i, -t * t * 1.3); } bleaf.computeVertexNormals(); }
  const h = 1.7 + srand() * .8; C(M.bstem, x, 0, z, .17, h, 7, .12);
  for (let k = 0; k < 7; k++) put(bleaf, M.banana, x, h - .1, z, -.5 - srand() * .7, k / 7 * 6.28 + srand(), 0, 1, 1, 1, true);
  if (srand() < .3) put(new THREE.SphereGeometry(.25, 6, 6), M.leaf2, x + .25, h - .5, z, 0, 0, 0, 1, 1.6, 1);
  colCirc(x, z, .25, false);
}
function grove(cx, cz, r, n) {
  const pos = [];
  for (let i = 0; i < n * 3 && pos.length < n; i++) { const a = srand() * 6.28, rr = pos.length ? 1 + srand() * (r - 1) : 0, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr; if (pos.some(p => Math.hypot(p.x - x, p.z - z) < 1.2)) continue; pos.push({x, z}); banana(x, z); }
  cover({x: cx, z: cz, r: r + .4, f: .28}); spot(cx - .8, cz + .5, true); spot(cx + 1.4, cz - 1.2, false);
  MAP.noTree.push({x0: cx - r - 2, z0: cz - r - 2, x1: cx + r + 2, z1: cz + r + 2});
}
function hedge(x0, z0, x1, z1) {
  for (let x = x0; x <= x1 + .01; x += .9) for (let z = z0; z <= z1 + .01; z += .9) {
    put(new THREE.IcosahedronGeometry(.62, 0), srand() < .5 ? M.leaf : M.leaf2, x + (srand() - .5) * .2, .55 + srand() * .2, z + (srand() - .5) * .2, srand(), srand(), 0, 1, .9 + srand() * .3, 1);
    if (srand() < .5) put(new THREE.SphereGeometry(.09, 5, 4), M.red, x + (srand() - .5) * .8, .8 + srand() * .5, z + (srand() - .5) * .8);
  }
  colBox(x0 - .5, z0 - .5, x1 + .5, z1 + .5, false);
  cover({x0: x0 - 1.5, z0: z0 - 1.2, x1: x1 + 1.5, z1: z1 + 1.2, f: .32, cr: true});
  if (x1 - x0 > z1 - z0) { spot((x0 + x1) / 2, z1 + 1.1, true); } else { spot(x1 + 1.1, (z0 + z1) / 2, true); }
}
function well(x, z) {
  C(M.lat, x, 0, z, 1.15, .95, 16); C(M.white, x, .95, z, 1.2, .1, 16); C(M.water, x, .7, z, .9, .02, 16);
  B(M.wood, x - 1.15, 0, z - .1, x - .95, 2.4, z + .1); B(M.wood, x + .95, 0, z - .1, x + 1.15, 2.4, z + .1); B(M.wood, x - 1.2, 2.3, z - .07, x + 1.2, 2.42, z + .07);
  put(new THREE.CylinderGeometry(.22, .22, .1, 12), M.darkwood, x, 2.15, z, Math.PI / 2, 0, 0); B(M.black, x - .01, .9, z - .01, x + .01, 2.15, z + .01);
  C(M.brass, x + .75, 1.05, z + .55, .17, .26, 10, .2); colCirc(x, z, 1.25, false); spot(x - 1.9, z - .4, true);
}
function kulam(root, X0, Z0, X1, Z1) {
  for (let k = 0; k < 4; k++) {
    const i = k * .7, y = -k * .3;
    B(M.lat, X0 + i, y - .3, Z0 + i, X1 - i, y, Z0 + i + .7); B(M.lat, X0 + i, y - .3, Z1 - i - .7, X1 - i, y, Z1 - i);
    B(M.lat, X0 + i, y - .3, Z0 + i, X0 + i + .7, y, Z1 - i); B(M.lat, X1 - i - .7, y - .3, Z0 + i, X1 - i, y, Z1 - i);
  }
  const pw = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), M.water); pw.rotation.x = -Math.PI / 2; pw.position.set((X0 + X1) / 2, -.75, (Z0 + Z1) / 2); root.add(pw);
  B(M.white, X0 - .3, 0, Z0 - .3, X1 + .3, .35, Z0); B(M.white, X0 - .3, 0, Z1, X1 + .3, .35, Z1 + .3); B(M.white, X0 - .3, 0, Z0, X0, .35, Z1); B(M.white, X1, 0, Z0, X1 + .3, .35, Z1);
  colBox(X0 - .3, Z0 - .3, X1 + .3, Z1 + .3, false);
  spot(X1 + 1, Z1 + 1, true); spot(X0 - 1, (Z0 + Z1) / 2, true);
  MAP.holes.push([X0, Z0, X1, Z1]); MAP.noTree.push({x0: X0 - 2, z0: Z0 - 2, x1: X1 + 2, z1: Z1 + 2});
}
function lateriteWall(x0, z0, x1, z1, h = 1.35) {
  const t = .45;
  if (z0 === z1) { B(M.lat, x0, 0, z0 - t / 2, x1, h, z0 + t / 2); B(M.white, x0 - .05, h, z0 - t / 2 - .05, x1 + .05, h + .12, z0 + t / 2 + .05); }
  else { B(M.lat, x0 - t / 2, 0, z0, x0 + t / 2, h, z1); B(M.white, x0 - t / 2 - .05, h, z0 - .05, x0 + t / 2 + .05, h + .12, z1 + .05); }
}
function bambooFence(x0, z0, x1, z1) {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / .7));
  for (let i = 0; i <= n; i++) C(M.bamboo, x0 + (x1 - x0) * i / n, 0, z0 + (z1 - z0) * i / n, .05, 1.3 + srand() * .2, 5);
  for (const y of [.5, 1.0]) { if (z0 === z1) B(M.bamboo, x0, y, z0 - .04, x1, y + .08, z0 + .04); else B(M.bamboo, x0 - .04, y, z0, x0 + .04, y + .08, z1); }
}
function bench(x, z, alongX = true) {
  if (alongX) { B(M.wood, x - 1.1, .4, z - .25, x + 1.1, .48, z + .25); for (const s of [-1, 1]) B(M.darkwood, x + s * .95 - .05, 0, z - .2, x + s * .95 + .05, .4, z + .2); colBox(x - 1.1, z - .25, x + 1.1, z + .25, false); for (const s of [-.55, .55]) SEATS.push({x: x + s, z: z + .05, yaw: Math.PI, h: .0}); }
  else { B(M.wood, x - .25, .4, z - 1.1, x + .25, .48, z + 1.1); for (const s of [-1, 1]) B(M.darkwood, x - .2, 0, z + s * .95 - .05, x + .2, .4, z + s * .95 + .05); colBox(x - .25, z - 1.1, x + .25, z + 1.1, false); for (const s of [-.55, .55]) SEATS.push({x: x + .05, z: z + s, yaw: Math.PI / 2, h: .0}); }
}
function scarecrow(x, z) {
  C(M.bamboo, x, 0, z, .06, 2.4, 5); B(M.bamboo, x - .9, 1.75, z - .04, x + .9, 1.83, z + .04);
  B(M.white, x - .45, 1.1, z - .2, x + .45, 1.85, z + .2); put(new THREE.SphereGeometry(.3, 8, 6), M.clay, x, 2.25, z);
  B(M.white, x - .1, 2.2, z + .26, x - .03, 2.3, z + .3); B(M.white, x + .03, 2.2, z + .26, x + .1, 2.3, z + .3); colCirc(x, z, .3, false);
}
function cow(x, z) {
  B(M.cow, x - 1.1, .75, z - .38, x + .9, 1.55, z + .38); B(M.cow, x + .8, 1.25, z - .22, x + 1.4, 1.7, z + .22);
  for (const [dx, dz] of [[-.9, -.25], [-.9, .25], [.7, -.25], [.7, .25]]) B(M.cow, x + dx - .08, 0, z + dz - .08, x + dx + .08, .8, z + dz + .08);
  B(M.black, x + 1.1, 1.7, z - .2, x + 1.16, 1.95, z - .14); B(M.black, x + 1.1, 1.7, z + .14, x + 1.16, 1.95, z + .2);
  colBox(x - 1.1, z - .4, x + 1.4, z + .4, false);
}
function elephant(x, z, yaw = 0) {
  MAP.snd.push({k: 'ele', x, z});
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
  const S = (g, mat, dx, y, dz, sx, sy, sz, rx = 0) => { const [px, pz] = P(dx, dz); put(g, mat, px, y, pz, rx, yaw, 0, sx, sy, sz); };
  const sph = new THREE.IcosahedronGeometry(1, 1);
  S(sph, M.ele, 0, 2.1, 0, 1.25, 1.15, 1.9); S(sph, M.ele, 0, 2.7, 1.7, .85, .9, .8);
  for (const [dx, dz] of [[-.7, -1.1], [.7, -1.1], [-.7, 1.0], [.7, 1.0]]) { const [px, pz] = P(dx, dz); C(M.ele, px, 0, pz, .36, 1.6, 8, .34); }
  for (const sd of [-1, 1]) { S(new THREE.CircleGeometry(.75, 10), M.ele, sd * .85, 2.75, 1.45, 1, 1.2, 1); S(new THREE.ConeGeometry(.08, .9, 6), M.tusk, sd * .35, 2.05, 2.35, 1, 1, 1, 1.9); }
  for (let i = 0; i < 4; i++) S(new THREE.CylinderGeometry(.18 - i * .025, .2 - i * .025, .7, 7), M.ele, 0, 2.2 - i * .55, 2.35 + Math.sin(i * .5) * .1, 1, 1, 1, .15 * i);
  S(new THREE.BoxGeometry(1.1, 1.3, .08), M.gold, 0, 2.95, 2.45, 1, 1, 1, -.25); // nettipattam
  for (let i = 0; i < 5; i++) S(new THREE.SphereGeometry(.07, 5, 4), M.red, -.4 + i * .2, 2.4, 2.53, 1, 1, 1);
  S(new THREE.BoxGeometry(1.6, .12, 2.2), M.tarpR, 0, 3.2, -.1, 1, 1, 1); // cloth on the back
  const [ux, uz] = P(0, -.2); C(M.gold, ux, 3.25, uz, .04, 1.6, 5); put(new THREE.ConeGeometry(.9, .45, 14, 1, true), M.tarpR, ux, 5.0, uz); put(new THREE.TorusGeometry(.88, .05, 4, 16), M.gold, ux, 4.78, uz, Math.PI / 2, 0, 0);
  const [a0, b0] = P(0, -2), [a1, b1] = P(0, 2.7);
  colCirc(a0 * .5 + x * .5, b0 * .5 + z * .5, 1.25, true); colCirc(x, z, 1.25, true); colCirc(a1 * .3 + x * .7, b1 * .3 + z * .7, 1.0, true);
}
function stall(x, z, mat, items) { // festival stall: poles, sloped tarp, counter, back curtain
  for (const [dx, dz] of [[-2, -1.5], [2, -1.5], [-2, 1.5], [2, 1.5]]) C(M.bamboo, x + dx, 0, z + dz, .06, 2.6, 5);
  put(new THREE.PlaneGeometry(4.4, 3.4), mat, x, 2.73, z + .05, -Math.PI / 2 + .16, 0, 0, 1, 1, 1, true);
  B(M.wood, x - 1.8, 0, z + .9, x + 1.8, .9, z + 1.3); colBox(x - 1.8, z + .9, x + 1.8, z + 1.3, false);
  put(new THREE.PlaneGeometry(4, 2.4), mat, x, 1.2, z - 1.5, 0, 0, 0, 1, 1, 1, true); colBox(x - 2, z - 1.6, x + 2, z - 1.4, true);
  for (let i = 0; i < 6; i++) put(new THREE.SphereGeometry(.09, 6, 4), [M.bulb, M.bulbR, M.bulbG, M.bulbB][i % 4], x - 2 + i * .8, 2.55, z + 1.6);
  if (items === 'balloons') for (let i = 0; i < 7; i++) { const bx = x - 1.5 + i * .5; C(M.black, bx, .9, z + 1.1, .01, 1.0 + (i % 3) * .3, 3); put(new THREE.SphereGeometry(.2, 8, 6), [M.tarpR, M.tarpB, M.tarpY, M.tarpG][i % 4], bx, 2.05 + (i % 3) * .3, z + 1.1, 0, 0, 0, 1, 1.2, 1); }
  else if (items === 'bangles') for (let i = 0; i < 8; i++) put(new THREE.TorusGeometry(.12, .025, 4, 10), [M.gold, M.tarpR, M.tarpB, M.tarpG][i % 4], x - 1.4 + i * .4, 1.05, z + 1.1, Math.PI / 2, 0, 0);
  else for (let i = 0; i < 5; i++) put(new THREE.CylinderGeometry(.18, .18, .4, 8), M.clay, x - 1.2 + i * .6, 1.1, z + 1.1);
  cover({x0: x - 2, z0: z - 1.4, x1: x + 2, z1: z + .9, f: .5}); spot(x, z - .6, true); hide(x + .8, z + 1.1, x + .8, z - .3, 'under the stall counter');
}
function bunting(root, pts, y = 4.6) { // strings of triangle flags
  const pos = [], col = [], cols = [[.85, .2, .2], [.95, .75, .2], [.2, .45, .8], [.25, .65, .35], [.95, .95, .9]];
  for (let k = 0; k < pts.length - 1; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[k + 1], L = Math.hypot(bx - ax, bz - az), n = Math.floor(L / .7);
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + .6) / n, sag = t => -Math.sin(Math.PI * t) * L * .05;
      const p0 = [ax + (bx - ax) * t0, y + sag(t0), az + (bz - az) * t0], p1 = [ax + (bx - ax) * t1, y + sag(t1), az + (bz - az) * t1], pm = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2 - .45, (p0[2] + p1[2]) / 2];
      pos.push(...p0, ...p1, ...pm); const c = cols[(i + k) % cols.length]; col.push(...c, ...c, ...c);
    }
    C(M.bamboo, ax, 0, az, .07, y + .2, 5); C(M.bamboo, bx, 0, bz, .07, y + .2, 5);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  root.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.DoubleSide})));
}
function canoe(x, z, ry) { // upturned vallam on the shore
  const g = new THREE.CylinderGeometry(.7, .7, 5, 10, 1, false, 0, Math.PI); g.rotateZ(Math.PI / 2); g.scale(1, .8, 1);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = Math.abs(p.getX(i)) / 2.5; p.setZ(i, p.getZ(i) * (1 - t * t * .8)); p.setY(i, p.getY(i) * (1 - t * t * .5)); }
  g.computeVertexNormals(); put(g, M.hull, x, 0, z, 0, ry, 0);
  const c = Math.cos(ry), s = Math.sin(ry); for (const k of [-1.6, 0, 1.6]) colCirc(x + c * k, z - s * k, .7, false);
  cover({x, z, r: 2.4, f: .3, cr: true}); spot(x - s * 1.3, z - c * 1.3, true); hide(x, z, x - s * 1.4, z - c * 1.4, 'under the canoe');
}
function chineseNet(x, z) { // cheenavala: cantilevered bamboo frame + net over the water
  C(M.wood, x, 0, z, .5, .6, 8); colCirc(x, z, .7, false);
  for (const [dx, dy, dz, rx, rz, l] of [[0, 2.4, -2.4, -.85, .3, 7], [0, 2.4, -2.4, -.85, -.3, 7], [0, 3, -1, -.35, 0, 7]]) { const g = new THREE.CylinderGeometry(.06, .1, l, 5); g.rotateX(rx); g.rotateZ(rz); put(g, M.bamboo, x + dx, dy, z + dz); }
  const net = new THREE.PlaneGeometry(4.5, 4.5); put(net, M.net, x, 1.2, z - 5.5, -Math.PI / 2 + .3, 0, 0, 1, 1, 1, true);
  for (const [dx, dz] of [[-2.2, -3.4], [2.2, -3.4], [-2.2, -7.6], [2.2, -7.6]]) { const g = new THREE.CylinderGeometry(.02, .02, 4.6, 3); g.rotateX(.45); put(g, M.black, x + dx * .5, 3.2, z + dz * .55); }
  for (let i = 0; i < 4; i++) put(new THREE.IcosahedronGeometry(.25, 0), M.stone, x + (i - 1.5) * .3, .6 + i * .25, z + 1.3);
}
function houseboat(x0, z0, x1, z1) { // kettuvallam moored by the jetty; x0 side faces the jetty
  const Y = .55, cx = (x0 + x1) / 2, L = z1 - z0, W = x1 - x0;
  const hull = new THREE.CylinderGeometry(W / 2 + .15, W / 2 - .2, 1.2, 12, 1, true); hull.scale(1, 1, L / W * 1.0);
  const p = hull.attributes.position; for (let i = 0; i < p.count; i++) { const zz = p.getZ(i), t = Math.abs(zz) / (L / 2); p.setX(i, p.getX(i) * Math.max(.15, 1 - Math.pow(t, 5))); p.setY(i, p.getY(i) + t * t * t * .5); }
  hull.computeVertexNormals(); put(hull, M.hull, cx, -.1, (z0 + z1) / 2);
  B(M.wood, x0 + .2, Y - .1, z0 + .5, x1 - .2, Y, z1 - .5);
  floor({x0: x0 + .1, z0: z0 + .4, x1: x1 - .1, z1: z1 - .4, y: Y});
  const c0 = z0 + 2.5, c1 = z1 - 2.0;
  const arch = new THREE.CylinderGeometry(W / 2, W / 2, c1 - c0, 12, 1, true, -Math.PI / 2, Math.PI); arch.rotateX(-Math.PI / 2);
  put(arch, M.thatch, cx, Y + 1.9, (c0 + c1) / 2, 0, 0, 0, 1, .75, 1);
  for (const z of [c0, (c0 + c1) / 2, c1]) for (const x of [x0 + .2, x1 - .2]) C(M.wood, x, Y, z, .07, 1.95, 6);
  // matting walls with an opening facing the jetty
  const dz0 = (c0 + c1) / 2 - 1.1, dz1 = (c0 + c1) / 2 + 1.1;
  B(M.thatch, x1 - .25, Y, c0, x1 - .15, Y + 1.6, c1); colBox(x1 - .3, c0, x1, c1, true);
  B(M.thatch, x0 + .15, Y, c0, x0 + .25, Y + 1.6, dz0); colBox(x0, c0, x0 + .3, dz0, true);
  B(M.thatch, x0 + .15, Y, dz1, x0 + .25, Y + 1.6, c1); colBox(x0, dz1, x0 + .3, c1, true);
  colBox(x1 - .2, z0, x1 + .2, z1, false); colBox(x0 - .05, z0, x0 + .2, c0, false); colBox(x0 - .05, c1, x0 + .2, z1, false);
  colBox(x0, z0 - .2, x1, z0 + .45, false); colBox(x0, z1 - .45, x1, z1 + .2, false);
  B(M.wood, x0 + .5, Y, c0 + .5, x0 + 1.5, Y + .45, c0 + 2.5); colBox(x0 + .5, c0 + .5, x0 + 1.5, c0 + 2.5, false); hide(x0 + 1, c0 + 1.5, x0 + 2.3, c0 + 1.5, 'under the boat bench');
  cover({x0, z0: c0, x1, z1: c1, f: .4}); indoor(x0, c0, x1, c1, Y + 1.8);
  spot(x1 - .8, c0 + .8, true); spot(x1 - .8, c1 - .8, true); spot(cx, z0 + 1.2, true);
  flame(x0 + .4, Y + 1.7, (c0 + c1) / 2); MAP.lamps.push([x0 - .2, Y + 1.8, (c0 + c1) / 2]);
}

// ---------- extra climb-in hiding props (v5) ----------
const dirTo = (x, z, tx, tz) => { const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz) || 1; return [dx / d, dz / d]; };
function bharani(x, z, out) { // tall clay pickle jar, big enough to curl up inside
  const pts = [[0, 0], [.55, 0], [.85, .35], [.95, .8], [.85, 1.25], [.5, 1.5], [.42, 1.62], [.48, 1.68], [0, 1.68]].map(p => new THREE.Vector2(p[0], p[1]));
  put(new THREE.LatheGeometry(pts, 14), M.clay, x, 0, z); C(M.white, x, 1.6, z, .5, .05, 12);
  colCirc(x, z, .95, false); const [ux, uz] = out; hide(x, z, x + ux * 1.9, z + uz * 1.9, 'inside the big bharani jar');
}
function kotta(x, z, out) { // big upturned woven basket
  const pts = [[0, 1.35], [.6, 1.3], [1.0, 1.0], [1.2, .5], [1.25, 0]].map(p => new THREE.Vector2(p[0], p[1]));
  put(new THREE.LatheGeometry(pts, 12), M.coir, x, 0, z, 0, srand() * 3, 0);
  for (let k = 0; k < 4; k++) C(M.straw, x, .2 + k * .3, z, 1.22 - k * .07, .04, 12);
  colCirc(x, z, 1.2, true); const [ux, uz] = out; hide(x, z, x + ux * 2.1, z + uz * 2.1, 'under the big kotta basket');
}
function woodpile(x, z, alongX, side) { // stacked firewood with a gap behind it
  for (let row = 0; row < 4; row++) for (let i = 0; i < 9; i++) {
    const o = -1.6 + i * .38 + (row % 2) * .19, y = .18 + row * .3;
    if (alongX) put(new THREE.CylinderGeometry(.16, .16, 1.3, 6), M.bark, x + o, y, z, Math.PI / 2, 0, 0); else put(new THREE.CylinderGeometry(.16, .16, 1.3, 6), M.bark, x, y, z + o, 0, 0, Math.PI / 2);
  }
  if (alongX) { colBox(x - 1.9, z - .7, x + 1.9, z + .7, true); hide(x, z - side * .4, x, z + side * 1.6, 'behind the woodpile'); }
  else { colBox(x - .7, z - 1.9, x + .7, z + 1.9, true); hide(x - side * .4, z, x + side * 1.6, z, 'behind the woodpile'); }
}
function chembu(x, z, out) { // huge copper kanji pot on a hearth
  B(M.lat, x - 1.2, 0, z - 1.2, x + 1.2, .5, z + 1.2);
  const pts = [[0, 0], [.9, .05], [1.1, .5], [1.05, .95], [.95, 1.1], [1.05, 1.15], [0, 1.15]].map(p => new THREE.Vector2(p[0], p[1]));
  put(new THREE.LatheGeometry(pts, 16), M.copper, x, .5, z);
  colCirc(x, z, 1.25, false); const [ux, uz] = out; hide(x, z, x + ux * 2.1, z + uz * 2.1, 'inside the big kanji chembu');
}
function kettukazhcha(x, z, yaw) { // festival effigy bull on a cart: a hollow frame you can creep into
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
  for (const [dx, dz] of [[-1.1, -1.6], [1.1, -1.6], [-1.1, 1.6], [1.1, 1.6]]) { const [px, pz] = P(dx, dz); put(new THREE.CylinderGeometry(.45, .45, .12, 12), M.darkwood, px, .45, pz, 0, yaw, Math.PI / 2); }
  const S = (g, mat, dx, y, dz, sx, sy, sz) => { const [px, pz] = P(dx, dz); put(g, mat, px, y, pz, 0, yaw, 0, sx, sy, sz); };
  S(BG, M.darkwood, 0, .7, 0, 2.4, .12, 3.8);
  S(BG, M.white, 0, 2.1, 0, 1.8, 1.6, 3.0); S(BG, M.tarpR, 0, 1.25, 0, 1.86, .3, 3.06); S(BG, M.gold, 0, 2.95, 0, 1.6, .12, 2.6);
  S(BG, M.white, 0, 3.1, 1.75, .9, 1.1, .9); S(new THREE.ConeGeometry(.12, .7, 6), M.gold, -.4, 3.9, 1.8, 1, 1, 1); S(new THREE.ConeGeometry(.12, .7, 6), M.gold, .4, 3.9, 1.8, 1, 1, 1);
  S(new THREE.BoxGeometry(.8, .9, .06), M.gold, 0, 3.1, 2.22, 1, 1, 1);
  const pts = [P(0, -1.9), P(0, 0), P(0, 1.9)]; for (const [px, pz] of pts) colCirc(px, pz, 1.35, true);
  const [ex, ez] = P(2.3, 0); hide(x, z, ex, ez, 'inside the kettukazhcha bull'); spot(...P(-2.2, -1), true);
}
function stageCurtain(x0, x1, z, depth) { // low stage with a red curtain; hide behind it and under it
  const Y = .9; B(M.lat, x0, 0, z - depth, x1, Y, z); B(M.floor, x0 + .1, Y, z - depth + .1, x1 - .1, Y + .02, z - .1);
  floor({x0, z0: z - depth, x1, z1: z, y: Y}); B(M.lat, (x0 + x1) / 2 - 1, 0, z, (x0 + x1) / 2 + 1, Y / 2, z + .6); floor({x0: (x0 + x1) / 2 - 1, z0: z, x1: (x0 + x1) / 2 + 1, z1: z + .6, y: Y / 2});
  for (const x of [x0 + .2, x1 - .2]) C(M.wood, x, Y, z - .3, .12, 3.2, 6);
  B(M.darkwood, x0, Y + 3.1, z - .45, x1, Y + 3.3, z - .15);
  const cz = z - depth + 1.4; for (let i = 0; i < 10; i++) { const cx0 = x0 + .3 + i * (x1 - x0 - .6) / 10; B(M.red, cx0, Y, cz - .05 - (i % 2) * .06, cx0 + (x1 - x0 - .6) / 10 + .02, Y + 3.1, cz + .05); }
  colBox(x0 + .3, cz - .1, x1 - .3, cz + .1, true);
  const mx = (x0 + x1) / 2; hide(mx - 2.5, cz - .7, mx - 2.5, cz + .9, 'behind the stage curtain');
  B(M.darkwood, x0 + .6, .02, z - .04, x0 + 2.6, Y - .1, z + .02); hide(x0 + 1.6, z - 1, x0 + 1.6, z + 1.3, 'under the stage');
  return cz;
}

// =================== the three maps ===================
function mapTharavadu(root) {
  Object.assign(BASE, {x: -9, z: 16, r: 2.1, tr: .6, name: 'the mango tree'});
  MAP.snd.push({k: 'temple', x: 55, z: -70});
  Object.assign(BOUNDS, {x0: -39.4, x1: 39.4, z0: -35.4, z1: 37.4});
  MAP.paddyX = 26.2; MAP.dusk0 = 0;
  nalukettu({cx: 0, cz: -12, W: 14, D: 13, I: 6.5, Cq: 3.2});
  // compound wall + padippura gate
  lateriteWall(-40.2, -36, 26, -36); lateriteWall(-40.2, 38, -3.2, 38); lateriteWall(3.2, 38, 26, 38); lateriteWall(-40.2, -36, -40.2, 38);
  B(M.lat, -3.4, 0, 36.8, -2.4, 2.5, 39.2); B(M.lat, 2.4, 0, 36.8, 3.4, 2.5, 39.2); B(M.lime, -3.4, .5, 36.8, -2.4, 2.5, 39.2); B(M.lime, 2.4, .5, 36.8, 3.4, 2.5, 39.2);
  B(M.darkwood, -3.5, 2.5, 36.6, 3.5, 2.75, 39.4); slabRoof(M, -4.4, 4.4, 38, 4.6, 35.6, 2.6); slabRoof(M, -4.4, 4.4, 38, 4.6, 40.4, 2.6);
  colBox(-3.4, 36.8, -2.4, 39.2); colBox(2.4, 36.8, 3.4, 39.2); spot(0, 37, false);
  bambooFence(26, -36, 40, -36); bambooFence(26, 38, 40, 38);
  // tulsi thara
  const TT = {x: 0, z: 10};
  B(M.lat, TT.x - .9, 0, TT.z - .9, TT.x + .9, .45, TT.z + .9); B(M.lime, TT.x - .7, .45, TT.z - .7, TT.x + .7, 1.05, TT.z + .7); B(M.band, TT.x - .78, 1.05, TT.z - .78, TT.x + .78, 1.15, TT.z + .78);
  for (let i = 0; i < 9; i++) put(new THREE.IcosahedronGeometry(.22 + srand() * .12, 0), M.tulsi, TT.x + (srand() - .5) * .5, 1.35 + srand() * .55, TT.z + (srand() - .5) * .5);
  C(M.clay, TT.x + .55, .45, TT.z + .95, .1, .08, 8); flame(TT.x + .55, .62, TT.z + .95); colBox(TT.x - .9, TT.z - .9, TT.x + .9, TT.z + .9, false); MAP.lamps.push([TT.x + .55, .9, TT.z + 1.3]);
  bigTree(BASE.x, BASE.z);
  for (const [dx, dz] of [[-2.6, -.6], [2.4, .9], [1.3, -2.4]]) { put(new THREE.IcosahedronGeometry(.35, 0), M.stone, BASE.x + dx, .15, BASE.z + dz, 0, srand() * 3, 0, 1.2, .55, 1); colCirc(BASE.x + dx, BASE.z + dz, .38, false); }
  // jackfruit tree
  const JF = {x: -21, z: -31};
  C(M.bark, JF.x, 0, JF.z, .6, 4.2, 9, .45);
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28, r = i ? 2.2 : 0; put(new THREE.IcosahedronGeometry(1, 1), M.leaf, JF.x + Math.cos(a) * r, 5.6 + srand() * 1.5 + (i ? 0 : 1.3), JF.z + Math.sin(a) * r, 0, 0, 0, 2.2, 1.6, 2.2); }
  for (let i = 0; i < 5; i++) { const a = srand() * 6.28; put(new THREE.SphereGeometry(.28, 7, 6), M.bstem, JF.x + Math.cos(a) * .62, 1.2 + srand() * 2.4, JF.z + Math.sin(a) * .62, 0, 0, 0, 1, 1.6, 1); }
  colCirc(JF.x, JF.z, .7, false); spot(JF.x - 1.2, JF.z - 1, false);
  well(-21, 4);
  for (const [x, z] of [[-24, -10], [-29, -5], [17, 20]]) haystack(x, z, BASE);
  // cowshed
  const CS = {x0: -36, z0: -27, x1: -27, z1: -20.5};
  B(M.lat, CS.x0, 0, CS.z0, CS.x1, 2.4, CS.z0 + .3); colBox(CS.x0, CS.z0, CS.x1, CS.z0 + .3);
  B(M.lat, CS.x0, 0, CS.z0, CS.x0 + .3, 2.4, CS.z1); colBox(CS.x0, CS.z0, CS.x0 + .3, CS.z1);
  B(M.lat, CS.x1 - .3, 0, CS.z0, CS.x1, 2.4, CS.z1 - 2.2); colBox(CS.x1 - .3, CS.z0, CS.x1, CS.z1 - 2.2);
  for (const x of [CS.x0 + .3, (CS.x0 + CS.x1) / 2, CS.x1 - .3]) { C(M.wood, x, 0, CS.z1 - .1, .12, 2.6, 6); colCirc(x, CS.z1 - .1, .16, false); }
  B(M.mud, CS.x0, 0, CS.z0, CS.x1, .06, CS.z1); slabRoof(M, CS.x0 - .6, CS.x1 + .6, CS.z0 - .5, 3.6, CS.z1 + 1.2, 2.4);
  cow(-32.5, -24.6); put(new THREE.IcosahedronGeometry(1, 1), M.straw, -34.6, .3, -25.6, 0, 0, 0, 1.3, .8, 1.1); colCirc(-34.6, -25.6, 1.0, true); hide(-34.6, -25.6, -34.4, -23.2, 'in the cowshed straw');
  cover({x0: CS.x0, z0: CS.z0, x1: CS.x1, z1: CS.z1, f: .45}); spot(-33.6, -23.4, true); spot(-28.2, -25.8, true);
  MAP.noTree.push({x0: CS.x0 - 2, z0: CS.z0 - 2, x1: CS.x1 + 2, z1: CS.z1 + 2});
  grove(23, -26, 4.2, 10); grove(-35, 12, 2.6, 4);
  hedge(-3.2, 22, -3.2, 32); hedge(3.2, 22, 3.2, 32); hedge(-15, 31, -9, 31); hedge(11, -32, 17, -32);
  woodpile(6.6, -30, true, -1); bharani(-7.5, -30, [0, 1]); bharani(-25, 7.5, [1, 0]); kotta(-22.5, -25, [1, 0]);
  for (const [x, z, r] of [[-4, -28.5, .4], [-3.2, -29.1, .32], [-4.6, -29.4, .3]]) { put(new THREE.SphereGeometry(r, 8, 6), M.clay, x, r * .9, z, 0, 0, 0, 1, .9, 1); colCirc(x, z, r, false); }
  kulam(root, -36, 18, -26, 26);
  scarecrow(33, 4);
  for (const [x, z] of [[-38, -34], [24, -34], [-38, 36], [24, 36], [16, 3], [-17, 2], [-16, -12], [16, -10]]) spot(x, z, true);
  MAP.ff = [[23, -26, 5], [32, 0, 30], [0, 26, 6], [-31, -23, 4], [-33, 15, 4], [-21, -31, 5]];
  return {
    yard: (x, z) => (x > -22 && x < 18 && z > 3 && z < 24) || (Math.abs(x) < 2.2 && z > 20),
    near: [[-14, 12], [13, 10], [19, -6], [-20, -16], [-32, 6], [-36, -12], [-35, 30], [-15, 28], [14, 28], [22, 12], [-8, -32], [14, -34], [-27, -32], [-22, 34], [10, 34], [23, 30], [-38, 4], [24, 0], [19, 22], [-18, 20], [8, 22]],
  };
}

function mapKayal(root) {
  Object.assign(BASE, {x: 0, z: 6, r: 2.2, tr: .7, name: 'the tamarind tree'});
  Object.assign(BOUNDS, {x0: -39.4, x1: 39.4, z0: -35, z1: 37.4});
  MAP.paddyX = 26.2; MAP.dusk0 = .05; MAP.shore = -20;
  MAP.snd.push({k: 'temple', x: -60, z: -70}, {k: 'water', x: 0, z: -24}, {k: 'boat', x: 13, z: -29});
  // lake + embankment; water blocks except the jetty and the houseboat
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(1400, 700), M.lake); lake.rotation.x = -Math.PI / 2; lake.position.set(0, -.35, -20 - 350); root.add(lake);
  B(M.lat, -45, -.6, -20.6, 8.8, .25, -20); B(M.lat, 11.2, -.6, -20.6, 45, .25, -20);
  colBox(-41, -37, 8.8, -20.15, false); colBox(15.6, -37, 41, -20.15, false); colBox(8.8, -37, 11.2, -29.7, false);
  colBox(11.2, -37, 15.6, -34.6, false); colBox(11.2, -23.1, 15.6, -20.15, false);
  B(M.wood, 8.8, .25, -29.8, 11.2, .4, -20); floor({x0: 8.8, z0: -29.8, x1: 11.2, z1: -19.9, y: .4});
  for (let z = -29.5; z < -20; z += 2.4) for (const x of [8.95, 11.05]) C(M.darkwood, x, -1, z, .1, 1.5, 5);
  houseboat(11.2, -34.6, 15.6, -23.1);
  for (const x of [-30, -15, 26]) chineseNet(x, -20.8);
  // village houses
  const h1 = smallHouse(-16, -2, 12, 9); const h2 = smallHouse(17, 9, 10, 8); smallHouse(-27, 24, 8, 7);
  MAP.lamps.push(h1.lamp); flame(...h1.lamp);
  // tea shop
  const T = {x: 2, z: 25};
  B(M.lat, T.x - 3.2, 0, T.z - 2.2, T.x + 3.2, .3, T.z + 2.2); floor({x0: T.x - 3.2, z0: T.z - 2.2, x1: T.x + 3.2, z1: T.z + 2.2, y: .3});
  B(M.thatch, T.x - 3, .3, T.z - 2.1, T.x + 3, 2.5, T.z - 1.9); colBox(T.x - 3, T.z - 2.2, T.x + 3, T.z - 1.8, true);
  B(M.thatch, T.x - 3.1, .3, T.z - 2, T.x - 2.9, 2.5, T.z + .5); colBox(T.x - 3.2, T.z - 2, T.x - 2.8, T.z + .5, true);
  for (const x of [T.x - 3, T.x + 3]) C(M.wood, x, .3, T.z + 2, .1, 2.4, 6);
  slabRoof(M, T.x - 3.6, T.x + 3.6, T.z - 2.6, 3.2, T.z + 2.8, 2.5);
  B(M.wood, T.x - 1.5, .3, T.z - 1.2, T.x + 2.6, 1.3, T.z - .4); colBox(T.x - 1.5, T.z - 1.2, T.x + 2.6, T.z - .4, false); hide(T.x + .5, T.z - .8, T.x + .5, T.z + .6, 'under the tea counter');
  for (let i = 0; i < 4; i++) put(new THREE.CylinderGeometry(.16, .16, .4, 8), M.water, T.x - 1 + i * .5, 1.5, T.z - .8);
  C(M.brass, T.x + 2, 1.3, T.z - .8, .25, .6, 10, .2);
  flame(T.x, 2.3, T.z); MAP.lamps.push([T.x, 2.2, T.z + .6]);
  bench(T.x, T.z + 3.6, true); bench(T.x + 5, T.z + 1, false);
  cover({x0: T.x - 3, z0: T.z - 1.9, x1: T.x + 3, z1: T.z - .2, f: .45, cr: true}); spot(T.x - 2.2, T.z - 1.4, true); spot(T.x - 2.2, T.z - 3, true);
  MAP.noTree.push({x0: T.x - 6, z0: T.z - 5, x1: T.x + 7, z1: T.z + 6});
  // base: tamarind
  bigTree(BASE.x, BASE.z, {trunk: .7, h: 3.4, crown: 2.8, cy: 6.2, n: 11}); bench(BASE.x + 4, BASE.z + 2.5, false);
  // shore life
  for (const [x, z, r] of [[-6, -16, .25], [3, -16.5, -.15], [-24, -15.5, .5], [20, -16, -.3]]) canoe(x, z, r);
  for (const [x, z] of [[22, -9], [-34, -6]]) { put(new THREE.IcosahedronGeometry(1, 1), M.coir, x, .6, z, 0, srand() * 3, 0, 1.8, 1.2, 1.8); colCirc(x, z, 1.7, true); spot(x + 2.4, z + 1, true); hide(x, z, x + 2.4, z + 1, 'inside the coir heap'); }
  for (const [x, z] of [[-33, 6], [-30, 6]]) { for (const dx of [-1.2, 1.2]) C(M.bamboo, x + dx, 0, z, .05, 1.6, 5); B(M.bamboo, x - 1.3, 1.5, z - .05, x + 1.3, 1.58, z + .05); for (let i = 0; i < 7; i++) B(M.fish, x - 1 + i * .33, 1.05, z - .02, x - .88 + i * .33, 1.5, z + .02); colBox(x - 1.3, z - .2, x + 1.3, z + .2, false); }
  for (const [x, z] of [[-10, -13], [14, -13]]) { put(new THREE.IcosahedronGeometry(.9, 1), M.net, x, .3, z, 0, 0, 0, 1.4, .5, 1.2); colCirc(x, z, 1.0, true); cover({x, z, r: 1.8, f: .35, cr: true}); spot(x, z + 1.6, true); hide(x, z, x, z + 2, 'under the drying nets'); }
  haystack(12, 21, BASE); haystack(-6, 31, BASE); grove(-35, 15, 3, 5); grove(30.5, -30, 2.4, 4);
  hedge(-12, 14, -6, 14); hedge(8, 18, 8, 24);
  scarecrow(33, 10); well(-6, 16); bharani(-3, 21, [0, -1]); kotta(-19, 19, [1, 0]); woodpile(-16, -10.5, true, -1);
  bambooFence(-40, -20, -40, 38); bambooFence(-40, 38, 40, 38);
  for (const [x, z] of [[-38, 36], [24, 36], [-38, -18], [36, -18], [26, 14], [-20, 12], [22, -20.8]]) spot(x, z, true);
  MAP.ff = [[-35, 15, 4], [32, 0, 30], [0, 16, 6], [12, -28, 4], [-16, -12, 6], [2, 30, 5]];
  return {
    yard: (x, z) => (z > -20 && z < -12) || (Math.abs(x - 2) < 14 && z > -2 && z < 30),
    near: [[-8, -14], [6, -13], [-20, -13], [-32, -14], [17, -14], [24, -12], [-36, 0], [-24, 10], [-12, 22], [-20, 32], [12, 32], [20, 24], [24, 2], [-6, 2], [6, 0], [-2, -8], [30, -14], [-38, 28], [14, -4], [-14, -14]],
    sink: (x, z) => z < -20.6,
  };
}

function mapUlsavam(root) {
  Object.assign(BASE, {x: -12, z: 8, r: 4.1, tr: 1.3, name: 'the banyan aalthara'});
  Object.assign(BOUNDS, {x0: -39.4, x1: 39.4, z0: -35.4, z1: 37.4});
  MAP.paddyX = null; MAP.dusk0 = .32;
  MAP.snd.push({k: 'temple', x: 0, z: -26, melam: 1});
  // temple: compound wall, gopuram gate (closed), sreekovil and flagstaff showing above
  const T = {x0: -18, x1: 18, z0: -36, z1: -14};
  const tw = (a0, b0, a1, b1) => { B(M.lat, a0, 0, b0, a1, 3.2, b1); B(M.white, a0 - .1, 3.2, b0 - .1, a1 + .1, 3.4, b1 + .1); colBox(a0, b0, a1, b1, true); };
  tw(T.x0, T.z1 - .5, -3.2, T.z1); tw(3.2, T.z1 - .5, T.x1, T.z1); tw(T.x0, T.z0, T.x0 + .5, T.z1); tw(T.x1 - .5, T.z0, T.x1, T.z1); tw(T.x0, T.z0, T.x1, T.z0 + .5);
  B(M.lat, -4.2, 0, -15.5, -3.2, 4.2, -13.2); B(M.lat, 3.2, 0, -15.5, 4.2, 4.2, -13.2); colBox(-4.2, -15.5, -3.2, -13.2); colBox(3.2, -15.5, 4.2, -13.2);
  B(M.darkwood, -3.2, 0, -14.4, 3.2, 3.4, -14.1); colBox(-3.2, -14.5, 3.2, -14.0, true);
  for (let i = 0; i < 12; i++) put(new THREE.SphereGeometry(.07, 5, 4), M.brass, -2.6 + (i % 4) * 1.7, .9 + (i / 4 | 0) * .9, -14.0);
  B(M.lat, -4.4, 4.2, -15.7, 4.4, 4.5, -13.0); slabRoof(M, -5.4, 5.4, -14.35, 6.8, -11.8, 4.4); slabRoof(M, -5.4, 5.4, -14.35, 6.8, -16.9, 4.4);
  for (const x of [-3.2, 0, 3.2]) put(new THREE.ConeGeometry(.15, .8, 6), M.gold, x, 7.1, -14.35);
  ringRoof(M, 0, -26, [[15.5, 9.5, 3.8], [12.5, 6.8, 6.0], [9.5, 4.2, 4.0]]);
  B(M.lat, -4, 0, -30, 4, 4.4, -22); put(new THREE.ConeGeometry(5.6, 4.2, 4, 1), M.copper, 0, 6.5, -26, 0, Math.PI / 4, 0);
  put(new THREE.SphereGeometry(.35, 8, 6), M.gold, 0, 8.8, -26); put(new THREE.ConeGeometry(.2, .9, 8), M.gold, 0, 9.4, -26);
  C(M.gold, 0, 0, -18.5, .22, 13, 8, .14); for (let i = 0; i < 6; i++) C(M.gold, 0, 3 + i * 1.6, -18.5, .32, .1, 8);
  MAP.noTree.push({x0: T.x0 - 3, z0: T.z0 - 3, x1: T.x1 + 3, z1: T.z1 + 3});
  // deepasthambham (lamp tower)
  const DL = {x: 0, z: -8};
  B(M.lat, DL.x - 1, 0, DL.z - 1, DL.x + 1, .4, DL.z + 1); C(M.brass, DL.x, .4, DL.z, .22, 5, 10, .16);
  for (let k = 0; k < 9; k++) { const y = .9 + k * .5, r = .95 - k * .08; C(M.brass, DL.x, y, DL.z, r, .06, 16); for (let i = 0; i < 10 - k; i++) { const a = i / (10 - k) * 6.28; flame(DL.x + Math.cos(a) * (r - .05), y + .14, DL.z + Math.sin(a) * (r - .05)); } }
  put(new THREE.ConeGeometry(.25, .7, 8), M.brass, DL.x, 5.6, DL.z); colCirc(DL.x, DL.z, 1.1, false); MAP.lamps.push([DL.x, 3.2, DL.z + 1.6]);
  // banyan aalthara (base)
  const pts = [[0, 0], [3.75, 0], [3.75, .55], [3.6, .62], [0, .62]].map(p => new THREE.Vector2(p[0], p[1])); put(new THREE.LatheGeometry(pts, 28), M.lat, BASE.x, 0, BASE.z);
  C(M.white, BASE.x, .58, BASE.z, 3.78, .08, 28); floor({x: BASE.x, z: BASE.z, r: 3.7, y: .62});
  C(M.bark, BASE.x, .6, BASE.z, 1.25, 4.4, 10, .9);
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28 + .3; const g = new THREE.CylinderGeometry(.28, .5, 5, 7); g.translate(0, 2.5, 0); g.rotateZ(.75); g.rotateY(a); put(g, M.bark, BASE.x, 3.8, BASE.z); }
  for (let i = 0; i < 26; i++) { const a = srand() * 6.28, r = 4.2 + srand() * 4.5, l = 4 + srand() * 3; C(M.bark, BASE.x + Math.cos(a) * r, 8.4 - l, BASE.z + Math.sin(a) * r, .05 + srand() * .04, l, 4); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28, r = i < 4 ? 2 : 5 + srand() * 3.5, s = 2.2 + srand() * 1.2; put(new THREE.IcosahedronGeometry(1, 1), i % 2 ? M.leaf : M.leaf2, BASE.x + Math.cos(a) * r, 8.5 + srand() * 2, BASE.z + Math.sin(a) * r, srand(), srand(), 0, s * 1.2, s * .7, s * 1.2); }
  colCirc(BASE.x, BASE.z, 1.35, false);
  for (let i = 0; i < 6; i++) { const a = Math.PI * .15 + i * .22; SEATS.push({x: BASE.x + Math.cos(a) * 3.3, z: BASE.z + Math.sin(a) * 3.3, yaw: Math.atan2(Math.cos(a), Math.sin(a)), h: .0}); }
  MAP.noTree.push({x0: BASE.x - 9, z0: BASE.z - 9, x1: BASE.x + 9, z1: BASE.z + 9});
  // oottupura (long feast hall)
  const O = {x0: 15, x1: 36, z0: -6, z1: 4}, Y = FLOOR_Y;
  B(M.lat, O.x0, 0, O.z0, O.x1, Y, O.z1); B(M.floor, O.x0 + .1, Y, O.z0 + .1, O.x1 - .1, Y + .02, O.z1 - .1); floor({x0: O.x0, z0: O.z0, x1: O.x1, z1: O.z1, y: Y});
  for (let x = O.x0 + .3; x <= O.x1 - .2; x += 3) for (const z of [O.z0 + .3, O.z1 - .3]) { C(M.wood, x, Y, z, .16, 3.2, 8); colCirc(x, z, .2, false); }
  for (const z of [O.z0 + .3]) { B(M.lime, O.x0 + .3, Y, z - .15, O.x1 - .3, Y + 3.2, z + .15); colBox(O.x0 + .3, z - .2, O.x1 - .3, z + .2, true); }
  for (const [a, b] of [[O.x0 + .3, O.x0 + 6], [O.x0 + 8.5, O.x1 - 8.5], [O.x1 - 6, O.x1 - .3]]) { B(M.lime, a, Y, O.z1 - .45, b, Y + .9, O.z1 - .15); colBox(a, O.z1 - .45, b, O.z1 - .15, false); }
  B(M.lime, O.x1 - .45, Y, O.z0 + .3, O.x1 - .15, Y + 3.2, O.z1 - .3); colBox(O.x1 - .45, O.z0 + .3, O.x1 - .15, O.z1 - .3, true);
  slabRoof(M, O.x0 - 1.2, O.x1 + 1.2, (O.z0 + O.z1) / 2, 6.4, O.z1 + 1.4, 3.4); slabRoof(M, O.x0 - 1.2, O.x1 + 1.2, (O.z0 + O.z1) / 2, 6.4, O.z0 - 1.4, 3.4);
  B(M.darkwood, O.x0, Y + 3.2, O.z0, O.x1, Y + 3.28, O.z1);
  for (const z of [-3.2, 1.2]) { B(M.wood, O.x0 + 2, Y + .3, z - .25, O.x1 - 3, Y + .38, z + .25); colBox(O.x0 + 2, z - .25, O.x1 - 3, z + .25, false); }
  for (const [x, z] of [[20, -3.2], [28, 1.2]]) { B(M.white, x - 1.4, Y + .05, z - .3, x + 1.4, Y + .38, z - .27); hide(x, z, x, z + 1.2, 'under the feast table'); }
  for (let i = 0; i < 6; i++) put(new THREE.SphereGeometry(.4, 8, 6), M.brass, O.x1 - 2, Y + .35, O.z0 + 1.4 + i * 1.2, 0, 0, 0, 1, .6, 1);
  cover({x0: O.x0, z0: O.z0, x1: O.x1, z1: O.z1, f: .55}); cover({x0: O.x0 + 2, z0: -3.8, x1: O.x1 - 3, z1: -2.6, f: .3, cr: true}); cover({x0: O.x0 + 2, z0: .6, x1: O.x1 - 3, z1: 1.8, f: .3, cr: true});
  indoor(O.x0, O.z0, O.x1, O.z1, Y + 3.1); spot(O.x1 - 1.2, O.z0 + 1.2, true); spot(O.x0 + 1.4, -1, true); spot(26, -3.2, true); spot(30, 1.2, true);
  MAP.noTree.push({x0: O.x0 - 3, z0: O.z0 - 3, x1: O.x1 + 3, z1: O.z1 + 3});
  // aanakottil: elephant shed
  const E = {x0: -37, x1: -23, z0: -14, z1: -3};
  for (const x of [E.x0, (E.x0 + E.x1) / 2, E.x1]) for (const z of [E.z0, E.z1]) { C(M.wood, x, 0, z, .2, 4.8, 8); colCirc(x, z, .25, false); }
  slabRoof(M, E.x0 - 1, E.x1 + 1, E.z0 - 1, 6.2, E.z1 + 1.2, 4.6); B(M.lat, E.x0, 0, E.z0, E.x1, 1.4, E.z0 + .4); colBox(E.x0, E.z0, E.x1, E.z0 + .4, false);
  elephant(-33, -8, 0); elephant(-27, -8.5, .15);
  for (let i = 0; i < 4; i++) put(new THREE.IcosahedronGeometry(.7, 0), M.leaf2, -36 + i * .6, .3, -12.4, 0, i, 0, 1, .5, 1);
  put(new THREE.IcosahedronGeometry(1.2, 1), M.straw, -24.6, .5, -12.2, 0, 0, 0, 1.4, .8, 1.1); colCirc(-24.6, -12.2, 1.2, true); hide(-24.6, -12.2, -24.6, -10.4, 'in the elephants\' hay');
  spot(-30, -12.8, true); spot(-35.8, -5, true); spot(-24, -12, true);
  MAP.noTree.push({x0: E.x0 - 2, z0: E.z0 - 2, x1: E.x1 + 2, z1: E.z1 + 2});
  // stalls along the festival lane
  const kinds = ['balloons', 'bangles', 'pots', 'balloons', 'bangles'], tarps = [M.tarpR, M.tarpB, M.tarpY, M.tarpG, M.tarpR];
  for (let i = 0; i < 5; i++) stall(-31 + i * 6, 26, tarps[i], kinds[i]);
  MAP.noTree.push({x0: -36, z0: 21, x1: 0, z1: 32}); MAP.lamps.push([-19, 2.4, 28.4]);
  bunting(root, [[-34, 20.5], [-16, 20.5], [0, 20.5], [12, 14]]); bunting(root, [[-6, -2], [8, -2], [14, -9]], 5.2); bunting(root, [[-34, 31], [-4, 31]], 4.2);
  kulam(root, 20, 18, 32, 28);
  kettukazhcha(-1, 26, 0); stageCurtain(24, 34, -20, 5); bharani(17, 2.5, [1, 0]); kotta(-36, 22, [1, 0]);
  bench(4, 12, true); bench(4, 15, true);
  hedge(-24, 12, -24, 18); hedge(12, 8, 12, 14); grove(30, -30, 3, 5); grove(-34, 34, 2.4, 4);
  // chenda stand (big drums) near the gate
  for (const x of [8, 9.4]) { put(new THREE.CylinderGeometry(.45, .45, .9, 12), M.red, x, 1.0, -10, 0, 0, Math.PI / 2 * 0); C(M.wood, x, 0, -10, .05, .6, 4); }
  colBox(7.4, -10.6, 10, -9.4, false);
  lateriteWall(-40.2, -36, -40.2, 38); lateriteWall(40.2, -36, 40.2, 38); lateriteWall(-40.2, 38, -3.2, 38); lateriteWall(3.2, 38, 40.2, 38); lateriteWall(-40.2, -36, -18, -36); lateriteWall(18, -36, 40.2, -36);
  for (const [x, z] of [[-38, -34], [38, -34], [-38, 36], [38, 36], [-20, -16], [20, -16], [0, 36], [-2, 22], [14, 30]]) spot(x, z, true);
  MAP.ff = [[-12, 8, 8], [30, -30, 4], [26, 23, 6], [-30, -8, 6], [-20, 26, 10]];
  return {
    yard: () => true,
    near: [[-22, -20], [22, -20], [-30, 4], [-36, 12], [-28, 16], [-6, 16], [6, 6], [14, 18], [36, 12], [36, 30], [10, 34], [-14, 34], [-36, -24], [32, -20], [-26, -30], [26, -30], [-10, -8], [10, -16], [36, -12], [-4, 2]],
    sand: true,
  };
}

function classroom(a0, a1, b0, b1, kind) { // desks, blackboard and a hide or two
  const Y = FLOOR_Y, mx = (a0 + a1) / 2, bz = b0 + WT / 2 + .04;
  B(M.wood, mx - 2.7, Y + .9, bz, mx + 2.7, Y + 2.4, bz + .06); B(M.black, mx - 2.5, Y + 1, bz + .02, mx + 2.5, Y + 2.3, bz + .09);
  for (let i = 0; i < 5; i++) B(M.white, mx - 2 + i * .7, Y + 1.5 + (i % 2) * .3, bz + .1, mx - 1.6 + i * .7, Y + 1.54 + (i % 2) * .3, bz + .11);
  const tx = mx + 3.2, tz = b0 + 2.4; // teacher's table with a cloth
  B(M.darkwood, tx - 1, Y + .75, tz - .55, tx + 1, Y + .83, tz + .55); B(M.white, tx - 1.04, Y + .3, tz + .52, tx + 1.04, Y + .83, tz + .56); B(M.white, tx - 1.04, Y + .3, tz - .56, tx - .96, Y + .83, tz + .56); B(M.white, tx + .96, Y + .3, tz - .56, tx + 1.04, Y + .83, tz + .56);
  for (const [qx, qz] of [[-.9, -.45], [.9, -.45], [-.9, .45], [.9, .45]]) B(M.darkwood, tx + qx - .05, Y, tz + qz - .05, tx + qx + .05, Y + .75, tz + qz + .05);
  colBox(tx - 1, tz - .55, tx + 1, tz + .55, false); hide(tx, tz, tx - 1.9, tz, kind === 'office' ? 'under the headmaster\'s table' : 'under the teacher\'s table');
  const desk = (x0, x1, z) => {
    B(M.wood, x0, Y + .68, z - .3, x1, Y + .76, z + .3); B(M.wood, x0, Y + .4, z + .62, x1, Y + .48, z + .9);
    for (const x of [x0 + .1, x1 - .1]) { B(M.darkwood, x - .04, Y, z - .25, x + .04, Y + .68, z - .17); B(M.darkwood, x - .04, Y, z + .66, x + .04, Y + .4, z + .86); }
    colBox(x0, z - .3, x1, z + .9, false);
  };
  if (kind !== 'office') {
    for (const z of [b0 + 4.6, b0 + 7]) { desk(a0 + 1, mx - 1, z); desk(mx + 1, a1 - 1, z); }
    desk(a0 + 1, mx - 1, b0 + 9.2);
    cover({x0: a0 + 1, z0: b0 + 4.2, x1: a1 - 1, z1: b0 + 10.2, f: .22, cr: true});
    if (kind === 'back') hide((a0 + mx) / 2, b0 + 9.2, mx, b0 + 9.2, 'under the back desk');
  } else { for (let k = 0; k < 4; k++) B(M.wood, a0 + 1.2, Y + k * .5, b1 - 2.2, a0 + 4.2, Y + .45 + k * .5, b1 - 1.4); colBox(a0 + 1.2, b1 - 2.2, a0 + 4.2, b1 - 1.4, true); spot(a0 + 2.7, b1 - 3, true); }
  if (kind !== 'back') { const px = a0 + .6, pz = b0 + .35; B(M.stone, px, Y, pz, px + 1.6, Y + 2.3, pz + .7); B(M.white, px + .78, Y + .8, pz + .7, px + .82, Y + 1.6, pz + .72); colBox(px, pz, px + 1.6, pz + .7, true); hide(px + .8, pz + .35, px + .8, pz + 1.5, 'inside the steel almirah'); }
  spot(a1 - 1, b0 + 1, true); spot(a1 - 1.2, b1 - 1.2, false);
}
function cycle(x, z) {
  for (const dx of [-.55, .55]) put(new THREE.TorusGeometry(.33, .03, 4, 14), M.black, x + dx, .36, z, 0, 0, 0);
  B(M.red, x - .55, .55, z - .03, x + .45, .6, z + .03); B(M.red, x - .1, .36, z - .03, x - .05, .85, z + .03); B(M.black, x - .25, .85, z - .1, x + .05, .9, z + .1); B(M.black, x + .45, .9, z - .3, x + .5, .95, z + .3);
}
function schoolBus(x, z) {
  const L = 9.4, W = 2.6, x0 = x - L / 2, x1 = x + L / 2, z0 = z - W / 2, z1 = z + W / 2;
  B(M.tarpY, x0, .55, z0, x1, 2.9, z1); B(M.black, x0 + 1.4, 1.75, z0 - .02, x1 - .3, 2.55, z1 + .02); B(M.tarpY, x0, 2.9, z0 + .1, x1, 3.05, z1 - .1);
  B(M.black, x1 - .02, 1.6, z0 + .2, x1 + .02, 2.6, z1 - .2); B(M.band, x0 - .02, .55, z0 - .03, x1 + .02, .75, z1 + .03);
  for (const dx of [x0 + 1.6, x1 - 1.8]) for (const dz of [z0, z1]) put(new THREE.CylinderGeometry(.5, .5, .3, 12), M.black, dx, .5, dz, Math.PI / 2, 0, 0);
  B(M.darkwood, x1 - 2.4, .4, z1 - .02, x1 - 1.4, 2.5, z1 + .03); // door
  colBox(x0, z0, x1, z1, true); hide(x1 - 2.6, z, x1 - 1.9, z1 + 1.4, 'inside the school bus');
  cover({x0: x0 - 1, z0: z0 - 1.6, x1: x1 + 1, z1: z0, f: .35, cr: true}); spot(x, z0 - .9, true);
}
function goal(x, z) { for (const dz of [-2.5, 2.5]) { C(M.white, x, 0, z + dz, .07, 2.2, 6); colCirc(x, z + dz, .12, false); } put(new THREE.CylinderGeometry(.07, .07, 5.1, 6), M.white, x, 2.2, z, Math.PI / 2, 0, 0); }

function mapSchool(root) {
  Object.assign(BASE, {x: 2, z: 6, r: 2.1, tr: .7, name: 'the jackfruit tree'});
  Object.assign(BOUNDS, {x0: -39.4, x1: 39.4, z0: -35.4, z1: 37.4});
  MAP.paddyX = null; MAP.dusk0 = .12;
  MAP.snd.push({k: 'temple', x: -70, z: -80});
  const Y = FLOOR_Y;
  // main block: three classrooms + long verandah
  const S = {x0: -34, x1: 8, z0: -32, z1: -21}, vz = -17.6, cx = (S.x0 + S.x1) / 2;
  B(M.lat, S.x0 - .4, 0, S.z0 - .4, S.x1 + .4, Y, vz); B(M.floor, S.x0 - .2, Y, S.z0 - .2, S.x1 + .2, Y + .02, vz - .1);
  floor({x0: S.x0 - .4, z0: S.z0 - .4, x1: S.x1 + .4, z1: vz, y: Y});
  const R = [S.x0, -20, -6, S.x1];
  wall(M, S.x0, S.z0, S.x1, S.z0, []); wall(M, S.x0, S.z1, S.x1, S.z1, [R[0] + 10, R[1] + 10, R[2] + 10]);
  wall(M, S.x0, S.z0, S.x0, S.z1, []); wall(M, S.x1, S.z0, S.x1, S.z1, []); wall(M, R[1], S.z0, R[1], S.z1, [S.z1 - 2]); wall(M, R[2], S.z0, R[2], S.z1, []);
  for (let i = 0; i < 3; i++) { windowAt(M, R[i] + 3, S.z1, true); windowAt(M, R[i] + 6.5, S.z1, true); windowAt(M, R[i] + 2.5, S.z0, true); windowAt(M, R[i + 1] - 2.5, S.z0, true); }
  windowAt(M, S.x0, -26.5, false); windowAt(M, S.x1, -26.5, false);
  classroom(R[0], R[1], S.z0, S.z1, 'almirah'); classroom(R[1], R[2], S.z0, S.z1, 'back'); classroom(R[2], R[3], S.z0, S.z1, 'office');
  B(M.darkwood, S.x0 - .2, Y + WH, S.z0 - .2, S.x1 + .2, Y + WH + .08, vz);
  for (let x = S.x0 + .3; x <= S.x1; x += 3.5) { C(M.wood, x, Y, vz - .45, .16, 3.0, 8); colCirc(x, vz - .45, .2, false); }
  for (const x of [R[0] + 10, R[1] + 10, R[2] + 10]) { B(M.lat, x - 1.4, 0, vz, x + 1.4, .22, vz + .8); floor({x0: x - 1.4, z0: vz, x1: x + 1.4, z1: vz + .8, y: .22}); }
  const hz = (vz - S.z0) / 2 + 1.3, hx = (S.x1 - S.x0) / 2 + 1.3;
  ringRoof(M, cx, (S.z0 + vz) / 2, [[hx, hz, 3.55], [hx - hz + .05, .05, 3.55 + hz * .62]]);
  cover({x0: S.x0, z0: S.z0, x1: S.x1, z1: S.z1, f: .6}); indoor(S.x0 - .3, S.z0 - .3, S.x1 + .3, vz, Y + WH - .15);
  B(M.white, cx - 4, Y + 3.2, vz - .1, cx + 4, Y + 3.8, vz); // name board
  MAP.lamps.push([R[1] + 10, Y + 2.6, vz + .6]); flame(R[1] + 10, Y + 2.5, vz - .2);
  MAP.noTree.push({x0: S.x0 - 3, z0: S.z0 - 3, x1: S.x1 + 3, z1: vz + 2});
  // assembly stage shed
  for (const x of [15, 21.7, 28.3, 35]) for (const z of [-33, -18]) { C(M.wood, x, 0, z, .2, 4.4, 8); colCirc(x, z, .25, false); }
  slabRoof(M, 14, 36, -25.5, 6, -34.4, 4.2); slabRoof(M, 14, 36, -25.5, 6, -16.6, 4.2);
  stageCurtain(17, 33, -27, 5); MAP.lamps.push([25, 4.2, -26]);
  for (const x of [19, 31]) { B(M.white, x - .03, 1, -32.5, x + .03, 3.6, -32.4); }
  spot(15.8, -30, true); spot(34.2, -30, true); spot(25, -24, false);
  MAP.noTree.push({x0: 12, z0: -36, x1: 38, z1: -15});
  // flagpole + assembly ground
  C(M.white, -13, 0, -11, .08, 7, 6); put(new THREE.PlaneGeometry(1.6, 1), M.tarpY, -12.2, 6.4, -11, 0, 0, 0, 1, 1, 1, true); B(M.lat, -13.8, 0, -11.8, -12.2, .3, -10.2); colBox(-13.8, -11.8, -12.2, -10.2, false);
  // kanji pura: mid-day meal kitchen
  const K = {x0: 21, x1: 33, z0: 0, z1: 7};
  B(M.lat, K.x0, 0, K.z0, K.x1, 2.4, K.z0 + .35); colBox(K.x0, K.z0, K.x1, K.z0 + .35, true);
  B(M.lat, K.x1 - .35, 0, K.z0, K.x1, 2.4, K.z1); colBox(K.x1 - .35, K.z0, K.x1, K.z1, true);
  for (const x of [K.x0 + .2, (K.x0 + K.x1) / 2]) { C(M.wood, x, 0, K.z1 - .2, .12, 2.7, 6); colCirc(x, K.z1 - .2, .16, false); }
  B(M.mud, K.x0, 0, K.z0, K.x1, .05, K.z1); slabRoof(M, K.x0 - .6, K.x1 + .6, K.z0 - .5, 3.4, K.z1 + 1, 2.5);
  chembu(26, 2.2, [0, 1]); bharani(22.6, 1.4, [0, 1]); woodpile(31.4, 4.6, false, -1);
  flame(26, .6, 3.3); MAP.lamps.push([27, 2.3, 5]); cover({x0: K.x0, z0: K.z0, x1: K.x1, z1: K.z1, f: .4}); spot(29, 1, true);
  MAP.noTree.push({x0: K.x0 - 2, z0: K.z0 - 2, x1: K.x1 + 2, z1: K.z1 + 3});
  // cycle shed
  const CY = {x0: -37, x1: -23, z0: 3, z1: 7};
  for (const x of [CY.x0, (CY.x0 + CY.x1) / 2, CY.x1]) for (const z of [CY.z0, CY.z1]) { C(M.wood, x, 0, z, .1, 2.6, 6); colCirc(x, z, .14, false); }
  slabRoof(M, CY.x0 - .5, CY.x1 + .5, CY.z0 - .4, 2.9, CY.z1 + .6, 2.4);
  for (let i = 0; i < 9; i++) cycle(CY.x0 + 1.2 + i * 1.45, 5 + (i % 2) * .25);
  colBox(CY.x0 + .5, 4.4, CY.x1 - .5, 5.6, false); cover({x0: CY.x0, z0: CY.z0, x1: CY.x1, z1: CY.z1, f: .35, cr: true});
  spot(-34, 3.6, true); spot(-26, 6.6, true); MAP.noTree.push({x0: CY.x0 - 2, z0: CY.z0 - 2, x1: CY.x1 + 2, z1: CY.z1 + 2});
  // old teacher's quarters
  const q = smallHouse(-27, -8, 10, 7); MAP.lamps.push(q.lamp); flame(...q.lamp);
  // base: the big plavu (jackfruit tree)
  const JF = BASE;
  C(M.bark, JF.x, 0, JF.z, .7, 4.2, 9, .5);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, r = i ? 2.6 : 0; put(new THREE.IcosahedronGeometry(1, 1), i % 2 ? M.leaf : M.leaf2, JF.x + Math.cos(a) * r, 5.8 + srand() * 1.5 + (i ? 0 : 1.3), JF.z + Math.sin(a) * r, 0, 0, 0, 2.4, 1.7, 2.4); }
  for (let i = 0; i < 6; i++) { const a = srand() * 6.28; put(new THREE.SphereGeometry(.3, 7, 6), M.bstem, JF.x + Math.cos(a) * .72, 1.3 + srand() * 2.4, JF.z + Math.sin(a) * .72, 0, 0, 0, 1, 1.6, 1); }
  colCirc(JF.x, JF.z, .8, false); bench(JF.x + 4.5, JF.z + 1, false);
  // school bus, well, playground
  schoolBus(-24, 27); well(-10, 22); kotta(-16, 12, [1, 0]);
  goal(11, 25); goal(35, 25);
  hedge(-6, 30, -6, 35); hedge(-38, 15, -32, 15); grove(-34, 33, 2.6, 4); grove(36, 10, 2.2, 3); grove(-36, -20, 2.4, 4);
  for (const [x, z] of [[-12, 34], [16, -10]]) bigTree(x, z, {trunk: .5, h: 3, crown: 2.2, cy: 5.6, n: 8});
  lateriteWall(-40.2, -36, 40.2, -36); lateriteWall(-40.2, -36, -40.2, 38); lateriteWall(40.2, -36, 40.2, 38); lateriteWall(-40.2, 38, -3.2, 38); lateriteWall(3.2, 38, 40.2, 38);
  B(M.lat, -3.4, 0, 37.2, -2.4, 2.4, 38.8); B(M.lat, 2.4, 0, 37.2, 3.4, 2.4, 38.8); colBox(-3.4, 37.2, -2.4, 38.8); colBox(2.4, 37.2, 3.4, 38.8);
  B(M.darkwood, -3.4, 2.4, 37.6, 3.4, 2.7, 38.4);
  MAP.noTree.push({x0: 6, z0: 15, x1: 39, z1: 36});
  for (const [x, z] of [[-38, -34], [38, -34], [-38, 36], [38, 36], [-38, -2], [38, -8], [12, -14], [-16, 33], [6, 36], [18, 12]]) spot(x, z, true);
  MAP.ff = [[-34, 33, 4], [36, 10, 4], [-36, -20, 4], [2, 6, 7], [24, 25, 10], [-12, 34, 4]];
  return {
    yard: (x, z) => (x > 6 && x < 38 && z > 15 && z < 35) || (x > -36 && x < 10 && z > -17 && z < -6) || (Math.abs(x - 2) < 4 && z > -6 && z < 38),
    near: [[-30, -14], [-14, -15], [2, -15], [12, -20], [25, -22], [37, -26], [36, -2], [18, 2], [24, 10], [14, 18], [24, 30], [36, 32], [6, 30], [-4, 26], [-16, 24], [-32, 22], [-38, 10], [-20, 2], [-10, -4], [-2, 14], [-36, -30], [10, -33]],
  };
}

// =================== assemble ===================
let crownG = null, trunksG = null;
export function buildWorld(root, mapIdx, lowGfx) {
  if (!M) { M = makeMats(lowGfx); extraMats(M); }
  seed = 7 + mapIdx * 101;
  for (const a of [BOX, CIRC, COVER, SPOTS, SEATS, GATHER, SAFE, HIDES]) a.length = 0;
  Object.assign(MAP, {idx: mapIdx, floors: [], indoor: [], paddyX: null, ff: [], lamps: [], dusk0: 0, noTree: [], holes: [], shore: null, snd: []});
  flames.length = 0; bins.clear();
  const def = [mapTharavadu, mapKayal, mapUlsavam, mapSchool][mapIdx](root);
  // count position + gather + safe ring around the base
  Object.assign(COUNT_POS, {x: BASE.x, z: BASE.z - BASE.tr - .75, yaw: 0});
  for (let i = 0; i < 10; i++) { const a = Math.PI * 1.08 + i * .25, r = BASE.r + 2.6; GATHER.push({x: BASE.x + Math.cos(a) * r, z: BASE.z + Math.sin(a) * r * .8 - .6}); }
  for (let i = 0; i < 10; i++) { const a = -.4 + i * .42, r = BASE.tr + .9; SAFE.push({x: BASE.x + Math.cos(a) * r, z: BASE.z + Math.sin(a) * r}); }
  if (!SEATS.length) bench(BASE.x + 5, BASE.z, false);

  // paddy
  if (MAP.paddyX !== null) {
    const PX = MAP.paddyX;
    const water = new THREE.Mesh(new THREE.PlaneGeometry(260, 320), new THREE.MeshPhongMaterial({color: 0x4a5a2a, shininess: 30, specular: 0x664422}));
    water.rotation.x = -Math.PI / 2; water.position.set(PX + 130, .03, MAP.shore !== null ? 140 : 0); water.receiveShadow = true; root.add(water);
    const bund = new THREE.Mesh(new THREE.BoxGeometry(.9, .3, 80), M.mud); bund.position.set(PX - .2, .15, 1); bund.receiveShadow = true; root.add(bund);
    const tuft = (() => { const parts = []; for (let i = 0; i < 4; i++) { const g = new THREE.ConeGeometry(.05, 1, 3, 1, true); g.translate(0, .5, 0); g.rotateZ((i % 2 ? .25 : -.25)); g.rotateY(i * 1.6); parts.push(g.toNonIndexed()); } const g = mergeGeometries(parts); const p = g.attributes.position, cc = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const t = p.getY(i); cc.set([.25 + t * .35, .38 + t * .38, .1 + t * .08], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); return g; })();
    const tps = [], step = lowGfx ? .85 : .62, zmin = MAP.shore !== null ? MAP.shore + .5 : -35.6;
    for (let x = PX + .8; x < 39.8; x += step) for (let z = zmin; z < 37.8; z += step) tps.push([x + (srand() - .5) * .2, z + (srand() - .5) * .2, .85 + srand() * .35]);
    for (let x = 40.5; x < 70; x += step * 1.7) for (let z = Math.max(zmin, -60); z < 60; z += step * 1.7) tps.push([x + (srand() - .5) * .4, z + (srand() - .5) * .4, .8 + srand() * .4]);
    const paddy = new THREE.InstancedMesh(tuft, new THREE.MeshLambertMaterial({vertexColors: true}), tps.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), cc = new THREE.Color();
    tps.forEach(([x, z, h], i) => { e.set(0, srand() * 6, 0); q.setFromEuler(e); m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(1, h, 1)); paddy.setMatrixAt(i, m); paddy.setColorAt(i, cc.setHSL(.2 + srand() * .04, .5, .5 + srand() * .15)); });
    paddy.receiveShadow = true; root.add(paddy);
    const stream = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 320), M.water); stream.rotation.x = -Math.PI / 2; stream.position.set(40.6, .06, 0); root.add(stream);
    cover({x0: PX, z0: -40, x1: 45, z1: 40, f: .3, cr: true});
    for (const [x, z] of [[29, -12], [34, 12], [30, 26], [36, -27], [37.5, 0], [28, 6], [31, -30], [36, 32]]) if (MAP.shore === null || z > MAP.shore + 2) SPOTS.push({x, z, cr: true, paddy: true});
  }

  // coconut palms (near ones collide; far ones are skyline)
  if (!crownG) { crownG = makeCrownGeo(M); trunksG = [trunkGeo(1.1), trunkGeo(2.2), trunkGeo(.4)]; }
  const blocked = (x, z, r) => BOX.some(b => x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) || CIRC.some(c => Math.hypot(x - c.x, z - c.z) < c.r + r) || MAP.noTree.some(b => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) || Math.hypot(x - BASE.x, z - BASE.z) < BASE.r + 3 || heightAt(x, z) > 0;
  const near = def.near.filter(([x, z]) => !blocked(x, z, 1.2) && !(MAP.paddyX !== null && x > MAP.paddyX - 1));
  const farP = [];
  for (let i = 0; i < (lowGfx ? 90 : 170); i++) {
    const a = srand() * 6.28, r = 46 + srand() * 90; let x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (MAP.shore !== null && z < -24) { z = -95 - srand() * 60; x = (srand() - .5) * 360; }
    else if (MAP.paddyX !== null && x > 40 && Math.abs(z) < 70 && srand() < .8) { z = (srand() < .5 ? -1 : 1) * (58 + srand() * 6); x = 45 + srand() * 120; }
    farP.push([x, z]);
  }
  if (MAP.shore !== null) for (let x = -38; x < 26; x += 4 + srand() * 4) if (!blocked(x, -18.4, .4) && Math.abs(x - 10) > 3) near.push([x, -18.4]);
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler();
  const mkPalms = (list, cast, lean) => {
    const per = trunksG.map(() => []); list.forEach((p, i) => per[i % trunksG.length].push(p));
    per.forEach((ps, ti) => {
      if (!ps.length) return;
      const tm = new THREE.InstancedMesh(trunksG[ti].g, M.trunk, ps.length), cm = new THREE.InstancedMesh(crownG.crown, M.frond, ps.length), nm = new THREE.InstancedMesh(crownG.nuts, M.bstem, ps.length);
      ps.forEach(([x, z], i) => {
        const s = .85 + srand() * .45, ry = lean && z < -17 ? Math.PI / 2 + (srand() - .5) * .6 : srand() * 6.28; e4.set(0, ry, 0); q4.setFromEuler(e4);
        m4.compose(new THREE.Vector3(x, 0, z), q4, new THREE.Vector3(s, s, s)); tm.setMatrixAt(i, m4);
        const top = trunksG[ti].top.clone().multiplyScalar(s).applyQuaternion(q4).add(new THREE.Vector3(x, 0, z));
        e4.set(0, srand() * 6.28, 0); q4.setFromEuler(e4); m4.compose(top, q4, new THREE.Vector3(s, s, s)); cm.setMatrixAt(i, m4); nm.setMatrixAt(i, m4);
        if (cast) colCirc(x, z, .32, false);
      });
      for (const mm of [tm, cm, nm]) { mm.castShadow = cast; mm.receiveShadow = cast; root.add(mm); }
    });
  };
  mkPalms(near, true, MAP.shore !== null); mkPalms(farP, false, false);

  // merge static geometry
  for (const [mat, list] of bins) {
    const g = mergeGeometries(list); const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = !(mat === M.floor || mat === M.stone || mat === M.mud || mat === M.water || mat === M.net);
    mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); root.add(mesh);
  }
  bins.clear();

  // ground
  const S = 240, N = 120;
  const gg = new THREE.PlaneGeometry(S, S, N, N); gg.rotateX(-Math.PI / 2);
  const gp = gg.attributes.position, col = new Float32Array(gp.count * 3), c = new THREE.Color(), c2 = new THREE.Color();
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i), n = fbm(x * .08, z * .08), n2 = fbm(x * .4 + 9, z * .4);
    if (def.sand || def.yard(x, z)) c.setRGB(.62, .44, .3).lerp(c2.setRGB(.55, .36, .23), n2);
    else { c.setRGB(.34, .42, .16).lerp(c2.setRGB(.5, .45, .22), n * .9); c.lerp(c2.setRGB(.25, .33, .12), n2 * .4); }
    if (MAP.paddyX !== null && x > MAP.paddyX - .5) c.setRGB(.3, .3, .18);
    if (Math.abs(x) > 42 || z < -38 || z > 40) c.lerp(c2.setRGB(.28, .32, .14), .6);
    col.set([c.r, c.g, c.b], i * 3);
    for (const [a0, b0, a1, b1] of MAP.holes) if (x > a0 - .1 && x < a1 + .1 && z > b0 - .1 && z < b1 + .1) gp.setY(i, -1.2);
    if (def.sink && def.sink(x, z)) gp.setY(i, -1.5);
  }
  gg.setAttribute('color', new THREE.BufferAttribute(col, 3)); gg.computeVertexNormals();
  const ground = new THREE.Mesh(gg, new THREE.MeshLambertMaterial({vertexColors: true}));
  ground.receiveShadow = true; ground.matrixAutoUpdate = false; root.add(ground);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshLambertMaterial({color: 0x34401c})); far.rotation.x = -Math.PI / 2; far.position.y = MAP.shore !== null ? -1.6 : -.08; root.add(far);
  const hillM = new THREE.MeshLambertMaterial({color: 0x3b3550});
  for (let i = 0; i < 9; i++) { const a = -1.2 + i * .35 + srand() * .2, r = 330 + srand() * 60; const h = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6, 0, 6.28, 0, Math.PI / 2), hillM); h.position.set(Math.cos(a) * r, -2, -Math.abs(Math.sin(a) * r) - 40); h.scale.set(60 + srand() * 50, 22 + srand() * 26, 40); root.add(h); }

  // flames
  const fl = [];
  const fg = new THREE.ConeGeometry(.045, .16, 6);
  for (const [x, y, z] of flames) { const f = new THREE.Mesh(fg, M.flame); f.position.set(x, y, z); root.add(f); fl.push(f); }
  return {flames: fl, lampPos: MAP.lamps.map(p => new THREE.Vector3(...p)), mats: M};
}
