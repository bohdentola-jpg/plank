// Scenes: auction day (facility + lots + crowd), your own unit, title backdrop.
import * as THREE from 'three';
import { buildFacility } from './facilities.js';
import { buildUnit, setBulb, SIZES } from './unit.js';
import { buildModel } from './models.js';
import { Person, CAST, AUCTIONEER } from './people.js';
import { blob, mat, basic, B, C, S, T, G, rod, disposeTree } from './kit.js';
import { E } from './engine.js';
import { RNG, clamp, damp, lerp } from './util.js';
import * as TX from './tex.js';
import { buildCar } from './carcore.js';

const CASTMAP = Object.fromEntries(CAST.map((c) => [c.id, c]));

// ------------------------------------------------------------------ crowd
export class Crowd {
  constructor(scene, ids, rng) {
    this.scene = scene;
    this.rng = rng;
    this.people = new Map();
    for (const id of ids) {
      const c = CASTMAP[id];
      if (!c) continue;
      this.add(id, c.look, { cast: c, paddle: rng.int(11, 98) });
    }
    this.add('auct', AUCTIONEER, {});
    this.unhook = E.hook((dt) => this.update(dt));
  }
  add(id, look, { cast = null, paddle = null }) {
    const p = new Person({ ...look, paddle });
    const sh = blob(0.7, 0.55, 0.45);
    this.scene.add(p.root, sh);
    const rec = { id, p, cast, sh, target: null, faceTo: null, walkSpeed: 1.45 + this.rng.range(-0.2, 0.25) };
    this.people.set(id, rec);
    return rec;
  }
  get(id) {
    return this.people.get(id);
  }
  // stand everyone in front of a slot. Two loose groups with an aisle for the camera.
  gather(slot, ids, { immediate = false, maxZ = 3.2 } = {}) {
    const rng = this.rng;
    const sx = slot.x;
    const list = ids.filter((id) => this.people.has(id));
    const zMax = Math.max(1.9, maxZ);
    const tight = maxZ < 3.6; // hallways: stand off to the sides
    list.forEach((id, i) => {
      const side = i % 2 ? 1 : -1;
      const row = Math.floor(i / 2);
      const x = sx + side * ((tight ? 1.35 : 1.0) + row * (tight ? 0.55 : 0.62) + rng.range(-0.08, 0.12));
      const z = Math.min(zMax, (tight ? 1.0 : 1.25) + row * (tight ? 0.45 : 0.6) + rng.range(-0.1, 0.15));
      this.moveTo(id, x, z, { x: sx, z: -0.6 }, immediate, i * 0.12);
    });
    const a = this.people.get('auct');
    const ax = sx + (slot.doorW || 1.6) / 2 + 0.7;
    this.moveTo('auct', ax, 0.75, { x: sx, z: 2.4 }, immediate, 0);
    // anyone not bidding hangs back
    let k = 0;
    for (const [id] of this.people) {
      if (id === 'auct' || list.includes(id)) continue;
      const x = sx + (k % 2 ? 1 : -1) * (2.6 + rng.range(0, 0.6));
      this.moveTo(id, x, Math.min(zMax, 2.6 + rng.range(-0.2, 0.3)), { x: sx, z: 0 }, immediate, 0.3);
      k++;
    }
    return a;
  }
  moveTo(id, x, z, faceTo, immediate, delay = 0) {
    const r = this.people.get(id);
    if (!r) return;
    r.faceTo = faceTo;
    if (immediate) {
      r.p.root.position.set(x, 0, z);
      r.target = null;
      r.p.root.rotation.y = Math.atan2(faceTo.x - x, faceTo.z - z);
    } else {
      r.target = new THREE.Vector3(x, 0, z);
      r.delay = delay;
    }
  }
  update(dt) {
    for (const r of this.people.values()) {
      const root = r.p.root;
      if (r.target) {
        if (r.delay > 0) {
          r.delay -= dt;
        } else {
          const dx = r.target.x - root.position.x, dz = r.target.z - root.position.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.04) {
            r.target = null;
          } else {
            const step = Math.min(d, r.walkSpeed * dt);
            root.position.x += (dx / d) * step;
            root.position.z += (dz / d) * step;
            const yaw = Math.atan2(dx, dz);
            root.rotation.y = angDamp(root.rotation.y, yaw, 10, dt);
          }
        }
      }
      const walking = !!r.target && !(r.delay > 0);
      r.p.speed = damp(r.p.speed, walking ? 1 : 0, 8, dt);
      if (!walking && r.faceTo) {
        const yaw = Math.atan2(r.faceTo.x - root.position.x, r.faceTo.z - root.position.z);
        root.rotation.y = angDamp(root.rotation.y, yaw, 5, dt);
      }
      r.p.update(dt);
      r.sh.position.set(root.position.x, 0.006, root.position.z);
    }
  }
  head(id, v) {
    const r = this.people.get(id);
    if (!r) return null;
    const h = r.p.look.h || 1;
    return v.copy(r.p.root.position).setY(2.05 * h);
  }
  pose(id, pose, hold) {
    this.people.get(id)?.p.set(pose, hold);
  }
  // auctioneer glances at someone
  lookAt(id, targetId) {
    const a = this.people.get(id), b = this.people.get(targetId);
    if (!a) return;
    if (!b) {
      a.p.lookYaw = 0;
      return;
    }
    const root = a.p.root;
    const yaw = Math.atan2(b.p.root.position.x - root.position.x, b.p.root.position.z - root.position.z);
    a.p.lookYaw = clamp(wrap(yaw - root.rotation.y), -1, 1);
  }
  dispose() {
    this.unhook();
  }
}

