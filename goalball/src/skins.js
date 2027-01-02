// Every ball is a small recipe — shape, pattern, three colours, finish, number —
// painted onto a sphere map in code. Patterns are evaluated on the surface
// direction (x, y, z), so nothing pinches at the poles.

const PHI = (1 + Math.sqrt(5)) / 2;
const norm = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); };
const signs = (v) => {
  let out = [[]];
  for (const c of v) out = out.flatMap((o) => (c ? [[...o, c], [...o, -c]] : [[...o, 0]]));
  return out;
};
const cyc = (v) => [v, [v[2], v[0], v[1]], [v[1], v[2], v[0]]];
const ICO = cyc([0, 1, PHI]).flatMap(signs).map(norm);
const DODEC = [...signs([1, 1, 1]), ...cyc([0, PHI, 1 / PHI]).flatMap(signs)].map(norm);
const TETRA = [[0, 0.24, 1], [0.94, 0.28, -0.34], [-0.94, 0.28, -0.34], [0, -1, 0.02]].map(norm);
const frame = (n) => {           // tangent axes at n, with v pointing up-ish
  const up = Math.abs(n[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0];
  const d = up[0] * n[0] + up[1] * n[1] + up[2] * n[2];
  const v = norm([up[0] - d * n[0], up[1] - d * n[1], up[2] - d * n[2]]);
  const u = [v[1] * n[2] - v[2] * n[1], v[2] * n[0] - v[0] * n[2], v[0] * n[1] - v[1] * n[0]];
  return { n, u, v };
};
const TETRA_F = TETRA.map(frame), ICO_F = ICO.map(frame);

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const sstep = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const line = (d, w, s = 0.012) => 1 - sstep(w - s, w + s, Math.abs(d));
const mix = (o, c, t) => { o[0] += (c[0] - o[0]) * t; o[1] += (c[1] - o[1]) * t; o[2] += (c[2] - o[2]) * t; };
const shade = (o, k) => { o[0] *= k; o[1] *= k; o[2] *= k; };
const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const WHITE = [255, 255, 255];

// Lattice noise.
const P = new Uint8Array(512);
{ let s = 7; for (let i = 0; i < 256; i++) P[i] = i;
  for (let i = 255; i > 0; i--) { s = (s * 48271) % 2147483647; const j = s % (i + 1); [P[i], P[j]] = [P[j], P[i]]; }
  for (let i = 0; i < 256; i++) P[i + 256] = P[i]; }
export function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  x -= X; y -= Y; z -= Z;
  const u = x * x * (3 - 2 * x), v = y * y * (3 - 2 * y), w = z * z * (3 - 2 * z);
  const h = (a, b, c) => P[P[P[(X + a) & 255] + ((Y + b) & 255)] + ((Z + c) & 255)] / 255;
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h(0, 0, 0), h(1, 0, 0), u), l(h(0, 1, 0), h(1, 1, 0), u), v),
    l(l(h(0, 0, 1), h(1, 0, 1), u), l(h(0, 1, 1), h(1, 1, 1), u), v), w);
}
export const fbm = (x, y, z, o = 4) => {
  let a = 0.5, s = 0, t = 0;
  for (let i = 0; i < o; i++) { s += a * noise(x, y, z); t += a; x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; }
  return s / t;
};

// Distance-like value for a five-pointed star: < 0 inside.
function star5(u, v, r) {
  const a = Math.atan2(u, v), seg = Math.PI * 2 / 5;
  const k = Math.abs(((a % seg) + seg * 1.5) % seg - seg / 2) ;
  const d = Math.hypot(u, v), px = d * Math.cos(k), py = d * Math.sin(k);
  // Edge from outer tip (r, 0) to inner notch.
  const ir = r * 0.5, nx = ir * Math.cos(seg / 2), ny = ir * Math.sin(seg / 2);
  const ex = nx - r, ey = ny, l = Math.hypot(ex, ey);
  return ((px - r) * ey - py * ex) / l;
}
const nearest = (set, x, y, z) => {
  let best = -2, at = 0;
  for (let i = 0; i < set.length; i++) { const n = set[i].n || set[i], d = n[0] * x + n[1] * y + n[2] * z; if (d > best) { best = d; at = i; } }
  return [at, best];
};
const planar = (f, d, x, y, z) => [
  (f.u[0] * x + f.u[1] * y + f.u[2] * z) / d,
  (f.v[0] * x + f.v[1] * y + f.v[2] * z) / d,
];
function hexEdge(u, v, s) {       // 0 at tile edges, larger inside
  u /= s; v /= s;
  const q = [1, 1.7320508];
  const a = [((u % q[0]) + q[0]) % q[0] - 0.5, ((v % q[1]) + q[1]) % q[1] - 0.866];
  const b = [(((u - 0.5) % q[0]) + q[0]) % q[0] - 0.5, (((v - 0.866) % q[1]) + q[1]) % q[1] - 0.866];
  const g = a[0] * a[0] + a[1] * a[1] < b[0] * b[0] + b[1] * b[1] ? a : b;
  const ax = Math.abs(g[0]), ay = Math.abs(g[1]);
  return 0.5 - Math.max(ax, ax * 0.5 + ay * 0.866);
}
const seamCurve = (x, y, z) => z + 1.45 * (x * x - y * y);

