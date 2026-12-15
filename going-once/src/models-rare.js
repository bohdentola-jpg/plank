// The rarer finds: aviation, nautical, science, film, wine, art, luxury,
// music and garage pieces. Real-world scale (m), base on y = 0.
import * as THREE from 'three';
import { mat, B, Bc, C, Cc, S, T, Cap, G, at, rod, RB, extrude, lathe, own } from './kit.js';
import { canvas, toTex, signTex, clockFace, stripesTex, artTex, coverTex, wood, fabric, shadeHex } from './tex.js';
import { RNG } from './util.js';

const gold = mat('#e0b64a', { rough: 0.25, metal: 1 });
const brass = mat('#c9a043', { rough: 0.32, metal: 0.92 });
const oldBrass = mat('#a8843a', { rough: 0.45, metal: 0.85 });
const silver = mat('#cfd3d8', { rough: 0.2, metal: 1 });
const steel = mat('#9aa0a6', { rough: 0.35, metal: 0.85 });
const chrome = mat('#d9dde2', { rough: 0.18, metal: 1 });
const black = mat('#1c1c1e', { rough: 0.5 });
const darkWood = mat('#4a2c1a', { rough: 0.55 });
const glassM = mat('#cfe3ea', { rough: 0.04, metal: 0.1, transparent: true, opacity: 0.35 });
const leather = mat('#5a3420', { rough: 0.6 });
const velvet = mat('#6a1424', { rough: 1 });

const texCache = new Map();
function tex(key, w, h, draw, opts) {
  if (!texCache.has(key)) {
    const c = canvas(w, h);
    draw(c.getContext('2d'), w, h);
    texCache.set(key, toTex(c, { wrap: false, ...opts }));
  }
  return texCache.get(key);
}

function flat(w, h, t, rough = 0.6, o = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat('#ffffff', { map: t, rough, ...o }));
  m.receiveShadow = true;
  return m;
}
// a plane lying face-up at height y
function top(w, h, t, y, rough = 0.6, o) {
  const m = flat(w, h, t, rough, o);
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  return m;
}

// ------------------------------------------------------------ textures
function compassTex() {
  return tex('compass', 128, 128, (x, W) => {
    x.fillStyle = '#efe4c8';
    x.fillRect(0, 0, W, W);
    x.strokeStyle = '#3a2a1a';
    x.lineWidth = 2;
    x.beginPath();
    x.arc(64, 64, 58, 0, 7);
    x.stroke();
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const r0 = i % 8 === 0 ? 44 : 52;
      x.beginPath();
      x.moveTo(64 + Math.cos(a) * r0, 64 + Math.sin(a) * r0);
      x.lineTo(64 + Math.cos(a) * 58, 64 + Math.sin(a) * 58);
      x.stroke();
    }
    const star = (len, w, col, rot) => {
      x.fillStyle = col;
      for (let i = 0; i < 4; i++) {
        const a = rot + (i * Math.PI) / 2;
        x.beginPath();
        x.moveTo(64, 64);
        x.lineTo(64 + Math.cos(a - w) * 12, 64 + Math.sin(a - w) * 12);
        x.lineTo(64 + Math.cos(a) * len, 64 + Math.sin(a) * len);
        x.lineTo(64 + Math.cos(a + w) * 12, 64 + Math.sin(a + w) * 12);
        x.fill();
      }
    };
    star(34, 0.5, '#7a6a52', Math.PI / 4);
    star(46, 0.45, '#2a1f18', -Math.PI / 2);
    x.fillStyle = '#a8231c';
    x.beginPath();
    x.moveTo(64, 18);
    x.lineTo(70, 64);
    x.lineTo(58, 64);
    x.fill();
    x.fillStyle = '#2a1f18';
    x.font = 'bold 14px Georgia, serif';
    x.textAlign = 'center';
    x.fillText('N', 64, 14);
  });
}

const FILMS = ['NIGHT HARBOR', 'THE LONG HAUL', 'MOONLIGHT EXPRESS', 'ATOMIC SUMMER', 'GOLD COAST', 'THE LAST LOT', 'STARLINER', 'DUST & THUNDER'];
function moviePosterTex(seed) {
  return tex('mp' + seed, 192, 288, (x, W, H) => {
    const r = new RNG(seed);
    const pal = r.pick([['#1b1f3a', '#f2b33d', '#e8e2d0'], ['#3a0f14', '#f5d76e', '#f4ead8'], ['#0f2f2a', '#ef6a1f', '#f2ecd8'], ['#241433', '#ff6f91', '#ffe9c2'], ['#202020', '#d9b44a', '#f0ece0']]);
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, pal[0]);
    g.addColorStop(1, shadeHex(pal[0], 0.25));
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    // a big shape: sun, moon or searchlight
    x.fillStyle = pal[1];
    x.globalAlpha = 0.9;
    x.beginPath();
    x.arc(W * r.range(0.3, 0.7), H * 0.36, r.range(40, 64), 0, 7);
    x.fill();
    x.globalAlpha = 1;
    // two figures in silhouette
    x.fillStyle = '#0c0c0e';
    for (const [cx, s] of [[W * 0.38, 1], [W * 0.62, 0.86]]) {
      x.beginPath();
      x.arc(cx, H * 0.5, 13 * s, 0, 7);
      x.fill();
      x.beginPath();
      x.moveTo(cx - 24 * s, H * 0.86);
      x.lineTo(cx - 16 * s, H * 0.55);
      x.lineTo(cx + 16 * s, H * 0.55);
      x.lineTo(cx + 24 * s, H * 0.86);
      x.fill();
    }
    x.fillRect(0, H * 0.84, W, H * 0.16);
    x.fillStyle = pal[2];
    x.textAlign = 'center';
    const title = r.pick(FILMS);
    x.font = 'bold 30px Impact, "Arial Black", sans-serif';
    const words = title.split(' ');
    const mid = Math.ceil(words.length / 2);
    x.fillText(words.slice(0, mid).join(' '), W / 2, 44);
    if (words.length > 1) x.fillText(words.slice(mid).join(' '), W / 2, 76);
    x.font = '9px "Courier Prime", monospace';
    x.fillText('IN GLORIOUS TECHNICOLOR', W / 2, H - 26);
    x.fillText('A KESTREL PICTURES RELEASE', W / 2, H - 12);
  });
}

function wineLabelTex(seed, kind = 'wine') {
  return tex('wl' + kind + seed, 128, 96, (x, W, H) => {
    const r = new RNG(seed);
    x.fillStyle = kind === 'whiskey' ? '#e9d9b0' : '#f3ecda';
    x.fillRect(0, 0, W, H);
    x.strokeStyle = kind === 'whiskey' ? '#7a1f14' : '#8a6a2a';
    x.lineWidth = 3;
    x.strokeRect(5, 5, W - 10, H - 10);
    x.fillStyle = '#2a1a12';
    x.textAlign = 'center';
    if (kind === 'whiskey') {
      x.font = 'bold 18px Georgia, serif';
      x.fillText(r.pick(['OLD HICKORY', 'COPPER RUN', 'LONG RIFLE']), W / 2, 36);
      x.font = '11px Georgia, serif';
      x.fillText('STRAIGHT BOURBON', W / 2, 56);
      x.fillText('BOTTLED IN BOND', W / 2, 72);
    } else {
      x.font = 'italic 15px Georgia, serif';
      x.fillText('Château', W / 2, 30);
      x.font = 'bold 17px Georgia, serif';
      x.fillText(r.pick(['Belcourt', 'Marvaux', 'Lisandre', 'Haut-Riel']), W / 2, 52);
      x.font = '12px Georgia, serif';
      x.fillText(String(r.int(1955, 1990)), W / 2, 74);
    }
  });
}

