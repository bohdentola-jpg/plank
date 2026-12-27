// Online League. The host runs the real match; everyone else sends inputs, plays back
// snapshots a tenth of a second behind, and predicts their own athlete so running feels immediate.
//
// Two ways to connect, both reduced to "publish my latest state, read everyone else's":
//   RoomLink - pages hosted as a claude.ai artifact share a named room
//   RtcLink  - anywhere else, a direct WebRTC channel set up by swapping two codes
import { V, clamp, damp, flatten, perp, lerp } from './util.js';
import { Athlete } from './athlete.js';
import { OFF_PLAYS, DEF_PLAYS } from './ai.js';
import { STADIUMS } from './stadiums.js';
import { TEAMS } from './teams.js';

export const MAX_PLAYERS = 4;
const num = (v, a, b, d = 0) => (Number.isFinite(+v) ? clamp(+v, a, b) : d);
const text = (v, n = 16) => String(v ?? '').replace(/[^\p{L}\p{N} .'_-]/gu, '').trim().slice(0, n);
export const cleanName = (v) => text(v) || 'Player';
export const newCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.random() * 23 | 0]).join('');

/* ----------------------------------------------------------------- links */
let roomNS;
/** The hosted page's shared room, or null when this copy is not running inside one. */
export function room() {
  if (roomNS === undefined) roomNS = (async () => { try { const c = self.claude; if (!c?.use) return null; return await Promise.race([c.use('room'), new Promise((r) => setTimeout(() => r(null), 12000))]); } catch { return null; } })();
  return roomNS;
}
/** Games other people on this page are hosting right now. */
export function openGames(ns) {
  return ns.peers().filter((p) => !p.sameTab && p.presence?.gl && typeof p.presence.gl === 'object').map((p) => { const g = p.presence.gl; return { code: text(g.code, 4).toUpperCase(), name: cleanName(g.name), what: text(g.what, 40), n: num(g.n, 1, MAX_PLAYERS, 1) }; }).filter((g) => /^[A-Z]{4}$/.test(g.code)).slice(0, 20);
}
export class RoomLink {
  static async open(code) { const ns = await room(); if (!ns) throw new Error('This page cannot reach other players.'); const l = new RoomLink(); l.ns = ns; l.code = code; l.r = await ns.join('gl-' + code.toLowerCase()); return l; }
  advertise(info) { this.ns.presence({ gl: info }).catch(() => {}); }
  set(d) { this.r.presence({ d }).catch((e) => { this.err = e; }); }
  peers() { return this.r.peers().filter((p) => p.kind !== 'agent').map((p) => ({ id: p.peer, me: p.sameTab, d: p.presence?.d })); }
  close() { this.advertise(null); this.r.leave().catch(() => {}); }
}

const pack64 = async (o) => { const s = new Blob([JSON.stringify(o)]).stream().pipeThrough(new CompressionStream('deflate-raw')), b = new Uint8Array(await new Response(s).arrayBuffer()); return b64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unpack64 = async (t) => { const b = un64(t.trim().replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/')); return JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()); };
export const canRtc = () => typeof RTCPeerConnection === 'function' && typeof CompressionStream === 'function';
export class RtcLink {
  constructor() { this.p = new Map(); this.mine = null; this.n = 0; }
  pc() { return new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }); }
  static gather(pc) { return new Promise((ok) => { if (pc.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, 3000); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); }); }
  wire(id, pc, ch) { const o = { pc, ch, d: undefined, q: -1, open: false }; this.p.set(id, o); ch.onopen = () => { o.open = true; if (this.mine) this.push(o); }; ch.onclose = () => { this.p.delete(id); }; pc.onconnectionstatechange = () => { if (/failed|closed/.test(pc.connectionState)) this.p.delete(id); }; ch.onmessage = (e) => { if (e.data.length > 16000) return; try { const m = JSON.parse(e.data); if (m.q > o.q) { o.q = m.q; o.d = m.d; } } catch { /* not ours */ } }; return o; }
  push(o) { if (o.open && o.ch.bufferedAmount < 20000) o.ch.send(JSON.stringify({ q: this.n, d: this.mine })); }
  /** Host: an invite code for one friend. */
  async invite() { const pc = this.pc(), id = 'g' + Math.random().toString(36).slice(2, 7), ch = pc.createDataChannel('gl', { ordered: false, maxRetransmits: 0 }); this.pend = { pc, id, o: this.wire(id, pc, ch) }; await pc.setLocalDescription(await pc.createOffer()); await RtcLink.gather(pc); return pack64(pc.localDescription); }
  async accept(code) { if (!this.pend) throw new Error('Make an invite first.'); await this.pend.pc.setRemoteDescription(await unpack64(code)); this.pend = null; }
  /** Guest: turn an invite into the reply the host pastes back. */
  async join(code) { const pc = this.pc(); this.guest = true; await pc.setRemoteDescription(await unpack64(code)); pc.ondatachannel = (e) => { this.wire('host', pc, e.channel); }; await pc.setLocalDescription(await pc.createAnswer()); await RtcLink.gather(pc); return pack64(pc.localDescription); }
  advertise() {}
  set(d) { this.mine = d; this.n++; for (const o of this.p.values()) this.push(o); }
  peers() { return [{ id: 'me', me: true, d: this.mine }, ...[...this.p].filter(([, o]) => o.open).map(([id, o]) => ({ id, me: false, d: o.d }))]; }
  close() { for (const o of this.p.values()) o.pc.close(); this.p.clear(); }
}

