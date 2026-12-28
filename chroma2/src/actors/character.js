// Chromeleon: the player character. One skinned mesh dressed in whatever gear it
// wears, one material, and a fully procedural animator: feet and hands are placed
// first and the limbs solved to reach them, so weapons point exactly where the
// player aims and boots plant on the floor.
import * as THREE from 'three';
import { characterGeometry, diveGeometry } from './sculpt.js';
import { makeSkeleton, J } from './rig.js';
import { characterMaterial, FADE } from './skinshader.js';
import { buildWeaponModel, buildBombModel, gearMaterial, turn } from './weaponmodels.js';
import { HATS, CLOTHES, SHOES, randomLook, migrateLook, SKIN_TONES, EYE_COLORS, CRESTS, PATTERNS, PATTERN_COLORS, BOTTOMS } from './gear.js';
import { weaponTypeOf } from './arsenal.js';
import { clamp, damp, rand } from '../util.js';

export { randomLook, SKIN_TONES, EYE_COLORS, CRESTS, PATTERNS, PATTERN_COLORS, BOTTOMS, buildWeaponModel, buildBombModel };
export const HAIR_STYLES = CRESTS;
export const OUTFIT_COLORS = ['#2b2f45', '#f4f1ea', '#ff5d5d', '#ffb02e', '#2ec4b6', '#5b6cff', '#9b5de5', '#3d405b', '#66bb6a', '#ef476f'];
// some gadgets still use a drawn outline
export const OUTLINE_MAT = new THREE.MeshBasicMaterial({ color: 0x1b1530, side: THREE.BackSide });
OUTLINE_MAT.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.012;'); };

const byId = (L) => Object.fromEntries(L.map((g) => [g.id, g]));
const HAT = byId(HATS), CLOTH = byId(CLOTHES), SHOE = byId(SHOES);
const EMBLEM = { none: 0, splat: 1, star: 2, circle: 3, stripe: 4, guard: 5, compass: 6 };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const jv = (n) => V(...J[n]);
const PI = Math.PI;

// Detail dial for weak devices: 0 = full sculpts up close, 1 = always the light ones.
export const characterDetail = { base: 0 };

// ------------------------------------------------------------------ limb solver
const ARM = [0.158, 0.144 + 0.047], LEG = [jv('hipL').distanceTo(jv('knL')), jv('knL').distanceTo(jv('ftL'))];
const _d = V(), _p = V(), _e = V(), _x = V(), _y = V(), _z = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = V(), _w = V(), _eu = new THREE.Euler();
// rest frames: x along the bone, y towards the way the joint points
const frame = (dir, pole, out) => { _x.copy(dir).normalize(); _y.copy(pole).addScaledVector(_x, -pole.dot(_x)).normalize(); _z.crossVectors(_x, _y); return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); };
const restInv = (a, b, pole) => frame(jv(b).sub(jv(a)), pole, new THREE.Quaternion()).invert();
const BACK = V(0, 0, -1), FWD = V(0, 0, 1);
const LIMBS = {};
for (const s of 'LR') {
  LIMBS['arm' + s] = { a: 'sh' + s, b: 'el' + s, c: 'ha' + s, len: ARM, ra: restInv('sh' + s, 'el' + s, BACK), rb: restInv('el' + s, 'ha' + s, BACK) };
  LIMBS['leg' + s] = { a: 'hip' + s, b: 'kn' + s, c: 'ft' + s, len: LEG, ra: restInv('hip' + s, 'kn' + s, FWD), rb: restInv('kn' + s, 'ft' + s, FWD) };
}
// from: joint position, parentQ: parent's orientation, target + pole in body space.
// Writes the two bones; returns the lower bone's orientation in outQ.
function solve(bones, L, from, parentQ, target, pole, outQ) {
  const [l1, l2] = L.len;
  _d.subVectors(target, from); let d = _d.length(); if (d < 1e-4) { _d.set(0, -1, 0); d = 1e-4; }
  _d.divideScalar(d); d = clamp(d, Math.abs(l1 - l2) + 0.01, (l1 + l2) * 0.9995);
  const ca = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca);
  _p.copy(pole).addScaledVector(_d, -pole.dot(_d)); if (_p.lengthSq() < 1e-6) _p.set(0, 0, 1).addScaledVector(_d, -_d.z); _p.normalize();
  _e.copy(_d).multiplyScalar(ca * l1).addScaledVector(_p, sa * l1);                     // elbow / knee, relative to `from`
  const up = _w.copy(_e), pv = _v.copy(_p);
  frame(up, pv, _q).multiply(L.ra);
  bones[L.a].quaternion.copy(_q2.copy(parentQ).invert()).multiply(_q);
  _e.subVectors(_d.multiplyScalar(d), up);
  frame(_e, pv, outQ).multiply(L.rb);
  bones[L.b].quaternion.copy(_q.invert()).multiply(outQ);
}

