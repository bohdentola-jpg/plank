import * as THREE from 'three';
import * as D from './data.js';
import { itemModel, tenantModel, buyerModel, glitchMat, mat } from './models.js';
import { CAB, buildCab, buildRoom, buildShop, disposeRoom, minus } from './world.js';
import { initAudio, sfx, mood, motorOn, setMuted, pauseAudio } from './audio.js';

const $ = (id) => document.getElementById(id), ui = $('ui'), canvas = $('view');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const { money, clamp, rnd, pick } = D;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- save ---------- */
const KEY = 'deep-freight-v1';
let save = { run: D.newRun(), found: {}, best: { depth: 0, haul: 0, days: 0 }, bottom: false, muted: false };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.run) save = { ...save, ...s }; } catch { /* storage may be blocked */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* fine */ } };
const bookBonus = () => 1 + Object.keys(save.found).length * 0.01;

/* ---------- scene ---------- */
// Signs are painted onto canvases, so the lettering has to arrive first.
if (document.fonts?.load) await Promise.race([Promise.all(['700', '600'].map((w) => document.fonts.load(w + ' 40px "Barlow Condensed"'))), wait(2000)]).catch(() => {});
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
let ratio = Math.min(devicePixelRatio || 1, 2);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#2a1512'); scene.fog = new THREE.Fog('#2a1512', 8, 40);
const cam = new THREE.PerspectiveCamera(74, 1, 0.05, 80); cam.rotation.order = 'YXZ'; scene.add(cam);
function envScene() {
  const s = new THREE.Scene(), b = (c, i, x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); };
  b('#b08a70', 0.55, 0, 0, 0, 20, 12, 20); b('#fff1d6', 7, 0, 5.6, 0, 7, .2, 4); b('#ffd2a0', 4, -9.5, 1, 0, .2, 5, 5); b('#bfe6ff', 3, 9.5, 2, 3, .2, 5, 3); b('#4a2a20', 1, 0, -5.8, 0, 19, .2, 19); return s;
}
const makeEnv = (r) => { const p = new THREE.PMREMGenerator(r), t = p.fromScene(envScene(), 0.04).texture; p.dispose(); return t; };
scene.environment = makeEnv(renderer);
const L = {
  hemi: new THREE.HemisphereLight('#fff', '#8a6a5a', 1), sun: new THREE.DirectionalLight('#fff', 1.5),
  cab: new THREE.PointLight('#ffd59a', 14, 9, 1.6), a: new THREE.PointLight('#fff', 30, 16, 1.5), b: new THREE.PointLight('#fff', 30, 16, 1.5), torch: new THREE.SpotLight('#fff3d8', 0, 14, 0.5, 0.6, 1.2),
};
L.sun.castShadow = true; L.sun.shadow.mapSize.set(2048, 2048); L.sun.shadow.bias = -0.0006; L.sun.shadow.normalBias = 0.03;
Object.assign(L.sun.shadow.camera, { left: -11, right: 11, top: 13, bottom: -13, near: 1, far: 34 });
scene.add(L.hemi, L.sun, L.sun.target, L.cab, L.a, L.b); cam.add(L.torch, L.torch.target); L.torch.target.position.set(0, -.1, -5); L.cab.position.set(0, 2.6, 1.7);
const cab = buildCab(), shop = buildShop(); scene.add(cab.g, shop.g);
const hand = new THREE.Group(); hand.position.set(.42, -.62, -1.05); cam.add(hand);
const beacon = new THREE.Mesh(new THREE.ConeGeometry(.09, .2, 4), mat('#ffcf3a', { e: 1.4 })); beacon.rotation.x = Math.PI; beacon.visible = false; scene.add(beacon);

/* ---------- state ---------- */
const S = { mode: 'title', room: null, cargo: [], held: null, depth: 0, left: 0, stops: 0, open: 0, tips: 0, streak: 0, tenants: [], strands: 3, f: null, t: 0, shake: 0, paused: false, closing: false };
const P = { x: 0, z: 1.3, y: 0, vy: 0, yaw: 0, pitch: 0, bob: 0 };
const keys = new Set(), stick = { x: 0, y: 0, id: null }; let touch = matchMedia('(pointer: coarse)').matches, locked = false, lockFails = 0;
const kg = () => S.cargo.reduce((a, c) => a + c.it.kg, 0), cap = () => D.capacity(save.run.up);
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), tmp = new THREE.Vector3(), fwd = new THREE.Vector3();

function toast(text, cls = '') { const d = document.createElement('div'); d.className = cls; d.textContent = text; $('toast').append(d); while ($('toast').children.length > 3) $('toast').firstChild.remove(); setTimeout(() => d.remove(), 2300); }
const theItem = (it) => { const n = D.label(it).toLowerCase(); return /^(painting|key)$/.test(it.id) ? n : 'the ' + n; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Show a panel, resolve with the data-act of the button pressed.
function ask(html, keymap = {}) {
  ui.innerHTML = html;
  return new Promise((res) => {
    const done = (v) => { removeEventListener('keydown', onKey); ui.onclick = null; res(v); };
    const onKey = (e) => { const v = keymap[e.code]; if (v !== undefined && !e.repeat && ui.querySelector(`[data-act="${v}"]:not(:disabled)`)) { e.preventDefault(); done(v); } };
    addEventListener('keydown', onKey);
    ui.onclick = (e) => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) done(b.dataset.act); };
  });
}
const fade = async (on) => { $('fade').style.opacity = on ? 1 : 0; await wait(360); };

function lightRoom(f) {
  const T = D.THEMES[f.theme], dark = f.dark;
  scene.fog.color.set(dark ? '#0b0a10' : T.fog); scene.background.copy(scene.fog.color); scene.fog.near = dark ? 3 : 9; scene.fog.far = dark ? 20 : 42;
  L.hemi.color.set(T.light); L.hemi.groundColor.set(T.low); L.hemi.intensity = dark ? .06 : f.theme === 'moon' ? .35 : 1.0; L.sun.intensity = dark ? 0 : f.theme === 'moon' ? 2.6 : 1.5; L.sun.color.set(T.light);
  L.a.color.set(T.light); L.b.color.set(T.light); L.a.intensity = L.b.intensity = dark ? 0 : 16; scene.environmentIntensity = dark ? .1 : .6;
  setEnv(dark ? .07 : .5);
  const r = S.room; L.a.position.set(0, r.H - .5, r.z0 - r.D * .3); L.b.position.set(0, r.H - .5, r.z0 - r.D * .72); L.cab.intensity = 13; L.cab.position.set(0, 2.6, 1.7);
  L.sun.position.set(5, 16, -r.D * .3); L.sun.target.position.set(0, 0, -r.D * .42);
  L.torch.intensity = dark ? 55 : 0; L.torch.distance = 10 + (save.run.up.lamp || 0) * 5; L.torch.angle = .48 + (save.run.up.lamp || 0) * .05;
}
function setEnv(v) { scene.traverse((m) => { if (m.isMesh && m.material.isMeshStandardMaterial) m.material.envMapIntensity = v; }); }
function lightShop() {
  scene.fog.color.set('#e9a574'); scene.background.set('#e9a574'); scene.fog.near = 12; scene.fog.far = 60;
  L.hemi.color.set('#fff0d8'); L.hemi.groundColor.set('#8a5029'); L.hemi.intensity = .9; L.sun.intensity = 1.7; L.sun.color.set('#ffd0a0'); L.sun.position.set(97, 9, 6); L.sun.target.position.set(100, 0, -1);
  L.a.color.set('#ffd9a0'); L.b.color.set('#ffd9a0'); L.a.intensity = 9; L.b.intensity = 9; L.a.position.set(98, 2.6, -1); L.b.position.set(102, 2.6, -1); L.cab.position.set(100, 3, 1.2); L.cab.intensity = 9; L.torch.intensity = 0; setEnv(.6);
}

