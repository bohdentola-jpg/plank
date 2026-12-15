// Small findable things: what tumbles out of the boxes. Real-world scale (m).
import * as THREE from 'three';
import { mat, B, Bc, C, Cc, S, T, Cap, G, at, rod, RB, extrude, lathe, own, shapeExtrude } from './kit.js';
import { coverTex, artTex, ballTex, fabric, signTex, screenTex, clockFace, grilleTex, wood, shadeHex, stripesTex } from './tex.js';
import { RNG } from './util.js';

const chrome = mat('#d9dde2', { rough: 0.22, metal: 0.95 });
const gold = mat('#e0b64a', { rough: 0.25, metal: 1 });
const silver = mat('#cfd3d8', { rough: 0.2, metal: 1 });
const brass = mat('#c9a043', { rough: 0.35, metal: 0.9 });
const blackPlastic = mat('#202124', { rough: 0.5 });
const rubber = mat('#1d1d1f', { rough: 0.9 });
const paper = mat('#efe9dc', { rough: 0.95 });
const glass = mat('#cfe3ea', { rough: 0.05, metal: 0.1, transparent: true, opacity: 0.4 });

const PAL = ['#c0392b', '#2e86de', '#27ae60', '#f1c40f', '#8e44ad', '#e67e22', '#16a085', '#2c3e50', '#d35400', '#7f8c8d'];

function texPlane(w, h, tex, rough = 0.6) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat('#ffffff', { map: tex, rough }));
  m.receiveShadow = true;
  return m;
}

export const ITEMS = {};

ITEMS.book = (p, rng) => {
  const c = p.c || rng.pick(['#7a2a2a', '#2a4a7a', '#2f5a3a', '#3a3a3a', '#6b4a2a', '#5a2a5a']);
  const w = 0.16, h = 0.23, d = p.d || 0.035;
  const g = G(B(w, d, h, mat(c, { rough: 0.7 }), 0, 0, 0), B(w - 0.01, d - 0.008, h - 0.008, paper, 0.006, 0.004, 0));
  if (p.gilt) g.add(B(0.1, 0.001, 0.02, gold, 0, d, -0.05));
  return g;
};

ITEMS.books = (p, rng) => {
  const g = G();
  let y = 0;
  for (let i = 0; i < (p.n || 5); i++) {
    const d = rng.range(0.02, 0.05), w = rng.range(0.14, 0.2), h = rng.range(0.2, 0.26);
    const b = B(w, d, h, mat(rng.pick(['#7a2a2a', '#2a4a7a', '#2f5a3a', '#c9a24a', '#3a3a3a', '#d8d0c0']), { rough: 0.7 }), rng.range(-0.02, 0.02), y, 0);
    b.rotation.y = rng.range(-0.25, 0.25);
    g.add(b);
    y += d;
  }
  return g;
};

ITEMS.vinyl = (p, rng) => {
  const sleeve = B(0.31, 0.004, 0.31, mat('#ffffff', { map: coverTex(p.seed || 1, 'record', p.title), rough: 0.7 }), 0, 0, 0);
  const sleeveTop = texPlane(0.31, 0.31, coverTex(p.seed || 1, 'record', p.title), 0.7);
  sleeveTop.rotation.x = -Math.PI / 2;
  sleeveTop.position.y = 0.0045;
  const disc = at(Cc(0.15, 0.15, 0.002, mat('#111', { rough: 0.25 }), 0, 0, 0, 32), 0.1, 0.002, 0);
  const label = at(Cc(0.05, 0.05, 0.0025, mat(rng.pick(PAL), { rough: 0.6 }), 0, 0, 0, 20), 0.1, 0.002, 0);
  return G(disc, label, sleeve, sleeveTop);
};

ITEMS.comic = (p) => {
  const tex = coverTex(p.seed || 2, 'comic', p.title);
  const bag = B(0.18, 0.004, 0.27, mat('#ffffff', { rough: 0.15, transparent: true, opacity: 0.25 }), 0, 0.003, 0);
  const cov = texPlane(0.17, 0.26, tex, 0.5);
  cov.rotation.x = -Math.PI / 2;
  cov.position.y = 0.0035;
  return G(B(0.17, 0.003, 0.26, paper), cov, bag, B(0.18, 0.0015, 0.27, mat('#f4f4f4', { rough: 0.9 }), 0, -0.0015, 0));
};

ITEMS.binder = (p, rng) => {
  const c = p.c || rng.pick(['#1d3557', '#7a1f1f', '#2a2a2a', '#3a6b4a']);
  const m = mat(c, { rough: 0.55 });
  const g = G(B(0.28, 0.008, 0.31, m, 0, 0, 0), B(0.28, 0.008, 0.31, m, 0, 0.05, 0), B(0.008, 0.058, 0.31, m, -0.14, 0, 0));
  for (let i = 0; i < 6; i++) g.add(B(0.25, 0.005, 0.28, mat(i % 2 ? '#f5f5f0' : '#e8e4da', { rough: 0.3 }), 0.01, 0.01 + i * 0.007, 0));
  const lbl = texPlane(0.16, 0.06, signTex(p.label || 'CARDS', { bg: '#f4f1ea', fg: '#1b1a17', font: '"Permanent Marker", cursive', w: 256, h: 96, size: 50 }), 0.9);
  lbl.rotation.x = -Math.PI / 2;
  lbl.position.set(0, 0.0585, 0.06);
  g.add(lbl);
  return g;
};

ITEMS.shoebox = (p, rng) => {
  const c = p.c || rng.pick(['#e9e3d6', '#c77a3a', '#2a2a2a', '#4a6b8a']);
  const m = mat(c, { rough: 0.85 });
  const g = G(B(0.33, 0.11, 0.2, m), B(0.34, 0.03, 0.21, mat(shadeHex(c, -0.1), { rough: 0.85 }), 0, 0.1, 0));
  if (p.label) {
    const lb = texPlane(0.18, 0.06, signTex(p.label, { bg: c, fg: '#111', font: '"Permanent Marker", cursive', w: 256, h: 90, size: 52 }), 0.9);
    lb.rotation.x = -Math.PI / 2;
    lb.position.y = 0.131;
    g.add(lb);
  }
  return g;
};

ITEMS.waxbox = (p, rng) => {
  const c = p.c || rng.pick(['#1d3557', '#a4161a', '#2d6a4f', '#5a189a']);
  const top = signTex(p.label || rng.pick(['PRIME CUT', 'ACE DECK', 'CROWN SERIES', 'BULLPEN']), { bg: c, fg: '#f9f3e3', font: 'Impact, "Arial Black", sans-serif', w: 256, h: 160, size: 54, border: '#f9f3e3' });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.14), [mat(c), mat(c), mat('#ffffff', { map: top }), mat(c), mat(c), mat(c)]);
  own(body.geometry);
  body.position.y = 0.05;
  body.castShadow = true;
  const wrap = B(0.204, 0.104, 0.144, mat('#ffffff', { rough: 0.05, transparent: true, opacity: 0.18 }), 0, -0.002, 0);
  return G(body, wrap);
};

ITEMS.pack = (p, rng) => {
  const c = p.c || rng.pick(['#1d3557', '#a4161a', '#2d6a4f', '#e09f3e']);
  const tex = signTex(p.label || 'PRIME CUT', { bg: c, fg: '#fff6df', font: 'Impact, "Arial Black", sans-serif', w: 160, h: 240, size: 34, border: '#f2c14e' });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.11), mat('#ffffff', { map: tex, rough: 0.25, metal: 0.3 }));
  front.position.z = 0.0041;
  const g = G(Bc(0.07, 0.11, 0.008, mat(c, { rough: 0.25, metal: 0.3 })), front);
  const holder = G(g);
  g.position.y = 0.055;
  return holder;
};

ITEMS.cardslab = (p) => {
  const c = G(B(0.08, 0.004, 0.13, mat('#ffffff', { rough: 0.05, transparent: true, opacity: 0.5 })), B(0.064, 0.003, 0.09, mat(p.c || '#d9d2c3', { rough: 0.4 }), 0, 0.0005, 0.012), B(0.07, 0.0035, 0.025, mat('#c0392b', { rough: 0.5 }), 0, 0.0004, -0.05));
  return c;
};

ITEMS.vhs = (p, rng) => {
  const g = G(B(0.19, 0.025, 0.105, blackPlastic));
  const lab = texPlane(0.18, 0.1, coverTex(p.seed || 3, 'vhs', p.title), 0.6);
  lab.rotation.x = -Math.PI / 2;
  lab.position.y = 0.0255;
  g.add(lab);
  return g;
};

ITEMS.cassette = (p, rng) => {
  const g = G(B(0.1, 0.012, 0.064, mat(rng.pick(['#e8e2d0', '#1a1a1a', '#c0392b', '#2e86de']), { rough: 0.4 })));
  const lab = texPlane(0.085, 0.04, signTex(p.title || rng.pick(['MIX #3', 'ROAD TRIP', 'SUMMER 89', 'Dad\'s tape']), { bg: '#f7f1e1', fg: '#1b1a17', font: '"Permanent Marker", cursive', w: 192, h: 90, size: 36 }), 0.8);
  lab.rotation.x = -Math.PI / 2;
  lab.position.y = 0.0125;
  g.add(lab, at(Cc(0.008, 0.008, 0.001, mat('#333'), 0, 0, 0, 10), -0.02, 0.0126, 0.008), at(Cc(0.008, 0.008, 0.001, mat('#333'), 0, 0, 0, 10), 0.02, 0.0126, 0.008));
  return g;
};

