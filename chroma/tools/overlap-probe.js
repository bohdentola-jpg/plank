// Page-side half of tools/overlaptest.mjs: geometry checks that run inside the
// game page (imported with a dynamic import, so it shares the game's three.js).
//   - prop/prop interpenetration (OBB broad phase, then real vertex-in-mesh depth)
//   - coplanar overlapping faces (z-fight candidates)
//   - props floating above / sunk into the surface under them
//   - characters (NPCs, player) inside colliders, props, each other or a spawn;
//     feet on the ground; seated characters on their seats
//   - Chromeleon part-vs-part clipping for gear combos and poses, and contact sheets
import * as THREE from 'three';

const TAU = Math.PI * 2;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _p = new THREE.Vector3();
const _m = new THREE.Matrix4();

// ------------------------------------------------------------------ geometry classification
function geoKind(geo) {
  const t = geo.type, p = geo.parameters || {};
  if (!geo.boundingBox) geo.computeBoundingBox();
  const s = geo.boundingBox.getSize(_a);
  const mx = Math.max(s.x, s.y, s.z), mn = Math.min(s.x, s.y, s.z);
  if (mn < mx * 1e-3 || mn < 1e-4) return 'sheet';
  if (t === 'PlaneGeometry' || t === 'CircleGeometry' || t === 'RingGeometry' || t === 'ShapeGeometry') return 'sheet';
  if (t === 'CylinderGeometry' || t === 'ConeGeometry') return p.openEnded || (p.thetaLength ?? TAU) < TAU - 1e-3 ? 'open' : 'closed';
  if (t === 'SphereGeometry') return (p.phiLength ?? TAU) < TAU - 1e-3 || (p.thetaLength ?? Math.PI) < Math.PI - 1e-3 ? 'open' : 'closed';
  if (t === 'TorusGeometry') return (p.arc ?? TAU) < TAU - 1e-3 ? 'open' : 'closed';
  if (t === 'LatheGeometry') {
    const pts = p.points || [];
    return pts.length && Math.abs(pts[0].x) < 1e-6 && Math.abs(pts[pts.length - 1].x) < 1e-6 && (p.phiLength ?? TAU) >= TAU - 1e-3 ? 'closed' : 'open';
  }
  if (t === 'TubeGeometry') return 'closed'; // open ends are tiny; parity still works away from them
  return 'closed';
}

function isOutline(o) {
  if (o.parent && o.parent.isMesh && o.geometry === o.parent.geometry) return true;
  const m = o.material;
  return !!(m && !Array.isArray(m) && m.side === THREE.BackSide && m.isMeshBasicMaterial);
}
function shownChain(o) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }
function matOf(o) { return Array.isArray(o.material) ? o.material[0] : o.material; }
const hex = (c) => (c && c.isColor ? '#' + c.getHexString() : '');

// ------------------------------------------------------------------ records
// A record is one mesh (or one instance of an instanced mesh, or one level solid)
// with a world-space oriented bounding box.
function obbFrom(bb, m) {
  const c = bb.getCenter(new THREE.Vector3()).applyMatrix4(m);
  const s = bb.getSize(new THREE.Vector3());
  const e = m.elements;
  const ax = [new THREE.Vector3(e[0], e[1], e[2]), new THREE.Vector3(e[4], e[5], e[6]), new THREE.Vector3(e[8], e[9], e[10])];
  const h = [s.x / 2, s.y / 2, s.z / 2];
  for (let i = 0; i < 3; i++) { const l = ax[i].length() || 1; ax[i].divideScalar(l); h[i] *= l; }
  return { c, ax, h };
}
function aabbOfObb(o) {
  const ex = new THREE.Vector3();
  for (let k = 0; k < 3; k++) {
    let r = 0;
    for (let i = 0; i < 3; i++) r += Math.abs(o.ax[i].getComponent(k)) * o.h[i];
    ex.setComponent(k, r);
  }
  return new THREE.Box3(o.c.clone().sub(ex), o.c.clone().add(ex));
}

// SAT on two OBBs: returns the smallest overlap along any separating axis
// (> 0 = boxes overlap by that much, < 0 = separated by that much).
function satDepth(A, B) {
  let best = Infinity;
  const d = _a.subVectors(B.c, A.c);
  const test = (L) => {
    const l2 = L.lengthSq();
    if (l2 < 1e-10) return;
    const inv = 1 / Math.sqrt(l2);
    let rA = 0, rB = 0;
    for (let i = 0; i < 3; i++) { rA += A.h[i] * Math.abs(A.ax[i].dot(L)); rB += B.h[i] * Math.abs(B.ax[i].dot(L)); }
    const o = (rA + rB - Math.abs(d.dot(L))) * inv;
    if (o < best) best = o;
  };
  for (let i = 0; i < 3; i++) { test(A.ax[i]); test(B.ax[i]); }
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) test(_b.crossVectors(A.ax[i], B.ax[j]));
  return best;
}

function worldMatrixOf(rec) {
  if (rec.inst >= 0) { rec.mesh.getMatrixAt(rec.inst, _m); return new THREE.Matrix4().multiplyMatrices(rec.mesh.matrixWorld, _m); }
  return rec.mesh.matrixWorld.clone();
}

// world-space triangles (Float32Array of 9 floats each), cached per record
function trisOf(rec) {
  if (rec.tris) return rec.tris;
  if (rec.solid) { rec.tris = new Float32Array(0); return rec.tris; }
  const g = rec.mesh.geometry, pos = g.attributes.position, idx = g.index;
  const n = idx ? idx.count / 3 : pos.count / 3;
  const out = new Float32Array(n * 9);
  const m = rec.m;
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) {
    const vi = idx ? idx.getX(t * 3 + k) : t * 3 + k;
    _p.fromBufferAttribute(pos, vi).applyMatrix4(m);
    out[t * 9 + k * 3] = _p.x; out[t * 9 + k * 3 + 1] = _p.y; out[t * 9 + k * 3 + 2] = _p.z;
  }
  rec.tris = out;
  return out;
}

// sample points on the record's surface (world space)
function samplesOf(rec, max = 160) {
  if (rec.samples) return rec.samples;
  const out = [];
  if (rec.solid || rec.kind === 'sheet' || rec.boxy) {
    // a grid over the OBB faces (sheets: the one plane)
    const o = rec.obb, n = 7;
    const faces = [];
    if (rec.kind === 'sheet') {
      let k = 0; for (let i = 1; i < 3; i++) if (o.h[i] < o.h[k]) k = i;
      faces.push([k, 0]);
    } else for (let k = 0; k < 3; k++) faces.push([k, 1], [k, -1]);
    for (const [k, s] of faces) {
      const i = (k + 1) % 3, j = (k + 2) % 3;
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
        const u = (a / (n - 1)) * 2 - 1, v = (b / (n - 1)) * 2 - 1;
        const q = o.c.clone().addScaledVector(o.ax[k], s * o.h[k]).addScaledVector(o.ax[i], u * o.h[i]).addScaledVector(o.ax[j], v * o.h[j]);
        q.edge = rec.kind === 'sheet' && (a === 0 || b === 0 || a === n - 1 || b === n - 1);
        out.push(q);
      }
    }
  } else {
    const pos = rec.mesh.geometry.attributes.position;
    const step = Math.max(1, Math.floor(pos.count / max));
    for (let i = 0; i < pos.count; i += step) out.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(rec.m));
  }
  rec.samples = out;
  return out;
}

