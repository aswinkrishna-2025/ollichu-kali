// Movement, line of sight, navigation and the host-side game rules (incl. bots).
import {BOX, CIRC, COVER, SPOTS, BOUNDS, BASE, COUNT_POS, SEATS, GATHER, SAFE, HIDES, inPaddy} from './world.js';

export const PR = .34;
export const SPEED = {run: 6.0, walk: 3.6, crouch: 2.1, bot: 5.4, seekBot: 5.6};
export const COUNT_T = 20, END_T = 9;
const hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const BOTN = ['Unni', 'Appu', 'Kuttan', 'Minnu', 'Ammu', 'Kichu', 'Pachu', 'Chinnu', 'Manu', 'Tinku', 'Achu', 'Keerthi', 'Sona', 'Biju'];

export function collide(p) { // push circle p {x,z} out of colliders
  for (let it = 0; it < 2; it++) {
    for (const b of BOX) {
      const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 < PR * PR) {
        if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (PR - d) / d; p.x += dx * k; p.z += dz * k; }
        else { const l = p.x - b.x0, r = b.x1 - p.x, u = p.z - b.z0, w = b.z1 - p.z, m = Math.min(l, r, u, w); if (m === l) p.x = b.x0 - PR; else if (m === r) p.x = b.x1 + PR; else if (m === u) p.z = b.z0 - PR; else p.z = b.z1 + PR; }
      }
    }
    for (const c of CIRC) { const dx = p.x - c.x, dz = p.z - c.z, d = hyp(dx, dz), m = c.r + PR; if (d < m && d > 1e-6) { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; } }
  }
  p.x = clamp(p.x, BOUNDS.x0, BOUNDS.x1); p.z = clamp(p.z, BOUNDS.z0, BOUNDS.z1);
}

function segBox(ax, az, bx, bz, b) { // slab test, returns t of entry or -1
  let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az;
  for (const [p, d, lo, hi] of [[ax, dx, b.x0, b.x1], [az, dz, b.z0, b.z1]]) {
    if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return -1; continue; }
    let u0 = (lo - p) / d, u1 = (hi - p) / d; if (u0 > u1) [u0, u1] = [u1, u0];
    t0 = Math.max(t0, u0); t1 = Math.min(t1, u1); if (t0 > t1) return -1;
  }
  return t0;
}
export function losClear(ax, az, bx, bz) {
  for (const b of BOX) if (b.op && segBox(ax, az, bx, bz, b) >= 0) return false;
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
  for (const c of CIRC) { if (!c.op) continue; const t = clamp(((c.x - ax) * dx + (c.z - az) * dz) / L2, 0, 1); if (hyp(ax + dx * t - c.x, az + dz * t - c.z) < c.r * .92) return false; }
  return true;
}
export function rayHit(ax, az, bx, bz) { // nearest opaque box hit fraction (for camera)
  let best = 1; for (const b of BOX) { if (!b.op) continue; const t = segBox(ax, az, bx, bz, b); if (t >= 0 && t < best) best = t; } return best;
}
export function coverAt(x, z, cr) {
  let f = 1;
  for (const c of COVER) {
    if (c.cr && !cr) continue;
    const inside = c.r ? hyp(x - c.x, z - c.z) < c.r : (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1 && !(c.ex && x > c.ex.x0 && x < c.ex.x1 && z > c.ex.z0 && z < c.ex.z1));
    if (inside) f = Math.min(f, c.f);
  }
  return f;
}
export function viewRange(h, dark) {
  let R = 15.5 * (1 - .38 * dark);
  if (h.cr) R *= .62; else if (h.run) R *= 1.2;
  return R * coverAt(h.x, h.z, h.cr);
}
// can seeker s see hider h? returns 0 or a spot-fill rate (per second)
export function seeRate(s, h, dark) {
  if (h.hid >= 0) return 0;
  const dx = h.x - s.x, dz = h.z - s.z, d = hyp(dx, dz), R = viewRange(h, dark);
  if (d > R) return 0;
  if (d > 1.8) { const fx = Math.sin(s.ly), fz = Math.cos(s.ly); if ((dx * fx + dz * fz) / d < Math.cos(1.0)) return 0; }
  if (!losClear(s.x, s.z, h.x, h.z)) return 0;
  return 1 / (.3 + 1.25 * d / Math.max(R, 1));
}

