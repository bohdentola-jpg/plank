// Floor plans. Everything comes from a seed, so every player builds the same floor from one number.
import { SOLID, FLOOR, CRACK, LIFT, GAP, WET, ICE, RAIL, draw } from './plans.js';
export * from './plans.js';
const walkable = (c) => c === FLOOR || c === LIFT || c >= WET;

export function makeMap({ seed, theme, cols, rows, kind }) {
  if (kind === 'none') return finish({ W: 11, H: 11, theme, kind, rooms: [], props: [], secrets: [], cab: null, vents: [], tracks: [] }, (set) => { for (let z = 3; z < 8; z++) for (let x = 3; x < 8; x++) set(x, z, LIFT); }, { x: 5, z: 5 });
  const { W, H, R, grid, alt, rooms: zones, want, vents, tracks, sizes, cx, top } = draw({ seed, theme, cols, rows, kind }), at = (x, z) => (x < 1 || z < 1 || x >= W - 1 || z >= H - 1 ? -1 : grid[z * W + x]), home = { x: cx, z: top + 2 };
  // anything you cannot walk to is not there
  const reach = field({ W, H, grid, cover: new Uint8Array(W * H) }, cx, top + 2, { lift: true }); for (let c = 0; c < grid.length; c++) if (walkable(grid[c]) && reach[c] < 0) grid[c] = SOLID;
  // hidden 3x3 rooms, each behind one cracked block
  const secrets = [], most = kind === 'code' ? 0 : 1 + (cols * rows > 8) + (cols * rows > 17);
  for (let n = 0; n < 6000 && secrets.length < most; n++) {
    const [dx, dz] = R.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]), x = R.int(2, W - 3), z = R.int(2, H - 3); if (at(x, z) !== SOLID || at(x - dx, z - dz) !== FLOOR || reach[(z - dz) * W + x - dx] < 9) continue; let ok = true;
    for (let a = 0; a <= 4 && ok; a++) for (let b = -2; b <= 2; b++) if (at(x + dx * a + dz * b, z + dz * a + dx * b) !== (a === 4 && at(x + dx * a + dz * b, z + dz * a + dx * b) === -1 ? -1 : SOLID)) ok = false;
    if (!ok) continue; grid[z * W + x] = CRACK; for (let a = 1; a <= 3; a++) for (let b = -1; b <= 1; b++) grid[(z + dz * a + dx * b) * W + x + dx * a + dz * b] = FLOOR;
    secrets.push({ x: x + .5, z: z + .5, cx: x + dx * 2 + .5, cz: z + dz * 2 + .5, open: false });
  }
  // furniture: what the plan asked for first, then odds and ends, never closing off a way through
  const props = [], cover = new Uint8Array(W * H), free = (x, z) => walkable(at(x, z)) && !cover[z * W + x];
  const place = (i, x, z, rot, gap) => {
    rot = ((rot % 4) + 4) % 4; if (!sizes[i]) return false; const [w, d] = rot % 2 ? [sizes[i][1], sizes[i][0]] : sizes[i], p = { i, x, z, rot, w, d, h: sizes[i][2], dead: false }; if (Math.abs(x - cx - .5) < w / 2 + 2 && z > top - 4 - d / 2) return false; if (secrets.some((s) => Math.hypot(x - s.x, z - s.z) < 2.6)) return false;
    if (props.some((q) => Math.abs(q.x - x) < (q.w + w) / 2 + gap && Math.abs(q.z - z) < (q.d + d) / 2 + gap)) return false; const cells = []; let bad = false; eachCell({ W, H }, p, 0, (c) => { if (grid[c] !== FLOOR) bad = true; }); if (bad) return false; eachCell({ W, H }, p, .12, (c) => cells.push(c)); if (vents.some((v) => Math.abs(v.x - x) < (v.w + w) / 2 && Math.abs(v.z - z) < (v.d + d) / 2)) return false;
    // everything round it must still join up close by
    const was = cells.map((c) => cover[c]); for (const c of cells) cover[c] = 1; const xs = cells.map((c) => c % W), zs = cells.map((c) => Math.floor(c / W)), x0 = Math.min(...xs) - 3, x1 = Math.max(...xs) + 3, z0 = Math.min(...zs) - 3, z1 = Math.max(...zs) + 3, ring = []; for (let b = z0 + 2; b <= z1 - 2; b++) for (let a = x0 + 2; a <= x1 - 2; a++) if (free(a, b)) ring.push(b * W + a);
    if (ring.length) { const seen = new Set([ring[0]]), q = [ring[0]]; for (let k = 0; k < q.length; k++) for (const n of [q[k] + 1, q[k] - 1, q[k] + W, q[k] - W]) { const a = n % W, b = Math.floor(n / W); if (!seen.has(n) && a >= x0 && a <= x1 && b >= z0 && b <= z1 && free(a, b)) { seen.add(n); q.push(n); } } if (ring.some((c) => !seen.has(c))) { cells.forEach((c, k) => { cover[c] = was[k]; }); return false; } }
    props.push(p); return true;
  };
  for (const q of want) place(q.i, q.x, q.z, q.rot || 0, -.03);
  for (const m of zones) {
    const full = props.filter((p) => p.x > m.x0 && p.x < m.x1 + 1 && p.z > m.z0 && p.z < m.z1 + 1).length, n = Math.round((m.x1 - m.x0 + 1) * (m.z1 - m.z0 + 1) / 22) - full; for (let t = 0, k = 0; t < 30 && k < Math.min(5, n); t++) {
      const i = R.int(0, sizes.length - 1); let rot = R.int(0, 3), x, z; if (R() < .75) { // most things stand with their back to a wall
        const [w, d] = sizes[i], a = R.int(m.x0, m.x1), b = R.int(m.z0, m.z1), [dx, dz] = [[0, -1], [-1, 0], [0, 1], [1, 0]][rot]; if (at(a, b) !== FLOOR || at(a + dx, b + dz) !== SOLID) continue; x = a + .5 + (dx ? dx * (.5 - d / 2 - .03) : 0); z = b + .5 + (dz ? dz * (.5 - d / 2 - .03) : 0); void w;
      } else { x = m.x0 + R() * (m.x1 - m.x0 + 1); z = m.z0 + R() * (m.z1 - m.z0 + 1); } if (place(i, x, z, rot, .9)) k++; }
  }
  // the middle of a zone is its clearest spot nearest the centre
  const far = field({ W, H, grid, cover }, cx, top + 2, { lift: true }), rooms = []; for (const m of zones) { let best = null; for (let z = m.z0; z <= m.z1; z++) for (let x = m.x0; x <= m.x1; x++) { const c = z * W + x; if (far[c] > 0 && (grid[c] === FLOOR || grid[c] === ICE)) { const d = Math.hypot(x - (m.x0 + m.x1) / 2, z - (m.z0 + m.z1) / 2); if (!best || d < best.d) best = { x, z, d, far: far[c] }; } } if (best) rooms.push({ ...m, cx: best.x, cz: best.z, far: best.far, start: best.far < 9 }); }
  rooms.sort((a, b) => a.far - b.far)[0].start = true; if (rooms.every((r) => r.start)) rooms.at(-1).start = false; rooms.at(-1).rich = true;
  return finish({ W, H, theme, kind, rooms, props, secrets, vents: vents.filter((v) => at(Math.floor(v.x), Math.floor(v.z)) === FLOOR).map((v, i) => ({ ...v, p: i * 1.7 % VENT })), tracks, alt, cab: { x0: cx - 2, x1: cx + 3, z0: top, z1: top + 5 }, grid }, null, home);
}
// Dangers that run like clockwork, so nobody has to be told about them. t is the floor's own clock.
export const VENT = 5.5, CARS = 11;
export const ventAt = (v, t) => { const c = (t + v.p) % VENT; return c < 1.6 && t > 1.6 ? 1 : c > VENT - 1 ? .3 : 0; };
export function trainAt(k, t) { const c = (t + k.off) % k.every, run = (k.x1 - k.x0 + CARS * 2) / 19; return { warn: c > k.every - 2.6, x: c < run ? (k.dir > 0 ? k.x0 - CARS + c * 19 : k.x1 + CARS - c * 19) : null }; }
function finish(m, carve, home) {
  m.grid ||= new Uint8Array(m.W * m.H); carve?.((x, z, v) => { m.grid[z * m.W + x] = v; });
  m.home = { x: home.x + .5, z: home.z + .5 }; m.near = Array(m.W * m.H); m.wet = m.grid.reduce((n, c) => n + (c === WET), 0); m.props.forEach((p, i) => eachCell(m, p, 0, (c) => (m.near[c] ||= []).push(i))); block(m); return m;
}
function eachCell(m, p, shrink, f) { const sx = Math.min(shrink, p.w / 2 - .001), sz = Math.min(shrink, p.d / 2 - .001); for (let z = Math.floor(p.z - p.d / 2 + sz); z <= Math.floor(p.z + p.d / 2 - sz); z++) for (let x = Math.floor(p.x - p.w / 2 + sx); x <= Math.floor(p.x + p.w / 2 - sx); x++) if (x >= 0 && z >= 0 && x < m.W && z < m.H) f(z * m.W + x); }
// which cells furniture covers: 1 blocks walking, 2 also blocks sight
export function block(m) { m.cover = new Uint8Array(m.W * m.H); for (const p of m.props) if (!p.dead) { eachCell(m, p, .12, (c) => { m.cover[c] ||= 1; }); if (p.h > 1.5 && Math.min(p.w, p.d) > .6) eachCell(m, p, .3, (c) => { m.cover[c] = 2; }); } }
export const cell = (m, x, z) => (x < 0 || z < 0 || x >= m.W || z >= m.H ? SOLID : m.grid[Math.floor(z) * m.W + Math.floor(x)]);
export const open = (m, x, z) => walkable(cell(m, x, z)), see = (m, x, z) => { const c = cell(m, x, z); return c !== SOLID && c !== CRACK; };
export const inLift = (m, x, z) => cell(m, x, z) === LIFT;
export function clear(m, x0, z0, x1, z1) { // can you see from here to there
  const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / .25); for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; if (!see(m, x, z) || m.cover[Math.floor(z) * m.W + Math.floor(x)] === 2) return false; } return true;
}
// Push a circle out of walls and furniture. Returns the push direction, or null if it touched nothing.
export function collide(m, o, r, ghost, over) { // over: high enough to cross a gap
  let hx = 0, hz = 0; const box = (x0, z0, x1, z1) => {
    const nx = Math.max(x0, Math.min(x1, o.x)), nz = Math.max(z0, Math.min(z1, o.z)); let dx = o.x - nx, dz = o.z - nz; const q = dx * dx + dz * dz; if (q >= r * r) return;
    if (q > 1e-9) { const d = Math.sqrt(q); dx /= d; dz /= d; o.x = nx + dx * r; o.z = nz + dz * r; }
    else { const l = o.x - x0, e = x1 - o.x, t = o.z - z0, b = z1 - o.z, k = Math.min(l, e, t, b); dx = k === l ? -1 : k === e ? 1 : 0; dz = dx ? 0 : k === t ? -1 : 1; o.x += dx * (k + r); o.z += dz * (k + r); }
    hx += dx; hz += dz;
  };
  for (let pass = 0; pass < 2; pass++) {
    const X0 = Math.floor(o.x - r), X1 = Math.floor(o.x + r), Z0 = Math.floor(o.z - r), Z1 = Math.floor(o.z + r);
    // flat faces first, corners after, so sliding along a wall never catches on a seam
    for (const corner of [0, 1]) for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) { const c = Math.floor(o.x) !== x && Math.floor(o.z) !== z ? 1 : 0; if (c === corner && !open(m, x + .5, z + .5) && !(over && cell(m, x + .5, z + .5) === GAP)) box(x, z, x + 1, z + 1); }
    if (!ghost) for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) for (const i of m.near[z * m.W + x] || []) { const p = m.props[i]; if (!p.dead) box(p.x - p.w / 2, p.z - p.d / 2, p.x + p.w / 2, p.z + p.d / 2); }
  }
  const l = Math.hypot(hx, hz); return l > 1e-6 ? { x: hx / l, z: hz / l } : null;
}
// Steps from every cell to one target: foes walk downhill on this.
export function field(m, x, z, { ghost = false, lift = false } = {}) {
  const f = new Int16Array(m.W * m.H).fill(-1), q = [Math.floor(z) * m.W + Math.floor(x)]; f[q[0]] = 0;
  for (let i = 0; i < q.length; i++) { const c = q[i]; for (const d of [1, -1, m.W, -m.W]) { const n = c + d; if (f[n] !== -1 || n < 0 || n >= f.length) continue; const g = m.grid[n]; if (g === SOLID || g === CRACK || g === GAP || (g === LIFT && !lift) || (!ghost && m.cover[n])) continue; f[n] = f[c] + 1; q.push(n); } }
  return f;
}
export function downhill(m, f, x, z) {
  const cx = Math.floor(x), cz = Math.floor(z), here = f[cz * m.W + cx]; let best = here < 0 ? 1e9 : here, out = null;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const v = f[(cz + dz) * m.W + cx + dx]; if (v === undefined || v < 0 || v >= best) continue; if (dx && dz && (f[cz * m.W + cx + dx] < 0 || f[(cz + dz) * m.W + cx] < 0)) continue; best = v; out = { x: cx + dx + .5, z: cz + dz + .5 }; }
  return out;
}
// Everywhere loot may lie: reachable, uncovered floor, by room.
export function spots(m) {
  const f = field(m, m.home.x, m.home.z, { lift: true }); return m.rooms.map((r) => { const l = []; for (let z = r.z0; z <= r.z1; z++) for (let x = r.x0; x <= r.x1; x++) if (f[z * m.W + x] > 0 && !m.cover[z * m.W + x] && m.grid[z * m.W + x] < RAIL) l.push({ x: x + .5, z: z + .5, far: f[z * m.W + x] }); return l; });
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