// Each pattern paints `o` for surface direction (x, y, z).
export const PATTERNS = {
  solid: { label: 'Solid', f(o, x, y, z, a) { mix(o, a, 1); } },

  football: { label: 'Football', f(o, x, y, z, a, b, c) {
    mix(o, a, 1);
    const g = noise(x * 46, y * 46, z * 46);
    shade(o, 0.84 + 0.26 * g + 0.1 * fbm(x * 3, y * 3, z * 3, 3));
    const r = Math.hypot(y, z) || 1e-6, ang = Math.atan2(y, z);
    const seam = Math.min(Math.abs(Math.sin(ang * 2)) / 2, 1) * r;
    shade(o, 1 - 0.45 * line(seam, 0.012));
    mix(o, b, line(Math.abs(x) - 0.66, 0.065));
    // Laces sit on the +z side.
    if (z > 0) {
      mix(o, c, line(y, 0.022) * (1 - sstep(0.3, 0.32, Math.abs(x))));
      const k = x / 0.085, cell = Math.abs(k - Math.round(k)) * 0.085;
      if (Math.abs(x) < 0.3) mix(o, c, line(cell, 0.02, 0.008) * (1 - sstep(0.11, 0.125, Math.abs(y))));
    }
  } },

  soccer: { label: 'Soccer', f(o, x, y, z, a, b, c) {
    let p1 = -9, p2 = -9, k = 0;
    for (let i = 0; i < 12; i++) { const n = ICO[i], d = (n[0] * x + n[1] * y + n[2] * z) / 2.327; if (d > p1) { p2 = p1; p1 = d; k = 1; } else if (d > p2) p2 = d; }
    for (let i = 0; i < 20; i++) { const n = DODEC[i], d = (n[0] * x + n[1] * y + n[2] * z) / 2.267; if (d > p1) { p2 = p1; p1 = d; k = 0; } else if (d > p2) p2 = d; }
    const e = (p1 - p2) * 2.3;
    mix(o, k ? b : a, 1);
    shade(o, 0.9 + 0.1 * sstep(0, 0.12, e));
    mix(o, c, 1 - sstep(0.008, 0.024, e));
  } },

  basketball: { label: 'Basketball', f(o, x, y, z, a, b) {
    mix(o, a, 1);
    shade(o, 0.86 + 0.2 * noise(x * 52, y * 52, z * 52));
    const w = 0.022;
    mix(o, b, Math.max(line(x, w), line(y, w), line(Math.hypot(x - Math.sign(x) * 0.98, y * 0.82) - 0.62, w)));
  } },

  tennis: { label: 'Tennis', f(o, x, y, z, a, b) {
    mix(o, a, 1);
    shade(o, 0.82 + 0.28 * fbm(x * 30, y * 30, z * 30, 2));
    mix(o, b, line(seamCurve(x, y, z), 0.075, 0.03));
  } },

  baseball: { label: 'Baseball', f(o, x, y, z, a, b) {
    mix(o, a, 1);
    const s = seamCurve(x, y, z), run = Math.atan2(y, x) * 13 + Math.abs(s) * 3.2;
    shade(o, 1 - 0.22 * line(s, 0.02));
    if (Math.abs(s) > 0.03 && Math.abs(s) < 0.2) mix(o, b, line(((run % 1) + 1) % 1 - 0.5, 0.17, 0.08));
  } },

  volleyball: { label: 'Volleyball', f(o, x, y, z, a, b, c) {
    const X = Math.abs(x), Y = Math.abs(y), Z = Math.abs(z);
    let u, k;
    if (X >= Y && X >= Z) { u = y / X; k = 0; } else if (Y >= X && Y >= Z) { u = z / Y; k = 1; } else { u = x / Z; k = 2; }
    const s = [X, Y, Z].sort((p, q) => q - p), edge = s[0] - s[1];
    const band = Math.abs(u) < 0.34 ? 0 : 1;
    mix(o, band ? [b, c, b][k] : a, 1);
    shade(o, 1 - 0.5 * Math.max(line(Math.abs(u) - 0.34, 0.012), 1 - sstep(0.006, 0.02, edge)));
  } },

  beach: { label: 'Beach', f(o, x, y, z, a, b, c) {
    const t = (Math.atan2(z, x) / (Math.PI * 2) + 1) * 6, i = Math.floor(t) % 6;
    mix(o, [a, b, c][i % 3], 1);
    const q = Math.abs(t - Math.round(t)) * Math.hypot(x, z);
    shade(o, 1 - 0.18 * line(q, 0.03));
    mix(o, a, sstep(0.955, 0.965, Math.abs(y)));
  } },

  stars: { label: 'Star caps', f(o, x, y, z, a, b, c) {
    mix(o, a, 1);
    shade(o, 0.86 + 0.26 * fbm(x * 2, y * 26, z * 2, 2));
    const [i, d] = nearest(TETRA_F, x, y, z);
    const ang = Math.acos(clamp(d, -1, 1));
    mix(o, c, 1 - sstep(0.78, 0.8, ang));
    if (ang < 0.66) {
      const [u, v] = planar(TETRA_F[i], d, x, y, z);
      mix(o, b, 1 - sstep(0.6, 0.62, ang));
      if (ang < 0.6) {
        shade(o, 0.74 + 0.26 * sstep(0.02, 0.1, hexEdge(u, v, 0.17)));
        const s = star5(u, v, 0.4);
        shade(o, 1 - 0.45 * (1 - sstep(0.02, 0.05, s)));
        mix(o, c, 1 - sstep(-0.008, 0.008, s));
      }
    }
  } },

  stripes: { label: 'Stripes', f(o, x, y, z, a, b, c) {
    const t = (y + 1) * 3.5, i = Math.floor(t), q = t - i;
    mix(o, [a, b, a, c, a, b, a][clamp(i, 0, 6)], 1);
    shade(o, 1 - 0.15 * (1 - sstep(0, 0.06, Math.min(q, 1 - q))));
  } },

  swirl: { label: 'Swirl', f(o, x, y, z, a, b, c) {
    const t = ((Math.atan2(z, x) / (Math.PI * 2) + y * 0.55) * 6 + 60) % 3;
    const i = Math.floor(t), q = t - i, s = 0.03;
    const cs = [a, b, c];
    mix(o, cs[i], 1);
    mix(o, cs[(i + 1) % 3], sstep(1 - s, 1, q) * 0.5);
  } },

  dots: { label: 'Dots', f(o, x, y, z, a, b, c) {
    mix(o, a, 1);
    const [i, d] = nearest(ICO_F, x, y, z), ang = Math.acos(clamp(d, -1, 1));
    mix(o, i % 2 ? b : c, 1 - sstep(0.31, 0.33, ang));
  } },

  checker: { label: 'Checker', f(o, x, y, z, a, b) {
    const u = Math.floor((Math.atan2(z, x) / Math.PI + 1) * 5), v = Math.floor(Math.acos(clamp(y, -1, 1)) / Math.PI * 6);
    mix(o, (u + v) & 1 ? a : b, 1);
  } },

  starry: { label: 'All stars', f(o, x, y, z, a, b, c) {
    mix(o, a, 1);
    const [i, d] = nearest(ICO_F, x, y, z);
    const [u, v] = planar(ICO_F[i], d, x, y, z);
    const s = star5(u, v, 0.36);
    mix(o, c, 1 - sstep(0.03, 0.045, s));
    mix(o, b, 1 - sstep(-0.01, 0.01, s));
  } },

  tiger: { label: 'Tiger', f(o, x, y, z, a, b, c) {
    mix(o, a, 1);
    mix(o, c, sstep(0.35, 0.85, -y) * 0.9);
    const w = fbm(x * 3, y * 3, z * 3, 3) - 0.5;
    const s = Math.sin(y * 17 + w * 9 + Math.sin(Math.atan2(z, x) * 3) * 1.4);
    mix(o, b, sstep(0.28, 0.42, s * (0.6 + noise(x * 4 + 9, y * 2, z * 4) * 0.9)));
  } },

  camo: { label: 'Camo', f(o, x, y, z, a, b, c) {
    mix(o, a, 1);
    mix(o, b, sstep(0.52, 0.535, fbm(x * 2.6 + 3, y * 2.6, z * 2.6, 3)));
    mix(o, c, sstep(0.56, 0.575, fbm(x * 2.9, y * 2.9 + 8, z * 2.9, 3)));
  } },

  lava: { label: 'Lava', f(o, x, y, z, a, b, c) {
    const n = Math.abs(fbm(x * 2.6, y * 2.6, z * 2.6 + 4, 5) - 0.5) * 2;
    mix(o, a, 1);
    shade(o, 0.7 + 0.6 * fbm(x * 9, y * 9, z * 9, 3));
    mix(o, b, 1 - sstep(0.06, 0.22, n));
    mix(o, c, 1 - sstep(0.0, 0.07, n));
  } },

  galaxy: { label: 'Galaxy', f(o, x, y, z, a, b, c) {
    mix(o, a, 1);
    const t = fbm(x * 2 + y * 2, y * 2.4, z * 2 - y, 5);
    mix(o, b, sstep(0.42, 0.72, t));
    mix(o, c, sstep(0.55, 0.8, fbm(x * 2.4 + 7, y * 3 + x, z * 2.4, 4)) * 0.85);
    mix(o, WHITE, sstep(0.9, 0.96, noise(x * 24, y * 24, z * 24)));
  } },

  planet: { label: 'Planet', f(o, x, y, z, a, b, c) {
    const h = fbm(x * 1.7 + 2.2, y * 1.7 + 5, z * 1.7, 5);
    mix(o, a, 1);
    shade(o, 0.8 + 0.3 * sstep(0.3, 0.52, h));
    mix(o, b, sstep(0.52, 0.53, h));
    if (h > 0.53) shade(o, 0.84 + (h - 0.53) * 1.6);
    mix(o, c, sstep(0.86, 0.9, Math.abs(y) + h * 0.12));
    mix(o, WHITE, sstep(0.57, 0.74, fbm(x * 3, y * 6, z * 3 + 9, 4)) * 0.75);
  } },

  melon: { label: 'Melon', f(o, x, y, z, a, b, c) {
    const t = Math.atan2(z, x) * 5 + (fbm(x * 4, y * 4, z * 4, 3) - 0.5) * 3.4;
    mix(o, a, 1);
    mix(o, b, sstep(-0.1, 0.35, Math.sin(t)));
    mix(o, c, sstep(0.975, 0.985, y));
  } },

  bolts: { label: 'Bolts', f(o, x, y, z, a, b, c) {
    const t = Math.atan2(z, x) / (Math.PI * 2) * 5, i = Math.round(t), q = (t - i) * 2;
    const zig = (Math.abs(((y * 2.2 + 8) % 1) - 0.5) - 0.25) * 1.1;
    const d = Math.abs(q - zig), w = 0.3 * (1 - y * y);
    mix(o, a, 1);
    mix(o, c, 1 - sstep(w + 0.05, w + 0.09, d));
    mix(o, b, 1 - sstep(w - 0.06, w - 0.02, d));
  } },

  tiles: { label: 'Mirror tiles', f(o, x, y, z, a, b, c) {
    const th = Math.acos(clamp(y, -1, 1)) / Math.PI * 14, v = Math.floor(th);
    const n = Math.max(3, Math.round(28 * Math.sin((v + 0.5) / 14 * Math.PI)));
    const ph = (Math.atan2(z, x) / (Math.PI * 2) + 0.5) * n, u = Math.floor(ph);
    const r = P[(P[v] + u) & 255] / 255;
    mix(o, r < 0.6 ? a : r < 0.82 ? b : c, 1);
    shade(o, 0.72 + 0.28 * P[(P[v + 40] + u) & 255] / 255);
    const e = Math.min(th - v, 1 - th + v, ph - u, 1 - ph + u);
    shade(o, 0.45 + 0.55 * sstep(0.03, 0.1, e));
  } },

  jewel: { label: 'Jewel', f(o, x, y, z, a, b, c) {
    // Patterned caps with a jewelled belt around the middle.
    mix(o, a, 1);
    const ax = Math.abs(x), ang = Math.atan2(y, z);
    shade(o, 0.72 + 0.45 * fbm(x * 5, y * 5, z * 5, 3));
    const r = Math.hypot(y, z);
    const s = star5(y / ax, z / ax, 0.75);
    if (ax > 0.5) { mix(o, b, (1 - sstep(0.02, 0.05, Math.abs(s))) * 0.9); mix(o, b, 1 - sstep(0.1, 0.12, r)); }
    if (ax < 0.36) {
      mix(o, b, 1);
      const k = ang / (Math.PI * 2) * 14, i = Math.round(k), u = (k - i) * 0.45;
      const g = Math.hypot(u, x);
      mix(o, c, 1 - sstep(0.1, 0.12, g));
      if (g < 0.12) shade(o, 0.8 + 0.5 * sstep(0.08, 0, Math.hypot(u - 0.03, x - 0.03)));
      mix(o, c, line(ax - 0.33, 0.018));
      shade(o, 1 - 0.3 * line(ax - 0.24, 0.01));
    }
  } },

  smile: { label: 'Smiley', f(o, x, y, z, a, b, c) {
    mix(o, a, 1);
    if (z > 0) {
      for (const s of [-1, 1]) mix(o, b, 1 - sstep(0.98, 1.06, Math.hypot((x - s * 0.27) / 0.085, (y - 0.2) / 0.15)));
      const d = Math.hypot(x, y - 0.02);
      if (y < -0.08) { mix(o, b, 1 - sstep(0.5, 0.515, d)); mix(o, c, (1 - sstep(0.44, 0.455, d)) * (1 - sstep(-0.13, -0.115, y))); }
    }
  } },
};

