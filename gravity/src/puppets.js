// The athletes on screen. A body is fifteen joint positions. Running, throwing and
// celebrating write those positions with IK; a tackle hands the same joints to a Verlet
// ragdoll that collides with the gravity field. Everything is drawn with instancing.
import * as T from './three.js';
import { V, clamp, lerp, damp, smooth, flatten, perp } from './util.js';
import { roundedBox, merge } from './worldview.js';
import { ABILITIES, gear } from './teams.js';

const M = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(sx, sy, sz));
const J = { pel: 0, che: 1, hed: 2, sL: 3, sR: 4, eL: 5, eR: 6, hL: 7, hR: 8, pL: 9, pR: 10, kL: 11, kR: 12, fL: 13, fR: 14 };
const UA = 0.36, FA = 0.36, TH = 0.46, SH = 0.46;
const LINKS = [[0, 1, 0.44], [1, 2, 0.42], [1, 3, 0.36], [1, 4, 0.36], [3, 4, 0.7], [3, 5, UA], [5, 7, FA], [4, 6, UA], [6, 8, FA], [0, 9, 0.16], [0, 10, 0.16], [9, 10, 0.3], [9, 11, TH], [11, 13, SH], [10, 12, TH], [12, 14, SH], [3, 9, 0.62], [4, 10, 0.62], [3, 10, 0.72], [4, 9, 0.72], [2, 3, 0.5], [2, 4, 0.5]];

