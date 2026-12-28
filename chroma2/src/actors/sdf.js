// Little sculpting kit: soft-blended distance functions and a surface-nets
// mesher that turns them into smooth, evenly sized triangles.
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const sph = (x, y, z, cx, cy, cz, r) => { x -= cx; y -= cy; z -= cz; return Math.sqrt(x * x + y * y + z * z) - r; };
export const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => {
  x = (x - cx); y = (y - cy); z = (z - cz);
  const k0 = Math.sqrt((x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2), k1 = Math.sqrt((x / (rx * rx)) ** 2 + (y / (ry * ry)) ** 2 + (z / (rz * rz)) ** 2);
  return k1 < 1e-9 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
};
// tapered capsule from a to b ([x,y,z]) with radii ra, rb
export const cone = (x, y, z, a, b, ra, rb = ra) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  let t = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const dx = px - bx * t, dy = py - by * t, dz = pz - bz * t;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * t);
};
export const rbox = (x, y, z, cx, cy, cz, hx, hy, hz, r) => {
  const qx = Math.abs(x - cx) - hx + r, qy = Math.abs(y - cy) - hy + r, qz = Math.abs(z - cz) - hz + r;
  const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0);
  return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0) - r;
};
// ring around the y axis
export const torus = (x, y, z, cx, cy, cz, R, r) => { x -= cx; y -= cy; z -= cz; const q = Math.sqrt(x * x + z * z) - R; return Math.sqrt(q * q + y * y) - r; };

// Mesh the zero level of f inside a box. Returns { pos, nor, idx }.
export function mesh(f, min, max, cell) {
  const nx = Math.ceil((max[0] - min[0]) / cell) + 1, ny = Math.ceil((max[1] - min[1]) / cell) + 1, nz = Math.ceil((max[2] - min[2]) / cell) + 1;
  const V = new Float32Array(nx * ny * nz), sxy = nx * ny;
  // coarse pass first: whole 4-cell blocks far from the surface are filled, not evaluated
  const B = 4, reach = cell * B * 0.95;
  for (let kz = 0; kz < nz; kz += B) for (let ky = 0; ky < ny; ky += B) for (let kx = 0; kx < nx; kx += B) {
    const x1 = Math.min(nx, kx + B), y1 = Math.min(ny, ky + B), z1 = Math.min(nz, kz + B);
    const c = f(min[0] + (kx + 1.5) * cell, min[1] + (ky + 1.5) * cell, min[2] + (kz + 1.5) * cell);
    const far = Math.abs(c) > reach * 1.35;
    for (let k = kz; k < z1; k++) for (let j = ky; j < y1; j++) for (let i = kx; i < x1; i++) V[k * sxy + j * nx + i] = far ? c : f(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
  }
  const id = new Int32Array(V.length).fill(-1), pos = [], idx = [];
  const C = [0, 1, nx, nx + 1, sxy, sxy + 1, sxy + nx, sxy + nx + 1];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = k * sxy + j * nx + i;
    let m = 0;
    for (let q = 0; q < 8; q++) if (V[o + C[q]] < 0) m |= 1 << q;
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of E) {
      if (((m >> a) & 1) === ((m >> b) & 1)) continue;
      const va = V[o + C[a]], vb = V[o + C[b]], t = va / (va - vb);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++;
    }
    id[o] = pos.length / 3;
    pos.push(min[0] + (i + sx / n) * cell, min[1] + (j + sy / n) * cell, min[2] + (k + sz / n) * cell);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = k * sxy + j * nx + i, s = V[o] < 0;
    if (j && k && s !== V[o + 1] < 0) quad(id[o - nx - sxy], id[o - sxy], id[o - nx], id[o], !s);
    if (i && k && s !== V[o + nx] < 0) quad(id[o - 1 - sxy], id[o - 1], id[o - sxy], id[o], !s);
    if (i && j && s !== V[o + sxy] < 0) quad(id[o - 1 - nx], id[o - nx], id[o - 1], id[o], !s);
  }
  // settle the vertices onto the true surface and take exact normals from it
  const nor = new Float32Array(pos.length), e = cell * 0.35;
  for (let i = 0; i < pos.length; i += 3) {
    let x = pos[i], y = pos[i + 1], z = pos[i + 2], gx, gy, gz, l;
    for (let it = 0; it < 2; it++) {
      gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e);
      l = Math.hypot(gx, gy, gz) || 1;
      if (it === 0) { const d = Math.max(-cell * 0.6, Math.min(cell * 0.6, f(x, y, z))) * 0.9; x -= gx / l * d; y -= gy / l * d; z -= gz / l * d; }
    }
    pos[i] = x; pos[i + 1] = y; pos[i + 2] = z; nor[i] = gx / l; nor[i + 1] = gy / l; nor[i + 2] = gz / l;
  }
  return { pos: new Float32Array(pos), nor, idx };
}
