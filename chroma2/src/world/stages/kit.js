// Layout kit for battle stages: short helpers that emit level entries
// ([kind, min, max, opts], the format stageLevel() reads), plus a few extra
// paintable surface materials (boardwalk planks, masonry, cliff rock, sheet
// metal) that only the stages using them build.
import * as THREE from 'three';
import { rng, clamp } from '../../util.js';
import { noise, canvas, drawHeight, blur, surface, grey, mix, mix3 } from '../surface.js';
import { makePaintable } from '../paint.js';

// ---------------------------------------------------------------- entries
// Footprint corners may come in any order.
const ord = (a, b) => (a < b ? [a, b] : [b, a]);
export function box(x0, z0, x1, z1, y0, y1, o = {}) {
  const [ax, bx] = ord(x0, x1), [az, bz] = ord(z0, z1), [ay, by] = ord(y0, y1);
  return ['box', [ax, ay, az], [bx, by, bz], o];
}
// ramp rising towards `rise` ('+x' | '-x' | '+z' | '-z') from y0 to y1
export function ramp(x0, z0, x1, z1, y0, y1, rise, o = {}) {
  const [ax, bx] = ord(x0, x1), [az, bz] = ord(z0, z1), [ay, by] = ord(y0, y1);
  return ['ramp', [ax, ay, az], [bx, by, bz], { ...o, rise }];
}
// a slab you can walk on and under (bridge, catwalk, roof): top at y, t thick
export function deck(x0, z0, x1, z1, y, t = 0.4, o = {}) {
  return box(x0, z0, x1, z1, y - t, y, { bottom: true, ...o });
}
// n steps climbing from y0 to y1 towards `dir` across the footprint
export function stairs(x0, z0, x1, z1, y0, y1, dir, n, o = {}) {
  const [ax, bx] = ord(x0, x1), [az, bz] = ord(z0, z1);
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n, y = y0 + (y1 - y0) * b;
    if (dir === '+z') out.push(box(ax, az + (bz - az) * a, bx, az + (bz - az) * b, y0, y, o));
    else if (dir === '-z') out.push(box(ax, bz - (bz - az) * b, bx, bz - (bz - az) * a, y0, y, o));
    else if (dir === '+x') out.push(box(ax + (bx - ax) * a, az, ax + (bx - ax) * b, bz, y0, y, o));
    else out.push(box(bx - (bx - ax) * b, az, bx - (bx - ax) * a, bz, y0, y, o));
  }
  return out;
}
// guard rail along a line (axis-aligned), from y up `h`: an invisible collider;
// the decor draws it as posts and bars with railings() from common.js
export function rail(x0, z0, x1, z1, y, h = 0.95, o = {}) {
  const t = 0.12;
  const [ax, bx] = ord(x0, x1), [az, bz] = ord(z0, z1);
  const fx = bx - ax < t ? [ax - t / 2, ax + t / 2] : [ax, bx];
  const fz = bz - az < t ? [az - t / 2, az + t / 2] : [az, bz];
  return box(fx[0], fz[0], fx[1], fz[1], y, y + h, { mat: 'metal', color: 0x3a3f4c, ...o, paintable: false, render: false, rail: true });
}
// walls of a room with door gaps, optionally roofed. doors: { s|n: [[x0,x1]...], w|e: [[z0,z1]...] }
export function room(x0, z0, x1, z1, { y = 0, h = 3.4, t = 0.45, doors = {}, roof = true, roofT = 0.4, wall = {}, top = {}, lintel = true } = {}) {
  const [ax, bx] = ord(x0, x1), [az, bz] = ord(z0, z1);
  const out = [];
  const span = (a, b, gaps) => {
    const segs = [];
    let cur = a;
    for (const [g0, g1] of [...(gaps || [])].sort((p, q) => p[0] - q[0])) { if (g0 > cur + 1e-3) segs.push([cur, g0]); cur = Math.max(cur, g1); }
    if (b > cur + 1e-3) segs.push([cur, b]);
    return segs;
  };
  // door lintels keep the wall line continuous under the roof edge
  const lin = (gaps, f) => { if (!roof || !lintel) return; for (const [g0, g1] of gaps || []) out.push(f(g0, g1)); };
  const ly = y + h - 0.5;
  for (const [s0, s1] of span(ax, bx, doors.s)) out.push(box(s0, az, s1, az + t, y, y + h, wall));
  for (const [s0, s1] of span(ax, bx, doors.n)) out.push(box(s0, bz - t, s1, bz, y, y + h, wall));
  for (const [s0, s1] of span(az + t, bz - t, doors.w)) out.push(box(ax, s0, ax + t, s1, y, y + h, wall));
  for (const [s0, s1] of span(az + t, bz - t, doors.e)) out.push(box(bx - t, s0, bx, s1, y, y + h, wall));
  lin(doors.s, (g0, g1) => box(g0, az, g1, az + t, ly, y + h, wall));
  lin(doors.n, (g0, g1) => box(g0, bz - t, g1, bz, ly, y + h, wall));
  lin(doors.w, (g0, g1) => box(ax, g0, ax + t, g1, ly, y + h, wall));
  lin(doors.e, (g0, g1) => box(bx - t, g0, bx, g1, ly, y + h, wall));
  if (roof) out.push(deck(ax, az, bx, bz, y + h + roofT, roofT, top));
  return out;
}
// Terrain from an ASCII picture: each char is a `cell`-sized square whose
// legend entry gives its top height (+ material); unknown chars (e.g. '.')
// are open water / void. Row 0 lies at z0 (team A's back edge), columns run
// from x0. Same-char cells are merged greedily into as few boxes as possible.
export function grid(rows, { cell = 2, x0, z0, legend, slab = -3 }) {
  const H = rows.length, W = rows[0].length;
  rows.forEach((r, j) => { if (r.length !== W) throw new Error(`grid row ${j} has ${r.length} cells, expected ${W}`); });
  const used = rows.map(() => new Uint8Array(W));
  const out = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const ch = rows[j][i], L = legend[ch];
    if (!L || used[j][i]) continue;
    let w = 1;
    while (i + w < W && !used[j][i + w] && rows[j][i + w] === ch) w++;
    let h = 1;
    for (;;) {
      if (j + h >= H) break;
      let ok = true;
      for (let k = 0; k < w; k++) if (used[j + h][i + k] || rows[j + h][i + k] !== ch) { ok = false; break; }
      if (!ok) break;
      h++;
    }
    for (let jj = j; jj < j + h; jj++) for (let k = 0; k < w; k++) used[jj][i + k] = 1;
    out.push(box(x0 + i * cell, z0 + j * cell, x0 + (i + w) * cell, z0 + (j + h) * cell, L.bottom ?? slab, L.top, L.o || {}));
  }
  return out;
}

