// Paint system. Every paintable surface is a rectangle ("face") with its own
// region in one big RGBA atlas: R = team A ink, G = team B ink, B = baked
// ambient occlusion, A = baked "this edge is exposed" mask (drives the rounded
// bevels). Splats are rasterised on the CPU (exact gameplay queries and turf
// counts); only the touched rectangles are uploaded each frame.
//
// Ink coverage is stored as a soft ramp about four texels wide, not a hard mask:
// the 0.5 contour is where the ink ends, and the shader rebuilds that contour
// with a B-spline, so edges stay smooth and curved right up to the camera.
import * as THREE from 'three';
import { clamp } from '../util.js';

export const NONE = 0, TEAM_A = 1, TEAM_B = 2;
const PAD = 2;
const RAMP = 0.25; // coverage change per texel across an ink edge
const _v = new THREE.Vector3(), _q = new THREE.Vector3();

export class PaintSystem {
  constructor({ size = 2048, tpm = 8 } = {}) {
    this.size = size;
    this.tpm = tpm;
    this.faces = [];
    this.data = null;
    this.texture = null;
    this.dirty = new Map();
    this.fullDirty = true;
    this.count = [0, 0, 0];
    this.floorTotal = 0;
    this.colors = [new THREE.Color(0xffffff), new THREE.Color(0xff2e88), new THREE.Color(0x3cf03c)];
    this.uniforms = {
      uPaint: { value: null },
      uColA: { value: this.colors[1] },
      uColB: { value: this.colors[2] },
      uNoise: { value: null },
      uInkBump: { value: 0.03 }, // ink layer height scale (metres), set from the texel density in finalize()
      uPaintTexel: { value: 1 / size },
      uTpm: { value: tpm },
      uTime: { value: 0 },
    };
    this.frameGain = [0, 0, 0];
  }

  setColors(a, b) {
    this.colors[1].set(a);
    this.colors[2].set(b);
  }

  // Register a rectangular face. origin = corner, u/v = unit axes along the
  // face, w/h = size in metres along u/v. Returns the face object (uv mapping
  // available after finalize()).
  addFace(origin, u, v, w, h, opts = {}) {
    const n = new THREE.Vector3().crossVectors(u, v).normalize();
    const f = {
      id: this.faces.length,
      origin: origin.clone(), u: u.clone().normalize(), v: v.clone().normalize(), n,
      w, h, isFloor: opts.floor ?? n.y > 0.6, paintable: opts.paintable !== false,
      solid: opts.solid ?? null, x0: 0, y0: 0, tw: 0, th: 0,
      center: origin.clone().addScaledVector(u, w / 2).addScaledVector(v, h / 2),
      radius: Math.hypot(w, h) / 2,
    };
    this.faces.push(f);
    return f;
  }

