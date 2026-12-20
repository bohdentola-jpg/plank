// The island of Larkspur: terrain, buildings, trees, paths and pathfinding.
import { rng, hash2, noise2, clamp, dist } from './util.js';

export const G = { DEEP: 0, SEA: 1, SAND: 2, GRASS: 3, PATH: 4, RIVER: 5, POND: 6, CLIFF: 7, FLOOR: 8, WALL: 9 };
export const PLANK = { NONE: 0, PIER: 1, BRIDGE: 2, BROKEN: 3 };

export class Map {
  constructor(w, h, kind) {
    this.w = w;
    this.h = h;
    this.kind = kind;
    const n = w * h;
    this.ground = new Uint8Array(n);
    this.elev = new Uint8Array(n);
    this.ramp = new Uint8Array(n);
    this.plank = new Uint8Array(n);
    this.block = new Uint8Array(n); // solid objects (buildings, fences)
    this.landDist = new Uint8Array(n);
    this.objects = [];
    this.doors = [];
    this.anchors = {};
    this.version = 0;
  }
  i(x, y) { return y * this.w + x; }
  in(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  g(x, y) { return this.in(x, y) ? this.ground[y * this.w + x] : (this.kind === 'home' ? G.WALL : G.DEEP); }
  isWater(x, y) { const t = this.g(x, y); return t === G.DEEP || t === G.SEA || t === G.RIVER || t === G.POND; }
  isLand(x, y) { const t = this.g(x, y); return t === G.SAND || t === G.GRASS || t === G.PATH || t === G.CLIFF; }
  waterKind(x, y) {
    const t = this.g(x, y);
    if (t === G.DEEP || t === G.SEA) return 'sea';
    if (t === G.RIVER) return 'river';
    if (t === G.POND) return 'pond';
    return null;
  }
  walkable(x, y) {
    if (!this.in(x, y)) return false;
    const i = y * this.w + x;
    if (this.block[i]) return false;
    const p = this.plank[i];
    if (p === PLANK.PIER || p === PLANK.BRIDGE) return true;
    const t = this.ground[i];
    return t === G.SAND || t === G.GRASS || t === G.PATH || t === G.FLOOR;
  }
  // can a mover standing on tile (cx,cy) step into (x,y)?
  passable(x, y, cx, cy) {
    if (!this.walkable(x, y)) return false;
    if (this.kind !== 'island') return true;
    const a = this.i(x, y), b = this.i(cx, cy);
    return this.elev[a] === this.elev[b] || this.ramp[a] || this.ramp[b];
  }
}

// ---------------------------------------------------------------- island
export const ISLAND_W = 64, ISLAND_H = 58;

const RIVER_PTS = [[15, 12], [19, 14.2], [23, 17], [28, 19.6], [34, 21], [41, 21.6], [46, 22.6], [50, 25.2], [53, 29], [56, 33], [59, 36], [64, 38.5]];

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}
function polyDist(px, py, pts) {
  let d = 1e9;
  for (let k = 0; k < pts.length - 1; k++) d = Math.min(d, segDist(px, py, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1]));
  return d;
}

// Buildings: footprint x,y,w,h in tiles. door = interaction point just south of the front wall.
export const BUILDINGS = [
  { id: 'home', kind: 'cottage', x: 21, y: 38, w: 3, h: 3, owner: 'player', label: 'Your cottage' },
  { id: 'shop', kind: 'shop', x: 34, y: 33, w: 5, h: 3, owner: 'marge', label: "Marge's Provisions" },
  { id: 'juniper', kind: 'juniper', x: 26, y: 29, w: 3, h: 3, owner: 'juniper', label: "Juniper's house" },
  { id: 'hollis', kind: 'hollis', x: 45, y: 31, w: 3, h: 3, owner: 'hollis', label: "Hollis's cottage" },
  { id: 'bram', kind: 'bram', x: 38, y: 43, w: 3, h: 2, owner: 'bram', label: "Bram's house" },
  { id: 'fennel', kind: 'fennel', x: 19, y: 8, w: 3, h: 2, owner: 'fennel', label: "Fennel's house" },
  { id: 'ines', kind: 'ines', x: 33, y: 6, w: 3, h: 2, owner: 'ines', label: "Ines's studio" },
  { id: 'lighthouse', kind: 'lighthouse', x: 56, y: 14, w: 2, h: 2, owner: null, label: 'The lighthouse' },
];

