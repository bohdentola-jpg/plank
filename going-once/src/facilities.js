// Facility definitions + 3D environment builders. Eleven different looks.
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
    themes: { household: 4, hoarder: 3, kids: 2, sports: 2, tools: 2, holiday: 1, music: 1, outdoor: 1, office: 1, retro: 1, cards: 0.8, film: 0.3, nautical: 0.3 },
    luck: 1, wealth: 1, safe: 0.03, lots: 3, fee: 0, npcs: ['marv', 'rosa', 'gus', 'pruitts', 'hector', 'lorna'], open: 1,
    sky: ['#7fb3d9', '#cfe2ee', '#f4dfc0'], sun: { color: '#ffe2b8', i: 2.6, pos: [-9, 9, 12] }, hemi: ['#cfe2f2', '#8a7a62', 1.1], fog: ['#dfe7e6', 30, 95],
  },
  {
    id: 'fenwick', heat: 1.35, name: 'Fenwick Basement Lockers', short: 'Fenwick Lockers', style: 'cage', unlock: 1500,
    blurb: 'Wire cages under an old department store. You can see in — a little.',
    door: '#9aa0a4', wall: '#bdb8ad', trim: '#3a3d40',
    sizes: { '5x5': 3, '5x10': 4, '10x10': 1 },
    themes: { collector: 2.5, retro: 2, office: 2, household: 2, antique: 1.5, holiday: 1, cards: 1.2, fashion: 1, science: 0.7, film: 0.7 },
    luck: 1.15, wealth: 1.05, safe: 0.06, lots: 3, fee: 25, npcs: ['yuki', 'hector', 'deb', 'gus', 'marv', 'lorna'], open: 1.1,
    sky: ['#2a2a2a', '#2a2a2a', '#2a2a2a'], hemi: ['#c8d0c8', '#4a4438', 0.55], fog: ['#1d1d1b', 10, 34],
  },
  {
    id: 'westside', heat: 1.45, name: 'Westside Climate Storage', short: 'Westside Climate', style: 'indoor', unlock: 3500,
    blurb: 'Clean hallways, climate control, apartment leftovers from the city.',
    door: '#2c6fb0', wall: '#d9d4c8', trim: '#2c6fb0',
    sizes: { '5x10': 2, '10x10': 4, '10x15': 3 },
    themes: { household: 3, fashion: 2.5, music: 2, retro: 2, collector: 1.5, office: 1.5, sports: 1.5, tech: 0, cards: 1.2, film: 1, wine: 0.8 },
    luck: 1.2, wealth: 1.2, safe: 0.07, lots: 3, fee: 40, npcs: ['lorna', 'yuki', 'hector', 'deb', 'rosa', 'gus'], open: 1.2,
    sky: ['#e8eef0', '#e8eef0', '#e8eef0'], hemi: ['#f2f4f6', '#8a8a86', 0.9], fog: ['#cfd6d8', 14, 46],
  },
  {
    id: 'hillcrest', heat: 1.35, name: 'Hillcrest Barn Lockers', short: 'Hillcrest Barns', style: 'barn', unlock: 7000,
    blurb: 'Converted horse barns out past the orchards. Estate stuff. Old stuff.',
    door: '#f2ede2', wall: '#8e2f25', trim: '#f2ede2', roof: '#5a5f63',
    sizes: { '10x10': 3, '10x15': 3, '5x10': 1 },
    themes: { antique: 4, tools: 2, outdoor: 2, military: 1.2, car: 1, household: 1.2, holiday: 0.6, nautical: 0.8, science: 0.6, aviation: 0.5 },
    luck: 1.35, wealth: 1.35, safe: 0.09, lots: 3, fee: 60, npcs: ['deb', 'marv', 'wendell', 'rosa', 'pruitts', 'lorna'], open: 1.6,
    sky: ['#8fb0d8', '#f0d8b0', '#f2b97a'], sun: { color: '#ffcf96', i: 2.8, pos: [12, 6, 10] }, hemi: ['#f0dcc0', '#6a5a3a', 1.0], fog: ['#e8d8c0', 30, 100],
  },
  {
    id: 'harbor', heat: 1.3, name: 'Port Juniper Container Yard', short: 'Port Juniper', style: 'container', unlock: 15000,
    blurb: 'Shipping containers by the docks. Big boxes, big swings.',
    door: '#b5402f', wall: '#b5402f', trim: '#1b1a17',
    sizes: { '20ft': 1 },
    themes: { car: 2.5, tools: 2, collector: 1.5, retro: 1.5, outdoor: 1.5, hoarder: 1, music: 1, luxury: 0.6, household: 1, nautical: 2, aviation: 1 },
    luck: 1.5, wealth: 1.45, safe: 0.12, lots: 3, fee: 90, npcs: ['pruitts', 'wendell', 'yuki', 'lorna', 'marv', 'hector'], open: 2.4,
    sky: ['#3d4f7a', '#d8907a', '#f7c48a'], sun: { color: '#ffb27a', i: 2.4, pos: [-14, 5, 6] }, hemi: ['#e8b8a0', '#4a3a3a', 0.9], fog: ['#d8a890', 30, 110],
  },
  {
    id: 'vault', heat: 1.55, name: 'The Lindqvist Vault', short: 'Lindqvist Vault', style: 'vault', unlock: 45000,
    blurb: 'Private vaults downtown. Estates of the very rich. Bring money.',
    door: '#b8bcc0', wall: '#3a2418', trim: '#c9a043',
    sizes: { '5x10': 2, '10x10': 3 },
    themes: { luxury: 4, antique: 3, collector: 3, art: 0, fashion: 2, cards: 1, gallery: 1.5, wine: 1.2, film: 0.8 },
    luck: 1.9, wealth: 2.0, safe: 0.35, lots: 3, fee: 150, npcs: ['wendell', 'deb', 'lorna', 'hector', 'yuki'], open: 5,
    sky: ['#14110f', '#14110f', '#14110f'], hemi: ['#fff4e0', '#3a2a20', 0.7], fog: ['#14110f', 16, 50],
  },
  {
    id: 'moonlite', heat: 1.45, name: 'Moonlite 24-Hour Storage', short: 'Moonlite 24hr', style: 'night', unlock: 28000, flyer: '#c2307a',
    blurb: 'Midnight auctions under the neon. Night owls keep weird, wonderful stuff.',
    door: '#2a8f9d', wall: '#3e3a52', trim: '#ff4fa3', roof: '#24232c',
    sizes: { '5x10': 2, '10x10': 4, '10x15': 2 },
    themes: { retro: 3, music: 3, film: 2.2, collector: 2, cards: 1.5, kids: 0.8, fashion: 1, hoarder: 0.8, sports: 0.8 },
    luck: 1.6, wealth: 1.6, safe: 0.14, lots: 3, fee: 110, npcs: ['yuki', 'hector', 'gus', 'lorna', 'pruitts', 'celeste'], open: 3,
    sky: ['#04061a', '#121a3e', '#2e2048'], sun: { color: '#9fb4ff', i: 0.55, pos: [10, 14, 8] }, hemi: ['#5a6aaa', '#1a1420', 0.62], fog: ['#121830', 24, 90],
  },
  {
    id: 'ironworks', heat: 1.45, name: 'Ironworks Freight Lofts', short: 'Ironworks Lofts', style: 'warehouse', unlock: 75000, flyer: '#8a3a22',
    blurb: 'An old foundry full of freight bays. Machinists, captains, collectors.',
    door: '#6a4a2e', wall: '#8a4632', trim: '#2a2826',
    sizes: { '10x15': 3, '10x20': 3 },
    themes: { antique: 3, nautical: 2.5, tools: 2.2, car: 2, science: 2, collector: 2, military: 1.4, music: 1, aviation: 1 },
    luck: 2.1, wealth: 2.6, safe: 0.3, lots: 3, fee: 240, npcs: ['okafor', 'deb', 'wendell', 'pruitts', 'bianca', 'marv'], open: 6,
    sky: ['#2a2622', '#2a2622', '#2a2622'], hemi: ['#ffe8c8', '#3a2a1e', 0.62], fog: ['#2a2420', 16, 52],
  },
  {
    id: 'skyline', heat: 1.5, name: 'Skyline Airfield Hangars', short: 'Skyline Hangars', style: 'hangar', unlock: 160000, flyer: '#1b4a8a',
    blurb: 'Private hangars at a little airfield. Pilots, racers, and their toys.',
    door: '#aab8c6', wall: '#e4e6e6', trim: '#1b4a8a',
    sizes: { '10x15': 2, '10x20': 4 },
    themes: { aviation: 5, car: 3, military: 1.6, luxury: 1.6, outdoor: 1.2, collector: 1.2, film: 0.6 },
    luck: 2.3, wealth: 3.4, safe: 0.32, lots: 3, fee: 420, npcs: ['okafor', 'wendell', 'celeste', 'pruitts', 'hector', 'bianca'], open: 8,
    sky: ['#4f8fd0', '#bfdcf0', '#f0ead8'], sun: { color: '#fff2dc', i: 2.9, pos: [-10, 14, 10] }, hemi: ['#d8ecff', '#8a8a6a', 1.1], fog: ['#dbe8ee', 40, 140],
  },
  {
    id: 'bellmere', heat: 1.45, name: 'Bellmere Estate Carriage House', short: 'Bellmere Estate', style: 'estate', unlock: 300000, flyer: '#4a6a2e',
    blurb: 'The old family carriage house is being cleared out. Mind the hedges.',
    door: '#5a3a22', wall: '#cdbfa2', trim: '#3a2a1a',
    sizes: { '10x10': 2, '10x15': 3, '10x20': 2 },
    themes: { estate: 5, antique: 3, gallery: 2.5, luxury: 2.5, wine: 2, science: 0.8, nautical: 0.8, fashion: 1 },
    luck: 3.1, wealth: 5.6, safe: 0.4, lots: 3, fee: 750, npcs: ['bianca', 'wendell', 'celeste', 'deb', 'okafor', 'lorna'], open: 12,
    sky: ['#6a8ac8', '#f2c8a0', '#f6a868'], sun: { color: '#ffc890', i: 2.7, pos: [14, 5, 9] }, hemi: ['#ffe0c0', '#5a5a3a', 0.95], fog: ['#ecc8a8', 30, 110],
  },
  {
    id: 'halcyon', heat: 1.4, name: 'The Halcyon Freeport', short: 'Halcyon Freeport', style: 'freeport', unlock: 600000, flyer: '#2a6a8a',
    blurb: 'A tax-free art vault at the airport. Nobody says whose. The very top.',
    door: '#c9cdd1', wall: '#f3f3f0', trim: '#9fe7ff',
    sizes: { '10x10': 3, '10x15': 3 },
    themes: { gallery: 5, luxury: 5, wine: 2.5, collector: 2, antique: 1.5, film: 1, cards: 0.6 },
    luck: 3.4, wealth: 9, safe: 0.5, lots: 3, fee: 1500, npcs: ['celeste', 'wendell', 'okafor', 'bianca', 'deb'], open: 20,
    sky: ['#e8eef2', '#e8eef2', '#e8eef2'], hemi: ['#f4f8ff', '#8a8e92', 0.85], fog: ['#dfe6ea', 16, 52],
  },
];