  finalize() {
    // pick a texel density that fits the atlas
    const area = this.faces.reduce((s, f) => s + (f.w * this.tpm + 2 * PAD + 1) * (f.h * this.tpm + 2 * PAD + 1), 0);
    const cap = this.size * this.size * 0.82;
    if (area > cap) this.tpm = Math.max(2, Math.floor(this.tpm * Math.sqrt(cap / area) * 10) / 10);
    for (let attempt = 0; attempt < 8; attempt++) {
      if (this.pack()) break;
      this.tpm *= 0.9;
    }
    this.data = new Uint8Array(this.size * this.size * 4);
    for (let i = 0; i < this.data.length; i += 4) { this.data[i + 2] = 255; this.data[i + 3] = 0; }
    const tex = new THREE.DataTexture(this.data, this.size, this.size, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.flipY = false;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    this.texture = tex;
    this.uniforms.uPaint.value = tex;
    this.uniforms.uInkBump.value = INK_LOOK.thick;
    this.uniforms.uTpm.value = this.tpm;
    this.floorTotal = 0;
    for (const f of this.faces) {
      f.cw = Math.ceil(f.w * this.tpm); f.ch = Math.ceil(f.h * this.tpm);
      if (f.isFloor && f.paintable) this.floorTotal += f.cw * f.ch;
    }
    this.count = [this.floorTotal, 0, 0];
  }

  pack() {
    const tpm = this.tpm, S = this.size;
    const order = [...this.faces].sort((a, b) => b.h - a.h);
    let x = 0, y = 0, rowH = 0;
    for (const f of order) {
      f.tw = Math.ceil(f.w * tpm) + 2 * PAD;
      f.th = Math.ceil(f.h * tpm) + 2 * PAD;
      if (f.tw > S || f.th > S) return false;
      if (x + f.tw > S) { x = 0; y += rowH; rowH = 0; }
      if (y + f.th > S) return false;
      f.x0 = x; f.y0 = y;
      x += f.tw; rowH = Math.max(rowH, f.th);
    }
    return true;
  }

  // Atlas UV for face-local coords (metres)
  uvOf(f, s, t, out = [0, 0]) {
    out[0] = (f.x0 + PAD + s * this.tpm) / this.size;
    out[1] = (f.y0 + PAD + t * this.tpm) / this.size;
    return out;
  }

  // ------------------------------------------------------------------ painting
  // Paint a sphere of radius r at world point p. Returns floor m² newly claimed.
  splat(p, r, team, opts = {}) {
    if (!this.data || team === NONE) return 0;
    if (this.locked && !opts.force) return 0; // network clients only paint what the host says
    const ph = opts.phase ?? Math.random() * 100;
    const wob = opts.wobble ?? 0.22;
    if (this.onSplat) this.onSplat(p, r, team, ph, wob, opts.drips || 0);
    let gained = this.stamp(p, r, team, ph, wob, opts.drips);
    // droplets flung out around bigger splats (all derived from the phase, so
    // every machine in a network game draws the same ones)
    if (r > 0.75 && wob > 0.12) {
      const n = r > 1.8 ? 7 : 4;
      for (let k = 0; k < n; k++) {
        const h = Math.sin(ph * 91.7 + k * 47.3) * 43758.5453, a = (k + (h - Math.floor(h))) / n * Math.PI * 2;
        const h2 = Math.sin(ph * 37.1 + k * 12.9) * 24634.6345, q = h2 - Math.floor(h2);
        _q.set(p.x + Math.cos(a) * r * (1.12 + q * 0.42), p.y, p.z + Math.sin(a) * r * (1.12 + q * 0.42));
        gained += this.stamp(_q, r * (0.1 + 0.12 * (1 - q)) + 0.06, team, ph + k, 0.1, 0);
      }
    }
    return gained;
  }

  stamp(p, r, team, ph, wob, drips) {
    let gained = 0;
    const faces = this.faces;
    for (let k = 0; k < faces.length; k++) {
      const f = faces[k];
      if (!f.paintable) continue;
      const dx = p.x - f.center.x, dy = p.y - f.center.y, dz = p.z - f.center.z;
      const rr = r + f.radius;
      if (dx * dx + dy * dy + dz * dz > rr * rr) continue;
      const ox = p.x - f.origin.x, oy = p.y - f.origin.y, oz = p.z - f.origin.z;
      const d = ox * f.n.x + oy * f.n.y + oz * f.n.z;
      if (d < -0.3 || d > r) continue;
      const dd = Math.max(d, 0);
      const rEff = Math.sqrt(Math.max(r * r - dd * dd, 0));
      if (rEff < 0.06) continue;
      const s = ox * f.u.x + oy * f.u.y + oz * f.u.z;
      const t = ox * f.v.x + oy * f.v.y + oz * f.v.z;
      const m = PAD / this.tpm;
      if (s + rEff * 1.3 < -m || s - rEff * 1.3 > f.w + m || t + rEff * 1.3 < -m || t - rEff * 1.3 > f.h + m) continue;
      gained += this.rasterDisc(f, s, t, rEff, team, ph, wob);
      if (drips && Math.abs(f.n.y) < 0.35 && d < r * 0.6) this.drips(f, s, t, rEff, team, drips);
    }
    return gained;
  }

  rasterDisc(f, s, t, rEff, team, ph, wob) {
    const tpm = this.tpm, S = this.size, data = this.data;
    const cx = s * tpm + PAD - 0.5, cy = t * tpm + PAD - 0.5;
    const rT = rEff * tpm;
    const rMax = rT * (1 + wob * 1.5) + 2.5;
    const i0 = Math.max(0, Math.floor(cx - rMax)), i1 = Math.min(f.tw - 1, Math.ceil(cx + rMax));
    const j0 = Math.max(0, Math.floor(cy - rMax)), j1 = Math.min(f.th - 1, Math.ceil(cy + rMax));
    if (i0 > i1 || j0 > j1) return 0;
    const ch = team === TEAM_A ? 0 : 1, oc = 1 - ch;
    const a1 = ph, a2 = ph * 1.7 + 1.3, a3 = ph * 2.3 + 4.1, lobes = 5 + (Math.floor(ph * 13) % 4);
    let changed = false, gained = 0;
    const floor = f.isFloor;
    const ci0 = PAD, ci1 = PAD + f.cw, cj0 = PAD, cj1 = PAD + f.ch;
    for (let j = j0; j <= j1; j++) {
      const ddy = j - cy;
      let idx = ((f.y0 + j) * S + f.x0 + i0) * 4;
      for (let i = i0; i <= i1; i++, idx += 4) {
        const ddx = i - cx;
        const dist2 = ddx * ddx + ddy * ddy;
        if (dist2 > rMax * rMax) continue;
        const dist = Math.sqrt(dist2);
        let rn = rT;
        if (dist > rT * 0.45) {
          const ang = Math.atan2(ddy, ddx);
          // a wavy body plus a handful of rounded fingers
          const fg = Math.max(0, Math.sin(lobes * ang + a2));
          rn = rT * (1 + wob * (0.42 * Math.sin(2 * ang + a1) + 0.24 * Math.sin(3 * ang + a3) + 1.0 * fg * fg * fg - 0.18));
        }
        let val = (rn - dist) * RAMP + 0.5;
        if (val <= 0) continue;
        if (val > 1) val = 1;
        const v8 = (val * 255) | 0;
        const old = data[idx + ch], oldO = data[idx + oc];
        const nv = old > v8 ? old : v8;
        const no = oldO < 255 - v8 ? oldO : 255 - v8;
        if (nv === old && no === oldO) continue;
        if (floor && i >= ci0 && i < ci1 && j >= cj0 && j < cj1) {
          const before = old >= 128 ? team : oldO >= 128 ? 3 - team : 0;
          const after = nv >= 128 ? team : no >= 128 ? 3 - team : 0;
          if (before !== after) {
            this.count[before]--; this.count[after]++;
            if (after === team) gained++;
          }
        }
        data[idx + ch] = nv; data[idx + oc] = no;
        changed = true;
      }
    }
    if (changed) this.markDirty(f, i0, j0, i1, j1);
    return gained / (tpm * tpm);
  }

  // A few paint runs dribbling down a wall from a splat
  drips(f, s, t, rEff, team, n) {
    // world-down direction in face space
    let ds = -f.u.y, dt = -f.v.y;
    const l = Math.hypot(ds, dt);
    if (l < 0.5) return;
    ds /= l; dt /= l;
    const count = typeof n === 'number' ? n : 2;
    for (let k = 0; k < count; k++) {
      const off = (Math.random() - 0.5) * rEff * 1.2;
      const s0 = s + (-dt) * off, t0 = t + ds * off;
      const len = rEff * (0.8 + Math.random() * 1.8);
      const w0 = rEff * (0.2 + Math.random() * 0.14);
      this.rasterCapsule(f, s0, t0, s0 + ds * len, t0 + dt * len, w0, w0 * 0.55, team);
    }
  }

  rasterCapsule(f, sa, ta, sb, tb, ra, rb, team) {
    const tpm = this.tpm, S = this.size, data = this.data;
    const ax = sa * tpm + PAD - 0.5, ay = ta * tpm + PAD - 0.5;
    const bx = sb * tpm + PAD - 0.5, by = tb * tpm + PAD - 0.5;
    const RA = ra * tpm, RB = rb * tpm;
    const R = Math.max(RA, RB) * 1.5 + 2.5;
    const i0 = Math.max(0, Math.floor(Math.min(ax, bx) - R)), i1 = Math.min(f.tw - 1, Math.ceil(Math.max(ax, bx) + R));
    const j0 = Math.max(0, Math.floor(Math.min(ay, by) - R)), j1 = Math.min(f.th - 1, Math.ceil(Math.max(ay, by) + R));
    if (i0 > i1 || j0 > j1) return;
    const ch = team === TEAM_A ? 0 : 1, oc = 1 - ch;
    const abx = bx - ax, aby = by - ay, len2 = abx * abx + aby * aby || 1;
    const floor = f.isFloor;
    for (let j = j0; j <= j1; j++) {
      let idx = ((f.y0 + j) * S + f.x0 + i0) * 4;
      for (let i = i0; i <= i1; i++, idx += 4) {
        let h = ((i - ax) * abx + (j - ay) * aby) / len2;
        h = h < 0 ? 0 : h > 1 ? 1 : h;
        const px = ax + abx * h - i, py = ay + aby * h - j;
        const dist = Math.sqrt(px * px + py * py);
        const rad = RA + (RB - RA) * h + (h > 0.97 ? RB * 0.5 : 0);
        let val = (rad - dist) * RAMP + 0.5;
        if (val <= 0) continue;
        if (val > 1) val = 1;
        const v8 = (val * 255) | 0;
        const old = data[idx + ch], oldO = data[idx + oc];
        const nv = old > v8 ? old : v8;
        const no = oldO < 255 - v8 ? oldO : 255 - v8;
        if (floor) {
          const before = old >= 128 ? team : oldO >= 128 ? 3 - team : 0;
          const after = nv >= 128 ? team : no >= 128 ? 3 - team : 0;
          if (before !== after) { this.count[before]--; this.count[after]++; }
        }
        data[idx + ch] = nv; data[idx + oc] = no;
      }
    }
    this.markDirty(f, i0, j0, i1, j1);
  }

  markDirty(f, i0, j0, i1, j1) {
    const x0 = f.x0 + i0, y0 = f.y0 + j0, x1 = f.x0 + i1, y1 = f.y0 + j1;
    const r = this.dirty.get(f.id);
    if (r) {
      if (x0 < r[0]) r[0] = x0; if (y0 < r[1]) r[1] = y0;
      if (x1 > r[2]) r[2] = x1; if (y1 > r[3]) r[3] = y1;
    } else this.dirty.set(f.id, [x0, y0, x1, y1]);
  }

  // ------------------------------------------------------------------ queries
  // Owner team of face-local point (s,t in metres)
  ownerAtFace(f, s, t) {
    if (!f || !this.data) return NONE;
    const i = clamp(Math.round(s * this.tpm + PAD - 0.5), 0, f.tw - 1);
    const j = clamp(Math.round(t * this.tpm + PAD - 0.5), 0, f.th - 1);
    const idx = ((f.y0 + j) * this.size + f.x0 + i) * 4;
    const a = this.data[idx], b = this.data[idx + 1];
    return a >= 128 ? TEAM_A : b >= 128 ? TEAM_B : NONE;
  }

  ownerAt(f, p) {
    if (!f) return NONE;
    _v.subVectors(p, f.origin);
    return this.ownerAtFace(f, _v.dot(f.u), _v.dot(f.v));
  }

  // Fraction of a small disc around p that is owned by team (for "mostly in ink")
  coverageAt(f, p, team, r = 0.3) {
    if (!f) return 0;
    _v.subVectors(p, f.origin);
    const s = _v.dot(f.u), t = _v.dot(f.v);
    let n = 0, k = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      k++;
      if (this.ownerAtFace(f, s + a * r * 0.7, t + b * r * 0.7) === team) n++;
    }
    return n / k;
  }

