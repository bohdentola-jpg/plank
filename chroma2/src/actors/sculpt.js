// Sculpted parts of a Chromeleon: body, clothes, shoes, hats. Every part is
// meshed once, cached, and stitched into a single skinned geometry per look, so
// a whole dressed character is one draw call.
import * as THREE from 'three';
import { smin, smax, sph, ell, cone, rbox, torus, mesh } from './sdf.js';
import { J, BI, weightsAt } from './rig.js';

// surface kinds; the character shader looks up colour and finish by these
export const R = { skin: 0, eye: 1, c1: 2, c2: 3, pants: 4, shoe1: 5, shoe2: 6, hat1: 7, hat2: 8, tank: 9, dark: 10, metal: 11, inner: 12, glow: 13, glass: 14 };
export const EYE = { x: 0.128, y: 1.04, z: 0.118, r: 0.079 };

const cache = new Map();
const W = [];
// Level of detail: the same sculptures meshed on a coarser grid. Far away, the
// finest trims are left out altogether.
export const LODS = [1, 1.9];
let LOD = 0;
const EMPTY = { pos: new Float32Array(0), nor: new Float32Array(0), idx: [], info: new Float32Array(0), si: new Uint8Array(0), sw: new Float32Array(0) };
// info(x, y, z) -> [team tint 0..1, pattern coordinate]
function sculpt(key, reg, weights, cell, min, max, f, info = null) {
  key += '@' + LOD;
  if (cache.has(key)) return cache.get(key);
  if (LOD === 1 && cell < 0.0119 && reg !== R.eye) return EMPTY;
  const m = mesh(f, min, max, Math.min(cell * LODS[LOD], reg === R.eye ? 0.02 : 0.026)), n = m.pos.length / 3;
  const p = { pos: m.pos, nor: m.nor, idx: m.idx, info: new Float32Array(n * 3), si: new Uint8Array(n * 4), sw: new Float32Array(n * 4) };
  for (let i = 0; i < n; i++) {
    const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2], q = info ? info(x, y, z) : null;
    p.info[i * 3] = reg; p.info[i * 3 + 1] = q ? q[0] : 0; p.info[i * 3 + 2] = q ? q[1] : 0;
    weightsAt(typeof weights === 'function' ? weights(x, y, z) : weights, x, y, z, W);
    W.forEach(([b, w], k) => { p.si[i * 4 + k] = b; p.sw[i * 4 + k] = w; });
  }
  cache.set(key, p);
  return p;
}
// ------------------------------------------------------------------ body
const C = 0.0145;
const armDir = Math.SQRT1_2;
const alongArm = (x, y) => (Math.abs(x) - J.shL[0]) * armDir - (y - J.shL[1]) * armDir; // 0 shoulder, 0.158 elbow, 0.30 wrist
const trunk = (x, y, z, o = 0) => smin(ell(x, y, z, 0, 0.545, -0.004, 0.1 + o, 0.085 + o, 0.082 + o), ell(x, y, z, 0, 0.68, 0, 0.106 + o, 0.105 + o, 0.08 + o), 0.09);
const arm = (x, y, z, o = 0) => { const ax = Math.abs(x); return smin(cone(ax, y, z, J.shL, J.elL, 0.041 + o, 0.035 + o), cone(ax, y, z, J.elL, J.haL, 0.035 + o, 0.03 + o), 0.01); };
const leg = (x, y, z, o = 0) => { const ax = Math.abs(x); return smin(cone(ax, y, z, J.hipL, J.knL, 0.056 + o, 0.045 + o), cone(ax, y, z, J.knL, J.ftL, 0.045 + o, 0.037 + o), 0.012); };

const skull = (x, y, z) => {
  const ax = Math.abs(x);
  let d = smin(ell(x, y, z, 0, 1.005, -0.02, 0.172, 0.165, 0.178), ell(x, y, z, 0, 0.925, 0.025, 0.148, 0.098, 0.145), 0.08);
  d = smin(d, ell(x, y, z, 0, 0.93, 0.15, 0.1, 0.066, 0.085), 0.075); // snout
  d = smin(d, sph(ax, y, z, 0.024, 0.968, 0.212, 0.012), 0.03); // nostril bumps
  d = smin(d, sph(ax, y, z, EYE.x - 0.012, EYE.y + 0.002, EYE.z - 0.03, 0.092), 0.035); // eye turrets
  d = smax(d, -sph(ax, y, z, EYE.x + 0.014, EYE.y, EYE.z + 0.062, 0.071), 0.02); // rolled lid around the eye
  d = smin(d, cone(x, y, z, [0, 0.78, -0.004], [0, 0.9, -0.01], 0.05, 0.07), 0.05);
  return d;
};
const CREST = {
  // swept casque, like a quiff
  crest: (x, y, z) => smin(smin(cone(x, y, z, [0, 1.1, 0.07], [0, 1.225, -0.01], 0.06, 0.055), cone(x, y, z, [0, 1.225, -0.01], [0, 1.275, -0.12], 0.055, 0.04), 0.06), cone(x, y, z, [0, 1.275, -0.12], [0, 1.24, -0.225], 0.04, 0.008), 0.03),
  // webbed frill
  fan: (x, y, z) => {
    let d = 9;
    for (let i = 0; i < 5; i++) { const a = -0.75 + i * 0.62, l = 0.26 - Math.abs(i - 1.6) * 0.02; d = smin(d, cone(x, y, z, [0, 1.08, -0.05], [0, 1.08 + Math.cos(a) * l, -0.05 - Math.sin(a) * l], 0.036, 0.016), 0.035); }
    const r = Math.hypot(y - 1.08, z + 0.05), ang = Math.atan2(-(z + 0.05), y - 1.08);
    return smin(d, smax(smax(Math.abs(x) - 0.011, r - 0.215, 0.02), Math.abs(ang - 0.5) - 1.25, 0.03), 0.02);
  },
  // three horns
  horns: (x, y, z) => {
    const ax = Math.abs(x), h = (a, b, c, r) => smin(cone(ax, y, z, a, b, r, r * 0.72), cone(ax, y, z, b, c, r * 0.72, 0.007), 0.02);
    return smin(h([0.075, 1.12, 0.03], [0.105, 1.21, 0.045], [0.1, 1.285, 0.105], 0.045), cone(x, y, z, [0, 1.12, 0.09], [0, 1.225, 0.17], 0.045, 0.008), 0.02);
  },
  // round dome with two soft side lobes
  round: (x, y, z) => smin(ell(x, y, z, 0, 1.115, -0.05, 0.145, 0.105, 0.14), sph(Math.abs(x), y, z, 0.135, 1.13, -0.09, 0.066), 0.05),
};
function head(crest) {
  const g = CREST[crest];
  return sculpt('head-' + crest, R.skin, (x, y) => (y > 0.826 ? 'head' : 'neck'), 0.0135, [-0.26, 0.755, -0.3], [0.26, 1.4, 0.27], (x, y, z) => { const d = skull(x, y, z); return g && y > 1 ? smin(d, g(x, y, z), 0.04) : d; },
    (x, y, z) => { const t = g ? 1 - smooth(-0.01, 0.045, g(x, y, z)) : 0; return [t * smooth(1.08, 1.17, y), 0.35 + (0.1 - z) * 1.0 + (y - 0.95) * 0.5]; });
}
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const eyes = () => sculpt('eyes', R.eye, 'head', 0.0125, [-0.23, 0.94, 0.02], [0.23, 1.14, 0.22], (x, y, z) => sph(Math.abs(x), y, z, EYE.x, EYE.y, EYE.z, EYE.r));

