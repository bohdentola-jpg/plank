// How each kind of floor is laid out. Seeded, so everyone builds the same one. map.js turns a plan into a map.
import { PROP_SIZE } from './sizes.js';
import { THEMES } from './data.js';
// What a cell can be. GAP: nobody can cross it, but you can see and throw over it. WET is slow, ICE slides, BELT carries (east, west, south, north).
export const SOLID = 0, FLOOR = 1, CRACK = 2, LIFT = 3, GAP = 4, WET = 5, ICE = 6, RAIL = 7, BELT = 8, SW = 14, SH = 12, PAD = 6;
export function dice(seed) { let a = seed >>> 0; const r = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; r.int = (a, b) => a + Math.floor(r() * (b - a + 1)); r.pick = (l) => l[Math.floor(r() * l.length)]; return r; }
const { min, max, round, floor, ceil, abs, hypot, sin, atan2 } = Math, walkable = (v) => v === FLOOR || v >= WET;

function canvas(W, H, R, theme) {
  const grid = new Uint8Array(W * H), alt = new Uint8Array(W * H), rooms = [], leaves = [], want = [], vents = [], tracks = [], sizes = PROP_SIZE[THEMES[theme]?.props || theme] || PROP_SIZE.office;
  const G = { W, H, R, grid, alt, rooms, leaves, want, vents, tracks, sizes,
    get: (x, z) => (x < 0 || z < 0 || x >= W || z >= H ? SOLID : grid[z * W + x]),
    set(x, z, v, a) { if (x < 2 || z < 2 || x > W - 3 || z > H - 3) return; grid[z * W + x] = v; if (a !== undefined) alt[z * W + x] = a; },
    fill(x0, z0, x1, z1, v = FLOOR, a) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) G.set(x, z, v, a); },
    disc(cx, cz, r, v = FLOOR, a, wob = 0) { const p = R() * 6; for (let z = floor(cz - r * 1.4); z <= cz + r * 1.4; z++) for (let x = floor(cx - r * 1.4); x <= cx + r * 1.4; x++) { const t = atan2(z - cz, x - cx); if (hypot(x - cx, z - cz) <= r * (1 + wob * (sin(t * 3 + p) + .5 * sin(t * 5 - p)))) G.set(x, z, v, a); } },
    // loot and residents are spread zone by zone, so a big hall counts as several
    zone(x0, z0, x1, z1) { const n = max(1, round((x1 - x0 + 1) / 10)), m = max(1, round((z1 - z0 + 1) / 9)); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) rooms.push({ x0: x0 + floor((x1 - x0 + 1) * i / n), x1: x0 + floor((x1 - x0 + 1) * (i + 1) / n) - 1, z0: z0 + floor((z1 - z0 + 1) * j / m), z1: z0 + floor((z1 - z0 + 1) * (j + 1) / m) - 1 }); },
    room(x0, z0, x1, z1, a = 0) { G.fill(x0, z0, x1, z1, FLOOR, a); G.zone(x0, z0, x1, z1); },
    put(i, x, z, rot = 0) { want.push({ i, x, z, rot }); } };
  return G;
}
// the same drawing board lying on its side
const turned = (G) => ({ ...G, get: (x, z) => G.get(z, x), set: (x, z, v, a) => G.set(z, x, v, a), fill: (a, b, c, d, v, t) => G.fill(b, a, d, c, v, t), zone: (a, b, c, d) => G.zone(b, a, d, c), room: (a, b, c, d, t) => G.room(b, a, d, c, t), put: (i, x, z, rot = 0) => G.put(i, z, x, rot ^ 1) });
// doorways through a one-cell wall, only where there is floor on both sides
function doors(G, up, line, a, b, wide = 2, n = 1) { // up: the wall runs along z
  const at = (k, d) => (up ? G.get(line + d, k) : G.get(k, line + d)), ok = []; for (let k = a; k <= b - wide + 1; k++) { let good = true; for (let j = 0; j < wide; j++) if (!walkable(at(k + j, -1)) || !walkable(at(k + j, 1))) good = false; if (good) ok.push(k); }
  const used = []; for (let i = 0; i < n * 6 && used.length < n && ok.length; i++) { const k = G.R.pick(ok); if (used.some((u) => abs(u - k) < wide + 4)) continue; used.push(k); for (let j = 0; j < wide; j++) up ? G.set(line, k + j, FLOOR, 0) : G.set(k + j, line, FLOOR, 0); } return used;
}
// cut a block into rooms with one-cell walls
function split(G, x0, z0, x1, z1, mw, mh, o = {}) {
  const R = G.R, w = x1 - x0 + 1, h = z1 - z0 + 1, cw = w >= mw * 2 + 1, ch = h >= mh * 2 + 1; if (w < 3 || h < 3) return []; if (!cw && !ch) { const a = o.alt ? +(R() < o.alt) : 0; G.room(x0, z0, x1, z1, a); const l = { x0, z0, x1, z1, a }; G.leaves.push(l); return [l]; }
  if (cw && (!ch || w / mw * (.7 + R() * .6) > h / mh)) { const c = R.int(x0 + mw, x1 - mw), l = [...split(G, x0, z0, c - 1, z1, mw, mh, o), ...split(G, c + 1, z0, x1, z1, mw, mh, o)]; doors(G, true, c, z0, z1, o.door || 2, 1 + floor(h / (o.every || 13))); return l; }
  const c = R.int(z0 + mh, z1 - mh), l = [...split(G, x0, z0, x1, c - 1, mw, mh, o), ...split(G, x0, c + 1, x1, z1, mw, mh, o)]; doors(G, false, c, x0, x1, o.door || 2, 1 + floor(w / (o.every || 13))); return l;
}
// a tree that joins every point to its nearest neighbours, plus some spare links
function links(R, pts, spare = .35) {
  const l = [], inn = [0], d = (a, b) => hypot(pts[a].x - pts[b].x, pts[a].z - pts[b].z); while (inn.length < pts.length) { let best = null; for (const a of inn) for (let b = 0; b < pts.length; b++) if (!inn.includes(b)) { const q = d(a, b); if (!best || q < best[2]) best = [a, b, q]; } l.push(best); inn.push(best[1]); }
  for (let a = 0; a < pts.length; a++) { const b = pts.map((_, i) => i).filter((i) => i !== a && !l.some(([p, q]) => (p === a && q === i) || (p === i && q === a))).sort((p, q) => d(a, p) - d(a, q))[0]; if (b !== undefined && R() < spare) l.push([a, b, d(a, b)]); } return l;
}
const scatter = (R, b, n, gap, edge) => { const p = []; for (let i = 0; i < n * 30 && p.length < n; i++) { const x = R.int(b.x0 + edge, b.x1 - edge), z = R.int(b.z0 + edge, b.z1 - edge); if (!p.some((q) => hypot(q.x - x, q.z - z) < gap)) p.push({ x, z }); } return p; };
const inset = (b, n) => ({ x0: b.x0 + n, z0: b.z0 + n, x1: b.x1 - n, z1: b.z1 - n });
// long rows of the same thing with ways through
function rows(G, b, i, { step = 3, len = 4, skip = .08, rot = 0, off = 0, back = false } = {}) {
  const s = G.sizes[i], w = rot % 2 ? s[1] : s[0], d = rot % 2 ? s[0] : s[1], W = w + .04, run = W * len + 1.5; for (let z = b.z0 + 1.9 + off; z < b.z1 - .6; z += step) { const n = floor((b.x1 - b.x0 + 1 - 2.2) / run) || 1, pad = (b.x1 - b.x0 + 1 - n * run + 1.5) / 2; for (let k = 0; k < n; k++) for (let j = 0; j < len; j++) if (G.R() > skip) { const x = b.x0 + pad + k * run + (j + .5) * W; if (x + w / 2 > b.x1 + 1) continue; G.put(i, x, z, rot); if (back) G.put(i, x, z - d - .02, rot + 2); } }
}

