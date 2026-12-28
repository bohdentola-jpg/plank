// Far scenery shared by the stages: city skylines with real floors and lit
// rooms, ridged mountain ranges, leafy forests and shipping-container trim.
// Visual only; nothing here collides or can be painted.
import * as THREE from 'three';
import { rng } from '../util.js';
import { Arch, cityMaterial, leafMaterial } from './arch.js';
import { instanced, std } from './stages/common.js';

const unitBox = () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);

// Towers around the arena. Each one is a stack of set-backs with roof gear.
// spots: optional [{x,z,w,d,h}] instead of the ring.
export function cityRing(group, { seed = 1, n = 60, r0 = 150, r1 = 240, y = -2, hMin = 16, hMax = 90, zK = 1, palette, lit = 0.35, night = 0, spots = null, gap = null } = {}) {
  const R = rng(seed * 97 + 5), list = [], tanks = [], legs = [], units = [], masts = [];
  const add = (x, z, w, d, h, ry) => {
    let W = w, D = d, H = h * (R() < 0.45 && h > 34 ? 0.62 : 1), top = y + H;
    list.push({ p: [x, y, z], s: [W, H, D], ry });
    while (top < y + h - 5) { W *= 0.74; D *= 0.74; const q = Math.max(6, (y + h - top) * (R() < 0.5 ? 1 : 0.55)); list.push({ p: [x, top, z], s: [W, q, D], ry }); top += q; }
    const c = Math.cos(ry), s = Math.sin(ry), at = (a, b) => [x + a * W * c + b * D * s, z - a * W * s + b * D * c], k = R();
    if (k < 0.3) { const [tx, tz] = at((R() - 0.5) * 0.5, (R() - 0.5) * 0.5); tanks.push({ p: [tx, top + 2.4, tz] }); legs.push({ p: [tx, top + 0.6, tz] }); }
    else if (k < 0.5 && h > 45) masts.push({ p: [x, top, z], s: [1, 8 + R() * 14, 1] });
    for (let i = 0; i < 3; i++) { const [ux, uz] = at((R() - 0.5) * 0.7, (R() - 0.5) * 0.7); units.push({ p: [ux, top, uz], s: [2 + R() * 3, 1 + R() * 1.6, 2 + R() * 2.4], ry }); }
  };
  if (spots) for (const q of spots) add(q.x, q.z, q.w, q.d, q.h, q.ry || 0);
  else for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832 + (R() - 0.5) * 0.06, far = R(), d = r0 + far * (r1 - r0), x = Math.cos(a) * d, z = Math.sin(a) * d * zK;
    if (gap?.(x, z)) continue;
    add(x, z, 13 + R() * 17, 13 + R() * 15, hMin + Math.pow(R(), 1.7) * (hMax - hMin) * (0.75 + far * 0.45), Math.round(R() * 4) * 0.2 - 0.4 + a);
  }
  const mat = cityMaterial({ lit, night, palette });
  instanced(group, unitBox(), mat, list, { receive: false, name: 'city' });
  const gear = std(night ? 0x3a3f5a : 0xaeb2bb, 0.8, 0.1);
  instanced(group, unitBox(), gear, units);
  instanced(group, new THREE.CylinderGeometry(1.7, 1.7, 3.0, 12), std(night ? 0x4a3a4a : 0x9a6248, 0.9, 0), tanks);
  instanced(group, new THREE.ConeGeometry(2.0, 1.3, 12), std(night ? 0x3a2f40 : 0x7a4a3a, 0.9, 0), tanks.map((t) => ({ p: [t.p[0], t.p[1] + 2.1, t.p[2]] })));
  instanced(group, new THREE.BoxGeometry(2.2, 1.4, 2.2), std(0x4a4550, 0.8, 0.2), legs);
  instanced(group, new THREE.CylinderGeometry(0.12, 0.3, 1, 6).translate(0, 0.5, 0), std(0x6a6f80, 0.6, 0.5), masts);
  return list;
}

