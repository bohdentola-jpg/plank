// World builder: tessellated boxes, walls with openings, kit parts, glass and
// lamps go in; chunked meshes with baked light + sky visibility come out.
import { pack, bakeAll } from './bake.js';
import * as THREE from 'three';
import { Kit } from '../models/kit.js';
import { MATS } from '../gfx/texgen.js';
import { worldMat, surfOf } from '../gfx/materials.js';
import { Phys, Nav } from '../phys.js';
import { rng, clamp, breathe } from '../util.js';

export const F = { px: 1, nx: 2, py: 4, ny: 8, pz: 16, nz: 32 };
const CH = 60;
// growable float buffer (plain arrays run out of memory on the dense maps)
class Grow {
  constructor() { this.a = new Float32Array(3072); this.n = 0; }
  need(k) { if (this.n + k > this.a.length) { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; } }
  p1(x) { this.need(1); this.a[this.n++] = x; }
  p2(x, y) { this.need(2); this.a[this.n++] = x; this.a[this.n++] = y; }
  p3(x, y, z) { this.need(3); this.a[this.n++] = x; this.a[this.n++] = y; this.a[this.n++] = z; }
  done() { const r = this.a.slice(0, this.n); this.a = null; return r; }
}
const _c = new THREE.Color();

export class World {
  constructor(scene, seed = 1) {
    this.scene = scene; this.group = new THREE.Group(); scene.add(this.group);
    this.phys = new Phys(); this.r = rng(seed); this.batches = new Map(); this.lamps = []; this.panes = [];
    this.T = { x: 0, y: 0, z: 0, r: 0, c: 1, s: 0 }; this.inside = 0; this.tick = []; this.props = [];
    this.pts = {}; this.anim = []; this.fires = [];
    this.bounds = { x0: -160, z0: -160, x1: 160, z1: 160 };
  }

  // ------------------------------------------------------------- transforms
  at(x, y, z, r, fn) {
    const o = this.T, c = Math.cos(o.r + r), s = Math.sin(o.r + r);
    this.T = { x: o.x + x * o.c + z * o.s, y: o.y + y, z: o.z - x * o.s + z * o.c, r: o.r + r, c, s };
    fn(this); this.T = o; return this;
  }
  w(x, y, z) { const t = this.T; return { x: t.x + x * t.c + z * t.s, y: t.y + y, z: t.z - x * t.s + z * t.c }; }
  mark(name, x, y, z, extra) { const p = this.w(x, y, z); Object.assign(p, extra); (this.pts[name] ||= []).push(p); return p; }

  batch(mat, x, z, fine) { // fine = furniture: small chunks, hidden at a distance
    const C = fine ? 18 : CH, key = (fine ? '#' : '') + mat + '|' + Math.floor(x / C) + '|' + Math.floor(z / C);
    let b = this.batches.get(key);
    if (!b) this.batches.set(key, b = { mat, pos: new Grow(), nor: new Grow(), uv: new Grow(), col: new Grow(), sky: new Grow(), bk: new Grow(), mix: null, fine, cx: (Math.floor(x / C) + .5) * C, cz: (Math.floor(z / C) + .5) * C });
    return b;
  }

