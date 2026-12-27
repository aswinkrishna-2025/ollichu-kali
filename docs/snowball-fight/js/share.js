// A 1080 x 1920 story card made from the winners' photo, ready for Instagram or WhatsApp status.
import {el, modal, btn, toast} from './ui.js';
const F = '"Baloo Chettan 2", system-ui, sans-serif', LIVE = 'https://play.framedropinteractive.in/snowball-fight/';
// links that friends can open. Inside a private preview there is no address to share, so they point to the real page.
// /manjeru/ is the old address of the game. The Windows app still starts there, but it shares the new one
export const base = () => /^https?:$/.test(location.protocol) && !/claude/.test(location.hostname) ? location.origin + location.pathname.replace(/index\.html$/, '').replace(/\/manjeru\/$/, '/snowball-fight/') : LIVE;

function text(c, t, x, y, size, col, o = {}) { c.font = `${o.w || 800} ${size}px ${F}`; c.textAlign = o.al || 'center'; c.textBaseline = 'middle'; if (o.max) { while (c.measureText(t).width > o.max && size > 18) { size -= 2; c.font = `${o.w || 800} ${size}px ${F}`; } } if (o.deep) for (let i = o.deep; i > 0; i--) { c.fillStyle = o.dc || '#5560b8'; c.fillText(t, x, y + i * 2); } if (o.sh) { c.shadowColor = 'rgba(20,10,40,.65)'; c.shadowBlur = o.sh; c.shadowOffsetY = 4; } c.fillStyle = col; c.fillText(t, x, y); c.shadowColor = 'transparent'; c.shadowBlur = c.shadowOffsetY = 0; }
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); };

// d: {photo: canvas, head, sub, rows: [{name, sc, col, me}], award, tag, url}
export async function card(d) {
  const W = 1080, H = 1920, k = document.createElement('canvas'); k.width = W; k.height = H; const c = k.getContext('2d'); await document.fonts.ready;
  const p = d.photo, s = Math.max(W / p.width, H / p.height), pw = p.width * s, ph = p.height * s; c.drawImage(p, (W - pw) / 2, (H - ph) * .5, pw, ph);
  let g = c.createLinearGradient(0, 0, 0, 620); g.addColorStop(0, 'rgba(40,26,86,.94)'); g.addColorStop(.55, 'rgba(40,26,86,.5)'); g.addColorStop(1, 'rgba(40,26,86,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 620); g = c.createLinearGradient(0, H - 900, 0, H); g.addColorStop(0, 'rgba(28,16,32,0)'); g.addColorStop(.4, 'rgba(28,16,32,.8)'); g.addColorStop(1, 'rgba(28,16,32,.97)'); c.fillStyle = g; c.fillRect(0, H - 900, W, 900);
  c.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { c.globalAlpha = .25 + Math.random() * .6; c.beginPath(); c.arc(Math.random() * W, Math.random() * H, 2 + Math.random() * 7, 0, 7); c.fill(); } c.globalAlpha = 1;
  const big = (y, ...L) => { c.font = `800 172px ${F}`; const w = L.map(p => c.measureText(p[0]).width); let x = (W - w.reduce((a, b) => a + b, 0)) / 2; L.forEach((p, i) => { text(c, p[0], x, y, 172, p[1], {al: 'left', deep: 8, dc: p[2], sh: 30}); x += w[i]; }); };
  big(150, ['SNOWBALL', '#fff']); big(298, ['FIGHT ', '#fff'], ['3D', '#ffd04a', '#96520f']); text(c, d.tag, W / 2, 418, 46, '#ffe3b0', {w: 700, max: 960, sh: 12});
  text(c, d.head, W / 2, H - 760, 104, '#ffc35c', {max: 960, sh: 18}); if (d.sub) text(c, d.sub, W / 2, H - 672, 48, '#fff4e4', {w: 700, max: 960});
  let y = H - 606; for (const r of d.rows.slice(0, 4)) { rr(c, 130, y, W - 260, 74, 24); c.fillStyle = r.me ? '#ffc35c' : 'rgba(255,255,255,.13)'; c.fill(); c.beginPath(); c.arc(180, y + 37, 15, 0, 7); c.fillStyle = r.col; c.fill(); c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,.8)'; c.stroke(); text(c, r.name, 216, y + 41, 44, r.me ? '#1c1020' : '#fff4e4', {w: 700, al: 'left', max: 520}); text(c, String(r.sc), W - 166, y + 41, 48, r.me ? '#1c1020' : '#fff4e4', {al: 'right'}); y += 84; }
  if (d.award) { rr(c, 130, y + 4, W - 260, 84, 26); c.fillStyle = 'rgba(192,64,122,.85)'; c.fill(); text(c, d.award, W / 2, y + 49, 44, '#fff', {max: W - 320}); }
  text(c, d.url.replace(/^https?:\/\//, '').replace(/\/$/, ''), W / 2, H - 116, 46, '#fff4e4', {max: 960}); text(c, '@framedropinteractive', W / 2, H - 58, 38, '#e0a070', {w: 700});
  return k;
}
export async function shareCard(k, msg, name) {
  const blob = await new Promise(r => k.toBlob(r, 'image/jpeg', .92)); if (!blob) return; const file = new File([blob], name + '.jpg', {type: 'image/jpeg'});
  let can = false; try { can = !!(navigator.canShare && navigator.canShare({files: [file]})); } catch {}
  const url = URL.createObjectURL(blob);
  modal((b, close) => {
    const im = el('img'); im.src = url; im.alt = 'Story card'; im.style.maxHeight = '56vh'; im.style.width = 'auto'; im.style.margin = '0 auto'; b.append(im);
    if (can) b.append(btn('gold', 'Share to your story', 'Instagram, WhatsApp status', async () => { try { await navigator.share({files: [file], text: msg}); close(); } catch {} }));
    b.append(btn(can ? 'glass' : 'gold', 'Save picture', '', () => { const a = el('a'); a.href = url; a.download = file.name; a.click(); }), btn('wa', 'Challenge a friend', 'WhatsApp', () => wa(msg)));
  }, {closed: () => setTimeout(() => URL.revokeObjectURL(url), 3000)});
}
export function wa(msg) { window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank', 'noopener'); }
export async function copy(t) { try { await navigator.clipboard.writeText(t); } catch { const a = el('textarea'); a.value = t; document.body.append(a); a.select(); try { document.execCommand('copy'); } catch {} a.remove(); } toast('Link copied 📋'); }