// A ring of ridged peaks built as one height field in polar coordinates.
export function mountains(group, { seed = 1, r0 = 330, r1 = 620, h = 150, y = -6, rock = 0x74869c, dark = 0x55667e, snow = 0xf5f9ff, snowAt = 0.42, zK = 1, base = null } = {}) {
  const R = rng(seed * 41 + 3), G = 64, g = Float32Array.from({ length: G * G }, R);
  const vn = (x, z) => { const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz), at = (i, j) => g[(((j % G) + G) % G) * G + (((i % G) + G) % G)]; return (at(xi, zi) * (1 - u) + at(xi + 1, zi) * u) * (1 - v) + (at(xi, zi + 1) * (1 - u) + at(xi + 1, zi + 1) * u) * v; };
  const ridge = (x, z) => { let s = 0, a = 0.55, f = 1, w = 1; for (let o = 0; o < 5; o++) { let n = 1 - Math.abs(vn(x * f + o * 9.1, z * f + o * 4.7) * 2 - 1); n *= n * w; w = Math.min(1, n * 1.6); s += n * a; a *= 0.5; f *= 2.1; } return s; };
  const N = 288, M = 26, pos = [], col = [], ix = [], c = new THREE.Color(), cr = new THREE.Color(rock), cd = new THREE.Color(dark), cs = new THREE.Color(snow), cb = new THREE.Color(base ?? dark), H = (a, t) => { const d = r0 + (r1 - r0) * t, x = Math.cos(a) * d, z = Math.sin(a) * d; return ridge(x / 150, z / 150) * Math.pow(Math.sin(Math.min(1, t * 1.25) * 1.5708), 1.3) * h; };
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
    const a = (i / N) * 6.28319, t = j / M, d = r0 + (r1 - r0) * t, hh = H(a % 6.28319, t), e = H((a + 0.02) % 6.28319, t) - hh, k = hh / h;
    pos.push(Math.cos(a) * d, y + hh, Math.sin(a) * d * zK);
    const n = vn(i * 0.9, j * 1.7); c.copy(cb).lerp(cr, Math.min(1, k * 4)).lerp(cd, Math.min(0.8, Math.abs(e) * 0.09)); const sn = Math.min(1, Math.max(0, (k - snowAt + (n - 0.5) * 0.18 - Math.abs(e) * 0.006) * 9)); c.lerp(cs, sn); col.push(c.r, c.g, c.b);
    if (j < M && i < N) { const q = j * (N + 1) + i; ix.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(ix); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, std(0xffffff, 0.95, 0, { vertexColors: true, side: THREE.DoubleSide })); m.name = 'mountains'; group.add(m); return m;
}

// Leafy trees for a whole bank: three sculpted variants, instanced.
// spots: [{x, y, z, h (total height), s (crown radius)}]
export function forest(group, spots, { hue = 0, trunk = 0x7a5238, shadow = false } = {}) {
  const lib = new THREE.Group(), leaf = leafMaterial();
  for (let k = 0; k < 3; k++) {
    const A = new Arch(), T = new THREE.Group(); A.tree(0, 0, { h: 10, r: 2.7, seed: 11 + k * 7, hue, trunk }); A.build(T); T.updateMatrixWorld(true);
    const mine = spots.filter((_, i) => i % 3 === k); if (!mine.length) continue;
    T.traverse((o) => {
      if (!o.isMesh) return; const isLeaf = o.name === 'leaves', inst = new THREE.InstancedMesh(o.geometry, isLeaf ? leaf : o.material, mine.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), R = rng(k + 5);
      mine.forEach((t, i) => { inst.setMatrixAt(i, m.compose(p.set(t.x, t.y || 0, t.z), q.setFromAxisAngle(up, R() * 6.28), s.set(t.s / 4, t.h / 13, t.s / 4))); if (isLeaf) { const v = 0.78 + R() * 0.35; inst.setColorAt(i, c.setRGB(v * (0.92 + R() * 0.2), v, v * (0.85 + R() * 0.2))); } });
      inst.castShadow = shadow; inst.receiveShadow = false; inst.frustumCulled = false; inst.name = 'forest'; group.add(inst);
    });
  }
  return lib;
}

