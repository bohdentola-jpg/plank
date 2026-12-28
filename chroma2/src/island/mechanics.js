// Island mechanics on top of the story mechanics. Each one has a tell and a counter:
//   Tide surge   tell: the tide bell rings, a warning flashes and the foam line creeps up.
//                counter: get above the high-water mark (crates, ledges, painted walls).
//   Bleach fog   tell: the world washes out, your tank drains and a FADING meter appears.
//                counter: paint the floor under a beacon to light it; its light burns the fog back.
//   Gusts        tell: streamers whip, gust lines streak past and the wind whistles first.
//                counter: dive into your ink (the wind can't grip a swimmer) or stand behind a windbreak.
//   Tide locks   paint a valve wheel to raise or lower a basin; barges float on it.
import * as THREE from 'three';
import { Mechanics } from '../story/mechanics.js';
import { part, glowMat, posOf } from '../story/kit.js';
import { BLEACH_HEX } from './info.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _o = new THREE.Vector3();
const rand = (a, b) => a + Math.random() * (b - a);
const smooth = (t) => t * t * (3 - 2 * t);
const damp = (r, dt) => 1 - Math.exp(-r * dt);
const inXZ = (p, min, max, pad = 0) => p.x > min[0] - pad && p.x < max[0] + pad && p.z > min[1] - pad && p.z < max[1] + pad;

export class IslandMechanics extends Mechanics {
  constructor(S) {
    super(S);
    const I = S.course.isle || { tides: [], fogs: [], gales: [], locks: [], streamers: [] };
    this.isle = I;
    this.tides = I.tides.map((t) => this.initTide(t));
    this.fogs = I.fogs.map((f) => this.initFog(f));
    this.gales = I.gales.map((g) => ({ ...g, t: g.phase, state: 'calm', k: 0, lineT: 0 }));
    this.locks = I.locks.map((l) => this.initLock(l));
    this.streamers = I.streamers || [];
    this.fade = 0;       // 0..1, how faded the player is (bleach fog)
    this.fogK = 0;       // 0..1, how deep in fog the camera is (visuals)
    this.galeK = 0;
    S.galeK = 0;
    this.baseFog = S.scene.fog ? { d: S.scene.fog.density, c: S.scene.fog.color.clone() } : null;
  }

