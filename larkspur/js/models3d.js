// Geometry for the 3D island: terrain with real height, water, houses, trees, rocks, props and boats.
// Everything is built from simple shapes with baked vertex colours, so the whole island needs
// only a handful of materials. 1 unit = 1 tile; x runs east, z runs south, y is up.
import * as THREE from './vendor/three.js';
import { G, PLANK } from './world.js';
import { SEASON, HOUSES } from './art.js';
import { blob } from './render.js';
import { hash2, noise2, shade, mix, rgba, clamp, TAU } from './util.js';

export const PITCH = 40 * Math.PI / 180; // camera looks down this far
export const PH = 0.96 / Math.cos(PITCH); // stretch for upright cut-outs, and 2D height -> 3D height
export const WATER_Y = -0.14;
export const SUB = 4; // terrain vertices per tile
export const PLATEAU = 1.4;
export const DECK = { [PLANK.PIER]: 0.2, [PLANK.BRIDGE]: 0.24, [PLANK.BROKEN]: 0.24 };

// ------------------------------------------------------------------ helpers
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
export function M(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  _e.set(rx, ry, rz);
  _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
}
const col = (c) => new THREE.Color(c);

// Collects shapes into one non-indexed geometry with per-vertex colour.
export class Build {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, color, m, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (m) g.applyMatrix4(m);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (o.flat) { g.deleteAttribute('normal'); g.computeVertexNormals(); }
    const P = g.attributes.position.array, N = g.attributes.normal.array;
    const C = col(color);
    for (let i = 0; i < P.length; i += 3) {
      this.p.push(P[i], P[i + 1], P[i + 2]);
      this.n.push(N[i], N[i + 1], N[i + 2]);
      let f = 1;
      if (o.grad) { const [y0, y1, lo] = o.grad; f = lo + (1 - lo) * clamp((P[i + 1] - y0) / (y1 - y0), 0, 1); }
      let c = C;
      if (o.snow && N[i + 1] > o.snow) c = SNOW;
      this.c.push(c.r * f, c.g * f, c.b * f);
    }
    g.dispose();
    return this;
  }
  box(x, y, z, w, h, d, color, o = {}) { return this.add(UNIT_BOX, color, M(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0, w, h, d), o); }
  cyl(x, y, z, rt, rb, h, color, seg = 8, o = {}) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!o.open), color, M(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0), o); }
  ball(x, y, z, r, color, detail = 1, o = {}) { return this.add(new THREE.IcosahedronGeometry(r, detail), color, M(x, y, z, 0, 0, 0, o.sx || 1, o.sy || 1, o.sz || 1), o); }
  cone(x, y, z, r, h, color, seg = 8, o = {}) { return this.add(new THREE.ConeGeometry(r, h, seg), color, M(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0), o); }
  get empty() { return this.p.length === 0; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
}
const SNOW = col('#f4f7fa');

// Triangular prism: the gable volume under a roof, ridge running along x.
function prismGeo(x0, x1, zb, zf, y0, y1) {
  const zc = (zb + zf) / 2;
  const v = [
    // ends
    x0, y0, zf, x0, y1, zc, x0, y0, zb,
    x1, y0, zb, x1, y1, zc, x1, y0, zf,
    // slopes
    x0, y0, zf, x1, y0, zf, x1, y1, zc, x0, y0, zf, x1, y1, zc, x0, y1, zc,
    x0, y0, zb, x0, y1, zc, x1, y1, zc, x0, y0, zb, x1, y1, zc, x1, y0, zb,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------ materials
export function makeMaterials() {
  const m = {
    solid: new THREE.MeshLambertMaterial({ vertexColors: true }),
    glass: new THREE.MeshLambertMaterial({ color: '#9cc0cc' }),
    glassLit: new THREE.MeshLambertMaterial({ color: '#ffe3a0', emissive: '#ffb04a', emissiveIntensity: 1.1 }),
    lampOff: new THREE.MeshLambertMaterial({ color: '#c9d6da' }),
    lampOn: new THREE.MeshLambertMaterial({ color: '#fff0c0', emissive: '#ffcf70', emissiveIntensity: 1.4 }),
    lighthouseOff: new THREE.MeshLambertMaterial({ color: '#7d98a3', transparent: true, opacity: 0.85 }),
    lighthouseOn: new THREE.MeshBasicMaterial({ color: '#fff4c8' }),
  };
  return m;
}

// ------------------------------------------------------------------ terrain
function tileBase(map, x, y) {
  const t = map.g(x, y);
  switch (t) {
    case G.DEEP: return -1.7;
    case G.SEA: return -0.42 - 0.32 * (map.landDist[map.i(x, y)] - 1);
    case G.RIVER: return -0.66;
    case G.POND: return -0.72;
    case G.SAND: return 0.0;
    default: return 0.1;
  }
}
function boxAvg(get, vx, vy, r) {
  let s = 0, w = 0;
  const tx0 = Math.floor(vx - r), tx1 = Math.floor(vx + r - 1e-6), ty0 = Math.floor(vy - r), ty1 = Math.floor(vy + r - 1e-6);
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    const ox = Math.min(vx + r, tx + 1) - Math.max(vx - r, tx), oy = Math.min(vy + r, ty + 1) - Math.max(vy - r, ty);
    if (ox <= 0 || oy <= 0) continue;
    const a = ox * oy;
    s += get(tx, ty) * a;
    w += a;
  }
  return w ? s / w : 0;
}

export function buildHeights(map) {
  const W = map.w, H = map.h, gw = W * SUB + 1, gh = H * SUB + 1;
  const hts = new Float32Array(gw * gh);
  const base = (x, y) => tileBase(map, x, y);
  const plat = (x, y) => {
    if (!map.in(x, y)) return 0;
    const i = map.i(x, y);
    if (map.ramp[i]) return 0;
    return map.elev[i] === 1 || map.ground[i] === G.CLIFF ? 1 : 0;
  };
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const vx = i / SUB, vy = j / SUB;
    let h = boxAvg(base, vx, vy, 0.6);
    const tx = Math.floor(vx), ty = Math.floor(vy);
    let p;
    if (map.in(tx, ty) && map.ramp[map.i(tx, ty)]) p = 1 - (vy - ty);
    else p = boxAvg(plat, vx, vy, 0.16);
    if (h > -0.05) h += (noise2(vx * 0.55, vy * 0.55, 5) - 0.5) * 0.14 * clamp((h + 0.05) * 6, 0, 1);
    hts[j * gw + i] = h + p * PLATEAU;
  }
  return { hts, gw, gh };
}

