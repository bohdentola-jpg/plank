// Signed-distance sculpting. Every character in the game is modelled from smooth-blended
// primitives and turned into a clean mesh with surface nets; vertices are then snapped onto the
// true surface and get analytic normals, so curves stay perfectly smooth.
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
export const smax = (a, b, k) => -smin(-a, -b, k);

export const sphere = (x, y, z, r) => (px, py, pz) => Math.hypot(px - x, py - y, pz - z) - r;
export const ell = (x, y, z, rx, ry, rz) => (px, py, pz) => {
  const a = (px - x) / rx, b = (py - y) / ry, c = (pz - z) / rz;
  const k0 = Math.hypot(a, b, c), k1 = Math.hypot(a / rx, b / ry, c / rz);
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
};
export const cone = (ax, ay, az, bx, by, bz, ra, rb = ra) => {
  const dx = bx - ax, dy = by - ay, dz = bz - az, l2 = dx * dx + dy * dy + dz * dz || 1e-6;
  return (x, y, z) => {
    let t = ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - (ra + (rb - ra) * t);
  };
};
export const box = (x, y, z, hx, hy, hz, r = .03) => (px, py, pz) => {
  const a = Math.abs(px - x) - hx + r, b = Math.abs(py - y) - hy + r, c = Math.abs(pz - z) - hz + r;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r;
};
export const torus = (x, y, z, R, r, axis = 'y') => (px, py, pz) => {
  const a = px - x, b = py - y, c = pz - z;
  const [u, v, w] = axis === 'y' ? [a, c, b] : axis === 'z' ? [a, b, c] : [b, c, a];
  return Math.hypot(Math.hypot(u, v) - R, w) - r;
};
// rotate a primitive about a pivot (euler, applied X then Y then Z)
export const rot = (f, cx, cy, cz, rx, ry, rz) => {
  const sx = Math.sin(-rx), kx = Math.cos(rx), sy = Math.sin(-ry), ky = Math.cos(ry), sz = Math.sin(-rz), kz = Math.cos(rz);
  return (px, py, pz) => {
    let x = px - cx, y = py - cy, z = pz - cz, t;
    t = x * kz - y * sz; y = x * sz + y * kz; x = t;
    t = x * ky + z * sy; z = -x * sy + z * ky; x = t;
    t = y * kx - z * sx; z = y * sx + z * kx; y = t;
    return f(x + cx, y + cy, z + cz);
  };
};
export const uni = (k, ...fs) => (x, y, z) => { let d = fs[0](x, y, z); for (let i = 1; i < fs.length; i++) d = smin(d, fs[i](x, y, z), k); return d; };
export const cut = (k, f, ...gs) => (x, y, z) => { let d = f(x, y, z); for (const g of gs) d = smax(d, -g(x, y, z), k); return d; };
export const both = (k, f, g) => (x, y, z) => smax(f(x, y, z), g(x, y, z), k);
export const above = h => (x, y) => h - y;   // solid where y > h
export const below = h => (x, y) => y - h;
export const mirror = f => (x, y, z) => Math.min(f(x, y, z), f(-x, y, z));

function sample(f, b, cell) {
  const nx = Math.ceil((b[3] - b[0]) / cell) + 3, ny = Math.ceil((b[4] - b[1]) / cell) + 3, nz = Math.ceil((b[5] - b[2]) / cell) + 3;
  const ox = b[0] - cell, oy = b[1] - cell, oz = b[2] - cell, g = new Float32Array(nx * ny * nz), S = 4, half = S * cell / 2, safe = S * cell * 1.5;
  // coarse blocks first: skip everything that is far from the surface
  for (let k = 0; k < nz; k += S) for (let j = 0; j < ny; j += S) for (let i = 0; i < nx; i += S) {
    const d = f(ox + i * cell + half, oy + j * cell + half, oz + k * cell + half), far = Math.abs(d) > safe;
    for (let kk = k; kk < Math.min(k + S, nz); kk++) for (let jj = j; jj < Math.min(j + S, ny); jj++) for (let ii = i; ii < Math.min(i + S, nx); ii++)
      g[ii + nx * (jj + ny * kk)] = far ? d : f(ox + ii * cell, oy + jj * cell, oz + kk * cell);
  }
  return { g, nx, ny, nz, ox, oy, oz };
}