/* --------------------------------------------------------------- packing */
function b64(b) { let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); }
function un64(t) { const s = atob(t), b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); return b; }
const STATE = ['run', 'dive', 'getup', 'down', 'fly'], BSTATE = ['held', 'pass', 'loose'], SZ = 23, PH = ['intro', 'presnap', 'live', 'dead', 'td', 'final'];
export function packAthletes(A) {
  const b = new Uint8Array(A.length * SZ), v = new DataView(b.buffer);
  A.forEach((a, i) => {
    let o = i * SZ; for (const k of 'xyz') { v.setInt16(o, clamp(Math.round(a.pos[k] * 100), -32767, 32767)); o += 2; }
    for (const k of 'xyz') v.setInt8(o++, Math.round(a.up[k] * 127)); for (const k of 'xyz') v.setInt8(o++, Math.round(a.fwd[k] * 127)); for (const k of 'xyz') v.setInt8(o++, clamp(Math.round(a.vel[k] * 2.5), -127, 127));
    b[o++] = Math.max(0, STATE.indexOf(a.state)) | (a.grounded ? 8 : 0) | (a.out ? 16 : 0) | (a.boosting ? 32 : 0) | (a.immune > 0 ? 64 : 0) | (a.blocking > 0 ? 128 : 0);
    b[o++] = clamp(a.st * 20, 0, 255); b[o++] = clamp(a.throwT * 25, 0, 255); b[o++] = clamp(a.abT * 50, 0, 255); b[o++] = clamp(a.reach * 255, 0, 255); b[o++] = clamp(a.boost * 255, 0, 255); b[o++] = clamp(a.cd * 10, 0, 255); b[o] = clamp(a.celebrate * 12, 0, 255);
  });
  return b64(b);
}
export function unpackAthletes(t, n) {
  const b = un64(t); if (b.length !== n * SZ) return null; const v = new DataView(b.buffer), out = [];
  for (let i = 0; i < n; i++) {
    let o = i * SZ; const a = { pos: V(), up: V(), fwd: V(), vel: V() }; for (const k of 'xyz') { a.pos[k] = v.getInt16(o) / 100; o += 2; }
    for (const k of 'xyz') a.up[k] = v.getInt8(o++) / 127; for (const k of 'xyz') a.fwd[k] = v.getInt8(o++) / 127; for (const k of 'xyz') a.vel[k] = v.getInt8(o++) / 2.5;
    if (a.up.lengthSq() < 0.1) a.up.set(0, 1, 0); a.up.normalize(); if (a.fwd.lengthSq() < 0.1) perp(a.up, a.fwd); else a.fwd.normalize();
    const f = b[o++]; a.state = STATE[f & 7] || 'run'; a.grounded = !!(f & 8); a.out = !!(f & 16); a.boosting = !!(f & 32); a.immune = f & 64 ? 0.1 : 0; a.blocking = f & 128 ? 0.1 : 0;
    a.st = b[o++] / 20; a.throwT = b[o++] / 25; a.abT = b[o++] / 50; a.reach = b[o++] / 255; a.boost = b[o++] / 255; a.cd = b[o++] / 10; a.celebrate = b[o] / 12; out.push(a);
  }
  return out;
}
const packGrid = (s) => { const b = new Uint8Array(Math.ceil(s.length / 4)); for (let i = 0; i < s.length; i++) b[i >> 2] |= Math.min(3, s[i]) << ((i & 3) * 2); return b64(b); };
const f2 = (v) => Math.round(v * 100) / 100, v3 = (v) => [f2(clamp(v.x, -999, 9999)), f2(clamp(v.y, -999, 999)), f2(clamp(v.z, -999, 999))];
const toV = (a) => V(num(a?.[0], -999, 9999), num(a?.[1], -999, 999), num(a?.[2], -999, 999));