ITEMS.cartridge = (p, rng) => {
  const c = p.c || rng.pick(['#8a8d91', '#2a2a2a', '#5a5a64']);
  const g = G(B(0.12, 0.02, 0.13, mat(c, { rough: 0.5 })));
  const lab = texPlane(0.1, 0.08, coverTex(p.seed || 4, 'game', p.title), 0.6);
  lab.rotation.x = -Math.PI / 2;
  lab.position.set(0, 0.0205, 0.015);
  g.add(lab);
  for (let i = 0; i < 6; i++) g.add(B(0.1, 0.003, 0.004, mat(shadeHex(c, -0.2)), 0, 0.02, -0.035 - i * 0.006));
  return g;
};

ITEMS.console = (p, rng) => {
  const c = p.c || rng.pick(['#d6d2c8', '#2a2a2c', '#5a5a64']);
  const m = mat(c, { rough: 0.45 });
  const g = G(RB(0.26, 0.06, 0.2, 0.015, m), B(0.13, 0.008, 0.03, mat('#1b1b1b'), 0, 0.06, -0.03), B(0.04, 0.012, 0.02, mat('#c0392b'), 0.08, 0.06, 0.06), B(0.04, 0.012, 0.02, mat('#777'), 0.02, 0.06, 0.06));
  const pad = G(RB(0.13, 0.02, 0.055, 0.02, m), S(0.007, mat('#c0392b'), 0.035, 0.022, 0.005), S(0.007, mat('#c0392b'), 0.05, 0.022, -0.01), B(0.025, 0.004, 0.008, mat('#111'), -0.035, 0.022, 0), B(0.008, 0.004, 0.025, mat('#111'), -0.035, 0.022, 0));
  pad.position.set(0.05, 0, 0.18);
  pad.rotation.y = 0.3;
  g.add(pad, rod([0.03, 0.01, 0.15], [0.02, 0.01, 0.1], 0.003, blackPlastic));
  return g;
};

ITEMS.handheld = (p, rng) => {
  const c = p.c || rng.pick(['#c9c6bd', '#6b2fb3', '#2a9d8f', '#e63946']);
  const g = G(RB(0.09, 0.15, 0.03, 0.015, mat(c, { rough: 0.4 })));
  g.children[0].rotation.x = -Math.PI / 2;
  g.children[0].position.y = 0.015;
  g.children[0].position.z = 0.075;
  const scr = texPlane(0.05, 0.045, screenTex('#8fa37a'), 0.3);
  scr.rotation.x = -Math.PI / 2;
  scr.position.set(0, 0.031, -0.025);
  g.add(scr, S(0.008, mat('#8a1f3a'), 0.022, 0.03, 0.035), S(0.008, mat('#8a1f3a'), 0.035, 0.03, 0.025), B(0.022, 0.004, 0.007, mat('#111'), -0.025, 0.03, 0.03), B(0.007, 0.004, 0.022, mat('#111'), -0.025, 0.03, 0.03));
  return g;
};

ITEMS.boombox = (p, rng) => {
  const c = p.c || rng.pick(['#2a2a2c', '#b8b8b8', '#7a1f1f']);
  const m = mat(c, { rough: 0.4, metal: 0.2 });
  const g = G(B(0.55, 0.26, 0.13, m));
  for (const sx of [-1, 1]) {
    g.add(at(Cc(0.085, 0.085, 0.01, mat('#111'), 0, 0, 0, 20), sx * 0.17, 0.12, 0.066, Math.PI / 2, 0, 0), at(Cc(0.03, 0.03, 0.015, chrome, 0, 0, 0, 12), sx * 0.17, 0.12, 0.07, Math.PI / 2, 0, 0));
  }
  g.add(B(0.14, 0.08, 0.01, mat('#333'), 0, 0.08, 0.066), B(0.2, 0.03, 0.01, mat('#88c0a8', { emissive: '#224433' }), 0, 0.2, 0.066), rod([-0.2, 0.26, 0], [-0.2, 0.33, 0], 0.012, chrome), rod([0.2, 0.26, 0], [0.2, 0.33, 0], 0.012, chrome), rod([-0.2, 0.33, 0], [0.2, 0.33, 0], 0.015, chrome));
  return g;
};

ITEMS.camera = (p, rng) => {
  const body = mat(p.c || '#1d1d1f', { rough: 0.5 });
  const g = G(B(0.14, 0.09, 0.06, body), B(0.14, 0.02, 0.061, chrome, 0, 0.09, 0), B(0.05, 0.03, 0.04, body, 0, 0.1, 0));
  g.add(at(Cc(0.032, 0.035, 0.07, blackPlastic, 0, 0, 0, 20), 0, 0.045, 0.06, Math.PI / 2, 0, 0), at(Cc(0.026, 0.026, 0.002, mat('#334455', { rough: 0.05, metal: 0.5 }), 0, 0, 0, 20), 0, 0.045, 0.096, Math.PI / 2, 0, 0));
  g.add(S(0.008, chrome, 0.05, 0.115, 0));
  return g;
};

ITEMS.typewriter = (p, rng) => {
  const c = p.c || rng.pick(['#2a2a2a', '#3d5a4a', '#8a2a2a', '#c9b48a']);
  const m = mat(c, { rough: 0.35, metal: 0.2 });
  const g = G(B(0.36, 0.1, 0.3, m), B(0.32, 0.06, 0.12, m, 0, 0.1, -0.07));
  for (let r = 0; r < 4; r++) for (let k = 0; k < 10 - r; k++) g.add(at(Cc(0.01, 0.01, 0.01, mat('#111', { rough: 0.3 }), 0, 0, 0, 8), -0.12 + k * 0.026 + r * 0.013, 0.1 - r * 0.005 + 0.012 * r, 0.12 - r * 0.03));
  g.add(at(Cc(0.025, 0.025, 0.42, mat('#111', { rough: 0.6 }), 0, 0, 0, 14), 0, 0.18, -0.1, 0, 0, Math.PI / 2));
  g.add(B(0.25, 0.14, 0.004, paper, 0, 0.19, -0.11));
  return g;
};

ITEMS.sewing = (p, rng) => {
  const c = p.c || rng.pick(['#1a1a1a', '#7aa39a', '#e6dcc4']);
  const m = mat(c, { rough: 0.3, metal: 0.2 });
  const g = G(B(0.4, 0.03, 0.18, mat('#5a3a20', { rough: 0.5 })), B(0.06, 0.2, 0.08, m, 0.13, 0.03, 0), B(0.36, 0.07, 0.08, m, 0, 0.23, 0), B(0.05, 0.1, 0.06, m, -0.15, 0.13, 0));
  g.add(at(Cc(0.05, 0.05, 0.02, chrome, 0, 0, 0, 16), 0.18, 0.26, 0, Math.PI / 2, 0, 0), B(0.1, 0.004, 0.02, gold, 0, 0.3, 0.041));
  return g;
};

ITEMS.watch = (p, rng) => {
  const metal = p.gold ? gold : silver;
  const g = G();
  const band = at(T(0.035, 0.008, p.leather ? mat('#5a3a20', { rough: 0.6 }) : metal, 0, 0, 0, Math.PI * 2, 8, 24), 0, 0.035, 0);
  band.scale.set(1, 1, 2.2);
  const caseM = at(Cc(0.02, 0.02, 0.012, metal, 0, 0, 0, 24), 0, 0.07, 0.0, Math.PI / 2, 0, 0);
  const face = at(Cc(0.017, 0.017, 0.002, mat(p.face || '#f2efe6', { map: clockFace(), rough: 0.4 }), 0, 0, 0, 24), 0, 0.07, 0.007, Math.PI / 2, 0, 0);
  g.add(band, caseM, face, at(Cc(0.003, 0.003, 0.006, metal, 0, 0, 0, 8), 0.022, 0.07, 0, 0, 0, Math.PI / 2));
  return g;
};

ITEMS.pocketwatch = () => {
  const g = G(at(Cc(0.025, 0.025, 0.012, gold, 0, 0, 0, 24), 0, 0.025, 0, Math.PI / 2, 0, 0), at(Cc(0.021, 0.021, 0.002, mat('#f2efe6', { map: clockFace() }), 0, 0, 0, 24), 0, 0.025, 0.007, Math.PI / 2, 0, 0), T(0.007, 0.002, gold, 0, 0.056, 0));
  for (let i = 0; i < 9; i++) g.add(T(0.005, 0.0015, gold, 0.006 * i + 0.006, 0.06 - i * 0.006, 0, Math.PI * 2, 4, 8));
  return g;
};

ITEMS.jewelrybox = (p, rng) => {
  const c = p.c || rng.pick(['#5a1f2a', '#1f3a2a', '#3a2418', '#d8c8b8']);
  const m = mat(c, { rough: 0.6 });
  const g = G(B(0.22, 0.08, 0.15, m), B(0.2, 0.004, 0.13, mat('#8a1f2a', { rough: 1 }), 0, 0.08, 0));
  const lid = G(B(0.22, 0.035, 0.15, m, 0, 0, 0.075), B(0.05, 0.004, 0.03, gold, 0, 0.035, 0.12));
  lid.position.set(0, 0.08, -0.075);
  lid.rotation.x = -1.2;
  g.add(lid);
  g.add(T(0.012, 0.003, gold, -0.04, 0.084, 0.02, Math.PI * 2, 6, 16), S(0.006, mat('#c0392b', { rough: 0.1, metal: 0.3 }), -0.04, 0.097, 0.02, 8, 6));
  return g;
};

