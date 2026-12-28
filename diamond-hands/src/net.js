// Three ways to share a table, one interface:
//   LocalNet  - alone, nothing leaves the page
//   WsNet     - serve.py relays between everyone who opened its URL
//   RoomNet   - the claude.ai `room` capability relays between people viewing the artifact
// One player is the host and runs the Sim. If they leave, someone else is promoted.
//
// net.action(a)        me -> host, reliable and ordered
// net.cast(m, vol)     host -> everyone else; vol = droppable
// net.sendTo(peer, m)  host -> one player
// net.pose(arr)        me -> everyone, droppable; read others from net.poses
// callbacks: onRole(isHost), onMsg(m), onAction(peer, a), onLeave(peer), onStatus(text)
class Base {
  constructor() { this.poses = new Map(); this.id = 'me'; this.isHost = false; this.kind = 'solo'; }
  onRole() {} onMsg() {} onAction() {} onLeave() {} onStatus() {}
  action(a) { if (this.isHost) queueMicrotask(() => this.onAction(this.id, a)); else this._toHost(a); }
  _toHost() {} cast() {} sendTo() {} pose() {}
  pump() {} // called ~20x a second from a worker, so it keeps going in a background tab
}

export class LocalNet extends Base {
  async start() { this.isHost = true; this.onRole(true); }
}

export class WsNet extends Base {
  constructor() { super(); this.kind = 'server'; }
  static async who() {
    const c = new AbortController(); setTimeout(() => c.abort(), 1500);
    const r = await fetch('who', { signal: c.signal });
    if (!r.ok) throw new Error('no table server');
    return r.json();
  }
  start(name) {
    return new Promise((res, rej) => {
      const ws = this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
      const t = setTimeout(() => { ws.close(); rej(new Error('timeout')); }, 5000);
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.sys === 'welcome') { clearTimeout(t); this.id = m.id; this.host = m.host; this.raw('*', { name }); this.role(); res(); }
        else if (m.sys === 'host') { this.host = m.id; this.role(); }
        else if (m.sys === 'left') { this.poses.delete(m.id); if (this.isHost) this.onLeave(m.id); }
        else if (m.d?.o) this.poses.set(m.from, { p: m.d.o, at: performance.now() });
        else if (m.d?.a) { if (this.isHost) this.onAction(m.from, m.d.a); }
        else if (m.d?.m && m.from === this.host) this.onMsg(m.d.m);
      };
      ws.onclose = () => { clearTimeout(t); rej(new Error('closed')); this.onStatus('lost'); };
    });
  }
  role() { this.isHost = this.host === this.id; this.onRole(this.isHost); }
  raw(to, d) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify({ to, d })); }
  _toHost(a) { this.raw(this.host, { a }); }
  cast(m) { this.raw('*', { m }); }
  sendTo(p, m) { this.raw(p, { m }); }
  pose(o) { this.raw('*', { o }); }
}

