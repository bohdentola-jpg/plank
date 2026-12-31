// Draws every small sprite (items, crops, animals, foliage) into one texture
// atlas shared by all billboards, and hands the same art to the paper UI.
import { Grid, cv, tone, mix, dark, light, texture } from './pixel.js';
import { hash2 } from './util.js';
import { ITEMS, CROPS } from './items.js';

const SIZE = 1024;
const [canvas, g] = cv(SIZE, SIZE);
export const atlasTex = texture(canvas, false);
let px = 1, py = 1, rowH = 0;
const slots = new Map(), grids = new Map(), urls = new Map();

function place(name, G) {
  if (px + G.w + 1 > SIZE) { px = 1; py += rowH + 1; rowH = 0; }
  if (py + G.h + 1 > SIZE) { console.warn('atlas full', name); return slots.get('item:wood'); }
  G.blit(g, px, py);
  const s = { u: px / SIZE, v: 1 - (py + G.h) / SIZE, du: G.w / SIZE, dv: G.h / SIZE, w: G.w, h: G.h };
  px += G.w + 1; rowH = Math.max(rowH, G.h);
  slots.set(name, s); grids.set(name, G);
  atlasTex.needsUpdate = true;
  return s;
}
export function spr(name) { return slots.get(name) || place(name, make(name)); }
export function gridOf(name) { spr(name); return grids.get(name); }
export function icon(name) { let u = urls.get(name); if (!u) { u = gridOf(name).canvas().toDataURL(); urls.set(name, u); } return u; }
export function forget(prefix) { for (const k of [...slots.keys()]) if (k.startsWith(prefix)) { slots.delete(k); grids.delete(k); urls.delete(k); } }
const extra = new Map(); // procedurally made goods register a drawing here
export const fresh = () => { for (const k of [...slots.keys()]) if (k.startsWith('made:')) { slots.delete(k); grids.delete(k); urls.delete(k); } };
export const registerArt = (name, fn) => extra.set(name, fn);
registerArt('fx:cord', () => { const G = new Grid(6, 2); G.row(0, 0, 5, '#4a3a30'); G.row(1, 0, 5, '#2e231d'); return G; });
['#e8b24a', '#d9694a', '#8fb0a0', '#efe0b6'].forEach((c, i) => registerArt('fx:lantern:' + i, () => { const G = new Grid(9, 12), t = tone(c); G.rect(4, 0, 1, 1, '#2e231d'); G.rect(3, 1, 3, 1, '#4a3a30'); for (let y = 2; y < 10; y++) { const w = y === 2 || y === 9 ? 3 : 4; G.row(y, 4 - w, 4 + w, (x) => (Math.abs(x - 4) < 2 && y > 3 && y < 8 ? '#fff3c4' : (y % 2 ? t.l : t.m))); } G.rect(3, 10, 3, 1, '#4a3a30'); G.set(4, 11, t.d); return G; }));

function make(name) {
  if (extra.has(name)) return extra.get(name)();
  const [k, a, b] = name.split(':');
  if (k === 'item') { const it = ITEMS[a]; if (!it) return drawItem(['sack', '#caa'], {}); return it.arche ? drawProduce(it) : drawItem(it.draw, it); }
  if (k === 'seed') return drawSeed(CROPS[a]);
  if (k === 'crop') return drawCrop(CROPS[a], +b);
  if (k === 'pet') return PETS[a](+b || 0);
  if (k === 'fx') return FX[a](+b || 0);
  if (k === 'flora') return FLORA[a](+b || 0);
  if (k === 'ui') return UI[a](+b || 0);
  return new Grid(8, 8);
}

