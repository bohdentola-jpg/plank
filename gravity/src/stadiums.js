// Every arena in the game. Each builder returns { world, field, look } — pure data the
// simulation can run headless; the renderer reads `look` to dress it.
import { Quaternion, Vector3 } from './three.js';
import { World } from './world.js';
import { V, clamp, rng } from './util.js';

const qAxis = (ax, a) => new Quaternion().setFromAxisAngle(ax, a);
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);

/** Field coordinates: prog 0..100 runs from team 0's goal line to team 1's.
 *  lat is yards to the side. Flat fields map along X; planets run pole to pole. */
class FlatField {
  constructor(world, L, width) { this.w = world; this.L = L; this.width = width; this.kind = 0; this.yd = L / 50; }
  prog(p) { return (p.x / this.L + 1) * 50; }
  lat(p) { return clamp(p.z, -this.width, this.width); }
  /** Surface point at prog, `off` yards sideways from the base line `lat`. */
  at(prog, lat, off = 0, out = V()) {
    const x = (clamp(prog, -12, 112) / 50 - 1) * this.L, z = clamp(lat + off, -this.width, this.width);
    if (this.w.drop(x, z, out, this.top ?? 34)) return out;
    for (let r = 2; r < 44; r += 2) for (let a = 0; a < 12; a++) {
      const t = a / 12 * Math.PI * 2;
      if (this.w.drop(x + Math.cos(t) * r, z + Math.sin(t) * r, out, this.top ?? 34)) return out;
    }
    return out.set(x, 1, z);
  }
  /** Unit direction of attack for a team at p (toward its scoring end). */
  dir(p, team, out) { return out.set(team === 0 ? 1 : -1, 0, 0); }
  goal(team, lat, out = V()) { return this.at(team === 0 ? 104 : -4, lat, 0, out); }
}
class PolarField {
  constructor(world, R, inside = false, cap = 0.3) { this.w = world; this.R = R; this.inside = inside; this.cap = cap; this.width = R; this.kind = 1; this.yd = R * (Math.PI - 2 * cap) / 100; }
  prog(p) { const th = Math.acos(clamp(-p.x / (p.length() || 1), -1, 1)); return (th - this.cap) / (Math.PI - 2 * this.cap) * 100; }
  lat(p) { return Math.atan2(p.z, p.y) * this.R; }
  at(prog, lat, off = 0, out = V()) {
    const th = clamp(this.cap + prog / 100 * (Math.PI - 2 * this.cap), 0.03, Math.PI - 0.03);
    const s = Math.sin(th), phi = lat / this.R + off / (this.R * Math.max(s, 0.35)), r = this.inside ? this.R - 0.9 : this.R + 0.9;
    out.set(-Math.cos(th), s * Math.cos(phi), s * Math.sin(phi)).multiplyScalar(r);
    return this.w.snap(out);
  }
  dir(p, team, out) {
    out.set(team === 0 ? 1 : -1, 0, 0);
    const l = p.length() || 1;
    return out.addScaledVector(p, -out.dot(p) / (l * l)).normalize();
  }
  goal(team, lat, out = V()) { return this.at(team === 0 ? 106 : -6, lat, 0, out); }
}

const crates = (w, list, look) => { for (const [x, y, z, a, b, c] of list) w.box(x, y + b, z, a, b, c, look, { breakable: true }); };

/** Boxes standing on (or hanging inside) a sphere, addressed by polar angle + azimuth. */
function radialBox(w, R, th, phi, hx, hy, hz, look, extra = {}, inside = false) {
  const n = V(-Math.cos(th), Math.sin(th) * Math.cos(phi), Math.sin(th) * Math.sin(phi));
  const up = inside ? n.clone().negate() : n;
  const quat = new Quaternion().setFromUnitVectors(Y, up);
  const pos = n.clone().multiplyScalar(inside ? R - hy + 0.6 : R + hy - 0.6);
  return w.add({ type: 'box', pos, half: V(hx, hy, hz), quat, r: 0.4, look, ...extra });
}