// invisible collider (for solid decor like poles and posts)
export const solid = (x0, z0, x1, z1, y0, y1) => box(x0, z0, x1, z1, y0, y1, { render: false, paintable: false });

// ---------------------------------------------------------------- materials
const rough3 = (n, seed) => [noise(n, 5, seed), noise(n, 24, seed + 1, 3)];

// boardwalk planks running along x
function planks() {
  const n = 512, rows = 7, p = n / rows, r = rng(31), a = noise(n, 4, 7);
  const tone = Array.from({ length: rows * 2 }, r), cut = Array.from({ length: rows }, () => r() * n);
  const seg = (x, row) => (((x + cut[row]) % n) < n / 2 ? 0 : 1);
  const h = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const row = Math.min(rows - 1, (y / p) | 0), ey = Math.min(y - row * p, (row + 1) * p - y), q = (x + cut[row]) % (n / 2), ex = Math.min(q, n / 2 - q);
    const nail = Math.min(Math.hypot(ex - 10, (y - row * p) - p * 0.26), Math.hypot(ex - 10, (y - row * p) - p * 0.74)) < 3.4 ? 0.2 : 0;
    h[y * n + x] = Math.min(1, ey / 6, ex / 5) * 0.6 + tone[row * 2 + seg(x, row)] * 0.08 + Math.sin(y * 0.7 + a[y * n + x] * 30) * 0.014 - nail;
  }
  return surface(n, blur(h, n, 1), (i, x, y, out) => {
    const row = Math.min(rows - 1, (y / p) | 0), gr = Math.sin(y * 0.9 + a[i] * 40 + row * 5) * 0.5 + 0.5;
    mix3([186, 138, 98], [232, 190, 142], tone[row * 2 + seg(x, row)] * 0.7 + gr * 0.3, 0.94 + a[i] * 0.12, out);
  }, { strength: 2.4, cavity: 0.85 });
}