ITEMS.ring = (p, rng) => {
  const band = T(0.012, 0.0025, p.silver ? silver : gold, 0, 0.0145, 0, Math.PI * 2, 8, 24);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.006), mat(p.gem || rng.pick(['#e8f4ff', '#c0392b', '#2e86de', '#27ae60']), { rough: 0.05, metal: 0.2 }));
  gem.position.y = 0.03;
  gem.scale.y = 0.8;
  return G(band, gem);
};

ITEMS.necklace = (p, rng) => {
  const chain = at(T(0.08, 0.002, p.silver ? silver : gold, 0, 0, 0, Math.PI * 2, 6, 40), 0, 0.003, 0, Math.PI / 2, 0, 0);
  chain.scale.set(1, 1.3, 1);
  const pend = new THREE.Mesh(new THREE.OctahedronGeometry(0.012), mat(p.gem || rng.pick(['#e8f4ff', '#c0392b', '#2e86de', '#27ae60', '#8e44ad']), { rough: 0.05, metal: 0.2 }));
  pend.position.set(0, 0.01, 0.105);
  return G(chain, pend);
};

ITEMS.coinjar = (p, rng) => {
  const g = G();
  const jar = C(0.09, 0.09, 0.22, glass, 0, 0, 0, 18);
  jar.castShadow = false;
  g.add(jar, C(0.07, 0.07, 0.03, mat('#b8a04a', { rough: 0.4, metal: 0.8 }), 0, 0.22, 0, 18));
  const fill = p.fill || rng.range(0.3, 0.8);
  g.add(C(0.085, 0.085, 0.2 * fill, mat('#b07a4a', { rough: 0.35, metal: 0.8 }), 0, 0.005, 0, 18));
  return g;
};

ITEMS.coin = (p) => {
  const m = p.silver ? silver : gold;
  return G(at(Cc(0.02, 0.02, 0.003, m, 0, 0, 0, 24), 0, 0.02, 0, Math.PI / 2, 0, 0), at(Cc(0.017, 0.017, 0.0035, m, 0, 0, 0, 24), 0, 0.02, 0, Math.PI / 2, 0, 0));
};

ITEMS.coinalbum = (p) => {
  const m = mat(p.c || '#1f3a5a', { rough: 0.6 });
  const g = G(B(0.24, 0.025, 0.3, m));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) g.add(at(Cc(0.016, 0.016, 0.002, (i + j) % 3 ? silver : mat('#b07a4a', { rough: 0.35, metal: 0.8 }), 0, 0, 0, 16), -0.06 + i * 0.06, 0.026, -0.09 + j * 0.06));
  return g;
};

ITEMS.goldbar = () => {
  const g = extrude([[-0.06, 0], [0.06, 0], [0.05, 0.022], [-0.05, 0.022]], 0.04, gold, 0.002);
  g.rotation.y = Math.PI / 2;
  return G(g);
};

ITEMS.cash = (p) => {
  const bill = mat('#a8b89a', { rough: 0.8 });
  const g = G();
  for (let i = 0; i < (p.n || 3); i++) {
    const b = B(0.156, 0.015, 0.066, bill, 0, i * 0.016, 0);
    b.rotation.y = (i - 1) * 0.15;
    g.add(b, B(0.02, 0.016, 0.067, mat('#d8c88a'), Math.sin((i - 1) * 0.15) * 0, i * 0.016, 0));
  }
  return g;
};

ITEMS.envelope = () => {
  const g = G(B(0.22, 0.012, 0.11, mat('#d8c39a', { rough: 0.9 })));
  const flap = extrude([[-0.11, 0], [0.11, 0], [0, -0.06]], 0.001, mat('#cbb48a', { rough: 0.9 }), 0);
  flap.rotation.x = Math.PI / 2;
  flap.position.set(0, 0.0125, -0.055);
  g.add(flap);
  return g;
};

ITEMS.plates = (p, rng) => {
  const c = p.c || rng.pick(['#2e5c9a', '#3a7a4a', '#9a2e3a', '#c9a043']);
  const g = G();
  for (let i = 0; i < (p.n || 6); i++) {
    g.add(Cc(0.12, 0.09, 0.012, mat('#f4f1ea', { rough: 0.15 }), 0, 0.006 + i * 0.013, 0, 24), T(0.105, 0.003, mat(c, { rough: 0.2 }), 0, 0.013 + i * 0.013, 0, Math.PI * 2, 4, 24));
    g.children[g.children.length - 1].rotation.x = Math.PI / 2;
  }
  return g;
};

ITEMS.teapot = (p, rng) => {
  const m = mat(p.c || rng.pick(['#f4f1ea', '#2e5c9a', '#c9a043', '#4a7a5a']), { rough: 0.15, metal: p.silver ? 1 : 0 });
  const body = S(0.08, m, 0, 0.08, 0);
  body.scale.y = 0.85;
  const g = G(body, Cc(0.03, 0.04, 0.02, m, 0, 0.15, 0), S(0.012, m, 0, 0.17, 0), rod([0.07, 0.07, 0], [0.13, 0.13, 0], 0.012, m), at(T(0.035, 0.008, m), -0.08, 0.09, 0, 0, 0, 0));
  return g;
};

ITEMS.vase = (p, rng) => {
  const c = p.c || rng.pick(['#2e5c9a', '#c9a043', '#7a2a3a', '#3a7a6a', '#e8e0d0']);
  const shape = rng.pick([
    [[0, 0], [0.06, 0], [0.09, 0.08], [0.1, 0.15], [0.06, 0.25], [0.04, 0.3], [0.055, 0.34], [0, 0.34]],
    [[0, 0], [0.05, 0], [0.12, 0.12], [0.08, 0.26], [0.05, 0.3], [0.07, 0.36], [0, 0.36]],
    [[0, 0], [0.07, 0], [0.07, 0.3], [0.08, 0.32], [0, 0.32]],
  ]);
  const v = lathe(shape, mat('#ffffff', { map: p.pattern ? stripesTex([c, '#f4f1ea'], 6) : null, color: p.pattern ? '#ffffff' : c, rough: 0.2 }), 24);
  v.material = mat(p.pattern ? '#ffffff' : c, { map: p.pattern ? stripesTex([c, '#f4f1ea'], 6) : null, rough: 0.2 });
  return G(v);
};

ITEMS.figurine = (p, rng) => {
  const m = mat(p.c || '#f4f1ea', { rough: 0.2 });
  const g = G(Cc(0.04, 0.045, 0.015, m, 0, 0.0075, 0), C(0.02, 0.045, 0.1, mat(p.c2 || rng.pick(['#9ab8d8', '#e8a8b8', '#b8d8a8']), { rough: 0.2 }), 0, 0.015, 0), S(0.018, m, 0, 0.135, 0));
  return g;
};

ITEMS.teddy = (p, rng) => {
  const c = p.c || rng.pick(['#a8743a', '#d8c0a0', '#6a4a3a', '#e8d8c8']);
  const f = mat(c, { rough: 1 });
  const body = S(0.08, f, 0, 0.08, 0);
  body.scale.set(1, 1.15, 0.9);
  const g = G(body, S(0.06, f, 0, 0.2, 0), S(0.022, f, -0.045, 0.25, 0), S(0.022, f, 0.045, 0.25, 0), S(0.025, mat(shadeHex(c, 0.3), { rough: 1 }), 0, 0.19, 0.05), S(0.007, mat('#111', { rough: 0.3 }), -0.02, 0.215, 0.05), S(0.007, mat('#111', { rough: 0.3 }), 0.02, 0.215, 0.05), S(0.008, mat('#111'), 0, 0.2, 0.072));
  for (const sx of [-1, 1]) g.add(S(0.032, f, sx * 0.08, 0.1, 0.02), S(0.035, f, sx * 0.05, 0.025, 0.04));
  return g;
};

ITEMS.boxedfig = (p, rng) => {
  const c = p.c || rng.pick(['#c0392b', '#2e86de', '#e67e22', '#8e44ad']);
  const card = mat(c, { rough: 0.5 });
  const g = G(B(0.16, 0.24, 0.05, card), B(0.12, 0.15, 0.03, mat('#ffffff', { rough: 0.05, transparent: true, opacity: 0.3 }), 0, 0.03, 0.035));
  const fig = G(B(0.03, 0.06, 0.02, mat(rng.pick(PAL)), 0, 0.07, 0.03), S(0.014, mat('#e8c8a8'), 0, 0.145, 0.03), B(0.012, 0.05, 0.012, mat('#333'), -0.01, 0.04, 0.03), B(0.012, 0.05, 0.012, mat('#333'), 0.01, 0.04, 0.03));
  const head = texPlane(0.15, 0.05, signTex(p.title || rng.pick(['COSMO CREW', 'MEGA KNIGHTS', 'STREET RAIDERS', 'BEAST LORDS']), { bg: '#111', fg: '#ffd23f', font: 'Impact, sans-serif', w: 256, h: 80, size: 44 }), 0.5);
  head.position.set(0, 0.205, 0.026);
  g.add(fig, head);
  return g;
};

