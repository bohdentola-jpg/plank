// In-hand weapon models for every weapon, built from primitives by one builder
// per class. A weapon's look comes from MODELS[id] in arsenal.js (shape kind,
// sizes, colours). The original twelve keep their first look exactly.
//
// Local frame: +z is "forward" (barrel / handle direction), +y is "up". The
// character rotates the model by +90° about x and parents it to a hand, so +z
// runs down the arm. `g.userData.muzzle` marks where shots leave; named parts
// ('drum', 'spinner', 'canopy', 'string', 'arrow', 'pinwheel') are animated by
// the character, and `g.userData.tick(t, st)` (if set) runs every frame.
import * as THREE from 'three';
import { MODELS, weaponTypeOf } from './arsenal.js';

const PI = Math.PI, HP = Math.PI / 2;
const rx = (g) => g.rotateX(HP);
const rz = (g) => g.rotateZ(HP);

// shared emissive "glow" materials (story weapons + gear)
const GLOWS = {};
export function glowMat(c, k = 2.2) {
  const key = `${c}|${k}`;
  if (!GLOWS[key]) {
    GLOWS[key] = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.3 });
    GLOWS[key].userData.shared = true;
  }
  return GLOWS[key];
}

// a gray-to-rainbow gradient (the Chroma Guard's restored colour), as a texture
let RESTORE_TEX = null;
export function restoreTexture() {
  if (RESTORE_TEX || typeof document === 'undefined') return RESTORE_TEX;
  const c = document.createElement('canvas'); c.width = 256; c.height = 32;
  const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 256, 0);
  gr.addColorStop(0, '#8a8f99'); gr.addColorStop(0.22, '#a9adb5');
  ['#ff4d5e', '#ff9f1c', '#ffd21a', '#3cf03c', '#29b6ff', '#8e5cff'].forEach((h, i) => gr.addColorStop(0.34 + i * 0.13, h));
  x.fillStyle = gr; x.fillRect(0, 0, 256, 32);
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.1})`; x.fillRect(Math.random() * 256, Math.random() * 32, 2, 1); }
  RESTORE_TEX = new THREE.CanvasTexture(c);
  RESTORE_TEX.colorSpace = THREE.SRGBColorSpace;
  return RESTORE_TEX;
}

// emblem textures (Chroma Guard prism eye, Wayfinder compass rose)
const EMBLEMS = {};
export function emblemTexture(kind) {
  if (EMBLEMS[kind] || typeof document === 'undefined') return EMBLEMS[kind] || null;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.translate(64, 64);
  if (kind === 'guard') {
    // a rainbow-split triangle in a ring: the Chroma Guard crest
    x.fillStyle = '#1b1530'; x.beginPath(); x.arc(0, 0, 62, 0, 7); x.fill();
    x.strokeStyle = '#e8c06a'; x.lineWidth = 7; x.beginPath(); x.arc(0, 0, 56, 0, 7); x.stroke();
    const cols = ['#ff4d5e', '#ff9f1c', '#ffd21a', '#3cf03c', '#29b6ff', '#8e5cff'];
    cols.forEach((h, i) => { x.fillStyle = h; x.beginPath(); x.moveTo(-6, 4); const a0 = -0.42 + i * 0.16; x.lineTo(Math.cos(a0) * 54, Math.sin(a0) * 54); x.lineTo(Math.cos(a0 + 0.16) * 54, Math.sin(a0 + 0.16) * 54); x.closePath(); x.fill(); });
    x.fillStyle = '#f4f1ea'; x.strokeStyle = '#1b1530'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(-36, 26); x.lineTo(0, -36); x.lineTo(18, -5); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = '#9aa0ab'; x.beginPath(); x.moveTo(-48, 6); x.lineTo(-8, 4); x.lineTo(-12, 10); x.closePath(); x.fill();
  } else {
    // compass rose
    x.fillStyle = '#20343a'; x.beginPath(); x.arc(0, 0, 62, 0, 7); x.fill();
    x.strokeStyle = '#d8c9a0'; x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 55, 0, 7); x.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2, L = i % 2 ? 30 : 50;
      x.fillStyle = i % 2 ? '#7fa8a6' : (i === 0 ? '#5ff0e0' : '#e8dcc0');
      x.beginPath(); x.moveTo(Math.cos(a) * L, Math.sin(a) * L); x.lineTo(Math.cos(a + 0.35) * 9, Math.sin(a + 0.35) * 9); x.lineTo(Math.cos(a - 0.35) * 9, Math.sin(a - 0.35) * 9); x.closePath(); x.fill();
    }
    x.fillStyle = '#5ff0e0'; x.beginPath(); x.arc(0, 0, 7, 0, 7); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  EMBLEMS[kind] = t;
  return t;
}

export function modelSpec(id) { return MODELS[id] || {}; }

// K = helper kit from character.js: { addMesh, geo, wm, std, gooMaterial, glassMaterial }
export function buildWeaponMesh(K, id, teamColor, type) {
  const g = new THREE.Group();
  const ink = K.gooMaterial(teamColor);
  g.userData.inkMats = [ink];
  const muzzle = new THREE.Object3D();
  const t = type || weaponTypeOf(id);
  const spec = modelSpec(id);
  const body = (c) => K.wm('b' + c, () => K.std(c, 0.42, 0.15));
  const metal = (c) => K.wm('m' + c, () => K.std(c, 0.3, 0.65));
  const DARK = () => K.wm('dark', () => K.std(0x2b2e3b, 0.45, 0.45));
  const ACCENT = () => K.wm('acc', () => K.std(0xffc93c, 0.4, 0.2));
  const GLASS = () => K.wm('glass', K.glassMaterial);
  const A = (parent, key, make, mat, opts = {}) => K.addMesh(parent, K.geo(key, make), mat, opts);
  const inkTank = (pos, len = 0.16, r = 0.045, rot = [HP, 0, 0], parent = g) => {
    A(parent, `tg${len}${r}`, () => new THREE.CapsuleGeometry(r, len, 6, 14), GLASS(), { pos, rot, outline: false, shadow: false });
    A(parent, `ti${len}${r}`, () => new THREE.CapsuleGeometry(r * 0.78, len * 0.85, 6, 12), ink, { pos, rot, outline: false });
  };
  const grip = (s = 1) => A(g, 'grip' + s, () => new THREE.BoxGeometry(0.05 * s, 0.13 * s, 0.055 * s), DARK(), { pos: [0, -0.05 * s, -0.02], rot: [0.3, 0, 0] });
  const C = { g, ink, muzzle, spec, id, body, metal, DARK, ACCENT, GLASS, A, inkTank, grip, glow: glowMat, wm: K.wm };
  const build = BUILD[t] || BUILD.shooter;
  build(C);
  g.add(muzzle);
  g.userData.muzzle = muzzle;
  return g;
}

// a little cloud of glowing motes around a story weapon (animated by its tick)
function sparkles(C, parent, n, r, colors, center = [0, 0, 0]) {
  const grp = new THREE.Group(); grp.name = 'sparkles';
  grp.position.set(...center);
  parent.add(grp);
  const motes = [];
  for (let i = 0; i < n; i++) {
    const m = C.A(grp, 'mote', () => new THREE.OctahedronGeometry(0.014, 0), glowMat(colors[i % colors.length], 3), { outline: false, shadow: false });
    motes.push({ m, a: (i / n) * PI * 2, s: 0.8 + (i % 3) * 0.35, h: (i % 4) * 0.25 });
  }
  return (t) => {
    for (const o of motes) {
      const a = o.a + t * o.s;
      o.m.position.set(Math.cos(a) * r, Math.sin(t * 1.3 + o.h * 6) * r * 0.5, Math.sin(a) * r);
      o.m.rotation.y = t * 3;
      o.m.scale.setScalar(0.7 + Math.sin(t * 4 + o.a) * 0.3);
    }
  };
}

const BUILD = {
  // ---------------------------------------------------------------- shooters
  shooter(C) {
    const { g, ink, muzzle, spec: s, body, DARK, ACCENT, A, inkTank, grip } = C;
    const kind = s.kind || 'classic';
    if (kind === 'classic') {
      A(g, 'sBody', () => rx(new THREE.CapsuleGeometry(0.05, 0.22, 6, 14)), body(s.c ?? 0xf4f1ea), { pos: [0, 0.03, 0.1] });
      A(g, 'sBand', () => rx(new THREE.CylinderGeometry(0.056, 0.056, 0.05, 16)), ACCENT(), { pos: [0, 0.03, 0.2], outline: false });
      A(g, 'sNoz', () => rx(new THREE.CylinderGeometry(0.022, 0.03, 0.12, 12)), DARK(), { pos: [0, 0.035, 0.33] });
      inkTank([0, 0.11, 0.07], s.tankLen || 0.12, s.tankR || 0.042);
      grip();
      muzzle.position.set(0, 0.035, 0.4);
    } else if (kind === 'bottle') {
      // a soda bottle (the tank) clamped on a stubby sprayer
      A(g, 'fzBody', () => rx(new THREE.CapsuleGeometry(0.052, 0.12, 6, 14)), body(s.c), { pos: [0, 0.02, 0.08] });
      A(g, 'fzNoz', () => rx(new THREE.CylinderGeometry(0.045, 0.024, 0.08, 14)), DARK(), { pos: [0, 0.025, 0.21] });
      A(g, 'fzLip', () => rx(new THREE.TorusGeometry(0.044, 0.01, 6, 16)), body(s.a), { pos: [0, 0.025, 0.25], outline: false });
      // the bottle lies along the top, neck forward
      const bottle = () => new THREE.LatheGeometry([[0, 0], [0.042, 0], [0.046, 0.02], [0.046, 0.1], [0.03, 0.14], [0.016, 0.16], [0.016, 0.19], [0, 0.19]].map(([x, y]) => new THREE.Vector2(x, y)), 16).rotateX(HP);
      A(g, 'fzBottle', bottle, C.GLASS(), { pos: [0, 0.09, -0.07], outline: false, shadow: false });
      A(g, 'fzInk', () => rx(new THREE.CylinderGeometry(0.036, 0.036, 0.09, 14)), ink, { pos: [0, 0.09, -0.015], outline: false });
      A(g, 'fzLabel', () => rx(new THREE.CylinderGeometry(0.048, 0.048, 0.04, 16, 1, true)), body(s.a), { pos: [0, 0.09, -0.01], outline: false, shadow: false });
      A(g, 'fzCap', () => rx(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 10)), body(s.a), { pos: [0, 0.09, 0.13] });
      grip();
      muzzle.position.set(0, 0.025, 0.27);
    } else if (kind === 'pipette') {
      A(g, 'ppBody', () => rx(new THREE.CapsuleGeometry(0.038, 0.26, 6, 14)), body(s.c), { pos: [0, 0.03, 0.1] });
      A(g, 'ppBulb', () => new THREE.SphereGeometry(0.052, 14, 12), body(s.a), { pos: [0, 0.035, -0.07], scale: [1, 1, 1.2] });
      A(g, 'ppNeedle', () => rx(new THREE.CylinderGeometry(0.008, 0.014, 0.22, 10)), C.metal(0xd8dde6), { pos: [0, 0.035, 0.36] });
      A(g, 'ppRing', () => rx(new THREE.TorusGeometry(0.04, 0.008, 6, 16)), body(s.a), { pos: [0, 0.03, 0.24], outline: false });
      A(g, 'ppSight', () => new THREE.BoxGeometry(0.012, 0.03, 0.05), DARK(), { pos: [0, 0.075, 0.18] });
      inkTank([0, 0.085, 0.06], 0.16, 0.028);
      grip();
      muzzle.position.set(0, 0.035, 0.48);
    } else if (kind === 'marker') {
      A(g, 'mkBody', () => rx(new THREE.CylinderGeometry(0.062, 0.062, 0.3, 18)), body(s.c), { pos: [0, 0.035, 0.1] });
      A(g, 'mkTip', () => rx(new THREE.CylinderGeometry(0.03, 0.062, 0.08, 18)), body(s.a), { pos: [0, 0.035, 0.29] });
      A(g, 'mkNib', () => rx(new THREE.ConeGeometry(0.03, 0.07, 12)), ink, { pos: [0, 0.035, 0.36] });
      A(g, 'mkCap', () => rx(new THREE.CylinderGeometry(0.066, 0.066, 0.1, 18)), body(s.a), { pos: [0, 0.035, -0.08] });
      A(g, 'mkClip', () => new THREE.BoxGeometry(0.014, 0.012, 0.16), C.metal(0xd8dde6), { pos: [0, 0.1, -0.03] });
      A(g, 'mkStripe', () => rx(new THREE.CylinderGeometry(0.064, 0.064, 0.04, 18, 1, true)), ink, { pos: [0, 0.035, 0.03], outline: false, shadow: false });
      grip(1.05);
      muzzle.position.set(0, 0.035, 0.41);
    } else if (kind === 'airbrush') {
      A(g, 'abBody', () => rx(new THREE.CapsuleGeometry(0.036, 0.24, 6, 14)), C.metal(s.c), { pos: [0, 0.03, 0.08] });
      A(g, 'abCrown', () => rx(new THREE.CylinderGeometry(0.012, 0.022, 0.07, 10)), DARK(), { pos: [0, 0.03, 0.27] });
      A(g, 'abNeedle', () => rx(new THREE.CylinderGeometry(0.004, 0.008, 0.1, 8)), C.metal(0xd8dde6), { pos: [0, 0.03, 0.34] });
      A(g, 'abCup', () => new THREE.CylinderGeometry(0.05, 0.022, 0.07, 16, 1, true), C.GLASS(), { pos: [0, 0.1, 0.12], outline: false, shadow: false });
      A(g, 'abCupInk', () => new THREE.CylinderGeometry(0.042, 0.022, 0.05, 16), ink, { pos: [0, 0.095, 0.12], outline: false });
      A(g, 'abBtn', () => new THREE.CylinderGeometry(0.014, 0.014, 0.03, 10), body(s.a), { pos: [0, 0.07, 0.03] });
      A(g, 'abHose', () => rx(new THREE.TorusGeometry(0.05, 0.008, 6, 16, PI)), body(s.a), { pos: [0, -0.02, -0.06], rot: [0, HP, 0], outline: false });
      grip();
      muzzle.position.set(0, 0.03, 0.4);
    } else if (kind === 'prism') {
      // Spectrum Restorer: a three-sided prism barrel that fades from gray to every colour
      const tex = restoreTexture();
      const prismMat = C.wm('restorer', () => new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.25, metalness: 0.2, clearcoat: 1, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.18 }));
      A(g, 'rsPrism', () => { const p = new THREE.CylinderGeometry(0.068, 0.068, 0.34, 3, 1); p.rotateX(HP); p.rotateZ(PI / 6); return p; }, prismMat, { pos: [0, 0.04, 0.12] });
      A(g, 'rsBandA', () => rx(new THREE.TorusGeometry(0.06, 0.01, 6, 18)), C.metal(0xe8c06a), { pos: [0, 0.04, -0.03], outline: false });
      A(g, 'rsBandB', () => rx(new THREE.TorusGeometry(0.06, 0.01, 6, 18)), C.metal(0xe8c06a), { pos: [0, 0.04, 0.27], outline: false });
      A(g, 'rsNoz', () => rx(new THREE.CylinderGeometry(0.02, 0.034, 0.08, 12)), DARK(), { pos: [0, 0.04, 0.32] });
      const gem = A(g, 'rsGem', () => new THREE.OctahedronGeometry(0.04, 0), C.wm('rsGem', () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 2.6, roughness: 0.2 })), { pos: [0, 0.04, 0.39], scale: [0.8, 0.8, 1.3], outline: false });
      gem.name = 'gem';
      const em = A(g, 'rsEmblem', () => new THREE.CircleGeometry(0.038, 20), C.wm('guardEmblem', () => new THREE.MeshStandardMaterial({ map: emblemTexture('guard'), roughness: 0.4, emissive: 0xffffff, emissiveMap: emblemTexture('guard'), emissiveIntensity: 0.25 })), { pos: [0.066, 0.05, 0.1], rot: [0, HP, 0], outline: false, shadow: false });
      em.name = 'emblem';
      A(g, 'rsEmblemB', () => new THREE.CircleGeometry(0.038, 20), C.wm('guardEmblem'), { pos: [-0.066, 0.05, 0.1], rot: [0, -HP, 0], outline: false, shadow: false });
      inkTank([0, 0.125, 0.06], 0.13, 0.035);
      grip();
      muzzle.position.set(0, 0.04, 0.44);
      const sp = sparkles(C, g, 6, 0.09, [0xff4d5e, 0xffd21a, 0x3cf03c, 0x29b6ff, 0x8e5cff, 0xffffff], [0, 0.04, 0.36]);
      g.userData.tick = (t) => { sp(t); gem.rotation.z = t * 2; gem.material.emissive.setHSL((t * 0.15) % 1, 0.8, 0.6); };
    }
  },

  // ---------------------------------------------------------------- dualies
  dualies(C) {
    const { g, muzzle, spec: s, body, DARK, A, inkTank, grip } = C;
    const kind = s.kind || 'box';
    if (kind === 'box' || kind === 'pinwheel') {
      A(g, 'dBody', () => new THREE.BoxGeometry(0.06, 0.08, 0.18), body(s.c ?? 0xff7a3c), { pos: [0, 0.03, 0.06] });
      A(g, 'dNoz', () => rx(new THREE.CylinderGeometry(0.018, 0.024, 0.08, 10)), DARK(), { pos: [0, 0.04, 0.18] });
      inkTank([0.045, 0.04, 0.04], 0.08, 0.026);
      grip();
      muzzle.position.set(0, 0.04, 0.23);
      if (kind === 'pinwheel') {
        A(g, 'pwPost', () => new THREE.CylinderGeometry(0.006, 0.006, 0.07, 6), DARK(), { pos: [0, 0.1, 0.02] });
        const pw = new THREE.Group(); pw.name = 'pinwheel'; pw.position.set(0, 0.135, 0.03); g.add(pw);
        for (let i = 0; i < 4; i++) {
          A(pw, 'pwBlade', () => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.045, 0.012); sh.lineTo(0.03, 0.04); sh.closePath(); return new THREE.ShapeGeometry(sh); }, C.wm('pw' + i, () => new THREE.MeshStandardMaterial({ color: i % 2 ? s.a : 0xffffff, side: THREE.DoubleSide, roughness: 0.5 })), { rot: [0, 0, (i / 4) * PI * 2], outline: false, shadow: false });
        }
        g.userData.tick = (t, st) => { pw.rotation.z = t * (st?.firing ? 22 : 4); };
      }
    } else if (kind === 'round') {
      A(g, 'flBody', () => new THREE.SphereGeometry(0.045, 14, 12), body(s.c), { pos: [0, 0.03, 0.05], scale: [1, 1, 1.25] });
      A(g, 'flNoz', () => rx(new THREE.CylinderGeometry(0.016, 0.022, 0.05, 10)), body(s.a), { pos: [0, 0.035, 0.12] });
      A(g, 'flFin', () => new THREE.BoxGeometry(0.008, 0.03, 0.05), body(s.a), { pos: [0, 0.075, 0.03] });
      inkTank([0.04, 0.03, 0.03], 0.05, 0.02);
      grip(0.9);
      muzzle.position.set(0, 0.035, 0.16);
    } else if (kind === 'long') {
      A(g, 'duBody', () => new THREE.BoxGeometry(0.055, 0.075, 0.22), body(s.c), { pos: [0, 0.03, 0.07] });
      A(g, 'duBarrel', () => rx(new THREE.CylinderGeometry(0.017, 0.02, 0.16, 12)), DARK(), { pos: [0, 0.042, 0.25] });
      for (const z of [0.2, 0.28]) A(g, 'duRing', () => rx(new THREE.TorusGeometry(0.022, 0.006, 6, 14)), C.metal(s.a), { pos: [0, 0.042, z], outline: false });
      A(g, 'duTrim', () => new THREE.BoxGeometry(0.058, 0.012, 0.2), C.metal(s.a), { pos: [0, 0.07, 0.07], outline: false });
      inkTank([0.042, 0.035, 0.05], 0.09, 0.024);
      grip();
      muzzle.position.set(0, 0.042, 0.34);
    }
  },

  // ---------------------------------------------------------------- rollers
  roller(C) {
    const { g, muzzle, spec: s, body, DARK, ACCENT, A, inkTank, ink } = C;
    const L = s.L ?? 0.92, dw = s.dw ?? 0.7, dr = s.dr ?? 0.13;
    const frame = s.frame != null ? C.metal(s.frame) : DARK();
    A(g, 'rh' + L, () => rx(new THREE.CylinderGeometry(0.019, 0.019, L, 10)), DARK(), { pos: [0, 0, L / 2] });
    A(g, 'rgrip', () => rx(new THREE.CylinderGeometry(0.027, 0.027, 0.16, 10)), ACCENT(), { pos: [0, 0, 0.02] });
    const dz = L + 0.1 + (dr - 0.13) * 0.8;
    A(g, 'rframe' + dw, () => new THREE.BoxGeometry(dw + 0.04, 0.035, 0.05), frame, { pos: [0, 0, L - 0.04] });
    for (const sx of [1, -1]) A(g, 'rarm' + dr, () => new THREE.BoxGeometry(0.035, 0.035, dz - L + 0.1), frame, { pos: [sx * (dw / 2 + 0.01), 0, (L - 0.04 + dz) / 2 + 0.01] });
    const drum = A(g, `rdrum${dw}${dr}`, () => rz(new THREE.CylinderGeometry(dr, dr, dw, 24)), ink, { pos: [0, -0.02, dz] });
    drum.name = 'drum';
    for (const sx of [1, -1]) A(g, `rcap${dr}`, () => rz(new THREE.CylinderGeometry(dr + 0.005, dr + 0.005, 0.045, 24)), body(s.cap ?? 0xf4f1ea), { pos: [sx * (dw / 2 + 0.02), -0.02, dz] });
    inkTank([0, 0.06, L - 0.18], 0.1, 0.035);
    if (s.cage) {
      // a guard arching over the drum + side plates
      A(g, `rcage${dw}`, () => new THREE.CylinderGeometry(dr + 0.05, dr + 0.05, dw + 0.06, 20, 1, true, -HP * 0.9, PI * 0.9).rotateZ(HP), C.metal(s.frame ?? 0x3d4250), { pos: [0, -0.02, dz], outline: false });
      for (const sx of [1, -1]) A(g, 'rplate' + dr, () => rz(new THREE.CylinderGeometry(dr * 0.55, dr * 0.55, 0.05, 6)), DARK(), { pos: [sx * (dw / 2 + 0.05), -0.02, dz] });
    }
    if (s.fins) for (const sx of [1, -1]) A(g, 'rfin', () => new THREE.BoxGeometry(0.012, 0.07, 0.14), body(s.cap), { pos: [sx * 0.05, 0.03, L - 0.3], rot: [0.25, 0, 0] });
    muzzle.position.set(0, 0, dz + 0.02);
  },

  // ---------------------------------------------------------------- brushes
  brush(C) {
    const { g, ink, muzzle, spec: s, body, DARK, ACCENT, A } = C;
    const head = s.head || 'round';
    const L = s.L ?? 0.62;
    if (head === 'round') {
      A(g, 'rh' + L, () => rx(new THREE.CylinderGeometry(0.019, 0.019, L, 10)), DARK(), { pos: [0, 0, L / 2] });
      A(g, 'rgrip', () => rx(new THREE.CylinderGeometry(0.027, 0.027, 0.16, 10)), ACCENT(), { pos: [0, 0, 0.02] });
      A(g, 'bFerrule', () => rx(new THREE.CylinderGeometry(0.06, 0.05, 0.1, 14)), body(0xd9dee8), { pos: [0, 0, L + 0.04] });
      const hd = A(g, 'bHead', () => { const gg = new THREE.SphereGeometry(0.11, 16, 12); gg.scale(1.25, 0.55, 1.6); return gg; }, ink, { pos: [0, 0, L + 0.2] });
      hd.name = 'drum';
      muzzle.position.set(0, 0, L + 0.32);
    } else if (head === 'quill') {
      // a quill: tapered shaft, a little feather vane by the grip, pointed tip
      A(g, 'qShaft' + L, () => rx(new THREE.CylinderGeometry(0.014, 0.022, L, 10)), body(s.c), { pos: [0, 0, L / 2] });
      A(g, 'qVane', () => { const gg = new THREE.SphereGeometry(0.06, 12, 8); gg.scale(0.18, 0.75, 1.9); return gg; }, body(s.a), { pos: [0, 0.03, 0.12], rot: [-0.12, 0, 0] });
      A(g, 'qFerrule', () => rx(new THREE.CylinderGeometry(0.035, 0.028, 0.07, 12)), C.metal(0xe8c06a), { pos: [0, 0, L + 0.02] });
      const hd = A(g, 'qHead', () => { const gg = new THREE.SphereGeometry(0.07, 14, 10); gg.scale(0.85, 0.5, 2.0); return gg; }, ink, { pos: [0, 0, L + 0.14] });
      hd.name = 'drum';
      muzzle.position.set(0, 0, L + 0.26);
    } else if (head === 'broom') {
      A(g, 'brStick' + L, () => rx(new THREE.CylinderGeometry(0.021, 0.021, L, 10)), body(0x9a6a3a), { pos: [0, 0, L / 2] });
      A(g, 'brGrip', () => rx(new THREE.CylinderGeometry(0.028, 0.028, 0.14, 10)), body(s.a), { pos: [0, 0, 0.03] });
      A(g, 'brBind', () => rx(new THREE.CylinderGeometry(0.05, 0.04, 0.08, 12)), body(s.a), { pos: [0, 0, L + 0.02] });
      // straw fans out sideways; ink-soaked tips
      A(g, 'brStraw', () => { const gg = new THREE.CylinderGeometry(0.17, 0.05, 0.22, 16, 1); gg.rotateX(-HP); gg.scale(1, 0.32, 1); return gg; }, body(s.c), { pos: [0, 0, L + 0.17] });
      const hd = A(g, 'brTips', () => { const gg = new THREE.CylinderGeometry(0.18, 0.17, 0.08, 16, 1); gg.rotateX(-HP); gg.scale(1, 0.36, 1); return gg; }, ink, { pos: [0, 0, L + 0.31] });
      hd.name = 'drum';
      muzzle.position.set(0, 0, L + 0.36);
    }
  },

  // ---------------------------------------------------------------- sloshers
  slosher(C) {
    const { g, ink, muzzle, spec: s, body, DARK, ACCENT, A } = C;
    const kind = s.kind || 'bucket';
    if (kind === 'bucket') {
      const c = s.c ?? 0x5bc0ff;
      A(g, 'bkt', () => new THREE.CylinderGeometry(0.14, 0.11, 0.22, 20, 1, true), body(c), { pos: [0, -0.18, 0.08] });
      A(g, 'bktBot', () => new THREE.CircleGeometry(0.11, 20).rotateX(HP), body(c), { pos: [0, -0.29, 0.08], outline: false });
      A(g, 'bktInk', () => new THREE.CircleGeometry(0.13, 20).rotateX(-HP), ink, { pos: [0, -0.1, 0.08], outline: false });
      A(g, 'bktRim', () => rx(new THREE.TorusGeometry(0.14, 0.012, 6, 24)), ACCENT(), { pos: [0, -0.07, 0.08], outline: false });
      A(g, 'bktHandle', () => new THREE.TorusGeometry(0.14, 0.01, 6, 20, PI), DARK(), { pos: [0, -0.07, 0.08], rot: [0, HP, 0], outline: false });
      muzzle.position.set(0, -0.05, 0.2);
    } else if (kind === 'teapot') {
      A(g, 'tpBody', () => new THREE.SphereGeometry(0.11, 18, 14), body(s.c), { pos: [0, -0.19, 0.08], scale: [1, 0.85, 1] });
      A(g, 'tpBand', () => rx(new THREE.TorusGeometry(0.105, 0.012, 6, 24)), body(s.a), { pos: [0, -0.19, 0.08], outline: false });
      A(g, 'tpLid', () => new THREE.SphereGeometry(0.06, 14, 8, 0, PI * 2, 0, HP), body(s.a), { pos: [0, -0.11, 0.08] });
      A(g, 'tpKnob', () => new THREE.SphereGeometry(0.018, 8, 6), body(s.c), { pos: [0, -0.05, 0.08], outline: false });
      A(g, 'tpSpout', () => new THREE.CylinderGeometry(0.014, 0.026, 0.13, 10).rotateX(1.0), body(s.c), { pos: [0, -0.17, 0.21] });
      A(g, 'tpDrop', () => new THREE.SphereGeometry(0.018, 8, 6), ink, { pos: [0, -0.13, 0.27], outline: false });
      A(g, 'tpHandle', () => new THREE.TorusGeometry(0.11, 0.009, 6, 20, PI), DARK(), { pos: [0, -0.07, 0.08], rot: [0, HP, 0], outline: false });
      muzzle.position.set(0, -0.12, 0.28);
    } else if (kind === 'cauldron') {
      const pot = new THREE.LatheGeometry([[0, -0.11], [0.1, -0.11], [0.16, -0.05], [0.165, 0.02], [0.15, 0.08], [0.155, 0.1], [0.14, 0.1]].map(([x, y]) => new THREE.Vector2(x, y)), 22);
      A(g, 'cdPot', () => pot, C.metal(s.c), { pos: [0, -0.2, 0.08] });
      A(g, 'cdInk', () => new THREE.CircleGeometry(0.14, 22).rotateX(-HP), ink, { pos: [0, -0.115, 0.08], outline: false });
      A(g, 'cdRim', () => rx(new THREE.TorusGeometry(0.152, 0.012, 6, 24)), body(s.a), { pos: [0, -0.1, 0.08], outline: false });
      for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2 + 0.5; A(g, 'cdLeg', () => new THREE.CylinderGeometry(0.014, 0.01, 0.06, 6), DARK(), { pos: [Math.cos(a) * 0.08, -0.33, 0.08 + Math.sin(a) * 0.08] }); }
      for (let i = 0; i < 3; i++) A(g, 'cdBub' + i, () => new THREE.SphereGeometry(0.018 + i * 0.006, 8, 6), ink, { pos: [-0.05 + i * 0.05, -0.105, 0.06 + (i % 2) * 0.05], outline: false });
      A(g, 'cdHandle', () => new THREE.TorusGeometry(0.155, 0.01, 6, 20, PI), DARK(), { pos: [0, -0.1, 0.08], rot: [0, HP, 0], outline: false });
      muzzle.position.set(0, -0.06, 0.24);
    } else if (kind === 'watering') {
      A(g, 'wcBody', () => new THREE.CylinderGeometry(0.09, 0.1, 0.18, 18), body(s.c), { pos: [0, -0.2, 0.06] });
      A(g, 'wcTop', () => new THREE.CircleGeometry(0.09, 18).rotateX(-HP), body(s.c), { pos: [0, -0.11, 0.06], outline: false });
      A(g, 'wcBand', () => new THREE.CylinderGeometry(0.102, 0.102, 0.03, 18, 1, true), body(s.a), { pos: [0, -0.26, 0.06], outline: false });
      A(g, 'wcSpout', () => new THREE.CylinderGeometry(0.012, 0.02, 0.28, 10).rotateX(0.95), body(s.c), { pos: [0, -0.17, 0.25] });
      A(g, 'wcRose', () => rx(new THREE.CylinderGeometry(0.04, 0.02, 0.04, 14)), body(s.a), { pos: [0, -0.08, 0.36], rot: [-0.6, 0, 0] });
      A(g, 'wcRoseInk', () => new THREE.CircleGeometry(0.036, 14), ink, { pos: [0, -0.07, 0.38], rot: [-0.6, 0, 0], outline: false });
      A(g, 'wcHandle', () => new THREE.TorusGeometry(0.075, 0.01, 6, 16, PI), DARK(), { pos: [0, -0.1, 0.03], rot: [0, HP, 0], outline: false });
      muzzle.position.set(0, -0.07, 0.39);
    }
  },

  // ---------------------------------------------------------------- blasters
  blaster(C) {
    const { g, muzzle, spec: s, body, DARK, A, inkTank, grip } = C;
    const len = s.len ?? 0.26, r = s.r ?? 0.062, bell = s.bell ?? 0.1;
    const zb = 0.1, bz = zb + len / 2 + bell * 0.7, mz = bz + bell * 0.8;
    A(g, `pBarrel${len}${r}`, () => rx(new THREE.CylinderGeometry(r, r, len, 18)), body(s.c ?? 0x2a3242), { pos: [0, 0.04, zb] });
    A(g, 'pBell' + bell, () => new THREE.SphereGeometry(bell, 18, 14), body(s.a ?? 0xffc93c), { pos: [0, 0.04, bz], scale: [1, 1, 0.8] });
    A(g, 'pMouth' + bell, () => rx(new THREE.CylinderGeometry(bell / 2, bell / 2, 0.04, 16)), DARK(), { pos: [0, 0.04, mz], outline: false });
    inkTank([0, 0.04 + r + 0.035, 0.02], 0.1, 0.055, [0, 0, HP]);
    if (s.ring) for (const z of [zb - len * 0.25, zb + len * 0.25]) A(g, 'pRing' + r, () => rx(new THREE.TorusGeometry(r + 0.004, 0.008, 6, 18)), body(s.a), { pos: [0, 0.04, z], outline: false });
    if (s.bolts) for (const sx of [1, -1]) A(g, 'pBolt', () => { const sh = new THREE.Shape(); sh.moveTo(0, 0.06); sh.lineTo(0.03, 0.01); sh.lineTo(0.012, 0.012); sh.lineTo(0.03, -0.05); sh.lineTo(-0.008, 0.0); sh.lineTo(0.01, -0.002); sh.closePath(); return new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false }); }, body(s.a), { pos: [sx * (r + 0.006), 0.03, zb], rot: [0, sx * HP, 0] });
    grip();
    muzzle.position.set(0, 0.04, mz + 0.03);
  },

  // ---------------------------------------------------------------- splatlings
  splatling(C) {
    const { g, muzzle, spec: s, body, DARK, ACCENT, A, inkTank } = C;
    const n = s.n ?? 6, len = s.len ?? 0.34, drum = s.drum ?? 0.1;
    const zs = 0.25 + len / 2;
    const cluster = (x) => {
      const barrels = new THREE.Group(); barrels.name = 'spinner'; barrels.position.set(x, 0, zs); g.add(barrels);
      const br = s.twin ? 0.032 : 0.045;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * PI * 2;
        A(barrels, `wBar${len}`, () => rx(new THREE.CylinderGeometry(0.016, 0.016, len, 8)), DARK(), { pos: [Math.cos(a) * br, Math.sin(a) * br, 0], outline: false });
      }
      A(barrels, 'wRing' + br, () => new THREE.TorusGeometry(br + 0.015, 0.014, 6, 16), s.a != null ? body(s.a) : ACCENT(), { pos: [0, 0, len / 2 - 0.03], outline: false });
      if (s.whisk) for (let i = 0; i < 3; i++) A(barrels, 'wWire', () => new THREE.TorusGeometry(0.06, 0.004, 4, 20), C.metal(0xd8dde6), { pos: [0, 0, len / 2 + 0.02], rot: [0, (i / 3) * PI, 0], scale: [1, 1.6, 1], outline: false, shadow: false });
    };
    if (s.twin) { cluster(0.045); cluster(-0.045); } else cluster(0);
    A(g, `wDrum${drum}`, () => rx(new THREE.CylinderGeometry(drum, drum, 0.24, 20)), body(s.c ?? 0xff5d8f), { pos: [0, 0, 0.12] });
    inkTank([0, drum + 0.02, 0.1], 0.16, 0.05);
    A(g, 'wHandle', () => new THREE.BoxGeometry(0.04, 0.04, 0.22), DARK(), { pos: [0, drum, -0.02] });
    muzzle.position.set(0, 0, zs + len / 2 + 0.03);
  },

  // ---------------------------------------------------------------- brellas
  brella(C) {
    const { g, ink, muzzle, spec: s, DARK, ACCENT, A } = C;
    const r = s.r ?? 0.55, seg = s.seg ?? 8, h = s.h ?? 0.26, shaft = s.shaft ?? 0.7;
    const cz = shaft * 0.8;
    A(g, 'uShaft' + shaft, () => rx(new THREE.CylinderGeometry(0.015, 0.015, shaft, 8)), DARK(), { pos: [0, 0, shaft * 0.4] });
    A(g, 'uHook', () => new THREE.TorusGeometry(0.05, 0.015, 6, 12, PI), ACCENT(), { pos: [0, -0.05, -0.07], rot: [0, HP, 0] });
    const canopy = new THREE.Group(); canopy.name = 'canopy'; canopy.position.set(0, 0, cz); g.add(canopy);
    A(canopy, `uCanopy${r}${seg}${h}`, () => rx(new THREE.ConeGeometry(r, h, seg, 1, true)), ink, { pos: [0, 0, 0], outline: true });
    const ribL = Math.hypot(r, h);
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * PI * 2 + PI / seg;
      A(canopy, `uRib${r}${h}`, () => new THREE.BoxGeometry(ribL * 1.02, 0.014, 0.014).rotateY(Math.atan2(h, r)), C.wm('rib' + (s.a ?? 0xffffff), () => new THREE.MeshStandardMaterial({ color: s.a ?? 0xffffff, roughness: 0.4 })), { pos: [Math.cos(a) * r / 2, Math.sin(a) * r / 2, 0.005], rot: [0, 0, a], outline: false, shadow: false });
    }
    if (s.rim) A(canopy, 'uRim' + r, () => new THREE.TorusGeometry(r, 0.022, 6, seg, PI * 2).rotateZ(PI / seg), C.metal(s.a ?? 0xc9ced8), { pos: [0, 0, -h / 2], outline: false });
    if (s.frill) for (let i = 0; i < seg; i++) { const a = (i / seg) * PI * 2; A(canopy, 'uFrill', () => new THREE.SphereGeometry(0.03, 8, 6), C.wm('frill', () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 })), { pos: [Math.cos(a) * r, Math.sin(a) * r, -h / 2], scale: [1, 1, 0.6], outline: false, shadow: false }); }
    if (s.spike) A(canopy, 'uSpike', () => rx(new THREE.ConeGeometry(0.03, 0.12, 10)), C.metal(0xc9ced8), { pos: [0, 0, h / 2 + 0.05] });
    else A(canopy, 'uTip', () => new THREE.SphereGeometry(0.03, 8, 6), ACCENT(), { pos: [0, 0, 0.14], outline: false });
    muzzle.position.set(0, 0, cz + 0.16);
  },

  // ---------------------------------------------------------------- chargers
  charger(C) {
    const { g, muzzle, spec: s, body, DARK, ACCENT, A, inkTank } = C;
    const bl = s.barrel ?? 0.64, bd = s.body ?? 0.38;
    const bodyZ = 0.06, front = bodyZ + bd / 2 - 0.02, bz = front + bl / 2;
    A(g, 'lbody' + bd, () => new THREE.BoxGeometry(0.07, 0.1, bd), body(s.c ?? 0xf4f1ea), { pos: [0, 0.02, bodyZ] });
    A(g, 'lbarrel' + bl, () => rx(new THREE.CylinderGeometry(0.02, 0.026, bl, 12)), DARK(), { pos: [0, 0.04, bz] });
    const scope = s.scope ?? true;
    if (scope) {
      const big = scope === 'big';
      const sl = big ? 0.3 : 0.22, sr = big ? 0.042 : 0.032;
      A(g, `lscope${sl}`, () => rx(new THREE.CylinderGeometry(sr, sr, sl, 14)), DARK(), { pos: [0, 0.13, 0.12] });
      A(g, 'llens' + sr, () => new THREE.CircleGeometry(sr * 0.84, 14), C.wm('lens', () => new THREE.MeshBasicMaterial({ color: 0x9fe7ff })), { pos: [0, 0.13, 0.12 + sl / 2 + 0.002], outline: false });
      if (big) for (const z of [0.0, 0.24]) A(g, 'lscopeRing', () => rx(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 14)), body(s.a), { pos: [0, 0.13, z], outline: false });
    } else if (s.bead) {
      A(g, 'lbead', () => new THREE.SphereGeometry(0.012, 8, 6), body(0xffd21a), { pos: [0, 0.07, bz + bl / 2 - 0.04], outline: false });
      A(g, 'lnotch', () => new THREE.BoxGeometry(0.04, 0.03, 0.012), DARK(), { pos: [0, 0.085, 0.02] });
    } else {
      // scopeless: a plain sight rail
      A(g, 'lrail' + bd, () => new THREE.BoxGeometry(0.02, 0.016, bd * 0.8), body(s.a ?? 0x2b2f45), { pos: [0, 0.078, bodyZ] });
    }
    inkTank([0, -0.045, 0.12], 0.18, 0.038);
    A(g, 'lstock', () => new THREE.BoxGeometry(0.05, 0.12, 0.15), s.a != null && s.a !== 0x9fe7ff ? body(s.a) : ACCENT(), { pos: [0, -0.01, bodyZ - bd / 2 - 0.04] });
    if (s.coil) for (let i = 0; i < 5; i++) A(g, 'lcoil', () => rx(new THREE.TorusGeometry(0.034, 0.008, 6, 14)), body(s.a), { pos: [0, 0.04, front + 0.08 + i * (bl - 0.2) / 4], outline: false });
    if (s.bipod) for (const sx of [1, -1]) A(g, 'lbipod', () => new THREE.CylinderGeometry(0.008, 0.008, 0.2, 6), DARK(), { pos: [sx * 0.026, 0.0, bz + bl * 0.3], rot: [1.35, 0, sx * 0.12] });
    muzzle.position.set(0, 0.04, front + bl + 0.01);
  },

  // ---------------------------------------------------------------- stringers
  stringer(C) {
    const { g, ink, muzzle, spec: s, body, DARK, A } = C;
    const R = s.R ?? 0.42, arc = s.arc ?? 0.9;
    const z0 = R * Math.cos(arc) - R + 0.05;
    const limb = (key, R2, arc2, mat, x = 0) => A(g, key, () => {
      const pts = [];
      for (let i = 0; i <= 20; i++) { const a = -arc2 + (i / 20) * arc2 * 2; pts.push(new THREE.Vector3(0, R2 * Math.sin(a), R2 * Math.cos(a) - R2 + 0.05)); }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.02, 6, false);
    }, mat, { pos: [x, 0, 0] });
    limb(R === 0.42 && arc === 0.9 ? 'bowLimb' : `bowLimb${R}${arc}`, R, arc, body(s.c ?? 0x3fd3b0));
    if (s.fan) {
      // a fanned guard of thin limbs either side
      for (const sx of [1, -1]) A(g, 'fanGuard', () => { const gg = new THREE.CircleGeometry(0.16, 16, -0.9, 1.8); gg.rotateY(HP); return gg; }, C.wm('fanG', () => new THREE.MeshStandardMaterial({ color: s.a, side: THREE.DoubleSide, roughness: 0.5, transparent: true, opacity: 0.85 })), { pos: [sx * 0.012, 0, -0.02], outline: false, shadow: false });
    }
    A(g, 'bowGrip', () => new THREE.CylinderGeometry(0.025, 0.025, 0.14, 10), s.a != null && !s.fan ? body(s.a) : DARK(), {});
    const strLen = 2 * R * Math.sin(arc);
    const str = A(g, 'bowString' + strLen.toFixed(3), () => new THREE.CylinderGeometry(0.004, 0.004, strLen, 4), C.wm('str', () => new THREE.MeshBasicMaterial({ color: 0xffffff })), { pos: [0, 0, z0], outline: false, shadow: false });
    str.name = 'string'; str.userData.z0 = z0;
    const al = Math.max(0.6, -z0 + 0.5);
    const arrow = A(g, 'arrow' + al.toFixed(2), () => rx(new THREE.CylinderGeometry(0.008, 0.008, al, 6)), DARK(), { pos: [0, 0, z0 + al / 2], outline: false });
    arrow.name = 'arrow'; arrow.userData.z0 = z0 + al / 2;
    A(arrow, 'arrowTip', () => rx(new THREE.ConeGeometry(0.025, 0.08, 8)), ink, { pos: [0, 0, al / 2 + 0.02], outline: false });
    muzzle.position.set(0, 0, 0.45);
  },

  // ---------------------------------------------------------------- splatanas
  splatana(C) {
    const { g, ink, muzzle, spec: s, body, DARK, ACCENT, A } = C;
    const kind = s.kind || 'katana';
    if (kind === 'katana') {
      A(g, 'kHilt', () => rx(new THREE.CylinderGeometry(0.02, 0.022, 0.18, 10)), DARK(), { pos: [0, 0, 0.0] });
      A(g, 'kGuard', () => new THREE.BoxGeometry(0.16, 0.03, 0.04), ACCENT(), { pos: [0, 0, 0.1] });
      A(g, 'kBlade', () => new THREE.BoxGeometry(0.025, 0.07, 0.62), body(0xe8eef6), { pos: [0, 0, 0.43] });
      A(g, 'kEdge', () => new THREE.BoxGeometry(0.03, 0.025, 0.6), ink, { pos: [0, 0.04, 0.43], outline: false });
      muzzle.position.set(0, 0, 0.74);
    } else if (kind === 'palette') {
      // wooden handle, a cranked neck, a flat rounded blade
      A(g, 'pkHandle', () => rx(new THREE.CapsuleGeometry(0.022, 0.14, 4, 10)), body(s.a), { pos: [0, 0, 0.0] });
      A(g, 'pkFerrule', () => rx(new THREE.CylinderGeometry(0.02, 0.024, 0.04, 10)), C.metal(0xe8c06a), { pos: [0, 0, 0.1] });
      A(g, 'pkNeck', () => new THREE.BoxGeometry(0.012, 0.012, 0.1), C.metal(s.c), { pos: [0, 0.02, 0.15], rot: [-0.45, 0, 0] });
      A(g, 'pkBlade', () => { const sh = new THREE.Shape(); sh.moveTo(-0.045, 0); sh.lineTo(0.045, 0); sh.lineTo(0.04, 0.3); sh.quadraticCurveTo(0, 0.36, -0.04, 0.3); sh.closePath(); const gg = new THREE.ExtrudeGeometry(sh, { depth: 0.01, bevelEnabled: false }); gg.translate(0, 0, -0.005); gg.rotateX(HP); gg.rotateZ(HP); return gg; }, C.metal(s.c), { pos: [0, 0.04, 0.2] });
      A(g, 'pkInk', () => { const gg = new THREE.SphereGeometry(0.05, 12, 8); gg.scale(0.25, 0.9, 1.6); return gg; }, ink, { pos: [0, 0.04, 0.42], outline: false });
      muzzle.position.set(0, 0.04, 0.52);
    } else if (kind === 'cleaver') {
      A(g, 'clHandle', () => rx(new THREE.CylinderGeometry(0.024, 0.026, 0.2, 10)), body(s.a), { pos: [0, 0, 0.0] });
      for (const z of [-0.05, 0.05]) A(g, 'clRivet', () => new THREE.CylinderGeometry(0.008, 0.008, 0.06, 6).rotateZ(HP), C.metal(0xd8dde6), { pos: [0, 0, z], outline: false });
      A(g, 'clBolster', () => rx(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 10)), C.metal(0x9aa3b5), { pos: [0, 0, 0.12] });
      A(g, 'clBlade', () => new THREE.BoxGeometry(0.022, 0.2, 0.52), C.metal(s.c), { pos: [0, 0.07, 0.4] });
      A(g, 'clEdge', () => new THREE.BoxGeometry(0.026, 0.03, 0.5), ink, { pos: [0, 0.165, 0.4], outline: false });
      A(g, 'clHole', () => new THREE.CylinderGeometry(0.022, 0.022, 0.026, 12).rotateZ(HP), DARK(), { pos: [0, 0.1, 0.6], outline: false });
      muzzle.position.set(0, 0.07, 0.68);
    }
  },

  // ---------------------------------------------------------------- hoses (new)
  hose(C) {
    const { g, ink, muzzle, spec: s, body, DARK, A, inkTank, grip } = C;
    const kind = s.kind || 'garden';
    const coil = (key, r, tube, z0, z1, turns, mat, y = 0.0) => A(g, key, () => {
      const pts = [];
      for (let i = 0; i <= turns * 16; i++) { const a = (i / 16) * PI * 2, k = i / (turns * 16); pts.push(new THREE.Vector3(Math.cos(a) * r, y + Math.sin(a) * r, z0 + (z1 - z0) * k)); }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 24, tube, 6, false);
    }, mat, { outline: false });
    if (kind === 'garden') {
      A(g, 'ghBody', () => new THREE.BoxGeometry(0.05, 0.07, 0.16), body(s.c), { pos: [0, 0.035, 0.06] });
      A(g, 'ghNeck', () => rx(new THREE.CylinderGeometry(0.022, 0.026, 0.12, 12)), DARK(), { pos: [0, 0.045, 0.2] });
      A(g, 'ghTip', () => rx(new THREE.CylinderGeometry(0.03, 0.022, 0.06, 14)), body(s.a), { pos: [0, 0.045, 0.28] });
      A(g, 'ghDial', () => rx(new THREE.TorusGeometry(0.03, 0.008, 6, 14)), body(s.a), { pos: [0, 0.045, 0.24], outline: false });
      coil('ghCoil', 0.04, 0.011, -0.03, -0.2, 3, body(s.c), 0.03);
      inkTank([0, 0.1, 0.04], 0.08, 0.026);
      grip();
      muzzle.position.set(0, 0.045, 0.32);
    } else if (kind === 'fire') {
      A(g, 'fhBody', () => rx(new THREE.CylinderGeometry(0.045, 0.05, 0.14, 14)), C.metal(s.a), { pos: [0, 0.04, 0.06] });
      A(g, 'fhNoz', () => rx(new THREE.CylinderGeometry(0.022, 0.042, 0.24, 14)), C.metal(s.a), { pos: [0, 0.04, 0.25] });
      A(g, 'fhLever', () => new THREE.BoxGeometry(0.012, 0.08, 0.02), DARK(), { pos: [0, 0.1, 0.1], rot: [0.5, 0, 0] });
      for (const z of [0.0, 0.12]) A(g, 'fhRing', () => rx(new THREE.TorusGeometry(0.05, 0.008, 6, 16)), DARK(), { pos: [0, 0.04, z], outline: false });
      // the rolled hose rides under the forearm
      A(g, 'fhRoll', () => { const pts = []; for (let i = 0; i <= 48; i++) { const a = (i / 16) * PI * 2, rr = 0.03 + i * 0.0012; pts.push(new THREE.Vector3(0, Math.sin(a) * rr, Math.cos(a) * rr)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.012, 6, false); }, body(s.c), { pos: [0, -0.04, -0.06], outline: false });
      inkTank([0, 0.1, 0.0], 0.06, 0.028);
      grip(1.05);
      muzzle.position.set(0, 0.04, 0.38);
    } else if (kind === 'fog') {
      A(g, 'fgBody', () => rx(new THREE.CapsuleGeometry(0.04, 0.12, 6, 12)), body(s.c), { pos: [0, 0.035, 0.06] });
      A(g, 'fgHead', () => { const gg = new THREE.CylinderGeometry(0.09, 0.03, 0.08, 18, 1, true); gg.rotateX(HP); gg.scale(1, 0.45, 1); return gg; }, body(s.a), { pos: [0, 0.04, 0.2] });
      A(g, 'fgMist', () => { const gg = new THREE.CircleGeometry(0.085, 18); gg.scale(1, 0.42, 1); return gg; }, ink, { pos: [0, 0.04, 0.238], outline: false });
      A(g, 'fgRing', () => rx(new THREE.TorusGeometry(0.04, 0.009, 6, 14)), body(s.a), { pos: [0, 0.035, 0.13], outline: false });
      inkTank([0, 0.1, 0.03], 0.1, 0.034);
      coil('fgCoil', 0.032, 0.009, -0.03, -0.16, 3, body(s.a), 0.03);
      grip();
      muzzle.position.set(0, 0.04, 0.25);
    } else if (kind === 'lance') {
      A(g, 'lnBody', () => new THREE.BoxGeometry(0.05, 0.075, 0.13), body(s.c), { pos: [0, 0.035, 0.04] });
      A(g, 'lnWand', () => rx(new THREE.CylinderGeometry(0.011, 0.014, 0.5, 10)), C.metal(0xd8dde6), { pos: [0, 0.045, 0.35] });
      A(g, 'lnTip', () => rx(new THREE.CylinderGeometry(0.018, 0.012, 0.05, 10)), body(s.a), { pos: [0, 0.045, 0.62] });
      A(g, 'lnGauge', () => rx(new THREE.CylinderGeometry(0.032, 0.032, 0.022, 16)), body(s.a), { pos: [0, 0.1, 0.06], rot: [-HP, 0, 0] });
      A(g, 'lnFace', () => new THREE.CircleGeometry(0.026, 16), C.wm('gaugeFace', () => new THREE.MeshBasicMaterial({ color: 0xf4f1ea })), { pos: [0, 0.112, 0.06], rot: [-HP, 0, 0], outline: false });
      A(g, 'lnNeedle', () => new THREE.BoxGeometry(0.003, 0.002, 0.02), C.wm('gaugeNeedle', () => new THREE.MeshBasicMaterial({ color: 0xe63946 })), { pos: [0.004, 0.114, 0.064], rot: [0, 0.7, 0], outline: false });
      inkTank([0, -0.03, 0.12], 0.08, 0.026);
      coil('lnCoil', 0.03, 0.009, -0.02, -0.14, 2, DARK(), 0.035);
      grip();
      muzzle.position.set(0, 0.045, 0.66);
    }
  },

  // ---------------------------------------------------------------- ringers (new)
  ringer(C) {
    const { g, ink, muzzle, spec: s, body, DARK, A } = C;
    const kind = s.kind || 'halo';
    // rings stand in the y/z plane, held at their near edge; centre ~0.2 ahead of the hand
    const ring = (key, R, tube, mat, x = 0, z = 0.2) => A(g, key, () => new THREE.TorusGeometry(R, tube, 8, 32).rotateY(HP), mat, { pos: [x, 0, z] });
    if (kind === 'halo') {
      ring('rgHalo', 0.17, 0.026, C.metal(s.c));
      ring('rgHaloInk', 0.17, 0.016, ink, 0.0, 0.2).scale.set(1.25, 0.82, 0.82);
      A(g, 'rgWrap', () => rx(new THREE.CylinderGeometry(0.032, 0.032, 0.08, 10)), DARK(), { pos: [0, 0, 0.03] });
      muzzle.position.set(0, 0, 0.2);
    } else if (kind === 'twin') {
      for (const x of [0.024, -0.024]) { ring('rgThin', 0.15, 0.016, C.metal(s.c), x, 0.18); ring('rgThinInk', 0.135, 0.01, ink, x, 0.18); }
      A(g, 'rgWrap2', () => new THREE.BoxGeometry(0.075, 0.04, 0.07), DARK(), { pos: [0, 0, 0.035] });
      muzzle.position.set(0, 0, 0.18);
    } else if (kind === 'saturn') {
      A(g, 'rgPlanet', () => new THREE.SphereGeometry(0.1, 18, 14), body(s.a), { pos: [0, 0, 0.27] });
      A(g, 'rgBand', () => new THREE.SphereGeometry(0.101, 18, 4, 0, PI * 2, PI * 0.42, PI * 0.16), ink, { pos: [0, 0, 0.27], outline: false });
      A(g, 'rgRing', () => { const gg = new THREE.RingGeometry(0.14, 0.24, 36); gg.rotateY(HP); return gg; }, C.wm('saturnRing', () => new THREE.MeshStandardMaterial({ color: s.c, side: THREE.DoubleSide, roughness: 0.4, metalness: 0.4 })), { pos: [0, 0, 0.27], rot: [0.35, 0, 0], outline: false });
      A(g, 'rgHandle', () => rx(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8)), DARK(), { pos: [0, 0, 0.05] });
      muzzle.position.set(0, 0, 0.27);
    }
  },

  // ---------------------------------------------------------------- mallets (new)
  mallet(C) {
    const { g, ink, muzzle, spec: s, body, DARK, A } = C;
    const kind = s.kind || 'tack', L = s.L ?? 0.5;
    if (kind === 'tack') {
      A(g, 'mtHandle' + L, () => rx(new THREE.CylinderGeometry(0.02, 0.024, L, 10)), body(s.c), { pos: [0, 0, L / 2 - 0.06] });
      A(g, 'mtGrip', () => rx(new THREE.CylinderGeometry(0.027, 0.027, 0.12, 10)), body(s.a), { pos: [0, 0, 0.0] });
      A(g, 'mtHead', () => new THREE.CylinderGeometry(0.05, 0.05, 0.2, 16), C.metal(0x9aa3b5), { pos: [0, 0, L - 0.04] });
      for (const sy of [1, -1]) A(g, 'mtFace', () => new THREE.CylinderGeometry(0.052, 0.052, 0.03, 16), ink, { pos: [0, sy * 0.1, L - 0.04], outline: false });
      muzzle.position.set(0, 0.12, L - 0.04);
    } else if (kind === 'can') {
      A(g, 'msHandle' + L, () => rx(new THREE.CylinderGeometry(0.022, 0.026, L, 10)), DARK(), { pos: [0, 0, L / 2 - 0.06] });
      A(g, 'msGrip', () => rx(new THREE.CylinderGeometry(0.029, 0.029, 0.14, 10)), body(s.a), { pos: [0, 0, 0.0] });
      A(g, 'msCan', () => new THREE.CylinderGeometry(0.1, 0.1, 0.24, 20), C.metal(s.c), { pos: [0, 0, L + 0.02] });
      A(g, 'msLabel', () => new THREE.CylinderGeometry(0.102, 0.102, 0.12, 20, 1, true), body(s.a), { pos: [0, 0, L + 0.02], outline: false });
      for (const sy of [1, -1]) A(g, 'msRim', () => new THREE.TorusGeometry(0.098, 0.01, 6, 20).rotateX(HP), DARK(), { pos: [0, sy * 0.12, L + 0.02], outline: false });
      A(g, 'msInk', () => new THREE.CylinderGeometry(0.09, 0.09, 0.02, 20), ink, { pos: [0, 0.125, L + 0.02], outline: false });
      for (let i = 0; i < 3; i++) A(g, 'msDrip' + i, () => new THREE.CapsuleGeometry(0.012, 0.03 + i * 0.015, 4, 6), ink, { pos: [Math.cos(i * 2.1) * 0.1, 0.08 - i * 0.012, L + 0.02 + Math.sin(i * 2.1) * 0.1], outline: false });
      muzzle.position.set(0, 0.15, L + 0.02);
    } else if (kind === 'anchor') {
      // Tidebreaker: a salt-worn anchor. Shank = handle, flukes = the head.
      const iron = C.wm('tbIron', () => new THREE.MeshStandardMaterial({ color: 0x86a3a0, roughness: 0.7, metalness: 0.45 }));
      const salt = C.wm('tbSalt', () => new THREE.MeshStandardMaterial({ color: 0xd8d0b8, roughness: 0.95 }));
      const sea = glowMat(0x5ff0e0, 2.4);
      A(g, 'tbRing', () => new THREE.TorusGeometry(0.05, 0.014, 8, 20).rotateY(HP), iron, { pos: [0, 0, -0.1] });
      A(g, 'tbShank' + L, () => rx(new THREE.CylinderGeometry(0.03, 0.036, L, 10)), iron, { pos: [0, 0, L / 2 - 0.05] });
      A(g, 'tbStock', () => rz(new THREE.CylinderGeometry(0.016, 0.016, 0.26, 8)), C.wm('tbWood', () => new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.85 })), { pos: [0, 0, 0.12] });
      // rope wrapped around the shank
      A(g, 'tbRope', () => { const pts = []; for (let i = 0; i <= 80; i++) { const a = (i / 10) * PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * 0.034, Math.sin(a) * 0.034, 0.2 + i * 0.0022)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.007, 5, false); }, salt, { outline: false });
      // crown + curved flukes sweeping back toward the handle
      const hz = L - 0.02;
      A(g, 'tbCrown', () => new THREE.SphereGeometry(0.06, 14, 10), iron, { pos: [0, 0, hz] });
      A(g, 'tbArms', () => { const pts = []; for (let i = 0; i <= 24; i++) { const a = -1.25 + (i / 24) * 2.5; pts.push(new THREE.Vector3(0, Math.sin(a) * 0.2, -Math.cos(a) * 0.2 + 0.2)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.034, 8, false); }, iron, { pos: [0, 0, hz - 0.2] });
      for (const sy of [1, -1]) {
        const tip = new THREE.Vector3(0, Math.sin(1.25) * 0.2 * sy, hz - 0.2 - Math.cos(1.25) * 0.2 + 0.2);
        A(g, 'tbFluke', () => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.075, -0.03); sh.lineTo(0.0, 0.115); sh.lineTo(-0.075, -0.03); sh.closePath(); const gg = new THREE.ExtrudeGeometry(sh, { depth: 0.018, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 }); gg.translate(0, 0, -0.009); gg.rotateY(HP); return gg; }, iron, { pos: [tip.x, tip.y, tip.z], rot: [sy > 0 ? -0.35 : PI + 0.35, 0, 0] });
        A(g, 'tbGlint', () => new THREE.OctahedronGeometry(0.028, 0), sea, { pos: [tip.x, tip.y + sy * 0.04, tip.z - 0.02], outline: false });
        // verdigris patches on the arms
        A(g, 'tbVerd', () => { const s2 = new THREE.SphereGeometry(0.03, 8, 6); s2.scale(1, 0.5, 1.4); return s2; }, C.wm('tbVerdMat', () => new THREE.MeshStandardMaterial({ color: 0x9fd6c4, roughness: 0.9 })), { pos: [0, Math.sin(0.7) * 0.2 * sy, hz - 0.2 - Math.cos(0.7) * 0.2 + 0.2], outline: false, shadow: false });
      }
      // sea-glass band + compass emblem on the crown
      A(g, 'tbBand', () => rx(new THREE.TorusGeometry(0.034, 0.008, 6, 16)), sea, { pos: [0, 0, hz - 0.08], outline: false });
      for (const sx of [1, -1]) A(g, 'tbCompass', () => new THREE.CircleGeometry(0.05, 20), C.wm('compassEmblem', () => new THREE.MeshStandardMaterial({ map: emblemTexture('compass'), roughness: 0.4, emissive: 0xffffff, emissiveMap: emblemTexture('compass'), emissiveIntensity: 0.3 })), { pos: [sx * 0.061, 0, hz], rot: [0, sx * HP, 0], outline: false, shadow: false });
      // barnacles
      for (let i = 0; i < 5; i++) A(g, 'tbBarn', () => new THREE.ConeGeometry(0.012, 0.014, 6), salt, { pos: [Math.cos(i * 2.4) * 0.026, Math.sin(i * 2.4) * 0.026, 0.45 + i * 0.05], rot: [Math.cos(i * 2.4) * 1.2, 0, -Math.sin(i * 2.4) * 1.2], outline: false, shadow: false });
      muzzle.position.set(0, 0.2, hz - 0.08);
      const sp = sparkles(C, g, 5, 0.12, [0x5ff0e0, 0xb8fff6, 0xffffff], [0, 0, hz - 0.05]);
      g.userData.tick = (t) => { sp(t); sea.emissiveIntensity = 2.0 + Math.sin(t * 2.2) * 0.6; };
    }
  },
};