// Going Once × Midnight Frequency: lien-sale garages. Same auctions, but the
// main event is a car, and the better the garage the better the car.
// tier: which pool of cars (see carcore.js). luck/wealth: the stuff round it.
const GARAGE_THEMES = (extra = {}) => ({ car: 5, tools: 3, retro: 0.8, outdoor: 0.6, sports: 0.4, ...extra });
export const GARAGES = [
  {
    id: 'rustrow', garage: true, tier: 0, heat: 0.8, name: 'Rust Row Lockup Garages', short: 'Rust Row', style: 'driveup', unlock: 6000, flyer: '#b5402f',
    blurb: 'Lockups behind the tire shop. Project cars, parts cars, and the odd sleeper.',
    sign: 'RUST ROW', signSub: 'LOCKUP GARAGES',
    door: '#b5402f', wall: '#cfc6b4', trim: '#2a2d33', roof: '#6a6f74',
    sizes: { '10x20': 1 },
    themes: GARAGE_THEMES({ hoarder: 1, household: 0.6 }),
    luck: 1, wealth: 1, safe: 0.02, lots: 3, fee: 50, npcs: ['marv', 'pruitts', 'mf_tina', 'gus', 'okafor', 'rosa'], open: 1.2,
    sky: ['#3d4f7a', '#d8907a', '#f7c48a'], sun: { color: '#ffb27a', i: 2.4, pos: [-14, 5, 6] }, hemi: ['#e8b8a0', '#4a3a3a', 0.9], fog: ['#d8a890', 30, 110],
  },
  {
    id: 'kuroshio', garage: true, tier: 1, heat: 0.8, name: 'Kuroshio Import Lot', short: 'Kuroshio Imports', style: 'container', unlock: 25000, flyer: '#1d3f8f',
    blurb: 'Grey-market imports still in their shipping boxes. Nobody came for them.',
    door: '#1d3f8f', wall: '#1d3f8f', trim: '#1b1a17',
    sizes: { '20ft': 1 },
    themes: GARAGE_THEMES({ retro: 1.5, collector: 0.8 }),
    luck: 1.3, wealth: 1.3, safe: 0.05, lots: 3, fee: 120, npcs: ['mf_tina', 'mf_kaito', 'pruitts', 'okafor', 'yuki', 'marv'], open: 3,
    sky: ['#8fa0b0', '#c8d0d4', '#e6e0d4'], sun: { color: '#fff0dc', i: 1.9, pos: [10, 12, 8] }, hemi: ['#dfe6ea', '#5a5a5a', 1.0], fog: ['#c8d0d4', 30, 110],
  },
  {
    id: 'santos', garage: true, tier: 2, heat: 0.8, name: 'Santos Auto Body Storage', short: 'Santos Auto Body', style: 'warehouse', unlock: 60000, flyer: '#e3b52a',
    blurb: 'Sal Santos is retiring. Twenty years of customer cars nobody picked up.',
    door: '#2a5a8a', wall: '#6a5048', trim: '#e3b52a',
    sizes: { '10x20': 1 },
    themes: GARAGE_THEMES({ collector: 1, retro: 1.2 }),
    luck: 1.6, wealth: 1.8, safe: 0.12, lots: 3, fee: 250, npcs: ['mf_sal', 'mf_kaito', 'okafor', 'pruitts', 'mf_nico', 'wendell'], open: 6,
    sky: ['#2a2622', '#2a2622', '#2a2622'], hemi: ['#ffe8c8', '#3a2a1e', 0.62], fog: ['#2a2420', 16, 52],
  },
  {
    id: 'bayshore', garage: true, tier: 3, heat: 0.8, name: 'Bayshore Collector Garages', short: 'Bayshore', style: 'night', unlock: 120000, flyer: '#2a8f9d',
    blurb: 'Climate-controlled garages on the 200 Club\'s side of town. Midnight sales only.',
    sign: 'Bayshore', signC: '#46e8ff', signSub: 'COLLECTOR GARAGES', signSubC: '#ffb21e',
    door: '#1d2a44', wall: '#2e3448', trim: '#46e8ff', roof: '#1a1c22',
    sizes: { '10x20': 1 },
    themes: GARAGE_THEMES({ luxury: 1.2, collector: 1.5, tools: 2 }),
    luck: 2, wealth: 2.6, safe: 0.25, lots: 3, fee: 500, npcs: ['mf_nico', 'okafor', 'wendell', 'mf_kaito', 'celeste', 'mf_sal'], open: 10,
    sky: ['#04061a', '#121a3e', '#2e2048'], sun: { color: '#9fb4ff', i: 0.55, pos: [10, 14, 8] }, hemi: ['#5a6aaa', '#1a1420', 0.62], fog: ['#121830', 24, 90],
  },
  {
    id: 'freqvault', garage: true, tier: 4, heat: 0.8, name: 'The Frequency Vault', short: 'Frequency Vault', style: 'freeport', unlock: 300000, flyer: '#a45cf0',
    blurb: 'Port Halcyon\'s private car vault. They say ZERO keeps a spare in here.',
    sign: 'FREQUENCY', door: '#c9cdd1', wall: '#f3f3f0', trim: '#a45cf0',
    sizes: { '10x20': 1 },
    themes: GARAGE_THEMES({ luxury: 2.5, collector: 2, tools: 1.5 }),
    luck: 2.4, wealth: 3.6, safe: 0.4, lots: 3, fee: 1200, npcs: ['wendell', 'okafor', 'celeste', 'mf_nico', 'mf_sal', 'bianca'], open: 16,
    sky: ['#e8eef2', '#e8eef2', '#e8eef2'], hemi: ['#f4f8ff', '#8a8e92', 0.85], fog: ['#dfe6ea', 16, 52],
  },
];

