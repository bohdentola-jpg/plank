// Geometry + material helpers so the model builders stay short.
import * as THREE from 'three';
import { radialShadow } from './tex.js';

const matCache = new Map();
const geoCache = new Map();

export function mat(color = '#888', o = {}) {
  const key = color + JSON.stringify(o, (k, v) => (v && v.isTexture ? v.uuid : v));
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: o.rough ?? 0.82,
    metalness: o.metal ?? 0,
    map: o.map || null,
    bumpMap: o.bump || null,
    bumpScale: o.bumpScale ?? 1,
    emissive: o.emissive || '#000000',
    emissiveIntensity: o.ei ?? 1,
    emissiveMap: o.emap || null,
    transparent: !!o.transparent,
    opacity: o.opacity ?? 1,
    alphaTest: o.alphaTest ?? 0,
    side: o.side ?? THREE.FrontSide,
    flatShading: !!o.flat,
    depthWrite: o.depthWrite ?? true,
  });
  matCache.set(key, m);
  return m;
}

export function basic(color, o = {}) {
  const key = 'basic' + color + JSON.stringify(o, (k, v) => (v && v.isTexture ? v.uuid : v));
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshBasicMaterial({ color, map: o.map || null, transparent: !!o.transparent, opacity: o.opacity ?? 1, side: o.side ?? THREE.FrontSide, depthWrite: o.depthWrite ?? true, fog: o.fog ?? true, toneMapped: o.toneMapped ?? true });
  matCache.set(key, m);
  return m;
}

function geo(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}

const r3 = (v) => Math.round(v * 1000) / 1000;

export function boxGeo(w, h, d) {
  return geo(`b${r3(w)},${r3(h)},${r3(d)}`, () => {
    const g = new THREE.BoxGeometry(w, h, d);
    return g;
  });
}

function prep(m, cast = true, recv = true) {
  m.castShadow = cast;
  m.receiveShadow = recv;
  return m;
}

// box whose base sits at y (so B(...).position.y = 0 means sitting on floor)
export function B(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = prep(new THREE.Mesh(boxGeo(w, h, d), material));
  m.position.set(x, y + h / 2, z);
  return m;
}

// centered box
export function Bc(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = prep(new THREE.Mesh(boxGeo(w, h, d), material));
  m.position.set(x, y, z);
  return m;
}

