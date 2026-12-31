// The valley: river, roads, terrain, trees, grass, and what blocks your feet.
import * as THREE from 'three';
import { RNG, clamp, lerp, smooth, fbm, hash2, noise2, dist } from './util.js';
import { Grid, cv, texture, TEX, tone } from './pixel.js';
import { shared, bendMat, RAMP, Batch } from './gfx.js';

// The land. Every place is its own map, a long way from every other place:
// each homestead, the town, the timber, and the land office you see only once.
export let W = 140, H = 100, GW = 280, GH = 200, PLACE = null;
export const CELL = 0.5;
export const B_LAND = 1, B_BUILT = 2, B_TREE = 4, B_SMALL = 8;

// A homestead: a big square of open plain. House, outhouse, well and cellar on
// one side, the barn between, the field on the other. Two of the four are mirrored.
const PW = 140, PH = 100;
function homestead(o) {
  const X = (x) => (o.flip ? PW - x : x), P = (x, z) => [X(x), z], Q = (a, b, c, d) => (o.flip ? [PW - c, b, PW - a, d] : [a, b, c, d]), L = (l) => l.map(([x, z]) => P(x, z)), side = o.flip ? -1 : 1;
  return { ...o, kind: 'plot', w: PW, h: PH, side, rect: Q(17, 13, 123, 85), field: Q(80, 29, 113, 63), fgate: P(80, 46),
    house: P(43, 36), outhouse: P(28.5, 29), cellar: P(55.5, 33.2), well: P(53, 46), barn: P(68, 34), pile: P(34.6, 37.5), tub: P(35, 44.5), line: P(29, 41), trough: P(73.6, 40), heap: P(75, 32),
    roads: [L([[-50, 51], [4, 51], [18, 50], [32, 46.5], [43, 45], [56, 47.5], [66, 44], [80, 46]]), L([[60, 46], [61, 36], [60.5, 24], [59, 12], [58, -50]]), L([[47, 46], [40, 56], [26, 65], [6, 69], [-50, 72]])],
    signs: { store: { at: P(14.5, 47.4), zone: Q(0, 43, 7.4, 58), out: P(5.6, 51), in: P(22, 49.3), arrow: o.flip ? '>' : '<' }, timber: { at: P(62.4, 14.6), zone: Q(52, 0, 66, 5.6), out: P(59, 4.4), in: P(60.6, 21), arrow: '^' }, folk: { at: P(15, 63.6), zone: Q(0, 61, 7.4, 78), out: P(5.8, 69), in: P(24, 65.6), arrow: o.flip ? '>' : '<' } },
    river: o.river ? L(o.river) : null };
}
export const PLOTS = [
  homestead({ id: 'cottonwood', name: 'Cottonwood Bend', camera: 0.3, river: [[138, -60], [133, -10], [130, 20], [134, 48], [129, 78], [134, 110], [131, 160]], miles: 11,
    blurb: 'Black soil where the river turns, and a line of cottonwoods to tell you so. Nothing else taller than the grass.', soil: 5, timber: 2, water: 5, perk: 'Crops here often give one extra.' }),
  homestead({ id: 'lark', name: 'Lark Meadow', flip: 1, camera: -0.3, river: null, miles: 7,
    blurb: 'Grass, flowers, and sky in every direction. The well is good. The wind is better company than you’d think.', soil: 3, timber: 1, water: 2, perk: 'More flowers, more butterflies, more callers.' }),
  homestead({ id: 'pine', name: 'Pine Shoulder', camera: 0.4, river: [[86, -60], [100, -12], [122, 2], [152, 8], [220, 14]], miles: 16,
    blurb: 'High bench land with a dark comb of pines along the north. Snow comes early and the view comes free.', soil: 2, timber: 4, water: 3, perk: 'Timber grows back fast and yields more.' }),
  homestead({ id: 'willow', name: 'Willow Ford', flip: 1, camera: -0.35, river: [[-60, 97], [0, 95], [34, 97.5], [70, 94], [104, 97], [140, 94.5], [200, 97]], miles: 13,
    blurb: 'Low ground, fat trout, and a ford the deer still use at dusk. Wet boots nine months in twelve.', soil: 4, timber: 2, water: 5, perk: 'The fish bite readily.' }),
];
export const TOWN = { id: 'town', name: 'Meadowlark', kind: 'town', w: 132, h: 100, rect: [28, 26, 96, 80], store: [41, 39], board: [49, 46], green: [62, 60], camp: [62, 62], roads: [[[-50, 50], [10, 50], [30, 50.4], [50, 50.5], [74, 50], [108, 50], [190, 50]], [[41, 50], [41, 44]], [[62, 50], [62, 60]]], signs: { home: { at: [14.5, 46.6], zone: [0, 42, 7.4, 58], out: [6, 50], in: [25, 50.2], arrow: '<' } }, river: null };
export const TIMBER = { id: 'timber', name: 'The Timber', kind: 'timber', w: 120, h: 92, roads: [[[-50, 60], [8, 60], [26, 58], [42, 52], [56, 49]]], signs: { home: { at: [15, 56.4], zone: [0, 52, 7.4, 68], out: [6, 60], in: [27, 57.6], arrow: '<' } }, river: [[118, -60], [92, -6], [82, 18], [88, 42], [78, 64], [84, 96], [78, 150]], glade: [44, 50] };
export const OFFICE = { id: 'office', name: 'The Land Office', kind: 'office', w: 96, h: 74, rect: [20, 20, 76, 60], office: [48, 32], roads: [[[-50, 45], [48, 45], [146, 45]], [[48, 45], [48, 36]]], signs: {}, river: null };
export const PLACES = Object.fromEntries([...PLOTS, TOWN, TIMBER, OFFICE].map((p) => [p.id, p]));
export let BRIDGES = [];
export const WATER_Y = -0.62;