export const FAC = Object.fromEntries([...FACILITIES, ...GARAGES].map((f) => [f.id, f]));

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

  const builders = { driveup: buildDriveup, indoor: buildIndoor, container: buildContainerYard, barn: buildBarn, cage: buildCage, vault: buildVault, night: buildNight, warehouse: buildWarehouse, hangar: buildHangar, estate: buildEstate, freeport: buildFreeport };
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
function buildDriveup(ctx, { night = false } = {}) {
  const { fac, group, rng, N, sx } = ctx;
  const sky = skyDome(...fac.sky);
  group.add(sky);
  for (let i = 0; i < (night ? 0 : 6); i++) {
    const c = cloud(rng);
    c.position.set(rng.range(-80, 80), rng.range(28, 45), rng.range(-120, -60));
    group.add(c);
  }
  hills(group, night ? '#1e2436' : '#9aa58a', 85, 9, rng);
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
  const glass = night ? basic('#ffd890') : mat('#3a5a6a', { rough: 0.15, metal: 0.4 });
  const office = G(B(5, 3.2, 4, mat('#ffffff', { map: TX.block(night ? '#8a8494' : '#efe7d8'), rough: 0.9 })), B(5.6, 0.15, 4.6, mat(fac.roof, { rough: 0.6 }), 0, 3.2, 0), B(1, 2.1, 0.05, glass, 0.8, 0, 2.01), B(1.6, 1.0, 0.05, glass, -1.2, 1.0, 2.01));
  office.position.set(-total / 2 - 9, 0, 3);
  office.rotation.y = 0.5;
  group.add(office);
  if (!night) {
    const signG = signBoard(fac.sign || fac.short.toUpperCase(), fac.signSub || 'SELF STORAGE', fac.trim, '#f4f1ea');
    signG.position.set(total / 2 + 6, 0, 5);
    signG.rotation.y = -0.4;
    group.add(signG);
  }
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

// ================================================================== the new places
// box / plane with UVs in metres, so brick and stone tile at a real scale
function BT(w, h, d, material, x = 0, y = 0, z = 0, k = 1) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
    const i = f * 4 + v;
    uv.setXY(i, (uv.getX(i) * dims[f][0]) / k, (uv.getY(i) * dims[f][1]) / k);
  }
  own(g);
  const m = new THREE.Mesh(g, material);
  m.castShadow = m.receiveShadow = true;
  m.position.set(x, y + h / 2, z);
  return m;
}
function planeT(w, h, material, k = 1) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / k, (uv.getY(i) * h) / k);
  own(g);
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  return m;
}
function glowSprite(color = '255,230,170', size = 0.6, opacity = 0.8) {
  const m = new THREE.SpriteMaterial({ map: TX.glowTex(color), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity });
  m.userData.own = true;
  const sp = new THREE.Sprite(m);
  sp.scale.set(size, size, 1);
  return sp;
}
function spotAt(group, x, y, z, tx, tz, { color = '#fff1d6', i = 50, dist = 12, angle = 1.0, pen = 0.7, shadow = false } = {}) {
  const sp = new THREE.SpotLight(color, i, dist, angle, pen, 1.5);
  sp.position.set(x, y, z);
  sp.target.position.set(tx, 0, tz);
  sp.castShadow = shadow;
  if (shadow) {
    sp.shadow.mapSize.set(1024, 1024);
    sp.shadow.bias = -0.0005;
    sp.shadow.normalBias = 0.02;
  }
  group.add(sp, sp.target);
  return sp;
}

// sliding doors on a top rail. split: two leaves part in the middle
function slideDoors(w, h, makeLeaf, { split = true } = {}) {
  const n = split ? 2 : 1;
  const lw = w / n;
  const g = new THREE.Group();
  const leaves = [];
  for (let i = 0; i < n; i++) {
    const side = n === 1 ? 1 : i ? 1 : -1;
    const leaf = makeLeaf(lw + 0.03, h, side);
    const x0 = n === 1 ? 0 : (side * lw) / 2;
    leaf.position.x = x0;
    g.add(leaf);
    leaves.push({ leaf, x0, side });
  }
  const lock = padlock();
  lock.position.set(0, h * 0.45, 0.07);
  g.add(lock);
  return {
    obj: g,
    lock,
    open(t) {
      for (const L of leaves) L.leaf.position.x = L.x0 + L.side * t * (lw + 0.08);
      lock.visible = t < 0.01 && lock.userData.cut !== true;
    },
    kind: 'slide',
  };
}

function freightLeaf(color) {
  return (w, h) => {
    const wm = mat('#ffffff', { map: TX.wood(color, { planks: 5, key: 'freight' }), rough: 0.85 });
    const iron = mat('#2a2826', { rough: 0.5, metal: 0.7 });
    const g = G(Bc(w - 0.02, h - 0.02, 0.05, wm, 0, h / 2, 0));
    for (const y of [0.25, h / 2, h - 0.25]) g.add(Bc(w - 0.06, 0.07, 0.015, iron, 0, y, 0.032));
    const diag = Bc(0.07, Math.hypot(w - 0.3, h / 2 - 0.3), 0.012, iron, 0, h * 0.375, 0.031);
    diag.rotation.z = Math.atan2(w - 0.3, h / 2 - 0.3);
    g.add(diag);
    g.add(Bc(0.05, 0.3, 0.04, iron, 0, h * 0.5, 0.05));
    return g;
  };
}

