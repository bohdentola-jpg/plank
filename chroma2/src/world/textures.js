// Shared surface textures, all painted in code. Everything is kept pale and
// fairly clean, because the level's vertex colours tint it and ink covers it.
import * as THREE from 'three';
import { rng } from '../util.js';
import { noise, canvas, canvasTex, drawHeight, blur, surface, grey, mix, mix3 } from './surface.js';

const cache = new Map();

// Rounded slabs in a grid. returns the height field and each pixel's tile id.
function tileField(n, cols, rows, gap, seed, { round = 6, offset = 0, tilt = 0.1 } = {}) {
  const r = rng(seed), lev = Array.from({ length: cols * rows }, () => r());
  const w = n / cols, hh = n / rows;
  const h = drawHeight(n, (ctx) => {
    ctx.fillStyle = grey(0.12); ctx.fillRect(0, 0, n, n);
    for (let j = 0; j < rows; j++) for (let i = -1; i <= cols; i++) {
      const id = j * cols + ((i + cols) % cols), x = i * w + (j % 2) * offset * w;
      ctx.fillStyle = grey(0.62 + lev[id] * tilt);
      ctx.beginPath(); ctx.roundRect(x + gap, j * hh + gap, w - gap * 2, hh - gap * 2, round); ctx.fill();
    }
  }, 2);
  const idAt = (x, y) => { const j = Math.min(rows - 1, (y / hh) | 0); return j * cols + ((((x - (j % 2) * offset * w) / w + cols) % cols) | 0); };
  return { h, idAt, lev };
}

