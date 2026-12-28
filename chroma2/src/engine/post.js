// Render pipeline: MSAA half-float scene -> half-res ambient occlusion from the
// depth buffer -> bloom chain -> one composite pass (lens, AO, bloom, sharpen,
// hue-preserving tonemap, grade, vignette).
import * as THREE from 'three';

const VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const DOWN = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThreshold, uFirst;
varying vec2 vUv;
vec3 t(float x, float y) { return min(texture2D(tSrc, vUv + vec2(x, y) * uTexel).rgb, vec3(30.0)); }
float w(vec3 c) { return 1.0 / (1.0 + max(c.r, max(c.g, c.b)) * uFirst); }
void main() {
  // five overlapping boxes; on the first level each box is weighted by its
  // brightness so single hot pixels can't flicker
  vec3 a = t(-1., 1.), b = t(1., 1.), c = t(-1., -1.), d = t(1., -1.);
  vec3 e = t(-2., 2.), f = t(0., 2.), g = t(2., 2.), h = t(-2., 0.), i = t(0., 0.), j = t(2., 0.), k = t(-2., -2.), l = t(0., -2.), m = t(2., -2.);
  vec3 q0 = (a + b + c + d) * 0.25, q1 = (e + f + h + i) * 0.25, q2 = (f + g + i + j) * 0.25, q3 = (h + i + k + l) * 0.25, q4 = (i + j + l + m) * 0.25;
  float w0 = 0.5 * w(q0), w1 = 0.125 * w(q1), w2 = 0.125 * w(q2), w3 = 0.125 * w(q3), w4 = 0.125 * w(q4);
  vec3 col = (q0 * w0 + q1 * w1 + q2 * w2 + q3 * w3 + q4 * w4) / (w0 + w1 + w2 + w3 + w4);
  if (uFirst > 0.5) {
    float br = max(col.r, max(col.g, col.b)), kn = uThreshold * 0.5;
    float s = clamp(br - uThreshold + kn, 0.0, 2.0 * kn);
    col *= max(s * s / (4.0 * kn + 1e-4), br - uThreshold) / max(br, 1e-4);
  }
  gl_FragColor = vec4(col, 1.0);
}`;

const UP = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uAmt;
varying vec2 vUv;
vec3 t(float x, float y) { return texture2D(tSrc, vUv + vec2(x, y) * uTexel).rgb; }
void main() {
  vec3 c = t(0., 0.) * 4.0 + (t(-1., 0.) + t(1., 0.) + t(0., -1.) + t(0., 1.)) * 2.0 + t(-1., -1.) + t(1., -1.) + t(-1., 1.) + t(1., 1.);
  gl_FragColor = vec4(c / 16.0 * uAmt, 1.0);
}`;

