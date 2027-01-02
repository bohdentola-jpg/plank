// One rigid car against a static triangle soup, plus a few moving bars.
// Fixed 240 Hz steps, no rendering code, deterministic for a given input.

import { UNIT } from './track.js';

const STEP = 1 / 240, G = 10 * UNIT, SAG = G / 192;   // SAG: how far the springs sink under the car's own weight
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export class Collider {
  constructor(P, N, cell = 5) {
    this.P = P; this.N = N; this.n = P.length / 9; this.cell = cell; this.grid = new Map(); this.stamp = new Int32Array(this.n); this.tick = 0;
    for (let t = 0; t < this.n; t++) {
      const o = t * 9, x0 = Math.min(P[o], P[o + 3], P[o + 6]), x1 = Math.max(P[o], P[o + 3], P[o + 6]), z0 = Math.min(P[o + 2], P[o + 5], P[o + 8]), z1 = Math.max(P[o + 2], P[o + 5], P[o + 8]);
      for (let i = Math.floor(x0 / cell); i <= Math.floor(x1 / cell); i++) for (let k = Math.floor(z0 / cell); k <= Math.floor(z1 / cell); k++) {
        const key = (i + 4096) * 8192 + k + 4096; let a = this.grid.get(key); if (!a) this.grid.set(key, a = []); a.push(t);
      }
    }
  }
  gather(x, y, z, r, out) {
    out.length = 0; const c = this.cell, P = this.P, T = ++this.tick;
    for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++) for (let k = Math.floor((z - r) / c); k <= Math.floor((z + r) / c); k++) {
      const a = this.grid.get((i + 4096) * 8192 + k + 4096); if (!a) continue;
      for (const t of a) {
        if (this.stamp[t] === T) continue; this.stamp[t] = T; const o = t * 9;
        if (Math.min(P[o + 1], P[o + 4], P[o + 7]) > y + r || Math.max(P[o + 1], P[o + 4], P[o + 7]) < y - r) continue;
        out.push(t);
      }
    }
    return out;
  }
  // nearest hit along a ray; normal is interpolated so curved surfaces feel smooth
  ray(list, ox, oy, oz, dx, dy, dz, max, hit) {
    const P = this.P, N = this.N; let best = max, bt = -1, bu = 0, bv = 0;
    for (let q = 0; q < list.length; q++) {
      const o = list[q] * 9, ax = P[o], ay = P[o + 1], az = P[o + 2];
      const e1x = P[o + 3] - ax, e1y = P[o + 4] - ay, e1z = P[o + 5] - az, e2x = P[o + 6] - ax, e2y = P[o + 7] - ay, e2z = P[o + 8] - az;
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
      if (det > -1e-8 && det < 1e-8) continue;
      const inv = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) * inv; if (u < -1e-4 || u > 1.0001) continue;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < -1e-4 || u + v > 1.0001) continue;
      const t = (e2x * qx + e2y * qy + e2z * qz) * inv; if (t < 0 || t >= best) continue;
      best = t; bt = o; bu = u; bv = v;
    }
    if (bt < 0) return false;
    const w = 1 - bu - bv; let nx = N[bt] * w + N[bt + 3] * bu + N[bt + 6] * bv, ny = N[bt + 1] * w + N[bt + 4] * bu + N[bt + 7] * bv, nz = N[bt + 2] * w + N[bt + 5] * bu + N[bt + 8] * bv;
    const l = Math.hypot(nx, ny, nz) * (nx * dx + ny * dy + nz * dz > 0 ? -1 : 1) || 1;
    hit.t = best; hit.nx = nx / l; hit.ny = ny / l; hit.nz = nz / l; return true;
  }
  // deepest sphere contact
  sphere(list, cx, cy, cz, r, hit) {
    const P = this.P; let bd = r * r, found = false;
    for (let q = 0; q < list.length; q++) {
      const o = list[q] * 9, ax = P[o], ay = P[o + 1], az = P[o + 2], bx = P[o + 3], by = P[o + 4], bz = P[o + 5], gx = P[o + 6], gy = P[o + 7], gz = P[o + 8];
      const abx = bx - ax, aby = by - ay, abz = bz - az, acx = gx - ax, acy = gy - ay, acz = gz - az, apx = cx - ax, apy = cy - ay, apz = cz - az;
      const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
      let x, y, z;
      if (d1 <= 0 && d2 <= 0) { x = ax; y = ay; z = az; } else {
        const bpx = cx - bx, bpy = cy - by, bpz = cz - bz, d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
        if (d3 >= 0 && d4 <= d3) { x = bx; y = by; z = bz; } else {
          const vc = d1 * d4 - d3 * d2;
          if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); x = ax + v * abx; y = ay + v * aby; z = az + v * abz; } else {
            const cpx = cx - gx, cpy = cy - gy, cpz = cz - gz, d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
            if (d6 >= 0 && d5 <= d6) { x = gx; y = gy; z = gz; } else {
              const vb = d5 * d2 - d1 * d6;
              if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); x = ax + w * acx; y = ay + w * acy; z = az + w * acz; } else {
                const va = d3 * d6 - d5 * d4;
                if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + d5 - d6); x = bx + w * (gx - bx); y = by + w * (gy - by); z = bz + w * (gz - bz); } else {
                  const de = 1 / (va + vb + vc), v = vb * de, w = vc * de; x = ax + abx * v + acx * w; y = ay + aby * v + acy * w; z = az + abz * v + acz * w;
                }
              }
            }
          }
        }
      }
      const dx = cx - x, dy = cy - y, dz = cz - z, d = dx * dx + dy * dy + dz * dz;
      if (d < bd && d > 1e-9) { bd = d; const l = Math.sqrt(d); hit.x = x; hit.y = y; hit.z = z; hit.nx = dx / l; hit.ny = dy / l; hit.nz = dz / l; hit.depth = r - l; found = true; }
    }
    return found;
  }
}

