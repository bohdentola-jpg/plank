// Every texture is painted here, 16x16 at a time. No image files.
import * as THREE from 'three';
import { BLOCKS, B } from './blocks.js';
import { rng } from './world.js';

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const N = 16;

class Tile {
  constructor(seed) { this.d = new Uint8Array(N * N * 4); this.r = rng(seed); }
  set(x, y, c, a = 255) {
    if (x < 0 || y < 0 || x > 15 || y > 15) return this;
    if (typeof c === 'string') c = hex(c);
    const i = (y * N + x) * 4; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = a; return this;
  }
  rect(x0, y0, w, h, c, a) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) this.set(x, y, c, a); return this; }
  // speckle from a ramp, slightly clumped so it reads as material rather than static
  noise(ramp, clump = 0.35) {
    const cs = ramp.map(hex), g = [];
    for (let i = 0; i < 256; i++) g.push(this.r());
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const v = g[y * 16 + x] * (1 - clump) + (g[((y >> 1) * 2 % 16) * 16 + (x >> 1) * 2 % 16]) * clump;
      this.set(x, y, cs[Math.min(cs.length - 1, (v * cs.length) | 0)]);
    }
    return this;
  }
  shade(x, y, k) { const i = ((y & 15) * N + (x & 15)) * 4; for (let q = 0; q < 3; q++) this.d[i + q] = Math.min(255, this.d[i + q] * k); return this; }
}

const STONE = ['#74717c', '#7f7c86', '#8a8791', '#7a7782', '#85828c'];
const SLATE = ['#403d4b', '#4a4756', '#525060', '#454252'];
const oreOn = (ramp, base = STONE) => (t) => {
  t.noise(base);
  const spots = [[3, 3], [10, 2], [6, 8], [12, 9], [3, 12], [9, 13]];
  for (const [x, y] of spots) {
    t.set(x, y, ramp[2]).set(x + 1, y, ramp[1]).set(x, y + 1, ramp[1]).set(x + 1, y + 1, ramp[0]).set(x - 1, y + 1, ramp[0]);
    if (t.r() < 0.6) t.set(x + 2, y + 1, ramp[1]).set(x + 1, y + 2, ramp[0]);
    t.shade(x, y + 2, 0.7); t.shade(x + 2, y + 2, 0.75);
  }
};
const neon = (hot, mid, edge) => (t) => { t.rect(0, 0, 16, 16, edge); t.rect(1, 1, 14, 14, mid); t.rect(3, 3, 10, 10, hot); t.rect(5, 5, 6, 6, '#ffffff'); };

