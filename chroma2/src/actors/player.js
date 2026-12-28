// Over-the-shoulder camera and the mapping from player input to a Fighter's intent.
// Long-range chargers raise a scope while charging: the camera slides into first
// person and zooms, look sensitivity drops, your own model and laser hide; a full
// charge flashes, and releasing fires and lowers the scope (see ui/scope.js).
import * as THREE from 'three';
import { clamp, damp, hexToCss, angleDiff } from '../util.js';
import { hasScope } from './weapons.js';
import { updateScope, scopeFlash, SCOPE_R } from '../ui/scope.js';

const SCOPE_SENS = 0.4; // look speed with the scope fully up
const SHOULDER = 0.5;   // metres the camera sits to the right of the character
const FOV = 68;

const _f = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3(), _r = new THREE.Vector3();

export class CameraRig {
  constructor(camera) {
    this.cam = camera;
    this.yaw = 0; this.pitch = -0.12;
    this.dist = 4.0;
    this.pivot = new THREE.Vector3();
    this.curDist = this.dist; this.side = SHOULDER;
    this.shakeT = 0; this.shakeA = 0; this.kickP = 0; this.kickV = 0; this.punch = 0; this.dip = 0; this.dipV = 0; this.roll = 0; this.t = 0;
    this.fov = FOV;
    this.ready = false;
    this.scope = 0; this.scopeWant = 0; this.scopeFov = 22; this.scopeSnap = 0;
    this.camDist = this.curDist;
  }

  snap(f, yaw) {
    this.yaw = yaw; this.pitch = -0.12;
    this.pivot.copy(f.pos).setY(f.pos.y + 1.4);
    this.ready = true; this.air = 0;
  }

  shake(a = 0.3, t = 0.3) { this.shakeA = Math.max(this.shakeA, a); this.shakeT = Math.max(this.shakeT, t); }
  kick(a = 0.01) { this.kickV += a * 26; }        // recoil: a small upward nudge that springs back
  fovPunch(a = 3) { this.punch = Math.max(this.punch, a); }