/* ---------- cargo ---------- */
function pack(list) { // drop big things first on a 10 cm height map
  const nx = 40, nz = 19, hm = new Float32Array(nx * nz), out = [];
  for (const c of [...list].sort((a, b) => b.size.x * b.size.z * b.size.y - a.size.x * a.size.z * a.size.y)) {
    let best = null;
    for (const rot of [0, 1]) {
      const w = clamp(Math.ceil((rot ? c.size.z : c.size.x) * 10), 1, nx), d = clamp(Math.ceil((rot ? c.size.x : c.size.z) * 10), 1, nz);
      for (let z = nz - d; z >= 0; z--) for (let x = 0; x <= nx - w; x++) {
        let h = 0; for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) h = Math.max(h, hm[j * nx + i]);
        const score = h * 10 - z * .12 + rot * .4 + Math.abs(x + w / 2 - nx / 2) * .05; if (h + c.size.y <= 2.85 && (!best || score < best.score)) best = { score, x, z, w, d, h, rot };
      }
    }
    if (!best) return null;
    for (let j = best.z; j < best.z + best.d; j++) for (let i = best.x; i < best.x + best.w; i++) hm[j * nx + i] = best.h + c.size.y;
    out.push([c, new THREE.Vector3(-2 + (best.x + best.w / 2) / 10, best.h, CAB.cargoZ + (best.z + best.d / 2) / 10), Math.PI + best.rot * Math.PI / 2]);
  }
  out.forEach(([c, p, ry]) => { c.to = p; c.ry = ry; }); return out;
}
function loadItem(e, thrown) {
  const c = { it: e.it, m: e.m, size: e.size };
  if (!pack([...S.cargo, c])) { pack(S.cargo); toast('No room in the cab', 'bad'); sfx('no'); return false; }
  cab.g.attach(e.m); e.m.scale.setScalar(1); S.cargo.push(c); S.shake = Math.min(.5, e.it.kg / 90); sfx('load', e.it.kg);
  if (thrown > 3.2) { S.streak++; const tip = Math.round(15 * S.streak * D.lootMult(S.depth)); S.tips += tip; sfx('shot', S.streak); toast(`${S.streak > 1 ? S.streak + ' in a row' : 'Clean throw'}: ${money(tip)} tip`, 'gold'); }
  if (kg() > cap() && kg() - e.it.kg <= cap()) toast('Over the cable limit', 'bad');
  hudLoad(); return true;
}
function hudLoad() {
  const w = kg(), c = cap(); $('kg').textContent = `${w} / ${c} kg`; $('kgbar').style.width = Math.min(100, w / c * 100) + '%'; $('kgbar').parentNode.className = 'bar' + (w > c ? ' over' : '');
  $('kgnote').textContent = w > c ? `${Math.round(D.snapRisk(w, c) * 100)}% chance a strand snaps` : `${S.strands} of 3 strands left`;
  cab.strands.forEach((m, i) => { m.visible = i < S.strands; });
}
const clearCargo = () => { S.cargo.forEach((c) => c.m.removeFromParent()); S.cargo = []; };

/* ---------- carrying and throwing ---------- */
function hold(e) {
  S.room.items.splice(S.room.items.indexOf(e), 1); e.vel = null; hand.add(e.m); e.m.position.set(0, 0, 0); e.m.rotation.set(0, -.5, 0);
  const s = Math.min(1, .62 / Math.max(e.size.x, e.size.y, e.size.z)); e.m.scale.setScalar(s); S.held = e; sfx('pick');
}
function release(v) {
  const e = S.held; S.held = null; cam.getWorldDirection(fwd); S.room.g.attach(e.m); e.m.scale.setScalar(1); e.m.rotation.set(0, P.yaw, 0);
  e.m.position.copy(cam.position).addScaledVector(fwd, .5); e.m.position.y = Math.max(.05, e.m.position.y - e.size.y / 2);
  e.vel = v; e.from = P.z; e.spin = v.length() > 3 ? rnd(-5, 5) : 0; S.room.items.push(e); return e;
}
function grab() {
  if (S.mode !== 'floor' || S.paused) return;
  if (S.held) { release(new THREE.Vector3(0, 0, 0)); sfx('drop'); return; }
  if (S.target) hold(S.target);
}
function toss() {
  if (S.mode !== 'floor' || S.paused) return; if (!S.held) return grab();
  const arms = save.run.up.arms || 0, sp = (10.5 / (1 + S.held.it.kg / 32) + 1.6) * (1 + arms * .14);
  cam.getWorldDirection(fwd); release(fwd.clone().multiplyScalar(sp).add(new THREE.Vector3(0, 1.7, 0))).live = true; sfx('toss');
}
function physics(dt) {
  const r = S.room;
  for (const e of [...r.items]) {
    if (!e.vel) continue;
    const p = e.m.position, rad = clamp(Math.max(e.size.x, e.size.z) / 2, .1, .45), pz = p.z, px = p.x; let hit = 0;
    e.vel.y -= 13 * r.grav * dt; p.addScaledVector(e.vel, dt); e.m.rotation.y += (e.spin || 0) * dt;
    if (p.z > -.15 && Math.abs(p.x) < CAB.door && p.y < CAB.doorH && S.open > .35) {
      r.items.splice(r.items.indexOf(e), 1);
      if (!loadItem(e, e.live ? -e.from : 0)) { r.items.push(e); p.z = -.6; e.vel.set(0, 0, -1.5); e.live = false; } continue;
    }
    if (p.z > r.z0 - rad && Math.abs(p.x) > CAB.door - .1 || (p.z > r.z0 - rad && (p.y > CAB.doorH || S.open <= .35))) { p.z = r.z0 - rad; hit = Math.abs(e.vel.z); e.vel.z *= -.35; }
    if (p.z < r.z0 - r.D + rad) { p.z = r.z0 - r.D + rad; hit = Math.abs(e.vel.z); e.vel.z *= -.35; }
    if (Math.abs(p.x) > r.W / 2 - rad) { p.x = Math.sign(p.x) * (r.W / 2 - rad); hit = Math.abs(e.vel.x); e.vel.x *= -.35; }
    let ground = 0;
    for (const s of r.solids) if (p.x > s.x0 - rad * .6 && p.x < s.x1 + rad * .6 && p.z > s.z0 - rad * .6 && p.z < s.z1 + rad * .6) {
      if (p.y > s.h - .18) ground = Math.max(ground, s.h);
      else { hit = Math.hypot(e.vel.x, e.vel.z); p.x = px; p.z = pz; e.vel.x *= -.3; e.vel.z *= -.3; }
    }
    for (const t of S.tenants) if (e.live && Math.hypot(p.x - t.m.position.x, p.z - t.m.position.z) < .55 && p.y < 2.2) { t.stun = 4; e.live = false; e.vel.multiplyScalar(-.2); hit = 1; toast('Right in the lampshade', 'good'); }
    if (p.y <= ground && e.vel.y <= 0) {
      p.y = ground; hit = Math.max(hit, -e.vel.y); if (e.live && ground === 0) { e.live = false; S.streak = 0; }
      if (-e.vel.y > 1.6) { e.vel.y *= -.28; e.vel.x *= .55; e.vel.z *= .55; } else { e.vel = null; }
    }
    if (hit > .8) sfx('bump');
    if (hit > 2.6 && e.it.fragile && !e.it.broken) { e.it.broken = true; e.it.value = Math.round(e.it.value * .25); sfx('smash'); toast(`${e.it.name} broke`, 'bad'); e.m.children[0].rotation.z = .35; }
  }
}

