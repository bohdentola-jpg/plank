// Architecture kit: everything that dresses a street. Pieces are merged into one
// mesh per chunk with vertex colours and a finish attribute, so a whole block of
// facades, furniture and pipes is a couple of draw calls. Glass shows real rooms
// (box-projected in the shader), foliage is leafy cards with rounded normals that
// sway in the wind, and neon is drawn as bent tube.
import * as THREE from 'three';
import { rng } from '../util.js';

const _c = new THREE.Color(), _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _n3 = new THREE.Matrix3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();

// ---------------------------------------------------------------- the material
const ROOM = /* glsl */`
float aH(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 aHue(float h) { return clamp(abs(fract(h + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
// uv: 0..1 across the pane, size in metres, rd: ray into the room (z = depth)
vec3 aRoom(vec2 uv, vec2 size, vec3 rd, float seed, float lit, float shop) {
  float D = shop > 0.5 ? 2.6 : 3.4;
  vec3 b = vec3(max(size.x, 1.6), max(size.y, 2.0), D);
  vec3 ro = vec3((uv - 0.5) * size + b.xy * 0.5, 0.0);
  rd = normalize(rd + 1e-4);
  vec3 t3 = (step(0.0, rd) * b - ro) / rd;
  float t = min(min(t3.x, t3.y), t3.z);
  vec3 p = ro + rd * t;
  float h1 = aH(vec2(seed, 1.7)), h2 = aH(vec2(seed, 8.3)), h3 = aH(vec2(seed, 3.1));
  vec3 wall = mix(vec3(0.82, 0.70, 0.58), mix(vec3(0.45, 0.62, 0.72), vec3(0.74, 0.50, 0.52), h2), h1);
  vec3 c;
  if (t == t3.z) {
    c = wall;
    if (shop > 0.5) { // shelves of colourful stock
      float sh = fract(p.y / 0.78), row = floor(p.y / 0.78), bay = floor(p.x / 1.5), k = aH(vec2(bay, row) + seed * 3.0), n = 2.0 + floor(k * 3.0);
      float fx = fract(p.x / 1.5) * n, r = aH(vec2(floor(fx) + bay * 9.0, row) + seed);
      vec2 q = vec2(fract(fx) - 0.5, (sh - 0.08) * 1.35 - 0.02);
      float rnd = k > 0.6 ? length(vec2(q.x, q.y - 0.3)) - 0.28 : max(abs(q.x) - 0.30, abs(q.y - 0.24 - r * 0.12) - 0.22 - r * 0.12);
      vec3 stock = mix(aHue(fract(h1 + k * 0.35 + floor(r * 2.0) * 0.12)), vec3(1.0, 0.95, 0.88), 0.28 + 0.4 * step(0.72, r));
      c = mix(wall * 0.62, stock, (1.0 - smoothstep(-0.02, 0.02, rnd)) * step(0.10, r));
      c = mix(c, vec3(0.42, 0.29, 0.20), step(sh, 0.09)); c *= 1.0 - 0.4 * step(fract(p.x / 1.5), 0.035);
    } else { // a picture and a shelf of books
      vec2 q = (p.xy - vec2(b.x * (0.35 + h3 * 0.3), 1.55)) / vec2(0.42, 0.30);
      float pic = step(max(abs(q.x), abs(q.y)), 1.0);
      c = mix(c, mix(aHue(h2 + q.x * 0.12), vec3(1.0), 0.3) * 0.8, pic); c *= 1.0 - 0.5 * step(max(abs(q.x), abs(q.y)), 1.12) * (1.0 - pic);
      c = mix(c, vec3(0.26, 0.18, 0.13) + aHue(aH(vec2(floor(p.x * 9.0), seed))) * 0.4, step(p.y, 0.85) * step(0.12, p.y));
    }
  } else if (t == t3.y) c = p.y < b.y * 0.5 ? vec3(0.46, 0.32, 0.22) * (0.85 + 0.15 * step(0.5, fract(p.x * 3.0))) : vec3(0.92, 0.88, 0.82);
  else c = wall * 0.86;
  vec3 lamp = vec3(b.x * 0.5, b.y - 0.35, D * 0.55);
  float d2 = dot(p - lamp, p - lamp);
  vec3 warm = mix(vec3(1.0, 0.72, 0.42), vec3(1.0, 0.90, 0.76), h3);
  vec3 col = c * (warm * lit * (2.0 / (0.7 + d2)) + vec3(0.10, 0.11, 0.15));
  float ld = length(cross(rd, lamp - ro)); col += warm * lit * smoothstep(0.16, 0.10, ld) * 2.6;
  if (shop < 0.5) { // curtains or a half-drawn blind just behind the glass
    float side = abs(uv.x - 0.5), open = 0.30 + h2 * 0.22;
    float fold = 0.78 + 0.22 * sin(uv.x * size.x * 34.0);
    vec3 cloth = mix(vec3(0.95, 0.86, 0.72), aHue(h1) * 0.6 + 0.35, 0.55);
    if (h3 < 0.62) col = mix(col, cloth * fold * (0.16 + lit * 0.55), smoothstep(open, open + 0.012, side));
    else { float dn = 1.0 - (0.18 + h1 * 0.5); col = mix(col, cloth * (0.82 + 0.18 * step(0.3, fract(uv.y * size.y * 9.0))) * (0.18 + lit * 0.6), smoothstep(dn, dn + 0.01, uv.y)); }
  }
  return col;
}`;

const LEAF_WIND = /* glsl */`
#ifdef USE_INSTANCING
  vec3 wp0 = (instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
  vec3 wp0 = transformed;
#endif
  float sw = sin(uTime * 1.3 + wp0.x * 0.35 + wp0.z * 0.28) * 0.5 + sin(uTime * 2.7 + wp0.x * 1.7 + wp0.y * 1.3) * 0.25;
  transformed += vec3(sw, sw * 0.35, sw * 0.7) * aSway;`;

const shared = { uTime: { value: 0 }, uLit: { value: 1 } };
export const archTime = (t) => { shared.uTime.value = t; };

// aFin: roughness, metalness, glow, kind (0 solid, 1 window, 2 shop window)
export function archMaterial(o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: o.env ?? 0.8, side: o.side || THREE.FrontSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uLit = o.lit ? { value: o.lit } : shared.uLit;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFin; attribute vec4 aWin; varying vec4 vFin; varying vec4 vWin;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFin = aFin; vWin = aWin;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vFin; varying vec4 vWin; uniform float uLit;\n${ROOM}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFin.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFin.y;')
      .replace('#include <emissivemap_fragment>', `
        if (vFin.w > 0.5) {
          vec3 up = normalize(viewMatrix[1].xyz), nn = normalize(vNormal), tg = normalize(cross(up, nn)), vd = normalize(-vViewPosition);
          vec3 rd = vec3(dot(vd, tg), dot(vd, up), max(0.08, -dot(vd, nn)));
          vec3 room = aRoom(vWin.xy, vWin.zw, rd, floor(vFin.z * 97.0), max(0.0, fract(vFin.z) - 0.05) * uLit, step(1.5, vFin.w));
          float fr = pow(1.0 - max(0.0, -dot(vd, nn)), 4.0);
          totalEmissiveRadiance += room * diffuseColor.rgb * (1.0 - fr * 0.8);
          diffuseColor.rgb *= 0.03;
        } else totalEmissiveRadiance += diffuseColor.rgb * vFin.z;`);
  };
  m.customProgramCacheKey = () => 'c2-arch';
  return m;
}

