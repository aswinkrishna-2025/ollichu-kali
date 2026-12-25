// Every way to play: mouse and keyboard, touch, and a game controller. All of them end up in the same few numbers in I.
import {$} from './ui.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, hyp = Math.hypot, now = () => performance.now() / 1000;
// mx, mz: run right and forward (-1..1). lx, ly: how far to turn since last time. taps: single throws
export const I = {mx: 0, mz: 0, lx: 0, ly: 0, fire: false, crouch: false, taps: 0, touch: matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches, pad: false, locked: false, free: false, play: false, sens: 1, inv: false};
const on = {}; export const bind = o => Object.assign(on, o), call = (k, ...a) => on[k] && on[k](...a);
const cv = $('c'), keys = new Set(), body = document.body; let fm = false, ft = false, joy = null, eye = null, ct = false, mine = false, ex = .5, ey = .5, inside = false;
const mode = (touch, pad) => { if (pad !== I.pad) { I.pad = pad; body.classList.toggle('pad', pad); } if (touch !== I.touch) { I.touch = touch; body.classList.toggle('touch', touch); if (touch) I.free = false; call('device'); } }; body.classList.toggle('touch', I.touch);

// ---------------- mouse ----------------
export function lock() { if (I.touch || I.pad || I.locked) return; if (!cv.requestPointerLock) { I.free = true; return; } try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => { I.free = true; }); } catch { I.free = true; } } // free: the page may not hold the mouse, so turning works by moving it, and at the edges
export function unlock() { fm = false; I.free = false; if (document.pointerLockElement) { mine = true; document.exitPointerLock(); } }
document.addEventListener('pointerlockchange', () => { const was = I.locked; I.locked = document.pointerLockElement === cv; if (I.locked) { I.free = false; mine = false; } else { fm = false; if (was && !mine) call('lost'); mine = false; } }); document.addEventListener('pointerlockerror', () => { I.free = true; });
addEventListener('mousemove', e => { if (I.touch) return; ex = e.clientX / innerWidth; ey = e.clientY / innerHeight; inside = e.target === cv; if (!I.play || !(I.locked || I.free)) return; if (I.pad) mode(false, false); const k = .0022 * I.sens, dx = e.movementX || 0, dy = e.movementY || 0; if (Math.abs(dx) > 420 || Math.abs(dy) > 420) return; I.lx += dx * k; I.ly += dy * k; });
document.addEventListener('mouseleave', () => { inside = false; });
cv.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse') { mode(false, false); if (!I.play) return; e.preventDefault(); if (!I.locked && !I.free) { lock(); if (e.button === 0) call('click'); return; } if (e.button === 0) { fm = true; I.taps++; call('click'); } else if (e.button === 2) call('wall'); return; }
  mode(true, false); if (!I.play) return; try { cv.setPointerCapture(e.pointerId); } catch {} const q = {id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: now(), m: 0}; if (e.clientX < innerWidth * .44 && !joy) { joy = q; stick(); } else if (!eye) eye = q;
});
const TL = () => 4.4 / Math.max(620, Math.min(innerWidth, 1100)) * I.sens; // a swipe over the right half turns you around
cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') return; if (joy && joy.id === e.pointerId) { joy.x = e.clientX; joy.y = e.clientY; const l = hyp(joy.x - joy.x0, joy.y - joy.y0); if (l > 58) { joy.x0 += (joy.x - joy.x0) * (1 - 58 / l); joy.y0 += (joy.y - joy.y0) * (1 - 58 / l); } stick(); } else if (eye && eye.id === e.pointerId) drag(eye, e); });
function drag(q, e) { const dx = e.clientX - q.x, dy = e.clientY - q.y, sp = hyp(dx, dy), k = TL() * (sp > 14 ? 1.35 : 1); q.x = e.clientX; q.y = e.clientY; q.m += sp; if (I.play) { I.lx += dx * k; I.ly += dy * k * .8; } }
const up = e => { if (e.pointerType === 'mouse') { if (e.button === 0) fm = false; return; } if (joy && joy.id === e.pointerId) { joy = null; stick(); } else if (eye && eye.id === e.pointerId) { if (e.type === 'pointerup' && now() - eye.t < .22 && eye.m < 12 && I.play) { I.taps++; call('click'); } eye = null; } }; addEventListener('pointerup', up); addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
function stick() { const s = $('stick'); s.style.opacity = joy ? 1 : 0; if (joy) { s.style.transform = `translate(${joy.x0}px,${joy.y0}px)`; s.firstElementChild.style.transform = `translate(${joy.x - joy.x0}px,${joy.y - joy.y0}px)`; } }

// ---------------- buttons on a phone ----------------
const press = (id, down, off) => { const b = $(id); let q = null; b.addEventListener('pointerdown', e => { e.preventDefault(); if (e.pointerType !== 'mouse') mode(true, false); if (!I.play) return; q = {id: e.pointerId, x: e.clientX, y: e.clientY, m: 0}; try { b.setPointerCapture(e.pointerId); } catch {} b.classList.add('on'); down(); }); b.addEventListener('pointermove', e => { if (q && q.id === e.pointerId) drag(q, e); }); const u = e => { if (q && q.id === e.pointerId) { q = null; if (id !== 'tDuck') b.classList.remove('on'); off && off(); } }; b.addEventListener('pointerup', u); b.addEventListener('pointercancel', u); b.addEventListener('contextmenu', e => e.preventDefault()); };
press('tFire', () => { ft = true; I.taps++; }, () => { ft = false; }); press('tJump', () => { ct = false; $('tDuck').classList.remove('on'); call('jump'); }); press('tDuck', () => { ct = !ct; }, () => $('tDuck').classList.toggle('on', ct)); press('tWall', () => call('wall')); press('tHide', () => call('hide'));

