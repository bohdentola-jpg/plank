// The elevator cab, the generated  the shop at street level.
import * as THREE from 'three';
import { kit, luxModel } from './models.js';
import { rnd, pick } from './data.js';

export const CAB = { hw: 2.1, d: 4.4, h: 3, cargoZ: 2.45, door: 1.3, doorH: 2.45 };
const BRASS = '#d8a13c', RED = '#b93a2b', CREAM = '#f2e4c4', INK = '#1d1a1c';
export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const FONT = '"Barlow Condensed","Arial Narrow",Impact,sans-serif';
export const minus = (d) => (d ? '\u2212' + d : 'G');

function floorTex([kind, a, b], w, d) {
  return canvasTex(256, 256, (c) => {
    c.fillStyle = a; c.fillRect(0, 0, 256, 256); c.fillStyle = b; c.strokeStyle = b;
    if (kind === 'check') { c.fillRect(0, 0, 128, 128); c.fillRect(128, 128, 128, 128); }
    if (kind === 'tile') { c.lineWidth = 5; for (let i = 0; i <= 4; i++) { c.strokeRect(i * 64, -4, 64, 270); c.strokeRect(-4, i * 64, 270, 64); } }
    if (kind === 'wood') { for (let i = 0; i < 8; i++) { c.globalAlpha = 0.25 + (i * 37 % 5) / 9; c.fillRect(i * 32, 0, 32, 256); c.globalAlpha = 1; c.fillRect(i * 32, 0, 2, 256); c.fillRect(i * 32, (i * 97) % 256, 32, 2); } }
    if (kind === 'diamond') { for (const [x, y] of [[64, 64], [192, 192], [64, 192], [192, 64]]) { c.beginPath(); c.moveTo(x, y - 46); c.lineTo(x + 46, y); c.lineTo(x, y + 46); c.lineTo(x - 46, y); c.lineWidth = 7; c.closePath(); (x === y) ? c.fill() : c.stroke(); } }
    if (kind === 'carpet' || kind === 'dust') for (let i = 0; i < 900; i++) { c.globalAlpha = 0.6; c.beginPath(); c.arc(rnd(256), rnd(256), kind === 'dust' ? rnd(1, 7) : 2, 0, 7); c.fill(); }
    if (kind === 'confetti') for (let i = 0; i < 46; i++) { c.fillStyle = pick([b, '#48e0c2', '#ffce3a', '#7a5cff']); c.save(); c.translate(rnd(256), rnd(256)); c.rotate(rnd(6)); i % 3 ? c.fillRect(-14, -3, 28, 6) : (c.beginPath(), c.arc(0, 0, 7, 0, 7), c.fill()); c.restore(); }
  }, [w / 2.5, d / 2.5]);
}

