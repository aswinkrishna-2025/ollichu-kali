// Live district leaderboard with no server of our own.
// Every player keeps a grow-only table: playerId -> {district: [goals, shots]} (a G-counter).
// Totals are the sum over players. Tables merge by taking the max per player and district, so any
// two copies can be merged in any order and nobody's goals are counted twice.
// Players meet on the public PeerJS broker at a hub id that rotates every 2 minutes (like the
// Ollichu Kali online counter). The first browser to arrive becomes the hub, collects everyone's
// tables and sends back the merged one. Each browser saves the merged table, so the scores
// survive when everyone leaves and come back with the next player.
import {Peer} from 'peerjs';

const KEY = 'jf_lb_v1', ME = 'jf_me';
const PFX = 'framedrop-jillafight-v1-';
const inArtifact = !!(window.claude && typeof window.claude.use === 'function');
function peerOpts() { const q = new URLSearchParams(location.search).get('ps'); if (q) { const [h, pt] = q.split(':'); return {host: h, port: +pt, path: '/', secure: false, debug: 0}; } return {debug: 0}; }
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

const valid = e => e && typeof e === 'object' && !Array.isArray(e);
// Keeps an entry sane: known district ids only, whole numbers, goals never above shots, and a
// ceiling so one edited browser can't swamp the board.
function clean(entry, ids) {
  const o = {};
  if (!valid(entry)) return o;
  for (const k of Object.keys(entry)) {
    if (!ids.has(k)) continue; const v = entry[k]; if (!Array.isArray(v)) continue;
    const s = Math.min(5000, Math.max(0, Math.floor(+v[1] || 0))); const g = Math.min(s, Math.max(0, Math.floor(+v[0] || 0)));
    if (s) o[k] = [g, s];
  }
  return o;
}

