// One body in the gravity field. Shared by matches and the open city.
import { V, clamp, damp, flatten, perp, transport, turnToward } from './util.js';
import { ABILITIES } from './teams.js';

export const R = 0.9; // hull radius: body centre rides this far above the surface

export const newInput = () => ({ wish: V(), boost: false, jump: false, jumpHeld: false, dive: false, ability: false });

export class Athlete {
  constructor(data, team, i) {
    this.data = data; this.team = team; this.i = i;
    this.pos = V(0, 1, 0); this.vel = V(); this.up = V(0, 1, 0); this.fwd = V(1, 0, 0);
    this.s = { d: 1, n: V(0, 1, 0), up: V(0, 1, 0), prim: null, cell: -1 };
    this.grounded = true; this.air = 0; this.state = 'run'; this.st = 0; this.jumpT = 0;
    this.boost = 1; this.cd = 0; this.abT = 0; this.boosting = false;
    this.contact = 0; this.stunned = 0; this.slow = 1; this.throwT = 9; this.catchT = 9; this.reach = 0;
    this.hist = []; this.histT = 0; this.safe = V(); this.path = null; this.immune = 0;
    this.inp = newInput(); this.ai = {}; this.out = false; this.celebrate = 0; this.pose = 0;
    this.topSpeed = 10.2 + data.spd * 0.043 + (data.spdBonus || 0) * 0.06;
  }
  get ability() { return this.data.ability; }
  get free() { return this.state === 'run' || this.state === 'fly'; }
  active(id) { return this.ability === id && this.abT > 0; }

  place(pos, up, fwd) {
    this.pos.copy(pos); this.up.copy(up); this.fwd.copy(flatten(fwd.clone(), up));
    if (this.fwd.lengthSq() < 1e-4) perp(up, this.fwd); else this.fwd.normalize();
    this.vel.set(0, 0, 0); this.state = 'run'; this.st = 0; this.grounded = true; this.air = 0;
    this.path = null; this.out = false; this.stunned = 0; this.contact = 0; this.hist.length = 0; this.safe.copy(pos);
    this.abT = 0; this.immune = 0; this.slow = 1; this.celebrate = 0; this.reach = 0;
  }

  knock(imp, t = 1.5) {
    this.state = 'down'; this.st = 0; this.downFor = t; this.path = null; this.abT = 0;
    this.vel.copy(imp); this.grounded = false; this.knockImp = imp.clone();
  }

  fly(path, T, end = 9) { this.flyEnd = end; this.state = 'fly'; this.path = path; this.flyT = T; this.st = 0; this.grounded = false; }

