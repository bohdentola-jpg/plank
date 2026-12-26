// Surface look: one shader paints every character. Colour per body part, crisp uniform art from a
// canvas, species skin patterns, animated eyes + mouth, and the soft cartoon lighting.
import * as THREE from 'three';
import { canvas, hex2rgb, ink, shade, mix, luma } from '../core/util.js';

const lin = h => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b); };
const PATTERN = { none: 0, spots: 1, stripes: 2, belly: 3, scales: 4, rust: 5, circuit: 6, lava: 7, freckles: 8, fur: 9, bands: 10, marble: 11 };

const mouthCache = new Map();
// 4x2 atlas: 0 smile 1 grin 2 open 3 grit 4 sad 5 "oh" 6 smirk 7 yell
export function mouthAtlas(style, col) {
  const key = style + col; if (mouthCache.has(key)) return mouthCache.get(key);
  const S = 256, dark = '#3a0d1c', line = shade(col, -.72);
  const cv = canvas(S * 4, S * 2, ctx => {
    ctx.lineCap = ctx.lineJoin = 'round';
    const cell = (i, fn) => { ctx.save(); ctx.beginPath(); ctx.rect(i % 4 * S, (i / 4 | 0) * S, S, S); ctx.clip(); ctx.translate(i % 4 * S + S / 2, (i / 4 | 0) * S + S / 2); ctx.lineWidth = 11; ctx.strokeStyle = line; fn(); ctx.restore(); };
    const teeth = (path, up = true, fangs) => { ctx.save(); path(); ctx.clip(); ctx.fillStyle = dark; ctx.fillRect(-S, -S, 2 * S, 2 * S); ctx.fillStyle = '#e8596b'; ctx.beginPath(); ctx.ellipse(0, 78, 58, 40, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fffdf3';
      if (fangs) { for (let x = -100; x <= 100; x += 34) { ctx.beginPath(); ctx.moveTo(x - 17, -90); ctx.lineTo(x, 8 - Math.abs(x) * .2); ctx.lineTo(x + 17, -90); ctx.fill(); } ctx.fillRect(-S, -S, 2 * S, S - 42); } else if (up) { ctx.fillRect(-S, -S, 2 * S, S - 8); }
      ctx.restore(); path(); ctx.stroke(); };
    const fang = style === 'fangs', robo = style === 'robot';
    const D = (w, y0, y1) => () => { ctx.beginPath(); ctx.moveTo(-w, y0); ctx.quadraticCurveTo(0, y0 + 16, w, y0); ctx.quadraticCurveTo(w * .86, y1, 0, y1); ctx.quadraticCurveTo(-w * .86, y1, -w, y0); ctx.closePath(); };
    const curve = (w, y, c) => { ctx.beginPath(); ctx.moveTo(-w, y); ctx.quadraticCurveTo(0, y + c, w, y); ctx.stroke(); };
    if (robo) {
      const grill = (h, amp = 0) => { ctx.fillStyle = '#15202e'; ctx.beginPath(); ctx.roundRect(-88, -h / 2, 176, h, 14); ctx.fill(); ctx.stroke(); ctx.strokeStyle = '#7dffb0'; ctx.lineWidth = 9; ctx.beginPath(); for (let x = -70; x <= 70; x += 5) { const y = Math.sin(x * .11) * amp + (amp ? 0 : 0); x === -70 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke(); };
      [[50, 6], [64, 14], [96, 30], [50, 0], [46, -5], [90, 34], [54, 10], [110, 40]].forEach((g, i) => cell(i, () => { grill(...g); if (i === 0 || i === 1) { ctx.strokeStyle = '#7dffb0'; } }));
    } else {
      cell(0, () => { ctx.lineWidth = 13; curve(66, -12, 60); });
      cell(1, () => teeth(D(86, -26, 66), true, fang));
      cell(2, () => teeth(D(62, -30, 80), true, fang));
      cell(3, () => { ctx.beginPath(); ctx.roundRect(-82, -30, 164, 58, 26); ctx.fillStyle = '#fffdf3'; ctx.fill(); ctx.stroke(); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-78, 0); ctx.lineTo(78, 0); for (let x = -52; x <= 52; x += 26) { ctx.moveTo(x, -26); ctx.lineTo(x, 24); } ctx.stroke(); });
      cell(4, () => { ctx.lineWidth = 13; curve(58, 26, -52); });
      cell(5, () => { ctx.beginPath(); ctx.ellipse(0, 6, 32, 42, 0, 0, 7); ctx.fillStyle = dark; ctx.fill(); ctx.stroke(); });
      cell(6, () => { ctx.lineWidth = 13; ctx.beginPath(); ctx.moveTo(-50, 12); ctx.quadraticCurveTo(20, 30, 66, -22); ctx.stroke(); });
      cell(7, () => teeth(D(78, -52, 98), true, fang));
    }
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.anisotropy = 4;
  mouthCache.set(key, t); return t;
}

// left half = front of jersey, right half = back
export function jerseyTexture(u, num, name = '') {
  const W = 1024, H = 512, cv = canvas(W, H, ctx => {
    for (const back of [0, 1]) {
      ctx.save(); ctx.beginPath(); ctx.rect(back * 512, 0, 512, 512); ctx.clip(); ctx.translate(back * 512, 0);
      ctx.fillStyle = u.jersey; ctx.fillRect(0, 0, 512, 512);
      const s = u.style ?? 'classic', a = u.trim, b = u.accent;
      if (s === 'hoops') { ctx.fillStyle = a; for (let y = 60; y < 512; y += 120) ctx.fillRect(0, y, 512, 54); }
      if (s === 'pin') { ctx.fillStyle = a; for (let x = 14; x < 512; x += 44) ctx.fillRect(x, 0, 8, 512); }
      if (s === 'split') { ctx.fillStyle = a; ctx.fillRect(back ? 0 : 256, 0, 256, 512); }
      if (s === 'sash') { ctx.fillStyle = a; ctx.save(); ctx.translate(256, 256); ctx.rotate(back ? .7 : -.7); ctx.fillRect(-500, -58, 1000, 116); ctx.restore(); }
      if (s === 'chev') { ctx.fillStyle = a; for (const y of [250, 350]) { ctx.beginPath(); ctx.moveTo(0, y - 90); ctx.lineTo(256, y + 60); ctx.lineTo(512, y - 90); ctx.lineTo(512, y - 40); ctx.lineTo(256, y + 110); ctx.lineTo(0, y - 40); ctx.fill(); } }
      if (s === 'zig') { ctx.fillStyle = a; ctx.beginPath(); ctx.moveTo(0, 512); for (let x = 0; x <= 512; x += 64) ctx.lineTo(x, (x / 64) % 2 ? 330 : 420); ctx.lineTo(512, 512); ctx.fill(); }
      if (s === 'side' || s === 'classic') { ctx.fillStyle = a; ctx.beginPath(); ctx.moveTo(0, 170); ctx.quadraticCurveTo(110, 330, 70, 512); ctx.lineTo(0, 512); ctx.fill(); ctx.beginPath(); ctx.moveTo(512, 170); ctx.quadraticCurveTo(402, 330, 442, 512); ctx.lineTo(512, 512); ctx.fill(); }
      if (s === 'yoke') { ctx.fillStyle = a; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(512, 0); ctx.lineTo(512, 120); ctx.quadraticCurveTo(256, 210, 0, 120); ctx.fill(); }
      if (s === 'dots') { ctx.fillStyle = a; for (let y = 20; y < 512; y += 56) for (let x = (y / 56 | 0) % 2 * 32; x < 520; x += 64) { ctx.beginPath(); ctx.arc(x, y, 13, 0, 7); ctx.fill(); } }
      if (s === 'grad') { const g = ctx.createLinearGradient(0, 90, 0, 460); g.addColorStop(0, u.jersey); g.addColorStop(1, a); ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512); }
      if (s === 'suit') { ctx.fillStyle = '#f7f4ee'; if (!back) { ctx.beginPath(); ctx.moveTo(196, 0); ctx.lineTo(316, 0); ctx.lineTo(256, 300); ctx.fill(); } }
      if (num !== undefined && num !== null && num !== '') {
        const fs = back ? 300 : 250, cy = back ? 285 : 262;
        ctx.font = `700 ${fs}px Fredoka, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
        ctx.save(); ctx.translate(256, cy); ctx.scale(back ? 1 : 1, 1.06);
        ctx.lineWidth = 30; ctx.strokeStyle = b; ctx.strokeText(num, 0, 0); ctx.fillStyle = u.number ?? '#fff'; ctx.fillText(num, 0, 0); ctx.restore();
        if (back && name) { ctx.font = '700 62px Fredoka, sans-serif'; ctx.lineWidth = 12; ctx.strokeStyle = b; ctx.strokeText(name.toUpperCase().slice(0, 10), 256, 92, 330); ctx.fillStyle = u.number ?? '#fff'; ctx.fillText(name.toUpperCase().slice(0, 10), 256, 92, 330); }
      }
      ctx.restore();
    }
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

const emblems = new Map();
export function emblemTexture(team) {
  const key = team.id + (team.icon ?? '') + team.uni.trim + team.uni.helmet; if (emblems.has(key)) return emblems.get(key);
  const cv = canvas(256, 256, ctx => { drawEmblem(ctx, team, 128, 128, 104); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; emblems.set(key, t); return t;
}
export function drawEmblem(ctx, team, x, y, r, plain) {
  const u = team.uni; ctx.save(); ctx.translate(x, y); ctx.scale(r / 100, r / 100);
  if (!plain) { ctx.beginPath(); ctx.arc(0, 0, 96, 0, 7); ctx.fillStyle = u.accent; ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, 82, 0, 7); ctx.fillStyle = u.trim; ctx.fill(); }
  ctx.fillStyle = plain ? u.trim : ink(u.trim) === '#ffffff' ? '#ffffff' : u.accent; ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 12; ctx.lineCap = ctx.lineJoin = 'round';
  EMBLEM[team.icon]?.(ctx) ?? 0; ctx.restore();
}
const poly = (c, pts) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.fill(); };
const cut2 = (c, f) => { c.save(); c.globalCompositeOperation = 'destination-out'; f(); c.restore(); };
const circ = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
export const EMBLEM = {
  paw: c => { circ(c, 0, 20, 30); [[-38, -8], [-15, -36], [15, -36], [38, -8]].forEach(p => circ(c, ...p, 14)); },
  star: c => poly(c, [...Array(10)].map((_, i) => [Math.sin(i * Math.PI / 5) * (i % 2 ? 26 : 60), -Math.cos(i * Math.PI / 5) * (i % 2 ? 26 : 60)])),
  cheese: c => { poly(c, [[-58, 30], [50, -34], [58, 30]]); cut2(c, () => { circ(c, -8, 16, 10); circ(c, 30, 4, 12); circ(c, 30, 28, 6); }); },
  gear: c => { for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * Math.PI / 4); c.fillRect(-12, -60, 24, 30); c.restore(); } circ(c, 0, 0, 42); cut2(c, () => circ(c, 0, 0, 17)); },
  tentacle: c => { c.lineWidth = 20; c.beginPath(); c.arc(0, 4, 40, 2.4, 7.6); c.arc(6, 4, 18, 1.3, 4.6); c.stroke(); circ(c, -36, 38, 12); },
  flake: c => { for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * Math.PI / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -56); c.moveTo(-18, -48); c.lineTo(0, -30); c.lineTo(18, -48); c.stroke(); c.restore(); } },
  shroom: c => { c.beginPath(); c.arc(0, 0, 54, Math.PI, 0); c.closePath(); c.fill(); c.fillRect(-18, 0, 36, 46); cut2(c, () => { circ(c, -20, -20, 10); circ(c, 16, -28, 12); }); },
  donut: c => { circ(c, 0, 0, 56); cut2(c, () => { circ(c, 0, 0, 20); for (const [x, y, a] of [[-32, -20, .4], [28, -28, 2], [36, 16, 1], [-24, 34, 2.4]]) { c.save(); c.translate(x, y); c.rotate(a); c.fillRect(-10, -4, 20, 8); c.restore(); } }); },
  flame: c => { c.beginPath(); c.moveTo(0, -64); c.bezierCurveTo(48, -20, 50, 10, 40, 34); c.bezierCurveTo(24, 66, -24, 66, -40, 34); c.bezierCurveTo(-50, 6, -26, -6, -22, -30); c.bezierCurveTo(-6, -20, 4, -40, 0, -64); c.fill(); cut2(c, () => { c.beginPath(); c.ellipse(2, 34, 14, 20, 0, 0, 7); c.fill(); }); },
  bolt: c => poly(c, [[14, -66], [-40, 8], [-6, 8], [-16, 66], [40, -14], [6, -14]]),
  bee: c => { c.beginPath(); c.ellipse(0, 10, 32, 46, 0, 0, 7); c.fill(); cut2(c, () => { c.fillRect(-40, -4, 80, 11); c.fillRect(-40, 20, 80, 11); }); c.beginPath(); c.ellipse(-40, -24, 26, 16, .6, 0, 7); c.ellipse(40, -24, 26, 16, -.6, 0, 7); c.fill(); },
  pyramid: c => { poly(c, [[0, -54], [60, 44], [-60, 44]]); cut2(c, () => { c.lineWidth = 6; c.beginPath(); c.moveTo(0, -54); c.lineTo(14, 44); c.moveTo(-40, 12); c.lineTo(40, 12); c.stroke(); }); },
  ghost: c => { c.beginPath(); c.arc(0, -10, 42, Math.PI, 0); c.lineTo(42, 54); c.lineTo(22, 36); c.lineTo(0, 54); c.lineTo(-22, 36); c.lineTo(-42, 54); c.closePath(); c.fill(); cut2(c, () => { circ(c, -15, -10, 8); circ(c, 15, -10, 8); c.beginPath(); c.ellipse(0, 14, 9, 13, 0, 0, 7); c.fill(); }); },
  feather: c => { c.save(); c.rotate(.7); c.beginPath(); c.ellipse(0, -6, 22, 58, 0, 0, 7); c.fill(); c.fillRect(-4, 40, 8, 34); cut2(c, () => { c.lineWidth = 5; c.beginPath(); c.moveTo(0, -56); c.lineTo(0, 50); c.moveTo(0, 0); c.lineTo(24, -20); c.moveTo(0, 20); c.lineTo(-24, 0); c.stroke(); }); c.restore(); },
  key: c => { c.lineWidth = 16; c.beginPath(); c.arc(-26, -10, 22, 0, 7); c.stroke(); c.beginPath(); c.arc(26, -10, 22, 0, 7); c.stroke(); c.fillRect(-8, -6, 16, 64); },
  bone: c => { c.save(); c.rotate(-.7); c.fillRect(-40, -11, 80, 22); [[-44, -13], [-44, 13], [44, -13], [44, 13]].forEach(p => circ(c, ...p, 17)); c.restore(); },
  book: c => { poly(c, [[0, -30], [-58, -44], [-58, 34], [0, 50]]); poly(c, [[0, -30], [58, -44], [58, 34], [0, 50]]); cut2(c, () => { c.lineWidth = 6; c.beginPath(); c.moveTo(0, -30); c.lineTo(0, 50); c.moveTo(-46, -18); c.lineTo(-14, -8); c.moveTo(14, -8); c.lineTo(46, -18); c.moveTo(-46, 4); c.lineTo(-14, 14); c.moveTo(14, 14); c.lineTo(46, 4); c.stroke(); }); },
  disco: c => { circ(c, 0, 6, 50); c.fillRect(-4, -66, 8, 30); cut2(c, () => { c.lineWidth = 5; for (const x of [-24, 0, 24]) { c.beginPath(); c.ellipse(0, 6, Math.abs(x) || .1, 50, 0, 0, 7); c.stroke(); } for (const y of [-18, 6, 30]) { c.beginPath(); c.moveTo(-50, y); c.lineTo(50, y); c.stroke(); } }); },
  flower: c => { for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * Math.PI / 3); c.beginPath(); c.ellipse(0, -36, 17, 25, 0, 0, 7); c.fill(); c.restore(); } cut2(c, () => circ(c, 0, 0, 19)); circ(c, 0, 0, 13); },
  stamp: c => { c.fillRect(-46, 26, 92, 20); poly(c, [[-14, 26], [14, 26], [10, -16], [-10, -16]]); circ(c, 0, -34, 24); c.fillRect(-36, 52, 72, 6); },
  gem: c => { poly(c, [[-34, -44], [34, -44], [60, -10], [0, 58], [-60, -10]]); cut2(c, () => { c.lineWidth = 5; c.beginPath(); c.moveTo(-60, -10); c.lineTo(60, -10); c.moveTo(-34, -44); c.lineTo(-18, -10); c.lineTo(0, 58); c.lineTo(18, -10); c.lineTo(34, -44); c.stroke(); }); },
  frog: c => { circ(c, -28, -28, 20); circ(c, 28, -28, 20); c.beginPath(); c.ellipse(0, 8, 56, 40, 0, 0, 7); c.fill(); cut2(c, () => { circ(c, -28, -30, 9); circ(c, 28, -30, 9); c.lineWidth = 7; c.beginPath(); c.arc(0, -6, 38, .5, 2.64); c.stroke(); }); },
  invader: c => { ['00100100', '00011000', '00111100', '01011010', '11111111', '10111101', '10100101', '00100100'].forEach((r, y) => [...r].forEach((v, x) => v === '1' && c.fillRect(-56 + x * 14, -56 + y * 14, 14.6, 14.6))); },
  shield: c => { c.beginPath(); c.moveTo(-46, -50); c.lineTo(46, -50); c.lineTo(46, 0); c.quadraticCurveTo(40, 40, 0, 62); c.quadraticCurveTo(-40, 40, -46, 0); c.closePath(); c.fill(); cut2(c, () => { c.fillRect(-6, -50, 12, 112); c.fillRect(-46, -14, 92, 12); }); },
  bat: c => { c.beginPath(); c.moveTo(0, 40); c.quadraticCurveTo(-14, 10, -34, 22); c.quadraticCurveTo(-40, 0, -66, 6); c.quadraticCurveTo(-56, -40, -16, -30); c.lineTo(-13, -50); c.lineTo(0, -36); c.lineTo(13, -50); c.lineTo(16, -30); c.quadraticCurveTo(56, -40, 66, 6); c.quadraticCurveTo(40, 0, 34, 22); c.quadraticCurveTo(14, 10, 0, 40); c.fill(); },
  coin: c => { circ(c, 0, 0, 56); cut2(c, () => { c.lineWidth = 6; c.beginPath(); c.arc(0, 0, 44, 0, 7); c.stroke(); c.font = '700 80px Fredoka'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('G', 0, 4); }); },
  hole: c => { circ(c, 0, 0, 54); cut2(c, () => circ(c, 0, 0, 34)); circ(c, 0, 0, 14); },
  ufo: c => { c.beginPath(); c.ellipse(0, 6, 62, 20, 0, 0, 7); c.fill(); c.beginPath(); c.arc(0, -2, 28, Math.PI, 0); c.fill(); poly(c, [[-18, 28], [18, 28], [34, 62], [-34, 62]]); cut2(c, () => { [-34, 0, 34].forEach(x => circ(c, x, 8, 6)); }); },
  house: c => { poly(c, [[0, -56], [60, -4], [44, -4], [44, 50], [-44, 50], [-44, -4], [-60, -4]]); cut2(c, () => { c.fillRect(-12, 14, 24, 36); c.fillRect(20, 4, 14, 14); }); },
};

const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 0]), 1, 1); white.needsUpdate = true;
export const rimLight = { value: new THREE.Color('#bcd8ff') }, rimPower = { value: .55 };

export function characterMaterial(dna, uni, D, opt = {}) {
  const sk = dna.skin, u = uni, m = new THREE.MeshStandardMaterial({ roughness: .6, metalness: 0, envMapIntensity: opt.env ?? .55, side: dna.style === 'voxel' ? THREE.FrontSide : THREE.FrontSide });
  const C = [sk.a, u.jersey, u.pants, u.sock, u.shoe, u.glove, u.helmet, u.mask, dna.eyes?.white ?? '#ffffff', dna.hair?.c ?? sk.b, u.accent, dna.horn ?? '#f3e3b6', dna.glow ?? '#7dffea', dna.dark ?? '#1d1a2b', u.trim, dna.browC ?? dna.hair?.c ?? shade(sk.b, -.5), sk.b, dna.cloth ?? u.accent, '#f2b63a', u.jersey].map(lin);
  C[10] = lin(dna.accent ?? u.accent);
  const R = [sk.rough ?? .62, .74, .7, .85, .4, .55, .16, .3, .08, .8, dna.accentRough ?? .5, .35, .4, .3, .5, .85, sk.rough ?? .62, .75, .25, .7];
  const M = new Array(20).fill(0); M[7] = .5; M[18] = .85; M[0] = M[16] = sk.metal ?? 0; M[6] = u.chrome ?? .05;
  const S = {
    uCol: { value: C }, uRgh: { value: R }, uMet: { value: M }, uJersey: { value: opt.jersey ?? white }, uEmblem: { value: opt.emblem ?? white }, uHasEmblem: { value: opt.emblem ? 1 : 0 },
    uMouth: { value: mouthAtlas(dna.mouthStyle ?? 'std', sk.a) }, uMouthR: { value: new THREE.Vector4(0, D.HC[1] + (dna.mouth?.y ?? -.45) * D.hr, (dna.mouth?.w ?? .62) * D.hr, (dna.mouth?.w ?? .62) * D.hr) }, uHasMouth: { value: dna.mouth === false ? 0 : 1 },
    uFace: { value: new THREE.Vector4(0, 0, .08, 0) }, uLid: { value: 0 }, uIris: { value: lin(dna.eyes?.iris ?? '#3b2314') }, uEyeS: { value: new THREE.Vector4({ round: 0, slit: 1, dot: 2, star: 3, screen: 4, goat: 5, swirl: 6, glow: 7, goggle: 0 }[dna.eyes?.style ?? 'round'] ?? 0, dna.eyes?.pupil ?? .5, dna.eyes?.irisR ?? .68, 0) },
    uPat: { value: new THREE.Vector4(PATTERN[sk.pattern ?? 'none'], sk.scale ?? 1, sk.amt ?? 1, dna.seed ?? 1) }, uSkinC: { value: lin(sk.c ?? sk.b) },
    uTor: { value: new THREE.Vector4(D.w, D.hipY, D.neck, D.sx) }, uArm: { value: new THREE.Vector4(D.sx, D.sy, D.arm * .74, u.sleeve === 'plain' ? 0 : 1) }, uLeg: { value: new THREE.Vector4(D.lx, D.knee, D.ankle, D.hipY) }, uHead: { value: new THREE.Vector4(...D.HC, D.hr) },
    uTrimC: { value: lin(u.trim) }, uAccC: { value: lin(u.accent) }, uFx: { value: new THREE.Vector4(dna.fresnel ?? 0, dna.sss ?? .35, u.glow ?? 0, 0) }, uTime: { value: 0 }, uRim: rimLight, uRimP: rimPower, uFlash: { value: new THREE.Vector4(1, 1, 1, 0) }, uHStripe: { value: { none: 0, single: 1, double: 2, wide: 3, flames: 4 }[u.hstripe ?? 'single'] ?? 1 }, uCiv: { value: opt.civ ? 1 : 0 }, uGhost: { value: dna.ghost ?? 0 },
  };
  m.userData.u = S;
  if (dna.ghost) { m.transparent = true; m.opacity = 1; }
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, S);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPart; varying float vPart; varying vec3 vRest; varying vec3 vRN; varying vec2 vEyeUv;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart=aPart; vRest=position; vRN=normal; vEyeUv=uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying float vPart; varying vec3 vRest; varying vec3 vRN; varying vec2 vEyeUv;
uniform vec3 uCol[20]; uniform float uRgh[20]; uniform float uMet[20]; uniform sampler2D uJersey,uEmblem,uMouth; uniform float uHasEmblem,uHasMouth,uLid,uTime,uHStripe,uRimP,uCiv,uGhost; uniform vec4 uMouthR,uFace,uEyeS,uPat,uTor,uArm,uLeg,uHead,uFx,uFlash; uniform vec3 uIris,uSkinC,uTrimC,uAccC,uRim;
float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float vor(vec3 x){vec3 i=floor(x),f=fract(x);float d=9.;for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int c=-1;c<=1;c++){vec3 g=vec3(a,b,c);vec3 o=vec3(h31(i+g),h31(i+g+7.7),h31(i+g+3.3));d=min(d,length(g+o-f));}return d;}
float aa(float e,float x){float w=fwidth(x)*.8+1e-5;return smoothstep(e-w,e+w,x);}
vec3 gGlow; 
vec3 skinPaint(vec3 a,vec3 b){vec3 p=vRest;float s=uPat.y,t=uPat.z;int k=int(uPat.x+.5);vec3 c=a;
 if(k==1){float v=vor(p*7.*s+uPat.w);c=mix(uSkinC,a,aa(.42*t,v));}
 else if(k==2){float v=sin((p.y*26.+n3(p*6.)*5.)*s+p.z*6.);c=mix(a,uSkinC,aa(.55,v)*t);}
 else if(k==3){float v=smoothstep(.0,.35,vRN.z-.25)*smoothstep(.1,-.45,(p.y-uHead.y)/uHead.w);c=mix(a,uSkinC,v*t);}
 else if(k==4){float v=vor(p*22.*s);c=mix(a,uSkinC,smoothstep(.45,.75,v)*.55*t);}
 else if(k==5){float v=n3(p*9.*s)+n3(p*21.)*.4;c=mix(a,uSkinC,aa(.86,v)*t);float l=min(abs(fract(p.y*4.6)-.5),abs(fract(p.x*4.+.5)-.5));c*=mix(.72,1.,aa(.02,l));}
 else if(k==6){vec3 q=abs(fract(p*5.*s)-.5);float l=min(q.x,min(q.y,q.z));float on=step(.45,h31(floor(p*5.*s)));c=mix(uSkinC,a,max(aa(.045,l),1.-on));gGlow+=uSkinC*(1.-aa(.045,l))*on*.8;}
 else if(k==7){float v=vor(p*6.*s);float e=smoothstep(.62,.8,v+n3(p*14.)*.12);c=mix(a,uSkinC,e*.7);gGlow+=uSkinC*e*(.75+.25*sin(uTime*2.+p.y*8.))*t;}
 else if(k==8){float v=vor(p*26.*s);float m=smoothstep(.55,.2,length((p-uHead.xyz)/uHead.w-vec3(0.,-.15,.8)));c=mix(a,uSkinC,(1.-smoothstep(.2,.3,v))*m*t*.7);}
 else if(k==9){float v=n3(vec3(p.x*40.,p.y*14.,p.z*40.)*s);c=mix(a,uSkinC,v*.5*t);}
 else if(k==10){float v=fract(p.y*7.*s);c=mix(a,uSkinC,aa(.5,v)*(1.-aa(.97,v))*t);}
 else if(k==11){float v=abs(sin(p.x*9.*s+n3(p*7.*s)*7.+p.y*5.));c=mix(uSkinC,a,smoothstep(.0,.35,v));}
 return c;}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
 int pid=int(vPart+.5); vec3 col=uCol[pid]; float pr=uRgh[pid], pm=uMet[pid]; gGlow=vec3(0.); float ax=abs(vRest.x); vec3 hp=(vRest-uHead.xyz)/uHead.w;
 if(pid==0||pid==16){ col=pid==0?skinPaint(uCol[0],uCol[16]):uCol[16];
   if(uHasMouth>.5&&vRN.z>.02&&vRest.y<uHead.y+uHead.w*.2){vec2 q=(vRest.xy-uMouthR.xy)/uMouthR.zw; if(abs(q.x)<.5&&abs(q.y)<.5){float ix=mod(uFace.w,4.),iy=floor(uFace.w/4.);vec2 muv=vec2((q.x+.5+ix)*.25,(q.y+.5+(1.-iy))*.5);vec4 m4=texture2D(uMouth,muv);col=mix(col,m4.rgb,m4.a);pr=mix(pr,.3,m4.a);}}
   if(uFx.w<.5&&pid==0){float bl=smoothstep(.42,.1,length(vec2(abs(hp.x)-.58,(hp.y+.28)*1.2)))*step(0.,hp.z)*step(-.7,hp.y);col=mix(col,col*vec3(1.12,.72,.72),bl*.38);}
 }
 if(pid==1){ float along=(ax-uArm.x)*.7033+(vRest.y-uArm.y)*-.7109; float prp=(ax-uArm.x)*.7109+(vRest.y-uArm.y)*.7033; float slv=abs(prp)<.14?along/uArm.z:-1.;
   float hw=.36*uTor.x+.02; vec2 q=vec2(vRest.x/(hw*2.)+.5,(vRest.y-uTor.y)/(uTor.z+.05-uTor.y));
   bool back=vRN.z<0.; vec2 uvj=vec2((back?1.-q.x:q.x)*.5+(back?.5:0.),q.y); uvj.x=clamp(uvj.x,back?.503:.003,back?.997:.497);
   vec2 dx=dFdx(vRest.xy)/vec2(hw*4.,uTor.z+.05-uTor.y),dy=dFdy(vRest.xy)/vec2(hw*4.,uTor.z+.05-uTor.y);
   vec3 jc=textureGrad(uJersey,uvj,dx,dy).rgb; float onS=aa(.02,slv); jc=mix(jc,uCol[1],onS);
   if(uArm.w>.5&&uCiv<.5){ float st=aa(.42,slv)*(1.-aa(.58,slv))+aa(.72,slv)*(1.-aa(.86,slv)); jc=mix(jc,uTrimC,clamp(st,0.,1.)); }
   jc=mix(jc,uAccC,aa(uTor.y+.055,-vRest.y+2.*(uTor.y+.055)+.012)*(1.-uCiv)); 
   jc*=.94+.06*sin(vRest.x*420.)*sin(vRest.y*420.); col=jc; }
 if(pid==2&&uCiv<.5){ float side=vRN.x*sign(vRest.x); float st=aa(.0,.032-abs(vRest.z+.002))*aa(.55,side); float ed=aa(.0,.052-abs(vRest.z+.002))*aa(.55,side); col=mix(col,uAccC,ed); col=mix(col,uTrimC,st); }
 if(pid==3){ float y=(vRest.y-uLeg.z)/(uLeg.y-uLeg.z); float st=aa(.62,y)*(1.-aa(.78,y)); col=mix(col,uTrimC,st); float s2=aa(.86,y)*(1.-aa(.95,y)); col=mix(col,uAccC,s2);}
 if(pid==4){ float y=vRest.y; col=mix(vec3(.96),col,aa(.03,y)); float sw=aa(0.,.016-abs(y-.075-(vRest.z-.05)*.45))*aa(-.03,vRest.z)*(1.-aa(.16,vRest.z))*step(.35,abs(vRN.x)); col=mix(col,uTrimC,sw); if(vRN.y>.35&&vRest.z>.02&&vRest.z<.17){float lc=abs(fract(vRest.z*28.)-.5);float lx=abs(abs(vRest.x)-uLeg.x);if(lx<.035)col=mix(col,vec3(.97),aa(0.,.18-lc));} }
 if(pid==6){ float hx=abs(hp.x); if(uHStripe>.5&&vRN.y>-.6){ if(uHStripe<1.5)col=mix(col,uTrimC,aa(0.,.13-hx)); else if(uHStripe<2.5)col=mix(col,uTrimC,aa(.06,hx)*(1.-aa(.18,hx))); else if(uHStripe<3.5){col=mix(col,uAccC,aa(0.,.3-hx));col=mix(col,uTrimC,aa(0.,.2-hx));} else {float fl=.12+.32*pow(abs(fract(hp.z*2.4)-.5)*2.,1.6)*smoothstep(1.,-.9,hp.z)+.15*smoothstep(.2,1.,hp.z);col=mix(col,uTrimC,aa(0.,fl-hx));} }
   if(uHasEmblem>.5&&abs(vRN.x)>.3){vec2 q=vec2((hp.z+.12)*-sign(hp.x),hp.y-.42)/.78+.5; if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec4 e=texture2D(uEmblem,q);col=mix(col,e.rgb/max(e.a,.01),e.a);}} }
 if(pid==8){ vec2 p=vEyeUv*2.-1.; vec2 q=p-uFace.xy*.55; int es=int(uEyeS.x+.5); float d=length(q); col=uCol[8]; 
   if(es==4){ col=vec3(.03,.05,.08); vec2 g=fract(p*7.)-.5; float on=aa(.0,.62-d)*aa(uFace.z*1.2,p.y+.6>0.?abs(p.y)<(1.-uFace.z)*.6?1.:0.:0.); vec3 gc=uIris*2.2*smoothstep(.55,.2,length(g)); col+=gc*on; gGlow+=gc*on; }
   else if(es==7){ col=uIris; gGlow+=uIris*1.4*(.8+.2*sin(uTime*3.)); }
   else { float ir=uEyeS.z,pu=uEyeS.y; vec3 ic=mix(uIris*1.5,uIris*.6,smoothstep(-.5,.6,q.y)); if(es!=2)col=mix(col,ic,1.-aa(ir,d)); float pd=d; if(es==1)pd=length(q*vec2(2.9,.85)); if(es==5)pd=length(q*vec2(.8,2.4)); if(es==3){float a=atan(q.x,q.y);pd=d/(.72+.28*cos(a*5.));} col=mix(col,vec3(.03,.02,.04),1.-aa(pu,pd)); if(es==6){float sp=sin(atan(q.y,q.x)+d*13.-uTime*4.);col=mix(vec3(.03,.02,.04),col*0.+vec3(1.),aa(0.,sp));col=mix(uCol[8],col,1.-aa(.85,d));}
     col=mix(col,vec3(1.),(1.-aa(.17,length(p-uFace.xy*.4-vec2(-.24,.3))))+.8*(1.-aa(.08,length(p-uFace.xy*.4-vec2(.2,-.22))))); 
     float sd=smoothstep(.55,1.05,p.y-uFace.z*-.4)*.3; col*=1.-sd; }
   float lidTop=1.12-uFace.z*2.3+uLid*p.x*sign(vRest.x)*-.55; float l=aa(lidTop,p.y); vec3 lc=mix(uCol[0]*.9,uCol[0]*.3,1.-smoothstep(0.,.1,p.y-lidTop)); if(es!=7&&es!=4){col=mix(col,lc,l);pr=mix(pr,.6,l);} float lb=aa(-1.12+max(0.,uFace.z-.45)*1.2,p.y); if(es!=7&&es!=4)col=mix(uCol[0]*.86,col,lb); }
 if(pid==12){gGlow+=uCol[12]*(.55+.15*sin(uTime*3.+vRest.y*9.));}
 if(pid==9){ col*=.86+.22*n3(vRest*vec3(34.,9.,34.)); }
 diffuseColor.rgb=col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=pr;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=pm;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gGlow+diffuseColor.rgb*(uFx.z*.4);')
      .replace('#include <opaque_fragment>', `{ vec3 V=normalize(vViewPosition); float nv=clamp(dot(normal,V),0.,1.); float fr=pow(1.-nv,2.6);
   vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); float sky=.45+.55*clamp(dot(normal,up)*.7+.5,0.,1.);
   outgoingLight+=diffuseColor.rgb*uFx.y*.16; outgoingLight+=mix(uRim,uRim*diffuseColor.rgb*1.8,.55)*fr*sky*uRimP;
   outgoingLight+=uCol[0]*uFx.x*fr*1.2*float(pid==0||pid==16||pid==2||pid==11);
   outgoingLight=mix(outgoingLight,uFlash.rgb,uFlash.a);
   if(uGhost>.5){ diffuseColor.a=pid==0||pid==16||pid==2?clamp(.5+fr*.6+smoothstep(.1,.8,vRest.y)*.25,0.,1.)*smoothstep(.05,.45,vRest.y):1.; } }
 #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'goober-char' + (dna.ghost ? 1 : 0);
  return m;
}