function glassTex(seed) {
  return tex('sg' + seed, 256, 256, (x, W, H) => {
    const r = new RNG(seed);
    const cols = ['#c0392b', '#e8b33d', '#2e6fa8', '#3f8a4a', '#8e44ad', '#e67e22', '#d8c89a', '#4aa3a3'];
    // a simple stained-glass grid with diagonals and a central medallion
    const n = 6;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      x.fillStyle = r.pick(cols);
      x.fillRect((i * W) / n, (j * H) / n, W / n, H / n);
    }
    x.fillStyle = r.pick(cols);
    x.beginPath();
    x.arc(W / 2, H / 2, W * 0.28, 0, 7);
    x.fill();
    x.fillStyle = r.pick(cols);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      x.beginPath();
      x.ellipse(W / 2 + Math.cos(a) * W * 0.15, H / 2 + Math.sin(a) * W * 0.15, W * 0.07, W * 0.035, a, 0, 7);
      x.fill();
    }
    x.strokeStyle = '#1a1a1a';
    x.lineWidth = 5;
    for (let i = 0; i <= n; i++) {
      x.beginPath();
      x.moveTo((i * W) / n, 0);
      x.lineTo((i * W) / n, H);
      x.moveTo(0, (i * H) / n);
      x.lineTo(W, (i * H) / n);
      x.stroke();
    }
    x.beginPath();
    x.arc(W / 2, H / 2, W * 0.28, 0, 7);
    x.stroke();
    // light variation
    for (let k = 0; k < 200; k++) {
      x.fillStyle = `rgba(255,255,255,${r.range(0, 0.08)})`;
      x.fillRect(r.range(0, W), r.range(0, H), r.range(4, 20), r.range(4, 20));
    }
  });
}

function iconTex() {
  return tex('icon', 128, 160, (x, W, H) => {
    const g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#f0cf6a');
    g.addColorStop(0.5, '#c9962e');
    g.addColorStop(1, '#e8c25a');
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(255,240,190,0.7)';
    x.beginPath();
    x.arc(W / 2, 50, 30, 0, 7);
    x.fill();
    x.fillStyle = '#d9b08a';
    x.beginPath();
    x.ellipse(W / 2, 52, 14, 17, 0, 0, 7);
    x.fill();
    x.fillStyle = '#7a1a1a';
    x.beginPath();
    x.moveTo(W / 2 - 16, 64);
    x.quadraticCurveTo(W / 2, 58, W / 2 + 16, 64);
    x.lineTo(W / 2 + 34, H - 14);
    x.lineTo(W / 2 - 34, H - 14);
    x.fill();
    x.fillStyle = '#1f3a7a';
    x.beginPath();
    x.moveTo(W / 2 - 10, 70);
    x.lineTo(W / 2 + 10, 70);
    x.lineTo(W / 2 + 18, H - 14);
    x.lineTo(W / 2 - 18, H - 14);
    x.fill();
    x.strokeStyle = '#7a5a1a';
    x.lineWidth = 4;
    x.strokeRect(4, 4, W - 8, H - 8);
  });
}

function patchTex() {
  return tex('patch', 128, 128, (x, W) => {
    x.fillStyle = '#1b2a5a';
    x.beginPath();
    x.arc(64, 64, 62, 0, 7);
    x.fill();
    x.strokeStyle = '#e8c25a';
    x.lineWidth = 7;
    x.beginPath();
    x.arc(64, 64, 57, 0, 7);
    x.stroke();
    x.fillStyle = '#d8d8d0';
    x.beginPath();
    x.arc(78, 72, 22, 0, 7);
    x.fill();
    x.fillStyle = '#1b2a5a';
    x.beginPath();
    x.arc(86, 66, 20, 0, 7);
    x.fill();
    x.fillStyle = '#ffffff';
    for (let i = 0; i < 9; i++) x.fillRect(20 + ((i * 37) % 70), 26 + ((i * 53) % 60), 3, 3);
    x.fillStyle = '#e8c25a';
    x.font = 'bold 15px Impact, sans-serif';
    x.textAlign = 'center';
    x.fillText('LUNA VII', 52, 108);
  });
}

function ticketTex(seed) {
  return tex('tk' + seed, 192, 80, (x, W, H) => {
    const r = new RNG(seed);
    x.fillStyle = r.pick(['#f2d7a0', '#cfe2d0', '#f0c4c4']);
    x.fillRect(0, 0, W, H);
    x.fillStyle = '#2a1a12';
    x.font = 'bold 16px Impact, sans-serif';
    x.fillText('ADMIT ONE', 12, 24);
    x.font = '11px "Courier Prime", monospace';
    x.fillText(`GAME ${r.int(1, 7)} · SEC ${r.int(100, 340)}`, 12, 44);
    x.fillText(`ROW ${String.fromCharCode(65 + r.int(0, 20))} SEAT ${r.int(1, 24)}`, 12, 60);
    x.fillText(`$${r.int(2, 9)}.50`, W - 50, 24);
    x.setLineDash([3, 3]);
    x.beginPath();
    x.moveTo(W - 60, 0);
    x.lineTo(W - 60, H);
    x.stroke();
  });
}

function gradeLabelTex(grade) {
  return tex('gl' + grade, 192, 48, (x, W, H) => {
    x.fillStyle = '#b8231c';
    x.fillRect(0, 0, W, H);
    x.fillStyle = '#ffffff';
    x.font = 'bold 14px "Courier Prime", monospace';
    x.fillText('KESTREL GRADING', 10, 20);
    x.font = 'bold 22px Impact, sans-serif';
    x.fillText(grade, W - 52, 32);
    x.font = '10px "Courier Prime", monospace';
    x.fillText('SEALED · NM+', 10, 38);
  });
}

function sequinTex(color) {
  return tex('seq' + color, 128, 128, (x, W) => {
    x.fillStyle = color;
    x.fillRect(0, 0, W, W);
    const r = new RNG(9);
    for (let i = 0; i < 900; i++) {
      x.fillStyle = r.chance(0.5) ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.25)';
      x.beginPath();
      x.arc(r.range(0, W), r.range(0, W), r.range(1, 2.4), 0, 7);
      x.fill();
    }
  }, { wrap: true });
}

// lumpy rock geometry (shared by the doorstop / nugget)
function lump(seed, r, sq = [1.25, 0.8, 1]) {
  const geo = new THREE.IcosahedronGeometry(r, 3);
  const pos = geo.attributes.position;
  const rr = new RNG(seed);
  const ph = [rr.range(0, 6), rr.range(0, 6), rr.range(0, 6)];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const k = 1 + Math.sin(x * 31 + ph[0]) * 0.07 + Math.sin(y * 27 + z * 19 + ph[1]) * 0.08 + Math.cos(z * 35 + ph[2]) * 0.06;
    pos.setXYZ(i, x * k * sq[0], y * k * sq[1], z * k * sq[2]);
  }
  geo.computeVertexNormals();
  return own(geo);
}

export const RARE = {};

