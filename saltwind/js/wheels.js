// Wheels, tyres and brakes.  makeWheel(id, front, lod, left) builds one corner; everything is generated once per id+axle+lod and shared.
// Origin at the wheel centre, axle along z, outer face towards +z.  Geometry is cached, so four wheels of many cars cost four small groups.
import * as THREE from 'three';
import { HARD } from './hard.js';
import { mat, carMat } from './mats.js';
const TAU = Math.PI * 2, { sin, cos, abs, min, max, sqrt, hypot, PI, atan2, round, ceil } = Math;
const lerp = (a, b, t) => a + (b - a) * t, sat = (x) => min(1, max(0, x)), smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const WHITE = [1, 1, 1], g3 = (v) => [v, v, v], SATIN = [1.9, 1.9, 1.95], GUN = [2.6, 2.6, 2.75];                       // vertex tints that lift the shared black and gunmetal finishes

/** Growable mesh.  Triangles are wound to agree with their vertex normals, so callers never think about winding. */
class Build {
  constructor() { this.p = []; this.n = []; this.t = []; this.c = []; this.a = []; this.i = []; }
  v(x, y, z, nx, ny, nz, ao = 1, c = WHITE, u = 0, w = 0) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.t.push(u, w); this.c.push(c[0], c[1], c[2]); this.a.push(ao); return this.a.length - 1; }
  tri(a, b, c) {
    const p = this.p, n = this.n, A = a * 3, B = b * 3, C = c * 3, ux = p[B] - p[A], uy = p[B + 1] - p[A + 1], uz = p[B + 2] - p[A + 2], vx = p[C] - p[A], vy = p[C + 1] - p[A + 1], vz = p[C + 2] - p[A + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (x * x + y * y + z * z < 1e-17) return;
    if (x * (n[A] + n[B] + n[C]) + y * (n[A + 1] + n[B + 1] + n[C + 1]) + z * (n[A + 2] + n[B + 2] + n[C + 2]) < 0) this.i.push(a, c, b); else this.i.push(a, b, c);
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(b, d, c); }                                                                    // a b over c d
  /** n copies of another mesh turned about z */
  rep(s, n = 1, phase = 0) {
    for (let k = 0; k < n; k++) {
      const C = cos(phase + k * TAU / n), S = sin(phase + k * TAU / n), o = this.a.length, { p, n: m, t, c, a, i } = s;
      for (let q = 0, e = a.length; q < e; q++) { const j = q * 3; this.p.push(p[j] * C - p[j + 1] * S, p[j] * S + p[j + 1] * C, p[j + 2]); this.n.push(m[j] * C - m[j + 1] * S, m[j] * S + m[j + 1] * C, m[j + 2]); this.t.push(t[q * 2], t[q * 2 + 1]); this.c.push(c[j], c[j + 1], c[j + 2]); this.a.push(a[q]); }
      for (let q = 0; q < i.length; q++) this.i.push(i[q] + o);
    }
    return this;
  }
  get tris() { return this.i.length / 3; }
  geo() { const g = new THREE.BufferGeometry(), f = (k, a, n) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n)); f('position', this.p, 3); f('normal', this.n, 3); f('uv', this.t, 2); f('color', this.c, 3); f('ao', this.a, 1); g.setIndex(new THREE.BufferAttribute(this.a.length > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); g.computeBoundingSphere(); return g; }
}

/** Surface of revolution about z.  prof [[r, z, ao, colour]...]; the solid lies to the left when walking outwards-in, i.e. falling r faces +z and falling z faces the axle.  Corners sharper than `crease` stay crisp. */
function lathe(b, prof, seg, { a0 = 0, a1 = TAU, crease = .55, col = WHITE, x = 0, y = 0, uv = 8 } = {}) {
  const m = prof.length, sn = []; let len = 0; const L = [0];
  for (let i = 0; i < m - 1; i++) { const dr = prof[i + 1][0] - prof[i][0], dz = prof[i + 1][1] - prof[i][1], l = hypot(dr, dz) || 1e-9; sn.push([dz / l, -dr / l]); L.push(len += l); }
  const row = (i, s) => { let [a, c] = s; const p = prof[i], st = b.a.length; for (let j = 0; j <= seg; j++) { const th = a0 + (a1 - a0) * j / seg, C = cos(th), S = sin(th); b.v(x + p[0] * C, y + p[0] * S, p[1], a * C, a * S, c, p[2] ?? 1, p[3] || col, th / TAU * uv, L[i] * 10); } return st; };
  const avg = (i) => { const p = sn[i - 1], q = sn[i], x_ = p[0] + q[0], y_ = p[1] + q[1], l = hypot(x_, y_) || 1; return [x_ / l, y_ / l]; }, sharp = (i) => i > 0 && i < m - 1 && sn[i - 1][0] * sn[i][0] + sn[i - 1][1] * sn[i][1] < cos(crease);
  let A = row(0, sn[0]);
  for (let i = 0; i < m - 1; i++) { const e = i + 1, h = sharp(e), B = row(e, e === m - 1 || h ? sn[i] : avg(e)); for (let j = 0; j < seg; j++) b.quad(A + j, A + j + 1, B + j, B + j + 1); A = h && e < m - 1 ? row(e, sn[e]) : B; }
}
/** Round bar between two points */
function tube(b, p, q, r0, r1, sides, a0 = 1, a1 = 1, col = WHITE) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = hypot(...d), w = d.map((e) => e / l), h = abs(w[2]) > .8 ? [1, 0, 0] : [0, 0, 1]; let u = [w[1] * h[2] - w[2] * h[1], w[2] * h[0] - w[0] * h[2], w[0] * h[1] - w[1] * h[0]]; const k = hypot(...u); u = u.map((e) => e / k); const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]], o = b.a.length;
  for (let j = 0; j <= sides; j++) { const a = j / sides * TAU, C = cos(a), S = sin(a), n = [0, 1, 2].map((e) => u[e] * C + v[e] * S); b.v(p[0] + n[0] * r0, p[1] + n[1] * r0, p[2] + n[2] * r0, ...n, a0, col); b.v(q[0] + n[0] * r1, q[1] + n[1] * r1, q[2] + n[2] * r1, ...n, a1, col); }
  for (let j = 0; j < sides; j++) b.quad(o + j * 2, o + j * 2 + 1, o + j * 2 + 2, o + j * 2 + 3);
}
/** Flat-sided nut or bar: closed outline scaled through levels [[scale, z, ao]...], capped at the last level */
function prism(b, out, levels, x = 0, y = 0, col = WHITE, cap = true) {
  const n = out.length;
  for (let k = 0; k < levels.length - 1; k++) { const [s, z, a = 1] = levels[k], [t, w, c = 1] = levels[k + 1]; for (let i = 0; i < n; i++) { const p = out[i], q = out[(i + 1) % n], A = [p[0] * s, p[1] * s, z], B = [q[0] * s, q[1] * s, z], C = [p[0] * t, p[1] * t, w], u = [B[0] - A[0], B[1] - A[1], 0], v = [C[0] - A[0], C[1] - A[1], w - z], N = [u[1] * v[2], -u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...N) || 1; N[0] /= l; N[1] /= l; N[2] /= l; const o = b.v(x + A[0], y + A[1], z, ...N, a, col); b.v(x + B[0], y + B[1], z, ...N, a, col); b.v(x + C[0], y + C[1], w, ...N, c, col); b.v(x + q[0] * t, y + q[1] * t, w, ...N, c, col); b.quad(o, o + 1, o + 2, o + 3); } }
  if (cap) { const [s, z, a = 1] = levels[levels.length - 1], o = b.v(x, y, z, 0, 0, 1, a, col); out.forEach((p) => b.v(x + p[0] * s, y + p[1] * s, z, 0, 0, 1, a, col)); for (let i = 0; i < n; i++) b.tri(o, o + 1 + i, o + 1 + (i + 1) % n); }
}
const ngon = (n, r, ph = 0, r2 = r) => Array.from({ length: n }, (_, i) => { const a = ph + i / n * TAU, q = i % 2 ? r2 : r; return [q * cos(a), q * sin(a)]; });

/**
 * The wheel face.  One sector of a disc between ra and rb, pierced by windows, is meshed as strips running from window to window and then repeated.
 * Everything about relief is a function of the true distance to the nearest window edge, so bevels keep their width round every corner, spokes flow into hub and rim with real fillets, and normals are exact.
 *  wins [{c centre angle, r0, r1, h(r) half angle, p0/p1 corner squareness}], z(r) face height, bv/bz bevel width/drop, hard = flat chamfer, feat(r,d,x,y) extra relief,
 *  back(r) bottom of the window walls, E column distances from the edge, mid extra columns, step row spacing, n rows per window
 */
function face(b, o) {
  if (o.lod) o = { ...o, bv: 0, bz: 0, step: 1, back: o.lod > 1 ? null : o.back };
  const { N, ra, rb, wins = [], z, bv = .003, bz = bv * .7, hard = false, feat = () => 0, back, E = [0, bv / 2, bv], mid = 1, step = .012, n = 10, tw = () => 0, rx = [], phase = 0, rings = 2, draft = .001, ao = () => 1, col = () => WHITE, wcol = null, wao = [.75, .42, .16] } = o, P = TAU / N, s = new Build(), dl = .00015;
  const half = wins.map((w) => (r) => { if (r <= w.r0 || r >= w.r1) return 0; const t = (2 * r - w.r0 - w.r1) / (w.r1 - w.r0), p = t < 0 ? w.p0 || 3 : w.p1 || 3; return max(0, w.h(r)) * (1 - abs(t) ** p) ** (1 / p); });
  // rows
  const key = [ra, rb, ...rx], soft = [];
  for (const w of wins) { key.push(w.r0, w.r1); if (!w.plain) for (const q of !bv ? [] : hard ? [bv - dl, bv + dl] : bv ? [bv / 2, bv] : []) key.push(w.r0 - q, w.r1 + q); const k = w.n || n; if (w.arc && (!o.lod || N < 8)) for (const f of [[.03, .15, .45, 1], [.06, .5], [.15]][o.lod || 0]) { const a = PI * f / k; key.push(lerp(w.r0, w.r1, .5 + .5 * cos(a) ** (2 / w.p1))); } for (let i = 1; i < k; i++) { const a = PI * i / k, c = -cos(a), p = c < 0 ? w.p0 || 3 : w.p1 || 3; soft.push(lerp(w.r0, w.r1, .5 + .5 * Math.sign(c) * abs(c) ** (2 / p))); } }
  let R = [...key.map((r) => [r, 1]), ...soft.map((r) => [r, 0])].filter((e) => e[0] >= ra - 1e-9 && e[0] <= rb + 1e-9).sort((a, c) => a[0] - c[0]); const rows = [];
  for (const [r, k] of R) { const l = rows[rows.length - 1]; if (l && r - l[0] < (k && l[1] ? 3e-7 : k || l[1] ? .0005 : .0024)) { if (k && !l[1]) rows[rows.length - 1] = [r, k]; continue; } rows.push([r, k]); }
  const rr = []; rows.forEach(([r], i) => { if (i) { const q = rows[i - 1][0], m = ceil((r - q) / step - .01); for (let k = 1; k < m; k++) rr.push(lerp(q, r, k / m)); } rr.push(r); });
  // window outlines as closed loops
  const loops = wins.map((w, k) => { const L = [], I = rr.filter((r) => r > w.r0 + 1e-6 && r < w.r1 - 1e-6), at = (r, q) => { const a = w.c + tw(r) + q * half[k](r); L.push([r * cos(a), r * sin(a), r]); }; at(w.r0, 0); I.forEach((r) => at(r, 1)); at(w.r1, 0); I.reverse().forEach((r) => at(r, -1)); return L; });
  const segs = []; loops.forEach((L, k) => { if (!wins[k].plain) for (const c of [-P, 0, P]) { const C = cos(c), S = sin(c), Q = L.map((p) => [p[0] * C - p[1] * S, p[0] * S + p[1] * C]); let cx = 0, cy = 0; Q.forEach((p) => { cx += p[0] / Q.length; cy += p[1] / Q.length; }); segs.push({ X: Float64Array.from(Q, (p) => p[0]), Y: Float64Array.from(Q, (p) => p[1]), k, c, cx, cy, rad: max(...Q.map((p) => hypot(p[0] - cx, p[1] - cy))) }); } });
  const dist = (x, y) => { let best = 1; for (const g of segs) { const fx = x - g.cx, fy = y - g.cy, f = sqrt(fx * fx + fy * fy) - g.rad; if (f > 0 && f * f > best) continue; const X = g.X, Y = g.Y, m = X.length; for (let i = 0, j = m - 1; i < m; j = i++) { const ax = X[j], ay = Y[j], ex = X[i] - ax, ey = Y[i] - ay, px = x - ax, py = y - ay; let t = (px * ex + py * ey) / (ex * ex + ey * ey + 1e-18); t = t < 0 ? 0 : t > 1 ? 1 : t; const dx = px - ex * t, dy = py - ey * t, d = dx * dx + dy * dy; if (d < best) best = d; } } return sqrt(best); };
  const inside = (x, y, r) => { const a = atan2(y, x); for (let k = 0; k < wins.length; k++) { const h = half[k](r); if (h > 0 && !wins[k].plain) { let e = a - wins[k].c - tw(r); e -= round(e / P) * P; if (abs(e) < h) return true; } } return false; };
  const sd = (x, y) => { const d = dist(x, y); return d < .0004 && inside(x, y, hypot(x, y)) ? -d : d; };
  let dF = 0; const F = (x, y) => { const r = sqrt(x * x + y * y), d = dF = sd(x, y), q = bv && d < bv ? 1 - d / bv : 0; return z(r) - bz * (hard ? q : q * q) + feat(r, d, x, y); };
  const strips = wins.length ? wins.map((w, k) => [k, (k + 1) % wins.length, k + 1 === wins.length ? P : 0]) : [[-1, -1, P]], e = .00005;
  for (const [k, l, wrap] of strips) {
    const o0 = s.a.length; let stride = 0;
    rr.forEach((r) => {
      const w = tw(r), A = k < 0 ? 0 : wins[k].c + w + half[k](r), D = k < 0 ? P : wins[l].c + wrap + w - half[l](r), W = (D - A) * r, H = W / 2, pos = (q) => {
        const w_ = k < 0 ? null : wins[q ? l : k], D_ = w_?.plain ? [0] : E, ek = min(1, H * .92 / (D_[D_.length - 1] || 1e-9)), S = [], open = w_ && half[q ? l : k](r) > 0, gap = w_ ? max(w_.r0 - r, r - w_.r1, 0) : 1, dd = (u) => { const a = q ? D - u / r : A + u / r; return dist(r * cos(a), r * sin(a)); };
        // columns follow the lines of equal distance to the edge, also round the ends of the window
        D_.forEach((d, i) => { let u = d * ek; if (d > 0 && !w_?.plain) { if (open) for (let i = 0; i < 4; i++) u = min(H * .95, u * min(2.5, max(.4, d * ek / max(dd(u), 1e-6)))); else if (d <= gap) u = d * ek * sat((gap - bv) / .015) + i * 1e-5; else { let a = 0, c = H * .95; for (let i = 0; i < 11; i++) { const m = (a + c) / 2; if (dd(m) < d) a = m; else c = m; } u = c; } } S.push(u); });
        for (let i = 1; i < S.length; i++) S[i] = max(S[i], S[i - 1]); const last = S[S.length - 1]; for (let i = 1; i <= mid; i++) S.push(lerp(last, H, i / (mid + 1))); return S; }, SL = pos(0), SR = pos(1), all = [...SL, ...(o.lod > 1 && N > 6 ? [] : [H]), ...SR.map((u) => W - u).reverse()]; stride = all.length;
      for (const u of all) { const a = A + u / r, C = cos(a), S = sin(a), x = r * C, y = r * S, h = F(x, y), d = dF, gx = (F(x + e, y) - F(x - e, y)) / (2 * e), gy = (F(x, y + e) - F(x, y - e)) / (2 * e), q = 1 / hypot(gx, gy, 1); s.v(x, y, h, -gx * q, -gy * q, q, ao(r, d, x, y), col(r, d, x, y), a / TAU * 8, r * 10); }
    });
    for (let i = 0; i < rr.length - 1; i++) for (let j = 0; j < stride - 1; j++) { const a = o0 + i * stride + j; s.quad(a, a + 1, a + stride, a + stride + 1); }
  }
  if (back) loops.forEach((L, k) => {
    const m = L.length, w = wins[k], st = [], bk = w.back || back;
    L.forEach((p, i) => { const q = L[(i + 1) % m], u = L[(i + m - 1) % m]; let tx = q[0] - u[0], ty = q[1] - u[1]; const t = hypot(tx, ty) || 1; tx /= t; ty /= t; let nx = ty, ny = -tx; const cr = lerp(w.r0, w.r1, .5), ca = w.c + tw(cr); if (nx * (cr * cos(ca) - p[0]) + ny * (cr * sin(ca) - p[1]) < 0) { nx = -nx; ny = -ny; } st.push([nx, ny]); });
    // points on the loop that turn away from the centre (curved spokes) take the sign of their neighbours
    for (let i = 1; i < m; i++) if (st[i][0] * st[i - 1][0] + st[i][1] * st[i - 1][1] < -.5) st[i] = [-st[i][0], -st[i][1]];
    const o0 = s.a.length, sl = .12; L.forEach((p, i) => { const top = F(p[0], p[1]), bot = min(top - .001, bk(p[2])), c = (wcol || col)(p[2], 0, p[0], p[1]); for (let q = 0; q <= rings; q++) { const f = q / rings, g = f ** 1.4; s.v(p[0] + st[i][0] * draft * g, p[1] + st[i][1] * draft * g, lerp(top, bot, g), st[i][0], st[i][1], sl, (f < .5 ? lerp(wao[0], wao[1], f * 2) : lerp(wao[1], wao[2], f * 2 - 1)) * (w.ao || 1), c, p[2] * 5, f); } });
    for (let i = 0; i < m; i++) for (let q = 0; q < rings; q++) { const a = o0 + i * (rings + 1) + q, c = o0 + ((i + 1) % m) * (rings + 1) + q; s.quad(a, c, a + 1, c + 1); }
  });
  b.rep(s, N, phase); return { cover: (r) => 1 - sat(half.reduce((q, h) => q + 2 * h(r), 0) / P) };
}

