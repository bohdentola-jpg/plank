// bottle3d.js — Sip's signature 3D water bottle.
//
// A studio-lit glass bottle (custom softbox glass shader), a liquid volume that
// uses the "clip-plane + back-face surface" trick (with ray-traced ripples on the
// cut surface), spring-driven slosh, rising bubbles, printed graduations and a
// soft contact shadow. Transparent canvas — the app background shows through.
//
//   const bottle = createBottle(container, { level: 0.4 });
//   bottle.setLevel(0.55);  bottle.splash(1);
//
// Falls back to an SVG bottle with the same API when WebGL is unavailable.

import * as THREE from '../vendor/three.js';

const DEFAULTS = {
  level: 0,
  capColor: '#17263F',
  liquidColor: '#45BDFF',
  liquidColor2: null,
  dark: false,
  labels: ['25%', '50%', '75%', '100%'],
  interactive: true,
};

/* ------------------------------------------------------------------ */
/* Bottle dimensions (world units, base sits on y = 0)                 */
/* ------------------------------------------------------------------ */
const R = 0.66;            // outer body radius
const CR = 0.17;           // outer base corner radius
const NECK_R = 0.40;
const NECK_TOP = 2.86;
const TH = 0.034;          // glass → water gap
const BASE_Y = 0.11;       // water floor (thick glass base)
const WCR = 0.12;          // water corner radius
const FILL0 = BASE_Y;      // level 0
const FILL1 = 2.0;         // level 1 (just below the shoulder)
const CAP_Y0 = 2.62;
const CAP_Y1 = 3.06;
const CAP_R = 0.475;
const BAND0 = 0.19;        // graduation band (straight wall only)
const BAND1 = 2.03;
const BAND_R = R + 0.0035;

const V2 = THREE.Vector2;

const SHOULDER = new THREE.SplineCurve([
  new V2(R, 1.88),
  new V2(R, 2.04),
  new V2(0.628, 2.26),
  new V2(0.535, 2.43),
  new V2(0.44, 2.545),
  new V2(NECK_R, 2.63),
  new V2(NECK_R, NECK_TOP),
]).getSpacedPoints(56).map((p) => new V2(Math.min(R, p.x), p.y));

function outerR(y) {
  if (y <= SHOULDER[0].y) return R;
  for (let i = 1; i < SHOULDER.length; i++) {
    const a = SHOULDER[i - 1], b = SHOULDER[i];
    if (y <= b.y) {
      const t = (y - a.y) / Math.max(1e-6, b.y - a.y);
      return a.x + (b.x - a.x) * t;
    }
  }
  return NECK_R;
}

function waterR(y) {
  const Rw = R - TH;
  if (y < BASE_Y) return 0;
  if (y < BASE_Y + WCR) {
    const d = BASE_Y + WCR - y;
    return Rw - WCR + Math.sqrt(Math.max(0, WCR * WCR - d * d));
  }
  return outerR(y) - TH;
}

function glassProfile() {
  const pts = [new V2(0, 0.012), new V2(R - CR - 0.08, 0)];
  const n = 12;
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI / 2 + (i / n) * (Math.PI / 2);
    pts.push(new V2(R - CR + CR * Math.cos(a), CR + CR * Math.sin(a)));
  }
  for (const y of [0.5, 0.85, 1.2, 1.55]) pts.push(new V2(R, y));
  for (const p of SHOULDER) pts.push(p.clone());
  pts.push(new V2(NECK_R - 0.025, NECK_TOP + 0.012));
  return pts;
}

function waterProfile() {
  const Rw = R - TH;
  const pts = [new V2(0, BASE_Y), new V2(Rw - WCR - 0.05, BASE_Y)];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI / 2 + (i / n) * (Math.PI / 2);
    pts.push(new V2(Rw - WCR + WCR * Math.cos(a), BASE_Y + WCR + WCR * Math.sin(a)));
  }
  for (const y of [0.5, 0.85, 1.2, 1.55]) pts.push(new V2(Rw, y));
  for (const p of SHOULDER) if (p.y < NECK_TOP - 0.04) pts.push(new V2(p.x - TH, p.y));
  pts.push(new V2(NECK_R - TH, NECK_TOP - 0.04));
  pts.push(new V2(0, NECK_TOP - 0.035));
  return pts;
}

function capGeometry() {
  const pts = [];
  const s0 = CAP_Y0 + 0.03;
  const rc = 0.105;
  const s1 = CAP_Y1 - rc;
  pts.push(new V2(NECK_R - 0.01, CAP_Y0 + 0.03));
  pts.push(new V2(CAP_R - 0.03, CAP_Y0));
  pts.push(new V2(CAP_R - 0.008, CAP_Y0 + 0.007));
  pts.push(new V2(CAP_R, s0));
  for (let i = 1; i <= 18; i++) pts.push(new V2(CAP_R, s0 + ((s1 - s0) * i) / 18));
  for (let i = 1; i <= 12; i++) {
    const a = (i / 12) * (Math.PI / 2);
    pts.push(new V2(CAP_R - rc + rc * Math.cos(a), s1 + rc * Math.sin(a)));
  }
  pts.push(new V2(0.2, CAP_Y1 + 0.004));
  pts.push(new V2(0, CAP_Y1 + 0.006));
  const SEG = 168;
  const geo = new THREE.LatheGeometry(pts, SEG);

  // Grip ridges: displace the band radially, then rebuild normals.
  const pos = geo.attributes.position;
  const g0 = s0 + 0.035, g1 = s1 - 0.015;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (y < g0 - 0.03 || y > g1 + 0.03) continue;
    const r = Math.hypot(x, z);
    if (r < 0.01) continue;
    const band = smooth01((y - (g0 - 0.03)) / 0.03) * smooth01(((g1 + 0.03) - y) / 0.03);
    const ang = Math.atan2(x, z);
    const k = 0.5 + 0.5 * Math.cos(ang * 42);
    const bump = (Math.pow(k, 1.6) - 0.5) * 0.013 * band;
    const s = (r + bump) / r;
    pos.setX(i, x * s);
    pos.setZ(i, z * s);
  }
  geo.computeVertexNormals();
  // Weld the lathe seam normals (first and last columns are duplicates).
  const nrm = geo.attributes.normal;
  const P = pts.length;
  for (let j = 0; j < P; j++) {
    const a = j, b = SEG * P + j;
    const nx = nrm.getX(a) + nrm.getX(b), ny = nrm.getY(a) + nrm.getY(b), nz = nrm.getZ(a) + nrm.getZ(b);
    const l = Math.hypot(nx, ny, nz) || 1;
    nrm.setXYZ(a, nx / l, ny / l, nz / l);
    nrm.setXYZ(b, nx / l, ny / l, nz / l);
  }
  return geo;
}

