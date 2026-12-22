// The rules. One copy runs on whoever hosts (or on your own machine when solo), and everyone else sends
// inputs and draws what it reports. No graphics, no DOM, so tools/test-rules.mjs can play it at full speed.
// A round: room (dress up, shop) > cab (vote on a floor) > ride > floor (against the clock) > cab ... > sell > room.
import * as D from './data.js';
import { ITEM_SIZE, HOLD, holdAt } from './sizes.js';
import { makeMap, collide, clear, field, downhill, spots, inLift, open, cell, pack, FLOOR, GAP, WET, ICE, BELT, CARS, trainAt, ventAt } from './map.js';
import { tickFoes } from './foes.js';
const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k); // names arrive from other people's machines
const { rnd, clamp, pick, FOES, INFO, money, minus } = D;
export const DT = 1 / 30, MAX = 4, BIT = { sneak: 1, grab: 2, act: 4, shut: 8 }, VOTE = 25;
const size = (id) => ITEM_SIZE[id] || [.4, .4, .4];
export const radius = (id) => (id === 'body' ? .35 : id === 'note' ? .25 : clamp((size(id)[0] + size(id)[1]) / 4, .17, .52));
export const packed = (list) => pack(list, (e) => size(e.it.id));
export const newWorld = () => ({ run: D.newRun(), lux: {}, gates: 0, found: {}, notes: [], bottom: false, best: 0 });

// How far ahead someone reaches: their chin, or whatever they are carrying. Nothing pokes through a wall.
export function reach(e) { if (!e) return null; const h = holdAt(e.pid ? 'body' : e.it.id); return [h.at, Math.min(.3, h.d / 2)]; }
// Shared by the host and by each guest guessing ahead for their own character. You always face the way you walk.
export function walk(map, p, i, up) {
  let mx = clamp(+i.x || 0, -1, 1), mz = clamp(+i.z || 0, -1, 1); const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
  const moving = l > .05, sneak = i.b & BIT.sneak || l < .5; let sp = 4.7 * (1 + .08 * (up.boots || 0)) * (1 - (p.slow || 0)); const on = cell(map, p.x, p.z), ice = on === ICE; if (on === WET) sp *= .62; if (sneak && moving) sp = i.b & BIT.sneak ? sp * .45 : sp; if (p.down || p.carried) sp = 0;
  if (moving && sp) { let d = (Math.atan2(mx, mz) - p.a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; p.a += d * Math.min(1, DT * 15); }
  const drag = ice ? .94 : .86; p.kx *= drag; p.kz *= drag; if (ice && moving) { p.kx += mx * sp * .05; p.kz += mz * sp * .05; } if (on >= BELT && !p.carried) { p.x += [1, -1, 0, 0][on - BELT] * 1.8 * DT; p.z += [0, 0, 1, -1][on - BELT] * 1.8 * DT; } if (Math.abs(p.kx) + Math.abs(p.kz) < .02) p.kx = p.kz = 0; const ox = p.x, oz = p.z; const own = ice ? .25 : 1; p.x += (mx * sp * own + p.kx) * DT; p.z += (mz * sp * own + p.kz) * DT; if (!p.carried) { if (!p.down && !(p.jam > 8)) { const [d, r] = p.reach || [.17, .27], q = { x: p.x + Math.sin(p.a) * d, z: p.z + Math.cos(p.a) * d }, x = q.x, z = q.z; if (collide(map, q, r, false, true)) { p.x += clamp(q.x - x, -.14, .14); p.z += clamp(q.z - z, -.14, .14); } } collide(map, p, .36); } if (map.cab && p.z > map.cab.z0 + 2.5) p.z = map.cab.z0 + 2.5; 
  // stuck on what they carry, though their body would fit: let it squeeze through for a moment
  if (p.jam > 8) { if (++p.jam > 26) p.jam = 0; } else if (moving && sp && on < ICE && Math.hypot(p.x - ox, p.z - oz) < sp * DT * .3 && !collide(map, { x: p.x + mx * .5, z: p.z + mz * .5 }, .3)) p.jam = (p.jam || 0) + 1; else p.jam = 0;
  p.gait = moving && sp ? (sneak ? .5 : 1) : 0;
}
// What the grab button would take: whatever is close, preferring what is in front of you.
export function reachFor(map, p, items) {
  let b = null, bs = 9; const fx = Math.sin(p.a), fz = Math.cos(p.a), home = inLift(map, p.x, p.z); for (const e of items) { if (e.id === p.held || e.foe || e.held || e.by?.length) continue; const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz), far = e.stow ? 2.7 : 1.45 + radius(e.it.id); if (d > far || (e.stow && !home)) continue; const s = d - (dx * fx + dz * fz) / (d || 1) * .7 + (e.stow ? 1.5 : 0); if (s < bs && (d < .7 || e.stow || clear(map, p.x, p.z, e.x, e.z))) { bs = s; b = e; } } return b;
}