  /** Physics for one tick. `w` is the World, `emit` receives events. */
  step(w, dt, emit, opt = {}) {
    const inp = this.inp, s = this.s, g0 = this.grounded;
    this.st += dt; this.throwT += dt; this.catchT += dt;
    this.cd = Math.max(0, this.cd - dt); this.abT = Math.max(0, this.abT - dt);
    this.immune = Math.max(0, this.immune - dt); this.stunned = Math.max(0, this.stunned - dt);
    this.contact = Math.max(0, this.contact - dt * 0.5);

    if (this.state === 'fly') {
      const u = this.st / this.flyT;
      _a.copy(this.pos);
      this.path.at(u, this.pos);
      if (dt > 0) this.vel.copy(this.pos).sub(_a).multiplyScalar(1 / dt);
      w.sample(this.pos, s);
      turnToward(this.up, s.up, damp(7, dt));
      _a.copy(this.vel); flatten(_a, this.up);
      if (_a.lengthSq() > 1) turnToward(this.fwd, _a.normalize(), damp(10, dt));
      this.air += dt;
      if (u >= 1 || (u > 0.55 && s.d < R + 0.1)) { this.state = 'run'; this.path = null; const m = this.flyEnd ?? 9; if (this.vel.length() > m) this.vel.setLength(m); }
      this._fix(); this._hist(dt);
      return;
    }

    // ---- orientation follows gravity; momentum is carried around the bend
    w.sample(this.pos, s);
    _up.copy(this.up);
    turnToward(this.up, s.up, damp(this.grounded ? 15 : 8, dt));
    if (g0) transport(this.vel, _up, this.up);
    transport(this.fwd, _up, this.up); this._fix();

    // ride moving platforms
    if (g0 && s.prim && s.prim.vel.lengthSq() > 0) this.pos.addScaledVector(s.prim.vel, dt);

    const canMove = this.state === 'run' && this.stunned <= 0;
    let top = this.topSpeed * this.slow * (opt.speedMul || 1);
    this.boosting = false;
    const burn = this.active('burner');
    if (burn) top *= 1.62;
    const wl = Math.min(1, inp.wish.length());
    _w.copy(inp.wish); flatten(_w, this.up); if (_w.lengthSq() > 1e-6) _w.normalize();
    if (canMove && inp.boost && this.boost > 0.02 && wl > 0.1) {
      this.boosting = true; this.boost = Math.max(0, this.boost - dt * (g0 ? 0.34 : 0.75) * (opt.boostDrain ?? 1)); top *= 1.36;
    } else this.boost = Math.min(1, this.boost + dt * 0.2);
    if (this.active('titan')) top *= 1.1;

    const ice = opt.friction ?? (s.prim?.ice ? w.friction : (w.friction < 1 ? 0.5 : 1));
    if (g0) {
      if (canMove) {
        _t.copy(_w).multiplyScalar(top * wl);
        const rate = (wl > 0.05 ? 7.5 : 9) * ice;
        this.vel.lerp(_t, damp(rate, dt));
      } else if (this.state === 'down') this.vel.multiplyScalar(1 - damp(3.2 * ice, dt));
      else this.vel.multiplyScalar(1 - damp(1.2 * ice, dt));
    } else {
      if (canMove && wl > 0.05) {
        const along = this.vel.dot(_w);
        if (along < top) this.vel.addScaledVector(_w, Math.min((burn ? 40 : 20) * dt * wl, top - along));
      }
      if (this.boosting) { this.vel.addScaledVector(_w, 20 * dt); this.vel.addScaledVector(this.up, Math.min(21, w.gravity * 0.62) * dt); }
      this.vel.add(_t.copy(w.wind).multiplyScalar(dt));
    }

    // ---- jump
    if (canMove && inp.jump && (g0 || this.air < 0.12) && this.jumpT <= 0) {
      const J = (12.6 + (opt.jump || 0)) * (w.gravity < 20 ? 0.86 : 1);
      this.vel.addScaledVector(this.up, J - Math.min(0, this.vel.dot(this.up)));
      this.grounded = false; this.jumpT = 0.28; this.air = 0.13; emit('jump', { a: this });
    }
    this.jumpT = Math.max(0, this.jumpT - dt);

    // ---- dive
    if (canMove && inp.dive) {
      _t.copy(wl > 0.1 ? _w : this.fwd);
      const sp = Math.max(17.5, this.vel.length() + 3);
      this.vel.copy(_t).multiplyScalar(sp).addScaledVector(this.up, 4.6);
      this.fwd.copy(_t); this._fix();
      this.state = 'dive'; this.st = 0; this.grounded = false; this.jumpT = 0.12; emit('dive', { a: this });
    }

    // ---- gravity
    if (!this.grounded) {
      let g = w.gAt(s.d);
      if (inp.jumpHeld && this.vel.dot(this.up) > 0 && this.air < 0.5) g *= 0.55;
      if (this.boosting) g *= 0.6;
      this.vel.addScaledVector(s.up, -g * dt);
      const sp = this.vel.length(); if (sp > 46) this.vel.multiplyScalar(46 / sp);
    }

    this.pos.addScaledVector(this.vel, dt);
    this._collide(w, dt, emit, opt);

    // ---- facing
    if (this.state === 'run') {
      if (inp.face && inp.face.lengthSq() > 0) { _t.copy(inp.face); flatten(_t, this.up); if (_t.lengthSq() > 1e-4) turnToward(this.fwd, _t.normalize(), damp(12, dt)); }
      else if (wl > 0.1 && canMove) turnToward(this.fwd, _w, damp(this.grounded ? 14 : 6, dt));
    }
    this._fix();

    // ---- state ends
    if (this.state === 'dive' && this.st > 0.42 && this.grounded) { this.state = 'getup'; this.st = 0; }
    if (this.state === 'dive' && this.st > 2.4) { this.state = 'run'; }
    if (this.state === 'getup' && this.st > 0.42) { this.state = 'run'; this.st = 0; }
    if (this.state === 'down' && this.st > this.downFor && (this.grounded || this.st > this.downFor + 1.5)) { this.state = 'run'; this.st = 0; }
    if (this.grounded) { this.air = 0; if (s.d < R + 0.3 && !(s.prim?.type === 'grid' && s.prim.state[s.cell] === 2)) this.safe.copy(this.pos); }
    else this.air += dt;
    this._hist(dt);
  }