const handShape = (x, y, z) => {
  const ax = Math.abs(x), w = J.haL, d = armDir;
  const along = (t, u, v) => [w[0] + d * t - d * u, w[1] - d * t - d * u, v]; // t down the arm, u towards the palm (in-down), v front
  let r = sph(ax, y, z, ...along(0.03, 0.002, 0), 0.039);
  for (const v of [-0.019, 0.019]) r = smin(r, smin(cone(ax, y, z, along(0.05, 0, v), along(0.083, 0.012, v), 0.02, 0.019), cone(ax, y, z, along(0.083, 0.012, v), along(0.088, 0.04, v), 0.019, 0.017), 0.006), 0.012);
  return smin(r, cone(ax, y, z, along(0.03, 0.02, 0.022), along(0.056, 0.052, 0.028), 0.02, 0.016), 0.014);
};
const armsSkin = (cut) => sculpt('arms' + cut, R.skin, 'body', 0.0125, [-0.45, 0.4, -0.08], [0.45, 0.82, 0.08], (x, y, z) => {
  const s = alongArm(x, y), d = smin(arm(x, y, z), handShape(x, y, z), 0.02);
  return smax(d, cut - s, 0.004);
}, (x, y) => [smooth(0.24, 0.36, alongArm(x, y)) * 0.85, alongArm(x, y) + 0.1]);
const legsSkin = () => sculpt('legs', R.skin, 'legs', C, [-0.17, 0.06, -0.08], [0.17, 0.4, 0.08], (x, y, z) => smax(leg(x, y, z), y - 0.375, 0.004), (x, y) => [0, 0.8 - y]);
const TAILC = new THREE.CatmullRomCurve3([0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(...J['tail' + i]))), TN = 21;
const TAILP = Array.from({ length: TN + 1 }, (_, i) => TAILC.getPoint(i / TN).toArray()), TAILR = TAILP.map((_, i) => { const t = i / TN; return 0.058 - 0.036 * t ** 0.8 + Math.max(0, t - 0.86) * 0.05; });
const tail = () => sculpt('tail', R.skin, 'tail', C, [-0.08, 0.32, -0.55], [0.08, 0.77, -0.02], (x, y, z) => { let d = 9; for (let i = 0; i < TN; i++) d = smin(d, cone(x, y, z, TAILP[i], TAILP[i + 1], TAILR[i], TAILR[i + 1]), 0.004); return d; },
  (x, y, z) => { let b = 9, s = 0; for (let i = 0; i < TN; i++) { const A = TAILP[i], B = TAILP[i + 1], dy = B[1] - A[1], dz = B[2] - A[2], t = Math.max(0, Math.min(1, ((y - A[1]) * dy + (z - A[2]) * dz) / (dy * dy + dz * dz))), d = Math.hypot(x, y - A[1] - dy * t, z - A[2] - dz * t) - TAILR[i]; if (d < b) { b = d; s = (i + t) / TN * 7; } } return [smooth(2.6, 5.4, s), s * 0.105 + 0.12]; });

