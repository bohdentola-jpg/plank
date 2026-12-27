// The gravity engine. A stadium is a set of solid primitives, each a signed distance
// function. "Down" is always toward the nearest surface, so walls, ceilings, planets
// and the insides of hollow worlds are all just ground.
import { Vector3, Quaternion } from './three.js';
import { V, clamp } from './util.js';

const _l = V();
const MAXP = 160;

export class World {
  constructor(opts = {}) {
    this.prims = [];
    this.pads = [];
    this.gravity = opts.gravity ?? 34;
    this.friction = opts.friction ?? 1;     // 1 = turf, 0.1 = ice
    this.gaps = !!opts.gaps;                // are there holes that need jumping?
    this.reach = opts.reach ?? 16;          // gravity fades beyond this altitude
    this.blend = opts.blend ?? 1.1;         // how softly gravity turns in corners
    this.killDist = opts.killDist ?? 60;
    this.killY = opts.killY ?? -Infinity;
    this.wind = V();
    this.t = 0;
    this._d = new Float64Array(MAXP);
    this._g = Array.from({ length: MAXP }, () => V());
    this.tmp = this.newSample();
  }

  newSample() { return { d: 1e9, n: V(0, 1, 0), up: V(0, 1, 0), prim: null, cell: -1 }; }

  add(p) {
    p.id = this.prims.length;
    p.pos = p.pos || V();
    p.quat = p.quat || new Quaternion();
    p.inv = p.quat.clone().invert();
    p.active = p.active ?? true;
    p.vel = V();
    p.r = p.r ?? 0;
    p.look = p.look || {};
    p.home = p.pos.clone();
    if (p.type === 'box') p.bound = p.half.length();
    else if (p.type === 'rev') p.bound = Math.hypot(p.R + p.hw, p.hh);
    else if (p.type === 'grid') { p.bound = 1e9; p.state = new Uint8Array(p.nx * p.nz); p.timer = new Float32Array(p.nx * p.nz); if (p.mask) for (let i = 0; i < p.nx * p.nz; i++) if (!p.mask(i % p.nx, (i / p.nx) | 0)) p.state[i] = 3; }
    else p.bound = 1e9;
    this.prims.push(p);
    return p;
  }
  box(x, y, z, hx, hy, hz, look, extra = {}) {
    return this.add({ type: 'box', pos: V(x, y, z), half: V(hx, hy, hz), r: Math.min(0.4, hx, hy, hz), look, ...extra });
  }
  sphere(x, y, z, R, look, extra = {}) { return this.add({ type: 'sphere', pos: V(x, y, z), R, look, ...extra }); }