// ------------------------------------------------------------ aviation
RARE.flightjacket = (p, rng) => {
  const lm = mat(p.c || '#5a3420', { rough: 0.62 });
  const body = RB(0.42, 0.06, 0.34, 0.03, lm);
  const fur = mat('#e6dac2', { rough: 1 });
  const collar = at(T(0.1, 0.03, fur, 0, 0, 0, Math.PI * 1.2, 8, 18), 0, 0.07, -0.11, Math.PI / 2, 0, Math.PI * 0.9);
  const g = G(body, collar, B(0.12, 0.025, 0.3, lm, -0.13, 0.06, 0.01), B(0.12, 0.025, 0.3, lm, 0.13, 0.06, 0.01));
  const patch = top(0.07, 0.07, patchTex(), 0.087, 0.8);
  patch.position.x = 0.13;
  patch.position.z = -0.03;
  g.add(patch, rod([0, 0.062, -0.08], [0, 0.062, 0.15], 0.004, brass));
  return g;
};

RARE.propeller = (p) => {
  const wm = mat('#ffffff', { map: wood('#8a5a34', { planks: 8, vertical: true, key: 'prop' }), rough: 0.35 });
  const blade = (dir) => {
    const b = extrude([[-0.07, 0], [0.07, 0], [0.09, 0.3], [0.075, 0.68], [0.03, 0.8], [-0.03, 0.8], [-0.075, 0.68], [-0.09, 0.3]], 0.045, wm, 0.006);
    b.position.y = 0.86;
    b.rotation.z = dir > 0 ? 0 : Math.PI;
    return b;
  };
  const g = G(blade(1), blade(-1), at(Cc(0.1, 0.1, 0.09, brass, 0, 0, 0, 20), 0, 0.86, 0, Math.PI / 2, 0, 0), at(Cc(0.05, 0.05, 0.11, darkWood, 0, 0, 0, 16), 0, 0.86, 0, Math.PI / 2, 0, 0));
  // brass leading-edge tips
  g.add(B(0.065, 0.08, 0.05, brass, 0, 1.58, 0), B(0.065, 0.08, 0.05, brass, 0, 0.06, 0));
  return g;
};

RARE.gauge = (p) => {
  const g = G(Cc(0.06, 0.06, 0.05, black, 0, 0.025, 0, 24), Cc(0.064, 0.064, 0.012, p.brass ? brass : chrome, 0, 0.05, 0, 24));
  g.add(top(0.1, 0.1, clockFace(), 0.057, 0.3), at(Cc(0.052, 0.052, 0.004, glassM, 0, 0, 0, 24), 0, 0.058, 0));
  return g;
};

RARE.goggles = () => {
  const strap = leather;
  const g = G();
  for (const sx of [-1, 1]) {
    g.add(at(Cc(0.032, 0.034, 0.03, oldBrass, 0, 0, 0, 18), sx * 0.04, 0.035, 0, Math.PI / 2, 0, 0));
    g.add(at(Cc(0.026, 0.026, 0.032, mat('#4a5a3a', { rough: 0.05, metal: 0.3, transparent: true, opacity: 0.75 }), 0, 0, 0, 18), sx * 0.04, 0.035, 0.002, Math.PI / 2, 0, 0));
  }
  const band = at(T(0.1, 0.008, strap, 0, 0, 0, Math.PI * 1.3, 6, 20), 0, 0.035, -0.06, 0, 0, 0);
  band.rotation.set(Math.PI / 2, 0, Math.PI * 0.85);
  g.add(band, B(0.03, 0.012, 0.012, strap, 0, 0.03, 0.005));
  return g;
};

RARE.modelplane = (p, rng) => {
  const c = p.c || rng.pick(['#d0d4d8', '#c0392b', '#1f4a7a', '#e8e2d0']);
  const body = mat(c, { rough: 0.3, metal: c === '#d0d4d8' ? 0.8 : 0.2 });
  const stripe = mat(p.c2 || '#c0392b', { rough: 0.4 });
  const fus = at(Cap(0.025, 0.3, body), 0, 0.16, 0, 0, 0, Math.PI / 2);
  const g = G(fus, B(0.07, 0.008, 0.38, body, 0.02, 0.152, 0), B(0.04, 0.006, 0.13, body, -0.15, 0.17, 0), B(0.05, 0.06, 0.006, stripe, -0.155, 0.17, 0), B(0.3, 0.012, 0.012, stripe, 0, 0.165, 0.021), B(0.3, 0.012, 0.012, stripe, 0, 0.165, -0.021));
  g.add(at(Cc(0.004, 0.004, 0.08, black, 0, 0, 0, 6), 0.19, 0.16, 0, 0, 0, 0), rod([0, 0, 0], [0, 0.14, 0], 0.005, chrome), Cc(0.05, 0.06, 0.012, darkWood, 0, 0.006, 0, 20));
  return g;
};

