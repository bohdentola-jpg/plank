// Facility definitions + 3D environment builders. Six different looks.
import * as THREE from 'three';
import { mat, basic, B, Bc, C, S, G, at, plane, rod, blob, extrude, own } from './kit.js';
import * as TX from './tex.js';
import { RNG, lerp } from './util.js';

export const FACILITIES = [
  {
    id: 'sunny', heat: 1.2, name: 'Sunny Acres Self Storage', short: 'Sunny Acres', style: 'driveup', unlock: 0,
    blurb: 'Drive-up units on the edge of town. Cheap, dusty, full of surprises.',
    door: '#e8641c', wall: '#e6dccb', trim: '#e8641c', roof: '#8a8f94',
    sizes: { '5x5': 3, '5x10': 4, '10x10': 2 },
    themes: { household: 4, hoarder: 3, kids: 2, sports: 2, tools: 2, holiday: 1, music: 1, outdoor: 1, office: 1, retro: 1, cards: 0.8 },
    luck: 1, wealth: 1, safe: 0.03, lots: 3, fee: 0, npcs: ['marv', 'rosa', 'gus', 'pruitts', 'hector', 'lorna'], open: 1,
    sky: ['#7fb3d9', '#cfe2ee', '#f4dfc0'], sun: { color: '#ffe2b8', i: 2.6, pos: [-9, 9, 12] }, hemi: ['#cfe2f2', '#8a7a62', 1.1], fog: ['#dfe7e6', 30, 95],
  },
  {
    id: 'fenwick', heat: 1.3, name: 'Fenwick Basement Lockers', short: 'Fenwick Lockers', style: 'cage', unlock: 1500,
    blurb: 'Wire cages under an old department store. You can see in — a little.',
    door: '#9aa0a4', wall: '#bdb8ad', trim: '#3a3d40',
    sizes: { '5x5': 3, '5x10': 4, '10x10': 1 },
    themes: { collector: 2.5, retro: 2, office: 2, household: 2, antique: 1.5, holiday: 1, cards: 1.2, fashion: 1 },
    luck: 1.15, wealth: 1.05, safe: 0.06, lots: 3, fee: 25, npcs: ['yuki', 'hector', 'deb', 'gus', 'marv', 'lorna'], open: 1.1,
    sky: ['#2a2a2a', '#2a2a2a', '#2a2a2a'], hemi: ['#c8d0c8', '#4a4438', 0.55], fog: ['#1d1d1b', 10, 34],
  },
  {
    id: 'westside', heat: 1.45, name: 'Westside Climate Storage', short: 'Westside Climate', style: 'indoor', unlock: 3500,
    blurb: 'Clean hallways, climate control, apartment leftovers from the city.',
    door: '#2c6fb0', wall: '#d9d4c8', trim: '#2c6fb0',
    sizes: { '5x10': 2, '10x10': 4, '10x15': 3 },
    themes: { household: 3, fashion: 2.5, music: 2, retro: 2, collector: 1.5, office: 1.5, sports: 1.5, tech: 0, cards: 1.2 },
    luck: 1.2, wealth: 1.2, safe: 0.07, lots: 3, fee: 40, npcs: ['lorna', 'yuki', 'hector', 'deb', 'rosa', 'gus'], open: 1.2,
    sky: ['#e8eef0', '#e8eef0', '#e8eef0'], hemi: ['#f2f4f6', '#8a8a86', 0.9], fog: ['#cfd6d8', 14, 46],
  },
  {
    id: 'hillcrest', heat: 1.3, name: 'Hillcrest Barn Lockers', short: 'Hillcrest Barns', style: 'barn', unlock: 7000,
    blurb: 'Converted horse barns out past the orchards. Estate stuff. Old stuff.',
    door: '#f2ede2', wall: '#8e2f25', trim: '#f2ede2', roof: '#5a5f63',
    sizes: { '10x10': 3, '10x15': 3, '5x10': 1 },
    themes: { antique: 4, tools: 2, outdoor: 2, military: 1.2, car: 1, household: 1.2, holiday: 0.6 },
    luck: 1.35, wealth: 1.35, safe: 0.09, lots: 3, fee: 60, npcs: ['deb', 'marv', 'wendell', 'rosa', 'pruitts', 'lorna'], open: 1.6,
    sky: ['#8fb0d8', '#f0d8b0', '#f2b97a'], sun: { color: '#ffcf96', i: 2.8, pos: [12, 6, 10] }, hemi: ['#f0dcc0', '#6a5a3a', 1.0], fog: ['#e8d8c0', 30, 100],
  },
  {
    id: 'harbor', heat: 1.3, name: 'Port Juniper Container Yard', short: 'Port Juniper', style: 'container', unlock: 15000,
    blurb: 'Shipping containers by the docks. Big boxes, big swings.',
    door: '#b5402f', wall: '#b5402f', trim: '#1b1a17',
    sizes: { '20ft': 1 },
    themes: { car: 2.5, tools: 2, collector: 1.5, retro: 1.5, outdoor: 1.5, hoarder: 1, music: 1, luxury: 0.6, household: 1 },
    luck: 1.5, wealth: 1.45, safe: 0.12, lots: 3, fee: 90, npcs: ['pruitts', 'wendell', 'yuki', 'lorna', 'marv', 'hector'], open: 2.4,
    sky: ['#3d4f7a', '#d8907a', '#f7c48a'], sun: { color: '#ffb27a', i: 2.4, pos: [-14, 5, 6] }, hemi: ['#e8b8a0', '#4a3a3a', 0.9], fog: ['#d8a890', 30, 110],
  },
  {
    id: 'vault', heat: 1.6, name: 'The Lindqvist Vault', short: 'Lindqvist Vault', style: 'vault', unlock: 45000,
    blurb: 'Private vaults downtown. Estates of the very rich. Bring money.',
    door: '#b8bcc0', wall: '#3a2418', trim: '#c9a043',
    sizes: { '5x10': 2, '10x10': 3 },
    themes: { luxury: 4, antique: 3, collector: 3, art: 0, fashion: 2, cards: 1 },
    luck: 1.9, wealth: 2.0, safe: 0.35, lots: 3, fee: 150, npcs: ['wendell', 'deb', 'lorna', 'hector', 'yuki'], open: 5,
    sky: ['#14110f', '#14110f', '#14110f'], hemi: ['#fff4e0', '#3a2a20', 0.7], fog: ['#14110f', 16, 50],
  },
];

export const FAC = Object.fromEntries(FACILITIES.map((f) => [f.id, f]));

const SP = 3.7; // slot spacing (m)