// big soft-edged masonry with a little moss in the joints
function stone() {
  const n = 512, rows = 5, rh = n / rows, r = rng(57), [a, b] = rough3(n, 3), tint = canvas(n), tc = tint.getContext('2d', { willReadFrequently: true });
  tc.fillStyle = '#000'; tc.fillRect(0, 0, n, n);
  const h = drawHeight(n, (ctx) => {
    ctx.fillStyle = grey(0.08); ctx.fillRect(0, 0, n, n);
    for (let j = 0; j < rows; j++) {
      const cuts = [0]; while (cuts[cuts.length - 1] < n - 170) cuts.push(cuts[cuts.length - 1] + 95 + r() * 75); cuts.push(n);
      const off = r() * n;
      for (let k = 0; k < cuts.length - 1; k++) for (const o of [0, -n]) {
        const x = cuts[k] + off + o, w = cuts[k + 1] - cuts[k];
        ctx.fillStyle = grey(0.58 + ((k * 7 + j * 3) % 5) * 0.035); ctx.beginPath(); ctx.roundRect(x + 4, j * rh + 4, w - 8, rh - 8, 15); ctx.fill();
        tc.fillStyle = grey(0.3 + ((k * 5 + j * 3) % 7) / 10); tc.fillRect(x + 2, j * rh + 2, w - 4, rh - 4);
      }
    }
  }, 3);
  const t = tc.getImageData(0, 0, n, n).data;
  for (let i = 0; i < h.length; i++) h[i] += (b[i] - 0.5) * 0.09 + (a[i] - 0.5) * 0.06;
  return surface(n, h, (i, x, y, out) => {
    mix3([204, 186, 160], [238, 224, 198], t[i * 4] / 255, 0.95 + (b[i] - 0.5) * 0.14, out);
    const moss = clamp((0.34 - h[i]) * 3 + (a[i] - 0.5) * 2, 0, 1) * 0.75;
    out[0] = mix(out[0], 112, moss); out[1] = mix(out[1], 150, moss); out[2] = mix(out[2], 86, moss);
  }, { strength: 3, cavity: 0.8, wide: 6 });
}

// chunky layered cliff: stepped strata instead of noise
function rock() {
  const n = 512, [a, b] = rough3(n, 21), h = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, f = (y / n) * 5 + a[i] * 1.7, k = f % 1, face = noiseCell(x, y, n);
    h[i] = Math.min(1, k * 5) * (1 - k * 0.35) * 0.5 + face * 0.3 + (b[i] - 0.5) * 0.16;
  }
  return surface(n, blur(h, n, 1), (i, x, y, out) => {
    const f = ((y / n) * 5 + a[i] * 1.7);
    mix3([214, 196, 186], [240, 230, 216], (f % 1) * 0.5 + (Math.floor(f) % 2) * 0.4, 0.94 + (b[i] - 0.5) * 0.2, out);
  }, { strength: 3.4, cavity: 0.9, wide: 6 });
}
const noiseCell = (x, y, n) => { const g = 4, w = n / g; const u = ((x / w) | 0) * 7 + ((y / w) | 0) * 13; return ((u * 37) % 11) / 22; };

// painted panels with a rolled lip and rivets
function metal() {
  const n = 512, [a] = rough3(n, 41);
  const h = drawHeight(n, (ctx) => {
    ctx.fillStyle = grey(0.25); ctx.fillRect(0, 0, n, n);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const x = i * n / 2, y = j * n / 2, w = n / 2;
      ctx.fillStyle = grey(0.72); ctx.beginPath(); ctx.roundRect(x + 4, y + 4, w - 8, w - 8, 14); ctx.fill();
      ctx.fillStyle = grey(0.62); ctx.beginPath(); ctx.roundRect(x + 34, y + 34, w - 68, w - 68, 20); ctx.fill();
      ctx.fillStyle = grey(0.95);
      for (let k = 0; k < 5; k++) { const t = 20 + k * (w - 40) / 4; for (const [px, py] of [[t, 19], [t, w - 19], [19, t], [w - 19, t]]) { ctx.beginPath(); ctx.arc(x + px, y + py, 5.5, 0, 7); ctx.fill(); } }
    }
  }, 2);
  return surface(n, h, (i, x, y, out) => { const k = 0.97 + (a[i] - 0.5) * 0.1; out[0] = 216 * k; out[1] = 222 * k; out[2] = 232 * k; }, { strength: 2.6, cavity: 0.8 });
}

