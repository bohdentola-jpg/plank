// Everyone who lives down there. Each foe reads the shared world (position, sight, noise) and nothing
// about a single "the player" beyond target(), so a second player can be added without rewriting them.
import * as THREE from 'three';
import { FOES, clamp, rnd, pick, makeItem } from './data.js';
import { foeModel, itemModel } from './models.js';

const RAD = { luggage: .4, porter: .25, chandelier: .4, listener: .35, portrait: .4, janitor: .6, concierge: .7, boiler: 1.1, duchess: 1, bride: .7, groom: .5, landlord: 1, tenant: .36 };
const HP = { luggage: 1, portrait: 1, porter: 2, chandelier: 2, tenant: 99, listener: 3, janitor: 6 };
const TALL = { janitor: 1, concierge: 1, boiler: 1, bride: 1, groom: 1, landlord: 1 };

export function addFoe(c, k, x, z) {
  const r = c.S.room, m = foeModel(k); x ??= rnd(-r.W / 2 + 1.2, r.W / 2 - 1.2); z ??= r.z0 - r.D * rnd(.55, .92);
  const o = { x, z }; if (!TALL[k]) c.pushOut(o, .45, r.solids); m.position.set(o.x, 0, o.z);
  const hp = FOES[k].boss || HP[k] || 2, t = { k, m, hp, max: hp, boss: !!FOES[k].boss, delay: FOES[k].boss ? 2.2 : 3.5, stun: 0, side: Math.random() < .5 ? 1 : -1, st: '', t: 0, age: rnd(9), r: RAD[k] };
  if (k === 'chandelier') { m.position.y = r.H - .95; t.st = 'hang'; t.delay = 0; }
  if (k === 'duchess') { m.position.y = r.H; t.st = 'hover'; }
  if (k === 'duchess' || k === 'chandelier') { t.shadow = new THREE.Mesh(new THREE.CircleGeometry(k === 'duchess' ? 1.7 : .7, 28), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .32, depthWrite: false })); t.shadow.rotation.x = -Math.PI / 2; r.g.add(t.shadow); r.own.push(t.shadow.geometry, t.shadow.material); }
  if (c.S.f.boss === undefined && t.boss) { t.asleep = true; m.rotation.x = -.12; }
  r.g.add(m); c.S.foes.push(t); c.setEnv(); return t;
}
export function dropFoe(c, t) { t.m.removeFromParent(); t.shadow?.removeFromParent(); const i = c.S.foes.indexOf(t); if (i >= 0) c.S.foes.splice(i, 1); if (t.loot) letGo(c, t); }
function letGo(c, t) { const e = t.loot; t.loot = null; c.S.room.g.attach(e.m); e.m.scale.setScalar(1); e.m.rotation.set(0, 0, 0); e.vel = new THREE.Vector3(0, 2.5, 0); c.S.room.items.push(e); }
export function spill(c, it, x, z) { const m = itemModel(it), e = { it, m, size: m.userData.size, vel: new THREE.Vector3(rnd(-1, 1), 4, rnd(-1, 1)) }; m.position.set(x, 1, z); c.S.room.g.add(m); c.S.room.items.push(e); c.setEnv(); return e; }

function go(c, t, tx, tz, sp, dt) {
  const p = t.m.position, r = c.S.room, gx = tx - p.x, gz = tz - p.z, gd = Math.hypot(gx, gz); if (gd < .05) return gd;
  const s = Math.min(gd, sp * dt), o = { x: p.x + gx / gd * s, z: p.z + gz / gd * s };
  if (TALL[t.k]) c.smash(o, t.r); else { c.pushOut(o, t.r, r.solids); if (Math.hypot(o.x - p.x, o.z - p.z) < s * .45) { o.x += -gz / gd * s * t.side * 1.3; o.z += gx / gd * s * t.side * 1.3; c.pushOut(o, t.r, r.solids); if (Math.random() < dt * .5) t.side *= -1; } }
  p.x = clamp(o.x, -r.W / 2 + t.r, r.W / 2 - t.r); p.z = clamp(o.z, r.z0 - r.D + t.r, -.4 - Math.min(.5, t.r * .5)); face(t, tx, tz, dt); t.moving = 1; return gd;
}
function face(t, x, z, dt, k = 9) { const a = Math.atan2(x - t.m.position.x, z - t.m.position.z); let d = (a - t.m.rotation.y) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; t.m.rotation.y += d * Math.min(1, dt * k); }
const touch = (c, t, d, reach = .55) => !c.inCab() && d < t.r + reach;

