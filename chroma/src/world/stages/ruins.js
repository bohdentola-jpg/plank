// Canopy Ruins: overgrown temple ruins on islands in a jungle river at a
// misty dawn. The middle is LOW: a river with a stone causeway, rope bridges
// and fallen logs. Each half climbs past a step pyramid (tunnel through its
// base, an idol on top), an aqueduct bridge, a sunken courtyard and a pillared
// hall up to the shrine plateau.
import * as THREE from 'three';
import { rng } from '../../util.js';
import { decorGroup, spawnPads, setTeamColors, std, glow, instanced, canvasTex, allEntries, railings } from './common.js';
import { box, ramp, deck, stairs, room, rail, solid, grid } from './kit.js';
import { signTexture } from '../textures.js';

const K = {
  stone: 0xd9d2bf, stone2: 0xcfc6ae, pyr: 0xe2c9a0, pyr2: 0xd6b88a, court: 0xc9cfbf, grass: 0xa9b98a, moss: 0x9fbf7a, wood: 0x9a7350,
  hall: 0xe6dcc6, roof: 0xb8ab90, gold: 0xf2c14e,
};
const SLAB = -4;
const ST = (c = K.stone) => ({ mat: 'stone', color: c });

// A half: row 0 = z -68 (behind team A's spawn), each char = 2 m. x from -42.
const ROWS = [
  '..............hhhhhhhhhhhhhh..............',
  '........tttttthhhhhhhhhhhhhh..............',
  '........tttttthhhhhhhhhhhhhhttttt.........',
  '........tttttthhhhhhhhhhhhhhttttt.........',
  '.......ttttttthhhhhhhhhhhhhhttttt.........',
  '.......ttttttthhhhhhhhhhhhhhtttttt........',
  '......tttttttthhhhhhhhhhhhhhtttttt........',
  '.....ttttttttttttttttttttttttttttttt......',
  '.....tttttttttttttttttttttttttttttttt.....',
  '....ttttttttttttttttttttttttttttttttt.....',
  '....tttttttttttttttttttttttttttttttttt....',
  '....tttttttttttttttttttttttttttttttttt....',
  '.....tttttttttttttttttttttttttttttttt.....',
  '.....ttttttttttttttttttttttttttttttttt....',
  '...gggggggggggggggggggggggggggggggggggg...',
  '..ggggggggggggggggggggggggggggggggggggggg.',
  '..gPPPPggPPPgggggggggggggggggggcccccccccg.',
  '...PPPPggPPPgggggggggggggggggggcccccccccg.',
  '...PPPPggPPPgggggggggggggggggggcccccccccg.',
  '...PPPPggPPPgggggggggggggggggggcccccccccg.',
  '...PPPPggPPPgggggggggggggggggggcccccccccg.',
  '...PPPPggPPPgggggggggggggggggggcccccccccg.',
  '...PPPPggPPPgggggggggggggggggggcccccccccg.',
  '...PPPPggPPPgggggggggggggggggggcccccccccg.',
  '...PPPPggPPPgggggggggggggggggggcccccccccg.',
  '..gPPPPggPPPgggggggggggggggggggcccccccccg.',
  '..gggggggggggggggggggggggggggggggggggggg..',
  '...ggggggggggggggggggggggggggggggggggggg..',
  '...gggggggggggggggggggggggggggggggggggg...',
  '..ggggggggggggggggggggggggggggggggggggg...',
  '..gggggggggggggggggggggggggggggggggggggg..',
  '..................ssssss..................',
  '..................ssssss..................',
  '..................ssssss..................',
];
const LEGEND = {
  h: { top: 6.0, o: ST(K.stone) },
  t: { top: 3.6, o: ST(K.stone2) },
  g: { top: 1.2, o: { mat: 'stone', color: K.stone2, topMat: 'turf', topColor: 0xdce6c4 } },
  s: { top: 1.2, o: ST(K.stone) },
  c: { top: 0.0, o: ST(K.court) },
  P: { top: 4.6, o: ST(K.pyr) },
};

