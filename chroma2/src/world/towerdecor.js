// Furniture and greenery for the Clash Tower, floor by floor. FIXTURES is the
// single list both the colliders and the drawn models come from.
import * as THREE from 'three';
import { Arch, FIN, festoon, ballGeo, ringGeo } from './arch.js';

const H = 8, HALF = 15, WELL = 6;
const T = 0xff7a3c, PINK = 0xff2e88, SUN = 0xffc53d, TEAL = 0x16cfa6, SKY = 0x2ec4ff, VIO = 0x8a5cff;
const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];

// kind, x, z, collider half-size, collider height, extra
export const FIXTURES = [
  ...[0, 1, 2, 3, 4].flatMap((f) => corners.map(([a, b]) => ({ f, k: 'column', x: a * 7.3, z: b * 7.3, r: 0.42, h: 7.4 }))),
  ...[0, 1, 2, 3, 4].flatMap((f) => corners.map(([a, b], i) => ({ f, k: 'tree', x: a * 13.5, z: b * 13.5, r: 0.85, h: 0.8, i: f * 4 + i }))),
  { f: 0, k: 'vend', x: 13.9, z: -5, r: 0.55, h: 2.1, ry: -Math.PI / 2, c: PINK }, { f: 0, k: 'vend', x: 13.9, z: -3.6, r: 0.55, h: 2.1, ry: -Math.PI / 2, c: SKY },
  { f: 0, k: 'low', x: 10.25, z: 8.7, r: 0.8, h: 0.45 }, { f: 0, k: 'drop', x: -10.5, z: -8.6, r: 1.15, h: 3.2 },
  { f: 1, k: 'globe', x: -10.4, z: -0.4, r: 1.3, h: 3 }, { f: 1, k: 'table', x: -9.6, z: 10.8, r: 0.62, h: 0.8, c: SKY }, { f: 1, k: 'table', x: 9.8, z: 2.6, r: 0.62, h: 0.8, c: PINK },
  { f: 2, k: 'table', x: -9.4, z: 10.6, r: 0.62, h: 0.8, c: VIO }, { f: 2, k: 'table', x: 9.4, z: -10.2, r: 0.62, h: 0.8, c: SUN }, { f: 2, k: 'table', x: -9.4, z: -10.4, r: 0.62, h: 0.8, c: TEAL },
  { f: 3, k: 'cans', x: -10.8, z: -9.4, r: 1.1, h: 1.6 }, { f: 3, k: 'cans', x: 12.4, z: 9.2, r: 1.1, h: 1.6 }, { f: 3, k: 'vend', x: -13.9, z: 3, r: 0.55, h: 2.1, ry: Math.PI / 2, c: T },
  { f: 4, k: 'rack', x: -12.8, z: 4, r: 0.8, h: 1.2 }, { f: 4, k: 'stand', x: -13.2, z: -6, rx: 1.3, rz: 3.6, h: 0.5 },
  // sky deck
  ...[[-8.4, 9.4], [8.4, -9.6], [9.8, 5.2]].map(([x, z], i) => ({ f: 5, k: 'umbrella', x, z, r: 0.62, h: 0.8, c: [PINK, SKY, SUN][i], i })),
  ...[[-13.4, -5], [-13.4, 5], [13.4, -5], [13.4, 6]].map(([x, z], i) => ({ f: 5, k: 'bed', x, z, rx: 0.8, rz: 2.6, h: 0.6, i })),
  ...[[-7.6, -7.6], [7.6, -7.6], [-7.6, 7.6], [7.6, 7.6]].map(([x, z]) => ({ f: 5, k: 'pole', x, z, r: 0.14, h: 4.8 })),
  { f: 5, k: 'bar', x: -9.6, z: 0, rx: 0.5, rz: 2.4, h: 1.1 },
];

export function fixtureColliders(solid) {
  for (const q of FIXTURES) { const rx = q.rx ?? q.r, rz = q.rz ?? q.r, y = q.f * H; solid(q.x - rx, y, q.z - rz, q.x + rx, y + q.h, q.z + rz); }
}

