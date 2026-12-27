// Snowball Fight 3D: the rules. Runs on whoever hosts the room (and on your own device for solo play).
import {B, FIRE, PALMS, PALM_H, DUMP_R, SPAWN, PADS, HIDES, PODIUM, LANE, MAPS, cur, useMap, moveMap, isFree, freeSpot, floorAt, hideAt, ballWorld, laneBall, findPath, clear, ray} from './map.js';
import {body, bodyH, moveBody, MV} from './body.js';
import {COSTUMES, POWER} from './goods.js';

export const R = {hp: 100, ammo: 6, scoop: .82, wait: .42, cd: .36, dmg: 20, head: 36, big: 48, splash: 28, splashR: 2.5, tree: 45, lane: 55, ball: 27, bigBall: 19, g: 9.5, gBig: 12, heal: 1.9, healWait: 7, count: 3.8, end: 14, wallHp: 60, wallT: 45, storm0: 45, storm1: 145, storm2: 168, pwT: 8, spT: 9, shT: 16, back: 2.6};
export const BOTN = ['Alex', 'Ben', 'Chloe', 'Daniel', 'Emma', 'Finn', 'Grace', 'Henry', 'Ivy', 'Jake', 'Kate', 'Liam', 'Noah', 'Olivia', 'Ryan', 'Zoe'];
export const EMOTES = ['Got you! 😜', 'Ha ha ha! 😂', 'Oh no! 😱', 'Come on! 😤', 'Help! 🏃', 'Super! 🔥'];
export const CANS = [{n: 'HEAL', t: '+50 health', c: '#ff5a50'}, {n: 'POWER', t: 'Rapid fire, endless snowballs', c: '#ffc93a'}, {n: 'SPEED', t: 'Run much faster', c: '#4d95ff'}, {n: 'SHIELD', t: 'Blocks 50 damage', c: '#a765f0'}, {n: 'GIANT', t: 'Your next throw is a giant', c: '#ff8c42'}];
// what makes each of the eight characters different (same order as CHARS in kid.js)
const PERK = [{am: 8}, {sp: 1.13, hp: 90}, {hp: 125, sp: .94}, {head: 1.55, sp: .97}, {arm: 1.25, dmg: 1.18, hp: 90}, {heal: 2, hp: 105}, {walls: 4}, {can: 1.6, sp: .97, hp: 105}], BASE = {am: 6, sp: 1, hp: 100, head: 1, arm: 1, dmg: 1, heal: 1, walls: 2, can: 1, dj: 0, sh0: 0, ice: 0, brk: 0, eat: 0};
// a costume (goods.js) adds its own small power to that
const perks = [0, 1, 2, 3, 4, 5].map(x => PERK.map(p => { const k = {...BASE, ...p}, u = POWER[x] || {}; return {...k, ...u, hp: k.hp + (u.hp || 0), arm: k.arm * (u.arm || 1)}; })); export const perk = p => { const l = p.look || p; return (perks[l.x | 0] || perks[0])[(l.k | 0) % 8]; };
export const SLOW = .72; // how fast you still run when an ice snowball hit you
export const HELP = .07; // people get slightly bigger snowballs than computer players do
export const FL = {cr: 1, sl: 2, air: 4, dis: 8, out: 16, pw: 32, sp: 64, rv: 128, inv: 256, sw: 512}; // how a player's state travels in one number

const hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], r2 = v => Math.round(v * 100) / 100;
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5, wrap = a => { while (a > Math.PI) a -= 6.2832; while (a < -Math.PI) a += 6.2832; return a; };

export function newGame(o = {}) {
  useMap(o.map || 0);
  return {t: 0, ph: o.ph || 'count', tl: o.ph === 'warm' ? 1e9 : R.count, map: cur.i, next: -1, pl: [], balls: [], cans: [], walls: [], palms: PALMS.map(() => 0), ev: [], evN: 0, bn: 0, gn: 0, wn: 0, mode: o.mode || 'ffa', want: o.want || 8, bots: o.bots !== false, skill: o.skill ?? .3, round: 0, nextS: 16, nextC: 2, res: null, auto: o.auto !== false, st: 0, sx: 0, sz: 0, stK: 0, fin: 0, pt: -1};
}
const newStats = () => ({hits: 0, thr: 0, dmg: 0, head: 0, long: 0, palm: 0, can: 0, hid: 0, walls: 0, taken: 0});
export function addPlayer(G, hk, name, look) {
  let id = 0; while (G.pl.some(p => p.id === id)) id++; const s = SPAWN[id % SPAWN.length], p = {id, hk, name, look, ...body(s.x, s.y, s.z), yaw: 0, ap: 0, tp: 1, team: 0, ai: null, la: 0, lag: 0, ko: 0, sc: 0, st: newStats(), out: 0, place: 0, outT: 0}; fresh(G, p); G.pl.push(p); if (G.mode === 'team') balance(G); return p;
}
function fresh(G, p) { const k = perk(p); Object.assign(p, {hp: k.hp, hpm: k.hp, am: k.am, scT: 0, cd: 0, big: 0, wl: k.walls, wlT: 0, sh: k.sh0, shT: k.sh0 ? 999 : 0, pw: 0, spT: 0, slow: 0, hid: -1, hidT: 0, dis: 0, rv: 0, inv: 1.4, hurt: 99, by: -1, byT: -99, out: 0, ln: -1, hist: [], ai: null, slT: 0, streak: 0}); }
export function removePlayer(G, p) { G.pl = G.pl.filter(q => q !== p); }
function balance(G) { G.pl.forEach(p => { if (!p.team) { const a = G.pl.filter(q => q.team === 1).length, b = G.pl.filter(q => q.team === 2).length; p.team = a <= b ? 1 : 2; } }); }
export function ev(G, k, ...a) { G.evN++; G.ev.push([G.evN, Math.round(G.t * 1000) / 1000, k, ...a]); while (G.ev.length > 90 || (G.ev.length && G.t - G.ev[0][1] > 1.1)) G.ev.shift(); }
function tele(p, x, y, z, yaw) { p.x = x; p.y = y; p.z = z; p.yaw = yaw; p.vx = p.vy = p.vz = p.kx = p.kz = 0; p.air = p.cr = p.sl = 0; p.tp++; p.hist = []; }
export const alive = G => G.pl.filter(p => !p.out);