export function C(rt, rb, h, material, x = 0, y = 0, z = 0, seg = 16) {
  const g = geo(`c${r3(rt)},${r3(rb)},${r3(h)},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
  const m = prep(new THREE.Mesh(g, material));
  m.position.set(x, y + h / 2, z);
  return m;
}

export function Cc(rt, rb, h, material, x = 0, y = 0, z = 0, seg = 16) {
  const m = C(rt, rb, h, material, x, y, z, seg);
  m.position.y = y;
  return m;
}

export function S(r, material, x = 0, y = 0, z = 0, ws = 16, hs = 12) {
  const g = geo(`s${r3(r)},${ws},${hs}`, () => new THREE.SphereGeometry(r, ws, hs));
  const m = prep(new THREE.Mesh(g, material));
  m.position.set(x, y, z);
  return m;
}

export function T(r, tube, material, x = 0, y = 0, z = 0, arc = Math.PI * 2, rs = 8, ts = 24) {
  const g = geo(`t${r3(r)},${r3(tube)},${r3(arc)},${rs},${ts}`, () => new THREE.TorusGeometry(r, tube, rs, ts, arc));
  const m = prep(new THREE.Mesh(g, material));
  m.position.set(x, y, z);
  return m;
}

export function Cap(r, len, material, x = 0, y = 0, z = 0) {
  const g = geo(`cap${r3(r)},${r3(len)}`, () => new THREE.CapsuleGeometry(r, len, 6, 12));
  const m = prep(new THREE.Mesh(g, material));
  m.position.set(x, y, z);
  return m;
}

export function plane(w, h, material) {
  const g = geo(`p${r3(w)},${r3(h)}`, () => new THREE.PlaneGeometry(w, h));
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  return m;
}

export function lathe(points, material, seg = 20) {
  const key = 'l' + points.map((p) => p.join(',')).join(';') + seg;
  const g = geo(key, () => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), seg));
  return prep(new THREE.Mesh(g, material));
}

// extrude a 2D outline (array of [x,y]) along z
export function extrude(points, depth, material, bevel = 0.004) {
  const key = 'e' + points.map((p) => p.map(r3).join(',')).join(';') + depth + bevel;
  const g = geo(key, () => {
    const s = new THREE.Shape();
    points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    s.closePath();
    const eg = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 10 });
    eg.translate(0, 0, -depth / 2);
    return eg;
  });
  return prep(new THREE.Mesh(g, material));
}

export function shapeExtrude(shape, depth, material, key, bevel = 0.004) {
  const g = geo('se' + key + depth + bevel, () => {
    const eg = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 14 });
    eg.translate(0, 0, -depth / 2);
    return eg;
  });
  return prep(new THREE.Mesh(g, material));
}

export function G(...children) {
  const g = new THREE.Group();
  for (const c of children) if (c) g.add(c);
  return g;
}

export function at(obj, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  obj.position.set(x, y, z);
  obj.rotation.set(rx, ry, rz);
  return obj;
}

// pivot group so rotation happens around a hinge
export function pivot(child, px, py, pz) {
  const p = new THREE.Group();
  p.position.set(px, py, pz);
  child.position.x -= px;
  child.position.y -= py;
  child.position.z -= pz;
  p.add(child);
  return p;
}

const blobGeo = new THREE.PlaneGeometry(1, 1);
export function blob(w, d, opacity = 0.5) {
  const m = new THREE.Mesh(blobGeo, new THREE.MeshBasicMaterial({ map: radialShadow(), transparent: true, opacity, depthWrite: false, color: 0x000000 }));
  m.rotation.x = -Math.PI / 2;
  m.scale.set(w, d, 1);
  m.position.y = 0.004;
  m.renderOrder = 1;
  m.userData.blob = true;
  return m;
}

export function shadows(obj, cast = true, recv = true) {
  obj.traverse((o) => {
    if (o.isMesh && !o.userData.blob) {
      o.castShadow = cast;
      o.receiveShadow = recv;
    }
  });
  return obj;
}

export function bounds(obj) {
  return new THREE.Box3().setFromObject(obj);
}

// mark a geometry/material as owned by one mesh so disposeTree frees it
export function own(x) {
  x.userData.own = true;
  return x;
}

export function disposeTree(obj) {
  const cars = [];
  obj.traverse((o) => {
    if (o.userData.carHandle) cars.push(o.userData.carHandle);
    if (o.isMesh || o.isSprite || o.isPoints) {
      if (o.geometry?.userData?.own) o.geometry.dispose();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) if (m?.userData?.own) { m.map?.userData?.own && m.map.dispose(); m.dispose(); }
    }
  });
  // Midnight Frequency cars free their own paint and textures
  for (const h of cars) h.dispose();
}

const UP = new THREE.Vector3(0, 1, 0);
// cylinder between two points
export function rod(a, b, r, material, seg = 8) {
  const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b);
  const len = A.distanceTo(Bv);
  const g = geo(`rod${r3(r)},${r3(len)},${seg}`, () => new THREE.CylinderGeometry(r, r, len, seg));
  const m = prep(new THREE.Mesh(g, material));
  m.position.copy(A).add(Bv).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, Bv.clone().sub(A).normalize());
  return m;
}

// rounded box: rounded in the XY profile, extruded along Z. Base at y=0.
export function RB(w, h, d, r, material) {
  r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001);
  const bev = Math.min(0.012, d / 6);
  const g = geo(`rb${r3(w)},${r3(h)},${r3(d)},${r3(r)}`, () => {
    const s = new THREE.Shape();
    const x0 = -w / 2 + bev, x1 = w / 2 - bev, y0 = bev, y1 = h - bev;
    const rr = Math.max(0.001, r - bev);
    s.moveTo(x0 + rr, y0);
    s.lineTo(x1 - rr, y0);
    s.quadraticCurveTo(x1, y0, x1, y0 + rr);
    s.lineTo(x1, y1 - rr);
    s.quadraticCurveTo(x1, y1, x1 - rr, y1);
    s.lineTo(x0 + rr, y1);
    s.quadraticCurveTo(x0, y1, x0, y1 - rr);
    s.lineTo(x0, y0 + rr);
    s.quadraticCurveTo(x0, y0, x0 + rr, y0);
    const eg = new THREE.ExtrudeGeometry(s, { depth: d - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 6 });
    eg.translate(0, 0, -(d - bev * 2) / 2);
    return eg;
  });
  return prep(new THREE.Mesh(g, material));
}

export function allMaterials() {
  return matCache.values();
}
