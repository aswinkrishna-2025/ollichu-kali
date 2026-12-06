// Transports: Claude live room (when opened as an artifact) or PeerJS (anywhere else).
import {Peer} from 'peerjs';

export const inArtifact = !!(window.claude && typeof window.claude.use === 'function');
let roomP = null;
function getRoom() { if (!inArtifact) return Promise.resolve(null); if (!roomP) roomP = Promise.race([window.claude.use('room').catch(() => null), new Promise(r => setTimeout(() => r(null), 10000))]); return roomP; }
function peerOpts() { const q = new URLSearchParams(location.search).get('ps'); if (q) { const [h, pt] = q.split(':'); return {host: h, port: +pt, path: '/', secure: false, debug: 0}; } return {debug: 0}; }
async function roomJoin(room, code) { try { return await room.join('ok-' + code.toLowerCase()); } catch (e) { return room; } }
const PFX = 'ollichukali-';

export async function makeHost(code, h) {
  const room = await getRoom();
  if (room) {
    const R = await roomJoin(room, code);
    R.presence({role: 'host', code}).catch(() => {});
    const seen = new Set();
    R.onPeers(ch => {
      for (const p of ch.peers) { if (p.sameTab || p.kind !== 'viewer') continue; const pr = p.presence; if (pr && pr.role === 'pl' && pr.code === code && pr.in) { seen.add(p.peer); h.onMsg(p.peer, pr.in); } }
      for (const p of ch.left) if (seen.has(p.peer)) { seen.delete(p.peer); h.onLeave(p.peer); }
    });
    return {kind: 'room', send(s) { R.presence({role: 'host', code, s}).catch(() => {}); }, close() { if (R !== room) R.leave().catch(() => {}); else R.presence({role: null, code: null, s: null}).catch(() => {}); }};
  }
  if (inArtifact) throw new Error('Online games could not connect on this page. Playing with bots still works.');
  return new Promise((res, rej) => {
    const peer = new Peer(PFX + code.toLowerCase(), peerOpts()); const conns = new Set(); let ok = false;
    const to = setTimeout(() => { if (!ok) { peer.destroy(); rej(new Error('Could not reach the game server. Try again.')); } }, 12000);
    peer.on('open', () => { ok = true; clearTimeout(to); res({kind: 'peer', send(s) { for (const c of conns) if (c.open) try { c.send(s); } catch (e) {} }, close() { peer.destroy(); }}); });
    peer.on('error', e => { if (!ok) { clearTimeout(to); peer.destroy(); rej(new Error(e.type === 'unavailable-id' ? 'retry' : 'Could not open a game: ' + e.type)); } });
    peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) {} });
    peer.on('connection', c => { conns.add(c); c.on('data', d => h.onMsg(c.peer, d)); const gone = () => { if (conns.delete(c)) h.onLeave(c.peer); }; c.on('close', gone); c.on('error', gone); });
  });
}

const nf = (m) => Object.assign(new Error(m), {code: 'none'});
export async function makeClient(code, h, first, probe) {
  const room = await getRoom();
  if (room) {
    const R = await roomJoin(room, code); let me = null, lastPres = null, hadHost = false;
    const api = {kind: 'room', key: null, send(m) { R.presence({role: 'pl', code, in: m}).catch(() => {}); }, close() { if (R !== room) R.leave().catch(() => {}); else R.presence({role: null, code: null, in: null}).catch(() => {}); }};
    const found = new Promise((res, rej) => {
      const to = setTimeout(() => rej(nf('No game found with code ' + code + '.')), probe ? 5000 : 12000);
      R.onPeers(ch => {
        if (!me) { const m = ch.peers.find(p => p.sameTab); if (m) { me = m.peer; api.key = me; } }
        const host = ch.peers.filter(p => !p.sameTab && p.presence && p.presence.role === 'host' && p.presence.code === code).sort((a, b) => a.peer < b.peer ? -1 : 1)[0];
        if (host) { if (!hadHost && me) { hadHost = true; clearTimeout(to); res(api); } if (host.presence !== lastPres && host.presence.s) { lastPres = host.presence; h.onSnap(host.presence.s); } }
        else if (hadHost && ch.left.length) h.onGone();
      });
    });
    api.send(first);
    return found;
  }
  if (inArtifact) throw new Error('Online games could not connect on this page.');
  return new Promise((res, rej) => {
    const peer = new Peer(peerOpts()); let done = false;
    const fail = (m, none) => { if (!done) { done = true; clearTimeout(to); peer.destroy(); rej(none ? nf(m) : new Error(m)); } };
    const to = setTimeout(() => fail('No game found with code ' + code + '.', true), probe ? 8000 : 14000);
    peer.on('error', e => { if (e.type === 'peer-unavailable') fail('No game found with code ' + code + '.', true); else if (!done) fail('Connection problem: ' + e.type); });
    peer.on('open', id => {
      const c = peer.connect(PFX + code.toLowerCase(), {serialization: 'json', reliable: false});
      c.on('open', () => { done = true; clearTimeout(to); try { c.send(first); } catch (e) {} res({kind: 'peer', key: id, send(m) { if (c.open) try { c.send(m); } catch (e) {} }, close() { peer.destroy(); }}); });
      c.on('data', d => h.onSnap(d)); c.on('close', () => h.onGone());
    });
  });
}