  coverage() {
    const T = Math.max(1, this.floorTotal);
    return { a: this.count[TEAM_A] / T, b: this.count[TEAM_B] / T };
  }

  areaOf(team) { return this.count[team] / (this.tpm * this.tpm); }

  clear() {
    if (!this.data) return;
    for (let i = 0; i < this.data.length; i += 4) { this.data[i] = 0; this.data[i + 1] = 0; }
    this.count = [this.floorTotal, 0, 0];
    this.fullDirty = true;
  }

  resetCounts() { this.count = [this.floorTotal, 0, 0]; }

  // Bake ambient occlusion into channel B using a signed distance function
  bakeAO(sdf, strength = 1) {
    const tpm = this.tpm, S = this.size, data = this.data;
    const H = [0.12, 0.3, 0.55, 0.9, 1.4];
    const p = new THREE.Vector3(), q = new THREE.Vector3();
    for (const f of this.faces) {
      const area = f.w * f.h;
      const step = area > 1500 ? 0.5 : area > 300 ? 0.36 : 0.25; // metres between AO samples
      const ns = Math.max(2, Math.ceil(f.w / step) + 1), nt = Math.max(2, Math.ceil(f.h / step) + 1);
      const grid = new Float32Array(ns * nt);
      for (let b = 0; b < nt; b++) {
        for (let a = 0; a < ns; a++) {
          const s = (a / (ns - 1)) * f.w, t = (b / (nt - 1)) * f.h;
          p.copy(f.origin).addScaledVector(f.u, s).addScaledVector(f.v, t);
          let occ = 0, w = 1;
          for (let k = 0; k < H.length; k++) {
            q.copy(p).addScaledVector(f.n, H[k]);
            const d = sdf(q);
            occ += Math.max(0, H[k] - d) * w / H[k];
            w *= 0.62;
          }
          grid[b * ns + a] = clamp(1 - occ * 0.42 * strength, 0.22, 1);
        }
      }
      for (let j = 0; j < f.th; j++) {
        const t = clamp((j - PAD + 0.5) / tpm, 0, f.h);
        const gy = (t / f.h) * (nt - 1);
        const y0 = Math.min(nt - 2, Math.floor(gy)), fy = gy - y0;
        let idx = ((f.y0 + j) * S + f.x0) * 4;
        for (let i = 0; i < f.tw; i++, idx += 4) {
          const s = clamp((i - PAD + 0.5) / tpm, 0, f.w);
          const gx = (s / f.w) * (ns - 1);
          const x0 = Math.min(ns - 2, Math.floor(gx)), fx = gx - x0;
          const g00 = grid[y0 * ns + x0], g10 = grid[y0 * ns + x0 + 1];
          const g01 = grid[(y0 + 1) * ns + x0], g11 = grid[(y0 + 1) * ns + x0 + 1];
          const v = (g00 * (1 - fx) + g10 * fx) * (1 - fy) + (g01 * (1 - fx) + g11 * fx) * fy;
          data[idx + 2] = (v * 255) | 0;
        }
      }
      this.bakeEdges(f, sdf);
    }
    this.fullDirty = true;
  }

