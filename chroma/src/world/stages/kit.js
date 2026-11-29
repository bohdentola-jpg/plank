// Layout kit for battle stages: short helpers that emit level entries
// ([kind, min, max, opts], the format stageLevel() reads), plus a few extra
// paintable surface materials (boardwalk planks, masonry, cliff rock, sheet
// metal) that only the stages using them build.
import * as THREE from 'three';
import { fbm, rng, clamp } from '../../util.js';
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
function canvas(size) { const c = document.createElement('canvas'); c.width = c.height = size; return c; }
function tex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
function pixels(c, fn) {
  const n = c.width, ctx = c.getContext('2d'), img = ctx.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const [r, g, b] = fn(x, y), i = (y * n + x) * 4;
    img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return ctx;
}
function normalMap(h, strength = 2) {
  const n = h.width, src = h.getContext('2d').getImageData(0, 0, n, n).data;
  const out = canvas(n), ctx = out.getContext('2d'), img = ctx.createImageData(n, n);
  const H = (x, y) => src[(((y + n) % n) * n + ((x + n) % n)) * 4] / 255;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
    img.data[i] = (-dx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return tex(out, false);
}
const g = (x, y, n, f, seed, oct = 4) => fbm((x / n) * f, (y / n) * f, oct, seed, f);

// boardwalk planks running along x (rows across the texture)
function planks() {
  const n = 512, rows = 8, step = n / rows, r = rng(31);
  const tint = Array.from({ length: rows * 3 }, () => 0.84 + r() * 0.24);
  const cut = Array.from({ length: rows }, () => r() * n);
  const c = canvas(n), h = canvas(n);
  const ctx = pixels(c, (x, y) => {
    const row = Math.floor(y / step), seg = (x + cut[row]) % n < n / 2 ? 0 : 1;
    const k = tint[row * 3 + seg] * (0.9 + 0.1 * Math.sin((y / n) * 220 + g(x, y, n, 6, 4) * 14)) * (1 + (g(x, y, n, 24, 7, 2) - 0.5) * 0.12);
    return [188 * k, 150 * k, 112 * k];
  });
  const hctx = pixels(h, () => [190, 190, 190]);
  for (let i = 0; i < rows; i++) {
    ctx.fillStyle = 'rgba(40,26,16,.75)'; ctx.fillRect(0, i * step - 2, n, 4);
    hctx.fillStyle = '#000'; hctx.fillRect(0, i * step - 3, n, 6);
    for (const cx of [cut[i] % n, (cut[i] + n / 2) % n]) {
      const x = n - cx;
      ctx.fillStyle = 'rgba(40,26,16,.6)'; ctx.fillRect(x - 1.5, i * step, 3, step);
      hctx.fillStyle = '#202020'; hctx.fillRect(x - 2, i * step, 4, step);
      ctx.fillStyle = 'rgba(60,60,66,.8)';
      for (const dy of [0.28, 0.72]) { ctx.beginPath(); ctx.arc(x + 7, i * step + step * dy, 2.4, 0, 7); ctx.arc(x - 7, i * step + step * dy, 2.4, 0, 7); ctx.fill(); }
    }
  }
  return { map: tex(c), normalMap: normalMap(h, 3) };
}

// stone masonry with mossy grime
function stone() {
  const n = 512, r = rng(57), c = canvas(n), h = canvas(n);
  const ctx = pixels(c, (x, y) => {
    const k = 1 + (g(x, y, n, 10, 3) - 0.5) * 0.22 + (g(x, y, n, 40, 5, 2) - 0.5) * 0.12;
    const moss = clamp((g(x, y, n, 5, 11) - 0.55) * 3, 0, 1);
    return [(214 - moss * 70) * k, (204 - moss * 30) * k, (184 - moss * 80) * k];
  });
  const hctx = pixels(h, (x, y) => { const v = 175 + (g(x, y, n, 20, 9, 3) - 0.5) * 60; return [v, v, v]; });
  const rows = 6, rh = n / rows;
  for (let j = 0; j < rows; j++) {
    let x = -r() * 80;
    while (x < n) {
      const w = 70 + r() * 110;
      const k = 0.85 + r() * 0.25;
      ctx.fillStyle = `rgba(${k > 1 ? '255,250,235' : '60,50,40'},${Math.abs(k - 1) * 0.5})`;
      ctx.fillRect(x + 3, j * rh + 3, w - 6, rh - 6);
      ctx.fillStyle = 'rgba(70,62,52,.85)'; ctx.fillRect(x - 2, j * rh, 4, rh);
      hctx.fillStyle = '#151515'; hctx.fillRect(x - 3, j * rh, 6, rh);
      // wrap the joint so the texture tiles
      if (x < 0) { ctx.fillRect(x + n - 2, j * rh, 4, rh); hctx.fillRect(x + n - 3, j * rh, 6, rh); }
      x += w;
    }
    ctx.fillStyle = 'rgba(70,62,52,.85)'; ctx.fillRect(0, j * rh - 2, n, 4);
    hctx.fillStyle = '#151515'; hctx.fillRect(0, j * rh - 3, n, 6);
  }
  return { map: tex(c), normalMap: normalMap(h, 3) };
}

// layered cliff rock
function rock() {
  const n = 512, c = canvas(n), h = canvas(n);
  pixels(c, (x, y) => {
    const band = Math.sin((y / n) * Math.PI * 2 * 5 + g(x, y, n, 4, 21) * 5) * 0.5 + 0.5;
    const k = 0.84 + band * 0.14 + (g(x, y, n, 16, 23) - 0.5) * 0.28 + (g(x, y, n, 64, 25, 2) - 0.5) * 0.12;
    return [205 * k, 198 * k, 188 * k];
  });
  pixels(h, (x, y) => { const v = 120 + g(x, y, n, 8, 27) * 90 + (g(x, y, n, 32, 29, 2) - 0.5) * 60; return [v, v, v]; });
  return { map: tex(c), normalMap: normalMap(h, 4) };
}

// riveted sheet-metal panels
function metal() {
  const n = 256, c = canvas(n), h = canvas(n);
  const ctx = pixels(c, (x, y) => { const k = 1 + (g(x, y, n, 4, 41) - 0.5) * 0.12 + (g(x * 0.1, y * 3, n, 16, 43, 2) - 0.5) * 0.06; return [196 * k, 200 * k, 206 * k]; });
  const hctx = pixels(h, () => [180, 180, 180]);
  for (const p of [0, n / 2]) {
    ctx.fillStyle = 'rgba(30,34,44,.55)'; ctx.fillRect(p - 1.5, 0, 3, n); ctx.fillRect(0, p - 1.5, n, 3);
    hctx.fillStyle = '#000'; hctx.fillRect(p - 2, 0, 4, n); hctx.fillRect(0, p - 2, n, 4);
  }
  ctx.fillStyle = 'rgba(40,44,54,.7)'; hctx.fillStyle = '#fff';
  for (let i = 0; i < 8; i++) for (const p of [6, n / 2 + 6]) {
    const t = (i + 0.5) * n / 8;
    for (const [x, y] of [[p, t], [t, p]]) { ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill(); hctx.beginPath(); hctx.arc(x, y, 2.4, 0, 7); hctx.fill(); }
  }
  return { map: tex(c), normalMap: normalMap(h, 2) };
}

// muted, wind-combed turf (reads well under any ink colour, unlike bright lawn green)
function turf() {
  const n = 256, c = canvas(n), h = canvas(n), r = rng(77);
  const ctx = pixels(c, (x, y) => {
    const k = 1 + (g(x, y, n, 6, 61) - 0.5) * 0.3 + (g(x, y, n, 32, 63, 2) - 0.5) * 0.18;
    const dry = clamp((g(x, y, n, 4, 65) - 0.45) * 2, 0, 1);
    return [(128 + dry * 40) * k, (146 + dry * 20) * k, (92 + dry * 10) * k];
  });
  const hctx = pixels(h, (x, y) => { const v = 150 + (g(x, y, n, 24, 67, 3) - 0.5) * 90; return [v, v, v]; });
  for (let i = 0; i < 900; i++) {
    const x = r() * n, y = r() * n, l = 3 + r() * 6;
    ctx.strokeStyle = `rgba(${r() < 0.5 ? '210,220,160' : '70,90,50'},${0.25 + r() * 0.3})`; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l * 0.4, y - l); ctx.stroke();
    hctx.strokeStyle = 'rgba(255,255,255,.4)'; hctx.beginPath(); hctx.moveTo(x, y); hctx.lineTo(x + l * 0.4, y - l); hctx.stroke();
  }
  return { map: tex(c), normalMap: normalMap(h, 2) };
}

