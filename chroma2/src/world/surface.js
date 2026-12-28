// Surface workshop: builds a colour map and a matching normal map from one
// painted height field. Creases darken and raised edges catch light in the
// colour map as well, which gives everything a hand-painted, toy-like read.
import * as THREE from 'three';
import { rng } from '../util.js';

// ------------------------------------------------------------ cached noise
const noises = new Map();
// tileable gradientless value noise, n x n, 0..1
export function noise(n, cells, seed = 1, oct = 3) {
  const key = `${n}|${cells}|${seed}|${oct}`;
  if (noises.has(key)) return noises.get(key);
  const out = new Float32Array(n * n);
  let amp = 0.5, norm = 0, c = cells;
  for (let o = 0; o < oct && c <= n / 2; o++, c *= 2, amp *= 0.5) {
    const r = rng(seed * 101 + o * 13 + 7), g = Float32Array.from({ length: c * c }, r);
    norm += amp;
    for (let y = 0; y < n; y++) {
      const fy = (y / n) * c, yi = fy | 0, ty = fy - yi, v = ty * ty * (3 - 2 * ty), r0 = yi * c, r1 = ((yi + 1) % c) * c;
      for (let x = 0; x < n; x++) {
        const fx = (x / n) * c, xi = fx | 0, tx = fx - xi, u = tx * tx * (3 - 2 * tx), x1 = (xi + 1) % c;
        out[y * n + x] += amp * ((g[r0 + xi] * (1 - u) + g[r0 + x1] * u) * (1 - v) + (g[r1 + xi] * (1 - u) + g[r1 + x1] * u) * v);
      }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] /= norm;
  noises.set(key, out);
  return out;
}

export function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
export function canvasTex(c, srgb = true, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// Draw a height map with ordinary canvas calls (grey level = height) and read
// it back as floats; `soft` blurs it so drawn edges become rounded ones.
export function drawHeight(n, draw, soft = 1) {
  const c = canvas(n), ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, n, n);
  draw(ctx, n);
  const src = ctx.getImageData(0, 0, n, n).data, h = new Float32Array(n * n);
  for (let i = 0; i < h.length; i++) h[i] = src[i * 4] / 255;
  return blur(h, n, soft);
}
export function blur(h, n, r) {
  r = Math.round(r);
  if (r < 1) return h;
  const w = 2 * r + 1, k = 1 / w;
  // box blur with a running sum, wrapping at the edges: rows, then columns
  const t = new Float32Array(n * n), a = new Float32Array(n * n), sum = new Float64Array(n);
  for (let y = 0; y < n; y++) {
    const o = y * n; let s = 0;
    for (let i = -r; i <= r; i++) s += h[o + ((i % n) + n) % n];
    for (let x = 0; x < n; x++) { t[o + x] = s * k; s += h[o + (x + r + 1) % n] - h[o + (x - r + n) % n]; }
  }
  for (let i = -r; i <= r; i++) { const o = (((i % n) + n) % n) * n; for (let x = 0; x < n; x++) sum[x] += t[o + x]; }
  for (let y = 0; y < n; y++) {
    const o = y * n, add = ((y + r + 1) % n) * n, sub = ((y - r + n) % n) * n;
    for (let x = 0; x < n; x++) { a[o + x] = sum[x] * k; sum[x] += t[add + x] - t[sub + x]; }
  }
  return a;
}

// h: Float32Array height field. color(i, x, y, h) -> writes rgb (0..255) in out.
// opts: strength (normal), cavity (0..1 painted creases), wide (crease radius px)
export function surface(n, h, color, { strength = 3, cavity = 0.6, wide = 4, draw = null } = {}) {
  const soft = blur(h, n, wide);
  const cm = canvas(n), cctx = cm.getContext('2d'), img = cctx.createImageData(n, n), out = [0, 0, 0];
  const nm = canvas(n), nctx = nm.getContext('2d'), nim = nctx.createImageData(n, n);
  const k = strength * (n / 512);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, q = i * 4;
    color(i, x, y, out);
    const cv = 1 + Math.max(-0.45, Math.min(0.22, (h[i] - soft[i]) * 2.6)) * cavity;
    img.data[q] = out[0] * cv; img.data[q + 1] = out[1] * cv; img.data[q + 2] = out[2] * cv; img.data[q + 3] = 255;
    const dx = (h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)]) * k * 4, dy = (h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]) * k * 4;
    const l = Math.hypot(dx, dy, 1);
    nim.data[q] = (-dx / l * 0.5 + 0.5) * 255; nim.data[q + 1] = (dy / l * 0.5 + 0.5) * 255; nim.data[q + 2] = (0.5 / l + 0.5) * 255; nim.data[q + 3] = 255;
  }
  cctx.putImageData(img, 0, 0);
  nctx.putImageData(nim, 0, 0);
  draw?.(cctx, n);
  return { map: canvasTex(cm), normalMap: canvasTex(nm, false) };
}

export const grey = (v) => { const g = Math.max(0, Math.min(255, Math.round(v * 255))); return `rgb(${g},${g},${g})`; };
export const mix = (a, b, t) => a + (b - a) * t;
export const mix3 = (a, b, t, k, out) => { out[0] = mix(a[0], b[0], t) * k; out[1] = mix(a[1], b[1], t) * k; out[2] = mix(a[2], b[2], t) * k; };
