// Page-side half of tools/overlaptest.mjs for characters: builds Chromeleons in
// every hat × crest × clothes × shoe style and pose, measures part-vs-part
// clipping and ground contact, sits them on every seat in the furniture
// catalog, and renders contact sheets. Runs on a blank page (/__sheet).
import * as THREE from 'three';
import { Chromeleon } from '/chroma/src/actors/character.js';
import { HATS, CLOTHES, SHOES, CRESTS } from '/chroma/src/actors/gear.js';
import { WEAPONS, WEAPON_IDS } from '/chroma/src/actors/weapons.js';
import { FURNITURE, FURNITURE_IDS, FurnKit } from '/chroma/src/world/furniture.js';
import { charClip, charFeet, charRecords, pairDepth, satDepth, lowestOf } from './overlap-probe.js';

const r3 = (v) => Math.round(v * 1000) / 1000;
const uniq = (arr, key) => { const m = new Map(); for (const a of arr) if (!m.has(a[key])) m.set(a[key], a); return [...m.values()]; };

// One representative item per style, so new gear styles are covered automatically
export const HAT_STYLES = uniq(HATS, 'style');
export const CLOTH_STYLES = uniq(CLOTHES, 'style');
export const SHOE_STYLES = uniq(SHOES, 'style');

const BASE = { skin: '#7ccf6a', pattern: 'stripes', patternColor: '#2f6b3a', crest: 'crest', eyes: '#ff9f1c', bottom: '#3d405b', hat: 'none', clothes: 'tee_basic', shoes: 'kicks_white' };

// Expected contacts inside one character: joints and things that are worn on something.
// Depth limits in metres (Infinity = never report).
export const JOINTS = {
  'pelvis|thigh': Infinity, 'shin|thigh': Infinity, 'shin|shoe': Infinity, 'pelvis|torso': Infinity, 'pelvis|tail': Infinity,
  'neck|torso': Infinity, 'head|neck': Infinity, 'torso|upperArm': Infinity, 'shoulder|torso': Infinity, 'shoulder|upperArm': Infinity,
  'forearm|upperArm': Infinity, 'forearm|hand': Infinity, 'head|eye': Infinity, 'crest|head': Infinity, 'hat|head': Infinity,
  'crestCap|head': Infinity, 'crest|crestCap': Infinity, 'crestCap|eye': 0.04,
  'head|mouth': Infinity, 'head|tongue': Infinity, 'mouth|tongue': Infinity, 'clothes|torso': Infinity, 'hood|torso': Infinity, 'collar|torso': Infinity,
  'collar|neck': Infinity, 'hood|neck': Infinity, 'shoulder|clothes': Infinity, 'forearm|shoulder': 0.02,
  'pack|torso': 0.06, 'tail|thigh': 0.045, 'jet|torso': 0.07, 'jet|pack': Infinity, 'dive|*': Infinity,
  // small designed contacts: the hood bunched under the head, the tail coming out from under a
  // shirt hem, the chin meeting the collar when looking down, horn/fin roots against the eyes
  'head|hood': 0.05, 'tail|torso': 0.07, 'collar|head': 0.03, 'head|torso': 0.025, 'shoe|tail': 0.03, 'jet|tail': 0.02,
  'crest|eye': 0.04, 'crestCap|hat': 0.035, 'eye|hat': 0.015, 'crest|hood': 0.02, 'crest|pack': 0.02,
  // a tucked crest seen from the head centre "crosses" a brim it actually passes under (checked by eye)
  'crest|hat': 0.03,
  // soft clothes brushing: arms swinging past a jacket's side, crossing a pocket, a tucked roll
  'hand|torso': 0.025, 'forearm|torso': 0.02, 'clothes|forearm': 0.02, 'clothes|upperArm': 0.025, 'hood|pack': 0.015, 'thigh|torso': 0.03,
  'clothes|tail': 0.07, 'collar|head': 0.04, 'clothes|hand': 0.02, 'collar|pack': 0.02, 'clothes|shoulder': 0.02, 'shoe|tail': 0.035,
  'clothes|pack': 0.025, 'shoe|thigh': 0.02, // waistbands behind the can; a tall boot top meeting the thigh in a tucked roll
  'hand|weapon': Infinity, 'forearm|weapon': 0.03,
};
const BAND = new Set(['visor', 'bandana', 'headphones', 'goggles']);
function allowFor(look = {}) {
  const a = { ...JOINTS };
  const hs = HATS.find((h) => h.id === look.hat)?.style;
  // fans tuck under a crown's rim and spread out behind it; the from-the-centre poke test
  // overcounts right at the rim (checked by eye on the close-up sheet)
  if (look.crest === 'fan' && hs && !BAND.has(hs)) a['crest|hat'] = 0.14;
  if (hs === 'party') a['crestCap|hat'] = 0.07; // the cone's base sits down in the crest
  if (['raincoat', 'coat', 'guardcoat', 'seacoat'].includes(CLOTHES.find((c) => c.id === look.clothes)?.style)) {
    // known limit: a long coat's hem can't follow swinging thighs without cloth sim
    a['thigh|torso'] = 0.16; a['clothes|thigh'] = 0.16; a['collar|hood'] = 0.04; a['tail|torso'] = 0.11;
    a['hand|torso'] = 0.045; a['forearm|torso'] = 0.025; a['clothes|forearm'] = 0.03; // arms brushing the flared hem
    // the Guard greatcoat's sash wraps the chest under the arms and runs behind the ink can
    a['clothes|upperArm'] = 0.04; a['clothes|pack'] = 0.035;
  }
  // the dive form only shows mid-transition
  for (const p of ['pelvis', 'thigh', 'shin', 'shoe', 'torso', 'tail', 'neck', 'head', 'eye', 'crest', 'hat', 'mouth', 'tongue', 'upperArm', 'shoulder', 'forearm', 'hand', 'pack', 'jet', 'clothes', 'hood', 'collar', 'weapon']) a[[p, 'dive'].sort().join('|')] = Infinity;
  return a;
}