function spline(pts, step = 1) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const n = Math.max(2, Math.ceil(dist(...p1, ...p2) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((a) => 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const M = 64; // the land runs on past the map edge
function field(lines, maxD, w, h) {
  if (!lines.length) return () => maxD; const FWD = w + M * 2, FHD = h + M * 2, f = new Float32Array(FWD * FHD).fill(maxD);
  for (const L of lines) for (let i = 0; i < L.length - 1; i++) {
    const a = L[i], b = L[i + 1];
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - maxD) + M), x1 = Math.min(FWD - 1, Math.ceil(Math.max(a[0], b[0]) + maxD) + M);
    const z0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - maxD) + M), z1 = Math.min(FHD - 1, Math.ceil(Math.max(a[1], b[1]) + maxD) + M);
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const d = segD(x - M, z - M, a, b), k = z * FWD + x; if (d < f[k]) f[k] = d; }
  }
  return (x, z) => {
    x = clamp(x + M, 0, FWD - 1.01); z = clamp(z + M, 0, FHD - 1.01);
    const xi = x | 0, zi = z | 0, u = x - xi, v = z - zi, k = zi * FWD + xi;
    return lerp(lerp(f[k], f[k + 1], u), lerp(f[k + FWD], f[k + FWD + 1], u), v);
  };
}
export let riverLine = [], roadLines = [], riverD = () => 16, roadD = () => 8;
const ready = new Map(); // the lie of each place, worked out once
export function usePlace(id) {
  const p = PLACES[id]; PLACE = p; W = p.w; H = p.h; GW = W / CELL; GH = H / CELL; let k = ready.get(id);
  if (!k) { const rl = p.river ? spline(p.river, 1.5) : [], ro = p.roads.map((r) => spline(r, 1.5)); k = { rl, ro, rd: field(rl.length ? [rl] : [], 16, W, H), pd: field(ro, 8, W, H) }; ready.set(id, k); }
  riverLine = k.rl; roadLines = k.ro; riverD = k.rd; roadD = k.pd; return p;
}
const rectOut = (x, z, r) => Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - z, 0, z - r[3]));
function height(x, z) {
  const P = PLACE, rd = riverD(x, z), pd = roadD(x, z), wild = P.kind === 'timber'; const flat = P.rect ? smooth(0, 14, rectOut(x, z, P.rect)) : 1;
  let h = (fbm(x / 24, z / 24, 3) - 0.42) * (wild ? 3 : 1.7) * flat;
  h *= lerp(0.35, 1, smooth(1, 6, pd));
  const out = Math.hypot(Math.max(6 - x, 0, x - (W - 6)), Math.max(3 - z, 0, z - (H - 5))); // open country: long low swells, never a wall of hills
  h += (smooth(0, 40, out) * (wild ? 8 : 0.8) + smooth(20, 64, out) * (wild ? 9 : 1.5)) * (0.4 + noise2(x / 21, z / 21, 8) * 1.1) * smooth(5, 16, rd) * smooth(1, 9, pd);
  return lerp(-1.75, Math.max(h, lerp(-0.05, -0.3, smooth(9, 5, rd))), smooth(2.6, 6.4, rd));
}