export function mesh(f, b, cell) {
  const { g, nx, ny, nz, ox, oy, oz } = sample(f, b, cell);
  const idx = new Int32Array(nx * ny * nz).fill(-1), P = [], N = [], I = [], e = cell * .35;
  const at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; const c = at(i, j, k);
    const v = [g[c], g[c + 1], g[c + nx], g[c + nx + 1], g[c + nx * ny], g[c + nx * ny + 1], g[c + nx * ny + nx], g[c + nx * ny + nx + 1]];
    for (let q = 0; q < 8; q++) if (v[q] < 0) m |= 1 << q;
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (let a = 0; a < 8; a++) for (let ax = 0; ax < 3; ax++) {
      const bb = a | 1 << ax; if (bb === a) continue;
      if ((v[a] < 0) === (v[bb] < 0)) continue;
      const t = v[a] / (v[a] - v[bb]);
      sx += (a & 1) + (ax === 0 ? t : 0); sy += (a >> 1 & 1) + (ax === 1 ? t : 0); sz += (a >> 2 & 1) + (ax === 2 ? t : 0); n++;
    }
    let x = ox + (i + sx / n) * cell, y = oy + (j + sy / n) * cell, z = oz + (k + sz / n) * cell, gx, gy, gz;
    for (let it = 0; it < 2; it++) {
      gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e);
      const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
      const d = Math.max(-cell * .6, Math.min(cell * .6, f(x, y, z))); x -= gx * d; y -= gy * d; z -= gz * d;
    }
    idx[c] = P.length / 3; P.push(x, y, z); N.push(gx, gy, gz);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const c = at(i, j, k), s = g[c] < 0;
    if (s !== g[c + 1] < 0) quad(idx[at(i, j - 1, k - 1)], idx[at(i, j, k - 1)], idx[c], idx[at(i, j - 1, k)], !s);
    if (s !== g[c + nx] < 0) quad(idx[at(i - 1, j, k - 1)], idx[at(i - 1, j, k)], idx[c], idx[at(i, j, k - 1)], !s);
    if (s !== g[c + nx * ny] < 0) quad(idx[at(i - 1, j - 1, k)], idx[at(i, j - 1, k)], idx[c], idx[at(i - 1, j, k)], !s);
  }
  return { P, N, I };
}

// Flat-shaded version of the same surface (crystals, paper, stone)
export function facet(f, b, cell) {
  const m = mesh(f, b, cell), P = [], N = [], I = [];
  for (let t = 0; t < m.I.length; t += 3) {
    const v = [0, 1, 2].map(q => m.I[t + q] * 3).map(o => [m.P[o], m.P[o + 1], m.P[o + 2]]);
    const [a, bb, c] = v, u = bb.map((q, i) => q - a[i]), w = c.map((q, i) => q - a[i]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1;
    for (const p of v) { I.push(P.length / 3); P.push(...p); N.push(n[0] / l, n[1] / l, n[2] / l); }
  }
  return { P, N, I };
}

// Cube-ified version (the voxel planet)
export function voxel(f, b, cell) {
  const P = [], N = [], I = [], nx = Math.ceil((b[3] - b[0]) / cell), ny = Math.ceil((b[4] - b[1]) / cell), nz = Math.ceil((b[5] - b[2]) / cell);
  const on = (i, j, k) => f(b[0] + (i + .5) * cell, b[1] + (j + .5) * cell, b[2] + (k + .5) * cell) < cell * .12;
  const D = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (let k = -1; k <= nz; k++) for (let j = -1; j <= ny; j++) for (let i = -1; i <= nx; i++) {
    if (!on(i, j, k)) continue;
    for (const d of D) {
      if (on(i + d[0], j + d[1], k + d[2])) continue;
      const u = d[0] ? [0, 1, 0] : [1, 0, 0], v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], o = P.length / 3;
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        P.push(b[0] + (i + .5 + (d[0] + u[0] * s + v[0] * t) / 2) * cell, b[1] + (j + .5 + (d[1] + u[1] * s + v[1] * t) / 2) * cell, b[2] + (k + .5 + (d[2] + u[2] * s + v[2] * t) / 2) * cell);
        N.push(...d);
      }
      I.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
  }
  return { P, N, I };
}
