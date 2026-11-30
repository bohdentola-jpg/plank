// Tangerine Terminal: sunny container docks surrounded by water. A two-tier
// container canyon on one flank (stairs up the stacks, a catwalk across the
// top), a warehouse with a walkable roof on the other, fuel tanks by the
// spawn, water slips biting into the quay and a zig-zag loading deck in the
// middle, all under the big orange cranes.
import * as THREE from 'three';
import { rng } from '../../util.js';
import { decorGroup, spawnPads, setTeamColors, std, glow, instanced, nameBoard, canvasTex, allEntries, edgePoints, railings } from './common.js';
import { box, ramp, deck, stairs, rail, room, solid, grid } from './kit.js';
import { signTexture } from '../textures.js';

const C = { navy: 0x4a6fa5, rust: 0xc8643c, olive: 0x8a9a5b, cream: 0xe8dcc0, teal: 0x4f9da6, plum: 0x8e6c8a, orange: 0xff8a1f };
const SLAB = -3;
const CT = (c) => ({ mat: 'container', color: c });

// A half: row 0 = z -48, each char = 2 m, x from -26.
const ROWS = [
  '....qqqqqqqqqqqqqqqqqqqq..',
  '....qqqqqqqqqqqqqqqqqqqq..',
  '....qqqqqqqqqqqqqqqqqqqq..',
  '.qqqqqqqqqqqqqqqqqqqqqqq..',
  '.qqqqqqqqqqqqqqqqqqqqqqq..',
  '.qqqqqqqqqqqqqqqqqqqqqqqq.',
  '.qqqqqqqqqqqqqqqqqqqqqqqq.',
  '.qqqqqqqqqqqqqqqqqqqqqqqq.',
  '.qqqqqqqqqqqqqqqqqqqqqqqq.',
  '.qqqqqqqqqqqqqqqqqqqqqqqq.',
  '.qqqqqqqqqqqqqqqqqqqqqqqq.',
  '.qqqqqqqqqqqqqqqqqqqqqqqq.',
  '.qqqqqqqqqqqqqqqqqqqqqqqq.',
  '...qqqqqqqqqqqqqqqqqqqqqq.',
  '...qqqqqqqqqqqqqqqqqqqqqq.',
  '...qqqqqqqqqqqqqqqqqqqqqq.',
  '.qqqqqqqqqqqqqqqqqqqqqqqq.',
  '.qqqqqqqqqqqqqqqqqqqqq....',
  '.qqqqqqqqqqqqqqqqqqqqq....',
  '.qqqqqqqqqqqqqqqqqqqqq....',
  '.qqqqqqmmmmmmmmqqqqqqq....',
  '.qqqqqqmmmmmmmmqqqqqqq....',
  '.qqqqqqmmmmmmmmqqqqqqqqqq.',
  '.qqqqqqmmmmmmmmqqqqqqqqqq.',
];
const LEGEND = {
  q: { top: 0, o: { mat: 'floor' } },
  m: { top: 1.6, o: { mat: 'concrete' } },
};

