// Level-building helpers for Old Prism: palettes for weathered stone, rust and
// bleached paint, markers for the island mechanics (tides, bleach fog, gusts,
// tide locks) and ruin decor (vines, broken neon, rubble, puddles, laundry
// lines, Pallor & Co. bleach barrels, high-water marks, streamers).
import * as THREE from 'three';
import { signTexture } from '../world/textures.js';
import { canvasTexture, HFONT, BFONT, std, glowMat, part, rod, v3 } from '../story/kit.js';
import { rockPile, makeSea } from '../world/seaside.js';
import { rng } from '../util.js';

// ---- palettes (everything is faded; ink is the only real color here)
export const P = {
  stone: { mat: 'concrete', color: 0xa8a49a }, stone2: { mat: 'concrete', color: 0x98968e }, dark: { mat: 'concreteDark', color: 0x8a8a84 },
  tiles: { mat: 'tiles', color: 0xb4b2a8 }, wood: { mat: 'wood', color: 0x9a8670 }, rotten: { mat: 'wood', color: 0x7a6e5e },
  rust: { mat: 'container', color: 0x9a6a52 }, rust2: { mat: 'container', color: 0x7a7468 }, grate: { mat: 'grate', color: 0x8a8a88 },
  brick: { mat: 'brick', color: 0xa89890 }, facade: { mat: 'facade', color: 0xa8aca4 }, facade2: { mat: 'facade2', color: 0xb0aaa0 },
  wall: { mat: 'container', color: 0x8c8a86 }, paper: { mat: 'wallpaper', color: 0x9a968e },
};

// ---- island mechanic markers (instantiated by island/mechanics.js)
export function isleOf(c) {
  return c.isle || (c.isle = { tides: [], fogs: [], gales: [], locks: [], gates: [], boat: null, wick: null, shop: null, album: null, notes: [], streamers: [] });
}
// periodic bleach surge over a low area: calm -> bell + warning -> surge -> hold -> ebb
export function tide(c, min, max, o = {}) {
  isleOf(c).tides.push({ min, max, low: o.low ?? -1.2, high: o.high ?? 1.0, calm: o.calm ?? 7, warn: o.warn ?? 2.6, hold: o.hold ?? 3, phase: o.phase ?? 0, id: o.id || null });
}
// bleach fog: fades you out unless you're in the light of a lit beacon (a lantern)
export function fog(c, min, max, o = {}) { isleOf(c).fogs.push({ min: v3(min), max: v3(max), dps: o.dps ?? 9, drain: o.drain ?? 0.16, n: o.n ?? 1 }); }
export function beacon(c, p, o = {}) { c.lantern(p, { r: o.r ?? 7.5, color: o.color ?? 0xffe6a0, lit: !!o.lit }); }
// gusts: calm -> streamers whip + whistle -> push along dir (swimmers and sheltered players hold on)
export function gale(c, min, max, dir, o = {}) {
  const l = Math.hypot(dir[0], dir[1]) || 1;
  isleOf(c).gales.push({ min: v3(min), max: v3(max), dir: [dir[0] / l, dir[1] / l], force: o.force ?? 10, calm: o.calm ?? 4.5, warn: o.warn ?? 1.3, gust: o.gust ?? 1.8, phase: o.phase ?? 0, poles: o.poles || [], radial: o.radial || null });
}
// a flooded basin whose water level follows its valves; barges float on it
export function lock(c, id, min, max, levels, o = {}) {
  const L = { id, min, max, levels, start: o.start ?? 0, barges: [], valves: o.valves || [] };
  for (const b of o.barges || []) {
    const top = levels[L.start];
    const d = c.dyn([b[0], top - 0.55, b[1]], [b[2], top + 0.3, b[3]], { mat: 'wood', color: 0x9a7a5a, sweep: { min: new THREE.Vector3(b[0], Math.min(...levels) - 0.6, b[1]), max: new THREE.Vector3(b[2], Math.max(...levels) + 0.4, b[3]) } });
    L.barges.push(d);
  }
  isleOf(c).locks.push(L);
  return L;
}
// a valve wheel: a paint switch that sends lock `lockId` to level index `to`
export function valve(c, id, min, max, face, lockId, to, o = {}) {
  const sw = c.paintSwitch(id, min, max, face, { label: o.label || (to ? 'Valve open: the water is rising' : 'Valve open: the water is draining') });
  const L = isleOf(c).locks.find((l) => l.id === lockId);
  if (L) L.valves.push({ id, to });
  // a big iron wheel on the panel so it reads as a valve
  const cx = (min[0] + max[0]) / 2, cy = (min[1] + max[1]) / 2, cz = (min[2] + max[2]) / 2;
  const n = { px: [1, 0, 0], nx: [-1, 0, 0], pz: [0, 0, 1], nz: [0, 0, -1] }[face] || [0, 0, 1];
  const g = new THREE.Group();
  g.position.set(cx + n[0] * ((max[0] - min[0]) / 2 + 0.12), cy, cz + n[2] * ((max[2] - min[2]) / 2 + 0.12));
  g.rotation.y = Math.atan2(n[0], n[2]);
  c.decor.add(g);
  const m = c.mat('valveIron', () => std(0xb8643c, 0.45, 0.6));
  part(g, new THREE.TorusGeometry(0.42, 0.06, 8, 20), m, { shadow: false });
  for (let i = 0; i < 3; i++) part(g, new THREE.BoxGeometry(0.8, 0.05, 0.05), m, { rot: [0, 0, (i * Math.PI) / 3], shadow: false });
  return sw;
}
// hub level gates, the boat, the keeper, Bix's shack, the postcard album
export function gateTo(c, id, p, yaw = 0, o = {}) { isleOf(c).gates.push({ id, pos: v3(p), yaw, label: o.label || null }); }

