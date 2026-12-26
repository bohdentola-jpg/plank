// Static collision world: yaw-rotated boxes and ramps in a spatial hash, an
// optional heightfield, raycasts, a character mover, and a layered nav grid
// (multi-storey interiors included) with A* on top.
import { clamp, lerp } from './util.js';

const CS = 4, GN = 256, HALF = (CS * GN) / 2;
const cellOf = (v) => clamp(Math.floor((v + HALF) / CS), 0, GN - 1);

export class Phys {
  constructor() {
    this.cells = new Array(GN * GN);
    this.boxes = [];
    this.terrain = null; // { h(x,z), surf(x,z) }
    this.waterY = -1e9;
    this.stamp = 0;
    this.hit = { t: 0, nx: 0, ny: 0, nz: 0, box: null, surf: 'concrete', x: 0, y: 0, z: 0 };
  }

  // x/z centre, y = base of the box. ramp: [heightAt(-d/2), heightAt(+d/2)] above y.
  add(x, y, z, w, h, d, rot = 0, o = {}) {
    const b = {
      x, z, y0: y, y1: y + h, hx: w / 2, hz: d / 2, c: Math.cos(rot), s: Math.sin(rot), rot,
      ramp: o.ramp || null, surf: o.surf || 'concrete', glass: o.glass || null, off: false,
      tag: o.tag || null, soft: !!o.soft, noNav: !!o.noNav, stamp: 0,
    };
    const ex = Math.abs(b.c) * b.hx + Math.abs(b.s) * b.hz, ez = Math.abs(b.s) * b.hx + Math.abs(b.c) * b.hz;
    b.ex = ex; b.ez = ez;
    for (let i = cellOf(x - ex); i <= cellOf(x + ex); i++)
      for (let j = cellOf(z - ez); j <= cellOf(z + ez); j++) (this.cells[i * GN + j] ||= []).push(b);
    this.boxes.push(b);
    return b;
  }

  topAt(b, lx, lz) {
    if (!b.ramp) return b.y1;
    return b.y0 + lerp(b.ramp[0], b.ramp[1], clamp(lz / (b.hz * 2) + 0.5));
  }

  groundTerrain(x, z) { return this.terrain ? this.terrain.h(x, z) : -1e9; }

  // Visit boxes whose cells touch the circle. fn may return true to stop.
  near(x, z, r, fn) {
    const st = ++this.stamp;
    const i1 = cellOf(x + r), j1 = cellOf(z + r);
    for (let i = cellOf(x - r); i <= i1; i++) for (let j = cellOf(z - r); j <= j1; j++) {
      const c = this.cells[i * GN + j];
      if (!c) continue;
      for (let k = 0; k < c.length; k++) {
        const b = c[k];
        if (b.stamp === st || b.off) continue;
        b.stamp = st;
        if (fn(b) === true) return;
      }
    }
  }

  // Highest walkable surface under a disc whose top is <= maxY.
  ground(x, z, r, maxY, out) {
    let best = this.groundTerrain(x, z), surf = this.terrain ? this.terrain.surf(x, z) : 'concrete';
    this.near(x, z, r, (b) => {
      if (b.soft) return;
      const dx = x - b.x, dz = z - b.z;
      const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
      const cx = clamp(lx, -b.hx, b.hx), cz = clamp(lz, -b.hz, b.hz);
      if ((lx - cx) ** 2 + (lz - cz) ** 2 > r * r) return;
      const top = this.topAt(b, cx, cz);
      if (top <= maxY && top > best) { best = top; surf = b.surf; }
    });
    if (out) out.surf = surf;
    return best;
  }

  ceiling(x, z, r, minY) {
    let best = 1e9;
    this.near(x, z, r, (b) => {
      if (b.soft) return;
      const dx = x - b.x, dz = z - b.z;
      const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
      if (Math.abs(lx) > b.hx + r * 0.7 || Math.abs(lz) > b.hz + r * 0.7) return;
      if (b.y0 >= minY && b.y0 < best) best = b.y0;
    });
    return best;
  }

