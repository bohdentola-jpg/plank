// The athletes: MakeHuman (CC0) bodies in 10 morphs, kitted and skinned to the
// Quaternius UAL (CC0) skeleton. All pose maths lives here so the renderer can
// blend clips, solve IK for throws/catches, and mirror for left-handers.
import * as THREE from 'three';
import { jerseyTexture, shortsTexture, shoeTexture } from './kit.js';

export const DATA = { ready: false };
const Q = THREE.Quaternion, V = THREE.Vector3;
export const YD = 1.0936;            // metres -> yards (world unit)
const url = (p) => new URL('../assets/' + p, import.meta.url).href;

function loadTex(name, srgb = true) {
  return new Promise((res, rej) => new THREE.TextureLoader().load(url(name), (t) => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; res(t); }, undefined, rej));
}

export async function loadAthletes(progress = () => {}) {
  const meta = await (await fetch(url('athlete.json'))).json(); progress(.1);
  // base64 text in 48 KiB pieces, because some hosts will not serve raw binaries
  const parts = await (await fetch(url('athlete-mesh.json'))).json(); progress(.5); const raw = parts.map(atob), by = new Uint8Array(raw.reduce((t, q) => t + q.length, 0)); let at = 0; for (const q of raw) for (let i = 0; i < q.length; i++) by[at++] = q.charCodeAt(i); const buf = by.buffer; progress(.6);
  const D = DATA; D.meta = meta; D.bones = meta.bones; D.par = meta.parents; D.nb = meta.bones.length;
  D.bi = Object.fromEntries(meta.bones.map((b, i) => [b, i]));
  D.frames = new Int16Array(buf, meta.frames.off, meta.frames.n * meta.frames.w); D.fw = meta.frames.w;
  D.bindRot = meta.bindRot.map((q) => new Q(...q));
  D.geo = {};
  for (const [name, p] of Object.entries(meta.parts)) {
    D.geo[name] = meta.variants.map((_, vi) => {
      const g = new THREE.BufferGeometry();
      const src = new Int16Array(buf, p.pos[vi], p.n * 3), f = new Float32Array(p.n * 3); for (let i = 0; i < f.length; i++) f[i] = src[i] / 16000;
      g.setAttribute('position', new THREE.BufferAttribute(f, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, p.nor[vi], p.n * 3), 3, true));
      g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(buf, p.uv, p.n * 2), 2, true));
      g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, p.ji, p.n * 4), 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, p.jw, p.n * 4), 4, true));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, p.idx, p.i), 1));
      g.boundingSphere = new THREE.Sphere(new V(0, .1, 0), 2.2);
      return g;
    });
  }
  // per-variant skeleton offsets
  D.vars = meta.joints.map((J, vi) => {
    const P = J.map((j) => new V(...j)), off = P.map((p, i) => (D.par[i] < 0 ? new V() : p.clone().sub(P[D.par[i]]).applyQuaternion(D.bindRot[D.par[i]].clone().invert())));
    const inv = P.map((p, i) => new THREE.Matrix4().compose(p, D.bindRot[i], new V(1, 1, 1)).invert());
    const fl = meta.floor[vi], th = D.bi.thigh_l, r = (P[th].y - fl) / meta.ual.thighY;
    return { off, inv, ratio: r, py: (P[0].y - fl) - meta.ual.pelvis[1] * r, height: 1, arm: off[D.bi.lowerarm_l].length() + off[D.bi.hand_l].length(), leg: off[D.bi.calf_l].length() + off[D.bi.foot_l].length(), ankle: P[D.bi.foot_l].y - fl };
  });
  const T = D.tex = {}; const names = ['skin_c1', 'skin_c2', 'skin_c3', 'skin_a1', 'skin_a2', 'skin_n1', 'skin_n2', 'eye_brown', 'eye_blue', 'eye_green', 'brow', 'shoes', 'hShort1', 'hShort2', 'hShort3', 'hShort4', 'hAfro', 'hPony', 'hBob'];
  let k = 0; await Promise.all(names.map((n) => loadTex(n + '.webp').then((t) => { T[n] = t; progress(.6 + .35 * (++k / names.length)); })));
  gaitSpeeds(); D.ready = true; progress(1); return D;
}

// ------------------------------------------------------------------ poses
export class Pose { constructor() { this.p = new V(0, 1, 0); this.q = Array.from({ length: DATA.nb }, () => new Q()); } copy(o) { this.p.copy(o.p); for (let i = 0; i < this.q.length; i++) this.q[i].copy(o.q[i]); return this; }
  lerp(o, t) { this.p.lerp(o.p, t); for (let i = 0; i < this.q.length; i++) this.q[i].slerp(o.q[i], t); return this; } }