const B = {
  tenant(t, dt, c, i) {
    if (i.seen) return; const cab = c.inCab(); go(c, t, cab ? 0 : i.x, cab ? -.5 : i.z, 1.9 + Math.min(2, c.S.depth * .03), dt);
    if (touch(c, t, i.d, .5) || (cab && Math.hypot(t.m.position.x, t.m.position.z + .5) < .45)) { c.sfx('tenant'); const took = c.steal(cab); if (took) c.toast(`The Tenant took back ${took}`, 'bad'); else if (!cab) { c.S.left = Math.max(.1, c.S.left - 5); c.toast('He stood on your foot. 5 seconds gone', 'bad'); } c.S.shake = .5; t.m.position.set(rnd(-3, 3), 0, c.S.room.z0 - c.S.room.D + .8); t.delay = 5; t.met = 0; }
  },
  portrait(t, dt, c, i) { if (!i.seen) return; go(c, t, i.x, i.z, 3.1, dt); if (touch(c, t, i.d)) { c.hurt(1, t, 'The painting bit you'); t.delay = 3; } },
  luggage(t, dt, c, i) { t.m.position.y = Math.abs(Math.sin(t.age * 7)) * .3; t.m.scale.y = 1 + Math.sin(t.age * 14) * .1; go(c, t, i.x, i.z, 3.3, dt); if (touch(c, t, i.d, .35)) { c.hurt(1, t, 'Bitten by a trunk'); t.delay = 1.6; } },
  porter(t, dt, c, i) {
    const r = c.S.room; if (t.loot) { if (go(c, t, t.hx, t.hz, 2.5, dt) < .5) { t.loot.m.removeFromParent(); t.loot = null; t.delay = 3; t.want = null; c.toast('The Porter got away with something', 'bad'); } if (touch(c, t, i.d, .35)) { letGo(c, t); t.stun = 3.5; c.sfx('squeak'); c.toast('He dropped it', 'good'); } return; }
    if (!t.want || !r.items.includes(t.want)) { t.want = r.items.filter((e) => !e.vel && !e.it.mimic && e.it.id !== 'gatekey' && e.it.kg < 45).sort((a, b) => b.it.value * rnd(.5, 1) - a.it.value * rnd(.5, 1))[0]; if (!t.want) { t.delay = 2; return; } }
    const w = t.want.m.position; go(c, t, w.x, w.z, 2.9, dt); t.t += dt;
    if (Math.hypot(t.m.position.x - w.x, t.m.position.z - w.z) < .95) { const e = t.want; r.items.splice(r.items.indexOf(e), 1); t.loot = e; t.m.add(e.m); e.m.scale.setScalar(Math.min(1, .7 / Math.max(e.size.x, e.size.y, e.size.z))); e.m.position.set(0, 1.05, 0); e.m.rotation.set(0, 0, 0); c.sfx('squeak'); t.t = 0; const s = t.m.position.x < 0 ? -1 : 1; t.hx = s * (r.W / 2 - .5); t.hz = r.z0 - r.D + .6; } else if (t.t > 9) { t.t = 0; t.want = null; }
  },
  chandelier(t, dt, c, i) {
    const p = t.m.position; t.shadow.position.set(p.x, .02, p.z); t.shadow.visible = p.y > .3;
    if (t.st === 'hang') { t.m.rotation.z = Math.sin(t.age * 2) * .04; if (!c.inCab() && Math.hypot(i.x - p.x, i.z - p.z) < 1.15) { t.st = 'shake'; t.t = .5; c.sfx('rattle'); } }
    else if (t.st === 'shake') { t.m.rotation.z = Math.sin(t.age * 50) * .12; if ((t.t -= dt) < 0) { t.st = 'fall'; t.v = 0; } }
    else if (t.st === 'fall') { t.v += 22 * dt; p.y -= t.v * dt; if (p.y <= 0) { p.y = 0; t.st = 'crawl'; c.sfx('smash'); c.S.shake = .6; c.noise(p.x, p.z, 12); if (!c.inCab() && Math.hypot(i.x - p.x, i.z - p.z) < 1.05) c.hurt(1, t, 'Lights down'); t.delay = 1.2; } }
    else { p.y = Math.abs(Math.sin(t.age * 9)) * .06; go(c, t, i.x, i.z, 1.5, dt); if (touch(c, t, i.d, .4)) { c.hurt(1, t, 'Scorched'); t.delay = 1.5; } }
  },
  listener(t, dt, c, i) {
    const n = c.S.noise, p = t.m.position; if (n && n.at > (t.heard || 0) && Math.hypot(n.x - p.x, n.z - p.z) < n.r) { if (t.st !== 'charge') c.sfx('horn'); t.st = 'charge'; t.tx = n.x; t.tz = n.z; t.heard = n.at; }
    if (t.st === 'charge') { if (go(c, t, t.tx, t.tz, 5, dt) < .5 || (t.t += dt) > 4) { t.st = 'listen'; t.t = 0; } if (touch(c, t, i.d, .45)) { c.hurt(1, t, 'It heard you'); t.st = 'listen'; t.t = 0; t.delay = 2; } }
    else { t.m.rotation.y += Math.sin(t.age * .9) * dt * .9; if ((t.t += dt) > 4) { t.t = 0; t.wx = rnd(-c.S.room.W / 2 + 1, c.S.room.W / 2 - 1); t.wz = c.S.room.z0 - rnd(2, c.S.room.D - 1); } if (t.wx !== undefined) go(c, t, t.wx, t.wz, .8, dt); if (touch(c, t, i.d, .15)) { c.hurt(1, t, 'You walked into it'); t.delay = 2; } }
  },
  janitor(t, dt, c, i) { go(c, t, c.inCab() ? 0 : i.x, c.inCab() ? -1 : i.z, 1.75, dt); stomp(t, c); if (touch(c, t, i.d, .7)) { c.hurt(1, t, 'Mopped', 9); t.delay = 1.3; } reach(t, dt, c, 'The Janitor'); },
  concierge(t, dt, c, i) {
    t.t += dt; if (t.st === 'ring') { t.m.rotation.z = Math.sin(t.age * 40) * .05; if (t.t > 1.1) { t.st = ''; t.t = 0; if (c.S.foes.filter((f) => f.k === 'porter').length < 3) for (let n = 0; n < 2; n++) addFoe(c, 'porter').delay = .5; } return; }
    if (t.t > 8) { t.st = 'ring'; t.t = 0; c.sfx('ding'); c.toast('He rang for the porters', 'bad'); return; }
    go(c, t, c.inCab() ? 0 : i.x, c.inCab() ? -1.2 : i.z, 2 + (1 - t.hp / t.max) * 1, dt); stomp(t, c); if (touch(c, t, i.d, .7)) { c.hurt(1, t, 'Checked out', 9); t.delay = 1.4; } reach(t, dt, c, 'The Concierge');
  },
  boiler(t, dt, c, i) {
    const p = t.m.position, r = c.S.room; t.t -= dt; const open = t.st === 'dazed'; t.m.userData.door.position.x += ((open ? .95 : 0) - t.m.userData.door.position.x) * Math.min(1, dt * 8); t.guard = !open;
    if (t.st === 'charge') {
      const o = { x: p.x + t.dx * 9.5 * dt, z: p.z + t.dz * 9.5 * dt }; c.smash(o, t.r); p.x = o.x; p.z = o.z; stomp(t, c, .25);
      if (touch(c, t, i.d, .5) && !t.hit) { t.hit = 1; c.hurt(1, t, 'Flattened', 12); }
      if (Math.abs(p.x) > r.W / 2 - t.r || p.z < r.z0 - r.D + t.r || p.z > r.z0 - t.r) { p.x = clamp(p.x, -r.W / 2 + t.r, r.W / 2 - t.r); p.z = clamp(p.z, r.z0 - r.D + t.r, r.z0 - t.r); t.st = 'dazed'; t.t = 4.2; c.sfx('boom'); c.S.shake = 1; }
    } else if (t.st === 'aim') { face(t, i.x, i.z, dt, 5); p.y = Math.abs(Math.sin(t.age * 22)) * .07; if (t.t < 0) { p.y = 0; const d = i.d || 1; t.dx = (i.x - p.x) / d; t.dz = (i.z - p.z) / d; t.st = 'charge'; t.hit = 0; c.sfx('horn'); } }
    else if (t.t < 0) { t.st = 'aim'; t.t = 1.25 - (1 - t.hp / t.max) * .5; c.sfx('growl'); } else t.m.rotation.z = Math.sin(t.age * 5) * .05;
  },
  duchess(t, dt, c, i) {
    const p = t.m.position, top = c.S.room.H - .3; t.t += dt; t.shadow.position.set(p.x, .02, p.z); t.guard = t.st !== 'down';
    if (t.st === 'hover') { p.y += (top - p.y) * Math.min(1, dt * 4); const s = p.y; go(c, t, i.x, i.z, 4.2, dt); p.y = s; t.shadow.material.opacity = .2 + Math.min(.4, t.t * .16); if (t.t > 2.4 - (1 - t.hp / t.max) * .9 && !c.inCab()) { t.st = 'drop'; t.t = 0; c.sfx('rattle'); } }
    else if (t.st === 'drop') { if (t.t > .42) { p.y -= 21 * dt; if (p.y <= 0) { p.y = 0; t.st = 'down'; t.t = 0; c.sfx('smash'); c.sfx('boom'); c.S.shake = 1.1; c.smash({ x: p.x, z: p.z }, 1.6); if (!c.inCab() && i.d < 2.05) c.hurt(1, t, 'Presented to the Duchess', 9); } } }
    else { t.m.rotation.y += dt * 1.2; if (t.t > 3) { t.st = 'hover'; t.t = 0; } }
  },
  bride(t, dt, c, i) { if (i.seen) return; go(c, t, i.x, i.z, 2.7, dt); stomp(t, c, .8); if (touch(c, t, i.d, .5)) { c.hurt(1, t, 'You may kiss the bride', 8); t.delay = 2; } },
  groom(t, dt, c, i) { if (!i.seen) return; go(c, t, i.x, i.z, 2.9, dt); stomp(t, c); if (touch(c, t, i.d, .6)) { c.hurt(1, t, 'Cold feet', 8); t.delay = 2; } },
  landlord(t, dt, c, i) {
    const q = t.hp / t.max; t.t += dt; const want = q < .34 ? 2 : q < .67 ? 1 : 0; if ((t.wave || 0) < want) { t.wave = want; c.sfx('tenant'); c.toast(want === 1 ? '“Tenants! Your rent is on that lift!”' : '“You are all evicted!”', 'bad'); addFoe(c, 'tenant'); addFoe(c, want === 1 ? 'porter' : 'portrait'); }
    if (t.st === 'aim') { face(t, i.x, i.z, dt, 5); t.m.position.y = Math.abs(Math.sin(t.age * 20)) * .1; if (t.t > .9) { t.st = 'charge'; t.t = 0; const d = i.d || 1; t.dx = (i.x - t.m.position.x) / d; t.dz = (i.z - t.m.position.z) / d; c.sfx('horn'); t.m.position.y = 0; t.hit = 0; } return; }
    if (t.st === 'charge') { go(c, t, t.m.position.x + t.dx * 3, t.m.position.z + t.dz * 3, 8, dt); stomp(t, c, .25); if (touch(c, t, i.d, .5) && !t.hit) { t.hit = 1; c.hurt(1, t, 'Rent collected', 12); } if (t.t > 1.1) { t.st = ''; t.t = 0; t.delay = .8; } return; }
    go(c, t, c.inCab() ? 0 : i.x, c.inCab() ? -1.4 : i.z, 2.1 + (1 - q) * .9, dt); stomp(t, c); if (touch(c, t, i.d, .7)) { c.hurt(1, t, 'Rent collected', 9); t.delay = 1.2; } if (t.t > 5) { t.st = 'aim'; t.t = 0; c.sfx('growl'); } reach(t, dt, c, 'The Landlord');
  },
};
function stomp(t, c, every = .55) { if (t.age - (t.step || 0) > every && t.moving) { t.step = t.age; c.sfx('stomp'); const d = Math.hypot(c.P.x - t.m.position.x, c.P.z - t.m.position.z); c.S.shake = Math.max(c.S.shake, clamp(.45 - d * .04, 0, .4)); } }
// Hiding in the cab is not safe from long arms.
function reach(t, dt, c, who) { if (!c.inCab() || Math.hypot(t.m.position.x, t.m.position.z + 1.2) > 1) { t.reach = 0; return; } if ((t.reach = (t.reach || 0) + dt) > 2.5) { t.reach = -2; const g = c.steal(true); if (g) { c.sfx('growl'); c.toast(`${who} reached in and took ${g}`, 'bad'); } } }