// ---------- produce & goods, 16×16 ----------
export function drawProduce(c) {
  const G = new Grid(16, 16), t = tone(c.col[0]), u = tone(c.col[1]), l = tone(c.leaf);
  const leaf = (x, y, h = 4) => { G.line(x, y, x - 2, y - h, l.l, 2); G.line(x + 1, y, x + 3, y - h, l.d, 2); G.line(x, y, x + 1, y - h - 1, l.m, 2); };
  switch (c.arche) {
    case 'root':
      if (c.id === 'carrot' || c.shape === 'long') { for (let i = 0; i < 10; i++) { const w = 3 - (i >> 2); G.row(5 + i, 7 - w, 7 + w, (x) => (x < 6 ? t.l : x > 8 ? t.d : i % 3 === 2 ? t.d : t.m)); } leaf(7, 5, 3); }
      else if (c.id === 'potato') { G.ball(8, 9, 6, 4.6, c.col[0]); G.set(5, 8, u.d); G.set(9, 11, u.d); G.set(11, 8, u.d); G.set(7, 6, t.l); }
      else { G.ball(8, 9, 5, 4.6, c.col[0]); for (let y = 4; y < 9; y++) for (let x = 2; x < 14; x++) if (G.get(x, y)) G.set(x, y, x < 6 ? u.l : x > 10 ? u.d : u.m); G.line(8, 13, 8, 15, t.d); leaf(7, 5, 3); }
      break;
    case 'leaf': if (c.id === 'rhubarb' || c.shape === 'stem') { for (const [x, k] of [[4, t.l], [7, t.m], [10, t.d]]) G.line(x, 14, x + 1, 5, k, 2); G.ball(5, 4, 3.6, 2.6, c.leaf); G.ball(11, 4, 3.6, 2.6, c.leaf); } else { G.ball(8, 9, 6.4, 5.6, c.col[1]); G.ball(8, 8, 4.4, 4, c.col[0]); G.line(8, 5, 8, 12, t.l); G.line(8, 9, 5, 7, t.l); G.line(8, 9, 11, 7, t.l); } break;
    case 'berry': for (const [x, y, r] of [[5, 7, 3], [11, 6, 3], [8, 11, 3.4]]) { G.ball(x, y, r, r + 0.3, c.col[0]); G.set(x - 1, y, '#f7d98c'); G.set(x + 1, y + 1, '#f7d98c'); G.row(y - 3, x - 1, x + 1, l.m); } break;
    case 'bush': if (c.kind === 'spice') { for (const o of [0, 5]) for (let i = 0; i < 9; i++) G.rect(3 + o + (i > 5 ? 1 : 0) + (i > 7 ? 1 : 0), 4 + i, i > 6 ? 1 : 3, 1, i % 4 === 1 ? t.l : o ? t.d : t.m); G.rect(4, 2, 1, 2, l.d); G.rect(9, 2, 1, 2, l.d); } else { G.ball(8, 9, 5.6, 5, c.col[0]); G.set(5, 7, '#fff0d8'); G.row(4, 6, 10, l.m); G.set(5, 5, l.d); G.set(11, 5, l.d); G.set(8, 3, l.d); } break;
    case 'pole': for (const o of [0, 4]) { for (let i = 0; i < 10; i++) G.rect(3 + o + Math.round(Math.sin(i / 3) * 1.5) + (i >> 2), 3 + i, 2, 1, i % 3 === 1 ? t.l : o ? t.d : t.m); } G.set(4, 2, l.d); G.set(8, 2, l.d); break;
    case 'stalk': for (let i = 0; i < 12; i++) { const w = i < 2 ? 1 : i > 9 ? 2 : 3; for (let x = -w; x <= w; x++) G.set(8 + x, 2 + i, (x + i) % 2 ? t.m : x < 0 ? t.l : t.d); } G.line(4, 7, 5, 14, l.m, 2); G.line(12, 6, 11, 14, l.d, 2); G.row(14, 6, 10, l.d); break;
    case 'gourd': if (c.id === 'squash' || c.shape === 'neck') { G.ball(9, 11, 5, 4, c.col[0]); G.line(8, 8, 5, 4, t.m, 3); G.set(4, 3, t.l); G.rect(3, 1, 2, 2, l.d); } else { G.ball(8, 9, 6.6, 5.2, c.col[0]); for (const x of [5, 8, 11]) for (let y = 5; y < 14; y++) if (G.get(x, y)) G.set(x, y, x < 8 ? t.m : t.d); G.rect(7, 2, 2, 3, l.d); G.set(9, 2, l.m); } break;
    case 'flower': for (let a = 0; a < 12; a++) { const q = a / 12 * 6.28; G.rect(8 + Math.cos(q) * 5.2, 8 + Math.sin(q) * 5.2, 2, 2, a % 2 ? t.m : t.l); } G.disc(8.5, 8.5, 3.6, 3.6, (x, y, i, j) => ((i + j) % 2 ? u.m : u.d)); break;
    case 'grain': for (const [x, k] of [[4, 0], [8, 1], [12, 0]]) { G.line(8, 15, x, 8, l.m); for (let i = 0; i < 6; i++) { G.set(x - 1, 2 + i + (k ? 0 : 1), i % 2 ? t.l : t.m); G.set(x, 2 + i + (k ? 0 : 1), t.m); G.set(x + 1, 2 + i + (k ? 0 : 1), i % 2 ? t.d : t.m); } } G.row(12, 6, 10, '#a8402f'); break;
    default: G.line(8, 15, 8, 6, l.d); for (const [x, y] of [[5, 11], [11, 10], [4, 7], [12, 6], [8, 4]]) G.ball(x, y, 2.6, 1.8, c.col[0]);
  }
  return G.outline();
}
export function drawSeed(c) {
  const G = new Grid(16, 16), p = tone('#e8d9b4');
  for (let y = 1; y < 15; y++) for (let x = 3; x < 13; x++) G.set(x, y, y < 4 ? '#a8402f' : x === 3 ? p.l : x > 10 ? p.d : p.m);
  G.row(3, 3, 12, '#7c2c24'); G.row(13, 4, 11, p.d);
  const pr = drawProduce(c);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const k = pr.get(x * 2, y * 2) || pr.get(x * 2 + 1, y * 2 + 1); if (k) G.set(4 + x, 5 + y, k); }
  return G.outline();
}
export function drawItem([shape, col, col2], it = {}) {
  const G = new Grid(16, 16), t = tone(col), u = tone(col2 || dark(col, 0.3));
  const S = {
    berries() { for (const [x, y] of [[5, 6], [10, 5], [7, 10], [12, 9], [4, 11]]) { G.ball(x, y, 2.5, 2.5, col); G.set(x - 1, y - 1, light(col, 0.6)); } G.line(8, 2, 6, 4, '#5a7a3a'); G.rect(9, 1, 3, 2, '#6f9a4a'); },
    mushroom() { G.rect(6, 9, 4, 6, '#ead8b8'); G.rect(9, 9, 1, 6, '#c3a986'); for (let y = 1; y < 10; y++) { const w = y < 3 ? 1 + y : y < 8 ? 4 : 3; for (let x = -w; x < w; x++) G.set(8 + x, y, (x * 2 + y * 3) % 5 === 0 || (x + y) % 4 === 0 ? t.dd : x < -1 ? t.l : t.m); } },
    sprig() { G.line(8, 15, 8, 3, t.dd); for (let i = 0; i < 4; i++) { G.ball(4 + i * 0.3, 12 - i * 3, 2.6, 1.6, col); G.ball(12 - i * 0.3, 11 - i * 3, 2.6, 1.6, dark(col, 0.12)); } },
    nuts() { for (const [x, y] of [[5, 6], [10, 7], [6, 11], [11, 12]]) { G.ball(x, y, 2.2, 3, col); G.set(x, y - 3, t.dd); } },
    egg() { G.ball(8, 9, 4.6, 5.6, col); G.set(6, 6, '#fffaf0'); G.set(6, 7, '#fffaf0'); },
    pail() { const m = tone('#93a0a6'); for (let y = 5; y < 15; y++) { const w = 6 - ((y - 5) >> 2); for (let x = -w; x < w; x++) G.set(8 + x, y, y === 8 || y === 12 ? m.d : x < -2 ? m.l : x > 3 ? m.d : m.m); } G.disc(7.5, 5, 5, 1.6, col); G.line(2, 5, 7, 1, m.d); G.line(13, 5, 8, 1, m.d); },
    wool() { for (const [x, y] of [[5, 6], [10, 6], [4, 10], [8, 10], [12, 10], [8, 7]]) G.ball(x, y, 3, 2.8, col); G.set(6, 8, t.d); G.set(10, 9, t.d); },
    comb() { for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const x = 2 + c * 3 + (r % 2), y = 2 + r * 3; G.rect(x, y, 3, 3, t.d); G.rect(x + 1, y, 1, 3, t.l); G.set(x, y + 1, t.m); } G.rect(5, 13, 2, 2, t.l); },
    fish() { G.ball(7, 8, 5.6, 3.2, col); for (let i = 0; i < 4; i++) { G.set(12 + i, 8 - i, t.m); G.set(12 + i, 8 + i, t.d); G.set(12 + i, 8, t.m); } for (let x = 4; x < 12; x++) G.set(x, 8, u.m); G.rect(6, 4, 3, 1, t.d); G.set(3, 7, '#1c1820'); G.set(4, 9, u.m); for (let i = 0; i < 3; i++) G.set(6 + i * 2, 6, u.d); },
    wood() { for (const [x, y] of [[3, 9], [3, 4]]) { G.rect(x, y, 10, 4, t.m); G.row(y, x, x + 9, t.l); G.row(y + 3, x, x + 9, t.d); G.rect(x + 9, y, 3, 4, '#d9b27c'); G.set(x + 10, y + 1, '#a87a48'); G.set(x + 3, y + 1, t.d); G.set(x + 4, y + 2, t.d); } },
    stone() { G.ball(6, 10, 4.6, 3.6, col); G.ball(11, 11, 3.4, 2.8, dark(col, 0.12)); G.ball(9, 6, 3.4, 2.6, light(col, 0.1)); },
    keg() { for (let y = 2; y < 15; y++) { const w = y < 4 || y > 12 ? 4 : 5; for (let x = -w; x < w; x++) G.set(8 + x, y, y === 4 || y === 12 ? '#5d6066' : (x + 9) % 3 === 0 ? t.d : x < 0 ? t.l : t.m); } G.rect(5, 1, 6, 1, '#aab0b8'); G.set(6, 0, '#aab0b8'); G.set(9, 0, '#aab0b8'); },
    pane() { G.rect(2, 2, 12, 12, '#a9763f'); G.rect(3, 3, 10, 10, t.m); G.line(4, 8, 8, 4, t.l, 2); G.col(8, 3, 12, '#a9763f'); G.row(8, 3, 12, '#a9763f'); },
    hay() { for (let y = 4; y < 14; y++) for (let x = 1; x < 15; x++) G.set(x, y, hash2(x >> 1, y, 3) > 0.5 ? t.l : hash2(x, y, 4) > 0.6 ? t.d : t.m); G.col(5, 4, 13, '#8a5a34'); G.col(10, 4, 13, '#8a5a34'); },
    sack() { for (let y = 4; y < 15; y++) { const w = y < 6 ? 3 : y < 8 ? 5 : 6; for (let x = -w; x < w; x++) G.set(8 + x, y, x < -2 ? t.l : x > 3 ? t.d : t.m); } G.rect(5, 2, 6, 2, t.m); G.row(4, 5, 10, '#8a5a34'); G.rect(6, 9, 4, 3, u.m); },
    pork() { G.ball(8, 9, 6, 4, col); G.row(8, 3, 12, '#f5d9cc'); G.row(11, 4, 12, '#f5d9cc'); G.rect(13, 5, 2, 3, '#f0e6d2'); },
    bottle() { G.rect(5, 6, 6, 9, t.m); G.col(5, 6, 14, t.l); G.col(10, 6, 14, t.d); G.rect(7, 2, 2, 4, t.m); G.rect(7, 1, 2, 1, '#7a5233'); G.rect(6, 9, 4, 4, '#efe3c4'); G.row(11, 7, 8, '#6b4a34'); },
    jar() { G.rect(4, 5, 8, 10, t.m); G.col(4, 5, 14, t.l); G.col(11, 5, 14, t.d); G.rect(4, 2, 8, 3, '#b9bcc4'); G.rect(5, 8, 6, 4, '#efe3c4'); G.row(10, 6, 9, '#6b4a34'); },
    tin() { G.rect(3, 3, 10, 12, t.m); G.col(3, 3, 14, t.l); G.col(12, 3, 14, t.d); G.rect(3, 2, 10, 2, '#d8b45a'); G.disc(7.5, 9, 3.4, 3, '#efe3c4'); G.disc(7.5, 9, 1.6, 1.4, '#4a2f22'); },
    can() { G.rect(3, 3, 10, 12, t.m); G.col(3, 3, 14, t.l); G.col(4, 4, 13, t.l); G.col(12, 3, 14, t.d); G.rect(3, 2, 10, 2, '#c3c8cc'); G.row(14, 3, 12, '#9aa2a8'); G.row(5, 3, 12, u.m); G.row(12, 3, 12, u.m); G.disc(7.5, 8.6, 3, 2.4, u.m); G.disc(7.5, 8.6, 1.4, 1.1, t.d); },
    box() { G.rect(2, 4, 12, 10, t.m); G.row(4, 2, 13, t.l); G.col(13, 4, 13, t.d); G.rect(3, 7, 10, 4, u.m); G.row(8, 5, 10, t.l); G.row(9, 4, 11, t.l); },
    pat() { G.rect(1, 12, 14, 2, '#cfdde4'); G.rect(3, 6, 10, 6, t.m); G.row(6, 3, 12, t.l); G.row(7, 3, 12, t.l); G.col(12, 6, 11, t.d); G.set(6, 9, t.d); G.set(8, 8, t.d); G.set(9, 10, t.d); },
    bolt() { G.rect(2, 5, 12, 8, t.m); G.row(5, 2, 13, t.l); G.row(12, 2, 13, t.d); for (let i = 0; i < 12; i++) G.set(3 + (i * 5) % 11, 6 + (i * 3) % 6, '#f4e9d0'); G.rect(1, 4, 2, 10, '#c9a878'); G.rect(13, 11, 2, 4, t.d); },
    ribbon() { G.ball(4, 6, 3.4, 2.8, col); G.ball(12, 6, 3.4, 2.8, dark(col, 0.12)); G.rect(7, 5, 3, 3, t.l); G.line(7, 8, 4, 14, t.m, 2); G.line(9, 8, 12, 14, t.d, 2); },
    wax() { G.rect(3, 7, 10, 6, t.m); G.row(7, 3, 12, t.l); G.row(12, 3, 12, t.d); G.rect(5, 4, 6, 3, t.l); },
    ring() { for (let a = 0; a < 30; a++) { const q = a / 30 * 6.28; G.rect(8 + Math.cos(q) * 4.4, 9 + Math.sin(q) * 4.4, 2, 2, q > 0.5 && q < 3 ? t.d : q > 3.6 && q < 5 ? t.l : t.m); } },
    spiral() { G.ball(8, 8, 6.4, 6, col); for (let a = 0; a < 40; a++) { const q = a * 0.4, r = 6 - a * 0.15; if (r > 0) G.set(8 + Math.cos(q) * r, 8 + Math.sin(q) * r, t.dd); } },
    slab() { G.rect(2, 3, 12, 11, t.m); G.row(3, 2, 13, t.l); G.row(13, 2, 13, t.d); G.line(8, 12, 8, 4, u.m); for (let i = 0; i < 4; i++) { G.line(8, 11 - i * 2, 5 + (i >> 1), 9 - i * 2, u.m); G.line(8, 11 - i * 2, 11 - (i >> 1), 9 - i * 2, u.l); } },
    trilobite() { G.ball(8, 8, 4.8, 6.6, col); for (let y = 5; y < 14; y += 2) G.row(y, 4, 12, (x) => (G.get(x, y) ? t.dd : null)); G.col(8, 3, 13, t.l); G.set(6, 3, '#16121a'); G.set(10, 3, '#16121a'); },
    tooth() { for (let y = 3; y < 14; y++) { const w = Math.max(0, 5 - ((y - 3) >> 1)); for (let x = -w; x <= w; x++) G.set(8 + x, y, y < 5 ? '#7a6a5a' : x < 0 ? t.l : t.d); } },
    bone() { G.line(4, 12, 12, 4, t.m, 3); G.ball(3, 11, 2, 2, col); G.ball(5, 13, 2, 2, col); G.ball(11, 3, 2, 2, col); G.ball(13, 5, 2, 2, col); },
    skull() { G.ball(8, 6, 5.6, 4.4, col); G.rect(6, 9, 5, 5, t.m); G.rect(7, 13, 3, 2, t.d); G.line(4, 5, 1, 1, t.l, 1); G.line(12, 5, 15, 1, t.l, 1); G.line(8, 9, 8, 7, '#f6ead0', 2); G.rect(5, 7, 2, 2, '#3a2a28'); G.rect(10, 7, 2, 2, '#3a2a28'); },
    crystal() { for (const [x, y, h] of [[5, 6, 9], [9, 2, 13], [12, 8, 7]]) { G.rect(x - 1, y + 1, 3, h - 1, t.m); G.col(x - 1, y + 1, y + h - 1, t.l); G.col(x + 1, y + 1, y + h - 1, t.d); G.set(x, y, t.l); } },
    gem() { for (let y = 4; y < 14; y++) { const w = y < 7 ? 3 + (y - 4) : 6 - Math.round((y - 7) * 0.85); for (let x = -w; x <= w; x++) G.set(8 + x, y, y < 7 ? (x < 0 ? t.l : t.m) : x < -w / 3 ? t.m : x > w / 3 ? t.dd : t.d); } G.set(6, 5, '#ffffff'); G.set(5, 6, '#ffffff'); },
    nugget() { G.ball(7, 9, 5, 4, col); G.ball(11, 7, 3, 3, light(col, 0.15)); G.set(5, 7, '#fff6cf'); G.set(11, 5, '#fff6cf'); },
    butterfly() { for (const s of [-1, 1]) { G.ball(8 + s * 4, 6, 3.4, 3.6, col); G.ball(8 + s * 3, 11, 2.4, 2.6, dark(col, 0.12)); G.set(8 + s * 6, 4, u.m); G.set(8 + s * 6, 5, u.m); G.set(8 + s * 5, 3, u.m); G.set(8 + s * 4, 7, u.m); G.set(8 + s * 4, 12, u.m); } G.col(8, 4, 13, '#2c2228'); G.set(7, 2, '#2c2228'); G.set(9, 2, '#2c2228'); },
    bloom() { G.line(8, 15, 8, 9, '#5c8a44'); G.rect(9, 12, 3, 2, '#6fa04e'); for (let a = 0; a < 8; a++) { const q = a / 8 * 6.28; G.ball(8 + Math.cos(q) * 3.6, 6 + Math.sin(q) * 3.6, 1.8, 1.8, a % 2 ? col : light(col, 0.1)); } G.disc(8, 6, 1.8, 1.8, col2 || '#f0c44a'); },
    spire() { G.line(8, 15, 8, 4, '#5c8a44'); for (let i = 0; i < 5; i++) { const w = 1 + (i >> 1); for (let x = -w; x <= w; x++) G.rect(8 + x, 2 + i * 2, 1, 2, (x + i) % 2 ? t.l : x > 0 ? t.d : t.m); } G.ball(4, 13, 2.6, 1.4, '#6fa04e'); G.ball(12, 13, 2.6, 1.4, '#5c8a44'); },
    buckle() { G.rect(2, 4, 12, 9, t.m); G.rect(5, 6, 6, 5, null); G.row(4, 2, 13, t.l); G.row(12, 2, 13, t.d); G.row(8, 5, 11, t.d); },
    thimble() { for (let y = 3; y < 14; y++) { const w = y < 5 ? 3 : y < 12 ? 4 : 5; for (let x = -w; x < w; x++) G.set(8 + x, y, y > 11 ? t.d : (x + y) % 2 ? t.m : x < 0 ? t.l : t.d); } },
    doll() { G.ball(8, 8, 5, 5.4, col); for (let x = 3; x < 13; x++) for (let y = 2; y < 6; y++) if (G.get(x, y)) G.set(x, y, '#3b2a28'); G.set(6, 8, '#3f5d86'); G.set(10, 8, '#3f5d86'); G.row(11, 7, 9, '#c0453a'); G.set(5, 10, '#e8a9a0'); G.set(11, 10, '#e8a9a0'); },
    compass() { G.ball(8, 9, 6, 5.6, col); G.disc(8, 9, 4.2, 4, '#f4ead0'); G.line(8, 9, 10, 6, '#b2352f'); G.line(8, 9, 6, 12, '#3a4a66'); G.rect(7, 1, 2, 3, t.d); },
    harmonica() { G.rect(1, 6, 14, 5, t.m); G.row(6, 1, 14, t.l); G.row(10, 1, 14, t.d); for (let x = 2; x < 14; x += 2) G.set(x, 8, '#3a2a28'); },
    locket() { G.ball(8, 10, 4.6, 4.8, col); G.disc(8, 10, 2.8, 3, '#5a4632'); G.set(7, 9, '#d8b48c'); G.set(9, 9, '#d8b48c'); G.line(5, 5, 2, 1, t.d); G.line(11, 5, 14, 1, t.d); },
  };
  (S[shape] || S.sack)();
  return G.outline();
}