function inObb(p, o, pad = 0) {
  _c.subVectors(p, o.c);
  for (let i = 0; i < 3; i++) if (Math.abs(_c.dot(o.ax[i])) > o.h[i] + pad) return false;
  return true;
}
function obbInnerDepth(p, o) {
  _c.subVectors(p, o.c);
  let d = Infinity;
  for (let i = 0; i < 3; i++) d = Math.min(d, o.h[i] - Math.abs(_c.dot(o.ax[i])));
  return d;
}

// ray parity point-in-mesh (three fixed skewed directions, majority vote)
const DIRS = [new THREE.Vector3(0.5773, 0.5774, 0.5772).normalize(), new THREE.Vector3(-0.31, 0.83, -0.46).normalize(), new THREE.Vector3(0.71, -0.22, -0.67).normalize()];
function crossings(tris, p, d) {
  let n = 0;
  const px = p.x, py = p.y, pz = p.z, dx = d.x, dy = d.y, dz = d.z;
  for (let t = 0; t < tris.length; t += 9) {
    const ax = tris[t], ay = tris[t + 1], az = tris[t + 2];
    const e1x = tris[t + 3] - ax, e1y = tris[t + 4] - ay, e1z = tris[t + 5] - az;
    const e2x = tris[t + 6] - ax, e2y = tris[t + 7] - ay, e2z = tris[t + 8] - az;
    const hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x;
    const det = e1x * hx + e1y * hy + e1z * hz;
    if (det > -1e-12 && det < 1e-12) continue;
    const f = 1 / det;
    const sx = px - ax, sy = py - ay, sz = pz - az;
    const u = f * (sx * hx + sy * hy + sz * hz);
    if (u < 0 || u > 1) continue;
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
    const v = f * (dx * qx + dy * qy + dz * qz);
    if (v < 0 || u + v > 1) continue;
    if (f * (e2x * qx + e2y * qy + e2z * qz) > 1e-7) n++;
  }
  return n;
}
function insideMesh(tris, p) {
  let v = 0;
  for (const d of DIRS) if (crossings(tris, p, d) & 1) v++;
  return v >= 2;
}
const _tri = new THREE.Triangle(), _cp = new THREE.Vector3();
function surfaceDist(tris, p) {
  let best = Infinity;
  for (let t = 0; t < tris.length; t += 9) {
    _tri.a.set(tris[t], tris[t + 1], tris[t + 2]); _tri.b.set(tris[t + 3], tris[t + 4], tris[t + 5]); _tri.c.set(tris[t + 6], tris[t + 7], tris[t + 8]);
    _tri.closestPointToPoint(p, _cp);
    const d = _cp.distanceToSquared(p);
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

// How deep do A's surface samples sit inside B? {n, inside, depth} or null if B has no inside
function penetrate(A, B, pad = 0.002) {
  if (B.kind === 'sheet' || B.kind === 'open') return null;
  const pts = samplesOf(A);
  let inside = 0, depth = 0, tested = 0, interior = 0;
  const analytic = B.solid || B.boxy;
  const tris = analytic ? null : trisOf(B);
  for (const p of pts) {
    if (!inObb(p, B.obb, pad)) continue;
    tested++;
    if (analytic) {
      const d = obbInnerDepth(p, B.obb);
      if (d > pad) { inside++; if (!p.edge) interior++; depth = Math.max(depth, d); }
    } else if (insideMesh(tris, p)) {
      const d = surfaceDist(tris, p);
      if (d > pad) { inside++; if (!p.edge) interior++; depth = Math.max(depth, d); }
    }
  }
  // a sheet whose edge is merely tucked into something (a poster edge in a frame) isn't poking through
  if (A.kind === 'sheet' && !interior) depth = 0;
  return { n: pts.length, tested, inside, depth };
}

// Penetration between two records: real depth when either side has an inside
function pairDepth(A, B) {
  const ab = penetrate(A, B), ba = penetrate(B, A);
  if (!ab && !ba) return { depth: null, approx: true };
  const r = { depth: 0, hiddenA: false, hiddenB: false, approx: false };
  if (ab) { r.depth = Math.max(r.depth, ab.depth); r.hiddenA = ab.inside >= ab.n * 0.98; r.fracA = ab.inside / ab.n; }
  if (ba) { r.depth = Math.max(r.depth, ba.depth); r.hiddenB = ba.inside >= ba.n * 0.98; r.fracB = ba.inside / ba.n; }
  return r;
}

const r3 = (v) => Math.round(v * 1000) / 1000;
const r2 = (v) => Math.round(v * 100) / 100;
const vec = (v) => [r2(v.x), r2(v.y), r2(v.z)];

function labelOf(rec) {
  if (rec.solid) return `solid#${rec.solid.id}(${rec.solid.mat}${rec.solid.render ? '' : ',collider'})`;
  const o = rec.mesh, g = o.geometry, m = matOf(o);
  const s = rec.obb.h.map((h) => r2(h * 2)).join('x');
  const nm = o.name || o.parent?.name || '';
  return `${nm ? nm + ':' : ''}${g.type.replace('Geometry', '') || 'Buffer'}[${s}]${m?.color ? hex(m.color) : ''}${rec.inst >= 0 ? '#' + rec.inst : ''}`;
}

// ------------------------------------------------------------------ scene collection
// Props: a mesh belongs to the topmost ancestor whose parent is a "container"
// (the scene, or any big group holding lots of separate things).
export function collect(scene, opts = {}) {
  scene.updateMatrixWorld(true);
  const containers = new Set([scene, ...(opts.containers || [])]);
  const charRoots = new Map((opts.characters || []).map((c) => [c.model.root, c]));
  const skip = new Set(opts.skip || []);
  const levelMeshes = new Set(opts.level?.meshes || []);
  const region = opts.region || null; // [minX, maxX, minZ, maxZ]: ignore far scenery
  const box = new THREE.Box3();
  scene.traverse((o) => {
    if (o.isMesh || charRoots.has(o) || o === scene) return;
    if (o.children.length >= 6) { box.setFromObject(o); const s = box.getSize(_a); if (Math.max(s.x, s.z) > 6) containers.add(o); }
  });
  for (const c of opts.notContainers || []) containers.delete(c);
  const recs = [];
  const propOf = new Map();
  const propInfo = new Map();
  const getProp = (o) => {
    let n = o;
    while (n.parent && !containers.has(n.parent) && !charRoots.has(n)) n = n.parent;
    if (!propOf.has(n)) {
      const id = propOf.size;
      propOf.set(n, id);
      const parent = n.parent;
      propInfo.set(id, { id, node: n, parent, idx: parent ? parent.children.indexOf(n) : 0, char: charRoots.get(n) || null, label: n.name || '' });
    }
    return propOf.get(n);
  };
  const skipNode = (o) => { for (let p = o; p; p = p.parent) if (skip.has(p)) return true; return false; };
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    if (isOutline(o) || skipNode(o) || levelMeshes.has(o)) return;
    if (!shownChain(o) && !opts.includeHidden?.(o)) return;
    const mat = matOf(o);
    if (!mat || mat.visible === false || mat.colorWrite === false) return;
    if (mat.transparent && mat.opacity < 0.06) return;
    if (o.isSkinnedMesh || o.isSprite) return;
    const g = o.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    if (g.boundingBox.isEmpty()) return;
    const kind = geoKind(g);
    const prop = getProp(o);
    const n = o.isInstancedMesh ? o.count : 1;
    if (o.isInstancedMesh && n > 600) return; // particles
    for (let i = 0; i < n; i++) {
      const rec = { mesh: o, inst: o.isInstancedMesh ? i : -1, prop: o.isInstancedMesh ? `${prop}#${i}` : prop, kind, boxy: g.type === 'BoxGeometry' };
      rec.m = worldMatrixOf(rec);
      rec.obb = obbFrom(g.boundingBox, rec.m);
      rec.aabb = aabbOfObb(rec.obb);
      const sz = rec.aabb.getSize(_a);
      if (Math.max(sz.x, sz.y, sz.z) > (opts.maxSize || 150)) continue;
      if (region && (rec.obb.c.x < region[0] || rec.obb.c.x > region[1] || rec.obb.c.z < region[2] || rec.obb.c.z > region[3])) continue;
      if (o.isInstancedMesh && !propInfo.has(rec.prop)) propInfo.set(rec.prop, { ...propInfo.get(prop), id: rec.prop, inst: true });
      rec.i = recs.length;
      rec.label = labelOf(rec);
      recs.push(rec);
    }
  });
  // level solids
  for (const s of opts.level?.solids || []) {
    if (!s.render && !s.collide) continue;
    const o = { c: s.min.clone().add(s.max).multiplyScalar(0.5), ax: [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)], h: [(s.max.x - s.min.x) / 2, (s.max.y - s.min.y) / 2, (s.max.z - s.min.z) / 2] };
    const sz = Math.max(o.h[0], o.h[1], o.h[2]) * 2;
    const rec = { solid: s, inst: -1, prop: 'solid#' + s.id, kind: s.type === 'ramp' ? 'ramp' : 'closed', obb: o, aabb: aabbOfObb(o), big: sz > (opts.maxSize || 150), collider: !s.render };
    if (s.type === 'ramp') rec.kind = 'open'; // no exact inside test for ramps
    rec.i = recs.length;
    rec.label = labelOf(rec);
    propInfo.set(rec.prop, { id: rec.prop, solid: s, label: rec.label });
    recs.push(rec);
  }
  return { recs, propInfo, containers };
}

