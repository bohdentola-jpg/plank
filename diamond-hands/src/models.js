// Everything that isn't terrain: guests, collectors, pigs, and the casino floor.
import * as THREE from 'three';
import { G, HALL, TRACK, STAIR } from './world.js';
import { WHEEL, RED, PIGS, SYM, pigAt, RACE_LEN } from './games.js';
import { canvas, sprite, PICK_COLORS } from './textures.js';

const F = G + 1; // floor level
export const HATS = ['Bare', 'Top hat', 'Dealer visor', 'Cowboy', 'Crown', 'Party cone', 'Hard hat'];
export const COLORS = ['#d8432f', '#2f7fd8', '#e8b62c', '#3fa84f', '#a45bd0', '#ff7ab0', '#28b8b0', '#f1ead9'];

// ---- box modelling: faces get baked shading so nothing needs scene lights ----------------
const SHADE = [0.78, 0.78, 1.06, 0.6, 0.94, 0.84];
const col = new THREE.Color();
export function box(w, h, d, color, x = 0, y = 0, z = 0) { return { w, h, d, color, x, y, z }; }
export function merge(boxes) {
  const P = [], C = [], I = [];
  for (const b of boxes) {
    const g = b.geo || new THREE.BoxGeometry(b.w, b.h, b.d), p = g.attributes.position, n = g.attributes.normal, base = P.length / 3;
    col.set(b.color);
    for (let i = 0; i < p.count; i++) {
      P.push(p.getX(i) + b.x, p.getY(i) + b.y, p.getZ(i) + b.z);
      const s = b.glow ? 1 : n.getY(i) > 0.5 ? SHADE[2] : n.getY(i) < -0.5 ? SHADE[3] : Math.abs(n.getX(i)) > 0.5 ? SHADE[0] : n.getZ(i) > 0 ? SHADE[4] : SHADE[5];
      C.push(Math.min(1, col.r * s), Math.min(1, col.g * s), Math.min(1, col.b * s));
    }
    for (const i of g.index.array) I.push(base + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  return g;
}
const cyl = (r1, r2, h, seg, color, x = 0, y = 0, z = 0) => ({ geo: new THREE.CylinderGeometry(r1, r2, h, seg), color, x, y, z });
const LIT = new THREE.MeshBasicMaterial({ vertexColors: true });
const part = (boxes, mat = LIT) => new THREE.Mesh(merge(boxes), mat);
const texMat = (c, o = {}) => { const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return new THREE.MeshBasicMaterial({ map: t, ...o }); };
const plane = (w, h, mat) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);

export function label(text, { size = 44, color = '#fff3d6', bg = null, scale = 0.011, depth = true } = {}) {
  const c = canvas(8, 8), x = c.getContext('2d'), font = `${size}px Jersey, monospace`;
  x.font = font;
  c.width = Math.ceil(x.measureText(text).width) + 28; c.height = size + 24;
  x.font = font; x.textBaseline = 'middle'; x.textAlign = 'center';
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); } else { x.fillStyle = '#1c0a12'; for (const [a, b] of [[-3, 0], [3, 0], [0, -3], [0, 3], [3, 4]]) x.fillText(text, c.width / 2 + a, c.height / 2 + b); }
  x.fillStyle = color; x.fillText(text, c.width / 2, c.height / 2);
  const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: depth }));
  s.scale.set(c.width * scale, c.height * scale, 1); s.renderOrder = 9;
  return s;
}
export function dispose(o) { o.traverse((q) => { q.geometry?.dispose?.(); if (q.material && q.material !== LIT) { q.material.map?.dispose?.(); q.material.dispose(); } }); o.parent?.remove(o); }

const glowTex = (() => { let t; return () => { if (!t) { const c = canvas(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); t = new THREE.CanvasTexture(c); } return t; }; })();
export function glow(color, size, opacity = 0.5) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  s.scale.setScalar(size); return s;
}