function hangarLeaf(color, stripe) {
  return (w, h) => {
    const { map, bump } = TX.corrugated(color, { vertical: true, ribs: 8, rust: 0.04, key: 'hgr' + color });
    const m = mat('#ffffff', { map, bump, bumpScale: 1.6, rough: 0.5, metal: 0.4 });
    const g = G(Bc(w - 0.02, h - 0.02, 0.05, m, 0, h / 2, 0));
    g.add(Bc(w - 0.02, 0.2, 0.012, mat(stripe, { rough: 0.5 }), 0, h * 0.62, 0.03));
    g.add(Bc(w - 0.02, 0.06, 0.06, mat('#5a5e62', { metal: 0.7, rough: 0.4 }), 0, 0.03, 0));
    return g;
  };
}

function oakLeaf(color) {
  return (w, h, side) => {
    const wm = mat('#ffffff', { map: TX.wood(color, { planks: 4, key: 'oak' }), rough: 0.6 });
    const iron = mat('#1e1c1a', { rough: 0.45, metal: 0.8 });
    const g = G(Bc(w - 0.02, h - 0.02, 0.06, wm, 0, h / 2, 0));
    // strap hinges from the outer edge
    for (const y of [0.35, h - 0.35]) g.add(Bc(w * 0.7, 0.05, 0.012, iron, -side * w * 0.15, y, 0.036));
    // raised panels
    for (const y of [h * 0.28, h * 0.7]) g.add(Bc(w - 0.24, h * 0.32, 0.02, wm, 0, y, 0.035));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 14), iron);
    own(ring.geometry);
    ring.position.set(side * (w / 2 - 0.12), h * 0.48, 0.06);
    g.add(ring);
    return g;
  };
}

function steelLeaf() {
  return (w, h, side) => {
    const m = mat('#ffffff', { map: TX.brushed('#d8dcdf'), rough: 0.32, metal: 0.55 });
    const g = G(Bc(w - 0.01, h - 0.01, 0.045, m, 0, h / 2, 0));
    // recessed pull + seam shadow
    g.add(Bc(0.025, h * 0.5, 0.02, mat('#2a2e32', { rough: 0.4, metal: 0.6 }), -side * (w / 2 - 0.1), h * 0.5, 0.025));
    return g;
  };
}

// ---- 7. night drive-up with neon
function buildNight(ctx) {
  buildDriveup(ctx, { night: true });
  const { fac, group, rng, N, slots } = ctx;
  const total = N * SP;
  // stars + moon
  const n = 700, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = rng.range(0, Math.PI * 2), e = rng.range(0.1, 1.35), r = 165;
    pos[i * 3] = Math.cos(a) * Math.cos(e) * r;
    pos[i * 3 + 1] = Math.sin(e) * r;
    pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  own(sg);
  const pm = new THREE.PointsMaterial({ color: '#ffffff', size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8 });
  pm.userData.own = true;
  const stars = new THREE.Points(sg, pm);
  stars.renderOrder = -9;
  group.add(stars);
  const moon = S(6, basic('#f6f0d8', { fog: false }), 46, 58, -150);
  group.add(moon);
  const halo = glowSprite('190,205,255', 46, 0.45);
  halo.position.copy(moon.position);
  halo.material.fog = false;
  group.add(halo);
  // neon tube over every door
  const neonCols = ['#ff4fa3', '#3ff0e0', '#ffd23f', '#8a7bff'];
  for (const s of slots) {
    const col = s.lot ? '#3ff0e0' : neonCols[s.i % neonCols.length];
    group.add(Bc((s.doorW || 2) + 0.08, 0.04, 0.04, basic(col), s.x, (s.doorH || 2.3) + 0.12, 0.09));
    if (!s.lot && rng.chance(0.25)) continue;
    const gl = glowSprite(col === '#ff4fa3' ? '255,80,170' : col === '#ffd23f' ? '255,210,80' : col === '#8a7bff' ? '140,120,255' : '70,240,225', 1.1, 0.35);
    gl.position.set(s.x, (s.doorH || 2.3) + 0.12, 0.14);
    group.add(gl);
  }
  // wall packs over the lots: warm pools of light on the asphalt
  for (const s of slots) {
    if (!s.lot) continue;
    const fix = G(Bc(0.32, 0.14, 0.2, mat('#26262c', { metal: 0.5, rough: 0.5 })), at(new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.14), basic('#fff0d0')), 0, -0.071, 0.01, Math.PI / 2, 0, 0));
    fix.position.set(s.x, 2.86, 0.12);
    group.add(fix);
    const gl = glowSprite('255,225,170', 0.9, 0.7);
    gl.position.set(s.x, 2.76, 0.2);
    group.add(gl);
    spotAt(group, s.x, 2.8, 0.25, s.x, 2.4, { color: '#ffdcae', i: 34, dist: 10, angle: 0.95, pen: 0.75, shadow: s.lotIdx === 1 });
  }
  // rooftop neon sign
  const signT = TX.neonTex(fac.sign || 'Moonlite', fac.signC || '#ff4fa3');
  const face = mat('#120f18', { emissive: '#ffffff', emap: signT, map: signT, rough: 0.6 });
  const sign = G(Bc(5.4, 1.4, 0.2, mat('#15131a', { rough: 0.6 }), 0, 0, -0.11), at(new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3), face), 0, 0, 0.001));
  sign.add(at(new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.5), mat('#120f18', { emissive: '#ffffff', emap: TX.neonTex(fac.signSub || '24 HOUR STORAGE', fac.signSubC || '#3ff0e0', { size: 52, h: 64, font: '"Saira Stencil One", Impact, sans-serif' }), rough: 0.6 })), 0, -0.86, 0.001));
  sign.position.set(rng.range(-2, 2), 4.5, -0.4);
  group.add(sign, B(0.08, 1.2, 0.08, mat('#26262c'), sign.position.x - 2, 3.1, -0.5), B(0.08, 1.2, 0.08, mat('#26262c'), sign.position.x + 2, 3.1, -0.5));
  const hx = (fac.signC || '#ff50aa').replace('#', '');
  const sGlow = glowSprite([0, 2, 4].map((i) => parseInt(hx.slice(i, i + 2), 16)).join(','), 7, 0.28);
  sGlow.position.set(sign.position.x, 4.55, 0);
  group.add(sGlow);
  // a vending machine glowing by the end wall
  const vm = G(B(0.9, 1.9, 0.7, mat('#a8162a', { rough: 0.5 })), at(new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.2), basic('#dff4ff')), 0, 1.15, 0.351));
  vm.position.set(total / 2 + 1.1, 0, 0.6);
  vm.rotation.y = -0.3;
  group.add(vm);
  const vg = glowSprite('200,235,255', 2.2, 0.35);
  vg.position.set(total / 2 + 1.1, 1.2, 1.0);
  group.add(vg);
  ctx.camOut = { y: 1.7, z: 7.2 };
}