ITEMS.robot = () => {
  const tin = mat('#b8bcc2', { rough: 0.25, metal: 0.85 });
  const red = mat('#c0392b', { rough: 0.3, metal: 0.4 });
  const g = G(B(0.03, 0.06, 0.04, red, -0.025, 0, 0), B(0.03, 0.06, 0.04, red, 0.025, 0, 0), B(0.1, 0.1, 0.06, tin, 0, 0.06, 0), B(0.07, 0.06, 0.06, tin, 0, 0.165, 0), rod([0, 0.225, 0], [0, 0.26, 0], 0.003, tin), S(0.007, red, 0, 0.262, 0));
  g.add(S(0.01, mat('#ffd23f', { emissive: '#664400' }), -0.017, 0.2, 0.031), S(0.01, mat('#ffd23f', { emissive: '#664400' }), 0.017, 0.2, 0.031), B(0.02, 0.07, 0.025, tin, -0.065, 0.08, 0), B(0.02, 0.07, 0.025, tin, 0.065, 0.08, 0));
  for (let i = 0; i < 3; i++) g.add(S(0.006, mat(['#e63946', '#2ecc71', '#3498db'][i]), -0.02 + i * 0.02, 0.1, 0.031));
  return g;
};

ITEMS.train = (p, rng) => {
  const c = p.c || rng.pick(['#1a1a1a', '#1f4a2a', '#7a1f1f']);
  const m = mat(c, { rough: 0.3, metal: 0.4 });
  const g = G(at(Cc(0.035, 0.035, 0.16, m, 0, 0, 0, 16), -0.03, 0.06, 0, 0, 0, Math.PI / 2), B(0.08, 0.1, 0.08, m, 0.08, 0.025, 0), B(0.1, 0.012, 0.09, mat('#c9a043', { metal: 0.8, rough: 0.3 }), 0.08, 0.125, 0), C(0.012, 0.018, 0.05, m, -0.08, 0.09, 0));
  for (const x of [-0.08, -0.02, 0.04, 0.1]) for (const z of [-0.04, 0.04]) g.add(at(Cc(0.022, 0.022, 0.01, mat('#888', { metal: 0.8, rough: 0.3 }), 0, 0, 0, 14), x, 0.022, z, Math.PI / 2, 0, 0));
  g.add(B(0.25, 0.012, 0.06, m, 0.01, 0.025, 0));
  return g;
};

ITEMS.lunchbox = (p, rng) => {
  const tex = coverTex(p.seed || 7, 'game', p.title || rng.pick(['SPACE PATROL', 'COWPOKES', 'ROBO PALS']));
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.09), [mat('#c0392b', { metal: 0.4, rough: 0.3 }), mat('#c0392b', { metal: 0.4, rough: 0.3 }), mat('#c0392b', { metal: 0.4, rough: 0.3 }), mat('#c0392b'), mat('#ffffff', { map: tex, rough: 0.3, metal: 0.2 }), mat('#ffffff', { map: tex, rough: 0.3, metal: 0.2 })]);
  own(body.geometry);
  body.position.y = 0.075;
  body.castShadow = true;
  return G(body, rod([-0.04, 0.15, 0], [-0.04, 0.18, 0], 0.005, blackPlastic), rod([0.04, 0.15, 0], [0.04, 0.18, 0], 0.005, blackPlastic), rod([-0.04, 0.18, 0], [0.04, 0.18, 0], 0.008, blackPlastic));
};

ITEMS.trophy = (p) => {
  const m = p.silver ? silver : gold;
  const cup = lathe([[0, 0], [0.02, 0], [0.012, 0.03], [0.01, 0.07], [0.05, 0.1], [0.065, 0.17], [0.06, 0.17], [0, 0.11]], m, 22);
  cup.position.y = 0.05;
  const g = G(B(0.12, 0.05, 0.12, mat('#2a1f18', { rough: 0.4 })), cup, at(T(0.03, 0.006, m, 0, 0, 0, Math.PI, 6, 12), -0.065, 0.18, 0, 0, 0, Math.PI / 2), at(T(0.03, 0.006, m, 0, 0, 0, Math.PI, 6, 12), 0.065, 0.18, 0, 0, 0, -Math.PI / 2), B(0.06, 0.02, 0.002, brass, 0, 0.015, 0.061));
  return g;
};

ITEMS.ball = (p) => {
  const kind = p.kind || 'baseball';
  if (kind === 'football') {
    const f = S(0.09, mat('#ffffff', { map: ballTex('football'), rough: 0.6 }), 0, 0.06, 0);
    f.scale.set(1.6, 1, 1);
    return G(f);
  }
  const r = kind === 'basketball' ? 0.12 : kind === 'bowling' ? 0.11 : 0.037;
  const m = kind === 'bowling' ? mat(p.c || '#1d3557', { rough: 0.1, metal: 0.2 }) : mat('#ffffff', { map: ballTex(kind), rough: 0.6 });
  const g = G(S(r, m, 0, r, 0, 24, 16));
  if (p.signed) g.add(at(B(0.04, 0.001, 0.008, mat('#1a3aaa')), 0, r * 1.6, r * 0.7, -0.8, 0, 0.3));
  if (kind === 'bowling') g.add(S(0.012, mat('#111'), 0.02, r * 1.85, 0.03), S(0.012, mat('#111'), -0.02, r * 1.85, 0.03), S(0.014, mat('#111'), 0, r * 1.8, -0.03));
  return g;
};

ITEMS.bat = () => {
  const b = lathe([[0, 0], [0.018, 0], [0.016, 0.02], [0.013, 0.03], [0.015, 0.25], [0.028, 0.6], [0.033, 0.8], [0.03, 0.84], [0, 0.85]], mat('#c99a5a', { rough: 0.4 }), 16);
  b.rotation.z = Math.PI / 2;
  b.position.set(0.42, 0.033, 0);
  return G(b);
};

ITEMS.glove = (p) => {
  const lea = mat(p.c || '#8a4a1f', { rough: 0.6 });
  const palm = S(0.1, lea, 0, 0.05, 0);
  palm.scale.set(1, 0.4, 1.2);
  const g = G(palm);
  for (let i = 0; i < 4; i++) g.add(at(Cap(0.022, 0.1, lea), -0.06 + i * 0.04, 0.06, -0.13, Math.PI / 2 - 0.2, 0, 0));
  g.add(at(Cap(0.024, 0.08, lea), 0.11, 0.05, -0.02, Math.PI / 2, 0, 0.8));
  return g;
};

ITEMS.helmet = (p, rng) => {
  const c = p.c || rng.pick(['#7a1f1f', '#1f3a7a', '#e6a817', '#2a5a2a', '#f4f1ea']);
  const shell = S(0.13, mat(c, { rough: 0.15, metal: 0.1 }), 0, 0.13, 0, 24, 16);
  shell.scale.set(0.9, 0.95, 1.05);
  const g = G(shell, B(0.03, 0.01, 0.26, mat('#f4f1ea', { rough: 0.2 }), 0, 0.25, 0));
  const fm = mat('#c9c9c9', { rough: 0.4, metal: 0.6 });
  g.add(rod([-0.1, 0.08, 0.1], [0.1, 0.08, 0.1], 0.008, fm), rod([-0.1, 0.04, 0.09], [0.1, 0.04, 0.09], 0.008, fm), rod([0, 0.02, 0.1], [0, 0.1, 0.11], 0.008, fm));
  return g;
};

ITEMS.jersey = (p, rng) => {
  const c = p.c || rng.pick(['#7a1f1f', '#1f3a7a', '#1f5a2f', '#e6a817', '#4a1f6a']);
  const num = p.num || String(rng.int(1, 99));
  const tex = signTex(num, { bg: c, fg: p.c2 || '#f4f1ea', font: '"Saira Stencil One", Impact, sans-serif', w: 256, h: 256, size: 150, key: 'jersey' });
  const outline = [[-0.16, 0], [0.16, 0], [0.16, 0.3], [0.27, 0.24], [0.33, 0.33], [0.16, 0.45], [0.06, 0.45], [0, 0.41], [-0.06, 0.45], [-0.16, 0.45], [-0.33, 0.33], [-0.27, 0.24], [-0.16, 0.3]];
  const body = extrude(outline, 0.012, mat(c, { rough: 0.9 }), 0.003);
  body.rotation.x = -Math.PI / 2;
  const front = texPlane(0.2, 0.2, tex, 0.9);
  front.rotation.x = -Math.PI / 2;
  front.position.set(0, 0.0095, -0.18);
  const g = G(body, front);
  g.position.z = 0.22;
  return G(g);
};

ITEMS.sneakers = (p, rng) => {
  const c = p.c || rng.pick(['#f4f1ea', '#c0392b', '#1d1d1d', '#2e86de']);
  const c2 = p.c2 || rng.pick(['#1d1d1d', '#e67e22', '#f4f1ea', '#27ae60']);
  const shoe = (x) => {
    const s = G(at(RB(0.1, 0.03, 0.28, 0.012, mat('#f0ece2', { rough: 0.7 })), x, 0, 0), at(RB(0.095, 0.07, 0.24, 0.03, mat(c, { rough: 0.6 })), x, 0.03, 0.015), B(0.03, 0.035, 0.12, mat(c2, { rough: 0.6 }), x + 0.035, 0.035, 0.01), B(0.06, 0.005, 0.08, mat('#fff'), x, 0.1, 0.05));
    s.children[0].rotation.y = Math.PI / 2;
    s.children[1].rotation.y = Math.PI / 2;
    return s;
  };
  return G(shoe(-0.06), shoe(0.06));
};

ITEMS.cap = (p, rng) => {
  const c = p.c || rng.pick(['#1f3a7a', '#7a1f1f', '#1d1d1d', '#2a5a2a']);
  const m = mat(c, { rough: 0.85 });
  const crown = S(0.09, m, 0, 0, 0, 20, 10);
  crown.scale.set(1, 0.7, 1.05);
  const g = G(crown, at(Cc(0.08, 0.08, 0.008, m, 0, 0, 0, 20), 0, 0.004, 0.1), S(0.012, m, 0, 0.065, 0));
  g.children[1].scale.set(1, 1, 0.75);
  return G(g).translateY(0.0);
};

