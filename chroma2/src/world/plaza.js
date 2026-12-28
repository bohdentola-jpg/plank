// Prism Plaza: the hub, a terraced harbour square at sunset. A sunken court with
// a giant chameleon fountain, shop arcades with walkable galleries on top, a
// footbridge, the Clash Tower at the head of a grand stair, a monorail, a practice
// yard on the seafront and a quiet back alley. Shop interiors are rooms built
// underneath. Twelve golden drips are hidden in the high places.
import * as THREE from 'three';
import { Level } from './level.js';
import { PaintSystem, makeNoiseTexture } from './paint.js';
import { levelMaterials } from './materials.js';
import { extraMaterials } from './stages/kit.js';
import { signTexture } from './textures.js';
import { Arch, FIN, archMaterial, archTime, neonSign, festoon, chamfer, cylGeo, ringGeo, ballGeo } from './arch.js';
import { mesh as surfaceNets, smin, sph, ell, cone, torus } from '../actors/sdf.js';
import { buildWeaponModel, Dripkin, randomLook } from '../actors/character.js';
import { SHOWCASE_IDS, WEAPONS } from '../actors/weapons.js';
import { HATS, CLOTHES, SHOES } from '../actors/gear.js';
import { rng } from '../util.js';
import { buildIslandSurround } from './seaside.js';
import { addSecretPassage, addDumpster, buildCoveDecor } from './cove.js';

const UNDER = -60;    // interiors live in rooms below the plaza
const TOWER_TOP = 96; // Clash Tower roof (the crown goes higher)
const GAL = 5;        // gallery deck height
const COURT = { x: 13, z0: -8, z1: 18, y: -1.5 };
const FZ = 5;         // fountain centre

export const PLAZA_SPOTS = {
  spawn: new THREE.Vector3(0, 0, 21.5),
  tower: new THREE.Vector3(0, 1.5, -29.2),
  weaponDoor: new THREE.Vector3(28.8, 0, -14),
  gearDoor: new THREE.Vector3(28.8, 0, 10),
  manhole: new THREE.Vector3(-41, 0, 19),
  yard: new THREE.Vector3(0, 0, 34),
  home: new THREE.Vector3(27.6, 0, 31), // Prism Heights: the player's front door
};
// hidden collectibles, mostly up high: paint a wall and climb, or zip
export const GOLDEN_DRIPS = [
  [0, GAL, 26.5], [38, 13, -14], [38, 12, 11], [-38, 13.5, -15], [-38, 12, 6], [-30, 17, -39], [30, 15, -39], [38, 13, 37],
  [9.6, 10, -38], [-45.6, 0, 18.4], [-13.5, 5.6, 43], [0, 3.35, FZ - 1.9],
];

// Room descriptors (centre, size). Entry point is just inside the south wall.
export const ROOMS = {
  weapons: { cx: 0, cz: 0, w: 18, d: 14, h: 5.2, name: 'BLASTWORKS', accent: '#ff7a00', door: PLAZA_SPOTS.weaponDoor, doorYaw: -Math.PI / 2 },
  gear: { cx: 34, cz: 0, w: 20, d: 15, h: 5.2, name: 'SCALE & THREAD', accent: '#00d8c0', door: PLAZA_SPOTS.gearDoor, doorYaw: -Math.PI / 2 },
};
for (const r of Object.values(ROOMS)) {
  r.entry = new THREE.Vector3(r.cx, UNDER, r.cz + r.d / 2 - 1.6);
  r.exit = new THREE.Vector3(r.cx, UNDER, r.cz + r.d / 2 - 0.4);
}
ROOMS.weapons.counter = new THREE.Vector3(0, UNDER, -3.2);
ROOMS.weapons.clerk = new THREE.Vector3(0, UNDER, -5.25); // tail clear of the riser behind
ROOMS.weapons.pedestal = new THREE.Vector3(-4.5, UNDER, 0.5);
ROOMS.gear.counter = new THREE.Vector3(34 + 3, UNDER, -3.6);
ROOMS.gear.clerk = new THREE.Vector3(34 + 3, UNDER, -5.8);
ROOMS.gear.tryOn = new THREE.Vector3(34, UNDER, 1.2);
ROOMS.gear.salon = new THREE.Vector3(34 - 7, UNDER, -4.2);
ROOMS.gear.stylist = new THREE.Vector3(34 - 7.8, UNDER, -5.9);

const TREES = [[-17.5, -13], [17.5, -13], [-17.8, 5], [17.8, 5], [-18.5, 31], [18.5, 31]];
const LAMPS = [[-14.4, -9.4], [14.4, -9.4], [-14.4, 19.2], [14.4, 19.2], [-14.6, -0.5], [14.6, -0.5], [-14.6, 11], [14.6, 11], [-8, 31.5], [8, 31.5]];
const COLUMNS = [-25, -19.5, -7.5, -1, 3.4, 17, 23.2];
const TRIM = 0xf6ecdd, NAVY = 0x262d44, CORAL = 0xff6f5e, TEAL = 0x1fb5a4, SUN = 0xffc23d, VIOLET = 0x8d6bf0;

export function buildPlaza(scene, renderer, env) {
  const paint = new PaintSystem({ size: 2048, tpm: 7 });
  paint.uniforms.uNoise.value = makeNoiseTexture(256);
  const level = new Level(paint);
  level.killY = -200;
  const B = (min, max, o = {}) => level.box(min, max, o);
  const solid = (x0, y0, z0, x1, y1, z1) => B([x0, y0, z0], [x1, y1, z1], { render: false, paintable: false });
  const { x: CX, z0: C0, z1: C1, y: CY } = COURT;
  // ---- ground around the court, then the court's terraces
  const G = { mat: 'tiles' };
  B([-48, -3, -48], [48, 0, C0], G); B([-48, -3, C1], [48, 0, 50], G); B([-48, -3, C0], [-CX, 0, C1], G); B([CX, -3, C0], [48, 0, C1], G);
  for (let k = 1; k <= 3; k++) {
    const y = -0.375 * k, a = k - 1, o = { mat: 'stone', color: k % 2 ? 0xffeedd : 0xf6d9c4 };
    B([-CX + a, -3, C0 + a], [CX - a, y, C0 + a + 1], o); B([-CX + a, -3, C1 - a - 1], [CX - a, y, C1 - a], o);
    B([-CX + a, -3, C0 + a + 1], [-CX + a + 1, y, C1 - a - 1], o); B([CX - a - 1, -3, C0 + a + 1], [CX - a, y, C1 - a - 1], o);
  }
  B([-CX + 3, -3, C0 + 3], [CX - 3, CY, C1 - 3], { mat: 'floor', color: 0xcfe6ee });
  // performance deck that juts into the court
  B([-5.5, -3, C0], [5.5, 0.02, -3.4], { mat: 'planks', color: 0xf0d6be });
  // fountain: collision hugs the round basin and the statue's tiers
  for (const [hx, hz] of [[4.15, 1.2], [3.85, 2.2], [3.3, 2.9], [2.9, 3.3], [2.2, 3.85], [1.2, 4.15]]) solid(-hx, CY, FZ - hz, hx, CY + 0.72, FZ + hz);
  solid(-1.75, CY + 0.7, FZ - 1.75, 1.75, 0.9, FZ + 1.75); solid(-1.3, 0.9, FZ - 2.3, 1.3, 3.3, FZ + 1.5);
  // ---- the tower's terrace and grand stair
  const T = { mat: 'stone', color: 0xfff0e2 };
  B([-13, 0, -30], [13, 1.5, -20.5], T);
  B([-9.5, 0, -20.5], [9.5, 1.125, -19.5], T); B([-9.5, 0, -19.5], [9.5, 0.75, -18.5], T); B([-9.5, 0, -18.5], [9.5, 0.375, -17.5], T);
  level.ramp([-13, 0, -20.5], [-9.5, 1.5, -16.8], '-z', { mat: 'planks', color: 0xe9d0ba }); level.ramp([9.5, 0, -20.5], [13, 1.5, -16.8], '-z', { mat: 'planks', color: 0xe9d0ba });
  // ---- Clash Tower podium; the glass above is decor
  B([-11, 0, -48], [11, 10, -30], { mat: 'metal', color: 0x4c5580 });
  B([-8, 10, -45], [8, TOWER_TOP, -32], { render: false, paintable: false });
  // ---- city blocks
  const wall = (c) => ({ mat: 'plain', color: c, topMat: 'concrete' });
  B([-46, 0, -48], [-14, 17, -30], { mat: 'brick', color: 0xffe0d2, topMat: 'concrete' });
  B([14, 0, -48], [46, 15, -30], wall(0xffeccb));
  B([30, 0, -26], [48, 13, -3], { mat: 'brick', color: 0xffe6d4, topMat: 'concrete' });
  B([30, 0, 2], [48, 12, 22], wall(0xc4f2e8));
  B([30, 0, -3], [48, 9.5, 2], wall(0xf2e2d0));
  B([-48, 0, -26], [-30, 13.5, -4], wall(0xcddcff));
  B([-48, 0, -4], [-30, 12, 16], { mat: 'brick', color: 0xf6e2ff, topMat: 'concrete' });
  // the alley runs between this block and the next (z 16..22); the block's south strip is hollow (cove.js)
  B([-48, 0, 22], [-28, 14, 48], { mat: 'brick', color: 0xffe2a6, topMat: 'concrete' });
  B([-48, 3.2, 48], [-28, 14, 50], { mat: 'brick', color: 0xffe2a6, topMat: 'concrete' });
  B([-48, 0, 49.4], [-28.35, 3.2, 50], { mat: 'brick', color: 0xffe2a6 });
  B([28, 0, 22], [48, 13, 50], wall(0xffd9e0));
  B([-31.5, 0, 16.6], [-30.2, 1.6, 18.4], { mat: 'container', color: 0x4f9a7a });
  B([-36, 0, 20.4], [-34.4, 1.1, 21.9], { mat: 'wood' }); B([-36, 1.1, 20.6], [-34.9, 2.0, 21.7], { mat: 'wood' });
  // ---- galleries over the shopfronts, joined by the footbridge
  const deck = { mat: 'planks', color: 0xe9d0ba, bottom: true };
  for (const s of [-1, 1]) {
    const a = s < 0 ? -30 : 23, b = s < 0 ? -23 : 30;
    B([a, GAL - 0.45, -26], [b, GAL, 22], deck); B([s < 0 ? -28 : 23, GAL - 0.45, 22], [s < 0 ? -23 : 28, GAL, 28], deck);
    for (const z of COLUMNS) { const cx = s * 23.45; B([cx - 0.45, 0, z - 0.45], [cx + 0.45, GAL - 0.45, z + 0.45], { mat: 'stone', color: 0xfff0e2 }); }
    // ramps up from the square
    if (s < 0) { level.ramp([-23, 0, 21], [-14, GAL, 24], '-x', { mat: 'planks', color: 0xe9d0ba }); level.ramp([-23, 0, -26], [-14.5, GAL, -23], '-x', { mat: 'planks', color: 0xe9d0ba }); }
    else { level.ramp([14, 0, 21], [23, GAL, 24], '+x', { mat: 'planks', color: 0xe9d0ba }); level.ramp([14.5, 0, -26], [23, GAL, -23], '+x', { mat: 'planks', color: 0xe9d0ba }); }
  }
  B([-23, GAL - 0.45, 25], [23, GAL, 28], deck);
  for (const x of [-11.5, 11.5]) B([x - 0.5, 0, 26], [x + 0.5, GAL - 0.45, 27], { mat: 'stone', color: 0xfff0e2 });
  // ---- planters with trees, benches round them
  for (const [x, z] of TREES) B([x - 1.5, 0, z - 1.5], [x + 1.5, 0.6, z + 1.5], { mat: 'stone', color: 0xffe9d6 });
  // solid street furniture (visuals in decor)
  for (const [x, z] of LAMPS) solid(x - 0.2, 0, z - 0.2, x + 0.2, 4.6, z + 0.2);
  solid(-1.7, 0, -5.4, 1.7, 1.0, -4.5); for (const x of [-4.6, 4.6]) solid(x - 0.6, 0, -6.2, x + 0.6, 2.5, -5);
  for (const [x, z] of [[-26.4, -13], [-26.4, -9], [-26.4, -5]]) solid(x - 0.55, 0, z - 0.55, x + 0.55, 0.8, z + 0.55);
  for (const [x, z] of [[29.4, -1.8], [29.4, -0.5], [29.4, 0.8]]) solid(x - 0.5, 0, z - 0.55, x + 0.5, 2.2, z + 0.55);
  for (const z of [29.05, 32.95]) solid(27.2, 0, z - 0.4, 28, 0.7, z + 0.4);
  // ---- practice yard (south, on the seafront)
  B([-16, 0, 36], [16, 0.6, 46], { mat: 'metal', color: 0x8fa3d8 });
  B([-16, 0.6, 44.6], [16, 3.6, 46], { mat: 'plain', color: 0xf3f0ff });
  B([-4, 0.6, 39.5], [-1, 2.2, 40.5], { mat: 'container', color: 0x4a8fe0 });
  B([3, 0.6, 38.5], [6, 1.6, 41.5], { mat: 'container', color: 0xffa23c });
  B([-15, 0.6, 41.5], [-12, 5.6, 44.6], { mat: 'container', color: 0xff6f8e }); B([12, 0.6, 41.5], [15, 4.2, 44.6], { mat: 'container', color: 0x35b8a8 });
  level.ramp([-16, 0, 34], [-12, 0.6, 36], '+z', { mat: 'planks', color: 0xe9d0ba }); level.ramp([12, 0, 34], [16, 0.6, 36], '+z', { mat: 'planks', color: 0xe9d0ba });
  B([-12, 0, 35.4], [12, 0.6, 36], { mat: 'metal', color: 0x6d7fb8 });
  B([-28, 0, 46], [-16, 1.1, 48], { mat: 'stone' }); B([16, 0, 46], [28, 1.1, 48], { mat: 'stone' });
  // world boundary
  for (const [a, b] of [[[-49, 0, -49], [-48, 30, 48.12]], [[-49, 3.0, 48.12], [-48, 30, 49.28]], [[-49, 0, 49.28], [-48, 30, 51]], [[48, 0, -49], [49, 30, 51]], [[-49, 0, 50], [49, 30, 51]], [[-49, 0, -49], [49, 30, -48]]]) B(a, b, { render: false, paintable: false });
  addSecretPassage(B, level);
  addDumpster(B);

  // ---- shop interiors (underground rooms)
  for (const r of Object.values(ROOMS)) buildRoom(level, r);
  const W = ROOMS.weapons, Gr = ROOMS.gear;
  B([W.cx - 4, UNDER, W.cz - 3.8], [W.cx + 4, UNDER + 1.1, W.cz - 2.9], { mat: 'planks', color: 0xd8a888 });
  B([W.cx - 8.6, UNDER, W.cz - 6.6], [W.cx + 8.6, UNDER + 0.5, W.cz - 5.9], { mat: 'planks', color: 0xc99a80 }); // clerk riser
  for (const sx of [-1, 1]) B([W.cx + sx * 8.6 - 0.4, UNDER, W.cz - 5], [W.cx + sx * 8.6 + 0.4, UNDER + 1.0, W.cz + 4.5], { mat: 'planks', color: 0xd8a888 }); // low shelves
  B([Gr.cx + 0.5, UNDER, Gr.cz - 4.2], [Gr.cx + 6.5, UNDER + 1.1, Gr.cz - 3.3], { mat: 'plain', color: 0xf4fffb });
  B([Gr.cx - 9.6, UNDER, Gr.cz - 6.9], [Gr.cx - 6, UNDER + 0.3, Gr.cz - 2.5], { mat: 'floor', color: 0xffd6e4 }); // salon corner
  for (const sx of [-1, 1]) B([Gr.cx + sx * 9.6 - 0.4, UNDER, Gr.cz - 1.5], [Gr.cx + sx * 9.6 + 0.4, UNDER + 1.0, Gr.cz + 5.5], { mat: 'plain', color: 0xffe9ee });

  level.build();
  paint.finalize();
  paint.bakeAO((p) => level.sdf(p));
  const mats = { ...levelMaterials(paint, level), ...extraMaterials(paint, ['planks', 'stone', 'metal']) };
  level.buildMeshes(mats, scene);
  const decor = buildPlazaDecor(scene, env);
  const interiors = buildInteriorDecor(scene);
  return { level, paint, mats, decor, interiors, bounds: { minX: -46, maxX: 46, minZ: -46, maxZ: 48 } };
}

