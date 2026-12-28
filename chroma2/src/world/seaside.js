// Prism Island: everything around Prism Plaza that you can see but not walk on.
// The city blocks run out to a seawall ring, the ocean goes all the way to the
// horizon, a harbour with piers, moored boats and a breakwater sits east of the
// plaza's waterfront, buoys bob offshore, gulls circle, and Lighthouse Point
// (a rocky headland west of the plaza) carries the island's old lighthouse.
// Used at street level by the plaza and from the Clash Tower's Sky Deck.
// All coordinates are plaza coordinates (the tower view passes an offset).
import * as THREE from 'three';
import { rng } from '../util.js';
import { cityMaterial } from './arch.js';

export const WATER_Y = -3.2;
const CENTER = new THREE.Vector2(0, -62);

// Coastline, counter-clockwise from the plaza's south-east corner. The plaza's
// own south edge (z = 50) is the waterfront seawall.
export const COAST = [
  [48, 50], [58, 52], [72, 50], [96, 42], [120, 22], [138, -8], [146, -48], [144, -90], [128, -128], [100, -156],
  [62, -174], [16, -182], [-32, -178], [-76, -164], [-112, -138], [-136, -102], [-148, -60], [-146, -20], [-134, 14],
  [-116, 38], [-108, 58], [-98, 80], [-82, 94], [-64, 98], [-50, 90], [-43, 72], [-38, 58], [-34, 51], [-28, 50],
];
// Lighthouse Point: the rocky headland (land region drawn as rock, not city)
export const HEADLAND = [[-116, 38], [-108, 58], [-98, 80], [-82, 94], [-64, 98], [-50, 90], [-43, 72], [-38, 58], [-34, 51], [-48, 50], [-48, 30], [-104, 30]];
export const LIGHTHOUSE = [-84, 7, 78];
const HEAD_FROM = 19; // COAST[19..28] is the headland, COAST[28] -> COAST[0] the plaza waterfront
// the sea cave in the headland (kept clear of rocks; the plaza builds its dock)
export const CAVE = { min: [-68, 57], max: [-48, 84], roof: 3.4, mouth: [-62, -50] };
export const CREVICE = { min: [-60, 46.8], max: [-47.6, 60] };
// where plaza-side code expects things
export const PLAZA_RECT = { minX: -50, maxX: 50, minZ: -50, maxZ: 51 };

function inPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
const inRect = (x, z, r, pad = 0) => x > r.minX - pad && x < r.maxX + pad && z > r.minZ - pad && z < r.maxZ + pad;
export const onIsland = (x, z) => inPoly(x, z, COAST);
// distance from (x,z) to the coastline
export function coastDist(x, z) {
  let best = Infinity;
  for (let i = 0; i < COAST.length; i++) {
    const [ax, az] = COAST[i], [bx, bz] = COAST[(i + 1) % COAST.length];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}
export const onHeadland = (x, z) => inPoly(x, z, HEADLAND);

const std = (c, r = 0.8, m = 0.05, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...extra });
const glow = (c, k = 2.4) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });

// merge positioned geometries into one (non-indexed); keeps uv + color if present
export function mergeGeos(items, { colors = false } = {}) {
  const pos = [], nor = [], uv = [], col = [];
  const n3 = new THREE.Matrix3();
  for (const { geo, m, color } of items) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    n3.getNormalMatrix(m);
    const v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z);
      if (N) { v.fromBufferAttribute(N, i).applyMatrix3(n3).normalize(); nor.push(v.x, v.y, v.z); }
      if (U) uv.push(U.getX(i), U.getY(i)); else uv.push(0, 0);
      if (colors) { const c = color || new THREE.Color(1, 1, 1); col.push(c.r, c.g, c.b); }
    }
    if (g !== geo) g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (colors) out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

// a lumpy rock (flat shaded, displaced consistently so faces stay closed)
export function rockGeo(seed = 1, detail = 1) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const P = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i);
    const k = 1 + 0.22 * Math.sin(v.x * 3.1 + seed) * Math.sin(v.y * 2.7 + seed * 1.7) * Math.sin(v.z * 2.3 + seed * 0.7) + 0.1 * Math.sin(v.x * 7 + v.z * 5 + seed);
    v.multiplyScalar(k);
    P.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

