// Low-poly cars built from a handful of numbers each. Forward is -z, wheels touch y = 0.
import * as THREE from 'three';

const C = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const lerpT = (pts, z) => { // piecewise-linear lookup
  if (z <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (z <= pts[i][0]) { const [a, b] = pts[i - 1], [c, d] = pts[i]; return b + (d - b) * (z - a) / (c - a || 1); }
  return pts[pts.length - 1][1];
};

// collects flat-shaded, vertex-coloured faces; winding is fixed up from a "centre" point
export class Facets {
  constructor() { this.p = []; this.c = []; }
  tri(a, b, c, col, o) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (Math.hypot(...n) < 1e-7) return;
    const m = [0, 1, 2].map(i => (a[i] + b[i] + c[i]) / 3 - o[i]);
    if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) [b, c] = [c, b];
    this.p.push(...a, ...b, ...c); this.c.push(...col, ...col, ...col);
  }
  quad(a, b, c, d, col, o) { this.tri(a, b, c, col, o); this.tri(a, c, d, col, o); }
  box(x, y, z, w, h, d, col, r = {}) { // r: {x,y,z} rotation, tw/td taper of the top
    const e = new THREE.Euler(r.x || 0, r.y || 0, r.z || 0), M = new THREE.Matrix4().makeRotationFromEuler(e), tw = r.tw ?? 1, td = r.td ?? 1;
    const P = (i, j, k) => { const q = new THREE.Vector3(i * w / 2 * (j > 0 ? tw : 1), j * h / 2, k * d / 2 * (j > 0 ? td : 1)).applyMatrix4(M); return [q.x + x, q.y + y, q.z + z]; }, o = [x, y, z];
    for (const s of [-1, 1]) { this.quad(P(s, -1, -1), P(s, 1, -1), P(s, 1, 1), P(s, -1, 1), col, o); this.quad(P(-1, s, -1), P(1, s, -1), P(1, s, 1), P(-1, s, 1), col, o); this.quad(P(-1, -1, s), P(1, -1, s), P(1, 1, s), P(-1, 1, s), col, o); }
  }
  cyl(x, y, z, r, len, col, axis = 'x', n = 10, cap = col, r2 = r) {
    const at = (a, s) => { const c = Math.cos(a), t = Math.sin(a), q = s > 0 ? r2 : r; return axis === 'x' ? [x + s * len / 2, y + c * q, z + t * q] : axis === 'z' ? [x + c * q, y + t * q, z + s * len / 2] : [x + c * q, y + s * len / 2, z + t * q]; };
    const e = s => axis === 'x' ? [x + s * len / 2, y, z] : axis === 'z' ? [x, y, z + s * len / 2] : [x, y + s * len / 2, z];
    for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, b = (i + 1) / n * 2 * Math.PI; this.quad(at(a, -1), at(b, -1), at(b, 1), at(a, 1), col, [x, y, z]); for (const s of [-1, 1]) this.tri(e(s), at(a, s), at(b, s), cap, [x, y, z]); }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals(); return g;
  }
}

const DARK = 0x1d1f26, GLASS = 0x262a35, GLASS2 = 0x3b4252, WHITE = 0xffffff, CHROME = 0xc9ced8;

