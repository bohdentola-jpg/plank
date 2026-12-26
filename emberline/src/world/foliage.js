// Trees, palms, ferns and a camera-following grass field.
import * as THREE from 'three';
import { env, lazyMats, worldMat } from '../gfx/materials.js';
import { rng, clamp } from '../util.js';
import { texSet } from '../gfx/texgen.js';

function leafTex(kind) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), r = rng(kind.length * 7 + 3);
  const leaf = (x, y, l, w, a, col) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(w, -l * .45, 0, -l); g.quadraticCurveTo(-w, -l * .45, 0, 0); g.fill(); g.strokeStyle = 'rgba(255,255,220,.16)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -l * .9); g.stroke(); g.restore(); };
  const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;
  if (kind === 'broad') { g.strokeStyle = '#4a3a26'; for (let i = 0; i < 9; i++) { const a = r.range(-1.5, 1.5); g.lineWidth = 4; g.beginPath(); g.moveTo(256, 500); g.quadraticCurveTo(256 + a * 60, 330, 256 + Math.sin(a) * 220, 256 - Math.cos(a) * 200); g.stroke(); } for (let i = 0; i < 330; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 215; leaf(256 + Math.cos(a) * d, 262 + Math.sin(a) * d, r.range(34, 58), r.range(12, 20), r() * 6.28, hsl(r.range(78, 104), r.range(28, 46), r.range(17, 37))); } }
  else if (kind === 'needle') { for (let i = 0; i < 7; i++) { const y = 90 + i * 58; g.strokeStyle = '#4a3828'; g.lineWidth = 5; g.beginPath(); g.moveTo(256, 512); g.lineTo(256, 30); g.stroke(); } for (let i = 0; i < 1500; i++) { const y = r.range(20, 500), w = (y / 512) * 230 + 12, u = r.range(-1, 1); g.strokeStyle = hsl(r.range(110, 150), r.range(16, 30), r.range(13, 28)); g.lineWidth = r.range(2, 4); const x = 256 + u * w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + u * 34, y + r.range(8, 30)); g.stroke(); } }
  else if (kind === 'palm') { g.strokeStyle = '#7d7a3a'; g.lineWidth = 9; g.beginPath(); g.moveTo(256, 512); g.lineTo(256, 10); g.stroke(); for (let i = 0; i < 62; i++) { const y = 500 - i * 7.8, l = Math.sin(clamp((i + 4) / 68) * Math.PI) * 215 + 34; for (const s of [-1, 1]) leaf(256, y, l, 9, s * r.range(.95, 1.2), hsl(r.range(74, 98), r.range(32, 46), r.range(20, 34))); } }
  else if (kind === 'fern') { g.strokeStyle = '#5b6a2c'; g.lineWidth = 5; g.beginPath(); g.moveTo(256, 512); g.lineTo(256, 16); g.stroke(); for (let i = 0; i < 26; i++) { const y = 490 - i * 18, L = Math.sin(clamp((i + 3) / 29) * Math.PI) * 190 + 16; for (const s of [-1, 1]) for (let k = 0; k < 12; k++) leaf(256 + s * L * k / 12, y - k * L / 34, 22 * (1 - k / 15), 6, s * (.4 + (k % 2) * 1.9), hsl(r.range(82, 112), r.range(34, 52), r.range(18, 34))); } }
  else if (kind === 'banana') { const k = g.createLinearGradient(0, 0, S, 0); k.addColorStop(0, '#3f6e2c'); k.addColorStop(.48, '#5f9238'); k.addColorStop(.5, '#b7c777'); k.addColorStop(.52, '#5f9238'); k.addColorStop(1, '#3b6829'); g.fillStyle = k; g.beginPath(); g.moveTo(256, 512); g.bezierCurveTo(20, 380, 90, 120, 256, 6); g.bezierCurveTo(422, 120, 492, 380, 256, 512); g.fill(); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 16; i++) { const y = r.range(60, 460), s = r.chance(.5) ? 1 : -1; g.beginPath(); g.moveTo(256 + s * r.range(40, 90), y); g.lineTo(256 + s * 260, y - 40); g.lineTo(256 + s * 260, y - 46 - r() * 14); g.fill(); } g.globalCompositeOperation = 'source-atop'; g.strokeStyle = 'rgba(20,40,10,.25)'; for (let i = 0; i < 60; i++) { g.beginPath(); g.moveTo(256, i * 9); g.lineTo(0, i * 9 - 90); g.moveTo(256, i * 9); g.lineTo(512, i * 9 - 90); g.stroke(); } }
  else { for (let i = 0; i < 150; i++) { const x = r.range(20, 492), l = r.range(180, 480); g.strokeStyle = hsl(r.range(56, 92), r.range(28, 46), r.range(20, 42)); g.lineWidth = r.range(4, 9); g.beginPath(); g.moveTo(x, 512); g.quadraticCurveTo(x + r.range(-20, 20), 512 - l * .6, x + r.range(-80, 80), 512 - l); g.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const texes = {}; const lt = (k) => (texes[k] ||= leafTex(k));

const WIND = `{ vec3 ip=vec3(0.); 
 #ifdef USE_INSTANCING
  ip=instanceMatrix[3].xyz;
 #endif
 float ph=ip.x*.35+ip.z*.27; float k=color.r; float g=sin(uTime*1.3+ph)*.6+sin(uTime*2.9+ph*2.1+position.x*2.)*.25; transformed.x+=k*g*.11*uWind; transformed.z+=k*cos(uTime*1.1+ph)*.07*uWind; transformed.y+=k*sin(uTime*5.+position.x*6.+position.z*5.)*.012*uWind; }`;
function leafMat(kind, tint = 0xffffff) {
  const m = new THREE.MeshStandardMaterial({ map: lt(kind), alphaTest: .42, side: THREE.DoubleSide, roughness: .62, color: tint });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = env.uTime; s.uniforms.uWind = env.uWind; s.uniforms.uSnow = env.uSnow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime,uWind; attribute vec3 color; varying float vAO; varying vec3 vWN2;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vAO=color.g; vWN2=normal;' + WIND);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying float vAO; varying vec3 vWN2; uniform float uSnow;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb*=.45+.75*vAO; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.85,.92),uSnow*smoothstep(.2,.8,vWN2.y)*.8);')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
         { float tr=max(dot(-normal,directionalLights[0].direction),0.)*.55+.12*pow(max(dot(-geometryViewDir,directionalLights[0].direction),0.),3.); float sh=1.;
          #if NUM_DIR_LIGHT_SHADOWS > 0
           sh=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowIntensity,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
          #endif
          reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.05,1.1,.55)*directionalLights[0].color*tr*sh*.32; }
        #endif`);
  };
  m.customProgramCacheKey = () => 'leaf';
  return m;
}
for (const k of ['broad', 'needle', 'palm', 'fern', 'banana']) lazyMats['leaf_' + k] = () => leafMat(k);
lazyMats.leaf_dry = () => leafMat('broad', 0xd9a05a);

