// Rendering: the world is drawn small, then scaled up hard-edged, with pixel
// outlines, dithered colour and a soft glow. Land rolls gently away from you.
import * as THREE from 'three';
import { clamp, lerp, smooth, ease, angDiff } from './util.js';
import { atlasTex, spr } from './atlas.js';

export const shared = {
  uBend: { value: new THREE.Vector3(0, 0, 0.0016) },
  uTime: { value: 0 },
  uWind: { value: 0.5 },
  uSnow: { value: 0 },
  uStretch: { value: 1 },
  uFade: { value: 20 },
  uSun: { value: new THREE.Vector3(0.4, 0.8, 0.4) },
  uGrass: { value: [0, 1, 2, 3].map(() => new THREE.Color()) },
  uLeaf: { value: [0, 1, 2, 3].map(() => new THREE.Color()) },
  uPine: { value: [0, 1, 2, 3].map(() => new THREE.Color()) },
  uDirt: { value: [0, 1, 2, 3].map(() => new THREE.Color()) },
};
// ---- shader surgery shared by every material ----
const SC = THREE.ShaderChunk;
SC.common += '\nuniform vec3 uBend;\n';
SC.project_vertex = SC.project_vertex.replace('mvPosition = modelViewMatrix * mvPosition;',
  'mvPosition = modelMatrix * mvPosition; { vec2 bd_ = mvPosition.xz - uBend.xy; mvPosition.y -= uBend.z * dot(bd_, bd_); } mvPosition = viewMatrix * mvPosition;');
SC.lights_lambert_pars_fragment = SC.lights_lambert_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;',
  'dotNL = mix(dotNL, floor(dotNL * 4.0 + 0.5) / 4.0, 0.8); vec3 irradiance = dotNL * directLight.color;');

export function bendMat(m, patch, key = '') {
  m.onBeforeCompile = (s) => { s.uniforms.uBend = shared.uBend; if (patch) patch(s); };
  m.customProgramCacheKey = () => 'b' + key;
  return m;
}
export const RAMP = 'vec3 ramp4(vec3 r[4], float t){ t = clamp(t, 0.0, 0.999) * 4.0; int i = int(t); return i == 0 ? r[0] : i == 1 ? r[1] : i == 2 ? r[2] : r[3]; }\n';