/* ------------------------------------------------------------------ builders */

function lot(o = {}) {
  const w = new World({ killY: -30, reach: 14 });
  const lvl = o.level ?? 0;
  w.box(0, -2, 0, 58, 2, 27, { s: lvl > 1 ? 'turf' : 'concrete', c: lvl > 1 ? '#2c8a5a' : '#8d8a86', field: 1 });
  w.box(0, 13, -34, 42, 15, 8, { s: 'brick', c: '#a4503c', windows: 1 });
  w.box(-48, 7, 33, 11, 9, 7, { s: 'brick', c: '#7d6a8c', windows: 1 });
  w.box(20, 4, 33, 26, 6, 7, { s: 'metal', c: '#5a7d8c' });
  crates(w, [[-14, 0, 16, 2.4, 1.5, 1.5], [16, 0, -17, 1.6, 1.6, 1.6], [4, 0, 19, 1.6, 1.4, 1.6], [-26, 0, -19, 2.6, 1.4, 1.4]], { s: 'metal', c: '#3f8f6d' });
  crates(w, [[27, 0, 14, 2.6, 1.0, 1.3]], { s: 'metal', c: '#e0803a' });
  const f = new FlatField(w, 40, 20); f.top = 9;
  return { world: w, field: f, look: { sky: 'sunset', fog: 0.0026, stands: lvl ? [[0, 0, 44, 60, 0, lvl]] : [], sun: [0.55, 0.42, 0.5], lamps: true, level: lvl, scrape: 1 } };
}

function neon() {
  const w = new World({ gaps: true, killY: -30, reach: 15 });
  const T = (x0, x1, top, hz, z = 0, c = '#2b3364') => w.box((x0 + x1) / 2, top - 45, z, (x1 - x0) / 2, 45, hz, { s: 'tower', c, field: 1, windows: 1, neon: 1 });
  T(-66, -37, 0, 19); T(37, 66, 0, 19);
  T(-29, -13, 2.5, 18, 0, '#3a2b64'); T(13, 29, 2.5, 18, 0, '#3a2b64');
  T(-6, 6, 5, 15, 0, '#23465f');
  T(-21, -7, 12, 7, 32, '#4a2450'); T(7, 21, 12, 7, -32, '#4a2450');
  T(-46, -32, 8, 6, -31, '#244a50'); T(32, 46, 8, 6, 31, '#244a50');
  const slide = (x, y, amp, sp, ph) => w.box(x, y, 0, 2.4, 0.5, 5, { s: 'billboard', c: '#ff3fa4', glow: 1 }, { move: (p, t) => { p.pos.z = p.home.z + Math.sin(t * sp + ph) * amp; } });
  slide(-33, 0.6, 13, 0.55, 0); slide(33, 0.6, 13, 0.55, 2); slide(-9.5, 3, 9, 0.7, 1); slide(9.5, 3, 9, 0.7, 4);
  // vertical billboards you can run along
  for (const s of [-1, 1]) w.box(0, 9, s * 24, 9, 3.6, 0.6, { s: 'billboard', c: s > 0 ? '#28e0ff' : '#ff8a2a', glow: 1 }, { move: (p, t) => { p.pos.x = Math.sin(t * 0.35 * s) * 18; } });
  crates(w, [[-48, 0, 10, 1.8, 1.6, 1.8], [48, 0, -10, 1.8, 1.6, 1.8], [-21, 2.5, -11, 1.5, 1.4, 2.4], [21, 2.5, 11, 1.5, 1.4, 2.4]], { s: 'metal', c: '#4b5a8f' });
  w.pads.push({ pos: V(-39, 0, -13), to: V(-22, 3.4, -13), T: 1.0 }, { pos: V(39, 0, 13), to: V(22, 3.4, 13), T: 1.0 });
  const f = new FlatField(w, 50, 15); f.top = 11.5;
  return { world: w, field: f, look: { sky: 'neon', fog: 0.0045, skyline: 1, sun: [-0.3, 0.6, 0.6] } };
}

