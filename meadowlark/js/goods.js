// Pictures for made-up things: one small drawing per dish or craft, tinted by
// whatever actually went into it.
import { Grid, tone, mix, dark, light } from './pixel.js';
import { S as L_ } from './state.js';

// ---- the family's own label ----
export const MARKS = {
  lark(G, c) { G.ball(8, 8, 4.6, 3.4, c); G.ball(11.5, 5, 2.3, 2.2, c); G.line(4, 9, 0, 12, c, 2); G.line(14, 5, 15, 5, c); G.line(6, 11, 6, 14, c); G.line(9, 11, 9, 14, c); },
  wheat(G, c) { G.line(8, 15, 8, 3, c); for (let i = 0; i < 4; i++) { G.line(8, 6 + i * 2, 4, 3 + i * 2, c, 2); G.line(8, 6 + i * 2, 12, 3 + i * 2, c, 2); } G.ball(8, 2, 1.4, 2, c); },
  sun(G, c) { G.disc(8, 9, 4, 4, c); for (let i = 0; i < 9; i++) { const a = Math.PI + (i * Math.PI) / 8; G.line(8 + Math.cos(a) * 5.4, 9 + Math.sin(a) * 5.4, 8 + Math.cos(a) * 7.6, 9 + Math.sin(a) * 7.6, c); } G.rect(0, 13, 16, 1, c); },
  apple(G, c) { G.ball(5.6, 9, 4, 4.6, c); G.ball(10.4, 9, 4, 4.6, c); G.line(8, 5, 9, 1, c); G.line(9, 3, 12, 1, c, 2); },
  horseshoe(G, c) { for (let i = 0; i <= 20; i++) { const a = -0.5 + (i / 20) * (Math.PI + 1); G.disc(8 + Math.cos(a) * 5, 7 + Math.sin(a) * 5.6, 1.5, 1.5, c); } },
  star(G, c) { for (let a = 0; a < 5; a++) { const q = a * 1.2566 - 1.5708; G.line(8, 8, 8 + Math.cos(q) * 6.6, 8 + Math.sin(q) * 6.6, c, 3); } },
  bee(G, c) { G.ball(8, 9, 5, 3.2, c); G.col(6, 7, 11, null); G.col(9, 7, 11, null); G.disc(6, 4, 2.4, 2, c); G.disc(10, 4, 2.4, 2, c); },
};
export function labelArt(L) {
  const w = 200, h = 126, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), ink = L.ink, G = new Grid(16, 16); x.fillStyle = L.paper; x.fillRect(0, 0, w, h); x.strokeStyle = ink; x.lineWidth = 4; x.strokeRect(5, 5, w - 10, h - 10); x.lineWidth = 1.5; x.strokeRect(10.5, 10.5, w - 21, h - 21); for (const [a, b] of [[11, 11], [w - 11, 11], [11, h - 11], [w - 11, h - 11]]) { x.fillStyle = L.paper; x.beginPath(); x.arc(a, b, 8, 0, 7); x.fill(); x.stroke(); x.fillStyle = ink; x.beginPath(); x.arc(a, b, 2.4, 0, 7); x.fill(); }
  (MARKS[L.mark] || MARKS.lark)(G, ink); x.imageSmoothingEnabled = false; x.drawImage(G.canvas(), w / 2 - 20, 14, 40, 40); x.fillStyle = ink; x.textAlign = 'center'; const fit = (t, f, s, y, m) => { do x.font = `${s}px ${f}`; while (x.measureText(t).width > m && --s > 8); x.fillText(t, w / 2, y); }; fit(L.name, 'Holtwood, serif', 30, 86, w - 40); fit((L.line || '').toUpperCase(), 'Gothic, sans-serif', 15, 107, w - 48); return c;
}
const lab = () => L_?.label || null;