function smooth01(t) {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
}

/* ------------------------------------------------------------------ */
/* Colors                                                              */
/* ------------------------------------------------------------------ */
const _c = new THREE.Color();
function srgb(hex, out = new THREE.Vector3()) {
  try { _c.set(hex); } catch { _c.set('#45BDFF'); }
  const t = { r: 0, g: 0, b: 0 };
  _c.getRGB(t, THREE.SRGBColorSpace);
  return out.set(t.r, t.g, t.b);
}
function deepen(v) {
  // a deeper, more saturated version for the bottom of the liquid
  const hsl = { h: 0, s: 0, l: 0 };
  _c.setRGB(v.x, v.y, v.z, THREE.SRGBColorSpace).getHSL(hsl, THREE.SRGBColorSpace);
  _c.setHSL(hsl.h + 0.03, Math.min(1, hsl.s * 1.1 + 0.05), Math.max(0.18, hsl.l * 0.62), THREE.SRGBColorSpace);
  return srgb(_c.getStyle(THREE.SRGBColorSpace));
}

/* ------------------------------------------------------------------ */
/* Shaders                                                             */
/* ------------------------------------------------------------------ */
const GLASS_VERT = /* glsl */ `
varying vec3 vN;
varying vec3 vV;
varying vec3 vLocal;
void main() {
  vLocal = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vV = -mv.xyz;
  vN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}`;

// Studio glass: fresnel edges + two vertical softbox reflections + a top light.
// Output is premultiplied (blend ONE, ONE_MINUS_SRC_ALPHA) so highlights stay bright.
const GLASS_FRAG = /* glsl */ `
uniform float uDark;
uniform float uBack;
varying vec3 vN;
varying vec3 vV;
varying vec3 vLocal;
bool isFront() {
#ifdef FLIP_SIDED
  return !gl_FrontFacing;
#else
  return gl_FrontFacing;
#endif
}
void main() {
  vec3 n = normalize(vN);
  if (!isFront()) n = -n;
  vec3 v = normalize(vV);
  float ndv = clamp(abs(dot(n, v)), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 2.4);
  float y = vLocal.y;

  float fall = smoothstep(0.08, 0.55, y) * (1.0 - smoothstep(2.25, 2.7, y));
  float grad = 0.55 + 0.45 * smoothstep(0.2, 1.9, y);
  // big soft box on the left, a crisp strip on the right
  float sL = smoothstep(-0.83, -0.70, n.x) * (1.0 - smoothstep(-0.50, -0.38, n.x));
  float sLc = smoothstep(-0.70, -0.64, n.x) * (1.0 - smoothstep(-0.60, -0.55, n.x));
  float sR = smoothstep(0.70, 0.765, n.x) * (1.0 - smoothstep(0.83, 0.88, n.x));
  // overhead light catching the shoulder and the base corner
  float sTop = smoothstep(0.42, 0.8, n.y) * (1.0 - smoothstep(0.96, 1.0, n.y));
  float sBase = smoothstep(0.02, 0.1, y) * (1.0 - smoothstep(0.12, 0.2, y)) * smoothstep(0.4, 0.8, abs(n.x));

  float spec = (sL * 0.42 + sLc * 0.35) * fall * grad + sR * 0.62 * fall + sTop * 0.55 + sBase * 0.25;
  spec *= mix(1.0, 0.28, uBack);

  vec3 edgeLight = vec3(0.30, 0.40, 0.52);
  vec3 edgeDark = vec3(0.55, 0.74, 0.95);
  vec3 edgeCol = mix(edgeLight, edgeDark, uDark);
  float a = mix(0.03, 0.045, uDark) + fres * mix(0.46, 0.42, uDark);
  a *= mix(1.0, 0.55, uBack);

  vec3 rgb = edgeCol * a + vec3(spec) * vec3(0.97, 0.99, 1.0);
  float aOut = clamp(a + spec * 0.8, 0.0, 1.0);
  gl_FragColor = vec4(rgb, aOut);
}`;

const WATER_VERT = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vLocal;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vLocal = position;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const WAVE_FN = /* glsl */ `
uniform float uTime;
uniform float uAmp;
uniform float uRingT;
uniform float uRingA;
float waveH(vec2 q) {
  float h = sin(q.x * 7.0 + uTime * 1.7) * cos(q.y * 6.0 - uTime * 1.3);
  h += 0.6 * sin((q.x * 0.8 + q.y * 0.6) * 11.0 - uTime * 2.4);
  h += 0.35 * sin((q.y * 0.9 - q.x * 0.4) * 17.0 + uTime * 3.1);
  h *= uAmp;
  float r = length(q);
  float rf = uRingT * 0.85;
  float env = exp(-pow((r - rf) / 0.11, 2.0)) * exp(-uRingT * 1.3);
  h += uRingA * sin((r - rf) * 38.0) * env;
  return h;
}`;