export function tickFoes(c, dt) {
  const { S } = c, tg = S.decoy || c.P; let near = 99;
  for (const t of [...S.foes]) {
    if (!S.foes.includes(t)) continue; const p = t.m.position; t.age += dt; t.stun -= dt; t.delay -= dt; t.moving = 0;
    const i = { x: tg.x, z: tg.z, d: Math.hypot(c.P.x - p.x, c.P.z - p.z), seen: c.sees(p.x, p.z) };
    if (S.decoy) i.d = Math.max(i.d, .01); if (i.seen && !t.met) { t.met = 1; c.meet(t); }
    if (!(t.st === 'hang') && !t.asleep) near = Math.min(near, i.d - t.r);
    if (t.asleep) { p.y = Math.sin(t.age * 1.4) * .03; if (S.noise && S.noise.at > S.t - .1 && S.noise.r > 6 && Math.hypot(S.noise.x - p.x, S.noise.z - p.z) < S.noise.r + 2) { t.asleep = false; t.m.rotation.x = 0; c.sfx('growl'); c.toast('He is awake', 'bad'); } continue; }
    if (t.stun > 0) { t.m.rotation.z = Math.sin(t.age * 30) * .06; if (t.k !== 'boiler' && t.k !== 'duchess' && t.st !== 'hang') continue; } else if (t.st !== 'shake' && t.k !== 'concierge' && t.k !== 'boiler' && t.st !== 'hang') t.m.rotation.z *= 1 - Math.min(1, dt * 8);
    if (t.delay > 0 && t.st !== 'fall') { if (t.k === 'duchess') { t.shadow.position.set(p.x, .02, p.z); } continue; }
    B[t.k](t, dt, c, i); if (t.moving && !['duchess', 'boiler', 'luggage', 'chandelier'].includes(t.k)) p.y = Math.abs(Math.sin(t.age * (TALL[t.k] ? 5.5 : 9))) * (TALL[t.k] ? .1 : .05);
  }
  return near;
}
// Something heavy (or loud) landed on them. Returns a message for the player.
export function strike(c, t, dmg, stun = 4) {
  if (t.k === 'chandelier' && t.st === 'hang') return ''; t.asleep = false; t.m.rotation.x = 0;
  if (t.guard) { c.sfx('clang'); c.toast(t.k === 'boiler' ? 'Clang. Wait until the door is open' : 'She is out of reach', 'bad'); return ''; }
  t.hp -= t.k === 'tenant' ? 0 : dmg; t.stun = t.boss ? .7 : t.k === 'janitor' ? 1.5 : stun; if (t.loot) letGo(c, t); c.sfx('thwack');
  if (t.hp > 0) { if (t.k === 'tenant') c.toast('Right in the lampshade', 'good'); return 'hit'; }
  const { x, z } = t.m.position; dropFoe(c, t); c.poof(x, z); c.sfx(t.boss ? 'boom' : 'smash'); c.S.kills++;
  if (t.boss) { if (!c.S.foes.some((f) => f.boss) && c.S.f.boss !== undefined) c.bossDown(x, z); else { spill(c, makeItem('crown', 30), x, z); c.toast(`${FOES[t.k].name} is down`, 'good'); } return 'dead'; }
  if (t.k === 'luggage') spill(c, { ...c.trunk(), mimic: false }, x, z); if (t.k === 'portrait') spill(c, makeItem('painting', c.S.depth, 3), x, z); if (t.k === 'chandelier') spill(c, makeItem(pick(['crystal', 'lamp']), c.S.depth, 2), x, z); if (t.k === 'listener') spill(c, makeItem('gramophone', c.S.depth), x, z); if (t.k === 'janitor') spill(c, makeItem('bath', c.S.depth / 3), x, z);
  c.toast(`${FOES[t.k].name}, dealt with`, 'good'); return 'dead';
}