// ---------------------------------------------------------------- geometry cache
const cache = new Map();
const cached = (k, make) => { let g = cache.get(k); if (!g) { g = make(); if (g.index) g = g.toNonIndexed(); cache.set(k, g); } return g; };
const f2 = (v) => v.toFixed(3);
// box with bevelled edges; a plain box when tiny
export function chamfer(w, h, d, b = 0.03) {
  b = Math.min(b, w * 0.45, h * 0.45, d * 0.45);
  return cached(`b${f2(w)},${f2(h)},${f2(d)},${f2(b)}`, () => {
    if (b < 0.004) return new THREE.BoxGeometry(w, h, d);
    const X = w / 2, Y = h / 2, Z = d / 2, x = X - b, y = Y - b, z = Z - b, pos = [];
    const q = (a, c, e, f) => pos.push(...a, ...c, ...e, ...a, ...e, ...f);
    for (const s of [-1, 1]) {
      const o = (a, c, e, f) => (s > 0 ? q(a, c, e, f) : q(f, e, c, a));
      o([-x, -y, Z * s], [x, -y, Z * s], [x, y, Z * s], [-x, y, Z * s]);
      o([X * s, -y, z], [X * s, -y, -z], [X * s, y, -z], [X * s, y, z]);
      o([-x, Y * s, z], [x, Y * s, z], [x, Y * s, -z], [-x, Y * s, -z]);
    }
    for (const a of [-1, 1]) for (const c of [-1, 1]) {
      const o = (p0, p1, p2, p3) => (a * c > 0 ? q(p0, p1, p2, p3) : q(p3, p2, p1, p0));
      o([X * a, y * c, z], [X * a, y * c, -z], [x * a, Y * c, -z], [x * a, Y * c, z]);
      o([x * a, y, Z * c], [x * a, -y, Z * c], [X * a, -y, z * c], [X * a, y, z * c]);
      o([-x, y * a, Z * c], [x, y * a, Z * c], [x, Y * a, z * c], [-x, Y * a, z * c]);
      for (const e of [-1, 1]) { const t = [[X * a, y * c, z * e], [x * a, Y * c, z * e], [x * a, y * c, Z * e]]; if (a * c * e < 0) t.reverse(); pos.push(...t[0], ...t[1], ...t[2]); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    // fix winding where the edge strips came out inside-out
    const P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i += 3) {
      const cx = P.getX(i) + P.getX(i + 1) + P.getX(i + 2), cy = P.getY(i) + P.getY(i + 1) + P.getY(i + 2), cz = P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2);
      if (N.getX(i) * cx / X + N.getY(i) * cy / Y + N.getZ(i) * cz / Z < 0) {
        const a = [P.getX(i + 1), P.getY(i + 1), P.getZ(i + 1)]; P.setXYZ(i + 1, P.getX(i + 2), P.getY(i + 2), P.getZ(i + 2)); P.setXYZ(i + 2, ...a);
      }
    }
    g.computeVertexNormals(); return g;
  });
}
export const cylGeo = (r0, r1, h, n = 14) => cached(`c${f2(r0)},${f2(r1)},${f2(h)},${n}`, () => new THREE.CylinderGeometry(r0, r1, h, n));
export const ballGeo = (r, n = 14) => cached(`s${f2(r)},${n}`, () => new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7)));
export const ringGeo = (R, r, n = 28, arc = Math.PI * 2) => cached(`t${f2(R)},${f2(r)},${n},${f2(arc)}`, () => new THREE.TorusGeometry(R, r, 8, n, arc));
export const paneGeo = () => cached('pane', () => new THREE.PlaneGeometry(1, 1));

// finishes: [roughness, metalness, glow]
export const FIN = { matte: [0.85, 0, 0], paint: [0.5, 0, 0], gloss: [0.22, 0, 0], metal: [0.38, 0.75, 0], chrome: [0.14, 0.95, 0], cloth: [0.95, 0, 0], light: [0.4, 0, 4], neon: [0.3, 0, 7] };