// ---------------- navigation grid + A* ----------------
const CS = .5; let GX0, GZ0, GW, GH, gScore, came, stamp, stampN = 0;
let grid = null;
export function resetNav() { grid = null; }
function buildGrid() {
  GX0 = BOUNDS.x0 - .1; GZ0 = BOUNDS.z0 - .1; GW = Math.ceil((BOUNDS.x1 - GX0) / CS) + 1; GH = Math.ceil((BOUNDS.z1 - GZ0) / CS) + 1;
  gScore = new Float32Array(GW * GH); came = new Int32Array(GW * GH); stamp = new Uint32Array(GW * GH);
  grid = new Uint8Array(GW * GH); const r = PR + .08;
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = GX0 + i * CS, z = GZ0 + j * CS; let bl = 0;
    for (const b of BOX) if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) { bl = 1; break; }
    if (!bl) for (const c of CIRC) if (hyp(x - c.x, z - c.z) < c.r + r) { bl = 1; break; }
    grid[j * GW + i] = bl;
  }
}
const cell = (x, z) => [clamp(Math.round((x - GX0) / CS), 0, GW - 1), clamp(Math.round((z - GZ0) / CS), 0, GH - 1)];
function nearestFree(i, j) {
  if (!grid[j * GW + i]) return [i, j];
  for (let r = 1; r < 8; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < GW && b < GH && !grid[b * GW + a]) return [a, b]; }
  return [i, j];
}
function lineFree(i0, j0, i1, j1) {
  const n = Math.max(Math.abs(i1 - i0), Math.abs(j1 - j0)) * 2 + 1;
  for (let k = 0; k <= n; k++) { const i = Math.round(i0 + (i1 - i0) * k / n), j = Math.round(j0 + (j1 - j0) * k / n); if (grid[j * GW + i]) return false; }
  return true;
}
export function findPath(x0, z0, x1, z1) {
  if (!grid) buildGrid();
  let [si, sj] = nearestFree(...cell(x0, z0)), [ti, tj] = nearestFree(...cell(x1, z1));
  stampN++; const S = sj * GW + si, T = tj * GW + ti;
  const heap = [], push = (k, f) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const H = k => { const i = k % GW, j = (k / GW) | 0, dx = Math.abs(i - ti), dy = Math.abs(j - tj); return Math.max(dx, dy) + .414 * Math.min(dx, dy); };
  stamp[S] = stampN; gScore[S] = 0; came[S] = -1; push(S, H(S));
  let found = false, iter = 0;
  while (heap.length && iter++ < 30000) {
    const [, k] = pop(); if (k === T) { found = true; break; }
    const i = k % GW, j = (k / GW) | 0, g = gScore[k];
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= GW || b >= GH) continue;
      const n = b * GW + a; if (grid[n]) continue; if (di && dj && (grid[j * GW + a] || grid[b * GW + i])) continue;
      const ng = g + (di && dj ? 1.414 : 1);
      if (stamp[n] !== stampN || ng < gScore[n]) { stamp[n] = stampN; gScore[n] = ng; came[n] = k; push(n, ng + H(n)); }
    }
  }
  if (!found) return [{x: x1, z: z1}];
  const raw = []; for (let k = T; k !== -1; k = came[k]) raw.push(k); raw.reverse();
  const out = []; let a = 0;
  while (a < raw.length - 1) { let b = raw.length - 1; const ai = raw[a] % GW, aj = (raw[a] / GW) | 0; while (b > a + 1 && !lineFree(ai, aj, raw[b] % GW, (raw[b] / GW) | 0)) b--; out.push(raw[b]); a = b; }
  const pts = out.map(k => ({x: GX0 + (k % GW) * CS, z: GZ0 + ((k / GW) | 0) * CS}));
  if (pts.length) pts[pts.length - 1] = {x: x1, z: z1};
  return pts;
}
export function navReady() { if (!grid) buildGrid(); }