// ------------------------------------------------------------------ poses
const ST = (o = {}) => ({ speed: 0, grounded: true, vy: 0, pitch: 0, aiming: false, firing: false, weapon: null, ...o });
export const POSES = [
  { id: 'idle' },
  { id: 'run', st: { speed: 6 }, samples: 6 },
  { id: 'jumpUp', st: { grounded: false, vy: 5 } },
  { id: 'fall', st: { grounded: false, vy: -6 } },
  { id: 'aim', st: { aiming: true } },
  { id: 'aimUp', st: { aiming: true, pitch: -0.9 } },
  { id: 'aimDown', st: { aiming: true, pitch: 0.7 } },
  { id: 'wave', emote: 'wave', t: [0.17, 0.52] },
  { id: 'cheer', emote: 'cheer', t: [0.22, 0.45] },
  { id: 'dance', emote: 'dance', t: [Math.PI / 16, 3 * Math.PI / 16] },
  { id: 'sad', emote: 'sad' },
  { id: 'think', emote: 'think' },
  { id: 'sit', emote: 'sit' },
  { id: 'tongue', emote: 'tongue' },
  { id: 'talk', emote: 'talk', t: [0.4, 1.2] },
  { id: 'pose', emote: 'pose' },
  { id: 'dodge', st: { dodge: 0.45 } },
  { id: 'jet', st: { grounded: false, jet: true, vy: 0 } },
];

export function applyPose(ch, P, sample = 0) {
  ch.emote = P.emote || null;
  const st = ST({ weapon: ch.weaponId, wtype: ch.weaponType, ...(P.st || {}) });
  ch.time = 1;
  for (let i = 0; i < 45; i++) ch.update(1 / 30, st);
  if (P.samples) for (let i = 0; i < sample * 3; i++) ch.update(1 / 30, st); // walk along the stride
  if (P.t) { ch.time = P.t[sample % P.t.length] - 1 / 30; ch.update(1 / 30, st); }
  ch.root.updateMatrixWorld(true);
}
const variants = (P) => (P.samples ? P.samples : P.t ? P.t.length : 1);

function make(look, weapon = null) {
  const ch = new Chromeleon({ ...BASE, ...look }, '#ff2e88', weapon);
  if (weapon) ch.weaponType = WEAPONS[weapon]?.type;
  return ch;
}

