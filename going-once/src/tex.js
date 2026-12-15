// Procedural canvas textures. Everything is drawn here at startup or on demand.
import * as THREE from 'three';
import { RNG, hashStr } from './util.js';

const cache = new Map();

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function toTex(c, { repeat = null, srgb = true, wrap = true, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = aniso;
  return t;
}

function cached(key, fn) {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key);
}

export function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function shade(hex, amt) {
  const [r, g, b] = hexToRgb(hex);
  const f = (v) => Math.max(0, Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
export function shadeHex(hex, amt) {
  const m = shade(hex, amt).match(/\d+/g).map(Number);
  return '#' + m.map((v) => v.toString(16).padStart(2, '0')).join('');
}

// speckle noise over a flat base
function speckle(ctx, w, h, rng, count, alpha, light = true, size = 2) {
  for (let i = 0; i < count; i++) {
    const v = light && rng.chance(0.5) ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${rng.range(0.02, alpha)})`;
    const s = rng.range(0.5, size);
    ctx.fillRect(rng.range(0, w), rng.range(0, h), s, s);
  }
}

function blotches(ctx, w, h, rng, count, color, rMin, rMax, aMax) {
  for (let i = 0; i < count; i++) {
    const x = rng.range(0, w), y = rng.range(0, h), r = rng.range(rMin, rMax);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color.replace('A', rng.range(0.02, aMax).toFixed(3)));
    g.addColorStop(1, color.replace('A', '0'));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

export function concrete(base = '#8d8a84', key = '') {
  return cached('concrete' + base + key, () => {
    const c = canvas(512, 512), x = c.getContext('2d'), rng = new RNG(hashStr(base + key));
    x.fillStyle = base;
    x.fillRect(0, 0, 512, 512);
    blotches(x, 512, 512, rng, 40, 'rgba(0,0,0,A)', 30, 140, 0.09);
    blotches(x, 512, 512, rng, 30, 'rgba(255,255,255,A)', 30, 120, 0.06);
    speckle(x, 512, 512, rng, 9000, 0.12);
    // hairline cracks
    x.strokeStyle = 'rgba(0,0,0,0.18)';
    x.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      x.beginPath();
      let px = rng.range(0, 512), py = rng.range(0, 512);
      x.moveTo(px, py);
      for (let k = 0; k < 8; k++) {
        px += rng.range(-30, 30);
        py += rng.range(-30, 30);
        x.lineTo(px, py);
      }
      x.stroke();
    }
    // oil stains
    blotches(x, 512, 512, rng, 4, 'rgba(20,15,10,A)', 20, 60, 0.25);
    return toTex(c);
  });
}

export function asphalt() {
  return cached('asphalt', () => {
    const c = canvas(512, 512), x = c.getContext('2d'), rng = new RNG(7);
    x.fillStyle = '#4a4a4c';
    x.fillRect(0, 0, 512, 512);
    blotches(x, 512, 512, rng, 50, 'rgba(0,0,0,A)', 20, 120, 0.12);
    blotches(x, 512, 512, rng, 40, 'rgba(255,255,255,A)', 20, 100, 0.05);
    speckle(x, 512, 512, rng, 20000, 0.25, true, 2);
    x.strokeStyle = 'rgba(20,20,20,0.55)';
    for (let i = 0; i < 4; i++) {
      x.lineWidth = rng.range(1, 2.5);
      x.beginPath();
      let px = rng.range(0, 512), py = rng.range(0, 512);
      x.moveTo(px, py);
      for (let k = 0; k < 12; k++) {
        px += rng.range(-25, 25);
        py += rng.range(-25, 25);
        x.lineTo(px, py);
      }
      x.stroke();
    }
    return toTex(c);
  });
}

export function gravel() {
  return cached('gravel', () => {
    const c = canvas(512, 512), x = c.getContext('2d'), rng = new RNG(11);
    x.fillStyle = '#8f877a';
    x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 7000; i++) {
      const v = rng.int(90, 190);
      x.fillStyle = `rgb(${v},${v - rng.int(0, 12)},${v - rng.int(5, 25)})`;
      x.beginPath();
      x.ellipse(rng.range(0, 512), rng.range(0, 512), rng.range(1, 3.5), rng.range(1, 3), rng.range(0, 3), 0, 7);
      x.fill();
    }
    blotches(x, 512, 512, rng, 30, 'rgba(60,40,20,A)', 30, 100, 0.15);
    return toTex(c);
  });
}

export function dirt() {
  return cached('dirt', () => {
    const c = canvas(512, 512), x = c.getContext('2d'), rng = new RNG(19);
    x.fillStyle = '#7a6448';
    x.fillRect(0, 0, 512, 512);
    blotches(x, 512, 512, rng, 60, 'rgba(40,28,15,A)', 20, 100, 0.2);
    blotches(x, 512, 512, rng, 40, 'rgba(200,170,120,A)', 20, 80, 0.12);
    speckle(x, 512, 512, rng, 12000, 0.2);
    x.strokeStyle = 'rgba(214,180,90,0.5)';
    for (let i = 0; i < 160; i++) {
      x.lineWidth = rng.range(0.6, 1.5);
      const px = rng.range(0, 512), py = rng.range(0, 512), a = rng.range(0, Math.PI * 2), l = rng.range(6, 20);
      x.beginPath();
      x.moveTo(px, py);
      x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
      x.stroke();
    }
    return toTex(c);
  });
}

// corrugated metal: ribs along one axis. Returns {map, bump}
export function corrugated(color = '#b9b9b4', { vertical = true, ribs = 16, rust = 0.1, key = '' } = {}) {
  return cached(`corr${color}${vertical}${ribs}${rust}${key}`, () => {
    const S = 256;
    const c = canvas(S, S), x = c.getContext('2d');
    const b = canvas(S, S), bx = b.getContext('2d');
    const rng = new RNG(hashStr(color + key));
    const step = S / ribs;
    for (let i = 0; i < ribs; i++) {
      const p0 = i * step;
      const grad = vertical ? x.createLinearGradient(p0, 0, p0 + step, 0) : x.createLinearGradient(0, p0, 0, p0 + step);
      grad.addColorStop(0, shade(color, -0.22));
      grad.addColorStop(0.3, shade(color, 0.12));
      grad.addColorStop(0.55, shade(color, 0.04));
      grad.addColorStop(1, shade(color, -0.25));
      x.fillStyle = grad;
      const bg = vertical ? bx.createLinearGradient(p0, 0, p0 + step, 0) : bx.createLinearGradient(0, p0, 0, p0 + step);
      bg.addColorStop(0, '#000');
      bg.addColorStop(0.5, '#fff');
      bg.addColorStop(1, '#000');
      bx.fillStyle = bg;
      if (vertical) {
        x.fillRect(p0, 0, step, S);
        bx.fillRect(p0, 0, step, S);
      } else {
        x.fillRect(0, p0, S, step);
        bx.fillRect(0, p0, S, step);
      }
    }
    speckle(x, S, S, rng, 1500, 0.08);
    if (rust > 0) blotches(x, S, S, rng, Math.round(rust * 40), 'rgba(120,60,20,A)', 6, 30, 0.35);
    // streaks of grime from the top
    for (let i = 0; i < 12; i++) {
      const px = rng.range(0, S);
      const g = x.createLinearGradient(0, 0, 0, S);
      g.addColorStop(0, `rgba(40,30,20,${rng.range(0.03, 0.1)})`);
      g.addColorStop(1, 'rgba(40,30,20,0)');
      x.fillStyle = g;
      x.fillRect(px, 0, rng.range(2, 8), S * rng.range(0.3, 1));
    }
    return { map: toTex(c), bump: toTex(b, { srgb: false }) };
  });
}

// roll-up door face: horizontal ribs + bottom rail + handle
export function rollDoor(color = '#e8641c', key = '') {
  return cached('door' + color + key, () => {
    const W = 256, H = 512;
    const c = canvas(W, H), x = c.getContext('2d');
    const b = canvas(W, H), bx = b.getContext('2d');
    const rng = new RNG(hashStr(color + key + 'door'));
    const ribs = 24;
    const step = H / ribs;
    for (let i = 0; i < ribs; i++) {
      const y = i * step;
      const g = x.createLinearGradient(0, y, 0, y + step);
      g.addColorStop(0, shade(color, 0.18));
      g.addColorStop(0.45, color);
      g.addColorStop(0.85, shade(color, -0.2));
      g.addColorStop(1, shade(color, -0.45));
      x.fillStyle = g;
      x.fillRect(0, y, W, step);
      const bg = bx.createLinearGradient(0, y, 0, y + step);
      bg.addColorStop(0, '#fff');
      bg.addColorStop(0.8, '#555');
      bg.addColorStop(1, '#000');
      bx.fillStyle = bg;
      bx.fillRect(0, y, W, step);
    }
    // grime at the bottom and scuffs
    const gg = x.createLinearGradient(0, H * 0.7, 0, H);
    gg.addColorStop(0, 'rgba(30,20,10,0)');
    gg.addColorStop(1, 'rgba(30,20,10,0.35)');
    x.fillStyle = gg;
    x.fillRect(0, 0, W, H);
    speckle(x, W, H, rng, 2500, 0.07);
    blotches(x, W, H, rng, 6, 'rgba(255,255,255,A)', 10, 40, 0.08);
    // bottom rail
    x.fillStyle = '#3d3d3d';
    x.fillRect(0, H - 14, W, 14);
    bx.fillStyle = '#aaa';
    bx.fillRect(0, H - 14, W, 14);
    // latch
    x.fillStyle = '#c9c9c9';
    x.fillRect(W / 2 - 18, H - 34, 36, 16);
    x.fillStyle = '#555';
    x.fillRect(W / 2 - 4, H - 30, 8, 9);
    return { map: toTex(c, { wrap: false }), bump: toTex(b, { srgb: false, wrap: false }) };
  });
}

export function plaster(color = '#d9d2c3', key = '') {
  return cached('plaster' + color + key, () => {
    const c = canvas(256, 256), x = c.getContext('2d'), rng = new RNG(hashStr(color + key));
    x.fillStyle = color;
    x.fillRect(0, 0, 256, 256);
    blotches(x, 256, 256, rng, 20, 'rgba(0,0,0,A)', 20, 80, 0.05);
    speckle(x, 256, 256, rng, 4000, 0.06);
    return toTex(c);
  });
}

// painted cinder block
export function block(color = '#d8d2c4') {
  return cached('block' + color, () => {
    const W = 256, H = 256;
    const c = canvas(W, H), x = c.getContext('2d'), rng = new RNG(hashStr(color + 'blk'));
    x.fillStyle = color;
    x.fillRect(0, 0, W, H);
    speckle(x, W, H, rng, 6000, 0.09);
    blotches(x, W, H, rng, 10, 'rgba(0,0,0,A)', 20, 60, 0.05);
    x.strokeStyle = shade(color, -0.18);
    x.lineWidth = 3;
    const rows = 4, bw = W / 2;
    for (let r = 0; r < rows; r++) {
      const y = (r * H) / rows;
      x.beginPath();
      x.moveTo(0, y);
      x.lineTo(W, y);
      x.stroke();
      const off = r % 2 ? bw / 2 : 0;
      for (let k = -1; k < 3; k++) {
        x.beginPath();
        x.moveTo(off + k * bw, y);
        x.lineTo(off + k * bw, y + H / rows);
        x.stroke();
      }
    }
    return toTex(c);
  });
}

export function wood(color = '#8a5a34', { planks = 6, vertical = true, key = '' } = {}) {
  return cached(`wood${color}${planks}${vertical}${key}`, () => {
    const S = 256;
    const c = canvas(S, S), x = c.getContext('2d'), rng = new RNG(hashStr(color + key));
    const step = S / planks;
    for (let i = 0; i < planks; i++) {
      const tone = rng.range(-0.15, 0.12);
      x.fillStyle = shade(color, tone);
      if (vertical) x.fillRect(i * step, 0, step, S);
      else x.fillRect(0, i * step, S, step);
      // grain
      x.strokeStyle = shade(color, tone - 0.18);
      x.globalAlpha = 0.35;
      for (let g = 0; g < 14; g++) {
        x.lineWidth = rng.range(0.5, 1.5);
        x.beginPath();
        if (vertical) {
          const gx = i * step + rng.range(2, step - 2);
          x.moveTo(gx, 0);
          for (let yy = 0; yy <= S; yy += 32) x.lineTo(gx + Math.sin(yy * 0.05 + g) * rng.range(0, 2), yy);
        } else {
          const gy = i * step + rng.range(2, step - 2);
          x.moveTo(0, gy);
          for (let xx = 0; xx <= S; xx += 32) x.lineTo(xx, gy + Math.sin(xx * 0.05 + g) * rng.range(0, 2));
        }
        x.stroke();
      }
      x.globalAlpha = 1;
      x.fillStyle = shade(color, -0.45);
      if (vertical) x.fillRect(i * step, 0, 2, S);
      else x.fillRect(0, i * step, S, 2);
      // knots
      if (rng.chance(0.4)) {
        const kx = vertical ? i * step + step / 2 : rng.range(0, S);
        const ky = vertical ? rng.range(0, S) : i * step + step / 2;
        x.fillStyle = shade(color, -0.35);
        x.beginPath();
        x.ellipse(kx, ky, 3, 5, 0, 0, 7);
        x.fill();
      }
    }
    speckle(x, S, S, rng, 1500, 0.06);
    return toTex(c);
  });
}

export function cardboardTex(shadeAmt = 0, key = '') {
  return cached('cb' + shadeAmt.toFixed(2) + key, () => {
    const S = 128;
    const c = canvas(S, S), x = c.getContext('2d'), rng = new RNG(hashStr('cb' + key + shadeAmt));
    x.fillStyle = shade('#b88b58', shadeAmt);
    x.fillRect(0, 0, S, S);
    speckle(x, S, S, rng, 1600, 0.1, true, 1.5);
    blotches(x, S, S, rng, 4, 'rgba(70,45,20,A)', 8, 30, 0.12);
    // faint corrugation lines
    x.strokeStyle = 'rgba(80,55,25,0.06)';
    for (let i = 0; i < S; i += 4) {
      x.beginPath();
      x.moveTo(i, 0);
      x.lineTo(i, S);
      x.stroke();
    }
    return toTex(c, { wrap: false });
  });
}

// box side with a marker label
export function boxLabel(text, key = '') {
  return cached('lbl' + text + key, () => {
    const W = 256, H = 192;
    const c = canvas(W, H), x = c.getContext('2d'), rng = new RNG(hashStr(text + key));
    x.fillStyle = shade('#b88b58', rng.range(-0.08, 0.06));
    x.fillRect(0, 0, W, H);
    speckle(x, W, H, rng, 2500, 0.1, true, 1.5);
    x.strokeStyle = 'rgba(80,55,25,0.06)';
    for (let i = 0; i < W; i += 5) {
      x.beginPath();
      x.moveTo(i, 0);
      x.lineTo(i, H);
      x.stroke();
    }
    // tape strip at the top edge
    x.fillStyle = 'rgba(205,175,120,0.85)';
    x.fillRect(W * 0.35, 0, W * 0.3, 22);
    x.save();
    x.translate(W / 2, H / 2 + 6);
    x.rotate(rng.range(-0.12, 0.12));
    const fs = text.length > 9 ? 30 : text.length > 6 ? 38 : 48;
    x.font = `${fs}px "Permanent Marker", "Marker Felt", cursive`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = rng.chance(0.2) ? '#1c3d8a' : rng.chance(0.15) ? '#a11f1f' : '#141414';
    const lines = text.split('\n');
    lines.forEach((ln, i) => x.fillText(ln, rng.range(-6, 6), (i - (lines.length - 1) / 2) * fs * 1.05));
    if (rng.chance(0.3)) {
      x.lineWidth = 4;
      x.strokeStyle = x.fillStyle;
      const w = Math.min(x.measureText(lines[0]).width, 200);
      x.beginPath();
      x.moveTo(-w / 2, fs * 0.6 * lines.length);
      x.lineTo(w / 2, fs * 0.6 * lines.length + rng.range(-4, 4));
      x.stroke();
    }
    x.restore();
    return toTex(c, { wrap: false });
  });
}

// generic sign/label: text on colored plate
export function signTex(text, { bg = '#f4f1ea', fg = '#1b1a17', font = '"Saira Stencil One", Impact, sans-serif', w = 256, h = 128, size = 64, border = null, key = '' } = {}) {
  return cached(`sign${text}${bg}${fg}${font}${w}${h}${size}${border}${key}`, () => {
    const c = canvas(w, h), x = c.getContext('2d');
    x.fillStyle = bg;
    x.fillRect(0, 0, w, h);
    if (border) {
      x.strokeStyle = border;
      x.lineWidth = Math.max(4, h * 0.06);
      x.strokeRect(x.lineWidth / 2 + 3, x.lineWidth / 2 + 3, w - x.lineWidth - 6, h - x.lineWidth - 6);
    }
    x.fillStyle = fg;
    x.font = `${size}px ${font}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    let s = size;
    while (x.measureText(text).width > w * 0.88 && s > 10) {
      s -= 2;
      x.font = `${s}px ${font}`;
    }
    x.fillText(text, w / 2, h / 2 + s * 0.05);
    return toTex(c, { wrap: false });
  });
}

