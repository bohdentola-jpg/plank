// Rivet Railyard: a freight yard between two canals at sunset. Two parked
// trains split each half into lanes (squeeze through the gaps, walk through
// the open boxcar, swim under the wagons or climb on top), a footbridge
// crosses the first train onto the covered platform, a signal box stands on
// stilts by the water, a coal heap and the water tower guard the other flank,
// and the middle is the old turntable pit.
import * as THREE from 'three';
import { rng } from '../../util.js';
import { decorGroup, spawnPads, setTeamColors, std, glow, instanced, nameBoard, canvasTex, allEntries, edgePoints, railings } from './common.js';
import { box, ramp, deck, stairs, rail, room, solid, grid } from './kit.js';

const K = {
  gravel: 0xd8cdbf, pave: 0xe6e0d6, dock: 0xd9d4ca, brick: 0xd88a6a, office: 0xf0e6d6, plat: 0xe4ddd2, pit: 0xb8b0a6, coal: 0x6a6460,
  red: 0xc8503c, blue: 0x4a6fa5, green: 0x5f8a5a, ochre: 0xd8a040, tank: 0x3a3f4a, signal: 0xe8dcc0,
};
const SLAB = -2.5;

// A half: row 0 = z -64, each char = 2 m, x from -34.
const ROWS = [
  '.WWWWWWWgggfllllllllllfggggOOOOOO.',
  '.WWWWWWWgggfllllllllllfggggOOOOOO.',
  '.WWWWWWWgggfllllllllllfggggOOOOOO.',
  '.WWWWWWWgggfllllllllllfggggOOOOOO.',
  '.WWWWWWWgggffffffffffffgggggggggg.',
  '.ggggggggggffffffffffffgggggggggg.',
  '.ggggggggggffffffffffffgggggggggg.',
  '.gggggggggggggggggggggggggggggg...',
  '.gggggggggggggggggggggggggggggg...',
  '.....gggggggggggggggggggggggggg...',
  '.....gppppppppppppppppppppppggg...',
  '.....gppppppppppppppppppppppggg...',
  '.gggggppppppppppppppppppppppggggg.',
  '.gggggffffffffffffffffffffffggggg.',
  '.gggggggggggggggggggggggggggggggg.',
  '.gggggggggggggggggggggggggggggggg.',
  '.gggggggggggggggggggggggggggggggg.',
  '....ggggggggggggggggggggggggggggg.',
  '....ggggggggggggggggggggggggggggg.',
  '....ggggggggggggggggggggggrrrrrgg.',
  '....ggggggggggggggggggggggrrrrrgg.',
  '....ggggggggggggggggggggggrrrrrgg.',
  '....ggggggggggggggggggggggrrrrrgg.',
  '....ggggggggggggggggggggggggggggg.',
  '.gggggggggggggggggggggggggggggggg.',
  '.gggggggggggggggggggggggggggggggg.',
  '.ggggggggggggggggggggggggggg......',
  '.gggggggggggkkkkkkkkkkgggggg......',
  '.gggggggggggkkkkkkkkkkgggggg......',
  '.gggggggggggkkkkkkkkkkgggggg......',
  '.gggggggggggkkkkkkkkkkgggggg......',
  '.gggggggggggkkkkkkkkkkgggggg......',
];
const LEGEND = {
  g: { top: 0, o: { mat: 'gravel', color: K.gravel } },
  f: { top: 0, o: { mat: 'floor', color: K.pave } },
  l: { top: 1.6, o: { mat: 'concrete', color: K.dock } },
  W: { top: 4.4, o: { mat: 'brick', color: K.brick, topMat: 'concrete', topColor: 0xb8b2aa } },
  O: { top: 3.2, o: { mat: 'facade2', color: K.office, topMat: 'concrete', topColor: 0xc8c2b8 } },
  p: { top: 1.2, o: { mat: 'concrete', color: K.plat } },
  k: { top: -0.9, o: { mat: 'concrete', color: K.pit } },
  r: { top: 2.4, o: { mat: 'gravel', color: K.coal } },
};