const M = [...grid(ROWS, { cell: 2, x0: -26, z0: -48, legend: LEGEND, slab: SLAB })];
const S = [];
M.push(
  // spawn deck + ramps, hazard wall behind it, edge rails
  box(-7, -48, 7, -40, 0, 1.4, { mat: 'grate', base: true }),
  ramp(-7, -40, -3.5, -36, 0, 1.4, '-z', { mat: 'grate' }), ramp(3.5, -40, 7, -36, 0, 1.4, '-z', { mat: 'grate' }),
  box(-7.4, -48.4, 7.4, -48, -0.6, 2.3, { mat: 'hazard', paintable: false }),
  // the container canyon (west): two rows, a second tier, stairs up the stacks, catwalk across the top
  box(-22, -38, -19.4, -31.8, 0, 2.6, CT(C.navy)), box(-22, -31.8, -19.4, -25.6, 0, 2.6, CT(C.rust)),
  box(-22, -38, -19.4, -31.8, 2.6, 5.2, CT(C.cream)),
  box(-15, -36, -12.4, -29.8, 0, 2.6, CT(C.teal)), box(-15, -36, -12.4, -29.8, 2.6, 5.2, CT(C.olive)),
  box(-15, -26, -12.4, -19.8, 0, 2.6, CT(C.plum)),
  ...stairs(-22, -25.6, -19.4, -19.6, 0, 2.6, '-z', 6, { mat: 'grate' }),
  ...stairs(-22, -31.8, -19.4, -26.2, 2.6, 5.2, '-z', 6, { mat: 'grate' }),
  deck(-19.4, -35.4, -15, -33.4, 5.2, 0.3, { mat: 'grate' }), rail(-19.4, -35.4, -15, -35.4, 5.2), rail(-19.4, -33.4, -15, -33.4, 5.2),
  box(-12.4, -26, -11, -24.6, 0, 1.8, { mat: 'wood' }), box(-11, -26, -9.6, -24.6, 0, 1.0, { mat: 'wood' }), box(-24, -30, -22.6, -28.6, 0, 1.2, { mat: 'wood' }),
  // the warehouse (east): doors on every side, roof stairs on the north face
  ...room(10, -36, 22, -22, { h: 3.6, doors: { w: [[-31, -27]], n: [[12, 15.5]], s: [[14, 18]], e: [[-31, -28]] }, wall: { mat: 'brick', color: 0xd88a6a }, top: { mat: 'concrete', color: 0xc8c4bc } }),
  ...stairs(16, -22, 22, -16, 0, 4.0, '-z', 10, { mat: 'grate' }),
  box(13, -34, 15, -32, 0, 1.2, { mat: 'wood' }), box(13, -32, 14.4, -30.6, 0, 2.4, { mat: 'wood' }), box(17, -27, 19.6, -25.8, 0, 1.0, { mat: 'concreteDark' }),
  solid(18.5, -33.6, 20.5, -31.4, 0, 2.2),
  solid(12.5, -33.5, 13.5, -32.5, 4.0, 4.8), solid(18.5, -26.5, 19.5, -25.5, 4.0, 4.8), solid(14.5, -24.5, 15.5, -23.5, 4.0, 4.8), // roof vents
  // fuel tanks by the spawn (decor is the tank, the collider can't be inked)
  solid(13, -46, 16.6, -42.4, 0, 4.2), solid(17.4, -46, 21, -42.4, 0, 4.2),
  box(8, -38, 12, -37.4, 0, 1.0, { mat: 'concreteDark' }),
  // centre lane cover and the hoop area
  box(-6, -30, -3, -29.4, 0, 1.0, { mat: 'concreteDark' }), box(4, -17, 8, -16.4, 0, 1.0, { mat: 'concreteDark' }),
  box(-9, -17, -7.6, -15.6, 0, 1.2, { mat: 'wood' }), box(-7.6, -17, -6.2, -15.6, 0, 1.2, { mat: 'wood' }), box(-9, -17, -7.6, -15.6, 1.2, 2.4, { mat: 'wood' }),
  // the zig-zag loading deck in the middle: ramps, a container on it, bollards
  ramp(-12, -12, -8, -8, 0, 1.6, '+z', { mat: 'concrete' }), ramp(0, -12, 4, -8, 0, 1.6, '+z', { mat: 'concrete' }),
  ramp(-16, -8, -12, -4, 0, 1.6, '+x', { mat: 'concrete' }),
  box(-10, -5.5, -4, -2.9, 1.6, 4.2, { ...CT(C.orange), perch: true }),
  box(-1, -7, 0.4, -5.6, 1.6, 2.4, { mat: 'concreteDark' }),
  // east slip: a little pontoon jetty and bollards; west inlet crates
  box(10, -12, 14, -11.4, 0, 1.0, { mat: 'concreteDark' }),
  box(-19, -14, -17.6, -12.6, 0, 1.2, { mat: 'wood' }), box(-17.6, -14, -16.2, -12.6, 0, 2.4, { mat: 'wood' }),
);