const MAKERS = {
  // cast concrete slabs with form-tie dimples
  concrete({ base = [222, 218, 210], seams = 2, seed = 3, size = 512, stain = 0.5 }) {
    const n = size, step = n / seams, a = noise(n, 4, seed), b = noise(n, 48, seed + 1, 2);
    const { h, idAt, lev } = tileField(n, seams, seams, seams > 3 ? 4 : 2.5, seed, { round: seams > 3 ? 5 : 8, tilt: 0.04, offset: seams > 3 ? 0.5 : 0 });
    if (seams <= 3) {
      const dots = drawHeight(n, (ctx) => {
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, n, n); ctx.fillStyle = '#000';
        for (let j = 0; j < seams; j++) for (let i = 0; i < seams; i++) for (const [u, v] of [[0.12, 0.12], [0.88, 0.12], [0.12, 0.88], [0.88, 0.88]]) { ctx.beginPath(); ctx.arc((i + u) * step, (j + v) * step, n * 0.011, 0, 7); ctx.fill(); }
      }, 1);
      for (let i = 0; i < h.length; i++) h[i] -= (1 - dots[i]) * 0.28;
    }
    for (let i = 0; i < h.length; i++) h[i] += (b[i] - 0.5) * 0.035;
    return surface(n, h, (i, x, y, out) => {
      const k = 1 + (a[i] - 0.5) * 0.12 * (0.6 + stain) + (b[i] - 0.5) * 0.05 + (lev[idAt(x, y)] - 0.5) * (seams > 3 ? 0.2 : 0.06), cool = (a[i] - 0.5) * 10;
      out[0] = base[0] * k + cool; out[1] = base[1] * k; out[2] = base[2] * k - cool;
    }, { strength: 2.4 });
  },

  // plaza-sized stone pavers, a few of them split into halves and quarters
  pavers({ seed = 7, size = 512 }) {
    const n = size, r = rng(seed), g = 4, w = n / g, rects = [];
    for (let j = 0; j < g; j++) for (let i = 0; i < g; i++) {
      const q = r(), x = i * w, y = j * w;
      if (q < 0.2) rects.push([x, y, w, w / 2], [x, y + w / 2, w, w / 2]);
      else if (q < 0.38) rects.push([x, y, w / 2, w], [x + w / 2, y, w / 2, w]);
      else rects.push([x, y, w, w]);
    }
    const tint = canvas(n), tc = tint.getContext('2d', { willReadFrequently: true });
    const h = drawHeight(n, (ctx) => {
      ctx.fillStyle = grey(0.1); ctx.fillRect(0, 0, n, n);
      tc.fillStyle = grey(0.35); tc.fillRect(0, 0, n, n);
      for (const [x, y, a, b] of rects) {
        ctx.fillStyle = grey(0.62 + r() * 0.06); ctx.beginPath(); ctx.roundRect(x + 2.5, y + 2.5, a - 5, b - 5, 7); ctx.fill();
        tc.fillStyle = grey(0.5 + r() * 0.5); tc.fillRect(x + 1, y + 1, a - 2, b - 2);
      }
    }, 2);
    const t = tc.getImageData(0, 0, n, n).data, a = noise(n, 5, seed), b = noise(n, 64, seed + 2, 2);
    for (let i = 0; i < h.length; i++) h[i] += (b[i] - 0.5) * 0.04;
    return surface(n, h, (i, x, y, out) => mix3([198, 200, 212], [226, 222, 214], t[i * 4] / 255, 0.96 + (a[i] - 0.5) * 0.1 + (b[i] - 0.5) * 0.06, out), { strength: 2.6 });
  },

  // bar grating with cross rods
  grate({ size = 256 }) {
    const n = size, bars = 8, w = n / bars, a = noise(n, 8, 21);
    const h = drawHeight(n, (ctx) => {
      ctx.fillStyle = grey(0.05); ctx.fillRect(0, 0, n, n);
      ctx.fillStyle = grey(0.45); for (let i = 0; i < 4; i++) ctx.fillRect(0, (i + 0.5) * n / 4 - 4, n, 8);
      ctx.fillStyle = grey(0.9); for (let i = 0; i < bars; i++) ctx.fillRect(i * w + w * 0.24, 0, w * 0.52, n);
      ctx.fillStyle = grey(0.95); ctx.fillRect(0, 0, n, 7); ctx.fillRect(0, n - 7, n, 7);
    }, 1);
    return surface(n, h, (i, x, y, out) => { const k = mix(0.2, 1, Math.min(1, h[i] * 1.25)) * (0.95 + a[i] * 0.1); out[0] = 178 * k; out[1] = 186 * k; out[2] = 200 * k; }, { strength: 2.2, cavity: 0.8 });
  },

  // corrugated steel: broad flat ribs with a bolted rail top and bottom
  corrugated({ size = 512 }) {
    const n = size, ribs = 10, a = noise(n, 6, 33), b = noise(n, 40, 34, 2), h = new Float32Array(n * n);
    for (let x = 0; x < n; x++) {
      const f = ((x / n) * ribs) % 1, v = f < 0.12 ? f / 0.12 : f < 0.5 ? 1 : f < 0.62 ? 1 - (f - 0.5) / 0.12 : 0, s = v * v * (3 - 2 * v);
      for (let y = 0; y < n; y++) h[y * n + x] = y < 16 || y > n - 17 ? 1.05 : 0.25 + s * 0.55;
    }
    return surface(n, blur(h, n, 1), (i, x, y, out) => {
      const wear = Math.max(0, b[i] * 0.6 + a[i] * 0.6 - 0.78) * 1.6, k = 0.97 + (a[i] - 0.5) * 0.1;
      out[0] = 240 * k * (1 - wear * 0.2); out[1] = 240 * k * (1 - wear * 0.36); out[2] = 242 * k * (1 - wear * 0.46);
    }, { strength: 4, cavity: 0.7 });
  },

  // framed plank crate
  wood({ size = 512 }) {
    const n = size, planks = 5, p = n / planks, r = rng(5), tone = Array.from({ length: planks }, () => r()), a = noise(n, 4, 9), fr = n * 0.085;
    const frame = (x, y) => x < fr || y < fr || x > n - fr || y > n - fr;
    const brace = (x, y) => Math.abs(x - y) < fr * 0.62 && !frame(x, y);
    const h = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const e = Math.min(y % p, p - (y % p)), g = Math.sin(y * 0.55 + a[y * n + x] * 26 + Math.floor(y / p) * 9) * 0.02;
      h[y * n + x] = frame(x, y) ? 0.92 + g : brace(x, y) ? 0.82 + g : Math.min(1, e / 4) * 0.3 + 0.22 + g;
    }
    return surface(n, blur(h, n, 1), (i, x, y, out) => {
      const f = frame(x, y) || brace(x, y), t = f ? 0.75 : tone[(y / p) | 0];
      const gr = Math.sin((f && (x < fr || x > n - fr) ? x : y) * 0.8 + a[i] * 34) * 0.5 + 0.5;
      mix3([196, 142, 88], [232, 184, 124], t * 0.7 + gr * 0.3, 0.95 + a[i] * 0.1, out);
    }, { strength: 2.4, cavity: 0.8, draw: (ctx) => { ctx.fillStyle = 'rgba(70,52,44,.75)'; for (const [u, v] of [[0.045, 0.045], [0.955, 0.045], [0.045, 0.955], [0.955, 0.955], [0.045, 0.5], [0.955, 0.5]]) { ctx.beginPath(); ctx.arc(u * n, v * n, n * 0.012, 0, 7); ctx.fill(); } } });
  },

  hazard({ size = 256 }) {
    const n = size, a = noise(n, 8, 8), h = new Float32Array(n * n).fill(0.5);
    return surface(n, h, (i, x, y, out) => {
      const s = (((x + y) / n) * 4) % 1, e = Math.min(1, Math.max(0, (Math.abs(s - 0.5) - 0.25) * 40 + 0.5));
      mix3([44, 38, 62], [255, 205, 40], e, 0.96 + (a[i] - 0.5) * 0.12, out);
    }, { strength: 1 });
  },

  // plaza floor: warm hex-ish terrazzo inside a banded square
  plazaTiles({ size = 1024 }) {
    const n = size, g = 8, w = n / g, a = noise(n, 6, 4), b = noise(n, 96, 6, 1);
    const { h, idAt, lev } = tileField(n, g, g, 3, 12, { round: 9, tilt: 0.05 });
    const pal = [[244, 230, 210], [232, 212, 190], [226, 164, 134], [122, 158, 178]];
    return surface(n, h, (i, x, y, out) => {
      const id = idAt(x, y), cx = id % g, cy = (id / g) | 0, ring = Math.max(Math.abs(cx - 3.5), Math.abs(cy - 3.5));
      const p = ring > 3 ? pal[2] : ring < 1 ? pal[3] : (cx + cy) % 2 ? pal[0] : pal[1];
      const fleck = b[i] > 0.86 ? 1.1 : b[i] < 0.13 ? 0.88 : 1, k = (0.96 + lev[id] * 0.07 + (a[i] - 0.5) * 0.08) * fleck;
      out[0] = p[0] * k; out[1] = p[1] * k; out[2] = p[2] * k;
    }, { strength: 2.2 });
  },

  // one storey of a shopping street: two window bays per tile
  facade({ size = 1024, seed = 1 }) {
    const n = size, r = rng(seed * 7 + 1), cols = 2, rows = 2, cw = n / cols, rh = n / rows, a = noise(n, 5, seed);
    const wins = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) wins.push({ x: x * cw + cw * 0.2, y: y * rh + rh * 0.2, w: cw * 0.6, h: rh * 0.56, arch: (x + y + seed) % 3 === 0, lit: r() < 0.6, c: r(), t: r() });
    const path = (ctx, q, p) => { ctx.beginPath(); ctx.roundRect(q.x - p, q.y - p, q.w + p * 2, q.h + p * 2, q.arch ? [q.w * 0.45, q.w * 0.45, 6, 6] : 8); };
    const h = drawHeight(n, (ctx) => {
      ctx.fillStyle = grey(0.5); ctx.fillRect(0, 0, n, n);
      for (let j = 0; j < rows; j++) { ctx.fillStyle = grey(0.72); ctx.fillRect(0, j * rh, n, rh * 0.055); ctx.fillStyle = grey(0.42); ctx.fillRect(0, j * rh + rh * 0.055, n, 4); }
      for (const q of wins) {
        ctx.fillStyle = grey(0.85); path(ctx, q, 16); ctx.fill();
        ctx.fillStyle = grey(0.12); path(ctx, q, 0); ctx.fill();
        ctx.fillStyle = grey(0.6); ctx.save(); path(ctx, q, 0); ctx.clip(); ctx.fillRect(q.x + q.w / 2 - 6, q.y, 12, q.h); ctx.fillRect(q.x, q.y + q.h * 0.36, q.w, 11); ctx.restore();
        ctx.fillStyle = grey(1); ctx.fillRect(q.x - 26, q.y + q.h + 10, q.w + 52, 20);
      }
    }, 2);
    const e = canvas(n), ex = e.getContext('2d');
    ex.fillStyle = '#000'; ex.fillRect(0, 0, n, n);
    const glass = (ctx, q, lit) => {
      ctx.save(); path(ctx, q, 0); ctx.clip();
      const g = ctx.createLinearGradient(q.x, q.y, q.x + q.w * 0.5, q.y + q.h);
      if (lit) { g.addColorStop(0, q.c < 0.5 ? '#ffd890' : '#ffc27a'); g.addColorStop(1, q.c < 0.5 ? '#ff9f5a' : '#ff8a78'); } else { g.addColorStop(0, '#8fd6f4'); g.addColorStop(0.5, '#4a8fc8'); g.addColorStop(1, '#33599c'); }
      ctx.fillStyle = g; ctx.fillRect(q.x, q.y, q.w, q.h);
      // curtains, a shelf of pots or a cat-sized silhouette: tiny signs of life
      ctx.fillStyle = lit ? 'rgba(140,50,70,.55)' : 'rgba(235,240,255,.5)';
      if (q.t < 0.4) for (const s of [0, 1]) { ctx.beginPath(); const x0 = s ? q.x + q.w : q.x, d = s ? -1 : 1; ctx.moveTo(x0, q.y); ctx.lineTo(x0 + d * q.w * 0.36, q.y); ctx.quadraticCurveTo(x0 + d * q.w * 0.3, q.y + q.h * 0.6, x0 + d * q.w * 0.1, q.y + q.h); ctx.lineTo(x0, q.y + q.h); ctx.fill(); }
      else if (q.t < 0.75) { ctx.fillStyle = lit ? 'rgba(90,40,70,.6)' : 'rgba(30,50,90,.6)'; for (let k = 0; k < 3; k++) { const px = q.x + q.w * (0.2 + k * 0.3); ctx.beginPath(); ctx.roundRect(px - 14, q.y + q.h - 30, 28, 30, 5); ctx.arc(px, q.y + q.h - 44, 20 + k * 4, 0, 7); ctx.fill(); } }
      if (!lit) { ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.moveTo(q.x, q.y + q.h * 0.75); ctx.lineTo(q.x + q.w * 0.75, q.y); ctx.lineTo(q.x + q.w, q.y); ctx.lineTo(q.x, q.y + q.h * 1.05); ctx.fill(); }
      ctx.fillStyle = 'rgba(58,48,84,1)'; ctx.fillRect(q.x + q.w / 2 - 6, q.y, 12, q.h); ctx.fillRect(q.x, q.y + q.h * 0.36, q.w, 11);
      ctx.restore();
    };
    for (const q of wins) if (q.lit) { ex.globalAlpha = 0.65; glass(ex, q, true); ex.globalAlpha = 1; }
    const out = surface(n, h, (i, x, y, o) => { const k = 0.985 + (a[i] - 0.5) * 0.07; o[0] = 244 * k; o[1] = 240 * k; o[2] = 234 * k; }, { strength: 2.4, cavity: 0.7, wide: 6, draw: (ctx) => { for (const q of wins) glass(ctx, q, q.lit); } });
    return { ...out, emissiveMap: canvasTex(e) };
  },

  grass({ size = 512 }) {
    const n = size, a = noise(n, 5, 77), r = rng(78);
    const h = drawHeight(n, (ctx) => {
      ctx.fillStyle = grey(0.3); ctx.fillRect(0, 0, n, n);
      ctx.lineCap = 'round';
      for (let i = 0; i < 2600; i++) {
        const x = r() * n, y = r() * n, l = 7 + r() * 11, d = (r() - 0.5) * 8;
        ctx.strokeStyle = grey(0.4 + (i / 2600) * 0.55); ctx.lineWidth = 2 + r() * 2;
        for (const [ox, oy] of [[0, 0], [n, 0], [-n, 0], [0, n], [0, -n]]) { if (x + ox < -20 || x + ox > n + 20 || y + oy < -20 || y + oy > n + 20) continue; ctx.beginPath(); ctx.moveTo(x + ox, y + oy); ctx.quadraticCurveTo(x + ox + d * 0.3, y + oy - l * 0.6, x + ox + d, y + oy - l); ctx.stroke(); }
      }
    }, 1);
    return surface(n, h, (i, x, y, out) => mix3([70, 158, 84], [168, 220, 92], Math.min(1, a[i] * 0.55 + h[i] * 0.55), 0.95 + (a[i] - 0.5) * 0.16, out), { strength: 0.7, cavity: 0.4 });
  },

  plain({ v = 232 }) {
    const n = 128, a = noise(n, 6, 3), h = new Float32Array(n * n).fill(0.5);
    const c = surface(n, h, (i, x, y, out) => { out[0] = out[1] = out[2] = v * (1 + (a[i] - 0.5) * 0.05); }, { strength: 0 });
    return { map: c.map };
  },
};