export function createBoard(ids, onChange) {
  const idSet = new Set(ids);
  let me = localStorage.getItem(ME); if (!me) { me = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); try { localStorage.setItem(ME, me); } catch (e) {} }
  const T = load(KEY, {}); for (const p of Object.keys(T)) { T[p] = clean(T[p], idSet); if (!Object.keys(T[p]).length) delete T[p]; }
  let online = 1, live = false, peer = null, conn = null, hubConns = null;

  function totals() {
    const t = {}; for (const id of ids) t[id] = [0, 0];
    for (const p of Object.keys(T)) for (const [k, [g, s]] of Object.entries(T[p])) { t[k][0] += g; t[k][1] += s; }
    return t;
  }
  const emit = () => onChange && onChange({tot: totals(), online, live, players: Object.keys(T).length});
  // merge one player's entry; returns true when something grew
  function mergeEntry(p, e) {
    if (typeof p !== 'string' || p.length > 24) return false;
    e = clean(e, idSet); let grew = false; const cur = T[p] || (T[p] = {});
    for (const [k, [g, s]] of Object.entries(e)) { const c = cur[k] || [0, 0]; if (s > c[1] || g > c[0]) { cur[k] = [Math.max(g, c[0]), Math.max(s, c[1])]; grew = true; } }
    if (!Object.keys(cur).length) delete T[p];
    return grew;
  }
  function mergeAll(m) { if (!valid(m)) return []; const g = []; for (const p of Object.keys(m).slice(0, 50000)) if (mergeEntry(p, m[p])) g.push(p); return g; }
  let saveT = null; const persist = () => { clearTimeout(saveT); saveT = setTimeout(() => save(KEY, T), 300); };

  // ── network ──
  const EP = +new URLSearchParams(location.search).get('oep') || 120000, SLOTS = 3; let stopped = false, timer = null, iv = null, ep = -1;
  const hid = (e, k) => PFX + e + '-' + k;
  const later = (f, ms) => { clearTimeout(timer); timer = setTimeout(() => { if (!stopped) f(); }, ms); };
  const reset = () => { clearInterval(iv); iv = null; if (peer) try { peer.destroy(); } catch (e) {} peer = null; conn = null; hubConns = null; live = false; };
  const tx = (c, m) => { if (c && c.open) try { c.send(m); } catch (e) {} };
  const dbg = (...a) => { if (window.__jfDbg) console.log('[lb]', ...a); };
  function client(k) {
    dbg('client', k);
    if (k >= SLOTS) { reset(); emit(); return; }
    reset(); const p = peer = new Peer(peerOpts()); let got = false, last = 0;
    const fail = () => { if (p === peer) client(k + 1); };
    p.on('open', () => {
      const c = p.connect(hid(ep, k), {serialization: 'json', reliable: true});
      c.on('open', () => { got = true; conn = c; live = true; last = Date.now(); clearTimeout(timer); tx(c, {m: T}); emit();
        iv = setInterval(() => { if (Date.now() - last > 14000) return fail(); tx(c, {hb: 1}); }, 4000); });
      c.on('data', d => { last = Date.now(); if (!d) return;
        let ch = false;
        if (d.m) ch = mergeAll(d.m).length > 0;
        if (d.e) ch = mergeEntry(d.e[0], d.e[1]) || ch;
        if (d.n) { online = d.n; ch = true; }
        if (ch) { persist(); emit(); } });
      c.on('close', () => { if (p === peer) { live = false; emit(); later(() => hub(k), Math.random() * 1500); } });
      later(() => { if (!got) fail(); }, 7000);
    });
    p.on('error', e => { dbg('cerr', e.type); if (p !== peer) return; if (e.type === 'peer-unavailable') later(() => hub(k), Math.random() * 800); else if (!got) later(fail, 1000); });
  }
  function hub(k) {
    dbg('hub', k);
    reset(); const p = peer = new Peer(hid(ep, k), peerOpts()); const conns = hubConns = new Map();
    const count = () => { online = conns.size + 1; for (const c of conns.keys()) tx(c, {n: online}); emit(); };
    p.on('open', () => { clearTimeout(timer); live = true; count(); iv = setInterval(() => { const t = Date.now(); for (const [c, s] of conns) if (t - s > 25000 || !c.open) conns.delete(c); count(); }, 5000); });
    p.on('connection', c => {
      c.on('open', () => { conns.set(c, Date.now()); tx(c, {m: T}); count(); });
      c.on('data', d => { conns.set(c, Date.now()); if (!d) return;
        let grew = [];
        if (d.m) grew = mergeAll(d.m);
        if (d.e && mergeEntry(d.e[0], d.e[1])) grew.push(d.e[0]);
        if (grew.length) { persist(); emit();
          // send what grew to everyone else (a whole table only when a lot changed)
          const out = grew.length > 40 ? {m: T} : null;
          for (const o of conns.keys()) { if (o === c) continue; if (out) tx(o, out); else for (const g of grew) tx(o, {e: [g, T[g]]}); }
        } });
      const gone = () => { if (conns.delete(c)) count(); }; c.on('close', gone); c.on('error', gone);
    });
    p.on('disconnected', () => { try { p.reconnect(); } catch (e) {} });
    p.on('error', e => { dbg('herr', e.type); if (p !== peer) return; if (e.type === 'unavailable-id') later(() => client(k), 300 + Math.random() * 700); });
  }
  const tick = () => { if (stopped) return; const e = Math.floor(Date.now() / EP); if (e !== ep) { ep = e; clearTimeout(timer); timer = setTimeout(() => { if (!stopped) client(0); }, 300 + Math.random() * 2500); } };
  let tk = null;
  if (!inArtifact && !new URLSearchParams(location.search).has('offline')) { tick(); tk = setInterval(tick, 1000); }

  return {
    me,
    totals,
    get online() { return online; }, get live() { return live; },
    // one shot by this player for district d
    shot(d, goal) {
      if (!idSet.has(d)) return; const e = T[me] || (T[me] = {}); const c = e[d] || (e[d] = [0, 0]); c[1]++; if (goal) c[0]++;
      save(KEY, T); emit();
      const m = {e: [me, T[me]]};
      if (conn) tx(conn, m);
      if (hubConns) for (const o of hubConns.keys()) tx(o, m);
    },
    mine() { return T[me] || {}; },
    refresh: emit,
    stop() { stopped = true; clearInterval(tk); clearTimeout(timer); reset(); },
    _T: T,
  };
}