  // Which parts of a face's border are real, outward corners (and not a seam
  // with a flush neighbour or a wall rising out of it)? Stored in alpha.
  bakeEdges(f, sdf) {
    const tpm = this.tpm, S = this.size, data = this.data, p = _v;
    const probe = (s, t, ds, dt) => {
      p.copy(f.origin).addScaledVector(f.u, s + ds * 0.06).addScaledVector(f.v, t + dt * 0.06).addScaledVector(f.n, -0.05);
      if (sdf(p) < 0.02) return 0;
      p.addScaledVector(f.n, 0.12);
      return sdf(p) < 0.03 ? 0 : 255;
    };
    const line = (n, len, make) => { const out = new Uint8Array(n); for (let i = 0; i < n; i++) out[i] = make(clamp((i - PAD + 0.5) / tpm, 0.07, Math.max(0.07, len - 0.07))); return out; };
    const s0 = line(f.th, f.h, (t) => probe(0, t, -1, 0)), s1 = line(f.th, f.h, (t) => probe(f.w, t, 1, 0));
    const t0 = line(f.tw, f.w, (s) => probe(s, 0, 0, -1)), t1 = line(f.tw, f.w, (s) => probe(s, f.h, 0, 1));
    const B = PAD + 2;
    for (let j = 0; j < f.th; j++) for (let i = 0; i < f.tw; i++) {
      const a = i, b = f.tw - 1 - i, c = j, d = f.th - 1 - j, m = Math.min(a, b, c, d);
      if (m >= B) { i = Math.max(i, f.tw - 1 - B); if (i >= f.tw) break; if (f.tw - 1 - i >= B) continue; }
      const mm = Math.min(i, f.tw - 1 - i, c, d);
      const e = mm === i ? s0[j] : mm === f.tw - 1 - i ? s1[j] : mm === c ? t0[i] : t1[i];
      data[((f.y0 + j) * S + f.x0 + i) * 4 + 3] = e;
    }
  }