/* ---------- movement ---------- */
function pushOut(o, rad, solids) { for (const s of solids) { const nx = clamp(o.x, s.x0, s.x1), nz = clamp(o.z, s.z0, s.z1), dx = o.x - nx, dz = o.z - nz, d = Math.hypot(dx, dz); if (d < rad) { if (d > 1e-4) { o.x = nx + dx / d * rad; o.z = nz + dz / d * rad; } else { const a = [o.x - s.x0, s.x1 - o.x, o.z - s.z0, s.z1 - o.z], k = a.indexOf(Math.min(...a)); if (k === 0) o.x = s.x0 - rad; if (k === 1) o.x = s.x1 + rad; if (k === 2) o.z = s.z0 - rad; if (k === 3) o.z = s.z1 + rad; } } } }
function walk(dt) {
  const r = S.room, up = save.run.up; let mx = stick.x, mz = stick.y;
  if (keys.has('KeyW') || keys.has('ArrowUp')) mz -= 1; if (keys.has('KeyS') || keys.has('ArrowDown')) mz += 1; if (keys.has('KeyA')) mx -= 1; if (keys.has('KeyD')) mx += 1;
  if (keys.has('ArrowLeft')) P.yaw += 2.4 * dt; if (keys.has('ArrowRight')) P.yaw -= 2.4 * dt;
  const n = Math.hypot(mx, mz); if (n > 1) { mx /= n; mz /= n; }
  const load = S.held ? 1 / (1 + S.held.it.kg / (45 + (up.arms || 0) * 18)) : 1, sp = 4.7 * (1 + (up.boots || 0) * .08) * load * (r.water && P.z < 0 ? .68 : 1);
  const s = Math.sin(P.yaw), c = Math.cos(P.yaw), oz = P.z; P.x += (mx * c + mz * s) * sp * dt; P.z += (-mx * s + mz * c) * sp * dt;
  const lim = CAB.door * S.open - .24, B = .42;
  if (oz >= B) { if (P.z < B && Math.abs(P.x) > lim) P.z = B; } else if (oz <= r.z0 - .3) { if (P.z > r.z0 - .3 && Math.abs(P.x) > lim) P.z = r.z0 - .3; }
  if (P.z < B && P.z > r.z0 - .3) P.x = clamp(P.x, -Math.max(.05, lim), Math.max(.05, lim));
  if (P.z >= B) { P.x = clamp(P.x, -CAB.hw + .3, CAB.hw - .3); P.z = Math.min(P.z, CAB.cargoZ - .25); } else if (P.z <= r.z0 - .3) { P.x = clamp(P.x, -r.W / 2 + .35, r.W / 2 - .35); P.z = Math.max(P.z, r.z0 - r.D + .35); pushOut(P, .33, r.solids); }
  P.vy -= 13 * (P.z < 0 ? r.grav : 1) * dt; P.y += P.vy * dt; if (P.y <= 0) { P.y = 0; P.vy = 0; }
  if (n > .1 && P.y === 0) { const b = Math.floor(P.bob); P.bob += sp * dt * .62; if (Math.floor(P.bob) !== b) sfx('step'); }
  cam.position.set(P.x, 1.62 + P.y + (calm ? 0 : Math.abs(Math.sin(P.bob * Math.PI)) * .045), P.z); cam.rotation.set(P.pitch, P.yaw, 0);
}
function blocked(ax, az, bx, bz) { for (let i = 1; i < 14; i++) { const x = ax + (bx - ax) * i / 14, z = az + (bz - az) * i / 14; if (S.room.solids.some((s) => s.h > 1.6 && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1)) return true; if (z > S.room.z0 && z < 0 && Math.abs(x) > CAB.door * S.open) return true; } return false; }
function tenants(dt) {
  cam.getWorldDirection(fwd); const half = Math.cos(Math.atan(Math.tan(cam.fov * Math.PI / 360) * Math.max(1, cam.aspect)) + .1);
  for (const t of S.tenants) {
    const p = t.m.position, dx = P.x - p.x, dz = P.z - p.z, d = Math.hypot(dx, dz); t.delay -= dt; t.stun -= dt;
    const seen = (-dx * fwd.x - dz * fwd.z) / d > half * Math.hypot(fwd.x, fwd.z) && !blocked(P.x, P.z, p.x, p.z);
    t.m.rotation.z = t.stun > 0 ? Math.sin(S.t * 30) * .06 : 0;
    if (seen && !t.met) { t.met = 1; sfx('tenant'); if (!save.metTenant) { save.metTenant = true; toast('A tenant. He only moves when you look away', 'bad'); } }
    if (seen || t.delay > 0 || t.stun > 0) continue;
    const inCab = P.z > .2, tx = inCab ? 0 : P.x, tz = inCab ? -.5 : P.z, gx = tx - p.x, gz = tz - p.z, gd = Math.hypot(gx, gz) || 1, sp = (1.9 + S.depth * .035) * dt;
    const o = { x: p.x + gx / gd * sp, z: p.z + gz / gd * sp }; pushOut(o, .36, S.room.solids);
    if (Math.hypot(o.x - p.x, o.z - p.z) < sp * .45) { o.x += -gz / gd * sp * t.side; o.z += gx / gd * sp * t.side; pushOut(o, .36, S.room.solids); if (Math.random() < dt * .4) t.side *= -1; }
    p.x = clamp(o.x, -S.room.W / 2 + .4, S.room.W / 2 - .4); p.z = clamp(o.z, S.room.z0 - S.room.D + .4, -.45); t.m.rotation.y = Math.atan2(P.x - p.x, P.z - p.z);
    if ((!inCab && d < .85) || (inCab && gd < .35)) {
      sfx('tenant'); S.shake = .5; let took = null;
      if (S.held) { took = S.held.it; S.held.m.removeFromParent(); S.held = null; } else if (inCab && S.cargo.length) { const c = S.cargo.reduce((a, b) => (b.it.value > a.it.value ? b : a)); S.cargo.splice(S.cargo.indexOf(c), 1); c.m.removeFromParent(); pack(S.cargo); took = c.it; hudLoad(); } else if (!inCab) S.left = Math.max(.1, S.left - 5);
      if (took || !inCab) toast(took ? `The tenant took back ${theItem(took)}` : 'He stood on your foot. 5 seconds gone', 'bad');
      p.set(rnd(-3, 3), 0, S.room.z0 - S.room.D + .8); t.delay = 5; t.met = 0;
    }
  }
}
function aim() {
  S.target = null; if (S.held) return; cam.getWorldDirection(fwd); let best = .8;
  for (const e of S.room.items) { tmp.copy(e.m.position); tmp.y += e.size.y / 2; tmp.sub(cam.position); const d = tmp.length(); if (d > 2.7 + Math.max(e.size.x, e.size.z) / 2) continue; const ang = fwd.angleTo(tmp) - Math.atan(Math.max(e.size.x, e.size.y) / 2 / d); const sc = ang + d * .06; if (ang < .28 && sc < best) { best = sc; S.target = e; } }
}
let tagFor = null;
function tag() {
  const e = S.target || (S.held && { ...S.held, isHeld: 1 }), el = $('tag'); if (!e) { el.hidden = true; tagFor = null; return; }
  const k = e.it.name + e.it.value + e.it.broken + !!e.isHeld;
  if (tagFor !== k) { tagFor = k; el.children[0].textContent = D.label(e.it); el.children[1].textContent = `${e.it.kg} kg, ${D.priceRange(e.it, save.run.up.eye)}`; el.children[2].textContent = e.it.fragile && !e.it.broken ? 'Fragile' : e.it.cat === save.run.wanted ? 'Wanted today' : e.it.id && !e.it.sealed && !save.found[e.it.id] ? 'Never seen before' : ''; el.hidden = false; }
  if (e.isHeld) { el.style.transform = `translate(${Math.min(innerWidth - 210, innerWidth * .6)}px,${innerHeight * (touch ? .52 : .8)}px)`; return; }
  tmp.copy(e.m.position); tmp.y += Math.min(e.size.y, 1.6) * .8; tmp.project(cam); el.style.transform = `translate(${clamp((tmp.x + 1) / 2 * innerWidth + 16, 4, innerWidth - 200)}px,${clamp((1 - tmp.y) / 2 * innerHeight - 20, 60, innerHeight - 90)}px)`;
}
function hint() {
  let h = ''; const K = (k, t) => `<kbd>${k}</kbd>${t}`;
  const inCab = P.z > .3, drag = !locked && !touch;
  if (S.closing) h = inCab ? 'Hold on' : 'Get in!';
  else if (touch) h = S.held ? 'Throw it at the cab, or carry it in' : save.run.day === 1 && S.stopNo === 1 ? 'Left thumb walks, right thumb looks' : '';
  else if (drag) h = lockFails > 1 ? K('Drag', 'look') + K('WASD', 'walk') + K('E', 'grab') + K('F', 'throw') + K('Q', 'shut doors') : 'Click to take control';
  else if (S.held) h = K('Click', 'throw it at the cab') + K('E', 'put down') + ' or just carry it in';
  else if (S.target) h = K('Click', 'pick up'); else if (inCab && S.left < S.total - 4) h = K('Q', 'shut the doors and go'); else if (save.run.day === 1) h = K('WASD', 'walk') + K('Mouse', 'look') + K('Space', 'jump') + K('Q', 'shut doors from the cab');
  if ($('hint').innerHTML !== h && hint.last !== h) $('hint').innerHTML = hint.last = h;
}

