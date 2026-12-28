// Layout checks for battle stages (node, no browser):
//  - z-fighting: rendered faces that share a plane and facing and overlap
//  - interpenetrating solids (one solid poking into another)
//  - nav: every standable area reachable by bots from both spawns
//  - spawn decks flat and clear, key mode points reachable
//   node chroma2/tools/stagecheck.mjs [stage ...] [--verbose]
// smoke.mjs imports checkStage() for its pass/fail subset.
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
register('./three-loader.mjs', import.meta.url);
const THREE = await import('three');
const { PaintSystem } = await import('../src/world/paint.js');
const { NavGrid } = await import('../src/actors/bot.js');
const { stageInfo, stageLevel, STAGE_IDS } = await import('../src/world/stage.js');

const r3 = (v) => Math.round(v * 1000) / 1000;
function inPoly([x, y], poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Rendered faces sharing a plane + facing with a real overlap -> z-fighting
export function zFights(level) {
  const groups = new Map();
  for (const s of level.solids) for (const f of s.faces) {
    if (!f.poly) continue;
    const n = f.n, d = n.dot(f.origin);
    const key = `${r3(n.x)},${r3(n.y)},${r3(n.z)},${(Math.round(d * 100) / 100).toFixed(2)}`;
    // 2D rect in a plane basis
    const ax = Math.abs(n.x) > 0.9 ? ['z', 'y'] : Math.abs(n.y) > 0.9 ? ['x', 'z'] : Math.abs(n.z) > 0.9 ? ['x', 'y'] : null;
    if (!ax) continue;
    const pts = f.poly.map(([a, b]) => f.origin.clone().addScaledVector(f.u, a).addScaledVector(f.v, b));
    const rect = [Math.min(...pts.map((p) => p[ax[0]])), Math.min(...pts.map((p) => p[ax[1]])), Math.max(...pts.map((p) => p[ax[0]])), Math.max(...pts.map((p) => p[ax[1]]))];
    const poly = pts.map((p) => [p[ax[0]], p[ax[1]]]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ s, f, rect, poly, tri: f.poly.length === 3 });
  }
  const out = [];
  for (const list of groups.values()) {
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (a.s === b.s) continue;
      const ox = Math.min(a.rect[2], b.rect[2]) - Math.max(a.rect[0], b.rect[0]);
      const oy = Math.min(a.rect[3], b.rect[3]) - Math.max(a.rect[1], b.rect[1]);
      if (!(ox > 0.02 && oy > 0.02 && ox * oy > 0.01)) continue;
      let area = ox * oy;
      if (a.tri || b.tri) { // ramp side triangles: measure the real overlap by sampling
        const x0 = Math.max(a.rect[0], b.rect[0]), y0 = Math.max(a.rect[1], b.rect[1]);
        let n = 0;
        for (let i = 0; i < 12; i++) for (let k = 0; k < 12; k++) { const p = [x0 + (i + 0.5) / 12 * ox, y0 + (k + 0.5) / 12 * oy]; if (inPoly(p, a.poly) && inPoly(p, b.poly)) n++; }
        area *= n / 144;
      }
      if (area > 0.01) out.push({ a: a.s, b: b.s, face: a.f.name, area });
    }
  }
  return out;
}

// Solids whose volumes overlap (beyond touching): either one pokes into the other
export function overlaps(level, minDepth = 0.07) {
  const out = [];
  const S = level.solids.filter((s) => s.collide || s.render);
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
    const a = S[i], b = S[j];
    const dx = Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x);
    const dy = Math.min(a.max.y, b.max.y) - Math.max(a.min.y, b.min.y);
    const dz = Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z);
    if (dx <= minDepth || dy <= minDepth || dz <= minDepth) continue;
    // ramps are wedges: only count when the other solid reaches below the slope
    if (a.type === 'ramp' || b.type === 'ramp') {
      const rp = a.type === 'ramp' ? a : b, o = rp === a ? b : a;
      const cx = (Math.max(a.min.x, b.min.x) + Math.min(a.max.x, b.max.x)) / 2, cz = (Math.max(a.min.z, b.min.z) + Math.min(a.max.z, b.max.z)) / 2;
      let low = Infinity;
      for (const [x, z] of [[Math.max(a.min.x, b.min.x), Math.max(a.min.z, b.min.z)], [Math.min(a.max.x, b.max.x), Math.min(a.max.z, b.max.z)], [cx, cz]]) low = Math.min(low, level.topAt(rp, x, z));
      if (o.min.y >= low - minDepth) continue;
    }
    out.push({ a, b, depth: Math.min(dx, dy, dz) });
  }
  return out;
}

