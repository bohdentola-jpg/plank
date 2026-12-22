// Everyone who lives down there. `s` is the simulation (sim.js). Nobody here knows how many players there are.
import { FOES, rnd, pick, clamp } from './data.js';
import { collide, inLift, block, open } from './map.js';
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
const bite = (s, t, p, wait = 1.4, kick = 7) => { s.hurt(p, FOES[t.k].dmg, t, kick); t.delay = wait; };
const quake = (s, t, r, dmg) => { s.sfx('boom', t.x, t.z); s.ev({ e: 'shake', x: t.x, z: t.z, r }); for (const p of s.alive()) if (Math.hypot(p.x - t.x, p.z - t.z) < r + .3) s.hurt(p, dmg, t, 10); };
const minion = (s, t, k, n) => { if (s.foes.filter((f) => f.k === k).length < n) { const f = s.addFoe(k, t.x + rnd(-1, 1), t.z + rnd(-1, 1)); f.delay = 1; s.sfx('ding', t.x, t.z); } };

const B = {
  tenant(s, t, dt) { if (s.watched(t)) return; const p = s.closest(t, 16); if (!p) return wander(s, t, 1.4, dt); go(s, t, p.x, p.z, 3 + s.depth * .012, dt); if (near(t, p)) bite(s, t, p, 2.2); },
  portrait(s, t, dt) { if (!s.watched(t)) return; const p = s.closest(t, 14); if (!p) return; go(s, t, p.x, p.z, 3.9, dt); if (near(t, p)) bite(s, t, p, 2.2); },
  luggage(s, t, dt) { if (t.st === 'trunk') { const p = s.closest(t, 1.7); if (p || t.hp < t.max) { t.st = ''; t.delay = .45; s.sfx('growl', t.x, t.z); s.meet(t); } return; } t.y = Math.abs(Math.sin(t.age * 8)) * .4; const p = hunt(s, t, 4.1, dt); if (near(t, p)) bite(s, t, p); },
  porter(s, t, dt) {
    if (t.loot) { const e = s.item(t.loot); if (!e) { t.loot = 0; return; } t.t += dt; if (go(s, t, t.hx, t.hz, 3.5, dt) < .6 || t.t > 26) { s.removeItem(e); t.loot = 0; t.delay = 6; s.toast('The Porter got away with ' + s.name(e), 'bad'); } return; }
    if (!s.item(t.want)) { const l = s.items.filter((e) => e.val > 0 && !e.gate && !e.by.length && !e.cart && !inLift(s.map, e.x, e.z) && s.kg(e) < 45); t.want = l.length ? l.sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z))[Math.floor(rnd(Math.min(5, l.length)))].id : 0; if (!t.want) return wander(s, t, 2, dt); }
    const e = s.item(t.want); if (e.by.length || e.cart || inLift(s.map, e.x, e.z)) { t.want = 0; t.delay = .6; return; } go(s, t, e.x, e.z, 2.7, dt);
    if (Math.hypot(e.x - t.x, e.z - t.z) < .75) { t.loot = e.id; e.foe = t.id; t.want = 0; t.t = 0; const h = s.farSpot(t); t.hx = h.x; t.hz = h.z; s.sfx('squeak', t.x, t.z); s.meet(t); }
  },
  chandelier(s, t, dt) {
    if (t.st === 'hang') { t.y = 2.9; if (s.alive().some((p) => Math.hypot(p.x - t.x, p.z - t.z) < 1.1)) { t.st = 'shake'; t.t = .55; s.sfx('rattle', t.x, t.z); } return; }
    if (t.st === 'shake') { if ((t.t -= dt) < 0) { t.st = 'fall'; t.v = 0; } return; }
    if (t.st === 'fall') { t.v += 24 * dt; t.y -= t.v * dt; if (t.y <= 0) { t.y = 0; t.st = ''; t.delay = 1.2; s.sfx('smash', t.x, t.z); s.noise(t.x, t.z, 12); s.meet(t); for (const p of s.alive()) if (Math.hypot(p.x - t.x, p.z - t.z) < 1) s.hurt(p, 40, t, 6); } return; }
    const p = hunt(s, t, 2, dt); if (near(t, p)) bite(s, t, p);
  },
  listener(s, t, dt) {
    const n = s.heard(t, 1.5); if (n) { if (t.st !== 'charge') s.sfx('horn', t.x, t.z); t.st = 'charge'; t.t = 0; t.tx = n.x; t.tz = n.z; s.meet(t); }
    if (t.st === 'charge') { t.t += dt; if (go(s, t, t.tx, t.tz, 5.6, dt) < .5 || t.t > 5) t.st = ''; } else wander(s, t, 1.3, dt);
    const p = s.alive().find((q) => near(t, q)); if (p && !inLift(s.map, p.x, p.z)) { bite(s, t, p, 2); t.st = ''; }
  },
  nanny(s, t, dt) {
    const c = s.players.get(t.carry); if (c && !c.down) { c.x = t.x; c.z = t.z; t.t -= dt; if (go(s, t, t.hx, t.hz, 3.2, dt) < .7 || t.t < 0) { s.drop(t); s.hurt(c, 15, t, 3); t.delay = 5; } return; } t.carry = 0;
    const p = hunt(s, t, 3.7, dt); if (near(t, p)) { t.carry = p.id; p.carried = t.id; p.wriggle = 0; s.letGo(p); const h = s.farSpot(t); t.hx = h.x; t.hz = h.z; t.t = 8; s.sfx('tenant', t.x, t.z); s.meet(t); s.toast(`The Nanny has ${p.name}. Hit her!`, 'bad'); }
  },
  janitor(s, t, dt) { const p = hunt(s, t, 2.5, dt, 11); if (near(t, p, .5)) bite(s, t, p, 1.6, 11); step(s, t, .55); for (const e of s.items) if (e.val > 0 && !e.by.length && !e.cart && !inLift(s.map, e.x, e.z) && Math.hypot(e.x - t.x, e.z - t.z) < .8 && !e.trod) { e.trod = 1; s.lose(e, e.val * .3); } },
  concierge(s, t, dt) { const p = hunt(s, t, 2.9 + (t.hp < t.max / 2 ? .7 : 0), dt, 14); step(s, t, .5); if (near(t, p, .55)) bite(s, t, p, 1.5, 10); if ((t.t -= dt) < 0) { t.t = 9; if (p) minion(s, t, 'porter', 4); } },
  boiler(s, t, dt) {
    t.guard = t.st !== 'open'; if (t.st === 'open') { if ((t.t -= dt) < 0) t.st = ''; return; }
    if (t.st === 'aim') { const p = s.closest(t, 20); if (p) turn(t, Math.atan2(p.x - t.x, p.z - t.z), dt * 5); if ((t.t -= dt) < 0) { t.st = 'charge'; t.t = 3; t.dx = Math.sin(t.a); t.dz = Math.cos(t.a); s.sfx('horn', t.x, t.z); } return; }
    if (t.st === 'charge') { const o = { x: t.x + t.dx * 9.5 * dt, z: t.z + t.dz * 9.5 * dt }; smash(s, o, t.r); const h = collide(s.map, o, .95, true); t.walk = 1; if (h && h.x * t.dx + h.z * t.dz < -.35 || inLift(s.map, o.x, o.z + .7) || (t.t -= dt) < 0) { t.st = 'open'; t.t = 4.5; s.sfx('clang', t.x, t.z); s.ev({ e: 'shake', x: t.x, z: t.z, r: 6 }); return; } t.x = o.x; t.z = o.z; for (const p of s.alive()) if (near(t, p, .4) && !inLift(s.map, p.x, p.z)) s.hurt(p, 40, t, 12); return; }
    const p = hunt(s, t, 1.9, dt, 13); step(s, t, .6); if (p && Math.hypot(p.x - t.x, p.z - t.z) < 9) { t.st = 'aim'; t.t = .9; s.sfx('growl', t.x, t.z); }
  },
  duchess(s, t, dt) {
    if (t.st === 'down') { if ((t.t -= dt) < 0) { t.st = 'up'; t.t = .8; } return; }
    if (t.st === 'up') { t.y = Math.min(6, t.y + dt * 8); if ((t.t -= dt) < 0) { t.st = ''; t.t = rnd(1.6, 2.6); } return; }
    if (t.st === 'fall') { if ((t.t -= dt) < 0) { t.y -= 26 * dt; if (t.y <= 0) { t.y = 0; t.st = 'down'; t.t = t.hp < t.max / 2 ? 2.2 : 3; quake(s, t, 2.3, 45); s.noise(t.x, t.z, 16); } } return; }
    t.y = 6; const p = hunt(s, t, 4.6, dt, 16); if (p && (t.t -= dt) < 0 && Math.hypot(p.x - t.x, p.z - t.z) < 1.4) { t.st = 'fall'; t.t = .5; s.sfx('rattle', t.x, t.z); }
  },
  bride(s, t, dt) { pair(s, t, dt, !s.watched(t)); }, groom(s, t, dt) { pair(s, t, dt, s.watched(t)); },
  landlord(s, t, dt) {
    if (t.st === 'aim') { const p = s.closest(t, 20); if (p) turn(t, Math.atan2(p.x - t.x, p.z - t.z), dt * 5); if ((t.t -= dt) < 0) { t.st = 'charge'; t.t = 1.5; t.dx = Math.sin(t.a); t.dz = Math.cos(t.a); } return; }
    if (t.st === 'charge') { const o = { x: t.x + t.dx * 8.5 * dt, z: t.z + t.dz * 8.5 * dt }; smash(s, o, t.r); const h = collide(s.map, o, .95, true); t.walk = 1; if (h || inLift(s.map, o.x, o.z + .7) || (t.t -= dt) < 0) { quake(s, t, 2.4, 30); t.st = ''; t.t = 3; t.delay = 1.6; return; } t.x = o.x; t.z = o.z; for (const p of s.alive()) if (near(t, p, .4) && !inLift(s.map, p.x, p.z)) s.hurt(p, 40, t, 12); return; }
    const mad = t.hp < t.max / 2, p = hunt(s, t, mad ? 3.6 : 2.8, dt, 16); step(s, t, .5); if (near(t, p, .5)) bite(s, t, p, 1.2, 11); t.t -= dt; if (p && t.t < 0) { if (mad && Math.random() < .5) { minion(s, t, pick(['porter', 'luggage', 'portrait']), 2); t.t = 4; } else { t.st = 'aim'; t.t = .8; s.sfx('growl', t.x, t.z); } }
  },
};
function pair(s, t, dt, move) { const lone = !s.foes.some((f) => f !== t && (f.k === 'bride' || f.k === 'groom')); if (!move && !lone) return; const p = hunt(s, t, lone ? 3.6 : 3.1, dt, 16); if (near(t, p, .5)) bite(s, t, p, 1.8, 9); }
function step(s, t, every) { if (!t.walk) return; const n = Math.floor(t.age / every); if (n !== t.stepN) { t.stepN = n; s.sfx('stomp', t.x, t.z); } }

export function tickFoes(s, dt) {
  for (const t of [...s.foes]) {
    t.age += dt; t.walk = 0; t.shy = Math.max(0, (t.shy || 0) - dt);
    if (t.asleep) { if (s.heard(t) || t.hp < t.max) { t.asleep = false; t.delay = 1; s.sfx('growl', t.x, t.z); s.toast('He woke up', 'bad'); } continue; }
    if (t.stun > 0) { t.stun -= dt; continue; } if ((t.delay -= dt) > 0) continue;
    if (!t.met && s.spot(t, 8) && t.st !== 'trunk' && t.st !== 'hang') s.meet(t);
    B[t.k](s, t, dt);
  }
}
export { clamp, open };