// Ambient occlusion: horizon-ish sampling on a spiral, normals from depth.
const AO = /* glsl */`
uniform sampler2D tDepth; uniform vec2 uTexel; uniform mat4 uInvProj; uniform float uProjScale, uNear, uFar;
varying vec2 vUv;
vec3 vpos(vec2 uv) {
  float d = texture2D(tDepth, uv).x;
  vec4 p = uInvProj * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0);
  return p.xyz / p.w;
}
void main() {
  float d0 = texture2D(tDepth, vUv).x;
  if (d0 >= 0.99999) { gl_FragColor = vec4(1.0, 1.0, 0.0, 1.0); return; }
  vec3 p = vpos(vUv);
  vec3 r = vpos(vUv + vec2(uTexel.x, 0.)) - p, l = p - vpos(vUv - vec2(uTexel.x, 0.));
  vec3 u = vpos(vUv + vec2(0., uTexel.y)) - p, d = p - vpos(vUv - vec2(0., uTexel.y));
  vec3 dx = abs(r.z) < abs(l.z) ? r : l, dy = abs(u.z) < abs(d.z) ? u : d;
  vec3 n = normalize(cross(dx, dy));
  float R = 0.55;
  float px = clamp(uProjScale * R / -p.z, 3.0, 60.0);
  float a0 = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) * 6.2831853;
  float occ = 0.0;
  for (int i = 0; i < 10; i++) {
    float f = (float(i) + 0.5) / 10.0, a = a0 + float(i) * 2.39996;
    vec3 v = vpos(vUv + vec2(cos(a), sin(a)) * px * f * uTexel) - p;
    float vv = dot(v, v), vn = dot(v, n) - 0.012 * -p.z * 0.35;
    float fall = max(0.0, 1.0 - vv / (R * R));
    occ += fall * fall * max(0.0, vn) / sqrt(vv + 0.0004);
  }
  float ao = clamp(1.0 - occ * 0.26, 0.0, 1.0);
  ao = mix(ao, 1.0, smoothstep(45.0, 80.0, -p.z));
  gl_FragColor = vec4(ao, clamp(-p.z / 100.0, 0.0, 1.0), 0.0, 1.0);
}`;
const AOBLUR = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uDir;
varying vec2 vUv;
void main() {
  vec2 c = texture2D(tSrc, vUv).xy; float s = c.x, w = 1.0;
  for (int i = 1; i <= 3; i++) for (int k = -1; k <= 1; k += 2) {
    vec2 q = texture2D(tSrc, vUv + uDir * float(i * k)).xy;
    float ww = max(0.0, 1.0 - abs(q.y - c.y) * 100.0 / (0.25 + c.y * 6.0)) * (1.0 - float(i) * 0.2);
    s += q.x * ww; w += ww;
  }
  gl_FragColor = vec4(s / w, c.y, 0.0, 1.0);
}`;

const COMP = /* glsl */`
uniform sampler2D tScene, tBloom, tAO;
uniform vec2 uTexel;
uniform float uBloom, uExposure, uSat, uVignette, uTime, uFlash, uContrast, uDesat, uAO, uSharp;
uniform vec3 uFlashColor, uTint, uShadowTint;
uniform float uScope, uScopeR, uAspect, uSpeed;
varying vec2 vUv;
// Tonemap that leaves everyday colours alone and only rolls off highlights,
// so team inks stay as vivid on screen as they are in the palette.
vec3 tone(vec3 c) {
  float x = min(c.r, min(c.g, c.b));
  c -= x < 0.08 ? x - 6.25 * x * x : 0.04;
  float pk = max(c.r, max(c.g, c.b));
  const float st = 0.70;
  if (pk < st) return c;
  float d = 1.0 - st, np = 1.0 - d * d / (pk + d - st);
  c *= np / pk;
  float g = 1.0 - 1.0 / (0.13 * (pk - np) + 1.0);
  return mix(c, vec3(np), g);
}
vec3 srgb(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 uv = vUv;
  vec2 cq = (vUv - 0.5) * (uAspect >= 1.0 ? vec2(uAspect, 1.0) : vec2(1.0, 1.0 / uAspect));
  float lens = 1.0, lr = 0.0, ease = 0.0, ca = 0.0;
  if (uScope > 0.001) {
    ease = uScope * uScope * (3.0 - 2.0 * uScope);
    lr = length(cq) / mix(1.25, uScopeR, ease);
    float rim = smoothstep(0.45, 1.0, lr);
    uv = 0.5 + (vUv - 0.5) * (1.0 - ease * 0.07 * rim * lr);
    ca = ease * 0.0075 * rim;
    lens = 1.0 - smoothstep(0.985, 1.0, lr);
  }
  ca += uSpeed * 0.004 * dot(cq, cq);
  vec3 c = texture2D(tScene, uv).rgb;
  if (ca > 0.0001) { c.r = texture2D(tScene, 0.5 + (uv - 0.5) * (1.0 + ca)).r; c.b = texture2D(tScene, 0.5 + (uv - 0.5) * (1.0 - ca)).b; }
  if (uSharp > 0.0) {
    vec3 n = texture2D(tScene, uv + vec2(0., uTexel.y)).rgb, s = texture2D(tScene, uv - vec2(0., uTexel.y)).rgb;
    vec3 e = texture2D(tScene, uv + vec2(uTexel.x, 0.)).rgb, w = texture2D(tScene, uv - vec2(uTexel.x, 0.)).rgb;
    vec3 lo = min(c, min(min(n, s), min(e, w))), hi = max(c, max(max(n, s), max(e, w)));
    c = clamp(c + (c - (n + s + e + w) * 0.25) * uSharp, lo, hi);
  }
  if (uAO > 0.0) {
    float ao = texture2D(tAO, uv).x;
    float lum = max(c.r, max(c.g, c.b));
    c *= mix(vec3(1.0), mix(vec3(0.34, 0.30, 0.46), vec3(1.0), ao), uAO * (1.0 - smoothstep(1.2, 2.5, lum)));
  }
  c += texture2D(tBloom, uv).rgb * uBloom;
  c *= uExposure * 1.04 * uTint;
  if (ease > 0.0) c *= mix(1.0, mix(1.0, 0.5, smoothstep(0.55, 1.0, lr)), ease);
  c = tone(c);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uSat * (1.0 - uDesat));
  c += uShadowTint * (1.0 - smoothstep(0.0, 0.35, l)) * 0.5;
  vec3 g = srgb(c);
  g = mix(g, g * g * (3.0 - 2.0 * g), uContrast);
  g *= clamp(1.0 - dot(vUv - 0.5, vUv - 0.5) * uVignette * 0.8, 0.0, 1.0);
  g = mix(g, uFlashColor, uFlash);
  if (uScope > 0.001) g = mix(g, vec3(0.012, 0.01, 0.02), (1.0 - lens) * min(1.0, uScope * 3.0)) + vec3(0.6, 0.8, 1.0) * 0.12 * smoothstep(0.92, 0.985, lr) * lens * uScope;
  gl_FragColor = vec4(g + (hash(vUv * 1000.0 + uTime) - 0.5) / 255.0, 1.0);
}`;

const BASE = { sat: 1.1, vig: 0.55, contrast: 0.22 };

export class Post {
  constructor(renderer) {
    this.renderer = renderer;
    this.scale = 1;
    this.bloomStrength = 0.5;
    this.threshold = 1.15;
    this.flash = 0;
    this.time = 0;
    this.levels = 6;
    this.ao = true; // half-res ambient occlusion (off on the low graphics tier)
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(geo, null);
    this.quad.frustumCulled = false;
    this.fsScene = new THREE.Scene();
    this.fsScene.add(this.quad);

    this.makeSceneRT(4);
    const rt = (type = THREE.HalfFloatType) => new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.bloomRTs = Array.from({ length: this.levels }, () => rt());
    this.aoRTs = [rt(), rt()];
    const mat = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra });
    this.downMat = mat(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 1 }, uFirst: { value: 0 } });
    this.upMat = mat(UP, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uAmt: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.aoMat = mat(AO, { tDepth: { value: null }, uTexel: { value: new THREE.Vector2() }, uInvProj: { value: new THREE.Matrix4() }, uProjScale: { value: 1 }, uNear: { value: 0.1 }, uFar: { value: 1000 } });
    this.aoBlur = mat(AOBLUR, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.compMat = mat(COMP, {
      tScene: { value: null }, tBloom: { value: this.bloomRTs[0].texture }, tAO: { value: this.aoRTs[0].texture },
      uTexel: { value: new THREE.Vector2() },
      uBloom: { value: 0.5 }, uExposure: { value: 1 }, uSat: { value: BASE.sat }, uVignette: { value: BASE.vig }, uTime: { value: 0 },
      uFlash: { value: 0 }, uFlashColor: { value: new THREE.Color(1, 1, 1) }, uContrast: { value: BASE.contrast }, uDesat: { value: 0 },
      uTint: { value: new THREE.Color(1, 1, 1) }, uShadowTint: { value: new THREE.Color(0.012, 0.004, 0.03) },
      uScope: { value: 0 }, uScopeR: { value: 0.44 }, uAspect: { value: 1 }, uAO: { value: 0.75 }, uSharp: { value: 0.35 }, uSpeed: { value: 0 },
    });
  }

  makeSceneRT(samples) {
    this.sceneRT?.depthTexture?.dispose();
    this.sceneRT?.dispose();
    this.samples = samples;
    const depth = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.sceneRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: this.renderer.capabilities.isWebGL2 ? samples : 0, depthBuffer: true, depthTexture: depth });
  }

  // 'low' | 'medium' | 'high'
  setQuality(q) {
    this.ao = q !== 'low';
    const s = q === 'low' ? 2 : 4;
    if (s !== this.samples) { this.makeSceneRT(s); if (this.w) this.setSize(this.w, this.h, this.pr); }
  }

  setSize(w, h, pixelRatio) {
    this.w = w; this.h = h; this.pr = pixelRatio;
    const W = Math.max(4, Math.floor(w * pixelRatio * this.scale)), H = Math.max(4, Math.floor(h * pixelRatio * this.scale));
    this.sceneRT.setSize(W, H);
    let bw = W, bh = H;
    for (const rt of this.bloomRTs) { bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); rt.setSize(bw, bh); }
    for (const rt of this.aoRTs) rt.setSize(Math.max(2, W >> 1), Math.max(2, H >> 1));
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(w, h, false);
  }

  setScale(s) {
    if (Math.abs(s - this.scale) < 0.01) return;
    this.scale = s;
    this.setSize(this.w, this.h, this.pr);
  }

  pass(mat, target) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.fsScene, this.cam);
  }

  render(scene, camera, dt = 0.016) {
    const r = this.renderer, S = this.sceneRT;
    this.time += dt;
    r.setRenderTarget(S);
    r.clear();
    r.render(scene, camera);

    const useAO = this.ao && camera.isPerspectiveCamera;
    if (useAO) {
      const u = this.aoMat.uniforms, [a, b] = this.aoRTs;
      u.tDepth.value = S.depthTexture;
      u.uTexel.value.set(1 / a.width, 1 / a.height);
      u.uInvProj.value.copy(camera.projectionMatrixInverse);
      u.uProjScale.value = camera.projectionMatrix.elements[5] * a.height * 0.5;
      this.pass(this.aoMat, a);
      const bu = this.aoBlur.uniforms;
      bu.tSrc.value = a.texture; bu.uDir.value.set(1 / a.width, 0); this.pass(this.aoBlur, b);
      bu.tSrc.value = b.texture; bu.uDir.value.set(0, 1 / a.height); this.pass(this.aoBlur, a);
    }

    let src = S.texture, sw = S.width, sh = S.height;
    const d = this.downMat.uniforms;
    d.uThreshold.value = this.threshold;
    this.bloomRTs.forEach((dst, i) => {
      d.tSrc.value = src; d.uTexel.value.set(1 / sw, 1 / sh); d.uFirst.value = i ? 0 : 1;
      this.pass(this.downMat, dst);
      src = dst.texture; sw = dst.width; sh = dst.height;
    });
    for (let i = this.levels - 1; i > 0; i--) {
      const s = this.bloomRTs[i], u = this.upMat.uniforms;
      u.tSrc.value = s.texture; u.uTexel.value.set(1 / s.width, 1 / s.height); u.uAmt.value = 0.85;
      this.pass(this.upMat, this.bloomRTs[i - 1]);
    }

    const u = this.compMat.uniforms;
    u.tScene.value = S.texture;
    u.uTexel.value.set(1 / S.width, 1 / S.height);
    u.uAO.value = useAO ? 0.75 : 0;
    u.uSharp.value = this.scale < 0.95 ? 0.6 : 0.3;
    u.uBloom.value = this.bloomStrength;
    u.uTime.value = this.time % 100;
    u.uFlash.value = this.flash;
    u.uAspect.value = this.w / Math.max(1, this.h);
    const sc = camera.userData.scope;
    u.uScope.value = sc ? sc.k : 0;
    if (sc) u.uScopeR.value = sc.r;
    u.uSpeed.value = camera.userData.speed || 0; // lens fringe while moving fast
    this.pass(this.compMat, null);
  }

  // Draw a small overlay view (minimap, judge camera) straight to the screen.
  renderViewport(scene, camera, x, y, w, h) {
    const r = this.renderer;
    r.setRenderTarget(null);
    r.setScissorTest(true);
    r.setScissor(x, y, w, h);
    r.setViewport(x, y, w, h);
    r.render(scene, camera);
    r.setScissorTest(false);
    r.setViewport(0, 0, this.w, this.h);
  }

  get uniforms() { return this.compMat.uniforms; }

  resetGrade() {
    const u = this.compMat.uniforms;
    u.uVignette.value = BASE.vig; u.uDesat.value = 0; u.uSat.value = BASE.sat; u.uTint.value.setRGB(1, 1, 1);
    this.flash = 0;
  }
}