// ---------------- game state (host) ----------------
// player: {id, hk ('' bot / 'H' host / peer key), name, look, x,z,yaw,ly, cr, run, st, spot, tp, score, ai}
export function newGame(total, seekT) {
  return {ph: 'count', t: COUNT_T, seekT, round: 0, dark: 0, sk: -1, ev: [], evN: 0, pl: [], total, first: -1, order: 0, summary: null};
}
export function addPlayer(G, hk, name, look) {
  const p = {id: G.pl.length, hk, name, look, x: BASE.x, z: BASE.z - 3, yaw: 0, ly: 0, cr: 0, run: 0, st: 'hide', spot: 0, tp: 0, score: 0, ai: null, left: false, vx: 0, vz: 0, ord: 0, hid: -1, whT: 0, brave: 0, rq: {}};
  G.pl.push(p); return p;
}
function ev(G, k, id, extra) { G.evN++; G.ev.push([G.evN, k, id, extra || 0]); if (G.ev.length > 12) G.ev.shift(); }
function tp(p, x, z, yaw) { p.x = x; p.z = z; p.yaw = yaw; p.ly = yaw; p.tp++; p.vx = p.vz = 0; }

export function startRound(G) {
  G.round++; G.ph = 'count'; G.t = COUNT_T; G.dark = 0; G.order = 0; G.summary = null;
  let sk = G.first;
  if (sk < 0 || !G.pl[sk]) { sk = G.pl[Math.floor(Math.random() * G.pl.length)].id; }
  G.sk = sk; G.first = -1;
  let gi = 0;
  for (const p of G.pl) {
    p.spot = 0; p.cr = 0; p.run = 0; p.left = false; p.ai = null; p.ord = 0; p.hid = -1; p.whT = 0; p.brave = 0;
    if (p.id === sk) { p.st = 'seek'; tp(p, COUNT_POS.x, COUNT_POS.z, COUNT_POS.yaw); }
    else { p.st = 'hide'; const g = GATHER[gi++ % GATHER.length]; tp(p, g.x, g.z, Math.atan2(BASE.x - g.x, BASE.z - g.z)); }
  }
  ev(G, 'round', sk);
}

export function hideOwner(G, i) { return G.pl.find(q => q.hid === i); }
export function nearHide(x, z, r = 2.2) { let best = -1, bd = r; HIDES.forEach((h, i) => { const d = hyp(h.ex - x, h.ez - z), d2 = hyp(h.x - x, h.z - z), m = Math.min(d, d2); if (m < bd) { bd = m; best = i; } }); return best; }
function doHide(G, p, i) {
  const h = HIDES[i]; if (!h || p.st !== 'hide' || p.hid >= 0 || hideOwner(G, i) || G.ph === 'end') return false;
  if (Math.min(hyp(h.ex - p.x, h.ez - p.z), hyp(h.x - p.x, h.z - p.z)) > 2.6) return false;
  p.hid = i; p.spot = 0; p.cr = 0; tp(p, h.x, h.z, Math.atan2(h.ex - h.x, h.ez - h.z)); ev(G, 'in', p.id, i); return true;
}
function unHide(G, p) { if (p.hid < 0) return; const h = HIDES[p.hid]; p.hid = -1; tp(p, h.ex, h.ez, Math.atan2(h.ex - h.x, h.ez - h.z)); }
function doWhistle(G, p) {
  if (p.st !== 'hide' || G.ph !== 'seek' || p.whT > 0) return; p.whT = 5;
  const s = G.pl[G.sk]; if (s && hyp(s.x - p.x, s.z - p.z) < 12 && !p.brave) { p.brave = 1; p.score += 1; }
  ev(G, 'wh', p.id, [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10]);
}
function catchKid(G, s, h) {
  h.hid = -1; h.st = 'caught'; h.ord = ++G.order; s.score += 1; h.spot = 0; h.cr = 0;
  const n = G.pl.filter(q => q.st === 'caught').length - 1, seat = SEATS[n % SEATS.length]; tp(h, seat.x, seat.z, seat.yaw);
  ev(G, 'caught', h.id, s.id);
}
function doSearch(G, s) {
  if (s.st !== 'seek' || G.ph !== 'seek') return;
  const i = nearHide(s.x, s.z, 2.4); if (i < 0) return;
  const h = hideOwner(G, i); if (h) catchKid(G, s, h); else ev(G, 'empty', s.id, i);
}
function hidersLeft(G) { return G.pl.filter(p => p.st === 'hide').length; }
function endRound(G, why) {
  G.ph = 'end'; G.t = END_T;
  const s = G.pl[G.sk], found = G.pl.filter(p => p.st === 'caught').sort((a, b) => a.ord - b.ord), safe = G.pl.filter(p => p.st === 'safe'), hid = G.pl.filter(p => p.st === 'hide');
  for (const p of [...safe, ...hid]) p.score += 1;
  G.first = found.length ? found[0].id : s.id;
  G.summary = {why, sk: s.id, found: found.map(p => p.id), safe: safe.map(p => p.id), hid: hid.map(p => p.id), next: G.first};
  ev(G, 'end', s.id);
}