export function buildIsland() {
  const W = ISLAND_W, H = ISLAND_H;
  const m = new Map(W, H, 'island');
  const R = rng(7741);
  const cx = 31, cy = 27, rx = 26, ry = 22;

  // 1. land mask
  const land = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const px = x + 0.5, py = y + 0.5;
    const th = Math.atan2(py - cy, px - cx);
    const f = 1 + 0.06 * Math.sin(3 * th + 0.5) + 0.04 * Math.sin(5 * th + 1.7) + 0.025 * Math.sin(8 * th + 0.3) + (noise2(px * 0.18, py * 0.18, 3) - 0.5) * 0.12;
    const e = ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2;
    let isL = e < f * f;
    if (Math.hypot(px - 57, py - 16.5) < 4.6) isL = true; // the point
    if (Math.hypot(px - 52, py - 18) < 4) isL = true;
    if (x < 2 || y < 2 || x > W - 3 || y > H - 3) isL = false;
    land[y * W + x] = isL ? 1 : 0;
  }
  // 2. distance to water (BFS, 8-connected)
  const dw = new Int16Array(W * H).fill(999);
  let q = [];
  for (let i = 0; i < W * H; i++) if (!land[i]) { dw[i] = 0; q.push(i); }
  while (q.length) {
    const nq = [];
    for (const i of q) {
      const x = i % W, y = (i / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = ny * W + nx;
        if (dw[j] > dw[i] + 1) { dw[j] = dw[i] + 1; nq.push(j); }
      }
    }
    q = nq;
  }
  // 3. ground: sand rim, grass interior
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (!land[i]) { m.ground[i] = G.SEA; continue; }
    const th = Math.atan2(y + 0.5 - cy, x + 0.5 - cx);
    const beach = 1.3 + 1.7 * Math.max(0, Math.sin(th)) + (noise2(x * 0.3, y * 0.3, 9) - 0.5) * 0.9;
    m.ground[i] = dw[i] <= beach ? G.SAND : G.GRASS;
  }
  // 4. river + the Cut (a tidal channel that cuts the east off)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (!land[i]) continue;
    const px = x + 0.5, py = y + 0.5;
    const wob = (noise2(px * 0.4, py * 0.4, 21) - 0.5) * 0.35;
    if (polyDist(px, py, RIVER_PTS) < 1.08 + wob) m.ground[i] = G.RIVER;
    if ((x === 41 || x === 42) && y <= 21) m.ground[i] = G.RIVER;
    if (Math.hypot(px - 13.5, py - 11) < 2.5) m.ground[i] = G.POND;
    if (Math.hypot(px - 11.5, py - 34.5) < 2.6 + (noise2(px, py, 4) - 0.5) * 0.6) m.ground[i] = G.POND;
  }
  // 5. plateau (north, Ines's studio sits on it)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (m.ground[i] !== G.GRASS && m.ground[i] !== G.SAND) continue;
    const e = ((x + 0.5 - 34) / 5.8) ** 2 + ((y + 0.5 - 8.6) / 3.7) ** 2;
    if (e < 1 && x <= 39) { m.elev[i] = 1; m.ground[i] = G.GRASS; }
  }
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, j = (y + 1) * W + x;
    if (m.elev[i] === 1 && m.elev[j] === 0 && m.isLand(x, y + 1)) {
      if (x === 33 || x === 34) { m.ramp[j] = 1; m.ground[j] = G.PATH; }
      else m.ground[j] = G.CLIFF;
    }
  }
  // 6. paths
  const PATHS = [
    [[30.5, 49], [30.5, 41.5]],
    [[29.5, 40], [25.5, 41.6], [22.5, 41.6]],
    [[31.5, 38.5], [35.5, 37], [36.5, 36.6]],
    [[30, 38], [28.5, 34], [27.5, 32.6]],
    [[28.5, 34], [28.8, 26], [28.6, 18], [29.6, 16], [33.5, 14.5], [33.8, 12.5], [34.5, 8.6]],
    [[28.8, 16.5], [24, 13.2], [21, 11], [20.5, 10.4]],
    [[32.5, 39.5], [38.5, 38.2], [43, 36], [46.5, 34.6]],
    [[32, 41.5], [36, 44], [39.5, 45.6]],
    [[30.2, 16], [36, 15.6], [40, 15.5], [44, 15.4], [50, 16.8], [55, 17.4], [56.8, 16.4]],
    [[25, 41.4], [19, 39.5], [15.5, 37.3]],
    [[46.5, 34.6], [49.2, 35.2]],
  ];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (m.ground[i] !== G.GRASS) continue;
    for (const p of PATHS) if (polyDist(x + 0.5, y + 0.5, p) < 0.72) { m.ground[i] = G.PATH; break; }
  }
  // village square
  for (let y = 35; y < 44; y++) for (let x = 26; x < 36; x++) {
    const i = y * W + x;
    if (Math.hypot(x + 0.5 - 30.8, (y + 0.5 - 39.2) * 1.15) < 3.1 && m.ground[i] === G.GRASS) m.ground[i] = G.PATH;
  }
  // 7. planks: main bridge, broken footbridge, pier
  for (let y = 15; y < 24; y++) for (const x of [28, 29]) if (m.ground[y * W + x] === G.RIVER) m.plank[y * W + x] = PLANK.BRIDGE;
  for (const x of [41, 42]) for (const y of [15, 16]) m.plank[y * W + x] = PLANK.BROKEN;
  let pierTop = 0;
  for (let y = 40; y < H; y++) if (m.ground[y * W + 30] === G.SEA) { pierTop = y; break; }
  for (let y = pierTop; y < 56; y++) for (const x of [30, 31]) m.plank[y * W + x] = PLANK.PIER;
  m.pierEnd = { x: 31, y: 55.5 };

  // 8. landDist for water shading (distance from a water tile to nearest land, capped)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (!m.isWater(x, y)) { m.landDist[i] = 0; continue; }
    let best = 6;
    for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
      if (m.isLand(x + dx, y + dy)) best = Math.min(best, Math.max(Math.abs(dx), Math.abs(dy)));
    }
    m.landDist[i] = best;
    if (m.ground[i] === G.SEA && best >= 3) m.ground[i] = G.DEEP;
  }

  // 9. buildings
  for (const b of BUILDINGS) {
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) {
      m.block[y * W + x] = 1;
      if (m.ground[y * W + x] !== G.PATH) m.ground[y * W + x] = G.GRASS;
    }
    const door = { id: b.id, x: b.x + b.w / 2, y: b.y + b.h + 0.35, b };
    b.door = door;
    m.doors.push(door);
    m.objects.push({ type: 'building', b, x: b.x + b.w / 2, y: b.y + b.h, id: 'b_' + b.id });
    // a little worn earth in front of each door
    const dx = Math.floor(b.x + b.w / 2), dy = b.y + b.h;
    if (m.ground[dy * W + dx] === G.GRASS) m.ground[dy * W + dx] = G.PATH;
  }
  // houseboat (Wes) moored west of the pier
  m.houseboat = { x: 27.2, y: 52.6 };
  m.objects.push({ type: 'houseboat', x: 27.6, y: 53.2, id: 'houseboat' });
  m.doors.push({ id: 'wes', x: 30.35, y: 52.4, b: { id: 'wes', owner: 'wes', label: "Wes's houseboat", kind: 'houseboat' } });
  for (const [x, y] of [[26, 51], [27, 51], [28, 51], [29, 51], [26, 52], [27, 52], [28, 52], [29, 52]]) m.block[y * W + x] = 1;
  m.objects.push({ type: 'ferry', x: 33.6, y: 55.2, id: 'ferry' });

  // 10. props
  const props = [
    { type: 'board', x: 28.6, y: 37.6, solid: [[28, 37]] },
    { type: 'bench', x: 32.6, y: 37.4, solid: [[32, 37], [33, 37]] },
    { type: 'lamp', x: 29.35, y: 42.4, always: true },
    { type: 'sign', x: 29.3, y: 46.5, text: 'Larkspur' },
    { type: 'easel', x: 31.6, y: 11.1, id: 'easel_north' },
    { type: 'easel', x: 24.6, y: 45.3, id: 'easel_beach' },
    { type: 'crates', x: 34.6, y: 46.8, solid: [[34, 46]] },
    { type: 'nets', x: 41.6, y: 44.6, solid: [[41, 44]] },
    { type: 'mothtrap', x: 23.4, y: 10.2 },
    { type: 'well', x: 24.5, y: 36.5, solid: [[24, 36]] },
    { type: 'bollard', x: 32.3, y: 51.5 },
    { type: 'bench', x: 48.6, y: 42.6, solid: [[48, 42], [49, 42]] },
  ];
  for (const p of props) {
    p.id = p.id || p.type + '_' + Math.round(p.x) + '_' + Math.round(p.y);
    m.objects.push(p);
    if (p.solid) for (const [x, y] of p.solid) m.block[y * W + x] = 1;
  }
  // Hollis's garden: fenced beds east of his cottage
  const gx0 = 49, gy0 = 30, gx1 = 54, gy1 = 35;
  for (let x = gx0; x <= gx1; x++) for (const y of [gy0, gy1]) {
    if (y === gy1 && x === gx0 + 1) continue; // gate
    m.objects.push({ type: 'fence', x: x + 0.5, y: y + 0.85, id: `fence_${x}_${y}`, h: true });
    m.block[y * W + x] = 1;
  }
  for (let y = gy0 + 1; y < gy1; y++) for (const x of [gx0, gx1]) {
    m.objects.push({ type: 'fence', x: x + 0.5, y: y + 0.85, id: `fence_${x}_${y}`, v: true });
    m.block[y * W + x] = 1;
  }
  for (let y = gy0 + 1; y < gy1; y++) for (let x = gx0 + 1; x < gx1; x++) {
    m.ground[y * W + x] = G.GRASS;
    if (y !== gy0 + 2) m.objects.push({ type: 'bed', x: x + 0.5, y: y + 0.7, id: `gbed_${x}_${y}`, row: y, hue: (x + y) % 3 });
  }
  m.garden = { x0: gx0, y0: gy0, x1: gx1, y1: gy1 };

  // lantern posts (appear when the lanterns project is done)
  m.lanternSpots = [[29.4, 44.6], [27.4, 40.2], [24.2, 41.9], [34.4, 37.2], [29.6, 33.6], [29.6, 26.5], [29.6, 21.9], [37.6, 39.4], [43.2, 36.6], [35.4, 43.6], [31.6, 15.3], [19.6, 38.9]];

  // 11. trees, rocks
  const near = (x, y, r) => {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const t = m.g(x + dx, y + dy);
      if (t === G.PATH || m.block[m.i(clamp(x + dx, 0, W - 1), clamp(y + dy, 0, H - 1))]) return true;
    }
    return false;
  };
  const nearWater = (x, y, r) => {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (m.isWater(x + dx, y + dy) || m.g(x + dx, y + dy) === G.CLIFF) return true;
    return false;
  };
  const taken = new Set();
  let tid = 0;
  const addTree = (x, y, kind) => {
    const key = x + ',' + y;
    if (taken.has(key)) return;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (taken.has((x + dx) + ',' + (y + dy))) return;
    taken.add(key);
    const jx = (hash2(x, y, 5) - 0.5) * 0.3, jy = (hash2(x, y, 6) - 0.5) * 0.2;
    const t = { type: 'tree', kind, x: x + 0.5 + jx, y: y + 0.62 + jy, id: 't' + tid++, r: 0.32, seed: hash2(x, y, 7) };
    m.objects.push(t);
    m.block[y * W + x] = 2; // trunk
  };
  // fixed fruit trees: Ada's pears near Hollis, apples near the square
  for (const [x, y] of [[43, 39], [45, 41], [42, 42], [47, 38], [44, 44], [50, 38], [52, 40], [23, 34], [36, 28], [12, 27]]) if (m.g(x, y) === G.GRASS) addTree(x, y, 'pear');
  for (const [x, y] of [[25, 25], [33, 27], [21, 31], [18, 42], [39, 29], [14, 40]]) if (m.g(x, y) === G.GRASS) addTree(x, y, 'apple');
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    if (m.g(x, y) !== G.GRASS || m.block[y * W + x]) continue;
    if (near(x, y, 1) || nearWater(x, y, 1)) continue;
    if (Math.hypot(x - 56, y - 19) < 4.5) continue; // keep the lighthouse green clear
    const forest = noise2(x * 0.13, y * 0.13, 11);
    let dens = 0.085;
    if (x < 19 && y > 22) dens = 0.42; // west woods
    if (y < 13 && x < 28) dens = 0.3; // north-west
    if (x > 43 && y < 24) dens = 0.24; // east meadow, sparse
    if (x > 34 && x < 50 && y > 22 && y < 31) dens = 0.22; // copse north of the village
    if (m.elev[y * W + x]) dens = 0.14;
    if (Math.hypot(x - 31, y - 39) < 8) dens = 0.02; // keep the village open
    if (x > 47 && y > 36) dens = 0.1;
    dens *= 0.55 + forest;
    if (R() > dens) continue;
    const pine = (y < 14 || m.elev[y * W + x] || (x > 43 && y < 24)) ? R() < 0.7 : R() < 0.18;
    addTree(x, y, pine ? 'pine' : 'oak');
  }
  let rid = 0;
  for (let k = 0; k < 400 && rid < 16; k++) {
    const x = 3 + Math.floor(R() * (W - 6)), y = 3 + Math.floor(R() * (H - 6));
    const t = m.g(x, y);
    if ((t !== G.GRASS && t !== G.SAND) || m.block[y * W + x] || near(x, y, 1) || taken.has(x + ',' + y)) continue;
    if (Math.hypot(x - 31, y - 39) < 6) continue;
    taken.add(x + ',' + y);
    m.objects.push({ type: 'rock', x: x + 0.5, y: y + 0.6, id: 'r' + rid++, r: 0.36, big: R() < 0.4, seed: R() });
    m.block[y * W + x] = 2;
  }

  // 12. anchors (named spots villagers go to)
  Object.assign(m.anchors, {
    dock: { x: 31.4, y: 51.2, face: 'down' },
    pier_end: { x: 30.6, y: 55.3, face: 'down' },
    bram_fish: { x: 31.4, y: 54.2, face: 'right' },
    beach_s: { x: 38.5, y: 46.4 },
    beach_w: { x: 22.5, y: 45.5 },
    beach_e: { x: 45.5, y: 43.5 },
    square: { x: 31, y: 39.5 },
    bench1: { x: 32.5, y: 38.35, face: 'down', sit: true },
    bench2: { x: 33.5, y: 38.35, face: 'down', sit: true },
    shop_front: { x: 36.5, y: 37.4, face: 'down' },
    garden: { x: 51.5, y: 32.5 },
    orchard: { x: 45, y: 40.5 },
    pond_w: { x: 14.8, y: 34.5 },
    woods_w: { x: 14, y: 30 },
    meadow_n: { x: 34, y: 16.5 },
    meadow_e: { x: 48, y: 18.5 },
    spring: { x: 16.5, y: 11.6 },
    easel_north: { x: 31.6, y: 11.75, face: 'up' },
    easel_beach: { x: 24.6, y: 45.95, face: 'up' },
    plateau: { x: 36.5, y: 9.8 },
    mothtrap: { x: 23.4, y: 11.0, face: 'up' },
    lighthouse: { x: 55, y: 18.2 },
  });
  for (const b of BUILDINGS) m.anchors['door_' + b.id] = { x: b.door.x, y: b.door.y + 0.25 };
  m.anchors.door_wes = { x: 30.4, y: 52.4 };

  m.spawn = { x: 30.9, y: 53.2 };
  buildSpatial(m);
  return m;
}