/* --------------------------------------------------------------- session */
/** One lobby and the matches played in it. `host` owns the truth. */
export class Session {
  constructor(link, host, name) {
    this.link = link; this.host = host; this.name = cleanName(name); this.gid = 0; this.t = 'lobby'; this.lost = 0; this.seq = 0; this.evs = []; this.evN = 0; this.inp = {}; this.over = false;
    this.cfg = { mode: 'downs', stadium: 'marble', teams: ['slabs', 'kings'], diff: 0.6, qLen: 45 };
    this.slots = [{ id: 'host', name: this.name, team: 0 }]; this.hello = { name: this.name, id: Math.random().toString(36).slice(2, 9), side: 0 };
  }
  get sides() { return this.cfg.mode === 'lts' ? 8 : 2; }
  static cfgOk(c) { return c && STADIUMS[c.stadium] && ['downs', 'street', 'lts'].includes(c.mode) && Array.isArray(c.teams) && c.teams.length >= 2 && c.teams.length <= 8 && c.teams.every((t) => TEAMS[t]); }

  /** Call every frame. Returns 'start' | 'lost' | 'ended' when something happened. */
  poll(dt) {
    const P = this.link.peers();
    if (this.host) {
      for (const p of P) if (!p.me && p.d?.g && typeof p.d.g === 'object') {
        let s = this.slots.find((q) => q.id === p.id); if (!s) { if (this.t !== 'lobby' || this.slots.length >= MAX_PLAYERS) continue; s = { id: p.id, side: 0 }; const c = Array(this.sides).fill(0); this.slots.forEach((q) => c[q.team]++); s.team = c.indexOf(Math.min(...c)); this.slots.push(s); }
        s.name = cleanName(p.d.g.name); s.seen = 0; s.d = p.d; s.hid = text(p.d.g.id, 12); const w = num(p.d.g.side, 0, 1e6); if (w > s.side && this.t === 'lobby') { s.team = (s.team + 1) % this.sides; s.side = w; }
      }
      for (const s of this.slots) if (s.id !== 'host' && !P.some((p) => p.id === s.id)) { s.seen = (s.seen || 0) + dt; }
      const gone = this.slots.filter((s) => s.seen > 3); if (gone.length) { this.slots = this.slots.filter((s) => !(s.seen > 3)); this.left?.(gone); }
      for (const s of this.slots) if (s.team >= this.sides) s.team %= this.sides;
      if (this.t === 'lobby') this.beat(dt); return null;
    }
    const h = P.find((p) => !p.me && p.d?.host === 1); if (!h) { this.lost += dt; return this.lost > (this.hd ? 4 : 20) ? 'lost' : null; }
    this.lost = 0; const d = this.hd = h.d; this.beat(dt); if (!Session.cfgOk(d.cfg) || !Array.isArray(d.slots)) return null;
    this.cfg = { mode: d.cfg.mode, stadium: d.cfg.stadium, teams: d.cfg.teams.slice(0, 8), diff: num(d.cfg.diff, 0, 1, 0.6), qLen: num(d.cfg.qLen, 20, 120, 45) };
    this.slots = d.slots.slice(0, MAX_PLAYERS).map((s) => ({ id: text(s.id, 12), name: cleanName(s.name), team: num(s.team, 0, 7) | 0 })); this.mine = this.slots.findIndex((s) => s.id === this.hello.id);
    if (d.t === 'game' && num(d.gid, 0, 1e9) !== this.gid && this.mine >= 0 && this.t === 'lobby') { this.gid = num(d.gid, 0, 1e9); this.seed = num(d.seed, 0, 1e9) | 0; this.t = 'game'; return 'start'; }
    if (d.t === 'lobby' && this.t === 'game') { this.t = 'lobby'; return 'ended'; }
    return null;
  }
  beat(dt) { this.bt = (this.bt || 0) - dt; if (this.bt > 0) return; this.bt = 0.25; if (this.host) this.link.set(this.head()); else if (this.t === 'lobby') this.link.set({ g: this.hello }); }
  head() { return { host: 1, t: this.t, gid: this.gid, seed: this.seed || 0, cfg: this.cfg, slots: this.slots.map((s) => ({ id: s.hid || 'host', name: s.name, team: s.team })) }; }
  switchSide() { if (this.host) this.slots[0].team = (this.slots[0].team + 1) % this.sides; else this.hello.side++; this.bt = 0; }
  begin() { this.gid = (Math.random() * 1e9 | 0) + 1; this.seed = Math.random() * 1e9 | 0; this.t = 'game'; this.evs = []; for (const s of this.slots) s.last = null; }
  finish() { this.t = 'lobby'; this.bt = 0; }
  close() { if (this.dead) return; this.dead = true; this.link.close(); }