function skyDome(top, mid, bottom) {
  const geo = new THREE.SphereGeometry(180, 24, 16);
  const m = new THREE.MeshBasicMaterial({ map: TX.skyTex(top, mid, bottom), side: THREE.BackSide, fog: false, depthWrite: false });
  const s = new THREE.Mesh(geo, m);
  s.renderOrder = -10;
  return s;
}

function cloud(rng, col = '#ffffff') {
  const g = new THREE.Group();
  const m = basic(col, { transparent: true, opacity: 0.92, fog: false });
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), m);
    s.position.set(rng.range(-3, 3), rng.range(-0.3, 0.6), rng.range(-1, 1));
    s.scale.set(rng.range(2, 3.5), rng.range(1, 1.6), rng.range(1.4, 2));
    g.add(s);
  }
  return g;
}

function tree(rng, s = 1) {
  const g = new THREE.Group();
  const trunk = C(0.12 * s, 0.18 * s, 1.6 * s, mat('#5a4030'), 0, 0, 0, 7);
  g.add(trunk);
  const leaf = mat(rng.pick(['#5d7a3a', '#4f6e35', '#6b8a45', '#7a8a3a']), { rough: 0.95, flat: true });
  for (let i = 0; i < 3; i++) {
    const r = rng.range(0.9, 1.4) * s;
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), leaf);
    b.position.set(rng.range(-0.5, 0.5) * s, 1.8 * s + i * 0.5 * s, rng.range(-0.5, 0.5) * s);
    b.castShadow = true;
    g.add(b);
  }
  return g;
}

function hills(group, color, dist = 70, n = 9, rng) {
  for (let i = 0; i < n; i++) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(color, { rough: 1, flat: true }));
    const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * 2.4;
    h.position.set(Math.cos(a) * dist + rng.range(-8, 8), -1, Math.sin(a) * dist);
    h.scale.set(rng.range(14, 26), rng.range(5, 12), rng.range(10, 16));
    group.add(h);
  }
}

function lightPole(col = '#5a5f63') {
  const m = mat(col, { rough: 0.5, metal: 0.5 });
  const g = G(C(0.07, 0.09, 6, m, 0, 0, 0, 8), rod([0, 5.9, 0], [0, 6, 1.1], 0.05, m), B(0.4, 0.12, 0.25, m, 0, 5.85, 1.2));
  g.add(at(new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.2), basic('#ffe8b0')), 0, 5.84, 1.2, Math.PI / 2, 0, 0));
  return g;
}

function bollard() {
  return G(C(0.08, 0.08, 0.9, mat('#e8b919', { rough: 0.5 }), 0, 0, 0, 10), C(0.081, 0.081, 0.08, mat('#1b1b1b'), 0, 0.6, 0, 10));
}

export function padlock() {
  const g = G(B(0.06, 0.07, 0.025, mat('#b89a3a', { rough: 0.3, metal: 0.9 })));
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 6, 12, Math.PI), mat('#d0d4d8', { rough: 0.2, metal: 1 }));
  shackle.position.y = 0.07;
  g.add(shackle);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// ------------------------------------------------------------------ doors
function rollUpDoor(w, h, color, key) {
  const { map, bump } = TX.rollDoor(color, key);
  const m = new THREE.MeshStandardMaterial({ map: map.clone(), bumpMap: bump.clone(), bumpScale: 1.5, roughness: 0.55, metalness: 0.25 });
  m.map.needsUpdate = true;
  m.bumpMap.needsUpdate = true;
  m.userData.own = true;
  const geo = new THREE.PlaneGeometry(w, h);
  geo.translate(0, -h / 2, 0); // pivot at top
  const door = new THREE.Mesh(geo, m);
  door.position.y = h;
  door.castShadow = true;
  door.receiveShadow = true;
  const g = G(door);
  const lock = padlock();
  lock.position.set(0, 0.12, 0.03);
  g.add(lock);
  return {
    obj: g,
    lock,
    open(t) {
      const s = Math.max(0.02, 1 - t);
      door.scale.y = s;
      m.map.repeat.y = s;
      m.map.offset.y = 1 - s;
      m.bumpMap.repeat.y = s;
      m.bumpMap.offset.y = 1 - s;
      lock.visible = t < 0.01 && lock.userData.cut !== true;
      lock.position.y = 0.12 + (1 - s) * h;
    },
    kind: 'roll',
  };
}

function swingDoors(w, h, makeLeaf, key) {
  const lw = w / 2;
  const left = new THREE.Group(), right = new THREE.Group();
  left.position.set(-lw, 0, 0);
  right.position.set(lw, 0, 0);
  const l = makeLeaf(lw, h, -1);
  l.position.x = lw / 2;
  left.add(l);
  const r = makeLeaf(lw, h, 1);
  r.position.x = -lw / 2;
  right.add(r);
  const lock = padlock();
  lock.position.set(0, h * 0.45, 0.08);
  const g = G(left, right, lock);
  return {
    obj: g,
    lock,
    open(t) {
      left.rotation.y = -t * 2.3;
      right.rotation.y = t * 2.3;
      lock.visible = t < 0.01 && lock.userData.cut !== true;
    },
    kind: 'swing',
  };
}

function containerLeaf(color) {
  return (w, h, side) => {
    const { map, bump } = TX.corrugated(color, { vertical: true, ribs: 6, rust: 0.25, key: 'cdoor' });
    const m = mat('#ffffff', { map, bump, bumpScale: 2, rough: 0.6, metal: 0.3 });
    const g = G(Bc(w - 0.02, h - 0.04, 0.05, m, 0, h / 2, 0));
    const bar = mat('#9a9a96', { rough: 0.4, metal: 0.8 });
    for (const fx of [-0.25, 0.25]) {
      g.add(rod([fx * w, 0.1, 0.06], [fx * w, h - 0.1, 0.06], 0.018, bar));
      g.add(Bc(0.1, 0.06, 0.04, bar, fx * w, h * 0.45, 0.08));
    }
    return g;
  };
}

function barnLeaf(color, trim) {
  return (w, h) => {
    const wm = mat('#ffffff', { map: TX.wood(color, { planks: 4, key: 'barnd' }), rough: 0.85 });
    const tm = mat(trim, { rough: 0.8 });
    const g = G(Bc(w - 0.02, h - 0.02, 0.05, wm, 0, h / 2, 0));
    g.add(Bc(w - 0.04, 0.1, 0.02, tm, 0, 0.1, 0.035), Bc(w - 0.04, 0.1, 0.02, tm, 0, h - 0.1, 0.035), Bc(0.1, h - 0.1, 0.02, tm, -w / 2 + 0.06, h / 2, 0.035), Bc(0.1, h - 0.1, 0.02, tm, w / 2 - 0.06, h / 2, 0.035));
    const diag = Bc(0.09, Math.hypot(w - 0.2, h - 0.3), 0.02, tm, 0, h / 2, 0.036);
    diag.rotation.z = Math.atan2(w - 0.2, h - 0.3);
    g.add(diag);
    return g;
  };
}