// rock pile: list of [x, y, z, sx, sy, sz, rotY] -> one flat-shaded mesh with mossy tops
export function rockPile(list, o = {}) {
  const R = rng(o.seed || 3);
  const base = new THREE.Color(o.color ?? 0x8b7f72), moss = new THREE.Color(o.moss ?? 0x7d9a5a), dark = new THREE.Color(o.dark ?? 0x6a6058);
  const items = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (const [x, y, z, sx, sy, sz, ry = R() * 6] of list) {
    const geo = rockGeo(Math.floor(R() * 50), 1);
    // per-face colour: mossy where the face points up
    const g = geo.toNonIndexed(); geo.dispose();
    g.computeVertexNormals();
    const N = g.attributes.normal;
    const cols = [];
    const tint = base.clone().lerp(dark, R() * 0.6);
    for (let i = 0; i < N.count; i += 3) {
      const ny = (N.getY(i) + N.getY(i + 1) + N.getY(i + 2)) / 3;
      const c = ny > 0.55 && o.moss !== null ? tint.clone().lerp(moss, 0.55 + R() * 0.3) : tint.clone().multiplyScalar(0.9 + R() * 0.2);
      for (let k = 0; k < 3; k++) cols.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    e.set((R() - 0.5) * 0.3, ry, (R() - 0.5) * 0.3);
    m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e), new THREE.Vector3(sx, sy, sz));
    items.push({ geo: g, m: m.clone() });
  }
  // merge with colours
  const pos = [], nor = [], col = [];
  const n3 = new THREE.Matrix3(), v = new THREE.Vector3();
  for (const { geo, m: mm } of items) {
    n3.getNormalMatrix(mm);
    const P = geo.attributes.position, N = geo.attributes.normal, C = geo.attributes.color;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(mm); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(n3).normalize(); nor.push(v.x, v.y, v.z);
      col.push(C.getX(i), C.getY(i), C.getZ(i));
    }
    geo.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeVertexNormals(); // non-indexed -> flat
  const mesh = new THREE.Mesh(out, o.material || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: true }));
  mesh.castShadow = !!o.shadow; mesh.receiveShadow = true;
  return mesh;
}