export function makeHeightFn(map, H) {
  const { hts, gw, gh } = H;
  const ground = (x, y) => {
    const fx = clamp(x * SUB, 0, gw - 1.001), fy = clamp(y * SUB, 0, gh - 1.001);
    const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
    const a = hts[j * gw + i], b = hts[j * gw + i + 1], c = hts[(j + 1) * gw + i], d = hts[(j + 1) * gw + i + 1];
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  };
  return (x, y) => {
    const tx = Math.floor(x), ty = Math.floor(y);
    if (map.in(tx, ty)) {
      const pk = map.plank[map.i(tx, ty)];
      if (pk) return DECK[pk];
    }
    return ground(x, y);
  };
}

export function terrainMesh(map, H, tex, mats) {
  const { hts, gw, gh } = H;
  const pos = new Float32Array(gw * gh * 3), uv = new Float32Array(gw * gh * 2);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const k = j * gw + i;
    pos[k * 3] = i / SUB;
    pos[k * 3 + 1] = hts[k];
    pos[k * 3 + 2] = j / SUB;
    uv[k * 2] = i / (gw - 1);
    uv[k * 2 + 1] = 1 - j / (gh - 1);
  }
  const idx = new Uint32Array((gw - 1) * (gh - 1) * 6);
  let n = 0;
  for (let j = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++) {
    const a = j * gw + i, b = a + 1, c = a + gw, d = c + 1;
    // split along the shorter diagonal so ridges stay crisp
    if (Math.abs(hts[a] - hts[d]) < Math.abs(hts[b] - hts[c])) { idx[n++] = a; idx[n++] = c; idx[n++] = d; idx[n++] = a; idx[n++] = d; idx[n++] = b; }
    else { idx[n++] = a; idx[n++] = c; idx[n++] = b; idx[n++] = b; idx[n++] = c; idx[n++] = d; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, mats.terrain);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

// Terrain material: painted texture, with bare rock wherever the ground is steep.
export function terrainMaterial(tex) {
  const m = new THREE.MeshLambertMaterial({ map: tex });
  m.userData.rock = { value: col('#a08a70') };
  m.userData.rock2 = { value: col('#7c6a56') };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRock = m.userData.rock;
    sh.uniforms.uRock2 = m.userData.rock2;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vNy;\nvarying float vYw;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvNy = objectNormal.y;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvYw = position.y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vNy;\nvarying float vYw;\nuniform vec3 uRock;\nuniform vec3 uRock2;')
      .replace('#include <map_fragment>', `#include <map_fragment>
  float steep = smoothstep(0.72, 0.42, vNy) * step(-0.05, vYw);
  float band = smoothstep(0.35, 0.5, fract(vYw * 2.6)) * 0.6;
  vec3 rock = mix(uRock, uRock2, band);
  diffuseColor.rgb = mix(diffuseColor.rgb, rock, steep);`);
  };
  return m;
}

// Painted ground: sand, grass, paths and wet sand under the shallows.
export function paintTerrain(map, season, PX = 32) {
  const pal = SEASON[season];
  const W = map.w, H = map.h;
  const cv = document.createElement('canvas');
  cv.width = W * PX;
  cv.height = H * PX;
  const ctx = cv.getContext('2d');
  ctx.scale(PX, PX);
  const g = (x, y) => map.g(x, y);
  const land = (x, y) => map.isLand(x, y);
  const grass = (x, y) => { const t = g(x, y); return t === G.GRASS || t === G.PATH || t === G.CLIFF; };
  const path = (x, y) => g(x, y) === G.PATH && !(map.in(x, y) && map.ramp[map.i(x, y)]);
  const shelf = (x, y) => land(x, y) || (map.in(x, y) && map.isWater(x, y) && map.landDist[map.i(x, y)] <= 1);
  const x0 = 0, y0 = 0, x1 = W - 1, y1 = H - 1;
  ctx.fillStyle = mix(pal.sand, '#2f5f66', 0.55);
  ctx.fillRect(-1, -1, W + 2, H + 2);
  blob(ctx, map, x0, y0, x1, y1, shelf, 0.5, mix(pal.sand, '#4a7a70', 0.35));
  blob(ctx, map, x0, y0, x1, y1, (x, y) => { const t = g(x, y); return t === G.RIVER || t === G.POND; }, 0.4, mix(pal.sand, '#4e6a48', 0.5));
  blob(ctx, map, x0, y0, x1, y1, land, 0.42, shade(pal.sand, -0.06));
  ctx.save();
  ctx.translate(0, -0.05);
  blob(ctx, map, x0, y0, x1, y1, land, 0.42, pal.sand);
  ctx.restore();
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (g(x, y) !== G.SAND) continue;
    for (let k = 0; k < 5; k++) {
      ctx.fillStyle = rgba(shade(pal.sand, k === 0 ? -0.25 : -0.1), 0.55);
      ctx.fillRect(x + hash2(x, y, 50 + k) * 0.9 + 0.05, y + hash2(x, y, 60 + k) * 0.9 + 0.05, 0.035, 0.035);
    }
  }
  blob(ctx, map, x0, y0, x1, y1, grass, 0.42, season === 'winter' ? '#dfe6ec' : shade(pal.grass, -0.12));
  ctx.save();
  ctx.translate(0, -0.04);
  blob(ctx, map, x0, y0, x1, y1, grass, 0.42, pal.grass);
  ctx.restore();
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const t = g(x, y);
    if (t !== G.GRASS && t !== G.CLIFF) continue;
    if (hash2(x, y, 110) < 0.22) {
      ctx.fillStyle = rgba(pal.grass2, 0.55);
      ctx.beginPath();
      ctx.ellipse(x + 0.5, y + 0.5, 0.5, 0.36, hash2(x, y, 111) * 3, 0, TAU);
      ctx.fill();
    }
    if (hash2(x, y, 112) < 0.12) {
      ctx.fillStyle = rgba(shade(pal.grass, season === 'winter' ? -0.05 : -0.08), 0.5);
      ctx.beginPath();
      ctx.ellipse(x + 0.5, y + 0.5, 0.45, 0.3, hash2(x, y, 113) * 3, 0, TAU);
      ctx.fill();
    }
    const n = 4 + Math.floor(hash2(x, y, 80) * 4);
    for (let k = 0; k < n; k++) {
      const px = x + 0.1 + hash2(x, y, 81 + k) * 0.8, py = y + 0.12 + hash2(x, y, 91 + k) * 0.76;
      if (season === 'winter') {
        ctx.fillStyle = 'rgba(150,175,195,0.28)';
        ctx.fillRect(px, py, 0.12, 0.025);
      } else {
        ctx.strokeStyle = rgba(shade(pal.grass, -0.2), 0.75);
        ctx.lineWidth = 0.025;
        ctx.beginPath();
        ctx.moveTo(px - 0.04, py - 0.07);
        ctx.lineTo(px, py);
        ctx.lineTo(px + 0.05, py - 0.08);
        ctx.stroke();
      }
    }
    if (season !== 'winter' && hash2(x, y, 100) < 0.06 && !map.block[map.i(x, y)]) {
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = pal.flowers[(k + Math.floor(hash2(x, y, 101) * 4)) % pal.flowers.length];
        ctx.beginPath();
        ctx.arc(x + 0.25 + k * 0.22, y + 0.4 + (k % 2) * 0.2, 0.05, 0, TAU);
        ctx.fill();
      }
    }
  }
  blob(ctx, map, x0, y0, x1, y1, path, 0.5, shade(pal.path, -0.1));
  ctx.save();
  ctx.translate(0, -0.03);
  blob(ctx, map, x0, y0, x1, y1, path, 0.5, pal.path);
  ctx.restore();
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (g(x, y) !== G.PATH) continue;
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = rgba(shade(pal.path, k % 2 ? -0.16 : 0.14), 0.7);
      ctx.beginPath();
      ctx.ellipse(x + 0.15 + hash2(x, y, 130 + k) * 0.7, y + 0.15 + hash2(x, y, 140 + k) * 0.7, 0.06, 0.04, 0, 0, TAU);
      ctx.fill();
    }
  }
  // stone steps up to the plateau
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!map.in(x, y) || !map.ramp[map.i(x, y)]) continue;
    ctx.fillStyle = '#b3a48e';
    ctx.fillRect(x - 0.02, y - 0.05, 1.04, 1.1);
    for (let k = 0; k < 5; k++) {
      ctx.fillStyle = k % 2 ? '#c2b39c' : '#a99a84';
      ctx.fillRect(x, y + k * 0.2, 1, 0.16);
      ctx.fillStyle = 'rgba(60,50,40,0.35)';
      ctx.fillRect(x, y + k * 0.2 + 0.16, 1, 0.04);
    }
  }
  return cv;
}