  /** Config for a MatchScreen: every seat is a human, only mine is local. */
  matchCfg() {
    const S = STADIUMS[this.cfg.stadium], humans = this.slots.map((s, i) => ({ team: Math.min(s.team, this.cfg.teams.length - 1), src: 'all', remote: this.host ? i > 0 : i !== this.mine, slot: s, id: s.id }));
    return { stadium: this.cfg.stadium, mode: this.cfg.mode, teams: this.cfg.teams.map((t) => TEAMS[t]), humans, diff: this.cfg.diff, qLen: this.cfg.qLen, seed: this.seed, intro: 6.2, target: 5, clock: this.cfg.mode === 'street' ? 150 : 0, title: S.home, net: this.host ? this.hostNet() : this.guestNet() };
  }

  /* ---------------------------------------------------------------- host */
  hostNet() {
    const S = this; let acc = 0;
    this.left = (gone) => { for (const s of gone) { const m = S.scr?.m; if (m) { const k = m.humans.findIndex((h) => h.slot === s); if (k >= 0) { m.humans.splice(k, 1); S.scr.note?.(`${s.name} left. The computer takes over.`); } } } };
    return { host: true,
      tick(scr, dt) {
        S.scr = scr; S.poll(dt); for (const h of scr.m.humans) if (h.remote) readInput(h, h.slot.d?.c);
        acc += dt; if (acc < 1 / 31) return; acc = 0; const m = scr.m; S.evs = S.evs.filter((e) => m.t - e[1] < 1.1); let ev = S.evs.slice(-26); let o = { ...S.head(), q: ++S.seq, m: snapshot(m), ev };
        while (ev.length && JSON.stringify(o).length > 3500) { const low = ev.findIndex((e) => /jump|land|dive|bounce|drop/.test(e[2])); ev = ev.filter((_, i) => i !== (low < 0 ? 0 : low)); o.ev = ev; } S.link.set(o);
      },
      events(list) { const m = S.scr?.m; if (m) for (const e of list) S.evs.push([++S.evN, f2(m.t), e.type, packEvent(e, m)]); },
      close() {} };
  }