const ROSTER = [
  { name: 'Rust Bucket', L: 4.1, W: 1.78, body: 0xa5724a, rust: true, wheel: 0x8a8d92, arch: .44,
    top: [[-2.05, .7], [-1.95, .88], [-.8, .93], [1.1, .95], [1.95, .9], [2.05, .74]], plan: [[-2.05, .8], [-1.85, .88], [1.85, .88], [2.05, .8]],
    cab: [-.82, -.35, .85, 1.32, 1.47, .78, .66] },
  { name: 'City Hatch', L: 3.9, W: 1.76, body: 0xffc62e, accent: 0xffffff, wheel: 0xe8e9ec, arch: .45,
    top: [[-1.95, .62], [-1.78, .8], [-.95, .95], [1.2, 1.0], [1.8, .98], [1.95, .7]], plan: [[-1.95, .68], [-1.7, .84], [1.7, .87], [1.95, .78]],
    cab: [-1.05, -.3, 1.2, 1.78, 1.55, .8, .64] },
  { name: 'Old Pickup', L: 4.5, W: 1.86, body: 0x2fa58c, lower: 0xf3ead2, wheel: 0xf3ead2, arch: .48, bed: true,
    top: [[-2.2, .78], [-2.1, 1.0], [-.95, 1.04], [.5, 1.02], [2.15, 1.0], [2.25, .9]], plan: [[-2.2, .84], [-2.0, .92], [2.1, .92], [2.25, .88]],
    cab: [-.95, -.55, .32, .52, 1.66, .84, .72] },
  { name: 'Rally Car', L: 4.1, W: 1.86, body: 0x2466e6, stripe: [0xf0a52a, .07, .25], wheel: 0xf4f5f7, arch: .48, flare: .07, wing: 'rally', pods: true, number: '62', scoop: true,
    top: [[-2.05, .55], [-1.9, .76], [-.85, .96], [1.2, 1.0], [1.85, .98], [2.05, .68]], plan: [[-2.05, .7], [-1.8, .88], [1.8, .9], [2.05, .8]],
    cab: [-.95, -.15, 1.15, 1.82, 1.5, .8, .62] },
  { name: 'Muscle Car', L: 4.5, W: 1.9, body: 0xf26a1b, stripe: [0x1d1f26, .08, .34], wheel: 0xc9ced8, arch: .48, flare: .05, scoop: true, wing: 'lip', pipes: 2,
    top: [[-2.25, .62], [-2.15, .88], [-.6, .95], [1.5, .98], [2.1, .98], [2.25, .8]], plan: [[-2.25, .84], [-2.05, .93], [2.0, .94], [2.25, .87]],
    cab: [-.5, .12, .95, 1.85, 1.4, .82, .62] },
  { name: 'Sports Coupe', L: 4.2, W: 1.9, body: 0xe5281f, stripe: [0xffffff, 0, .26], wheel: 0xd9dce2, arch: .48, flare: .07, wing: 'gt', pipes: 2, round: true,
    top: [[-2.1, .48], [-1.95, .66], [-1.5, .88], [-.7, .92], [1.2, .98], [1.8, .92], [2.1, .62]], plan: [[-2.1, .62], [-1.9, .82], [-1.3, .9], [0, .86], [1.3, .95], [1.85, .9], [2.1, .7]],
    cab: [-.8, 0, .8, 1.7, 1.36, .76, .56] },
  { name: 'Retro Wedge', L: 4.4, W: 1.92, body: 0xc4cad3, lower: 0x9aa1ad, wheel: 0xaeb4be, arch: .47, louvre: true, tail: 'grid', pipes: 2,
    top: [[-2.2, .5], [-2.12, .66], [-1.4, .84], [-.9, .88], [1.3, .98], [2.1, .98], [2.2, .8]], plan: [[-2.2, .84], [-2.1, .92], [2.1, .95], [2.2, .93]],
    cab: [-.95, .12, .75, 2.0, 1.3, .8, .6] },
  { name: 'Supercar', L: 4.4, W: 1.98, body: 0x7a22c9, wheel: 0x24262d, arch: .49, flare: .07, wing: 'gt', engine: true, skirt: true, pipes: 2, round: true,
    top: [[-2.2, .38], [-2.05, .56], [-1.5, .84], [-.8, .86], [1.3, .96], [1.9, .95], [2.2, .7]], plan: [[-2.2, .6], [-2.0, .84], [-1.35, .95], [0, .86], [1.3, 1.0], [1.95, .96], [2.2, .8]],
    cab: [-1.0, -.1, .55, 1.5, 1.24, .74, .52] },
  { name: 'Hyper Car', L: 4.5, W: 2.0, body: 0x15181f, stripe: [0x1fe0ff, 0, .12], lower: 0x0fb8d8, wheel: 0x1fe0ff, arch: .5, flare: .08, wing: 'big', engine: true, skirt: true, pipes: 4, round: true,
    top: [[-2.25, .34], [-2.1, .5], [-1.5, .84], [-.8, .84], [1.3, .96], [2.0, .9], [2.25, .66]], plan: [[-2.25, .66], [-2.05, .88], [-1.35, .97], [0, .84], [1.3, 1.01], [2.0, .97], [2.25, .84]],
    cab: [-1.05, -.15, .5, 1.6, 1.2, .72, .48] },
  { name: 'Rocket Car', L: 4.5, W: 1.96, body: 0xf4f6fb, stripe: [0xe5281f, 0, .2], lower: 0xe9b64c, wheel: 0xe5281f, arch: .5, flare: .07, wing: 'fins', rocket: true, skirt: true, round: true,
    top: [[-2.25, .36], [-2.05, .56], [-1.5, .84], [-.8, .86], [1.3, .96], [2.0, .9], [2.25, .7]], plan: [[-2.25, .5], [-2.0, .8], [-1.35, .95], [0, .86], [1.3, .98], [2.0, .92], [2.25, .78]],
    cab: [-1.05, -.15, .5, 1.5, 1.26, .74, .5] },
];
// Seaside builds one car up from nothing, like the ad: bare frame, then plain panels, then the finished Supercar.
const SUPER = ROSTER[7], PLAIN = { ...SUPER, wing: null, engine: false, skirt: false, pipes: 0, wheel: 0x3b3d44 };
ROSTER.push({ ...PLAIN, name: 'Bare Frame', bare: true, body: 0x7c7e85, lower: 0x74767d }, { ...PLAIN, name: 'Body Panels', body: 0x9ea2a9, lower: 0x858991 });
// More cars from the same shapes, with other paint and parts.
const from = (id, o) => ROSTER.push({ ...ROSTER[id], ...o }) - 1;
const LADDER = [7, 3, 4, 5, 6, 8,
  from(5, { name: 'GT Racer', body: 0x1f8fe8, stripe: [0xff7a1c, 0, .3], wheel: 0xff9a3c, wing: 'big', number: '7', skirt: true }),
  from(4, { name: 'Drag King', body: 0x6a1fb8, stripe: [0xffd23e, .08, .34], wheel: 0xffd23e, wing: 'gt', engine: true, pipes: 4 }),
  from(6, { name: 'Night Wedge', body: 0x1b1d2a, lower: 0xff3d9a, wheel: 0xff3d9a, wing: 'gt' }), 9,
  from(7, { name: 'Ice Racer', body: 0xeaf6ff, stripe: [0x38b6ff, 0, .2], lower: 0x38b6ff, wheel: 0x38b6ff, pipes: 4 }),
  from(8, { name: 'Lava Car', body: 0x2a1410, stripe: [0xff5a1c, 0, .22], lower: 0xff5a1c, wheel: 0xffb02e }),
  from(3, { name: 'Storm Rally', body: 0x17c3a2, stripe: [0xffffff, .07, .25], wheel: 0x23262e, wing: 'big', number: '99', engine: true }),
  from(9, { name: 'Night Rocket', body: 0x1c2250, stripe: [0x7cf3ff, 0, .2], lower: 0x7cf3ff, wheel: 0x7cf3ff }),
];
export const carName = id => ROSTER[id].name;

