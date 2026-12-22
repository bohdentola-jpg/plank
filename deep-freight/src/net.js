// Online play. The host's browser runs the game; friends connect straight to it over WebRTC.
// Two channels each: "sure" (ordered, for events and the floor) and "fast" (newest wins, for movement).
// Voice goes to the host, who passes each voice on, so everyone needs just one connection.
const V = 4, API = 'api/room', sleep = (ms) => new Promise((r) => setTimeout(r, ms)), uid = (n = 20) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
export class NetError extends Error {}
async function api(m) {
  let r; try { r = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ v: V, ...m }) }); } catch { throw new NetError('Cannot reach the lobby server. Check your connection.'); }
  const j = await r.json().catch(() => null); if (!j) throw new NetError('Online play needs the Netlify version of this game.'); if (!r.ok) throw Object.assign(new NetError(j.error || 'Something went wrong'), { status: r.status }); return j;
}
const gathered = (pc) => new Promise((ok) => { if (pc.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, 2500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); });
const post = (ch, m) => { if (ch?.readyState === 'open') try { ch.send(JSON.stringify(m)); } catch { /* closing */ } };
const read = (e, f) => { if (typeof e.data !== 'string' || e.data.length > 2e5) return; let m; try { m = JSON.parse(e.data); } catch { return; } f(m); };

export class Host {
  constructor(on) { this.on = on; this.peers = new Map(); this.mic = null; }
  async open() { const r = await api({ do: 'open' }); Object.assign(this, r); this.live = true; this.poll(); return this.code; }
  async poll() {
    let fails = 0; while (this.live) {
      if (this.on.room()) try { const r = await api({ do: 'poll', code: this.code, secret: this.secret }); fails = 0; for (const k of r.knocks) this.admit(k); } catch (e) { if (e.status === 403 || ++fails > 20) { this.on.closed?.(e.message); return; } }
      else try { await api({ do: 'poll', code: this.code, secret: this.secret }).then((r) => r.knocks.forEach((k) => this.refuse(k, 'That crew is full.'))); } catch { /* next time */ }
      await sleep(this.on.busy() ? 5000 : 2000);
    }
  }
  refuse(k, why) { return api({ do: 'answer', code: this.code, secret: this.secret, id: k.id, refuse: why }).catch(() => {}); }
  async admit(k) {
    if (this.seen?.has(k.id)) return; if (this.banned?.has(k.who)) { this.refuse(k, 'The host let you off here.'); return; } (this.seen ||= new Set()).add(k.id); const c = { id: k.id, who: k.who, pc: new RTCPeerConnection({ iceServers: this.ice }) }, pc = c.pc;
    pc.ondatachannel = (e) => { const ch = e.channel; if (ch.label === 'sure') { c.sure = ch; ch.onopen = () => this.ready(c, k); if (ch.readyState === 'open') this.ready(c, k); ch.onclose = () => this.gone(c); } else c.fast = ch; ch.onmessage = (ev) => { c.at = performance.now(); read(ev, (m) => c.pid && this.on.message(c.pid, m)); }; };
    pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) this.gone(c); };
    try {
      await pc.setRemoteDescription({ type: 'offer', sdp: k.offer }); c.lines = pc.getTransceivers(); c.lines.forEach((t, i) => { t.direction = i ? 'sendonly' : 'sendrecv'; }); if (this.mic) c.lines[0]?.sender.replaceTrack(this.mic);
      await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc); await api({ do: 'answer', code: this.code, secret: this.secret, id: k.id, answer: pc.localDescription.sdp }); setTimeout(() => { if (!c.pid) this.gone(c); }, 25000);
    } catch { this.gone(c); }
  }
  ready(c, k) {
    if (c.pid || c.dead) return; for (const o of [...this.peers.values()]) if (o.who === c.who) this.gone(o); const pid = this.on.join({ name: k.name, hat: k.hat, who: c.who }); if (!pid) { post(c.sure, { k: 'bye', why: 'That crew is full.' }); setTimeout(() => this.gone(c), 300); return; }
    c.pid = pid; c.at = performance.now(); this.peers.set(pid, c); if (c.lines[0]) this.on.voice(pid, c.lines[0].receiver.track); post(c.sure, { k: 'hi', pid }); this.on.welcome(pid); this.patch();
  }
  // decide whose voice goes down which line, and tell each friend
  patch() { for (const c of this.peers.values()) { const others = [...this.peers.values()].filter((o) => o !== c).slice(0, 2); c.lines.slice(1).forEach((t, i) => t.sender.replaceTrack(others[i]?.lines[0]?.receiver.track || null).catch(() => {})); post(c.sure, { k: 'lines', l: [this.on.me(), ...others.map((o) => o.pid)] }); } }
  setMic(t) { this.mic = t; for (const c of this.peers.values()) c.lines[0]?.sender.replaceTrack(t).catch(() => {}); }
  sure(pid, m) { post(this.peers.get(pid)?.sure, m); } all(m) { const s = JSON.stringify(m); for (const c of this.peers.values()) if (c.sure?.readyState === 'open') try { c.sure.send(s); } catch { /* closing */ } }
  fast(m) { const s = JSON.stringify(m); for (const c of this.peers.values()) if (c.fast?.readyState === 'open' && c.fast.bufferedAmount < 60000) try { c.fast.send(s); } catch { /* closing */ } }
  check() { const t = performance.now(); for (const c of [...this.peers.values()]) if (t - c.at > 12000) this.gone(c); }
  kick(pid) { const c = this.peers.get(pid); if (!c) return; (this.banned ||= new Set()).add(c.who); post(c.sure, { k: 'bye', why: 'The host let you off here.' }); setTimeout(() => this.gone(c), 300); }
  gone(c) { if (c.dead) return; c.dead = true; try { c.pc.close(); } catch { /* already */ } if (c.pid && this.peers.get(c.pid) === c) { this.peers.delete(c.pid); this.on.left(c.pid); this.patch(); } }
  close() { this.live = false; this.all({ k: 'bye', why: 'The host closed the lift.' }); for (const c of [...this.peers.values()]) setTimeout(() => this.gone(c), 200); if (this.code) api({ do: 'close', code: this.code, secret: this.secret }).catch(() => {}); }
}