// ------------------------------------------------------------------ clothes
// One recipe per style. sleeve: metres down the arm (<=0 = none), hem: height
// of the bottom edge, thick: how far it stands off the body.
const CUT = {
  tee: { sleeve: 0.115, hem: 0.468, thick: 0.017, flare: 0.012, collar: 'crew', loose: 0.012 },
  tank: { sleeve: -0.012, hem: 0.474, thick: 0.013, flare: 0.006, collar: 'crew', wide: 0.02 },
  hoodie: { sleeve: 0.285, hem: 0.462, thick: 0.027, flare: 0.004, hood: 1, cuffs: 1, band: 1, pocket: 1, loose: 0.01, strings: 1 },
  jacket: { sleeve: 0.28, hem: 0.476, thick: 0.023, open: 0.032, collar: 'stand', cuffs: 1, band: 1, inner: 1, zip: 1 },
  varsity: { sleeve: 0.28, hem: 0.476, thick: 0.024, open: 0.02, collar: 'crew', cuffs: 1, band: 1, inner: 1, split: 1, buttons: 1 },
  raincoat: { sleeve: 0.27, hem: 0.375, thick: 0.026, flare: 0.03, hood: 1.15, buttons: 1, loose: 0.018, coat: 1 },
  vest: { sleeve: -0.006, hem: 0.47, thick: 0.034, puff: 1, open: 0.022, collar: 'stand', inner: 1 },
  sweater: { sleeve: 0.285, hem: 0.462, thick: 0.026, flare: 0.002, collar: 'roll', cuffs: 1, band: 1, loose: 0.012 },
  overalls: { sleeve: 0.115, hem: 0.5, thick: 0.014, collar: 'crew', loose: 0.012, bib: 1, swap: 1 },
  apron: { sleeve: 0.13, hem: 0.468, thick: 0.015, collar: 'crew', loose: 0.012, apron: 1, swap: 1 },
  cape: { sleeve: 0.115, hem: 0.468, thick: 0.015, collar: 'stand', loose: 0.01, cape: 1, swap: 1 },
  coat: { sleeve: 0.285, hem: 0.265, thick: 0.024, flare: 0.05, open: 0.014, collar: 'lapel', belt: 1, coat: 1, inner: 1 },
  guardcoat: { sleeve: 0.285, hem: 0.27, thick: 0.025, flare: 0.055, open: 0.014, collar: 'stand', belt: 1, coat: 1, inner: 1, epaulette: 1, cuffs: 1, buttons: 1 },
  seacoat: { sleeve: 0.285, hem: 0.33, thick: 0.027, flare: 0.04, collar: 'lapel', belt: 1, coat: 1, cuffs: 1, dbl: 1 },
};
CUT.sweater.knit = 1;
function clothes(style) {
  const k = CUT[style] || CUT.tee, key = 'cl-' + style, out = [];
  const main = k.swap ? R.inner : R.c1, trim = k.swap ? R.c1 : R.c2, wk = k.coat ? 'coat' : 'body';
  // the body of the garment, inflated by o
  const shell = (x, y, z, o) => {
    const fl = (k.flare || 0) * smooth(0.6, k.hem, y);
    let d = smin(trunk(x, y, z, k.thick + o + fl), ell(x, y, z, 0, 0.5, 0, 0.146 + k.thick + o + fl, 0.075 + k.thick + o, 0.108 + k.thick + o + fl), 0.05);
    if (k.coat && y < 0.56) { const g = Math.max(0, 0.54 - y), rx = 0.112 + k.thick + g * 0.3 + o, rz = 0.094 + k.thick + g * 0.26 + o, q = Math.hypot(x / rx, z / rz); d = smin(d, (q - 1) * Math.min(rx, rz) * 0.92, 0.03); }
    if (k.puff) d -= Math.abs(Math.sin((y - 0.47) * 46)) * 0.011 - 0.004;
    if (k.knit) d -= (Math.sin(Math.atan2(x, z) * 34) * 0.5 + 0.5) * 0.004;
    return d;
  };
  const sleeve = (x, y, z, o) => { const s = alongArm(x, y); return arm(x, y, z, k.thick * 0.75 + o + (k.loose || 0) * smooth(0, 0.12, s)) - (k.knit ? (Math.sin(s * 210) * 0.5 + 0.5) * 0.003 : 0); };
  const neckCut = (x, y, z, r = 0.062) => cone(x, y, z, [0, 0.79, 0.012 + (k.wide || 0) * 0.6], [0, 0.95, 0.03], r + (k.wide || 0), 0.1);
  const trimmed = (d, x, y, z, hem = k.hem) => {
    d = smax(d, hem - y, 0.014);
    d = smax(d, -neckCut(x, y, z), 0.012);
    if (k.open) d = smax(d, -Math.max(Math.abs(x) - k.open - Math.max(0, 0.5 - y) * 0.14, -z), 0.012);
    if (k.coat && y < 0.5) d = smax(d, -(shell(x, y, z, 0) + 0.02), 0.006); // hollow skirt
    return d;
  };
  const box = [[-0.45, k.coat ? 0.24 : 0.42, -0.24], [0.45, 0.9, 0.24]];
  const S = (name, reg, f, cell = C, w = wk, b = box) => out.push(sculpt(`${key}-${name}`, reg, w, cell, b[0], b[1], f));
  const hasS = k.sleeve > 0.02;
  const body = (x, y, z) => {
    let d = shell(x, y, z, 0);
    if (hasS && !k.split) d = smin(d, sleeve(x, y, z, 0), 0.03);
    d = hasS ? (k.split ? d : smax(d, alongArm(x, y) - k.sleeve, 0.01)) : smax(d, -cone(Math.abs(x), y, z, [0.14 - (k.wide || 0) * 0.4, 0.735, 0], [0.24, 0.66, 0], 0.052 + (k.wide || 0) * 0.5, 0.09), 0.012);
    return trimmed(d, x, y, z);
  };
  S('body', main, body, k.coat || k.knit ? 0.0125 : C);
  if (k.split) S('sleeves', R.c2, (x, y, z) => smax(smax(sleeve(x, y, z, 0.002), alongArm(x, y) - k.sleeve, 0.01), -0.012 - alongArm(x, y), 0.01));
  // a patch that hugs the garment: the shell, a touch thicker, cut by a box
  const patch = (name, reg, o, b, cell = 0.012, r = 0.008) => S(name, reg, (x, y, z) => smax(shell(x, y, z, o), rbox(x, y, z, b[0], b[1], b[2], b[3], b[4], b[5], 0.012), r), cell, wk, [[b[0] - b[3] - 0.03, b[1] - b[4] - 0.03, b[2] - b[5] - 0.03], [b[0] + b[3] + 0.03, b[1] + b[4] + 0.03, b[2] + b[5] + 0.03]]);
  if (k.inner) S('inner', R.inner, (x, y, z) => smax(smax(trunk(x, y, z, 0.01), 0.47 - y, 0.012), -neckCut(x, y, z, 0.056), 0.01));
  if (k.cuffs) S('cuffs', trim, (x, y, z) => { const s = alongArm(x, y); return smax(sleeve(x, y, z, 0.007), Math.abs(s - k.sleeve + 0.012) - 0.017, 0.008); }, 0.012);
  if (k.band) S('band', trim, (x, y, z) => smax(trimmed(smax(shell(x, y, z, 0.006), Math.abs(y - k.hem - 0.012) - 0.017, 0.008), x, y, z, 0.4), -10, 0.01), 0.012);
  if (hasS && !k.cuffs) S('hem', trim, (x, y, z) => { const s = alongArm(x, y); return smax(sleeve(x, y, z, 0.0035), Math.abs(s - k.sleeve + 0.011) - 0.009, 0.004); }, 0.0115);
  if (k.collar === 'crew') S('collar', trim, (x, y, z) => { const t = y - 0.79 - z * -0.25; return smax(Math.hypot(Math.hypot(x, z - 0.012) - 0.07 - (k.wide || 0), t) - 0.0125, k.open && z > 0 ? k.open - Math.abs(x) : -9, 0.008); }, 0.0115, 'body', [[-0.13, 0.72, -0.13], [0.13, 0.87, 0.14]]);
  if (k.collar === 'roll') S('collar', trim, (x, y, z) => smin(torus(x, y - z * 0.1, z, 0, 0.795, 0.004, 0.064, 0.02), torus(x, y - z * 0.1, z, 0, 0.822, 0.004, 0.06, 0.018), 0.01), 0.0125, 'body', [[-0.12, 0.74, -0.12], [0.12, 0.88, 0.12]]);
  if (k.collar === 'stand') S('collar', trim, (x, y, z) => { const r = Math.hypot(x, z - 0.004) - 0.073 - (y - 0.8) * 0.16; let d = smax(Math.abs(r) - 0.009, Math.abs(y - 0.81 + z * 0.12) - 0.034, 0.01); return smax(d, -Math.max(Math.abs(x) - 0.028, -z), 0.012); }, 0.0115, 'body', [[-0.13, 0.75, -0.13], [0.13, 0.89, 0.13]]);
  if (k.collar === 'lapel') {
    S('collar', trim, (x, y, z) => { const r = Math.hypot(x, z) - 0.088 - (0.82 - y) * 0.6; return smax(smax(Math.abs(r) - 0.01, Math.abs(y - 0.79 + z * 0.2) - 0.03, 0.01), -Math.max(Math.abs(x) - 0.03, -z), 0.01); }, 0.0115, 'body', [[-0.16, 0.72, -0.16], [0.16, 0.88, 0.16]]);
    S('lapel', trim, (x, y, z) => { const ax = Math.abs(x), v = ax - 0.02 - (y - 0.61) * 0.42; return smax(smax(shell(x, y, z, 0.009), smax(Math.abs(v) - 0.024, Math.abs(y - 0.7) - 0.075, 0.01), 0.008), -z, 0.01); }, 0.012, 'body', [[-0.15, 0.6, 0], [0.15, 0.82, 0.18]]);
  }
  if (k.hood) S('hood', main, (x, y, z) => {
    const h = k.hood;
    let d = smin(ell(x, y, z, 0, 0.8, -0.088, 0.108 * h, 0.06 * h, 0.066 * h), torus(x, y + z * 0.32, z, 0, 0.785, 0.0, 0.088, 0.024), 0.03);
    return smax(smax(d, -ell(x, y, z, 0, 0.85, -0.055, 0.082 * h, 0.066, 0.056), 0.014), -neckCut(x, y, z, 0.056), 0.01);
  }, 0.0125, 'body', [[-0.16, 0.69, -0.2], [0.16, 0.9, 0.14]]);
  if (k.strings) S('strings', trim, (x, y, z) => { const ax = Math.abs(x); return Math.min(cone(ax, y, z, [0.034, 0.765, 0.1], [0.036, 0.672, 0.117], 0.0075), sph(ax, y, z, 0.036, 0.664, 0.118, 0.012)); }, 0.0085, 'body', [[-0.06, 0.63, 0.07], [0.06, 0.79, 0.14]]);
  if (k.pocket) patch('pocket', main, 0.011, [0, 0.545, 0.1, 0.066, 0.036, 0.07]);
  if (k.zip) patch('zip', R.metal, 0.004, [0.036, 0.62, 0.1, 0.0045, 0.13, 0.08], 0.0085, 0.003);
  if (k.buttons || k.dbl) {
    const xs = k.dbl ? [-0.04, 0.04] : [k.open ? k.open + 0.016 : 0], ys = [0.72, 0.655, 0.59, 0.525];
    S('buttons', k.dbl || k.epaulette ? R.metal : trim, (x, y, z) => { let d = 9; for (const bx of xs) for (const by of ys) d = Math.min(d, Math.hypot(x - bx, y - by) - 0.011); return smax(shell(x, y, z, 0.009), Math.max(d, -z), 0.005); }, 0.0085, 'body', [[-0.07, 0.5, 0.05], [0.07, 0.75, 0.16]]);
  }
  if (k.belt) { patch('belt', R.dark, 0.008, [0, 0.545, 0, 0.3, 0.017, 0.3]); patch('buckle', R.metal, 0.014, [0, 0.545, 0.12, 0.021, 0.021, 0.06], 0.0095, 0.004); }
  if (k.bib) {
    patch('bib', trim, 0.012, [0, 0.615, 0.1, 0.066, 0.075, 0.08]);
    S('straps', trim, (x, y, z) => { const q = Math.abs(Math.abs(x) - 0.052 + Math.max(0, y - 0.66) * 0.1) - 0.014; return smax(smax(shell(x, y, z, 0.01), q, 0.006), 0.6 - y, 0.01); }, 0.012, 'body', [[-0.1, 0.58, -0.16], [0.1, 0.85, 0.16]]);
    S('studs', R.metal, (x, y, z) => smax(shell(x, y, z, 0.018), Math.max(Math.hypot(Math.abs(x) - 0.05, y - 0.675) - 0.012, -z), 0.004), 0.0085, 'body', [[-0.08, 0.65, 0.05], [0.08, 0.7, 0.15]]);
  }
  if (k.apron) {
    S('apron', trim, (x, y, z) => { const w = y > 0.6 ? 0.062 : 0.1; let d = y > 0.5 ? shell(x, y, z, 0.011) : (Math.hypot(x / (0.15 + (0.5 - y) * 0.3), z / (0.125 + (0.5 - y) * 0.2)) - 1) * 0.12; if (y < 0.5) d = Math.abs(d) - 0.009; return smax(smax(d, Math.max(Math.abs(x) - w, 0.33 - y, y - 0.72), 0.01), 0.02 - z, 0.01); }, 0.0125, 'coat', [[-0.15, 0.3, 0], [0.15, 0.75, 0.22]]);
    S('astraps', trim, (x, y, z) => smax(shell(x, y, z, 0.008), Math.max(Math.abs(Math.abs(x) - 0.045) - 0.01, 0.69 - y), 0.005), 0.0115, 'body', [[-0.08, 0.67, -0.14], [0.08, 0.86, 0.15]]);
    patch('tie', trim, 0.009, [0, 0.54, 0, 0.3, 0.012, 0.3]);
  }
  if (k.cape) {
    S('cape', trim, (x, y, z) => { const g = 0.8 - y, rx = 0.1 + g * 0.42, rz = 0.092 + g * 0.42, fold = Math.sin(Math.atan2(x, -z) * 7) * 0.012 * smooth(0.02, 0.35, g); return smax(smax(Math.abs((Math.hypot(x / rx, z / rz) - 1) * rz + fold) - 0.0095, Math.max(0.28 - y, y - 0.79), 0.01), z + 0.012 - g * 0.12, 0.012); }, 0.013, 'body', [[-0.36, 0.25, -0.34], [0.36, 0.83, 0.08]]);
    S('clasp', R.metal, (x, y, z) => sph(x, y, z, 0, 0.752, 0.104, 0.019), 0.0085, 'body', [[-0.03, 0.72, 0.07], [0.03, 0.78, 0.14]]);
  }
  if (k.epaulette) S('epaulettes', R.metal, (x, y, z) => { const ax = Math.abs(x); return smin(ell(ax, y, z, 0.125, 0.805, 0, 0.046, 0.013, 0.042), torus(ax, y, z, 0.125, 0.798, 0, 0.04, 0.009), 0.01); }, 0.0105, 'body', [[-0.19, 0.76, -0.07], [0.19, 0.84, 0.07]]);
  out.sleeve = k.sleeve;
  return out;
}
const shorts = (long) => {
  const hem = long ? 0.13 : 0.292;
  return [
    sculpt('shorts' + long, R.pants, 'legs', C, [-0.2, hem - 0.04, -0.14], [0.2, 0.6, 0.14], (x, y, z) => smax(smax(smin(leg(x, y, z, 0.018 + smooth(0.45, 0.3, y) * 0.006), ell(x, y, z, 0, 0.51, -0.004, 0.115, 0.065, 0.095), 0.03), hem - y, 0.012), y - 0.56, 0.01)),
    sculpt('shortshem' + long, R.pants, 'legs', 0.012, [-0.2, hem - 0.03, -0.14], [0.2, hem + 0.07, 0.14], (x, y, z) => smax(leg(x, y, z, 0.03), Math.abs(y - hem - 0.014) - 0.016, 0.008)),
  ];
};