// Corner posts, rails and door gear on every container-shaped box of a layout.
export function containerTrim(group, entries, { color = 0x23263a } = {}) {
  const bars = [], rods = [];
  for (const e of entries) {
    if (e.opts.mat !== 'container' || e.kind !== 'box') continue;
    const [x0, y0, z0] = e.min, [x1, y1, z1] = e.max, w = x1 - x0, d = z1 - z0, h = y1 - y0, c = new THREE.Color(e.opts.color ?? 0xffffff).multiplyScalar(0.62).getHex();
    if (h < 1.6 || Math.max(w, d) < 3) continue;
    const t = 0.13, o = 0.012, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, cy = (y0 + y1) / 2;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) bars.push({ p: [sx < 0 ? x0 + t / 2 - o : x1 - t / 2 + o, cy, sz < 0 ? z0 + t / 2 - o : z1 - t / 2 + o], s: [t, h + 0.01, t], c });
    for (const yy of [y0 + t / 2, y1 - t / 2]) { for (const sz of [-1, 1]) bars.push({ p: [cx, yy, sz < 0 ? z0 + t / 2 - o : z1 - t / 2 + o], s: [w, t, t], c }); for (const sx of [-1, 1]) bars.push({ p: [sx < 0 ? x0 + t / 2 - o : x1 - t / 2 + o, yy, cz], s: [t, t, d], c }); }
    const alongZ = d > w; for (const s of [-1, 1]) for (const k of [-0.3, -0.12, 0.12, 0.3]) rods.push(alongZ ? { p: [cx + k * w, cy, s < 0 ? z0 - 0.025 : z1 + 0.025], s: [0.045, h * 0.9, 0.045] } : { p: [s < 0 ? x0 - 0.025 : x1 + 0.025, cy, cz + k * d], s: [0.045, h * 0.9, 0.045] });
  }
  const g = new THREE.BoxGeometry(1, 1, 1), a = instanced(group, g, std(0xffffff, 0.55, 0.3), bars), b = instanced(group, g, std(0xb9bfca, 0.4, 0.7), rods);
  for (const m of [a, b]) if (m) m.userData.noAudit = true;
}

// Weathered buttes: banded, fluted columns with a skirt of fallen rock.
// items: [{x, z, y, w, h, d, ry}]
export function buttes(group, items, { bands = [0xc8653c, 0xe39a62, 0xb4502f, 0xd98a52, 0xf0b880, 0xbd5a36] } = {}) {
  for (let k = 0; k < 4; k++) {
    const mine = items.filter((_, i) => i % 4 === k); if (!mine.length) continue;
    const R = rng(k * 31 + 9), A = 40, Y = 30, ph = [R() * 6, R() * 6, R() * 6], pos = [], col = [], ix = [], c = new THREE.Color(), B = bands.map((b) => new THREE.Color(b)), split = 0.66 + R() * 0.12, tier = 0.55 + R() * 0.2;
    for (let j = 0; j <= Y + 1; j++) {
      const t = Math.min(1, j / Y), up = t > split, q = up ? (t - split) / (1 - split) : t / split; let r = up ? tier * (1 - q * 0.12) : (t < 0.22 ? 1.55 - (t / 0.22) * 0.55 : 1.0 - (q - 0.33) * 0.12); r += ((j * 7) % 5 - 2) * 0.012;
      for (let i = 0; i <= A; i++) {
        const a = (i / A) * 6.28319, fl = Math.sin(a * 3 + ph[0]) * 0.09 + Math.sin(a * 7 + ph[1] + t * 1.5) * 0.05 + Math.abs(Math.sin(a * 11 + ph[2])) * 0.045, rr = j > Y ? 0 : r * (1 + fl) * 0.5;
        pos.push(Math.cos(a) * rr, t, Math.sin(a) * rr); const s = 6 + t * 11 + Math.sin(a * 2 + ph[1]) * 0.25; c.copy(B[Math.floor(s) % B.length]).lerp(B[(Math.floor(s) + 1) % B.length], Math.max(0, (s % 1) * 4 - 3)); if (j >= Y) c.lerp(new THREE.Color(0xf6cfa0), 0.6); else if (t < 0.22) c.lerp(B[2], 0.5); c.multiplyScalar(0.92 + fl * 1.2); col.push(c.r, c.g, c.b);
        if (j <= Y && i < A) { const n = j * (A + 1) + i; ix.push(n, n + A + 1, n + 1, n + 1, n + A + 1, n + A + 2); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals();
    instanced(group, g, std(0xffffff, 0.95, 0, { vertexColors: true }), mine.map((b) => ({ p: [b.x, b.y, b.z], s: [b.w, b.h, b.d], ry: b.ry })), { name: 'buttes' });
  }
}