const WATER_FRAG = /* glsl */ `
uniform vec3 uP;
uniform vec3 uN;
uniform float uSurfR;
uniform vec3 uTop;
uniform vec3 uDeep;
uniform vec3 uSurf;
uniform float uDark;
uniform float uAlpha;
uniform vec3 uLight;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vLocal;
${WAVE_FN}

float caustic(vec3 p, float t) {
  // network of thin, slowly drifting light lines (integer angular
  // frequencies keep it seamless all the way around the bottle)
  float th = atan(p.z, p.x);
  float y = p.y * 2.4;
  float a = sin(th * 4.0 + t * 0.55 + sin(y * 3.0 - t * 0.4) * 1.3);
  float b = sin(y * 5.5 - t * 0.5 + sin(th * 3.0 + t * 0.35) * 1.5);
  float v = abs(a + b);
  return pow(1.0 - smoothstep(0.0, 0.42, v), 2.0);
}
bool isFront() {
#ifdef FLIP_SIDED
  return !gl_FrontFacing;
#else
  return gl_FrontFacing;
#endif
}

void main() {
  vec3 rel = vWorld - uP;
  float s = dot(rel, uN) - waveH(rel.xz);
  if (s > 0.0) discard;

  vec3 V = normalize(cameraPosition - vWorld);
  if (isFront()) {
    vec3 N = normalize(vNormalW);
    vec3 nv = normalize((viewMatrix * vec4(N, 0.0)).xyz);
    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float depth = clamp(-s / 1.6, 0.0, 1.0);
    vec3 col = mix(uTop, uDeep, smoothstep(0.0, 1.0, depth));
    // cylinder of water: luminous core, deeper edges
    col = mix(uDeep * 0.78, col * 1.05, smoothstep(0.0, 0.75, ndv));
    // key light from the upper left
    float side = dot(N, normalize(vec3(-0.65, 0.35, 0.7)));
    col *= 0.9 + 0.18 * side;
    // softboxes refracted through the water column
    float r1 = smoothstep(-0.62, -0.5, nv.x) * (1.0 - smoothstep(-0.36, -0.22, nv.x));
    float r2 = smoothstep(0.42, 0.5, nv.x) * (1.0 - smoothstep(0.56, 0.64, nv.x));
    col += (r1 * 0.13 + r2 * 0.07) * vec3(0.85, 0.97, 1.0) * (1.0 - depth * 0.5);
    // caustic shimmer, strongest near the surface
    col += caustic(vLocal, uTime) * 0.085 * (1.0 - depth * 0.75) * vec3(0.85, 0.97, 1.0);
    // bright meniscus line where the body meets the surface
    float men = 1.0 - smoothstep(0.0, 0.028, -s);
    col = mix(col, vec3(0.93, 0.985, 1.0), men * 0.8);
    // thin rim light (refraction at the silhouette)
    float fres = pow(1.0 - ndv, 4.0);
    col += fres * mix(vec3(0.2, 0.42, 0.62), vec3(0.3, 0.6, 0.9), uDark);
    float a = clamp(uAlpha + men * 0.1 + fres * 0.1, 0.0, 1.0);
    gl_FragColor = vec4(col * a, a);
  } else {
    // Back faces visible through the "hole" = the liquid's top surface.
    vec3 rd = normalize(vWorld - cameraPosition);
    float dn = dot(rd, uN);
    float t = dot(uP - cameraPosition, uN) / dn;
    vec3 sp = cameraPosition + rd * t;
    vec2 q = (sp - uP).xz;
    float r = length(q);
    // Near the rim the rippled clip line and the flat plane disagree a little;
    // treat everything close to the circle as surface so no dark slivers appear.
    if (dn < 0.0 && r < uSurfR + 0.35) {
      q *= min(1.0, uSurfR / max(r, 1e-4));
      r = min(r, uSurfR);
      float e = 0.012;
      float h0 = waveH(q);
      float hx = waveH(q + vec2(e, 0.0));
      float hz = waveH(q + vec2(0.0, e));
      vec3 n = normalize(uN + vec3(-(hx - h0) / e, 0.0, -(hz - h0) / e) * 0.85);
      float ndv = clamp(dot(n, -rd), 0.0, 1.0);
      float fres = 0.03 + 0.97 * pow(1.0 - ndv, 5.0);
      vec3 col = uSurf;
      // looking down into it: a little depth toward the centre
      col = mix(col, mix(uTop, uSurf, 0.5), smoothstep(0.0, uSurfR, uSurfR - r) * 0.35);
      vec3 refl = reflect(rd, n);
      vec3 sky = mix(vec3(0.78, 0.9, 1.0), vec3(1.0), smoothstep(0.0, 0.7, refl.y));
      col = mix(col, sky, clamp(fres, 0.25, 1.0) * 0.55);
      float spec = pow(max(dot(refl, normalize(uLight)), 0.0), 90.0);
      col += spec * 0.9;
      // glinting ripples
      col += smoothstep(0.004, 0.02, h0) * 0.06;
      // meniscus ring hugging the glass
      float edge = smoothstep(uSurfR - 0.085, uSurfR - 0.005, r);
      col = mix(col, vec3(0.96, 0.995, 1.0), edge * 0.75);
      float a = 0.93;
      gl_FragColor = vec4(col * a, a);
    } else {
      vec3 col = uDeep * 0.85;
      gl_FragColor = vec4(col * uAlpha, uAlpha);
    }
  }
}`;

const BUBBLE_VERT = /* glsl */ `
attribute float aSize;
attribute float aAlpha;
uniform float uScale;
varying float vAlpha;
varying vec3 vWorld;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vec4 mv = viewMatrix * wp;
  gl_PointSize = aSize * uScale / max(0.1, -mv.z);
  vAlpha = aAlpha;
  gl_Position = projectionMatrix * mv;
}`;