// ------------------------------------------------------------------ shoes
const SHOE = {
  sneaker: { shaft: 0.098, sole: 0.03, cap: 1, laces: 1 }, hightop: { shaft: 0.155, sole: 0.03, cap: 1, laces: 1, star: 1 }, boot: { shaft: 0.175, sole: 0.036, tread: 1, cuff: 1, laces: 1, fat: 0.006 },
  slipon: { shaft: 0.078, sole: 0.026, band: 1 }, skate: { shaft: 0.165, sole: 0.02, lift: 0.045, wheels: 1, laces: 1 }, flipper: { shaft: 0.1, sole: 0.02, paddle: 1 },
  rainboot: { shaft: 0.215, sole: 0.03, cuff: 1, fat: 0.01 }, sandal: { shaft: 0.05, sole: 0.034, straps: 1 }, guardboot: { shaft: 0.22, sole: 0.034, cuff: 1, plate: 1, fat: 0.004 }, seaboot: { shaft: 0.225, sole: 0.03, cuff: 1, fold: 1, fat: 0.012 },
};
function shoes(style) {
  const k = SHOE[style] || SHOE.sneaker, key = 'sh-' + style, out = [], lift = k.lift || 0, fat = k.fat || 0;
  const Y = (y) => y - lift * 0.0;
  const foot = (x, y, z, o = 0) => { const ax = Math.abs(x); return smin(cone(ax, y, z, [0.09, 0.044, -0.042], [0.103, 0.04, 0.082], 0.05 + o, 0.056 + o), cone(ax, y, z, [0.09, 0.07, 0.01], [0.101, 0.042, 0.09], 0.045 + o, 0.048 + o), 0.03); };
  const upper = (x, y, z, o = 0) => smin(foot(x, y, z, o + fat), cone(Math.abs(x), y, z, [0.09, 0.06, -0.008], [0.0885, k.shaft, -0.002], 0.049 + o + fat, 0.053 + o + fat), 0.035);
  const box = [[-0.2, -0.03, -0.14], [0.2, k.shaft + 0.05, 0.24]];
  const S = (n, reg, f, cell = 0.0125, b = box) => out.push(sculpt(`${key}-${n}`, reg, (x, y) => (y > 0.14 ? 'legs' : x > 0 ? 'ftL' : 'ftR'), cell, b[0], b[1], (x, y, z) => f(x, Y(y), z)));
  if (k.straps) S('foot', R.skin, (x, y, z) => smax(foot(x, y, z, -0.008), 0.03 - y, 0.004));
  if (k.straps) S('straps', R.shoe1, (x, y, z) => smax(foot(x, y, z, 0.003), Math.min(Math.abs(z - 0.055) - 0.017, Math.abs(z + 0.03) - 0.013), 0.006), 0.0105);
  else S('upper', R.shoe1, (x, y, z) => smax(smax(upper(x, y, z), k.sole - 0.012 - y, 0.006), y - k.shaft, 0.012));
  // chunky sole: the footprint as a rounded slab
  const print = (x, z, o) => { const ax = Math.abs(x); let t = Math.max(0, Math.min(1, (z + 0.042) / 0.124)); return Math.hypot(ax - (0.09 + 0.013 * t), z - (-0.042 + 0.124 * t)) - (0.053 + 0.008 * t + o); };
  S('sole', R.shoe2, (x, y, z) => { let d = smax(print(x, z, fat), Math.abs(y - k.sole / 2) - k.sole / 2, 0.012); if (k.tread) d = Math.max(d, y < 0.012 ? Math.abs(Math.sin(z * 95)) * 0.01 - 0.007 + d * 0 - 0.001 : -9); return d; }, k.tread ? 0.0095 : 0.012);
  if (k.cap) S('cap', R.shoe2, (x, y, z) => smax(smax(foot(x, y, z, 0.004), 0.098 - z, 0.01), k.sole - y, 0.006), 0.011);
  if (k.laces) S('laces', k.wheels ? R.dark : R.shoe2, (x, y, z) => { let d = 9; for (let i = 0; i < 3; i++) d = Math.min(d, Math.abs(z - (0.07 - i * 0.026) + (y - 0.09) * 0.4) - 0.006); return smax(smax(upper(x, y, z, 0.005), Math.max(d, Math.abs(Math.abs(x) - 0.097) - 0.026, 0.06 - y), 0.004), 0, 0.001); }, 0.0088, [[-0.15, 0.05, -0.02], [0.15, 0.15, 0.12]]);
  if (k.star) S('star', R.shoe2, (x, y, z) => smax(upper(x, y, z, 0.006), Math.max(Math.hypot(y - 0.115, z) - 0.02, 0.1 - Math.abs(x)), 0.004), 0.009, [[-0.17, 0.08, -0.04], [0.17, 0.15, 0.04]]);
  if (k.band) S('band', R.shoe2, (x, y, z) => smax(foot(x, y, z, 0.004), Math.abs(z - 0.045) - 0.02, 0.006), 0.011);
  if (k.cuff) S('cuff', R.shoe2, (x, y, z) => smax(cone(Math.abs(x), y, z, [0.09, 0.06, -0.006], [0.088, 0.3, 0.002], 0.06 + fat, (k.fold ? 0.078 : 0.064) + fat), Math.abs(y - k.shaft + (k.fold ? 0.02 : 0.008)) - (k.fold ? 0.03 : 0.014), 0.01), 0.0115, [[-0.2, k.shaft - 0.08, -0.12], [0.2, k.shaft + 0.05, 0.12]]);
  if (k.plate) S('plate', R.metal, (x, y, z) => smax(upper(x, y, z, 0.008), Math.max(Math.hypot(y - 0.14, Math.abs(x) - 0.09) - 0.034, -z), 0.006), 0.0105, [[-0.16, 0.08, 0], [0.16, 0.2, 0.12]]);
  if (k.paddle) S('paddle', R.shoe1, (x, y, z) => { const ax = Math.abs(x), t = Math.max(0, (z - 0.08) / 0.16); return smax(rbox(ax, y, z, 0.105 + t * 0.012, 0.018 + Math.sin(ax * 130) * 0.002, 0.15, 0.05 + t * 0.035, 0.0135, 0.1, 0.012), -9, 0.01); }, 0.0115, [[-0.24, -0.02, 0.02], [0.24, 0.06, 0.28]]);
  if (k.wheels) S('wheels', R.dark, (x, y, z) => { const ax = Math.abs(x); let d = 9; for (const wz of [-0.06, 0.09]) d = Math.min(d, smax(Math.hypot(y - 0.012, z - wz) - 0.026, Math.abs(Math.abs(ax - 0.095) - 0.03) - 0.013, 0.008)); return d; }, 0.0095);
  return out;
}