// keep the arena full: computer players fill empty places and step aside for friends
export function fillBots(G) {
  const humans = G.pl.filter(p => p.hk).length, want = G.bots ? Math.max(humans, G.want) : humans; while (G.pl.length > want) { const b = G.pl.find(p => !p.hk && p.out) || G.pl.find(p => !p.hk); if (!b) break; removePlayer(G, b); }
  while (G.pl.length < want) { const used = new Set(G.pl.map(p => p.name)), n = pick(BOTN.filter(x => !used.has(x))) || 'Robin', ks = new Set(G.pl.map(p => p.look.k)), cs = new Set(G.pl.map(p => p.look.c)); let k = Math.random() * 8 | 0, c = Math.random() * 10 | 0; for (let i = 0; i < 8 && ks.has(k); i++) k = (k + 1) % 8; for (let i = 0; i < 10 && cs.has(c); i++) c = (c + 1) % 10; addPlayer(G, '', n, {k, c, h: Math.random() < .5 ? -1 : Math.random() * 9 | 0, x: Math.random() < .15 ? 1 + (Math.random() * COSTUMES | 0) : 0, s: 0}); }
}
export function setMap(G, i) { useMap(i); G.map = cur.i; G.palms = PALMS.map(() => 0); G.balls = []; G.cans = []; G.walls = []; G.pl.forEach((p, n) => { const s = SPAWN[n % SPAWN.length]; tele(p, s.x, s.y, s.z, Math.atan2(-s.x, -s.z)); p.ai = null; }); }
export function startRound(G) {
  let more = 0; if (G.next >= 0) { if (G.next !== cur.i) more = G.wait || 0; useMap(G.next); G.map = cur.i; G.next = -1; } G.round++; G.ph = 'count'; G.tl = R.count + more; /* a new map needs a moment to appear */ G.balls = []; G.cans = []; G.walls = []; G.palms = PALMS.map(() => 0); G.nextS = rnd(15, 20); G.nextC = 3; G.res = null; G.st = 0; G.fin = 0; G.pt = -1; const c = freeSpot(0, 0, 12, .8); G.sx = r2(c.x); G.sz = r2(c.z); G.stK = 0;
  for (const p of G.pl) p.team = 0; if (G.mode === 'team') balance(G); const off = Math.random() * SPAWN.length | 0;
  G.pl.forEach((p, i) => { fresh(G, p); p.ko = p.sc = 0; p.place = 0; p.st = newStats(); const s = SPAWN[(i + off) % SPAWN.length]; tele(p, s.x, s.y, s.z, Math.atan2(-s.x, -s.z)); }); for (let i = 0; i < 8; i++) dropCan(G); ev(G, 'round', G.round);
}
export function toWarm(G) { G.ph = 'warm'; G.tl = 1e9; G.res = null; G.balls = []; G.walls = []; G.st = 0; for (const p of G.pl) { fresh(G, p); p.ko = p.sc = 0; p.st = newStats(); } }

// ---------------- the snowstorm that closes in ----------------
export function stormOf(st, sx, sz) { // {x, z, r, k}: where it is still safe
  const r0 = hyp(B.x1, B.z1) + 1.5; if (st < R.storm0) return {x: 0, z: 0, r: r0, k: 0}; const k = clamp((st - R.storm0) / (R.storm1 - R.storm0), 0, 1), l = clamp((st - R.storm1) / (R.storm2 - R.storm1), 0, 1), e = Math.pow(k, .85); return {x: sx * e, z: sz * e, r: lerp(r0, 4.2, e) * (1 - l) + .01, k: Math.max(.05, k)};
}