/* ---------- the shift ---------- */
function takeControl() { if (touch || locked) return; if (!canvas.requestPointerLock) { lockFails = 2; return; } try { const p = canvas.requestPointerLock(); p?.catch?.(() => { lockFails++; }); } catch { lockFails++; } }
async function shift() {
  clearCargo(); S.held = null; Object.assign(S, { depth: 0, tips: 0, streak: 0, strands: 3, stops: D.stops(save.run.up), stopNo: 0, maxDepth: 0, room: (disposeRoom(S.room), null) });
  ui.innerHTML = ''; await fade(true); hudLoad(); cab.setDoors(S.open = 0); cab.indicator('G', 'Street level'); S.tenants.forEach((t) => t.m.removeFromParent()); S.tenants = []; S.room = null; beacon.visible = false;
  fade(false); chooseFloor();
}
async function chooseFloor() {
  S.mode = 'choose'; document.exitPointerLock?.(); mood(3400, .34); $('hud').hidden = false; $('clock').hidden = true; $('cross').hidden = true; $('tag').hidden = true; $('hint').innerHTML = hint.last = ''; $('touch').hidden = true;
  L.cab.intensity = 13; L.cab.position.set(0, 2.6, 1.7); L.torch.intensity = 0; L.hemi.intensity = .75; L.hemi.color.set('#fff0d8'); L.sun.intensity = 0; L.a.intensity = L.b.intensity = 0; setEnv(.55); scene.fog.near = 10; scene.fog.far = 40;
  const opts = S.stops > 0 ? D.floorChoices(S.depth) : [];
  for (;;) {
    const w = kg(), c = cap(), risk = D.snapRisk(w, c), eye = save.run.up.eye || 0;
    const card = (o, i) => `<button class="floor" data-act="${i}" style="background:${D.THEMES[o.theme].wall};color:${/moon|arcade|theatre/.test(o.theme) ? '#fff3dc' : '#241614'}" data-theme="${o.theme}"><b>${minus(o.depth)}</b><strong>${D.THEMES[o.theme].name}</strong><span>Loot worth ×${D.lootMult(o.depth).toFixed(1)}, ${D.doorTime(o.depth, save.run.up)} s</span><span class="warn">${[o.dark && 'Lights out', o.tenants && (o.tenants > 1 ? 'Two tenants' : 'Occupied'), o.water && 'Flooded', o.moon && 'Low gravity'].filter(Boolean).join(', ')}</span><u>${touch ? '' : `Press ${i + 1}`}</u></button>`;
    const chips = S.cargo.map((k, i) => [k, i]).sort((a, b) => b[0].it.kg - a[0].it.kg).map(([k, i]) => `<button data-act="d${i}" title="Dump down the shaft"><b>${esc(D.label(k.it))}</b><br>${k.it.kg} kg, ${D.priceRange(k.it, eye)}</button>`).join('');
    const a = await ask(`<section class="sheet"><h2>${S.depth === 0 ? 'Pick your first floor' : S.stops > 0 ? `Deeper, or home? ${S.stops} stop${S.stops > 1 ? 's' : ''} of battery left` : 'Battery is flat. Time to go up'}</h2><div class="floors">${opts.map(card).join('')}${S.depth ? `<button class="floor" data-act="up" style="background:#fbeed0"><b>G</b><strong>Ride up and sell</strong><span>${S.cargo.length} thing${S.cargo.length === 1 ? '' : 's'} in the cab</span><u>${touch ? '' : 'Press 0'}</u></button>` : ''}</div>${risk ? `<p class="sub bad">${w - c} kg too heavy. Each ride has a ${Math.round(risk * 100)}% chance to snap a strand, and you have ${S.strands}. Lose the last one and you lose the lot.</p>` : ''}${chips ? `<p class="sub">Tap something to dump it down the shaft:</p><div class="cargo">${chips}</div>` : S.depth ? '' : `<p class="sub">Wanted at the shop today: ${D.CATS[save.run.wanted].toLowerCase()}. They sell for half as much again.</p>`}</section>`,
      { Digit1: '0', Digit2: '1', Digit3: '2', Digit0: 'up' });
    if (a[0] === 'd') { const k = S.cargo.splice(+a.slice(1), 1)[0]; k.m.removeFromParent(); pack(S.cargo); sfx('toss'); hudLoad(); continue; }
    ui.innerHTML = ''; if (a !== 'up') takeControl(); return ride(a === 'up' ? null : opts[+a]);
  }
}
async function ride(f) {
  S.mode = 'ride'; S.rt = 0; motorOn(.55); const from = S.depth, to = f ? f.depth : 0, dur = f ? 2.6 : 3, risk = D.snapRisk(kg(), cap()), snaps = Math.random() < risk;
  S.lookDoor = !!f; if (f) { P.x = 0; P.z = 1.25; P.y = 0; P.yaw = 0; P.pitch = -.04; }
  S.tenants.forEach((t) => t.m.removeFromParent()); S.tenants = []; beacon.visible = false; disposeRoom(S.room); S.room = null;
  let snapped = false, last = null;
  if (f) { await wait(120); const r = buildRoom(f, D.rollLoot(f.depth, f.theme)); r.g.visible = false; S.room = r; scene.add(r.g); }
  const t0 = S.t; while (S.t - t0 < dur) {
    await new Promise(next); const q = clamp((S.t - t0) / dur, 0, 1), at = Math.round(from + (to - from) * q);
    if (at !== last) { last = at; cab.indicator(minus(at), f ? 'Going down' : 'Going up'); }
    if (snaps && !snapped && q > .45) { snapped = true; S.strands--; sfx('snap'); S.shake = 1.4; hudLoad(); if (S.strands <= 0) return plunge(); toast(`A strand snapped. ${S.strands} left`, 'bad'); }
  }
  motorOn(0); S.depth = to; S.shake = .25; sfx('ding'); if (!f) return sell(S.cargo.map((c) => c.it), 'home');
  S.maxDepth = Math.max(S.maxDepth, to); openFloor(f);
}
async function plunge() {
  S.mode = 'fall'; motorOn(0); document.exitPointerLock?.(); cab.indicator('!!!', 'Falling', true); sfx('fall'); const t0 = S.t; while (S.t - t0 < 1.9) { S.shake = 1; await new Promise(next); }
  S.shake = 3; await fade(true); const lost = S.cargo.length; clearCargo(); await wait(900); sell([], 'fell', lost);
}
function openFloor(f) {
  const r = S.room; S.f = f; S.mode = 'floor'; S.stops--; S.stopNo++; S.total = S.left = D.doorTime(f.depth, save.run.up); S.closing = false; S.open = 0; S.opening = true; r.g.visible = true; lightRoom(f);
  for (let i = 0; i < f.tenants; i++) { const m = tenantModel(); m.position.set(rnd(-r.W / 2 + 1, r.W / 2 - 1), 0, r.z0 - r.D + 1); const o = { x: m.position.x, z: m.position.z }; pushOut(o, .4, r.solids); m.position.x = o.x; m.position.z = o.z; r.g.add(m); S.tenants.push({ m, delay: 3.5, stun: 0, side: Math.random() < .5 ? 1 : -1 }); }
  if ((save.run.up.eye || 0) >= 3) S.bestItem = r.items.reduce((a, b) => (b.it.value > a.it.value ? b : a)); else S.bestItem = null;
  $('clock').hidden = false; $('where').textContent = `${minus(f.depth)} ${r.T.name}`; $('cross').hidden = false; $('touch').hidden = !touch; cab.indicator(minus(f.depth), r.T.name); sfx('doors'); hudLoad();
  if (f.depth === D.BOTTOM) toast('You reached the bottom. Take the key', 'gold'); else if (f.depth > save.best.depth) toast(`Deepest yet: ${minus(f.depth)}`, 'good');
}
function shutDoors() { if (S.mode !== 'floor' || S.closing || S.paused || S.opening) return; if (P.z < .3) { toast('Get in the cab first'); return; } S.left = 0; }
function floorTick(dt) {
  if (S.opening) { S.open = Math.min(1, S.open + dt / .7); if (S.open === 1) S.opening = false; } else if (!S.closing) { const s0 = Math.ceil(S.left); S.left -= dt; if (S.left < 6 && Math.ceil(S.left) !== s0 && S.left > 0) sfx('beep'); if (S.left <= 0) { S.closing = true; sfx('doors'); } } else { S.open = Math.max(0, S.open - dt / 1.3); }
  cab.setDoors(S.open); const sec = String(Math.max(0, Math.ceil(S.left))); if ($('sec').textContent !== sec) $('sec').textContent = sec; $('clock').className = S.left < 6 ? 'hot' : ''; $('vig').style.opacity = S.left < 6 ? .5 : 0; L.cab.color.set(S.left < 6 && Math.sin(S.t * 14) > 0 ? '#ff4a30' : '#ffd59a');
  walk(dt); physics(dt); tenants(dt); aim(); tag(); hint();
  if (S.held && P.z > .45) { const e = S.held; S.held = null; if (!loadItem(e, 0)) { S.held = e; P.z = .44; } else tagFor = null; }
  const far = clamp(-P.z / 12, 0, 1); mood(3000 * Math.pow(.09, far), .3 - far * .2);
  if (S.bestItem && r_has(S.bestItem)) { beacon.visible = true; beacon.position.copy(S.bestItem.m.position); beacon.position.y += S.bestItem.size.y + .3 + Math.sin(S.t * 5) * .06; } else beacon.visible = false;
  if (S.closing && S.open <= 0) {
    $('vig').style.opacity = 0; L.cab.color.set('#ffd59a'); S.target = null; beacon.visible = false;
    if (P.z > -.31) { S.closing = false; if (S.held) { const e = S.held; S.held = null; if (!loadItem(e, 0)) e.m.removeFromParent(); } S.room.g.visible = false; chooseFloor(); } else leftBehind();
  }
}
const r_has = (e) => S.room.items.includes(e);
async function leftBehind() { S.mode = 'fall'; document.exitPointerLock?.(); sfx('no'); const keep = S.held; S.held = null; if (keep) keep.m.removeFromParent(); const lost = S.cargo.length; toast('The lift left without you', 'bad'); await wait(1100); await fade(true); clearCargo(); sell(keep ? [keep.it] : [], 'left', lost); }