// The looks you drive through, a new one every five car levels: the base run's bare frame, its gold wheels, the plain panels
// and the finished Supercar, then one car after the other, each on its own wheels first and on gold ones next. When the list
// is through it starts over in other colours.
const again = new Map(), turned = (c, h) => { if (c == null) return c; const q = new THREE.Color(c), t = {}; q.getHSL(t); return q.setHSL((t.h + h) % 1, t.s, t.l).getHex(); };
function rung(i) {
  const n = LADDER.length, lap = Math.floor(i / n), id = LADDER[i % n]; if (!lap) return id;
  if (!again.has(i)) { const S = ROSTER[id], h = lap * .38; again.set(i, from(id, { name: S.name + ' ' + (lap + 1), body: turned(S.body, h), lower: turned(S.lower, h), wheel: turned(S.wheel, h), stripe: S.stripe && [turned(S.stripe[0], h), ...S.stripe.slice(1)], number: S.number && String(lap + 1) })); }
  return again.get(i);
}
const FIRST = [[10, false], [10, true], [11, true]];
// { id, gold, next: the car to look forward to, step: how many cars that is from the start }
export function carLook(tier) {
  const i = Math.max(0, tier - FIRST.length) >> 1, [id, gold] = tier < FIRST.length ? FIRST[tier] : [rung(i), (tier - FIRST.length) % 2 === 1], step = tier < FIRST.length ? 0 : i + 1;
  return { id, gold, next: rung(step), step };
}
// four shades of a car's own colour for its banner: middle, light, lightest, dark
export function carShades(id) {
  const S = ROSTER[id], t = {}, good = [S.body, S.stripe?.[0], S.lower, S.wheel].find(c => { if (c == null) return false; new THREE.Color(c).getHSL(t); return t.s > .35 && t.l > .2 && t.l < .8; }); new THREE.Color(good ?? 0x4a6f96).getHSL(t);
  return [.42, .7, .86, .24].map(l => '#' + new THREE.Color().setHSL(t.h, Math.min(t.s, .8), l).getHexString());
}

