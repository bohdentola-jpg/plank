// In-browser helper for weapontest.mjs: renders every weapon in hand (idle /
// firing / side view) into a contact sheet and measures how much of each
// weapon model sits inside the character's body (clipping). Loaded by a
// virtual page the test server serves; exposes window.__sheet.
import * as THREE from 'three';
import { Dripkin } from '../src/actors/character.js';
import { WEAPONS, WEAPON_IDS } from '../src/actors/weapons.js';
import { HATS, CLOTHES, SHOES } from '../src/actors/gear.js';

const LOOK = { skin: '#7ccf6a', pattern: 'stripes', patternColor: '#2f6b3a', crest: 'crest', eyes: '#ff9f1c', bottom: '#23263a', hat: 'none', clothes: 'tee_basic', shoes: 'kicks_white' };
const CELL = 220;

function poseState(def, firing) {
  const t = def.type;
  const st = { speed: 0, back: false, grounded: true, vy: 0, pitch: 0, aiming: firing, firing, weapon: def.id, wtype: t, goo: false, submerged: false, climbing: false, rolling: false, charge: 0, shield: false, dodge: 0, jet: false, chroma: 0.2 };
  if (!firing) return st;
  if (t === 'roller' || t === 'brush') { st.rolling = true; st.speed = 3; }
  if (t === 'charger' || t === 'stringer' || t === 'splatling' || t === 'mallet') st.charge = 0.8;
  if (t === 'brella') st.shield = false;
  return st;
}

// body volumes (from the Chromeleon build) in each part's local frame
function insideBody(m, p) {
  const v = new THREE.Vector3();
  const test = (obj, fn) => { v.copy(p); obj.worldToLocal(v); return fn(v); };
  // torso (lathe ~0.165 radius, z squashed 0.78), y 0.02..0.35 in spine space
  if (test(m.spine, (q) => q.y > 0.02 && q.y < 0.35 && (q.x / 0.15) ** 2 + (q.z / (0.15 * 0.78)) ** 2 < 1)) return 'torso';
  // backpack can
  if (test(m.pack, (q) => Math.abs(q.y) < 0.12 && q.x * q.x + q.z * q.z < 0.075 * 0.075)) return 'pack';
  // head + snout + eye turrets
  if (test(m.head, (q) => (q.x / 0.18) ** 2 + (q.y / 0.165) ** 2 + (q.z / 0.2) ** 2 < 1)) return 'head';
  if (test(m.head, (q) => (q.x / 0.075) ** 2 + ((q.y + 0.04) / 0.07) ** 2 + ((q.z - 0.16) / 0.14) ** 2 < 1)) return 'head';
  // pelvis
  if (test(m.hips, (q) => q.y < 0.05 && (q.x / 0.15) ** 2 + ((q.y - 0.05) / 0.13) ** 2 + (q.z / 0.12) ** 2 < 1)) return 'hips';
  // legs: thighs and shins as capsules
  for (const l of m.legs) {
    if (test(l.leg, (q) => q.y < -0.03 && q.y > -0.22 && q.x * q.x + q.z * q.z < 0.064 * 0.064)) return 'leg';
    if (test(l.knee, (q) => q.y < -0.03 && q.y > -0.22 && q.x * q.x + q.z * q.z < 0.05 * 0.05)) return 'leg';
  }
  return null;
}

function clipCheck(model) {
  model.root.updateMatrixWorld(true);
  let n = 0, bad = 0;
  const where = {};
  const p = new THREE.Vector3();
  for (const w of [model.weapon, model.weapon2]) {
    if (!w) continue;
    w.traverse((o) => {
      if (!o.isMesh || o.material?.side === THREE.BackSide || !o.geometry?.attributes?.position || !o.visible) return;
      if (o.parent && o.parent.isMesh && o.material?.type === 'MeshBasicMaterial' && o.geometry === o.parent.geometry) return; // outline
      const pos = o.geometry.attributes.position;
      const step = Math.max(1, Math.floor(pos.count / 160));
      for (let i = 0; i < pos.count; i += step) {
        p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
        n++;
        const r = insideBody(model, p);
        if (r) { bad++; where[r] = (where[r] || 0) + 1; }
      }
    });
  }
  return { frac: n ? bad / n : 0, where };
}