// ---------------------------------------------------------------- home interior
export function buildHome() {
  const W = 10, H = 9;
  const m = new Map(W, H, 'home');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    const wall = y < 2 || x === 0 || x === W - 1 || y === H - 1;
    m.ground[i] = wall ? G.WALL : G.FLOOR;
  }
  m.ground[(H - 1) * W + 5] = G.FLOOR; // doorway
  m.ground[(H - 1) * W + 4] = G.FLOOR;
  m.block[(H - 1) * W + 4] = 0;
  m.doors.push({ id: 'exit', x: 5, y: H - 0.4, b: { id: 'exit', label: 'Outside' } });
  m.objects.push({ type: 'stove', x: 2, y: 2.4, id: 'stove' });
  m.block[2 * W + 1] = 1;
  m.block[2 * W + 2] = 1;
  m.spawn = { x: 5, y: H - 1.6 };
  m.anchors = {};
  buildSpatial(m);
  return m;
}

export function buildSpatial(m) {
  m.cells = new Array(m.w * m.h);
  for (const o of m.objects) addToSpatial(m, o);
}
export function addToSpatial(m, o) {
  const x = clamp(Math.floor(o.x), 0, m.w - 1), y = clamp(Math.floor(o.y), 0, m.h - 1);
  const i = y * m.w + x;
  (m.cells[i] || (m.cells[i] = [])).push(o);
  o._cell = i;
}
export function removeFromSpatial(m, o) {
  const c = m.cells[o._cell];
  if (!c) return;
  const k = c.indexOf(o);
  if (k >= 0) c.splice(k, 1);
}
export function objectsNear(m, x, y, r) {
  const out = [];
  const x0 = Math.max(0, Math.floor(x - r - 1)), x1 = Math.min(m.w - 1, Math.floor(x + r + 1));
  const y0 = Math.max(0, Math.floor(y - r - 1)), y1 = Math.min(m.h - 1, Math.floor(y + r + 1));
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    const c = m.cells[yy * m.w + xx];
    if (c) for (const o of c) if (dist(o.x, o.y, x, y) <= r) out.push(o);
  }
  return out;
}