// ---------- renderer & post ----------
export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace; // the post pass does its own conversion
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = THREE.BasicShadowMap;
    this.r.shadowMap.autoUpdate = false;
    this.r.info.autoReset = false;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog('#c9d8d4', 45, 125);
    this.cam = new THREE.PerspectiveCamera(30, 1.6, 0.5, 420);
    this.grade = { sat: 1.08, tint: new THREE.Color(1, 1, 1), lift: new THREE.Color(0, 0, 0), expo: 1, vig: 0.32 };
    this.pixel = 3;
    this.lowPower = matchMedia('(pointer: coarse)').matches;
    this.buildLights(); this.buildPost(); this.resize();
    addEventListener('resize', () => this.resize());
    window.visualViewport?.addEventListener('resize', () => this.resize());
  }
  buildLights() {
    this.hemi = new THREE.HemisphereLight('#bcd4e8', '#8a8a5a', 1.2);
    this.sun = new THREE.DirectionalLight('#fff0cc', 2.4);
    this.sun.castShadow = true;
    const s = this.sun.shadow; s.mapSize.set(this.lowPower ? 1024 : 2048, this.lowPower ? 1024 : 2048);
    const c = s.camera; c.left = -42; c.right = 42; c.top = 42; c.bottom = -42; c.near = 1; c.far = 160;
    s.bias = -0.0012; s.normalBias = 0.06;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.lamps = [];
    for (let i = 0; i < 5; i++) { const p = new THREE.PointLight('#ffb35a', 0, 13, 1.6); p.position.set(0, -50, 0); this.scene.add(p); this.lamps.push(p); }
  }
  buildPost() {
    const opt = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.HalfFloatType };
    this.rt = new THREE.WebGLRenderTarget(8, 8, opt);
    this.rt.depthTexture = new THREE.DepthTexture(8, 8); this.rt.depthTexture.type = THREE.UnsignedIntType;
    const lin = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: THREE.HalfFloatType, depthBuffer: false };
    this.b1 = new THREE.WebGLRenderTarget(8, 8, lin); this.b2 = new THREE.WebGLRenderTarget(8, 8, lin);
    const vs = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    this.blur = mk(`varying vec2 vUv; uniform sampler2D t; uniform vec2 d; uniform float cut;
      void main(){ vec3 s = vec3(0.0); float w = 0.0; for (int i = -4; i <= 4; i++){ float k = exp(-float(i*i) * 0.12); vec3 c = min(texture2D(t, vUv + d * float(i)).rgb, vec3(4.0)); if (cut > 0.0) c = max(c - cut, 0.0); s += c * k; w += k; } gl_FragColor = vec4(s / w, 1.0); }`,
    { t: { value: null }, d: { value: new THREE.Vector2() }, cut: { value: 0 } });
    this.final = mk(`varying vec2 vUv; uniform sampler2D tC, tD, tB; uniform vec2 px; uniform float near, far, sat, expo, vig, fade, sepia; uniform vec3 tint, lift;
      float dep(vec2 o){ float z = texture2D(tD, vUv + o * px).r; return (near * far) / (far - z * (far - near)); }
      float bayer(vec2 p){ ivec2 q = ivec2(mod(p, 4.0)); int i = q.x + q.y * 4; float m[16]; m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.; for (int k = 0; k < 16; k++) if (k == i) return m[k] / 16.0; return 0.0; }
      void main(){
        vec3 c = texture2D(tC, vUv).rgb;
        float d = dep(vec2(0.0));
        if (d < 150.0) {
          float th = 0.45 + d * 0.012;
          float e = max(max(dep(vec2(1.,0.)) - d, dep(vec2(-1.,0.)) - d), max(dep(vec2(0.,1.)) - d, dep(vec2(0.,-1.)) - d));
          c *= 1.0 - 0.34 * step(th, e) * smoothstep(110.0, 40.0, d);
        }
        c += texture2D(tB, vUv).rgb * 0.55;
        c *= expo;
        c = c / (1.0 + max(max(c.r, c.g), c.b) * 0.18) * 1.12;
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(vec3(l), c, sat) * tint + lift * (1.0 - smoothstep(0.0, 0.5, l));
        vec2 v = vUv - 0.5; c *= 1.0 - vig * smoothstep(0.32, 0.95, length(v * vec2(1.1, 1.25)));
        c = mix(c, vec3(l) * vec3(1.12, 0.92, 0.68) + 0.02, sepia);
        c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
        c = floor(c * 30.0 + bayer(gl_FragCoord.xy) * 0.7 + 0.15) / 30.0;
        gl_FragColor = vec4(c * fade, 1.0);
      }`, { tC: { value: null }, tD: { value: null }, tB: { value: null }, px: { value: new THREE.Vector2() }, near: { value: 0.5 }, far: { value: 420 }, sat: { value: 1 }, expo: { value: 1 }, vig: { value: 0.3 }, fade: { value: 1 }, sepia: { value: 0 }, tint: { value: this.grade.tint }, lift: { value: this.grade.lift } });
    this.quad = new THREE.Mesh(geo, this.final); this.quad.frustumCulled = false;
    this.pscene = new THREE.Scene(); this.pscene.add(this.quad); this.pcam = new THREE.OrthographicCamera();
  }
  resize() {
    const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 3);
    if (!w || !h) return;
    const target = this.detail || 330; // rows of world pixels on screen
    this.pixel = Math.max(1, Math.round((h * dpr) / target));
    let iw = Math.round((w * dpr) / this.pixel), ih = Math.round((h * dpr) / this.pixel);
    this.w = iw; this.h = ih;
    this.r.setPixelRatio(1); this.r.setSize(iw, ih, false);
    this.rt.setSize(iw, ih);
    this.b1.setSize(Math.ceil(iw / 3), Math.ceil(ih / 3)); this.b2.setSize(Math.ceil(iw / 3), Math.ceil(ih / 3));
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    this.cssW = w; this.cssH = h;
  }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.pscene, this.pcam); }
  render() {
    const r = this.r; r.info.reset();
    r.shadowMap.needsUpdate = true;
    r.setRenderTarget(this.rt); r.render(this.scene, this.cam);
    const b = this.blur.uniforms;
    b.t.value = this.rt.texture; b.cut.value = 0.95; b.d.value.set(1 / this.b1.width, 0); this.pass(this.blur, this.b1);
    b.t.value = this.b1.texture; b.cut.value = 0; b.d.value.set(0, 1 / this.b1.height); this.pass(this.blur, this.b2);
    const u = this.final.uniforms, g = this.grade;
    u.tC.value = this.rt.texture; u.tD.value = this.rt.depthTexture; u.tB.value = this.b2.texture; u.px.value.set(1 / this.w, 1 / this.h);
    u.sat.value = g.sat; u.expo.value = g.expo; u.vig.value = g.vig;
    this.pass(this.final, null);
  }
}