  /** Distance + outward gradient for one primitive. */
  dist(p, pt, grad) {
    switch (p.type) {
      case 'sphere': {
        grad.copy(pt).sub(p.pos);
        const l = grad.length() || 1e-6;
        grad.multiplyScalar(1 / l);
        return l - p.R;
      }
      case 'hollow': {
        grad.copy(pt).sub(p.pos);
        const l = grad.length();
        if (l < 1e-4) grad.set(0, 1, 0); else grad.multiplyScalar(-1 / l);
        return p.R - l;
      }
      case 'tube': { // inside of a pipe running along X
        const y = pt.y - p.pos.y, z = pt.z - p.pos.z;
        const l = Math.hypot(y, z);
        if (l < 1e-4) grad.set(0, 1, 0); else grad.set(0, -y / l, -z / l);
        return p.R - l;
      }
      case 'box': {
        _l.copy(pt).sub(p.pos).applyQuaternion(p.inv);
        const r = p.r;
        const qx = Math.abs(_l.x) - p.half.x + r, qy = Math.abs(_l.y) - p.half.y + r, qz = Math.abs(_l.z) - p.half.z + r;
        const sx = _l.x < 0 ? -1 : 1, sy = _l.y < 0 ? -1 : 1, sz = _l.z < 0 ? -1 : 1;
        let d;
        if (qx > 0 || qy > 0 || qz > 0) {
          const mx = Math.max(qx, 0), my = Math.max(qy, 0), mz = Math.max(qz, 0);
          const l = Math.sqrt(mx * mx + my * my + mz * mz) || 1e-6;
          grad.set(sx * mx / l, sy * my / l, sz * mz / l);
          d = l - r;
        } else if (qx > qy && qx > qz) { grad.set(sx, 0, 0); d = qx - r; }
        else if (qy > qz) { grad.set(0, sy, 0); d = qy - r; }
        else { grad.set(0, 0, sz); d = qz - r; }
        grad.applyQuaternion(p.quat);
        return d;
      }
      case 'rev': { // rounded rectangle revolved around local Y: discs, rings, halos
        _l.copy(pt).sub(p.pos).applyQuaternion(p.inv);
        const rho = Math.hypot(_l.x, _l.z) || 1e-6;
        const r = p.r;
        const ax = rho - p.R, qx = Math.abs(ax) - p.hw + r, qy = Math.abs(_l.y) - p.hh + r;
        const sx = ax < 0 ? -1 : 1, sy = _l.y < 0 ? -1 : 1;
        let gx, gy, d;
        if (qx > 0 || qy > 0) {
          const mx = Math.max(qx, 0), my = Math.max(qy, 0), l = Math.hypot(mx, my) || 1e-6;
          gx = sx * mx / l; gy = sy * my / l; d = l - r;
        } else if (qx > qy) { gx = sx; gy = 0; d = qx - r; } else { gx = 0; gy = sy; d = qy - r; }
        grad.set(gx * _l.x / rho, gy, gx * _l.z / rho).applyQuaternion(p.quat);
        return d;
      }
      case 'grid': {
        const lx = pt.x - p.pos.x, ly = pt.y - p.pos.y, lz = pt.z - p.pos.z;
        const c = p.cell, ox = -p.nx * c / 2, oz = -p.nz * c / 2;
        const cx = Math.floor((lx - ox) / c), cz = Math.floor((lz - oz) / c);
        let best = 1e9; p.hit = -1;
        for (let ring = 0; ring <= 3 && best > 1e8; ring++) {
          const span = ring === 0 ? 1 : ring + 1;
          for (let iz = cz - span; iz <= cz + span; iz++) {
            if (iz < 0 || iz >= p.nz) continue;
            for (let ix = cx - span; ix <= cx + span; ix++) {
              if (ix < 0 || ix >= p.nx) continue;
              const id = iz * p.nx + ix;
              if (p.state[id] >= 3) continue;
              const tx = lx - (ox + (ix + 0.5) * c), tz = lz - (oz + (iz + 0.5) * c);
              const qx = Math.abs(tx) - c / 2, qy = Math.abs(ly) - p.hh, qz = Math.abs(tz) - c / 2;
              const mx = Math.max(qx, 0), my = Math.max(qy, 0), mz = Math.max(qz, 0);
              const out = Math.sqrt(mx * mx + my * my + mz * mz);
              const d = out > 0 ? out : Math.max(qx, qy, qz);
              if (d < best) {
                best = d; p.hit = id;
                if (out > 0) grad.set(Math.sign(tx) * mx / out, Math.sign(ly) * my / out, Math.sign(tz) * mz / out);
                else grad.set(0, ly < 0 ? -1 : 1, 0);
              }
            }
          }
        }
        if (best > 1e8) {
          const dx = Math.max(Math.abs(lx) + ox, 0), dz = Math.max(Math.abs(lz) + oz, 0);
          grad.set(-lx, -ly, -lz).multiplyScalar(-1).normalize();
          return Math.hypot(dx, ly, dz) + 12;
        }
        return best;
      }
    }
    return 1e9;
  }

