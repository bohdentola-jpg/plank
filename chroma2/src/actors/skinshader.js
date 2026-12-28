// The one material a Chromeleon wears. Colour, finish and every painted detail
// (stripes, face, irises, chest emblem, ink level in the tank) are worked out in
// the shader from the rest pose, so they stay razor sharp at any distance.
import * as THREE from 'three';
import { EYE } from './sculpt.js';

const VERT = /* glsl */`
attribute vec3 aInfo;
varying vec3 vInfo; varying vec3 vRest; varying vec3 vRN;`;
const FRAG = /* glsl */`
uniform vec3 uPal[15];
uniform vec3 uTeam, uPatCol, uIris;
uniform vec4 uGaze;      // yaw/pitch left, yaw/pitch right
uniform vec4 uFace;      // blink, mouth open, smile, brow tilt
uniform float uChroma, uFlash, uFade, uInk, uTime, uKnit;
uniform int uPattern, uEmblem;
varying vec3 vInfo; varying vec3 vRest; varying vec3 vRN;
float cRough, cGloss, cGlow; // finish, set per surface kind
float cH(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float aa(float d) { float w = fwidth(d) + 1e-5; return 1.0 - smoothstep(-w, w, d); }
float star5(vec2 p, float r) { float a = atan(p.x, p.y), k = 1.2566371; a = mod(a + k * 0.5, k) - k * 0.5; p = length(p) * vec2(sin(abs(a)), cos(a)); vec2 A = vec2(0.0, r), B = r * 0.45 * vec2(sin(k * 0.5), cos(k * 0.5)); vec2 e = B - A, q = p - A; return -(q.x * e.y - q.y * e.x) / length(e) * -1.0; }
vec3 skinColor(vec3 p) {
  float s = vInfo.z, side = length(p.xz);
  vec3 base = mix(uPal[0], uTeam, uChroma), dark = mix(uPatCol, uTeam * 0.55, uChroma * 0.5);
  float m = 0.0;
  if (uPattern == 0) { float w = sin(s * 58.0 + sin(p.x * 26.0 + s * 9.0) * 0.55); m = smoothstep(0.35, 0.35 + fwidth(s) * 60.0 + 0.04, w); }
  else if (uPattern == 1) {
    vec3 q = p * 15.0; vec3 i = floor(q); float d = 1.0;
    for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) for (int c = -1; c <= 1; c++) { vec3 g = vec3(float(a), float(b), float(c)), h = i + g; vec3 o = vec3(cH(h.xy + h.z * 3.1), cH(h.yz + h.x * 5.7), cH(h.zx + h.y * 2.3)); vec3 r = g + 0.2 + o * 0.6 - (q - i); float rr = 0.24 + 0.2 * cH(h.xz + h.y); d = min(d, length(r) - rr); }
    m = aa(d / 15.0);
  } else if (uPattern == 2) { float w = sin(s * 24.0 + 0.6); m = smoothstep(0.2, 0.2 + fwidth(s) * 25.0 + 0.03, w); }
  // markings stay off the face, throat and palms
  float face = p.y > 0.86 ? smoothstep(0.02, 0.11, p.z + (0.98 - p.y) * 0.5) : 0.0;
  m *= 1.0 - face;
  vec3 c = mix(base, dark, m * 0.85);
  // pale throat and chin
  float belly = p.y > 0.8 ? smoothstep(0.935, 0.875, p.y) * smoothstep(-0.05, 0.08, p.z) : 0.0;
  c = mix(c, mix(base, vec3(1.0, 0.95, 0.82), 0.6), belly * 0.85);
  c = mix(c, uTeam, vInfo.y);
  return c;
}
void faceDetail(vec3 p, inout vec3 c) {
  if (p.z < 0.08 || p.y < 0.85 || p.y > 1.0) return;
  float ax = abs(p.x);
  // blush
  float bl = length(vec2(ax - 0.105, (p.y - 0.935) * 1.35)); c = mix(c, mix(c, vec3(1.0, 0.36, 0.36), 0.55), smoothstep(0.036, 0.012, bl) * 0.8);
  // nostrils
  float no = length(vec2((ax - 0.026) * 1.0 + (p.y - 0.968) * 0.4, (p.y - 0.968) * 1.7)) - 0.0062; c = mix(c, c * 0.25, aa(no) * step(0.17, p.z));
  // mouth: a smile line that opens into a proper mouth
  float ym = 0.906 + uFace.z * ax * ax * 4.6 - uFace.z * 0.006, op = uFace.y;
  float lineD = abs(p.y - ym) - 0.0033 * (1.0 - smoothstep(0.055, 0.078, ax)), cut = ax - 0.074;
  vec3 lip = c * 0.32 + vec3(0.03, 0.0, 0.03);
  float ml = aa(max(lineD, cut));
  float w = 0.052, oy = p.y - ym + 0.0 , depth = op * 0.052 * sqrt(max(0.0, 1.0 - (ax / w) * (ax / w)));
  float hole = max(ax - w, max(oy - 0.004, -oy - depth));
  float h = aa(hole) * step(0.02, op);
  vec3 inside = mix(vec3(0.30, 0.02, 0.10), vec3(1.0, 0.38, 0.45), smoothstep(0.004, -0.004, oy + depth * 0.42 + ax * ax * 3.0));
  inside = mix(inside, vec3(1.0), step(-0.0075, oy) * step(ax, 0.034) * step(0.35, op));
  c = mix(c, lip, ml); c = mix(c, inside, h);
}
vec3 eyeColor(vec3 p) {
  float sd = sign(p.x);
  vec3 n = normalize(p - vec3(${EYE.x.toFixed(3)} * sd, ${EYE.y.toFixed(3)}, ${EYE.z.toFixed(3)}));
  vec2 g = sd > 0.0 ? uGaze.xy : uGaze.zw;
  g.x += sd * 0.24;
  vec3 f = vec3(sin(g.x) * cos(g.y), sin(g.y), cos(g.x) * cos(g.y));
  float a = acos(clamp(dot(n, f), -1.0, 1.0));
  vec3 up = normalize(vec3(0.0, 1.0, 0.0) - f * f.y); float v = dot(n, up);
  vec3 c = mix(vec3(0.80, 0.84, 0.95), vec3(1.0), smoothstep(0.75, 0.1, n.y));
  vec3 ir = mix(uIris * 1.25 + 0.08, uIris * 0.45, smoothstep(-0.45, 0.5, v));
  ir = mix(ir, uIris * 0.25, smoothstep(0.50, 0.63, a));
  ir *= 0.92 + 0.16 * sin(atan(dot(n, cross(up, f)), v) * 22.0) * smoothstep(0.6, 0.3, a);
  c = mix(c, ir, aa((a - 0.66) * 0.079));
  c = mix(c, vec3(0.03, 0.015, 0.07), aa((length(vec2(a, v * 0.18)) - 0.35) * 0.079));
  c = mix(c, vec3(1.0), aa((length(n - normalize(f + vec3(-0.22, 0.34, 0.0))) - 0.17) * 0.079));
  c = mix(c, vec3(1.0), aa((length(n - normalize(f + vec3(0.24, -0.26, 0.0))) - 0.075) * 0.079) * 0.8);
  // eyelids, drawn on the ball: top one leads, both meet on a blink
  float cl = uFace.x, tilt = uFace.w * n.x * sd;
  float top = n.y - (mix(0.80, -0.12, cl) - tilt), bot = (mix(-0.92, -0.10, cl)) - n.y;
  float lid = max(aa(-top * 0.079), aa(-bot * 0.079));
  float rimL = max(aa(-(top + 0.09) * 0.079), aa(-(bot + 0.06) * 0.079));
  vec3 sk = mix(uPal[0], uTeam, uChroma);
  c = mix(c, vec3(0.10, 0.05, 0.14), rimL * 0.85);
  c = mix(c, sk * 0.92, lid);
  cGloss = 1.0 - lid; cRough = mix(0.06, 0.45, lid);
  return c;
}
void emblem(vec3 p, inout vec3 c) {
  if (uEmblem == 0 || p.y > 0.78) return;
  vec2 q = vec2(p.x, p.y - 0.665);
  if (uEmblem == 4) { // sporty bands across the chest and down the sleeves
    float ax = abs(p.x), s = (ax - 0.112) * 0.7071 - (p.y - 0.752) * 0.7071, across = (ax - 0.112) * 0.7071 + (p.y - 0.752) * 0.7071;
    float d = s > 0.03 ? abs(p.z) - 0.0125 + step(across, 0.0) * 9.0 : abs(p.y - 0.645) - 0.016;
    c = mix(c, uPal[3], aa(d)); return;
  }
  if (p.z < 0.02) return;
  float d = 1.0;
  if (uEmblem == 1) { float a = atan(q.x, q.y), r = length(q); d = r - (0.026 + 0.012 * pow(max(0.0, sin(a * 5.0 + 0.6)), 2.0) + 0.004 * sin(a * 3.0)); d = min(d, length(q - vec2(0.047, 0.018)) - 0.007); d = min(d, length(q - vec2(-0.040, -0.030)) - 0.0055); }
  else if (uEmblem == 2) d = star5(q, 0.044);
  else if (uEmblem == 3) d = min(abs(length(q) - 0.034) - 0.0065, length(q) - 0.014);
  else if (uEmblem == 5) d = max(abs(q.x) + abs(q.y) * 0.7 - 0.036, -(abs(q.x) + abs(q.y) * 0.7 - 0.02));
  else if (uEmblem == 6) d = min(abs(length(q) - 0.036) - 0.003, star5(q, 0.032));
  c = mix(c, uPal[3], aa(d));
}
vec3 kindColor() {
  int k = int(vInfo.x + 0.5);
  vec3 p = vRest, c = uPal[k];
  cRough = 0.62; cGloss = 0.0; cGlow = 0.0;
  if (k == 0) { c = skinColor(p); faceDetail(p, c); cRough = mix(0.42, 0.16, vInfo.y); cGloss = 0.25 + vInfo.y * 0.6; }
  else if (k == 1) c = eyeColor(p);
  else if (k == 2) { emblem(p, c); cRough = uKnit > 0.5 ? 0.95 : 0.72; }
  else if (k == 3) cRough = 0.7;
  else if (k == 4) cRough = 0.82;
  else if (k == 5) { cRough = 0.36; cGloss = 0.3; }
  else if (k == 6) cRough = 0.5;
  else if (k == 7 || k == 8) cRough = 0.66;
  else if (k == 9) { // ink tank: liquid below the line, tinted glass above
    float l = 0.548 + uInk * 0.205 + sin(uTime * 5.0 + p.x * 40.0) * 0.0025, in_ = aa(p.y - l);
    c = mix(vec3(0.18, 0.17, 0.30) + uTeam * 0.12, uTeam, in_); c = mix(c, min(uTeam * 1.6 + 0.12, vec3(1.0)), aa(abs(p.y - l) - 0.0035));
    float bub = 0.0; for (int i = 0; i < 4; i++) { float f = float(i), y = 0.55 + fract(uTime * (0.16 + f * 0.05) + f * 0.27) * 0.2; bub = max(bub, aa(length(vec2(p.x - sin(f * 2.4) * 0.03, p.y - y)) - 0.0055)); }
    c = mix(c, min(c * 1.7 + 0.08, vec3(1.0)), bub * in_);
    cRough = 0.08; cGloss = 1.0; cGlow = in_ * 0.28;
  }
  else if (k == 10) cRough = 0.38;
  else if (k == 11) { cRough = 0.24; cGloss = 0.8; }
  else if (k == 13) cGlow = 1.6;
  else if (k == 14) { cRough = 0.05; cGloss = 1.0; c = mix(c, vec3(1.0), 0.6 * aa(abs(dot(p.xy, vec2(0.7, 0.7)) - 0.875 + abs(p.x) * 0.2) - 0.008)); }
  return c;
}`;

