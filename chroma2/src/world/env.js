// Sky, image-based lighting, sun and shadows, and stylised water.
import * as THREE from 'three';

const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = normalize((modelMatrix * vec4(position, 0.0)).xyz);
  gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.0)).xyww;
}`;
const SKY_FRAG = /* glsl */`
uniform vec3 uZenith, uHorizon, uGround, uSunColor, uSunDir, uCloudColor, uCloudShade;
uniform float uTime, uClouds, uSunSize, uDisc;
varying vec3 vDir;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y);
}
// soft cumulus: warped layers with rounded lumps along the edges
float lump(vec2 p) {
  vec2 i = floor(p), f = fract(p); float m = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = vec2(h21(i + g), h21(i + g + 7.7)) * 0.7 + 0.15; vec2 d = g + o - f; m += exp(-7.0 * dot(d, d)); }
  return m;
}
float puff(vec2 p) {
  p += (vec2(vn(p * 0.9 + 3.1), vn(p * 0.9 + 8.7)) - 0.5) * 0.7;
  return vn(p * 0.75) * 0.62 + vn(p * 1.6 + 5.0) * 0.24 + (lump(p * 2.3) - 0.45) * 0.17 + (lump(p * 5.1 + 2.0) - 0.45) * 0.075 + vn(p * 11.0) * 0.05 + 0.1;
}
void main() {
  vec3 d = normalize(vDir), S = normalize(uSunDir);
  float y = d.y, sd = max(dot(d, S), 0.0);
  float az = max(dot(normalize(d.xz + 1e-4), normalize(S.xz + 1e-4)), 0.0);
  vec3 hz = mix(uHorizon, uHorizon * 0.75 + uSunColor * 0.42, az * az * 0.5);
  float t = clamp(y, 0.0, 1.0);
  vec3 col = mix(hz, uZenith, 1.0 - pow(1.0 - t, 3.2));
  col = mix(col, hz * 1.06, exp(-t * 11.0) * 0.55);
  col = mix(col, uGround, smoothstep(0.0, -0.10, y));
  col += uSunColor * (pow(sd, 8.0) * 0.16 + pow(sd, 90.0) * 0.55);
  col += uSunColor * smoothstep(1.0 - uSunSize, 1.0 - uSunSize * 0.55, sd) * uDisc;
  if (uClouds > 0.0 && y > 0.01) {
    // two decks: big cumulus low down, thin streaks high up
    vec2 cp = d.xz / (y + 0.16) * 1.15 + vec2(uTime * 0.007, uTime * 0.003);
    vec2 toSun = normalize(S.xz + 1e-3) * 0.16;
    float cov = 0.68 - uClouds * 0.17;
    float a = puff(cp), b = puff(cp + toSun);
    float m = smoothstep(cov, cov + 0.085, a);
    float lit = clamp(0.6 + (a - b) * 3.0, 0.0, 1.0);
    float body = smoothstep(cov, cov + 0.3, a);
    vec3 cc = mix(uCloudShade, uCloudColor, clamp(lit * 1.05 - body * 0.22, 0.0, 1.0));
    cc += uSunColor * (pow(sd, 10.0) * 0.7 * (1.0 - body) + pow(sd, 3.0) * 0.10);
    float fade = smoothstep(0.015, 0.16, y);
    col = mix(col, mix(hz * 1.05, cc, smoothstep(0.02, 0.3, y) * 0.65 + 0.35), m * fade);
    float st = smoothstep(0.52, 0.95, vn(vec2(cp.x * 0.7 + 4.0, cp.y * 3.2)) * 0.7 + vn(cp * 5.0) * 0.4);
    col = mix(col, uCloudColor, st * 0.22 * uClouds * smoothstep(0.15, 0.5, y) * (1.0 - m));
  }
  gl_FragColor = vec4(col, 1.0);
}`;

export const SKIES = {
  day: {
    zenith: 0x1668e8, horizon: 0xa9e1ff, ground: 0x6d97a8, sun: 0xfff0d0, sunDir: [0.45, 0.66, 0.38],
    cloud: 0xffffff, cloudShade: 0x9db9ea, clouds: 0.85, sunI: 4.4, hemiSky: 0xc4e4ff, hemiGround: 0xa58e78, hemiI: 0.42,
    fog: 0xb6e0f8, fogD: 0.0026, envI: 0.9, exposure: 1.0,
  },
  // the plaza's evening: the sun comes from over the sea and lights the square's shopfronts
  sunset: {
    zenith: 0x3a62d8, horizon: 0xffb68c, ground: 0x8a6a78, sun: 0xffd29a, sunDir: [-0.62, 0.52, 0.42],
    cloud: 0xfff3e2, cloudShade: 0xd48cb0, clouds: 0.72, sunI: 4.4, hemiSky: 0xffdccf, hemiGround: 0x9a7486, hemiI: 0.55,
    fog: 0xf8c4a8, fogD: 0.0026, envI: 0.95, exposure: 1.04,
  },
  golden: {
    zenith: 0x4a55c8, horizon: 0xffb98a, ground: 0x8a6a78, sun: 0xffc888, sunDir: [-0.55, 0.34, -0.45],
    cloud: 0xfff0dc, cloudShade: 0xc878a0, clouds: 0.8, sunI: 4.3, hemiSky: 0xffd2c4, hemiGround: 0x7a5a6c, hemiI: 0.42,
    fog: 0xf6bfa2, fogD: 0.0030, envI: 0.85, exposure: 1.02,
  },
};

export class Environment {
  // preset: a name from SKIES, or an object with the same keys
  constructor(scene, renderer, preset = 'day') {
    this.scene = scene;
    this.renderer = renderer;
    const P = this.preset = typeof preset === 'string' ? (SKIES[preset] || SKIES.day) : { ...SKIES.day, ...preset };
    const sunDir = this.sunDir = new THREE.Vector3(...P.sunDir).normalize();
    const C = (c) => ({ value: new THREE.Color(c) });

    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        uZenith: C(P.zenith), uHorizon: C(P.horizon), uGround: C(P.ground), uSunColor: C(P.sun), uSunDir: { value: sunDir },
        uCloudColor: C(P.cloud), uCloudShade: C(P.cloudShade), uTime: { value: 0 }, uClouds: { value: P.clouds },
        uSunSize: { value: 0.0011 }, uDisc: { value: 12 },
      },
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), this.skyMat);
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
    scene.add(this.sky);

    // Image-based light: the same sky, clouds included so glossy ink has
    // something to reflect, over a disc of bounced ground light.
    const pm = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    const m = this.skyMat.clone();
    m.uniforms.uDisc.value = 0;
    m.uniforms.uSunColor.value = new THREE.Color(P.sun).multiplyScalar(0.45);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), m);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(90, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(P.hemiGround).multiplyScalar(1.05), side: THREE.DoubleSide }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = -10;
    envScene.add(dome, disc);
    this.envRT = pm.fromScene(envScene, 0.02);
    scene.environment = this.envRT.texture;
    pm.dispose();
    for (const o of [dome, disc]) { o.geometry.dispose(); o.material.dispose(); }

    this.hemi = new THREE.HemisphereLight(P.hemiSky, P.hemiGround, P.hemiI);
    scene.add(this.hemi);

    const sun = this.sun = new THREE.DirectionalLight(P.sun, P.sunI);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 170;
    sun.shadow.bias = -0.0003;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 3;
    scene.add(sun, sun.target);
    this.setShadowExtent(32);

    scene.fog = new THREE.FogExp2(P.fog, P.fogD);
    this.time = 0;
    this.water = null;
  }

  setShadowExtent(e, mapSize) {
    this.shadowExtent = e;
    const sc = this.sun.shadow.camera;
    sc.left = -e; sc.right = e; sc.top = e; sc.bottom = -e;
    sc.updateProjectionMatrix();
    if (mapSize && this.sun.shadow.mapSize.x !== mapSize) {
      this.sun.shadow.mapSize.set(mapSize, mapSize);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
  }

  // Keep the shadow frustum centred on the action, snapped to whole texels.
  follow(focus) {
    const texel = (this.shadowExtent * 2) / this.sun.shadow.mapSize.x;
    const fx = Math.round(focus.x / texel) * texel, fz = Math.round(focus.z / texel) * texel;
    this.sun.target.position.set(fx, 0, fz);
    this.sun.position.set(fx, 0, fz).addScaledVector(this.sunDir, 85);
    this.sun.target.updateMatrixWorld();
    this.sky.position.copy(focus).setY(0);
  }

  // Water plane: two scales of drifting ripples, sun glitter, a fresnel blend
  // from a deep tint to the sky, and foam rings lapping at solids once
  // shoreline() has told it where they are.
  addWater(y = -1.6, color = 0x1aa6b8) {
    const geo = new THREE.PlaneGeometry(1600, 1600);
    geo.rotateX(-Math.PI / 2);
    const base = new THREE.Color(color);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.07, metalness: 0, envMapIntensity: 1.15 });
    const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    blank.needsUpdate = true;
    const uniforms = this.waterUniforms = {
      uTime: { value: 0 }, uDeep: { value: base.clone().multiplyScalar(0.42).offsetHSL(0.02, 0.08, 0) }, uShallow: { value: base.clone().offsetHSL(-0.015, 0.05, 0.06) },
      uShore: { value: blank }, uShoreRect: { value: new THREE.Vector4(0, 0, 1, 1) },
    };
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed,1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
uniform float uTime; uniform vec3 uDeep, uShallow; uniform sampler2D uShore; uniform vec4 uShoreRect; varying vec3 vWPos;
float wH(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 wN(vec2 p) { // value noise with its gradient
  vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  float a = wH(i), b = wH(i + vec2(1, 0)), c = wH(i + vec2(0, 1)), d = wH(i + vec2(1, 1));
  return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y, du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx));
}`)
        .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