const CHUNK = 40;
export class Arch {
  constructor(o = {}) { this.chunks = new Map(); this.stack = [new THREE.Matrix4()]; this.cut = o.chunk || CHUNK; this.leaves = []; this.tris = 0; }
  get top() { return this.stack[this.stack.length - 1]; }
  // run fn inside a moved/turned frame
  at(x, y, z, ry = 0, fn, rx = 0, rz = 0, s = 1) {
    this.stack.push(this.top.clone().multiply(new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.setScalar(s))));
    fn(this); this.stack.pop(); return this;
  }
  put(geo, color, fin = FIN.paint, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sc = null, win = null, kind = 0) {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), sc ? _s.set(...sc) : _s.set(1, 1, 1)).premultiply(this.top);
    const el = _m.elements, key = `${Math.floor(el[12] / this.cut)},${Math.floor(el[14] / this.cut)}`;
    let C = this.chunks.get(key); if (!C) this.chunks.set(key, C = { p: [], n: [], c: [], f: [], w: [] });
    const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, ix = geo.index, n = ix ? ix.count : P.count;
    _n3.getNormalMatrix(_m); _c.set(color);
    for (let k = 0; k < n; k++) {
      const i = ix ? ix.getX(k) : k;
      _v.fromBufferAttribute(P, i).applyMatrix4(_m); C.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, i).applyMatrix3(_n3).normalize(); C.n.push(_v.x, _v.y, _v.z);
      C.c.push(_c.r, _c.g, _c.b); C.f.push(fin[0], fin[1], fin[2], kind);
      if (win) C.w.push(U.getX(i), U.getY(i), win[0], win[1]); else C.w.push(0, 0, 1, 1);
    }
    this.tris += n / 3; return this;
  }
  // box by centre-bottom
  box(w, h, d, color, x = 0, y = 0, z = 0, fin = FIN.paint, b = 0.03, ry = 0) { return this.put(chamfer(w, h, d, b), color, fin, x, y + h / 2, z, ry); }
  cyl(r0, r1, h, color, x = 0, y = 0, z = 0, fin = FIN.paint, n = 14) { return this.put(cylGeo(r0, r1, h, n), color, fin, x, y + h / 2, z); }
  ball(r, color, x = 0, y = 0, z = 0, fin = FIN.gloss, sc = null) { return this.put(ballGeo(r), color, fin, x, y, z, 0, 0, 0, sc); }
  // a bar between two points
  bar(a, b, r, color, fin = FIN.metal, n = 8) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
    _q.setFromUnitVectors(_v.set(0, 1, 0), d.normalize()); const e = new THREE.Euler().setFromQuaternion(_q, 'YXZ');
    return this.put(cylGeo(r, r, 1, n), color, fin, (A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2, e.y, e.x, e.z, [1, len, 1]);
  }
  // a pane with a room behind it. lit 0..1
  glass(w, h, x = 0, y = 0, z = 0, { lit = 0.6, seed = 1, shop = false, tint = 0xffffff, ry = 0 } = {}) {
    // glow channel carries seed (integer part) + brightness (fraction)
    return this.put(paneGeo(), tint, [0.06, 0.0, Math.floor(seed % 60) + 0.05 + Math.min(0.94, lit)], x, y + h / 2, z, ry, 0, 0, [w, h, 1], [w, h], shop ? 2 : 1);
  }
  build(parent, mat = archMaterial(), { shadow = true } = {}) {
    const out = [];
    for (const C of this.chunks.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(C.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(C.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C.c, 3));
      g.setAttribute('aFin', new THREE.Float32BufferAttribute(C.f, 4)); g.setAttribute('aWin', new THREE.Float32BufferAttribute(C.w, 4));
      const m = new THREE.Mesh(g, mat); m.castShadow = shadow; m.receiveShadow = true; m.name = 'arch'; parent.add(m); out.push(m);
    }
    if (this.leaves.length) for (const m of leafMeshes(this.leaves)) { parent.add(m); out.push(m); }
    this.chunks.clear(); return out;
  }

  // ------------------------------------------------------------ facade pieces (local: x along the wall, +z out)
  window(x, y, { w = 1.3, h = 1.7, frame = 0xf4ece0, lit = 0.5, seed = 1, mullion = true, sill = true, shutters = null, box = null, arch = false } = {}) {
    const t = 0.1;
    this.glass(w - t, h - t, x, y + t / 2, 0.035, { lit, seed });
    this.box(t, h + t, 0.14, frame, x - w / 2, y - t / 2, 0.05, FIN.paint, 0.02); this.box(t, h + t, 0.14, frame, x + w / 2, y - t / 2, 0.05, FIN.paint, 0.02);
    this.box(w, t, 0.14, frame, x, y - t / 2, 0.05, FIN.paint, 0.02); this.box(w + t * 2.4, t * 1.5, 0.2, frame, x, y + h - t / 2, 0.07, FIN.paint, 0.03);
    if (mullion) { this.box(0.045, h - t, 0.07, frame, x, y + t / 2, 0.05, FIN.paint, 0.01); this.box(w - t, 0.045, 0.07, frame, x, y + h * 0.62, 0.05, FIN.paint, 0.01); }
    if (sill) this.box(w + 0.34, 0.1, 0.3, frame, x, y - 0.14, 0.12, FIN.paint, 0.03);
    if (shutters != null) for (const s of [-1, 1]) { const sx = x + s * (w / 2 + 0.33); this.box(0.5, h + 0.06, 0.07, shutters, sx, y - 0.03, 0.045, FIN.paint, 0.02); for (let k = 0; k < 6; k++) this.box(0.38, 0.05, 0.04, shutters, sx, y + 0.12 + k * (h - 0.2) / 6, 0.09, FIN.paint, 0.01); }
    if (box != null) { this.box(w + 0.1, 0.26, 0.3, 0x8a5a3c, x, y - 0.44, 0.2, FIN.matte, 0.04); this.flowers(x, y - 0.18, 0.2, w, 0.22, box, seed); }
    if (arch) this.put(ringGeo(w / 2, 0.09, 16, Math.PI), frame, FIN.paint, x, y + h, 0.06);
    return this;
  }
  // little mounds of leaves and blossoms
  flowers(x, y, z, w, d, color, seed = 1, k = 9) {
    const R = rng(seed * 31 + 7), n = Math.max(3, Math.round(w * k));
    for (let i = 0; i < n; i++) { const px = x + (R() - 0.5) * w, pz = z + (R() - 0.5) * d, r = 0.07 + R() * 0.06; this.put(ballGeo(r, 6), R() < 0.5 ? 0x4f9a45 : 0x74b84e, FIN.matte, px, y + R() * 0.1, pz); if (R() < 0.7) this.put(ballGeo(r * 0.62, 6), R() < 0.75 ? color : 0xfff2d8, FIN.paint, px + (R() - 0.5) * 0.06, y + 0.1 + R() * 0.1, pz + 0.03); }
    return this;
  }
  // rows of windows with some variety
  windows({ x0, x1, y0, y1, colW = 2.6, rowH = 3.2, w = 1.3, h = 1.75, seed = 1, lit = 0.55, frame, shutters, boxes = 0.25, skip = null, acs = 0.12, balcony = 0 }) {
    const R = rng(seed * 97 + 3), nx = Math.max(1, Math.floor((x1 - x0) / colW)), ny = Math.max(1, Math.floor((y1 - y0) / rowH)), cw = (x1 - x0) / nx, rh = (y1 - y0) / ny;
    const pal = [0xff5c8a, 0xffc53d, 0xff7a3c, 0xb27bff];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + (i + 0.5) * cw, y = y0 + j * rh + (rh - h) * 0.45, r = R(), l = R(), col = pal[Math.floor(R() * 4)], a = R();
      if (skip && skip(x, y, i, j)) continue;
      const on = l < lit ? 0.45 + R() * 0.5 : 0.04;
      if (balcony && j > 0 && (i + j) % 3 === 0 && r < balcony) { this.window(x, y - 0.35, { w: w * 1.15, h: h + 0.35, lit: on, seed: i * 7 + j * 13 + seed, frame, sill: false }); this.balcony(x, y - 0.55, w * 1.15 + 0.9, 0.95, frame, r < balcony * 0.5 ? col : null, i + j * 5 + seed); continue; }
      const hasAc = a < acs && j > 0;
      this.window(x, y, { w, h, lit: on, seed: i * 7 + j * 13 + seed, frame, shutters: shutters && ((i + j) % 2 === 0) ? shutters : null, box: !hasAc && r < boxes ? col : null });
      if (hasAc) this.aircon(x, y - 0.62, 0.25);
    }
    return this;
  }
  balcony(x, y, w, d, trim = 0xf4ece0, plant = null, seed = 1) {
    this.box(w, 0.16, d, trim, x, y - 0.1, d / 2, FIN.paint, 0.04);
    this.bar([x - w / 2 + 0.05, y + 0.95, d - 0.05], [x + w / 2 - 0.05, y + 0.95, d - 0.05], 0.035, 0x2e3346);
    for (const s of [-1, 1]) this.bar([x + s * (w / 2 - 0.05), y + 0.95, 0], [x + s * (w / 2 - 0.05), y + 0.95, d - 0.05], 0.03, 0x2e3346);
    for (let i = 0, n = Math.round(w / 0.2); i <= n; i++) this.box(0.025, 0.9, 0.025, 0x2e3346, x - w / 2 + 0.05 + (w - 0.1) * i / n, y + 0.04, d - 0.05, FIN.metal, 0);
    if (plant != null) { this.box(w * 0.7, 0.24, 0.24, 0xc8643c, x, y + 0.06, d - 0.24, FIN.matte, 0.04); this.flowers(x, y + 0.36, d - 0.24, w * 0.65, 0.2, plant, seed); }
    return this;
  }
  aircon(x, y, z) {
    this.box(0.95, 0.62, 0.42, 0xe9ebf0, x, y, z, FIN.paint, 0.05); this.put(ringGeo(0.2, 0.018, 18), 0x9aa2b2, FIN.metal, x - 0.14, y + 0.31, z + 0.215);
    this.put(cylGeo(0.19, 0.19, 0.02, 16), 0x3a4052, FIN.metal, x - 0.14, y + 0.31, z + 0.205, 0, Math.PI / 2); for (let i = 0; i < 5; i++) this.box(0.2, 0.018, 0.02, 0x9aa2b2, x + 0.3, y + 0.16 + i * 0.08, z + 0.21, FIN.metal, 0);
    this.bar([x + 0.38, y, z], [x + 0.38, y - 0.7, z - 0.18], 0.025, 0x6c7486); return this;
  }
  // moulded band along the wall
  cornice(x0, x1, y, { d = 0.55, h = 0.6, color = 0xf4ece0, teeth = true } = {}) {
    const w = x1 - x0, x = (x0 + x1) / 2; this.box(w + d * 0.7, h * 0.4, d, color, x, y + h * 0.6, d * 0.32, FIN.paint, 0.06); this.box(w + d * 0.4, h * 0.32, d * 0.66, color, x, y + h * 0.3, d * 0.2, FIN.paint, 0.04); this.box(w + 0.1, h * 0.3, d * 0.36, color, x, y, d * 0.1, FIN.paint, 0.03);
    if (teeth) for (let i = 0, n = Math.round(w / 0.7); i < n; i++) this.box(0.22, h * 0.26, d * 0.42, color, x0 + (i + 0.5) * w / n, y + h * 0.1, d * 0.28, FIN.paint, 0.02);
    return this;
  }
  band(x0, x1, y, h, d, color, fin = FIN.paint) { return this.box(x1 - x0, h, d, color, (x0 + x1) / 2, y, d / 2 - 0.02, fin, 0.03); }
  // scalloped shop awning
  awning(x, y, w, { d = 1.5, drop = 0.7, a = 0xff5c8a, b = 0xfff6e6 } = {}) {
    const n = Math.max(4, Math.round(w / 0.42)), sw = w / n, ang = Math.atan2(drop, d), L = Math.hypot(d, drop);
    for (let i = 0; i < n; i++) {
      const c = i % 2 ? b : a, px = x - w / 2 + (i + 0.5) * sw;
      this.put(chamfer(sw, 0.035, L, 0.008), c, FIN.cloth, px, y - drop / 2, d / 2, 0, ang);
      this.put(cylGeo(sw / 2, sw / 2, 0.03, 12), c, FIN.cloth, px, y - drop - 0.12, d, 0, Math.PI / 2); this.box(sw, 0.13, 0.03, c, px, y - drop - 0.13, d, FIN.cloth, 0);
    }
    this.box(w, 0.09, 0.12, 0xf4ece0, x, y - 0.02, 0.05); for (const s of [-1, 1]) this.bar([x + s * (w / 2 - 0.06), y - 0.05, 0.04], [x + s * (w / 2 - 0.06), y - drop - 0.05, d], 0.025, 0x5a6074);
    return this;
  }
  // shop front: doorway in the middle, big display windows both sides
  shopfront({ w = 14, h = 3.9, door = 2.6, accent = 0xff7a00, trim = 0x26304a, seed = 3, lit = 0.92, doorLit = 0.9 }) {
    const side = (w - door) / 2 - 0.35;
    this.box(w, 0.5, 0.26, trim, 0, 0, 0.1, FIN.paint, 0.04); this.box(w + 0.3, 0.5, 0.5, trim, 0, h, 0.2, FIN.paint, 0.06); this.box(w + 0.1, 0.1, 0.56, accent, 0, h + 0.02, 0.22, FIN.light.map((v, i) => (i === 2 ? 1.6 : v)), 0.03);
    for (const s of [-1, 1]) {
      const cx = s * (door / 2 + 0.35 + side / 2); this.glass(side - 0.1, h - 0.55, cx, 0.5, 0.06, { lit, seed: seed + s, shop: true });
      this.box(0.18, h, 0.34, trim, cx - side / 2, 0, 0.12, FIN.paint, 0.04); this.box(0.18, h, 0.34, trim, cx + side / 2, 0, 0.12, FIN.paint, 0.04);
      const n = Math.max(1, Math.round(side / 1.9)); for (let i = 1; i < n; i++) this.box(0.06, h - 0.5, 0.12, trim, cx - side / 2 + side * i / n, 0.5, 0.09, FIN.paint, 0.01);
      this.box(side, 0.06, 0.12, trim, cx, h - 0.75, 0.09, FIN.paint, 0.01); this.box(side - 0.2, 0.34, 0.05, accent, cx, 0.08, 0.23, FIN.gloss, 0.02);
    }
    // the door: recessed, glazed, lit from inside
    this.glass(door - 0.1, h - 0.1, 0, 0.02, 0.05, { lit: doorLit, seed: seed + 5, shop: true });
    for (const s of [-1, 1]) { this.box(0.2, h + 0.1, 0.44, accent, s * (door / 2 + 0.06), 0, 0.14, FIN.gloss, 0.05); this.box(0.05, h - 0.6, 0.09, trim, s * 0.05, 0.05, 0.1, FIN.metal, 0.01); this.bar([s * 0.18, 1.0, 0.2], [s * 0.18, 1.7, 0.2], 0.026, 0xe8d9a0, FIN.chrome); }
    this.box(door, 0.08, 0.12, trim, 0, h - 0.75, 0.1, FIN.metal, 0.01); this.box(door + 0.5, 0.06, 1.0, 0x3b3f52, 0, 0, 0.7, FIN.matte, 0.02); return this;
  }
  pipe(pts, r = 0.07, color = 0x7d8798) { for (let i = 1; i < pts.length; i++) { this.bar(pts[i - 1], pts[i], r, color); this.ball(r * 1.25, color, ...pts[i], FIN.metal); } return this; }

  // ------------------------------------------------------------ street furniture
  lamp(x, z, { y = 0, h = 4.6, arms = 2, color = 0x262d44, glow = 0xffdca0, ry = 0 } = {}) {
    return this.at(x, y, z, ry, () => {
      this.cyl(0.2, 0.27, 0.34, color, 0, 0, 0, FIN.metal, 12); this.cyl(0.13, 0.19, 0.3, color, 0, 0.34, 0, FIN.metal, 12); this.cyl(0.055, 0.085, h - 0.6, color, 0, 0.6, 0, FIN.metal, 10); this.put(ringGeo(0.1, 0.035, 14), 0xe0b04a, FIN.metal, 0, h * 0.55, 0, 0, Math.PI / 2);
      const head = (hx) => { this.cyl(0.07, 0.2, 0.16, color, hx, h - 0.1, 0, FIN.metal, 12); this.ball(0.21, glow, hx, h - 0.22, 0, [0.4, 0, 5], [1, 1.1, 1]); this.cyl(0.02, 0.07, 0.14, color, hx, h + 0.05, 0, FIN.metal, 8); };
      if (arms < 2) { head(0); return; }
      this.bar([-0.62, h, 0], [0.62, h, 0], 0.035, color); for (const s of [-1, 1]) { head(s * 0.62); this.put(ringGeo(0.26, 0.022, 12, Math.PI / 2), color, FIN.metal, s * 0.0, h - 0.27, 0, s > 0 ? 0 : Math.PI); }
    });
  }
  bench(x, z, ry = 0, { y = 0, w = 1.9, wood = 0xc98a52, metal = 0x262d44, back = true } = {}) {
    return this.at(x, y, z, ry, () => {
      for (let i = 0; i < 4; i++) this.box(w, 0.055, 0.115, wood, 0, 0.44, -0.2 + i * 0.135, FIN.matte, 0.018);
      if (back) for (let i = 0; i < 3; i++) this.put(chamfer(w, 0.115, 0.05, 0.018), wood, FIN.matte, 0, 0.66 + i * 0.145, -0.3 - i * 0.035, 0, -0.22);
      for (const s of [-1, 1]) { const px = s * (w / 2 - 0.2); this.box(0.06, 0.42, 0.06, metal, px, 0, -0.2, FIN.metal, 0.01); this.box(0.06, 0.42, 0.06, metal, px, 0, 0.2, FIN.metal, 0.01); this.box(0.06, 0.05, 0.52, metal, px, 0.4, 0, FIN.metal, 0.01); if (back) this.bar([px, 0.42, -0.24], [px, 1.05, -0.4], 0.028, metal); }
    });
  }
  table(x, z, { y = 0, color = 0xffc53d, b = 0xfff6e6, chairs = 3, seed = 1, umbrella = true } = {}) {
    return this.at(x, y, z, seed, () => {
      this.cyl(0.62, 0.62, 0.05, 0xfaf4ea, 0, 0.74, 0, FIN.gloss, 24); this.cyl(0.04, 0.04, umbrella ? 2.5 : 0.74, 0xd8dde6, 0, 0, 0, FIN.metal, 8); this.cyl(0.3, 0.34, 0.06, 0x4a5064, 0, 0, 0, FIN.metal, 18);
      if (umbrella) { const g = cached('umb', () => new THREE.ConeGeometry(1.55, 0.62, 12, 1, true)), P = g.attributes.position; void P; for (let i = 0; i < 12; i++) { const seg = cached(`umbs${i}`, () => { const a0 = i / 12 * Math.PI * 2, a1 = (i + 1) / 12 * Math.PI * 2, r = 1.55, q = new THREE.BufferGeometry(); const A = [0, 0.6, 0], B = [Math.cos(a0) * r, 0, Math.sin(a0) * r], C = [Math.cos(a1) * r, 0, Math.sin(a1) * r], D = [B[0] * 0.98, -0.16, B[2] * 0.98], E = [C[0] * 0.98, -0.16, C[2] * 0.98]; q.setAttribute('position', new THREE.Float32BufferAttribute([...A, ...C, ...B, ...A, ...B, ...C, ...B, ...C, ...D, ...C, ...E, ...D, ...B, ...D, ...C, ...C, ...D, ...E], 3)); q.computeVertexNormals(); return q; }); this.put(seg, i % 2 ? b : color, FIN.cloth, 0, 2.05, 0); } this.ball(0.06, 0xe0b04a, 0, 2.68, 0, FIN.metal); }
      for (let i = 0; i < chairs; i++) { const a = i / chairs * Math.PI * 2 + 0.4; this.at(Math.sin(a) * 0.98, 0, Math.cos(a) * 0.98, a, () => { this.cyl(0.2, 0.2, 0.05, color, 0, 0.44, 0, FIN.gloss, 16); this.put(ringGeo(0.19, 0.02, 14, Math.PI), 0x3a4158, FIN.metal, 0, 0.62, 0.15); this.box(0.3, 0.2, 0.03, color, 0, 0.6, 0.17, FIN.gloss, 0.012); for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.bar([lx * 0.13, 0.44, lz * 0.13], [lx * 0.18, 0, lz * 0.18], 0.014, 0x3a4158); }); }
      this.cyl(0.05, 0.04, 0.12, 0xffffff, 0.24, 0.79, 0.1, FIN.gloss, 10); this.cyl(0.05, 0.035, 0.18, 0xff8ab0, -0.2, 0.79, 0.16, FIN.gloss, 10); this.bar([-0.2, 0.9, 0.16], [-0.17, 1.06, 0.18], 0.008, 0x3cc8ff, FIN.gloss);
    });
  }
  vending(x, z, ry, { y = 0, color = 0xff2e88, seed = 1 } = {}) {
    return this.at(x, y, z, ry, () => {
      const R = rng(seed * 5 + 1); this.box(1.1, 2.15, 0.85, color, 0, 0.04, 0, FIN.gloss, 0.07); this.box(0.74, 1.35, 0.03, 0xeaf6ff, -0.1, 0.66, 0.43, [0.2, 0, 0.9], 0.02);
      for (let j = 0; j < 4; j++) { this.box(0.72, 0.025, 0.08, 0xc4cede, -0.1, 0.7 + j * 0.32, 0.47, FIN.metal, 0); for (let i = 0; i < 5; i++) this.cyl(0.045, 0.045, 0.17, [0xff2e88, 0x2ec4ff, 0xffc53d, 0x4fd36a, 0xb27bff, 0xff7a3c][Math.floor(R() * 6)], -0.38 + i * 0.14, 0.73 + j * 0.32, 0.48, FIN.gloss, 9); }
      this.box(0.15, 0.32, 0.03, 0x1b2036, 0.41, 1.3, 0.43, FIN.gloss, 0.01); this.box(0.1, 0.05, 0.03, 0x6affb0, 0.41, 1.5, 0.45, FIN.light, 0); this.box(0.62, 0.2, 0.04, 0x1b2036, -0.1, 0.28, 0.43, FIN.gloss, 0.02); this.box(1.0, 0.18, 0.04, 0xffffff, 0, 1.98, 0.42, [0.3, 0, 1.6], 0.01);
    });
  }
  bin(x, z, { y = 0, color = 0x2a9d8f } = {}) { return this.at(x, y, z, 0, () => { this.cyl(0.27, 0.22, 0.78, color, 0, 0.03, 0, FIN.paint, 16); this.put(ringGeo(0.27, 0.035, 18), 0x262d44, FIN.metal, 0, 0.82, 0, 0, Math.PI / 2); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; this.box(0.03, 0.66, 0.02, 0xffffff, Math.cos(a) * 0.255, 0.08, Math.sin(a) * 0.255, FIN.paint, 0, -a + Math.PI / 2); } }); }
  crate(x, y, z, s = 0.9, ry = 0, c = 0xc99a62) { return this.at(x, y, z, ry, () => { this.box(s * 0.94, s * 0.94, s * 0.94, c, 0, s * 0.03, 0, FIN.matte, 0.01); for (const a of [-1, 1]) for (const b of [-1, 1]) { this.box(s * 0.12, s, s * 0.12, 0xa87b48, a * s * 0.45, 0, b * s * 0.45, FIN.matte, 0.012); this.box(s, s * 0.12, s * 0.12, 0xa87b48, 0, a > 0 ? s * 0.88 : 0, b * s * 0.45, FIN.matte, 0.012); this.box(s * 0.12, s * 0.12, s, 0xa87b48, b * s * 0.45, a > 0 ? s * 0.88 : 0, 0, FIN.matte, 0.012); } }); }
  // round or square planter with a shrub
  planter(x, z, { y = 0, r = 0.6, h = 0.62, color = 0xe8dcc8, plant = 0xff5c8a, seed = 1, bush = true } = {}) {
    this.cyl(r, r * 0.8, h, color, x, y, z, FIN.matte, 20); this.put(ringGeo(r, 0.055, 22), color, FIN.matte, x, y + h, z, 0, Math.PI / 2); this.cyl(r * 0.92, r * 0.92, 0.04, 0x5b4030, x, y + h - 0.05, z, FIN.matte, 18);
    if (bush) this.bush(x, y + h + r * 0.45, z, r * 1.05, { seed }); this.flowers(x, y + h + 0.04, z, r * 1.5, r * 1.5, plant, seed, 10); return this;
  }

  // ------------------------------------------------------------ foliage
  bush(x, y, z, r = 0.7, { seed = 1, hue = 0, n = null } = {}) { _v.set(x, y, z).applyMatrix4(this.top); this.leaves.push({ x: _v.x, y: _v.y, z: _v.z, blobs: [[0, 0, 0, r]], seed, hue, n: n || Math.round(60 + r * 70), size: 0.34 + r * 0.16, sway: 0.03 }); this.ball(r * 0.72, hue === 1 ? 0xc85a88 : 0x2f6b34, x, y - r * 0.05, z, FIN.matte); return this; }
  tree(x, z, { y = 0, h = 5.2, r = 1.9, seed = 1, hue = 0, trunk = 0x7a5238 } = {}) {
    const R = rng(seed * 211 + 5), lean = (R() - 0.5) * 0.5, top = [x + lean, y + h * 0.62, z + (R() - 0.5) * 0.5];
    this.bar([x, y, z], [x + lean * 0.4, y + h * 0.34, z], 0.19, trunk, FIN.matte, 9); this.bar([x + lean * 0.4, y + h * 0.32, z], top, 0.14, trunk, FIN.matte, 8); this.ball(0.27, trunk, x, y + 0.05, z, FIN.matte, [1.2, 0.6, 1.2]);
    const blobs = [[0, h * 0.2, 0, r]], n = 4 + Math.floor(R() * 2);
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + R() * 0.8, d = r * (0.62 + R() * 0.25), b = [Math.cos(a) * d, h * 0.02 + R() * h * 0.14, Math.sin(a) * d, r * (0.55 + R() * 0.22)]; blobs.push(b); this.bar([x + lean * 0.7, y + h * 0.48, z], [top[0] + b[0] * 0.8, top[1] + b[1], top[2] + b[2] * 0.8], 0.06, trunk, FIN.matte, 6); }
    _v.set(top[0], top[1], top[2]).applyMatrix4(this.top); this.leaves.push({ x: _v.x, y: _v.y, z: _v.z, blobs, seed, hue, n: Math.round(150 * r), size: 0.62, sway: 0.07 });
    for (const b of blobs) this.ball(b[3] * 0.66, hue === 1 ? 0xb84a78 : hue === 2 ? 0xc4741e : 0x2c6231, top[0] + b[0], top[1] + b[1], top[2] + b[2], FIN.matte); return this;
  }
}

