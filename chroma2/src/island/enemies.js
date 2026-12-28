// The Wan: Admiral Pallor's bleached creatures. The old Drab kinds turn up here
// too (fresher, paler: the Drab are what's left when Pallor's bleach dries), plus
// three island natives, each with a tell and a counter:
//   Mistral    fog wisp. Barely there while it drifts (shots mostly pass through);
//              tell: it puffs up, eyes blazing, with a rising whistle, then blows a cone
//              of bleach mist. Counter: hit it WHILE it inhales (double damage, and a
//              solid hit snuffs the blast and stuns it).
//   Barnacler  shell turret on walls and wrecks. Closed, the shell blocks everything;
//              tell: the shell cracks open with a glow and a rattle, then spits a fan of
//              bleach globs. Counter: hit the glowing insides while it's open (bombs chip
//              it even when closed).
//   Undertow   eel that lurks in pools. Tell: ripples and bubbles ring the spot it's about
//              to land on. Counter: step off the ring; it bites nothing and flops on land,
//              stranded and glowing. Splash it before it slithers back.
import * as THREE from 'three';
import { part, std, gooMat, glowMat, OUTLINE_S, OUTLINE_M, posOf } from '../story/kit.js';
import { Drab, GRAY_HEX } from '../story/enemies.js';
import { spawnDrab } from '../story/enemies2.js';
import { BLEACH_HEX } from './info.js';

const UP = new THREE.Vector3(0, 1, 0);
const GRAV = 24;
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _a = new THREE.Vector3();
const rand = (a, b) => a + Math.random() * (b - a);
const angleTo = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const GLOB = { speed: 12, range: 40, dmgDirect: 36, dmgSplash: 24, blastR: 1.9, splat: 1.4 };
const BIG_GLOB = { speed: 13, range: 44, dmgDirect: 42, dmgSplash: 26, blastR: 2.3, splat: 1.8 };

function lob(world, owner, o, t, T, def) {
  const v = new THREE.Vector3((t.x - o.x) / T, (t.y - o.y + 0.5 * 20 * T * T) / T, (t.z - o.z) / T);
  const sp = v.length();
  world.combat.blaster(owner, o, v.clone().divideScalar(sp), def, { speed: sp, grav: 1, range: 99 });
}

// recolour a story Drab as one of the Wan (gray goo -> bleach, gunmetal -> rust)
const GRAYS = [GRAY_HEX, 0x8b8794, 0x7d7a88];
export function bleach(e) {
  const done = new Set();
  e.root.traverse((o) => {
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) {
      if (done.has(m) || !m.color || m.side === THREE.BackSide) continue;
      done.add(m);
      const hex = m.color.getHex();
      if (GRAYS.includes(hex)) { m.color.setHex(BLEACH_HEX); if (m.emissive) m.emissive.setHex(0x1a2a2c); }
      else if (hex === 0x4a4652) m.color.setHex(0x7a5a4a);
    }
  });
  for (const fm of e.flashMats || []) fm.base.copy(fm.m.emissive);
  e.wan = true;
  return e;
}