// ------------------------------------------------------------------ weapon holds
// Each hold fills h: grip position (relative to the shoulders), pitch down / yaw left / roll
// of the weapon, whether the left hand joins in, and how fast to get there.
const HOLD = {
  gun(h, c) {
    if (c.aim) h.set(-0.055, -0.03, 0.2 - c.rec * 0.035, -c.rec * 0.1, 0.02, 0, true, 38);
    else h.set(-0.15, -0.17, 0.17, 0.42, 0.45, 0, false, 16);
  },
  dualies(h, c) {
    if (c.aim) h.set(-0.12, -0.02, 0.26 - c.rec * 0.04, -c.rec * 0.12, 0.03, 0.12, false, 40); else h.set(-0.17, -0.17, 0.17, 0.35, 0.3, 0.1, false, 18);
  },
  charger(h, c) {
    if (c.aim) h.set(-0.13, 0.0, 0.2 - c.rec * 0.05, -c.rec * 0.14, 0.04, 0, true, 34); else h.set(-0.11, -0.13, 0.17, 0.3, 0.75, 0, true, 14);
  },
  splatling(h, c) { h.set(-0.09, c.aim ? -0.2 : -0.24, 0.06 - c.rec * 0.02, c.aim ? 0 : 0.2, c.aim ? 0 : 0.2, 0, true, 26); },
  blaster(h, c) {
    if (c.aim) h.set(-0.075, -0.07, 0.19 - c.rec * 0.06, -c.rec * 0.3, 0.02, 0, true, 34); else h.set(-0.13, -0.19, 0.16, 0.35, 0.4, 0, true, 16);
  },
  brella(h, c) {
    if (c.aim || c.shield) h.set(-0.05, c.shield ? -0.09 : -0.03, 0.2 - c.rec * 0.06, -c.rec * 0.14 - (c.shield ? 0.08 : 0), 0, 0, true, 32); else h.set(-0.22, -0.2, 0.1, -1.15, -0.75, 0, false, 14); // resting on the shoulder
  },
  stringer(h, c) {
    if (c.aim) h.set(0.06, 0.02, 0.27, 0, 0, c.air ? -1.45 : -0.18, true, 32); else h.set(0.2, -0.2, 0.12, 0.5, -0.2, -0.5, false, 16);
  },
  roller(h, c) {
    const L = c.len, r = c.drumR, y = c.brush ? 0.6 : 0.63, g = c.hipDrop;
    if (c.swing >= 0) {
      const q = c.swing, s = q < 0.32 ? q / 0.32 : 1, e = 1 - (1 - s) ** 3;
      if (c.vert) h.set(-0.02, 0.16 - e * 0.28, 0.06 + e * 0.14, -2.3 + e * 2.75, 0, 0, true, 60, true);
      else { const d = c.alt ? -1 : 1; h.set(-0.06 * d, 0.02 - e * 0.12, 0.13, -0.35 + e * 0.75, d * (-1.5 + e * 2.7), d * (0.9 - e * 1.1), true, 60, true); }
    } else if (c.rolling) h.set(-0.03, y - c.shY, 0.14, Math.asin(clamp((y - r - g) / L, -1, 0.99)), 0, 0, true, 26, true);
    else if (c.brush) h.set(-0.12, -0.14, 0.14, -0.75, -0.25, 0, true, 16, true);
    else h.set(-0.05, -0.12, 0.13, 0.12 + (c.run ? -0.1 : 0.12), c.run ? 0.1 : 0.35, c.run ? 0.1 : 0.2, true, 14, true);
  },
  slosher(h, c) {
    if (c.swing >= 0) { const q = c.swing, s = clamp(q / 0.42, 0, 1), e = 1 - (1 - s) ** 2; h.set(-0.2 + e * 0.12, -0.2 + e * 0.36, -0.12 + Math.sin(e * PI * 0.62) * 0.42, 0.9 - e * 2.6 + Math.max(0, q - 0.42) * 2.2, 0, 0, e > 0.3, 55, true); h.slosh = e; } else h.set(-0.22, -0.2, 0.06 + c.swingArm * 0.05, c.swingArm * 0.18, -0.1, 0.1, false, 14, true);
  },
  splatana(h, c) {
    if (c.swing >= 0) {
      const s = clamp(c.swing / 0.4, 0, 1), e = 1 - (1 - s) ** 3;
      if (c.vert) h.set(-0.07, 0.2 - e * 0.32, 0.12 + e * 0.12, -2.2 + e * 2.7, 0.05, 0, true, 70, true);
      else { const d = c.alt ? -1 : 1; h.set(d * (-0.2 + e * 0.32), 0.0 - e * 0.05, 0.2, 0.05, d * (-1.9 + e * 3.5), d * 1.45, false, 70, true); }
    } else if (c.charge > 0.05) h.set(-0.14, 0.12, 0.02, -2.0 - c.charge * 0.25, -0.1, 0, true, 24, true);
    else if (c.aim) h.set(-0.12, -0.08, 0.22, -0.75, 0.25, 0, false, 26, true);
    else h.set(-0.22, -0.23, 0.02, 0.55, -0.55, 0.3, false, 16, true);
  },
  ringer(h, c) {
    if (c.swing >= 0) { const s = clamp(c.swing / 0.4, 0, 1), e = 1 - (1 - s) ** 3; h.set(-0.18 + e * 0.2, 0.02, 0.1 + Math.sin(e * PI) * 0.16 + e * 0.08, 0, -2.1 + e * 2.7, 1.45, false, 70); } else if (c.aim) h.set(-0.17, 0.03, 0.08, 0.0, -1.5, 1.3, false, 26); else h.set(-0.24, -0.22, 0.04 + c.swingArm * 0.05, 0.9, -0.1, 0.1, false, 14, true);
  },
  mallet(h, c) {
    if (c.swing >= 0) { const s = clamp(c.swing / 0.35, 0, 1), e = s * s * (3 - 2 * s); h.set(-0.02, 0.2 - e * 0.36, 0.04 + e * 0.16, -2.3 + e * 3.0, 0, 0, true, 70, true); } else if (c.charge > 0.01) h.set(-0.04, 0.14 + c.charge * 0.05, 0.03, -2.15 - c.charge * 0.35, 0, Math.sin(c.t * 40) * 0.02 * c.charge, true, 22, true);
    else h.set(-0.14, -0.13, 0.13, -2.15, 0.12, 0, true, 14, true);
  },
};
HOLD.shooter = HOLD.hose = HOLD.gun; HOLD.brush = HOLD.roller;
const mkHold = () => ({
  p: V(), e: V(), two: false, rate: 20, flat: false, slosh: 0,
  set(x, y, z, pitch, yaw, roll, two, rate, flat = false) { this.p.set(x, y, z); this.e.set(pitch, yaw, roll); this.two = two; this.rate = rate; this.flat = flat; },
});

// ------------------------------------------------------------------ shared small geometry
let G = null;
const shared = () => (G ||= {
  tongue: turn([[0, 0], [0.02, 0], [0.017, 0.5], [0.014, 1], [0, 1]], 14, 0.004), tip: new THREE.SphereGeometry(0.03, 16, 12),
  tongueMat: new THREE.MeshPhysicalMaterial({ color: 0xff5a86, roughness: 0.25, clearcoat: 1 }),
});
function diveMaterial(color) {
  const u = { uT: { value: 0 }, uWig: { value: 0 }, uFade: { value: 1 }, uTeam: { value: new THREE.Color(color) } };
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aEye; varying float vE; varying vec3 vP; uniform float uT, uWig;')
      .replace('#include <begin_vertex>', `vec3 transformed = position; vE = aEye; vP = position;
float tl = clamp(0.35 - position.z, 0.0, 1.2); transformed.x += sin(uT - tl * 5.2) * tl * tl * 0.3 * uWig;
transformed.y += sin(uT * 0.5 - tl * 3.0) * tl * 0.012; transformed.z += (abs(position.x) > 0.14 ? sin(uT + sign(position.x) * sign(position.z) * 1.57) * 0.05 * uWig * (abs(position.x) - 0.14) * 10.0 : 0.0);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vE; varying vec3 vP; uniform vec3 uTeam; uniform float uFade;')
      .replace('#include <color_fragment>', FADE + `
vec3 c = mix(uTeam, uTeam * uTeam * 0.75, 0.45 * smoothstep(0.35, 0.55, sin(vP.z * 34.0 + abs(vP.x) * 12.0)) * smoothstep(0.1, 0.17, vP.y));
c = mix(c, min(uTeam * 1.5 + 0.12, 1.0), smoothstep(0.06, 0.0, vP.y));
if (vE > 0.5) { vec3 n = normalize(vP - vec3(sign(vP.x) * 0.112, 0.188, 0.24)); vec3 f = normalize(vec3(sign(vP.x) * 0.35, 0.18, 1.0)); float d = distance(n, f); c = mix(vec3(1.0), vec3(0.05, 0.02, 0.1), smoothstep(0.74, 0.70, d)); c = mix(c, vec3(1.0), smoothstep(0.24, 0.20, distance(n, normalize(f + vec3(-0.2, 0.34, 0.0))))); }
diffuseColor.rgb = c;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * 0.16;');
  };
  m.customProgramCacheKey = () => 'c2-dive';
  m.userData.u = u;
  return m;
}