// ------------------------------------------------------------------ clipping matrix
export function clipMatrix(opts = {}) {
  const allow = allowFor();
  const tol = opts.tol ?? 0.015;
  const found = new Map(); // pair -> {depth, where[]}
  let configs = 0;
  const note = (look, pose, k, hits) => {
    for (const h of hits) {
      const key = h.pair;
      const L = { ...BASE, ...look };
      const where = `${L.hat}/${L.crest}/${L.clothes}/${L.shoes}@${pose}${k ? '#' + k : ''}`;
      const f = found.get(key) || { pair: key, depth: 0, n: 0, worst: '', examples: [] };
      f.n++;
      if (h.depth > f.depth) { f.depth = h.depth; f.worst = where; f.a = h.a; f.b = h.b; }
      if (f.examples.length < 6) f.examples.push(where);
      found.set(key, f);
    }
  };
  const run = (look, poses, weapon = null) => {
    const ch = make(look, weapon);
    const al = allowFor(look);
    for (const P of poses) for (let k = 0; k < variants(P); k++) {
      applyPose(ch, P, k);
      configs++;
      note(look, P.id, k, charClip(ch, al, tol));
    }
    ch.dispose();
  };
  // 1) every hat style × crest: head-area poses
  const headPoses = POSES.filter((p) => ['idle', 'sad', 'cheer', 'aimUp', 'aimDown', 'dance', 'think'].includes(p.id));
  for (const h of HAT_STYLES) for (const c of CRESTS) for (const cl of opts.quick ? [CLOTH_STYLES[0]] : CLOTH_STYLES) run({ hat: h.id, crest: c, clothes: cl.id }, opts.quick ? headPoses.slice(0, 2) : headPoses);
  // 2) every clothes style × crest: all poses, bare crest
  for (const cl of CLOTH_STYLES) for (const c of CRESTS) run({ clothes: cl.id, crest: c }, POSES);
  // 3) every shoe style: all poses
  for (const s of SHOE_STYLES) run({ shoes: s.id }, POSES);
  return { configs, pairs: [...found.values()].sort((a, b) => b.depth - a.depth) };
}

// weapons in hand vs the body (weapon models belong to the arsenal work; reported, not fixed here)
export function weaponMatrix() {
  const allow = allowFor();
  const out = [];
  const poses = POSES.filter((p) => ['idle', 'run', 'aim', 'aimUp', 'aimDown', 'jumpUp', 'fall'].includes(p.id));
  for (const id of WEAPON_IDS) for (const cl of [CLOTHES.find((c) => c.style === 'raincoat') || CLOTHES[0], CLOTHES[0]]) {
    const ch = make({ clothes: cl.id, hat: 'bucket_sun' }, id);
    for (const P of poses) for (let k = 0; k < variants(P); k++) {
      applyPose(ch, P, k);
      for (const h of charClip(ch, allow, 0.015)) if (/weapon/.test(h.pair)) out.push({ weapon: id, pose: P.id + (k ? '#' + k : ''), clothes: cl.style, ...h });
      // the weapon dipping below the ground plane while standing
      if (P.st?.grounded !== false) {
        const lo = lowestOf(ch.weapon);
        if (lo < -0.02) out.push({ weapon: id, pose: P.id + (k ? '#' + k : ''), clothes: cl.style, pair: 'weapon|ground', depth: r3(-lo) });
      }
    }
    ch.dispose();
  }
  const best = new Map();
  for (const o of out) { const k = `${o.weapon}|${o.pair}`; if (!best.has(k) || best.get(k).depth < o.depth) best.set(k, o); }
  return [...best.values()].sort((a, b) => b.depth - a.depth);
}

// ------------------------------------------------------------------ feet on the ground
export function feetCheck() {
  const out = [];
  for (const s of SHOE_STYLES) {
    const ch = make({ shoes: s.id });
    applyPose(ch, POSES[0]);
    const idle = charFeet(ch).low;
    // run: the lowest foot over a stride (both feet in the air at times is fine; sinking isn't)
    let runMin = Infinity, runMaxLow = -Infinity;
    const P = POSES[1];
    applyPose(ch, P, 0);
    for (let i = 0; i < 40; i++) {
      ch.update(1 / 30, ST({ speed: 6 }));
      ch.root.updateMatrixWorld(true);
      const lo = charFeet(ch).low;
      runMin = Math.min(runMin, lo); runMaxLow = Math.max(runMaxLow, lo);
    }
    const walk = (() => { applyPose(ch, { id: 'walk', st: { speed: 2 } }); let m = Infinity; for (let i = 0; i < 40; i++) { ch.update(1 / 30, ST({ speed: 2 })); ch.root.updateMatrixWorld(true); m = Math.min(m, charFeet(ch).low); } return m; })();
    out.push({ shoe: s.style, id: s.id, idle: r3(idle), walkMin: r3(walk), runMin: r3(runMin), runHighestLow: r3(runMaxLow) });
    ch.dispose();
  }
  return out;
}