// quay lamp posts (solid)
const LAMPS = [[-23.6, -10], [23.6, -20], [-10.4, -44], [-23.6, -34]];
for (const [x, z] of LAMPS) M.push(solid(x - 0.16, z - 0.16, x + 0.16, z + 0.16, 0, 7));

export const TERMINAL = {
  name: 'Tangerine Terminal',
  blurb: 'Sunny container docks: a container canyon, a warehouse with a roof walk, a zig-zag deck',
  quip: 'Tangerine Terminal? Watch the water. Every. Single. Edge.',
  sky: 'day',
  water: 0x178fa8,
  half: { minX: -26, maxX: 26, minZ: -48, maxZ: 48 },
  spawnZ: 44.5, spawnY: 1.4,
  // zone rects [x0,z0,x1,z1,y]; team A's hoop pad (team B scores there); tip-off landing spot
  modes: { zones: [[-12, -8, 4, 0, 1.6], [-4, 0, 12, 8, 1.6]], hoop: { x: 0, z: -24, y: 0, r: 3.4 }, tip: [-4, 1.6, -1.5] },
  sym: S,
  mirrored: M,
  decor: buildTerminalDecor,
};
// mooring bollards along the quay edges (solid; clear of everything else on the quay)
const BOLLARDS = [];
{
  const all = allEntries(TERMINAL);
  const clear = (x, z, r) => !all.some((o) => o.max[1] > 0.05 && o.min[1] < 1 && x > o.min[0] - r && x < o.max[0] + r && z > o.min[2] - r && z < o.max[2] + r);
  for (const e of edgePoints(TERMINAL, { spacing: 9, floorBottom: -2.5 })) {
    const x = e.x - e.nx * 0.45, z = e.z - e.nz * 0.45;
    if (z < 0 && clear(x, z, 0.35)) BOLLARDS.push([x, z]);
  }
  for (const [x, z] of BOLLARDS) M.push(solid(x - 0.26, z - 0.26, x + 0.26, z + 0.26, 0, 0.6));
}

// ---------------------------------------------------------------------------
function windowTexture(r) {
  return canvasTex(128, 128, (x) => {
    x.fillStyle = '#f4f1ec'; x.fillRect(0, 0, 128, 128);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { x.fillStyle = r() < 0.25 ? '#9fc4e8' : '#6f8cb0'; x.fillRect(i * 32 + 6, j * 32 + 7, 20, 19); }
  });
}