ITEMS.clothes = (p, rng) => {
  const g = G();
  let y = 0;
  for (let i = 0; i < (p.n || 4); i++) {
    const h = rng.range(0.03, 0.05);
    const b = RB(0.32, h, 0.26, 0.015, p.c ? mat(p.c, { rough: 0.9 }) : mat('#ffffff', { map: fabric(rng.pick(['#4a5a7a', '#7a2a2a', '#d8d0c0', '#2a2a2a', '#5a7a4a', '#c9a04a']), { pattern: rng.pick(['plain', 'plain', 'plaid', 'stripe']) }), rough: 1 }));
    b.position.set(rng.range(-0.015, 0.015), y, rng.range(-0.015, 0.015));
    b.rotation.y = rng.range(-0.08, 0.08);
    g.add(b);
    y += h;
  }
  return g;
};

ITEMS.quilt = (p) => {
  const m = mat('#ffffff', { map: fabric('#ffffff', { pattern: 'quilt', key: String(p.seed) }), rough: 1 });
  const g = G();
  for (let i = 0; i < 3; i++) g.add(at(RB(0.42, 0.05, 0.34, 0.02, m), 0, i * 0.05, 0));
  return g;
};

ITEMS.ornaments = (p, rng) => {
  const g = G(B(0.3, 0.08, 0.22, mat('#e9e3d6', { rough: 0.9 })));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) g.add(S(0.04, mat(rng.pick(['#c0392b', '#d4a017', '#27ae60', '#2e86de', '#e8e8e8']), { rough: 0.15, metal: 0.6 }), -0.09 + i * 0.09, 0.1, -0.05 + j * 0.1, 14, 10));
  return g;
};

ITEMS.pot = (p, rng) => {
  const m = p.c ? mat(p.c, { rough: 0.3 }) : mat('#a8aaad', { rough: 0.3, metal: 0.85 });
  const g = G(C(0.11, 0.1, 0.13, m, 0, 0, 0, 20), Cc(0.115, 0.115, 0.01, m, 0, 0.135, 0, 20), S(0.012, blackPlastic, 0, 0.145, 0));
  for (const sx of [-1, 1]) g.add(B(0.04, 0.015, 0.025, blackPlastic, sx * 0.13, 0.1, 0));
  return g;
};

ITEMS.mixer = (p, rng) => {
  const c = p.c || rng.pick(['#7a9a3a', '#e8c040', '#c0392b', '#e8e2d6', '#4a8a9a']);
  const m = mat(c, { rough: 0.25 });
  const g = G(RB(0.22, 0.04, 0.3, 0.03, m), B(0.07, 0.26, 0.08, m, 0, 0.04, -0.1), at(Cap(0.07, 0.16, m), 0, 0.33, 0.0, Math.PI / 2, 0, 0), C(0.08, 0.06, 0.14, chrome, 0, 0.04, 0.06, 20));
  return g;
};

ITEMS.toaster = (p, rng) => {
  const g = G(RB(0.26, 0.18, 0.15, 0.04, mat(p.c || '#d0d4d8', { rough: 0.2, metal: 0.85 })), B(0.15, 0.003, 0.02, mat('#111'), 0, 0.18, -0.03), B(0.15, 0.003, 0.02, mat('#111'), 0, 0.18, 0.03), B(0.02, 0.015, 0.03, blackPlastic, 0.14, 0.12, 0));
  return g;
};

ITEMS.drill = (p, rng) => {
  const c = p.c || rng.pick(['#e6a817', '#c0392b', '#2e86de', '#2a7a4a']);
  const m = mat(c, { rough: 0.45 });
  const g = G(at(RB(0.2, 0.07, 0.06, 0.03, m), 0, 0.15, 0), at(RB(0.05, 0.13, 0.05, 0.02, mat('#2a2a2a', { rough: 0.6 })), -0.03, 0.03, 0, 0, 0, 0.2), B(0.08, 0.04, 0.07, mat('#2a2a2a'), -0.04, 0, 0), at(Cc(0.012, 0.018, 0.05, chrome, 0, 0, 0, 10), 0.125, 0.185, 0, 0, 0, -Math.PI / 2), rod([0.15, 0.185, 0], [0.21, 0.185, 0], 0.004, chrome));
  return g;
};

ITEMS.wrenches = () => {
  const g = G(B(0.42, 0.04, 0.2, mat('#2a2a2a', { rough: 0.6 })));
  for (let i = 0; i < 7; i++) {
    const s = 0.24 + i * 0.012;
    g.add(B(0.016, 0.01, s, chrome, -0.17 + i * 0.055, 0.04, 0), B(0.03, 0.012, 0.03, chrome, -0.17 + i * 0.055, 0.04, s / 2));
  }
  return g;
};

ITEMS.toolbox = (p, rng) => {
  const c = p.c || rng.pick(['#b3261e', '#2a2a2a', '#2e5a9a']);
  const g = G(B(0.45, 0.2, 0.2, mat(c, { rough: 0.35, metal: 0.3 })), B(0.46, 0.03, 0.21, mat(shadeHex(c, -0.2), { rough: 0.35, metal: 0.3 }), 0, 0.2, 0), rod([-0.12, 0.23, 0], [-0.12, 0.28, 0], 0.008, chrome), rod([0.12, 0.23, 0], [0.12, 0.28, 0], 0.008, chrome), rod([-0.12, 0.28, 0], [0.12, 0.28, 0], 0.012, blackPlastic));
  return g;
};

ITEMS.chainsaw = () => {
  const o = mat('#e8701a', { rough: 0.4 });
  const g = G(RB(0.3, 0.18, 0.14, 0.04, o), B(0.45, 0.012, 0.08, chrome, 0.35, 0.05, 0), rod([-0.1, 0.2, 0], [0.08, 0.22, 0], 0.014, blackPlastic));
  return g;
};

ITEMS.laptop = (p) => {
  const m = mat(p.c || '#3a3c40', { rough: 0.35, metal: 0.5 });
  const g = G(B(0.33, 0.02, 0.23, m), B(0.29, 0.002, 0.1, mat('#1a1a1a'), 0, 0.02, -0.03));
  const lid = G(B(0.33, 0.012, 0.23, m, 0, 0, -0.115));
  const scr = texPlane(0.3, 0.2, screenTex('#18222a'), 0.2);
  scr.rotation.x = Math.PI / 2;
  scr.position.set(0, -0.001, -0.115);
  lid.add(scr);
  lid.position.set(0, 0.02, -0.115);
  lid.rotation.x = -1.85;
  g.add(lid);
  g.position.z = 0.06;
  return G(g);
};

ITEMS.rotary = (p, rng) => {
  const c = p.c || rng.pick(['#1a1a1a', '#c0392b', '#e8d8b8', '#4a7a5a']);
  const m = mat(c, { rough: 0.2 });
  const body = S(0.11, m, 0, 0.03, 0, 20, 10);
  body.scale.set(1, 0.55, 1.1);
  const g = G(body, at(Cc(0.05, 0.05, 0.01, mat('#f4f1ea', { rough: 0.3 }), 0, 0, 0, 20), 0, 0.08, 0.04, -0.5, 0, 0), at(Cap(0.025, 0.17, m), 0, 0.11, -0.02, 0, 0, Math.PI / 2));
  return g;
};

ITEMS.brickphone = () => G(B(0.05, 0.03, 0.22, blackPlastic), B(0.008, 0.008, 0.06, blackPlastic, 0.015, 0.03, -0.1), B(0.03, 0.002, 0.05, mat('#7a9a6a', { emissive: '#223322' }), 0, 0.03, -0.05));

ITEMS.boardgame = (p, rng) => {
  const tex = coverTex(p.seed || 9, 'game', p.title || rng.pick(['FORTUNE ROW', 'CASTLES', 'MIDNIGHT HEIST', 'ACRES']));
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.26), [mat('#e8e2d6'), mat('#e8e2d6'), mat('#ffffff', { map: tex, rough: 0.6 }), mat('#e8e2d6'), mat('#e8e2d6'), mat('#e8e2d6')]);
  own(body.geometry);
  body.position.y = 0.03;
  body.castShadow = true;
  return G(body);
};

ITEMS.radio = (p, rng) => {
  const wm = mat('#ffffff', { map: wood('#7a4a22', { planks: 2, key: 'rad' }), rough: 0.35 });
  const g = G(RB(0.32, 0.2, 0.16, 0.06, wm));
  const gr = texPlane(0.15, 0.12, grilleTex(), 0.8);
  gr.position.set(-0.06, 0.1, 0.081);
  g.add(gr, at(Cc(0.03, 0.03, 0.01, mat('#f4e8c8', { emissive: '#443311' }), 0, 0, 0, 16), 0.08, 0.12, 0.082, Math.PI / 2, 0, 0), at(Cc(0.015, 0.015, 0.02, brass, 0, 0, 0, 10), 0.06, 0.05, 0.085, Math.PI / 2, 0, 0), at(Cc(0.015, 0.015, 0.02, brass, 0, 0, 0, 10), 0.11, 0.05, 0.085, Math.PI / 2, 0, 0));
  return g;
};