const PAINT = {
  grass: (t) => t.noise(['#5d9c33', '#69aa3a', '#74b542', '#7fc04c', '#64a337']),
  grass_side: (t) => { PAINT.dirt(t); for (let x = 0; x < 16; x++) { const h = 3 + (t.r() * 3 | 0); for (let y = 0; y < h; y++) t.set(x, y, ['#5d9c33', '#69aa3a', '#7fc04c'][t.r() * 3 | 0]); t.shade(x, h, 0.75); } },
  dirt: (t) => t.noise(['#7a5236', '#87603f', '#946b48', '#6e4930']),
  stone: (t) => { t.noise(STONE, 0.6); for (let i = 0; i < 5; i++) { const x = t.r() * 12 | 0, y = t.r() * 16 | 0; for (let k = 0; k < 4; k++) t.shade(x + k, y, 0.86); } },
  slate: (t) => { t.noise(SLATE, 0.6); for (let i = 0; i < 6; i++) { const x = t.r() * 10 | 0, y = t.r() * 16 | 0; for (let k = 0; k < 6; k++) t.shade(x + k, y, 0.8); } },
  cobble: (t) => { t.rect(0, 0, 16, 16, '#4d4a55'); for (const [x, y, w, h] of [[0, 0, 5, 4], [6, 0, 6, 5], [13, 0, 3, 4], [1, 5, 4, 5], [6, 6, 5, 4], [12, 5, 4, 6], [0, 11, 6, 4], [7, 11, 4, 5], [12, 12, 4, 3]]) { const c = STONE[t.r() * 5 | 0]; t.rect(x, y, w, h, c); for (let k = 0; k < w; k++) t.shade(x + k, y, 1.15), t.shade(x + k, y + h - 1, 0.85); } },
  sand: (t) => t.noise(['#e2cd92', '#ead7a0', '#dbc487', '#e6d299']),
  water: (t) => { t.noise(['#2f7fb8', '#3487c1', '#2c78b0', '#3a90c9'], 0.8); for (let i = 3; i < 1024; i += 4) t.d[i] = 175; },
  log: (t) => { for (let x = 0; x < 16; x++) { const c = ['#5b4027', '#6b4c2f', '#4f3721', '#634629'][(x * 7 + (x >> 1)) % 4]; for (let y = 0; y < 16; y++) t.set(x, y, c); } for (let i = 0; i < 24; i++) t.shade(t.r() * 16 | 0, t.r() * 16 | 0, 0.75); },
  log_top: (t) => { t.rect(0, 0, 16, 16, '#5b4027'); for (let r = 7; r > 0; r--) t.rect(8 - r, 8 - r, r * 2, r * 2, r % 2 ? '#b98f58' : '#a67d49'); },
  leaves: (t) => { t.noise(['#3f7d2c', '#4a8c33', '#37702a', '#569a3b'], 0.2); for (let i = 0; i < 34; i++) t.set(t.r() * 16 | 0, t.r() * 16 | 0, '#2c5c22', 0); },
  planks: (t) => { for (let p = 0; p < 4; p++) { t.rect(0, p * 4, 16, 4, ['#b1834d', '#a87a45', '#ba8c55', '#a57643'][p]); for (let x = 0; x < 16; x++) { t.shade(x, p * 4 + 3, 0.7); if (t.r() < 0.35) t.shade(x, p * 4 + 1, 0.9); } t.shade([4, 11, 7, 13][p], p * 4 + 1, 0.6); t.shade([4, 11, 7, 13][p], p * 4 + 2, 0.6); } },
  bedrock: (t) => t.noise(['#1d1b23', '#36323f', '#282531', '#454152'], 0.7),
  coal: oreOn(['#17151b', '#2a2730', '#4b4754']),
  iron: oreOn(['#a86f4d', '#d49a72', '#f0c4a0']),
  gold: oreOn(['#c98a12', '#f3c02c', '#fff08a'], SLATE),
  emerald: oreOn(['#0f8a46', '#26c96c', '#a4ffc4'], SLATE),
  diamond: oreOn(['#2aa6b8', '#5fe3ec', '#e2ffff'], SLATE),
  lucky: (t) => { t.rect(0, 0, 16, 16, '#c77d10'); t.rect(1, 1, 14, 14, '#f5b52a'); t.rect(1, 1, 14, 1, '#ffe07a'); t.rect(1, 1, 1, 14, '#ffe07a'); for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]]) t.set(x, y, '#8a5208'); for (const [x, y, w, h] of [[5, 3, 6, 2], [4, 4, 2, 3], [10, 4, 2, 4], [8, 7, 3, 2], [7, 8, 2, 2], [7, 11, 2, 2]]) { t.rect(x + 1, y + 1, w, h, '#9b5b08'); } for (const [x, y, w, h] of [[5, 3, 6, 2], [4, 4, 2, 3], [10, 4, 2, 4], [8, 7, 3, 2], [7, 8, 2, 2], [7, 11, 2, 2]]) t.rect(x, y, w, h, '#fffbe6'); },
  torch: (t) => { t.rect(0, 0, 16, 16, '#7a5230'); t.rect(0, 0, 16, 4, '#ffd25a'); t.rect(0, 0, 16, 2, '#fff6c8'); },
  tnt: (t) => { for (let x = 0; x < 16; x++) t.rect(x, 0, 1, 16, x % 4 === 3 ? '#8f1f1a' : x % 4 === 0 ? '#e8564a' : '#cf352b'); t.rect(0, 5, 16, 6, '#f4ecdc'); for (const [ox, l] of [[1, ['111', '010', '010', '010']], [6, ['1001', '1101', '1011', '1001']], [12, ['111', '010', '010', '010']]]) l.forEach((row, y) => [...row].forEach((c, x) => c === '1' && t.set(ox + x, 6 + y, '#1c1518'))); },
  tnt_top: (t) => { t.rect(0, 0, 16, 16, '#cf352b'); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { t.rect(x * 4, y * 4, 3, 3, '#e8564a'); t.set(x * 4 + 1, y * 4 + 1, '#1c1518'); } t.rect(7, 7, 2, 2, '#f4ecdc'); },
  lava: (t) => t.noise(['#ff7b1c', '#ffab2e', '#f2530f', '#ffd75c'], 0.75),
  glass: (t) => { t.rect(0, 0, 16, 16, '#bfeaf2', 0); for (let i = 0; i < 16; i++) { t.set(i, 0, '#d8f5fa').set(i, 15, '#9fcfd9').set(0, i, '#d8f5fa').set(15, i, '#9fcfd9'); } for (const [x, y] of [[3, 5], [4, 4], [5, 3], [10, 12], [11, 11], [12, 10]]) t.set(x, y, '#ffffff'); },
  goldblock: (t) => { t.rect(0, 0, 16, 16, '#f0b92f'); t.rect(0, 0, 16, 1, '#fff0a0'); t.rect(0, 0, 1, 16, '#ffe37a'); t.rect(0, 15, 16, 1, '#a86e10'); t.rect(15, 0, 1, 16, '#b97d17'); t.rect(3, 3, 10, 10, '#fccb45'); t.rect(3, 3, 10, 1, '#c88b1c'); t.rect(3, 3, 1, 10, '#c88b1c'); t.rect(4, 12, 9, 1, '#fff0a0'); t.rect(12, 4, 1, 9, '#fff0a0'); },
  carpet: (t) => { t.noise(['#8a1c2e', '#931f33', '#821a2b', '#8e1d30'], 0.1); },
  carpet2: (t) => { PAINT.carpet(t); const g = '#e8b63c', d = '#b27f1f'; for (let i = 0; i < 6; i++) { t.set(8 - i, 2 + i, g).set(7 + i, 2 + i, g).set(8 - i, 13 - i, d).set(7 + i, 13 - i, d); } t.rect(6, 6, 4, 4, '#f3e3c0'); t.rect(7, 7, 2, 2, '#8a1c2e'); },
  marble: (t) => { t.noise(['#efe6d6', '#f4ecde', '#e9dfcd', '#f1e9da'], 0.7); for (let i = 0; i < 16; i++) t.shade(i, (i * 0.6 + Math.sin(i) * 2 + 4) | 0, 0.9); for (let i = 0; i < 16; i++) { t.shade(i, 15, 0.82); t.shade(15, i, 0.86); } },
  darkwood: (t) => { t.noise(['#3b1d1c', '#432221', '#361a19', '#3f1f1e'], 0.4); t.rect(2, 2, 12, 1, '#5a302b'); t.rect(2, 2, 1, 12, '#5a302b'); t.rect(2, 13, 12, 1, '#251010'); t.rect(13, 2, 1, 12, '#251010'); },
  wall: (t) => { t.noise(['#6e1629', '#74182c', '#691427'], 0.2); for (let y = 0; y < 16; y += 8) for (let x = 0; x < 16; x += 8) { const o = y ? 4 : 0; for (const [a, b] of [[3, 1], [2, 2], [4, 2], [1, 3], [5, 3], [2, 4], [4, 4], [3, 5]]) t.set((x + a + o) & 15, y + b, '#93304a'); t.set((x + 3 + o) & 15, y + 3, '#d9a441'); } },
  neonpink: neon('#ffd0e4', '#ff5fa2', '#e0307c'),
  neoncyan: neon('#d6ffff', '#4be3ea', '#19b0c4'),
  neongold: neon('#fff6cf', '#ffcf4a', '#e39a14'),
  lamp: (t) => { t.rect(0, 0, 16, 16, '#d99a2b'); t.rect(1, 1, 14, 14, '#ffe9a8'); t.rect(4, 4, 8, 8, '#ffffff'); t.rect(7, 0, 2, 16, '#ffd873'); t.rect(0, 7, 16, 2, '#ffd873'); },
  track: (t) => { t.noise(['#b5703f', '#bd7846', '#aa6838', '#c27f4c'], 0.3); for (let i = 0; i < 16; i += 4) for (let x = 0; x < 16; x++) if (t.r() < 0.5) t.shade(x, i, 0.92); },
  rail: (t) => { t.rect(0, 0, 16, 16, '#f2ead9'); t.rect(0, 0, 16, 3, '#ffffff'); t.rect(0, 7, 16, 3, '#c93a30'); t.rect(0, 15, 16, 1, '#bdb19a'); },
  hedge: (t) => t.noise(['#2f6b35', '#37793d', '#28602e', '#418a47'], 0.2),
};