/* ---------- the shop ---------- */
let show = null, buyer = null, book = [];
function display(it) { if (show) show.removeFromParent(); show = null; if (!it) return; show = itemModel(it); const s = show.userData.size, k = Math.min(1.4, .85 / Math.max(s.x, s.y, s.z)); show.scale.setScalar(k); show.userData.k = k; shop.table.add(show); show.userData.pop = 0; setEnv(.6); }
function stockShelves() { book.forEach((m) => m.removeFromParent()); book = []; Object.keys(save.found).filter((id) => D.ITEM[id]).slice(-shop.shelves.length).forEach((id, i) => { const m = itemModel({ ...D.ITEM[id], finish: save.found[id].finish || 'plain' }), s = m.userData.size; m.scale.setScalar(Math.min(1, .6 / s.y, .7 / Math.max(s.x, s.z))); m.position.copy(shop.shelves[i]); m.rotation.y = shop.shelves[i].x < 0 ? .9 : -.9; shop.g.add(m); book.push(m); }); }
function toShop() { S.mode = 'shop'; $('hud').hidden = true; $('vig').style.opacity = 0; mood(5000, .26); motorOn(0); S.tenants.forEach((t) => t.m.removeFromParent()); S.tenants = []; disposeRoom(S.room); S.room = null; beacon.visible = false; stockShelves(); lightShop(); }
async function sell(haul, why, lost) {
  const run = save.run; await fade(true); clearCargo(); toShop(); display(null); await fade(false);
  const deep = S.maxDepth; save.best.depth = Math.max(save.best.depth, deep); let total = 0, newBonus = 0; const lines = [], panel = (h, k) => ask(`<section class="deal">${h}</section>`, k), NEXT = { Space: 'go', Enter: 'go', KeyE: 'go' };
  if (why === 'left') await panel(`<h2>You took the stairs</h2><p>The doors shut without you, and ${lost} thing${lost === 1 ? '' : 's'} rode off with the lift. ${haul.length ? `You kept hold of ${esc(theItem(haul[0]))}.` : 'Your hands were empty too.'}</p><div class="acts"><button class="go" data-act="go">Fair enough</button></div>`, NEXT);
  if (why === 'fell') await panel(`<h2>The cable gave out</h2><p>You walked away. ${lost} thing${lost === 1 ? '' : 's'} did not.</p><div class="acts"><button class="go" data-act="go">Buy new trousers</button></div>`, NEXT);
  // open whatever was sealed
  for (let i = 0; i < haul.length; i++) if (haul[i].sealed) {
    const c = haul[i]; display(c); await panel(`<h2>${c.name}</h2><p>From ${minus(c.depth)}. Something slides around inside.</p><div class="acts"><button class="go" data-act="go">Open it</button></div>`, NEXT);
    ui.innerHTML = ''; sfx('rattle'); S.rattle = 1; await wait(750); S.rattle = 0; const it = D.openSealed(c); haul[i] = it; display(it); sfx('reveal', it.finish === 'glitch' ? 3 : it.finish === 'gold' ? 3 : it.value > 700 ? 2 : it.value > 250 ? 1 : 0);
    await panel(`<h2>${esc(D.label(it))}</h2><div class="offer">${money(it.value)}</div><p>${it.finish === 'glitch' ? 'It should not exist. It is worth a fortune.' : it.finish === 'gold' ? 'Solid gold, all the way through.' : it.value > 700 ? 'Now that is why you lift the heavy ones.' : it.value > 250 ? 'Well worth the lifting.' : 'It will sell to someone.'}</p><div class="acts"><button class="go" data-act="go">Keep going</button></div>`, NEXT);
  }
  // up to three buyers make offers on the best bits
  const worth = (it) => Math.round(it.value * bookBonus() * (it.cat === run.wanted ? 1.5 : 1)), left = [...haul], nB = Math.min(3, Math.ceil(left.length / 2)); let lastWho = -1;
  for (let b = 0; b < nB; b++) {
    const it = [...left].sort((x, y) => worth(y) * rnd(.5, 1.5) - worth(x) * rnd(.5, 1.5))[0]; left.splice(left.indexOf(it), 1); display(it);
    let i; do i = Math.floor(rnd(D.BUYERS.length)); while (i === lastWho); lastWho = i; const B = D.BUYERS[i], base = worth(it); buyer?.removeFromParent(); buyer = buyerModel(i); buyer.position.set(-.85, 0, -3); shop.g.add(buyer); buyer.userData.goal = -.62; sfx('step');
    let mult = B.start, n = 0, line = B.say, got = null;
    while (got === null) {
      const p = B.walk[Math.min(n, B.walk.length - 1)], next = mult + B.step; buyer.userData.mood(1 - p);
      const a = await panel(`<h2>${B.who} wants ${esc(theItem(it))}</h2><p>“${line}”</p><div class="offer">${money(base * mult)}</div><p>Shop price is ${money(base)}. If they walk out, it goes for ${money(base * .5)}.</p><div class="acts"><button class="go" data-act="take">Take it</button><button data-act="push">Ask for ${money(base * next)}<small>${Math.round(p * 100)}% chance they walk</small></button></div>`, { Digit1: 'take', Digit2: 'push', Space: 'take' });
      if (a === 'take') { got = base * mult; sfx('cash'); toast(money(got), 'gold'); } else if (Math.random() < p) { got = base * .5; sfx('no'); buyer.userData.mood(0); toast('They walked out', 'bad'); } else { mult = next; n++; sfx('pick'); line = pick(['Fine. Fine!', 'You are robbing me.', 'My wife will notice this.', 'For that, I want the bag too.', 'I should walk. I am not walking.', 'All right, but only today.']); }
    }
    total += got; lines.push([D.label(it), got]); buyer.userData.goal = -4.6; ui.innerHTML = ''; display(null); await wait(650);
  }
  buyer?.removeFromParent(); buyer = null;
  for (const it of left) { const w = worth(it); total += w; lines.push([D.label(it), w]); }
  for (const it of haul) if (!save.found[it.id] || save.found[it.id].v < it.value) { if (!save.found[it.id]) newBonus++; if (it.id === 'key') save.bottom = true; save.found[it.id] = { v: it.value, finish: it.finish }; }
  const newCash = newBonus * 60 + S.tips; total = Math.round(total + newCash); run.cash += total; save.best.haul = Math.max(save.best.haul, total); save.best.days = Math.max(save.best.days, run.day); if (total) sfx('cash'); stockShelves();
  const due = run.day % 3 === 0, rent = D.rentFor(run.cycle), paid = due && run.cash >= rent, bust = due && !paid;
  if (paid) { run.cash -= rent; run.cycle++; } const cashNow = run.cash, day = run.day; run.day++; run.wanted = pick(Object.keys(D.CATS)); if (bust) { save.run = D.newRun(); } store();
  lines.sort((a, b) => b[1] - a[1]);
  await panel(`<h2>Day ${day} takings</h2><div class="offer">${money(total)}</div><div class="sum">${lines.map(([n, v]) => `<div class="row"><span>${esc(n)}</span><b>${money(v)}</b></div>`).join('')}${S.tips ? `<div class="row"><span>Tips for clean throws</span><b>${money(S.tips)}</b></div>` : ''}${newBonus ? `<div class="row"><span>${newBonus} new for the collection</span><b>${money(newBonus * 60)}</b></div>` : ''}${paid ? `<div class="row bad"><span>Rent, paid</span><b>−${money(rent)}</b></div>` : ''}</div>${bust ? '' : `<p>${money(cashNow)} in the till.</p>`}<div class="acts"><button class="go" data-act="go">${bust ? 'Face the landlord' : 'Close up for the night'}</button></div>`, NEXT);
  if (save.bottom && haul.some((i) => i.id === 'key')) await panel('<h2>The building is yours</h2><p>The Master Key fits the front door, the lift, and the landlord’s office. There is nothing below −60. Probably. The rent still needs paying, but now it goes to your other drawer.</p><div class="acts"><button class="go" data-act="go">Keep digging</button></div>', NEXT);
  if (bust) { sfx('snap'); await panel(`<h2>Evicted on day ${day}</h2><p>Rent was ${money(rent)} and the till held ${money(cashNow)}. The upgrades go with the lease, but the collection is yours: ${Object.keys(save.found).length} finds, so everything you sell is worth ${Object.keys(save.found).length}% more next time.</p><div class="acts"><button class="go" data-act="go">Sign a new lease</button></div>`, NEXT); }
  shopFront();
}
async function shopFront() {
  if (S.mode !== 'shop') toShop(); display(null); const star = Object.entries(save.found).sort((a, b) => b[1].v - a[1].v)[0]; if (star) display({ ...D.ITEM[star[0]], finish: star[1].finish || 'plain' });
  for (;;) {
    const r = save.run, until = (3 - ((r.day - 1) % 3)) - 1, rent = D.rentFor(r.cycle);
    const a = await ask(`<section class="shop"><div class="ledger"><h2>Day ${r.day}</h2><div class="big">${money(r.cash)}</div><div class="row ${until === 0 && r.cash < rent ? 'late' : ''}"><span>Rent due ${until === 0 ? 'tonight' : until === 1 ? 'tomorrow' : 'in ' + until + ' days'}</span><b>${money(rent)}</b></div><div class="row"><span>Wanted today, pays ×1.5</span><b>${D.CATS[r.wanted]}</b></div><div class="row"><span>Deepest floor</span><b>${minus(save.best.depth)}</b></div><button class="go" data-act="go">Start the shift</button><button data-act="book" style="background:#eacb91">Collection, ${Object.keys(save.found).length} of ${D.ITEMS.length}</button></div><div class="ups">${Object.entries(D.UPGRADES).map(([id, u]) => { const l = r.up[id] || 0, c = D.upCost(id, l), full = l >= u.max; return `<button data-act="u${id}" ${full || c > r.cash ? 'disabled' : ''}><strong>${u.name}</strong><span>${full ? u.desc(l) : `${u.desc(l + 1)}`}</span><u>${full ? 'Maxed' : money(c)}</u></button>`; }).join('')}</div></section>`, { Enter: 'go' });
    if (a === 'go') { display(null); return shift(); }
    if (a === 'book') { await openBook(); continue; }
    const id = a.slice(1), c = D.upCost(id, r.up[id] || 0); if (r.cash >= c) { r.cash -= c; r.up[id] = (r.up[id] || 0) + 1; sfx('cash'); store(); }
  }
}
let thumbs = null;
function makeThumbs() {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }), s = new THREE.Scene(), c = new THREE.PerspectiveCamera(28, 1.25, .1, 20); r.setSize(300, 240); r.toneMapping = THREE.ACESFilmicToneMapping; s.environment = makeEnv(r); const d = new THREE.DirectionalLight('#fff', 2.2); d.position.set(2, 4, 4); s.add(d, new THREE.HemisphereLight('#fff', '#987', 1)); thumbs = {};
  for (const it of D.ITEMS) { const m = itemModel({ ...it, finish: 'plain' }), z = m.userData.size, R = Math.hypot(z.x, z.y, z.z) / 2; m.rotation.y = -.5; s.add(m); c.position.set(0, z.y / 2 + R * 1.1, R * 4); c.lookAt(0, z.y / 2, 0); r.render(s, c); thumbs[it.id] = r.domElement.toDataURL('image/webp', .8); m.removeFromParent(); }
  r.dispose(); r.forceContextLoss();
}
async function openBook() {
  if (!thumbs) makeThumbs(); const n = Object.keys(save.found).length;
  await ask(`<section class="book"><h2>Collection</h2><p>${n} of ${D.ITEMS.length} found. Every find makes everything you sell worth 1% more, for good.</p><div class="grid">${D.ITEMS.map((i) => { const f = save.found[i.id]; return `<div class="${f ? '' : 'no'}"><img alt="" src="${thumbs[i.id]}"><strong>${f ? esc(i.name) : 'Not found'}</strong><span>${f ? `Best ${money(f.v)}` : `${D.CATS[i.cat]}, ${i.kg} kg`}</span></div>`; }).join('')}</div><button class="go" data-act="go">Back to the shop</button></section>`, { Escape: 'go' });
}