  // Push CPU changes to the GPU (dirty rectangles only)
  flush(renderer) {
    if (!this.texture) return;
    if (this.fullDirty) {
      this.texture.needsUpdate = true;
      this.fullDirty = false;
      this.dirty.clear();
      return;
    }
    if (!this.dirty.size) return;
    const props = renderer.properties.get(this.texture);
    if (!props.__webglTexture) { this.dirty.clear(); this.texture.needsUpdate = true; return; }
    const gl = renderer.getContext();
    renderer.state.bindTexture(gl.TEXTURE_2D, props.__webglTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, this.size);
    for (const r of this.dirty.values()) {
      gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, r[0]);
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS, r[1]);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, r[0], r[1], r[2] - r[0] + 1, r[3] - r[1] + 1, gl.RGBA, gl.UNSIGNED_BYTE, this.data);
    }
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.dirty.clear();
  }

  dispose() { this.texture?.dispose(); }
}

// ---------------------------------------------------------------------------
// Shader patch: turns any MeshStandardMaterial into a paint-receiving surface.
// Geometry needs paintUv (vec2), faceInfo (vec4: s, t, w, h) and faceU (vec3,
// the face's u axis); level.js and the furniture kit write all three.
//
// The ink is a thick, glossy layer with a rounded bead along every edge:
//  - coverage is resampled with a B-spline and its analytic gradient gives the
//    bead's slope, in metres, along the face axes;
//  - slow ripples drift across the inside of a pool;
//  - like a chameleon, it shifts hue a little towards grazing angles;
//  - it drops a thin contact shadow on whatever it's lying on;
//  - a wet top coat adds tight sun glints and stronger sky reflections.
// The bare surface gets rounded, slightly worn corners where the edge mask says
// the corner is real, and a slow large-scale tint so tiles don't repeat visibly.
export const INK_LOOK = { thick: 0.034, ripple: 0.05, gloss: 0.35, glint: 0.0011, sat: 1.12 };