export class Guest {
  constructor(code, me, on) { this.code = code; this.me = me; this.on = on; this.mic = null; try { this.who = sessionStorage.getItem('df-who') || uid(); sessionStorage.setItem('df-who', this.who); } catch { this.who = uid(); } }
  async connect() {
    const { ice } = await api({ do: 'look', code: this.code }), pc = this.pc = new RTCPeerConnection({ iceServers: ice }), id = uid(); let settle; const opened = new Promise((ok, no) => { settle = { ok, no }; }); opened.catch(() => {});
    this.sureCh = pc.createDataChannel('sure'); this.fastCh = pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 }); this.lines = [pc.addTransceiver('audio', { direction: 'sendrecv' }), pc.addTransceiver('audio', { direction: 'recvonly' }), pc.addTransceiver('audio', { direction: 'recvonly' })]; if (this.mic) this.lines[0].sender.replaceTrack(this.mic);
    for (const ch of [this.sureCh, this.fastCh]) ch.onmessage = (e) => read(e, (m) => { if (pc !== this.pc) return; this.at = performance.now(); if (m.k === 'hi') settle.ok(m.pid); if (m.k === 'bye') { this.over = true; settle.no(new NetError(m.why)); this.on.bye(m.why); return this.close(); } if (m.k === 'lines') { m.l.forEach((pid, i) => this.lines[i] && this.on.voice(pid, this.lines[i].receiver.track)); return; } this.on.message(m); });
    const lost = () => { if (pc !== this.pc || this.over) return; settle.no(new NetError('Lost the host.')); if (this.in) { this.in = false; this.again(); } }; this.sureCh.onclose = lost; pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') lost(); };
    await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); await api({ do: 'knock', code: this.code, id, who: this.who, offer: pc.localDescription.sdp, ...this.me() });
    let a; for (let i = 0; i < 28 && !a && !this.over; i++) { await sleep(i < 6 ? 700 : 1200); const r = await api({ do: 'wait', code: this.code, id }); if (r.refuse) throw new NetError(r.refuse); a = r.answer; } if (this.over) throw new NetError('Cancelled'); if (!a) throw new NetError('The host did not answer. Are they still in the game?');
    await pc.setRemoteDescription({ type: 'answer', sdp: a }); const t = setTimeout(() => settle.no(new NetError('Found the host, but could not connect directly. A strict network on either side can block this. Try another connection, or let someone else host.')), 20000); try { this.pid = await opened; } finally { clearTimeout(t); } this.in = true; this.at = performance.now(); return this.pid;
  }
  async again() { this.on.retry(true); for (let i = 0; i < 4 && !this.over; i++) { try { try { this.pc.close(); } catch { /* already */ } await this.connect(); this.on.retry(false); return; } catch (e) { if (e.status === 404) break; await sleep(1500 * (i + 1)); } } if (!this.over) { this.over = true; this.on.bye('Lost the host, and could not get back in.'); } }
  check() { if (this.in && performance.now() - this.at > 9000) { this.in = false; this.again(); } }
  setMic(t) { this.mic = t; this.lines?.[0]?.sender.replaceTrack(t).catch(() => {}); }
  sure(m) { post(this.sureCh, m); } fast(m) { if ((this.fastCh?.bufferedAmount || 0) < 30000) post(this.fastCh, m); }
  close() { this.over = true; this.in = false; const pc = this.pc; setTimeout(() => { try { pc?.close(); } catch { /* already */ } }, 100); }
}