// ---- people ----------------------------------------------------------------------------------
function face(skin, opts) {
  const c = canvas(16, 16), x = c.getContext('2d'), f = (s, a, b, w, h) => { x.fillStyle = s; x.fillRect(a, b, w, h); };
  f(skin, 0, 0, 16, 16);
  if (!opts.goon) f(opts.hair, 0, 0, 16, 3);
  if (opts.goon) { f('#111116', 1, 6, 14, 1); f('#111116', 2, 6, 5, 4); f('#111116', 9, 6, 5, 4); f('#6b6b80', 3, 7, 2, 1); f('#6b6b80', 10, 7, 2, 1); f('#7a3b33', 5, 12, 6, 1); }
  else { f('#ffffff', 3, 7, 3, 3); f('#ffffff', 10, 7, 3, 3); f('#2a1c2e', 5, 7, 1, 3); f('#2a1c2e', 10, 7, 1, 3); f(opts.hair, 3, 5, 3, 1); f(opts.hair, 10, 5, 3, 1); f('#8a3b2f', 5, 12, 6, 1); f('#8a3b2f', 11, 11, 1, 1); f('rgba(0,0,0,.12)', 7, 9, 2, 2); }
  return c;
}
function hatBoxes(n, color) {
  switch (n) {
    case 1: return [box(0.76, 0.06, 0.76, '#1d1a24', 0, 0.55, 0), box(0.46, 0.5, 0.46, '#26222f', 0, 0.8, 0), box(0.48, 0.1, 0.48, color, 0, 0.63, 0)];
    case 2: return [box(0.54, 0.12, 0.54, '#1e6b3c', 0, 0.42, 0), box(0.5, 0.04, 0.3, '#35b567', 0, 0.4, -0.38)];
    case 3: return [box(0.95, 0.05, 0.72, '#7a4a26', 0, 0.53, 0), box(0.44, 0.26, 0.5, '#8f5a30', 0, 0.67, 0), box(0.46, 0.07, 0.52, '#3d2413', 0, 0.58, 0)];
    case 4: return [box(0.54, 0.14, 0.54, '#ffcf3a', 0, 0.56, 0), ...[-0.2, 0, 0.2].flatMap((a) => [box(0.1, 0.14, 0.06, '#ffcf3a', a, 0.7, -0.24), box(0.1, 0.14, 0.06, '#ffcf3a', a, 0.7, 0.24), box(0.06, 0.14, 0.1, '#ffcf3a', -0.24, 0.7, a), box(0.06, 0.14, 0.1, '#ffcf3a', 0.24, 0.7, a)]), box(0.08, 0.08, 0.02, '#ff4d6a', 0, 0.57, -0.28)];
    case 5: return [[0.4, 0], [0.31, 1], [0.21, 2], [0.12, 3]].map(([w, i]) => box(w, 0.15, w, i % 2 ? '#fff3d6' : color, 0, 0.58 + i * 0.15, 0)).concat(box(0.12, 0.12, 0.12, '#ffcf3a', 0, 1.15, 0));
    case 6: return [box(0.62, 0.05, 0.68, '#e8b62c', 0, 0.48, -0.03), box(0.54, 0.24, 0.54, '#f5c93b', 0, 0.6, 0), box(0.1, 0.05, 0.56, '#fff3a0', 0, 0.74, 0), box(0.16, 0.12, 0.05, '#ffffff', 0, 0.6, -0.29)];
    default: return [box(0.54, 0.1, 0.54, '#4a2f20', 0, 0.5, 0)];
  }
}
export function pickMesh(level) {
  const g = new THREE.Group(), c = PICK_COLORS[level] || PICK_COLORS[0];
  g.add(part([box(0.06, 0.8, 0.06, '#8a5c34', 0, 0.1, 0), box(0.09, 0.12, 0.16, c, 0, 0.5, 0), box(0.08, 0.1, 0.24, c, 0, 0.49, 0.18), box(0.08, 0.1, 0.24, c, 0, 0.49, -0.18), box(0.07, 0.1, 0.14, c, 0, 0.42, 0.34), box(0.07, 0.1, 0.14, c, 0, 0.42, -0.34)], LIT.clone()));
  return g;
}