RARE.radialengine = () => {
  const g = G();
  const stand = G(B(0.8, 0.06, 0.5, darkWood, 0, 0, 0), B(0.08, 0.4, 0.08, darkWood, -0.3, 0.06, 0), B(0.08, 0.4, 0.08, darkWood, 0.3, 0.06, 0), B(0.7, 0.06, 0.12, darkWood, 0, 0.42, 0));
  g.add(stand);
  const hub = G(at(Cc(0.16, 0.16, 0.22, steel, 0, 0, 0, 24), 0, 0, 0, Math.PI / 2, 0, 0), at(Cc(0.09, 0.12, 0.12, mat('#3a3a3a', { metal: 0.6, rough: 0.4 }), 0, 0, 0, 20), 0, 0, 0.16, Math.PI / 2, 0, 0));
  const fin = mat('#5a5e62', { metal: 0.7, rough: 0.45 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const cyl = G();
    for (let k = 0; k < 6; k++) cyl.add(Cc(0.075 - k * 0.002, 0.075 - k * 0.002, 0.012, fin, 0, 0.17 + k * 0.03, 0, 14));
    cyl.add(Cc(0.05, 0.05, 0.05, steel, 0, 0.36, 0, 12), rod([0.02, 0.3, 0.05], [0.02, 0.1, 0.12], 0.008, mat('#b8742a', { metal: 0.8, rough: 0.3 })));
    cyl.rotation.z = a;
    hub.add(cyl);
  }
  hub.position.y = 0.88;
  g.add(hub);
  return g;
};

RARE.galleycart = (p) => {
  const al = mat('#c8ccd0', { rough: 0.3, metal: 0.8 });
  const g = G(B(0.32, 0.95, 0.78, al, 0, 0.06, 0), B(0.33, 0.06, 0.79, mat(p.c || '#a8231c', { rough: 0.5 }), 0, 0.7, 0));
  for (const z of [-0.33, 0.33]) for (const x of [-0.11, 0.11]) g.add(at(Cc(0.03, 0.03, 0.025, black, 0, 0, 0, 12), x, 0.03, z, 0, 0, Math.PI / 2));
  g.add(rod([0.17, 0.9, -0.2], [0.17, 0.9, 0.2], 0.012, chrome), B(0.01, 0.05, 0.12, chrome, 0.165, 0.5, 0));
  return g;
};

// ------------------------------------------------------------ nautical
RARE.shipwheel = () => {
  const wm = mat('#ffffff', { map: wood('#6b3e22', { planks: 4, key: 'wheel' }), rough: 0.45 });
  const g = G();
  const rim = at(T(0.34, 0.03, wm, 0, 0, 0, Math.PI * 2, 8, 36), 0, 0.62, 0);
  g.add(rim, at(Cc(0.08, 0.08, 0.09, brass, 0, 0, 0, 20), 0, 0.62, 0, Math.PI / 2, 0, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    g.add(rod([c * 0.07, 0.62 + s * 0.07, 0], [c * 0.5, 0.62 + s * 0.5, 0], 0.022, wm));
    g.add(at(Cc(0.03, 0.02, 0.06, wm, 0, 0, 0, 10), c * 0.53, 0.62 + s * 0.53, 0, 0, 0, a - Math.PI / 2));
  }
  g.position.y = 0;
  return g;
};

RARE.compass = () => {
  const box = G(B(0.17, 0.06, 0.17, darkWood), at(Cc(0.07, 0.072, 0.02, brass, 0, 0, 0, 24), 0, 0.068, 0));
  box.add(top(0.13, 0.13, compassTex(), 0.0785, 0.5), at(Cc(0.066, 0.066, 0.006, glassM, 0, 0, 0, 24), 0, 0.082, 0));
  return box;
};

RARE.sextant = () => {
  const g = G();
  const arc = at(T(0.16, 0.008, brass, 0, 0, 0, Math.PI / 3, 6, 18), 0, 0.02, 0, 0, 0, Math.PI * 1.33);
  arc.position.set(0, 0.2, 0);
  g.add(arc, rod([0, 0.2, 0], [-0.08, 0.06, 0], 0.006, brass), rod([0, 0.2, 0], [0.08, 0.06, 0], 0.006, brass), rod([0, 0.2, 0], [0.02, 0.05, 0], 0.006, oldBrass));
  g.add(at(Cc(0.014, 0.014, 0.12, black, 0, 0, 0, 12), 0, 0.15, 0.03, 0, 0, Math.PI / 2), B(0.03, 0.03, 0.004, chrome, 0, 0.21, 0.01), B(0.02, 0.06, 0.02, darkWood, 0.05, 0.12, -0.03));
  g.add(rod([-0.08, 0.06, 0], [-0.08, 0, 0], 0.005, brass), rod([0.08, 0.06, 0], [0.08, 0, 0], 0.005, brass));
  return g;
};

RARE.shipbottle = () => {
  // bottle lies along x on a little cradle, ship inside, cork at the left
  const bottle = lathe([[0, 0], [0.045, 0], [0.05, 0.02], [0.05, 0.2], [0.03, 0.24], [0.015, 0.27], [0.015, 0.3], [0, 0.3]], glassM, 18);
  bottle.castShadow = false;
  bottle.rotation.z = Math.PI / 2;
  bottle.position.set(0.15, 0.07, 0);
  const sail = mat('#f2ece0', { rough: 1 });
  const ship = G(B(0.15, 0.018, 0.032, mat('#5a2a1a'), 0, 0, 0), B(0.16, 0.006, 0.07, mat('#2e5c8a', { rough: 0.3 }), 0, -0.006, 0));
  for (const [x, h] of [[-0.04, 0.06], [0.01, 0.075], [0.05, 0.055]]) ship.add(rod([x, 0.018, 0], [x, 0.018 + h, 0], 0.002, darkWood), B(0.035, h * 0.7, 0.002, sail, x, 0.024, 0));
  ship.position.set(0.01, 0.035, 0);
  const g = G(bottle, ship, B(0.05, 0.03, 0.09, darkWood, -0.07, 0, 0), B(0.05, 0.03, 0.09, darkWood, 0.08, 0, 0), at(Cc(0.016, 0.016, 0.02, mat('#a8743a'), 0, 0, 0, 10), -0.16, 0.07, 0, 0, 0, Math.PI / 2));
  return g;
};

RARE.divinghelmet = () => {
  const cu = mat('#c27a3a', { rough: 0.38, metal: 0.9 });
  const g = G(lathe([[0, 0.26], [0.13, 0.25], [0.2, 0.2], [0.22, 0.1], [0.2, 0.02], [0.17, 0]], cu, 26));
  g.add(lathe([[0.15, 0], [0.26, 0.0], [0.28, -0.08], [0.26, -0.1], [0.14, -0.06]], cu, 26));
  g.children.forEach((c) => (c.position.y = 0.12));
  const up = new THREE.Vector3(0, 1, 0);
  for (const a of [0, Math.PI / 2, -Math.PI / 2]) {
    const dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    const ring = Cc(0.075, 0.075, 0.03, brass, Math.sin(a) * 0.205, 0.24, Math.cos(a) * 0.205, 20);
    ring.quaternion.setFromUnitVectors(up, dir);
    const glass = Cc(0.058, 0.058, 0.032, mat('#2a3a3a', { rough: 0.05, metal: 0.5 }), Math.sin(a) * 0.21, 0.24, Math.cos(a) * 0.21, 18);
    glass.quaternion.copy(ring.quaternion);
    g.add(ring, glass);
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    g.add(S(0.012, brass, Math.cos(a) * 0.255, 0.08, Math.sin(a) * 0.255, 8, 6));
  }
  return g;
};

RARE.telescope = () => {
  const g = G(at(Cc(0.035, 0.035, 0.24, mat('#3a2418', { rough: 0.7 }), 0, 0, 0, 18), -0.12, 0.04, 0, 0, 0, Math.PI / 2), at(Cc(0.03, 0.03, 0.18, brass, 0, 0, 0, 18), 0.07, 0.04, 0, 0, 0, Math.PI / 2), at(Cc(0.024, 0.024, 0.14, brass, 0, 0, 0, 18), 0.22, 0.04, 0, 0, 0, Math.PI / 2));
  g.add(at(Cc(0.04, 0.04, 0.02, brass, 0, 0, 0, 18), -0.25, 0.04, 0, 0, 0, Math.PI / 2), at(Cc(0.034, 0.034, 0.02, brass, 0, 0, 0, 18), 0.0, 0.04, 0, 0, 0, Math.PI / 2));
  return g;
};

// ------------------------------------------------------------ science
RARE.microscope = () => {
  const g = G(B(0.12, 0.02, 0.16, black), rod([0, 0.02, -0.04], [0, 0.14, -0.05], 0.012, brass), B(0.09, 0.008, 0.08, black, 0, 0.1, 0.01));
  const tube = at(Cc(0.018, 0.018, 0.16, brass, 0, 0, 0, 16), 0, 0.2, 0.0, -0.35, 0, 0);
  g.add(tube, at(Cc(0.012, 0.01, 0.03, chrome, 0, 0, 0, 12), 0, 0.11, 0.03), at(Cc(0.022, 0.022, 0.02, black, 0, 0, 0, 14), 0, 0.29, -0.03, -0.35, 0, 0));
  g.add(at(T(0.025, 0.004, brass, 0, 0, 0), 0, 0.05, 0.02, 0.6, 0, 0));
  return g;
};

RARE.orrery = (p, rng) => {
  const g = G(Cc(0.14, 0.15, 0.04, darkWood, 0, 0.02, 0, 28), rod([0, 0.04, 0], [0, 0.22, 0], 0.008, brass), S(0.04, mat('#f4c84a', { emissive: '#b87a10', ei: 0.5, metal: 0.6, rough: 0.3 }), 0, 0.24, 0));
  const cols = ['#8a8a8a', '#d8b47a', '#3a7ab8', '#b84a2a', '#c9a06a', '#d8c08a'];
  for (let i = 0; i < 6; i++) {
    const r = 0.06 + i * 0.022, a = rng.range(0, 6.28), y = 0.1 + i * 0.016;
    g.add(rod([0, y, 0], [Math.cos(a) * r, y, Math.sin(a) * r], 0.002, brass), rod([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(a) * r, y + 0.03, Math.sin(a) * r], 0.002, brass));
    g.add(S(0.008 + (i === 4 ? 0.006 : 0), mat(cols[i], { rough: 0.4 }), Math.cos(a) * r, y + 0.04, Math.sin(a) * r, 10, 8));
    if (i === 4) g.add(at(T(0.02, 0.002, brass, 0, 0, 0, Math.PI * 2, 4, 20), Math.cos(a) * r, y + 0.04, Math.sin(a) * r, 1.3, 0, 0));
  }
  return g;
};

RARE.trilobite = () => {
  const stone = mat('#8a8070', { rough: 0.95 });
  const fos = mat('#4a4036', { rough: 0.5 });
  const g = G(RB(0.16, 0.03, 0.12, 0.02, stone));
  const body = S(0.04, fos, 0, 0.03, 0, 16, 10);
  body.scale.set(0.9, 0.25, 1.4);
  g.add(body);
  for (let i = 0; i < 8; i++) {
    const r = B(0.065 - i * 0.004, 0.006, 0.005, fos, 0, 0.033, -0.035 + i * 0.01);
    g.add(r);
  }
  const head = S(0.03, fos, 0, 0.03, -0.045, 14, 8);
  head.scale.set(1.3, 0.3, 0.7);
  g.add(head);
  return g;
};

RARE.geode = (p, rng) => {
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.09, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#7a7064', { rough: 1, side: THREE.DoubleSide }));
  shell.rotation.x = Math.PI;
  shell.position.y = 0.09;
  shell.scale.set(1.1, 1, 1);
  const am = mat(p.c || '#7a3aa8', { rough: 0.12, metal: 0.2, flat: true });
  const rim = new THREE.Mesh(new THREE.RingGeometry(0.072, 0.099, 28), mat('#d8d0c4', { rough: 0.9, side: THREE.DoubleSide }));
  own(rim.geometry);
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.0905;
  rim.scale.set(1.1, 1, 1);
  const inner = new THREE.Mesh(new THREE.SphereGeometry(0.074, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(shadeHex(p.c || '#7a3aa8', -0.35), { rough: 0.3, side: THREE.BackSide }));
  own(inner.geometry);
  inner.position.y = 0.09;
  inner.scale.set(1.1, 1, 1);
  const g = G(shell, rim, inner);
  for (let i = 0; i < 40; i++) {
    const a = rng.range(0, 6.28), r = Math.sqrt(rng.next()) * 0.066;
    const y = 0.09 - Math.sqrt(Math.max(0, 0.07 * 0.07 - r * r)) + 0.004;
    const cr = new THREE.Mesh(new THREE.ConeGeometry(0.007, rng.range(0.016, 0.03), 5), am);
    cr.position.set(Math.cos(a) * r * 1.1, y + 0.008, Math.sin(a) * r);
    cr.rotation.set(-Math.sin(a) * r * 8, 0, Math.cos(a) * r * 8);
    g.add(cr);
  }
  return g;
};

RARE.patch = () => G(Cc(0.06, 0.06, 0.006, mat('#ffffff', { map: patchTex(), rough: 0.95 }), 0, 0.003, 0, 28), top(0.12, 0.12, patchTex(), 0.0065, 0.95, { transparent: true, alphaTest: 0.5 }));

// ------------------------------------------------------------ film
// a coil of rope: stacked loops and a loose end
RARE.rope = () => {
  const m = mat('#c9b07a', { rough: 0.95 });
  const g = G();
  for (let i = 0; i < 4; i++) g.add(at(T(0.13 - i * 0.004, 0.018, m, 0, 0, 0, Math.PI * 2, 8, 28), (i % 2) * 0.006, 0.018 + i * 0.03, 0, Math.PI / 2, 0, 0));
  g.add(rod([0.12, 0.02, 0.02], [0.26, 0.018, 0.1], 0.016, m));
  return g;
};

RARE.filmcans = (p, rng) => {
  const g = G();
  const n = p.n || rng.int(3, 5);
  for (let i = 0; i < n; i++) {
    const can = G(Cc(0.18, 0.18, 0.03, mat(rng.pick(['#8a8e92', '#6a6e72', '#9a8a6a']), { rough: 0.4, metal: 0.8 }), 0, 0.015, 0, 28), Cc(0.17, 0.17, 0.032, mat('#5a5e62', { rough: 0.5, metal: 0.7 }), 0, 0.015, 0, 28));
    const lbl = top(0.12, 0.035, signTex('REEL ' + (i + 1), { bg: '#e8e0c8', fg: '#1b1a17', font: '"Permanent Marker", cursive', w: 192, h: 56, size: 30 }), 0.0325, 0.9);
    can.add(lbl);
    can.position.set(rng.range(-0.01, 0.01), i * 0.032, rng.range(-0.01, 0.01));
    can.rotation.y = rng.range(0, 1);
    g.add(can);
  }
  return g;
};

RARE.movieposter = (p) => {
  const w = 0.68, h = 1.02;
  const fr = mat(p.fancy ? '#c9a043' : '#1d1d1d', { rough: 0.4, metal: p.fancy ? 0.8 : 0.1 });
  const art = flat(w - 0.06, h - 0.06, moviePosterTex(p.seed || 3), 0.7);
  art.position.set(0, h / 2 + 0.02, 0.02);
  const g = G(art, B(w, 0.03, 0.03, fr, 0, 0.02, 0), B(w, 0.03, 0.03, fr, 0, h - 0.01, 0), B(0.03, h, 0.03, fr, -w / 2 + 0.015, 0.02, 0), B(0.03, h, 0.03, fr, w / 2 - 0.015, 0.02, 0), B(w - 0.02, h, 0.01, mat('#2a2622'), 0, 0.02, -0.01));
  g.rotation.x = -0.08;
  return g;
};

RARE.clapper = () => {
  const slate = mat('#1d1d1f', { rough: 0.7 });
  const stripes = mat('#ffffff', { map: stripesTex(['#f4f1ea', '#1d1d1f'], 8), rough: 0.6 });
  const board = top(0.24, 0.17, signTex('ROLL 7   SCENE 31', { bg: '#1d1d1f', fg: '#e8e4da', font: '"Permanent Marker", cursive', w: 256, h: 180, size: 26 }), 0.0125, 0.8);
  const bar = B(0.26, 0.02, 0.04, stripes, 0, 0, 0);
  const hinge = G(bar);
  hinge.position.set(0, 0.012, -0.1);
  bar.position.z = 0.0;
  hinge.rotation.x = -0.35;
  hinge.rotation.z = 0;
  const g = G(B(0.26, 0.012, 0.2, slate, 0, 0, 0.0), board, hinge, B(0.26, 0.02, 0.035, stripes, 0, 0.012, -0.08));
  bar.rotation.y = 0;
  return g;
};

RARE.filmcamera = () => {
  const body = mat('#2a2a2c', { rough: 0.4, metal: 0.4 });
  const g = G(B(0.16, 0.18, 0.3, body, 0, 0, 0), at(Cc(0.05, 0.06, 0.09, black, 0, 0, 0, 20), 0, 0.1, 0.19, Math.PI / 2, 0, 0), at(Cc(0.045, 0.045, 0.01, glassM, 0, 0, 0, 20), 0, 0.1, 0.235, Math.PI / 2, 0, 0));
  for (const z of [-0.07, 0.07]) g.add(at(Cc(0.09, 0.09, 0.03, body, 0, 0, 0, 26), 0, 0.27, z, 0, 0, Math.PI / 2), at(Cc(0.02, 0.02, 0.035, chrome, 0, 0, 0, 10), 0, 0.27, z, 0, 0, Math.PI / 2));
  g.add(rod([0.08, 0.1, -0.05], [0.13, 0.1, -0.05], 0.006, chrome), B(0.02, 0.05, 0.01, chrome, 0.13, 0.08, -0.05));
  return g;
};

RARE.statuette = () => {
  const g = G(Cc(0.045, 0.05, 0.06, black, 0, 0.03, 0, 24), Cc(0.035, 0.04, 0.015, gold, 0, 0.0675, 0, 20));
  const body = lathe([[0, 0], [0.016, 0], [0.012, 0.06], [0.018, 0.12], [0.02, 0.17], [0.012, 0.19], [0, 0.19]], gold, 16);
  body.position.y = 0.075;
  g.add(body, S(0.014, gold, 0, 0.28, 0, 14, 10), Cap(0.006, 0.07, gold, -0.016, 0.205, 0.006), Cap(0.006, 0.07, gold, 0.016, 0.205, 0.006));
  return g;
};

RARE.prophelmet = (p) => {
  const shell = mat(p.c || '#e8e6e0', { rough: 0.35 });
  const g = G();
  const dome = S(0.13, shell, 0, 0.13, 0, 24, 18);
  dome.scale.set(1, 1.08, 1.1);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.133, 24, 12, -Math.PI * 0.35, Math.PI * 0.7, Math.PI * 0.32, Math.PI * 0.28), mat('#1d1d22', { rough: 0.08, metal: 0.6 }));
  own(visor.geometry);
  visor.position.y = 0.13;
  visor.scale.set(1.02, 1.1, 1.12);
  g.add(dome, visor, B(0.02, 0.06, 0.16, mat('#c0392b', { rough: 0.5 }), 0, 0.24, -0.02), B(0.18, 0.03, 0.12, shell, 0, 0, 0.02));
  return g;
};

// ------------------------------------------------------------ wine
RARE.winebottle = (p, rng) => {
  const c = p.c || rng.pick(['#1f3a24', '#2a1a14', '#1a2a1f']);
  const b = lathe([[0, 0], [0.037, 0], [0.038, 0.02], [0.038, 0.2], [0.03, 0.23], [0.015, 0.27], [0.014, 0.31], [0, 0.31]], mat(c, { rough: 0.15, metal: 0.25 }), 22);
  const cap = Cc(0.0155, 0.0155, 0.04, mat(p.cap || '#8a1f2a', { rough: 0.4, metal: 0.5 }), 0, 0.295, 0, 14);
  const lblT = wineLabelTex(p.seed || 1);
  const lbl = new THREE.Mesh(new THREE.CylinderGeometry(0.0385, 0.0385, 0.07, 22, 1, true, -0.9, 1.8), mat('#ffffff', { map: lblT, rough: 0.9 }));
  own(lbl.geometry);
  lbl.position.y = 0.1;
  return G(at(G(b, cap, lbl), 0, 0.038, 0, Math.PI / 2, 0, 0));
};

RARE.winecase = (p) => {
  const wm = mat('#ffffff', { map: wood('#c49a6a', { planks: 4, key: 'winecase' }), rough: 0.8 });
  const g = G(B(0.5, 0.18, 0.34, wm));
  const brand = top(0.36, 0.14, signTex(p.label || 'CHÂTEAU BELCOURT', { bg: '#c49a6a', fg: '#4a1f12', font: 'Georgia, serif', w: 384, h: 140, size: 34 }), 0.1805, 0.85);
  g.add(brand, B(0.5, 0.01, 0.02, mat('#8a6a4a'), 0, 0.18, -0.16), B(0.5, 0.01, 0.02, mat('#8a6a4a'), 0, 0.18, 0.16));
  return g;
};

RARE.whiskey = (p) => {
  const b = RB(0.09, 0.24, 0.06, 0.012, mat('#a8581a', { rough: 0.08, metal: 0.1, transparent: true, opacity: 0.86 }));
  const neck = C(0.014, 0.018, 0.06, mat('#a8581a', { rough: 0.08, transparent: true, opacity: 0.86 }), 0, 0.24, 0, 12);
  const cork = C(0.016, 0.016, 0.025, mat('#c9a06a', { rough: 0.9 }), 0, 0.3, 0, 12);
  const lbl = flat(0.075, 0.07, wineLabelTex(p.seed || 4, 'whiskey'), 0.9);
  lbl.position.set(0, 0.11, 0.0305);
  const stamp = B(0.03, 0.06, 0.002, mat('#2a6a3a'), 0, 0.26, 0.0);
  stamp.rotation.y = 0;
  return G(b, neck, cork, lbl, stamp);
};

// ------------------------------------------------------------ art
RARE.bronze = (p) => {
  // a tall, leaning abstract figure in patinated bronze on a stone plinth
  const br = mat(p.c || '#8a6a3e', { rough: 0.28, metal: 0.92 });
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.05, 0.12, 0.02), new THREE.Vector3(-0.03, 0.26, -0.02), new THREE.Vector3(0.04, 0.38, 0.03), new THREE.Vector3(0.0, 0.46, 0)]);
  const form = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.03, 12), br);
  own(form.geometry);
  form.position.y = 0.12;
  const head = S(0.04, br, 0, 0.6, 0, 16, 12);
  head.scale.set(0.8, 1.2, 0.8);
  const arm = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 8, 20, Math.PI * 1.1), br);
  own(arm.geometry);
  arm.position.set(0.02, 0.44, 0);
  arm.rotation.z = -0.4;
  const g = G(B(0.2, 0.12, 0.2, mat('#d8d2c4', { rough: 0.7 }), 0, 0, 0), form, head, arm);
  return g;
};