function wrap(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
function angDamp(a, b, lam, dt) {
  return a + wrap(b - a) * (1 - Math.exp(-lam * dt));
}

// ------------------------------------------------------------------ scene setup
function baseScene(fac) {
  const scene = new THREE.Scene();
  const fogC = new THREE.Color(fac.fog[0]);
  scene.fog = new THREE.Fog(fogC, fac.fog[1], fac.fog[2]);
  scene.background = fogC.clone();
  return scene;
}

// flashlight that rides with the camera
export function makeFlashlight(scene, level = 0) {
  const L = [
    { angle: 0.26, i: 34, pen: 0.55, dist: 9 },
    { angle: 0.36, i: 52, pen: 0.5, dist: 11 },
    { angle: 0.56, i: 70, pen: 0.45, dist: 13 },
  ][level] || { angle: 0.3, i: 40, pen: 0.5, dist: 10 };
  const s = new THREE.SpotLight('#fff1d8', 0, L.dist, L.angle, L.pen, 1.6);
  s.castShadow = true;
  s.shadow.mapSize.set(1024, 1024);
  s.shadow.bias = -0.0005;
  s.shadow.normalBias = 0.02;
  s.shadow.camera.near = 0.1;
  scene.add(s, s.target);
  s.userData.full = L.i;
  return s;
}

export function slotZ() {
  return -0.25;
}

// units: generated unit data. Returns everything the day needs.
export function buildDayScene(fac, units, seed, { crowdIds = null, doorColor = null } = {}) {
  const scene = baseScene(fac);
  const facD = doorColor ? { ...fac, door: doorColor } : fac;
  const fx = buildFacility(facD, units.map((u) => ({ size: u.size, number: u.number })), seed);
  scene.add(fx.group);
  const lots = [];
  for (const s of fx.slots) {
    if (!s.lot) continue;
    const unit = units[s.lotIdx];
    const built = buildUnit(unit, fx.style, fac.wall);
    built.group.position.set(s.x, s.floorY || 0, slotZ());
    scene.add(built.group);
    lots.push({ unit, built, slot: s, idx: s.lotIdx });
  }
  lots.sort((a, b) => a.idx - b.idx);
  const rng = new RNG(seed + 99);
  const crowd = crowdIds ? new Crowd(scene, crowdIds, rng) : null;
  return { scene, fx, lots, crowd, fac };
}

export function disposeScene(w) {
  w?.crowd?.dispose();
  if (w?.scene) disposeTree(w.scene);
}

// light level for a "lights low" look while peeking in
export function setAmbient(w, k) {
  const L = w.fx.lights;
  if (L.hemi) L.hemi.intensity = L.hemiBase * k;
}

// ------------------------------------------------------------------ your unit
// items: S.items. Returns { scene, fx, slot, shell, placed:[{mesh,item}], cam }
export function buildHomeScene(fac, homeSize, items, cards, doorColor, seed = 5, decor = {}, cars = []) {
  const size = SIZES[homeSize.key];
  const unit = { seed: 4242, size, sizeKey: homeSize.key, props: [], number: '1' + String(homeSize.slots).padStart(2, '0') };
  const w = buildDayScene(fac, [unit], seed, { doorColor });
  const lot = w.lots[0];
  lot.slot.door.open(1);
  setBulb(lot.built.shell, true, 0.85);
  const g = lot.built.group;
  const placed = [];
  const { w: W, d: D } = size;

  // shelving along the back (and sides if deep)
  const shelves = [];
  const nBack = Math.max(1, Math.floor((W - 0.1) / 0.95));
  const sw = (W - 0.1) / nBack;
  for (let i = 0; i < nBack; i++) shelves.push({ x: -W / 2 + 0.05 + sw * (i + 0.5), z: -D + 0.26, rot: 0, w: sw - 0.04 });
  if (D > 2.6) {
    const nSide = Math.floor((D - 1.6) / 1.0);
    for (let i = 0; i < nSide; i++) {
      const z = -D + 0.6 + 1.0 * (i + 0.5) + 0.4;
      shelves.push({ x: -W / 2 + 0.25, z, rot: Math.PI / 2, w: 0.94 });
      shelves.push({ x: W / 2 - 0.25, z, rot: -Math.PI / 2, w: 0.94 });
    }
  }
  const LEVEL_Y = [0.1, 0.65, 1.2, 1.75];
  const slotsList = [];
  for (const sh of shelves) {
    const m = buildModel('shelfunit', { w: sh.w, h: 1.8, d: 0.42, levels: 4, finish: decor.shelf || 'steel' });
    m.position.set(sh.x, 0, sh.z);
    m.rotation.y = sh.rot;
    g.add(m);
    for (let lv = 0; lv < 3; lv++) {
      // three spots per level
      for (let k = 0; k < 3; k++) {
        const lx = -sh.w / 2 + (sh.w / 3) * (k + 0.5);
        const local = new THREE.Vector3(lx, LEVEL_Y[lv] + 0.0125, 0);
        local.applyAxisAngle(new THREE.Vector3(0, 1, 0), sh.rot);
        slotsList.push({ x: sh.x + local.x, y: local.y, z: sh.z + local.z, rot: sh.rot, maxW: sh.w / 3 - 0.03, maxH: lv === 2 ? 0.5 : 0.5, maxD: 0.4, level: lv });
      }
    }
  }
  // sort spots: eye level first
  slotsList.sort((a, b) => Math.abs(a.y - 1.0) - Math.abs(b.y - 1.0) || a.x - b.x);

  const small = items.filter((it) => it.size === 's' || it.size === 'm').sort((a, b) => b.value - a.value);
  const big = items.filter((it) => it.size === 'l' || it.size === 'x').sort((a, b) => b.value - a.value);
  if (cards.length) small.unshift({ isBinder: true, model: 'binder', mp: { c: '#1f3a7a', seed: 3 }, value: 1e9 });

  let si = 0;
  const overflow = [];
  for (const it of small) {
    const spot = slotsList[si];
    if (!spot) {
      overflow.push(it);
      continue;
    }
    si++;
    const m = buildModel(it.model, it.mp);
    fitInto(m, spot.maxW, spot.maxH, spot.maxD);
    m.position.set(spot.x, spot.y, spot.z);
    m.rotation.y = spot.rot + (Math.random() - 0.5) * 0.3;
    g.add(m);
    placed.push({ mesh: m, item: it });
  }
  // floor area in front of the shelves
  const floorZ0 = -D + 0.6, floorZ1 = -0.35;
  const sideInset = D > 2.6 ? 0.55 : 0.08;
  let cx = -W / 2 + sideInset, cz = floorZ0, rowD = 0;
  for (const it of [...big, ...overflow]) {
    const m = buildModel(it.model, it.mp);
    const bb = new THREE.Box3().setFromObject(m);
    const sz = bb.getSize(new THREE.Vector3());
    let s = Math.min(1, 1.1 / Math.max(sz.x, sz.z), 1.7 / sz.y);
    if (it.size === 's' || it.size === 'm') s = Math.min(s, 0.9);
    const fw = sz.x * s + 0.08, fd = sz.z * s + 0.08;
    if (cx + fw > W / 2 - sideInset) {
      cx = -W / 2 + sideInset;
      cz += rowD;
      rowD = 0;
    }
    if (cz + fd > floorZ1) break; // out of room to show; still owned
    m.scale.setScalar(s);
    const c = bb.getCenter(new THREE.Vector3());
    m.children[0].position.x -= c.x;
    m.children[0].position.z -= c.z;
    m.position.set(cx + fw / 2, 0, cz + fd / 2);
    m.rotation.y = (Math.random() - 0.5) * 0.25;
    g.add(m);
    const bl = blob(fw * 1.1, fd * 1.1, 0.45);
    bl.position.set(cx + fw / 2, 0.004, cz + fd / 2);
    g.add(bl);
    placed.push({ mesh: m, item: it });
    cx += fw;
    rowD = Math.max(rowD, fd);
  }
  for (const p of placed) p.mesh.traverse((o) => { o.userData.home = p; });
  // a doormat with whatever you want on it
  const word = (decor.mat || 'WELCOME').toUpperCase().slice(0, 14);
  const mat2 = B(0.9, 0.015, 0.5, mat('#ffffff', { map: TX.signTex(word, { bg: '#6a4a2a', fg: '#d8c49a', w: 256, h: 128, size: word.length > 9 ? 30 : 50, key: 'mat' + word }), rough: 1 }), 0, 0, 0.35);
  g.add(mat2);
  addDecor(g, decor, size, lot.built.shell);
  // your best cars, parked out front (outside places only: no cars in the hallway)
  const parked = [];
  if (['driveup', 'barn', 'container', 'night', 'hangar', 'estate'].includes(fac.style)) {
    const spots = [[-2.75, 2.0, 0.28], [3.35, 2.35, -0.32]];
    cars.slice().sort((a, b) => b.value - a.value).slice(0, 2).forEach((c, i) => {
      const hd = buildCar(c);
      const [x, z, yaw] = spots[i];
      hd.group.position.set(lot.slot.x + x, 0, z);
      hd.group.rotation.y = yaw;
      w.scene.add(hd.group);
      const rec = { mesh: hd.group, car: c };
      hd.group.traverse((o) => { o.userData.home = rec; });
      parked.push(rec);
    });
  }
  return { ...w, lot, placed, size, cars: parked };
}

// rug, lights and a mascot (see DECOR in state.js)
function addDecor(g, decor, size, shell) {
  const { w: W, d: D, h: Hh } = size;
  if (decor.rug) {
    const rw = Math.min(W - 0.4, 2.2), rd = Math.min(D * 0.45, 1.5);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(rw, rd), mat('#ffffff', { map: TX.rugTex(decor.rug), rough: 0.95, transparent: decor.rug === 'braided', alphaTest: decor.rug === 'braided' ? 0.5 : 0 }));
    rug.geometry.userData.own = true;
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.006, -D * 0.42);
    rug.receiveShadow = true;
    g.add(rug);
  }
  if (decor.lights === 'string') {
    const cols = ['#ffd27a', '#ff8a6a', '#8ad8ff', '#a8ff9a', '#ffd27a'];
    for (const z of [-D * 0.2, -D * 0.5, -D * 0.8]) {
      const n = 9;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const x = -W / 2 + 0.08 + t * (W - 0.16);
        const y = Hh - 0.08 - Math.sin(t * Math.PI) * 0.22;
        g.add(S(0.022, basic(cols[i % cols.length]), x, y, z, 8, 6));
      }
      const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(-W / 2 + 0.08, Hh - 0.06, z), new THREE.Vector3(0, Hh - 0.52, z), new THREE.Vector3(W / 2 - 0.08, Hh - 0.06, z)), 20, 0.004, 4), mat('#1b1b1b'));
      wire.geometry.userData.own = true;
      g.add(wire);
    }
    const pl = new THREE.PointLight('#ffcf8a', 2.2, D + 2, 1.6);
    pl.position.set(0, Hh - 0.4, -D * 0.5);
    g.add(pl);
  } else if (decor.lights === 'neon') {
    const t = TX.neonTex('OPEN', '#ff4f6a', { size: 96 });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.24), mat('#100c0c', { emissive: '#ffffff', emap: t, map: t, rough: 0.5 }));
    sign.geometry.userData.own = true;
    sign.position.set(0, Math.min(Hh - 0.25, 2.12), -D + 0.03);
    g.add(sign);
    const pl = new THREE.PointLight('#ff4f6a', 1.6, 3, 1.8);
    pl.position.set(0, sign.position.y, -D + 0.5);
    g.add(pl);
  } else if (decor.lights === 'chandelier') {
    const brass = mat('#c9a043', { rough: 0.28, metal: 1 });
    const crystal = mat('#eef8ff', { rough: 0.02, metal: 0.2, transparent: true, opacity: 0.75 });
    const ch = G(rod([0, 0, 0], [0, -0.35, 0], 0.008, brass), T(0.26, 0.012, brass, 0, -0.5, 0));
    ch.children[1].rotation.x = Math.PI / 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ch.add(rod([0, -0.36, 0], [Math.cos(a) * 0.26, -0.5, Math.sin(a) * 0.26], 0.006, brass), C(0.012, 0.012, 0.06, mat('#f4f1ea'), Math.cos(a) * 0.26, -0.5, Math.sin(a) * 0.26, 6), S(0.016, basic('#fff2c8'), Math.cos(a) * 0.26, -0.42, Math.sin(a) * 0.26, 6, 5));
      const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.022), crystal);
      drop.geometry.userData.own = true;
      drop.scale.y = 1.8;
      drop.position.set(Math.cos(a + 0.4) * 0.2, -0.6, Math.sin(a + 0.4) * 0.2);
      ch.add(drop);
    }
    ch.position.set(0, Hh, -D * 0.45);
    g.add(ch);
    const pl = new THREE.PointLight('#ffe2b0', 3.2, D + 3, 1.5);
    pl.position.set(0, Hh - 0.55, -D * 0.45);
    g.add(pl);
  }
  if (decor.buddy) {
    const m = buildModel(decor.buddy, { seed: 7 });
    m.position.set(W / 2 - 0.28, 0, -0.32);
    m.rotation.y = -0.6;
    g.add(m);
    const bl = blob(0.4, 0.4, 0.4);
    bl.position.set(W / 2 - 0.28, 0.004, -0.32);
    g.add(bl);
  }
}

function fitInto(m, maxW, maxH, maxD) {
  const bb = new THREE.Box3().setFromObject(m);
  const sz = bb.getSize(new THREE.Vector3());
  const s = Math.min(1, maxW / Math.max(0.01, sz.x), maxH / Math.max(0.01, sz.y), maxD / Math.max(0.01, sz.z));
  m.scale.setScalar(s);
  const c = bb.getCenter(new THREE.Vector3());
  m.children[0].position.x -= c.x;
  m.children[0].position.z -= c.z;
  m.children[0].position.y -= bb.min.y;
}

// ------------------------------------------------------------------ title
export function titleCam(w, t, aspect = 1.6) {
  // hold on the open door, with a slow sway; the logo sits bottom-left
  const fx = w.lots[1].slot.x;
  const s = Math.sin(t * 0.07) * 0.9;
  if (aspect < 1) return { pos: new THREE.Vector3(fx + 0.5 + s * 0.4, 1.55, 9.2), look: new THREE.Vector3(fx + 0.1 + s * 0.4, 0.15, 0) };
  return { pos: new THREE.Vector3(fx + 0.6 + s, 1.7, 8.2), look: new THREE.Vector3(fx - 1.6 + s, 1.2, 0) };
}