// ---------------------------------------------------------------- leaves
let leafTex = null;
function leafTexture() {
  if (leafTex) return leafTex;
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), R = rng(12);
  for (let i = 0; i < 46; i++) {
    const a = R() * 6.283, d = Math.sqrt(R()) * 86, px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d, l = 26 + R() * 14, g = 150 + (i / 46) * 105;
    x.save(); x.translate(px, py); x.rotate(a + (R() - 0.5) * 1.4); x.fillStyle = `rgb(${g},${g},${g})`; x.beginPath(); x.moveTo(-l * 0.6, 0); x.quadraticCurveTo(0, -l * 0.52, l * 0.7, 0); x.quadraticCurveTo(0, l * 0.52, -l * 0.6, 0); x.fill();
    x.strokeStyle = `rgba(90,90,90,.45)`; x.lineWidth = 1.6; x.beginPath(); x.moveTo(-l * 0.5, 0); x.lineTo(l * 0.55, 0); x.stroke(); x.restore();
  }
  leafTex = new THREE.CanvasTexture(c); leafTex.colorSpace = THREE.SRGBColorSpace; leafTex.anisotropy = 4; leafTex.userData.keep = true; return leafTex;
}
const HUES = [[0x3f8f3f, 0xa6d85a], [0xd8558c, 0xffc2d8], [0xd8751e, 0xffd05a], [0x2f8f7a, 0x8fe0b0]];
export function leafMaterial() {
  const m = new THREE.MeshStandardMaterial({ map: leafTexture(), alphaTest: 0.42, vertexColors: true, roughness: 0.8, side: THREE.DoubleSide, envMapIntensity: 0.5 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = shared.uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSway; uniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${LEAF_WIND}`);
    // the rounded normals must not flip on back faces, and leaves let some sun through
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * diffuseColor.rgb * 0.16;');
  };
  m.customProgramCacheKey = () => 'c2-leaf'; return m;
}
function leafMeshes(list) {
  const groups = new Map(), mat = leafMaterial();
  for (const L of list) { const k = `${Math.floor(L.x / 48)},${Math.floor(L.z / 48)}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(L); }
  const out = [], v = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), nn = new THREE.Vector3(), lo = new THREE.Color(), hi = new THREE.Color(), col = new THREE.Color();
  for (const G of groups.values()) {
    const p = [], n = [], u = [], c = [], sw = [], ix = [];
    for (const L of G) {
      const R = rng(L.seed * 53 + 11), tot = L.blobs.reduce((a, b) => a + b[3] * b[3], 0); lo.set(HUES[L.hue][0]); hi.set(HUES[L.hue][1]);
      let y0 = Infinity, y1 = -Infinity; for (const b of L.blobs) { y0 = Math.min(y0, b[1] - b[3]); y1 = Math.max(y1, b[1] + b[3]); }
      for (const b of L.blobs) for (let i = 0, m = Math.round(L.n * b[3] * b[3] / tot); i < m; i++) {
        const cy = 1 - 1.75 * (i + 0.5) / m, a = i * 2.39996 + R(), rr = Math.sqrt(1 - cy * cy); nn.set(Math.cos(a) * rr, cy, Math.sin(a) * rr);
        const rad = b[3] * (0.86 + R() * 0.2), s = L.size * (0.75 + R() * 0.55); v.set(b[0], b[1], b[2]).addScaledVector(nn, rad);
        t1.set(-nn.z, 0, nn.x); if (t1.lengthSq() < 0.01) t1.set(1, 0, 0); t1.normalize(); t2.crossVectors(nn, t1); const w = R() * 6.283, tilt = (R() - 0.5) * 1.1;
        const ax = t1.clone().multiplyScalar(Math.cos(w)).addScaledVector(t2, Math.sin(w)).addScaledVector(nn, tilt).normalize(), ay = new THREE.Vector3().crossVectors(nn, ax).addScaledVector(nn, (R() - 0.5) * 0.8).normalize(), o = p.length / 3;
        const hgt = (v.y - y0) / (y1 - y0); col.copy(lo).lerp(hi, Math.min(1, Math.max(0, hgt * 0.85 + (R() - 0.5) * 0.35))); // sunlit tops, darker undersides
        nn.addScaledVector(v.clone().sub(new THREE.Vector3(0, L.blobs[0][1], 0)).normalize(), 0.7).normalize();
        for (const [q, r] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(L.x + v.x + ax.x * q * s + ay.x * r * s, L.y + v.y + ax.y * q * s + ay.y * r * s, L.z + v.z + ax.z * q * s + ay.z * r * s); n.push(nn.x, nn.y, nn.z); u.push(q * 0.5 + 0.5, r * 0.5 + 0.5); c.push(col.r, col.g, col.b); sw.push(L.sway); }
        ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('aSway', new THREE.Float32BufferAttribute(sw, 1)); g.setIndex(ix);
    const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; m.name = 'leaves'; out.push(m);
  }
  return out;
}

// ---------------------------------------------------------------- signs
export function neonTexture(text, { w = 1024, h = 256, color = '#ff2e88', core = '#fff4fa', font = '"Unbounded"', weight = 900, size = 150, bg = null, border = true, sub = '', subColor = null, outline = false } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; let fs = size; const setF = () => { x.font = `${weight} ${fs}px ${font}, "Arial Black", sans-serif`; }; setF();
  const mw = x.measureText(text).width; if (mw > w * 0.86) { fs *= (w * 0.86) / mw; setF(); }
  const cy = sub ? h * 0.42 : h * 0.52;
  const tube = (draw, lw) => { x.strokeStyle = color; x.shadowColor = color; for (const [b, l, a] of [[h * 0.16, lw * 1.5, 0.55], [h * 0.07, lw * 1.2, 0.9]]) { x.shadowBlur = b; x.lineWidth = l; x.globalAlpha = a; draw(); } x.globalAlpha = 1; x.shadowBlur = 0; x.strokeStyle = core; x.lineWidth = lw * 0.42; draw(); };
  if (outline) { x.shadowColor = color; x.shadowBlur = h * 0.14; x.strokeStyle = color; x.lineWidth = fs * 0.15; x.strokeText(text, w / 2, cy); x.shadowBlur = 0; x.strokeStyle = core; x.lineWidth = fs * 0.075; x.strokeText(text, w / 2, cy); x.fillStyle = bg || '#12142a'; x.fillText(text, w / 2, cy); }
  else { x.shadowColor = color; x.shadowBlur = h * 0.14; x.strokeStyle = color; x.lineWidth = fs * 0.09; x.strokeText(text, w / 2, cy); x.shadowBlur = 0; x.fillStyle = core; x.fillText(text, w / 2, cy); }
  if (sub) { x.font = `700 ${h * 0.15}px "Rubik", sans-serif`; x.fillStyle = subColor || color; x.shadowColor = subColor || color; x.shadowBlur = h * 0.05; x.fillText(sub, w / 2, h * 0.82); x.shadowBlur = 0; }
  if (border) { const b = h * 0.09; tube(() => { x.beginPath(); x.roundRect(b, b, w - b * 2, h - b * 2, h * 0.22); x.stroke(); }, h * 0.03); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// a sign box on a wall: dark cabinet, glowing face. Local frame like the Arch pieces.
export function neonSign(parent, arch, text, w, h, x, y, z, ry = 0, o = {}) {
  const tex = neonTexture(text, { w: 1024, h: Math.round(1024 * h / w), bg: o.bg || '#12142a', size: 1024 * h / w * 0.56, ...o });
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }); mat.color.setScalar(o.power ?? 1.5);
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); f.position.z = 0.26; g.add(f); parent.add(g);
  if (arch) arch.at(x, y, z, ry, (a) => { a.box(w + 0.24, h + 0.24, 0.24, o.frame || 0x2a3048, 0, -h / 2 - 0.12, 0.12, FIN.metal, 0.07); });
  g.userData.mat = mat; return g;
}
// strings of bulbs / bunting between points; returns { mesh list, update }
export function festoon(parent, arch, spans, { colors = [0xffd9a0, 0xff9ec7, 0x9ee8ff, 0xc6ff9e], step = 0.8, r = 0.075, flags = false } = {}) {
  const bulbs = [];
  for (const [a, b, sag = 1.1] of spans) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), n = Math.max(3, Math.round(A.distanceTo(B) / step)); let prev = null;
    for (let i = 0; i <= n; i++) { const t = i / n, p = A.clone().lerp(B, t); p.y -= 4 * t * (1 - t) * sag; if (prev) arch.bar(prev.toArray(), p.toArray(), 0.014, 0x23283a, FIN.matte, 4); if (i && i < n) bulbs.push([p, i, Math.atan2(B.x - A.x, B.z - A.z)]); prev = p; }
  }
  if (!flags) { for (const [p, i] of bulbs) { arch.put(ballGeo(r, 8), colors[i % colors.length], [0.4, 0, 6], p.x, p.y - 0.1, p.z); arch.put(cylGeo(0.03, 0.035, 0.07, 6), 0x23283a, FIN.matte, p.x, p.y - 0.02, p.z); } return { update() {} }; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.24, 0, 0, 0.24, 0, -0.5, 0], 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute([1, 0, 0, 1, 0, 0, 1, 0, 0], 3));
  const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.85 }), bulbs.length); const o = new THREE.Object3D(); o.rotation.order = 'YXZ'; bulbs.forEach(([, i], k) => im.setColorAt(k, _c.set(colors[i % colors.length]))); parent.add(im);
  return { update(t) { bulbs.forEach(([p, i, ry], k) => { o.position.copy(p); o.rotation.set(0, ry, Math.sin(t * 2.6 + i * 0.7 + p.x) * 0.35); o.updateMatrix(); im.setMatrixAt(k, o.matrix); }); im.instanceMatrix.needsUpdate = true; } };
}

