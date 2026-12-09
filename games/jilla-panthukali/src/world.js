// The ground: a Kerala sevens-style football ground at golden hour.
// Goal line is z = 0, the goal mouth spans x in [-3.66, 3.66] and y in [0, 2.44], net goes back to z = -2.
// The penalty spot is at z = 11 and the camera sits behind it looking towards -z.
import * as THREE from 'three';
import {DISTRICTS} from './districts.js';

export const GW = 3.66, GH = 2.44, ND = 2.0, PR = 0.06;
const FONT = '"Baloo Chettan 2", system-ui, sans-serif';
const rnd = (a, b) => a + Math.random() * (b - a);

function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t;
}

function sky(scene) {
  const g = new THREE.SphereGeometry(400, 32, 16);
  const m = new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, fog: false, uniforms: {sun: {value: new THREE.Vector3(-0.55, 0.06, -0.83).normalize()}},
    vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 sun; varying vec3 vp;
      void main(){ float h = vp.y;
        vec3 top = vec3(0.16,0.12,0.36), mid = vec3(0.93,0.47,0.36), hor = vec3(1.0,0.74,0.42);
        vec3 c = mix(hor, mid, smoothstep(0.0,0.12,h)); c = mix(c, top, smoothstep(0.1,0.6,h));
        float s = max(dot(vp, sun), 0.0); c += vec3(1.0,0.6,0.3) * pow(s, 18.0) * 0.6 + vec3(1.0,0.85,0.6) * pow(s, 600.0) * 2.0;
        if (h < 0.0) c = mix(hor, vec3(0.3,0.18,0.2), smoothstep(0.0,-0.2,h));
        gl_FragColor = vec4(c,1.0); }`});
  scene.add(new THREE.Mesh(g, m));
}

function hills(scene) {
  const mat = new THREE.MeshLambertMaterial({color: 0x2c3b2a, flatShading: true});
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rnd(-.1, .1), r = rnd(150, 210);
    const h = rnd(18, 48); const m = new THREE.Mesh(new THREE.ConeGeometry(rnd(30, 60), h, 6), mat);
    m.position.set(Math.cos(a) * r, h / 2 - 4, Math.sin(a) * r); m.rotation.y = rnd(0, 3); scene.add(m);
  }
}

function ground(scene) {
  // laterite surround
  const red = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshLambertMaterial({map: canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#9c4a2c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rnd(90, 190)|0},${rnd(40, 80)|0},${rnd(20, 50)|0},${rnd(.1, .4)})`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 4), rnd(1, 4)); }
  }, [60, 60])}));
  red.rotation.x = -Math.PI / 2; red.position.y = -0.01; red.receiveShadow = true; scene.add(red);
  // pitch: 44 wide, from z=-3 to z=40, mown stripes and the box lines
  const PW = 44, PL = 46, z0 = -3;
  const tex = canvasTex(1024, 1070, (g, w, h) => {
    const sx = w / PW, sz = h / PL, X = x => (x + PW / 2) * sx, Z = z => (z - z0) * sz;
    for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#3f8a35' : '#4a9a3c'; g.fillRect(0, Z(i * 4 - 1), w, 4 * sz + 1); }
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rnd(20, 90)|0},${rnd(90, 150)|0},${rnd(20, 60)|0},.25)`; g.fillRect(rnd(0, w), rnd(0, h), 1.5, rnd(2, 5)); }
    // worn patch in front of goal and on the spot: bare earth shows through
    const wear = (x, z, r) => { const gr = g.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), r * sx); gr.addColorStop(0, 'rgba(150,95,55,.75)'); gr.addColorStop(1, 'rgba(150,95,55,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); };
    wear(0, 0.8, 3.2); wear(0, 11, 1.4);
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 0.12 * sx; g.lineCap = 'round';
    const L = (x1, z1, x2, z2) => { g.beginPath(); g.moveTo(X(x1), Z(z1)); g.lineTo(X(x2), Z(z2)); g.stroke(); };
    L(-PW / 2 + 1, 0, PW / 2 - 1, 0);
    L(-9.16, 0, -9.16, 5.5); L(9.16, 0, 9.16, 5.5); L(-9.16, 5.5, 9.16, 5.5);
    L(-20.16, 0, -20.16, 16.5); L(20.16, 0, 20.16, 16.5); L(-20.16, 16.5, 20.16, 16.5);
    g.beginPath(); g.arc(X(0), Z(11), 9.15 * sx, Math.PI * 0.205, Math.PI * 0.795); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(X(0), Z(11), 0.1 * sx, 0, 7); g.fill();
  });
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(PW, PL), new THREE.MeshLambertMaterial({map: tex}));
  pitch.rotation.x = -Math.PI / 2; pitch.position.set(0, 0, z0 + PL / 2); pitch.receiveShadow = true; scene.add(pitch);
}

export function makeGoal(scene) {
  const white = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.35, metalness: 0.1});
  const g = new THREE.Group();
  const post = new THREE.CylinderGeometry(PR, PR, GH + PR, 12);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(post, white); p.position.set(s * (GW + PR), (GH + PR) / 2, 0); p.castShadow = true; g.add(p); }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(PR, PR, 2 * (GW + PR) + PR * 2, 12), white); bar.rotation.z = Math.PI / 2; bar.position.set(0, GH + PR, 0); bar.castShadow = true; g.add(bar);
  // back frame
  const thin = new THREE.MeshStandardMaterial({color: 0xdddddd, roughness: 0.6});
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, Math.hypot(ND, GH), 6), thin); b.position.set(s * (GW + PR), GH / 2, -ND / 2); b.rotation.x = -Math.atan2(ND, GH); g.add(b);
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, ND, 6), thin); f.rotation.x = Math.PI / 2; f.position.set(s * (GW + PR), 0.03, -ND / 2); g.add(f);
  }
  // net: back net is a deformable line grid, sides and roof are fixed
  const netMat = new THREE.LineBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.55});
  const NX = 36, NY = 14; const pos = [], idx = [];
  // back net slopes from the crossbar (z=0) down to the ground at z=-ND
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const x = -GW + (2 * GW * i) / NX, y = GH * (j / NY); pos.push(x, y, -ND * (1 - j / NY)); }
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const k = j * (NX + 1) + i; if (i < NX) idx.push(k, k + 1); if (j < NY) idx.push(k, k + NX + 1); }
  const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ng.setIndex(idx);
  const back = new THREE.LineSegments(ng, netMat); g.add(back);
  const base = Float32Array.from(pos);
  const side = (sx) => { const p = [], ii = []; const NZ = 8; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NZ; i++) { const t = i / NZ; const ytop = GH * (j / NY); const zb = -ND * (1 - j / NY); p.push(sx, ytop * 1, zb * t); }
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NZ; i++) { const k = j * (NZ + 1) + i; if (i < NZ) ii.push(k, k + 1); if (j < NY) ii.push(k, k + NZ + 1); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); sg.setIndex(ii); g.add(new THREE.LineSegments(sg, netMat)); };
  side(-GW - PR); side(GW + PR);
  scene.add(g);
  // bulge the back net around (x, y), strength s (metres)
  const bulge = {x: 0, y: 1, s: 0};
  function updateNet(dt) {
    bulge.s *= Math.pow(0.04, dt);
    const a = ng.attributes.position.array;
    for (let k = 0; k < a.length; k += 3) { const dx = base[k] - bulge.x, dy = base[k + 1] - bulge.y; const f = Math.exp(-(dx * dx + dy * dy) / 1.2); const y01 = base[k + 1] / GH; a[k + 2] = base[k + 2] - bulge.s * f * (1 - Math.abs(y01 - 0.5) * 0.6); }
    ng.attributes.position.needsUpdate = true;
  }
  return {group: g, hitNet(x, y, s) { bulge.x = x; bulge.y = y; bulge.s = s; }, updateNet};
}

function palm(scene, x, z, h, lean) {
  const g = new THREE.Group(); const trunkM = new THREE.MeshLambertMaterial({color: 0x7a6248}); const leafM = new THREE.MeshLambertMaterial({color: 0x3f7a2c, side: THREE.DoubleSide});
  const segs = 7; let px = 0, py = 0; const dir = rnd(0, Math.PI * 2);
  for (let i = 0; i < segs; i++) {
    const t = i / segs, l = h / segs; const bend = lean * t * t;
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.16 - t * 0.05, 0.19 - t * 0.05, l * 1.05, 6), trunkM);
    const nx = px + Math.cos(dir) * bend * 0.35, ny = py + l;
    s.position.set((px + nx) / 2 * 1, py + l / 2, 0); s.rotation.z = -Math.atan2(nx - px, l); g.add(s); px = nx; py = ny;
  }
  // fronds: long drooping strips
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rnd(-.2, .2); const L = rnd(2.6, 3.4);
    const geo = new THREE.PlaneGeometry(L, 0.55, 6, 1); const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) { const u = (p.getX(k) + L / 2) / L; p.setY(k, p.getY(k) * (1 - u * 0.7)); p.setZ(k, -u * u * 1.4); }
    geo.computeVertexNormals(); const f = new THREE.Mesh(geo, leafM);
    f.position.set(px, py, 0); f.rotation.order = 'YXZ'; f.rotation.y = a; f.rotation.x = -Math.PI / 2 + 0.35; f.translateX(L / 2 - 0.1); g.add(f);
  }
  const nutM = new THREE.MeshLambertMaterial({color: 0x6b7a22});
  for (let i = 0; i < 5; i++) { const n = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), nutM); n.position.set(px + rnd(-.22, .22), py - 0.2 - rnd(0, .15), rnd(-.22, .22)); g.add(n); }
  g.position.set(x, 0, z); g.rotation.y = rnd(0, Math.PI * 2); g.traverse(o => { if (o.isMesh) o.castShadow = false; }); scene.add(g);
}

function boards(scene) {
  // advertising boards behind the goal and along the sides
  const tex = canvasTex(2048, 128, (g, w, h) => {
    g.fillStyle = '#16091c'; g.fillRect(0, 0, w, h);
    const items = [['FrameDrop Interactive', '#ffc35c'], ['ജില്ലാ പന്തുകളി', '#ffffff'], ['JILLA PANTHUKALI', '#ff7a2e'], ['play.framedropinteractive.in', '#9fe7b8']];
    let x = 30; g.textBaseline = 'middle';
    for (let r = 0; r < 3; r++) for (const [t, c] of items) { g.font = `800 64px ${FONT}`; g.fillStyle = c; g.fillText(t, x, h / 2 + 4); x += g.measureText(t).width + 70; g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x - 40, 30, 6, 68); }
  }, [1, 1]);
  tex.wrapS = THREE.RepeatWrapping;
  const mat = new THREE.MeshBasicMaterial({map: tex});
  const mk = (w, x, z, ry) => { const t = tex.clone(); t.needsUpdate = true; t.repeat.set(w / 30, 1); const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.9, 0.12), [new THREE.MeshLambertMaterial({color: 0x222222}), new THREE.MeshLambertMaterial({color: 0x222222}), new THREE.MeshLambertMaterial({color: 0x222222}), new THREE.MeshLambertMaterial({color: 0x222222}), new THREE.MeshBasicMaterial({map: t}), new THREE.MeshLambertMaterial({color: 0x222222})]); m.position.set(x, 0.45, z); m.rotation.y = ry; scene.add(m); return t; };
  return [mk(34, 0, -4.2, 0), mk(30, -17.5, 12, Math.PI / 2), mk(30, 17.5, 12, -Math.PI / 2)];
}

function banner(scene) {
  const tex = canvasTex(1024, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#c4161c'); gr.addColorStop(1, '#8a0d12'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffd45a'; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = '#ffe9a8'; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = 112; do { g.font = `800 ${fs}px ${FONT}`; fs -= 4; } while (g.measureText('ജില്ലാ പന്തുകളി 2026').width > w - 70); g.fillText('ജില്ലാ പന്തുകളി 2026', w / 2, h / 2 - 18);
    g.font = `700 40px ${FONT}`; g.fillStyle = '#ffffff'; g.fillText('അഖില കേരള പെനാൽറ്റി ഷൂട്ടൗട്ട്', w / 2, h / 2 + 68);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(12, 3), new THREE.MeshBasicMaterial({map: tex, side: THREE.DoubleSide}));
  m.position.set(0, 9.4, -12.2); scene.add(m);
  const poleM = new THREE.MeshLambertMaterial({color: 0x8a6a3a});
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 11, 6), poleM); p.position.set(s * 6.1, 5.5, -12.25); scene.add(p); }
}

// bamboo gallery with a crowd; returns the crowd so it can cheer
function gallery(scene) {
  const bam = new THREE.MeshLambertMaterial({color: 0xb59a5a});
  const plank = new THREE.MeshLambertMaterial({color: 0x7c5a36});
  const roofM = new THREE.MeshLambertMaterial({color: 0x8d8f94, side: THREE.DoubleSide});
  const people = [];
  const cols = DISTRICTS.flatMap(d => [d.c1, d.c2]).concat(['#ffffff', '#f4f1e8', '#2b2b2b', '#e8d9b0', '#ffffff']);
  // stands: [cx, cz, width, rotY]
  const stands = [[0, -8.4, 32, 0], [-21.5, 10, 26, Math.PI / 2], [21.5, 10, 26, -Math.PI / 2]];
  const bodyG = new THREE.BoxGeometry(0.42, 0.62, 0.3), headG = new THREE.SphereGeometry(0.15, 8, 6);
  let total = 0; for (const s of stands) total += Math.floor(s[2] / 0.55) * 5;
  const bodies = new THREE.InstancedMesh(bodyG, new THREE.MeshLambertMaterial(), total);
  const heads = new THREE.InstancedMesh(headG, new THREE.MeshLambertMaterial(), total);
  const skin = ['#8d5a3b', '#a8714a', '#6e4329', '#c08a5e', '#7b4a2e'].map(c => new THREE.Color(c));
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
  let n = 0;
  for (const [cx, cz, w, ry] of stands) {
    const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = ry; scene.add(g);
    for (let r = 0; r < 5; r++) { // tiers
      const step = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, 0.9), plank); step.position.set(0, 0.6 + r * 0.55, -r * 0.85); g.add(step);
    }
    for (let x = -w / 2; x <= w / 2 + 0.01; x += 2.2) for (const z of [0.4, -4.0]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, z > 0 ? 4.6 : 5.8, 5), bam); p.position.set(x, z > 0 ? 2.3 : 2.9, z); g.add(p); }
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(w + 1, 5.2), roofM); roof.position.set(0, 5.3, -1.8); roof.rotation.x = -Math.PI / 2 + 0.25; g.add(roof);
    g.updateMatrixWorld(true);
    const per = Math.floor(w / 0.55);
    for (let r = 0; r < 5; r++) for (let i = 0; i < per; i++) {
      if (Math.random() < 0.12) continue;
      const lx = -w / 2 + 0.3 + i * 0.55 + rnd(-.08, .08), ly = 0.66 + r * 0.55 + 0.31, lz = -r * 0.85 - 0.05;
      V.set(lx, ly, lz).applyMatrix4(g.matrixWorld);
      const p = {x: V.x, y: V.y, z: V.z, ph: rnd(0, 7), amp: rnd(0.6, 1.2), ry};
      people.push(p);
      bodies.setColorAt(n, new THREE.Color(cols[(Math.random() * cols.length) | 0]));
      heads.setColorAt(n, skin[(Math.random() * skin.length) | 0]);
      n++;
    }
  }
  bodies.count = heads.count = n; bodies.castShadow = false;
  scene.add(bodies, heads);
  // little flags held up in the crowd
  const flags = [];
  for (let i = 0; i < 26; i++) {
    const d = DISTRICTS[i % 14]; const p = people[(Math.random() * people.length) | 0]; if (!p) break;
    const fm = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5), new THREE.MeshLambertMaterial({map: canvasTex(64, 40, (g) => { g.fillStyle = d.c1; g.fillRect(0, 0, 64, 40); g.fillStyle = d.c2; g.fillRect(0, 16, 64, 8); }), side: THREE.DoubleSide}));
    fm.position.set(p.x, p.y + 1.0, p.z); fm.rotation.y = p.ry; scene.add(fm); flags.push({m: fm, p, ph: rnd(0, 7)});
  }
  let cheer = 0;
  function update(t, dt) {
    cheer = Math.max(0, cheer - dt * 0.35);
    for (let i = 0; i < n; i++) {
      const p = people[i]; const j = cheer > 0 ? Math.abs(Math.sin(t * 9 + p.ph)) * 0.35 * Math.min(1, cheer) * p.amp : Math.sin(t * 1.6 + p.ph) * 0.02;
      Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.ry);
      V.set(p.x, p.y + j, p.z); M.compose(V, Q, S); bodies.setMatrixAt(i, M);
      V.set(p.x, p.y + j + 0.46, p.z); M.compose(V, Q, S); heads.setMatrixAt(i, M);
    }
    bodies.instanceMatrix.needsUpdate = true; heads.instanceMatrix.needsUpdate = true;
    for (const f of flags) { const j = cheer > 0 ? Math.abs(Math.sin(t * 9 + f.p.ph)) * 0.35 * Math.min(1, cheer) : 0; f.m.position.y = f.p.y + 1.0 + j; f.m.rotation.z = Math.sin(t * (cheer > 0 ? 10 : 2) + f.ph) * 0.25; }
  }
  return {update, cheer(v = 2.5) { cheer = v; }};
}

// strings of triangle buntings (thoranam) across the ground, in district colours
function buntings(scene) {
  const lines = [[-17, -8, 17, -8, 7.2], [-21, -6, -21, 26, 6.4], [21, -6, 21, 26, 6.4], [-17, -9.5, 17, -9.5, 8.4]];
  const lineM = new THREE.LineBasicMaterial({color: 0x333333});
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.16, 0, 0, 0.16, 0, 0, 0, -0.38, 0], 3)); tri.computeVertexNormals();
  const cols = DISTRICTS.flatMap(d => [d.c1, d.c2]);
  const flags = [];
  for (const [x1, z1, x2, z2, h] of lines) {
    const N = Math.floor(Math.hypot(x2 - x1, z2 - z1) / 0.5); const pts = [];
    for (let i = 0; i <= N; i++) { const t = i / N; const sag = Math.sin(t * Math.PI) * 1.1; pts.push(new THREE.Vector3(x1 + (x2 - x1) * t, h - sag, z1 + (z2 - z1) * t)); }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineM));
    const ry = Math.atan2(-(z2 - z1), x2 - x1);
    for (let i = 1; i < N; i++) { const f = new THREE.Mesh(tri, new THREE.MeshBasicMaterial({color: cols[i % cols.length], side: THREE.DoubleSide})); f.position.copy(pts[i]); f.rotation.y = ry; scene.add(f); flags.push(f); }
  }
  return t => { for (let i = 0; i < flags.length; i++) flags[i].rotation.x = Math.sin(t * 2.2 + i * 0.7) * 0.35; };
}

function floodlights(scene) {
  const poleM = new THREE.MeshLambertMaterial({color: 0x555a60}); const lampM = new THREE.MeshBasicMaterial({color: 0xfff1c8});
  for (const [x, z] of [[-19, -6], [19, -6], [-19, 30], [19, 30]]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 16, 6), poleM); p.position.set(x, 8, z); scene.add(p);
    const head = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 0.3), lampM); head.position.set(x, 16.2, z); head.lookAt(0, 0, 10); scene.add(head);
  }
}

// a simple low-poly footballer; jersey colours, shirt number on the back
export function makePlayer({c1, c2, num = '10', label = '', keeper = false, skin = '#8d5a3b'}) {
  const g = new THREE.Group();
  const jersey = new THREE.MeshLambertMaterial({color: c1}), shorts = new THREE.MeshLambertMaterial({color: keeper ? '#1b1b22' : c2}), sk = new THREE.MeshLambertMaterial({color: skin});
  const sock = new THREE.MeshLambertMaterial({color: keeper ? c2 : c1}), boot = new THREE.MeshLambertMaterial({color: '#111'}), hair = new THREE.MeshLambertMaterial({color: '#1a1210'});
  const back = canvasTex(128, 128, (x, w, h) => { x.fillStyle = c1; x.fillRect(0, 0, w, h); x.fillStyle = c2; x.textAlign = 'center'; x.font = `800 64px ${FONT}`; x.fillText(num, w / 2, 92); x.font = `800 20px ${FONT}`; x.fillText(label, w / 2, 30); });
  const torsoMats = [jersey, jersey, jersey, jersey, new THREE.MeshLambertMaterial({map: back}), jersey];
  const hips = new THREE.Group(); hips.position.y = 0.95; g.add(hips);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.26), torsoMats); torso.position.y = 0.36; hips.add(torso);
  const sh = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.22, 0.27), shorts); sh.position.y = 0.0; hips.add(sh);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), sk); head.position.y = 0.84; hips.add(head);
  const hr = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), hair); hr.position.y = 0.86; hr.rotation.x = 0.2; hips.add(hr);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 6), sk); neck.position.y = 0.71; hips.add(neck);
  const limb = (len, w, m1, m2, endM) => { const piv = new THREE.Group(); const a = new THREE.Mesh(new THREE.BoxGeometry(w, len * 0.55, w), m1); a.position.y = -len * 0.27; piv.add(a); const b = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, len * 0.45, w * 0.9), m2); b.position.y = -len * 0.77; piv.add(b); if (endM) { const e = new THREE.Mesh(new THREE.BoxGeometry(w * 1.25, w * 0.8, keeper && endM !== boot ? w * 1.2 : w * 2.2), endM); e.position.set(0, -len, endM === boot ? 0.06 : 0); piv.add(e); } return piv; };
  const legL = limb(0.9, 0.15, shorts, sock, boot), legR = limb(0.9, 0.15, shorts, sock, boot);
  legL.position.set(-0.12, -0.02, 0); legR.position.set(0.12, -0.02, 0); hips.add(legL, legR);
  const glove = keeper ? new THREE.MeshLambertMaterial({color: '#f5e23a'}) : sk;
  const armL = limb(0.68, 0.11, jersey, sk, glove), armR = limb(0.68, 0.11, jersey, sk, glove);
  armL.position.set(-0.3, 0.6, 0); armR.position.set(0.3, 0.6, 0); hips.add(armL, armR);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return {g, hips, legL, legR, armL, armR, torso};
}

export function buildWorld(scene) {
  scene.fog = new THREE.Fog(0xd88a62, 60, 260);
  sky(scene); hills(scene); ground(scene);
  const hemi = new THREE.HemisphereLight(0xffd7b0, 0x3a4a2a, 1.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffc48a, 2.3); sun.position.set(-30, 22, -40); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); const sc = sun.shadow.camera; sc.left = -14; sc.right = 14; sc.top = 16; sc.bottom = -6; sc.near = 10; sc.far = 110; sun.shadow.bias = -0.0005; sun.target.position.set(0, 0, 6);
  scene.add(sun, sun.target);
  scene.add(new THREE.AmbientLight(0x6a4a7a, 0.35));
  const goal = makeGoal(scene);
  boards(scene); banner(scene); floodlights(scene);
  const crowd = gallery(scene); const bunt = buntings(scene);
  // coconut palms all around, thicker behind the galleries
  for (let i = 0; i < 46; i++) {
    const a = rnd(0, Math.PI * 2), r = rnd(30, 70); const x = Math.cos(a) * r, z = Math.sin(a) * r + 8;
    palm(scene, x, z, rnd(9, 15), rnd(1, 3.5));
  }
  for (let i = 0; i < 12; i++) palm(scene, rnd(-26, 26), rnd(-16, -13), rnd(10, 15), rnd(1, 3));
  return {goal, crowd, update(t, dt) { crowd.update(t, dt); bunt(t); goal.updateNet(dt); }};
}