export class World {
  constructor(scene) {
    this.scene = scene; this.block = new Uint8Array(GW * GH);
    this.tiles = new Uint8Array(W * H); // 0 grass, 1 tilled, 2 watered, 3 built over
    this.hgt = new Float32Array((W + 1) * (H + 1));
    for (let z = 0; z <= H; z++) for (let x = 0; x <= W; x++) this.hgt[z * (W + 1) + x] = height(x, z);
    this.buildGround(); this.buildWater(); this.buildBridges(); this.markLand();
    this.buildTrees(); this.buildGrass();
  }
  groundY(x, z) {
    for (const b of BRIDGES) if (Math.abs(x - b.x) < b.w / 2 + 0.2 && Math.abs(z - b.z) < b.l / 2) return b.y + 0.42 * (1 - ((z - b.z) / (b.l / 2)) ** 2);
    if (x < 0 || z < 0 || x >= W || z >= H) return height(x, z);
    const xi = x | 0, zi = z | 0, u = x - xi, v = z - zi, k = zi * (W + 1) + xi, h = this.hgt;
    return lerp(lerp(h[k], h[k + 1], u), lerp(h[k + W + 1], h[k + W + 2], u), v);
  }
  // ---- ground ----
  buildGround() {
    const cw = W * 4, ch = H * 4, ctl = new Uint8Array(cw * ch * 4), P = PLACE, worn = wornGround(P);
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
      const x = (i + 0.5) / 4, z = (j + 0.5) / 4, k = (j * cw + i) * 4;
      const pd = roadD(x, z), rd = riverD(x, z);
      let p = 1 - smooth(0.9, 2.3, pd + (noise2(x / 2, z / 2, 21) - 0.5) * 1.1);
      for (const [cx, cz, rx, rz, amt] of worn) p = Math.max(p, amt * (1 - smooth(0.45, 1, Math.hypot((x - cx) / rx, (z - cz) / rz) + (noise2(x / 1.6, z / 1.6, 31) - 0.5) * 0.3)));
      const fl = P.field && rectOut(x, z, P.field) < 0.1 ? 0.55 : 1;
      ctl[k] = p * 255; ctl[k + 1] = (1 - smooth(4.6, 7.4, rd + (noise2(x / 1.7, z / 1.7, 5) - 0.5) * 2)) * 255;
      ctl[k + 2] = fbm(x / 9, z / 9, 40) * 255 * fl; ctl[k + 3] = 255;
    }
    this.ctl = new THREE.DataTexture(ctl, cw, ch); this.ctl.magFilter = this.ctl.minFilter = THREE.LinearFilter; this.ctl.needsUpdate = true;
    this.tileData = new Uint8Array(W * H * 4);
    this.tileTex = new THREE.DataTexture(this.tileData, W, H); this.tileTex.magFilter = this.tileTex.minFilter = THREE.NearestFilter; this.tileTex.needsUpdate = true;
    const m = bendMat(new THREE.MeshLambertMaterial(), (s) => {
      Object.assign(s.uniforms, { uCtl: { value: this.ctl }, uTile: { value: this.tileTex }, uGr: { value: TEX.ground }, uDi: { value: TEX.dirt }, uGrass: shared.uGrass, uDirt: shared.uDirt, uSnow: shared.uSnow, uSz: { value: new THREE.Vector2(W, H) } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform sampler2D uCtl, uTile, uGr, uDi; uniform vec3 uGrass[4], uDirt[4]; uniform float uSnow; uniform vec2 uSz;\n${RAMP}`)
        .replace('#include <map_fragment>', `
          vec2 wp = (floor(vW.xz * 16.0) + 0.5) / 16.0; vec2 sz = uSz;
          vec4 ct = texture2D(uCtl, wp / sz); float g1 = texture2D(uGr, wp / 8.0).r, dn = texture2D(uDi, wp / 8.0).r, big = texture2D(uGr, wp / 61.0 + 0.3).r;
          float tn = g1 + (ct.b - 0.5) * 0.75 + (big - 0.45) * 0.35;
          vec3 col = ramp4(uGrass, tn);
          float pth = ct.r + (dn - 0.5) * 0.4;
          if (pth > 0.5) col = ramp4(uDirt, dn + 0.08); else if (pth > 0.4) col = mix(col, uDirt[0], 0.45);
          float bk = ct.g + (dn - 0.5) * 0.3;
          vec3 sand[4]; sand[0] = vec3(0.21,0.14,0.08); sand[1] = vec3(0.36,0.26,0.15); sand[2] = vec3(0.5,0.38,0.23); sand[3] = vec3(0.62,0.5,0.33);
          for (int i = 0; i < 4; i++) sand[i] = mix(sand[i], vec3(0.75,0.8,0.86), uSnow * 0.6);
          if (bk > 0.52 || vW.y < -0.34) col = ramp4(sand, dn + (vW.y + 0.55) * 0.9); else if (bk > 0.42) col = mix(col, uGrass[0], 0.55);
          vec2 tuv = wp / sz; vec4 tl = texture2D(uTile, tuv);
          if (tl.r > 0.1 && wp.x > 0.0 && wp.y > 0.0 && wp.x < sz.x && wp.y < sz.y) {
            vec2 f = fract(wp); vec2 e = 1.0 / sz;
            bool L = texture2D(uTile, tuv - vec2(e.x, 0.)).r > 0.1, Rr = texture2D(uTile, tuv + vec2(e.x, 0.)).r > 0.1, U = texture2D(uTile, tuv - vec2(0., e.y)).r > 0.1, D = texture2D(uTile, tuv + vec2(0., e.y)).r > 0.1;
            float ed = min(min(L ? 1.0 : f.x, Rr ? 1.0 : 1.0 - f.x), min(U ? 1.0 : f.y, D ? 1.0 : 1.0 - f.y)) - (dn - 0.4) * 0.12;
            if (ed > 0.05) {
              float row = fract(f.y * 3.0 + 0.1); bool wet = tl.r > 0.7;
              vec3 s0 = vec3(0.105,0.058,0.036), s1 = vec3(0.17,0.098,0.058), s2 = vec3(0.26,0.155,0.09);
              vec3 so = row < 0.34 ? s0 : row < 0.7 ? s1 : s2; if (dn > 0.8) so *= 1.25; if (wet) so *= vec3(0.5, 0.5, 0.62);
              if (ed < 0.12) so = s0; col = mix(so, vec3(0.8,0.85,0.9), uSnow * (row > 0.7 ? 0.6 : 0.25));
            }
          }
          diffuseColor.rgb = col;`);
    }, 'ground');
    const chunk = 32;
    const g = new THREE.Group();
    const X0 = -M, X1 = W + M, Z0 = -M, Z1 = H + M;
    for (let cz = Z0; cz < Z1; cz += chunk) for (let cx = X0; cx < X1; cx += chunk) {
      const near = (x, z) => x + chunk > -2 && x < W + 2 && z + chunk > -2 && z < H + 2, inner = near(cx, cz), st = inner ? 1 : 4;
      const outL = inner && !near(cx - chunk, cz), outR = inner && !near(cx + chunk, cz), outU = inner && !near(cx, cz - chunk), outD = inner && !near(cx, cz + chunk), four = (v) => Math.floor(v / 4) * 4;
      // where fine ground meets coarse, follow the coarse edge exactly, or the sky shows through the join
      const gh = (x, z, i, j) => { if ((outL && i === 0 || outR && x === cx + chunk) && z % 4) { const a = four(z); return lerp(height(x, a), height(x, a + 4), (z - a) / 4); } if ((outU && j === 0 || outD && z === cz + chunk) && x % 4) { const a = four(x); return lerp(height(a, z), height(a + 4, z), (x - a) / 4); } return height(x, z); };
      const nx = Math.min(chunk, X1 - cx) / st, nz = Math.min(chunk, Z1 - cz) / st;
      const pos = [], nor = [], idx = [];
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
        const x = cx + i * st, z = cz + j * st; pos.push(x, gh(x, z, i, j), z);
        const e = 0.6, dx = height(x + e, z) - height(x - e, z), dz = height(x, z + e) - height(x, z - e), l = Math.hypot(dx, 2 * e, dz); nor.push(-dx / l, (2 * e) / l, -dz / l);
      }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setIndex(idx);
      geo.computeBoundingSphere(); geo.boundingSphere.radius += 6;
      const mesh = new THREE.Mesh(geo, m); mesh.receiveShadow = true; g.add(mesh);
    }
    this.scene.add(g);
  }
  setTile(x, z, v) { const k = z * W + x; this.tiles[k] = v; this.tileData[k * 4] = v === 1 ? 128 : v === 2 ? 255 : 0; this.tileTex.needsUpdate = true; if (v) this.clearGrass(x, z, x + 1, z + 1); }
  tile(x, z) { return x < 0 || z < 0 || x >= W || z >= H ? 3 : this.tiles[z * W + x]; }
  // ---- river ----
  buildWater() {
    this.waterSky = { value: new THREE.Color('#9cccde') }; if (!riverLine.length) return;
    const pos = [], uv = [], nor = [], idx = []; let s = 0; const hw = 6.6, L = riverLine;
    for (let i = 0; i < L.length; i++) {
      const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)]; let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      if (i) s += dist(...L[i], ...L[i - 1]);
      for (const k of [-1, 0, 1]) { pos.push(L[i][0] - dz * hw * k, WATER_Y, L[i][1] + dx * hw * k); uv.push(k * hw, s); nor.push(0, 1, 0); }
      if (i) for (const k of [0, 1]) { const q = i * 3 + k; idx.push(q - 3, q, q - 2, q - 2, q, q + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
    const m = bendMat(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), (sh) => {
      Object.assign(sh.uniforms, { uTime: shared.uTime, uGr: { value: TEX.ground }, uSkyc: this.waterSky, uSnow: shared.uSnow });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vR; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vR = uv; vW = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vR; varying vec3 vW; uniform sampler2D uGr; uniform float uTime, uSnow; uniform vec3 uSkyc;')
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <map_fragment>', `
          vec2 r = floor(vR * 12.0) / 12.0; float a = abs(r.x);
          float n = texture2D(uGr, vec2(r.x * 0.09, r.y * 0.035 - uTime * 0.045)).r, n2_ = texture2D(uGr, vec2(r.x * 0.05 + 0.4, r.y * 0.022 - uTime * 0.07)).r;
          float dp = a + (n - 0.45) * 1.5;
          vec3 c = dp > 4.5 ? vec3(0.16,0.34,0.33) : dp > 3.4 ? vec3(0.085,0.25,0.28) : dp > 2.0 ? vec3(0.05,0.18,0.245) : vec3(0.032,0.135,0.21);
          c = mix(c, uSkyc, 0.2 + 0.16 * step(0.55, n2_));
          float foam = step(4.55 + sin(r.y * 0.9 + uTime * 1.3) * 0.16 + sin(r.y * 2.7 - uTime) * 0.1, a) * step(a, 4.95 + sin(r.y * 0.9 + uTime * 1.3) * 0.16);
          c = mix(c, vec3(0.62,0.76,0.78), foam * 0.75);
          float gl = step(0.64, n) * step(0.58, n2_); c += uSkyc * gl * 0.5;
          float ice = uSnow * step(3.4 - n * 1.6, a); c = mix(c, vec3(0.6,0.72,0.8), ice * 0.9);
          diffuseColor.rgb = c;`);
    }, 'water');
    this.water = new THREE.Mesh(g, m); this.water.receiveShadow = true; this.water.frustumCulled = false; this.scene.add(this.water);
  }
  buildBridges() { this.bridgeGroups = []; }
  // ---- walkability ----
  cell(x, z) { const i = (x / CELL) | 0, j = (z / CELL) | 0; return i < 0 || j < 0 || i >= GW || j >= GH ? -1 : j * GW + i; }
  blockedAt(x, z) { const c = this.cell(x, z); return c < 0 || this.block[c] !== 0; }
  mark(x0, z0, x1, z1, bit, on = true) {
    for (let j = Math.max(0, Math.floor(z0 / CELL + 0.001)); j < Math.min(GH, Math.ceil(z1 / CELL - 0.001)); j++) for (let i = Math.max(0, Math.floor(x0 / CELL + 0.001)); i < Math.min(GW, Math.ceil(x1 / CELL - 0.001)); i++) { if (on) this.block[j * GW + i] |= bit; else this.block[j * GW + i] &= ~bit; }
  }
  free(x0, z0, x1, z1) { for (let j = Math.floor(z0 / CELL); j < z1 / CELL; j++) for (let i = Math.floor(x0 / CELL); i < x1 / CELL; i++) if (i < 0 || j < 0 || i >= GW || j >= GH || this.block[j * GW + i]) return false; return true; }
  markLand() {
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL;
      let bad = x < 5 || z < 3 || x > W - 5 || z > H - 4 || riverD(x, z) < 4.9;
      for (const b of BRIDGES) { const ix = Math.abs(x - b.x), iz = Math.abs(z - b.z); if (iz < b.l / 2 && ix < b.w / 2 - 0.35) bad = false; else if (iz < b.l / 2 - 1 && ix < b.w / 2 + 0.6) bad = true; }
      if (bad) this.block[j * GW + i] |= B_LAND;
    }
  }
  // ---- trees ----
  buildTrees() {
    const P = PLACE, rng = new RNG('trees-' + P.id); this.trees = []; const keep = P.kind === 'plot' ? [[...P.house, 11], [...P.barn, 9], [...P.outhouse, 5], [...P.well, 5], [...P.cellar, 6], [...P.line, 5], ...Object.values(P.signs).map((s) => [...s.at, 6])] : P.kind === 'office' ? [[...P.office, 15]] : P.glade ? [[...P.glade, 9], [...P.signs.home.at, 5]] : [];
    for (let z = -46; z < H + 40; z += 3.1) for (let x = -50; x < W + 50; x += 3.1) {
      const px = x + rng.range(-1.3, 1.3), pz = z + rng.range(-1.3, 1.3), roll = rng.next(), s = rng.range(0.85, 1.25), seed = rng.next();
      const rd = riverD(px, pz), pd = roadD(px, pz); if (rd < 6.4 || pd < 3.2) continue;
      const edge = Math.max(6 - px, px - (W - 7), 4 - pz, pz - (H - 6)), grove = fbm(px / 15, pz / 15, 9); let den, pine = noise2(px / 30, pz / 30, 77) * 0.5;
      if (P.kind === 'timber') { den = edge > 34 ? 0.25 : edge > 0 ? 0.7 : Math.pow(grove, 1.6) * 1.15; pine += 0.36 - (rd < 12 ? 0.3 : 0); }
      else {
        den = grove > 0.7 && edge > 16 ? 0.08 : 0.004; if (rd < 11) den = 0.3; if (edge > 26) den *= 0.6; if (P.rect && rectOut(px, pz, P.rect) < 0.5) den = P.kind === 'plot' ? (rd < 11 ? 0.26 : 0.006) : 0; if (rd > 11 && pd < 12) den = 0; // the plain is a plain
        if (P.id === 'pine' && pz < 9 + noise2(px / 9, 3, 5) * 5) { den = 0.5; pine = 0.9; } if (P.field && rectOut(px, pz, P.field) < 3) den = 0; if (P.kind === 'town' && pz > 82 && edge < 0) den = 0.02;
      }
      if (roll > den || keep.some(([a, b, r]) => (px - a) ** 2 + (pz - b) ** 2 < r * r)) continue;
      const type = pine > 0.62 ? 'pine' : seed < (rd < 11 ? 0.12 : 0.26) ? 'aspen' : 'oak';
      const t = { x: px, z: pz, type, s: s * (type === 'pine' ? 1.1 : rd < 11 ? 1.18 : 1), tone: seed, hp: 5, down: 0, wild: edge <= 0, i: 0, y: height(px, pz) - 0.08 };
      this.trees.push(t); if (edge < 4) this.markTree(t, true);
    }
    const leafTex = this.leafTexture(); this.kinds = {};
    const mk = { oak: this.oakShape(), aspen: this.aspenShape(), pine: this.pineShape() };
    for (const k in mk) {
      const list = this.trees.filter((t) => t.type === k), n = list.length; list.forEach((t, i) => (t.i = i));
      const { quads, trunk } = mk[k];
      const g = new THREE.InstancedBufferGeometry(), P = [], U = [], C = [], N = [], NN = [], I = [];
      quads.forEach((q, i) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(a * q.r, b * q.r, 0); U.push((q.v + (a + 1) / 2) / 3, (b + 1) / 2); C.push(q.x, q.y, q.z); N.push(q.nx, q.ny, q.nz); NN.push(0, 1, 0); } I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
      const F = (a, s) => new THREE.Float32BufferAttribute(a, s);
      g.setAttribute('position', F(P, 3)); g.setAttribute('uv', F(U, 2)); g.setAttribute('aC', F(C, 3)); g.setAttribute('aN', F(N, 3)); g.setAttribute('normal', F(NN, 3)); g.setIndex(I);
      const ip = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), it = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); ip.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('iP', ip); g.setAttribute('iT', it); g.instanceCount = n;
      const amt = { value: 1 };
      const patch = (depth) => (s) => {
        s.uniforms.uTime = shared.uTime; s.uniforms.uWind = shared.uWind; s.uniforms.uAmt = amt; s.uniforms.uSun = shared.uSun; s.uniforms.uSnow = shared.uSnow; s.uniforms.uFade = shared.uFade;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aC, aN; attribute vec4 iP; attribute float iT; uniform float uTime, uWind, uAmt, uFade; varying vec3 vN2; varying float vT;')
          .replace('#include <begin_vertex>', `
            vec3 r_ = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u_ = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
            float ph = iT * 40.0 + aC.x * 2.0 + aC.y; vec3 c_ = aC * iP.w + iP.xyz + vec3(sin(uTime * 1.3 + ph), sin(uTime * 1.7 + ph) * 0.5, 0.0) * 0.05 * uWind * aC.y;
            float k_ = uAmt * iP.w * smoothstep(uFade * 0.5, uFade * 0.72, distance(cameraPosition, iP.xyz + vec3(0.0, 3.0, 0.0))); vec3 transformed = c_ + (r_ * position.x + u_ * position.y) * k_; vN2 = aN; vT = iT;`);
        if (!depth) s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vN2; varying float vT; uniform vec3 uRamp[4]; uniform vec3 uSun; uniform float uSnow;\n${RAMP}`)
          .replace('#include <map_fragment>', `vec4 tx_ = texture2D(map, vMapUv); diffuseColor.a = tx_.a; float sh_ = dot(normalize(vN2), normalize(uSun + vec3(-0.25, 0.35, 0.0))) * 0.5 + 0.5;
            diffuseColor.rgb = ramp4(uRamp, tx_.r * 0.42 + sh_ * 0.66 - 0.16 + (vT - 0.5) * 0.16);`)
          .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
        if (!depth) s.uniforms.uRamp = k === 'pine' ? shared.uPine : shared.uLeaf;
      };
      const m = bendMat(new THREE.MeshLambertMaterial({ map: leafTex, alphaTest: 0.5, side: THREE.DoubleSide }), patch(false), 'leaf' + (k === 'pine' ? 'p' : 'l'));
      const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafTex, alphaTest: 0.5, side: THREE.DoubleSide }); dm.onBeforeCompile = patch(true); dm.customProgramCacheKey = () => 'leafdepth';
      const leaves = new THREE.Mesh(g, m); leaves.frustumCulled = false; leaves.castShadow = true; leaves.customDepthMaterial = dm;
      const tm = new THREE.InstancedMesh(trunk, bendMat(new THREE.MeshLambertMaterial({ map: TEX.log, vertexColors: true, flatShading: true }), (sh) => { sh.uniforms.uFade = shared.uFade; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uFade;').replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed *= smoothstep(uFade * 0.4, uFade * 0.6, distance(cameraPosition, instanceMatrix[3].xyz + vec3(0.0, 2.0, 0.0)));'); }, 'trunk'), n); tm.castShadow = true; tm.receiveShadow = true; tm.frustumCulled = false;
      this.kinds[k] = { list, leaves, tm, ip, it, amt }; this.scene.add(leaves, tm);
    }
  }
  placeTree(t, wob = 0) { t.wob = wob; this.kinds[t.type].dirty = true; }
  // Only trees near the eye are handed to the GPU; the rest wait their turn.
  refreshTrees(fx, fz, rad) {
    const moved = !this.tf || Math.abs(fx - this.tf[0]) + Math.abs(fz - this.tf[1]) > 6 || Math.abs(rad - this.tf[2]) > 6; if (moved) this.tf = [fx, fz, rad];
    const [cx, cz, r] = this.tf, r2 = r * r;
    for (const k in this.kinds) {
      const K = this.kinds[k]; if (!moved && !K.dirty) continue; K.dirty = false; let n = 0;
      for (const t of K.list) {
        const s = t.down ? 0 : t.s * (t.grow ?? 1); if (!s || (t.x - cx) ** 2 + (t.z - cz) ** 2 > r2) continue; const w = t.wob || 0;
        K.ip.setXYZW(n, t.x + w, t.y, t.z, s); K.it.setX(n, t.tone); MT.makeRotationY(t.tone * 6.28).scale(V3.set(s, s, s)); MT.setPosition(t.x + w * 0.6, t.y, t.z); K.tm.setMatrixAt(n, MT); n++;
      }
      K.leaves.geometry.instanceCount = K.amt.value > 0 ? n : 0; K.tm.count = n; K.ip.needsUpdate = K.it.needsUpdate = K.tm.instanceMatrix.needsUpdate = true;
    }
  }
  markTree(t, on) { this.mark(Math.floor(t.x / CELL - 0.5) * CELL, Math.floor(t.z / CELL - 0.5) * CELL, Math.floor(t.x / CELL - 0.5) * CELL + 1, Math.floor(t.z / CELL - 0.5) * CELL + 1, B_TREE, on); }
  leafTexture() { // three clumps side by side, tone in red
    const [c, g] = cv(48, 16), rng = new RNG(44);
    for (let v = 0; v < 3; v++) {
      const G = new Grid(16, 16);
      for (let i = 0; i < (v === 2 ? 30 : 26); i++) {
        const a = rng.range(0, 6.28), r = Math.sqrt(rng.next()) * 6, x = Math.round(7.5 + Math.cos(a) * r), y = Math.round(7.5 + Math.sin(a) * r * 0.9), k = clamp(0.72 - (y / 16) * 0.75 + rng.range(-0.12, 0.2)) * 255, q = '#' + Math.round(k).toString(16).padStart(2, '0').repeat(3);
        if (v === 2) { G.set(x, y, q); G.set(x, y + 1, q); G.set(x - 1, y + 2, q); G.set(x + 1, y + 2, q); } else { G.rect(x, y, 2, 2, q); G.set(x + (i % 2 ? 2 : -1), y + (i % 3 ? 1 : 0), q); }
      }
      G.blit(g, v * 16, 0);
    }
    const t = texture(c, false); t.colorSpace = THREE.NoColorSpace; return t;
  }
  blob(quads, cx, cy, cz, rx, ry, rz, n, size, rng, v) {
    for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.399 + rng.next() * 0.4, nx = Math.cos(a) * r, nz = Math.sin(a) * r, k = rng.range(0.72, 1); quads.push({ x: cx + nx * rx * k, y: cy + y * ry * k, z: cz + nz * rz * k, nx, ny: y, nz, r: size * rng.range(0.85, 1.2), v: v ?? rng.int(0, 1) }); }
  }
  tube(P, a, b, r0, r1, col) { P.push({ a, b, r0, r1, col }); }
  trunkGeo(parts) {
    const pos = [], uv = [], col = [], C = new THREE.Color();
    for (const { a, b, r0, r1, col: c } of parts) {
      const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), D = B.clone().sub(A), len = D.length(); D.normalize();
      const X = new THREE.Vector3(0.3, 0.1, 1).cross(D).normalize(), Y = D.clone().cross(X), n = 5; C.set(c);
      for (let i = 0; i < n; i++) {
        const q = [i, i + 1].map((k) => { const t = (k / n) * 6.283; return X.clone().multiplyScalar(Math.cos(t)).add(Y.clone().multiplyScalar(Math.sin(t))); });
        const p = [A.clone().addScaledVector(q[0], r0), A.clone().addScaledVector(q[1], r0), B.clone().addScaledVector(q[1], r1), B.clone().addScaledVector(q[0], r1)], t = [[0, i * 0.4], [0, i * 0.4 + 0.4], [len / 2, i * 0.4 + 0.4], [len / 2, i * 0.4]];
        for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...p[k].toArray()); uv.push(...t[k]); col.push(C.r, C.g, C.b); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
  }
  oakShape() {
    const rng = new RNG(5), q = [], P = [], c = '#7a5a42';
    this.tube(P, [0, 0, 0], [0.1, 1.7, 0], 0.36, 0.22, c); this.tube(P, [0.1, 1.6, 0], [0.95, 3, 0.25], 0.18, 0.07, c); this.tube(P, [0.1, 1.6, 0], [-0.9, 2.9, -0.2], 0.17, 0.07, c); this.tube(P, [0.1, 1.7, 0], [0.1, 3.7, 0.1], 0.18, 0.06, c); this.tube(P, [0.5, 2.3, 0.1], [0.7, 3.4, -0.6], 0.09, 0.04, c); this.tube(P, [-0.5, 2.3, -0.1], [-0.7, 3.5, 0.5], 0.09, 0.04, c);
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.35 + (i % 4) * 0.17, y = 2.5 + (i % 5) * 0.24, x = Math.cos(a) * r, z = Math.sin(a) * r; this.tube(P, [x * 0.8, y, z * 0.7], [x * 2.3, y + 0.55 + (i % 3) * 0.3, z * 2], 0.045, 0.015, c); }
    this.blob(q, 0, 3.5, 0, 1.35, 1.1, 1.25, 20, 0.66, rng); this.blob(q, 0.95, 2.8, 0.25, 0.9, 0.75, 0.85, 11, 0.6, rng); this.blob(q, -0.95, 2.75, -0.1, 0.9, 0.75, 0.9, 11, 0.6, rng); this.blob(q, 0.1, 4.25, 0, 0.8, 0.6, 0.8, 8, 0.6, rng);
    return { quads: q, trunk: this.trunkGeo(P) };
  }
  aspenShape() {
    const rng = new RNG(8), q = [], P = [], c = '#d8d2c2';
    this.tube(P, [0, 0, 0], [0.06, 2.3, 0], 0.19, 0.12, c); this.tube(P, [0.06, 2.2, 0], [0.1, 4.3, 0], 0.12, 0.04, '#c8c0b0'); this.tube(P, [0.05, 2.2, 0], [0.6, 3.2, 0.1], 0.07, 0.03, c); this.tube(P, [0.05, 2.5, 0], [-0.55, 3.5, -0.1], 0.07, 0.03, c);
    for (let i = 0; i < 10; i++) { const a = i * 2.4, y = 2.2 + i * 0.2; this.tube(P, [0.06, y, 0], [Math.cos(a) * (0.75 - i * 0.04), y + 0.6, Math.sin(a) * 0.6], 0.035, 0.012, c); }
    this.blob(q, 0, 3.2, 0, 0.8, 1, 0.8, 14, 0.52, rng); this.blob(q, 0.1, 4.3, 0, 0.6, 0.8, 0.6, 10, 0.5, rng);
    return { quads: q, trunk: this.trunkGeo(P) };
  }
  pineShape() {
    const rng = new RNG(12), q = [], P = []; this.tube(P, [0, 0, 0], [0, 5, 0], 0.28, 0.06, '#6b4c3a');
    for (let l = 0; l < 6; l++) { const y = 1.3 + l * 0.82, r = 1.55 * (1 - l / 6.4), n = Math.max(4, 11 - l * 1.4 | 0); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + l; q.push({ x: Math.cos(a) * r, y: y - 0.18 + rng.range(-0.1, 0.1), z: Math.sin(a) * r, nx: Math.cos(a) * 0.8, ny: 0.35 + l * 0.05, nz: Math.sin(a) * 0.8, r: 0.62 - l * 0.045, v: 2 }); } q.push({ x: 0, y: y + 0.3, z: 0, nx: 0, ny: 1, nz: 0.2, r: 0.6 - l * 0.05, v: 2 }); }
    q.push({ x: 0, y: 6.1, z: 0, nx: 0, ny: 1, nz: 0, r: 0.34, v: 2 });
    return { quads: q, trunk: this.trunkGeo(P) };
  }
  setSeason(season) { const s = Math.floor(season) % 4, f = season - Math.floor(season); this.kinds.oak.amt.value = this.kinds.aspen.amt.value = s === 3 ? 0 : s === 2 ? lerp(1, 0.55, smooth(0.6, 1, f)) : s === 0 ? lerp(0.55, 1, smooth(0, 0.35, f)) : 1; }
  // ---- grass & wildflowers ----
  buildGrass() {
    const [c, g] = cv(64, 16), rng = new RNG(3);
    for (let v = 0; v < 4; v++) { const G = new Grid(16, 16); for (let i = 0; i < 7 + v; i++) { const x = 2 + rng.int(0, 11), h = 4 + rng.int(0, 4) + (v === 3 ? 4 : 0), l = rng.int(-2, 2); for (let y = 0; y < h; y++) { const k = clamp(0.3 + (y / h) * 0.62 + rng.range(-0.06, 0.06)); G.set(x + Math.round((l * y * y) / (h * h)), 15 - y, '#' + Math.round(k * 255).toString(16).padStart(2, '0').repeat(3)); } } G.blit(g, v * 16, 0); }
    const tex = texture(c, false); tex.colorSpace = THREE.NoColorSpace;
    const low = matchMedia('(pointer: coarse)').matches, max = low ? 11000 : 17000;
    this.grass = new Batch(max, { tex, ramp: 'uGrass' }); this.flowers = new Batch(4200);
    this.grassCells = new Map(); this.flowerCells = new Map(); this.bare = new Set();
    const put = (map, x, z, i) => { const k = (z | 0) * W + (x | 0); let a = map.get(k); if (!a) map.set(k, (a = [])); a.push(i); };
    const blooms = [['#f4efe0', '#e6b93c'], ['#e6b93c', '#8a5a24'], ['#9a86c8', '#f0d060'], ['#d8707c', '#f4e0a0'], ['#7f9fdc', '#f4efe0']];
    this.bloomArt = blooms.map(([a, b], i) => { const G = new Grid(7, 10), l = tone('#6a9a45'); G.line(3, 9, 3, 4, l.d); G.set(2, 7, l.m); G.set(4, 6, l.l); G.rect(2, 1, 3, 3, a); G.set(3, 0, a); G.set(3, 4, a); G.set(1, 2, a); G.set(5, 2, a); G.set(3, 2, b); return [`bloom${i}`, G]; });
    import('./atlas.js').then((at) => {
      for (const [n, G] of this.bloomArt) at.registerArt(n, () => G);
      const r2 = new RNG(91);
      for (let i = 0; i < 9000 && this.flowers.n < 3000; i++) { const x = r2.range(4, W - 4), z = r2.range(3, H - 3), pd = roadD(x, z), rd = riverD(x, z); const patch = noise2(x / 7, z / 7, 61), lark = PLACE.id === 'lark' ? 0.12 : PLACE.kind === 'timber' ? -0.1 : PLACE.kind === 'office' ? -0.14 : -0.05; if (patch < 0.62 - lark || pd < 2.4 || rd < 7 || this.blockedAt(x, z) || this.bare.has((z | 0) * W + (x | 0))) continue; const b = Math.floor(noise2(x / 14, z / 14, 33) * 5 + r2.next() * 1.6) % 5; put(this.flowerCells, x, z, this.flowers.add(`bloom${b}`, x, this.groundY(x, z) - 0.04, z, { s: 1 / 17, sway: 0.12 })); }
      for (let i = 0; i < riverLine.length; i++) { const [x, z] = riverLine[i]; if (x < 2 || x > W - 2) continue; for (let k = 0; k < 2; k++) { const a = r2.range(0, 6.28), px = x + Math.cos(a) * 5.7, pz = z + Math.sin(a) * 5.7, rd = riverD(px, pz); if (rd < 4.6 || rd > 6.2 || roadD(px, pz) < 3 || r2.next() < 0.35) continue; this.flowers.add(`flora:reeds:${r2.int(0, 2)}`, px, this.groundY(px, pz) - 0.1, pz, { s: 1 / 15, sway: 0.16 }); } }
      this.flowers.commit();
    });
    let tries = 0;
    while (this.grass.n < max && tries++ < max * 4) {
      const x = rng.range(-10, W + 10), z = rng.range(-8, H + 8), pd = roadD(x, z), rd = riverD(x, z); if (pd < 2.1 || rd < 6.6) continue;
      const lush = fbm(x / 9, z / 9, 40); if (rng.next() > 0.22 + (lush - 0.35) * 2.4) continue;
      const v = lush > 0.6 && rng.next() < 0.5 ? 3 : rng.int(0, 2), k = v / 4, i = this.grass.add({ u: k, v: 0, du: 0.25, dv: 1, w: 16, h: 16 }, x, this.groundY(x, z) - 0.05, z, { s: 1 / 17 * rng.range(0.85, 1.25), sway: 0.14, flip: rng.chance(0.5) });
      if (x > 0 && z > 0 && x < W && z < H) put(this.grassCells, x, z, i);
    }
    this.grass.commit(); this.scene.add(this.grass.mesh, this.flowers.mesh);
  }
  clearGrass(x0, z0, x1, z1) { for (let z = Math.floor(z0); z < z1; z++) for (let x = Math.floor(x0); x < x1; x++) { const k = z * W + x; this.bare.add(k); for (const [m, b] of [[this.grassCells, this.grass], [this.flowerCells, this.flowers]]) { const a = m.get(k); if (a) { a.forEach((i) => b.hide(i)); m.delete(k); } } } }
  setFlowers(season) { this.flowers.mesh.visible = Math.floor(season) % 4 !== 3; }

  // ---- finding a way ----
  path(x0, z0, x1, z1, reach = 0, road = 0) { // road: keep to it, as wagons must
    const bl = this.block; let s = this.cell(x0, z0), e = this.cell(x1, z1); if (s < 0 || e < 0) return null;
    if (bl[s]) s = this.near(s); if (bl[e] && !reach) e = this.near(e); if (s < 0 || e < 0) return null;
    const ex = e % GW, ez = (e / GW) | 0, g = (this._g ||= new Float32Array(GW * GH)), from = (this._f ||= new Int32Array(GW * GH)), mark = (this._m ||= new Uint32Array(GW * GH)), id = (this._id = (this._id || 0) + 1);
    const hp = [], hf = []; const push = (n, f) => { let i = hp.length; hp.push(n); hf.push(f); while (i) { const p = (i - 1) >> 1; if (hf[p] <= f) break; hp[i] = hp[p]; hf[i] = hf[p]; i = p; } hp[i] = n; hf[i] = f; };
    const pop = () => { const r = hp[0], n = hp.pop(), f = hf.pop(), L = hp.length; if (L) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= L) break; if (c + 1 < L && hf[c + 1] < hf[c]) c++; if (hf[c] >= f) break; hp[i] = hp[c]; hf[i] = hf[c]; i = c; } hp[i] = n; hf[i] = f; } return r; };
    const h = (n) => { const dx = Math.abs((n % GW) - ex), dz = Math.abs(((n / GW) | 0) - ez); return (dx + dz - 0.586 * Math.min(dx, dz)) * (road ? 1 : 1.35); };
    g[s] = 0; from[s] = -1; mark[s] = id; push(s, h(s)); let it = 0, best = s, bh = h(s); const rr = reach / CELL, done = (n) => { const dx = (n % GW) - ex, dz = ((n / GW) | 0) - ez; return n === e || (reach && dx * dx + dz * dz <= rr * rr); };
    while (hp.length && it++ < (road ? 300000 : 60000)) {
      const n = pop(); if (done(n)) { best = n; bh = 0; break; } const hn = h(n); if (hn < bh) { bh = hn; best = n; }
      const nx = n % GW, nz = (n / GW) | 0;
      for (let k = 0; k < 8; k++) {
        const dx = DX[k], dz = DZ[k], x = nx + dx, z = nz + dz; if (x < 0 || z < 0 || x >= GW || z >= GH) continue; const m = z * GW + x; if (bl[m]) continue;
        if (dx && dz && (bl[nz * GW + x] || bl[z * GW + nx])) continue;
        const wx = (x + 0.5) * CELL, wz = (z + 0.5) * CELL, c = g[n] + (dx && dz ? 1.414 : 1) * (this.tiles[(wz | 0) * W + (wx | 0)] ? 1.5 : 1) * (road ? 1 + Math.min(6, Math.max(0, roadD(wx, wz) - 0.9) * 3) : it > 400 && roadD(wx, wz) > 3 ? 1.25 : 1);
        if (mark[m] === id && g[m] <= c) continue; mark[m] = id; g[m] = c; from[m] = n; push(m, c + h(m));
      }
    }
    if (best === s) return done(s) ? [] : null; const out = []; for (let n = best; n !== s && n >= 0; n = from[n]) out.push([((n % GW) + 0.5) * CELL, (((n / GW) | 0) + 0.5) * CELL]); out.reverse();
    const slim = []; let ax = x0, az = z0, i = 0; // pull the string tight
    if (road) { const r = out.filter((_, k) => k % 3 === 0 || k === out.length - 1); r.ok = bh === 0; return r; } while (i < out.length) { let j = Math.min(out.length - 1, i + 14); while (j > i && !this.clear(ax, az, out[j][0], out[j][1])) j--; slim.push(out[j]); [ax, az] = out[j]; i = j + 1; }
    slim.ok = bh === 0 || done(best); return slim;
  }
  near(c) { const x = c % GW, z = (c / GW) | 0; for (let r = 1; r < 14; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; const a = x + dx, b = z + dz; if (a >= 0 && b >= 0 && a < GW && b < GH && !this.block[b * GW + a]) return b * GW + a; } return -1; }
  clear(x0, z0, x1, z1) { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 0.2), px = -(z1 - z0) / (d || 1) * 0.2, pz = (x1 - x0) / (d || 1) * 0.2; for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), z = lerp(z0, z1, i / n); if (this.blockedAt(x + px, z + pz) || this.blockedAt(x - px, z - pz)) return false; } return true; }
}
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1];
// Bare earth where feet, wheels and hooves have been.
function wornGround(P) {
  if (P.kind === 'plot') return [[P.house[0], P.house[1] + 8, 9, 4.4, 0.85], [P.house[0], P.house[1], 6.2, 5.6, 0.7], [P.barn[0], P.barn[1] + 6, 6.5, 4.4, 0.8], [P.outhouse[0], P.outhouse[1] + 2.4, 2, 2.6, 0.8], [P.well[0], P.well[1], 2.8, 2.6, 0.85], [P.cellar[0], P.cellar[1] + 3, 2.4, 2, 0.8], [P.pile[0], P.pile[1] + 1.4, 3, 2.6, 0.8], [P.tub[0], P.tub[1], 2.6, 2, 0.65], [P.trough[0], P.trough[1] + 1, 3.4, 2.4, 0.75], ...Object.values(P.signs).map((s) => [...s.at, 2.6, 1.8, 0.6])];
  if (P.kind === 'town') return [[P.camp[0], P.camp[1], 7.4, 5.4, 0.75], [P.store[0], P.store[1] + 6.4, 7, 3, 0.75]];
  if (P.kind === 'office') return [[P.office[0], P.office[1] + 9, 22, 6, 0.85]]; return [[...P.glade, 7, 5, 0.7]];
}
const MT = new THREE.Matrix4(), V3 = new THREE.Vector3();
void hash2;