// ---------------------------------------------------------------- lettering
const GL = { A: [[0, 0, 0, 2, 1, 3, 2, 2, 2, 0], [0, 1.2, 2, 1.2]], C: [[2, 0, 0, 0, 0, 3, 2, 3]], D: [[0, 0, 0, 3, 1.3, 3, 2, 2.3, 2, .7, 1.3, 0, 0, 0]], E: [[2, 0, 0, 0, 0, 3, 2, 3], [0, 1.5, 1.6, 1.5]], H: [[0, 0, 0, 3], [2, 0, 2, 3], [0, 1.5, 2, 1.5]], I: [[1, 0, 1, 3]], L: [[0, 3, 0, 0, 2, 0]], M: [[0, 0, 0, 3, 1, 1.6, 2, 3, 2, 0]], N: [[0, 0, 0, 3, 2, 0, 2, 3]], O: [[0, 0, 0, 3, 2, 3, 2, 0, 0, 0]], R: [[0, 0, 0, 3, 2, 3, 2, 1.4, 0, 1.4], [.9, 1.4, 2, 0]], S: [[0, 0, 2, 0, 2, 1.5, 0, 1.5, 0, 3, 2, 3]], T: [[1, 0, 1, 3], [0, 3, 2, 3]], U: [[0, 3, 0, 0, 2, 0, 2, 3]], V: [[0, 3, 1, 0, 2, 3]] };
/** Flat painted letters.  at(x, y) maps metres along / up the line to a surface position */
function letters(b, str, h, at, col, nrm) {
  const k = h / 3, adv = 2.9 * k, W = str.length * adv - .9 * k, w = .27 * k, sk = .18;
  [...str].forEach((ch, i) => (GL[ch] || []).forEach((l) => { for (let q = 0; q < l.length - 2; q += 2) { let [x0, y0, x1, y1] = [l[q] * k, l[q + 1] * k, l[q + 2] * k, l[q + 3] * k]; const d = hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / d, uy = (y1 - y0) / d; x0 -= ux * w * .9; y0 -= uy * w * .9; x1 += ux * w * .9; y1 += uy * w * .9; const o = b.a.length; for (const [x, y] of [[x0 - uy * w, y0 + ux * w], [x0 + uy * w, y0 - ux * w], [x1 - uy * w, y1 + ux * w], [x1 + uy * w, y1 - ux * w]]) { const X = i * adv + x + y * sk - W / 2, Y = y - h / 2; b.v(...at(X, Y), ...nrm(X, Y), 1, col); } b.quad(o, o + 1, o + 2, o + 3); } }));
}

// ---------------------------------------------------------------- tyres
// tw flat half width inset, ro shoulder radius, sh shoulder wrap angle, crown drop, dep groove depth, ri rim inset, rib rim protector, P pitches; ribs: [t0, t1] in flat half widths
const TYRE = {
  strale: { tw: .020, ro: .021, sh: 1.15, crown: .0025, dep: .0065, ri: .009, rib: 1, P: 44, brand: 'SOLVANE', model: 'Tracciato R', size: ['255/30 ZR20 (92Y)', '315/30 ZR20 (104Y)'], fnt: 'italic 900', bh: .23 },
  marauder: { tw: .024, ro: .024, sh: 1.12, crown: .003, dep: .0075, ri: .010, rib: 1, P: 48, brand: 'BRANNOCK', model: 'STREET COMP', size: ['275/35 R20 102Y', '305/35 R20 107Y'], fnt: '900', bh: .25 },
  kite: { tw: .022, ro: .022, sh: 1.12, crown: .003, dep: .0072, ri: .009, rib: 1, P: 46, brand: 'KORVI', model: 'RALLYE S2', size: ['235/40 R18 95Y', '235/40 R18 95Y'], fnt: 'italic 900', bh: .25 },
  ridge: { tw: .024, ro: .020, sh: 1.05, crown: .004, dep: .0125, ri: .020, rib: 0, P: 32, brand: 'TARNFELL', model: 'TRAIL GRAPPLE A/T', size: ['LT 275/70 R17 121S', 'LT 275/70 R17 121S'], fnt: '900', bh: .17 },
  cento: { tw: .034, ro: .034, sh: 1.0, crown: .006, dep: .0065, ri: .021, rib: 0, P: 56, brand: 'ALDESSA', model: 'Gran Strada', size: ['205 VR 15', '215 VR 15'], fnt: '700', bh: .17 },
};
/** Outer contour of the tyre as a function of signed arc length t from the crown */
function contour(T, R, W, Rl, zl) {
  const pts = [], tw = W - T.tw, Re = R - T.crown; for (let i = 0; i <= 8; i++) { const u = i / 8; pts.push([R - T.crown * u * u, tw * u]); }
  for (let i = 1; i <= 8; i++) { const a = T.sh * i / 8; pts.push([Re - T.ro * (1 - cos(a)), tw + T.ro * sin(a)]); }
  const iE = pts.length - 1, E = pts[iE], q = pts[iE - 1], H = E[0] - Rl;
  const K = T.rib ? [q, E, [Rl + H * .62, W - .0012], [Rl + H * .36, W], [Rl + .0165, W - .0034]] : [q, E, [Rl + H * .72, W - .0015], [Rl + H * .5, W], [Rl + H * .24, lerp(W, zl, .32)], [Rl + .008, zl + .003], [Rl - .004, zl - .006]];
  for (let k = 1; k < K.length - (T.rib ? 1 : 2); k++) { const a = K[k - 1], c = K[k], d = K[k + 1], e = K[k + 2] || [2 * d[0] - c[0], 2 * d[1] - c[1]]; for (let i = 1; i <= 3; i++) { const t = i / 3, f = (j) => .5 * (2 * c[j] + (d[j] - a[j]) * t + (2 * a[j] - 5 * c[j] + 4 * d[j] - e[j]) * t * t + (3 * c[j] - a[j] - 3 * d[j] + e[j]) * t * t * t); pts.push([f(0), f(1)]); } }
  if (T.rib) pts.push([Rl + .0145, W - .0010], [Rl + .0120, W + .0002], [Rl + .0080, W + .0002], [Rl + .0056, W - .0016], [Rl + .0030, W - .0070], [Rl - .002, zl - .0040], [Rl - .010, zl - .010]); else pts.push([Rl + .002, zl - .001], [Rl - .004, zl - .006], [Rl - .010, zl - .010]);
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const nr = pts.map((p, i) => { const a = pts[max(0, i - 1)], c = pts[min(pts.length - 1, i + 1)], dr = c[0] - a[0], dz = i ? c[1] - a[1] : 1, l = hypot(dr, dz); return i ? [dz / l, -dr / l] : [1, 0]; });
  const at = (t) => { const s = t < 0 ? -1 : 1, u = min(abs(t), L[L.length - 1]); let i = 1; while (i < L.length - 1 && L[i] < u) i++; const f = (u - L[i - 1]) / (L[i] - L[i - 1]), a = pts[i - 1], c = pts[i], m = nr[i - 1], n = nr[i]; return [lerp(a[0], c[0], f), s * lerp(a[1], c[1], f), lerp(m[0], n[0], f), s * lerp(m[1], n[1], f)]; };
  return { pts, L, at, tw, iE, tE: L[iE], tB: L[L.length - 1] };
}
/** One tread block, repeated round the tyre: ts samples across, a/b start and end as fractions of the pitch (functions of t), up/dn height above and below the contour, zz zigzag */
function blocks(b, C, P, phase, { ts, a = () => 0, e = () => 1, up = () => 0, dn, zz = 0, cols = 1, walls = true, ends = [1, 1], top = 1, c = WHITE, tE, bev = 0 }) {
  const s = new Build(), pw = TAU / P, n = ts.length, pt = (t, f, h, N, ao, cc = c) => { const q = C.at(t), th = pw * f, r = q[0] + q[2] * h, z = q[1] + q[3] * h, K = cos(th), S = sin(th); return s.v(r * K, r * S, z, N[0] * K - N[1] * S, N[0] * S + N[1] * K, N[2], ao, cc, th / PI, .505 + .49 * sat((t + tE) / (2 * tE))); };
  const T = (t, j) => t + (zz ? zz * (1 - 2 * abs(((j / cols) % 1) * 2 - 1)) * .5 : 0), f = (t, j) => lerp(a(t), e(t), j / cols), o = s.a.length;
  for (let i = 0; i < n; i++) for (let j = 0; j <= cols; j++) { const q = C.at(ts[i]); pt(T(ts[i], j), f(ts[i], j), up(ts[i]), [q[2], 0, q[3]], top); }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < cols; j++) { const k = o + i * (cols + 1) + j; s.quad(k, k + 1, k + cols + 1, k + cols + 2); }
  if (walls) for (const j of [0, cols]) { const k = s.a.length, sg = j ? 1 : -1; for (let i = 0; i < n; i++) { const t = ts[i], N = [0, sg, 0], d = (f(ts[min(n - 1, i + 1)], j) - f(ts[max(0, i - 1)], j)) * pw * .34 / max(1e-5, ts[min(n - 1, i + 1)] - ts[max(0, i - 1)]); N[2] = -sg * d; const l = hypot(...N); N[1] /= l; N[2] /= l; const dz = N[2]; N[2] = dz; pt(t, f(t, j), up(t), N, .62); pt(t, f(t, j), -dn(t), N, .08, g3(.5)); } for (let i = 0; i < n - 1; i++) s.quad(k + i * 2, k + i * 2 + 1, k + i * 2 + 2, k + i * 2 + 3); }
  [0, n - 1].forEach((i, w) => { if (!ends[w]) return; const k = s.a.length, sg = i ? 1 : -1; for (let j = 0; j <= cols; j++) { const t = ts[i], N = [0, 0, sg]; pt(T(t, j), f(t, j), up(t), N, .62); pt(T(t, j), f(t, j), -dn(t), N, .08, g3(.5)); } for (let j = 0; j < cols; j++) s.quad(k + j * 2, k + j * 2 + 1, k + j * 2 + 2, k + j * 2 + 3); });
  b.rep(s, P, phase);
}
function tyre(id, R, W, Rl, zl, lod) {
  const T = TYRE[id], tread = T.tread || id, C = contour(T, R, W, Rl, zl), b = new Build(), { pts, L, iE, tE, tB, tw } = C, seg = [96, 28, 18][lod], dep = T.dep, side = (s) => pts.map((p, i) => [p[0], p[1] * s, i, L[i]]);
  const vS = (l) => .5 * sat((tB - .012 - l) / (tB - .012 - tE)), aoS = (r) => r < Rl + .004 ? lerp(.25, .8, sat((r - Rl + .01) / .014)) : lerp(.86, 1, smooth(Rl, Rl + .05, r));
  // sidewalls
  for (const s of [1, -1]) {
    let q = side(s).slice(lod === 2 ? iE - 4 : lod ? iE - 6 : iE); if (lod === 1) q = q.filter((p, i) => i % 3 === 0 || i === q.length - 1); if (lod === 2) q = q.filter((p, i) => i % 6 === 0 || i === q.length - 1); if (!lod && s < 0) q = q.filter((p, i) => i % 4 === 0 || i === q.length - 1);
    const sg = !lod && s < 0 ? 60 : seg, o = b.a.length, m = sg + 1; q.forEach(([r, z, , l]) => { const N = C.at(l * s); for (let j = 0; j <= sg; j++) { const a = j / sg * TAU - PI / 2, K = cos(a), S = sin(a); b.v(r * K, r * S, z, N[2] * K, N[2] * S, N[3], aoS(r), WHITE, -s * a / PI, vS(l)); } });
    for (let i = 0; i < q.length - 1; i++) for (let j = 0; j < sg; j++) b.quad(o + i * m + j, o + i * m + j + 1, o + (i + 1) * m + j, o + (i + 1) * m + j + 1);
  }
  const band = (ts, off, ao, n, c = WHITE) => { const o = b.a.length, m = n + 1; ts.forEach((t) => { const N = C.at(t), r = N[0] - off(t) * N[2], z = N[1] - off(t) * N[3]; for (let j = 0; j <= n; j++) { const a = j / n * TAU - PI / 2, K = cos(a), S = sin(a); b.v(r * K, r * S, z, N[2] * K, N[2] * S, N[3], ao, c, a / PI, .505 + .49 * sat((t + tE) / (2 * tE))); } }); for (let i = 0; i < ts.length - 1; i++) for (let j = 0; j < n; j++) b.quad(o + i * m + j, o + i * m + j + 1, o + (i + 1) * m + j, o + (i + 1) * m + j + 1); };
  if (lod) { const e = L[iE - (lod === 2 ? 4 : 6)]; band(lod === 1 ? [-e, -tw * .5, 0, tw * .5, e] : [-e, 0, e], () => 0, .85, seg); return b; }
  if (tread === 'slick') { const n = [-tE, -tE * .97, -tE * .93, -tw, -tw * .5, 0]; band([...n, ...n.slice(0, 5).reverse().map((v) => -v)], () => 0, .96, 96, g3(1.15)); return b; }
  // grooves' floor, then the blocks on it
  const fl = (t) => dep * (1 - smooth(tw * 1.02, tE, abs(t))), dn = (t) => fl(t) + .0006; band([-tE, -tE * .93, -tw, -tw * .62, 0, tw * .62, tw, tE * .93, tE], fl, .10, 60, g3(.45));
  const P = T.P, ph = -PI / 2, arc = [tw * 1.0, lerp(tw, tE, .45), tE], X = (o) => blocks(b, C, P, ph, { dn, tE, cols: o.ts.length > 3 ? 2 : 1, ...o }), both = (f) => { f(1); f(-1); };
  const span = (a, e, n) => Array.from({ length: n }, (_, i) => lerp(a, e, i / (n - 1)) * tw), order = (ts, s) => s > 0 ? ts : ts.map((t) => -t).reverse();
  if (tread === 'strale') {
    X({ ts: span(-.13, .13, 3), walls: false });
    both((s) => { X({ ts: order(span(.215, .54, 3), s), a: (t) => .04 + abs(t) / tw * .55 * 1, e: (t) => .97 + abs(t) / tw * .55 }); X({ ts: order([...span(.63, .8, 2), ...arc], s), cols: s > 0 ? 2 : 1, a: (t) => .30 + (abs(t) - .6 * tw) / tE * .5, e: (t) => 1.23 + (abs(t) - .6 * tw) / tE * .5, ends: s > 0 ? [1, 0] : [0, 1] }); });
  } else if (tread === 'marauder') {
    X({ ts: span(-.10, .10, 2), walls: false });
    both((s) => { X({ ts: order(span(.19, .52, 3), s), a: (t) => .05 + s * t / tw * .35 * s, e: (t) => .93 + s * t / tw * .35 * s }); X({ ts: order([...span(.62, .8, 2), ...arc], s), cols: s > 0 ? 2 : 1, a: (t) => .05 + .12 * (abs(t) - .6 * tw) / tE, e: (t) => .92 + .12 * (abs(t) - .6 * tw) / tE, ends: s > 0 ? [1, 0] : [0, 1] }); });
  } else if (tread === 'kite') {
    X({ ts: span(-.12, .12, 3), a: (t) => .02 + abs(t) / tw * 1.2, e: (t) => .95 + abs(t) / tw * 1.2 });
    both((s) => { X({ ts: order(span(.20, .55, 3), s), a: (t) => .30 + abs(t) / tw * .95, e: (t) => 1.18 + abs(t) / tw * .95 }); X({ ts: order([...span(.64, .8, 2), ...arc], s), cols: s > 0 ? 2 : 1, a: (t) => .15 + (abs(t) - .6 * tw) / tE * .55, e: (t) => 1.03 + (abs(t) - .6 * tw) / tE * .55, ends: s > 0 ? [1, 0] : [0, 1] }); });
  } else if (tread === 'ridge') {
    both((s) => {
      const o = s > 0 ? 0 : .5; X({ ts: order(span(.045, .26, 2), s), a: (t) => o + .06 + .6 * abs(t) / tw, e: (t) => o + .86 + .3 * abs(t) / tw }); X({ ts: order(span(.32, .56, 2), s), a: (t) => o + .50 - .3 * abs(t) / tw, e: (t) => o + 1.20 + .1 * abs(t) / tw });
      const sh = [...span(.66, .84, 2), ...arc]; X({ ts: order(sh, s), a: () => o + .10, e: (t) => o + .82 - .06 * sat((abs(t) - tw) / (tE - tw)), ends: s > 0 ? [1, 0] : [0, 1] });
      // moulded lugs running down on to the sidewall, long and short in turn
      const up = (h) => (t) => h * smooth(0, .010, min(abs(t) - tE + .013, 1)), q = (len, f0, f1, h) => blocks(b, C, P / 2, ph, { ts: order([tE - .008, tE + .004, tE + len * .6, tE + len], s), a: () => (o + f0) / 2, e: () => (o + f1) / 2, up: up(h), dn: () => .002, tE, ends: [1, 1] });
      q(.046, .14, .72, .0045); q(.026, 1.18, 1.70, .0045);
    });
  } else if (tread === 'gravel') {
    both((s) => { const o = s > 0 ? 0 : .5; X({ ts: order(span(.03, .29, 2), s), a: () => o + .10, e: () => o + .80 }); X({ ts: order(span(.36, .62, 2), s), a: () => o + .58, e: () => o + 1.28 }); X({ ts: order([...span(.70, .84, 2), ...arc], s), a: () => o + .06, e: () => o + .78, ends: s > 0 ? [1, 0] : [0, 1] }); });
  } else if (tread === 'claw') {
    both((s) => {
      const o = s > 0 ? 0 : .5; X({ ts: order(span(.03, .34, 3), s), a: (t) => o + .06 + .5 * abs(t) / tw, e: (t) => o + .60 + .35 * abs(t) / tw }); X({ ts: order(span(.24, .60, 3), s), a: (t) => o + .72 - .2 * abs(t) / tw, e: (t) => o + 1.12 + .1 * abs(t) / tw });
      X({ ts: order([...span(.68, .86, 2), ...arc], s), a: (t) => o + .16 - .08 * sat((abs(t) - tw) / (tE - tw)), e: () => o + .74, ends: s > 0 ? [1, 0] : [0, 1] });
      const up = (h) => (t) => h * smooth(0, .012, min(abs(t) - tE + .016, 1)), q = (len, f0, f1, h) => blocks(b, C, P, ph, { ts: order([tE - .010, tE + .005, tE + len * .6, tE + len], s), a: () => o + f0, e: () => o + f1, up: up(h), dn: () => .002, tE, ends: [1, 1] }); q(.070, .10, .72, .0075); q(.034, .82, 1.02, .0055);
    });
  } else both((s) => { if (s > 0) X({ ts: [-.09 * tw, .09 * tw], zz: .005, cols: 2, walls: false }); X({ ts: order([.17 * tw, .36 * tw], s), zz: .005, cols: 2, walls: false }); X({ ts: order([.45 * tw, .66 * tw], s), zz: .005, cols: 2, walls: false }); X({ ts: order([.76 * tw, .9 * tw, ...arc], s), cols: 1, a: () => .06, e: () => .94, ends: s > 0 ? [1, 0] : [0, 1] }); });
  return b;
}
/** Sidewall lettering, rings and tread sipes, drawn once per tyre: r,g surface slope, b paint (128 plain, up = white, down = dark) */
const texs = {};
function tyreTex(id, front, C, R, Rl) {
  const k = id + TYRE[id].size[front ? 0 : 1]; if (texs[k]) return texs[k];
  const w = 2048, h = 256, T = TYRE[id], tread = T.tread || id, cv = document.createElement('canvas'); cv.width = w; cv.height = h * 2; const c = cv.getContext('2d', { willReadFrequently: true }), len = (C.tB - .012 - C.tE) * 1000, cir = PI * (R + Rl) / 2 * 1000, sx = w / cir, sy = h / len;
  const H = (v, m = 128) => `rgb(${v},0,${m})`; c.fillStyle = H(110); c.fillRect(0, 0, w, h * 2);
  c.save(); c.scale(sx, sy);                                                                                                 // millimetres; y down from the shoulder to the bead
  const ring = (y, t, v, m) => { c.fillStyle = H(v, m); c.fillRect(0, y, cir, t); }, wm = T.wm ?? id === 'marauder';
  for (let i = 0; i < 3; i++) ring(len * .045 + i * 2.1, 1, 150); ring(len * .19, .9, 165); ring(len * .815, .9, 165); for (let i = 0; i < 4; i++) ring(len * .85 + i * 1.7, .8, 145); ring(len - 3.2, 1.2, 60);
  c.fillStyle = H(138); if (tread !== 'ridge') for (let x = 0; x < cir; x += cir / 260) c.fillRect(x, len * .12, 1.3, len * .055);                        // knurled band under the shoulder
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const txt = (s, x, y, mm, font, v, m, wide = 1, ls = 0) => { for (const o of [-cir, 0, cir]) { c.save(); c.translate(x + o, y); c.scale(wide, 1); c.font = `${font} ${mm * 1.36}px Arial, "Liberation Sans", sans-serif`; c.letterSpacing = ls + 'px'; c.fillStyle = H(v, m); c.fillText(s, 0, 0); c.restore(); } }, bh = len * T.bh, y0 = len * .50;
  if (wm) { c.save(); c.lineJoin = 'round'; c.translate(cir * .25, y0); c.scale(1.1, 1); c.font = `900 ${bh * 1.36}px Arial, "Liberation Sans", sans-serif`; c.letterSpacing = '1.5px'; c.lineWidth = bh * .13; c.strokeStyle = H(225, 238); c.strokeText(T.brand, 0, 0); c.fillStyle = H(190, 128); c.fillText(T.brand, 0, 0); c.restore(); } else txt(T.brand, cir * .25, y0, bh, T.fnt, 235, 150, 1.25, 1.5);
  c.strokeStyle = H(200, 140); c.lineWidth = .9;
  txt(T.model, cir * .62, y0 - len * .06, bh * .62, T.fnt, 225, 146, 1.1, .6); txt(T.size[front ? 0 : 1], cir * .62, y0 + len * .15, bh * .34, '700', 220, 146, 1.05, .5);
  txt('RADIAL TUBELESS', cir * .885, y0 - len * .12, bh * .22, '700', 210, 140); txt('MAX LOAD 730 KG  350 KPA', cir * .885, y0 + len * .02, bh * .17, '400', 200, 138); txt('PLIES TREAD 2 STEEL 2 RAYON 1 NYLON', cir * .885, y0 + len * .13, bh * .15, '400', 200, 138); txt('TREADWEAR 220  TRACTION AA  TEMP A', cir * .25, len * .755, bh * .17, '400', 200, 138); txt('XK7 04 S2R 1126', cir * .03, y0 + len * .1, bh * .22, '400', 205, 138); c.strokeRect(cir * .03 - bh * 1.5, y0 + len * .1 - bh * .22, bh * 3, bh * .44); txt('E9', cir * .03, y0 - len * .12, bh * .28, '700', 210, 140); c.beginPath(); c.arc(cir * .03, y0 - len * .12, bh * .34, 0, TAU); c.stroke();
  c.restore();
  // tread half: sipes and fine texture.  x runs forwards over half the circumference
  c.save(); c.translate(0, h); const P = T.P / 2, pw = w / P, wid = 2 * C.tE * 1000, my = h / wid, sip = (x, y, dx, dy, zz, n = 5) => { c.beginPath(); for (let i = 0; i <= n; i++) c.lineTo(x + dx * i / n + (i % 2 ? zz : -zz), y + dy * i / n); c.strokeStyle = H(20, 26); c.lineWidth = 2.3; c.stroke(); }, tw = C.tw / C.tE, Y = (t) => h * (.5 + .5 * t * tw);
  for (let p = -1; p <= P + 1; p++) { const x = p * pw; if (tread === 'slick' || tread === 'gravel' || tread === 'claw') break; for (const s of [1, -1]) {
    if (tread === 'cento') { for (const [a, e] of [[-.05, .05], [.20, .33], [.48, .63], [.80, .98]]) for (const f of [.12, .37, .62, .87]) sip(x + pw * f, Y(s * a), pw * .1, Y(s * e) - Y(s * a), 0, 1); }
    else if (tread === 'ridge') { for (const [a, e, f] of [[.06, .25, .3], [.06, .25, .62], [.34, .54, .55], [.34, .54, .85], [.68, 1.0, .34], [.68, 1.0, .6]]) sip(x + pw * (f + (s > 0 ? 0 : .5)), Y(s * a), 6, Y(s * e) - Y(s * a), 3, 6); }
    else if (tread === 'marauder') { sip(x + pw * .55, Y(s * .22), pw * .12, Y(s * .5) - Y(s * .22), 2); sip(x + pw * .32, Y(s * .66), pw * .05, Y(s * 1.08) - Y(s * .66), 2); sip(x + pw * .68, Y(s * .66), pw * .05, Y(s * 1.08) - Y(s * .66), 2); sip(x + pw * .5, Y(s * .02), 4, Y(s * .09) - Y(s * .02), 0, 1); }
    else if (tread === 'kite') { sip(x + pw * .98, Y(s * .23), pw * .33, Y(s * .52) - Y(s * .23), 0, 1); sip(x + pw * .62, Y(s * .67), pw * .18, Y(s * 1.08) - Y(s * .67), 1.5); }
    else { sip(x + pw * .72, Y(s * .28), pw * .10, Y(s * .48) - Y(s * .28), 0, 1); sip(x + pw * .82, Y(s * .7), pw * .14, Y(s * 1.0) - Y(s * .7), 0, 1); }
  } }
  c.restore();
  const D = c.getImageData(0, 0, w, h * 2).data, out = new Uint8Array(w * h * 2 * 4), kx = [sx, w / (PI * R * 1000)], ky = [sy, my], amp = 1.15 / 255;
  for (let y = 0; y < h * 2; y++) { const q = y < h ? 0 : 1, y0_ = max(q * h, y - 1), y1 = min(q * h + h - 1, y + 1), gx = amp * kx[q] * 63, gy = amp * ky[q] * 63, oy = q ? y : h - 1 - y; for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, a = (y * w + ((x + w - 1) & 2047)) * 4, e = (y * w + ((x + 1) & 2047)) * 4, u = (y0_ * w + x) * 4, v = (y1 * w + x) * 4, o = (oy * w + x) * 4, dy = (D[v] - D[u]) * gy; const sxx = (D[e] - D[a]) * gx, syy = q ? dy : -dy; out[o] = max(0, min(255, 127.5 - sxx)); out[o + 1] = max(0, min(255, 127.5 - syy)); out[o + 2] = D[i + 2]; out[o + 3] = 255; } }
  const t = new THREE.DataTexture(out, w, h * 2, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return texs[k] = t;
}
const tmats = {};
const tyreMat = (id, front, C, R, Rl) => tmats[id + front] ||= carMat({ color: 0x151618, roughness: .76, specularIntensity: .75, vertexColors: true }, {
  uniforms: { uTx: { value: tyreTex(id, front, C, R, Rl) } }, vertPars: 'varying vec2 vTU;', vert: 'vTU=uv;', fragPars: 'uniform sampler2D uTx;varying vec2 vTU;', cubeW: '.45',
  color: `vec4 tx_=texture2D(uTx,vTU);{float m=tx_.b*2.-1.004;diffuseColor.rgb*=.86+.28*vn(vec2(vTU.x*90.,vTU.y*60.));diffuseColor.rgb=m>0.?mix(diffuseColor.rgb,vec3(.56,.55,.52),m*m*.95+m*.06):diffuseColor.rgb*(1.+m*.92);if(vTU.y>.503)diffuseColor.rgb*=1.12;}`,
  rough: 'roughnessFactor=mix(roughnessFactor,.90,step(.503,vTU.y));roughnessFactor-=.13*smoothstep(.30,.50,vTU.y)*(1.-step(.503,vTU.y));',
  normal: `{vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 a=dFdx(vTU),b=dFdy(vTU);vec3 p1=cross(q1,normal),p0=cross(normal,q0);vec3 T=p1*a.x+p0*b.x,B=p1*a.y+p0*b.y;float t=dot(T,T),u=dot(B,B);if(t>0.&&u>0.){vec2 n=(tx_.rg-.498)*4.;float s=gl_FrontFacing?1.:1.;normal=normalize(normal+s*(T*inversesqrt(t)*n.x+B*inversesqrt(u)*n.y));}}`,
});