// track ballast: packed pebbles
function gravel() {
  const n = 256, c = canvas(n), h = canvas(n), r = rng(91);
  const ctx = pixels(c, (x, y) => { const k = 1 + (g(x, y, n, 8, 93) - 0.5) * 0.25; return [150 * k, 142 * k, 132 * k]; });
  const hctx = pixels(h, () => [90, 90, 90]);
  for (let i = 0; i < 2600; i++) {
    const x = r() * n, y = r() * n, rad = 1.2 + r() * 2.6, v = 95 + r() * 100;
    ctx.fillStyle = `rgb(${v * (0.95 + r() * 0.1)},${v * 0.95},${v * 0.9})`; ctx.beginPath(); ctx.ellipse(x, y, rad, rad * (0.6 + r() * 0.4), r() * 3, 0, 7); ctx.fill();
    hctx.fillStyle = `rgb(${150 + r() * 100},${150 + r() * 100},${150 + r() * 100})`; hctx.beginPath(); hctx.ellipse(x, y, rad, rad * 0.8, 0, 0, 7); hctx.fill();
  }
  return { map: tex(c), normalMap: normalMap(h, 3) };
}

const MAKERS = {
  gravel: () => ({ t: gravel(), m: { roughness: 0.95, normal: 0.9 }, uv: 2.2, p: { bevel: 0.05 } }),
  turf: () => ({ t: turf(), m: { roughness: 0.95, normal: 0.7 }, uv: 4, p: { bevel: 0.06 } }),
  planks: () => ({ t: planks(), m: { roughness: 0.82, normal: 0.8 }, uv: 3, p: { bevel: 0.12 } }),
  stone: () => ({ t: stone(), m: { roughness: 0.88, normal: 0.9 }, uv: 3.2, p: { bevel: 0.14 } }),
  rock: () => ({ t: rock(), m: { roughness: 0.92, normal: 1.0 }, uv: 6, p: { bevel: 0.08 } }),
  metal: () => ({ t: metal(), m: { roughness: 0.42, metalness: 0.6, normal: 0.6, env: 0.9 }, uv: 2.4, p: { bevel: 0.22 } }),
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