// ------------------------------------------------------------------ hats
const eyeRoom = (x, y, z, o = 0.012) => -sph(Math.abs(x), y, z, EYE.x - 0.012, EYE.y + 0.002, EYE.z - 0.03, 0.092 + o);
const dome = (x, y, z, o) => ell(x, y, z, 0, 1.01, -0.022, 0.176 + o, 0.168 + o, 0.182 + o);
const line = (y, z) => y - (1.085 + z * 0.34); // brow line: higher in front, low at the nape
const HB = [[-0.32, 0.94, -0.36], [0.32, 1.5, 0.42]];
const HAT = {
  cap: (S) => { S('d', R.hat1, (x, y, z) => smax(smax(dome(x, y, z, 0.022), -line(y, z), 0.012), eyeRoom(x, y, z), 0.01)); S('bill', R.hat2, (x, y, z) => { const c = 1.118 + 0.05 * (1 - (x / 0.16) ** 2) - 0.03 * Math.max(0, z - 0.16) * 4; return smax(smax(Math.abs(y - c + 0.028) - 0.0105, Math.hypot(x / 0.155, (z - 0.12) / 0.2) * 0.17 - 0.17, 0.012), 0.12 - z, 0.01); }, 0.0125); S('btn', R.hat2, (x, y, z) => sph(x, y, z, 0, 1.205, -0.022, 0.018), 0.011); },
  capback: (S) => { S('d', R.hat1, (x, y, z) => smax(smax(dome(x, y, z, 0.022), -(y - 1.092 - z * 0.2), 0.012), eyeRoom(x, y, z), 0.01)); S('bill', R.hat2, (x, y, z) => { const c = 1.05 + 0.035 * (1 - (x / 0.16) ** 2) + (z + 0.2) * 0.35; return smax(smax(Math.abs(y - c) - 0.0105, Math.hypot(x / 0.145, (z + 0.17) / 0.17) * 0.15 - 0.15, 0.012), z + 0.15, 0.01); }, 0.0125); S('band', R.hat2, (x, y, z) => smax(smax(dome(x, y, z, 0.028), Math.abs(y - 1.115 - z * 0.2) - 0.012, 0.008), eyeRoom(x, y, z), 0.008), 0.0115); },
  beanie: (S) => { S('d', R.hat1, (x, y, z) => smax(smax(smin(dome(x, y, z, 0.03), ell(x, y, z, 0, 1.15, -0.06, 0.12, 0.13, 0.13), 0.06) - (Math.sin(Math.atan2(x, z + 0.02) * 22) * 0.5 + 0.5) * 0.004, -line(y, z), 0.012), eyeRoom(x, y, z), 0.01), 0.0125); S('fold', R.hat1, (x, y, z) => smax(smax(dome(x, y, z, 0.046), Math.abs(line(y, z) - 0.018) - 0.028, 0.014), eyeRoom(x, y, z), 0.01), 0.0125); S('pom', R.hat2, (x, y, z) => sph(x, y, z, 0, 1.3, -0.075, 0.046) - Math.sin(x * 150) * Math.sin(y * 150) * Math.sin(z * 150) * 0.006, 0.0115); },
  bucket: (S) => { S('d', R.hat1, (x, y, z) => smax(smax(smin(Math.max(Math.hypot(x, z + 0.022) - 0.196 + (y - 1.1) * 0.22, y - 1.235) - 0.0, 9, 0.01), 1.095 - y, 0.012), eyeRoom(x, y, z), 0.01)); S('brim', R.hat1, (x, y, z) => { const r = Math.hypot(x, z + 0.022); return smax(Math.abs(y - 1.122 + (r - 0.18) * 0.62) - 0.0115, smax(r - 0.285, 0.165 - r, 0.01), 0.01); }, 0.0125); S('band', R.hat2, (x, y, z) => smax(Math.abs(Math.hypot(x, z + 0.022) - 0.199 + (y - 1.1) * 0.22) - 0.008, Math.abs(y - 1.15) - 0.015, 0.006), 0.0115); },
  visor: (S) => { S('band', R.hat1, (x, y, z) => smax(smax(dome(x, y, z, 0.02), Math.abs(line(y, z) - 0.022) - 0.024, 0.01), eyeRoom(x, y, z), 0.01), 0.0125); S('bill', R.hat2, (x, y, z) => { const c = 1.118 + 0.05 * (1 - (x / 0.16) ** 2) - 0.03 * Math.max(0, z - 0.16) * 4; return smax(smax(Math.abs(y - c + 0.028) - 0.0105, Math.hypot(x / 0.155, (z - 0.12) / 0.2) * 0.17 - 0.17, 0.012), 0.12 - z, 0.01); }, 0.0125); },
  headphones: (S) => { S('arc', R.hat1, (x, y, z) => smax(Math.hypot(Math.hypot(x, y - 1.0) - 0.208, (z + 0.03) * 0.8) - 0.017, 1.0 - y, 0.01), 0.0125); S('cups', R.hat1, (x, y, z) => smax(Math.hypot(y - 0.995, z + 0.03) - 0.066, Math.abs(Math.abs(x) - 0.195) - 0.024, 0.018), 0.0125); S('ring', R.hat2, (x, y, z) => { const q = Math.hypot(y - 0.995, z + 0.03); return Math.hypot(q - 0.046, Math.abs(x) - 0.219) - 0.009; }, 0.0095); S('pad', R.dark, (x, y, z) => smax(Math.hypot(y - 0.995, z + 0.03) - 0.058, Math.abs(Math.abs(x) - 0.172) - 0.014, 0.012), 0.0125); },
  goggles: (S) => { S('strap', R.hat1, (x, y, z) => smax(smax(dome(x, y, z, 0.012), Math.abs(line(y, z) - 0.035) - 0.018, 0.008), eyeRoom(x, y, z, 0.004), 0.008), 0.0125); S('frame', R.hat1, (x, y, z) => { const ax = Math.abs(x); return smax(ell(ax, y, z, 0.062, 1.158, 0.105, 0.072, 0.05, 0.05), -ell(ax, y, z, 0.064, 1.166, 0.15, 0.055, 0.036, 0.05), 0.01); }, 0.0115); S('lens', R.glass, (x, y, z) => ell(Math.abs(x), y, z, 0.063, 1.162, 0.112, 0.058, 0.038, 0.042), 0.012); },
  beret: (S) => { S('d', R.hat1, (x, y, z) => { const X = x * 0.97 - (y - 1.16) * 0.25, Y = y + x * 0.22; return smax(smin(ell(X, Y, z, 0.03, 1.165, -0.035, 0.225, 0.062, 0.215), dome(x, y, z, 0.01), 0.03), smax(-line(y, z) + 0.01, eyeRoom(x, y, z), 0.01), 0.012); }); S('stalk', R.hat1, (x, y, z) => cone(x, y, z, [-0.02, 1.215, -0.035], [-0.035, 1.255, -0.03], 0.012, 0.009), 0.0095); S('band', R.hat2, (x, y, z) => smax(smax(dome(x, y, z, 0.016), Math.abs(line(y, z) - 0.012) - 0.013, 0.008), eyeRoom(x, y, z), 0.008), 0.0115); },
  bandana: (S) => { S('d', R.hat1, (x, y, z) => smax(smax(dome(x, y, z, 0.016), Math.abs(line(y, z) - 0.03) - 0.032, 0.01), eyeRoom(x, y, z), 0.01), 0.0125); S('knot', R.hat1, (x, y, z) => smin(sph(x, y, z, 0, 1.045, -0.215, 0.027), smin(cone(x, y, z, [0, 1.045, -0.215], [0.06, 0.97, -0.255], 0.012, 0.02), cone(x, y, z, [0, 1.045, -0.215], [-0.05, 0.955, -0.265], 0.012, 0.02), 0.01), 0.012), 0.0115); },
  party: (S) => { S('cone', R.hat1, (x, y, z) => { const t = (y - 1.14) / 0.23; return smax(Math.hypot(x, z + 0.03 + (y - 1.14) * 0.12) * 0.9 - 0.105 * (1 - t), Math.max(-t, t - 1) * 0.23, 0.01); }, 0.012); S('pom', R.hat2, (x, y, z) => sph(x, y, z, 0, 1.365, -0.058, 0.034), 0.011); S('rim', R.hat2, (x, y, z) => torus(x, y, z, 0, 1.15, -0.03, 0.112, 0.014), 0.011); },
  tophat: (S) => { S('d', R.hat1, (x, y, z) => smax(Math.hypot(x, z + 0.03) - 0.135 - (y - 1.15) * 0.1, Math.abs(y - 1.255) - 0.115, 0.016), 0.0135); S('brim', R.hat1, (x, y, z) => { const r = Math.hypot(x * 1.05, z + 0.03); return smax(Math.abs(y - 1.15 - Math.abs(x) ** 2 * 1.1) - 0.0115, r - 0.235, 0.012); }, 0.0125); S('band', R.hat2, (x, y, z) => smax(Math.hypot(x, z + 0.03) - 0.146, Math.abs(y - 1.185) - 0.02, 0.008), 0.0125); },
  crown: (S) => { S('d', R.hat1, (x, y, z) => { const a = Math.atan2(x, z + 0.03), r = Math.hypot(x, z + 0.03), top = 1.2 + Math.abs((((a / (Math.PI * 2)) * 7 + 7) % 1) - 0.5) * 0.17; return smax(Math.abs(r - 0.132 - (y - 1.13) * 0.18) - 0.011, Math.max(1.125 - y, y - top), 0.01); }, 0.0105); S('gems', R.hat2, (x, y, z) => { let d = 9; for (let i = 0; i < 7; i++) { const a = ((i + 0.5) / 7) * Math.PI * 2; d = Math.min(d, sph(x, y, z, Math.sin(a) * 0.15, 1.163, Math.cos(a) * 0.15 - 0.03, 0.017)); } return d; }, 0.0098); },
  helmet: (S) => { S('d', R.hat1, (x, y, z) => smax(smax(dome(x, y, z, 0.05), -(y - 0.99 - Math.max(0, z + 0.02) * 0.95), 0.02), eyeRoom(x, y, z, 0.02), 0.014), 0.0145); S('stripe', R.hat2, (x, y, z) => smax(smax(dome(x, y, z, 0.056), Math.abs(x) - 0.034, 0.008), -(y - 1.0 - Math.max(0, z + 0.02) * 0.95), 0.012), 0.0125); S('peak', R.dark, (x, y, z) => smax(smax(Math.abs(y - 1.15 + Math.abs(x) ** 2 * 1.4) - 0.0115, Math.hypot(x / 0.17, (z - 0.12) / 0.13) * 0.15 - 0.15, 0.012), 0.11 - z, 0.01), 0.0125); },
  straw: (S) => { S('d', R.hat1, (x, y, z) => smax(smax(ell(x, y, z, 0, 1.12, -0.025, 0.175, 0.13, 0.175), 1.115 - y, 0.012), -9, 0.01) - Math.sin(y * 230) * 0.0025); S('brim', R.hat1, (x, y, z) => { const r = Math.hypot(x, z + 0.025); return smax(Math.abs(y - 1.128 + (r - 0.2) * 0.22 - Math.sin(Math.atan2(x, z) * 3) * 0.008) - 0.0115, smax(r - 0.33, 0.13 - r, 0.01), 0.01) - Math.sin(r * 230) * 0.002; }, 0.0125, [[-0.36, 1.0, -0.38], [0.36, 1.3, 0.34]]); S('band', R.hat2, (x, y, z) => smax(ell(x, y, z, 0, 1.12, -0.025, 0.182, 0.137, 0.182), Math.abs(y - 1.15) - 0.018, 0.008), 0.0125); },
  antenna: (S) => { S('band', R.hat1, (x, y, z) => smax(Math.hypot(Math.hypot(x, y - 1.0) - 0.195, z + 0.02) - 0.014, 1.02 - y, 0.01), 0.0115); S('stalk', R.hat1, (x, y, z) => { const ax = Math.abs(x); return smin(cone(ax, y, z, [0.07, 1.18, -0.02], [0.105, 1.28, 0.0], 0.008), cone(ax, y, z, [0.105, 1.28, 0], [0.095, 1.35, 0.04], 0.008), 0.004); }, 0.0082); S('ball', R.glow, (x, y, z) => sph(Math.abs(x), y, z, 0.093, 1.375, 0.05, 0.032), 0.0105); },
  chef: (S) => { S('puff', R.hat1, (x, y, z) => { let d = sph(x, y, z, 0, 1.29, -0.03, 0.12); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; d = smin(d, sph(x, y, z, Math.sin(a) * 0.095, 1.285, Math.cos(a) * 0.095 - 0.03, 0.075), 0.02); } return d; }, 0.0135); S('band', R.hat2, (x, y, z) => smax(Math.abs(Math.hypot(x, z + 0.03) - 0.128) - 0.013, Math.abs(y - 1.165) - 0.05, 0.01), 0.012); },
  halo: (S) => { S('ring', R.glow, (x, y, z) => torus(x, y - z * 0.15, z, 0, 1.4, -0.02, 0.135, 0.016), 0.0105); },
  circlet: (S) => { S('band', R.metal, (x, y, z) => smax(smax(dome(x, y, z, 0.016), Math.abs(line(y, z) - 0.03) - 0.012, 0.007), eyeRoom(x, y, z, 0.006), 0.008), 0.0108); S('fins', R.metal, (x, y, z) => cone(Math.abs(x), y, z, [0.17, 1.08, -0.02], [0.215, 1.18, -0.1], 0.02, 0.006), 0.0105); S('gem', R.glow, (x, y, z) => ell(x, y, z, 0, 1.166, 0.142, 0.026, 0.034, 0.02), 0.0095); },
  captain: (S) => { S('d', R.hat1, (x, y, z) => smax(ell(x, y, z, 0, 1.205, -0.03, 0.215, 0.062, 0.205), 1.15 - y, 0.02)); S('band', R.dark, (x, y, z) => smax(Math.hypot(x, z + 0.028) - 0.166, Math.abs(y - 1.145) - 0.026, 0.01), 0.0125); S('bill', R.dark, (x, y, z) => smax(smax(Math.abs(y - 1.128 + (z - 0.12) * 0.35 + Math.abs(x) ** 2 * 0.8) - 0.0105, Math.hypot(x / 0.15, (z - 0.1) / 0.14) * 0.15 - 0.15, 0.012), 0.1 - z, 0.01), 0.0125); S('badge', R.metal, (x, y, z) => ell(x, y, z, 0, 1.175, 0.155, 0.032, 0.032, 0.014), 0.0095); S('cord', R.hat2, (x, y, z) => torus(x, y, z, 0, 1.165, -0.028, 0.168, 0.009), 0.0098); },
};
function hat(style) {
  const out = [], f = HAT[style];
  if (f) f((n, reg, fn, cell = 0.0135, b = HB) => out.push(sculpt(`hat-${style}-${n}`, reg, 'head', cell, b[0], b[1], fn)));
  return out;
}
// hats that leave the top of the head free, so the crest stays on show
export const OPEN_HATS = new Set(['none', 'visor', 'bandana', 'headphones', 'goggles', 'antenna', 'halo', 'circlet']);

