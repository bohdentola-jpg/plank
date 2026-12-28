// Gale Point: a stormy headland wind farm high above a raging sea. A high
// ridge with a lighthouse and a radar dish on one side, a bunker dug through a
// rock spine in the centre, a low turbine shelf split by a chasm (steel
// catwalk between the turbine pads) on the other, and a blowhole in the middle
// crossed by a grated bridge.
import * as THREE from 'three';
import { rng } from '../../util.js';
import { decorGroup, spawnPads, setTeamColors, std, glow, instanced, nameBoard, canvasTex, allEntries, railings } from './common.js';
import { box, ramp, deck, rail, room, solid, grid } from './kit.js';

const K = {
  rock: 0xb4b0a8, rock2: 0xa49e94, grass: 0xd8dcc8, grass2: 0xc8ceb8, shelf: 0xe2e2cc, pad: 0xd8dcde, steel: 0xc4c9d2, hut: 0xe8e2d4, red: 0xd8473a,
};
const SLAB = -6;
const RK = (top = K.grass) => ({ mat: 'rock', color: K.rock, topMat: 'turf', topColor: top });

// A half: row 0 = z -62, each char = 2 m, x from -32.
const ROWS = [
  '..........dddddddddddd..........',
  '..........ddddddddddddcccc......',
  'ccccccccccddddddddddddcccc......',
  'ccccccccccddddddddddddcccc......',
  'ccccccccccddddddddddddcccc......',
  'ccccccccccdddddddddddd.aaaaaaaa.',
  'ccccccccccbbbbbbbbbbbbbaaaaaaaa.',
  '..ccccccccbbbbbbbbbbbbbaaaaaaaa.',
  '..ccccccccbbbbbbbbbbbbbaappppaa.',
  '.cccccccbbbbbbbbbbbbbbbaappppaa.',
  '.cccccccbbbbbbbbbbbbbbbaappppaa.',
  '.cccccccbbbbdddbbdddbbbaappppaa.',
  '.cccccccbbbbdddbbdddbbbaaaaaaaa.',
  '.cccccccbbbbdbbbbbbdbbbaaaaaaaa.',
  '.cccccccbbbbdbbbbbbbbbbaaaaaaaa.',
  '.cccccccbbbbdbbbbbbdbbbaaaaaaaa.',
  '...cccccbbbbdddbbdddbbb.........',
  '...cccccbbbbdddbbdddbbb.........',
  '...cccccbbbbbbbbbbbbbbbaaaaaa...',
  '...cccccbbbbbbbbbbbbbbbaaaaaa...',
  '...cccccbbbbbbbbbbbbbbbaaaaaa...',
  '...bbbbbbbbbbbbbbbbbbbbaapppp...',
  '...bbbbbbbbbbbbbbbbbbbbaapppp...',
  '...bbbbbbbbbbbbbbbbbbbbaapppp...',
  '.....bbbbbbbbbbbbbbbbbbbbbbbbb..',
  '.....bbbbbbbbbbbbbbbbbbbbbbbbb..',
  '.....bbbbbbbbbbbbbbbbbbbbbbbbb..',
  '..bbbbbbbbbbbbbbbbbbbbbbbbbb....',
  '..bbbbbbbbbbb......bbbbbbbbb....',
  '..bbbbbbbbbbb......bbbbbbb......',
  '..bbbbbbbbbbb......bbbbbbb......',
];
const LEGEND = {
  d: { top: 4.8, o: { mat: 'rock', color: K.rock2 } },
  c: { top: 3.2, o: RK(K.grass2) },
  b: { top: 1.6, o: RK(K.grass) },
  a: { top: 0.0, o: RK(K.shelf) },
  p: { top: 3.2, o: { mat: 'concrete', color: K.pad } },
};
const MT = (c = K.steel) => ({ mat: 'metal', color: c });