// ================================================================ Mistral
export class Mistral extends Drab {
  constructor(world, pos, o = {}) {
    super(world, pos, { hp: o.big ? 300 : 120, ...o });
    this.name = 'Mistral';
    this.big = !!o.big;
    const S = this.S = this.big ? 1.6 : 1;
    this.root.scale.setScalar(S);
    this.alt = pos.y;
    this.radius = o.radius ?? 3;
    this.ang = rand(0, 6);
    this.bodyMat = this.trackFlash(gooMat(0xe8f2f4, { transparent: true, opacity: 0.45, emissive: 0x203034, depthWrite: false }));
    const body = this.body = new THREE.Group();
    body.position.y = 1.0;
    this.root.add(body);
    this.puff = part(body, new THREE.SphereGeometry(0.55, 20, 14), this.bodyMat, { shadow: false });
    for (let i = 0; i < 4; i++) part(body, new THREE.SphereGeometry(0.32 - i * 0.06, 12, 8), this.bodyMat, { pos: [0, -0.35 - i * 0.22, -0.2 - i * 0.18], shadow: false });
    this.eyeMat = glowMat(0x9ff4ff, 1.2);
    for (const s of [-1, 1]) part(body, new THREE.SphereGeometry(0.08, 10, 8), this.eyeMat, { pos: [0.18 * s, 0.08, 0.46], shadow: false });
    this.mouth = part(body, new THREE.TorusGeometry(0.1, 0.03, 6, 14), std(0x3a4a50, 0.5), { pos: [0, -0.12, 0.5], shadow: false });
    this.state = 'drift'; this.t = rand(1.2, 2.6);
    this.stunT = 0;
  }
  hitHeight() { return 1.6 * this.S; }
  center(out = _v) { return out.copy(this.pos).setY(this.pos.y + 1.0 * this.S); }
  modDamage(dmg) {
    this.blocked = false;
    if (this.state === 'inhale') {
      this.puffHits = (this.puffHits || 0) + dmg * 2;
      if (this.puffHits > (this.big ? 110 : 50)) this.snuff();
      return dmg * 2;
    }
    if (this.state === 'stunned') return dmg * 1.5;
    return dmg * 0.3;
  }
  snuff() {
    this.state = 'stunned'; this.t = 1.6; this.puffHits = 0;
    const w = this.world;
    w.fx.splash(this.center(new THREE.Vector3()), UP, 0xf4fbff, 18, 4, 0.1);
    w.audio?.sfx('shield_break', { ...posOf(this.pos), volume: 0.6, pitch: 1.5 });
  }
  update(dt, ctx) {
    this.updateCommon(dt);
    if (!this.alive) return;
    const p = ctx.player, w = this.world;
    const d = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
    const aggro = p.alive && d < (this.group === 'boss' ? 60 : 17) && Math.abs(p.pos.y - this.pos.y) < 8;
    this.aggro = aggro;
    // drift: circle home, or close in to blowing range
    let tx, tz, ty = this.alt + Math.sin(this.time * 1.3) * 0.3;
    if (aggro && this.state !== 'stunned') {
      const want = 5.5;
      const k = (d - want) / Math.max(d, 0.01);
      tx = this.pos.x + (p.pos.x - this.pos.x) * k * 0.5; tz = this.pos.z + (p.pos.z - this.pos.z) * k * 0.5;
      ty = Math.max(this.alt - 1.5, p.pos.y + 0.6);
    } else {
      this.ang += dt * 0.6;
      tx = this.home.x + Math.cos(this.ang) * this.radius; tz = this.home.z + Math.sin(this.ang) * this.radius;
    }
    const sp = this.state === 'inhale' || this.state === 'blow' ? 0.4 : this.state === 'stunned' ? 0 : 2.6;
    _w.set(tx - this.pos.x, ty - this.pos.y, tz - this.pos.z);
    const l = _w.length();
    if (l > 0.05) this.pos.addScaledVector(_w, Math.min(1, (sp * dt) / l));
    if (this.state === 'stunned') this.pos.y += Math.sin(this.time * 9) * 0.01;
    // attack cycle
    this.t -= dt;
    if (this.state === 'drift') {
      if (aggro && d < 9 && this.t <= 0) {
        this.state = 'inhale'; this.t = 0.95; this.puffHits = 0;
        w.audio?.sfx('charge_shot', { ...posOf(this.pos), volume: 0.4, pitch: 1.6 });
      }
    } else if (this.state === 'inhale') {
      if (this.t <= 0) { this.state = 'blow'; this.t = 0.8; this.blowDir = _a.set(p.pos.x - this.pos.x, 0, p.pos.z - this.pos.z).normalize().clone(); w.audio?.sfx('skid_bomb_launch', { ...posOf(this.pos), volume: 0.5, pitch: 0.6 }); }
    } else if (this.state === 'blow') {
      // a cone of bleach mist: hurts and shoves
      const o = this.center(new THREE.Vector3());
      for (let i = 0; i < 3; i++) w.fx.spawn(o, _w.copy(this.blowDir).multiplyScalar(rand(7, 11)).add(_a.set(rand(-1.6, 1.6), rand(-0.8, 0.6), rand(-1.6, 1.6))), 0xf0f8f8, rand(0.12, 0.22), 0.6, { drag: 1.2, grav: 0 });
      if (Math.random() < dt * 8) w.combat.paint(this, _a.copy(o).addScaledVector(this.blowDir, rand(2, 5)).setY(p.pos.y + 0.05), 0.8, { wobble: 0.3 });
      const rel = _w.set(p.pos.x - o.x, 0, p.pos.z - o.z);
      const rd = rel.length();
      if (p.alive && rd < 7.5 * this.S && rel.normalize().dot(this.blowDir) > 0.82 && Math.abs(p.pos.y + 0.8 - o.y) < 2.5) {
        this.blowHitT = (this.blowHitT || 0) - dt;
        if (this.blowHitT <= 0) { this.blowHitT = 0.25; w.combat.damage(p, this.big ? 16 : 11, this, 'mist'); }
        p.vel.x += this.blowDir.x * 16 * dt; p.vel.z += this.blowDir.z * 16 * dt;
      }
      if (this.t <= 0) { this.state = 'drift'; this.t = rand(1.8, 2.8); }
    } else if (this.state === 'stunned') {
      if (this.t <= 0) { this.state = 'drift'; this.t = 1.2; }
    }
    // looks
    const inh = this.state === 'inhale' ? 1 - this.t / 0.95 : 0;
    const s = 1 + inh * 0.55 + (this.state === 'blow' ? 0.2 : 0);
    this.puff.scale.setScalar(s);
    this.bodyMat.opacity = this.state === 'inhale' || this.state === 'stunned' ? 0.9 : this.state === 'blow' ? 0.7 : 0.38 + Math.sin(this.time * 2) * 0.06;
    this.eyeMat.color.setRGB(0.62, 0.96, 1).multiplyScalar(this.state === 'inhale' ? 3.5 + Math.sin(this.time * 30) : this.state === 'stunned' ? 0.4 : 1.2);
    this.mouth.scale.setScalar(this.state === 'blow' ? 2.2 : 1 + inh);
    const face = aggro ? Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z) : this.ang + Math.PI / 2;
    this.yaw += angleTo(this.yaw, face) * (1 - Math.exp(-6 * dt));
    this.body.rotation.z = this.state === 'stunned' ? Math.sin(this.time * 12) * 0.3 : 0;
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;
  }
}