// ------------------------------------------------------------------ seats
// Sits a character on every seat of every furniture item, the way the house does
// (root = seat height - 0.36, facing the item's front or the seat's own yaw).
export function seatCheck() {
  const kit = new FurnKit('#ff2e88');
  const allow = allowFor();
  const out = [];
  for (const id of FURNITURE_IDS) {
    const def = FURNITURE[id];
    if (def.use !== 'sit' && def.use !== 'sleep') continue;
    const built = def.build(kit);
    const g = built.group;
    g.updateMatrixWorld(true);
    const seats = def.seats || [[0, 0, def.h]];
    seats.forEach((s, si) => {
      const [sx, sz, sy, syaw = 0] = s;
      const ch = make({ clothes: 'hoodie_grape', crest: 'round' });
      ch.root.position.set(sx, sy - 0.36, sz);
      ch.root.rotation.y = syaw;
      applyPose(ch, { id: 'sit', emote: 'sit' });
      const hp = new THREE.Vector3(); ch.hips.getWorldPosition(hp);
      const pel = lowestOf(ch.hips, (o) => o.parent === ch.hips);
      const ray = new THREE.Raycaster(new THREE.Vector3(hp.x, hp.y + 0.05, hp.z), new THREE.Vector3(0, -1, 0), 0, 3);
      const hit = ray.intersectObject(g, true)[0];
      const seatY = hit ? hit.point.y : 0;
      const feet = charFeet(ch).lows;
      // body parts vs the furniture's meshes
      const parts = charRecords(ch, ch.root);
      const furn = [];
      g.traverse((o) => { if (o.isMesh && o.visible && !(o.material?.transparent && o.material.opacity < 0.3)) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); furn.push(o); } });
      const fr = furn.map((m) => { const rec = { mesh: m, inst: -1, kind: kindOf(m.geometry), boxy: m.geometry.type === 'BoxGeometry', m: m.matrixWorld.clone() }; rec.obb = obbOf(m.geometry.boundingBox, rec.m); rec.aabb = new THREE.Box3().setFromObject(m); rec.label = m.geometry.type; return rec; });
      const clips = [];
      for (const A of parts) for (const B of fr) {
        if (!A.aabb.intersectsBox(B.aabb) || satDepth(A.obb, B.obb) <= 0.02) continue;
        const pr = pairDepth(A, B);
        if (pr.depth == null || pr.depth <= 0.025) continue;
        // sitting into a soft cushion a little is fine
        if (/pelvis|thigh/.test(A.part) && pr.depth < 0.05 && hp.y > B.aabb.max.y - 0.2) continue;
        clips.push({ part: A.part, what: B.label, depth: r3(pr.depth) });
      }
      const best = new Map();
      for (const c of clips) { const k = c.part.replace(/[LR]$/, ''); if (!best.has(k) || best.get(k).depth < c.depth) best.set(k, c); }
      out.push({ id, seat: si, use: def.use, pelvisGap: r3(pel - seatY), feet: feet.map(r3), clips: [...best.values()] });
      ch.dispose();
    });
  }
  kit.dispose();
  return out;
}
// Every catalog piece on its own: does it stand on the floor (or hang flush on the wall),
// stay inside the footprint the decorator reserves for it, and is its `top` (where small
// things get put) really the height of its top surface?
export function furnCheck() {
  const kit = new FurnKit('#ff2e88');
  const out = [];
  const ray = new THREE.Raycaster();
  for (const id of FURNITURE_IDS) {
    const def = FURNITURE[id];
    const built = def.build(kit, { trophies: 3 });
    const g = built.group;
    built.update?.(0, 0, { on: true, ...(built.state || {}) }, {}); // animated parts (fish) to their places
    g.updateMatrixWorld(true);
    // ignore the fake light pools and glows, which are meant to spill
    const solid = [];
    g.traverse((o) => { if (o.isMesh && o.visible && !(o.material?.transparent && o.material.opacity < 0.3) && !(o.material?.blending === THREE.AdditiveBlending)) solid.push(o); });
    const bb = new THREE.Box3();
    for (const m of solid) bb.expandByObject(m);
    const issues = [];
    if (def.kind === 'wall') {
      const dd = def.dd ?? 0.1;
      if (bb.min.z < -0.006) issues.push(`back sinks ${r3(-bb.min.z)} into the wall`);
      if (bb.max.z > dd + 0.08) issues.push(`sticks out ${r3(bb.max.z)} (dd ${dd})`);
      const ox = Math.max(bb.max.x - def.w / 2, -def.w / 2 - bb.min.x), oy = Math.max(bb.max.y - def.h / 2, -def.h / 2 - bb.min.y);
      if (ox > 0.06 || oy > 0.06) issues.push(`outside its ${def.w}×${def.h} wall slot by ${r3(Math.max(ox, oy))}`);
    } else {
      if (bb.min.y > 0.012) issues.push(`floats ${r3(bb.min.y)}`);
      if (bb.min.y < -0.012) issues.push(`sinks ${r3(-bb.min.y)}`);
      const ox = Math.max(bb.max.x - def.w / 2, -def.w / 2 - bb.min.x), oz = Math.max(bb.max.z - def.d / 2, -def.d / 2 - bb.min.z);
      if (Math.max(ox, oz) > 0.06) issues.push(`spills ${r3(Math.max(ox, oz))} past its ${def.w}×${def.d} footprint`);
      if (def.top) {
        // the surface most sample points land on (built-in things like the desk's laptop sit above it)
        const hits = [];
        for (const [x, z] of [[0, 0], [0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]]) {
          ray.set(new THREE.Vector3(x * def.w, 5, z * def.d), new THREE.Vector3(0, -1, 0));
          const h = ray.intersectObjects(solid, false)[0];
          if (h) hits.push(h.point.y);
        }
        const top = hits.sort((a, b) => a - b)[Math.floor(hits.length / 2)] ?? -Infinity;
        if (Math.abs(top - def.top) > 0.015) issues.push(`top surface at ${r3(top)}, things are put at ${def.top}`);
      }
    }
    if (issues.length) out.push({ id, kind: def.kind, issues });
  }
  kit.dispose();
  return out;
}

