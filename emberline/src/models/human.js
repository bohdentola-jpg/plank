// People. The body, clothing folds, hands and face are sculpted from signed
// distance fields in a bind pose, skinned to 31 bones, and dressed with
// machined gear. One mesh, one material per person. Faces -Z, feet at y=0.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { surface, smin, smax, ell, sph, cone, rbox } from './sdf.js';
import { texSet } from '../gfx/texgen.js';
import { noise3, clamp, lerp, smooth } from '../util.js';

const S40 = .643, C40 = .766, up = (s, a, b, t) => [a[0] + b[0] * t * s, a[1] + b[1] * t, a[2] + b[2] * t];
// ---- skeleton (bind positions)
export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'jaw'], PARENT = { hips: null, spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', jaw: 'head' };
export const BIND = { hips: [0, .97, 0], spine: [0, 1.10, .012], chest: [0, 1.27, .018], neck: [0, 1.495, .020], head: [0, 1.585, .005], jaw: [0, 1.66, .0] };
for (const [L, s] of [['R', 1], ['L', -1]]) {
  const sh = [s * .188, 1.448, .014], d1 = [s * S40, -C40, .02], el = up(1, sh, d1, .285), d2 = [s * .60, -.79, -.10], wr = up(1, el, d2, .252);
  const add = (n, p, v) => { BONES.push(n + L); PARENT[n + L] = p; BIND[n + L] = v; };
  add('clav', 'chest', [s * .035, 1.440, .0]); add('arm', 'clav' + L, sh); add('fore', 'arm' + L, el); add('hand', 'fore' + L, wr);
  const F = hf(s, wr);
  add('ia', 'hand' + L, F.p(.092, .026, 0)); add('ib', 'ia' + L, F.p(.132, .027, .001)); add('ma', 'hand' + L, F.p(.094, -.012, 0)); add('mb', 'ma' + L, F.p(.136, -.012, .001)); add('ta', 'hand' + L, F.p(.030, .030, .010)); add('tb', 'ta' + L, F.p(.066, .054, .016));
  add('leg', 'hips', [s * .092, .925, .005]); add('shin', 'leg' + L, [s * .108, .505, -.008]); add('foot', 'shin' + L, [s * .114, .092, .020]); add('toe', 'foot' + L, [s * .120, .028, -.118]);
}
// hand frame: along fingers, across (toward thumb = forward), palm-out
function hf(s, wr) { const d = [s * .60 / .997, -.79 / .997, -.10 / .997], t = [s * .06, -.082, -.995], n = [-(d[1] * t[2] - d[2] * t[1]) * s * -1, 0, 0]; const cx = [d[1] * t[2] - d[2] * t[1], d[2] * t[0] - d[0] * t[2], d[0] * t[1] - d[1] * t[0]], q = -s / Math.hypot(...cx); n[0] = cx[0] * q; n[1] = cx[1] * q; n[2] = cx[2] * q; return { d, t, n, p: (a, b, c) => [0, 1, 2].map((i) => wr[i] + d[i] * a + t[i] * b + n[i] * c) }; }
export const HF = { R: hf(1, BIND.handR), L: hf(-1, BIND.handL) };
export const BI = Object.fromEntries(BONES.map((b, i) => [b, i]));
const J = BIND, mir = (a) => [-a[0], a[1], a[2]];

// ---- cloth folds
const ridge = (x, y, z) => { const n = noise3(x, y, z) * 2 - 1; return 1 - Math.abs(n); };
function folds(x, y, z) { // crease amplitude concentrated round the joints
  const g = (p, r) => { const dx = Math.abs(x) - p[0], dy = y - p[1], dz = z - p[2]; return Math.exp(-(dx * dx + dy * dy + dz * dz * .5) / (r * r)); };
  const a = .0030 + .0085 * (g(J.foreR, .11) + g(J.shinR, .15) + g(J.legR, .13) * .8 + g([.11, .24, 0], .12) * 1.25) + .0030 * g(J.armR, .12) + .005 * g([.1, 1.08, 0], .14);
  const ax = Math.abs(x), arm = ax > .2 && y > .98 ? 1 : 0, u = arm ? ax * S40 - y * C40 : y, w = arm ? ax * C40 + y * S40 : x;
  const wx = noise3(x * 9, y * 9, z * 9) * .10, r1 = ridge(w * 7 + 11, u * 24 + wx * 30 + Math.sin(z * 14 + ax * 9) * .9, z * 7), r2 = ridge(w * 15, u * 50 + wx * 40, z * 15 + 5);
  return -a * (r1 * r1 * 1.5 + r2 * r2 * .45 - .75);
}
const X = { d: 0 };
// clothed trunk and limbs (no hands, head)
function bodySDF(o) {
  const B = o.bulk || 0, f = o.fem ? 1 : 0, sm = (a, b) => smin(a, b, .05);
  return (x, y, z) => {
    const ax = Math.abs(x), p = [ax, y, z]; let d;
    if (y > 1.8) return .2;
    let tr = ell(ax, y, z, 0, 1.315, .018, .172 + B - f * .016, .185, .116 + B * .8); if (f) tr = smin(tr, ell(ax, y, z, .068, 1.30, -.082, .058, .058, .045), .05);
    tr = smin(tr, ell(ax, y, z, 0, 1.10, .012, .148 + B - f * .014, .175, .106 + B), .08); tr = smin(tr, ell(ax, y, z, 0, .965, .018, .158 + B * .6 + f * .008, .115, .122 + B * .5), .07);
    tr = smin(tr, cone(ax, y, z, [.0, 1.475, .02], [.185, 1.452, .016], .066, .058 + B * .5), .06); tr = smin(tr, cone(ax, y, z, [0, 1.46, .022], [0, 1.545, .012], .070, .061), .035);
    const arm = smin(cone(ax, y, z, J.armR, J.foreR, .0605 + B * .4 - f * .008, .0475 + B * .2 - f * .005), cone(ax, y, z, J.foreR, J.handR, .0490 + B * .2 - f * .005, .0375 + B * .1), .03);
    d = smin(tr, arm, .045);
    let leg = smin(cone(ax, y, z, [.090, .915, .008], J.shinR, .0945 + B * .5, .0625 + B * .25), cone(ax, y, z, J.shinR, [.113, .215, .012], .0640 + B * .25, .0560 + B * .1), .04); leg = smin(leg, ell(ax, y, z, .112, .36, .030, .054, .11, .056), .04);
    leg = smin(leg, ell(ax, y, z, .113, .218, .012, .069, .040, .071), .03); // bloused over the boot
    leg = Math.max(leg, .185 - y); if (o.pockets !== 0) leg = smin(leg, rbox(ax, y, z, .170, .665, .012, .020, .085, .062, .016), .012);
    if (ax < .10) leg = smax(leg, .004 - ax, .012);
    d = smin(d, leg, .035); if (d < .03 && d > -.03) d += folds(x, y, z);
    if (d < .02 && d > -.02) { // seams, cuffs, belt line
      const u = (ax - J.handR[0]) * .60 - (y - J.handR[1]) * .79; if (ax > .3 && u > -.03 && u < .012) d -= .0035; d += .0022 * Math.exp(-(((ax - .165) / .002) ** 2)) * (y < .9 && y > .2 ? 1 : 0);
    }
    return d;
  };
}
function handSDF(s, glove) {
  const F = s > 0 ? HF.R : HF.L, w = s > 0 ? J.handR : J.handL, L = s > 0 ? 'R' : 'L', g = glove ? .0014 : 0, fin = [];
  for (const [b, len, r] of [[.0268, .071, .0089], [.0086, .078, .0093], [-.0098, .073, .0089], [-.0268, .058, .0079]]) { const a0 = b < -.02 ? .084 : b < 0 ? .091 : .093; fin.push([F.p(a0, b * .94, 0), F.p(a0 + len * .56, b, .002), F.p(a0 + len, b * 1.02, .007), r + g]); }
  const th = [F.p(.016, .022, .010), F.p(.046, .044, .017), F.p(.078, .057, .022), .0128 + g];
  const at = (x, y, z) => { const dx = x - w[0], dy = y - w[1], dz = z - w[2]; return [dx * F.d[0] + dy * F.d[1] + dz * F.d[2], dx * F.t[0] + dy * F.t[1] + dz * F.t[2], dx * F.n[0] + dy * F.n[1] + dz * F.n[2]]; };
  const e = up(1, s > 0 ? J.foreR : J.foreL, F.d, .10);
  const f = (x, y, z) => {
    const [a, b, c] = at(x, y, z); let d = rbox(a, b, c, .052, -.001, .0, .043, .040 + a * .02, .0145 + g, .0135); d = smin(d, cone(x, y, z, e, w, .0365, .0265 + g), .03); d = smin(d, ell(a, b, c, .034, .024, .010, .030, .017, .014), .014); d = smin(d, ell(a, b, c, .040, -.026, .009, .036, .014, .012), .012);
    let q = 9; for (const [p, m, t, r] of fin) q = Math.min(q, smin(cone(x, y, z, p, m, r * 1.06, r), cone(x, y, z, m, t, r, r * .86), .003)); d = smin(d, q, .010);
    d = smin(d, smin(cone(x, y, z, th[0], th[1], th[3] * 1.15, th[3]), cone(x, y, z, th[1], th[2], th[3], th[3] * .82), .006), .012);
    if (glove) { for (const [b] of [[.0268], [.0086], [-.0098], [-.0268]]) d = smin(d, ell(a, b, c, .090, b === undefined ? 0 : 0, -.5, .01, .01, .01), .001); for (const q2 of [.0268, .0086, -.0098, -.0268]) d = smin(d, ell(a, b, c, .090, q2, -.0145, .0115, .0092, .0062), .003); d = smin(d, rbox(a, b, c, .052, -.001, -.0135, .024, .028, .004, .003), .004); if (a > -.030 && a < -.004) d -= .0035 * smooth(-.030, -.026, a) * (1 - smooth(-.008, -.004, a)); d += .0007 * (ridge(a * 160, b * 60, c * 60) - .5); }
    else { d += .0004 * (ridge(a * 260, b * 40, c * 40) - .5); }
    return d;
  };
  f.at = at; return f;
}
function bootSDF(s) { const c = s * .114; return (x, y, z) => { let d = cone(x, y, z, [c, .235, .014], [c, .085, .024], .0475, .0425); d = smin(d, cone(x, y, z, [c, .062, .030], [c + s * .004, .046, -.120], .0410, .0330), .035); d = smin(d, ell(x, y, z, c + s * .004, .042, -.140, .042, .034, .046), .02); d = smax(d, .012 - y, .006); { const e = Math.min(cone(x, .05, z, [c, .062, .030], [c + s * .004, .046, -.120], .0410, .0330), ell(x, .046, z, c + s * .004, .042, -.140, .042, .034, .046), cone(x, .06, z, [c, .06, .024], [c, .06, .034], .0425, .0425)) - .0035; d = smin(d, Math.max(e, y - .028, -y), .003); } if (y > .07 && z < -.01) d += .0014 * Math.sin(y * 340) * smooth(.020, .006, Math.abs(x - c)); if (y > .2) d -= .003; d += .001 * (ridge(x * 30, y * 40, z * 30) - .5); return y > .245 ? Math.max(d, y - .245) : d; }; }

// ---- head. Local frame: y up from the eye line, w forward.
const HY = 1.705, HZ = -.004; export const EYE = [.0315, HY, HZ - .0665];
function headSDF(o) {
  const fem = o.fem ? 1 : 0, jw = o.jaw ?? 1, no = o.nose ?? 1, cov = o.cover || 0;
  return (X0, Y0, Z0) => {
    const x = Math.abs(X0), y = Y0 - HY, w = HZ - Z0; if (y > .2) return .1;
    let d = ell(x, y, w, 0, .036, -.016, .0755, .083, .0965); d = smin(d, ell(x, y, w, 0, -.022, .020, .0605, .084, .0705), .045);
    d = smin(d, cone(x, y, w, [.054 * jw, -.045, -.004], [.021 * jw, -.095, .054], .0165, .0145), .034); d = smin(d, ell(x, y, w, 0, -.100, .063, .021 * jw, .0165, .0165), .022);
    d = smin(d, ell(x, y, w, .044, -.026, .050, .019, .013, .020), .024); d = smin(d, cone(x, y, w, [.046, .0165, .058], [.012, .0165, .0765], .0080, .0095 - fem * .002), .017);
    d = smin(d, cone(x, y, w, [.030, -.044, .058], [.018, -.062, .072], .012, .011), .02);
    d = smax(d, -ell(x, y, w, .0318, .0005, .0890, .0185, .0125, .0170), .014); // sockets
    d = smin(d, cone(x, y, w, [0, .012, .0775], [0, -.030, .0985 * no], .0066, .0088), .013); d = smin(d, sph(x, y, w, 0, -.0350, .0980 * no, .0088), .010); d = smin(d, ell(x, y, w, .0108, -.0380, .0875, .0062, .0066, .0095), .006); d = smax(d, -ell(x, y, w, .0060, -.0460, .0905, .0036, .0040, .0066), .003);
    d = smin(d, ell(x, y, w, 0, -.066, .0680, .029, .021, .0165), .016); // muzzle
    const lx = x * 30; d = smin(d, cone(x, y, w, [0, -.0618, .0828], [.0225, -.0667, .0705], .0044 + fem * .0006, .0016), .0095); d = smin(d, cone(x, y, w, [0, -.0726, .0815], [.0200, -.0678, .0710], .0054 + fem * .0008, .0018), .0090); d = smax(d, -ell(x, y, w, 0, -.0667 - lx * lx * .0012, .0905, .0235, .0010, .0100), .0022); d += .0022 * Math.exp(-((x / .0035) ** 2) - ((y + .0535) / .007) ** 2); // lips
    d += .0012 * Math.exp(-(((x - .030 - (-.045 - y) * .28) / .0028) ** 2)) * smooth(-.085, -.05, y) * smooth(-.03, -.045, y); // nasolabial fold
    // lids: shells hugging the eyeball with an almond opening
    const e = sph(x, y, w, .0315, 0, .0665, .0139); const lid = smax(e, -ell(x, y, w, .0318, -.0006 + (x - .0315) * .08, .0800, .0138, .0047 + fem * .0006, .0125), .0016); d = smin(d, Math.max(lid, w * -1 + .056), .0055); d = Math.max(d, -sph(x, y, w, .0315, 0, .0665, .0120));
    d += .0010 * Math.exp(-(((y - .0088 - .0) / .0010) ** 2)) * smooth(.0165, .010, Math.abs(x - .0315)) * (w > .05 ? 1 : 0);
    // ears
    if (!cov) { let q = ell(x - (.004 - y) * .10, y, w, .0775, -.004, -.012 - y * .22, .0065, .0315, .0185); q = smax(q, -ell(x, y, w, .0860, -.001, -.009, .0065, .0190, .0105), .004); d = smin(d, q, .006); }
    d = smin(d, cone(x, y, w, [0, -.20, -.028], [0, -.055, -.020], .0590 - fem * .009, .0545 - fem * .009), .025); d = smin(d, cone(x, y, w, [.050, -.045, -.022], [.014, -.185, .018], .011, .010), .018); if (!fem) d = smin(d, ell(x, y, w, 0, -.135, .024, .011, .015, .014), .014);
    if (o.hair) { let q = 9; const n = ridge(X0 * 70, y * 22 + 3, w * 70) * .004; const cut = smax(d - .0065, -(y - .062 + Math.max(0, .055 - w) * .85 - Math.max(0, -w - .02) * .5 + Math.max(0, x - .055) * .9), .010); q = cut - n * .55; if (o.hair === 'bun') q = smin(q, sph(X0, y, w, 0, .052, -.128, .036) - n, .012); if (o.hair === 'long') q = smin(q, ell(X0, y, w, 0, -.03, -.055, .083, .115, .062) - n, .02); d = Math.min(d, q); d = d === q ? (X.h = 1, d) : (X.h = 0, d); }
    if (cov) { // balaclava: smooth knit over everything but the eye slot
      let q = smin(d, ell(x, y, w, 0, -.035, .055, .045, .060, .045), .02) - .0032 + .0016 * (ridge(X0 * 14, y * 46 + noise3(X0 * 12, y * 12, w * 12) * 2, w * 14) - .5); if (y < -.12) q -= .006; const slot = rbox(x, y, w, 0, .001, .10, .064, .0165, .060, .012); X.c = 1; if (slot < 0) { X.c = 0; return Math.max(d, -9); } return smax(q, -slot, .003);
    }
    X.c = 0; return d;
  };
}

// ------------------------------------------------------------ assembly
const seg = (n, a, b, r, m) => ({ n, a, b, r, m });
const T = (L) => (L === 'R' ? 1 : -1);
const INFL = []; { const add = (n, a, b, r) => INFL.push({ i: BI[n], a, b, r }); add('hips', [0, .90, .01], [0, 1.02, .01], .13); add('spine', [0, 1.09, .01], [0, 1.18, .01], .12); add('chest', [0, 1.27, .01], [0, 1.42, .01], .135); add('neck', [0, 1.51, .015], [0, 1.57, .01], .06); add('head', [0, 1.64, 0], [0, 1.78, 0], .075);
  for (const L of ['R', 'L']) { const g = (n) => BIND[n + L], F = HF[L]; add('clav' + L, [T(L) * .07, 1.45, .01], [T(L) * .15, 1.455, .01], .06); add('arm' + L, up(1, g('arm'), [0, 0, 0], 0), g('fore'), .052); add('fore' + L, g('fore'), g('hand'), .042); add('leg' + L, g('leg'), g('shin'), .078); add('shin' + L, g('shin'), g('foot'), .058); add('foot' + L, [T(L) * .114, .07, .03], [T(L) * .118, .035, -.10], .038); add('toe' + L, [T(L) * .12, .03, -.128], [T(L) * .12, .03, -.17], .034); add('hand' + L, F.p(.02, 0, 0), F.p(.075, 0, 0), .02); } }
const segD = (x, y, z, a, b, r) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2]; let t = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz); t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - r; };
function weights(x, y, z, only) { // soft influence of the four nearest limbs
  let best = 9; const c = []; for (const s of INFL) { if (only && !only.includes(s.i)) continue; const side = s.a[0]; if (Math.abs(side) > .06 && side * x < -.0004 && s.i !== 0) continue; const d = segD(x, y, z, s.a, s.b, s.r); if (d < best) best = d; c.push([s.i, d]); }
  const o = []; let t = 0; for (const q of c) { const w = Math.exp(-(q[1] - best) / .020); if (w > .02) o.push([q[0], w]); } o.sort((a, b) => b[1] - a[1]); o.length = Math.min(4, o.length); for (const q of o) t += q[1]; for (const q of o) q[1] /= t; return o;
}
function handW(L, at) { const o = []; return (x, y, z) => { const [a, b, c] = at(x, y, z); o.length = 0; const wr = smooth(-.022, .012, a); if (b > .022 && a < .10 && b > .020 + Math.max(0, (.09 - a)) * .0 && (a < .085 || b > .040) && (b > .030 || c > .010)) { const q = smooth(.018, .040, b + c * .3), k = smooth(.052, .068, a * .75 + b * .35); return [[BI['ta' + L], q * (1 - k)], [BI['tb' + L], q * k], [BI['hand' + L], (1 - q) * wr], [BI['fore' + L], (1 - q) * (1 - wr)]]; } const r = smooth(.082, .100, a), t = b > -.0005 + .018 ? 'i' : 'm', k = smooth(.124, .144, a); return [[BI[t + 'a' + L], r * (1 - k)], [BI[t + 'b' + L], r * k], [BI['hand' + L], (1 - r) * wr], [BI['fore' + L], (1 - r) * (1 - wr)]]; }; }