export const FINISHES = {
  matte: { label: 'Matte', roughness: 0.85, metalness: 0, env: 0.35 },
  satin: { label: 'Satin', roughness: 0.45, metalness: 0, env: 0.7 },
  glossy: { label: 'Glossy', roughness: 0.12, metalness: 0.05, env: 1.15 },
  metal: { label: 'Metal', roughness: 0.22, metalness: 0.9, env: 1.7 },
};

const B = (id, name, shape, pattern, c, finish = 'satin', num = '') => ({ id, name, shape, pattern, c, finish, num });
export const PRESETS = [
  B('football', 'Football', 'football', 'football', ['#8a3320', '#ffffff', '#ffffff'], 'satin'),
  B('soccer', 'Soccer', 'round', 'soccer', ['#ffffff', '#1b1b22', '#55555f'], 'satin'),
  B('basketball', 'Basketball', 'round', 'basketball', ['#e8702a', '#231512', '#231512'], 'matte'),
  B('baseball', 'Baseball', 'round', 'baseball', ['#f7f3e8', '#d3202c', '#d3202c'], 'satin'),
  B('tennis', 'Tennis', 'round', 'tennis', ['#cfe62e', '#ffffff', '#ffffff'], 'matte'),
  B('volleyball', 'Volleyball', 'round', 'volleyball', ['#ffffff', '#2456c8', '#ffd02e'], 'satin'),
  B('beach', 'Beach ball', 'round', 'beach', ['#ffffff', '#ef3340', '#1d8fe8'], 'glossy'),
  B('eight', 'Eight ball', 'round', 'solid', ['#17171c', '#ffffff', '#ffffff'], 'glossy', '8'),
  B('gold', 'Solid gold', 'round', 'solid', ['#f5b820', '#ffffff', '#ffffff'], 'metal'),
  B('disco', 'Disco', 'round', 'tiles', ['#dfe6f2', '#ff6ad5', '#62d6ff'], 'metal'),
  B('planet', 'Planet', 'round', 'planet', ['#1f6fd6', '#3fa648', '#ffffff'], 'satin'),
  B('lava', 'Lava', 'round', 'lava', ['#2a1714', '#ff4a12', '#ffd84a'], 'satin'),
  B('galaxy', 'Galaxy', 'round', 'galaxy', ['#150c38', '#7a2bd6', '#26c6e8'], 'glossy'),
  B('tiger', 'Tiger', 'round', 'tiger', ['#f98a1b', '#1c1411', '#fff1d8'], 'satin'),
  B('melon', 'Watermelon', 'round', 'melon', ['#68c044', '#1d5f2b', '#8a6a3a'], 'glossy'),
  B('candy', 'Candy', 'round', 'swirl', ['#ffffff', '#ff3c78', '#ffb3cd'], 'glossy'),
  B('bolt', 'Bolt ball', 'football', 'bolts', ['#1c2f8f', '#ffe11f', '#ffffff'], 'glossy'),
  B('smile', 'Smiley', 'round', 'smile', ['#ffd91f', '#2a1a10', '#ffffff'], 'glossy'),
  B('camo', 'Camo', 'football', 'camo', ['#6b7a3a', '#3c4526', '#b9ab78'], 'matte'),
  B('jewel', 'Crown jewel', 'round', 'jewel', ['#0f7a3a', '#f4e8cf', '#d2232f'], 'glossy'),
];