// ---- 8. brick freight warehouse
function buildWarehouse(ctx) {
  const { fac, group, rng, N, sx } = ctx;
  const slots = slotList(ctx);
  const total = N * SP, H = 4.6, hall = 5.4;
  const floor = planeT(total + 14, hall + 2, mat('#ffffff', { map: TX.concrete('#8a8378', 'loft'), rough: 0.7 }), 4);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, hall / 2);
  group.add(floor);
  // old rail tracks set into the floor
  const railM = mat('#6a6a6a', { rough: 0.35, metal: 0.9 });
  for (const z of [hall * 0.58, hall * 0.58 + 1.0]) group.add(Bc(total + 14, 0.012, 0.07, railM, 0, 0.006, z));
  const brickM = mat('#ffffff', { map: TX.brick(fac.wall), rough: 0.92 });
  const iron = mat('#2a2a2c', { rough: 0.5, metal: 0.7 });
  for (const s of slots) {
    const dw = Math.max(1.3, s.w - 0.3), dh = 2.5;
    const pier = (SP - dw) / 2;
    group.add(BT(pier, H, 0.35, brickM, s.x - dw / 2 - pier / 2, 0, -0.17), BT(pier, H, 0.35, brickM, s.x + dw / 2 + pier / 2, 0, -0.17), BT(dw, H - dh, 0.35, brickM, s.x, dh, -0.17));
    // steel lintel + top rail
    group.add(Bc(dw + 0.5, 0.14, 0.06, iron, s.x, dh + 0.07, 0.03), Bc(dw * 2 + 0.4, 0.05, 0.05, iron, s.x, dh + 0.17, 0.1));
    const door = slideDoors(dw, dh, freightLeaf(fac.door));
    door.obj.position.set(s.x, 0, 0.07);
    group.add(door.obj);
    s.door = door;
    s.doorW = dw;
    s.doorH = dh;
    const plate = numberPlate(s.num, '#e8dcc0', '#2a1a10', 0.44, 0.2, '"Saira Stencil One", Impact, sans-serif');
    plate.position.set(s.x, dh + 0.55, 0.011);
    group.add(plate);
    // painted bay number high on the brick
    if (s.i % 2 === 0) {
      const ghost = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), mat('#ffffff', { map: TX.signTex('BAY ' + (s.i + 1), { bg: fac.wall, fg: '#e8dcc0', w: 256, h: 80, size: 56, key: 'bay' }), transparent: true, opacity: 0.55, rough: 0.9 }));
      ghost.position.set(s.x, H - 0.7, 0.012);
      group.add(ghost);
    }
  }
  // opposite wall + end walls + ceiling
  group.add(BT(total + 14, H, 0.35, brickM, 0, 0, hall + 0.2));
  group.add(BT(0.35, H, hall + 1, brickM, -total / 2 - 2, 0, hall / 2), BT(0.35, H, hall + 1, brickM, total / 2 + 2, 0, hall / 2));
  const ceil = plane(total + 14, hall + 2, mat('#3a3028', { rough: 1 }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, H, hall / 2);
  group.add(ceil);
  // steel beams + skylights with light shafts
  for (let i = -Math.ceil(N / 2) - 1; i <= Math.ceil(N / 2) + 1; i++) {
    group.add(Bc(0.16, 0.3, hall + 0.8, iron, i * SP + SP / 2, H - 0.15, hall / 2));
  }
  group.add(Bc(total + 14, 0.24, 0.14, iron, 0, H - 0.4, hall * 0.35), Bc(total + 14, 0.24, 0.14, iron, 0, H - 0.4, hall * 0.75));
  const shaftM = new THREE.MeshBasicMaterial({ color: '#fff2d6', transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  shaftM.userData.own = true;
  for (let i = -Math.floor(N / 2); i <= Math.floor(N / 2); i += 2) {
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.0), basic('#f4f0e4'));
    sky.rotation.x = Math.PI / 2;
    sky.position.set(i * SP, H - 0.01, hall * 0.55);
    group.add(sky);
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(1.4, H * 1.2), shaftM);
    shaft.position.set(i * SP + 0.6, H / 2, hall * 0.55 - 0.4);
    shaft.rotation.set(-0.25, 0, 0.3);
    group.add(shaft);
  }
  // pendant lamps
  const shadeM = mat('#2f4a3a', { rough: 0.45, metal: 0.4, side: THREE.DoubleSide });
  for (let i = -Math.floor(N / 2); i <= Math.floor(N / 2); i++) {
    const lamp = G(rod([0, 0, 0], [0, -1.3, 0], 0.008, iron), C(0.06, 0.3, 0.22, shadeM, 0, -1.52, 0, 16), S(0.06, basic('#ffe6b0'), 0, -1.5, 0, 10, 8));
    lamp.position.set(i * SP, H, 1.7);
    group.add(lamp);
    const gl = glowSprite('255,220,160', 0.8, 0.55);
    gl.position.set(i * SP, H - 1.55, 1.7);
    group.add(gl);
  }
  for (const x of [-SP * 1.05, SP * 1.05]) spotAt(group, x, H - 1.6, 1.7, x, 0.4, { color: '#ffdcae', i: 48, dist: 10, angle: 1.0, pen: 0.8, shadow: x < 0 });
  // loading dock clutter along the far wall
  const crateM = mat('#ffffff', { map: TX.wood('#9a7a4e', { planks: 4, vertical: false, key: 'crate' }), rough: 0.9 });
  for (let i = 0; i < 9; i++) {
    const x = rng.range(-total / 2, total / 2);
    const c = B(rng.range(0.6, 1.1), rng.range(0.5, 0.9), rng.range(0.6, 0.9), crateM, x, 0, hall - rng.range(0.6, 1.1));
    c.rotation.y = rng.range(-0.2, 0.2);
    group.add(c);
  }
  // a forklift-ish pallet jack
  const jack = G(B(0.55, 0.08, 1.1, mat('#d8a020', { metal: 0.3 }), 0, 0.04, 0), rod([0, 0.1, -0.55], [0, 1.1, -0.75], 0.025, mat('#d8a020')));
  jack.position.set(sx(N - 2) + 1.4, 0, hall - 1.6);
  jack.rotation.y = 0.6;
  group.add(jack);
  // building behind the units
  group.add(B(total + 4, H, 0.2, brickM, 0, 0, -7.4), B(total + 4, 0.1, 7.6, mat('#3a3028'), 0, H, -3.7));
  ctx.camOut = { y: 1.65, z: 4.6 };
}

// ---- 9. airfield hangars
function smallPlane(rng) {
  const white = mat('#f2f0ea', { rough: 0.35, metal: 0.1 });
  const stripe = mat(rng.pick(['#c0392b', '#1f4a8a', '#2c7a4b']), { rough: 0.4 });
  const dark = mat('#1e1e20', { rough: 0.5 });
  const glass = mat('#2a3a4a', { rough: 0.08, metal: 0.6 });
  const g = new THREE.Group();
  const body = at(new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 4.2, 6, 14), white), 0, 1.25, 0, Math.PI / 2, 0, 0);
  own(body.geometry);
  body.scale.set(1, 1, 0.92);
  body.castShadow = true;
  g.add(body);
  g.add(Bc(0.04, 0.22, 4.6, stripe, 0.53, 1.2, 0.1), Bc(0.04, 0.22, 4.6, stripe, -0.53, 1.2, 0.1));
  g.add(at(Bc(0.9, 0.38, 1.0, glass, 0, 1.7, 0.95), 0, 0, 0, -0.25, 0, 0));
  g.add(Bc(9.6, 0.1, 1.4, white, 0, 1.72, 0.5));
  g.add(Bc(0.08, 1.1, 0.9, white, 0, 2.0, -2.6), Bc(3, 0.07, 0.8, white, 0, 1.45, -2.6), Bc(0.09, 0.4, 0.7, stripe, 0, 2.3, -2.68));
  g.add(at(C(0.0, 0.2, 0.35, dark, 0, 0, 0, 10), 0, 1.25, 2.9, Math.PI / 2, 0, 0));
  g.add(Bc(0.12, 1.9, 0.05, dark, 0, 1.25, 3.05));
  for (const x of [-1, 1]) g.add(rod([x * 0.9, 1.0, 0.7], [x * 1.2, 0.3, 0.7], 0.035, dark), S(0.24, dark, x * 1.2, 0.24, 0.7, 12, 8));
  g.add(S(0.16, dark, 0, 0.16, -2.3, 10, 8));
  return g;
}