export function chainlink() {
  return cached('chainlink', () => {
    const S = 128;
    const c = canvas(S, S), x = c.getContext('2d');
    x.clearRect(0, 0, S, S);
    x.strokeStyle = '#d7d9da';
    x.lineWidth = 5;
    x.lineCap = 'round';
    const n = 4, st = S / n;
    for (let i = -1; i <= n; i++) {
      x.beginPath();
      x.moveTo(i * st, 0);
      x.lineTo(i * st + S, S);
      x.stroke();
      x.beginPath();
      x.moveTo(i * st + S, 0);
      x.lineTo(i * st, S);
      x.stroke();
    }
    x.strokeStyle = 'rgba(90,90,90,0.7)';
    x.lineWidth = 1.5;
    for (let i = -1; i <= n; i++) {
      x.beginPath();
      x.moveTo(i * st + 2, 0);
      x.lineTo(i * st + S + 2, S);
      x.stroke();
    }
    return toTex(c);
  });
}

export function skyTex(top, mid, bottom) {
  return cached(`sky${top}${mid}${bottom}`, () => {
    const c = canvas(4, 256), x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, top);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, bottom);
    x.fillStyle = g;
    x.fillRect(0, 0, 4, 256);
    const t = toTex(c, { wrap: false });
    return t;
  });
}

