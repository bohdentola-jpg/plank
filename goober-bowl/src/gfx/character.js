// A living character: skeleton + skinned mesh + face + pose-driven IK animator.
import * as THREE from 'three';
import { buildBody, makeBones, dims, ARM_DIR, BONES } from './body.js';
import { characterMaterial, jerseyTexture, emblemTexture } from './look.js';
import { Animator } from './anim.js';

const geoCache = new Map();
let detail = 1;
export const setCharDetail = q => { detail = q; };
export function bodyGeometry(dna, opt = {}) {
  const key = [dna.id, dna.w, dna.belly, dna.head, dna.leg, dna.torso, dna.pads, dna.bulk, opt.helmet ? 'h' : '', opt.mask ?? '', opt.cap ? 'c' : '', opt.civ ? 'v' : '', opt.crowd ? 'x' : '', (opt.extras ?? []).join(), detail].join('|');
  if (!geoCache.has(key)) { if (geoCache.size > 90) { const k = geoCache.keys().next().value; geoCache.delete(k); } geoCache.set(key, buildBody(dna, { ...opt, quality: detail })); }
  return geoCache.get(key);
}

// body builds mixed on top of the species
export const BUILDS = {
  std: {}, slim: { w: .94, belly: -.05, scale: 1.02 }, tall: { w: .96, leg: 1.12, torso: 1.06, scale: 1.06 },
  big: { w: 1.24, belly: .75, bulk: 1.18, scale: 1.08, pads: 1.12 }, stout: { w: 1.14, belly: .3, bulk: 1.12, scale: .98 }, small: { scale: .92, head: 1.05 },
};
export function withBuild(dna, build) {
  const b = BUILDS[build]; if (!b || build === 'std') return dna;
  const o = { ...dna, id: dna.id + ':' + build };
  for (const k of ['w', 'leg', 'torso', 'bulk', 'scale', 'head', 'pads']) if (b[k]) o[k] = (dna[k] ?? 1) * b[k];
  if (b.belly !== undefined) o.belly = Math.max(0, (dna.belly ?? 0) + b.belly);
  return o;
}

export class Character {
  constructor(dna, uni, opt = {}) {
    dna = withBuild(dna, opt.build); this.dna = dna; this.uni = uni; this.opt = opt;
    const { geometry, D } = bodyGeometry(dna, opt); this.D = D;
    this.jerseyTex = jerseyTexture(uni, opt.number, opt.name);
    this.mat = characterMaterial(dna, uni, D, { jersey: this.jerseyTex, emblem: opt.team && opt.helmet ? emblemTexture(opt.team) : null, civ: opt.civ });
    this.u = this.mat.userData.u;
    const { map, list } = makeBones(D); this.bones = map;
    this.mesh = new THREE.SkinnedMesh(geometry, this.mat); this.mesh.add(map.hips); this.mesh.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(list)); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.root = new THREE.Group(); this.tilt = new THREE.Group(); this.root.add(this.tilt); this.tilt.add(this.mesh);
    this.scale = (dna.scale ?? 1) * (opt.scale ?? 1); this.root.scale.setScalar(this.scale);
    this.anim = new Animator(this);
  }
  get height() { return this.D.height * this.scale; }
  update(dt, t) { this.u.uTime.value = t; this.anim.update(dt, t); }
  handWorld(side, v = new THREE.Vector3()) { const b = this.bones['ha' + side]; b.updateWorldMatrix(true, false); const s = side === 'L' ? 1 : -1; return v.set(s * ARM_DIR[0] * .1, ARM_DIR[1] * .1, .02).applyMatrix4(b.matrixWorld); }
  dispose() { this.mat.dispose(); this.jerseyTex.dispose(); this.mesh.skeleton.dispose(); this.root.removeFromParent(); }
}