function kindOf(g) {
  const t = g.type, p = g.parameters || {};
  if (t === 'PlaneGeometry' || t === 'CircleGeometry' || t === 'RingGeometry' || t === 'ShapeGeometry') return 'sheet';
  if ((t === 'CylinderGeometry' && p.openEnded) || (t === 'SphereGeometry' && ((p.phiLength ?? 7) < 6.28 || (p.thetaLength ?? 4) < 3.14))) return 'open';
  return 'closed';
}
function obbOf(bb, m) {
  const c = bb.getCenter(new THREE.Vector3()).applyMatrix4(m);
  const s = bb.getSize(new THREE.Vector3());
  const e = m.elements;
  const ax = [new THREE.Vector3(e[0], e[1], e[2]), new THREE.Vector3(e[4], e[5], e[6]), new THREE.Vector3(e[8], e[9], e[10])];
  const h = [s.x / 2, s.y / 2, s.z / 2];
  for (let i = 0; i < 3; i++) { const l = ax[i].length() || 1; ax[i].divideScalar(l); h[i] *= l; }
  return { c, ax, h };
}

// ------------------------------------------------------------------ contact sheets
let R = null;
function renderer() {
  if (R) return R;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setScissorTest(true);
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xeef4ff, 0x6a5a50, 1.6));
  const sun = new THREE.DirectionalLight(0xfff1dd, 2.4); sun.position.set(2, 4, 3); scene.add(sun);
  const back = new THREE.DirectionalLight(0x9fc8ff, 0.8); back.position.set(-3, 2, -3); scene.add(back);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshStandardMaterial({ color: 0x8a8f9e, roughness: 0.9 }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const grid = new THREE.GridHelper(6, 30, 0x5b6070, 0x6b7080); grid.position.y = 0.001; scene.add(grid);
  const labels = document.createElement('div');
  labels.style.cssText = 'position:fixed;inset:0;pointer-events:none;font:600 11px/1.1 system-ui,sans-serif;color:#fff;text-shadow:0 1px 2px #000';
  document.body.appendChild(labels);
  R = { renderer, scene, ground, grid, labels, cam: new THREE.PerspectiveCamera(30, 1, 0.02, 50) };
  return R;
}