// ------------------------------------------------------------------ checks
function propBox(recs) { const b = new THREE.Box3(); for (const r of recs) b.union(r.aabb); return b; }

// broad phase: sort-and-sweep on x with an expansion margin
function sweep(recs, margin, fn) {
  const order = recs.filter((r) => !r.big).sort((a, b) => a.aabb.min.x - b.aabb.min.x);
  for (let i = 0; i < order.length; i++) {
    const A = order[i];
    const ax1 = A.aabb.max.x + margin;
    for (let j = i + 1; j < order.length; j++) {
      const B = order[j];
      if (B.aabb.min.x > ax1) break;
      if (A.aabb.min.y > B.aabb.max.y + margin || B.aabb.min.y > A.aabb.max.y + margin) continue;
      if (A.aabb.min.z > B.aabb.max.z + margin || B.aabb.min.z > A.aabb.max.z + margin) continue;
      fn(A, B);
    }
  }
}

function sameAssembly(pi, pa, pb, K) {
  const A = pi.get(pa), B = pi.get(pb);
  if (!A || !B || A.char || B.char || A.solid || B.solid) return false;
  return A.parent && A.parent === B.parent && Math.abs(A.idx - B.idx) <= K;
}

export function overlapCheck(col, opts = {}) {
  const tol = opts.tol ?? 0.025, K = opts.assembly ?? 8;
  const out = { suspect: [], assembly: [], hidden: [], touch: new Map() };
  const touch = out.touch;
  const addTouch = (a, b) => { if (!touch.has(a)) touch.set(a, new Set()); touch.get(a).add(b); };
  let tested = 0;
  sweep(col.recs, 0.015, (A, B) => {
    if (A.prop === B.prop) return;
    if (A.solid && B.solid) return; // level boxes overlapping each other are invisible inside
    if (A.collider || B.collider) return; // invisible collision proxies for decor
    const d = satDepth(A.obb, B.obb);
    if (d > -0.015) { addTouch(A.prop, B.prop); addTouch(B.prop, A.prop); }
    if (d <= tol) return;
    tested++;
    const pr = pairDepth(A, B);
    const depth = pr.depth == null ? d : pr.depth;
    if (depth <= tol) return;
    const item = {
      a: A.label, b: B.label, pa: A.prop, pb: B.prop, depth: r3(depth), obb: r3(d), approx: pr.approx,
      at: vec(_a.copy(A.aabb.min).max(B.aabb.min).add(_b.copy(A.aabb.max).min(B.aabb.max)).multiplyScalar(0.5)),
      ca: vec(A.aabb.getCenter(_b)), cb: vec(B.aabb.getCenter(_c)),
      charA: col.propInfo.get(A.prop)?.char?.name, charB: col.propInfo.get(B.prop)?.char?.name,
    };
    if (pr.hiddenA || pr.hiddenB) { item.hidden = pr.hiddenA ? 'a' : 'b'; out.hidden.push(item); }
    else if (sameAssembly(col.propInfo, A.prop, B.prop, K)) out.assembly.push(item);
    else out.suspect.push(item);
  });
  // keep the deepest hit per prop pair
  for (const k of ['suspect', 'assembly', 'hidden']) {
    const best = new Map();
    for (const it of out[k]) { const key = it.pa < it.pb ? `${it.pa}|${it.pb}` : `${it.pb}|${it.pa}`; if (!best.has(key) || best.get(key).depth < it.depth) best.set(key, it); }
    out[k] = [...best.values()].sort((x, y) => y.depth - x.depth);
  }
  out.tested = tested;
  return out;
}