function cageLeaf() {
  return (w, h) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.06, h - 0.06), mat('#ffffff', { map: TX.chainlink(), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, metal: 0.6, rough: 0.4 }));
    mesh.material.map.repeat.set((w - 0.06) * 4, (h - 0.06) * 4);
    mesh.position.y = h / 2;
    mesh.castShadow = true;
    const fm = mat('#7a7e82', { rough: 0.4, metal: 0.7 });
    return G(mesh, Bc(w, 0.04, 0.04, fm, 0, 0.02, 0), Bc(w, 0.04, 0.04, fm, 0, h - 0.02, 0), Bc(0.04, h, 0.04, fm, -w / 2, h / 2, 0), Bc(0.04, h, 0.04, fm, w / 2, h / 2, 0));
  };
}

function vaultDoor(w, h) {
  const steel = mat('#b8bcc0', { rough: 0.28, metal: 0.95 });
  const dark = mat('#4a4e52', { rough: 0.35, metal: 0.9 });
  const leaf = G(Bc(w, h, 0.12, steel, w / 2, h / 2, 0));
  for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) leaf.add(S(0.015, dark, 0.12 + i * ((w - 0.24) / 3), 0.15 + j * ((h - 0.3) / 5), 0.065, 6, 4));
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 8, 24), mat('#c9a043', { rough: 0.3, metal: 1 }));
  wheel.position.set(w * 0.7, h * 0.5, 0.1);
  leaf.add(wheel);
  for (let k = 0; k < 3; k++) leaf.add(at(rod([0, -0.16, 0], [0, 0.16, 0], 0.012, mat('#c9a043', { rough: 0.3, metal: 1 })), w * 0.7, h * 0.5, 0.1, 0, 0, (k * Math.PI) / 3));
  const hinge = new THREE.Group();
  hinge.position.x = -w / 2;
  hinge.add(leaf);
  const lock = padlock();
  lock.position.set(w * 0.38, h * 0.42, 0.1);
  const g = G(hinge, lock);
  return {
    obj: g,
    lock,
    open(t) {
      hinge.rotation.y = -t * 2.2;
      wheel.rotation.z = t * 6;
      lock.visible = t < 0.01 && lock.userData.cut !== true;
    },
    kind: 'vault',
  };
}

// ------------------------------------------------------------------ build
// lots: [{ size:{w,d,h}, number }]. Returns { group, slots, lights, cam }
export function buildFacility(fac, lots, seed = 1) {
  const rng = new RNG(seed);
  const group = new THREE.Group();
  const nFill = fac.style === 'container' ? 3 : 4;
  const N = lots.length + nFill * 2;
  const slots = [];
  const lights = {};
  const sx = (i) => (i - (N - 1) / 2) * SP;
  const style = fac.style;
  const ctx = { fac, rng, group, N, sx, lots, slots, lights };

  // shared lighting
  const hemi = new THREE.HemisphereLight(fac.hemi[0], fac.hemi[1], fac.hemi[2]);
  group.add(hemi);
  lights.hemi = hemi;
  lights.hemiBase = fac.hemi[2];
  if (fac.sun) {
    const sun = new THREE.DirectionalLight(fac.sun.color, fac.sun.i);
    sun.position.set(...fac.sun.pos);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -16; sc.right = 16; sc.top = 12; sc.bottom = -12; sc.near = 1; sc.far = 50;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    group.add(sun, sun.target);
    lights.sun = sun;
    lights.sunBase = fac.sun.i;
  }

  const builders = { driveup: buildDriveup, indoor: buildIndoor, container: buildContainerYard, barn: buildBarn, cage: buildCage, vault: buildVault };
  builders[style](ctx);
  return { group, slots, lights, style, fac, cam: ctx.camOut };
}

function unitNumber(rng, base) {
  return String(base + rng.int(0, 9));
}

function numberPlate(text, bg = '#f4f1ea', fg = '#1b1a17', w = 0.42, h = 0.2, font) {
  const t = TX.signTex(text, { bg, fg, w: 256, h: 128, size: 84, border: fg, font });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat('#ffffff', { map: t, rough: 0.6 }));
  return m;
}

function slotList(ctx, makeDoor) {
  const { lots, N, sx, rng, slots } = ctx;
  const first = Math.floor((N - lots.length) / 2);
  let base = rng.int(1, 4) * 100 + rng.int(0, 5) * 10;
  for (let i = 0; i < N; i++) {
    const lotIdx = i - first;
    const lot = lotIdx >= 0 && lotIdx < lots.length ? lots[lotIdx] : null;
    const w = lot ? lot.size.w : rng.pick([1.5, 3.0, 3.0]);
    const num = lot ? lot.number : String(base + i);
    slots.push({ i, x: sx(i), w, lot, num, lotIdx: lot ? lotIdx : -1 });
  }
  return slots;
}