// ---------------- keyboard ----------------
addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') return; if (e.ctrlKey || e.metaKey || e.altKey) return; const c = e.code; if (c === 'Escape' || c === 'KeyP') { if (!I.locked && !e.repeat) call('menu'); return; } if (!I.play) return; if (I.touch || I.pad) mode(false, false);
  if (c === 'Space' || c.startsWith('Arrow') || c === 'Tab') e.preventDefault(); keys.add(c); if (e.repeat) return; if (c === 'Space') call('jump'); else if (c === 'KeyQ') call('wall'); else if (c === 'KeyE') call('hide'); else if (/^Digit[1-6]$/.test(c)) call('emote', +c[5] - 1); else if (c === 'KeyF' || c === 'Enter') { I.taps++; call('click'); }
});
addEventListener('keyup', e => keys.delete(e.code)); const drop = () => { keys.clear(); fm = ft = false; joy = eye = null; stick(); }; addEventListener('blur', drop);
export const reset = () => { drop(); ct = false; I.lx = I.ly = I.taps = 0; $('tDuck').classList.remove('on'); };

// ---------------- game controller ----------------
let pb = [], padF = false, padC = false, navT = 0; const dead = v => Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84;
const shown = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }; function nav(d) { const top = ['modal', 'pick', 'end', 'out', 'lobby', 'title'].map($).find(e => e && !e.hidden && shown(e)); if (!top) return; const L = [...top.querySelectorAll('button,a,input')].filter(shown); if (!L.length) return; const i = L.indexOf(document.activeElement); if (d === 0) { (i >= 0 ? L[i] : L.find(b => b.classList.contains('gold')) || L[0]).click(); return; } L[i < 0 ? 0 : (i + d + L.length) % L.length].focus(); }
function gamepad(dt) {
  const L = navigator.getGamepads ? navigator.getGamepads() : []; let g = null; for (const q of L) if (q && q.connected && q.buttons.length > 9) { g = q; break; } if (!g) { padF = padC = false; if (I.pad) mode(false, false); return null; }
  const b = g.buttons.map(q => q.pressed || q.value > .45), hit = i => b[i] && !pb[i], ax = [0, 1, 2, 3].map(i => dead(g.axes[i] || 0)); if (!I.pad && (b.some(Boolean) || ax.some(v => Math.abs(v) > .35))) { mode(false, true); call('any'); }
  if (!I.pad) { pb = b; return null; } let r = null; if (hit(9)) call('menu');
  if (I.play) { if (hit(0)) call('jump'); if (hit(1)) padC = true; if (!b[1]) padC = false; if (hit(2)) call('wall'); if (hit(3)) call('hide'); const f = b[7] || b[5]; if (f && !(pb[7] || pb[5])) { I.taps++; call('click'); } padF = f; for (let i = 0; i < 4; i++) if (hit(12 + i)) call('emote', i); const c = v => v * Math.abs(v); I.lx += c(ax[2]) * 3.7 * dt * I.sens; I.ly += c(ax[3]) * 2.3 * dt * I.sens; r = {x: ax[0], z: -ax[1]}; }
  else { padF = padC = false; navT -= dt; const d = b[13] || b[15] || ax[1] > .5 ? 1 : b[12] || b[14] || ax[1] < -.5 ? -1 : 0; if (d && navT <= 0) { nav(d); navT = .22; } if (!d) navT = 0; if (hit(0)) { call('any'); nav(0); } if (hit(1)) call('back'); } pb = b; return r;
}

export function poll(dt) {
  const g = gamepad(dt); let x = 0, z = 0; if (joy) { const dx = joy.x - joy.x0, dy = joy.y - joy.y0, l = hyp(dx, dy); if (l > 7) { const k = clamp((l - 7) / 30, .25, 1); x = dx / l * k; z = -dy / l * k; } }
  if (keys.has('KeyW') || keys.has('ArrowUp')) z++; if (keys.has('KeyS') || keys.has('ArrowDown')) z--; if (keys.has('KeyA')) x--; if (keys.has('KeyD')) x++; if (g) { x += g.x; z += g.z; } const l = hyp(x, z); if (l > 1) { x /= l; z /= l; } I.mx = x; I.mz = z;
  if (I.play) { if (keys.has('ArrowLeft')) I.lx -= 2.3 * dt * I.sens; if (keys.has('ArrowRight')) I.lx += 2.3 * dt * I.sens; if (I.free && inside) { const e = ex < .1 ? ex - .1 : ex > .9 ? ex - .9 : 0; I.lx += e * 26 * dt * I.sens; } }
  I.fire = I.play && (fm || ft || padF || keys.has('KeyF') || keys.has('Enter')); I.crouch = I.play && (ct || padC || keys.has('KeyC') || keys.has('ShiftLeft') || keys.has('ShiftRight')); if (!I.play) { I.mx = I.mz = 0; I.taps = 0; I.lx = I.ly = 0; }
}
export const stand = () => { if (ct) { ct = false; $('tDuck').classList.remove('on'); } };