const _qa = new Q(), _qb = new Q();
export function sample(name, t, out) {
  const c = DATA.meta.clips[name], F = DATA.frames, w = DATA.fw; let f = c.loop ? (((t / c.d) % 1 + 1) % 1) * (c.n - 1) : Math.min(1, Math.max(0, t / c.d)) * (c.n - 1);
  const a = Math.min(c.n - 1, Math.floor(f)), b = Math.min(c.n - 1, a + 1), u = f - a; const A = (c.s + a) * w, B = (c.s + b) * w;
  out.p.set((F[A] + (F[B] - F[A]) * u) / 8000, (F[A + 1] + (F[B + 1] - F[A + 1]) * u) / 8000, (F[A + 2] + (F[B + 2] - F[A + 2]) * u) / 8000);
  for (let i = 0; i < DATA.nb; i++) {
    const o = 3 + i * 4; _qa.set(F[A + o], F[A + o + 1], F[A + o + 2], F[A + o + 3]).normalize(); _qb.set(F[B + o], F[B + o + 1], F[B + o + 2], F[B + o + 3]).normalize();
    out.q[i].copy(_qa).slerp(_qb, u);
  }
  return out;
}
export const clipDur = (n) => DATA.meta.clips[n].d;

export class FK {
  constructor(v) { this.v = DATA.vars[v]; this.P = Array.from({ length: DATA.nb }, () => new V()); this.Q = Array.from({ length: DATA.nb }, () => new Q()); }
  run(pose, from = 0) {
    const { P, Q: R } = this, par = DATA.par, off = this.v.off;
    for (let i = from; i < DATA.nb; i++) {
      const p = par[i];
      if (p < 0) { P[i].copy(pose.p); R[i].copy(pose.q[i]); } else { P[i].copy(off[i]).applyQuaternion(R[p]).add(P[p]); R[i].copy(R[p]).multiply(pose.q[i]); }
    }
  }
}
function gaitSpeeds() {
  const fk = new FK(0), ps = new Pose(), b = DATA.bi; DATA.gait = {};
  for (const n of ['walk', 'walkB', 'jog', 'jogB', 'jogL', 'jogR', 'sprint', 'crL', 'crR', 'crF', 'crB']) {
    const c = DATA.meta.clips[n]; let prev = null, sum = 0, cnt = 0, minY = 9; const pts = [];
    for (let i = 0; i < c.n; i++) { sample(n, c.d * i / (c.n - 1) * .9999, ps); fk.run(ps); for (const s of ['ball_l', 'ball_r']) { const p = fk.P[b[s]]; pts.push([s, i, p.x, p.y, p.z]); minY = Math.min(minY, p.y); } }
    for (const s of ['ball_l', 'ball_r']) { prev = null; for (const q of pts) if (q[0] === s) { if (prev && q[3] < minY + .035 && prev[3] < minY + .035) { sum += Math.hypot(q[2] - prev[2], q[4] - prev[4]) / (c.d / (c.n - 1)); cnt++; } prev = q; } }
    DATA.gait[n] = cnt ? sum / cnt : 1;
  }
}