// ------------------------------------------------------------------ ink tank
const tank = () => [
  sculpt('tank-g', R.tank, 'chest', 0.0125, [-0.09, 0.5, -0.27], [0.09, 0.82, -0.08], (x, y, z) => cone(x, y, z, [0, 0.585, -0.172], [0, 0.72, -0.172], 0.056, 0.056)),
  sculpt('tank-c', R.dark, 'chest', 0.0118, [-0.1, 0.48, -0.27], [0.1, 0.85, -0.07], (x, y, z) => {
    const q = Math.hypot(x, z + 0.172);
    return Math.min(smax(q - 0.063, Math.abs(y - 0.765) - 0.018, 0.012), smax(q - 0.063, Math.abs(y - 0.535) - 0.02, 0.012), smax(Math.abs(q - 0.058) - 0.01, Math.abs(y - 0.65) - 0.011, 0.008), rbox(x, y, z, 0, 0.65, -0.108, 0.045, 0.085, 0.022, 0.014));
  }),
  sculpt('tank-v', R.metal, 'chest', 0.0095, [-0.04, 0.76, -0.22], [0.04, 0.85, -0.13], (x, y, z) => smin(cone(x, y, z, [0, 0.775, -0.172], [0, 0.812, -0.172], 0.016), torus(x, y, z, 0, 0.815, -0.172, 0.02, 0.0075), 0.006)),
];
const straps = () => sculpt('tank-s', R.dark, 'body', 0.0112, [-0.13, 0.5, -0.13], [0.13, 0.86, 0.14], (x, y, z) => { const q = Math.abs(Math.abs(x) - 0.066) - 0.0095; return smax(smax(trunk(x, y, z, 0.037), q, 0.004), Math.max(0.6 - y, -trunk(x, y, z, 0.012)), 0.006); });