// ---------- growing crops, 16×24, five ages ----------
export function drawCrop(c, st) {
  const G = new Grid(16, 24), t = tone(c.col[0]), u = tone(c.col[1]), l = tone(c.leaf), Y = 23;
  if (st <= 0) { for (const x of [4, 7, 11]) { G.rect(x, Y - 1, 2, 1, '#caa878'); G.set(x, Y, '#7a5638'); } return G; }
  if (st === 1) { G.col(8, Y - 3, Y, l.d); G.rect(5, Y - 5, 3, 2, l.m); G.rect(9, Y - 5, 3, 2, l.l); return G.outline(0.5); }
  const big = st - 1; // 1..3
  const stem = (x, h, k = l.d) => G.line(x, Y, x, Y - h, k);
  switch (c.arche) {
    case 'root': { const h = [0, 6, 9, 10][big]; for (let i = -big - 1; i <= big + 1; i++) { G.line(8, Y - 1, 8 + i * 2, Y - h + Math.abs(i), i < 0 ? l.l : i > 1 ? l.d : l.m, i % 2 ? 1 : 2); } if (st === 4) { G.ball(8, Y - 1, 4, 3, c.id === 'carrot' || c.id === 'potato' ? c.col[0] : c.col[1]); } break; }
    case 'leaf': { const r = [0, 3, 5, 6.5][big]; if (c.id === 'rhubarb' || c.shape === 'stem') { for (let i = -big; i <= big; i++) { G.line(8, Y, 8 + i * 2, Y - 4 - big * 2, i < 0 ? t.l : t.d); G.ball(8 + i * 2.2, Y - 5 - big * 2, 2.6, 2, c.leaf); } } else { G.ball(8, Y - r * 0.7, r, r * 0.8, dark(c.leaf, 0.12)); G.ball(5, Y - r * 0.6, r * 0.6, r * 0.6, c.leaf); G.ball(11, Y - r * 0.6, r * 0.6, r * 0.6, dark(c.leaf, 0.1)); if (st === 4) { G.ball(8, Y - 5, 4.4, 4, c.col[0]); G.line(8, Y - 8, 8, Y - 2, t.l); } } break; }
    case 'berry': { const w = 2 + big * 1.7; G.ball(8, Y - 2, w, 1.6 + big * 0.7, dark(c.leaf, 0.1)); G.ball(6, Y - 3, w * 0.55, 1.6, c.leaf); if (st === 3) for (const [x, y] of [[4, 4], [10, 5]]) G.rect(x, Y - y, 2, 2, '#f7efe0'); if (st === 4) for (const [x, y] of [[3, 2], [7, 4], [11, 3], [9, 1]]) { G.ball(x, Y - y, 1.5, 1.6, c.col[0]); G.set(x, Y - y - 2, l.l); } break; }
    case 'bush': { const h = [0, 7, 12, 15][big]; G.line(8, Y, 8, Y - h - 1, '#8a6238'); for (let i = 0; i < big * 3; i++) G.ball(8 + (i % 3 - 1) * 3, Y - 4 - Math.floor(i / 3) * 4 - (i % 2), 2.8, 2.2, i % 3 === 0 ? light(c.leaf, 0.1) : i % 3 === 2 ? dark(c.leaf, 0.14) : c.leaf); if (st === 4) for (const [x, y] of [[4, 5], [11, 7], [7, 10], [12, 12], [5, 13]]) { if (c.kind === 'spice') { G.rect(x, Y - y, 1, 4, t.m); G.set(x, Y - y, l.l); } else G.ball(x, Y - y, 1.8, 1.8, c.col[0]); } break; }
    case 'pole': { const h = [0, 8, 15, 19][big]; G.line(4, Y, 8, 3, '#8a6238'); G.line(12, Y, 8, 3, '#8a6238'); for (let i = 0; i < h; i += 2) { const s = i / 20; G.ball(4 + s * 4 + (i % 4 ? 1 : -1), Y - i, 1.8, 1.6, i % 4 ? c.leaf : light(c.leaf, 0.14)); G.ball(12 - s * 4 + (i % 4 ? -1 : 1), Y - i, 1.8, 1.6, i % 4 ? dark(c.leaf, 0.14) : c.leaf); } if (st === 3) for (const [x, y] of [[5, 7], [11, 10]]) G.set(x, Y - y, '#f6eef8'); if (st === 4) for (const [x, y] of [[4, 6], [9, 9], [12, 5], [7, 14], [10, 15]]) { G.rect(x, Y - y, 1, 4, t.l); G.rect(x + 1, Y - y + 1, 1, 3, t.d); } break; }
    case 'stalk': { const h = [0, 9, 16, 21][big]; for (let i = 0; i < h; i++) G.set(8, Y - i, i % 4 ? l.m : l.d); for (let i = 3; i < h - 1; i += 4) { const s = (i >> 2) % 2 ? 1 : -1; G.line(8, Y - i, 8 + s * 5, Y - i - 3, s < 0 ? l.l : l.m); G.line(8 + s * 5, Y - i - 3, 8 + s * 7, Y - i - 1, l.d); G.line(8, Y - i - 1, 8 - s * 4, Y - i - 4, s < 0 ? l.d : l.l); } if (st >= 3) { G.line(8, Y - h, 6, Y - h - 2, '#d9b96a'); G.line(8, Y - h, 10, Y - h - 2, '#d9b96a'); } if (st === 4) for (const [x, y] of [[10, 9], [5, 12]]) { G.rect(x, Y - y - 3, 2, 5, t.m); G.set(x, Y - y - 3, t.l); G.set(x + 1, Y - y, l.l); G.set(x, Y - y - 4, '#8a5a34'); } break; }
    case 'grain': { const h = [0, 6, 11, 14][big]; for (const x of [2, 4, 6, 8, 10, 12, 14]) { const hh = h - Math.round(hash2(x, 1, 2) * 3), k = st === 4 && !c.fibre ? mix(c.leaf, c.col[1], 0.7) : x % 4 ? l.m : l.l; G.line(x, Y, x + (x > 8 ? 1 : x < 6 ? -1 : 0), Y - hh, k); const xx = x + (x > 8 ? 1 : x < 6 ? -1 : 0); if (st >= 3) { if (c.fibre) { G.rect(xx - 1, Y - hh - 1, 2, 2, st === 4 ? t.m : l.l); if (st === 4) G.set(xx, Y - hh - 1, t.l); } else for (let i = 0; i < 4; i++) { G.set(xx, Y - hh - i, st === 4 ? (i % 2 ? t.l : t.m) : l.l); if (i < 3 && st === 4) G.set(xx + (i % 2 ? 1 : -1), Y - hh - i, t.d); } } } break; }
    case 'gourd': { const w = 2 + big * 1.8; G.ball(8, Y - 2, w, 2 + big * 0.5, dark(c.leaf, 0.12)); G.ball(4, Y - 3, w * 0.5, 2, c.leaf); G.ball(12, Y - 3, w * 0.5, 2, c.leaf); if (st === 3) G.ball(8, Y - 4, 1.6, 1.6, '#f0c04a'); if (st === 4) { G.ball(8, Y - 4, 5.4, 4.2, c.col[0]); for (const x of [5, 8, 11]) for (let y = Y - 8; y < Y; y++) if (x !== 8 || y > Y - 8) G.set(x, y, x < 8 ? t.m : t.d); G.rect(7, Y - 10, 2, 2, l.d); G.set(2, Y - 1, l.l); G.set(13, Y - 1, l.m); } break; }
    case 'flower': { const h = [0, 8, 14, 16][big]; stem(8, h); for (let i = 3; i < h - 2; i += 4) { G.ball(5, Y - i, 2.6, 1.4, c.leaf); G.ball(11, Y - i - 2, 2.6, 1.4, dark(c.leaf, 0.14)); } if (st === 3) G.ball(8, Y - h - 1, 2.4, 2.4, light(c.leaf, 0.2)); if (st === 4) { for (let a = 0; a < 12; a++) { const q = a / 12 * 6.28; G.rect(8 + Math.cos(q) * 4.6, Y - h - 1 + Math.sin(q) * 4.6, 2, 2, a % 2 ? t.m : t.l); } G.disc(8.5, Y - h - 0.5, 3, 3, (x, y, i, j) => ((i + j) % 2 ? u.m : u.d)); } break; }
    default: for (let i = 0; i < big * 3; i++) { const x = 8 + (i % 3 - 1) * 3; G.line(8, Y, x, Y - 3 - big * 2, l.d); G.ball(x, Y - 3 - Math.floor(i / 3) * 3 - (i % 2), 2.2, 1.7, st === 4 && i % 2 ? c.col[0] : i % 3 ? c.leaf : light(c.leaf, 0.15)); } if (st === 4) for (const x of [5, 8, 11]) { G.rect(x, Y - 13, 1, 4, '#a18eb9'); G.set(x, Y - 14, '#c3b3d6'); }
  }
  return G.outline(0.5);
}

