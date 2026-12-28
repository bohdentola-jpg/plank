// Jerseys, shorts, shoes and socks painted onto canvases at runtime.
import * as THREE from 'three';

export const hex = (c) => new THREE.Color(c);
export function lum(c) { const k = parseInt(c.slice(1), 16); return (0.299 * (k >> 16) + 0.587 * ((k >> 8) & 255) + 0.114 * (k & 255)) / 255; }
export function mix(a, b, t) {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const f = (s) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t);
  return '#' + ((1 << 24) | (f(16) << 16) | (f(8) << 8) | f(0)).toString(16).slice(1);
}
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function tex(c) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export const FONT = '"Barlow Condensed","Oswald","Arial Narrow",Impact,sans-serif';

/** kit = {base, trim, accent, num, pattern, shorts, socks} */
export function teamKit(team, home = true) {
  const [p, s, a] = team.colors;
  if (home) {
    const num = lum(p) > 0.55 ? (lum(s) < 0.4 ? s : '#101418') : '#ffffff';
    return { base: p, trim: s, accent: a || s, num, pattern: team.pattern, shorts: lum(p) > 0.7 ? s : p, socks: s, wm: team.name.toUpperCase() };
  }
  const dark = lum(p) < 0.6 ? p : (lum(s) < 0.6 ? s : '#101418');
  return { base: '#f3f4f2', trim: dark, accent: lum(s) < 0.75 && s !== dark ? s : (a && lum(a) < 0.75 ? a : p), num: dark, pattern: team.pattern, shorts: '#f3f4f2', socks: '#f3f4f2', wm: team.name.toUpperCase() };
}

function pattern(g, k, x, y, w, h, back) {
  g.fillStyle = k.base; g.fillRect(x, y, w, h);
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  const t = k.trim, a = k.accent;
  switch (k.pattern) {
    case 'fade': {
      const l = g.createLinearGradient(0, y + h * 0.45, 0, y + h); l.addColorStop(0, k.base + '00'); l.addColorStop(1, t);
      g.fillStyle = l; g.fillRect(x, y, w, h);
      g.fillStyle = a; for (let i = 0; i < 60; i++) { const px = x + ((i * 97) % 100) / 100 * w, s = 3 + (i * 37 % 9); g.globalAlpha = .35; g.fillRect(px, y + h * (.55 + ((i * 53) % 45) / 100), s, s * 4); }
      break;
    }
    case 'hoops': g.fillStyle = t; for (let i = 0; i < 3; i++) g.fillRect(x, y + h * (.60 + i * .13), w, h * .06); break;
    case 'sash': g.fillStyle = t; g.beginPath(); g.moveTo(x, y + h * (back ? .2 : .75)); g.lineTo(x + w, y + h * (back ? .75 : .2)); g.lineTo(x + w, y + h * (back ? .95 : .4)); g.lineTo(x, y + h * (back ? .4 : .95)); g.fill();
      g.strokeStyle = a; g.lineWidth = 7; g.stroke(); break;
    case 'sides': g.fillStyle = t; g.fillRect(x, y, w * .14, h); g.fillRect(x + w * .86, y, w * .14, h); g.fillStyle = a; g.fillRect(x + w * .14, y, 7, h); g.fillRect(x + w * .86 - 7, y, 7, h); break;
    case 'chevron': for (let i = 0; i < 2; i++) { g.strokeStyle = i ? a : t; g.lineWidth = i ? 12 : 40; g.beginPath(); g.moveTo(x, y + h * (.18 + i * .09)); g.lineTo(x + w / 2, y + h * (.34 + i * .09)); g.lineTo(x + w, y + h * (.18 + i * .09)); g.stroke(); } break;
    case 'peaks': g.fillStyle = t; g.beginPath(); g.moveTo(x, y + h); for (let i = 0; i <= 8; i++) g.lineTo(x + w * i / 8, y + h * (i % 2 ? .62 : .84) + ((i * 31) % 5) * 5); g.lineTo(x + w, y + h); g.fill();
      g.globalAlpha = .5; g.fillStyle = a; g.beginPath(); g.moveTo(x, y + h); for (let i = 0; i <= 6; i++) g.lineTo(x + w * i / 6, y + h * (i % 2 ? .78 : .92)); g.lineTo(x + w, y + h); g.fill(); break;
    case 'waves': g.strokeStyle = t; g.lineWidth = 14; for (let i = 0; i < 5; i++) { g.beginPath(); for (let u = 0; u <= 40; u++) { const px = x + w * u / 40, py = y + h * (.55 + i * .1) + Math.sin(u * .45 + i) * 14; u ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); g.strokeStyle = i % 2 ? t : a; } break;
    case 'half': g.fillStyle = t; g.fillRect(x, y + h * .58, w, h * .42); g.fillStyle = a; g.fillRect(x, y + h * .565, w, 9); break;
    default: break;
  }
  g.restore();
}

export function jerseyTexture(k, num, name) {
  const c = cv(1024, 1024), g = c.getContext('2d'); const H = 758;
  pattern(g, k, 0, 0, 512, H, false); pattern(g, k, 512, 0, 512, H, true);
  // sleeves + cuffs
  g.fillStyle = ['sides', 'half'].includes(k.pattern) ? k.trim : k.base; g.fillRect(0, H, 1024, 1024 - H);
  g.fillStyle = k.trim; g.fillRect(0, 965, 1024, 59); g.fillStyle = k.accent; g.fillRect(0, 951, 1024, 10);
  // collar
  g.fillStyle = k.trim; g.beginPath(); g.ellipse(256, 0, 112, 100, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(768, 0, 118, 40, 0, 0, 7); g.fill();
  const out = mix(k.base, lum(k.num) > .5 ? '#000000' : '#ffffff', .55);
  const put = (s, x, y, px, max) => {
    g.font = `800 ${px}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const w = g.measureText(s).width; g.save(); g.translate(x, y); if (w > max) g.scale(max / w, 1);
    g.lineWidth = px * .09; g.strokeStyle = out; g.strokeText(s, 0, 0); g.fillStyle = k.num; g.fillText(s, 0, 0); g.restore();
  };
  put(k.wm, 256, 268, 92, 300); put(String(num), 256, 392, 150, 200);
  if (name) put(name.toUpperCase(), 768, 140, 66, 310);
  put(String(num), 768, 320, 280, 300);
  return tex(c);
}

export function shortsTexture(k, num) {
  const c = cv(512, 256), g = c.getContext('2d');
  g.fillStyle = k.shorts; g.fillRect(0, 0, 512, 256);
  const line = k.shorts === k.trim ? k.accent : k.trim;
  g.fillStyle = line; for (const x of [0, 236, 256, 492]) g.fillRect(x, 0, 20, 256); g.fillRect(0, 244, 512, 12);
  g.fillStyle = lum(k.shorts) > .55 ? '#15181c' : '#ffffff'; g.font = `800 52px ${FONT}`; g.textAlign = 'center'; g.fillText(String(num), 172, 200);
  return tex(c);
}

export function shoeTexture(img, k, shoe = '#ffffff') {
  const c = cv(512, 512), g = c.getContext('2d');
  g.drawImage(img, 0, 0, 512, 512); g.globalCompositeOperation = 'multiply'; g.fillStyle = shoe; g.fillRect(0, 0, 512, 512); g.globalCompositeOperation = 'source-over';
  g.fillStyle = k.socks; g.fillRect(388, 432, 124, 80); g.fillStyle = k.accent; g.fillRect(388, 446, 124, 8); g.fillRect(388, 462, 124, 8);
  return tex(c);
}