const BUBBLE_FRAG = /* glsl */ `
uniform vec3 uP;
uniform vec3 uN;
varying float vAlpha;
varying vec3 vWorld;
void main() {
  if (vAlpha < 0.01) discard;
  if (dot(vWorld - uP, uN) > -0.012) discard;
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c) * 2.0;
  if (d > 1.0) discard;
  float ring = smoothstep(0.5, 0.86, d) * (1.0 - smoothstep(0.86, 1.0, d));
  float hl = 1.0 - smoothstep(0.0, 0.24, length(c - vec2(-0.15, -0.15)));
  float a = (ring * 0.75 + hl * 0.9 + 0.06) * vAlpha;
  gl_FragColor = vec4(vec3(0.93, 0.98, 1.0) * a, a);
}`;

/* ------------------------------------------------------------------ */
/* Textures                                                            */
/* ------------------------------------------------------------------ */
const FONT_STACK = '"SF Pro Rounded", ui-rounded, Nunito, "Avenir Next", -apple-system, system-ui, "Segoe UI", Roboto, sans-serif';

function drawGraduations(canvas, labels) {
  const W = canvas.width, H = canvas.height;
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, W, H);
  const yPx = (y) => H * (1 - (y - BAND0) / (BAND1 - BAND0));
  const lvlY = (L) => FILL0 + L * (FILL1 - FILL0);
  const u0 = Math.round(0.072 * W);
  const s = W / 2048;

  g.lineCap = 'round';
  g.shadowColor = 'rgba(8, 32, 66, 0.5)';
  g.shadowBlur = 3 * s;
  g.shadowOffsetY = 1 * s;
  for (let i = 1; i <= 20; i++) {
    const L = i / 20;
    const y = yPx(lvlY(L));
    if (y < 6 * s) continue;
    const major = i % 5 === 0;
    const len = (major ? 62 : i % 2 === 0 ? 38 : 22) * s;
    g.strokeStyle = major ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.78)';
    g.lineWidth = (major ? 5 : 3.2) * s;
    g.beginPath();
    g.moveTo(u0, y);
    g.lineTo(u0 + len, y);
    g.stroke();
  }
  // vertical spine
  g.lineWidth = 2.4 * s;
  g.strokeStyle = 'rgba(255,255,255,0.45)';
  g.beginPath();
  g.moveTo(u0, yPx(lvlY(0.05)));
  g.lineTo(u0, yPx(lvlY(1)));
  g.stroke();

  const list = Array.isArray(labels) ? labels.filter((x) => x != null && x !== '') : [];
  g.fillStyle = 'rgba(255,255,255,0.95)';
  g.font = `700 ${Math.round(44 * s)}px ${FONT_STACK}`;
  g.textBaseline = 'middle';
  list.forEach((txt, k) => {
    const L = (k + 1) / list.length;
    let y = yPx(lvlY(L));
    y = Math.max(26 * s, y);
    g.fillText(String(txt), u0 + 78 * s, y);
  });

  // Embossed wordmark near the base, centred on the front (u = 0 wraps).
  const wy = yPx(0.43);
  g.font = `800 ${Math.round(86 * s)}px ${FONT_STACK}`;
  g.textAlign = 'center';
  for (const x of [0, W]) {
    g.shadowColor = 'transparent';
    g.fillStyle = 'rgba(10, 40, 80, 0.16)';
    g.fillText('sip', x + 2 * s, wy + 3 * s);
    g.fillStyle = 'rgba(255,255,255,0.42)';
    g.fillText('sip', x, wy);
  }
  g.textAlign = 'left';
}

function shadowTexture() {
  // Contact shadow: darkest where the base meets the ground (r ≈ 0.49),
  // lighter under the glass, soft falloff outward.
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0.0, 'rgba(0,0,0,0.10)');
  gr.addColorStop(0.36, 'rgba(0,0,0,0.16)');
  gr.addColorStop(0.46, 'rgba(0,0,0,0.42)');
  gr.addColorStop(0.5, 'rgba(0,0,0,0.5)');
  gr.addColorStop(0.56, 'rgba(0,0,0,0.3)');
  gr.addColorStop(0.68, 'rgba(0,0,0,0.12)');
  gr.addColorStop(0.85, 'rgba(0,0,0,0.035)');
  gr.addColorStop(1.0, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  gr.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */
export function createBottle(container, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  if (!container) throw new Error('createBottle: container element required');

  let renderer = null;
  try {
    const probe = document.createElement('canvas');
    const ok = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!ok) throw new Error('no webgl');
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    return createFallback(container, o);
  }
  return createGL(container, o, renderer);
}