// --- z-fighting: parallel, same-facing, overlapping faces closer than the depth buffer can separate
const FACE = ['+x', '-x', '+y', '-y', '+z', '-z'];
function patchesOf(rec) {
  const P = [];
  const mat = rec.solid ? null : matOf(rec.mesh);
  const off = !!mat?.polygonOffset;
  const dbl = mat?.side === THREE.DoubleSide;
  // what the face looks like: identical looks can't show a fight
  const look = rec.solid ? `solid:${rec.solid.mat}:${rec.solid.color.getHex()}` : mat.map ? mat.uuid : `${mat.type}:${hex(mat.color)}:${hex(mat.emissive)}:${mat.roughness}:${mat.metalness}`;
  const base = { rec, off, dbl, look };
  if (rec.solid) {
    for (const f of rec.solid.faces || []) {
      const c = f.origin.clone().addScaledVector(f.u, f.w / 2).addScaledVector(f.v, f.h / 2);
      P.push({ ...base, n: f.n.clone(), c, u: f.u.clone(), v: f.v.clone(), hu: f.w / 2, hv: f.h / 2, face: f.name });
    }
    return P;
  }
  const o = rec.obb;
  const g = rec.mesh.geometry;
  if (rec.kind === 'sheet') {
    let k = 0; for (let i = 1; i < 3; i++) if (o.h[i] < o.h[k]) k = i;
    const nrm = g.attributes.normal ? _a.fromBufferAttribute(g.attributes.normal, 0).transformDirection(rec.m).clone() : o.ax[k].clone();
    const n = o.ax[k].clone().multiplyScalar(Math.sign(nrm.dot(o.ax[k])) || 1);
    P.push({ ...base, n, c: o.c.clone(), u: o.ax[(k + 1) % 3], v: o.ax[(k + 2) % 3], hu: o.h[(k + 1) % 3], hv: o.h[(k + 2) % 3], face: 'sheet' });
  } else if (rec.boxy) {
    for (let k = 0; k < 3; k++) for (const s of [1, -1]) {
      P.push({ ...base, dbl: false, n: o.ax[k].clone().multiplyScalar(s), c: o.c.clone().addScaledVector(o.ax[k], s * o.h[k]), u: o.ax[(k + 1) % 3], v: o.ax[(k + 2) % 3], hu: o.h[(k + 1) % 3], hv: o.h[(k + 2) % 3], face: FACE[k * 2 + (s > 0 ? 0 : 1)] });
    }
  } else if (g.type === 'CylinderGeometry' && rec.kind === 'closed') {
    const p = g.parameters, R = Math.max(p.radiusTop, p.radiusBottom);
    for (const [s, r, nm] of [[1, p.radiusTop, 'cap+'], [-1, p.radiusBottom, 'cap-']]) {
      if (r < 1e-3) continue;
      const hu = o.h[0] * (r / R) * 0.886, hv = o.h[2] * (r / R) * 0.886; // equal-area square
      P.push({ ...base, n: o.ax[1].clone().multiplyScalar(s), c: o.c.clone().addScaledVector(o.ax[1], s * o.h[1]), u: o.ax[0], v: o.ax[2], hu, hv, face: nm });
    }
  }
  return P;
}

// convex clip (Sutherland-Hodgman) of patch B's rectangle against patch A's, in A's frame
function rectOverlap(A, B) {
  _a.subVectors(B.c, A.c);
  const cu = _a.dot(A.u), cv = _a.dot(A.v);
  const uu = B.u.dot(A.u) * B.hu, uv = B.u.dot(A.v) * B.hu, vu = B.v.dot(A.u) * B.hv, vv = B.v.dot(A.v) * B.hv;
  let poly = [[cu - uu - vu, cv - uv - vv], [cu + uu - vu, cv + uv - vv], [cu + uu + vu, cv + uv + vv], [cu - uu + vu, cv - uv + vv]];
  for (const [ax, sgn, lim] of [[0, 1, A.hu], [0, -1, A.hu], [1, 1, A.hv], [1, -1, A.hv]]) {
    const inside = (p) => sgn * p[ax] <= lim;
    const next = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      const pi = inside(p), qi = inside(q);
      if (pi) next.push(p);
      if (pi !== qi) { const t = (lim - sgn * p[ax]) / (sgn * (q[ax] - p[ax])); next.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
    poly = next;
    if (poly.length < 3) return null;
  }
  let area = 0, mu = 0, mv = 0, u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], c = p[0] * q[1] - q[0] * p[1];
    area += c; mu += (p[0] + q[0]) * c; mv += (p[1] + q[1]) * c;
    u0 = Math.min(u0, p[0]); u1 = Math.max(u1, p[0]); v0 = Math.min(v0, p[1]); v1 = Math.max(v1, p[1]);
  }
  area /= 2;
  if (Math.abs(area) < 1e-9) return null;
  return { area: Math.abs(area), cu: mu / (6 * area), cv: mv / (6 * area), w: u1 - u0, h: v1 - v0 };
}

export function zfightCheck(col, views, opts = {}) {
  const near = opts.near ?? 0.08, span = opts.span ?? 25;
  const zres = (d) => (d * d) / (near * 16777216);
  // faces pressed flat against a closed box (a bottom face on the ground, a back face on a wall) are never seen
  const boxes = col.recs.filter((r) => (r.solid ? r.solid.render : r.boxy || (r.kind === 'closed' && r.mesh?.geometry.type === 'CylinderGeometry')) && !r.big);
  const buried = (q, r) => {
    if (r.solid || r.boxy) return inObb(q, r.obb, -0.002);
    // closed cylinder (local y axis): inside the height and the elliptical cross-section
    _c.subVectors(q, r.obb.c);
    const x = _c.dot(r.obb.ax[0]) / r.obb.h[0], y = _c.dot(r.obb.ax[1]), z = _c.dot(r.obb.ax[2]) / r.obb.h[2];
    return Math.abs(y) < r.obb.h[1] - 0.002 && x * x + z * z < 0.97;
  };
  const grid = new Map(), CELL = 4;
  const cellKey = (x, y, z) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)},${Math.floor(z / CELL)}`;
  for (const r of boxes) {
    const a = r.aabb;
    for (let x = Math.floor(a.min.x / CELL); x <= Math.floor(a.max.x / CELL); x++) for (let y = Math.floor(a.min.y / CELL); y <= Math.floor(a.max.y / CELL); y++) for (let z = Math.floor(a.min.z / CELL); z <= Math.floor(a.max.z / CELL); z++) {
      const k = `${x},${y},${z}`; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(r);
    }
  }
  const occluded = (p) => {
    // the face's centre and corners, nudged off the face, must all be buried in some box
    for (const [a, b] of [[0, 0], [0.8, 0.8], [-0.8, 0.8], [0.8, -0.8], [-0.8, -0.8]]) {
      _a.copy(p.c).addScaledVector(p.u, a * p.hu).addScaledVector(p.v, b * p.hv).addScaledVector(p.n, 0.012);
      const list = grid.get(cellKey(_a.x, _a.y, _a.z)) || [];
      let hit = false;
      for (const r of list) if (r !== p.rec && buried(_a, r)) { hit = true; break; }
      if (!hit) return false;
    }
    return true;
  };
  const pts = [];
  for (const r of col.recs) { if (r.big || r.collider) continue; for (const p of patchesOf(r)) if (!occluded(p)) pts.push(p); }
  // bucket by quantized plane (normal direction + offset)
  const buckets = new Map();
  for (const p of pts) {
    let nx = p.n.x, ny = p.n.y, nz = p.n.z, d = p.n.dot(p.c);
    // fold opposite directions together; the facing test happens later
    if (nx < -1e-6 || (Math.abs(nx) < 1e-6 && (ny < -1e-6 || (Math.abs(ny) < 1e-6 && nz < 0)))) { nx = -nx; ny = -ny; nz = -nz; d = -d; }
    const kn = `${Math.round(nx * 200)},${Math.round(ny * 200)},${Math.round(nz * 200)}`;
    const k = `${kn}|${Math.round(d / 0.02)}`;
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(p);
  }
  const seen = new Set();
  const out = [];
  const minView = (c) => { let b = Infinity; for (const v of views) { const d = v.distanceToSquared(c); if (d < b) b = d; } return Math.max(1, Math.sqrt(b)); };
  for (const [k, list] of buckets) {
    const [kn, kd] = k.split('|');
    const cand = [...list, ...(buckets.get(`${kn}|${+kd + 1}`) || [])];
    for (const A of list) for (const B of cand) {
      if (A === B || A.rec === B.rec) continue;
      const key = A.rec.i < B.rec.i ? `${A.rec.i}:${B.rec.i}:${A.face}:${B.face}` : `${B.rec.i}:${A.rec.i}:${B.face}:${A.face}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const dot = A.n.dot(B.n);
      if (Math.abs(dot) < 0.9995) continue;
      if (dot < 0 && !A.dbl && !B.dbl) continue; // back to back: culled, can't fight
      if (A.off !== B.off) continue; // one is pushed forward with polygon offset
      if (A.look === B.look && dot > 0) continue; // same material either way: no visible fight
      if (dot > 0 && A.n.y < -0.9 && opts.floorAt && A.c.y - opts.floorAt(A.c.x, A.c.z, A.c.y) < 0.7) continue; // undersides near the floor: the camera is never below them
      const sep = Math.abs(B.n.dot(B.c) * Math.sign(dot) - A.n.dot(A.c));
      const dist = minView(A.c);
      const thr = Math.max(opts.minSep ?? 0.0008, 3 * zres(dist + span));
      if (sep > thr) continue;
      // B's rectangle in A's 2D frame, clipped to A's rectangle: the shared area
      const ov = rectOverlap(A, B);
      if (!ov || ov.area < (opts.minArea ?? 0.005) || ov.w < 0.02 || ov.h < 0.02) continue;
      out.push({ a: A.rec.label, b: B.rec.label, pa: A.rec.prop, pb: B.rec.prop, sep: r3(sep), thr: r3(thr), view: r2(dist), area: r3(ov.area), at: vec(_b.copy(A.c).addScaledVector(A.u, ov.cu).addScaledVector(A.v, ov.cv)), n: vec(A.n), fa: A.face, fb: B.face });
    }
  }
  return out.sort((x, y) => y.area - x.area);
}

