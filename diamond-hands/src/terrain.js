// Turns the block array into meshes: hidden-face culling, smooth light, ambient occlusion.
import * as THREE from 'three';
import { B, BLOCKS, SOLID, OPAQUE } from './blocks.js';
import { W, D, H, G, HALL, SX, SY, SZ, idx, markSections } from './world.js';
import { blockTexture, TILE } from './textures.js';

const LAYER = W * D;
// normal, the two tangent axes, shade, and corner order (counter-clockwise from outside)
const FACES = [
  { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1], o: [0, 1, 1], s: 1.0, k: 'top' },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], o: [0, 0, 0], s: 0.55, k: 'bot' },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], o: [0, 0, 1], s: 0.86, k: 'side' },
  { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0], o: [1, 0, 0], s: 0.86, k: 'side' },
  { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0], o: [1, 0, 1], s: 0.72, k: 'side' },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], o: [0, 0, 0], s: 0.72, k: 'side' },
];
const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]];

const vert = /* glsl */`
  in vec2 auv; in vec4 al;
  out vec2 vUv; out vec3 vL; out vec3 vP; flat out float vLayer;
  uniform float uTime; uniform float uWave;
  void main() {
    vUv = auv / 16.0; vL = al.xyz; vLayer = al.w * 255.0;
    vec3 p = position;
    if (uWave > 0.0) p.y -= 0.12 + 0.05 * sin(uTime * 1.4 + p.x * 0.8 + p.z * 0.6);
    vP = p;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const frag = /* glsl */`
  precision highp sampler2DArray;
  in vec2 vUv; in vec3 vL; in vec3 vP; flat in float vLayer;
  out vec4 outColor;
  uniform sampler2DArray uTex; uniform vec3 uSky; uniform vec3 uFog; uniform vec2 uFogR;
  uniform vec3 uEye; uniform float uLamp; uniform float uAlpha; uniform float uTime; uniform float uLava; uniform vec3 uHall0; uniform vec3 uHall1;
  void main() {
    vec2 uv = vUv;
    if (vLayer == uLava) uv += vec2(sin(uTime * 0.3) * 0.2, uTime * 0.04);
    vec4 t = texture(uTex, vec3(uv, floor(vLayer + 0.5)));
    if (uAlpha == 0.0 && t.a < 0.5) discard;
    float d = distance(vP, uEye);
    float lamp = uLamp > 0.0 ? 0.95 * pow(max(0.0, 1.0 - d / uLamp), 1.3) : 0.0;
    vec3 warm = vec3(1.08, 0.88, 0.62);
    vec3 l = uSky * pow(vL.x, 1.5) + warm * (pow(vL.y, 1.7) * 1.05) + warm * lamp + vec3(0.035, 0.03, 0.05);
    // the casino floor is never dark: warm house lights inside the hall
    vec3 q = step(uHall0, vP) * step(vP, uHall1);
    l = max(l, vec3(0.86, 0.72, 0.6) * (0.72 + 0.28 * vL.y) * q.x * q.y * q.z);
    vec3 c = t.rgb * min(l, vec3(1.18)) * vL.z;
    float f = smoothstep(uFogR.x, uFogR.y, d);
    outColor = vec4(mix(c, uFog, f), uAlpha > 0.0 ? uAlpha : 1.0);
    #include <colorspace_fragment>
  }`;

export class Terrain {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group);
    this.uniforms = {
      uTex: { value: blockTexture() }, uSky: { value: new THREE.Color(1, 1, 1) }, uFog: { value: new THREE.Color() },
      uFogR: { value: new THREE.Vector2(50, 95) }, uEye: { value: new THREE.Vector3() }, uLamp: { value: 6 }, uTime: { value: 0 },
      uLava: { value: TILE[B.LAVA].side },
      uHall0: { value: new THREE.Vector3(HALL.x0 + 0.5, G, HALL.z0 + 0.5) }, uHall1: { value: new THREE.Vector3(HALL.x1 + 0.5, G + HALL.h + 1.1, HALL.z1 + 0.5) },
    };
    const mk = (o, u) => new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: vert, fragmentShader: frag.replace('#include <colorspace_fragment>', ''),
      uniforms: { ...this.uniforms, uAlpha: { value: 0 }, uWave: { value: 0 }, ...u }, ...o,
    });
    this.mat = mk({});
    this.waterMat = mk({ transparent: true, depthWrite: false, side: THREE.DoubleSide }, { uAlpha: { value: 0.72 }, uWave: { value: 1 } });
    this.meshes = new Array(SX * SY * SZ).fill(null);
    this.waters = new Array(SX * SY * SZ).fill(null);
    this.queue = new Set();
  }

  setWorld(world) {
    this.world = world;
    for (let i = 0; i < this.meshes.length; i++) this.queue.add(i);
  }

  // Apply edits [index, id, ...] and relight around them.
  apply(e, urgent) {
    const w = this.world, cells = [], dirty = new Set();
    for (let i = 0; i < e.length; i += 2) {
      if (w.b[e[i]] === e[i + 1]) continue;
      w.put(e[i], e[i + 1]); cells.push(e[i]);
      markSections(dirty, e[i] % W, (e[i] / LAYER) | 0, ((e[i] % LAYER) / W) | 0);
    }
    if (!cells.length) return;
    // far-apart edits relight separately so one box never spans the island
    if (cells.length < 4) for (const c of cells) for (const s of w.relight([c])) dirty.add(s);
    else for (const s of w.relight(cells)) dirty.add(s);
    if (urgent && dirty.size <= 6) for (const s of dirty) { this.build(s); this.queue.delete(s); }
    else for (const s of dirty) this.queue.add(s);
  }

  // Rebuild queued sections, nearest first, within a time budget (ms).
  update(eye, budget = 5) {
    if (!this.queue.size) return;
    const t0 = performance.now();
    const list = [...this.queue].map((s) => {
      const x = (s % SX) * 16 + 8, z = (((s % (SX * SZ)) / SX) | 0) * 16 + 8, y = ((s / (SX * SZ)) | 0) * 16 + 8;
      return [s, (x - eye.x) ** 2 + (z - eye.z) ** 2 + (y - eye.y) ** 2];
    }).sort((a, b) => a[1] - b[1]);
    for (const [s] of list) { this.build(s); this.queue.delete(s); if (performance.now() - t0 > budget) break; }
  }

  build(s) {
    const { b, light: L } = this.world;
    const cx = (s % SX) * 16, cz = (((s % (SX * SZ)) / SX) | 0) * 16, cy = ((s / (SX * SZ)) | 0) * 16;
    const pos = [], uv = [], al = [], ind = [], wp = [], wu = [], wl = [], wi = [];
    const at = (x, y, z) => (x < 0 || z < 0 || x >= W || z >= D || y >= H ? 0 : y < 0 ? B.BEDROCK : b[x + z * W + y * LAYER]);
    const lt = (x, y, z) => (x < 0 || z < 0 || x >= W || z >= D || y >= H ? 0xf0 : y < 0 ? 0 : L[x + z * W + y * LAYER]);
    for (let y = cy; y < cy + 16; y++) for (let z = cz; z < cz + 16; z++) for (let x = cx; x < cx + 16; x++) {
      const id = b[idx(x, y, z)];
      if (!id) continue;
      const bl = BLOCKS[id];
      if (bl.invisible) continue;
      if (bl.torch) { this.torch(x, y, z, pos, uv, al, ind, lt(x, y, z)); continue; }
      const water = id === B.WATER;
      for (const f of FACES) {
        const nx = x + f.n[0], ny = y + f.n[1], nz = z + f.n[2], nb = at(nx, ny, nz);
        if (OPAQUE[nb] || (nb === id && !(id === B.LEAVES))) continue;
        if (water && f.n[1] !== 1 && (nx < 0 || nz < 0 || nx >= W || nz >= D)) continue;
        const [P, U, A, I] = water ? [wp, wu, wl, wi] : [pos, uv, al, ind];
        const base = P.length / 3, ao = [];
        for (let c = 0; c < 4; c++) {
          const [a, e] = CORNERS[c];
          P.push(x + f.o[0] + f.u[0] * a + f.v[0] * e, y + f.o[1] + f.u[1] * a + f.v[1] * e, z + f.o[2] + f.u[2] * a + f.v[2] * e);
          U.push(a * 16, e * 16);
          const su = a ? 1 : -1, sv = e ? 1 : -1;
          const s1 = [nx + f.u[0] * su, ny + f.u[1] * su, nz + f.u[2] * su], s2 = [nx + f.v[0] * sv, ny + f.v[1] * sv, nz + f.v[2] * sv];
          const s3 = [s1[0] + f.v[0] * sv, s1[1] + f.v[1] * sv, s1[2] + f.v[2] * sv];
          const o1 = OPAQUE[at(...s1)], o2 = OPAQUE[at(...s2)], o3 = OPAQUE[at(...s3)];
          const v0 = lt(nx, ny, nz); let sk = v0 >> 4, bk = v0 & 15, n = 1;
          if (!o1) { const v = lt(...s1); sk += v >> 4; bk += v & 15; n++; }
          if (!o2) { const v = lt(...s2); sk += v >> 4; bk += v & 15; n++; }
          if (!o3 && !(o1 && o2)) { const v = lt(...s3); sk += v >> 4; bk += v & 15; n++; }
          const occ = o1 && o2 ? 3 : o1 + o2 + o3;
          ao.push(occ);
          const glow = bl.light && !bl.torch ? 1 : bk / n / 15;
          A.push(sk / n * 17, glow * 255, (glow === 1 && bl.light ? 1 : f.s * (1 - occ * 0.17)) * 255, TILE[id][f.k]);
        }
        // flip the diagonal so occlusion gradients stay smooth
        if (ao[0] + ao[2] > ao[1] + ao[3]) I.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
        else I.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    this.put(this.meshes, s, this.mat, pos, uv, al, ind, 0);
    this.put(this.waters, s, this.waterMat, wp, wu, wl, wi, 1);
  }

  torch(x, y, z, P, U, A, I, l) {
    const w = 1 / 16, x0 = x + 0.5 - w, x1 = x + 0.5 + w, z0 = z + 0.5 - w, z1 = z + 0.5 + w, y1 = y + 0.62;
    const q = (a, top) => { const n = P.length / 3; a.forEach((p, i) => { P.push(...p); U.push(i === 1 || i === 2 ? 2 : 0, top ? 14 + (i > 1 ? 2 : 0) : i > 1 ? 16 : 4); A.push((l >> 4) * 17, 255, 255, TILE[B.TORCH].side); }); I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    q([[x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1]]); q([[x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0]]);
    q([[x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1]]); q([[x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0]]);
    q([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], true);
  }

  put(list, s, mat, pos, uv, al, ind, order) {
    let m = list[s];
    if (m) m.geometry.dispose();
    if (!ind.length) { if (m) { this.group.remove(m); list[s] = null; } return; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('auv', new THREE.BufferAttribute(new Uint8Array(uv), 2));
    g.setAttribute('al', new THREE.BufferAttribute(new Uint8Array(al), 4, true));
    g.setIndex(pos.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(ind), 1) : new THREE.BufferAttribute(new Uint16Array(ind), 1));
    g.computeBoundingSphere();
    if (!m) { m = list[s] = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.renderOrder = order * 5; this.group.add(m); } else m.geometry = g;
  }
}

export const isSolid = (id) => SOLID[id] === 1;