// ---------------- throwing ----------------
// the start speed that brings a ball from one point to another
export function aimVel(ox, oy, oz, tx, ty, tz, sp, g) { const dx = tx - ox, dy = ty - oy, dz = tz - oz, T = Math.max(.05, hyp(dx, dy, dz) / sp); return {vx: dx / T, vy: dy / T + .5 * g * T, vz: dz / T, T}; }
export const hand = (p, f = 0) => { const h = p.sl > 0 ? .75 : p.cr ? 1 : 1.32, c = Math.cos(p.yaw), s = Math.sin(p.yaw); return [p.x - c * .3 + s * f, p.y + h, p.z + s * .3 + c * f]; }; // right hand (you face +z, your right is -x)
export function ballMove(b, dt) { b.age += dt; b.px = b.x; b.py = b.y; b.pz = b.z; const g = b.type ? R.gBig : R.g; b.x += b.vx * dt; b.y += b.vy * dt - .5 * g * dt * dt; b.vy -= g * dt; b.z += b.vz * dt; }
export const ballR = t => t ? .42 : .14;
// does this ball touch somebody standing there? 0 no, 1 body, 2 head
export function touch(b, x, y, z, s, more = 0) {
  const dx = b.x - b.px, dy = b.y - b.py, dz = b.z - b.pz, L = dx * dx + dz * dz, near = b.r + more; if (Math.abs(b.x - x) > 1.6 || Math.abs(b.z - z) > 1.6) return 0; const hy = y + (s.dis ? 1.36 : s.sl > 0 ? .62 : s.cr ? .98 : 1.22), top = y + (s.dis ? 1.1 : s.sl > 0 ? .5 : s.cr ? .72 : .95);
  const k = L > 1e-9 ? clamp(((x - b.px) * dx + (z - b.pz) * dz) / L, 0, 1) : 1, qx = b.px + dx * k, qy = b.py + dy * k, qz = b.pz + dz * k, d = hyp(qx - x, qz - z); if (hyp(d, qy - hy) < .37 + near) return qy > hy - .24 || d > .4 ? 2 : 1; return d < (s.dis ? .52 : .4) + near && qy > y - .12 && qy < top + near ? 1 : 0;
}
export const canThrow = (G, p) => !p.out && (G.ph === 'play' || G.ph === 'warm');
export function doThrow(G, p, o, v, act, lag = 0) {
  if (!canThrow(G, p) || p.cd > (p.hk ? .16 : 0)) return false; const k = perk(p), free = p.pw > 0, big = p.big > 0; if (!big && !free && p.am < .95) return false; const lim = (big ? R.bigBall : R.ball) * k.arm * 1.45; let m = hyp(v[0], v[1], v[2]); if (!(m > .5)) return false; if (m > lim) v = v.map(q => q * lim / m);
  if (big) p.big--; else if (!free) p.am--; p.cd = free ? R.cd * .45 : big ? .6 : R.cd; p.scT = R.wait; p.st.thr++; if (p.dis) { p.dis = 0; ev(G, 'd', p.id, 0); } if (p.hid >= 0) p.rv = Math.max(p.rv, .9); p.inv = 0; p.yaw = Math.atan2(v[0], v[2]);
  const b = {id: ++G.bn, o: p.id, type: big ? 1 : 0, r: ballR(big), x: o[0], y: o[1], z: o[2], px: o[0], py: o[1], pz: o[2], vx: v[0], vy: v[1], vz: v[2], age: 0, sx: p.x, sz: p.z, back: p.hk && lag ? lag + .11 : 0}; G.balls.push(b); ev(G, 'b', b.id, p.id, act | 0, r2(b.x), r2(b.y), r2(b.z), r2(b.vx), r2(b.vy), r2(b.vz), b.type);
  let l = Math.min(lag, .15); while (l > .001 && G.balls.includes(b)) { stepBall(G, b, Math.min(l, .016)); l -= .016; } return true;
}

// ---------------- hits, health and being out ----------------
export const enemy = (G, a, b) => a !== b && !(G.mode === 'team' && a.team && a.team === b.team);
function hurt(G, v, o, n, fl, b) { // fl: 1 head, 2 shield took it, 4 giant, 8 tree, 16 slope ball, 32 storm
  if (v.out || !(G.ph === 'play' || G.ph === 'warm')) return false; if (!(fl & 32) && (v.inv > 0 || (o && o !== v && !enemy(G, o, v)))) return false;
  if (o && !o.hk && !(fl & 8)) n *= v.hk ? .6 + .4 * clamp(G.skill * 1.3, 0, 1) : .5; n = Math.max(1, Math.round(n)); let s = 0; if (v.sh > 0 && !(fl & 32)) { s = Math.min(v.sh, n); v.sh -= s; n -= s; if (s) fl |= 2; }
  v.hp -= n; if (!(fl & 32)) v.hurt = 0; else v.hurt = Math.min(v.hurt, R.healWait - 1); v.st.taken += n; if (o && o !== v) { o.st.hits++; o.st.dmg += n + s; o.sc += n + s; if (fl & 1) o.st.head++; if (b) o.st.long = Math.max(o.st.long, hyp(v.x - b.sx, v.z - b.sz)); if (fl & 8) o.st.palm++; v.by = o.id; v.byT = G.t; }
  if (v.dis) { v.dis = 0; ev(G, 'd', v.id, 0); } if (v.hid >= 0) v.rv = Math.max(v.rv, 1.6); if (b && !v.hk) { const k = fl & 4 ? 7 : 3, m = hyp(b.vx, b.vz) || 1; v.kx += b.vx / m * k; v.kz += b.vz / m * k; }
  ev(G, 'h', b ? b.id : 0, v.id, o ? o.id : -1, n + s, fl, Math.max(0, Math.round(v.hp))); if (v.hp <= 0) knock(G, v, o && o !== v ? o : G.t - v.byT < 9 ? G.pl.find(p => p.id === v.by) : null, fl); return true;
}
function knock(G, v, o, fl) {
  v.hp = 0; v.out = 1; v.outT = G.t; v.sh = v.pw = v.spT = v.big = 0; v.dis = 0; v.hid = -1; v.vx = v.vz = 0; v.place = alive(G).length + 1; if (o) { o.ko++; o.streak++; o.sc += 100; const e = perk(o).eat; if (e && !o.out) o.hp = Math.min(o.hpm, o.hp + e); } ev(G, 'z', v.id, o ? o.id : -1, fl, v.place, o ? o.streak : 0);
  if (G.ph === 'play' && Math.random() < .7) { const id = ++G.gn; G.cans.push({id, k: Math.random() < .55 ? 0 : 1 + (Math.random() * 4 | 0), x: r2(v.x), y: r2(floorAt(v.x, v.z, v.y)), z: r2(v.z), at: G.t + .5, pad: -1}); ev(G, 'c', ...canArr(G.cans[G.cans.length - 1])); } if (o && !o.hk && Math.random() < .3) say(G, o, pick([0, 1, 5])); else if (!v.hk && Math.random() < .3) say(G, v, pick([2, 4]));
}
function dump(G, i, o) { if (G.palms[i] > 0) return; G.palms[i] = 13; const P = PALMS[i]; ev(G, 'p', i, o ? o.id : -1); for (const v of G.pl) if (!v.out && hyp(v.x - P.x, v.z - P.z) < DUMP_R && v.y < P.y + 3) hurt(G, v, o, o === v ? R.tree * .5 : R.tree, 8, null); }
function burst(G, b, skip, o) { for (const v of G.pl) { if (v === skip || v.out) continue; const d = hyp(v.x - b.x, v.y + .7 - b.y, v.z - b.z); if (d < R.splashR && clear(b.px, Math.max(.3, b.py), b.pz, v.x, v.y + .8, v.z, null)) hurt(G, v, o, R.splash * (1 - d / R.splashR * .5) * (v === o ? .5 : 1), 4, b); } }
const at = (p, back, t) => { if (!back || !p.hist.length) return p; const T = t - back; let i = p.hist.length - 1; while (i > 0 && p.hist[i][0] > T) i--; const h = p.hist[i]; return {x: h[1], y: h[2], z: h[3], cr: h[4], sl: h[5], dis: p.dis}; };
function stepBall(G, b, dt) {
  const o = G.pl.find(p => p.id === b.o), kill = () => { G.balls = G.balls.filter(q => q !== b); }, n = Math.max(1, Math.ceil(hyp(b.vx, b.vz) * dt / .2)); for (let i = 0; i < n; i++) {
    ballMove(b, dt / n); for (const v of G.pl) { if (v === o || v.out) continue; const q = at(v, b.back, G.t), k = touch(b, q.x, q.y, q.z, q, o && o.hk ? HELP : 0); if (!k) continue; const pk = o ? perk(o) : BASE, big = b.type === 1, d = (big ? R.big : k === 2 ? R.head * pk.head : R.dmg) * pk.dmg; if (!hurt(G, v, o, d, big ? 4 : k === 2 ? 1 : 0, b)) ev(G, 'n', b.id, v.id); else if (pk.ice) v.slow = pk.ice; if (big) burst(G, b, v, o); return kill(); }
    const k = ballWorld(b, G.walls); if (k) { if (k === 'p') dump(G, b.hitPalm, o); if (k === 'w') wallHit(G, b.hitWall, b.type || (o && perk(o).brk) ? R.wallHp : R.dmg); if (b.type === 1) burst(G, b, null, o); return kill(); }
  } if (b.age > 5) kill();
}
export function say(G, p, i) { ev(G, 'e', p.id, i); }