export const LAYERS = Object.keys(PAINT);
export const layerOf = Object.fromEntries(LAYERS.map((n, i) => [n, i]));
const tiles = LAYERS.map((n, i) => { const t = new Tile(i * 101 + 7); PAINT[n](t); return t; });
// [side, top, bottom] lookup per block id
export const TILE = BLOCKS.map((b) => ({ top: layerOf[b.tiles[0]], side: layerOf[b.tiles[1]], bot: layerOf[b.tiles[2]] }));

export function blockTexture() {
  const data = new Uint8Array(LAYERS.length * N * N * 4);
  // rows are flipped so v=0 is the bottom of the tile
  tiles.forEach((t, l) => { for (let y = 0; y < N; y++) data.set(t.d.subarray(y * 64, y * 64 + 64), (l * N + (15 - y)) * 64); });
  const tex = new THREE.DataArrayTexture(data, N, N, LAYERS.length);
  tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType;
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.generateMipmaps = true; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function tileCanvas(name) {
  const c = canvas(16, 16), x = c.getContext('2d'), im = x.createImageData(16, 16);
  im.data.set(tiles[layerOf[name]].d); x.putImageData(im, 0, 0); return c;
}

// ---- item sprites (also the slot machine symbols) --------------------------------------
const ART = {
  diamond: { c: { o: '#0f4a5c', a: '#e6ffff', b: '#8ff2f5', d: '#45cfdd', e: '#2399b2' }, r: ['................', '................', '...oooooooooo...', '..oaabbbbbbddo..', '.oaabbabbbbddeo.', 'oaabbaabbbbdddeo', 'obbbbbbbbbbddeeo', '.oddddbbbbeeeeo.', '..oddddbbbeeeo..', '...oddddbbeeo...', '....odddbeeo....', '.....oddbeo.....', '......odeo......', '.......oo.......', '................', '................'] },
  emerald: { c: { o: '#0a4a27', a: '#d8ffe5', b: '#6ef0a0', d: '#28c86c', e: '#128a47' }, r: ['................', '......oooo......', '.....oaabdo.....', '....oaabbddo....', '...oaabbbbddo...', '..oaabbbbbbdeo..', '..oabbbbbbddeo..', '..oabbbbbbddeo..', '..oabbbbbbddeo..', '..obbbbbbdddeo..', '..odbbbbdddeeo..', '...oddddddeeo...', '....oddddeeo....', '.....oddeeo.....', '......oooo......', '................'] },
  gold: { c: { o: '#6b3f05', a: '#fff7b8', b: '#ffdb4d', d: '#f0b020', e: '#c07d10' }, r: ['................', '................', '................', '.......ooooooo..', '.....ooaaaaabdo.', '...ooaaaaabbddo.', '.ooaaaaabbbdddo.', 'oaaaaabbbbddeeo.', 'obbbbbbbbddeeeo.', 'obddddddddeeeo..', 'obdddddddeeeo...', 'oeeeeeeeeeoo....', '.ooooooooo......', '................', '................', '................'] },
  iron: { c: { o: '#4a3a36', a: '#ffffff', b: '#ecdcd2', d: '#c9b1a4', e: '#97796c' }, r: null },
  coal: { c: { o: '#0c0b0f', a: '#8b86a0', b: '#4c4858', d: '#2f2c38', e: '#1b1921' }, r: ['................', '................', '.....ooooo......', '...oobbbbdoo....', '..obaabbbdddo...', '..obabbbddddeo..', '.obbbbbddbbdeeo.', '.obbbbddbabdeeo.', 'oddbbddbbbbdeeo.', 'odddddddbbddeeo.', 'oeddddddddddeeo.', '.oeeddddddeeeo..', '..ooeeeeeeeoo...', '....ooooooo.....', '................', '................'] },
  tnt: null, lucky: null,
};
ART.iron.r = ART.gold.r;

function artCanvas({ c, r }) {
  const cv = canvas(16, 16), x = cv.getContext('2d');
  r.forEach((row, y) => [...row].forEach((ch, i) => { if (c[ch]) { x.fillStyle = c[ch]; x.fillRect(i, y, 1, 1); } }));
  return cv;
}
// little isometric cube for placeable blocks
function cubeCanvas(id) {
  const c = canvas(48, 48), x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  const b = BLOCKS[id], top = tileCanvas(b.tiles[0]), side = tileCanvas(b.tiles[1]);
  const face = (img, m, dark) => { x.setTransform(...m); x.drawImage(img, 0, 0); if (dark) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = `rgba(20,8,20,${dark})`; x.fillRect(0, 0, 16, 16); x.globalCompositeOperation = 'source-over'; } };
  const k = 22 / 16, h = 11 / 16, v = 24 / 16;
  face(side, [k, h, 0, v, 2, 12.5], 0.18); face(side, [k, -h, 0, v, 24, 23.5], 0.38); face(top, [k, h, -k, h, 24, 1.5], 0);
  return c;
}
function torchCanvas() { const c = canvas(16, 16), x = c.getContext('2d'); const f = (a, b, w, h, s) => { x.fillStyle = s; x.fillRect(a, b, w, h); }; f(7, 6, 2, 9, '#7a5230'); f(8, 6, 1, 9, '#5d3d22'); f(6, 3, 4, 4, '#ffb52e'); f(7, 2, 2, 4, '#fff3b0'); return c; }
function pickCanvas(color) {
  const c = canvas(16, 16), x = c.getContext('2d'); const f = (s, l) => { x.fillStyle = s; l.forEach(([a, b]) => x.fillRect(a, b, 1, 1)); };
  for (let i = 0; i < 10; i++) { f('#8a5c34', [[2 + i, 13 - i]]); f('#5f3d20', [[3 + i, 13 - i]]); }
  f(color, [[5, 1], [6, 1], [7, 1], [8, 2], [9, 2], [10, 3], [11, 3], [12, 4], [12, 5], [13, 6], [13, 7], [14, 8], [14, 9], [14, 10]]);
  f('#00000055', [[5, 2], [6, 2], [7, 2], [8, 3], [9, 3], [10, 4], [11, 4], [11, 5], [12, 6], [12, 7], [13, 8], [13, 9], [13, 10]]);
  return c;
}

