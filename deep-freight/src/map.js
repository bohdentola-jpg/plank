// Floor plans. Everything comes from a seed, so every player builds the same floor from one number.
import { PROP_SIZE } from './sizes.js';
import { THEMES } from './data.js';
export const SOLID = 0, FLOOR = 1, CRACK = 2, LIFT = 3, SW = 14, SH = 12, PAD = 4;
export function dice(seed) { let a = seed >>> 0; const r = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; r.int = (a, b) => a + Math.floor(r() * (b - a + 1)); r.pick = (l) => l[Math.floor(r() * l.length)]; return r; }

export function makeMap({ seed, theme, cols, rows, kind }) {
  const R = dice(seed);
  if (kind === 'none') return finish({ W: 11, H: 11, theme, kind, rooms: [], props: [], secrets: [], cab: null }, (set) => { for (let z = 3; z < 8; z++) for (let x = 3; x < 8; x++) set(x, z, LIFT); }, { x: 5, z: 5 });
  const W = cols * SW + PAD * 2, H = rows * SH + PAD * 2 + 5, grid = new Uint8Array(W * H), rooms = [];
  const set = (x, z, v) => { grid[z * W + x] = v; };
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const cx = PAD + c * SW + 6, cz = PAD + r * SH + 5, m = { cx, cz, c, r, x0: cx - R.int(3, 5), x1: cx + R.int(3, 5), z0: cz - R.int(3, 4), z1: cz + R.int(3, 4) };
    for (let z = m.z0; z <= m.z1; z++) for (let x = m.x0; x <= m.x1; x++) set(x, z, FLOOR); rooms.push(m);
  }
  // join them all up, then add some loops so there is always another way round
  const edges = []; rooms.forEach((a, i) => { if (a.c < cols - 1) edges.push([i, i + 1]); if (a.r < rows - 1) edges.push([i, i + cols]); });
  for (let i = edges.length - 1; i > 0; i--) { const j = R.int(0, i); [edges[i], edges[j]] = [edges[j], edges[i]]; }
  const root = rooms.map((_, i) => i), find = (i) => (root[i] === i ? i : (root[i] = find(root[i])));
  for (const [i, j] of edges) {
    const a = find(i), b = find(j), loop = a === b; if (loop && R() > .4) continue; root[a] = b;
    const p = rooms[i], q = rooms[j], wide = R() < .22 ? 3 : R() < .3 ? 2 : 1; // some neighbours run together into long halls
    for (let x = p.cx; x <= q.cx; x++) for (let z = p.cz; z <= q.cz; z++) for (let k = -wide; k <= wide; k++) p.cx === q.cx ? set(x + k, z, FLOOR) : set(x, z + k, FLOOR);
  }
  const start = (rows - 1) * cols + R.int(0, cols - 1), s = rooms[start], top = PAD + rows * SH + 1;
  for (let z = s.cz; z < top; z++) for (let k = -1; k <= 1; k++) set(s.cx + k, z, FLOOR);
  for (let z = top; z < top + 5; z++) for (let k = -2; k <= 2; k++) set(s.cx + k, z, LIFT);
  s.start = true;
  // a hidden 3x3 room behind one cracked block
  const secrets = [], at = (x, z) => (x < 1 || z < 1 || x >= W - 1 || z >= H - 1 ? -1 : grid[z * W + x]), most = kind === 'code' ? 0 : 1 + (rooms.length > 8) + (rooms.length > 17);
  for (let n = 0; n < 900 && secrets.length < most; n++) {
    const m = R.pick(rooms), [dx, dz] = R.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]), x = dx ? (dx > 0 ? m.x1 + 1 : m.x0 - 1) : R.int(m.x0 + 1, m.x1 - 1), z = dz ? (dz > 0 ? m.z1 + 1 : m.z0 - 1) : R.int(m.z0 + 1, m.z1 - 1);
    if (m.start) continue; let ok = at(x - dx, z - dz) === FLOOR;
    for (let a = 0; a <= 4 && ok; a++) for (let b = -2; b <= 2; b++) if (at(x + dx * a + dz * b, z + dz * a + dx * b) !== SOLID) ok = false;
    if (!ok) continue; set(x, z, CRACK); for (let a = 1; a <= 3; a++) for (let b = -1; b <= 1; b++) set(x + dx * a + dz * b, z + dz * a + dx * b, FLOOR);
    secrets.push({ x: x + .5, z: z + .5, cx: x + dx * 2 + .5, cz: z + dz * 2 + .5, open: false });
  }
  const props = [], sizes = PROP_SIZE[THEMES[theme]?.props || theme] || PROP_SIZE.office;
  for (const m of rooms) {
    const want = R.int(4, 8); for (let n = 0, k = 0; n < 60 && k < want; n++) {
      const i = R.int(0, sizes.length - 1), rot = R.int(0, 3), [w, d] = rot % 2 ? [sizes[i][1], sizes[i][0]] : sizes[i], wall = R() < .65, side = R.int(0, 3), X0 = m.x0, X1 = m.x1 + 1, Z0 = m.z0, Z1 = m.z1 + 1;
      let x = X0 + w / 2 + R() * (X1 - X0 - w), z = Z0 + d / 2 + R() * (Z1 - Z0 - d); if (wall) { if (side === 0) x = X0 + w / 2 + .03; if (side === 1) x = X1 - w / 2 - .03; if (side === 2) z = Z0 + d / 2 + .03; if (side === 3) z = Z1 - d / 2 - .03; }
      if (Math.abs(x - m.cx - .5) < w / 2 + 1.5 || Math.abs(z - m.cz - .5) < d / 2 + 1.5) continue; // the middle of every room stays clear, so nothing can seal it
      if (secrets.some((s) => Math.hypot(x - s.x, z - s.z) < 2.6)) continue;
      if (props.some((p) => Math.abs(p.x - x) < (p.w + w) / 2 + .9 && Math.abs(p.z - z) < (p.d + d) / 2 + .9)) continue;
      props.push({ i, x, z, rot, w, d, h: sizes[i][2], dead: false }); k++;
    }
  }
  return finish({ W, H, theme, kind, rooms, props, secrets, start, cab: { x0: s.cx - 2, x1: s.cx + 3, z0: top, z1: top + 5 }, grid }, null, { x: s.cx, z: top + 2 });
}
function finish(m, carve, home) {
  m.grid ||= new Uint8Array(m.W * m.H); carve?.((x, z, v) => { m.grid[z * m.W + x] = v; });
  m.home = { x: home.x + .5, z: home.z + .5 }; m.near = Array(m.W * m.H); m.props.forEach((p, i) => eachCell(m, p, 0, (c) => (m.near[c] ||= []).push(i))); block(m); return m;
}
function eachCell(m, p, shrink, f) { const sx = Math.min(shrink, p.w / 2 - .001), sz = Math.min(shrink, p.d / 2 - .001); for (let z = Math.floor(p.z - p.d / 2 + sz); z <= Math.floor(p.z + p.d / 2 - sz); z++) for (let x = Math.floor(p.x - p.w / 2 + sx); x <= Math.floor(p.x + p.w / 2 - sx); x++) if (x >= 0 && z >= 0 && x < m.W && z < m.H) f(z * m.W + x); }
// which cells furniture covers: 1 blocks walking, 2 also blocks sight
export function block(m) { m.cover = new Uint8Array(m.W * m.H); for (const p of m.props) if (!p.dead) { eachCell(m, p, .12, (c) => { m.cover[c] ||= 1; }); if (p.h > 1.5 && Math.min(p.w, p.d) > .6) eachCell(m, p, .3, (c) => { m.cover[c] = 2; }); } }
export const cell = (m, x, z) => (x < 0 || z < 0 || x >= m.W || z >= m.H ? SOLID : m.grid[Math.floor(z) * m.W + Math.floor(x)]);
export const open = (m, x, z) => { const c = cell(m, x, z); return c === FLOOR || c === LIFT; };
export const inLift = (m, x, z) => cell(m, x, z) === LIFT;
export function clear(m, x0, z0, x1, z1) { // can you see from here to there
  const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / .25); for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; if (!open(m, x, z) || m.cover[Math.floor(z) * m.W + Math.floor(x)] === 2) return false; } return true;
}
// Push a circle out of walls and furniture. Returns the push direction, or null if it touched nothing.
export function collide(m, o, r, ghost) {
  let hx = 0, hz = 0; const box = (x0, z0, x1, z1) => {
    const nx = Math.max(x0, Math.min(x1, o.x)), nz = Math.max(z0, Math.min(z1, o.z)); let dx = o.x - nx, dz = o.z - nz; const q = dx * dx + dz * dz; if (q >= r * r) return;
    if (q > 1e-9) { const d = Math.sqrt(q); dx /= d; dz /= d; o.x = nx + dx * r; o.z = nz + dz * r; }
    else { const l = o.x - x0, e = x1 - o.x, t = o.z - z0, b = z1 - o.z, k = Math.min(l, e, t, b); dx = k === l ? -1 : k === e ? 1 : 0; dz = dx ? 0 : k === t ? -1 : 1; o.x += dx * (k + r); o.z += dz * (k + r); }
    hx += dx; hz += dz;
  };
  for (let pass = 0; pass < 2; pass++) {
    const X0 = Math.floor(o.x - r), X1 = Math.floor(o.x + r), Z0 = Math.floor(o.z - r), Z1 = Math.floor(o.z + r);
    // flat faces first, corners after, so sliding along a wall never catches on a seam
    for (const corner of [0, 1]) for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) { const c = Math.floor(o.x) !== x && Math.floor(o.z) !== z ? 1 : 0; if (c === corner && !open(m, x + .5, z + .5)) box(x, z, x + 1, z + 1); }
    if (!ghost) for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) for (const i of m.near[z * m.W + x] || []) { const p = m.props[i]; if (!p.dead) box(p.x - p.w / 2, p.z - p.d / 2, p.x + p.w / 2, p.z + p.d / 2); }
  }
  const l = Math.hypot(hx, hz); return l > 1e-6 ? { x: hx / l, z: hz / l } : null;
}
// Steps from every cell to one target: foes walk downhill on this.
export function field(m, x, z, { ghost = false, lift = false } = {}) {
  const f = new Int16Array(m.W * m.H).fill(-1), q = [Math.floor(z) * m.W + Math.floor(x)]; f[q[0]] = 0;
  for (let i = 0; i < q.length; i++) { const c = q[i]; for (const d of [1, -1, m.W, -m.W]) { const n = c + d; if (f[n] !== -1 || n < 0 || n >= f.length) continue; const g = m.grid[n]; if (g === SOLID || g === CRACK || (g === LIFT && !lift) || (!ghost && m.cover[n])) continue; f[n] = f[c] + 1; q.push(n); } }
  return f;
}
export function downhill(m, f, x, z) {
  const cx = Math.floor(x), cz = Math.floor(z), here = f[cz * m.W + cx]; let best = here < 0 ? 1e9 : here, out = null;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const v = f[(cz + dz) * m.W + cx + dx]; if (v === undefined || v < 0 || v >= best) continue; if (dx && dz && (f[cz * m.W + cx + dx] < 0 || f[(cz + dz) * m.W + cx] < 0)) continue; best = v; out = { x: cx + dx + .5, z: cz + dz + .5 }; }
  return out;
}
// Everywhere loot may lie: reachable, uncovered floor, by room.
export function spots(m) {
  const f = field(m, m.home.x, m.home.z, { lift: true }); return m.rooms.map((r) => { const l = []; for (let z = r.z0; z <= r.z1; z++) for (let x = r.x0; x <= r.x1; x++) if (f[z * m.W + x] > 0 && !m.cover[z * m.W + x]) l.push({ x: x + .5, z: z + .5, far: f[z * m.W + x] }); return l; });
}
// Stacks cargo at the back of the lift: big things first, on a 10 cm height map. Null if it will not all fit.
export function pack(list, size) {
  const nx = 40, nz = 19, hm = new Float32Array(nx * nz), out = new Map(), S = (e) => size(e), vol = (e) => { const s = S(e); return s[0] * s[1] * s[2]; };
  for (const e of [...list].sort((a, b) => vol(b) - vol(a) || a.id - b.id)) {
    const [w0, d0, h0] = S(e); let best = null; for (const rot of [0, 1]) { const w = Math.max(1, Math.min(nx, Math.ceil((rot ? d0 : w0) * 10))), d = Math.max(1, Math.min(nz, Math.ceil((rot ? w0 : d0) * 10)));
      for (let z = nz - d; z >= 0; z--) for (let x = 0; x <= nx - w; x++) { let h = 0; for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) if (hm[j * nx + i] > h) h = hm[j * nx + i]; const score = h * 10 - z * .12 + rot * .4 + Math.abs(x + w / 2 - nx / 2) * .05; if (h + h0 <= 2.6 && (!best || score < best.score)) best = { score, x, z, w, d, h, rot }; } }
    if (!best) return null; for (let j = best.z; j < best.z + best.d; j++) for (let i = best.x; i < best.x + best.w; i++) hm[j * nx + i] = best.h + h0;
    out.set(e.id, { x: -2 + (best.x + best.w / 2) / 10, y: best.h, z: (best.z + best.d / 2) / 10, a: Math.PI + best.rot * Math.PI / 2 });
  }
  return out;
}