// ---------------- snow walls that players put up ----------------
export const wallAt = p => ({x: p.x + Math.sin(p.yaw) * 1.45, z: p.z + Math.cos(p.yaw) * 1.45, c: Math.cos(p.yaw), s: Math.sin(p.yaw), hw: 1.15, hd: .24});
export function canWall(p, W) { if (p.out || p.air || p.wl < 1) return null; const w = wallAt(p), y = floorAt(w.x, w.z, p.y, .1); if (w.x < B.x0 + .6 || w.x > B.x1 - .6 || w.z < B.z0 + .6 || w.z > B.z1 - .6 || Math.abs(y - p.y) > .95 || !clear(p.x, p.y + .8, p.z, w.x, y + .8, w.z, W)) return null; w.y0 = y - .3; w.y1 = y + 1.5; return w; }
function putWall(G, p) { const w = canWall(p, G.walls); if (!w || !canThrow(G, p)) return false; p.wl--; p.st.walls++; Object.assign(w, {id: ++G.wn, o: p.id, hp: R.wallHp, t: R.wallT, yaw: p.yaw}); G.walls.push(w); if (G.walls.length > 18) dropWall(G, G.walls[0]); ev(G, 'w', w.id, p.id); return true; }
function dropWall(G, w) { G.walls = G.walls.filter(q => q !== w); ev(G, 'W', w.id, r2(w.x), r2(w.y0 + .3), r2(w.z)); }
function wallHit(G, w, n) { w.hp -= n; if (w.hp <= 0) dropWall(G, w); else ev(G, 'wh', w.id); }