// The big ball everyone is chasing.
export const STAR_BALL = B('star', 'Star ball', 'round', 'stars', ['#16dc14', '#ae22c4', '#ffe81a'], 'satin');

function numberStamp(text, badge) {
  const S = 160, cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d', { willReadFrequently: true });
  if (badge) { g.fillStyle = '#fff'; g.beginPath(); g.arc(S / 2, S / 2, S * 0.48, 0, 7); g.fill(); }
  g.font = `${text.length > 1 ? S * 0.62 : S * 0.78}px "Fredoka One", system-ui, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const y = S * 0.53;
  if (!badge) { g.lineWidth = S * 0.13; g.strokeStyle = '#1a1620'; g.strokeText(text, S / 2, y); }
  g.fillStyle = badge ? '#16151a' : '#fff';
  g.fillText(text, S / 2, y);
  return g.getImageData(0, 0, S, S);
}

// Smoothly sampled stamp colour (premultiplied so edges stay clean) + alpha.
function stampAt(st, x, y, out) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, d = st.data;
  out[0] = out[1] = out[2] = out[3] = 0;
  for (let n = 0; n < 4; n++) {
    const k = ((j + (n >> 1)) * st.width + i + (n & 1)) * 4, w = (n & 1 ? fx : 1 - fx) * (n >> 1 ? fy : 1 - fy) * d[k + 3] / 255;
    out[0] += d[k] * w; out[1] += d[k + 1] * w; out[2] += d[k + 2] * w; out[3] += w;
  }
  if (out[3] > 0) for (let c = 0; c < 3; c++) out[c] /= out[3];
}

// Paint a recipe into a sphere-mapped canvas.
export function paintSkin(skin, w = 768) {
  const h = w / 2, cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d'), img = g.createImageData(w, h), px = img.data;
  const pat = (PATTERNS[skin.pattern] || PATTERNS.solid).f;
  const [a, b, c] = skin.c.map(rgb);
  const num = String(skin.num ?? '').slice(0, 2), badge = skin.pattern === 'solid';
  const st = num ? numberStamp(num, badge) : null, ns = badge ? 0.46 : 0.52;
  const o = [0, 0, 0], tap = [0, 0, 0, 0], cos = new Float32Array(w), sin = new Float32Array(w);
  for (let i = 0; i < w; i++) { const p = (i + 0.5) / w * Math.PI * 2; cos[i] = -Math.cos(p); sin[i] = Math.sin(p); }
  for (let j = 0, k = 0; j < h; j++) {
    const t = (j + 0.5) / h * Math.PI, y = Math.cos(t), s = Math.sin(t);
    for (let i = 0; i < w; i++, k += 4) {
      const x = cos[i] * s, z = sin[i] * s;
      o[0] = o[1] = o[2] = 0;
      pat(o, x, y, z, a, b, c);
      if (st && Math.abs(z) > 0.5) {
        const u = x / z / ns, v = y / Math.abs(z) / ns;
        if (Math.abs(u) < 1 && Math.abs(v) < 1) {
          stampAt(st, (1 + u) / 2 * (st.width - 2), (1 - v) / 2 * (st.height - 2), tap);
          if (tap[3] > 0) mix(o, tap, tap[3]);
        }
      }
      px[k] = o[0]; px[k + 1] = o[1]; px[k + 2] = o[2]; px[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return cv;
}