/* ---------- title ---------- */
async function title() {
  S.mode = 'title'; const f = { depth: 12, theme: 'hotel', tenants: 0 };
  S.room = buildRoom(f, ['jukebox', 'duck', 'globe', 'gumball', 'chair', 'idol'].map((id) => ({ ...D.ITEM[id], finish: 'plain', value: 1 }))); 
  // stage it: clear the foreground, stack the cab, and leave someone in the corridor
  S.room.g.children.filter((c) => c.isGroup).forEach((c) => { if (c.position.z > -8 && Math.abs(c.position.x) < 4.5) c.visible = false; });
  scene.add(S.room.g); lightRoom(f); cab.setDoors(S.open = 1); cab.indicator('\u221212', 'Hotel Corridor');
  for (const id of ['fridge', 'piano', 'teddy', 'lamp', 'robot', 'trophy', 'guitar', 'tv', 'dino']) { const it = { ...D.ITEM[id], finish: 'plain' }, m = itemModel(it), c = { it, m, size: m.userData.size }; S.cargo.push(c); cab.g.add(m); } pack(S.cargo); S.cargo.forEach((c) => { c.m.position.copy(c.to); c.m.rotation.y = c.ry; });
  for (const [id, x, z, ry] of [['jukebox', 1.95, -.85, Math.PI - .25], ['idol', -.9, -1.9, Math.PI + .3], ['duck', .75, -2.5, 3.5], ['trunk', -3.9, -1.1, Math.PI + .3]]) { const m = itemModel({ id, finish: 'plain' }); m.position.set(x, 0, z); m.rotation.y = ry; S.room.g.add(m); }
  const t = tenantModel(); t.position.set(-1.95, 0, -1.5); t.rotation.y = Math.PI - .2; S.room.g.add(t); setEnv(.5);
  const fresh = save.run.day === 1 && !Object.keys(save.found).length;
  await ask(`<section class="title"><h1>Deep Freight</h1><p>Your lift goes down further than the building does. Grab what you can before the doors shut, mind the cable, and sell it all by rent day.</p><div class="acts"><button class="go" data-act="go">${fresh ? 'Take the job' : `Back to work, day ${save.run.day}`}</button></div><p class="keys">${touch ? 'Left thumb walks, right thumb looks. Thrown things count if they land in the lift.' : '<kbd>WASD</kbd> walk, <kbd>Mouse</kbd> look, <kbd>Click</kbd> pick up and throw, <kbd>E</kbd> put down, <kbd>Q</kbd> shut the doors'}</p></section>`, { Enter: 'go', Space: 'go' });
  initAudio(); sfx('ding'); await fade(true); clearCargo(); disposeRoom(S.room); S.room = null; ui.innerHTML = ''; if (fresh) shift(); else { fade(false); shopFront(); }
}