  // Push a vertical cylinder out of everything taller than a step.
  // Returns the strongest push normal so callers can slide / mantle.
  resolve(p, r, h, step, out) {
    let nx = 0, nz = 0, deep = 0, hitBox = null;
    for (let it = 0; it < 4; it++) {
      let moved = false;
      this.near(p.x, p.z, r, (b) => {
        if (b.soft) return;
        if (b.y0 >= p.y + h || b.y1 <= p.y + step) return;
        const dx = p.x - b.x, dz = p.z - b.z;
        const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
        const cx = clamp(lx, -b.hx, b.hx), cz = clamp(lz, -b.hz, b.hz);
        let ox = lx - cx, oz = lz - cz;
        const d2 = ox * ox + oz * oz;
        if (d2 >= r * r) return;
        if (this.topAt(b, cx, cz) <= p.y + step) return;
        let push;
        if (d2 > 1e-9) { const d = Math.sqrt(d2); ox /= d; oz /= d; push = r - d; }
        else { // centre is inside: leave through the nearest side
          const px = b.hx - Math.abs(lx), pz = b.hz - Math.abs(lz);
          if (px < pz) { ox = Math.sign(lx) || 1; oz = 0; push = px + r; } else { ox = 0; oz = Math.sign(lz) || 1; push = pz + r; }
        }
        const wx = ox * b.c + oz * b.s, wz = -ox * b.s + oz * b.c;
        p.x += wx * push; p.z += wz * push;
        if (push > deep) { deep = push; nx = wx; nz = wz; hitBox = b; }
        moved = true;
      });
      if (!moved) break;
    }
    if (out) { out.nx = nx; out.nz = nz; out.box = hitBox; }
    return deep > 0;
  }