class Acc { // vertex stream: pos nor col mat(rough,metal,fabric|-pores,camo|-skin) skin
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.si = []; this.sw = []; this.x = []; }
  vert(x, y, z, nx, ny, nz, c, m, w) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c[0], c[1], c[2]); this.m.push(m[0], m[1], m[2], m[3]); for (let i = 0; i < 4; i++) { this.si.push(w[i]?.[0] || 0); this.sw.push(w[i]?.[1] || 0); } return this.p.length / 3 - 1; }
  sculpt(f, lo, hi, cell, paint, weight, relax) { const m = surface(f, lo, hi, cell, relax), b = this.p.length / 3; for (let i = 0; i < m.n; i++) { const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2], [c, q] = paint(x, y, z, m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]); this.vert(x, y, z, m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2], c, q, weight(x, y, z)); } for (const i of m.idx) this.x.push(i + b); }
  kit(k, bone) { const w = typeof bone === 'function' ? bone : null, W = w ? null : [[BI[bone], 1]]; for (const [mat, g] of k.b) { const q = KM[mat] || KM.polymer, b = this.p.length / 3; for (let i = 0; i < g.pos.length; i += 3) { this.vert(g.pos[i], g.pos[i + 1], g.pos[i + 2], g.nor[i], g.nor[i + 1], g.nor[i + 2], [g.col[i], g.col[i + 1], g.col[i + 2]], q, W || w(g.pos[i], g.pos[i + 1], g.pos[i + 2])); this.x.push(b + i / 3); } } }
}
const KM = { fabric: [.92, 0, 1, 0], camo: [.92, 0, 1, 1], polymer: [.55, 0, .12, 0], rubber: [.82, 0, .1, 0], gunmetal: [.42, .85, .05, 0], steel: [.3, 1, 0, 0], leather: [.6, 0, -.8, 0], lens: [.06, .35, 0, 0], shell: [.70, 0, .06, 1], knit: [.95, 0, 1.4, 0], glow: [.4, 0, 0, 9] };
const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k], mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export const CAMO = { ember: [0x7d7460, 0x5b5a44, 0x3e3a2e, 0x968a70], woodland: [0x4c5236, 0x2f3524, 0x5e4e36, 0x707350], cinder: [0x2a2a2c, 0x1d1c1e, 0x3a3836, 0x161618], ash: [0x55585a, 0x3e4144, 0x2c2e31, 0x71757a], snow: [0xd4d8da, 0xa9b0b4, 0x7c858a, 0xe9ecec], navy: [0x2a3440, 0x1c232c, 0x3b4754, 0x151a21], desert: [0xa58c68, 0x8a7350, 0xc0a987, 0x6b5a42] };
const SKIN = { pale: 0xe0b094, warm: 0xc99a7e, tan: 0xad7d5c, brown: 0x865538, deep: 0x553322 };