function geos() {
  const sph = (r, a = 20, b = 14, ...k) => new T.SphereGeometry(r, a, b, ...k), cap = (r, l, a = 4, b = 12) => new T.CapsuleGeometry(r, l, a, b), box = (x, y, z, r = 0.03) => roundedBox(x, y, z, r, 1), tor = (r, t, arc = Math.PI * 2, s = 20) => new T.TorusGeometry(r, t, 7, s, arc), cyl = (a, b, h, s = 14) => new T.CylinderGeometry(a, b, h, s);
  const G = {};
  // --- helmet: big shell with ear bumps and a jaw line
  G.shell = [merge([[sph(0.3, 28, 20, 0, 6.2832, 0, 1.95), M(0, 0.02, -0.02, -0.12, 0, 0, 1, 1.02, 1.12)], [sph(0.13), M(-0.225, -0.09, 0.02, 0, 0, 0, 0.55, 1.1, 1.05)], [sph(0.13), M(0.225, -0.09, 0.02, 0, 0, 0, 0.55, 1.1, 1.05)], [box(0.21, 0.05, 0.1, 0.04), M(0, -0.23, -0.12)]]), 'a', 0.16];
  G.stripe = [merge([[tor(0.306, 0.034, Math.PI * 0.98, 26), M(0, 0.03, -0.02, 0, Math.PI / 2, 0, 1.1, 1.03, 1.2)], [cyl(0.05, 0.05, 0.03), M(-0.3, -0.08, 0.02, 0, 0, Math.PI / 2)], [cyl(0.05, 0.05, 0.03), M(0.3, -0.08, 0.02, 0, 0, Math.PI / 2)]]), 'b', 0.3];
  G.visor = [merge([[new T.SphereGeometry(0.292, 26, 10, Math.PI * 0.5 - 1.05, 2.1, 1.12, 0.72), M(0, 0.02, 0.0, 0, 0, 0, 1, 1, 1.12)]]), 'v', 0.04];
  const mask = []; for (const [y, r, a] of [[-0.135, 0.3, 2.0], [-0.21, 0.285, 1.8]]) mask.push([tor(r, 0.02, a, 18), M(0, y, 0.03, Math.PI / 2, 0, Math.PI / 2 - a / 2, 1, 1.1, 1)]);
  for (const x of [-0.1, 0.1]) mask.push([cyl(0.018, 0.018, 0.13, 7), M(x, -0.17, 0.335)]); mask.push([box(0.09, 0.035, 0.03, 0.02), M(0, -0.245, 0.3)]);
  G.mask = [merge(mask), 'dark', 0.4];
  // --- bare head for the city
  G.skull = [merge([[sph(0.215, 20, 16), M(0, -0.03, 0.02, 0, 0, 0, 0.95, 1.12, 1)], [sph(0.05, 8, 8), M(-0.21, -0.05, 0.0, 0, 0, 0, 0.5, 1, 0.8)], [sph(0.05, 8, 8), M(0.21, -0.05, 0, 0, 0, 0, 0.5, 1, 0.8)], [sph(0.035, 8, 6), M(0, -0.07, 0.235)], [cyl(0.085, 0.1, 0.18), M(0, -0.27, -0.01)]]), 'skin', 0.75];
  G.eyes = [merge([[sph(0.036, 10, 8), M(-0.08, -0.01, 0.212, 0, 0, 0, 0.8, 1.35, 0.5)], [sph(0.036, 10, 8), M(0.08, -0.01, 0.212, 0, 0, 0, 0.8, 1.35, 0.5)], [box(0.045, 0.011, 0.012, 0.008), M(-0.08, 0.075, 0.222, 0, 0, 0.12)], [box(0.045, 0.011, 0.012, 0.008), M(0.08, 0.075, 0.222, 0, 0, -0.12)], [box(0.04, 0.009, 0.01, 0.006), M(0.012, -0.145, 0.212, 0, 0, 0.12)]]), 'ink', 0.25];
  G.hair0 = [merge([[sph(0.236, 18, 12, 0, 6.2832, 0, 1.45), M(0, 0.005, -0.012, -0.28, 0, 0, 1, 1.12, 1.03)]]), 'hair', 0.8];
  const curls = []; for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 1 - i / 26 * 1.05, r = Math.sqrt(1 - y * y); curls.push([sph(0.085, 7, 6), M(Math.cos(a) * r * 0.22, 0.02 + y * 0.23, Math.sin(a) * r * 0.22 - 0.04)]); }
  G.hair1 = [merge(curls), 'hair', 0.9];
  G.hair2 = [merge([[box(0.05, 0.1, 0.2, 0.04), M(0, 0.24, -0.02, -0.1)], [sph(0.226, 16, 10, 0, 6.2832, 0, 1.4), M(0, 0.0, -0.012, -0.28, 0, 0, 1, 1.1, 1.02)]]), 'hair', 0.8];
  G.hair3 = [merge([[sph(0.238, 18, 12, 0, 6.2832, 0, 1.5), M(0, 0.005, -0.015, -0.3, 0, 0, 1, 1.12, 1.04)], [cap(0.08, 0.3), M(0, -0.08, -0.25, 0.25)], [sph(0.1, 10, 8), M(0, 0.1, -0.24)]]), 'hair', 0.7];
  // --- torso: giant shoulder pads
  G.pads = [merge([[box(0.3, 0.15, 0.2, 0.12), M(0, 0.03, 0)], [sph(0.225, 20, 14), M(-0.33, 0.1, 0, 0, 0, 0.35, 1.05, 0.82, 1)], [sph(0.225, 20, 14), M(0.33, 0.1, 0, 0, 0, -0.35, 1.05, 0.82, 1)], [box(0.23, 0.16, 0.165, 0.1), M(0, -0.18, 0)]]), 'a', 0.55];
  G.padtrim = [merge([[tor(0.15, 0.045), M(0, 0.17, 0, Math.PI / 2, 0, 0, 1.15, 1, 1)], [tor(0.21, 0.026, Math.PI * 2, 22), M(-0.345, 0.075, 0, Math.PI / 2, 0.35, 0, 1.1, 1.03, 1)], [tor(0.21, 0.026, Math.PI * 2, 22), M(0.345, 0.075, 0, Math.PI / 2, -0.35, 0, 1.1, 1.03, 1)]]), 'b', 0.5];
  G.belly = [merge([[cap(0.195, 0.16, 5, 16), M(0, 0.0, 0, 0, 0, 0, 1.08, 1, 0.82)]]), 'dark', 0.7];
  G.hips = [merge([[sph(0.215, 18, 12), M(0, -0.02, 0, 0, 0, 0, 1.08, 0.82, 0.92)]]), 'c', 0.6];
  G.belt = [merge([[tor(0.205, 0.032), M(0, 0.1, 0, Math.PI / 2, 0, 0, 1.05, 0.86, 1)], [box(0.05, 0.035, 0.02, 0.015), M(0, 0.1, 0.19)]]), 'b', 0.5];
  // --- limbs: y runs from the joint (0) toward the end (-1 scaled)
  G.uarm = [merge([[cap(0.1, 0.24), M(0, -0.18, 0)]]), 'skin', 0.7, 2];
  G.farm = [merge([[cap(0.085, 0.2), M(0, -0.15, 0)]]), 'skin', 0.7, 2];
  G.band = [merge([[cyl(0.105, 0.1, 0.1), M(0, -0.03, 0)], [cyl(0.098, 0.105, 0.09), M(0, -0.25, 0)]]), 'b', 0.6, 2];
  G.hand = [merge([[box(0.085, 0.1, 0.06, 0.05), M(0, -0.42, 0)], [cap(0.032, 0.07, 3, 7), M(0.075, -0.38, 0.03, 0, 0, 0.7)]]), 'glove', 0.6, 2];
  G.thigh = [merge([[cap(0.142, 0.24), M(0, -0.2, 0, 0, 0, 0, 1, 1, 1.05)]]), 'c', 0.6, 2];
  G.knee = [merge([[sph(0.115, 14, 10), M(0, 0.0, 0.035, 0, 0, 0, 1, 1.1, 0.9)]]), 'b', 0.5, 2];
  G.shin = [merge([[cap(0.105, 0.26), M(0, -0.2, 0)]]), 'a', 0.65, 2];
  G.boot = [merge([[box(0.095, 0.075, 0.18, 0.055), M(0, -0.44, 0.06)], [cyl(0.105, 0.11, 0.1), M(0, -0.36, 0)]]), 'boot', 0.5, 2];
  G.sole = [merge([[box(0.1, 0.022, 0.19, 0.015), M(0, -0.525, 0.06)]]), 'glow', 0.5, 2];
  // --- helmet crests from the shop
  G.crest1 = [merge([[box(0.018, 0.1, 0.24, 0.015), M(0, 0.36, -0.06, -0.2)], [box(0.018, 0.07, 0.14, 0.015), M(0, 0.27, -0.27, -0.75)]]), 'b', 0.3];
  G.crest2 = [merge([[tor(0.24, 0.024, Math.PI * 2, 30), M(0, 0.47, -0.02, Math.PI / 2 - 0.15)]]), 'halo', 0.3];
  const horn = []; for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const a = i * 0.5; horn.push([sph(0.075 - i * 0.0075, 9, 7), M(s * (0.29 + i * 0.012), 0.1 + Math.sin(a) * 0.11 - i * 0.012, -0.08 - (1 - Math.cos(a)) * 0.12 + i * 0.022)]); }
  G.crest3 = [merge(horn), 'b', 0.45];
  // --- hoverboard
  G.board = [merge([[box(0.24, 0.04, 0.78, 0.035), M(0, 0, 0)], [box(0.2, 0.03, 0.14, 0.02), M(0, 0.06, 0.82, -0.5)], [box(0.2, 0.03, 0.12, 0.02), M(0, 0.05, -0.8, 0.45)]]), 'b', 0.35];
  G.jets = [merge([[box(0.27, 0.02, 0.62, 0.015), M(0, -0.055, 0)], [cyl(0.1, 0.13, 0.08), M(0, -0.09, 0.5)], [cyl(0.1, 0.13, 0.08), M(0, -0.09, -0.5)]]), 'glow', 0.3];
  G.ballh = null; delete G.ballh;
  return G;
}