function buildTerminalDecor(scene, def, env) {
  const group = decorGroup(scene);
  const r = rng(42);
  const anim = [];
  env.addWater(-1.15, def.water);
  spawnPads(group, def);
  railings(group, allEntries(def));
  const entries = allEntries(def);
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const craneMat = std(C.orange, 0.5, 0.4), craneDark = std(0x30343f, 0.6, 0.4), dark = std(0x2d3040, 0.5, 0.6);

  // ---- pilings + tyre bumpers along the quay edges
  const edges = edgePoints(def, { spacing: 3.2, floorBottom: -2.5 });
  instanced(group, new THREE.CylinderGeometry(0.32, 0.36, 5, 10), std(0x5b4a3e, 0.9, 0), edges.map((e) => ({ p: [e.x + e.nx * 0.3, -3.2, e.z + e.nz * 0.3] })));
  instanced(group, new THREE.TorusGeometry(0.42, 0.16, 8, 16), std(0x24262c, 0.9, 0), edges.filter((_, i) => i % 3 === 1).map((e) => ({ p: [e.x + e.nx * 0.2, -0.9, e.z + e.nz * 0.2], ry: Math.atan2(e.nx, e.nz) })));
  // bollards on the quay edge (small, out of the way)
  const bollards = BOLLARDS.flatMap(([x, z]) => [{ p: [x, 0.3, z] }, { p: [-x, 0.3, -z] }]);
  instanced(group, new THREE.CylinderGeometry(0.22, 0.28, 0.6, 10), std(0x30343f, 0.5, 0.5), bollards);

  // ---- the big gantry crane straddling the middle (legs stand in the water)
  {
    const G = new THREE.Group(); group.add(G);
    for (const s of [1, -1]) {
      for (const dz of [-6, 6]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(1.4, 26, 1.4), craneMat); leg.position.set(31 * s, 11.8, dz); leg.castShadow = true; G.add(leg); }
      const foot = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 14), craneDark); foot.position.set(31 * s, -0.9, 0); G.add(foot);
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 12), craneMat); brace.position.set(31 * s, 8, 0); G.add(brace);
    }
    for (const dz of [-6, 6]) { const beam = new THREE.Mesh(new THREE.BoxGeometry(64, 1.8, 1.6), craneMat); beam.position.set(0, 25.5, dz); beam.castShadow = true; G.add(beam); }
    const trolley = new THREE.Group(); G.add(trolley);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(4, 2.6, 14), craneDark); cab.position.y = 23.6; trolley.add(cab);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 9, 6), craneDark); cable.position.y = 17.8; trolley.add(cable);
    const box2 = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.6, 2.6), std(C.teal, 0.5, 0.3)); box2.position.y = 12.2; box2.castShadow = true; trolley.add(box2);
    anim.push((t) => { trolley.position.x = Math.sin(t * 0.07) * 22; });
  }
  // ---- harbour cranes off-stage
  for (const [x, z, rot] of [[-42, -14, 0.3], [42, 14, Math.PI + 0.3]]) {
    const c = new THREE.Group();
    for (const [lx, lz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(1, 22, 1), craneMat); leg.position.set(lx, 10, lz); leg.castShadow = true; c.add(leg); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(8, 2.5, 8), craneMat); top.position.y = 22; c.add(top);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(3, 2.4, 3), craneDark); cab.position.set(0, 24.4, 0); c.add(cab);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 44), craneMat); boom.position.set(0, 24, 12); c.add(boom);
    for (let i = -3; i <= 3; i++) { const brace = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 8.5), craneMat); brace.position.set(-3, 3 + (i + 3) * 2.6, 0); brace.rotation.x = 0.6 * (i % 2 ? 1 : -1); c.add(brace); const b2 = brace.clone(); b2.position.x = 3; c.add(b2); }
    c.position.set(x, -1.2, z); c.rotation.y = rot;
    group.add(c);
  }
  // ---- container stacks on the outer piers
  const contCols = [C.navy, C.rust, C.olive, C.cream, C.teal, C.plum];
  const cont = [];
  for (const side of [-1, 1]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(14, 2, 90), std(0x8d8a86, 0.9, 0));
    pier.position.set(side * 52, -0.6, 0); pier.receiveShadow = true; group.add(pier);
    for (let i = 0; i < 24; i++) {
      const col = i % 3, row = Math.floor(i / 3), h = Math.floor(r() * 3) + 1;
      for (let k = 0; k < h; k++) cont.push({ p: [side * (48 + col * 3), 0.4 + 1.3 + k * 2.6, -38 + row * 9.8], s: [2.6, 2.6, 6.2], c: contCols[Math.floor(r() * contCols.length)] });
    }
  }
  instanced(group, boxGeo, std(0xffffff, 0.55, 0.3), cont, { shadow: true });
  // ---- distant skyline
  const bMats = [0xbfc9d9, 0xd9c6b8, 0xaab8c8, 0xc7d3cf, 0xe0d6e8];
  const win = windowTexture(r);
  const bld = bMats.map(() => []);
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * Math.PI * 2 + r() * 0.05, dist = 200 + r() * 90;
    const w = 12 + r() * 22, h = 18 + Math.pow(r(), 2) * 90, d = 12 + r() * 20;
    bld[i % bMats.length].push({ p: [Math.cos(a) * dist, -2 + h / 2, Math.sin(a) * dist], s: [w, h, d], ry: r() * Math.PI });
  }
  bMats.forEach((c, i) => { const t = win.clone(); t.needsUpdate = true; t.repeat.set(3 + i, 6 + i * 2); instanced(group, boxGeo, std(c, 0.7, 0.1, { map: t }), bld[i]); });

  // ---- fuel tanks (match their colliders), warehouse signage + roof vents, lamp posts on the quay
  for (const e of entries.filter((e) => e.opts.render === false && Math.abs(e.max[1] - 4.2) < 0.01)) {
    const cx = (e.min[0] + e.max[0]) / 2, cz = (e.min[2] + e.max[2]) / 2, rad = (e.max[0] - e.min[0]) / 2;
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, 4.2, 24), std(0xf2f0ea, 0.4, 0.3)); tank.position.set(cx, 2.1, cz); tank.castShadow = true; group.add(tank);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(rad + 0.02, rad + 0.02, 0.5, 24), std(C.orange, 0.5, 0.2)); band.position.set(cx, 3.2, cz); group.add(band);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.9, rad, 0.4, 24), std(0xd8d6d0, 0.4, 0.3)); cap.position.set(cx, 4.4, cz); group.add(cap);
  }
  for (const e of entries.filter((e) => e.opts.render === false && Math.abs(e.max[1] - 2.2) < 0.01)) { // forklift
    const cx = (e.min[0] + e.max[0]) / 2, cz = (e.min[2] + e.max[2]) / 2;
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.2, 2.0), std(0xf2c230, 0.5, 0.3)); body.position.set(cx, 0.9, cz); group.add(body);
    const mast = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 0.15), dark); mast.position.set(cx, 1.1, cz - 1.05); group.add(mast);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 1.6), dark); roof.position.set(cx, 2.15, cz + 0.1); group.add(roof);
  }
  for (const s of [1, -1]) {
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.4), new THREE.MeshBasicMaterial({ map: signTexture('WAREHOUSE 3', { w: 512, h: 102, size: 60, accent: '#ff8a1f' }) }));
    sg.position.set(9.97 * s, 3.0, -24.5 * s); sg.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; group.add(sg);
  }
  instanced(group, new THREE.CylinderGeometry(0.5, 0.5, 0.8, 12), std(0xb8bcc4, 0.4, 0.7), [[13, -33], [19, -26], [15, -24]].flatMap(([x, z]) => [{ p: [x, 4.4, z] }, { p: [-x, 4.4, -z] }]));
  const lampMat = std(0x2d3040, 0.5, 0.6), bulbMat = glow(0xfff2c0, 3);
  const lampSpots = LAMPS;
  const lamps = lampSpots.flatMap(([x, z]) => [[x, z], [-x, -z]]);
  instanced(group, new THREE.CylinderGeometry(0.12, 0.16, 7, 10), lampMat, lamps.map(([x, z]) => ({ p: [x, 3.5, z] })));
  instanced(group, new THREE.SphereGeometry(0.28, 12, 10), bulbMat, lamps.map(([x, z]) => ({ p: [x, 7.1, z] })));

  // ---- buoys
  const buoys = [];
  for (let i = 0; i < 12; i++) {
    const b = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 1.4, 14), std(i % 2 ? 0xff4d4d : 0xffffff, 0.5, 0)); b.add(body);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.8, 12), std(0xffd23f, 0.5, 0)); cap.position.y = 1.1; b.add(cap);
    const a = r() * Math.PI * 2;
    b.position.set(Math.cos(a) * (34 + r() * 25), -1.2, Math.sin(a) * (56 + r() * 20));
    b.userData.phase = r() * 6;
    group.add(b); buoys.push(b);
  }
  anim.push((t) => { for (const b of buoys) { b.position.y = -1.3 + Math.sin(t * 1.3 + b.userData.phase) * 0.15; b.rotation.z = Math.sin(t * 0.9 + b.userData.phase) * 0.12; } });

  // ---- name boards on the outer piers
  for (const s of [1, -1]) {
    const board = nameBoard(def.name, { w: 16, h: 4, accent: '#ff8a1f', bg: '#1b1e2b', fg: '#ffffff', frame: 0x2d3040, legH: 7, size: 100 });
    board.position.set(s * 45, 0.4, 0); board.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
    group.add(board);
  }

  return {
    group,
    update(t) { for (const f of anim) f(t); },
    setTeamColors: (a, b) => setTeamColors(group, a, b),
  };
}
