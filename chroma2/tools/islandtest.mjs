// Story 2 ("The Pale Tide") + the secret way to it, scripted in headless Chromium.
//   node chroma2/tools/islandtest.mjs                    # every suite
//   node chroma2/tools/islandtest.mjs secret i3 --shots  # some suites, screenshots in chroma2/qa/
// Suites: secret (the route walked with real collision, boarding, the crossing, the
// trip home), hub, i1..i8 (each level played through: checkpoints, pads, postcards,
// shards, every mechanic, the island mechanics and enemy tells, death, seal, prism),
// i9 (the boss forced through its phases, the ending, the reward), cycle, migrate.
// Set ISLE_SLOW=<factor> to stretch every wait on very slow machines (default 2.5).
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = fileURLToPath(new URL('../..', import.meta.url));
const qaDir = fileURLToPath(new URL('../qa/', import.meta.url));
await mkdir(qaDir, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const server = createServer(async (req, res) => {
  try { let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' }); res.end(await readFile(join(root, p))); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, r));
const BASE = `http://127.0.0.1:${server.address().port}/chroma2/`;
const args = process.argv.slice(2);
const SHOTS = args.includes('--shots');
const ORDER = ['i1', 'i2', 'i3', 'i4', 'i5', 'i6', 'i7', 'i8', 'i9'];
const GROUPS = { a1: ORDER.slice(0, 3), a2: ORDER.slice(3, 6), a3: ORDER.slice(6) };
const ALL = ['secret', 'hub', ...ORDER, 'cycle', 'migrate'];
const run = args.filter((a) => !a.startsWith('--')).flatMap((a) => GROUPS[a] || [a]);
const suites = run.length ? run : ALL;
const KEY = 'chroma-clash-2-profile-v1';

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.setDefaultNavigationTimeout(300000);
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('  [pageerror]', e.message, (e.stack || '').split('\n').slice(1, 3).join(' | ')); });
page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('  [console.error]', m.text().slice(0, 300)); } });

let fails = 0, passes = 0;
const check = (name, ok, detail = '') => {
  if (ok) { passes++; console.log(`  ok   ${name}`); }
  else { fails++; console.log(`  FAIL ${name} ${detail}`); }
};
const ev = (fn, arg) => page.evaluate(fn, arg);
const wait = (ms) => page.waitForTimeout(ms);
const SLOW = Number(process.env.ISLE_SLOW || 2.5);
const waitFor = async (fn, arg, timeout = 15000) => { try { await page.waitForFunction(fn, arg, { timeout: timeout * SLOW, polling: 100 }); return true; } catch { return false; } };
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: join(qaDir, `it_${name}.png`) }); };
const before = (id) => ORDER.slice(0, ORDER.indexOf(id));
const UNDERSIDE_DONE = { v: 2, cleared: ['l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7', 'l8', 'l9', 'l10', 'l11', 'l12', 'l13', 'l14', 'l15'], swatches: [], shards: 40, shardsTotal: 400, got: {}, up: { armor: 1 }, best: {}, flags: { intro: true, ending: true }, deaths: 0 };
// (a save that beat the Underside has also seen its reward screen; otherwise it pops up in the plaza)
const UNDERSIDE_SEEN = { underside: { at: 1, seen: true } };
const island = (cleared = [], extra = {}) => ({ v: 1, cleared, cards: [], shards: 0, shardsTotal: 0, got: {}, up: {}, best: {}, flags: { seeded: true, arrived: true, bixTalk: true, act1: true, act2: true }, deaths: 0, ...extra });
const profile = (cleared = [], extra = {}) => ({ created: true, name: 'Tester', coins: 1000, story: UNDERSIDE_DONE, rewards: UNDERSIDE_SEEN, island: island(cleared), ...extra });

async function setProfile(prof) {
  await page.goto(`${BASE}index.html?qa&fast`, { waitUntil: 'domcontentloaded' }).catch(() => {});
  await ev(([k, p]) => { if (p) localStorage.setItem(k, JSON.stringify(p)); else localStorage.removeItem(k); }, [KEY, prof]);
}
async function boot(level, prof) {
  if (prof !== undefined) await setProfile(prof);
  await page.goto(`${BASE}index.html?island=${level}&qa&fast&sim=2`);
  const ok = await waitFor((lv) => { const a = window.__chroma; return a?.mode?.levelId === lv && a.mode.isIsland && !a.loadingNow && a.mode.player; }, level, 150000);
  check(`${level}: island mode loaded`, ok);
  if (ok) { await ev((k) => { window.__SLOW = k; }, SLOW); await installGW(); }
  await wait(400);
  return ok;
}
const tp = (x, y, z, yaw = 0) => ev(([x, y, z, yaw]) => {
  const m = window.__chroma.mode, p = m.player;
  if (!p.alive) { p.respawn(); m.hud?.splatted(false); }
  m.flight = null; if (m.mech) { m.mech.ride = null; m.mech.rideCool = 0.5; }
  p.vel.set(0, 0, 0);
  p.place(new p.pos.constructor(x, y, z), yaw);
  m.rig.snap(p, yaw);
}, [x, y, z, yaw]);
const state = () => ev(() => {
  const m = window.__chroma.mode, p = m.player;
  return { level: m.levelId, pos: p.pos.toArray(), alive: p.alive, hp: p.hp, cp: m.cpIndex, st: m.state, isl: window.__chroma.profile.island, coins: window.__chroma.profile.coins };
});
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const domCounts = () => ev(() => ({ hud: document.querySelectorAll('#story-hud').length, style: document.querySelectorAll('#story-style').length }));
const fakeLock = () => ev(() => { const i = window.__chroma.input; i.lock = () => {}; i.locked = true; });
const revivePlayer = () => ev(() => { const m = window.__chroma.mode, p = m.player; if (!p.alive) { p.respawn(); m.hud.splatted(false); } m.flight = null; if (m.mech) m.mech.ride = null; p.invuln = 999; });
const godMode = (on) => ev((on) => { window.__chroma.mode.player.invuln = on ? 999 : 0; }, on);
const advanceDialog = async (max = 40) => { for (let i = 0; i < max && (await ev(() => window.__chroma.mode.hud?.dialogBlocking)); i++) { await page.keyboard.press('Space'); await wait(300); } };

// ------------------------------------------------------------------ the secret route, walked
// steers the player's real movement intents along waypoints; physics + collision do the rest
async function walk(points, timeout = 400000) {
  await ev((pts) => {
    const m = window.__chroma.mode, ctl = m.control;
    ctl._upd = ctl._upd || ctl.update.bind(ctl);
    window.__route = { pts, i: 0, done: false, best: 99, stuckT: 0, log: [] };
    ctl.update = (dt, f, w, en) => {
      ctl._upd(dt, f, w, en);
      const R = window.__route;
      if (!R || R.done) return;
      const t = R.pts[R.i], p = f.pos;
      const dx = t[0] - p.x, dz = t[2] - p.z, d = Math.hypot(dx, dz);
      if (d < 0.32) { R.log.push([R.i, +p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)]); R.i++; R.stuckT = 0; R.best = 99; if (R.i >= R.pts.length) { R.done = true; f.intent.mx = f.intent.mz = 0; return; } return; }
      if (d < R.best - 0.05) { R.best = d; R.stuckT = 0; } else R.stuckT += dt;
      const k = Math.min(1, d / 0.8 + 0.35);
      f.intent.mx = (dx / d) * k; f.intent.mz = (dz / d) * k;
      f.intent.jump = !!t[3] && d < (t[3] === true ? 1.4 : t[3]); f.intent.jumpHeld = true; // a full jump, like holding the key
      f.intent.fire = false; f.intent.goo = false;
    };
  }, points);
  const ok = await waitFor(() => window.__route.done || window.__route.stuckT > 6, null, timeout);
  const r = await ev(() => { const R = window.__route; const p = window.__chroma.mode.player.pos; return { done: R.done, i: R.i, n: R.pts.length, stuck: R.stuckT, pos: p.toArray().map((v) => +v.toFixed(2)), log: R.log }; });
  await ev(() => { window.__route = null; });
  return { ok: ok && r.done, ...r };
}

// in-page: resolve when cond() holds (polled each 100 ms), or after capMs of real time
const GAMEWAIT = `window.__gw = (cond, capMs) => new Promise((res) => { const t0 = performance.now(); const iv = setInterval(() => { let ok = false; try { ok = cond(); } catch (e) { ok = false; } if (ok || performance.now() - t0 > capMs) { clearInterval(iv); res(ok); } }, 100); });
window.__after = (sec, capMs) => { const m = window.__chroma.mode; const t1 = m.time + sec; return window.__gw(() => window.__chroma.mode.time >= t1, capMs); };`;
const installGW = () => page.evaluate(GAMEWAIT);