const M = [...grid(ROWS, { cell: 2, x0: -32, z0: -62, legend: LEGEND, slab: SLAB })];
const S = [];
M.push(
  // spawn on the bluff
  box(-7, -62, 7, -55, 4.8, 5.6, { ...MT(0xd0d4da), base: true }),
  ramp(-7, -55, -3.5, -51.5, 4.8, 5.6, '-z', MT(0xd0d4da)), ramp(3.5, -55, 7, -51.5, 4.8, 5.6, '-z', MT(0xd0d4da)),
  box(-7.4, -62.4, 7.4, -62, SLAB, 6.6, { ...MT(0x5a6070), paintable: false }),
  // bluff -> lighthouse point, bluff -> east wing, bluff -> saddle
  ramp(-16, -58, -12, -54, 3.2, 4.8, '+x', RK(K.grass2)), ramp(12, -58, 16, -54, 3.2, 4.8, '-x', RK(K.grass2)),
  ramp(-10, -50, -6, -43, 1.6, 4.8, '-z', RK()), ramp(6, -50, 10, -43, 1.6, 4.8, '-z', RK()),
  // east wing -> turbine shelf, shelf -> south pad, shelf -> middle, middle -> north pad
  ramp(14, -52, 18, -45, 0, 3.2, '-z', RK(K.shelf)),
  ramp(18, -52, 22, -46, 0, 3.2, '+z', { mat: 'concrete', color: K.pad }),
  ramp(14, -18, 18, -14, 0, 1.6, '+z', RK(K.shelf)),
  ramp(18, -14, 22, -10, 1.6, 3.2, '-z', { mat: 'concrete', color: K.pad }),
  // steel catwalk between the turbine pads (over the shelf and the chasm), plank bridge over the chasm
  deck(20, -38, 24, -20, 3.2, 0.4, MT()), rail(20, -38, 20, -20, 3.2), rail(24, -38, 24, -20, 3.2),
  deck(14, -30, 18, -26, 0, 0.5, { mat: 'planks', color: 0xb89a7a }), rail(18, -30, 18, -26, 0),
  // turbine towers (decor is the visible tower; the collider can't be inked or climbed)
  solid(21, -43, 23, -41, 3.2, 36), solid(21, -18, 23, -16, 3.2, 36),
  // the bunker under the rock spine: roof over the tunnel, the room and the side door
  deck(-2, -40, 2, -36, 4.8, 0.4, { mat: 'rock', color: K.rock2 }), deck(-2, -30, 2, -26, 4.8, 0.4, { mat: 'rock', color: K.rock2 }),
  deck(-6, -36, 6, -30, 4.8, 0.4, { mat: 'rock', color: K.rock2 }), deck(6, -34, 8, -32, 4.8, 0.4, { mat: 'rock', color: K.rock2 }),
  ramp(-6, -47, -2, -40, 1.6, 4.8, '+z', RK()), ramp(2, -26, 6, -19, 1.6, 4.8, '-z', RK()),
  box(-4.5, -34.6, -2.6, -33.4, 1.6, 2.6, MT(0x8a929e)), box(2.6, -32.6, 4.5, -31.4, 1.6, 2.6, MT(0x8a929e)),
  // radar ridge: platform + ramp, exits down to the west lane and the middle
  box(-26, -36, -20, -30, 3.2, 4.8, { mat: 'concrete', color: K.pad }), ramp(-20, -36, -16, -32, 3.2, 4.8, '-x', { mat: 'concrete', color: K.pad }),
  ramp(-16, -30, -12, -24, 1.6, 3.2, '-x', RK()), ramp(-26, -20, -22, -14, 1.6, 3.2, '-z', RK()),
  solid(-29, -57, -25, -53, 3.2, 24), solid(-23.35, -33.35, -22.65, -32.65, 4.8, 7.6), // lighthouse, radar mast
  // weather hut in the middle-west, roof reached by a ramp along its south side
  ...room(-22, -12, -14, -6, { y: 1.6, h: 2.8, doors: { s: [[-17, -14.6]], n: [[-20, -17]], e: [[-10.2, -7.8]] }, wall: { mat: 'plain', color: K.hut }, top: MT(0xb7bec8) }),
  ramp(-22, -19, -17, -12, 1.6, 4.8, '+z', RK()),
  box(-20.6, -10.6, -18.6, -9.4, 1.6, 2.4, { mat: 'wood' }),
  // cover: rocks, crates, sandbag walls
  box(8, -12, 10.5, -10, 1.6, 3.0, { mat: 'rock', color: K.rock }), box(-12, -4, -9.5, -2, 1.6, 2.6, { mat: 'rock', color: K.rock }),
  box(16, -7, 18, -4, 1.6, 2.8, { mat: 'rock', color: K.rock }), box(-6, -12, -3, -11, 1.6, 2.5, { mat: 'concrete', color: 0xa8acb0 }),
  box(-1.5, -48, 1.5, -46.8, 1.6, 2.6, { mat: 'wood' }), box(-26, -50, -23, -48.8, 3.2, 4.1, { mat: 'concrete', color: 0xa8acb0 }),
  box(10, -24, 12, -21.5, 1.6, 2.8, { mat: 'rock', color: K.rock }), box(-13.5, -36, -11, -34.8, 1.6, 2.5, { mat: 'wood' }),
  box(26, -44, 28, -42, 0, 1.2, { mat: 'wood' }), box(16, -36, 18, -34, 0, 1.0, { mat: 'rock', color: K.rock }), box(15, -24, 17, -22.8, 0, 1.0, { mat: 'concrete', color: 0xa8acb0 }),
);
// the blowhole bridge (centre)
S.push(deck(-2, -6, 2, 6, 1.6, 0.6, MT(0xb0b8c4)));
M.push(rail(-2, -6, -2, 6, 1.6)); // its point mirror is the other rail