const PLANS = {
  // long corridors with bedrooms off both sides
  suites(G, b, o) {
    if (o.turn) { G = turned(G); b = { x0: b.z0, x1: b.z1, z0: b.x0, z1: b.x1 }; } const R = G.R, h = b.z1 - b.z0 + 1, n = max(1, floor(h / (o.band || 14))), hall = o.hall || 3, mids = [];
    for (let k = 0; k < n; k++) {
      const t = b.z0 + round(k * h / n), e = b.z0 + round((k + 1) * h / n) - 1, mid = floor((t + e - hall + 1) / 2); mids.push(mid); G.room(b.x0, mid, b.x1, mid + hall - 1, 0);
      for (const s of [0, 1]) { const a = s ? mid + hall + 1 : t, c = s ? e - (k < n - 1 ? 1 : 0) : mid - 2; if (c - a < 2) continue; for (let x = b.x0, first = true; x <= b.x1 - 3; first = false) { let w = R.int(o.min || 5, o.max || 8); if (b.x1 - (x + w) < 5) w = b.x1 - x + 1; const x1 = min(b.x1, x + w - 1); G.room(x, a, x1, c, 1); const dx = R.int(x + 1, max(x + 1, x1 - 2)); G.fill(dx, s ? mid + hall : mid - 1, dx + 1, s ? mid + hall : mid - 1, FLOOR, 0); if (!first && R() < .3) doors(G, true, x - 1, a, c, 2); o.fit?.(G, x, a, x1, c, s, R); x = x1 + 2; } }
    }
    for (let k = 0; k < n - 1; k++) for (let i = 0, m = 1 + (b.x1 - b.x0 > 48) + (R() < .6); i < m; i++) { const x = R.int(b.x0 + floor((b.x1 - b.x0 - 3) * i / m), b.x0 + floor((b.x1 - b.x0 - 3) * (i + 1) / m)); G.fill(x, mids[k], x + 2, mids[k + 1] + hall - 1, FLOOR, 0); }
  },
  // one huge open office with glass boxes standing in it and rows of cubicles
  cubicles(G, b) {
    const R = G.R; G.room(b.x0, b.z0, b.x1, b.z1); const cores = [], area = (b.x1 - b.x0) * (b.z1 - b.z0); for (let i = 0; i < 90 && cores.length < max(2, area / 330); i++) { const w = R.int(7, 11), h = R.int(6, 8), x = R.int(b.x0 + 3, b.x1 - w - 2), z = R.int(b.z0 + 3, b.z1 - h - 3); if (cores.some((c) => x < c.x + c.w + 3 && c.x < x + w + 3 && z < c.z + c.h + 3 && c.z < z + h + 3)) continue; cores.push({ x, z, w, h }); G.fill(x, z, x + w - 1, z + h - 1, SOLID); G.room(x + 1, z + 1, x + w - 2, z + h - 2, 1); const s = R.int(0, 3); for (const q of [s, (s + 2) % 4].slice(0, 1 + (R() < .5))) q % 2 ? doors(G, true, q === 1 ? x : x + w - 1, z + 1, z + h - 2, 2) : doors(G, false, q ? z : z + h - 1, x + 1, x + w - 2, 2); }
    for (let z = b.z0 + 2.2; z < b.z1 - 1; z += 4.1) for (let x = b.x0 + 2.4; x < b.x1; x += 3.5) if (R() < .8) { G.put(1, x, z - .7); G.put(0, x, z, R() < .5 ? 0 : 2); }
  },
  // halls full of long straight rows: machines, shelves, freezers
  aisles(G, b, o) {
    const l = split(G, b.x0, b.z0, b.x1, b.z1, o.w || 15, o.h || 14, { door: 3, every: 12, alt: o.alt }); for (const q of l) {
      if (o.belts) { let d = G.R.int(0, 1); for (let z = q.z0 + 3; z < q.z1 - 1; z += 6) { G.fill(q.x0 + 1, z, q.x1 - 1, z + 1, BELT + (d ^= 1)); } rows(G, q, 0, { step: 6, len: 3, off: -.2 }); }
      else rows(G, q, G.R.int(0, o.kinds ?? 0), { step: o.step || 3.4, len: o.len || 4, rot: o.rot || 0, back: o.back }); if (o.ice) for (let i = 0; i < 2; i++) { const r = G.R.int(2, 4), cx = G.R.int(q.x0 + 1, q.x1 - 1), cz = G.R.int(q.z0 + 1, q.z1 - 1); for (let z = cz - r; z <= cz + r; z++) for (let x = cx - r; x <= cx + r; x++) if (hypot(x - cx, z - cz) <= r && G.get(x, z) === FLOOR) G.set(x, z, ICE); }
    }
  },
  // a few wide halls that run into each other, with islands of machines
  floorshow(G, b, o) { for (const q of split(G, b.x0, b.z0, b.x1, b.z1, o.w || 13, o.h || 11, { door: 5, every: 10, alt: .45 })) { const n = 1 + floor((q.x1 - q.x0) / 7), m = 1 + floor((q.z1 - q.z0) / 7), big = G.R() < .35; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const x = q.x0 + (q.x1 - q.x0 + 1) * (i + .5) / n, z = q.z0 + (q.z1 - q.z0 + 1) * (j + .5) / m; if (big) G.put(1, x, z); else for (const s of [-1, 1]) { G.put(0, x + s * .56, z - .7, 2); G.put(0, x + s * .56, z + .7, 0); } } } },
  // plain rooms of all sizes, wall to wall
  flat(G, b, o) { for (const q of split(G, b.x0, b.z0, b.x1, b.z1, o.w || 6, o.h || 5, { alt: .5, every: 15 })) if (o.hobs && G.R() < .7 && q.x1 - q.x0 > 4 && q.z1 - q.z0 > 4) { const x = (q.x0 + q.x1 + 1) / 2, z = (q.z0 + q.z1 + 1) / 2; G.put(0, x, z); G.vents.push({ x, z: z + 1.6, w: 2, d: 1.2 }); } },
  // hollows and tunnels, no straight walls
  cave(G, b, o) {
    const R = G.R, area = (b.x1 - b.x0) * (b.z1 - b.z0), pts = scatter(R, b, max(5, round(area / (o.room || 125))), o.gap || 9, 5); for (const p of pts) p.r = o.r ? o.r[0] + R() * (o.r[1] - o.r[0]) : 3 + R() * 2.6;
    for (const [i, j] of links(R, pts, o.spare ?? .4)) { const p = pts[i], q = pts[j], n = ceil(hypot(p.x - q.x, p.z - q.z)), w = (R() - .5) * 5, L = n || 1; for (let k = 0; k <= n; k++) { const t = k / L, s = sin(t * Math.PI) * w; G.disc(p.x + (q.x - p.x) * t - (q.z - p.z) / L * s, p.z + (q.z - p.z) * t + (q.x - p.x) / L * s, o.path || 1.5, FLOOR, 1); } }
    for (const p of pts) { G.disc(p.x, p.z, p.r, FLOOR, 0, .1); G.rooms.push({ x0: floor(p.x - p.r), x1: ceil(p.x + p.r), z0: floor(p.z - p.r), z1: ceil(p.z + p.r) }); }
    for (const p of pts) if (p.r > 3.6 && R() < (o.pool ?? .5)) G.disc(p.x, p.z, p.r - 2.3, o.liquid || WET, 0, .08);
  },
  // foyer, stalls, stage and dressing rooms
  theatre(G, b) {
    const R = G.R, n = b.x1 - b.x0 > 56 ? 2 : 1, back = b.z1 - b.z0 > 28 ? 6 : 0; G.room(b.x0, b.z1 - 4, b.x1, b.z1, 1); if (back) { for (let x = b.x0; x < b.x1 - 3;) { let w = R.int(5, 9); if (b.x1 - x - w < 6) w = b.x1 - x + 1; G.room(x, b.z0, x + w - 1, b.z0 + 4, 1); if (x > b.x0) doors(G, true, x - 1, b.z0, b.z0 + 4, 2); x += w + 1; } }
    for (let k = 0; k < n; k++) {
      const x0 = b.x0 + floor(k * (b.x1 - b.x0 + 2) / n), x1 = b.x0 + floor((k + 1) * (b.x1 - b.x0 + 2) / n) - 2, z0 = b.z0 + back, z1 = b.z1 - 6; G.room(x0, z0, x0 + 2, z1, 1); G.room(x1 - 2, z0, x1, z1, 1); G.room(x0 + 4, z0, x1 - 4, z0 + 4, 1); G.room(x0 + 4, z0 + 5, x1 - 4, z1, 0); // wings, stage, stalls
      for (const x of [x0 + 3, x1 - 3]) { doors(G, true, x, z0, z0 + 4, 3); doors(G, true, x, z0 + 6, z1, 2); } doors(G, false, b.z1 - 5, x0 + 5, x1 - 5, 4, 2); doors(G, false, b.z1 - 5, x0, x0 + 2, 2); doors(G, false, b.z1 - 5, x1 - 2, x1, 2); if (back) doors(G, false, b.z0 + 5, x0, x1, 2, 3);
      const mid = (x0 + x1 + 1) / 2, half = (x1 - x0 - 7) / 2, seats = floor((half - 3) / 2.05); for (let z = z0 + 7.4; z < z1 - .4; z += 2) for (const s of [-1, 1]) for (let i = 0; i < seats; i++) if (R() > .06) G.put(0, mid + s * (1.7 + 1.02 + i * 2.05), z, 2); for (const s of [-.6, .5]) G.put(1, mid + s * half, z0 + 1.5);
    }
  },
  // deep basins with a deck round them, lockers along the top
  pool(G, b) {
    const R = G.R, top = b.z0 + 6; for (let x = b.x0; x < b.x1 - 3;) { let w = R.int(6, 11); if (b.x1 - x - w < 7) w = b.x1 - x + 1; G.room(x, b.z0, x + w - 1, top - 2, 1); if (x > b.x0 && R() < .6) doors(G, true, x - 1, b.z0, top - 2, 2); for (let i = .8; i < w - 1; i += 1.05) G.put(1, x + i, b.z0 + .35); x += w + 1; }
    G.room(b.x0, top, b.x1, b.z1); doors(G, false, top - 1, b.x0, b.x1, 2, 2 + floor((b.x1 - b.x0) / 14));
    const nx = max(1, round((b.x1 - b.x0) / 20)), nz = max(1, round((b.z1 - top) / 17)), w = (b.x1 - b.x0 + 1) / nx, h = (b.z1 - top + 1) / nz; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x0 = b.x0 + round(i * w) + 3, x1 = b.x0 + round((i + 1) * w) - 4, z0 = top + round(j * h) + 3, z1 = top + round((j + 1) * h) - 4; if (R() < .3) { G.fill(x0, z0, x1, z1, FLOOR, 1); const r = min(x1 - x0, z1 - z0) / 2; G.disc((x0 + x1) / 2, (z0 + z1) / 2, r, WET); } else G.fill(x0, z0, x1, z1, WET); for (let x = x0 + 1; x < x1; x += 2.6) if (R() < .6) G.put(0, x, z0 - 1.6, 0); }
  },
  // islands in the middle of something you cannot walk on
  islands(G, b, o) {
    const R = G.R; G.fill(b.x0, b.z0, b.x1, b.z1, GAP); const pts = [], nx = max(3, round((b.x1 - b.x0) / (o.cell || 13))), nz = max(2, round((b.z1 - b.z0) / (o.cell ? o.cell - 1 : 11))), w = (b.x1 - b.x0 + 1) / nx, h = (b.z1 - b.z0 + 1) / nz; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) pts.push({ x: round(b.x0 + (i + .3 + R() * .4) * w), z: round(b.z0 + (j + (j === nz - 1 ? .62 : .3 + R() * .4)) * h), rx: R.int(...(o.size || [2, 4])), rz: R.int(...(o.size || [2, 4]).map((v) => min(v, 3))) });
    const bw = o.bridge ?? 1; for (const [i, j] of links(R, pts, o.spare ?? .45)) { const p = pts[i], q = pts[j], flip = R() < .5, x = flip ? p.x : q.x, z = flip ? q.z : p.z; G.fill(min(p.x, q.x), z, max(p.x, q.x) + bw, z + bw, FLOOR, 1); G.fill(x, min(p.z, q.z), x + bw, max(p.z, q.z) + bw, FLOOR, 1); }
    for (const p of pts) { if (o.round) G.disc(p.x, p.z, p.rx + 1, FLOOR, 0); else G.fill(p.x - p.rx, p.z - p.rz, p.x + p.rx, p.z + p.rz, FLOOR, 0); G.rooms.push({ x0: p.x - p.rx, x1: p.x + p.rx, z0: p.z - p.rz, z1: p.z + p.rz }); if (o.vents && R() < .65) G.vents.push({ x: p.x + R.int(-1, 1) + .5, z: p.z + R.int(-1, 1) + .5, w: 1.5, d: 1.5 }); }
  },
  // rings inside rings, the best things in the middle
  rings(G, b, o) {
    const R = G.R; G.fill(b.x0, b.z0, b.x1, b.z1, FLOOR, 0); let q = b, k = 0; const zone4 = (a, c) => { G.zone(a.x0, a.z0, a.x1, c.z0 - 2); G.zone(a.x0, c.z1 + 2, a.x1, a.z1); G.zone(a.x0, c.z0 - 1, c.x0 - 2, c.z1 + 1); G.zone(c.x1 + 2, c.z0 - 1, a.x1, c.z1 + 1); };
    for (;; k++) {
      const d = o.d[k % 2], n = inset(q, d + 1); if (n.x1 - n.x0 < 7 || n.z1 - n.z0 < 5) { G.zone(q.x0, q.z0, q.x1, q.z1); break; } zone4(q, n); G.fill(n.x0, n.z0, n.x1, n.z1, FLOOR, (k + 1) % 2); for (let x = n.x0 - 1; x <= n.x1 + 1; x++) { G.set(x, n.z0 - 1, SOLID); G.set(x, n.z1 + 1, SOLID); } for (let z = n.z0 - 1; z <= n.z1 + 1; z++) { G.set(n.x0 - 1, z, SOLID); G.set(n.x1 + 1, z, SOLID); }
      if (k % 2) for (let i = 0; i < (d > 7 ? 8 : 4); i++) { const x = R.int(q.x0 + 4, q.x1 - 4); G.fill(x, i % 2 ? q.z0 : n.z1 + 2, x, i % 2 ? n.z0 - 2 : q.z1, SOLID); doors(G, true, x, i % 2 ? q.z0 : n.z1 + 2, i % 2 ? n.z0 - 2 : q.z1, 2); }
      doors(G, false, n.z0 - 1, n.x0 + 1, n.x1 - 1, 3, 1 + (n.x1 - n.x0 > 30)); doors(G, false, n.z1 + 1, n.x0 + 1, n.x1 - 1, 3, 1 + (n.x1 - n.x0 > 30)); doors(G, true, R() < .5 ? n.x0 - 1 : n.x1 + 1, n.z0 + 1, n.z1 - 1, 3);
      if (o.lasers) for (let i = 0; i < 3 + (q.x1 - q.x0 > 50) * 2; i++) { const x = R.int(q.x0 + 5, q.x1 - 5) + .5, up = R() < .5; G.vents.push({ x, z: up ? q.z0 + d / 2 : q.z1 + 1 - d / 2, w: .22, d }); } if (o.post !== undefined) for (let x = q.x0 + 3; x < q.x1; x += 5) for (const z of [q.z0 + d / 2 + .5, q.z1 + 1 - d / 2]) if (R() < .7) G.put(o.post, x + .5, z); q = n;
    }
    if (o.post !== undefined) G.put(o.post, (q.x0 + q.x1 + 1) / 2, (q.z0 + q.z1 + 1) / 2);
  },
  // platforms either side of live track
  metro(G, b) {
    const R = G.R, h = b.z1 - b.z0 + 1, n = max(1, floor(h / 18)); for (let k = 0; k < n; k++) {
      const t = b.z0 + round(k * h / n), e = b.z0 + round((k + 1) * h / n) - 1, z = t + 5; G.room(b.x0, t, b.x1, t + 4); G.fill(b.x0 - 3, z, b.x1 + 3, z + 2, RAIL); G.room(b.x0, z + 3, b.x1, z + 7); G.fill(b.x0, z - 1, b.x1, z - 1, FLOOR, 1); G.fill(b.x0, z + 3, b.x1, z + 3, FLOOR, 1); G.tracks.push({ z: z + 1.5, x0: b.x0 - 3, x1: b.x1 + 4, dir: R() < .5 ? 1 : -1, every: 22 + R.int(0, 6), off: 9 + R() * 4 });
      for (let x = b.x0 + 3; x < b.x1; x += 7) { G.put(2, x + .5, t + 2); G.put(2, x + 3.5, z + 6); if (R() < .6) G.put(0, x + 3.5, t + .4); if (R() < .5) G.put(1, x + 1, z + 7.5, 2); }
      const s = z + 9, c = e - (k < n - 1 ? 1 : 0); if (c - s >= 2) { for (let x = b.x0; x < b.x1 - 3;) { let w = R.int(6, 12); if (b.x1 - x - w < 7) w = b.x1 - x + 1; G.room(x, s, x + w - 1, c, 1); doors(G, false, s - 1, x, x + w - 1, 2); if (x > b.x0 && R() < .5) doors(G, true, x - 1, s, c, 2); if (k < n - 1 && R() < .5) G.fill(x + 1, s, x + 2, c + 1, FLOOR, 1); x += w + 1; } if (k < n - 1) { const x = R.int(b.x0 + 2, b.x1 - 4); G.fill(x, z + 7, x + 2, e, FLOOR, 1); } } else if (k < n - 1) for (const x of [R.int(b.x0 + 2, b.x0 + 12), R.int(b.x1 - 14, b.x1 - 4)]) G.fill(x, z + 7, x + 2, e, FLOOR, 1);
    }
  },
  // a cross-shaped church with cloisters and side chapels
  nave(G, b) {
    const R = G.R, cx = floor((b.x0 + b.x1) / 2), tz = b.z0 + floor((b.z1 - b.z0) * .3); G.room(cx - 5, b.z0, cx + 5, b.z1, 0); G.room(b.x0, tz - 3, b.x1, tz + 3, 0); G.fill(cx - 1, b.z0, cx + 1, b.z1, FLOOR, 1); G.fill(b.x0, tz - 1, b.x1, tz + 1, FLOOR, 1);
    G.room(b.x0, tz + 4, b.x0 + 2, b.z1, 1); G.room(b.x1 - 2, tz + 4, b.x1, b.z1, 1); G.fill(b.x0, b.z1 - 2, b.x1, b.z1, FLOOR, 1); for (const s of [0, 1]) for (const [z0, z1] of [[b.z0, tz - 5], [tz + 5, b.z1 - 4]]) { const low = z0 > tz, x0 = s ? cx + 7 : b.x0 + (low ? 4 : 0), x1 = s ? b.x1 - (low ? 4 : 0) : cx - 7; if (x1 - x0 < 3 || z1 - z0 < 2) continue; split(G, x0, z0, x1, z1, 6, 5, { alt: .3 }); doors(G, true, s ? cx + 6 : cx - 6, z0, z1, 2, 2); if (low) { doors(G, true, s ? b.x1 - 3 : b.x0 + 3, z0, z1, 2, 1); doors(G, false, b.z1 - 3, x0, x1, 2); } doors(G, false, low ? tz + 4 : tz - 4, x0, x1, 2, 1); }
    for (let z = b.z0 + 2; z < b.z1 - 3; z += 4.4) if (abs(z - tz) > 4) for (const s of [-1, 1]) G.put(2, cx + .5 + s * 4.6, z); for (let z = tz + 6.5; z < b.z1 - 4; z += 1.9) for (const s of [-1, 1]) G.put(0, cx + .5 + s * 2.75, z, 2); G.put(1, cx + .5, b.z0 + 1.2);
  },
  // a palace: the left half is the right half in a mirror
  mirror(G, b) {
    const R = G.R, cx = floor((b.x0 + b.x1) / 2), m = (x) => cx * 2 - x, n0 = G.rooms.length; split(G, max(2, m(b.x1)), b.z0, cx - 6, b.z1, 8, 7, { alt: .5, every: 12 }); for (const r of G.rooms.slice(n0)) G.rooms.push({ x0: m(r.x1), x1: m(r.x0), z0: r.z0, z1: r.z1 }); G.room(cx - 4, b.z0, cx + 4, b.z1, 0); G.fill(cx - 1, b.z0, cx + 1, b.z1, FLOOR, 1); doors(G, true, cx - 5, b.z0, b.z1, 3, 2 + floor((b.z1 - b.z0) / 14)); G.fill(cx - 9, b.z0, cx + 9, b.z0 + 6, FLOOR, 1);
    for (let z = b.z0; z <= b.z1; z++) for (let x = 2; x < cx; x++) G.set(m(x), z, G.get(x, z), G.alt[z * G.W + x]); for (let z = b.z0 + 3; z < b.z1 - 2; z += 4.5) for (const s of [-1, 1]) G.put(1, cx + .5 + s * 3.4, z); for (const s of [-1, 1]) for (const z of [2, 5]) G.put(1, cx + .5 + s * 7.5, b.z0 + z);
  },
  // room to fight in: one great hall, four corner rooms, pillars to hide behind
  arena(G, b, o) {
    const cx = floor((b.x0 + b.x1) / 2), hw = min(14, floor((b.x1 - b.x0) / 2) - 7); for (const [x0, x1] of [[b.x0, cx - hw - 2], [cx + hw + 2, b.x1]]) { const m = floor((b.z0 + b.z1) / 2); G.room(x0, b.z0, x1, m - 1, 1); G.room(x0, m + 1, x1, b.z1, 1); } G.room(cx - hw, b.z0, cx + hw, b.z1, 0); for (const x of [cx - hw - 1, cx + hw + 1]) doors(G, true, x, b.z0, b.z1, 3, 2); const m = floor((b.z0 + b.z1) / 2); for (const [a, c] of [[b.x0, cx - hw - 2], [cx + hw + 2, b.x1]]) doors(G, false, m, a, c, 2);
    const i = o.post ?? 1; for (const s of [-1, 1]) for (const z of [.2, .5, .8]) G.put(i, cx + .5 + s * hw * .55, b.z0 + (b.z1 - b.z0) * z);
  },
};
const fitHotel = (G, x0, z0, x1, z1, s, R) => { const far = s ? z1 + 1 : z0, d = s ? -1 : 1, x = x0 + 1.2 + R() * max(0, x1 - x0 - 1.6); G.put(0, x, far + d * .95, s ? 2 : 0); G.put(1, x > (x0 + x1) / 2 ? x0 + .7 : x1 + .3, far + d * .4, s ? 2 : 0); }, fitWard = (G, x0, z0, x1, z1) => { for (let z = z0 + .9; z < z1; z += 2.6) { G.put(0, x0 + 1.1, z, 1); G.put(1, x0 + 1.2, z + 1.25); if (x1 - x0 > 5) { G.put(0, x1 - .1, z, 3); G.put(1, x1 - .2, z + 1.25); } } };
export const USE = {
  laundry: ['aisles', { ragged: .22, w: 13, h: 11, len: 5, step: 4.2, back: true }], office: ['cubicles', {}], hotel: ['suites', { fit: fitHotel }], arcade: ['floorshow', { ragged: .2 }], greenhouse: ['cave', { pool: .55, room: 92, gap: 8 }], theatre: ['theatre', {}], pool: ['pool', {}], cold: ['aisles', { ragged: .16, ice: true, step: 3.6, len: 3, alt: .4 }],
  museum: ['rings', { post: 1, d: [5, 7] }], moon: ['cave', { liquid: GAP, pool: .7, r: [3.4, 6.2], gap: 9, room: 112, path: 1.3 }], vault: ['rings', { lasers: true, d: [3, 8] }], metro: ['metro', {}], hospital: ['suites', { turn: true, hall: 4, min: 7, max: 11, band: 20, fit: fitWard }], nursery: ['cave', { r: [3, 4.6], path: 1.1, gap: 7, room: 78, pool: .6, spare: .6 }], furnace: ['islands', { vents: true, size: [3, 5] }],
  chapel: ['nave', {}], palace: ['mirror', {}], post: ['aisles', { ragged: .2, belts: true, w: 18, h: 14 }], kitchen: ['flat', { ragged: .2, w: 9, h: 8, hobs: true }], aquarium: ['islands', { round: true, size: [2, 4], bridge: 2, spare: .3 }], void: ['islands', { size: [1, 3], cell: 9, spare: .7 }], casino: ['floorshow', { w: 17, h: 11 }], pond: ['cave', { r: [7, 9], room: 500, gap: 14, pool: 1 }], flat: ['flat', { ragged: .25, w: 7, h: 6 }], santa: ['aisles', { ragged: .2, step: 3.8, len: 3, kinds: 1 }], library: ['aisles', { ragged: .15, w: 20, h: 11, step: 2.6, len: 4 }], bottom: ['rings', { post: 0, d: [7, 4] }],
};
// knock out a few outer rooms, so a floor is not always a neat rectangle
function bite(G, part) {
  const size = () => { const s = G.grid.findIndex(walkable), seen = new Uint8Array(G.grid.length), q = [s]; seen[s] = 1; for (let i = 0; i < q.length; i++) for (const n of [q[i] + 1, q[i] - 1, q[i] + G.W, q[i] - G.W]) if (!seen[n] && walkable(G.grid[n])) { seen[n] = 1; q.push(n); } return q.length; };
  const area = (l) => (l.x1 - l.x0 + 1) * (l.z1 - l.z0 + 1), all = size(); let left = all * part; for (let i = 0; i < 12 && left > 0; i++) { const l = G.R.pick(G.leaves); if (area(l) > left * 1.3) continue; const was = G.grid.slice(), n = size(); G.fill(l.x0, l.z0, l.x1, l.z1, SOLID); if (n - size() > area(l) + 4) G.grid.set(was); else left -= area(l); }
}
// Draws the plan, then finds the lift a place along the bottom.
export function draw({ seed, theme, cols, rows: rz, kind }) {
  const R = dice(seed), w = cols * SW, h = rz * SH, W = w + PAD * 2, H = h + PAD * 2 + 7, G = canvas(W, H, R, theme), b = { x0: PAD, z0: PAD, x1: PAD + w - 1, z1: PAD + h - 1 }, [name, o] = kind === 'boss' ? ['arena', { post: { palace: 1, chapel: 2 }[theme] ?? 0 }] : USE[theme] || USE.office;
  PLANS[name](G, b, o); if (o.ragged) bite(G, o.ragged); const top = b.z1 + 2, list = []; for (let x = b.x0 + 3; x <= b.x1 - 3; x++) for (let z = b.z1; z > b.z0; z--) if ([-1, 0, 1].some((k) => ![SOLID, GAP].includes(G.get(x + k, z)))) { if ([-1, 0, 1].every((k) => G.get(x + k, z) === FLOOR)) list.push({ x, z }); break; }
  const low = max(...list.map((q) => q.z)), at = R.pick(list.filter((q) => q.z >= low - 1)); for (let z = at.z; z < top; z++) for (let k = -1; k <= 1; k++) G.set(at.x + k, z, FLOOR, 0); for (let z = top; z < top + 5; z++) for (let k = -2; k <= 2; k++) G.grid[z * W + at.x + k] = LIFT;
  return Object.assign(G, { b, cx: at.x, top });
}