function buildHangar(ctx) {
  const { fac, group, rng, N, sx } = ctx;
  group.add(skyDome(...fac.sky));
  for (let i = 0; i < 7; i++) {
    const c = cloud(rng);
    c.position.set(rng.range(-90, 90), rng.range(30, 48), rng.range(-130, -60));
    group.add(c);
  }
  hills(group, '#8a9a6a', 95, 9, rng);
  const grass = plane(220, 220, mat('#7f9452', { rough: 1 }));
  grass.rotation.x = -Math.PI / 2;
  group.add(grass);
  const apron = planeT(N * SP + 30, 16, mat('#ffffff', { map: TX.concrete('#a8a49a', 'apronh'), rough: 0.92 }), 5);
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(0, 0.004, 6);
  group.add(apron);
  // runway
  const rw = plane(240, 14, mat('#ffffff', { map: TX.asphalt(), rough: 0.95 }));
  rw.rotation.x = -Math.PI / 2;
  rw.position.set(0, 0.006, 24);
  group.add(rw);
  for (let i = -18; i < 18; i++) {
    const d = plane(3, 0.3, mat('#f2f0ea', { rough: 0.8 }));
    d.rotation.x = -Math.PI / 2;
    d.position.set(i * 6.5, 0.008, 24);
    group.add(d);
  }
  // taxi line to the hangars
  const tl = plane(N * SP + 20, 0.16, mat('#e8c040', { rough: 0.8 }));
  tl.rotation.x = -Math.PI / 2;
  tl.position.set(0, 0.008, 5.6);
  group.add(tl);

  const slots = slotList(ctx);
  const total = N * SP, H = 3.8, depth = 7.4;
  const { map, bump } = TX.corrugated(fac.wall, { vertical: true, ribs: 12, rust: 0.03, key: 'hangarw' });
  const skin = mat('#ffffff', { map, bump, bumpScale: 1.4, rough: 0.55, metal: 0.35 });
  const trim = mat(fac.trim, { rough: 0.5 });
  for (const s of slots) {
    const dw = Math.max(1.3, s.w - 0.25), dh = 2.7;
    const pier = (SP - dw) / 2;
    group.add(B(pier, H, 0.2, skin, s.x - dw / 2 - pier / 2, 0, -0.1), B(pier, H, 0.2, skin, s.x + dw / 2 + pier / 2, 0, -0.1), B(dw, H - dh, 0.2, skin, s.x, dh, -0.1));
    group.add(Bc(dw * 2 + 0.3, 0.07, 0.07, mat('#5a5e62', { metal: 0.7, rough: 0.4 }), s.x, dh + 0.06, 0.1));
    const door = slideDoors(dw, dh, hangarLeaf(fac.door, fac.trim));
    door.obj.position.set(s.x, 0, 0.07);
    group.add(door.obj);
    s.door = door;
    s.doorW = dw;
    s.doorH = dh;
    const plate = numberPlate('H' + s.num, '#f2f0ea', '#1b2a44', 0.6, 0.26, '"Saira Stencil One", Impact, sans-serif');
    plate.position.set(s.x, dh + 0.5, 0.011);
    group.add(plate);
  }
  group.add(B(total + 0.4, 0.3, 0.26, trim, 0, H - 0.3, -0.06));
  // curved roof
  const roofG = new THREE.CylinderGeometry(depth / 2 + 0.3, depth / 2 + 0.3, total + 0.6, 28, 1, true, 0, Math.PI);
  own(roofG);
  const { map: rm, bump: rb } = TX.corrugated('#b8bcc0', { vertical: true, ribs: 30, rust: 0.05, key: 'hroof' });
  const roof = new THREE.Mesh(roofG, mat('#ffffff', { map: rm, bump: rb, bumpScale: 1.2, rough: 0.5, metal: 0.45, side: THREE.DoubleSide }));
  roof.rotation.z = Math.PI / 2;
  roof.scale.set(0.42, 1, 1);
  roof.position.set(0, H, -depth / 2);
  roof.castShadow = true;
  group.add(roof);
  group.add(B(total, H, 0.2, skin, 0, 0, -depth), B(0.2, H, depth, skin, -total / 2, 0, -depth / 2), B(0.2, H, depth, skin, total / 2, 0, -depth / 2));
  // big hangar letters on the end
  const nm = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.6), mat('#ffffff', { map: TX.signTex('SKYLINE', { bg: fac.wall, fg: '#1b2a44', w: 512, h: 80, size: 64, key: 'skyline' }), rough: 0.6 }));
  nm.position.set(0, H + 0.6, 0.15);
  group.add(nm);
  // windsock, tower, a parked plane
  const sockPole = G(C(0.05, 0.06, 5, mat('#d8d8d4', { metal: 0.5 }), 0, 0, 0, 8));
  const sockG = new THREE.ConeGeometry(0.35, 1.8, 12, 1, true);
  own(sockG);
  const sock = new THREE.Mesh(sockG, mat('#ffffff', { map: TX.stripesTex(['#ef6a1f', '#f4f1ea'], 5), side: THREE.DoubleSide, rough: 0.8 }));
  sock.rotation.z = Math.PI / 2 + 0.2;
  sock.position.set(0.9, 4.8, 0);
  sockPole.add(sock);
  sockPole.position.set(total / 2 + 9, 0, 14);
  group.add(sockPole);
  const tower = G(C(1.4, 1.8, 10, mat('#e8e4dc', { rough: 0.8 }), 0, 0, 0, 14), C(2.6, 2.2, 1.8, mat('#2a3a4a', { rough: 0.1, metal: 0.6 }), 0, 10, 0, 14), C(2.9, 2.9, 0.25, mat('#e8e4dc'), 0, 11.8, 0, 14));
  tower.position.set(-total / 2 - 16, 0, -6);
  group.add(tower);
  const pl = smallPlane(rng);
  pl.position.set(total / 2 + 5.5, 0, 7.5);
  pl.rotation.y = -2.3;
  group.add(pl);
  if (rng.chance(0.6)) {
    const p2 = smallPlane(rng);
    p2.position.set(-total / 2 - 7, 0, 9);
    p2.rotation.y = 2.0;
    group.add(p2);
  }
  for (const x of [-total / 2 - 2.5, total / 2 + 2.5]) {
    const p = lightPole('#8a8e92');
    p.position.set(x, 0, 3);
    p.rotation.y = Math.PI;
    group.add(p);
  }
  ctx.camOut = { y: 1.72, z: 7.4 };
}