  _collide(w, dt, emit, opt) {
    const s = this.s, wasG = this.grounded;
    for (let k = 0; k < 3; k++) {
      w.sample(this.pos, s);
      const pen = R - s.d;
      if (pen > 0) {
        const vn = this.vel.dot(s.n);
        const p = s.prim;
        if (p && p.breakable && (this.vel.length() > 15.5 || this.active('titan') || this.state === 'down') && vn < -3.5) {
          p.active = false; p.changed = true; emit('smash', { prim: p, pos: this.pos.clone(), vel: this.vel.clone() });
          this.vel.multiplyScalar(0.72); continue;
        }
        if (p && p.hazard) { opt.onHazard?.(this, p); this.pos.addScaledVector(s.n, pen); continue; }
        this.pos.addScaledVector(s.n, pen);
        if (vn < 0) {
          const sp = this.vel.length();
          this.vel.addScaledVector(s.n, -vn);
          // running into a wall turns speed upward instead of killing it
          if (wasG && this.state === 'run') { const l = this.vel.length(); if (l > 0.5) this.vel.multiplyScalar(Math.min(sp / l, 1.35)); }
          if (!wasG && !this.grounded) emit('land', { a: this, v: -vn });
        }
        if (this.jumpT < 0.16) this.grounded = true;
      } else break;
    }
    if (this.grounded) {
      if (s.d < R + 0.75) { this.pos.addScaledVector(s.n, R - s.d); const vn = this.vel.dot(s.n); this.vel.addScaledVector(s.n, -vn); }
      else this.grounded = false;
    }
  }
  _fix() { flatten(this.fwd, this.up); if (this.fwd.lengthSq() < 1e-5) perp(this.up, this.fwd); else this.fwd.normalize(); }
  _hist(dt) {
    if ((this.histT += dt) < 0.1) return;
    this.histT = 0; this.hist.push([this.pos.clone(), this.up.clone(), this.fwd.clone()]);
    if (this.hist.length > 31) this.hist.shift();
  }

  useAbility(m) {
    const A = ABILITIES[this.ability];
    if (this.cd > 0 || !this.free || this.stunned > 0) return false;
    if (this.ability === 'rewind') {
      if (this.hist.length < 5) return false;
      const [p, u, f] = this.hist[0], from = this.pos.clone();
      this.pos.copy(p); this.up.copy(u); this.fwd.copy(f); this.vel.set(0, 0, 0); this.state = 'run'; this.path = null; this.immune = 0.35; this.hist.length = 0;
      m.emit('rewind', { a: this, from });
    } else if (this.ability === 'sling') {
      if (!m.sling || !m.sling(this)) return false;
    } else if (this.ability === 'burner') {
      const d = this.inp.wish.lengthSq() > 0.01 ? _t.copy(this.inp.wish) : _t.copy(this.fwd);
      flatten(d, this.up).normalize(); this.vel.addScaledVector(d, 9);
      if (!this.grounded) this.vel.addScaledVector(this.up, 7);
    }
    this.abT = A.dur; this.cd = A.cd;
    m.emit('ability', { a: this, id: this.ability });
    return true;
  }
}
const _a = V(), _up = V(), _w = V(), _t = V();
