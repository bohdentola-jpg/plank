// The island: deterministic generation from a seed, block storage, and flood-fill light.
// No DOM or three.js here, so the host sim and the node tests can both use it.
import { B, SOLID, OPAQUE, LIGHT } from './blocks.js';

export const W = 160, D = 160, H = 64, SEA = 30, G = 35; // G = ground block under the casino
export const CX = 80, CZ = 80;
const LAYER = W * D;
export const idx = (x, y, z) => x + z * W + y * LAYER;
export const inside = (x, y, z) => x >= 0 && z >= 0 && y >= 0 && x < W && z < D && y < H;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNoise(rand) {
  const p = new Uint8Array(512), perm = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = (rand() * (i + 1)) | 0; [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const grad = (h, x, y, z) => {
    const u = (h & 15) < 8 ? x : y, v = (h & 15) < 4 ? y : ((h & 13) === 12 ? x : z);
    return ((h & 1) ? -u : u) + ((h & 2) ? -v : v);
  };
  return (x, y, z = 0.37) => {
    const fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z);
    const X = fx & 255, Y = fy & 255, Z = fz & 255;
    x -= fx; y -= fy; z -= fz;
    const u = fade(x), v = fade(y), w = fade(z);
    const A = p[X] + Y, AA = p[A] + Z, AB = p[A + 1] + Z, BB0 = p[X + 1] + Y, BA = p[BB0] + Z, BB = p[BB0 + 1] + Z;
    const L = (a, b, t) => a + (b - a) * t;
    return L(L(L(grad(p[AA], x, y, z), grad(p[BA], x - 1, y, z), u),
      L(grad(p[AB], x, y - 1, z), grad(p[BB], x - 1, y - 1, z), u), v),
    L(L(grad(p[AA + 1], x, y, z - 1), grad(p[BA + 1], x - 1, y, z - 1), u),
      L(grad(p[AB + 1], x, y - 1, z - 1), grad(p[BB + 1], x - 1, y - 1, z - 1), u), v), w);
  };
}

// ---- fixed layout ---------------------------------------------------------------------
export const HALL = { x0: 60, x1: 100, z0: 62, z1: 90, h: 10 };       // casino outer walls
export const TRACK = { x0: 104, x1: 114, z0: 62, z1: 100, lanes: 5 }; // pigs run +z -> -z
export const LOT = { x0: 49, x1: 119, z0: 56, z1: 107 };              // nobody digs here
export const SPAWN = { x: 80.5, y: G + 1, z: 101.5, yaw: 0 };          // yaw 0 looks toward -z
export const STAIR = { x: 80, z0: 109, y1: 10 };

export const isLot = (x, y, z) => x >= LOT.x0 && x <= LOT.x1 && z >= LOT.z0 && z <= LOT.z1 && y >= G - 3;
export const inHall = (x, z) => x > HALL.x0 && x < HALL.x1 && z > HALL.z0 && z < HALL.z1;

const smooth = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };

const FONT = {
  D: ['110', '101', '101', '101', '110'], I: ['1', '1', '1', '1', '1'], A: ['010', '101', '111', '101', '101'],
  M: ['10001', '11011', '10101', '10001', '10001'], O: ['111', '101', '101', '101', '111'],
  N: ['1001', '1101', '1011', '1001', '1001'], H: ['101', '101', '111', '101', '101'],
  S: ['111', '100', '111', '001', '111'], C: ['111', '100', '100', '100', '111'],
};

export class World {
  constructor(seed, { light = true } = {}) {
    this.seed = seed;
    this.b = new Uint8Array(LAYER * H);
    this.light = null;
    this.edits = new Map();
    this.generate();
    if (light) { this.light = new Uint8Array(LAYER * H); this.lightAll(); }
  }

  get(x, y, z) { return inside(x, y, z) ? this.b[idx(x, y, z)] : (y < 0 ? B.BEDROCK : B.AIR); }
  solid(x, y, z) {
    if (x < 0 || z < 0 || x >= W || z >= D) return true; // edge of the world is a wall
    return y < 0 ? true : y >= H ? false : SOLID[this.b[idx(x, y, z)]] === 1;
  }
  put(i, id) { this.b[i] = id; this.edits.set(i, id); }