// --- floating / sunk props
export function supportCheck(col, scene, ov, opts = {}) {
  const ray = new THREE.Raycaster();
  const byProp = new Map();
  for (const r of col.recs) { if (r.big) continue; if (!byProp.has(r.prop)) byProp.set(r.prop, []); byProp.get(r.prop).push(r); }
  const targets = [];
  scene.traverse((o) => { if (o.isMesh && !isOutline(o) && shownChain(o) && !o.isInstancedMesh && matOf(o)?.visible !== false) targets.push(o); });
  const own = new Set();
  const floating = [], sunk = [];
  const solids = col.recs.filter((r) => r.solid && r.solid.render);
  const supports = new Set(opts.supports || []);
  const solidTop = (x, z, below) => { let best = -Infinity; for (const s of solids) { const S = s.solid; if (x < S.min.x || x > S.max.x || z < S.min.z || z > S.max.z) continue; const t = S.type === 'ramp' ? null : S.max.y; if (t != null && t <= below + 1e-4 && t > best) best = t; } return best; };
  for (const [prop, recs] of byProp) {
    const info = col.propInfo.get(prop);
    if (!info || info.solid || info.char || info.inst) continue;
    if (recs.every((r) => r.kind === 'sheet')) continue;
    const bb = propBox(recs);
    const size = bb.getSize(_a);
    if (size.y > (opts.maxH ?? 4) || Math.max(size.x, size.z) > 8) continue;
    own.clear();
    for (const r of recs) own.add(r.mesh);
    const live = targets.filter((t) => !own.has(t));
    const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
    const ix = size.x * 0.3, iz = size.z * 0.3;
    let top = -Infinity;
    for (const [dx, dz] of [[0, 0], [ix, iz], [-ix, iz], [ix, -iz], [-ix, -iz]]) {
      const o = new THREE.Vector3(cx + dx, bb.min.y + 0.02, cz + dz);
      ray.set(o, new THREE.Vector3(0, -1, 0));
      ray.far = 3;
      const hit = ray.intersectObjects(live, false)[0];
      let y = hit ? hit.point.y : -Infinity;
      top = Math.max(top, y);
    }
    const gap = bb.min.y - top;
    const touching = ov.touch.get(prop);
    const label = recs[0].label + (recs.length > 1 ? ` +${recs.length - 1}` : '');
    if (gap > (opts.floatTol ?? 0.012) && gap < 1.0 && !touching?.size) {
      floating.push({ prop, label, gap: r3(gap), at: vec(new THREE.Vector3(cx, bb.min.y, cz)), size: vec(size) });
    }
    // sunk: something solid passes through the bottom of a small prop
    if (size.y < 2.5) {
      ray.set(new THREE.Vector3(cx, bb.max.y - 0.001, cz), new THREE.Vector3(0, -1, 0));
      ray.far = size.y;
      const hits = ray.intersectObjects(live.filter((t) => supports.has(t)), false).filter((h) => h.point.y > bb.min.y + 0.03 && h.face && h.face.normal.y > 0.5);
      const st = solidTop(cx, cz, bb.max.y);
      const surf = Math.max(hits[0]?.point.y ?? -Infinity, st > bb.min.y + 0.03 ? st : -Infinity);
      if (surf > -Infinity && surf - bb.min.y > (opts.sinkTol ?? 0.04) && surf < bb.max.y - 0.05) sunk.push({ prop, label, sink: r3(surf - bb.min.y), at: vec(new THREE.Vector3(cx, bb.min.y, cz)), size: vec(size), surf: r3(surf) });
    }
  }
  return { floating, sunk };
}

// ------------------------------------------------------------------ characters
// part labels for a Chromeleon's meshes
export function charParts(ch) {
  const map = new Map();
  const tag = (node, name) => node && node.traverse((o) => { if (o.isMesh && !isOutline(o) && !map.has(o)) map.set(o, name); });
  // most specific first
  if (ch.weapon) tag(ch.weapon, 'weapon');
  if (ch.weapon2) tag(ch.weapon2, 'weapon');
  tag(ch.hat, 'hat');
  const cap = ch.crest?.children.find((o) => o.isMesh);
  if (cap) tag(cap, 'crestCap'); // the glossy layer over the scalp: it's the head surface
  tag(ch.crest, 'crest');
  ch.eyes?.forEach((e) => tag(e.mount, 'eye'));
  if (ch.tongue) tag(ch.tongue, 'tongue');
  if (ch.head) for (const o of ch.head.children) if (o.isMesh) tag(o, o === ch.mouth ? 'mouth' : 'head');
  tag(ch.neck, 'neck');
  ch.arms?.forEach((a) => { const s = a.side < 0 ? 'L' : 'R'; tag(a.hand, 'hand' + s); tag(a.elbow, 'forearm' + s); for (const o of a.sh.children) if (o.isMesh) tag(o, (o.geometry.type === 'SphereGeometry' ? 'shoulder' : 'upperArm') + s); });
  tag(ch.pack, 'pack');
  tag(ch.jet, 'jet');
  if (ch.spine) {
    let first = true;
    for (const o of ch.spine.children) if (o.isMesh) {
      const g = o.geometry, p = g.parameters || {};
      let n = 'clothes';
      if (first || o === ch.torso || o === ch.torsoSeated) { n = 'torso'; first = false; } else if (g.type === 'TorusGeometry') n = p.radius >= 0.15 ? 'clothes' : p.radius > 0.095 ? 'hood' : 'collar';
      tag(o, n);
    }
  }
  ch.legs?.forEach((l, i) => { const s = i === 0 ? 'L' : 'R'; tag(l.foot, 'shoe' + s); tag(l.knee, 'shin' + s); tag(l.leg, 'thigh' + s); });
  tag(ch.tail, 'tail');
  if (ch.hips) for (const o of ch.hips.children) if (o.isMesh) tag(o, 'pelvis');
  tag(ch.goo, 'dive');
  return map;
}

