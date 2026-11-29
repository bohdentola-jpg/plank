// Skyline Courts: a sunset fight across neighbouring rooftops. Each building
// has its own roof height; alleys drop to the street far below. A water-tower
// roof towers over the spawn, a stair housing and bleachers flank the
// basketball court in the middle, a greenhouse sits on the low roof, a
// light-well cuts the plaza roof, and bridges hop the alleys.
import * as THREE from 'three';
import { rng } from '../../util.js';
import { decorGroup, spawnPads, setTeamColors, std, glow, instanced, nameBoard, canvasTex, allEntries, railings } from './common.js';
import { box, ramp, deck, stairs, rail, room, solid, grid } from './kit.js';

const K = { roof: 0xd8d0c4, roof2: 0xc9c2b8, tall: 0xe0d2c0, court: 0x5f8fc0, courtLine: 0xf4f0e8, gravel: 0xc8bfb2, glass: 0xbfe6ff, brick: 0xd88a6a };
const SLAB = -6;

// A half: row 0 = z -48, each char = 2 m, x from -26.
const ROWS = [
  '.......SSSSSSSSSSSS.......',
  '.......SSSSSSSSSSSS.......',
  '.TTTTTTSSSSSSSSSSSS.......',
  '.TTTTTTSSSSSSSSSSSS.......',
  '.TTTTTTSSSSSSSSSSSSLLLLLL.',
  '.TTTTTTSSSSSSSSSSSSLLLLLL.',
  '.TTTTTT............LLLLLL.',
  '.TTTTTT............LLLLLL.',
  '.TTTTTTPPPPPPPPPPPPLLLLLL.',
  '.TTTTTTPPPPPPPPPPPPLLLLLL.',
  '.WWWWWWPPPP..PPPPPPLLLLLL.',
  '.WWWWWWPPPP..PPPPPPLLLLLL.',
  '.WWWWWWPPPPPPPPPPPP.......',
  '.WWWWWWPPPPPPPPPPPP.......',
  '.WWWWWWPPPPPPPPPPPP.EEEEE.',
  '.WWWWWW.............EEEEE.',
  '.WWWWWW.............EEEEE.',
  '......KKKKKKKKKKKKKKEEEEE.',
  '......KKKKKKKKKKKKKKEEEEE.',
  '.BBBBBKKKKKKKKKKKKKKEEEEE.',
  '.BBBBBKKKKKKKKKKKKKKEEEEE.',
  '.BBBBBKKKKKKKKKKKKKK......',
  '.BBBBBKKKKKKKKKKKKKK......',
  '.BBBBBKKKKKKKKKKKKKK......',
];
const LEGEND = {
  S: { top: 1.2, o: { mat: 'facade', color: 0xffffff, topMat: 'concrete', topColor: K.roof } },
  T: { top: 3.6, o: { mat: 'facade2', color: 0xfff0e0, topMat: 'concrete', topColor: K.tall } },
  L: { top: 0, o: { mat: 'facade', color: 0xf0f4ff, topMat: 'gravel', topColor: K.gravel } },
  W: { top: 1.2, o: { mat: 'brick', color: K.brick, topMat: 'concrete', topColor: K.roof2 } },
  P: { top: 0, o: { mat: 'facade2', color: 0xffffff, topMat: 'floor', topColor: K.roof } },
  K: { top: 0, o: { mat: 'facade', color: 0xfff4e8, topMat: 'plain', topColor: K.court } },
  B: { top: 1.2, o: { mat: 'brick', color: 0xc87a5a, topMat: 'concrete', topColor: K.roof2 } },
  E: { top: 0, o: { mat: 'facade2', color: 0xe8f0e0, topMat: 'gravel', topColor: K.gravel } },
};
const CON = (c = K.roof) => ({ mat: 'concrete', color: c });