export function radialShadow() {
  return cached('rshadow', () => {
    const S = 128;
    const c = canvas(S, S), x = c.getContext('2d');
    const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.75)');
    g.addColorStop(0.45, 'rgba(0,0,0,0.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, S, S);
    return toTex(c, { wrap: false, srgb: false });
  });
}

export function glowTex(color = '255,230,170') {
  return cached('glow' + color, () => {
    const S = 128;
    const c = canvas(S, S), x = c.getContext('2d');
    const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, `rgba(${color},1)`);
    g.addColorStop(0.25, `rgba(${color},0.45)`);
    g.addColorStop(1, `rgba(${color},0)`);
    x.fillStyle = g;
    x.fillRect(0, 0, S, S);
    return toTex(c, { wrap: false });
  });
}

export function fabric(color, { pattern = 'plain', key = '' } = {}) {
  return cached(`fab${color}${pattern}${key}`, () => {
    const S = 128;
    const c = canvas(S, S), x = c.getContext('2d'), rng = new RNG(hashStr(color + pattern + key));
    x.fillStyle = color;
    x.fillRect(0, 0, S, S);
    if (pattern === 'plaid') {
      x.globalAlpha = 0.28;
      x.fillStyle = shade(color, -0.5);
      for (let i = 0; i < S; i += 32) {
        x.fillRect(i, 0, 10, S);
        x.fillRect(0, i, S, 10);
      }
      x.fillStyle = shade(color, 0.5);
      for (let i = 16; i < S; i += 32) {
        x.fillRect(i, 0, 3, S);
        x.fillRect(0, i, S, 3);
      }
      x.globalAlpha = 1;
    } else if (pattern === 'floral') {
      for (let i = 0; i < 26; i++) {
        const px = rng.range(0, S), py = rng.range(0, S);
        x.fillStyle = rng.pick(['#c4566b', '#e8b04b', '#f0e6d2', '#6c8f5a']);
        for (let p = 0; p < 5; p++) {
          x.beginPath();
          x.arc(px + Math.cos(p * 1.26) * 4, py + Math.sin(p * 1.26) * 4, 3, 0, 7);
          x.fill();
        }
      }
    } else if (pattern === 'stripe') {
      x.fillStyle = shade(color, -0.3);
      for (let i = 0; i < S; i += 16) x.fillRect(i, 0, 6, S);
    } else if (pattern === 'quilt') {
      const cols = ['#c4566b', '#e8b04b', '#5a7fb0', '#f0e6d2', '#6c8f5a', '#a8643b'];
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        x.fillStyle = rng.pick(cols);
        x.fillRect(i * 32, j * 32, 32, 32);
        x.strokeStyle = 'rgba(255,255,255,0.5)';
        x.setLineDash([3, 3]);
        x.strokeRect(i * 32 + 3, j * 32 + 3, 26, 26);
      }
      x.setLineDash([]);
    } else if (pattern === 'mattress') {
      x.fillStyle = '#eef0f2';
      x.fillRect(0, 0, S, S);
      x.strokeStyle = 'rgba(120,130,160,0.35)';
      x.lineWidth = 2;
      for (let i = 0; i < S; i += 32) {
        x.beginPath();
        x.moveTo(i, 0);
        x.lineTo(i + S, S);
        x.stroke();
        x.beginPath();
        x.moveTo(i + S, 0);
        x.lineTo(i, S);
        x.stroke();
      }
      blotches(x, S, S, rng, 3, 'rgba(160,120,40,A)', 10, 30, 0.25);
    }
    speckle(x, S, S, rng, 800, 0.08, true, 1);
    return toTex(c);
  });
}