// ---------------------------------------------------------------- A*
export function findPath(m, sx, sy, tx, ty, maxNodes = 6000) {
  const W = m.w;
  sx = Math.floor(sx); sy = Math.floor(sy); tx = Math.floor(tx); ty = Math.floor(ty);
  if (!m.in(tx, ty)) return null;
  const start = sy * W + sx, goal = ty * W + tx;
  if (start === goal) return [[tx + 0.5, ty + 0.5]];
  const g = new Float32Array(m.w * m.h).fill(Infinity);
  const from = new Int32Array(m.w * m.h).fill(-1);
  const closed = new Uint8Array(m.w * m.h);
  const heap = [];
  const push = (i, f) => {
    heap.push([f, i]);
    let c = heap.length - 1;
    while (c > 0) {
      const p = (c - 1) >> 1;
      if (heap[p][0] <= heap[c][0]) break;
      [heap[p], heap[c]] = [heap[c], heap[p]];
      c = p;
    }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let c = 0;
      for (;;) {
        const l = c * 2 + 1, r = l + 1;
        let s = c;
        if (l < heap.length && heap[l][0] < heap[s][0]) s = l;
        if (r < heap.length && heap[r][0] < heap[s][0]) s = r;
        if (s === c) break;
        [heap[s], heap[c]] = [heap[c], heap[s]];
        c = s;
      }
    }
    return top;
  };
  const h = (i) => { const x = i % W, y = (i / W) | 0; const dx = Math.abs(x - tx), dy = Math.abs(y - ty); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
  g[start] = 0;
  push(start, h(start));
  let n = 0, found = false, best = start, bestH = h(start);
  while (heap.length && n++ < maxNodes) {
    const [, cur] = pop();
    if (closed[cur]) continue;
    closed[cur] = 1;
    if (cur === goal) { found = true; break; }
    const cx = cur % W, cy = (cur / W) | 0;
    const hc = h(cur);
    if (hc < bestH) { bestH = hc; best = cur; }
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = cx + dx, ny = cy + dy;
      if (!m.in(nx, ny)) continue;
      const ni = ny * W + nx;
      const isGoal = ni === goal;
      if (!isGoal && !m.passable(nx, ny, cx, cy)) continue;
      if (isGoal && !m.walkable(nx, ny) ) continue;
      if (dx && dy && (!m.passable(cx + dx, cy, cx, cy) || !m.passable(cx, cy + dy, cx, cy))) continue;
      let cost = dx && dy ? 1.414 : 1;
      if (m.ground[ni] === G.PATH || m.plank[ni]) cost *= 0.8;
      const ng = g[cur] + cost;
      if (ng < g[ni]) { g[ni] = ng; from[ni] = cur; push(ni, ng + h(ni)); }
    }
  }
  const end = found ? goal : best;
  if (end === start) return null;
  const path = [];
  for (let c = end; c !== -1 && c !== start; c = from[c]) path.push([(c % W) + 0.5, ((c / W) | 0) + 0.5]);
  path.reverse();
  return path;
}

// find the nearest walkable tile to (x,y)
export function nearestWalkable(m, x, y, maxR = 6) {
  const fx = Math.floor(x), fy = Math.floor(y);
  if (m.walkable(fx, fy)) return [fx + 0.5, fy + 0.5];
  for (let r = 1; r <= maxR; r++) {
    let best = null, bd = 1e9;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      if (m.walkable(fx + dx, fy + dy)) {
        const d = Math.hypot(fx + dx + 0.5 - x, fy + dy + 0.5 - y);
        if (d < bd) { bd = d; best = [fx + dx + 0.5, fy + dy + 0.5]; }
      }
    }
    if (best) return best;
  }
  return null;
}