const M = [...grid(ROWS, { cell: 2, x0: -42, z0: -68, legend: LEGEND, slab: SLAB })];
const S = [];
// ---- spawn shrine on the plateau
M.push(
  box(-7, -68, 7, -61, 6.0, 6.8, { ...ST(0xeee6d2), base: true }),
  ramp(-7, -61, -3.5, -57.5, 6.0, 6.8, '-z', ST(0xeee6d2)), ramp(3.5, -61, 7, -57.5, 6.0, 6.8, '-z', ST(0xeee6d2)),
  box(-7.4, -68.4, 7.4, -68, SLAB, 7.8, { ...ST(0xa89f88), paintable: false }),
  // plateau -> wings, plateau -> terrace
  ramp(-19, -64, -14, -60, 3.6, 6.0, '+x', ST()), ramp(14, -60, 19, -56, 3.6, 6.0, '-x', ST()),
  ramp(-12, -54, -8, -49, 3.6, 6.0, '-z', ST()), ramp(8, -54, 12, -49, 3.6, 6.0, '-z', ST()),
  // the pillared hall on the terrace (walk through it, or cross onto its roof from the plateau)
  ...room(-8, -51, 8, -42, { y: 3.6, h: 3.2, doors: { s: [[-3, 3]], n: [[-3, 3]], w: [[-48, -45]], e: [[-48, -45]] }, wall: ST(K.hall), top: ST(K.roof) }),
  ramp(-3, -58, 3, -54, 6.0, 7.2, '+z', ST()), deck(-3, -54, 3, -51, 7.2, 0.4, ST(K.roof)),
  solid(-5.2, -47.2, -4.4, -46.4, 3.6, 6.8), solid(4.4, -47.2, 5.2, -46.4, 3.6, 6.8),
  // terrace -> ground: ceremonial stairs + side ramps; a bridge onto the pyramid
  ...stairs(-6, -40, 6, -34, 1.2, 3.6, '-z', 6, ST()),
  ramp(-16, -40, -12, -35, 1.2, 3.6, '-z', ST()), ramp(12, -40, 16, -35, 1.2, 3.6, '-z', ST()),
  ramp(-32, -44, -28, -40, 3.6, 4.6, '+z', ST()), deck(-32, -40, -28, -36, 4.6, 0.5, ST(K.pyr2)),
  solid(-7.25, -41.85, -6.35, -40.95, 3.6, 6.9), solid(6.35, -41.85, 7.25, -40.95, 3.6, 6.9),
  box(-24, -46, -21, -45.2, 3.6, 4.6, ST(K.stone)), box(19, -50, 22, -49.2, 3.6, 4.6, ST(K.stone)),
);
// ---- the step pyramid: tunnel through the base, steep stairs, idol on top
M.push(
  deck(-28, -36, -24, -16, 4.6, 0.4, ST(K.pyr2)),
  box(-32, -32, -22, -20, 4.6, 6.6, ST(K.pyr2)),
  ...stairs(-18, -22, -12, -16, 1.2, 4.6, '-x', 8, ST(K.pyr)),
  ...stairs(-30, -20, -26, -16, 4.6, 6.6, '-z', 5, ST(K.pyr)),
  solid(-27.6, -27.6, -26.4, -26.4, 6.6, 9.2),
);
// ---- the aqueduct (walk on top, or under its arches) and the east gate tower
M.push(
  deck(-18, -28, 12, -25, 4.6, 0.5, ST(0xd8cdb4)),
  box(12, -31, 18, -22, 1.2, 4.6, ST(K.stone2)),
  ...stairs(12, -22, 18, -16, 1.2, 4.6, '-z', 8, ST()),
);
for (const x of [-13, -5, 4]) M.push(box(x, -28, x + 1, -25, 1.2, 4.1, ST(0xd8cdb4)));
// ---- sunken courtyard: three ways in, a well and broken pillars
M.push(
  ramp(26, -20, 32, -16, 0, 1.2, '+z', ST(K.court)), ramp(20, -26, 24, -22, 0, 1.2, '-x', ST(K.court)), ramp(30, -36, 34, -32, 0, 1.2, '-z', ST(K.court)),
  box(27, -30, 31, -26, 0, 0.9, ST(K.stone)),
  box(23, -33, 24, -32, 0, 2.6, ST()), box(35, -21, 36, -20, 0, 3.2, ST()), box(35, -34, 36, -33, 0, 1.6, ST()), box(22, -18, 23, -17, 0, 2.0, ST()),
);
// ---- riverbank: colonnade, fallen statue, logs; the river crossings
for (const [x, h] of [[-17, 3.6], [-13, 2.2], [-9, 3.6], [9, 1.8], [13, 3.6], [17, 2.8]]) M.push(box(x, -12, x + 1, -11, 1.2, 1.2 + h, ST()));
M.push(
  deck(-17, -12, -8, -11, 5.2, 0.4, ST(K.stone2)),
  solid(-33, -12, -29, -9, 1.2, 6.0),
  box(-24, -10, -20, -8.8, 1.2, 2.0, { mat: 'wood', color: K.wood }),
  box(24, -15, 27, -14.2, 1.2, 2.2, ST()),
  box(2, -15, 4, -13, 1.2, 2.2, ST(K.stone2)),
  deck(18, -6, 22, 6, 1.2, 0.4, { mat: 'planks', color: K.wood }), rail(18, -6, 18, 6, 1.2, 1.0, { mat: 'wood', color: 0x6b4a30 }), rail(22, -6, 22, 6, 1.2, 1.0, { mat: 'wood', color: 0x6b4a30 }),
  deck(-37, -6, -33, 6, 1.2, 0.8, { mat: 'wood', color: 0x7a5a3c }),
  box(-1, -3, 1, -1, 1.2, 2.4, ST(K.stone2)),
);