// ---- 1. drive-up
function buildDriveup(ctx) {
  const { fac, group, rng, N, sx } = ctx;
  const sky = skyDome(...fac.sky);
  group.add(sky);
  for (let i = 0; i < 6; i++) {
    const c = cloud(rng);
    c.position.set(rng.range(-80, 80), rng.range(28, 45), rng.range(-120, -60));
    group.add(c);
  }
  hills(group, '#9aa58a', 85, 9, rng);
  // ground
  const asphalt = TX.asphalt();
  asphalt.repeat.set(20, 20);
  const ground = plane(160, 160, mat('#ffffff', { map: asphalt, rough: 0.95 }));
  ground.rotation.x = -Math.PI / 2;
  group.add(ground);
  const apronTex = TX.concrete('#b7b2a8', 'apron');
  apronTex.repeat.set(N * 2, 1);
  const apron = plane(N * SP + 4, 1.6, mat('#ffffff', { map: apronTex, rough: 0.95 }));
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(0, 0.005, 0.8);
  group.add(apron);
  // painted lane line
  for (let i = -12; i < 12; i++) {
    const ln = plane(1.4, 0.12, mat('#e8d27a', { rough: 0.9 }));
    ln.rotation.x = -Math.PI / 2;
    ln.position.set(i * 2.6, 0.006, 6.5);
    group.add(ln);
  }

  const slots = slotList(ctx);
  const H = 3.1, depth = 7.2, total = N * SP;
  const wallM = mat('#ffffff', { map: TX.block(fac.wall), rough: 0.9 });
  wallM.map.repeat.set(1, 1);
  const trimM = mat(fac.trim, { rough: 0.6 });
  // facade pieces
  for (const s of slots) {
    const dw = Math.max(1.2, s.w - 0.25), dh = 2.3;
    const pier = (SP - dw) / 2;
    group.add(B(pier, H, 0.25, wallM, s.x - dw / 2 - pier / 2, 0, -0.12), B(pier, H, 0.25, wallM, s.x + dw / 2 + pier / 2, 0, -0.12), B(dw, H - dh, 0.25, wallM, s.x, dh, -0.12));
    // door track frame
    group.add(B(0.06, dh, 0.08, mat('#6b6f72', { metal: 0.6, rough: 0.4 }), s.x - dw / 2 - 0.03, 0, -0.02), B(0.06, dh, 0.08, mat('#6b6f72', { metal: 0.6, rough: 0.4 }), s.x + dw / 2 + 0.03, 0, -0.02));
    const door = rollUpDoor(dw, dh, fac.door, s.lot ? 'lot' + s.i : 'f' + (s.i % 3));
    door.obj.position.set(s.x, 0, -0.06);
    group.add(door.obj);
    s.door = door;
    s.doorW = dw;
    s.doorH = dh;
    const plate = numberPlate(s.num);
    plate.position.set(s.x, dh + 0.32, 0.011);
    group.add(plate);
    if (!s.lot && rng.chance(0.15)) door.open(rng.range(0.1, 0.25));
  }
  // trim band + roof
  group.add(B(total + 0.4, 0.28, 0.3, trimM, 0, H - 0.28, -0.1));
  const roof = B(total + 0.6, 0.12, depth + 0.8, mat(fac.roof, { rough: 0.6, metal: 0.4 }), 0, H, -depth / 2 + 0.3);
  group.add(roof);
  // back + end walls of the building
  group.add(B(total, H, 0.2, wallM, 0, 0, -depth), B(0.2, H, depth, wallM, -total / 2 - 0.1, 0, -depth / 2), B(0.2, H, depth, wallM, total / 2 + 0.1, 0, -depth / 2));
  // second row across the drive, back to camera (only seen in wide shots)
  const row2 = G(B(total, H, 6, wallM, 0, 0, 0), B(total + 0.6, 0.12, 6.8, mat(fac.roof, { rough: 0.6, metal: 0.4 }), 0, H, 0), B(total + 0.4, 0.28, 0.3, trimM, 0, H - 0.28, -3.05));
  row2.position.set(0, 0, 16);
  group.add(row2);
  // bollards + poles + trees
  for (const x of [-total / 2 - 0.6, total / 2 + 0.6]) {
    const b = bollard();
    b.position.set(x, 0, 0.6);
    group.add(b);
  }
  for (const x of [-total / 2 - 3, total / 2 + 3]) {
    const p = lightPole();
    p.position.set(x, 0, 2.6);
    p.rotation.y = Math.PI;
    group.add(p);
  }
  for (let i = 0; i < 14; i++) {
    const t = tree(rng, rng.range(0.9, 1.6));
    t.position.set(rng.range(-40, 40), 0, rng.range(-22, -12));
    group.add(t);
  }
  for (let i = 0; i < 6; i++) {
    const t = tree(rng, rng.range(1, 1.5));
    t.position.set(rng.sign() * rng.range(total / 2 + 6, 30), 0, rng.range(-4, 12));
    group.add(t);
  }
  // office + sign
  const office = G(B(5, 3.2, 4, mat('#ffffff', { map: TX.block('#efe7d8'), rough: 0.9 })), B(5.6, 0.15, 4.6, mat(fac.roof, { rough: 0.6 }), 0, 3.2, 0), B(1, 2.1, 0.05, mat('#3a5a6a', { rough: 0.2, metal: 0.4 }), 0.8, 0, 2.01), B(1.6, 1.0, 0.05, mat('#3a5a6a', { rough: 0.15, metal: 0.4 }), -1.2, 1.0, 2.01));
  office.position.set(-total / 2 - 9, 0, 3);
  office.rotation.y = 0.5;
  group.add(office);
  const signG = signBoard(fac.short.toUpperCase(), 'SELF STORAGE', fac.trim, '#f4f1ea');
  signG.position.set(total / 2 + 6, 0, 5);
  signG.rotation.y = -0.4;
  group.add(signG);
  // fence along the back
  const fence = new THREE.Mesh(new THREE.PlaneGeometry(90, 2.2), mat('#ffffff', { map: TX.chainlink(), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, rough: 0.5, metal: 0.5 }));
  fence.material.map.repeat.set(90 * 3, 2.2 * 3);
  fence.position.set(0, 1.1, -10);
  group.add(fence);
  // weed tufts along the wall, never in front of a door
  const weedM = [mat('#6b7a3a', { flat: true }), mat('#7d8c48', { flat: true }), mat('#59672f', { flat: true })];
  const blade = new THREE.ConeGeometry(0.014, 1, 3);
  blade.translate(0, 0.5, 0);
  own(blade);
  for (let i = 0; i < 60; i++) {
    const x = rng.range(-total / 2, total / 2);
    if (slots.some((s) => Math.abs(x - s.x) < (s.doorW || 1.2) / 2 + 0.06)) continue;
    const z = rng.range(0.04, 0.22);
    const n = rng.int(3, 6);
    for (let k = 0; k < n; k++) {
      const b = new THREE.Mesh(blade, rng.pick(weedM));
      b.scale.set(1, rng.range(0.07, 0.2), 1);
      b.position.set(x + rng.range(-0.05, 0.05), 0, z + rng.range(-0.03, 0.03));
      b.rotation.set(rng.range(-0.4, 0.4), 0, rng.range(-0.4, 0.4));
      group.add(b);
    }
  }
  ctx.camOut = { y: 1.7, z: 7.2 };
}

function signBoard(title, sub, bg, fg) {
  const t = TX.signTex(title, { bg, fg, w: 512, h: 128, size: 76, font: '"Saira Stencil One", Impact, sans-serif', key: 'board' });
  const t2 = TX.signTex(sub, { bg: fg, fg: bg, w: 512, h: 96, size: 54, font: '"Courier Prime", monospace', key: 'board2' });
  const post = mat('#5a5f63', { rough: 0.5, metal: 0.5 });
  const g = G(C(0.1, 0.1, 3.4, post, -1.6, 0, 0, 8), C(0.1, 0.1, 3.4, post, 1.6, 0, 0, 8));
  const a = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.0, 0.12), [mat('#333'), mat('#333'), mat('#333'), mat('#333'), mat('#ffffff', { map: t, rough: 0.6 }), mat('#333')]);
  a.position.y = 3.2;
  const b = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.6, 0.12), [mat('#333'), mat('#333'), mat('#333'), mat('#333'), mat('#ffffff', { map: t2, rough: 0.6 }), mat('#333')]);
  b.position.y = 2.4;
  a.castShadow = b.castShadow = true;
  g.add(a, b);
  return g;
}