// picture painted on a canvas for paintings and posters
export function artTex(seed, kind = 'landscape') {
  return cached(`art${seed}${kind}`, () => {
    const W = 256, H = 200;
    const c = canvas(W, H), x = c.getContext('2d'), rng = new RNG(seed);
    if (kind === 'landscape' || kind === 'masterpiece') {
      const skies = [['#f2b880', '#f6dcb4'], ['#7fa4c9', '#d6e4ee'], ['#3d3b5c', '#c96f5d'], ['#a7c3a0', '#ecebd2']];
      const [s1, s2] = rng.pick(skies);
      const g = x.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, s1);
      g.addColorStop(0.6, s2);
      x.fillStyle = g;
      x.fillRect(0, 0, W, H);
      x.fillStyle = rng.pick(['#fff3c4', '#ffd38a', '#ffffff']);
      x.beginPath();
      x.arc(rng.range(40, W - 40), rng.range(30, 80), rng.range(10, 22), 0, 7);
      x.fill();
      const layers = rng.int(2, 4);
      for (let l = 0; l < layers; l++) {
        x.fillStyle = shade(rng.pick(['#4f6b4a', '#6d7f5a', '#3f5566', '#7a6a50']), -l * 0.12);
        x.beginPath();
        const base = H * (0.45 + l * 0.15);
        x.moveTo(0, H);
        for (let px = 0; px <= W; px += 16) x.lineTo(px, base + Math.sin(px * 0.02 + l * 2 + seed) * 20 + rng.range(-6, 6));
        x.lineTo(W, H);
        x.fill();
      }
      // brush dabs
      for (let i = 0; i < 300; i++) {
        x.fillStyle = `rgba(${rng.int(0, 255)},${rng.int(0, 255)},${rng.int(0, 255)},0.05)`;
        x.fillRect(rng.range(0, W), rng.range(0, H), rng.range(2, 8), rng.range(1, 3));
      }
      if (kind === 'masterpiece') {
        x.fillStyle = 'rgba(60,40,10,0.2)';
        x.fillRect(0, 0, W, H);
        x.font = '12px "Permanent Marker", cursive';
        x.fillStyle = '#2b1d0e';
        x.fillText(rng.pick(['V. Okonkwo', 'H. Lindgren', 'M. Duval', 'R. Aster']), W - 80, H - 10);
      }
    } else if (kind === 'abstract') {
      x.fillStyle = rng.pick(['#f1ece1', '#1d1d1d', '#e9c46a', '#e5e1d8']);
      x.fillRect(0, 0, W, H);
      for (let i = 0; i < rng.int(4, 9); i++) {
        x.fillStyle = rng.pick(['#d62828', '#003049', '#f77f00', '#fcbf49', '#2a9d8f', '#111', '#eae2b7']);
        if (rng.chance(0.5)) x.fillRect(rng.range(0, W), rng.range(0, H), rng.range(20, 120), rng.range(20, 100));
        else {
          x.beginPath();
          x.arc(rng.range(0, W), rng.range(0, H), rng.range(10, 60), 0, 7);
          x.fill();
        }
      }
    } else if (kind === 'portrait') {
      x.fillStyle = rng.pick(['#3b2f2a', '#2f3b33', '#463a2c']);
      x.fillRect(0, 0, W, H);
      x.fillStyle = rng.pick(['#e0b896', '#b98563', '#8a5a3b', '#f0cfb0']);
      x.beginPath();
      x.ellipse(W / 2, H * 0.42, 34, 44, 0, 0, 7);
      x.fill();
      x.fillStyle = rng.pick(['#1b1b1b', '#5c3a1e', '#7a7a7a', '#a0522d']);
      x.beginPath();
      x.ellipse(W / 2, H * 0.32, 38, 28, 0, Math.PI, 0);
      x.fill();
      x.fillStyle = rng.pick(['#203040', '#5a1e1e', '#1e3a24']);
      x.beginPath();
      x.ellipse(W / 2, H * 1.0, 80, 70, 0, Math.PI, 0);
      x.fill();
    } else if (kind === 'poster') {
      x.fillStyle = rng.pick(['#f2c14e', '#e85d4a', '#4a7ce8', '#1f1f1f']);
      x.fillRect(0, 0, W, H);
      x.fillStyle = rng.pick(['#fff', '#111']);
      x.font = 'bold 40px "Courier Prime", monospace';
      x.textAlign = 'center';
      x.fillText(rng.pick(['LIVE!', 'TOUR 88', 'RADICAL', 'FAREWELL', 'NIGHT OWLS']), W / 2, H / 2);
    }
    return toTex(c, { wrap: false });
  });
}