// Live "players online" counter. Every 2 minutes all tabs meet at a fresh hub id on the PeerJS
// server (so a frozen or unreachable hub can only block one window). The first tab to arrive
// becomes the hub and broadcasts how many tabs are connected; if a hub never answers, try the next slot.
export function onlineCounter(onCount) {
  if (inArtifact) return () => {};
  onCount(1);
  const EP = +new URLSearchParams(location.search).get('oep') || 120000, SLOTS = 3; let peer = null, stopped = false, timer = null, iv = null, ep = -1;
  const id = (e, k) => PFX + 'online-v2-' + e + '-' + k;
  const later = (f, ms) => { clearTimeout(timer); timer = setTimeout(() => { if (!stopped) f(); }, ms); };
  const reset = () => { clearInterval(iv); iv = null; if (peer) try { peer.destroy(); } catch (e) {} peer = null; };
  function client(k) {
    if (k >= SLOTS) { reset(); return; }
    reset(); const p = peer = new Peer(peerOpts()); let got = false, last = 0;
    const fail = () => { if (p === peer) client(k + 1); };
    p.on('open', () => {
      const c = p.connect(id(ep, k), {serialization: 'json'});
      c.on('open', () => { got = true; last = Date.now(); clearTimeout(timer); iv = setInterval(() => { if (Date.now() - last > 12000) return fail(); if (c.open) try { c.send({hb: 1}); } catch (e) {} }, 4000); });
      c.on('data', d => { last = Date.now(); if (d && d.n) onCount(d.n); });
      c.on('close', () => { if (p === peer) later(() => hub(k), Math.random() * 1500); });
      later(() => { if (!got) fail(); }, 7000);
    });
    p.on('error', e => { if (p !== peer) return; if (e.type === 'peer-unavailable') later(() => hub(k), Math.random() * 800); else if (!got) later(fail, 1000); });
  }
  function hub(k) {
    reset(); const p = peer = new Peer(id(ep, k), peerOpts()); const conns = new Map();
    const send = () => { const n = conns.size + 1; onCount(n); for (const c of conns.keys()) if (c.open) try { c.send({n}); } catch (e) {} };
    p.on('open', () => { clearTimeout(timer); send(); iv = setInterval(() => { const t = Date.now(); for (const [c, s] of conns) if (t - s > 25000 || !c.open) conns.delete(c); send(); }, 4000); });
    p.on('connection', c => { c.on('open', () => { conns.set(c, Date.now()); send(); }); c.on('data', () => conns.set(c, Date.now())); const gone = () => { if (conns.delete(c)) send(); }; c.on('close', gone); c.on('error', gone); });
    p.on('disconnected', () => { try { p.reconnect(); } catch (e) {} });
    p.on('error', e => { if (p !== peer) return; if (e.type === 'unavailable-id') later(() => client(k), 300 + Math.random() * 700); });
  }
  const tick = () => { if (stopped) return; const e = Math.floor(Date.now() / EP); if (e !== ep) { ep = e; clearTimeout(timer); timer = setTimeout(() => { if (!stopped) client(0); }, 300 + Math.random() * 2500); } };
  tick(); const tk = setInterval(tick, 1000);
  return () => { stopped = true; clearInterval(tk); clearTimeout(timer); reset(); };
}