/** Lathe-turned metal: the grooves run round the axle, so highlights smear into the radial fan seen on real discs and machined faces */
function turned(o, amt, p = {}) {
  const m = carMat({ ...o, anisotropy: amt }, { ...p, vertPars: 'varying vec3 vTg;', vert: 'vTg=normalMatrix*vec3(position.xy/max(length(position.xy),1e-4),0.);', fragPars: 'varying vec3 vTg;' + (p.fragPars || '') }), f = m.onBeforeCompile, k = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => { f(s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n{vec3 t=vTg-normal*dot(vTg,normal);float l=length(t);t=l<.02?normalize(cross(normal,vec3(.31,.52,.79))):t/l;material.anisotropyT=t;material.anisotropyB=cross(normal,t);}'); }; m.customProgramCacheKey = () => k + 'turned'; return m;
}
let mach;
/** Diamond-cut face; dark vertex colours read as satin paint rather than metal */
const machined = () => mach ||= turned({ color: 0xc4c7cb, metalness: .92, roughness: .34, clearcoat: .5, clearcoatRoughness: .06, vertexColors: true, side: THREE.DoubleSide }, .55, { rough: '{float p=smoothstep(.12,.5,vColor.r);metalnessFactor*=.15+.85*p;roughnessFactor=mix(.5,roughnessFactor,p);}', color: '{float r=length(vO.xy),fw=fwidth(r)+1e-6;diffuseColor.rgb*=1.+.10*(vn(vec2(r*2600.,1.))-.5)*smoothstep(.0008,.0002,fw)*step(.3,vColor.r);}' });
const finish = (S) => S.m === 'machined' ? machined() : mat(S.m);

// ---------------------------------------------------------------- brakes
// kind 0 plain, 1 cross-drilled, 2 slotted, 3 drilled carbon-ceramic; holes and slots are cut in the shader, so they stay sharp and cost nothing
const dmats = {};
const discMat = (kind, ri, ro) => dmats[[kind, ri, ro]] ||= turned({ color: 0x9a9c9f, metalness: kind === 3 ? .45 : .80, roughness: kind === 3 ? .46 : .38, vertexColors: true, side: THREE.DoubleSide }, .72, {
  uniforms: { uD: { value: new THREE.Vector4(kind, ri, ro, 0) } }, fragPars: 'uniform vec4 uD;',
  color: `{float r=length(vO.xy),t=(r-uD.y)/(uD.z-uD.y),th=atan(vO.y,vO.x)/6.2831853;if(t>.03&&t<.985){float fw=length(vec2(dFdx(r),dFdy(r)))+1e-5;
    diffuseColor.rgb*=.80+.34*mix(.5,vn(vec2(r*1500.,2.)),smoothstep(.0012,.0003,fw))+.10*vn(vec2(r*260.,5.));
    if(uD.x>2.5){vec2 q=vO.xy*620.;diffuseColor.rgb*=.40+.26*smoothstep(.30,.8,vn(q*vec2(1.,.3))*vn(q.yx*vec2(.3,1.)+9.)*2.);}
    float d=1.;if(uD.x==1.||uD.x==3.){float n=30.,k=floor(t*5.),a=fract(th*n+k*.4+floor(th*n+k*.4)*0.)-.5;float dy=(fract(t*5.)-.5)/5.*(uD.z-uD.y);d=length(vec2(a/n*6.2831853*r,dy))-.0031;}
    else if(uD.x==2.){float n=10.,a=fract(th*n+t*.55)-.5;d=max(abs(a/n*6.2831853*r)*.88-.0015,max(.10-t,t-.90)*(uD.z-uD.y));}
    float w=fw*.7+.0002;diffuseColor.rgb*=mix(1.,.02,smoothstep(w,-w,d));diffuseColor.rgb*=1.+.35*smoothstep(w,-w,abs(d-.0006)-.0004);}}`,
});
function disc(b, ri, ro, zd, zm, rh, { vanes = 48, hat = g3(.5), thick = .014, rust = 0, seg = 60, pins = 10 } = {}) {
  const g = .0058, tn = rust ? [.62, .46, .36] : g3(.72), h = thick;
  // two friction rings with the vaned gap between
  lathe(b, [[ro, zd + g, .35, tn], [ro, zd + h - .0008, .9, tn], [ro - .0008, zd + h, .95], [ri + .001, zd + h, .72], [ri, zd + h - .001, .5, tn], [ri, zd + g, .3, tn]], seg);
  lathe(b, [[ri, zd - g, .2, tn], [ri, zd - h, .3, tn], [ro - .0008, zd - h, .5], [ro, zd - h + .0008, .7, tn], [ro, zd - g, .35, tn]], seg);
  const s = new Build(), a = .035; for (const [q, sg] of [[-a, -1], [a, 1]]) { const o = s.v(ro - .0015, (ro) * q * .55, zd - g, .1, sg, 0, .34, tn); s.v(ro - .0015, ro * q * .55, zd + g, .1, sg, 0, .34, tn); s.v(ro - .026, ro * q * .5, zd - g, .1, sg, 0, .06, tn); s.v(ro - .026, ro * q * .5, zd + g, .1, sg, 0, .06, tn); s.quad(o, o + 1, o + 2, o + 3); } { const o = s.v(ro - .0015, -ro * a * .55, zd - g, 1, 0, 0, .5, tn); s.v(ro - .0015, ro * a * .55, zd - g, 1, 0, 0, .5, tn); s.v(ro - .0015, -ro * a * .55, zd + g, 1, 0, 0, .5, tn); s.v(ro - .0015, ro * a * .55, zd + g, 1, 0, 0, .5, tn); s.quad(o, o + 1, o + 2, o + 3); } b.rep(s, vanes);
  lathe(b, [[ro - .024, zd - g, .05, g3(.1)], [ro - .024, zd + g, .05, g3(.1)]], 24);
  // bell, and the pins that let the rotor float on it
  lathe(b, [[ri + .006, zd + h + .0015, .6, hat], [ri + .005, zd + h + .003, .7, hat], [ri - .004, zd + h + .003, .6, hat], [rh + .004, zd + h + .002, .5, hat], [rh, zd + h + .006, .5, hat], [rh, zm - .003, .5, hat], [rh - .003, zm, .5, hat], [.02, zm, .3, hat]], 40);
  if (pins) { const q = new Build(); prism(q, ngon(6, .0062), [[1, zd + h + .002, .6], [1, zd + h + .0058, 1], [.8, zd + h + .0068, 1]], ri + .001, 0, g3(.8)); b.rep(q, pins); }
}
/** Fixed or sliding caliper round the disc.  ang centre angle, np pistons a side */
function caliper(b, { ang, ro, zd, len = .21, hy = .040, T = .046, np = 3, col, word, wcol = g3(.9), pad = g3(.035), bolts = g3(.32), cast = false, lod = 0 }) {
  const rm = ro - hy + .014, hx = len / 2, cr = .017, bv = cast ? .007 : .0095, g = .0175, W = (px, py, z) => { const r = rm + py, a = ang - px / rm; return [r * cos(a), r * sin(a), z]; }, dir = (px, x, y, z) => { const a = ang - px / rm, l = hypot(x, y, z); return [(y * cos(a) + x * sin(a)) / l, (y * sin(a) - x * cos(a)) / l, z / l]; };
  const edge = (px) => { const q = max(abs(px) - hx + cr, 0); return hy - cr + sqrt(max(0, cr * cr - q * q)); }, lowY = (px) => -edge(px) + .010 * smooth(.55, 1, abs(px) / hx), ps = Array.from({ length: np }, (_, i) => (i - (np - 1) / 2) * len / (np + .55)), pr = min(.021, len / (np + .55) * .46), Y1 = hy * .16, Y2 = hy * .80, yp = -hy * .40;
  const H = (px, py) => {
    const qx = max(abs(px) - hx + cr, 0), top = hy - py, bot = py - lowY(px), d = min(top, bot, hx - abs(px), qx > 0 && py > 0 ? cr - hypot(qx, max(0, py - hy + cr)) : 1, qx > 0 && py < 0 ? cr - hypot(qx, max(0, -py - hy + cr)) + .002 : 1), q = sat(1 - d / bv); let h = T - bv * .8 * (1 - sqrt(max(0, 1 - q * q)));
    h -= .30 * max(0, py - Y1) + .95 * max(0, py - Y2);                                                                          // flat facet for the wordmark, then the fall to the bridge
    for (const c of ps) h += .0036 * (1 - smooth(.55, 1.15, hypot(px - c, py - yp) / pr));
    return h;
  };
  const xs = [], ys = []; const nx = lod ? 4 : 30; for (let i = 0; i <= nx; i++) xs.push(hx * (lod ? i / nx * 2 - 1 : Math.sign(i - nx / 2) * (1 - (1 - abs(i / nx * 2 - 1)) ** 1.25))); ys.push(...(lod ? [-1, 0, 1] : [-1, -1 + bv / hy * .12, -1 + bv / hy * .45, -1 + bv / hy, -.62, -.40, -.18, 0, .16, .80, 1 - bv / hy * .3, 1])); const ny = ys.length - 1;
  let o = b.a.length; const e = .0004, zE = [];
  xs.forEach((px) => ys.forEach((f) => { const py = f < 0 ? -f * lowY(px) : f * edge(px), h = H(px, py), gx = (H(px + e, py) - H(px - e, py)) / (2 * e), gy = (H(px, py + e) - H(px, py - e)) / (2 * e), cv = 1; b.v(...W(px, py, zd + h), ...dir(px, -gx, -gy, 1), cv * lerp(.75, 1, f * .5 + .5), col); }));
  const m = ny + 1; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) b.quad(o + i * m + j, o + (i + 1) * m + j, o + i * m + j + 1, o + (i + 1) * m + j + 1);
  // side walls down to the pads
  const lp = []; xs.forEach((px) => lp.push([px, edge(px)])); [...xs].reverse().forEach((px) => lp.push([px, lowY(px)])); o = b.a.length; const n = lp.length;
  lp.forEach((p, i) => { const q = lp[(i + 1) % n], u = lp[(i + n - 1) % n], x = -(q[1] - u[1]), y = q[0] - u[0], l = hypot(x, y) || 1; let N = [x / l, y / l]; if (N[0] * p[0] / hx + N[1] * p[1] / hy < 0) N = [-N[0], -N[1]]; b.v(...W(p[0], p[1], zd + H(p[0], p[1])), ...dir(p[0], ...N, 0), .7, col); b.v(...W(p[0] * .985, p[1], zd + g), ...dir(p[0], ...N, 0), .25, col); });
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; b.quad(o + i * 2, o + j * 2, o + i * 2 + 1, o + j * 2 + 1); }
  // bridge over the disc, inner half, pads
  const A = (hx - .012) / rm, rt = rm + hy - .004, sg = lod ? 3 : 14; const arc = (prof, c, f = 1, sgm = sg) => { lathe(b, prof, sgm, { a0: ang - A * f, a1: ang + A * f, col: c }); if (lod) return; for (const s of [-1, 1]) { const a = ang + s * A * f, K = cos(a), S = sin(a), k = b.a.length, q = [0, 0]; prof.forEach((p) => { q[0] += p[0] / prof.length; q[1] += p[1] / prof.length; }); b.v(q[0] * K, q[0] * S, q[1], -s * S, s * K, 0, .5, c); prof.forEach((p) => b.v(p[0] * K, p[0] * S, p[1], -s * S, s * K, 0, .6, c)); for (let i = 1; i < prof.length; i++) b.tri(k, k + i, k + i + 1); } };
  arc([[ro + .004, zd - g, .2], [ro + .004, zd - .038, .3], [rt - .004, zd - .038, .5], [rt + .001, zd - .032, .7], [rt + .003, zd - .012, .8], [rt + .003, zd + .012, .9], [rt - .001, zd + T * .62, .9]].reverse().map((p) => p), col);
  arc([[rm + hy - .006, zd - .044, .3], [rm - hy + .01, zd - .044, .25], [rm - hy + .006, zd - .020, .2], [rm - hy + .006, zd - .016, .2]].reverse(), col.map((v) => v * .7));
  if (lod) return; for (const s of [1, -1]) arc([[rm - hy + .002, zd + s * .0145, .35], [rm - hy + .002, zd + s * .0205, .35]][s > 0 ? 'slice' : 'reverse'](0), pad, 1.02);
  // backing plates peep out below the body
  // mounting bolts, bleed nipple, crossover pipe
  for (const s of [-1, 1]) { const p = W(s * (hx - .0135), -.004, 0), z = zd + H(s * (hx - .0135), -.004) - .001, q = new Build(); lathe(q, [[.0088, z, .5], [.0088, z + .0015, .9], [.0062, z + .0018, .8]], 14, { col: bolts }); prism(q, ngon(6, .0062), [[1, z + .001, .6], [1, z + .0055, 1], [.86, z + .0066, 1]], 0, 0, bolts, false); lathe(q, [[.0053, z + .0066, .9], [.0036, z + .0066, .6], [.0033, z + .0025, .2], [0, z + .0025, .2]], 10, { col: bolts }); for (let i = 0; i < q.a.length; i++) { q.p[i * 3] += p[0]; q.p[i * 3 + 1] += p[1]; } b.rep(q); }
  if (!cast) { const p = W(hx - .034, hy * .80, 0), z = zd + T - .020; lathe(b, [[.0045, z, .6], [.0045, z + .006, .8], [.0028, z + .0075, .9], [.0028, z + .013, .9], [0, z + .0135, .9]], 8, { x: p[0], y: p[1], col: g3(.05) }); }
  // turned piston covers
  for (const c of ps) { const p = W(c, yp, 0), z = zd + H(c, yp) - .0004, r = pr * .60; lathe(b, [[r, z - .001, .5, col], [r, z + .0012, .9, col], [r - .0012, z + .0018, 1, col], [r * .66, z + .0018, .95, col], [r * .60, z + .0004, .6, col], [r * .30, z + .0004, .75, col], [r * .24, z + .0010, .9, col], [0, z + .0011, .9, col]], 20, { x: p[0], y: p[1] }); }
  if (word) { const f = .0140, y0 = (Y1 + Y2) / 2; letters(b, word, f, (x, y) => W(x, y + y0, zd + H(x, y + y0) + .0007), wcol, (x) => dir(x, 0, .30, 1)); }
}