function lounge(A, x, y, z, ry, color) { // a modular sofa with cushions, 4 m wide
  A.at(x, y, z, ry, () => {
    A.box(4, 0.16, 1.3, 0x2b2f45, 0, 0.04, 0, FIN.metal, 0.03);
    for (let i = 0; i < 3; i++) { A.box(1.17, 0.32, 1.02, color, -1.2 + i * 1.2, 0.2, 0.12, FIN.cloth, 0.12); A.put(ballGeo(0.5, 12), color, FIN.cloth, -1.2 + i * 1.2, 0.82, -0.4, 0, 0.18, 0, [1.12, 0.78, 0.42]); }
    A.box(4, 0.75, 0.2, color, 0, 0.2, -0.56, FIN.cloth, 0.09); for (const s of [-1, 1]) A.box(0.26, 0.55, 1.26, color, s * 1.87, 0.2, 0, FIN.cloth, 0.1);
    A.put(ballGeo(0.3, 10), 0xfff4e2, FIN.cloth, -1.45, 0.72, -0.08, 0.3, 0.3, 0.5, [1, 1, 0.45]); A.put(ballGeo(0.3, 10), SUN, FIN.cloth, 1.4, 0.72, -0.05, -0.3, 0.3, 0.4, [1, 1, 0.45]);
  });
}