// Bot reachability over the multi-layer nav grid
export function navReach(nav, from) {
  const N = nav.N, W = nav.w;
  const seen = new Uint8Array(N * nav.L);
  const start = nav.idxAt(from.x, from.y, from.z);
  if (!nav.walkable(start)) return { seen, start: -1 };
  const q = [start]; seen[start] = 1;
  while (q.length) {
    const k = q.pop();
    const c = k % N, i = c % W, j = Math.floor(c / W);
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ii = i + di, jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= W || jj >= nav.h) continue;
      const n = nav.into(k, jj * W + ii);
      if (n >= 0 && !seen[n] && nav.step(k, n) >= 0) { seen[n] = 1; q.push(n); }
    }
  }
  return { seen, start };
}

// Connected groups of walkable nodes no bot can reach
export function islands(nav, seen) {
  const N = nav.N, W = nav.w, M = N * nav.L;
  const lab = new Int32Array(M).fill(-1);
  const out = [];
  for (let k = 0; k < M; k++) {
    if (!nav.walkable(k) || seen[k] || lab[k] >= 0) continue;
    const q = [k]; lab[k] = out.length;
    const nodes = [];
    while (q.length) {
      const a = q.pop(); nodes.push(a);
      const c = a % N, i = c % W, j = Math.floor(c / W);
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ii = i + di, jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= W || jj >= nav.h) continue;
        const cc = jj * W + ii;
        for (let l = 0; l < nav.count[cc]; l++) {
          const b = l * N + cc;
          if (seen[b] || lab[b] >= 0 || Math.abs(nav.hgt[b] - nav.hgt[a]) > 0.3) continue;
          lab[b] = out.length; q.push(b);
        }
      }
    }
    const p = new THREE.Vector3();
    const c = nodes.reduce((acc, n) => acc.add(nav.center(n, p)), new THREE.Vector3()).divideScalar(nodes.length);
    out.push({ size: nodes.length, at: [+c.x.toFixed(1), +c.y.toFixed(2), +c.z.toFixed(1)], render: nodes.some((n) => nav.solid[n]?.render && !nav.solid[n]?.perch) });
  }
  return out.sort((a, b) => b.size - a.size);
}

const label = (s) => `${s.type} [${[s.min.x, s.min.y, s.min.z].map((v) => +v.toFixed(2))}]..[${[s.max.x, s.max.y, s.max.z].map((v) => +v.toFixed(2))}]`;