function charRecords(ch, root) {
  root.updateMatrixWorld(true);
  const parts = charParts(ch);
  const recs = [];
  for (const [mesh, name] of parts) {
    if (!shownChain(mesh)) continue;
    const g = mesh.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const rec = { mesh, inst: -1, prop: name, part: name, kind: geoKind(g), boxy: g.type === 'BoxGeometry' };
    rec.m = mesh.matrixWorld.clone();
    rec.obb = obbFrom(g.boundingBox, rec.m);
    rec.aabb = aabbOfObb(rec.obb);
    rec.i = recs.length;
    rec.label = name + ':' + labelOf(rec);
    recs.push(rec);
  }
  return recs;
}

// lowest point of the shoes (world y) and of the whole body
export function charFeet(ch) {
  ch.root.updateMatrixWorld(true);
  let low = Infinity;
  const lows = [];
  ch.legs.forEach((l) => {
    let lo = Infinity;
    l.foot.traverse((o) => {
      if (!o.isMesh || isOutline(o)) return;
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) { _p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); if (_p.y < lo) lo = _p.y; }
    });
    lows.push(lo);
    low = Math.min(low, lo);
  });
  return { low, lows };
}
function lowestOf(node, filter = () => true) {
  let lo = Infinity;
  node.updateMatrixWorld(true);
  node.traverse((o) => {
    if (!o.isMesh || isOutline(o) || !shownChain(o) || !filter(o)) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) { _p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); if (_p.y < lo) lo = _p.y; }
  });
  return lo;
}

// How far A's surface sticks out through the shell B (a hat), seen from the
// centre of the head: a sample is poking through when the segment from the
// centre to it crosses B. Tucked under the hat or hanging below its rim is fine.
function shellPoke(A, B, center) {
  const tris = trisOf(B);
  let depth = 0;
  for (const p of samplesOf(A)) {
    if (!inObb(p, B.obb, 0.02)) continue;
    _b.subVectors(p, center);
    const len = _b.length();
    if (len < 1e-6) continue;
    _b.divideScalar(len);
    // crossings along the segment: past a closed hat means an even count, past an open shell any count
    let tMax = -1, cnt = 0;
    for (let t = 0; t < tris.length; t += 9) {
      const ax = tris[t], ay = tris[t + 1], az = tris[t + 2];
      const e1x = tris[t + 3] - ax, e1y = tris[t + 4] - ay, e1z = tris[t + 5] - az;
      const e2x = tris[t + 6] - ax, e2y = tris[t + 7] - ay, e2z = tris[t + 8] - az;
      const hx = _b.y * e2z - _b.z * e2y, hy = _b.z * e2x - _b.x * e2z, hz = _b.x * e2y - _b.y * e2x;
      const det = e1x * hx + e1y * hy + e1z * hz;
      if (det > -1e-12 && det < 1e-12) continue;
      const f = 1 / det, sx = center.x - ax, sy = center.y - ay, sz = center.z - az;
      const u = f * (sx * hx + sy * hy + sz * hz);
      if (u < 0 || u > 1) continue;
      const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
      const v = f * (_b.x * qx + _b.y * qy + _b.z * qz);
      if (v < 0 || u + v > 1) continue;
      const tt = f * (e2x * qx + e2y * qy + e2z * qz);
      if (tt > 1e-5 && tt < len) { cnt++; if (tt > tMax) tMax = tt; }
    }
    if (cnt && (B.kind !== "closed" || cnt % 2 === 0)) depth = Math.max(depth, len - tMax);
  }
  return depth;
}

// Part-vs-part clipping inside one character. allow: {"a|b": maxDepth}
// shell: part pairs measured as "sticking out through a hat" from the head centre
export function charClip(ch, allow = {}, tol = 0.01, shell = ['crest|hat', 'crestCap|hat']) {
  const recs = charRecords(ch, ch.root);
  const hits = new Map();
  const center = ch.head ? ch.head.getWorldPosition(new THREE.Vector3()) : null;
  for (let i = 0; i < recs.length; i++) for (let j = i + 1; j < recs.length; j++) {
    const A = recs[i], B = recs[j];
    if (A.part === B.part) continue;
    if (!A.aabb.intersectsBox(B.aabb)) continue;
    const pa = A.part.replace(/[LR]$/, ''), pb = B.part.replace(/[LR]$/, '');
    const key = pa < pb ? `${pa}|${pb}` : `${pb}|${pa}`;
    const lim = allow[key] ?? allow[`${A.part}|${B.part}`] ?? allow[`${B.part}|${A.part}`];
    if (lim === Infinity) continue;
    if (satDepth(A.obb, B.obb) <= tol) continue;
    if (center && shell.includes(key)) {
      const [S, H] = A.part === 'hat' ? [B, A] : [A, B];
      const d = shellPoke(S, H, center);
      if (d <= Math.max(tol, lim ?? 0)) continue;
      const k2 = `${S.part}|hat`;
      if (!hits.has(k2) || hits.get(k2).depth < d) hits.set(k2, { pair: k2, depth: r3(d), a: S.label, b: H.label, poke: true });
      continue;
    }
    const pr = pairDepth(A, B);
    if (pr.depth == null) continue;
    if (pr.hiddenA || pr.hiddenB) continue; // fully tucked inside: invisible
    const d = pr.depth;
    if (d <= Math.max(tol, lim ?? 0)) continue;
    const k2 = A.part < B.part ? `${A.part}|${B.part}` : `${B.part}|${A.part}`;
    if (!hits.has(k2) || hits.get(k2).depth < d) hits.set(k2, { pair: k2, depth: r3(d), a: A.label, b: B.label });
  }
  return [...hits.values()];
}

// how deep a mesh reaches into a body box (and the box's samples into the mesh)
function bodyDepth(body, r) {
  const B = { obb: body, aabb: aabbOfObb(body), kind: 'closed', boxy: true, solid: null };
  const pr = pairDepth(B, r);
  return pr.depth == null ? satDepth(body, r.obb) : pr.depth;
}