function createGL(container, o, renderer) {
  const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const disposables = [];
  const track = (x) => (disposables.push(x), x);

  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  const canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;outline:none';
  canvas.setAttribute('aria-hidden', 'true');
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new THREE.RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  pmrem.dispose();

  const FOV = 25;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  const ELEV = THREE.MathUtils.degToRad(11);
  const CENTER_Y = 1.6;

  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(-3, 5, 4);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xdfefff, 0.5);
  fill.position.set(4, 2, 3);
  scene.add(fill);

  const root = new THREE.Group();
  root.rotation.order = 'ZYX';
  scene.add(root);

  /* --- colors / uniforms --- */
  const cTop = srgb(o.liquidColor);
  const cDeep = o.liquidColor2 ? srgb(o.liquidColor2) : deepen(cTop);
  const cSurf = new THREE.Vector3().copy(cTop).lerp(new THREE.Vector3(1, 1, 1), 0.42);
  const shared = {
    uP: { value: new THREE.Vector3(0, FILL0, 0) },
    uN: { value: new THREE.Vector3(0, 1, 0) },
    uTime: { value: 0 },
    uAmp: { value: 0.005 },
    uRingT: { value: 10 },
    uRingA: { value: 0 },
  };
  const uDark = { value: o.dark ? 1 : 0 };

  /* --- glass --- */
  const glassGeo = track(new THREE.LatheGeometry(glassProfile(), 112));
  const mkGlass = (side, back) => track(new THREE.ShaderMaterial({
    vertexShader: GLASS_VERT,
    fragmentShader: GLASS_FRAG,
    uniforms: { uDark, uBack: { value: back } },
    transparent: true,
    depthWrite: false,
    side,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendEquation: THREE.AddEquation,
  }));
  const glassBack = new THREE.Mesh(glassGeo, mkGlass(THREE.BackSide, 1));
  glassBack.renderOrder = 1;
  const glassFront = new THREE.Mesh(glassGeo, mkGlass(THREE.FrontSide, 0));
  glassFront.renderOrder = 6;
  root.add(glassBack, glassFront);

  /* --- water --- */
  const waterGeo = track(new THREE.LatheGeometry(waterProfile(), 96));
  const waterMat = track(new THREE.ShaderMaterial({
    vertexShader: WATER_VERT,
    fragmentShader: WATER_FRAG,
    uniforms: {
      ...shared,
      uSurfR: { value: R - TH },
      uTop: { value: cTop },
      uDeep: { value: cDeep },
      uSurf: { value: cSurf },
      uDark,
      uAlpha: { value: 0.86 },
      uLight: { value: new THREE.Vector3(-0.35, 0.8, 0.5) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide, // with forceSinglePass off three renders back faces, then front faces
    forceSinglePass: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendEquation: THREE.AddEquation,
  }));
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.renderOrder = 2;
  root.add(water);

  /* --- bubbles --- */
  const NB = 56;
  const bPos = new Float32Array(NB * 3);
  const bSize = new Float32Array(NB);
  const bAlpha = new Float32Array(NB);
  const bubbles = Array.from({ length: NB }, () => ({ on: false, x: 0, y: 0, z: 0, vy: 0, age: 0, seed: 0, size: 0 }));
  const bGeo = track(new THREE.BufferGeometry());
  bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3).setUsage(THREE.DynamicDrawUsage));
  bGeo.setAttribute('aSize', new THREE.BufferAttribute(bSize, 1).setUsage(THREE.DynamicDrawUsage));
  bGeo.setAttribute('aAlpha', new THREE.BufferAttribute(bAlpha, 1).setUsage(THREE.DynamicDrawUsage));
  bGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.2, 0), 2);
  const uScale = { value: 400 };
  const bMat = track(new THREE.ShaderMaterial({
    vertexShader: BUBBLE_VERT,
    fragmentShader: BUBBLE_FRAG,
    uniforms: { uScale, uP: shared.uP, uN: shared.uN },
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  }));
  const bubblePts = new THREE.Points(bGeo, bMat);
  bubblePts.renderOrder = 3;
  bubblePts.frustumCulled = false;
  root.add(bubblePts);

  /* --- graduations --- */
  const gradCanvas = document.createElement('canvas');
  gradCanvas.width = 2048;
  gradCanvas.height = Math.round((2048 * (BAND1 - BAND0)) / (2 * Math.PI * BAND_R));
  let labels = o.labels;
  drawGraduations(gradCanvas, labels);
  const gradTex = track(new THREE.CanvasTexture(gradCanvas));
  gradTex.colorSpace = THREE.SRGBColorSpace;
  gradTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const gradGeo = track(new THREE.CylinderGeometry(BAND_R, BAND_R, BAND1 - BAND0, 128, 1, true));
  const gradMat = track(new THREE.MeshBasicMaterial({
    map: gradTex,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    opacity: 0.92,
  }));
  const grad = new THREE.Mesh(gradGeo, gradMat);
  grad.position.y = (BAND0 + BAND1) / 2;
  grad.renderOrder = 5;
  root.add(grad);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (disposed) return;
      drawGraduations(gradCanvas, labels);
      gradTex.needsUpdate = true;
    }).catch(() => {});
  }

  /* --- cap, steel collar, loop --- */
  const capMat = track(new THREE.MeshPhysicalMaterial({
    color: o.capColor,
    roughness: 0.4,
    metalness: 0,
    clearcoat: 0.7,
    clearcoatRoughness: 0.28,
    envMapIntensity: 0.95,
  }));
  const cap = new THREE.Mesh(track(capGeometry()), capMat);
  const handle = new THREE.Mesh(track(new THREE.TorusGeometry(0.17, 0.05, 20, 48, Math.PI)), capMat);
  handle.position.y = CAP_Y1 - 0.012;
  const steelMat = track(new THREE.MeshPhysicalMaterial({ color: 0xdfe5ec, metalness: 1, roughness: 0.2, envMapIntensity: 1.1 }));
  const collar = new THREE.Mesh(track(new THREE.TorusGeometry(CAP_R - 0.012, 0.016, 12, 112)), steelMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = CAP_Y0 + 0.006;
  root.add(cap, handle, collar);

  /* --- ground: contact shadow + liquid glow --- */
  const shadowMat = track(new THREE.MeshBasicMaterial({ map: track(shadowTexture()), transparent: true, depthWrite: false, toneMapped: false, color: 0x0a1a30 }));
  const shadow = new THREE.Mesh(track(new THREE.PlaneGeometry(2.7, 2.7)), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.004;
  shadow.renderOrder = 0;
  scene.add(shadow);
  const glowMat = track(new THREE.MeshBasicMaterial({ map: track(glowTexture()), transparent: true, depthWrite: false, toneMapped: false, color: new THREE.Color().setRGB(cTop.x, cTop.y, cTop.z, THREE.SRGBColorSpace) }));
  const glow = new THREE.Mesh(track(new THREE.PlaneGeometry(2.2, 2.2)), glowMat);
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = -0.002;
  glow.renderOrder = 0;
  scene.add(glow);

  function applyDark() {
    const d = uDark.value;
    shadowMat.opacity = d ? 0.85 : 0.62;
    glowMat.blending = d ? THREE.AdditiveBlending : THREE.NormalBlending;
    glowMat.needsUpdate = true;
    renderer.toneMappingExposure = d ? 1.08 : 1.0;
    capMat.envMapIntensity = d ? 1.15 : 0.95;
  }
  applyDark();

  /* ---------------------------------------------------------------- */
  /* State                                                            */
  /* ---------------------------------------------------------------- */
  const clampL = (x) => Math.min(1, Math.max(0, Number.isFinite(+x) ? +x : 0));
  const st = {
    level: clampL(o.level), levelV: 0, target: clampL(o.level),
    wx: 0, wz: 0, vx: 0, vz: 0, tx: 0, tz: 0,
    ang: 0, w: 0, wPrev: 0,
    ringT: 10, ringA: 0,
    t: 0, idleBubble: 1.2,
  };
  let drag = null;
  let running = false;
  let paused = false;
  let visible = true;
  let disposed = false;
  let raf = 0;
  let last = 0;
  let width = 0, height = 0;

  /* --- sizing --- */
  function resize() {
    const w = Math.round(container.clientWidth);
    const h = Math.round(container.clientHeight);
    if (!w || !h) return false;
    if (w === width && h === height) return true;
    width = w; height = h;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const halfH = 1.78, halfW = 0.92;
    const tanV = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const dist = Math.max(halfH / tanV, halfW / (tanV * camera.aspect)) * 1.06;
    camera.position.set(0, CENTER_Y + Math.sin(ELEV) * dist, Math.cos(ELEV) * dist);
    camera.lookAt(0, CENTER_Y, 0);
    camera.updateProjectionMatrix();
    uScale.value = (h * dpr) / (2 * tanV);
    return true;
  }

  /* --- bubbles --- */
  function spawnBubble(nearSurface = false) {
    const b = bubbles.find((x) => !x.on);
    if (!b) return;
    const surfY = FILL0 + st.level * (FILL1 - FILL0);
    if (surfY - BASE_Y < 0.12) return;
    const a = Math.random() * Math.PI * 2;
    const rr = Math.sqrt(Math.random()) * (R - TH) * 0.82;
    b.on = true;
    b.x = Math.sin(a) * rr;
    b.z = Math.cos(a) * rr;
    b.y = nearSurface
      ? Math.max(BASE_Y + 0.05, surfY - 0.15 - Math.random() * 0.5)
      : BASE_Y + 0.04 + Math.random() * Math.max(0.05, (surfY - BASE_Y) * 0.55);
    b.vy = 0.35 + Math.random() * 0.55;
    b.age = 0;
    b.seed = Math.random() * 100;
    b.size = 0.018 + Math.random() * 0.03;
  }

  function updateBubbles(dt) {
    const surfY = FILL0 + st.level * (FILL1 - FILL0);
    for (let i = 0; i < NB; i++) {
      const b = bubbles[i];
      if (b.on) {
        b.age += dt;
        b.vy = Math.min(1.3, b.vy + dt * 0.35);
        b.y += b.vy * dt;
        b.x += Math.sin(st.t * 3.1 + b.seed) * 0.05 * dt;
        b.z += Math.cos(st.t * 2.7 + b.seed) * 0.05 * dt;
        const fadeIn = Math.min(1, b.age * 5);
        const fadeTop = smooth01((surfY - b.y) / 0.12);
        bAlpha[i] = fadeIn * fadeTop;
        bSize[i] = b.size;
        if (b.y > surfY + 0.02) { b.on = false; bAlpha[i] = 0; }
      } else {
        bAlpha[i] = 0;
        bSize[i] = 0;
      }
      bPos[i * 3] = b.x;
      bPos[i * 3 + 1] = b.y;
      bPos[i * 3 + 2] = b.z;
    }
    bGeo.attributes.position.needsUpdate = true;
    bGeo.attributes.aSize.needsUpdate = true;
    bGeo.attributes.aAlpha.needsUpdate = true;
  }

  /* --- frame --- */
  const tmpV = new THREE.Vector3();
  function step(dt) {
    st.t += dt;
    const t = st.t;

    // level spring (slightly underdamped → a little overshoot)
    {
      const K = 46, C = 2 * Math.sqrt(K) * 0.62;
      const a = -K * (st.level - st.target) - C * st.levelV;
      st.levelV += a * dt;
      st.level += st.levelV * dt;
      if (st.level < 0) { st.level = 0; st.levelV = 0; }
    }

    // spin: inertia + soft return to facing front + idle sway
    if (!drag) {
      const front = Math.round(st.ang / (Math.PI * 2)) * Math.PI * 2;
      const sway = reduceMotion ? 0 : Math.sin(t * 0.32) * 0.34;
      const K = 2.2, C = 2.1;
      const a = -K * (st.ang - (front + sway)) - C * st.w;
      st.w += a * dt;
      st.ang += st.w * dt;
    }
    // spin changes slosh the liquid
    const dw = st.w - st.wPrev;
    st.wPrev = st.w;
    st.vx += THREE.MathUtils.clamp(dw * 0.09, -0.6, 0.6);
    st.vz += THREE.MathUtils.clamp(dw * 0.04, -0.3, 0.3);

    // wobble spring (the liquid plane normal)
    {
      const K = 38, C = 1.7;
      st.vx += (-K * (st.wx - st.tx) - C * st.vx) * dt;
      st.vz += (-K * (st.wz - st.tz) - C * st.vz) * dt;
      st.wx = THREE.MathUtils.clamp(st.wx + st.vx * dt, -0.42, 0.42);
      st.wz = THREE.MathUtils.clamp(st.wz + st.vz * dt, -0.42, 0.42);
    }

    // pose
    root.rotation.y = st.ang;
    root.rotation.z = reduceMotion ? 0 : Math.sin(t * 0.7) * 0.012;
    root.position.y = reduceMotion ? 0 : Math.sin(t * 1.15) * 0.018 + 0.004;
    root.updateMatrixWorld(true);

    // liquid plane
    const fillY = FILL0 + st.level * (FILL1 - FILL0);
    root.localToWorld(tmpV.set(0, fillY, 0));
    shared.uP.value.copy(tmpV);
    shared.uN.value.set(st.wx, 1, st.wz).normalize();
    waterMat.uniforms.uSurfR.value = waterR(fillY);
    water.visible = st.level > 0.004;
    shared.uTime.value = t;
    const energy = Math.min(1, Math.hypot(st.vx, st.vz) * 0.5 + Math.abs(st.w) * 0.08);
    shared.uAmp.value = (reduceMotion ? 0.002 : 0.0045) + energy * 0.018;
    st.ringT += dt;
    shared.uRingT.value = st.ringT;
    shared.uRingA.value = st.ringA;

    // bubbles
    st.idleBubble -= dt;
    if (st.idleBubble <= 0 && !reduceMotion) {
      if (st.level > 0.06) spawnBubble(false);
      st.idleBubble = 0.9 + Math.random() * 1.8;
    }
    updateBubbles(dt);

    // ground
    const lift = root.position.y;
    const sh = 1 - lift * 4;
    shadow.scale.setScalar(1 + lift * 2.5);
    shadowMat.opacity = (uDark.value ? 0.85 : 0.62) * sh;
    const glowAmt = smooth01(st.level * 1.6);
    glow.scale.setScalar(0.85 + glowAmt * 0.2);
    glowMat.opacity = (uDark.value ? 0.34 : 0.22) * glowAmt;
  }

  function render() {
    renderer.render(scene, camera);
  }

  function loop(now) {
    raf = 0;
    if (!running) return;
    raf = requestAnimationFrame(loop);
    if (!resize()) return;
    const dt = last ? Math.min(1 / 30, Math.max(0, (now - last) / 1000)) : 1 / 60;
    last = now;
    step(dt);
    render();
  }

  function updateRunning() {
    const should = !paused && visible && !document.hidden && !disposed;
    if (should && !running) {
      running = true;
      last = 0;
      raf = requestAnimationFrame(loop);
    } else if (!should && running) {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  /* --- observers / listeners --- */
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
    if (resize() && !running) { step(0); render(); }
  }) : null;
  ro && ro.observe(container);
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((entries) => {
    for (const e of entries) visible = e.isIntersecting;
    updateRunning();
  }) : null;
  io && io.observe(canvas);
  const onVis = () => updateRunning();
  document.addEventListener('visibilitychange', onVis);
  const onResizeWin = () => { width = 0; resize(); };
  window.addEventListener('resize', onResizeWin);

  // Device tilt: the liquid stays level with real gravity.
  let tiltPrev = null;
  const onOrient = (e) => {
    if (e.gamma == null) return;
    const g = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(e.gamma, -35, 35));
    const b = THREE.MathUtils.degToRad(THREE.MathUtils.clamp((e.beta ?? 45) - 45, -30, 30));
    st.tx = -Math.sin(g) * 0.55;
    st.tz = Math.sin(b) * 0.18;
    if (tiltPrev) {
      const d = g - tiltPrev;
      st.vx += THREE.MathUtils.clamp(-d * 2.2, -0.5, 0.5);
    }
    tiltPrev = g;
  };
  window.addEventListener('deviceorientation', onOrient);

  // Horizontal drag spins the bottle (vertical gestures stay page scrolls).
  const onDown = (e) => {
    if (!o.interactive) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, t0: performance.now(), tLast: performance.now(), mode: null, captured: false };
  };
  const onMove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.mode) {
      if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy) * 1.1) {
        drag.mode = 'spin';
        try { canvas.setPointerCapture(e.pointerId); drag.captured = true; } catch {}
      } else if (Math.abs(dy) > 8) {
        drag = null;
        return;
      } else return;
    }
    const now = performance.now();
    const ddx = e.clientX - drag.x;
    drag.x = e.clientX;
    const dts = Math.max(0.008, (now - drag.tLast) / 1000);
    drag.tLast = now;
    const k = 2.6 / Math.max(160, width);
    const dAng = ddx * k * Math.PI;
    st.ang += dAng;
    st.w = st.w * 0.4 + (dAng / dts) * 0.6;
    e.preventDefault();
  };
  const onUp = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const wasTap = !drag.mode && performance.now() - drag.t0 < 320;
    if (drag.captured) { try { canvas.releasePointerCapture(e.pointerId); } catch {} }
    drag = null;
    if (wasTap) {
      st.vx += (Math.random() < 0.5 ? -1 : 1) * 0.55;
      st.vz += (Math.random() - 0.5) * 0.4;
      st.ringT = 0;
      st.ringA = 0.006;
    }
  };
  const onCancel = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onCancel);

  const onLost = (e) => { e.preventDefault(); running = false; };
  const onRestored = () => { width = 0; updateRunning(); };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  // first frame
  resize();
  step(1 / 60);
  updateRunning();

  /* ---------------------------------------------------------------- */
  const api = {
    el: canvas,
    setLevel(fraction, { animate = true } = {}) {
      const L = clampL(fraction);
      const d = L - st.target;
      st.target = L;
      if (!animate) {
        st.level = L;
        st.levelV = 0;
      } else if (Math.abs(d) > 0.001) {
        const kick = THREE.MathUtils.clamp(Math.abs(d) * 4.5, 0.15, 1.4);
        st.vx += (Math.random() < 0.5 ? -1 : 1) * kick;
        st.vz += (Math.random() - 0.5) * kick * 0.5;
      }
      if (!running && width) { step(0); render(); }
    },
    splash(strength = 1) {
      const s = THREE.MathUtils.clamp(+strength || 1, 0, 3);
      st.vx += (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 0.5) * s;
      st.vz += (Math.random() - 0.5) * 0.8 * s;
      st.ringT = 0;
      st.ringA = 0.012 * Math.min(1.6, s);
      const n = Math.round(10 + 10 * s);
      for (let i = 0; i < n; i++) spawnBubble(i % 3 === 0);
    },
    setStyle({ capColor, liquidColor, liquidColor2, labels: lbl } = {}) {
      if (capColor) capMat.color.set(capColor);
      if (liquidColor) {
        srgb(liquidColor, cTop);
        cSurf.copy(cTop).lerp(new THREE.Vector3(1, 1, 1), 0.42);
        glowMat.color.setRGB(cTop.x, cTop.y, cTop.z, THREE.SRGBColorSpace);
        if (!liquidColor2) cDeep.copy(deepen(cTop));
      }
      if (liquidColor2) srgb(liquidColor2, cDeep);
      if (lbl) {
        labels = lbl;
        drawGraduations(gradCanvas, labels);
        gradTex.needsUpdate = true;
      }
      if (!running && width) { step(0); render(); }
    },
    setDark(isDark) {
      uDark.value = isDark ? 1 : 0;
      applyDark();
      if (!running && width) { step(0); render(); }
    },
    pause() { paused = true; updateRunning(); },
    resume() { paused = false; updateRunning(); },
    dispose() {
      if (disposed) return;
      disposed = true;
      running = false;
      if (raf) cancelAnimationFrame(raf);
      ro && ro.disconnect();
      io && io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('resize', onResizeWin);
      window.removeEventListener('deviceorientation', onOrient);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      for (const d of disposables) { try { d.dispose(); } catch {} }
      try { envRT.dispose(); } catch {}
      try { renderer.dispose(); renderer.forceContextLoss(); } catch {}
      canvas.remove();
    },
  };
  return api;
}