// Full check of one stage. Returns { errors: [], warnings: [], info: {} }
export function checkStage(id) {
  const d = stageInfo(id);
  const errors = [], warnings = [], info = {};
  const paint = new PaintSystem({ size: 2048, tpm: 8 });
  const lvl = stageLevel(d, paint);
  paint.finalize();
  info.solids = lvl.solids.length;
  info.faces = paint.faces.length;
  info.tpm = paint.tpm;
  info.floorM2 = Math.round(paint.floorTotal / (paint.tpm * paint.tpm));
  info.size = `${d.half.maxX - d.half.minX} x ${d.half.maxZ - d.half.minZ}`;
  for (const z of zFights(lvl)) errors.push(`z-fighting ${z.face} faces (${z.area.toFixed(2)} m2): ${label(z.a)} / ${label(z.b)}`);
  for (const o of overlaps(lvl)) warnings.push(`solids overlap by ${o.depth.toFixed(2)} m: ${label(o.a)} / ${label(o.b)}`);
  // spawn decks: four spawn points standing on flat, open floor at spawnY
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const x = (-3.3 + i * 2.2) * s, z = d.spawnZ * s;
    const h = lvl.heightAt(x, z);
    if (Math.abs(h.y - d.spawnY) > 0.02) errors.push(`spawn ${s < 0 ? 'A' : 'B'}${i} at (${x}, ${z}) stands at y=${h.y}, not spawnY=${d.spawnY}`);
    for (const [ox, oz] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) if (Math.abs(lvl.heightAt(x + ox, z + oz).y - d.spawnY) > 0.02) { errors.push(`spawn ${s < 0 ? 'A' : 'B'}${i} is next to a ledge or wall`); break; }
  }
  // nav: both spawns reach each other and every sizeable standable area
  const nav = new NavGrid(lvl, d.half, 1);
  info.navLayers = nav.L;
  const A = navReach(nav, new THREE.Vector3(0, d.spawnY, -d.spawnZ)), B = navReach(nav, new THREE.Vector3(0, d.spawnY, d.spawnZ));
  if (A.start < 0 || B.start < 0) errors.push('spawn not on the nav grid');
  else {
    if (!A.seen[B.start]) errors.push('team B spawn unreachable from team A spawn');
    let walk = 0, reach = 0;
    for (let k = 0; k < nav.N * nav.L; k++) if (nav.walkable(k)) { walk++; if (A.seen[k]) reach++; }
    info.navReach = `${(reach / walk * 100).toFixed(1)}%`;
    const isl = islands(nav, A.seen).filter((i) => i.render); // tops of invisible decor colliders don't count
    info.islands = isl.slice(0, 12);
    for (const i of isl) if (i.size >= 12) warnings.push(`bots can't reach ${i.size} m2 around (${i.at})`);
  }
  // mode spots reachable on the same grid
  const m = d.modes || {};
  const pts = [];
  for (const [x0, z0, x1, z1, y] of m.zones || []) {
    let n = 0, ok = 0;
    for (let x = x0 + 0.5; x < x1; x += 1) for (let z = z0 + 0.5; z < z1; z += 1) {
      const k = nav.idxAt(x, y, z);
      if (!nav.walkable(k) || Math.abs(nav.hgt[k] - y) > 0.05) continue;
      n++; if (A.seen[k] && B.seen[k]) ok++;
    }
    if (!n || ok / n < 0.9) errors.push(`zone ${[x0, z0, x1, z1]}: only ${ok}/${n} of its floor reachable by bots`);
  }
  if (m.hoop) for (const s of [1, -1]) pts.push(['hoop', new THREE.Vector3(m.hoop.x * s, m.hoop.y, (m.hoop.z + 1.5) * s)]);
  if (m.tip) for (const s of [1, -1]) pts.push(['tip', new THREE.Vector3(m.tip[0] * s, m.tip[1], m.tip[2] * s)]);
  for (const [what, p] of pts) {
    const k = nav.idxAt(p.x, p.y, p.z);
    if (!nav.walkable(k) || !A.seen[k] || !B.seen[k]) errors.push(`${what} spot (${p.toArray().map((v) => +v.toFixed(1))}) not reachable by bots from both spawns`);
  }
  if (m.hoop) info.hoopFromMid = `${Math.abs(m.hoop.z).toFixed(0)} m of ${d.spawnZ} m`;
  // spawn safety: share of standable ground 8-30 m out that can see the spawn
  // pad (lower is safer), and how many separate ways lead off the spawn deck
  if (A.start >= 0) {
    const eye = new THREE.Vector3(0, d.spawnY + 1.2, -d.spawnZ), p = new THREE.Vector3();
    let seen = 0, n = 0;
    for (let k = 0; k < nav.N * nav.L; k++) {
      if (!nav.walkable(k) || !A.seen[k]) continue;
      nav.center(k, p);
      const dist = Math.hypot(p.x - eye.x, p.z - eye.z);
      if (dist < 8 || dist > 30) continue;
      n++;
      if (lvl.visible(eye, p.clone().setY(p.y + 1.2))) seen++;
    }
    info.spawnExposure = `${n ? Math.round(seen / n * 100) : 0}%`;
    // exits: groups of deck-edge nodes that lead off the deck onto something walkable
    const deckY = d.spawnY;
    const exits = [];
    for (let k = 0; k < nav.N * nav.L; k++) {
      if (!A.seen[k] || Math.abs(nav.hgt[k] - deckY) > 0.05) continue;
      nav.center(k, p);
      if (Math.abs(p.z + d.spawnZ) > 10 || Math.abs(p.x) > 12) continue;
      const c = k % nav.N, i = c % nav.w, j = Math.floor(c / nav.w);
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nb = nav.into(k, (j + dj) * nav.w + i + di);
        if (nb >= 0 && A.seen[nb] && nav.hgt[nb] < deckY - 0.1) { exits.push([p.x, p.z]); break; }
      }
    }
    // cluster exit cells 3 m apart
    const groups = [];
    for (const e of exits) { const g = groups.find((q) => q.some((o) => Math.hypot(o[0] - e[0], o[1] - e[1]) < 3)); if (g) g.push(e); else groups.push([e]); }
    info.spawnExits = groups.length;
    if (groups.length < 2) warnings.push(`spawn deck has only ${groups.length} way(s) off it`);
  }
  return { errors, warnings, info, level: lvl, nav };
}

// CLI
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const verbose = process.argv.includes('--verbose');
  const ids = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  let bad = 0;
  for (const id of ids.length ? ids : STAGE_IDS) {
    const t0 = Date.now();
    const { errors, warnings, info } = checkStage(id);
    console.log(`== ${id} (${stageInfo(id).name}) ${Date.now() - t0} ms`);
    console.log('   ', JSON.stringify({ ...info, islands: undefined }));
    if (verbose && info.islands?.length) console.log('    islands:', JSON.stringify(info.islands));
    for (const e of errors) console.log('  ERROR', e);
    for (const w of verbose ? warnings : warnings.slice(0, 8)) console.log('  warn ', w);
    if (!verbose && warnings.length > 8) console.log(`  ... ${warnings.length - 8} more warnings (--verbose)`);
    if (errors.length) bad++;
  }
  process.exit(bad ? 1 : 0);
}
