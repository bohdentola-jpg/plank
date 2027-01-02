// Track builder. Turns a list of pieces (see maps.js) into:
//   samples  – centre line, one frame per metre, used for progress/camera/steering help
//   buckets  – raw vertex arrays for rendering (road, curb, paint, mesh)
//   tris     – collision triangles
//   obstacles, decor – things main.js animates
// No three.js in here so the balance simulator can run it in plain Node.

import { Land, edge } from './land.js';

// A "metre" on the counter is 1.75 car-scale units, as in the ad (which is why everything there looks so fast).
// Lengths, gaps and drops in maps.js are counter metres; widths, heights of walls and the cars themselves are units.
export const UNIT = 1.75;

const DEG = Math.PI / 180;
const smooth = t => t * t * (3 - 2 * t);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export const RIM = {
  pink: 0xdd2874, orange: 0xf7a92f, yellow: 0xffe04d, lime: 0xc3f964, green: 0x4fd07a,
  purple: 0x9a7bf0, violet: 0xc77bea, cyan: 0x53d6f2, blue: 0x4f8df5, red: 0xf2564a,
  white: 0xf6f8ff, gold: 0xe9b64c, sand: 0xf0b978, teal: 0x2fc7ad, ice: 0x9fdcff, hot: 0xff3fa4,
};

const hex = h => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255].map(c => Math.pow(c, 2.2));

class Bucket {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.uv = []; this.idx = []; }
  v(p, n, c, u, v) {
    this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]);
    this.col.push(c[0], c[1], c[2]); this.uv.push(u, v);
    return this.pos.length / 3 - 1;
  }
  quad(a, b, c, d) { this.idx.push(a, b, c, a, c, d); }
}

export function frame(x, y, z, yaw, pitch, bank = 0) {
  const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  const f = [-sy * cp, sp, -cy * cp], r0 = [cy, 0, -sy];
  const u0 = [r0[1] * f[2] - r0[2] * f[1], r0[2] * f[0] - r0[0] * f[2], r0[0] * f[1] - r0[1] * f[0]];
  const cb = Math.cos(bank), sb = Math.sin(bank);
  const r = [0, 1, 2].map(i => r0[i] * cb + u0[i] * sb), u = [0, 1, 2].map(i => u0[i] * cb - r0[i] * sb);
  return { x, y, z, yaw, pitch, bank, f, r, u, s: 0, solid: true, w: 7 };
}

const at = (F, x, y, z = 0) => [
  F.x + F.r[0] * x + F.u[0] * y + F.f[0] * z,
  F.y + F.r[1] * x + F.u[1] * y + F.f[1] * z,
  F.z + F.r[2] * x + F.u[2] * y + F.f[2] * z,
];
const dir = (F, x, y, z = 0) => [
  F.r[0] * x + F.u[0] * y + F.f[0] * z,
  F.r[1] * x + F.u[1] * y + F.f[1] * z,
  F.r[2] * x + F.u[2] * y + F.f[2] * z,
];