// cells: [{label, build(scene) -> object to remove, cam: {pos:[...], look:[...], fov}}]
export function sheet(title, cols, cells, opts = {}) {
  const { renderer: rd, scene, labels, cam } = renderer();
  const W = innerWidth, H = innerHeight - 22;
  const rows = Math.ceil(cells.length / cols);
  const cw = Math.floor(W / cols), chh = Math.floor(H / rows);
  labels.innerHTML = `<div style="position:absolute;left:6px;top:4px;font-size:13px">${title}</div>`;
  rd.setScissor(0, 0, W, innerHeight); rd.setViewport(0, 0, W, innerHeight);
  rd.setClearColor(0x20222c); rd.clear();
  R.ground.visible = R.grid.visible = opts.ground !== false;
  cells.forEach((c, i) => {
    const x = (i % cols) * cw, y = Math.floor(i / cols) * chh + 22;
    const obj = c.build(scene);
    cam.fov = c.cam.fov || 30; cam.aspect = cw / chh; cam.updateProjectionMatrix();
    cam.position.set(...c.cam.pos); cam.lookAt(...c.cam.look);
    rd.setViewport(x, innerHeight - y - chh, cw, chh); rd.setScissor(x, innerHeight - y - chh, cw, chh);
    rd.setClearColor(i % 2 ? 0x2a2d3a : 0x262935); rd.clear();
    rd.render(scene, cam);
    if (obj) { scene.remove(obj); obj.userData.dispose?.(); }
    const l = document.createElement('div');
    l.style.cssText = `position:absolute;left:${x + 3}px;top:${y + 2}px;max-width:${cw - 6}px`;
    l.innerHTML = c.label;
    labels.appendChild(l);
  });
}

const charCell = (look, P, k, cam, label, weapon = null) => ({
  label,
  cam,
  build(scene) {
    const ch = make(look, weapon);
    applyPose(ch, P, k);
    scene.add(ch.root);
    ch.root.userData.dispose = () => ch.dispose();
    return ch.root;
  },
});
const HEAD_FRONT = { pos: [1.1, 1.72, 1.5], look: [0, 1.36, 0], fov: 24 };
const HEAD_BACK = { pos: [-1.15, 1.78, -1.4], look: [0, 1.36, 0], fov: 24 };
const HEAD_SIDE = { pos: [1.8, 1.45, 0.05], look: [0, 1.36, 0], fov: 22 };
const BODY = { pos: [1.9, 1.35, 3.1], look: [0, 0.78, 0], fov: 30 };
const BODY_BACK = { pos: [-2.1, 1.4, -2.9], look: [0, 0.78, 0], fov: 30 };
const FEET = { pos: [1.1, 0.12, 0.25], look: [0, 0.08, 0.05], fov: 22 };

const CLOSE = (pos, look, fov = 20) => ({ pos, look, fov });
// heads_front / heads_back / heads_side, 12 hat styles per sheet (heads_front2... for the rest)
function headSheets() {
  const out = {};
  for (const [kind, cam, title] of [['front', HEAD_FRONT, 'front 3/4'], ['back', HEAD_BACK, 'back 3/4'], ['side', HEAD_SIDE, 'side']]) {
    for (let p = 0; p * 12 < HAT_STYLES.length; p++) {
      const styles = HAT_STYLES.slice(p * 12, p * 12 + 12);
      out[`heads_${kind}${p ? p + 1 : ''}`] = () => sheet(`Hats × crests (${title})${p ? ' ' + (p + 1) : ''}`, CRESTS.length * 2, styles.flatMap((h) => CRESTS.map((c) => charCell({ hat: h.id, crest: c }, POSES[0], 0, cam, `${h.style} / ${c}`))));
    }
  }
  return out;
}
export const SHEET_NAMES = () => Object.keys(SHEETS);
// the story-reward outfits and the long new pieces, big enough to judge
const OUTFITS = {
  guard: { hat: 'guard_circlet', clothes: 'guard_coat', shoes: 'guard_boots', crest: 'crest' },
  wayfinder: { hat: 'wayfinder_hat', clothes: 'wayfinder_coat', shoes: 'wayfinder_boots', crest: 'fan' },
};
const seatCell = (look, cam, label) => ({
  label, cam,
  build(scene) {
    const grp = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.5), new THREE.MeshStandardMaterial({ color: 0x7a6a5a, roughness: 0.8 }));
    seat.position.set(0, 0.35, -0.05); grp.add(seat);
    const ch = make(look);
    ch.root.position.y = 0.7 + 0.034 - 0.36 - 0.014;
    applyPose(ch, { id: 'sit', emote: 'sit' });
    grp.add(ch.root); scene.add(grp);
    grp.userData.dispose = () => { ch.dispose(); seat.geometry.dispose(); seat.material.dispose(); };
    return grp;
  },
});
const OUT_FRONT = { pos: [1.3, 1.25, 2.3], look: [0, 0.72, 0], fov: 32 };
const OUT_BACK = { pos: [-1.3, 1.3, -2.3], look: [0, 0.75, 0], fov: 32 };
const OUT_SIT = { pos: [1.6, 1.5, 2.2], look: [0, 0.85, 0], fov: 34 };