// ---------- animals (side view, facing right) ----------
const legs = (G, xs, y0, y1, f, t, hoof) => xs.forEach((x, i) => { const s = [[0, 0, 0, 0], [1, -1, -1, 1], [0, 0, 0, 0], [-1, 1, 1, -1]][f % 4][i], k = i % 2 ? t.d : t.m; G.line(x, y0, x + s, y1, k, 2); G.rect(x + s, y1 - 1, 2, 2, hoof); });
const PETS = {
  hen(f) { const G = new Grid(16, 16), t = tone('#b9703a'); const p = f === 2; G.line(7, 11, 7 + (f === 1 ? 1 : 0), 15, '#e0a63a'); G.line(9, 11, 9 - (f === 1 ? 1 : 0), 15, '#e0a63a'); G.ball(7, 9, 4.6, 3.6, '#b9703a'); G.line(3, 8, 1, 4, t.d, 2); G.line(4, 7, 2, 3, t.m, 1); G.ball(7, 9, 2.6, 1.8, '#8f5028'); if (p) { G.ball(12, 11, 1.9, 1.9, '#c98148'); G.rect(13, 13, 2, 1, '#e8b23c'); G.set(12, 10, '#1c1820'); G.rect(11, 8, 2, 1, '#c8392f'); } else { G.ball(11, 5, 2, 2.6, '#c98148'); G.rect(13, 5, 2, 1, '#e8b23c'); G.set(12, 4, '#1c1820'); G.rect(10, 1, 3, 2, '#c8392f'); G.set(12, 7, '#c8392f'); } return G.outline(); },
  whitehen(f) { const G = PETS.hen(f); const o = new Grid(16, 16); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = G.get(x, y); if (!c) continue; const n = parseInt(c.slice(1), 16), r = n >> 16, gg = (n >> 8) & 255, b = n & 255; o.set(x, y, r - b > 40 && r < 215 && gg > 50 && gg / r > 0.5 && gg / r < 0.72 ? mix('#8f8694', '#fffaf0', Math.min(1, (r - 60) / 130)) : c); } return o; },
  cow(f) { const G = new Grid(36, 28), t = tone('#8a4b2e'); legs(G, [8, 11, 23, 26], 18, 26, f, t, '#2e2426'); for (let y = 8; y < 20; y++) for (let x = 6; x < 29; x++) { const r = (y < 10 && (x < 8 || x > 27)) || (y > 17 && (x < 9 || x > 26)); if (r) continue; const patch = Math.hypot((x - 14) / 5, (y - 12) / 4) < 1 || Math.hypot((x - 24) / 3, (y - 16) / 3) < 1; G.set(x, y, patch ? (y < 10 ? '#fffaf0' : y > 16 ? '#cfc2b8' : '#efe6da') : y < 10 ? t.l : y > 16 ? t.d : t.m); } G.line(6, 9, 4, 18, t.d); G.rect(3, 18, 2, 3, '#3a2620'); G.rect(20, 20, 4, 2, '#e6a79c'); const hy = f === 2 ? 5 : 0; G.line(28, 11, 31, 9 + hy, t.m, 4); G.ball(32, 8 + hy, 3.2, 3.6, '#8a4b2e'); G.rect(33, 9 + hy, 3, 4, '#e8c3b4'); G.set(35, 10 + hy, '#5a3a34'); G.set(32, 7 + hy, '#1c1820'); G.rect(28, 5 + hy, 2, 2, t.d); G.line(31, 4 + hy, 32, 1 + hy, '#efe3c4'); return G.outline(); },
  sheep(f) { const G = new Grid(26, 22), t = tone('#4b4048'); legs(G, [7, 9, 16, 18], 15, 20, f, t, '#2e2426'); for (const [x, y] of [[7, 9], [11, 7], [15, 7], [18, 9], [7, 13], [12, 13], [17, 13], [12, 10]]) G.ball(x, y, 4, 3.6, '#efe8da'); for (const [x, y] of [[8, 10], [13, 8], [16, 12], [10, 13]]) G.set(x, y, '#c9bfb4'); const hy = f === 2 ? 4 : 0; G.ball(21, 8 + hy, 2.8, 3.2, '#4b4048'); G.rect(22, 9 + hy, 3, 2, '#5d525a'); G.set(22, 7 + hy, '#f4ead8'); G.rect(18, 6 + hy, 2, 2, '#3a3038'); G.ball(20, 4 + hy, 2.4, 1.6, '#efe8da'); return G.outline(); },
  horse(f, col = '#8c5630') { const G = new Grid(46, 40), t = tone(col), mane = tone('#33262a'); const s = [[0, 0, 0, 0], [3, -2, -3, 2], [1, -1, 1, -1], [-3, 2, 3, -2]][f % 4]; [11, 14, 28, 31].forEach((x, i) => { const k = i % 2 ? t.d : t.m; G.line(x, 22, x + s[i] * 0.4, 29, k, 3); G.line(x + s[i] * 0.4, 29, x + s[i], 36 - (Math.abs(s[i]) > 2 ? 1 : 0), k, 2); G.rect(x + s[i], 36 - (Math.abs(s[i]) > 2 ? 1 : 0), 3, 2, '#2a2024'); }); for (let y = 13; y < 26; y++) for (let x = 8; x < 35; x++) { if ((y < 15 && (x < 11 || (x > 16 && x < 26 && y < 14))) || (y > 23 && (x < 11 || (x > 16 && x < 27))) || (x < 9 && y > 21)) continue; G.set(x, y, y < 16 ? t.l : y > 21 ? t.d : t.m); } for (let i = 0; i < 12; i++) { const w = 7 - i * 0.3; for (let x = 0; x < w; x++) G.set(29 + i * 0.75 + x, 17 - i, x < 2 ? t.l : x > w - 2.5 ? t.d : t.m); } for (let i = 0; i < 9; i++) G.rect(38 + i * 0.7 - 1, 4 + i * 0.75, 4, 4, i > 6 ? t.d : i < 2 ? t.l : t.m); G.rect(44, 11, 2, 2, t.dd); G.set(40, 6, '#120e14'); G.line(37, 4, 38, 1, t.m, 2); for (let i = 0; i < 14; i++) G.rect(28 + i * 0.7, 17 - i * 1.05, 3, 2, i % 3 ? mane.m : mane.l); G.rect(38, 2, 3, 3, mane.m); G.line(8, 15, 5, 22 + (f % 2), mane.m, 3); G.line(5, 22, 5, 29, mane.d, 2); G.line(41, 5, 42, 11, '#5a3622'); G.line(38, 9, 44, 9, '#5a3622'); return G.outline(); },
  greyhorse(f) { return PETS.horse(f, '#a7a4a8'); },
  dog(f) { const G = new Grid(22, 18), t = tone('#3d3438'), w = '#f1e8da'; legs(G, [5, 7, 13, 15], 11, 16, f, t, w); G.rect(4, 7, 13, 5, t.m); G.row(7, 4, 16, t.l); G.row(11, 5, 15, w); G.line(4, 8, 1, f % 2 ? 3 : 5, t.m, 2); G.set(1, f % 2 ? 2 : 4, w); G.ball(17, 5, 3, 3, '#3d3438'); G.rect(18, 5, 3, 3, w); G.set(21, 5, '#120e14'); G.set(17, 4, '#8a5a34'); G.rect(14, 2, 2, 4, t.d); G.rect(14, 8, 3, 3, w); if (f === 2) G.set(20, 8, '#d8605a'); return G.outline(); },
  cat(f) { const G = new Grid(18, 16), t = tone('#d08a3e'); legs(G, [5, 6, 11, 12], 10, 14, f, t, '#f4ead8'); G.rect(4, 7, 10, 4, t.m); for (const x of [6, 9, 12]) G.col(x, 7, 9, t.dd); G.line(4, 8, 2, 3, t.m, 1); G.set(2, 2, t.d); G.ball(14, 5, 2.8, 2.6, '#d08a3e'); G.set(12, 2, t.m); G.set(16, 2, t.m); G.set(14, 5, '#1c1820'); G.set(16, 5, '#1c1820'); G.set(15, 7, '#f4ead8'); return G.outline(); },
  lark(f) { const G = new Grid(14, 12), t = tone('#a8865a'); G.line(6, 9, 6, 11, '#8a6238'); G.line(8, 9, 8, 11, '#8a6238'); G.ball(6, 6, 4, 3, '#a8865a'); G.ball(8, 7, 2.6, 2.2, '#f0c838'); G.set(8, 6, '#2c2228'); G.set(9, 7, '#2c2228'); G.set(10, 6, '#2c2228'); G.ball(9, 3, 2.2, 2, '#a8865a'); G.set(10, 3, '#1c1820'); G.rect(11, f ? 2 : 3, 3, 1, '#6d5a40'); if (f) G.set(12, 4, '#6d5a40'); G.line(3, 6, 0, 8, t.d, 1); G.set(9, 1, '#4a3a2c'); return G.outline(); },
  rabbit(f) { const G = new Grid(14, 13), t = tone('#a3896c'); G.ball(6, 8 - (f % 2), 4, 3, '#a3896c'); G.ball(10, 6 - (f % 2), 2.4, 2.2, '#a3896c'); G.line(9, 4 - (f % 2), 8, 0, t.m, 1); G.line(11, 4 - (f % 2), 11, 0, t.d, 1); G.set(11, 6 - (f % 2), '#1c1820'); G.ball(2, 8 - (f % 2), 1.6, 1.6, '#f4ead8'); G.rect(4, 11, 4, 1, t.d); G.rect(9, 10, 2, 2, t.d); return G.outline(); },
};
// ---------- small effects ----------
const FX = {
  leaf(i) { const G = new Grid(4, 4), c = ['#d9862e', '#c2452e', '#e4b13e', '#9a5a2c'][i % 4]; G.rect(1, 0, 2, 3, c); G.set(0, 1, c); G.set(3, 3, dark(c)); return G; },
  snow() { const G = new Grid(3, 3); G.rect(0, 1, 3, 1, '#ffffff'); G.rect(1, 0, 1, 3, '#ffffff'); return G; },
  rain() { const G = new Grid(1, 8); G.rect(0, 0, 1, 8, '#b9d0e0'); return G; },
  splash() { const G = new Grid(5, 3); G.set(0, 1, '#d8e8f0'); G.set(2, 0, '#d8e8f0'); G.set(4, 1, '#d8e8f0'); G.row(2, 1, 3, '#a9c6d8'); return G; },
  smoke(i) { const G = new Grid(10, 10), c = ['#e9e4de', '#cfc9c8', '#b8b3b8'][i % 3]; G.disc(4.5, 4.5, 3 + (i % 3) * 0.7, 3 + (i % 3) * 0.7, c); return G; },
  dust() { const G = new Grid(5, 5); G.disc(2, 2, 2, 2, '#d8c39a'); return G; },
  chip(i) { const G = new Grid(3, 3); G.rect(0, i % 2, 3, 2, ['#c49a66', '#8f8d8a', '#8a5a34'][i % 3]); return G; },
  drop() { const G = new Grid(2, 3); G.rect(0, 0, 2, 3, '#8fc0dc'); return G; },
  spark() { const G = new Grid(5, 5); G.row(2, 0, 4, '#ffe9a0'); G.col(2, 0, 4, '#ffe9a0'); G.set(2, 2, '#ffffff'); return G; },
  glow() { const G = new Grid(3, 3); G.rect(0, 0, 3, 3, '#ffe27a'); G.set(1, 1, '#fffbe0'); return G; },
  heart() { const G = new Grid(9, 8), t = tone('#d3473f'); G.disc(2, 2, 2, 2, t.m); G.disc(6, 2, 2, 2, t.m); for (let i = 0; i < 5; i++) G.row(3 + i, i, 8 - i, t.m); G.set(1, 1, t.l); G.set(2, 1, '#ffd9cc'); return G.outline(); },
  note(i) { const G = new Grid(7, 9), c = ['#3f5d86', '#a8402f', '#d09d38'][i % 3]; G.disc(2, 7, 2, 1.6, c); G.rect(4, 1, 1, 6, c); G.rect(5, 1, 2, 2, c); return G.outline(); },
  bang() { const G = new Grid(9, 13), c = '#a8402f'; G.rect(0, 0, 9, 11, '#fbf2dc'); G.rect(4, 11, 2, 2, '#fbf2dc'); G.rect(4, 2, 2, 5, c); G.rect(4, 8, 2, 2, c); return G.outline(); },
  ask() { const G = new Grid(9, 13), c = '#3f5d86'; G.rect(0, 0, 9, 11, '#fbf2dc'); G.rect(4, 11, 2, 2, '#fbf2dc'); G.row(2, 3, 5, c); G.set(6, 3, c); G.set(6, 4, c); G.set(5, 5, c); G.set(4, 6, c); G.set(4, 8, c); G.set(2, 3, c); return G.outline(); },
  zzz() { const G = new Grid(7, 7), c = '#e9e4f4'; G.row(1, 1, 5, c); G.set(4, 2, c); G.set(3, 3, c); G.set(2, 4, c); G.row(5, 1, 5, c); return G.outline(); },
  marker() { const G = new Grid(12, 12), t = tone('#e2b13c'); for (let i = 0; i < 6; i++) G.row(3 + i, i, 11 - i, i < 1 ? t.l : t.m); G.rect(4, 0, 4, 3, t.m); return G.outline(); },
  bobber() { const G = new Grid(5, 6); G.rect(1, 0, 3, 3, '#c8392f'); G.rect(1, 3, 3, 2, '#f7efe0'); return G.outline(); },
  dung() { const G = new Grid(14, 8); for (const [x, y] of [[3, 4], [7, 2], [10, 5], [5, 6], [11, 2]]) { G.rect(x, y, 3, 2, '#5a3e2c'); G.row(y, x, x + 1, '#7a5a40'); } return G; },
  crack() { const G = new Grid(12, 8), c = '#4a342b'; G.line(1, 2, 10, 5, c); G.line(1, 6, 10, 1, c); G.set(6, 0, c); G.set(5, 7, c); return G; },
};
// ---------- wild plants, debris, scatter ----------
const FLORA = {
  weed(i) { const G = new Grid(16, 18), l = tone(['#7d8f45', '#8a8a44', '#6d8648'][i % 3]); for (let k = -3; k <= 3; k++) G.line(8, 17, 8 + k * 2, 5 + Math.abs(k) * 2 - (i % 2), k < 0 ? l.l : k > 1 ? l.d : l.m, k % 2 ? 1 : 2); G.ball(8, 4, 2, 2, '#9a6aa0'); G.ball(4, 7, 1.6, 1.6, '#9a6aa0'); return G.outline(0.5); },
  board() { const G = new Grid(20, 12), t = tone('#8f7d6a'); G.line(1, 9, 17, 4, t.m, 3); G.line(1, 8, 17, 3, t.l); G.line(4, 3, 15, 10, t.d, 2); G.set(9, 5, '#4a4048'); return G.outline(); },
  stump() { const G = new Grid(18, 14), t = tone('#7a5638'); G.rect(3, 5, 12, 8, t.m); G.col(3, 5, 12, t.l); G.col(13, 5, 12, t.d); G.col(14, 5, 12, t.dd); G.col(7, 7, 12, t.d); G.disc(8.5, 5, 6, 2.6, '#c9a270'); G.disc(8.5, 5, 3.4, 1.4, '#b08650'); G.set(8, 5, '#8a6238'); G.rect(1, 11, 3, 2, t.d); G.rect(14, 11, 3, 2, t.d); return G.outline(); },
  branch() { const G = new Grid(16, 10), t = tone('#8a6340'); G.line(1, 7, 14, 4, t.m, 2); G.line(5, 6, 8, 2, t.d); G.line(9, 5, 13, 8, t.d); return G.outline(); },
  rock(i) { const G = new Grid(20, 16), c = ['#9b9a96', '#a39a8c', '#8b8f96'][i % 3]; G.ball(9, 10, 8, 5.6, c); G.ball(6, 7, 4, 3.6, light(c, 0.1)); G.set(12, 9, dark(c, 0.4)); G.set(13, 10, dark(c, 0.4)); G.set(4, 12, '#7d9a58'); G.set(5, 13, '#7d9a58'); return G.outline(); },
  bush(i) { const G = new Grid(22, 18), c = ['#5d8a48', '#6b9048', '#54804a'][i % 3]; for (const [x, y, r] of [[6, 11, 5], [15, 11, 5], [11, 7, 5.6], [10, 13, 5]]) G.ball(x, y, r, r * 0.85, c); for (let k = 0; k < 9; k++) G.set(4 + (k * 7) % 15, 5 + (k * 5) % 10, light(c, 0.35)); return G.outline(0.5); },
  berrybush(i) { const G = FLORA.bush(i); for (const [x, y] of [[5, 9], [9, 6], [14, 8], [17, 12], [8, 13], [12, 11]]) { G.rect(x, y, 2, 2, ['#4a3f7c', '#7c2038', '#c8492f'][i % 3]); G.set(x, y, light(['#4a3f7c', '#7c2038', '#c8492f'][i % 3], 0.5)); } return G; },
  morel() { return drawItem(['mushroom', '#b08a5a']); },
  mint() { return drawItem(['sprig', '#6fb07a']); },
  reeds(i) { const G = new Grid(12, 26), l = tone('#7f9a55'); for (let k = 0; k < 6; k++) { const x = 1 + k * 2, h = 12 + Math.round(hash2(k, i, 3) * 11); G.line(x, 25, x + (k > 3 ? 1 : k < 2 ? -1 : 0), 25 - h, k % 2 ? l.m : l.l); if (k % 2) G.rect(x - (k < 2 ? 1 : 0), 25 - h - 1, 2, 5, '#7a4e30'); } return G; },
  sparkle() { return FX.crack(); },
  acorncone() { return drawItem(['nuts', '#a06a3c']); },
};
// ---------- a few engraved marks for the paper UI ----------
const UI = {
  sun() { const G = new Grid(16, 16); G.disc(7.5, 7.5, 4, 4, '#e2b13c'); for (let a = 0; a < 8; a++) { const q = a * 0.785; G.line(7.5 + Math.cos(q) * 5.5, 7.5 + Math.sin(q) * 5.5, 7.5 + Math.cos(q) * 7, 7.5 + Math.sin(q) * 7, '#e2b13c'); } G.set(6, 7, '#7a5233'); G.set(9, 7, '#7a5233'); G.row(9, 7, 8, '#7a5233'); return G; },
  cloud() { const G = new Grid(16, 16); G.ball(5, 9, 4, 3, '#d8dce0'); G.ball(10, 8, 5, 4, '#e9ecee'); G.rect(3, 10, 11, 3, '#c3c9d0'); return G; },
  rain() { const G = UI.cloud(); for (const x of [4, 8, 12]) G.line(x, 13, x - 1, 15, '#7fb0d8'); return G; },
  storm() { const G = UI.cloud(); G.line(9, 11, 7, 13, '#f0c84a', 2); G.line(8, 13, 7, 15, '#f0c84a'); return G; },
  snow() { const G = UI.cloud(); for (const [x, y] of [[4, 14], [8, 13], [11, 15]]) G.rect(x, y, 2, 1, '#ffffff'); return G; },
  fog() { const G = new Grid(16, 16); for (const [y, a, b] of [[4, 3, 12], [7, 1, 11], [10, 4, 14], [13, 2, 10]]) G.rect(a, y, b - a, 1, '#d3dade'); return G; },
  coin() { const G = new Grid(12, 12), t = tone('#dcae48'); G.disc(5.5, 5.5, 5, 5, t.m); G.disc(5.5, 5.5, 3.6, 3.6, t.d); G.disc(5.2, 5.2, 3, 3, t.m); G.rect(5, 3, 1, 5, t.l); return G.outline(); },
  heart() { return FX.heart(); },
  hoe() { return toolIcon('hoe'); }, axe() { return toolIcon('axe'); }, hammer() { return toolIcon('hammer'); },
  hand() { const G = new Grid(16, 16), t = tone('#ecc19a'); G.rect(4, 7, 8, 7, t.m); for (const [x, y] of [[4, 3], [6, 2], [8, 2], [10, 3]]) G.rect(x, y, 2, 6, x % 4 ? t.m : t.l); G.rect(2, 8, 3, 3, t.m); G.rect(4, 13, 8, 2, '#a8402f'); return G.outline(); },
  pot() { const G = new Grid(16, 16), t = tone('#4a4850'); G.ball(8, 9, 6, 5, '#4a4850'); G.rect(2, 5, 12, 2, t.l); G.line(3, 5, 8, 1, t.d); G.line(13, 5, 8, 1, t.d); G.rect(4, 14, 2, 2, t.d); G.rect(11, 14, 2, 2, t.d); return G.outline(); },
  can() { const G = new Grid(16, 16), t = tone('#7f96a0'); G.rect(3, 6, 8, 8, t.m); G.col(3, 6, 13, t.l); G.col(10, 6, 13, t.d); G.line(11, 10, 14, 6, t.m, 2); G.line(3, 6, 6, 2, t.d); G.line(10, 6, 7, 2, t.d); return G.outline(); },
  book() { const G = new Grid(16, 16), t = tone('#a8402f'); G.rect(3, 2, 10, 12, t.m); G.col(3, 2, 13, t.dd); G.rect(5, 4, 6, 4, '#e6c46a'); G.rect(6, 5, 4, 2, t.m); G.row(13, 4, 12, '#efe3c4'); G.row(14, 3, 12, t.d); return G.outline(); },
  bag() { const G = new Grid(16, 16), t = tone('#9c7146'); G.rect(2, 6, 12, 9, t.m); G.rect(2, 6, 12, 4, t.l); G.row(10, 2, 13, t.dd); G.rect(7, 9, 2, 3, '#e6c46a'); G.line(4, 6, 6, 2, t.d); G.line(11, 6, 9, 2, t.d); G.row(2, 6, 9, t.d); return G.outline(); },
  gear() { const G = new Grid(16, 16), t = tone('#8d949c'); for (let a = 0; a < 8; a++) { const q = a * 0.785; G.rect(7 + Math.cos(q) * 5.4, 7 + Math.sin(q) * 5.4, 3, 3, t.m); } G.disc(8, 8, 5, 5, t.m); G.disc(8, 8, 2, 2, '#3b4038'); return G.outline(); },
  house() { const G = new Grid(16, 16), t = tone('#b98a55'); for (let i = 0; i < 7; i++) G.row(1 + i, 8 - i - 1, 8 + i, i % 2 ? '#8c4a3a' : '#a8563f'); G.rect(3, 8, 10, 7, t.m); G.row(10, 3, 12, t.d); G.row(12, 3, 12, t.d); G.rect(7, 10, 3, 5, '#5a3a28'); G.rect(4, 9, 2, 2, '#f2d98c'); return G.outline(); },
  pail() { return drawItem(['pail', '#7fb0d0']); },
  broom() { const G = new Grid(16, 16); G.line(3, 2, 9, 9, '#a9763f', 2); for (let i = 0; i < 6; i++) G.line(9 + (i % 3), 8 + (i >> 1), 10 + i, 15 - (i >> 1), i % 2 ? '#d8b659' : '#b8923e', 2); G.line(8, 10, 11, 8, '#a8402f', 1); return G.outline(); },
  dung() { const G = new Grid(16, 16); G.ball(8, 12, 6, 3, '#5a3e2c'); G.ball(8, 8, 4, 2.6, '#6b4a34'); G.ball(8, 5, 2, 1.8, '#7a5a40'); G.set(6, 7, '#8a6a4c'); G.line(12, 1, 14, 12, '#a9763f'); return G.outline(); },
  barrow() { const G = new Grid(20, 16); G.rect(4, 5, 11, 5, '#94643f'); G.row(5, 4, 14, '#b98a55'); G.ball(9, 4, 5, 2.4, '#5a3e2c'); G.line(14, 8, 19, 4, '#7d5436', 1); G.line(13, 10, 14, 14, '#7d5436'); G.disc(4, 12, 2.4, 2.4, '#6b4a34'); G.disc(4, 12, 1, 1, '#c9a878'); return G.outline(); },
  privy() { const G = new Grid(16, 16), t = tone('#a97f50'); G.rect(3, 4, 10, 11, t.m); for (const x of [5, 8, 11]) G.col(x, 4, 14, t.d); for (let i = 0; i < 12; i++) G.rect(2 + i, 3 - (i >> 2), 1, 2, '#7a6a5a'); G.rect(5, 6, 6, 9, t.l); G.disc(8, 8.5, 1.6, 1.8, '#2c2228'); G.disc(8.9, 8, 1.2, 1.4, t.l); G.set(6, 11, '#3a2a28'); return G.outline(); },
  cellar() { const G = new Grid(16, 16); G.ball(8, 11, 7.4, 6, '#7f8d50'); G.rect(4, 7, 8, 8, '#8a5a38'); G.col(8, 7, 14, '#4a2f22'); G.row(7, 3, 12, '#6b4a34'); G.set(7, 11, '#d8b45a'); G.set(9, 11, '#d8b45a'); return G.outline(); },
  sign() { const G = new Grid(16, 16); G.rect(7, 2, 2, 13, '#7d5a3e'); G.rect(2, 3, 11, 5, '#c49a62'); G.line(13, 3, 15, 5, '#c49a62'); G.line(13, 7, 15, 5, '#c49a62'); G.rect(13, 4, 1, 3, '#c49a62'); G.row(5, 4, 11, '#5a3a2a'); return G.outline(); },
  star() { const G = new Grid(14, 14); for (let a = 0; a < 5; a++) { const q = a * 1.2566 - 1.5708; G.line(7, 7, 7 + Math.cos(q) * 5.4, 7 + Math.sin(q) * 5.4, '#e2b13c', 3); } return G.outline(); },
  fishrod() { const G = new Grid(16, 16); G.line(2, 14, 12, 2, '#a9763f', 1); G.line(3, 14, 13, 2, '#7a5233', 1); G.line(13, 2, 13, 11, '#d8dce0'); G.rect(12, 11, 3, 2, '#c8392f'); return G; },
};
function toolIcon(k) { const G = new Grid(16, 16), w = tone('#a9763f'), m = tone('#a7adb5'); G.line(3, 14, 12, 4, w.m, 2); if (k === 'hoe') { G.rect(8, 1, 6, 2, m.m); G.rect(7, 2, 2, 5, m.l); } if (k === 'axe') { G.rect(8, 1, 4, 7, m.m); G.col(7, 0, 8, m.l); } if (k === 'hammer') { G.line(8, 1, 14, 6, m.m, 3); G.line(8, 1, 13, 5, m.l); } return G.outline(); }
