// Every weapon and bomb, modelled from rounded, bevelled shapes.
//
// Frame: +z is forward (where ink leaves, or where the business end is), +y is
// up, and the origin is where the right hand grips. userData.fore is where the
// left hand goes (null = one-handed), userData.muzzle where shots start. Moving
// pieces are child groups named drum / spinner / canopy / string / arrow /
// pinwheel. All of it shares one material program: colour and finish are vertex
// attributes, and `ink` surfaces take the team colour.
import * as THREE from 'three';
import { MODELS, weaponTypeOf } from './arsenal.js';
import { FADE, RIM } from './skinshader.js';

const PI = Math.PI, HP = PI / 2;

// ------------------------------------------------------------------ material
export function gearMaterial(color = '#ff2e88') {
  const u = { uTeam: { value: new THREE.Color(color) }, uFade: { value: 1 }, uTime: { value: 0 }, uRim: { value: 0.32 }, uPulse: { value: 0 } };
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.95 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFin; varying vec4 vFin; varying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFin = aFin; vOP = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uTeam; uniform float uFade, uRim, uTime, uPulse; varying vec4 vFin; varying vec3 vOP;')
      .replace('#include <color_fragment>', FADE + `
#include <color_fragment>
float inkF = vFin.w > 0.5 && vFin.w < 1.5 ? 1.0 : 0.0, neon = vFin.w > 1.5 ? 1.0 : 0.0;
if (inkF > 0.5) { // liquid: lighter towards the light, slow bubbles
  float b = 0.0; for (int i = 0; i < 3; i++) { vec3 q = fract(vOP * vec3(14.0, 11.0, 14.0) + vec3(float(i) * 0.37, -uTime * (0.25 + float(i) * 0.1), float(i) * 0.71)) - 0.5; b = max(b, smoothstep(0.16, 0.10, length(q))); }
  diffuseColor.rgb = uTeam * (1.0 + b * 0.45);
}
if (neon > 0.5 && dot(diffuseColor.rgb, vec3(1.0)) < 0.01) diffuseColor.rgb = uTeam;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFin.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFin.z;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * (inkF * (0.22 + uPulse) + neon * 1.7);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat = vFin.y;')
      .replace('#include <opaque_fragment>', RIM + '\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'c2-gear';
  m.userData.u = u;
  return m;
}
// finish: roughness, clearcoat, metalness, kind (1 ink, 2 neon)
const FIN = { plastic: [0.36, 0.55, 0, 0], matte: [0.7, 0, 0, 0], rubber: [0.82, 0, 0, 0], metal: [0.26, 0.3, 0.75, 0], wood: [0.6, 0.25, 0, 0], ink: [0.1, 1, 0, 1], glass: [0.05, 1, 0, 0], neon: [0.4, 0, 0, 2], cloth: [0.9, 0, 0, 0] };

// ------------------------------------------------------------------ shapes
// Box with rounded edges.
export function rb(w, h, d, r = 0.02, s = 2) {
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const n = s * 2 + 1, g = new THREE.BoxGeometry(1, 1, 1, n, n, n).toNonIndexed(), P = g.attributes.position, N = g.attributes.normal, v = new THREE.Vector3(), c = new THREE.Vector3();
  const half = [w / 2 - r, h / 2 - r, d / 2 - r], q = (t) => { const k = Math.round((t + 0.5) * n); return k <= s ? [-1, (k - s) / s] : [1, (k - s - 1) / s]; };
  for (let i = 0; i < P.count; i++) {
    const a = [P.getX(i), P.getY(i), P.getZ(i)].map(q);
    // tan spacing keeps the corner patches even
    v.set(...a.map(([, t]) => Math.tan(t * PI / 4))).normalize();
    c.set(a[0][0] * half[0], a[1][0] * half[1], a[2][0] * half[2]);
    P.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r); N.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
// Turned on a lathe around z. profile: [[radius, z], ...]; corners are bevelled.
export function turn(profile, seg = 24, bevel = 0.008) {
  const E = [];
  for (let i = 0; i < profile.length - 1; i++) {
    const [r0, z0] = profile[i], [r1, z1] = profile[i + 1], l = Math.hypot(r1 - r0, z1 - z0);
    if (l < 1e-6) continue;
    const b = Math.min(bevel, l * 0.42), dr = (r1 - r0) / l, dz = (z1 - z0) / l, n = [dz, -dr];
    const b0 = i ? b : 0, b1 = i < profile.length - 2 ? b : 0;
    E.push([r0 + dr * b0, z0 + dz * b0, n], [r1 - dr * b1, z1 - dz * b1, n]);
  }
  const pos = [], nor = [], idx = [];
  for (const [r, z, n] of E) for (let s = 0; s <= seg; s++) { const a = (s / seg) * PI * 2, c = Math.cos(a), q = Math.sin(a); pos.push(c * r, q * r, z); nor.push(c * n[0], q * n[0], n[1]); }
  for (let k = 0; k < E.length - 1; k++) for (let s = 0; s < seg; s++) { const a = k * (seg + 1) + s, b = a + seg + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return g;
}
const cyl = (r, l, seg = 20, bevel = 0.006) => turn([[0, -l / 2], [r, -l / 2], [r, l / 2], [0, l / 2]], seg, bevel);
const taper = (r0, r1, l, seg = 20, bevel = 0.006) => turn([[0, -l / 2], [r0, -l / 2], [r1, l / 2], [0, l / 2]], seg, bevel);
const pipe = (R, r, l, seg = 24) => turn([[r, -l / 2], [R, -l / 2], [R, l / 2], [r, l / 2], [r, -l / 2]], seg, 0.004);
const ball = (r, s = 18) => new THREE.SphereGeometry(r, s, Math.ceil(s * 0.7));
const pill = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 18).rotateX(HP);
const ring = (R, r, s = 32) => new THREE.TorusGeometry(R, r, 10, s);
const tube = (pts, r, seg = 24, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), seg, r, 9, closed);
// flat outline pushed out in x, with bevelled rims. pts are [z, y].
function plate(pts, w, bevel = 0.006, holes = []) {
  const path = (P, S) => { P.forEach(([z, y], i) => (i ? S.lineTo(z, y) : S.moveTo(z, y))); S.closePath(); return S; };
  const s = path(pts, new THREE.Shape());
  for (const h of holes) s.holes.push(path(h, new THREE.Path()));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, w - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 10 });
  g.translate(0, 0, -(w - bevel * 2) / 2);
  return g.rotateY(-HP); // shape x -> z
}
const arcPts = (cx, cy, r, a0, a1, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * (i / n); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });

// ------------------------------------------------------------------ assembler
class Kit {
  constructor(mat) { this.mat = mat; this.g = new THREE.Group(); this.parts = new Map([['', { list: [], group: this.g }]]); this.cur = ''; }
  // start a moving part (or go back to the body with '')
  part(name, pos = [0, 0, 0]) {
    if (!this.parts.has(name)) { const group = new THREE.Group(); group.name = name; group.position.set(...pos); this.g.add(group); this.parts.set(name, { list: [], group }); }
    this.cur = name;
    return this.parts.get(name).group;
  }
  add(geo, color, fin = 'plastic', pos = [0, 0, 0], rot = [0, 0, 0], sc = 1) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), Array.isArray(sc) ? new THREE.Vector3(...sc) : new THREE.Vector3(sc, sc, sc));
    this.parts.get(this.cur).list.push([geo.applyMatrix4(m), color, FIN[fin]]);
    return this;
  }
  // both sides at once
  pair(geo, color, fin, pos, rot = [0, 0, 0], sc) { this.add(geo.clone(), color, fin, pos, rot, sc); return this.add(geo, color, fin, [-pos[0], pos[1], pos[2]], [rot[0], -rot[1], -rot[2]], sc); }
  done(muzzle, fore = null) {
    for (const { list, group } of this.parts.values()) {
      if (!list.length) continue;
      let nv = 0, ni = 0;
      for (const [g] of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
      const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), fin = new Float32Array(nv * 4), idx = new Uint32Array(ni), c = new THREE.Color();
      let v = 0, i = 0;
      for (const [g, color, f] of list) {
        const n = g.attributes.position.count;
        pos.set(g.attributes.position.array, v * 3); nor.set(g.attributes.normal.array, v * 3);
        c.set(color ?? 0x000000);
        for (let k = 0; k < n; k++) { col[(v + k) * 3] = c.r; col[(v + k) * 3 + 1] = c.g; col[(v + k) * 3 + 2] = c.b; fin.set(f, (v + k) * 4); }
        if (g.index) for (let k = 0; k < g.index.count; k++) idx[i++] = g.index.array[k] + v; else for (let k = 0; k < n; k++) idx[i++] = v + k;
        v += n; g.dispose();
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('aFin', new THREE.BufferAttribute(fin, 4)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
      const m = new THREE.Mesh(geo, this.mat);
      m.castShadow = true; m.receiveShadow = true;
      group.add(m);
    }
    this.g.userData.muzzle = new THREE.Vector3(...muzzle);
    this.g.userData.fore = fore ? new THREE.Vector3(...fore) : null;
    return this.g;
  }
}
const DARK = 0x2a2740, GREY = 0x8d90a8, WHITE = 0xf6f3ee, GOLD = 0xf0b83c, STEEL = 0xc4cad8, WOOD = 0xb9793f;

// ------------------------------------------------------------------ shared bits
const grip = (k, c = DARK, o = {}) => k.add(rb(0.044, 0.115, 0.058, 0.018), c, 'rubber', [0, -0.03 + (o.y || 0), o.z || 0], [0.22, 0, 0]);
const guard = (k, c = DARK) => k.add(ring(0.032, 0.0075, 20), c, 'plastic', [0, 0.0, 0.052], [0, HP, 0]).add(rb(0.012, 0.03, 0.012, 0.005), GOLD, 'plastic', [0, 0.004, 0.045], [-0.2, 0, 0]);
// clear canister with ink inside and capped ends, lying along z
const canister = (k, r, l, pos, cap, rot = [0, 0, 0]) => {
  const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot); g.updateMatrix();
  const put = (geo, c, f) => { geo.applyMatrix4(g.matrix); k.add(geo, c, f); };
  put(cyl(r, l, 22, r * 0.25), null, 'ink');
  for (const s of [-1, 1]) put(cyl(r * 1.13, l * 0.16, 22).translate(0, 0, s * l * 0.46), cap, 'plastic');
  for (let i = 0; i < 3; i++) put(rb(r * 0.16, r * 0.16, l * 0.8, 0.004).translate(Math.cos(i * 2.09 + HP) * r * 1.06, Math.sin(i * 2.09 + HP) * r * 1.06, 0), cap, 'plastic');
};
const vents = (k, n, x, y, z, dz, c = DARK) => { for (let i = 0; i < n; i++) k.pair(rb(0.006, 0.036, 0.011, 0.003), c, 'matte', [x, y, z + i * dz], [0.35, 0, 0]); };

// ------------------------------------------------------------------ builders, one per class
const BUILD = {
  shooter(k, s, id) {
    const c = s.c ?? 0xffffff, a = s.a ?? 0xff7a3c;
    if (s.kind === 'bottle') { // a shaken-up soda bottle on a pistol frame
      grip(k); guard(k);
      k.add(rb(0.07, 0.055, 0.2, 0.022), a, 'plastic', [0, 0.05, 0.05]);
      k.add(turn([[0, -0.17], [0.052, -0.17], [0.06, -0.13], [0.06, -0.02], [0.05, 0.02], [0.06, 0.06], [0.055, 0.1], [0.024, 0.18], [0.024, 0.22], [0, 0.22]], 26, 0.014), null, 'ink', [0, 0.115, 0.1]);
      k.add(pipe(0.063, 0.05, 0.075, 26), WHITE, 'plastic', [0, 0.115, 0.02]).add(pipe(0.0645, 0.05, 0.02, 26), a, 'plastic', [0, 0.115, 0.02]);
      k.add(turn([[0.014, 0.0], [0.034, 0.0], [0.034, 0.05], [0.026, 0.085], [0.014, 0.085], [0.014, 0]], 22), a, 'plastic', [0, 0.115, 0.31]);
      for (let i = 0; i < 10; i++) k.add(rb(0.006, 0.006, 0.045, 0.002), c, 'plastic', [Math.cos(i * 0.628) * 0.034, 0.115 + Math.sin(i * 0.628) * 0.034, 0.336]);
      return k.done([0, 0.115, 0.41], [0, 0.03, 0.15]);
    }
    if (s.kind === 'pipette') { // lab dropper with a rubber bulb
      grip(k, a); guard(k, a);
      k.add(turn([[0, -0.13], [0.03, -0.12], [0.052, -0.06], [0.048, 0.0], [0.03, 0.03], [0, 0.03]], 24, 0.016), a, 'rubber', [0, 0.075, -0.02]);
      k.add(cyl(0.037, 0.045, 24), WHITE, 'plastic', [0, 0.075, 0.035]).add(cyl(0.028, 0.24, 24), null, 'ink', [0, 0.075, 0.17]);
      for (let i = 0; i < 5; i++) k.add(ring(0.0285, 0.0032, 22), WHITE, 'plastic', [0, 0.075, 0.09 + i * 0.04]);
      k.add(turn([[0, 0], [0.031, 0], [0.028, 0.03], [0.012, 0.09], [0.008, 0.16], [0, 0.16]], 22), c, 'glass', [0, 0.075, 0.29]);
      return k.done([0, 0.075, 0.46], [0, 0.045, 0.16]);
    }
    if (s.kind === 'marker') { // giant felt-tip, held like a rifle
      grip(k); guard(k);
      k.add(cyl(0.05, 0.34, 28, 0.012), c, 'plastic', [0, 0.078, 0.06]).add(cyl(0.0515, 0.12, 28), WHITE, 'matte', [0, 0.078, 0.09]);
      k.add(rb(0.02, 0.03, 0.09, 0.006), a, 'plastic', [0, 0.078, 0.09], [0, 0, 0], [5.3, 0.4, 1]);
      k.add(cyl(0.054, 0.03, 28), null, 'ink', [0, 0.078, -0.115]).add(turn([[0, 0], [0.042, 0], [0.036, 0.04], [0.024, 0.05], [0.024, 0.07], [0, 0.07]], 26), GREY, 'plastic', [0, 0.078, 0.23]);
      k.add(plate([[0, -0.022], [0.05, -0.016], [0.075, 0.02], [0.05, 0.022], [0, 0.022]], 0.034, 0.006), null, 'ink', [0, 0.078, 0.29]);
      k.add(rb(0.014, 0.012, 0.15, 0.005), a, 'plastic', [0, 0.134, 0.02]);
      return k.done([0, 0.08, 0.38], [0, 0.026, 0.17]);
    }
    if (s.kind === 'airbrush') { // slim chrome airbrush with a paint cup
      grip(k, DARK); guard(k, STEEL);
      k.add(turn([[0, -0.15], [0.016, -0.14], [0.026, -0.06], [0.026, 0.1], [0.018, 0.2], [0.009, 0.27], [0, 0.27]], 26, 0.012), c, 'metal', [0, 0.068, 0.04]);
      k.add(ring(0.027, 0.006), a, 'plastic', [0, 0.068, 0.12]).add(ring(0.027, 0.006), a, 'plastic', [0, 0.068, -0.03]);
      k.add(turn([[0, 0], [0.012, 0], [0.045, 0.05], [0.045, 0.085], [0, 0.085]], 24), null, 'ink', [0, 0.088, 0.1], [-HP, 0, 0]).add(ring(0.045, 0.006, 26), STEEL, 'metal', [0, 0.172, 0.1], [HP, 0, 0]);
      k.add(tube([[0, -0.08, 0.0], [0, -0.13, -0.03], [0, -0.1, -0.12], [0, 0.0, -0.15]], 0.008), a, 'rubber');
      return k.done([0, 0.068, 0.33], [0, 0.035, 0.13]);
    }
    if (s.kind === 'prism') { // the Chroma Guard's restored shooter
      grip(k, 0x5a5f6b); guard(k, GOLD);
      k.add(plate([[-0.16, 0.03], [-0.19, 0.1], [-0.05, 0.12], [0.2, 0.105], [0.27, 0.075], [0.2, 0.045], [-0.02, 0.03]], 0.07, 0.012), 0xe9e6f2, 'plastic');
      k.add(plate([[-0.12, 0.05], [-0.1, 0.095], [0.16, 0.088], [0.2, 0.072], [0.1, 0.056]], 0.078, 0.006), GOLD, 'metal');
      ['#ff4d5e', '#ffb21f', '#3cf03c', '#29b6ff', '#8e5cff'].forEach((h, i) => k.add(rb(0.09, 0.02, 0.022, 0.005), h, 'neon', [0, 0.075, -0.05 + i * 0.045], [0.5, 0, 0]));
      const o = new THREE.OctahedronGeometry(0.05); k.add(o, 0xffffff, 'neon', [0, 0.155, 0.02], [0, 0.4, 0], [0.8, 1.2, 0.8]);
      k.pair(plate([[0.1, 0], [0.33, 0.03], [0.3, -0.005], [0.12, -0.02]], 0.012, 0.004), GOLD, 'metal', [0.036, 0.09, 0]);
      return k.done([0, 0.076, 0.34], [0, 0.03, 0.16]);
    }
    // default: the Spritzer, a stout toy water blaster
    const jr = id === 'spritzer_jr', L = jr ? 0.82 : 1;
    grip(k); guard(k);
    k.add(plate([[-0.13, 0.035], [-0.15, 0.09], [-0.08, 0.115], [0.17 * L, 0.115], [0.22 * L, 0.09], [0.22 * L, 0.05], [0.14 * L, 0.03], [-0.02, 0.022]], 0.078, 0.016), c, 'plastic');
    k.add(plate([[-0.115, 0.05], [-0.12, 0.078], [0.19 * L, 0.072], [0.19 * L, 0.055], [0.12, 0.045]], 0.086, 0.007), a, 'plastic');
    canister(k, jr ? 0.05 : 0.044, jr ? 0.13 : 0.19, [0, jr ? 0.168 : 0.16, 0.0], jr ? a : DARK);
    k.add(turn([[0.0, 0], [0.032, 0], [0.032, 0.03], [0.022, 0.035], [0.022, 0.1], [0.037, 0.115], [0.041, 0.155], [0.022, 0.155], [0.018, 0.12], [0, 0.12]], 26, 0.006), DARK, 'plastic', [0, 0.078, 0.2 * L]);
    k.add(ring(0.039, 0.008), a, 'plastic', [0, 0.078, 0.2 * L + 0.142]);
    k.add(rb(0.05, 0.046, 0.1, 0.016), DARK, 'rubber', [0, 0.018, 0.155 * L]);
    if (!jr) k.add(rb(0.036, 0.05, 0.085, 0.014), DARK, 'rubber', [0, 0.058, -0.165]).add(rb(0.052, 0.1, 0.024, 0.01), a, 'plastic', [0, 0.05, -0.205]);
    vents(k, 3, 0.04, 0.095, 0.06, 0.03);
    return k.done([0, 0.078, 0.2 * L + 0.17], [0, 0.0, 0.155 * L]);
  },

  dualies(k, s) {
    const c = s.c ?? 0xffb13c, a = s.a ?? DARK;
    grip(k); guard(k);
    if (s.kind === 'round') { k.add(ball(0.062, 24), c, 'plastic', [0, 0.075, 0.03], [0, 0, 0], [0.8, 1, 1.25]).add(ring(0.056, 0.009), a, 'plastic', [0, 0.075, 0.03], [0, HP, 0], [1.25, 1, 1]).add(turn([[0, 0], [0.026, 0], [0.026, 0.07], [0.034, 0.08], [0.034, 0.1], [0.018, 0.1], [0, 0.07]], 22), a, 'plastic', [0, 0.075, 0.09]).add(ball(0.03), null, 'ink', [0, 0.14, -0.005]); return k.done([0, 0.075, 0.2]); }
    if (s.kind === 'long') { k.add(plate([[-0.08, 0.04], [-0.09, 0.09], [0.24, 0.092], [0.3, 0.07], [0.22, 0.055], [0.05, 0.035]], 0.05, 0.01), c, 'plastic').add(plate([[-0.06, 0.062], [0.27, 0.074], [0.27, 0.066], [-0.06, 0.05]], 0.058, 0.003), a, 'metal').add(cyl(0.02, 0.14, 18), null, 'ink', [0, 0.108, 0.05]).add(turn([[0.01, 0], [0.018, 0], [0.018, 0.05], [0.01, 0.05]], 18, 0.003), a, 'metal', [0, 0.074, 0.28]).add(rb(0.03, 0.05, 0.03, 0.01), a, 'metal', [0, 0.06, -0.095]); return k.done([0, 0.074, 0.34]); }
    if (s.kind === 'pinwheel') { k.add(plate([[-0.08, 0.035], [-0.08, 0.1], [0.12, 0.1], [0.16, 0.07], [0.12, 0.04]], 0.06, 0.014), c, 'plastic').add(cyl(0.018, 0.09, 18), WHITE, 'plastic', [0, 0.07, 0.18]); k.part('pinwheel', [0, 0.07, 0.235]); for (let i = 0; i < 6; i++) k.add(plate([[0, 0], [0.004, 0.075], [0.03, 0.07], [0.012, 0.0]], 0.04, 0.003), i % 2 ? null : a, i % 2 ? 'ink' : 'plastic', [0, 0, 0], [0, 0, i * PI / 3]); k.add(ball(0.018), GOLD, 'metal'); k.part(''); k.add(ball(0.034), null, 'ink', [0, 0.125, 0.02]); return k.done([0, 0.07, 0.27]); }
    k.add(plate([[-0.09, 0.04], [-0.1, 0.1], [0.09, 0.108], [0.17, 0.086], [0.17, 0.056], [0.08, 0.034]], 0.062, 0.013), c, 'plastic').add(plate([[-0.08, 0.056], [0.15, 0.066], [0.15, 0.08], [-0.08, 0.078]], 0.07, 0.005), WHITE, 'plastic');
    k.add(turn([[0, 0], [0.024, 0], [0.024, 0.06], [0.033, 0.07], [0.033, 0.095], [0.018, 0.095], [0, 0.06]], 22), DARK, 'plastic', [0, 0.072, 0.165]);
    canister(k, 0.027, 0.11, [0, 0.128, 0.015], DARK);
    return k.done([0, 0.072, 0.27]);
  },

  roller(k, s) {
    const L = s.L ?? 0.78, w = s.dw ?? 0.7, r = s.dr ?? 0.125, cap = s.cap ?? 0xff7a3c, fr = s.frame ?? DARK;
    k.add(cyl(0.02, L * 0.62, 16), fr, 'plastic', [0, 0, L * 0.18]).add(cyl(0.027, 0.17, 18), DARK, 'rubber', [0, 0, 0]).add(cyl(0.027, 0.13, 18), DARK, 'rubber', [0, 0, 0.27]).add(turn([[0, 0], [0.028, 0], [0.034, 0.02], [0.028, 0.045], [0, 0.045]], 18), cap, 'plastic', [0, 0, -0.13]);
    canister(k, 0.045, 0.13, [0, 0.012, L * 0.5], cap);
    // yoke arms reach round to the drum's axle
    for (const x of [-1, 1]) k.add(tube([[0, 0, L * 0.6], [x * w * 0.3, 0, L * 0.63], [x * (w / 2 + 0.03), 0, L * 0.74], [x * (w / 2 + 0.03), 0, L]], 0.0185, 26), cap, 'plastic').add(cyl(r * 0.45, 0.035, 20), fr, 'plastic', [x * (w / 2 + 0.028), 0, L], [0, HP, 0]);
    if (s.cage) for (const x of [-0.25, 0, 0.25]) k.add(new THREE.TorusGeometry(r + 0.045, 0.011, 8, 20, PI * 1.05).rotateY(HP), fr, 'metal', [x * w, 0, L], [-1.7, 0, 0]);
    if (s.fins) for (const x of [-1, 1]) k.add(plate([[-0.12, 0], [0.02, 0.13], [0.1, 0.05], [0.04, 0]], 0.014, 0.005), WHITE, 'plastic', [x * (w / 2 + 0.05), 0.03, L]);
    k.part('drum', [0, 0, L]);
    k.add(cyl(r, w, 32, 0.016), null, 'ink', [0, 0, 0], [0, HP, 0]);
    for (const x of [-0.5, 0.5]) k.add(cyl(r * 1.03, 0.028, 32, 0.008), cap, 'plastic', [x * w, 0, 0], [0, HP, 0]);
    for (let i = 0; i < 3; i++) k.add(ring(r * 1.005, 0.0085, 36), cap, 'rubber', [(i - 1) * w * 0.28, 0, 0], [0, HP, 0]); // grip bands show it turning
    for (let i = 0; i < 6; i++) k.add(rb(w * 0.92, 0.014, 0.012, 0.004), cap, 'rubber', [0, Math.cos(i * PI / 3) * r, Math.sin(i * PI / 3) * r], [i * PI / 3, 0, 0]);
    k.part('');
    k.g.userData.len = L; k.g.userData.drumR = r;
    return k.done([0, 0, L + r], [0, 0, 0.27]);
  },

  brush(k, s) {
    const L = s.L ?? 0.68, c = s.c ?? WOOD, a = s.a ?? 0xff4d5e;
    if (s.head === 'quill') {
      k.add(tube([[0, 0, -0.2], [0, 0, 0], [0, 0.01, L * 0.6], [0, 0, L]], 0.014), WHITE, 'plastic').add(cyl(0.023, 0.13, 18), a, 'rubber');
      for (let i = 0; i < 9; i++) for (const x of [-1, 1]) k.add(plate([[0, 0], [-0.13, 0.018], [-0.15, -0.012]], 0.008, 0.002), i % 3 === 2 ? a : c, 'cloth', [0, 0, -0.03 - i * 0.032], [0, x * (0.65 + i * 0.03), 0]);
      k.add(turn([[0, 0], [0.024, 0], [0.032, 0.05], [0.012, 0.13], [0.003, 0.2], [0, 0.2]], 20), GOLD, 'metal', [0, 0, L - 0.02]).add(turn([[0, 0], [0.026, 0.02], [0.014, 0.11], [0.0, 0.17]], 18), null, 'ink', [0, 0, L + 0.06]);
      k.g.userData.len = L + 0.18; k.g.userData.drumR = 0.03;
      return k.done([0, 0, L + 0.2], [0, 0, 0.2]);
    }
    k.add(cyl(0.019, L + 0.12, 16), c, 'wood', [0, 0, L * 0.42 - 0.06]).add(cyl(0.026, 0.12, 18), DARK, 'rubber').add(cyl(0.026, 0.1, 18), DARK, 'rubber', [0, 0, 0.25]).add(ball(0.026), a, 'plastic', [0, 0, -0.15]);
    if (s.head === 'broom') {
      k.add(rb(0.3, 0.07, 0.07, 0.022), a, 'plastic', [0, 0, L]);
      for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) k.add(taper(0.017, 0.022, 0.17, 10), i % 2 === j ? null : 0xf0d090, i % 2 === j ? 'ink' : 'cloth', [(i - 4) * 0.033, (j - 0.5) * 0.034, L + 0.105], [(j - 0.5) * -0.15, (i - 4) * 0.035, 0]);
      k.g.userData.len = L + 0.17; k.g.userData.drumR = 0.05;
      return k.done([0, 0, L + 0.22], [0, 0, 0.25]);
    }
    k.add(turn([[0, 0], [0.024, 0], [0.05, 0.05], [0.058, 0.13], [0.05, 0.13], [0, 0.13]], 24), GOLD, 'metal', [0, 0, L - 0.06]).add(ring(0.05, 0.007), a, 'plastic', [0, 0, L - 0.005]).add(ring(0.057, 0.007), a, 'plastic', [0, 0, L + 0.04]);
    k.add(turn([[0, 0], [0.054, 0], [0.088, 0.09], [0.078, 0.18], [0.03, 0.28], [0, 0.31]], 24, 0.02), null, 'ink', [0, 0, L + 0.06]);
    for (let i = 0; i < 8; i++) k.add(taper(0.012, 0.003, 0.2, 8, 0.003), WHITE, 'cloth', [Math.cos(i * 0.785) * 0.062, Math.sin(i * 0.785) * 0.062, L + 0.13], [Math.sin(i * 0.785) * -0.2, Math.cos(i * 0.785) * 0.2, 0]);
    k.g.userData.len = L + 0.24; k.g.userData.drumR = 0.06;
    return k.done([0, 0, L + 0.32], [0, 0, 0.25]);
  },

  slosher(k, s) { // origin at the handle; the vessel hangs below it, mouth forward-up
    const c = s.c ?? 0x5bc0ff, a = s.a ?? 0xffd21a;
    const up = (g) => g.rotateX(-HP); // turned shapes stand upright
    if (s.kind === 'teapot') {
      const y = -0.17;
      k.add(up(turn([[0, -0.11], [0.07, -0.11], [0.125, -0.04], [0.125, 0.03], [0.08, 0.095], [0, 0.1]], 30, 0.022)), c, 'plastic', [0, y, 0.02]).add(up(turn([[0, 0], [0.075, 0], [0.05, 0.03], [0.018, 0.04], [0.026, 0.062], [0, 0.074]], 26, 0.01)), a, 'plastic', [0, y + 0.092, 0.02]);
      k.add(tube([[0, y - 0.03, 0.12], [0, y - 0.01, 0.2], [0, y + 0.08, 0.24], [0, y + 0.115, 0.29]], 0.027), c, 'plastic').add(pipe(0.033, 0.018, 0.02), a, 'plastic', [0, y + 0.12, 0.3], [-0.7, 0, 0]).add(ball(0.02), null, 'ink', [0, y + 0.115, 0.293]);
      k.add(tube([[0, y + 0.07, -0.08], [0, y + 0.17, -0.06], [0, 0.0, 0.02], [0, y + 0.17, 0.09], [0, y + 0.08, 0.1]], 0.015), a, 'plastic').add(ring(0.122, 0.008, 36), a, 'plastic', [0, y - 0.005, 0.02], [HP, 0, 0]);
      for (let i = 0; i < 6; i++) k.add(ball(0.017), a, 'plastic', [Math.sin(i * 1.047) * 0.118, y - 0.05, 0.02 + Math.cos(i * 1.047) * 0.118]);
      return k.done([0, y + 0.12, 0.32], [0, y - 0.06, -0.06]);
    }
    if (s.kind === 'cauldron') {
      const y = -0.2;
      k.add(up(turn([[0, -0.13], [0.09, -0.13], [0.165, -0.04], [0.165, 0.05], [0.135, 0.1], [0.155, 0.125], [0.13, 0.13], [0.12, 0.09], [0, 0.09]], 32, 0.02)), c, 'metal', [0, y, 0.03]).add(up(cyl(0.125, 0.02, 30)), null, 'ink', [0, y + 0.1, 0.03]);
      for (const [x, z, r] of [[0.04, 0.05, 0.03], [-0.05, 0.0, 0.022], [0.0, -0.04, 0.026]]) k.add(ball(r), null, 'ink', [x, y + 0.112, 0.03 + z]);
      for (let i = 0; i < 3; i++) k.add(taper(0.026, 0.016, 0.07, 14).rotateX(HP), a, 'metal', [Math.sin(i * 2.09) * 0.1, y - 0.14, 0.03 + Math.cos(i * 2.09) * 0.1]);
      k.add(tube([[-0.16, y + 0.05, 0.03], [-0.12, -0.02, 0.02], [0, 0.0, 0.0], [0.12, -0.02, 0.02], [0.16, y + 0.05, 0.03]], 0.0145), a, 'metal').pair(ring(0.03, 0.009, 18), a, 'metal', [0.17, y + 0.04, 0.03], [0, HP, 0]);
      return k.done([0, y + 0.14, 0.18], [0, y - 0.09, -0.08]);
    }
    if (s.kind === 'watering') {
      const y = -0.17;
      k.add(up(turn([[0, -0.1], [0.095, -0.1], [0.1, -0.06], [0.09, 0.075], [0, 0.08]], 30, 0.014)), c, 'plastic', [0, y, 0]).add(ring(0.099, 0.0085, 34), a, 'plastic', [0, y - 0.06, 0], [HP, 0, 0]).add(ring(0.092, 0.0085, 34), a, 'plastic', [0, y + 0.062, 0], [HP, 0, 0]).add(up(cyl(0.075, 0.014, 26)), null, 'ink', [0, y + 0.082, 0]);
      k.add(tube([[0, y - 0.05, 0.08], [0, y + 0.0, 0.18], [0, y + 0.1, 0.3]], 0.02), c, 'plastic').add(turn([[0, 0], [0.02, 0], [0.055, 0.045], [0.055, 0.06], [0, 0.066]], 26), a, 'plastic', [0, y + 0.095, 0.29], [-0.72, 0, 0]).add(cyl(0.046, 0.01, 24), null, 'ink', [0, y + 0.138, 0.338], [-0.72, 0, 0]);
      k.add(tube([[0, y + 0.06, -0.085], [0, y + 0.16, -0.1], [0, 0.0, 0.0], [0, y + 0.11, 0.08]], 0.0145), a, 'plastic');
      return k.done([0, y + 0.15, 0.35], [0, y - 0.05, -0.08]);
    }
    // default: a proper paint pail
    const y = -0.19;
    k.add(up(turn([[0, -0.13], [0.092, -0.13], [0.128, 0.11], [0.118, 0.11], [0.112, 0.07], [0, 0.07]], 32, 0.01)), c, 'plastic', [0, y, 0.02]).add(ring(0.128, 0.012, 36), WHITE, 'plastic', [0, y + 0.11, 0.02], [HP, 0, 0]).add(up(cyl(0.114, 0.02, 30)), null, 'ink', [0, y + 0.075, 0.02]);
    k.add(up(taper(0.1125, 0.122, 0.09, 32, 0.004)), a, 'plastic', [0, y + 0.0, 0.02]).add(ball(0.03, 16), WHITE, 'plastic', [0, y + 0.0, 0.127], [0, 0, 0], [1.2, 1, 0.25]);
    for (const [ang, l] of [[0.5, 0.09], [0.95, 0.05], [-0.6, 0.12], [2.6, 0.07]]) k.add(pill(0.014, l).rotateX(HP), null, 'ink', [Math.sin(ang) * 0.124, y + 0.1 - l / 2, 0.02 + Math.cos(ang) * 0.124], [-0.14, 0, 0]);
    k.add(tube([[-0.128, y + 0.09, 0.02], [-0.11, -0.03, 0.01], [0, 0.0, 0], [0.11, -0.03, 0.01], [0.128, y + 0.09, 0.02]], 0.0095), STEEL, 'metal').add(cyl(0.019, 0.1, 16).rotateY(HP), WHITE, 'plastic', [0, -0.002, 0]);
    return k.done([0, y + 0.13, 0.14], [0, y - 0.09, -0.07]);
  },

  blaster(k, s) {
    const c = s.c ?? 0xff5a4d, a = s.a ?? 0xffd21a, L = s.len ?? 0.26, r = s.r ?? 0.06, b = s.bell ?? 0.1;
    grip(k); guard(k);
    k.add(plate([[-0.13, 0.03], [-0.15, 0.1], [-0.06, 0.135], [0.08, 0.135], [0.1, 0.03]], 0.085, 0.018), DARK, 'plastic');
    k.add(cyl(r * 1.12, 0.1, 28, 0.014), a, 'plastic', [0, 0.085, 0.06]).add(cyl(r, L, 28), c, 'plastic', [0, 0.085, 0.09 + L / 2]);
    k.add(turn([[0.0, 0], [r * 0.98, 0], [b * 0.8, 0.06], [b, 0.11], [b * 0.98, 0.125], [b * 0.72, 0.09], [r * 0.6, 0.03], [0, 0.03]], 30, 0.01), c, 'plastic', [0, 0.085, 0.08 + L]).add(ring(b * 0.98, 0.0125, 34), a, 'plastic', [0, 0.085, 0.08 + L + 0.115]).add(cyl(r * 0.8, 0.02, 24), null, 'ink', [0, 0.085, 0.08 + L + 0.045]);
    k.add(ball(0.056, 22), null, 'ink', [0, 0.155, -0.045], [0, 0, 0], [1, 0.9, 1.2]).add(ring(0.055, 0.0095), a, 'plastic', [0, 0.15, -0.045], [HP, 0, 0], [1, 1.2, 1]);
    if (s.ring) for (let i = 0; i < 4; i++) k.add(ring(r * 1.06, 0.0095), a, 'plastic', [0, 0.085, 0.16 + i * L * 0.2]);
    if (s.bolts) for (let i = 0; i < 6; i++) k.add(plate([[0, 0], [0.05, 0.045], [0.04, 0.012], [0.1, 0.0], [0.05, -0.02]], 0.014, 0.004), a, 'neon', [Math.cos(i * 1.047) * r * 1.02, 0.085 + Math.sin(i * 1.047) * r * 1.02, 0.12], [0, 0, i * 1.047 - HP]);
    k.add(rb(0.055, 0.05, 0.11, 0.018), DARK, 'rubber', [0, 0.012, 0.09 + L * 0.45]).add(rb(0.05, 0.09, 0.026, 0.01), a, 'plastic', [0, 0.06, -0.155]);
    return k.done([0, 0.085, 0.08 + L + 0.14], [0, 0.0, 0.09 + L * 0.45]);
  },

  splatling(k, s) { // hip-held; right hand on the rear handle, left on the top bar
    const n = s.n ?? 6, L = s.len ?? 0.36, D = s.drum ?? 0.1, c = s.c ?? 0x8e5cff, a = s.a ?? 0xffd21a, y = 0.03, z0 = 0.17;
    k.add(tube([[0, 0.05, -0.02], [0, 0.055, -0.07], [0, 0.0, -0.085], [0, -0.055, -0.06], [0, -0.045, -0.01]], 0.0155), DARK, 'rubber');
    k.add(rb(0.05, 0.12, 0.05, 0.018), DARK, 'plastic', [0, 0, 0.015]);
    const heads = s.twin ? [-0.1, 0.1] : [0];
    for (const x of heads) {
      k.add(turn([[0, -0.11], [D * 0.75, -0.11], [D * 1.15, -0.06], [D * 1.15, 0.05], [D * 0.95, 0.085], [0, 0.085]], 30, 0.014), c, 'plastic', [x, y, z0 - 0.02]).add(ring(D * 1.15, 0.011, 34), a, 'plastic', [x, y, z0 - 0.02]);
    }
    canister(k, D * 0.55, 0.15, [0, y + D * 1.55 + 0.005, z0 - 0.03], a);
    k.part('spinner', [0, y, z0 + 0.05]);
    for (const x of heads) {
      for (let i = 0; i < n; i++) {
        const t = (i / n) * PI * 2, px = x + Math.cos(t) * D * 0.62, py = Math.sin(t) * D * 0.62;
        if (s.whisk) k.add(tube([[x, 0, 0], [x + Math.cos(t) * D * 1.1, Math.sin(t) * D * 1.1, L * 0.55], [x + Math.cos(t) * D * 0.7, Math.sin(t) * D * 0.7, L * 0.9], [x, 0, L]], 0.0085), STEEL, 'metal');
        else k.add(cyl(D * 0.215, L, 14), STEEL, 'metal', [px, py, L / 2]).add(pipe(D * 0.27, D * 0.14, 0.04, 14), DARK, 'plastic', [px, py, L - 0.01]);
      }
      k.add(cyl(D * 0.2, L * 0.94, 14), null, 'ink', [x, 0, L * 0.47]);
      for (const f of s.whisk ? [0.08] : [0.12, 0.55, 0.88]) k.add(cyl(D * 0.93, 0.024, 28), f === 0.55 ? c : a, 'plastic', [x, 0, L * f]);
    }
    k.part('');
    if (s.twin) k.g.getObjectByName('spinner').userData.twin = true;
    k.add(tube([[0, y + D * 0.9, z0 + 0.0], [0, y + D * 2.35, z0 + 0.02], [0, y + D * 2.35, z0 + 0.12], [0, y + D * 0.95, z0 + 0.14]], 0.014), DARK, 'rubber').add(cyl(D * 1.08, 0.03, 30), DARK, 'plastic', [0, y, z0 + 0.06], [0, 0, 0], s.twin ? [2.1, 1, 1] : 1);
    return k.done([0, y, z0 + 0.05 + L + 0.02], [0, y + D * 2.35, z0 + 0.07]);
  },

  brella(k, s) {
    const R0 = s.r ?? 0.56, seg = s.seg ?? 8, h = s.h ?? 0.2, sh = s.shaft ?? 0.66, a = s.a ?? WHITE;
    k.add(tube([[0, -0.045, -0.13], [0, -0.075, -0.1], [0, -0.06, -0.05], [0, 0, -0.03], [0, 0, 0.03]], 0.0165), WOOD, 'wood').add(cyl(0.024, 0.12, 18), DARK, 'rubber', [0, 0, 0.03]);
    k.add(cyl(0.0135, sh, 16), STEEL, 'metal', [0, 0, sh / 2]).add(rb(0.05, 0.055, 0.13, 0.018), a, 'plastic', [0, 0.0, 0.17]); canister(k, 0.03, 0.12, [0, 0.055, 0.17], DARK);
    k.add(turn([[0, 0], [0.02, 0], [0.02, 0.04], [0.027, 0.05], [0.027, 0.075], [0.012, 0.075], [0, 0.05]], 18), GOLD, 'metal', [0, 0, sh]);
    const can = k.part('canopy', [0, 0, sh - 0.02]);
    // scalloped shell: alternate gores of team ink and trim
    const dome = (t, u) => { const f = 1 - 0.055 * (1 - Math.cos(((t * seg) % 1) * PI * 2)) * u * u; return [R0 * u * f, h * (u * u * 0.9 + u * 0.1)]; };
    for (let i = 0; i < seg; i++) {
      const g = new THREE.BufferGeometry(), pos = [], idx = [], N = 6, M = 8;
      for (const off of [0, 0.012]) for (let v = 0; v <= M; v++) for (let u = 0; u <= N; u++) { const t = (i + u / N) / seg, [r, z] = dome(t, v / M), A = t * PI * 2; pos.push(Math.cos(A) * r, Math.sin(A) * r, -z + off); }
      const S = (N + 1) * (M + 1), q = (o, f) => { for (let v = 0; v < M; v++) for (let u = 0; u < N; u++) { const p = o + v * (N + 1) + u, b = p + N + 1; if (f) idx.push(p, b, p + 1, p + 1, b, b + 1); else idx.push(p, p + 1, b, p + 1, b + 1, b); } };
      q(0, false); q(S, true);
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      k.add(g, i % 2 && !s.rim ? a : null, i % 2 && !s.rim ? 'cloth' : 'ink');
      const A = (i / seg) * PI * 2, rib = [0, 0.33, 0.66, 1].map((u) => { const [r, z] = dome(i / seg, u); return [Math.cos(A) * r, Math.sin(A) * r, -z - 0.008]; });
      k.add(tube(rib, 0.0068, 12), STEEL, 'metal').add(ball(0.0145, 10), GOLD, 'metal', rib[3]);
      if (s.frill) for (let j = 0; j < 3; j++) { const [r, z] = dome((i + (j + 0.5) / 3) / seg, 1), B = ((i + (j + 0.5) / 3) / seg) * PI * 2; k.add(ball(0.03, 10), WHITE, 'cloth', [Math.cos(B) * r, Math.sin(B) * r, -z], [0, 0, 0], [1, 1, 0.5]); }
    }
    if (s.rim) for (let i = 0; i < seg; i++) { const p = (j) => { const A = (j / seg) * PI * 2, [r, z] = dome(j / seg, 1); return [Math.cos(A) * r, Math.sin(A) * r, -z]; }, A = p(i), B = p(i + 1); k.add(tube([A, [(A[0] + B[0]) / 2 * 0.985, (A[1] + B[1]) / 2 * 0.985, A[2]], B], 0.017, 8), a, 'metal'); }
    if (s.spike) k.add(taper(0.03, 0.003, 0.13, 18), a, 'metal', [0, 0, 0.075]); else k.add(ball(0.02), GOLD, 'metal', [0, 0, 0.022]);
    can.userData.R = R0;
    k.part('');
    return k.done([0, 0, sh + 0.08], [0, -0.01, 0.2]);
  },

  charger(k, s) {
    const c = s.c ?? 0x3a7bff, a = s.a ?? 0xffd21a, B = s.barrel ?? 0.76, b = s.body ?? 0.36, y = 0.066;
    grip(k); guard(k);
    k.add(plate([[-0.1, 0.03], [-0.11, 0.095], [b * 0.62, 0.105], [b * 0.8, 0.075], [b * 0.7, 0.04], [0, 0.022]], 0.062, 0.014), c, 'plastic').add(plate([[-0.09, 0.055], [b * 0.72, 0.066], [b * 0.72, 0.08], [-0.09, 0.076]], 0.07, 0.005), a, 'plastic');
    k.add(plate([[-0.1, 0.08], [-0.28, 0.07], [-0.3, -0.04], [-0.26, -0.045], [-0.2, 0.02], [-0.1, 0.04]], 0.042, 0.013, [[[-0.14, 0.063], [-0.23, 0.056], [-0.24, 0.02], [-0.17, 0.043]]]), DARK, 'plastic').add(rb(0.05, 0.125, 0.022, 0.009), a, 'rubber', [0, 0.012, -0.3], [-0.16, 0, 0]);
    k.add(cyl(0.02, B, 20), STEEL, 'metal', [0, y, b * 0.6 + B / 2]).add(cyl(0.031, B * 0.42, 22, 0.01), null, 'ink', [0, y, b * 0.62 + B * 0.24]);
    for (const f of [0.03, 0.24, 0.45]) k.add(cyl(0.036, 0.022, 22), DARK, 'plastic', [0, y, b * 0.62 + B * f]);
    k.add(turn([[0.013, 0], [0.024, 0], [0.034, 0.03], [0.034, 0.075], [0.026, 0.09], [0.013, 0.09]], 22), a, 'plastic', [0, y, b * 0.6 + B - 0.05]);
    if (s.scope) { const R = s.scope === 'big' ? 0.04 : 0.028, l = s.scope === 'big' ? 0.22 : 0.16, sy = 0.105 + R + 0.018; k.add(turn([[R * 0.7, -l / 2], [R * 1.1, -l / 2], [R * 1.1, -l * 0.34], [R * 0.8, -l * 0.26], [R * 0.8, l * 0.2], [R * 1.25, l * 0.34], [R * 1.25, l / 2], [R * 0.9, l / 2]], 24), DARK, 'plastic', [0, sy, 0.06]).add(cyl(R * 1.08, 0.008, 22), 0x9fe7ff, 'glass', [0, sy, 0.06 + l * 0.46]).add(cyl(R * 0.85, 0.008, 22), 0x9fe7ff, 'glass', [0, sy, 0.06 - l * 0.47]); for (const z of [-0.03, 0.04]) k.add(rb(0.022, 0.03, 0.022, 0.006), a, 'plastic', [0, 0.108, 0.06 + z]); }
    if (s.bead) k.add(ball(0.013), a, 'neon', [0, y + 0.032, b * 0.6 + B - 0.02]);
    if (s.bipod) k.pair(tube([[0.01, 0.05, 0], [0.05, -0.05, 0.02], [0.075, -0.12, 0.03]], 0.0085, 10), DARK, 'metal', [0, 0, b * 0.6 + B * 0.55]);
    if (s.coil) for (let i = 0; i < 9; i++) k.add(ring(0.037, 0.0075, 24), i % 2 ? a : c, i % 2 ? 'neon' : 'metal', [0, y, b * 0.62 + B * (0.5 + i * 0.045)]);
    k.add(rb(0.046, 0.042, 0.13, 0.016), DARK, 'rubber', [0, 0.024, b * 0.62 + 0.04]);
    return k.done([0, y, b * 0.6 + B + 0.05], [0, 0.005, Math.min(0.17, b * 0.62 + 0.04)]);
  },

  stringer(k, s) { // held in the left hand: origin at the bow's grip, limbs in the y-z plane
    const R0 = s.R ?? 0.42, arc = s.arc ?? 0.92, c = s.c ?? 0x3fd3b0, a = s.a ?? 0xffd21a, H = Math.sin(arc) * R0 * 1.35, zb = -(1 - Math.cos(arc)) * R0 * 1.1;
    k.add(rb(0.042, 0.13, 0.05, 0.018), DARK, 'rubber').add(rb(0.055, 0.03, 0.07, 0.012), a, 'plastic', [0, 0.078, 0.006]).add(rb(0.055, 0.03, 0.07, 0.012), a, 'plastic', [0, -0.078, 0.006]);
    for (const d of [-1, 1]) {
      const limb = (o, f) => [[0, d * 0.08, 0.012 + o], [0, d * H * 0.42, 0.05 + o], [0, d * H * 0.8, 0.0 + o], [0, d * H, zb]].map((p) => (f ? p : p));
      k.add(tube(limb(0.0), 0.02, 26), c, 'plastic').add(tube(limb(0.022), 0.0095, 26), null, 'ink').add(ball(0.028), a, 'plastic', [0, d * H, zb]).add(ring(0.024, 0.0065, 18), a, 'plastic', [0, d * H * 0.42, 0.05], [HP, 0, 0]);
    }
    if (s.fan) for (const d of [-0.5, 0.5]) k.add(tube([[0, d * 0.2, 0.03], [0, d * H * 0.9, 0.11], [0, d * H * 1.35, 0.03]], 0.0105), a, 'plastic');
    canister(k, 0.028, 0.1, [0.045, 0, 0.02], a, [HP, 0, 0]);
    const str = k.part('string', [0, 0, zb]); str.userData.z0 = zb; str.userData.H = H;
    k.add(rb(0.02, 0.03, 0.016, 0.005), WHITE, 'plastic');
    const ar = k.part('arrow', [0, 0, zb + 0.24]); ar.userData.z0 = zb + 0.24;
    k.add(cyl(0.0105, 0.46, 12), WHITE, 'plastic').add(turn([[0, 0], [0.027, 0], [0.027, 0.02], [0.0, 0.1]], 18), null, 'ink', [0, 0, 0.21]);
    for (let i = 0; i < 3; i++) k.add(plate([[0, 0], [-0.02, 0.035], [0.05, 0.03], [0.075, 0]], 0.005, 0.0015), null, 'ink', [0, 0, -0.21], [0, 0, i * 2.09]);
    k.part('');
    const g = k.done([0, 0, 0.12]);
    // the string itself: two straight strands to the nock, re-aimed as it is drawn
    const sm = new THREE.MeshBasicMaterial({ color: 0xffffff }), sg = new THREE.CylinderGeometry(0.0035, 0.0035, 1, 5);
    const strands = [-1, 1].map((d) => { const m = new THREE.Mesh(sg, sm); g.add(m); m.userData.d = d; return m; });
    const A = new THREE.Vector3(), Bv = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    g.userData.draw = () => { for (const m of strands) { A.set(0, m.userData.d * H, zb); Bv.set(0, 0, str.position.z); m.position.copy(A).add(Bv).multiplyScalar(0.5); m.scale.y = A.distanceTo(Bv); m.quaternion.setFromUnitVectors(up, Bv.sub(A).normalize()); } };
    g.userData.draw();
    return g;
  },

  splatana(k, s) {
    const c = s.c ?? STEEL, a = s.a ?? 0xff7a3c;
    k.add(cyl(0.021, 0.19, 18), DARK, 'rubber').add(ball(0.029), a, 'plastic', [0, 0, -0.1]);
    for (let i = 0; i < 4; i++) k.add(ring(0.0215, 0.0045, 18), a, 'plastic', [0, 0, -0.06 + i * 0.038]);
    if (s.kind === 'palette') {
      k.add(turn([[0, 0], [0.024, 0], [0.018, 0.05], [0.012, 0.07], [0, 0.07]], 18), a, 'wood', [0, 0, 0.09]).add(tube([[0, 0, 0.14], [0, 0.03, 0.18], [0, 0.03, 0.22]], 0.0085), STEEL, 'metal');
      const P = [[0, -0.035], [0.2, -0.05], [0.4, -0.03], [0.47, 0.012], [0.4, 0.045], [0.2, 0.05], [0, 0.035]];
      k.add(plate(P, 0.014, 0.005), c, 'metal', [0, 0.03, 0.22]).add(plate(P.map(([z, y]) => [0.12 + z * 0.76, y * 0.72]), 0.022, 0.006), null, 'ink', [0, 0.03, 0.22]);
      return k.done([0, 0.04, 0.68]);
    }
    if (s.kind === 'cleaver') {
      k.add(rb(0.05, 0.1, 0.04, 0.012), a, 'plastic', [0, 0.02, 0.115]);
      const P = [[0, -0.05], [0.52, -0.06], [0.56, 0.0], [0.55, 0.19], [0.5, 0.21], [0.04, 0.19], [0, 0.12]];
      k.add(plate(P, 0.03, 0.008, [arcPts(0.47, 0.14, 0.03, 0, PI * 2, 14).slice(0, 14)]), c, 'metal', [0, 0, 0.13]).add(plate([[0.0, -0.055], [0.53, -0.066], [0.555, -0.005], [0.0, 0.012]], 0.034, 0.004), null, 'ink', [0, 0, 0.13]).add(rb(0.04, 0.024, 0.46, 0.008), a, 'plastic', [0, 0.2, 0.4]);
      return k.done([0, 0.06, 0.7]);
    }
    k.add(plate([[-0.02, -0.075], [0.022, -0.06], [0.022, 0.06], [-0.02, 0.075], [-0.005, 0]], 0.046, 0.009), GOLD, 'metal', [0, 0, 0.115]);
    const P = [[0, -0.032], [0.3, -0.026], [0.52, 0.016], [0.6, 0.07], [0.48, 0.062], [0.28, 0.034], [0, 0.034]];
    k.add(plate(P, 0.02, 0.008), WHITE, 'plastic', [0, 0, 0.13]).add(plate([[0.01, -0.036], [0.3, -0.031], [0.53, 0.012], [0.612, 0.073], [0.51, 0.03], [0.28, 0.0], [0.01, -0.008]], 0.024, 0.005), null, 'ink', [0, 0, 0.13]);
    canister(k, 0.02, 0.12, [0, 0.052, 0.21], a, [-0.06, 0, 0]);
    return k.done([0, 0.05, 0.74]);
  },

  hose(k, s) {
    const c = s.c ?? 0x4fb04a, a = s.a ?? 0xffd21a, back = (col, r) => k.add(tube([[0, 0.05, -0.1], [-0.02, 0.0, -0.2], [0.05, -0.12, -0.24], [0.12, -0.1, -0.1], [0.16, 0.06, -0.12], [0.1, 0.12, -0.24]], r, 40), col, 'rubber');
    if (s.kind === 'fire') {
      grip(k); back(0xe8d2a8, 0.027);
      k.add(turn([[0, -0.1], [0.045, -0.1], [0.045, -0.02], [0.036, 0.0], [0.036, 0.16], [0.028, 0.3], [0.036, 0.31], [0.036, 0.35], [0.02, 0.35], [0, 0.32]], 28), a, 'metal', [0, 0.06, 0.02]).add(cyl(0.041, 0.09, 26), c, 'plastic', [0, 0.06, 0.11]).pair(tube([[0.03, 0.02, 0], [0.075, 0.02, 0], [0.075, -0.05, 0], [0.03, -0.05, 0]], 0.009), c, 'plastic', [0, 0.075, -0.03]).add(cyl(0.03, 0.02, 22), null, 'ink', [0, 0.06, 0.35]);
      return k.done([0, 0.06, 0.39], [0, 0.03, 0.17]);
    }
    if (s.kind === 'fog') {
      grip(k, a); back(a, 0.016);
      k.add(rb(0.09, 0.1, 0.17, 0.034), c, 'plastic', [0, 0.065, 0.03]).add(turn([[0, 0], [0.03, 0], [0.03, 0.04], [0.095, 0.1], [0.1, 0.13], [0.086, 0.13], [0, 0.1]], 32), a, 'plastic', [0, 0.065, 0.11]).add(cyl(0.083, 0.012, 30), c, 'plastic', [0, 0.065, 0.225]);
      for (let i = 0; i < 13; i++) { const t = i * 2.4, q = Math.sqrt(i / 13) * 0.07; k.add(cyl(0.0085, 0.01, 10), null, 'ink', [Math.cos(t) * q, 0.065 + Math.sin(t) * q, 0.234]); }
      k.add(ball(0.046), null, 'ink', [0, 0.14, 0.02]).add(ring(0.045, 0.008), a, 'plastic', [0, 0.135, 0.02], [HP, 0, 0]);
      return k.done([0, 0.065, 0.27], [0, 0.02, 0.09]);
    }
    if (s.kind === 'lance') {
      grip(k); guard(k); back(a, 0.013);
      k.add(plate([[-0.12, 0.03], [-0.13, 0.1], [0.08, 0.105], [0.13, 0.075], [0.08, 0.03]], 0.066, 0.015), c, 'plastic').add(cyl(0.013, 0.5, 14), STEEL, 'metal', [0, 0.07, 0.36]).add(cyl(0.024, 0.13, 18), a, 'rubber', [0, 0.07, 0.24]).add(turn([[0, 0], [0.024, 0], [0.028, 0.05], [0.013, 0.08], [0, 0.08]], 18), c, 'plastic', [0, 0.07, 0.59]).add(cyl(0.034, 0.022, 24), WHITE, 'plastic', [0, 0.132, -0.02], [-0.6, 0, 0]).add(ring(0.034, 0.007, 24), a, 'metal', [0, 0.139, -0.024], [-0.6, 0, 0]).add(rb(0.005, 0.026, 0.004, 0.002), 0xff3040, 'neon', [0.004, 0.147, -0.028], [-0.6, 0, -0.6]).add(cyl(0.017, 0.12, 16), null, 'ink', [0, 0.1, 0.12]);
      return k.done([0, 0.07, 0.69], [0, 0.04, 0.24]);
    }
    grip(k); guard(k); back(c, 0.02);
    k.add(plate([[-0.11, 0.035], [-0.12, 0.085], [0.05, 0.1], [0.11, 0.08], [0.09, 0.035]], 0.056, 0.014), a, 'plastic').add(turn([[0, 0], [0.024, 0], [0.024, 0.06], [0.034, 0.07], [0.034, 0.12], [0.022, 0.17], [0.014, 0.17], [0, 0.14]], 24), DARK, 'plastic', [0, 0.065, 0.1]).add(ring(0.034, 0.008), a, 'plastic', [0, 0.065, 0.195]).add(cyl(0.036, 0.05, 24), null, 'ink', [0, 0.065, -0.02]).add(cyl(0.028, 0.035, 20), STEEL, 'metal', [0, 0.06, -0.125]);
    return k.done([0, 0.065, 0.3], [0, 0.03, 0.15]);
  },

  ringer(k, s) { // origin on the rim, ring reaching forward
    const c = s.c ?? GOLD, a = s.a ?? DARK, one = (R0, x) => {
      k.add(ring(R0, 0.024, 44).rotateY(HP), null, 'ink', [x, 0, R0]).add(ring(R0 * 1.02, 0.011, 44).rotateY(HP), c, 'metal', [x + 0.017, 0, R0]).add(ring(R0 * 1.02, 0.011, 44).rotateY(HP), c, 'metal', [x - 0.017, 0, R0]);
      for (let i = 0; i < 8; i++) k.add(ball(0.0145, 12), i % 2 ? WHITE : c, 'metal', [x, Math.sin(i * PI / 4 + 0.39) * R0, R0 + Math.cos(i * PI / 4 + 0.39) * R0], [0, 0, 0], [2, 1, 1]);
    };
    k.add(rb(0.04, 0.12, 0.036, 0.014), DARK, 'rubber');
    if (s.kind === 'twin') { one(0.15, 0.028); one(0.15, -0.028); return k.done([0, 0, 0.32]); }
    if (s.kind === 'saturn') { one(0.19, 0); k.add(ball(0.1, 28), a, 'plastic', [0, 0, 0.19]).add(ring(0.085, 0.012, 30), c, 'plastic', [0, 0.05, 0.19], [HP, 0, 0]).add(ring(0.096, 0.009, 30), c, 'plastic', [0, -0.02, 0.19], [HP, 0, 0]); for (let i = 0; i < 3; i++) k.add(cyl(0.009, 0.1, 10).rotateX(HP), c, 'metal', [0, Math.cos(i * 2.09) * 0.14, 0.19 + Math.sin(i * 2.09) * 0.14], [i * 2.09, 0, 0]); return k.done([0, 0, 0.4]); }
    one(0.17, 0);
    k.pair(plate([[0.05, 0.12], [0.11, 0.24], [0.17, 0.2], [0.12, 0.15]], 0.012, 0.004), WHITE, 'plastic', [0.014, 0, 0]);
    return k.done([0, 0, 0.36]);
  },

  mallet(k, s) {
    const L = s.L ?? 0.6, c = s.c ?? GOLD, a = s.a ?? DARK, tip = (r) => { k.g.userData.len = L; k.g.userData.drumR = r; };
    k.add(cyl(0.0205, L + 0.12, 16), s.kind === 'anchor' ? 0x4a5a62 : WOOD, s.kind === 'anchor' ? 'metal' : 'wood', [0, 0, L * 0.45 - 0.05]).add(cyl(0.0265, 0.13, 18), DARK, 'rubber').add(cyl(0.0265, 0.11, 18), DARK, 'rubber', [0, 0, 0.24]).add(ball(0.029), a, 'plastic', [0, 0, -0.14]);
    if (s.kind === 'tack') { k.add(turn([[0, -0.11], [0.05, -0.11], [0.055, -0.07], [0.036, -0.05], [0.036, 0.05], [0.055, 0.07], [0.05, 0.11], [0, 0.11]], 26).rotateX(HP), c, 'metal', [0, 0, L]).add(cyl(0.057, 0.022, 26).rotateX(HP), null, 'ink', [0, 0.1, L]).add(cyl(0.057, 0.022, 26).rotateX(HP), null, 'ink', [0, -0.1, L]).add(rb(0.07, 0.06, 0.07, 0.018), a, 'plastic', [0, 0, L]); tip(0.12); return k.done([0, 0.12, L], [0, 0, 0.24]); }
    if (s.kind === 'can') {
      const up = (g) => g.rotateX(HP);
      k.add(up(cyl(0.115, 0.29, 32, 0.012)), c, 'metal', [0, 0, L]).add(up(cyl(0.117, 0.13, 32, 0.004)), a, 'plastic', [0, 0, L]).add(up(cyl(0.123, 0.024, 32)), STEEL, 'metal', [0, 0.14, L]).add(up(cyl(0.123, 0.024, 32)), STEEL, 'metal', [0, -0.14, L]).add(up(cyl(0.1, 0.03, 30)), null, 'ink', [0, 0.15, L]).add(up(cyl(0.1, 0.03, 30)), null, 'ink', [0, -0.15, L]);
      for (const [t, l] of [[0.4, 0.1], [1.1, 0.06], [2.5, 0.12], [4.2, 0.08]]) k.add(pill(0.015, l).rotateX(HP), null, 'ink', [Math.cos(t) * 0.119, 0.14 - l / 2, L + Math.sin(t) * 0.119]);
      tip(0.17); return k.done([0, 0.16, L], [0, 0, 0.24]);
    }
    // Tidebreaker: an old ship's anchor with sea-glass light in its cracks
    const M = 0x5c7078;
    k.add(tube([[0, 0.26, L - 0.17], [0, 0.2, L - 0.02], [0, 0, L + 0.07], [0, -0.2, L - 0.02], [0, -0.26, L - 0.17]], 0.03, 30), M, 'metal').add(cyl(0.032, 0.34, 18), M, 'metal', [0, 0, L - 0.1]).add(cyl(0.02, 0.3, 14).rotateX(HP), M, 'metal', [0, 0, L * 0.62]);
    for (const d of [-1, 1]) k.add(plate([[0, 0], [0.09, d * 0.03], [0.02, d * 0.11]], 0.05, 0.012), M, 'metal', [0, d * 0.225, L - 0.2]).add(ball(0.026), M, 'metal', [0, d * 0.15, L * 0.62]);
    for (let i = 0; i < 6; i++) k.add(rb(0.068, 0.014, 0.05, 0.005), i % 2 ? 0x7dffe0 : 0x5ad0ff, 'neon', [0, (i - 2.5) * 0.075, L + 0.045 - Math.abs(i - 2.5) ** 1.8 * 0.022], [(i - 2.5) * -0.35, 0, 0]);
    k.add(ring(0.05, 0.012, 24).rotateY(HP), M, 'metal', [0, 0, -0.18]).add(tube([[0.02, 0.02, 0.1], [-0.03, -0.01, 0.16], [0.03, 0.0, 0.32], [-0.02, 0.02, 0.4]], 0.0105), 0xd8c9a0, 'cloth');
    tip(0.24); return k.done([0, 0.2, L], [0, 0, 0.24]);
  },
};

export function modelSpec(id) { return MODELS[id] || {}; }

export function buildWeaponModel(id, color = '#ff2e88', type = weaponTypeOf(id)) {
  const mat = gearMaterial(color), k = new Kit(mat), g = (BUILD[type] || BUILD.shooter)(k, modelSpec(id), id);
  g.userData.mat = mat;
  g.userData.inkMats = [mat];
  g.userData.setColor = (c) => mat.userData.u.uTeam.value.set(c);
  g.userData.type = type;
  const pw = g.getObjectByName('pinwheel');
  g.userData.tick = (t, st) => { mat.userData.u.uTime.value = t; if (pw) pw.rotation.z = t * (st?.firing ? 26 : 2.5); };
  g.userData.dispose = () => { g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); mat.dispose(); };
  return g;
}

// ------------------------------------------------------------------ bombs and gadgets
export function buildBombModel(color = '#ff2e88', kind = 'bomb') {
  const mat = gearMaterial(color), k = new Kit(mat), up = (g) => g.rotateX(-HP);
  if (kind === 'sticky') { k.add(ball(0.12, 24), null, 'ink'); for (let i = 0; i < 12; i++) { const v = new THREE.Vector3().setFromSphericalCoords(1, Math.acos(1 - 2 * (i + 0.5) / 12), i * 2.4), q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), v)); k.add(turn([[0, 0], [0.026, 0], [0.034, 0.03], [0.034, 0.042], [0, 0.036]], 14), DARK, 'rubber', [v.x * 0.105, v.y * 0.105, v.z * 0.105], [q.x, q.y, q.z]); } }
  else if (kind === 'popbomb') { k.add(ball(0.115, 24), null, 'ink').add(ring(0.112, 0.013, 30), WHITE, 'plastic', [0, 0, 0], [HP, 0, 0]).add(up(turn([[0, 0], [0.04, 0], [0.032, 0.03], [0.014, 0.05], [0, 0.05]], 18)), WHITE, 'plastic', [0, 0.1, 0]); }
  else if (kind === 'skid') { k.add(up(turn([[0, -0.05], [0.13, -0.05], [0.15, -0.02], [0.13, 0.02], [0.06, 0.055], [0, 0.06]], 28, 0.012)), DARK, 'plastic').add(up(turn([[0, 0], [0.095, 0], [0.05, 0.05], [0, 0.06]], 26, 0.014)), null, 'ink', [0, 0.018, 0]).add(ring(0.147, 0.012, 34), GOLD, 'plastic', [0, -0.02, 0], [HP, 0, 0]); for (let i = 0; i < 3; i++) k.add(rb(0.03, 0.02, 0.07, 0.008), GOLD, 'plastic', [Math.sin(i * 2.09) * 0.12, 0.012, Math.cos(i * 2.09) * 0.12], [0, i * 2.09, 0]); }
  else if (kind === 'sprinkler') { k.add(up(turn([[0, -0.1], [0.11, -0.1], [0.115, -0.07], [0.05, -0.05], [0.036, 0.03], [0, 0.03]], 26)), DARK, 'plastic').add(up(cyl(0.05, 0.07, 22)), null, 'ink', [0, 0.02, 0]); k.part('head', [0, 0.085, 0]); k.add(rb(0.24, 0.032, 0.045, 0.014), WHITE, 'plastic').pair(turn([[0, 0], [0.026, 0], [0.018, 0.04], [0, 0.04]], 16), GOLD, 'plastic', [0.115, 0, 0], [0, 0.6, 0]).add(ball(0.03), GOLD, 'metal', [0, 0.012, 0]); k.part(''); }
  else if (kind === 'mine') { k.add(up(turn([[0, -0.04], [0.15, -0.04], [0.16, -0.022], [0.12, 0.012], [0, 0.02]], 30, 0.01)), DARK, 'plastic').add(up(turn([[0, 0], [0.075, 0], [0.055, 0.03], [0, 0.042]], 24, 0.012)), null, 'ink', [0, 0.012, 0]); for (let i = 0; i < 4; i++) k.add(rb(0.024, 0.014, 0.05, 0.006), GOLD, 'plastic', [Math.sin(i * HP) * 0.115, 0.004, Math.cos(i * HP) * 0.115], [0, i * HP, 0]); }
  else if (kind === 'seeker') { // the Seeker Snail
    k.add(new THREE.CapsuleGeometry(0.05, 0.2, 6, 16).rotateX(HP), WHITE, 'plastic', [0, -0.03, 0.02], [0, 0, 0], [1, 0.7, 1]).add(ball(0.06), WHITE, 'plastic', [0, 0.0, 0.14]).add(cyl(0.1, 0.075, 30, 0.02).rotateY(HP), null, 'ink', [0, 0.05, -0.03]);
    for (const x of [-1, 1]) { const sp = Array.from({ length: 24 }, (_, i) => { const t = i / 23, q = t * PI * 4.4, r = 0.085 * (1 - t * 0.86); return [x * (0.04 + t * 0.012), 0.05 + Math.sin(q) * r, -0.03 + Math.cos(q) * r]; }); k.add(tube(sp, 0.0085, 60), GOLD, 'plastic').add(tube([[x * 0.025, 0.04, 0.16], [x * 0.04, 0.1, 0.18]], 0.0085, 8), WHITE, 'plastic').add(ball(0.0235), WHITE, 'plastic', [x * 0.041, 0.115, 0.183]).add(ball(0.013), 0x140a20, 'glass', [x * 0.042, 0.117, 0.198]); }
  }
  else if (kind === 'cluster') { for (const [x, y, z] of [[0.055, -0.03, 0.03], [-0.055, -0.03, 0.03], [0, -0.03, -0.06], [0, 0.055, 0]]) k.add(ball(0.07, 20), null, 'ink', [x, y, z]); k.add(ring(0.09, 0.0125, 30), DARK, 'rubber', [0, 0.0, 0], [HP, 0, 0]).add(ring(0.095, 0.0125, 30), DARK, 'rubber', [0, 0.01, 0]).add(up(cyl(0.024, 0.05, 16)), GOLD, 'metal', [0, 0.13, 0]); }
  else { // Splash Bomb: a paint drop in a harness
    k.add(up(turn([[0, -0.12], [0.075, -0.105], [0.125, -0.03], [0.115, 0.03], [0.06, 0.12], [0, 0.17]], 28, 0.03)), null, 'ink').add(ring(0.124, 0.015, 34), DARK, 'plastic', [0, -0.02, 0], [HP, 0, 0]).add(up(turn([[0, 0], [0.036, 0], [0.036, 0.024], [0.016, 0.03], [0.016, 0.055], [0, 0.055]], 18)), GOLD, 'metal', [0, 0.135, 0]).add(ring(0.024, 0.006, 18), STEEL, 'metal', [0, 0.2, 0]);
    for (let i = 0; i < 3; i++) k.add(tube([0, 1, 2, 3].map((j) => { const t = j / 3, r = [0.128, 0.122, 0.085, 0.036][j], y = -0.02 + t * 0.16; return [Math.cos(i * 2.09) * r, y, Math.sin(i * 2.09) * r]; }), 0.0095, 10), DARK, 'plastic');
  }
  const g = k.done([0, 0, 0]);
  g.userData.inkMat = mat; g.userData.mat = mat;
  return g;
}
