// Stage test: for every battle stage (or the ones named)
//   1. layout checks in node (z-fighting faces, nav islands, spawns, mode spots)
//   2. a stage viewer page: render cost, decor-vs-geometry audit, screenshots
//      from several angles + an overhead map shot, the lobby preview map
//   3. a short Turf Rush match with bots on autoplay: nav reachability of key
//      points in the live game, plausible coverage for both teams, in-match
//      shots and the judge's overhead view of the paint
//   node chroma2/tools/stagetest.mjs [stage ...] [--no-match] [--no-shots] [--time 60] [--sim 6]
//   node chroma2/tools/stagetest.mjs pier --no-match --view "x,y,z>tx,ty,tz" ...   (extra camera views)
// Screenshots go to chroma2/qa/stage_<id>_*.png
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { checkStage } from './stagecheck.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const { STAGE_IDS, stageInfo } = await import('../src/world/stage.js');

const root = fileURLToPath(new URL('../..', import.meta.url));
const qa = fileURLToPath(new URL('../qa/', import.meta.url));
await mkdir(qa, { recursive: true });

const VIEWER = `<!DOCTYPE html><html><head><meta charset="utf-8">
<style>html,body{margin:0;height:100%;overflow:hidden;background:#000}canvas{display:block}#map{position:fixed;left:0;top:0;display:none}</style>
<script type="importmap">{ "imports": { "three": "../vendor/three.module.js" } }</script></head><body>
<canvas id="map" width="640" height="360"></canvas>
<script type="module">
import * as THREE from 'three';
import { Post } from './src/engine/post.js';
import { Environment } from './src/world/env.js';
import { buildStage, stageInfo } from './src/world/stage.js';
import { TEAM_A, TEAM_B } from './src/world/paint.js';
import { drawStageMap } from './src/world/stagemap.js';
const q = new URLSearchParams(location.search);
const id = q.get('stage');
const renderer = new THREE.WebGLRenderer({ antialias: false, stencil: false });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
const post = new Post(renderer); post.scale = 1; post.setSize(innerWidth, innerHeight, 1);
const scene = new THREE.Scene();
const def = stageInfo(id);
const t0 = performance.now();
const env = new Environment(scene, renderer, def.sky);
env.setShadowExtent(60, 2048);
const st = buildStage(id, scene, renderer, env);
const buildMs = performance.now() - t0;
st.paint.setColors('#ff2e88', '#3cf03c'); st.decor.setTeamColors(new THREE.Color('#ff2e88'), new THREE.Color('#3cf03c'));
const persp = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 2000);
let cam = persp, t = 0;
// a little paint: splats around both spawns and along random floor spots
const p = new THREE.Vector3();
if (q.has('paint')) {
  const hb = def.half;
  for (let i = 0; i < 700; i++) {
    p.set(hb.minX + Math.random() * (hb.maxX - hb.minX), 0, hb.minZ + Math.random() * (hb.maxZ - hb.minZ));
    const h = st.level.heightAt(p.x, p.z).y; if (!Number.isFinite(h) || h < -1) continue;
    p.y = h + 0.05;
    st.paint.splat(p, 0.8 + Math.random() * 1.6, p.z < 0 ? TEAM_A : TEAM_B, { drips: 2 });
  }
}
function render(dt = 0.016) { t += dt; env.update(dt); st.decor.update(t); st.paint.flush(renderer); post.render(scene, cam, dt); }
window.sv = {
  THREE, st, env, def, buildMs, scene,
  look(pos, target, fov = 62) { cam = persp; persp.fov = fov; persp.position.set(...pos); persp.lookAt(...target); persp.updateProjectionMatrix(); env.follow(new THREE.Vector3(target[0], 0, target[2])); },
  overhead() {
    const hb = def.half, w = hb.maxZ - hb.minZ + 8, h = hb.maxX - hb.minX + 8, a = innerWidth / innerHeight;
    const hw = Math.max(w, h * a) / 2, hh = hw / a;
    const o = new THREE.OrthographicCamera(-hw, hw, hh, -hh, 1, 600);
    o.position.set(0, 300, 0); o.up.set(1, 0, 0); o.lookAt(0, 0, 0);
    cam = o; env.follow(new THREE.Vector3()); if (scene.fog) scene.fog.density = 0.0002;
  },
  unfog() { if (scene.fog) scene.fog.density = def.sky.fogD ?? 0.003; },
  frames(n) { for (let i = 0; i < n; i++) render(); },
  bench(n = 20) { const gl = renderer.getContext(), px = new Uint8Array(4); render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const a = performance.now(); for (let i = 0; i < n; i++) { render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - a) / n; },
  info() { let tris = 0, calls = 0; scene.traverse((o) => { if ((o.isMesh || o.isInstancedMesh) && o.visible) { calls++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.count || 1); } }); return { buildMs: Math.round(buildMs), tpm: st.paint.tpm, faces: st.paint.faces.length, meshes: calls, tris: Math.round(tris) }; },
  map() { const c = document.getElementById('map'); drawStageMap(c, def, {}); c.style.display = 'block'; },
  // decor pieces (inside the playable bounds) that sink into / float over the level
  audit() {
    const L = st.level, hb = def.half, out = [];
    const box = new THREE.Box3(), m = new THREE.Matrix4(), inst = new THREE.Box3();
    // only what shows above deck level (skirts, pilings and cliffs under the floor are meant to touch it)
    const check = (o, bb0, tag) => {
      const bb = bb0.clone(); bb.min.y = Math.max(bb.min.y, -0.3);
      if (bb.isEmpty() || bb.max.x < hb.minX || bb.min.x > hb.maxX || bb.max.z < hb.minZ || bb.min.z > hb.maxZ) return;
      const size = bb.getSize(new THREE.Vector3());
      if (size.x > 40 || size.z > 40) return;
      for (const s of L.solids) {
        if (!s.render) continue;
        const dx = Math.min(bb.max.x, s.max.x) - Math.max(bb.min.x, s.min.x);
        const dy = Math.min(bb.max.y, s.max.y) - Math.max(bb.min.y, s.min.y, -0.3);
        const dz = Math.min(bb.max.z, s.max.z) - Math.max(bb.min.z, s.min.z);
        const pen = Math.min(dx, dy, dz);
        if (pen > 0.12 && dx > 0.12 && dz > 0.12) { out.push({ tag, name: o.name || o.geometry?.type, pen: +pen.toFixed(2), at: bb.getCenter(new THREE.Vector3()).toArray().map((v) => +v.toFixed(1)), into: [s.min.x, s.min.y, s.min.z, s.max.x, s.max.y, s.max.z].map((v) => +v.toFixed(1)) }); break; }
      }
    };
    // props standing on a floor that nothing collides with: fighters would walk through them
    const ghost = (o, bb, tag) => {
      if (bb.max.x < hb.minX || bb.min.x > hb.maxX || bb.max.z < hb.minZ || bb.min.z > hb.maxZ) return;
      const size = bb.getSize(new THREE.Vector3());
      if (size.x > 3 || size.z > 3 || size.y < 0.6 || Math.min(size.x, size.z) < 0.05 || o.name === 'decorHoop') return;
      const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
      const fl = L.groundAt(cx, cz, bb.min.y + 0.3, 0.05, 0.7);
      if (!fl.solid || !fl.solid.render || Math.abs(bb.min.y - fl.y) > 0.35) return;
      const sx = size.x * 0.3, sz = size.z * 0.3;
      const hit = L.solids.some((s) => s.collide && s.max.y > bb.min.y + 0.3 && s.min.y < bb.min.y + 1.3 && s.max.x > bb.min.x + sx && s.min.x < bb.max.x - sx && s.max.z > bb.min.z + sz && s.min.z < bb.max.z - sz);
      if (!hit) out.push({ tag: 'walk-through ' + tag, name: o.name || o.geometry?.type, at: [cx, bb.min.y, cz].map((v) => +v.toFixed(1)), size: size.toArray().map((v) => +v.toFixed(1)) });
    };
    st.decor.group.updateMatrixWorld(true);
    st.decor.group.traverse((o) => {
      if (!o.geometry || o.name === 'spawnRing' || o.name === 'spawnDisc' || o.userData.noAudit || o.isLine || o.isPoints) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      if (o.isInstancedMesh) {
        for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); inst.copy(o.geometry.boundingBox).applyMatrix4(m.premultiply(o.matrixWorld)); check(o, inst, 'inst#' + i); ghost(o, inst, 'inst#' + i); }
      } else { box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); check(o, box, 'mesh'); ghost(o, box, 'mesh'); }
    });
    return out;
  },
};
render(); window.svReady = true;
</script></body></html>`;

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/chroma2/__stageview.html') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(VIEWER); return; }
    if (p.endsWith('/')) p += 'index.html';
    res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' });
    res.end(await readFile(join(root, p)));
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}/chroma2/`;

const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : d; };
const flag = (n) => argv.includes(`--${n}`);
const valued = new Set(['time', 'sim', 'view']);
// --bench-only: just the render cost per stage (no shots, no match)
const ids = argv.filter((a, i) => !a.startsWith('--') && !valued.has(argv[i - 1]?.slice(2)));
const STAGES = ids.length ? ids : STAGE_IDS;
const TIME = +arg('time', '60'), SIM = +arg('sim', '6');
const extraViews = argv.reduce((a, v, i) => (v === '--view' ? [...a, argv[i + 1]] : a), []);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
let pass = 0, fail = 0;
const check = (name, ok, extra = '') => { if (ok) { pass++; console.log('  ok  ', name, extra); } else { fail++; console.log('  FAIL', name, extra); } };
const bench = {};

for (const id of STAGES) {
  const def = stageInfo(id);
  if (!def) { check(`${id}: known stage`, false); continue; }
  console.log(`== ${id}: ${def.name}`);
  // ---- 1. layout
  const L = checkStage(id);
  console.log('   ', JSON.stringify({ ...L.info, islands: undefined }));
  check(`${id}: layout (z-fighting, spawns, mode spots)`, L.errors.length === 0, L.errors.slice(0, 4).join(' | '));
  const bigIslands = (L.info.islands || []).filter((i) => i.size >= 12);
  check(`${id}: bots reach every sizeable area`, bigIslands.length === 0, bigIslands.map((i) => `${i.size}m2@${i.at}`).join(' '));
  for (const w of L.warnings.filter((w) => !w.startsWith('bots')).slice(0, 6)) console.log('   warn', w);
  // ---- 2. viewer shots
  if (!flag('no-shots')) await viewerShots(id, def);
  // ---- 3. a real match
  if (!flag('no-match') && !flag('bench-only') && !flag('audit-only')) await match(id, def);
}

async function viewerShots(id, def) {
  const page = await browser.newPage({ viewport: { width: 1024, height: 576 } });
  page.setDefaultTimeout(300000);
  const errors = [];
  page.on('pageerror', (e) => { errors.push(e.message); console.log('  [pageerror]', e.message); });
  page.on('console', (m) => { if (m.type() === 'error') console.log('  [console]', m.text().slice(0, 200)); });
  await page.goto(`${base}__stageview.html?stage=${id}&paint`);
  await page.waitForFunction(() => window.svReady, null, { timeout: 240000 });
  const info = await page.evaluate(() => window.sv.info());
  if (flag('bench-only')) { // render cost from three in-match viewpoints, averaged
    const hb = def.half;
    let tot = 0;
    for (const [pos, tgt] of [[[6, 3.5, -hb.maxZ * 0.45], [0, 1, 0]], [[0, def.spawnY + 3, -def.spawnZ - 2], [0, 1, -def.spawnZ + 20]], [[-hb.maxX * 0.5, 3, -4], [hb.maxX * 0.3, 1, 8]]]) {
      await page.evaluate(([a, b]) => window.sv.look(a, b), [pos, tgt]);
      tot += await page.evaluate(() => window.sv.bench(4));
    }
    bench[id] = { ms: +(tot / 3).toFixed(1), ...info };
    console.log('    render', JSON.stringify(bench[id]));
    await page.close();
    return;
  }
  if (flag('audit-only')) {
    const audit = await page.evaluate(() => window.sv.audit());
    for (const a of audit) console.log('    decor', JSON.stringify(a));
    console.log(`    ${audit.length} decor contacts`);
    await page.close();
    return;
  }
  const shot = async (name, fn, frames = 3) => {
    await page.evaluate(fn);
    await page.evaluate((n) => window.sv.frames(n), frames);
    await page.screenshot({ path: join(qa, `stage_${id}_${name}.png`), timeout: 300000 });
  };
  const hb = def.half, X = hb.maxX, Z = hb.maxZ, sz = def.spawnZ;
  await shot('map', () => window.sv.overhead());
  await page.evaluate(() => window.sv.unfog());
  const views = {
    oblA: [[X * 1.1, Math.max(X, Z) * 0.55, -Z * 0.95], [0, 0, -Z * 0.15]],
    oblB: [[-X * 1.1, Math.max(X, Z) * 0.55, Z * 0.95], [0, 0, Z * 0.15]],
    side: [[-X * 1.9, Z * 0.45, 0], [0, 0, 0]],
    spawnA: [[0, def.spawnY + 3.2, -sz - 3], [0, 1, -sz + 18]],
    midA: [[X * 0.3, 2.6, -Z * 0.42], [0, 1.2, 0]],
    mid: [[-X * 0.6, 3.2, -6], [X * 0.2, 1, 6]],
  };
  extraViews.forEach((v, i) => { const [a, b] = v.split('>').map((s) => s.split(',').map(Number)); views['v' + i] = [a, b]; });
  for (const [name, [pos, target]] of Object.entries(views)) await shot(name, `window.sv.look(${JSON.stringify(pos)}, ${JSON.stringify(target)})`);
  // render cost from a typical in-match viewpoint (lower is better; compare stages)
  await page.evaluate(() => window.sv.look([6, 3.5, -30], [0, 1, 0]));
  const ms = await page.evaluate(() => window.sv.bench(4));
  bench[id] = { ms: +ms.toFixed(1), ...info };
  console.log('    render', JSON.stringify(bench[id]));
  // the lobby preview map
  await page.evaluate(() => window.sv.map());
  await page.locator('#map').screenshot({ path: join(qa, `stage_${id}_preview.png`), timeout: 300000 });
  const audit = await page.evaluate(() => window.sv.audit());
  const nShow = flag('verbose') ? audit.length : 12;
  for (const a of audit.slice(0, nShow)) console.log('    decor', JSON.stringify(a));
  if (audit.length > nShow) console.log(`    ... ${audit.length - nShow} more decor contacts (--verbose)`);
  bench[id].decor = audit.length;
  check(`${id}: viewer renders without page errors`, errors.length === 0, errors.slice(0, 2).join(' | '));
  await page.close();
}

async function match(id, def) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.setDefaultTimeout(300000);
  const errors = [];
  page.on('pageerror', (e) => { errors.push(e.message); console.log('  [pageerror]', e.message); });
  await page.goto(`${base}index.html?quick&skipintro&qa&autoplay&fast&nonews&sim=${SIM}&mode=turf&stage=${id}&time=${TIME}`);
  await page.waitForFunction(() => window.__chroma?.mode?.constructor.name === 'Battle' && !window.__chroma.loadingNow && window.__chroma.mode.state === 'play', null, { timeout: 300000 });
  // live nav: both spawns, the middle and every mode spot reachable from each spawn
  const nav = await page.evaluate(() => {
    const m = window.__chroma.mode, d = m.stage.def, V = m.player.pos.constructor;
    const spots = [['spawnB', new V(0, d.spawnY, d.spawnZ)]];
    for (const [x0, z0, x1, z1, y] of d.modes.zones) {
      for (let x = x0 + 0.5; x < x1; x += 1) { let hit = null; for (let z = z0 + 0.5; z < z1; z += 1) if (Math.abs(m.stage.level.heightAt(x, z).y - y) < 0.05) { hit = new V(x, y, z); break; } if (hit) { spots.push(['zone', hit]); break; } }
    }
    for (const s of [1, -1]) { spots.push(['hoop', new V(d.modes.hoop.x * s, d.modes.hoop.y, (d.modes.hoop.z + 1.5) * s)]); spots.push(['tip', new V(d.modes.tip[0] * s, d.modes.tip[1], d.modes.tip[2] * s)]); }
    const from = [new V(0, d.spawnY, -d.spawnZ), new V(0, d.spawnY, d.spawnZ)];
    return spots.map(([n, p]) => [n, from.every((f) => !!m.nav.path(f, p, 40000))]);
  });
  check(`${id}: bots can path from both spawns to ${nav.map((n) => n[0]).join('/')}`, nav.every((n) => n[1]), JSON.stringify(nav.filter((n) => !n[1])));
  let shots = 0, last = null;
  const t0 = Date.now();
  for (;;) {
    await page.waitForTimeout(3000);
    const s = await page.evaluate(() => { const m = window.__chroma.mode; return { state: m.state, t: Math.round(m.timeLeft), cov: m.stage.paint.coverage(), alive: m.world.fighters.filter((f) => f.alive).length }; });
    last = s;
    if (s.state === 'play' && shots < 2 && s.t < TIME * (shots ? 0.3 : 0.65)) { await page.screenshot({ path: join(qa, `stage_${id}_play${shots}.png`), timeout: 300000 }); shots++; }
    if (s.state === 'judge' || s.state === 'results') break;
    if (Date.now() - t0 > 900000) { console.log('   timeout'); break; }
  }
  await page.waitForTimeout(2500);
  await page.screenshot({ path: join(qa, `stage_${id}_judge.png`), timeout: 300000 });
  const cov = await page.evaluate(() => window.__chroma.mode.stage.paint.coverage());
  const a = cov.a * 100, b = cov.b * 100;
  console.log(`    coverage after ${TIME}s: A ${a.toFixed(1)}%  B ${b.toFixed(1)}%  (${((Date.now() - t0) / 1000).toFixed(0)} s wall)`);
  check(`${id}: both teams painted a plausible share`, a > 6 && b > 6 && a + b < 95 && Math.max(a, b) / Math.max(0.1, Math.min(a, b)) < 4, `A ${a.toFixed(1)} B ${b.toFixed(1)}`);
  check(`${id}: match ran without page errors`, errors.length === 0, errors.slice(0, 2).join(' | '));
  await page.close();
}

if (Object.keys(bench).length) {
  console.log('render cost per frame (viewer, 1024x576, SwiftShader; compare stages within one run):');
  for (const [k, v] of Object.entries(bench)) console.log(`   ${k.padEnd(10)} ${String(v.ms).padStart(6)} ms  meshes ${v.meshes}  tris ${v.tris}  faces ${v.faces}  tpm ${v.tpm}  build ${v.buildMs} ms`);
}
console.log(`${pass} passed, ${fail} failed`);
await browser.close(); server.close(); process.exit(fail ? 1 : 0);