export function getTex(name, opts = {}) {
  const key = name + JSON.stringify(opts);
  if (!cache.has(key)) cache.set(key, MAKERS[name](opts));
  return cache.get(key);
}

// ---------------------------------------------------------------------------
// Lettered boards. Slightly slanted type on a panel with a thick rim.
export const SIGN_FONT = '"Rubik Mono One", "Lilita One", "Arial Black", Impact, sans-serif';
export function signTexture(text, { w = 512, h = 128, bg = '#1c1633', fg = '#ffffff', accent = '#ff2e88', font = SIGN_FONT, size = 72, stroke = null } = {}) {
  const c = canvas(w, h), ctx = c.getContext('2d');
  if (bg) {
    ctx.fillStyle = accent; ctx.beginPath(); ctx.roundRect(0, 0, w, h, Math.min(w, h) * 0.2); ctx.fill();
    const b = Math.min(w, h) * 0.06;
    ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(b, b, w - b * 2, h - b * 2, Math.min(w, h) * 0.15); ctx.fill();
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(0.5, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(b, b, w - b * 2, h - b * 2, Math.min(w, h) * 0.15); ctx.fill();
  }
  let fs = size;
  ctx.font = `${fs}px ${font}`;
  const tall = h > w * 1.5; // vertical boards stack their letters
  if (!tall) { const m = ctx.measureText(text).width; if (m > w * 0.88) { fs *= (w * 0.88) / m; ctx.font = `${fs}px ${font}`; } }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const put = (s, x, y) => {
    if (stroke) { ctx.lineWidth = fs * 0.16; ctx.strokeStyle = stroke; ctx.strokeText(s, x, y); }
    ctx.fillStyle = fg; ctx.fillText(s, x, y);
  };
  if (tall) {
    const L = [...text], step = Math.min(size * 1.12, (h * 0.92) / L.length);
    ctx.font = `${Math.min(size, step * 0.95)}px ${font}`;
    L.forEach((s, i) => put(s, w / 2, h / 2 + (i - (L.length - 1) / 2) * step));
  } else put(text, w / 2, h / 2 + fs * 0.04);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