  // Box with base at y. o: c tint, skip face mask, in interior, nc no collider,
  // rot extra yaw, seg tessellation, fuv corner-anchored uv (facades)
  box(mat, x, y, z, w, h, d, o = {}) {
    if (w <= 0 || h <= 0 || d <= 0) return null;
    const t = this.T, rot = t.r + (o.rot || 0), p = this.w(x, y, z), c = Math.cos(rot), s = Math.sin(rot);
    if (mat) {
      const b = this.batch(mat, p.x, p.z), tile = MATS[mat.startsWith('blend:') ? mat.slice(6).split('+')[0] : mat]?.tile || worldMat(mat).userData.tile || 2;
      _c.set(o.c ?? 0xffffff); const cr = _c.r, cg = _c.g, cb = _c.b;
      const inn = o.in ?? this.inside, seg = o.seg || (inn ? 2.4 : 5), skip = o.skip || 0;
      const X = w / 2, Z = d / 2;
      const u0 = o.fuv ? 0 : x, v0 = o.fuv ? 0 : y, z0 = o.fuv ? 0 : z;
      const face = (ax, ay, az, ux, uy, uz, vx, vy, vz, nx, ny, nz, L, H, uo, vo) => {
        const nu = Math.min(40, Math.max(1, Math.ceil(L / seg))), nv = Math.min(40, Math.max(1, Math.ceil(H / seg)));
        const wnx = nx * c + nz * s, wnz = -nx * s + nz * c;
        const P = (i, j) => {
          const a = i / nu, e = j / nv, lx = ax + ux * L * a + vx * H * e, ly = ay + uy * L * a + vy * H * e, lz = az + uz * L * a + vz * H * e;
          const wx = p.x + lx * c + lz * s, wy = p.y + ly, wz = p.z - lx * s + lz * c;
          b.pos.p3(wx, wy, wz); b.nor.p3(wnx, ny, wnz); b.uv.p2((uo + a * L) / tile, (vo + e * H) / tile); b.col.p3(cr, cg, cb); b.sky.p1(inn);
          const ia = clamp(a, .25 / L, 1 - .25 / L), ie = clamp(e, .25 / H, 1 - .25 / H);
          const mx = ax + ux * L * ia + vx * H * ie + nx * .06, my = ay + uy * L * ia + vy * H * ie + ny * .06, mz = az + uz * L * ia + vz * H * ie + nz * .06;
          b.bk.p3(p.x + mx * c + mz * s, p.y + my, p.z - mx * s + mz * c);
        };
        for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { P(i, j); P(i + 1, j); P(i + 1, j + 1); P(i, j); P(i + 1, j + 1); P(i, j + 1); }
      };
      if (!(skip & F.pz)) face(-X, 0, Z, 1, 0, 0, 0, 1, 0, 0, 0, 1, w, h, u0 - X * !o.fuv, v0);
      if (!(skip & F.nz)) face(X, 0, -Z, -1, 0, 0, 0, 1, 0, 0, 0, -1, w, h, o.fuv ? 0 : -u0 - X, v0);
      if (!(skip & F.px)) face(X, 0, Z, 0, 0, -1, 0, 1, 0, 1, 0, 0, d, h, o.fuv ? 0 : -z0 - Z, v0);
      if (!(skip & F.nx)) face(-X, 0, -Z, 0, 0, 1, 0, 1, 0, -1, 0, 0, d, h, z0 - Z * !o.fuv, v0);
      if (!(skip & F.py)) face(-X, h, Z, 1, 0, 0, 0, 0, -1, 0, 1, 0, w, d, u0 - X, -z0 - Z);
      if (!(skip & F.ny)) face(-X, 0, -Z, 1, 0, 0, 0, 0, 1, 0, -1, 0, w, d, u0 - X, z0 - Z);
    }
    if (!o.nc) return this.phys.add(p.x, p.y, p.z, w, h, d, rot, { surf: o.surf || surfOf(mat || ''), noNav: o.noNav, soft: o.soft, tag: o.tag });
    return null;
  }
  collide(x, y, z, w, h, d, o = {}) { const p = this.w(x, y, z); return this.phys.add(p.x, p.y, p.z, w, h, d, this.T.r + (o.rot || 0), o); }