// which faces of the shell are missing on the bare frame: k = strip from the centre line (0) round to the sill (6)
const missing = (k, z, [zf0, , , zr0]) => (k <= 2 && z > zf0 + .02 && z < zr0 - .02)                       // cabin
  || (k === 2 && z > -1.82 && z < zf0 - .1) || (k === 1 && z > -1.5 && z < zf0 - .2)                        // bonnet
  || (k === 2 && z > 1.56 && z < 1.98)                                                                       // engine lid
  || ((k === 4 || k === 5) && z > -.66 && z < -.02) || (k === 5 && z > .16 && z < .78) || (k === 4 && z > .3 && z < .74); // doors, side scoops

const WF = -1.32, WR = 1.32, WY = .36;

function bodyGeometry(S) {
  const F = new Facets(), lit = new Facets(), body = C(S.body), dark = C(DARK), low = S.lower ? C(S.lower) : body;
  const H = S.L / 2, sill = .24, ra = S.arch;
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rustA = C(0x7a4426), rustB = C(0x8f5a34), patch = C(0x7f8f92);
  // stations along the car, denser around the arches so they look round
  const zs = new Set([...S.top.map(p => p[0]), ...S.plan.map(p => p[0])]);
  for (const w of [WF, WR]) for (let i = -4; i <= 4; i++) zs.add(w + Math.sin(i / 4 * Math.PI / 2) * ra);
  for (let z = -H; z <= H; z += .45) zs.add(z);
  const Z = [...zs].filter(z => z >= -H - .001 && z <= H + .001).sort((a, b) => a - b).filter((z, i, a) => !i || z - a[i - 1] > .03);
  const [st, s0, s1] = S.stripe || (S.bare ? [0, .07, .32] : [0, .1, .2]);
  const ring = z => {
    const T = lerpT(S.top, z), w = lerpT(S.plan, z), dz = Math.min(Math.abs(z - WF), Math.abs(z - WR));
    const edge = Math.max(0, 1 - (H - Math.abs(z)) / .3), b0 = sill + edge * .1;
    const bot = dz < ra ? Math.min(T - .13, Math.max(b0, WY + Math.sqrt(ra * ra - dz * dz))) : b0, fl = (S.flare || .03) * Math.max(0, 1 - Math.max(0, dz - ra * .8) / .22);
    const mid = Math.min(T - .08, Math.max(bot + .03, b0 + (T - b0) * (S.round ? .55 : .62)));
    return [[0, T + .015], [s0, T + .014], [s1, T + .012], [w * .8, T], [w * .95, T - (S.round ? .1 : .06)], [w + fl, mid], [w * .985 + fl, bot], [w - .42, bot]];
  };
  const rings = Z.map(ring), N = 8;
  const col = (k, z) => {
    if (k === 7 - 1) return dark;
    if (S.rust) {
      if (k >= 3 && z > -.35 && z < .5) return patch;
      if (k <= 2 && z < -.9) return z < -1.4 ? rustB : body;
      const r = rnd(); if (r < .2) return rustA; if (r < .32) return rustB; return body;
    }
    if (S.stripe && k === 1) return C(st); if (S.stripe && s0 === 0 && k === 0) return C(st);
    if (k === 5) return low; return body;
  };
  for (let i = 0; i < Z.length - 1; i++) for (let k = 0; k < N - 1; k++) for (const s of [1, -1]) {
    const a = rings[i][k], b = rings[i][k + 1], c = rings[i + 1][k + 1], d = rings[i + 1][k], z0 = Z[i], z1 = Z[i + 1], cz = (z0 + z1) / 2; if (S.bare && missing(k, cz, S.cab)) continue;
    F.quad([a[0] * s, a[1], z0], [b[0] * s, b[1], z0], [c[0] * s, c[1], z1], [d[0] * s, d[1], z1], col(k, cz), [0, k === 6 ? 1.2 : .45, cz]);
  }
  for (const [R, z] of [[rings[0], Z[0]], [rings[rings.length - 1], Z[Z.length - 1]]]) for (let k = 0; k < N - 1; k++) {
    const a = R[k], b = R[k + 1]; F.quad([a[0], a[1], z], [-a[0], a[1], z], [-b[0], b[1], z], [b[0], b[1], z], k >= 4 ? (S.lower ? low : body) : body, [0, .5, 0]);
  }
  F.box(0, S.bare ? .27 : .38, 0, S.W - .84, S.bare ? .1 : .34, S.L - .5, dark);                                   // floor pan / inner arches
  const skid = S.bare ? body : dark; F.box(0, .25, -H + .22, S.W * .8, .1, .5, skid); F.box(0, .3, H - .2, S.W * .8, .14, .46, skid); // splitter, diffuser
  if (S.skirt) for (const s of [-1, 1]) F.box(s * (S.W / 2 - .05), .25, 0, .16, .1, 1.7, dark);

  // cabin ----------------------------------------------------------------
  const [zf0, zf1, zr1, zr0, yr, wb, wt] = S.cab, yb0 = lerpT(S.top, zf0) - .03, yb1 = lerpT(S.top, zr0) - .03, o = [0, 1, (zf0 + zr0) / 2], roof = S.rust ? C(0x94623c) : body;
  const A = [wb, yb0, zf0], B = [wt, yr, zf1], D = [wt, yr, zr1], E = [wb, yb1, zr0], m = (p, s) => [p[0] * s, p[1], p[2]];
  const crown = .05, rx = wt * .72;
  if (S.bare) { bareCabin(F, S, { A, B, D, E, m, body, dark, H }); return { body: F.geometry(), lit: lit.geometry() }; }
  F.quad(A, m(A, -1), m(B, -1), B, body, o); F.quad(E, m(E, -1), m(D, -1), D, body, o);
  for (const s of [1, -1]) { F.quad(m(A, s), m(B, s), m(D, s), m(E, s), body, o); F.quad(m(B, s), [rx * s, yr + crown, zf1 + .08], [rx * s, yr + crown, zr1 - .08], m(D, s), roof, o); }
  F.quad([rx, yr + crown, zf1 + .08], [-rx, yr + crown, zf1 + .08], [-rx, yr + crown, zr1 - .08], [rx, yr + crown, zr1 - .08], roof, o);
  F.quad(B, m(B, -1), [-rx, yr + crown, zf1 + .08], [rx, yr + crown, zf1 + .08], roof, o); F.quad(D, m(D, -1), [-rx, yr + crown, zr1 - .08], [rx, yr + crown, zr1 - .08], roof, o);
  if (S.stripe) { const y = yr + crown + .006, z0 = zf1 + .06, z1 = zr1 - .06; for (const s of [1, -1]) F.quad([s0 * s, y, z0], [s1 * s, y, z0], [s1 * s, y, z1], [s0 * s, y, z1], C(st), o); }
  // glass sits just proud of the cabin faces
  const glass = (P, inset, c0, c1, push) => { // P: bottom-left, bottom-right, top-right, top-left
    const mid = [0, 1, 2].map(i => (P[0][i] + P[1][i] + P[2][i] + P[3][i]) / 4), q = P.map(p => p.map((v, i) => v + (mid[i] - v) * inset + push[i]));
    const lp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), l = lp(q[0], q[3], .45), r = lp(q[1], q[2], .45);
    F.quad(q[0], q[1], r, l, c0, o); F.quad(l, r, q[2], q[3], c1, o);
  };
  const g0 = C(GLASS2), g1 = C(GLASS);
  glass([m(A, -1), A, B, m(B, -1)], .09, g0, g1, [0, .012, -.014]);
  if (!S.louvre) glass([E, m(E, -1), m(D, -1), D], .1, g0, g1, [0, .012, .014]);
  else { // black slatted engine cover
    const n = 6; for (let i = 0; i < n; i++) { const t = (i + .5) / n, y = yr + (yb1 - yr) * t, z = zr1 + (zr0 - zr1) * t, w = wt + (wb - wt) * t; F.box(0, y + .05, z, w * 1.66, .05, (zr0 - zr1) / n * .8, dark, { x: .12 }); }
  }
  const sideAt = (z, t, s) => { // point on the side window plane: z along, t 0 belt..1 roof
    const zb = z, yb = yb0 + (yb1 - yb0) * (z - zf0) / (zr0 - zf0); const zt = Math.min(Math.max(z, zf1), zr1);
    return [(wb + (wt - wb) * t + .014) * s, yb + (yr - yb) * t, zb + (zt - zb) * t];
  };
  const split = S.bed ? [] : [(zf1 + zr1) / 2 + .18], stops = [zf0 + .3, ...split, zr0 - (S.bed ? .1 : .38)];
  for (const s of [1, -1]) for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i] + (i ? .05 : 0), b = stops[i + 1] - (i < stops.length - 2 ? .05 : 0);
    const p = [sideAt(a, .12, s), sideAt(b, .12, s), sideAt(b, .88, s), sideAt(a, .88, s)], lp = (u, v, t) => u.map((x, j) => x + (v[j] - x) * t), l = lp(p[0], p[3], .45), r = lp(p[1], p[2], .45);
    F.quad(p[0], p[1], r, l, g0, o); F.quad(l, r, p[2], p[3], g1, o);
  }
  // face -------------------------------------------------------------------
  const ty = lerpT(S.top, -H + .1), fw = lerpT(S.plan, -H + .12);
  for (const s of [-1, 1]) {
    if (S.rust && s > 0) { F.box(s * fw * .7, ty - .14, -H + .02, .28, .18, .08, dark); continue; }
    F.box(s * fw * .72, ty - .13, -H + .05, .42, .2, .12, dark, { y: -s * .25 }); lit.box(s * fw * .72, ty - .125, -H + .02, .32, .13, .12, C(0xfffbe8), { y: -s * .25 });
  }
  F.box(0, ty - .2, -H + .0, fw * .9, .14, .06, dark); F.box(0, .38, -H - .0, fw * 1.2, .13, .07, dark);
  if (S.rust) F.box(.03, .5, -H - .04, 1.5, .1, .1, C(CHROME), { z: .05 });
  if (S.bed) { F.box(0, .5, -H - .04, 1.7, .13, .12, C(CHROME)); F.box(0, .5, H + .02, 1.7, .13, .12, C(CHROME)); }
  const by = lerpT(S.top, H - .1), bw = lerpT(S.plan, H - .1);
  if (S.tail === 'grid') { F.box(0, by - .15, H, bw * 1.7, .22, .06, dark); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) lit.box(s * bw * .55, by - .1 - i * .1, H + .01, .62, .07, .06, C(0xff3b2e)); }
  else for (const s of [-1, 1]) { F.box(s * bw * .76, by - .14, H - .03, .4, .2, .1, dark); lit.box(s * bw * .76, by - .14, H - .015, .33, .13, .1, C(0xff3326)); }
  F.box(0, .5, H - .01, .5, .14, .05, C(0xf2f2ee));
  // mirrors, pipes and toys
  for (const s of [-1, 1]) F.box(s * (wb + .17), yb0 + .14, zf0 + .42, .22, .12, .1, S.round ? body : dark);
  for (let i = 0; i < (S.pipes || 0); i++) F.cyl((i % 2 ? -1 : 1) * (i < 2 ? .42 : .2), .3, H + .02, .06, .18, C(CHROME), 'z', 8, dark);
  if (S.scoop) F.box(0, lerpT(S.top, -1.1) + .07, -1.1, .5, .13, .55, dark, { x: -.06, td: .8 });
  if (S.pods) { for (let i = 0; i < 4; i++) { const x = -.45 + i * .3; F.cyl(x, yr + .14, zf1 - .02, .115, .2, dark, 'z', 10); lit.cyl(x, yr + .14, zf1 - .125, .09, .02, C(0xffffff), 'z', 10); } F.box(0, yr + .05, zf1 + .04, 1.25, .06, .12, dark); }
  if (S.wing === 'rally') { for (const s of [-1, 1]) F.box(s * .6, yr - .02, zr0 - .22, .07, .42, .3, dark, { x: -.3 }); F.box(0, yr + .16, zr0 - .1, 1.56, .06, .42, dark, { x: .12 }); F.box(0, yr + .02, zr0 - .18, 1.3, .05, .28, dark, { x: .12 }); }
  if (S.wing === 'lip') F.box(0, lerpT(S.top, H - .15) + .06, H - .16, 1.66, .08, .26, body, { x: .25 });
  if (S.wing === 'gt' || S.wing === 'big') { const y = lerpT(S.top, H - .3), h = S.wing === 'big' ? .46 : .34, w = S.wing === 'big' ? 2.0 : 1.8, wc = S.wing === 'gt' && S.body === 0xe5281f ? body : dark; for (const s of [-1, 1]) { F.box(s * .55, y + h / 2, H - .28, .06, h, .2, dark); F.box(s * w / 2, y + h + .02, H - .18, .05, .24, .46, wc); } F.box(0, y + h, H - .2, w, .06, .4, wc, { x: .16 }); }
  if (S.wing === 'fins') for (const s of [-1, 1]) { F.box(s * .78, 1.18, H - .36, .07, .62, .7, C(0xe5281f), { x: -.25, td: .55 }); }
  if (S.engine) { const y = lerpT(S.top, 1.2); F.box(0, y + .1, 1.35, .9, .1, 1.1, dark, { x: .1 }); for (const s of [-1, 1]) { F.box(s * .25, y + .17, 1.35, .09, .06, 1.0, C(0x3a3e49), { x: .1 }); F.box(s * (S.W / 2 - .08), .74, .62, .1, .28, .5, dark); } }
  if (S.rocket) { F.cyl(0, .98, 1.5, .34, 1.5, C(0xd6dae3), 'z', 14, dark, .3); F.cyl(0, .98, 2.34, .22, .3, C(0x8a909c), 'z', 14, C(0xff9a2e), .36); lit.cyl(0, .98, 2.46, .26, .08, C(0xffc24a), 'z', 14); }
  if (S.bed) { const y = lerpT(S.top, 1.3) + .018; F.quad([-.74, y, .68], [.74, y, .68], [.74, y, 2.1], [-.74, y, 2.1], dark, [0, 0, 1.3]); F.box(-.3, y + .18, 1.1, .5, .36, .5, C(0xc98a4b), { y: .3 }); F.cyl(.35, y + .16, 1.5, .3, .26, C(0x26282e), 'y', 12); }
  if (S.rust) { F.box(0, yr + .14, .2, 1.2, .05, 1.0, dark); F.box(-.1, yr + .3, .15, .8, .28, .55, C(0x8c5a3c), { y: .1 }); F.cyl(-.5, .3, H + .06, .06, .3, C(0x6a5040), 'z', 8, dark); }
  return { body: F.geometry(), lit: lit.geometry(), number: S.number && { x: lerpT(S.plan, .05) + .012, y: .68 } };
}

