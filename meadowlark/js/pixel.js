// Pixel-art toolkit: colour maths, a tiny pixel grid with automatic coloured
// outlines, and every tiling texture used on the 3D geometry.
import * as THREE from 'three';
import { RNG, clamp, hash2, noise2 } from './util.js';

// ---------- colour ----------
const cache = new Map();
export function rgb(hex) {
  let v = cache.get(hex);
  if (!v) { const n = parseInt(hex.slice(1), 16); v = [n >> 16, (n >> 8) & 255, n & 255]; cache.set(hex, v); }
  return v;
}
export const hex = (r, g, b) => '#' + ((1 << 24) | (clamp(Math.round(r), 0, 255) << 16) | (clamp(Math.round(g), 0, 255) << 8) | clamp(Math.round(b), 0, 255)).toString(16).slice(1);
export function mix(a, b, t) { const p = rgb(a), q = rgb(b); return hex(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t); }
// Shadows drift towards a cool plum, highlights towards candle yellow.
export const dark = (c, t = 0.28) => mix(c, '#2a1c3a', t);
export const light = (c, t = 0.25) => mix(c, '#fff0c0', t);
const tones = new Map();
export function tone(c) {
  let t = tones.get(c);
  if (!t) { t = { l: light(c, 0.26), m: c, d: dark(c, 0.24), dd: dark(c, 0.45), o: dark(c, 0.66) }; tones.set(c, t); }
  return t;
}

// ---------- canvas ----------
export function cv(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = false;
  return [c, g];
}
export class Grid {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Array(w * h).fill(null); }
  set(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : null; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  row(y, x0, x1, c) { for (let x = x0; x <= x1; x++) this.set(x, y, typeof c === 'function' ? c(x, y) : c); }
  col(x, y0, y1, c) { for (let y = y0; y <= y1; y++) this.set(x, y, c); }
  line(x0, y0, x1, y1, c, t = 1) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / n), y = Math.round(y0 + ((y1 - y0) * i) / n);
      const col = typeof c === 'function' ? c(i / n) : c;
      if (t === 1) this.set(x, y, col); else this.rect(x - ((t - 1) >> 1), y - ((t - 1) >> 1), t, t, col);
    }
  }
  disc(cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) this.set(x, y, typeof c === 'function' ? c(dx, dy, x, y) : c);
    }
  }
  // A shaded ball: light comes from the upper left.
  ball(cx, cy, rx, ry, col) {
    const t = tone(col);
    this.disc(cx, cy, rx, ry, (dx, dy) => { const s = dx * 0.6 + dy * 0.8; return s < -0.55 ? t.l : s < 0.25 ? t.m : s < 0.7 ? t.d : t.dd; });
  }
  outline(strength = 0.62) {
    const src = this.d.slice();
    const at = (x, y) => (x >= 0 && y >= 0 && x < this.w && y < this.h ? src[y * this.w + x] : null);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (at(x, y)) continue;
      const n = at(x, y - 1) || at(x - 1, y) || at(x + 1, y) || at(x, y + 1);
      if (n) this.d[y * this.w + x] = dark(n, strength);
    }
    return this;
  }
  blit(g, ox = 0, oy = 0, flip = false) {
    const im = g.getImageData(ox, oy, this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const c = this.d[y * this.w + (flip ? this.w - 1 - x : x)], i = (y * this.w + x) * 4;
      if (!c) { im.data[i + 3] = 0; continue; }
      const p = rgb(c);
      im.data[i] = p[0]; im.data[i + 1] = p[1]; im.data[i + 2] = p[2]; im.data[i + 3] = 255;
    }
    g.putImageData(im, ox, oy);
  }
  canvas() { const [c, g] = cv(this.w, this.h); this.blit(g); return c; }
}

