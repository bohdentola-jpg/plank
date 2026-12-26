// Two ways to reach other players behind one small interface:
//   state(obj)  latest-wins snapshot, sent often     event(obj)  one-off moment
//   onState(id, obj)  onEvent(id, obj)  onLeave(id)  id  close()
// Everything received is untrusted: consumers validate every field.
const CODE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newCode = () => { const b = crypto.getRandomValues(new Uint8Array(5)); return [...b].map((v) => CODE[v % CODE.length]).join(''); };
export const cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
class Base { constructor() { this.onState = this.onEvent = this.onLeave = this.onLost = () => {}; this.id = null; } state() {} event() {} close() {} }
export class Solo extends Base { constructor() { super(); this.id = 'me'; this.kind = 'solo'; } }

// The relay in server.py: it stamps each message with its sender's id
class Socket extends Base {
  constructor() { super(); this.kind = 'relay'; }
  open(code) { return new Promise((ok, no) => { const w = this.w = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws?room=' + encodeURIComponent(code)); const t = setTimeout(() => { w.close(); no(new Error('The server did not answer.')); }, 5000); w.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.t === 'id') { clearTimeout(t); this.id = String(m.id); ok(this); } else if (m.t === 'full') { clearTimeout(t); no(new Error('That room is full.')); } else if (m.t === 'bye') this.onLeave(String(m.id)); else if (m.t === 's') this.onState(String(m.id), m.d); else if (m.t === 'e') this.onEvent(String(m.id), m.d); }; w.onerror = () => { clearTimeout(t); no(new Error('No multiplayer server here.')); }; w.onclose = () => { clearTimeout(t); if (this.id && !this.done) this.onLost(); }; }); }
  send(t, d) { if (this.w.readyState === 1 && (t === 'e' || this.w.bufferedAmount < 65536)) this.w.send(JSON.stringify({ t, d })); }
  state(d) { this.send('s', d); } event(d) { this.send('e', d); } close() { this.done = true; this.w?.close(); }
}
// The room shared by everyone who has the published page open
let roomP = null; const room = () => (roomP ||= globalThis.claude?.use ? Promise.race([globalThis.claude.use('room').catch(() => null), new Promise((r) => setTimeout(() => r(null), 12000))]) : Promise.resolve(null));
class Shared extends Base {
  constructor() { super(); this.kind = 'room'; this.un = []; }
  async open(code) {
    const R = await room(); if (!R) throw new Error('Live rooms are not available in this view.'); const r = this.r = await R.join('ember-' + code.toLowerCase()); const mine = () => (r.peers().find((p) => p.sameTab) || {}).peer; for (let i = 0; i < 60 && !(this.id = mine()); i++) await new Promise((q) => setTimeout(q, 100)); if (!this.id) throw new Error('The room did not answer.');
    this.un.push(r.on('fx', (m) => { if (!m.sameTab && m.kind === 'viewer') this.onEvent(m.peer, m.data); }, () => this.onLost()), r.onPeers((c) => { for (const p of [...c.joined, ...c.updated]) if (!p.sameTab && p.kind === 'viewer' && p.presence.s) this.onState(p.peer, p.presence.s); for (const p of c.left) this.onLeave(p.peer); })); return this;
  }
  state(d) { this.r?.presence({ s: d }).catch(() => {}); } event(d) { this.r?.emit('fx', d).catch((e) => { if (e?.code === 'not_permitted' && !this.denied) { this.denied = true; this.onDenied?.(); } }); } close() { this.done = true; for (const u of this.un) u(); this.r?.leave().catch(() => {}); }
}
export async function transport() { // which one this page can use, if any
  if (globalThis.claude?.use) return (await room()) ? 'room' : null; if (!/^https?:$/.test(location.protocol)) return null; try { const r = await fetch('api/emberline', { cache: 'no-store' }); return r.ok && (await r.json()).relay ? 'relay' : null; } catch { return null; }
}
export async function connect(code) { const k = await transport(); if (!k) throw new Error('No multiplayer connection here. Start the game with server.py to play with other people.'); return (k === 'room' ? new Shared() : new Socket()).open(code); }