// ---------------- refill cans ----------------
export const canArr = c => [c.id, c.k, c.x, c.y, c.z, r2(c.at)];
const canKind = () => { const r = Math.random(); return r < .4 ? 0 : r < .56 ? 1 : r < .71 ? 2 : r < .86 ? 3 : 4; };
function dropCan(G) { const S = stormOf(G.st + 12, G.sx, G.sz), free = PADS.map((p, i) => i).filter(i => !G.cans.some(c => c.pad === i) && hyp(PADS[i][0] - S.x, PADS[i][1] - S.z) < S.r && !G.pl.some(p => !p.out && hyp(p.x - PADS[i][0], p.z - PADS[i][1]) < 3)); if (!free.length) return; const i = pick(free), [x, z, y] = PADS[i], c = {id: ++G.gn, k: canKind(), x, y: r2(y), z, at: r2(G.t), pad: i}; G.cans.push(c); ev(G, 'c', ...canArr(c)); }
function santa(G) { // Santa's flying auto drops three on parachutes
  const S = stormOf(G.st + 14, G.sx, G.sz), z = clamp(S.z + rnd(-8, 8), B.z0 + 5, B.z1 - 5), dir = Math.random() < .5 ? 1 : -1, L = []; for (let i = 0; i < 3; i++) { let s = null, k = 0; do { s = freeSpot(clamp(S.x + dir * (i - 1) * Math.min(12, S.r * .6), B.x0 + 3, B.x1 - 3), z, 3.5, .8); } while (hyp(s.x - S.x, s.z - S.z) > S.r && k++ < 8); const at = G.t + (s.x * dir + 44) / 13 + 2.1, c = {id: ++G.gn, k: canKind(), x: r2(s.x), y: r2(floorAt(s.x, s.z, 1, .1)), z: r2(s.z), at: r2(at), pad: -1}; G.cans.push(c); L.push(canArr(c)); } ev(G, 'S', r2(z), dir, L);
}
function take(G, p, c) { const k = perk(p).can; p.st.can++; if (c.k === 0) p.hp = Math.min(p.hpm, p.hp + 50 * k); else if (c.k === 1) { p.pw = R.pwT * k; p.am = perk(p).am; } else if (c.k === 2) p.spT = R.spT * k; else if (c.k === 3) { p.sh = 50 * k; p.shT = R.shT * k; } else p.big += k > 1 ? 2 : 1; if (c.k !== 0) p.hp = Math.min(p.hpm, p.hp + 10); G.cans = G.cans.filter(q => q !== c); ev(G, 'k', c.id, p.id, c.k); }

// ---------------- one step of the world ----------------
export function step(G, dt) {
  G.t += dt; G.tl -= dt; const live = G.ph === 'play' || G.ph === 'warm'; moveMap(G.t);
  if (G.ph === 'count' && G.tl <= 0) { G.ph = 'play'; G.pt = G.t; G.tl = 999; ev(G, 'go'); } else if (G.ph === 'end' && G.tl <= 0 && G.auto) { fillBots(G); startRound(G); }
  if (G.ph === 'play') {
    const on = alive(G), humans = G.calm || on.some(p => p.hk), s0 = G.st; G.st += dt * (humans ? 1 : 4); if (s0 < R.storm0 && G.st >= R.storm0) ev(G, 'st'); const S = stormOf(G.st, G.sx, G.sz); G.stK -= dt; if (G.stK <= 0) { G.stK = .5; if (S.k) for (const p of on) if (hyp(p.x - S.x, p.z - S.z) > S.r) hurt(G, p, null, S.k < .5 ? 3 : S.k < .9 ? 5 : 9, 32, null); }
    const left = alive(G), sides = G.mode === 'team' ? new Set(left.map(p => p.team)).size : left.length; if (sides <= 1) { G.fin += dt; if (G.fin > 1.5) endRound(G); }
  }
  if (live) { G.nextS -= dt; if (G.nextS <= 0 && G.st < R.storm1) { santa(G); G.nextS = rnd(24, 32); } G.nextC -= dt; if (G.nextC <= 0) { G.nextC = 4.5; if (G.cans.length < 12) dropCan(G); } for (const w of G.walls.slice()) { w.t -= dt; if (w.t <= 0) dropWall(G, w); } }
  for (let i = 0; i < G.palms.length; i++) if (G.palms[i] > 0) G.palms[i] = Math.max(0, G.palms[i] - dt); const S = stormOf(G.st, G.sx, G.sz), lane = cur.m.lane && G.ph === 'play' ? laneBall(G.t - G.pt) : null;
  for (const p of G.pl) {
    if (p.out) { if (G.ph === 'warm' && G.t - p.outT > R.back) { fresh(G, p); const s = pick(SPAWN); tele(p, s.x, s.y, s.z, Math.atan2(-s.x, -s.z)); ev(G, 'r', p.id); } continue; }
    const k = perk(p); p.cd -= dt; if (p.inv > 0 && G.ph !== 'count') p.inv -= dt; if (p.rv > 0) p.rv -= dt; p.hurt += dt; if (p.pw > 0) p.pw -= dt; if (p.spT > 0) p.spT -= dt; if (p.slow > 0) p.slow -= dt; if (p.sh > 0) { p.shT -= dt; if (p.shT <= 0) p.sh = 0; } if (p.scT > 0) p.scT -= dt; else if (p.am < k.am) p.am = Math.min(k.am, p.am + dt / R.scoop * (p.cr ? 1.9 : 1)); if (p.wl < k.walls) { p.wlT += dt; if (p.wlT > 22) { p.wlT = 0; p.wl++; } }
    const h = hideAt(p.x, p.z, p.y); if (h !== p.hid) { p.hid = h; p.hidT = 0; if (h >= 0 && p.dis) { p.dis = 0; ev(G, 'd', p.id, 0); } } if (h >= 0) { p.hidT += dt; p.st.hid += dt; if (p.hidT > 15 && live) { p.hidT = 6; p.rv = 2.2; ev(G, 'sn', p.id); } }
    const inS = hyp(p.x - S.x, p.z - S.z) < S.r || !S.k; if (p.hp < p.hpm && live && inS) { const fire = hyp(p.x - FIRE.x, p.z - FIRE.z) < FIRE.warm && Math.abs(p.y - (FIRE.y || 0)) < 1.5; let r = 0; if (fire && p.hurt > 1.6) r = 7; else if (p.hid >= 0 && p.hurt > 3) r = 4.4; else if (p.hurt > R.healWait) r = R.heal; p.hp = Math.min(p.hpm, p.hp + r * k.heal * dt); }
    if (!p.hk) botStep(G, p, dt, S, lane); else p.kx = p.kz = 0; p.hist.push([G.t, p.x, p.y, p.z, p.cr, p.sl]); if (p.hist.length > 26) p.hist.shift();
    if (lane && lane.r && p.ln !== lane.n && hyp(p.x - lane.x, p.z - lane.z) < lane.r + .35 && Math.abs(p.y + .7 - lane.y) < lane.r + .7) { p.ln = lane.n; hurt(G, p, null, R.lane, 16, null); if (!p.hk && !p.out) { p.kz = 9; p.kx = (p.x < lane.x ? -1 : 1) * 5; p.vy = 5; p.air = 1; } }
    if (live && !p.out) for (const c of G.cans) if (G.t > c.at && hyp(c.x - p.x, c.z - p.z) < 1.05 && Math.abs(c.y - p.y) < 1.2) { take(G, p, c); break; }
  }
  for (const b of G.balls.slice()) stepBall(G, b, dt);
}