  /** Fill out.d (nearest distance), out.n (its normal), out.up (blended gravity up). */
  sample(pt, out = this.tmp) {
    const P = this.prims;
    let best = 1e9, bi = -1;
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      if (!p.active) { this._d[i] = 1e9; continue; }
      if (p.bound < 1e8) {
        const lo = pt.distanceTo(p.pos) - p.bound;
        if (lo > best + 6) { this._d[i] = 1e9; continue; }
      }
      const d = this._d[i] = this.dist(p, pt, this._g[i]);
      if (d < best) { best = d; bi = i; }
    }
    out.d = best;
    out.prim = bi >= 0 ? P[bi] : null;
    out.cell = out.prim && out.prim.type === 'grid' ? out.prim.hit : -1;
    if (bi < 0) return out;
    out.n.copy(this._g[bi]);
    const k = this.blend;
    _up.set(0, 0, 0);
    for (let i = 0; i < P.length; i++) {
      const e = this._d[i] - best;
      if (e < k * 5) _up.addScaledVector(this._g[i], Math.exp(-e / k));
    }
    if (_up.lengthSq() > 0.02) out.up.copy(_up).normalize();
    else out.up.copy(out.n);
    return out;
  }

  d(pt) { return this.sample(pt, _s2).d; }

  /** Gravity strength at altitude d. */
  gAt(d) { return this.gravity * clamp(1 - (d - this.reach) / this.reach, 0.12, 1); }

  /** Settle a point so it sits h above the nearest surface. */
  snap(pt, h = 0.9, it = 8) {
    for (let i = 0; i < it; i++) {
      this.sample(pt, _s2);
      pt.addScaledVector(_s2.n, h - _s2.d);
      if (Math.abs(h - _s2.d) < 0.01) break;
    }
    return pt;
  }

  /** Drop a point straight down (world Y) onto a walkable top. Returns false over a void. */
  drop(x, z, out, top = 34, bottom = -14, h = 0.9) {
    let y = top;
    for (let i = 0; i < 90 && y > bottom; i++) {
      out.set(x, y, z);
      this.sample(out, _s2);
      if (_s2.d < h + 0.04) {
        if (_s2.n.y > 0.75) return true;
        y -= 0.6; continue;
      }
      y -= Math.max(_s2.d - h, 0.05);
    }
    return false;
  }

  dead(pt, s) { return s.d > this.killDist || pt.y < this.killY; }

  step(dt, ctx) {
    this.t += dt;
    for (const p of this.prims) {
      if (!p.move) continue;
      _old.copy(p.pos);
      p.move(p, this.t, dt, ctx);
      if (dt > 0) p.vel.copy(p.pos).sub(_old).multiplyScalar(1 / dt);
      if (p.vel.lengthSq() > 5000) p.vel.set(0, 0, 0); // teleport wrap
    }
    if (this.tick) this.tick(dt, ctx);
  }

  resetBreakables() { for (const p of this.prims) if (p.breakable && !p.active) { p.active = true; p.changed = true; } }

  /** Elastic-band path from a to b that hugs around whatever is in the way.
   *  Around a planet it becomes a great-circle arc; across a hollow world it is a straight shot. */
  path(a, b, arc = 3, clear = 1.6, N = 26) {
    const pts = [], ups = [];
    for (let i = 0; i <= N; i++) pts.push(a.clone().lerp(b, i / N));
    // nudge off the exact centre line so antipodal throws pick a side
    const mid = pts[N >> 1];
    if (this.d(mid) < -2) {
      this.sample(a, _s2);
      const side = _s2.up.clone();
      for (let i = 1; i < N; i++) pts[i].addScaledVector(side, Math.sin(Math.PI * i / N) * 3);
    }
    for (let k = 0; k < 40; k++) {
      let moved = 0;
      for (let i = 1; i < N; i++) {
        this.sample(pts[i], _s2);
        const c = clear * Math.min(1, Math.min(i, N - i) / 3);
        if (_s2.d < c) { pts[i].addScaledVector(_s2.n, Math.min(c - _s2.d, 6)); moved = Math.max(moved, c - _s2.d); }
      }
      if (moved < 0.02 && k > 2) break;
      if (moved > 0.02) for (let i = 1; i < N; i++) {
        _m.copy(pts[i - 1]).add(pts[i + 1]).multiplyScalar(0.5);
        pts[i].lerp(_m, 0.5);
      }
    }
    for (let i = 0; i <= N; i++) { this.sample(pts[i], _s2); ups.push(_s2.up.clone()); }
    for (let k = 0; k < 6; k++) for (let i = 1; i < N; i++) ups[i].multiplyScalar(0.5).addScaledVector(ups[i - 1], 0.25).addScaledVector(ups[i + 1], 0.25);
    for (let i = 1; i < N; i++) {
      const t = i / N;
      pts[i].addScaledVector(ups[i], arc * 4 * t * (1 - t));
      this.sample(pts[i], _s2);
      if (_s2.d < 0.5) pts[i].addScaledVector(_s2.n, 0.5 - _s2.d);
    }
    return new Path(pts);
  }
}
const _up = V(), _old = V(), _m = V();
const _s2 = { d: 0, n: V(0, 1, 0), up: V(0, 1, 0), prim: null, cell: -1 };

export class Path {
  constructor(pts) {
    this.pts = pts;
    this.cum = [0];
    for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
    this.len = this.cum[pts.length - 1] || 0.01;
  }
  at(u, out) {
    const s = clamp(u) * this.len;
    let i = 1;
    while (i < this.cum.length - 1 && this.cum[i] < s) i++;
    const a = this.pts[i - 1], b = this.pts[i], p = this.pts[i - 2] || a, n = this.pts[i + 1] || b;
    const t = (s - this.cum[i - 1]) / ((this.cum[i] - this.cum[i - 1]) || 1), t2 = t * t, t3 = t2 * t;
    for (const k of ['x', 'y', 'z']) {
      out[k] = 0.5 * ((2 * a[k]) + (-p[k] + b[k]) * t + (2 * p[k] - 5 * a[k] + 4 * b[k] - n[k]) * t2 + (-p[k] + 3 * a[k] - 3 * b[k] + n[k]) * t3);
    }
    return out;
  }
}