// ---- 10. estate carriage house
function buildEstate(ctx) {
  const { fac, group, rng, N, sx } = ctx;
  group.add(skyDome(...fac.sky));
  for (let i = 0; i < 6; i++) {
    const c = cloud(rng, '#ffe6d0');
    c.position.set(rng.range(-80, 80), rng.range(24, 42), rng.range(-120, -60));
    group.add(c);
  }
  hills(group, '#6f8a4a', 80, 9, rng);
  const lawn = plane(200, 200, mat('#6d8a3e', { rough: 1 }));
  lawn.rotation.x = -Math.PI / 2;
  group.add(lawn);
  const gt = TX.gravel();
  const court = planeT(N * SP + 10, 11, mat('#ffffff', { map: gt, rough: 1 }), 3);
  court.rotation.x = -Math.PI / 2;
  court.position.set(0, 0.004, 4.5);
  group.add(court);

  const slots = slotList(ctx);
  const total = N * SP, H = 4.2, depth = 7.4;
  const stoneM = mat('#ffffff', { map: TX.stone(fac.wall), rough: 0.9 });
  const dressM = mat('#ffffff', { map: TX.stone(TX.shadeHex(fac.wall, -0.12), 'dress'), rough: 0.85 });
  const iron = mat('#1e1c1a', { rough: 0.45, metal: 0.8 });
  const fan = basic('#ffd890');
  for (const s of slots) {
    const dw = Math.max(1.3, s.w - 0.4), dh = 2.45;
    const pier = (SP - dw) / 2;
    group.add(BT(pier, H, 0.4, stoneM, s.x - dw / 2 - pier / 2, 0, -0.2, 1.2), BT(pier, H, 0.4, stoneM, s.x + dw / 2 + pier / 2, 0, -0.2, 1.2), BT(dw, H - dh, 0.4, stoneM, s.x, dh, -0.2, 1.2));
    // arch over the doorway: glowing fanlight + stone voussoirs
    const r = dw / 2;
    const fl = new THREE.Mesh(new THREE.CircleGeometry(r - 0.06, 24, 0, Math.PI), fan);
    own(fl.geometry);
    fl.position.set(s.x, dh, 0.004);
    group.add(fl);
    for (let k = 0; k < 4; k++) {
      const bar = Bc(0.025, r - 0.06, 0.01, iron, 0, 0, 0);
      const a = (k + 0.5) * (Math.PI / 4);
      bar.position.set(s.x + Math.cos(a) * (r - 0.06) / 2, dh + Math.sin(a) * (r - 0.06) / 2, 0.01);
      bar.rotation.z = a - Math.PI / 2;
      group.add(bar);
    }
    const arch = new THREE.Mesh(new THREE.RingGeometry(r - 0.05, r + 0.18, 24, 1, 0, Math.PI), dressM);
    own(arch.geometry);
    arch.position.set(s.x, dh, 0.012);
    group.add(arch);
    group.add(Bc(0.2, 0.26, 0.06, dressM, s.x, dh + r + 0.06, 0.03));
    group.add(BT(0.16, dh, 0.42, dressM, s.x - dw / 2 - 0.08, 0, -0.19, 1.2), BT(0.16, dh, 0.42, dressM, s.x + dw / 2 + 0.08, 0, -0.19, 1.2));
    const door = swingDoors(dw, dh, oakLeaf(fac.door));
    door.obj.position.set(s.x, 0, 0.03);
    group.add(door.obj);
    s.door = door;
    s.doorW = dw;
    s.doorH = dh;
    const plate = numberPlate(s.num, '#f2ead8', '#3a2a1a', 0.34, 0.16, '"Courier Prime", monospace');
    plate.position.set(s.x + dw / 2 + 0.32, 1.7, 0.011);
    group.add(plate);
    // lantern between bays
    const lan = G(Bc(0.04, 0.04, 0.26, iron, 0, 0.05, -0.13), Bc(0.2, 0.3, 0.2, iron, 0, -0.08, 0), Bc(0.16, 0.24, 0.16, basic('#ffe2a0'), 0, -0.08, 0), C(0.0, 0.15, 0.12, iron, 0, 0.07, 0, 4));
    lan.position.set(s.x + SP / 2, 2.55, 0.26);
    group.add(lan);
    const gl = glowSprite('255,210,140', 0.9, 0.6);
    gl.position.set(s.x + SP / 2, 2.47, 0.3);
    group.add(gl);
  }
  // ivy on the stone
  const leafG = new THREE.IcosahedronGeometry(0.09, 0);
  own(leafG);
  const ivyM = [mat('#3e5a2a', { flat: true, rough: 0.9 }), mat('#4f6e32', { flat: true, rough: 0.9 }), mat('#5d7a38', { flat: true, rough: 0.9 })];
  for (const m of ivyM) {
    const inst = new THREE.InstancedMesh(leafG, m, 260);
    const d = new THREE.Object3D();
    let n = 0;
    for (const s of slots) {
      if (!rng.chance(0.65)) continue;
      const side = rng.sign();
      let x = s.x + side * (s.doorW / 2 + 0.25), y = 0;
      const steps = rng.int(18, 40);
      for (let k = 0; k < steps && n < 260; k++) {
        x += rng.range(-0.08, 0.08);
        y += rng.range(0.05, 0.12);
        if (y > H - 0.2) break;
        const px = clampX(x, s.x, s.doorW);
        d.position.set(px + rng.range(-0.05, 0.05), y, 0.02);
        d.scale.set(rng.range(0.8, 1.4), rng.range(0.8, 1.4), 0.35);
        d.rotation.set(rng.range(0, 3), rng.range(0, 3), rng.range(0, 3));
        d.updateMatrix();
        inst.setMatrixAt(n++, d.matrix);
      }
    }
    inst.count = n;
    inst.castShadow = true;
    group.add(inst);
  }
  // slate roof with chimneys
  const roofM = mat('#4a5058', { rough: 0.7, metal: 0.1 });
  const pitch = 2.0;
  const L = Math.hypot(depth / 2 + 0.6, pitch);
  const ang = Math.atan2(pitch, depth / 2 + 0.6);
  for (const sgn of [-1, 1]) {
    const r = Bc(total + 0.8, 0.12, L, roofM, 0, H + pitch / 2, -depth / 2 + sgn * (depth / 4 + 0.3));
    r.rotation.x = sgn * ang;
    group.add(r);
  }
  const gable = extrude([[-depth / 2 - 0.3, 0], [depth / 2 + 0.3, 0], [0, pitch]], 0.3, stoneM, 0);
  for (const x of [-total / 2, total / 2]) {
    const gg = gable.clone();
    gg.rotation.y = Math.PI / 2;
    gg.position.set(x, H, -depth / 2);
    group.add(gg);
  }
  for (const x of [-total / 2 + 1.5, total / 2 - 1.5]) group.add(BT(0.8, 2.6, 0.8, stoneM, x, H + 0.8, -depth / 2));
  group.add(BT(total, H, 0.3, stoneM, 0, 0, -depth), BT(0.3, H, depth, stoneM, -total / 2, 0, -depth / 2), BT(0.3, H, depth, stoneM, total / 2, 0, -depth / 2));
  group.add(Bc(total + 0.3, 0.16, 0.5, dressM, 0, H - 0.08, 0));
  // hedges, topiary, a fountain, the manor
  const hedgeM = mat('#3f5e2e', { rough: 1, flat: true });
  for (const sgn of [-1, 1]) {
    for (let i = 0; i < 5; i++) group.add(B(2.0, 0.9, 0.9, hedgeM, sgn * (3 + i * 2.05), 0, 10.4));
  }
  const potM = mat('#b8a888', { rough: 0.9 });
  for (const x of [-total / 2 - 1.3, total / 2 + 1.3]) {
    const t = G(C(0.32, 0.26, 0.5, potM, 0, 0, 0, 12));
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.6, 10), hedgeM);
    own(cone.geometry);
    cone.position.y = 1.3;
    cone.castShadow = true;
    t.add(cone);
    t.position.set(x, 0, 0.8);
    group.add(t);
  }
  const fountain = G(C(2.0, 2.1, 0.5, dressM, 0, 0, 0, 24), at(new THREE.Mesh(new THREE.CircleGeometry(1.85, 24), mat('#5a7a8a', { rough: 0.1, metal: 0.4 })), 0, 0.45, 0, -Math.PI / 2, 0, 0), C(0.25, 0.35, 1.4, dressM, 0, 0, 0, 12), C(0.8, 0.5, 0.2, dressM, 0, 1.4, 0, 16));
  fountain.position.set(rng.range(-3, 3), 0, 16);
  group.add(fountain);
  const manor = G(BT(16, 8, 10, stoneM, 0, 0, 0, 1.2), B(17, 0.3, 11, roofM, 0, 8, 0));
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) manor.add(Bc(1, 1.6, 0.05, j ? basic('#ffd890') : mat('#2a3440', { rough: 0.1, metal: 0.4 }), -6 + i * 2.4, 2 + j * 3.2, 5.03));
  manor.position.set(-total / 2 - 16, 0, -4);
  manor.rotation.y = 0.55;
  group.add(manor);
  for (let i = 0; i < 12; i++) {
    const t = tree(rng, rng.range(1.2, 2));
    t.position.set(rng.range(-45, 45), 0, rng.range(-30, -14));
    group.add(t);
  }
  for (const x of [-SP * 1.1, SP * 1.1]) spotAt(group, x, 3.6, 2.2, x, 0.2, { color: '#ffdcae', i: 30, dist: 9, angle: 1.0, pen: 0.85, shadow: false });
  ctx.camOut = { y: 1.7, z: 7.3 };
}
function clampX(x, cx, dw) {
  // keep ivy off the doorway
  const lo = cx - dw / 2 - 0.05, hi = cx + dw / 2 + 0.05;
  if (x > lo && x < hi) return x < cx ? lo : hi;
  return x;
}