  /* --------------------------------------------------------------- guest */
  guestNet() {
    const S = this, buf = []; let clk = null, lastQ = -1, lastE = 0, sendT = 0, passId = 0, P = null, rec = 0; const C = { n: {}, th: [0, -1], pl: [0, -1] };
    return { client: true, host: false, close() {}, events() {},
      tick(scr, dt) {
        const m = scr.m, w = m.world, st = S.poll(dt); if (st === 'lost' && !S.over) { S.over = true; scr.app.netLost?.('The host left the game.'); return; } if (st === 'ended' && !S.over && m.phase !== 'final') { S.over = true; scr.app.netLost?.('The host ended the game.'); return; }
        const d = S.hd; if (d?.m && d.gid === S.gid && d.q > lastQ) { lastQ = d.q; const a = unpackAthletes(String(d.m.a), m.athletes.length); if (a) { buf.push({ T: num(d.m.T, 0, 1e6), a, m: d.m }); if (buf.length > 40) buf.shift(); } if (Array.isArray(d.ev)) for (const e of d.ev) if (e[0] > lastE && e[0] !== undefined) { lastE = e[0]; (S.pend ||= []).push(e); } }
        // my buttons go out as counters, so a dropped update never loses a press
        const h = scr.humans[0], c = h.cmd; if (c) { for (const k of ['jump', 'dive', 'ability', 'sw', 'snap']) if (c[k]) C.n[k] = (C.n[k] || 0) + 1; if (c.throwTo >= 0) C.th = [C.th[0] + 1, c.throwTo]; if (c.play >= 0) C.pl = [C.pl[0] + 1, c.play]; }
        sendT -= dt; if (c && sendT <= 0) { sendT = 1 / 31; S.link.set({ g: S.hello, c: { w: v3(c.wish), f: (c.boost ? 1 : 0) | (c.jumpHeld ? 2 : 0) | (c.lob ? 4 : 0), n: C.n, th: C.th, pl: C.pl } }); }
        if (!buf.length) return;
        const L = buf[buf.length - 1], want = L.T - 0.1; if (clk === null || Math.abs(want - clk) > 0.6) clk = want; else clk += dt + (want - clk - dt) * damp(2.5, dt);
        let B = L, A = L; for (let i = buf.length - 1; i > 0; i--) if (buf[i - 1].T <= clk) { A = buf[i - 1]; B = buf[i]; break; } const u = B.T > A.T ? clamp((clk - A.T) / (B.T - A.T), 0, 1.4) : 1;
        m.athletes.forEach((a, i) => { const x = A.a[i], y = B.a[i]; if (x.pos.distanceToSquared(y.pos) > 30) a.pos.copy(y.pos); else a.pos.lerpVectors(x.pos, y.pos, u); a.up.lerpVectors(x.up, y.up, u).normalize(); a.fwd.lerpVectors(x.fwd, y.fwd, u); flatten(a.fwd, a.up); if (a.fwd.lengthSq() < 1e-4) perp(a.up, a.fwd); else a.fwd.normalize(); a.vel.lerpVectors(x.vel, y.vel, u); if (a.state !== 'down' && y.state === 'down') a.knockImp = y.vel.clone(); for (const k of ['state', 'st', 'throwT', 'abT', 'reach', 'boost', 'cd', 'celebrate', 'grounded', 'out', 'boosting', 'immune', 'blocking']) a[k] = y[k]; w.sample(a.pos, a.s); });
        const s = B.m, sb = s.b, xb = A.m.b, b = m.ball; b.state = BSTATE[sb.s] || 'loose'; b.holder = num(sb.h, -1, m.athletes.length - 1, -1) | 0; b.to = num(sb.to, -1, m.athletes.length - 1, -1) | 0; const p0 = toV(xb.p), p1 = toV(sb.p); p0.distanceToSquared(p1) > 200 ? b.pos.copy(p1) : b.pos.lerpVectors(p0, p1, u); b.vel.copy(toV(sb.v)); if (b.state === 'held') m.stepBall(0); else { b.up.copy(w.sample(b.pos, m._s).up); }
        if (b.state === 'pass' && sb.P) { if (sb.P[0] !== passId) { passId = sb.P[0]; b.end.copy(toV(sb.P.slice(4))); b.path = w.path(toV(sb.P.slice(1)), b.end, num(sb.P[7], 0, 60)); b.T = num(sb.P[8], 0.1, 20, 1); } b.t = lerp(num(xb.t, 0, 20), num(sb.t, 0, 20), u); if (xb.t > sb.t) b.t = sb.t; }
        m.t = clk; m.phase = PH[s.ph] || 'live'; m.phaseT = num(s.pt, 0, 1e4); m.score = (Array.isArray(s.sc) ? s.sc : []).slice(0, m.teams.length).map((q) => num(q, 0, 999)); while (m.score.length < m.teams.length) m.score.push(0); m.quarter = num(s.q, 1, 20, 1); m.clock = num(s.ck, 0, 999); m.down = num(s.dn, 1, 5, 1); m.spot = num(s.sp, -20, 120, 50); m.first = num(s.fi, -100, 200, 50); m.lat = num(s.la, -200, 200); m.off = s.of ? 1 : 0; m.play = OFF_PLAYS[s.pl] || OFF_PLAYS[0]; m.dplay = DEF_PLAYS[s.dp] || DEF_PLAYS[0]; m.crossed = !!(s.fl & 1); m.passed = !!(s.fl & 2); m.turned = !!(s.fl & 4); m.elimT = num(s.el, 0, 99); m.alive = m.teams.map((_, i) => !!(s.al >> i & 1)); m.scorer = m.athletes[s.sr] || null; if (Array.isArray(s.ss)) s.ss.slice(0, 2).forEach((q, i) => STATS.forEach((k, j) => { m.stats[i][k] = num(q?.[j], -9999, 9999); })); if (Array.isArray(s.pc)) m.place = s.pc.map((q) => num(q, 0, 7) | 0); m.athletes.forEach((a, i) => { if (!m.alive[a.team]) a.out = true; });
        m.humans.forEach((q, i) => { if (Array.isArray(s.hx)) q.idx = num(s.hx[S.slots.length === m.humans.length ? i : i], 0, m.athletes.length - 1) | 0; });
        // the world moves on the host's clock
        const g = w.prims.find((q) => q.type === 'grid'); if (g) { w.tick = null; if (s.g && s.g !== S.gLast) { S.gLast = s.g; const by = un64(String(s.g)); for (let i = 0; i < g.state.length; i++) g.state[i] = by[i >> 2] >> ((i & 3) * 2) & 3; } if (s.rad) w.radius = num(s.rad, 5, 100, w.radius); }
        w.t = clk - dt; w.step(dt, m); if (Array.isArray(s.br)) for (const q of w.prims) if (q.breakable) { const on = !s.br.includes(q.id); if (q.active !== on) { q.active = on; q.changed = true; } }
        // predict my own athlete from my own stick
        const me = m.athletes[h.idx], sv = L.a[h.idx], ok = m.phase === 'live' && c && !sv.out && (sv.state === 'run' || sv.state === 'dive');
        if (!ok) P = null; else {
          const lag = clamp(L.T - clk, 0, 0.25) + 0.06, tgt = _t.copy(sv.pos).addScaledVector(sv.vel, sv.grounded ? lag * 0.7 : 0);
          if (!P || P.i !== h.idx || P.pos.distanceTo(tgt) > 6 || (P.state !== sv.state && (P.off = (P.off || 0) + dt) > 0.7)) { P = new Athlete(me.data, me.team, h.idx); P.place(sv.pos, sv.up, sv.fwd); P.vel.copy(sv.vel); P.grounded = sv.grounded; P.state = sv.state; P.st = sv.st; P.off = 0; } if (P.state === sv.state) P.off = 0;
          const I = P.inp; I.wish.copy(c.wish); I.boost = c.boost; I.jump = c.jump; I.jumpHeld = c.jumpHeld; I.dive = c.dive; P.boost = sv.boost; P.abT = sv.abT; P.step(w, dt, () => {}, { speedMul: m.holder === me ? 0.965 : 1 }); P.pos.lerp(tgt, damp(c.wish.lengthSq() < 0.01 ? 7 : 2.6, dt)); w.sample(P.pos, P.s); if (P.s.d < 0.9) P.pos.addScaledVector(P.s.n, 0.9 - P.s.d);
          me.pos.copy(P.pos); me.up.copy(P.up); me.fwd.copy(P.fwd); me.vel.copy(P.vel); me.state = P.state; me.st = P.st; me.grounded = P.grounded; me.boosting = P.boosting; w.sample(me.pos, me.s); if (m.holder === me) m.stepBall(0);
        }
        if (c) { c.jump = c.dive = c.ability = c.sw = c.snap = false; c.throwTo = -1; c.play = -1; }
        if (S.pend) { S.pend = S.pend.filter((e) => { if (e[1] > clk) return true; const o = unpackEvent(e, m); if (o) m.events.push(o); return false; }); }
        rec += dt; while (rec >= 1 / 60) { rec -= 1 / 60; scr.record(); }
      } };
  }
}
const _t = V();
function readInput(h, c) {
  if (!c || typeof c !== 'object') { h.cmd ||= null; return; } const L = h.slot.last ||= { n: { ...(c.n || {}) }, th: c.th?.[0], pl: c.pl?.[0] }, p = h.cmd || {}, E = (k) => { const v = num(c.n?.[k], 0, 1e9), hit = v > (L.n[k] || 0); L.n[k] = v; return hit; }, w = toV(c.w); if (w.lengthSq() > 1) w.normalize(); const f = num(c.f, 0, 7) | 0;
  h.cmd = { wish: w, boost: !!(f & 1), jumpHeld: !!(f & 2), lob: !!(f & 4), throwTo: p.throwTo ?? -1, play: p.play ?? -1 }; for (const k of ['jump', 'dive', 'ability', 'sw', 'snap']) h.cmd[k] = E(k) || !!p[k];
  if (c.th && c.th[0] !== L.th) { L.th = c.th[0]; h.cmd.throwTo = num(c.th[1], -1, 3, -1) | 0; } if (c.pl && c.pl[0] !== L.pl) { L.pl = c.pl[0]; h.cmd.play = num(c.pl[1], -1, 3, -1) | 0; }
}
const STATS = ['yds', 'pass', 'comp', 'tackles', 'ints', 'td', 'air'];
export function snapshot(m) {
  const b = m.ball, g = m.world.prims.find((p) => p.type === 'grid'), br = m.world.prims.filter((p) => p.breakable && !p.active).map((p) => p.id);
  const o = { T: f2(m.t), a: packAthletes(m.athletes), b: { s: BSTATE.indexOf(b.state), h: b.holder, to: b.to, p: v3(b.pos), v: v3(b.vel), t: f2(b.t || 0) }, ph: PH.indexOf(m.phase), pt: f2(m.phaseT), sc: m.score.map((s) => Math.floor(s)), q: m.quarter, ck: f2(m.clock), dn: m.down, sp: f2(m.spot), fi: f2(m.first), la: f2(m.lat || 0), of: m.off, pl: OFF_PLAYS.indexOf(m.play), dp: DEF_PLAYS.indexOf(m.dplay), fl: (m.crossed ? 1 : 0) | (m.passed ? 2 : 0) | (m.turned ? 4 : 0), hx: m.humans.map((h) => h.idx) };
  if (b.state === 'pass' && b.args) o.b.P = [b.pid, ...v3(b.args[0]), ...v3(b.args[1]), f2(b.args[2]), f2(b.T)];
  if (m.mode === 'lts') { o.el = f2(m.elimT); o.pc = m.place; o.rad = m.world.radius; } o.al = m.alive.reduce((s, v, i) => s | (v ? 1 << i : 0), 0); if (m.scorer) o.sr = m.scorer.i; if (m.phase === 'final') o.ss = m.stats.slice(0, 2).map((q) => STATS.map((k) => Math.round(q[k]))); if (g) o.g = packGrid(g.state); if (br.length) o.br = br; return o;
}
function packEvent(e, m) { const o = {}; for (const k in e) { const v = e[k]; if (k === 'type' || k === 'p' || k === 'score' || v === undefined) continue; if (v instanceof Athlete) o[k] = v.i; else if (v?.isVector3) o[k] = v3(v); else if (k === 'prim') o[k] = v.id; else if (typeof v === 'number') o[k] = f2(v); else if (typeof v !== 'object') o[k] = v; } if (e.phase === 'dead' && m.result) o.r = { text: m.result.text, first: !!m.result.first }; return o; }
function unpackEvent([, , type, d], m) {
  if (typeof type !== 'string' || !d || typeof d !== 'object') return null; const e = { type }; for (const k in d) { const v = d[k]; if (k === 'a' || k === 'by' || k === 'b') { e[k] = m.athletes[v]; if (!e[k]) return null; } else if (k === 'prim') { e.prim = m.world.prims.find((p) => p.id === v); if (!e.prim) return null; } else if (Array.isArray(v)) e[k] = toV(v); else if (k === 'r') m.result = { text: text(v.text, 40), first: !!v.first }; else e[k] = v; }
  if (e.team !== undefined && !m.teams[e.team]) return null; if (e.cell !== undefined) e.cell = num(e.cell, 0, 5000) | 0; if (e.id !== undefined && !/^[a-z]+$/.test(e.id)) return null; return e;
}