// the frame's greenhouse and innards: nothing but bars
function bareCabin(F, S, { A, B, D, E, m, body, dark, H }) {
  const bar = (p, q, w, h = w, col = body) => { const v = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), l = v.length(), z = v.clone().divideScalar(l), x = Math.abs(z.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x), c = [0, 1, 2].map(i => (p[i] + q[i]) / 2);
    const P = (i, j, k) => [0, 1, 2].map(n => { const e = 'xyz'[n]; return c[n] + x[e] * i * w / 2 + y[e] * j * h / 2 + z[e] * k * l / 2; });
    for (const s of [-1, 1]) { F.quad(P(s, -1, -1), P(s, 1, -1), P(s, 1, 1), P(s, -1, 1), col, c); F.quad(P(-1, s, -1), P(1, s, -1), P(1, s, 1), P(-1, s, 1), col, c); F.quad(P(-1, -1, s), P(1, -1, s), P(1, 1, s), P(-1, 1, s), col, c); } };
  const mid = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t), in1 = C(0x62656d), in2 = C(0x52555d);
  for (const s of [1, -1]) {
    bar(m(A, s), m(B, s), .11, .07); bar(m(B, s), m(D, s), .13, .08); bar(m(D, s), m(E, s), .17, .08);                       // pillars and roof rails
    bar(mid(m(B, s), m(D, s), .45), [s * (S.cab[5] + .1), A[1] - .02, .12], .1, .07);                                          // door pillar
    bar([s * .2, B[1] + .02, B[2]], [s * .24, D[1] + .02, D[2]], .07, .05);                                                     // roof ribs
    bar([s * .84, .3, -.62], [s * .8, .8, -.06], .07, .05, in1); bar([s * .84, .3, .2], [s * .8, .78, .76], .07, .05, in1);    // braces in the door and scoop holes
    bar([s * .5, .36, -1.75], [s * .5, .78, -1.0], .08, .08, in2); bar([s * .14, .8, -1.72], [s * .62, .8, -1.12], .06, .04); // bonnet braces
    bar([s * .5, .34, 1.1], [s * .46, .82, 1.9], .08, .08, in2);
  }
  bar(B, m(B, -1), .09, .06); bar(D, m(D, -1), .12, .07); bar(E, m(E, -1), .09, .07); bar(A, m(A, -1), .1, .06);
  F.box(0, D[1] + .03, D[2] - .17, S.cab[6] * 1.9, .05, .34, body);                                                                                // the one panel left on the roof
  F.box(0, .55, -.98, 1.3, .36, .07, in2); F.box(0, .6, .8, 1.3, .5, .07, in2); F.box(0, .42, -.1, .22, .22, 1.7, in2);                           // firewalls, tunnel
  const ty = lerpT(S.top, -H + .1), fw = lerpT(S.plan, -H + .12), by = lerpT(S.top, H - .1), bw = lerpT(S.plan, H - .1);
  for (const s of [-1, 1]) { F.box(s * fw * .7, ty - .12, -H + .04, .36, .15, .1, dark, { y: -s * .25 }); F.box(s * bw * .7, by - .14, H - .02, .42, .17, .08, dark); } // empty lamp holes
  F.box(0, .4, -H + .0, fw * 1.15, .15, .06, dark); F.box(0, .46, H - .01, bw * 1.0, .16, .05, dark);
}