RARE.icon = () => {
  const g = G(B(0.2, 0.025, 0.25, darkWood), top(0.17, 0.215, iconTex(), 0.026, 0.35, { metal: 0.5 }));
  return g;
};

RARE.stainedglass = (p) => {
  const w = 0.62, h = 0.92;
  const pane = flat(w - 0.06, h - 0.06, glassTex(p.seed || 5), 0.2, { emissive: '#ffffff', ei: 0.18, transparent: true, opacity: 0.92 });
  pane.material = mat('#ffffff', { map: glassTex(p.seed || 5), rough: 0.2, emissive: '#ffffff', emap: glassTex(p.seed || 5), ei: 0.35 });
  pane.position.set(0, h / 2 + 0.02, 0.01);
  const fr = darkWood;
  const g = G(pane, B(w, 0.04, 0.05, fr, 0, 0.0, 0), B(w, 0.04, 0.05, fr, 0, h, 0), B(0.04, h, 0.05, fr, -w / 2 + 0.02, 0.02, 0), B(0.04, h, 0.05, fr, w / 2 - 0.02, 0.02, 0));
  g.rotation.x = -0.06;
  return g;
};

RARE.glasslamp = (p) => {
  const shade = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2.2), mat('#ffffff', { map: glassTex((p.seed || 8) + 1), rough: 0.3, emissive: '#ffd9a0', emap: glassTex((p.seed || 8) + 1), ei: 0.25, side: THREE.DoubleSide }));
  own(shade.geometry);
  shade.position.y = 0.32;
  shade.scale.y = 0.8;
  const base = lathe([[0, 0], [0.09, 0], [0.08, 0.03], [0.02, 0.06], [0.015, 0.33], [0, 0.33]], mat('#5a4a2a', { rough: 0.4, metal: 0.7 }), 18);
  return G(base, shade);
};