vec2 wp = vWPos.xz; float wd = length(vViewPosition);
vec3 w1 = wN(wp * 0.32 + vec2(uTime * 0.22, uTime * 0.13)), w2 = wN(wp * 0.9 - vec2(uTime * 0.31, -uTime * 0.24)), w3 = wN(wp * 2.6 + vec2(-uTime * 0.5, uTime * 0.6));
vec2 wg = w1.yz * 0.10 + w2.yz * 0.10 + w3.yz * 0.05 * (1.0 - smoothstep(10.0, 45.0, wd));
float wh = w1.x * 0.5 + w2.x * 0.35 + w3.x * 0.15;
vec2 suv = (wp - uShoreRect.xy) / uShoreRect.zw;
float inR = step(0.0, min(min(suv.x, suv.y), min(1.0 - suv.x, 1.0 - suv.y)));
float shore = mix(1.0, texture2D(uShore, suv).r, inR);
float sm = shore * 8.0; // metres from the nearest solid
vec3 wc = mix(uShallow, uDeep, smoothstep(0.0, 5.0, sm) * 0.75 + (0.5 - wh) * 0.7);
wc *= 1.0 + smoothstep(0.62, 0.78, wh) * 0.35;
float edge = sm + (w2.x - 0.5) * 0.55 + (w3.x - 0.5) * 0.25;
float ring = smoothstep(0.55, 1.0, sin((edge - uTime * 0.28) * 5.2)) * (1.0 - smoothstep(0.4, 2.1, edge)) * smoothstep(0.35, 0.55, w2.x + 0.12);
float foam = clamp(max(1.0 - smoothstep(0.12, 0.26, edge), ring * 0.85), 0.0, 1.0) * step(shore, 0.99);
diffuseColor.rgb = mix(wc, vec3(0.95, 0.99, 1.0), foam);`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(0.07 + smoothstep(20.0, 160.0, wd) * 0.22, 0.8, foam);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
normal = normalize((viewMatrix * vec4(normalize(vec3(-wg.x, 1.0 + smoothstep(15.0, 120.0, wd) * 1.5, -wg.y)), 0.0)).xyz);`);
    };
    mat.customProgramCacheKey = () => 'c2-water';
    const water = this.water = new THREE.Mesh(geo, mat);
    water.position.y = y;
    water.receiveShadow = true;
    this.scene.add(water);
    return water;
  }

  // Bake "distance to the nearest solid at the waterline" for the foam rings.
  shoreline(level) {
    if (!this.water || !level?.bounds) return;
    const y = this.water.position.y, B = level.bounds, pad = 9;
    const x0 = B.minX - pad, z0 = B.minZ - pad, w = B.maxX - B.minX + pad * 2, d = B.maxZ - B.minZ + pad * 2;
    const N = 256, sx = w / N, sz = d / N;
    const boxes = level.solids.filter((s) => s.render && s.min.y < y && s.max.y > y);
    const grid = new Float32Array(N * N).fill(1e6);
    for (const s of boxes) {
      const i0 = Math.max(0, Math.floor((s.min.x - x0 - 8) / sx)), i1 = Math.min(N - 1, Math.ceil((s.max.x - x0 + 8) / sx));
      const j0 = Math.max(0, Math.floor((s.min.z - z0 - 8) / sz)), j1 = Math.min(N - 1, Math.ceil((s.max.z - z0 + 8) / sz));
      for (let j = j0; j <= j1; j++) {
        const z = z0 + (j + 0.5) * sz, dz = Math.max(s.min.z - z, 0, z - s.max.z);
        for (let i = i0; i <= i1; i++) {
          const x = x0 + (i + 0.5) * sx, dx = Math.max(s.min.x - x, 0, x - s.max.x), q = dx * dx + dz * dz;
          if (q < grid[j * N + i]) grid[j * N + i] = q;
        }
      }
    }
    const data = new Uint8Array(N * N * 4);
    for (let i = 0; i < grid.length; i++) { data[i * 4] = Math.min(255, Math.sqrt(grid[i]) / 8 * 255); data[i * 4 + 3] = 255; }
    const tex = this.shoreTex = new THREE.DataTexture(data, N, N);
    tex.magFilter = tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    this.waterUniforms.uShore.value = tex;
    this.waterUniforms.uShoreRect.value.set(x0, z0, w, d);
  }

  update(dt) {
    this.time += dt;
    this.skyMat.uniforms.uTime.value = this.time;
    if (this.waterUniforms) this.waterUniforms.uTime.value = this.time;
  }

  dispose() {
    this.envRT?.dispose();
    this.shoreTex?.dispose();
    this.skyMat.dispose();
    this.sky.geometry.dispose();
    this.sun.shadow.map?.dispose();
  }
}