async function suiteSecret() {
  console.log('\n== secret: no boat before the Underside is done; the real route; the crossing; home again');
  // a fresh profile: the passage and the dock exist, the boat does not
  await setProfile({ created: true, name: 'Fresh', coins: 800 });
  await page.goto(`${BASE}index.html?plaza&qa&fast&nonews`);
  await waitFor(() => window.__chroma?.mode?.constructor.name === 'Plaza' && !window.__chroma.loadingNow, null, 150000);
  await fakeLock();
  const fresh = await ev(() => { const m = window.__chroma.mode; const D = m.cove.decor; const C = { x: -57, y: -2.4, z: 62.7 }; m.player.place(new m.player.pos.constructor(C.x, C.y, C.z), 0); return { present: m.cove.present, boat: !!D.boat, prompt: !!m.cove.nearest(m.player.pos) }; });
  await wait(800);
  const near = await ev(() => window.__chroma.mode.nearest());
  check('secret: fresh profile: no boat at the dock, no boarding prompt', !fresh.present && !fresh.boat && !fresh.prompt && near?.kind !== 'boat', JSON.stringify({ ...fresh, near: near?.kind }));
  const noHints = await ev(() => { const m = window.__chroma.mode; return (m.newsScript || []).every((l) => !/boat|cove|wayfinder/i.test(l[1])) && document.body.innerText.search(/wayfinder|secret boat/i) < 0; });
  check('secret: nothing in the plaza UI mentions the boat', noHints);
  // Underside finished: the boat waits
  // (no &fast here: its 0.1 s physics step flattens jumps, and the route has a hop in it)
  await setProfile({ created: true, name: 'Tester', coins: 1000, story: UNDERSIDE_DONE, rewards: UNDERSIDE_SEEN });
  await page.goto(`${BASE}index.html?plaza&qa&nonews`);
  await waitFor(() => window.__chroma?.mode?.constructor.name === 'Plaza' && !window.__chroma.loadingNow, null, 150000);
  await fakeLock();
  const present = await ev(() => { const m = window.__chroma.mode; return { present: m.cove.present, boat: !!m.cove.decor.boat }; });
  check('secret: Underside done: the boat is moored in the cove', present.present && present.boat, JSON.stringify(present));
  // the solid-looking wall really is solid elsewhere, and only that section lets you through
  // a body pressed 0.2 m into the wall gets pushed back out everywhere except that one section
  const wall = await ev(() => { const L = window.__chroma.mode.pz.level; const V = window.__chroma.mode.player.pos.constructor; const probe = (z) => { const pos = new V(-28.15, 0, z), vel = new V(-3, 0, 0); L.collide(pos, vel, 0.36, 1.45, 0.45); return +pos.x.toFixed(2); }; return { at30: probe(30), at44: probe(44), at487: probe(48.7), at497: probe(49.7) }; });
  wall.blocked = wall.at30 >= -28.0 && wall.at44 >= -28.0 && wall.at497 >= -28.0; wall.through = wall.at487 === -28.15;
  check('secret: the block\'s wall is solid, except one unremarkable section', wall.blocked && wall.through, JSON.stringify(wall));
  // walk it: hop the low wall behind the practice yard, squeeze past the dumpster along the
  // parapet, push into the wall in the corner, down the passage, the crevice, the cave dock
  await tp(-21, 0, 43.5, Math.PI);
  await ev(() => { const p = window.__chroma.mode.player; p.invuln = 999; });
  await wait(500);
  if (SHOTS) { await ev(() => { const m = window.__chroma.mode; m.rig.yaw = Math.PI * 0.75; m.rig.pitch = -0.2; }); await wait(1500); await shot('secret_1_lowwall'); }
  const leg1 = await walk([[-21, 0, 43.4], [-21, 1.1, 47.2, 2.4], [-21, 0, 49.4], [-23, 0, 49.4], [-25.2, 0, 49.4], [-26.6, 0, 49.4], [-27.2, 0, 48.7]]);
  check('secret: over the low wall and squeezed past the dumpster into the corner', leg1.ok, JSON.stringify(leg1));
  if (SHOTS) { await ev(() => { const m = window.__chroma.mode; m.rig.yaw = -Math.PI / 2; m.rig.pitch = -0.1; }); await wait(1500); await shot('secret_2_corner'); }
  const leg2 = await walk([[-29, 0, 48.7], [-38, 0.04, 48.7], [-47.5, 0.04, 48.7], [-50.2, 0.04, 48.7]]);
  check('secret: walked through the painted wall and down the passage to the old door', leg2.ok, JSON.stringify(leg2));
  if (SHOTS) { await shot('secret_3_passage'); }
  const leg3 = await walk([[-55, -0.8, 48.7], [-57.7, -1.2, 49.6], [-57.7, -1.2, 53], [-57.7, -2.3, 58.6], [-57.2, -2.4, 61.4], [-57, -2.4, 62.6]]);
  const at = await state();
  check('secret: down the crevice steps to the cave dock', leg3.ok && dist(at.pos, [-57, -2.4, 62.6]) < 0.8, JSON.stringify({ leg3, pos: at.pos }));
  await wait(900);
  const prompt = await ev(() => ({ near: window.__chroma.mode.near?.kind, html: document.getElementById('prompt').textContent }));
  check('secret: the boarding prompt only appears at the boat', prompt.near === 'boat' && /boat/i.test(prompt.html), JSON.stringify(prompt));
  if (SHOTS) { await ev(() => { const m = window.__chroma.mode; m.rig.yaw = 0.3; m.rig.pitch = -0.12; }); await wait(1800); await shot('secret_4_boat'); }
  // walking back out works too
  const back = await walk([[-57.7, -2.3, 58.6], [-57.7, -1.2, 53], [-57.7, -1.2, 49.6], [-55, -0.8, 48.7], [-50, 0.04, 48.7], [-38, 0.04, 48.7], [-29, 0, 48.7], [-27.2, 0, 49.3], [-23, 0, 49.4], [-20, 0, 49.4]]);
  check('secret: and you can walk all the way back out to the plaza', back.ok, JSON.stringify(back));
  // board for real
  await tp(-57, -2.4, 62.6, 0);
  await wait(800);
  await page.keyboard.press('KeyE');
  const confirm = await waitFor(() => !!document.querySelector('.confirm [data-a="yes"]'), null, 10000);
  check('secret: E at the boat asks to climb aboard', confirm);
  await shot('secret_5_confirm');
  await page.click('.confirm [data-a="yes"]');
  const voyage = await waitFor(() => window.__chroma.mode?.isVoyage && !window.__chroma.loadingNow, null, 150000);
  check('secret: boarding plays the crossing', voyage);
  if (voyage && SHOTS) { for (const [t, n] of [[3, 'cove'], [10, 'sea'], [17, 'fog']]) { await waitFor((t) => window.__chroma.mode.t > t || !window.__chroma.mode.isVoyage, t, 90000); if (await ev(() => window.__chroma.mode.isVoyage)) await shot(`voyage_${n}`); } }
  await page.keyboard.press('Space');
  const arrived = await waitFor(() => window.__chroma.mode?.levelId === 'ihub' && !window.__chroma.loadingNow, null, 150000);
  const s = arrived && await state();
  check('secret: the crossing lands at Old Prism\'s pier', arrived && dist(s.pos, [0, 0, 38]) < 4, s && JSON.stringify(s.pos));
  await wait(1500);
  const intro = await waitFor(() => window.__chroma.mode.hud.dialogBlocking, null, 20000);
  check('secret: Keeper Wick greets you on the first visit', intro);
  await shot('island_arrival');
  await advanceDialog(60);
  const arrivedFlag = await waitFor(() => window.__chroma.profile.island?.flags?.arrived === true, null, 10000);
  check('secret: the arrival is saved to profile.island', arrivedFlag);
  // home again
  await fakeLock();
  const spot = await ev(() => window.__chroma.mode.boatSpot.toArray());
  await tp(spot[0], spot[1], spot[2], Math.PI);
  await wait(800);
  await page.keyboard.press('KeyE');
  const c2 = await waitFor(() => !!document.querySelector('.confirm [data-a="yes"]'), null, 10000);
  check('secret: the Wayfinder at the island pier offers the trip home', c2);
  await page.click('.confirm [data-a="yes"]');
  await waitFor(() => window.__chroma.mode?.isVoyage && !window.__chroma.loadingNow, null, 150000);
  await wait(1500);
  await page.keyboard.press('KeyE');
  const home = await waitFor(() => window.__chroma.mode?.constructor.name === 'Plaza' && !window.__chroma.loadingNow, null, 150000);
  const hp = home && await ev(() => window.__chroma.mode.player.pos.toArray());
  check('secret: sailing home puts you back in the cove', home && dist(hp, [-57, -2.4, 61.6]) < 1.5, JSON.stringify(hp));
  const dc = await domCounts();
  check('secret: no story HUD left over in the plaza', dc.hud === 0 && dc.style === 0, JSON.stringify(dc));
}