class Buf {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  geo(col = true) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g; }
  tube(pts, rad, seg = 7, v = 1) { // pts: Vector3[], rad(i)->r
    const rings = pts.map((p, i) => { const d = (pts[i + 1] || p).clone().sub(pts[i - 1] || p).normalize(); const a = new THREE.Vector3(1, 0, 0).cross(d); if (a.lengthSq() < .01) a.set(0, 0, 1).cross(d); a.normalize(); const b = d.clone().cross(a); return Array.from({ length: seg + 1 }, (_, k) => { const t = k / seg * 6.2832, n = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t)); return { p: p.clone().addScaledVector(n, rad(i, t)), n, u: k / seg * 1.5, v: i * v }; }); });
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < seg; k++) for (const q of [rings[i][k], rings[i][k + 1], rings[i + 1][k + 1], rings[i][k], rings[i + 1][k + 1], rings[i + 1][k]]) { this.p.push(q.p.x, q.p.y, q.p.z); this.n.push(q.n.x, q.n.y, q.n.z); this.u.push(q.u, q.v); this.c.push(1, 1, 1); }
  }
  // leaf card; centre used to round the normals
  card(o, right, up, w, h, cen, flex, bend = 0) {
    const N = right.clone().cross(up).normalize(), seg = bend ? 3 : 1; const P = (a, b) => o.clone().addScaledVector(right, a * w).addScaledVector(up, b * h).add(new THREE.Vector3(0, -bend * b * b * h, 0));
    for (let s = 0; s < seg; s++) { const b0 = s / seg, b1 = (s + 1) / seg; for (const [a, b] of [[-.5, b0], [.5, b0], [.5, b1], [-.5, b0], [.5, b1], [-.5, b1]]) { const p = P(a, b); const n = cen ? p.clone().sub(cen).normalize().lerp(N, .15).normalize() : N.clone().lerp(new THREE.Vector3(0, 1, 0), .5).normalize(); this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(a + .5, b); this.c.push(flex * (.3 + b), clamp(.35 + (cen ? p.distanceTo(cen) / 4.2 : b * .8)), 0); } }
  }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const GEN = {
  street(r) { const T = new Buf(), L = new Buf(), H = r.range(2.6, 3.4); const tp = [V(0, -.2, 0), V(.05, H * .5, .04), V(.02, H, 0), V(.1, H + 1, .1)]; T.tube(tp, (i) => [.2, .15, .12, .07][i], 8, 1.2); const c = V(0, H + 1.9, 0); for (let i = 0; i < 6; i++) { const a = i * 1.05 + r() * .4, e = V(Math.cos(a) * r.range(1, 1.7), H + r.range(1, 2.6), Math.sin(a) * r.range(1, 1.7)); T.tube([V(.02, H * .85, 0), V(e.x * .4, H + .5, e.z * .4), e], (k) => [.08, .055, .02][k], 5); } for (let i = 0; i < 46; i++) { const a = r() * 6.28, u = r.range(-.75, 1), d = Math.sqrt(1 - u * u) * r.range(.55, 1); const p = V(Math.cos(a) * d * 2.1, c.y + u * 1.7, Math.sin(a) * d * 2.1); const n = V(r.range(-1, 1), r.range(-.4, 1), r.range(-1, 1)).normalize(), rt = V(0, 1, 0).cross(n).normalize(); L.card(p.clone().addScaledVector(n.clone().cross(rt), -.7), rt, n.clone().cross(rt).normalize(), 1.7, 1.6, c, .8); } return { T, L, leaf: 'broad', col: .2, h: 5 }; },
  giant(r) { const T = new Buf(), L = new Buf(), H = r.range(13, 19), R = r.range(.55, .85); T.tube([V(0, -1, 0), V(0, .3, 0), V(.1, 1.6, 0), V(.3, H * .4, .2), V(.2, H * .75, .4), V(.5, H, .2)], (i, t) => [R * 2.1 * (1 + .45 * Math.abs(Math.sin(t * 2.5))), R * 1.7 * (1 + .4 * Math.abs(Math.sin(t * 2.5))), R * 1.05, R * .85, R * .62, R * .3][i], 15, 2.4); for (let i = 0; i < 7; i++) { const a = i * .9 + r(), h0 = H * r.range(.62, .95), e = V(Math.cos(a) * r.range(3.5, 6.2), h0 + r.range(1.5, 3.4), Math.sin(a) * r.range(3.5, 6.2)); T.tube([V(.3, h0, .3), V(e.x * .5, h0 + 1.1, e.z * .5), e], (k) => [R * .34, R * .22, .05][k], 6); const c = e.clone(); for (let j = 0; j < 17; j++) { const p = c.clone().add(V(r.range(-2.4, 2.4), r.range(-.7, 1.3), r.range(-2.4, 2.4))); const n = V(r.range(-1, 1), r.range(.2, 1), r.range(-1, 1)).normalize(), rt = V(0, 1, 0).cross(n).normalize(), up = n.clone().cross(rt); L.card(p.addScaledVector(up, -1.2), rt, up, 2.9, 2.7, c.clone().add(V(0, -1.4, 0)), 1); } } for (let i = 0; i < 5; i++) { const a = r() * 6.28, d = r.range(1.4, 4.5); const y = H * r.range(.8, 1); T.tube([V(Math.cos(a) * d, y, Math.sin(a) * d), V(Math.cos(a) * d * .8, y * .5, Math.sin(a) * d * .9), V(Math.cos(a) * d * .75 + .2, r.range(.5, 3), Math.sin(a) * d * .8)], () => .028, 4); } return { T, L, leaf: 'broad', col: R * .95, h: H * .7 }; },
  palm(r) { const T = new Buf(), L = new Buf(), H = r.range(6, 9.5), b = r.range(.6, 2.2); const pts = Array.from({ length: 8 }, (_, i) => V(b * (i / 7) ** 2, H * i / 7 - .2, 0)); T.tube(pts, (i) => .2 - .012 * i + (i === 0 ? .08 : 0) + (i % 2) * .012, 9, 1.6); const top = pts[7]; for (let i = 0; i < 19; i++) { const a = i * 2.4 + r() * .3, el = r.range(-.15, 1.0), d = V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), rt = V(-Math.sin(a), 0, Math.cos(a)); L.card(top.clone(), rt, d, 1.45, r.range(2.9, 3.7), null, 1.6, r.range(.32, .62)); } return { T, L, leaf: 'palm', col: .19, h: H }; },
  pine(r) { const T = new Buf(), L = new Buf(), H = r.range(9, 14); T.tube([V(0, -.5, 0), V(.05, H * .5, 0), V(0, H, 0)], (i) => [.27, .16, .03][i], 7, 3); const tiers = 11; for (let i = 0; i < tiers; i++) { const f = i / tiers, y = H * (.16 + f * .82), l = (1 - f) * 2.7 + .5, n = 7 - Math.floor(f * 3); for (let k = 0; k < n; k++) { const a = k / n * 6.28 + i * 1.7, d = V(Math.cos(a), -.18 - .1 * r(), Math.sin(a)).normalize(), rt = V(-Math.sin(a), 0, Math.cos(a)); L.card(V(0, y, 0), rt, d, l * .95, l * 1.12, V(0, y - 1.6, 0), .35, .16); } } return { T, L, leaf: 'needle', col: .24, h: H * .6 }; },
  bush(r) { const L = new Buf(), c = V(0, .3, 0); for (let i = 0; i < 15; i++) { const a = r() * 6.28, n = V(Math.cos(a), r.range(.1, .8), Math.sin(a)).normalize(), rt = V(0, 1, 0).cross(n).normalize(), up = n.clone().cross(rt).negate(); if (up.y < 0) up.negate(); L.card(V(Math.cos(a) * .3, -.12, Math.sin(a) * .3), rt, up.add(n.multiplyScalar(.5)).normalize(), 1.2, r.range(.9, 1.4), c, .5); } return { L, leaf: 'broad', soft: [1.2, 1.1] }; },
  fern(r) { const L = new Buf(); for (let i = 0; i < 11; i++) { const a = i * 2.4, el = r.range(.4, 1.1), d = V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)); L.card(V(0, -.05, 0), V(-Math.sin(a), 0, Math.cos(a)), d, .6, r.range(1, 1.6), null, .7, .5); } return { L, leaf: 'fern' }; },
  banana(r) { const T = new Buf(), L = new Buf(); T.tube([V(0, -.2, 0), V(.05, 1.3, 0), V(0, 2, .05)], (i) => [.13, .1, .06][i], 7); for (let i = 0; i < 9; i++) { const a = i * 2.4, el = r.range(.35, 1.25), d = V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)); L.card(V(0, 1.7, 0), V(-Math.sin(a), 0, Math.cos(a)), d, .85, r.range(1.8, 2.5), null, 1.1, .45); } return { T, L, leaf: 'banana', col: .1, h: 2 }; },
  dead(r) { const T = new Buf(), H = r.range(4, 7); T.tube([V(0, -.4, 0), V(.1, H * .5, .1), V(-.1, H, .2)], (i) => [.26, .16, .03][i], 7, 2); for (let i = 0; i < 7; i++) { const a = r() * 6.28, y = H * r.range(.35, .9); T.tube([V(.05, y, .1), V(Math.cos(a) * .9, y + .7, Math.sin(a) * .9), V(Math.cos(a) * 1.7, y + r.range(.6, 1.7), Math.sin(a) * 1.7)], (k) => [.08, .045, .012][k], 5); } return { T, col: .22, h: 4 }; },
};