// cover art for records, comics, games
export function coverTex(seed, kind = 'record', title = '') {
  return cached(`cover${seed}${kind}${title}`, () => {
    const W = 192, H = kind === 'comic' ? 288 : kind === 'vhs' ? 120 : 192;
    const c = canvas(W, H), x = c.getContext('2d'), rng = new RNG(seed);
    const pal = rng.pick([
      ['#e63946', '#f1faee', '#1d3557'],
      ['#ffb703', '#023047', '#fb8500'],
      ['#2a9d8f', '#e9c46a', '#264653'],
      ['#9b5de5', '#f15bb5', '#fee440'],
      ['#111111', '#f2f2f2', '#d00000'],
      ['#606c38', '#fefae0', '#bc6c25'],
    ]);
    x.fillStyle = pal[0];
    x.fillRect(0, 0, W, H);
    if (kind === 'record') {
      for (let i = 0; i < 5; i++) {
        x.fillStyle = pal[(i % 2) + 1];
        x.globalAlpha = 0.8;
        x.beginPath();
        x.arc(rng.range(0, W), rng.range(0, H), rng.range(20, 90), 0, 7);
        x.fill();
      }
      x.globalAlpha = 1;
      x.fillStyle = pal[1];
      x.font = 'bold 22px "Courier Prime", monospace';
      x.fillText(title || rng.pick(['SIDE B', 'Velvet Hour', 'THE DRIFTERS', 'Moonlit', 'Low Tide']), 12, H - 16);
    } else if (kind === 'comic') {
      x.fillStyle = pal[1];
      x.fillRect(0, 0, W, 56);
      x.fillStyle = pal[2];
      x.font = 'bold 30px Impact, "Arial Black", sans-serif';
      x.fillText(title || rng.pick(['STARBOLT', 'NIGHTJAR', 'TITANESS', 'DR. VOLT']), 10, 42);
      // hero silhouette
      x.fillStyle = pal[2];
      x.beginPath();
      x.arc(W / 2, 120, 22, 0, 7);
      x.fill();
      x.beginPath();
      x.moveTo(W / 2 - 40, 250);
      x.lineTo(W / 2 - 26, 150);
      x.lineTo(W / 2 + 26, 150);
      x.lineTo(W / 2 + 40, 250);
      x.fill();
      x.strokeStyle = pal[1];
      x.lineWidth = 3;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        x.beginPath();
        x.moveTo(W / 2 + Math.cos(a) * 40, 140 + Math.sin(a) * 40);
        x.lineTo(W / 2 + Math.cos(a) * 120, 140 + Math.sin(a) * 120);
        x.stroke();
      }
      x.fillStyle = '#fff';
      x.fillRect(8, 62, 28, 18);
      x.fillStyle = '#000';
      x.font = 'bold 12px monospace';
      x.fillText('#' + rng.int(1, 300), 10, 76);
    } else {
      x.fillStyle = pal[1];
      x.fillRect(0, H * 0.62, W, H * 0.38);
      x.fillStyle = pal[2];
      x.font = 'bold 20px "Courier Prime", monospace';
      x.fillText(title || rng.pick(['RAD RACER', 'SPACE MOP', 'GHOSTWOOD', 'TURBO DUCK']), 10, H * 0.82);
    }
    return toTex(c, { wrap: false });
  });
}