function gear(A, o, hi) {
  const V = lin(o.vest ?? 0x5a5442), vk = o.vest ?? 0x5a5442, dk = o.dark ?? 0x24252a, pk = o.pouch ?? vk, B = o.bulk || 0, K = () => { const k = new Kit(); k.wear = 1.35; return k; };
  const zf = -.112 - B * .8, zb = .148 + B * .8, web = (k, x, y, z, w, h, n, ry = 0) => { if (!hi) n = Math.min(n, 2); for (let i = 0; i < n; i++) k.box('fabric', x, y - h / 2 + h * (i + .5) / n, z, w, h / n * .42, .004, { t: vk, b: .001, ry }); };
  if (o.vestType !== 'none') { let k = K(), h = o.vestType === 'heavy'; // plate carrier
    const plate = (z, s) => { k.at(0, 1.285, z, s * .06, 0, 0); k.side('fabric', [[-.150, -.145], [.150, -.145], [.158, -.135], [.158, .055], [.105, .150], [-.105, .150], [-.158, .055], [-.158, -.135]].map(([a, b]) => [a, b]), .046, { t: vk, b: .012, bs: 2, x: 0 }); k.end(); };
    for (const s of [-1, 1]) { const z = s < 0 ? zf - .012 : zb - .004; k.at(0, 0, z, 0, Math.PI / 2, 0); k.side('fabric', [[-.140, 1.140], [.140, 1.140], [.150, 1.150], [.150, 1.335], [.104, 1.432], [-.104, 1.432], [-.150, 1.335], [-.150, 1.150]], .046, { t: vk, b: .013, bs: hi ? 3 : 1 }); k.end(); web(k, 0, 1.345, z + s * .0245, .19, .10, 4); if (s > 0) web(k, 0, 1.22, z + .0245, .26, .13, 5); }
    for (const s of [-1, 1]) { k.box('fabric', s * (.160 + B), 1.205, .018, .030, .120, .200, { t: vk, b: .010 }); web(k, s * (.176 + B), 1.205, .018, .004, .10, 3, 0); }
    k.box('fabric', 0, 1.372, zf - .0375, .11, .040, .004, { t: dk, b: .001 }); k.box('fabric', -.052, 1.372, zf - .040, .045, .028, .004, { t: o.patch ?? 0x8a3a24, b: .001 }); A.kit(k, (x, y) => (y < 1.2 ? [[BI.chest, .65], [BI.spine, .35]] : [[BI.chest, 1]]));
    k = K(); for (let i = -1; i <= 1; i++) { const x = i * .086, z = zf - .056; k.box('fabric', x, 1.200, z, .076, .118, .040, { t: pk, b: .008 }); k.box('fabric', x, 1.252, z - .002, .078, .046, .044, { t: pk, b: .010 }); k.box('polymer', x, 1.250, z - .026, .022, .016, .006, { t: dk, b: .002 }); if (hi) { k.tube('fabric', [[x - .036, 1.262, z - .021], [x - .036, 1.150, z - .021]], .0012, { n: 2, t: dk }); k.tube('fabric', [[x + .036, 1.262, z - .021], [x + .036, 1.150, z - .021]], .0012, { n: 2, t: dk }); } k.box('polymer', x, 1.272, z + .004, .060, .028, .022, { t: 0x1b1c1e, b: .003 }); }
    k.box('polymer', .118, 1.345, zf - .046, .046, .088, .030, { t: 0x1d1e20, b: .005 }); k.cyl('rubber', .130, 1.440, zf - .046, .0042, .12, { t: 0x151515 }); k.cyl('polymer', .108, 1.396, zf - .046, .0065, .014, { t: dk }); k.box('fabric', .118, 1.318, zf - .044, .056, .058, .042, { t: pk, b: .007 }); // radio
    k.tube('rubber', [[.105, 1.39, zf - .04], [.075, 1.42, zf - .042], [.030, 1.408, zf - .040], [.012, 1.375, zf - .044]], .0036, { t: 0x141414, n: 14 }); k.box('polymer', .006, 1.350, zf - .046, .034, .046, .018, { t: 0x1b1c1e, b: .005 }); k.box('polymer', -.114, 1.330, zf - .042, .030, .070, .024, { t: 0x2a2d30, b: .004 }); k.cyl('steel', -.114, 1.369, zf - .042, .008, .010, {}); // PTT + strobe
    if (h) { for (const s of [-1, 1]) { k.box('shell', s * (.235 + B), 1.435, .012, .090, .115, .165, { t: 0xffffff, b: .030, rz: s * -.55 }); } k.box('shell', 0, 1.495, .02, .235, .070, .190, { t: 0xffffff, b: .028 }); k.box('fabric', 0, 1.02, zf - .012, .220, .190, .032, { t: vk, b: .012 }); }
    A.kit(k, (x, y) => (h && y > 1.36 && Math.abs(x) > .17 ? [[BI[x > 0 ? 'armR' : 'armL'], .55], [BI.chest, .45]] : y < 1.12 ? [[BI.hips, .6], [BI.spine, .4]] : [[BI.chest, 1]]));
    k = K(); for (const s of [-1, 1]) { const pts = [[s * .088, 1.415, zf - .008], [s * .100, 1.500, -.052], [s * .106, 1.528, .018], [s * .100, 1.500, .088], [s * .092, 1.415, zb - .004]]; k.tube('fabric', pts, .020, { n: 16, t: vk, seg: 8 }); if (hi) for (let i = 0; i < 4; i++) k.box('fabric', s * (.096 + i * .003), 1.462 + i * .014, -.088 + i * .016, .046, .006, .010, { t: dk, rx: -.8, b: .001 }); } A.kit(k, (x, y, z) => weights(x, Math.min(y, 1.46), z, [BI.chest, BI.clavR, BI.clavL]));
  }
  let k = K(); { // belt, pouches, holster
    const ry = .168 + B * .6, pts = []; for (let i = 0; i <= 22; i++) { const a = i / 22 * 6.2832; pts.push([Math.sin(a) * (ry + .002), 1.005 + (Math.abs(Math.sin(a)) > .7 ? .006 : 0), .018 - Math.cos(a) * (.131 + B * .5)]); } k.tube('fabric', pts, .0175, { n: 44, t: dk, seg: 8 }); k.box('gunmetal', 0, 1.005, -.128 - B * .5, .050, .036, .014, { t: 0x2a2c2e, b: .003 });
    k.box('fabric', -.150 - B * .5, .985, -.045, .042, .090, .078, { t: pk, b: .010, ry: .5 }); k.box('fabric', -.170 - B * .5, .980, .055, .050, .105, .085, { t: pk, b: .012 }); k.box('fabric', -.170 - B * .5, 1.020, .055, .054, .036, .089, { t: pk, b: .012 }); k.box('fabric', .060, .985, .158 + B * .5, .120, .095, .052, { t: pk, b: .014 }); k.box('fabric', -.075, .985, .154 + B * .5, .075, .100, .050, { t: pk, b: .014 }); A.kit(k, 'hips');
    k = K(); k.box('polymer', .184 + B * .4, .850, .006, .030, .150, .062, { t: 0x1c1d1f, b: .008 }); k.box('gunmetal', .186 + B * .4, .950, .020, .026, .070, .110, { t: 0x26282b, b: .005, rx: .12 }); k.box('polymer', .186 + B * .4, .955, .060, .028, .100, .036, { t: 0x1b1c1e, b: .006, rx: .3 }); for (const y of [.80, .89]) { const p = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * 6.2832; p.push([.098 + Math.sin(a) * (.092 + B * .3), y, .010 - Math.cos(a) * (.092 + B * .3)]); } k.tube('fabric', p, .009, { n: 28, t: dk, seg: 6 }); } A.kit(k, 'legR');
  }
  if (o.knee !== 0) for (const [L, s] of [['R', 1], ['L', -1]]) { k = K(); k.at(s * .109, .500, -.066 - B * .2, -.05, 0, 0); k.lathe('polymer', 0, 0, .008, [[.058, .014], [.055, -.004], [.040, -.016], [.018, -.0215], [0, -.022]], { seg: hi ? 20 : 10, t: o.kneeC ?? dk }); for (const q of [-.018, 0, .018]) k.box('polymer', 0, q, -.014, .052, .006, .010, { t: o.kneeC ?? dk, b: .002 }); k.end(); for (const y of [.455, .548]) { const p = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * 6.2832; p.push([s * .109 + Math.sin(a) * (.066 + B * .25), y, -.002 - Math.cos(a) * (.066 + B * .25)]); } k.tube('fabric', p, .007, { n: 20, t: dk, seg: 5 }); } A.kit(k, (x, y) => [[BI['shin' + L], y < .5 ? .75 : .5], [BI['leg' + L], y < .5 ? .25 : .5]]); }
  if (o.pack) { k = K(); k.box('fabric', 0, 1.275, zb + .095, .250, .330, .130, { t: pk, b: .035 }); k.box('fabric', 0, 1.200, zb + .170, .200, .160, .050, { t: pk, b: .020 }); k.box('fabric', 0, 1.440, zb + .080, .240, .050, .120, { t: pk, b: .020 }); for (const s of [-1, 1]) k.box('fabric', s * .140, 1.22, zb + .09, .050, .180, .09, { t: pk, b: .018 }); web(k, 0, 1.36, zb + .162, .20, .08, 3); k.cyl('rubber', -.10, 1.60, zb + .06, .005, .30, { t: 0x161616 }); k.cyl('fabric', 0, 1.085, zb + .10, .050, .26, { ax: 'x', t: pk, seg: 14 }); A.kit(k, 'chest'); }
}
function headgear(A, o, hi) { // all rigid to the head bone, in head space
  const k = new Kit(); k.wear = 1.35; const sg = hi ? 36 : 18, dk = 0x1c1d20, hc = 0xffffff; k.at(0, HY, HZ); const hm = o.helmet;
  if (hm === 'high' || hm === 'heavy') { // high-cut shell from a sculpted bowl
    const R = [.0985, .1090, .1230], n = sg, m = hi ? 18 : 9, P = [], N = [], C = [], I = [], rim = (a) => { const f = Math.cos(a), s = Math.abs(Math.sin(a)); return hm === 'heavy' ? -.055 + .080 * smooth(.3, .9, f) : lerp(.016, .034, smooth(-.2, .7, s)) + .016 * smooth(.6, 1, f) - .046 * smooth(.35, 1, -f); };
    for (const [ins, sgn] of [[0, 1], [.010, -1]]) { const b = P.length / 3; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = i / n * 6.28318, yr = rim(a), t = j / m, y = lerp(yr, .031 + R[1], 1 - (1 - t) ** 1.0) , ph = Math.acos(clamp((y - .031) / R[1], -1, 1)) * (t === 1 ? 0 : 1), rr = Math.sin(Math.max(ph, 0)); const x = Math.sin(a) * rr * (R[0] - ins), z = .016 - Math.cos(a) * rr * (R[2] - ins), yy = y - (ins * t); P.push(x, yy, z); const nn = new THREE.Vector3(x / R[0] ** 2, (yy - .031) / R[1] ** 2, (z - .016) / R[2] ** 2).normalize().multiplyScalar(sgn); N.push(nn.x, nn.y, nn.z); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = b + j * (n + 1) + i, a = [q, q + 1, q + n + 2, q, q + n + 2, q + n + 1]; if (sgn < 0) a.reverse(); I.push(...a.reverse()); } } k.raw('shell', P, N, null, undefined, null, null, I);
    const edge = []; for (let i = 0; i <= n; i++) { const a = i / n * 6.28318, y = rim(a), rr = Math.sin(Math.acos(clamp((y - .031) / R[1], -1, 1))); edge.push([Math.sin(a) * rr * (R[0] - .004), y, .016 - Math.cos(a) * rr * (R[2] - .004)]); } k.tube('rubber', edge, .0052, { n: n * 2, t: dk, seg: 6 });
    for (const s of [-1, 1]) { k.box('polymer', s * .0985, .050, .020, .010, .020, .110, { t: dk, b: .004, rz: s * .22 }); k.box('polymer', s * .101, .050, .020, .010, .008, .100, { t: 0x2c2e32, b: .002, rz: s * .22 }); k.tube('fabric', [[s * .080, .024, -.045], [s * .076, -.050, -.030], [s * .046, -.098, -.038], [s * .012, -.1185, -.058]], .0055, { n: 18, t: 0x3a3a34, seg: 6 }); k.tube('fabric', [[s * .078, .010, .070], [s * .078, -.055, .000]], .005, { n: 6, t: 0x3a3a34 }); k.box('fabric', s * .055, .122, .02, .022, .004, .07, { t: 0x4c4a40, rz: s * -.55, b: .001 }); } k.box('leather', 0, -.119, -.060, .040, .010, .026, { t: dk, b: .004 });
    k.box('gunmetal', 0, .084, -.104, .040, .044, .012, { t: dk, b: .003, rx: .32 }); k.box('gunmetal', 0, .086, -.112, .020, .026, .010, { t: 0x2a2c30, b: .002, rx: .32 }); k.box('fabric', 0, .058, .140, .070, .040, .014, { t: 0x4a483c, b: .005, rx: -.2 }); k.box('polymer', 0, .128, .085, .034, .016, .026, { t: 0x2a2c30, b: .004, rx: -.55 });
    if (o.nvg) { k.at(0, .108, -.140, -1.15 + (o.nvgDown ? 1.15 : 0), 0, 0); k.box('gunmetal', 0, 0, .006, .034, .022, .044, { t: dk, b: .004 }); for (const s of [-1, 1]) { k.lathe('polymer', s * .032, -.012, 0, [[0, .038], [.0145, .038], [.0165, .030], [.0165, -.012], [.0205, -.022], [.0205, -.048], [.018, -.050]], { t: dk, seg: hi ? 22 : 12 }); k.cyl('lens', s * .032, -.012, -.046, .0165, .002, { ax: 'z', t: 0x183024, seg: hi ? 20 : 10 }); } k.end(); }
  } else if (hm === 'cap') { const P = [], n = sg; k.at(0, .034, .012); k.lathe('fabric', 0, 0, 0, [[.0815, -.010], [.0830, .012], [.077, .040], [.056, .062], [.022, .071], [0, .072]], { ax: 'y', seg: sg, t: o.capC ?? 0x4a4634 }); k.end(); k.side('fabric', [[-.150, .022], [-.120, .032], [-.070, .040], [-.070, .035], [-.120, .027], [-.150, .018]], .100, { t: o.capC ?? 0x4a4634, b: .002 }); }
  if (o.headset) for (const s of [-1, 1]) { k.at(s * .086, -.004, .010, 0, s * .06, 0); k.lathe('polymer', 0, 0, 0, [[.0300, -.014], [.0350, -.010], [.0350, .010], [.0290, .018], [0, .020]].map(([r, a]) => [r, a * s])[s > 0 ? 'slice' : 'reverse'](), { ax: 'x', seg: hi ? 24 : 12, t: 0x3c3d36 }); k.tor('rubber', -s * .010, 0, 0, .0285, .0078, { ry: Math.PI / 2, seg: hi ? 24 : 12, t: 0x141414 }); k.box('polymer', s * .021, .004, 0, .006, .022, .020, { t: 0x24251f, b: .003 }); k.end(); if (s < 0) { k.tube('rubber', [[-.093, -.022, -.004], [-.086, -.060, -.052], [-.048, -.075, -.086], [-.024, -.073, -.094]], .0024, { n: 18, t: 0x141414 }); k.box('rubber', -.021, -.073, -.095, .018, .012, .011, { t: 0x141414, b: .004 }); } if (!hm || hm === 'none' || hm === 'cap') k.tube('polymer', [[s * .090, .024, .01], [s * .078, .094, .012], [0, .134, .014]], .0055, { n: 14, t: 0x26271f }); }
  if (o.goggles) { k.box('rubber', 0, .004, -.090, .152, .060, .030, { t: dk, b: .014 }); k.box('lens', 0, .005, -.103, .134, .046, .014, { t: o.goggleC ?? 0x2a1a10, b: .010 }); for (const s of [-1, 1]) k.box('rubber', s * .080, .004, -.056, .012, .036, .060, { t: dk, b: .004, ry: s * -.28 }); for (const s of [-1, 1]) k.tube('fabric', [[s * .080, .004, -.030], [s * .090, .012, .030], [s * .066, .018, .105]], .009, { n: 10, t: 0x202022 }); }
  if (o.glasses) { for (const s of [-1, 1]) { k.at(s * .034, -.002, -.0925, .06, s * -.22, 0); k.box('lens', 0, 0, 0, .062, .038, .0022, { t: o.glassC ?? 0x2a2620, b: .0008 }); k.box('polymer', 0, .019, 0, .064, .0045, .005, { t: dk, b: .001 }); k.end(); k.tube('polymer', [[s * .066, .014, -.080], [s * .078, .010, -.040], [s * .080, .004, .006]], .0024, { n: 8, t: dk }); } k.box('polymer', 0, .000, -.1010, .012, .010, .005, { t: dk, b: .002 }); }
  if (o.gas) { k.at(0, 0, 0); k.sph('rubber', 0, -.040, -.060, .060, { t: 0x1c1d1f, seg: hi ? 26 : 14 }); for (const s of [-1, 1]) { k.lathe('rubber', s * .034, .004, -.080, [[.030, .02], [.030, -.004], [.0245, -.012]], { t: dk, seg: hi ? 24 : 12 }); k.cyl('lens', s * .034, .004, -.0895, .0245, .003, { ax: 'z', t: 0xff7a20, seg: hi ? 24 : 12 }); k.at(s * .054, -.066, -.090, .25, s * -.75, 0); k.lathe('polymer', 0, 0, 0, [[.022, .02], [.031, .012], [.031, -.020], [.028, -.024], [0, -.024]], { t: 0x2c2d2a, seg: hi ? 24 : 12 }); for (const r of [.010, .018]) k.tor('polymer', 0, 0, -.024, r, .0014, { t: dk }); k.end(); } k.cyl('polymer', 0, -.062, -.112, .018, .022, { ax: 'z', t: 0x2a2b2c }); for (const s of [-1, 1]) k.tube('rubber', [[s * .055, .03, -.06], [s * .084, .035, .0], [s * .05, .04, .10]], .006, { n: 10, t: dk }); k.end(); }
  k.end(); A.kit(k, 'head');
  if (o.scarf) { const c = lin(o.scarfC ?? 0x6a5f48), f = (x, y, z) => { const w = -(z - .012), ax = Math.abs(x); let d = 9; for (const [yy, r, t] of [[1.500, .084, .030], [1.530, .078, .027], [1.556, .073, .022]]) { const q = Math.hypot(x * .92, w * 1.0) - r - (w > 0 ? .008 : 0); d = smin(d, Math.hypot(q, y - yy + w * .10) - t, .016); } d = smin(d, ell(x, y, w, .012, 1.440, .096, .086, .070, .030), .03); return d - .009 * (ridge(x * 14 + w * 6, y * 30 + Math.atan2(x, w) * 1.4, w * 14) - .45); }; A.sculpt(f, [-.15, 1.36, -.16], [.15, 1.62, .14], hi ? .0058 : .014, () => [c, [.95, 0, 1.6, 0]], (x, y) => (y > 1.53 ? [[BI.neck, .7], [BI.chest, .3]] : [[BI.chest, .75], [BI.neck, .25]])); }
}
function face(A, o, hi) {
  const sk = lin(SKIN[o.skin] || o.skin || SKIN.warm), hair = lin(o.hairC ?? 0x2a1d14), cov = o.cover, cc = lin(o.coverC ?? 0x1c1c1e), f = headSDF(o), red = [sk[0] * 1.02, sk[1] * .72, sk[2] * .68];
  const paint = (x, y, z) => { f(x, y, z); const ax = Math.abs(x), h = y - HY, w = HZ - z; if (cov && X.c) return [cc, [.95, 0, 1.4, 0]]; if (o.hair && X.h) return [mul(hair, .55 + .9 * ridge(x * 90, h * 24, w * 90)), [.62, 0, .3, 0]];
    let c = sk; const g = (cx, cy, r) => Math.exp(-((ax - cx) ** 2 + (h - cy) ** 2) / (r * r)); if (w > 0) { c = mix(c, red, clamp(.55 * g(.046, -.032, .022) + .6 * g(0, -.036, .016) + .35 * g(0, -.1, .02))); c = mix(c, mul(red, .62), .5 * g(.0315, -.012, .012)); const lip = clamp(1 - (Math.abs(h + .0672) - .0055 + ax * .13) / .0025) * (ax < .025 && w > .068 ? 1 : 0); c = mix(c, o.fem ? [sk[0] * .72, sk[1] * .36, sk[2] * .36] : [sk[0] * .80, sk[1] * .50, sk[2] * .48], lip * .8); if (Math.abs(h + .0667) < .0011 && ax < .022 && w > .07) c = mul(c, .35); const el = Math.hypot((ax - .0318) / .0145, (h - .0005) / .0058); if (el < 1.12 && w > .06) c = mix(c, mul(sk, .28), .75 * (h > 0 ? 1 : .55)); }
    if (o.stubble) { const m = smooth(-.030, -.055, h - Math.max(0, .05 - w) * .4) * smooth(-.145, -.115, h) * (w > -.018 ? 1 : 0) * (ax < .012 && h > -.058 && h < -.044 ? .4 : 1), l2 = Math.abs(h + .0672) < .009 && ax < .024 && w > .06 ? .15 : 1; c = mix(c, mul(hair, 1.0), o.stubble * m * l2 * .42); } if (!o.hair && h > .045) c = mix(c, hair, .55 * smooth(.045, .07, h - Math.max(0, w) * .3)); c = mul(c, .93 + .14 * noise3(x * 60, h * 60, w * 60)); return [c, [.46 + .10 * noise3(x * 30, h * 30, 2), 0, -1, -1]]; };
  const cell = hi ? .0025 : cov ? .0085 : .0058; const jawW = (x, y, z) => { const h = y - HY, w = HZ - z; if (h < -.115) { const t = smooth(-.19, -.115, h); return [[BI.head, t], [BI.neck, 1 - t]]; } const j = clamp(smooth(-.0665, -.074, h) * smooth(.0, .035, w)); return j > 0 ? [[BI.jaw, j], [BI.head, 1 - j]] : [[BI.head, 1]]; };
  A.sculpt(f, [-.10, 1.50, HZ - .125], [.10, HY + (o.hair === 'bun' ? .14 : .135), HZ + (o.hair === 'bun' ? .175 : .135)], cell, paint, jawW, hi ? 2 : 1);
  // eyes: rings aligned to the pupil so the iris edge is crisp
  const iris = lin(o.eye ?? 0x4a6a74), rg = [0, .10, .165, .17, .25, .31, .385, .415, .47, .7, 1.0, 1.5, 2.1], n = hi ? 32 : 12; for (const s of [-1, 1]) { const b = A.p.length / 3, r = .0121, c = [s * .0315, HY, HZ - .0665]; for (const t of rg) for (let i = 0; i <= n; i++) { const a = i / n * 6.28318, st = Math.sin(t), nx = Math.cos(a) * st, ny = Math.sin(a) * st, nz = -Math.cos(t), rr = r + (t < .45 ? .0006 * (1 - (t / .45) ** 2) : 0); const q = noise3(Math.cos(a) * 9 + s, Math.sin(a) * 9, t * 3); const col = t < .168 ? [.004, .004, .004] : t < .39 ? mul(iris, .45 + 1.1 * q * (1 - Math.abs(t - .3) * 1.8)) : t < .43 ? mul(iris, .12) : mix([.74, .70, .66], [.62, .30, .26], smooth(.55, 1.5, t) * .55); A.vert(c[0] + nx * rr, c[1] + ny * rr, c[2] + nz * rr, nx, ny, nz, col, [.06, 0, 0, -.3], [[BI.head, 1]]); } for (let j = 0; j < rg.length - 1; j++) for (let i = 0; i < n; i++) { const q = b + j * (n + 1) + i; A.x.push(q, q + 1, q + n + 2, q, q + n + 2, q + n + 1); } }
  A.eyeRange = [A.p.length / 3 - rg.length * (n + 1) * 2, A.p.length / 3];
  // upper lids that close when the character blinks (morphed in the shader)
  for (const s of [-1, 1]) { const b = A.p.length / 3, c = [s * .0315, HY, HZ - .0665], r = .01335, M = 6, n2 = hi ? 18 : 8; for (let j = 0; j <= M; j++) for (let i = 0; i <= n2; i++) { const a = lerp(-1.35, 1.35, i / n2), e = lerp(1.35, .36, j / M) , ce = Math.cos(e), nx = Math.sin(a) * ce, ny = Math.sin(e), nz = -Math.cos(a) * ce; A.vert(c[0] + nx * r, c[1] + ny * r, c[2] + nz * r, nx, ny, nz, j === M ? mul(hair, .4) : mul(sk, .8), [.45, 0, -1, -2], [[BI.head, 1]]); } for (let j = 0; j < M; j++) for (let i = 0; i < n2; i++) { const q = b + j * (n2 + 1) + i; A.x.push(q, q + 1, q + n2 + 2, q, q + n2 + 2, q + n2 + 1); } }
}
function sculptHands(A, o, cell, sides = ['R', 'L']) { const gl = o.glove !== 0, gc = lin(o.gloveC ?? 0x2a2926), gp = lin(o.gloveP ?? 0x1a1a1b), sk = lin(SKIN[o.skin] || SKIN.warm); for (const L of sides) { const s = T(L), f = handSDF(s, gl), w = J['hand' + L], F = HF[L]; A.sculpt(f, [Math.min(w[0], w[0] + F.d[0] * .19) - .055, w[1] - .20, w[2] - .10], [Math.max(w[0], w[0] + F.d[0] * .19) + .055, w[1] + .058, w[2] + .062], cell, (x, y, z) => { const [a, b, c] = f.at(x, y, z); if (!gl) return [mul(sk, .85 + .2 * noise3(x * 70, y * 70, z * 70)), [.55, 0, -1, -1]]; const kn = c < -.011 && a > .024 && a < .105; return kn ? [gp, [.5, 0, .1, 0]] : c > .006 ? [mul(gc, .8), [.65, 0, -1, 0]] : [gc, [.92, 0, 1, 0]]; }, handW(L, f.at)); } }
const armFn = (body) => (x, y, z) => Math.max(body(x, y, z), .20 - Math.abs(x));