export const FADE = /* glsl */`
if (uFade < 0.995) { // see-through by dithering: no sorting trouble, works on everything
  float ign = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
  if (ign > uFade) discard;
}`;
export const RIM = /* glsl */`
{ // soft sky-coloured rim so characters lift off the background
  float fr = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
  float upw = 0.55 + 0.45 * dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
  outgoingLight += fr * upw * (0.35 + diffuseColor.rgb * 0.8) * uRim;
}`;

export function characterMaterial() {
  const pal = Array.from({ length: 15 }, () => new THREE.Color(0.8, 0.8, 0.8));
  const u = {
    uPal: { value: pal }, uTeam: { value: new THREE.Color(0xff2e88) }, uPatCol: { value: new THREE.Color(0x2f6b3a) }, uIris: { value: new THREE.Color(0xff9f1c) },
    uGaze: { value: new THREE.Vector4() }, uFace: { value: new THREE.Vector4(0, 0, 1, 0) }, uChroma: { value: 0.2 }, uFlash: { value: 0 }, uFade: { value: 1 }, uInk: { value: 1 },
    uTime: { value: 0 }, uPattern: { value: 0 }, uEmblem: { value: 0 }, uKnit: { value: 0 }, uRim: { value: 0.4 },
  };
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.6, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.14, envMapIntensity: 0.85 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + VERT).replace('#include <begin_vertex>', '#include <begin_vertex>\nvInfo = aInfo; vRest = position; vRN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uRim;' + FRAG)
      .replace('#include <color_fragment>', FADE + '\ndiffuseColor.rgb = kindColor();')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = cRough;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * cGlow + vec3(1.0, 0.95, 0.9) * uFlash;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat = cGloss;')
      .replace('#include <opaque_fragment>', RIM + '\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'c2-chromeleon';
  m.userData.u = u;
  return m;
}