// A freight wagon on a track running along x: body from y0 to top (you can
// swim under it between the bogies). Returns its level entries.
function wagon(x0, x1, zc, top, o, { y0 = 1.0, perch = true, hollow = false } = {}) {
  const out = [];
  const z0 = zc - 1.5, z1 = zc + 1.5;
  if (hollow) {
    // an open boxcar: floor, end walls, roof, side doors in the middle
    const dm = (x0 + x1) / 2;
    out.push(deck(x0, z0, x1, z1, y0 + 0.2, 0.2, o));
    out.push(...room(x0, z0, x1, z1, { y: y0 + 0.2, h: top - y0 - 0.45, t: 0.25, roofT: 0.25, doors: { s: [[dm - 1.6, dm + 1.6]], n: [[dm - 1.6, dm + 1.6]] }, wall: o, top: { ...o, perch }, lintel: false }));
  } else out.push(box(x0, z0, x1, z1, y0, top, { bottom: true, perch, ...o }));
  for (const bx of [x0 + 0.8, x1 - 2.4]) out.push(solid(bx, z0 + 0.3, bx + 1.6, z1 - 0.3, 0, y0));
  return out;
}

const M = [...grid(ROWS, { cell: 2, x0: -34, z0: -64, legend: LEGEND, slab: SLAB })];
const S = [];
const CT = (c) => ({ mat: 'container', color: c });
M.push(
  // spawn dock
  box(-10.4, -64.4, 10.4, -64, SLAB, 3.0, { mat: 'concrete', color: 0x8a8680, paintable: false }),
  ramp(-10, -55, -6, -51, 0, 1.6, '-z', { mat: 'concrete', color: K.dock }), ramp(6, -55, 10, -51, 0, 1.6, '-z', { mat: 'concrete', color: K.dock }),
  box(-12, -61, -10, -59, 0, 0.8, { mat: 'concrete', color: K.dock }), box(10, -61, 12, -59, 0, 0.8, { mat: 'concrete', color: K.dock }),
  // warehouse roof stairs, office stairs
  ...stairs(-18, -62, -14, -54, 0, 4.4, '-z', 11, { mat: 'concrete', color: 0xc8c2b8 }),
  ...stairs(28, -56, 32, -51, 0, 3.2, '-z', 8, { mat: 'concrete', color: 0xc8c2b8 }),
  // footbridge over the first train onto the platform
  ...stairs(12, -62, 16, -54, 0, 4.2, '+z', 10, { mat: 'metal', color: 0x9aa6b8 }),
  deck(12, -54, 16, -44, 4.2, 0.4, { mat: 'metal', color: 0x9aa6b8 }), rail(12, -54, 12, -44, 4.2), rail(16, -54, 16, -44, 4.2),
  ...stairs(12, -44, 16, -38, 1.2, 4.2, '-z', 7, { mat: 'metal', color: 0x9aa6b8 }),
  // platform canopy (on posts) — out of the footbridge's way
  deck(-22, -43, 10, -39, 5.4, 0.25, { mat: 'metal', color: 0x7a8a9a, perch: true }), deck(18, -43, 22, -39, 5.4, 0.25, { mat: 'metal', color: 0x7a8a9a, perch: true }),
  // train 1 (z -49): boxcar, open boxcar (walk through), tanker, hopper
  ...wagon(-30, -21, -49, 4.2, CT(K.red)),
  ...wagon(-18, -6, -49, 4.2, CT(K.blue), { hollow: true, y0: 0.8 }),
  box(-13.5, -52, -10.5, -50.5, 0, 0.5, { mat: 'wood' }), box(-13.5, -47.5, -10.5, -46, 0, 0.5, { mat: 'wood' }),
  ...wagon(2, 11, -49, 3.8, { render: false, paintable: false }, { perch: false }),
  ...wagon(18, 28, -49, 3.6, CT(K.ochre)),
  // train 2 (z -33): flatcar, tanker, boxcar, locomotive
  ...wagon(-30, -18, -33, 1.05, { mat: 'wood', color: 0xa8846a }, { perch: false, y0: 0.7 }),
  ...wagon(-12, 0, -33, 3.8, { render: false, paintable: false }, { perch: false }),
  ...wagon(6, 16, -33, 4.2, CT(K.green)),
  ...wagon(20, 30, -33, 4.0, CT(0xe8b440)),
  // signal box on stilts by the canal (walk under it, or climb the stairs and snipe from the windows)
  deck(-26, -26, -18, -18, 3.2, 0.3, { mat: 'wood', color: 0x9a7a5a }),
  ...room(-26, -26, -18, -18, { y: 3.2, h: 2.8, t: 0.3, doors: { e: [[-24, -21]], n: [[-24.5, -19.5]], s: [[-24.5, -19.5]] }, wall: { mat: 'plain', color: K.signal }, top: { mat: 'metal', color: 0x6a4a3a, perch: true } }),
  box(-24.5, -18.3, -19.5, -18, 3.2, 4.2, { mat: 'plain', color: K.signal }), box(-24.5, -26, -19.5, -25.7, 3.2, 4.2, { mat: 'plain', color: K.signal }),
  ...stairs(-18, -24, -13.2, -21, 0, 3.2, '-x', 8, { mat: 'wood', color: 0x9a7a5a }),
  solid(-26, -26, -25.5, -25.5, 0, 2.9), solid(-18.5, -26, -18, -25.5, 0, 2.9), solid(-26, -18.5, -25.5, -18, 0, 2.9), solid(-18.5, -18.5, -18, -18, 0, 2.9),
  // coal heap ramps, water tower legs
  ramp(13, -24, 18, -20, 0, 2.4, '+x', { mat: 'gravel', color: K.coal }), ramp(20, -18, 24, -13, 0, 2.4, '-z', { mat: 'gravel', color: K.coal }),
  solid(24, -16.5, 24.6, -15.9, 0, 9), solid(29.4, -16.5, 30, -15.9, 0, 9), solid(24, -13.1, 24.6, -12.5, 0, 9), solid(29.4, -13.1, 30, -12.5, 0, 9),
  // turntable pit ramps (their mirrors give the other two)
  ramp(-4, -10, 0, -7, -0.9, 0, '-z', { mat: 'concrete', color: K.pit }), ramp(-10, -7, -7, -3, -0.9, 0, '-x', { mat: 'concrete', color: K.pit }),
  // roundhouse wall stubs, crates, buffer stops, cable drums
  box(-24, -8, -15, -7, 0, 3.0, { mat: 'brick', color: K.brick, perch: true }), box(-24, -7, -23, -2, 0, 3.0, { mat: 'brick', color: K.brick, perch: true }),
  box(14, -9, 16, -7, 0, 1.2, { mat: 'wood' }), box(14, -7, 15.4, -5.6, 0, 2.2, { mat: 'wood' }),
  box(-30, -40, -28, -38, 0, 1.4, { mat: 'concrete', color: 0xb8b0a6 }),
  box(26, -40, 28, -37.6, 0, 1.2, { mat: 'wood' }),
  box(-8, -28, -5, -26.8, 0, 1.0, { mat: 'concrete', color: 0xb8b0a6 }), box(2, -18, 4, -16, 0, 1.6, { mat: 'wood' }),
  box(-16, -15, -13.6, -13.8, 0, 1.0, { mat: 'concrete', color: 0xb8b0a6 }),
  box(-6, -46, -3, -45, 1.2, 2.2, { mat: 'wood', color: 0x8a6a4a }), box(4, -42, 6, -40.6, 1.2, 2.0, { mat: 'plain', color: 0xd8473a }),
);
for (const x of [-20, -9, 2]) M.push(solid(x, -41.3, x + 0.4, -40.7, 1.2, 5.15));
M.push(solid(19.8, -41.3, 20.2, -40.7, 1.2, 5.15), solid(-31.65, -36.65, -31.35, -36.35, 0, 6), solid(23.7, -33.3, 24.3, -32.7, 4.0, 4.8)); // signal gantry mast, loco stack
// the turntable bridge across the pit
S.push(deck(-10, -1.5, 10, 1.5, 0, 0.25, { mat: 'metal', color: 0x8a96a6 })); // thin enough to swim under (0.65 m gap)

