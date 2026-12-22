// The second wave of residents. Same rules as foes.js, which hands over its helpers.
import { rnd, clamp, hearts } from './data.js';
import { collide, inLift, open, cell, WET, SOLID, CRACK } from './map.js';
const at = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), face = (t, p) => { t.a = Math.atan2(p.x - t.x, p.z - t.z); };
export default ({ go, near, wander, hunt, bite, quake, step, turn }) => {
  const facing = (t, p, dt, k = 6) => turn(t, Math.atan2(p.x - t.x, p.z - t.z), dt * k), away = (s, t) => { s.foes = s.foes.filter((f) => f !== t); };
  const fling = (s, t, k, a, v, o = {}) => Object.assign(s.addFoe(k, t.x, t.z), { x: t.x + Math.sin(a) * .5, z: t.z + Math.cos(a) * .5, y: .5, a, dx: Math.sin(a) * v, dz: Math.cos(a) * v, by: t.id, t: 1.6, ...o });
  // moves in a line and says what it ran into
  const slide = (s, t, sp, dt) => { const o = { x: t.x + t.dx * sp * dt, z: t.z + t.dz * sp * dt }, h = collide(s.map, o, Math.min(.45, t.r)); if (inLift(s.map, o.x, o.z + t.r)) return { x: 0, z: -1 }; t.x = o.x; t.z = o.z; return h; };
  return {
    sock(s, t, dt) {
      if (t.on) { const p = s.players.get(t.on); if (!p || p.down || p.carried || inLift(s.map, p.x, p.z)) { t.on = 0; t.delay = 1; return; } t.x = p.x + Math.cos(p.a) * .2; t.z = p.z - Math.sin(p.a) * .2; t.a = p.a; t.y = 0; if ((t.t -= dt) < 0) { t.t = 2.2; s.sfx('squeak', t.x, t.z); s.noise(t.x, t.z, 7); } return; }
      const p = hunt(s, t, 3.9, dt, 8); t.y = Math.abs(Math.sin(t.age * 9)) * .25 * t.walk; if (near(t, p, .2) && !s.foes.some((f) => f.k === 'sock' && f.on === p.id)) { t.on = p.id; t.t = 1; s.meet(t); s.sfx('slip', t.x, t.z); s.toast('Something is on your foot. Swing!', 'bad', p.id); }
    },
    stapler(s, t, dt) {
      if (t.st === 'aim') { const p = s.closest(t, 12); if (p && t.t > .3) facing(t, p, dt, 7); if ((t.t -= dt) < 0) { t.st = 'fire'; t.n = 0; t.t = 0; } return; }
      if (t.st === 'fire') { if ((t.t -= dt) < 0) { t.t = .16; fling(s, t, 'shot', t.a, 11.5); s.sfx('crack', t.x, t.z); if (++t.n > 2) { t.st = ''; t.t = rnd(1.6, 2.6); } } return; }
      const p = s.spot(t, 8.5); t.t -= dt; if (!p) return void hunt(s, t, 2.6, dt, 8.5); facing(t, p, dt); if (t.t < 0) { t.st = 'aim'; t.t = .75; s.sfx('rattle', t.x, t.z); return; } const d = at(t, p); if (d > 6) go(s, t, p.x, p.z, 2.4, dt); else if (d < 3) { const o = { x: t.x - (p.x - t.x) / d * 2 * dt, z: t.z - (p.z - t.z) / d * 2 * dt }; collide(s.map, o, t.r); if (!inLift(s.map, o.x, o.z + .5)) { t.x = o.x; t.z = o.z; t.walk = 1; } }
    },
    snapper(s, t, dt) {
      if (t.st === 'full') { if ((t.t -= dt) < 0) t.st = ''; return; }
      if (t.st === 'aim') { if ((t.t -= dt) > 0) return; t.st = 'snap'; t.t = .35; s.sfx('clang', t.x, t.z); for (const p of s.alive()) if (at(t, p) < 1.75) s.hurt(p, 1, t, 9); t.delay = .35; return; } if (t.st === 'snap') { t.st = ''; t.delay = 1; return; }
      const e = s.items.find((q) => q.val > 0 && !q.gate && !q.stow && !q.foe && !q.by.length && s.kg(q) < 45 && at(t, q) < 1.3); if (e) { (t.bag ||= []).push(e.it); s.removeItem(e); t.st = 'full'; t.t = 14; s.sfx('pick', t.x, t.z); s.meet(t); s.toast('It is busy chewing', 'good'); return; }
      const p = s.closest(t, 4); if (!p) return; facing(t, p, dt, 4); if (at(t, p) < 1.7 && p.gait === 1) { t.st = 'aim'; t.t = .38; s.sfx('growl', t.x, t.z); s.meet(t); }
    },
    fin(s, t, dt) {
      const wet = (x, z) => cell(s.map, x, z) === WET; if (!wet(t.x, t.z)) { t.st = 'flop'; return; } t.st = ''; const all = s.alive().filter((q) => wet(q.x, q.z) && at(q, t) < 13), p = all.sort((a, b) => at(a, t) - at(b, t))[0]; let to = p; if (!p) { if (!t.w || at(t, t.w) < .5 || (t.wt -= dt) < 0) { t.w = { x: t.x + rnd(-5, 5), z: t.z + rnd(-5, 5) }; t.wt = 3; } to = t.w; }
      facing(t, to, dt, p ? 5 : 2.5); const sp = (p ? 4.1 : 1.6) * dt, d = at(t, to) || 1; for (const [x, z] of [[t.x + (to.x - t.x) / d * sp, t.z + (to.z - t.z) / d * sp], [t.x + Math.sign(to.x - t.x) * sp, t.z], [t.x, t.z + Math.sign(to.z - t.z) * sp]]) if (wet(x, z) && !s.map.cover[Math.floor(z) * s.map.W + Math.floor(x)]) { t.x = x; t.z = z; t.walk = 1; break; }
      if (p && !t.met) s.meet(t); if (p && at(t, p) < .85) { t.jump = 1; bite(s, t, p, 1.8, 9); s.sfx('slip', t.x, t.z); }
    },
    pinball(s, t, dt) {
      if (t.dx === undefined || Math.hypot(t.dx, t.dz) < .1) { const a = rnd(6.28); t.dx = Math.sin(a); t.dz = Math.cos(a); } t.hot = Math.max(0, (t.hot || 0) - dt); t.mad = t.hot; const h = slide(s, t, t.hot ? 9.5 : 4.4, dt); turn(t, Math.atan2(t.dx, t.dz), dt * 12); t.walk = 1;
      if (h) { const v = t.dx * h.x + t.dz * h.z; if (v < 0) { t.dx -= 2 * v * h.x; t.dz -= 2 * v * h.z; } const a = Math.atan2(t.dx, t.dz) + rnd(-.25, .25); t.dx = Math.sin(a); t.dz = Math.cos(a); if ((t.sf || 0) < s.t) { t.sf = s.t + .25; s.sfx(t.hot ? 'clang' : 'bump', t.x, t.z); } }
      for (const p of s.alive()) if (near(t, p, .28) && !(t.hot && t.by === p.id)) { s.hurt(p, 1, t, 10); t.dx *= -1; t.dz *= -1; t.delay = .3; s.meet(t); return; }
      if (t.hot) for (const f of [...s.foes]) if (f !== t && !['shot', 'snow', 'flame'].includes(f.k) && f.y < 1.2 && !(f.shy > 0) && at(f, t) < f.r + t.r + .1) { f.shy = .6; s.strike(f, 4, 1.2, s.players.get(t.by)); s.ev({ e: 'word', x: t.x, z: t.z, t: 'Tilt!' }); }
    },
    inspector(s, t, dt) {
      t.mad = Math.max(0, (t.mad || 0) - dt); t.paid = Math.max(0, (t.paid || 0) - dt); if (t.mad) { const p = s.closest(t, 16); if (p) { go(s, t, p.x, p.z, 4.3, dt); if (near(t, p)) { bite(s, t, p, 1.5); t.mad = 0; t.paid = 12; } } return; } if (t.paid) return wander(s, t, 1.6, dt);
      if (t.st === 'ask') { const p = s.players.get(t.who); if (p) facing(t, p, dt); const e = s.items.find((q) => q.val > 0 && !q.gate && !q.stow && !q.foe && !q.by.length && at(q, t) < 1.9); if (e) { s.removeItem(e); t.st = ''; t.paid = 45; s.sfx('cash', t.x, t.z); s.toast('Ticket accepted. He is happy for a while', 'good'); return; } if ((t.t -= dt) < 0) { t.st = ''; t.mad = 8; s.sfx('whistle', t.x, t.z); s.noise(t.x, t.z, 16); s.toast('No ticket!', 'bad'); } return; }
      const p = hunt(s, t, 2.9, dt, 10); if (near(t, p, 1.1)) { t.st = 'ask'; t.t = 5; t.who = p.id; s.meet(t); s.sfx('beep', t.x, t.z); s.toast('Ticket, please. Put something down for him', 'bad', p.id); }
    },
    jack(s, t, dt) {
      if (t.st === 'box') { const p = s.closest(t, 3.4); if (p || t.hp < t.max) { t.st = 'wind'; t.t = 1.9; t.n = 0; } return; }
      if (t.st === 'wind') { t.t -= dt; const n = Math.floor((1.9 - t.t) / .24); if (n !== t.n) { t.n = n; s.sfx('ding', t.x, t.z, .5); } if (t.t < 0) { t.st = ''; t.t = 7; s.meet(t); quake(s, t, 2.1); s.noise(t.x, t.z, 14); t.delay = .6; } return; }
      t.y = Math.abs(Math.sin(t.age * 7)) * .55; const p = hunt(s, t, 3.9, dt); if (near(t, p)) bite(s, t, p, 1.3, 9); if ((t.t -= dt) < 0) { t.st = 'box'; t.y = 0; t.delay = 2.5; s.sfx('rattle', t.x, t.z); }
    },
    snowman(s, t, dt) {
      if (t.st === 'aim') { const p = s.closest(t, 13); if (p) facing(t, p, dt, 8); if ((t.t -= dt) < 0) { t.st = ''; t.t = rnd(1.4, 2.2); if (p) { const d = at(t, p), T = clamp(d / 8, .35, 1.1), a = Math.atan2(p.x - t.x, p.z - t.z); fling(s, t, 'snow', a, Math.max(0, d - .5) / T, { t: T, y: 1.1, vy: 8 * T - 1.1 / T }); s.sfx('toss', t.x, t.z); } } return; }
      const p = hunt(s, t, 1.7, dt, 9.5); t.t -= dt; if (p && at(t, p) < 9 && t.t < 0) { t.st = 'aim'; t.t = .6; }
    },
    ember(s, t, dt) {
      if (cell(s.map, t.x, t.z) === WET) return s.strike(t, 99); t.y = .15 + Math.sin(t.age * 7) * .08; const p = hunt(s, t, 3.5, dt, 10); if ((t.ft = (t.ft || 0) - dt) < 0 && t.walk) { t.ft = .42; Object.assign(s.addFoe('flame', t.x, t.z), { x: t.x, z: t.z, t: 3.4, by: t.id }); } if (near(t, p)) bite(s, t, p, 1.6, 8);
    },
    nurse(s, t, dt) {
      const p = s.alive().filter((q) => q.hp < hearts(s.up) && !inLift(s.map, q.x, q.z) && at(q, t) < 15).sort((a, b) => a.hp - b.hp || at(a, t) - at(b, t))[0]; t.mad = p ? 1 : 0; if (p) { s.spot(t, 9) && s.meet(t); go(s, t, p.x, p.z, 4.1, dt); if (near(t, p)) bite(s, t, p, 2.4, 8); return; }
      const f = s.foes.filter((q) => q !== t && q.hp < q.max && at(q, t) < 16).sort((a, b) => at(a, t) - at(b, t))[0]; if (!f) return wander(s, t, 1.7, dt); if (at(f, t) > f.r + 1) go(s, t, f.x, f.z, 3, dt); else { facing(t, f, dt); if ((t.t -= dt) < 0) { t.t = 1; f.hp = Math.min(f.max, f.hp + 1); s.ev({ e: 'word', x: f.x, z: f.z, t: '+1' }); s.sfx('pick', t.x, t.z); } }
    },
    knight(s, t, dt) {
      if (t.st === 'post') { const p = s.alive().find((q) => q.held && at(q, t) < 6.5 && s.item(q.held)?.val > 0 && !inLift(s.map, q.x, q.z)); if (p || t.hp < t.max) { t.st = ''; t.t = 14; t.delay = .8; s.sfx('clang', t.x, t.z); s.meet(t); } return; }
      if (t.st === 'aim') { if ((t.t2 -= dt) < 0) { t.st = ''; s.sfx('toss', t.x, t.z); const fx = Math.sin(t.a), fz = Math.cos(t.a); for (const p of s.alive()) { const d = at(p, t) || 1; if (d < 1.9 && ((p.x - t.x) * fx + (p.z - t.z) * fz) / d > .35) s.hurt(p, 1, t, 11); } t.delay = 1.3; } return; }
      const p = hunt(s, t, 3, dt, 12); step(s, t, .45); if (near(t, p, .85)) { face(t, p); t.st = 'aim'; t.t2 = .45; } if ((t.t -= dt) < 0) { if (p?.held) t.t = 4; else { t.st = 'post'; t.max = t.hp; } }
    },
    visitor(s, t, dt) {
      const p = s.spot(t, 11); if (t.st === 'aim') { if (!p) { t.st = ''; return; } facing(t, p, dt, 9); if ((t.t -= dt) < 0) { const { x, z } = p; if (open(s.map, t.x, t.z)) { p.x = t.x; p.z = t.z; t.x = x; t.z = z; p.kx = p.kz = 0; collide(s.map, p, .36); collide(s.map, t, t.r); const e = s.item(p.held); if (e) { e.x = p.x; e.z = p.z; } s.ev({ e: 'poof', x, z, big: 1 }); s.ev({ e: 'poof', x: p.x, z: p.z, big: 1 }); s.sfx('secret', x, z); s.meet(t); } t.st = ''; t.t = rnd(4, 7); } return; }
      t.y = .2 + Math.sin(t.age * 2.5) * .08; t.t -= dt; if (!p) return wander(s, t, 2, dt); facing(t, p, dt); if (at(t, p) < 3) { const o = { x: t.x - Math.sin(t.a) * 2.6 * dt, z: t.z - Math.cos(t.a) * 2.6 * dt }; collide(s.map, o, t.r); if (!inLift(s.map, o.x, o.z + .5)) { t.x = o.x; t.z = o.z; } } if (t.t < 0) { t.st = 'aim'; t.t = .8; s.sfx('hum', t.x, t.z); }
    },
    ghost(s, t, dt) {
      t.y = .25 + Math.sin(t.age * 1.7) * .1; const p = s.closest(t, 24); if (!p) return wander(s, t, 1.2, dt); const slow = s.watched(t); facing(t, p, dt, 3); const d = at(t, p), sp = (slow ? .45 : 2.1 + s.depth * .006) * dt; t.mad = slow ? 0 : 1; if (d > .3) { const x = t.x + (p.x - t.x) / d * sp, z = t.z + (p.z - t.z) / d * sp; if (!inLift(s.map, x, z + .5)) { t.x = x; t.z = z; } }
      if (d < 7 && !t.met) s.meet(t); if ((t.t -= dt) < 0) { t.t = 3.5; if (d < 12) s.sfx('hum', t.x, t.z); } if (near(t, p, .3)) { bite(s, t, p, 3, 8); const q = s.farSpot(t); t.x = q.x; t.z = q.z; s.ev({ e: 'poof', x: p.x, z: p.z, big: 1.4 }); }
    },
    /* ---- things in the air, and fire ---- */
    shot(s, t, dt) { t.x += t.dx * dt; t.z += t.dz * dt; const c = cell(s.map, t.x, t.z), wall = c === SOLID || c === CRACK || (s.map.cover[Math.floor(t.z) * s.map.W + Math.floor(t.x)] && s.map.props.some((p) => !p.dead && p.h > .6 && Math.abs(p.x - t.x) < p.w / 2 && Math.abs(p.z - t.z) < p.d / 2)); if (wall || inLift(s.map, t.x, t.z) || (t.t -= dt) < 0) return away(s, t); for (const p of s.alive()) if (Math.hypot(p.x - t.x, p.z - t.z) < .36) { s.hurt(p, 1, { x: t.x - t.dx, z: t.z - t.dz }, 4); return away(s, t); } },
    snow(s, t, dt) { t.x += t.dx * dt; t.z += t.dz * dt; t.vy -= 16 * dt; t.y = Math.max(0, t.y + t.vy * dt); const c = cell(s.map, t.x, t.z); if ((t.t -= dt) > 0 && c !== SOLID && c !== CRACK) return; away(s, t); s.ev({ e: 'poof', x: t.x, z: t.z, big: .9 }); s.sfx('bump', t.x, t.z); for (const p of s.alive()) if (at(p, t) < .95 && !inLift(s.map, p.x, p.z)) { p.chill = s.t + 3.5; s.letGo(p); s.sfx('ouch', p.x, p.z); s.toast('Frozen fingers', 'bad', p.id); } },
    flame(s, t, dt) { if ((t.t -= dt) < 0) return away(s, t); if (t.t < 3.1) for (const p of s.alive()) if (at(p, t) < .42) s.hurt(p, 1, t, 6); },
  };
};
