// Countryside: one rolling surface that hugs the road, with a river (or dry ravine) wherever the road has a gap.
// No three.js in here: physics drives on it, country.js colours it and plants the trees.
// Options (maps.js, "land"): hill = how high the hills get, far = mountains at the horizon, verge = bumps by the road,
// deep = how far below the road the water lies, dry = ravine without water.
import { clamp, ss, noise, fbm } from './noise.js';

const mix = (a, b, t) => a + (b - a) * t;
const OUT = [2.5, 7, 13, 20, 29, 40, 60, 84, 115, 155, 205, 270, 345, 430], DRIVE = 7; // metres from the road edge; the car can drive on the first DRIVE strips
export const edge = w => w / 2 + .75;    // half a road, curbs included

export class Land {
  constructor(track, o) {
    this.o = { hill: 40, far: 50, verge: 3, deep: 11, dry: false, ...o }; const S = track.samples, L = this.line = [];
    const put = (F, d, real) => { const h = Math.hypot(F.f[0], F.f[2]), fx = F.f[0] / h, fz = F.f[2] / h; L.push({ x: F.x + fx * d, y: F.y, z: F.z + fz * d, rx: -fz, rz: fx, s: F.s + d, w: F.w || 7, solid: F.solid, F: real ? F : null, lean: real ? Math.tan(F.bank) : 0 }); };
    for (let d = -300; d < 0; d += 6) put(S[0], d); for (const F of S) if (!L.length || F.s > L[L.length - 1].s + .2) put(F, 0, true); for (let d = 6; d <= 360; d += 6) put(S[S.length - 1], d);
    // road height averaged over a long stretch: what the hills further out stand on
    const C = [0]; for (let i = 1; i < L.length; i++) C.push(C[i - 1] + (L[i].y + L[i - 1].y) / 2 * (L[i].s - L[i - 1].s));
    let a = 0, b = 0; const at = (s, i) => { const A = L[i], B = L[i + 1] || A, t = B === A ? 0 : clamp((s - A.s) / (B.s - A.s), 0, 1); return C[i] + (A.y + mix(A.y, B.y, t)) / 2 * (s - A.s); };
    for (const E of L) { const s0 = Math.max(L[0].s, E.s - 75), s1 = Math.min(L[L.length - 1].s, E.s + 75); while (a < L.length - 2 && L[a + 1].s < s0) a++; while (b < L.length - 2 && L[b + 1].s < s1) b++; E.ys = (at(s1, b) - at(s0, a)) / (s1 - s0); }
    this.gaps = []; for (let i = 1; i < L.length - 1; i++) if (!L[i].solid && L[i - 1].solid) { let j = i; while (!L[j].solid) j++; const y = Math.min(L[i - 1].y, L[j].y) - this.o.deep; this.gaps.push({ s0: L[i - 1].s, s1: L[j].s, y, mid: L[(i + j) >> 1] }); i = j; }
    this.mesh(track);
  }
  near(x, z) { // nearest point of the road: index, and metres to the right of it
    const L = this.line; let b = 0, bd = 1e12; const d2 = i => (x - L[i].x) ** 2 + (z - L[i].z) ** 2;
    for (let i = 0; i < L.length; i += 9) { const d = d2(i); if (d < bd) { bd = d; b = i; } } for (let i = Math.max(0, b - 9), e = Math.min(L.length - 1, b + 9); i <= e; i++) { const d = d2(i); if (d < bd) { bd = d; b = i; } }
    const E = L[b]; return { i: b, E, side: (x - E.x) * E.rx + (z - E.z) * E.rz, d: Math.sqrt(bd) };
  }
  height(x, z) { const q = this.near(x, z); return this.at(q.E, Math.sign(q.side || 1) * q.d, x, z); }
  wind(g, l) { return Math.sin(l / 38 + g.s0) * 9 * ss(25, 90, Math.abs(l)); } // rivers meander away from the road
  bank(l) { return Math.min(22, 4.5 + Math.abs(l) * .11); }
  river(s, l) { // 1 in the river, 0 on dry land
    let k = 0; for (const g of this.gaps) { const m = s + this.wind(g, l); k = Math.max(k, 1 - ss(0, this.bank(l), Math.max(0, g.s0 - m, m - g.s1))); } return k;
  }
  at(E, l, x, z) {
    const o = this.o, a = Math.abs(l), b = edge(E.w); let y = a < b - .3 && E.solid ? E.y - 1.1 : E.y - .04 + E.lean * clamp(l, -b, b) * ss(b + 14, b, a);
    y = mix(y, E.ys, ss(16, 100, a)) + ss(b + 2, b + 20, a) * o.verge * (noise(x / 15, z / 15) - .2) + ss(b + 9, 150, a) * o.hill * (fbm(x / 140 + 4, z / 140) * 1.9 - .6) + ss(170, 400, a) * o.far * fbm(x / 120, z / 120 + 30, 3);
    for (const g of this.gaps) {
      const m = E.s + this.wind(g, l), d = Math.max(0, g.s0 - m, m - g.s1); if (d > 60) continue;
      y = mix(Math.max(y, Math.min(g.y + 2.5, E.ys)), y, ss(25, 60, d)); y = mix(y, g.y - 3, 1 - ss(0, this.bank(l), d));
    }
    return y;
  }
  mesh(track) {
    const L = this.line, rows = []; let last = null, nextGap = 0;
    L.forEach((E, i) => { const g = this.gaps.find(q => E.s > q.s0 - 9 && E.s < q.s1 + 9), N = L[i + 1]; if (!last || !N || !E.F || E.s - last.s >= (g ? 1.5 : 5) || (N.solid !== E.solid) || Math.abs((N.y - E.y) / (N.s - E.s) - (E.y - last.y) / (E.s - last.s)) > .07) { rows.push(E); last = E; } });
    const J = OUT.length + 3, n = 2 * J - 1, pos = this.pos = [], data = this.data = [], idx = this.idx = [], drive = []; // data: distance from the road, how much river, height over the base
    for (const E of rows) for (let j = 0; j < n; j++) {
      const k = Math.abs(j - J + 1), s = Math.sign(j - J + 1), b = edge(E.w), l = s * (k === 0 ? 0 : k === 1 ? b - .32 : k === 2 ? b - .28 : b + OUT[k - 3]), x = E.x + E.rx * l, z = E.z + E.rz * l;
      if (k === 2 && E.solid && E.F) { const F = E.F, r = this.river(E.s, l); pos.push(F.x + F.r[0] * l - F.u[0] * .05, mix(F.y + F.r[1] * l - F.u[1] * .05, this.at(E, l, x, z), ss(0, .5, r)), F.z + F.r[2] * l - F.u[2] * .05); }
      else pos.push(x, k > DRIVE + 2 ? this.height(x, z) : this.at(E, l, x, z), z);
      data.push(Math.abs(l), this.river(E.s, l), pos[pos.length - 2] - E.ys);
    }
    for (let i = 1; i < rows.length; i++) for (let j = 0; j < n - 1; j++) {
      const a = (i - 1) * n + j, b = a + 1, c = a + n, d = c + 1, k = Math.min(Math.abs(j - J + 1), Math.abs(j + 2 - J)), q = [a, b, d, a, d, c]; // seen from above: counter-clockwise
      for (const v of q) idx.push(v); if (k < DRIVE + 2) drive.push(q);
    }
    const nor = this.nor = new Array(pos.length).fill(0), V = i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    for (let t = 0; t < idx.length; t += 3) { const A = V(idx[t]), B = V(idx[t + 1]), D = V(idx[t + 2]), u = B.map((v, i) => v - A[i]), w = D.map((v, i) => v - A[i]), c = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; if (c[1] <= 0) continue; const q = Math.hypot(...c) || 1, f = c[1] / q < .3 ? .05 : 1; for (let m = 0; m < 3; m++) for (let i = 0; i < 3; i++) nor[idx[t + m] * 3 + i] += c[i] * f; }
    for (let i = 0; i < nor.length; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]); if (l > 1e-9) { nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; } else nor[i + 1] = 1; }
    const W = i => [nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]];
    for (const q of drive) for (const t of [0, 3]) track._tri(V(q[t]), V(q[t + 1]), V(q[t + 2]), W(q[t]), W(q[t + 1]), W(q[t + 2]));
  }
}