// ------------------------------------------------------------------ characters in a scene
export function charCheck(chars, col, scene, opts = {}) {
  const out = { solids: [], props: [], each: [], spawn: [], feet: [], seat: [] };
  const R = opts.radius ?? 0.26;
  const ray = new THREE.Raycaster();
  const charMeshes = new Set();
  for (const c of chars) c.model.root.traverse((o) => { if (o.isMesh) charMeshes.add(o); });
  const targets = [];
  scene.traverse((o) => { if (o.isMesh && !isOutline(o) && shownChain(o) && !o.isInstancedMesh && !charMeshes.has(o) && matOf(o)?.visible !== false && !(matOf(o)?.transparent && matOf(o).opacity < 0.3)) targets.push(o); });
  const groundUnder = (x, y, z) => {
    ray.set(new THREE.Vector3(x, y, z), new THREE.Vector3(0, -1, 0)); ray.far = 4;
    const h = ray.intersectObjects(targets, false).find((hh) => hh.face && hh.face.normal.clone().transformDirection(hh.object.matrixWorld).y > 0.3);
    let gy = h ? h.point.y : -Infinity;
    for (const r of col.recs) {
      const S = r.solid;
      if (!S || !S.collide || S.type === 'ramp') continue;
      if (x >= S.min.x && x <= S.max.x && z >= S.min.z && z <= S.max.z && S.max.y <= y + 1e-4) gy = Math.max(gy, S.max.y);
    }
    return gy;
  };
  for (const c of chars) {
    const p = c.model.root.position;
    const y0 = p.y + (c.sit ? 0.55 : 0.18), y1 = p.y + 1.3;
    // vs level colliders
    for (const r of col.recs) {
      const S = r.solid;
      if (!S || !S.collide) continue;
      if (S.max.y <= y0 || S.min.y >= y1) continue;
      const dx = Math.max(S.min.x - p.x, 0, p.x - S.max.x), dz = Math.max(S.min.z - p.z, 0, p.z - S.max.z);
      const d = R - Math.hypot(dx, dz);
      if (d > 0.04) out.solids.push({ who: c.name, solid: r.label, depth: r3(d), at: vec(p) });
    }
    // vs props: a vertical box for the body
    const body = { c: new THREE.Vector3(p.x, (y0 + y1) / 2, p.z), ax: [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)], h: [R * 0.85, (y1 - y0) / 2, R * 0.85] };
    const bb = aabbOfObb(body);
    const seen = new Map();
    for (const r of col.recs) {
      if (r.solid || r.big || !r.aabb.intersectsBox(bb)) continue;
      const info = col.propInfo.get(r.prop);
      if (info?.char) continue;
      let d = satDepth(body, r.obb);
      if (d > 0.05 && !r.boxy) d = Math.min(d, bodyDepth(body, r));
      if (d > 0.05 && (!seen.has(r.prop) || seen.get(r.prop).depth < d)) seen.set(r.prop, { who: c.name, prop: r.prop, what: r.label, depth: r3(d), at: vec(p) });
    }
    out.props.push(...seen.values());
    // vs spawn points
    for (const s of opts.spawns || []) if (Math.hypot(s.x - p.x, s.z - p.z) < 1.0 && Math.abs(s.y - p.y) < 1) out.spawn.push({ who: c.name, d: r2(Math.hypot(s.x - p.x, s.z - p.z)), at: vec(p), spawn: vec(s) });
    // feet / seat contact
    if (!c.swim && c.model.kid?.visible !== false) {
      const { lows } = charFeet(c.model);
      if (c.sit) {
        const pel = lowestOf(c.model.hips, (o) => o.parent === c.model.hips);
        const hp = new THREE.Vector3(); c.model.hips.getWorldPosition(hp);
        const seat = groundUnder(hp.x, hp.y, hp.z);
        out.seat.push({ who: c.name, gap: r3(pel - seat), at: vec(hp) });
      } else {
        c.model.legs.forEach((l, i) => {
          const fp = new THREE.Vector3(); l.foot.getWorldPosition(fp);
          const gy = groundUnder(fp.x, fp.y + 0.4, fp.z);
          out.feet.push({ who: c.name, foot: i ? 'R' : 'L', gap: r3(lows[i] - gy), at: vec(fp) });
        });
      }
    }
  }
  for (let i = 0; i < chars.length; i++) for (let j = i + 1; j < chars.length; j++) {
    const a = chars[i].model.root.position, b = chars[j].model.root.position;
    const d = Math.hypot(a.x - b.x, a.z - b.z);
    if (d < 2 * R + 0.05 && Math.abs(a.y - b.y) < 1.2) out.each.push({ a: chars[i].name, b: chars[j].name, d: r2(d), at: vec(a) });
  }
  return out;
}

// ------------------------------------------------------------------ viewpoints for z-fight distance
export function walkViews(level, bounds, step = 3, eye = 1.4) {
  const v = [];
  for (let x = bounds.minX; x <= bounds.maxX; x += step) for (let z = bounds.minZ; z <= bounds.maxZ; z += step) {
    const h = level.heightAt(x, z);
    if (h && Number.isFinite(h.y) && h.y > -50) v.push(new THREE.Vector3(x, h.y + eye, z));
  }
  return v;
}

// ------------------------------------------------------------------ camera helper for close-ups
export function frameCamera(cam, target, size, dir) {
  const d = Math.max(1.6, size * 1.8);
  const D = dir ? new THREE.Vector3(...dir).normalize() : new THREE.Vector3(0.6, 0.45, 0.65).normalize();
  cam.position.set(target[0], target[1], target[2]).addScaledVector(D, d);
  cam.lookAt(target[0], target[1], target[2]);
  cam.updateMatrixWorld(true);
}

export { satDepth, obbFrom, aabbOfObb, pairDepth, charRecords, lowestOf };

// ------------------------------------------------------------------ per-scene setup + full report
const strip = (o) => JSON.parse(JSON.stringify(o, (k, v) => (v && v.isVector3 ? vec(v) : v)));

async function sceneSetup(name, mode) {
  const S = { chars: [], spawns: [], views: [], skip: [], containers: [] };
  const npcChar = (n, extra = {}) => {
    n.model.root.visible = true;
    n.model.root.position.copy(n.pos);
    n.model.root.rotation.y = n.yaw;
    n.model.setLOD?.(0);
    return { name: n.name, model: n.model, sit: n.emote === 'sit' || n.model.emote === 'sit', swim: !!n.swim, npc: n, ...extra };
  };
  if (mode.player) S.skip.push(mode.player.model.root);
  if (mode.fx) S.skip.push(mode.fx.drops, mode.fx.rings, mode.fx.flash); // particles
  if (name === 'plaza') {
    const { PLAZA_SPOTS, ROOMS } = await import('/chroma/src/world/plaza.js');
    S.level = mode.pz.level; S.bounds = mode.pz.bounds; S.region = [-60, 60, -60, 60];
    for (const n of mode.npcs) S.chars.push(npcChar(n));
    const sp = (v, dx = 0, dz = 0) => v.clone().add(new THREE.Vector3(dx, 0, dz));
    S.spawns.push(sp(PLAZA_SPOTS.spawn), sp(PLAZA_SPOTS.tower, 0, 3.4), sp(PLAZA_SPOTS.manhole, 2.4), sp(PLAZA_SPOTS.home, -2.6));
    for (const r of Object.values(ROOMS)) S.spawns.push(r.entry.clone());
    S.views = walkViews(S.level, S.bounds);
    for (const r of Object.values(ROOMS)) for (let x = r.cx - r.w / 2 + 1; x < r.cx + r.w / 2; x += 2) for (let z = r.cz - r.d / 2 + 1; z < r.cz + r.d / 2; z += 2) S.views.push(new THREE.Vector3(x, -60 + 1.4, z));
  } else if (name === 'tower') {
    const { floorY, TOWER_FLOORS, HALF } = await import('/chroma/src/world/tower.js');
    S.level = mode.tw.level; S.bounds = mode.tw.bounds; S.region = [-20, 20, -20, 20];
    for (const n of mode.npcs) S.chars.push(npcChar(n, { floor: n.floor }));
    S.spawns.push(new THREE.Vector3(0, 0, 11.6), new THREE.Vector3(0, 0, 4));
    for (let f = 1; f < TOWER_FLOORS.length; f++) S.spawns.push(new THREE.Vector3(0, floorY(f), 7.4));
    for (let f = 0; f < TOWER_FLOORS.length; f++) for (let x = -HALF + 1; x < HALF; x += 2.5) for (let z = -HALF + 1; z < HALF; z += 2.5) S.views.push(new THREE.Vector3(x, floorY(f) + 1.4, z));
  } else if (name === 'house') {
    S.level = mode.level; S.bounds = { minX: -8, maxX: 8, minZ: -6, maxZ: 6 }; S.region = [-12, 12, -10, 10];
    S.supports = [mode.scene.getObjectByName('floor')].filter(Boolean);
    S.spawns.push(mode.player.spawnPoint.clone());
    S.containers.push(mode.furnRoot);
    for (let x = -7.5; x < 8; x += 1.5) for (let z = -5.5; z < 6; z += 1.5) S.views.push(new THREE.Vector3(x, 1.4, z));
  } else {
    S.level = mode.course.level; S.bounds = mode.course.level.bounds;
    { const b = S.bounds; S.region = [b.minX - 4, b.maxX + 4, b.minZ - 4, b.maxZ + 4]; }
    if (mode.veil) { mode.veil.setLOD?.(0); S.chars.push({ name: 'Veil', model: mode.veil, sit: false }); }
    for (const n of mode.npcs || []) if (n.model) { n.model.setLOD?.(0); S.chars.push({ name: n.name, model: n.model, sit: false }); }
    S.spawns.push(mode.player.spawnPoint.clone());
    S.views = walkViews(S.level, S.bounds);
    if (mode.course.decor) S.containers.push(mode.course.decor);
  }
  return S;
}