export function endRound(G) {
  G.ph = 'end'; G.tl = R.end; G.balls = []; G.cans = []; G.walls = []; const on = alive(G), win = G.mode === 'team' ? (on[0] ? on[0].team : 0) : 0; const rank = G.pl.slice().sort((a, b) => (win ? (b.team === win) - (a.team === win) : 0) || a.out - b.out || (a.out ? b.outT - a.outT : b.hp - a.hp)); rank.forEach((p, i) => { p.place = i + 1; p.sc += [300, 180, 120, 80, 50, 30, 15, 0][i] || 0; });
  const top = (f, min) => { const s = G.pl.slice().sort((a, b) => f(b) - f(a))[0]; return s && f(s) >= min ? [s.id, Math.round(f(s) * 10) / 10] : null; }, aw = [], add = (k, r) => { if (r) aw.push([k, ...r]); }; add('ko', top(p => p.ko, 2)); add('head', top(p => p.st.head, 2)); add('sniper', top(p => p.st.long, 14)); add('hide', top(p => p.st.hid, 12)); add('can', top(p => p.st.can, 3)); add('palm', top(p => p.st.palm, 1)); add('wall', top(p => p.st.walls, 3)); add('blind', top(p => p.st.thr >= 10 ? Math.round(100 * (1 - Math.min(1, p.st.hits / p.st.thr))) : 0, 75));
  G.res = {rank: rank.map(p => [p.id, p.sc, p.ko, Math.round(p.st.dmg), p.st.hits]), aw, win}; rank.forEach((p, i) => { p.out = 0; p.sh = p.pw = p.spT = p.slow = 0; p.dis = 0; p.hid = -1; p.big = 0; const s = i < 3 ? PODIUM.steps[i] : PODIUM.losers[(i - 3) % PODIUM.losers.length], q = i < 3 ? PODIUM.at(s[0], 0) : PODIUM.at(s[0], s[1]); tele(p, q.x, i < 3 ? PODIUM.y + s[1] : floorAt(q.x, q.z, 1, .1), q.z, i < 3 ? PODIUM.yaw : PODIUM.yaw + Math.PI + clamp(s[0] * .1, -.6, .6)); }); ev(G, 'end');
}

// ---------------- what another person's device reports ----------------
export function applyHuman(G, p, m) {
  if (!m) return; p.lag = clamp(+m.l || 0, 0, .15); if ((m.tp | 0) === p.tp && G.ph !== 'end' && !p.out) {
    if (G.ph !== 'count') { let x = +m.x, y = +m.y, z = +m.z; if (isFinite(x) && isFinite(y) && isFinite(z)) { const dx = x - p.x, dz = z - p.z, d = hyp(dx, dz), mx = 3.2; if (d > mx) { x = p.x + dx / d * mx; z = p.z + dz / d * mx; } p.x = clamp(x, B.x0, B.x1); p.y = clamp(y, 0, 14); p.z = clamp(z, B.z0, B.z1); } p.vx = clamp(+m.vx || 0, -14, 14); p.vz = clamp(+m.vz || 0, -14, 14); p.vy = clamp(+m.vy || 0, -20, 14); const f = m.f | 0; p.cr = f & FL.cr ? 1 : 0; p.sl = f & FL.sl ? 1 : 0; p.air = f & FL.air ? 1 : 0; }
    p.yaw = +m.yaw || 0; p.ap = clamp(+m.ap || 0, -1.5, 1.5); if (p.dis && hyp(p.vx, p.vz) > 3.4) { p.dis = 0; ev(G, 'd', p.id, 0); }
  }
  if (Array.isArray(m.a)) for (const a of m.a.slice(0, 14)) {
    if (!Array.isArray(a) || !(a[0] > p.la)) continue; p.la = a[0]; if (a[1] === 't') { const n = a.slice(2, 8).map(Number); if (n.every(isFinite) && hyp(n[0] - p.x, n[1] - p.y - 1, n[2] - p.z) < 3.4) doThrow(G, p, n.slice(0, 3), n.slice(3), a[0], p.lag); }
    else if (a[1] === 'e') say(G, p, clamp(a[2] | 0, 0, EMOTES.length - 1)); else if (a[1] === 'w') { if (isFinite(+a[2])) p.yaw = +a[2]; putWall(G, p); } else if (a[1] === 'd' && canThrow(G, p) && p.hid < 0) { p.dis = p.dis ? 0 : 1; ev(G, 'd', p.id, p.dis); }
  }
}