export function step(G, dt) {
  G.t -= dt;
  if (G.ph === 'count') {
    G.dark = .0;
    if (G.t <= 0) { G.ph = 'seek'; G.t = G.seekT; ev(G, 'go', G.sk); }
  } else if (G.ph === 'seek') {
    G.dark = clamp(1 - G.t / G.seekT, 0, 1);
    const s = G.pl[G.sk];
    for (const h of G.pl) {
      if (h.st !== 'hide') continue;
      if (!h.left && hyp(h.x - BASE.x, h.z - BASE.z) > 8) h.left = true;
      if (h.left && h.hid < 0 && hyp(h.x - BASE.x, h.z - BASE.z) < BASE.r + PR) { h.st = 'safe'; h.spot = 0; const sp = SAFE[G.pl.filter(q => q.st === 'safe').length % SAFE.length]; tp(h, sp.x, sp.z, Math.PI); ev(G, 'safe', h.id); continue; }
      const r = s ? seeRate(s, h, G.dark) : 0;
      if (r > 0) h.spot = Math.min(1, h.spot + r * dt); else h.spot = Math.max(0, h.spot - dt * .45);
      if (h.spot >= 1) catchKid(G, s, h);
    }
    if (!hidersLeft(G)) endRound(G, 'all');
    else if (G.t <= 0) endRound(G, 'time');
  } else if (G.ph === 'end') {
    G.dark = 1;
    if (G.t <= 0 && G.auto) startRound(G);
  }
  for (const p of G.pl) { if (p.whT > 0) p.whT -= dt; if (!p.hk) botStep(G, p, dt); }
}

