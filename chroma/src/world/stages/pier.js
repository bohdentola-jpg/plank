// Glowtide Pier: a night-time amusement pier. Boardwalk fingers split by
// water channels, an arcade hall with a walkable roof, a roller-coaster
// station catwalk, a sunken bumper-car rink, bandstands and a carousel at the
// pier head, and a Ferris wheel turning over the water on each side.
import * as THREE from 'three';
import { rng } from '../../util.js';
import { decorGroup, spawnPads, setTeamColors, std, glow, basic, instanced, nameBoard, canvasTex, allEntries, edgePoints, railings } from './common.js';
import { box, ramp, deck, rail, room, solid } from './kit.js';

const K = {
  board: 0xd9c3a6, board2: 0xcbb293, dark: 0x8d7a66, rink: 0x5b4f9a, arcade: 0x3f3a6e, arcadeRoof: 0x8a86b0, booth: 0xf3e6d0,
  red: 0xe5483c, teal: 0x2fb5a8, gold: 0xf2c14e, violet: 0x8e6cd8, steel: 0x9aa3b4, cart: 0xff5c8a,
};
const P = (c = K.board) => ({ mat: 'planks', color: c });
const SLAB = -2.4;

const M = [], S = [];
// ---- boardwalk (water all around; channels split the fingers)
M.push(
  box(-24, -72, 22, -52, SLAB, 0, P()),                 // gate plaza
  box(-38, -60, -24, 4, SLAB, 0, P(K.board2)),          // west wharf
  box(-16, -52, 12, -26, SLAB, 0, P()),                 // midway
  box(-16, -26, -1, -14, SLAB, 0, P()),
  box(8, -26, 12, -14, SLAB, 0, P()),
  box(-1, -26, 8, -14, SLAB, -0.9, { mat: 'plain', color: K.rink }), // sunken bumper-car rink
  box(16, -52, 36, -22, SLAB, 0, P(K.board2)),          // ferris landing
  box(16, -22, 24, -14, SLAB, 0, P()),
);
S.push(box(-24, -14, 24, 14, SLAB, 0, P()));            // pier head
// bridges over the channels + the long outer bridge to the far landing
M.push(
  deck(-24, -44, -16, -40, 0, 0.5, P(K.dark)), rail(-24, -44, -16, -44, 0), rail(-24, -40, -16, -40, 0),
  deck(-24, -24, -16, -20, 0, 0.5, P(K.dark)), rail(-24, -24, -16, -24, 0), rail(-24, -20, -16, -20, 0),
  deck(12, -47, 16, -43, 0, 0.5, P(K.dark)), rail(12, -47, 16, -47, 0), rail(12, -43, 16, -43, 0),
  deck(12, -25, 16, -22, 0, 0.5, P(K.dark)), rail(12, -25, 16, -25, 0),
  deck(-34, 4, -30, 22, 0, 0.5, P(K.dark)), rail(-34, 4, -34, 22, 0), rail(-30, 4, -30, 22, 0),
);
// ---- spawn deck
M.push(
  box(-8, -72, 8, -63, 0, 1.6, { mat: 'metal', color: 0xb9bfd0, base: true }),
  ramp(-8, -63, -4.5, -58.5, 0, 1.6, '-z', { mat: 'metal', color: 0xb9bfd0 }),
  ramp(4.5, -63, 8, -58.5, 0, 1.6, '-z', { mat: 'metal', color: 0xb9bfd0 }),
  box(-8.4, -72.4, 8.4, -72, SLAB, 2.8, { mat: 'metal', color: 0x4a4f63, paintable: false }),
);
// ---- gate plaza: ticket booths (perches), the arch, planters
M.push(
  box(-18, -66, -14, -62, 0, 2.0, { mat: 'plain', color: K.booth }), box(-14, -64.6, -12.6, -63.2, 0, 1.0, { mat: 'wood' }),
  box(12, -68, 16, -64, 0, 2.0, { mat: 'plain', color: K.booth }), box(10.6, -66, 12, -64.6, 0, 1.0, { mat: 'wood' }),
  box(-11.6, -53.2, -10.4, -52, 0, 6.6, { mat: 'metal', color: K.violet }), box(10.4, -53.2, 11.6, -52, 0, 6.6, { mat: 'metal', color: K.violet }),
  box(-6, -55.4, -2, -54.6, 0, 0.9, { mat: 'concreteDark', color: 0x7a8a9a }), box(2, -57.4, 6, -56.6, 0, 0.9, { mat: 'concreteDark', color: 0x7a8a9a }),
  box(-22, -57, -20.6, -55.6, 0, 1.0, { mat: 'wood' }),
);
// ---- west wharf: fishing shack, coaster station catwalk + the high bridge, fish market
M.push(
  box(-37, -58, -31, -52, 0, 2.0, { mat: 'wood', color: 0x9fb8c8 }), ramp(-31, -58, -26, -54, 0, 2.0, '-x', P(K.dark)),
  ramp(-35, -50, -30, -42, 0, 3.6, '+z', { mat: 'metal', color: 0xc7cbd8 }),
  deck(-36, -42, -28, -24, 3.6, 0.4, { mat: 'metal', color: 0xc7cbd8 }), rail(-36, -42, -36, -24, 3.6), rail(-36, -24, -28, -24, 3.6),
  deck(-28, -35, -15, -32, 3.6, 0.4, { mat: 'metal', color: 0xc7cbd8 }), rail(-28, -35, -15, -35, 3.6), rail(-28, -32, -15, -32, 3.6),
  box(-38, -14, -31, -4, 0, 1.2, P(K.dark)), ramp(-31, -12, -27, -7, 0, 1.2, '-x', P(K.dark)),
  box(-27, -20, -25.6, -18.6, 0, 1.0, { mat: 'wood' }), box(-27, -18.6, -25.6, -17.2, 0, 2.0, { mat: 'wood' }),
  box(-37.4, -30, -36, -28.6, 0, 1.0, { mat: 'wood' }),
);
for (const z of [-40, -33, -26.6]) M.push(box(-36, z, -35.4, z + 0.6, 0, 3.2, { mat: 'metal', color: 0x6a6f84 }), box(-28.6, z, -28, z + 0.6, 0, 3.2, { mat: 'metal', color: 0x6a6f84 }));
// ---- midway: the arcade hall (roof reachable by ramp + the high bridge), booths, crates
M.push(
  ...room(-15, -46, -3, -30, { h: 3.2, doors: { s: [[-11, -7]], n: [[-11, -7]], e: [[-37, -33]] }, wall: { mat: 'plain', color: K.arcade }, top: { mat: 'metal', color: K.arcadeRoof } }),
  ramp(-3, -46, 0.6, -38, 0, 3.6, '-z', { mat: 'metal', color: K.arcadeRoof }),
  box(-9, -41, -7.6, -35, 0, 1.1, { mat: 'wood', color: 0xd8b48a }),                       // prize counter
  box(3, -50, 6, -47.5, 0, 2.2, { mat: 'plain', color: K.booth }),
  box(8, -46, 11, -43.5, 0, 2.2, { mat: 'plain', color: K.booth }),
  box(8, -37, 11, -34.5, 0, 2.2, { mat: 'plain', color: K.booth }),
  box(-6, -50, -4.6, -48.6, 0, 1.0, { mat: 'wood' }),
  box(-13, -28.6, -9.5, -28, 0, 1.0, { mat: 'concreteDark', color: 0x7a8a9a }),
  box(1, -20, 2.4, -18.6, -0.9, -0.2, { mat: 'plain', color: K.cart }),                    // bumper cars (low cover in the rink)
  box(4.5, -23.5, 5.9, -22.1, -0.9, -0.2, { mat: 'plain', color: K.teal }),
  ramp(-1, -22, 2, -18, -0.9, 0, '-x', P(K.dark)), ramp(4, -26, 7, -23, -0.9, 0, '-z', P(K.dark)),
);
for (const z of [-44.6, -41.8, -39]) M.push(solid(-14.55, z, -13.75, z + 1.2, 0, 1.9));   // arcade cabinets
// ---- ferris landing: boarding deck + kiosk, crates by the channel
M.push(
  box(24, -48, 36, -32, 0, 1.4, P(K.board2)),
  ramp(20, -46, 24, -41, 0, 1.4, '+x', P(K.dark)), ramp(29, -32, 33, -28, 0, 1.4, '-z', P(K.dark)),
  box(30, -46, 33, -43, 1.4, 2.6, { mat: 'plain', color: K.booth }),
  box(17, -31, 18.4, -29.6, 0, 1.0, { mat: 'wood' }), box(17, -29.6, 18.4, -28.2, 0, 2.0, { mat: 'wood' }),
  box(21, -26, 23.5, -25.4, 0, 1.0, { mat: 'concreteDark', color: 0x7a8a9a }),
);
// ---- pier head: carousel (centre), bandstands, carts and benches
S.push(box(-3.5, -3.5, 3.5, 3.5, 0, 0.8, { mat: 'tiles', color: 0xf0e2ff }), box(-1.2, -1.2, 1.2, 1.2, 0.8, 5.2, { mat: 'metal', color: K.gold }));
M.push(
  box(3.5, -2, 5, 2, 0, 0.8, { mat: 'tiles', color: 0xf0e2ff }), box(-2, 3.5, 2, 5, 0, 0.8, { mat: 'tiles', color: 0xf0e2ff }),
  ramp(-2, -7, 2, -5, 0, 0.8, '+z', { mat: 'tiles', color: 0xf0e2ff }),
  box(11, -10, 18, -3, 0, 1.2, P(K.dark)),
  ramp(14, -13, 18, -10, 0, 1.2, '+z', P(K.dark)), ramp(8, -8, 11, -5, 0, 1.2, '+x', P(K.dark)),
  box(-10, -9.4, -8.6, -8, 0, 1.3, { mat: 'plain', color: K.cart }),
  box(-19, -4, -16, -3.4, 0, 0.6, { mat: 'wood' }),
  box(4, -12.5, 8, -11.9, 0, 1.0, { mat: 'concreteDark', color: 0x7a8a9a }),
  box(19, 2, 21, 4, 0, 1.0, { mat: 'wood' }),
);
for (const [x, z] of [[11, -10], [17.6, -10], [11, -3.4], [17.6, -3.4]]) M.push(solid(x, z, x + 0.4, z + 0.4, 1.2, 4.8)); // bandstand posts
for (let i = 0; i < 3; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; M.push(solid(Math.cos(a) * 2.6 - 0.15, Math.sin(a) * 2.6 - 0.15, Math.cos(a) * 2.6 + 0.15, Math.sin(a) * 2.6 + 0.15, 0.8, 4.6)); }