// ---------- camera ----------
// Every view is { x, y, z, yaw, pitch, dist, fov } around a point on the land.
export class Rig {
  constructor(cam) {
    this.cam = cam; this.zoom = 0.45; this.yaw = 0; this.wantYaw = 0; this.pan = 0;
    this.v = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0.6, dist: 24, fov: 30 };
    this.shot = null; this.bend = 0.0016; this.inside = 0; this.shake = 0;
  }
  follow(z = this.zoom) {
    const ins = this.inside, zz = lerp(z, Math.min(z, 0.42), ins);
    return { pitch: lerp(lerp(0.2, 0.95, Math.pow(zz, 0.8)), 0.82, ins * 0.8), dist: lerp(lerp(11.5, 46, Math.pow(zz, 1.15)), 17, ins), fov: 32 };
  }
  setFollow(p) { this.target = p; }
  cut(s) { this.shot = { from: null, to: s, t: 1, dur: 1 }; Object.assign(this.v, s); }
  glide(s, dur, k = ease) { return new Promise((res) => { this.shot = { from: { ...this.v }, to: { ...this.v, ...s }, t: 0, dur, k, res }; }); }
  release(dur = 1.2) { this.shot = null; this.blend = dur; this.blendT = 0; this.from = { ...this.v }; }
  update(dt) {
    const v = this.v;
    if (this.shot) {
      const s = this.shot;
      if (s.t < 1) {
        s.t = Math.min(1, s.t + dt / s.dur); const k = s.k(s.t);
        for (const q in s.to) v[q] = q === 'yaw' ? s.from.yaw + angDiff(s.from.yaw, s.to.yaw) * k : lerp(s.from[q], s.to[q], k);
        if (s.t >= 1) s.res?.();
      } else if (s.drift) for (const q in s.drift) v[q] += s.drift[q] * dt;
    } else if (this.target) {
      const f = this.follow(), p = this.target;
      this.yaw += angDiff(this.yaw, this.wantYaw) * Math.min(1, dt * 7);
      const g = { x: p.x, y: p.y + 1.1, z: p.z, yaw: this.yaw, ...f };
      if (this.blend) {
        this.blendT = Math.min(1, this.blendT + dt / this.blend); const k = ease(this.blendT);
        for (const q in g) v[q] = q === 'yaw' ? this.from.yaw + angDiff(this.from.yaw, g.yaw) * k : lerp(this.from[q], g[q], k);
        if (this.blendT >= 1) this.blend = 0;
      } else {
        const k = 1 - Math.exp(-dt * 7), k2 = 1 - Math.exp(-dt * 5);
        v.x = lerp(v.x, g.x, k); v.y = lerp(v.y, g.y, k); v.z = lerp(v.z, g.z, k);
        v.yaw = g.yaw; v.pitch = lerp(v.pitch, g.pitch, k2); v.dist = lerp(v.dist, g.dist, k2); v.fov = lerp(v.fov, g.fov, k2);
      }
    }
    const c = this.cam, cp = Math.cos(v.pitch), sp = Math.sin(v.pitch);
    let sx = 0, sy = 0; if (this.shake > 0) { this.shake -= dt; sx = (Math.random() - 0.5) * this.shake * 0.5; sy = (Math.random() - 0.5) * this.shake * 0.5; }
    c.position.set(v.x + Math.sin(v.yaw) * cp * v.dist + sx, v.y + sp * v.dist + sy, v.z + Math.cos(v.yaw) * cp * v.dist);
    if (this.floor) c.position.y = Math.max(c.position.y, this.floor(c.position.x, c.position.z) + 1);
    c.lookAt(v.x, v.y, v.z);
    if (Math.abs(c.fov - v.fov) > 0.01) { c.fov = v.fov; c.updateProjectionMatrix(); }
    c.updateMatrixWorld();
    shared.uBend.value.set(v.x, v.z, this.bend);
    shared.uFade.value = v.dist;
    shared.uStretch.value = 1 / Math.max(0.62, Math.cos(v.pitch * 0.92));
  }
  bendAt(x, z) { const b = shared.uBend.value; return -b.z * ((x - b.x) ** 2 + (z - b.y) ** 2); }
  project(x, y, z, st) { // world → css pixels
    P.set(x, y + this.bendAt(x, z), z).project(this.cam);
    return { x: (P.x * 0.5 + 0.5) * st.cssW, y: (-P.y * 0.5 + 0.5) * st.cssH, on: P.z < 1 && Math.abs(P.x) < 1.15 && Math.abs(P.y) < 1.2 };
  }
  pick(cx, cy, st, groundY) { // css pixels → ground, following the bent land
    P.set((cx / st.cssW) * 2 - 1, -(cy / st.cssH) * 2 + 1, 0.5).unproject(this.cam);
    const o = this.cam.position, d = P.sub(o).normalize();
    let t = 2, step = 1.2;
    for (let i = 0; i < 160; i++) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      if (y < groundY(x, z) + this.bendAt(x, z)) { if (step < 0.05) return { x, z }; t -= step; step *= 0.4; }
      t += step; if (t > 200) break;
    }
    return null;
  }
}
const P = new THREE.Vector3();