export class Sim {
  constructor(world = newWorld()) { this.w = world; this.players = new Map(); this.events = []; this.nid = 1; this.fl = 0; this.cargo = []; this.depth = 0; this.stage = null; this.votes = new Map(); this.opts = []; this.setMap({ seed: 1, theme: 'hotel', kind: 'none' }); this.phase = 'room'; this.t = 0; }
  get up() { return this.w.run.up; } get n() { return Math.max(1, this.players.size); }
  ev(e) { this.events.push(e); }
  sfx(n, x, z, v) { this.ev({ e: 'sfx', n, x, z, v }); }
  toast(t, c = '', to) { this.ev({ e: 'toast', t, c, to }); }
  name(e) { return D.nameOf(e.it).toLowerCase(); }
  save() { this.ev({ e: 'world' }); }
  /* ---- people ---- */
  join({ name, hat, who }) {
    if (this.players.size >= MAX) return null; let id = 1; while (this.players.has(id)) id++;
    const p = { id, who, name: String(name || 'Someone').slice(0, 14), hat: has(D.HATS, hat) ? hat : 'none', x: this.map.home.x + (id - 2.5) * .8, z: this.map.home.z - .6, kx: 0, kz: 0, a: Math.PI, hp: D.hearts(this.up), slow: 0, held: 0, pocket: [], down: false, carried: 0, q: [], ack: 0, last: { x: 0, z: 0, b: 0, v: 0 }, dry: 0, safe: 0, cool: 0, dim: 0, streak: 0, ready: false, score: this.newScore() };
    this.players.set(id, p); this.toast(`${p.name} joined`, 'good'); this.crew(); return p;
  }
  newScore() { return { hauled: 0, broke: 0, hits: 0, downs: 0, saves: 0, noise: 0 }; }
  leave(id) { const p = this.players.get(id); if (!p) return; this.letGo(p); this.spill(p); if (p.carried) this.drop(this.foes.find((f) => f.id === p.carried)); this.players.delete(id); for (const e of [...this.items]) if (e.pid === id) this.removeItem(e); this.votes.delete(id); this.toast(`${p.name} left`); this.crew(); if (!this.players.size) return; this.checkReady(); this.tally(); if (this.stage?.who === id) this.stage.auto = Math.min(this.stage.auto, 1); }
  crew() { this.ev({ e: 'crew', l: [...this.players.values()].map((p) => ({ id: p.id, name: p.name, hat: p.hat, ready: p.ready })) }); }
  alive() { return [...this.players.values()].filter((p) => !p.down && !p.carried); }
  input(id, list) { const p = this.players.get(id); if (!p || !Array.isArray(list)) return; for (const i of list.slice(-12)) { const n = (v) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0); if (i && Number.isInteger(i.s) && i.s > Math.max(p.ack, p.q.at(-1)?.s || 0) && p.q.length < 14) p.q.push({ s: i.s, x: n(i.x), z: n(i.z), b: i.b & 15, v: clamp(+i.v || 0, 0, 1) }); } }
  /* ---- the room upstairs ---- */
  checkReady() { if (this.phase === 'room' && this.players.size && [...this.players.values()].every((p) => p.ready)) this.shift(); }
  shift() {
    for (const p of this.players.values()) { Object.assign(p, { hp: D.hearts(this.up), down: false, carried: 0, held: 0, pocket: [], streak: 0, ready: false, dim: 0, score: this.newScore() }); }
    Object.assign(this, { cargo: [], depth: 0, maxDepth: 0, tips: 0, strands: 3, stops: D.stops(this.up), stopNo: 0, used: [], news: null, crewAt: this.n }); this.sfx('doors'); this.toCab();
  }
  cap() { return D.capacity(this.up, this.crewAt || this.n); }
  kgs() { return this.cargo.reduce((a, e) => a + INFO[e.it.id].kg, 0); }
  toCab() {
    this.phase = 'cab'; this.votes.clear(); this.voteT = 0; this.setMap({ seed: 1, theme: 'hotel', kind: 'none' }); this.opts = this.stops > 0 ? D.floorChoices(this.depth, { gates: this.w.gates, express: this.up.express || 0 }) : [];
    for (const o of this.opts) { const [cols, rows] = D.sizeOf(o.depth, this.n); o.foes = o.boss !== undefined ? [...D.rollFoes(o.depth, 1, 2).slice(0, 4), ...D.BOSSES[o.boss].foes] : D.rollFoes(o.depth, this.n, cols * rows, o.theme); o.secs = this.secs(o); }
    this.ev({ e: 'cab', st: this.cabState() }); this.crew();
  }
  secs(o) { return Math.round((o.boss !== undefined ? 150 + (this.up.doors || 0) * 8 : o.theme === 'void' ? 55 : o.theme === 'flat' ? 80 : D.doorTime(o.depth, this.up, this.n)) + (!this.stopNo && this.w.lux.coffee ? 25 : 0)); }
  cabState() { return { opts: this.opts, cargo: this.cargo.map((e) => ({ id: e.id, it: e.it })), stopNo: this.stopNo, stops: this.stops, depth: this.depth, news: this.news, strands: this.strands, votes: [...this.votes] }; }
  vote(p, c) { if (this.phase !== 'cab' || !(c === 'up' ? this.stopNo > 0 : this.opts[+c])) return; this.votes.set(p.id, c); this.sfx('beep'); if (this.players.size > 1 && !this.voteT) this.voteT = VOTE; this.ev({ e: 'votes', l: [...this.votes] }); this.tally(); }
  tally(force) {
    if (this.phase !== 'cab' || !(force || (this.votes.size && this.votes.size >= this.players.size))) return; const n = {}; for (const v of this.votes.values()) n[v] = (n[v] || 0) + 1; const top = Math.max(...Object.values(n)), tie = Object.keys(n).filter((k) => n[k] === top), c = pick(tie); if (tie.length > 1) this.toast('A tie. The lift chose for you', 'gold'); this.ride(c === 'up' ? null : this.opts[+c]);
  }
  ride(f) { this.phase = 'ride'; this.next = f; this.voteT = 0; this.rt = 0; const w = this.kgs(); this.snapAt = Math.random() < D.snapRisk(w, this.cap()) ? 1.3 : 0; this.news = null; this.ev({ e: 'ride', from: this.depth, dest: f ? f.depth : 0, code: f?.code || 0, theme: f?.theme }); }
  rideStep() {
    this.rt += DT; if (this.snapAt && this.rt > this.snapAt) { this.snapAt = 0; this.strands--; this.ev({ e: 'snap', left: this.strands }); this.sfx('snap'); if (this.strands <= 0) { this.phase = 'fall'; this.rt = 0; this.sfx('fall'); this.ev({ e: 'fall' }); return; } this.toast(`A strand snapped. ${this.strands} left`, 'bad'); }
    if (this.rt < (this.next ? 3.7 : 3)) return; const f = this.next; this.depth = f ? f.depth : 0; if (!f) return this.sell(this.cargo.map((e) => e.it), 'home'); this.maxDepth = Math.max(this.maxDepth, f.depth); this.start(f);
  }
  insured(list) { return [...list].sort((a, b) => b.value - a.value).slice(0, this.up.insurance || 0); }
  /* ---- floors ---- */
  setMap(o) { this.fl++; this.plan = o; this.map = makeMap(o); this.items = []; this.foes = []; this.fields = new Map(); this.noises = []; this.decoy = null; this.t = 0; this.spots = this.map.rooms.length ? spots(this.map) : [[this.map.home]]; for (const p of this.players?.values() || []) { p.held = 0; p.carried = 0; p.kx = p.kz = 0; p.slow = 0; p.a = Math.PI; p.x = this.map.home.x + (p.id - 2.5) * .8; p.z = this.map.home.z - .4; p.safe = 0; p.dim = 0; p.chill = 0; } }
  start(f) {
    this.f = f; const n = this.n, code = !!f.code, d = f.depth, val = code ? Math.max(12, d) : d * (f.mystery ? 1.5 : 1), [cols, rows] = code || f.boss !== undefined ? [3, 2] : D.sizeOf(d, n); this.crewAt = Math.max(this.crewAt, n);
    this.setMap({ seed: Math.floor(Math.random() * 2 ** 31), theme: f.theme, cols, rows, kind: code ? 'code' : f.boss !== undefined ? 'boss' : 'floor' }); this.phase = 'floor'; this.stops--; this.stopNo++; this.T = f.secs || this.secs(f); this.closing = 0; this.open = 0; this.koT = 0; this.keyed = false;
    const far = this.spots.map((l, i) => ({ l, i })).filter((r) => r.l.length && !this.map.rooms[r.i].start), free = () => pick(pick(far).l), put = (it) => { const q = free(); return this.addItem(it, q.x + rnd(-.25, .25), q.z + rnd(-.25, .25)); };
    for (const it of D.rollLoot(val, f.theme, 1 + (this.up.penny || 0) * .3, f.boss !== undefined, Math.round(7 + cols * rows * 1.9 + (n - 1) * 4))) put(it);
    const best = this.map.rooms.findIndex((r) => r.rich); if (this.spots[best]?.length) for (let i = 0; i < 2; i++) { const q = pick(this.spots[best]); this.addItem(D.rollItem(val + 4, f.theme, 2), q.x, q.z); } // the furthest corner is always worth the walk
    for (const s of this.map.secrets) for (const [x, z] of [[-.7, -.6], [.7, .5], [-.5, .8]]) this.addItem(D.rollItem(val + 6, f.theme, 2.6), s.cx + x, s.cz + z);
    const unread = D.NOTES.map((_, i) => i).filter((i) => !this.w.notes.includes(i)); if (unread.length && f.boss === undefined && Math.random() < .5) { const q = free(); this.addItem({ id: 'note', n: pick(unread.slice(0, 5)) }, q.x, q.z); }
    const cursed = Math.min(2, this.cargo.filter((e) => INFO[e.it.id].cursed).length), list = [...(f.foes || []), ...D.rollFoes(Math.max(30, d), 1, 6).slice(0, cursed)]; for (const k of list) for (let i = k === 'rat' ? 3 : 1, a = null; i--;) a = this.addFoe(k, a && a.x + rnd(-.6, .6), a && a.z + rnd(-.6, .6)); if (f.theme === 'flat') for (const t of this.foes) if (t.k === 'landlord') t.asleep = true;
    for (const e of this.cargo) { const q = this.addItem(e.it, 0, 0, { id: e.id, stow: 1 }); q.a = 0; } this.cargo = []; this.restow();
    this.ev({ e: 'floor' }); this.crew(); this.sfx('ding'); this.sfx('doors'); if (f.boss !== undefined) { this.sfx('growl'); this.toast(`Gate ${f.boss + 1}. Beat ${D.BOSSES[f.boss].name} and bring the key back`, 'bad'); } else if (f.theme === 'flat') this.toast('He is asleep. Tread softly', 'gold'); else if (d > this.w.best) this.toast(`Deepest yet: ${minus(d)}`, 'good');
    this.w.best = Math.max(this.w.best, code ? 0 : d);
  }
  farSpot(t) { const l = this.spots.flat(); let b = pick(l); for (let i = 0; i < 12; i++) { const q = pick(l); if (Math.hypot(q.x - t.x, q.z - t.z) > Math.hypot(b.x - t.x, b.z - t.z)) b = q; } return b; }
  addFoe(k, x, z) {
    const F = FOES[k]; if (!(x > 0) || !open(this.map, x, z) || inLift(this.map, x, z)) { const all = this.spots.flat(), l = all.filter((q) => q.far > 11 && (k !== 'fin' || cell(this.map, q.x, q.z) === WET)), q = pick(l.length ? l : all); x = q.x; z = q.z; }
    const hp = Math.round(F.hp * (F.boss ? .7 + .3 * this.n : 1) * (1 + this.depth * .006)), t = { id: this.nid++, k, x, z, y: 0, a: rnd(6), r: F.r, hp, max: hp, delay: F.boss ? 1.5 : 2, stun: 0, st: '', t: rnd(1, 4), age: rnd(9), rest: 0 };
    if (k === 'luggage' && this.t < 1) t.st = 'trunk'; if (k === 'jack') t.st = 'box'; if (k === 'knight') t.st = 'post'; if (F.fx) t.delay = 0; if (k === 'chandelier') { t.st = 'hang'; t.y = 2.9; } this.foes.push(t); return t;
  }
  /* ---- things ---- */
  addItem(it, x, z, extra) { const e = { id: this.nid++, it, x, z, y: 0, vx: 0, vz: 0, vy: 0, a: rnd(6), val: it.value || 0, r: radius(it.id), by: [], stow: 0, foe: 0, hot: 1, ...extra }; this.items.push(e); if (this.t > 0) this.ev({ e: 'add', i: this.pack(e) }); return e; }
  pack(e) { return { id: e.id, it: e.it, pid: e.pid, s: this.packItem(e) }; }
  item(id) { return id ? this.items.find((e) => e.id === id) : null; }
  removeItem(e) { for (const id of e.by) { const p = this.players.get(id); if (p) p.held = 0; } this.items = this.items.filter((q) => q !== e); if (e.foe) { const f = this.foes.find((t) => t.id === e.foe); if (f) f.loot = 0; } this.ev({ e: 'del', id: e.id }); }
  letGo(p) { const e = this.item(p.held); p.held = 0; if (e) { e.by = []; e.hot = 1; e.a = p.a; if (!open(this.map, e.x, e.z)) { e.x = p.x; e.z = p.z; } } }
  spill(p) { for (const it of p.pocket) { const e = this.addItem(it, p.x, p.z); e.vx = rnd(-2, 2); e.vz = rnd(-2, 2); e.vy = 3; } p.pocket = []; }
  kg(e) { return INFO[e.it.id].kg || 5; }
  load() { return this.items.filter((e) => e.stow).reduce((a, e) => a + this.kg(e), 0); }
  restow() { const l = this.items.filter((e) => e.stow), m = packed(l), c = this.map.cab; if (!m || !c) return false; for (const e of l) { const q = m.get(e.id); e.x = this.map.home.x + q.x; e.z = c.z0 + 2.95 + q.z; e.y = q.y; e.a = q.a; e.vx = e.vz = e.vy = 0; e.hot = 1; } return true; }
  stow(e, p) { // into the lift, stacked and strapped
    if (e.stow) return true; for (const id of e.by) { const q = this.players.get(id); if (q) q.held = 0; } const was = e.by; e.by = []; e.stow = 1; if (!this.restow()) { e.stow = 0; e.by = was; if (p) p.held = e.id; return false; }
    if (e.it.id === 'gatekey' || e.it.id === 'key') { this.sfx('secret', e.x, e.z); this.toast('The key is in the lift. Now get it to the street', 'gold'); } if (p) p.score.hauled += e.val; this.sfx('load', e.x, e.z, this.kg(e)); this.ev({ e: 'load', x: e.x, z: e.z, t: `${this.kg(e)} kg` }); const w = this.load(), c = this.cap(); if (w > c && w - this.kg(e) <= c) this.toast(`Over the ${c} kg limit. The cable may snap`, 'bad'); return true;
  }
  breakIt(e, by) { if (!(e.val > 0) || e.it.broken || !INFO[e.it.id].fragile) return; const v = Math.round(e.val * .6); e.it.broken = 1; e.val -= v; e.it.value = e.val; e.hot = 1; if (by) by.score.broke += v; this.ev({ e: 'loss', x: e.x, z: e.z, id: e.id, v }); this.sfx('smash', e.x, e.z); }
  openWall(q) { if (!q || q.open) return; q.open = true; this.map.grid[Math.floor(q.z) * this.map.W + Math.floor(q.x)] = FLOOR; this.fields.clear(); this.ev({ e: 'wall', i: this.map.secrets.indexOf(q) }); this.sfx('smash', q.x, q.z); this.sfx('secret', q.x, q.z); this.noise(q.x, q.z, 14); this.toast('A hidden room', 'gold'); }
  /* ---- what foes can ask ---- */
  noise(x, z, r) { this.noises.push({ x, z, r, at: this.t }); if (this.noises.length > 30) this.noises.shift(); }
  heard(t, k = 1) { let b = null; for (const n of this.noises) if (n.at > (t.ear || 0) && Math.hypot(n.x - t.x, n.z - t.z) < n.r * k && (!b || n.r > b.r)) b = n; if (b) t.ear = this.t; return b; }
  wide(x, z, X, Z, r) { const d = Math.hypot(X - x, Z - z) || 1, nx = -(Z - z) / d * r * .8, nz = (X - x) / d * r * .8, m = this.map, line = (a, b, c, e) => { const n = Math.ceil(d / .3); for (let i = 1; i <= n; i++) { const px = a + (c - a) * i / n, pz = b + (e - b) * i / n; if (!open(m, px, pz) || inLift(m, px, pz) || m.cover[Math.floor(pz) * m.W + Math.floor(px)]) return false; } return true; }; return line(x + nx, z + nz, X + nx, Z + nz) && line(x - nx, z - nz, X - nx, Z - nz); }
  route(t, x, z) { const big = !!FOES[t.k].big, key = Math.floor(x) + ',' + Math.floor(z) + big; let f = this.fields.get(key); if (!f) { if (this.fields.size > 60) this.fields.clear(); f = field(this.map, x, z, { ghost: big }); this.fields.set(key, f); } return downhill(this.map, f, t.x, t.z); }
  closest(t, r) { let b = null, d = r; for (const p of this.alive()) { if (inLift(this.map, p.x, p.z)) continue; const q = Math.hypot(p.x - t.x, p.z - t.z); if (q < d) { d = q; b = p; } } return b; }
  spot(t, r) { let b = null, d = r; for (const p of this.alive()) { if (inLift(this.map, p.x, p.z)) continue; const q = Math.hypot(p.x - t.x, p.z - t.z), far = p.gait === .5 ? r * .5 : r; if (q < d && q < far && clear(this.map, t.x, t.z, p.x, p.z)) { d = q; b = p; } } return b; }
  watched(t) { return this.alive().some((p) => { const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz); return d < 13 && (d < .01 || (dx * Math.sin(p.a) + dz * Math.cos(p.a)) / d > .5) && clear(this.map, p.x, p.z, t.x, t.z); }); }
  meet(t) { if (t.met) return; t.met = 1; this.ev({ e: 'meet', k: t.k, x: t.x, z: t.z }); if (['tenant', 'listener', 'portrait', 'nanny', 'janitor', 'chandelier'].includes(t.k) || FOES[t.k].boss) this.sfx('tenant', t.x, t.z); }
  drop(t) { if (!t) return; t.on = 0; const p = this.players.get(t.carry); t.carry = 0; if (p) { p.carried = 0; p.safe = this.t + 1; collide(this.map, p, .36); } const e = this.item(t.loot); t.loot = 0; if (e) { e.foe = 0; e.vy = 3; e.hot = 1; } for (const it of t.bag || []) { const q = this.addItem(it, t.x, t.z); q.vx = rnd(-3, 3); q.vz = rnd(-3, 3); q.vy = 4; } if (t.bag) t.bag = []; }
  hurt(p, n, t, kick = 7) {
    if (p.down || this.t < p.safe || this.phase !== 'floor' || inLift(this.map, p.x, p.z)) return; p.safe = this.t + 1.6; p.hp -= n; const dx = p.x - (t?.x ?? p.x), dz = p.z - (t?.z ?? p.z), d = Math.hypot(dx, dz) || 1; p.kx = dx / d * kick * 1.4; p.kz = dz / d * kick * 1.4; this.letGo(p);
    this.sfx('ouch', p.x, p.z); this.ev({ e: 'hurt', p: p.id, n }); this.noise(p.x, p.z, 5); if (p.hp > 0) return; if (p.carried) this.drop(this.foes.find((f) => f.id === p.carried));
    p.hp = 0; p.down = true; p.score.downs++; this.spill(p); this.sfx('fall1', p.x, p.z); this.addItem({ id: 'body' }, p.x, p.z, { pid: p.id, vy: 2 }); if ([...this.players.values()].every((q) => q.down)) { this.koT = 1.8; this.toast('Lights out', 'bad'); } else this.toast(`${p.name} is out cold. Carry them to the lift`, 'bad');
  }
  revive(p, hp) { const b = this.items.find((e) => e.pid === p.id); if (b) { const h = this.players.get(b.by[0]); if (h) h.score.saves++; p.x = b.x; p.z = b.z; this.removeItem(b); } p.down = false; p.hp = hp; p.kx = p.kz = 0; p.safe = this.t + 2; collide(this.map, p, .36); this.sfx('secret', p.x, p.z); this.toast(`${p.name} is back`, 'good'); }
  strike(t, dmg, stun = .6, by) {
    if (FOES[t.k].fx) { if (t.k !== 'flame') { this.foes = this.foes.filter((f) => f !== t); this.sfx('bump', t.x, t.z); } return; } if (t.k === 'jack' && t.st === 'box' && dmg < 9) { t.hp -= .01; return; }
    if (t.asleep) t.hp -= dmg; else { if (t.k === 'pinball') { if (by) { const dx = t.x - by.x, dz = t.z - by.z, l = Math.hypot(dx, dz) || 1; t.dx = dx / l; t.dz = dz / l; t.st = ''; t.t = 6; t.hot = 3; t.by = by.id; t.stun = 0; this.sfx('clang', t.x, t.z); this.meet(t); } return; } if (t.k === 'ghost' && dmg < 9) { this.ev({ e: 'word', x: t.x, z: t.z, t: 'Straight through' }); return; } if (t.k === 'knight' && by && t.st !== 'post' && !(t.stun > 0)) { const dx = by.x - t.x, dz = by.z - t.z; if ((dx * Math.sin(t.a) + dz * Math.cos(t.a)) / (Math.hypot(dx, dz) || 1) > .25) { this.sfx('clang', t.x, t.z); this.ev({ e: 'word', x: t.x, z: t.z, t: 'Shield' }); return; } }
      if (t.guard) { this.sfx('clang', t.x, t.z); this.ev({ e: 'word', x: t.x, z: t.z, t: 'Armoured' }); return; } if (t.st === 'hang' || t.y > 1.6) return; t.hp -= dmg; if (!FOES[t.k].boss) t.stun = Math.max(t.stun, FOES[t.k].big ? stun * .3 : stun); else if (stun > 2) t.stun = Math.max(t.stun, 1.5); }
    this.sfx('thwack', t.x, t.z); this.ev({ e: 'word', x: t.x, z: t.z, t: t.hp > 0 ? 'Whack' : 'Out!' }); if (by) by.score.hits++; if (t.st === 'flop') t.st = ''; if (t.carry || t.loot) { if (t.carry && by) by.score.saves++; this.drop(t); t.delay = 2; } if (t.hp > 0) return;
    this.foes = this.foes.filter((f) => f !== t); this.drop(t); this.ev({ e: 'poof', x: t.x, z: t.z, big: FOES[t.k].big ? 2 : 1 }); this.meet(t); const up = (it, x) => { const e = this.addItem(it, t.x, t.z, x); e.vx = rnd(-3, 3); e.vz = rnd(-3, 3); e.vy = 4; return e; };
    if (t.k === 'luggage') up(D.sealed('trunk', this.depth, this.map.theme)); else if (!FOES[t.k].boss && !FOES[t.k].fx && !['moth', 'rat', 'sock'].includes(t.k) && Math.random() < .5) up(D.rollItem(this.depth, this.map.theme, 1.6));
    if (!FOES[t.k].boss) return; if (t.k === 'bride' || t.k === 'groom') { const o = this.foes.find((f) => f.k === 'bride' || f.k === 'groom'); if (o) return this.toast(`${FOES[o.k].name} is furious`, 'bad'); }
    this.sfx('secret', t.x, t.z); for (let i = 0; i < 4; i++) up(D.rollItem(this.depth + 10, this.map.theme, 3)); if (this.f?.boss !== undefined) { up(this.f.boss === 4 ? D.makeItem('key', this.depth) : { id: 'gatekey', finish: 'plain', value: 0 }, { gate: 1 }); this.toast('The key! Get it to the lift', 'gold'); } else this.toast(`${FOES[t.k].name} is down`, 'gold');
  }
  /* ---- what players press ---- */
  act(id, m) {
    const p = this.players.get(id); if (!p || !m || typeof m !== 'object') return; const deny = (t) => { this.toast(t, '', id); this.ev({ e: 'sfx', n: 'no', to: id }); }, R = this.w.run;
    if (m.a === 'say') { const t = String(m.t || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 90); if (t && (p.sayT || 0) < Date.now() - 400) { p.sayT = Date.now(); this.ev({ e: 'say', p: id, t }); if (this.phase === 'floor' && !p.down) this.noise(p.x, p.z, 9); } }
    if (m.a === 'dance' && (p.danceT || 0) < Date.now() - 600) { p.danceT = Date.now(); this.ev({ e: 'dance', p: id }); }
    if (m.a === 'ping' && this.phase === 'floor') { this.ev({ e: 'ping', p: id, x: p.x + Math.sin(p.a) * 2, z: p.z + Math.cos(p.a) * 2 }); }
    if (m.a === 'hat' && has(D.HATS, m.h)) { p.hat = m.h; this.crew(); } if (m.a === 'gear') return this.useGear(p, m.g, deny);
    if (this.phase === 'cab') {
      if (m.a === 'vote') this.vote(p, String(m.c)); if (m.a === 'dump') { const e = this.cargo.find((q) => q.id === m.id); if (e) { this.cargo = this.cargo.filter((q) => q !== e); this.sfx('toss'); this.toast(`${p.name} dumped ${D.theItem(e.it)} down the shaft`); this.ev({ e: 'cab', st: this.cabState() }); } }
      if (m.a === 'code' && this.stops > 0) { const c = String(m.c), th = has(D.CODES, c) && D.CODES[c]; if (!th) return deny('Nothing happens'); if (this.used.includes(th)) return deny('Once a shift is plenty'); this.used.push(th); this.sfx('secret'); const o = { depth: this.depth, theme: th, code: c, water: !!D.THEMES[th].water, foes: { flat: ['landlord'], casino: ['porter', 'porter', 'goose'], pond: ['luggage', 'goose', 'goose'], void: ['tenant', 'portrait', 'moth'], santa: ['luggage', 'luggage', 'luggage', 'temp'], library: ['listener', 'listener', 'listener', 'listener'] }[th] }; o.secs = this.secs(o); this.opts = [...this.opts.filter((q) => !q.code), o]; this.votes.clear(); this.toast(`${p.name} pressed ${c}. The lift knows that one`, 'gold'); this.ev({ e: 'cab', st: this.cabState() }); this.vote(p, String(this.opts.length - 1)); }
      return;
    }
    if (this.phase === 'sell' && this.stage) { const s = this.stage; if (s.k === 'buyer' ? s.who === id && (m.a === 'take' || m.a === 'push') : m.a === 'next' && s.k !== 'rattle' && s.k !== 'gone' && this.stageT > .35) this.go(m.a); return; }
    if (this.phase !== 'room') return;
    if (m.a === 'up' && has(D.UPGRADES, m.u)) { const l = R.up[m.u] || 0, c = D.upCost(m.u, l); if (l >= D.UPGRADES[m.u].max) return; if (m.u === 'express' && l >= this.w.gates) return deny(`Open gate ${l + 1} first`); if (R.cash < c) return deny('Not enough cash'); R.cash -= c; R.up[m.u] = l + 1; this.sfx('cash'); if (this.n > 1) this.toast(`${p.name} bought ${D.UPGRADES[m.u].name}`, 'good'); this.save(); }
    if (m.a === 'buy' && has(D.GEAR, m.g)) { const c = D.GEAR[m.g].cost, h = R.gear[m.g] || 0; if (h >= 2 + this.n) return deny('Pockets full'); if (R.cash < c) return deny('Not enough cash'); R.cash -= c; R.gear[m.g] = h + 1; this.sfx('cash'); this.save(); }
    if (m.a === 'lux' && has(D.LUX, m.l) && !this.w.lux[m.l]) { const c = D.LUX[m.l].cost; if (R.cash < c) return deny('Not enough cash'); R.cash -= c; this.w.lux[m.l] = 1; this.sfx('secret'); this.toast(`${D.LUX[m.l].name}, delivered`, 'gold'); this.save(); }
    if (m.a === 'ready') { p.ready = !!m.on; this.crew(); this.checkReady(); }
  }
  useGear(p, g, deny) {
    const G = this.w.run.gear; if (this.phase !== 'floor' || p.down || p.carried || !has(D.GEAR, g) || !(G[g] > 0)) return; const fx = Math.sin(p.a), fz = Math.cos(p.a), at = (d) => { for (; d > .3; d -= .3) if (clear(this.map, p.x, p.z, p.x + fx * d, p.z + fz * d) && open(this.map, p.x + fx * d, p.z + fz * d)) break; return { x: p.x + fx * d, z: p.z + fz * d }; };
    if (g === 'snack') { if (p.hp >= D.hearts(this.up)) return deny('You are not hungry'); p.hp++; this.sfx('load', p.x, p.z); }
    if (g === 'salts') { const b = this.items.filter((e) => e.pid).sort((a, c) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(c.x - p.x, c.z - p.z))[0]; if (!b || Math.hypot(b.x - p.x, b.z - p.z) > 3) return deny('Nobody here needs waking'); p.score.saves++; this.revive(this.players.get(b.pid), 2); }
    if (g === 'wedge') { if (this.closing) return deny('Too late'); this.T += 25; this.toast('25 more seconds', 'good'); this.sfx('load', p.x, p.z); }
    if (g === 'splice') { if (this.strands >= 3) return deny('The cable is fine'); this.strands++; this.toast('Cable mended', 'good'); this.sfx('load', p.x, p.z); }
    if (g === 'flash') { this.ev({ e: 'flash', x: p.x, z: p.z, a: p.a }); this.sfx('flash', p.x, p.z); for (const t of [...this.foes]) { const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz) || 1; if (d < 10 && (dx * fx + dz * fz) / d > .3 && clear(this.map, p.x, p.z, t.x, t.z) && t.st !== 'hang' && !FOES[t.k].fx) { this.drop(t); t.stun = FOES[t.k].boss ? 2 : 5; if (t.k === 'moth' || t.k === 'ghost') this.strike(t, 99); } } }
    if (g === 'decoy') this.decoy = { ...at(4), t: 9 };
    if (g === 'cracker') { const q = at(3.5); this.sfx('boom', q.x, q.z); this.ev({ e: 'poof', x: q.x, z: q.z, big: 3 }); this.ev({ e: 'shake', x: q.x, z: q.z, r: 9 }); this.noise(q.x, q.z, 20); for (const t of [...this.foes]) if (Math.hypot(t.x - q.x, t.z - q.z) < 3.2 + t.r) this.strike(t, 8, 3, p); for (const w of this.map.secrets) if (Math.hypot(w.x - q.x, w.z - q.z) < 3.6) this.openWall(w); for (const e of [...this.items]) if (!e.stow && Math.hypot(e.x - q.x, e.z - q.z) < 2) this.breakIt(e, p); }
    G[g]--; this.save();
  }
  grab(p) {
    const held = this.item(p.held), e = reachFor(this.map, p, this.items); if (held) { if (this.kg(held) <= 6 && held.val > 0 && e && !e.stow && p.pocket.length < (this.up.pockets || 0)) { p.pocket.push(held.it); this.removeItem(held); } else { this.letGo(p); this.sfx('drop', p.x, p.z); return; } } if (!e) return;
    if (e.it.id === 'note') { this.news = e.it.n; if (!this.w.notes.includes(e.it.n)) this.w.notes.push(e.it.n); this.ev({ e: 'note', n: e.it.n, p: p.id }); this.sfx('secret', e.x, e.z); this.removeItem(e); return; }
    e.by = [p.id]; p.held = e.id; p.keep = inLift(this.map, p.x, p.z); e.lastBy = p.id; e.vx = e.vz = e.vy = 0; e.thrown = 0; this.sfx('pick', p.x, p.z); if (e.stow) { e.stow = 0; this.restow(); }
  }
  toss(p, e) { const kg = this.kg(e), v = (10.5 / (1 + kg / 32) + 1.6) * (1 + .14 * (this.up.arms || 0)) * (this.map.theme === 'moon' ? 1.3 : 1); p.held = 0; e.by = []; this.ev({ e: 'throw', p: p.id }); if (!clear(this.map, p.x, p.z, e.x, e.z) || !open(this.map, e.x, e.z)) { e.x = p.x; e.z = p.z; } e.vx = Math.sin(p.a) * v; e.vz = Math.cos(p.a) * v; e.vy = 2.8; e.y = .7; e.thrown = this.t; e.lastBy = p.id; p.keep = false; this.sfx('toss', p.x, p.z); }
  tickPlayer(p) {
    let i = p.q.shift(); if (i) { p.ack = i.s; p.dry = 0; p.last = i; } else if (++p.dry > 8) p.last = i = { ...p.last, x: 0, z: 0, b: 0, v: 0 }; else i = p.last;
    const was = p.b || 0, down = (b) => i.b & b && !(was & b); p.b = i.b; p.v = i.v; if (this.phase !== 'floor') return; const e = this.item(p.held), slip = this.t < (p.slipT || 0);
    p.slow = e ? 1 - 1 / (1 + this.kg(e) / (45 + 18 * (this.up.arms || 0))) : 0; const drag = Math.min(.55, (this.t < (p.chill || 0) ? .35 : 0) + .28 * this.foes.filter((t) => t.on === p.id).length); if (drag) p.slow = 1 - (1 - p.slow) * (1 - drag); p.reach = reach(e); walk(this.map, p, slip ? { ...i, x: 0, z: 0 } : i, this.up); if (p.down) return; const home = inLift(this.map, p.x, p.z);
    if (p.gait >= 1 && !home && (p.stepT = (p.stepT || 0) + DT) > .34) { p.stepT = 0; this.sfx('step', p.x, p.z); this.noise(p.x, p.z, 4); }
    if (i.v > .12 && !home && (p.vT = (p.vT || 0) + DT) > .4) { p.vT = 0; p.score.noise++; this.noise(p.x, p.z, 4 + i.v * 14); }
    if (p.carried) { if (down(BIT.act) && ++p.wriggle > 9) { const t = this.foes.find((f) => f.id === p.carried); this.drop(t); t.stun = 2; } return; }
    if (!home) p.keep = false; if (e && home && !p.keep) { if (e.pid) { const q = this.players.get(e.pid); if (q) this.revive(q, 1); } else if (!this.stow(e, p)) { p.keep = true; this.toast('The lift is packed full', 'bad', p.id); } } if (home && p.pocket.length) for (const it of p.pocket.splice(0)) { const q = this.addItem(it, p.x, p.z); q.lastBy = p.id; this.stow(q, p); }
    p.cool -= DT; if (down(BIT.grab)) this.grab(p); if (down(BIT.shut)) this.shut(p); if (!down(BIT.act) || p.cool > 0) return; const h = this.item(p.held); if (h) { p.cool = .25; return this.toss(p, h); }
    p.cool = .45; this.ev({ e: 'swing', p: p.id }); this.sfx('toss', p.x, p.z); const fx = Math.sin(p.a), fz = Math.cos(p.a), hit = (o, r) => { const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1; return d < 1.35 + r && ((dx * fx + dz * fz) / d > .2 || d < .7); };
    for (const t of [...this.foes]) if (t.on === p.id || hit(t, t.r)) this.strike(t, 1 * (1 + .14 * (this.up.arms || 0)), .7, p); for (const o of this.alive()) if (o !== p && hit(o, .3)) { o.kx = fx * 9; o.kz = fz * 9; this.sfx('thwack', o.x, o.z); }
  }
  shut(p) { if (this.closing || this.open < 1) return; if (!inLift(this.map, p.x, p.z)) return this.toast('Get in the lift first', '', p.id); const out = [...this.players.values()].filter((q) => q.down || !inLift(this.map, q.x, q.z)); if (!out.length) { this.T = 0; return; } if (this.T <= 8) return; this.T = 8; this.toast(`${p.name} hit the button. 8 seconds!`, 'bad'); this.sfx('horn'); }
  sink(e) { // over the edge: some floors give it back, some do not
    const burn = ['lava', '#020204'].includes(D.STYLE[this.map.theme]?.gap) && !e.pid && !['gatekey', 'key'].includes(e.it.id); this.ev({ e: 'poof', x: e.x, z: e.z, big: .7 }); this.sfx(burn ? 'smash' : 'slip', e.x, e.z); if (burn) { this.ev({ e: 'word', x: e.x, z: e.z, t: 'Gone' }); return this.removeItem(e); } e.x = e.ox ?? this.map.home.x; e.z = e.oz ?? this.map.home.z; collide(this.map, e, .4); e.vx = e.vz = 0; e.vy = 3; e.thrown = 0; e.hot = 1;
  }
  // trains, burners and lasers: they keep to a timetable, everybody's screen can work it out from the clock
  hazards() {
    const m = this.map; for (const k of m.tracks) {
      const r = trainAt(k, this.t); if (r.warn !== k.on) { k.on = r.warn; if (r.warn) { const p = this.alive().sort((a, b) => Math.abs(a.z - k.z) - Math.abs(b.z - k.z))[0]; if (p) { this.sfx('horn', p.x, k.z); this.sfx('rattle', p.x, k.z); } } } if (r.x === null) continue; const hit = (o, w) => Math.abs(o.x - r.x) < CARS / 2 + w && Math.abs(o.z - k.z) < 1.35 + w;
      for (const p of this.alive()) if (hit(p, .2) && this.t >= p.safe) this.hurt(p, 1, { x: r.x - k.dir * 3, z: k.z + (p.z > k.z ? -4 : 4) }, 15); for (const t of [...this.foes]) if (!FOES[t.k].fx && t.y < 1 && hit(t, 0) && !(t.shy > 0)) { t.shy = 1; this.strike(t, 20, 2); } for (const e of this.items) if (!e.by.length && !e.foe && !e.stow && e.y < .5 && hit(e, 0)) { e.vx = k.dir * 5; e.vz = (e.z > k.z ? 1 : -1) * 7; e.vy = 5; e.y = .1; e.hot = 1; this.breakIt(e); }
    }
    for (const v of m.vents) if (ventAt(v, this.t) === 1) for (const p of this.alive()) if (Math.abs(p.x - v.x) < v.w / 2 + .22 && Math.abs(p.z - v.z) < v.d / 2 + .15 && this.t >= p.safe) { this.hurt(p, 1, { x: v.x, z: v.z }, 8); if (m.theme === 'vault') { this.sfx('whistle', p.x, p.z); this.noise(p.x, p.z, 26); this.toast('The alarm. Everyone heard that', 'bad'); } }
  }
  tickItem(e) {
    if (e.stow) return; if (e.foe) { const f = this.foes.find((t) => t.id === e.foe); if (f) { e.x = f.x; e.z = f.z; e.y = 1; e.hot = 1; } else e.foe = 0; return; }
    if (e.by.length) { const p = this.players.get(e.by[0]); if (!p || p.held !== e.id) { e.by = []; return; } const d = holdAt(e.pid ? 'body' : e.it.id).at; e.x = p.x + Math.sin(p.a) * d; e.z = p.z + Math.cos(p.a) * d; e.y = HOLD; e.a = p.a; e.hot = 1; return; }
    const ground = cell(this.map, e.x, e.z); if (ground === GAP && e.y <= 0) return this.sink(e); if (ground !== GAP) { e.ox = e.x; e.oz = e.z; } if (ground >= BELT && e.y <= 0 && !e.vx && !e.vz) { e.x += [1, -1, 0, 0][ground - BELT] * 1.8 * DT; e.z += [0, 0, 1, -1][ground - BELT] * 1.8 * DT; collide(this.map, e, Math.min(.48, e.r)); e.hot = 1; }
    const moving = e.y > 0 || e.vy || e.vx || e.vz; if (moving) {
      e.hot = 1; if (e.y > 0 || e.vy > 0) { e.vy -= (this.map.theme === 'moon' ? 6 : 17) * DT; e.y += e.vy * DT; if (e.y <= 0) { e.y = 0; const v = -e.vy; e.vy = v > 3 ? v * .25 : 0; if (v > 2.5) { this.sfx('drop', e.x, e.z); this.noise(e.x, e.z, 6 + this.kg(e) * .1); } } }
      const f = e.y > .02 ? .995 : .84; e.vx *= f; e.vz *= f; if (Math.abs(e.vx) + Math.abs(e.vz) < .05) e.vx = e.vz = 0; const sp = Math.hypot(e.vx, e.vz), kg = this.kg(e), by = this.players.get(e.lastBy), steps = Math.ceil(sp * DT / .3) || 1;
      for (let s = 0; s < steps; s++) {
        e.x += e.vx * DT / steps; e.z += e.vz * DT / steps; const h = collide(this.map, e, Math.min(.48, e.r), false, !!e.thrown); if (h) { const v = -(e.vx * h.x + e.vz * h.z); if (kg >= 5 && v > 5) for (const w of this.map.secrets) if (!w.open && Math.hypot(w.x - e.x, w.z - e.z) < 1.3) this.openWall(w); if (v > 0) { e.vx += h.x * v * 1.3; e.vz += h.z * v * 1.3; if (v > .8) { this.sfx('bump', e.x, e.z); this.noise(e.x, e.z, 7 + kg * .1); } if (v > 4.5) this.breakIt(e, by); } }
        if (sp > 4 && e.y < 1.7) { for (const t of [...this.foes]) if (!(t.shy > 0) && t.y < 1.6 && Math.hypot(t.x - e.x, t.z - e.z) < t.r + e.r + .08) { t.shy = .4; this.strike(t, clamp(Math.sqrt(kg) * sp * .13, 1, 10), 1.2, by); e.vx *= -.3; e.vz *= -.3; this.breakIt(e, by); break; } if (e.thrown) for (const p of this.alive()) if (p.id !== e.lastBy && Math.hypot(p.x - e.x, p.z - e.z) < .3 + e.r) { p.kx = e.vx * .7; p.kz = e.vz * .7; e.vx *= .2; e.vz *= .2; this.sfx('thwack', p.x, p.z); } }
      }
      e.a += clamp(sp * .03, 0, .2) * (e.id % 2 ? 1 : -1);
    }
    if (inLift(this.map, e.x, e.z) && e.y < .6 && (e.thrown || !moving)) {
      if (e.pid) { const q = this.players.get(e.pid); if (q) this.revive(q, 1); return; } if (e.it.id === 'note') return; const by = this.players.get(e.lastBy), clean = e.thrown && by && !inLift(this.map, by.x, by.z), at = e.thrown; e.thrown = 0; if (e.nope || !this.stow(e)) { e.nope = 1; return; } if (clean && this.t - at < 2) { by.streak++; by.score.hauled += e.val; const tip = Math.round(15 * by.streak * D.lootMult(this.depth)); this.tips += tip; this.sfx('shot', e.x, e.z, by.streak); this.toast(`${by.streak > 1 ? by.streak + ' in a row' : 'Clean throw'}: ${money(tip)} tip`, 'gold'); }
    } else if (e.thrown && !moving) { e.thrown = 0; const by = this.players.get(e.lastBy); if (by) by.streak = 0; }
  }
  step() {
    this.t += DT; for (const p of this.players.values()) { this.tickPlayer(p); if (p.q.length > 3) this.tickPlayer(p); }
    if (this.phase === 'cab' && this.voteT > 0) { const b = Math.ceil(this.voteT); this.voteT -= DT; if (this.voteT < 5 && Math.ceil(this.voteT) !== b) this.sfx('beep'); if (this.voteT <= 0) this.tally(true); }
    if (this.phase === 'ride') return this.rideStep(); if (this.phase === 'fall') { if ((this.rt += DT) > 2.6) { const l = this.cargo.map((e) => e.it), s = this.insured(l); this.sell(s, 'fell', l.length - s.length); } return; }
    if (this.phase === 'sell') { this.stageT += DT; if (this.stage?.auto > 0 && (this.stage.auto -= DT) <= 0) this.go(this.stage.k === 'buyer' ? 'take' : 'next'); return; }
    if (this.phase !== 'floor') return;
    if (this.koT > 0 && (this.koT -= DT) <= 0) { const it = this.items.filter((e) => e.stow && !e.gate && !['gatekey', 'key'].includes(e.it.id)).map((e) => e.it); return this.sell(it, 'ko'); }
    for (const e of [...this.items]) this.tickItem(e); const ps = this.alive(); for (const a of ps) for (const b of ps) if (a.id < b.id) { const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01; if (d < .78) { const o = (.78 - d) * 3; a.kx -= dx / d * o; a.kz -= dz / d * o; b.kx += dx / d * o; b.kz += dz / d * o; } }
    if (this.decoy) { const q = this.decoy; q.t -= DT; if (Math.floor(q.t * 2) !== q.l) { q.l = Math.floor(q.t * 2); this.sfx('quack', q.x, q.z); this.noise(q.x, q.z, 13); } if (q.t < 0) this.decoy = null; }
    this.hazards(); tickFoes(this, DT); if (this.koT > 0) return;
    if (this.closing) { this.open = Math.max(0, this.open - DT / 1.5); if (this.open <= 0) this.depart(); return; } if (this.open < 1) { this.open = Math.min(1, this.open + DT / .7); return; }
    const b = Math.ceil(this.T); this.T -= DT; if (Math.ceil(this.T) !== b) { if (b === 31) { this.toast('30 seconds', 'bad'); this.sfx('horn'); } if (this.T < 10) this.sfx('beep'); } if (this.T <= 0) { this.closing = 1; this.sfx('doors'); }
  }
  depart() {
    const inn = this.alive().filter((p) => inLift(this.map, p.x, p.z)), out = [...this.players.values()].filter((p) => !inn.includes(p)), cargo = this.items.filter((e) => e.stow);
    if (!inn.length) { const hands = out.flatMap((p) => [this.item(p.held), ...p.pocket.map((it) => ({ it }))]).filter((e) => e && !e.pid && e.it.id !== 'gatekey' && e.it.id !== 'key').map((e) => e.it), l = cargo.map((e) => e.it).filter((it) => it.id !== 'gatekey' && it.id !== 'key'), s = this.insured(l); this.sfx('no'); return this.sell([...hands, ...s], 'left', l.length - s.length, hands); }
    for (const p of out) { p.down = false; p.pocket = []; p.hp = Math.max(1, p.hp - 1); this.toast(`${p.name} missed the lift and took the stairs`, 'bad'); } for (const p of inn) { const e = this.item(p.held); if (e && !e.pid) { p.keep = false; this.stow(e, p); } }
    this.cargo = this.items.filter((e) => e.stow).map((e) => ({ id: e.id, it: e.it })); this.toCab();
  }
  /* ---- the shop: opening boxes, haggling, rent ---- */
  sell(haul, why, lost = 0, hands = []) { this.phase = 'sell'; this.votes.clear(); this.setMap({ seed: 1, theme: 'hotel', kind: 'none' }); this.cargo = []; for (const p of this.players.values()) { p.down = false; p.pocket = []; } this.ev({ e: 'sell' }); this.gen = this.selling([...haul], why, lost, hands); this.go(); }
  go(a) { this.stageT = 0; const r = this.gen.next(a); if (r.done) { this.stage = null; this.phase = 'room'; for (const p of this.players.values()) { p.hp = D.hearts(this.up); p.ready = false; } this.ev({ e: 'room' }); this.crew(); return; } this.stage = r.value; if (this.n > 1 && !this.stage.auto) this.stage.auto = this.stage.k === 'sum' ? 40 : 14; this.ev({ e: 'stage', s: this.stage }); }
  *selling(haul, why, lost, hands) {
    const W = this.w, run = W.run, msg = (title, text, btn, it) => ({ k: 'msg', title, text, btn, it }), names = (l) => l.map(D.theItem).join(' and '), solo = this.n === 1, you = solo ? 'You' : 'The crew', things = `${lost} thing${lost === 1 ? '' : 's'}`;
    if (why === 'left') yield msg(`${you} took the stairs`, `The doors shut without ${solo ? 'you' : 'anyone'}, and ${things} rode off with the lift. ${hands.length ? `${you} kept hold of ${names(hands)}.` : 'Nobody was holding anything either.'}${haul.length > hands.length ? ` Insurance saved ${names(haul.slice(hands.length))}.` : ''}`, 'Fair enough');
    if (why === 'fell') yield msg('The cable gave out', `${you} walked away. ${things} did not.${haul.length ? ` Insurance saved ${names(haul)}.` : ''}`, 'Buy new trousers');
    if (why === 'ko') yield msg('Someone sent the lift back up', `${you} woke in the lobby with a headache. Whatever was already in the lift made it, but the hospital wants half of what it sells for.`, 'Ow');
    const gk = haul.findIndex((i) => i.id === 'gatekey'); if (gk >= 0) { const k = haul.splice(gk, 1)[0]; W.gates = Math.min(4, W.gates + 1); this.sfx('secret'); this.save(); yield msg(`Gate ${W.gates} is open`, `For good, even after an eviction. The shaft now runs to ${minus((W.gates + 1) * D.GATE)}, and an express lift to ${minus(W.gates * D.GATE)} is for sale upstairs.`, 'Deeper it is', k); } if (haul.some((i) => i.id === 'key')) W.gates = 5;
    for (let i = 0; i < haul.length; i++) if (D.isSealed(haul[i])) {
      const c = haul[i]; yield msg(INFO[c.id].name, `From ${minus(c.depth)}. Something slides around inside.`, 'Open it', c); this.sfx('rattle'); yield { k: 'rattle', it: c, auto: .8 }; const it = D.openSealed(c); haul[i] = it; this.sfx('reveal', undefined, undefined, it.finish === 'glitch' || it.finish === 'gold' ? 3 : it.value > 700 ? 2 : it.value > 250 ? 1 : 0);
      yield { k: 'msg', title: D.nameOf(it), offer: it.value, text: it.finish === 'glitch' ? 'It should not exist. It is worth a fortune.' : it.finish === 'gold' ? 'Solid gold, all the way through.' : it.value > 700 ? 'Now that is why you lift the heavy ones.' : it.value > 250 ? 'Well worth the lifting.' : 'It will sell to someone.', btn: 'Keep going', it };
    }
    const bonus = 1 + Object.keys(W.found).length * .01, worth = (it) => Math.round(it.value * bonus * (W.lux.gold ? 1.2 : 1) * (INFO[it.id].cat === run.wanted ? 1.5 : 1)), left = [...haul], nB = Math.min((W.lux.neon ? 4 : 3) + (this.n > 2 ? 1 : 0), Math.ceil(left.length / 2)), lines = []; let last = -1, total = 0, turn = 0;
    for (let b = 0; b < nB; b++) {
      const it = [...left].sort((x, y) => worth(y) * rnd(.5, 1.5) - worth(x) * rnd(.5, 1.5))[0]; left.splice(left.indexOf(it), 1); let i; do i = Math.floor(rnd(D.BUYERS.length)); while (i === last); last = i; const B = D.BUYERS[i], base = worth(it), ids = [...this.players.keys()], who = ids[turn++ % ids.length]; let mult = B.start + (W.lux.carpet ? .15 : 0), n = 0, line = B.say, got = null; this.sfx('step');
      while (got === null) { const p = B.walk[Math.min(n, B.walk.length - 1)] * (W.lux.tank ? .75 : 1), next = mult + B.step, a = yield { k: 'buyer', b: i, it, base, take: Math.round(base * mult), ask: Math.round(base * next), p: Math.round(p * 100), line, who, n, auto: solo ? 0 : 20 }; if (a !== 'push') { got = Math.round(base * mult); this.sfx('cash'); this.toast(money(got), 'gold'); } else if (Math.random() < p) { got = Math.round(base * .5); this.sfx('no'); this.toast('They walked out', 'bad'); } else { mult = next; n++; this.sfx('pick'); line = pick(['Fine. Fine!', 'You are robbing me.', 'My wife will notice this.', 'For that, I want the bag too.', 'I should walk. I am not walking.', 'All right, but only today.']); } }
      total += got; lines.push([D.nameOf(it), got]); yield { k: 'gone', b: i, auto: .7 };
    }
    for (const it of left) { const w = worth(it); total += w; lines.push([D.nameOf(it), w]); } let fresh = 0; const found = []; for (const it of haul) { if (!W.found[it.id]) fresh++; if (it.id === 'key') W.bottom = true; W.found[it.id] = Math.max(W.found[it.id] || 0, it.value); found.push([it.id, it.value]); }
    total = Math.round((total + fresh * 60 + (this.tips || 0)) * (why === 'ko' ? .5 : 1)); run.cash += total; const crew = Math.max(this.crewAt || 1, 1), due = run.day % 3 === 0, rent = W.lux.deed ? 0 : D.rentFor(run.cycle, crew), paid = due && run.cash >= rent, bust = due && !paid, day = run.day; if (total) this.sfx('cash'); if (paid) { run.cash -= rent; run.cycle++; } const cash = run.cash; run.day++; run.wanted = pick(Object.keys(D.CATS)); if (bust) W.run = D.newRun(); this.save();
    const S = [...this.players.values()], top = (k, t) => { const p = S.reduce((a, q) => (q.score[k] > a.score[k] ? q : a)); return p.score[k] > 0 ? [t, p.name] : null; }, awards = S.length > 1 ? [top('hauled', 'Best back'), top('broke', 'Butterfingers'), top('noise', 'Loudest'), top('downs', 'Most horizontal'), top('saves', 'Best friend'), top('hits', 'Handiest')].filter(Boolean) : [];
    lines.sort((a, b) => b[1] - a[1]); yield { k: 'sum', day, total, lines: lines.slice(0, 30), tips: this.tips || 0, fresh, ko: why === 'ko', rent: paid && rent ? rent : 0, bust, cash, awards, found, deep: this.maxDepth };
    if (haul.some((i) => i.id === 'key')) yield msg('The building is yours', 'The Master Key fits the front door, the lift, and the Landlord’s office. The Landlord has retired to −100, and the only thing left to buy is the deed. The keypad still knows floors that are not on the plans.', 'Keep digging'); if (bust) { this.sfx('snap'); yield msg(`Evicted on day ${day}`, `Rent was ${money(rent)} and the till held ${money(cash)}. The upgrades go with the lease, but the collection stays: ${Object.keys(W.found).length} finds, so everything sells for ${Object.keys(W.found).length}% more next time.`, 'Sign a new lease'); }
  }
  /* ---- reports ---- */
  packItem(e) { const r = (v) => Math.round(v * 100) / 100; return [e.id, r(e.x), r(e.z), r(e.y), r(e.a % 6.2832), e.val, (e.stow ? 1 : 0) | (e.it.broken ? 2 : 0) | (e.foe ? 4 : 0)]; }
  floorState() { return { fl: this.fl, plan: this.plan, phase: this.phase, dead: this.map.props.flatMap((p, i) => (p.dead ? [i] : [])), walls: this.map.secrets.flatMap((s, i) => (s.open ? [i] : [])), items: this.items.map((e) => this.pack(e)), f: this.f, depth: this.depth }; }
  // everything somebody needs who has just come in
  hello() { const l = [{ e: 'worldis', w: this.worldState() }]; if (this.phase === 'floor') l.push({ e: 'floor', st: this.floorState() }); else if (this.phase === 'cab') l.push({ e: 'cab', st: this.cabState() }); else if (this.phase === 'sell') l.push({ e: 'sell' }, { e: 'stage', s: this.stage }); else if (this.phase === 'ride' || this.phase === 'fall') l.push({ e: 'cab', st: this.cabState() }, { e: 'ride', from: this.depth, dest: this.next?.depth || 0 }); else l.push({ e: 'room' }); return l; }
  worldState() { const W = this.w; return { run: W.run, lux: W.lux, gates: W.gates, finds: Object.keys(W.found).length }; }
  snapshot(full, peek) { // peek: for the host's own screen, without marking anything as sent
    const r = (v) => Math.round(v * 100) / 100, moved = []; if (peek) this.items.forEach((e) => { if (full || e.hot || e.seenHot) moved.push(this.packItem(e)); e.seenHot = e.hot; }); else { this.turnN = (this.turnN || 0) + 1; this.items.forEach((e, i) => { if (full || e.hot || e.wasHot || (i + this.turnN) % 20 === 0) moved.push(this.packItem(e)); e.wasHot = e.hot; e.hot = 0; }); }
    const fl = this.phase === 'floor'; return { fl: this.fl, t: r(this.t), ph: this.phase, T: r(Math.max(0, this.T || 0)), o: r(this.open || 0), cl: this.closing ? 1 : 0, w: fl ? this.load() : this.kgs(), cp: this.cap(), sr: this.strands ?? 3, vt: r(this.voteT || 0), at: r(this.stage?.auto || 0), u: this.up, g: this.w.run.gear, d: this.decoy && [r(this.decoy.x), r(this.decoy.z)],
      p: [...this.players.values()].map((p) => [p.id, r(p.x), r(p.z), r(p.a % 6.2832), p.hp, p.held, (p.down ? 1 : 0) | (p.carried ? 2 : 0) | (this.t < p.safe ? 4 : 0) | (this.t < p.dim ? 8 : 0) | (this.t < (p.slipT || 0) ? 16 : 0), p.ack, r(p.kx), r(p.kz), p.pocket.length, r(p.slow), p.gait || 0, r(p.v || 0)]),
      i: moved, f: this.foes.map((t) => [t.id, D.FOE_IDS.indexOf(t.k), r(t.x), r(t.z), r(t.y), r(t.a % 6.2832), t.st, r(t.hp / t.max), t.stun > 0 ? 1 : 0, t.walk || 0, t.asleep ? 1 : 0, t.mad > 0 ? 1 : 0]) };
  }
}