// lamp posts along the wharves (solid, so nobody walks through them)
// coaster station canopy posts and bumper-car poles are solid too
for (const [x, z] of [[-35.8, -41.8], [-28.2, -41.8], [-35.8, -24.2], [-28.2, -24.2]]) M.push(solid(x - 0.15, z - 0.15, x + 0.15, z + 0.15, 3.6, 7.6));
for (const [x, z] of [[1.7, -19.75], [5.2, -23.25]]) M.push(solid(x - 0.06, z - 0.06, x + 0.06, z + 0.06, -0.2, 1.6));
const LAMPS = [[-24.6, -48], [-24.6, -28], [-24.6, -8], [16.6, -48], [16.6, -30], [-20, -60], [20, -58], [-30, -1]];
for (const [x, z] of LAMPS) M.push(solid(x - 0.15, z - 0.15, x + 0.15, z + 0.15, 0, 4.6));

export const PIER = {
  name: 'Glowtide Pier',
  blurb: 'Night-time amusement pier: arcade roofs, a coaster catwalk and a bumper-car pit',
  quip: 'Glowtide Pier tonight! Take the coaster catwalk over the arcade, and don\'t fall in the channels.',
  sky: {
    zenith: 0x070b24, horizon: 0x4a2a6e, ground: 0x0a0c1c, sun: 0xb8c8ff, sunDir: [0.35, 0.55, -0.45],
    cloud: 0x3a3266, cloudShade: 0x120f2a, clouds: 0.35, sunI: 2.1, hemiSky: 0x7a86d8, hemiGround: 0x3a2a4a, hemiI: 0.95,
    fog: 0x1c1838, fogD: 0.0042,
  },
  water: 0x0d2a4a,
  killY: -1.3,
  half: { minX: -38, maxX: 38, minZ: -72, maxZ: 72 },
  spawnZ: 68, spawnY: 1.6,
  modes: { zones: [[11, -10, 18, -3, 1.2], [-18, 3, -11, 10, 1.2]], hoop: { x: 4, z: -31, y: 0, r: 3.4 }, tip: [-6, 0, -9] },
  map: { bg: 0x0d2a4a },
  sym: S,
  mirrored: M,
  decor: buildPierDecor,
};