const M = [...grid(ROWS, { cell: 2, x0: -26, z0: -48, legend: LEGEND, slab: SLAB })];
const S = [];
M.push(
  // spawn deck + parapet behind it
  box(-6, -48, 6, -42, 1.2, 2.0, { mat: 'grate', base: true }),
  ramp(-6, -42, -3, -39, 1.2, 2.0, '-z', { mat: 'grate' }), ramp(3, -42, 6, -39, 1.2, 2.0, '-z', { mat: 'grate' }),
  box(-12, -48.4, 12, -48, SLAB, 2.2, { mat: 'concreteDark', paintable: false }),
  // spawn roof -> water-tower roof, spawn roof -> low roof, bridges over the first alley
  ramp(-12, -44, -6, -40, 1.2, 3.6, '-x', CON()), ramp(12, -40, 16, -36, 0, 1.2, '-x', CON(K.gravel)),
  ramp(-8, -36, -4, -32, 0, 1.2, '-z', { ...CON(0xb8b0a4), bottom: true }),
  ramp(4, -36, 8, -32, 0, 1.2, '-z', { ...CON(0xb8b0a4), bottom: true }),
  // water-tower roof: stairs down to the brick roof, tower legs
  ...stairs(-16, -28, -12, -22, 1.2, 3.6, '-z', 6, CON()),
  solid(-20.5, -38.5, -20, -38, 3.6, 9), solid(-16, -38.5, -15.5, -38, 3.6, 9), solid(-20.5, -34, -20, -33.5, 3.6, 9), solid(-16, -34, -15.5, -33.5, 3.6, 9),
  box(-24, -30, -21, -29, 3.6, 4.4, CON(0xb8b0a4)),
  // brick roof: stair housing (walk through, or onto its roof), ramp down to the plaza roof, bridge to the bleachers
  ...room(-20, -21, -14, -15, { y: 1.2, h: 2.8, doors: { e: [[-19.6, -16.6]], s: [[-18.5, -15.5]] }, wall: { mat: 'brick', color: 0xb86a4a }, top: CON(0xa8a29a) }),
  ramp(-24, -27, -20, -15, 1.2, 4.4, '+z', CON(0xa8a29a)),
  ramp(-12, -24, -8, -20, 0, 1.2, '-x', CON()),
  deck(-22, -14, -18, -10, 1.2, 0.4, { mat: 'planks', color: 0xb89a7a }), rail(-22, -14, -22, -10, 1.2), rail(-18, -14, -18, -10, 1.2),
  // plaza roof: skylights + AC units around the light-well, the hoop area on the east side
  box(-10, -30, -7, -27.6, 0, 1.0, { mat: 'plain', color: K.glass }), box(1, -22, 5, -20.4, 0, 1.1, { mat: 'container', color: 0xcfd6dc }),
  box(-11, -19.8, -8.5, -18.2, 0, 1.6, { mat: 'container', color: 0xb9c4cf }),
  // second alley: two bridges onto the court
  deck(-10, -18, -6, -14, 0, 0.4, { mat: 'planks', color: 0xb89a7a }), rail(-10, -18, -10, -14, 0), rail(-6, -18, -6, -14, 0),
  deck(4, -18, 8, -14, 0, 0.4, { mat: 'planks', color: 0xb89a7a }), rail(4, -18, 4, -14, 0), rail(8, -18, 8, -14, 0),
  // low roof: greenhouse (glass walls, walkable roof), bridge to the east roof
  ...room(17, -38, 23.5, -30, { h: 3.0, doors: { w: [[-36, -32]], n: [[18.5, 21.5]] }, wall: { mat: 'plain', color: K.glass }, top: { mat: 'plain', color: 0xd8f0ff, perch: true } }),
  box(13, -27, 15.4, -25, 0, 1.2, { mat: 'container', color: 0xcfd6dc }),
  deck(16, -24, 20, -20, 0, 0.4, { mat: 'planks', color: 0xb89a7a }), rail(16, -24, 16, -20, 0), rail(20, -24, 20, -20, 0),
  // east roof: AC units, billboard legs
  box(18, -16, 21, -13, 0, 1.6, { mat: 'container', color: 0xd8c3a5 }), box(20, -10, 23, -8.6, 0, 1.0, CON(0xb8b0a4)),
  solid(23.2, -18.4, 23.6, -18, 0, 7.2), solid(23.2, -10, 23.6, -9.6, 0, 7.2),
  // bleachers beside the court, ramp down from the bleacher roof
  ...stairs(-24, -10, -18, 0, 1.2, 3.6, '-x', 4, { mat: 'wood', color: 0xd8a06a }),
  ramp(-14, -8, -10, -4, 0, 1.2, '-x', CON(K.roof2)),
  // court-side benches and the decor hoop pole
  box(-4, -10.8, 4, -10.2, 0, 0.6, { mat: 'wood' }),
  solid(-0.15, 12.85, 0.15, 13.15, 0, 3.2),
  solid(-11.12, -12.12, -10.88, -11.88, 0, 6), solid(10.88, -12.12, 11.12, -11.88, 0, 6), // string-light posts
  box(22.25, -37.4, 23.05, -31, 0, 0.45, { mat: 'wood' }), solid(22.25, -37.4, 23.05, -31, 0.45, 1.8), // greenhouse planter + its plants
);