// ---------------------------------------------------------------- the five wheels
// Rl flange radius, cc concavity (front, rear), dep spoke depth at hub and rim, m main finish
const SPEC = {
  strale: { Rl: [.2675, .2795], cc: [.056, .088], dep: [.030, .020], m: 'black', ro: [.196, .194], ri: .118, rh: .088, disc: 3, hat: g3(.07), cal: { len: .235, np: 3, col: [.86, .42, .008], word: 'TESSARO', wcol: g3(.02) }, rc: { len: .19, np: 2 } },
  marauder: { Rl: [.2675, .2675], cc: [.050, .074], dep: [.040, .026], m: 'machined', ro: [.192, .182], ri: .112, rh: .084, disc: 2, hat: g3(.10), cal: { len: .225, np: 3, col: [.50, .010, .010], word: 'CORVANE' }, rc: { len: .18, np: 2 } },
  kite: { Rl: [.2430, .2430], cc: [.030, .034], dep: [.034, .024], m: 'gunmetal', ro: [.176, .160], ri: .104, rh: .076, disc: 1, hat: g3(.10), cal: { len: .19, np: 2, hy: .036, col: [.62, .035, .006], word: 'AUREL' }, rc: { len: .145, np: 1 } },
  ridge: { Rl: [.2310, .2310], cc: [.026, .026], dep: [.038, .030], m: 'black', ro: [.172, .168], ri: .102, rh: .078, disc: 0, hat: [.42, .33, .27], rust: 1, cal: { len: .165, np: 2, hy: .037, col: [.17, .165, .16], cast: true }, rc: { len: .135, np: 1 } },
  cento: { Rl: [.2065, .2065], cc: [.02, .02], dep: [.02, .02], m: 'chrome', ro: [.148, .140], ri: .088, rh: .066, disc: 0, hat: [.40, .33, .28], rust: 1, cal: { len: .120, np: 1, hy: .032, col: [.30, .295, .28], cast: true }, rc: { len: .105, np: 1 } },
};
// the wider market.  dish = how far the spokes sit inside the lip (front, rear); dc = brightness of the brake disc in the distant models; blur = colour, metalness, roughness of the spinning spokes
const more = (id, Rl, s, ty) => { const [f, r = f] = Rl, ro = s.ro || [f - .060, r - .064]; SPEC[id] = { Rl: [f, r], cc: [.02, .02], dep: [.026, .020], m: 'silver', ro, ri: ro[0] * .6, rh: ro[0] * .45, disc: 0, hat: g3(.12), dish: [.0085, .0085], dc: .6, ...s, cal: { len: .16, np: 2, hy: .036, col: g3(.16), ...s.cal }, rc: { len: .13, np: 1, ...s.rc } }; TYRE[id] = ty; };
const OLD = { hat: [.40, .33, .28], rust: 1 }, SMALL = { cal: { len: .105, np: 1, hy: .029, T: .040, col: [.26, .25, .24], cast: true }, rc: { len: .095, np: 1 } };
more('pip', [.179], { ...OLD, ...SMALL, m: 'plate', dc: .25, dep: [.012, .010], blur: [0xb0b2b5, .2, .4] }, { tread: 'kite', tw: .025, ro: .024, sh: 1.08, crown: .0035, dep: .0065, ri: .014, rib: 0, P: 58, brand: 'KORVI', model: 'ECO 70', size: ['155/70 R13 75T', '155/70 R13 75T'], fnt: '700', bh: .19 });
more('mule', [.192], { ...OLD, ...SMALL, m: 'plate', dc: .25, dep: [.012, .012], blur: [0xb4b2aa, .1, .45] }, { tread: 'ridge', tw: .022, ro: .020, sh: 1.02, crown: .0035, dep: .0105, ri: .014, rib: 0, P: 34, brand: 'TARNFELL', model: 'FARMHAND C', size: ['195/80 R14 C 106Q', '195/80 R14 C 106Q'], fnt: '900', bh: .17 });
more('brik', [.2045], { ...OLD, m: 'machined', dc: .5, cc: [.010, .010], dep: [.022, .020], cal: { len: .130, np: 1, hy: .032, col: [.26, .25, .24], cast: true }, rc: { len: .11 }, blur: [0x7f8387, .9, .34] }, { tread: 'marauder', tw: .024, ro: .024, sh: 1.08, crown: .0035, dep: .0072, ri: .012, rib: 1, P: 54, brand: 'KORVI', model: 'TOURING M+S', size: ['205/60 R15 91V', '205/60 R15 91V'], fnt: '700', bh: .20 });
more('lido', [.192], { ...OLD, ...SMALL, dish: [.016, .020], cc: [.012, .012], dep: [.030, .020], blur: [0xa3a6aa, .9, .3] }, { tread: 'cento', tw: .030, ro: .030, sh: 1.0, crown: .005, dep: .0062, ri: .018, rib: 0, P: 56, brand: 'ALDESSA', model: 'Corsa 70', size: ['185/65 HR 14', '185/65 HR 14'], fnt: '700', bh: .18 });
more('kurier', [.230], { m: 'black', dc: 14, cc: [.020, .020], dep: [.034, .022], cal: { len: .165, np: 2, hy: .037, col: [.05, .05, .052], cast: true }, blur: [0x0d0e10, .5, .34] }, { tread: 'marauder', tw: .024, ro: .023, sh: 1.10, crown: .003, dep: .0080, ri: .011, rib: 1, P: 50, brand: 'SOLVANE', model: 'Cargo Sport', size: ['235/60 R17 C 109T', '235/60 R17 C 109T'], fnt: 'italic 900', bh: .22 });
more('tora', [.230], { dish: [.018, .044], cc: [.020, .024], dep: [.034, .024], disc: 2, hat: g3(.10), cal: { len: .165, np: 2, col: [.012, .012, .013], word: 'ISHIDA' }, rc: { len: .13 }, blur: [0xa3a6aa, .9, .3] }, { tread: 'kite', tw: .022, ro: .022, sh: 1.12, crown: .003, dep: .0070, ri: .009, rib: 1, P: 48, brand: 'KORVI', model: 'RACER GS', size: ['225/45 ZR17', '255/40 ZR17'], fnt: 'italic 900', bh: .25 });
more('sabre', [.2045], { ...OLD, m: 'chrome', dc: .45, dish: [.020, .046], cc: [.010, .010], dep: [.040, .030], cal: { len: .125, np: 1, hy: .032, col: [.26, .25, .24], cast: true }, rc: { len: .11 }, blur: [0x8f9297, 1, .22] }, { tread: 'cento', wm: 1, tw: .028, ro: .028, sh: 1.04, crown: .0045, dep: .0078, ri: .014, rib: 0, P: 48, brand: 'BRANNOCK', model: 'WIDE TRACK 60', size: ['F60-15 2 PLY', 'G60-15 2 PLY'], fnt: '900', bh: .20 });
more('kestrel', [.217], { m: 'plate', dc: .35, dish: [.012, .012], cc: [.006, .006], dep: [.036, .030], disc: 2, hat: g3(.10), cal: { len: .150, np: 2, hy: .035, col: [.60, .42, .02], word: 'AUREL', wcol: g3(.02) }, rc: { len: .13 }, blur: [0xd9d8d2, .05, .45] }, { tread: 'gravel', tw: .020, ro: .018, sh: 1.02, crown: .003, dep: .0115, ri: .012, rib: 0, P: 42, brand: 'KORVI', model: 'RALLYE GRAVEL', size: ['20/65-16 SOFT', '20/65-16 SOFT'], fnt: 'italic 900', bh: .24 });
more('merid', [.281], { m: 'machined', dc: .5, cc: [.036, .058], dep: [.034, .022], ro: [.208, .198], disc: 1, hat: g3(.10), cal: { len: .235, np: 3, col: [.010, .010, .011], word: 'HALDEN' }, rc: { len: .18, np: 2 }, blur: [0x7f8387, .9, .32] }, { tread: 'strale', tw: .021, ro: .022, sh: 1.12, crown: .0028, dep: .0072, ri: .009, rib: 1, P: 48, brand: 'SOLVANE', model: 'Gran Passo', size: ['265/35 ZR21 101Y', '295/30 ZR21 102Y'], fnt: 'italic 900', bh: .24 });
more('kaze', [.268], { m: 'gunmetal', dc: 3.2, cc: [.030, .046], dep: [.034, .022], ro: [.200, .192], disc: 2, hat: g3(.07), cal: { len: .225, np: 3, col: [.42, .012, .012], word: 'ISHIDA' }, rc: { len: .17, np: 2 }, blur: [0x5a4426, .85, .36] }, { tread: 'strale', tw: .020, ro: .020, sh: 1.14, crown: .0025, dep: .0062, ri: .009, rib: 1, P: 46, brand: 'KORVI', model: 'APEX R', size: ['265/35 ZR20 99Y', '295/35 ZR20 105Y'], fnt: 'italic 900', bh: .26 });
more('cuneo', [.217], { dish: [.014, .064], cc: [.006, .006], dep: [.024, .020], disc: 0, hat: g3(.10), cal: { len: .150, np: 2, hy: .034, col: [.05, .05, .052] }, rc: { len: .12 }, blur: [0xa8a18c, .9, .3] }, { tread: 'strale', tw: .024, ro: .025, sh: 1.10, crown: .003, dep: .0070, ri: .010, rib: 1, P: 46, brand: 'ALDESSA', model: 'Veloce P', size: ['225/50 VR16', '345/40 VR16'], fnt: 'italic 700', bh: .24 });
more('arc', [.281], { m: 'machined', dc: .5, cc: [.010, .012], dep: [.020, .016], ro: [.205, .200], disc: 0, hat: g3(.10), cal: { len: .19, np: 2, col: [.02, .16, .17], word: 'OHMEN' }, rc: { len: .15, np: 1 }, blur: [0x3a3d41, .8, .34] }, { tread: 'marauder', tw: .022, ro: .023, sh: 1.12, crown: .003, dep: .0066, ri: .008, rib: 1, P: 46, brand: 'SOLVANE', model: 'E-Strada', size: ['265/35 R21 101Y', '305/30 R21 104Y'], fnt: 'italic 900', bh: .22 });
more('dunefang', [.230], { m: 'black', dc: 14, dish: [.020, .020], cc: [.030, .030], dep: [.044, .032], ro: [.170, .168], disc: 2, hat: g3(.12), cal: { len: .180, np: 3, hy: .037, col: [.62, .14, .012], word: 'NORDHAVN' }, rc: { len: .14, np: 2 }, blur: [0x0d0e10, .5, .36] }, { tread: 'claw', tw: .032, ro: .026, sh: 1.05, crown: .006, dep: .0190, ri: .030, rib: 0, P: 24, brand: 'TARNFELL', model: 'DUNE CLAW', size: ['37x12.50 R17 LT', '37x12.50 R17 LT'], fnt: '900', bh: .16 });
more('talon', [.243], { m: 'silver', cc: [.058, .084], dep: [.030, .020], ro: [.182, .176], disc: 2, hat: g3(.05), cal: { len: .225, np: 3, hy: .037, col: [.55, .40, .03], word: 'CORVANE', wcol: g3(.02) }, rc: { len: .18, np: 2 }, blur: [0x8f9297, .85, .32] }, { tread: 'slick', tw: .016, ro: .020, sh: 1.20, crown: .0022, dep: 0, ri: .012, rib: 0, P: 40, brand: 'BRANNOCK', model: 'RACING', size: ['30/68-18 M', '31/71-18 M'], fnt: 'italic 900', bh: .30, wm: 1 });
more('zenit', [.268, .281], { m: 'carbon', dc: 1, cc: [.040, .078], dep: [.030, .020], ro: [.204, .204], disc: 3, hat: g3(.05), cal: { len: .235, np: 3, col: [.50, .52, .55], word: 'TESSARO', wcol: g3(.02) }, rc: { len: .19, np: 2 }, blur: [0x0d0e10, .4, .34] }, { tread: 'strale', tw: .018, ro: .019, sh: 1.15, crown: .0024, dep: .0056, ri: .009, rib: 1, P: 42, brand: 'SOLVANE', model: 'Tracciato Corsa', size: ['265/35 ZR20 99Y', '345/30 ZR21 111Y'], fnt: 'italic 900', bh: .25 });
more('proto', [.243], { m: 'black', dc: 14, cc: [.066, .092], dep: [.028, .018], ro: [.184, .180], disc: 3, hat: g3(.04), cal: { len: .215, np: 3, hy: .036, col: [.44, .45, .47], word: 'MIRAVEL', wcol: g3(.02) }, rc: { len: .18, np: 2 }, blur: [0x0d0e10, .5, .34] }, { tread: 'slick', tw: .016, ro: .021, sh: 1.20, crown: .0022, dep: 0, ri: .012, rib: 0, P: 40, brand: 'SOLVANE', model: 'ENDURANCE', size: ['31/71-18 SC', '33/71-18 SC'], fnt: 'italic 900', bh: .32 });
/** Rolled lip and stepped barrel in one turned profile, from the bead seat over the lip and down to the inner flange */
function rim(b, Rl, zl, W, zb, rb, seg, lod, { col = WHITE, lip = col, wire = false } = {}) {
  const zi = -(W - .012), dk = (v) => col.map((e) => e * v);
  if (lod === 2) return lathe(b, [[Rl, zl - .006, .8, lip], [Rl - .004, zl, 1, lip], [rb - .004, zb - .012, .5, col], [Rl - .03, zi + .05, .15, dk(.6)]], seg);
  lathe(b, lod ? [[Rl - .002, zl - .010, .6, lip], [Rl, zl - .003, 1, lip], [Rl - .005, zl, 1, lip], [rb, zb, .8, lip]] : [[Rl - .010, zl - .014, .3, lip], [Rl - .0012, zl - .0100, .5, lip], [Rl, zl - .0070, .8, lip], [Rl + .0002, zl - .0030, 1, lip], [Rl - .0012, zl - .0006, 1, lip], [Rl - .0032, zl, 1, lip], [Rl - .0056, zl - .0005, 1, lip], [Rl - .0070, zl - .0022, .95, lip], [Rl - .0082, zl - .0052, .8, lip], [rb, zb + .0006, .8, lip], [rb - .0001, zb - .001, .6, lip]], seg, { crease: .7 });
  if (wire) return;
  const Zm = lerp(zl, zi, .5); lathe(b, lod ? [[rb - .002, zb - .004, .6], [Rl - .023, zb - .03, .45], [Rl - .032, Zm, .24], [Rl - .02, zi + .03, .2], [Rl, zi, .4]] : [[rb + .001, zb - .001, .7], [Rl - .0118, zb - .016, .55], [Rl - .0160, zb - .027, .52], [Rl - .0205, zb - .036, .50], [Rl - .0215, lerp(zb, Zm, .5), .42], [Rl - .0240, lerp(zb, Zm, .56), .36], [Rl - .0310, lerp(zb, Zm, .72), .30], [Rl - .0325, Zm, .25], [Rl - .0325, lerp(Zm, zi, .4), .20], [Rl - .0235, lerp(Zm, zi, .62), .20], [Rl - .0215, lerp(Zm, zi, .68), .18], [Rl - .0205, zi + .012, .22], [Rl - .014, zi + .004, .4], [Rl - .004, zi, .6], [Rl, zi + .005, .6], [Rl - .010, zi + .014, .3]], seg, { col });
}
/** Nuts in turned sockets.  z seat depth, zs face height round the hole */
function lugs(m, N, r, z, zs, { rad = .0128, hex = .0106, h = .023, col = g3(.9), seat = g3(.25), lip = seat, phase = 0 }) {
  const s = new Build(); lathe(s, [[rad + .0019, zs + .0002, .95, lip], [rad + .0013, zs + .0005, 1, lip], [rad + .0004, zs - .0008, .8, lip], [rad - .0008, zs - .0030, .55, seat], [rad - .0012, z + .004, .25, seat], [hex, z - .001, .16, seat]], 18, { x: r });
  prism(s, ngon(6, hex, PI / 6), [[1, z - .002, .25], [1, z + h - .003, 1], [.90, z + h - .0012, 1]], r, 0, col, false); lathe(s, [[hex * .92, z + h - .0014, 1], [hex * .70, z + h + .0008, 1], [hex * .35, z + h + .0020, 1], [0, z + h + .0022, 1]], 12, { x: r, col }); m.rep(s, N, phase);
}
function valve(m, r, z, a) { const s = new Build(); lathe(s, [[.0068, z - .006, .4, g3(.05)], [.0062, z + .002, .7, g3(.05)], [.0042, z + .005, .8, g3(.05)], [.0040, z + .017, 1, g3(.05)], [.0046, z + .0172, 1, g3(.5)], [.0046, z + .026, 1, g3(.5)], [.0036, z + .0275, 1, g3(.6)], [0, z + .0278, 1, g3(.6)]], 10, { x: r }); m.rep(s, 1, a); }
const mirror = (E, mid) => ({ E, mid });