// ------------------------------------------------------------------ assembly
const built = new Map();
// Shared, cached geometry for a look (colours are uniforms, not geometry).
export function characterGeometry({ crest = 'crest', hat: h = 'none', clothes: c = 'tee', shoes: s = 'sneaker', pack = true } = {}, lod = 0) {
  LOD = lod;
  const open = OPEN_HATS.has(h), key = [open ? crest : '-', h, c, s, pack, lod].join('|');
  if (built.has(key)) return built.get(key);
  const cl = clothes(c), k = CUT[c] || CUT.tee;
  const parts = [head(open ? crest : 'none'), eyes(), armsSkin(k.sleeve > 0.02 ? Math.min(0.25, k.sleeve - 0.03) : -0.03), legsSkin(), tail(), ...cl, ...shorts(0), ...shoes(s), ...hat(h), ...(pack ? tank() : []), ...(pack && !k.coat && !k.puff ? [straps()] : [])];
  if (k.sleeve <= 0.02) parts.push(sculpt('trunk', R.skin, 'body', C, [-0.17, 0.5, -0.11], [0.17, 0.84, 0.11], (x, y, z) => smax(trunk(x, y, z, 0.002), 0.52 - y, 0.01), (x, y) => [0, 0.8 - y]));
  let nv = 0, ni = 0;
  for (const p of parts) { nv += p.pos.length / 3; ni += p.idx.length; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), info = new Float32Array(nv * 3), si = new Uint8Array(nv * 4), sw = new Float32Array(nv * 4), idx = new (nv > 65535 ? Uint32Array : Uint16Array)(ni);
  let v = 0, i = 0;
  for (const p of parts) {
    pos.set(p.pos, v * 3); nor.set(p.nor, v * 3); info.set(p.info, v * 3); si.set(p.si, v * 4); sw.set(p.sw, v * 4);
    for (let q = 0; q < p.idx.length; q++) idx[i++] = p.idx[q] + v;
    v += p.pos.length / 3;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aInfo', new THREE.BufferAttribute(info, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.75, 0), 1.6);
  g.boundingBox = new THREE.Box3(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1.45, 0.5));
  g.dispose = () => {}; // shared for the life of the page
  built.set(key, g);
  return g;
}