export function texture(canvas, repeat = true) {
  const t = new THREE.CanvasTexture(canvas);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
export function crisp(g, w, h, cut = 110) { // threshold soft canvas text into hard pixels
  const im = g.getImageData(0, 0, w, h);
  for (let i = 3; i < im.data.length; i += 4) im.data[i] = im.data[i] > cut ? 255 : 0;
  g.putImageData(im, 0, 0);
}

// ---------- tiling textures (16 px to a yard, multiplied by vertex colour) ----------
const grey = (v) => { v = clamp(v, 0, 1) * 255; return hex(v, v, v); };
function paint(w, h, f) { const G = new Grid(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) G.set(x, y, f(x, y)); return G; }
const wrapNoise = (x, y, w, h, s) => { // tileable value noise
  const a = noise2(x / s, y / s, 5), b = noise2((x - w) / s, y / s, 5), c = noise2(x / s, (y - h) / s, 5), d = noise2((x - w) / s, (y - h) / s, 5);
  const u = x / w, v = y / h;
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
};
export const TEX = {};
export function makeTextures() {
  const T = (n, G) => { TEX[n] = texture(G.canvas()); };
  T('plain', paint(8, 8, (x, y) => grey(0.97 + 0.03 * (hash2(x, y, 1) > 0.5 ? 1 : 0))));
  // Wood grain runs along u.
  T('wood', paint(32, 32, (x, y) => {
    let v = 0.93;
    const g = hash2(Math.floor(x / 9 + hash2(0, y, 3) * 9), y, 2);
    if (g > 0.72) v = 0.82; else if (g < 0.12) v = 1.0;
    if (hash2(x, y, 9) > 0.985) v = 0.66;
    return grey(v);
  }));
  // One log is half a yard tall: lit on top, dark underneath.
  T('log', paint(32, 8, (x, y) => {
    const base = [1, 0.98, 0.93, 0.88, 0.82, 0.74, 0.62, 0.4][y];
    const g = hash2(Math.floor(x / 6 + y * 3.3), y, 4);
    return grey(base - (g > 0.75 ? 0.1 : 0) + (g < 0.1 ? 0.05 : 0));
  }));
  T('end', paint(8, 8, (x, y) => { const r = Math.hypot(x - 3.5, y - 3.5); return grey(r > 3.6 ? 0.55 : Math.floor(r) % 2 ? 0.86 : 1); }));
  T('stone', (() => {
    const G = new Grid(32, 32);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const off = (r % 2) * 4, v = 0.78 + hash2(c, r, 6) * 0.22;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const edge = x === 7 || y === 7, hi = y === 0 || x === 0, corner = (x === 0 || x === 6) && (y === 0 || y === 6);
        G.set((c * 8 + x + off) % 32, r * 8 + y, grey(edge || corner ? 0.5 : hi ? v + 0.08 : v - (hash2(c * 8 + x, r * 8 + y, 8) > 0.8 ? 0.08 : 0)));
      }
    }
    return G;
  })());
  T('brick', (() => {
    const G = new Grid(32, 32);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const r = y >> 2, xx = x + (r % 2) * 4, mortar = y % 4 === 3 || xx % 8 === 7;
      const v = 0.82 + hash2(((xx >> 3) + 8) % 4 + r * 7, r, 3) * 0.18;
      G.set(x, y, grey(mortar ? 0.62 : y % 4 === 0 ? v + 0.04 : v));
    }
    return G;
  })());
  T('shingle', (() => {
    const G = new Grid(32, 32);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const r = y >> 3, xx = x + (r % 2) * 3 + r * 5, id = hash2((xx >> 2) % 8, r, 11), yy = y % 8;
      const cut = yy === 7 || (yy === 6 && id > 0.55), v = 0.8 + id * 0.2;
      G.set(x, y, grey(cut ? 0.45 : xx % 4 === 3 ? 0.62 : yy < 2 ? v - 0.12 : v));
    }
    return G;
  })());
  T('clap', paint(32, 32, (x, y) => { const r = 7 - (y % 8); return grey(r === 0 ? 1 : r === 7 ? 0.7 : 0.94 - (hash2(Math.floor(x / 6), y, 2) > 0.88 ? 0.05 : 0)); }));
  T('cloth', paint(16, 16, (x, y) => grey(0.93 + ((x + y) % 2) * 0.05 - (y % 8 === 7 ? 0.06 : 0))));
  T('hay', paint(16, 16, (x, y) => grey(0.75 + hash2(Math.floor(x / 3), y, 7) * 0.25)));
  T('rock', paint(16, 16, (x, y) => { const n = wrapNoise(x, y, 16, 16, 4); return grey(n > 0.62 ? 1 : n > 0.4 ? 0.88 : 0.74); }));
  // Ground detail lookups: a tone index in red, read through a seasonal ramp.
  const ground = paint(128, 128, (x, y) => {
    const n = wrapNoise(x, y, 128, 128, 11) * 0.6 + wrapNoise(x + 40, y + 9, 128, 128, 5) * 0.4;
    let v = n > 0.62 ? 0.62 : n > 0.42 ? 0.45 : 0.3;
    const cx = Math.floor(x / 4), cy = Math.floor(y / 4), h = hash2(cx, cy, 12);
    if (h > 0.72) { // little v-shaped grass ticks
      const lx = x % 4, ly = y % 4;
      if ((ly === 1 && (lx === 0 || lx === 2)) || (ly === 2 && lx === 1)) v += 0.22;
    } else if (h < 0.1 && x % 4 === 1 && y % 4 === 2) v -= 0.16;
    return grey(v);
  });
  const dirt = paint(128, 128, (x, y) => {
    const n = wrapNoise(x, y, 128, 128, 9);
    let v = n > 0.6 ? 0.66 : n > 0.4 ? 0.5 : 0.36;
    const h = hash2(x, y, 13);
    if (h > 0.985) v = 0.9; else if (h > 0.965) v = 0.2;
    return grey(v);
  });
  TEX.ground = texture(ground.canvas()); TEX.dirt = texture(dirt.canvas());
  TEX.ground.colorSpace = TEX.dirt.colorSpace = THREE.NoColorSpace;
}

// Painted signboard with period lettering, chunked down to pixels.
export function signTexture(text, { w = 96, h = 16, bg = '#3b5145', fg = '#ecd9a0', font = 'Gothic', size = 14 } = {}) {
  const [c, g] = cv(w, h), [t, tg] = cv(w, h);
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = fg; g.globalAlpha = 0.7; g.strokeRect(1.5, 1.5, w - 3, h - 3); g.globalAlpha = 1;
  size = Math.round(h * 0.78); tg.letterSpacing = '1px'; tg.font = `${size}px ${font}, serif`; tg.textAlign = 'center'; tg.textBaseline = 'middle'; tg.fillStyle = fg;
  while (size > 6 && tg.measureText(text).width > w - 8) { size--; tg.font = `${size}px ${font}, serif`; }
  tg.fillText(text, w / 2, h / 2 + 1);
  crisp(tg, w, h);
  g.drawImage(t, 0, 0);
  return texture(c, false);
}
export const seeded = (s) => new RNG(s);