let numAtlas;
function numbers() {
  if (numAtlas) return numAtlas;
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.font = '900 74px "Saira Condensed","Arial Narrow",Impact,sans-serif';
  for (let i = 0; i < 100; i++) x.fillText(String(i), (i % 10 + 0.5) * 102.4, ((i / 10 | 0) + 0.54) * 102.4, 92);
  numAtlas = new T.CanvasTexture(c); numAtlas.anisotropy = 4; return numAtlas;
}

const FX = (sh, vis) => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFx; varying vec4 vFx;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFx=aFx;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vFx; uniform vec3 uRim; uniform float uSelf;')
    .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if(vFx.x>0.01){ vec2 q=floor(mod(gl_FragCoord.xy,4.0)); float d=fract(sin(dot(q,vec2(12.98,78.23)))*43.75); if(d<vFx.x) discard; }')
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float fr=pow(1.0-clamp(dot(normalize(vViewPosition),normal),0.0,1.0),${vis ? '2.0' : '3.2'}); totalEmissiveRadiance+=uRim*fr*0.55+diffuseColor.rgb*(uSelf+vFx.y)+vFx.z*vec3(0.55,0.95,1.0)*(0.2+fr*1.6)+vFx.w*vec3(1.0,0.12,0.05)*(0.15+fr*1.8); }`);
};

export class Puppets {
  constructor(scene, cap = 16, opt = {}) {
    this.scene = scene; this.cap = cap; this.parts = {}; this.G = geos(); this.u = { uRim: { value: new T.Color(opt.rim || '#bcd0ff') }, uSelf: { value: opt.self ?? 0.02 } };
    this.fx1 = new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.fx2 = new T.InstancedBufferAttribute(new Float32Array(cap * 8), 4);
    for (const k in this.G) {
      const [g, zone, rough, two] = this.G[k];
      const m = new T.MeshStandardMaterial({ roughness: rough, metalness: zone === 'v' ? 0.9 : k === 'shell' ? 0.1 : 0 });
      if (zone === 'v') { m.envMapIntensity = 2.2; m.side = T.DoubleSide; } if (k === 'shell') m.envMapIntensity = 1.25;
      if (zone === 'glow' || zone === 'halo') { m.emissive = new T.Color('#ffffff'); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u); FX(s); s.fragmentShader = s.fragmentShader.replace('totalEmissiveRadiance+=uRim', 'totalEmissiveRadiance=diffuseColor.rgb*2.4; totalEmissiveRadiance+=uRim'); }; m.customProgramCacheKey = () => 'pg'; }
      else { m.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u); FX(s, zone === 'v'); }; m.customProgramCacheKey = () => (zone === 'v' ? 'pv' : 'pp'); }
      const gi = g; gi.setAttribute('aFx', two ? this.fx2 : this.fx1);
      const im = new T.InstancedMesh(gi, m, cap * (two || 1)); im.frustumCulled = false; im.castShadow = k !== 'eyes'; im.receiveShadow = true; im.zone = zone; im.two = !!two;
      im.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * (two || 1) * 3).fill(1), 3); im.instanceMatrix.setUsage(T.DynamicDrawUsage);
      scene.add(im); this.parts[k] = im; im.count = 0;
    }
    // jersey numbers, front and back
    const ng = new T.PlaneGeometry(0.34, 0.3, 4, 1), np = ng.attributes.position; for (let i = 0; i < np.count; i++) np.setZ(i, -(np.getX(i) ** 2) * 1.6);
    this.numUV = new T.InstancedBufferAttribute(new Float32Array(cap * 2 * 2), 2); ng.setAttribute('aUV', this.numUV);
    const nm = new T.MeshStandardMaterial({ map: numbers(), transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
    nm.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aUV;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=(uv+aUV)/10.0;'); };
    this.nums = new T.InstancedMesh(ng, nm, cap * 2); this.nums.frustumCulled = false; this.nums.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 6).fill(1), 3); scene.add(this.nums);
    // contact shadows: the read on "how high am I"
    const bg = new T.CircleGeometry(0.85, 24); this.blob = new T.InstancedMesh(bg, new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, vertexShader: 'varying vec2 p; varying float k; void main(){ p=position.xy/0.85; k=instanceMatrix[3][3]; mat4 m=instanceMatrix; m[3][3]=1.0; gl_Position=projectionMatrix*modelViewMatrix*m*vec4(position,1.0); }', fragmentShader: 'varying vec2 p; varying float k; void main(){ gl_FragColor=vec4(0.02,0.01,0.06,smoothstep(1.0,0.2,length(p))*0.5); }' }), cap); this.blob.frustumCulled = false; scene.add(this.blob);
    this.d = []; this.n = 0;
  }

  /** Register the bodies to draw. spec: { data, uni, gear } per slot. */
  setCast(list) {
    const c = new T.Color(); this.cast = list; this.n = list.length;
    this.d = list.map((s, i) => this.d[i]?.key === s.data.id ? this.d[i] : { key: s.data.id, p: Array.from({ length: 15 }, () => V()), q: Array.from({ length: 15 }, () => V()), ph: Math.random() * 6, rag: 0, blend: 1, sp: 0, lean: V(), tilt: 0, from: Array.from({ length: 15 }, () => V()), air: 0, fwd: V(0, 0, 1), up: V(0, 1, 0), pos: V() });
    for (const k in this.parts) { const im = this.parts[k], f = im.two ? 2 : 1; im.count = this.n * f; }
    this.nums.count = this.n * 2; this.blob.count = this.n;
    list.forEach((s, i) => {
      const u = s.uni, z = { a: u.a, b: u.b, c: u.c, v: u.v || '#8fe0ff', skin: s.data.skin, hair: s.data.hairCol, dark: s.casual ? s.casual[0] : '#20222e', ink: '#1a1214', glove: s.casual ? s.data.skin : u.b, boot: u.boot || '#f0ece2', glow: s.glow || u.boot || u.b, halo: '#ffd86a' };
      if (s.casual) { z.a = s.casual[1]; z.b = s.casual[2]; z.c = s.casual[3]; }
      for (const k in this.parts) { const im = this.parts[k], f = im.two ? 2 : 1; c.set(z[im.zone]); for (let q = 0; q < f; q++) im.setColorAt(i * f + q, c); im.instanceColor.needsUpdate = true; }
      const n = (s.data.num || 0) % 100; for (let q = 0; q < 2; q++) { this.numUV.setXY(i * 2 + q, n % 10, 9 - (n / 10 | 0)); this.nums.setColorAt(i * 2 + q, c.set(s.casual ? z.a : u.b)); }
      this.numUV.needsUpdate = true; this.nums.instanceColor.needsUpdate = true;
    });
  }

  /** Local-space pose (x right, y up from the feet, z forward) into d.q. */
  pose(d, a, o, dt) {
    const q = d.q, S = (i, x, y, z) => q[i].set(x, y, z);
    const sp = d.sp, run = clamp(sp / 9), spr = clamp((sp - 9) / 7);
    d.ph += dt * (2.2 + sp * 0.86); const ph = d.ph, s = Math.sin(ph), c = Math.cos(ph);
    const idle = 1 - run, br = Math.sin(o.t * 2.2 + a.i) * 0.014, air = d.air;
    let py = 0.98 - run * 0.07 + Math.abs(s) * 0.07 * run + br * idle - idle * (o.ready ? 0.2 : 0), lean = run * 0.13 + spr * 0.2 + (o.ready ? 0.35 : 0) * idle, tw = s * 0.28 * run;
    let fL, fR, hL, hR, bx = 0;
    const st = 0.36 + 0.3 * run + spr * 0.12;
    const foot = (k) => { const z = Math.sin(k) * st * run, l = Math.max(0, Math.cos(k)) * (0.2 + 0.24 * run + spr * 0.1) * run; return [z - run * 0.06, l]; };
    const [zl, ll] = foot(ph), [zr, lr] = foot(ph + Math.PI);
    fL = [0.16 + idle * 0.05, 0.05 + ll, zl + idle * 0.07]; fR = [-0.16 - idle * 0.05, 0.05 + lr, zr - idle * 0.07];
    const sw = 0.36 * run + spr * 0.12;
    hL = [0.4, 1.12 + br + run * 0.14 - s * 0.16 * run, 0.12 + run * 0.12 - s * sw]; hR = [-0.4, 1.12 + br + run * 0.14 + s * 0.16 * run, 0.12 + run * 0.12 + s * sw];
    if (idle > 0.5 && !o.ready) { hL = [0.46, 0.86, 0.06]; hR = [-0.46, 0.86, 0.06]; }
    if (o.ready && idle > 0.3) { hL = [0.3, 0.72, 0.46]; hR = [-0.3, 0.72, 0.46]; fL[0] = 0.27; fR[0] = -0.27; }
    if (air > 0.02) { // in flight: gather, reach, look for the ground
      const v = clamp((o.vUp || 0) / 10, -1, 1), k = air;
      fL = [lerp(fL[0], 0.17, k), lerp(fL[1], v > 0 ? 0.42 : 0.12, k), lerp(fL[2], v > 0 ? 0.24 : 0.24, k)]; fR = [lerp(fR[0], -0.17, k), lerp(fR[1], v > 0 ? 0.16 : 0.3, k), lerp(fR[2], -0.42, k)];
      hL = [lerp(hL[0], 0.62, k), lerp(hL[1], 1.42 - v * 0.15, k), lerp(hL[2], 0.12, k)]; hR = [lerp(hR[0], -0.62, k), lerp(hR[1], 1.42 - v * 0.15, k), lerp(hR[2], 0.12, k)]; lean += 0.1 * k;
    }
    if (o.board) { py = 0.8; lean = 0.22 + spr * 0.15; bx = 0; tw = 1.0; fL = [0.02, 0.05, 0.4]; fR = [-0.02, 0.05, -0.4]; const w = Math.sin(o.t * 2.6) * 0.06; hL = [0.5, 1.15 + w, 0.45]; hR = [-0.42, 1.2 - w, -0.45]; }
    if (o.block) { const k = Math.sin(o.t * 11) * 0.03; lean = 0.42; hL = [0.2, 1.42 + k, 0.62]; hR = [-0.2, 1.42 - k, 0.62]; }
    if (o.carry) { const k = 1 - air * 0.0; hR = [-0.25, 1.1 + br, 0.27]; }
    if (o.aim) { tw = -0.55; hR = [-0.42, 1.68, -0.12]; hL = [0.3, 1.55, 0.36]; lean = 0.02; }
    if (a.throwT < 0.5) { const u = a.throwT / 0.5, w = u < 0.3 ? u / 0.3 : 1, f = u < 0.3 ? 0 : (u - 0.3) / 0.7; tw = lerp(-0.7, 0.6, f); hR = [lerp(-0.5, 0.1, f), lerp(1.95, 1.05, f * f), lerp(-0.1 + w * 0.1, 0.62, Math.sin(f * 1.57 + 0.3))]; hL = [0.42, lerp(1.5, 1.05, u), lerp(0.4, -0.1, u)]; lean += 0.12 * f; }
    if (o.reach > 0.02) { const k = smooth(o.reach), L = o.reachAt; hL = [lerp(hL[0], L.x + 0.1, k), lerp(hL[1], L.y, k), lerp(hL[2], L.z, k)]; hR = [lerp(hR[0], L.x - 0.1, k), lerp(hR[1], L.y, k), lerp(hR[2], L.z, k)]; lean *= 1 - k * 0.6; }
    let root = 0, flip = 0;
    if (a.state === 'dive') { root = clamp(a.st / 0.16) * 1.32; hL = [0.22, 1.98, 0.22]; hR = [-0.22, 1.98, 0.22]; if (o.carry) hR = [-0.2, 1.95, 0.16]; fL = [0.15, 0.12, -0.12 + s * 0.05]; fR = [-0.15, 0.02, 0.02]; lean = 0; py = 0.96; tw = 0; }
    if (a.state === 'getup') { const k = 1 - clamp(a.st / 0.4); py = lerp(0.95, 0.5, k); lean = k * 0.95; hL = [0.3, lerp(1, 0.25, k), 0.5]; hR = [-0.3, lerp(1, 0.25, k), 0.5]; fL[2] = 0.25 * k; fR[2] = -0.5 * k; }
    if (o.cel >= 0) { // celebrations
      const t = o.t * 1; lean = 0; tw = 0;
      if (o.cel === 0) { const k = (t * 0.9) % 1, up = k < 0.45; hR = [-0.35, up ? 2.15 : 0.7, up ? 0.05 : 0.5]; hL = [0.6, up ? 1.7 : 1.1, 0.1]; py = up ? 1.0 : 0.82; lean = up ? -0.12 : 0.4; }
      else if (o.cel === 1) { const k = (t * 0.62) % 1; flip = -smooth((k - 0.15) / 0.6) * Math.PI * 2; const h = Math.sin(clamp((k - 0.12) / 0.66) * Math.PI); py = 0.95 + h * 1.5; const tk = h > 0.3 ? 1 : 0; fL = [0.15, py - 0.92 + tk * 0.45, tk * 0.3]; fR = [-0.15, py - 0.92 + tk * 0.45, tk * 0.3]; hL = [0.4, py + 0.3 + (1 - tk) * 0.6, 0.25]; hR = [-0.4, py + 0.3 + (1 - tk) * 0.6, 0.25]; }
      else if (o.cel === 2) { const b = Math.floor(t * 3.2) % 4; tw = b % 2 ? 0.4 : -0.4; hL = b < 2 ? [0.55, 1.72, 0.32] : [0.55, 0.92, 0.32]; hR = b === 0 || b === 3 ? [-0.55, 0.92, 0.32] : [-0.55, 1.72, 0.32]; py = 0.95 - (b % 2) * 0.05; }
      else { const h = 0.9 + Math.sin(t * 1.6) * 0.18; py = 0.72 + h; fL = [0.3, h + 0.22, 0.28]; fR = [-0.3, h + 0.22, 0.28]; hL = [0.5, h + 0.95, 0.3]; hR = [-0.5, h + 0.95, 0.3]; }
    }
    if (o.wave) { hR = [-0.5, 1.95, Math.sin(o.t * 7) * 0.12]; }
    // spine
    const sl = Math.sin(lean), cl = Math.cos(lean);
    S(J.pel, bx, py, 0); S(J.che, bx, py + 0.44 * cl, 0.44 * sl); S(J.hed, bx, py + 0.44 * cl + 0.42 * Math.cos(lean * 0.35), 0.44 * sl + 0.42 * Math.sin(lean * 0.35));
    const ct = Math.cos(tw), sn = Math.sin(tw), cy = q[J.che].y + 0.09, cz = q[J.che].z;
    S(J.sL, bx + 0.35 * ct, cy, cz - 0.35 * sn); S(J.sR, bx - 0.35 * ct, cy, cz + 0.35 * sn);
    const hp = o.board ? tw * 0.9 : -tw * 0.35, ch = Math.cos(hp), sh = Math.sin(hp); S(J.pL, bx + 0.15 * ch, py - 0.05, -0.15 * sh); S(J.pR, bx - 0.15 * ch, py - 0.05, 0.15 * sh);
    S(J.hL, ...hL); S(J.hR, ...hR); S(J.fL, ...fL); S(J.fR, ...fR);
    ik(q[J.sL], q[J.hL], UA, FA, q[J.eL], _p.set(0.55, -0.6, -0.75)); ik(q[J.sR], q[J.hR], UA, FA, q[J.eR], _p.set(-0.55, -0.6, -0.75));
    ik(q[J.pL], q[J.fL], TH, SH, q[J.kL], _p.set(o.board ? 0.5 : 0.12, 0, 1)); ik(q[J.pR], q[J.fR], TH, SH, q[J.kR], _p.set(o.board ? 0.3 : -0.12, 0, 1));
    if (root || flip) { const an = root + flip, cs = Math.cos(an), si = Math.sin(an), pv = flip ? py : 0.75; for (const v of q) { const y = v.y - pv, z = v.z; v.y = pv + y * cs - z * si; v.z = y * si + z * cs; } }
  }

  /** a: anything with pos/up/fwd/vel/state/st/throwT/s.d ; o: { carry, ball, ... } */
  update(list, dt, t, w, optOf) {
    const m4 = _m4;
    for (let i = 0; i < this.n; i++) {
      const a = list[i], d = this.d[i], o = optOf(a, i) || {}; o.t = t;
      if (a.out || o.hide) { this.hideOne(i); d.hid = true; continue; }
      if (d.hid || d.pos.distanceToSquared(a.pos) > 36) { d.rag = 0; d.hid = false; }
      d.pos.copy(a.pos); d.up.copy(a.up); d.fwd.copy(a.fwd);
      _r.crossVectors(a.up, a.fwd).normalize(); _f.copy(a.fwd);
      const gv = o.gv || a.vel; const vUp = gv.dot(a.up), sp = Math.sqrt(Math.max(0, gv.lengthSq() - vUp * vUp)); d.sp += (sp - d.sp) * damp(12, dt); o.vUp = vUp;
      d.air += ((a.grounded ? 0 : 1) - d.air) * damp(a.grounded ? 16 : 11, dt);
      const lat = gv.dot(_r); d.tilt += (clamp(-(lat - (d.lat || 0)) / Math.max(dt, 1e-3) * 0.006, -0.35, 0.35) * clamp(sp / 8) - d.tilt) * damp(6, dt); d.lat = lat;
      const foot = _o.copy(a.pos).addScaledVector(a.up, -0.9 + (o.board ? 0.34 : 0));
      const size = d.size = 0.96 + (a.data.size || 0.4) * 0.16;
      if (o.reachPos) { o.reachAt = _l.copy(o.reachPos).sub(foot); o.reachAt.set(o.reachAt.dot(_r), o.reachAt.dot(a.up), o.reachAt.dot(_f)).divideScalar(size); const sh = _l2.set(0, 1.5, 0.05); o.reachAt.sub(sh); const l = o.reachAt.length(); if (l > 0.72) o.reachAt.multiplyScalar(0.72 / l); o.reachAt.add(sh); }
      if (a.state === 'down') { if (!d.rag) this.startRag(d, a, foot, size, w); this.stepRag(d, a, dt, w); }
      else {
        this.pose(d, a, o, dt);
        if (d.rag) { d.rag = 0; d.blend = 0; for (let k = 0; k < 15; k++) d.from[k].copy(d.p[k]); }
        const tl = d.tilt;
        for (let k = 0; k < 15; k++) { const v = d.q[k], x = (v.x + v.y * tl) * size, y = v.y * size, z = v.z * size; d.p[k].copy(foot).addScaledVector(_r, x).addScaledVector(a.up, y).addScaledVector(_f, z); }
        if (d.blend < 1) { d.blend = Math.min(1, d.blend + dt * 3.2); const b = smooth(d.blend); for (let k = 0; k < 15; k++) d.p[k].lerpVectors(d.from[k], d.p[k], b); }
      }
      this.draw(i, a, d, o, size);
      // blob
      const gd = a.s ? a.s.d : 0.9, n = a.s ? a.s.n : a.up, k = gd > 14 ? 0.0001 : clamp(1.05 - gd * 0.05, 0.35, 1);
      _x.copy(perp(n, _l)); _z.crossVectors(n, _x); m4.makeBasis(_x.multiplyScalar(k), _z.multiplyScalar(k), _l2.copy(n)); m4.setPosition(_l.copy(a.pos).addScaledVector(n, -gd + 0.05)); this.blob.setMatrixAt(i, m4);
    }
    for (const k in this.parts) this.parts[k].instanceMatrix.needsUpdate = true;
    this.nums.instanceMatrix.needsUpdate = this.blob.instanceMatrix.needsUpdate = true; this.fx1.needsUpdate = this.fx2.needsUpdate = true;
  }

  hideOne(i) { for (const k in this.parts) { const im = this.parts[k]; if (im.two) { im.setMatrixAt(i * 2, ZERO); im.setMatrixAt(i * 2 + 1, ZERO); } else im.setMatrixAt(i, ZERO); } this.nums.setMatrixAt(i * 2, ZERO); this.nums.setMatrixAt(i * 2 + 1, ZERO); this.blob.setMatrixAt(i, ZERO); }

  draw(i, a, d, o, size) {
    const p = d.p, P = this.parts, rag = d.rag > 0, fwd = _f;
    if (rag) { fwd.crossVectors(_x.copy(p[J.sL]).sub(p[J.sR]), _y.copy(p[J.che]).sub(p[J.pel])).normalize(); if (!Number.isFinite(fwd.x) || fwd.lengthSq() < 0.1) fwd.copy(a.fwd); }
    const put = (im, k, org, y, zr, ln = 1) => { // basis from a bone axis and a forward hint
      _y.copy(y).normalize(); _z.copy(zr).addScaledVector(_y, -zr.dot(_y)); if (_z.lengthSq() < 1e-5) perp(_y, _z); else _z.normalize(); _x.crossVectors(_y, _z);
      _m4.makeBasis(_x.multiplyScalar(size), _y.multiplyScalar(size * ln), _z.multiplyScalar(size)); _m4.setPosition(org); im.setMatrixAt(k, _m4);
    };
    const chestY = _c1.copy(p[J.che]).sub(p[J.pel]), cf = _c2.crossVectors(_l.copy(p[J.sL]).sub(p[J.sR]), chestY).normalize(); if (!Number.isFinite(cf.x) || cf.lengthSq() < 0.5) cf.copy(fwd);
    put(P.pads, i, p[J.che], chestY, cf); put(P.padtrim, i, p[J.che], chestY, cf);
    if (o.casual) { P.pads.getMatrixAt(i, _m5); _m5.scale(_l.set(0.74, 0.92, 0.84)); P.pads.setMatrixAt(i, _m5); P.padtrim.getMatrixAt(i, _m5); _m5.scale(_l.set(0.74, 0.92, 0.84)); P.padtrim.setMatrixAt(i, _m5); }
    put(P.belly, i, _l.copy(p[J.che]).lerp(p[J.pel], 0.62), chestY, cf);
    const pf = _c3.crossVectors(_l.copy(p[J.pL]).sub(p[J.pR]), chestY).normalize(); put(P.hips, i, p[J.pel], chestY, pf); put(P.belt, i, p[J.pel], chestY, pf);
    // numbers on the pads
    for (let k = 0; k < 2; k++) { const s = k ? -1 : 1; if (o.casual) { this.nums.setMatrixAt(i * 2 + k, ZERO); continue; } _y.copy(chestY).normalize(); _z.copy(cf).multiplyScalar(s); _x.crossVectors(_y, _z).normalize(); _m4.makeBasis(_x.multiplyScalar(size), _y.multiplyScalar(size), _z.multiplyScalar(size)); _m4.setPosition(_l.copy(p[J.che]).addScaledVector(cf, s * 0.212 * size).addScaledVector(_l2.copy(chestY).normalize(), -0.1 * size)); this.nums.setMatrixAt(i * 2 + k, _m4); }
    // head
    const hy = _c1.copy(p[J.hed]).sub(p[J.che]).normalize(); if (!rag) hy.lerp(a.up, 0.6).normalize();
    const look = rag ? cf : o.look ? _c3.copy(o.look).sub(p[J.hed]) : a.fwd; if (!rag && o.look && look.dot(a.fwd) < 0.1 * look.length()) look.copy(a.fwd).multiplyScalar(1).addScaledVector(_l.copy(o.look).sub(p[J.hed]).normalize(), 0.5);
    const helm = !o.noHelmet, crest = o.crest || 0, hair = a.data.hair ?? 0;
    for (const k of ['shell', 'stripe', 'visor', 'mask']) helm ? put(P[k], i, p[J.hed], hy, look) : P[k].setMatrixAt(i, ZERO);
    for (let c = 1; c <= 3; c++) helm && crest === c ? put(P['crest' + c], i, p[J.hed], hy, look) : P['crest' + c].setMatrixAt(i, ZERO);
    put(P.skull, i, p[J.hed], hy, look); helm ? P.eyes.setMatrixAt(i, ZERO) : put(P.eyes, i, p[J.hed], hy, look);
    for (let c = 0; c < 4; c++) !helm && hair === c ? put(P['hair' + c], i, p[J.hed], hy, look) : P['hair' + c].setMatrixAt(i, ZERO);
    // limbs
    for (let s = 0; s < 2; s++) {
      const k = i * 2 + s, S = p[J.sL + s], E = p[J.eL + s], H = p[J.hL + s], Q = p[J.pL + s], K = p[J.kL + s], F = p[J.fL + s];
      _b1.copy(S).sub(E); put(P.uarm, k, S, _b1, cf); _b2.copy(E).sub(H); put(P.farm, k, E, _b2, cf); put(P.band, k, E, _b2, cf); put(P.hand, k, E, _b2, cf);
      _b1.copy(Q).sub(K); put(P.thigh, k, Q, _b1, pf); _b2.copy(K).sub(F); put(P.shin, k, K, _b2, pf); put(P.knee, k, K, _b2, pf);
      // feet stay flat when planted
      if (rag) { put(P.boot, k, K, _b2, pf); put(P.sole, k, K, _b2, pf); }
      else { _b1.copy(_b2).normalize().lerp(a.up, a.state === 'dive' ? 0 : 0.75).normalize(); _l2.copy(F).addScaledVector(_b1, 0.46 * size); put(P.boot, k, _l2, _b1, o.board ? _c3.copy(_r).multiplyScalar(s ? 1 : 1).addScaledVector(a.fwd, 0.4) : a.fwd); put(P.sole, k, _l2, _b1, o.board ? _c3 : a.fwd); }
    }
    if (o.board) { _l2.copy(a.pos).addScaledVector(a.up, -0.9 + 0.28); put(P.board, i, _l2, a.up, a.fwd); put(P.jets, i, _l2, a.up, a.fwd); } else { P.board.setMatrixAt(i, ZERO); P.jets.setMatrixAt(i, ZERO); }
    const g = o.fx || NOFX; this.fx1.setXYZW(i, ...g); this.fx2.setXYZW(i * 2, ...g); this.fx2.setXYZW(i * 2 + 1, ...g);
  }

  hand(i, s = 1, out = V()) { return out.copy(this.d[i].p[J.hL + s]); }
  head(i, out = V()) { return out.copy(this.d[i].p[J.hed]); }

  /* ------------------------------------------------------------- ragdoll */
  startRag(d, a, foot, size, w) {
    d.rag = 1; d.acc = 0; d.prev = d.p.map((v) => v.clone()); d.size = size;
    const imp = a.knockImp || a.vel;
    for (let k = 0; k < 15; k++) { const top = k <= 8 ? 1.25 : 0.55; d.prev[k].addScaledVector(imp, -top / 60 * 1.1).addScaledVector(V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5), 0.05); }
  }
  stepRag(d, a, dt, w) {
    const h = 1 / 60; d.acc = Math.min(d.acc + dt, 0.05); const p = d.p, o = d.prev, sm = this._smp ||= w.newSample();
    while (d.acc >= h) {
      d.acc -= h;
      const g = w.gAt(a.s ? a.s.d : 1), up = a.s ? a.s.up : a.up;
      for (let k = 0; k < 15; k++) { _l.copy(p[k]).sub(o[k]).multiplyScalar(0.985); if (_l.lengthSq() > 1) _l.setLength(1); o[k].copy(p[k]); p[k].add(_l).addScaledVector(up, -g * h * h); }
      // keep the body with its simulated twin
      _l.copy(a.pos).sub(p[J.pel]); const far = _l.length(); if (far > 0.5) for (let k = 0; k < 15; k++) { const f = Math.min(1, (far - 0.5) * 0.22); p[k].addScaledVector(_l, f); o[k].addScaledVector(_l, f * 0.9); }
      for (let it = 0; it < 5; it++) for (const [i, j, L] of LINKS) { _l.copy(p[j]).sub(p[i]); const l = _l.length() || 1e-4, diff = (l - L * d.size) / l * 0.5; p[i].addScaledVector(_l, diff); p[j].addScaledVector(_l, -diff); }
      for (let k = 0; k < 15; k++) { w.sample(p[k], sm); const rad = k === J.hed ? 0.28 : k <= 4 ? 0.2 : 0.1; if (sm.d < rad) { p[k].addScaledVector(sm.n, rad - sm.d); _l.copy(p[k]).sub(o[k]); const vn = _l.dot(sm.n); _l.addScaledVector(sm.n, -vn); o[k].copy(p[k]).addScaledVector(_l, -0.72); } }
    }
  }
}
function ik(a, b, l1, l2, out, pole) {
  _i1.copy(b).sub(a); let d = _i1.length(); const mx = l1 + l2 - 0.004;
  if (d > mx) { b.copy(a).addScaledVector(_i1, mx / d); d = mx; _i1.copy(b).sub(a); } if (d < 0.05) d = 0.05;
  _i1.divideScalar(d); const x = (d * d + l1 * l1 - l2 * l2) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  _i2.copy(pole).addScaledVector(_i1, -pole.dot(_i1)).normalize(); out.copy(a).addScaledVector(_i1, x).addScaledVector(_i2, h);
}
const NOFX = [0, 0, 0, 0], ZERO = new T.Matrix4().makeScale(0, 0, 0), _m4 = new T.Matrix4(), _m5 = new T.Matrix4();
const _p = V(), _r = V(), _f = V(), _o = V(), _l = V(), _l2 = V(), _x = V(), _y = V(), _z = V(), _c1 = V(), _c2 = V(), _c3 = V(), _b1 = V(), _b2 = V(), _i1 = V(), _i2 = V();