// ---------- billboards ----------
const quadGeo = () => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
};
const BILL_VERT = `
  vec3 right_ = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  right_ = normalize(vec3(right_.x, 0.0, right_.z));
  float sway_ = sin(uTime * 1.9 + iPos.x * 0.7 + iPos.z * 0.5) * iMisc.x * uWind * position.y;
  vec3 transformed = iPos + right_ * (position.x * iSize.x + sway_) + vec3(0.0, 1.0, 0.0) * position.y * iSize.y * uStretch;`;
const billPatch = (s, rampName) => {
  s.uniforms.uTime = shared.uTime; s.uniforms.uWind = shared.uWind; s.uniforms.uStretch = shared.uStretch;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 iPos; attribute vec2 iSize; attribute vec4 iUv; attribute vec2 iMisc; varying float vGlow; uniform float uTime, uWind, uStretch;')
    .replace('#include <begin_vertex>', BILL_VERT + '\n vGlow = iMisc.y;')
    .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = iUv.xy + uv * iUv.zw;\n#endif');
  if (s.fragmentShader.includes('#include <map_fragment>') && rampName !== 'depth') {
    s.fragmentShader = 'varying float vGlow;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, diffuseColor.rgb * 1.5, vGlow);\n#include <opaque_fragment>');
    if (rampName) {
      s.uniforms.uRamp = shared[rampName];
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRamp[4];\n' + RAMP)
        .replace('#include <map_fragment>', 'vec4 tx_ = texture2D(map, vMapUv); diffuseColor.a = tx_.a; diffuseColor.rgb = ramp4(uRamp, tx_.r + vGlow * 0.0);');
    }
  }
};
export class Batch {
  constructor(max, { tex = atlasTex, shadow = false, ramp = null, order = 0 } = {}) {
    const g = (this.geo = quadGeo()); this.max = max; this.n = 0;
    const A = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.pos = A('iPos', 3); this.size = A('iSize', 2); this.uv = A('iUv', 4); this.misc = A('iMisc', 2);
    const m = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide });
    bendMat(m, (s) => { billPatch(s, ramp); s.fragmentShader = s.fragmentShader.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.0;'); }, 'bill' + (ramp || ''));
    m.onBeforeCompile = ((f) => (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); })(m.onBeforeCompile);
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
    if (shadow) {
      this.mesh.castShadow = true;
      const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5, side: THREE.DoubleSide });
      d.onBeforeCompile = (s) => billPatch(s, 'depth'); d.customProgramCacheKey = () => 'billdepth';
      this.mesh.customDepthMaterial = d;
    }
    g.instanceCount = 0;
  }
  clear() { this.n = 0; }
  // scale: yards per pixel
  add(name, x, y, z, { s = 1 / 18, flip = false, sway = 0, glow = 0, sx = 1, sy = 1 } = {}) {
    const i = this.n; if (i >= this.max) return -1; this.n++;
    const a = typeof name === 'string' ? spr(name) : name;
    this.pos.setXYZ(i, x, y, z); this.size.setXY(i, a.w * s * sx, a.h * s * sy);
    this.uv.setXYZW(i, flip ? a.u + a.du : a.u, a.v, flip ? -a.du : a.du, a.dv); this.misc.setXY(i, sway, glow);
    return i;
  }
  hide(i) { if (i >= 0) { this.size.setXY(i, 0, 0); this.size.needsUpdate = true; } }
  commit() { this.geo.instanceCount = this.n; for (const a of [this.pos, this.size, this.uv, this.misc]) { a.needsUpdate = true; } }
}