export const GALE = {
  name: 'Gale Point',
  blurb: 'Stormy cliff-top wind farm: a bunker through the rock, a turbine catwalk and a blowhole',
  quip: 'Gale Point in a storm. Mind the blowhole, and watch out for snipers on the radar ridge!',
  sky: {
    zenith: 0x2d5680, horizon: 0xb8d4d8, ground: 0x4a6470, sun: 0xfff0d2, sunDir: [0.42, 0.6, 0.4],
    cloud: 0xc9d8e0, cloudShade: 0x587690, clouds: 0.95, sunI: 3.7, hemiSky: 0xc4e0f4, hemiGround: 0x74826a, hemiI: 0.95,
    fog: 0x9cbac6, fogD: 0.0042, exposure: 1.06,
  },
  water: 0x2a7080,
  killY: -6,
  half: { minX: -32, maxX: 32, minZ: -62, maxZ: 62 },
  spawnZ: 58.5, spawnY: 5.6,
  modes: { zones: [[8, -10, 16, -2, 1.6], [-16, 2, -8, 10, 1.6]], hoop: { x: -6, z: -19.5, y: 1.6, r: 3.4 }, tip: [-4, 1.6, -10] },
  map: { bg: 0x2b4a5a },
  sym: S,
  mirrored: M,
  decor: buildGaleDecor,
};

// ---------------------------------------------------------------------------
function uvBox(w, h, d, tile) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const sc = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * sc[f][0] / tile, uv.getY(i) * sc[f][1] / tile); }
  return g;
}

