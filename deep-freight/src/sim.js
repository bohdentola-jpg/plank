// The rules. One copy runs on whoever hosts (or on your own machine when solo), and everyone else sends
// inputs and draws what it reports. No graphics, no DOM, so tools/test-rules.mjs can play it at full speed.
import * as D from './data.js';
import { ITEM_SIZE } from './sizes.js';
import { makeMap, collide, clear, field, downhill, spots, inLift, open, block, cell, CRACK, FLOOR } from './map.js';
import { tickFoes } from './foes.js';
const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k); // names arrive from other people's machines
const { rnd, clamp, pick, FOES, INFO } = D;
export const DT = 1 / 30, MAX = 4, BIT = { grab: 1, sprint: 2, sneak: 4, shove: 8, toss: 16, use: 32 };
export const radius = (id) => (id === 'cart' ? .72 : id === 'body' ? .35 : id === 'note' ? .25 : clamp(((ITEM_SIZE[id]?.[0] || .4) + (ITEM_SIZE[id]?.[1] || .4)) / 4, .17, .52));

// Shared by the host and by each guest guessing ahead for their own character.
export function walk(map, p, i, up) {
  let mx = clamp(+i.x || 0, -1, 1), mz = clamp(+i.z || 0, -1, 1); const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
  const moving = l > .05, sneak = i.b & BIT.sneak, run = i.b & BIT.sprint && !sneak && moving && p.sta > 0 && !p.tired; let sp = 3.7 * (1 + .07 * (up.boots || 0)) * (1 - (p.slow || 0)); if (run) sp *= 1.55; if (sneak) sp *= .5; if (p.down || p.carried) sp = 0;
  p.sta = clamp(p.sta + (run ? -DT : DT * (moving ? .35 : .7)), 0, 3 + (up.lungs || 0)); if (p.sta <= 0) p.tired = 1; if (p.sta > 1) p.tired = 0;
  p.kx *= .86; p.kz *= .86; if (Math.abs(p.kx) + Math.abs(p.kz) < .02) p.kx = p.kz = 0; p.x += (mx * sp + p.kx) * DT; p.z += (mz * sp + p.kz) * DT; if (!p.carried) collide(map, p, .3); p.gait = moving && sp ? (run ? 2 : sneak ? .5 : 1) : 0;
}