/* ------------------------------------------------------------------ */
/* SVG fallback (no WebGL)                                             */
/* ------------------------------------------------------------------ */
let fbId = 0;
function createFallback(container, o) {
  const id = `sipb${++fbId}`;
  const wrap = document.createElement('div');
  wrap.style.cssText = 'width:100%;height:100%;display:flex;align-items:center;justify-content:center;pointer-events:none';
  const body = 'M62 112 C62 92 74 84 78 76 L78 52 L122 52 L122 76 C126 84 138 92 138 112 L138 292 Q138 306 124 306 L76 306 Q62 306 62 292 Z';
  wrap.innerHTML = `
<svg viewBox="0 0 200 330" style="height:100%;max-width:100%;overflow:visible" aria-hidden="true">
  <defs>
    <clipPath id="${id}c"><path d="${body}"/></clipPath>
    <linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${o.liquidColor}"/>
      <stop offset="1" stop-color="${o.liquidColor2 || '#1660F0'}"/>
    </linearGradient>
    <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#fff" stop-opacity=".55"/>
      <stop offset=".18" stop-color="#fff" stop-opacity=".08"/>
      <stop offset=".8" stop-color="#fff" stop-opacity=".04"/>
      <stop offset=".9" stop-color="#fff" stop-opacity=".45"/>
      <stop offset="1" stop-color="#fff" stop-opacity=".1"/>
    </linearGradient>
    <radialGradient id="${id}s"><stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
  </defs>
  <ellipse cx="100" cy="308" rx="62" ry="9" fill="url(#${id}s)"/>
  <g clip-path="url(#${id}c)">
    <g data-fill>
      <path data-wave fill="url(#${id}w)" d=""/>
    </g>
  </g>
  <path d="${body}" fill="url(#${id}g)" stroke="rgba(120,150,180,.55)" stroke-width="1.5"/>
  <rect data-cap x="73" y="22" width="54" height="34" rx="9" fill="${o.capColor}"/>
  <path d="M86 24 Q100 4 114 24" fill="none" stroke="${o.capColor}" stroke-width="6" stroke-linecap="round"/>
</svg>`;
  container.appendChild(wrap);
  const wave = wrap.querySelector('[data-wave]');
  const capEl = wrap.querySelector('[data-cap]');
  const loopEl = wrap.querySelector('svg > path:last-child');
  const stops = wrap.querySelectorAll(`#${id}w stop`);
  let level = Math.min(1, Math.max(0, +o.level || 0)), target = level, vel = 0, amp = 2, raf = 0, paused = false, t = 0, disposed = false;

  function draw() {
    const top = 302 - level * 196;
    let d = `M50 ${top}`;
    for (let x = 50; x <= 150; x += 5) d += ` L${x} ${(top + Math.sin(x / 9 + t * 2.4) * amp).toFixed(2)}`;
    d += ' L150 320 L50 320 Z';
    wave.setAttribute('d', d);
  }
  function tick() {
    raf = 0;
    if (paused || disposed) return;
    t += 1 / 60;
    const a = -40 * (level - target) - 8 * vel;
    vel += a / 60;
    level += vel / 60;
    amp += (2 - amp) * 0.03;
    draw();
    raf = requestAnimationFrame(tick);
  }
  draw();
  raf = requestAnimationFrame(tick);
  return {
    el: wrap,
    setLevel(f, { animate = true } = {}) {
      target = Math.min(1, Math.max(0, +f || 0));
      if (!animate) { level = target; vel = 0; draw(); } else amp = 6;
    },
    splash(s = 1) { amp = 4 + 5 * Math.min(2, s); },
    setStyle({ capColor, liquidColor, liquidColor2 } = {}) {
      if (capColor) { capEl.setAttribute('fill', capColor); loopEl.setAttribute('stroke', capColor); }
      if (liquidColor) stops[0].setAttribute('stop-color', liquidColor);
      if (liquidColor2) stops[1].setAttribute('stop-color', liquidColor2);
    },
    setDark() {},
    pause() { paused = true; if (raf) cancelAnimationFrame(raf); raf = 0; },
    resume() { if (!paused) return; paused = false; if (!raf) raf = requestAnimationFrame(tick); },
    dispose() { disposed = true; if (raf) cancelAnimationFrame(raf); wrap.remove(); },
  };
}