const PAINT_VERT = /* glsl */`
attribute vec2 paintUv;
attribute vec4 faceInfo;
attribute vec3 faceU;
varying vec2 vPaintUv;
varying vec4 vFaceInfo;
varying vec3 vPW;
varying vec3 vFU;`;

const PAINT_FRAG = /* glsl */`
uniform sampler2D uPaint, uNoise;
uniform vec3 uColA, uColB;
uniform float uInkBump, uPaintTexel, uTpm, uBevel, uAOStr, uTime;
varying vec2 vPaintUv;
varying vec4 vFaceInfo;
varying vec3 vPW;
varying vec3 vFU;
vec2 pTap(vec2 x) { return textureLod(uPaint, x * uPaintTexel, 0.0).rg; }
// cubic B-spline value from four bilinear taps
vec2 pSpline(vec2 uv) {
  vec2 x = uv / uPaintTexel - 0.5, i = floor(x), f = x - i, g = 1.0 - f;
  vec2 w0 = g * g * g / 6.0, w3 = f * f * f / 6.0;
  vec2 w1 = 2.0 / 3.0 - 0.5 * f * f * (2.0 - f), w2 = 1.0 - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3;
  vec2 a = i - 0.5 + w1 / g0, b = i + 1.5 + w3 / g1;
  return (pTap(a) * g0.x + pTap(vec2(b.x, a.y)) * g1.x) * g0.y + (pTap(vec2(a.x, b.y)) * g0.x + pTap(b) * g1.x) * g1.y;
}
// its gradient (per texel), along x then y
void pGrad(vec2 uv, out vec2 dx, out vec2 dy) {
  vec2 x = uv / uPaintTexel, i = floor(x - 0.5), f = x - 0.5 - i, g = 1.0 - f;
  vec2 d1 = 2.0 * f - 1.5 * f * f, k = 0.5 * g * g + d1, d3 = 0.5 * f * f;
  vec2 a = i - 0.5 + d1 / k, b = i + 1.5 + d3 / k;
  dx = (pTap(vec2(b.x, x.y)) - pTap(vec2(a.x, x.y))) * k.x;
  dy = (pTap(vec2(x.x, b.y)) - pTap(vec2(x.x, a.y))) * k.y;
}
vec3 inkHue(vec3 c, float a) {
  const vec3 k = vec3(0.57735);
  float ca = cos(a);
  return max(c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - ca), 0.0);
}`;