// ================================================================ Barnacler
export class Barnacler extends Drab {
  constructor(world, pos, o = {}) {
    super(world, pos, { hp: o.big ? 620 : 170, ...o });
    this.big = !!o.big;
    this.name = this.big ? 'Big Barnacler' : 'Barnacler';
    const S = this.S = this.big ? 2.4 : 1;
    this.root.scale.setScalar(S);
    const shell = this.shellMat = this.trackFlash(std(0xc8c0b0, 0.85, 0.05, { flatShading: true }));
    const crust = this.trackFlash(std(0x9a9488, 0.9, 0, { flatShading: true }));
    this.innerMat = glowMat(0xffd0e8, 1.0);
    // base plate + the two shell halves
    part(this.root, new THREE.CylinderGeometry(0.75, 0.9, 0.3, 12), crust, { pos: [0, 0.15, 0], outline: OUTLINE_M });
    this.inner = part(this.root, new THREE.SphereGeometry(0.42, 14, 10), this.innerMat, { pos: [0, 0.62, 0], shadow: false });
    this.halves = [];
    for (const s of [-1, 1]) {
      const h = new THREE.Group(); h.position.set(0, 0.32, 0); this.root.add(h);
      const geo = new THREE.SphereGeometry(0.62, 12, 10, s > 0 ? 0 : Math.PI, Math.PI, 0, Math.PI / 2);
      part(h, geo, shell, { outline: OUTLINE_M, scale: [1, 1.25, 1] });
      for (let i = 0; i < 4; i++) part(h, new THREE.ConeGeometry(0.12, 0.26, 5), crust, { pos: [s * (0.2 + (i % 2) * 0.18), 0.45 + (i >> 1) * 0.18, (i % 2 ? 0.25 : -0.2)], rot: [0, 0, -s * 0.5], shadow: false });
      this.halves.push({ g: h, s });
    }
    this.state = 'closed'; this.t = rand(1.0, 2.2); this.open = 0;
    this.yaw = o.yaw ?? 0;
    this.root.rotation.y = this.yaw;
  }
  hitHeight() { return 1.1 * this.S; }
  modDamage(dmg, attacker, kind) {
    if (this.state === 'open' || this.state === 'spit') { this.blocked = false; return dmg * 1.5; }
    if (kind === 'blast' || kind === 'burst') { this.blocked = false; return dmg * 0.45; }
    this.blocked = true;
    return 0;
  }
  update(dt, ctx) {
    this.updateCommon(dt);
    if (!this.alive) return;
    const p = ctx.player, w = this.world;
    const seen = this.sense(p, this.big ? 34 : 24, 0.8 * this.S, dt);
    this.t -= dt;
    if (this.state === 'closed') {
      if (seen && p.alive && this.t <= 0) { this.state = 'crack'; this.t = 0.75; w.audio?.sfx('shield_up', { ...posOf(this.pos), volume: 0.5, pitch: 0.7 }); }
    } else if (this.state === 'crack') {
      if (this.t <= 0) { this.state = 'spit'; this.t = 0.4; this.shots = this.big ? 5 : 3; this.shotT = 0; }
    } else if (this.state === 'spit') {
      this.shotT -= dt;
      if (this.shotT <= 0 && this.shots > 0) {
        this.shotT = 0.13;
        const n = this.big ? 5 : 3, i = n - this.shots;
        const o = _v.set(this.pos.x, this.pos.y + 0.75 * this.S, this.pos.z);
        const spread = (i - (n - 1) / 2) * (this.big ? 2.2 : 1.8);
        const dx = p.pos.x - o.x, dz = p.pos.z - o.z, dl = Math.hypot(dx, dz) || 1;
        const t = _w.set(p.pos.x + p.vel.x * 0.5 - (dz / dl) * spread, p.pos.y, p.pos.z + p.vel.z * 0.5 + (dx / dl) * spread);
        lob(w, this, o.clone(), t, Math.max(0.6, Math.min(1.3, dl / 13)), this.big ? BIG_GLOB : GLOB);
        w.audio?.sfx('slosh', { ...posOf(o), volume: 0.4, pitch: 0.7 });
        this.shots--;
      }
      if (this.shots <= 0 && this.t <= 0) { this.state = 'open'; this.t = this.big ? 2.2 : 1.7; }
    } else if (this.state === 'open') {
      if (this.t <= 0) { this.state = 'closed'; this.t = rand(2.0, 3.0) * (this.big ? 0.8 : 1); w.audio?.sfx('shield_block', { ...posOf(this.pos), volume: 0.4, pitch: 0.6 }); }
    }
    const want = this.state === 'closed' ? 0 : this.state === 'crack' ? 0.35 + Math.sin(this.time * 40) * 0.08 : 1;
    this.open += (want - this.open) * (1 - Math.exp(-10 * dt));
    for (const h of this.halves) h.g.rotation.z = -h.s * this.open * 0.9;
    this.innerMat.color.setRGB(1, 0.82, 0.92).multiplyScalar(this.state === 'closed' ? 0.4 : this.state === 'crack' ? 2.4 + Math.sin(this.time * 24) : 2.0);
    this.inner.scale.setScalar(0.8 + this.open * 0.3);
    if (this.state === 'crack' && Math.random() < dt * 12) w.fx.spawn(_v.set(this.pos.x, this.pos.y + 0.8 * this.S, this.pos.z), _w.set(rand(-1, 1), rand(1, 2), rand(-1, 1)), 0xffd0e8, 0.06, 0.4);
    this.root.position.copy(this.pos);
  }
}