const cache = new Map();
export function sprite(key) { // canvas for an ore/symbol name, block id, or 'pick:#color'
  if (cache.has(key)) return cache.get(key);
  let c;
  const oreName = { [B.COAL]: 'coal', [B.IRON]: 'iron', [B.GOLD]: 'gold', [B.EMERALD]: 'emerald', [B.DIAMOND]: 'diamond' }[key] || key;
  if (ART[oreName]) c = artCanvas(ART[oreName]);
  else if (oreName === 'tnt' || oreName === 'lucky') c = tileCanvas(oreName);
  else if (String(key).startsWith('pick:')) c = pickCanvas(key.slice(5));
  else if (+key === B.TORCH) c = torchCanvas();
  else c = cubeCanvas(+key);
  cache.set(key, c);
  return c;
}
const urls = new Map();
export function icon(key) { if (!urls.has(key)) urls.set(key, sprite(key).toDataURL()); return urls.get(key); }
export const PICK_COLORS = ['#a8765a', '#c9c9d2', '#9fb0c4', '#d9a441', '#eef2f7', '#ffcf3a', '#35d67a', '#ff4d6a', '#6df0f5', '#8a5cff', '#fff2a8'];
export const avgColor = (id) => { const d = tiles[TILE[id].side].d; let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < 1024; i += 4) if (d[i + 3]) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } return [r / n / 255, g / n / 255, b / n / 255]; };