export const RUINS = {
  name: 'Canopy Ruins',
  blurb: 'Jungle temple ruins at dawn: a low river middle, a pyramid tunnel and an aqueduct',
  quip: 'Canopy Ruins! Hold the causeway, and remember the tunnel under the pyramid.',
  sky: {
    zenith: 0x4f86c8, horizon: 0xffd2a8, ground: 0x4a5a48, sun: 0xffd9a8, sunDir: [-0.5, 0.26, -0.55],
    cloud: 0xfff0e0, cloudShade: 0xc9a8a8, clouds: 0.5, sunI: 3.6, hemiSky: 0xd8ecd8, hemiGround: 0x5a6a48, hemiI: 0.55,
    fog: 0xd6e2cf, fogD: 0.0042,
  },
  water: 0x2f7a68,
  killY: -1.3,
  half: { minX: -42, maxX: 42, minZ: -68, maxZ: 68 },
  spawnZ: 64.5, spawnY: 6.8,
  modes: { zones: [[-6, -6, 6, 6, 1.2]], hoop: { x: 6, z: -20, y: 1.2, r: 3.4 }, tip: [-3, 1.2, -9] },
  map: { bg: 0x2f7a68 },
  sym: S,
  mirrored: M,
  decor: buildRuinsDecor,
};

// ---------------------------------------------------------------------------
function leafTex(r) {
  return canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#3f7a3a'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { x.fillStyle = ['#2f6a34', '#4f8f44', '#5fa04a', '#356f3a', '#6aad52'][Math.floor(r() * 5)]; x.beginPath(); x.ellipse(r() * w, r() * h, 3 + r() * 8, 2 + r() * 4, r() * 3, 0, 7); x.fill(); }
  });
}