export function drawMade(m) {
  const G = new Grid(16, 16), c = m.cols.length ? m.cols : ['#c98a4a'], a = tone(c[0]), b = tone(c[1] || mix(c[0], '#e0b060', 0.4)), d = tone(c[2] || c[1] || c[0]), crust = tone('#d49a4e');
  const steam = () => { G.set(6, 1, '#f4ede0'); G.set(5, 2, '#f4ede0'); G.set(6, 3, '#f4ede0'); G.set(10, 0, '#f4ede0'); G.set(11, 1, '#f4ede0'); G.set(10, 2, '#f4ede0'); };
  const S = {
    pie() { for (let y = 5; y < 12; y++) { const w = y < 7 ? 5 : 7; for (let x = -w; x < w; x++) G.set(8 + x, y, y > 9 ? '#9aa6ae' : a.m); } for (let x = 1; x < 15; x++) { G.set(x, 9, crust.l); G.set(x, 10, crust.m); G.set(x, 5 + (x < 3 || x > 12 ? 2 : 0), crust.m); } for (let i = 0; i < 4; i++) { G.line(3 + i * 3, 5, 2 + i * 3, 9, crust.m); G.line(3 + i * 3, 9, 5 + i * 3, 5, crust.l); } G.set(6, 7, b.m); G.set(9, 7, b.l); G.set(12, 8, b.m); G.row(12, 3, 12, '#7f8b94'); steam(); },
    cake() { G.rect(2, 8, 12, 6, crust.m); G.rect(2, 8, 12, 2, a.l); G.row(11, 2, 13, a.m); for (let i = 0; i < 5; i++) G.set(3 + i * 2, 10, a.l); G.rect(2, 13, 12, 1, crust.d); for (const x of [4, 7, 10]) G.rect(x, 6, 2, 2, b.m); G.row(14, 1, 14, '#dfe4e6'); },
    loaf() { G.ball(8, 9, 7, 4.6, '#c98a42'); for (const x of [4, 7, 10]) { G.line(x, 6, x + 1, 9, '#f0cf8e'); } G.rect(2, 12, 12, 1, crust.d); G.set(6, 11, a.m); G.set(10, 10, a.m); G.set(8, 8, b.m); },
    jar() { G.rect(3, 5, 10, 10, a.m); G.col(3, 5, 14, a.l); G.col(4, 6, 13, a.l); G.col(12, 5, 14, a.d); for (const [x, y] of [[6, 7], [9, 9], [7, 12], [10, 12]]) G.rect(x, y, 2, 2, b.m); G.rect(3, 2, 10, 3, '#c9b48a'); G.row(2, 4, 11, '#e8dcc0'); G.rect(5, 9, 6, 3, lab()?.paper || '#f3ebda'); G.row(10, 6, 9, lab()?.ink || '#6b4a34'); },
    bottle() { G.rect(4, 6, 8, 9, a.m); G.col(4, 6, 14, a.l); G.col(11, 6, 14, a.d); G.rect(6, 2, 4, 4, a.m); G.rect(6, 0, 4, 2, '#8a5a34'); G.rect(5, 9, 6, 4, lab()?.paper || '#f3ebda'); G.set(7, 10, lab()?.ink || b.m); G.set(8, 11, lab()?.ink || b.m); },
    cheese() { G.ball(8, 9, 6.6, 4.4, light(c[0], 0.3)); G.tri; for (let y = 8; y < 13; y++) for (let x = 1; x < 15; x++) if (G.get(x, y)) G.set(x, y, '#e8c25a'); G.set(5, 10, '#c49a34'); G.set(9, 11, '#c49a34'); G.set(11, 9, '#c49a34'); G.set(7, 6, b.m); },
    pan() { G.ball(7, 9, 6.4, 4, '#3f3e48'); G.disc(7, 8.6, 5, 2.8, (x, y, i, j) => ((i * 3 + j * 5) % 7 < 3 ? a.m : (i + j) % 3 ? b.m : d.l)); G.rect(12, 8, 4, 2, '#5a4030'); steam(); },
    board() { G.rect(1, 9, 14, 4, '#a5744a'); G.row(9, 1, 14, '#c4935e'); G.rect(3, 6, 10, 4, mix(c[0], '#8a4a2a', 0.45)); G.row(6, 3, 12, mix(c[0], '#e0a060', 0.4)); for (const x of [5, 8, 11]) G.col(x, 6, 9, dark(c[0], 0.5)); G.set(4, 5, '#6f9a4a'); G.set(5, 4, '#6f9a4a'); },
    bowl() { for (let y = 8; y < 14; y++) { const w = y < 10 ? 7 : y < 12 ? 6 : 4; for (let x = -w; x < w; x++) G.set(8 + x, y, x < -3 ? '#e9f0f2' : x > 3 ? '#a9bcc8' : '#cfdde4'); } G.row(10, 2, 13, '#4f6f9c'); G.disc(7.5, 7.5, 6, 2, (x, y, i, j) => ((i * 5 + j * 3) % 6 < 2 ? b.l : a.m)); G.rect(4, 6, 2, 2, b.m); G.rect(9, 7, 2, 1, d.m); steam(); },
  };
  const C = {
    Quilt() { for (let y = 0; y < 12; y++) for (let x = 0; x < 14; x++) { const u = (x >> 1) + (y >> 1); G.set(1 + x, 2 + y, x === 0 || y === 0 || x === 13 || y === 11 ? '#f3ebda' : u % 3 === 0 ? a.m : u % 3 === 1 ? '#f0e6cf' : b.m); } },
    Candle() { for (const [x, h] of [[3, 7], [7, 10], [11, 6]]) { G.rect(x, 15 - h, 3, h, a.l); G.col(x + 2, 15 - h, 14, a.d); G.set(x + 1, 13 - h, '#ffb03a'); G.set(x + 1, 12 - h, '#ffe27a'); G.set(x + 1, 14 - h, '#4a342b'); } G.set(4, 11, b.m); G.set(8, 9, b.m); },
    Soap() { G.rect(2, 7, 12, 7, a.l); G.row(7, 2, 13, '#fffaf0'); G.row(13, 2, 13, a.d); G.rect(5, 9, 6, 3, b.l); G.line(1, 4, 14, 4, '#b23f4a'); G.rect(6, 3, 4, 3, '#b23f4a'); },
    Doll() { G.ball(8, 5, 3, 3, '#ecd0ae'); G.rect(5, 1, 6, 2, '#7b4b2c'); for (let y = 8; y < 15; y++) { const w = 2 + ((y - 8) >> 1); G.row(y, 8 - w, 7 + w, (x) => ((x + y) % 3 ? a.m : a.l)); } G.rect(3, 9, 2, 3, b.m); G.rect(11, 9, 2, 3, b.m); G.set(7, 5, '#2a2024'); G.set(9, 5, '#2a2024'); },
    Wear() { G.rect(4, 3, 8, 10, a.m); G.rect(2, 4, 3, 7, a.l); G.rect(11, 4, 3, 7, a.d); for (let y = 4; y < 13; y += 2) G.row(y, 4, 11, b.m); G.rect(6, 3, 4, 2, '#f3ebda'); G.row(13, 4, 11, b.d); },
    Wreath() { for (let i = 0; i < 16; i++) { const q = i * 0.393; G.ball(8 + Math.cos(q) * 5, 8 + Math.sin(q) * 5, 1.7, 1.7, i % 4 === 0 ? c[0] : i % 4 === 2 ? c[1] || '#d8707c' : '#6f9a4a'); } G.rect(6, 12, 4, 3, '#b23f4a'); },
    Brooch() { G.ball(8, 8, 5.4, 5, '#d8b04a'); G.ball(8, 8, 3.4, 3.2, c[0]); G.set(7, 6, '#ffffff'); for (let i = 0; i < 8; i++) { const q = i * 0.785; G.set(8 + Math.cos(q) * 5, 8 + Math.sin(q) * 4.6, '#fff0b0'); } },
    Bird() { const w = tone('#b98552'); G.ball(7, 8, 5, 3.6, '#b98552'); G.ball(12, 5, 2.4, 2.4, '#b98552'); G.line(3, 7, 0, 5, w.d, 2); G.set(13, 4, '#2a2024'); G.set(15, 5, '#7a5233'); G.line(5, 7, 9, 9, w.dd); G.rect(5, 13, 6, 2, w.d); G.col(8, 11, 13, w.d); G.set(7, 9, c[1] || w.l); },
    Box() { G.rect(2, 5, 12, 9, '#a5744a'); G.row(5, 2, 13, '#c4935e'); G.rect(3, 7, 10, 6, '#f3ebda'); G.ball(6, 10, 1.8, 1.8, c[0]); G.ball(10, 9, 1.8, 1.8, c[1] || '#6f9a4a'); G.rect(7, 4, 2, 2, '#d8b45a'); },
  };
  if (m.kind === 'craft') { const n = m.noun; (/Quilt|Blanket|Sampler/.test(n) ? C.Quilt : /Candle/.test(n) ? C.Candle : /Soap|Salve|Wax|Sachet/.test(n) ? C.Soap : /Doll/.test(n) ? C.Doll : /Shawl|Mittens|Scarf|Apron|Bonnet/.test(n) ? C.Wear : /Wreath|Posy/.test(n) ? C.Wreath : /Brooch|Hatpin|Fob/.test(n) ? C.Brooch : /Bird|Lamb|Horse|Spoon|Mould/.test(n) ? C.Bird : C.Box)(); } else S[m.vessel || 'bowl']();
  return G.outline();
}