// ---------------- computer players ----------------
const goTo = (p, x, z) => { p.ai.path = findPath(p.x, p.z, clamp(x, B.x0 + 1, B.x1 - 1), clamp(z, B.z0 + 1, B.z1 - 1)); };
const unseen = (q, d) => q.rv <= 0 && ((q.hid >= 0 && d > 2.3) || (q.dis && d > 3.2 && hyp(q.vx, q.vz) < .4));
function look(G, p, a) {
  let best = null, bs = 1e9; for (const q of G.pl) { if (q.out || !enemy(G, p, q)) continue; const d = hyp(q.x - p.x, q.z - p.z); if (d > 30 || unseen(q, d)) continue; let s = d + (q === a.tgt ? -2.5 : 0) + (q.id === p.by && G.t - p.byT < 5 ? -4 : 0) - (q.hp < 40 ? 2 : 0); if (q.hk) for (const o of G.pl) if (o !== p && o.ai && o.ai.tgt === q && !o.out) s += 7 * (1 - a.sk * .6); if (s >= bs) continue; if (!clear(p.x, p.y + 1.25, p.z, q.x, q.y + bodyH(q) * .75, q.z, G.walls)) continue; bs = s; best = q; }
  if (best) { a.mem = {x: best.x, z: best.z, t: G.t}; if (best !== a.tgt) a.react = rnd(.25, .6) + (1 - a.sk) * .5; } a.tgt = best;
}
const freeHide = (G, p, S, max) => { let b = null, bd = max; for (const h of HIDES) { const d = hyp(h.x - p.x, h.z - p.z); if (d < bd && hyp(h.x - S.x, h.z - S.z) < S.r - 3 && !G.pl.some(q => q !== p && q.hid === h.i)) { bd = d; b = h; } } return b; };
const nearCan = (G, p, S, max, k) => { let b = null, bd = max; for (const c of G.cans) { if (G.t < c.at - 1.5 || (k !== undefined && c.k !== k) || c.y > p.y + 1.4 && c.y > 1.2) continue; const d = hyp(c.x - p.x, c.z - p.z); if (d < bd && hyp(c.x - S.x, c.z - S.z) < S.r) { bd = d; b = c; } } return b; };
function plan(G, p, a, S) {
  a.think = rnd(.5, 1.1); const low = p.hp < p.hpm * .38, S2 = stormOf(G.st + 7, G.sx, G.sz), t = a.tgt; a.crouch = 0;
  if (S2.k && hyp(p.x - S2.x, p.z - S2.z) > S2.r - 1.5) { a.stay = 0; if (a.k !== 'storm' || !a.path || !a.path.length) { const q = freeSpot(S2.x, S2.z, Math.max(1.5, S2.r * .55), .6); goTo(p, q.x, q.z); a.k = 'storm'; } return; }
  if (a.stay > G.t) { if (p.hp > p.hpm * .8 && a.k === 'hide') a.stay = 0; else if (p.hurt < .6) a.stay = 0; else return; }
  if (low) { const c = nearCan(G, p, S, 25, 0), h = freeHide(G, p, S, 20); if (c && (!h || Math.random() < .6)) { goTo(p, c.x, c.z); a.k = 'can'; return; } if (h && Math.random() < .35 + a.sk * .5) { goTo(p, h.x, h.z); a.k = 'hide'; a.h = h; return; } if (hyp(FIRE.x - p.x, FIRE.z - p.z) < 18 && Math.random() < .4) { const an = rnd(0, 6.28); goTo(p, FIRE.x + Math.cos(an) * 2.2, FIRE.z + Math.sin(an) * 2.2); a.k = 'fire'; a.stay = G.t + 5; return; } }
  const c = nearCan(G, p, S, t ? 7 : 16 + a.sk * 8); if (c && Math.random() < .75) { goTo(p, c.x, c.z); a.k = 'can'; return; }
  if (t) { const d = hyp(t.x - p.x, t.z - p.z), an = Math.atan2(p.z - t.z, p.x - t.x) + rnd(-.9, .9), w = low ? rnd(10, 15) : rnd(5, 10.5); if (a.k !== 'fight' || !a.path || !a.path.length || Math.random() < .5) { const x = t.x + Math.cos(an) * w, z = t.z + Math.sin(an) * w; if (isFree(clamp(x, B.x0 + 1, B.x1 - 1), clamp(z, B.z0 + 1, B.z1 - 1), .5)) goTo(p, x, z); } a.k = 'fight'; a.crouch = d > 6 && Math.random() < .25 ? 1 : 0; return; }
  if (a.mem && G.t - a.mem.t < 5) { goTo(p, a.mem.x, a.mem.z); a.mem = null; a.k = 'hunt'; return; } if (a.path && a.path.length && a.k !== 'fight') return;
  if (Math.random() < .13) { const h = freeHide(G, p, S, 23); if (h) { goTo(p, h.x, h.z); a.k = 'hide'; a.h = h; return; } } const q = freeSpot(lerp(S.x, p.x, .3), lerp(S.z, p.z, .3), Math.min(22, S.r * .8), .6); goTo(p, q.x, q.z); a.k = 'roam';
}
function botStep(G, p, dt, S, lane) {
  if (G.ph === 'count' || G.ph === 'end') { p.vx = p.vz = 0; return; }
  const a = p.ai || (p.ai = {think: rnd(0, .6), see: 0, cd: rnd(.8, 2), sk: clamp(G.skill + rnd(-.15, .17), .05, .95), path: null, tgt: null, mem: null, k: '', stay: 0, dodge: 0, dx: 0, dz: 0, stuck: 0, react: 0, strafe: 1, sT: 0, crouch: 0}), sk = a.sk, pk = perk(p); a.think -= dt; a.see -= dt; a.cd -= dt; a.react -= dt; if (a.dodge > 0) a.dodge -= dt; a.sT -= dt;
  if (a.see <= 0) { a.see = rnd(.14, .28); look(G, p, a); } if (a.think <= 0) plan(G, p, a, S); const t = a.tgt && !a.tgt.out && G.pl.includes(a.tgt) ? a.tgt : null; let ix = 0, iz = 0, jump = false, crouch = !!a.crouch, sp = (.8 + .16 * sk) * pk.sp * (p.spT > 0 ? 1.3 : 1) * (p.slow > 0 ? SLOW : 1);
  if (a.path && a.path.length) { const w = a.path[0], dx = w.x - p.x, dz = w.z - p.z, d = hyp(dx, dz); if (d < .5) a.path.shift(); if (d > .05) { ix = dx / d; iz = dz / d; } if (!a.path.length && a.k === 'hide') a.stay = G.t + rnd(6, 13); }
  else if (t && a.k === 'fight') { if (a.sT <= 0) { a.sT = rnd(.5, 1.4); a.strafe = Math.random() < .5 ? -1 : 1; } const dx = t.x - p.x, dz = t.z - p.z, d = hyp(dx, dz) || 1, f = d > 12 ? .7 : d < 4.5 ? -.8 : 0; ix = dz / d * a.strafe * .8 + dx / d * f; iz = -dx / d * a.strafe * .8 + dz / d * f; if (Math.random() < dt * .35 * (.4 + sk)) jump = true; }
  if (a.k === 'hide' && a.stay > G.t) { ix = iz = 0; if (t && hyp(t.x - p.x, t.z - p.z) < 8 && p.hp > 45) a.stay = 0; }
  if (lane && Math.abs(p.x - lane.x) < 2.3 && (lane.warn !== undefined ? lane.warn < 2 : lane.z < p.z + 1) && Math.random() < .5 + sk) { ix = p.x < lane.x ? -1 : 1; iz = 0; crouch = false; }
  if (a.dodge <= 0) for (const b of G.balls) { if (b.o === p.id) continue; const dx = p.x - b.x, dz = p.z - b.z, v = hyp(b.vx, b.vz) || 1, al = (dx * b.vx + dz * b.vz) / v, side = (dx * b.vz - dz * b.vx) / v; if (al > 0 && al < 9 && Math.abs(side) < .9) { a.dodge = .4; if (Math.random() < sk * .5) { const s = side >= 0 ? 1 : -1; a.dx = b.vz / v * s; a.dz = -b.vx / v * s; if (Math.random() < .3) jump = true; } else a.dx = a.dz = 0; break; } } if (a.dodge > 0 && (a.dx || a.dz)) { ix = a.dx; iz = a.dz; crouch = false; }
  if (pk.dj && p.air && p.vy < 1 && Math.random() < dt * 1.5) jump = true; const ox = p.x, oz = p.z, i = {x: ix, z: iz, jump, crouch, sp, dj: pk.dj}; moveBody(p, i, dt, G.walls); if (p.turn) p.yaw += p.turn; if (hyp(ix, iz) > .3 && hyp(p.x - ox, p.z - oz) < dt * 1.1) { a.stuck += dt; if (a.stuck > .35 && a.stuck < .35 + dt * 1.5) moveBody(p, {...i, jump: true}, .001, G.walls); if (a.stuck > .9) { a.path = null; a.stuck = 0; a.think = 0; a.k = ''; a.strafe *= -1; const q = freeSpot(p.x, p.z, 5, .5); goTo(p, q.x, q.z); } } else a.stuck = Math.max(0, a.stuck - dt * 2);
  const v = hyp(p.vx, p.vz), want = t ? Math.atan2(t.x - p.x, t.z - p.z) : v > .5 ? Math.atan2(p.vx, p.vz) : p.yaw, dy = wrap(want - p.yaw); p.yaw += dy * Math.min(1, dt * 9); p.ap = 0; if (!t) return; const d = hyp(t.x - p.x, t.z - p.z); p.ap = Math.atan2(t.y - p.y, d);
  if (p.hurt < .4 && p.wl > 0 && d > 5 && Math.random() < dt * (.4 + sk)) putWall(G, p); if (a.cd > 0 || a.react > 0 || Math.abs(dy) > .5 || d > 15 + sk * 9 || (a.k === 'hide' && a.stay > G.t)) return; if (p.big <= 0 && p.pw <= 0 && p.am < .95) return;
  const big = p.big > 0, s = (big ? R.bigBall : R.ball) * pk.arm, g = big ? R.gBig : R.g, o = hand(p, .3), T = d / s; let tx = t.x + t.vx * T * (.3 + sk * .6), tz = t.z + t.vz * T * (.3 + sk * .6), ty = t.y + (big ? .3 : Math.random() < sk * .35 ? bodyH(t) * .78 : bodyH(t) * .48); const er = d * ((1 - sk) * .13 + .015) + .1; tx += gauss() * er; tz += gauss() * er; ty += gauss() * er * .55;
  const P = PALMS.find(q => G.palms[q.i] <= 0 && hyp(q.x - t.x, q.z - t.z) < DUMP_R * .7 && hyp(q.x - p.x, q.z - p.z) > DUMP_R + .5); if (P && Math.random() < .1 + sk * .3) { tx = P.x; tz = P.z; ty = P.y + 2; }
  const u = aimVel(o[0], o[1], o[2], tx, ty, tz, s, g); doThrow(G, p, o, [u.vx, u.vy, u.vz], 0); a.cd = p.pw > 0 ? rnd(.2, .4) : rnd(.55, 1.25) + (1 - sk) * 1.35;
}