// wind-combed turf, softer and drier than lawn so any ink reads on it
function turf() {
  const n = 512, [a] = rough3(n, 61), r = rng(77);
  const h = drawHeight(n, (ctx) => {
    ctx.fillStyle = grey(0.3); ctx.fillRect(0, 0, n, n); ctx.lineCap = 'round';
    for (let i = 0; i < 2400; i++) {
      const x = r() * n, y = r() * n, l = 8 + r() * 12;
      ctx.strokeStyle = grey(0.4 + (i / 2400) * 0.55); ctx.lineWidth = 2 + r() * 2.4;
      for (const ox of [0, -n]) for (const oy of [0, n]) { ctx.beginPath(); ctx.moveTo(x + ox, y + oy); ctx.quadraticCurveTo(x + ox + l * 0.2, y + oy - l * 0.6, x + ox + l * 0.75, y + oy - l); ctx.stroke(); }
    }
  }, 1);
  return surface(n, h, (i, x, y, out) => mix3([112, 150, 92], [198, 212, 128], Math.min(1, a[i] * 0.6 + h[i] * 0.45), 0.96 + (a[i] - 0.5) * 0.14, out), { strength: 0.7, cavity: 0.4 });
}

// round track ballast
function gravel() {
  const n = 512, r = rng(91), col = canvas(n), cc = col.getContext('2d', { willReadFrequently: true });
  cc.fillStyle = grey(0.3); cc.fillRect(0, 0, n, n);
  const h = drawHeight(n, (ctx) => {
    ctx.fillStyle = grey(0.1); ctx.fillRect(0, 0, n, n);
    for (let i = 0; i < 1500; i++) {
      const x = r() * n, y = r() * n, q = 6 + r() * 9, t = r();
      for (const ox of [0, n, -n]) for (const oy of [0, n, -n]) {
        if (x + ox < -20 || x + ox > n + 20 || y + oy < -20 || y + oy > n + 20) continue;
        const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, q); g.addColorStop(0, grey(0.55 + i / 4000)); g.addColorStop(0.7, grey(0.45 + i / 4000)); g.addColorStop(1, grey(0.2));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + ox, y + oy, q, 0, 7); ctx.fill();
        cc.fillStyle = grey(0.4 + t * 0.6); cc.beginPath(); cc.arc(x + ox, y + oy, q, 0, 7); cc.fill();
      }
    }
  }, 1), t = cc.getImageData(0, 0, n, n).data;
  return surface(n, h, (i, x, y, out) => mix3([150, 138, 140], [226, 214, 202], t[i * 4] / 255, 1, out), { strength: 2.2, cavity: 0.9 });
}

const MAKERS = {
  gravel: () => ({ t: gravel(), m: { roughness: 0.95, normal: 0.9 }, uv: 2.2, p: { bevel: 0.05 } }),
  turf: () => ({ t: turf(), m: { roughness: 0.95, normal: 0.7 }, uv: 4, p: { bevel: 0.06 } }),
  planks: () => ({ t: planks(), m: { roughness: 0.82, normal: 0.8 }, uv: 3, p: { bevel: 0.12 } }),
  stone: () => ({ t: stone(), m: { roughness: 0.88, normal: 0.9 }, uv: 3.2, p: { bevel: 0.14 } }),
  rock: () => ({ t: rock(), m: { roughness: 0.92, normal: 1.0 }, uv: 6, p: { bevel: 0.08 } }),
  metal: () => ({ t: metal(), m: { roughness: 0.38, metalness: 0.35, normal: 0.7, env: 0.9 }, uv: 3.2, p: { bevel: 0.22 } }),
};
const texCache = new Map();
export const EXTRA_MATS = Object.keys(MAKERS);

// Paintable materials for the extra surface kinds this stage uses
export function extraMaterials(paint, used) {
  const out = {};
  for (const name of used) {
    if (!MAKERS[name]) continue;
    if (!texCache.has(name)) texCache.set(name, MAKERS[name]());
    const { t, m, uv, p } = texCache.get(name);
    const mat = new THREE.MeshStandardMaterial({
      map: t.map, normalMap: t.normalMap, vertexColors: true,
      roughness: m.roughness, metalness: m.metalness ?? 0, envMapIntensity: m.env ?? 0.6,
    });
    mat.normalScale.set(m.normal, m.normal);
    makePaintable(mat, paint, p);
    out[name] = { material: mat, uvScale: uv };
  }
  return out;
}