function marble() {
  const w = new World({ reach: 22, killDist: 90 });
  w.sphere(0, 0, 0, 32, { s: 'moss', c: '#3fb58a', field: 1 });
  const r = rng(5);
  for (let i = 0; i < 9; i++) {
    const th = 0.75 + r() * 1.65, phi = i / 9 * Math.PI * 2 + r() * 0.4;
    radialBox(w, 32, th, phi, 1.3 + r() * 1.2, 1.6 + r() * 1.7, 1.3 + r(), { s: 'rock', c: '#d9b48a' }, { breakable: true });
  }
  w.sphere(0, 48, 0, 4.5, { s: 'rock', c: '#e8dcc8' }, { move: (p, t) => p.pos.set(Math.sin(t * 0.11) * 14, Math.cos(t * 0.23) * 46, Math.sin(t * 0.23) * 46) });
  return { world: w, field: new PolarField(w, 32), look: { sky: 'candy', fog: 0, orbitStands: 72, sun: [0.3, 0.7, 0.65] } };
}

function overdrive() {
  const w = new World({ gaps: true, killY: -8.5, reach: 12 });
  for (let i = 0; i < 6; i++) w.box(-52.5 + i * 21, -3, 0, 9.4, 3, 9, { s: 'train', c: i % 2 ? '#d8472f' : '#e8e2d2', field: 1, r: 1 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    w.box(-22 + i * 22, -2.2, s * 20.5, 9.8, 3, 5.5, { s: 'train', c: s > 0 ? '#2f7fd8' : '#e0a02c' }, { move: (p, t) => { p.pos.x = p.home.x + Math.sin(t * 0.22 + s) * 26; } });
  }
  crates(w, [[-31, 0, 5, 2, 1.4, 1.5], [31, 0, -5, 2, 1.4, 1.5], [10, 0, 5.5, 1.5, 1.2, 1.5], [-10, 0, -5.5, 1.5, 1.2, 1.5]], { s: 'metal', c: '#6d7a55' });
  // signal gantries whip past; stay low or get clotheslined
  for (let k = 0; k < 2; k++) {
    w.box(200, 4.6, 0, 0.7, 0.7, 12, { s: 'hazard', c: '#ffcc22', glow: 0.6 }, { hazard: true, move: (p, t, dt, ctx) => {
      const v = 34 * (w.windSign || -1); const span = 420;
      let u = (t * 34 + k * span / 2) % span; p.pos.x = v < 0 ? span / 2 - u : u - span / 2; } });
  }
  w.windSign = -1;
  w.tick = (dt, ctx) => { w.windSign = ctx && ctx.quarter % 2 === 0 ? 1 : -1; w.wind.set(9 * w.windSign, 0, 0); };
  const f = new FlatField(w, 50, 7.5); f.top = 3.4;
  return { world: w, field: f, look: { sky: 'desert', fog: 0.003, rails: 1, sun: [0.4, 0.35, -0.6] } };
}

function zero() {
  const w = new World({ gravity: 13, gaps: true, killDist: 34, reach: 11, blend: 1.4 });
  const I = (x, y, z, r, hh = 1.8, c = '#7a6cc9') => w.add({ type: 'rev', pos: V(x, y, z), R: 0, hw: r, hh, r: 0.9, look: { s: 'island', c, field: 1 } });
  I(-54, 0, 0, 14); I(54, 0, 0, 14);
  I(-27, 3, 11, 9.5, 1.8, '#5f8fd0'); I(27, 3, -11, 9.5, 1.8, '#5f8fd0');
  I(-26, -2, -13, 8.5, 1.8, '#c06cb0'); I(26, -2, 13, 8.5, 1.8, '#c06cb0');
  I(0, 0, 0, 13, 2.4, '#7a6cc9');
  I(0, 24, 0, 8, 1.4, '#e0a860'); I(0, 9, 27, 6, 1.4, '#58c0a0'); I(0, 9, -27, 6, 1.4, '#58c0a0');
  const pad = (a, b, T) => { w.pads.push({ pos: V(...a), to: V(...b), T }); w.pads.push({ pos: V(-a[0], a[1], -a[2]), to: V(-b[0], b[1], -b[2]), T }); };
  pad([-43, 1.8, 5], [-29, 5.7, 10], 1.5); pad([-43, 1.8, -5], [-28, 0.7, -12], 1.4);
  pad([-20, 4.8, 8], [-6, 3.3, 4], 1.4); pad([-20, -0.2, -10], [-6, 3.3, -4], 1.4);
  pad([10.5, 2.4, 3], [23, 0.7, 11], 1.4); pad([10.5, 2.4, -4], [24, 5.7, -9], 1.4);
  pad([19, 4.8, -11], [43, 2.7, -4], 1.9);
  pad([0, 2.4, 10.5], [0, 11.3, 25], 1.5);
  const f = new FlatField(w, 50, 13); f.top = 14;
  return { world: w, field: f, look: { sky: 'void', fog: 0, orbitStands: 82, sun: [0.5, 0.6, 0.4] } };
}

function frost() {
  const w = new World({ gaps: true, friction: 0.17, killY: -2.6, reach: 14 });
  w.add({ type: 'grid', pos: V(0, -0.8, 0), nx: 32, nz: 10, cell: 4, hh: 0.8, look: { s: 'ice', c: '#bfe8ff', field: 1 }, mask: () => true, ice: true });
  for (const s of [-1, 1]) {
    w.add({ type: 'box', pos: V(0, 3.2, s * 26.6), half: V(66, 1.2, 9), quat: qAxis(X, -s * 0.72), r: 0.5, look: { s: 'snow', c: '#eef7ff' } });
    w.box(0, 14, s * 33.6, 66, 9, 2, { s: 'snow', c: '#d6e9f8' });
  }
  crates(w, [[-20, 0, 9, 1.7, 1.9, 1.7], [20, 0, -9, 1.7, 1.9, 1.7], [0, 0, 13, 2.4, 1.5, 1.4], [0, 0, -13, 2.4, 1.5, 1.4]], { s: 'iceblock', c: '#9fdcff' });
  const f = new FlatField(w, 50, 17); f.top = 3;
  return { world: w, field: f, look: { sky: 'aurora', fog: 0.0035, water: -2.2, stands: [[0, 24, 46, 120, 0, 4], [0, 24, -46, 120, Math.PI, 4]], sun: [0.3, 0.55, 0.5], snow: 1 } };
}

function collapse() {
  const w = new World({ gaps: true, killDist: 26, reach: 11 });
  const g = w.add({ type: 'grid', pos: V(0, -1.2, 0), nx: 26, nz: 9, cell: 5, hh: 1.2, look: { s: 'tile', c: '#6b4a5e', field: 1 }, mask: () => true, fall: true });
  crates(w, [[-22, 0, 8, 1.6, 1.7, 1.6], [22, 0, -8, 1.6, 1.7, 1.6]], { s: 'metal', c: '#8f5b3a' });
  const r = rng(77);
  let acc = 0;
  w.tick = (dt, ctx) => {
    for (let i = 0; i < g.state.length; i++) if (g.state[i] === 2 && (g.timer[i] -= dt) <= 0) { g.state[i] = 3; ctx?.emit?.('tilefall', { cell: i }); }
    if (!ctx || ctx.phase !== 'live') return;
    acc += dt;
    if (acc < 3.2) return;
    acc = 0;
    let gone = 0; for (const s of g.state) if (s >= 2) gone++;
    if (gone > g.state.length * 0.42) return;
    for (let k = 0; k < 3; k++) {
      const ix = r.int(3, g.nx - 4), iz = r.int(0, g.nz - 1), id = iz * g.nx + ix;
      if (g.state[id] >= 2) continue;
      let col = 0; for (let z = 0; z < g.nz; z++) if (g.state[z * g.nx + ix] < 2) col++;
      if (col <= 4) continue; // always leave a way through
      g.state[id] = 2; g.timer[id] = 2.6;
    }
  };
  w.regrow = () => { for (let i = 0; i < g.state.length; i++) if (g.state[i] >= 2) g.state[i] = 0; };
  const f = new FlatField(w, 50, 18); f.top = 6;
  return { world: w, field: f, look: { sky: 'blackhole', fog: 0, orbitStands: 84, sun: [-0.5, 0.5, 0.5] } };
}

function tunnel(L, hz, H, look, wall) {
  const w = new World({ reach: 12, blend: 1.5 });
  w.box(0, -3, 0, L + 16, 3, hz + 3, { ...look, field: 1 });
  w.box(0, H + 3, 0, L + 16, 3, hz + 3, { ...look, field: 1 });
  for (const s of [-1, 1]) {
    w.box(0, H / 2, s * (hz + 3), L + 16, H / 2 + 3, 3, { ...wall, field: 1 });
    w.box(s * (L + 15), H / 2, 0, 3, H / 2 + 3, hz + 3, { ...wall, field: 1 });
  }
  return w;
}

function blackout() {
  const w = tunnel(50, 16, 17, { s: 'grid', c: '#12141f' }, { s: 'grid', c: '#0f1119' });
  for (const [x, z] of [[-28, 7], [-14, -8], [0, 0], [14, 8], [28, -7]]) w.box(x, 8.5, z, 1.5, 9, 1.5, { s: 'grid', c: '#191c2c' });
  crates(w, [[-20, 0, -11, 2, 1.6, 2], [20, 0, 11, 2, 1.6, 2], [-7, 0, 11, 1.6, 2, 1.6], [7, 0, -11, 1.6, 2, 1.6]], { s: 'grid', c: '#22263a' });
  const f = new FlatField(w, 50, 14); f.top = 14;
  return { world: w, field: f, look: { sky: 'black', fog: 0.012, dark: 1, indoor: 1, sun: [0.2, 1, 0.1] } };
}

function core() {
  const w = new World({ reach: 22, killDist: 200, blend: 1.6 });
  w.add({ type: 'hollow', pos: V(), R: 38, look: { s: 'corerock', c: '#7c3a2c', field: 1 } });
  w.sphere(0, 0, 0, 5.5, { s: 'lava', c: '#ffb347', glow: 1 });
  w.add({ type: 'rev', pos: V(), quat: qAxis(Z, Math.PI / 2), R: 22, hw: 0.8, hh: 2.6, r: 0.4, look: { s: 'metal', c: '#5a6f8f', neon: 1 } });
  const r = rng(12);
  for (let i = 0; i < 9; i++) radialBox(w, 38, 0.8 + r() * 1.5, i / 9 * Math.PI * 2 + r() * 0.3, 1.5 + r(), 2 + r() * 1.6, 1.5 + r(), { s: 'crystal', c: '#ff6d5a', glow: 0.35 }, { breakable: true }, true);
  return { world: w, field: new PolarField(w, 38, true), look: { sky: 'black', fog: 0.002, indoor: 1, coreLight: 1, sun: [0, 1, 0] } };
}

function zenith() {
  const w = new World({ reach: 18, killDist: 90, blend: 1.3 });
  w.sphere(0, 0, 0, 33, { s: 'plaza', c: '#3d57a8', field: 1 });
  const T = [[1.05, 0.55, 3.6, 10, 3.6], [1.9, -0.62, 3.6, 10, 3.6], [1.57, 0.02, 3, 13, 3], [1.2, -1.7, 4, 8, 4], [2.0, 1.75, 4, 8, 4], [1.57, 3.14, 4.4, 11, 4.4]];
  for (const [th, ph, a, b, c] of T) radialBox(w, 33, th, ph, a, b, c, { s: 'tower', c: '#4b3c8f', windows: 1, neon: 1 });
  for (const [th, ph] of [[0.75, 0.5], [2.4, -0.4], [0.9, 2.6], [2.2, 3.6], [1.3, 1.1], [1.8, 4.6]]) radialBox(w, 33, th, ph, 1.8, 1.8, 1.8, { s: 'metal', c: '#c9a13b' }, { breakable: true });
  w.add({ type: 'rev', pos: V(), quat: qAxis(X, Math.PI / 2), R: 68, hw: 1.2, hh: 8, r: 0.6, look: { s: 'halo', c: '#dfe6ff', neon: 1, field: 1 } });
  const f = new PolarField(w, 33); f.halo = 65.9;
  return { world: w, field: f, look: { sky: 'space', fog: 0, orbitStands: 92, sun: [0.25, 0.75, 0.6] } };
}

function cistern() {
  const w = new World({ reach: 14, blend: 1.2 });
  w.add({ type: 'tube', pos: V(), R: 13, look: { s: 'brick', c: '#4f7a70', field: 1, L: 58 } });
  for (const s of [-1, 1]) w.box(s * 55, 0, 0, 4, 14, 14, { s: 'metal', c: '#38504c', field: 1 });
  crates(w, [], {});
  for (const [x, a] of [[-18, 0.5], [18, 3.6], [0, 2]]) w.add({ type: 'box', pos: V(x, Math.cos(a) * -11.4, Math.sin(a) * 11.4), quat: qAxis(X, -a), half: V(1.6, 1.8, 1.6), r: 0.3, breakable: true, look: { s: 'metal', c: '#a86a3a' } });
  const f = new FlatField(w, 40, 9); f.top = -2;
  return { world: w, field: f, look: { sky: 'black', fog: 0.008, indoor: 1, tubeLights: 1, sun: [0.2, 1, 0.3] } };
}

function well() {
  const w = new World({ reach: 9, blend: 1.3, killDist: 200 });
  w.sphere(0, 0, 0, 15, { s: 'plaza', c: '#8a4fd0', field: 1 });
  w.add({ type: 'hollow', pos: V(), R: 29, look: { s: 'corerock', c: '#2d5a7c', field: 1 } });
  return { world: w, field: new PolarField(w, 15, false, 0.4), look: { sky: 'black', fog: 0.002, indoor: 1, wellLight: 1, sun: [0, 1, 0] } };
}

function vault() {
  const w = tunnel(40, 14, 13, { s: 'plaza', c: '#7a6428' }, { s: 'metal', c: '#4a4152' });
  for (let i = 0; i < 4; i++) w.box(-24 + i * 16, 6.5, 0, 1.4, 7, 1.8, { s: 'billboard', c: '#ffd24a', glow: 0.7 }, { move: (p, t) => { p.pos.z = Math.sin(t * 0.8 + i * 1.7) * 9; } });
  const f = new FlatField(w, 40, 12); f.top = 9;
  return { world: w, field: f, look: { sky: 'black', fog: 0.006, indoor: 1, tubeLights: 1, sun: [0.3, 1, 0.2] } };
}

/** Last Team Standing: a disc of tiles whose rim keeps falling away. */
function crown() {
  const w = new World({ gaps: true, killDist: 24, reach: 11 });
  const n = 23, c = 4, mid = (n - 1) / 2;
  const g = w.add({ type: 'grid', pos: V(0, -1.2, 0), nx: n, nz: n, cell: c, hh: 1.2, look: { s: 'tile', c: '#3f4a86' }, mask: (x, z) => Math.hypot(x - mid, z - mid) <= mid + 0.2, fall: true });
  crates(w, [[12, 0, 12, 1.8, 1.8, 1.8], [-12, 0, 12, 1.8, 1.8, 1.8], [12, 0, -12, 1.8, 1.8, 1.8], [-12, 0, -12, 1.8, 1.8, 1.8]], { s: 'metal', c: '#c9793b' });
  w.box(0, 5, 0, 2.5, 5.5, 2.5, { s: 'tower', c: '#6a3ca0', windows: 1, neon: 1 });
  w.radius = mid * c;
  w.shrinkTo = (R) => { w.radius = R; for (let i = 0; i < g.state.length; i++) if (g.state[i] < 2) { const d = Math.hypot(i % n - mid, ((i / n) | 0) - mid) * c; if (d > R) { g.state[i] = 2; g.timer[i] = 2 + (i * 7 % 10) * 0.12; } } };
  w.tick = (dt, ctx) => { for (let i = 0; i < g.state.length; i++) if (g.state[i] === 2 && (g.timer[i] -= dt) <= 0) { g.state[i] = 3; ctx?.emit?.('tilefall', { cell: i }); } };
  const f = new FlatField(w, 40, 40); f.top = 14;
  return { world: w, field: f, look: { sky: 'space', fog: 0, orbitStands: 78, sun: [0.4, 0.7, 0.4] } };
}

export const STADIUMS = {
  neon: { name: 'Neon Heights', blurb: 'Rooftop to rooftop over a forty-storey drop. Sliding billboards are the only bridges.', tag: 'Skyscraper jumps', build: neon, col: '#ff3fa4', home: 'Halogen' },
  marble: { name: 'The Marble', blurb: 'A planet you can lap in fifteen seconds. Throw over the horizon.', tag: 'Tiny planet', build: marble, col: '#3fd79a', home: 'Pell' },
  overdrive: { name: 'Overdrive', blurb: 'Six carriages at three hundred miles an hour. Jump into the wind and it takes you.', tag: 'Moving train', build: overdrive, col: '#ffb02e', home: 'Dustline' },
  zero: { name: 'Zero Point', blurb: 'Low gravity, floating islands, launch pads. Miss and you drift forever.', tag: 'Low gravity', build: zero, col: '#9a86ff', home: 'Lagrange Four' },
  frost: { name: 'Frostbite', blurb: 'Nobody stops quickly here. Big tackles crack the ice, and the water is right there.', tag: 'Cracking ice', build: frost, col: '#8fe3ff', home: 'Vostok Lake' },
  collapse: { name: 'The Collapse', blurb: 'The field is falling into a black hole, one tile at a time.', tag: 'Vanishing field', build: collapse, col: '#ff6a3d', home: 'Event Horizon' },
  blackout: { name: 'Blackout', blurb: 'No floodlights. You see the players, the ball, and nothing else.', tag: 'Lights out', build: blackout, col: '#46ffd2', home: 'Umbra' },
  core: { name: 'The Core', blurb: 'Inside a hollow planet. The other team is on your ceiling.', tag: 'Hollow world', build: core, col: '#ff8a4a', home: 'Mantle City' },
  zenith: { name: 'The Zenith', blurb: 'A city-planet under a halo, and a hundred thousand fans in open space. The final is played here.', tag: 'Championship', build: zenith, col: '#ffd84a', home: 'Deep Orbit' },
  lot: { name: 'The Lot', blurb: 'Cracked concrete behind the Slab apartments. Where it starts.', tag: 'Streetball', build: lot, col: '#ff9a5a', street: 1, home: 'The Slabs' },
  cistern: { name: 'The Cistern', blurb: 'A drained water main. All of it is floor.', tag: 'Underground', build: cistern, col: '#58d6b0', street: 1, secret: 1, home: 'Below Fifth' },
  well: { name: 'The Well', blurb: 'A small moon someone hid inside a bigger one.', tag: 'Underground', build: well, col: '#b77bff', street: 1, secret: 1, home: 'Unknown' },
  vault: { name: 'The Vault', blurb: 'A bank that went out of business. The pillars still move.', tag: 'Underground', build: vault, col: '#ffd24a', street: 1, secret: 1, home: 'First Orbital' },
  crown: { name: 'The Crown', blurb: 'Eight teams. The edge keeps getting closer.', tag: 'Last Team Standing', build: crown, col: '#ffd84a', hidden: 1, home: 'Deep Orbit' },
};
export function buildStadium(id, opts) { const s = STADIUMS[id].build(opts); s.id = id; s.info = STADIUMS[id]; return s; }
export { PolarField, FlatField, radialBox };
