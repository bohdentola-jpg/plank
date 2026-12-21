// The elevator cab, the generated floors, and the shop at street level.
import * as THREE from 'three';
import { kit, mat, props, itemModel, roundBox, luxModel } from './models.js';
import { THEMES, rnd, pick } from './data.js';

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

export function disposeRoom(room) { if (!room) return; room.g.removeFromParent(); room.own.forEach((o) => o.dispose()); }

export function buildRoom(f, loot) {
  const T = THEMES[f.theme], k = kit(), g = k.g, own = [], solids = [];
  const boss = f.boss !== undefined || f.theme === 'flat', W = boss ? 17 : rnd(11, 15), D = boss ? 21 : rnd(13, 18) + Math.min(4, f.depth * .04), H = boss ? 5.6 : ['theatre', 'museum', 'bottom', 'chapel', 'palace', 'pond'].includes(f.theme) ? 5 : 3.9, z0 = -.3;
  const add = (geo, m, x, y, z, ry = 0, rx = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.rotation.set(rx, ry, 0); me.receiveShadow = true; g.add(me); own.push(geo); return me; };
  const ft = floorTex(T.floor, W, D), fm = new THREE.MeshStandardMaterial({ map: ft, roughness: f.theme === 'moon' ? 1 : .45 }); own.push(ft, fm);
  add(new THREE.PlaneGeometry(W, D), fm, 0, 0, z0 - D / 2, 0, -Math.PI / 2);
  const wt = canvasTex(256, 512, (c) => { c.fillStyle = T.wall; c.fillRect(0, 0, 256, 512); c.globalAlpha = .08; c.fillStyle = T.low; for (let i = 0; i < 256; i += 64) c.fillRect(i, 0, 32, 512); c.globalAlpha = 1; c.fillStyle = T.low; c.fillRect(0, 380, 256, 132); c.fillStyle = T.wall; c.fillRect(0, 368, 256, 6); c.globalAlpha = .25; c.fillStyle = '#000'; c.fillRect(0, 498, 256, 14); }, [1, 1]);
  const wm = new THREE.MeshStandardMaterial({ map: wt, roughness: .85 }); own.push(wt, wm);
  const wall = (len, x, z, ry, y0 = 0) => { const ge = new THREE.PlaneGeometry(len, H - y0), uv = ge.attributes.uv; for (let i = 0; i < uv.count; i++) { uv.setX(i, uv.getX(i) * len / 2.5); uv.setY(i, (y0 + uv.getY(i) * (H - y0)) / H); } add(ge, wm, x, (H + y0) / 2, z, ry); };
  wall(W, 0, z0 - D, 0);
  // Some floors hide a room behind a cracked wall. Anything heavy opens it.
  const sec = f.secret ? { s: Math.random() < .5 ? -1 : 1, z: z0 - rnd(5, D - 4), open: false, items: [] } : null;
  for (const s of [-1, 1]) {
    const x = s * W / 2, ry = -s * Math.PI / 2; if (!sec || sec.s !== s) { wall(D, x, z0 - D / 2, ry); continue; }
    const a = z0 - (sec.z + 1), b = sec.z - 1 - (z0 - D); wall(a, x, z0 - a / 2, ry); wall(b, x, z0 - D + b / 2, ry); wall(2, x, sec.z, ry, 2.4);
    const ct = canvasTex(256, 300, (c) => { c.fillStyle = T.wall; c.fillRect(0, 0, 256, 300); c.fillStyle = T.low; c.fillRect(0, 176, 256, 124); c.strokeStyle = '#120c0a'; c.lineCap = 'round'; for (let i = 0; i < 9; i++) { let px = 128, py = 150; c.lineWidth = 7; c.beginPath(); c.moveTo(px, py); const an = i * .7; for (let j = 0; j < 5; j++) { px += Math.cos(an) * 26 + rnd(-13, 13); py += Math.sin(an) * 30 + rnd(-13, 13); c.lineTo(px, py); } c.stroke(); } });
    const cm2 = new THREE.MeshStandardMaterial({ map: ct, roughness: .9 }); own.push(ct, cm2); sec.panel = add(new THREE.PlaneGeometry(2, 2.4), cm2, x - s * .01, 1.2, sec.z, ry);
    const inn = new THREE.MeshStandardMaterial({ color: T.low, roughness: .9, side: THREE.BackSide }), hide = new THREE.MeshBasicMaterial({ visible: false }); own.push(inn, hide); const bx = add(new THREE.BoxGeometry(2.8, 2.6, 2.6), [0, 1, 2, 3, 4, 5].map((q) => (q === (s > 0 ? 1 : 0) ? hide : inn)), x + s * 1.4, 1.28, sec.z); bx.receiveShadow = false; k.s(.09, '#ffe7a0', x + s * 1.5, 2.3, sec.z, null, { e: 3 });
  }
  const side = W / 2 - CAB.door; wall(side, -(CAB.door + side / 2), z0 + .02, Math.PI); wall(side, CAB.door + side / 2, z0 + .02, Math.PI);
  const cm = new THREE.MeshStandardMaterial({ color: new THREE.Color(T.wall).multiplyScalar(.75), roughness: .95 }); own.push(cm);
  add(new THREE.PlaneGeometry(W, D), cm, 0, H, z0 - D / 2, 0, Math.PI / 2); add(new THREE.PlaneGeometry(CAB.door * 2.1, H - CAB.doorH), cm, 0, (H + CAB.doorH) / 2, z0 + .02, Math.PI);
  // painted floor number
  const st = canvasTex(1024, 512, (c) => { c.fillStyle = { moon: '#d9d6cf', cold: '#2f5f86', vault: '#f3d27a', theatre: '#ffd48a' }[f.theme] || T.low; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 400px ${FONT}`; c.fillText(minus(f.depth), 512, 200); c.font = `600 104px ${FONT}`; c.fillText(T.name, 512, 440); });
  const sm = new THREE.MeshStandardMaterial({ map: st, transparent: true, roughness: .9, emissive: T.light, emissiveMap: st, emissiveIntensity: .12 }); own.push(st, sm);
  add(new THREE.PlaneGeometry(4.4, 2.2), sm, 0, 2.35, z0 - D + .03);
  // light fittings
  if (!f.dark) for (const z of [.3, .72]) { k.b(2.2, .06, .3, T.light, 0, H - .07, z0 - D * z, { e: 1.5 }); }
  // furniture on a loose grid, leaving a lane from the doors
  const cw = 2.7, cells = [], spots = [], cols = Math.floor((W - .8) / cw), rows = Math.floor((D - 2.6) / 2.5);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push({ x: (c - (cols - 1) / 2) * cw, z: z0 - 3 - r * 2.5, r });
  const list = props[f.theme];
  for (const c of cells) {
    if (sec && Math.abs(c.x - sec.s * W / 2) < 3 && Math.abs(c.z - sec.z) < 2.3) continue;
    const lane = Math.abs(c.x) < 1.2 && c.r < 2;
    if (!lane && Math.random() < (boss ? .26 : .5)) {
      const p = kit(); pick(list)(p); const turn = pick([0, 0, 0, Math.PI / 2, -Math.PI / 2]); p.g.rotation.y = turn;
      const x = c.x + rnd(-.15, .15), z = c.z + rnd(-.1, .1); p.g.position.set(x, 0, z); p.g.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(p.g); g.add(p.g);
      const s = { x0: bb.min.x, x1: bb.max.x, z0: bb.min.z, z1: bb.max.z, h: bb.max.y, g: p.g }; solids.push(s);
      if (s.h < 1.3) spots.push({ x, z, y: s.h, r: c.r });
    } else spots.push({ x: c.x + rnd(-.6, .6), z: c.z + rnd(-.5, .5), y: 0, r: c.r });
  }
  // pricey things drift to the back
  const free = spots.sort((a, b) => a.r + rnd(2.2) - b.r - rnd(2.2)), items = [];
  loot.sort((a, b) => a.value * rnd(.4, 1.6) - b.value * rnd(.4, 1.6));
  loot.forEach((it, i) => {
    const m = itemModel(it), sz = m.userData.size; let s;
    if (it.hidden) s = { x: sec.s * (W / 2 + 1.3 + (it.hidden % 2) * .5), z: sec.z + (it.hidden - 2) * .8, y: 0 };
    else if (free.length) { let j = Math.min(free.length - 1, Math.floor(i * free.length / Math.max(1, loot.length - i * 0) )); while (free[j] && free[j].y > .1 && it.kg > 30 && free.some((q) => q.y < .1)) { j = free.findIndex((q) => q.y < .1); } s = free.splice(j, 1)[0]; }
    else s = { x: rnd(-W / 2 + 1, W / 2 - 1), z: z0 - D + rnd(.8, 1.4), y: 0 };
    m.position.set(s.x, s.y, s.z); m.rotation.y = rnd(-.7, .7) + (rnd() < .5 ? 0 : Math.PI / 5); g.add(m);
    (it.hidden ? sec.items : items).push({ it, m, size: sz, vel: null });
  });
  const notes = []; if (f.note !== undefined) { const c = pick(cells.filter((q) => !solids.some((s) => q.x > s.x0 - .5 && q.x < s.x1 + .5 && q.z > s.z0 - .5 && q.z < s.z1 + .5))) || cells[0], n = kit(); n.b(.26, .012, .34, '#fffbe6', 0, 0, 0, { e: .5 }); for (let i = 0; i < 5; i++) n.b(.18, .002, .015, INK, 0, .013, -.1 + i * .05); n.g.position.set(c.x, .5, c.z); g.add(n.g); notes.push({ m: n.g, id: f.note }); }
  let water;
  if (f.water) { const wmat = new THREE.MeshStandardMaterial({ color: '#2fb4c4', transparent: true, opacity: .55, roughness: .08, metalness: .2 }); own.push(wmat); water = add(new THREE.PlaneGeometry(W, D), wmat, 0, .42, z0 - D / 2, 0, -Math.PI / 2); }
  if (f.theme === 'moon') for (let i = 0; i < 60; i++) k.s(.025, '#fff', rnd(-W / 2 + .1, W / 2 - .1), rnd(1.8, H - .1), pick([z0 - D + .05, rnd(z0 - D, z0 - 1)]), null, { e: 2 });
  g.updateMatrixWorld(true);
  return { g, own, W, D, H, z0, solids, items, notes, sec, water, grav: T.grav || 1, f, T };
}

// The shop. You stand behind the counter, facing the street.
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
export { roundBox, mat };