// ---- 2. indoor hallway
function buildIndoor(ctx) {
  const { fac, group, rng, N, sx } = ctx;
  const slots = slotList(ctx);
  const total = N * SP, H = 3.0, hall = 4.6;
  const floorTex = TX.concrete('#b9b4aa', 'hall');
  floorTex.repeat.set(N, 2);
  const floor = plane(total + 10, hall + 0.4, mat('#ffffff', { map: floorTex, rough: 0.35, metal: 0.05 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, hall / 2);
  group.add(floor);
  // floor stripe
  const stripe = plane(total + 10, 0.1, mat(fac.trim, { rough: 0.6 }));
  stripe.rotation.x = -Math.PI / 2;
  stripe.position.set(0, 0.003, 0.6);
  group.add(stripe);
  const { map, bump } = TX.corrugated('#d8d6d0', { vertical: true, ribs: 10, rust: 0, key: 'hall' });
  const wallM = mat('#ffffff', { map, bump, bumpScale: 1.2, rough: 0.6, metal: 0.2 });
  const wallTex2 = wallM;
  for (const s of slots) {
    const dw = Math.max(1.2, s.w - 0.3), dh = 2.35;
    const pier = (SP - dw) / 2;
    group.add(B(pier, H, 0.15, wallTex2, s.x - dw / 2 - pier / 2, 0, -0.08), B(pier, H, 0.15, wallTex2, s.x + dw / 2 + pier / 2, 0, -0.08), B(dw, H - dh, 0.15, wallTex2, s.x, dh, -0.08));
    const door = rollUpDoor(dw, dh, fac.door, s.lot ? 'lot' + s.i : 'f' + (s.i % 3));
    door.obj.position.set(s.x, 0, -0.04);
    group.add(door.obj);
    s.door = door;
    s.doorW = dw;
    s.doorH = dh;
    const plate = numberPlate(s.num, '#f4f1ea', fac.trim);
    plate.position.set(s.x + dw / 2 + 0.35, 1.55, 0.001);
    group.add(plate);
    // opposite wall doors
    const od = rollUpDoor(dw, dh, fac.door, 'opp' + (s.i % 3));
    od.obj.position.set(s.x + 0.6, 0, hall);
    od.obj.rotation.y = Math.PI;
    group.add(od.obj);
    group.add(B(pier, H, 0.15, wallTex2, s.x + 0.6 - dw / 2 - pier / 2, 0, hall + 0.08), B(pier, H, 0.15, wallTex2, s.x + 0.6 + dw / 2 + pier / 2, 0, hall + 0.08), B(dw, H - dh, 0.15, wallTex2, s.x + 0.6, dh, hall + 0.08));
  }
  // ceiling + fixtures
  const ceil = plane(total + 10, hall + 0.4, mat('#cfcac0', { rough: 0.9 }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, H, hall / 2);
  group.add(ceil);
  const tube = basic('#f4fbff');
  for (let i = -Math.floor(N / 2); i <= Math.floor(N / 2); i++) {
    const f = G(B(1.3, 0.06, 0.3, mat('#e8e8e4', { rough: 0.5 }), 0, -0.06, 0));
    const lens = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.22), tube);
    lens.rotation.x = Math.PI / 2;
    lens.position.y = -0.065;
    f.add(lens);
    f.position.set(i * SP, H, hall / 2);
    group.add(f);
  }
  // overhead lights: a couple of shadowed spots near the lots
  for (const x of [-SP * 1.1, SP * 1.1]) {
    const sp = new THREE.SpotLight('#f2f6ff', 55, 12, 1.2, 0.8, 1.6);
    sp.position.set(x, H - 0.1, hall / 2);
    sp.target.position.set(x, 0, hall / 2 - 0.6);
    sp.castShadow = x < 0;
    sp.shadow.mapSize.set(1024, 1024);
    sp.shadow.bias = -0.0005;
    group.add(sp, sp.target);
  }
  // end wall with exit sign
  const endW = B(0.2, H, hall, wallM, -total / 2 - 1, 0, hall / 2);
  const endE = B(0.2, H, hall, wallM, total / 2 + 1, 0, hall / 2);
  group.add(endW, endE);
  const exit = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.22), basic('#ffffff', { map: TX.signTex('EXIT', { bg: '#a81e1e', fg: '#ffffff', w: 256, h: 96, size: 70 }) }));
  exit.position.set(-total / 2 - 0.89, 2.6, hall / 2);
  exit.rotation.y = Math.PI / 2;
  group.add(exit);
  // building shell behind units
  group.add(B(total + 2, H, 0.2, wallM, 0, 0, -7.2), B(total + 2, 0.1, 7.4, mat('#cfcac0'), 0, H, -3.6));
  ctx.camOut = { y: 1.65, z: 4.25 };
  // a hand truck leaning by the wall for flavor
  const dolly = G(rod([0, 0, 0], [0, 1.2, -0.25], 0.02, mat('#c0392b')), rod([0.3, 0, 0], [0.3, 1.2, -0.25], 0.02, mat('#c0392b')), B(0.36, 0.02, 0.25, mat('#888', { metal: 0.6 }), 0.15, 0, 0.1));
  dolly.position.set(sx(N - 2) + 1.2, 0, hall - 0.5);
  group.add(dolly);
}