// stylised sea: the env.js water look, but deep/shallow follows the island
export function makeSea(y = WATER_Y, color = 0x1f9fb8, o = {}) {
  const geo = new THREE.PlaneGeometry(o.size || 1700, o.size || 1700, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.06, metalness: 0.0, envMapIntensity: 1.0 });
  const uniforms = { uTime: { value: 0 }, uDeep: { value: new THREE.Color(o.deep ?? color).multiplyScalar(o.deep ? 1 : 0.32) }, uShallow: { value: new THREE.Color(o.shallow ?? 0x46d0d8) }, uCenter: { value: new THREE.Vector2(...(o.center || [CENTER.x, CENTER.y])) }, uR: { value: new THREE.Vector2(...(o.radii || [150, 520])) } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uTime; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec2 uCenter; uniform vec2 uR; varying vec3 vWPos;
float wh(vec2 p){ return sin(p.x*0.7+uTime*1.1)*0.5 + sin(p.y*1.1-uTime*0.9)*0.5 + sin((p.x+p.y)*2.3+uTime*1.9)*0.25 + sin((p.x-p.y)*3.7-uTime*2.4)*0.15; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  vec2 p = vWPos.xz;
  float e = 0.06;
  float h0 = wh(p), hx = wh(p + vec2(e, 0.0)), hz = wh(p + vec2(0.0, e));
  float fade = clamp(1.0 - length(vViewPosition) / 220.0, 0.12, 1.0);
  vec3 wn = normalize(vec3(-(hx - h0) / e * 0.07 * fade, 1.0, -(hz - h0) / e * 0.07 * fade));
  normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float d = length(vWPos.xz - uCenter);
  float f = smoothstep(uR.x, uR.y, d);
  diffuseColor.rgb = mix(uShallow, uDeep, f * 0.75 + 0.2);
}`);
  };
  mat.customProgramCacheKey = () => 'prism-sea';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = y;
  mesh.receiveShadow = true;
  mesh.userData.uniforms = uniforms;
  return mesh;
}

// lit-window facade texture for distant blocks
function windowTexture(seed, lit = 0.35, warm = true) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const x = c.getContext('2d');
  const R = rng(seed);
  x.fillStyle = '#000'; x.fillRect(0, 0, 128, 256);
  for (let j = 0; j < 16; j++) for (let i = 0; i < 8; i++) {
    if (R() > lit) continue;
    const t = R();
    x.fillStyle = warm ? (t < 0.6 ? '#ffd9a8' : t < 0.85 ? '#fff0d8' : '#ffb0d8') : (t < 0.6 ? '#bfe0ff' : '#fff8e8');
    x.globalAlpha = 0.45 + R() * 0.5;
    x.fillRect(i * 16 + 3, j * 16 + 4, 10, 9);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// a little boat (hull, cabin, mast); returns a Group with userData.bob
export function smallBoat(seed = 1, o = {}) {
  const R = rng(seed);
  const g = new THREE.Group();
  const L = o.len || 6 + R() * 4, W = L * 0.36;
  const hullC = o.hull ?? [0xf4f1ea, 0x2a9d8f, 0xe76f51, 0x264653, 0xe9c46a][Math.floor(R() * 5)];
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(W / 2, W / 2.6, L, 10, 1, false, 0, Math.PI), std(hullC, 0.6));
  hull.rotation.set(Math.PI / 2, 0, Math.PI / 2);
  hull.scale.set(1, 1, 0.55);
  hull.position.y = 0.2;
  g.add(hull);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(W * 0.92, 0.12, L * 0.92), std(0xc9a27a, 0.8));
  deck.position.y = 0.22; g.add(deck);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(W * 0.7, 1.1, L * 0.3), std(0xfaf6ee, 0.6));
  cab.position.set(0, 0.8, -L * 0.1); cab.castShadow = true; g.add(cab);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(W * 0.78, 0.1, L * 0.34), std(o.roof ?? 0x2b2f45, 0.5));
  roof.position.set(0, 1.4, -L * 0.1); g.add(roof);
  if (R() < 0.6 || o.mast) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, L * 0.6, 6), std(0xd8d0c0, 0.6));
    mast.position.set(0, 1.4 + L * 0.3, L * 0.1); g.add(mast);
  }
  g.userData.bob = R() * 6;
  return g;
}

// ---------------------------------------------------------------------------
// opts: offset [x,y,z] added to every plaza coordinate (the tower uses its own
// frame), view: 'plaza' | 'tower'. Returns { group, update(t, dt), textures, water }.
export function buildIslandSurround(parent, opts = {}) {
  const [ox, oy, oz] = opts.offset || [0, 0, 0];
  const tower = opts.view === 'tower';
  const g = new THREE.Group();
  g.name = 'island-surround';
  g.position.set(ox, oy, oz);
  parent.add(g);
  const R = rng(4242);
  const updaters = [];
  const textures = [];

  // ---- the sea
  const sea = makeSea(WATER_Y);
  g.add(sea);
  updaters.push((t) => { sea.userData.uniforms.uTime.value = t; });

  // ---- island ground (streets) inside the coast
  const shape = new THREE.Shape(COAST.map(([x, z]) => new THREE.Vector2(x, -z)));
  if (!tower) { // the plaza brings its own (terraced) ground
    const h = new THREE.Path(); h.moveTo(-47.9, 47.9); h.lineTo(47.9, 47.9); h.lineTo(47.9, -49.9); h.lineTo(-47.9, -49.9); h.closePath(); shape.holes.push(h);
  }
  const groundGeo = new THREE.ShapeGeometry(shape, 1);
  groundGeo.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(groundGeo, std(tower ? 0x4a4658 : 0xb9aea4, 0.95, 0));
  ground.position.y = -0.06;
  ground.receiveShadow = true;
  g.add(ground);
  // the headland is scrub and rock, not paving
  const headGeo = new THREE.ShapeGeometry(new THREE.Shape(HEADLAND.map(([x, z]) => new THREE.Vector2(x, -z))), 1);
  headGeo.rotateX(-Math.PI / 2);
  const head = new THREE.Mesh(headGeo, std(0x7d8a62, 1, 0));
  head.position.y = -0.03;
  head.receiveShadow = true;
  g.add(head);

  // ---- seawall ring + foam line + promenade railing posts
  {
    const pos = [], nor = [];
    const foam = [];
    const posts = [];
    const n = COAST.length;
    for (let i = 0; i < n; i++) {
      const [ax, az] = COAST[i], [bx, bz] = COAST[(i + 1) % n];
      // the headland is rock and the plaza's own waterfront is drawn separately
      if (i >= HEAD_FROM) continue;
      const len = Math.hypot(bx - ax, bz - az);
      let nx = (bz - az) / len, nz = -(bx - ax) / len;
      if (onIsland((ax + bx) / 2 + nx, (az + bz) / 2 + nz)) { nx = -nx; nz = -nz; } // outward
      const y0 = WATER_Y - 2, y1 = 0.05;
      pos.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y0, az, bx, y1, bz, ax, y1, az);
      for (let k = 0; k < 6; k++) nor.push(nx, 0, nz);
      // foam strip just outside the wall
      const fx = nx * 1.4, fz = nz * 1.4, fy = WATER_Y + 0.05;
      foam.push(ax, fy, az, bx, fy, bz, bx + fx, fy, bz + fz, ax, fy, az, bx + fx, fy, bz + fz, ax + fx, fy, az + fz);
      for (let s = 0; s < len; s += 3.2) posts.push([ax + (bx - ax) * (s / len) - nx * 0.4, az + (bz - az) * (s / len) - nz * 0.4]);
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    wg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    const wall = new THREE.Mesh(wg, std(0xcfc2ac, 0.9, 0, { side: THREE.DoubleSide }));
    wall.receiveShadow = true;
    g.add(wall);
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute(foam, 3));
    fg.computeVertexNormals();
    const foamMat = new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
    const fm = new THREE.Mesh(fg, foamMat);
    g.add(fm);
    updaters.push((t) => { foamMat.opacity = 0.35 + Math.sin(t * 1.3) * 0.15; fm.position.y = Math.sin(t * 0.9) * 0.06; });
    if (!tower) {
      const postG = new THREE.CylinderGeometry(0.06, 0.06, 1.0, 5); postG.translate(0, 0.5, 0);
      const im = new THREE.InstancedMesh(postG, std(0x2b2f45, 0.5, 0.6), posts.length);
      const m4 = new THREE.Matrix4();
      posts.forEach(([x, z], i) => im.setMatrixAt(i, m4.makeTranslation(x, 0, z)));
      g.add(im);
    }
  }

  // ---- the plaza's waterfront: seawall face below the plaza, a stone parapet
  if (!tower) {
    const face = new THREE.Mesh(new THREE.BoxGeometry(96.4, -2 - (WATER_Y - 2), 0.6), std(0xcfc2ac, 0.9, 0));
    face.position.set(0, (-2 + WATER_Y - 2) / 2, 49.75); face.receiveShadow = true; g.add(face);
    const stone = std(0xe8dcc6, 0.85, 0);
    const par = new THREE.Mesh(new THREE.BoxGeometry(56, 0.9, 0.5), stone);
    par.position.set(0, 0.45, 50.0); par.castShadow = true; par.receiveShadow = true; g.add(par);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(56, 0.14, 0.7), std(0xf6eee0, 0.7, 0));
    cap.position.set(0, 0.97, 50.0); cap.castShadow = true; g.add(cap);
    // lamp posts along the parapet
    const lampG = new THREE.CylinderGeometry(0.07, 0.1, 3.6, 8); lampG.translate(0, 1.8, 0);
    const bulbs = [];
    for (let x = -24; x <= 24; x += 12) {
      const p = new THREE.Mesh(lampG, std(0x2b2f45, 0.4, 0.6)); p.position.set(x, 0.9, 50.0); g.add(p);
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe2a8, emissiveIntensity: 3.5 }));
      b.position.set(x, 4.6, 50.0); g.add(b); bulbs.push(b);
    }
    // a life ring hung on the parapet's sea face (it's a waterfront!)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.11, 8, 18), std(0xff5a3c, 0.6));
    ring.position.set(9, 0.33, 50.38); g.add(ring);
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.115, 8, 4, Math.PI / 8), std(0xffffff, 0.6));
      s.position.copy(ring.position); s.rotation.z = (i * Math.PI) / 2 + 0.3; g.add(s);
    }
    // steps down to the water at the plaza's east end (decor only)
    for (let i = 0; i < 6; i++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.5, 0.6), std(0xd8ccb6, 0.9));
      st.position.set(42, -0.3 - i * 0.5, 50.8 + i * 0.6); st.receiveShadow = true; g.add(st);
    }
  }

  // ---- city blocks between the plaza and the seawall
  {
    const sets = [{ mat: cityMaterial({ lit: tower ? 0.5 : 0.34, night: tower ? 0.7 : 0.2 }), list: [] }];
    const roofs = [];
    const tops = [];
    const CELL = 24;
    for (let gx = -160; gx <= 160; gx += CELL) {
      for (let gz = -200; gz <= 80; gz += CELL) {
        const cx = gx + (R() - 0.5) * 4, cz = gz + (R() - 0.5) * 4;
        const w = 11 + R() * 8, d = 11 + R() * 8;
        // whole footprint on the island, off the plaza, the headland and the harbour front
        const corners = [[cx - w / 2, cz - d / 2], [cx + w / 2, cz - d / 2], [cx - w / 2, cz + d / 2], [cx + w / 2, cz + d / 2]];
        if (!corners.every(([x, z]) => onIsland(x, z) && !onHeadland(x, z))) continue;
        if (corners.some(([x, z]) => inRect(x, z, PLAZA_RECT, 3))) continue;
        if (cz > 20 && cx > 40 && cx < 110) continue; // harbour quay stays open
        const distP = Math.hypot(cx, cz + 10);
        let h = 9 + R() * (distP < 90 ? 14 : 26) + (R() < 0.07 ? 26 : 0);
        if (tower) h *= 0.85;
        // low warehouses along the shore, so the sea shows from up high
        const cd = coastDist(cx, cz);
        if (cd < 34) h = 6 + (h - 6) * Math.max(0.15, cd / 34);
        const set = sets[0]; R();
        set.list.push([cx, cz, w, h, d, (R() - 0.5) * 0.12]);
        if (R() < 0.45) roofs.push([cx + (R() - 0.5) * w * 0.4, h, cz + (R() - 0.5) * d * 0.4, R() < 0.5 ? 'tank' : 'box']);
        if (h > 30) tops.push([cx, h + 0.9, cz]);
      }
    }
    const bGeo = new THREE.BoxGeometry(1, 1, 1); bGeo.translate(0, 0.5, 0);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const set of sets) {
      const im = new THREE.InstancedMesh(bGeo, set.mat, Math.max(1, set.list.length));
      set.list.forEach(([x, z, w, h, d, r], i) => { im.setMatrixAt(i, m4.compose(p.set(x, 0, z), q.setFromAxisAngle(up, r), s.set(w, h, d))); });
      im.count = set.list.length;
      im.castShadow = false; im.receiveShadow = true;
      g.add(im);
    }
    // rooftop water tanks + plant rooms
    const tankG = new THREE.CylinderGeometry(1.4, 1.4, 2.6, 10); tankG.translate(0, 1.3, 0);
    const boxG = new THREE.BoxGeometry(4, 2, 3); boxG.translate(0, 1, 0);
    const tanks = roofs.filter((r) => r[3] === 'tank'), boxes = roofs.filter((r) => r[3] !== 'tank');
    const tim = new THREE.InstancedMesh(tankG, std(0x8a6a50, 0.8), Math.max(1, tanks.length));
    tanks.forEach(([x, y, z], i) => tim.setMatrixAt(i, m4.makeTranslation(x, y, z)));
    tim.count = tanks.length; g.add(tim);
    const bim = new THREE.InstancedMesh(boxG, std(0x9aa0ad, 0.7, 0.2), Math.max(1, boxes.length));
    boxes.forEach(([x, y, z], i) => bim.setMatrixAt(i, m4.makeTranslation(x, y, z)));
    bim.count = boxes.length; g.add(bim);
    // red beacons on the tall ones
    const beacons = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 8, 6), glow(0xff3050, 3), Math.max(1, tops.length));
    tops.forEach(([x, y, z], i) => beacons.setMatrixAt(i, m4.makeTranslation(x, y, z)));
    beacons.count = tops.length;
    g.add(beacons);
    updaters.push((t) => { beacons.visible = Math.sin(t * 2.4) > -0.2; });
  }

  // ---- the plaza itself, seen from the Sky Deck (the plaza scene has the real one)
  if (tower) {
    const tiles = new THREE.Mesh(new THREE.PlaneGeometry(96, 98).rotateX(-Math.PI / 2), std(0xe8c8a8, 0.9));
    tiles.position.set(0, 0.02, 1); g.add(tiles);
    const fountain = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 0.8, 24), std(0xe8e0d4, 0.7));
    fountain.position.set(0, 0.4, 4); g.add(fountain);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 10), glow(0xff2e88, 2));
    orb.position.set(0, 4, 4); g.add(orb);
    const blocks = [
      [[-46, -48], [-17, -30], 17, 0xffd9cc], [[17, -48], [46, -30], 15, 0xffe4c2], [[30, -26], [48, -3], 11, 0xffc8a8], [[30, -3], [48, 2], 7, 0xb8b8c8],
      [[30, 2], [48, 22], 10, 0xc9f2ea], [[-48, -26], [-30, -4], 12, 0xd6e4ff], [[-48, -4], [-30, 16], 9, 0xe8c8ff], [[-48, 22], [-28, 50], 14, 0xfff1c4], [[28, 22], [48, 50], 13, 0xffd6ea],
      [[-16, 36], [16, 46], 0.6, 0x5a6070],
    ];
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), cityMaterial({ lit: 0.5, night: 0.4 }), blocks.length), mm = new THREE.Matrix4(), col = new THREE.Color();
    blocks.forEach(([[x0, z0], [x1, z1], h, c], i) => { im.setMatrixAt(i, mm.makeScale(x1 - x0, h, z1 - z0).setPosition((x0 + x1) / 2, 0, (z0 + z1) / 2)); im.setColorAt(i, col.set(c)); });
    im.castShadow = im.receiveShadow = true; g.add(im);
  }

  // ---- harbour: quay, a long stone pier, a wooden jetty, moored boats, cranes, breakwater
  {
    const stone = std(0xd6cab4, 0.9), wood = std(0x9a7656, 0.85), dark = std(0x2b2f45, 0.5, 0.5);
    const quay = new THREE.Mesh(new THREE.BoxGeometry(46, 3.4, 10), stone);
    quay.position.set(72, -1.66, 46); quay.receiveShadow = true; g.add(quay);
    const pier = new THREE.Mesh(new THREE.BoxGeometry(6, 3.3, 46), stone);
    pier.position.set(62, -1.6, 74); pier.receiveShadow = true; g.add(pier);
    for (let z = 54; z <= 96; z += 6) for (const sx of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.6, 8), dark);
      b.position.set(62 + sx * 2.6, 0.35, z); g.add(b);
    }
    const lampG = new THREE.CylinderGeometry(0.06, 0.08, 3.2, 6); lampG.translate(0, 1.6, 0);
    for (let z = 58; z <= 94; z += 12) {
      const l = new THREE.Mesh(lampG, dark); l.position.set(64.6, 0.05, z); g.add(l);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe2a8, emissiveIntensity: 3 }));
      bulb.position.set(64.6, 3.3, z); g.add(bulb);
    }
    // wooden jetty on piles
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3, 0.25, 30), wood);
    deck.position.set(82, -0.6, 64); g.add(deck);
    for (let z = 50; z <= 78; z += 4) for (const sx of [-1, 1]) {
      const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 3.4, 6), std(0x6b4a32, 0.9));
      pl.position.set(82 + sx * 1.4, -2.2, z); g.add(pl);
    }
    // moored boats
    const boats = [];
    const spots = [[56.5, 66, 0.05], [56.5, 84, -0.04], [67.5, 60, 0.02], [67.5, 78, 0.0], [77.5, 58, 0.06], [86.5, 70, -0.05], [86.5, 56, 0.02]];
    spots.forEach(([x, z, r], i) => {
      const b = smallBoat(70 + i);
      b.position.set(x, WATER_Y, z); b.rotation.y = r;
      g.add(b); boats.push(b);
    });
    updaters.push((t) => { for (const b of boats) { const k = b.userData.bob; b.position.y = WATER_Y + Math.sin(t * 1.1 + k) * 0.08; b.rotation.z = Math.sin(t * 0.9 + k) * 0.03; b.rotation.x = Math.sin(t * 0.7 + k * 2) * 0.02; } });
    // two harbour cranes
    for (const [x, z, r] of [[90, 40, -0.6], [104, 30, -0.9]]) {
      const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = r; g.add(c);
      const col = std(0xff8a3c, 0.6, 0.3);
      for (const [lx, lz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 14, 0.5), col); leg.position.set(lx, 7, lz); c.add(leg); }
      const top = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 5), col); top.position.y = 15.5; c.add(top);
      const boom = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 26), col); boom.position.set(0, 16.5, 10); c.add(boom);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2, 2.4), std(0xf4f1ea, 0.6)); cab.position.set(0, 18, -1); c.add(cab);
    }
    // breakwater with a little harbour light at the end
    const bw = rockPile(Array.from({ length: 16 }, (_, i) => { const t = i / 15; return [104 - t * 18, WATER_Y + 0.4, 54 + t * 76, 4.5, 2.6, 4.5]; }), { seed: 9, moss: null, color: 0x9a9088 });
    g.add(bw);
    const hl = new THREE.Group(); hl.position.set(86, WATER_Y + 2.5, 132); g.add(hl);
    for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.9 - i * 0.06, 0.95 - i * 0.06, 1.6, 12), std(i % 2 ? 0xffffff : 0x3cb371, 0.6)); s.position.y = 0.8 + i * 1.6; hl.add(s); }
    const hlLamp = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), glow(0x5cff8a, 3)); hlLamp.position.y = 7; hl.add(hlLamp);
    updaters.push((t) => { hlLamp.visible = (t % 3) < 1.6; });
  }

  // ---- Lighthouse Point: rocky headland with the old lighthouse on its knoll
  {
    const list = [];
    const keep = (x, z, r) => {
      // stay out of the cave (open below the roof) and the crevice path
      const inCave = x + r > CAVE.min[0] && x - r < CAVE.max[0] && z + r > CAVE.min[1] && z - r < CAVE.max[1] + 18;
      const inCrev = x + r > CREVICE.min[0] && x - r < CREVICE.max[0] && z + r > CREVICE.min[1] && z - r < CREVICE.max[1];
      return !inCave && !inCrev;
    };
    for (let x = -112; x <= -30; x += 6.5) {
      for (let z = 30; z <= 100; z += 6.5) {
        const jx = x + (R() - 0.5) * 4, jz = z + (R() - 0.5) * 4;
        if (!onHeadland(jx, jz)) continue;
        const toKnoll = Math.hypot(jx - LIGHTHOUSE[0], jz - LIGHTHOUSE[2]);
        const edge = Math.min(...HEADLAND.map(([hx, hz]) => Math.hypot(hx - jx, hz - jz)));
        const h = Math.max(2.5, 9 - toKnoll * 0.12) * (0.75 + R() * 0.4) * Math.min(1, 0.45 + edge / 14);
        const r = 4 + R() * 2.5;
        if (!keep(jx, jz, r)) continue;
        list.push([jx, h * 0.45 - 1.5, jz, r, h, r]);
      }
    }
    // cliff skirts on the seaward edges
    for (let i = 0; i < HEADLAND.length - 3; i++) {
      const [ax, az] = HEADLAND[i], [bx, bz] = HEADLAND[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s < L; s += 5) {
        const x = ax + (bx - ax) * (s / L), z = az + (bz - az) * (s / L);
        if (!keep(x, z, 3.5)) continue;
        list.push([x, WATER_Y + 1.5, z, 4 + R() * 2, 4.5 + R() * 2.5, 4 + R() * 2]);
      }
    }
    // the cave: walls, a heavy roof, and the arch over its mouth
    const [cx0, cz0] = CAVE.min, [cx1, cz1] = CAVE.max;
    for (let z = cz0; z <= cz1 + 12; z += 4.5) { list.push([cx0 - 2.6, 0.5, z, 3.2, 5, 3.2]); list.push([cx1 + 2.6, 0.5, z, 3.2, 5, 3.2]); }
    for (let x = cx0 - 2; x <= cx1 + 2; x += 4.5) list.push([x, 0.8, cz0 - 2.4, 3, 4.2, 3]);
    for (let x = cx0 - 2; x <= cx1 + 2; x += 5) for (let z = cz0; z <= cz1 + 10; z += 5) list.push([x + (R() - 0.5) * 2, CAVE.roof + 3.6 + R(), z + (R() - 0.5) * 2, 3.8, 2.4 + R() * 1.0, 3.8]);
    // crevice walls (the path itself stays open)
    for (let x = CREVICE.min[0]; x <= CREVICE.max[0]; x += 3.4) list.push([x, 1.6, CREVICE.min[1] - 2.6, 2.4, 4.4, 2.4]);
    for (let z = CREVICE.min[1] + 4; z <= CREVICE.max[1]; z += 3.4) { list.push([CREVICE.min[0] - 2, 1.4, z, 2.4, 4.8, 2.4]); list.push([-53.2, 2.2, z + 1.5, 2.2, 5.2, 2.2]); }
    for (let x = -53; x <= -47; x += 3) list.push([x, 1.6, 52.4, 2.4, 4.2, 2.2]);
    const rocks = rockPile(list, { seed: 17 });
    g.add(rocks);
    // grassy knoll + lighthouse
    const [lx, ly, lz] = LIGHTHOUSE;
    const knoll = rockPile([[lx, ly - 4.6, lz, 10, 6, 10], [lx + 6, ly - 5.4, lz - 6, 8, 5, 8], [lx - 5, ly - 5, lz + 6, 8, 5, 8]], { seed: 23, moss: 0x86b05a });
    g.add(knoll);
    const lh = new THREE.Group(); lh.position.set(lx, ly, lz); g.add(lh);
    const white = std(0xf6f1e6, 0.6), red = std(0xd8433a, 0.55);
    for (let i = 0; i < 6; i++) {
      const r0 = 3.0 - i * 0.28, r1 = 3.0 - (i + 1) * 0.28;
      const s = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, 3.4, 18), i % 2 ? red : white);
      s.position.y = 1.7 + i * 3.4; s.castShadow = true; lh.add(s);
    }
    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.3, 18), std(0x2b2f45, 0.5, 0.6));
    gallery.position.y = 20.6; lh.add(gallery);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.2, 14), new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xffd890, emissiveIntensity: 2.4, transparent: true, opacity: 0.92 }));
    lamp.position.y = 21.9; lh.add(lamp);
    const capM = new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.8, 14), red); capM.position.y = 23.9; lh.add(capM);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), std(0x2b2f45, 0.4, 0.7)); ball.position.y = 25; lh.add(ball);
    // keeper's cottage
    const cot = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 4), white); cot.position.set(6.5, 1.5 - 1.2, 2); cot.rotation.y = 0.3; lh.add(cot);
    const cotRoof = new THREE.Mesh(new THREE.ConeGeometry(4, 2, 4), red); cotRoof.position.set(6.5, 3.3 - 1.2, 2); cotRoof.rotation.y = 0.3 + Math.PI / 4; lh.add(cotRoof);
    // sweeping beam
    const beamGeo = new THREE.ConeGeometry(3.2, 60, 16, 1, true); beamGeo.translate(0, -30, 0); beamGeo.rotateZ(Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0.13, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const beam = new THREE.Group(); beam.position.y = 21.9; lh.add(beam);
    const b1 = new THREE.Mesh(beamGeo, beamMat); beam.add(b1);
    const b2 = new THREE.Mesh(beamGeo, beamMat); b2.rotation.y = Math.PI; beam.add(b2);
    updaters.push((t) => { beam.rotation.y = t * 0.45; });
  }

  // ---- buoys offshore
  {
    const buoys = [];
    const spots = [[18, 96, 'r'], [-12, 118, 'g'], [44, 128, 'r'], [118, 92, 'g'], [-30, 150, 'r'], [150, 40, 'g'], [-170, 60, 'r'], [170, -70, 'g']];
    for (const [x, z, k] of spots) {
      const b = new THREE.Group(); b.position.set(x, WATER_Y, z); g.add(b);
      const c = k === 'r' ? 0xe63c3c : 0x2fb35a;
      const body = new THREE.Mesh(k === 'r' ? new THREE.CylinderGeometry(0.7, 0.9, 1.8, 10) : new THREE.ConeGeometry(0.9, 2.0, 10), std(c, 0.6));
      body.position.y = 0.6; b.add(body);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.3, 10), std(0xffffff, 0.6)); band.position.y = 0.1; b.add(band);
      const lt = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), glow(c, 3)); lt.position.y = 1.9; b.add(lt);
      b.userData.k = R() * 6; b.userData.lt = lt;
      buoys.push(b);
    }
    updaters.push((t) => { for (const b of buoys) { const k = b.userData.k; b.position.y = WATER_Y + Math.sin(t * 1.3 + k) * 0.18; b.rotation.z = Math.sin(t * 1.1 + k) * 0.08; b.userData.lt.visible = ((t + k) % 2.5) < 1.2; } });
  }

  // ---- a ferry crossing far out + distant islands on the horizon
  {
    const ferry = smallBoat(5, { len: 22, hull: 0xffffff, roof: 0x1e6bff, mast: true });
    ferry.scale.setScalar(1.4);
    g.add(ferry);
    updaters.push((t) => { const a = t * 0.012; ferry.position.set(Math.cos(a) * 330, WATER_Y, Math.sin(a) * 260 - 40); ferry.rotation.y = -a; });
    const haze = std(0x8f97a8, 1, 0, { fog: true });
    for (const [x, z, s, h] of [[520, -380, 90, 22], [-610, -260, 120, 30], [380, 560, 70, 16], [-560, 520, 110, 26]]) {
      const isl = rockPile([[x, WATER_Y - 4, z, s, h, s * 0.6], [x + s * 0.7, WATER_Y - 4, z + 10, s * 0.6, h * 0.7, s * 0.4]], { seed: Math.abs(x), moss: null, color: 0x8f97a8, material: haze });
      g.add(isl);
    }
  }

  // ---- gulls circling over the waterfront and the harbour
  {
    const N = 14;
    const birdGeo = new THREE.BufferGeometry();
    birdGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.25, -0.9, 0.1, -0.1, 0, 0, -0.2, 0, 0, 0.25, 0, 0, -0.2, 0.9, 0.1, -0.1], 3));
    birdGeo.computeVertexNormals();
    const gulls = new THREE.InstancedMesh(birdGeo, new THREE.MeshBasicMaterial({ color: 0xf6f4f0, side: THREE.DoubleSide }), N);
    gulls.frustumCulled = false;
    g.add(gulls);
    const birds = Array.from({ length: N }, (_, i) => ({ c: i < 8 ? [10 + R() * 50, 70 + R() * 30] : [60 + R() * 40, 40 + R() * 60], r: 14 + R() * 26, y: 14 + R() * 16, w: (0.18 + R() * 0.2) * (R() < 0.5 ? 1 : -1), a: R() * 6, f: 6 + R() * 4 }));
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    updaters.push((t) => {
      birds.forEach((b, i) => {
        const a = b.a + t * b.w;
        p.set(b.c[0] + Math.cos(a) * b.r, b.y + Math.sin(t * 0.5 + i) * 1.5, b.c[1] + Math.sin(a) * b.r);
        const flap = Math.sin(t * b.f + i);
        e.set(0, -a + (b.w > 0 ? 0 : Math.PI), Math.sign(b.w) * 0.35);
        q.setFromEuler(e);
        sc.set(1.4, 1 + flap * 0.9, 1.4);
        gulls.setMatrixAt(i, m4.compose(p, q, sc));
      });
      gulls.instanceMatrix.needsUpdate = true;
    });
  }

  return {
    group: g, water: sea, textures,
    update(t, dt) { for (const u of updaters) u(t, dt); },
    dispose() { for (const t of textures) t.dispose(); },
  };
}