  // opts: 1 = pass through glass, 2 = skip "soft" (foliage) blockers
  ray(ox, oy, oz, dx, dy, dz, max = 300, opts = 0) {
    const h = this.hit;
    let best = max, hb = null, nx = 0, ny = 0, nz = 0;
    const st = ++this.stamp;
    let ix = Math.floor((ox + HALF) / CS), iz = Math.floor((oz + HALF) / CS);
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const tdx = Math.abs(dx) > 1e-9 ? CS / Math.abs(dx) : 1e9, tdz = Math.abs(dz) > 1e-9 ? CS / Math.abs(dz) : 1e9;
    let tx = Math.abs(dx) > 1e-9 ? ((ix + (sx > 0 ? 1 : 0)) * CS - HALF - ox) / dx : 1e9;
    let tz = Math.abs(dz) > 1e-9 ? ((iz + (sz > 0 ? 1 : 0)) * CS - HALF - oz) / dz : 1e9;
    let t = 0;
    while (t < best && ix >= 0 && iz >= 0 && ix < GN && iz < GN) {
      const c = this.cells[ix * GN + iz];
      if (c) for (let k = 0; k < c.length; k++) {
        const b = c[k];
        if (b.stamp === st || b.off) continue;
        b.stamp = st;
        if ((opts & 1 && b.glass) || (opts & 2 && b.soft)) continue;
        const rx = ox - b.x, rz = oz - b.z;
        const lx = rx * b.c - rz * b.s, lz = rx * b.s + rz * b.c;
        const ldx = dx * b.c - dz * b.s, ldz = dx * b.s + dz * b.c;
        let t0 = 0, t1 = best, ax = -1, sg = 0;
        // x slab
        if (Math.abs(ldx) < 1e-9) { if (Math.abs(lx) > b.hx) continue; }
        else { let a = (-b.hx - lx) / ldx, e = (b.hx - lx) / ldx, s = -1; if (a > e) { const q = a; a = e; e = q; s = 1; } if (a > t0) { t0 = a; ax = 0; sg = s; } if (e < t1) t1 = e; if (t0 > t1) continue; }
        if (Math.abs(ldz) < 1e-9) { if (Math.abs(lz) > b.hz) continue; }
        else { let a = (-b.hz - lz) / ldz, e = (b.hz - lz) / ldz, s = -1; if (a > e) { const q = a; a = e; e = q; s = 1; } if (a > t0) { t0 = a; ax = 2; sg = s; } if (e < t1) t1 = e; if (t0 > t1) continue; }
        if (Math.abs(dy) < 1e-9) { if (oy < b.y0 || oy > b.y1) continue; }
        else { let a = (b.y0 - oy) / dy, e = (b.y1 - oy) / dy, s = -1; if (a > e) { const q = a; a = e; e = q; s = 1; } if (a > t0) { t0 = a; ax = 1; sg = s; } if (e < t1) t1 = e; if (t0 > t1) continue; }
        if (b.ramp) { // clip by the sloped top plane
          const m = (b.ramp[1] - b.ramp[0]) / (b.hz * 2), c0 = b.y0 + (b.ramp[0] + b.ramp[1]) / 2;
          const f0 = oy - (c0 + m * lz), fd = dy - m * ldz; // >0 outside
          if (Math.abs(fd) < 1e-9) { if (f0 > 0) continue; }
          else { const tt = -f0 / fd; if (fd < 0) { if (tt > t0) { t0 = tt; ax = 3; } } else if (tt < t1) t1 = tt; if (t0 > t1) continue; }
        }
        if (t0 <= 0 || t0 >= best) continue;
        best = t0; hb = b;
        if (ax === 1) { nx = 0; ny = sg; nz = 0; }
        else if (ax === 3) { const m = (b.ramp[1] - b.ramp[0]) / (b.hz * 2), l = Math.hypot(1, m); nx = (-m / l) * b.s; ny = 1 / l; nz = (-m / l) * b.c; }
        else { const ux = ax === 0 ? sg : 0, uz = ax === 2 ? sg : 0; nx = ux * b.c + uz * b.s; ny = 0; nz = -ux * b.s + uz * b.c; }
      }
      if (tx < tz) { t = tx; tx += tdx; ix += sx; } else { t = tz; tz += tdz; iz += sz; }
    }
    let surf = hb ? hb.surf : 'concrete';
    if (this.terrain) {
      const T = this.terrain;
      let pt = 0, f = oy - T.h(ox, oz);
      const stepLen = 1.2;
      if (f > 0) for (let s = stepLen; s < best + stepLen; s += stepLen) {
        const tt = Math.min(s, best), g = oy + dy * tt - T.h(ox + dx * tt, oz + dz * tt);
        if (g < 0) {
          let a = pt, b = tt;
          for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (oy + dy * m - T.h(ox + dx * m, oz + dz * m) < 0) b = m; else a = m; }
          best = b; hb = null;
          const x = ox + dx * b, z = oz + dz * b, e = 0.3;
          nx = T.h(x - e, z) - T.h(x + e, z); nz = T.h(x, z - e) - T.h(x, z + e); ny = 2 * e;
          const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
          surf = T.surf(x, z);
          h.t = best; h.box = null; h.nx = nx; h.ny = ny; h.nz = nz; h.surf = surf;
          h.x = ox + dx * best; h.y = oy + dy * best; h.z = oz + dz * best;
          return h;
        }
        if (tt >= best) break;
        if (dy >= 0 && g > 45) break;
        pt = tt;
      }
    }
    if (!hb) return null;
    h.t = best; h.box = hb; h.nx = nx; h.ny = ny; h.nz = nz; h.surf = surf;
    h.x = ox + dx * best; h.y = oy + dy * best; h.z = oz + dz * best;
    return h;
  }

  // Clear line between two points? Glass never blocks sight.
  los(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz);
    if (d < 0.01) return true;
    return !this.ray(ax, ay, az, dx / d, dy / d, dz / d, d - 0.05, 1);
  }
}

// ------------------------------------------------------------------ nav grid
const NC = 0.8; // cell size: doors must be >= 1.5 m, walls >= 0.25 m
export class Nav {
  constructor(phys, x0, z0, x1, z1) {
    this.phys = phys; this.x0 = x0; this.z0 = z0;
    this.nx = Math.ceil((x1 - x0) / NC); this.nz = Math.ceil((z1 - z0) / NC);
  }

