// Scenery for the maps whose road lies on the ground: colours the land, fills the rivers, plants the trees.
import * as THREE from 'three';
import { ss, noise, fbm } from './noise.js';
import { edge } from './land.js';

const col = h => new THREE.Color(h);
const LOOK = { // ground: light, lighter, darker, steep slopes, river banks, beside the road
  hills: { c: [0x86d048, 0xaee35c, 0x5fb63c, 0xa58b5c, 0xe9d99c, 0xb9c46a], dot: '#4f9f33' },
  forest: { c: [0xa9b643, 0xd2b649, 0x8a9a38, 0x94714a, 0xd9c48a, 0xc0a65a], dot: '#8a6a25' },
  desert: { c: [0xeeb06a, 0xf6c988, 0xdb9350, 0xb9633a, 0xe3a566, 0xe2b37c], dot: '#c47f43' },
  blossom: { c: [0x8fd468, 0xbbe57f, 0x67bf52, 0xa98f72, 0xeedfbe, 0xd9d39a], dot: '#58a845' },
  snow: { c: [0xf6fbff, 0xe6f1fb, 0xc8dbee, 0x8fa5be, 0xd5e6f2, 0xdfe9f4], dot: '#c3d8ec' },
};

export function country({ theme, T, track, G, R, inst, merge, many, mat, texture }) {
  const land = track.land, look = LOOK[theme], P = look.c.map(col), line = land.line, n = land.pos.length / 3;

  // ---- the ground itself
  const cl = new Float32Array(n * 3), uv = new Float32Array(n * 2), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const x = land.pos[i * 3], y = land.pos[i * 3 + 1], z = land.pos[i * 3 + 2], up = land.nor[i * 3 + 1], a = land.data[i * 3], river = land.data[i * 3 + 1], h = land.data[i * 3 + 2];
    const k = fbm(x / 42, z / 42, 3); c.copy(P[0]).lerp(P[1], ss(.44, .68, k)).lerp(P[2], ss(.48, .26, k) * .9);
    if (theme === 'desert') c.lerp(P[3], ss(.4, .9, Math.abs(Math.sin(y / 9 + noise(x / 40, z / 40) * 2))) * ss(8, 40, h) * .5);
    if (theme === 'snow' || theme === 'forest') c.lerp(P[3], ss(40, 90, h) * ss(.5, .7, noise(x / 19, z / 19)) * .6);
    c.lerp(P[3], ss(.86, .66, up) * .85); c.lerp(P[4], ss(.25, .7, river) * (up > .5 ? .9 : .6)); c.lerp(P[5], ss(8, 4.2, a) * .55);
    cl.set([c.r, c.g, c.b], i * 3); uv.set([x / 15, z / 15], i * 2);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(land.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(land.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(land.idx);
  const turf = texture(256, 256, q => { q.fillStyle = '#fff'; q.fillRect(0, 0, 256, 256); q.fillStyle = look.dot; for (let i = 0; i < 520; i++) { const x = R() * 256, y = R() * 256, s = 1.2 + R() * 2.6; q.globalAlpha = .1 + R() * .3; for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { q.beginPath(); q.ellipse(x + dx, y + dy, s, s * (.5 + R() * .1), 0, 0, 7); q.fill(); } } });
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, map: turf })); m.receiveShadow = true; G.add(m);

  // ---- rivers
  const at = (s, l) => { let a = 0, b = line.length - 1; while (a < b) { const q = (a + b) >> 1; line[q].s < s ? a = q + 1 : b = q; } const E = line[a]; return [E.x + E.rx * l, E.z + E.rz * l]; };
  if (!land.o.dry) {
    const pos = [], idx = [];
    for (const q of land.gaps) for (let l = -430, first = true; l <= 430; l += 10, first = false) {
      const w = land.wind(q, l), b = land.bank(l); for (const s of [q.s0 - b - w, q.s1 + b - w]) { const [x, z] = at(s, l); pos.push(x, q.y, z); }
      const k = pos.length / 3; if (!first) idx.push(k - 4, k - 1, k - 3, k - 4, k - 2, k - 1);
    }
    if (pos.length) { const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); w.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); w.setIndex(idx); G.add(new THREE.Mesh(w, new THREE.MeshPhongMaterial({ color: T.water, shininess: 40, specular: 0x88c8dc }))); }
  }

  // ---- things standing on it
  const spot = (near, far) => { // a random place beside the road, out of the rivers; null if it is no good
    const i = Math.floor(R() * line.length), E = line[i], s = R() < .5 ? -1 : 1, l = s * (near + R() * R() * (far - near)), x = E.x + E.rx * l + (R() - .5) * 6, z = E.z + E.rz * l + (R() - .5) * 6, q = land.near(x, z);
    if (q.d < near || land.river(q.E.s, Math.sign(q.side || 1) * q.d) > .02) return null; return { x, z, y: land.at(q.E, Math.sign(q.side || 1) * q.d, x, z), d: q.d, E: q.E };
  };
  const wood = (p, k) => fbm(p.x / 70 + 5, p.z / 70, 2) > k, big = () => .75 + R() * .6, turn = o => { o.rotation.y = R() * 6.28; };
  const place = (o, p, s, sy = s) => { o.position.set(p.x, p.y - .25, p.z); o.scale.set(s, sy, s); turn(o); };
  const grow = (geo, near, far, count, size, k, tint) => { // the ones close to the road throw shadows
    for (const [a, b, share, cast] of [[near, near + 26, .3, true], [near + 26, far, .7, false]]) inst(geo, mat(0xffffff, { vertexColors: true }), Math.round(count * share * many), (i, o) => { const p = spot(a, b); if (!p || !wood(p, k)) return false; const s = size * big(); place(o, p, s, s * (.9 + R() * .35)); return tint(); }, cast);
  };
  const mixc = (a, b) => () => col(a).lerp(col(b), R()), pick = (...list) => () => col(list[Math.floor(R() * list.length)]);
  const trunk = (r, h, k = 0x8a5a36) => [new THREE.CylinderGeometry(r * .8, r, h, 5), 0, h / 2, 0, k];
  const round = merge([trunk(.09, .5), [new THREE.IcosahedronGeometry(.46, 1).scale(1, .92, 1), 0, .88, 0, 0xffffff], [new THREE.IcosahedronGeometry(.32, 0), .24, .68, .12, 0xe6eed6], [new THREE.IcosahedronGeometry(.3, 0), -.25, .74, -.08, 0xf2f7e4]]);
  const pine = (tip = 0xffffff, k = 0xdfeadd) => merge([trunk(.08, .4), [new THREE.ConeGeometry(.5, .72, 7), 0, .62, 0, k], [new THREE.ConeGeometry(.4, .64, 7), 0, .98, 0, k], [new THREE.ConeGeometry(.28, .58, 7), 0, 1.34, 0, tip]]);
  const bush = merge([[new THREE.IcosahedronGeometry(.5, 1).scale(1, .8, 1), 0, .3, 0, 0xffffff], [new THREE.IcosahedronGeometry(.36, 0), .42, .2, .15, 0xe2ecd4]]);
  const rock = new THREE.IcosahedronGeometry(1, 0), rocks = (count, a, b, near = 11) => inst(rock, mat(0xffffff), count * many, (i, o) => { const p = spot(near, 190); if (!p) return false; const s = .5 + R() * R() * 3.4 * (p.d > 24 ? 1.6 : .7); o.position.set(p.x, p.y, p.z); o.scale.set(s, s * .7, s); o.rotation.set(R() * 3, R() * 3, 0); return col(a).lerp(col(b), R()); }, true);
  const tuft = merge([[new THREE.ConeGeometry(.09, .7, 3), 0, .3, 0, 0xffffff], [new THREE.ConeGeometry(.08, .55, 3).rotateZ(.45), -.16, .24, .05, 0xe8f0d8], [new THREE.ConeGeometry(.08, .55, 3).rotateZ(-.45), .16, .24, -.05, 0xe8f0d8]]);
  const tufts = (count, a, b) => inst(tuft, mat(0xffffff, { vertexColors: true }), count * many, (i, o) => { const p = spot(6.2, 34); if (!p) return false; place(o, p, 1 + R() * 1.1); o.position.y = p.y; return col(a).lerp(col(b), R()); });
  const flowers = (count, ...list) => inst(new THREE.IcosahedronGeometry(.2, 0).translate(0, .3, 0), mat(0xffffff), count * many, (i, o) => { const p = spot(6.4, 40); if (!p || noise(p.x / 9, p.z / 9) < .52) return false; place(o, p, .8 + R() * .7); o.position.y = p.y; return col(list[Math.floor(noise(p.x / 14 + 50, p.z / 14) * 3.999 * list.length / 4)]); });
  const houses = (count, walls, roofs) => {
    count *= many; const H = []; for (let i = 0; i < count * 12 && H.length < count; i++) { const p = spot(30, 150); if (!p || H.some(h => Math.hypot(h.x - p.x, h.z - p.z) < 20)) continue; const s = 7 + R() * 4, h = .5, flat = Math.max(...[[h, h], [-h, h], [h, -h], [-h, -h]].map(([a, b]) => Math.abs(land.height(p.x + a * s * 1.3, p.z + b * s * 1.3) - p.y))); if (flat < 3) H.push({ ...p, s, r: R() * 6.28 }); }
    if (!H.length) return; const put = (i, o) => { const h = H[i]; o.position.set(h.x, h.y - 2.4, h.z); o.rotation.y = h.r; o.scale.set(h.s * 1.25, h.s, h.s); };
    const gable = new THREE.BufferGeometry(); gable.setAttribute('position', new THREE.Float32BufferAttribute([-.58, .95, .6, .58, .95, .6, .58, 1.5, 0, -.58, .95, .6, .58, 1.5, 0, -.58, 1.5, 0, .58, .95, -.6, -.58, .95, -.6, -.58, 1.5, 0, .58, .95, -.6, -.58, 1.5, 0, .58, 1.5, 0, .58, .95, .6, .58, .95, -.6, .58, 1.5, 0, -.58, .95, -.6, -.58, .95, .6, -.58, 1.5, 0], 3)); gable.computeVertexNormals();
    const pane = 0x6d9fc4, body = merge([[new THREE.BoxGeometry(1, 1, 1), 0, .5, 0, 0xffffff], [new THREE.BoxGeometry(.18, .42, .02), 0, .46, .505, 0x8a5a36], [new THREE.BoxGeometry(.18, .2, .02), -.3, .62, .505, pane], [new THREE.BoxGeometry(.18, .2, .02), .3, .62, .505, pane], [new THREE.BoxGeometry(.18, .2, .02), -.3, .62, -.505, pane], [new THREE.BoxGeometry(.18, .2, .02), .3, .62, -.505, pane]]);
    inst(body, mat(0xffffff, { vertexColors: true }), H.length, (i, o) => { put(i, o); return col(walls[i % walls.length]); }, true); inst(gable, mat(0xffffff, { side: THREE.DoubleSide }), H.length, (i, o) => { put(i, o); return col(roofs[i % roofs.length]); }, true);
  };
  const fence = (off, color) => { // post-and-rail along stretches of the road
    const post = [], rail = []; let s = 60;
    while (s < track.finishS - 40) { const side = R() < .5 ? -1 : 1, end = s + 50 + R() * 90; let was = null; for (; s < end; s += 5) { const E = line[idxOf(s)], l = side * (edge(E.w) + off); if (land.river(E.s, l) > .01) { was = null; continue; } const x = E.x + E.rx * l, z = E.z + E.rz * l, y = land.at(E, l, x, z); post.push([x, y, z]); if (was) rail.push([was, [x, y, z]]); was = [x, y, z]; } s += 30 + R() * 130; }
    const box = new THREE.BoxGeometry(1, 1, 1); inst(box, mat(color), post.length, (i, o) => { const [x, y, z] = post[i]; o.position.set(x, y + .55, z); o.scale.set(.22, 1.5, .22); }, true);
    inst(box, mat(color), rail.length * 2, (i, o) => { const [a, b] = rail[i >> 1], h = i & 1 ? 1.05 : .6, L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); o.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + h, (a[2] + b[2]) / 2); o.rotation.order = 'YXZ'; o.rotation.set(-Math.asin((b[1] - a[1]) / L), Math.atan2(b[0] - a[0], b[2] - a[2]), 0); o.scale.set(.1, .17, L); }, true);
  };
  const idxOf = s => { let a = 0, b = line.length - 1; while (a < b) { const q = (a + b) >> 1; line[q].s < s ? a = q + 1 : b = q; } return a; };

  if (theme === 'hills') {
    grow(round, 17, 330, 900, 7.5, .46, mixc(0x3f9f3f, 0x8ccf4a)); grow(pine(), 20, 330, 520, 8.5, .5, mixc(0x2f8a4a, 0x57a84a));
    grow(bush, 12, 90, 240, 2.6, .36, mixc(0x4fae3f, 0x93d04f)); rocks(90, 0xb9b4a6, 0xd9d4c4); tufts(900, 0x58ab38, 0xa6df58); flowers(900, 0xffffff, 0xffe14d, 0xff7fb0, 0xfff3c0);
    houses(26, [0xfffaf0, 0xfff1d8, 0xf3e6d2], [0xe2604a, 0xd98a3f, 0x5a93c4]); fence(5.5, 0xffffff);
    const bale = new THREE.CylinderGeometry(1, 1, 1.5, 12).rotateZ(Math.PI / 2); inst(bale, mat(0xffffff), 50 * many, (i, o) => { const p = spot(16, 90); if (!p || wood(p, .5)) return false; place(o, p, 1.35); o.position.y = p.y + 1.1; return col(0xf0cf6a).lerp(col(0xd9ac48), R()); }, true);
  }
  if (theme === 'blossom') {
    const pink = pick(0xffa9cb, 0xff8cb8, 0xffc4da, 0xffe3ee, 0xf78fc0);
    grow(round, 15, 320, 1300, 8, .36, pink); grow(pine(), 24, 330, 380, 9.5, .54, mixc(0x3f9a5c, 0x6fb85a));
    grow(bush, 11, 90, 280, 2.4, .34, pick(0xff9cc4, 0x6fc24f, 0xffd0e2)); rocks(110, 0xb5b2b4, 0xded9dc); tufts(900, 0x62b548, 0xaee06a); flowers(1300, 0xffffff, 0xff8ab8, 0xffc6dd, 0xc79bff);
    houses(22, [0xfffaf4, 0xfdeee6], [0x4a5f8c, 0x3f7f86, 0xc9566b]); fence(5.5, 0xd8584a);
  }
  if (theme === 'forest') {
    const leaf = pick(0xe8792c, 0xf0a52e, 0xd2492f, 0xf4c341, 0xb9c23e, 0xe2622a);
    grow(round, 17, 300, 1100, 8, .36, leaf); grow(pine(), 17, 320, 800, 10, .4, mixc(0x2f6f48, 0x4f8f4a));
    grow(bush, 12, 90, 260, 2.4, .36, pick(0xd98a35, 0xb0ad3c, 0xc4572f)); rocks(130, 0x9a9182, 0xc4baa6); tufts(900, 0xb0a03c, 0xe0c456); flowers(700, 0xe8792c, 0xd2492f, 0xf4c341, 0xffd98a);
    houses(12, [0xa8744a, 0x94623c, 0xb98556], [0x5d4636, 0x7a4a38]); fence(5.5, 0x9a6b42);
  }
  if (theme === 'desert') {
    for (let v = 0; v < 3; v++) { // banded red mesas, well away from the road
      const b = new THREE.CylinderGeometry(.74, 1, 1, 11, 7).translate(0, .5, 0), p = b.attributes.position, k4 = [0xc4562e, 0xe08a4c, 0xb04a2a, 0xeaa468].map(col), cc = [];
      for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), r = Math.hypot(p.getX(i), p.getZ(i)), k = r > .01 ? 1 + (noise(Math.cos(a) * 2 + v * 9 + 5, Math.sin(a) * 2 + y * 1.5 + 5) - .5) * .5 : 1; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); const q = k4[Math.floor(y * 7.01) % 4]; cc.push(q.r, q.g, q.b); } b.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
      inst(b, mat(0xffffff, { vertexColors: true }), 46 * many, (i, o) => { const w = 12 + R() * 26, p = spot(w + 34, 330); if (!p) return false; const h = 16 + R() * 34 + p.d * .22; o.position.set(p.x, p.y - 8, p.z); o.scale.set(w, h, w * (.7 + R() * .6)); turn(o); });
    }
    const cactus = merge([[new THREE.CylinderGeometry(.16, .18, 1.4, 7), 0, .7, 0], [new THREE.CylinderGeometry(.1, .1, .5, 6).rotateZ(Math.PI / 2), .3, .65, 0], [new THREE.CylinderGeometry(.1, .1, .5, 6), .52, .88, 0], [new THREE.CylinderGeometry(.1, .1, .4, 6).rotateZ(Math.PI / 2), -.28, .45, 0], [new THREE.CylinderGeometry(.1, .1, .5, 6), -.46, .68, 0]]);
    inst(cactus, mat(0xffffff), 260 * many, (i, o) => { const p = spot(14, 170); if (!p) return false; place(o, p, 3.4 + R() * 2.6); return col(0x3f9a5c).lerp(col(0x7fb35a), R()); }, true);
    rocks(320, 0xd8804c, 0xf0b47a, 10); grow(bush, 9, 80, 200, 1.7, .3, mixc(0xa8a04a, 0x8a9a4e)); tufts(500, 0xc9a24c, 0xe6c873);
  }
  if (theme === 'snow') {
    grow(pine(0xffffff, 0x6fa79b), 17, 330, 1300, 9, .4, mixc(0xcfe4e2, 0xffffff)); rocks(160, 0xdbe7f2, 0xa9bdd2); grow(bush, 11, 90, 200, 2, .36, mixc(0xffffff, 0xdcecf8));
    inst(new THREE.ConeGeometry(1, 1, 5).translate(0, .4, 0), mat(0xffffff), 46 * many, (i, o) => { const p = spot(60, 320); if (!p) return false; const s = 6 + R() * 14; o.position.set(p.x, p.y - 2, p.z); o.scale.set(s, s * (.9 + R() * .9), s * .8); o.rotation.set((R() - .5) * .3, R() * 6, (R() - .5) * .3); return col(0xe8f6ff).lerp(col(0x9fd4f2), R()); });
    houses(12, [0xa8744a, 0x94623c], [0xf8fcff]); fence(5.5, 0xa97f5a);
  }
}