RARE.easel = (p) => {
  const wm = mat('#a8743a', { rough: 0.7 });
  const g = G(rod([-0.3, 0, 0.1], [-0.04, 1.55, 0], 0.02, wm), rod([0.3, 0, 0.1], [0.04, 1.55, 0], 0.02, wm), rod([0, 0, -0.45], [0, 1.4, 0], 0.02, wm), B(0.7, 0.04, 0.07, wm, 0, 0.62, 0.12));
  const art = flat(0.62, 0.5, artTex(p.seed || 21, p.art || 'abstract'), 0.8);
  art.position.set(0, 0.92, 0.12);
  art.rotation.x = -0.08;
  g.add(art, B(0.64, 0.52, 0.02, mat('#f2ede2'), 0, 0.66, 0.1));
  return g;
};

// ------------------------------------------------------------ luxury
RARE.tiara = (p) => {
  const m = p.gold ? gold : silver;
  const g = G();
  const band = at(T(0.08, 0.004, m, 0, 0, 0, Math.PI, 8, 30), 0, 0.006, 0, Math.PI / 2, 0, 0);
  g.add(band);
  const gemM = mat(p.gem || '#e8f4ff', { rough: 0.02, metal: 0.25, flat: true });
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.1 + (i / 8) * 0.8);
    const h = 0.03 + Math.sin((i / 8) * Math.PI) * 0.05;
    const x = Math.cos(a) * 0.08, z = -Math.sin(a) * 0.08;
    g.add(rod([x, 0.006, z], [x, 0.006 + h, z], 0.004, m));
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(i === 4 ? 0.016 : 0.011), gemM);
    gem.position.set(x, 0.01 + h, z);
    g.add(gem);
  }
  return g;
};

