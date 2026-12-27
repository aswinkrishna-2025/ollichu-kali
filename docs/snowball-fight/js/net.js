// Friends play, phone to phone, no game server. A room code is a meeting point: whoever gets there first runs the
// game, everyone else connects to them. If that phone goes away the next friend in line carries on from where it was.
const GENS = 4, rid = n => Array.from({length: n}, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.random() * 31 | 0]).join(''), T = () => performance.now();
export const newCode = () => Array.from({length: 4}, () => 'ABCDEFGHJKMNPRSTUVWXYZ'[Math.random() * 22 | 0]).join('');
export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
const wait = ms => new Promise(r => setTimeout(r, ms));

export class Room {
  // prefix: keeps this game's rooms apart. on: {hello(), join(hk, hello), leave(hk), msg(hk, m), host(resume), client(), snap(m), state(s), rank()}
  constructor(prefix, on) { this.px = prefix; this.on = on; this.hk = rid(9); this.role = 'idle'; this.code = ''; this.gen = 0; this.conns = new Map(); this.up = null; this.self = null; this.hp = null; this.run = 0; this.rtt = 80; this.last = 0; this.pub = false; this.lastTick = T(); }
  get online() { return this.role === 'host' || this.role === 'client'; }
  set(s) { this.st = s; this.on.state && this.on.state(s); }
  id(code, g) { return this.px + code + '-' + g; }