export class Avatar {
  constructor({ color = '#d8432f', hat = 0, name = '', goon = false, pick = 0 } = {}) {
    this.group = new THREE.Group();
    this.mat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const m = this.mat, skin = goon ? '#c9a287' : '#e6b48f', shirt = goon ? '#23232d' : color, trim = goon ? '#1a1a22' : '#2c2438';
    const limb = (boxes, x, y, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.add(part(boxes, m)); this.group.add(g); return g; };
    this.body = limb([box(0.5, 0.72, 0.27, shirt, 0, 0.36, 0), box(0.52, 0.08, 0.29, goon ? '#111' : '#3a2436', 0, 0.02, 0),
      ...(goon ? [box(0.12, 0.6, 0.02, '#f4f0ea', 0, 0.42, -0.14), box(0.07, 0.42, 0.03, '#c42436', 0, 0.44, -0.15)]
        : [box(0.14, 0.7, 0.02, '#fff3d6', 0, 0.37, -0.137), box(0.18, 0.07, 0.03, '#1d1a24', 0, 0.66, -0.15)])], 0, 0.75);
    this.armL = limb([box(0.2, 0.5, 0.22, shirt, 0, -0.2, 0), box(0.19, 0.2, 0.21, skin, 0, -0.55, 0)], -0.36, 1.42);
    this.armR = limb([box(0.2, 0.5, 0.22, shirt, 0, -0.2, 0), box(0.19, 0.2, 0.21, skin, 0, -0.55, 0)], 0.36, 1.42);
    this.legL = limb([box(0.23, 0.62, 0.25, trim, 0, -0.31, 0), box(0.24, 0.13, 0.32, goon ? '#0c0c10' : '#5a3420', 0, -0.68, -0.03)], -0.13, 0.75);
    this.legR = limb([box(0.23, 0.62, 0.25, trim, 0, -0.31, 0), box(0.24, 0.13, 0.32, goon ? '#0c0c10' : '#5a3420', 0, -0.68, -0.03)], 0.13, 0.75);
    this.head = limb([box(0.5, 0.5, 0.5, skin, 0, 0.25, 0), ...hatBoxes(goon ? 1 : hat, goon ? '#c42436' : color)], 0, 1.47);
    this.face = plane(0.5, 0.5, texMat(face(skin, { goon, hair: ['#4a2f20', '#1f1a22', '#c98a3a', '#7a3520'][(name.length + hat) % 4] })));
    this.face.rotation.y = Math.PI; this.face.position.set(0, 0.25, -0.253); this.head.add(this.face);
    if (!goon) this.setPick(pick);
    else { const c = part([box(0.34, 0.24, 0.1, '#6b4526', 0, -0.78, 0), box(0.12, 0.04, 0.04, '#d9a441', 0, -0.65, 0)], m); this.armR.add(c); }
    if (name) { this.tag = label(name, { scale: 0.0065 }); this.tag.position.y = hat === 1 || hat === 5 ? 3.0 : 2.55; this.group.add(this.tag); }
    this.walk = 0; this.swing = 0; this.emo = null; this.t = 0;
  }
  setPick(l) {
    if (l === this.pickLevel) return;
    if (this.pick) dispose(this.pick);
    this.pickLevel = l; this.pick = pickMesh(l); this.pick.position.set(0, -0.6, -0.1); this.pick.rotation.x = -1.75; this.armR.add(this.pick);
  }
  light(l) { this.mat.color.setScalar(l); this.face.material.color.setScalar(l); if (this.pick) this.pick.children[0].material.color.setScalar(l); }
  emote(n) { this.emo = { n, t: 0 }; }
  update(dt, speed, pitch = 0) {
    this.t += dt; this.walk += speed * dt * 2.1;
    const a = Math.min(1, speed / 4) * 0.85, s = Math.sin(this.walk) * a;
    this.legL.rotation.x = s; this.legR.rotation.x = -s; this.armL.rotation.set(-s * 0.8, 0, -0.04); this.armR.rotation.set(s * 0.8 + 0.12, 0, 0.04);
    this.head.rotation.set(pitch * 0.8, 0, 0); this.body.rotation.x = 0; this.group.children.forEach((c) => { if (c === this.body) c.scale.y = 1 + Math.sin(this.t * 2) * 0.008; });
    if (this.swing > 0) { this.swing = Math.max(0, this.swing - dt * 4); this.armR.rotation.x = 1.0 + Math.sin(this.swing * Math.PI) * 1.1 + pitch * 0.6; }
    const e = this.emo;
    if (e) {
      e.t += dt; const w = Math.sin(e.t * 12);
      if (e.n === 0) this.armL.rotation.set(0, 0, -2.6 + w * 0.3);
      if (e.n === 1) { this.armL.rotation.set(0, 0, -2.7 - w * 0.2); this.armR.rotation.set(0, 0, 2.7 + w * 0.2); }
      if (e.n === 2) { this.armL.rotation.x = 1.4 + w * 0.6; this.armR.rotation.x = 1.4 - w * 0.6; this.body.rotation.x = w * 0.1; this.legL.rotation.x = w * 0.5; this.legR.rotation.x = -w * 0.5; }
      if (e.n === 3) { this.head.rotation.x = -0.6; this.armL.rotation.set(2.3, 0, 0.35); this.armR.rotation.set(2.3, 0, -0.35); }
      if (e.n === 4) this.armL.rotation.set(1.6, 0, 0);
      if (e.n === 5) { this.armL.rotation.set(1.5, 0.5, 0.6 + w * 0.3); this.armR.rotation.set(1.5, -0.5, -0.6 - w * 0.3); }
      if (e.t > 2.6) this.emo = null;
    }
  }
}
export const EMOTES = ['Wave', 'Cheer', 'Dance', 'Despair', 'Point', 'Clap'];

function makePig(p, i) {
  const g = new THREE.Group(), k = ['#f2a7a5', '#e99a97', '#f4b3a8', '#e8a08e', '#c98f88'][i];
  g.add(part([box(0.72, 0.62, 1.15, k, 0, 0.72, 0), box(0.56, 0.52, 0.45, k, 0, 0.88, -0.75), box(0.28, 0.2, 0.12, '#dd7f80', 0, 0.8, -1.02), box(0.05, 0.07, 0.02, '#8a3a45', -0.07, 0.8, -1.09), box(0.05, 0.07, 0.02, '#8a3a45', 0.07, 0.8, -1.09),
    box(0.1, 0.12, 0.02, '#1f1520', -0.2, 0.98, -0.985), box(0.1, 0.12, 0.02, '#1f1520', 0.2, 0.98, -0.985), box(0.14, 0.16, 0.06, '#dd7f80', -0.2, 1.2, -0.7), box(0.14, 0.16, 0.06, '#dd7f80', 0.2, 1.2, -0.7),
    box(0.76, 0.34, 0.6, p.color, 0, 0.9, 0.08), box(0.3, 0.02, 0.3, '#fff3d6', 0, 1.08, 0.08), box(0.07, 0.07, 0.16, '#dd7f80', 0, 0.86, 0.64)]));
  g.legs = [[-0.24, -0.38], [0.24, -0.38], [-0.24, 0.38], [0.24, 0.38]].map(([x, z]) => { const l = new THREE.Group(); l.position.set(x, 0.45, z); l.add(part([box(0.18, 0.45, 0.18, '#d98a88', 0, -0.22, 0)])); g.add(l); return l; });
  const n = label(String(i + 1), { size: 60, color: p.color === '#e8b62c' ? '#fff' : '#fff', scale: 0.008 }); n.position.y = 1.65; g.add(n);
  return g;
}