  // Arbitrary kit geometry, placed by the current transform.
  kit(fn, o = {}) {
    const k = new Kit(); k.wear = o.wear ?? 1.12; k.minB = .055; fn(k); this.addKit(k, o);
  }
  addKit(k, o = {}) {
    const t = this.T, inn = o.in ?? this.inside;
    for (const [mat, g] of k.b) {
      const b = this.batch(mat, t.x, t.z, inn && !this.noFine), n = g.pos.length / 3;
      for (let i = 0; i < n; i++) {
        const a = i * 3, x = g.pos[a], y = g.pos[a + 1], z = g.pos[a + 2], nx = g.nor[a], ny = g.nor[a + 1], nz = g.nor[a + 2];
        const wx = t.x + x * t.c + z * t.s, wy = t.y + y, wz = t.z - x * t.s + z * t.c, wnx = nx * t.c + nz * t.s, wnz = -nx * t.s + nz * t.c;
        b.pos.p3(wx, wy, wz); b.nor.p3(wnx, ny, wnz); b.uv.p2(g.uv[i * 2], g.uv[i * 2 + 1]); b.col.p3(g.col[a], g.col[a + 1], g.col[a + 2]);
        b.sky.p1(inn); b.bk.p3(wx + wnx * .1, wy + ny * .1, wz + wnz * .1);
      }
    }
  }

  // ------------------------------------------------------------------ parts
  lamp(x, y, z, col = 0xffd9a0, I = 8, R = 11, o = {}) { const p = this.w(x, y, z); const c = new THREE.Color(col); this.lamps.push({ ...p, r: c.r, g: c.g, b: c.b, I, R, ...o }); }
  glass(x, y, z, w, h, rot = 0, o = {}) {
    const p = this.w(x, y, z), r = this.T.r + rot;
    const c = this.phys.add(p.x, p.y, p.z, w, h, 0.05, r, { glass: true, surf: 'glass', noNav: true });
    c.glass = { i: this.panes.length, ...p, w, h, r }; this.panes.push(c); return c;
  }
  ramp(mat, x, y, z, w, d, h0, h1, o = {}) { // collision ramp along local z with optional visible steps
    const p = this.w(x, y, z);
    this.phys.add(p.x, p.y, p.z, w, Math.max(h0, h1), d, this.T.r + (o.rot || 0), { ramp: [h0, h1], surf: surfOf(mat || '') });
    if (!mat) return;
    if (o.slab) { // smooth inclined slab
      const L = Math.hypot(d, h1 - h0); this.at(x, y, z, o.rot || 0, () => this.kit((k) => k.box(mat, 0, (h0 + h1) / 2 - .1, 0, w, .2, L, { rx: -Math.atan2(h1 - h0, d), b: 0, t: o.c }))); return;
    }
    const n = Math.max(2, Math.round(Math.abs(h1 - h0) / .19)), sd = d / n;
    this.at(x, y, z, o.rot || 0, () => { for (let i = 0; i < n; i++) { const top = h0 + (h1 - h0) * (i + .5) / n, th = .34; this.box(mat, 0, Math.max(0, top - th), -d / 2 + sd * (i + .5), w, Math.min(th, top), sd + .01, { nc: 1, c: o.c, seg: 9 }); } });
  }