// ---------- sky: gradient, sun & moon, stars, clouds, three ranges of hills ----------
export function makeSky() {
  const u = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, haze: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, night: { value: 0 }, cloud: { value: 0.4 }, uTime: shared.uTime, far: { value: new THREE.Color() }, near: { value: new THREE.Color() }, snowline: { value: 0.5 }, moonDir: { value: new THREE.Vector3(0, 1, 0) } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform vec3 top, mid, haze, sunDir, sunCol, far, near, moonDir; uniform float night, cloud, uTime, snowline;
      float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h1(i), h1(i+vec2(1,0)), f.x), mix(h1(i+vec2(0,1)), h1(i+vec2(1,1)), f.x), f.y); }
      float fb(vec2 p){ return n2(p)*0.5 + n2(p*2.1+3.7)*0.27 + n2(p*4.3+9.1)*0.15 + n2(p*8.7)*0.08; }
      vec2 ring_; float ridge(float a, float f, float s){ return fb(ring_ * f + s); }
      void main(){
        vec3 d = normalize(vD); float e = asin(d.y); float a = atan(d.x, d.z); ring_ = normalize(d.xz + vec2(1e-5));
        vec3 c = mix(haze, mid, smoothstep(0.0, 0.16, e)); c = mix(c, top, smoothstep(0.12, 0.75, e));
        float sd = dot(d, sunDir);
        c += sunCol * (pow(max(sd, 0.0), 24.0) * 0.35 + pow(max(sd, 0.0), 160.0) * 0.5) * (1.0 - night);
        if (sd > 0.9985) c = sunCol * 1.8 + 0.6;
        if (night > 0.01) {
          vec2 g = floor(vec2(a * 90.0, e * 110.0)); float s = h1(g);
          if (s > 0.988 && e > 0.02) c += vec3(0.9, 0.92, 1.0) * night * (0.35 + 0.65 * h1(g + 3.0)) * (0.7 + 0.3 * sin(uTime * 2.0 + s * 900.0));
          float md = dot(d, moonDir); if (md > 0.9988) c = mix(c, vec3(1.0, 0.98, 0.88) * 1.3, night); c += vec3(0.5, 0.55, 0.7) * pow(max(md, 0.0), 90.0) * night * 0.35;
        }
        if (e > 0.015) { vec2 q = d.xz / (d.y + 0.12); float n = fb(q * 0.85 + vec2(uTime * 0.006, 0.0)); float k = smoothstep(0.66 - cloud * 0.32, 0.72 - cloud * 0.26, n); float sh = smoothstep(0.0, 0.12, fb(q * 0.85 + vec2(uTime * 0.006 + 0.05, 0.06)) - n + 0.05); vec3 cc = mix(mix(vec3(1.0, 0.99, 0.95), haze, 0.2), mix(mid, top, 0.4) * 0.92, sh * 0.6); cc *= mix(1.0, 0.18, night); c = mix(c, cc, k * smoothstep(0.015, 0.09, e) * 0.92); }
        float r1 = 0.02 + 0.17 * pow(ridge(a, 3.2, 11.0), 1.5) + 0.022 * n2(ring_ * 38.0);
        if (e < r1) { float rock = fb(ring_ * 30.0 + vec2(0.0, e * 60.0)); float lit = step(0.5, n2(ring_ * 17.0 + vec2(e * 46.0, e * 20.0)) * 0.75 + n2(ring_ * 60.0 + e * 90.0) * 0.25); vec3 k = mix(far * 0.86, far * 1.08, lit); float sn = r1 * mix(0.95, 0.12, snowline) + (rock - 0.5) * 0.05; if (e > sn) k = mix(vec3(0.93, 0.95, 1.0), haze, 0.22) * (lit > 0.5 ? 1.0 : 0.82) * mix(1.0, 0.28, night); c = mix(k, haze, 0.18 + 0.5 * smoothstep(0.05, 0.0, e)); }
        float r2 = 0.004 + 0.055 * ridge(a, 6.0, 5.0) + 0.005 * n2(ring_ * 80.0);
        if (e < r2) c = mix(mix(far, near, 0.55), haze, 0.25 + 0.35 * smoothstep(0.03, -0.01, e));
        float ta = a * 59.842; float t = fract(ta); float r3 = -0.012 + 0.022 * ridge(a, 9.0, 23.0) + (0.5 - abs(t - 0.5)) * 0.018 * (0.4 + h1(vec2(mod(floor(ta), 376.0), 7.0)));
        if (e < r3) c = mix(near * (t > 0.5 ? 0.82 : 1.0), haze, 0.12 + 0.75 * smoothstep(-0.005, -0.06, e));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), m);
  mesh.frustumCulled = false; mesh.renderOrder = -100;
  return { mesh, u };
}