function design(id, S, k, zl, W, lod) {
  const Rl = S.Rl[k], cc = S.cc[k], out = { spin: new Build(), spoke: new Build(), metal: new Build() }, { spin, spoke, metal } = out, rb = Rl - .0105, zb = zl - .0085, hi = !lod, q = (a, b_, c) => [a, b_, c][lod], seg = q(72, 28, 18);
  const conc = (r0, p = 1) => (r) => { const t = sat((rb - r) / (rb - r0)); return zb - cc * sin(t * PI / 2) ** p; };
  let zf, dep = (r) => lerp(S.dep[0], S.dep[1], sat((r - .06) / (rb - .06))), cover = () => 1, r1 = rb - .004;
  const opt = { ra: 0, rb: rb + (lod ? 0 : .0018), back: (r) => zf(r) - dep(r), n: q(12, 3, 3), step: q(.012, .06, .2), rings: 1, lod }, thin = lod === 2;
  if (RIM[id]) return RIM[id](kit(S, k, zl, W, lod, out));
  if (id === 'strale') {
    zf = conc(.050, 1.05); const N = 10, hw = (r) => lerp(.0062, .0058, sat((r - .1) / .12)) + .010 * max(0, (r - (r1 - .016)) / .016) ** 2 * 0, del = (r) => lerp(.040, .138, sat((r - .062) / (r1 - .062)) ** .72), P = TAU / N;
    let rv = .08; while (del(rv) - hw(rv) / rv < .002) rv += .0005;
    rim(spin, Rl, zl, W, zb, rb, seg, lod, { col: SATIN });
    cover = face(spoke, { ...opt, N, ra: .052, wins: [{ c: 0, r0: rv, r1: r1 - .0025, h: (r) => del(r) - hw(r) / r, p0: 2.2, p1: 5 }, { c: P / 2, r0: .068, r1, h: (r) => P / 2 - del(r) - hw(r) / r, p0: 2.2, p1: 5 }], z: zf, bv: .0024, bz: .0020, E: hi ? [0, .0024] : [0], mid: 0, step: q(.02, .06, .2), n: q(10, 3, 3), feat: (r, d) => hi ? .0012 * (1 - Math.exp(-d / .003)) : 0, col: () => SATIN, ao: (r, d) => lerp(.62, 1, smooth(.06, .20, r)) * lerp(.82, 1, sat(d / .002)), rings: 1, draft: .0018 }).cover;
    if (thin) { lathe(spin, [[.055, zf(.055), .7], [.0, zf(.05) - .004, .7]], 10); return { ...out, zf, dep, cover, rb, seg }; }
    // hub: stepped cone, drive pegs and the big anodised nut with its locking insert
    const z0 = zf(.052); lathe(spin, [[.0535, z0, .7], [.0525, z0 + .0016, .9], [.0500, z0 + .0022, 1], [.0465, z0 + .0010, .9], [.0440, z0 - .0050, .5], [.0380, z0 - .0060, .4]], q(48, 16));
    if (hi) { const p = new Build(); lathe(p, [[.0032, z0 + .001, .5, g3(.6)], [.0032, z0 + .0040, 1, g3(.6)], [.0024, z0 + .0048, 1, g3(.6)], [0, z0 + .005, 1, g3(.6)]], 8, { x: .0495 }); metal.rep(p, 10, P / 2); }
    const an = k ? [.10, .22, 1.3] : [1.9, .05, .03], an_ = [1.9, .05, .03], nt = an_ || an, cr = hi ? ngon(24, .0375, 0, .0335) : ngon(8, .036); prism(hi ? metal : spin, cr, [[1, z0 - .008, .4], [1, z0 + .0125, 1], [.955, z0 + .0145, 1]], 0, 0, hi ? nt : [30, .6, .4], !hi);
    if (hi) { lathe(metal, [[.0360, z0 + .0144, 1, nt], [.0310, z0 + .0150, 1, nt], [.0265, z0 + .0215, 1, nt], [.0245, z0 + .0225, 1, nt], [.0222, z0 + .0215, .9, nt], [.0215, z0 + .0120, .5, nt], [.0150, z0 + .0110, .35, g3(.22)], [.0145, z0 + .0165, .9, g3(.8)], [.0125, z0 + .0180, 1, g3(.8)], [.0060, z0 + .0182, 1, g3(.8)], [.0050, z0 + .0120, .3, g3(.1)], [0, z0 + .0120, .2, g3(.1)]], 40); const l = new Build(); prism(l, [[.021, -.0022], [.0245, -.0022], [.0245, .0022], [.021, .0022]], [[1, z0 + .012, .5], [1, z0 + .0232, 1]], 0, 0, g3(.9)); metal.rep(l, 6); }
    if (hi) valve(metal, Rl - .026, zb - .034, P / 2);
  } else if (id === 'marauder') {
    zf = conc(.046, 1.0); const N = 5, P = TAU / N, hw = (r) => lerp(.0395, .0275, smooth(.07, .20, r)) + .004 * smooth(.20, rb, r), pa = .098, pb = rb - .022, pe = .0095, dark = g3(.040), bv = .0022, fp = (r, d) => min(d - pe, r - pa, pb - r), dl = .00015;
    rim(spin, Rl, zl, W, zb, rb, seg, lod, { col: g3(.09), lip: g3(1) });
    const lug = { c: 0, r0: .0572 - .0135, r1: .0572 + .0135, h: (r) => .0135 / r, p0: 2, p1: 2, n: 8, plain: 1, back: () => zf(.05) - .004 };
    cover = face(spoke, { ...opt, N, ra: .030, wins: [...(hi ? [lug] : []), { c: P / 2, r0: .083, r1: r1 - .002, h: (r) => P / 2 - hw(r) / r, p0: 2.4, p1: 4.5, arc: 1, n: q(18, 4, 3) }], z: zf, hard: true, bv, bz: .0018, E: [[0, bv - dl, bv + dl, pe - dl, pe + dl * 3, pe + .0022], [0, pe - .0004, pe + .0004], [0]][lod], mid: hi ? 1 : 0, rx: hi ? [pa - dl, pa + dl, pa + .0022, pb - .0022, pb - dl, pb + dl] : [], step: q(.020, .07, .2), rings: 2, draft: .003,
      feat: (r, d) => hi && fp(r, d) > 0 ? -.0055 * smooth(0, .0022, fp(r, d)) - .0015 * smooth(.002, .02, fp(r, d)) : 0, col: (r, d) => fp(r, d) > (hi ? 0 : -.0002) && lod < 2 ? dark : WHITE, wcol: () => dark, ao: (r, d) => lerp(.72, 1, smooth(.06, .18, r)) * (fp(r, d) > .001 ? lerp(.55, .9, sat(fp(r, d) / .012)) : 1), wao: [.9, .55, .16] }).cover;
    if (!hi && !thin) lathe(spin, [[.034, zf(.034) + .001, .9, g3(.05)], [0, zf(.03) + .004, 1, g3(.05)]], 12); if (thin) { lathe(spin, [[.032, zf(.03), .9, g3(.05)], [0, zf(.03) + .004, 1, g3(.05)]], 8); return { ...out, zf, dep, cover, rb, seg }; }
    if (hi) {
      lugs(metal, 5, .0572, zf(.0572) - .0225, zf(.0572), { h: .0235, rad: .0134, lip: g3(1.5), seat: g3(.5), hex: .0110 });
      const z0 = zf(.032); lathe(metal, [[.0335, z0 - .003, .4, g3(.5)], [.0335, z0 + .0018, .9, g3(1.2)], [.0322, z0 + .0030, 1, g3(1.2)], [.0300, z0 + .0030, 1, g3(1.2)], [.0292, z0 + .0018, .8, g3(.03)], [.0200, z0 + .0034, 1, g3(.03)], [.0100, z0 + .0042, 1, g3(.03)], [0, z0 + .0044, 1, g3(.03)]], 40);
      for (const s of [0, 1]) letters(metal, 'V', .0150, (x, y) => [x * 1.7, y * .8 + .005 - s * .0095, z0 + .0050 - (x * x * 2.9 + y * y) * 4], g3(1.4), () => [0, 0, 1]);
      valve(metal, Rl - .027, zb - .040, P / 2);
    }
  } else if (id === 'kite') {
    zf = (r) => { const t = sat((rb - r) / (rb - .05)); return zb - cc * sin(t * PI / 2) ** .9 + .006 * sin(t * PI) ** 2; }; const N = 8, P = TAU / N, hw = (r) => lerp(.0150, .0112, smooth(.075, .16, r)) + .0035 * smooth(.17, rb, r), tw = (r) => -.36 * smooth(.055, rb + .06, r) ** 1.0 - .9 * (r - .07) * 0, rh = .072;
    rim(spin, Rl, zl, W, zb, rb, seg, lod, { col: GUN });
    cover = face(spoke, { ...opt, col: () => GUN, N, ra: hi ? rh : .02, tw, wins: [{ c: P / 2, r0: .0815, r1, h: (r) => P / 2 - hw(r) / r, p0: 2.3, p1: 4, arc: 1, n: q(16, 4, 3) }], z: zf, bv: .0075, bz: .0062, E: hi ? [0, .0030, .0075] : [0], mid: hi ? 1 : 0, step: q(.011, .06, .2), ao: (r, d) => lerp(.70, 1, smooth(.06, .16, r)) * lerp(.85, 1, sat(d / .004)), rings: 2, draft: .0035 }).cover;
    if (thin) return { ...out, zf, dep, cover, rb, seg };
    if (hi) {
      const lug = { c: 0, r0: .0501 - .0128, r1: .0501 + .0128, h: (r) => .0128 / r, p0: 2, p1: 2, n: 8, plain: 1, back: () => zf(.05) - .004 };
      face(spin, { ...opt, N: 5, ra: .027, rb: rh, wins: [lug], z: zf, bv: .003, bz: .0022, E: [0, .0015, .003], mid: 3, step: .009, rings: 2, phase: .2, col: () => GUN, ao: () => .85 });
      lugs(metal, 5, .0501, zf(.0501) - .0205, zf(.0501), { h: .0225, rad: .0127, seat: g3(.15), col: g3(.12), phase: .2, hex: .0104 });
      const z0 = zf(.03) - .001; lathe(metal, [[.0290, z0 - .003, .4, g3(.12)], [.0290, z0 + .0030, .9, g3(.12)], [.0275, z0 + .0045, 1, g3(.12)], [.0250, z0 + .0046, 1, g3(.9)], [.0240, z0 + .0036, .8, [1.6, .10, .02]], [.0120, z0 + .0050, 1, [1.6, .10, .02]], [0, z0 + .0054, 1, [1.6, .10, .02]]], 36); letters(metal, 'A', .017, (x, y) => [x, y, z0 + .0062], g3(1.5), () => [0, 0, 1]);
      valve(metal, Rl - .027, zb - .032, P / 2 - .3);
    } else lathe(spin, [[.03, zf(.03) + .003, .9, g3(.5)], [0, zf(.03) + .006, 1, g3(.5)]], 10);
  } else if (id === 'ridge') {
    zf = (r) => { const t = sat((rb - .014 - r) / (rb - .014 - .06)); return zb - .004 - cc * smooth(0, 1, t); }; const N = 6, P = TAU / N, hw = (r) => lerp(.0250, .0215, smooth(.08, .15, r)) + .006 * smooth(.15, rb, r), rr = rb - .012, pa = .110, pb = rr - .024, bv = .0045, fp = (r, d) => min(d - .0085, r - pa, pb - r);
    r1 = rr - .012; rim(spin, Rl, zl, W, zb, rb, seg, lod, { col: SATIN });
    const lug = { c: 0, r0: .0698 - .0140, r1: .0698 + .0140, h: (r) => .0140 / r, p0: 2, p1: 2, n: 8, plain: 1, back: () => zf(.07) - .004 };
    cover = face(spoke, { ...opt, N, ra: .040, rb: hi ? rr : rb, wins: [...(hi ? [lug] : []), { c: P / 2, r0: .092, r1, h: (r) => P / 2 - hw(r) / r, p0: 3, p1: 5, arc: 1, n: q(14, 4, 3) }], z: zf, bv, bz: .0036, E: hi ? [0, bv, .0085, .0135] : [0], mid: hi ? 1 : 0, rx: hi ? [pa, pa + .005, pb - .005, pb] : [], step: q(.013, .06, .2), col: () => SATIN, feat: (r, d) => hi && fp(r, d) > 0 ? -.0060 * smooth(0, .005, fp(r, d)) : 0, ao: (r, d) => lerp(.72, 1, smooth(.06, .15, r)) * (fp(r, d) > .002 ? .7 : 1), rings: 2, draft: .003 }).cover;
    if (thin) return { ...out, zf, dep, cover, rb, seg };
    // bolted ring clamping the bead
    if (hi) {
      const zt = zl + .0035, ro = Rl + .0015, r_i = rr - .003; lathe(metal, [[ro - .004, zl - .010, .4, g3(.10)], [ro, zl - .006, .6, g3(.10)], [ro, zt - .0025, .9, g3(.10)], [ro - .0025, zt, 1, g3(.10)], [r_i + .0050, zt, 1, g3(.10)], [r_i + .0006, zt - .0044, .8, g3(.10)], [r_i, zf(r_i) - .003, .4, g3(.10)]], seg);
      const s = new Build(), rm = (ro + r_i) / 2 + .001; lathe(s, [[.0066, zt, .55, g3(.7)], [.0064, zt + .0013, 1, g3(.7)], [.0052, zt + .0014, .9, g3(.7)]], 9, { x: rm }); prism(s, ngon(6, .0050, .3), [[1, zt + .001, .6], [1, zt + .0055, 1]], rm, 0, g3(.85)); metal.rep(s, 24, P / 8);
      lugs(metal, 6, .0698, zf(.0698) - .0205, zf(.0698), { h: .0245, rad: .0139, seat: g3(.10), hex: .0112, col: g3(.14) });
      const z0 = zf(.05); lathe(metal, [[.0430, z0 - .002, .4, g3(.09)], [.0430, z0 + .014, .9, g3(.09)], [.0412, z0 + .0160, 1, g3(.09)], [.0360, z0 + .0166, 1, g3(.09)], [.0350, z0 + .0156, .8, g3(.09)], [.0130, z0 + .0164, .95, g3(.09)], [.0120, z0 + .0190, 1, g3(.5)], [0, z0 + .0200, 1, g3(.5)]], 40); const c = new Build(); prism(c, ngon(6, .0036), [[1, z0 + .015, .5], [1, z0 + .0185, 1]], .0250, 0, g3(.7)); metal.rep(c, 6, P / 2); valve(metal, Rl - .030, zb - .038, P / 2);
    } else { lathe(spin, [[Rl + .0015, zl, .8], [Rl - .002, zl + .0035, 1], [rr, zl + .0035, 1], [rr - .003, zb - .008, .6]], seg); lathe(spin, [[.043, zf(.05), .6], [.043, zf(.05) + .016, 1], [0, zf(.05) + .018, 1]], 12); }
  } else {
    // laced wire: rim well, two crossing rows from the nose of the hub and two from its rear flange
    zf = (r) => lerp(zb - .012, zb + .008, sat((rb - r) / (rb - .03))); const zi = -(W - .015), rw = Rl - .0345, z1 = zb - .012, SB = spoke, seg2 = q(72, 24, 14);
    rim(spin, Rl, zl, W, zb, rb, seg2, lod, { wire: true }); if (lod === 2) { /* lip and barrel already there */ } else lathe(spin, lod ? [[rb, zb, .8], [Rl - .02, zb - .014, .7], [rw, zb - .036, .5], [rw, zi + .05, .3], [Rl - .004, zi, .4]] : [[rb, zb, .8], [Rl - .0135, zb - .0060, .85], [Rl - .0185, zb - .0085, .85], [Rl - .0205, zb - .0125, .8], [Rl - .0215, zb - .0200, .72], [Rl - .0235, zb - .0250, .66], [rw + .0030, zb - .0330, .6], [rw, zb - .0400, .52], [rw, zi + .065, .40], [rw + .004, zi + .056, .34], [Rl - .0215, zi + .036, .3], [Rl - .0195, zi + .012, .3], [Rl - .010, zi + .003, .5], [Rl - .002, zi, .6], [Rl, zi + .006, .5]], seg);
    const zn = zb + .004, rows = [[36, .0305, zn - .006, rw + .0005, zb - .056, .92, 0], [36, .0530, zn - .082, rw + .0075, zb - .0295, .62, .5]], sides = q(6, 3, 0);
    for (const [n, ha, hz, ra, rz, lean, ph] of rows) for (let i = 0; i < n; i += q(1, 1, 1)) { const s = i % 2 ? 1 : -1, tr = (i + ph) / n * TAU, th = tr + s * lean, A = [ha * cos(th), ha * sin(th), hz + s * .0022], B = [ra * cos(tr), ra * sin(tr), rz + s * .0035]; if (lod === 2) { if (i % 3) continue; const o = SB.a.length, w = .0028; for (const [p, d] of [[A, -1], [A, 1], [B, -1], [B, 1]]) SB.v(p[0] - d * sin(tr) * w, p[1] + d * cos(tr) * w, p[2], 0, .6, .8, .8, g3(1.6)); SB.quad(o, o + 1, o + 2, o + 3); continue; } const M = [0, 1, 2].map((e) => lerp(A[e], B[e], .90)); if (lod) tube(SB, A, B, .0019, .0019, 3, .6, .7); else { tube(SB, A, M, .00165, .00165, sides, .62, .95); tube(SB, M, B, .0027, .0030, 6, 1, .7, [1, .93, .80]); } }
    cover = () => .13;
    lathe(spin, lod ? [[.056, zn - .10, .3], [.056, zn - .078, .5], [.034, zn - .06, .5], [.032, zn, .9], [.02, zn + .012, 1], [0, zn + .02, 1]] : [[.050, zn - .110, .2], [.0575, zn - .092, .35], [.0575, zn - .0775, .6], [.0545, zn - .0745, .6], [.0390, zn - .0690, .42], [.0315, zn - .0560, .42], [.0290, zn - .0300, .55], [.0300, zn - .0130, .7], [.0338, zn - .0095, .9], [.0338, zn - .0020, 1], [.0318, zn, 1], [.0265, zn + .0005, .8]], q(40, 10, 6), { crease: .5 });
    if (lod === 0) {
      lathe(metal, [[.0270, zn - .002, .4], [.0272, zn + .0060, .8], [.0262, zn + .0085, 1], [.0225, zn + .0105, .95], [.0215, zn + .0150, .95], [.0205, zn + .0200, 1], [.0170, zn + .0245, 1], [.0110, zn + .0275, 1], [.0100, zn + .0268, .9], [.0050, zn + .0282, 1], [0, zn + .0285, 1]], 36);
      // two swept ears
      const ear = new Build(), ns = 11, nr = 12; for (let i = 0; i < ns; i++) { const t = i / (ns - 1), x = lerp(.012, .0625, sin(t * PI / 2)), w = lerp(.0120, .0165, smooth(0, .8, t)) * sqrt(max(0, 1 - max(0, (x - .047) / .0157) ** 2)) + .0003, th = lerp(.0058, .0034, t) * sqrt(max(0, 1 - max(0, (x - .055) / .0078) ** 2)) + .0002, z = zn + .0145 + .0135 * (x / .0625) ** 1.7 * 1.0; for (let j = 0; j <= nr; j++) { const a = j / nr * TAU, c = cos(a), s = sin(a), ex = (v) => Math.sign(v) * abs(v) ** .8, tip = smooth(.80, 1, t), nz = s * (1 - tip * .6), ny = c * (th / w) * 1.4 + c * tip * .3, nx = tip * .9 - .3 * nz, l = hypot(nx, ny, nz); ear.v(x + tip * 0, ex(c) * w + x * .06, z + ex(s) * th, nx / l, ny / l, nz / l, lerp(.7, 1, t)); } }
      for (let i = 0; i < ns - 1; i++) for (let j = 0; j < nr; j++) { const a = i * (nr + 1) + j; ear.quad(a, a + 1, a + nr + 1, a + nr + 2); } metal.rep(ear, 2, .5); valve(metal, Rl - .034, zb - .045, .1);
    } else if (lod === 1) prism(spin, [[-.06, -.012], [.06, -.012], [.06, .012], [-.06, .012]], [[1, zn + .012, .8], [1, zn + .024, 1]]);
    return { ...out, zf, dep: () => .07, cover, rb, seg, wire: true, zn };
  }
  return { ...out, zf, dep, cover, rb, seg };
}