  // Straight wall from (x0,z0) to (x1,z1); +z side (left of travel) is outside.
  wall(mo, mi, x0, z0, x1, z1, y, h, ops = [], o = {}) {
    const L = Math.hypot(x1 - x0, z1 - z0), t = o.t || .3, a = Math.atan2(-(z1 - z0), x1 - x0);
    this.at((x0 + x1) / 2, y, (z0 + z1) / 2, a, () => {
      const piece = (u0, u1, y0, y1, ends = 0) => {
        if (u1 - u0 < .01 || y1 - y0 < .01) return;
        const w = u1 - u0, c = (u0 + u1) / 2 - L / 2, to = mi ? t * .6 : t;
        this.box(mo, c, y0, t / 2 - to / 2, w, y1 - y0, to, { c: o.co, in: o.inn ?? 0, nc: 1, skip: (mi ? F.nz : 0) | (o.skip || 0), seg: o.seg });
        if (mi) this.box(mi, c, y0, -t / 2 + t * .2, w, y1 - y0, t * .4, { c: o.ci, in: 1, nc: 1, skip: F.pz });
        this.collide(c, y0, 0, w, y1 - y0, t, { surf: surfOf(mo), noNav: true });
      };
      ops = [...ops].sort((p, q) => p.at - q.at); let u = 0;
      for (const q of ops) {
        const s = q.at - q.w / 2, e = q.at + q.w / 2, sill = q.y || 0;
        piece(u, s, 0, h); piece(s, e, 0, sill); piece(s, e, sill + q.h, h); u = e;
        this.at(q.at - L / 2, sill, 0, 0, () => this.opening(q, t, o));
      }
      piece(u, L, 0, h);
    });
  }
  opening(q, t, o) {
    const w = q.w, h = q.h, fc = q.c ?? o.fc ?? 0x3a3630, b = q.fw || .07, m = q.fm || 'paint';
    this.kit((k) => {
      k.minB = .09;
      if (q.type === 'win') {
        for (const s of [-1, 1]) k.box(m, s * (w / 2 - b / 2), h / 2, 0, b, h, t * .55, { t: fc, b: .008 });
        for (const s of [0, 1]) k.box(m, 0, s ? h - b / 2 : b / 2, 0, w - b * 2, b, t * .55, { t: fc, b: .008 });
        const nv = q.mv ?? (w > 1.1 ? 1 : 0); for (let i = 1; i <= nv; i++) k.box(m, -w / 2 + w * i / (nv + 1), h / 2, 0, .045, h - b * 2, .06, { t: fc, b: .006 });
        if (q.mh) k.box(m, 0, h * q.mh, 0, w - b * 2, .045, .06, { t: fc, b: .006 });
        if (!q.bare) k.box('concrete', 0, -.04, t / 2 + .05, w + .24, .08, .2, { t: o.trim ?? 0xd8d2c6, b: .015 });
        if (q.lintel) k.box('concrete', 0, h + .09, t / 2 + .02, w + .3, .18, .1, { t: o.trim ?? 0xd8d2c6, b: .015 });
        if (q.shut) for (const s of [-1, 1]) { k.at(s * (w / 2 + w * .25 + .03), h / 2, t / 2 + .035); k.box(m, 0, 0, 0, w * .5, h, .04, { t: q.shut, b: .008 }); for (let i = 0; i < 9; i++) k.geo(m, new THREE.PlaneGeometry(w * .42, h / 10.5), { x: 0, y: -h / 2 + h * (i + .5) / 9, z: .034, t: q.shut, rx: -.38 }); k.end(); }
      } else if (q.type === 'door') {
        for (const s of [-1, 1]) k.box(m, s * (w / 2 - .04), h / 2, 0, .09, h, t + .05, { t: fc, b: .01 });
        k.box(m, 0, h - .04, 0, w, .09, t + .05, { t: fc, b: .01 });
        if (q.leaf !== undefined) { k.at(-(w / 2 - .09), 0, -t / 2 - .02, 0, q.leaf); k.box(q.lm || 'planks', w * .46, h / 2 - .03, 0, w * .88, h - .12, .05, { t: q.lc ?? 0x8a6a4a, b: .01 }); k.sph('steel', w * .82, h * .47, .05, .032, { seg: 7, seg2: 5 }); k.sph('steel', w * .82, h * .47, -.05, .032, { seg: 7, seg2: 5 }); k.end(); }
      }
    }, { in: 0 });
    if (q.type === 'win' && !q.noglass) this.glass(0, b, 0, w - b * 2, h - b * 2);
  }