function cardCanvas(c, x, ox, oy) {
  if (c == null) { x.fillStyle = '#fff3d6'; x.fillRect(ox, oy, 28, 40); x.fillStyle = '#8a1c2e'; x.fillRect(ox + 2, oy + 2, 24, 36); x.fillStyle = '#d9a441'; for (let i = 0; i < 5; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) x.fillRect(ox + 4 + i * 4, oy + 4 + j * 4, 2, 2); return; }
  const suit = (c / 13) | 0, r = c % 13;
  x.fillStyle = '#fffaf0'; x.fillRect(ox, oy, 28, 40); x.fillStyle = suit % 3 ? '#c42436' : '#1c1824';
  x.font = '20px Jersey, monospace'; x.textBaseline = 'top'; x.textAlign = 'center';
  x.fillText(['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][r], ox + 14, oy + 2); x.fillText(['♠', '♥', '♦', '♣'][suit], ox + 14, oy + 20);
}

// ---- the floor ------------------------------------------------------------------------------
// Each station: where you stand near, which panel it opens, and a solid footprint.
export const STATIONS = [];
const st = (id, title, x, z, w, d, extra = {}) => { const s = { id, title, x, z, w, d, y: F, ...extra }; STATIONS.push(s); return s; };
[66, 69.5, 73, 76.5, 80, 83.5].forEach((z, i) => st('slots', 'Slots', 62, z, 1.6, 1.8, { m: i }));
st('roulette', 'Roulette', 71.5, 70, 6.4, 3.2);
st('bj', 'Blackjack', 71.5, 81, 5, 3);
st('crash', 'TNT crash', 80.5, 65, 5, 4);
st('mines', 'Mines', 89, 64, 2, 1.4);
st('mines', 'Mines', 93, 64, 2, 1.4);
st('cashier', 'Cashier', 97.5, 67.5, 2.4, 4.4);
st('shop', 'Shop', 97.5, 73.5, 2.4, 4.4);
st('forge', 'The forge', 97.5, 79, 2, 2.4);
st('vault', 'The debt', 80.5, 76, 3.4, 3.4);
st('flip', 'Coin flips', 89.5, 82, 3, 3);
st('pigs', 'Pig races', 102.5, 90, 1.2, 3);

const BRASS = '#d9a441', DARK = '#33161a', FELT = '#1f7a4a', CREAM = '#fff3d6';

export class Floor {
  constructor(scene) {
    this.g = new THREE.Group(); scene.add(this.g);
    this.t = 0;
    const put = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; this.g.add(o); return o; };
    this.put = put;
    this.signs = [];
    const sign = (s, text, y, color = '#ffcf4a') => { const l = put(label(text, { color, size: 52, scale: 0.012 }), s.x, F + y, s.z); this.signs.push(l); return l; };

    // slots: a cabinet per machine, reels are scrolling strips
    const strip = canvas(16, 16 * 7), sx = strip.getContext('2d'); sx.fillStyle = CREAM; sx.fillRect(0, 0, 16, 112);
    SYM.forEach((n, i) => sx.drawImage(sprite(n), 0, i * 16));
    this.slots = [];
    for (const s of STATIONS.filter((q) => q.id === 'slots')) {
      const g = new THREE.Group(); put(g, s.x, F, s.z, -Math.PI / 2);
      g.add(part([box(1.4, 0.9, 1.1, '#7a1828', 0, 0.45, 0), box(1.44, 0.1, 1.14, BRASS, 0, 0.92, 0), box(1.4, 1.2, 0.8, '#94203a', 0, 1.55, 0.15), box(1.24, 0.66, 0.05, DARK, 0, 1.6, -0.27), box(1.44, 0.34, 0.9, BRASS, 0, 2.3, 0.12), box(1.2, 0.16, 0.2, '#4a1020', 0, 1.0, -0.3), box(0.08, 0.5, 0.08, '#c9c9d2', 0.78, 1.5, 0.1), box(0.16, 0.16, 0.16, '#ff4d6a', 0.78, 1.8, 0.1)]));
      const reels = [0, 1, 2].map((i) => {
        const m = texMat(strip); m.map.wrapT = THREE.RepeatWrapping; m.map.repeat.set(1, 1.35 / 7); const p = plane(0.36, 0.52, m); p.position.set(0.4 - i * 0.4, 1.6, -0.3); p.rotation.y = Math.PI; g.add(p); return p;
      });
      const lt = label('777', { size: 40, scale: 0.008 }); lt.position.set(0, 2.32, -0.4); g.add(lt);
      this.slots.push({ g, reels, pos: [0, 1, 2].map(() => Math.random() * 7), glow: null });
    }
    sign({ x: 63.4, z: 74.7 }, 'SLOTS', 4.2);

    // roulette
    {
      const s = STATIONS.find((q) => q.id === 'roulette');
      put(part([box(6.2, 0.16, 3, '#5a2a1c', 0, 0.94, 0), box(5.9, 0.06, 2.7, FELT, 0, 1.02, 0), box(5, 0.86, 2, DARK, 0, 0.43, 0), box(6.3, 0.07, 3.1, BRASS, 0, 0.85, 0)]), s.x, F, s.z);
      const c = canvas(256, 256), x = c.getContext('2d'); x.translate(128, 128);
      WHEEL.forEach((n, i) => { const a = (i / 37) * 6.2832, w = 6.2832 / 37; x.fillStyle = n === 0 ? '#1f9a55' : RED.has(n) ? '#c42436' : '#1c1824'; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 124, a - w / 2, a + w / 2); x.fill(); x.save(); x.rotate(a); x.fillStyle = CREAM; x.font = '17px Jersey, monospace'; x.textAlign = 'right'; x.textBaseline = 'middle'; x.fillText(n, 120, 0); x.restore(); });
      x.fillStyle = '#5a2a1c'; x.beginPath(); x.arc(0, 0, 74, 0, 7); x.fill(); x.fillStyle = BRASS; x.beginPath(); x.arc(0, 0, 26, 0, 7); x.fill(); for (let i = 0; i < 4; i++) { x.rotate(Math.PI / 2); x.fillRect(-4, 0, 8, 66); }
      const w = this.wheel = new THREE.Group();
      const bowl = new THREE.Mesh(merge([cyl(1.25, 1.1, 0.24, 24, '#5a2a1c'), cyl(1.32, 1.32, 0.06, 24, BRASS, 0, 0.12, 0)]), LIT);
      const disc = this.disc = new THREE.Mesh(new THREE.CircleGeometry(1.12, 48), texMat(c)); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.16; w.add(bowl, disc);
      this.ball = part([box(0.1, 0.1, 0.1, '#ffffff')]); this.ball.position.set(1, 0.22, 0); w.add(this.ball);
      put(w, s.x + 1.7, F + 1.18, s.z);
      const bc = canvas(192, 96), b = bc.getContext('2d'); b.fillStyle = FELT; b.fillRect(0, 0, 192, 96);
      for (let n = 1; n <= 36; n++) { b.fillStyle = RED.has(n) ? '#c42436' : '#1c1824'; b.fillRect(14 + (((n - 1) / 3) | 0) * 14, 4 + (2 - (n - 1) % 3) * 20, 12, 18); }
      b.fillStyle = '#1f9a55'; b.fillRect(2, 4, 10, 58); ['#c42436', '#1c1824', FELT].forEach((k, i) => { b.fillStyle = CREAM; b.fillRect(14 + i * 56, 66, 54, 24); b.fillStyle = k; b.fillRect(16 + i * 56, 68, 50, 20); });
      const bp = plane(3.4, 1.8, texMat(bc)); bp.rotation.x = -Math.PI / 2; put(bp, s.x - 1.1, F + 1.06, s.z).rotation.set(-Math.PI / 2, 0, 0);
      this.rChips = put(new THREE.Group(), s.x - 1.1, F + 1.06, s.z);
      sign(s, 'ROULETTE', 3.4);
    }
    // blackjack
    {
      const s = STATIONS.find((q) => q.id === 'bj');
      put(part([box(4.8, 0.14, 2.6, '#5a2a1c', 0, 0.95, 0), box(4.5, 0.06, 2.3, '#246d8a', 0, 1.02, 0), box(3.6, 0.86, 1.4, DARK, 0, 0.43, 0), box(4.9, 0.06, 2.7, BRASS, 0, 0.87, 0)]), s.x, F, s.z);
      this.bjC = canvas(256, 128); const p = plane(4.4, 2.2, texMat(this.bjC, { transparent: true })); p.rotation.x = -Math.PI / 2; put(p, s.x, F + 1.07, s.z).rotation.set(-Math.PI / 2, 0, 0); this.bjP = p;
      const d = this.dealer = new Avatar({ color: '#1f7a4a', hat: 2 }); if (d.pick) dispose(d.pick), d.pick = null; put(d.group, s.x, F, s.z - 1.9, Math.PI);
      sign(s, 'BLACKJACK', 3.4);
    }
    // crash: a very large TNT in a very thin glass box
    {
      const s = STATIONS.find((q) => q.id === 'crash');
      put(part([box(5, 0.3, 4, DARK, 0, 0.15, 0), box(5.1, 0.08, 4.1, BRASS, 0, 0.3, 0), ...[[-2.4, -1.9], [2.4, -1.9], [-2.4, 1.9], [2.4, 1.9]].map(([x, z]) => box(0.14, 3, 0.14, BRASS, x, 1.8, z)), box(5, 0.14, 0.14, BRASS, 0, 3.3, 1.9), box(5, 0.14, 0.14, BRASS, 0, 3.3, -1.9)]), s.x, F, s.z);
      const tm = texMat(sprite('tnt')); this.tnt = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 1.5), tm); put(this.tnt, s.x, F + 1.1, s.z);
      this.spark = put(glow('#ffcf4a', 1.6, 0.9), s.x, F + 2.1, s.z);
      this.crashC = canvas(192, 64); this.crashP = plane(6, 2, texMat(this.crashC)); put(this.crashP, s.x, F + 5, HALL.z0 + 0.62 + 0.45);
      put(part([box(6.3, 2.3, 0.2, BRASS)]), s.x, F + 5, HALL.z0 + 0.55 + 0.4);
      this.boomGlow = put(glow('#ff8a2e', 9, 0), s.x, F + 1.6, s.z + 1);
    }
    // mines kiosks
    for (const s of STATIONS.filter((q) => q.id === 'mines')) {
      put(part([box(1.8, 1, 1, DARK, 0, 0.5, 0), box(1.9, 0.08, 1.1, BRASS, 0, 1, 0), box(1.7, 1.6, 0.3, '#246d8a', 0, 1.9, -0.25), box(1.84, 0.1, 0.4, BRASS, 0, 2.74, -0.25)]), s.x, F, s.z);
      const c = canvas(80, 80), x = c.getContext('2d'); x.fillStyle = '#163b4c'; x.fillRect(0, 0, 80, 80); for (let i = 0; i < 25; i++) { const a = 2 + (i % 5) * 16, b = 2 + ((i / 5) | 0) * 16; x.fillStyle = '#3d8fae'; x.fillRect(a, b, 13, 13); if ([6, 8, 12, 17, 23].includes(i)) x.drawImage(sprite('diamond'), a, b, 13, 13); if (i === 13) x.drawImage(sprite('tnt'), a, b, 13, 13); }
      put(plane(1.4, 1.4, texMat(c)), s.x, F + 1.9, s.z - 0.09);
    }
    sign({ x: 91, z: 64.4 }, 'MINES', 3.5);
    // counters with staff
    const counter = (id, color, hat, boxes, text) => {
      const s = STATIONS.find((q) => q.id === id);
      put(part([box(1, 1.05, 4.2, DARK, -0.6, 0.52, 0), box(1.2, 0.1, 4.4, BRASS, -0.6, 1.08, 0), ...boxes]), s.x, F, s.z);
      const a = new Avatar({ color, hat }); dispose(a.pick); a.pick = null; put(a.group, s.x + 0.7, F, s.z, Math.PI / 2); (this.staff ||= []).push(a);
      sign({ x: s.x - 0.4, z: s.z }, text, 3.5);
    };
    counter('cashier', '#fff3d6', 1, [...[-1.9, -1.1, 1.1, 1.9].map((z) => box(0.06, 1.3, 0.06, BRASS, -0.6, 1.75, z)), box(0.1, 0.1, 4.2, BRASS, -0.6, 2.4, 0), box(0.4, 0.1, 0.4, '#35b567', -0.6, 1.18, 1.4), box(0.4, 0.16, 0.3, '#ffcf3a', -0.6, 1.2, -1.4)], 'CASHIER');
    counter('shop', '#ff7ab0', 6, [box(0.4, 0.4, 0.4, '#cf352b', -0.6, 1.33, 1.3), box(0.12, 0.5, 0.12, '#ffd25a', -0.6, 1.38, 0.5), box(0.4, 0.4, 0.4, '#4be3ea', -0.6, 1.33, -1.3)], 'SHOP');
    {
      const s = STATIONS.find((q) => q.id === 'forge');
      put(part([box(1.5, 0.3, 1.9, '#2b2833', 0, 0.15, 0), box(0.7, 0.5, 1, '#3a3645', 0, 0.55, 0), box(0.9, 0.35, 1.9, '#565264', 0, 0.97, 0), box(0.5, 0.25, 0.5, '#565264', 0, 0.95, -1.05)]), s.x, F, s.z);
      this.forgePick = put(pickMesh(5), s.x, F + 1.5, s.z); this.forgePick.rotation.z = 1.2;
      sign(s, 'THE FORGE', 3.4, '#ff9a5a');
      this.forgeGlow = put(glow('#ff7b1c', 2.6, 0.35), s.x, F + 1.3, s.z);
    }
    // the debt: a vault with the number floating over it
    {
      const s = STATIONS.find((q) => q.id === 'vault');
      put(part([box(3.2, 0.3, 3.2, BRASS, 0, 0.15, 0), box(2.6, 2.4, 2.6, '#4a4756', 0, 1.5, 0), box(2.7, 0.16, 2.7, BRASS, 0, 2.7, 0), box(2.7, 0.16, 2.7, BRASS, 0, 0.4, 0),
        ...[0, 1].flatMap((k) => { const z = k ? -1.36 : 1.36; return [box(1.7, 1.7, 0.12, '#6b6779', 0, 1.55, z), box(1.3, 1.3, 0.16, '#8a8699', 0, 1.55, z), box(0.9, 0.12, 0.3, BRASS, 0, 1.55, z), box(0.12, 0.9, 0.3, BRASS, 0, 1.55, z)]; })]), s.x, F, s.z);
      this.debtC = canvas(256, 96); this.debtP = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(this.debtC), transparent: true, depthWrite: false })); this.debtP.material.map.minFilter = THREE.LinearFilter; this.debtP.material.map.generateMipmaps = false;
      this.debtP.scale.set(5, 1.875, 1); this.debtP.renderOrder = 9; put(this.debtP, s.x, F + 5.3, s.z);
    }
    // coin
    {
      const s = STATIONS.find((q) => q.id === 'flip');
      put(new THREE.Mesh(merge([cyl(1.6, 1.8, 0.4, 8, '#5a2a1c', 0, 0.2, 0), cyl(1.65, 1.65, 0.08, 8, BRASS, 0, 0.42, 0)]), LIT), s.x, F, s.z);
      const side = (ch, bg) => { const c = canvas(64, 64), x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 64, 64); x.strokeStyle = '#a86e10'; x.lineWidth = 4; x.beginPath(); x.arc(32, 32, 26, 0, 7); x.stroke(); x.drawImage(sprite(ch), 14, 14, 36, 36); return texMat(c); };
      const rim = new THREE.MeshBasicMaterial({ color: '#c98a12' });
      this.coin = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.14, 24), [rim, side('diamond', '#ffd75c'), side('tnt', '#ffcf3a')]); put(this.coin, s.x, F + 1.6, s.z);
      sign(s, 'COIN FLIPS', 4.4);
    }
    // pigs
    {
      const s = STATIONS.find((q) => q.id === 'pigs');
      put(part([box(1, 1, 2.8, DARK, 0, 0.5, 0), box(1.1, 0.08, 2.9, BRASS, 0, 1.02, 0), box(0.1, 1.6, 0.1, BRASS, 0, 1.8, -1.3), box(0.1, 1.6, 0.1, BRASS, 0, 1.8, 1.3), box(1.6, 0.12, 3, '#c93a30', 0, 2.6, 0)]), s.x, F, s.z);
      sign(s, 'PIG RACES', 3.7);
      this.pigs = PIGS.map((p, i) => put(makePig(p, i), TRACK.x0 + 1.5 + i * 2, F, TRACK.z1 - 2));
      put(label('FINISH', { scale: 0.014 }), (TRACK.x0 + TRACK.x1) / 2 + 0.5, F + 3.2, TRACK.z0 + 4);
    }
    const ms = this.mineSign = put(label('THE MINE', { size: 56, scale: 0.013, color: '#fff3d6' }), STAIR.x + 0.5, G + 7.2, STAIR.z0 - 0.5); ms.material.depthTest = true;
    this.moneyKey = this.bjKey = this.crashKey = this.chipKey = '';
  }

  // S = mirrored state, now = estimated host clock
  update(S, now, dt) {
    this.t += dt; const t = this.t, T = S.t;
    this.dealer.update(dt, 0); this.staff.forEach((a) => a.update(dt, 0));
    this.forgePick.rotation.y = t * 0.8; this.forgePick.position.y = F + 1.7 + Math.sin(t * 2) * 0.06; this.forgeGlow.material.opacity = 0.3 + Math.sin(t * 7) * 0.06;

    // slots
    T.slots.m.forEach((m, i) => {
      const s = this.slots[i];
      s.reels.forEach((r, k) => {
        const e = m ? now - m.t : 99, stop = 0.9 + k * 0.6, target = m ? m.r[k] : s.pos[k] | 0;
        if (e < stop) { s.pos[k] += dt * 22; r.material.map.offset.y = -(s.pos[k] % 7) / 7; }
        else { const b = Math.max(0, 1 - (e - stop) * 5); r.material.map.offset.y = 1 - (target + 1 + 0.175 + b * 0.3) / 7; }
      });
    });

    // roulette
    const R = T.roulette;
    this.disc.rotation.z = t * 0.35;
    if (R.ph === 'spin') {
      const e = 9 - (R.ends - now), u = Math.min(1, e / 6), at = (WHEEL.indexOf(R.n) / 37) * 6.2832;
      const spin = (1 - u) ** 2.2 * 38;
      const r = u < 0.8 ? 1.12 : 1.12 - (u - 0.8) * 1.4;
      // ball angle in wheel space, then add the wheel's own spin
      const ang = this.disc.rotation.z - at - spin * -1;
      this.ball.position.set(Math.cos(ang) * r, 0.24 + (u > 0.75 && u < 1 ? Math.abs(Math.sin(u * 50)) * 0.14 * (1 - u) * 4 : 0), -Math.sin(ang) * r);
      this.ball.visible = true;
    } else this.ball.visible = R.ph === 'bet';
    const ck = JSON.stringify(R.bets);
    if (ck !== this.chipKey) {
      this.chipKey = ck; [...this.rChips.children].forEach((c) => { c.geometry.dispose(); this.rChips.remove(c); });
      const SPOT = { d1: [38, 78], red: [42, 78], d2: [98, 78], black: [98, 78], d3: [154, 78] };
      Object.entries(R.bets).forEach(([uid, b], pi) => Object.entries(b).forEach(([s, amt]) => {
        let px = SPOT[s] || [30 + (s.length * 23) % 140, 92];
        if (s[0] === 'n') { const n = +s.slice(1); px = n ? [20 + (((n - 1) / 3) | 0) * 14, 13 + (2 - (n - 1) % 3) * 20] : [7, 33]; }
        const h = Math.min(6, 1 + Math.log10(amt) | 0), c = S.p[uid]?.color || '#fff';
        const m = part(Array.from({ length: h }, (_, i) => box(0.16, 0.05, 0.16, (h - i) % 2 ? c : CREAM, 0, 0.03 + i * 0.055, 0)));
        m.position.set((px[0] / 192 - 0.5) * 3.4 + pi * 0.05, 0, (px[1] / 96 - 0.5) * 1.8 + pi * 0.04); this.rChips.add(m);
      }));
    }

    // blackjack cards on the felt
    const bk = JSON.stringify([T.bj.seats, T.bj.dealer, T.bj.turn, T.bj.ph]);
    if (bk !== this.bjKey) {
      this.bjKey = bk; const x = this.bjC.getContext('2d'); x.clearRect(0, 0, 256, 128);
      T.bj.dealer.forEach((c, i) => cardCanvas(c, x, 128 - T.bj.dealer.length * 15 + i * 30, 4));
      T.bj.seats.forEach((s, k) => { const w = 256 / Math.max(3, T.bj.seats.length), cx = w * (k + 0.5) + (T.bj.seats.length < 3 ? (3 - T.bj.seats.length) * w / 2 : 0), st2 = Math.min(18, (w - 30) / Math.max(1, s.cards.length - 1)); if (k === T.bj.turn) { x.fillStyle = '#ffcf4a'; x.fillRect(cx - w / 2 + 3, 116, w - 6, 5); } s.cards.forEach((c, i) => cardCanvas(c, x, cx - (28 + st2 * (s.cards.length - 1)) / 2 + i * st2, 72)); });
      this.bjP.material.map.needsUpdate = true;
    }

    // crash
    const C = T.crash, run = C.ph === 'run', e = run ? now - C.start : 0, m = run ? Math.max(1, Math.exp(0.12 * Math.max(0, e))) : 0;
    this.tnt.visible = C.ph !== 'boom';
    const sw = run ? Math.min(0.35, m * 0.012) : 0;
    this.tnt.scale.setScalar(1 + sw + (run ? Math.sin(t * (10 + m)) * 0.03 : 0)); this.tnt.rotation.y = t * 0.3;
    this.tnt.material.color.setScalar(run && Math.sin(t * (6 + m * 2)) > 0.6 ? 1.6 : 1);
    this.spark.visible = run; this.spark.material.rotation = t * 9; this.spark.scale.setScalar(1 + Math.random());
    this.boomGlow.material.opacity = C.ph === 'boom' ? Math.max(0, (C.ends - now - 3.8) / 1.2) : 0;
    const txt = run ? m.toFixed(2) + 'x' : C.ph === 'boom' ? 'BOOM ' + C.point.toFixed(2) + 'x' : C.ph === 'wait' ? 'LIT IN ' + Math.max(0, Math.ceil(C.ends - now)) : 'PLACE BETS';
    if (txt !== this.crashKey) {
      this.crashKey = txt; const x = this.crashC.getContext('2d'); x.fillStyle = '#1c0a12'; x.fillRect(0, 0, 192, 64);
      x.fillStyle = C.ph === 'boom' ? '#ff5a4a' : run ? '#ffcf4a' : '#c98f9a'; x.font = `${run ? 46 : 30}px Jersey, monospace`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 96, 34); this.crashP.material.map.needsUpdate = true;
    }

    // vault readout
    const { quota, paid, day } = S.m, mk = `${quota}/${paid}/${day}`;
    if (mk !== this.moneyKey) {
      this.moneyKey = mk; const x = this.debtC.getContext('2d'), left = quota - paid; x.clearRect(0, 0, 256, 96); x.textAlign = 'center'; x.textBaseline = 'middle';
      const w = (s, y, f, c) => { x.font = f; x.fillStyle = '#1c0a12'; for (const [a, b] of [[-3, 0], [3, 0], [0, 3], [0, -3]]) x.fillText(s, 128 + a, y + b); x.fillStyle = c; x.fillText(s, 128, y); };
      w(left > 0 ? 'STILL OWED' : 'PAID UP', 18, '22px Jersey, monospace', '#fff3d6'); w('$' + left.toLocaleString('en-US'), 58, '50px Jersey, monospace', left > 0 ? '#ff6b5a' : '#6ef0a0'); this.debtP.material.map.needsUpdate = true;
    }

    // coin
    const L = T.flip.live;
    if (L) { const k = Math.min(1, (now - L.start) / 2.5), turns = 9 * Math.PI * 2 + (L.res ? Math.PI : 0); this.coin.position.y = F + 1.3 + Math.sin(k * Math.PI) * 2.6; this.coin.rotation.set((1 - (1 - k) ** 2) * turns, 0, 0); } else { this.coin.rotation.set(Math.PI / 2, 0, t * 1.2); this.coin.position.y = F + 1.6 + Math.sin(t * 1.5) * 0.08; }

    // pigs
    const P = T.pigs, rt = P.ph === 'race' ? now - P.start : -1, z0 = TRACK.z1 - 2, len = z0 - (TRACK.z0 + 4);
    this.pigs.forEach((p, i) => {
      const d = P.race && rt >= 0 ? pigAt(P.race, i, Math.min(rt, RACE_LEN + 1)) : 0, moving = P.race && rt > 0 && rt < RACE_LEN;
      const want = z0 - Math.min(1.09, d) * len;
      p.position.z = P.race ? want : p.position.z + (z0 - p.position.z) * Math.min(1, dt * 2);
      const run2 = moving || Math.abs(p.position.z - z0) > 0.4; p.position.y = F + (run2 ? Math.abs(Math.sin(t * 14 + i)) * 0.18 : 0); p.rotation.z = run2 ? Math.sin(t * 14 + i) * 0.06 : 0;
      p.rotation.y = !P.race && p.position.z < z0 - 0.4 ? Math.PI : 0;
      p.legs.forEach((l, k) => { l.rotation.x = run2 ? Math.sin(t * 18 + k * 1.7 + i) * 0.8 : 0; });
    });
  }
}