// Room messages are small, capped and may drop, so: actions ride in my presence until the
// host acknowledges them, and host broadcasts are numbered packets that clients can re-request.
const PART = 1500, HEARTBEAT = 600;
export class RoomNet extends Base {
  constructor(room) {
    super();
    Object.assign(this, { room, kind: 'room', ready: false, q: [], n: 0, hostPeer: null, epoch: 0, claim: null, out: [], log: new Map(), seq: 0, acks: {}, want: null, next: null, held: new Map(), parts: [], left: new Map() });
  }
  static players(room) { return room.peers().filter((p) => !p.sameTab && p.presence.in); }
  async start(name) {
    const { room } = this;
    await new Promise((r) => { const t = setTimeout(r, 2500), off = room.onPeers((c) => { if (c.peers.some((p) => p.sameTab)) setTimeout(() => { clearTimeout(t); off(); r(); }, 1200); }, r); });
    this.id = room.peers().find((p) => p.sameTab)?.peer;
    if (!this.id) throw new Error('not in the room');
    this.canHost = await room.emit('g', { hi: 1 }).then(() => true, () => false);
    room.presence({ in: 1, name, ch: this.canHost ? 1 : 0 }).catch(() => {});
    room.on('g', (m) => this.packet(m));
    room.onPeers((c) => this.peers(c));
    this.ready = true;
    this.elect(true);
    if (!this.hostPeer && !this.canHost) { this.ready = false; room.presence({ in: null }).catch(() => {}); throw new Error('nobody can host'); }
  }
  hostOf() {
    let best = null;
    for (const p of this.room.peers()) {
      const h = p.sameTab ? this.claim : p.presence.host;
      if (!h || !(h.e >= 1)) continue;
      if (!best || h.e > best.h.e || (h.e === best.h.e && (h.t < best.h.t || (h.t === best.h.t && p.peer < best.p)))) best = { p: p.peer, h };
    }
    return best;
  }
  elect(first = false) {
    const b = this.hostOf();
    if (b) this.epoch = Math.max(this.epoch, b.h.e);
    if (b && b.p !== this.hostPeer) {
      this.hostPeer = b.p; this.gone = 0;
      const was = this.isHost; this.isHost = b.p === this.id;
      if (was && !this.isHost) { this.claim = null; this.room.presence({ host: null, ack: null, mobs: null }).catch(() => {}); }
      if (!this.isHost) { this.next = null; this.stuckOn = undefined; this.held.clear(); this.parts = []; this.q = []; this.sendQ(); }
      this.onRole(this.isHost);
      return;
    }
    if (b) { this.gone = 0; return; }
    this.gone ||= performance.now();
    const cands = this.room.peers().filter((p) => p.sameTab ? this.canHost : p.presence.in && p.presence.ch).map((p) => p.peer).sort();
    if (this.canHost && cands[0] === this.id && (first || performance.now() - this.gone > 3000)) {
      this.claim = { e: this.epoch + 1, t: Date.now() };
      Object.assign(this, { seq: 0, out: [], acks: {} }); this.log.clear();
      this.room.presence({ host: this.claim, q: null, want: null }).catch(() => {});
      this.elect();
    }
  }
  peers(c) {
    for (const p of c.left) { this.poses.delete(p.peer); this.left.set(p.peer, performance.now()); }
    for (const p of c.peers) {
      if (p.sameTab) continue;
      this.left.delete(p.peer);
      const s = p.presence;
      if (Array.isArray(s.o) && s.o.length >= 6 && s.o.every(Number.isFinite)) this.poses.set(p.peer, { p: s.o, at: performance.now() });
      if (this.isHost) {
        const done = this.acks[p.peer] ?? 0;
        if (Array.isArray(s.q)) for (const [n, a] of s.q) if (n > (this.acks[p.peer] ?? 0)) { this.acks[p.peer] = n; this.onAction(p.peer, a); }
        if ((this.acks[p.peer] ?? 0) !== done) this.room.presence({ ack: { ...this.acks } }).catch(() => {});
        if (Array.isArray(s.want)) for (const n of s.want.slice(0, 12)) { const k = this.log.get(n); if (k && performance.now() - k.at > 400) { k.at = performance.now(); this.out.unshift(k.p); } else if (!k && n < this.seq) this.onAction(p.peer, { a: 'resync' }); }
      } else if (p.peer === this.hostPeer) {
        const got = s.ack?.[this.id] ?? 0;
        if (this.q.length && this.q[0][0] <= got) { this.q = this.q.filter(([n]) => n > got); this.sendQ(); }
        if (s.mobs && s.mobs !== this.mobs) { this.mobs = s.mobs; this.onMsg({ k: 'mobs', l: s.mobs }); }
        if (s.host && s.seq > (this.next ?? Infinity) - 1) this.gap(s.seq);
      }
    }
    this.elect();
  }
  _toHost(a) { this.q.push([++this.n, a]); this.sendQ(); }
  sendQ() { this.room.presence({ q: this.q.slice(0, 24) }).catch(() => {}); }
  pose(o) { this.room.presence({ o }).catch(() => {}); }
  cast(m, vol) { if (vol && m.k === 'mobs') this.room.presence({ mobs: m.l }).catch(() => {}); else this.enqueue(m, null); }
  sendTo(peer, m) { this.enqueue(m, peer); }
  enqueue(m, to) {
    const last = this.batch;
    if (last && last.to === to && last.size < 900 && m.k !== 'snap') { last.list.push(m); last.size += JSON.stringify(m).length; return; }
    this.flushBatch();
    this.batch = { to, list: [m], size: JSON.stringify(m).length };
  }
  flushBatch() {
    if (!this.batch) return;
    const { list, to } = this.batch; this.batch = null;
    const s = JSON.stringify(list).replace(/[\u0080-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
    const n = Math.ceil(s.length / PART), snap = list[0].k === 'snap' ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const p = { e: this.claim.e, s: this.seq++, i, n, d: s.slice(i * PART, (i + 1) * PART), ...(to ? { to } : {}), ...(snap ? { snap } : {}) };
      this.log.set(p.s, { p, at: 0 }); this.log.delete(p.s - 500);
      this.out.push(p);
    }
  }
  pump() {
    if (!this.ready) return;
    for (const [peer, t] of this.left) if (performance.now() - t > 4000) { this.left.delete(peer); if (this.isHost) { delete this.acks[peer]; this.onLeave(peer); } }
    if (!this.hostPeer || this.gone || !this.room.peers().some((p) => p.peer === this.hostPeer)) { if (this.hostPeer && !this.room.peers().some((p) => p.peer === this.hostPeer)) { this.hostPeer = null; this.isHost = false; } this.elect(); }
    if (!this.isHost) {
      // no snapshot yet, or a hole that re-requests can't fill: start over from a fresh one
      const t = performance.now(), stuck = this.next === null || this.held.size > 0;
      if (!stuck || this.next !== this.stuckOn) { this.stuckOn = this.next; this.stuckAt = t; }
      if (stuck && this.hostPeer && t - this.stuckAt > (this.next === null ? 2500 : 6000)) { this.stuckAt = t; this.next = null; this.parts = []; this._toHost({ a: 'resync' }); }
      return;
    }
    this.flushBatch();
    const p = this.out.shift();
    if (p) { const k = this.log.get(p.s); if (k) k.at = performance.now(); this.room.emit('g', p).catch(() => {}); }
    if (performance.now() - (this.beat || 0) > HEARTBEAT) { this.beat = performance.now(); if (!this.out.length) this.room.presence({ seq: this.seq }).catch(() => {}); }
  }
  gap(upTo) {
    if (this.next === null || performance.now() - (this.asked || 0) < 500) return;
    const want = []; for (let s = this.next; s < upTo && want.length < 12; s++) if (!this.held.has(s)) want.push(s);
    this.asked = performance.now();
    this.room.presence({ want: want.length ? want : null }).catch(() => {});
  }
  packet(m) {
    const p = m.data;
    if (this.isHost || m.peer !== this.hostPeer || !p || !Number.isInteger(p.s) || p.e !== this.epoch) return;
    if (p.snap && p.i === 0 && (!p.to || p.to === this.id) && (this.next === null || p.s > this.next + 60)) { this.next = p.s; this.parts = []; for (const s of this.held.keys()) if (s < p.s) this.held.delete(s); }
    if (this.next === null || p.s < this.next) return;
    this.held.set(p.s, p);
    while (this.held.has(this.next)) {
      const q = this.held.get(this.next); this.held.delete(this.next++);
      if (q.i === 0) this.parts = [];
      this.parts.push(q.d);
      if (q.i === q.n - 1) {
        const s = this.parts.join(''); this.parts = [];
        if (!q.to || q.to === this.id) { let l; try { l = JSON.parse(s); } catch { continue; } l.forEach((x) => this.onMsg(x)); }
      }
    }
    if (this.held.size) this.gap(Math.max(...this.held.keys()));
  }
}