RARE.cufflinks = () => {
  const box = G(B(0.12, 0.035, 0.08, mat('#1d1d1f', { rough: 0.5 })), B(0.11, 0.004, 0.07, velvet, 0, 0.035, 0));
  const lid = G(B(0.12, 0.02, 0.08, mat('#1d1d1f', { rough: 0.5 }), 0, 0, 0.04));
  lid.position.set(0, 0.035, -0.04);
  lid.rotation.x = -1.3;
  box.add(lid);
  for (const x of [-0.025, 0.025]) box.add(B(0.02, 0.008, 0.02, gold, x, 0.039, 0), S(0.004, mat('#1f3a7a', { rough: 0.1 }), x, 0.048, 0, 8, 6));
  return box;
};

RARE.silverbar = () => {
  const g = G();
  for (let i = 0; i < 3; i++) {
    const b = extrude([[-0.08, 0], [0.08, 0], [0.068, 0.028], [-0.068, 0.028]], 0.05, silver, 0.002);
    b.rotation.y = Math.PI / 2;
    b.position.set((i - 1) * 0.055, i === 1 ? 0.03 : 0, 0);
    g.add(b);
  }
  return g;
};

RARE.coinroll = () => {
  const g = G(at(Cc(0.02, 0.02, 0.18, mat('#c8a24a', { rough: 0.35, metal: 0.6 }), 0, 0, 0, 18), 0, 0.02, 0, 0, 0, Math.PI / 2));
  for (let i = 0; i < 4; i++) g.add(at(Cc(0.019, 0.019, 0.003, gold, 0, 0, 0, 20), 0.12 + i * 0.012, 0.0016 + i * 0.0032, 0.03 - i * 0.008));
  return g;
};

RARE.pen = () => {
  const box = G(B(0.2, 0.03, 0.06, mat('#2a1a3a', { rough: 0.5 })), B(0.19, 0.004, 0.05, velvet, 0, 0.03, 0));
  const pen = G(at(Cap(0.007, 0.12, mat('#1d1d1f', { rough: 0.2, metal: 0.3 })), 0, 0, 0, 0, 0, Math.PI / 2), at(Cc(0.0072, 0.0072, 0.012, gold, 0, 0, 0, 12), 0.02, 0, 0, 0, 0, Math.PI / 2), at(new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.02, 8), gold), -0.075, 0, 0, 0, 0, Math.PI / 2), rod([0.03, 0.007, 0], [0.06, 0.007, 0], 0.0015, gold));
  pen.position.y = 0.042;
  box.add(pen);
  return box;
};

RARE.snuffbox = (p) => {
  const en = mat(p.c || '#1f4aa8', { rough: 0.15, metal: 0.3 });
  const g = G(RB(0.08, 0.025, 0.055, 0.008, en), B(0.082, 0.004, 0.057, gold, 0, 0.022, 0));
  const lid = G(RB(0.08, 0.012, 0.055, 0.006, en));
  lid.children[0].position.z = 0.0275;
  lid.position.set(0, 0.026, -0.0275);
  lid.rotation.x = -0.5;
  g.add(lid);
  for (let i = 0; i < 5; i++) g.add(S(0.004, mat('#e8f4ff', { rough: 0.02, metal: 0.3 }), -0.02 + i * 0.01, 0.0265, 0.015, 8, 6));
  return g;
};

RARE.humidor = (p, rng) => {
  const wm = mat('#ffffff', { map: wood('#6a3a1f', { planks: 3, key: 'humidor' }), rough: 0.3 });
  const g = G(B(0.28, 0.1, 0.2, wm), B(0.26, 0.005, 0.18, mat('#c99a6a', { rough: 0.8 }), 0, 0.06, 0));
  for (let i = 0; i < 7; i++) g.add(at(Cc(0.01, 0.01, 0.17, mat('#6a3f22', { rough: 0.85 }), 0, 0, 0, 10), -0.105 + i * 0.035, 0.075, 0, Math.PI / 2, 0, 0), at(Cc(0.0105, 0.0105, 0.02, mat('#c0392b', { rough: 0.5 }), 0, 0, 0, 10), -0.105 + i * 0.035, 0.075, 0.04, Math.PI / 2, 0, 0));
  const lid = G(B(0.28, 0.025, 0.2, wm, 0, 0, 0.1));
  lid.position.set(0, 0.1, -0.1);
  lid.rotation.x = -1.6;
  g.add(lid);
  return g;
};

RARE.ticket = (p) => G(B(0.12, 0.002, 0.05, mat('#e8dcc0', { rough: 0.9 })), top(0.12, 0.05, ticketTex(p.seed || 1), 0.0022, 0.9));

RARE.gradedgame = (p) => {
  const g = G(B(0.18, 0.05, 0.24, mat('#ffffff', { rough: 0.05, transparent: true, opacity: 0.28 })));
  const art = top(0.15, 0.17, coverTex(p.seed || 31, 'game', p.title || 'STAR KNIGHT'), 0.03, 0.5);
  art.position.z = 0.02;
  const lbl = top(0.16, 0.04, gradeLabelTex(p.grade || '9.8'), 0.051, 0.5);
  lbl.position.z = -0.095;
  g.add(B(0.15, 0.02, 0.17, mat('#2a2a2a'), 0, 0.008, 0.02), art, lbl);
  return g;
};

// ------------------------------------------------------------ music
RARE.saxophone = () => {
  const m = gold;
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.62, 0), new THREE.Vector3(0.02, 0.5, 0), new THREE.Vector3(0.03, 0.2, 0), new THREE.Vector3(0.06, 0.06, 0), new THREE.Vector3(0.14, 0.05, 0), new THREE.Vector3(0.17, 0.16, 0)]);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.025, 10), m);
  own(tube.geometry);
  const bell = lathe([[0.025, 0], [0.04, 0.06], [0.07, 0.12], [0.072, 0.13]], mat('#e0b64a', { rough: 0.25, metal: 1, side: THREE.DoubleSide }), 20);
  bell.position.set(0.17, 0.14, 0);
  const g = G(tube, bell, rod([0, 0.62, 0], [-0.06, 0.66, 0], 0.01, m), at(Cc(0.008, 0.012, 0.04, black, 0, 0, 0, 10), -0.08, 0.67, 0, 0, 0, Math.PI / 2.6));
  for (let i = 0; i < 6; i++) g.add(at(Cc(0.012, 0.012, 0.006, mat('#f2e6c4', { rough: 0.4 }), 0, 0, 0, 12), 0.046, 0.42 - i * 0.06, 0.012, 0, 0, Math.PI / 2));
  return g;
};