export async function makeSheet({ ids = WEAPON_IDS, ink = '#ff2e88', cols = 3 } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(CELL, CELL);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x3a3456);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x554466, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(3, 5, 4); scene.add(sun);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.4, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5a527a }));
  scene.add(floor);
  const cam = new THREE.PerspectiveCamera(36, 1, 0.05, 50);
  const views = [
    { name: 'idle', firing: false, pos: [1.6, 1.25, 2.3], look: [0.05, 0.85, 0.2] },
    { name: 'fire', firing: true, pos: [1.7, 1.3, 2.2], look: [0.0, 0.95, 0.35] },
    { name: 'side', firing: true, swing: true, pos: [-2.6, 1.35, 0.6], look: [0, 0.9, 0.35] },
  ];
  const rows = Math.ceil(ids.length / cols);
  const sheet = document.createElement('canvas');
  sheet.width = cols * views.length * CELL; sheet.height = rows * CELL;
  const sx = sheet.getContext('2d');
  sx.fillStyle = '#1b1530'; sx.fillRect(0, 0, sheet.width, sheet.height);
  const report = {};
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i], def = WEAPONS[id];
    const m = new Dripkin(LOOK, ink, id);
    m.weaponType = def.type;
    scene.add(m.root);
    report[id] = {};
    views.forEach((vw, j) => {
      const st = poseState(def, vw.firing);
      const swing = vw.swing && ['slosher', 'splatana', 'ringer', 'mallet', 'roller', 'brush'].includes(def.type);
      if (swing) st.charge = 0; // mid-swing (the flick animation at its peak)
      for (let k = 0; k < 40; k++) { if (swing) { m.flick = 0.5; m.flickKind = def.type === 'mallet' ? 'v' : 'h'; } m.update(0.05, st); }
      report[id][vw.name] = clipCheck(m);
      cam.position.set(...vw.pos); cam.lookAt(...vw.look);
      renderer.render(scene, cam);
      const cx = ((i % cols) * views.length + j) * CELL, cy = Math.floor(i / cols) * CELL;
      sx.drawImage(renderer.domElement, cx, cy);
      if (j === 0) {
        sx.fillStyle = 'rgba(0,0,0,.55)'; sx.fillRect(cx, cy, CELL * 3, 20);
        sx.fillStyle = '#fff'; sx.font = 'bold 13px sans-serif';
        const r = report[id];
        sx.fillText(`${def.name} · ${def.cls}   clip idle ${(r.idle.frac * 100).toFixed(1)}%`, cx + 6, cy + 14);
      }
      if (j === 1) {
        const r = report[id].fire;
        sx.fillStyle = r.frac > 0.02 ? '#ff8080' : '#9dffb0'; sx.font = 'bold 12px sans-serif';
        sx.fillText(`fire ${(r.frac * 100).toFixed(1)}% ${Object.keys(r.where).join(',')}`, cx + 6, cy + CELL - 8);
      }
    });
    scene.remove(m.root);
    m.dispose();
    await new Promise((r) => setTimeout(r, 0));
  }
  renderer.dispose();
  return { png: sheet.toDataURL('image/png'), report };
}

// every gear piece on a Chromeleon (front 3/4 + back), for eyeballing fit
export async function makeGearSheet({ ids = null, cols = 4 } = {}) {
  const items = [...HATS.map((g) => ['hat', g]), ...CLOTHES.map((g) => ['clothes', g]), ...SHOES.map((g) => ['shoes', g])].filter(([, g]) => g.id !== 'none' && (!ids || ids.includes(g.id)));
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  const C2 = 200;
  renderer.setSize(C2, C2);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x3a3456);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x554466, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(3, 5, 4); scene.add(sun);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
  const rows = Math.ceil(items.length / cols);
  const sheet = document.createElement('canvas');
  sheet.width = cols * 2 * C2; sheet.height = rows * C2;
  const sx = sheet.getContext('2d');
  for (let i = 0; i < items.length; i++) {
    const [slot, g] = items[i];
    const look = { ...LOOK, hat: slot === 'hat' ? g.id : 'none', clothes: slot === 'clothes' ? g.id : 'tee_basic', shoes: slot === 'shoes' ? g.id : 'kicks_white' };
    const m = new Dripkin(look, '#ff2e88', null);
    scene.add(m.root);
    for (let k = 0; k < 10; k++) m.update(0.05, { speed: 0, grounded: true, pitch: 0, wtype: 'none' });
    const focus = slot === 'hat' ? [0, 1.35, 0] : slot === 'clothes' ? [0, 0.9, 0] : [0, 0.25, 0];
    const dist = slot === 'clothes' ? 2.6 : 1.5;
    [[0.6, 0.25], [Math.PI + 0.5, 0.25]].forEach(([yaw, pitch], j) => {
      cam.position.set(focus[0] + Math.sin(yaw) * dist, focus[1] + pitch * dist, focus[2] + Math.cos(yaw) * dist);
      cam.lookAt(...focus);
      renderer.render(scene, cam);
      const cx = ((i % cols) * 2 + j) * C2, cy = Math.floor(i / cols) * C2;
      sx.drawImage(renderer.domElement, cx, cy);
      if (j === 0) { sx.fillStyle = 'rgba(0,0,0,.55)'; sx.fillRect(cx, cy, C2 * 2, 18); sx.fillStyle = '#fff'; sx.font = 'bold 12px sans-serif'; sx.fillText(`${g.name} (${g.style})${g.story ? ' ★' : g.ach ? ' 🏆' : ''}`, cx + 5, cy + 13); }
    });
    scene.remove(m.root); m.dispose();
    await new Promise((r) => setTimeout(r, 0));
  }
  renderer.dispose();
  return { png: sheet.toDataURL('image/png'), n: items.length };
}

window.__sheet = { makeSheet, makeGearSheet };