// ---------------- bots ----------------
function walkTo(p, dt, sp, G) {
  const a = p.ai; if (!a.path || !a.path.length) { p.vx = p.vz = 0; return true; }
  const w = a.path[0], dx = w.x - p.x, dz = w.z - p.z, d = hyp(dx, dz);
  if (d < .35) { a.path.shift(); return !a.path.length; }
  let v = sp * (inPaddy(p.x, p.z) ? .75 : 1) * (p.cr ? .45 : 1);
  const ux = dx / d, uz = dz / d; p.vx = ux * v; p.vz = uz * v;
  const ox = p.x, oz = p.z; p.x += p.vx * dt; p.z += p.vz * dt; collide(p);
  let ty = Math.atan2(ux, uz), dy = ty - p.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; p.yaw += dy * Math.min(1, dt * 10);
  a.stuckT = (a.stuckT || 0) + dt; if (hyp(p.x - ox, p.z - oz) > v * dt * .3) a.stuckT = 0;
  if (a.stuckT > 1.2) { a.stuckT = 0; a.path = findPath(p.x, p.z, a.goal.x, a.goal.z); }
  return false;
}
function go(p, x, z) { p.ai.goal = {x, z}; p.ai.path = findPath(p.x, p.z, x, z); }
function claimSpot(G, p) {
  const taken = new Set(G.pl.filter(q => q !== p && q.ai && q.ai.spot).map(q => q.ai.spot));
  let best = null, bs = -1e9;
  for (const s of SPOTS) {
    if (taken.has(s)) continue;
    const d = hyp(s.x - BASE.x, s.z - BASE.z); if (d < 9) continue;
    const sc = -Math.abs(d - 22) * .4 + (1 - coverAt(s.x, s.z, s.cr)) * 6 + (losClear(BASE.x, BASE.z, s.x, s.z) ? 0 : 4) + Math.random() * 9 - hyp(s.x - p.x, s.z - p.z) * .05;
    if (sc > bs) { bs = sc; best = s; }
  }
  const takenH = new Set(G.pl.filter(q => q !== p && q.ai && q.ai.spot && q.ai.spot.hide !== undefined).map(q => q.ai.spot.hide));
  HIDES.forEach((h, i) => {
    if (takenH.has(i) || hideOwner(G, i)) return; const d = hyp(h.x - BASE.x, h.z - BASE.z); if (d < 9) return;
    const sc = 7 - Math.abs(d - 22) * .3 + Math.random() * 9 - hyp(h.x - p.x, h.z - p.z) * .05;
    if (sc > bs) { bs = sc; best = {x: h.ex, z: h.ez, cr: false, hide: i}; }
  });
  return best || SPOTS[0];
}
function botStep(G, p, dt) {
  if (!p.ai) p.ai = {t: 0, wait: .3 + Math.random() * 1.2, spot: null, path: null, goal: null, mode: 'idle', visited: new Set(), look: 0};
  const a = p.ai; a.t += dt;
  if (G.ph === 'end') { p.vx = p.vz = 0; return; }
  if (p.st === 'caught' || p.st === 'safe') { p.vx = p.vz = 0; return; }
  const s = G.pl[G.sk];
  if (p.st === 'seek') {
    if (G.ph === 'count') { p.vx = p.vz = 0; p.ly = p.yaw = COUNT_POS.yaw; return; }
    // chase anyone we are starting to see
    let tgt = null, ts = .08; for (const h of G.pl) if (h.st === 'hide' && h.spot > ts) { ts = h.spot; tgt = h; }
    if (tgt) {
      if (a.mode !== 'chase' || a.t > .4) { a.mode = 'chase'; a.t = 0; go(p, tgt.x, tgt.z); }
      walkTo(p, dt, SPEED.seekBot, G); p.ly = Math.atan2(tgt.x - p.x, tgt.z - p.z); return;
    }
    if (a.mode === 'chase') { a.mode = 'idle'; a.path = null; }
    if (a.mode === 'look') { a.look -= dt; p.ly = p.yaw + Math.sin(a.look * 3.2) * 1.3; p.vx = p.vz = 0; if (a.look <= 0) a.mode = 'idle'; return; }
    if (a.mode === 'idle' || !a.path) {
      let cand = SPOTS.filter(sp => !a.visited.has(sp));
      if (cand.length < 3) { a.visited.clear(); cand = SPOTS.slice(); }
      // guard the tree a bit when hiders are close to it
      cand.sort((u, v) => hyp(u.x - p.x, u.z - p.z) - hyp(v.x - p.x, v.z - p.z));
      const pick = cand[Math.floor(Math.random() * Math.min(5, cand.length))]; a.visited.add(pick); a.target = pick;
      if (Math.random() < .22) go(p, BASE.x + (Math.random() - .5) * 8, BASE.z - 4 - Math.random() * 4); else go(p, pick.x, pick.z);
      a.mode = 'walk';
    }
    if (a.mode === 'search') { p.vx = p.vz = 0; a.look -= dt; if (a.look <= 0) { doSearch(G, p); a.mode = 'walk'; } return; }
    if (!a.searched) a.searched = new Set();
    if (a.round !== G.round) { a.round = G.round; a.searched.clear(); }
    const hi = nearHide(p.x, p.z, 2.0);
    if (hi >= 0 && !a.searched.has(hi)) { a.searched.add(hi); if (Math.random() < .55 || hideOwner(G, hi) && Math.random() < .35) { a.mode = 'search'; a.look = .7; return; } }
    const done = walkTo(p, dt, SPEED.seekBot, G);
    p.ly = p.yaw + Math.sin(G.t * 1.7 + p.id) * .65;
    if (done) { a.mode = 'look'; a.look = 1.6 + Math.random(); }
    return;
  }
  // ---- hider ----
  if (G.ph === 'count') {
    if (p.hid >= 0) { p.vx = p.vz = 0; a.mode = 'hid'; return; }
    if (a.t < a.wait) { p.yaw = Math.atan2(BASE.x - p.x, BASE.z - p.z); return; }
    if (!a.spot) { a.spot = claimSpot(G, p); go(p, a.spot.x, a.spot.z); a.mode = 'go'; p.cr = 0; }
    p.run = 1; const done = walkTo(p, dt, SPEED.bot, G); if (done) { p.cr = a.spot.cr ? 1 : 0; p.run = 0; a.mode = 'hid'; if (a.spot.hide !== undefined && !doHide(G, p, a.spot.hide)) a.spot = null; }
    return;
  }
  // seek phase
  const ds = s ? hyp(s.x - p.x, s.z - p.z) : 99, dbHider = hyp(p.x - BASE.x, p.z - BASE.z), dbSeek = s ? hyp(s.x - BASE.x, s.z - BASE.z) : 99;
  if (a.mode === 'hid' || a.mode === 'go') {
    if (!a.spot) a.spot = claimSpot(G, p);
    if (p.hid >= 0) { p.vx = p.vz = 0; a.whT = (a.whT || 0) + dt; if (a.whT > 3) { a.whT = 0; if (ds > 7 && G.seekT - G.t > 12 && (a.whN || 0) < 2 && Math.random() < .05) { a.whN = (a.whN || 0) + 1; doWhistle(G, p); } } return; }
    if (a.mode === 'go') { p.run = 1; if (walkTo(p, dt, SPEED.bot, G)) { a.mode = 'hid'; p.cr = a.spot.cr ? 1 : 0; p.run = 0; if (a.spot.hide !== undefined && !doHide(G, p, a.spot.hide)) { a.spot = claimSpot(G, p); a.mode = 'go'; go(p, a.spot.x, a.spot.z); } } }
    else { p.vx = p.vz = 0; p.run = 0; p.cr = a.spot.cr ? 1 : 0; }
    const scared = p.spot > .35 || (ds < 3.2 && p.spot > 0);
    if (scared) {
      if (dbHider < dbSeek - 3) { a.mode = 'dash'; go(p, BASE.x, BASE.z); }
      else { // run somewhere away from the seeker
        let best = null, bs = -1e9; for (const sp of SPOTS) { const sc = hyp(sp.x - s.x, sp.z - s.z) - hyp(sp.x - p.x, sp.z - p.z) * .6 + Math.random() * 3; if (sc > bs) { bs = sc; best = sp; } }
        a.spot = best; a.mode = 'go'; go(p, best.x, best.z);
      }
      p.cr = 0;
    } else if (a.mode === 'hid') {
      a.sneakT = (a.sneakT || 0) + dt;
      if (a.sneakT > 2.5) { a.sneakT = 0;
        const elapsed = G.seekT - G.t;
        if (elapsed > 20 && dbSeek > 20 && dbHider < dbSeek - 8 && Math.random() < .22) { a.mode = 'dash'; go(p, BASE.x, BASE.z); p.cr = 0; }
      }
    }
  } else if (a.mode === 'dash') {
    p.run = 1; p.cr = 0;
    if (dbSeek < dbHider - 4 && ds < 9) { a.spot = claimSpot(G, p); a.mode = 'go'; go(p, a.spot.x, a.spot.z); }
    walkTo(p, dt, SPEED.bot + .4, G);
  } else { a.spot = claimSpot(G, p); a.mode = 'go'; go(p, a.spot.x, a.spot.z); }
}