  // ---------- plumbing ----------
  selfPeer() { // a peer used only for calling others
    if (this.self && this.self.open && !this.self.destroyed) return Promise.resolve(this.self);
    if (this.selfP) return this.selfP;
    return this.selfP = new Promise((ok, no) => {
      let P; try { P = new window.Peer(this.px + 'c' + rid(12), {debug: 0}); } catch (e) { this.selfP = null; return no(e); }
      const to = setTimeout(() => { this.selfP = null; try { P.destroy(); } catch {} no(new Error('offline')); }, 9000); this.waiters = this.waiters || new Map();
      P.on('open', () => { clearTimeout(to); this.self = P; this.selfP = null; ok(P); });
      P.on('error', e => { const m = String(e && e.message || ''); if (e.type === 'peer-unavailable') { for (const [id, f] of this.waiters) if (m.includes(id)) f(); return; } if (!P.open) { clearTimeout(to); this.selfP = null; try { P.destroy(); } catch {} no(e); } });
      P.on('disconnected', () => { if (this.self === P && !P.destroyed) setTimeout(() => { try { if (P.disconnected && !P.destroyed) P.reconnect(); } catch {} }, 1200); });
    });
  }
  // knock on several doors at once; the first host that lets us in wins
  async probe(code, gens, ms = 4500) {
    const run = this.run, P = await this.selfPeer(); if (run !== this.run) return null;
    return new Promise(done => {
      let left = gens.length, over = false, full = false; const cs = [];
      const fin = r => { if (over) return; over = true; clearTimeout(to); for (const c of cs) { this.waiters.delete(c.id); if (!r || c.conn !== r.conn) try { c.conn && c.conn.close(); } catch {} } done(r || (full ? 'full' : null)); };
      const out = c => { if (c.out) return; c.out = true; if (--left <= 0) fin(null); }; const to = setTimeout(() => fin(null), ms);
      for (const g of gens) {
        const c = {id: this.id(code, g), g}; cs.push(c); this.waiters.set(c.id, () => out(c)); let conn; try { conn = P.connect(c.id, {serialization: 'json', reliable: false}); } catch { conn = null; } if (!conn) { out(c); continue; } c.conn = conn;
        conn.on('open', () => { try { conn.send({k: 'hi', hk: this.hk, h: this.on.hello()}); } catch {} });
        conn.on('data', m => { if (!m || typeof m !== 'object') return; if (over) { if (this.up === conn) this.fromHost(m); return; } if (m.k === 'wel') fin({conn, gen: g}); else if (m.k === 'full') { full = true; out(c); } });
        conn.on('close', () => { if (!over) out(c); else if (this.up === conn) this.lost(); }); conn.on('error', () => { if (!over) out(c); else if (this.up === conn) this.lost(); });
      }
    });
  }
  claim(code, g) { // open the door ourselves. true: it is ours, false: somebody has it
    const run = this.run; return new Promise((ok, no) => {
      let P, done = false; try { P = new window.Peer(this.id(code, g), {debug: 0}); } catch (e) { return no(e); } const to = setTimeout(() => { if (!done) { done = true; try { P.destroy(); } catch {} no(new Error('offline')); } }, 9000);
      P.on('open', () => { if (done) return; done = true; clearTimeout(to); if (run !== this.run) { P.destroy(); return ok(false); } this.hp = P; this.gen = g; ok(true); });
      P.on('error', e => { if (e.type === 'unavailable-id') { if (!done) { done = true; clearTimeout(to); try { P.destroy(); } catch {} ok(false); } return; } if (!done && (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error' || e.type === 'browser-incompatible')) { done = true; clearTimeout(to); try { P.destroy(); } catch {} no(e); } });
      P.on('connection', c => this.guest(c)); P.on('disconnected', () => { if (this.hp === P && !P.destroyed) setTimeout(() => { try { if (this.hp === P && P.disconnected && !P.destroyed) P.reconnect(); } catch {} }, 1500); });
    });
  }

  // ---------- coming in ----------
  async enter(code, create) { // a friends room
    const run = ++this.run; this.drop(); this.code = code; this.pub = false; this.set('joining');
    try {
      if (create && await this.claim(code, 0)) return this.hosting(false); if (run !== this.run) return;
      for (let g = 0; g < GENS; g++) {
        const h = await this.probe(code, g ? [g] : [0, 1, 2, 3], g ? 3500 : 5000); if (run !== this.run) { h && h.conn && h.conn.close(); return; } if (h === 'full') return this.set('full'); if (h) return this.joined(h);
        const mine = await this.claim(code, g); if (run !== this.run) return; if (mine) return this.hosting(false);
        const again = await this.probe(code, [g], 3500); if (run !== this.run) { again && again.conn && again.conn.close(); return; } if (again === 'full') return this.set('full'); if (again) return this.joined(again);
      } this.set('offline');
    } catch { if (run === this.run) this.set('offline'); }
  }
  async quick() { // play with anyone who is around: try the public yards one by one, open the first empty one
    const run = ++this.run; this.drop(); this.pub = true; this.set('joining'); const sh = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1]), rng = (a, b) => Array.from({length: b - a + 1}, (_, i) => a + i), order = [1, 2, 3, ...sh(rng(4, 12)).slice(0, 4), ...sh(rng(13, 60)).slice(0, 3)];
    try {
      for (const n of order) { const code = 'PUB' + n; this.code = code; const h = await this.probe(code, [0, 1], 3600); if (run !== this.run) { h && h.conn && h.conn.close(); return; } if (h === 'full') continue; if (h) return this.joined(h);
        for (const g of [0, 1]) { const mine = await this.claim(code, g); if (run !== this.run) return; if (mine) return this.hosting(false); const k = await this.probe(code, [g], 2600); if (run !== this.run) { k && k.conn && k.conn.close(); return; } if (k && k !== 'full') return this.joined(k); if (k === 'full') break; } }
      this.set('offline');
    } catch { if (run === this.run) this.set('offline'); }
  }
  joined(h) { this.up = h.conn; this.gen = h.gen; this.role = 'client'; this.last = T(); this.pingT = 0; this.set('client'); this.on.client(); }
  hosting(resume) { this.role = 'host'; this.lastTick = T(); this.set('host'); this.on.host(resume); }

  // ---------- running the room ----------
  guest(c) {
    let hk = null; const bye = () => { if (hk && this.conns.get(hk)?.c === c) { this.conns.delete(hk); this.on.leave(hk); } };
    c.on('data', m => {
      if (!m || typeof m !== 'object') return;
      if (m.k === 'hi') { if (this.role !== 'host' || typeof m.hk !== 'string' || !/^[a-z0-9]{6,14}$/.test(m.hk)) return; const had = this.conns.get(m.hk); if (!had && !this.on.join(m.hk, m.h || {})) { try { c.send({k: 'full'}); } catch {} setTimeout(() => { try { c.close(); } catch {} }, 600); return; }
        hk = m.hk; this.conns.set(hk, {c, last: T()}); if (had && had.c !== c) try { had.c.close(); } catch {} try { c.send({k: 'wel'}); } catch {} return; }
      if (!hk) return; const e = this.conns.get(hk); if (!e || e.c !== c) return; e.last = T(); if (m.k === 'p') { try { c.send({k: 'q', t: m.t}); } catch {} return; } this.on.msg(hk, m);
    }); c.on('close', bye); c.on('error', bye);
  }
  broadcast(m, must) { for (const e of this.conns.values()) { const d = e.c.dataChannel; if (!e.c.open || (!must && d && d.bufferedAmount > 24000)) continue; try { e.c.send(m); } catch {} } }
  send(m) { const c = this.up; if (this.role === 'client' && c && c.open && !(c.dataChannel && c.dataChannel.bufferedAmount > 24000)) try { c.send(m); return true; } catch {} return false; }
  fromHost(m) { this.last = T(); if (m.k === 'q') { const r = T() - m.t; if (r >= 0 && r < 5000) this.rtt += (r - this.rtt) * .3; return; } if (m.k === 'bye') { this.bye = true; return this.lost(); } this.on.snap(m); }

  // ---------- when somebody disappears ----------
  tick() { // a few times a second
    const t = T(), gap = t - this.lastTick; this.lastTick = t;
    if (this.role === 'client') { if (t - this.last > 5000) return this.lost(); if (t - (this.pingT || 0) > 1000) { this.pingT = t; this.send({k: 'p', t}); } }
    if (this.role === 'host') { for (const [hk, e] of this.conns) if (t - e.last > 8000 + Math.min(gap, 4000)) { this.conns.delete(hk); try { e.c.close(); } catch {} this.on.leave(hk); } if (gap > 4000 && !this.pub) this.reunite(); }
  }
  async lost() {
    if (this.role !== 'client') return; const run = ++this.run, code = this.code, g0 = this.gen, c = this.up; this.up = null; this.role = 'lost'; try { c && c.close(); } catch {} this.set('reconnecting'); const rank = Math.max(0, this.on.rank()), t0 = T(), nx = (g0 + 1) % GENS, gone = this.bye; this.bye = false;
    try {
      if (!(gone && rank === 0)) for (;;) { const h = await this.probe(code, gone ? [nx] : [g0, nx], 2400); if (run !== this.run) { h && h.conn && h.conn.close(); return; } if (h && h !== 'full') return this.joined(h); if (T() - t0 > rank * 2300) break; await wait(350); if (run !== this.run) return; }
      for (const g of [nx, (g0 + 2) % GENS, (g0 + 3) % GENS]) { if (await this.claim(code, g)) { if (run !== this.run) return; return this.hosting(true); } if (run !== this.run) return; const h = await this.probe(code, [g], 3000); if (run !== this.run) return; if (h && h !== 'full') return this.joined(h); }
      this.role = 'idle'; this.set('offline');
    } catch { if (run === this.run) { this.role = 'idle'; this.set('offline'); } }
  }
  async reunite() { // our phone slept while hosting: did the others carry on without us?
    const run = this.run, g0 = this.gen, code = this.code; if (this.role !== 'host' || this.reu) return; this.reu = true;
    try { const h = await this.probe(code, [1, 2, 3].map(d => (g0 + d) % GENS), 3500); this.reu = false; if (!h || h === 'full') return; if (run !== this.run || this.role !== 'host' || this.conns.size) { try { h.conn.close(); } catch {} return; } const P = this.hp; this.hp = null; try { P && P.destroy(); } catch {} this.joined(h); } catch { this.reu = false; }
  }
  drop() { // leave politely
    if (this.role === 'host') this.broadcast({k: 'bye'}, true); const up = this.up, hp = this.hp, cs = [...this.conns.values()]; this.up = null; this.hp = null; this.conns = new Map(); this.role = 'idle'; if (up) try { up.close(); } catch {} if (hp) setTimeout(() => { for (const e of cs) try { e.c.close(); } catch {} try { hp.destroy(); } catch {} }, 120);
  }
  close() { this.run++; this.drop(); this.code = ''; this.pub = false; this.set('idle'); }
  leaveNow() { this.run++; try { if (this.role === 'host') this.broadcast({k: 'bye'}, true); } catch {} try { this.up && this.up.close(); } catch {} try { this.hp && this.hp.destroy(); } catch {} try { this.self && this.self.destroy(); } catch {} }
}

// keeps time even when this tab is in the background, so a friend's game does not freeze because the host checked a message
export function ticker(ms, f) {
  let w = null, iv = 0; try { const u = URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], {type: 'text/javascript'})); w = new Worker(u); w.onmessage = f; w.onerror = () => { w = null; iv = iv || setInterval(f, ms); }; } catch { iv = setInterval(f, ms); } return () => { w && w.terminate(); clearInterval(iv); };
}