// ---------------------------------------------------------------- the wider market
/** Everything a rim design needs: the lip and barrel are turned first, then the design adds a face, a hub and its hardware */
function kit(S, k, zl, W, lod, out) {
  const Rl = S.Rl[k], cc = S.cc[k], { spin, spoke, metal } = out, hi = !lod, thin = lod === 2, q = (a, b, c) => [a, b, c][lod], seg = q(72, 28, 18), dish = S.dish[k], rb = Rl - .0105 - .10 * max(0, dish - .0085), zb = zl - dish;
  const K = { S, k, Rl, W, lod, hi, thin, q, seg, rb, zb, zl, r1: rb - .004, spin, spoke, metal, zf: null, dep: (r) => lerp(S.dep[0], S.dep[1], sat((r - .06) / (rb - .06))), cover: () => 1 };
  K.conc = (r0, p = 1) => (r) => { const t = sat((rb - r) / (rb - r0)); return zb - cc * sin(t * PI / 2) ** p; };
  K.rim = (o) => rim(spin, Rl, zl, W, zb, rb, seg, lod, o);
  K.face = (o) => { const f = face(spoke, { ra: .02, rb: rb + (lod ? 0 : .0018), back: (r) => K.zf(r) - K.dep(r), step: q(.014, .06, .2), rings: 1, lod, z: K.zf, ...o }); K.cover = f.cover; };
  /** n nuts on pitch radius r, let into a pad of radius R; the face starts at R in the full model */
  K.nuts = (n, r, R, col, o = {}) => {
    if (!hi) return; const rad = o.rad || .0124, lug = { c: 0, r0: r - rad, r1: r + rad, h: (x) => rad / x, p0: 2, p1: 2, n: 8, plain: 1, back: () => K.zf(r) - .004 };
    face(spin, { N: n, ra: o.ra ?? .024, rb: R, wins: [lug], z: K.zf, back: (x) => K.zf(x) - .02, bv: .003, bz: .0022, E: [0, .0015, .003], mid: 3, step: .010, n: 10, rings: 2, phase: o.ph || 0, col: () => col, ao: () => .88 });
    lugs(metal, n, r, K.zf(r) - .0190, K.zf(r), { h: .0205, rad, hex: .0100, seat: g3(.2), phase: o.ph || 0, ...o.nut });
  };
  /** centre cap: radius, height, main colour, badge colour and letter */
  K.cap = (r, h, col, badge, ch, o = {}) => {
    if (thin) return; const z0 = o.z ?? K.zf(r) - .001, m = o.on || (hi ? metal : spin); if (!hi) return lathe(m, [[r, z0, .8, col], [r * .94, z0 + h, 1, col], [0, z0 + h + .001, 1, col]], 12);
    lathe(m, [[r, z0 - .003, .4, col], [r, z0 + h * .7, .9, col], [r - .0014, z0 + h, 1, col], [r * .80, z0 + h + .0002, 1, col], [r * .77, z0 + h - .0010, .8, badge], [r * .4, z0 + h + .0004, 1, badge], [0, z0 + h + .0008, 1, badge]], 36); if (ch) letters(m, ch, r * .62, (x, y) => [x, y, z0 + h + .0016], o.ink || g3(1.4), () => [0, 0, 1]);
  };
  /** race nut: toothed anodised ring, locking insert and drive pegs */
  K.lock = (r0, nt, pegs = 10) => {
    const z0 = K.zf(r0); if (thin) { lathe(spin, [[r0 + .003, z0, .7], [0, z0 + .004, .7]], 10); return; } const s = r0 / .052;
    lathe(spin, [[r0 + .0015, z0, .7], [r0 + .0005, z0 + .0016, .9], [r0 - .002, z0 + .0022, 1], [r0 - .0055, z0 + .001, .9], [r0 - .008, z0 - .005, .5], [r0 - .014, z0 - .006, .4]], q(48, 16));
    if (hi && pegs) { const p = new Build(); lathe(p, [[.003, z0 + .001, .5, g3(.6)], [.003, z0 + .004, 1, g3(.6)], [0, z0 + .005, 1, g3(.6)]], 8, { x: r0 - .0025 }); metal.rep(p, pegs, .3); }
    const cr = hi ? ngon(20, .0365 * s, 0, .0325 * s) : ngon(8, .035 * s); prism(hi ? metal : spin, cr, [[1, z0 - .008, .4], [1, z0 + .0125, 1], [.955, z0 + .0145, 1]], 0, 0, hi ? nt : nt.map((v) => min(8, v * (S.dc > 3 ? 9 : .8))), !hi);
    if (hi) { lathe(metal, [[.0355 * s, z0 + .0144, 1, nt], [.0300 * s, z0 + .0150, 1, nt], [.0262 * s, z0 + .0225, 1, nt], [.0222 * s, z0 + .0225, .9, nt], [.0212 * s, z0 + .0120, .5, nt], [.0150 * s, z0 + .0110, .35, g3(.22)], [.0145 * s, z0 + .0165, .9, g3(.8)], [.0060 * s, z0 + .0182, 1, g3(.8)], [0, z0 + .0120, .2, g3(.1)]], 36); const l = new Build(); prism(l, [[.021 * s, -.0022], [.0245 * s, -.0022], [.0245 * s, .0022], [.021 * s, .0022]], [[1, z0 + .012, .5], [1, z0 + .0238, 1]], 0, 0, g3(.9)); metal.rep(l, 6); }
  };
  K.valve = (a = .3, r = Rl - .028, z = zb - .036) => hi && valve(metal, r, z, a);
  K.done = (o) => ({ ...out, zf: K.zf, dep: K.dep, cover: K.cover, rb, seg, ...o }); return K;
}
/** straight spokes: half width hw(r) either side, windows centred between them */
const between = (N, hw, r0, r1, o = {}) => ({ c: PI / N, r0, r1, h: (r) => PI / N - hw(r) / r, p0: 2.4, p1: 4, arc: 1, ...o });
const RIM = {
  // pressed steel under a clipped-on plastic cover: seven shallow slots round a soft dome
  pip(K) {
    const { q, hi, rb, zb } = K, c = [.33, .34, .36], st = g3(.022); K.zf = (r) => { const t = r / rb; return zb + .0105 - .0105 * t ** 5 + .0035 * smooth(.40, .34, t) - .0030 * smooth(.075, .045, r); };
    K.rim({ col: st, lip: g3(.06) }); K.face({ N: 7, ra: .004, wins: [{ c: 0, r0: .104, r1: .150, h: (r) => .245 - .5 * (r - .104), p0: 3.2, p1: 3.4, arc: 1, n: q(14, 4, 3) }], bv: .004, bz: .003, E: hi ? [0, .002, .004] : [0], mid: hi ? 2 : 0, step: q(.011, .06, .2), col: () => c, wcol: () => g3(.2), ao: (r) => lerp(.85, 1, smooth(.03, .10, r)) });
    if (K.thin) return K.done(); lathe(K.spin, [[rb - .004, zb - .012, .25, st], [.095, zb - .016, .35, st], [.080, zb - .004, .3, st]], K.seg);
    if (hi) { lathe(K.metal, [[.030, K.zf(.03) - .002, .5, g3(.45)], [.030, K.zf(.03) + .0008, .9, g3(.45)], [.028, K.zf(.03) + .0016, 1, g3(.45)], [0, K.zf(0) + .0020, 1, g3(.45)]], 28); letters(K.metal, 'A', .020, (x, y) => [x, y, K.zf(0) + .0030], g3(.10), () => [0, 0, 1]); K.valve(PI / 7, .127, zb - .012); } return K.done();
  },
  // painted steel disc, eight vent holes on a pressed ring, bare hub and bright nuts
  mule(K) {
    const { q, hi, rb, zb } = K, c = [.52, .51, .47]; K.zf = (r) => zb - .006 - .016 * smooth(rb - .006, rb - .030, r) + .020 * smooth(.118, .092, r) * smooth(.040, .075, r) - .004 * smooth(.066, .056, r);
    K.rim({ col: c, lip: c }); const R = .072; K.face({ N: 8, ra: hi ? R : .03, wins: [{ c: 0, r0: .108, r1: .142, h: (r) => .0175 / r, p0: 2.3, p1: 2.6, arc: 1, n: q(12, 4, 3) }], bv: .0035, bz: .0030, E: hi ? [0, .0018, .0035] : [0], mid: hi ? 2 : 0, step: q(.009, .06, .2), col: () => c, ao: (r) => lerp(.65, 1, smooth(.10, .085, r)) + .3 * smooth(.12, .15, r) });
    if (K.thin) return K.done(); K.nuts(5, .055, R, c, { rad: .0112, nut: { hex: .0104, h: .026, col: g3(1.15), seat: g3(.3), lip: g3(.5) } }); if (!hi) { const s = new Build(); prism(s, ngon(5, .009), [[1, K.zf(.055), .6], [1, K.zf(.055) + .014, 1]], .055, 0, g3(.8)); K.spin.rep(s, 5); }
    lathe(hi ? K.metal : K.spin, [[.0300, K.zf(.03) - .003, .4, g3(.35)], [.0300, K.zf(.03) + .030, .8, g3(.5)], [.0275, K.zf(.03) + .034, 1, g3(.5)], [.012, K.zf(.03) + .036, 1, g3(.5)], [0, K.zf(.03) + .036, 1, g3(.5)]], q(32, 10)); K.valve(PI / 8, .152, zb - .020); return K.done();
  },
  // flat turbine: twenty square-cut vanes, machined on top and dark between
  brik(K) {
    const { q, hi, rb, zb, r1 } = K, N = 20, dk = g3(.05); K.zf = K.conc(.06, 1.2); K.rim({ col: g3(.30), lip: g3(.95) });
    K.face({ N, ra: hi ? .070 : .02, wins: [{ c: 0, r0: .092, r1: r1 - .006, h: (r) => .46 * PI / N + .0014 / r, p0: 5, p1: 7, n: q(6, 3, 3) }], hard: true, bv: .0014, bz: .0012, E: hi ? [0, .0014] : [0], mid: 0, step: q(.03, .06, .2), wcol: () => dk, wao: [.9, .5, .2], ao: (r) => lerp(.85, 1, smooth(.08, .12, r)) });
    if (K.thin) return K.done(); if (hi) K.nuts(5, .054, .070, g3(.9), { rad: .0118, nut: { hex: .0098, lip: g3(.8) } }); K.cap(.0310, .006, g3(.9), g3(.04), 'H', { ink: g3(1.1) }); K.valve(0, r1 - .016, zb - .034); return K.done();
  },
  // slim cast alloy: nine tapering ribs with teardrop windows inside a polished lip
  lido(K) {
    const { q, hi, rb, r1 } = K, N = 9, c = g3(.95), hw = (r) => lerp(.0155, .0068, smooth(.055, .13, r)) + .004 * smooth(r1 - .02, rb, r), R = .058; K.zf = (r) => K.conc(.05, 1.1)(r) + .006 * smooth(.09, .05, r); K.rim({ col: c, lip: g3(1.25) });
    K.face({ N, ra: hi ? R : .02, wins: [between(N, hw, .066, r1 - .001, { p0: 1.8, p1: 3, n: q(14, 4, 3) })], bv: .0055, bz: .0048, E: hi ? [0, .0025, .0055] : [0], mid: hi ? 1 : 0, col: () => c, rings: 2, ao: (r) => lerp(.75, 1, smooth(.05, .11, r)) });
    if (K.thin) return K.done(); K.nuts(4, .0420, R, c, { rad: .0108, ra: .020, nut: { hex: .0094, col: g3(1.1) } }); K.cap(.0225, .010, g3(1.0), [.35, .012, .02], 'M'); K.valve(PI / 9, r1 - .012, K.zb - .032); return K.done();
  },
  // seven split spokes in satin black
  kurier(K) {
    const { q, hi, rb, r1 } = K, N = 7, c = SATIN, P = PI / N, hw = (r) => lerp(.0300, .0265, smooth(.08, .2, r)) + .004 * smooth(.18, rb, r), R = .074; K.zf = K.conc(.06, .95); K.rim({ col: c });
    K.face({ N, ra: hi ? R : .02, wins: [{ c: 0, r0: .112, r1: r1 - .008, h: (r) => lerp(.0050, .0135, (r - .112) / .09) / r, p0: 2, p1: 4, n: q(10, 3, 3) }, between(N, hw, .088, r1, { n: q(12, 4, 3) })], bv: .0045, bz: .0036, E: hi ? [0, .0045] : [0], mid: hi ? 1 : 0, col: () => c, ao: (r) => lerp(.72, 1, smooth(.06, .15, r)), rings: 1, draft: .002 });
    if (K.thin) return K.done(); K.nuts(5, .0570, R, c, { nut: { col: g3(.7), hex: .0104 } }); K.cap(.0310, .005, g3(.10), g3(.03), 'H'); K.valve(P, r1 - .014, K.zb - .036); return K.done();
  },
  // light six-spoke with a flat face; the rear sits deep inside a polished lip
  tora(K) {
    const { q, hi, rb, r1 } = K, N = 6, c = g3(1.25), hw = (r) => lerp(.0290, .0195, smooth(.06, .16, r)) + .006 * smooth(r1 - .03, rb, r), R = .070; K.zf = K.conc(.055, 1.1); K.rim({ col: c, lip: g3(1.5) });
    K.face({ N, ra: hi ? R : .02, wins: [between(N, hw, .080, r1, { p0: 2.8, p1: 4.5, n: q(16, 4, 3) })], bv: .0050, bz: .0042, E: hi ? [0, .0022, .0050, .0115] : [0], mid: hi ? 1 : 0, feat: (r, d) => hi ? -.0022 * smooth(.0105, .0135, d) * smooth(.09, .105, r) * smooth(r1 - .008, r1 - .02, r) : 0, col: () => c, rings: 2, ao: (r) => lerp(.76, 1, smooth(.06, .14, r)) });
    if (K.thin) return K.done(); K.nuts(5, .0545, R, c, { ph: PI / 5, nut: { col: [.55, .10, .55], hex: .0104, h: .030 } }); K.cap(.0285, .007, g3(.9), [.10, .02, .22], 'I'); K.valve(PI / 6, r1 - .012, K.zb - .032); return K.done();
  },
  // five-spoke muscle wheel: grey cast spokes with a raised spine in a deep chrome hoop
  sabre(K) {
    const { q, hi, rb, r1 } = K, N = 5, c = g3(.72), ch = WHITE, hw = (r) => lerp(.0310, .0200, smooth(.07, .16, r)) + .010 * smooth(r1 - .026, rb, r), R = .076; K.zf = (r) => K.conc(.05, 1.2)(r) + .010 * smooth(.10, .05, r); K.rim({ col: g3(.6), lip: ch });
    K.face({ N, ra: hi ? R : .02, wins: [between(N, hw, .084, r1, { p0: 2.2, p1: 3.6, n: q(18, 4, 3) })], bv: .010, bz: .0080, E: hi ? [0, .003, .0065, .010] : [0], mid: hi ? 1 : 0, col: (r, d) => hi && d > .0098 && r > .08 ? ch : c, rings: 2, ao: (r, d) => lerp(.7, 1, smooth(.06, .13, r)) * lerp(.7, 1, sat(d / .006)) });
    if (K.thin) return K.done(); K.nuts(5, .0572, R, g3(.42), { ph: PI / 5, rad: .0130, nut: { hex: .0110, h: .030, col: g3(1.3), lip: g3(1.2) } }); const z0 = K.zf(.03); lathe(hi ? K.metal : K.spin, [[.0340, z0 - .003, .4, g3(1.1)], [.0340, z0 + .010, .8, g3(1.1)], [.0315, z0 + .020, 1, g3(1.1)], [.0240, z0 + .026, 1, g3(1.1)], [.0225, z0 + .0255, .8, [.02, .09, .04]], [0, z0 + .0285, 1, [.02, .09, .04]]], q(36, 10)); if (hi) letters(K.metal, 'C', .018, (x, y) => [x, y, z0 + .0294], g3(1.3), () => [0, 0, 1]); K.valve(PI / 5, r1 - .012, K.zb - .032); return K.done();
  },
  // white gravel wheel: ten thick stubby spokes that shrug off stones
  kestrel(K) {
    const { q, hi, rb, zb, r1 } = K, N = 10, c = [.80, .79, .74], hw = (r) => lerp(.0170, .0130, smooth(.08, .13, r)) + .005 * smooth(r1 - .02, rb, r), R = .076; K.zf = (r) => K.conc(.07, 1)(r) - .012 * smooth(.080, .060, r); K.rim({ col: c, lip: c });
    K.face({ N, ra: hi ? R : .02, wins: [between(N, hw, .100, r1 - .006, { p0: 2.6, p1: 3.2, n: q(12, 4, 3) })], bv: .0065, bz: .0050, E: hi ? [0, .003, .0065] : [0], mid: hi ? 1 : 0, col: () => c, rings: 2, wao: [.7, .4, .14], ao: (r) => lerp(.66, 1, smooth(.062, .09, r)) });
    if (K.thin) return K.done(); K.nuts(5, .0545, R, c, { ph: PI / 5, nut: { col: [.85, .55, .06], hex: .0108, h: .032, seat: g3(.4) } }); K.cap(.0290, .012, g3(.10), g3(.05), null, { z: K.zf(.029) }); K.valve(PI / 10, r1 - .014, zb - .034); return K.done();
  },
  // forged ten twin-spokes, cut faces over black flanks
  merid(K) {
    const { q, hi, rb, r1 } = K, N = 10, dk = g3(.035), P = PI / N, gap = (r) => lerp(.0042, .0155, sat((r - .12) / (r1 - .12))), sw = (r) => lerp(.0068, .0062, sat((r - .1) / .15)), R = .076; K.zf = K.conc(.055, 1); K.rim({ col: g3(.06), lip: g3(1) });
    K.face({ N, ra: hi ? R : .02, wins: [{ c: 0, r0: .118, r1: r1 - .004, h: (r) => gap(r) / r, p0: 1.8, p1: 5, n: q(7, 3, 3) }, { c: P, r0: .092, r1, h: (r) => P - (gap(r) + 2 * sw(r)) / r, p0: 2.4, p1: 5, n: q(8, 3, 3) }], hard: true, bv: .0016, bz: .0015, E: hi ? [0, .0016] : [0], mid: 0, step: q(.028, .06, .2), wcol: () => dk, wao: [.9, .55, .16], draft: .002, ao: (r) => lerp(.72, 1, smooth(.06, .17, r)) });
    if (K.thin) return K.done(); K.nuts(5, .0572, R, g3(.85), { ph: PI / 5, nut: { col: g3(.35), hex: .0106 } }); K.cap(.0320, .005, g3(1.0), g3(.03), 'H'); K.valve(P, r1 - .018, K.zb - .038); return K.done();
  },
  // bronze forging: six spokes that fork towards the rim
  kaze(K) {
    const { q, hi, rb, r1 } = K, N = 6, c = [9.5, 5.4, 2.0], P = PI / N, half = (r) => lerp(.0205, .0600, smooth(.095, r1, r) ** 1.05), arm = .0092, R = .074; K.zf = K.conc(.055, .95); K.rim({ col: c.map((v) => v * .55), lip: c });
    K.face({ N, ra: hi ? R : .02, wins: [{ c: 0, r0: .138, r1: r1 - .002, h: (r) => max(0, half(r) - 2 * arm + .001) / r, p0: 1.5, p1: 5, n: q(10, 4, 3) }, { c: P, r0: .086, r1, h: (r) => P - half(r) / r, p0: 2.2, p1: 4.5, arc: 1, n: q(12, 4, 3) }], bv: .0040, bz: .0034, E: hi ? [0, .0018, .0040] : [0], mid: hi ? 1 : 0, step: q(.016, .06, .2), col: () => c, rings: 1, draft: .002, ao: (r) => lerp(.72, 1, smooth(.06, .16, r)) });
    if (K.thin) return K.done(); K.nuts(5, .0572, R, c, { ph: .3, nut: { col: g3(.10), hex: .0104, h: .028 } }); K.cap(.0310, .005, g3(.07), g3(.03), 'I'); K.valve(P, r1 - .016, K.zb - .036); return K.done();
  },
  // flat eighties disc pierced by seven round holes; the rear one sits far inside its hoop
  cuneo(K) {
    const { q, hi, rb, r1 } = K, N = 7, c = [.82, .74, .56], rc = .1385, rh = .0365, R = .072; K.zf = (r) => K.conc(.07, 1)(r) + .0035 * smooth(.088, .080, r); K.rim({ col: c, lip: g3(1.15) });
    K.face({ N, ra: hi ? R : .02, wins: [{ c: 0, r0: rc - rh, r1: rc + rh, h: (r) => rh / r, p0: 2, p1: 2, arc: 1, n: q(18, 5, 4) }], bv: .0055, bz: .0055, E: hi ? [0, .0025, .0055] : [0], mid: hi ? 2 : 0, col: () => c, rings: 2, draft: .003, ao: (r) => lerp(.85, 1, smooth(.06, .1, r)) });
    if (K.thin) return K.done(); K.nuts(5, .0540, R, c, { ph: PI / 5, nut: { col: g3(1.0), hex: .0106 } }); K.cap(.0290, .010, g3(.9), g3(.04), 'T'); K.valve(PI / 7, r1 - .010, K.zb - .032); return K.done();
  },
  // nearly closed aero disc: five swept blades with thin slits, gloss black field and machined edges
  arc(K) {
    const { q, hi, rb, r1 } = K, N = 5, dk = g3(.045), P = TAU / N, tw = (r) => -.62 * smooth(.05, rb + .05, r), bl = (r, d) => d > .0062 && r > .086 && r < r1 - .014; K.zf = (r) => K.conc(.05, 1.4)(r) - .0020 * smooth(rb - .03, rb, r);
    K.rim({ col: g3(.05), lip: g3(1) }); K.face({ N, tw, wins: [{ c: 0, r0: .110, r1: r1 - .010, h: (r) => lerp(.0030, .0145, sat((r - .11) / .15) ** 1.4) / r, p0: 2, p1: 4, n: q(10, 4, 3) }, { c: P * .30, r0: .185, r1: r1 - .010, h: (r) => .0042 / r, p0: 2, p1: 2.5, n: q(7, 3, 3) }], hard: true, bv: .0018, bz: .0016, E: hi ? [0, .0018, .0060, .0064] : [0], mid: hi ? 2 : 0, step: q(.015, .06, .2), rx: hi ? [.0858, .0862, r1 - .0142, r1 - .0138] : [], feat: (r, d) => hi && bl(r, d) ? -.0024 * smooth(0, .003, min(d - .0062, r - .086, r1 - .014 - r)) : 0, col: (r, d) => (hi ? bl(r, d) : K.thin || r > .09 && r < r1 - .016) ? dk : WHITE, wcol: () => dk, wao: [.8, .4, .12] });
    if (K.thin) return K.done(); K.cap(.0520, .006, g3(.08), g3(.03), 'O', { ink: [.1, 1.1, 1.15] }); return K.done();
  },
  // beadlock: eight ribbed spokes behind a bolted clamping ring
  dunefang(K) {
    const { q, hi, thin, rb, zl, r1, Rl, seg } = K, N = 8, c = SATIN, rr = rb - .010, P = PI / N, hw = (r) => lerp(.0220, .0165, smooth(.08, .14, r)) + .006 * smooth(.15, rb, r), R = .092, fp = (r, d) => min(d - .0072, r - .112, rr - .020 - r); K.zf = (r) => K.zb - .002 - K.S.cc[0] * smooth(0, 1, sat((rr - r) / (rr - .075)));
    K.rim({ col: c }); K.face({ N, ra: hi ? R : .02, rb: hi ? rr : rb, wins: [between(N, hw, .104, rr - .010, { p0: 2.6, p1: 4.5, n: q(12, 4, 3) })], bv: .0050, bz: .0040, E: hi ? [0, .0050, .0092] : [0], mid: hi ? 1 : 0, col: () => c, feat: (r, d) => hi && fp(r, d) > 0 ? -.0050 * smooth(0, .004, fp(r, d)) : 0, rings: 2, draft: .003, ao: (r, d) => lerp(.72, 1, smooth(.08, .15, r)) * (fp(r, d) > .002 ? .7 : 1) });
    if (thin) { lathe(K.spin, [[Rl + .002, zl + .008, 1, g3(22)], [rr, zl + .008, 1, g3(22)]], 14); return K.done(); }
    const zt = zl + .010, ro = Rl + .004, ri = rr - .002, al = hi ? g3(.62) : g3(24); lathe(hi ? K.metal : K.spin, [[ro - .004, zl - .012, .4, al], [ro, zl - .006, .6, al], [ro, zt - .003, .9, al], [ro - .003, zt, 1, al], [ri + .006, zt, 1, al], [ri + .001, zt - .005, .8, al], [ri, K.zf(ri) - .004, .4, al]], seg);
    if (hi) { const s = new Build(), rm = (ro + ri) / 2 + .001; lathe(s, [[.0066, zt, .55, g3(.3)], [.0064, zt + .0013, 1, g3(.3)], [.0052, zt + .0014, .9, g3(.3)]], 8, { x: rm }); prism(s, ngon(6, .0052, .3), [[1, zt + .001, .6], [1, zt + .0062, 1]], rm, 0, g3(.14)); K.metal.rep(s, 32, P / 4); }
    K.nuts(6, .0698, R, c, { ph: .26, rad: .0136, ra: .045, nut: { hex: .0112, h: .028, col: [.75, .18, .02] } }); const z0 = K.zf(.05); lathe(hi ? K.metal : K.spin, [[.050, z0 - .004, .4, g3(.12)], [.050, z0 + .024, .9, g3(.12)], [.047, z0 + .028, 1, g3(.12)], [.020, z0 + .029, .95, g3(.12)], [.018, z0 + .033, 1, g3(.5)], [0, z0 + .034, 1, g3(.5)]], q(36, 12)); if (hi) { const s = new Build(); prism(s, ngon(6, .0038), [[1, z0 + .027, .5], [1, z0 + .0325, 1]], .034, 0, g3(.7)); K.metal.rep(s, 8); } K.valve(P, rr - .020, K.zb - .036); return K.done();
  },
  // centre-lock endurance wheel: twelve blades in natural aluminium
  talon(K) {
    const { q, hi, rb, r1 } = K, N = 12, c = [.60, .60, .62], hw = (r) => lerp(.0092, .0066, smooth(.07, .16, r)) + .004 * smooth(r1 - .024, rb, r); K.zf = K.conc(.050, .95); K.rim({ col: c, lip: g3(.85) });
    K.face({ N, ra: .052, wins: [between(N, hw, .070, r1, { p0: 2, p1: 3.4, n: q(13, 4, 3) })], bv: .0038, bz: .0034, E: hi ? [0, .0018, .0038] : [0], mid: hi ? 1 : 0, col: () => c, rings: 2, draft: .002, ao: (r) => lerp(.62, 1, smooth(.06, .15, r)) }); K.lock(.052, [.62, .42, .03]); K.valve(PI / N, r1 - .014, K.zb - .036); return K.done();
  },
  // woven blades: ten swept spokes, each with a slit window and a hooked shoulder
  zenit(K) {
    const { q, hi, rb, r1 } = K, N = 10, P = PI / N, tw = (r) => .30 * smooth(.05, rb + .04, r) ** 1.2, half = (r) => lerp(.0105, .0215, smooth(.09, r1, r)); K.zf = (r) => K.conc(.050, 1)(r) + .005 * sin(PI * sat((r - .06) / (rb - .06))) ** 2; K.rim({});
    K.face({ N, ra: .054, tw, wins: [{ c: 0, r0: .125, r1: r1 - .012, h: (r) => max(0, half(r) - .0088) / r, p0: 1.7, p1: 3, n: q(8, 3, 3) }, { c: P, r0: .076, r1, h: (r) => P - half(r) / r, p0: 1.9, p1: 4, n: q(9, 4, 3) }], hard: true, bv: .0034, bz: .0030, E: hi ? [0, .0034] : [0], mid: 0, step: q(.020, .06, .2), rings: 1, draft: .002, ao: (r) => lerp(.62, 1, smooth(.06, .17, r)) });
    if (!hi) { K.lock(.054, [.5, .05, .03]); return K.done(); } K.lock(.054, [.80, .80, .84], 12); { const s = new Build(); lathe(s, [[.0036, K.zf(rb - .012) + .0002, .7, [.9, .32, .08]], [.0030, K.zf(rb - .012) + .0014, 1, [.9, .32, .08]], [0, K.zf(rb - .012) + .0016, 1, [.9, .32, .08]]], 8, { x: rb - .006 }); K.metal.rep(s, 20, tw(rb)); } K.valve(P + tw(r1), r1 - .012, K.zb - .036); return K.done();
  },
  // featherweight black star: nine V spokes
  proto(K) {
    const { q, hi, rb, r1 } = K, N = 9, c = SATIN, P = PI / N, half = (r) => lerp(.0100, .0400, smooth(.075, r1, r)), arm = .0058; K.zf = K.conc(.052, .9); K.rim({ col: c, lip: [2.6, 2.6, 2.7] });
    K.face({ N, ra: .052, wins: [{ c: 0, r0: .100, r1: r1 - .002, h: (r) => max(0, half(r) - 2 * arm) / r, p0: 1.4, p1: 5, n: q(10, 3, 3) }, { c: P, r0: .072, r1, h: (r) => max(0, P - half(r) / r), p0: 2, p1: 5, n: q(10, 3, 3) }], bv: .0030, bz: .0026, E: hi ? [0, .0030] : [0], mid: hi ? 1 : 0, step: q(.018, .06, .2), col: () => c, rings: 1, draft: .002, ao: (r) => lerp(.62, 1, smooth(.06, .16, r)) }); K.lock(.052, [.05, .16, .75]); K.valve(P, r1 - .014, K.zb - .036); return K.done();
  },
};