export const SKYLINE = {
  name: 'Skyline Courts',
  blurb: 'Sunset rooftops: hop the alleys between roofs, a water-tower lookout and the court in the middle',
  quip: 'Skyline Courts — those alleys are NOT shortcuts.',
  sky: 'golden',
  killY: -6,
  half: { minX: -26, maxX: 26, minZ: -48, maxZ: 48 },
  spawnZ: 45, spawnY: 2.0,
  modes: { zones: [[-10, -9, 10, 9, 0]], hoop: { x: 5, z: -26, y: 0, r: 3.4 }, tip: [-4, 0, -6] },
  map: { bg: 0x6d6a78 },
  sym: S,
  mirrored: M,
  decor: buildSkylineDecor,
};

// ---------------------------------------------------------------------------
function facadeTex(r) {
  return canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#d9c7b8'; x.fillRect(0, 0, w, h);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      x.fillStyle = r() < 0.35 ? '#ffd79a' : '#3b4a66';
      x.fillRect(i * 64 + 12, j * 64 + 14, 40, 38);
      x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(i * 64 + 10, j * 64 + 52, 44, 4);
    }
  });
}

function buildSkylineDecor(scene, def, env) {
  const group = decorGroup(scene);
  const r = rng(77);
  const anim = [];
  spawnPads(group, def, { radius: 3.0 });
  railings(group, allEntries(def));
  const entries = allEntries(def);
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const ftex = facadeTex(r);
  const facadeMat = (tint, rep) => { const t = ftex.clone(); t.needsUpdate = true; t.repeat.set(rep[0], rep[1]); return std(tint, 0.75, 0.05, { map: t, emissive: 0x3a2a10, emissiveMap: t, emissiveIntensity: 0.25 }); };
  const dark = std(0x2b2f45, 0.4, 0.6);

  // ---- each building falls away to the street far below
  const tints = [0xffffff, 0xffe3d1, 0xd6e4ff, 0xffd6ea, 0xfff1c4];
  entries.filter((e) => e.kind === 'box' && e.min[1] <= SLAB + 0.01 && e.opts.paintable !== false).forEach((e, i) => {
    const w = e.max[0] - e.min[0], d = e.max[2] - e.min[2], h = SLAB + 76;
    const m = new THREE.Mesh(boxGeo, facadeMat(tints[i % tints.length], [Math.max(1, w / 6), h / 6]));
    m.scale.set(w - 0.02, h, d - 0.02); m.position.set((e.min[0] + e.max[0]) / 2, -76 + h / 2 - 0.02, (e.min[2] + e.max[2]) / 2);
    m.receiveShadow = true; group.add(m);
  });
  const street = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), std(0x6d6a78, 1, 0));
  street.rotation.x = -Math.PI / 2; street.position.y = -76; group.add(street);
  // neighbouring towers + rooftop clutter
  const ttints = [0xffe3d1, 0xd6e4ff, 0xffd6ea, 0xe0ffd9, 0xfff1c4, 0xe6dcff];
  const blinks = [];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + r() * 0.12, d = 62 + r() * 60;
    const w = 14 + r() * 14, dd = 14 + r() * 14, h = 60 + r() * 70;
    const m = new THREE.Mesh(boxGeo, facadeMat(ttints[i % ttints.length], [w / 6, h / 6]));
    m.scale.set(w, h, dd); m.position.set(Math.cos(a) * d, -76 + h / 2, Math.sin(a) * d * 1.25); m.receiveShadow = true; group.add(m);
    const top = -76 + h;
    if (r() < 0.5) {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.3, 12, 6), dark); ant.position.set(m.position.x, top + 6, m.position.z); group.add(ant);
      const blink = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3030 })); blink.position.set(m.position.x, top + 12.2, m.position.z); group.add(blink); blinks.push(blink);
    }
  }
  anim.push((t) => { const on = Math.sin(t * 3) > 0.3; for (const b of blinks) b.visible = on; });

  // ---- parapets: low lips along every roof edge that faces an alley
  const lips = [];
  for (const e of entries.filter((e) => e.kind === 'box' && e.min[1] <= SLAB + 0.01 && e.opts.paintable !== false)) {
    const [x0, , z0] = e.min, [x1, y1, z1] = e.max;
    const covered = (x, z) => entries.some((o) => o !== e && o.min[1] < y1 + 0.5 && o.max[1] >= y1 - 0.05 && x > o.min[0] && x < o.max[0] && z > o.min[2] && z < o.max[2]);
    for (const [ax, az, bx, bz, nx, nz] of [[x0, z0, x1, z0, 0, -1], [x1, z0, x1, z1, 1, 0], [x0, z1, x1, z1, 0, 1], [x0, z0, x0, z1, -1, 0]]) {
      const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 2));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        if (covered(x + nx * 0.3, z + nz * 0.3)) continue;
        // a lip only where nothing stands on the roof edge
        if (entries.some((o) => o !== e && o.min[1] >= y1 - 0.05 && o.min[1] < y1 + 0.5 && x > o.min[0] - 0.2 && x < o.max[0] + 0.2 && z > o.min[2] - 0.2 && z < o.max[2] + 0.2)) continue;
        lips.push({ p: [x + nx * 0.12, y1 - 0.3, z + nz * 0.12], s: [nz ? len / n : 0.24, 0.5, nx ? len / n : 0.24] });
      }
    }
  }
  instanced(group, boxGeo, std(0xcdc4b8, 0.85, 0), lips);

  // ---- water tower on the tall roof (legs are solid)
  for (const s of [1, -1]) {
    const cx = -18 * s, cz = -36 * s;
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 3.6, 20), std(0x9a6a48, 0.8, 0)); tank.position.set(cx, 11.0, cz); tank.castShadow = true; group.add(tank);
    const roofC = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.4, 20), std(0x5a3a2c, 0.8, 0)); roofC.position.set(cx, 13.5, cz); roofC.castShadow = true; group.add(roofC);
    const deckT = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, 0.25, 20), dark); deckT.position.set(cx, 9.1, cz); group.add(deckT);
    for (const [lx, lz] of [[-2.25, -2.25], [2.25, -2.25], [-2.25, 2.25], [2.25, 2.25]]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 5.4, 6), dark); leg.position.set(cx + lx * s, 6.3, cz + lz * s); leg.castShadow = true; group.add(leg); }
  }

  // ---- the court: painted lines, hoops at the court ends, string lights
  const lineMat = new THREE.MeshBasicMaterial({ color: K.courtLine, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.4, 3.6, 40), lineMat); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.01; ring.userData.noAudit = true; group.add(ring);
  const mid = new THREE.Mesh(new THREE.PlaneGeometry(27, 0.2), lineMat); mid.rotation.x = -Math.PI / 2; mid.position.y = 0.01; mid.userData.noAudit = true; group.add(mid);
  for (const s of [1, -1]) {
    const arc = new THREE.Mesh(new THREE.RingGeometry(5.8, 6.0, 40, 1, 0, Math.PI), lineMat); arc.rotation.x = -Math.PI / 2; arc.rotation.z = s > 0 ? 0 : Math.PI; arc.position.set(0, 0.01, 13.9 * s); arc.userData.noAudit = true; group.add(arc); // the key arc opens towards the middle
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.2, 8), dark); pole.position.set(0, 1.6, 13 * s);
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, 0.08), std(0xffffff, 0.3, 0.1)); board.position.set(0, 3.6, 12.8 * s);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.03, 6, 16), std(0xff6a1f, 0.4, 0.4)); rim.rotation.x = Math.PI / 2; rim.position.set(0, 3.15, 12.45 * s);
    pole.name = board.name = rim.name = 'decorHoop'; // hidden in Hue Hoops (real hoops are placed there)
    group.add(pole, board, rim);
  }
  const bulbs = [], linePos = [];
  for (const x of [-11, 11]) {
    let prev = null;
    for (let i = 0; i <= 24; i++) {
      const t = i / 24, p = [x, 6.0 - Math.sin(t * Math.PI) * 1.1, -12 + t * 24];
      if (prev) linePos.push(...prev, ...p);
      prev = p;
      bulbs.push({ p: [p[0], p[1] - 0.12, p[2]] });
    }
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(linePos, 3));
  group.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x2b2f45 })));
  instanced(group, new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.3, 1.8) }), bulbs);
  instanced(group, new THREE.CylinderGeometry(0.08, 0.1, 6, 8), dark, [[-11, -12], [11, -12], [-11, 12], [11, 12]].map(([x, z]) => ({ p: [x, 3, z] })));

  // ---- billboard on the east roof (legs are solid), with the stage name
  for (const s of [1, -1]) {
    const b = nameBoard(def.name, { w: 9.2, h: 3.4, accent: '#ff2e88', bg: '#1b1e2b', fg: '#ffffff', frame: 0x2b2f45, legH: 0, size: 80 });
    b.position.set(23.4 * s, 7.2, -14 * s); b.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; group.add(b);
    const back = nameBoard(def.name, { w: 9.2, h: 3.4, accent: '#ff2e88', bg: '#1b1e2b', fg: '#ffffff', frame: 0x2b2f45, legH: 0, size: 80 });
    back.position.set(23.4 * s, 7.2, -14 * s); back.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2; group.add(back);
    instanced(group, boxGeo, dark, [-18.2, -9.8].map((z) => ({ p: [23.4 * s, 3.6, z * s], s: [0.4, 7.2, 0.4] })));
  }

  // ---- greenhouse plants, AC fans, pigeons
  const plants = [];
  for (let i = 0; i < 6; i++) plants.push({ p: [22.65, 0.45, -36.8 + i * 1.1], s: [0.5, 0.9 + r() * 0.6, 0.5] });
  for (const p of [...plants]) plants.push({ p: [-p.p[0], p.p[1], -p.p[2]], s: p.s });
  instanced(group, new THREE.ConeGeometry(0.6, 1.4, 6), std(0x4f9a4c, 0.8, 0), plants.map((p) => ({ ...p, p: [p.p[0], p.p[1] + 0.7 * p.s[1], p.p[2]] })));
  const fans = [];
  for (const e of entries.filter((e) => e.opts.mat === 'container' && e.max[1] < 2)) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, 0.16), dark);
    f.position.set((e.min[0] + e.max[0]) / 2, e.max[1] + 0.06, (e.min[2] + e.max[2]) / 2); group.add(f); fans.push(f);
  }
  anim.push((t) => fans.forEach((f, i) => { f.rotation.y = t * 9 + i; }));

  return {
    group,
    update(t) { for (const f of anim) f(t); },
    setTeamColors: (a, b) => setTeamColors(group, a, b),
  };
}