  forward(out) {
    const cp = Math.cos(this.pitch);
    return out.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);
  }

  update(dt, f, level, look) {
    this.t += dt;
    if (look) { this.yaw -= look.dx; this.pitch = clamp(this.pitch - look.dy, -1.2, 1.0); }
    const goo = f.form === 'goo', hs = Math.hypot(f.vel.x, f.vel.z);
    const ty = f.pos.y + (goo ? (f.submerged ? 0.85 : 1.0) : 1.4);
    if (!this.ready) this.snap(f, this.yaw);
    const px = damp(f.zip ? 16 : 34, dt);
    this.pivot.x += (f.pos.x - this.pivot.x) * px;
    this.pivot.z += (f.pos.z - this.pivot.z) * px;
    this.pivot.y += (ty - this.pivot.y) * damp(f.onGround ? 16 : 22, dt);
    // landing dip and recoil springs
    if (f.onGround && this.air > 5) this.dipV -= Math.min(2.4, this.air * 0.13);
    this.air = f.onGround ? 0 : Math.max(0, -f.vel.y);
    this.dipV += (-this.dip * 190 - this.dipV * 20) * dt; this.dip += this.dipV * dt;
    this.kickV += (-this.kickP * 260 - this.kickV * 26) * dt; this.kickP += this.kickV * dt;
    const fwd = this.forward(_f);
    let dist = this.dist + (this.pitch < 0 ? -this.pitch * 1.4 : 0) + (goo ? 0.35 : 0);
    // shoulder offset, pulled in where there is a wall
    this.scope += (this.scopeWant - this.scope) * damp(this.scopeWant ? 11 : 18, dt);
    if (this.scope < 0.002 && !this.scopeWant) this.scope = 0;
    const sk = this.scope, ek = sk * sk * (3 - 2 * sk);
    _r.set(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    const wantSide = goo ? SHOULDER * 0.35 : SHOULDER, sHit = level.raycast(this.pivot, _r, wantSide + 0.25);
    const side = sHit ? Math.max(0, sHit.t - 0.25) : wantSide;
    this.side += (side - this.side) * damp(side < this.side ? 30 : 6, dt);
    const base = _p.copy(this.pivot).addScaledVector(_r, this.side * (1 - ek));
    _d.copy(fwd).negate(); _d.y += 0.1; _d.normalize();
    const hit = level.raycast(base, _d, dist + 0.3);
    const want = hit ? Math.max(0.5, hit.t - 0.3) : dist;
    this.curDist += (want - this.curDist) * damp(want < this.curDist ? 40 : 6, dt);
    this.camDist = this.curDist * (1 - ek);
    this.cam.position.copy(base).addScaledVector(_d, this.camDist);
    this.cam.position.y += this.dip * (1 - ek);
    // keep the camera above the floor
    const fl = level.groundAt(this.cam.position.x, this.cam.position.z, this.cam.position.y, 0.1, 0.3);
    if (Number.isFinite(fl.y) && this.cam.position.y < fl.y + 0.3) this.cam.position.y = fl.y + 0.3;
    // lean gently into a fast swim
    const lat = goo ? (f.vel.x * _r.x + f.vel.z * _r.z) / 11 : 0; this.roll += (clamp(lat, -1, 1) * -0.035 - this.roll) * damp(5, dt);
    this.cam.rotation.order = 'YXZ';
    this.cam.rotation.set(this.pitch + this.kickP, this.yaw + Math.PI, this.roll);
    // frame the character a little below the reticle (more so when looking up)
    _p.set(0, 1, 0).applyQuaternion(this.cam.quaternion);
    const lift = (0.3 + Math.max(0, this.pitch) * 0.5) * (1 - ek);
    const up = level.raycast(this.cam.position, _p, lift + 0.2);
    this.cam.position.addScaledVector(_p, up ? Math.max(0, up.t - 0.2) : lift);
    if (this.shakeT > 0) { // smooth noise, not jitter
      this.shakeT -= dt;
      const a = this.shakeA * Math.max(0, Math.min(1, this.shakeT * 4)) * 0.045, t = this.t;
      this.cam.rotation.x += Math.sin(t * 71) * Math.cos(t * 43) * a;
      this.cam.rotation.y += Math.sin(t * 59 + 2) * Math.cos(t * 37) * a;
      this.cam.rotation.z += Math.sin(t * 47 + 1) * a * 0.6;
    } else this.shakeA = 0;
    const fast = f.zip ? 13 : f.submerged ? clamp((hs - 4) * 1.35, 0, 11) : clamp(hs - 5.8, 0, 6);
    const fovT = FOV + fast - (f.charging ? f.charge * 8 : 0);
    this.fov += (fovT - this.fov) * damp(f.zip ? 14 : 7, dt);
    this.punch *= Math.exp(-dt * 9);
    this.scopeSnap = Math.max(0, this.scopeSnap - dt * 4);
    const fov = this.fov - this.punch + (this.scopeFov - this.scopeSnap * 2 - this.fov) * ek;
    if (Math.abs(this.cam.fov - fov) > 0.01) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
    this.cam.userData.scope = sk > 0 ? { k: sk, r: SCOPE_R } : null; // the post pass draws the lens
    // speed streaks at the edge of the screen (post pass)
    const sp = f.zip ? 1 : f.submerged ? clamp((hs - 9) / 5, 0, 1) : 0;
    this.cam.userData.speed = (this.cam.userData.speed || 0) + (sp - (this.cam.userData.speed || 0)) * damp(6, dt);
  }
}

export class PlayerControl {
  constructor(input, rig) {
    this.input = input;
    this.rig = rig;
    this.aimTarget = null; this.assist = null;
  }