export function furnishTower(parent, accents, sofas = [], benches = []) {
  const A = new Arch({ chunk: 12 }), upd = [];
  for (const s of sofas) lounge(A, ...s);
  for (const [x, z, ry] of benches) A.bench(x, z, ry, { y: 5 * H });
  for (const q of FIXTURES) {
    const y = q.f * H, ac = new THREE.Color(accents[q.f]).getHex(), { x, z } = q;
    if (q.k === 'column') {
      A.cyl(0.34, 0.34, 7.5, 0xf4f0fa, x, y, z, FIN.paint, 20); A.cyl(0.46, 0.5, 0.3, 0x2b2f45, x, y, z, FIN.metal, 20); A.cyl(0.62, 0.36, 0.5, 0xf4f0fa, x, y + 7, z, FIN.paint, 20);
      for (const h of [0.42, 2.9, 3.05]) A.put(ringGeo(0.36, 0.035, 24), ac, [0.4, 0, 4.5], x, y + h, z, 0, Math.PI / 2);
    } else if (q.k === 'tree') {
      A.cyl(0.84, 0.7, 0.72, q.i % 2 ? 0x2f3452 : 0xf7efe2, x, y, z, FIN.gloss, 24); A.put(ringGeo(0.84, 0.05, 26), ac, [0.4, 0, 3], x, y + 0.72, z, 0, Math.PI / 2); A.cyl(0.78, 0.78, 0.04, 0x5b4030, x, y + 0.68, z, FIN.matte, 20);
      A.tree(x, z, { y: y + 0.7, h: 4.4, r: 1.25, seed: q.i + 3, hue: q.i % 5 === 2 ? 1 : 0 }); A.flowers(x, y + 0.74, z, 1.1, 1.1, [PINK, SUN, 0xffffff][q.i % 3], q.i, 9);
    } else if (q.k === 'vend') A.vending(x, z, q.ry, { y, color: q.c, seed: x + z });
    else if (q.k === 'low') { A.box(1.7, 0.08, 1.2, 0xfaf4ea, x, y + 0.38, z, FIN.gloss, 0.03); for (const [a, b] of corners) A.bar([x + a * 0.7, y, z + b * 0.45], [x + a * 0.62, y + 0.4, z + b * 0.4], 0.035, 0x2b2f45); A.cyl(0.14, 0.1, 0.2, TEAL, x + 0.3, y + 0.46, z, FIN.gloss, 14); A.flowers(x + 0.3, y + 0.66, z, 0.2, 0.2, PINK, 3, 6); A.box(0.42, 0.04, 0.3, SKY, x - 0.35, y + 0.46, z + 0.1, FIN.paint, 0.01, 0.3); }
    else if (q.k === 'drop') { // lobby sculpture: a frozen splash in five colours
      A.cyl(1.15, 1.3, 0.35, 0x2b2f45, x, y, z, FIN.gloss, 32); A.put(ringGeo(1.18, 0.05, 32), ac, [0.4, 0, 4], x, y + 0.35, z, 0, Math.PI / 2);
      [PINK, SUN, TEAL, SKY, VIO].forEach((c, i) => { const a = i * 1.2566, n = 9; for (let k = 0; k < n; k++) { const t = k / (n - 1), r = 0.25 + Math.sin(t * 2.3) * 0.85; A.ball(0.34 - t * 0.2, c, x + Math.cos(a + t * 1.4) * r, y + 0.5 + Math.sin(t * 1.75) * 2.6, z + Math.sin(a + t * 1.4) * r, FIN.gloss); } A.ball(0.2, c, x + Math.cos(a + 1.75) * 1.25, y + 2.75 + (i % 2) * 0.35, z + Math.sin(a + 1.75) * 1.25, FIN.gloss); });
    } else if (q.k === 'globe') { // a holographic city globe with orbiting rings
      A.cyl(0.7, 1.2, 0.5, 0x2b2f45, x, y, z, FIN.gloss, 28); A.put(ringGeo(0.95, 0.05, 32), ac, [0.4, 0, 5], x, y + 0.42, z, 0, Math.PI / 2);
      const g = new THREE.Group(); g.position.set(x, y + 2.2, z); parent.add(g); const lines = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.SphereGeometry(1.05, 18, 12)), new THREE.LineBasicMaterial({ color: new THREE.Color(ac).multiplyScalar(1.4), transparent: true, opacity: 0.5, toneMapped: false })); g.add(lines);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.98, 28, 18), new THREE.MeshStandardMaterial({ color: 0x123a66, emissive: 0x0a4a80, emissiveIntensity: 0.9, roughness: 0.25, transparent: true, opacity: 0.8 })); g.add(core);
      const rings = [1.4, 1.62].map((r, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.025, 8, 60), new THREE.MeshBasicMaterial({ color: new THREE.Color(i ? PINK : ac).multiplyScalar(1.8), toneMapped: false })); g.add(m); return m; });
      upd.push((t) => { lines.rotation.y = t * 0.25; rings.forEach((r, i) => r.rotation.set(1.2 + Math.sin(t * 0.4 + i) * 0.3, t * (0.5 + i * 0.3), 0)); });
    } else if (q.k === 'table') A.table(x, z, { y, color: q.c, umbrella: false, chairs: 3, seed: x });
    else if (q.k === 'umbrella') A.table(x, z, { y, color: q.c, chairs: 4, seed: q.i + 1 });
    else if (q.k === 'cans') [[-0.5, 0, -0.4, PINK], [0.5, 0, -0.4, SKY], [0, 0, 0.5, SUN], [0, 0.78, -0.05, TEAL]].forEach(([a, h, b, c]) => { A.cyl(0.42, 0.42, 0.74, 0xf6f3ff, x + a, y + h, z + b, FIN.metal, 22); A.cyl(0.43, 0.43, 0.34, c, x + a, y + h + 0.2, z + b, FIN.gloss, 22); A.cyl(0.37, 0.37, 0.03, c, x + a, y + h + 0.73, z + b, FIN.gloss, 20); A.put(ringGeo(0.41, 0.025, 22), 0xd8dde8, FIN.chrome, x + a, y + h + 0.74, z + b, 0, Math.PI / 2); });
    else if (q.k === 'rack') { for (const s of [-1, 1]) A.bar([x + s * 0.75, y, z], [x + s * 0.75, y + 1.2, z], 0.04, 0x2b2f45); for (let j = 0; j < 3; j++) { for (const d of [-0.12, 0.12]) A.bar([x - 0.75, y + 0.2 + j * 0.42, z + d], [x + 0.75, y + 0.2 + j * 0.42, z + d], 0.022, 0xd8dde8); for (let i = 0; i < 4; i++) A.ball(0.18, [T, SKY, PINK, SUN][(i + j) % 4], x - 0.54 + i * 0.36, y + 0.38 + j * 0.42, z, FIN.gloss); } }
    else if (q.k === 'stand') for (let j = 0; j < 3; j++) { A.box(0.85, 0.42 + j * 0.42, 7.2, j % 2 ? 0x5fd06a : 0x2f9e5a, x + 0.86 - j * 0.86, y, z, FIN.paint, 0.05); A.box(0.1, 0.05, 7.2, SUN, x + 1.26 - j * 0.86, y + 0.42 + j * 0.42, z, FIN.gloss, 0.01); }
    else if (q.k === 'bed') { A.box(1.6, 0.56, 5.2, 0xb8794c, x, y, z, FIN.matte, 0.04); A.box(1.72, 0.08, 5.32, 0xf0d8b8, x, y + 0.54, z, FIN.matte, 0.02); A.box(1.4, 0.04, 5, 0x5b4030, x, y + 0.6, z, FIN.matte, 0.01); A.tree(x, z - 1.2, { y: y + 0.6, h: 3.9, r: 1.2, seed: q.i + 40, hue: q.i % 2 ? 1 : 0 }); for (let i = 0; i < 3; i++) A.bush(x, y + 0.9, z + i * 0.9 + 0.1, 0.5, { seed: q.i * 3 + i }); A.flowers(x, y + 0.64, z + 0.7, 1.3, 3.2, [PINK, SUN, 0xffffff, VIO][q.i], q.i + 9, 24); }
    else if (q.k === 'pole') { A.cyl(0.05, 0.08, 4.8, 0x262d44, x, y, z, FIN.metal, 10); A.cyl(0.24, 0.28, 0.3, 0x262d44, x, y, z, FIN.metal, 14); A.ball(0.13, 0xe0b04a, x, y + 4.85, z, FIN.metal); }
    else if (q.k === 'bar') { // juice bar with a striped awning
      A.box(0.9, 1.0, 4.8, 0xf7efe2, x, y, z, FIN.gloss, 0.06); A.box(1.14, 0.09, 5, 0xb8794c, x, y + 1.0, z, FIN.matte, 0.03); for (let i = 0; i < 6; i++) A.box(0.03, 0.7, 0.4, [PINK, SUN][i % 2], x - 0.46, y + 0.16, z - 2 + i * 0.8, FIN.gloss, 0.01);
      for (const s of [-1, 1]) A.cyl(0.05, 0.05, 1.9, 0x262d44, x + 0.35, y + 1.05, z + s * 2.35, FIN.metal, 8); A.at(x + 0.42, y + 3.05, z, -Math.PI / 2, () => A.awning(0, 0, 5.2, { d: 1.7, drop: 0.55, a: T }));
      [TEAL, PINK, SUN, SKY].forEach((c, i) => { A.cyl(0.13, 0.1, 0.3, c, x + 0.1, y + 1.1, z - 1.5 + i * 0.5, FIN.gloss, 12); A.cyl(0.02, 0.02, 0.24, 0xffffff, x + 0.13, y + 1.34, z - 1.5 + i * 0.5, FIN.gloss, 6); }); for (let i = 0; i < 4; i++) { const sz = z - 1.8 + i * 1.2; A.cyl(0.2, 0.2, 0.08, PINK, x - 1.0, y + 0.7, sz, FIN.gloss, 16); A.cyl(0.035, 0.035, 0.7, 0xd8dde8, x - 1.0, y, sz, FIN.metal, 8); A.cyl(0.2, 0.22, 0.04, 0x2b2f45, x - 1.0, y, sz, FIN.metal, 14); }
    }
  }
  // slatted timber ceilings with a rim of light around the well
  const D = HALF - WELL, mid = (HALF + WELL) / 2;
  for (let f = 0; f < 5; f++) {
    const y = f * H + 7.28;
    for (let u = -HALF + 0.7; u < HALF - 0.3; u += 0.95) for (const s of [-1, 1]) { A.box(0.16, 0.2, D - 1.2, 0xd09a68, u, y, s * mid, FIN.matte, 0); if (Math.abs(u) < WELL - 0.2) A.box(D - 1.2, 0.2, 0.16, 0xd09a68, s * mid, y, u, FIN.matte, 0); }
  }
  // the deck: string lights around the elevator tower
  const y = 5 * H + 4.75, C = [[-7.6, -7.6], [7.6, -7.6], [7.6, 7.6], [-7.6, 7.6]], top = 5 * H + 5.2;
  festoon(parent, A, C.flatMap(([x, z], i) => [[[x, y, z], [C[(i + 1) % 4][0], y, C[(i + 1) % 4][1]], 1.1], [[x, y, z], [Math.sign(x) * 2.4, top, Math.sign(z) * 2.4], 0.6]]));
  A.build(parent);
  return { update: (t) => { for (const u of upd) u(t); } };
}
