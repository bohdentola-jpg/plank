// Digital clay: signed-distance sculpting turned into smooth meshes with
// naive surface nets. Only blocks near the surface are evaluated.
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { x -= cx; y -= cy; z -= cz; const a = Math.sqrt(x * x / (rx * rx) + y * y / (ry * ry) + z * z / (rz * rz)), b = Math.sqrt(x * x / (rx ** 4) + y * y / (ry ** 4) + z * z / (rz ** 4)); return b < 1e-9 ? -Math.min(rx, ry, rz) : a * (a - 1) / b; };
export const sph = (x, y, z, cx, cy, cz, r) => Math.hypot(x - cx, y - cy, z - cz) - r;
// tapered capsule between two points
export function cone(x, y, z, a, b, ra, rb) { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2]; let t = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz); t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t); }
export const rbox = (x, y, z, cx, cy, cz, hx, hy, hz, r) => { const qx = Math.abs(x - cx) - hx + r, qy = Math.abs(y - cy) - hy + r, qz = Math.abs(z - cz) - hz + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; };

export function surface(f, [x0, y0, z0], [x1, y1, z1], c, relax = 1) {
  const B = 6, nx = Math.ceil((x1 - x0) / c / B) * B, ny = Math.ceil((y1 - y0) / c / B) * B, nz = Math.ceil((z1 - z0) / c / B) * B;
  const sx = nx + 1, sy = ny + 1, sz = nz + 1, id = (i, j, k) => (i * sy + j) * sz + k, D = new Float32Array(sx * sy * sz).fill(1), rad = B * c * .87 + c * 2.5;
  const live = [];
  for (let i = 0; i < nx; i += B) for (let j = 0; j < ny; j += B) for (let k = 0; k < nz; k += B) {
    const d = f(x0 + (i + B / 2) * c, y0 + (j + B / 2) * c, z0 + (k + B / 2) * c);
    if (Math.abs(d) < rad * 1.25) live.push([i, j, k]); else if (d < 0) for (let a = 0; a <= B; a++) for (let b = 0; b <= B; b++) for (let e = 0; e <= B; e++) { const q = id(i + a, j + b, k + e); if (D[q] === 1) D[q] = -1; }
  }
  for (const [i, j, k] of live) for (let a = 0; a <= B; a++) for (let b = 0; b <= B; b++) for (let e = 0; e <= B; e++) { const q = id(i + a, j + b, k + e); if (D[q] === 1 || D[q] === -1) D[q] = f(x0 + (i + a) * c, y0 + (j + b) * c, z0 + (k + e) * c); }
  const vid = new Map(), pos = [], idx = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float32Array(8);
  const done = new Uint8Array(nx * ny * nz);
  for (const [bi, bj, bk] of live) for (let i = bi; i < bi + B; i++) for (let j = bj; j < bj + B; j++) for (let k = bk; k < bk + B; k++) {
    const ci = (i * ny + j) * nz + k; if (done[ci]) continue; done[ci] = 1; let m = 0;
    for (let q = 0; q < 8; q++) { v[q] = D[id(i + (q >> 2), j + ((q >> 1) & 1), k + (q & 1))]; if (v[q] < 0) m |= 1 << q; }
    if (!m || m === 255) continue; let px = 0, py = 0, pz = 0, n = 0;
    for (const [a, b] of E) { if ((v[a] < 0) === (v[b] < 0)) continue; const t = v[a] / (v[a] - v[b]); px += (a >> 2) + ((b >> 2) - (a >> 2)) * t; py += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; pz += (a & 1) + ((b & 1) - (a & 1)) * t; n++; }
    vid.set(ci, pos.length / 3); pos.push(x0 + (i + px / n) * c, y0 + (j + py / n) * c, z0 + (k + pz / n) * c);
  }
  const cell = (i, j, k) => vid.get((i * ny + j) * nz + k);
  const quad = (a, b, d, e, s) => { if (a === undefined || b === undefined || d === undefined || e === undefined) return; if (s) idx.push(a, b, d, a, d, e); else idx.push(a, d, b, a, e, d); };
  const seen = new Uint8Array(D.length);
  for (const [bi, bj, bk] of live) for (let i = Math.max(1, bi); i <= bi + B; i++) for (let j = Math.max(1, bj); j <= bj + B; j++) for (let k = Math.max(1, bk); k <= bk + B; k++) {
    const q = id(i, j, k); if (seen[q]) continue; seen[q] = 1; const s = D[q] < 0;
    if (i < nx && (D[id(i + 1, j, k)] < 0) !== s) quad(cell(i, j - 1, k - 1), cell(i, j, k - 1), cell(i, j, k), cell(i, j - 1, k), s);
    if (j < ny && (D[id(i, j + 1, k)] < 0) !== s) quad(cell(i - 1, j, k - 1), cell(i - 1, j, k), cell(i, j, k), cell(i, j, k - 1), s);
    if (k < nz && (D[id(i, j, k + 1)] < 0) !== s) quad(cell(i - 1, j - 1, k), cell(i, j - 1, k), cell(i, j, k), cell(i - 1, j, k), s);
  }
  // project onto the true surface and take analytic normals
  const N = pos.length / 3, nor = new Float32Array(N * 3), h = c * .5;
  for (let q = 0; q < N; q++) {
    let x = pos[q * 3], y = pos[q * 3 + 1], z = pos[q * 3 + 2], gx, gy, gz, l;
    for (let it = 0; it <= relax; it++) { gx = f(x + h, y, z) - f(x - h, y, z); gy = f(x, y + h, z) - f(x, y - h, z); gz = f(x, y, z + h) - f(x, y, z - h); l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; if (it < relax) { const d = Math.max(-c, Math.min(c, f(x, y, z))) * .8; x -= gx * d; y -= gy * d; z -= gz * d; } }
    pos[q * 3] = x; pos[q * 3 + 1] = y; pos[q * 3 + 2] = z; nor[q * 3] = gx; nor[q * 3 + 1] = gy; nor[q * 3 + 2] = gz;
  }
  return { pos, nor, idx, n: N };
}