// ---------------------------------------------------------------------------
function neonTex(text, col, { w = 512, h = 128, size = 80 } = {}) {
  return canvasTex(w, h, (x) => {
    x.fillStyle = '#0b0820'; x.fillRect(0, 0, w, h);
    x.font = `${size}px Bungee, "Arial Black", Impact, sans-serif`;
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.shadowColor = col; x.shadowBlur = 24;
    x.strokeStyle = col; x.lineWidth = 6; x.strokeText(text, w / 2, h / 2 + 4);
    x.fillStyle = '#ffffff'; x.fillText(text, w / 2, h / 2 + 4);
  }, { repeat: false });
}

function stripeTex(a, b) {
  return canvasTex(128, 32, (x, w, h) => {
    for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? b : a; x.fillRect(i * w / 8, 0, w / 8 + 1, h); }
    x.fillStyle = 'rgba(0,0,0,.15)'; x.fillRect(0, h - 5, w, 5);
  });
}

function buildPierDecor(scene, def, env) {
  const group = decorGroup(scene);
  const r = rng(4242);
  const anim = [];
  env.addWater(-1.15, def.water);
  spawnPads(group, def);
  railings(group, allEntries(def));
  const entries = allEntries(def);
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const dark = std(0x23263a, 0.6, 0.5), steel = std(0x9aa3b4, 0.4, 0.7), white = std(0xf4f2ec, 0.5, 0.1);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s3 = new THREE.Vector3(1, 1, 1), e3 = new THREE.Euler();

  // ---- stars + a big moon
  const starN = 900, sp = new Float32Array(starN * 3);
  for (let i = 0; i < starN; i++) {
    const a = r() * Math.PI * 2, el = Math.asin(0.08 + r() * 0.92), R = 700;
    sp[i * 3] = Math.cos(a) * Math.cos(el) * R; sp[i * 3 + 1] = Math.sin(el) * R; sp[i * 3 + 2] = Math.sin(a) * Math.cos(el) * R;
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85, depthWrite: false }));
  stars.frustumCulled = false;
  stars.renderOrder = -5;
  group.add(stars);
  const moonDir = new THREE.Vector3(...def.sky.sunDir).normalize();
  const moon = new THREE.Mesh(new THREE.SphereGeometry(22, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.3, 2.6), fog: false }));
  moon.position.copy(moonDir).multiplyScalar(640);
  group.add(moon);
  anim.push(() => { stars.position.copy(env.sky.position); moon.position.copy(moonDir).multiplyScalar(640).add(env.sky.position); });

  // ---- pilings + string lights along every boardwalk edge
  const edges = edgePoints(def, { spacing: 3, floorBottom: -2 });
  instanced(group, new THREE.CylinderGeometry(0.28, 0.32, 4, 10), std(0x4a3a30, 0.9, 0), edges.map((e) => ({ p: [e.x + e.nx * 0.25, -2.6, e.z + e.nz * 0.25] })));
  const bulbCols = [0xffd27a, 0xff6ad5, 0x6af0ff, 0xfff3c4];
  const bulbs = [];
  for (const e of edgePoints(def, { spacing: 1.2, floorBottom: -2 })) bulbs.push({ p: [e.x + e.nx * 0.08, -0.12, e.z + e.nz * 0.08], c: bulbCols[bulbs.length % 4] });
  const bulbMesh = instanced(group, new THREE.SphereGeometry(0.09, 6, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.6, 2.6) }), bulbs);
  // rail-top light strips on bridges and catwalks
  const strips = entries.filter((e) => e.opts.mat === 'metal' && e.opts.paintable === false && e.max[1] - e.min[1] < 1.2)
    .map((e) => ({ p: [(e.min[0] + e.max[0]) / 2, e.max[1] + 0.03, (e.min[2] + e.max[2]) / 2], s: [Math.max(0.05, e.max[0] - e.min[0] - 0.04), 0.05, Math.max(0.05, e.max[2] - e.min[2] - 0.04)] }));
  instanced(group, boxGeo, glow(0xff6ad5, 3), strips);
  anim.push((t) => { if (bulbMesh) bulbMesh.material.color.setScalar(2.2 + Math.sin(t * 3) * 0.5); });

  // ---- Ferris wheels over the water (one per side)
  const wheelSpots = [[54, -38, 1], [-54, 38, -1]];
  const wheels = [];
  for (const [x, z, side] of wheelSpots) {
    const W = new THREE.Group();
    W.position.set(x, 0, z);
    const R = 19, hub = 22;
    const legGeo = new THREE.CylinderGeometry(0.5, 0.7, 1, 8);
    for (const dz of [-1, 1]) for (const dx of [-5, 5]) {
      const leg = new THREE.Mesh(legGeo, steel);
      const top = new THREE.Vector3(dx * 0.15, hub, 0), bot = new THREE.Vector3(dx * 1.8 * side * 0 + dx, -1.2, dz * 3.2);
      leg.position.copy(top).add(bot).multiplyScalar(0.5);
      leg.scale.y = top.distanceTo(bot);
      leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(bot).normalize());
      W.add(leg);
    }
    const base = new THREE.Mesh(new THREE.BoxGeometry(14, 1.6, 10), std(0x3a3f55, 0.8, 0.2)); base.position.y = -1.0; W.add(base);
    const rot = new THREE.Group(); rot.position.y = hub; W.add(rot);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.35, 8, 72), steel); rim.rotation.y = Math.PI / 2; rot.add(rim);
    const rim2 = rim.clone(); rim2.scale.setScalar(0.94); rot.add(rim2);
    const spokeGeo = new THREE.BoxGeometry(0.18, R * 2, 0.18);
    const nS = 16;
    for (let i = 0; i < nS / 2; i++) { const s = new THREE.Mesh(spokeGeo, steel); s.rotation.x = (i / nS) * Math.PI * 2; rot.add(s); }
    const lightGeo = new THREE.SphereGeometry(0.22, 6, 5);
    const lights = new THREE.InstancedMesh(lightGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), 72);
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      lights.setMatrixAt(i, m4.makeTranslation(0, Math.cos(a) * (R + 0.4), Math.sin(a) * (R + 0.4)));
      lights.setColorAt(i, new THREE.Color(bulbCols[i % 4]).multiplyScalar(2.6));
    }
    rot.add(lights);
    const hubM = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 2.4, 16), std(K.gold, 0.4, 0.6)); hubM.rotation.z = Math.PI / 2; rot.add(hubM);
    const cabs = [];
    const cabCols = [K.red, K.teal, K.gold, K.violet, 0x4fa6ff, 0xff8a3c];
    for (let i = 0; i < 12; i++) {
      const c = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.0, 1.8, 10), std(cabCols[i % cabCols.length], 0.5, 0.2)); body.position.y = -1.4; c.add(body);
      const roofC = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.8, 10), white); roofC.position.y = -0.1; c.add(roofC);
      const win = new THREE.Mesh(new THREE.CylinderGeometry(1.21, 1.21, 0.5, 10, 1, true), glow(0xffe2a0, 1.6)); win.position.y = -1.2; c.add(win);
      group.add(c);
      cabs.push({ c, a: (i / 12) * Math.PI * 2 });
    }
    wheels.push({ W, rot, cabs, R, hub, side });
    group.add(W);
  }
  anim.push((t) => {
    for (const w of wheels) {
      const a0 = t * 0.06 * w.side;
      w.rot.rotation.x = a0;
      for (const cb of w.cabs) {
        const a = cb.a + a0;
        cb.c.position.set(w.W.position.x, w.hub + Math.cos(a) * w.R, w.W.position.z + Math.sin(a) * w.R);
      }
    }
  });

  // ---- carousel canopy, horses and lights
  {
    const C = new THREE.Group(); group.add(C);
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(6.2, 2.2, 24, 1, true), std(0xffffff, 0.6, 0.1, { map: stripeTex('#ff6ad5', '#fff4e0'), side: THREE.DoubleSide }));
    canopy.position.y = 6.3; C.add(canopy);
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 0.7, 24, 1, true), std(K.gold, 0.4, 0.5, { side: THREE.DoubleSide })); skirt.position.y = 4.95; skirt.userData.noAudit = true; C.add(skirt); // an open ring around the drum
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), glow(0xffd27a, 3)); finial.position.y = 7.6; C.add(finial);
    const capLights = [];
    for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; capLights.push({ p: [Math.cos(a) * 6.25, 4.6, Math.sin(a) * 6.25], c: bulbCols[i % 4] }); }
    instanced(C, new THREE.SphereGeometry(0.12, 6, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.6, 2.6) }), capLights);
    const horses = new THREE.Group(); C.add(horses);
    const horseBody = new THREE.BoxGeometry(0.45, 0.55, 1.3), head = new THREE.BoxGeometry(0.32, 0.6, 0.45), pole = new THREE.CylinderGeometry(0.06, 0.06, 3.8, 6);
    const hcols = [0xffffff, 0xffd6ea, 0xd6e4ff, 0xfff1c4, 0xe0ffd9, 0xe6dcff];
    const hs = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const hg = new THREE.Group();
      hg.position.set(Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6);
      hg.rotation.y = -a;
      const p1 = new THREE.Mesh(pole, std(K.gold, 0.3, 0.8)); p1.position.y = 2.7; hg.add(p1);
      const hb = new THREE.Group(); hg.add(hb);
      const b = new THREE.Mesh(horseBody, std(hcols[i], 0.5, 0.1)); b.position.y = 0; hb.add(b);
      const hd = new THREE.Mesh(head, std(hcols[i], 0.5, 0.1)); hd.position.set(0, 0.35, 0.6); hd.rotation.x = -0.3; hb.add(hd);
      for (const [lx, lz] of [[-0.15, -0.45], [0.15, -0.45], [-0.15, 0.45], [0.15, 0.45]]) { const lg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.1), std(hcols[i], 0.5, 0.1)); lg.position.set(lx, -0.45, lz); hb.add(lg); }
      horses.add(hg);
      hs.push({ hb, ph: i * 1.1 });
    }
    anim.push((t) => { for (const h of hs) h.hb.position.y = 2.05 + Math.sin(t * 2 + h.ph) * 0.18; });
  }

  // ---- bandstand roofs
  for (const s of [1, -1]) {
    const cx = 14.5 * s, cz = -6.5 * s;
    const roofB = new THREE.Mesh(new THREE.ConeGeometry(5.6, 1.6, 4, 1), std(K.red, 0.6, 0.1));
    roofB.rotation.y = Math.PI / 4; roofB.position.set(cx, 5.6, cz); roofB.castShadow = true; group.add(roofB);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.3, 7.4), std(K.gold, 0.4, 0.5)); trim.position.set(cx, 4.85, cz); group.add(trim);
    const posts = [[11, -10], [17.6, -10], [11, -3.4], [17.6, -3.4]].map(([x, z]) => ({ p: [(x + 0.2) * s, 3.0, (z + 0.2) * s], s: [0.4, 3.6, 0.4] }));
    instanced(group, boxGeo, white, posts);
  }

  // ---- arcade: neon sign, cabinets with screens, roof vents
  for (const s of [1, -1]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(8, 2), new THREE.MeshBasicMaterial({ map: neonTex('ARCADE', '#ff4fd8'), toneMapped: false }));
    sign.position.set(-9 * s, 4.75, -29.75 * s); sign.rotation.y = s > 0 ? 0 : Math.PI; group.add(sign);
    const back = new THREE.Mesh(new THREE.BoxGeometry(8.4, 2.3, 0.2), dark); back.position.set(-9 * s, 4.75, -29.92 * s); group.add(back);
  }
  for (const s of [1, -1]) {
    const strips = [[-9, -46, 12.1, 0.12], [-9, -30, 12.1, 0.12], [-15, -38, 0.12, 16.1], [-3, -38, 0.12, 16.1]];
    for (const [x, z, w, d] of strips) { const st = new THREE.Mesh(boxGeo, glow(s > 0 ? 0xff4fd8 : 0x6af0ff, 3)); st.position.set(x * s, 3.62, z * s); st.scale.set(w, 0.06, d); group.add(st); }
  }
  const cabinets = entries.filter((e) => e.opts.render === false && Math.abs(e.max[1] - 1.9) < 0.01);
  instanced(group, boxGeo, std(0x2a2440, 0.5, 0.3), cabinets.map((e) => ({ p: [(e.min[0] + e.max[0]) / 2, 0.95, (e.min[2] + e.max[2]) / 2], s: [0.8, 1.9, 1.2] })));
  instanced(group, new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 2.2, 2.4) }),
    cabinets.map((e) => { const cx = (e.min[0] + e.max[0]) / 2; const face = cx < 0 ? 1 : -1; return { p: [cx + face * 0.41, 1.35, (e.min[2] + e.max[2]) / 2], ry: face * Math.PI / 2, s: [0.9, 0.6, 1] }; }));

  // ---- booth awnings + neon headers
  const booths = entries.filter((e) => e.kind === 'box' && e.opts.color === K.booth && e.min[1] === 0);
  const awnMats = [['#ff4fd8', '#fff4e0'], ['#2fb5a8', '#fff4e0'], ['#f2c14e', '#3a2a5a'], ['#6a8cff', '#fff4e0']].map(([a, b]) => std(0xffffff, 0.8, 0, { map: stripeTex(a, b), side: THREE.DoubleSide }));
  const awnGeo = new THREE.PlaneGeometry(1, 1); awnGeo.rotateX(-Math.PI / 2);
  booths.forEach((e, i) => {
    const [x0, , z0] = e.min, [x1, y1, z1] = e.max;
    const toMid = (z0 + z1) / 2 < 0 ? 1 : -1;
    const front = toMid > 0 ? z1 : z0;
    const aw = new THREE.Mesh(awnGeo, awnMats[i % awnMats.length]);
    aw.position.set((x0 + x1) / 2, y1 + 0.25, front + toMid * 0.55); aw.scale.set(x1 - x0 + 0.3, 1, 1.2); aw.rotation.x = 0.3 * toMid;
    group.add(aw);
    const glowStrip = new THREE.Mesh(boxGeo, glow(bulbCols[i % 4], 3)); glowStrip.position.set((x0 + x1) / 2, y1 + 0.05, front + toMid * 0.02); glowStrip.scale.set(x1 - x0, 0.1, 0.06); group.add(glowStrip);
  });

  // ---- coaster station canopy over the catwalk + a coaster loop out on the water
  for (const s of [1, -1]) {
    const cv = new THREE.Mesh(new THREE.BoxGeometry(9, 0.35, 19), std(0x3a2f6a, 0.6, 0.2)); cv.position.set(-32 * s, 7.6, -33 * s); cv.castShadow = true; group.add(cv);
    const ce = new THREE.Mesh(boxGeo, glow(0x6af0ff, 2.6)); ce.position.set(-32 * s, 7.38, -33 * s); ce.scale.set(9.1, 0.12, 19.1); group.add(ce);
    instanced(group, boxGeo, steel, [[-36, -42], [-28.4, -42], [-36, -24.4], [-28.4, -24.4]].map(([x, z]) => ({ p: [(x + 0.2) * s, 5.6, (z + 0.2) * s], s: [0.3, 4.0, 0.3] })));
  }
  for (const [x0, z0, sd] of [[-62, -20, 1], [62, 20, -1]]) {
    const pts = [];
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      pts.push(new THREE.Vector3(x0 + Math.cos(a) * 10 * sd, 6 + Math.sin(a * 2) * 4 + (Math.sin(a) > 0.6 ? 10 * (Math.sin(a) - 0.6) * 2.5 : 0), z0 + Math.sin(a) * 34 * sd));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    const track = new THREE.Mesh(new THREE.TubeGeometry(curve, 240, 0.35, 6, true), std(0xff4fd8, 0.4, 0.4, { emissive: 0x5a0a48, emissiveIntensity: 0.6 }));
    group.add(track);
    const sup = [];
    for (let i = 0; i < 32; i++) { const p = curve.getPoint(i / 32); sup.push({ p: [p.x, (p.y - 1.2) / 2 - 0.6, p.z], s: [0.35, p.y + 0.6, 0.35] }); }
    instanced(group, boxGeo, steel, sup);
    const train = new THREE.Group();
    for (let i = 0; i < 4; i++) { const car = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 1.8), std([K.gold, K.teal, K.red, K.violet][i], 0.4, 0.3)); car.userData.i = i; train.add(car); }
    group.add(train);
    anim.push((t) => train.children.forEach((car) => {
      const u = ((t * 0.035 + car.userData.i * 0.012) % 1 + 1) % 1;
      const p = curve.getPointAt(u), p2 = curve.getPointAt((u + 0.005) % 1);
      car.position.copy(p).y += 0.6;
      car.lookAt(p2.x, p2.y + 0.6, p2.z);
    }));
  }

  // ---- gate arch with the stage name
  for (const s of [1, -1]) {
    for (const back of [0, Math.PI]) { // readable from both sides (spawn and midway)
      const board = nameBoard(def.name, { w: 18, h: 3.6, accent: '#ff4fd8', bg: '#120c2e', fg: '#fff2fb', frame: 0x23263a, legH: 0, size: 96 });
      board.position.set(0, 7.2, -52.6 * s); board.rotation.y = (s > 0 ? 0 : Math.PI) + back;
      group.add(board);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(23.2, 0.6, 0.8), std(K.violet, 0.5, 0.4)); beam.position.set(0, 6.9, -52.6 * s); group.add(beam); // rests on the pillar tops
    for (const x of [-11, 11]) { const ball = new THREE.Mesh(new THREE.SphereGeometry(0.7, 14, 10), glow(0xffd27a, 3)); ball.position.set(x, 7.9, -52.6 * s); group.add(ball); }
  }

  // ---- lamp posts (solid) along the wharves
  const lampSpots = LAMPS;
  const lamps = [];
  for (const [x, z] of lampSpots) for (const s of [1, -1]) lamps.push([x * s, z * s]);
  instanced(group, new THREE.CylinderGeometry(0.1, 0.14, 4.6, 8), dark, lamps.map(([x, z]) => ({ p: [x, 2.3, z] })));
  instanced(group, new THREE.SphereGeometry(0.32, 12, 8), glow(0xfff0c8, 3), lamps.map(([x, z]) => ({ p: [x, 4.75, z] })));

  // ---- bumper cars (match their colliders)
  const carSpots = entries.filter((e) => e.kind === 'box' && Math.abs(e.max[1] + 0.2) < 0.01);
  for (const e of carSpots) {
    const cx = (e.min[0] + e.max[0]) / 2, cz = (e.min[2] + e.max[2]) / 2;
    const bump = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.1, 8, 20), dark); bump.rotation.x = Math.PI / 2; bump.scale.set(1, 1, 1); bump.position.set(cx, -0.72, cz); group.add(bump);
    const pz = cz + (cz < 0 ? -0.45 : 0.45);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 6), steel); pole.position.set(cx, 0.7, pz); group.add(pole);
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), glow(0x6af0ff, 4)); spark.position.set(cx, 1.62, pz); group.add(spark);
  }
  // the rink's ceiling grid on four posts
  for (const s of [1, -1]) {
    const grid = new THREE.Mesh(new THREE.BoxGeometry(9, 0.08, 12), new THREE.MeshBasicMaterial({ color: 0x2a2440, wireframe: true }));
    grid.position.set(3.5 * s, 1.75, -20 * s); grid.userData.noAudit = true; group.add(grid);
  }

  // ---- distant town lights across the bay + a lighthouse
  const town = [];
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 + r() * 0.05, d = 230 + r() * 80;
    const w = 10 + r() * 20, h = 8 + Math.pow(r(), 2) * 60;
    town.push({ p: [Math.cos(a) * d, h / 2 - 1.5, Math.sin(a) * d * 1.2], s: [w, h, w * 0.8], ry: r() * 3, c: [0x2a2a4a, 0x32284a, 0x1e2a48][i % 3] });
  }
  instanced(group, boxGeo, std(0xffffff, 0.9, 0), town);
  const winTex = canvasTex(64, 64, (x) => { x.fillStyle = '#000'; x.fillRect(0, 0, 64, 64); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) if (r() < 0.3) { x.fillStyle = r() < 0.5 ? '#ffd890' : '#9fdcff'; x.fillRect(i * 8 + 2, j * 8 + 2, 4, 4); } });
  instanced(group, boxGeo, new THREE.MeshBasicMaterial({ map: winTex, color: new THREE.Color(1.6, 1.6, 1.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), town.map((b) => ({ p: b.p, s: [b.s[0] * 1.01, b.s[1] * 1.01, b.s[2] * 1.01], ry: b.ry })));
  const lh = new THREE.Group(); lh.position.set(-120, -1.5, -150); group.add(lh);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.4, 26, 14), std(0xf4f2ec, 0.6, 0)); tower.position.y = 13; lh.add(tower);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 8), glow(0xfff2c0, 4)); lamp.position.y = 27.5; lh.add(lamp);
  const beamM = new THREE.Mesh(new THREE.ConeGeometry(6, 70, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  beamM.rotation.z = Math.PI / 2; beamM.position.set(35, 0, 0);
  const beamPivot = new THREE.Group(); beamPivot.position.y = 27.5; beamPivot.add(beamM); lh.add(beamPivot);
  anim.push((t) => { beamPivot.rotation.y = t * 0.6; });

  return {
    group,
    update(t) { for (const f of anim) f(t); },
    setTeamColors: (a, b) => setTeamColors(group, a, b),
  };
}