// ------------------------------------------------------------------ generic level checks (ported from storytest)
async function checkpoints(id) {
  const cps = await ev(() => { const m = window.__chroma.mode; m.cpIndex = -1; return m.checkpoints.map((c) => [...c.pos.toArray(), c.yaw]); });
  check(`${id}: has checkpoints`, cps.length >= 2, cps.length);
  for (let i = 0; i < cps.length; i++) {
    const [x, y, z, yaw] = cps[i];
    await tp(x + 0.4, y + 0.05, z, yaw);
    const ok = await waitFor((i) => window.__chroma.mode.cpIndex >= i, i, 15000);
    const sp = await ev(() => window.__chroma.mode.player.spawnPoint.toArray());
    check(`${id}: checkpoint ${i + 1} activates + moves the spawn`, ok && dist(sp, [x, y, z]) < 0.01, JSON.stringify(sp));
    if (SHOTS) { await wait(1500); await shot(`${id}_cp${i + 1}`); }
  }
}
async function pads(id) {
  const list = await ev(() => window.__chroma.mode.pads.map((p) => ({ from: p.pos.toArray(), to: p.def.to.toArray() })));
  for (let i = 0; i < list.length; i++) {
    const { from, to } = list[i];
    await tp(from[0], from[1] + 0.05, from[2]);
    const launched = await waitFor(() => !!window.__chroma.mode.flight, null, 6000);
    const landed = launched && await waitFor(() => !window.__chroma.mode.flight, null, 30000);
    await wait(400);
    const s = await state();
    check(`${id}: jump pad ${i + 1} launches and lands on target`, launched && landed && dist(s.pos, to) < 2.6, `pos=${s.pos.map((v) => v.toFixed(1))} to=${to}`);
  }
}
async function postcards(id) {
  const list = await ev(() => window.__chroma.mode.swatches.map((s) => ({ pos: s.pos.toArray(), sid: s.sid })));
  check(`${id}: has its Lost Postcards (${list.length})`, list.length === (id === 'i9' ? 1 : 3), list.length);
  for (const { pos, sid } of list) {
    const s0 = await state();
    const already = s0.isl.cards.includes(sid);
    await tp(pos[0], pos[1] - 0.9, pos[2]);
    const ok = await waitFor((sid) => window.__chroma.profile.island?.cards?.includes(sid), sid, 15000);
    const s = await state();
    check(`${id}: postcard ${sid} pickup saves${already ? ' (picked up earlier)' : ' + pays 150'}`, ok && (already || s.coins >= s0.coins + 150), `coins ${s0.coins} -> ${s.coins}`);
    // the spot is reachable: there is floor (or a pad arc) under it
    const floor = await ev(([x, y, z]) => window.__chroma.mode.world.level.groundAt(x, z, y, 0.6, 3).y, pos);
    const onArc = await ev(([x, y, z]) => window.__chroma.mode.pads.some((p) => { const a = p.arc || p.def.arc; if (!a) return false; for (let t = 0; t <= a.T; t += 0.02) { const px = a.from.x + a.vx * t, py = a.from.y + a.vy * t - 12 * t * t, pz = a.from.z + a.vz * t; if (Math.hypot(px - x, py + 0.8 - y, pz - z) < 1.5) return true; } return false; }), pos);
    check(`${id}: postcard ${sid} sits on something you can stand on (or a pad's arc)`, (Number.isFinite(floor) && pos[1] - floor < 2.2) || onArc, `floor=${floor} pos=${pos}`);
  }
  const hud = await ev(() => document.querySelector('#story-hud .sh-sw small')?.textContent || '');
  check(`${id}: HUD counts the postcards`, hud.startsWith(`${list.length} / ${list.length}`), hud);
}
async function shards(id) {
  const info = await ev(() => { const M = window.__chroma.mode.mech; return { n: M.shards.length, first: M.shards.find((s) => !s.echo && !s.taken && !s.big)?.pos.toArray(), idx: M.shards.find((s) => !s.echo && !s.taken && !s.big)?.i }; });
  check(`${id}: Hue Shards placed (${info.n})`, info.n >= (id === 'i9' ? 4 : 18), info.n);
  if (!info.first) return;
  const b = (await state()).isl.shards;
  await tp(info.first[0], info.first[1] + 0.05, info.first[2]);
  const ok = await waitFor(([b, id, i]) => window.__chroma.profile.island.shards > b && (window.__chroma.profile.island.got[id] || []).includes(i), [b, id, info.idx], 20000);
  check(`${id}: picking up a shard pays + remembers it`, ok);
}
async function deathCheck(id) {
  await godMode(false);
  const sp = await ev(() => window.__chroma.mode.player.spawnPoint.toArray());
  // (stand somewhere other than the checkpoint first, so the respawn visibly moves you back)
  await ev(() => { const m = window.__chroma.mode, p = m.player; m.flight = null; if (m.mech) m.mech.ride = null; p.invuln = 0; p.vel.set(0, 0, 0); p.pos.x += 0.9; });
  await wait(200);
  const died = await ev(() => { const m = window.__chroma.mode; m.player.invuln = 0; m.player.takeDamage(9999, null, 'test'); return !m.player.alive; });
  const back = await ev(() => window.__gw(() => window.__chroma.mode.player.alive, 300000));
  const s = await state();
  check(`${id}: splat -> respawn at the last checkpoint`, died && back && dist(s.pos, sp) < 0.8, `died=${died} back=${back} pos=${s.pos.map((v) => v.toFixed(1))} sp=${sp}`);
  const killY = await ev(() => window.__chroma.mode.world.level.killY);
  await tp(sp[0], killY - 1, sp[2]);
  const fell = await ev(() => window.__gw(() => !window.__chroma.mode.player.alive, 120000));
  const back2 = await ev(() => window.__gw(() => window.__chroma.mode.player.alive, 300000));
  check(`${id}: falling out respawns too`, fell && back2, `fell=${fell} back=${back2}`);
  await godMode(true);
}