/* ---------- input ---------- */
let resumeAt = 0;
function pause(on) { if (S.paused === on || (on && S.mode !== 'floor')) return; S.paused = on; keys.clear(); pauseAudio(on); if (on) ask('<section class="deal"><h2>Paused</h2><p>The doors are waiting for you. For once.</p><div class="acts"><button class="go" data-act="go">Carry on</button></div></section>', { Enter: 'go' }).then(() => { ui.innerHTML = ''; resumeAt = performance.now(); takeControl(); pause(false); }); }
addEventListener('keydown', (e) => {
  if (S.mode !== 'floor' || S.paused) return; keys.add(e.code); if (/Space|Arrow/.test(e.code)) e.preventDefault(); if (e.repeat) return;
  if (e.code === 'KeyE') grab(); if (e.code === 'KeyF') toss(); if (e.code === 'KeyQ') shutDoors(); if (e.code === 'Space' && P.y === 0) P.vy = 4.3; if (e.code === 'Escape' && !locked) pause(true); if (e.code === 'KeyP') { document.exitPointerLock?.(); pause(true); }
});
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === canvas; if (locked) lockFails = 0; if (was && !locked) pause(true); });
document.addEventListener('pointerlockerror', () => { lockFails++; });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(true); pauseAudio(true); } else if (!S.paused) pauseAudio(false); });
const look = (dx, dy, k) => { P.yaw -= dx * k; P.pitch = clamp(P.pitch - dy * k, -1.35, 1.35); };
document.addEventListener('mousemove', (e) => { if (locked && S.mode === 'floor' && !S.paused && Math.abs(e.movementX) < 400) look(e.movementX, e.movementY, .0023); });
const ptr = new Map(), hasTouchUI = () => { touch = true; if (S.mode === 'floor') $('touch').hidden = false; };
canvas.addEventListener('pointerdown', (e) => {
  if (S.mode !== 'floor' || S.paused) return;
  if (e.pointerType === 'touch') { if (!touch) hasTouchUI(); canvas.setPointerCapture(e.pointerId); if (e.clientX < innerWidth * .45 && stick.id === null) { stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; const s = $('stick').style; s.left = e.clientX - 60 + 'px'; s.top = e.clientY - 60 + 'px'; s.bottom = 'auto'; } else ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, m: 0 }); return; }
  if (locked) { if (e.button === 0) toss(); return; }
  if (lockFails < 2 && performance.now() - resumeAt > 300) takeControl(); canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, m: 0, mouse: 1 });
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId === stick.id) { const dx = e.clientX - stick.ox, dy = e.clientY - stick.oy, n = Math.max(1, Math.hypot(dx, dy) / 50); stick.x = dx / 50 / n; stick.y = dy / 50 / n; $('stick').firstElementChild.style.transform = `translate(${stick.x * 40}px,${stick.y * 40}px)`; return; }
  const p = ptr.get(e.pointerId); if (!p || locked) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.m += Math.abs(dx) + Math.abs(dy); p.x = e.clientX; p.y = e.clientY; if (S.mode === 'floor' && !S.paused) look(dx, dy, .0052);
});
const lift = (e) => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $('stick').firstElementChild.style.transform = ''; return; } const p = ptr.get(e.pointerId); ptr.delete(e.pointerId); if (p && p.m < 8 && e.type === 'pointerup' && (!p.mouse || lockFails > 1)) S.held ? 0 : grab(); };
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
$('bGrab').onpointerdown = grab; $('bThrow').onpointerdown = toss; $('bDoor').onpointerdown = shutDoors;
const muteLabel = () => { $('mute').textContent = save.muted ? 'Sound off' : 'Sound on'; }; $('mute').onclick = () => { save.muted = !save.muted; setMuted(save.muted); muteLabel(); store(); $('mute').blur(); }; muteLabel(); setMuted(save.muted);
addEventListener('pointerdown', () => { if (S.mode !== 'title') initAudio(); }, { once: false });