export function makePaintable(material, paint, opts = {}) {
  const bevel = opts.bevel ?? 0.16;
  const aoStr = opts.ao ?? 1.0;
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, paint.uniforms);
    sh.uniforms.uBevel = { value: bevel };
    sh.uniforms.uAOStr = { value: aoStr };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>' + PAINT_VERT)
      .replace('#include <project_vertex>', `#include <project_vertex>
vPaintUv = paintUv;
vFaceInfo = faceInfo;
vFU = normalMatrix * faceU;
vPW = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>' + PAINT_FRAG)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
vec4 pnt = texture2D(uPaint, vPaintUv);
float pFoot = length(fwidth(vPaintUv)) / uPaintTexel; // atlas texels per pixel
vec2 nuv = vec2(vPW.x + vPW.y * 0.71, vPW.z - vPW.y * 0.53);
vec4 nzA = texture2D(uNoise, nuv * 0.23);
vec2 cov = pnt.rg;
vec2 cdx = vec2(0.0), cdy = vec2(0.0);
if (max(cov.r, cov.g) > 0.02 && pFoot < 2.0) {
  float mg = smoothstep(1.0, 2.0, pFoot);
  cov = mix(pSpline(vPaintUv), cov, mg);
  pGrad(vPaintUv, cdx, cdy);
  cdx *= 1.0 - mg; cdy *= 1.0 - mg;
}
cov += (nzA.r - 0.5) * 0.17 * step(0.02, max(cov.r, cov.g));
float inkW = clamp(0.05 * pFoot, 0.012, 0.09);
float inkA = smoothstep(0.5 - inkW, 0.5 + inkW, cov.r);
float inkB = smoothstep(0.5 - inkW, 0.5 + inkW, cov.g);
float ink = clamp(inkA + inkB, 0.0, 1.0);
float inkM = max(cov.r, cov.g);
vec3 inkCol = (inkA * uColA + inkB * uColB) / max(inkA + inkB, 1e-3);
inkCol = max(mix(vec3(dot(inkCol, vec3(0.299, 0.587, 0.114))), inkCol, ${INK_LOOK.sat.toFixed(3)}), 0.0);
float inkT = clamp((inkM - 0.5) * 2.0, 0.0, 1.0); // 0 at the very edge, 1 deep inside
inkCol *= 0.92 + 0.16 * nzA.g;
inkCol = mix(inkCol * 0.72, inkCol, smoothstep(0.0, 0.35, inkT));
inkCol = mix(inkCol, min(inkCol * 1.22 + 0.015, vec3(1.0)), smoothstep(0.2, 0.5, inkT) * (1.0 - smoothstep(0.5, 0.95, inkT)));
// rounded corners on the bare geometry
float bvR = 0.085;
vec2 bvS = vec2(vFaceInfo.x, vFaceInfo.z - vFaceInfo.x), bvT = vec2(vFaceInfo.y, vFaceInfo.w - vFaceInfo.y);
vec2 bvO = vec2(0.0);
float bvK = step(0.001, uBevel) * pnt.a * (1.0 - smoothstep(0.03, 0.11, pFoot / uTpm));
if (bvK > 0.0) {
  vec2 a = 1.0 - clamp(vec2(bvS.x, bvT.x) / bvR, 0.0, 1.0), b = 1.0 - clamp(vec2(bvS.y, bvT.y) / bvR, 0.0, 1.0);
  bvO = (b * b - a * a) * bvK;
}
float bvL = clamp(length(bvO), 0.0, 1.0);
diffuseColor.rgb *= 0.93 + 0.14 * texture2D(uNoise, nuv * 0.031 + 0.4).r;
diffuseColor.rgb *= 1.0 + bvL * (uBevel * 1.4 + 0.12 * (nzA.g - 0.4));
diffuseColor.rgb *= 1.0 - 0.38 * smoothstep(0.26, 0.47, inkM) * (1.0 - ink);
diffuseColor.rgb = mix(diffuseColor.rgb, inkCol, ink);
float aoV = mix(1.0, pnt.b, uAOStr);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.07 + nzA.g * 0.06, ink);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
metalnessFactor = mix(metalnessFactor, 0.0, ink);`)
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
{
  vec3 fN = normalize(vNormal) * faceDirection, fU = normalize(vFU), fV = normalize(cross(fN, fU)) * faceDirection;
  normal = normalize(mix(normal, fN, ink) + (fU * bvO.x + fV * bvO.y) * 0.95);
  if (ink > 0.0) {
    vec2 gc = cov.r > cov.g ? vec2(cdx.x, cdy.x) : vec2(cdx.y, cdy.y);
    float bead = 1.0 - inkT;
    vec2 sl = gc * uTpm * uInkBump * 6.0 * bead * bead;
    vec2 rp = texture2D(uNoise, nuv * 0.33 + vec2(uTime * 0.011, uTime * 0.007)).ba + texture2D(uNoise, nuv * 0.81 - vec2(uTime * 0.013, -uTime * 0.009)).ba - 1.0;
    sl += rp * ${INK_LOOK.ripple.toFixed(4)} * inkT;
    normal = normalize(normal - (fU * sl.x + fV * sl.y) * ink);
  }
}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += inkCol * ink * 0.06;`)
      .replace('#include <lights_physical_fragment>', /* glsl */`#include <lights_physical_fragment>