function buildRuinsDecor(scene, def, env) {
  const group = decorGroup(scene);
  const r = rng(1313);
  const anim = [];
  env.addWater(-1.15, def.water);
  spawnPads(group, def);
  railings(group, allEntries(def));
  const entries = allEntries(def);
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const leaves = std(0xffffff, 0.85, 0, { map: leafTex(r) });
  const bark = std(0x6a5040, 0.95, 0);
  const stoneM = std(0xd6cdb6, 0.9, 0);
  const mossM = std(0x7fa860, 0.95, 0);
  const gold = std(K.gold, 0.3, 0.85, { emissive: 0x4a3008, emissiveIntensity: 0.5 });
  const hb = def.half;

  // ---- jungle banks all around (land beyond the river) with a thick tree line
  const land = [];
  for (const side of [-1, 1]) {
    land.push({ p: [side * (hb.maxX + 22), -0.2, 0], s: [36, 1.4, 260] });
    land.push({ p: [0, -0.2, side * (hb.maxZ + 20)], s: [140, 1.4, 34] });
  }
  instanced(group, boxGeo, std(0x5a7a3a, 1, 0), land, { receive: true });
  const trees = [];
  for (let i = 0; i < 230; i++) {
    let x, z;
    if (r() < 0.6) { const side = r() < 0.5 ? -1 : 1; x = side * (hb.maxX + 6 + r() * 36); z = (r() - 0.5) * 240; }
    else { const side = r() < 0.5 ? -1 : 1; x = (r() - 0.5) * 140; z = side * (hb.maxZ + 6 + r() * 30); }
    trees.push({ x, z, h: 10 + r() * 16, s: 3.5 + r() * 4 });
  }
  instanced(group, new THREE.CylinderGeometry(0.35, 0.6, 1, 7), bark, trees.map((t) => ({ p: [t.x, t.h / 2, t.z], s: [1 + t.s * 0.08, t.h, 1 + t.s * 0.08] })));
  const blob = new THREE.IcosahedronGeometry(1, 0);
  const crowns = [];
  for (const t of trees) for (let k = 0; k < 3; k++) crowns.push({ p: [t.x + (r() - 0.5) * t.s, t.h + (r() - 0.3) * t.s * 0.6, t.z + (r() - 0.5) * t.s], s: [t.s * (0.8 + r() * 0.5), t.s * (0.55 + r() * 0.3), t.s * (0.8 + r() * 0.5)], ry: r() * 6, c: [0xffffff, 0xd8f0c0, 0xc0e0b0, 0xe8ffd8][k] });
  instanced(group, blob, leaves, crowns);
  // ---- vines draped over terrace and pyramid walls (thin planes just off the faces)
  const vines = [];
  for (const e of entries) {
    if (e.kind !== 'box' || e.opts.mat !== 'stone' || e.max[1] < 3.5 || e.opts.paintable === false) continue;
    const [x0, , z0] = e.min, [x1, y1, z1] = e.max;
    for (const [nx, nz, ax0, ax1, fixed] of [[0, 1, x0, x1, z1], [0, -1, x0, x1, z0], [1, 0, z0, z1, x1], [-1, 0, z0, z1, x0]]) {
      const len = ax1 - ax0;
      for (let k = 0; k < Math.floor(len / 5); k++) {
        if (r() < 0.55) continue;
        const a = ax0 + (k + 0.5) * (len / Math.floor(len / 5)) + (r() - 0.5);
        const x = nx ? fixed + nx * 0.03 : a, z = nz ? fixed + nz * 0.03 : a;
        // only on faces that are open air (no neighbour solid right outside)
        const ox = x + nx * 0.3, oz = z + nz * 0.3, top = y1;
        if (entries.some((o) => o.opts.render !== false && ox > o.min[0] && ox < o.max[0] && oz > o.min[2] && oz < o.max[2] && o.max[1] > top - 1.2)) continue;
        const L = 1.2 + r() * 1.8;
        vines.push({ p: [x, top - L / 2, z], ry: nx ? Math.PI / 2 : 0, s: [0.6 + r() * 0.8, L, 1] });
      }
    }
  }
  const vineTex = canvasTex(64, 128, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    for (let k = 0; k < 4; k++) {
      const vx = 6 + k * 15 + r() * 6, len = h * (0.5 + r() * 0.5);
      x.strokeStyle = '#3f6f34'; x.lineWidth = 2; x.beginPath(); x.moveTo(vx, 0); x.bezierCurveTo(vx + 6, len * 0.3, vx - 6, len * 0.6, vx, len); x.stroke();
      for (let y = 4; y < len; y += 7) { x.fillStyle = ['#4f8f44', '#5fa04a', '#3f7a3a'][Math.floor(r() * 3)]; x.beginPath(); x.ellipse(vx + (r() - 0.5) * 8, y, 4, 2.5, r() * 3, 0, 7); x.fill(); }
    }
  }, { repeat: false });
  instanced(group, new THREE.PlaneGeometry(1, 1), std(0xffffff, 0.9, 0, { side: THREE.DoubleSide, map: vineTex, alphaTest: 0.5 }), vines);

  // ---- the idol on the pyramid, the fallen statue head, guardian statues by the stairs
  for (const s of [1, -1]) {
    const idol = new THREE.Group();
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 1.4), gold); head.position.y = 1.4; idol.add(head);
    for (const ex of [-0.38, 0.38]) { const eye = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.05), glow(0x6af0c8, 3)); eye.position.set(ex, 1.75, 0.72); idol.add(eye); }
    const crown = new THREE.Mesh(new THREE.ConeGeometry(1.0, 0.9, 4), gold); crown.position.y = 2.95; crown.rotation.y = Math.PI / 4; idol.add(crown);
    const ped = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.3, 1.2), stoneM); ped.position.y = 0.15; idol.add(ped);
    idol.position.set(-27 * s, 6.6, -27 * s); idol.rotation.y = s > 0 ? 0 : Math.PI;
    group.add(idol);
    const fh = new THREE.Group();
    const face = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9, 1), mossM); face.scale.set(1.1, 1.25, 0.95); fh.add(face);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.0, 0.6), mossM); nose.position.set(0, -0.1, 1.7); fh.add(nose);
    for (const ex of [-0.7, 0.7]) { const eye = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.25, 0.3), std(0x2a3a2a, 0.9, 0)); eye.position.set(ex, 0.5, 1.7); fh.add(eye); }
    fh.position.set(-31 * s, 3.75, -10.5 * s); fh.rotation.set(0.25, (s > 0 ? 0.7 : 0.7 + Math.PI), -0.35);
    fh.updateMatrixWorld(true);
    fh.position.y += 1.15 - new THREE.Box3().setFromObject(fh, true).min.y; // rest the tilted head on the bank
    group.add(fh);
    for (const x of [-7.2, 6.4]) {
      const g = new THREE.Group();
      const ped = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 0.9), stoneM); ped.position.y = 0.55; g.add(ped);
      const bodyM = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 1.6, 8), mossM); bodyM.position.y = 1.9; g.add(bodyM);
      const hd = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.6), mossM); hd.position.y = 3.0; g.add(hd);
      g.position.set(x * s + (s > 0 ? 0.4 : -0.4), 3.6, -41.4 * s);
      group.add(g);
    }
  }
  // hall columns (their colliders are in the layout)
  instanced(group, new THREE.CylinderGeometry(0.42, 0.48, 3.2, 12), stoneM, [[-4.8, -46.8], [4.8, -46.8], [4.8, 46.8], [-4.8, 46.8]].map(([x, z]) => ({ p: [x, 5.2, z] })));

  // ---- torches in the pyramid tunnel and the pillared hall (sconce on the wall, flickering flame)
  // [wall plane x, y, z, facing]
  const torchSpots = [[-28, 3.1, -31, 1], [-24, 3.1, -25, -1], [-28, 3.1, -19, 1], [-7.55, 5.6, -49.5, 1], [7.55, 5.6, -49.5, -1]];
  const flames = [];
  for (const s of [1, -1]) for (const [x, y, z, face] of torchSpots) {
    const sc = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.35, 0.3), std(0x5a4636, 0.9, 0)); sc.position.set((x + face * 0.125) * s, y, z * s); group.add(sc);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.4, 7), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.5, 0.45) })); fl.position.set((x + face * 0.15) * s, y + 0.37, z * s); group.add(fl);
    flames.push(fl);
  }
  anim.push((t) => flames.forEach((f, i) => { const k = 1 + Math.sin(t * 12 + i * 1.9) * 0.15; f.scale.set(1 / k, k, 1 / k); }));

  // ---- carved name tablets behind each spawn
  for (const s of [1, -1]) {
    const t = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(17, 5, 0.8), stoneM); slab.position.y = 2.5; t.add(slab);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(15.4, 3.8), new THREE.MeshBasicMaterial({ map: signTexture(def.name.toUpperCase(), { w: 1024, h: 256, size: 104, bg: '#3b4a34', fg: '#f6e8c0', accent: '#f2c14e' }), toneMapped: false }));
    face.position.set(0, 2.5, 0.41); t.add(face);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(18, 0.7, 1.2), std(0xc8bea4, 0.9, 0)); cap.position.y = 5.3; t.add(cap);
    t.position.set(0, 7.8, -69.2 * s); t.rotation.y = s > 0 ? 0 : Math.PI;
    group.add(t);
  }

  // ---- waterfalls tumbling off the far banks, mist on the river, light shafts
  for (const [x, z, w] of [[-75, -40, 14], [75, 40, 14], [-60, 90, 18], [60, -90, 18]]) {
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(w, 26), new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.55, depthWrite: false }));
    fall.position.set(x, 12, z); fall.lookAt(0, 12, 0); group.add(fall);
  }
  const mistTex = canvasTex(128, 128, (x, w, h) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }, { repeat: false });
  const mistMat = new THREE.MeshBasicMaterial({ map: mistTex, transparent: true, depthWrite: false, opacity: 0.22 });
  const mist = [];
  for (let i = 0; i < 26; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mistMat);
    m.rotation.x = -Math.PI / 2;
    const side = r() < 0.5 ? -1 : 1, x = side * (48 + r() * 30), z = (r() - 0.5) * 180; // over open water beside the islands
    m.position.set(x, -0.6 + r() * 0.4, z); m.scale.set(18 + r() * 20, 10 + r() * 12, 1);
    m.userData = { x, ph: r() * 6 };
    m.userData.noAudit = true;
    group.add(m); mist.push(m);
  }
  anim.push((t) => { for (const m of mist) m.position.x = m.userData.x + Math.sin(t * 0.05 + m.userData.ph) * 6; });
  // ---- butterflies flitting around the courtyard and the hall
  const flies = [];
  const flyGeo = new THREE.PlaneGeometry(0.35, 0.25);
  for (let i = 0; i < 24; i++) {
    const f = new THREE.Mesh(flyGeo, new THREE.MeshBasicMaterial({ color: [0xffd23f, 0x6af0ff, 0xff6ad5, 0xffffff][i % 4], side: THREE.DoubleSide }));
    const s = i % 2 ? 1 : -1;
    f.userData = { c: new THREE.Vector3((r() * 30 - 5) * s, 2 + r() * 3, (-r() * 40 - 10) * s), ph: r() * 6, rad: 2 + r() * 4 };
    f.userData.noAudit = true;
    group.add(f); flies.push(f);
  }
  anim.push((t) => { for (const f of flies) { const u = f.userData; f.position.set(u.c.x + Math.sin(t * 0.7 + u.ph) * u.rad, u.c.y + Math.sin(t * 2.1 + u.ph) * 0.6, u.c.z + Math.cos(t * 0.5 + u.ph) * u.rad); f.rotation.y = t * 2 + u.ph; f.scale.x = 0.4 + Math.abs(Math.sin(t * 14 + u.ph)); } });

  return {
    group,
    update(t) { for (const f of anim) f(t); },
    setTeamColors: (a, b) => setTeamColors(group, a, b),
  };
}