export class Foliage {
  constructor(world) { this.w = world; this.items = new Map(); this.proto = {}; }
  add(kind, x, y, z, s = 1, o = {}) {
    const v = o.v ?? this.w.r.int(0, kind === 'giant' || kind === 'street' ? 2 : 1), id = kind + v; const pr = (this.proto[id] ||= GEN[kind](rng(v * 91 + kind.length * 13 + 5)));
    if (pr.col && !o.nc) this.w.phys.add(x, y - .3, z, pr.col * 1.8 * s, pr.h * s, pr.col * 1.8 * s, 0, { surf: 'wood', noNav: true });
    if (pr.soft) this.w.phys.add(x, y, z, pr.soft[0] * s, pr.soft[1] * s, pr.soft[0] * s, 0, { soft: true, surf: 'dirt' });
    const cs = 45, key = id + '|' + Math.floor(x / cs) + '|' + Math.floor(z / cs); let l = this.items.get(key); if (!l) this.items.set(key, l = { id, leaf: o.dry ? 'dry' : pr.leaf, m: [] });
    l.m.push(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), this.w.r() * 6.28), V(s, s * this.w.r.range(.9, 1.12), s)));
  }
  build() {
    const G = {};
    for (const l of this.items.values()) {
      const pr = this.proto[l.id], g = (G[l.id] ||= { T: pr.T && this.bark(pr.T), L: pr.L?.geo() });
      for (const [geo, mat] of [[g.T, 'bark'], [g.L, 'leaf_' + l.leaf]]) { if (!geo) continue; const m = new THREE.InstancedMesh(geo, worldMat(mat), l.m.length); l.m.forEach((M, i) => m.setMatrixAt(i, M)); m.castShadow = true; m.receiveShadow = true; m.computeBoundingSphere(); m.computeBoundingBox(); this.w.group.add(m); }
    }
  }
  bark(T) { return T.geo(); }
}