// ---------------------------------------------------------------- background city
// For an InstancedMesh of unit boxes standing on y = 0: every wall gets floors,
// bays, sills and lit rooms in the shader, sized in real metres.
export function cityMaterial({ lit = 0.35, night = 0, palette = [0xf2c9a8, 0xe89a86, 0xa9bfe8, 0xf4e6cf, 0x9fcfc4, 0xd8b4e0] } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0, envMapIntensity: 0.7 });
  const pal = palette.map((c) => new THREE.Color(c));
  m.onBeforeCompile = (s) => {
    s.uniforms.uPal = { value: pal }; s.uniforms.uCity = { value: new THREE.Vector2(lit, night) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCp; varying vec3 vCs; varying vec3 vCn; varying float vCd;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vCs = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vCd = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
      #else
      vCs = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz)); vCd = fract(sin(dot(modelMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
      #endif
      vCp = position * vCs; vCn = normal;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vCp; varying vec3 vCs; varying vec3 vCn; varying float vCd; uniform vec3 uPal[6]; uniform vec2 uCity;
      float cH(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }`)
      .replace('#include <color_fragment>', `
        int pi = int(floor(vCd * 5.99)); vec3 wallC = pi == 0 ? uPal[0] : pi == 1 ? uPal[1] : pi == 2 ? uPal[2] : pi == 3 ? uPal[3] : pi == 4 ? uPal[4] : uPal[5];
        vec3 cityE = vec3(0.0); float cityR = 0.85;
        if (vCn.y > 0.5) { vec2 e = vCs.xz * 0.5 - abs(vCp.xz); float edge = 1.0 - smoothstep(0.5, 0.56, min(e.x, e.y)); diffuseColor.rgb = mix(vec3(0.42, 0.40, 0.44), wallC * 1.05, edge); }
        else {
          bool sx = abs(vCn.x) > 0.5; float u = sx ? vCp.z : vCp.x, W = sx ? vCs.z : vCs.x, H = vCs.y, base = 4.2, st = floor(vCd * 37.0);
          float glass = step(0.72, fract(vCd * 7.31)) * step(24.0, H);
          float bays = max(2.0, floor(W / mix(2.7, 1.9, glass))), bw = W / bays, fh = mix(3.3, 3.6, glass), y = vCp.y;
          float fx = (u + W * 0.5) / bw, fy = (y - base) / fh; vec2 id = vec2(floor(fx), floor(fy)), q = vec2(fract(fx), fract(fy)) - 0.5; float aa = clamp(fwidth(fx) * 1.5, 0.004, 0.5);
          vec2 hw = mix(vec2(0.25, 0.29), vec2(0.45, 0.40), glass); float inTop = step(fy, floor((H - base - 1.2) / fh)) * step(0.0, fy);
          vec2 dd = abs(q) - hw; float w = (1.0 - smoothstep(-aa, aa, dd.x)) * (1.0 - smoothstep(-aa, aa, dd.y)) * inTop; float fr = (1.0 - smoothstep(-aa, aa, dd.x - 0.045)) * (1.0 - smoothstep(-aa, aa, dd.y - 0.035)) * inTop;
          float r = cH(id + st + (sx ? 13.0 : 0.0) + vCn.x * 5.0 + vCn.z * 3.0), on = step(1.0 - uCity.x, r);
          vec3 c = mix(wallC, wallC * 0.72, glass * 0.6); c *= 0.94 + 0.06 * step(0.5, fract(y * 1.6)); 
          c = mix(c, mix(wallC, vec3(1.0), 0.55), (fr - w) * (1.0 - glass)); c = mix(c, c * 0.5, smoothstep(0.03, 0.0, abs(q.y + hw.y + 0.055)) * step(abs(q.x), hw.x + 0.08) * inTop * (1.0 - glass));
          vec3 pane = mix(vec3(0.10, 0.15, 0.24), vec3(0.30, 0.44, 0.62), clamp(q.y + 0.5 + cH(id) * 0.3, 0.0, 1.0)); vec3 warm = mix(vec3(1.0, 0.66, 0.34), vec3(1.0, 0.86, 0.66), cH(id + 3.0)) * (0.55 + 0.6 * cH(id + 9.0)) * (0.75 + q.y * 0.5);
          c = mix(c, pane, w * (1.0 - on * 0.7)); cityE = warm * w * on * mix(0.85, 1.6, uCity.y); cityR = mix(0.85, 0.16, w);
          float corn = smoothstep(H - 0.95, H - 0.9, y); c = mix(c, mix(wallC, vec3(1.0), 0.5), corn * (0.8 + 0.2 * step(0.5, fract(u * 1.4)))); 
          if (y < base) { float bx = fract((u + W * 0.5) / 4.0) - 0.5, sh = step(abs(bx), 0.42) * step(0.5, y) * step(y, 3.0); float hue = cH(vec2(floor((u + W * 0.5) / 4.0), st)); vec3 aw = clamp(abs(fract(hue + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0) * 0.75 + 0.18; c = mix(wallC * 0.62, vec3(0.12, 0.14, 0.2), sh); cityE += vec3(1.0, 0.76, 0.5) * sh * 0.5 * step(0.35, hue); c = mix(c, mix(aw, vec3(1.0), step(0.5, fract(u * 1.6)) * 0.8), step(3.0, y) * step(y, 3.6) * step(abs(bx), 0.46)); }
          diffuseColor.rgb = c;
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = cityR;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += cityE;');
  };
  m.customProgramCacheKey = () => 'c2-city'; return m;
}