// ---------- the hours and seasons ----------
const K = (s) => new THREE.Color(s);
const HOURS = [ // t, sky top, mid, haze, sun colour, sun power, hemi sky, hemi ground, hemi power, expo, lift
  [0, '#0d1430', '#1a2450', '#2c3866', '#9db4ec', 0.95, '#6a80c4', '#3c4a74', 1.0, 1.12, '#04060f'],
  [4.8, '#141c40', '#2c3868', '#58557c', '#9db0e4', 0.9, '#6c80c0', '#3e4a72', 1.0, 1.1, '#04060f'],
  [6.2, '#5a7cb4', '#e0a890', '#f6cfa0', '#ffb070', 1.5, '#b0a8c4', '#76704e', 0.95, 1.02, '#0a0610'],
  [8, '#5f9bd0', '#a9cfe0', '#e8e2c4', '#ffe0a8', 2.3, '#bcd2e6', '#9c9668', 1.3, 1.0, '#060408'],
  [12, '#4a90cf', '#9cccde', '#d3e2d6', '#fff2d4', 2.55, '#c4daea', '#a29c6c', 1.38, 1.0, '#040408'],
  [16, '#5394cc', '#b4cfd2', '#e9dcb8', '#ffe2a6', 2.4, '#c4d0e0', '#a29468', 1.28, 1.0, '#060408'],
  [18.6, '#4f6fae', '#e89a78', '#f9bb78', '#ff9a50', 1.9, '#b494b4', '#7a6048', 0.95, 1.02, '#0c0612'],
  [20, '#25305f', '#7c5a86', '#c27a78', '#d08a90', 1.05, '#8a84bc', '#544c68', 1.02, 1.04, '#080614'],
  [21.4, '#0f1736', '#212c5a', '#3a4272', '#9db4ec', 0.95, '#6c82c4', '#3e4c74', 1.02, 1.12, '#05060f'],
  [24, '#0d1430', '#1a2450', '#2c3866', '#9db4ec', 0.95, '#6a80c4', '#3c4a74', 1.0, 1.12, '#04060f'],
].map((r) => r.map((v) => (typeof v === 'string' ? K(v) : v)));
const RAMPS = { // darkest → lightest
  uGrass: [['#58813f', '#76a04d', '#93b75a', '#b5cf70'], ['#5f7f3a', '#829a48', '#a2b155', '#c5ca70'], ['#7a6a32', '#a08a3e', '#bfa24a', '#d9bf66'], ['#a4b2c4', '#c8d3de', '#e2e9ee', '#f8fafa']],
  uLeaf: [['#3f6f3a', '#5a8f42', '#7fae4c', '#a9cc60'], ['#2f5f36', '#46803c', '#669c44', '#93b953'], ['#8a3a24', '#b85a28', '#d98a32', '#efb94a'], ['#6b5a50', '#7a685c', '#8c7a6c', '#a09080']],
  uPine: [['#23493c', '#356349', '#4a7c52', '#6c9a5e'], ['#1f4538', '#305e44', '#46774d', '#68945a'], ['#23463a', '#335c46', '#4b744e', '#728f58'], ['#2c4c4a', '#4a6c66', '#b9c9d4', '#f4f8fa']],
  uDirt: [['#6d5236', '#8d6c46', '#a98859', '#c4a474'], ['#7a5a38', '#9b7748', '#b8945e', '#d2b27c'], ['#6e4f36', '#8c6845', '#a88257', '#c29f72'], ['#8f8a90', '#b4b2ba', '#d2d4da', '#eceef0']],
};
const RC = {}; for (const k in RAMPS) RC[k] = RAMPS[k].map((s) => s.map(K));
const tmpA = new THREE.Color(), tmpB = new THREE.Color(), tmpC = new THREE.Color();
export class Light {
  constructor(stage, sky) { this.st = stage; this.sky = sky; this.cloud = 0.35; this.gloom = 0; }
  // season is 0–4, fractional near the turn of a season
  update(hour, season, snow, focus) {
    let i = 0; while (i < HOURS.length - 2 && HOURS[i + 1][0] <= hour) i++;
    const a = HOURS[i], b = HOURS[i + 1], t = clamp((hour - a[0]) / (b[0] - a[0]));
    const C = (k, out) => out.copy(a[k]).lerp(b[k], t), N = (k) => lerp(a[k], b[k], t);
    const s = this.st, u = this.sky.u, g = this.gloom, grey = tmpC.set('#9aa6ae');
    const night = clamp(1 - smooth(4.8, 6.6, hour) + smooth(19.6, 21.2, hour));
    C(1, u.top.value).lerp(tmpA.copy(grey).multiplyScalar(lerp(0.75, 0.14, night)), g * 0.85); C(2, u.mid.value).lerp(tmpA.copy(grey).multiplyScalar(lerp(0.9, 0.18, night)), g * 0.8);
    C(3, u.haze.value).lerp(tmpA.copy(grey).multiplyScalar(lerp(1.05, 0.24, night)), g * 0.75); C(4, u.sunCol.value);
    u.night.value = night * (1 - g * 0.8); u.cloud.value = lerp(this.cloud, 1, g);
    s.scene.fog.color.copy(u.haze.value); s.scene.fog.near = lerp(46, 26, g); s.scene.fog.far = lerp(135, 85, g);
    const day = clamp((hour - 5.6) / 14.6), isDay = hour > 5.6 && hour < 20.2;
    const az = lerp(-1.25, 1.25, day), el = Math.sin(day * Math.PI) * 0.82 + 0.24;
    u.sunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el) - 0.18 * (1 - Math.sin(day * Math.PI)), -Math.cos(az) * Math.cos(el) * 0.9).normalize();
    u.moonDir.value.set(-0.35, 0.42, -0.8).normalize();
    // Light falls from the south so house fronts are lit, however the sun reads in the sky.
    const d = isDay ? V.set(Math.sin(az) * Math.cos(el) * 1.1, Math.sin(el), Math.cos(el) * 0.62) : V.set(-0.45, 0.8, 0.42); d.normalize();
    shared.uSun.value.copy(d);
    s.sun.color.copy(C(4, tmpA)); s.sun.intensity = N(5) * lerp(1, 0.35, g);
    if (snow) s.sun.color.lerp(tmpB.set('#eef2ff'), snow * 0.55 * (1 - night)); s.hemi.color.copy(C(6, tmpA)); if (snow) s.hemi.color.lerp(tmpB.set('#d8e6ff'), snow * 0.5 * (1 - night)); s.hemi.groundColor.copy(C(7, tmpA)); s.hemi.intensity = N(8) * lerp(1, 1.15, g);
    if (this.indoors) { s.hemi.intensity = lerp(s.hemi.intensity, Math.max(s.hemi.intensity, 1.05), this.indoors); }
    s.grade.expo = N(9); s.grade.lift.copy(C(10, tmpA)); s.grade.sat = lerp(1.02, 0.82, g) - night * 0.04;
    const texel = 84 / s.sun.shadow.mapSize.x, fx = Math.round(focus.x / texel) * texel, fz = Math.round(focus.z / texel) * texel;
    s.sun.target.position.set(fx, 0, fz); s.sun.position.set(fx + d.x * 80, d.y * 80, fz + d.z * 80); s.sun.target.updateMatrixWorld();
    // foliage and ground ramps slide between seasons
    const s0 = Math.floor(season) % 4, s1 = (s0 + 1) % 4, f = smooth(0.8, 1, season - Math.floor(season));
    for (const k in RC) for (let q = 0; q < 4; q++) { const o = shared[k].value[q].copy(RC[k][s0][q]).lerp(RC[k][s1][q], f); if (k !== 'uLeaf' && s0 === 3 && snow < 1) o.lerp(tmpA.copy(RC[k][2][q]), (1 - snow) * 0.85); }
    u.far.value.set(['#7f9cc0', '#86a4c2', '#9a92b4', '#a9b8d0'][s0]).lerp(u.haze.value, 0.15).multiplyScalar(lerp(1, 0.2, night));
    u.near.value.copy(shared.uPine.value[1]).multiplyScalar(lerp(1, 0.25, night)); u.snowline.value = [0.55, 0.3, 0.45, 1][s0];
    shared.uSnow.value = snow; this.night = night; this.isDay = isDay;
  }
}
const V = new THREE.Vector3();