// ---- decor
const R0 = rng(1234);
export const vineMat = (c) => c.mat('vine', () => {
  const t = canvasTexture(64, 256, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    const R = rng(5);
    x.strokeStyle = '#3f5a2a'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(w / 2, 0); for (let y = 0; y < h; y += 16) x.lineTo(w / 2 + Math.sin(y * 0.08) * 10, y); x.stroke();
    for (let i = 0; i < 70; i++) { x.fillStyle = ['#5a7a3a', '#6e8f45', '#4a6a30', '#7a9a50'][i % 4]; const y = R() * h, xx = w / 2 + Math.sin(y * 0.08) * 10 + (R() - 0.5) * 34; x.beginPath(); x.ellipse(xx, y, 6, 3.5, R() * 3, 0, 7); x.fill(); }
  });
  return new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.9 });
});
// vines hanging down a wall: p = top centre, n = wall normal (x/z unit), len, count across width w
export function vines(c, p, n, len, w = 2, count = 3) {
  const m = vineMat(c);
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1) - 0.5;
    const l = len * (0.6 + R0() * 0.4);
    const mesh = part(c.decor, new THREE.PlaneGeometry(0.7, l), m, { shadow: false });
    mesh.position.set(p[0] - n[2] * t * w + n[0] * 0.04, p[1] - l / 2, p[2] + n[0] * t * w + n[2] * 0.04);
    mesh.rotation.y = Math.atan2(n[0], n[2]);
  }
}
// overgrown bush / ivy mound
export function bush(c, p, s = 1) {
  const leaf = c.mat('bushLeaf', () => std(0x5a7a40, 0.9));
  const leaf2 = c.mat('bushLeaf2', () => std(0x6e8a48, 0.9));
  for (let i = 0; i < 4; i++) part(c.decor, new THREE.IcosahedronGeometry(0.5 * s + R0() * 0.3 * s, 0), i % 2 ? leaf : leaf2, { pos: [p[0] + (R0() - 0.5) * s, p[1] + 0.3 * s + R0() * 0.3 * s, p[2] + (R0() - 0.5) * s], shadow: false });
}
// a scraggly tree that grew out of the paving
export function wildTree(c, p, s = 1) {
  const bark = c.mat('wildBark', () => std(0x5a4a3a, 0.9));
  rod(c.decor, p, [p[0] + 0.3 * s, p[1] + 3.2 * s, p[2] + 0.2 * s], 0.16 * s, bark);
  const leaf = c.mat('wildLeaf', () => std(0x6a8048, 0.9, 0, { flatShading: true }));
  for (let i = 0; i < 5; i++) part(c.decor, new THREE.IcosahedronGeometry((0.9 + R0() * 0.6) * s, 0), leaf, { pos: [p[0] + (R0() - 0.5) * 2 * s, p[1] + (3.4 + R0()) * s, p[2] + (R0() - 0.5) * 2 * s], shadow: false });
}
// a neon sign with dead letters that flickers now and then
export function brokenNeon(c, text, p, w, h, yaw, accent = '#ff4fa0', o = {}) {
  const dead = o.dead || [];
  const t = canvasTexture(1024, Math.round(1024 * h / w), (x, W, H) => {
    x.fillStyle = '#20222a'; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#3a3c44'; x.lineWidth = 10; x.strokeRect(5, 5, W - 10, H - 10);
    x.font = `${Math.round(H * 0.62)}px ${HFONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    const chars = [...text];
    const total = x.measureText(text).width;
    let cx = W / 2 - total / 2;
    for (let i = 0; i < chars.length; i++) {
      const cw = x.measureText(chars[i]).width;
      const off = dead.includes(i);
      x.fillStyle = off ? '#3a3a40' : accent;
      x.shadowColor = off ? 'transparent' : accent; x.shadowBlur = off ? 0 : 18;
      x.fillText(chars[i], cx + cw / 2, H / 2 + 4);
      cx += cw;
    }
  });
  const mat = new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
  const mesh = part(c.decor, new THREE.PlaneGeometry(w, h), mat, { pos: p, rot: [o.tilt || 0, yaw, o.roll || 0], shadow: false });
  const seed = R0() * 10;
  c.updaters.push((dt, S) => { const k = S.time * 9 + seed; mat.color.setScalar(Math.sin(k) > 0.85 || Math.sin(k * 0.37) > 0.6 ? 0.25 : 1); });
  return mesh;
}
// faded painted wall sign (shop name, etc.)
export function fadedSign(c, text, p, w, h, yaw, o = {}) {
  const t = signTexture(text, { w: 1024, h: Math.round(1024 * h / w), size: o.size || 120, bg: o.bg || '#5a5852', fg: o.fg || '#c8c2b4', accent: o.accent || '#7a766c', font: HFONT });
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, transparent: !!o.alpha });
  return part(c.decor, new THREE.PlaneGeometry(w, h), m, { pos: p, rot: [o.tilt || 0, yaw, o.roll || 0], shadow: false });
}
export function rubble(c, cx, y, cz, r = 1.5, n = 6, color = 0x8a8680) {
  const list = [];
  const R = rng(Math.floor(cx * 13 + cz * 7));
  for (let i = 0; i < n; i++) list.push([cx + (R() - 0.5) * r * 2, y + 0.1, cz + (R() - 0.5) * r * 2, 0.3 + R() * 0.5, 0.2 + R() * 0.35, 0.3 + R() * 0.5]);
  const m = rockPile(list, { seed: Math.floor(cx + cz), moss: null, color });
  c.decor.add(m);
  return m;
}
// shallow water (decor only; walkable floor stays underneath)
export function puddle(c, x0, x1, z0, z1, y, color = 0x6a8a88) {
  const m = c.mat('puddle' + color, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.72, emissive: new THREE.Color(color).multiplyScalar(0.08), depthWrite: false }));
  return part(c.decor, new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), m, { pos: [(x0 + x1) / 2, y + 0.03, (z0 + z1) / 2], shadow: false, receive: true });
}
// open sea around (and under) a level, plus a distant ruined skyline
export function seaAround(c, y = -4, o = {}) {
  const sea = makeSea(y, o.color ?? 0x5a8a8c, { shallow: o.shallow ?? 0x8ab0aa, deep: o.deep ?? 0x2a4a4e, center: o.center || [0, 0], radii: [60, 400], size: 1200 });
  c.decor.add(sea);
  c.updaters.push((dt, S) => { sea.userData.uniforms.uTime.value = S.time; });
  return sea;
}
// a dark band on walls marking how high the tide reaches
export function highWater(c, p, w, yaw) {
  const m = c.mat('highWater', () => new THREE.MeshBasicMaterial({ color: 0x3a4a48, transparent: true, opacity: 0.55, depthWrite: false }));
  return part(c.decor, new THREE.PlaneGeometry(w, 0.22), m, { pos: p, rot: [0, yaw, 0], shadow: false });
}
// a laundry line between two points (rope + faded clothes); pair it with c.rail() to make it rideable
export function laundry(c, a, b, n = 6) {
  const rope = c.mat('laundryRope', () => std(0xd8ccb0, 0.9));
  rod(c.decor, a, b, 0.025, rope, { seg: 5, shadow: false });
  const cols = [0xd8a8a8, 0xa8c4d8, 0xd8d0a0, 0xb8d8b0, 0xc8b0d8, 0xe0e0e0];
  const A = v3(a), B = v3(b);
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 1);
    const p = A.clone().lerp(B, t);
    const m = c.mat('cloth' + (i % 6), () => std(cols[i % 6], 0.95, 0, { side: THREE.DoubleSide }));
    const w = 0.5 + R0() * 0.4, h = 0.6 + R0() * 0.5;
    const mesh = part(c.decor, new THREE.PlaneGeometry(w, h), m, { pos: [p.x, p.y - h / 2 - 0.04, p.z], shadow: false });
    mesh.lookAt(p.x + (B.z - A.z), p.y - h / 2, p.z - (B.x - A.x));
    const ph = R0() * 6;
    c.updaters.push((dt, S) => { mesh.rotation.x = Math.sin(S.time * 2.2 + ph) * 0.15 + (S.galeK || 0) * 0.9; });
  }
}
// Pallor & Co. harbour bleach barrels (story clue)
let barrelTex = null;
export function bleachBarrels(c, list) {
  if (!barrelTex || !barrelTex.image) {
    barrelTex = canvasTexture(256, 128, (x, w, h) => {
      x.fillStyle = '#e8ecee'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#5a6a74'; x.fillRect(0, 10, w, 8); x.fillRect(0, h - 18, w, 8);
      x.fillStyle = '#3a4a54'; x.textAlign = 'center';
      x.font = `28px ${HFONT}`; x.fillText('PALLOR & CO.', w / 2, 56);
      x.font = `800 15px ${BFONT}`; x.fillText('HARBOUR BLEACH · EXPORT', w / 2, 82);
      x.font = `800 12px ${BFONT}`; x.fillText('SPOTLESS GUARANTEED', w / 2, 102);
    });
  }
  const mat = c.mat('bleachBarrel', () => new THREE.MeshStandardMaterial({ map: barrelTex, roughness: 0.6, metalness: 0.2 }));
  const lid = c.mat('bleachLid', () => std(0x9aa8b0, 0.5, 0.5));
  for (const [x, y, z, tip = 0] of list) {
    const g = new THREE.Group(); g.position.set(x, y, z); c.decor.add(g);
    if (tip) { g.rotation.z = Math.PI / 2; g.position.y += 0.4; g.rotation.y = tip; }
    part(g, new THREE.CylinderGeometry(0.4, 0.4, 1.0, 14), mat, { pos: [0, 0.5, 0] });
    part(g, new THREE.CylinderGeometry(0.41, 0.41, 0.05, 14), lid, { pos: [0, 1.0, 0], shadow: false });
    if (tip) { const pd = puddle(c, -0.8, 0.8, 0.4, 1.6, 0, 0xe8f0f0); pd.position.set(x + Math.cos(tip) * 1.0, y + 0.02, z - Math.sin(tip) * 1.0); }
  }
}
// a pole with a pennant: whips in gusts (registered for the gale animation)
export function streamer(c, p, h = 3, color = 0xd8d0c0) {
  const pole = c.mat('streamerPole', () => std(0x4a4a50, 0.6, 0.5));
  rod(c.decor, p, [p[0], p[1] + h, p[2]], 0.04, pole, { seg: 6, shadow: false });
  const geo = new THREE.PlaneGeometry(1.4, 0.4, 6, 1); geo.translate(0.7, 0, 0);
  const flag = part(c.decor, geo, c.mat('pennant' + color, () => std(color, 0.9, 0, { side: THREE.DoubleSide })), { pos: [p[0], p[1] + h - 0.25, p[2]], shadow: false });
  const base = geo.attributes.position.array.slice();
  isleOf(c).streamers.push({ flag, base, p: v3(p), ph: R0() * 6 });
  return flag;
}
// broken street lamp (decor)
export function oldLamp(c, p, lit = false) {
  const iron = c.mat('oldLampIron', () => std(0x3a3a3e, 0.6, 0.5));
  rod(c.decor, p, [p[0], p[1] + 3.6, p[2]], 0.07, iron, { seg: 6 });
  rod(c.decor, [p[0], p[1] + 3.6, p[2]], [p[0] + 0.7, p[1] + 3.8, p[2]], 0.05, iron, { seg: 5, shadow: false });
  part(c.decor, new THREE.SphereGeometry(0.2, 10, 8), lit ? glowMat(0xffd8a0, 2.6) : c.mat('deadBulb', () => std(0x6a6a64, 0.3)), { pos: [p[0] + 0.7, p[1] + 3.62, p[2]], shadow: false });
}
// a handwritten note / logbook page on a wall (environmental storytelling)
export function note(c, lines, p, yaw, o = {}) {
  const t = canvasTexture(256, 320, (x, w, h) => {
    x.fillStyle = o.paper || '#e8e0cc'; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(120,100,80,0.25)'; for (let y = 50; y < h; y += 26) { x.beginPath(); x.moveTo(14, y); x.lineTo(w - 14, y); x.stroke(); }
    x.fillStyle = '#3a3028'; x.font = `800 22px ${BFONT}`; x.textAlign = 'left';
    lines.forEach((l, i) => x.fillText(l, 18, 44 + i * 26, w - 30));
  });
  return part(c.decor, new THREE.PlaneGeometry(0.8, 1.0), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.25 }), { pos: p, rot: [0, yaw, 0], shadow: false });
}
// a crumbling building facade drawn as decor in front of a collision box face
export function windowsRow(c, x0, x1, y, z, yaw, o = {}) {
  const frame = c.mat('winFrame', () => std(0x5a5650, 0.8));
  const dark = c.mat('winDark', () => std(0x1e2226, 0.4, 0.2));
  const broken = c.mat('winBroken', () => std(0x6a7a7c, 0.2, 0.3, { transparent: true, opacity: 0.6 }));
  const step = o.step || 2.4;
  for (let x = x0; x <= x1; x += step) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = yaw; c.decor.add(g);
    part(g, new THREE.BoxGeometry(1.3, 1.6, 0.08), frame, { shadow: false });
    part(g, new THREE.PlaneGeometry(1.1, 1.4), R0() < 0.35 ? broken : dark, { pos: [0, 0, 0.05], shadow: false });
  }
}
export { rng };
