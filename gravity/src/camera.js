// Third-person camera that treats whatever you are standing on as down.
import { PerspectiveCamera } from './three.js';
import { V, clamp, damp, flatten, perp, transport, turnToward, lerp } from './util.js';

export class ChaseCam {
  constructor(fov = 62) { this.cam = new PerspectiveCamera(fov, 1.6, 0.1, 3200); this.base = fov; this.H = V(1, 0, 0); this.U = V(0, 1, 0); this.P = V(); this.L = V(); this.dist = 8; this.h = 3; this.pitch = 0; this.free = 0; this.shake = 0; this.init = false; this.clear = 1; }
  /** Player-driven look: yaw/pitch in radians. */
  look(yaw, pitch) { if (!yaw && !pitch) return; this.H.applyAxisAngle(this.U, -yaw); this.pitch = clamp(this.pitch + pitch, -0.75, 0.95); this.free = 1.6; }
  cut(target, up, dir) { this.U.copy(up); this.H.copy(dir); flatten(this.H, up); if (this.H.lengthSq() < 1e-4) perp(up, this.H); this.H.normalize(); this.init = false; this.pitch = 0; this.free = 0; }
  follow(target, up, o, dt, w) {
    const u0 = _u.copy(this.U); turnToward(this.U, up, damp(o.upRate ?? 6.5, dt)); transport(this.H, u0, this.U); flatten(this.H, this.U).normalize();
    this.free = Math.max(0, this.free - dt);
    if (o.dir && this.free <= 0) { _d.copy(o.dir); flatten(_d, this.U); if (_d.lengthSq() > 0.05) { turnToward(this.H, _d.normalize(), damp(o.turn ?? 2.2, dt)); flatten(this.H, this.U).normalize(); } this.pitch *= 1 - damp(0.8, dt); }
    this.dist = lerp(this.dist, o.dist ?? 8, damp(3, dt)); this.h = lerp(this.h, o.h ?? 3, damp(3, dt));
    const a = this.pitch, D = this.dist, hh = this.h;
    _p.copy(target).addScaledVector(this.H, -D * Math.cos(a)).addScaledVector(this.U, hh + D * Math.sin(a));
    // pull in when the world is in the way
    if (w) {
      _d.copy(_p).sub(target); const L = _d.length(); _d.divideScalar(L); let k = 1.0;
      for (let t = 1.0; t < L;) { _q.copy(target).addScaledVector(_d, t); const d = w.d(_q); if (d < 0.35) break; t += Math.max(0.3, d * 0.8); k = Math.min(1, t / L); }
      this.clear += (k - this.clear) * damp(k < this.clear ? 18 : 3, dt); _p.copy(target).addScaledVector(_d, L * this.clear);
    }
    _l.copy(target).addScaledVector(this.U, o.lookUp ?? 1.4).addScaledVector(this.H, o.ahead ?? 4); if (o.look) _l.lerp(o.look, o.lookK ?? 0.3);
    if (!this.init) { this.P.copy(_p); this.L.copy(_l); this.init = true; }
    this.P.lerp(_p, damp(o.stiff ?? 11, dt)); this.L.lerp(_l, damp(12, dt)); this.apply(dt, o.fov);
  }
  place(p, l, up, dt = 0, k = 1, fov) { if (!this.init) { this.P.copy(p); this.L.copy(l); this.U.copy(up); this.init = true; } this.P.lerp(p, k); this.L.lerp(l, k); this.U.lerp(up, k).normalize(); this.apply(dt, fov); }
  apply(dt, fov = this.base) {
    const c = this.cam; this.shake = Math.max(0, this.shake - dt * 2.4); const s = this.shake ** 2 * 0.55;
    c.position.copy(this.P); if (s > 0) c.position.add(_q.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(s));
    c.up.copy(this.U); c.lookAt(this.L); const f = c.fov + (fov - c.fov) * damp(5, dt || 0.016); if (Math.abs(f - c.fov) > 0.01) { c.fov = f; c.updateProjectionMatrix(); }
  }
}
const _u = V(), _d = V(), _p = V(), _q = V(), _l = V();