  // ================================================================ tides
  initTide(t) {
    const w = t.max[0] - t.min[0], d = t.max[1] - t.min[1];
    const mat = new THREE.MeshPhysicalMaterial({ color: 0xc8e0e0, roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.82, emissive: 0x30484a, depthWrite: false });
    this.disposables.push(mat);
    const mesh = part(this.root, new THREE.PlaneGeometry(w, d, 1, 1).rotateX(-Math.PI / 2), mat, { pos: [(t.min[0] + t.max[0]) / 2, t.low, (t.min[1] + t.max[1]) / 2], shadow: false, receive: true });
    const foamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
    this.disposables.push(foamMat);
    const foam = part(mesh, new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), foamMat, { pos: [0, 0.03, 0], shadow: false });
    return { ...t, y: t.low, mesh, mat, foam, foamMat, t: t.phase || 0, state: 'calm', hurtT: 0, rang: false };
  }
  tideCycle(t) { return t.calm + t.warn + 1.1 + t.hold + 2.2; }
  updateTides(dt) {
    const p = this.player, S = this.S;
    for (const td of this.tides) {
      td.t += dt;
      const cyc = this.tideCycle(td);
      if (td.t >= cyc) { td.t -= cyc; td.rang = false; }
      const a = td.calm, b = a + td.warn, c = b + 1.1, d = c + td.hold;
      let y, st;
      if (td.t < a) { st = 'calm'; y = td.low + Math.sin(this.t * 0.8) * 0.05; }
      else if (td.t < b) { st = 'warn'; y = td.low + 0.12 * ((td.t - a) / td.warn) + Math.sin(this.t * 9) * 0.015; }
      else if (td.t < c) { st = 'surge'; y = td.low + 0.12 + (td.high - td.low - 0.12) * smooth((td.t - b) / 1.1); }
      else if (td.t < d) { st = 'hold'; y = td.high + Math.sin(this.t * 2) * 0.06; }
      else { st = 'ebb'; y = td.high + (td.low - td.high) * smooth((td.t - d) / 2.2); }
      td.state = st; td.y = y;
      td.mesh.position.y = y;
      td.foamMat.opacity = st === 'warn' ? 0.25 + 0.2 * Math.sin(this.t * 10) : st === 'surge' ? 0.45 : st === 'hold' ? 0.12 : 0;
      td.mat.opacity = st === 'calm' ? 0.55 : 0.85;
      const near = inXZ(p.pos, td.min, td.max, 14);
      if (st === 'warn' && !td.rang && near) {
        td.rang = true;
        S.audio?.sfx('bomb_beep', { volume: 0.8, pitch: 0.42 });
        setTimeout(() => S.audio?.sfx('bomb_beep', { volume: 0.7, pitch: 0.4 }), 380);
        S.hud.warn('⚠ <b>TIDE BELL!</b> The bleach is coming in. Get to high ground!', td.warn + 0.6);
      }
      if ((st === 'surge' || st === 'hold') && Math.random() < dt * 14) S.fx.spawn(_v.set(rand(td.min[0], td.max[0]), y + 0.05, rand(td.min[1], td.max[1])), _w.set(rand(-0.5, 0.5), rand(1, 2.5), rand(-0.5, 0.5)), 0xf4fbff, rand(0.08, 0.16), 0.7, { grav: 0.6 });
      // in the water: it burns and drags
      if (!p.alive || !inXZ(p.pos, td.min, td.max)) continue;
      const depth = y - p.pos.y;
      if (depth > 0.12 && p.invuln <= 0) {
        const dps = (depth > 1.0 ? 75 : 34) * (S.effects?.armor ?? 1);
        p.hp -= dps * dt;
        p.lastDamage = p.time;
        p.vel.x *= Math.exp(-3.5 * dt); p.vel.z *= Math.exp(-3.5 * dt);
        td.hurtT -= dt;
        if (td.hurtT <= 0) { td.hurtT = 0.55; S.onPlayerHurt?.(dps, null); S.hud.tipOnce?.('tide', 'The bleach tide stings! When the <b>bell</b> rings, climb above the dark <b>high-water mark</b>.'); }
        if (p.hp <= 0) p.splatted(null, 'goo');
      }
    }
  }
  tideAt(x, z) { for (const td of this.tides) if (x > td.min[0] && x < td.max[0] && z > td.min[1] && z < td.max[1]) return td; return null; }

  // ================================================================ bleach fog + beacons (lanterns)
  initFog(f) {
    // soft billboards drifting inside the zone
    const tex = this.fogTex || (this.fogTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      const t = new THREE.CanvasTexture(c); this.disposables.push(t); return t;
    })());
    const size = _v.subVectors(f.max, f.min);
    const n = Math.min(26, Math.max(6, Math.round((size.x * size.z) / 40)));
    const puffs = [];
    for (let i = 0; i < n; i++) {
      const m = new THREE.SpriteMaterial({ map: tex, color: 0xe8f0f0, transparent: true, opacity: 0.0, depthWrite: false, fog: false });
      this.disposables.push(m);
      const s = new THREE.Sprite(m);
      s.position.set(rand(f.min.x, f.max.x), rand(f.min.y + 0.4, Math.min(f.max.y, f.min.y + 3.5)), rand(f.min.z, f.max.z));
      const k = rand(5, 9); s.scale.set(k, k * 0.6, 1);
      s.userData = { ph: rand(0, 6), base: s.position.clone() };
      this.root.add(s);
      puffs.push(s);
    }
    return { ...f, puffs };
  }
  litNear(pos, pad = 0) {
    for (const l of this.lanterns) if (l.lit && Math.hypot(l.pos.x - pos.x, l.pos.z - pos.z) < l.r + pad && Math.abs(l.pos.y - pos.y) < 6) return l;
    return null;
  }
  inFog(pos) {
    for (const f of this.fogs) if (!f.off && pos.x > f.min.x && pos.x < f.max.x && pos.z > f.min.z && pos.z < f.max.z && pos.y > f.min.y - 0.5 && pos.y < f.max.y) return f;
    return null;
  }
  updateFogs(dt) {
    const S = this.S, p = this.player;
    let fogged = false;
    if (this.fogs.length) {
      const f = p.alive ? this.inFog(p.pos) : null;
      fogged = !!f && !this.litNear(p.pos);
      if (fogged && p.invuln <= 0) {
        this.fade = Math.min(1, this.fade + dt * 0.45);
        p.ink = Math.max(0, p.ink - f.drain * dt);
        if (this.fade > 0.55) {
          const dps = f.dps * (S.effects?.armor ?? 1);
          p.hp -= dps * dt; p.lastDamage = p.time;
          this.fogHurtT = (this.fogHurtT || 0) - dt;
          if (this.fogHurtT <= 0) { this.fogHurtT = 0.9; S.onPlayerHurt?.(dps, null); }
          if (p.hp <= 0) p.splatted(null, 'goo');
        }
        S.hud.tipOnce?.('fog', 'The <b>bleach fog</b> is fading your colors! Paint the floor under a <b>beacon</b> to light it, and stay in its glow.', 4);
      } else this.fade = Math.max(0, this.fade - dt * 0.8);
      // puffs thin out near lit beacons
      for (const fz of this.fogs) for (const s of fz.puffs) {
        const lit = this.litNear(s.userData.base, 1.5);
        const want = lit || fz.off ? 0.0 : 0.32;
        s.material.opacity += (want - s.material.opacity) * damp(2, dt);
        s.position.x = s.userData.base.x + Math.sin(this.t * 0.3 + s.userData.ph) * 1.2;
        s.position.y = s.userData.base.y + Math.sin(this.t * 0.5 + s.userData.ph) * 0.3;
      }
    }
    // scene fog thickens while you're in it (and thins in a beacon's light)
    this.fogK += ((fogged ? 1 : this.fogs.length && p.alive && this.inFog(p.pos) ? 0.35 : 0) - this.fogK) * damp(2.5, dt);
    const F = S.scene.fog;
    if (F && this.baseFog) {
      F.density = this.baseFog.d + this.fogK * 0.05;
      F.color.copy(this.baseFog.c).lerp(_fogWhite, this.fogK * 0.6);
    }
    S.fadeK = this.fade;
  }

  // ================================================================ gusts
  sheltered(p, g) {
    // a solid within 7 m upwind shields you
    _o.set(p.pos.x, p.pos.y + 0.8, p.pos.z);
    _w.set(-g.dir[0], 0, -g.dir[1]);
    return !!this.S.world.level.raycast(_o, _w, 7);
  }
  updateGales(dt) {
    const p = this.player, S = this.S;
    let k = 0;
    for (const g of this.gales) {
      g.t += dt;
      const cyc = g.calm + g.warn + g.gust;
      if (g.t >= cyc) g.t -= cyc;
      const prev = g.state;
      g.state = g.t < g.calm ? 'calm' : g.t < g.calm + g.warn ? 'warn' : 'gust';
      const near = p.alive && p.pos.x > g.min.x - 6 && p.pos.x < g.max.x + 6 && p.pos.z > g.min.z - 6 && p.pos.z < g.max.z + 6 && p.pos.y > g.min.y - 3 && p.pos.y < g.max.y + 3;
      const inside = p.alive && p.pos.x > g.min.x && p.pos.x < g.max.x && p.pos.z > g.min.z && p.pos.z < g.max.z && p.pos.y > g.min.y && p.pos.y < g.max.y;
      if (near && g.state === 'warn' && prev !== 'warn') {
        S.audio?.sfx('whistle', { volume: 0.35, pitch: 0.55 });
        S.hud.warn('⚠ <b>GUST!</b> Dive into your ink or get behind something!', g.warn + 0.5);
      }
      const gk = g.state === 'gust' ? 1 : g.state === 'warn' ? 0.35 : 0;
      g.k += (gk - g.k) * damp(6, dt);
      if (near) k = Math.max(k, g.k);
      // gust lines streaking downwind
      if (near && g.state !== 'calm') {
        g.lineT -= dt;
        if (g.lineT <= 0) {
          g.lineT = g.state === 'gust' ? 0.03 : 0.09;
          _v.set(rand(g.min.x, g.max.x), rand(g.min.y + 0.5, g.min.y + 4), rand(g.min.z, g.max.z));
          S.fx.spawn(_v, _w.set(g.dir[0] * 22, 0, g.dir[1] * 22), 0xf4f8ff, 0.05, 0.5, { stretch: 4, drag: 0, grav: 0 });
        }
      }
      if (g.radial) { const dx = p.pos.x - g.radial[0], dz = p.pos.z - g.radial[1], dl = Math.hypot(dx, dz) || 1; g.dir[0] = dx / dl; g.dir[1] = dz / dl; }
      if (inside && g.state === 'gust') {
        const swim = p.form === 'goo' && p.submerged;
        const shelter = !g.radial && this.sheltered(p, g);
        if (!swim && !shelter && !this.S.flight && !this.ride) {
          // the wind drags you along (a drift that footing can't cancel; walls still stop you),
          // and gives you some momentum if you're in the air
          const drift = g.force * 0.42 * dt;
          p.pos.x += g.dir[0] * drift; p.pos.z += g.dir[1] * drift;
          this.S.world.level.collide(p.pos, null, 0.36, 1.45, p.onGround ? 0.5 : 0.3);
          if (!p.onGround) { p.vel.x += g.dir[0] * g.force * dt * 2; p.vel.z += g.dir[1] * g.force * dt * 2; }
          S.hud.tipOnce?.('gale', 'Gusts push you around! <b>Swim in your ink</b> or shelter behind a wall when the flags whip.', 4);
        }
      }
    }
    this.galeK = k;
    S.galeK = k;
    // streamers whip in the wind (and idle-flutter otherwise)
    for (const s of this.streamers) {
      const pos = s.flag.geometry.attributes.position, b = s.base;
      const amp = 0.08 + k * 0.5, sp = 4 + k * 14;
      for (let i = 0; i < pos.count; i++) {
        const x = b[i * 3];
        pos.setZ(i, b[i * 3 + 2] + Math.sin(this.t * sp + x * 3 + s.ph) * amp * (x / 1.4));
      }
      pos.needsUpdate = true;
      const g = this.gales[0];
      if (g) s.flag.rotation.y = Math.atan2(-g.dir[1], g.dir[0]) * Math.min(1, k * 2) + (1 - Math.min(1, k * 2)) * Math.sin(this.t * 0.4 + s.ph) * 0.8;
    }
  }

  // ================================================================ tide locks
  initLock(L) {
    const w = L.max[0] - L.min[0], d = L.max[1] - L.min[1];
    const mat = new THREE.MeshPhysicalMaterial({ color: 0x4a7a7c, roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.85, emissive: 0x0a1a1c, depthWrite: false });
    this.disposables.push(mat);
    const y = L.levels[L.start];
    const mesh = part(this.root, new THREE.PlaneGeometry(w, d, 1, 1).rotateX(-Math.PI / 2), mat, { pos: [(L.min[0] + L.max[0]) / 2, y, (L.min[1] + L.max[1]) / 2], shadow: false, receive: true });
    // a gauge so you can see where the level is heading
    return { ...L, y, y0: y, target: L.start, mesh, mat, moving: false };
  }
  updateLocks(dt) {
    const p = this.player, S = this.S;
    for (const L of this.locks) {
      // valves: the last one painted wins; the others re-arm
      for (const v of L.valves) {
        if (this.flag('switch:' + v.id) && L.target !== v.to && !v.used) {
          v.used = true;
          L.target = v.to;
          for (const o of L.valves) if (o !== v) { o.used = false; this.setSwitch(o.id, true, true); }
          this.setFlag('lock:' + L.id + ':' + v.to);
          S.audio?.sfx('door_heavy', { volume: 0.8, pitch: 0.7 });
          S.rig?.shake(0.25, 0.6);
        } else if (!this.flag('switch:' + v.id)) v.used = false;
      }
      const want = L.levels[L.target];
      const prev = L.y;
      if (Math.abs(want - L.y) > 0.002) L.y += Math.sign(want - L.y) * Math.min(Math.abs(want - L.y), dt * 1.4);
      L.moving = Math.abs(L.y - prev) > 1e-4;
      L.mesh.position.y = L.y + Math.sin(this.t * 1.3) * 0.03;
      const dy = L.y - L.y0;
      for (const d of L.barges) {
        const off = _v.set(d.offset.x, dy + Math.sin(this.t * 1.1 + d.min0.x) * 0.04, d.offset.z);
        const so = d.solid;
        const riding = p.alive && p.onGround && p.groundSolid === so;
        const before = so.max.y;
        this.c.moveDyn(d, off);
        if (riding) p.pos.y += so.max.y - before;
      }
      if (L.moving && Math.random() < dt * 10) S.fx.spawn(_v.set(rand(L.min[0], L.max[0]), L.y + 0.05, rand(L.min[1], L.max[1])), _w.set(0, rand(0.5, 1.5), 0), 0xd8f0f0, 0.08, 0.6, { grav: 0.5 });
      // deep water: you sink
      if (p.alive && inXZ(p.pos, L.min, L.max) && p.pos.y < L.y - 0.45) p.splatted(null, 'fall');
    }
  }
  lockLevel(id) { return this.locks.find((l) => l.id === id)?.y; }

  lightLantern(l) {
    const was = l.lit;
    super.lightLantern(l);
    if (!was && l.id) this.setFlag('lantern:' + l.id);
  }

  // ================================================================ beacons for bosses
  setLantern(i, lit) {
    const l = this.lanterns[i];
    if (!l) return;
    if (lit) { this.lightLantern(l); return; }
    l.lit = false; l.hit = false;
    if (l.id) this.flags.delete('lantern:' + l.id);
    // bleach smothers the floor around it so it has to be painted again
    const face = this.S.world.level.groundAt(l.pos.x, l.pos.z, l.pos.y + 0.2, 0.3, 0.6).solid?.sideFace?.top;
    if (face) this.S.world.paint.splat(_v.copy(l.pos).setY(l.pos.y + 0.05), 1.6, 2, { wobble: 0.1 });
  }

  // ================================================================ loop hooks
  pre(dt) {
    super.pre(dt);
    this.updateLocks(dt);
  }
  post(dt) {
    super.post(dt);
    this.updateTides(dt);
    this.updateFogs(dt);
    this.updateGales(dt);
  }
  onPlayerDeath() {
    super.onPlayerDeath();
    this.fade = 0;
  }
  onRespawn(pos) {
    super.onRespawn(pos);
    // a breather after a respawn: the tide drops back to calm
    for (const td of this.tides) if (td.state !== 'calm') { td.t = 0; td.rang = false; }
    void pos;
  }
  dispose() {
    const F = this.S.scene.fog;
    if (F && this.baseFog) { F.density = this.baseFog.d; F.color.copy(this.baseFog.c); }
    super.dispose();
  }
}
const _fogWhite = new THREE.Color(0xe8eeee);
export { glowMat, posOf };