  generate() {
    const b = this.b, rand = rng(this.seed), n = makeNoise(rand), n2 = makeNoise(rand);
    const top = this.top = new Int16Array(LAYER);
    const set = (x, y, z, id) => { if (inside(x, y, z)) b[idx(x, y, z)] = id; };
    const fill = (x0, y0, z0, x1, y1, z1, id) => {
      for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) set(x, y, z, id);
    };

    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      const dx = (x - CX) / 76, dz = (z - CZ) / 76;
      const d = Math.hypot(dx, dz) + n(x / 26, z / 26) * 0.16;
      const land = smooth(1.0, 0.66, d);
      const hills = Math.max(0, n(x / 34 + 9, z / 34) * 15 + n(x / 13, z / 13 + 5) * 4);
      let h = 17 + land * (17 + hills);
      const ox = Math.max(LOT.x0 - 2 - x, x - LOT.x1 - 2, 0), oz = Math.max(LOT.z0 - 2 - z, z - LOT.z1 - 4, 0);
      h = Math.round(h + (G - h) * smooth(13, 0, Math.hypot(ox, oz)));
      top[x + z * W] = h;
      const beach = h <= SEA + 1;
      const slateTop = 14 + Math.round(n(x / 20, z / 20 + 40) * 5);
      for (let y = 0; y <= Math.max(h, SEA); y++) {
        let id;
        if (y > h) id = B.WATER;
        else if (y === 0) id = B.BEDROCK;
        else if (y === h) id = beach ? B.SAND : B.GRASS;
        else if (y > h - 4) id = beach ? B.SAND : B.DIRT;
        else id = y < slateTop ? B.SLATE : B.STONE;
        // caves: winding tunnels plus a few big rooms low down
        if (y > 1 && y < h - 5 && id !== B.WATER) {
          const a = n(x / 19, y / 13, z / 19), c = n2(x / 19, y / 13, z / 19);
          if (a * a + c * c < 0.009 || (y < 20 && n2(x / 24 + 50, y / 12, z / 24) > 0.47)) id = y <= 3 ? B.LAVA : B.AIR;
        }
        b[idx(x, y, z)] = id;
      }
    }

    // ore veins: short random walks through rock
    const vein = (id, count, lo, hi, smin, smax) => {
      for (let v = 0; v < count; v++) {
        let x = 4 + rand() * (W - 8), y = lo + rand() * (hi - lo), z = 4 + rand() * (D - 8);
        for (let s = smin + rand() * (smax - smin); s > 0; s--) {
          const i = idx(x | 0, y | 0, z | 0);
          if (inside(x | 0, y | 0, z | 0) && (b[i] === B.STONE || b[i] === B.SLATE)) b[i] = id;
          const r = rand() * 6 | 0;
          if (r === 0) x++; else if (r === 1) x--; else if (r === 2) y++; else if (r === 3) y--; else if (r === 4) z++; else z--;
        }
      }
    };
    vein(B.COAL, 1100, 6, 46, 5, 12);
    vein(B.IRON, 760, 3, 36, 4, 8);
    vein(B.GOLD, 400, 2, 22, 3, 7);
    vein(B.EMERALD, 220, 2, 26, 1, 4);
    vein(B.DIAMOND, 170, 2, 13, 2, 6);
    vein(B.LUCKY, 420, 3, 40, 1, 1);

    // trees and surface lucky blocks, clear of the lot and the mine entrance
    for (let i = 0; i < 520; i++) {
      const x = 6 + (rand() * (W - 12)) | 0, z = 6 + (rand() * (D - 12)) | 0, h = top[x + z * W];
      if (x > LOT.x0 - 5 && x < LOT.x1 + 5 && z > LOT.z0 - 5 && z < LOT.z1 + 30 && (z < LOT.z1 + 5 || Math.abs(x - CX) < 9)) continue;
      if (b[idx(x, h, z)] !== B.GRASS) continue;
      if (rand() < 0.07) { set(x, h + 1, z, B.LUCKY); continue; }
      if (n(x / 18 + 70, z / 18) < -0.12) continue;
      const t = 4 + (rand() * 3 | 0);
      b[idx(x, h, z)] = B.DIRT;
      for (let y = -2; y <= 1; y++) {
        const r = y < 0 ? 2 : 1;
        for (let ax = -r; ax <= r; ax++) for (let az = -r; az <= r; az++) {
          if (Math.abs(ax) === r && Math.abs(az) === r && (y === 1 || rand() < 0.4)) continue;
          const yy = h + t + y;
          if (inside(x + ax, yy, z + az) && b[idx(x + ax, yy, z + az)] === B.AIR) set(x + ax, yy, z + az, B.LEAVES);
        }
      }
      for (let y = 1; y <= t; y++) set(x, h + y, z, B.LOG);
    }
    this.buildResort(set, fill);
    this.gen = b.slice();
  }

  buildResort(set, fill) {
    const { x0, x1, z0, z1, h } = HALL;
    // clean slab
    fill(LOT.x0, G + 1, LOT.z0, LOT.x1, H - 1, LOT.z1, B.AIR);
    fill(LOT.x0, G - 3, LOT.z0, LOT.x1, G - 1, LOT.z1, B.DIRT);
    fill(LOT.x0, G, LOT.z0, LOT.x1, G, LOT.z1, B.GRASS);
    // plaza
    for (let z = z1 + 1; z <= LOT.z1 + 1; z++) for (let x = 68; x <= 92; x++) set(x, G, z, (x + z) % 2 ? B.MARBLE : B.COBBLE);
    for (let z = z1 + 1; z <= LOT.z1; z++) for (let x = 79; x <= 81; x++) set(x, G, z, B.CARPET);
    for (const x of [68, 92]) for (let z = z1 + 2; z <= LOT.z1; z += 1) {
      set(x, G + 1, z, B.HEDGE);
      if (z % 5 === 0) { set(x, G + 1, z, B.GOLDBLOCK); set(x, G + 2, z, B.LAMP); }
    }
    // hall shell
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const edge = x === x0 || x === x1 || z === z0 || z === z1;
      const m = (x + z) % 4 === 0 && (x - z) % 4 === 0;
      set(x, G, z, edge ? B.GOLDBLOCK : m ? B.CARPET2 : B.CARPET);
      if (edge) for (let y = 1; y <= h; y++) {
        const col = (x === x0 || x === x1 ? z - z0 : x - x0) % 7 === 0;
        set(x, G + y, z, y === 1 ? B.DARKWOOD : y === h ? B.GOLDBLOCK : col ? B.GOLDBLOCK : B.WALL);
      }
      const lamp = !edge && (x - x0) % 8 === 4 && (z - z0) % 7 === 3;
      set(x, G + h + 1, z, lamp ? B.LAMP : B.DARKWOOD);
      if ((x === x0 || x === x1 || z === z0 || z === z1)) set(x, G + h + 2, z, (x + z) % 2 ? B.NEONGOLD : B.DARKWOOD);
    }
    // marble aisles from the door to the vault
    for (let z = 72; z < z1; z++) for (let x = 78; x <= 82; x++) set(x, G, z, x === 78 || x === 82 ? B.GOLDBLOCK : B.MARBLE);
    // front door + side door to the track
    fill(77, G + 1, z1, 83, G + 5, z1, B.AIR);
    for (let x = 76; x <= 84; x++) { set(x, G + 6, z1, B.NEONPINK); }
    for (let y = 1; y <= 6; y++) { set(76, G + y, z1, B.NEONPINK); set(84, G + y, z1, B.NEONPINK); }
    fill(x1, G + 1, 83, x1, G + 4, 86, B.AIR);
    for (let z = 82; z <= 87; z++) set(x1, G + 5, z, B.NEONCYAN);
    // front windows
    for (const wx of [62, 69, 88, 95]) fill(wx, G + 3, z1, wx + 3, G + 7, z1, B.GLASS);
    // rooftop sign, lit both ways
    const word = (text, y, z, id) => {
      const w = [...text].reduce((a, c) => a + (c === ' ' ? 2 : FONT[c][0].length + 1), -1);
      let x = CX - (w >> 1);
      for (const c of text) {
        if (c === ' ') { x += 2; continue; }
        FONT[c].forEach((row, r) => [...row].forEach((on, q) => { if (on === '1') set(x + q, y - r, z, id); }));
        x += FONT[c][0].length + 1;
      }
    };
    word('DIAMOND', G + h + 14, z1 - 1, B.NEONCYAN);
    word('HANDS', G + h + 8, z1 - 1, B.NEONPINK);
    for (const x of [66, 80, 94]) fill(x, G + h + 2, z1 - 2, x, G + h + 13, z1 - 2, B.DARKWOOD);

    // race track
    const T = TRACK;
    fill(T.x0, G, T.z0, T.x1, G, T.z1, B.TRACK);
    for (let z = T.z0 - 1; z <= T.z1 + 1; z++) { set(T.x0 - 1, G + 1, z, B.RAIL); set(T.x1 + 1, G + 1, z, B.RAIL); }
    for (let x = T.x0 - 1; x <= T.x1 + 1; x++) { set(x, G + 1, T.z0 - 1, B.RAIL); set(x, G + 1, T.z1 + 1, B.RAIL); }
    for (let x = T.x0; x <= T.x1; x++) { set(x, G, T.z0 + 3, x % 2 ? B.MARBLE : B.DARKWOOD); set(x, G, T.z0 + 4, x % 2 ? B.DARKWOOD : B.MARBLE); }
    for (let z = T.z0; z <= T.z1; z += 8) { fill(T.x1 + 3, G + 1, z, T.x1 + 3, G + 4, z, B.DARKWOOD); set(T.x1 + 3, G + 5, z, B.LAMP); }
    fill(101, G, 82, 103, G, 87, B.MARBLE);

    // public staircase into the mine
    const S = STAIR;
    let y = G, z = S.z0;
    for (; y >= S.y1; y--, z++) {
      fill(S.x - 1, y + 1, z, S.x + 1, y + 4, z, B.AIR);
      fill(S.x - 1, y, z, S.x + 1, y, z, B.COBBLE);
      for (const sx of [S.x - 2, S.x + 2]) for (let k = 0; k <= 4; k++) if (this.b[idx(sx, y + k, z)] !== B.AIR || y < SEA) set(sx, y + k, z, B.PLANKS);
      if (y < G - 3) fill(S.x - 1, y + 5, z, S.x + 1, y + 5, z, B.PLANKS);
      if ((G - y) % 5 === 3) set(S.x + 1, y + 3, z, B.TORCH);
    }
    // landing hall at the bottom with three starter tunnels
    fill(S.x - 6, S.y1 + 1, z, S.x + 6, S.y1 + 5, z + 8, B.AIR);
    fill(S.x - 6, S.y1, z, S.x + 6, S.y1, z + 8, B.COBBLE);
    fill(S.x - 6, S.y1 + 6, z, S.x + 6, S.y1 + 6, z + 8, B.PLANKS);
    for (const [tx, tz] of [[S.x - 6, z], [S.x + 6, z], [S.x - 6, z + 8], [S.x + 6, z + 8]]) {
      fill(tx, S.y1 + 1, tz, tx, S.y1 + 5, tz, B.LOG);
    }
    for (const s of [-1, 1]) {
      for (let k = 7; k < 24; k++) {
        fill(S.x + s * k, S.y1 + 1, z + 3, S.x + s * k, S.y1 + 3, z + 5, B.AIR);
        if (k % 6 === 1) set(S.x + s * k, S.y1 + 3, z + 3, B.TORCH);
      }
      set(S.x + s * 5, S.y1 + 3, z + 4, B.TORCH);
      set(S.x + s * 24, S.y1 + 1, z + 4, B.LUCKY);
    }
    this.mine = { x: S.x + 0.5, y: S.y1 + 1, z: z + 4.5 };
    // posts at the entrance
    for (const sx of [S.x - 2, S.x + 2]) { fill(sx, G + 1, S.z0 - 1, sx, G + 4, S.z0 - 1, B.LOG); set(sx, G + 5, S.z0 - 1, B.LAMP); }
    fill(S.x - 2, G + 5, S.z0 - 1, S.x + 2, G + 5, S.z0 - 1, B.PLANKS);
    set(S.x - 2, G + 6, S.z0 - 1, B.LAMP); set(S.x + 2, G + 6, S.z0 - 1, B.LAMP);
    fill(S.x - 1, G + 1, S.z0 - 1, S.x + 1, G + 4, S.z0 - 1, B.AIR);
  }

  // ---- light: high nibble = sky, low nibble = blocks --------------------------------
  lightAll() { this.relightBox(0, 0, W - 1, D - 1); }

  // Recompute light for a full-height box. Returns indices bounds of sections that changed.
  relight(cells) {
    let x0 = W, z0 = D, x1 = 0, z1 = 0;
    for (const i of cells) {
      const x = i % W, z = ((i % LAYER) / W) | 0;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
    }
    return this.relightBox(Math.max(0, x0 - 15), Math.max(0, z0 - 15), Math.min(W - 1, x1 + 15), Math.min(D - 1, z1 + 15));
  }

  relightBox(x0, z0, x1, z1) {
    const { b, light: L } = this, bw = x1 - x0 + 1;
    const old = new Uint8Array(bw * (z1 - z0 + 1) * H);
    let o = 0;
    for (let y = 0; y < H; y++) for (let z = z0; z <= z1; z++) { const s = idx(x0, y, z); old.set(L.subarray(s, s + bw), o); L.fill(0, s, s + bw); o += bw; }
    if (!World.q) World.q = new Int32Array(LAYER * H);
    const q = World.q;
    const run = (shift, seed) => {
      const mask = 15 << shift, keep = 15 << (4 - shift);
      let head = 0, tail = 0;
      const push = (i) => { q[tail++] = i; };
      seed(push);
      while (head < tail) {
        const i = q[head++], v = (L[i] & mask) >> shift;
        if (v <= 1) continue;
        const x = i % W, r = i % LAYER, z = (r / W) | 0;
        for (let d = 0; d < 6; d++) {
          let j;
          if (d === 0) { if (x <= x0) continue; j = i - 1; } else if (d === 1) { if (x >= x1) continue; j = i + 1; }
          else if (d === 2) { if (z <= z0) continue; j = i - W; } else if (d === 3) { if (z >= z1) continue; j = i + W; }
          else if (d === 4) { j = i - LAYER; if (j < 0) continue; } else { j = i + LAYER; if (j >= L.length) continue; }
          // the box check above only applies to cells inside; outside seeds may step in
          const id = b[j];
          if (OPAQUE[id]) continue;
          const nv = v - (id === B.WATER ? 2 : 1);
          if (nv > ((L[j] & mask) >> shift)) { L[j] = (L[j] & keep) | (nv << shift); if (tail < q.length) push(j); }
        }
      }
    };
    const borders = (push, mask) => {
      const at = (x, z, into) => {
        if (x < 0 || z < 0 || x >= W || z >= D) return;
        const shift = mask === 15 ? 0 : 4;
        for (let y = 0; y < H; y++) {
          const i = idx(x, y, z), v = (L[i] & mask) >> shift, j = i + into;
          if (v > 1 && !OPAQUE[b[j]]) {
            const nv = v - (b[j] === B.WATER ? 2 : 1);
            if (nv > ((L[j] & mask) >> shift)) { L[j] = (L[j] & ~mask) | (nv << shift); push(j); }
          }
        }
      };
      for (let z = z0; z <= z1; z++) { at(x0 - 1, z, 1); at(x1 + 1, z, -1); }
      for (let x = x0; x <= x1; x++) { at(x, z0 - 1, W); at(x, z1 + 1, -W); }
    };
    run(4, (push) => {
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        let v = 15;
        for (let y = H - 1; y >= 0 && v > 0; y--) {
          const i = idx(x, y, z), id = b[i];
          if (OPAQUE[id]) break;
          if (id === B.WATER) v -= 2; else if (id === B.LEAVES) v -= 1;
          if (v > 0) L[i] = v << 4;
        }
      }
      for (let y = 0; y < H; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const i = idx(x, y, z), v = L[i] >> 4;
        if (v < 2) continue;
        if ((x > x0 && (L[i - 1] >> 4) < v - 1 && !OPAQUE[b[i - 1]]) || (x < x1 && (L[i + 1] >> 4) < v - 1 && !OPAQUE[b[i + 1]])
          || (z > z0 && (L[i - W] >> 4) < v - 1 && !OPAQUE[b[i - W]]) || (z < z1 && (L[i + W] >> 4) < v - 1 && !OPAQUE[b[i + W]])) push(i);
      }
      borders(push, 0xf0);
    });
    run(0, (push) => {
      for (let y = 0; y < H; y++) for (let z = z0; z <= z1; z++) for (let i = idx(x0, y, z), e = i + bw; i < e; i++) {
        const l = LIGHT[b[i]];
        if (l) { L[i] = (L[i] & 0xf0) | l; push(i); }
      }
      borders(push, 15);
    });
    // which 16^3 sections saw a change (a border cell touches its neighbour's mesh too)
    const dirty = new Set();
    o = 0;
    for (let y = 0; y < H; y++) for (let z = z0; z <= z1; z++) for (let x = x0, i = idx(x0, y, z); x <= x1; x++, i++) {
      if (old[o++] !== L[i]) markSections(dirty, x, y, z);
    }
    return dirty;
  }
}

export const SX = W / 16, SZ = D / 16, SY = H / 16;
export function markSections(set, x, y, z) {
  const cx = x >> 4, cy = y >> 4, cz = z >> 4, lx = x & 15, ly = y & 15, lz = z & 15;
  const ax = lx === 0 ? -1 : lx === 15 ? 1 : 0, ay = ly === 0 ? -1 : ly === 15 ? 1 : 0, az = lz === 0 ? -1 : lz === 15 ? 1 : 0;
  for (const dx of ax ? [0, ax] : [0]) for (const dy of ay ? [0, ay] : [0]) for (const dz of az ? [0, az] : [0]) {
    const X = cx + dx, Y = cy + dy, Z = cz + dz;
    if (X >= 0 && Y >= 0 && Z >= 0 && X < SX && Y < SY && Z < SZ) set.add(X + Z * SX + Y * SX * SZ);
  }
}