export class Track {
  constructor(map) {
    this.map = map;
    this.samples = [];
    this.buckets = { road: new Bucket(), curb: new Bucket(), paint: new Bucket(), mesh: new Bucket() };
    this.P = []; this.N = [];
    this.obstacles = []; this.decor = [];
    this.cur = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, s: 0, a: 0 }; // s = metres over the ground (the score), a = metres of road surface (textures)
    this.rainbow = !!map.rainbow;
    this.startS = 0; this.finishS = 0;
    this.marks = [];
    for (const p of map.pieces) { this.marks.push(this.cur.s); this[p[0]](p[1] || {}); }
    const last = this.samples[this.samples.length - 1];
    this.length = this.finishS - this.startS; this.metres = this.length / UNIT; this.bump = map.level > 1 ? 1 - .2 / (1 + this.metres / 1500) : .8; // speed left after hitting an obstacle: long maps have more of them
    this.endS = last.s;
    this.land = map.land ? new Land(this, map.land) : null;
    this.P = new Float32Array(this.P); this.N = new Float32Array(this.N);
  }

  // ---- centre line -------------------------------------------------------
  // prof: [[length, pitchDeg at the end, turnDeg], ...]
  _frames(prof, o = {}) {
    const c = this.cur, out = [];
    let pitch = o.pitch !== undefined ? o.pitch * DEG : c.pitch;
    const push = (bank) => { const F = frame(c.x, c.y, c.z, c.yaw, pitch, bank); F.s = c.s; F.a = c.a; F.w = o.w || 7; out.push(F); };
    push(0);
    for (const [len0, p1d, turn = 0] of prof) {
      const len = UNIT * Math.max(len0, Math.abs(turn) / (this.map.bend || .8)); // never tighter than this many degrees per metre
      const n = Math.max(1, Math.round(len)), ds = len / n, p0 = pitch, p1 = p1d * DEG, y0 = c.yaw;
      const bk = clamp(turn / len * 19 * (o.bank ?? 1), -32, 32) * DEG;
      for (let i = 1; i <= n; i++) {
        const t = i / n, tm = (i - .5) / n;
        const pm = p0 + (p1 - p0) * smooth(tm), ym = y0 + turn * DEG * smooth(tm);
        c.x += -Math.sin(ym) * Math.cos(pm) * ds; c.y += Math.sin(pm) * ds; c.z += -Math.cos(ym) * Math.cos(pm) * ds;
        c.s += ds * Math.cos(pm); c.a += ds; pitch = p0 + (p1 - p0) * smooth(t); c.yaw = y0 + turn * DEG * smooth(t);
        push(bk * Math.sin(Math.PI * t) ** 1.0);
      }
    }
    c.pitch = pitch;
    for (const F of out) this.samples.push(F);
    return out;
  }

  // drop rings that add nothing, keeps meshes light
  _thin(fr, maxStep = 6) {
    const out = [fr[0]]; let L = fr[0];
    for (let i = 1; i < fr.length; i++) {
      const F = fr[i], nx = fr[i + 1];
      if (!nx || F.s - L.s >= maxStep || Math.abs(nx.pitch - L.pitch) + Math.abs(nx.yaw - L.yaw) + Math.abs(nx.bank - L.bank) > 1.6 * DEG) { out.push(F); L = F; }
    }
    return out;
  }

  // ---- mesh helpers ------------------------------------------------------
  // pts go clockwise seen from behind, so normals point outwards
  _sweep(fr, pts, { bucket = 'paint', color = 0xffffff, smoothN = false, collide = false, uv = null, colorFn = null }) {
    const B = bucket && this.buckets[bucket], m = pts.length - 1, col = hex(color);
    const sn = []; // strip normals
    for (let j = 0; j < m; j++) { const dx = pts[j + 1][0] - pts[j][0], dy = pts[j + 1][1] - pts[j][1], l = Math.hypot(dx, dy) || 1; sn.push([-dy / l, dx / l]); }
    const pn = (j, k) => { // normal of strip j at point k
      if (!smoothN) return sn[j];
      const a = sn[Math.max(0, k - 1)], b = sn[Math.min(m - 1, k)], x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1;
      return [x / l, y / l];
    };
    for (let j = 0; j < m; j++) {
      const A = pts[j], C = pts[j + 1], na = pn(j, j), nb = pn(j, j + 1);
      let pa, pb, ia, ib, NA, NB;
      fr.forEach((F, i) => {
        const a = at(F, A[0], A[1]), b = at(F, C[0], C[1]), Na = dir(F, na[0], na[1]), Nb = dir(F, nb[0], nb[1]);
        let va, vb;
        if (B) {
          const ua = uv ? uv(A, F, j, 0) : [0, 0], ub = uv ? uv(C, F, j, 1) : [0, 0];
          va = B.v(a, Na, colorFn ? colorFn(A, F) : col, ua[0], ua[1]);
          vb = B.v(b, Nb, colorFn ? colorFn(C, F) : col, ub[0], ub[1]);
          if (i) B.quad(ia, ib, vb, va);
        }
        if (collide && i) { this._tri(pa, pb, b, NA, NB, Nb); this._tri(pa, b, a, NA, Nb, Na); }
        pa = a; pb = b; ia = va; ib = vb; NA = Na; NB = Nb;
      });
    }
  }

  _tri(a, b, c, na, nb, nc) { this.P.push(...a, ...b, ...c); this.N.push(...na, ...nb, ...nc); }

  // closes the front/back of a slab whose top is a left-to-right profile
  _cap(F, top, bottomY, color, back) {
    const B = this.buckets.paint, col = hex(color), n = dir(F, 0, 0, back ? -1 : 1);
    for (let j = 0; j < top.length - 1; j++) {
      const [x0, y0] = top[j], [x1, y1] = top[j + 1];
      if (x1 - x0 < 1e-4) continue;
      const a = at(F, x0, Math.min(bottomY, y0)), b = at(F, x1, Math.min(bottomY, y1)), c = at(F, x1, y1), d = at(F, x0, y0);
      const q = back ? [a, b, c, d] : [b, a, d, c];
      const id = q.map(p => B.v(p, n, col, 0, 0)); B.quad(...id);
      this._tri(q[0], q[1], q[2], n, n, n); this._tri(q[0], q[2], q[3], n, n, n);
    }
  }

  _roadColor(w) {
    if (!this.rainbow) return null;
    return (pt, F) => {
      const h = .84 - clamp((pt[0] / w + .5), 0, 1) * .84; // violet -> red, left to right like the ad
      const f = (n) => { const k = (n + h * 12) % 12; return .56 - .32 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
      return [f(0) * .96, f(8) * .94, f(4) * .98].map(c => Math.pow(c, 2.2));
    };
  }

  // ---- pieces ------------------------------------------------------------
  start(o) { // flat apron behind the slingshot, then the drop
    const c = this.cur; c.z = 34; c.s = c.a = -34; // deck behind the posts
    this.road({ rim: o.rim, rims: o.rims, w: o.w || 7, prof: [[34 / UNIT, 0], ...o.prof] }); this.openS = c.s;
  }

  road(o) {
    const w = o.w || 7, rim = o.rim ?? RIM.pink, fr = this._frames(o.prof, { ...o, w });
    if (o.ring) this._ring(fr, o.ring);
    this._roadMesh(fr, w, rim, o.rims);
    if (o.sweep) for (const k of [].concat(o.sweep)) this._sweeper(fr, k, w);
    if (o.pend) for (const k of [].concat(o.pend)) this._pend(fr, k, w);
    return fr;
  }

  // rims: [[metres from the start line or piece start, colour], ...] fades from one colour to the next
  _blend(rims, s0) {
    const K = rims.map(([s, c]) => [s * UNIT + s0, hex(c)]);
    return (pt, F) => { let i = 0; while (i < K.length - 2 && F.s > K[i + 1][0]) i++; const [a, A] = K[i], [b, B] = K[i + 1], t = clamp((F.s - a) / (b - a), 0, 1); return A.map((v, j) => v + (B[j] - v) * t); };
  }

  _roadMesh(full, w, rim, rims) {
    if (this.map.land) return this._lane(full, w);
    const colorFn = rims && this._blend(rims, full[0].s < 0 ? 0 : full[0].s), endRim = rims ? rims[rims.length - 1][1] : rim; if (rims) rim = rims[0][1];
    const fr = this._thin(full, rims ? 3 : 6), h = w / 2, l = .13, k = .62, a = h + l, b = a + k, X = b + .95, T = -1.35;
    const cols = this.rainbow ? 10 : 2, road = [];
    for (let i = 0; i <= cols; i++) road.push([-h + w * i / cols, 0]);
    this._sweep(fr, road, { bucket: 'road', uv: (p, F) => [p[0] / 7, F.a / 7], colorFn: this._roadColor(w) });
    const stripe = (p, F, j, e) => [e, F.a / 8.5];
    if (this.rainbow) {
      this._sweep(fr, [[-b, 0], [-h, 0]], { color: 0xfff3d0 }); this._sweep(fr, [[h, 0], [b, 0]], { color: 0xfff3d0 });
    } else {
      this._sweep(fr, [[-a, 0], [-h, 0]], { color: 0xffffff }); this._sweep(fr, [[h, 0], [a, 0]], { color: 0xffffff });
      this._sweep(fr, [[-b, 0], [-a, 0]], { bucket: 'curb', uv: stripe }); this._sweep(fr, [[a, 0], [b, 0]], { bucket: 'curb', uv: stripe });
    }
    const R = [[b, 0], [b + .5, -.05], [b + .8, -.24], [X, -.6], [X, T]], Lf = R.map(p => [-p[0], p[1]]).reverse();
    this._sweep(fr, R, { color: rim, colorFn, smoothN: true }); this._sweep(fr, Lf, { color: rim, colorFn, smoothN: true });
    this._sweep(fr, [[X, T], [-X, T]], { color: this.rainbow ? 0x3a3470 : 0x7f93a5 });
    const top = [[-X, -.6], [-b - .5, -.05], [-b, 0], [b, 0], [b + .5, -.05], [X, -.6]];
    this._sweep(fr, [[-X, T], ...top, [X, T], [-X, T]], { bucket: null, collide: true });
    this._cap(fr[0], top, T, rim, true); this._cap(fr[fr.length - 1], top, T, endRim, false);
  }

  halfpipe(o) {
    const len = o.len || 34, W = (o.w || 18) / 2, D = o.depth || 5, f = W * .34, rim = o.rim ?? RIM.yellow;
    const full = this._frames(o.prof || [[len / 2, o.p0 ?? -4], [len / 2, o.p1 ?? 2]], { ...o, w: W * 2 }), fr = this._thin(full, 4);
    const inner = [], n = 9, e = o.lip || 2.4, T = -2.4;
    for (let i = n; i >= 1; i--) { const t = i / n * Math.PI / 2; inner.push([-(f + (W - f) * Math.sin(t)), D * (1 - Math.cos(t))]); }
    inner.push([-f, 0], [0, 0], [f, 0]);
    for (let i = 1; i <= n; i++) { const t = i / n * Math.PI / 2; inner.push([f + (W - f) * Math.sin(t), D * (1 - Math.cos(t))]); }
    let arc = 0; const au = inner.map((p, i) => { if (i) arc += Math.hypot(p[0] - inner[i - 1][0], p[1] - inner[i - 1][1]); return arc / 7; });
    this._sweep(fr, inner, { bucket: 'road', smoothN: true, collide: true, uv: (p, F, j, e2) => [au[j + e2], F.a / 7], colorFn: this._roadColor(W * 2) || (() => [.98, .96, .84]) }); // concrete, a shade warmer than the road
    for (const s of [-1, 1]) {
      const pts = s > 0 ? [[W, D], [W + e, D], [W + e, T]] : [[-W - e, T], [-W - e, D], [-W, D]];
      this._sweep(fr, pts, { color: rim, collide: true });
    }
    this._sweep(fr, [[W + e, T], [-W - e, T]], { color: 0x9a8a50, collide: true });
    const top = [[-W - e, D], [-W, D], ...inner.slice(1, -1), [W, D], [W + e, D]];
    this._cap(fr[0], top, T, rim, true); this._cap(fr[fr.length - 1], top, T, rim, false);
    if (o.pend) for (const k of [].concat(o.pend)) this._pend(full, k, W * 2);
    return full;
  }

  tunnel(o) {
    const R = o.r || 9.5, rim = o.rim ?? RIM.lime, N = 28, e = o.lip || 1.6;
    if (this.samples[this.samples.length - 1]?.solid) this.cur.y -= .9; // straight off a road: sit lower, or the round mouth is a wall to anyone off centre
    const full = this._frames(o.prof, { ...o, w: R * 1.3 }), fr = this._thin(full, 4);
    const circ = (r, k = N) => { const a = []; for (let i = 0; i <= k; i++) { const t = -Math.PI / 2 - i / k * Math.PI * 2; a.push([Math.cos(t) * r, R + Math.sin(t) * r]); } return a; };
    // inside goes counter-clockwise so the normals face in
    const inner = circ(R).reverse();
    this._sweep(fr, inner, { bucket: 'mesh', color: o.mesh || 0x58d850, smoothN: true, collide: true, uv: (p, F, j, k) => [(j + k) / N * Math.round(R * 2 * Math.PI / 4.6), F.a / 4.6] });
    // lengthwise beams
    for (let b = 0; b < 4; b++) {
      const t = b * Math.PI / 2 + Math.PI / 4 * 0, c = Math.cos(t), s = Math.sin(t), q = [-s, c], B = (x, y) => [c * (R + y) + q[0] * x, R + s * (R + y) + q[1] * x];
      if (b === 3) continue; // leave the floor clean
      this._sweep(fr, [B(-.55, -.02), B(-.55, .35), B(.55, .35), B(.55, -.02), B(-.55, -.02)].reverse(), { color: o.beam || 0x3c8f4e });
    }
    // rings: fat at both ends, slim ones between
    const band = (F0, F1, w, color, lip) => {
      const two = [F0, F1];
      this._sweep(two, circ(R + w), { color, smoothN: true, collide: lip });
      this._sweep(two, circ(R - (lip ? 0 : .07)).reverse(), { color, smoothN: true });
      for (const [F, back] of [[F0, true], [F1, false]]) {
        const B = this.buckets.paint, n = dir(F, 0, 0, back ? -1 : 1), cc = hex(color), o1 = circ(R + w), i1 = circ(R - (lip ? 0 : .07));
        for (let j = 0; j < N; j++) {
          const q = [at(F, ...o1[j]), at(F, ...o1[j + 1]), at(F, ...i1[j + 1]), at(F, ...i1[j])]; if (back) q.reverse();
          const id = q.map(p => B.v(p, n, cc, 0, 0)); B.quad(...id);
          if (lip) { this._tri(q[0], q[1], q[2], n, n, n); this._tri(q[0], q[2], q[3], n, n, n); }
        }
      }
    };
    const M = full.length - 1, pick = i => full[clamp(Math.round(i), 0, M)];
    band(full[0], pick(1), e, rim, true); band(pick(M - 1), full[M], e, rim, true);
    const nb = Math.max(1, Math.round(M / 24));
    for (let i = 1; i < nb; i++) { const k = Math.round(M * i / nb); band(pick(k), pick(k + 2), .22, rim, false); }
    for (const k of [].concat(o.fan || [])) {
      const F = pick(k.at * M);
      this.obstacles.push({ type: 'fan', F, c: at(F, 0, R), r: R - .12, arms: k.arms || 4, w: k.speed ?? .7, ph: k.ph || 0, color: k.color || 0x35c56f, s: F.s });
    }
    return full;
  }

  // big spoked wheel you fly or drive through
  _ring(fr, k) {
    const F = fr[clamp(Math.round((k.at ?? .5) * (fr.length - 1)), 0, fr.length - 1)], r = k.r || 7.5;
    this.obstacles.push({ type: 'fan', ring: true, F, c: at(F, 0, k.y ?? r - 1.6), r, arms: k.arms || 3, w: k.speed ?? .6, ph: k.ph || 0, color: k.color || RIM.violet, s: F.s });
  }
  _sweeper(fr, k, w) { // bar turning on a post in the middle of the road
    const F = fr[clamp(Math.round(k.at * (fr.length - 1)), 0, fr.length - 1)];
    this.obstacles.push({ type: 'sweep', F, c: at(F, k.x || 0, .75), r: k.r || 1.9, arms: k.arms || 2, w: k.speed ?? 1.1, ph: k.ph || 0, color: k.color || RIM.red, s: F.s });
  }
  _pend(fr, k, w) { // swinging ball
    const F = fr[clamp(Math.round(k.at * (fr.length - 1)), 0, fr.length - 1)], L = k.len || 9;
    this.obstacles.push({ type: 'pend', F, c: at(F, 0, L + 1.5), len: L, r: k.r || 1.25, amp: k.amp || .75, w: k.speed ?? 1.7, ph: k.ph || 0, color: k.color || RIM.red, span: w / 2 + 2.6, s: F.s });
  }

  // a road lying on the ground: no rims, no underside except at the edge of a river
  _lane(full, w) {
    const fr = this._thin(full, 5), h = w / 2, a = h + .13, b = edge(w), stripe = (p, F, j, e) => [e, F.a / 8.5], T = -1.3;
    this._sweep(fr, [[-h, 0], [0, 0], [h, 0]], { bucket: 'road', uv: (p, F) => [p[0] / 7, F.a / 7] });
    this._sweep(fr, [[-a, 0], [-h, 0]], { color: 0xffffff }); this._sweep(fr, [[h, 0], [a, 0]], { color: 0xffffff });
    this._sweep(fr, [[-b, 0], [-a, 0]], { bucket: 'curb', uv: stripe }); this._sweep(fr, [[a, 0], [b, 0]], { bucket: 'curb', uv: stripe });
    this._sweep(fr, [[b, 0], [b, T]], { color: 0x8c7a66 }); this._sweep(fr, [[-b, T], [-b, 0]], { color: 0x8c7a66 });
    this._sweep(fr, [[-b, 0], [b, 0]], { bucket: null, collide: true });
    for (const [F, front] of [[fr[0], true], [fr[fr.length - 1], false]]) this._cap(F, [[-b, 0], [b, 0]], T, 0x8c7a66, front);
    const B = this.buckets.paint, c = [1, 1, 1]; // dashes down the middle
    for (let i = 4; i + 3 < full.length; i += 9) { const q = [[full[i], -.09], [full[i], .09], [full[i + 3], .09], [full[i + 3], -.09]].map(([F, x]) => B.v(at(F, x, .03), F.u, c, 0, 0)); B.quad(...q); }
  }

  gap(o) { // empty air: moves the cursor without building anything
    const c = this.cur, len = o.len * UNIT, n = Math.max(1, Math.round(len)), drop = (o.drop || 0) * UNIT, side = o.side || 0;
    const x0 = c.x, y0 = c.y, z0 = c.z, yaw = c.yaw, s0 = c.s, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const fr = [];
    for (let i = 1; i < n; i++) {
      const t = i / n, F = frame(x0 + fx * len * t + rx * side * smooth(t), y0 - drop * t * t, z0 + fz * len * t + rz * side * smooth(t), yaw, 0);
      F.s = s0 + len * t; F.a = c.a + len * t; F.solid = false; fr.push(F); this.samples.push(F);
    }
    c.x = x0 + fx * len + rx * side; c.y = y0 - drop; c.z = z0 + fz * len + rz * side; c.s = s0 + len; c.a += len; c.pitch = (o.pitch || 0) * DEG;
    if (o.turn) c.yaw += o.turn * DEG;
    if (o.ring) this._ring(fr, o.ring);
  }

  stairs(o) {
    for (let i = 0; i < o.n; i++) {
      this.road({ rim: [].concat(o.rim)[i % [].concat(o.rim).length], w: o.w || 8, prof: [[o.len || 6, o.pitch || 0]], pitch: o.pitch || 0 });
      if (i < o.n - 1) { this.cur.y -= (o.drop || .7) * UNIT; }
    }
  }

  pads(o) { // stepping stones, zig-zagging if side is set
    for (let i = 0; i < o.n; i++) {
      const rims = [].concat(o.rim);
      this.road({ rim: rims[i % rims.length], w: o.w || 8, prof: [[o.len || 10, o.pitch ?? 0]], pitch: o.pitch ?? 0 });
      if (i < o.n - 1) this.gap({ len: o.gap || 5, drop: o.drop || 1.2, side: (i % 2 ? -1 : 1) * (o.side || 0), pitch: o.pitch ?? 0 });
    }
  }

  finish(o) {
    const fr = this.road({ rim: o.rim ?? RIM.pink, w: 15, prof: [[14, 0], [44, 0], [14, 14]], pitch: 0 });
    const F = fr[Math.round(14 * UNIT)]; this.finishS = F.s; this.finishF = F;
    // chequered strip
    const B = this.buckets.paint, n = F.u;
    for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) {
      const x0 = -7.5 + i * 1.25, x1 = x0 + 1.25, z0 = r * 1.25, z1 = z0 + 1.25, c = hex((i + r) % 2 ? 0x17181c : 0xffffff);
      const id = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => B.v(at(F, x, .03, z), n, c, 0, 0)); B.quad(...id);
    }
    this.decor.push({ type: 'arch', F });
  }

  // ---- queries -----------------------------------------------------------
  nearest(x, y, z, i, wy = .35) { // wy: how much height counts
    const S = this.samples; let b = i, bd = 1e9;
    for (let k = Math.max(0, i - 6), e = Math.min(S.length - 1, i + 28); k <= e; k++) {
      const F = S[k], dx = x - F.x, dy = (y - F.y) * wy, dz = z - F.z, d = dx * dx + dy * dy + dz * dz;
      if (d < bd) { bd = d; b = k; }
    }
    return b;
  }
  indexAt(s) { const S = this.samples; let a = 0, b = S.length - 1; while (a < b) { const m = (a + b) >> 1; S[m].s < s ? a = m + 1 : b = m; } return a; }

  // moving parts as capsules: [ax,ay,az, bx,by,bz, radius, velocity direction...]
  capsules(o, t, out) {
    const F = o.F, a = o.ph + o.w * t;
    out.length = 0;
    if (o.type === 'fan') {
      for (let i = 0; i < o.arms; i++) {
        const q = a + i / o.arms * Math.PI * 2, d = dir(F, Math.cos(q), Math.sin(q)), v = dir(F, -Math.sin(q), Math.cos(q));
        out.push([o.c[0], o.c[1], o.c[2], o.c[0] + d[0] * o.r, o.c[1] + d[1] * o.r, o.c[2] + d[2] * o.r, .38, v, o.w]);
      }
    } else if (o.type === 'sweep') {
      for (let i = 0; i < o.arms; i++) {
        const q = a + i / o.arms * Math.PI * 2, d = dir(F, Math.cos(q), 0, Math.sin(q)), v = dir(F, -Math.sin(q), 0, Math.cos(q));
        out.push([o.c[0], o.c[1], o.c[2], o.c[0] + d[0] * o.r, o.c[1] + d[1] * o.r, o.c[2] + d[2] * o.r, .32, v, o.w]);
      }
    } else if (o.type === 'pend') {
      const q = o.amp * Math.sin(a), d = dir(F, Math.sin(q), -Math.cos(q)), v = dir(F, Math.cos(q), Math.sin(q)), L = o.len, w = o.amp * o.w * Math.cos(a);
      const e = [o.c[0] + d[0] * L, o.c[1] + d[1] * L, o.c[2] + d[2] * L];
      out.push([...e, ...e.map((c, i) => c + d[i] * .01), o.r, v, w]);
    }
    return out;
  }
}