export function buildCab() {
  const k = kit(), { hw, d, h } = CAB, g = k.g;
  const plate = canvasTex(128, 128, (c) => { c.fillStyle = '#6f5a46'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#9a8062'; c.lineWidth = 7; c.lineCap = 'round'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 32 + 16, y = j * 32 + 16, s = (i + j) % 2 ? 1 : -1; c.beginPath(); c.moveTo(x - 8, y - 8 * s); c.lineTo(x + 8, y + 8 * s); c.stroke(); } }, [6, 6]);
  const fl = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, .1, d + .15), new THREE.MeshStandardMaterial({ map: plate, metalness: .3, roughness: .55 })); fl.position.set(0, -.05, d / 2 - .07); fl.receiveShadow = true; g.add(fl);
  k.b(hw * 2, .1, d, '#8b2a20', 0, h, d / 2);
  for (const s of [-1, 1]) {
    k.b(.1, 1.05, d, RED, s * (hw + .05), 0, d / 2, { r: .01 }); k.b(.1, h - 1.05, d, CREAM, s * (hw + .05), 1.05, d / 2, { r: .01 });
    k.b(.06, .07, d - .3, BRASS, s * (hw - .06), 1.05, d / 2, { m: 1, r: .03 }); for (const z of [.5, 1.6, 2.7, 3.8]) k.b(.02, .75, .85, '#9d2f22', s * (hw - .005), .15, z, { r: .008 });
  }
  k.b(hw * 2, 1.05, .1, RED, 0, 0, d + .05, { r: .01 }); k.b(hw * 2, h - 1.05, .1, CREAM, 0, 1.05, d + .05, { r: .01 }); k.b(hw * 2 - .2, .07, .06, BRASS, 0, 1.05, d - .06, { m: 1, r: .03 });
  k.b(hw * 2, .012, .07, '#ffce3a', 0, .001, CAB.cargoZ - .1, { r: .004 });
  // front wall round the doorway
  for (const s of [-1, 1]) { k.b(hw - CAB.door, h, .3, RED, s * (hw + CAB.door) / 2, 0, -.05, { r: .02 }); k.b(.09, CAB.doorH, .36, BRASS, s * (CAB.door + .02), 0, -.05, { m: 1, r: .02 }); }
  k.b(CAB.door * 2, h - CAB.doorH, .3, RED, 0, CAB.doorH, -.05, { r: .02 });
  // floor indicator
  const ic = document.createElement('canvas'); ic.width = 512; ic.height = 128; const it = new THREE.CanvasTexture(ic); it.colorSpace = THREE.SRGBColorSpace;
  const im = new THREE.Mesh(new THREE.PlaneGeometry(1.7, .42), new THREE.MeshBasicMaterial({ map: it, toneMapped: false })); im.position.set(0, 2.71, .115); g.add(im); k.b(1.8, .5, .04, BRASS, 0, 2.46, .085, { m: 1 });
  const im2 = new THREE.Mesh(im.geometry, im.material); im2.position.set(0, 2.5, d - .02); im2.rotation.y = Math.PI; g.add(im2);
  const indicator = (txt, sub = '', hot = false) => { const c = ic.getContext('2d'); c.fillStyle = hot ? '#4a0c0c' : '#1a1210'; c.fillRect(0, 0, 512, 128); c.fillStyle = hot ? '#ff6a55' : '#ffc062'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 104px ${FONT}`; c.fillText(txt, sub ? 110 : 256, 70); if (sub) { c.font = `600 50px ${FONT}`; c.fillText(sub, 345, 68, 310); } it.needsUpdate = true; };
  // lamp and doors
  k.c(.45, .5, .07, '#ffe2ae', 0, h - .07, 1.7, { e: 1.4 }); k.t(.5, .04, BRASS, 0, h - .04, 1.7, { m: 1, rx: Math.PI / 2 });
  const doors = [-1, 1].map((s) => {
    const p = kit(); p.b(CAB.door, CAB.doorH, .08, '#b9a27c', 0, 0, 0, { m: .75, rough: .38, r: .01 }); p.b(CAB.door - .3, .9, .02, '#a58d66', 0, .15, .045, { m: .75, rough: .45 });
    p.b(.42, 1.0, .02, INK, -s * .22, 1.25, .042, { r: .03 }); p.b(.42, 1.0, .02, INK, -s * .22, 1.25, -.042, { r: .03 });
    const bars = [0, 1].map((i) => { const m = p.b(.34, .16, .01, '#ffdf9c', -s * .22, 1.3 + i * .45, .055, { e: 1.5 }); return m; });
    p.g.position.z = -.05; g.add(p.g); p.g.userData = { s, bars }; return p.g;
  });
  const setDoors = (o) => doors.forEach((m) => { m.position.x = m.userData.s * (CAB.door / 2 + o * (CAB.door - .06)); });
  const shaft = (t, on) => doors.forEach((m) => m.userData.bars.forEach((b, i) => { const y = ((t * 2.4 + i * .5) % 1 + 1) % 1; b.visible = on; b.position.y = 1.33 + y * .82; }));
  // strands of cable on a gauge by the door
  k.b(.5, .8, .05, INK, 1.7, 1.25, .13, { r: .03 });
  const strands = [0, 1, 2].map((i) => { const m = k.c(.035, .035, .62, BRASS, 1.56 + i * .14, 1.34, .18, { m: 1 }); return m; });
  // cargo dressing: straps and a button panel
  for (let i = 0; i < 6; i++) k.c(.045, .045, .03, i === 2 ? '#ff6a55' : '#ffe9b8', -1.7 + (i % 2) * .16 - .08, 1.2 + Math.floor(i / 2) * .18, .13, { rx: Math.PI / 2, e: i === 2 ? 1 : .25 });
  k.b(.42, .75, .03, BRASS, -1.7, 1.12, .11, { m: 1 });
  setDoors(0); shaft(0, false); indicator('G', 'Street level');
  return { g, setDoors, shaft, indicator, strands };
}


// Where the crew gets ready: the loading dock, with the lift behind them.
export function buildDock() {
  const k = kit(), g = k.g, fl = new THREE.Mesh(new THREE.PlaneGeometry(24, 16), new THREE.MeshStandardMaterial({ map: floorTex(['tile', '#3f6b6a', '#2f5554'], 24, 16), roughness: .35 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; g.add(fl);
  k.b(24, 7, .3, '#1f6660', 0, 0, -3.2); k.b(24, 1.2, .1, '#17504b', 0, 0, -3); for (let x = -10; x <= 10; x += 2.5) if (Math.abs(x) > 2.6) k.b(.22, 7, .2, '#17504b', x, 0, -3);
  k.b(4.7, 3.7, .3, BRASS, 0, 0, -3.05, { m: 1 }); k.b(4.3, 3.45, .34, INK, 0, 0, -3.02); for (const s of [-1, 1]) { k.b(2.1, 3.4, .1, RED, s * 1.07, 0, -2.86, { r: .01 }); for (let i = 0; i < 4; i++) k.b(1.7, .6, .04, '#9d2f22', s * 1.07, .22 + i * .8, -2.8); k.b(.07, .7, .1, BRASS, s * .14, 1.2, -2.78, { m: 1 }); }
  const sign = canvasTex(1024, 220, (c) => { c.fillStyle = '#2a1410'; c.fillRect(0, 0, 1024, 220); c.font = `700 178px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffd87a'; c.fillText('Deep Freight', 512, 120); }), sg = new THREE.Mesh(new THREE.PlaneGeometry(4.4, .95), new THREE.MeshBasicMaterial({ map: sign, toneMapped: false })); sg.position.set(0, 4.35, -2.8); g.add(sg); k.b(4.6, 1.1, .1, BRASS, 0, 3.8, -2.9, { m: 1 });
  const box = (x, z, s, y = 0) => { k.b(s, s * .85, s, '#c49666', x, y, z, { r: .02 }); k.b(s * 1.01, s * .1, s * 1.01, '#8f6238', x, y + s * .38, z, { r: .01 }); }; box(-4.6, -1.9, 1.2); box(-4.4, -2, .8, 1.02); box(-5.9, -1.6, 1); box(-3.4, -2.3, .7); box(5, -2, 1.3); box(6.3, -1.7, .9); box(5.1, -2, .7, 1.1); { const m = luxModel('coffee'); m.position.set(3.7, .9, -2.35); m.scale.setScalar(1.2); g.add(m); k.b(1, .9, .6, '#7c3a20', 3.7, 0, -2.35); }
  for (let i = 0; i < 9; i++) k.b(.55, .012, .3, i % 2 ? '#ffce3a' : INK, -2.2 + i * .55, .002, 1.7, { r: .003 });
  const pads = [0, 1, 2, 3].map((i) => { const c = ['#ff8a2a', '#38c6b4', '#f05a8c', '#a6d13c'][i], q = kit(); q.c(.62, .68, .1, INK, 0, 0); q.t(.6, .035, c, 0, .1, 0, { rx: Math.PI / 2, e: 1.4 }); g.add(q.g); return q.g; }); return { g, pads };
}
export function buildShop() {
  const k = kit(), g = k.g;
  const ft = floorTex(['wood', '#a9683a', '#8a5029'], 9, 9), f = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshStandardMaterial({ map: ft, roughness: .5 })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; g.add(f);
  for (const s of [-1, 1]) { k.b(.1, 3.6, 9, '#2f8f83', s * 4, 0, 0, { r: .01 }); k.b(.12, 1.1, 9, '#1f6660', s * 3.98, 0, 0, { r: .01 }); }
  k.b(8, .1, 9, '#e9dcc0', 0, 3.6, 0);
  k.b(8, .9, .15, '#1f6660', 0, 0, -3.4); k.b(8, .7, .15, '#2f8f83', 0, 2.95, -3.4); for (const x of [-3.9, -1.35, 1.35, 3.9]) k.b(.14, 2.2, .16, CREAM, x, .85, -3.4);
  // evening street outside the window
  const street = canvasTex(1024, 384, (c) => {
    const gr = c.createLinearGradient(0, 0, 0, 384); gr.addColorStop(0, '#f08a5a'); gr.addColorStop(.7, '#ffd9a0'); c.fillStyle = gr; c.fillRect(0, 0, 1024, 384);
    let x = 0, i = 0; const cs = ['#a8485a', '#7d3b5e', '#c4614f', '#8f4a68']; while (x < 1024) { const w = 90 + (i * 53 % 80), h = 150 + (i * 71 % 130); c.fillStyle = cs[i % 4]; c.fillRect(x, 384 - h, w - 6, h); c.fillStyle = '#ffe9b0'; for (let a = 14; a < w - 24; a += 26) for (let b = 18; b < h - 60; b += 34) if ((a * 7 + b * 3 + i) % 5 < 3) c.fillRect(x + a, 384 - h + b, 13, 19); x += w; i++; }
    c.fillStyle = '#5e3049'; c.fillRect(0, 352, 1024, 32);
  });
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(11, 4), new THREE.MeshBasicMaterial({ map: street, toneMapped: false })); sp.position.set(0, 2.1, -5.4); g.add(sp);
  const sign = canvasTex(1024, 160, (c) => { c.font = `700 130px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff3d2'; c.fillText('Deep Freight', 512, 84); });
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(3.6, .56), new THREE.MeshBasicMaterial({ map: sign, transparent: true, toneMapped: false })); sg.position.set(0, 3.28, -3.31); g.add(sg);
  // counter + turntable
  const luxe = {}, group = (id, m) => { luxe[id] = m; m.visible = false; g.add(m); };
  k.b(3.6, .95, .8, '#8a2f24', 0, 0, .3, { r: .02 }); k.b(3.8, .09, .95, '#d98f4a', 0, .95, .3, { r: .03, rough: .25 }); for (let i = 0; i < 6; i++) k.b(.5, .7, .02, '#a33b2c', -1.45 + i * .58, .12, .71);
  k.c(.42, .46, .06, BRASS, 0, 1.04, .3, { m: 1 }); const table = new THREE.Group(); table.position.set(0, 1.1, .3); g.add(table);
  k.b(.42, .28, .36, '#2f5f73', 1.35, 1.04, .25, { r: .05 }); k.b(.3, .2, .06, '#2f5f73', 1.35, 1.3, .14); k.b(.24, .12, .02, '#7dff9a', 1.35, 1.34, .175, { e: .6 }); for (let i = 0; i < 9; i++) k.b(.05, .03, .05, CREAM, 1.27 + (i % 3) * .08, 1.31, .28 + Math.floor(i / 3) * .055, { r: .01 });
  k.c(.05, .07, .06, BRASS, -1.55, 1.04, .5, { m: 1 }); k.s(.07, BRASS, -1.55, 1.1, .5, [1, .7, 1], { m: 1 });
  // shelves for the collection
  const shelves = []; for (const s of [-1, 1]) for (const y of [.75, 1.45, 2.15, 2.85]) { k.b(.55, .05, 5.2, '#d98f4a', s * 3.68, y, -.4, { r: .015 }); for (let i = 0; i < 5; i++) shelves.push(new THREE.Vector3(s * 3.66, y + .05, 1.4 - i * .95)); }
  for (const x of [-2.3, 2.3]) { k.c(.006, .006, .7, INK, x, 2.9, -1.2); k.c(.06, .26, .2, '#f0b13c', x, 2.75, -1.2, { rough: .3 }); k.s(.08, '#fff0c4', x, 2.76, -1.2, null, { e: 2 }); }
  k.b(1.6, .02, 1, '#8c2436', 0, .005, -2.3);
  { const m = luxModel('coffee'); m.position.set(-1.35, 1.04, .15); m.rotation.y = .5; group('coffee', m); const t = luxModel('tank'); t.position.set(2.45, 0, -2.3); t.rotation.y = -.35; group('tank', t); }
  { const c = kit(); c.b(1.7, .025, 4, '#c2182f', 0, .012, -1.9, { r: .01 }); for (const s of [-1, 1]) c.b(.09, .03, 4, '#ffc23d', s * .78, .012, -1.9, { m: 1 }); group('carpet', c.g); }
  { const c = kit(); c.b(3.86, .1, 1, '#ffc23d', 0, .948, .3, { m: 1, r: .03 }); c.b(3.66, .9, .84, '#ffb92e', 0, .02, .3, { m: 1, r: .02 }); group('gold', c.g); }
  { const c = kit(); c.t(.42, .035, '#ff3bd0', -2.55, 2.35, -3.2, { e: 2.4 }); c.b(.5, .06, .05, '#48e0c2', -2.55, 2.32, -3.18, { e: 2.4 }); c.b(.06, .5, .05, '#48e0c2', -2.55, 2.1, -3.18, { e: 2.4 }); for (const s of [-1, 1]) c.b(.06, .3, .05, '#48e0c2', -2.55 + s * .09, 2.04, -3.18, { e: 2.4, rz: s * .8 }); group('neon', c.g); }
  { const c = kit(); c.b(.8, .6, .04, '#ffc23d', 2.55, 2.0, -3.25, { m: 1 }); c.b(.68, .48, .02, '#fff6e2', 2.55, 2.06, -3.22); for (let i = 0; i < 4; i++) c.b(.5, .02, .01, INK, 2.55, 2.4 - i * .07, -3.2); c.s(.05, '#c22f35', 2.72, 2.14, -3.2, [1, 1, .3]); group('deed', c.g); }
  g.position.set(100, 0, 0);
  return { g, table, shelves, luxe };
}