  // ------------------------------------------------------------- finalising
  async finish(progress = () => {}) {
    const P = this.phys;
    // merge vertices that would bake the same, light those once, on every core
    let total = 0; for (const b of this.batches.values()) if (!b.mat.startsWith('glow')) total += b.pos.n / 3;
    let cap = 1 << 16; while (cap < total * 1.5) cap *= 2; const HK = new Float64Array(cap).fill(-1), HV = new Int32Array(cap); let U = 0, pts = new Float32Array(1 << 18); const ext = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }; let t0 = performance.now();
    for (const b of this.batches.values()) {
      if (b.mat.startsWith('glow')) continue; const n = b.pos.n / 3, BK = b.bk.a, NR = b.nor.a, SK = b.sky.a, id = b.ids = new Int32Array(n);
      for (let i = 0; i < n; i++) {
        const a = i * 3, x = BK[a], y = BK[a + 1], z = BK[a + 2], nx = NR[a], ny = NR[a + 1], nz = NR[a + 2], sk = SK[i] ? 1 : 0;
        const key = ((((Math.round(x * 3) + 8192) * 16384 + Math.round(z * 3) + 8192) * 4096 + Math.round(y * 3) + 1024) * 128 + (Math.round(nx * 2) + 2) * 25 + (Math.round(ny * 2) + 2) * 5 + Math.round(nz * 2) + 2) * 2 + sk;
        let h = (Math.imul(key % 4294967296 | 0, 0x9E3779B1) ^ Math.imul(key / 4294967296 | 0, 0x85EBCA6B)) >>> 0; h = (h ^ h >>> 15) & (cap - 1);
        while (HK[h] !== -1 && HK[h] !== key) h = (h + 1) & (cap - 1);
        if (HK[h] === -1) { HK[h] = key; HV[h] = U; const o = U * 7; if (o + 7 > pts.length) { const q = new Float32Array(pts.length * 2); q.set(pts); pts = q; } pts[o] = x; pts[o + 1] = y; pts[o + 2] = z; pts[o + 3] = nx; pts[o + 4] = ny; pts[o + 5] = nz; pts[o + 6] = sk; if (x < ext.x0) ext.x0 = x; if (x > ext.x1) ext.x1 = x; if (z < ext.z0) ext.z0 = z; if (z > ext.z1) ext.z1 = z; U++; }
        id[i] = HV[h];
      }
      if (performance.now() - t0 > 40) { await breathe(); t0 = performance.now(); }
    }
    const lit = await bakeAll(pack(P, this.lamps, ext), pts.subarray(0, U * 7), (k) => progress('Baking light', k)), lit32 = new Uint32Array(lit.buffer);
    for (const b of this.batches.values()) {
      const n = b.pos.n / 3, L = new Uint8Array(n * 4), glow = b.mat.startsWith('glow');
      if (!glow) { const L32 = new Uint32Array(L.buffer), id = b.ids; for (let i = 0; i < n; i++) L32[i] = lit32[id[i]]; b.ids = null; }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(b.pos.done(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(b.nor.done(), (v) => Math.round(v * 127)), 3, true));
      g.setAttribute('uv', new THREE.BufferAttribute(b.uv.done(), 2)); g.setAttribute('color', new THREE.BufferAttribute(b.col.done(), 3));
      if (!glow) g.setAttribute('aL', new THREE.BufferAttribute(L, 4, true));
      if (b.mix) g.setAttribute('aMix', new THREE.Float32BufferAttribute(b.mix, 1));
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, b.matObj || worldMat(b.mat)); m.userData.mk = b.mat; m.castShadow = !glow && !b.fine; m.receiveShadow = !glow; m.matrixAutoUpdate = false; this.group.add(m); if (b.fine) (this.fine ||= []).push({ m, x: b.cx, z: b.cz });
    }
    this.batches.clear();
    // window panes: one instanced, individually breakable set
    if (this.panes.length) {
      const g = new THREE.PlaneGeometry(1, 1); g.translate(0, .5, 0);
      const im = this.paneMesh = new THREE.InstancedMesh(g, worldMat('glass'), this.panes.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
      this.panes.forEach((c, i) => im.setMatrixAt(i, M.compose(new THREE.Vector3(c.glass.x, c.glass.y, c.glass.z), q.setFromAxisAngle(Y, c.glass.r), new THREE.Vector3(c.glass.w, c.glass.h, 1))));
      im.frustumCulled = false; im.renderOrder = 8; this.group.add(im);
    }
    // nearby lamps also light moving things
    this.pool = Array.from({ length: 5 }, () => { const l = new THREE.PointLight(0xffffff, 0, 10, 2); l.k = 0; this.group.add(l); return l; });
    if (!this.noNav) {
      const B = this.bounds; this.nav = new Nav(P, B.x0, B.z0, B.x1, B.z1); t0 = performance.now();
      for (const k of this.nav.build(this.anchorA)) if (performance.now() - t0 > 40) { progress('Mapping routes', k); await breathe(); t0 = performance.now(); }
    }
    return this;
  }

  breakGlass(c, fx, dx = 0, dz = 0) {
    if (c.off) return; c.off = true; const g = c.glass;
    this.paneMesh.setMatrixAt(g.i, new THREE.Matrix4().makeScale(0, 0, 0)); this.paneMesh.instanceMatrix.needsUpdate = true;
    const cs = Math.cos(g.r), sn = Math.sin(g.r);
    for (let i = 0; i < Math.min(40, 14 * g.w * g.h + 8); i++) { const u = (Math.random() - .5) * g.w, v = Math.random() * g.h; fx.add({ x: g.x + u * cs, y: g.y + v, z: g.z - u * sn, f: 5, vx: dx * 2.5 * Math.random() + Math.random() - .5, vy: Math.random(), vz: dz * 2.5 * Math.random() + Math.random() - .5, g: 10, s0: .03 + Math.random() * .1, s1: .03, r: 1.1, gr: 1.25, b: 1.3, a: .75, life: 1 + Math.random(), w: Math.random() * 16 - 8, bounce: .2 }); }
  }

  update(dt, cam, time) {
    if (this.pool) { // fade the nearest lamps in and out
      this._lt = (this._lt || 0) - dt;
      if (this._lt <= 0) { this._lt = .25; if (this.fine) for (const f of this.fine) f.m.visible = (f.x - cam.x) ** 2 + (f.z - cam.z) ** 2 < (this.fineR || 46) ** 2; for (const l of this.lamps) l.d = (l.x - cam.x) ** 2 + ((l.y - cam.y) * 1.8) ** 2 + (l.z - cam.z) ** 2; const near = this.lamps.filter((l) => l.d < 700).sort((a, b) => a.d - b.d).slice(0, 5); for (const p of this.pool) if (p.src && !near.includes(p.src)) p.out = true; for (const l of near) if (!this.pool.some((p) => p.src === l && !p.out)) { const f = this.pool.find((p) => !p.src); if (f) { f.src = l; f.out = false; f.position.set(l.x, l.y, l.z); f.color.setRGB(l.r, l.g, l.b); f.distance = l.R; } } }
      for (const p of this.pool) if (p.src) { p.k = clamp(p.k + (p.out ? -dt * 4 : dt * 4)); if (p.out && p.k <= 0) p.src = null; p.intensity = p.src ? p.src.I * .55 * p.k * (p.src.fl ? (Math.sin(time * 31 + p.src.x) * Math.sin(time * 17.3) > -.45 ? 1 : .15) : 1) : 0; }
    }
    for (const f of this.tick) f(dt, time, cam);
  }

  // Ambient light level (sky fraction) and lamp colour around a point.
  probe(x, y, z) {
    let s = 0; const D = [[0, 1, 0], [.7, .7, 0], [-.7, .7, 0], [0, .7, .7], [0, .7, -.7], [.95, .3, .1], [-.95, .3, -.1]];
    for (const d of D) if (!this.phys.ray(x, y, z, d[0], d[1], d[2], 30, 3)) s++;
    let r = 0, g = 0, b = 0;
    for (const l of this.lamps) { const d2 = (l.x - x) ** 2 + (l.y - y) ** 2 + (l.z - z) ** 2; if (d2 < l.R * l.R) { const k = l.I / (d2 + 1.5) * (1 - d2 / (l.R * l.R)) * .35; r += l.r * k; g += l.g * k; b += l.b * k; } }
    return { sky: .06 + .94 * s / D.length, r, g, b };
  }

  dispose() { this.scene.remove(this.group); this.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.dispose?.(); } }); }
}