const TAIL = ['tail0', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5'];

export class Chromeleon {
  constructor(look, teamColor = '#ff2e88', weaponId = 'spritzer') {
    this.look = migrateLook(look);
    this.teamColor = new THREE.Color(teamColor);
    this.root = new THREE.Group();
    this.kid = new THREE.Group(); this.goo = new THREE.Group(); this.goo.visible = false;
    this.root.add(this.kid, this.goo);
    // body
    this.mat = characterMaterial(); this.u = this.mat.userData.u; this.u.uTeam.value.copy(this.teamColor);
    const sk = makeSkeleton(); this.b = sk.bones; this.skeleton = sk.skeleton;
    this.mesh = new THREE.SkinnedMesh(this.geometry(0), this.mat);
    this.mesh.boundingSphere = new THREE.Sphere(V(0, 0.7, 0), 1.5); this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.kid.add(this.mesh, sk.root);
    this.mesh.bind(sk.skeleton, new THREE.Matrix4());
    // dive form
    this.diveMat = diveMaterial(this.teamColor); this.dive = new THREE.Mesh(diveGeometry(), this.diveMat); this.dive.castShadow = true; this.goo.add(this.dive);
    // tongue
    const g = shared();
    this.tongue = new THREE.Group(); this.tongue.position.set(0, 0.898 - J.head[1], 0.165); this.tongue.visible = false; this.b.head.add(this.tongue);
    this.tongueRod = new THREE.Mesh(g.tongue, g.tongueMat); this.tongueTip = new THREE.Mesh(g.tip, g.tongueMat); this.tongue.add(this.tongueRod, this.tongueTip);
    this.tongueTo = null; // a world point while the tongue is stuck to something

    this.lod = { level: 0 }; this.camoA = 1; this.casting = true;
    this.time = rand(0, 20); this.phase = rand(0, 1); this.gooT = 0; this.chroma = 0.18; this.recoil = this.recoilL = 0; this.flick = 0; this.flickKind = 'h'; this.hurt = 0; this.tongueT = 0;
    this.emote = null; this.weapon = this.weapon2 = null; this.weaponId = null; this.weaponType = null; this.ink = 1;
    this.blink = rand(1, 4); this.eyeT = 0; this.eyeGoal = [0, 0, 0, 0]; this.gaze = [0, 0, 0, 0]; this.face = [0, 0, 0.8, 0];
    // smoothed animation state
    this.a = {
      run: 0, air: 0, lean: 0, bank: 0, hipY: 0, hipYaw: 0, sp: V(), ch: V(), hd: V(), sq: 0, sqV: 0, vy: 0, aim: 0, yaw: null, tail: [0, 0, 0, 0], tailUp: 0,
      hand: [V(0.24, 0.5, 0.05), V(-0.24, 0.5, 0.05)], grab: [0, 0], foot: [jv('ftL'), jv('ftR')], footP: [0, 0], wp: V(-0.15, 0.58, 0.17), wq: new THREE.Quaternion(), wp2: V(0.15, 0.58, 0.17), wq2: new THREE.Quaternion(), stow: 0, mx: 0, mz: 1,
    };
    this.hold = mkHold(); this.warm = 0;
    this.dress();
    this.setWeapon(weaponId);
  }

  // ---------------------------------------------------------------- looks
  geometry(lod) {
    const L = this.look;
    return characterGeometry({ crest: L.crest, hat: HAT[L.hat]?.style || 'none', clothes: CLOTH[L.clothes]?.style || 'tee', shoes: SHOE[L.shoes]?.style || 'sneaker' }, Math.max(lod, characterDetail.base));
  }
  dress() {
    const L = this.look, h = HAT[L.hat] || {}, c = CLOTH[L.clothes] || {}, s = SHOE[L.shoes] || {}, p = this.u.uPal.value;
    p[0].set(L.skin); p[2].set(c.c1 || '#f4f1ea'); p[3].set(c.c2 || '#ff2e88'); p[4].set(L.bottom); p[5].set(s.c1 || '#ffffff'); p[6].set(s.c2 || '#2b2f45'); p[7].set(h.c1 || '#ffffff'); p[8].set(h.c2 || '#2b2f45');
    p[10].set('#25223a'); p[11].set('#c9cfdd'); p[12].set('#5a2238'); p[13].set(c.story === 'island' || h.story === 'island' ? '#5ff0e0' : '#ffd97a'); p[14].set(h.style === 'goggles' ? h.c2 : '#8fd8ff');
    // a white shoe next to white floors still needs a readable edge
    this.u.uPatCol.value.set(L.patternColor); this.u.uIris.value.set(L.eyes);
    this.u.uPattern.value = Math.max(0, PATTERNS.indexOf(L.pattern)); this.u.uEmblem.value = EMBLEM[c.emblem] || 0; this.u.uKnit.value = c.style === 'sweater' || c.style === 'hoodie' ? 1 : 0;
    this.mesh.geometry = this.geometry(this.lod.level ? 1 : 0);
  }
  setLook(look) { this.look = migrateLook(look); this.dress(); }
  setTeamColor(c) {
    this.teamColor.set(c); this.u.uTeam.value.set(c); this.diveMat.userData.u.uTeam.value.set(c);
    this.weapon?.userData.setColor(c); this.weapon2?.userData.setColor(c); this.jetMat?.userData.u.uTeam.value.set(c);
  }
  get storyGear() { return [HAT[this.look.hat], CLOTH[this.look.clothes], SHOE[this.look.shoes]].filter((g) => g?.story).map((g) => g.story); }

  setWeapon(id, type) {
    if (this.weaponId === id) return;
    for (const w of [this.weapon, this.weapon2]) if (w) { this.kid.remove(w); w.userData.dispose(); }
    this.weapon = this.weapon2 = null; this.weaponId = id; this.weaponType = type || (id ? weaponTypeOf(id) : this.weaponType); this.flick = 0;
    if (!id) return;
    this.weapon = buildWeaponModel(id, this.teamColor, this.weaponType); this.kid.add(this.weapon);
    if (this.weaponType === 'dualies') { this.weapon2 = buildWeaponModel(id, this.teamColor, 'dualies'); this.kid.add(this.weapon2); }
    this.spinner = this.weapon.getObjectByName('spinner'); this.drum = this.weapon.getObjectByName('drum'); this.canopy = this.weapon.getObjectByName('canopy');
    this.string = this.weapon.getObjectByName('string'); this.arrow = this.weapon.getObjectByName('arrow');
    this.shadows(); this.applyFade(); this.warm = 0;
  }
  // where shots come from, in world space
  muzzleWorld(out, left = false) {
    const w = left && this.weapon2 ? this.weapon2 : this.weapon;
    if (!w) return out.copy(this.root.position).setY(this.root.position.y + 0.8);
    this.root.updateMatrix(); this.kid.updateMatrix(); w.updateMatrix();
    out.copy(w.userData.muzzle).applyMatrix4(w.matrix).applyMatrix4(this.kid.matrix).applyMatrix4(this.root.matrix);
    if (this.root.parent) out.applyMatrix4(this.root.parent.matrixWorld);
    return out;
  }
  setInk(f) { this.ink = clamp(f, 0, 1); }
  flash() { this.hurt = 1; }
  doTongue() { this.tongueT = 0.6; }
  setSeated() {}

  setLOD(level) {
    if (level === this.lod.level) return;
    const was = this.lod.level; this.lod.level = level;
    if (!!was !== !!level) this.mesh.geometry = this.geometry(level ? 1 : 0);
    this.shadows();
  }
  lodFor(p) { const d2 = this.root.position.distanceToSquared(p), l = this.lod.level; this.setLOD(d2 > (l > 1 ? 784 : 900) ? 2 : d2 > (l > 0 ? 100 : 144) ? 1 : 0); }
  shadows() { const on = this.lod.level < 2 && this.camoA > 0.9; this.mesh.castShadow = this.dive.castShadow = on; for (const w of [this.weapon, this.weapon2]) w?.traverse((o) => { if (o.isMesh) o.castShadow = on; }); }
  // Chroma Camo: a dithered fade, 1 = solid
  setCamo(a) { if (Math.abs(a - this.camoA) < 0.004) return; const s = this.camoA > 0.9 !== a > 0.9; this.camoA = a; this.applyFade(); if (s) this.shadows(); }
  applyFade() { const a = this.camoA; this.u.uFade.value = a; this.diveMat.userData.u.uFade.value = a; for (const w of [this.weapon, this.weapon2]) if (w) w.userData.mat.userData.u.uFade.value = a; }

  // ---------------------------------------------------------------- animation
  update(dt, st) {
    dt = Math.min(dt, 0.1); this.time += dt;
    const t = this.time, a = this.a, u = this.u, snap = this.warm < 1 ? 1e3 : 1; this.warm++;
    const D = (k) => damp(k * snap, dt);
    u.uTime.value = t; u.uInk.value += (this.ink - u.uInk.value) * D(12);
    this.chroma += ((st.chroma ?? 0.18) - this.chroma) * D(3); u.uChroma.value = this.chroma;
    this.hurt = Math.max(0, this.hurt - dt * 5); u.uFlash.value = this.hurt * 0.7;
    this.recoil = Math.max(0, this.recoil - dt * 9); this.recoilL = Math.max(0, this.recoilL - dt * 9);

    // ---- kid <-> dive form
    const gt = st.goo ? 1 : 0; this.gooT += (gt - this.gooT) * D(st.goo ? 24 : 17); if (Math.abs(this.gooT - gt) < 0.01) this.gooT = gt;
    const kS = clamp(1 - this.gooT * 1.5, 0, 1);
    this.kid.visible = kS > 0.01; this.goo.visible = this.gooT > 0.05;
    if (this.goo.visible) this.animateDive(dt, st, t);
    if (!this.kid.visible) { this.tongue.visible = false; return; }

    // ---- body state
    const speed = st.speed || 0, wtype = st.wtype || this.weaponType || 'shooter', pitch = st.pitch || 0, rolling = st.dodge > 0;
    const run = clamp(speed / 5.7, 0, 1.35), moving = st.grounded && speed > 0.35;
    a.run += ((moving ? run : 0) - a.run) * D(12); a.air += ((st.grounded ? 0 : 1) - a.air) * D(14);
    const aiming = !!(st.aiming || st.firing); a.aim += ((aiming ? 1 : 0) - a.aim) * D(16);
    let mx = st.mx ?? 0, mz = st.mz ?? (st.back ? -1 : 1); if (!moving) { mx = a.mx; mz = a.mz; }
    a.mx += (mx - a.mx) * D(12); a.mz += (mz - a.mz) * D(12);
    if (st.grounded && a.wasAir) a.sqV -= clamp(-a.vy * 0.5, 0.8, 5.5); if (!st.grounded && !a.wasAir && st.vy > 2) a.sqV += 3.2;
    a.wasAir = !st.grounded; if (!st.grounded) a.vy = st.vy || 0;
    { const n = Math.max(1, Math.ceil(dt / 0.016)), h = dt / n; for (let i = 0; i < n; i++) { a.sqV += (-a.sq * 420 - a.sqV * 24) * h; a.sq += a.sqV * h; } }
    const sq = clamp(a.sq, -0.24, 0.18);
    // turning drags the tail
    const yaw = this.root.rotation.y; if (a.yaw === null) a.yaw = yaw; let dy = yaw - a.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); a.yaw = yaw;
    const yr = clamp(dy / Math.max(dt, 1e-3), -9, 9);

    let emote = this.emote; if (emote && (moving && a.run > 0.12 || aiming || !st.grounded || rolling)) emote = null;
    this.phase = (this.phase + dt * (1.25 + Math.min(speed, 7) * 0.3) * (moving ? 1 : 0)) % 1;
    const ph = this.phase * PI * 2, R = a.run, s1 = Math.sin(ph), breathe = Math.sin(t * 2.3);

    // targets for this frame
    const P = { hipY: -0.014 - R * 0.036 + Math.cos(ph * 2 + 0.5) * 0.021 * R + breathe * 0.003 * (1 - R), hipX: 0, hipYaw: 0, sp: _sp.set(0.02 + R * 0.13 * a.mz, 0, 0), ch: _ch.set(breathe * 0.012, 0, 0), hd: _hd.set(0, 0, 0), handL: null, handR: null, smile: 0.8, open: 0, brow: 0 };
    // legs turn towards the way they are running, chest stays on target
    const back = a.mz < -0.25 ? -1 : 1; P.hipYaw = clamp(Math.atan2(a.mx * back, Math.abs(a.mz) + 0.15), -1.0, 1.0) * Math.min(1, R * 1.6) * 0.75;
    P.sp.y = -P.hipYaw * 0.5 - s1 * 0.1 * R; P.ch.y = -P.hipYaw * 0.5 + s1 * -0.12 * R; P.sp.z = -a.mx * R * 0.08; P.sp.z += clamp(-yr * 0.012 * R, -0.12, 0.12);
    P.sp.x -= clamp(pitch, -0.9, 0.9) * 0.16 * a.aim; P.ch.x -= clamp(pitch, -0.9, 0.9) * 0.24 * a.aim;
    if (a.air > 0.02) { P.sp.x += a.air * (st.vy > 0 ? -0.06 : 0.16); }

    // ---- feet
    const stride = 0.2 * Math.min(1, R * 1.15 + 0.12), foot = _foot, fp = _fp;
    for (let i = 0; i < 2; i++) {
      const sd = i ? -1 : 1, q = (this.phase + i * 0.5) % 1, F = foot[i].set(sd * (0.088 + 0.012 * (1 - R)), 0.085, -0.004); fp[i] = 0;
      if (R > 0.02) {
        const duty = 0.5 - 0.12 * R; let z, y = 0, pt;
        if (q < duty) { const k = q / duty; z = stride * (1 - 2 * k); pt = k < 0.2 ? -0.35 * (1 - k * 5) : Math.max(0, k - 0.6) * 1.7; y = Math.max(0, k - 0.6) * 0.075; } else { const k = (q - duty) / (1 - duty), e = k * k * (3 - 2 * k); z = -stride + 2 * stride * e; y = Math.sin(k * PI) ** 0.8 * (0.05 + 0.13 * R) * (1.15 - k * 0.35) + 0.03 * (1 - k); pt = 0.68 * (1 - k) ** 1.2 + (1 - k) * k * 2.6 - 0.35 * k * k; }
        const w = Math.min(1, R * 3); F.x += a.mx * z * w; F.z += a.mz * z * w; F.y += y * w; fp[i] = pt * w * Math.sign(a.mz + 0.3); if (R > 0.4) F.x *= 0.82;
      } else { F.z += sd * 0.022 * (1 - R) + (i ? -0.012 : 0.012); }
      if (a.air > 0.02) { // knees up going up, legs reaching for the ground coming down
        const up = clamp((st.vy || 0) / 6 * 0.5 + 0.5, 0, 1), T = _v.set(sd * 0.085, i ? 0.13 + up * 0.09 : 0.1 + up * 0.18, i ? -0.13 - up * 0.05 : 0.07 + up * 0.06);
        if (st.jet) T.set(sd * 0.075, 0.1 + Math.sin(t * 5 + i * 2) * 0.02, -0.09 - i * 0.05);
        F.lerp(T, a.air); fp[i] += (0.62 - fp[i]) * a.air;
      }
    }
    if (rolling) { P.hipY = -0.13; for (let i = 0; i < 2; i++) { foot[i].set((i ? -1 : 1) * 0.09, 0.25, 0.13); fp[i] = 0.5; } P.sp.x = 0.65; P.ch.x = 0.55; P.hd.x = 0.45; }

    // ---- face
    if (st.firing) { P.open = 0.28; P.smile = 0.5; } if (aiming) P.brow = 0.13;
    if (this.hurt > 0.2) { P.open = 0.9; P.smile = -0.4; } if (st.charge > 0.1) { P.open = Math.max(P.open, st.charge * 0.35); }
    if (emote) this.applyEmote(emote, P, foot, fp, t);

    // ---- settle the trunk
    a.hipY += (P.hipY - a.hipY) * D(emote ? 16 : 28); a.hipYaw += (P.hipYaw - a.hipYaw) * D(14); a.sp.lerp(P.sp, D(rolling ? 30 : 15)); a.ch.lerp(P.ch, D(rolling ? 30 : 17));
    const b = this.b, hips = _hips.set(P.hipX, J.hips[1] + a.hipY, 0);
    b.hips.position.copy(hips); const qh = _qh.setFromEuler(_eu.set(0, a.hipYaw, -a.sp.z * 0.4 + (emote ? 0 : s1 * 0.04 * R))); b.hips.quaternion.copy(qh);
    b.spine.quaternion.setFromEuler(_eu.set(a.sp.x, a.sp.y, a.sp.z)); b.chest.quaternion.setFromEuler(_eu.set(a.ch.x, a.ch.y, a.ch.z));
    const qs = _qs.copy(qh).multiply(b.spine.quaternion), qc = _qc.copy(qs).multiply(b.chest.quaternion);
    const chestP = _cp.copy(b.chest.userData.rest).applyQuaternion(qs).add(_v.copy(b.spine.userData.rest).applyQuaternion(qh)).add(hips);
    const shL = _shL.copy(b.shL.userData.rest).applyQuaternion(qc).add(chestP), shR = _shR.copy(b.shR.userData.rest).applyQuaternion(qc).add(chestP);

    // ---- head stays level while the body leans and bobs, and looks where you aim
    a.hd.lerp(P.hd, D(14));
    const hx = a.hd.x - clamp(pitch, -0.8, 0.8) * 0.62, look = _q.setFromEuler(_eu.set(hx + R * 0.03, a.hd.y + clamp(yr * 0.035, -0.3, 0.3), a.hd.z, 'YXZ')); _eu.order = 'XYZ';
    if (rolling) { b.neck.quaternion.setFromEuler(_eu.set(0.3, 0, 0)); b.head.quaternion.setFromEuler(_eu.set(0.35, 0, 0)); } else {
      const rel = _q2.copy(qc).invert().multiply(look); b.neck.quaternion.identity().slerp(rel, 0.4); b.head.quaternion.copy(b.neck.quaternion).invert().multiply(rel);
    }

    // ---- weapon first, then hands reach for it
    this.placeWeapon(dt, st, D, { t, wtype, aiming, pitch, emote, rolling, chestP, qc, swingArm: s1 * R, R, hipDrop: 0 });
    for (let i = 0; i < 2; i++) {
      const side = i ? -1 : 1, H = a.hand[i], sh = i ? shR : shL, want = i ? P.handR : P.handL, tgt = _w2;
      if (want) tgt.copy(want);
      else { // free arm: swings with the run, flails in the air, hangs loose at rest
        const sw = -side * s1 * R; tgt.set(side * (0.225 + 0.02 * breathe * (1 - R) - 0.03 * R), 0.47 + Math.abs(sw) * 0.12 + R * 0.06, 0.03 + sw * 0.26 + R * 0.05); _v.set(side * 0.33, 0.86 + Math.sin(t * 16 + i) * 0.02, 0.02); tgt.lerp(_v, a.air * (st.jet ? 0.25 : 0.85)); tgt.y += a.hipY;
        if (rolling) tgt.set(side * 0.11, 0.42, 0.2);
      }
      H.lerp(tgt, D(emote ? 16 : 22));
      const g = this.grips?.[i]; a.grab[i] += ((g ? 1 : 0) - a.grab[i]) * D(g ? 24 : 18);
      _hT.copy(H); if (g) _hT.lerp(g, a.grab[i]); if (g) H.lerp(g, D(20));
      solve(b, LIMBS[i ? 'armR' : 'armL'], sh, qc, _hT, _pole.set(side * (g ? 0.75 : 0.45), g ? -0.75 : -0.5, want ? P.elb ?? -0.6 : -0.75).applyQuaternion(qc), _qe);
      b[i ? 'haR' : 'haL'].quaternion.setFromEuler(_eu.set(0, 0, (g ? 0.12 : 0.18) * -side));
    }
    for (let i = 0; i < 2; i++) {
      const F = a.foot[i], from = _v2.copy(b[i ? 'hipR' : 'hipL'].userData.rest).applyQuaternion(qh).add(hips);
      F.lerp(foot[i], D(R > 0.1 ? 60 : 22)); a.footP[i] += (fp[i] - a.footP[i]) * D(40);
      const side = i ? -1 : 1, fy = side * 0.14 + a.hipYaw * 0.8;
      solve(b, LIMBS[i ? 'legR' : 'legL'], from, qh, F, _pole.set(side * 0.16 + Math.sin(a.hipYaw), 0, 1), _qe);
      b[i ? 'ftR' : 'ftL'].quaternion.copy(_qe.invert()).multiply(_q.setFromEuler(_eu.set(a.footP[i], fy, 0, 'YXZ'))); _eu.order = 'XYZ';
    }

    // ---- tail: every joint chases the one before
    const T = a.tail, tw = emote === 'dance' ? 0.6 : 0.16 + R * 0.2; T[0] += (clamp(-yr * 0.07, -0.55, 0.55) - s1 * 0.12 * R - a.hipYaw * 0.5 - T[0]) * D(9); for (let i = 1; i < 4; i++) T[i] += (T[i - 1] - T[i]) * D(11);
    a.tailUp += ((emote === 'sit' ? 0.5 : st.grounded ? R * 0.22 : clamp((st.vy || 0) * -0.05, -0.35, 0.4)) - a.tailUp) * D(9);
    for (let i = 0; i < 6; i++) b[TAIL[i]].quaternion.setFromEuler(_eu.set((i < 3 ? a.tailUp : -a.tailUp * 0.6) * 0.5 + Math.sin(t * 1.5 - i * 0.7) * 0.05, (T[Math.min(3, i)] + Math.sin(t * (emote === 'dance' ? 8 : 2.1) - i * 0.75) * tw) * 0.42, 0));

    // ---- whole body: squash, dodge roll, dive transition
    this.kid.scale.set((1 - sq * 0.5) * kS, (1 + sq) * kS, (1 - sq * 0.5) * kS);
    if (rolling) { const k = 1 - st.dodge, an = k * PI * 2, c = 0.36; _v.set(st.mx ?? 0, 0, st.mz ?? 1); if (_v.lengthSq() < 0.01) _v.set(0, 0, 1); _v.normalize(); _pole.set(_v.z, 0, -_v.x); this.kid.quaternion.setFromAxisAngle(_pole, an); _v.set(0, c, 0).applyQuaternion(this.kid.quaternion); this.kid.position.set(-_v.x, c - _v.y - 0.03, -_v.z); } else { this.kid.quaternion.identity(); this.kid.position.set(0, 0, 0); }

    this.animateFace(dt, st, P, emote, aiming, D);
    if (st.jet || this.jet) this.animateJet(st, t);
  }

  placeWeapon(dt, st, D, c) {
    const a = this.a, W = this.weapon, h = this.hold; this.grips = null;
    if (this.flick > 0) { this.flick = Math.max(0, this.flick - dt * (c.wtype === 'splatana' || c.wtype === 'ringer' ? 4.2 : c.wtype === 'mallet' ? 3 : c.wtype === 'slosher' ? 3 : 3.4)); if (this.flick > 0.92 && !this.flicked) { this.flicked = true; this.alt = !this.alt; } } if (this.flick < 0.9) this.flicked = false;
    if (!W) return;
    const k = _ctx; k.t = c.t; k.aim = c.aiming; k.rec = this.recoil; k.len = W.userData.len || 0.7; k.drumR = W.userData.drumR || 0.1; k.brush = c.wtype === 'brush'; k.swing = this.flick > 0 ? 1 - this.flick : -1; k.vert = this.flickKind === 'v'; k.alt = this.alt && (c.wtype === 'splatana' || c.wtype === 'brush'); k.rolling = st.rolling; k.run = c.R > 0.3; k.charge = st.charge || 0; k.shield = st.shield; k.air = !st.grounded; k.swingArm = c.swingArm; k.hipDrop = 0;
    const pivotY = c.chestP.y + 0.087; k.shY = pivotY; h.slosh = 0;
    (HOLD[c.wtype] || HOLD.gun)(h, k);
    if (st.firing && c.wtype === 'splatling') { h.p.x += rand(-0.004, 0.004); h.p.y += rand(-0.004, 0.004); }
    const stow = c.emote && c.emote !== 'pose' ? 1 : 0;
    // two-handers square the shoulders, so the off hand can reach
    const pt = h.flat ? 0 : c.pitch * (c.aiming || st.shield ? 1 : 0.25);
    const wp = _wp.copy(h.p).applyAxisAngle(_xAxis, -pt); wp.x += c.chestP.x; wp.y += pivotY; wp.z += c.chestP.z + 0.01;
    const wq = _wq.setFromEuler(_eu.set(h.e.x - pt, h.e.y, h.e.z, 'YXZ')); _eu.order = 'XYZ';
    if (h.slosh) wq.setFromEuler(_eu.set(1.75 * Math.sin(Math.min(1, h.slosh) * PI * 0.62) - 0.5 * (1 - h.slosh), 0, 0));
    if (stow) { const long = (W.userData.muzzle.z > 0.55); wp.set(0.1, long ? 0.42 : 0.5, -0.275); wq.setFromEuler(_eu.set(-PI / 2 + 0.1, 0, 0.5, 'ZXY')); _eu.order = 'XYZ'; if (c.wtype === 'slosher') { wp.set(-0.24, 0.62, -0.13); wq.identity(); } }
    const r = stow ? 14 : h.rate; a.wp.lerp(wp, D(r)); a.wq.slerp(wq, D(r));
    W.position.copy(a.wp); W.quaternion.copy(a.wq);
    if (h.flat && !stow && st.grounded && !c.rolling) this.offFloor(W, a);
    const G = (this.grips = [null, null]);
    const at = (w, v, out) => out.copy(v).applyQuaternion(w.quaternion).add(w.position);
    if (stow || c.rolling && c.wtype !== 'dualies') this.grips = null;
    else if (c.wtype === 'stringer') { G[0] = at(W, _zero, _g0); if (h.two) G[1] = at(W, _v.set(0, 0, (this.string?.position.z ?? 0) - 0.01), _g1); } else { G[1] = at(W, _zero, _g1); if (h.two && W.userData.fore) G[0] = at(W, W.userData.fore, _g0); }
    if (this.weapon2) { // mirrored twin
      const W2 = this.weapon2, kk = this.recoil; k.rec = this.recoilL; HOLD.dualies(h, k); void kk;
      wp.copy(h.p); wp.x *= -1; wp.applyAxisAngle(_xAxis, -pt); wp.x += c.chestP.x; wp.y += pivotY; wp.z += c.chestP.z + 0.01; wq.setFromEuler(_eu.set(h.e.x - pt, -h.e.y, -h.e.z, 'YXZ')); _eu.order = 'XYZ';
      if (stow) { wp.set(-0.1, 0.5, -0.275); wq.setFromEuler(_eu.set(-PI / 2 + 0.1, 0, -0.5, 'ZXY')); _eu.order = 'XYZ'; }
      a.wp2.lerp(wp, D(h.rate)); a.wq2.slerp(wq, D(h.rate)); W2.position.copy(a.wp2); W2.quaternion.copy(a.wq2);
      if (this.grips) G[0] = at(W2, _zero, _g0);
    }
    // moving parts
    if (this.spinner) { this.spin = (this.spin || 0) + ((st.firing ? 34 : (st.charge || 0) * 24) - (this.spin || 0)) * damp(6, dt); this.spinner.rotation.z += dt * this.spin; }
    if (this.drum && st.rolling) this.drum.rotation.x += dt * (st.speed || 0) / (W.userData.drumR || 0.12);
    if (this.canopy) { const o = (this.open = (this.open ?? 0) + ((st.shield ? 1 : 0) - (this.open ?? 0)) * damp(st.shield ? 20 : 12, dt)), s = 0.2 + o * 0.8; this.canopy.scale.set(s, s, 1 + (1 - o) * 1.2); }
    if (this.string) { const ch = st.charge || 0; this.string.position.z = this.string.userData.z0 - ch * 0.17; this.arrow.visible = ch > 0.02 || (c.aiming && !st.firing); this.arrow.position.z = this.arrow.userData.z0 - ch * 0.17; W.userData.draw(); }
    if (W.userData.mat) W.userData.mat.userData.u.uPulse.value = (st.charge || 0) * 0.55;
    W.userData.tick?.(c.t, st); this.weapon2?.userData.tick?.(c.t, st);
  }
  // long weapons rest on the ground instead of dipping through it
  offFloor(W, a) {
    const L = (W.userData.len || W.userData.muzzle.z), r = W.userData.drumR || 0.04; _v.set(0, 0, 1).applyQuaternion(W.quaternion);
    const low = W.position.y + _v.y * L - r; if (low >= 0) return;
    const flat = Math.hypot(_v.x, _v.z) || 1e-3, want = Math.asin(clamp((W.position.y - r) / L, -1, 1)), cur = Math.atan2(-_v.y, flat); if (cur <= want) return;
    _pole.set(_v.z, 0, -_v.x).normalize(); W.quaternion.premultiply(_q.setFromAxisAngle(_pole, want - cur)); a.wq.copy(W.quaternion);
  }

  applyEmote(name, P, foot, fp, t) {
    const L = _eL, R = _eR; P.handL = L.set(0.235, 0.47, 0.04); P.handR = R.set(-0.235, 0.47, 0.04);
    if (name === 'wave') { const w = Math.sin(t * 9.5); R.set(-0.31 + w * 0.055, 1.0, 0.09); P.sp.z = -0.07; P.hd.z = 0.13; P.open = 0.55; P.smile = 1; } else if (name === 'cheer') {
      const j = Math.abs(Math.sin(t * 6.4)), b = Math.sin(t * 12.8); P.hipY = -0.07 + j * 0.2; for (let i = 0; i < 2; i++) { foot[i].y += Math.max(0, j * 0.24 - 0.09); fp[i] = j * 0.6; } L.set(0.27, 0.93 + j * 0.13, 0.08); R.set(-0.27, 0.93 + j * 0.13, 0.08); P.hd.x = -0.15; P.sp.z = b * 0.04; P.open = 0.95; P.smile = 1;
    } else if (name === 'dance') {
      const b = Math.sin(t * 7.4), c = Math.cos(t * 14.8), d = Math.sin(t * 3.7) > 0 ? 1 : -1; P.hipY = -0.055 + c * 0.024; P.hipX = b * 0.05; P.hipYaw = b * 0.38; P.sp.set(0.04, -b * 0.3, b * 0.17); P.ch.set(0, b * 0.35, -b * 0.13); P.hd.set(c * 0.06, b * 0.3, -b * 0.16);
      if (d > 0) { L.set(0.25, 0.83 + b * 0.2, 0.17); R.set(-0.25, 0.83 - b * 0.2, 0.17); } else { L.set(0.18 + b * 0.09, 0.62, 0.24); R.set(-0.18 + b * 0.09, 0.62, 0.24); } foot[b > 0 ? 0 : 1].y += Math.max(0, Math.abs(b) - 0.6) * 0.09; P.open = 0.5; P.smile = 1;
    } else if (name === 'sad') { P.sp.x = 0.2; P.ch.x = 0.2; P.hd.set(0.42, Math.sin(t * 1.6) * 0.14, 0); L.set(0.15, 0.44, 0.09); R.set(-0.15, 0.44, 0.09); P.smile = -1; P.brow = -0.22; P.hipY = -0.03; } else if (name === 'think') { R.set(-0.05, 0.86, 0.185); L.set(-0.06, 0.66, 0.17); P.elb = -0.1; P.hd.set(-0.06, Math.sin(t * 0.8) * 0.18, 0.13); P.smile = 0.25; P.sp.z = 0.03; } else if (name === 'sit') {
      P.hipY = -0.105 + Math.sin(t * 2) * 0.002; for (let i = 0; i < 2; i++) { const s = i ? -1 : 1; foot[i].set(s * 0.1, 0.1 + Math.max(0, Math.sin(t * 2.6 + i * PI)) * 0.022, 0.235); fp[i] = -0.05; } P.sp.x = 0.03; L.set(0.105, 0.5, 0.185); R.set(-0.105, 0.5, 0.185); P.hd.set(0, Math.sin(t * 0.5) * 0.22, Math.sin(t * 0.9) * 0.05);
    } else if (name === 'talk') { const w = Math.sin(t * 4.2), v = Math.sin(t * 2.7 + 1); R.set(-0.2 - w * 0.04, 0.72 + w * 0.09, 0.21); L.set(0.2 + v * 0.03, 0.62 + Math.max(0, v) * 0.12, 0.17); P.open = 0.12 + Math.abs(Math.sin(t * 13)) * 0.55 * (0.5 + 0.5 * Math.sin(t * 3.1)); P.hd.set(w * 0.05, v * 0.1, w * 0.05); } else if (name === 'tongue') { if (this.tongueT <= 0 && Math.sin(t * 2) > 0.95) this.doTongue(); L.set(0.17, 0.52, 0.12); R.set(-0.17, 0.52, 0.12); P.hd.x = -0.08; P.open = 0.7; } else if (name === 'pose') { P.hipX = -0.03; P.hipYaw = -0.25; P.sp.z = 0.1; P.ch.z = 0.06; P.ch.y = 0.2; L.set(0.17, 0.56, 0.09); P.elb = -0.2; P.handR = null; P.hd.set(-0.05, 0.12, -0.14); P.open = 0.4; P.smile = 1; foot[0].x += 0.05; if (!this.weapon) P.handR = R.set(-0.17, 1.02, 0.15); }
    // hands never pass through a pack-less torso: targets above assume a standing body
    for (const H of [P.handL, P.handR]) if (H && name !== 'cheer') H.y += Math.min(0, P.hipY) * 0.6;
  }

  animateFace(dt, st, P, emote, aiming, D) {
    const F = this.face; this.blink -= dt; if (this.blink < -0.13) this.blink = Math.random() < 0.18 ? 0.1 : rand(1.6, 5);
    let lid = this.blink < 0 ? Math.sin(clamp(-this.blink / 0.13, 0, 1) * PI) ** 0.6 : 0; if (this.hurt > 0.35) lid = Math.max(lid, 0.85); if (emote === 'cheer' && Math.sin(this.time * 3.2) > 0.2) lid = Math.max(lid, 0.92);
    F[0] = Math.max(lid, emote === 'sad' ? 0.3 : aiming ? 0.1 : 0); const f = D(18); F[1] += (P.open - F[1]) * f; F[2] += (P.smile - F[2]) * D(10); F[3] += (P.brow - F[3]) * D(10);
    if (this.tongue.visible || this.tongueTo) F[1] = Math.max(F[1], 0.6);
    this.u.uFace.value.set(F[0], F[1], F[2], F[3]);
    // chameleon eyes: each wanders by itself, both lock on when aiming
    this.eyeT -= dt; if (this.eyeT <= 0) { this.eyeT = rand(0.5, 2.2); if (Math.random() < 0.55) { const y = rand(-0.4, 0.4), p = rand(-0.2, 0.25); this.eyeGoal = [y, p, y, p]; } else this.eyeGoal = [rand(-0.35, 0.6), rand(-0.3, 0.3), rand(-0.6, 0.35), rand(-0.3, 0.3)]; }
    const E = aiming || emote ? [-0.16, 0.02, 0.16, 0.02] : this.eyeGoal; for (let i = 0; i < 4; i++) this.gaze[i] += (E[i] - this.gaze[i]) * D(20);
    this.u.uGaze.value.set(...this.gaze);
    // tongue
    let len = 0;
    if (this.tongueTo) { this.root.updateMatrixWorld(true); _v.copy(this.tongueTo); this.b.head.worldToLocal(_v).sub(this.tongue.position); len = _v.length(); this.tongue.quaternion.setFromUnitVectors(FWD, _v.divideScalar(len || 1)); this.tongueT = 0; } else if (this.tongueT > 0) { this.tongueT -= dt; len = Math.sin(clamp(1 - this.tongueT / 0.6, 0, 1) * PI) * 0.75; this.tongue.quaternion.setFromEuler(_eu.set(-0.06, 0, 0)); }
    this.tongue.visible = len > 0.02; if (len > 0.02) { this.tongueRod.scale.set(1, 1, len); this.tongueTip.position.z = len; }
  }

  animateDive(dt, st, t) {
    const gS = clamp(this.gooT * 1.4 - 0.2, 0, 1), sp = st.speed || 0, u = this.diveMat.userData.u, d = this.dive; u.uT.value += dt * (5 + sp * 1.7); u.uWig.value += (clamp(sp / 8, 0.12, 1) - u.uWig.value) * damp(8, dt);
    const st_ = 1 + clamp(sp / 11, 0, 1) * 0.16; d.scale.set(gS / Math.sqrt(st_), gS / Math.sqrt(st_), gS * st_);
    if (st.climbing) { d.rotation.set(-PI / 2 + 0.1, 0, 0); d.position.set(0, 0.45, -0.1); } else if (st.submerged) { d.rotation.set(0, 0, 0); d.position.set(0, -0.06 + Math.sin(t * 9) * 0.01, 0); } else { d.rotation.x += ((st.grounded ? 0 : clamp(-(st.vy || 0) * 0.09, -0.8, 0.8)) - d.rotation.x) * damp(14, dt); d.rotation.y = 0; d.position.set(0, 0.02, 0); }
  }

  animateJet(st, t) {
    if (!this.jet) {
      this.jetMat = gearMaterial(this.teamColor); this.jet = new THREE.Group(); this.jet.position.set(0, -0.02, -0.26); this.b.chest.add(this.jet);
      const mk = (geo, c, rough, coat, metal, kind, x, y, z) => { const n = geo.attributes.position.count, col = new Float32Array(n * 3), fin = new Float32Array(n * 4), k = new THREE.Color(c); for (let i = 0; i < n; i++) { col.set([k.r, k.g, k.b], i * 3); fin.set([rough, coat, metal, kind], i * 4); } geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('aFin', new THREE.BufferAttribute(fin, 4)); const m = new THREE.Mesh(geo, this.jetMat); m.position.set(x, y, z); this.jet.add(m); return m; };
      this.flames = [];
      for (const s of [-1, 1]) { mk(turn([[0, -0.15], [0.05, -0.15], [0.075, -0.1], [0.075, 0.08], [0.04, 0.15], [0, 0.17]], 22, 0.014).rotateX(-PI / 2), 0xf6f3ee, 0.35, 0.6, 0, 0, s * 0.12, 0, 0); mk(turn([[0.03, -0.05], [0.06, -0.05], [0.045, 0], [0.03, 0]], 20).rotateX(-PI / 2), 0x2a2740, 0.4, 0, 0.4, 0, s * 0.12, -0.16, 0); mk(new THREE.TorusGeometry(0.076, 0.012, 8, 24).rotateX(PI / 2), 0, 0.2, 1, 0, 1, s * 0.12, 0, 0); this.flames.push(mk(turn([[0, 0], [0.04, 0], [0.03, 0.12], [0, 0.3]], 14, 0.02).rotateX(PI / 2), 0, 0.4, 0, 0, 2, s * 0.12, -0.2, 0)); }
    }
    this.jet.visible = !!st.jet; for (const f of this.flames) f.scale.set(1, 0.7 + Math.random() * 0.7, 1); void t;
  }

  dispose() { for (const w of [this.weapon, this.weapon2]) w?.userData.dispose(); this.mat.dispose(); this.diveMat.dispose(); this.jetMat?.dispose(); this.skeleton.dispose(); this.root.parent?.remove(this.root); }
}
// scratch space for update()
const _sp = V(), _ch = V(), _hd = V(), _hips = V(), _cp = V(), _shL = V(), _shR = V(), _w2 = V(), _hT = V(), _pole = V(), _v2 = V(), _wp = V(), _g0 = V(), _g1 = V(), _eL = V(), _eR = V(), _foot = [V(), V()], _fp = [0, 0], _zero = V(), _xAxis = V(1, 0, 0), _ctx = {};
const _qh = new THREE.Quaternion(), _qs = new THREE.Quaternion(), _qc = new THREE.Quaternion(), _qe = new THREE.Quaternion(), _wq = new THREE.Quaternion();

// the name the rest of the code knows it by
export { Chromeleon as Dripkin };