RARE.goldrecord = (p) => {
  const w = 0.5, h = 0.6;
  const g = G(B(w, h, 0.04, darkWood, 0, 0, 0), B(w - 0.05, h - 0.05, 0.005, mat('#1d1d1f', { rough: 0.6 }), 0, 0.025, 0.02));
  g.add(at(Cc(0.16, 0.16, 0.006, gold, 0, 0, 0, 40), 0, 0.34, 0.026, Math.PI / 2, 0, 0), at(Cc(0.05, 0.05, 0.008, mat('#e8e2d0', { rough: 0.5 }), 0, 0, 0, 20), 0, 0.34, 0.027, Math.PI / 2, 0, 0));
  const plaque = flat(0.22, 0.06, signTex(p.title || 'PRESENTED TO', { bg: '#c9a043', fg: '#1b1a17', font: 'Georgia, serif', w: 256, h: 72, size: 24 }), 0.4, { metal: 0.6 });
  plaque.position.set(0, 0.09, 0.0235);
  g.add(plaque);
  g.rotation.x = -0.07;
  return g;
};

RARE.sequin = (p) => {
  const t = sequinTex(p.c || '#e8e2d6');
  const m = mat('#ffffff', { map: t, rough: 0.25, metal: 0.65 });
  const g = G(RB(0.36, 0.05, 0.3, 0.02, m), RB(0.1, 0.03, 0.3, 0.01, m).translateX(-0.12).translateY(0.05), B(0.2, 0.02, 0.05, gold, 0.04, 0.05, -0.1));
  return g;
};

// ------------------------------------------------------------ garage
RARE.scooter = (p, rng) => {
  const c = p.c || rng.pick(['#9fd3c7', '#e8c3a0', '#c0392b', '#e8e2d0']);
  const paint = mat(c, { rough: 0.25, metal: 0.3 });
  const g = G();
  for (const z of [-0.48, 0.5]) g.add(at(Cc(0.17, 0.17, 0.09, black, 0, 0, 0, 22), 0, 0.17, z, 0, 0, Math.PI / 2), at(Cc(0.09, 0.09, 0.095, chrome, 0, 0, 0, 16), 0, 0.17, z, 0, 0, Math.PI / 2));
  const rear = S(0.3, paint, 0, 0.42, -0.36, 20, 14);
  rear.scale.set(0.95, 0.85, 1.15);
  g.add(rear, B(0.3, 0.06, 0.6, paint, 0, 0.22, 0.12), B(0.24, 0.62, 0.08, paint, 0, 0.24, 0.47), S(0.12, paint, 0, 0.36, 0.58, 14, 10));
  g.add(RB(0.26, 0.1, 0.44, 0.04, mat('#5a3420', { rough: 0.6 })).translateY(0.6).translateZ(-0.34), rod([0, 0.86, 0.5], [0, 1.02, 0.46], 0.02, chrome), rod([-0.3, 1.02, 0.46], [0.3, 1.02, 0.46], 0.016, chrome), S(0.07, chrome, 0, 0.96, 0.58, 14, 10));
  return g;
};

RARE.gaspump = (p) => {
  const red = mat(p.c || '#b8231c', { rough: 0.35, metal: 0.2 });
  const g = G(B(0.5, 0.08, 0.4, mat('#2a2a2a'), 0, 0, 0), RB(0.44, 1.3, 0.34, 0.08, red).translateY(0.08));
  const face = flat(0.24, 0.24, clockFace(), 0.3);
  face.position.set(0, 1.05, 0.172);
  const globe = S(0.15, mat('#f4f1ea', { emissive: '#fff3d6', ei: 0.35, rough: 0.3 }), 0, 1.58, 0, 20, 14);
  globe.scale.set(1, 0.8, 0.45);
  const sign = flat(0.2, 0.08, signTex('GAS', { bg: '#f4f1ea', fg: '#b8231c', font: 'Impact, sans-serif', w: 192, h: 80, size: 54 }), 0.5);
  sign.position.set(0, 1.58, 0.07);
  const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.22, 0.95, 0), new THREE.Vector3(0.32, 0.6, 0.05), new THREE.Vector3(0.28, 0.25, 0.1), new THREE.Vector3(0.24, 0.7, 0.12)]), 20, 0.014, 6), black);
  own(hose.geometry);
  g.add(face, globe, sign, hose, B(0.04, 0.12, 0.05, chrome, 0.23, 0.68, 0.12));
  return g;
};

// ------------------------------------------------------------ the sleeper
// Looks like a painted lump of concrete. It isn't. userData.reveal(k) scrapes
// the paint off (k 0..1) in the cutscene.
RARE.doorstop = (p) => {
  const geo = lump(p.seed || 17, 0.09);
  const nug = new THREE.Mesh(geo, mat('#f0bf50', { rough: 0.26, metal: 0.85 }));
  nug.position.y = 0.075;
  const paintM = new THREE.MeshStandardMaterial({ color: '#7a7a72', roughness: 1, metalness: 0, transparent: true, opacity: 1 });
  paintM.userData.own = true;
  const paint = new THREE.Mesh(geo, paintM);
  paint.scale.setScalar(1.025);
  paint.position.y = 0.075;
  // flecks of paint that fly off during the reveal
  const flecks = G();
  const rr = new RNG((p.seed || 17) + 3);
  const fm = mat('#6e6e66', { rough: 1, flat: true });
  for (let i = 0; i < 26; i++) {
    const f = new THREE.Mesh(new THREE.TetrahedronGeometry(rr.range(0.012, 0.026)), fm);
    own(f.geometry);
    const a = rr.range(0, Math.PI * 2), b = rr.range(-1, 1);
    const dir = new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - b * b), b * 0.8, Math.sin(a) * Math.sqrt(1 - b * b));
    f.position.copy(dir).multiplyScalar(0.095).add(new THREE.Vector3(0, 0.075, 0));
    f.userData.dir = dir;
    f.userData.home = f.position.clone();
    f.userData.spin = new THREE.Vector3(rr.range(-8, 8), rr.range(-8, 8), rr.range(-8, 8));
    f.visible = false;
    flecks.add(f);
  }
  const g = G(nug, paint, flecks);
  g.userData.reveal = (k) => {
    paintM.opacity = 1 - Math.min(1, k * 1.4);
    paint.visible = paintM.opacity > 0.01;
    for (const f of flecks.children) {
      f.visible = k > 0.02 && k < 0.98;
      // parked back inside when hidden, so bounding boxes stay tight
      if (!f.visible) { f.position.copy(f.userData.home).multiplyScalar(0.5); continue; }
      const t = Math.max(0, k * 1.6 - 0.1);
      f.position.copy(f.userData.home).addScaledVector(f.userData.dir, t * 0.35).add(new THREE.Vector3(0, -t * t * 0.25, 0));
      f.rotation.set(f.userData.spin.x * t, f.userData.spin.y * t, f.userData.spin.z * t);
    }
  };
  if (p.revealed) g.userData.reveal(1);
  return g;
};