// Water depth (for colour and foam), sampled on the terrain grid.
export function depthTexture(map, H) {
  const { hts, gw, gh } = H;
  const data = new Uint8Array(gw * gh * 4);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const k = j * gw + i;
    const d = clamp((WATER_Y - hts[k]) / 2, 0, 1);
    const tx = Math.floor(i / SUB), ty = Math.floor(j / SUB);
    const t = map.g(tx, ty);
    data[k * 4] = Math.round(d * 255);
    data[k * 4 + 1] = t === G.RIVER || t === G.POND ? 255 : 0;
    data[k * 4 + 2] = 0;
    data[k * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, gw, gh, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function waterMaterial(depthTex, gw, gh) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDepth: { value: depthTex },
      uGrid: { value: new THREE.Vector3(SUB, gw, gh) },
      uShallow: { value: col('#5ab8c4') },
      uDeep: { value: col('#276b95') },
      uRiver: { value: col('#4f9f8e') },
      uFoam: { value: col('#ffffff') },
      uLight: { value: new THREE.Color(1, 1, 1) },
      uSpark: { value: 1 },
      uFogColor: { value: new THREE.Color() },
      uFogNear: { value: 30 },
      uFogFar: { value: 90 },
    },
    vertexShader: `
      varying vec3 vW;
      varying float vDist;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vec4 mv = viewMatrix * w;
        vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform sampler2D uDepth;
      uniform vec3 uGrid;
      uniform vec3 uShallow, uDeep, uRiver, uFoam, uLight, uFogColor;
      uniform float uFogNear, uFogFar, uSpark;
      varying vec3 vW;
      varying float vDist;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec2 uv = (vW.xz * uGrid.x + 0.5) / uGrid.yz;
        vec4 s = texture2D(uDepth, uv);
        float d = s.r * 2.0;
        vec3 c = mix(uShallow, uDeep, smoothstep(0.02, 1.25, d));
        c = mix(c, uRiver, s.g * 0.55);
        float sw = sin(vW.x * 0.9 + vW.z * 0.35 + uTime * 0.9) * sin(vW.z * 1.1 - uTime * 0.7);
        c *= 1.0 + sw * 0.04;
        float wob = sin(uTime * 1.6 + vW.x * 0.7 + vW.z * 0.45);
        float edge = 1.0 - smoothstep(0.02, 0.09 + 0.035 * wob, d);
        float rp = 0.17 + 0.06 * sin(uTime * 1.1 + vW.x * 0.45 + vW.z * 0.3);
        float ring = (1.0 - smoothstep(0.0, 0.03, abs(d - rp))) * (1.0 - smoothstep(0.15, 0.4, d)) * (1.0 - s.g * 0.6);
        float foam = max(edge, ring * 0.55);
        vec2 q = vW.xz * vec2(1.4, 2.8);
        vec2 cell = floor(q);
        vec2 f = fract(q);
        float h = hash(cell);
        float ph = sin(uTime * 1.1 + h * 10.0);
        float gl = step(0.5, h) * smoothstep(0.3, 0.9, ph) * (1.0 - smoothstep(0.03, 0.07, abs(f.y - 0.5))) * (1.0 - smoothstep(0.08 + 0.2 * ph, 0.12 + 0.2 * ph, abs(f.x - 0.5)));
        c = mix(c, vec3(1.0), gl * 0.4 * uSpark);
        c = mix(c, uFoam, foam * 0.85);
        c *= uLight;
        float a = mix(0.42, 1.0, smoothstep(0.0, 0.75, d));
        a = max(a, foam * 0.92);
        c = mix(c, uFogColor, smoothstep(uFogNear, uFogFar, vDist));
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
  });
}

// ------------------------------------------------------------------ trees
const OAK_BLOBS = [[-0.38, 1.42, -0.06, 0.48], [0.38, 1.48, -0.12, 0.47], [0.0, 1.98, -0.16, 0.52], [-0.14, 1.3, -0.34, 0.46], [0.18, 1.62, -0.44, 0.45], [0.0, 1.52, 0.0, 0.42]];

export function treeGeometry(kind, variant, season) {
  const pal = SEASON[season];
  const B = new Build();
  const sd = (variant + 0.5) / 4;
  const J = (k, s) => (hash2(k, variant, s) - 0.5);
  if (kind === 'pine') {
    B.cyl(0, 0.3, 0, 0.08, 0.12, 0.6, '#6e5036', 7);
    const tiers = [[0.5, 0.56], [1.0, 0.5], [1.48, 0.4], [1.9, 0.28]];
    for (let k = 0; k < tiers.length; k++) {
      const [y, r] = tiers[k];
      const hh = 0.82 - k * 0.05;
      const rr = r * (1 + J(k, 3) * 0.12);
      B.cone(J(k, 1) * 0.04, y + hh / 2, -0.12 + J(k, 2) * 0.04, rr, hh, k % 2 ? pal.leaf[0] : mix(pal.leaf[0], pal.leaf[1], 0.4), 9, { grad: [y, y + hh, 0.62], ry: hash2(k, variant, 4) * 3 });
      if (season === 'winter') B.cone(J(k, 1) * 0.04, y + hh * 0.66 + 0.02, -0.12 + J(k, 2) * 0.04, rr * 0.66, hh * 0.62, '#f2f6f9', 9, { ry: hash2(k, variant, 4) * 3 });
    }
    return B.geometry();
  }
  const fruitTree = kind === 'pear' || kind === 'apple';
  const bare = season === 'winter';
  B.cyl(0, 0.65, -0.05, 0.09, 0.15, 1.3, '#7a5838', 7, { grad: [0, 1.3, 0.75] });
  if (bare) {
    const br = [[-0.5, 1.7, 0.0, 0.55, 0.7], [0.45, 1.8, -0.1, -0.5, 0.7], [0.1, 2.0, -0.35, 0.15, 0.8], [-0.2, 1.9, 0.2, 0.3, 0.6], [0.3, 1.5, 0.25, -0.6, 0.55]];
    for (const [x, y, z, rz, len] of br) {
      B.cyl(x / 2, y - len * 0.45, z / 2 - 0.05, 0.025, 0.05, len, '#6e5036', 5, { rz, rx: z });
      B.ball(x, y - 0.02, z - 0.05, 0.06, '#f5f8fa', 0);
    }
    B.ball(0, 1.32, -0.05, 0.12, '#f5f8fa', 0, { sy: 0.4 });
    return B.geometry();
  }
  const lc = kind === 'oak' ? pal.leaf : season === 'autumn' ? ['#c9a23a', '#a8812f', '#dfc150'] : pal.leaf;
  OAK_BLOBS.forEach(([x, y, z, r], k) => {
    const c = k === 2 ? mix(lc[0], lc[2], 0.35) : k === 5 ? mix(lc[0], lc[2], 0.2) : k % 2 ? lc[0] : mix(lc[0], lc[1], 0.35);
    B.ball(x + J(k, 1) * 0.12, y + J(k, 2) * 0.1, z + J(k, 3) * 0.06, r * (1 + J(k, 4) * 0.12), c, 1, { grad: [0.9, 2.4, 0.6], sy: 0.9 });
  });
  if (fruitTree && pal.blossom) {
    for (let k = 0; k < 16; k++) {
      const a = hash2(k, 4, sd * 900) * TAU, e = hash2(k, 5, sd * 900) * 1.2 - 0.2;
      const r = 0.62;
      B.ball(Math.cos(a) * Math.cos(e) * r, 1.6 + Math.sin(e) * r * 0.85, -0.15 + Math.sin(a) * Math.cos(e) * r * 0.85, 0.06, k % 3 ? '#f6dde3' : '#ffffff', 0);
    }
  }
  return B.geometry();
}
// where fruit hangs, as offsets from the trunk
export const FRUIT_SPOTS = [[-0.42, 1.25, 0.3], [0.4, 1.32, 0.28], [0.05, 1.78, 0.32], [-0.25, 1.75, 0.18], [0.36, 1.82, 0.12]];
export function fruitGeometry(kind) {
  const B = new Build();
  if (kind === 'pear') {
    B.ball(0, 0, 0, 0.085, '#c9c24a', 1, { sy: 1.15 });
    B.ball(0, 0.09, 0, 0.06, '#c9c24a', 1);
  } else {
    B.ball(0, 0, 0, 0.09, '#b4442f', 1);
  }
  B.cyl(0, 0.12, 0, 0.008, 0.008, 0.08, '#5a4030', 4);
  return B.geometry();
}

// ------------------------------------------------------------------ rocks
export function rockGeometry(variant, season) {
  const g = new THREE.IcosahedronGeometry(1, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + (hash2(Math.round(x * 10), Math.round(z * 10) + Math.round(y * 10) * 7, variant + 3) - 0.5) * 0.35;
    p.setXYZ(i, x * k, Math.max(-0.2, y * k), z * k);
  }
  const B = new Build();
  B.add(g, '#9a9a94', M(0, 0.12, 0, 0, variant, 0, 0.44, 0.34, 0.38), { flat: true, grad: [-0.05, 0.45, 0.7], snow: season === 'winter' ? 0.55 : undefined });
  return B.geometry();
}

// ------------------------------------------------------------------ buildings
export function buildingModel(b, season, mats, textTex) {
  if (b.kind === 'lighthouse') return lighthouseModel(b, season, mats);
  const S = HOUSES[b.kind];
  const w = b.w, d = b.h;
  const winter = season === 'winter';
  const wallH = b.kind === 'shop' ? 2.0 : 1.75;
  const zb = 0.2, zf = d - 0.06, x0 = 0.12, x1 = w - 0.12;
  const zc = (zb + zf) / 2, half = (zf - zb) / 2;
  const rise = d <= 2 ? 0.95 : 1.25;
  const ridge = wallH + rise;
  const slope = rise / half;
  const B = new Build(), Gl = new Build();
  const out = { solid: null, glass: null, extra: [] };
  // foundation and walls
  B.box(w / 2, -0.25, (zb + zf) / 2 + 0.02, w - 0.14, 0.7, zf - zb + 0.14, b.kind === 'bram' ? '#4a4540' : '#9a948a');
  B.box(w / 2, wallH / 2, zc, x1 - x0, wallH, zf - zb, S.wall, { grad: [0, wallH, 0.86] });
  B.add(prismGeo(x0, x1, zb, zf, wallH - 0.001, ridge - 0.04), S.wall2);
  // wall detailing
  if (S.planks) for (let y = 0.18; y < wallH; y += 0.2) B.box(w / 2, y, zf + 0.006, x1 - x0, 0.025, 0.02, S.wall2);
  if (S.stone) for (let k = 0; k < 34; k++) {
    const px = x0 + 0.1 + hash2(k, 1, 3) * (x1 - x0 - 0.2), py = 0.12 + hash2(k, 2, 3) * (wallH - 0.25);
    if (Math.abs(px - w / 2) < 0.45 && py < 1.4) continue;
    B.box(px, py, zf + 0.02, 0.24, 0.13, 0.05, k % 2 ? S.wall2 : shade(S.wall, 0.08));
  }
  B.box(w / 2, 0.09, zf + 0.012, x1 - x0, 0.18, 0.03, S.wall2);
  // corner trims
  for (const x of [x0, x1]) B.box(x, wallH / 2, zf, 0.08, wallH, 0.08, S.trim);
  // roof slabs
  const thick = S.thatch ? 0.24 : 0.13;
  const roofC = S.roof;
  for (const side of [1, -1]) {
    const oh = side > 0 ? 0.2 : 0.32;
    const run = half + oh, len = Math.hypot(run, run * slope);
    const ang = Math.atan(slope) * side;
    const cz = zc + side * run / 2, cy = ridge - slope * run / 2 + thick / 2 - 0.02;
    B.box(w / 2, cy, cz, w + 0.5, thick, len, roofC, { rx: ang, grad: [ridge - rise - 0.3, ridge, 0.8] });
    if (!S.thatch) {
      // shingle courses
      for (let k = 1; k < 6; k++) {
        const t = k / 6;
        const zz = zc + side * run * t, yy = ridge - slope * run * t + thick + 0.005 - 0.02;
        B.box(w / 2, yy, zz, w + 0.5, 0.02, 0.05, shade(roofC, -0.18), { rx: ang });
      }
    }
    if (winter) {
      const sr = run * 0.82, sl = Math.hypot(sr, sr * slope);
      B.box(w / 2, ridge - slope * sr / 2 + thick + 0.02, zc + side * sr / 2, w + 0.46, 0.08, sl, '#f4f7fa', { rx: ang });
    }
  }
  B.box(w / 2, ridge + thick * 0.6, zc, w + 0.54, 0.1, 0.16, shade(roofC, S.thatch ? -0.1 : 0.15));
  // chimney
  const cx = b.kind === 'shop' ? w - 1 : w * 0.72;
  const cz = zc - half * 0.4;
  const ctop = ridge + 0.55;
  B.box(cx, (wallH + ctop) / 2, cz, 0.32, ctop - wallH, 0.32, b.kind === 'bram' ? '#5a514a' : '#a3604a');
  B.box(cx, ctop, cz, 0.4, 0.1, 0.4, '#6a4a3a');
  if (winter) B.box(cx, ctop + 0.07, cz, 0.4, 0.05, 0.4, '#f4f7fa');
  b._chimney = { x: cx, y: (cz - d) - (ctop + 0.15) / PH, gz: cz - d };
  // door
  const dw = b.kind === 'shop' ? 0.8 : 0.62, dh = 1.32;
  B.box(w / 2, dh / 2 + 0.03, zf + 0.025, dw + 0.16, dh + 0.1, 0.05, S.trim);
  B.box(w / 2, dh / 2, zf + 0.05, dw, dh, 0.05, S.door);
  B.box(w / 2, dh * 0.86, zf + 0.08, dw * 0.8, 0.03, 0.02, shade(S.door, -0.15));
  B.ball(w / 2 + dw / 2 - 0.1, dh * 0.48, zf + 0.09, 0.035, '#d9c27a', 0);
  B.box(w / 2, 0.05, zf + 0.22, dw + 0.4, 0.1, 0.34, '#a8a298');
  if (b.kind === 'shop') Gl.box(w / 2, dh * 0.72, zf + 0.08, dw * 0.7, 0.36, 0.02, '#ffffff');
  // windows
  const win = (cxw, cyw, ww, wh, round) => {
    if (round) {
      B.cyl(cxw, cyw, zf + 0.03, ww / 2 + 0.06, ww / 2 + 0.06, 0.05, S.trim, 14, { rx: Math.PI / 2 });
      Gl.cyl(cxw, cyw, zf + 0.06, ww / 2, ww / 2, 0.02, '#ffffff', 14, { rx: Math.PI / 2 });
      B.box(cxw, cyw, zf + 0.075, 0.035, ww, 0.02, S.trim);
    } else {
      B.box(cxw, cyw, zf + 0.03, ww + 0.12, wh + 0.12, 0.05, S.trim);
      Gl.box(cxw, cyw, zf + 0.06, ww, wh, 0.02, '#ffffff');
      B.box(cxw, cyw, zf + 0.075, 0.035, wh, 0.02, S.trim);
      B.box(cxw, cyw, zf + 0.075, ww, 0.035, 0.02, S.trim);
      B.box(cxw, cyw - wh / 2 - 0.07, zf + 0.08, ww + 0.2, 0.05, 0.12, S.trim);
    }
    if (!winter && b.kind !== 'bram' && b.kind !== 'shop') {
      const by = cyw - wh / 2 - 0.16;
      B.box(cxw, by, zf + 0.12, ww + 0.1, 0.13, 0.16, '#8a5a3a');
      const fl = SEASON[season].flowers;
      for (let k = 0; k < 5; k++) B.ball(cxw - ww / 2 + 0.05 + k * (ww / 4.4), by + 0.1, zf + 0.14 + (k % 2) * 0.04, 0.055, k % 2 ? '#5a9a4a' : fl[k % fl.length], 0);
    }
  };
  const wy = wallH * 0.58;
  if (b.kind === 'shop') {
    win(0.95, wy, 1.15, 0.72);
    win(w - 0.95, wy, 1.15, 0.72);
    // goods in the windows
    for (let k = 0; k < 4; k++) {
      B.ball(0.62 + k * 0.22, wy - 0.22, zf + 0.04, 0.07, ['#c9c24a', '#b4442f', '#e3c04b', '#6f8f6a'][k], 0);
      B.box(w - 1.3 + k * 0.2, wy - 0.18, zf + 0.04, 0.11, 0.22, 0.04, ['#c26a44', '#4c79b8', '#e9e1d0', '#8a5a3a'][k]);
    }
    // striped awnings over the windows
    for (const ax of [0.95, w - 0.95]) {
      const n = 7, aw = 1.5;
      for (let k = 0; k < n; k++) {
        const x = ax - aw / 2 + (k + 0.5) * aw / n;
        B.box(x, wallH * 0.9 - 0.13, zf + 0.26, aw / n, 0.04, 0.55, k % 2 ? '#f2ede2' : '#3f6b57', { rx: 0.5 });
        B.ball(x, wallH * 0.9 - 0.27, zf + 0.5, aw / n / 2, k % 2 ? '#f2ede2' : '#3f6b57', 0, { sy: 0.5, sz: 0.4 });
      }
    }
    out.extra.push(textPlane(textTex.shop, 1.5, 0.32, w / 2, wallH * 0.93, zf + 0.09, '#2f4a3e'));
  } else if (S.studio) {
    win(0.85, wy + 0.05, 0.95, 0.8);
    win(w - 0.6, wy, 0.48, 0.55);
  } else if (S.round) {
    win(0.62, wy, 0.48, 0.48, true);
    win(w - 0.62, wy, 0.48, 0.48, true);
  } else {
    win(0.66, wy, 0.52, 0.56);
    win(w - 0.66, wy, 0.52, 0.56);
  }
  if (b.kind === 'juniper') out.extra.push(textPlane(textTex.leaflet, 0.6, 0.34, w - 0.55, 0.42, zf + 0.06, '#f4efe0'));
  if (b.kind === 'bram') {
    B.ball(0.35, 0.85, zf + 0.12, 0.11, '#d9502f', 1, { sy: 1.2 });
    B.box(0.35, 0.85, zf + 0.12, 0.2, 0.05, 0.2, '#f2ede2');
    B.add(new THREE.TorusGeometry(0.16, 0.06, 6, 14), '#b89a62', M(w - 0.32, 0.07, zf + 0.3, Math.PI / 2, 0, 0));
  }
  if (b.kind === 'hollis') {
    const c = winter ? '#6b7f6a' : season === 'autumn' ? '#c9722f' : '#4f8a45';
    for (let k = 0; k < 12; k++) B.ball(w / 2 - 0.46 - hash2(k, 1, 2) * 0.12, 0.15 + k * 0.13, zf + 0.06, 0.08, k % 3 ? c : shade(c, 0.12), 0);
  }
  out.solid = B.geometry();
  out.glass = Gl.empty ? null : Gl.geometry();
  out.chimneyTop = new THREE.Vector3(cx, ctop + 0.1, cz);
  return out;
}

function textPlane(tex, w, h, x, y, z, bg) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex, color: '#ffffff' }));
  m.position.set(x, y, z);
  m.userData.bg = bg;
  return m;
}

function lighthouseModel(b, season, mats) {
  const B = new Build(), Gl = new Build();
  const cx = b.w / 2, cz = b.h / 2;
  const winter = season === 'winter';
  B.cyl(cx, 0.0, cz, 1.0, 1.08, 1.0, '#9a948a', 12);
  B.cyl(cx, 0.52, cz, 1.02, 1.02, 0.08, '#b2aca2', 12);
  const y0 = 0.5, y1 = 5.4, r0 = 0.8, r1 = 0.5;
  const rAt = (y) => r0 + (r1 - r0) * (y - y0) / (y1 - y0);
  B.cyl(cx, (y0 + y1) / 2, cz, r1, r0, y1 - y0, '#f2efe8', 18);
  for (const [a, bnd] of [[1.9, 2.55], [3.6, 4.25]]) B.cyl(cx, (a + bnd) / 2, cz, rAt(bnd) + 0.012, rAt(a) + 0.012, bnd - a, '#b8443a', 18);
  // door and a window
  B.box(cx, 0.62, cz + 0.78, 0.5, 1.15, 0.12, '#3c4a56');
  B.box(cx, 1.22, cz + 0.79, 0.62, 0.08, 0.14, '#d8d2c4');
  B.box(cx, 3.05, cz + rAt(3.05) + 0.01, 0.22, 0.34, 0.06, '#43525e');
  // gallery, rail, lantern room, cap
  B.cyl(cx, y1 + 0.05, cz, 0.78, 0.7, 0.12, '#2f3438', 18);
  for (let k = 0; k < 16; k++) {
    const a = k / 16 * TAU;
    B.box(cx + Math.cos(a) * 0.72, y1 + 0.3, cz + Math.sin(a) * 0.72, 0.03, 0.42, 0.03, '#2f3438');
  }
  B.add(new THREE.TorusGeometry(0.72, 0.022, 4, 28), '#2f3438', M(cx, y1 + 0.5, cz, Math.PI / 2, 0, 0));
  Gl.cyl(cx, y1 + 0.5, cz, 0.42, 0.42, 0.72, '#ffffff', 14);
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * TAU;
    B.box(cx + Math.cos(a) * 0.43, y1 + 0.5, cz + Math.sin(a) * 0.43, 0.035, 0.74, 0.035, '#2f3438');
  }
  B.cone(cx, y1 + 1.12, cz, 0.56, 0.52, '#2f3438', 16);
  B.ball(cx, y1 + 1.42, cz, 0.07, '#2f3438', 1);
  if (winter) B.cone(cx, y1 + 1.2, cz, 0.42, 0.36, '#f4f7fa', 16);
  const lampY = y1 + 0.5;
  b._lamp = { x: cx, y: (cz - b.h) - lampY / PH };
  return { solid: B.geometry(), glass: Gl.geometry(), extra: [], lamp: new THREE.Vector3(cx, lampY, cz), lighthouse: true };
}

// ------------------------------------------------------------------ props
// Returns a merged geometry in local space (origin on the ground at the prop's anchor), or null.
export function propGeometry(o, season) {
  const B = new Build();
  const snow = season === 'winter';
  switch (o.type) {
    case 'fence': {
      const c = '#9a7a52', p = '#8a6a44';
      B.box(0, 0.32, 0, 0.11, 0.64, 0.11, p, { grad: [0, 0.64, 0.8] });
      if (o.h) { B.box(0, 0.22, 0, 1.0, 0.07, 0.05, c); B.box(0, 0.46, 0, 1.0, 0.07, 0.05, c); }
      else { B.box(0, 0.22, 0, 0.05, 0.07, 1.0, c); B.box(0, 0.46, 0, 0.05, 0.07, 1.0, c); }
      if (snow) B.box(0, 0.66, 0, 0.13, 0.05, 0.13, '#f4f7fa');
      return B.geometry();
    }
    case 'bench': {
      const wood = '#9a6a40';
      for (const x of [-0.3, 1.3]) for (const z of [-0.12, 0.12]) B.box(x, 0.22, z, 0.07, 0.44, 0.07, '#3a3a3a');
      B.box(0.5, 0.46, 0, 1.85, 0.07, 0.42, wood);
      for (let k = 0; k < 3; k++) B.box(0.5, 0.465, -0.14 + k * 0.14, 1.85, 0.075, 0.02, '#7a5030');
      B.box(0.5, 0.78, -0.2, 1.85, 0.28, 0.06, '#8a5c36', { rx: -0.15 });
      for (const x of [-0.3, 1.3]) B.box(x, 0.66, -0.2, 0.07, 0.42, 0.05, '#3a3a3a');
      if (snow) B.box(0.5, 0.51, 0, 1.8, 0.04, 0.38, '#f4f7fa');
      return B.geometry();
    }
    case 'lamp':
    case 'lantern_post': {
      B.cyl(0, 0.05, 0, 0.09, 0.11, 0.1, '#2f3438', 8);
      B.cyl(0, 0.95, 0, 0.035, 0.045, 1.9, '#2f3438', 6);
      B.box(0.12, 1.9, 0, 0.26, 0.04, 0.04, '#2f3438');
      B.box(0.24, 1.97, 0, 0.26, 0.04, 0.26, '#2f3438');
      B.box(0.24, 1.6, 0, 0.2, 0.04, 0.2, '#2f3438');
      for (const [dx, dz] of [[-0.1, -0.1], [0.1, -0.1], [-0.1, 0.1], [0.1, 0.1]]) B.box(0.24 + dx, 1.78, dz, 0.025, 0.34, 0.025, '#2f3438');
      if (snow) B.box(0.24, 2.01, 0, 0.27, 0.04, 0.27, '#f4f7fa');
      return B.geometry();
    }
    case 'sign': {
      B.box(0, 0.62, 0, 0.1, 1.24, 0.1, '#6a4a30');
      B.box(0, 1.32, 0, 1.36, 0.46, 0.08, '#7a5636');
      B.box(0, 1.32, 0.045, 1.26, 0.38, 0.02, '#a77a4e');
      if (snow) B.box(0, 1.57, 0, 1.36, 0.05, 0.1, '#f4f7fa');
      return B.geometry();
    }
    case 'board': {
      for (const x of [-0.48, 0.48]) B.box(x, 0.68, 0, 0.09, 1.36, 0.09, '#6a4a30');
      B.box(0, 1.08, 0, 1.24, 0.78, 0.07, '#8a6040');
      B.box(0, 1.08, 0.04, 1.14, 0.68, 0.02, '#b88a5a');
      B.box(-0.28, 1.12, 0.055, 0.36, 0.46, 0.01, '#f4efe0');
      B.box(0.18, 1.22, 0.055, 0.42, 0.28, 0.01, '#f6e3a8');
      B.box(0.2, 0.88, 0.055, 0.34, 0.2, 0.01, '#e9f0f4');
      for (const [x, y] of [[-0.28, 1.32], [0.18, 1.33], [0.2, 0.96]]) B.ball(x, y, 0.07, 0.025, '#c8443a', 0);
      B.add(prismGeo(-0.72, 0.72, -0.2, 0.2, 1.47, 1.68), '#5a3a26');
      if (snow) B.add(prismGeo(-0.7, 0.7, -0.18, 0.18, 1.6, 1.71), '#f4f7fa');
      return B.geometry();
    }
    case 'well': {
      B.cyl(0, 0.3, 0, 0.55, 0.58, 0.6, '#9a978e', 14, { grad: [0, 0.6, 0.8] });
      for (let k = 0; k < 14; k++) {
        const a = k / 14 * TAU;
        B.box(Math.cos(a) * 0.57, 0.15 + (k % 2) * 0.25, Math.sin(a) * 0.57, 0.2, 0.12, 0.06, '#8a877f', { ry: -a + Math.PI / 2 });
      }
      B.cyl(0, 0.6, 0, 0.44, 0.44, 0.02, '#26323a', 14);
      for (const x of [-0.46, 0.46]) B.box(x, 1.0, 0, 0.09, 1.0, 0.09, '#6a4a30');
      B.box(0, 1.18, 0, 0.92, 0.06, 0.06, '#5a3a26');
      B.add(prismGeo(-0.62, 0.62, -0.5, 0.5, 1.45, 1.85), '#7a4a3a');
      if (snow) B.add(prismGeo(-0.6, 0.6, -0.42, 0.42, 1.62, 1.88), '#f4f7fa');
      B.box(0, 0.95, 0, 0.015, 0.45, 0.015, '#b89a62');
      B.cyl(0, 0.72, 0, 0.08, 0.07, 0.14, '#8a6040', 8);
      return B.geometry();
    }
    case 'crates': {
      for (const [x, y, z, s] of [[-0.25, 0, 0, 0.52], [0.24, 0, 0.04, 0.44], [-0.06, 0.52, 0, 0.42]]) {
        B.box(x, y + s / 2, z, s, s, s, '#a4784a', { grad: [y, y + s, 0.82] });
        B.box(x, y + s / 2, z + s / 2 + 0.005, s * 0.92, 0.05, 0.01, '#7a5634', { rz: 0.7 });
      }
      if (snow) B.box(-0.06, 0.96, 0, 0.44, 0.04, 0.44, '#f4f7fa');
      return B.geometry();
    }
    case 'bollard': {
      B.cyl(0, 0.24, 0, 0.12, 0.13, 0.48, '#5a4636', 10);
      B.cyl(0, 0.5, 0, 0.15, 0.13, 0.06, '#6c5644', 10);
      return B.geometry();
    }
    case 'bed': {
      B.box(0, 0.12, 0, 0.98, 0.24, 0.62, '#6e4e34');
      B.box(0, 0.24, 0, 0.88, 0.02, 0.52, snow ? '#f2f6f8' : '#5d4330');
      if (snow) return B.geometry();
      const fc = SEASON[season].flowers;
      for (let k = 0; k < 4; k++) {
        const x = -0.33 + k * 0.22;
        for (const z of [-0.12, 0.12]) {
          B.box(x, 0.38, z, 0.025, 0.3, 0.025, '#4f8a45');
          B.ball(x - 0.05, 0.32, z, 0.05, '#5a9a4a', 0, { sy: 0.5 });
          B.ball(x, 0.55, z, 0.07, fc[(k + (o.hue || 0) + (z > 0 ? 1 : 0)) % fc.length], 1, { sy: 0.8 });
        }
      }
      return B.geometry();
    }
  }
  return null;
}

// Bridges, the broken footbridge and the pier.
export function plankGeometry(map, season, hAt) {
  const B = new Build();
  const W = map.w;
  const pl = (x, y) => map.in(x, y) && map.plank[map.i(x, y)];
  for (let y = 0; y < map.h; y++) for (let x = 0; x < W; x++) {
    const p = map.plank[y * W + x];
    if (!p) continue;
    const top = DECK[p];
    const horiz = map.isLand(x - 1, y) || map.isLand(x + 1, y) || (pl(x - 1, y) && map.isLand(x - 2, y)) || (pl(x + 1, y) && map.isLand(x + 2, y));
    const broken = p === PLANK.BROKEN;
    for (let k = 0; k < 4; k++) {
      if (broken && hash2(x, y, k) < 0.55) continue;
      const c = k % 2 ? '#a87c52' : '#b98d60';
      if (horiz) B.box(x + 0.125 + k * 0.25, top - 0.04, y + 0.5, 0.23, 0.08, 1.0, c);
      else B.box(x + 0.5, top - 0.04, y + 0.125 + k * 0.25, 1.0, 0.08, 0.23, c);
    }
    if (season === 'winter' && !broken && hash2(x, y, 8) < 0.35) B.box(x + 0.2 + hash2(x, y, 9) * 0.6, top + 0.004, y + 0.2 + hash2(x, y, 10) * 0.6, 0.2 + hash2(x, y, 11) * 0.2, 0.008, 0.16, '#e8eef2');
    // beams underneath
    if (horiz) { B.box(x + 0.5, top - 0.13, y + 0.1, 1, 0.1, 0.1, '#6a4a30'); B.box(x + 0.5, top - 0.13, y + 0.9, 1, 0.1, 0.1, '#6a4a30'); }
    else { B.box(x + 0.1, top - 0.13, y + 0.5, 0.1, 0.1, 1, '#6a4a30'); B.box(x + 0.9, top - 0.13, y + 0.5, 0.1, 0.1, 1, '#6a4a30'); }
    const posts = p === PLANK.PIER ? y % 2 === 0 : (y + x) % 2 === 0;
    const sides = horiz ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]];
    for (const [dx, dy] of sides) {
      if (pl(x + dx, y + dy)) continue;
      const ex = x + 0.5 + dx * 0.5, ey = y + 0.5 + dy * 0.5;
      if (posts) B.cyl(ex, top - 0.6, ey, 0.07, 0.08, 1.6, '#5a4030', 7);
      if (p !== PLANK.PIER && !broken) {
        // hand rail
        if (horiz) B.box(x + 0.5, top + 0.45, ey, 1.0, 0.06, 0.06, '#8a6440');
        else B.box(ex, top + 0.45, y + 0.5, 0.06, 0.06, 1.0, '#8a6440');
        if (posts) B.box(ex, top + 0.22, ey, 0.08, 0.46, 0.08, '#7a5636');
      }
    }
  }
  return B.empty ? null : B.geometry();
}

// ------------------------------------------------------------------ boats
function hullShape(len, beam, bow) {
  const s = new THREE.Shape();
  const h = len / 2, b = beam / 2;
  s.moveTo(-h, -b * 0.9);
  s.lineTo(h - bow, -b);
  s.quadraticCurveTo(h, -b * 0.6, h + 0.05, 0);
  s.quadraticCurveTo(h, b * 0.6, h - bow, b);
  s.lineTo(-h, b * 0.9);
  s.quadraticCurveTo(-h - 0.12, 0, -h, -b * 0.9);
  return s;
}
function hull(B, len, beam, bow, y0, y1, color, grow = 0) {
  const g = new THREE.ExtrudeGeometry(hullShape(len + grow, beam + grow, bow), { depth: y1 - y0, bevelEnabled: false, curveSegments: 6 });
  B.add(g, color, M(0, y0, 0, -Math.PI / 2, 0, 0), { flat: true });
}
export function houseboatGeometry(season) {
  const B = new Build(), Gl = new Build();
  hull(B, 3.6, 1.5, 0.5, -0.4, 0.12, '#3e5a6e');
  hull(B, 3.6, 1.5, 0.5, 0.12, 0.24, '#e9e1d0', 0.02);
  B.box(0, 0.27, 0, 3.1, 0.06, 1.3, '#7a5636');
  B.box(-0.15, 0.85, -0.05, 2.2, 1.1, 1.05, '#d8c49a', { grad: [0.3, 1.4, 0.85] });
  for (let y = 0.42; y < 1.38; y += 0.16) B.box(-0.15, y, 0.475, 2.2, 0.015, 0.01, '#b8a274');
  for (const x of [-0.85, -0.25]) {
    B.cyl(x, 0.95, 0.48, 0.17, 0.17, 0.04, '#f4efe0', 12, { rx: Math.PI / 2 });
    Gl.cyl(x, 0.95, 0.5, 0.13, 0.13, 0.02, '#ffffff', 12, { rx: Math.PI / 2 });
  }
  B.box(0.5, 0.72, 0.48, 0.42, 0.88, 0.04, '#2f5a4a');
  B.ball(0.64, 0.72, 0.51, 0.025, '#d9c27a', 0);
  B.box(-0.15, 1.45, -0.05, 2.45, 0.08, 1.3, '#5a4a3a', { rx: 0.05 });
  if (season === 'winter') B.box(-0.15, 1.5, -0.05, 2.4, 0.04, 1.25, '#f4f7fa', { rx: 0.05 });
  B.cyl(0.75, 1.75, -0.3, 0.05, 0.05, 0.6, '#2f3438', 6);
  for (const x of [-1.45, 1.3]) {
    B.cyl(x, 0.4, 0.35, 0.1, 0.08, 0.2, '#b0663a', 8);
    B.ball(x, 0.56, 0.35, 0.15, season === 'winter' ? '#6b7f6a' : '#4f8a45', 1, { sy: 0.7 });
  }
  return { solid: B.geometry(), glass: Gl.geometry() };
}
export function ferryGeometry(season) {
  const B = new Build(), Gl = new Build();
  hull(B, 3.0, 1.3, 0.6, -0.36, -0.08, '#b8443a');
  hull(B, 3.0, 1.3, 0.6, -0.08, 0.36, '#f2efe8', 0.01);
  hull(B, 3.0, 1.3, 0.6, 0.14, 0.22, '#2f5a7a', 0.03);
  B.box(-0.1, 0.38, 0, 2.6, 0.04, 1.15, '#d8d0c0');
  B.box(-0.25, 0.8, 0, 1.25, 0.8, 0.95, '#e9e1d0', { grad: [0.4, 1.2, 0.85] });
  for (const x of [-0.6, -0.1]) Gl.box(x, 0.92, 0.48, 0.36, 0.3, 0.02, '#ffffff');
  Gl.box(0.37, 0.92, 0, 0.02, 0.3, 0.6, '#ffffff');
  B.box(-0.25, 1.25, 0, 1.45, 0.1, 1.1, '#2f5a7a');
  if (season === 'winter') B.box(-0.25, 1.31, 0, 1.4, 0.04, 1.05, '#f4f7fa');
  B.cyl(0.15, 1.55, -0.1, 0.1, 0.12, 0.55, '#b8443a', 10);
  B.cyl(0.15, 1.85, -0.1, 0.105, 0.105, 0.08, '#2f3438', 10);
  B.box(-1.3, 0.62, 0, 0.05, 0.5, 0.05, '#2f3438');
  return { solid: B.geometry(), glass: Gl.geometry() };
}

// ------------------------------------------------------------------ text textures
export function textTexture(text, w, h, opts = {}) {
  const PX = 160;
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * PX);
  cv.height = Math.round(h * PX);
  const c = cv.getContext('2d');
  c.fillStyle = opts.bg || '#2f4a3e';
  c.fillRect(0, 0, cv.width, cv.height);
  if (opts.inner) {
    c.fillStyle = opts.inner;
    c.fillRect(cv.height * 0.08, cv.height * 0.08, cv.width - cv.height * 0.16, cv.height * 0.84);
  }
  c.fillStyle = opts.color || '#f2ead6';
  c.font = opts.font || `600 ${Math.round(cv.height * 0.52)}px Figtree, system-ui, sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, cv.width / 2, cv.height * 0.54);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
