// How a body moves: run, crouch, slide, jump, bounce. The same code moves your own player and the computer players.
import {STEP, TRAMPS, collide, floorAt, roofAt, onIce, carousel} from './map.js';

export const MV = {r: .4, run: 6.1, crouch: 2.8, sneak: 1.7, slide: 9.6, slideT: .72, jump: 6.6, g: 18, bounce: 10.6};
export const bodyH = b => b.sl > 0 ? .85 : b.cr ? 1.05 : 1.5;
export const body = (x = 0, y = 0, z = 0) => ({x, y, z, vx: 0, vy: 0, vz: 0, kx: 0, kz: 0, air: 0, cr: 0, sl: 0, slc: 0, coy: 0, turn: 0, dj: 0});
const hyp = Math.hypot;

// i: {x, z} which way to go (length 0 to 1), jump, crouch, sp: speed times this, dj: may jump again in the air. Gives back what happened: 1 landed, 2 jumped, 4 bounced, 8 started to slide, 16 jumped in the air
export function moveBody(b, i, dt, W) { let e = 0; const n = Math.max(1, Math.ceil(dt * 60 - .01)); b.turn = 0; for (let k = 0; k < n; k++) { e |= step(b, i, dt / n, W); i.jump = false; } return e; }
function step(b, i, dt, W) {
  let e = 0; const sp = MV.run * (i.sp ?? 1), v0 = hyp(b.vx, b.vz), ice = !b.air && b.y < .15 && onIce(b.x, b.z); b.slc -= dt; b.coy = b.air ? b.coy - dt : .1;
  if (b.sl > 0) { b.sl -= dt; if (!i.crouch || v0 < 2 || b.sl <= 0) { b.sl = 0; b.slc = .55; } }
  else if (i.crouch && !b.cr && !b.air && v0 > sp * .62 && b.slc <= 0) { b.sl = ice ? 1.35 : MV.slideT; const k = MV.slide * Math.min(1.25, i.sp ?? 1) / v0; b.vx *= k; b.vz *= k; e |= 8; }
  b.cr = i.crouch && !b.air && b.sl <= 0 ? 1 : 0; const top = b.cr ? MV.crouch : sp;
  if (b.sl > 0) { const f = Math.exp(-dt * (ice ? .35 : 1.05)); b.vx = b.vx * f + i.x * dt * 5; b.vz = b.vz * f + i.z * dt * 5; } else { const k = 1 - Math.exp(-dt * (b.air ? 3.4 : ice ? 2.3 : 13)); b.vx += (i.x * top - b.vx) * k; b.vz += (i.z * top - b.vz) * k; }
  if (i.jump && (!b.air || b.coy > 0) && b.vy <= .1) { b.vy = MV.jump; b.air = 1; b.coy = 0; if (b.sl > 0) { b.sl = 0; b.slc = .4; } e |= 2; } else if (i.jump && i.dj && b.air && !b.dj && b.vy < 4.2) { b.vy = MV.jump * .95; b.dj = 1; e |= 16; }
  b.x += (b.vx + b.kx) * dt; b.z += (b.vz + b.kz) * dt; const kf = Math.exp(-dt * 5.5); b.kx *= kf; b.kz *= kf; if (!b.air) b.turn += carousel(b, dt); const h = bodyH(b); collide(b, MV.r, b.y, h, W);
  const f = floorAt(b.x, b.z, b.y, .2, W);
  if (b.air) {
    b.vy -= MV.g * dt; b.y += b.vy * dt; if (b.vy > 0) { const r = roofAt(b.x, b.z, b.y, h); if (r && b.y + h > r) { b.y = r - h; b.vy = 0; } }
    if (b.y <= f) { b.y = f; if (b.vy <= 0) { if (b.vy < -2) e |= 1; b.air = 0; b.vy = 0; b.dj = 0; } }
  } else if (f < b.y - STEP) { b.air = 1; b.vy = 0; } else b.y = f;
  if (!b.air && b.y > .3 && b.y < 3) for (const t of TRAMPS) if (Math.abs(b.y - t.y1) < .08 && hyp(b.x - t.x, b.z - t.z) < t.r + .15) { b.vy = MV.bounce; b.air = 1; b.coy = 0; b.sl = 0; b.dj = 0; e |= 4; break; }
  return e;
}