  // Sticks and thumbs get help a mouse does not need: slower look over a target
  // and a light pull that follows it.
  aimAssist(dt, look, f) {
    const inp = this.input, a = this.assist;
    if (!(inp.usingPad || inp.usingTouch) || !a || !a.f.alive || f.form === 'goo') { this.assistYaw = null; return; }
    const o = this.rig.cam.position, e = a.f, dx = e.pos.x - o.x, dz = e.pos.z - o.z, dy = e.pos.y + e.hitHeight() * 0.55 - o.y, d = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz), pitch = Math.atan2(dy, d), k = clamp(1 - a.off / 0.1, 0, 1);
    look.dx *= 1 - 0.45 * k; look.dy *= 1 - 0.45 * k;
    if (this.assistOf === e && this.assistYaw != null) { this.rig.yaw += clamp(angleDiff(this.assistYaw, yaw), -0.05, 0.05) * 0.55 * k; this.rig.pitch += clamp(pitch - this.assistPitch, -0.05, 0.05) * 0.4 * k; }
    if (f.intent.fire) { this.rig.yaw += angleDiff(this.rig.yaw, yaw) * damp(1.8 * k, dt); this.rig.pitch += (pitch - this.rig.pitch) * damp(1.3 * k, dt); }
    this.assistOf = e; this.assistYaw = yaw; this.assistPitch = pitch;
  }

  update(dt, f, world, enabled = true) {
    const inp = this.input;
    const look = enabled ? inp.look(dt) : { dx: 0, dy: 0 };
    const rig = this.rig;
    const scoped = enabled && f.alive && f.charging && f.form !== 'goo' && hasScope(f.weapon);
    rig.scopeWant = scoped ? 1 : 0;
    rig.scopeFov = 24 - 5 * clamp(f.charge, 0, 1);
    if (rig.scope > 0) { const s = 1 + (SCOPE_SENS - 1) * rig.scope; look.dx *= s; look.dy *= s; }
    if (enabled) this.aimAssist(dt, look, f);
    rig.update(dt, f, world.level, look);
    f.scopeHide = rig.scope > 0.35 || rig.camDist < 0.75; // your own model would block the view
    if (scoped && f.charge >= 0.999 && !(this.prevCharge >= 0.999)) { // full charge: flash + snap
      scopeFlash(); rig.scopeSnap = 1;
      world.audio?.sfx('ink_full', { volume: 0.5, pitch: 1.6 });
    }
    this.prevCharge = scoped ? f.charge : 0;
    const I = f.intent;
    if (!enabled || !f.alive) {
      I.mx = I.mz = 0; I.fire = I.jump = I.sub = I.special = I.goo = I.zip = false;
      I.aimYaw = this.rig.yaw; I.aimPitch = this.rig.pitch;
      updateScope(rig.scope);
      return;
    }
    const mv = inp.move();
    const sy = Math.sin(this.rig.yaw), cy = Math.cos(this.rig.yaw);
    I.mx = sy * mv.y - cy * mv.x;
    I.mz = cy * mv.y + sy * mv.x;
    I.aimYaw = this.rig.yaw;
    I.aimPitch = this.rig.pitch;
    I.fire = inp.action('fire');
    I.goo = inp.action('goo');
    I.jump = inp.action('jump');
    I.jumpHeld = inp.action('jumpHeld');
    I.sub = inp.action('sub');
    I.special = inp.action('special');
    I.zip = inp.action('zip');
    I.aimHold = false;
    // recoil you can feel: a nudge of the camera on each shot
    if (f.model.recoil >= 0.99 && !this.prevRecoil) { const t = f.weapon.type; rig.kick(t === 'blaster' || t === 'charger' ? 0.05 : t === 'slosher' || t === 'brella' ? 0.03 : 0.0085); inp.rumble(t === 'blaster' || t === 'charger' ? 0.5 : 0.12, 0.2, 50); }
    this.prevRecoil = f.model.recoil >= 0.9;
    // aim point: centre-screen ray
    const cam = this.rig.cam;
    const dir = this.rig.forward(_f).clone();
    const origin = cam.position;
    let best = 70;
    const hit = world.level.raycast(origin, dir, best);
    if (hit) best = hit.t;
    let target = null; this.assist = null;
    const help = inp.usingPad || inp.usingTouch, grab = help ? 0.62 : 0.45;
    for (const o of world.fighters) {
      if (o === f || !o.alive) continue;
      _p.set(o.pos.x, o.pos.y + o.hitHeight() * 0.55, o.pos.z).sub(origin);
      const t = _p.dot(dir);
      if (t < 0 || t > best + 1.5) continue;
      const perp = Math.sqrt(Math.max(0, _p.lengthSq() - t * t));
      if (help && o.team !== f.team && !o.submerged && t < 24) { const off = perp / t; if (off < 0.1 && (!this.assist || off < this.assist.off)) this.assist = { f: o, off }; }
      if (t <= best && perp < grab) { best = t; target = o; }
    }
    this.aimTarget = target;
    const minD = this.rig.camDist + 1.0;
    I.aimPoint = best > minD ? (I.aimPoint || new THREE.Vector3()).copy(origin).addScaledVector(dir, best) : null;
    this.canZip = f.zipCd <= 0 && world.zipOn !== false && !!f.zipTarget();
    if (rig.scope > 0) {
      const d = f.weapon, cols = world.colors;
      updateScope(rig.scope, {
        charge: f.charge, ink: f.ink, team: hexToCss(cols[f.team]), enemy: hexToCss(cols[3 - f.team] || 0xffd21a),
        target: !!target && target.team !== f.team, dist: hit || target ? best : null,
        reach: d.minRange != null ? d.minRange + (d.maxRange - d.minRange) * f.charge : null, fov: this.rig.cam.fov,
      });
    } else updateScope(0);
  }
}