/* ---------- loop ---------- */
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 86 : 72; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const UP = new THREE.Vector3(0, 1, 0), settle = new THREE.Quaternion();
const V = (x, y, z) => new THREE.Vector3(x, y, z); let prev = performance.now(), slow = 0, frames = 0, snapCam = true, lastMode = '', panelY = 0;
function goCam(pos, at, dt, rate = 4) { const k = snapCam ? 1 : 1 - Math.exp(-dt * rate); camPos.lerp(pos, k); camLook.lerp(at, k); cam.position.copy(camPos); cam.lookAt(camLook); }
// headless checks run without drawing, where browsers starve animation frames
const next = (f) => (window.__df?.blind ? setTimeout(() => f(performance.now()), 16) : requestAnimationFrame(f));
function frame(now) {
  next(frame); const raw = (now - prev) / 1000; prev = now; const dt = Math.min(.05, Math.max(0, raw)); if (S.paused) { renderer.render(scene, cam); return; } S.t += dt;
  if (!document.hidden && raw < .5) { frames++; slow += raw; if (frames === 90) { const avg = slow / frames; if (avg > .027 && ratio > 1) { ratio = Math.max(1, ratio - .5); resize(); } else if (avg > .034 && renderer.shadowMap.enabled) { renderer.shadowMap.autoUpdate = false; L.sun.castShadow = false; } frames = slow = 0; } }
  const port = innerWidth < innerHeight; snapCam = lastMode === '' || (S.mode === 'shop') !== (lastMode === 'shop') || (lastMode === 'title' && S.mode !== 'title'); lastMode = S.mode;
  if (S.mode === 'title') { const s = calm ? 0 : Math.sin(S.t * .25) * .35; port ? goCam(V(-.2 + s, 1.7, -6.8), V(.4, .7, 1), dt) : goCam(V(-.6 + s, 1.45, -5.6), V(1.75, 1.25, 1), dt); }
  else if (S.mode === 'choose') goCam(V(0, 2.0, .35), V(0, .85, 3.4), dt);
  else if (S.mode === 'ride' || S.mode === 'fall') { if (S.room && S.lookDoor !== false && S.mode === 'fall') { /* keep looking */ } else if (S.lookDoor) goCam(V(0, 1.62, 1.25), V(0, 1.6, -3), dt, 4.5); else goCam(V(0, 2, .35), V(0, .9, 3.4), dt); }
  else if (S.mode === 'shop') { const wide = ui.querySelector('.shop,.book'); wide ? goCam(V(100.0, 2.0, 3.6), V(100, port ? 1.0 : 1.35, -1), dt, 3) : goCam(V(100, 2.0, 2.75), V(100, port ? 1.25 : 1.0, -.6), dt, 3); }
  else if (S.mode === 'floor') { floorTick(dt); if (S.mode === 'floor') { camPos.copy(cam.position); cam.getWorldDirection(camLook).multiplyScalar(4).add(camPos); } }
  if (S.shake > 0) { S.shake = Math.max(0, S.shake - dt * 1.8); if (!calm) { cam.position.x += rnd(-1, 1) * S.shake * .05; cam.position.y += rnd(-1, 1) * S.shake * .06; } }
  if (S.mode === 'ride' && !calm) cam.position.y += Math.sin(S.t * 31) * .004;
  { // slide the picture up so panels never cover the subject
    const el = S.mode === 'choose' ? ui.querySelector('.sheet') : S.mode === 'shop' && port ? ui.querySelector('.deal') : null, want = el ? el.offsetHeight * .5 : 0;
    panelY += (want - panelY) * (snapCam ? 1 : 1 - Math.exp(-dt * 7)); if (panelY > 1) cam.setViewOffset(innerWidth, innerHeight, 0, panelY, innerWidth, innerHeight); else if (cam.view?.enabled) cam.clearViewOffset();
  }
  cab.shaft(S.lookDoor === false ? S.t : -S.t, S.mode === 'ride' || S.mode === 'fall');
  for (const c of S.cargo) if (c.to) { const k = 1 - Math.exp(-dt * 11); c.m.position.lerp(c.to, k); c.m.quaternion.slerp(settle.setFromAxisAngle(UP, c.ry), k); }
  hand.rotation.x = Math.sin(P.bob * Math.PI) * .03; hand.visible = S.mode === 'floor';
  if (S.room?.water) S.room.water.position.y = .42 + Math.sin(S.t * 1.4) * .02;
  if (show) { show.userData.pop = Math.min(1, show.userData.pop + dt * 3.2); const q = show.userData.pop, b = 1 + 2.7 * Math.pow(q - 1, 3) + 1.7 * Math.pow(q - 1, 2); show.scale.setScalar(Math.max(.01, show.userData.k * b)); shop.table.rotation.y = S.rattle ? Math.sin(S.t * 50) * .12 : shop.table.rotation.y + dt * .7; }
  if (buyer) { buyer.position.z += (buyer.userData.goal - buyer.position.z) * (1 - Math.exp(-dt * 4)); buyer.position.y = Math.abs(Math.sin(buyer.position.z * 5)) * .05 * Math.min(1, Math.abs(buyer.userData.goal - buyer.position.z) * 3); buyer.rotation.y = buyer.userData.goal < -4 ? Math.PI : Math.sin(S.t * .8) * .08 + .2; }
  glitchMat.color.setHSL(S.t * .4 % 1, .7, .6); glitchMat.emissive.setHSL((S.t * .4 + .5) % 1, 1, .4);
  if (!window.__df?.blind) renderer.render(scene, cam);
}
if (location.search.includes('debug')) window.__df = { blind: location.search.includes('blind'), S, P, D, save, cam, scene, sell, chooseFloor, ride, grab, toss, shutDoors, pack, openBook, shopFront, renderer };
requestAnimationFrame(frame); title();