const cache = {}, blurM = {};
const BLUR = { strale: [0x0d0e10, .5, .34], marauder: [0x8f9297, .9, .30], kite: [0x2b2d31, .85, .34], ridge: [0x0d0e10, .5, .36], cento: [0xc6c8cc, 1, .16] };
/** Blur discs come in eight strengths per wheel type, so cars at different speeds still share materials */
const blurMat = (id, q) => blurM[id + q] ||= (() => { const [c, m, r] = SPEC[id].blur || BLUR[id], x = carMat({ color: c, metalness: m, roughness: r, clearcoat: .6, clearcoatRoughness: .1, vertexColors: true, transparent: true, depthWrite: false, opacity: q / 8 }); x.blending = THREE.CustomBlending; x.blendSrc = THREE.SrcAlphaFactor; x.blendDst = THREE.OneMinusSrcAlphaFactor; x.blendSrcAlpha = THREE.ZeroFactor; x.blendDstAlpha = THREE.OneFactor; return x; })();

function build(id, front, lod, left) {
  const key = id + (front ? 'f' : 'r') + lod, sideKey = key + (left ? 'l' : ''); if (cache[sideKey]) return cache[sideKey];
  const h = HARD[id], k = front ? 0 : 1, S = SPEC[id], R = front ? h.rf : h.rr, W = (front ? h.wf : h.wr) / 2, Rl = S.Rl[k], T = TYRE[id], zl = W - T.ri, geo = (b) => b.tris ? b.geo() : null;
  let c = cache[key];
  if (!c) {
    const d = design(id, S, k, zl, W, lod), con = contour(T, R, W, Rl, zl), ty = tyre(id, R, W, Rl, zl, lod); let lo = 0; for (let i = 1; i < ty.p.length; i += 3) lo = min(lo, ty.p[i]);
    c = { d, parts: [] }; const s = R / -lo; for (let i = 0; i < ty.p.length; i++) if (i % 3 < 2) ty.p[i] *= s; c.parts.push([ty.geo(), tyreMat(id, front, con, R, Rl)]);
    // brake package sits as far out as the spokes let it
    const cd = { hy: .040, T: .046, ...S.cal, ...(front ? {} : S.rc) }, ro = S.ro[k]; let lim = 1; for (let r = ro - 2 * cd.hy + .014; r < ro + .016; r += .005) lim = min(lim, d.zf(r) - d.dep(r)); c.zd = lim - cd.T - (d.wire ? .024 : .008); c.cd = { ...cd, ro };
    const zm = d.wire ? d.zn - .108 : d.zf(.06) - S.dep[0] + .001, zd = c.zd, solid = d.spin.i.length;
    if (lod) { const m = lod === 1 ? 24 : 14, dc = { black: 14, machined: .5, gunmetal: 3.2, chrome: .45 }[S.m] ?? S.dc, q = d.spin; if (lod === 1) { lathe(q, [[ro, zd - .012, .5, g3(dc * .5)], [ro, zd + .012, .7, g3(dc * .6)], [S.ri, zd + .012, .6, g3(dc)], [S.rh, zd + .013, .5, g3(dc * .3)], [S.rh, zm, .4, g3(dc * .3)], [0, zm, .3, g3(dc * .3)]], m); } else lathe(q, [[Rl - .012, zd - .01, .10, g3(.3)], [ro, zd + .012, .30, g3(dc * .7)], [.02, zd + .02, .25, g3(dc * .5)]], m); }
    const rimB = d.spin, base = rimB.i.length; rimB.rep(d.spoke); const rg = rimB.geo(), slim = new THREE.BufferGeometry(); for (const a in rg.attributes) slim.setAttribute(a, rg.attributes[a]); slim.setIndex(new THREE.BufferAttribute(rg.index.array.slice(0, base), 1)); slim.boundingSphere = rg.boundingSphere; c.rim = [rg, slim]; c.parts.push([rg, finish(S)]);
    if (!lod) { c.parts.push([d.metal.geo(), mat(d.wire ? 'chrome' : 'alu')]); const b = new Build(); disc(b, S.ri, ro, zd, zm, S.rh, { hat: S.hat, rust: S.rust, pins: S.rust ? 0 : 10, thick: d.wire ? .0095 : .014, vanes: d.wire ? 0 : 48 }); if (!d.wire) { const w = new Build(); lathe(w, [[Rl - .0318, -W * .45, .25], [Rl - .0360, -W * .45, .3], [Rl - .0360, -W * .45 - .018, .2]], 14, { a0: 1.1, a1: 1.7, col: g3(1.1) }); b.rep(w); } c.parts.push([b.geo(), discMat(S.disc, S.ri, ro)]); }
    if (lod < 2) { // blurred spokes: the same turned surface, as opaque as the spokes are wide
      const b = new Build(), n = 12, prof = []; for (let i = 0; i <= n; i++) { const r = lerp(d.rb, d.wire ? .034 : .044, i / n); prof.push([r, d.zf(r) + (d.wire ? -.004 - .030 * sin(i / n * PI) : .0015), lerp(1, .7, i / n)]); } lathe(b, prof, lod ? 24 : 48, { crease: PI }); const g = b.geo(), A = new Float32Array(g.attributes.ao.count * 4), sg = (lod ? 24 : 48) + 1; for (let i = 0; i < A.length / 4; i++) { const r = prof[Math.floor(i / sg)][0], q = d.cover(r); A.set([1, 1, 1, min(1, q ** .45 * 1.05) * (r < .07 ? .5 : 1)].map((v, j) => j < 3 ? v * (.86 + .14 * sin(r * 700)) : v), i * 4); } g.setAttribute('color', new THREE.BufferAttribute(A, 4)); c.blur = g;
    }
    cache[key] = c;
  }
  // the parts that do not turn: caliper on the trailing side at the front, leading side at the rear
  const still = new Build();
  if (lod < 2) { const ang = (front !== !!left ? PI : 0), zd = c.zd, sh = .0; caliper(still, { ...c.cd, zd, ang, lod }); const ro = c.cd.ro, rs = min(ro + .012, Rl - .034), dk = g3(.045), s = new Build(); lathe(s, [[rs, zd - .034, .5, dk], [rs - .002, zd - .029, .5, dk], [rs - .010, zd - .030, .4, dk], [.10, zd - .030, .3, dk], [.095, zd - .020, .3, dk], [.03, zd - .020, .2, dk]], lod ? 14 : 30); if (!lod) lathe(s, [[.050, -W * .98, .3, dk], [.052, zd - .035, .2, dk]], 16); still.rep(s); }
  return cache[sideKey] = { ...c, still: geo(still) };
}

/** One corner of a car.  left: build for the car's left side, where the whole group is turned half round so that lettering still reads; only the caliper changes sides. */
export function makeWheel(id, front, lod = 0, left = false) {
  const c = build(id, !!front, lod, left), g = new THREE.Group(), spin = new THREE.Group(), still = new THREE.Group(); spin.name = 'spin'; still.name = 'still'; let rimMesh;
  const add = (p, geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  c.parts.forEach(([geo, m]) => { const o = add(spin, geo, m); if (geo === c.rim[0]) rimMesh = o; }); if (c.still) add(still, c.still, mat('caliper'));
  let bl; if (c.blur) { bl = add(spin, c.blur, blurMat(id, 1)); bl.castShadow = false; bl.visible = false; }
  g.add(spin, still); Object.assign(g.userData, { spin, still, blur(k) { if (!bl) return; const q = round(sat(k) * 8); bl.visible = q > 0; if (q) bl.material = blurMat(id, q); const geo = c.rim[q > 6 ? 1 : 0]; if (rimMesh.geometry !== geo) rimMesh.geometry = geo; } }); return g;
}