// ------------------------------------------------------------------ rig edits (model space)
const v1 = new V(), v2 = new V(), v3 = new V(), v4 = new V(), v5 = new V(), q1 = new Q(), q2 = new Q(), q3 = new Q();
/** Rotate bone i by model-space rotation dq (keeping its position). */
export function turn(pose, fk, i, dq) {
  const p = DATA.par[i]; q1.copy(dq).multiply(fk.Q[i]);
  if (p < 0) pose.q[i].copy(q1); else pose.q[i].copy(fk.Q[p]).invert().multiply(q1);
  pose.q[i].normalize();
}
const ax = new V(), A = new V(), B = new V();
export function rotBone(pose, fk, i, x, y, z) { q2.setFromEuler(eul.set(x, y, z, 'YXZ')); turn(pose, fk, i, q2); fk.run(pose, i); }
const eul = new THREE.Euler();
/** Two-bone IK: root bone a, mid b, tip c -> target (model space), pole hint. */
export function ik(pose, fk, a, b, c, target, pole, w = 1) {
  const P = fk.P; const L1 = fk.v.off[b].length(), L2 = fk.v.off[c].length();
  const t = v1.copy(P[c]).lerp(target, w); const dir = v2.copy(t).sub(P[a]); let d = dir.length(); d = Math.min(Math.max(d, Math.abs(L1 - L2) + .01), (L1 + L2) * .998); dir.normalize();
  const po = v3.copy(P[b]).lerp(pole, w).sub(P[a]); po.addScaledVector(dir, -po.dot(dir)); if (po.lengthSq() < 1e-6) po.set(0, 0, 1); po.normalize();
  const ca = (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
  const mid = v4.copy(P[a]).addScaledVector(dir, L1 * ca).addScaledVector(po, L1 * sa); const tip = v5.copy(P[a]).addScaledVector(dir, d);
  A.copy(P[b]).sub(P[a]).normalize(); B.copy(mid).sub(P[a]).normalize(); q2.setFromUnitVectors(A, B); turn(pose, fk, a, q2); fk.run(pose, a);
  A.copy(P[c]).sub(P[b]).normalize(); B.copy(tip).sub(P[b]).normalize(); q2.setFromUnitVectors(A, B); turn(pose, fk, b, q2); fk.run(pose, b);
}

// ------------------------------------------------------------------ meshes
const HAIRCOL = { black: '#1b1512', brown: '#4a2f1d', dkbrown: '#2c1c12', blond: '#c39a5a', red: '#8a3d1c', grey: '#8b8780' };
export const HAIRS = ['hShort1', 'hShort2', 'hShort3', 'hShort4', 'hAfro', 'hPony', 'hBob', 'bald'];
export const HAIRCOLS = Object.keys(HAIRCOL);
export const SKINS = ['c1', 'c2', 'c3', 'n1', 'n2', 'a2', 'a1'];
const matC = new Map(); const memo = (k, f) => { if (!matC.has(k)) matC.set(k, f()); return matC.get(k); };
const skinMat = (s) => memo('s' + s, () => new THREE.MeshStandardMaterial({ map: DATA.tex['skin_' + s], roughness: .62, metalness: 0 }));
const hairMat = (h, c) => memo('h' + h + c, () => new THREE.MeshStandardMaterial({ map: DATA.tex[h], color: HAIRCOL[c], alphaTest: .42, side: THREE.DoubleSide, roughness: .75 }));
const eyeMat = (c) => memo('e' + c, () => new THREE.MeshStandardMaterial({ map: DATA.tex['eye_' + c], roughness: .18 }));
const browMat = (c) => memo('b' + c, () => new THREE.MeshStandardMaterial({ map: DATA.tex.brow, color: c === 'blond' ? '#8a6a40' : '#ffffff', transparent: true, alphaTest: .15, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2 }));

/** look: {v: variant idx, skin, hair, hcol, eye, shoe, ht (metres)} ; kit from teamKit() */
export class Athlete {
  constructor(look, kit, num, name, { hi = false, shadow = true } = {}) {
    this.look = look; this.vi = look.v % DATA.vars.length; this.v = DATA.vars[this.vi];
    this.group = new THREE.Group(); this.own = [];
    this.bones = DATA.bones.map((n) => { const b = new THREE.Bone(); b.name = n; b.matrixAutoUpdate = false; return b; });
    this.bones.forEach((b) => this.group.add(b));   // flat: we write model-space matrices ourselves
    this.skel = new THREE.Skeleton(this.bones, this.v.inv.map((m) => m.clone()));
    const base = 1.86 * (this.v.leg / DATA.vars[0].leg) * .5 + .93;
    this.scale = (look.ht || 1.85) / base * YD; this.group.scale.setScalar(this.scale);
    this.shadow = shadow; this.hi = hi; this.meshes = {};
    this.part('body', hi ? 'bodyHi' : 'bodyLo', skinMat(look.skin)); this.part('eyes', 'eyes', eyeMat(look.eye || 'brown'), false); this.part('brow', 'brow', browMat(look.hcol), false);
    if (look.hair && look.hair !== 'bald') this.part('hair', look.hair, hairMat(look.hair, look.hcol || 'brown'));
    this.setKit(kit, num, name);
    this.pose = new Pose(); this.fk = new FK(this.vi);
    sample('idle', Math.random() * 2, this.pose); this.apply();
  }
  part(k, geo, mat, cast = true) {
    const m = new THREE.SkinnedMesh(DATA.geo[geo][this.vi], mat); m.frustumCulled = false; m.castShadow = cast && this.shadow; m.receiveShadow = true;
    m.bind(this.skel, new THREE.Matrix4()); m.bindMode = 'attached'; this.group.add(m); this.meshes[k] = m; return m;
  }
  setKit(kit, num, name) {
    for (const o of this.own) o.dispose(); this.own = [];
    const mk = (t, r, side) => { const m = new THREE.MeshStandardMaterial({ map: t, roughness: r, side: side || THREE.FrontSide }); this.own.push(t, m); return m; };
    const set = (k, g, m) => { if (this.meshes[k]) this.meshes[k].material = m; else this.part(k, g, m); };
    set('jersey', 'jersey', mk(jerseyTexture(kit, num, name), .82, THREE.DoubleSide)); set('shorts', 'shorts', mk(shortsTexture(kit, num), .8, THREE.DoubleSide));
    set('shoes', 'shoes', mk(shoeTexture(DATA.tex.shoes.image, kit, this.look.shoe || '#ffffff'), .6));
  }
  /** scale clip pelvis to this body */
  fit(pose) { pose.p.multiplyScalar(this.v.ratio); pose.p.y += this.v.py; }
  apply(pose = this.pose, fitted = false) {
    if (!fitted) this.fit(pose); const fk = this.fk; fk.run(pose);
    for (let i = 0; i < this.bones.length; i++) { this.bones[i].matrix.compose(fk.P[i], fk.Q[i], ONE); this.bones[i].matrixWorldNeedsUpdate = true; }
  }
  boneWorld(i, out) { return out.copy(this.fk.P[i]).multiplyScalar(this.scale).applyQuaternion(this.group.quaternion).add(this.group.position); }
  toModel(v, out) { return out.copy(v).sub(this.group.position).applyQuaternion(_qa.copy(this.group.quaternion).invert()).multiplyScalar(1 / this.scale); }
  dispose() { this.group.removeFromParent(); for (const o of this.own) o.dispose(); this.skel.dispose(); }
}
const ONE = new V(1, 1, 1);