ITEMS.alarmclock = (p, rng) => {
  const c = p.c || rng.pick(['#c0392b', '#2e86de', '#d0d4d8', '#2a7a4a']);
  const m = mat(c, { rough: 0.3, metal: 0.4 });
  const g = G(at(Cc(0.06, 0.06, 0.04, m, 0, 0, 0, 20), 0, 0.075, 0, Math.PI / 2, 0, 0), at(Cc(0.052, 0.052, 0.002, mat('#f2efe6', { map: clockFace() }), 0, 0, 0, 20), 0, 0.075, 0.021, Math.PI / 2, 0, 0), S(0.025, m, -0.04, 0.135, 0), S(0.025, m, 0.04, 0.135, 0), rod([-0.04, 0.02, 0], [-0.05, 0, 0], 0.005, m), rod([0.04, 0.02, 0], [0.05, 0, 0], 0.005, m));
  return g;
};

ITEMS.binoculars = () => {
  const m = mat('#1d1d1d', { rough: 0.6 });
  const g = G(at(Cc(0.03, 0.035, 0.14, m, 0, 0, 0, 14), -0.04, 0.035, 0, Math.PI / 2, 0, 0), at(Cc(0.03, 0.035, 0.14, m, 0, 0, 0, 14), 0.04, 0.035, 0, Math.PI / 2, 0, 0), B(0.05, 0.02, 0.03, m, 0, 0.04, -0.02));
  return g;
};

ITEMS.globe = () => {
  const g = G(Cc(0.07, 0.08, 0.02, mat('#3a2418', { rough: 0.4 }), 0, 0.01, 0), rod([0, 0.02, 0], [0, 0.1, 0], 0.01, brass), S(0.13, mat('#ffffff', { map: ballTex('globe'), rough: 0.4 }), 0, 0.24, 0, 24, 16), at(T(0.14, 0.006, brass, 0, 0, 0, Math.PI, 6, 24), 0, 0.24, 0, 0, Math.PI / 2, 0.4));
  return g;
};

ITEMS.letters = () => {
  const g = G();
  for (let i = 0; i < 6; i++) g.add(B(0.16, 0.006, 0.1, mat(i % 2 ? '#efe4cc' : '#e6dcc4', { rough: 0.95 }), (i % 3) * 0.005, i * 0.006, 0));
  g.add(B(0.004, 0.04, 0.104, mat('#8a2a2a'), 0, 0, 0), B(0.164, 0.04, 0.004, mat('#8a2a2a'), 0, 0, 0));
  return g;
};

ITEMS.photoalbum = (p) => {
  const g = ITEMS.book({ c: p.c || '#4a2a1a', d: 0.06, gilt: true }, new RNG(1));
  return g;
};

ITEMS.medal = (p, rng) => {
  const rib = mat('#ffffff', { map: stripesTex([p.c || '#7a1f1f', '#f4f1ea', '#1f3a7a'], 6), rough: 0.9 });
  const g = G(B(0.04, 0.004, 0.06, rib, 0, 0, -0.02), at(Cc(0.022, 0.022, 0.004, p.silver ? silver : gold, 0, 0, 0, 16), 0, 0.003, 0.03));
  return g;
};

ITEMS.knife = () => G(at(RB(0.1, 0.02, 0.015, 0.008, mat('#7a3a1f', { rough: 0.4 })), 0, 0, 0), B(0.008, 0.004, 0.012, chrome, -0.05, 0.006, 0), B(0.07, 0.004, 0.012, chrome, 0.08, 0.008, 0));

ITEMS.guitar = (p, rng) => {
  const elec = p.electric;
  const c = p.c || rng.pick(elec ? ['#b3261e', '#1d1d1d', '#e8d8b0', '#2e86de', '#d4a017'] : ['#c99a5a', '#8a5a2a', '#3a2418']);
  const sh = new THREE.Shape();
  if (elec) {
    sh.moveTo(-0.16, 0);
    sh.bezierCurveTo(-0.2, 0.15, -0.08, 0.22, -0.13, 0.32);
    sh.bezierCurveTo(-0.16, 0.42, -0.06, 0.46, 0, 0.36);
    sh.bezierCurveTo(0.05, 0.46, 0.17, 0.4, 0.12, 0.3);
    sh.bezierCurveTo(0.1, 0.2, 0.2, 0.15, 0.16, 0);
    sh.bezierCurveTo(0.12, -0.08, -0.12, -0.08, -0.16, 0);
  } else {
    sh.absarc(0, 0.12, 0.19, Math.PI * 0.65, Math.PI * 2.35, false);
    sh.absarc(0, 0.42, 0.14, Math.PI * 1.75, Math.PI * 1.25 + Math.PI * 2, false);
  }
  const body = shapeExtrude(sh, elec ? 0.04 : 0.1, mat(c, { rough: 0.2, metal: 0.05 }), elec ? 'gE' : 'gA', 0.006);
  body.rotation.x = -Math.PI / 2;
  body.position.y = elec ? 0.025 : 0.055;
  const neckLen = 0.48;
  const g = G(body, B(0.05, 0.02, neckLen, mat('#4a2a14', { rough: 0.5 }), 0, elec ? 0.04 : 0.1, -(elec ? 0.3 : 0.52) - neckLen / 2 + 0.05), B(0.08, 0.018, 0.17, mat(elec ? c : '#3a2418', { rough: 0.4 }), 0, elec ? 0.04 : 0.1, -(elec ? 0.3 : 0.52) - neckLen - 0.03));
  if (!elec) g.add(at(Cc(0.045, 0.045, 0.002, mat('#140c06'), 0, 0, 0, 20), 0, 0.111, -0.26));
  else g.add(B(0.1, 0.004, 0.03, chrome, 0, 0.05, -0.13), B(0.1, 0.004, 0.03, chrome, 0, 0.05, -0.2), B(0.06, 0.005, 0.16, mat('#f4f1ea', { rough: 0.3 }), 0.06, 0.047, -0.1));
  for (let i = 0; i < 6; i++) g.add(rod([-0.015 + i * 0.006, (elec ? 0.052 : 0.112), -0.08], [-0.015 + i * 0.006, (elec ? 0.052 : 0.112), -(elec ? 0.3 : 0.52) - neckLen + 0.05], 0.0008, chrome, 4));
  g.position.z = 0.3;
  return G(g);
};

ITEMS.ukulele = (p, rng) => {
  const g = ITEMS.guitar({ ...p, electric: false, c: p.c || '#d9a86a' }, rng);
  g.scale.setScalar(0.55);
  return g;
};

ITEMS.violin = () => {
  const g = ITEMS.guitar({ electric: false, c: '#8a3a14' }, new RNG(2));
  g.scale.set(0.5, 0.6, 0.55);
  return g;
};

ITEMS.trumpet = () => {
  const b = brass;
  const bell = lathe([[0.008, 0], [0.012, 0.15], [0.03, 0.22], [0.06, 0.26], [0.058, 0.262], [0.01, 0.2]], b, 20);
  bell.rotation.z = -Math.PI / 2;
  bell.position.set(0.1, 0.07, 0);
  const g = G(bell, rod([-0.25, 0.07, 0], [0.1, 0.07, 0], 0.008, b), rod([-0.2, 0.03, 0], [0.05, 0.03, 0], 0.008, b), C(0.01, 0.01, 0.08, b, -0.05, 0.03, 0), C(0.01, 0.01, 0.08, b, -0.01, 0.03, 0), C(0.01, 0.01, 0.08, b, 0.03, 0.03, 0), S(0.012, mat('#f4f1ea', { rough: 0.3 }), -0.05, 0.12, 0), S(0.012, mat('#f4f1ea', { rough: 0.3 }), -0.01, 0.12, 0), S(0.012, mat('#f4f1ea', { rough: 0.3 }), 0.03, 0.12, 0));
  return g;
};

ITEMS.turntable = (p, rng) => {
  const g = G(B(0.44, 0.09, 0.36, mat('#ffffff', { map: wood('#6b4a2a', { planks: 1, key: 'tt' }), rough: 0.4 })), Cc(0.15, 0.15, 0.015, mat('#2a2a2a', { rough: 0.5, metal: 0.4 }), -0.04, 0.1, 0, 32), Cc(0.145, 0.145, 0.002, mat('#111', { rough: 0.2 }), -0.04, 0.108, 0, 32), Cc(0.05, 0.05, 0.003, mat(rng.pick(PAL)), -0.04, 0.11, 0, 16));
  g.add(rod([0.17, 0.12, -0.12], [0.06, 0.12, 0.08], 0.006, chrome), Cc(0.02, 0.02, 0.03, chrome, 0.17, 0.105, -0.12));
  return g;
};

ITEMS.headphones = () => {
  const m = mat('#1d1d1d', { rough: 0.5 });
  const band = at(T(0.09, 0.01, m, 0, 0, 0, Math.PI, 8, 20), 0, 0.03, 0, -Math.PI / 2, 0, 0);
  return G(band, at(Cc(0.045, 0.045, 0.03, m, 0, 0, 0, 16), -0.09, 0.03, 0, 0, 0, Math.PI / 2), at(Cc(0.045, 0.045, 0.03, m, 0, 0, 0, 16), 0.09, 0.03, 0, 0, 0, Math.PI / 2));
};

ITEMS.perfume = (p, rng) => {
  const c = p.c || rng.pick(['#e8a8c8', '#c8a8e8', '#f4d8a0', '#a8e0e8']);
  const bottle = RB(0.08, 0.09, 0.04, 0.02, mat(c, { rough: 0.05, metal: 0.1, transparent: true, opacity: 0.75 }));
  return G(bottle, C(0.015, 0.015, 0.03, gold, 0, 0.09, 0, 12), S(0.018, gold, 0, 0.13, 0, 12, 8));
};