export function screenTex(color = '#1b2a2f') {
  return cached('screen' + color, () => {
    const c = canvas(64, 64), x = c.getContext('2d');
    const g = x.createRadialGradient(24, 20, 4, 32, 32, 50);
    g.addColorStop(0, shade(color, 0.25));
    g.addColorStop(1, shade(color, -0.4));
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return toTex(c, { wrap: false });
  });
}

export function clockFace() {
  return cached('clockface', () => {
    const S = 128;
    const c = canvas(S, S), x = c.getContext('2d');
    x.fillStyle = '#f3ead6';
    x.fillRect(0, 0, S, S);
    x.strokeStyle = '#222';
    x.fillStyle = '#222';
    x.lineWidth = 3;
    x.beginPath();
    x.arc(64, 64, 58, 0, 7);
    x.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      x.fillRect(64 + Math.cos(a) * 48 - 2, 64 + Math.sin(a) * 48 - 2, 4, 4);
    }
    x.lineWidth = 4;
    x.beginPath();
    x.moveTo(64, 64);
    x.lineTo(64, 26);
    x.moveTo(64, 64);
    x.lineTo(92, 72);
    x.stroke();
    return toTex(c, { wrap: false });
  });
}

export function keysTex() {
  return cached('pianokeys', () => {
    const c = canvas(512, 64), x = c.getContext('2d');
    x.fillStyle = '#f4f0e6';
    x.fillRect(0, 0, 512, 64);
    const n = 36, w = 512 / n;
    x.fillStyle = '#999';
    for (let i = 0; i < n; i++) x.fillRect(i * w, 0, 1, 64);
    x.fillStyle = '#151515';
    for (let i = 0; i < n; i++) {
      const k = i % 7;
      if (k === 2 || k === 6) continue;
      x.fillRect(i * w + w * 0.65, 0, w * 0.7, 38);
    }
    return toTex(c, { wrap: false });
  });
}