function wheelGeometry(rim, gold) {
  const F = new Facets(), T = gold ? C(0xe0992c) : C(0x1b1c21), R = gold ? C(0xf3b544) : C(rim), H = gold ? C(0xb87519) : C(0x0f1013), n = 20, r = WY, w = .27;
  const P = (a, rr, x) => [x, Math.cos(a) * rr, Math.sin(a) * rr], o = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const a = i / n * 2 * Math.PI, b = (i + 1) / n * 2 * Math.PI;
    F.quad(P(a, r, -w / 2 + .03), P(b, r, -w / 2 + .03), P(b, r, w / 2 - .03), P(a, r, w / 2 - .03), T, o);
    for (const s of [-1, 1]) {
      F.quad(P(a, r, s * (w / 2 - .03)), P(b, r, s * (w / 2 - .03)), P(b, r * .9, s * w / 2), P(a, r * .9, s * w / 2), T, o);
      F.quad(P(a, r * .9, s * w / 2), P(b, r * .9, s * w / 2), P(b, r * .7, s * w / 2), P(a, r * .7, s * w / 2), T, [-s, 0, 0]);
      F.tri(P(a, r * .7, s * w * .3), P(b, r * .7, s * w * .3), [s * w * .3, 0, 0], H, [-s, 0, 0]);
      F.quad(P(a, r * .7, s * w / 2), P(b, r * .7, s * w / 2), P(b, r * .7, s * w * .3), P(a, r * .7, s * w * .3), R, [0, Math.cos(a) * 2, Math.sin(a) * 2]);
      F.quad(P(a, r * .72, s * (w / 2 + .004)), P(b, r * .72, s * (w / 2 + .004)), P(b, r * .62, s * (w / 2 + .004)), P(a, r * .62, s * (w / 2 + .004)), R, [-s, 0, 0]);
    }
  }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) { const a = k / 5 * 2 * Math.PI, e = .22; F.quad(P(a - e * 1.5, r * .16, s * (w / 2 + .002)), P(a + e * 1.5, r * .16, s * (w / 2 + .002)), P(a + e * .62, r * .66, s * (w / 2 - .004)), P(a - e * .62, r * .66, s * (w / 2 - .004)), R, [-s, 0, 0]); }
    F.cyl(s * w / 2, 0, 0, r * .17, .04, R, 'x', 10, gold ? R : C(0x8b9099));
  }
  return F.geometry();
}