// car frame: x right, y up, -z forward, origin = centre of mass
export const REST = .58;            // centre of mass above the road at rest
const WHEELS = [[-.82, -1.32], [.82, -1.32], [-.82, 1.32], [.82, 1.32]];
const RAY_UP = .35, RAY_LEN = RAY_UP + REST + .2;
const BODY = [[-.62, -.05, -1.72], [.62, -.05, -1.72], [-.62, -.05, 1.72], [.62, -.05, 1.72], [-.66, .0, -.55], [.66, .0, -.55], [-.66, .0, .6], [.66, .0, .6], [-.42, .58, -.1], [.42, .58, -.1], [-.42, .55, .9], [.42, .55, .9]];
const BR = [.3, .3, .3, .3, .3, .3, .3, .3, .22, .22, .22, .22];
const II = [1 / 1.6, 1 / 1.7, 1 / .62];
// The shot, copied from the recording: the band takes BAND seconds to throw the car at SHOT[0] + SHOT[1] * v0 m/s, almost flat,
// and it keeps that speed until it lands. Landing scrubs it down to v0, which is what the sling level is really worth.
const BAND = .17, SHOT = [11.2 * UNIT, .77], RISE = 2.2 * UNIT, KEEP = .2, FADE = .3;
const shot = v0 => Math.max(SHOT[0] + SHOT[1] * v0, v0 * 1.03); // a very strong sling still throws as fast as it promises
export const PACE = 1.2;             // the whole drive runs this much faster than the recording
const GRASS = 9;                    // extra rolling resistance off the road
const LIFT = 5 * UNIT, DIVE = 8 * UNIT, TILT = .62, SOFT = 5;        // stick up/down in the air: float, drop, nose angle; hardest landing the springs feel