// ---- 11. art freeport
function buildFreeport(ctx) {
  const { fac, group, rng, N, sx } = ctx;
  const slots = slotList(ctx);
  const total = N * SP, H = 3.7, hall = 5.4;
  const floor = planeT(total + 14, hall + 2, mat('#ffffff', { map: TX.marble('#efede8'), rough: 0.12, metal: 0.05 }), 1.2);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, hall / 2);
  group.add(floor);
  const white = mat('#f3f3f0', { rough: 0.55 });
  const gap = mat('#9aa0a6', { rough: 0.5 });
  const steel = mat('#ffffff', { map: TX.brushed('#c9cdd1', 'trim'), rough: 0.25, metal: 0.95 });
  const led = basic('#e8faff');
  for (const s of slots) {
    const dw = Math.max(1.3, s.w - 0.35), dh = 2.55;
    const pier = (SP - dw) / 2;
    group.add(B(pier, H, 0.3, white, s.x - dw / 2 - pier / 2, 0, -0.15), B(pier, H, 0.3, white, s.x + dw / 2 + pier / 2, 0, -0.15), B(dw, H - dh, 0.3, white, s.x, dh, -0.15));
    group.add(Bc(0.02, H, 0.01, gap, s.x - SP / 2, H / 2, 0.003));
    group.add(Bc(dw + 0.12, 0.06, 0.32, steel, s.x, dh + 0.03, -0.14), Bc(0.06, dh, 0.32, steel, s.x - dw / 2 - 0.03, dh / 2, -0.14), Bc(0.06, dh, 0.32, steel, s.x + dw / 2 + 0.03, dh / 2, -0.14));
    group.add(Bc(dw, 0.025, 0.02, led, s.x, dh + 0.2, 0.01));
    const door = slideDoors(dw, dh, steelLeaf());
    door.obj.position.set(s.x, 0, 0.05);
    group.add(door.obj);
    s.door = door;
    s.doorW = dw;
    s.doorH = dh;
    const plate = numberPlate('FP-' + s.num, '#12161a', '#9fe7ff', 0.5, 0.17, '"Courier Prime", monospace');
    plate.position.set(s.x, dh + 0.45, 0.002);
    group.add(plate);
    // keypad
    const kp = G(Bc(0.12, 0.18, 0.03, mat('#14181c', { rough: 0.2, metal: 0.5 })), Bc(0.03, 0.015, 0.01, basic(s.lot ? '#ff5a4a' : '#5aff8a'), 0, 0.06, 0.016));
    kp.position.set(s.x + dw / 2 + 0.22, 1.35, 0.01);
    group.add(kp);
  }
  group.add(B(total + 14, H, 0.3, white, 0, 0, hall + 0.15));
  // glass vitrines on the far side
  const glassM = mat('#dfeff4', { rough: 0.05, metal: 0.1, transparent: true, opacity: 0.22, depthWrite: false });
  const gold = mat('#e0b050', { rough: 0.25, metal: 1 });
  for (let i = -2; i <= 2; i++) {
    const x = i * 3.4 + rng.range(-0.3, 0.3);
    const v = G(B(0.7, 0.95, 0.7, white), B(0.66, 0.8, 0.66, glassM, 0, 0.95, 0));
    const pick = rng.int(0, 2);
    if (pick === 0) {
      const k = new THREE.Mesh(new THREE.TorusKnotGeometry(0.14, 0.04, 60, 8), gold);
      own(k.geometry);
      k.position.y = 1.3;
      v.add(k);
    } else if (pick === 1) v.add(S(0.17, mat('#2a2a2e', { rough: 0.15, metal: 0.8 }), 0, 1.15, 0, 20, 14));
    else v.add(B(0.12, 0.5, 0.12, mat('#c43a2a', { rough: 0.3 }), 0, 0.95, 0));
    v.position.set(x, 0, hall - 0.6);
    group.add(v);
  }
  // ceiling with light slots
  const ceil = plane(total + 14, hall + 2, mat('#f6f6f4', { rough: 0.9 }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, H, hall / 2);
  group.add(ceil);
  for (const z of [1.1, hall - 1.3]) {
    const slot = new THREE.Mesh(new THREE.PlaneGeometry(total + 14, 0.12), led);
    slot.rotation.x = Math.PI / 2;
    slot.position.set(0, H - 0.005, z);
    group.add(slot);
  }
  for (const x of [-SP * 1.05, SP * 1.05]) spotAt(group, x, H - 0.05, 1.6, x, 0.5, { color: '#f2f8ff', i: 60, dist: 12, angle: 0.95, pen: 0.6, shadow: x < 0 });
  // engraved name on the end wall
  const nameP = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.5), mat('#ffffff', { map: TX.signTex(fac.sign || 'HALCYON', { bg: '#f3f3f0', fg: fac.sign ? fac.trim : '#9aa0a6', w: 512, h: 80, size: 60, font: '"Courier Prime", monospace', key: 'halcyon' }), rough: 0.6 }));
  nameP.position.set(-total / 2 - 1.99, 2.5, hall / 2);
  nameP.rotation.y = Math.PI / 2;
  group.add(B(0.3, H, hall + 1, white, -total / 2 - 2.15, 0, hall / 2), B(0.3, H, hall + 1, white, total / 2 + 2.15, 0, hall / 2), nameP);
  // guard desk
  const desk = G(B(1.8, 1.05, 0.6, white), B(1.9, 0.04, 0.7, steel, 0, 1.05, 0), at(new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.3), basic('#9fd8ff')), 0.4, 1.3, -0.1, -0.2, 0, 0));
  desk.position.set(sx(N - 1) + 0.4, 0, hall - 1.4);
  desk.rotation.y = -0.4;
  group.add(desk);
  group.add(B(total + 4, H, 0.2, white, 0, 0, -7.4), B(total + 4, 0.1, 7.6, mat('#f6f6f4'), 0, H, -3.7));
  ctx.camOut = { y: 1.65, z: 4.7 };
}

export const SLOT_SPACING = SP;