// ------------------------------------------------------------------ dive form
// A sleek little lizard made of ink: long snout, eye turrets, paddle feet and
// a coiled tail. Drawn with one mesh and bent in the vertex shader.
export function diveGeometry() {
  if (built.has('dive')) return built.get('dive');
  const f = (x, y, z) => {
    const ax = Math.abs(x);
    let d = smin(ell(x, y, z, 0, 0.11, 0.0, 0.135, 0.095, 0.2), ell(x, y, z, 0, 0.125, 0.2, 0.125, 0.095, 0.13), 0.1);
    d = smin(d, ell(x, y, z, 0, 0.1, 0.32, 0.075, 0.05, 0.07), 0.06);
    d = smin(d, cone(x, y, z, [0, 0.2, 0.16], [0, 0.265, 0.02], 0.045, 0.012), 0.05);
    d = smin(d, sph(ax, y, z, 0.1, 0.175, 0.215, 0.062), 0.03);
    for (const [zz, s] of [[0.13, 1], [-0.12, -1]]) d = smin(d, smin(cone(ax, y, z, [0.1, 0.09, zz], [0.2, 0.045, zz + s * 0.05], 0.035, 0.026), ell(ax, y, z, 0.225, 0.035, zz + s * 0.075, 0.05, 0.02, 0.055), 0.03), 0.04);
    const T = [[0, 0.11, -0.16], [0, 0.1, -0.3], [0, 0.1, -0.42], [0.05, 0.1, -0.5], [0.11, 0.1, -0.48], [0.1, 0.1, -0.42]], r = [0.075, 0.055, 0.042, 0.034, 0.03, 0.028];
    for (let i = 0; i < 5; i++) d = smin(d, cone(x, y, z, T[i], T[i + 1], r[i], r[i + 1]), 0.02);
    return d;
  };
  const a = mesh(f, [-0.31, -0.03, -0.6], [0.31, 0.32, 0.44], 0.0175), b = mesh((x, y, z) => sph(Math.abs(x), y, z, 0.112, 0.188, 0.24, 0.046), [-0.2, 0.11, 0.16], [0.2, 0.26, 0.32], 0.0125);
  const n = a.pos.length / 3, m = b.pos.length / 3, pos = new Float32Array((n + m) * 3), nor = new Float32Array((n + m) * 3), eye = new Float32Array(n + m);
  pos.set(a.pos); pos.set(b.pos, n * 3); nor.set(a.nor); nor.set(b.nor, n * 3); eye.fill(1, n);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aEye', new THREE.BufferAttribute(eye, 1));
  g.setIndex([...a.idx, ...b.idx.map((i) => i + n)]);
  g.dispose = () => {};
  built.set('dive', g);
  return g;
}