// Instanced blades that wrap around the camera and sample the terrain height.
export class Grass {
  constructor(renderer, world, T, o = {}) {
    const N = 256, B = world.bounds, W = B.x1 - B.x0, D = B.z1 - B.z0, d = new Uint16Array(N * N * 4), hf = THREE.DataUtils.toHalfFloat;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = B.x0 + (i + .5) / N * W, z = B.z0 + (j + .5) / N * D, k = (j * N + i) * 4; d[k] = hf(T.h(x, z)); d[k + 1] = hf(o.density(x, z)); d[k + 2] = hf(0); d[k + 3] = hf(1); }
    const tex = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.HalfFloatType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    const g = new THREE.InstancedBufferGeometry(), p = [], u = [], n = []; for (const a of [0, 1.05, 2.1]) { const c = Math.cos(a) * .38, s = Math.sin(a) * .38; for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { p.push(x * c, y * .62, x * s); u.push(x * .5 + .5, y); n.push(0, 1, 0); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    const cnt = o.count || 9000, L = o.size || 44, a = new Float32Array(cnt * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('iO', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = cnt;
    const m = new THREE.MeshStandardMaterial({ map: lt('blade'), alphaTest: .4, side: THREE.DoubleSide, roughness: .85, color: o.color || 0xffffff });
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { tH: { value: tex }, uB: { value: new THREE.Vector4(B.x0, B.z0, W, D) }, uL: { value: L }, uTime: env.uTime, uWind: env.uWind });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute vec4 iO; uniform sampler2D tH; uniform vec4 uB; uniform float uL,uTime,uWind; varying float vH;')
        .replace('#include <begin_vertex>', `vec2 gp=iO.xy*uL; gp=mod(gp-cameraPosition.xz,uL)-uL*.5+cameraPosition.xz; vec4 th=texture2D(tH,(gp-uB.xy)/uB.zw); float ds=distance(gp,cameraPosition.xz); float k=step(iO.z,th.y)*smoothstep(uL*.5,uL*.32,ds); float sc=(.5+.9*iO.w)*k*${(o.h || 1).toFixed(2)}; float an=iO.z*6.28; vec3 q=position; q.xz=mat2(cos(an),-sin(an),sin(an),cos(an))*q.xz; vH=q.y; q*=sc; float w=(sin(uTime*1.6+gp.x*.5+gp.y*.4)+.5*sin(uTime*3.7+gp.x*1.7))*.09*uWind; q.x+=w*vH*sc*1.6; vec3 transformed=vec3(gp.x,th.x-.04,gp.y)+q;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying float vH;').replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb*=.4+1.1*vH;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);'); };
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; world.group.add(this.mesh);
  }
}

// Terrain: chunked grid from a height function, blending two ground sets.
export function terrain(world, o) {
  const B = world.bounds, pad = o.pad ?? 70, step = o.step || 2, x0 = B.x0 - pad, z0 = B.z0 - pad, nx = Math.ceil((B.x1 - B.x0 + pad * 2) / step) + 1, nz = Math.ceil((B.z1 - B.z0 + pad * 2) / step) + 1;
  const H = new Float32Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = o.h(x0 + i * step, z0 + j * step);
  const h = (x, z) => { const u = clamp((x - x0) / step, 0, nx - 1.001), v = clamp((z - z0) / step, 0, nz - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * nx + i; return a + b < 1 ? H[k] + (H[k + 1] - H[k]) * a + (H[k + nx] - H[k]) * b : H[k + nx + 1] + (H[k + nx] - H[k + nx + 1]) * (1 - a) + (H[k + 1] - H[k + nx + 1]) * (1 - b); };
  const T = { h, surf: o.surf || (() => 'dirt') }; world.phys.terrain = T; world.gy = (x, z) => { const p = world.w(x, 0, z); return h(p.x, p.z) - world.T.y; };
  const C = 24, mat = worldMat(`blend:${o.a}+${o.b}`), tile = mat.userData.tile;
  for (let cj = 0; cj < nz - 1; cj += C) for (let ci = 0; ci < nx - 1; ci += C) {
    const w = Math.min(C, nx - 1 - ci), d = Math.min(C, nz - 1 - cj), p = [], n = [], u = [], c = [], mx = [], al = [], ix = [];
    for (let j = 0; j <= d; j++) for (let i = 0; i <= w; i++) { const x = x0 + (ci + i) * step, z = z0 + (cj + j) * step, y = H[(cj + j) * nx + ci + i]; const N = V(h(x - 1, z) - h(x + 1, z), 2, h(x, z - 1) - h(x, z + 1)).normalize(); p.push(x, y, z); n.push(N.x, N.y, N.z); u.push(x / tile, z / tile); const t = o.tint ? o.tint(x, z, y) : 1; c.push(t, t, t); mx.push(clamp(o.mix(x, z, y, N.y))); al.push(0, 0, 0, 255 * clamp(o.sky ? o.sky(x, z, y) : 1)); }
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const k = j * (w + 1) + i; ix.push(k, k + w + 1, k + 1, k + 1, k + w + 1, k + w + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('aMix', new THREE.Float32BufferAttribute(mx, 1)); g.setAttribute('aL', new THREE.BufferAttribute(Uint8Array.from(al), 4, true)); g.setIndex(ix); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; m.matrixAutoUpdate = false; world.group.add(m);
  }
  return T;
}

// Animated water sheet with two scrolling normal layers.
export function water(renderer, world, x0, z0, x1, z1, y, o = {}) {
  const t = texSet(renderer, 'plaster', 512); const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 1, 1); g.rotateX(-Math.PI / 2);
  const m = new THREE.MeshStandardMaterial({ color: o.color ?? 0x12302f, roughness: .06, metalness: 0, normalMap: t.normalMap, transparent: true, opacity: o.a ?? .9, envMapIntensity: 1.3 });
  m.onBeforeCompile = (s) => { s.uniforms.uTime = env.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n varying vec3 vWp; uniform float uTime; float wh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float wn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y); } float wv(vec2 p){ float t=uTime*${(o.sp ?? 1).toFixed(2)}; return wn(p*.35+t*.35)*1.2+wn(p*.9-vec2(t*.5,t*.2))*.55+wn(p*2.4+vec2(t*.7,-t*.9))*.2+wn(p*5.5-t)*.07; }`)
      .replace('#include <normal_fragment_maps>', `{ vec2 p=vWp.xz; float e=.06; float h0=wv(p); float dd=distance(vWp,cameraPosition); float k=1.5*smoothstep(260.,10.,dd)+.12; vec3 wnr=normalize(vec3((h0-wv(p+vec2(e,0.)))/e*.16*k,1.,(h0-wv(p+vec2(0.,e)))/e*.16*k)); normal=normalize((viewMatrix*vec4(wnr,0.)).xyz); }`)
      .replace('#include <opaque_fragment>', `{ float fr=pow(1.-max(dot(normal,geometryViewDir),0.),4.); diffuseColor.a=mix(diffuseColor.a*.82,1.,fr); outgoingLight+=vec3(.6,.7,.7)*smoothstep(1.62,1.85,wv(vWp.xz*1.3))*.08; }\n#include <opaque_fragment>`); };
  const mesh = new THREE.Mesh(g, m); mesh.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); mesh.renderOrder = 6; world.group.add(mesh); world.phys.waterY = y; return mesh;
}
