// Everyone who lives down there. `s` is the simulation (sim.js). Nobody here knows how many players there are.
import { FOES, rnd, pick, clamp } from './data.js';
import second from './foes2.js';
import { collide, inLift, block, open, clear } from './map.js';
const turn = (t, a, k) => { let d = (a - t.a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; t.a += d * Math.min(1, k); };
export function go(s, t, x, z, sp, dt) {
  const F = FOES[t.k], d = Math.hypot(x - t.x, z - t.z); if (d < .08) return d; let to = { x, z };
  if (d > 1.2 && !(d < 7 && s.wide(t.x, t.z, x, z, t.r))) { to = s.route(t, x, z) || to; }
  const gx = to.x - t.x, gz = to.z - t.z, g = Math.hypot(gx, gz) || 1, st = Math.min(g, sp * dt), o = { x: t.x + gx / g * st, z: t.z + gz / g * st };
  if (F.big) smash(s, o, t.r); collide(s.map, o, Math.min(t.r, .95), F.big);
  if (inLift(s.map, o.x, o.z + t.r * .6)) return d; // the lift is safe
  t.x = o.x; t.z = o.z; turn(t, Math.atan2(gx, gz), dt * 9); t.walk = 1; return d;
}
function smash(s, o, r) { for (const [i, p] of s.map.props.entries()) if (!p.dead && Math.abs(o.x - p.x) < p.w / 2 + r * .8 && Math.abs(o.z - p.z) < p.d / 2 + r * .8) { p.dead = true; block(s.map); s.ev({ e: 'prop', i }); s.sfx('smash', p.x, p.z); } }
const near = (t, p, r = .35) => p && Math.hypot(p.x - t.x, p.z - t.z) < t.r + r;
function wander(s, t, sp, dt) { if (!t.w || Math.hypot(t.w.x - t.x, t.w.z - t.z) < 1 || (t.wt -= dt) < 0) { t.w = pick(pick(s.spots.filter((l) => l.length))); t.wt = 14; if (Math.random() < .4) t.rest = rnd(1, 3); } if ((t.rest -= dt) > 0) return; go(s, t, t.w.x, t.w.z, sp, dt); }
// Sees you, remembers you for a while, follows a noise, or wanders.
function hunt(s, t, sp, dt, range = 9) {
  const p = s.spot(t, range); if (p) { t.mem = { x: p.x, z: p.z, t: 3.5 }; } else if (s.decoy && Math.hypot(s.decoy.x - t.x, s.decoy.z - t.z) < 14) t.mem = { x: s.decoy.x, z: s.decoy.z, t: 1 }; else { const n = s.heard(t); if (n) t.mem = { x: n.x, z: n.z, t: 5 }; }
  if (t.mem) { if ((t.mem.t -= dt) < 0 || go(s, t, t.mem.x, t.mem.z, sp, dt) < .4 && !p) t.mem = null; } else wander(s, t, sp * .45, dt); return p;
}
const bite = (s, t, p, wait = 1.4, kick = 7) => { s.hurt(p, 1, t, kick); t.delay = wait; };
const quake = (s, t, r) => { s.sfx('boom', t.x, t.z); s.ev({ e: 'shake', x: t.x, z: t.z, r }); for (const p of s.alive()) if (Math.hypot(p.x - t.x, p.z - t.z) < r + .3) s.hurt(p, 1, t, 10); };
const minion = (s, t, k, n) => { if (s.foes.filter((f) => f.k === k).length < n) { const f = s.addFoe(k, t.x + rnd(-1, 1), t.z + rnd(-1, 1)); f.delay = 1; s.sfx('ding', t.x, t.z); } };

const B = {
  tenant(s, t, dt) { if (s.watched(t)) return; const p = s.closest(t, 16); if (!p) return wander(s, t, 1.4, dt); go(s, t, p.x, p.z, 3 + s.depth * .012, dt); if (near(t, p)) bite(s, t, p, 2.2); },
  portrait(s, t, dt) { if (!s.watched(t)) return; const p = s.closest(t, 14); if (!p) return; go(s, t, p.x, p.z, 3.9, dt); if (near(t, p)) bite(s, t, p, 2.2); },
  luggage(s, t, dt) { if (t.st === 'trunk') { const p = s.closest(t, 1.7); if (p || t.hp < t.max) { t.st = ''; t.delay = .45; s.sfx('growl', t.x, t.z); s.meet(t); } return; } t.y = Math.abs(Math.sin(t.age * 8)) * .4; const p = hunt(s, t, 4.1, dt); if (near(t, p)) bite(s, t, p); },
  porter(s, t, dt) {
    if (t.loot) { const e = s.item(t.loot); if (!e) { t.loot = 0; return; } t.t += dt; if (go(s, t, t.hx, t.hz, 3.5, dt) < .6 || t.t > 26) { s.removeItem(e); t.loot = 0; t.delay = 6; s.toast(`${FOES[t.k].name} got away with ` + s.name(e), 'bad'); } return; }
    if (t.k === 'goose') { const h = s.alive().filter((p) => p.held && !inLift(s.map, p.x, p.z) && Math.hypot(p.x - t.x, p.z - t.z) < 11).sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z))[0], e = h && s.item(h.held); if (!e || e.pid) return wander(s, t, 1.8, dt); if (!t.met) { s.meet(t); s.sfx('honk', t.x, t.z); } go(s, t, h.x, h.z, 4.9, dt); if (near(t, h, .5)) { s.letGo(h); t.loot = e.id; e.foe = t.id; t.t = 0; const q = s.farSpot(t); t.hx = q.x; t.hz = q.z; s.sfx('honk', t.x, t.z); s.noise(t.x, t.z, 12); } return; }
    if (!s.item(t.want)) { const l = s.items.filter((e) => e.val > 0 && !e.gate && !e.foe && !e.by.length && !inLift(s.map, e.x, e.z) && s.kg(e) < 45); t.want = l.length ? l.sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z))[Math.floor(rnd(Math.min(5, l.length)))].id : 0; if (!t.want) return wander(s, t, 2, dt); }
    const e = s.item(t.want); if (e.by.length || e.stow || inLift(s.map, e.x, e.z)) { t.want = 0; t.delay = .6; return; } go(s, t, e.x, e.z, 2.7, dt);
    if (Math.hypot(e.x - t.x, e.z - t.z) < .75) { t.loot = e.id; e.foe = t.id; t.want = 0; t.t = 0; const h = s.farSpot(t); t.hx = h.x; t.hz = h.z; s.sfx('squeak', t.x, t.z); s.meet(t); }
  },
  goose(s, t, dt) { B.porter(s, t, dt); },
  moth(s, t, dt) { t.y = 1 + Math.sin(t.age * 5) * .25; const p = s.closest(t, 12); if (!p) return wander(s, t, 1.5, dt); const w = Math.sin(t.age * 3 + t.id) * 1.2; go(s, t, p.x + w * .6, p.z + Math.cos(t.age * 4) * .6, 3.5, dt); if (near(t, p, .5)) { p.dim = s.t + 7; s.sfx('squeak', p.x, p.z); s.ev({ e: 'poof', x: t.x, z: t.z, big: .6 }); s.meet(t); s.foes = s.foes.filter((f) => f !== t); } },
  sign(s, t, dt) { if (t.st === 'flop') { if ((t.t -= dt) < 0) { t.st = ''; t.delay = 1; } return; } const p = s.closest(t, 7); if (!p) return; if (near(t, p, .7)) { t.st = 'flop'; t.t = 5; s.meet(t); s.sfx('slip', p.x, p.z); s.letGo(p); p.kx = Math.sin(p.a) * 13; p.kz = Math.cos(p.a) * 13; p.slipT = s.t + .8; s.ev({ e: 'slip', p: p.id }); return; } if (!s.watched(t)) { t.y = Math.abs(Math.sin(t.age * 9)) * .2; go(s, t, p.x, p.z, 2.6, dt); } else t.y = 0; },
  rat(s, t, dt) { const p = hunt(s, t, 4.2, dt, 8); if (!near(t, p, .3)) return; const e = s.item(p.held); if (e && !e.pid) { s.letGo(p); e.vx = rnd(-4, 4); e.vz = rnd(-4, 4); e.vy = 3; s.sfx('squeak', t.x, t.z); t.delay = 2.2; } else bite(s, t, p, 2.6, 4); },
  hoover(s, t, dt) {
    if (t.dx === undefined || (t.t -= dt) < 0) { const a = rnd(6.28); t.dx = Math.sin(a); t.dz = Math.cos(a); t.t = rnd(4, 8); } const o = { x: t.x + t.dx * 3.1 * dt, z: t.z + t.dz * 3.1 * dt }, h = collide(s.map, o, t.r); if (h || inLift(s.map, o.x, o.z + .6)) { const a = Math.atan2(h?.x ?? 0, h?.z ?? -1) + rnd(-1.1, 1.1); t.dx = Math.sin(a); t.dz = Math.cos(a); t.t = rnd(4, 8); } else { t.x = o.x; t.z = o.z; } turn(t, Math.atan2(t.dx, t.dz), dt * 6); t.walk = 1; if (Math.floor(t.age * 1.4) !== t.hum) { t.hum = Math.floor(t.age * 1.4); s.sfx('hum', t.x, t.z); }
    for (const e of [...s.items]) if (e.val > 0 && !e.gate && !e.stow && !e.foe && !e.by.length && s.kg(e) < 30 && Math.hypot(e.x - t.x, e.z - t.z) < 1.2 && (t.bag ||= []).length < 6) { t.bag.push(e.it); s.removeItem(e); s.sfx('pick', t.x, t.z); s.meet(t); } for (const p of s.alive()) if (near(t, p, .25)) { bite(s, t, p, .8); s.meet(t); }
  },
  watchman(s, t, dt) {
    if ((t.mad = (t.mad || 0) - dt) > 0) { const p = s.closest(t, 18); if (p) { go(s, t, p.x, p.z, 3.5, dt); if (near(t, p)) bite(s, t, p, 1.8); return; } } wander(s, t, 1.7, dt);
    for (const p of s.alive()) { const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz) || 1; if (d < 7 && !inLift(s.map, p.x, p.z) && (dx * Math.sin(t.a) + dz * Math.cos(t.a)) / d > .86 && clear(s.map, t.x, t.z, p.x, p.z)) { t.mad = 7; s.meet(t); s.sfx('whistle', t.x, t.z); s.noise(t.x, t.z, 30); s.toast(`The Watchman has seen ${p.name}`, 'bad'); break; } }
  },
  temp(s, t, dt) { const p = s.closest(t, 13); if (!p) { t.near = 0; return wander(s, t, 2.4, dt); } const d = Math.hypot(p.x - t.x, p.z - t.z); if (t.st !== 'mad') { if (d > 2.4) go(s, t, p.x, p.z, 3.6, dt); else turn(t, Math.atan2(p.x - t.x, p.z - t.z), dt * 5); if (d < 3.5 && (t.near = (t.near || 0) + dt) > 5 || t.hp < t.max) { t.st = 'mad'; t.t = 7; t.delay = .5; s.sfx('growl', t.x, t.z); s.meet(t); } return; } go(s, t, p.x, p.z, 4.6, dt); if (near(t, p)) bite(s, t, p, 1.5); if ((t.t -= dt) < 0) { t.st = ''; t.near = 0; } },
  chandelier(s, t, dt) {
    if (t.st === 'hang') { t.y = 2.9; if (s.alive().some((p) => Math.hypot(p.x - t.x, p.z - t.z) < 1.1)) { t.st = 'shake'; t.t = .55; s.sfx('rattle', t.x, t.z); } return; }
    if (t.st === 'shake') { if ((t.t -= dt) < 0) { t.st = 'fall'; t.v = 0; } return; }
    if (t.st === 'fall') { t.v += 24 * dt; t.y -= t.v * dt; if (t.y <= 0) { t.y = 0; t.st = ''; t.delay = 1.2; s.sfx('smash', t.x, t.z); s.noise(t.x, t.z, 12); s.meet(t); for (const p of s.alive()) if (Math.hypot(p.x - t.x, p.z - t.z) < 1) s.hurt(p, 1, t, 6); } return; }
    const p = hunt(s, t, 2, dt); if (near(t, p)) bite(s, t, p);
  },
  listener(s, t, dt) {
    const n = s.heard(t, 1.5); if (n) { if (t.st !== 'charge') s.sfx('horn', t.x, t.z); t.st = 'charge'; t.t = 0; t.tx = n.x; t.tz = n.z; s.meet(t); }
    if (t.st === 'charge') { t.t += dt; if (go(s, t, t.tx, t.tz, 5.6, dt) < .5 || t.t > 5) t.st = ''; } else wander(s, t, 1.3, dt);
    const p = s.alive().find((q) => near(t, q)); if (p && !inLift(s.map, p.x, p.z)) { bite(s, t, p, 2); t.st = ''; }
  },
  nanny(s, t, dt) {
    const c = s.players.get(t.carry); if (c && !c.down) { c.x = t.x; c.z = t.z; t.t -= dt; if (go(s, t, t.hx, t.hz, 3.2, dt) < .7 || t.t < 0) { s.drop(t); s.hurt(c, 1, t, 3); t.delay = 5; } return; } t.carry = 0;
    const p = hunt(s, t, 3.7, dt); if (near(t, p)) { t.carry = p.id; p.carried = t.id; p.wriggle = 0; s.letGo(p); const h = s.farSpot(t); t.hx = h.x; t.hz = h.z; t.t = 8; s.sfx('tenant', t.x, t.z); s.meet(t); s.toast(`The Nanny has ${p.name}. Hit her!`, 'bad'); }
  },
  janitor(s, t, dt) { const p = hunt(s, t, 2.5, dt, 11); if (near(t, p, .5)) bite(s, t, p, 1.6, 11); step(s, t, .55); for (const e of s.items) if (e.val > 0 && !e.stow && !e.by.length && !inLift(s.map, e.x, e.z) && Math.hypot(e.x - t.x, e.z - t.z) < .8 && !e.trod) { e.trod = 1; s.breakIt(e); } },
  concierge(s, t, dt) { const p = hunt(s, t, 2.9 + (t.hp < t.max / 2 ? .7 : 0), dt, 14); step(s, t, .5); if (near(t, p, .55)) bite(s, t, p, 1.5, 10); if ((t.t -= dt) < 0) { t.t = 9; if (p) minion(s, t, 'porter', 4); } },
  boiler(s, t, dt) {
    t.guard = t.st !== 'open'; if (t.st === 'open') { if ((t.t -= dt) < 0) t.st = ''; return; }
    if (t.st === 'aim') { const p = s.closest(t, 20); if (p) turn(t, Math.atan2(p.x - t.x, p.z - t.z), dt * 5); if ((t.t -= dt) < 0) { t.st = 'charge'; t.t = 3; t.dx = Math.sin(t.a); t.dz = Math.cos(t.a); s.sfx('horn', t.x, t.z); } return; }
    if (t.st === 'charge') { const o = { x: t.x + t.dx * 9.5 * dt, z: t.z + t.dz * 9.5 * dt }; smash(s, o, t.r); const h = collide(s.map, o, .95, true); t.walk = 1; if (h && h.x * t.dx + h.z * t.dz < -.35 || inLift(s.map, o.x, o.z + .7) || (t.t -= dt) < 0) { t.st = 'open'; t.t = 4.5; s.sfx('clang', t.x, t.z); s.ev({ e: 'shake', x: t.x, z: t.z, r: 6 }); return; } t.x = o.x; t.z = o.z; for (const p of s.alive()) if (near(t, p, .4) && !inLift(s.map, p.x, p.z)) s.hurt(p, 1, t, 12); return; }
    const p = hunt(s, t, 1.9, dt, 13); step(s, t, .6); if (p && Math.hypot(p.x - t.x, p.z - t.z) < 9) { t.st = 'aim'; t.t = .9; s.sfx('growl', t.x, t.z); }
  },
  duchess(s, t, dt) {
    if (t.st === 'down') { if ((t.t -= dt) < 0) { t.st = 'up'; t.t = .8; } return; }
    if (t.st === 'up') { t.y = Math.min(6, t.y + dt * 8); if ((t.t -= dt) < 0) { t.st = ''; t.t = rnd(1.6, 2.6); } return; }
    if (t.st === 'fall') { if ((t.t -= dt) < 0) { t.y -= 26 * dt; if (t.y <= 0) { t.y = 0; t.st = 'down'; t.t = t.hp < t.max / 2 ? 2.2 : 3; quake(s, t, 2.3); s.noise(t.x, t.z, 16); } } return; }
    t.y = 6; const p = hunt(s, t, 4.6, dt, 16); if (p && (t.t -= dt) < 0 && Math.hypot(p.x - t.x, p.z - t.z) < 1.4) { t.st = 'fall'; t.t = .5; s.sfx('rattle', t.x, t.z); }
  },
  bride(s, t, dt) { pair(s, t, dt, !s.watched(t)); }, groom(s, t, dt) { pair(s, t, dt, s.watched(t)); },
  landlord(s, t, dt) {
    if (t.st === 'aim') { const p = s.closest(t, 20); if (p) turn(t, Math.atan2(p.x - t.x, p.z - t.z), dt * 5); if ((t.t -= dt) < 0) { t.st = 'charge'; t.t = 1.5; t.dx = Math.sin(t.a); t.dz = Math.cos(t.a); } return; }
    if (t.st === 'charge') { const o = { x: t.x + t.dx * 8.5 * dt, z: t.z + t.dz * 8.5 * dt }; smash(s, o, t.r); const h = collide(s.map, o, .95, true); t.walk = 1; if (h || inLift(s.map, o.x, o.z + .7) || (t.t -= dt) < 0) { quake(s, t, 2.4); t.st = ''; t.t = 3; t.delay = 1.6; return; } t.x = o.x; t.z = o.z; for (const p of s.alive()) if (near(t, p, .4) && !inLift(s.map, p.x, p.z)) s.hurt(p, 1, t, 12); return; }
    const mad = t.hp < t.max / 2, p = hunt(s, t, mad ? 3.6 : 2.8, dt, 16); step(s, t, .5); if (near(t, p, .5)) bite(s, t, p, 1.2, 11); t.t -= dt; if (p && t.t < 0) { if (mad && Math.random() < .5) { minion(s, t, pick(['porter', 'luggage', 'portrait']), 2); t.t = 4; } else { t.st = 'aim'; t.t = .8; s.sfx('growl', t.x, t.z); } }
  },
};
function pair(s, t, dt, move) { const lone = !s.foes.some((f) => f !== t && (f.k === 'bride' || f.k === 'groom')); if (!move && !lone) return; const p = hunt(s, t, lone ? 3.6 : 3.1, dt, 16); if (near(t, p, .5)) bite(s, t, p, 1.8, 9); }
function step(s, t, every) { if (!t.walk) return; const n = Math.floor(t.age / every); if (n !== t.stepN) { t.stepN = n; s.sfx('stomp', t.x, t.z); } }

Object.assign(B, second({ go, near, wander, hunt, bite, quake, step, turn }));
export function tickFoes(s, dt) {
  for (const t of [...s.foes]) {
    if (!s.foes.includes(t)) continue; t.age += dt; t.walk = 0; t.shy = Math.max(0, (t.shy || 0) - dt);
    if (t.asleep) { if (s.heard(t) || t.hp < t.max) { t.asleep = false; t.delay = 1; s.sfx('growl', t.x, t.z); s.toast('He woke up', 'bad'); } continue; }
    if (t.stun > 0) { t.stun -= dt; continue; } if ((t.delay -= dt) > 0) continue;
    if (!t.met && !FOES[t.k].fx && !['trunk', 'hang', 'box', 'post'].includes(t.st) && !['temp', 'sign', 'sock', 'fin', 'ghost', 'nurse'].includes(t.k) && s.spot(t, 8)) s.meet(t);
    B[t.k](s, t, dt);
  }
}
export { clamp, open };
