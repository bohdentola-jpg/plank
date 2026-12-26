// Mesh kit: beveled boxes, turned parts, extrusions and tubes accumulated
// into per-material buckets. Used for guns, props, vehicles and gear.
import * as THREE from 'three';
import { MATS } from '../gfx/texgen.js';

const V = () => new THREE.Vector3();
const _v = V(), _n = V(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _nm = new THREE.Matrix3();
const boxCache = new Map();

// Chamfered box; chamfer faces are tinted brighter to read as worn edges.
function bevelBox(w, h, d, b, wear) {
  const key = [w, h, d, b, wear].map((v) => v.toFixed(4)).join();
  if (boxCache.has(key)) return boxCache.get(key);
  const x = w / 2, y = h / 2, z = d / 2; b = Math.min(b, x * .95, y * .95, z * .95);
  const pos = [], nor = [], col = [];
  const face = (pts, n, c) => { for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) { pos.push(...p); nor.push(...n); col.push(c, c, c); } };
  const s2 = Math.SQRT1_2, s3 = 1 / Math.sqrt(3);
  for (const s of [1, -1]) {
    const o = (a) => (s > 0 ? a : a.reverse());
    face(o([[s * x, -y + b, z - b], [s * x, -y + b, -z + b], [s * x, y - b, -z + b], [s * x, y - b, z - b]]), [s, 0, 0], 1);
    face(o([[-x + b, s * y, z - b], [x - b, s * y, z - b], [x - b, s * y, -z + b], [-x + b, s * y, -z + b]]), [0, s, 0], 1);
    face(o([[-x + b, -y + b, s * z], [x - b, -y + b, s * z], [x - b, y - b, s * z], [-x + b, y - b, s * z]]), [0, 0, s], 1);
  }
  if (b > 0) {
    const quad = (a, B, c, e, n) => { // fix winding from the normal
      const u = [B[0] - a[0], B[1] - a[1], B[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      face(cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] > 0 ? [a, B, c, e] : [e, c, B, a], n, wear);
    };
    for (const i of [1, -1]) for (const j of [1, -1]) {
      quad([i * x, j * (y - b), z - b], [i * x, j * (y - b), -z + b], [i * (x - b), j * y, -z + b], [i * (x - b), j * y, z - b], [i * s2, j * s2, 0]);
      quad([i * x, y - b, j * (z - b)], [i * x, -y + b, j * (z - b)], [i * (x - b), -y + b, j * z], [i * (x - b), y - b, j * z], [i * s2, 0, j * s2]);
      quad([x - b, i * y, j * (z - b)], [-x + b, i * y, j * (z - b)], [-x + b, i * (y - b), j * z], [x - b, i * (y - b), j * z], [0, i * s2, j * s2]);
      for (const k of [1, -1]) {
        const A = [i * x, j * (y - b), k * (z - b)], B = [i * (x - b), j * y, k * (z - b)], C = [i * (x - b), j * (y - b), k * z];
        face(i * j * k > 0 ? [A, B, C] : [A, C, B], [i * s3, j * s3, k * s3], wear);
      }
    }
  }
  const r = { pos, nor, col };
  if (boxCache.size < 4000) boxCache.set(key, r);
  return r;
}

export class Kit {
  get Plane() { return THREE.PlaneGeometry; }
  constructor() { this.b = new Map(); this.m = new THREE.Matrix4(); this.stack = []; this.wear = 1.55; this.scaleUV = 1; }
  at(x, y, z, rx = 0, ry = 0, rz = 0, s = 1) {
    this.stack.push(this.m.clone());
    const sv = Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s);
    this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), sv));
    return this;
  }
  end() { this.m = this.stack.pop(); return this; }
  bucket(mat) { let k = this.b.get(mat); if (!k) this.b.set(mat, k = { pos: [], nor: [], uv: [], col: [] }); return k; }

  raw(mat, pos, nor, col, tint, local, uvs, idx) {
    const k = this.bucket(mat), M = local ? _m.multiplyMatrices(this.m, local) : this.m; _nm.getNormalMatrix(M);
    const tile = (MATS[mat]?.tile || 1) * this.scaleUV, c = tint === undefined ? null : typeof tint === 'number' ? new THREE.Color(tint) : tint;
    const flip = M.determinant() < 0;
    const n = idx ? idx.length : pos.length / 3;
    for (let q = 0; q < n; q++) {
      let i = q; if (flip) { const r = q % 3; i = r === 1 ? q + 1 : r === 2 ? q - 1 : q; }
      const a = (idx ? idx[i] : i) * 3;
      _v.set(pos[a], pos[a + 1], pos[a + 2]); _n.set(nor[a], nor[a + 1], nor[a + 2]);
      if (uvs) { const u = a / 3 * 2; k.uv.push(uvs[u], uvs[u + 1]); }
      else { // box projection in part space keeps textures aligned to the part
        const f = q - (q % 3), g = (idx ? idx[f] : f) * 3; const ax = Math.abs(nor[g]), ay = Math.abs(nor[g + 1]), az = Math.abs(nor[g + 2]);
        if (ax >= ay && ax >= az) k.uv.push(_v.z / tile, _v.y / tile); else if (ay >= az) k.uv.push(_v.z / tile, _v.x / tile); else k.uv.push(_v.x / tile, _v.y / tile);
      }
      _v.applyMatrix4(M); _n.applyMatrix3(_nm).normalize();
      k.pos.push(_v.x, _v.y, _v.z); k.nor.push(_n.x, _n.y, _n.z);
      const w = col ? col[a] : 1; if (c) k.col.push(c.r * w, c.g * w, c.b * w); else k.col.push(w, w, w);
    }
    return this;
  }
  geo(mat, g, o = {}) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const l = o.x !== undefined || o.rx || o.ry || o.rz ? new THREE.Matrix4().compose(new THREE.Vector3(o.x || 0, o.y || 0, o.z || 0), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0)).clone(), new THREE.Vector3(1, 1, 1)) : null;
    return this.raw(mat, g.attributes.position.array, g.attributes.normal.array, null, o.t, l, o.uv ? g.attributes.uv.array : null, g.index?.array);
  }
  // centred box
  box(mat, x, y, z, w, h, d, o = {}) {
    const mn = Math.min(w, h, d), b = this.minB && mn < this.minB ? 0 : o.b ?? mn * 0.12, r = bevelBox(w, h, d, b, o.wear ?? this.wear);
    const l = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0)).clone(), new THREE.Vector3(1, 1, 1));
    return this.raw(mat, r.pos, r.nor, r.col, o.t, l);
  }
  cyl(mat, x, y, z, r, len, o = {}) {
    const g = new THREE.CylinderGeometry(o.r2 ?? r, r, len, o.seg || 14, 1, !!o.open);
    return this.geo(mat, g, { x, y, z, t: o.t, rx: (o.ax === 'z' ? -Math.PI / 2 : 0) + (o.rx || 0), rz: (o.ax === 'x' ? -Math.PI / 2 : 0) + (o.rz || 0), ry: o.ry || 0 });
  }
  sph(mat, x, y, z, r, o = {}) { const g = new THREE.SphereGeometry(r, o.seg || 14, o.seg2 || 10, 0, Math.PI * 2, 0, o.cut || Math.PI); if (o.s) g.scale(...o.s); return this.geo(mat, g, { x, y, z, t: o.t, rx: o.rx, ry: o.ry, rz: o.rz }); }
  tor(mat, x, y, z, R, r, o = {}) { return this.geo(mat, new THREE.TorusGeometry(R, r, o.s1 || 8, o.seg || 20, o.arc || Math.PI * 2), { x, y, z, t: o.t, rx: o.rx, ry: o.ry, rz: o.rz }); }
  // profile [[radius, along], ...] turned round an axis (default z)
  lathe(mat, x, y, z, pts, o = {}) {
    const g = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), o.seg || 18).toNonIndexed(); g.computeVertexNormals();
    return this.geo(mat, g, { x, y, z, t: o.t, rx: o.ax === 'y' ? 0 : Math.PI / 2, ry: o.ry || 0, rz: o.ax === 'x' ? Math.PI / 2 : 0 });
  }
  // side profile in (z, y) pushed along x: the natural way to cut a receiver
  side(mat, pts, width, o = {}) {
    const s = new THREE.Shape(); pts.forEach((p, i) => (i ? (p.length === 4 ? s.quadraticCurveTo(p[2], p[3], p[0], p[1]) : s.lineTo(p[0], p[1])) : s.moveTo(p[0], p[1])));
    for (const h of o.holes || []) { const H = new THREE.Path(); h.forEach((p, i) => (i ? (p.length === 4 ? H.quadraticCurveTo(p[2], p[3], p[0], p[1]) : H.lineTo(p[0], p[1])) : H.moveTo(p[0], p[1]))); s.holes.push(H); }
    const b = o.b ?? Math.min(0.003, width * .15);
    const g = new THREE.ExtrudeGeometry(s, { depth: width - b * 2, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: o.bs || 1, curveSegments: o.cs || 6 });
    g.translate(0, 0, -width / 2 + b);
    const nor = g.attributes.normal.array, col = new Float32Array(nor.length); const w = o.wear ?? this.wear;
    for (let i = 0; i < nor.length; i += 3) { const nz = Math.abs(nor[i + 2]); col[i] = nz > .2 && nz < .95 ? w : 1; }
    // shape x -> world z, shape y -> y, depth -> x
    const l = new THREE.Matrix4().set(0, 0, -1, o.x || 0, 0, 1, 0, o.y || 0, 1, 0, 0, o.z || 0, 0, 0, 0, 1);
    return this.raw(mat, g.attributes.position.array, nor, col, o.t, l, null, g.index?.array);
  }
  tube(mat, pts, r, o = {}) {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), !!o.closed, 'catmullrom', o.ten ?? 0.5);
    return this.geo(mat, new THREE.TubeGeometry(c, o.n || pts.length * 5, r, o.seg || 7, !!o.closed), { t: o.t });
  }
  // solid between two quads given counter-clockwise from above: [x,y,z] x4 each
  hex(mat, a, c, o = {}) {
    const pos = [], q = (p, r, s, t) => { for (const v of [p, r, s, p, s, t]) pos.push(...v); };
    q(c[0], c[1], c[2], c[3]); q(a[3], a[2], a[1], a[0]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; q(a[i], a[j], c[j], c[i]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return this.geo(mat, g, o);
  }
  // tapered block: base w0 x d0 at y, top w1 x d1 at y+h, top shifted by (sx, sz)
  taper(mat, x, y, z, w0, d0, w1, d1, h, o = {}) {
    const f = (w, d, yy, ox, oz) => [[x - w / 2 + ox, yy, z + d / 2 + oz], [x + w / 2 + ox, yy, z + d / 2 + oz], [x + w / 2 + ox, yy, z - d / 2 + oz], [x - w / 2 + ox, yy, z - d / 2 + oz]];
    return this.hex(mat, f(w0, d0, y, 0, 0), f(w1, d1, y + h, o.sx || 0, o.sz || 0), { t: o.t });
  }
  quad(mat, x, y, z, w, h, ry, uv, o = {}) { // textured plane with explicit uv rect [u0,v0,u1,v1]
    const g = new THREE.PlaneGeometry(w, h), a = g.attributes.uv.array; for (let i = 0; i < 8; i += 2) { a[i] = uv[0] + a[i] * (uv[2] - uv[0]); a[i + 1] = uv[1] + a[i + 1] * (uv[3] - uv[1]); }
    return this.geo(mat, g, { x, y, z, ry, rx: o.rx, rz: o.rz, uv: true, t: o.t });
  }
  // Picatinny rail along z, top at y
  rail(mat, x, y, z0, z1, o = {}) {
    const L = Math.abs(z1 - z0), mid = (z0 + z1) / 2;
    this.at(x, y, mid, 0, 0, o.rz || 0);
    this.box(mat, 0, -.004, 0, .0155, .006, L, { b: .0008, t: o.t });
    const n = Math.floor(L / .0100);
    for (let i = 0; i < n; i++) this.box(mat, 0, .0012, -L / 2 + .005 + i * .0100, .021, .0050, .0054, { b: .0011, t: o.t });
    return this.end();
  }
  screw(mat, x, y, z, r, side = 1) { this.cyl(mat, x, y, z, r, .003, { ax: 'x', seg: 10 }); return this.box('gunmetal', x + side * .0014, y, z, .0012, r * .35, r * 1.3, { b: 0, t: 0x050505 }); }

  geometry(mat) {
    const k = this.b.get(mat), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(k.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(k.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(k.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(k.col, 3));
    return g;
  }
  build(matFn, o = {}) {
    const G = new THREE.Group();
    for (const mat of this.b.keys()) { const m = new THREE.Mesh(this.geometry(mat), matFn(mat)); m.castShadow = !!o.cast; m.receiveShadow = !!o.recv; m.name = mat; G.add(m); }
    return G;
  }
}