// ---- 3. container yard
function containerBox(color, ctx, withDoors = false) {
  const L = 6.06, W = 2.44, H = 2.59;
  const { map, bump } = TX.corrugated(color, { vertical: true, ribs: 18, rust: 0.3, key: 'cont' });
  map.repeat.set(3, 1);
  bump.repeat.set(3, 1);
  const side = mat('#ffffff', { map, bump, bumpScale: 2.2, rough: 0.6, metal: 0.35 });
  const frame = mat(TX.shadeHex(color, -0.3), { rough: 0.5, metal: 0.4 });
  const g = new THREE.Group();
  if (withDoors) {
    // open-front shell (interior built separately) – only outer skin
    g.add(B(0.05, H, L, side, -W / 2, 0, -L / 2), B(0.05, H, L, side, W / 2, 0, -L / 2), B(W, 0.08, L, frame, 0, H - 0.08, -L / 2), B(W, H, 0.05, side, 0, 0, -L));
  } else {
    g.add(B(W, H, L, side, 0, 0, -L / 2));
  }
  // corner posts + rails
  for (const x of [-W / 2, W / 2]) for (const z of [0, -L]) g.add(B(0.14, H, 0.14, frame, x, 0, z));
  g.add(B(W + 0.1, 0.14, 0.14, frame, 0, H - 0.14, 0), B(W + 0.1, 0.18, 0.14, frame, 0, 0, 0));
  if (!withDoors) {
    // closed doors
    const leaf = containerLeaf(color);
    const d = swingDoors(W - 0.12, H - 0.3, leaf);
    d.obj.position.set(0, 0.16, 0.03);
    d.lock.visible = false;
    g.add(d.obj);
  }
  // painted company name on the side
  if (ctx.rng.chance(0.7)) {
    const name = ctx.rng.pick(['KESTREL LINES', 'OCEANIA', 'NORDHAVN', 'TRANSPAC', 'BLUEWATER', 'HALVORSEN']);
    const t = TX.signTex(name, { bg: color, fg: '#f4f1ea', w: 512, h: 96, size: 64, font: 'Impact, "Arial Black", sans-serif', key: 'cname' + color });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.6), mat('#ffffff', { map: t, rough: 0.7, transparent: false }));
    p.position.set(W / 2 + 0.03, H * 0.62, -L / 2);
    p.rotation.y = Math.PI / 2;
    g.add(p);
  }
  return g;
}