export function grilleTex() {
  return cached('grille', () => {
    const c = canvas(64, 64), x = c.getContext('2d');
    x.fillStyle = '#2a2622';
    x.fillRect(0, 0, 64, 64);
    x.fillStyle = '#4a443c';
    for (let i = 0; i < 64; i += 4) for (let j = 0; j < 64; j += 4) if ((i + j) % 8 === 0) x.fillRect(i, j, 2, 2);
    return toTex(c, { repeat: [3, 3] });
  });
}

export function stripesTex(colors, n = 8) {
  return cached('stripes' + colors.join() + n, () => {
    const c = canvas(64, 64), x = c.getContext('2d');
    for (let i = 0; i < n; i++) {
      x.fillStyle = colors[i % colors.length];
      x.fillRect(0, (i * 64) / n, 64, 64 / n + 1);
    }
    return toTex(c);
  });
}

export function ballTex(kind) {
  return cached('ball' + kind, () => {
    const c = canvas(256, 128), x = c.getContext('2d');
    if (kind === 'basketball') {
      x.fillStyle = '#d96a2b';
      x.fillRect(0, 0, 256, 128);
      x.strokeStyle = '#2b1608';
      x.lineWidth = 3;
      x.beginPath();
      x.moveTo(0, 64);
      x.lineTo(256, 64);
      x.moveTo(64, 0);
      x.lineTo(64, 128);
      x.moveTo(192, 0);
      x.lineTo(192, 128);
      x.stroke();
      x.beginPath();
      x.ellipse(128, 64, 40, 64, 0, 0, 7);
      x.stroke();
    } else if (kind === 'baseball') {
      x.fillStyle = '#f3efe4';
      x.fillRect(0, 0, 256, 128);
      x.strokeStyle = '#c0392b';
      x.lineWidth = 2.5;
      x.setLineDash([3, 3]);
      x.beginPath();
      for (let i = 0; i <= 256; i += 4) x.lineTo(i, 64 + Math.sin((i / 256) * Math.PI * 4) * 30);
      x.stroke();
    } else if (kind === 'football') {
      x.fillStyle = '#7a3e1d';
      x.fillRect(0, 0, 256, 128);
      x.fillStyle = '#fff';
      x.fillRect(118, 50, 20, 28);
      x.fillStyle = '#7a3e1d';
      for (let i = 0; i < 4; i++) x.fillRect(118, 54 + i * 6, 20, 2);
    } else if (kind === 'globe') {
      x.fillStyle = '#6e9ac0';
      x.fillRect(0, 0, 256, 128);
      x.fillStyle = '#d8c38a';
      const rng = new RNG(4);
      for (let i = 0; i < 9; i++) {
        x.beginPath();
        x.ellipse(rng.range(0, 256), rng.range(20, 108), rng.range(10, 36), rng.range(8, 26), rng.range(0, 3), 0, 7);
        x.fill();
      }
    }
    return toTex(c);
  });
}

// ------------------------------------------------------------------ new places
// old red brick with mortar lines (one texture ≈ 1m × 1m)
export function brick(color = '#8a4a32', key = '') {
  return cached('brick' + color + key, () => {
    const W = 512, H = 512;
    const c = canvas(W, H), x = c.getContext('2d'), rng = new RNG(hashStr(color + 'brk' + key));
    x.fillStyle = shade(color, 0.45);
    x.fillRect(0, 0, W, H);
    const rows = 14, bw = W / 4, bh = H / rows;
    for (let r = 0; r < rows; r++) {
      const off = r % 2 ? bw / 2 : 0;
      for (let k = -1; k < 5; k++) {
        x.fillStyle = shade(color, rng.range(-0.22, 0.14));
        x.fillRect(off + k * bw + 3, r * bh + 3, bw - 6, bh - 6);
      }
    }
    blotches(x, W, H, rng, 26, 'rgba(0,0,0,A)', 30, 120, 0.12);
    blotches(x, W, H, rng, 10, 'rgba(255,250,240,A)', 20, 90, 0.08);
    speckle(x, W, H, rng, 9000, 0.1);
    return toTex(c);
  });
}

// dressed stone blocks, slightly uneven
export function stone(color = '#cfc4ae', key = '') {
  return cached('stone' + color + key, () => {
    const W = 512, H = 512;
    const c = canvas(W, H), x = c.getContext('2d'), rng = new RNG(hashStr(color + 'stn' + key));
    x.fillStyle = shade(color, -0.35);
    x.fillRect(0, 0, W, H);
    const rows = 6, bh = H / rows;
    for (let r = 0; r < rows; r++) {
      let px = r % 2 ? -rng.range(20, 80) : 0;
      while (px < W) {
        const bw = rng.range(90, 170);
        x.fillStyle = shade(color, rng.range(-0.12, 0.1));
        x.fillRect(px + 3, r * bh + 3, bw - 6, bh - 6);
        x.fillStyle = 'rgba(255,255,255,0.08)';
        x.fillRect(px + 3, r * bh + 3, bw - 6, 4);
        px += bw;
      }
    }
    blotches(x, W, H, rng, 30, 'rgba(60,50,30,A)', 20, 100, 0.1);
    speckle(x, W, H, rng, 12000, 0.12);
    return toTex(c);
  });
}