async function mechanics(id) {
  const n = await ev(() => { const M = window.__chroma.mode.mech; return { movers: M.movers.length, crumbles: M.crumbles.length, sponges: M.sponges.length, switches: M.switches.filter((s) => !s.disabled).length, rails: M.rails.length, fans: M.fans.length, conveyors: M.conveyors.length, floods: M.floods.length, gates: M.gates.length, arenas: M.arenas.length, lanterns: M.lanterns.length, doors: M.doors.length, tides: M.tides.length, fogs: M.fogs.length, gales: M.gales.length, locks: M.locks.length }; });
  console.log(`  mechanics: ${JSON.stringify(n)}`);
  await godMode(true);
  for (let i = 0; i < n.movers; i++) { await revivePlayer(); await moverCheck(id, i); }
  for (let i = 0; i < Math.min(2, n.crumbles); i++) { await revivePlayer(); await crumbleCheck(id, i); }
  for (let i = 0; i < n.sponges; i++) { await revivePlayer(); await spongeCheck(id, i); }
  for (let i = 0; i < n.floods; i++) { await revivePlayer(); await floodCheck(id, i); }
  for (let i = 0; i < n.locks; i++) { await revivePlayer(); await lockCheck(id, i); }
  const plain = await ev(() => window.__chroma.mode.mech.switches.filter((s) => !s.disabled && !s.drain && !window.__chroma.mode.mech.locks.some((l) => l.valves.some((v) => v.id === s.id))).map((s) => s.id));
  for (const sid of plain) { await revivePlayer(); await switchCheck(id, sid); }
  for (let i = 0; i < n.rails; i++) { await revivePlayer(); await railCheck(id, i); }
  for (let i = 0; i < n.fans; i++) { await revivePlayer(); await fanCheck(id, i); }
  for (let i = 0; i < n.conveyors; i++) { await revivePlayer(); await conveyorCheck(id, i); }
  for (let i = 0; i < n.gates; i++) { await revivePlayer(); await membraneCheck(id, i); }
  for (let i = 0; i < n.tides; i++) { await revivePlayer(); await tideCheck(id, i); }
  for (let i = 0; i < n.fogs; i++) { await revivePlayer(); await fogCheck(id, i); }
  for (let i = 0; i < n.gales; i++) { await revivePlayer(); await galeCheck(id, i); }
  for (let i = 0; i < n.lanterns; i++) { await revivePlayer(); await lanternCheck(id, i); }
  for (let i = 0; i < n.arenas; i++) { await revivePlayer(); await arenaCheck(id, i); }
  const needDoors = await ev(() => window.__chroma.mode.mech.doors.filter((d) => d.need).map((d) => ({ id: d.id, open: d.open })));
  if (needDoors.length) check(`${id}: doors that need several switches open once all are painted`, needDoors.every((d) => d.open), JSON.stringify(needDoors));
  return n;
}
async function moverCheck(id, i) {
  const r = await ev((i) => new Promise((res) => {
    const m = window.__chroma.mode, mv = m.mech.movers[i], s = mv.dyn.solid, p = m.player;
    p.place(s.center.clone().setY(s.max.y + 0.05), 0);
    const off0 = mv.dyn.offset.clone();
    let n = 0;
    const iv = setInterval(() => {
      n++;
      const moved = mv.dyn.offset.distanceTo(off0);
      if (moved > 1.2 || n > 3000) {
        clearInterval(iv);
        const dx = Math.abs(p.pos.x - s.center.x), dz = Math.abs(p.pos.z - s.center.z);
        res({ moved, onIt: dx < (s.max.x - s.min.x) / 2 + 0.2 && dz < (s.max.z - s.min.z) / 2 + 0.2 && Math.abs(p.pos.y - s.max.y) < 0.35, kind: mv.orbit ? 'orbit' : mv.trigger || 'path' });
      }
    }, 100);
  }), i);
  check(`${id}: moving platform ${i + 1} (${r.kind}) moves and carries the player`, r.moved > 1.2 && r.onIt, JSON.stringify(r));
}
async function crumbleCheck(id, i) {
  const s0 = await ev((i) => { const m = window.__chroma.mode, k = m.mech.crumbles[i], s = k.dyn.solid; m.player.place(s.center.clone().setY(s.max.y + 0.05), 0); return k.state; }, i);
  const fell = await waitFor((i) => window.__chroma.mode.mech.crumbles[i].state === 'fall' && !window.__chroma.mode.mech.crumbles[i].dyn.solid.collide, i, 20000);
  await ev(() => { const m = window.__chroma.mode; m.player.place(m.player.spawnPoint.clone(), 0); });
  const back = await waitFor((i) => window.__chroma.mode.mech.crumbles[i].state === 'idle' && window.__chroma.mode.mech.crumbles[i].dyn.solid.collide, i, 60000);
  check(`${id}: crumbling floor ${i + 1} gives way under you, then comes back`, s0 === 'idle' && fell && back, `${s0} fell=${fell} back=${back}`);
}
async function spongeCheck(id, i) {
  await ev((i) => {
    const m = window.__chroma.mode, sp = m.mech.sponges[i], so = sp.dyn.solid, f = so.sideFace.top;
    for (const [a, b] of [[0, 0], [0.6, 0.6], [-0.6, 0.6], [0.6, -0.6], [-0.6, -0.6]]) m.world.paint.splat(f.center.clone().addScaledVector(f.u, a * f.w * 0.5).addScaledVector(f.v, b * f.h * 0.5).setY(so.max.y + 0.2), Math.max(f.w, f.h) * 0.45, 1);
  }, i);
  const grown = await waitFor((i) => { const sp = window.__chroma.mode.mech.sponges[i]; return sp.grown && sp.k >= 1; }, i, 40000);
  const r = await ev((i) => { const sp = window.__chroma.mode.mech.sponges[i]; return { h: sp.dyn.h, full: sp.hFull }; }, i);
  check(`${id}: sponge bale ${i + 1} swells to ${r.full.toFixed(1)} m when painted`, grown && Math.abs(r.h - r.full) < 0.01, JSON.stringify(r));
}
async function switchCheck(id, sid) {
  const info = await ev((sid) => {
    const m = window.__chroma.mode, sw = m.mech.switches.find((s) => s.id === sid), f = sw.faceObj;
    const c = f.center.clone().addScaledVector(f.n, 0.15);
    for (const [a, b] of [[0, 0], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) m.world.paint.splat(c.clone().addScaledVector(f.u, a * f.w * 0.5).addScaledVector(f.v, b * f.h * 0.5), Math.max(f.w, f.h) * 0.45, 1);
    return { id: sw.id, targets: sw.targets, timed: sw.timed };
  }, sid);
  const on = await waitFor((sid) => window.__chroma.mode.mech.switches.find((s) => s.id === sid).active, info.id, 15000);
  let doorsOk = true;
  for (const t of info.targets) doorsOk = doorsOk && await waitFor((t) => window.__chroma.mode.mech.doors.filter((d) => d.id === t).every((d) => d.open && d.k > 0.9), t, 25000);
  check(`${id}: paint switch ${info.id} activates${info.targets.length ? ' and opens ' + info.targets.join(',') : ''}`, on && doorsOk, JSON.stringify(info));
  if (info.timed) {
    const reset = await waitFor((sid) => !window.__chroma.mode.mech.switches.find((s) => s.id === sid).active, info.id, 180000);
    check(`${id}: timed switch ${info.id} resets after its countdown`, reset);
  }
}
async function railCheck(id, i) {
  const r = await ev((i) => new Promise((res) => {
    const m = window.__chroma.mode, M = m.mech, rl = M.rails[i], p = m.player;
    M.rideCool = 0; M.ride = null;
    const st = rl.pts[0].clone().lerp(rl.pts[1], 0.12);
    p.place(st.clone().setY(st.y - 1.25), 0);
    const end = rl.pts[rl.pts.length - 1];
    let rode = false, n = 0;
    const iv = setInterval(() => { n++; if (M.riding) rode = true; if ((rode && !M.riding && p.onGround) || n > 3000) { clearInterval(iv); res({ rode, d: Math.hypot(p.pos.x - end.x, p.pos.z - end.z), y: p.pos.y, alive: p.alive, why: rode ? undefined : { cool: M.rideCool, flight: !!m.flight, paused: !!m.paused, dlg: !!m.hud.dialogBlocking, state: m.state, ground: p.onGround, t: m.time, st: st.toArray() } }); } }, 100);
  }), i);
  check(`${id}: rail ${i + 1} grabs the player and drops them at the far end`, r.rode && r.d < 6 && r.alive, JSON.stringify(r));
}
async function fanCheck(id, i) {
  const r = await ev((i) => new Promise((res) => {
    const m = window.__chroma.mode, f = m.mech.fans[i], p = m.player;
    p.place(f.pos.clone().setY(f.pos.y + 0.4), 0);
    const y0 = p.pos.y; let top = y0, n = 0;
    const iv = setInterval(() => { n++; top = Math.max(top, p.pos.y); if (top - y0 > 4 || n > 3000) { clearInterval(iv); res({ rise: top - y0 }); } }, 100);
  }), i);
  check(`${id}: updraft ${i + 1} lifts the player`, r.rise > 4, JSON.stringify(r));
}
async function conveyorCheck(id, i) {
  const r = await ev((i) => new Promise((res) => {
    const m = window.__chroma.mode, cv = m.mech.conveyors[i], p = m.player, s = cv.solid;
    const c = s.center.clone().setY(s.max.y + 0.05).addScaledVector(cv.dir, -2);
    p.place(c, 0);
    const p0 = p.pos.clone(); let n = 0;
    const iv = setInterval(() => { n++; const along = p.pos.clone().sub(p0).dot(cv.dir); if (along > 0.6 || n > 3000) { clearInterval(iv); res({ along }); } }, 100);
  }), i);
  check(`${id}: belt ${i + 1} pushes the player along`, r.along > 0.6, JSON.stringify(r));
}
async function floodCheck(id, i) {
  const r = await ev((i) => new Promise((res) => {
    const m = window.__chroma.mode, M = m.mech, f = M.floods[i];
    f.on = true; const y0 = f.y;
    setTimeout(() => {
      const rose = f.y > y0 + 0.05, t0 = M.floodTarget(f);
      for (const d of f.drains) { const sw = M.switches.find((s) => s.id === d); if (sw && !sw.active) M.activateSwitch(sw); }
      res({ rose, t0, t1: M.floodTarget(f), drains: f.drains.length, color: f.mesh.material.color.getHex() });
    }, 6000 * (window.__SLOW || 1));
  }), i);
  check(`${id}: the bleach tide ${i + 1} rises, and painting the drains pulls it down`, r.rose && r.t1 < r.t0, JSON.stringify(r));
  const receded = await waitFor((i) => { const M = window.__chroma.mode.mech, f = M.floods[i]; return f.y <= M.floodTarget(f) + 0.05; }, i, 90000);
  check(`${id}: the tide recedes once drained`, receded);
  await ev((i) => { const M = window.__chroma.mode.mech, f = M.floods[i]; f.on = false; f.y = f.y0; for (const d of f.drains) { M.setSwitch(d, true, true); } }, i);
}
async function membraneCheck(id, i) {
  await fakeLock();
  const solid = await ev((i) => { const m = window.__chroma.mode, g = m.mech.gates[i]; const c = g.min.clone().add(g.max).multiplyScalar(0.5); m.player.place(c.clone().setY(g.min.y + 0.05).addScaledVector(g.axis === 'x' ? new c.constructor(1, 0, 0) : new c.constructor(0, 0, 1), -1.4), g.axis === 'x' ? Math.PI / 2 : 0); return g.solid.collide; }, i);
  await ev(() => { const inp = window.__chroma.input; inp._act = inp._act || inp.action.bind(inp); inp.action = (n) => (n === 'goo' ? true : inp._act(n)); });
  const pass = await waitFor((i) => !window.__chroma.mode.mech.gates[i].solid.collide, i, 15000);
  await ev(() => { const inp = window.__chroma.input; inp.action = inp._act; });
  check(`${id}: membrane ${i + 1} is solid to walkers, open to swimmers`, solid && pass);
}
async function lanternCheck(id, i) {
  const r = await ev((i) => { const m = window.__chroma.mode, l = m.mech.lanterns[i]; m.world.paint.splat(l.pos.clone().setY(l.pos.y + 0.05), 1.6, 1); return l.lit; }, i);
  const lit = await waitFor((i) => window.__chroma.mode.mech.lanterns[i].lit, i, 30000);
  check(`${id}: painting under beacon/lamp ${i + 1} lights it`, lit, `was=${r}`);
}
async function arenaCheck(id, i) {
  // stand on solid floor inside the arena (as near its middle as possible: some have pits)
  const info = await ev((i) => { const m = window.__chroma.mode, a = m.mech.arenas[i], L = m.world.level; const c = a.min.clone().add(a.max).multiplyScalar(0.5); let best = null, bd = 1e9; for (let x = a.min.x + 1; x < a.max.x - 1; x += 1) for (let z = a.min.z + 1; z < a.max.z - 1; z += 1) { const g = L.groundAt(x, z, a.max.y, 0.4, a.max.y - a.min.y + 1); if (!Number.isFinite(g.y) || g.y < a.min.y - 0.6 || g.y > a.max.y - 1.5) continue; const d = Math.hypot(x - c.x, z - c.z); if (d < bd) { bd = d; best = new c.constructor(x, g.y + 0.05, z); } } m.player.place(best || c, 0); return { id: a.id, waves: a.waves.length, doors: a.doors }; }, i);
  const active = await waitFor((i) => window.__chroma.mode.mech.arenas[i].state === 'active', i, 60000);
  const spawned = await ev((g) => window.__chroma.mode.enemies.filter((e) => e.group === g).length, 'arena:' + info.id);
  await shot(`${id}_arena`);
  for (let k = 0; k < 40; k++) {
    if ((await ev((i) => window.__chroma.mode.mech.arenas[i].state, i)) === 'done') break;
    await ev((g) => { const m = window.__chroma.mode; for (const e of m.enemies) if (e.alive && e.group === g) e.die(m.player, 'test'); }, 'arena:' + info.id);
    await wait(1500);
  }
  const done = await waitFor((i) => { const m = window.__chroma.mode, a = m.mech.arenas[i]; for (const e of m.enemies) if (e.alive && e.group === a.group) e.die(m.player, 'test'); return a.state === 'done'; }, i, 120000);
  const opened = info.doors.length === 0 || await waitFor((ids) => window.__chroma.mode.mech.doors.filter((d) => ids.includes(d.id)).every((d) => d.open), info.doors, 20000);
  check(`${id}: arena "${info.id}" locks, spawns ${info.waves} wave(s), unlocks when cleared`, active && spawned > 0 && done && opened, JSON.stringify({ active, spawned, done, opened }));
}

// ------------------------------------------------------------------ island mechanics
async function tideCheck(id, i) {
  // calm: you can stand in the low street; at the surge, standing low hurts and high ground doesn't
  const r = await ev((i) => new Promise((res) => {
    const m = window.__chroma.mode, td = m.mech.tides[i], p = m.player, L = m.world.level;
    const cx = (td.min[0] + td.max[0]) / 2, cz = (td.min[1] + td.max[1]) / 2;
    const low = L.groundAt(cx, cz, td.low + 3, 0.3, 4).y;
    p.invuln = 0; p.hp = 100;
    td.t = td.calm - 0.05; td.rang = false; // the bell is about to ring
    p.place(new p.pos.constructor(cx, low + 0.02, cz), 0);
    let warned = false, hurt = false, n = 0, maxY = -99;
    const iv = setInterval(() => {
      n++;
      if (td.state === 'warn' && document.querySelector('#story-hud .sh-warn.on')) warned = true;
      maxY = Math.max(maxY, td.y);
      if (p.hp < 99) hurt = true;
      if ((td.state === 'hold' && hurt) || n > 1800) { clearInterval(iv); p.invuln = 999; p.hp = 100; if (!p.alive) { p.respawn(); m.hud.splatted(false); } res({ warned, hurt, maxY, high: td.high, low, state: td.state }); }
    }, 100);
  }), i);
  check(`${id}: tide ${i + 1}: the bell + warning come first, then the surge stings anyone left low`, r.warned && r.hurt && r.maxY > r.low + 0.1, JSON.stringify(r));
}
async function fogCheck(id, i) {
  const r = await ev(async (i) => {
    const m = window.__chroma.mode, M = m.mech, f = M.fogs[i], p = m.player, L = m.world.level;
    if (f.off) return { skip: true };
    // a spot in the fog away from any lit beacon
    let spot = null;
    for (let k = 0; k < 300 && !spot; k++) {
      const x = f.min.x + Math.random() * (f.max.x - f.min.x), z = f.min.z + Math.random() * (f.max.z - f.min.z);
      const g = L.groundAt(x, z, f.max.y, 0.4, f.max.y - f.min.y + 2);
      if (!Number.isFinite(g.y) || g.y < f.min.y - 0.5 || g.y > f.max.y - 1) continue;
      const P = new p.pos.constructor(x, g.y + 0.02, z);
      if (!M.litNear(P, 1.5)) spot = P;
    }
    if (!spot) return { noSpot: true };
    p.invuln = 0; p.ink = 1; p.hp = 100; M.fade = 0;
    p.place(spot, 0);
    const fadedOk = await window.__gw(() => { p.place(spot, 0); p.hp = 100; return M.fade > 0.3; }, 150000);
    const faded = M.fade, ink = p.ink;
    // now light a beacon right here: the fog lifts
    M.lanterns.push(M.initLantern({ pos: spot.clone(), r: 6, color: 0xffe6a0, lit: true }));
    await window.__gw(() => M.fade < faded - 0.2, 150000);
    const after = M.fade;
    M.lanterns.pop().g.removeFromParent();
    p.invuln = 999; p.hp = 100;
    if (!p.alive) { p.respawn(); m.hud.splatted(false); }
    return { fadedOk, faded, ink, after };
  }, i);
  if (r.skip) return;
  check(`${id}: bleach fog ${i + 1} fades you out (tank drains), a lit beacon's light clears it`, r.faded > 0.3 && r.ink < 1 && r.after < r.faded - 0.15, JSON.stringify(r));
}
async function galeCheck(id, i) {
  const r = await ev(async (i) => {
    const m = window.__chroma.mode, M = m.mech, g = M.gales[i], p = m.player, L = m.world.level;
    const V = p.pos.constructor;
    // an exposed walkable spot in the zone (nothing solid upwind) with room to be blown along
    // (the same floor up to 2 m downwind: no wall, no rail, no drop)
    const pick = () => {
      let spot = null, best = -1;
      for (let k = 0; k < 500; k++) {
        const x = g.min.x + Math.random() * (g.max.x - g.min.x), z = g.min.z + Math.random() * (g.max.z - g.min.z);
        const gr = L.groundAt(x, z, g.max.y, 0.4, g.max.y - g.min.y);
        if (!Number.isFinite(gr.y) || gr.y < g.min.y || gr.y > g.max.y - 1) continue;
        const P = new V(x, gr.y + 0.02, z);
        let wx = g.dir[0], wz = g.dir[1];
        if (g.radial) { const dl = Math.hypot(x - g.radial[0], z - g.radial[1]) || 1; wx = (x - g.radial[0]) / dl; wz = (z - g.radial[1]) / dl; }
        else { const dl = Math.hypot(wx, wz) || 1; wx /= dl; wz /= dl; }
        let room = true;
        for (let f = 0.3; f <= 2.01 && room; f += 0.25) { const d2 = L.groundAt(x + wx * f, z + wz * f, gr.y + 1.6, 0.45, 2.2); if (!Number.isFinite(d2.y) || Math.abs(d2.y - gr.y) > 0.25) room = false; }
        for (const h of [0.25, 0.8, 1.3]) if (room && L.raycast(new V(x, gr.y + h, z), new V(wx, 0, wz), 2.3)) room = false;
        if (!room) continue;
        if (g.radial) { const d = Math.hypot(x - g.radial[0], z - g.radial[1]); if (d > best) { best = d; spot = P; } }
        else if (!M.sheltered({ pos: P }, g)) { spot = P; break; }
      }
      return spot;
    };
    let out = null;
    // (the spot is random: a couple of tries, in case one lands somewhere the probe misjudged)
    for (let attempt = 0; attempt < 3; attempt++) {
      const spot = pick();
      if (!spot) return out || { noSpot: true };
      p.place(spot, 0); p.vel.set(0, 0, 0);
      g.t = 0.2; // from calm, so the warning transition happens
      let warned = false;
      await window.__gw(() => { if (g.state === 'warn' && document.querySelector('#story-hud .sh-warn.on')) warned = true; if (g.state !== 'gust') { p.place(spot, 0); p.vel.set(0, 0, 0); } return g.state === 'gust'; }, 150000);
      await window.__after(0.5, 60000);
      const moved = Math.hypot(p.pos.x - spot.x, p.pos.z - spot.z);
      // swimmers hold on
      p.place(spot.clone(), 0); p.vel.set(0, 0, 0);
      // (the gust reads the swim state after the player's own update: pin it there)
      const pu = p.update;
      p.update = function (dt) { pu.call(p, dt); p.form = 'goo'; p.submerged = true; };
      g.t = g.calm + g.warn + 0.05;
      await window.__after(0.5, 60000);
      p.update = pu;
      const held = Math.hypot(p.pos.x - spot.x, p.pos.z - spot.z);
      p.form = 'kid'; p.submerged = false;
      if (!p.alive) { p.respawn(); m.hud.splatted(false); }
      out = { warned, moved, held, radial: !!g.radial, tries: attempt + 1, at: spot.toArray().map((v) => +v.toFixed(1)) };
      if (warned && moved > 0.8 && held < moved * 0.5) break;
    }
    return out;
  }, i);
  if (r.noSpot) { check(`${id}: gust zone ${i + 1} has an exposed spot`, false); return; }
  check(`${id}: gust ${i + 1}: streamers + warning first, then it shoves you; swimming in ink holds on`, r.warned && r.moved > 0.8 && r.held < r.moved * 0.5, JSON.stringify(r));
}
async function lockCheck(id, i) {
  const r = await ev((i) => new Promise((res) => {
    const m = window.__chroma.mode, M = m.mech, L = M.locks[i];
    const t0 = L.target, y0 = L.y, by0 = L.barges[0]?.solid.max.y;
    const v = L.valves.find((x) => x.to !== L.target);
    if (!v) { res({ noValve: true }); return; }
    const sw = M.switches.find((s) => s.id === v.id), f = sw.faceObj;
    const c = f.center.clone().addScaledVector(f.n, 0.15);
    for (const [a, b] of [[0, 0], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) m.world.paint.splat(c.clone().addScaledVector(f.u, a * f.w * 0.5).addScaledVector(f.v, b * f.h * 0.5), Math.max(f.w, f.h) * 0.45, 1);
    let n = 0;
    const iv = setInterval(() => {
      n++;
      if (Math.abs(L.y - L.levels[v.to]) < 0.05 || n > 3000) { clearInterval(iv); res({ t0, to: v.to, y0, y: L.y, want: L.levels[v.to], by0, by: L.barges[0]?.solid.max.y, flag: M.flag('lock:' + L.id + ':' + v.to), barges: L.barges.length }); }
    }, 100);
  }), i);
  if (r.noValve) { check(`${id}: lock ${i + 1} has a valve`, false); return; }
  const bargesOk = !r.barges || Math.abs((r.by - r.by0) - (r.y - r.y0)) < 0.2;
  check(`${id}: tide lock ${i + 1}: painting the valve moves the water${r.barges ? ' and the barges ride it' : ''}`, Math.abs(r.y - r.want) < 0.06 && r.flag && bargesOk, JSON.stringify(r));
}

// ------------------------------------------------------------------ the new enemies: tells + counters
async function enemyTells(id) {
  const kinds = await ev(() => { const m = window.__chroma.mode; const k = new Set(m.enemies.map((e) => e.name)); for (const a of m.mech.arenas) for (const w of a.waves) for (const e of w) k.add(e.kind); return [...k]; });
  console.log(`  enemies: ${kinds.join(', ')}`);
  const allBleached = await ev(() => window.__chroma.mode.enemies.every((e) => e.wan || ['Mistral', 'Barnacler', 'Big Barnacler', 'Undertow', 'Mother Undertow'].includes(e.name)));
  check(`${id}: every Drab here is one of Pallor's bleached Wan`, allBleached);
  await godMode(true);
  if (kinds.includes('Mistral')) {
    const r = await ev(() => { const m = window.__chroma.mode, e = m.enemies.find((x) => x.alive && x.name === 'Mistral'); e.state = 'drift'; const h0 = e.hp; e.takeDamage(20, m.player, 'test'); const drift = h0 - e.hp; e.state = 'inhale'; e.t = 0.9; const h1 = e.hp; e.takeDamage(20, m.player, 'test'); const inhale = h1 - e.hp; e.hp = e.maxHp; e.state = 'drift'; return { drift, inhale }; });
    check(`${id}: Mistral: shots slip through it drifting, hit double while it inhales`, r.inhale >= 4 * r.drift && r.inhale > 30, JSON.stringify(r));
  }
  if (kinds.includes('Barnacler')) {
    const r = await ev(() => { const m = window.__chroma.mode, e = m.enemies.find((x) => x.alive && x.name === 'Barnacler'); e.state = 'closed'; e.t = 9; const h0 = e.hp; e.takeDamage(30, m.player, 'shot'); const closed = h0 - e.hp; const blocked = e.blocked; const h1 = e.hp; e.takeDamage(30, m.player, 'blast'); const blast = h1 - e.hp; e.state = 'open'; e.t = 1; const h2 = e.hp; e.takeDamage(30, m.player, 'shot'); const open = h2 - e.hp; e.hp = e.maxHp; return { closed, blocked, blast, open }; });
    check(`${id}: Barnacler: the closed shell blocks shots (bombs chip it), open it takes extra`, r.closed === 0 && r.blocked && r.blast > 0 && r.open > 30, JSON.stringify(r));
  }
  if (kinds.includes('Undertow') || kinds.includes('Mother Undertow')) {
    const r = await ev(async () => {
      const m = window.__chroma.mode, e = m.enemies.find((x) => x.alive && /Undertow/.test(x.name)), p = m.player;
      const h0 = e.hp; e.state = 'lurk'; e.takeDamage(40, p, 'test'); const lurk = h0 - e.hp;
      // stand beside the pool so it marks us
      // (on solid ground just outside the pool: falling in and respawning far away would freeze the probe)
      const P = e.pool, L = m.world.level, cx = (P.min[0] + P.max[0]) / 2, cz = (P.min[1] + P.max[1]) / 2;
      let spot = null, bd = 1e9;
      for (let x = P.min[0] - 3; x <= P.max[0] + 3; x += 0.5) for (let z = P.min[1] - 3; z <= P.max[1] + 3; z += 0.5) {
        if (x > P.min[0] - 1.2 && x < P.max[0] + 1.2 && z > P.min[1] - 1.2 && z < P.max[1] + 1.2) continue;
        const g = L.groundAt(x, z, P.y + 3.5, 0.4, 4.5);
        if (!Number.isFinite(g.y) || g.y < P.y - 0.3 || g.y > P.y + 3) continue;
        const d = Math.hypot(x - cx, z - cz); if (d < bd) { bd = d; spot = new p.pos.constructor(x, g.y + 0.05, z); }
      }
      p.place(spot || new p.pos.constructor(cx, P.y + 1, P.max[1] + 1.5), 0);
      e.t = 0; e.aggro = true;
      let marked = false;
      const flopped = await window.__gw(() => { if (p.alive) p.hp = Math.max(p.hp, 100); if (e.state === 'mark') marked = true; return e.state === 'flop'; }, 300000);
      let flop = 0;
      if (flopped) { const h1 = e.hp; e.takeDamage(40, p, 'test'); flop = h1 - e.hp; e.hp = e.maxHp; }
      p.place(p.spawnPoint.clone(), 0);
      return { lurk, marked, flopped, flop, big: e.big, state: e.state };
    });
    check(`${id}: Undertow: untouchable underwater, ripples mark its landing spot, splashable while it flops`, r.lurk === 0 && r.marked && r.flopped && r.flop > 40, JSON.stringify(r));
  }
}

// ------------------------------------------------------------------ core / clear
async function sealAndCore(id) {
  await ev(() => { const m = window.__chroma.mode; for (const e of m.enemies) if (e.alive && e.group !== 'boss') e.die(m.player, 'test'); });
  await wait(600);
  const need = await ev(() => { const m = window.__chroma.mode; return (m.course.core?.need || []).filter((f) => !m.mech.flag(f)); });
  check(`${id}: every seal requirement was met by playing (${need.join(',') || 'none left'})`, need.length === 0, JSON.stringify(need));
  await ev(() => { const m = window.__chroma.mode; for (const f of m.course.core?.need || []) m.mech.setFlag(f); m.checkSeal(); });
  await coreCheck(id);
}
async function coreCheck(id) {
  const core = await ev(() => { const c = window.__chroma.mode.core; return c && { pos: c.pos.toArray(), locked: c.locked }; });
  check(`${id}: prism present and unsealed`, core && !core.locked, JSON.stringify(core));
  if (!core) return;
  const floor = await ev(([x, y, z]) => window.__chroma.mode.world.level.groundAt(x, z, y + 0.5, 0.6, 2).y, core.pos);
  check(`${id}: the prism sits on solid ground`, Number.isFinite(floor) && Math.abs(floor - core.pos[1]) < 0.6, `floor=${floor} core=${core.pos}`);
  const s0 = await state();
  const was = s0.isl.cleared.includes(id);
  await tp(core.pos[0], core.pos[1] + 0.1, core.pos[2] - 1.2);
  const ok = await waitFor(() => window.__chroma.mode.state === 'clear', null, 25000);
  const s = await state();
  check(`${id}: touching the prism clears the level (saved to profile.island)`, ok && s.isl.cleared.includes(id), JSON.stringify(s.isl.cleared));
  check(`${id}: first clear pays 400 coins + bonus shards`, was || (s.coins >= s0.coins + 400 && s.isl.shards >= s0.isl.shards + 30), `${s0.coins} -> ${s.coins}`);
  const overlay = await waitFor(() => !!(window.__chroma.mode.hud.clearOpen && document.querySelector('#story-hud .sh-clear.on')), null, 45000);
  const words = await ev(() => document.querySelector('#story-hud .sh-clear h1')?.textContent || '');
  check(`${id}: PRISM RECOVERED overlay`, overlay && /PRISM/.test(words), words);
  await shot(`${id}_clear`);
  if (id === 'i9') return;
  await waitFor(() => window.__chroma.mode.clearT > 3.2, null, 45000);
  for (let k = 0; k < 10 && !(await ev(() => window.__chroma.mode.leaving || window.__chroma.loadingNow)); k++) { await page.keyboard.press('KeyE'); await wait(700); }
  const hub = await waitFor((id) => { const a = window.__chroma; return a.mode?.levelId === 'ihub' && !a.loadingNow && a.mode.opts.from === id; }, id, 120000);
  check(`${id}: continue returns to Old Prism`, hub);
  if (!hub) return;
  await wait(500);
  const near = await ev((id) => { const m = window.__chroma.mode, h = m.hatches.find((x) => x.id === id); return h ? Math.hypot(h.pos.x - m.player.pos.x, h.pos.z - m.player.pos.z) : 99; }, id);
  check(`${id}: you come back out next to its gate`, near < 4.5, near.toFixed(2));
  const i = ORDER.indexOf(id);
  const next = await ev((nid) => window.__chroma.mode.hatchStatus(nid), ORDER[i + 1]);
  check(`${id}: the next level is unlocked`, next === 'open', next);
  const dc = await domCounts();
  check(`${id}: exactly one story HUD after the switch`, dc.hud === 1 && dc.style === 1, JSON.stringify(dc));
}

async function suiteLevel(id) {
  console.log(`\n== ${id}`);
  if (!(await boot(id, profile(before(id))))) return;
  await godMode(true);
  await shot(`${id}_start`);
  const objective = await ev(() => document.querySelector('#story-hud .sh-obj')?.textContent || '');
  check(`${id}: objective shown`, objective.length > 4, objective);
  const tips = await ev(() => window.__chroma.mode.course.tips.length);
  check(`${id}: has signposting tips`, tips >= 3, tips);
  await enemyTells(id);
  await checkpoints(id);
  await pads(id);
  await postcards(id);
  await shards(id);
  await mechanics(id);
  await deathCheck(id);
  await sealAndCore(id);
}

// ------------------------------------------------------------------ the boss + the ending
async function suiteBoss() {
  console.log('\n== i9 Admiral Pallor (boss) + the ending');
  if (!(await boot('i9', profile(before('i9'))))) return;
  await postcards('i9'); await shards('i9');
  const z = await ev(() => window.__chroma.mode.course.zones.find((x) => x.id === 'arena'));
  await tp(0, 0.05, z.min.z + 3, 0);
  const intro = await waitFor(() => window.__chroma.mode.boss.state === 'intro', null, 8000);
  check('i9: entering the roof starts Pallor\'s intro', intro);
  await wait(1500); await shot('i9_intro');
  await advanceDialog();
  const began = await waitFor(() => window.__chroma.mode.boss.fighting, null, 10000);
  check('i9: the fight begins after the intro', began);
  const bar = await ev(() => document.querySelector('#story-hud .sh-boss.on .nm')?.textContent || '');
  check('i9: boss bar reads ADMIRAL PALLOR', bar === 'ADMIRAL PALLOR', bar);
  check('i9: the entrance seals behind you', await ev(() => window.__chroma.mode.course.door.collide === true));
  await godMode(true);
  await pads('i9');
  // phase 1: the fog shield eats ink until the braziers burn
  const shielded = await ev(() => { const m = window.__chroma.mode, b = m.boss; const h = b.hp[0]; m.world.combat.damage(b.body, 80, m.player, 'test'); return b.hp[0] === h && b.body.shield; });
  check('i9: phase 1: his fog shield blocks hits', shielded);
  await ev(() => { const b = window.__chroma.mode.boss; b.volleyT = 0; b.ringT = 0; });
  const attacks = await waitFor(() => { const m = window.__chroma.mode; return m.boss.rings.length > 0 && (m.combat.proj.some((p) => p.alive && p.team === 2) || m.boss.lobQueue.length > 0); }, null, 15000);
  check('i9: phase 1: harpoon volleys and fog rings', attacks);
  await shot('i9_phase1');
  for (let i = 0; i < 3; i++) await ev((i) => { const m = window.__chroma.mode, l = m.mech.lanterns[i]; m.world.paint.splat(l.pos.clone().setY(0.05), 1.8, 1); }, i);
  const dazed = await waitFor(() => window.__chroma.mode.boss.dazed, null, 15000);
  check('i9: lighting all three braziers dazzles him', dazed);
  const dmg = await ev(() => { const m = window.__chroma.mode, b = m.boss; const h = b.hp[0]; m.world.combat.damage(b.body, 60, m.player, 'test'); return h - b.hp[0]; });
  check('i9: dazzled, he takes damage', dmg > 0, dmg);
  await ev(() => { const b = window.__chroma.mode.boss; b.dazeT = 0.01; });
  const snuffed = await waitFor(() => { const m = window.__chroma.mode; return !m.boss.dazed && m.mech.lanterns.every((l) => !l.lit); }, null, 10000);
  check('i9: then his fog snuffs the braziers and the shield comes back', snuffed);
  await ev(() => { const m = window.__chroma.mode, b = m.boss; b.dazed = true; b.dazeT = 5; m.world.combat.damage(b.body, 9999, m.player, 'test'); });
  const p2 = await waitFor(() => window.__chroma.mode.boss.state === 'p2', null, 30000);
  check('i9: phase 1 down -> phase 2 (high tide)', p2);
  // phase 2: the tide cycle, the sweep, the clamps
  await ev(() => { const b = window.__chroma.mode.boss; b.tideT = 5.4; });
  const tide = await waitFor(() => window.__chroma.mode.boss.tideY > 1.0, null, 20000);
  check('i9: phase 2: the tide bell rings and the roof floods', tide);
  const hurts = await ev(() => new Promise((res) => { const m = window.__chroma.mode, p = m.player, b = m.boss; p.invuln = 0; p.hp = 100; p.place(new p.pos.constructor(0, 0.02, -6), 0); b.tideT = 9; setTimeout(() => { const hp = p.hp; p.invuln = 999; p.hp = 100; if (!p.alive) { p.respawn(); m.hud.splatted(false); } res(hp); }, 900 * (window.__SLOW || 1)); }));
  check('i9: standing in the tide hurts', hurts < 100, hurts);
  await shot('i9_phase2');
  // (only the tide: no volleys, sweeps or bleach on the pillar top while we check)
  const pillarSafe = await ev(async () => { const m = window.__chroma.mode, p = m.player, b = m.boss; b.volleyT = 99; b.lobQueue.length = 0; b.sweepT = 99; b.sweep = null; b.beam.visible = false; for (const pr of m.combat.proj) pr.alive = false; m.world.paint.splat(new p.pos.constructor(-13, 3.3, -8), 2.4, 1); p.invuln = 0; p.hp = 100; p.place(new p.pos.constructor(-13, 3.25, -8), 0); b.tideT = 9; await window.__after(1.2, 90000); const hp = p.hp; p.invuln = 999; b.volleyT = 3; b.sweepT = 4; return hp; });
  check('i9: the pillar stubs stay above the tide', pillarSafe >= 99, pillarSafe);
  await ev(() => { const b = window.__chroma.mode.boss; b.sweepT = 0; b.sweep = null; });
  const sweep = await waitFor(() => !!window.__chroma.mode.boss.sweep && window.__chroma.mode.boss.beam.visible, null, 10000);
  check('i9: phase 2: the fog beam sweeps (with a warning first)', sweep);
  const blocked = await ev(() => { const m = window.__chroma.mode, b = m.boss; const h = b.clampHp[0]; m.world.combat.damage(b.body, 50, m.player, 'test'); return b.clampHp[0] === h && b.hp[0] === 0; });
  check('i9: hitting Pallor himself does nothing in phase 2', blocked);
  for (let i = 0; i < 4; i++) await ev((i) => { const m = window.__chroma.mode, b = m.boss; m.world.combat.damage(b.clamps[i], 999, m.player, 'test'); }, i);
  const p3 = await waitFor(() => window.__chroma.mode.boss.state === 'p3', null, 30000);
  check('i9: four clamps burst -> phase 3 (the Pale Lens)', p3);
  const fog = await ev(() => { const m = window.__chroma.mode; return { off: m.mech.fogs[0].off, lit: m.mech.lanterns.filter((l) => l.lit).length }; });
  check('i9: phase 3: fog rolls over the roof and the braziers are dark again', !fog.off && fog.lit === 0, JSON.stringify(fog));
  const lensShield = await ev(() => { const m = window.__chroma.mode, b = m.boss; b.lstate = 'aim'; b.laserT = 1.5; const h = b.hp[2]; m.world.combat.damage(b.lens, 80, m.player, 'test'); return b.hp[2] === h; });
  check('i9: the Lens is shielded while it aims', lensShield);
  const laser = await waitFor(() => window.__chroma.mode.boss.laser.visible, null, 10000);
  check('i9: the Lens tracks you with a laser before firing', laser);
  await shot('i9_phase3');
  const open = await waitFor(() => window.__chroma.mode.boss.lensOpen, null, 30000);
  const lensDmg = await ev(() => { const m = window.__chroma.mode, b = m.boss; const h = b.hp[2]; m.world.combat.damage(b.lens, 80, m.player, 'test'); return h - b.hp[2]; });
  check('i9: after firing, the Lens opens and takes damage', open && lensDmg > 0, lensDmg);
  await ev(() => { const m = window.__chroma.mode, b = m.boss; b.lensOpen = true; b.lstate = 'open'; b.laserT = 3; m.world.combat.damage(b.lens, 9999, m.player, 'test'); });
  const dead = await waitFor(() => window.__chroma.mode.boss.state === 'dead' && !!window.__chroma.mode.core, null, 180000);
  check('i9: the Lens shatters -> finishing cinematic -> the Lantern Heart appears', dead);
  await advanceDialog();
  await wait(800); await shot('i9_defeated');
  await deathCheck('i9');
  await coreCheck('i9');
  // continue -> the ending in the hub
  await waitFor(() => window.__chroma.mode.clearT > 3.2, null, 45000);
  for (let k = 0; k < 10 && !(await ev(() => window.__chroma.mode.leaving || window.__chroma.loadingNow)); k++) { await page.keyboard.press('KeyE'); await wait(700); }
  const hub = await waitFor(() => window.__chroma.mode?.levelId === 'ihub' && window.__chroma.mode.opts.from === 'i9' && !window.__chroma.loadingNow, null, 150000);
  check('i9: continue goes back to Old Prism for the ending', hub);
  const wave = await waitFor(() => window.__chroma.mode.colorWave != null, null, 20000);
  check('ending: the Chroma Lantern relights and color floods back', wave);
  await wait(2500); await shot('ending_lantern');
  const reward0 = await ev(() => !!window.__chroma.profile.rewards?.island);
  const dlg = await waitFor(() => window.__chroma.mode.hud.dialogBlocking, null, 30000);
  check('ending: the final scene plays', dlg);
  await advanceDialog(60);
  // the story reward (Tidebreaker + Wayfinder gear) is presented before the credits
  const rwScreen = await waitFor(() => !!document.querySelector('.reward-screen[data-reward="island"]'), null, 60000);
  check('ending: the island story reward screen shows', rwScreen);
  await wait(1200); await shot('ending_reward');
  const reward = await ev(() => { const p = window.__chroma.profile, R = p.rewards?.island; return !!R && p.owned.includes('tidebreaker'); });
  check('ending: grantStoryReward(app, "island") granted the Tidebreaker', !reward0 && reward);
  const saved = await ev((k) => !!JSON.parse(localStorage.getItem(k)).rewards?.island, KEY);
  check('ending: the reward is saved', saved);
  await page.click('.reward-screen [data-a="close"]').catch(() => {});
  const credits = await waitFor(() => window.__chroma.mode.hud.creditsOpen, null, 60000);
  check('ending: THE END credits show', credits);
  await wait(800); await shot('ending_credits');
  const words = await ev(() => document.querySelector('#story-hud .sh-credits')?.textContent || '');
  check('ending: credits are the island\'s (Pale Tide, Lantern)', /Pale Tide/.test(words) && /Lantern/.test(words), words.slice(0, 120));
  check('ending: the ending is saved', await ev(() => window.__chroma.profile.island.flags.ending === true));
  await waitFor(() => { const m = window.__chroma.mode; return m.time - (m.creditsAt || 0) > 2.3; }, null, 60000);
  await page.keyboard.press('Enter');
  check('ending: credits close and you can keep playing', await waitFor(() => !window.__chroma.mode.hud.creditsOpen, null, 15000));
  await wait(3000);
  const desat = await ev(() => window.__chroma.post.uniforms.uDesat.value);
  check('ending: Old Prism is in full color', desat < 0.08, desat);
  await shot('ending_after');
}

// ------------------------------------------------------------------ hub, cycle, migration
async function suiteHub() {
  console.log('\n== hub: Old Prism');
  if (!(await boot('ihub', profile([])))) return;
  await fakeLock();
  const n = await ev(() => { const m = window.__chroma.mode; return { gates: m.hatches.length, npcs: m.npcs.map((x) => x.kind).join(','), boat: !!m.pierBoat }; });
  check('hub: nine level gates, Wick, Bix\'s shack, the album, the Wayfinder', n.gates === 9 && /wick/.test(n.npcs) && /bix/.test(n.npcs) && /album/.test(n.npcs) && n.boat, JSON.stringify(n));
  const st = await ev(() => window.__chroma.mode.hatches.map((h) => h.status).join(','));
  check('hub: only the first gate is open on a new save', st.startsWith('open,locked'), st);
  await shot('hub_start');
  // locked gate refuses, open gate goes in
  const g2 = await ev(() => window.__chroma.mode.hatches.find((h) => h.id === 'i2').pos.toArray());
  await tp(g2[0] + 1.2, 0, g2[2], -Math.PI / 2);
  await wait(700);
  await page.keyboard.press('KeyE');
  await wait(800);
  const stillHub = await ev(() => window.__chroma.mode.levelId === 'ihub' && !window.__chroma.loadingNow);
  check('hub: a fogged-in gate stays shut', stillHub);
  // Wick talks; the shop opens; the album opens
  const w = await ev(() => window.__chroma.mode.wick.pos.toArray());
  await tp(w[0] + 1.6, 0, w[2] + 1.0, -2);
  await wait(700);
  await page.keyboard.press('KeyE');
  const talk = await waitFor(() => window.__chroma.mode.hud.dialogBlocking, null, 8000);
  check('hub: Keeper Wick has something to say', talk);
  await advanceDialog();
  const shop = await ev(() => window.__chroma.mode.npcs.find((n) => n.kind === 'bix').pos.toArray());
  await tp(shop[0] - 2.2, 0, shop[2], Math.PI / 2);
  await wait(700);
  await page.keyboard.press('KeyE');
  await advanceDialog();
  const shopOpen = await waitFor(() => window.__chroma.mode.hud.shopOpen, null, 8000);
  const title = await ev(() => document.querySelector('#story-hud .sh-shop h2')?.textContent || '');
  check('hub: Bix\'s Salvage Shack sells the upgrades', shopOpen && /BIX/.test(title), title);
  await shot('hub_shop');
  await page.keyboard.press('Escape');
  await waitFor(() => !window.__chroma.mode.hud.shopOpen, null, 8000);
  const album = await ev(() => window.__chroma.mode.npcs.find((n) => n.kind === 'album').pos.toArray());
  await tp(album[0] - 1.2, 0, album[2] - 1.2, 0.8);
  await wait(900);
  await page.keyboard.press('KeyE');
  const book = await waitFor(() => window.__chroma.mode.hud.bookOpen, null, 8000);
  const bt = await ev(() => document.querySelector('#story-hud .sh-book h2')?.textContent || '');
  check('hub: the Postcard Album opens', book && /POSTCARD/.test(bt), bt);
  await shot('hub_album');
  await page.keyboard.press('Escape');
  await waitFor(() => !window.__chroma.mode.hud.bookOpen, null, 8000);
  // gate 1 goes into level 1-1
  const g1 = await ev(() => window.__chroma.mode.hatches.find((h) => h.id === 'i1').pos.toArray());
  await tp(g1[0], 0, g1[2] - 1.2, Math.PI);
  await wait(700);
  await page.keyboard.press('KeyE');
  const lv = await waitFor(() => window.__chroma.mode?.levelId === 'i1' && !window.__chroma.loadingNow, null, 150000);
  check('hub: the open gate leads into 1-1 Low Tide Landing', lv);
}

async function suiteCycle() {
  console.log('\n== cycle: hub <-> levels <-> plaza (leaks + cleanup)');
  await boot('ihub', profile(ORDER.slice(0, 8)));
  await ev(() => window.__chroma.mode.leaveTo('i2', {}, 'test'));
  await waitFor(() => window.__chroma.mode?.levelId === 'i2' && !window.__chroma.loadingNow, null, 120000);
  await ev(() => window.__chroma.mode.setPaused(true));
  await wait(500);
  let label = await ev(() => document.querySelector('.pause [data-a="quit"]')?.textContent);
  check('cycle: level pause offers RETREAT TO OLD PRISM', label === 'RETREAT TO OLD PRISM', label);
  await page.click('.pause [data-a="quit"]');
  check('cycle: retreating returns to the hub', await waitFor(() => window.__chroma.mode?.levelId === 'ihub' && !window.__chroma.loadingNow, null, 120000));
  const mem = [];
  for (const lv of ['i4', 'ihub', 'i7', 'ihub', 'i9', 'ihub', 'i1', 'ihub', 'i6', 'ihub']) {
    await ev((lv) => window.__chroma.mode.leaveTo(lv, {}, 'test'), lv);
    if (!(await waitFor((lv) => window.__chroma.mode?.levelId === lv && !window.__chroma.loadingNow, lv, 150000))) { check(`cycle: hop to ${lv}`, false); break; }
    await wait(800);
    if (lv === 'ihub') mem.push(await ev(() => ({ ...window.__chroma.renderer.info.memory })));
  }
  console.log('  renderer memory at the hub:', JSON.stringify(mem));
  check('cycle: no texture growth across hub <-> level hops', mem[mem.length - 1].textures <= mem[0].textures + 2, JSON.stringify(mem));
  check('cycle: geometry growth bounded', mem[mem.length - 1].geometries - mem[0].geometries <= 4 * (mem.length + 4), JSON.stringify(mem));
  await ev(() => window.__chroma.mode.setPaused(true));
  await wait(500);
  label = await ev(() => document.querySelector('.pause [data-a="quit"]')?.textContent);
  check('cycle: hub pause offers SAIL BACK TO PRISM CITY', label === 'SAIL BACK TO PRISM CITY', label);
  await page.click('.pause [data-a="quit"]');
  await waitFor(() => window.__chroma.mode?.isVoyage && !window.__chroma.loadingNow, null, 120000);
  await wait(1000);
  await page.keyboard.press('Escape');
  const plaza = await waitFor(() => window.__chroma.mode?.constructor.name === 'Plaza' && !window.__chroma.loadingNow, null, 150000);
  const dc = await domCounts();
  check('cycle: sailing home reaches the plaza with no story DOM left', plaza && dc.hud === 0 && dc.style === 0, JSON.stringify(dc));
}

async function suiteMigrate() {
  console.log('\n== migrate: island saves');
  await setProfile({ created: true, name: 'Old', coins: 5, story: UNDERSIDE_DONE, island: { cleared: ['i1', 'zz', 'i1'], cards: ['i1.c2', 'nope'], shards: 'x', flags: 'bad', up: { armor: 7 } } });
  await page.goto(`${BASE}index.html?plaza&qa&fast&nonews`);
  await waitFor(() => window.__chroma?.mode && !window.__chroma.loadingNow, null, 150000);
  const isl = await ev(() => window.__chroma.profile.island);
  check('migrate: junk island data is cleaned on load', isl.v === 1 && isl.cleared.join() === 'i1' && isl.cards.join() === 'i1.c2' && isl.shards === 0 && typeof isl.flags === 'object' && isl.up.armor === 3, JSON.stringify(isl));
  await setProfile({ created: true, name: 'NoIsland', coins: 5 });
  await page.goto(`${BASE}index.html?plaza&qa&fast&nonews`);
  await waitFor(() => window.__chroma?.mode && !window.__chroma.loadingNow, null, 150000);
  const def = await ev(() => window.__chroma.profile.island);
  check('migrate: a profile without island data gets the defaults', def && def.v === 1 && def.cleared.length === 0 && def.cards.length === 0, JSON.stringify(def));
}

const SUITES = { secret: suiteSecret, hub: suiteHub, cycle: suiteCycle, migrate: suiteMigrate, i9: suiteBoss };
const t0 = Date.now();
for (const s of suites) {
  try { await (SUITES[s] || (() => suiteLevel(s)))(); } catch (e) { fails++; console.log(`  FAIL ${s} threw:`, e.message); }
}
check('no page errors', errors.length === 0, errors.slice(0, 5).join(' || '));
console.log(`\n${passes} passed, ${fails} failed (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
await browser.close();
server.close();
process.exit(fails ? 1 : 0);
