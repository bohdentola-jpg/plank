// Canvas-painted sign, poster, graffiti and decal atlas (8 x 8 cells).
import * as THREE from 'three';
import { lazyMats, patchWorld } from '../gfx/materials.js';
import { rng } from '../util.js';

const N = 8, S = 256;
export const cell = (i) => { const x = i % N, y = Math.floor(i / N), e = .004; return [(x + e) / N, 1 - (y + 1 - e) / N, (x + 1 - e) / N, 1 - (y + e) / N]; };
// index ranges
export const SHOPS = 24, POSTERS = 24, GRAFF = 40, MISC = 48;

function paint() {
  const c = document.createElement('canvas'); c.width = c.height = N * S; const g = c.getContext('2d'); const r = rng(5);
  const at = (i, fn) => { g.save(); g.translate((i % N) * S, Math.floor(i / N) * S); g.beginPath(); g.rect(0, 0, S, S); g.clip(); fn(); g.restore(); };
  const fit = (t, x, y, w, px, font, weight = 700) => { let s = px; do { g.font = `${weight} ${s}px ${font}`; s -= 2; } while (g.measureText(t).width > w && s > 8); g.fillText(t, x, y); };
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const shops = [['HALCYON', 'BAKERY'], ['NOVA', 'CINEMA'], ['BLUE FIN', 'SEAFOOD'], ['ORO', 'JEWELERS'], ['CAFÉ', 'MIRADOR'], ['KESTREL', 'BOOKS'], ['PHARMACY', '24 H'], ['TIDE', 'RECORDS'], ['LUMEN', 'ELECTRONICS'], ['GRAND', 'HOTEL'], ['MARLOWE', 'TAILORS'], ['NOODLE', 'HOUSE'], ['PORT', 'BANK'], ['THE ANCHOR', 'BAR'], ['FLORA', 'FLOWERS'], ['CYCLE', 'WORKS'], ['METRO', 'LINE 2'], ['ARCADE', 'STARLIGHT'], ['VEGA', 'GROCERY'], ['ATLAS', 'TRAVEL'], ['CLINIC', 'ST. ELMO'], ['PIZZA', 'NAPOLI'], ['LAUNDRY', 'SUDS'], ['OPTIC', 'IRIS']];
  const pal = [['#12313f', '#f3e3bd'], ['#5a1420', '#ffd9a8'], ['#103b57', '#dff3ff'], ['#1d1a16', '#e9b44c'], ['#264a34', '#f4ead0'], ['#3a2a1c', '#f0dcc0'], ['#0c5b46', '#ffffff'], ['#2a1a4a', '#ff9bd0'], ['#101820', '#5fe0ff'], ['#24140c', '#ffcf80'], ['#e9dfcc', '#24201c'], ['#8a1f14', '#ffe08a']];
  shops.forEach((t, i) => at(i, () => { const p = pal[i % pal.length]; g.fillStyle = p[0]; g.fillRect(0, 0, S, S); g.fillStyle = p[1]; g.globalAlpha = .9; g.fillRect(8, 70, S - 16, 3); g.fillRect(8, 183, S - 16, 3); g.globalAlpha = 1; fit(t[0], S / 2, 112, S - 36, 62, i % 3 ? 'Georgia,serif' : 'Arial Narrow,Arial,sans-serif', 700); fit(t[1], S / 2, 158, S - 60, 30, 'Arial,sans-serif', 400); }));
  const bills = [['STAND', 'WITH', 'HALCYON'], ['CURFEW', '21:00', 'CINDER COMPANY'], ['MISSING', '?', 'CALL HOME'], ['VOSS', 'LIED', 'TO YOU'], ['JAZZ', 'NIGHT', 'FRIDAY 9PM'], ['REPORT', 'RESISTANCE', 'REWARD PAID'], ['HARBOR', 'FESTIVAL', 'SUMMER'], ['KEEP', 'THE LIGHTS', 'ON'], ['WANTED', 'EMBER', 'SQUAD'], ['VOTE', 'ALMEIDA', 'MAYOR'], ['VISIT', 'THE FALLS', 'VERDE BASIN'], ['WE ARE', 'STILL', 'HERE'], ['OBEY', 'ORDER', 'SECTOR 7'], ['CIRCO', 'LUNA', 'TONIGHT'], ['DRINK', 'SOLARA', 'ICE COLD'], ['THE CITY', 'BREATHES', 'TOGETHER']];
  bills.forEach((t, i) => at(POSTERS + i, () => { const h = [['#c4371f', '#f6e7cf'], ['#101214', '#d8d8d2'], ['#eee6d2', '#1a1a1a'], ['#efe2c8', '#a3261a'], ['#17304a', '#f1b44a'], ['#20262b', '#ff6a2a'], ['#1e7a8c', '#fff2cf'], ['#e8b13a', '#1d1a17']][i % 8]; g.fillStyle = h[0]; g.fillRect(0, 0, S, S); g.strokeStyle = h[1]; g.lineWidth = 4; g.strokeRect(12, 12, S - 24, S - 24); g.fillStyle = h[1]; g.globalAlpha = .28; g.beginPath(); g.arc(S / 2, S / 2, 78, 0, 7); g.fill(); g.globalAlpha = 1; fit(t[0], S / 2, 66, S - 50, 60, 'Impact,Arial Narrow,sans-serif'); fit(t[1], S / 2, 128, S - 40, 74, 'Impact,Arial Narrow,sans-serif'); fit(t[2], S / 2, 196, S - 50, 34, 'Arial Narrow,Arial,sans-serif'); for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(90,80,70,${r() * .25})`; g.fillRect(r() * S, r() * S, r() * 70, 1 + r() * 3); } }));
  const tags = ['EMBER', 'NO CINDER', 'RISE', 'FREE HALCYON', 'WE SEE YOU', '7TH ST', 'HOLD FAST', 'VOSS OUT'];
  tags.forEach((t, i) => at(GRAFF + i, () => { g.clearRect(0, 0, S, S); g.save(); g.translate(S / 2, S / 2); g.rotate(-.1 + r() * .16); const col = ['#ff7a2b', '#e8e4da', '#4fd0e0', '#f24a3d', '#ffd23f', '#7fe08a', '#f2f2f2', '#ff4f8b'][i]; g.lineJoin = 'round'; let s = 84; do { g.font = `italic 900 ${s}px "Comic Sans MS","Marker Felt",cursive`; s -= 2; } while (g.measureText(t).width > S - 30); g.strokeStyle = 'rgba(10,10,12,.8)'; g.lineWidth = 12; g.strokeText(t, 0, 0); g.fillStyle = col; g.fillText(t, 0, 0); for (let k = 0; k < 9; k++) { g.fillRect((r() - .5) * 180, 14, 2.5, 20 + r() * 60); } g.restore(); }));
  const misc = {
    0: () => { g.fillStyle = '#0d3f7a'; g.fillRect(0, 0, S, S); g.fillStyle = '#fff'; fit('M', S / 2, S / 2, 200, 210, 'Arial Black,Arial,sans-serif'); },
    1: () => { g.fillStyle = '#d8a418'; g.fillRect(0, 0, S, S); g.fillStyle = '#17150f'; for (let k = -4; k < 8; k++) { g.beginPath(); g.moveTo(k * 64, S); g.lineTo(k * 64 + 32, S); g.lineTo(k * 64 + 32 + S, 0); g.lineTo(k * 64 + S, 0); g.fill(); } },
    2: () => { g.fillStyle = '#0b4a2a'; g.fillRect(0, 0, S, S); g.fillStyle = '#eafff0'; fit('EXIT', S / 2, S / 2, 220, 110, 'Arial,sans-serif'); },
    3: () => { g.fillStyle = '#e9e5da'; g.fillRect(0, 0, S, S); g.fillStyle = '#b3261a'; g.beginPath(); g.moveTo(128, 30); g.lineTo(232, 210); g.lineTo(24, 210); g.fill(); g.fillStyle = '#fff'; fit('!', 128, 145, 100, 130, 'Arial Black,sans-serif'); },
    4: () => { g.fillStyle = '#1b3f2c'; g.fillRect(0, 0, S, S); g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(9, 9, S - 18, S - 18); g.fillStyle = '#fff'; fit('PORT HALCYON', 128, 90, 220, 44, 'Arial,sans-serif'); fit('SPIRE  4 km', 128, 165, 210, 38, 'Arial,sans-serif'); },
    5: () => { g.fillStyle = '#0a0c0e'; g.fillRect(0, 0, S, S); for (let k = 0; k < 22; k++) { g.fillStyle = ['#38d39f', '#59b4ff', '#d8e2ea'][k % 3]; g.globalAlpha = .4 + r() * .6; g.fillRect(16 + (k % 4) * 6, 18 + k * 10, 30 + r() * 170, 4); } g.globalAlpha = 1; },
    6: () => { g.fillStyle = '#08121c'; g.fillRect(0, 0, S, S); g.strokeStyle = '#4bb7ff'; g.lineWidth = 2; for (let k = 0; k < 9; k++) { g.strokeRect(20 + r() * 140, 20 + r() * 140, 20 + r() * 70, 20 + r() * 70); } g.fillStyle = '#ff5a36'; g.beginPath(); g.arc(150, 120, 9, 0, 7); g.fill(); },
    7: () => { g.clearRect(0, 0, S, S); g.strokeStyle = '#e06a2c'; g.fillStyle = '#e06a2c'; g.lineWidth = 12; g.beginPath(); g.arc(128, 128, 104, 0, 7); g.stroke(); g.beginPath(); g.moveTo(128, 40); g.quadraticCurveTo(208, 130, 152, 205); g.quadraticCurveTo(160, 160, 128, 140); g.quadraticCurveTo(96, 165, 104, 205); g.quadraticCurveTo(48, 130, 128, 40); g.fill(); },
    8: () => { g.fillStyle = '#7a1712'; g.fillRect(0, 0, S, S); g.fillStyle = '#101010'; g.beginPath(); g.moveTo(128, 28); g.lineTo(222, 128); g.lineTo(128, 228); g.lineTo(34, 128); g.fill(); g.fillStyle = '#ff7a2b'; g.beginPath(); g.moveTo(128, 64); g.lineTo(166, 128); g.lineTo(128, 192); g.lineTo(90, 128); g.fill(); },
    9: () => { g.fillStyle = '#f0ece0'; g.fillRect(0, 0, S, S); g.fillStyle = '#20303a'; for (let k = 0; k < 5; k++) for (let j = 0; j < 9; j++) g.fillRect(24 + k * 44, 26 + j * 24, 34 * (.4 + r() * .6), 6); },
    10: () => { g.fillStyle = '#c9c3b4'; g.fillRect(0, 0, S, S); g.fillStyle = '#5d7d6a'; g.fillRect(24, 24, 208, 208); g.fillStyle = '#c9a25a'; g.beginPath(); g.moveTo(24, 200); g.lineTo(100, 90); g.lineTo(150, 160); g.lineTo(190, 110); g.lineTo(232, 180); g.lineTo(232, 232); g.lineTo(24, 232); g.fill(); },
    11: () => { g.fillStyle = '#9b2f1f'; g.fillRect(0, 0, S, S); g.fillStyle = '#e8d6b0'; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(128, 20 + k * 38); g.lineTo(150, 40 + k * 38); g.lineTo(128, 60 + k * 38); g.lineTo(106, 40 + k * 38); g.fill(); } g.strokeStyle = '#1d2f45'; g.lineWidth = 14; g.strokeRect(14, 14, S - 28, S - 28); },
  };
  for (const k in misc) at(MISC + +k, misc[k]);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
let tex;
const get = () => (tex ||= paint());
lazyMats.signs = () => { const m = patchWorld(new THREE.MeshStandardMaterial({ map: get(), roughness: .6, metalness: 0, vertexColors: true, alphaTest: .4, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })); m.userData.tile = 1; return m; };
lazyMats.signsglow = () => { const m = patchWorld(new THREE.MeshStandardMaterial({ map: get(), emissiveMap: get(), emissive: 0xffffff, emissiveIntensity: 1.7, roughness: .4, vertexColors: true })); m.userData.tile = 1; return m; };