export const RAILYARD = {
  name: 'Rivet Railyard',
  blurb: 'Freight yard at sunset: weave between parked trains, cross the footbridge, hold the turntable',
  quip: 'Rivet Railyard! Swim under the wagons to sneak past, the turntable pit is the zone.',
  sky: {
    zenith: 0x34479a, horizon: 0xffa868, ground: 0x5a4a50, sun: 0xffb27a, sunDir: [0.7, 0.2, -0.3],
    cloud: 0xffcfa8, cloudShade: 0xa85a6a, clouds: 0.7, sunI: 3.6, hemiSky: 0xffd8c0, hemiGround: 0x6a5048, hemiI: 0.5,
    fog: 0xe0a080, fogD: 0.0022,
  },
  water: 0x3a6a7a,
  killY: -1.3,
  half: { minX: -34, maxX: 34, minZ: -64, maxZ: 64 },
  spawnZ: 60, spawnY: 1.6,
  modes: { zones: [[-7, -7, 7, 7, -0.9]], hoop: { x: 8, z: -22, y: 0, r: 3.4 }, tip: [-4, 0, -14] },
  map: { bg: 0x3a6a7a },
  sym: S,
  mirrored: M,
  decor: buildRailyardDecor,
};

// ---------------------------------------------------------------------------
function buildRailyardDecor(scene, def, env) {
  const group = decorGroup(scene);
  const r = rng(2468);
  const anim = [];
  env.addWater(-1.15, def.water);
  spawnPads(group, def);
  railings(group, allEntries(def));
  const entries = allEntries(def);
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const steel = std(0x8a8f98, 0.35, 0.85), dark = std(0x26282e, 0.7, 0.4), sleeperM = std(0x5a4636, 0.9, 0);
  const tankM = std(K.tank, 0.4, 0.5), white = std(0xf2eee6, 0.5, 0.1);

  // ---- tracks: two rails + sleepers along x for each train line (both halves) and the turntable
  const rails = [], sleepers = [];
  for (const zc of [-49, -33, 33, 49]) {
    for (const dz of [-0.72, 0.72]) rails.push({ p: [0, 0.08, zc + dz], s: [64, 0.16, 0.12] });
    for (let x = -31.5; x <= 31.5; x += 1.4) sleepers.push({ p: [x, 0.04, zc], s: [0.35, 0.08, 2.4] });
  }
  for (const dz of [-0.72, 0.72]) rails.push({ p: [0, 0.08 + 0.0, dz], s: [20, 0.16, 0.12] });
  instanced(group, boxGeo, steel, rails.map((it) => ({ ...it, p: [it.p[0], it.p[1] + (Math.abs(it.p[2]) < 2 ? 0 : 0), it.p[2]] })).filter((it) => Math.abs(it.p[2]) > 2), {});
  instanced(group, boxGeo, sleeperM, sleepers);
  // rails on the turntable bridge
  instanced(group, boxGeo, steel, [-0.72, 0.72].map((dz) => ({ p: [0, 0.08, dz], s: [19.6, 0.16, 0.12] })));

  // ---- wagon dressing: bogies, couplers, ribs and doors on the boxcars, tanker barrels, the locomotive
  const wagons = [];
  for (const e of entries) if (e.kind === 'box' && e.opts.render === false && (Math.abs(e.max[1] - 1.0) < 0.01 || Math.abs(e.max[1] - 0.7) < 0.01) && e.min[1] === 0 && e.max[0] - e.min[0] < 1.7) wagons.push(e);
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.2, 14); wheelGeo.rotateX(Math.PI / 2);
  const wheels = [], frames = [];
  for (const b of wagons) {
    const cx = (b.min[0] + b.max[0]) / 2, zc = (b.min[2] + b.max[2]) / 2, top = b.max[1];
    const wr = Math.min(0.42, top * 0.42), k = wr / 0.42; // wheels + frame fit under the wagon floor
    frames.push({ p: [cx, top - 0.2 * k, zc], s: [1.6, 0.3 * k, 2.2] });
    for (const dx of [-0.45, 0.45]) for (const dz of [-0.82, 0.82]) wheels.push({ p: [cx + dx, wr, zc + dz], s: k });
  }
  instanced(group, wheelGeo, dark, wheels);
  instanced(group, boxGeo, dark, frames);
  const bodies = entries.filter((e) => e.kind === 'box' && (e.opts.mat === 'container' || (e.opts.mat === 'wood' && Math.abs(e.min[1] - 0.7) < 0.01)) && e.max[0] - e.min[0] > 8);
  const ribs = [], couplers = [];
  for (const e of bodies) {
    const [x0, y0, z0] = e.min, [x1, y1, z1] = e.max;
    couplers.push({ p: [x0 - 0.3, y0 + 0.2, (z0 + z1) / 2], s: [0.6, 0.25, 0.3] }, { p: [x1 + 0.3, y0 + 0.2, (z0 + z1) / 2], s: [0.6, 0.25, 0.3] });
    if (e.opts.mat !== 'container') continue;
    for (let x = x0 + 1; x < x1 - 0.5; x += 1.5) for (const z of [z0 - 0.04, z1 + 0.04]) ribs.push({ p: [x, (y0 + y1) / 2, z], s: [0.1, y1 - y0 - 0.1, 0.08] });
  }
  instanced(group, boxGeo, dark, couplers);
  instanced(group, boxGeo, std(0x000000, 0.6, 0.3, { transparent: true, opacity: 0.18 }), ribs);
  // tankers (their colliders are invisible boxes): barrel, dome, walkway
  for (const e of entries.filter((e) => e.kind === 'box' && e.opts.render === false && Math.abs(e.max[1] - 3.8) < 0.01 && Math.abs(e.min[1] - 1.0) < 0.01)) {
    const [x0, , z0] = e.min, [x1, , z1] = e.max;
    const len = x1 - x0, cx = (x0 + x1) / 2, zc = (z0 + z1) / 2;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, len, 20), tankM);
    barrel.rotation.z = Math.PI / 2; barrel.position.set(cx, 2.4, zc); barrel.castShadow = true; group.add(barrel);
    for (const ex of [x0, x1]) { const cap = new THREE.Mesh(new THREE.SphereGeometry(1.45, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), tankM); cap.rotation.z = ex < cx ? Math.PI / 2 : -Math.PI / 2; cap.scale.y = 0.35; cap.position.set(ex, 2.4, zc); group.add(cap); }
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.5, 14), tankM); dome.position.set(cx, 3.95, zc); group.add(dome);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.47, 1.47, 0.5, 20), std(0xe8d8a0, 0.5, 0.2)); band.rotation.z = Math.PI / 2; band.position.set(cx, 2.4, zc); group.add(band);
    const saddle = new THREE.Mesh(boxGeo, dark); saddle.position.set(cx, 1.05, zc); saddle.scale.set(len, 0.3, 2.6); group.add(saddle);
  }
  // locomotive dressing on the last wagon of train 2 (cab windows, headlight, stack)
  for (const s of [1, -1]) {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 2.4), glow(0xffd890, 1.4)); cab.position.set(30.04 * s, 3.1, -33 * s); group.add(cab);
    const head = new THREE.Mesh(new THREE.CircleGeometry(0.35, 16), glow(0xfff2c0, 4)); head.position.set(30.05 * s, 2.0, -33 * s); head.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2; group.add(head);
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.8, 10), dark); stack.position.set(24 * s, 4.4, -33 * s); group.add(stack);
  }
  // open boxcar interior lamp
  for (const s of [1, -1]) { const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.3), glow(0xffe0a0, 2.5)); lamp.position.set(-12 * s, 3.85, -49 * s); group.add(lamp); }

  // ---- platform canopy posts + lamps + benches + a station sign
  const posts = entries.filter((e) => e.opts.render === false && Math.abs(e.max[1] - 5.15) < 0.01);
  instanced(group, new THREE.CylinderGeometry(0.16, 0.2, 1, 10), std(0x3a4a5a, 0.5, 0.5), posts.map((e) => ({ p: [(e.min[0] + e.max[0]) / 2, (e.min[1] + e.max[1]) / 2, (e.min[2] + e.max[2]) / 2], s: [1, e.max[1] - e.min[1], 1] })));
  for (const s of [1, -1]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.1), new THREE.MeshBasicMaterial({ map: canvasTex(512, 96, (x, w, h) => { x.fillStyle = '#1e3a5a'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = 'bold 56px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('RIVET YARD  ⟶', w / 2, h / 2 + 2); }, { repeat: false }) }));
    sign.position.set(-4 * s, 4.6, -41 * s); sign.rotation.y = s > 0 ? 0 : Math.PI; group.add(sign);
    const back = sign.clone(); back.rotation.y += Math.PI; back.position.z -= 0.01 * s; group.add(back);
  }

  // ---- signal box: windows glow, signal gantry with lamps; water tower; coal heap lumps
  for (const s of [1, -1]) {
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(9, 0.25, 9), std(0x5a3a2a, 0.7, 0.2)); roofTrim.position.set(-22 * s, 6.55, -22 * s); group.add(roofTrim);
    const tower = new THREE.Group(); tower.position.set(27 * s, 0, -14.5 * s); group.add(tower);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 4.5, 24), std(0x8a5a3c, 0.8, 0.1)); tank.position.y = 11.3; tank.castShadow = true; tower.add(tank);
    const roofT = new THREE.Mesh(new THREE.ConeGeometry(3.7, 1.6, 24), std(0x4a3a30, 0.8, 0.1)); roofT.position.y = 14.35; tower.add(roofT);
    const deckT = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 0.3, 24), dark); deckT.position.y = 9.0; tower.add(deckT);
    for (const [lx, lz] of [[-2.7, -1.7], [2.7, -1.7], [-2.7, 1.7], [2.7, 1.7]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.6, 9, 0.6), dark); leg.position.set(lx, 4.5, lz); tower.add(leg); }
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 4, 8), dark); spout.position.set(-3.2, 9.6, 0); spout.rotation.z = 1.0; tower.add(spout);
    // signal gantry over train line 2's west end
    const g = new THREE.Group(); g.position.set(-31.5 * s, 0, -36.5 * s); group.add(g);
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.3, 6, 0.3), dark); mast.position.y = 3; g.add(mast);
    for (let k = 0; k < 3; k++) { const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), glow([0xff3030, 0xffc030, 0x30ff60][k], 3)); lamp.position.set(0, 5.6 - k * 0.45, 0.2 * s); g.add(lamp); }
  }
  // ---- the canals: pilings and moored barges, name boards on the far banks, a city at dusk
  const edges = edgePoints(def, { spacing: 3, floorBottom: -2 });
  instanced(group, new THREE.CylinderGeometry(0.25, 0.28, 3, 8), std(0x4a3a30, 0.9, 0), edges.map((e) => ({ p: [e.x + e.nx * 0.22, -1.8, e.z + e.nz * 0.22] })));
  for (const [x, z] of [[-40, -20], [40, 20], [40, -46], [-40, 46]]) {
    const barge = new THREE.Group(); barge.position.set(x, -1.0, z); group.add(barge);
    const hull = new THREE.Mesh(new THREE.BoxGeometry(5, 1.4, 18), std(0x2a3a4a, 0.7, 0.3)); barge.add(hull);
    const load = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.2, 14), std(K.coal, 0.95, 0)); load.position.y = 1.0; barge.add(load);
    barge.userData.ph = r() * 6;
    anim.push((t) => { barge.position.y = -1.0 + Math.sin(t * 0.8 + barge.userData.ph) * 0.06; });
  }
  for (const s of [1, -1]) {
    const board = nameBoard(def.name, { w: 18, h: 4.4, accent: '#ffb27a', bg: '#2a2438', fg: '#ffe8d0', frame: 0x26282e, legH: 6, size: 100 });
    board.position.set(0, -0.6, -72 * s); board.rotation.y = s > 0 ? 0 : Math.PI;
    group.add(board);
    const bank = new THREE.Mesh(new THREE.BoxGeometry(90, 2, 14), std(0x8a8076, 0.95, 0)); bank.position.set(0, -1.6, -74 * s); group.add(bank);
  }
  const city = [];
  for (let i = 0; i < 56; i++) {
    const a = (i / 56) * Math.PI * 2 + r() * 0.05, d = 160 + r() * 90;
    const w = 12 + r() * 18, h = 14 + Math.pow(r(), 2) * 70;
    city.push({ p: [Math.cos(a) * d, h / 2 - 2, Math.sin(a) * d * 1.2], s: [w, h, w * 0.9], ry: r() * 3, c: [0x3a3040, 0x45343e, 0x30344a, 0x4a3a3a][i % 4] });
  }
  instanced(group, boxGeo, std(0xffffff, 0.9, 0), city);
  const winTex = canvasTex(64, 64, (x) => { x.fillStyle = '#000'; x.fillRect(0, 0, 64, 64); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) if (r() < 0.25) { x.fillStyle = '#ffcf80'; x.fillRect(i * 8 + 2, j * 8 + 2, 4, 4); } });
  instanced(group, boxGeo, new THREE.MeshBasicMaterial({ map: winTex, color: new THREE.Color(1.2, 1.2, 1.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), city.map((b) => ({ p: b.p, s: [b.s[0] * 1.01, b.s[1] * 1.01, b.s[2] * 1.01], ry: b.ry })));
  // overhead catenary poles along the outer edges
  const poles = [];
  for (let z = -60; z <= 60; z += 12) for (const x of [-32.6, 32.6]) poles.push({ p: [x, 3, z] });
  instanced(group, new THREE.CylinderGeometry(0.12, 0.16, 6, 8), dark, poles);

  return {
    group,
    update(t) { for (const f of anim) f(t); },
    setTeamColors: (a, b) => setTeamColors(group, a, b),
  };
}