  *build(home) {
    const { phys: P, nx, nz } = this;
    const start = new Int32Array(nx * nz + 1), ys = [], cols = [];
    const cand = [], R = 0.28;
    const bs = [];
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        const x = this.x0 + (i + 0.5) * NC, z = this.z0 + (j + 0.5) * NC;
        start[i * nz + j] = ys.length;
        cand.length = 0; bs.length = 0;
        const g = P.groundTerrain(x, z);
        if (g > -1e8 && g > P.waterY - 0.7) cand.push(g);
        P.near(x, z, R, (b) => {
          if (b.soft) return;
          const dx = x - b.x, dz = z - b.z;
          const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
          const cx = clamp(lx, -b.hx, b.hx), cz = clamp(lz, -b.hz, b.hz);
          if ((lx - cx) ** 2 + (lz - cz) ** 2 > R * R) return;
          const top = P.topAt(b, cx, cz);
          bs.push(b.y0, top);
          if (!b.noNav && !b.glass && Math.abs(lx) <= b.hx && Math.abs(lz) <= b.hz && top > g) cand.push(top);
        });
        cand.sort((a, b) => a - b);
        let last = -1e9;
        for (const y of cand) {
          let ok = true;
          for (let k = 0; k < bs.length; k += 2) if (bs[k] < y + 1.7 && bs[k + 1] > y + 0.5) { ok = false; break; }
          if (!ok) continue;
          if (y - last < 0.55) { ys[ys.length - 1] = last = y; continue; } // ramp toe over floor
          last = y; ys.push(y); cols.push(i * nz + j);
        }
      }
      if (i % 24 === 0) yield i / nx;
    }
    start[nx * nz] = ys.length;
    const n = ys.length;
    this.start = start; this.y = Float32Array.from(ys); this.col = Int32Array.from(cols); this.n = n;
    this.g = new Float32Array(n); this.from = new Int32Array(n); this.seen = new Int32Array(n); this.closed = new Int32Array(n); this.run = 0;
    this.comp = new Int32Array(n).fill(-1);
    // flood fill so spawns and AI targets are always on the reachable island
    let bestC = 0, bestN = 0, c = 0; const big = [];
    const stack = [], nb = [];
    for (let s = 0; s < n; s++) {
      if (this.comp[s] >= 0) continue;
      let cnt = 0; stack.push(s); this.comp[s] = c;
      while (stack.length) { const a = stack.pop(); cnt++; this.neigh(a, nb); for (const b of nb) if (this.comp[b] < 0) { this.comp[b] = c; stack.push(b); } }
      if (cnt > bestN) { bestN = cnt; bestC = c; }
      big.push(cnt > 160); c++;
    }
    this.big = big;
    if (home) { this.main = -1; const k = this.nearest(home.x, home.y, home.z, 14); if (k >= 0) bestC = this.comp[k]; }
    this.main = bestC;
    const main = [];
    for (let s = 0; s < n; s++) if (this.comp[s] === bestC) main.push(s);
    this.mainNodes = Int32Array.from(main);
    yield 1;
  }

  px(n) { return this.x0 + (Math.floor(this.col[n] / this.nz) + 0.5) * NC; }
  pz(n) { return this.z0 + ((this.col[n] % this.nz) + 0.5) * NC; }
  at(i, j, y, tol) {
    if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return -1;
    const c = i * this.nz + j;
    let best = -1, bd = tol;
    for (let k = this.start[c]; k < this.start[c + 1]; k++) { const d = Math.abs(this.y[k] - y); if (d < bd) { bd = d; best = k; } }
    return best;
  }

  neigh(n, out) {
    out.length = 0;
    const i = Math.floor(this.col[n] / this.nz), j = this.col[n] % this.nz, y = this.y[n];
    const e = this.at(i + 1, j, y, 0.72), w = this.at(i - 1, j, y, 0.72), s = this.at(i, j + 1, y, 0.72), o = this.at(i, j - 1, y, 0.72);
    if (e >= 0) out.push(e); if (w >= 0) out.push(w); if (s >= 0) out.push(s); if (o >= 0) out.push(o);
    if (e >= 0 && s >= 0) { const k = this.at(i + 1, j + 1, y, 0.9); if (k >= 0) out.push(k); }
    if (e >= 0 && o >= 0) { const k = this.at(i + 1, j - 1, y, 0.9); if (k >= 0) out.push(k); }
    if (w >= 0 && s >= 0) { const k = this.at(i - 1, j + 1, y, 0.9); if (k >= 0) out.push(k); }
    if (w >= 0 && o >= 0) { const k = this.at(i - 1, j - 1, y, 0.9); if (k >= 0) out.push(k); }
  }

  // Closest main-island node to a point.
  nearest(x, y, z, rad = 10) {
    const i0 = Math.floor((x - this.x0) / NC), j0 = Math.floor((z - this.z0) / NC);
    let best = -1, bd = 1e9;
    for (let r = 0; r <= rad; r++) {
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const a = i0 + i, b = j0 + j;
        if (a < 0 || b < 0 || a >= this.nx || b >= this.nz) continue;
        const c = a * this.nz + b;
        for (let k = this.start[c]; k < this.start[c + 1]; k++) {
          if (!this.big[this.comp[k]]) continue;
          const d = (i * i + j * j) * NC * NC + ((this.y[k] - y) * 2.2) ** 2;
          if (d < bd) { bd = d; best = k; }
        }
      }
      if (best >= 0 && bd < (r * NC) ** 2) break;
    }
    return best;
  }

  random(r = Math.random) { return this.mainNodes[Math.floor(r() * this.mainNodes.length)]; }
  randomNear(x, y, z, rMin, rMax, tries = 24) { // always on the same connected ground as the origin
    const o = this.nearest(x, y, z, 14), home = o < 0 ? this.main : this.comp[o];
    for (let t = 0; t < tries; t++) {
      const a = Math.random() * 6.283, d = lerp(rMin, rMax, Math.random());
      const k = this.nearest(x + Math.cos(a) * d, y, z + Math.sin(a) * d, 2);
      if (k >= 0 && this.comp[k] === home && Math.abs(this.y[k] - y) < 5) return k;
    }
    return o;
  }
  pos(n) { return { x: this.px(n), y: this.y[n], z: this.pz(n) }; }

  path(ax, ay, az, bx, by, bz, cap = 26000) {
    const s = this.nearest(ax, ay, az, 5), e = this.nearest(bx, by, bz, 12);
    if (s < 0 || e < 0) return null;
    const run = ++this.run, { g, from, seen, closed, y } = this;
    const ex = this.px(e), ez = this.pz(e), ey = y[e];
    const H = (n) => (Math.hypot(this.px(n) - ex, this.pz(n) - ez) + Math.abs(y[n] - ey)) * 1.25;
    const heap = [], hf = [];
    const push = (n, f) => { let i = heap.length; heap.push(n); hf.push(f); while (i) { const p = (i - 1) >> 1; if (hf[p] <= f) break; heap[i] = heap[p]; hf[i] = hf[p]; i = p; } heap[i] = n; hf[i] = f; };
    const pop = () => {
      const top = heap[0], n = heap.pop(), f = hf.pop(), len = heap.length;
      if (len) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= len) break; if (c + 1 < len && hf[c + 1] < hf[c]) c++; if (hf[c] >= f) break; heap[i] = heap[c]; hf[i] = hf[c]; i = c; } heap[i] = n; hf[i] = f; }
      return top;
    };
    g[s] = 0; seen[s] = run; from[s] = -1; push(s, H(s));
    const nb = [];
    let cnt = 0, best = s, bh = H(s);
    while (heap.length && cnt < cap) {
      const a = pop();
      if (closed[a] === run) continue;
      closed[a] = run; cnt++;
      if (a === e) { best = e; break; }
      const hh = H(a); if (hh < bh) { bh = hh; best = a; }
      this.neigh(a, nb);
      const x = this.px(a), z = this.pz(a);
      for (const b of nb) {
        if (closed[b] === run) continue;
        const c = g[a] + Math.hypot(this.px(b) - x, this.pz(b) - z) + Math.abs(y[b] - y[a]) * 0.5;
        if (seen[b] !== run || c < g[b]) { seen[b] = run; g[b] = c; from[b] = a; push(b, c + H(b)); }
      }
    }
    const pts = [];
    for (let k = best; k >= 0; k = from[k]) pts.push(k);
    pts.reverse();
    // string-pull along the grid
    const out = [];
    let i = 0;
    while (i < pts.length - 1) {
      let j = Math.min(i + 22, pts.length - 1);
      while (j > i + 1 && !this.walk(pts[i], pts[j])) j -= j - i > 6 ? 3 : 1;
      out.push(this.pos(pts[j])); i = j;
    }
    if (!out.length) out.push(this.pos(best));
    return out;
  }

  walk(a, b) {
    const ax = this.px(a), az = this.pz(a), bx = this.px(b), bz = this.pz(b);
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / (NC * 0.5));
    let y = this.y[a];
    for (let k = 1; k <= n; k++) {
      const x = lerp(ax, bx, k / n), z = lerp(az, bz, k / n);
      const c = this.at(Math.floor((x - this.x0) / NC), Math.floor((z - this.z0) / NC), y, 0.72);
      if (c < 0) return false;
      y = this.y[c];
    }
    return Math.abs(y - this.y[b]) < 0.5;
  }
}