if (ink > 0.0) {
  float gz = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
  material.diffuseColor = mix(material.diffuseColor, inkHue(material.diffuseColor, -0.38), ink * gz * gz * 0.8);
  material.specularColor = mix(material.specularColor, vec3(0.045), ink);
}`)
      .replace('#include <lights_fragment_begin>', /* glsl */`#include <lights_fragment_begin>
vec3 inkGlint = vec3(0.0);
#if NUM_DIR_LIGHTS > 0 && defined( RE_Direct )
if (ink > 0.0) {
  vec3 gH = normalize(directLight.direction + geometryViewDir);
  float gNH = saturate(dot(geometryNormal, gH)), gNL = saturate(dot(geometryNormal, directLight.direction));
  float gSp = mix(1600.0, 90.0, smoothstep(0.003, 0.07, length(fwidth(vPW))));
  inkGlint = directLight.color * (gNL * pow(gNH, gSp) * (gSp + 8.0) * ${INK_LOOK.glint.toFixed(5)} * (1.0 + 2.0 * pow(1.0 - saturate(dot(geometryViewDir, gH)), 5.0)));
}
#endif`)
      .replace('#include <aomap_fragment>', /* glsl */`#include <aomap_fragment>
vec3 aoC = mix(vec3(0.62, 0.60, 0.78) * aoV, vec3(1.0), aoV); // corners go cool, not just dark
reflectedLight.indirectDiffuse *= aoC;
reflectedLight.indirectSpecular *= mix(aoV, 1.0, 0.3) * (1.0 + ink * ${INK_LOOK.gloss.toFixed(3)});
reflectedLight.directDiffuse *= mix(1.0, aoV, 0.4);
reflectedLight.directSpecular += inkGlint * ink;`);
  };
  material.customProgramCacheKey = () => 'c2-paintable';
  return material;
}

// Tileable noise. R: ink edge wobble. G: mottling. B, A: slope of a smooth
// height field (the ripples), stored as 0.5 + slope.
export function makeNoiseTexture(size = 256) {
  const grid = (cells, seed) => {
    const g = new Float32Array(cells * cells);
    let s = seed;
    for (let i = 0; i < g.length; i++) { s = (s * 16807) % 2147483647; g[i] = s / 2147483647; }
    return g;
  };
  const field = (seed, octs) => {
    const out = new Float32Array(size * size);
    let norm = 0;
    for (const [cells, amp] of octs) {
      const g = grid(cells, seed + cells);
      norm += amp;
      for (let y = 0; y < size; y++) {
        const fy = (y / size) * cells, yi = fy | 0, ty = fy - yi, v = ty * ty * ty * (ty * (ty * 6 - 15) + 10);
        const r0 = (yi % cells) * cells, r1 = ((yi + 1) % cells) * cells;
        for (let x = 0; x < size; x++) {
          const fx = (x / size) * cells, xi = fx | 0, tx = fx - xi, u = tx * tx * tx * (tx * (tx * 6 - 15) + 10);
          const x0 = xi % cells, x1 = (xi + 1) % cells;
          out[y * size + x] += ((g[r0 + x0] * (1 - u) + g[r0 + x1] * u) * (1 - v) + (g[r1 + x0] * (1 - u) + g[r1 + x1] * u) * v) * amp;
        }
      }
    }
    for (let i = 0; i < out.length; i++) out[i] /= norm;
    return out;
  };
  const a = field(11, [[8, 0.55], [16, 0.3], [32, 0.15]]), b = field(999, [[8, 0.5], [16, 0.25], [32, 0.15], [64, 0.1]]), h = field(4242, [[6, 0.55], [12, 0.45]]);
  const data = new Uint8Array(size * size * 4);
  const H = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4, k = size * 0.075;
    data[i] = a[i / 4] * 255; data[i + 1] = b[i / 4] * 255;
    data[i + 2] = clamp(0.5 + (H(x + 1, y) - H(x - 1, y)) * k * 0.5, 0, 1) * 255;
    data[i + 3] = clamp(0.5 + (H(x, y + 1) - H(x, y - 1)) * k * 0.5, 0, 1) * 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}