function build(o, q) { // q: 0 squad member, 1 hero, 2 first-person arms
  const A = new Acc(), hi = q === 1, B = o.bulk || 0, body = bodySDF(o), cloth = [1, 1, 1], pant = o.pants ? lin(o.pants) : null, top = o.shirt ? lin(o.shirt) : null; let k;
  const pc = (x, y, z) => { const leg = y < .98 && Math.abs(x) < .26; const c = leg ? pant : top; return c ? [c, [.92, 0, 1, 0]] : [cloth, [.92, 0, 1, 1]]; };
  if (q === 2) { for (const s of [1, -1]) A.sculpt(armFn(body), s > 0 ? [.18, .98, -.12] : [-.58, .98, -.12], s > 0 ? [.58, 1.46, .14] : [-.18, 1.46, .14], .0052, pc, weights); sculptHands(A, o, .0022); k = new Kit(); { const F = HF.L, p = F.p(-.052, 0, -.040); k.at(...p, 0, 0, 0); k.b = new Map(); } watch(A); return A; }
  A.sculpt(body, [-.58, .16, -.24], [.58, 1.62, .24], hi ? .0086 : .0200, pc, weights); sculptHands(A, o, hi ? .0033 : .0088);
  const bc = lin(o.bootC ?? 0x3a2e22); for (const L of ['R', 'L']) { const s = T(L); A.sculpt(bootSDF(s), [s * .114 - .07, -.006, -.21], [s * .114 + .07, .26, .10], hi ? .0050 : .0130, (x, y) => (y < .026 ? [[.012, .012, .012], [.85, 0, .1, 0]] : [mul(bc, y > .16 ? .8 : 1), y > .13 ? [.9, 0, .8, 0] : [.62, 0, -.9, 0]]), (x, y, z) => weights(x, y, z, [BI['shin' + L], BI['foot' + L], BI['toe' + L]])); }
  face(A, o, hi); if (!o.civ) gear(A, o, hi); headgear(A, o, hi); watch(A); return A;
}
function watch(A) { const F = HF.L, k = new Kit(), m = new THREE.Matrix4().makeBasis(new THREE.Vector3(...F.t), new THREE.Vector3(...F.n).negate(), new THREE.Vector3(...F.t).cross(new THREE.Vector3(...F.n).negate())); k.m.copy(m).setPosition(...F.p(-.040, 0, -.0335)); k.box('polymer', 0, .001, 0, .040, .012, .044, { t: 0x17181a, b: .004 }); k.box('lens', 0, .0075, 0, .031, .002, .034, { t: 0x0a1418, b: .001 }); for (const [x, w] of [[-.006, .006], [.002, .006], [.010, .004]]) k.box('glow', x, .0088, -.004, w, .0006, .010, { t: 0x3cff9a, b: 0 }); k.m.identity(); const p = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * 6.2832; p.push(F.p(-.040, Math.cos(a) * .0365, Math.sin(a) * .0325)); } k.tube('rubber', p, .0050, { n: 24, t: 0x1c1d1f, seg: 6 }); A.kit(k, 'foreL'); }