function buildRoom(level, r) {
  const { cx, cz, w, d, h } = r;
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y = UNDER;
  level.box([x0 - 0.6, y - 1, z0 - 0.6], [x1 + 0.6, y, z1 + 0.6], { mat: 'planks', color: cx ? 0xf3e6da : 0xe8cdb6 });
  level.box([x0 - 0.6, y, z0 - 0.6], [x0, y + h, z1 + 0.6], { mat: 'wallpaper', color: 0xfff3e0 });
  level.box([x1, y, z0 - 0.6], [x1 + 0.6, y + h, z1 + 0.6], { mat: 'wallpaper', color: 0xfff3e0 });
  level.box([x0, y, z0 - 0.6], [x1, y + h, z0], cx ? { mat: 'wallpaper', color: 0xbfe9e2 } : { mat: 'brick', color: 0xe9d9d2 });
  level.box([x0, y, z1], [x1, y + h, z1 + 0.6], { mat: 'wallpaper', color: 0xffe9d0 });
  level.box([x0 - 0.6, y + h, z0 - 0.6], [x1 + 0.6, y + h + 0.5, z1 + 0.6], { mat: 'wallpaper', color: 0xf8f0e8, bottom: true, paintable: false, skip: ['top'] });
}


const lambert = (c, r = 0.6, m = 0.1, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...extra });
const HALF = Math.PI / 2;