ITEMS.handbag = (p, rng) => {
  const c = p.c || rng.pick(['#6b2a1f', '#1d1d1d', '#c9a87a', '#7a1f3a']);
  const m = mat(c, { rough: 0.45 });
  const body = extrude([[-0.15, 0], [0.15, 0], [0.12, 0.18], [-0.12, 0.18]], 0.1, m, 0.01);
  const g = G(body, at(T(0.07, 0.008, m, 0, 0, 0, Math.PI, 8, 16), 0, 0.18, 0), B(0.04, 0.02, 0.005, gold, 0, 0.13, 0.056));
  return g;
};

ITEMS.meteorite = (p) => {
  const geo = new THREE.IcosahedronGeometry(0.07, 2);
  const pos = geo.attributes.position;
  const r = new RNG(p.seed || 5);
  for (let i = 0; i < pos.count; i++) {
    const k = 1 + Math.sin(pos.getX(i) * 60) * 0.06 + Math.cos(pos.getZ(i) * 50 + pos.getY(i) * 40) * 0.08 + r.range(-0.03, 0.03);
    pos.setXYZ(i, pos.getX(i) * k * 1.2, pos.getY(i) * k * 0.9, pos.getZ(i) * k);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(own(geo), mat('#3a3633', { rough: 0.55, metal: 0.6, flat: true }));
  m.position.y = 0.065;
  m.castShadow = true;
  return G(m);
};

ITEMS.fossil = () => {
  const tooth = lathe([[0, 0], [0.03, 0], [0.028, 0.03], [0.018, 0.08], [0.006, 0.12], [0, 0.125]], mat('#4a3a2a', { rough: 0.6 }), 12);
  tooth.scale.set(1, 1, 0.6);
  tooth.rotation.z = -0.3;
  return G(tooth, B(0.12, 0.02, 0.08, mat('#2a1f18', { rough: 0.5 }), 0, -0.02, 0));
};

ITEMS.sword = (p) => {
  const g = G(B(0.7, 0.006, 0.03, mat('#e0e4e8', { rough: 0.15, metal: 1 }), 0.25, 0.02, 0), B(0.02, 0.03, 0.08, brass, -0.11, 0.008, 0), B(0.22, 0.03, 0.03, mat(p.c || '#1d1d1d', { rough: 0.7 }), -0.23, 0.008, 0));
  return g;
};

ITEMS.egg = () => {
  const e = S(0.06, mat('#2e5c9a', { rough: 0.15, metal: 0.5 }), 0, 0.085, 0, 24, 16);
  e.scale.set(1, 1.3, 1);
  const g = G(e, Cc(0.035, 0.045, 0.02, gold, 0, 0.01, 0, 16));
  for (let i = 0; i < 3; i++) g.add(at(T(0.06 - i * 0.012, 0.004, gold), 0, 0.06 + i * 0.03, 0, Math.PI / 2, 0, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.add(S(0.006, mat('#e8f4ff', { rough: 0.05, metal: 0.3 }), Math.cos(a) * 0.061, 0.09, Math.sin(a) * 0.061, 8, 6));
  }
  return g;
};

ITEMS.gem = (p, rng) => {
  const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.035, 0), mat(p.c || rng.pick(['#e8f4ff', '#c0392b', '#2e86de', '#27ae60']), { rough: 0.02, metal: 0.25, flat: true }));
  m.scale.set(1, 0.75, 1);
  m.position.y = 0.03;
  return G(m);
};

ITEMS.snowglobe = (p, rng) => {
  const g = G(Cc(0.05, 0.055, 0.04, mat('#3a2418', { rough: 0.4 }), 0, 0.02, 0, 20));
  const gl = S(0.055, glass, 0, 0.09, 0, 20, 14);
  gl.castShadow = false;
  g.add(C(0.001, 0.025, 0.05, mat('#2e5b3a'), 0, 0.05, 0, 8), gl);
  return g;
};

ITEMS.lavalamp = (p, rng) => {
  const c = p.c || rng.pick(['#ff5a36', '#c13bd1', '#3bd1a0', '#f2c14e']);
  const body = lathe([[0, 0], [0.06, 0], [0.025, 0.1], [0.045, 0.22], [0.03, 0.32], [0, 0.32]], chrome, 20);
  const glassL = lathe([[0.025, 0.1], [0.045, 0.22], [0.028, 0.3]], mat(c, { emissive: c, ei: 0.6, rough: 0.1, transparent: true, opacity: 0.85 }), 20);
  const g = G(body, glassL, S(0.018, mat(shadeHex(c, 0.3), { emissive: c, ei: 1 }), 0, 0.17, 0), S(0.013, mat(shadeHex(c, 0.3), { emissive: c, ei: 1 }), 0.005, 0.24, 0));
  return g;
};

ITEMS.mug = (p, rng) => G(C(0.04, 0.04, 0.1, mat(p.c || rng.pick(PAL), { rough: 0.2 }), 0, 0, 0, 16), at(T(0.03, 0.007, mat(p.c || '#f4f1ea', { rough: 0.2 })), 0.045, 0.05, 0));

ITEMS.doll = (p, rng) => {
  const skin = mat('#f2e0cc', { rough: 0.15 });
  const dress = mat(p.c || rng.pick(['#7a2a4a', '#2a4a7a', '#e8d8c8']), { rough: 0.9 });
  const g = G(C(0.03, 0.08, 0.16, dress, 0, 0, 0, 16), S(0.045, skin, 0, 0.21, 0), S(0.048, mat(rng.pick(['#e8c060', '#5a3a1a', '#1a1a1a']), { rough: 0.8 }), 0, 0.225, -0.01), S(0.007, mat('#2e5c9a'), -0.015, 0.215, 0.04), S(0.007, mat('#2e5c9a'), 0.015, 0.215, 0.04), at(Cap(0.012, 0.07, skin), -0.05, 0.12, 0, 0, 0, 0.3), at(Cap(0.012, 0.07, skin), 0.05, 0.12, 0, 0, 0, -0.3));
  return g;
};

ITEMS.skates = (p, rng) => {
  const c = p.c || rng.pick(['#f4f1ea', '#e8a8c8', '#1d1d1d']);
  const skate = (x) => G(B(0.08, 0.14, 0.12, mat(c, { rough: 0.5 }), x, 0.05, -0.03), B(0.08, 0.06, 0.24, mat(c, { rough: 0.5 }), x, 0.05, 0), B(0.06, 0.015, 0.22, chrome, x, 0.03, 0), ...[-0.08, 0.08].flatMap((z) => [at(Cc(0.025, 0.025, 0.03, mat(rng.pick(['#e63946', '#f1c40f', '#2ecc71'])), 0, 0, 0, 12), x - 0.025, 0.025, z, 0, 0, Math.PI / 2), at(Cc(0.025, 0.025, 0.03, mat('#f1c40f'), 0, 0, 0, 12), x + 0.025, 0.025, z, 0, 0, Math.PI / 2)]));
  return G(skate(-0.06), skate(0.06));
};

ITEMS.skateboard = (p, rng) => {
  const deck = RB(0.8, 0.015, 0.2, 0.004, mat(p.c || rng.pick(PAL), { rough: 0.5 }));
  deck.scale.set(1, 1, 1);
  const g = G(at(RB(0.2, 0.8, 0.015, 0.1, mat(p.c || rng.pick(PAL), { rough: 0.5 })), 0, 0.06, 0.4, -Math.PI / 2, 0, 0));
  for (const z of [-0.26, 0.26]) {
    g.add(B(0.16, 0.02, 0.04, chrome, 0, 0.035, z));
    for (const x of [-0.08, 0.08]) g.add(at(Cc(0.026, 0.026, 0.03, mat('#f4f1ea', { rough: 0.4 }), 0, 0, 0, 14), x, 0.026, z, 0, 0, Math.PI / 2));
  }
  return g;
};

ITEMS.racket = () => {
  const m = mat('#e8e2d6', { rough: 0.4 });
  const head = at(T(0.12, 0.01, m, 0, 0, 0, Math.PI * 2, 8, 28), 0, 0.012, -0.12, Math.PI / 2, 0, 0);
  head.scale.set(0.8, 1, 1);
  const strings = at(Cc(0.115, 0.115, 0.002, mat('#ffffff', { map: grilleTex(), rough: 0.9, transparent: true, opacity: 0.6 }), 0, 0, 0, 24), 0, 0.012, -0.12);
  strings.scale.set(0.8, 1, 1);
  return G(head, strings, rod([0, 0.012, 0], [0, 0.012, 0.26], 0.014, mat('#2a2a2a', { rough: 0.8 })));
};

ITEMS.fishingrod = () => G(rod([0, 0.02, 0.6], [0, 0.04, -0.9], 0.006, mat('#2a3a5a', { rough: 0.3 })), at(Cc(0.03, 0.03, 0.03, chrome, 0, 0, 0, 14), 0, 0.03, 0.4, 0, 0, Math.PI / 2), rod([0, 0.02, 0.4], [0, 0.02, 0.6], 0.012, mat('#c9a87a', { rough: 0.8 })));

ITEMS.tacklebox = (p) => {
  const c = p.c || '#3a7a4a';
  return G(B(0.36, 0.16, 0.2, mat(c, { rough: 0.35 })), B(0.37, 0.03, 0.21, mat(shadeHex(c, -0.2), { rough: 0.35 }), 0, 0.16, 0), B(0.06, 0.03, 0.02, chrome, 0, 0.14, 0.105));
};