function buildGaleDecor(scene, def, env) {
  const group = decorGroup(scene);
  const r = rng(808);
  const anim = [];
  env.addWater(-26, def.water);
  spawnPads(group, def);
  railings(group, allEntries(def));
  const entries = allEntries(def);
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const white = std(0xf2f2ee, 0.5, 0.1), dark = std(0x2b3140, 0.6, 0.4), steel = std(0xb8c0cc, 0.35, 0.8), redM = std(K.red, 0.5, 0.1);
  const rockTex = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#8c8a86'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) { const v = 100 + r() * 70; x.fillStyle = `rgba(${v},${v * 0.98},${v * 0.95},${0.2 + r() * 0.3})`; x.fillRect(r() * w, r() * h, 2 + r() * 14, 1 + r() * 5); }
    for (let i = 0; i < 30; i++) { x.strokeStyle = 'rgba(40,40,44,.35)'; x.lineWidth = 1 + r() * 2; x.beginPath(); let px = r() * w, py = r() * h; x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += (r() - 0.5) * 40; py += r() * 30; x.lineTo(px, py); } x.stroke(); }
  });
  const cliff = std(0xffffff, 0.95, 0, { map: rockTex });

  // ---- cliffs under every terrain slab down to the sea, with boulders at the waterline
  for (const e of entries.filter((e) => e.kind === 'box' && e.min[1] <= SLAB + 0.01)) {
    const w = e.max[0] - e.min[0] + 0.04, d = e.max[2] - e.min[2] + 0.04, h = SLAB + 0.02 - -27;
    const m = new THREE.Mesh(uvBox(w, h, d, 9), cliff);
    m.position.set((e.min[0] + e.max[0]) / 2, -27 + h / 2, (e.min[2] + e.max[2]) / 2);
    group.add(m);
  }
  const boulders = [];
  for (let i = 0; i < 120; i++) {
    const a = r() * Math.PI * 2, d = 0.5 + r() * 0.5;
    const x = Math.cos(a) * (36 + r() * 10) * d * 1.3, z = Math.sin(a) * (66 + r() * 10);
    boulders.push({ p: [x, -26.5 - r() * 1.5, z], s: [2 + r() * 3.5, 1.5 + r() * 3, 2 + r() * 3.5], ry: r() * 6, rx: r() });
  }
  instanced(group, new THREE.DodecahedronGeometry(1, 0), std(0x6a6a70, 0.95, 0, { flatShading: true }), boulders);
  // surf foam rings around the headland
  const foam = [];
  for (let i = 0; i < 90; i++) { const a = (i / 90) * Math.PI * 2; foam.push({ p: [Math.cos(a) * (38 + r() * 6), -25.9, Math.sin(a) * (68 + r() * 6)], s: [8 + r() * 8, 1, 3 + r() * 3], ry: -a + Math.PI / 2, ph: r() * 6 }); }
  const foamMesh = instanced(group, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe8f0f4, transparent: true, opacity: 0.6, depthWrite: false }), foam);
  anim.push((t) => { if (foamMesh) foamMesh.material.opacity = 0.35 + Math.sin(t * 1.3) * 0.2; });
  // wind-blown grass tufts on the grassy tops (kept away from edges and walls)
  const tufts = [];
  for (const e of entries) {
    if (e.kind !== 'box' || e.opts.topMat !== 'turf') continue;
    const [x0, , z0] = e.min, [x1, y1, z1] = e.max;
    const n = Math.floor((x1 - x0) * (z1 - z0) / 10);
    for (let k = 0; k < n; k++) {
      const x = x0 + 0.4 + r() * (x1 - x0 - 0.8), z = z0 + 0.4 + r() * (z1 - z0 - 0.8);
      if (entries.some((o) => o !== e && o.opts.render !== false && x > o.min[0] - 0.3 && x < o.max[0] + 0.3 && z > o.min[2] - 0.3 && z < o.max[2] + 0.3 && o.max[1] > y1 + 0.01 && o.min[1] < y1 + 1)) continue;
      tufts.push({ p: [x, y1, z], s: [0.5 + r() * 0.5, 0.35 + r() * 0.35, 0.5 + r() * 0.5], ry: r() * 6, ph: r() * 6 });
    }
  }
  // two crossed cards with an alpha-cut blade texture per tuft
  const bladeTex = canvasTex(64, 64, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    for (let k = 0; k < 14; k++) {
      const bx = 6 + r() * 52, top = 4 + r() * 30, lean = (r() - 0.3) * 14;
      x.fillStyle = ['#7f9a5c', '#93ad6a', '#6d8a50', '#a8b878'][k % 4];
      x.beginPath(); x.moveTo(bx - 2.5, h); x.quadraticCurveTo(bx + lean * 0.4, (h + top) / 2, bx + lean, top); x.lineTo(bx + 2.5, h); x.fill();
    }
  }, { repeat: false });
  const card = new THREE.PlaneGeometry(1, 1); card.translate(0, 0.5, 0);
  const card2 = card.clone().rotateY(Math.PI / 2);
  const tuftGeo = new THREE.BufferGeometry();
  const pos = [...card.toNonIndexed().attributes.position.array, ...card2.toNonIndexed().attributes.position.array];
  const uv = [...card.toNonIndexed().attributes.uv.array, ...card2.toNonIndexed().attributes.uv.array];
  tuftGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  tuftGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  tuftGeo.computeVertexNormals();
  for (const t of tufts) { t.s = [t.s[0] * 1.6, t.s[1] * 1.5, t.s[2] * 1.6]; }
  const tuftMesh = instanced(group, tuftGeo, std(0xffffff, 0.9, 0, { side: THREE.DoubleSide, map: bladeTex, alphaTest: 0.5 }), tufts);
  if (tuftMesh) tuftMesh.userData.noAudit = true; // tufts are rooted in the turf on purpose
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s3 = new THREE.Vector3(), e3 = new THREE.Euler();
  anim.push((t) => {
    if (!tuftMesh) return;
    tufts.forEach((it, i) => {
      q.setFromEuler(e3.set(0, it.ry, Math.sin(t * 3 + it.ph) * 0.15 + 0.2));
      tuftMesh.setMatrixAt(i, m4.compose(v.set(...it.p), q, s3.set(...it.s)));
    });
    tuftMesh.instanceMatrix.needsUpdate = true;
  });

  // ---- wind turbines (two per side): towers on the pads, three blades turning in the gale
  const turbines = [];
  for (const [x, z] of [[22, -42], [22, -17]]) for (const s of [1, -1]) {
    const T = new THREE.Group(); T.position.set(x * s, 3.2, z * s); group.add(T);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.15, 34, 16), white); tower.position.y = 17; tower.castShadow = true; T.add(tower);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.17, 1.17, 0.6, 16), redM); band.position.y = 1.2; T.add(band);
    const nac = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 5), white); nac.position.set(0, 34.4, 0.6); T.add(nac);
    const rotor = new THREE.Group(); rotor.position.set(0, 34.4, 3.4); T.add(rotor);
    const hub = new THREE.Mesh(new THREE.SphereGeometry(1.0, 14, 10), white); hub.scale.z = 1.4; rotor.add(hub);
    const bladeGeo = new THREE.BoxGeometry(1.1, 15, 0.25); bladeGeo.translate(0, 8, 0);
    for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(bladeGeo, white); b.rotation.z = (i / 3) * Math.PI * 2; b.castShadow = true; rotor.add(b); const tip = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.6, 0.27), redM); tip.position.y = 14.6; b.add(tip); }
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), glow(0xff2a2a, 4)); beacon.position.set(0, 35.7, -1); T.add(beacon);
    T.rotation.y = s > 0 ? -0.5 : Math.PI - 0.5;
    turbines.push({ rotor, beacon, ph: r() * 6, sp: 0.9 + r() * 0.4 });
  }
  anim.push((t) => { for (const tb of turbines) { tb.rotor.rotation.z = -t * tb.sp + tb.ph; tb.beacon.visible = Math.sin(t * 2.4 + tb.ph) > 0; } });
  // distant turbine row along the coast
  const far = [];
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + 0.2; far.push([Math.cos(a) * 200, Math.sin(a) * 240]); }
  instanced(group, new THREE.CylinderGeometry(0.8, 1.2, 40, 10), white, far.map(([x, z]) => ({ p: [x, -6, z] })));
  const farRotors = [];
  for (const [x, z] of far) {
    const rot = new THREE.Group(); rot.position.set(x, 14.5, z); rot.lookAt(0, 14.5, 0); group.add(rot);
    const inner = new THREE.Group(); rot.add(inner);
    const bg = new THREE.BoxGeometry(1.2, 17, 0.3); bg.translate(0, 9, 0);
    for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(bg, white); b.rotation.z = (i / 3) * Math.PI * 2; inner.add(b); }
    farRotors.push(inner);
  }
  anim.push((t) => farRotors.forEach((f, i) => { f.rotation.z = t * 0.8 + i; }));

  // ---- the lighthouse on each Lighthouse Point, beam sweeping through the rain
  for (const s of [1, -1]) {
    const L = new THREE.Group(); L.position.set(-27 * s, 3.2, -55 * s); group.add(L);
    const lhTex = canvasTex(64, 256, (x, w, h) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#f4f2ec' : '#d8473a'; x.fillRect(0, i * h / 8, w, h / 8 + 1); } });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.95, 16, 18), std(0xffffff, 0.6, 0.05, { map: lhTex })); body.position.y = 8; body.castShadow = true; L.add(body);
    const gal = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.35, 18), dark); gal.position.y = 16.2; L.add(gal);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 1.8, 14), glow(0xfff2c0, 4)); lamp.position.y = 17.3; L.add(lamp);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.6, 14), redM); cap.position.y = 19; L.add(cap);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 0.4, 18), std(0x9a9a9e, 0.9, 0)); base.position.y = 0.2; L.add(base);
    const beamPivot = new THREE.Group(); beamPivot.position.y = 17.3; L.add(beamPivot);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(3.5, 36, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.035, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    beam.rotation.z = Math.PI / 2; beam.position.x = 18; beam.userData.noAudit = true; beamPivot.add(beam);
    anim.push((t) => { beamPivot.rotation.y = t * 0.7 + (s > 0 ? 0 : Math.PI); });
  }

  // ---- radar dish on the ridge platform
  const dishes = [];
  for (const s of [1, -1]) {
    const D = new THREE.Group(); D.position.set(-23 * s, 4.8, -33 * s); group.add(D);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 2.6, 10), steel); mast.position.y = 1.3; D.add(mast);
    const head = new THREE.Group(); head.position.y = 2.8; D.add(head);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(2.2, 20, 10, 0, Math.PI * 2, 0, Math.PI / 3.2), std(0xf2f2ee, 0.4, 0.3, { side: THREE.DoubleSide }));
    dish.rotation.x = -Math.PI / 2 - 0.4; head.add(dish);
    const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.8, 6), dark); feed.position.set(0, 0.6, 0.9); feed.rotation.x = 1.1; head.add(feed);
    dishes.push(head);
  }
  anim.push((t) => dishes.forEach((d, i) => { d.rotation.y = t * 0.5 + i * Math.PI; }));

  // ---- rails along the bunker spine, warning lamps at the bunker doors, sandbags
  const lampSpots = [[0, -40.6, 1], [0, -25.4, -1], [8.6, -33, 0]];
  for (const s of [1, -1]) for (const [x, z] of lampSpots) {
    const lm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.3), glow(0xffa030, 3));
    lm.position.set(x * s, 4.2, z * s); group.add(lm);
  }
  const bunkerSign = (s) => {
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.8), new THREE.MeshBasicMaterial({ map: canvasTex(256, 64, (x, w, h) => { x.fillStyle = '#f2c230'; x.fillRect(0, 0, w, h); x.fillStyle = '#26262b'; x.font = 'bold 40px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('BUNKER 7', w / 2, h / 2 + 2); }, { repeat: false }) }));
    sg.position.set(0, 3.9, -40.02 * s); sg.rotation.y = s > 0 ? Math.PI : 0; group.add(sg);
  };
  bunkerSign(1); bunkerSign(-1);

  // ---- name boards on the far headlands behind each base
  for (const s of [1, -1]) {
    const board = nameBoard(def.name, { w: 18, h: 4.4, accent: '#ff5a3c', bg: '#20262f', fg: '#f4f6f8', frame: 0x2b3140, legH: 7, size: 104 });
    board.position.set(0, -6, -71 * s); board.rotation.y = s > 0 ? 0 : Math.PI;
    group.add(board);
    const rockB = new THREE.Mesh(new THREE.CylinderGeometry(9, 11, 22, 9), cliff); rockB.position.set(0, -17, -71 * s); group.add(rockB);
  }

  // ---- rain + lightning
  const N = 2200;
  const rp = new Float32Array(N * 6);
  const rs = [];
  for (let i = 0; i < N; i++) rs.push({ x: (r() - 0.5) * 110, y: r() * 40, z: (r() - 0.5) * 150, sp: 26 + r() * 10 });
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xc8d4e0, transparent: true, opacity: 0.35, depthWrite: false }));
  rain.frustumCulled = false; rain.userData.noAudit = true; group.add(rain);
  let lastT = null;
  anim.push((t) => {
    const dt = lastT === null ? 0 : Math.min(0.1, Math.max(0, t - lastT)); lastT = t;
    const cx = env.sky.position.x, cz = env.sky.position.z;
    for (let i = 0; i < N; i++) {
      const d = rs[i];
      d.y -= d.sp * dt; if (d.y < -4) d.y += 44;
      const x = cx + d.x, z = cz + d.z;
      rp[i * 6] = x; rp[i * 6 + 1] = d.y; rp[i * 6 + 2] = z;
      rp[i * 6 + 3] = x + 0.25; rp[i * 6 + 4] = d.y + 1.1; rp[i * 6 + 5] = z + 0.1;
    }
    rg.attributes.position.needsUpdate = true;
  });
  const bolt = new THREE.Mesh(new THREE.PlaneGeometry(6, 120), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 4, 5), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  bolt.userData.noAudit = true;
  group.add(bolt);
  const hemi0 = env.hemi.intensity;
  let nextFlash = 6, flashT = -1;
  anim.push((t) => {
    if (t > nextFlash) { flashT = t; nextFlash = t + 7 + r() * 12; const a = r() * Math.PI * 2; bolt.position.set(Math.cos(a) * 260, 50, Math.sin(a) * 300); bolt.lookAt(0, 50, 0); }
    const k = flashT < 0 ? 0 : Math.max(0, 1 - (t - flashT) / 0.35) * (Math.sin((t - flashT) * 60) > -0.3 ? 1 : 0.3);
    env.hemi.intensity = hemi0 * (1 + k * 1.6);
    bolt.material.opacity = k;
  });

  return {
    group,
    update(t) { for (const f of anim) f(t); },
    setTeamColors: (a, b) => setTeamColors(group, a, b),
  };
}