function buildContainerYard(ctx) {
  const { fac, group, rng, N, sx } = ctx;
  group.add(skyDome(...fac.sky));
  for (let i = 0; i < 5; i++) {
    const c = cloud(rng, '#f6d2c0');
    c.position.set(rng.range(-80, 80), rng.range(22, 40), rng.range(-120, -60));
    group.add(c);
  }
  const gt = TX.gravel();
  gt.repeat.set(30, 30);
  const ground = plane(160, 160, mat('#ffffff', { map: gt, rough: 1 }));
  ground.rotation.x = -Math.PI / 2;
  group.add(ground);
  const slots = slotList(ctx);
  const colors = ['#b5402f', '#2f6f8f', '#3f7a4a', '#d0a030', '#5a5f66', '#8a3a6a', '#c46a2a', '#2a4a7a'];
  for (const s of slots) {
    s.w = 2.35;
    const color = rng.pick(colors);
    if (s.lot) {
      const shell = containerBox(color, ctx, true);
      shell.position.set(s.x, 0, 0);
      group.add(shell);
      const leaf = containerLeaf(color);
      const door = swingDoors(2.3, 2.27, leaf);
      door.obj.position.set(s.x, 0.16, 0.06);
      group.add(door.obj);
      s.door = door;
      s.doorW = 2.3;
      s.doorH = 2.3;
      s.color = color;
      s.floorY = 0.16;
      const plate = numberPlate(s.num, '#f4f1ea', '#1b1a17', 0.5, 0.24);
      plate.position.set(s.x + 0.85, 2.7, 0.08);
      group.add(plate);
    } else {
      const c = containerBox(color, ctx, false);
      c.position.set(s.x, 0, rng.range(-0.4, 0.2));
      group.add(c);
      if (rng.chance(0.55)) {
        const c2 = containerBox(rng.pick(colors), ctx, false);
        c2.position.set(s.x + rng.range(-0.1, 0.1), 2.6, c.position.z + rng.range(-0.3, 0.3));
        group.add(c2);
      }
    }
  }
  // background stacks + crane
  for (let i = 0; i < 16; i++) {
    const c = containerBox(rng.pick(colors), ctx, false);
    c.position.set(rng.range(-40, 40), 0, rng.range(-28, -14));
    c.rotation.y = rng.chance(0.5) ? 0 : Math.PI / 2;
    group.add(c);
    if (rng.chance(0.5)) {
      const c2 = containerBox(rng.pick(colors), ctx, false);
      c2.position.copy(c.position).add(new THREE.Vector3(0, 2.6, 0));
      c2.rotation.y = c.rotation.y;
      group.add(c2);
    }
  }
  const craneM = mat('#d8a020', { rough: 0.5, metal: 0.3 });
  const crane = G(B(0.6, 22, 0.6, craneM, -6, 0, 0), B(0.6, 22, 0.6, craneM, 6, 0, 0), B(0.6, 22, 0.6, craneM, -6, 0, 10), B(0.6, 22, 0.6, craneM, 6, 0, 10), B(13, 1, 1, craneM, 0, 21, 0), B(13, 1, 1, craneM, 0, 21, 10), B(1, 1.2, 40, craneM, 0, 22, -12));
  crane.position.set(-22, 0, -55);
  group.add(crane);
  const water = plane(400, 60, mat('#3a5a7a', { rough: 0.2, metal: 0.3 }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -0.3, -90);
  group.add(water);
  for (let i = 0; i < 4; i++) {
    const p = lightPole('#7a7a76');
    p.position.set(-18 + i * 12, 0, 6);
    p.rotation.y = Math.PI;
    group.add(p);
  }
  ctx.camOut = { y: 1.75, z: 7.5 };
}

// ---- 4. barn
function buildBarn(ctx) {
  const { fac, group, rng, N, sx } = ctx;
  group.add(skyDome(...fac.sky));
  for (let i = 0; i < 6; i++) {
    const c = cloud(rng, '#fff6ea');
    c.position.set(rng.range(-80, 80), rng.range(24, 42), rng.range(-120, -60));
    group.add(c);
  }
  hills(group, '#8a9a5a', 80, 9, rng);
  const dt = TX.dirt();
  dt.repeat.set(30, 30);
  const ground = plane(160, 160, mat('#ffffff', { map: dt, rough: 1 }));
  ground.rotation.x = -Math.PI / 2;
  group.add(ground);
  const slots = slotList(ctx);
  const total = N * SP, H = 3.2, depth = 7.2;
  const siding = mat('#ffffff', { map: TX.wood(fac.wall, { planks: 8, key: 'barn' }), rough: 0.9 });
  siding.map.repeat.set(2, 1);
  const trim = mat(fac.trim, { rough: 0.8 });
  for (const s of slots) {
    const dw = Math.max(1.3, s.w - 0.3), dh = 2.4;
    const pier = (SP - dw) / 2;
    group.add(B(pier, H, 0.2, siding, s.x - dw / 2 - pier / 2, 0, -0.1), B(pier, H, 0.2, siding, s.x + dw / 2 + pier / 2, 0, -0.1), B(dw, H - dh, 0.2, siding, s.x, dh, -0.1));
    group.add(B(dw + 0.2, 0.12, 0.24, trim, s.x, dh, -0.08), B(0.1, dh, 0.24, trim, s.x - dw / 2 - 0.05, 0, -0.08), B(0.1, dh, 0.24, trim, s.x + dw / 2 + 0.05, 0, -0.08));
    const door = swingDoors(dw, dh, barnLeaf(fac.wall, fac.trim));
    door.obj.position.set(s.x, 0, 0.04);
    group.add(door.obj);
    s.door = door;
    s.doorW = dw;
    s.doorH = dh;
    const plate = numberPlate(s.num, '#f2ede2', '#3a2418');
    plate.position.set(s.x, dh + 0.35, 0.011);
    group.add(plate);
    // lantern between doors
    const lamp = G(B(0.12, 0.2, 0.12, mat('#2a2a2a', { metal: 0.6 })), B(0.08, 0.12, 0.08, basic('#ffe2a0'), 0, 0.04, 0));
    lamp.position.set(s.x + SP / 2, 2.6, 0.12);
    group.add(lamp);
  }
  // gable roof
  const roofM = mat(fac.roof, { rough: 0.55, metal: 0.5 });
  const pitch = 1.6;
  const L = Math.hypot(depth / 2 + 0.6, pitch);
  const ang = Math.atan2(pitch, depth / 2 + 0.6);
  for (const sgn of [-1, 1]) {
    const r = Bc(total + 0.8, 0.1, L, roofM, 0, H + pitch / 2, -depth / 2 + sgn * (depth / 4 + 0.3));
    r.rotation.x = sgn * ang;
    group.add(r);
  }
  const gable = extrude([[-depth / 2 - 0.3, 0], [depth / 2 + 0.3, 0], [0, pitch]], 0.2, siding, 0);
  for (const x of [-total / 2, total / 2]) {
    const gg = gable.clone();
    gg.rotation.y = Math.PI / 2;
    gg.position.set(x, H, -depth / 2);
    group.add(gg);
  }
  group.add(B(total, H, 0.2, siding, 0, 0, -depth), B(0.2, H, depth, siding, -total / 2, 0, -depth / 2), B(0.2, H, depth, siding, total / 2, 0, -depth / 2));
  // hay bales, fence, trees
  const hay = mat('#d8b860', { rough: 1 });
  for (let i = 0; i < 5; i++) {
    const b = at(C(0.6, 0.6, 1.2, hay, 0, 0, 0, 16), rng.sign() * rng.range(total / 2 + 2, total / 2 + 8), 0.6, rng.range(-2, 4), 0, rng.range(0, 3), Math.PI / 2);
    group.add(b);
  }
  const post = mat('#7a5a3a', { rough: 0.9 });
  for (let i = -15; i <= 15; i++) {
    group.add(B(0.12, 1.1, 0.12, post, i * 2.2, 0, 9));
    if (i < 15) group.add(B(2.2, 0.08, 0.05, post, i * 2.2 + 1.1, 0.9, 9), B(2.2, 0.08, 0.05, post, i * 2.2 + 1.1, 0.5, 9));
  }
  for (let i = 0; i < 16; i++) {
    const t = tree(rng, rng.range(1.0, 1.8));
    t.position.set(rng.range(-45, 45), 0, rng.range(-28, -14));
    group.add(t);
  }
  const signG = signBoard('HILLCREST', 'BARN LOCKERS', '#8e2f25', '#f2ede2');
  signG.position.set(total / 2 + 5, 0, 5);
  signG.rotation.y = -0.4;
  group.add(signG);
  ctx.camOut = { y: 1.7, z: 7.2 };
}

// ---- 5. basement cages
function buildCage(ctx) {
  const { fac, group, rng, N, sx } = ctx;
  const slots = slotList(ctx);
  const total = N * SP, H = 2.9, aisle = 4.2;
  const ft = TX.concrete('#7d7a72', 'basement');
  ft.repeat.set(N, 3);
  const floor = plane(total + 12, 20, mat('#ffffff', { map: ft, rough: 0.8 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 2;
  group.add(floor);
  const ceil = plane(total + 12, 20, mat('#4a4844', { rough: 1 }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, H + 0.4, 2);
  group.add(ceil);
  const blockM = mat('#ffffff', { map: TX.block('#a8a294'), rough: 0.95 });
  group.add(B(total + 12, H + 0.4, 0.3, blockM, 0, 0, -7.5), B(total + 12, H + 0.4, 0.3, blockM, 0, 0, aisle + 4.5));
  group.add(B(0.3, H + 0.4, 12.4, blockM, -total / 2 - 2, 0, -1.3), B(0.3, H + 0.4, 12.4, blockM, total / 2 + 2, 0, -1.3));
  // pipes
  const pipeM = mat('#8a6a4a', { rough: 0.5, metal: 0.6 });
  for (const z of [0.8, 1.6, 2.9]) group.add(at(C(0.06, 0.06, total + 10, pipeM, 0, 0, 0, 8), 0, H + 0.2, z, 0, 0, Math.PI / 2));
  const meshMat = mat('#ffffff', { map: TX.chainlink(), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, rough: 0.4, metal: 0.6 });
  const frameM = mat('#7a7e82', { rough: 0.4, metal: 0.7 });
  const meshPanel = (w, h) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), meshMat.clone());
    m.material.map = TX.chainlink().clone();
    m.material.map.needsUpdate = true;
    m.material.map.repeat.set(w * 4, h * 4);
    m.material.userData.own = true;
    m.castShadow = true;
    return m;
  };
  for (const s of slots) {
    const dw = Math.min(1.3, s.w - 0.3), dh = 2.3;
    // mesh front panels either side of the door
    const side = (SP - dw) / 2;
    for (const sgn of [-1, 1]) {
      const p = meshPanel(side, H);
      p.position.set(s.x + sgn * (dw / 2 + side / 2), H / 2, 0);
      group.add(p);
    }
    const top = meshPanel(dw, H - dh);
    top.position.set(s.x, dh + (H - dh) / 2, 0);
    group.add(top);
    group.add(B(0.05, H, 0.05, frameM, s.x - SP / 2, 0, 0), B(SP, 0.05, 0.05, frameM, s.x, H - 0.05, 0));
    const door = swingDoors(dw, dh, cageLeaf());
    door.obj.position.set(s.x, 0, 0.02);
    group.add(door.obj);
    s.door = door;
    s.doorW = dw;
    s.doorH = dh;
    s.see = true;
    const plate = numberPlate(s.num, '#e8d85a', '#1b1a17', 0.3, 0.15);
    plate.position.set(s.x + dw / 2 + 0.25, 1.9, 0.03);
    group.add(plate);
    // dividers to the back (for fillers; lots get their own walls)
    if (!s.lot) {
      const back = meshPanel(SP, H);
      back.position.set(s.x, H / 2, -3.2);
      group.add(back);
      // some boxes visible in neighbors
      for (let k = 0; k < rng.int(1, 4); k++) {
        const b = B(rng.range(0.35, 0.6), rng.range(0.3, 0.5), rng.range(0.35, 0.5), mat('#ffffff', { map: TX.cardboardTex(rng.range(-0.1, 0.05)), rough: 0.95 }), s.x + rng.range(-1, 1), 0, rng.range(-2.8, -1.2));
        b.rotation.y = rng.range(-0.3, 0.3);
        group.add(b);
      }
    }
    for (const sgn of [-1, 1]) {
      const div = meshPanel(3.2, H);
      div.rotation.y = Math.PI / 2;
      div.position.set(s.x + sgn * SP / 2, H / 2, -1.6);
      group.add(div);
    }
  }
  // opposite cages (faces only)
  for (let i = 0; i < N; i++) {
    const p = meshPanel(SP, H);
    p.position.set(sx(i), H / 2, aisle);
    group.add(p);
    for (let k = 0; k < rng.int(0, 3); k++) {
      const b = B(rng.range(0.35, 0.6), rng.range(0.3, 0.5), rng.range(0.35, 0.5), mat('#ffffff', { map: TX.cardboardTex(rng.range(-0.1, 0.05)), rough: 0.95 }), sx(i) + rng.range(-1, 1), 0, aisle + rng.range(0.6, 2));
      group.add(b);
    }
  }
  // bare bulbs
  const bulbM = basic('#ffe9b8');
  for (let i = 0; i < N; i += 2) {
    const bl = G(rod([0, 0, 0], [0, -0.4, 0], 0.006, mat('#111')), S(0.05, bulbM, 0, -0.45, 0));
    bl.position.set(sx(i), H + 0.4, 1.9);
    group.add(bl);
  }
  for (const x of [-SP, SP * 1.2]) {
    const pl = new THREE.PointLight('#ffd9a0', 9, 9, 1.6);
    pl.position.set(x, H - 0.1, 1.9);
    group.add(pl);
  }
  const sp = new THREE.SpotLight('#ffe2b0', 30, 14, 1.25, 0.9, 1.4);
  sp.position.set(0, H + 0.2, 2.4);
  sp.target.position.set(0, 0, 0.2);
  sp.castShadow = true;
  sp.shadow.mapSize.set(1024, 1024);
  sp.shadow.bias = -0.0005;
  group.add(sp, sp.target);
  ctx.camOut = { y: 1.65, z: 4.0 };
}

// ---- 6. vault
function buildVault(ctx) {
  const { fac, group, rng, N, sx } = ctx;
  const slots = slotList(ctx);
  const total = N * SP, H = 3.4, hall = 5.0;
  const floorM = mat('#2a2624', { rough: 0.18, metal: 0.2 });
  const floor = plane(total + 12, hall + 2, floorM);
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = hall / 2;
  group.add(floor);
  // marble-ish runner
  const runner = plane(total + 12, 1.6, mat('#e8e2d6', { map: TX.concrete('#e9e4da', 'marble'), rough: 0.2 }));
  runner.rotation.x = -Math.PI / 2;
  runner.position.set(0, 0.003, hall / 2 + 0.2);
  group.add(runner);
  const panel = mat('#ffffff', { map: TX.wood('#4a2c1a', { planks: 6, key: 'vault' }), rough: 0.35 });
  const brass = mat('#c9a043', { rough: 0.3, metal: 1 });
  for (const s of slots) {
    const dw = Math.max(1.3, s.w - 0.4), dh = 2.4;
    const pier = (SP - dw) / 2;
    group.add(B(pier, H, 0.3, panel, s.x - dw / 2 - pier / 2, 0, -0.15), B(pier, H, 0.3, panel, s.x + dw / 2 + pier / 2, 0, -0.15), B(dw, H - dh, 0.3, panel, s.x, dh, -0.15));
    group.add(B(dw + 0.16, 0.08, 0.32, brass, s.x, dh, -0.14), B(0.08, dh, 0.32, brass, s.x - dw / 2 - 0.04, 0, -0.14), B(0.08, dh, 0.32, brass, s.x + dw / 2 + 0.04, 0, -0.14));
    const door = vaultDoor(dw, dh);
    door.obj.position.set(s.x, 0, 0.06);
    group.add(door.obj);
    s.door = door;
    s.doorW = dw;
    s.doorH = dh;
    const plate = numberPlate('V-' + s.num, '#1b1410', '#c9a043', 0.46, 0.18, '"Courier Prime", monospace');
    plate.position.set(s.x, dh + 0.4, 0.011);
    group.add(plate);
    // sconces
    const sc = G(B(0.1, 0.3, 0.08, brass), B(0.07, 0.2, 0.05, basic('#fff0cc'), 0, 0.05, 0.03));
    sc.position.set(s.x + SP / 2, 1.9, 0.05);
    group.add(sc);
  }
  group.add(B(total + 12, H, 0.3, panel, 0, 0, hall + 0.2));
  const ceil = plane(total + 12, hall + 2, mat('#e8e2d6', { rough: 0.9 }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, H, hall / 2);
  group.add(ceil);
  for (let i = -Math.floor(N / 2); i <= Math.floor(N / 2); i++) {
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.12, 16), basic('#fff6e0'));
    d.rotation.x = Math.PI / 2;
    d.position.set(i * SP, H - 0.01, 1.3);
    group.add(d);
  }
  for (const x of [-SP * 1.05, SP * 1.05]) {
    const sp = new THREE.SpotLight('#fff1d6', 60, 12, 0.9, 0.6, 1.5);
    sp.position.set(x, H - 0.05, 1.6);
    sp.target.position.set(x, 0, 0.6);
    sp.castShadow = x < 0;
    sp.shadow.mapSize.set(1024, 1024);
    sp.shadow.bias = -0.0005;
    group.add(sp, sp.target);
  }
  // velvet rope stanchions
  for (let i = 0; i < 6; i++) {
    const p = G(C(0.12, 0.14, 0.03, brass, 0, 0, 0, 14), C(0.025, 0.025, 0.95, brass, 0, 0, 0, 10), S(0.04, brass, 0, 0.98, 0, 10, 8));
    p.position.set(-6 + i * 2.4, 0, hall - 0.7);
    group.add(p);
    if (i < 5) {
      const rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.92, 0), new THREE.Vector3(1.2, 0.6, 0), new THREE.Vector3(2.4, 0.92, 0)), 12, 0.02, 6), mat('#7a1020', { rough: 0.7 }));
      rope.position.copy(p.position);
      group.add(rope);
    }
  }
  ctx.camOut = { y: 1.65, z: 4.6 };
}

export const SLOT_SPACING = SP;