ITEMS.lantern = (p) => {
  const m = mat(p.c || '#2a5a3a', { rough: 0.4, metal: 0.4 });
  const gl = C(0.05, 0.05, 0.12, mat('#f4e8c8', { emissive: '#665522', rough: 0.1, transparent: true, opacity: 0.8 }), 0, 0.05, 0, 14);
  gl.castShadow = false;
  return G(Cc(0.07, 0.07, 0.05, m, 0, 0.025, 0, 14), gl, C(0.03, 0.07, 0.05, m, 0, 0.17, 0, 14), at(T(0.04, 0.004, m, 0, 0, 0, Math.PI), 0, 0.22, 0));
};

ITEMS.gnome = (p, rng) => {
  const hat = mat(p.c || '#c0392b', { rough: 0.5 });
  const g = G(C(0.08, 0.1, 0.14, mat(rng.pick(['#2e5c9a', '#2a7a4a', '#6b3a1e']), { rough: 0.5 }), 0, 0, 0, 14), S(0.06, mat('#f2c8a8', { rough: 0.4 }), 0, 0.18, 0), C(0.001, 0.065, 0.18, hat, 0, 0.2, 0, 14), at(C(0.001, 0.055, 0.1, mat('#f4f1ea', { rough: 0.9 }), 0, 0, 0, 12), 0, 0.17, 0.04, Math.PI, 0, 0), S(0.015, mat('#e8a080'), 0, 0.18, 0.06));
  return g;
};

ITEMS.flamingo = () => {
  const pink = mat('#f28bb0', { rough: 0.35 });
  const body = S(0.1, pink, 0, 0.55, 0);
  body.scale.set(1.5, 0.9, 0.8);
  const g = G(body, rod([0.05, 0.5, 0], [0.05, 0, 0], 0.006, mat('#222')), rod([-0.05, 0.5, 0], [-0.05, 0, 0], 0.006, mat('#222')), rod([0.12, 0.6, 0], [0.16, 0.82, 0], 0.02, pink), S(0.035, pink, 0.17, 0.84, 0), at(C(0.005, 0.015, 0.05, mat('#111'), 0, 0, 0, 8), 0.21, 0.83, 0, 0, 0, -1.2));
  return g;
};

ITEMS.lamp = (p, rng) => {
  const base = mat(p.c || rng.pick(['#c9a043', '#2e5c9a', '#f4f1ea', '#7a2a2a']), { rough: 0.25, metal: p.c ? 0 : 0.5 });
  const g = G(lathe([[0, 0], [0.07, 0], [0.08, 0.04], [0.04, 0.12], [0.06, 0.2], [0.02, 0.28], [0, 0.28]], base, 18), rod([0, 0.28, 0], [0, 0.38, 0], 0.006, brass), C(0.09, 0.14, 0.16, mat(rng.pick(['#f4ecd8', '#e8d0a0', '#d8c8e0']), { rough: 0.9, side: THREE.DoubleSide }), 0, 0.33, 0, 18));
  return g;
};

ITEMS.candlesticks = (p) => {
  const m = p.silver ? silver : brass;
  const cs = (x, h) => G(lathe([[0, 0], [0.05, 0], [0.05, 0.01], [0.015, 0.03], [0.012, h - 0.02], [0.025, h], [0, h]], m, 16), C(0.01, 0.01, 0.1, mat('#f4f1ea', { rough: 0.6 }), 0, h, 0, 10)).translateX(x);
  return G(cs(-0.07, 0.22), cs(0.07, 0.2));
};

ITEMS.kettle = (p) => ITEMS.teapot({ ...p, c: p.c || '#d0d4d8' }, new RNG(4));

ITEMS.speaker = (p, rng) => {
  const wm = mat('#ffffff', { map: wood('#4a3020', { planks: 1, key: 'spk' }), rough: 0.5 });
  const g = G(B(0.28, 0.45, 0.25, wm));
  g.add(at(Cc(0.09, 0.09, 0.01, mat('#1d1d1d', { rough: 0.8 }), 0, 0, 0, 20), 0, 0.15, 0.126, Math.PI / 2, 0, 0), at(Cc(0.035, 0.035, 0.01, mat('#1d1d1d', { rough: 0.8 }), 0, 0, 0, 16), 0, 0.35, 0.126, Math.PI / 2, 0, 0));
  return g;
};

ITEMS.keyboard = () => {
  const g = G(B(0.9, 0.08, 0.28, mat('#2a2a2a', { rough: 0.5 })));
  const keys = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.14), mat('#ffffff', { rough: 0.3 }));
  return g;
};

ITEMS.microwave = () => {
  const g = G(B(0.48, 0.28, 0.36, mat('#e9e7e2', { rough: 0.35 })), B(0.32, 0.22, 0.01, mat('#22282c', { rough: 0.1, metal: 0.3 }), -0.06, 0.03, 0.18), B(0.08, 0.22, 0.01, mat('#bbb'), 0.18, 0.03, 0.18));
  return g;
};

ITEMS.blender = (p) => {
  const g = G(B(0.15, 0.12, 0.15, mat(p.c || '#d0d4d8', { rough: 0.3, metal: 0.5 })));
  const jar = C(0.07, 0.05, 0.22, glass, 0, 0.12, 0, 4);
  jar.rotation.y = Math.PI / 4;
  jar.castShadow = false;
  g.add(jar, Cc(0.07, 0.07, 0.02, blackPlastic, 0, 0.35, 0, 4));
  return g;
};

ITEMS.tent = (p) => {
  const c = p.c || '#2e6b4a';
  const b = Cap(0.1, 0.4, mat(c, { rough: 0.85 }), 0, 0.1, 0);
  b.rotation.z = Math.PI / 2;
  return G(b, at(T(0.1, 0.008, mat('#111')), -0.15, 0.1, 0, 0, Math.PI / 2, 0), at(T(0.1, 0.008, mat('#111')), 0.15, 0.1, 0, 0, Math.PI / 2, 0));
};

ITEMS.poster = (p) => {
  const tube = at(Cc(0.035, 0.035, 0.6, mat('#ffffff', { map: artTex(p.seed || 3, 'poster'), rough: 0.8 }), 0, 0, 0, 14), 0, 0.035, 0, 0, 0, Math.PI / 2);
  return G(tube, T(0.036, 0.004, mat('#c0392b'), 0.2, 0.035, 0, Math.PI * 2, 4, 14).rotateY(Math.PI / 2));
};

ITEMS.smallpainting = (p, rng) => {
  const w = 0.42, h = 0.34;
  const fr = mat(p.fancy ? '#c9a043' : rng.pick(['#3a2418', '#1d1d1d', '#8a5a34']), { rough: p.fancy ? 0.3 : 0.6, metal: p.fancy ? 0.8 : 0 });
  const art = texPlane(w - 0.06, h - 0.06, artTex(p.seed || 77, p.art || 'landscape'), 0.8);
  art.rotation.x = -Math.PI / 2;
  art.position.y = 0.022;
  const g = G(art, B(w, 0.025, 0.03, fr, 0, 0, -h / 2 + 0.015), B(w, 0.025, 0.03, fr, 0, 0, h / 2 - 0.015), B(0.03, 0.025, h, fr, -w / 2 + 0.015, 0, 0), B(0.03, 0.025, h, fr, w / 2 - 0.015, 0, 0), B(w - 0.03, 0.01, h - 0.03, mat('#3a2a1a'), 0, 0, 0));
  return g;
};

ITEMS.dvd = (p) => {
  const g = G(B(0.135, 0.014, 0.19, mat('#1d3a8a', { rough: 0.3 })));
  const t = texPlane(0.125, 0.18, coverTex(p.seed || 12, 'vhs', p.title), 0.5);
  t.rotation.x = -Math.PI / 2;
  t.position.y = 0.0145;
  g.add(t);
  return g;
};

ITEMS.hammer = () => G(rod([0, 0.015, 0.15], [0, 0.015, -0.14], 0.012, mat('#c99a5a', { rough: 0.5 })), at(B(0.03, 0.03, 0.12, mat('#3a3d40', { rough: 0.3, metal: 0.8 })), 0, 0, -0.16, 0, Math.PI / 2, 0));

ITEMS.ammo = () => {
  const o = mat('#4b5530', { rough: 0.6 });
  return G(B(0.28, 0.18, 0.12, o), B(0.29, 0.03, 0.13, o, 0, 0.18, 0), rod([-0.05, 0.22, 0], [0.05, 0.22, 0], 0.008, mat('#2a2a2a')));
};

ITEMS.scrap = (p, rng) => {
  // a nondescript pile: scraps, rags, cables
  const g = G();
  for (let i = 0; i < 5; i++) {
    const b = B(rng.range(0.05, 0.15), rng.range(0.02, 0.06), rng.range(0.05, 0.15), mat(rng.pick(['#5a4a3a', '#7a7a70', '#3a3a3a', '#8a6a4a', '#c8c0b0']), { rough: 0.9 }), rng.range(-0.08, 0.08), rng.range(0, 0.04), rng.range(-0.08, 0.08));
    b.rotation.y = rng.range(0, 3);
    g.add(b);
  }
  return g;
};

ITEMS.sealedconsole = (p) => {
  const c = '#d63a2f';
  const tex = signTex(p.title || 'KESTREL 64', { bg: '#111', fg: '#f4f1ea', font: 'Impact, "Arial Black", sans-serif', w: 256, h: 160, size: 50, border: c });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.3), [mat(c), mat(c), mat('#ffffff', { map: tex, rough: 0.3 }), mat(c), mat('#111'), mat('#111')]);
  own(body.geometry);
  body.position.y = 0.06;
  body.castShadow = true;
  return G(body, B(0.404, 0.124, 0.304, mat('#ffffff', { rough: 0.05, transparent: true, opacity: 0.15 }), 0, -0.002, 0));
};