export class Sim {
  constructor({ cash = 0, level = 1 } = {}) { this.players = new Map(); this.up = {}; this.cash = cash; this.level = level; this.events = []; this.nid = 1; this.fl = 0; this.stats = { haul: 0, floors: 0, best: 0, bestName: '' }; this.used = []; this.lobby(); }
  ev(e) { this.events.push(e); }
  sfx(n, x, z, v) { this.ev({ e: 'sfx', n, x, z, v }); }
  toast(t, c = '', to) { this.ev({ e: 'toast', t, c, to }); }
  name(e) { return D.nameOf(e.it).toLowerCase(); }
  /* ---- people ---- */
  join({ name, hat, who }) {
    if (this.players.size >= MAX) return null; let id = 1; while (this.players.has(id)) id++;
    const p = { id, who, name: String(name || 'Someone').slice(0, 14), hat: has(D.HATS, hat) ? hat : 'none', x: this.map.home.x + (id % 2 ? -1 : 1) * .7 * (id > 2 ? 2 : 1), z: this.map.home.z, kx: 0, kz: 0, a: Math.PI, ax: 0, az: -1.5, hp: this.maxHp(), sta: 3, slow: 0, tired: 0, held: 0, down: false, carried: 0, gear: { flash: 1 }, q: [], ack: 0, last: { x: 0, z: 0, ax: 0, az: -1.5, b: 0, v: 0 }, dry: 0, safe: 0, cool: 0, ready: false, wait: 0, score: this.newScore() };
    this.players.set(id, p); this.toast(`${p.name} joined`, 'good'); this.crew(); return p;
  }
  newScore() { return { hauled: 0, broke: 0, hits: 0, downs: 0, saves: 0, noise: 0 }; }
  leave(id) { const p = this.players.get(id); if (!p) return; this.letGo(p); if (p.carried) this.drop(this.foes.find((f) => f.id === p.carried)); this.players.delete(id); for (const e of [...this.items]) if (e.pid === id) this.removeItem(e); this.toast(`${p.name} left`); this.crew(); this.checkReady(); }
  crew() { this.ev({ e: 'crew', l: [...this.players.values()].map((p) => ({ id: p.id, name: p.name, hat: p.hat, ready: p.ready, gear: p.gear, score: p.score })) }); }
  maxHp() { return 100 + 25 * (this.up.heart || 0); }
  alive() { return [...this.players.values()].filter((p) => !p.down && !p.carried); }
  input(id, list) { const p = this.players.get(id); if (!p || !Array.isArray(list)) return; for (const i of list.slice(-12)) { const n = (v, m) => (Number.isFinite(v) ? clamp(v, -m, m) : 0); if (Number.isInteger(i.s) && i.s > Math.max(p.ack, p.q.at(-1)?.s || 0) && p.q.length < 14) p.q.push({ s: i.s, x: n(i.x, 1), z: n(i.z, 1), ax: n(i.ax, 9), az: n(i.az, 9), b: i.b & 63, v: clamp(+i.v || 0, 0, 1) }); } }
  /* ---- floors ---- */
  setMap(o) { this.fl++; this.plan = o; this.map = makeMap(o); this.items = []; this.foes = []; this.fields = new Map(); this.noises = []; this.decoy = null; this.t = 0; this.spots = this.map.rooms.length ? spots(this.map) : [[this.map.home]]; for (const p of this.players?.values() || []) { p.held = 0; p.carried = 0; p.down = false; p.kx = p.kz = 0; p.slow = 0; p.x = this.map.home.x + ((p.id - 1) % 2 ? 1 : -1) * .8; p.z = this.map.home.z + (p.id > 2 ? .9 : 0); p.ready = false; } }
  lobby() { this.phase = 'lobby'; this.leaveT = 0; this.quota = 0; this.keeper = -1; this.setMap({ seed: 1, theme: 'hotel', kind: 'lobby' }); this.next = this.preview(); this.ev({ e: 'floor' }); this.crew(); }
  preview() { const d = D.depthOf(this.level), b = D.bossOf(this.level); const ok = Object.keys(D.THEMES).filter((t) => D.THEMES[t].from <= Math.max(2, d) && t !== this.lastTheme); return { level: this.level, depth: d, boss: b, theme: b >= 0 ? D.BOSSES[b].theme : pick(ok) }; }
  start(code) {
    const n = Math.max(1, this.players.size), c = code && D.CODES[code], L = this.level, d = c ? Math.max(10, D.depthOf(L)) : D.depthOf(L), theme = c || this.next.theme, luck = 1 + .3 * (this.up.penny || 0);
    this.lastTheme = theme; this.depth = d; this.bonus = !!c; this.keeper = c ? -1 : this.next.boss; this.phase = 'floor'; this.leaveT = 0; this.belled = false; this.haul = 0; this.lost = 0; this.wake = 0; this.keyIn = false; this.noted = false;
    const cols = c ? 2 : clamp(2 + (L > 2) + (L > 9) + (n > 2 && L > 1 ? 1 : 0), 2, 4), rows = c ? 2 : clamp(2 + (L > 5) + (L > 13), 2, 4);
    this.setMap({ seed: Math.floor(Math.random() * 2 ** 31), theme, cols, rows, kind: c ? 'code' : 'floor' }); const far = this.spots.map((l, i) => ({ l, i })).filter((r) => r.l.length && !this.map.rooms[r.i].start);
    // loot
    const free = () => pick(pick(far).l), put = (it) => { const q = free(); return this.addItem(it, q.x + rnd(-.25, .25), q.z + rnd(-.25, .25)); }, count = Math.round((9 + cols * rows * 2.2) * (.75 + .25 * n)) + (this.keeper >= 0 ? 8 : 0);
    for (let i = 0; i < count; i++) { const r = Math.random(); put(r < .1 ? this.sealed(Math.random() < .6 ? 'box' : Math.random() < .75 ? 'trunk' : 'safe') : theme === 'pond' ? D.makeItem('duck', d, 3) : theme === 'casino' ? D.rollItem(d, theme, Math.random() < .5 ? 3 : 1) : D.rollItem(d, theme, theme === 'void' || theme === 'flat' ? 2.4 : luck)); }
    if (theme === 'pond') put(D.makeItem('destiny', d)); if (this.keeper >= 0) for (let i = 0; i < 5; i++) put(D.makeItem(pick(['bowling', 'anvil', 'barbell', 'bust']), d));
    const total = this.items.reduce((a, e) => a + e.val, 0); this.quota = c ? 0 : Math.round(total * Math.min(.78, .48 + L * .013 + (n - 1) * .05) / 10) * 10; // a share of what is really there
    if (this.map.secret) { const q = this.map.secret; for (const [x, z] of [[-.7, -.6], [.7, .5], [-.5, .8]]) this.addItem(D.rollItem(d + 8, theme, 2.8), q.cx + x, q.cz + z); }
    if (Math.random() < .5) { const q = free(); this.addItem({ id: 'note', n: Math.floor(rnd(D.NOTES.length)) }, q.x, q.z); }
    this.addItem({ id: 'cart' }, this.map.home.x, this.map.home.z - 1.3);
    // residents, the further from the lift the better
    const cursed = Math.min(2, this.items.filter((e) => INFO[e.it.id].cursed).length), foes = c ? { flat: ['landlord'], casino: ['porter', 'porter', 'luggage'], pond: ['luggage'], void: ['tenant', 'portrait'] }[theme] : [...D.rollFoes(d, n).slice(0, this.keeper >= 0 ? 3 : 9), ...(this.keeper >= 0 ? D.BOSSES[this.keeper].foes : []), ...D.rollFoes(d, 1).slice(0, cursed)];
    for (const k of foes) this.addFoe(k); if (theme === 'flat') this.foes[0].asleep = true;
    this.ev({ e: 'floor' }); this.crew(); if (this.keeper >= 0) this.toast(`Gate ${D.minus(d)}. Beat ${D.BOSSES[this.keeper].name}, bring back the key`, 'bad');
  }
  sealed(id) { const S = D.SEALED[id]; return { id, value: Math.round((S.hint + S.hi) * .28 * D.lootMult(this.depth)), finish: 'plain' }; }
  farSpot(t) { const l = this.spots.flat(); let b = pick(l); for (let i = 0; i < 12; i++) { const q = pick(l); if (Math.hypot(q.x - t.x, q.z - t.z) > Math.hypot(b.x - t.x, b.z - t.z)) b = q; } return b; }
  addFoe(k, x, z) {
    const F = FOES[k]; if (x === undefined || !open(this.map, x, z) || inLift(this.map, x, z)) { const l = this.spots.flat().filter((q) => q.far > 11), q = pick(l.length ? l : this.spots.flat()); x = q.x; z = q.z; }
    const hp = Math.round(F.hp * (F.boss ? .7 + .3 * this.players.size : 1) * (1 + this.depth * .006)), t = { id: this.nid++, k, x, z, y: 0, a: rnd(6), r: F.r, hp, max: hp, delay: F.boss ? 1.5 : 2, stun: 0, st: '', t: rnd(1, 4), age: rnd(9), rest: 0 };
    if (k === 'luggage' && this.t < 1) t.st = 'trunk'; if (k === 'chandelier') { t.st = 'hang'; t.y = 2.9; } this.foes.push(t); return t;
  }
  /* ---- things ---- */
  addItem(it, x, z, extra) { const e = { id: this.nid++, it, x, z, y: 0, vx: 0, vz: 0, vy: 0, a: rnd(6), val: it.value || 0, max: it.value || 0, r: radius(it.id), by: [], cart: 0, foe: 0, hot: 1, ...extra }; this.items.push(e); if (this.t > 0) this.ev({ e: 'add', i: this.pack(e) }); return e; }
  pack(e) { return { id: e.id, it: e.it, pid: e.pid, s: this.packItem(e) }; }
  item(id) { return id ? this.items.find((e) => e.id === id) : null; }
  removeItem(e) { this.release(e); this.items = this.items.filter((q) => q !== e); if (e.foe) { const f = this.foes.find((t) => t.id === e.foe); if (f) f.loot = 0; } for (const q of this.items) if (q.cart === e.id) q.cart = 0; this.ev({ e: 'del', id: e.id }); }
  release(e) { for (const id of e.by) { const p = this.players.get(id); if (p) p.held = 0; } e.by = []; }
  letGo(p) { const e = this.item(p.held); p.held = 0; if (!e) return; e.by = e.by.filter((i) => i !== p.id); if (!e.by.length) this.settle(e); }
  settle(e) { if (e.it.id === 'cart') return; const c = this.items.find((q) => q.it.id === 'cart' && Math.hypot(q.x - e.x, q.z - e.z) < .75 && Math.hypot(e.vx, e.vz) < 5); if (c && this.inCart(c).length < this.cap() && this.kg(e) < 80) { const n = this.inCart(c).length; e.cart = c.id; e.ox = (n % 2 ? .24 : -.24); e.oz = ((n >> 1) % 3 - 1) * .38; e.oy = .35 + Math.floor(n / 6) * .35; e.vx = e.vz = e.vy = 0; this.sfx('load', e.x, e.z); } }
  cap() { return 6 + 3 * (this.up.trolley || 0); }
  inCart(c) { return this.items.filter((e) => e.cart === c.id); }
  kg(e) { if (e.float > this.t) return 2; if (e.it.id === 'cart') return 14 + this.inCart(e).reduce((a, q) => a + this.kg(q) * .12, 0); return INFO[e.it.id].kg || 5; }
  lose(e, v) { if (!(e.val > 0) || e.it.id === 'gatekey' || e.it.id === 'key' || v < 1) return; v = Math.min(e.val, Math.round(v * (1 - .15 * (this.up.padding || 0)))); if (v < 1) return; e.val -= v; this.lost += v; e.hot = 1; const p = this.players.get(e.lastBy); if (p) p.score.broke += v; this.ev({ e: 'loss', x: e.x, z: e.z, v }); if (e.val < e.max * .12) { this.sfx('smash', e.x, e.z); this.removeItem(e); } else this.sfx(INFO[e.it.id].fragile ? 'crack' : 'bump', e.x, e.z); }
  bump(e, v) {
    if (e.it.id === 'cart') { if (v > 6.5) for (const q of this.inCart(e)) { q.cart = 0; q.vx = e.vx + rnd(-2, 2); q.vz = e.vz + rnd(-2, 2); q.vy = 3; } if (v > 2) this.sfx('clang', e.x, e.z); return; }
    if (v > 2.5) this.noise(e.x, e.z, 4 + v * .7); if (e.pid) { if (v > 2) this.sfx('bump', e.x, e.z); return; } if (v < 3.6) return;
    if (D.SEALED[e.it.id] && v > 5) return this.crackOpen(e); this.lose(e, e.max * (v - 3.4) * (INFO[e.it.id].fragile ? .13 : .05));
  }
  crackOpen(e) { const S = D.SEALED[e.it.id], it = D.rollItem(this.depth, this.map.theme, S.luck + .3 * (this.up.penny || 0)); it.value = Math.round(it.value * S.mult); this.sfx('smash', e.x, e.z); this.sfx('reveal', e.x, e.z, { plain: 0, mint: 1, gold: 2, glitch: 3 }[it.finish]); const n = this.addItem(it, e.x, e.z); n.vy = 4; this.removeItem(e); this.toast(`Out popped ${this.name(n)}, ${D.money(n.val)}`, it.finish === 'plain' ? 'good' : 'gold'); }
  openWall() { const q = this.map.secret; if (!q || q.open) return; q.open = true; this.map.grid[Math.floor(q.z) * this.map.W + Math.floor(q.x)] = FLOOR; this.fields.clear(); this.ev({ e: 'wall' }); this.sfx('smash', q.x, q.z); this.sfx('secret', q.x, q.z); this.noise(q.x, q.z, 14); this.toast('A hidden room', 'gold'); }
  /* ---- what foes can ask ---- */
  noise(x, z, r) { this.noises.push({ x, z, r, at: this.t }); if (this.noises.length > 30) this.noises.shift(); }
  heard(t, k = 1) { let b = null; for (const n of this.noises) if (n.at > (t.ear || 0) && Math.hypot(n.x - t.x, n.z - t.z) < n.r * k && (!b || n.r > b.r)) b = n; if (b) t.ear = this.t; return b; }
  wide(x, z, X, Z, r) { const d = Math.hypot(X - x, Z - z) || 1, nx = -(Z - z) / d * r * .8, nz = (X - x) / d * r * .8, m = this.map, line = (a, b, c, e) => { const n = Math.ceil(d / .3); for (let i = 1; i <= n; i++) { const px = a + (c - a) * i / n, pz = b + (e - b) * i / n; if (cell(m, px, pz) !== FLOOR || m.cover[Math.floor(pz) * m.W + Math.floor(px)]) return false; } return true; }; return line(x + nx, z + nz, X + nx, Z + nz) && line(x - nx, z - nz, X - nx, Z - nz); }
  route(t, x, z) { const big = !!FOES[t.k].big, key = Math.floor(x) + ',' + Math.floor(z) + big; let f = this.fields.get(key); if (!f) { if (this.fields.size > 40) this.fields.clear(); f = field(this.map, x, z, { ghost: big }); this.fields.set(key, f); } return downhill(this.map, f, t.x, t.z); }
  closest(t, r) { let b = null, d = r; for (const p of this.alive()) { if (inLift(this.map, p.x, p.z)) continue; const q = Math.hypot(p.x - t.x, p.z - t.z); if (q < d) { d = q; b = p; } } return b; }
  spot(t, r) { let b = null, d = r; for (const p of this.alive()) { if (inLift(this.map, p.x, p.z)) continue; const q = Math.hypot(p.x - t.x, p.z - t.z), far = p.gait === .5 ? r * .5 : r; if (q < d && q < far && clear(this.map, t.x, t.z, p.x, p.z)) { d = q; b = p; } } return b; }
  watched(t) { return this.alive().some((p) => { const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz); return d < 13 && (d < .01 || (dx * Math.sin(p.a) + dz * Math.cos(p.a)) / d > .55) && clear(this.map, p.x, p.z, t.x, t.z); }); }
  meet(t) { if (t.met) return; t.met = 1; this.ev({ e: 'meet', k: t.k, x: t.x, z: t.z }); if (!['porter', 'luggage'].includes(t.k)) this.sfx('tenant', t.x, t.z); }
  drop(t) { if (!t) return; const p = this.players.get(t.carry); t.carry = 0; if (p) { p.carried = 0; p.safe = this.t + 1; collide(this.map, p, .3); } const e = this.item(t.loot); t.loot = 0; if (e) { e.foe = 0; e.vy = 3; e.hot = 1; } }
  hurt(p, n, t, kick = 7) {
    if (p.down || this.t < p.safe || this.phase !== 'floor') return; p.safe = this.t + 1.1; p.hp -= n; const dx = p.x - (t?.x ?? p.x), dz = p.z - (t?.z ?? p.z), d = Math.hypot(dx, dz) || 1; p.kx = dx / d * kick; p.kz = dz / d * kick; if (n > 24) this.letGo(p);
    this.sfx('ouch', p.x, p.z); this.ev({ e: 'hurt', p: p.id, n }); this.noise(p.x, p.z, 5); if (p.hp > 0) return; if (p.carried) this.drop(this.foes.find((f) => f.id === p.carried));
    p.hp = 0; p.score.downs++; this.letGo(p); this.sfx('fall1', p.x, p.z);
    if (!this.belled && (this.players.size === 1 || this.up.bell)) { this.belled = true; p.x = this.map.home.x; p.z = this.map.home.z + 1; p.kx = p.kz = 0; p.hp = 40; p.safe = this.t + 3; this.ev({ e: 'warp', p: p.id }); this.toast(`${p.name} was dragged back to the lift. That only works once a floor`, 'bad'); return; }
    p.down = true; this.addItem({ id: 'body' }, p.x, p.z, { pid: p.id, vy: 2 }); this.toast(`${p.name} is out cold. Drag them to the lift`, 'bad'); this.checkOver();
  }
  revive(p, hp) { const b = this.items.find((e) => e.pid === p.id); if (b) { p.x = b.x; p.z = b.z; this.removeItem(b); } p.down = false; p.hp = hp; p.kx = p.kz = 0; p.safe = this.t + 2; collide(this.map, p, .3); this.sfx('secret', p.x, p.z); this.toast(`${p.name} is back`, 'good'); }
  checkOver() { if (this.phase === 'floor' && this.players.size && [...this.players.values()].every((p) => p.down)) { this.phase = 'over'; this.overT = 0; this.ev({ e: 'over', level: this.level, depth: this.depth, stats: this.stats }); this.sfx('snap'); this.crew(); } }
  strike(t, dmg, stun = .6, by) {
    if (t.asleep) { t.hp -= dmg; } else { if (t.guard) { this.sfx('clang', t.x, t.z); this.ev({ e: 'word', x: t.x, z: t.z, t: 'Armoured' }); return; } if (t.st === 'hang' || t.y > 1.6) return; t.hp -= dmg; if (!FOES[t.k].boss) t.stun = Math.max(t.stun, FOES[t.k].big ? stun * .3 : stun); else if (stun > 2) t.stun = Math.max(t.stun, 1.5); }
    this.sfx('thwack', t.x, t.z); this.ev({ e: 'word', x: t.x, z: t.z, t: '-' + Math.round(dmg * 10) }); if (by) by.score.hits++; if (t.carry || t.loot) { if (t.carry && by) by.score.saves++; this.drop(t); t.delay = 2; } if (t.hp > 0) return;
    this.foes = this.foes.filter((f) => f !== t); this.drop(t); this.ev({ e: 'poof', x: t.x, z: t.z, big: FOES[t.k].big ? 2 : 1 }); if (t.k === 'luggage') this.addItem(this.sealed('trunk'), t.x, t.z).vy = 3; else if (!FOES[t.k].boss && Math.random() < .5) this.addItem(D.rollItem(this.depth, this.map.theme, 1.6), t.x, t.z).vy = 3;
    if (FOES[t.k].boss) { if (t.k === 'bride' || t.k === 'groom') { const o = this.foes.find((f) => f.k === 'bride' || f.k === 'groom'); if (o) { this.toast(`${FOES[o.k].name} is furious`, 'bad'); return; } } this.sfx('secret', t.x, t.z); for (let i = 0; i < 3; i++) { const e = this.addItem(D.rollItem(this.depth + 10, this.map.theme, 3), t.x, t.z); e.vx = rnd(-3, 3); e.vz = rnd(-3, 3); e.vy = 4; } if (this.keeper >= 0) { const last = this.keeper === 4; this.addItem(last ? D.makeItem('key', this.depth) : { id: 'gatekey', finish: 'plain', value: 0 }, t.x, t.z, { gate: 1 }).vy = 5; this.toast('The key! Get it to the lift', 'gold'); } else this.toast(`${FOES[t.k].name} is down`, 'gold'); }
  }
  /* ---- the crew's own actions ---- */
  act(id, m) {
    const p = this.players.get(id); if (!p || !m || typeof m !== 'object') return; const deny = (t) => { this.toast(t, '', id); this.ev({ e: 'sfx', n: 'no', to: id }); };
    if (m.a === 'say') { const t = String(m.t || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 90); if (t && (p.sayT || 0) < Date.now() - 400) { p.sayT = Date.now(); this.ev({ e: 'say', p: id, t }); if (this.phase === 'floor' && !p.down) this.noise(p.x, p.z, 9); } }
    if (m.a === 'ping' && Number.isFinite(m.x) && Number.isFinite(m.z)) this.ev({ e: 'ping', p: id, x: clamp(m.x, 0, this.map.W), z: clamp(m.z, 0, this.map.H) });
    if (m.a === 'hat' && has(D.HATS, m.h)) { p.hat = m.h; this.crew(); }
    if (m.a === 'gear') this.useGear(p, m.g, deny);
    if (this.phase === 'over' && m.a === 'again' && this.overT > 1.5) { this.restart(); return; }
    if (this.phase !== 'lobby') return;
    if (m.a === 'up' && has(D.UPGRADES, m.u)) { const l = this.up[m.u] || 0, c = D.upCost(m.u, l); if (l >= D.UPGRADES[m.u].max) return; if (this.cash < c) return deny('Not enough cash'); this.cash -= c; this.up[m.u] = l + 1; if (m.u === 'heart') for (const q of this.players.values()) q.hp += 25; this.sfx('cash'); this.toast(`${p.name} bought ${D.UPGRADES[m.u].name}`, 'good'); }
    if (m.a === 'buy' && has(D.GEAR, m.g)) { const c = D.GEAR[m.g].cost; if ((p.gear[m.g] || 0) >= 3) return deny('You have three already'); if (this.cash < c) return deny('Not enough cash'); this.cash -= c; p.gear[m.g] = (p.gear[m.g] || 0) + 1; this.sfx('cash'); this.crew(); }
    if (m.a === 'ready') { p.ready = !!m.on; this.crew(); this.checkReady(); }
    if (m.a === 'code') { const c = String(m.c); if (!has(D.CODES, c)) return deny('Nothing happens'); if (this.used.includes(c)) return deny('Once a run is plenty'); this.used.push(c); this.toast(`${p.name} pressed ${c}. The lift knows that one`, 'gold'); this.start(c); }
  }
  checkReady() { if (this.phase === 'lobby' && this.players.size && [...this.players.values()].every((p) => p.ready)) this.start(); }
  restart() { this.up = {}; this.cash = 0; this.level = 1; this.used = []; this.stats = { haul: 0, floors: 0, best: 0, bestName: '' }; for (const p of this.players.values()) { p.hp = 100; p.gear = { flash: 1 }; p.score = this.newScore(); } this.lobby(); }
  useGear(p, g, deny) {
    if (this.phase !== 'floor' || p.down || p.carried || !has(D.GEAR, g) || !(p.gear[g] > 0)) return; const fx = Math.sin(p.a), fz = Math.cos(p.a), at = (d) => { for (; d > .3; d -= .3) if (clear(this.map, p.x, p.z, p.x + fx * d, p.z + fz * d) && open(this.map, p.x + fx * d, p.z + fz * d)) break; return { x: p.x + fx * d, z: p.z + fz * d }; };
    if (g === 'snack') { if (p.hp >= this.maxHp()) return deny('You are not hungry'); p.hp = Math.min(this.maxHp(), p.hp + 50); this.sfx('load', p.x, p.z); }
    if (g === 'salts') { const b = this.items.filter((e) => e.pid).sort((a, c) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(c.x - p.x, c.z - p.z))[0]; if (!b || Math.hypot(b.x - p.x, b.z - p.z) > 3) return deny('Nobody here needs waking'); p.score.saves++; this.revive(this.players.get(b.pid), 60); }
    if (g === 'flash') { this.ev({ e: 'flash', x: p.x, z: p.z, a: p.a }); this.sfx('flash', p.x, p.z); for (const t of this.foes) { const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz) || 1; if (d < 10 && (dx * fx + dz * fz) / d > .4 && clear(this.map, p.x, p.z, t.x, t.z) && t.st !== 'hang') { this.drop(t); t.stun = FOES[t.k].boss ? 2 : 5; } } }
    if (g === 'decoy') { const q = at(4); this.decoy = { ...q, t: 9 }; }
    if (g === 'cracker') { const q = at(3.5); this.sfx('boom', q.x, q.z); this.ev({ e: 'poof', x: q.x, z: q.z, big: 3 }); this.ev({ e: 'shake', x: q.x, z: q.z, r: 9 }); this.noise(q.x, q.z, 20); for (const t of [...this.foes]) if (Math.hypot(t.x - q.x, t.z - q.z) < 3.2 + t.r) this.strike(t, 8, 3, p); const w = this.map.secret; if (w && Math.hypot(w.x - q.x, w.z - q.z) < 3.6) this.openWall(); for (const e of [...this.items]) if (!e.cart && Math.hypot(e.x - q.x, e.z - q.z) < 2) this.lose(e, e.max * .25); }
    if (g === 'balloon') { const e = this.item(p.held); if (!e) return deny('Hold something first'); e.float = this.t + 25; e.hot = 1; this.sfx('squeak', p.x, p.z); }
    p.gear[g]--; this.crew();
  }
  grab(p) {
    const rch = 3 + .6 * (this.up.reach || 0), l = Math.hypot(p.ax, p.az) || 1, k = Math.min(1, rch / l), tx = p.x + p.ax * k, tz = p.z + p.az * k; let b = null, bd = 1.15;
    for (const e of this.items) { if (e.foe) continue; const d = Math.max(0, Math.hypot(e.x - tx, e.z - tz) - e.r * .6) + (e.it.id === 'cart' ? .25 : 0), far = Math.hypot(e.x - p.x, e.z - p.z); if (d < bd && far < rch + .6 && (far < .8 || clear(this.map, p.x, p.z, e.x, e.z))) { bd = d; b = e; } } return b;
  }
  tickPlayer(p) {
    let i = p.q.shift(); if (i) { p.ack = i.s; p.dry = 0; p.last = i; } else if (++p.dry > 8) p.last = i = { ...p.last, x: 0, z: 0, b: p.last.b & BIT.grab, v: 0 }; else i = p.last;
    const was = p.b || 0; p.b = i.b; p.ax = i.ax; p.az = i.az; p.v = i.v; const l = Math.hypot(i.ax, i.az); if (l > .05) p.a = Math.atan2(i.ax, i.az);
    let e = this.item(p.held); p.slow = e ? clamp(this.kg(e) / e.by.length / (130 * this.str()), 0, .55) : 0; walk(this.map, p, i, this.up); if (p.down) return;
    if (this.phase === 'floor' && p.gait >= 1 && !inLift(this.map, p.x, p.z) && (p.stepT = (p.stepT || 0) + DT * p.gait) > .34) { p.stepT = 0; this.sfx('step', p.x, p.z); this.noise(p.x, p.z, p.gait > 1 ? 8 : 4); }
    if (i.v > .12 && this.phase === 'floor' && !inLift(this.map, p.x, p.z) && (p.vT = (p.vT || 0) + DT) > .4) { p.vT = 0; p.score.noise++; this.noise(p.x, p.z, 4 + i.v * 14); }
    if (p.carried) { if (i.b & BIT.shove && !(was & BIT.shove) && ++p.wriggle > 9) { const t = this.foes.find((f) => f.id === p.carried); this.drop(t); t.stun = 2; } return; }
    if (!(i.b & BIT.grab)) this.letGo(p); else if (!p.held && !(was & BIT.grab) || (!p.held && p.want)) { e = this.grab(p); p.want = !e; if (e) { if (e.it.id === 'note') { this.ev({ e: 'note', n: e.it.n, p: p.id }); this.sfx('secret', e.x, e.z); this.removeItem(e); } else { p.held = e.id; e.by.push(p.id); e.cart = 0; e.lastBy = p.id; this.sfx('pick', p.x, p.z); } } }
    if (!(i.b & BIT.grab)) p.want = false;
    p.cool -= DT; if (i.b & BIT.toss && !(was & BIT.toss) && (e = this.item(p.held))) { const v = Math.min(12, 13 * Math.min(1, 16 * this.str() / this.kg(e))), q = l || 1; p.held = 0; this.release(e); e.vx = i.ax / q * v; e.vz = i.az / q * v; e.vy = 2.6; e.thrown = this.t; e.lastBy = p.id; p.want = false; this.sfx('toss', p.x, p.z); }
    else if (i.b & BIT.shove && !(was & BIT.shove) && p.cool <= 0) {
      p.cool = .5; this.ev({ e: 'swing', p: p.id }); this.sfx('toss', p.x, p.z); const fx = Math.sin(p.a), fz = Math.cos(p.a), hit = (o, r) => { const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1; return d < 1.5 + r && ((dx * fx + dz * fz) / d > .3 || d < .7); };
      for (const t of [...this.foes]) if (hit(t, t.r)) this.strike(t, 1 + .8 * (this.up.pan || 0), .7, p); for (const o of this.alive()) if (o !== p && hit(o, .3)) { o.kx = fx * 9; o.kz = fz * 9; this.sfx('thwack', o.x, o.z); } for (const o of this.items) if (!o.by.length && !o.cart && !o.foe && hit(o, o.r)) { const v = Math.min(5, 60 / this.kg(o)); o.vx += fx * v; o.vz += fz * v; o.hot = 1; }
    }
    if (i.b & BIT.use && !(was & BIT.use)) this.lever(p);
  }
  str() { return 1 + .28 * (this.up.arms || 0); }
  lever(p) {
    if (this.phase !== 'floor' || !inLift(this.map, p.x, p.z)) return; const no = (t) => { this.toast(t, '', p.id); this.ev({ e: 'sfx', n: 'no', to: p.id }); };
    if (this.leaveT > 0) { this.leaveT = 0; this.sfx('ding'); return this.toast(`${p.name} held the doors`); } if (this.keeper >= 0 && !this.keyIn) return no('The shaft is gated. You need the key in here'); if (this.haul < this.quota) return no(`${D.money(this.quota - this.haul)} short`);
    this.leaveT = 7; this.sfx('doors'); this.toast(`${p.name} pulled the lever. Doors closing!`, 'gold');
  }
  tickItem(e) {
    if (e.cart) { const c = this.item(e.cart); if (!c) { e.cart = 0; return; } const s = Math.sin(c.a), k = Math.cos(c.a); e.x = c.x + e.ox * k + e.oz * s; e.z = c.z - e.ox * s + e.oz * k; e.y = e.oy; e.a = c.a; e.hot = c.hot; return; }
    if (e.foe) { const f = this.foes.find((t) => t.id === e.foe); if (f) { e.x = f.x; e.z = f.z; e.y = 1; e.hot = 1; } else e.foe = 0; return; }
    const kg = this.kg(e), n = e.by.length; if (n) {
      let tx = 0, tz = 0, m = 0; const S = this.str() * n, rch = 2.6 + .6 * (this.up.reach || 0);
      for (const id of [...e.by]) { const p = this.players.get(id); if (!p) { e.by = e.by.filter((q) => q !== id); continue; } const l = Math.hypot(p.ax, p.az) || 1, k = clamp(l, .7 + e.r, rch) / l; tx += p.x + p.ax * k; tz += p.z + p.az * k; m++; if (Math.hypot(e.x - p.x, e.z - p.z) > rch + 1.8 || !open(this.map, e.x, e.z)) { this.letGo(p); this.sfx('no', p.x, p.z); } }
      if (!m || !e.by.length) return; tx /= m; tz /= m; const max = Math.min(9, 115 * S / kg), dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz), v = Math.min(max, d * 9), a = Math.min(1, 90 * S / kg * DT + .06), gx = d > .01 ? dx / d * v : 0, gz = d > .01 ? dz / d * v : 0;
      e.vx += (gx - e.vx) * a; e.vz += (gz - e.vz) * a; const lift = e.it.id !== 'cart' && kg < 34 * S ? .45 : 0; e.y += (lift - e.y) * .2; e.vy = 0; e.hot = 1; if (e.it.id === 'cart') { const p = this.players.get(e.by[0]); let w = (Math.atan2(e.x - p.x, e.z - p.z) - e.a) % (Math.PI * 2); if (w > Math.PI) w -= Math.PI * 2; if (w < -Math.PI) w += Math.PI * 2; e.a += w * .15; }
    } else { if (e.y > 0 || e.vy > 0) { const g = this.map.theme === 'moon' ? 6 : 17; e.vy -= g * DT; e.y += e.vy * DT; if (e.y <= 0) { e.y = 0; const v = -e.vy; e.vy = v > 3 ? v * .25 : 0; if (v > 3.2) this.sfx('drop', e.x, e.z); if (e.thrown) { this.settle(e); if (e.cart) return; } } } const f = e.y > .02 ? .995 : e.it.id === 'cart' ? .93 : .84; e.vx *= f; e.vz *= f; if (Math.abs(e.vx) + Math.abs(e.vz) < .05) { e.vx = e.vz = 0; if (e.y === 0) { e.thrown = 0; return; } } e.hot = 1; }
    const sp = Math.hypot(e.vx, e.vz), steps = Math.ceil(sp * DT / .3) || 1; for (let s = 0; s < steps; s++) {
      e.x += e.vx * DT / steps; e.z += e.vz * DT / steps; const w = this.map.secret, h = collide(this.map, e, Math.min(.48, e.r)); if (h) { const v = -(e.vx * h.x + e.vz * h.z); if (w && !w.open && kg >= 5 && v > 5 && Math.hypot(w.x - e.x, w.z - e.z) < 1.3) this.openWall(); if (v > 0) { e.vx += h.x * v * 1.25; e.vz += h.z * v * 1.25; this.bump(e, v); if (!this.items.includes(e)) return; } }
      if (sp > 4.5 && e.y < 1.6) { for (const t of [...this.foes]) if (!t.shy && t.y < 1.6 && Math.hypot(t.x - e.x, t.z - e.z) < t.r + e.r) { t.shy = .4; this.strike(t, clamp(Math.sqrt(kg) * sp * .11, .5, 9), 1.2, this.players.get(e.lastBy)); e.vx *= -.3; e.vz *= -.3; this.bump(e, sp * .55); if (!this.items.includes(e)) return; break; } if (e.thrown) for (const p of this.alive()) if (p.id !== e.lastBy && Math.hypot(p.x - e.x, p.z - e.z) < .3 + e.r) { p.kx = e.vx * .7; p.kz = e.vz * .7; e.vx *= .2; e.vz *= .2; this.sfx('thwack', p.x, p.z); } }
    }
    if (sp > .3) e.a += clamp(sp * .03, 0, .2) * (e.id % 2 ? 1 : -1) * (e.it.id === 'cart' ? 0 : 1);
  }
  tickContacts() { // things nudge each other, people nudge light things
    const l = this.items.filter((e) => !e.cart && !e.foe && e.y < .7); for (let i = 0; i < l.length; i++) { const a = l[i]; if (!a.hot) continue; for (const b of l) { if (a === b || (b.hot && b.id < a.id)) continue; const loaded = a.it.id === 'cart' || b.it.id === 'cart'; if (loaded && (a.by.length || b.by.length) && a.it.id !== b.it.id && (a.it.id === 'cart' ? b.by.length : a.by.length)) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01, o = (a.r + b.r) * .85 - d; if (o <= 0) continue; const ma = this.kg(a), mb = this.kg(b), nx = dx / d, nz = dz / d, k = mb / (ma + mb), v = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; a.x -= nx * o * k; a.z -= nz * o * k; b.x += nx * o * (1 - k); b.z += nz * o * (1 - k); collide(this.map, a, Math.min(.48, a.r)); collide(this.map, b, Math.min(.48, b.r)); b.hot = 1; if (v > 0) { a.vx -= nx * v * k * 1.2; a.vz -= nz * v * k * 1.2; b.vx += nx * v * (1 - k) * 1.2; b.vz += nz * v * (1 - k) * 1.2; if (v > 4) { this.bump(a, v * k); this.bump(b, v * (1 - k)); } } } }
    for (const p of this.alive()) for (const e of l) if (!e.by.includes(p.id) && e.y < .3) { const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || .01, o = e.r + .2 - d; if (o > 0) { const v = o * Math.min(6, 40 / this.kg(e)); e.vx += dx / d * v; e.vz += dz / d * v; e.hot = 1; } }
    const ps = this.alive(); for (const a of ps) for (const b of ps) if (a.id < b.id) { const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01; if (d < .5) { const o = (.5 - d) * 3; a.kx -= dx / d * o; a.kz -= dz / d * o; b.kx += dx / d * o; b.kz += dz / d * o; } }
  }
  step() {
    this.t += DT; for (const p of this.players.values()) { this.tickPlayer(p); if (p.q.length > 3) this.tickPlayer(p); } if (this.phase === 'over') { this.overT += DT; return; }
    for (const e of this.items) if (e.it.id === 'cart') this.tickItem(e); for (const e of [...this.items]) if (e.it.id !== 'cart') this.tickItem(e); this.tickContacts(); if (this.phase !== 'floor') return;
    if (this.decoy) { const q = this.decoy; q.t -= DT; if (Math.floor(q.t * 2) !== q.l) { q.l = Math.floor(q.t * 2); this.sfx('quack', q.x, q.z); this.noise(q.x, q.z, 13); } if (q.t < 0) this.decoy = null; }
    tickFoes(this, DT); if (this.phase !== 'floor') return;
    if (this.quota && Math.floor(this.t) !== this.sec) { this.sec = Math.floor(this.t); const left = this.items.reduce((a, e) => a + e.val, 0); if (left < this.quota && this.haul < this.quota) { this.quota = Math.floor(left * .85 / 10) * 10; this.toast(`Too much is broken. The office lowered the quota to ${D.money(this.quota)}`, 'bad'); } } // never leave a floor that cannot be finished
    let h = 0; this.keyIn = false; for (const e of [...this.items]) { if (e.by.length || e.foe || !inLift(this.map, e.x, e.z)) continue; if (e.gate) this.keyIn = true; if (e.pid && e.y < .1) { const p = this.players.get(e.pid), s = this.players.get(e.lastBy); if (s) s.score.saves++; this.revive(p, 35); continue; } h += e.val; }
    if (h !== this.haul) { if (h > this.haul) { this.sfx('cash'); if (this.quota && h >= this.quota && this.haul < this.quota) { this.sfx('shot'); this.toast(this.keeper >= 0 && !this.keyIn ? 'Quota met. Now the key' : 'Quota met. Pull the lever, or get greedy', 'gold'); } } this.haul = h; }
    if (this.t > 270 + this.wake * 40 && this.wake < 12) { if (!this.wake) { this.toast('The building is waking up', 'bad'); this.sfx('growl'); } this.wake++; const k = D.rollFoes(Math.max(10, this.depth))[0]; if (k && k !== 'chandelier') this.addFoe(k); }
    if (this.leaveT > 0) { const b = Math.ceil(this.leaveT); this.leaveT -= DT; if (Math.ceil(this.leaveT) !== b) this.sfx('beep'); if (this.leaveT <= 0) this.depart(); }
  }
  depart() {
    const inn = this.alive().filter((p) => inLift(this.map, p.x, p.z)); if (!inn.length) { this.leaveT = 0; this.sfx('doors'); return this.toast('The lift will not leave empty', 'bad'); }
    const left = [...this.players.values()].filter((p) => !inn.includes(p)), got = this.items.filter((e) => e.val > 0 && !e.foe && inLift(this.map, e.x, e.z)), haul = got.reduce((a, e) => a + e.val, 0), fee = Math.round(haul * .1 * left.length), best = got.sort((a, b) => b.val - a.val)[0];
    for (const e of got) { const p = this.players.get(e.lastBy); if (p) p.score.hauled += e.val; } this.cash += haul - fee; this.stats.haul += haul; this.stats.floors++; if (best && best.val > this.stats.best) { this.stats.best = best.val; this.stats.bestName = D.nameOf(best.it); }
    const S = [...this.players.values()], top = (k, t) => { const p = S.reduce((a, b) => (b.score[k] > a.score[k] ? b : a)); return p.score[k] > 0 ? [t, p.name] : null; };
    const awards = S.length > 1 ? [top('hauled', 'Best back'), top('broke', 'Butterfingers'), top('noise', 'Loudest'), top('downs', 'Most horizontal'), top('saves', 'Best friend'), top('hits', 'Handiest with a pan')].filter(Boolean) : []; const won = this.keeper === 4 && !this.bonus && this.level === D.LAST;
    this.ev({ e: 'paid', haul, fee, lost: this.lost, quota: this.quota, level: this.level, depth: this.depth, left: left.map((p) => p.name), awards, won, bonus: this.bonus, tips: Math.round(haul * .05), found: got.map((e) => [e.it.id, e.val, e.it.finish]) });
    for (const p of S) { p.hp = p.down || left.includes(p) ? Math.max(35, p.hp * .5) : Math.min(this.maxHp(), p.hp + 35); p.score = this.newScore(); } if (!this.bonus) this.level++; this.lobby();
  }
  /* ---- reports ---- */
  packItem(e) { const r = (v) => Math.round(v * 100) / 100; return [e.id, r(e.x), r(e.z), r(e.y), r(e.a % 6.2832), e.val, (e.float > this.t ? 1 : 0) | (e.cart ? 2 : 0)]; }
  floorState() { return { fl: this.fl, plan: this.plan, phase: this.phase, dead: this.map.props.flatMap((p, i) => (p.dead ? [i] : [])), wall: !!this.map.secret?.open, items: this.items.map((e) => this.pack(e)), next: this.next, depth: this.depth, keeper: this.keeper, bonus: this.bonus }; }
  snapshot(full, peek) { // peek: for the host's own screen, without marking anything as sent
    const r = (v) => Math.round(v * 100) / 100, moved = []; if (peek) this.items.forEach((e) => { if (full || e.hot || e.seenHot) moved.push(this.packItem(e)); e.seenHot = e.hot; }); else { this.turnN = (this.turnN || 0) + 1; this.items.forEach((e, i) => { if (full || e.hot || e.wasHot || (i + this.turnN) % 12 === 0) moved.push(this.packItem(e)); e.wasHot = e.hot; e.hot = 0; }); }
    return { fl: this.fl, t: r(this.t), ph: this.phase, c: this.cash, h: this.haul || 0, q: this.quota, lv: this.level, L: r(this.leaveT), k: this.keyIn ? 1 : 0, u: this.up, d: this.decoy && [r(this.decoy.x), r(this.decoy.z)],
      p: [...this.players.values()].map((p) => [p.id, r(p.x), r(p.z), r(p.a), Math.ceil(p.hp), p.held, (p.down ? 1 : 0) | (p.carried ? 2 : 0) | (this.t < p.safe ? 4 : 0) | (p.tired ? 8 : 0), p.ack, r(p.kx), r(p.kz), r(p.sta), r(p.slow), p.gait || 0, r(p.v || 0)]),
      i: moved, f: this.foes.map((t) => [t.id, D.FOE_IDS.indexOf(t.k), r(t.x), r(t.z), r(t.y), r(t.a % 6.2832), t.st, r(t.hp / t.max), t.stun > 0 ? 1 : 0, t.walk || 0, t.asleep ? 1 : 0]) };
  }
}