// ---------------------------------------------------------------- wall art
// Big layered street mural: colour fields, a chameleon eye, halftone and lettering.
function muralTexture(seed, words, w = 1024, h = 512) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'), R = rng(seed), P = [['#ff2e88', '#ffd21a', '#19d3c5', '#3a2bd8'], ['#ff7a00', '#8d3bff', '#3cf0a0', '#ff2e88'], ['#1e9bff', '#ffd21a', '#ff4f6d', '#12c48b']][seed % 3];
  const blob = (cx, cy, r, col, k = 9, wob = 0.3) => {
    const pts = Array.from({ length: k }, (_, i) => { const a = i / k * 6.283, q = r * (1 - wob / 2 + R() * wob); return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]; });
    x.fillStyle = col; x.beginPath(); pts.forEach((p, i) => { const n = pts[(i + 1) % k], m = [(p[0] + n[0]) / 2, (p[1] + n[1]) / 2]; if (!i) { const l = pts[k - 1]; x.moveTo((l[0] + p[0]) / 2, (l[1] + p[1]) / 2); } x.quadraticCurveTo(p[0], p[1], m[0], m[1]); }); x.fill();
  };
  for (let i = 0; i < 9; i++) blob(w * (0.12 + R() * 0.76), h * (0.25 + R() * 0.5), 80 + R() * 120, P[i % 4]);
  for (let i = 0; i < 9; i++) { const dx = w * (0.1 + R() * 0.8), l = 40 + R() * 120, r = 5 + R() * 7; x.fillStyle = P[Math.floor(R() * 4)]; x.beginPath(); x.roundRect(dx, h * 0.6, r * 2, l, r); x.fill(); }
  x.save(); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(255,255,255,.28)';
  for (let j = 0; j < 20; j++) for (let i = 0; i < 44; i++) { const r = 8 * (1 - j / 20); x.beginPath(); x.arc(i * 24 + (j % 2) * 12, h - j * 18, r, 0, 7); x.fill(); } x.restore();
  const ex = w * (seed % 2 ? 0.84 : 0.16), ey = h * 0.42; blob(ex, ey, 98, '#1b1530', 14, 0.05); blob(ex, ey, 86, P[(seed + 1) % 4], 14, 0.05); x.fillStyle = '#fff'; x.beginPath(); x.arc(ex, ey, 46, 0, 7); x.fill(); x.fillStyle = '#1b1530'; x.beginPath(); x.ellipse(ex, ey, 30, 18, 0, 0, 7); x.fill();
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  words.forEach((word, i) => {
    let fs = words.length > 1 ? 150 : 190; const F = () => { x.font = `${fs}px "Rubik Wet Paint", "Rubik Mono One", "Arial Black", sans-serif`; }; F(); const m = x.measureText(word).width; if (m > w * 0.62) { fs *= w * 0.62 / m; F(); }
    x.save(); x.translate(w * (seed % 2 ? 0.42 : 0.58), h * (words.length > 1 ? 0.33 + i * 0.32 : 0.48)); x.rotate(-0.06 + R() * 0.04);
    x.lineWidth = fs * 0.22; x.strokeStyle = '#1b1530'; x.strokeText(word, 6, 8); x.lineWidth = fs * 0.12; x.strokeStyle = '#fff'; x.strokeText(word, 0, 0); x.fillStyle = P[(i + 1) % 4]; x.fillText(word, 0, 0); x.restore();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// a strip of posters in one texture (one draw call per wall)
const POSTERS = [['TURF', 'RUSH TONIGHT', '#ff7a00'], ['BOPBOT', 'WORLD TOUR', '#19b8a8'], ['DRIP', 'COLD BREW', '#ff2e88'], ['NEON', 'NIGHT MARKET', '#7a4bff'], ['GLOOP', 'FEST 9', '#f2b200'], ['HUE', 'STREET DANCE', '#1e6bff']];
function posterStrip(list) {
  const n = list.length, c = document.createElement('canvas'); c.width = 256 * n; c.height = 384; const x = c.getContext('2d');
  list.forEach((k, i) => {
    const [a, b, col] = POSTERS[k % POSTERS.length], R = rng(k * 13 + 5), ox = i * 256; x.save(); x.beginPath(); x.rect(ox + 6, 4, 244, 376); x.clip();
    x.fillStyle = col; x.fillRect(ox, 0, 256, 384); x.fillStyle = 'rgba(255,255,255,.2)'; for (let s = 0; s < 12; s++) { x.save(); x.translate(ox + 128, 150); x.rotate(s / 12 * 6.283); x.beginPath(); x.moveTo(0, 0); x.lineTo(-26, 330); x.lineTo(26, 330); x.fill(); x.restore(); }
    x.fillStyle = '#fff7e8'; x.beginPath(); x.arc(ox + 128, 148, 84, 0, 7); x.fill();
    // a little chameleon head in profile
    x.fillStyle = col; x.beginPath(); x.ellipse(ox + 120, 160, 52, 40, -0.15, 0, 7); x.fill(); x.beginPath(); x.moveTo(ox + 86, 140); x.quadraticCurveTo(ox + 96, 78 - R() * 12, ox + 142, 120); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(ox + 136, 146, 19, 0, 7); x.fill(); x.fillStyle = '#1b1530'; x.beginPath(); x.arc(ox + 141, 146, 9, 0, 7); x.fill(); x.lineWidth = 5; x.strokeStyle = '#1b1530'; x.lineCap = 'round'; x.beginPath(); x.moveTo(ox + 140, 178); x.quadraticCurveTo(ox + 160, 182, ox + 168, 166); x.stroke();
    x.textAlign = 'center'; x.fillStyle = '#fff'; let fs = 58; x.font = `900 ${fs}px "Unbounded", sans-serif`; const m = x.measureText(a).width; if (m > 220) { fs *= 220 / m; x.font = `900 ${fs}px "Unbounded", sans-serif`; } x.fillText(a, ox + 128, 306); x.font = '700 24px "Rubik", sans-serif'; x.fillStyle = '#1b1530'; x.fillText(b, ox + 128, 344); x.restore();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ---------------------------------------------------------------- the statue: a chameleon wound round a paint drop
function statueGeometry() {
  const tail = []; for (let i = 0; i <= 26; i++) { const t = i / 26, a = 2.4 + t * 7.4, r = 0.95 * (1 - t * 0.82); tail.push([-1.75 + Math.cos(a) * r, 1.55 + Math.sin(a) * r, 0, 0.3 * (1 - t * 0.68)]); }
  const f = (x, y, z) => {
    const az = Math.abs(z);
    let d = cone(x, y, z, [-0.95, 2.35, 0], [0.75, 2.95, 0], 0.66, 0.74);                       // body
    d = smin(d, cone(x, y, z, [0.7, 2.95, 0], [1.35, 3.45, 0], 0.6, 0.58), 0.35);              // neck
    let hd = ell(x, y, z, 1.72, 3.62, 0, 0.88, 0.66, 0.62); hd = smin(hd, ell(x, y, z, 2.35, 3.4, 0, 0.5, 0.36, 0.4), 0.3); // head + snout
    hd = smin(hd, cone(x, y, z, [1.6, 4.05, 0], [0.45, 5.0, 0], 0.42, 0.12), 0.45);            // casque
    d = smin(d, hd, 0.3);
    d = Math.max(d, -(ell(x, y, az, 2.3, 3.28, 0.32, 0.62, 0.035, 0.3)));                       // mouth line
    d = smin(d, sph(x, y, az, 1.92, 3.86, 0.5, 0.4), 0.07);                                   // eye turrets
    for (let i = 0; i < 9; i++) { const t = i / 8; d = smin(d, sph(x, y, z, -1.35 + t * 2.0, 2.92 + t * 0.72 + Math.sin(t * 3.1) * 0.16, 0, 0.15 - Math.abs(t - 0.5) * 0.1), 0.12); } // back crest
    for (const [hx, hy, kx, ky, fx, fy] of [[0.72, 2.72, 1.42, 2.3, 0.95, 1.62], [-0.75, 2.2, -0.35, 1.5, -0.95, 1.12]]) { // legs and mitten feet
      d = smin(d, cone(x, y, az, [hx, hy, 0.42], [kx, ky, 0.98], 0.29, 0.22), 0.18); d = smin(d, cone(x, y, az, [kx, ky, 0.98], [fx, fy, 0.72], 0.21, 0.17), 0.12);
      d = smin(d, cone(x, y, az, [fx, fy, 0.72], [fx + 0.3, fy - 0.2, 0.62], 0.17, 0.12), 0.08); d = smin(d, cone(x, y, az, [fx, fy, 0.72], [fx - 0.24, fy - 0.24, 0.62], 0.17, 0.12), 0.08);
    }
    let tl = 1e9; for (let i = 0; i < tail.length - 1; i++) { const a = tail[i], b = tail[i + 1]; tl = Math.min(tl, cone(x, y, z, a, b, a[3], b[3])); }
    d = smin(d, cone(x, y, z, [-0.95, 2.35, 0], tail[0], 0.58, 0.32), 0.3); return smin(d, tl, 0.12);
  };
  const m = surfaceNets(f, [-3.3, 0.3, -1.6], [3.1, 5.3, 1.6], 0.075), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m.nor, 3)); g.setIndex(m.idx); return g;
}
function buildFountain(g, A, updaters) {
  const y0 = COURT.y, stone = 0xfbeedd;
  const lathe = (pts, n = 56) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), n);
  A.put(lathe([[3.7, 0.0], [4.25, 0], [4.3, 0.12], [4.12, 0.2], [4.1, 0.52], [4.28, 0.6], [4.32, 0.7], [4.2, 0.78], [3.85, 0.78], [3.78, 0.7], [3.7, 0.3]]), stone, FIN.matte, 0, y0, FZ);
  A.put(lathe([[0, 1.75], [1.9, 1.75], [2.05, 1.7], [2.02, 1.58], [1.45, 1.4], [1.1, 1.1], [1.05, 0.7], [1.3, 0.3], [1.5, 0.1]]), stone, FIN.matte, 0, y0, FZ);
  A.put(lathe([[0, 2.45], [1.15, 2.45], [1.25, 2.4], [1.2, 2.3], [0.9, 2.15], [0.85, 1.7]]), stone, FIN.matte, 0, y0, FZ);
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; A.put(ballGeo(0.13, 10), [0xff2e88, SUN, 0x19d3c5, VIOLET][i % 4], [0.2, 0, 2.2], Math.cos(a) * 4.2, y0 + 0.36, FZ + Math.sin(a) * 4.2); }
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.16, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.06, iridescence: 0.9, iridescenceIOR: 1.6 });
  const uT = { value: 0 };
  mat.onBeforeCompile = (s) => {
    s.uniforms.uT = uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO; uniform float uT;
      vec3 pal(float h) { h = fract(h) * 5.0; vec3 a = vec3(1.0, 0.03, 0.25), b = vec3(1.0, 0.42, 0.02), c = vec3(0.02, 0.72, 0.52), d = vec3(0.08, 0.24, 1.0), e = vec3(0.45, 0.12, 1.0);
        float f = smoothstep(0.35, 0.65, fract(h)); int i = int(h); return i == 0 ? mix(a, b, f) : i == 1 ? mix(b, c, f) : i == 2 ? mix(c, d, f) : i == 3 ? mix(d, e, f) : mix(e, a, f); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float w = vO.x * 0.16 + vO.y * 0.10 - uT * 0.055, band = sin(vO.x * 5.5 + sin(vO.y * 4.0) * 0.7 + vO.y * 1.5);
        vec3 c0 = pal(w); diffuseColor.rgb = mix(c0, pal(w + 0.17), smoothstep(0.35, 0.55, band)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.95, 0.82), smoothstep(0.93, 0.97, band) * 0.8);
        float belly = smoothstep(-0.35, -0.75, normalize(vO - vec3(vO.x, 2.8 + vO.x * 0.3, 0.0)).y) * step(1.9, vO.y) * step(vO.x, 1.1) * step(-1.2, vO.x); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.86, 0.66), belly * 0.6);
        vec3 eo = vec3(vO.x - 1.92, vO.y - 3.86, abs(vO.z) - 0.5); float er = length(eo.xy); float eye = step(0.5, abs(vO.z)) * step(length(eo), 0.5);
        vec2 look = vec2(sin(uT * 0.5) * 0.08, sin(uT * 0.37) * 0.05); float ed = length(eo.xy - look); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), eye * step(ed, 0.25)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02), eye * step(ed, 0.15)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), eye * step(length(eo.xy - look - vec2(-0.05, 0.06)), 0.045));`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * 0.22;');
  };
  mat.customProgramCacheKey = () => 'c2-statue';
  const st = new THREE.Mesh(statueGeometry(), mat); st.position.set(0, y0 + 1.35, FZ); st.rotation.y = -0.5; st.scale.setScalar(1.3); st.castShadow = st.receiveShadow = true; g.add(st);
  // the paint drop it is reaching for
  const drop = new THREE.Mesh(new THREE.LatheGeometry([[0, -0.5], [0.24, -0.44], [0.42, -0.22], [0.44, 0.02], [0.33, 0.28], [0.16, 0.55], [0.05, 0.8], [0, 0.95]].map((p) => new THREE.Vector2(...p)), 28), new THREE.MeshPhysicalMaterial({ color: 0xffb020, roughness: 0.08, clearcoat: 1, emissive: 0xff8a00, emissiveIntensity: 1.1 }));
  const dir = new THREE.Vector3(4.6, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), st.rotation.y); drop.position.set(dir.x, y0 + 6.7, FZ + dir.z); drop.scale.setScalar(1.25); g.add(drop);
  const water = new THREE.Mesh(new THREE.CircleGeometry(3.8, 48).rotateX(-HALF), new THREE.MeshPhysicalMaterial({ color: 0x1fa8c8, roughness: 0.06, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.86 }));
  water.material.onBeforeCompile = (s) => { s.uniforms.uT = uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position.xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vP; uniform float uT;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nfloat rr = length(vP); vec2 rd = vP / max(rr, 0.01); float wv = sin(rr * 7.0 - uT * 5.0) * 0.09 + sin(vP.x * 5.0 + uT * 1.7) * 0.05; normal = normalize(normal + (viewMatrix * vec4(rd.x * wv, 0.0, rd.y * wv, 0.0)).xyz);').replace('#include <emissivemap_fragment>', 'float ring = smoothstep(0.75, 1.0, sin(rr * 7.0 - uT * 5.0)) * smoothstep(3.9, 1.6, rr); totalEmissiveRadiance += vec3(0.02, 0.16, 0.2) + vec3(0.35, 0.5, 0.55) * ring * 0.5 + vec3(0.6) * smoothstep(3.55, 3.8, rr);').replace('float rr = length(vP); vec2 rd', 'float rr = length(vP); vec2 rd'); };
  water.material.customProgramCacheKey = () => 'c2-basin'; water.position.set(0, y0 + 0.6, FZ); g.add(water);
  const C = [0xff2e88, 0xff8a00, 0xffd21a, 0x19d3a5, 0x1e8bff, 0xa335ff].map((c) => new THREE.Color(c)), col = new THREE.Color(), p = new THREE.Vector3(), v = new THREE.Vector3(); let acc = 0;
  updaters.push((t, dt, fx) => {
    uT.value = t; drop.position.y = y0 + 6.7 + Math.sin(t * 1.8) * 0.12; const q = Math.sin(t * 3.6) * 0.05; drop.scale.set(1.25 + q, 1.25 - q, 1.25 + q);
    if (!fx) return; acc = Math.min(acc + dt * 46, 6);
    while (acc > 1) { acc--; const k = Math.floor(Math.random() * 6), a = k / 6 * 6.283 + t * 0.15; col.copy(C[(k + Math.floor(t / 3)) % 6]); fx.spawn(p.set(Math.cos(a) * 1.9, y0 + 1.9, FZ + Math.sin(a) * 1.9), v.set(Math.cos(a) * 1.35, 4.4 + Math.random() * 0.5, Math.sin(a) * 1.35), col, 0.07 + Math.random() * 0.05, 1.2, { floorY: y0 + 0.6, drag: 0.1, stretch: 1.5 }); }
  });
}

// ---------------------------------------------------------------- the Clash Tower
function buildTowerExterior(g, A, updaters) {
  const R = rng(31), Z = -38.5, dark = 0x20263e;
  // curtain wall with real rooms behind every pane
  const shaft = (hw, hd, y0, y1, nx, nz, lit) => {
    const n = Math.round((y1 - y0) / 3.3), h = (y1 - y0) / n;
    for (const [ry, half, off, cols] of [[0, hw, hd, nx], [Math.PI, hw, hd, nx], [HALF, hd, hw, nz], [-HALF, hd, hw, nz]]) A.at(0, 0, Z, ry, () => {
      if (ry === Math.PI) { A.box(half * 2, y1 - y0, 0.1, 0x33406a, 0, y0, off - 0.05, FIN.gloss, 0); return; }
      const w = half * 2 / cols;
      for (let j = 0; j < n; j++) for (let i = 0; i < cols; i++) A.glass(w - 0.16, h - 0.42, -half + (i + 0.5) * w, y0 + j * h + 0.3, off, { lit: R() < lit ? 0.35 + R() * 0.55 : 0.03, seed: Math.floor(R() * 59), tint: 0xd8e6ff });
      for (let j = 0; j <= n; j++) A.box(half * 2 + 0.3, 0.24, 0.42, j % 4 ? dark : 0x3b4670, 0, y0 + j * h - 0.05, off - 0.03, FIN.metal, 0.04);
      for (let i = 0; i <= cols; i++) A.box(0.16, y1 - y0, 0.3, dark, -half + i * w, y0, off, FIN.metal, 0.03);
    });
  };
  shaft(8, 6.5, 10.4, 62, 6, 5, 0.42); shaft(6.4, 5.1, 62.8, 84, 5, 4, 0.35); shaft(4.6, 3.7, 84.8, TOWER_TOP, 4, 3, 0.3);
  for (const [w, d, y] of [[17.6, 14.6, 10], [17.2, 14.2, 62], [13.8, 11.4, 84], [10.2, 8.4, TOWER_TOP]]) { A.box(w, 0.8, d, 0x2c3556, 0, y, Z, FIN.metal, 0.12); A.box(w + 0.1, 0.12, d + 0.1, 0x19d3ff, 0, y + 0.34, Z, [0.4, 0, 2.6], 0.02); }
  // planted setbacks
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) A.bush(s * 7.4, 63.2, Z - 4 + i * 4, 0.9, { seed: i + 5 });
  // paint pipes that glow up the corners and spill over the crown
  const strips = [];
  const strip = (x, z, y0, y1) => { const m = new THREE.Mesh(cylGeo(0.17, 0.17, 1, 10), new THREE.MeshBasicMaterial({ toneMapped: false })); m.position.set(x, (y0 + y1) / 2, z); m.scale.y = y1 - y0; g.add(m); strips.push(m); };
  for (const [hx, hz, y0, y1] of [[8.15, 6.65, 10.8, 62], [6.55, 5.25, 62.8, 84], [4.75, 3.85, 84.8, TOWER_TOP]]) for (const s of [-1, 1]) for (const k of [-1, 1]) strip(s * hx, Z + k * hz, y0, y1);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(6.6, 0.34, 12, 72), new THREE.MeshBasicMaterial({ toneMapped: false })), ring2 = new THREE.Mesh(new THREE.TorusGeometry(5.3, 0.12, 8, 64), ring.material); g.add(ring, ring2);
  const drop = new THREE.Mesh(new THREE.LatheGeometry([[0, -2.6], [1.3, -2.3], [2.25, -1.1], [2.35, 0.2], [1.75, 1.6], [0.85, 3.1], [0.25, 4.5], [0, 5.2]].map((p) => new THREE.Vector2(...p)), 32), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.1, clearcoat: 1, emissive: 0xff2e88, emissiveIntensity: 1.3 })); g.add(drop);
  for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + 0.785; A.bar([Math.cos(a) * 3.6, TOWER_TOP + 0.6, Z + Math.sin(a) * 3.2], [Math.cos(a) * 6.4, TOWER_TOP + 5.4, Z + Math.sin(a) * 6.4], 0.16, 0xd8dfee, FIN.metal); }
  const cA = new THREE.Color('#ff2e88'), cB = new THREE.Color('#19d3ff'), cC = new THREE.Color('#ffb020'), tmp = new THREE.Color();
  updaters.push((t) => {
    strips.forEach((m, i) => { const k = 0.5 + 0.5 * Math.sin(t * 0.9 - m.position.y * 0.05 + i * 0.3); m.material.color.copy(tmp.copy(cA).lerp(k > 0.5 ? cB : cC, Math.abs(k - 0.5) * 2)).multiplyScalar(2.1); });
    ring.material.color.copy(tmp.copy(cB).lerp(cA, 0.5 + 0.5 * Math.sin(t * 0.7))).multiplyScalar(2.4); ring.position.set(0, TOWER_TOP + 5.6, Z); ring.rotation.set(HALF + Math.sin(t * 0.5) * 0.12, 0, t * 0.2); ring2.position.copy(ring.position); ring2.rotation.set(HALF - Math.sin(t * 0.5) * 0.3, Math.cos(t * 0.4) * 0.25, 0);
    drop.position.set(0, TOWER_TOP + 5.4 + Math.sin(t) * 0.35, Z); drop.rotation.y = t * 0.3; drop.material.emissive.copy(ring.material.color).multiplyScalar(0.45);
  });
  // ---- podium: portal, colonnade, screen
  A.at(0, 1.5, -30, 0, () => {
    A.shopfront({ w: 9.4, h: 4.9, door: 5, accent: 0xff2e88, trim: 0x1c2340, seed: 41, lit: 0.8, doorLit: 0.94 });
    for (const s of [-1, 1]) { A.box(1.1, 7.6, 0.9, 0x353f6a, s * 5.6, 0, 0.3, FIN.metal, 0.12); A.box(0.2, 7.0, 0.1, s < 0 ? 0xff2e88 : 0x19d3ff, s * 5.6, 0.3, 0.78, [0.4, 0, 3.2], 0.03); A.box(1.0, 7.6, 0.7, 0x2c3556, s * 9.4, 0, 0.2, FIN.metal, 0.1); }
    A.box(13, 0.42, 3.4, 0x2c3556, 0, 6.6, 1.5, FIN.metal, 0.14); A.box(13.05, 0.1, 3.45, 0xff2e88, 0, 6.58, 1.5, [0.4, 0, 2.4], 0.03); for (let i = 0; i < 9; i++) A.cyl(0.13, 0.13, 0.05, 0xffe9c4, -5.2 + i * 1.3, 6.54, 2.2, FIN.light, 12);
    for (const s of [-1, 1]) A.bar([s * 5.9, 8.2, 0.1], [s * 5.9, 7.0, 3.0], 0.05, 0xc8d2e8, FIN.chrome);
    A.box(3.4, 0.03, 4.2, 0xe5345e, 0, 0.01, 3.2, FIN.cloth, 0.01);
  });
  neonSign(g, A, 'CLASH TOWER', 12.4, 1.55, 0, 9.05, -29.98, 0, { color: '#ff2e88' });
  A.box(15.2, 8.9, 0.7, 0x161b30, 0, 12.0, -31.75, FIN.metal, 0.2); A.box(15.5, 0.16, 0.5, 0x19d3ff, 0, 20.95, -31.6, FIN.light, 0.04); for (const s of [-1, 1]) { A.box(1.5, 7.6, 0.8, 0x1f2540, s * 8.7, 12.5, -31.6, FIN.metal, 0.12); for (let i = 0; i < 3; i++) { A.put(cylGeo(0.56, 0.56, 0.08, 24), 0x0e1120, FIN.matte, s * 8.7, 13.8 + i * 2.4, -31.17, 0, HALF); A.put(ringGeo(0.56, 0.06, 24), 0xff2e88, [0.4, 0, 1.6], s * 8.7, 13.8 + i * 2.4, -31.14); } }
}

// ---------------------------------------------------------------- everything outdoors
function buildPlazaDecor(scene, env) {
  const g = new THREE.Group(); scene.add(g);
  const A = new Arch(), updaters = [], R = rng(7);
  const plane = (w, h, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; g.add(m); return m; };
  const E = (z, y, fn) => A.at(30, y, z, -HALF, fn), Wd = (z, y, fn) => A.at(-30, y, z, HALF, fn);
  buildFountain(g, A, updaters);
  buildTowerExterior(g, A, updaters);

  // ---- terrace dressing
  for (const s of [-1, 1]) {
    A.planter(s * 11.6, -28.4, { y: 1.5, r: 0.95, h: 0.85, seed: 3 + s, plant: 0xffc23d, bush: false }); A.tree(s * 11.6, -28.4, { y: 2.2, h: 3.6, r: 1.15, seed: 20 + s, hue: 1 });
    A.box(0.5, 0.55, 3.4, 0xfbeedd, s * 9.5, 0.7, -18.9, FIN.matte, 0.08); A.lamp(s * 8.6, -21.6, { y: 1.5, h: 3.6, arms: 1 });
    A.planter(s * 12.2, -21.4, { y: 1.5, r: 0.6, seed: 8 + s, plant: 0xff5c8a });
  }
  // ---- coping round the court + low glowing step lights
  const cz = (COURT.z0 + COURT.z1) / 2, cl = COURT.z1 - COURT.z0;
  for (const s of [-1, 1]) { A.box(0.34, 0.05, cl + 0.6, 0xffe2c4, s * (COURT.x + 0.17), 0, cz, FIN.matte, 0.02); for (let i = 0; i < 9; i++) A.box(0.03, 0.1, 0.6, 0xffc88a, s * (COURT.x - 0.005), -0.24, COURT.z0 + 1.6 + i * 2.85, [0.4, 0, 3], 0.01); }
  A.box(COURT.x * 2 + 0.6, 0.05, 0.34, 0xffe2c4, 0, 0, COURT.z1 + 0.17, FIN.matte, 0.02); for (let i = 0; i < 9; i++) A.box(0.6, 0.1, 0.03, 0xffc88a, -11 + i * 2.75, -0.24, COURT.z1 - 0.005, [0.4, 0, 3], 0.01);

  // ---- the stage: DJ desk, speaker stacks, light rig
  A.at(0, 0, -5, 0, () => {
    A.box(3.4, 0.92, 0.9, 0x1d2340, 0, 0, 0, FIN.paint, 0.08); A.box(3.0, 0.62, 0.04, 0xff2e88, 0, 0.16, 0.46, [0.4, 0, 0.5], 0.03); for (let i = 0; i < 13; i++) A.box(0.1, 0.1 + 0.42 * Math.abs(Math.sin(i * 1.3)), 0.04, 0xfff0d8, -1.32 + i * 0.22, 0.22, 0.49, FIN.light, 0.01);
    A.box(3.5, 0.08, 1.0, 0xf6ecdd, 0, 0.92, 0, FIN.gloss, 0.03); for (const s of [-1, 1]) { A.cyl(0.33, 0.33, 0.05, 0x12162a, s * 0.95, 1.0, 0, FIN.gloss, 28); A.cyl(0.1, 0.1, 0.02, 0xffc23d, s * 0.95, 1.05, 0, FIN.gloss, 16); A.bar([s * 0.95 + 0.38, 1.08, -0.24], [s * 0.95 + 0.14, 1.08, 0.08], 0.014, 0xd8dfee, FIN.chrome); }
    A.box(0.6, 0.08, 0.55, 0x2c3556, 0, 1.0, 0, FIN.metal, 0.02); for (let i = 0; i < 6; i++) A.cyl(0.03, 0.03, 0.04, [0xff2e88, 0x19d3c5, SUN][i % 3], -0.2 + (i % 3) * 0.2, 1.08, -0.12 + Math.floor(i / 3) * 0.24, FIN.light, 10);
  });
  const cones = [];
  for (const s of [-1, 1]) A.at(s * 4.6, 0, -5.6, 0, () => {
    A.box(1.2, 1.5, 0.95, 0x20263e, 0, 0, 0, FIN.matte, 0.06); A.box(1.2, 0.95, 0.95, 0x20263e, 0, 1.52, 0, FIN.matte, 0.06); A.put(ringGeo(0.43, 0.05, 28), 0x19d3ff, FIN.light, 0, 0.78, 0.49); A.put(ringGeo(0.24, 0.035, 24), 0xff2e88, FIN.light, 0, 2.0, 0.49);
    for (const [y, r] of [[0.78, 0.4], [2.0, 0.22]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 10, 0, 6.283, 0, 0.9).rotateX(HALF), lambert(0x0d101d, 0.5, 0.2)); m.position.set(s * 4.6, y, -5.6 + 0.49 - r * 0.58); g.add(m); cones.push(m); }
  });
  for (const s of [-1, 1]) { for (const o of [-0.18, 0.18]) A.bar([s * 5.3 + o, 0, -7.4], [s * 5.3 + o, 5.4, -7.4], 0.045, 0xc8d2e8, FIN.chrome); for (let i = 0; i < 9; i++) A.bar([s * 5.3 - 0.18, i * 0.6, -7.4], [s * 5.3 + 0.18, i * 0.6 + 0.6, -7.4], 0.02, 0xc8d2e8, FIN.chrome, 5); }
  for (const y of [5.2, 5.6]) A.bar([-5.5, y, -7.4], [5.5, y, -7.4], 0.045, 0xc8d2e8, FIN.chrome); for (let i = 0; i < 18; i++) A.bar([-5.4 + i * 0.6, i % 2 ? 5.2 : 5.6, -7.4], [-4.8 + i * 0.6, i % 2 ? 5.6 : 5.2, -7.4], 0.02, 0xc8d2e8, FIN.chrome, 5);
  const beams = [], bg = new THREE.ConeGeometry(0.9, 6, 20, 1, true); bg.translate(0, -3, 0);
  for (let i = 0; i < 5; i++) { const x = -4.4 + i * 2.2; A.cyl(0.14, 0.2, 0.36, 0x20263e, x, 4.82, -7.3, FIN.metal, 14); const m = new THREE.Mesh(bg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color([0xff2e88, 0x19d3ff, 0xffb020, 0x8d6bf0, 0x3cf0a0][i]) } }, vertexShader: 'varying float h; varying vec3 n; varying vec3 v; void main(){ h = -position.y / 6.0; vec4 p = modelViewMatrix * vec4(position, 1.0); v = normalize(-p.xyz); n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform vec3 c; varying float h; varying vec3 n; varying vec3 v; void main(){ float e = pow(abs(dot(n, v)), 1.6); gl_FragColor = vec4(c * e * (1.0 - h) * (1.0 - h) * 0.42, 1.0); }' })); m.position.set(x, 4.8, -7.2); g.add(m); beams.push(m); }
  updaters.push((t) => { const b = Math.pow(1 - (t * 2.1) % 1, 3); for (const c of cones) c.scale.setScalar(1 + b * 0.09); beams.forEach((m, i) => { m.rotation.set(-0.55 + Math.sin(t * 0.9 + i) * 0.35, 0, Math.sin(t * 1.3 + i * 1.7) * 0.6); m.material.uniforms.c.value.setHSL((t * 0.05 + i * 0.17) % 1, 0.95, 0.5 + b * 0.12); }); });

  // ---- galleries: fascia, lights under the deck, glass balustrade, planters
  for (const s of [-1, 1]) {
    const x = s * 23, F = s < 0 ? HALF : -HALF;
    A.box(0.16, 0.62, 53.9, TRIM, x - s * 0.06, GAL - 0.52, 1, FIN.paint, 0.05); A.box(0.05, 0.1, 53.7, s < 0 ? 0xffb020 : 0x19d3c5, x - s * 0.16, GAL - 0.3, 1, [0.4, 0, 2.2], 0.01);
    const segs = [[-22.9, 20.9], [24.1, 25]];
    for (const [a, b] of segs) { A.box(0.07, 0.07, b - a, NAVY, x + s * 0.12, GAL + 0.98, (a + b) / 2, FIN.metal, 0.02); for (let i = 0, n = Math.max(1, Math.round((b - a) / 1.5)); i <= n; i++) A.box(0.06, 1, 0.06, NAVY, x + s * 0.12, GAL, a + (b - a) * i / n, FIN.metal, 0.01); for (let k = 1; k < 5; k++) A.box(0.025, 0.025, b - a, 0x8d98b4, x + s * 0.12, GAL + k * 0.2, (a + b) / 2, FIN.metal, 0); }
    for (let z = -22; z < 21; z += 5.6) { A.at(x + s * 0.55, GAL, z, F, () => { A.box(2.2, 0.5, 0.5, 0xd9704e, 0, 0, 0, FIN.matte, 0.06); A.flowers(0, 0.6, 0, 2, 0.4, [0xff5c8a, SUN, 0xffffff, 0xb27bff][Math.floor(R() * 4)], z + 60); A.bush(-0.5, 0.75, 0, 0.38, { seed: z + 80 }); A.bush(0.55, 0.72, 0, 0.34, { seed: z + 90 }); }); }
    for (let z = -23; z < 27; z += 3.4) A.box(0.3, 0.05, 1.7, 0xfff0d2, s * 26.4, GAL - 0.5, z, [0.4, 0, 2.8], 0.02);
    for (const z of COLUMNS) { A.box(1.12, 0.26, 1.12, TRIM, s * 23.45, 0, z, FIN.matte, 0.06); A.box(1.1, 0.24, 1.1, TRIM, s * 23.45, GAL - 0.72, z, FIN.matte, 0.06); A.at(s * 23.45 - s * 0.47, 3.0, z, F, () => { A.box(0.1, 0.3, 0.14, NAVY, 0, 0, 0.05, FIN.metal, 0.02); A.ball(0.15, 0xffdca0, 0, 0.42, 0.16, FIN.light); }); }
  }
  // footbridge: balustrades, lanterns, the square's name
  for (const z of [25.12, 27.88]) { A.box(45.6, 0.07, 0.07, NAVY, 0, GAL + 0.98, z, FIN.metal, 0.02); for (let i = 0; i <= 30; i++) A.box(0.06, 1, 0.06, NAVY, -22.8 + i * 1.52, GAL, z, FIN.metal, 0.01); for (let k = 1; k < 5; k++) A.box(45.6, 0.025, 0.025, 0x8d98b4, 0, GAL + k * 0.2, z, FIN.metal, 0); }
  A.box(46, 0.62, 0.16, TRIM, 0, GAL - 0.52, 24.94, FIN.paint, 0.05); A.box(46, 0.62, 0.16, TRIM, 0, GAL - 0.52, 28.06, FIN.paint, 0.05);
  neonSign(g, A, 'PRISM PLAZA', 12, 1.7, 0, GAL + 0.85, 28.1, 0, { color: '#ffb020' }); neonSign(g, A, 'PRISM PLAZA', 12, 1.7, 0, GAL + 0.85, 24.9, Math.PI, { color: '#19d3ff' });
  for (let i = 0; i < 9; i++) { const x = -18 + i * 4.5; A.bar([x, GAL - 0.45, 26.5], [x, GAL - 0.8, 26.5], 0.02, NAVY, FIN.metal, 5); A.ball(0.2, [0xffb46a, 0xff8ab0, 0x9ee8ff][i % 3], x, GAL - 1.0, 26.5, [0.5, 0, 3.4], [1, 1.25, 1]); }

  // ---- east side: Blastworks, a snack nook, Scale & Thread; noodles and an arcade upstairs
  E(-14, 0, () => { A.shopfront({ w: 14, h: 4.0, accent: 0xff7a00, trim: 0x2a2433, seed: 3 }); });
  E(10, 0, () => { A.shopfront({ w: 14, h: 4.0, accent: 0x12c9b4, trim: 0x1d3a44, seed: 9 }); });
  neonSign(g, A, 'BLASTWORKS', 9.4, 1.5, 22.86, GAL + 0.95, -14, -HALF, { color: '#ff7a00' });
  neonSign(g, A, 'SCALE & THREAD', 10.2, 1.5, 22.86, GAL + 0.95, 10, -HALF, { color: '#12e0c8' });
  for (const [z, c, s] of [[-1.8, 0xff2e88, 1], [-0.5, 0x1e8bff, 2], [0.8, 0xffb020, 3]]) A.vending(29.4, z, -HALF, { color: c, seed: s });
  E(-14, GAL, () => { A.shopfront({ w: 9, h: 3.2, door: 2, accent: 0xe5483c, trim: 0x4a2a22, seed: 13 }); A.awning(0, 4.0, 9.4, { a: 0xe5483c, b: 0xfff2dc }); });
  E(10, GAL, () => { A.shopfront({ w: 9.5, h: 3.2, door: 2.4, accent: 0x8d6bf0, trim: 0x1c1b3e, seed: 17 }); });
  neonSign(g, A, 'NOODLE DROP', 6.4, 1.1, 29.95, GAL + 5.0, -14, -HALF, { color: '#ff5a3c' }); neonSign(g, A, 'PIXEL PALACE', 6.8, 1.2, 29.95, GAL + 4.6, 10, -HALF, { color: '#a57bff', outline: true });
  E(-14, 0, () => { A.windows({ x0: -11.2, x1: -5.4, y0: GAL + 0.6, y1: 12, seed: 5, frame: TRIM, shutters: 0x3f7f7a }); A.windows({ x0: 5.4, x1: 10.7, y0: GAL + 0.6, y1: 12, seed: 6, frame: TRIM, shutters: 0x3f7f7a }); A.cornice(-12, 11, 12.7, { color: TRIM }); });
  E(12, 0, () => { A.windows({ x0: 3.4, x1: 9.6, y0: GAL + 0.6, y1: 11.4, seed: 8, frame: 0xffffff }); A.windows({ x0: -9.7, x1: -7.2, y0: GAL + 0.6, y1: 11.4, seed: 9, frame: 0xffffff }); A.cornice(-10, 10, 11.6, { color: 0xffffff }); });
  E(-0.5, 0, () => { A.window(-1.1, GAL + 1.0, { w: 1.4, h: 2, lit: 0.8, seed: 4 }); A.window(1.1, GAL + 1.0, { w: 1.4, h: 2, lit: 0.05, seed: 9 }); A.cornice(-2.5, 2.5, 9.2, { color: TRIM, teeth: false }); });
  // weapons floating in the Blastworks windows
  for (const [i, id] of ['roller', 'longshot', 'whirlpool', 'bumbershoot'].entries()) {
    const w = buildWeaponModel(id, new THREE.Color(['#ff2e88', '#3cf0a0', '#ffd21a', '#1e8bff'][i]), WEAPONS[id].type); w.position.set(29.35, 2.0, -14 + (i < 2 ? -1 : 1) * (3.1 + (i % 2) * 2.1)); w.scale.setScalar(1.35); g.add(w);
    updaters.push((t) => { w.rotation.set(0, Math.sin(t * 0.7 + i) * 0.5, Math.sin(t * 0.9 + i * 2) * 0.12); w.position.y = 2.0 + Math.sin(t * 1.3 + i) * 0.07; });
  }
  // ---- west side: café terrace, records, arcade; florist and studio upstairs
  Wd(-9, 0, () => { A.shopfront({ w: 9.4, h: 3.9, door: 2.2, accent: 0xffb020, trim: 0x4a3226, seed: 21 }); A.awning(0, 4.35, 9.6, { d: 1.7, a: 0xffb020, b: 0xfff6e2 }); });
  Wd(-19.5, 0, () => A.shopfront({ w: 9.4, h: 3.9, door: 2.2, accent: 0x9a4bff, trim: 0x241c3e, seed: 25 }));
  Wd(6, 0, () => A.shopfront({ w: 14, h: 3.9, door: 3, accent: 0xff2e88, trim: 0x1c1b3e, seed: 29 }));
  neonSign(g, A, 'DRIP CAFÉ', 6.4, 1.3, -22.86, GAL + 0.9, -9, HALF, { color: '#ffb020' }); neonSign(g, A, 'GLOOP RECORDS', 8.4, 1.3, -22.86, GAL + 0.9, -18.6, HALF, { color: '#b06bff' }); neonSign(g, A, 'BOP ARCADE', 8.6, 1.5, -22.86, GAL + 0.95, 6, HALF, { color: '#ff2e88', outline: true });
  for (const [z, c, s] of [[-13, SUN, 1], [-9, CORAL, 2], [-5, TEAL, 3]]) A.table(-26.4, z, { color: c, seed: s, umbrella: false });
  Wd(-15, GAL, () => { A.shopfront({ w: 9, h: 3.2, door: 2, accent: 0x4fb35a, trim: 0x25442f, seed: 33 }); A.awning(0, 4.0, 9.4, { a: 0x4fb35a, b: 0xf4ffe8 }); for (let i = 0; i < 6; i++) if (Math.abs(i - 2.5) > 1) A.planter(-3.8 + i * 1.5, 1.1, { r: 0.34, h: 0.42, color: [0xd9704e, 0xfbeedd, 0x7fb8c8][i % 3], plant: [0xff5c8a, SUN, 0xb27bff][i % 3], seed: i + 40 }); });
  neonSign(g, A, 'BLOOM & CO', 6, 1.1, -29.95, GAL + 5.0, -15, HALF, { color: '#5cf08a' });
  Wd(-15, 0, () => { A.windows({ x0: -10.6, x1: -5.2, y0: GAL + 0.6, y1: 12.6, seed: 15, frame: 0xffffff, balcony: 0.7 }); A.windows({ x0: 5.2, x1: 10.8, y0: GAL + 0.6, y1: 12.6, seed: 16, frame: 0xffffff, balcony: 0.7 }); A.cornice(-11, 11, 13.1, { color: 0xffffff }); });
  Wd(6, 0, () => { A.windows({ x0: 4.8, x1: 9.8, y0: GAL + 0.6, y1: 11.2, seed: 18, frame: TRIM }); A.windows({ x0: -9.8, x1: -7.4, y0: GAL + 0.6, y1: 11.2, seed: 19, frame: TRIM }); A.cornice(-10, 10, 11.6, { color: TRIM }); });
  // ---- north corner blocks
  A.at(-22, 0, -30, 0, () => { A.windows({ x0: -7.6, x1: 7.8, y0: 5.4, y1: 16.2, seed: 22, frame: TRIM, shutters: 0x2f7d86, balcony: 0.6, colW: 2.8 }); A.cornice(-24, 8, 16.7, { color: TRIM }); A.band(-8, 8, 4.7, 0.3, 0.3, TRIM); });
  A.at(22, 0, -30, 0, () => { A.windows({ x0: -7.8, x1: 7.6, y0: 5.4, y1: 14.2, seed: 27, frame: 0xffffff, balcony: 0.6, colW: 2.8 }); A.cornice(-8, 24, 14.7, { color: 0xffffff }); A.band(-8, 8, 4.7, 0.3, 0.3, 0xffffff); });
  // ---- south blocks: Prism Heights and the crew's corner
  A.at(28, 0, 36, -HALF, () => { A.windows({ x0: -9.5, x1: 13, y0: 5.4, y1: 12.4, seed: 30, frame: 0xffffff, balcony: 0.85, colW: 3 }); A.windows({ x0: 0.6, x1: 12.4, y0: 0.9, y1: 4.2, seed: 37, frame: 0xffffff, boxes: 0.8, acs: 0 }); A.cornice(-14, 14, 12.7, { color: 0xffffff }); A.band(-8, 14, 4.5, 0.26, 0.26, 0xffffff); });
  A.at(-28, 0, 36, HALF, () => { A.windows({ x0: -11, x1: 8, y0: 8.6, y1: 13.6, seed: 34, frame: TRIM, shutters: 0xd9704e, colW: 2.9 }); A.cornice(-11.5, 14, 13.7, { color: TRIM }); });
  A.at(-38, 0, 22, Math.PI, () => { A.windows({ x0: -9, x1: 7, y0: 5, y1: 13, seed: 44, frame: TRIM, lit: 0.3 }); }); A.at(-38, 0, 16, 0, () => { A.windows({ x0: -8, x1: 8, y0: 4.4, y1: 11, seed: 45, frame: TRIM, lit: 0.2, acs: 0.5, boxes: 0 }); A.pipe([[-3, 0, 0.12], [-3, 9, 0.12], [1, 9, 0.12]], 0.09); });
  // rooftops: tanks, vents, dishes, solar, gardens
  for (const [x, y, z, k] of [[-22, 17, -36, 0], [-38, 17, -34, 1], [22, 15, -36, 2], [40, 15, -40, 0], [40, 13, -20, 1], [36, 12, 17, 2], [-40, 13.5, -20, 0], [-36, 12, 0, 2], [-36, 14, 30, 1], [36, 13, 28, 0], [42, 13, 44, 2]]) A.at(x, y, z, 0, () => {
    if (k === 0) { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) A.bar([a, 0, b], [a * 0.8, 2, b * 0.8], 0.08, 0x5a4636, FIN.matte); A.cyl(1.35, 1.35, 2.1, 0xb0764c, 0, 2, 0, FIN.matte, 20); for (const h of [2.3, 3.0, 3.7]) A.put(ringGeo(1.37, 0.035, 24), NAVY, FIN.metal, 0, h, 0, 0, HALF); A.cyl(0.05, 1.5, 0.9, 0x7a4a34, 0, 4.1, 0, FIN.matte, 20); }
    else if (k === 1) { for (let i = 0; i < 3; i++) { A.box(1.7, 1.0, 1.2, 0xd8dde8, -2.4 + i * 2.4, 0.1, 0, FIN.paint, 0.06); A.put(cylGeo(0.42, 0.42, 0.12, 18), NAVY, FIN.metal, -2.4 + i * 2.4, 1.15, 0); } A.bar([3.6, 0, 1], [3.6, 3.4, 1], 0.04, 0x8d98b4); A.put(ballGeo(0.8, 16), 0xf4f6fb, FIN.paint, 3.6, 2.4, 1.3, 0, 0, 0, [1, 1, 0.3]); }
    else { for (let i = 0; i < 3; i++) { A.box(2.4, 0.5, 1.0, 0xd9704e, -3 + i * 3, 0, 0, FIN.matte, 0.06); A.bush(-3.4 + i * 3, 0.8, 0, 0.6, { seed: i + 60 }); A.bush(-2.5 + i * 3, 0.75, 0, 0.5, { seed: i + 70, hue: i === 1 ? 1 : 0 }); } }
  });
  // roof billboards on trusses
  for (const [txt, x, y, z, ry, c, w] of [['SPLASH BACK!', 27, 15, -31.4, 0, '#ff2e88', 11], ['STAY VIVID', -25, 17, -31.4, 0, '#19d3ff', 11], ['TURF RUSH TONIGHT', 31.4, 13, 34, -HALF, '#3cf0a0', 13]]) { neonSign(g, A, txt, w, 2.8, x, y + 3.2, z, ry, { color: c, size: 150 }); A.at(x, y, z, ry, () => { for (const s of [-0.4, 0, 0.4]) { A.bar([s * w, 0, 0], [s * w, 4.4, 0], 0.09, 0x59627e); A.bar([s * w, 0, -1.6], [s * w, 3.4, 0], 0.06, 0x59627e); } }); }
  // ---- murals + poster strips
  const art = (tex) => new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 });
  plane(13, 6.5, art(muralTexture(31, ['STAY', 'VIVID'])), -27.94, 4.3, 36, HALF); plane(9, 4.5, art(muralTexture(38, ['???'])), -38, 2.4, 21.94, Math.PI); plane(9.6, 3.6, art(muralTexture(42, ['SPLASH!'], 1024, 384)), 10.9, 2.3, 44.54, Math.PI); plane(9.6, 3.6, art(muralTexture(45, ['HUE CREW'], 1024, 384)), -5, 2.3, 44.54, Math.PI);
  plane(9.6, 2.4, art(posterStrip([0, 1, 2, 3, 4, 5])), -22.4, 2.3, -29.94); plane(9.6, 2.4, art(posterStrip([4, 3, 5, 1, 0, 2])), 22.4, 2.3, -29.94); plane(4.8, 2.4, art(posterStrip([2, 5, 0])), -29.94, 2.2, -1.3, HALF);

  // ---- trees, benches, lamps, planters, bins
  TREES.forEach(([x, z], i) => {
    A.box(2.6, 0.06, 2.6, 0x5b4030, x, 0.56, z, FIN.matte, 0.01); A.flowers(x, 0.66, z, 2.3, 2.3, [0xff5c8a, SUN, 0xffffff][i % 3], i + 3, 12); A.tree(x, z, { y: 0.55, h: 5.6, r: 2.05, seed: i + 2, hue: [0, 1, 1, 0, 0, 2][i] });
    const s = Math.sign(x); A.bench(x - s * 2.0, z, -s * HALF, { back: false }); A.bench(x, z + 2.0, 0, { back: false });
  });
  for (const [x, z] of LAMPS) A.lamp(x, z, { ry: Math.abs(x) > 14.5 ? HALF : 0 });
  for (const [x, z, p, s] of [[-20.5, -20, 0xff5c8a, 1], [20.5, -20, SUN, 2], [-12, 33.2, 0xb27bff, 3], [12, 33.2, 0xff5c8a, 4], [-4, 29.6, SUN, 5], [4, 29.6, 0xffffff, 6]]) A.planter(x, z, { plant: p, seed: s, color: [0xfbeedd, 0xd9704e, 0x7fb8c8][s % 3] });
  for (const [x, z] of [[-15.6, 14.5], [15.6, -5.2], [21, 17.4], [-21, -21.6]]) A.bin(x, z, { color: [TEAL, CORAL][x > 0 ? 1 : 0] });
  for (const [x, z, r] of [[-15.6, 8.4, HALF], [15.6, 8.4, -HALF], [-15.6, -4.4, HALF], [15.6, 14, -HALF]]) A.bench(x, z, r);
  // painted ground art: arrows to the doors
  // ---- practice yard
  neonSign(g, A, 'PRACTICE YARD', 10, 1.4, 0, 4.6, 45.2, Math.PI, { color: '#ffd21a' }); for (const x of [-15.9, 15.9]) A.lamp(x, 37, { y: 0.6, h: 5, arms: 1 }); A.crate(8.6, 0.6, 43, 0.95, 0.2); A.crate(9.7, 0.6, 43.3, 0.8, -0.3); A.crate(8.9, 1.55, 43.1, 0.7, 0.6);
  for (let i = 0; i < 5; i++) A.at(-8 + i * 4, 0.62, 37.2, 0, () => A.put(ringGeo(0.5, 0.03, 32), 0xffffff, [0.6, 0, 0.8], 0, 0, 0, 0, HALF));

  // ---- string lights and bunting across the square
  festoon(g, A, [[[-22.8, 8.6, -12], [22.8, 8.6, -12], 2.4], [[-22.8, 8.8, 15.5], [22.8, 8.8, 15.5], 2.2], [[-22.8, 8.4, 20.5], [22.8, 8.4, 20.5], 2.0], [[-14.4, 4.7, -9.4], [-14.6, 4.7, -0.5], 0.7], [[14.4, 4.7, -9.4], [14.6, 4.7, -0.5], 0.7], [[-14.6, 4.7, -0.5], [-14.6, 4.7, 11], 0.8], [[14.6, 4.7, -0.5], [14.6, 4.7, 11], 0.8], [[-14.6, 4.7, 11], [-14.4, 4.7, 19.2], 0.7], [[14.6, 4.7, 11], [14.4, 4.7, 19.2], 0.7]]);
  for (const s of [-1, 1]) for (const z of [-12, 15.5, 20.5, -18.6]) A.bar([s * 22.8, GAL - 0.3, z], [s * 22.8, 8.9, z], 0.05, NAVY);
  const flags = festoon(g, A, [[[-22.8, 8.8, -18.6], [22.8, 8.8, -18.6], 2.2], [[-28, 9.4, 32.5], [28, 9.4, 32.5], 2.6]], { flags: true, step: 0.85, colors: [0xff2e88, SUN, 0x1e8bff, 0x3cd98a, 0xff7a00, 0x9a4bff] });
  updaters.push((t) => flags.update(t));

  // ---- the monorail
  for (const [x, y] of [[-41, 17], [-19, 17], [19, 15], [41, 15]]) { A.box(1.0, 23.2 - y, 1.0, 0xd8dde8, x, y, -33, FIN.paint, 0.1); A.box(2.6, 0.6, 1.4, 0xd8dde8, x, 22.9, -32.4, FIN.paint, 0.1); }
  A.box(170, 0.8, 0.7, 0xf0f3fa, 0, 23.6, -31, FIN.paint, 0.08); A.box(170, 0.1, 0.74, 0xff2e88, 0, 23.9, -31, [0.4, 0, 1.4], 0.02);
  for (const x of [-41, -19, 19, 41]) A.box(1.6, 0.5, 2.6, 0xd8dde8, x, 23.2, -32, FIN.paint, 0.08);
  const train = new THREE.Group(), TA = new Arch({ chunk: 1e4 }); train.position.set(0, 24.5, -31); g.add(train);
  for (let i = -1; i <= 1; i++) TA.at(i * 7.4, 0, 0, 0, () => {
    TA.box(7, 2.5, 2.3, 0xfaf6ee, 0, 0.1, 0, FIN.gloss, 0.5); TA.box(7.04, 0.42, 2.34, [0xff2e88, 0x19c8b8, SUN][i + 1], 0, 0.55, 0, FIN.gloss, 0.1); for (const s of [-1, 1]) TA.at(0, 0, 0, s < 0 ? Math.PI : 0, () => { for (let k = 0; k < 4; k++) TA.glass(1.35, 1.0, -2.3 + k * 1.54, 1.15, 1.165, { lit: 0.85, seed: k + i * 5 + 20 }); });
    TA.box(5.6, 0.5, 1.2, 0x2c3556, 0, -0.35, 0, FIN.metal, 0.1); if (i < 1) TA.box(0.6, 1.9, 1.7, 0x1c2136, 3.7, 0.35, 0, FIN.matte, 0.1);
  });
  for (const s of [-1, 1]) { TA.at(s * 11, 0, 0, 0, () => { TA.ball(1.18, 0xfaf6ee, 0, 1.3, 0, FIN.gloss, [0.9, 1.02, 0.97]); TA.put(ballGeo(1.12, 20), 0x141a30, FIN.gloss, s * 0.18, 1.55, 0, 0, 0, 0, [0.88, 0.72, 0.9]); for (const k of [-1, 1]) TA.ball(0.14, 0xfff4d8, s * 0.95, 0.75, k * 0.5, FIN.light); }); }
  TA.build(train);
  updaters.push((t) => { const k = (t / 17) % 2, d = k < 1 ? 1 : -1, u = (k % 1) * 1.5; train.visible = u < 1; train.position.x = d * (-105 + u * 210); });

  // ---- the back alley: flickering lamp, manhole with faint grey mist
  const alleyLamp = new THREE.Mesh(ballGeo(0.2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xbfd6ff, emissiveIntensity: 3 })); alleyLamp.position.set(-38, 5.2, 16.5); g.add(alleyLamp); A.bar([-38, 5.35, 16], [-38, 5.35, 16.5], 0.04, NAVY);
  const manhole = new THREE.Group(); manhole.position.copy(PLAZA_SPOTS.manhole).setY(0.02); g.add(manhole);
  A.at(-41, 0.0, 19, 0, () => { A.cyl(0.85, 0.85, 0.05, 0x3a3f52, 0, 0, 0, FIN.metal, 28); A.put(ringGeo(0.85, 0.06, 32), 0x2b2f3e, FIN.metal, 0, 0.04, 0, 0, HALF); for (let i = -2; i <= 2; i++) A.box(1.1 - Math.abs(i) * 0.18, 0.02, 0.07, 0x9aa0b4, 0, 0.05, i * 0.22, [0.6, 0, 0.7], 0); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; A.cyl(0.05, 0.05, 0.03, 0x565d74, Math.cos(a) * 0.7, 0.05, Math.sin(a) * 0.7, FIN.metal, 8); } });
  const mistMat = new THREE.MeshBasicMaterial({ color: 0xc9cdd8, transparent: true, opacity: 0, depthWrite: false }), mists = [];
  for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(ballGeo(0.5), mistMat.clone()); m.userData.ph = i / 5; manhole.add(m); mists.push(m); }
  updaters.push((t) => {
    alleyLamp.material.emissiveIntensity = Math.sin(t * 23) > 0.6 || Math.sin(t * 3.1) > 0.2 ? 3 : 0.3;
    for (const m of mists) { const k = (t * 0.25 + m.userData.ph) % 1; m.position.set(Math.sin(k * 9 + m.userData.ph * 6) * 0.3, k * 2.2, Math.cos(k * 7) * 0.3); m.scale.setScalar(0.4 + k * 1.2); m.material.opacity = Math.sin(k * Math.PI) * 0.22; }
  });
  buildHomeEntrance(g, A);

  // ---- the news screen (texture assigned by the plaza mode) and its ticker
  const screen = plane(14, 7.875, new THREE.MeshBasicMaterial({ color: 0x222233, toneMapped: false }), 0, 16.7, -31.38); screen.name = 'newsScreen';
  const ticker = document.createElement('canvas'); ticker.width = 1024; ticker.height = 64; const tctx = ticker.getContext('2d'), tickTex = new THREE.CanvasTexture(ticker); tickTex.colorSpace = THREE.SRGBColorSpace;
  plane(14, 0.875, new THREE.MeshBasicMaterial({ map: tickTex, toneMapped: false }), 0, 12.35, -31.36);
  let tickText = 'PRISM NEWS · TURF RUSH IS LIVE · ', tickX = 0, tickT = 0;
  updaters.push((t, dt) => {
    tickX += dt * 120; if ((tickT -= dt) > 0) return; tickT = 1 / 30;
    tctx.fillStyle = '#ffc21a'; tctx.fillRect(0, 0, 1024, 64); tctx.fillStyle = '#1b1530'; tctx.font = '900 34px "Rubik", sans-serif'; tctx.textBaseline = 'middle';
    const w = tctx.measureText(tickText).width; for (let x = -(tickX % w); x < 1024; x += w) tctx.fillText(tickText, x, 34); tickTex.needsUpdate = true;
  });

  A.build(g);
  // ---- Prism Island: the city out to the seawall, the harbour, Lighthouse Point and the sea
  const island = buildIslandSurround(g, { env }); updaters.push((t, dt) => island.update(t, dt));
  const cove = buildCoveDecor(g); updaters.push((t, dt) => cove.update(t, dt));
  return { group: g, screen, island, cove, setTicker: (s) => { tickText = s; }, update(t, dt, fx) { archTime(t); for (const u of updaters) u(t, dt, fx); } };
}

// Prism Heights: the player's own front door
function buildHomeEntrance(g, A) {
  const { z } = PLAZA_SPOTS.home, brass = 0xe0b04a;
  A.at(28, 0, z, -HALF, () => {
    A.box(1.7, 2.75, 0.12, 0x1f9d90, 0, 0.04, 0.04, FIN.gloss, 0.03); for (const s of [-1, 1]) for (const y of [0.3, 1.1]) A.box(0.56, 0.62, 0.05, 0x3fc4b4, s * 0.37, y, 0.12, FIN.gloss, 0.03);
    A.glass(0.42, 0.42, 0, 2.05, 0.115, { lit: 0.9, seed: 7 }); A.put(ringGeo(0.24, 0.045, 24), brass, FIN.metal, 0, 2.26, 0.13); A.ball(0.065, brass, 0.62, 1.2, 0.16, FIN.metal);
    for (const s of [-1, 1]) { A.box(0.22, 3.1, 0.3, 0xfffaf2, s * 0.98, 0, 0.08, FIN.paint, 0.05); A.box(0.1, 0.34, 0.12, NAVY, s * 1.4, 2.25, 0.08, FIN.metal, 0.02); A.ball(0.16, 0xffdca0, s * 1.4, 2.5, 0.22, FIN.light); A.planter(s * 1.95, 0.42, { r: 0.36, h: 0.5, color: 0xd9704e, plant: s < 0 ? 0xff5c8a : 0xffc23d, seed: 50 + s }); }
    A.box(2.5, 0.3, 0.42, 0xfffaf2, 0, 3.0, 0.14, FIN.paint, 0.06); A.awning(0, 3.75, 3.2, { d: 1.1, drop: 0.45, a: 0x1fb5a4, b: 0xfff6e6 }); A.box(1.5, 0.03, 0.95, 0xc98b4a, 0, 0.01, 0.75, FIN.cloth, 0.01);
    A.bar([2.7, 0, 0.7], [2.7, 1.0, 0.7], 0.04, NAVY); A.box(0.36, 0.32, 0.52, 0xff2e88, 2.7, 1.0, 0.7, FIN.gloss, 0.05); A.box(0.04, 0.2, 0.12, SUN, 2.9, 1.2, 0.6, FIN.gloss, 0.01);
  });
  neonSign(g, A, 'PRISM HEIGHTS', 5.6, 0.95, 27.95, 4.55, z, -HALF, { color: '#2ee6d0' });
}

// ---------------------------------------------------------------------------
// Shop interiors: furniture, displays, lights.
function buildInteriorDecor(scene) {
  const g = new THREE.Group(); scene.add(g);
  const W = ROOMS.weapons, G = ROOMS.gear, y = UNDER, A = new Arch({ chunk: 30 }), lights = [], ink = ['#ff2e88', '#3cf0a0', '#ffd21a', '#1e8bff', '#ff7a00', '#a335ff'];
  const light = (x, z, c, i) => { const l = new THREE.PointLight(c, i, 16, 1.6); l.position.set(x, y + 4.1, z); g.add(l); lights.push(l); A.bar([x, y + 5.2, z], [x, y + 4.7, z], 0.02, NAVY); A.cyl(0.12, 0.62, 0.42, 0x2b3150, x, y + 4.3, z, FIN.gloss, 24); A.cyl(0.52, 0.52, 0.03, c, x, y + 4.3, z, FIN.light, 24); };
  light(W.cx - 4.5, W.cz, 0xffd2a0, 24); light(W.cx + 4.5, W.cz, 0xffd2a0, 24); light(G.cx - 4.5, G.cz, 0xe6fff8, 24); light(G.cx + 5, G.cz, 0xffe6ee, 24);
  // room shell: skirting, picture rail, ceiling beams, strip light
  for (const r of [W, G]) {
    const acc = new THREE.Color(r.accent).getHex(), x0 = r.cx - r.w / 2, x1 = r.cx + r.w / 2, z0 = r.cz - r.d / 2, z1 = r.cz + r.d / 2;
    for (const [w, d, x, z] of [[r.w, 0.12, r.cx, z0 + 0.06], [r.w, 0.12, r.cx, z1 - 0.06], [0.12, r.d, x0 + 0.06, r.cz], [0.12, r.d, x1 - 0.06, r.cz]]) { A.box(w, 0.26, d, 0x3a3048, x, y, z, FIN.paint, 0.03); A.box(w, 0.1, d * 1.1, acc, x, y + 4.75, z, [0.4, 0, 2.4], 0.02); A.box(w, 0.12, d * 1.4, 0xfff3e0, x, y + 4.55, z, FIN.paint, 0.03); }
    for (let i = 0; i < 5; i++) A.box(0.22, 0.26, r.d, 0x7a5238, x0 + (i + 0.5) * r.w / 5, y + r.h - 0.26, r.cz, FIN.matte, 0.03);
    // glazed exit doors
    A.at(r.cx, y, z1, Math.PI, () => { A.glass(2.4, 3.2, 0, 0.04, 0.05, { lit: 0.9, seed: 3, tint: 0xffd8b0 }); for (const s of [-1, 0, 1]) A.box(s ? 0.2 : 0.07, 3.3, 0.2, acc, s * 1.28, 0, 0.06, FIN.gloss, 0.03); A.box(2.76, 0.24, 0.24, acc, 0, 3.2, 0.06, FIN.gloss, 0.04); });
    neonSign(g, null, 'EXIT', 1.7, 0.5, r.cx, y + 3.75, z1 + 0.2, Math.PI, { color: '#3cf0a0' });
    for (const [px, pz] of [[x0 + 0.9, z1 - 0.9], [x1 - 0.9, z1 - 0.9]]) { A.planter(px, pz, { y, r: 0.42, h: 0.6, color: 0xd9704e, plant: SUN, seed: px + 90, bush: false }); A.tree(px, pz, { y: y + 0.5, h: 2.4, r: 0.6, seed: px + 60 }); }
  }
  neonSign(g, A, 'BLASTWORKS', 7.6, 1.35, W.cx, y + 3.55, W.cz - W.d / 2, 0, { color: '#ff7a00' }); neonSign(g, A, 'SCALE & THREAD', 8.2, 1.25, G.cx + 3.4, y + 3.5, G.cz - G.d / 2, 0, { color: '#12e0c8' }); neonSign(g, A, 'SALON', 3, 0.9, G.cx - 8, y + 3.6, G.cz - G.d / 2, 0, { color: '#ff2e88', outline: true });
  // ---- Blastworks: pegboard walls with one of every class
  for (const side of [-1, 1]) A.at(W.cx + side * (W.w / 2), y, W.cz - 0.3, -side * HALF, () => { A.box(11, 2.9, 0.1, 0x3b4468, 0, 1.25, 0.03, FIN.paint, 0.03); for (let i = 0; i < 21; i++) for (let j = 0; j < 5; j++) A.box(0.05, 0.05, 0.02, 0x222945, -5.1 + i * 0.51, 1.5 + j * 0.55, 0.085, FIN.matte, 0); A.box(11.2, 0.1, 0.16, 0xff7a00, 0, 4.18, 0.05, FIN.light, 0.02); });
  SHOWCASE_IDS.forEach((id, i) => {
    const side = i % 2 ? 1 : -1, k = Math.floor(i / 2), m = buildWeaponModel(id, new THREE.Color(ink[i % ink.length]), WEAPONS[id].type), box = new THREE.Box3().setFromObject(m), c = box.getCenter(new THREE.Vector3()), L = box.getSize(new THREE.Vector3()), s = Math.min(1.9, 2.0 / Math.max(L.x, L.z, 0.4));
    const h = new THREE.Group(); m.position.copy(c).negate(); h.add(m); h.scale.setScalar(s); h.position.set(W.cx + side * (W.w / 2 - 0.42), y + 1.95 + (k % 2) * 1.25, W.cz - 4.6 + k * 1.5); h.rotation.y = side > 0 ? Math.PI : 0; g.add(h);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.24), new THREE.MeshBasicMaterial({ map: signTexture(WEAPONS[id].name.toUpperCase(), { w: 512, h: 108, size: 48, accent: ink[i % ink.length] }), toneMapped: false })); pl.position.set(W.cx + side * (W.w / 2 - 0.1), h.position.y - 0.56, h.position.z); pl.rotation.y = -side * HALF; g.add(pl);
  });
  const ped = W.pedestal; A.cyl(0.78, 0.92, 0.2, 0x20263e, ped.x, y, ped.z, FIN.metal, 32); A.cyl(0.62, 0.7, 0.7, 0x2c3556, ped.x, y + 0.2, ped.z, FIN.metal, 32); A.cyl(0.8, 0.74, 0.12, 0x20263e, ped.x, y + 0.86, ped.z, FIN.metal, 32);
  const pedRing = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.045, 8, 40).rotateX(HALF), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xff7a00, emissiveIntensity: 2 })); pedRing.position.set(ped.x, y + 0.98, ped.z); g.add(pedRing);
  const display = new THREE.Group(); display.position.set(ped.x, y + 1.6, ped.z); g.add(display);
  A.box(8.3, 0.12, 1.1, 0x3a2a2a, W.cx, y + 1.08, W.cz - 3.35, FIN.gloss, 0.04); A.box(7.8, 0.12, 0.05, 0xff7a00, W.cx, y + 0.18, W.cz - 2.88, FIN.light, 0.02); A.box(0.7, 0.34, 0.5, 0x262d44, W.cx + 2.6, y + 1.2, W.cz - 3.35, FIN.gloss, 0.06); A.box(0.5, 0.26, 0.04, 0x9affd8, W.cx + 2.6, y + 1.56, W.cz - 3.4, [0.3, 0, 1.4], 0.02);
  for (let i = 0; i < 6; i++) { const x = W.cx - 3.4 + i * 0.42; A.cyl(0.16, 0.16, 0.34, 0xe6eaf2, x, y + 1.2, W.cz - 3.3, FIN.metal, 18); A.cyl(0.165, 0.165, 0.2, ink[i], x, y + 1.25, W.cz - 3.3, FIN.gloss, 18); A.put(ringGeo(0.15, 0.012, 16, Math.PI), 0x9aa2b2, FIN.metal, x, y + 1.54, W.cz - 3.3); }
  for (let i = 0; i < 9; i++) { const x = W.cx - 7.6 + i * 1.9; if (Math.abs(x) > 1.6) A.crate(x, y + 0.5, W.cz - 6.25, 0.62, i * 0.7); } for (const s of [-1, 1]) for (let i = 0; i < 9; i++) A.cyl(0.13, 0.13, 0.3, ink[(i + (s > 0 ? 3 : 0)) % 6], W.cx + s * 8.55, y + 1.0, W.cz - 4.6 + i * 1.1, FIN.gloss, 14);
  A.cyl(2.5, 2.5, 0.02, 0xff7a00, W.cx, y + 0.005, W.cz + 1.6, FIN.cloth, 48); A.cyl(2.1, 2.1, 0.02, 0xfff0dc, W.cx, y + 0.012, W.cz + 1.6, FIN.cloth, 48); A.cyl(1.3, 1.3, 0.02, 0xff2e88, W.cx, y + 0.018, W.cz + 1.6, FIN.cloth, 40);
  // a target range corner
  A.at(W.cx + 6.2, y, W.cz - W.d / 2 + 0.7, 0, () => { for (const [r, c] of [[0.8, 0xffffff], [0.6, 0xff2e88], [0.4, 0xffffff], [0.2, 0xff2e88]]) A.put(cylGeo(r, r, 0.06, 28), c, FIN.matte, 0, 2.2, -0.55 + (0.8 - r) * 0.06, 0, HALF); });
  // ---- Scale & Thread: rails of tees, hat stands, shoe wall, mannequins
  CLOTHES.forEach((c, i) => A.at(G.cx + G.w / 2 - 0.62, y + 1.72, G.cz - 1.1 + i * 6.4 / CLOTHES.length, HALF, () => { A.put(chamfer(0.44, 0.56, 0.09, 0.04), c.c1, FIN.cloth); for (const s of [-1, 1]) A.put(chamfer(0.24, 0.17, 0.085, 0.03), c.c2 || c.c1, FIN.cloth, s * 0.29, 0.17, 0, 0, 0, -s * 0.7); A.bar([0, 0.3, 0], [0, 0.42, 0], 0.012, 0xd8dfee, FIN.chrome, 5); }));
  A.bar([G.cx + G.w / 2 - 0.62, y + 2.15, G.cz - 1.4], [G.cx + G.w / 2 - 0.62, y + 2.15, G.cz + 5.5], 0.03, 0xd8dfee, FIN.chrome);
  HATS.slice(1).forEach((h, i) => { const n = Math.ceil((HATS.length - 1) / 2), x = G.cx - G.w / 2 + 0.55, yy = y + 1.2 + (i % 2) * 0.75, z = G.cz - 1.1 + Math.floor(i / 2) * 6.4 / n; A.ball(0.16, 0xf0e4d6, x, yy, z, FIN.matte, [1, 1.12, 1]); A.put(new THREE.SphereGeometry(0.185, 16, 8, 0, 6.283, 0, HALF), h.c1 ?? 0xffffff, FIN.cloth, x, yy + 0.04, z); A.cyl(0.05, 0.12, 0.2, 0xf0e4d6, x, yy - 0.34, z, FIN.matte, 12); if (i % 2) A.box(0.4, 0.05, 6.4 / n, 0xe8fff8, x, yy - 0.4, z, FIN.gloss, 0.01); });
  SHOES.forEach((s, i) => A.at(G.cx + 1.2 + (i % 6) * 0.72, y + 0.5 + Math.floor(i / 6) * 0.55, G.cz + G.d / 2 - 0.5, Math.PI + 0.3, () => { if (i % 6 === 0) A.box(4.6, 0.06, 0.5, 0xe8fff8, -1.8, -0.06, 0, FIN.gloss, 0.01); for (const k of [-0.13, 0.13]) { A.put(chamfer(0.17, 0.15, 0.4, 0.06), s.c1 ?? 0xffffff, FIN.paint, k, 0.12, 0); A.put(chamfer(0.19, 0.06, 0.42, 0.02), 0xffffff, FIN.paint, k, 0.03, 0); } }));
  const mirror = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.4), new THREE.MeshStandardMaterial({ color: 0xdff0ff, roughness: 0.03, metalness: 1 })); mirror.position.set(G.cx - 8, y + 1.95, G.cz - G.d / 2 + 0.06); g.add(mirror);
  A.at(G.cx - 8, y + 0.7, G.cz - G.d / 2, 0, () => { for (const s of [-1, 1]) { A.box(0.14, 2.6, 0.12, 0xff8ab0, s * 0.92, -0.05, 0.05, FIN.gloss, 0.03); for (let i = 0; i < 6; i++) A.ball(0.065, 0xffe9c4, s * 0.92, 0.2 + i * 0.42, 0.14, FIN.light); } A.box(1.98, 0.14, 0.12, 0xff8ab0, 0, 2.5, 0.05, FIN.gloss, 0.03); A.box(2.2, 0.1, 0.5, 0xfff0f4, 0, -0.1, 0.26, FIN.gloss, 0.03); for (let i = 0; i < 5; i++) A.cyl(0.05, 0.06, 0.2, ink[i], -0.7 + i * 0.22, 0, 0.3, FIN.gloss, 10); });
  A.at(G.cx - 8, y + 0.3, G.cz - 5.2, 0, () => { A.cyl(0.36, 0.4, 0.08, 0xd8dfee, 0, 0, 0, FIN.chrome, 24); A.cyl(0.08, 0.08, 0.4, 0xd8dfee, 0, 0, 0, FIN.chrome, 12); A.box(0.72, 0.2, 0.7, 0xff2e88, 0, 0.36, 0, FIN.gloss, 0.09); });
  A.box(6.3, 0.12, 1.1, 0xffffff, G.cx + 3.5, y + 1.08, G.cz - 3.75, FIN.gloss, 0.04); A.box(5.8, 0.1, 0.05, 0x12e0c8, G.cx + 3.5, y + 0.18, G.cz - 3.27, FIN.light, 0.02); A.box(0.6, 0.3, 0.45, 0x262d44, G.cx + 5.3, y + 1.2, G.cz - 3.75, FIN.gloss, 0.06); for (let i = 0; i < 4; i++) A.box(0.5, 0.07, 0.4, ink[i], G.cx + 1.6, y + 1.2 + i * 0.075, G.cz - 3.75, FIN.cloth, 0.03, i * 0.1);
  A.cyl(1.55, 1.55, 0.03, 0x12c9b4, G.tryOn.x, y + 0.005, G.tryOn.z, FIN.cloth, 48); A.cyl(1.25, 1.25, 0.03, 0xeafffa, G.tryOn.x, y + 0.012, G.tryOn.z, FIN.cloth, 48);
  const dummies = [];
  const r = rng(77); for (let i = 0; i < 3; i++) { const x = G.cx - 2.6 - i * 0.02, z = G.cz - 5.9; void x; const px = G.cx - 4.6 + i * 1.55; A.cyl(0.5, 0.56, 0.3, 0xffffff, px, y, z - 0.6, FIN.gloss, 28); A.put(ringGeo(0.53, 0.025, 32), 0x12e0c8, FIN.light, px, y + 0.26, z - 0.6, 0, HALF); const k = new Dripkin(randomLook(r), ink[i * 2]); k.emote = 'pose'; k.root.position.set(px, y + 0.3, z - 0.6); k.root.rotation.y = 0.2 - i * 0.2; g.add(k.root); dummies.push(k); }
  A.build(g);
  return {
    group: g, display, lights,
    update(t, dt = 0.016) { display.rotation.y = t * 0.8; pedRing.material.emissiveIntensity = 1.5 + Math.sin(t * 3) * 0.5; if (g.visible) for (const k of dummies) k.update(dt, { grounded: true }); },
    dispose() { for (const k of dummies) k.dispose(); },
  };
}