export const SHEETS = {
  outfits: () => sheet('Reward outfits + long coats (front / back / seated / running)', 4, [
    ...['guard', 'wayfinder'].flatMap((k) => [
      charCell(OUTFITS[k], POSES[0], 0, OUT_FRONT, `${k} front`),
      charCell(OUTFITS[k], POSES[0], 0, OUT_BACK, `${k} back (badge on the ink can)`),
      seatCell(OUTFITS[k], OUT_SIT, `${k} seated (hem rides up)`),
      charCell(OUTFITS[k], POSES[1], 2, OUT_FRONT, `${k} running`),
    ]),
    seatCell({ clothes: 'coat_trench', shoes: 'rainboot_yellow' }, OUT_SIT, 'trench + rain boots seated'),
    charCell({ clothes: 'overalls_denim' }, POSES[0], 0, OUT_BACK, 'overalls back'),
    charCell({ clothes: 'apron_art', hat: 'chef' }, POSES.find((p) => p.id === 'think'), 0, OUT_FRONT, 'apron + chef, think'),
    charCell({ clothes: 'sweater_forest', shoes: 'flipper_lime' }, { id: 'walk', st: { speed: 2 } }, 0, OUT_FRONT, 'sweater + flippers walking'),
  ]),
  closeups: () => sheet('Close-ups', 4, [
    charCell({ crest: 'round' }, POSES[0], 0, CLOSE([1.1, 1.55, 0.95], [0, 1.28, 0.02]), 'round dome vs eye'),
    charCell({ crest: 'round' }, POSES[0], 0, CLOSE([1.4, 1.3, 0.0], [0, 1.28, 0]), 'round dome side'),
    charCell({ crest: 'fan', hat: 'beanie_mint' }, POSES[0], 0, CLOSE([-1.1, 1.6, -1.05], [0, 1.28, 0]), 'beanie + fan back'),
    charCell({ crest: 'fan', hat: 'cap_red' }, POSES[0], 0, CLOSE([-1.2, 1.45, -0.9], [0, 1.28, 0]), 'cap + fan back'),
    charCell({ clothes: 'tee_basic' }, POSES.find((p) => p.id === 'think'), 0, CLOSE([1.2, 1.35, 1.5], [0, 1.0, 0], 28), 'think'),
    charCell({ clothes: 'tee_basic' }, POSES.find((p) => p.id === 'talk'), 0, CLOSE([0.75, 1.3, 1.2], [0, 1.18, 0.05], 22), 'talk (mouth open)'),
    charCell({ clothes: 'hoodie_grape' }, POSES[0], 0, CLOSE([-0.9, 1.1, -1.0], [0, 0.85, 0], 26), 'hoodie: hood + pack'),
    charCell({ clothes: 'tee_basic', hat: 'cap_red' }, POSES.find((p) => p.id === 'dodge'), 0, CLOSE([2.0, 0.9, 1.4], [0, 0.7, 0], 34), 'dodge roll mid-air'),
    charCell({ clothes: 'raincoat' }, POSES[1], 2, CLOSE([1.5, 0.9, 1.6], [0, 0.55, 0], 30), 'raincoat run'),
    charCell({ clothes: 'raincoat' }, POSES.find((p) => p.id === 'wave'), 1, CLOSE([0.9, 1.3, 1.2], [0, 1.1, 0], 28), 'wave'),
    charCell({ clothes: 'vest', crest: 'horns', hat: 'visor_blue' }, POSES[0], 0, CLOSE([1.0, 1.5, 1.3], [0, 1.28, 0], 22), 'visor + horns'),
    charCell({ clothes: 'tee_basic', crest: 'crest', hat: 'phones' }, POSES[0], 0, CLOSE([1.3, 1.55, 0.9], [0, 1.3, 0], 22), 'headphones + casque'),
    charCell({ clothes: 'tee_basic', crest: 'crest', hat: 'bucket_sun' }, POSES[0], 0, CLOSE([-1.2, 1.5, -0.9], [0, 1.3, 0], 22), 'bucket + casque (back)'),
  ]),
  ...headSheets(),
  clothes: () => {
    const poses = ['idle', 'run', 'cheer', 'dance', 'think', 'sit', 'pose'].map((id) => POSES.find((p) => p.id === id));
    return sheet('Clothes × poses (front)', poses.length, CLOTH_STYLES.flatMap((cl) => poses.map((P) => charCell({ clothes: cl.id, crest: 'fan' }, P, 0, BODY, `${cl.style} · ${P.id}`))));
  },
  clothes_back: () => {
    const poses = ['idle', 'run', 'wave', 'dance', 'sad', 'sit', 'jumpUp'].map((id) => POSES.find((p) => p.id === id));
    return sheet('Clothes × poses (back: tail, pack, hood)', poses.length, CLOTH_STYLES.flatMap((cl) => poses.map((P) => charCell({ clothes: cl.id, crest: 'round', hat: 'cap_back' }, P, 0, BODY_BACK, `${cl.style} · ${P.id}`))));
  },
  shoes: () => sheet('Shoes at the ground line (idle / walk / run)', 3, SHOE_STYLES.flatMap((s) => [
    charCell({ shoes: s.id }, POSES[0], 0, FEET, `${s.style} idle`),
    charCell({ shoes: s.id }, { id: 'walk', st: { speed: 2 } }, 0, FEET, `${s.style} walk`),
    charCell({ shoes: s.id }, POSES[1], 2, FEET, `${s.style} run`),
  ])),
  poses: () => sheet('Every pose (Casque crest, cap, hoodie)', 6, POSES.flatMap((P) => Array.from({ length: Math.min(2, variants(P)) }, (_, k) => charCell({ hat: 'cap_red', clothes: 'hoodie_grape' }, P, k, BODY, `${P.id}${k ? ' #' + k : ''}`)))),
  weapon_sheet: () => sheet('Weapons in hand (idle / aim) — weapon models are the arsenal work', 6, WEAPON_IDS.flatMap((id) => [
    charCell({ clothes: 'raincoat' }, POSES[0], 0, BODY, `${id} idle`, id),
    charCell({ clothes: 'raincoat' }, POSES[4], 0, BODY, `${id} aim`, id),
  ])),
  seat_sheet: () => {
    const kit = new FurnKit('#ff2e88');
    const cells = [];
    for (const id of FURNITURE_IDS) {
      const def = FURNITURE[id];
      if (def.use !== 'sit' && def.use !== 'sleep') continue;
      (def.seats || [[0, 0, def.h]]).forEach((s, si) => {
        const [sx, sz, sy, syaw = 0] = s;
        const side = Math.sin(syaw) || 0, fwd = Math.cos(syaw);
        cells.push({
          label: `${id} seat ${si}`,
          cam: { pos: [sx + 1.6 * fwd + 2.0 * side + 0.9, 1.5, sz + 2.2 * fwd - 1.2 * side], look: [sx, sy * 0.7 + 0.2, sz], fov: 36 },
          build(scene) {
            const grp = new THREE.Group();
            const b = def.build(kit); grp.add(b.group);
            const ch = make({ clothes: 'hoodie_grape', crest: 'round', hat: 'beanie_mint' });
            ch.root.position.set(sx, sy - 0.36, sz); ch.root.rotation.y = syaw;
            applyPose(ch, { id: 'sit', emote: 'sit' });
            grp.add(ch.root);
            scene.add(grp);
            grp.userData.dispose = () => ch.dispose();
            return grp;
          },
        });
      });
    }
    sheet('Every seat in the catalog', 4, cells);
  },
};

// hat × crest in idle: just the head-area pairs (fast loop while fitting hats)
export function headReport() {
  const allow = allowFor();
  const out = [];
  for (const h of HAT_STYLES) for (const c of CRESTS) {
    const ch = make({ hat: h.id, crest: c });
    applyPose(ch, POSES[0]);
    const hits = charClip(ch, allowFor({ hat: h.id, crest: c }), 0.015).filter((x) => /hat|crest|eye/.test(x.pair));
    out.push({ hat: h.style, crest: c, hits: hits.map((x) => `${x.pair} ${x.depth}`) });
    ch.dispose();
  }
  return out;
}

export function run(kind, opts = {}) {
  if (kind === 'heads') return headReport();
  if (kind === 'clip') return clipMatrix(opts);
  if (kind === 'weapons') return weaponMatrix();
  if (kind === 'feet') return feetCheck();
  if (kind === 'seats') return seatCheck();
  if (kind === 'furniture') return furnCheck();
  if (SHEETS[kind]) { SHEETS[kind](); return true; }
  throw new Error('unknown ' + kind);
}