// ---------------- apply a human's reported state (host side) ----------------
export function applyHuman(G, p, m) {
  if (!m) return;
  const rq = p.rq;
  if (m.hr !== undefined && m.hr !== rq.hr) { if (rq.hr !== undefined) { if (p.hid >= 0) unHide(G, p); else if ((m.hi | 0) >= 0) doHide(G, p, m.hi | 0); } rq.hr = m.hr; }
  if (m.wr !== undefined && m.wr !== rq.wr) { if (rq.wr !== undefined) doWhistle(G, p); rq.wr = m.wr; }
  if (m.sr !== undefined && m.sr !== rq.sr) { if (rq.sr !== undefined) doSearch(G, p); rq.sr = m.sr; }
  if ((m.tp | 0) !== p.tp) return; // hasn't applied our last teleport yet
  const locked = p.st === 'caught' || p.st === 'safe' || (p.st === 'seek' && G.ph === 'count') || G.ph === 'end' || p.hid >= 0;
  p.ly = +m.ly || 0; p.yaw = +m.yaw || 0; p.cr = m.cr ? 1 : 0; p.run = m.run ? 1 : 0;
  if (locked) return;
  let x = +m.x, z = +m.z; if (!isFinite(x) || !isFinite(z)) return;
  const dx = x - p.x, dz = z - p.z, d = hyp(dx, dz); if (d > 3) { x = p.x + dx / d * 3; z = p.z + dz / d * 3; }
  p.vx = (x - p.x) * 15; p.vz = (z - p.z) * 15; p.x = x; p.z = z;
}