// Simulate the plaza wanderers for a while and list the props they walk through.
function wanderCheck(mode, col, secs = 90) {
  const props = col.recs.filter((r) => !r.solid && !r.big && !col.propInfo.get(r.prop)?.char && r.aabb.max.y > 0.25 && r.aabb.min.y < 1.3 && r.aabb.min.y > -5);
  const hits = new Map();
  const R = 0.22;
  for (const n of mode.npcs) {
    if (n.mode !== 'wander' || n.swim) continue;
    for (let t = 0; t < secs; t += 0.1) {
      n.update(0.1, mode.player);
      const p = n.pos;
      const body = { c: new THREE.Vector3(p.x, p.y + 0.75, p.z), ax: [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)], h: [R, 0.55, R] };
      for (const r of props) {
        if (r.aabb.max.x < p.x - R || r.aabb.min.x > p.x + R || r.aabb.max.z < p.z - R || r.aabb.min.z > p.z + R) continue;
        if (r.aabb.max.y < p.y + 0.25 || r.aabb.min.y > p.y + 1.3) continue;
        let d = satDepth(body, r.obb);
        if (d >= 0.06 && !r.boxy) d = Math.min(d, bodyDepth(body, r));
        if (d < 0.06) continue;
        const k = r.prop;
        const h = hits.get(k) || { prop: k, what: r.label, n: 0, who: new Set(), at: vec(r.aabb.getCenter(new THREE.Vector3())) };
        h.n++; h.who.add(n.name);
        hits.set(k, h);
      }
    }
  }
  return [...hits.values()].map((h) => ({ ...h, who: [...h.who] })).sort((a, b) => b.n - a.n);
}

// Sit the player on every seat in the house and measure the contact.
function seatCheck(mode) {
  const out = [];
  const p = mode.player;
  for (const inst of mode.inst.values()) {
    const def = inst.def;
    if (def.use !== 'sit' && def.use !== 'sleep') continue;
    mode.sitOn(inst);
    for (let i = 0; i < 40; i++) p.model.update(1 / 30, { speed: 0, grounded: true, vy: 0, pitch: 0, weapon: null });
    p.model.root.position.copy(p.pos); p.model.root.rotation.y = p.yaw;
    p.model.root.updateMatrixWorld(true);
    const pel = lowestOf(p.model.hips, (o) => o.parent === p.model.hips);
    const hp = new THREE.Vector3(); p.model.hips.getWorldPosition(hp);
    const ray = new THREE.Raycaster(new THREE.Vector3(hp.x, hp.y + 0.05, hp.z), new THREE.Vector3(0, -1, 0), 0, 3);
    const hit = ray.intersectObject(inst.group, true).find((h) => !isOutline(h.object));
    const seatY = hit ? hit.point.y : NaN;
    const { lows } = charFeet(p.model);
    out.push({ item: def.name, use: def.use, seatGap: r3(pel - seatY), feet: lows.map(r3), at: vec(hp) });
    mode.standUp();
  }
  return out;
}

export async function analyze(name, opts = {}) {
  const app = window.__chroma, mode = app.mode;
  app.loadingNow = true; // freeze the game loop while we measure
  const scene = mode.scene;
  const S = await sceneSetup(name, mode);
  for (const c of S.chars) {
    // settle every character into its pose at full detail
    const m = c.model;
    m.setLOD?.(0);
    if (c.npc && c.npc.mode !== 'chat' && c.npc.mode !== 'wander') m.emote = c.npc.emote ?? m.emote;
    for (let i = 0; i < 40; i++) m.update(1 / 30, { speed: 0, grounded: true, vy: 0, pitch: 0, aiming: false, firing: false, weapon: m.weaponId, wtype: m.weaponType, goo: !!c.swim, submerged: !!c.swim, chroma: 0.12 });
  }
  scene.updateMatrixWorld(true);
  const t0 = performance.now();
  const col = collect(scene, { level: S.level, characters: S.chars, skip: S.skip, containers: S.containers, region: S.region });
  const ov = overlapCheck(col, opts);
  const ground = col.recs.filter((r) => r.solid && r.solid.collide && r.solid.type !== 'ramp');
  const floorAt = (x, z, y) => {
    let b = name === 'house' ? 0 : -Infinity;
    for (const { solid: s } of ground) if (x >= s.min.x && x <= s.max.x && z >= s.min.z && z <= s.max.z && s.max.y <= y + 0.01 && s.max.y > b) b = s.max.y;
    return b;
  };
  const zf = zfightCheck(col, S.views, { ...opts, near: mode.camera?.near, span: name === 'house' ? 12 : 25, floorAt });
  const sup = supportCheck(col, scene, ov, { ...opts, supports: [...(S.level?.meshes || []), ...(S.supports || [])] });
  const cc = charCheck(S.chars, col, scene, { spawns: S.spawns });
  const rep = {
    scene: name, recs: col.recs.length, props: col.propInfo.size, ms: Math.round(performance.now() - t0),
    overlap: { suspect: ov.suspect, assembly: ov.assembly, hidden: ov.hidden.length },
    zfight: zf, floating: sup.floating, sunk: sup.sunk, chars: cc,
  };
  if (name === 'house') rep.seats = seatCheck(mode);
  if (name === 'plaza' && opts.wander !== false) rep.wander = wanderCheck(mode, col, opts.wanderSecs || 90);
  window.__overlapCol = col;
  return strip(rep);
}

// Render a close-up of a world point with the mode's own scene (HUD hidden by the harness).
export function shoot(at, size = 1, dir = null) {
  const app = window.__chroma, mode = app.mode;
  app.loadingNow = true;
  const cam = window.__overlapCam || (window.__overlapCam = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.03, 900));
  cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
  frameCamera(cam, at, size, dir);
  mode.env?.follow?.(new THREE.Vector3(at[0], at[1], at[2]));
  mode.scene.updateMatrixWorld(true);
  app.post.render(mode.scene, cam, 0.016);
}