function numberTexture(txt) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#14161c'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fff'; g.fillRect(8, 8, 112, 112); g.fillStyle = '#111'; g.font = '700 84px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

const bodyMat = new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 55, specular: 0x3a3a44 });
const shellMat = bodyMat.clone(); shellMat.side = THREE.DoubleSide; shellMat.shininess = 30;
const goldMat = new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 90, specular: 0xaa8040 });
const litMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const cache = new Map(), once = (k, f) => cache.has(k) ? cache.get(k) : (cache.set(k, f()), cache.get(k));

// group.userData.wheels = four pivots (front-left, front-right, rear-left, rear-right)
export function buildCar(id, gold = false) {
  const S = ROSTER[id], g = new THREE.Group(), G = once('b' + id, () => bodyGeometry(S)), W = once('w' + S.wheel + gold, () => wheelGeometry(S.wheel, gold));
  const b = new THREE.Mesh(G.body, S.bare ? shellMat : bodyMat), l = new THREE.Mesh(G.lit, litMat); b.castShadow = true; g.add(b, l);
  if (G.number) {
    const m = once('n' + S.number, () => new THREE.MeshLambertMaterial({ map: numberTexture(S.number), polygonOffset: true, polygonOffsetFactor: -2 }));
    for (const s of [-1, 1]) { const q = new THREE.Mesh(once('ng', () => new THREE.PlaneGeometry(.5, .46)), m); q.position.set(s * (G.number.x + .03), G.number.y, .1); q.rotation.set(0, s * Math.PI / 2, 0); g.add(q); }
  }
  const wheels = [];
  for (const [x, z] of [[-1, WF], [1, WF], [-1, WR], [1, WR]]) {
    const p = new THREE.Group(), spin = new THREE.Mesh(W, gold ? goldMat : bodyMat); spin.castShadow = true; p.add(spin);
    p.position.set(x * (S.W / 2 - .12), WY, z); p.userData.spin = spin; g.add(p); wheels.push(p);
  }
  g.userData = { wheels, rust: !!S.rust, rocket: !!S.rocket, L: S.L };
  return g;
}