// ================================================================ Undertow
export class Undertow extends Drab {
  constructor(world, pos, o = {}) {
    super(world, pos, { hp: o.big ? 900 : 150, ...o });
    this.big = !!o.big;
    this.name = this.big ? 'Mother Undertow' : 'Undertow';
    const S = this.S = this.big ? 2.2 : 1;
    this.root.scale.setScalar(S);
    this.pool = o.pool ? { min: o.pool[0], max: o.pool[1], y: o.pool[2] } : { min: [pos.x - 4, pos.z - 4], max: [pos.x + 4, pos.z + 4], y: pos.y };
    const skin = this.trackFlash(gooMat(0xd8e4e6, { emissive: 0x1a2628 }));
    this.gillMat = glowMat(0x7dffd8, 0.8);
    const body = this.body = new THREE.Group();
    this.root.add(body);
    this.segs = [];
    for (let i = 0; i < 6; i++) {
      const r = 0.36 - i * 0.045;
      const s = part(body, new THREE.SphereGeometry(r, 14, 10), skin, { pos: [0, 0, -i * 0.42], outline: i === 0 ? OUTLINE_M : undefined, scale: [1, 0.9, 1.25] });
      this.segs.push(s);
    }
    for (const s of [-1, 1]) {
      part(this.segs[0], new THREE.SphereGeometry(0.07, 8, 6), std(0x1b1530, 0.4), { pos: [0.2 * s, 0.14, 0.24], shadow: false });
      part(this.segs[1], new THREE.BoxGeometry(0.04, 0.2, 0.18), this.gillMat, { pos: [0.3 * s, 0, 0], shadow: false });
    }
    part(this.segs[0], new THREE.ConeGeometry(0.2, 0.3, 4), std(0xffffff, 0.3), { pos: [0, -0.1, 0.36], rot: [Math.PI / 2, 0, 0], shadow: false });
    this.state = 'lurk'; this.t = rand(1.2, 2.4);
    this.root.visible = false;
    this.target = new THREE.Vector3(); this.from = new THREE.Vector3();
    this.ringT = 0;
    this.pos.y = this.pool.y - 1.5;
  }
  hitHeight() { return 0.7 * this.S; }
  modDamage(dmg) {
    if (this.state === 'lurk' || this.state === 'mark') { this.blocked = true; return 0; }
    this.blocked = false;
    return this.state === 'flop' ? dmg * 1.4 : dmg * 0.6;
  }
  inPool(x, z, pad = 0) { const P = this.pool; return x > P.min[0] - pad && x < P.max[0] + pad && z > P.min[1] - pad && z < P.max[1] + pad; }
  update(dt, ctx) {
    this.updateCommon(dt);
    if (!this.alive) return;
    const p = ctx.player, w = this.world, P = this.pool;
    const range = this.big ? 40 : 15;
    const d = Math.hypot(p.pos.x - (P.min[0] + P.max[0]) / 2, p.pos.z - (P.min[1] + P.max[1]) / 2);
    this.aggro = p.alive && d < range + Math.max(P.max[0] - P.min[0], P.max[1] - P.min[1]) / 2 && Math.abs(p.pos.y - P.y) < 6;
    // t counts down in the waiting states and up (as the arc's progress) while leaping / slithering back
    if (this.state !== 'leap' && this.state !== 'back') this.t -= dt;
    if (this.state === 'lurk') {
      this.root.visible = false;
      if (this.aggro && this.t <= 0) {
        // surface from the pool edge closest to the player, aim where they stand
        this.from.set(Math.max(P.min[0], Math.min(P.max[0], p.pos.x)), P.y - 0.4, Math.max(P.min[1], Math.min(P.max[1], p.pos.z)));
        if (Math.hypot(this.from.x - p.pos.x, this.from.z - p.pos.z) < 2) { this.from.x += (this.from.x - (P.min[0] + P.max[0]) / 2) > 0 ? -2.5 : 2.5; this.from.z += (this.from.z - (P.min[1] + P.max[1]) / 2) > 0 ? -2.5 : 2.5; }
        const g = w.level.groundAt(p.pos.x, p.pos.z, p.pos.y + 0.5, 0.3, 1.5);
        this.target.set(p.pos.x, Number.isFinite(g.y) ? g.y : p.pos.y, p.pos.z);
        this.state = 'mark'; this.t = this.big ? 0.95 : 1.1; this.ringT = 0;
        w.audio?.sfx('goo_in', { ...posOf(this.target), volume: 0.5, pitch: 0.6 });
      }
    } else if (this.state === 'mark') {
      this.ringT -= dt;
      if (this.ringT <= 0) {
        this.ringT = 0.14;
        w.fx.ring(this.target.clone().setY(this.target.y + 0.06), 0x9ff4ff, 1.9 * this.S, 0.3, 0.3, { alpha: 0.9 });
        w.fx.spawn(_v.set(this.target.x + rand(-1, 1), this.target.y + 0.05, this.target.z + rand(-1, 1)), _w.set(0, rand(1, 2), 0), 0xe8f8ff, 0.07, 0.4, { grav: 0.3 });
      }
      if (this.t <= 0) {
        this.state = 'leap'; this.t = 0; this.T = 0.75;
        this.root.visible = true;
        this.pos.copy(this.from);
        w.fx.splash(this.from.clone().setY(P.y), UP, 0xe8f8ff, 20, 6, 0.1);
        w.audio?.sfx('goo_out', { ...posOf(this.from), volume: 0.8, pitch: 0.7 });
      }
    } else if (this.state === 'leap') {
      this.t += dt;
      const k = Math.min(1, this.t / this.T);
      this.pos.lerpVectors(this.from, this.target, k);
      this.pos.y += Math.sin(k * Math.PI) * (this.big ? 5 : 3.2);
      if (k >= 1) {
        this.state = 'flop'; this.t = this.big ? 2.6 : 2.2;
        w.fx.ring(this.target.clone().setY(this.target.y + 0.08), 0xe8f8ff, 0.3, 2.4 * this.S, 0.4, { alpha: 0.8 });
        w.combat.paint(this, this.target.clone().setY(this.target.y + 0.05), 1.6 * this.S, { wobble: 0.3 });
        w.audio?.sfx('land_heavy', { ...posOf(this.target), volume: 0.7 });
        const pd = Math.hypot(p.pos.x - this.target.x, p.pos.z - this.target.z);
        if (p.alive && pd < 1.7 * this.S && Math.abs(p.pos.y - this.target.y) < 1.6) { w.combat.damage(p, this.big ? 55 : 42, this, 'bite'); p.vel.y = Math.max(p.vel.y, 5); }
        else this.world.onEnemyHurt?.(this, 0, null);
        if (this.big && !this.second) { this.second = true; this.t = 0.6; this.state = 'flopShort'; }
      }
    } else if (this.state === 'flopShort') {
      if (this.t <= 0) { this.second = false; this.from.copy(this.pos); this.state = 'mark'; this.t = 0.8; this.ringT = 0; const g = w.level.groundAt(p.pos.x, p.pos.z, p.pos.y + 0.5, 0.3, 1.5); this.target.set(p.pos.x, Number.isFinite(g.y) ? g.y : p.pos.y, p.pos.z); this.root.visible = false; this.second = true; }
    } else if (this.state === 'flop') {
      // stranded: wriggle, then slither back to the water
      if (this.t <= 0) { this.state = 'back'; this.t = 0; this.from.copy(this.pos); this.T = 0.7; this.backTo = new THREE.Vector3(Math.max(P.min[0], Math.min(P.max[0], this.pos.x)), P.y - 0.4, Math.max(P.min[1], Math.min(P.max[1], this.pos.z))); }
    } else if (this.state === 'back') {
      this.t += dt;
      const k = Math.min(1, this.t / this.T);
      this.pos.lerpVectors(this.from, this.backTo, k);
      this.pos.y += Math.sin(k * Math.PI) * 1.4;
      if (k >= 1) { this.state = 'lurk'; this.t = rand(1.6, 2.6) * (this.big ? 0.7 : 1); this.second = false; w.fx.splash(this.backTo.clone().setY(P.y), UP, 0xe8f8ff, 12, 4, 0.08); }
    }
    // body wiggle
    const flop = this.state === 'flop';
    this.segs.forEach((s, i) => { s.position.x = Math.sin(this.time * (flop ? 16 : 7) - i * 0.9) * (flop ? 0.12 : 0.06) * i; });
    this.gillMat.color.setRGB(0.5, 1, 0.85).multiplyScalar(flop ? 2.6 + Math.sin(this.time * 14) : 0.8);
    if (this.state === 'leap' || this.state === 'back') {
      const dir = this.state === 'leap' ? _a.subVectors(this.target, this.from) : _a.subVectors(this.backTo, this.from);
      this.yaw = Math.atan2(dir.x, dir.z);
      this.body.rotation.x = (this.t / this.T - 0.5) * 1.6;
    } else if (flop) { this.body.rotation.x = 0; this.body.rotation.z = Math.sin(this.time * 9) * 0.5; }
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;
  }
  center(out = _v) { return out.copy(this.pos).setY(this.pos.y + 0.35 * this.S); }
}

export const ISLE_KINDS = { mistral: Mistral, barnacler: Barnacler, undertow: Undertow };
export function spawnWan(world, def) {
  const K = ISLE_KINDS[def.kind];
  if (K) return new K(world, def.pos, { ...def });
  return bleach(spawnDrab(world, def));
}
export const ISLE_SHARDS = { Mistral: 3, Barnacler: 3, 'Big Barnacler': 12, Undertow: 3, 'Mother Undertow': 14 };