// pale veined marble
export function marble(color = '#eeebe4', key = '') {
  return cached('marble' + color + key, () => {
    const S2 = 512;
    const c = canvas(S2, S2), x = c.getContext('2d'), rng = new RNG(hashStr(color + 'mrb' + key));
    x.fillStyle = color;
    x.fillRect(0, 0, S2, S2);
    blotches(x, S2, S2, rng, 24, 'rgba(120,120,130,A)', 40, 160, 0.06);
    for (let i = 0; i < 9; i++) {
      x.strokeStyle = `rgba(90,90,100,${rng.range(0.12, 0.35)})`;
      x.lineWidth = rng.range(0.6, 2.2);
      x.beginPath();
      let px = rng.range(-50, S2), py = rng.range(0, S2);
      x.moveTo(px, py);
      for (let k = 0; k < 14; k++) {
        px += rng.range(10, 50);
        py += rng.range(-30, 30);
        x.lineTo(px, py);
      }
      x.stroke();
    }
    // tile seams
    x.strokeStyle = 'rgba(0,0,0,0.12)';
    x.lineWidth = 2;
    x.strokeRect(1, 1, S2 - 2, S2 - 2);
    return toTex(c);
  });
}

// brushed steel with a faint seam
export function brushed(color = '#c4c8cc', key = '') {
  return cached('brushed' + color + key, () => {
    const W = 256, H = 256;
    const c = canvas(W, H), x = c.getContext('2d'), rng = new RNG(hashStr(color + 'brs' + key));
    x.fillStyle = color;
    x.fillRect(0, 0, W, H);
    for (let i = 0; i < 500; i++) {
      x.fillStyle = `rgba(${rng.chance(0.5) ? 255 : 0},${rng.chance(0.5) ? 255 : 0},255,${rng.range(0.01, 0.05)})`;
      x.fillRect(0, rng.range(0, H), W, rng.range(0.5, 1.5));
    }
    x.fillStyle = 'rgba(0,0,0,0.25)';
    x.fillRect(0, H / 2 - 1, W, 2);
    return toTex(c);
  });
}

// a glowing neon word on black (for emissive maps)
export function neonTex(text, color = '#ff4fa3', { w = 512, h = 128, size = 80, font = '"Permanent Marker", cursive', key = '' } = {}) {
  return cached('neon' + text + color + key, () => {
    const c = canvas(w, h), x = c.getContext('2d');
    x.fillStyle = '#000';
    x.fillRect(0, 0, w, h);
    x.font = `${size}px ${font}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.shadowColor = color;
    x.shadowBlur = 24;
    x.fillStyle = color;
    x.fillText(text, w / 2, h / 2);
    x.shadowBlur = 8;
    x.fillStyle = '#fff';
    x.globalAlpha = 0.55;
    x.fillText(text, w / 2, h / 2);
    return toTex(c, { wrap: false });
  });
}

export function rugTex(kind) {
  return cached('rug' + kind, () => {
    const W = 512, H = 340;
    const c = canvas(W, H), x = c.getContext('2d'), rng = new RNG(hashStr('rug' + kind));
    if (kind === 'braided') {
      const cols = ['#8a3a22', '#d8c49a', '#2a3a5a', '#6a7a3a', '#b8642a', '#e8dcc0'];
      x.fillStyle = '#00000000';
      x.clearRect(0, 0, W, H);
      for (let i = 0; i < 18; i++) {
        const k = 1 - i / 18;
        x.fillStyle = cols[i % cols.length];
        x.beginPath();
        x.ellipse(W / 2, H / 2, (W / 2) * k, (H / 2) * k, 0, 0, Math.PI * 2);
        x.fill();
      }
      speckle(x, W, H, rng, 6000, 0.12);
    } else if (kind === 'zebra') {
      x.fillStyle = '#f2eee4';
      x.fillRect(0, 0, W, H);
      x.fillStyle = '#1b1a17';
      for (let i = 0; i < 16; i++) {
        const x0 = (i / 16) * W + rng.range(-8, 8);
        x.beginPath();
        x.moveTo(x0, 0);
        for (let y = 0; y <= H; y += 20) x.lineTo(x0 + Math.sin(y * 0.03 + i) * 18 + rng.range(-3, 3), y);
        for (let y = H; y >= 0; y -= 20) x.lineTo(x0 + 10 + Math.sin(y * 0.03 + i + 0.6) * 16, y);
        x.fill();
      }
    } else {
      x.fillStyle = '#7a1a1e';
      x.fillRect(0, 0, W, H);
      x.strokeStyle = '#1e2a4a';
      x.lineWidth = 28;
      x.strokeRect(14, 14, W - 28, H - 28);
      x.strokeStyle = '#d8c08a';
      x.lineWidth = 4;
      x.strokeRect(34, 34, W - 68, H - 68);
      x.strokeRect(8, 8, W - 16, H - 16);
      // medallion
      x.fillStyle = '#1e2a4a';
      x.beginPath();
      x.ellipse(W / 2, H / 2, 80, 60, 0, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = '#d8c08a';
      x.beginPath();
      x.ellipse(W / 2, H / 2, 46, 32, 0, 0, Math.PI * 2);
      x.fill();
      for (let i = 0; i < 40; i++) {
        x.fillStyle = rng.pick(['#d8c08a', '#2a4a3a', '#e8dcc0']);
        const px = rng.range(60, W - 60), py = rng.range(60, H - 60);
        if (Math.hypot((px - W / 2) / 90, (py - H / 2) / 70) < 1) continue;
        x.save();
        x.translate(px, py);
        x.rotate(Math.PI / 4);
        x.fillRect(-5, -5, 10, 10);
        x.restore();
      }
      speckle(x, W, H, rng, 5000, 0.1);
    }
    return toTex(c, { wrap: false });
  });
}