export class Car {
  constructor(track) {
    this.track = track; this.col = new Collider(track.P, track.N);
    this.p = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.v = [0, 0, 0]; this.w = [0, 0, 0];
    this.X = [1, 0, 0]; this.Y = [0, 1, 0]; this.Z = [0, 0, 1];
    this.list = []; this.hit = {}; this.caps = [];
    this.stat = { v0: 12, roll: 1.5, drag: .0006, air: 8, grip: 46 };
    this.reset();
  }
  reset(back = 0, side = 0) {
    const T = this.track; this.idx = T.indexAt(-back); const F = T.samples[this.idx];
    const k = -back - F.s;
    this.p = [0, 1, 2].map(i => [F.x, F.y, F.z][i] + F.f[i] * k + F.r[i] * side + F.u[i] * REST);
    this.setAxes(F.r, F.u, F.f.map(c => -c));
    this.v = [0, 0, 0]; this.w = [0, 0, 0]; this.t = 0; this.acc = 0; this.pull = 0; this.active = false; this.launched = false;
    this.grounded = 0; this.airT = 0; this.holes = 0; this.best = 0; this.bestT = 0; this.slowT = 0; this.over = null; this.comp = [0, 0, 0, 0]; this.spin = 0; this.steer = 0; this.tilt = 0; this.burst = 0; this.lob = false; this.landT = 0; this.tumble = false;
    this.ev = { impact: 0, scrape: 0, hit: 0, sx: 0, sy: 0, sz: 0 }; this.idx = T.indexAt(-back);
    this.below = -REST; this.lat = side; this.s = -back; this.F = F;
  }
  setAxes(X, Y, Z) {
    const m00 = X[0], m10 = X[1], m20 = X[2], m01 = Y[0], m11 = Y[1], m21 = Y[2], m02 = Z[0], m12 = Z[1], m22 = Z[2], tr = m00 + m11 + m22; let s, q;
    if (tr > 0) { s = .5 / Math.sqrt(tr + 1); q = [(m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, .25 / s]; }
    else if (m00 > m11 && m00 > m22) { s = 2 * Math.sqrt(1 + m00 - m11 - m22); q = [.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
    else if (m11 > m22) { s = 2 * Math.sqrt(1 + m11 - m00 - m22); q = [(m01 + m10) / s, .25 * s, (m12 + m21) / s, (m02 - m20) / s]; }
    else { s = 2 * Math.sqrt(1 + m22 - m00 - m11); q = [(m02 + m20) / s, (m12 + m21) / s, .25 * s, (m10 - m01) / s]; }
    this.q = q; this.axes();
  }
  axes() {
    const [x, y, z, w] = this.q;
    this.X = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)];
    this.Y = [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)];
    this.Z = [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)];
  }
  // Let go of the slingshot.
  launch(pull, power, aim = 0) {
    this.active = true; this.bestT = this.t; this.pull = pull; this.v0 = this.stat.v0 * power; this.pushed = 0; this.bandT = 0;
    const F = this.track.samples[this.idx]; this.dir = F.f.map((c, i) => c * Math.cos(aim) + F.r[i] * Math.sin(aim)); this.rise = RISE * power;
    const Q = this.track.samples[this.track.indexAt(0)]; this.out = this.safeShot(shot(this.stat.v0) * power, Q.y, this.rise, 0);
  }
  whip(dt) { // on the band: shoots along the deck and lifts a touch at the posts
    this.bandT = Math.min(BAND, this.bandT + dt); const u = this.bandT / BAND, L = this.pull, m1 = this.out * BAND / L, a = Math.atan2(this.rise, this.out) * u * u * u, d = this.dir, was = this.pushed;
    this.pushed = L * ((u * u * u - 2 * u * u + u) * .7 + u * u * (3 - 2 * u) + (u * u * u - u * u) * m1);
    const go = this.pushed - was, c = Math.cos(a), f = [d[0] * c, Math.sin(a), d[2] * c], h = Math.hypot(d[0], d[2]) || 1, r = [-d[2] / h, 0, d[0] / h];
    this.setAxes(r, [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], f.map(q => -q));
    for (let i = 0; i < 3; i++) { this.v[i] = f[i] * go / dt; this.p[i] += f[i] * go; }
    this.spin = go / dt / .36; this.grounded = 0;
    if (u >= 1) { this.launched = this.lob = true; this.lobT = 0; this.v = [d[0] * this.out, this.rise, d[2] * this.out]; this.w = [0, 0, 0]; }
  }
  // Ground speed that brings a falling car down on road, not in a hole: hv itself, or the nearest speed that works.
  safeShot(hv, y, vy, s) {
    const S = this.track.samples, end = S.length - 1, ROOM = 4 * UNIT, EDGE = 3.6 * UNIT; let j = this.track.indexAt(s);
    for (; j < end; j++) { const t = (S[j].s - s) / hv; if (t > 0 && y + vy * t - G / 2 * t * t <= S[j].y) break; }
    const at = S[j].s; let a = j, b = j; // first hole within ROOM of the landing
    while (b < end && S[b].solid && S[b].s < at + EDGE) b++; while (a > 0 && S[a].solid && S[a].s > at - ROOM) a--;
    if (S[a].solid && S[b].solid) return hv;
    let q = S[b].solid ? a : b, r = q; while (q > 0 && !S[q].solid) q--; while (r < end && !S[r].solid) r++; // solid ground either side of it
    const lo = S[q].s - EDGE - .1, hi = S[r].s + ROOM + .1, go = at < lo + (hi - lo) * .35 ? lo : hi, F = S[this.track.indexAt(go)]; // when in doubt, over the hole
    return go > s + 1 ? (go - s) * G / (vy + Math.sqrt(Math.max(0, vy * vy + 2 * G * (y - F.y)))) : hv;
  }
  get speed() { return Math.hypot(...this.v); }
  get kmh() { return this.speed * 3.6 * PACE / UNIT; } // what the dial shows
  get dist() { return clamp(this.best, 0, this.track.length) / UNIT; }

  impulse(rx, ry, rz, jx, jy, jz) {
    const v = this.v, w = this.w, X = this.X, Y = this.Y, Z = this.Z;
    v[0] += jx; v[1] += jy; v[2] += jz;
    const tx = ry * jz - rz * jy, ty = rz * jx - rx * jz, tz = rx * jy - ry * jx;
    const a = (tx * X[0] + ty * X[1] + tz * X[2]) * II[0], b = (tx * Y[0] + ty * Y[1] + tz * Y[2]) * II[1], c = (tx * Z[0] + ty * Z[1] + tz * Z[2]) * II[2];
    w[0] += X[0] * a + Y[0] * b + Z[0] * c; w[1] += X[1] * a + Y[1] * b + Z[1] * c; w[2] += X[2] * a + Y[2] * b + Z[2] * c;
  }
  invMass(rx, ry, rz, nx, ny, nz) {
    const X = this.X, Y = this.Y, Z = this.Z, tx = ry * nz - rz * ny, ty = rz * nx - rx * nz, tz = rx * ny - ry * nx;
    const a = tx * X[0] + ty * X[1] + tz * X[2], b = tx * Y[0] + ty * Y[1] + tz * Y[2], c = tx * Z[0] + ty * Z[1] + tz * Z[2];
    return 1 + a * a * II[0] + b * b * II[1] + c * c * II[2];
  }

  step(dt, input) {
    const e = this.ev; e.impact = e.scrape = e.hit = e.land = 0;
    if (!this.active) { this.t += dt; return; }
    this.acc += Math.min(dt, .1) * PACE;
    const p = this.p;
    if (this.acc >= STEP) this.col.gather(p[0], p[1], p[2], 3 + this.speed * .05 + 1, this.list);
    let n = 0;
    while (this.acc >= STEP) {
      if (n && n % 8 === 0) this.col.gather(p[0], p[1], p[2], 3 + this.speed * .05 + 1, this.list);
      this.acc -= STEP; this.sub(STEP, input); n++;
    }
  }

  sub(dt, input) {
    const { p, v, w, q, track, stat, ev } = this, X = this.X, Y = this.Y, Z = this.Z, hit = this.hit;
    this.t += dt;
    if (!this.launched) { this.whip(dt); this.idx = track.nearest(p[0], p[1], p[2], this.idx); this.F = track.samples[this.idx]; this.s = this.F.s; this.below = this.F.y - p[1]; return; }
    if (this.burst > .05) { const d = Math.min(this.burst, this.scrub * dt / FADE), h = this.speed, k = h > d ? 1 - d / h : 0; this.burst -= d; v[0] *= k; v[1] *= k; v[2] *= k; }
    v[1] -= G * dt;
    const sp = Math.hypot(v[0], v[1], v[2]);

    // where are we on the course
    if ((this.n = (this.n | 0) + 1) % 4 === 0) this.idx = track.nearest(p[0], p[1], p[2], this.idx, this.lob ? 0 : .35); const F = track.samples[this.idx];
    const along = ((p[0] - F.x) * F.f[0] + (p[2] - F.z) * F.f[2]) / Math.hypot(F.f[0], F.f[2]), s = F.s + clamp(along, -1, 1);
    this.lat = (p[0] - F.x) * F.r[0] + (p[1] - F.y) * F.r[1] + (p[2] - F.z) * F.r[2]; this.s = s; this.F = F;
    this.below = F.y - p[1];

    // wheels ------------------------------------------------------------
    let g = 0, nx = 0, ny = 0, nz = 0, front = 0;
    if (this.lob) this.lobT += dt; // the first moment off the band is always flight, even though the deck is right there
    if (!this.lob || this.lobT > .3) for (let i = 0; i < 4; i++) {
      const lx = WHEELS[i][0], lz = WHEELS[i][1];
      const ox = X[0] * lx + Z[0] * lz + Y[0] * RAY_UP, oy = X[1] * lx + Z[1] * lz + Y[1] * RAY_UP, oz = X[2] * lx + Z[2] * lz + Y[2] * RAY_UP;
      if (!this.col.ray(this.list, p[0] + ox, p[1] + oy, p[2] + oz, -Y[0], -Y[1], -Y[2], RAY_LEN, hit)) { this.comp[i] += (-.16 - this.comp[i]) * .05; continue; }
      const up = hit.nx * Y[0] + hit.ny * Y[1] + hit.nz * Y[2]; if (up < .35) continue;
      const c = RAY_LEN - .2 - hit.t + SAG, rx = ox - Y[0] * hit.t, ry = oy - Y[1] * hit.t, rz = oz - Y[2] * hit.t;
      this.comp[i] = clamp(c - SAG, -.16, .22);
      if (c < 0) continue;
      const vn = (v[0] + w[1] * rz - w[2] * ry) * hit.nx + (v[1] + w[2] * rx - w[0] * rz) * hit.ny + (v[2] + w[0] * ry - w[1] * rx) * hit.nz;
      if (-vn > 5 && this.airT > .15) { ev.land = Math.max(ev.land, -vn); }
      const f = Math.max(0, 48 * c + (c > .24 ? 170 * (c - .24) : 0) - (vn < 0 ? 4.2 : 3.2) * vn) * dt;
      this.impulse(rx, ry, rz, hit.nx * f, hit.ny * f, hit.nz * f);
      g++; if (i < 2) front++; nx += hit.nx; ny += hit.ny; nz += hit.nz;
    }
    this.grounded = g;
    const won = this.over === 'win', raw = won ? 0 : clamp(input.x || 0, -1, 1), sx = Math.sign(raw) * Math.pow(Math.abs(raw), 1.35), sy = clamp(input.y || 0, -1, 1); this.steer += (sx - this.steer) * Math.min(1, dt * 14); const st = this.steer;
    const ty = g >= 2 || won ? 0 : Math.sign(sy) * clamp((Math.abs(sy) - .15) / .8, 0, 1); this.tilt += (ty - this.tilt) * Math.min(1, dt * 12); const tl = this.tilt; // + = stick down = nose up

    if (g >= 2) {
      const l0 = Math.hypot(nx, ny, nz) || 1, vn = (v[0] * nx + v[1] * ny + v[2] * nz) / l0; // long-travel springs: a hard drop ends in a squat, not a tumble
      if (this.airT > .15 && vn < -SOFT) { const k = (-SOFT - vn) / l0; v[0] += nx * k; v[1] += ny * k; v[2] += nz * k; w[0] *= .4; w[1] *= .4; w[2] *= .4; }
      if (!front || this.landT > 0) { this.landT -= dt; const k = X[0] * w[0] + X[1] * w[1] + X[2] * w[2], q = k * Math.min(1, dt * 14); w[0] -= X[0] * q; w[1] -= X[1] * q; w[2] -= X[2] * q; } // no pitching over an edge or after a big landing
      this.airT = 0; this.holes = 0; if (this.lob) { // touchdown: most of the extra goes at once, the rest while the tyres bite
        this.lob = false; this.landT = .4; const h = this.speed, x = Math.max(0, h - this.v0), k = (this.v0 + x * KEEP) / h; if (x) { v[0] *= k; v[1] *= k; v[2] *= k; } this.burst = this.scrub = x * KEEP;
      } else if (s < track.openS && sp > this.v0 && !(this.burst > .05)) { const k = Math.max(this.v0, sp - 50 * dt) / sp; v[0] *= k; v[1] *= k; v[2] *= k; } // a weak shot rolls down the first drop but gains nothing from it
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      // forward/right in the road plane
      let d = -(Z[0] * nx + Z[1] * ny + Z[2] * nz), fx = -Z[0] - nx * d, fy = -Z[1] - ny * d, fz = -Z[2] - nz * d, fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
      const rx = fy * nz - fz * ny, ry = fz * nx - fx * nz, rz = fx * ny - fy * nx;
      const vf = v[0] * fx + v[1] * fy + v[2] * fz, vr = v[0] * rx + v[1] * ry + v[2] * rz, back = vf < -.5 ? -1 : 1;
      // steering: yaw rate, limited by a comfortable cornering force
      const err = Math.asin(clamp(F.f[0] * rx + F.f[1] * ry + F.f[2] * rz, -1, 1)); // + = track goes right of our nose
      const N = track.samples[Math.min(track.samples.length - 1, this.idx + 8)], curve = Math.abs(N.f[0] * F.f[2] - N.f[2] * F.f[0]) / Math.max(1, N.s - F.s); // a car too fast for a bend still gets round it
      const want = (st * Math.min(1.9, Math.max(stat.grip / Math.max(6, Math.abs(vf)), 2 * curve * Math.abs(vf))) * clamp(Math.abs(vf) / 4, 0, 1) + (1 - Math.abs(st) * .85) * clamp(err * 2, -.55, .55)) * -1 * back;
      const wn = w[0] * nx + w[1] * ny + w[2] * nz, k = (want - wn) * Math.min(1, dt * 13); w[0] += nx * k; w[1] += ny * k; w[2] += nz * k;
      // tyres turn sideways motion into forward motion
      const keep = vr * Math.min(1, dt * 7.5), before = Math.hypot(vf, vr), after = Math.hypot(vf, vr - keep);
      v[0] -= rx * keep; v[1] -= ry * keep; v[2] -= rz * keep;
      const gain = Math.sign(vf) * (before - after) * .9; v[0] += fx * gain; v[1] += fy * gain; v[2] += fz * gain;
      // the only thing slowing us down: rolling resistance
      const dec = Math.min((won ? 30 : stat.roll + (this.off ? GRASS : 0)) * (this.launched ? 1 : 0) * dt, Math.abs(vf)) * Math.sign(vf); v[0] -= fx * dec; v[1] -= fy * dec; v[2] -= fz * dec;
      if (!front && vf < 3 && !won) { v[0] += fx * 5 * dt; v[2] += fz * 5 * dt; } // nose over the edge: tip, don't balance
      this.off = !!track.land && Math.abs(this.lat) > F.w / 2 + 1;
      if (this.off && Math.abs(this.lat) > 13) { const k = -Math.sign(this.lat) * (10 + (Math.abs(this.lat) - 13) * 2.4) * dt; v[0] += F.r[0] * k; v[2] += F.r[2] * k; } // the hills lead you back to the road, more and more
      // curbs nudge you back on, they don't stop you
      const edge = Math.abs(this.lat) - (F.w / 2 - .6); if (edge > 0 && edge < 2.2 && F.solid) { const k = -Math.sign(this.lat) * Math.min(1, edge) * 19 * dt; v[0] += F.r[0] * k; v[2] += F.r[2] * k; }
      // a little downforce so crests don't launch you by accident
      const df = Math.min(15, sp * sp * .0063) * dt; v[0] -= nx * df; v[1] -= ny * df; v[2] -= nz * df;
      w[0] *= 1 - dt * .6; w[1] *= 1 - dt * .6; w[2] *= 1 - dt * .6;
      this.spin = vf / .36;
    } else {
      this.airT += dt;
      // air control: drift sideways, lean into it, nose follows the flight path
      const side = v[0] * F.r[0] + v[2] * F.r[2], a = st * stat.air * (this.lob ? .55 : 1);
      if (this.launched && side * st < 20) { v[0] += F.r[0] * a * dt; v[2] += F.r[2] * a * dt; }
      if (this.launched) { // a light breeze towards the track ahead, so a clean jump mostly lands
        const A = track.samples[Math.min(track.samples.length - 1, this.idx + Math.round(sp * .5))], off = (A.x - p[0]) * F.r[0] + (A.z - p[2]) * F.r[2] - side * .5;
        const b = clamp(off * 1.2, -7, 7) * (1 - Math.abs(st) * .7) * dt; v[0] += F.r[0] * b; v[2] += F.r[2] * b;
      }
      if (!F.solid) { if (!(this.holes & 1)) this.holes++; } else if (this.holes & 1) this.holes++; // 2 = flew on over the landing
      if (!F.solid && !this.lob && !this.tumble && (this.n & 3) === 0) { // just about to clip the far edge: help the car over it. Much more so if it was so fast that it flew clean over the landing and into the next hole
        const far = this.holes > 2;
        let b = this.idx; const S = track.samples; while (b < S.length - 1 && !S[b].solid && b < this.idx + (far ? 60 : 12)) b++; const h = Math.hypot(v[0], v[2]), t = (S[b].s - s) / h;
        if (S[b].solid && h > 12 && t > .01) { const miss = S[b].y + REST + .12 - (p[1] + v[1] * t - G / 2 * t * t); if (miss > 0 && miss < (far ? 5 : 1.1)) v[1] += Math.min(miss / t, 200 * dt); }
      }
      // nose up floats on the air and costs a little speed, nose down drops
      v[1] += (tl > 0 ? tl * LIFT * clamp(Math.hypot(v[0], v[2]) / 17, 0, 1) * clamp(1.7 - this.airT * .5, .2, 1) : tl * DIVE) * (this.lob ? .3 : 1) * dt;
      if (this.lob && this.n % 16 === 0 && p[1] > F.y) { const h = Math.hypot(v[0], v[2]), d = clamp(this.safeShot(h, p[1] - REST, v[1], s) - h, -1.8, 1.8), k = (h + d) / h; v[0] *= k; v[2] *= k; } // floating or diving moves the landing, never into the first hole
      if (tl > 0) { const k = 1 - tl * .03 * dt; v[0] *= k; v[2] *= k; }
      const hv = Math.hypot(v[0], v[2]);
      if (this.below > 1.4 && !this.tumble && v[1] < -3) { this.tumble = true; const d = this.lat > 0 ? 1 : -1; for (let i = 0; i < 3; i++) w[i] += -X[i] * .9 - Z[i] * 1.3 * d; } // missed it: no more control, just fall
      if (hv > 2 && this.airT > .08 && !this.tumble) {
        const S = track.samples, A = S[Math.min(S.length - 1, this.idx + Math.round(hv * .45))];
        let hx = v[0] / hv, hz = v[2] / hv; const yw = st * .38, cy = Math.cos(yw), sny = Math.sin(yw); [hx, hz] = [hx * cy - hz * sny, hz * cy + hx * sny];
        const path = Math.atan2(v[1], hv), pt = clamp((this.lob ? F.pitch + (path * .95 - F.pitch) * clamp((-this.below + v[1] * .2 - .7) / 3, 0, 1) : Math.max(A.pitch * .8, path * .8)) + (this.lob && tl > 0 ? tl * (.45 - path) : tl * TILT) * clamp((-this.below + v[1] * .16 - .7) / 1.2, 0, 1), -.95, .95), // levels out just before touching down
          cp = Math.cos(pt), fx = hx * cp, fy = Math.sin(pt), fz = hz * cp;
        let rx = -hz, ry = 0, rz = hx; const ro = st * .5, cr = Math.cos(ro), sr = Math.sin(ro); // lean
        const ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx, Rx = rx * cr - ux * sr, Ry = ry * cr - uy * sr, Rz = rz * cr - uz * sr;
        const Ux = Ry * fz - Rz * fy, Uy = Rz * fx - Rx * fz, Uz = Rx * fy - Ry * fx;
        // torque towards the wanted attitude
        const ex = (X[1] * Rz - X[2] * Ry + Y[1] * Uz - Y[2] * Uy - Z[1] * fz + Z[2] * fy) * .5, ey = (X[2] * Rx - X[0] * Rz + Y[2] * Ux - Y[0] * Uz - Z[2] * fx + Z[0] * fz) * .5, ez = (X[0] * Ry - X[1] * Rx + Y[0] * Uy - Y[1] * Ux - Z[0] * fy + Z[1] * fx) * .5;
        const kp = 42 * dt, kd = 8.5 * dt; w[0] += ex * kp - w[0] * kd; w[1] += ey * kp - w[1] * kd; w[2] += ez * kp - w[2] * kd;
      }
      this.spin *= 1 - dt * .15;
    }
    // air drag
    const dr = this.lob ? 1 : 1 - Math.min(.5, stat.drag * sp * dt); v[0] *= dr; v[1] *= dr; v[2] *= dr;

    // bodywork ------------------------------------------------------------
    for (let i = 0; i < BODY.length; i++) {
      const b = BODY[i], rx = X[0] * b[0] + Y[0] * b[1] + Z[0] * b[2], ry = X[1] * b[0] + Y[1] * b[1] + Z[1] * b[2], rz = X[2] * b[0] + Y[2] * b[1] + Z[2] * b[2];
      if (!this.col.sphere(this.list, p[0] + rx, p[1] + ry, p[2] + rz, BR[i], hit)) continue;
      const n0 = hit.nx, n1 = hit.ny, n2 = hit.nz, cx = hit.x - p[0], cy = hit.y - p[1], cz = hit.z - p[2];
      const ux = v[0] + w[1] * cz - w[2] * cy, uy = v[1] + w[2] * cx - w[0] * cz, uz = v[2] + w[0] * cy - w[1] * cx, vn = ux * n0 + uy * n1 + uz * n2;
      const push = Math.max(0, hit.depth - .01) * .35; p[0] += n0 * push; p[1] += n1 * push; p[2] += n2 * push;
      if (vn >= 0) continue;
      const j = -(1 + (vn < -2 ? .22 : 0)) * vn / this.invMass(cx, cy, cz, n0, n1, n2); this.impulse(cx, cy, cz, n0 * j, n1 * j, n2 * j);
      const tx = ux - n0 * vn, ty = uy - n1 * vn, tz = uz - n2 * vn, tl = Math.hypot(tx, ty, tz);
      if (tl > .01) { const jt = Math.min(.16 * j, tl / this.invMass(cx, cy, cz, tx / tl, ty / tl, tz / tl)); this.impulse(cx, cy, cz, -tx / tl * jt, -ty / tl * jt, -tz / tl * jt); }
      if (-vn > ev.impact) ev.impact = -vn; if (tl > ev.scrape) { ev.scrape = tl; ev.sx = hit.x; ev.sy = hit.y; ev.sz = hit.z; }
    }

    // moving bars -----------------------------------------------------------
    for (const o of track.obstacles) {
      if (Math.abs(o.s - s) > 16) continue;
      if (o.cool > this.t) continue;
      for (const c of track.capsules(o, this.t, this.caps)) {
        let done = false;
        for (let i = 0; i < BODY.length && !done; i += 1) {
          const b = BODY[i], x = p[0] + X[0] * b[0] + Y[0] * b[1] + Z[0] * b[2], y = p[1] + X[1] * b[0] + Y[1] * b[1] + Z[1] * b[2], z = p[2] + X[2] * b[0] + Y[2] * b[1] + Z[2] * b[2];
          const dx = c[3] - c[0], dy = c[4] - c[1], dz = c[5] - c[2], h = clamp(((x - c[0]) * dx + (y - c[1]) * dy + (z - c[2]) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
          const ex = x - c[0] - dx * h, ey = y - c[1] - dy * h, ez = z - c[2] - dz * h, r = c[6] + BR[i];
          if (ex * ex + ey * ey + ez * ez > r * r) continue;
          // arcade hit: lose a chunk of speed, get shoved the way the bar moves, never a dead stop
          const sg = Math.sign(c[8]) || 1, sv = track.bump, shove = 1.8 + 13.5 * (1 - sv); v[0] = v[0] * sv + c[7][0] * sg * shove; v[2] = v[2] * sv + c[7][2] * sg * shove; v[1] = Math.max(v[1] * sv, 0) + 4.2;
          const sd = this.lat > 0 ? 1 : -1; w[0] += F.f[0] * 1.6 * sd; w[1] += sg * 1.5; w[2] += F.f[2] * 1.6 * sd;
          o.cool = this.t + .9; o.kick = this.t; ev.hit = sp; ev.sx = x - ex; ev.sy = y - ey; ev.sz = z - ez; done = true;
        }
        if (done) break;
      }
    }

    // integrate -----------------------------------------------------------------
    const wl = Math.hypot(w[0], w[1], w[2]); if (wl > 14) { const k = 14 / wl; w[0] *= k; w[1] *= k; w[2] *= k; }
    p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt;
    const h = dt * .5, [a, b, c, d] = q;
    q[0] += h * (w[0] * d + w[1] * c - w[2] * b); q[1] += h * (w[1] * d + w[2] * a - w[0] * c); q[2] += h * (w[2] * d + w[0] * b - w[1] * a); q[3] += h * (-w[0] * a - w[1] * b - w[2] * c);
    const ql = Math.hypot(q[0], q[1], q[2], q[3]); q[0] /= ql; q[1] /= ql; q[2] /= ql; q[3] /= ql; this.axes();

    // scoring and run end ---------------------------------------------------
    if (this.below < 7 && Math.abs(this.lat) < 30 && s > this.best) { if (s > this.best + .6) this.bestT = this.t; if (s > this.best + .6 || s > track.finishS) this.best = s; }
    if (!this.over && this.launched) {
      this.slowT = sp < 1.2 ? this.slowT + dt : 0;
      if (s >= track.finishS && this.below < 3) this.over = 'win';
      else if (this.below > 8.5 || Math.abs(this.lat) > 60) this.over = 'fell';
      else if (this.slowT > .45 || this.t - this.bestT > 2.6) this.over = 'stopped';
    }
  }
}