const cache = new Map(); let TX = null; export let bindInv = null;
export function humanGeometry(o, q) {
  const key = q + JSON.stringify(o); if (cache.has(key)) return cache.get(key);
  const A = build(o, q), g = new THREE.BufferGeometry(), n = A.p.length / 3; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(A.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(A.n), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(A.c), 3)); g.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(A.m), 4)); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(A.si), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(A.sw), 4)); g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(A.x) : new Uint16Array(A.x), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 2.2); cache.set(key, g); return g;
}

export function humanMat(o, uni, renderer) {
  TX ||= { fab: texSet(renderer, 'fabric', 512), pore: texSet(renderer, 'leather', 512) };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }), cam = (CAMO[o.camo] || CAMO.ember).map((c) => new THREE.Color(c)), u = m.userData.u = { uAmb: uni, uCam: { value: cam }, uFab: { value: TX.fab.map }, uFabN: { value: TX.fab.normalMap }, uPoreN: { value: TX.pore.normalMap }, uBlink: { value: 0 }, uLook: { value: new THREE.Vector2() }, uHit: { value: 0 }, uCamS: { value: o.camoS || 1 }, uSnowy: { value: 0 }, uDirt: { value: o.dirt ?? .35 }, uHair: { value: new THREE.Vector4(...lin(o.hairC ?? 0x2a1d14), o.stubble || 0) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aM; varying vec4 vM; varying vec3 vB, vBN; varying mat3 vR; uniform float uBlink; uniform vec2 uLook;`).replace('#include <begin_vertex>', `#include <begin_vertex>
vM=aM; vB=position; vBN=normal; mat3 sk=mat3(1.);
#ifdef USE_SKINNING
 sk=mat3(boneMatX*skinWeight.x+boneMatY*skinWeight.y+boneMatZ*skinWeight.z+boneMatW*skinWeight.w);
#endif
vR=normalMatrix*sk;
if(aM.w<-1.5||abs(aM.w+.3)<.05){ vec3 c=vec3(sign(position.x)*.0315,${HY.toFixed(4)},${(HZ - .0665).toFixed(4)}); vec3 q=transformed-c; float a=aM.w<-1.5?-uBlink*(1.-smoothstep(.4,1.4,asin(clamp(q.y/.0134,-1.,1.))))*.95+uLook.y*.5:uLook.y; float cs=cos(a),sn=sin(a); q=vec3(q.x,q.y*cs-q.z*sn,q.y*sn+q.z*cs); if(aM.w>-1.5){ cs=cos(uLook.x); sn=sin(uLook.x); q=vec3(q.x*cs+q.z*sn,q.y,-q.x*sn+q.z*cs);} transformed=c+q; }`).replace('#include <skinbase_vertex>', '#include <skinbase_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vM; varying vec3 vB, vBN; varying mat3 vR; uniform vec4 uAmb; uniform vec3 uCam[4]; uniform sampler2D uFab,uFabN,uPoreN; uniform vec4 uHair; uniform float uHit,uCamS,uSnowy,uDirt; vec3 bN; float gSkin;
float hh(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float nn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec3 triN(sampler2D t,vec3 p,vec3 n,float k){ vec3 w=pow(abs(n),vec3(6.)); w/=w.x+w.y+w.z; vec3 a=texture2D(t,p.zy).xyz*2.-1.,b=texture2D(t,p.xz).xyz*2.-1.,c=texture2D(t,p.xy).xyz*2.-1.; return normalize(n+k*(vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.xy,0.)*w.z)); }
vec3 triC(sampler2D t,vec3 p,vec3 n){ vec3 w=pow(abs(n),vec3(6.)); w/=w.x+w.y+w.z; return texture2D(t,p.zy).rgb*w.x+texture2D(t,p.xz).rgb*w.y+texture2D(t,p.xy).rgb*w.z; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
bN=normalize(vBN); gSkin=vM.w<-.5?1.:0.; float fab=max(vM.z,0.),cm=vM.w>.5&&vM.w<5.?1.:0.;
if(cm>0.){ vec3 q=vB*vec3(9.,13.,9.)*uCamS; q+=(vec3(nn(q*1.7),nn(q*1.7+9.),nn(q*1.7+19.))-.5)*1.3; vec3 c=uCam[0]; float a=nn(q+3.),b=nn(q*1.35+17.),d=nn(q*2.1+31.); c=mix(c,uCam[1],smoothstep(.50,.53,a)); c=mix(c,uCam[2],smoothstep(.60,.62,b)); c=mix(c,uCam[3],smoothstep(.70,.715,d)); diffuseColor.rgb*=c; }
if(fab>.0) { vec3 fc=triC(uFab,vB*8.,bN); diffuseColor.rgb*=mix(vec3(1.),fc*1.55,min(fab,1.)*.85); }
float dt=nn(vB*vec3(5.,3.,5.))*nn(vB*23.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.11,.085,.06),(1.-gSkin)*uDirt*smoothstep(.12,.5,dt)*(1.-smoothstep(.0,1.7,vB.y)*.6));
if(gSkin>.5){ diffuseColor.rgb*=.86+.22*nn(vB*420.)*nn(vB*90.+3.)+.10*nn(vB*38.);
 float ax=abs(vB.x),h=vB.y-${HY.toFixed(4)},w=(${HZ.toFixed(4)})-vB.z;
 if(vB.y>1.52&&vM.w>-1.5&&w>.03){ float by=.0205+(ax-.012)*.13-max(0.,ax-.040)*.62, th=.0040-max(0.,ax-.034)*.10; float hr=smoothstep(.2,.7,nn(vec3(ax*1500.+h*900.,h*260.-ax*160.,3.))); float b=(1.-smoothstep(th*.45,th,abs(h-by)))*smoothstep(.008,.013,ax)*(1.-smoothstep(.046,.056,ax)); diffuseColor.rgb=mix(diffuseColor.rgb,uHair.rgb*.7,clamp(b*(.55+hr*.6),0.,.95));
  float st=uHair.w*smoothstep(-.036,-.058,h-max(0.,.05-w)*.4)*smoothstep(-.150,-.118,h); if(abs(h+.0672)<.0085&&ax<.022) st*=.12; st*=smoothstep(.25,.85,nn(vec3(vB.x*760.,vB.y*520.,vB.z*760.))*.7+nn(vB*1700.)*.3); diffuseColor.rgb=mix(diffuseColor.rgb,uHair.rgb*.8,st*.62); } }
if(uSnowy>0.) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.84,.9),uSnowy*smoothstep(.55,.9,bN.y+nn(vB*40.)*.35));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vM.x; if(gSkin>.5) roughnessFactor+=.12*(nn(vB*260.)-.5);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vM.y;')
      .replace('#include <normal_fragment_maps>', `{ vec3 q=bN; if(vM.z>.05) q=triN(uFabN,vB*8.,bN,.62*min(vM.z,1.3)); else if(vM.z<-.05) q=triN(uPoreN,vB*(gSkin>.5?17.:7.),bN,gSkin>.5?.10:.5); normal=normalize(vR*q)*(gl_FrontFacing?1.:-1.); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(vM.w>5.) totalEmissiveRadiance+=vColor*2.2; totalEmissiveRadiance+=vec3(1.,.12,.05)*uHit*.35;')
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
irradiance=irradiance*uAmb.w+uAmb.rgb; iblIrradiance=iblIrradiance*uAmb.w; radiance=radiance*mix(.15,1.,uAmb.w)+uAmb.rgb*.10;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
if(gSkin>.5){
#if NUM_DIR_LIGHTS>0
 float nl=dot(normal,directionalLights[0].direction); reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*vec3(.55,.13,.06)*exp(-pow((nl-.02)*4.2,2.))*.13*uAmb.w;
#endif
 reflectedLight.indirectDiffuse*=vec3(1.10,.98,.95); }`);
  };
  m.customProgramCacheKey = () => 'human'; return m;
}

// ------------------------------------------------------------- wardrobe
export const PEOPLE = {
  hero: { name: 'Ember One', camo: 'ember', skin: 'warm', stubble: .75, hairC: 0x2b1d13, eye: 0x4f7480, helmet: 'high', headset: 1, nvg: 1, scarf: 1, vest: 0x6a614a, pouch: 0x5c553f, vestType: 'plate', patch: 0xd8602a, gloveC: 0x3a362c },
  vega: { name: 'Vega', camo: 'ember', fem: 1, skin: 'tan', hair: 'bun', hairC: 0x17110d, eye: 0x3a2616, helmet: 'none', headset: 1, vest: 0x4c4a3a, pouch: 0x44422f, vestType: 'plate', patch: 0xd8602a, scarfC: 0x54503e },
  okafor: { name: 'Okafor', camo: 'ember', skin: 'deep', stubble: .5, hairC: 0x0c0908, eye: 0x24140c, helmet: 'high', headset: 1, glasses: 1, glassC: 0xa06a20, vest: 0x5c553f, vestType: 'plate', pack: 1, bulk: .014, jaw: 1.12, patch: 0xd8602a },
  sparrow: { name: 'Sparrow', camo: 'ash', shirt: 0x3d443c, pants: 0x3d443c, skin: 'pale', helmet: 'heavy', headset: 1, goggles: 1, goggleC: 0x141a20, vest: 0x35382f, vestType: 'plate', knee: 0, stubble: .2 },
  dez: { name: 'Dez', camo: 'navy', shirt: 0x46525e, pants: 0x3a3630, skin: 'brown', hair: 'short', hairC: 0x120c08, eye: 0x2c1a10, headset: 1, glasses: 1, glassC: 0x6c7074, vest: 0x2c3138, vestType: 'plate', knee: 0, nose: 1.02 },
  rifle: { name: 'Cinder rifleman', camo: 'cinder', cover: 1, helmet: 'high', headset: 1, goggles: 1, goggleC: 0xff6a18, vest: 0x232326, pouch: 0x1e1e21, dark: 0x111113, patch: 0xc8421c, gloveC: 0x1c1c1d, bootC: 0x17161a, skin: 'pale' },
  rusher: { name: 'Cinder breacher', camo: 'cinder', shirt: 0x33302c, cover: 1, gas: 1, coverC: 0x1a1a1c, helmet: 'none', vest: 0x3a2a20, pouch: 0x2e231c, dark: 0x111113, patch: 0xc8421c, gloveC: 0x1c1c1d, bootC: 0x17161a, bulk: -.004 },
  gunner: { name: 'Cinder gunner', camo: 'ash', cover: 1, helmet: 'heavy', gas: 1, vest: 0x2a2826, vestType: 'heavy', bulk: .028, pack: 1, dark: 0x111113, patch: 0xc8421c, gloveC: 0x1c1c1d, bootC: 0x17161a },
  sniper: { name: 'Cinder marksman', camo: 'cinder', cover: 1, coverC: 0x2c2a26, helmet: 'cap', capC: 0x232224, scarf: 1, scarfC: 0x302c27, headset: 1, vest: 0x2a2826, pouch: 0x232226, dark: 0x111113, patch: 0xc8421c, bootC: 0x17161a, skin: 'tan' },
  snowman: { name: 'Cinder mountain trooper', camo: 'snow', cover: 1, coverC: 0xb8bcc0, helmet: 'high', goggles: 1, goggleC: 0xff8a28, vest: 0x5a5e62, pouch: 0x50545a, dark: 0x202226, patch: 0xc8421c, bootC: 0x2a2a2e },
  voss: { name: 'Marek Voss', camo: 'cinder', skin: 'pale', stubble: .9, hairC: 0x8a8680, hair: 'short', eye: 0x8a98a0, jaw: 1.14, helmet: 'none', headset: 1, vest: 0x1c1a1a, vestType: 'heavy', bulk: .024, patch: 0xff4a18, dark: 0x101012, scarf: 1, scarfC: 0x7a1c12, gloveC: 0x141414, bootC: 0x111113 },
  civA: { name: 'Civilian', shirt: 0x6a3a34, pants: 0x2c3648, skin: 'warm', hair: 'short', hairC: 0x3a2414, vestType: 'none', knee: 0, glove: 0, civ: 1 },
  civB: { name: 'Civilian', fem: 1, shirt: 0x3f6a62, pants: 0x3a3632, skin: 'brown', hair: 'long', hairC: 0x130d0a, vestType: 'none', knee: 0, glove: 0, civ: 1 },
};
