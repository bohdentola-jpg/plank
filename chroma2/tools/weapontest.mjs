// Weapons, collection and story-reward checks in headless Chromium.
//   node chroma2/tools/weapontest.mjs                 # every suite
//   node chroma2/tools/weapontest.mjs sheet battle    # just some suites
//   node chroma2/tools/weapontest.mjs battle --only gardenhose,halo --part 4   (a chunk; sheet -> weapons_battle_4.png)
//   flags: --sim N (battle sim steps, default 5), --batch N (weapons per battle load), --stage id
// Suites:
//   sheet       contact sheet of every weapon in hand (idle / firing / side) ->
//               chroma2/qa/weapons_sheet.png, plus a body-clipping measurement
//   wall        the house gear wall: every class display, every variant on it ->
//               chroma2/qa/weapons_wall.png
//   battle      one CPU battle; the player swaps through every weapon (in batches)
//               and fires, throws its sub and uses its special against a target dummy:
//               paint + damage must happen, no page errors
//   rewards     grantStoryReward: owned + gear + unlock screen, second call is a no-op,
//               retro-grant of a save that already beat the Underside
//   collection  collection screen from the pause menu + achievement tracking
//   net         two tabs (?net=local): the guest wears the story outfit + weapon and
//               the host sees them on the guest's Chromeleon
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = fileURLToPath(new URL('../..', import.meta.url));
const qa = fileURLToPath(new URL('../qa/', import.meta.url));
await mkdir(qa, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const SHEET_PAGE = `<!DOCTYPE html><html><head><meta charset="utf-8"><script type="importmap">{ "imports": { "three": "../vendor/three.module.js" } }</script></head>
<body style="margin:0;background:#000"><script type="module" src="tools/weaponsheet.js"></script></body></html>`;
const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/chroma2/__sheet.html') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(SHEET_PAGE); return; }
    if (p.endsWith('/')) p += 'index.html';
    res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' });
    res.end(await readFile(join(root, p)));
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, r));
const BASE = `http://127.0.0.1:${server.address().port}/chroma2/`;
const KEY = 'chroma-clash-2-profile-v1';
const args = process.argv.slice(2);
const flag = (n, d = null) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const ALL = ['sheet', 'wall', 'battle', 'rewards', 'collection', 'net'];
const suites = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const run = suites.length ? suites : ALL;

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
let pass = 0, fail = 0;
const errors = [];
const check = (name, ok, extra = '') => { if (ok) { pass++; console.log('  ok  ', name, extra ? String(extra).slice(0, 300) : ''); } else { fail++; console.log('  FAIL', name, String(extra).slice(0, 600)); } };
const newPage = async (ctx = browser, vp = { width: 1280, height: 720 }, tag = '') => {
  const page = await ctx.newPage({ viewport: vp });
  page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => { errors.push(`${tag}${e.message}`); console.log(`  [${tag}pageerror]`, e.message, (e.stack || '').split('\n').slice(1, 3).join(' | ')); });
  page.on('console', (m) => { if (m.type() === 'error') { const t = m.text(); if (/Failed to load resource/.test(t)) return; errors.push(`${tag}${t}`); console.log(`  [${tag}console.error]`, t.slice(0, 300)); } });
  return page;
};
const waitFor = async (page, fn, arg, timeout = 60000) => { try { await page.waitForFunction(fn, arg, { timeout, polling: 150 }); return true; } catch { return false; } };
const modeIs = (page, name, timeout = 240000) => waitFor(page, (n) => { const a = window.__chroma; return a?.mode?.constructor.name === n && !a.loadingNow; }, name, timeout);

// ------------------------------------------------------------------ sheet
if (run.includes('sheet')) {
  console.log('sheet: every weapon in hand');
  const page = await newPage(browser, { width: 700, height: 700 }, 'sheet ');
  await page.goto(`${BASE}__sheet.html`);
  await waitFor(page, () => !!window.__sheet, null, 60000);
  const only = flag('only');
  const out = await page.evaluate((ids) => window.__sheet.makeSheet(ids ? { ids } : {}), only ? only.split(',') : null);
  await writeFile(join(qa, only ? 'weapons_sheet_part.png' : 'weapons_sheet.png'), Buffer.from(out.png.split(',')[1], 'base64'));
  const worst = Object.entries(out.report).map(([id, r]) => [id, Math.max(r.idle.frac, r.fire.frac, r.side.frac), r]).sort((a, b) => b[1] - a[1]);
  for (const [id, , r] of worst.slice(0, 8)) console.log(`   clip ${id.padEnd(12)} ${['idle', 'fire', 'side'].map((k) => `${k} ${(r[k].frac * 100).toFixed(1)}% ${JSON.stringify(r[k].where)}`).join('  ')}`);
  const clipping = worst.filter(([, f]) => f > 0.03).map(([id, f]) => `${id} ${(f * 100).toFixed(1)}%`);
  check(`no weapon sits more than 3% inside the body (idle, aiming, mid-swing; ${worst.length} weapons)`, clipping.length === 0, clipping.join(', '));
  // gear: every hat / clothing / shoe on a Chromeleon (eyeball sheet)
  const g = await page.evaluate(() => window.__sheet.makeGearSheet());
  await writeFile(join(qa, 'gear_sheet.png'), Buffer.from(g.png.split(',')[1], 'base64'));
  check('gear sheet renders every piece', g.n >= 75, `${g.n} pieces`);
  await page.close();
}

// ------------------------------------------------------------------ battle
// In-page harness: freezes the CPUs, parks one enemy in front of the player as a
// target dummy, drives the player's intent directly and measures what each weapon does.
const HARNESS = () => {
  const app = window.__chroma, m = app.mode, w = m.world, p = m.player, V = p.pos.constructor;
  app.input.lock = () => {}; app.input.locked = true;
  m.bots.length = 0;
  const T = window.__T = { intent: { mx: 0, mz: 0, fire: false, sub: false, special: false, jump: false, goo: false, aimPoint: null, aimYaw: 0, aimPitch: 0 }, dmg: 0, cam: true };
  T.beams = 0;
  const ob = m.combat.beam.bind(m.combat);
  T.beamLog = [];
  m.combat.beam = (...a) => { T.beams++; const hit = w.level.raycast(a[1], a[2], 40); T.beamLog.push({ o: a[1].toArray().map((v) => +v.toFixed(2)), d: a[2].toArray().map((v) => +v.toFixed(2)), c: +a[4].toFixed(2), hitT: hit ? +hit.t.toFixed(2) : null, e: enemy.pos.toArray().map((v) => +v.toFixed(2)), ealive: enemy.alive, einv: enemy.invuln, eform: enemy.form, ehh: enemy.hitHeight(), eshield: enemy.shieldOpen, domes: m.combat.domes.length, pform: a[0].form }); return ob(...a); };
  const orig = w.onHit;
  w.onHit = (a, v, d) => { if (a === p) T.dmg += d; orig(a, v, d); };
  const enemy = w.fighters.find((f) => f.team !== p.team);
  for (const f of w.fighters) if (f !== p) { f.intent.fire = false; f.intent.mx = f.intent.mz = 0; f.intent.sub = f.intent.special = false; if (f !== enemy) f.place(f.spawnPoint.clone(), f.spawnYaw); }
  // an open, flat lane with a clear view: player at a, dummy at b
  const L = w.level;
  let spot = null;
  for (let r = 0; r < 400 && !spot; r++) {
    const x = (Math.random() - 0.5) * (r < 200 ? 14 : 24), z = (Math.random() - 0.5) * 40;
    const h0 = L.heightAt(x, z).y, h1 = L.heightAt(x, z + 5).y, h2 = L.heightAt(x, z + 9).y;
    if (!Number.isFinite(h0) || Math.abs(h0 - h1) > 0.05 || Math.abs(h0 - h2) > 0.05) continue;
    let flat = true;
    for (let k = -1; k <= 10 && flat; k++) for (const dx of [-1.5, -0.7, 0.7, 1.5]) if (Math.abs(L.heightAt(x + dx, z + k).y - h0) > 0.05) flat = false;
    if (!flat || !L.visible(new V(x, h0 + 1, z), new V(x, h0 + 1, z + 10))) continue;
    spot = new V(x, h0, z);
  }
  T.spot = spot;
  const cam = m.camera;
  m.control.update = (dt, pl, world) => {
    m.rig.update(dt, pl, world.level, null);
    Object.assign(pl.intent, T.intent);
    if (T.cam) { cam.position.set(pl.pos.x + 2.3, pl.pos.y + 1.7, pl.pos.z + 2.6); cam.lookAt(pl.pos.x, pl.pos.y + 0.95, pl.pos.z + 0.6); }
  };
  T.frame = () => new Promise((r) => requestAnimationFrame(() => r()));
  T.runFor = async (sec, fn) => { const t0 = m.time; let i = 0; while (m.time - t0 < sec) { fn?.(m.time - t0, i++); await T.frame(); if (i > 4000) break; } };
  T.test = async (id) => {
    const W = window.__weapons[id];
    if (!p.alive) p.respawn();
    p.setWeapon(id);
    m.combat.clear(); T.beamLog.length = 0;
    w.paint.clear(); // fresh floor: every weapon's turf counts from zero
    const melee = ['roller', 'brush', 'splatana', 'mallet'].includes(W.type);
    const dist = melee ? 1.5 : W.type === 'hose' ? Math.min(5, W.hoseRange - 1.5) : W.type === 'brella' ? 3.2 : W.type === 'ringer' ? Math.min(6, W.reachR * 0.6) : W.type === 'blaster' ? Math.min(5, W.range * 0.6) : W.type === 'slosher' ? 3.5 : 5;
    p.place(spot.clone().setY(spot.y + 0.05), 0);
    enemy.alive = true; enemy.model.root.visible = true; enemy.place(spot.clone().setZ(spot.z + dist).setY(spot.y + 0.05), Math.PI);
    enemy.hp = 1e6; enemy.invuln = 0; enemy.respawnT = 99; enemy.form = 'kid';
    p.ink = 1; p.hp = 100; p.invuln = 0; p.specialReady = false; p.special = 0;
    const aim = () => { const a = new V(enemy.pos.x, enemy.pos.y + 0.7, enemy.pos.z); T.intent.aimPoint = a; T.intent.aimYaw = 0; T.intent.aimPitch = Math.atan2(a.y - (p.pos.y + 1.2), Math.max(0.5, a.z - p.pos.z)); };
    const I = T.intent;
    Object.assign(I, { mx: 0, mz: 0, fire: false, sub: false, special: false, jump: false, goo: false });
    await T.runFor(0.3, aim);
    let shot = false;
    const holdRelease = async (aimFn, hold, rest, n) => { for (let k = 0; k < n; k++) { await T.runFor(hold, () => { aimFn(); I.fire = true; }); await T.runFor(rest, () => { aimFn(); I.fire = false; }); p.ink = 1; } };
    // the weapon's own firing pattern, aimed with aimFn
    const pattern = async (aimFn, roll) => {
      switch (W.type) {
        case 'charger': case 'stringer': await holdRelease(aimFn, W.chargeTime * 1.15, 0.4, 3); break;
        case 'splatling': await holdRelease(aimFn, W.chargeTime + 0.15, 1.6, 2); break;
        case 'mallet': await holdRelease(aimFn, W.chargeTime + 0.1, 0.5, 2); await holdRelease(aimFn, 0.05, 0.45, 2); break;
        case 'roller': case 'brush':
          await T.runFor(0.25, () => { aimFn(); I.fire = true; });
          await T.runFor(0.3, () => { aimFn(); I.fire = false; });
          roll();
          await T.runFor(1.5, () => { aimFn(); I.fire = true; I.mz = 1; I.mx = 0; });
          I.mz = 0; break;
        case 'brella': case 'splatana': await T.runFor(2.2, (t, i) => { aimFn(); I.fire = i % 4 < 2; }); break;
        default: await T.runFor(2.0, (t, i) => { aimFn(); I.fire = true; if (i === 4) shot = true; });
      }
      I.fire = false;
      await T.runFor(0.6, aimFn);
    };
    // 1) damage: aim at the dummy
    const dmg0 = T.dmg;
    await pattern(aim, () => { enemy.place(spot.clone().setZ(spot.z + 3).setY(spot.y + 0.05), Math.PI); p.place(spot.clone().setY(spot.y + 0.05), 0); });
    const dmg = Math.round(T.dmg - dmg0);
    // 2) paint: the dummy steps aside, aim at the floor a few metres ahead
    enemy.place(spot.clone().setX(spot.x + 30).setY(spot.y + 40), Math.PI); enemy.alive = false; enemy.model.root.visible = false;
    p.place(spot.clone().setY(spot.y + 0.05), 0); p.ink = 1;
    w.paint.clear();
    const turf0 = p.stats.turf;
    const floorAim = () => { const a = new V(spot.x + 0.4, spot.y, p.pos.z + Math.min(4, dist)); T.intent.aimPoint = a; T.intent.aimYaw = 0; T.intent.aimPitch = Math.atan2(a.y - (p.pos.y + 1.2), Math.max(0.5, a.z - p.pos.z)); };
    await pattern(floorAim, () => {});
    enemy.alive = true; enemy.model.root.visible = true; enemy.hp = 1e6; enemy.place(spot.clone().setZ(spot.z + dist).setY(spot.y + 0.05), Math.PI);
    p.place(spot.clone().setY(spot.y + 0.05), 0);
    const res = { id, type: W.type, dmg, turf: Math.round(p.stats.turf - turf0), beams: T.beams, dist, dbg: dmg ? undefined : { beams: T.beamLog.slice(-6), p: p.pos.toArray().map((v) => +v.toFixed(2)), e: enemy.pos.toArray().map((v) => +v.toFixed(2)), alive: enemy.alive } };
    // sub weapon
    p.ink = 1; p.form = 'kid';
    const bombs0 = m.combat.bombs.length + m.combat.sprinklers.length, ink0 = p.ink;
    I.sub = true; await T.frame(); I.sub = false;
    res.sub = m.combat.bombs.length + m.combat.sprinklers.length > bombs0 || p.ink < ink0 - 0.2;
    await T.runFor(1.2, aim);
    // special
    const sp0 = p.stats.specials;
    p.special = W.specialCost; p.specialReady = true;
    I.special = true; await T.frame(); I.special = false;
    res.special = p.stats.specials > sp0;
    if (W.special === 'jetpack') await T.runFor(0.8, (t, i) => { aim(); I.fire = i % 6 < 3; });
    await T.runFor(1.4, aim);
    I.fire = false; p.jetT = 0; p.camoT = 0; p.nova = null;
    res.shot = shot;
    return res;
  };
  return { spot: spot && spot.toArray().map((v) => +v.toFixed(1)), enemy: enemy.name };
};

if (run.includes('battle')) {
  console.log('battle: every weapon fires, throws its sub and uses its special');
  const page = await newPage(browser, { width: 720, height: 480 }, 'battle ');
  await page.goto(`${BASE}index.html?qa&nonews`);
  const ids = await page.evaluate(async () => (await import('./src/actors/weapons.js')).WEAPON_IDS);
  const only = flag('only');
  const list = only ? only.split(',') : ids;
  const BATCH = +flag('batch', '14');
  const results = [], shots = [];
  for (let b = 0; b < list.length; b += BATCH) {
    const batch = list.slice(b, b + BATCH);
    await page.evaluate(([k, owned]) => localStorage.setItem(k, JSON.stringify({ created: true, name: 'Tester', owned, weapon: owned[0], level: 50, coins: 999999 })), [KEY, ids]);
    await page.goto(`${BASE}index.html?quick&qa&fast&sim=${flag('sim', '5')}&skipintro&nonews&stage=${flag('stage', 'terminal')}&time=1800&weapon=${batch[0]}`);
    if (!(await modeIs(page, 'Battle'))) { check(`battle loads (batch ${b / BATCH + 1})`, false); continue; }
    await waitFor(page, () => window.__chroma.mode.state === 'play', null, 120000);
    await page.evaluate(async () => { window.__weapons = (await import('./src/actors/weapons.js')).WEAPONS; });
    const h = await page.evaluate(HARNESS);
    console.log(`   batch ${b / BATCH + 1}: lane at ${JSON.stringify(h.spot)}, dummy ${h.enemy}`);
    if (flag('debug')) console.log('   splat test:', await page.evaluate(() => { const m = window.__chroma.mode, s = window.__T.spot; const g = m.world.paint.splat(s.clone().setZ(s.z + 4).setY(s.y + 0.05), 1, 1); m.world.paint.clear(); return { g, tpm: m.world.paint.tpm, floorTotal: m.world.paint.floorTotal }; }));
    for (const id of batch) {
      let r = await page.evaluate((id) => window.__T.test(id), id);
      if (!(r.dmg > 0 && r.turf > 0 && r.sub && r.special)) { console.log(`   (retrying ${id}: ${JSON.stringify(r)})`); r = await page.evaluate((id) => window.__T.test(id), id); r.retried = true; }
      results.push(r);
      const ok = r.dmg > 0 && r.turf > 0 && r.sub && r.special;
      console.log(`   ${ok ? 'ok  ' : 'FAIL'} ${id.padEnd(12)} ${r.type.padEnd(9)} dmg ${String(r.dmg).padStart(4)}  turf ${String(r.turf).padStart(4)}  sub ${r.sub ? 'y' : 'n'}  special ${r.special ? 'y' : 'n'}`);
      // an in-hand shot for the contact sheet: fire for a moment and grab the frame
      await page.evaluate(async () => { const T = window.__T, m = window.__chroma.mode; m.combat.clear(); m.player.ink = 1; await T.runFor(0.5, () => { T.intent.fire = true; }); });
      const buf = await page.screenshot({ clip: { x: 240, y: 64, width: 240, height: 320 } });
      await page.evaluate(async () => { const T = window.__T; T.intent.fire = false; await T.runFor(0.3); });
      shots.push([id, buf.toString('base64')]);
    }
  }
  const bad = results.filter((r) => !(r.dmg > 0 && r.turf > 0 && r.sub && r.special));
  check(`every weapon paints, damages, throws its sub and fires its special (${results.length} weapons)`, bad.length === 0, bad.map((r) => `${r.id}: ${JSON.stringify(r)}`).join(' | '));
  // contact sheet of the in-battle shots
  const sheet = await page.evaluate(async (shots) => {
    const cols = 9, W = 150, H = 200;
    const c = document.createElement('canvas'); c.width = cols * W; c.height = Math.ceil(shots.length / cols) * H;
    const x = c.getContext('2d'); x.fillStyle = '#111'; x.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < shots.length; i++) {
      const im = new Image(); im.src = 'data:image/png;base64,' + shots[i][1];
      await im.decode();
      x.drawImage(im, (i % cols) * W, Math.floor(i / cols) * H, W, H);
      x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect((i % cols) * W, Math.floor(i / cols) * H, W, 16);
      x.fillStyle = '#fff'; x.font = 'bold 11px sans-serif'; x.fillText(shots[i][0], (i % cols) * W + 4, Math.floor(i / cols) * H + 12);
    }
    return c.toDataURL('image/png');
  }, shots);
  await writeFile(join(qa, flag('part') ? `weapons_battle_${flag('part')}.png` : 'weapons_battle.png'), Buffer.from(sheet.split(',')[1], 'base64'));
  await page.close();
}

// ------------------------------------------------------------------ rewards
const profileWith = (extra = {}) => ({ created: true, name: 'Tester', coins: 5000, owned: ['spritzer', 'roller'], weapon: 'spritzer', level: 5, ...extra });
const setProfile = async (page, prof) => { await page.goto(`${BASE}index.html?qa&nonews`, { waitUntil: 'domcontentloaded' }).catch(() => {}); await page.evaluate(([k, p]) => { localStorage.clear(); if (p) localStorage.setItem(k, JSON.stringify(p)); }, [KEY, prof]); };
const saved = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);

if (run.includes('rewards')) {
  console.log('rewards: story reward grants');
  const page = await newPage(browser, { width: 1280, height: 720 }, 'rewards ');
  await setProfile(page, profileWith());
  await page.goto(`${BASE}index.html?house&qa&nonews`);
  check('house loads', await modeIs(page, 'House'));
  await page.waitForTimeout(800);
  // 1) a fresh grant: items, a save, the big screen; two calls while it is open share one screen
  await page.evaluate(async () => { const R = await import('./src/actors/rewards.js'); window.__R = R; window.__g1 = R.grantStoryReward(window.__chroma, 'underside'); window.__g2 = R.grantStoryReward(window.__chroma, 'underside'); window.__same = window.__g1 === window.__g2; });
  check('the unlock screen opens', await waitFor(page, () => !!document.querySelector('.reward-screen.on[data-reward="underside"]'), null, 30000));
  let s = await page.evaluate(() => { const p = window.__chroma.profile, U = window.__R.STORY_REWARDS.underside; return { screens: document.querySelectorAll('.reward-screen').length, same: window.__same, owned: p.owned.filter((x) => x === U.weapon).length, gear: Object.values(U.gear).every((g) => p.gear.includes(g)), has: window.__R.hasStoryReward(p, 'underside'), title: document.querySelector('.rw-title')?.textContent, items: [...document.querySelectorAll('.rw-item b')].map((b) => b.textContent) }; });
  check('grant adds the weapon + all three gear pieces', s.owned === 1 && s.gear && s.has, JSON.stringify(s));
  check('a second call while open shows no second screen', s.screens === 1 && s.same, JSON.stringify(s));
  check('the screen names the reward set', /Chroma Guard/.test(s.title) && s.items.length === 4, JSON.stringify(s));
  const disk = await saved(page);
  check('granted items are saved', disk.owned.includes('restorer') && disk.gear.includes('guard_coat') && disk.rewards?.underside, JSON.stringify(disk.rewards));
  await page.waitForTimeout(2500); // let the turntable spin a little
  await page.screenshot({ path: join(qa, 'reward_underside.png') });
  await page.click('.reward-screen [data-a="close"]');
  const r1 = await page.evaluate(() => window.__g1);
  check('grantStoryReward resolves when the screen closes', r1 === true && !(await page.evaluate(() => document.querySelector('.reward-screen.on'))), String(r1));
  // 2) calling again later: no-op
  const r2 = await page.evaluate(async () => { const v = await window.__R.grantStoryReward(window.__chroma, 'underside'); return { v, screens: document.querySelectorAll('.reward-screen.on').length, owned: window.__chroma.profile.owned.filter((x) => x === 'restorer').length, gear: window.__chroma.profile.gear.filter((x) => x === 'guard_circlet').length }; });
  check('calling it again is a no-op (no screen, no duplicates)', r2.v === false && r2.screens === 0 && r2.owned === 1 && r2.gear === 1, JSON.stringify(r2));
  // 3) the island reward (what the second story calls at its ending), equipped from the screen
  await page.evaluate(() => { window.__g3 = window.__R.grantStoryReward(window.__chroma, 'island'); });
  check('island reward screen opens', await waitFor(page, () => !!document.querySelector('.reward-screen.on[data-reward="island"]'), null, 30000));
  await page.waitForTimeout(2500);
  await page.screenshot({ path: join(qa, 'reward_island.png') });
  await page.click('.reward-screen [data-a="equip"]');
  await page.evaluate(() => window.__g3);
  await page.waitForTimeout(600);
  s = await page.evaluate(() => { const a = window.__chroma, p = a.profile, m = a.mode; return { weapon: p.weapon, look: [p.look.hat, p.look.clothes, p.look.shoes], model: [m.player.look.hat, m.player.look.clothes, m.player.look.shoes], wall: m.armory.slots.find((x) => x.type === 'mallet')?.owned }; });
  check('WEAR IT ALL equips the island set (profile + the Chromeleon on screen)', s.weapon === 'tidebreaker' && s.look.join() === 'wayfinder_hat,wayfinder_coat,wayfinder_boots' && s.model.join() === s.look.join(), JSON.stringify(s));
  check('the new weapon goes up on the house gear wall', s.wall === true, JSON.stringify(s));
  // 4) retro-grant: a save that already beat Baron Grisaille
  await setProfile(page, profileWith({ story: { v: 2, cleared: ['l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7', 'l8', 'l9', 'l10', 'l11', 'l12', 'l13', 'l14', 'l15'], swatches: [], shards: 0, shardsTotal: 0, got: {}, up: {}, best: {}, flags: { intro: true, ending: true } } }));
  await page.goto(`${BASE}index.html?house&qa&nonews`);
  await modeIs(page, 'House');
  check('a save that beat the Underside gets the reward screen on load', await waitFor(page, () => !!document.querySelector('.reward-screen.on[data-reward="underside"]'), null, 40000));
  s = await page.evaluate(() => ({ owned: window.__chroma.profile.owned.includes('restorer'), gear: ['guard_circlet', 'guard_coat', 'guard_boots'].every((g) => window.__chroma.profile.gear.includes(g)) }));
  check('…with the weapon and outfit added', s.owned && s.gear, JSON.stringify(s));
  await page.click('.reward-screen [data-a="close"]');
  await page.waitForTimeout(800);
  await page.reload();
  await modeIs(page, 'House');
  await page.waitForTimeout(3500);
  s = await page.evaluate(() => ({ screen: !!document.querySelector('.reward-screen'), seen: window.__chroma.profile.rewards?.underside?.seen }));
  check('…and only once (not again on the next load)', !s.screen && s.seen === true, JSON.stringify(s));
  await page.close();
}

// ------------------------------------------------------------------ collection
if (run.includes('collection')) {
  console.log('collection: screen, trophy shelf, tracking, shop + pickers');
  const page = await newPage(browser, { width: 1280, height: 720 }, 'collection ');
  await setProfile(page, profileWith({ owned: ['spritzer', 'roller', 'nubbin', 'gardenhose', 'halo'], stats: { matches: 9, wins: 4, turf: 4000, kills: 20 } }));
  await page.goto(`${BASE}index.html?house&qa&nonews`);
  await modeIs(page, 'House');
  await page.waitForTimeout(800);
  await page.evaluate(() => { const i = window.__chroma.input; i.lock = () => {}; i.locked = true; });
  // from the pause menu
  await page.evaluate(() => window.__chroma.mode.openPause());
  await waitFor(page, () => !!document.querySelector('.pause [data-a="coll"]'), null, 45000);
  await page.evaluate(() => document.querySelector('.pause [data-a="coll"]').click());
  check('the pause menu opens the collection', await waitFor(page, () => !!document.querySelector('.collection.on'), null, 60000));
  let s = await page.evaluate(() => ({ tiles: [...document.querySelectorAll('.ctile b')].map((b) => b.textContent), pct: document.querySelector('.coll-pct')?.textContent, items: document.querySelectorAll('.collection .citem').length, owned: document.querySelectorAll('.collection .citem.own').length }));
  check('weapons tab lists every weapon with x/N and a %', s.items >= 50 && s.owned === 5 && /\d+\/5\d/.test(s.tiles[0]) && /%/.test(s.pct), JSON.stringify(s));
  await waitFor(page, () => document.querySelectorAll('.collection img.wthumb.ready').length > 10, null, 90000);
  await page.screenshot({ path: join(qa, 'collection_weapons.png') });
  const hint = await page.evaluate(() => [...document.querySelectorAll('.collection .citem')].map((c) => c.textContent).find((t) => /Ripcord/.test(t)));
  check('locked items show how to unlock them', /Eagle Eye|level/i.test(hint || ''), hint);
  const island = await page.evaluate(() => document.querySelector('.collection [data-item="tidebreaker"]')?.textContent);
  check('the island reward stays a secret', /\?\?\?/.test(island || '') && !/Tidebreaker|island/i.test(island || ''), island);
  await page.evaluate(() => document.querySelector('.collection [data-tab="gear"]').click());
  await page.waitForTimeout(400);
  s = await page.evaluate(() => ({ n: document.querySelectorAll('.collection .citem').length, story: [...document.querySelectorAll('.collection .citem.story')].map((c) => c.textContent) }));
  check('gear tab lists every piece incl. story rewards with their hint', s.n >= 75 && s.story.some((t) => /Beat the Underside/.test(t)), JSON.stringify(s).slice(0, 300));
  await page.screenshot({ path: join(qa, 'collection_gear.png') });
  await page.evaluate(() => document.querySelector('.collection [data-tab="achievements"]').click());
  await page.waitForTimeout(400);
  s = await page.evaluate(() => ({ n: document.querySelectorAll('.collection .ach').length, done: [...document.querySelectorAll('.collection .ach.done')].map((a) => a.dataset.ach) }));
  check('achievements tab lists them, earned ones marked', s.n >= 30 && s.done.includes('first_win'), JSON.stringify(s));
  await page.screenshot({ path: join(qa, 'collection_achievements.png') });
  await page.keyboard.press('Escape');
  check('Esc closes it', await waitFor(page, () => !document.querySelector('.collection.on'), null, 30000));
  await page.evaluate(() => { window.__chroma.menus.pause(false); window.__chroma.mode.uiOpen = null; });
  // the trophy shelf at home
  await page.evaluate(() => {
    const m = window.__chroma.mode, p = m.player, t = m.armory.trophy;
    const yaw = Math.atan2(t.center.x - t.front.x, t.center.z - t.front.z);
    p.place(t.front.clone(), yaw); m.rig.snap(p, yaw); m.rig.pitch = 0.32;
  });
  await waitFor(page, () => window.__chroma.mode.nearest()?.kind === 'collection', null, 45000);
  await page.waitForTimeout(600);
  const n = await page.evaluate(() => window.__chroma.mode.nearest()?.kind);
  check('aiming at the trophy shelf offers the collection', n === 'collection', JSON.stringify(await page.evaluate(() => { const m = window.__chroma.mode; return { n: m.nearest()?.kind, held: m.held, cam: m.camera.position.toArray().map((v) => +v.toFixed(2)), p: m.player.pos.toArray().map((v) => +v.toFixed(2)), pitch: m.rig.pitch, t: m.armory.trophy.center }; })));
  await page.keyboard.press('KeyE');
  const opened = await waitFor(page, () => !!document.querySelector('.collection.on'), null, 45000);
  check('E at the trophy shelf opens the collection', opened, JSON.stringify(await page.evaluate(() => { const m = window.__chroma.mode; return { ui: m.uiOpen, near: m.nearest()?.kind, deco: m.deco.active, sit: !!m.sitting, pause: !!document.querySelector('.pause'), prompt: document.getElementById('prompt').innerText }; })));
  await page.evaluate(() => document.querySelector('.collection [data-back]').click());
  await page.waitForTimeout(500);
  // tracking from a finished match (as the results screen does) + story progress
  s = await page.evaluate(() => {
    const a = window.__chroma;
    const r = a.grantRewards({ won: true, coins: 100, xp: 100, turf: 1500, kills: 3, deaths: 0, wtype: 'hose', specials: 2, dunks: 3, hoopPts: 11, mode: 'hoops', online: false, skill: 'hard' });
    const p = a.profile;
    return { ach: r.ach.map((x) => x.id), prog: p.prog, saved: JSON.parse(localStorage.getItem('chroma-clash-2-profile-v1')).ach };
  });
  check('a hoops win with 3 dunks unlocks Dunk Contest, Hot Hand, Untouchable, Bot Buster', ['hoops_dunks3', 'hoops_10', 'flawless', 'hard_win', 'big_turf'].every((id) => s.ach.includes(id)), JSON.stringify(s.ach));
  check('per-class / per-mode counters are saved', s.prog.classWins.hose === 1 && s.prog.modeWins.hoops === 1 && s.saved.includes('hoops_dunks3'), JSON.stringify(s.prog));
  s = await page.evaluate(() => { const a = window.__chroma; a.profile.story = { v: 2, cleared: ['l1', 'l2', 'l3', 'l4', 'l5'], swatches: [], shards: 0, shardsTotal: 0, got: {}, up: {}, best: {}, flags: {} }; a.save(); return { ach: a.profile.ach.includes('story_s1'), toast: document.getElementById('toast').innerText }; });
  check('story progress unlocks an achievement on save (with a toast)', s.ach && /Achievement/.test(s.toast), JSON.stringify(s));
  // the weapon shop
  await page.evaluate(() => window.__chroma.goPlaza());
  await modeIs(page, 'Plaza');
  await page.waitForTimeout(800);
  await page.evaluate(() => window.__chroma.mode.openUI('shop'));
  check('Blastworks opens', await waitFor(page, () => !!document.querySelector('.wshop.on'), null, 20000));
  s = await page.evaluate(() => ({ items: document.querySelectorAll('.wshop .witem').length, tabs: document.querySelectorAll('.wshop [data-cls]').length }));
  check('the shop lists every weapon with a tab per class', s.items >= 50 && s.tabs >= 15, JSON.stringify(s));
  await page.evaluate(() => document.querySelector('.wshop [data-cls="hose"]').click());
  await page.waitForTimeout(300);
  s = await page.evaluate(() => [...document.querySelectorAll('.wshop .witem')].map((b) => b.dataset.id));
  check('class tab filters (Hose: 4)', s.length === 4 && s.includes('washer'), JSON.stringify(s));
  await page.evaluate(() => document.querySelector('.wshop [data-id="washer"]').click());
  await page.waitForTimeout(300);
  s = await page.evaluate(() => ({ req: document.querySelector('.wshop .ws-req')?.textContent, buy: !!document.querySelector('.wshop [data-buy]'), bars: document.querySelectorAll('.wshop .stat').length }));
  check('a locked weapon shows its requirement + stats, and cannot be bought', /level|Turf Veteran/i.test(s.req || '') && !s.buy && s.bars === 5, JSON.stringify(s));
  await page.evaluate(() => { document.querySelector('.wshop [data-cls="all"]').click(); });
  await page.evaluate(() => { const sel = document.querySelector('.wshop [data-sort]'); sel.value = 'price'; sel.dispatchEvent(new Event('change')); });
  await page.waitForTimeout(300);
  s = await page.evaluate(() => [...document.querySelectorAll('.wshop .witem')].map((b) => b.dataset.id).slice(0, 3));
  check('sort by price works', s[0] === 'spritzer', JSON.stringify(s));
  await page.evaluate(() => document.querySelector('.wshop [data-id="nubbin"]')?.click());
  await waitFor(page, () => document.querySelectorAll('.wshop img.wthumb.ready').length > 10, null, 90000);
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(qa, 'shop_blastworks.png') });
  await page.evaluate(() => document.querySelector('.wshop [data-back]').click());
  await page.waitForTimeout(500);
  // the CPU lobby picker
  await page.evaluate(() => window.__chroma.menus.lobby({ onStart: () => {}, onClose: () => {} }));
  check('lobby opens', await waitFor(page, () => !!document.querySelector('.lobby.on'), null, 45000));
  s = await page.evaluate(() => ({ chips: [...document.querySelectorAll('.lobby .wchip')].map((b) => b.dataset.w), rows: document.querySelectorAll('.lobby .wg-row').length }));
  check('lobby picker: owned weapons in a compact grid by class', s.chips.length === 5 && s.rows === 4, JSON.stringify(s));
  await page.evaluate(() => document.querySelector('.lobby .wchip[data-w="halo"]').click());
  check('picking a weapon selects it', await page.evaluate(() => document.querySelector('.lobby .wchip[data-w="halo"]').classList.contains('sel')));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(qa, 'lobby_picker.png') });
  await page.close();
}

// ------------------------------------------------------------------ house gear wall
if (run.includes('wall')) {
  console.log('wall: every class display, every variant');
  const page = await newPage(browser, { width: 1000, height: 700 }, 'wall ');
  await page.goto(`${BASE}index.html?qa&nonews`);
  const ids = await page.evaluate(async () => (await import('./src/actors/weapons.js')).WEAPON_IDS);
  await setProfile(page, profileWith({ owned: ids, weapon: 'spritzer', level: 50 }));
  await page.goto(`${BASE}index.html?house&qa&nonews`);
  await modeIs(page, 'House');
  await page.waitForTimeout(3000);
  await page.evaluate(() => { const i = window.__chroma.input; i.lock = () => {}; i.locked = true; document.querySelectorAll('.reward-screen [data-a="close"]').forEach((b) => b.click()); });
  // browse with the real keys on one display
  const before = await page.evaluate(() => {
    const m = window.__chroma.mode, s = m.armory.slots.find((x) => x.type === 'roller'), p = m.player;
    const yaw = Math.atan2(s.center.x - s.front.x, s.center.z - s.front.z);
    p.place(s.front.clone(), yaw); m.rig.snap(p, yaw); m.rig.pitch = -0.3;
    return { id: s.id, n: s.mine.length };
  });
  await page.waitForTimeout(700);
  await page.keyboard.press('KeyC');
  await page.waitForTimeout(500);
  let s = await page.evaluate(() => { const a = window.__chroma; const sl = a.mode.armory.slots.find((x) => x.type === 'roller'); return { id: sl.id, saved: a.profile.armory.roller, prompt: document.getElementById('prompt').innerText }; });
  check('C flips the roller display to the next variant (remembered)', s.id !== before.id && s.saved === s.id && /2\/4/.test(s.prompt), JSON.stringify({ before, s }));
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(500);
  const held = await page.evaluate(() => window.__chroma.mode.held);
  check('E grabs the variant on show', held === s.id, String(held));
  await page.keyboard.press('KeyZ');
  await page.waitForTimeout(400);
  // close-ups of every display with every variant
  await page.evaluate(() => { const m = window.__chroma.mode; m.setHeld(null, true); m.player.place(new m.player.pos.constructor(4, 0, -3), 0); m.uiOpen = 'nap'; document.getElementById('prompt').classList.remove('on'); document.getElementById('plaza-hud').classList.remove('on'); });
  const slots = await page.evaluate(() => window.__chroma.mode.armory.slots.map((x) => ({ type: x.type, mine: x.mine })));
  const shots = [];
  for (const sl of slots) {
    for (let k = 0; k < sl.mine.length; k++) {
      const info = await page.evaluate(async ([type, k]) => {
        const { wallFrame } = await import('./src/world/house.js');
        const m = window.__chroma.mode, s = m.armory.slots.find((x) => x.type === type);
        if (k > 0) m.armory.cycle(s, 1);
        const n = wallFrame(s.wall).n, size = s.box.getSize(new s.center.constructor());
        const d = Math.max(1.2, Math.max(size.x, size.y, size.z) * 1.25);
        m.camera.position.copy(s.center).addScaledVector(n, d).add(new s.center.constructor(0, 0.25, 0));
        if (m.camera.position.y > 3.4) m.camera.position.y = 3.4;
        m.camera.lookAt(s.center);
        return { id: s.id, visible: s.model.visible };
      }, [sl.type, k]);
      await page.waitForTimeout(350);
      const buf = await page.screenshot({ clip: { x: 300, y: 150, width: 400, height: 400 } });
      shots.push([`${info.id}${info.visible ? '' : ' (hidden!)'}`, buf.toString('base64')]);
    }
  }
  check(`every variant shows on its class display (${shots.length} weapons, ${slots.length} displays)`, shots.length === ids.length && slots.length >= 14 && !shots.some(([n]) => /hidden/.test(n)), shots.filter(([n]) => /hidden/.test(n)).map(([n]) => n).join(', '));
  const sheet = await page.evaluate(async (shots) => {
    const cols = 9, W = 160, H = 160;
    const c = document.createElement('canvas'); c.width = cols * W; c.height = Math.ceil(shots.length / cols) * H;
    const x = c.getContext('2d'); x.fillStyle = '#111'; x.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < shots.length; i++) {
      const im = new Image(); im.src = 'data:image/png;base64,' + shots[i][1]; await im.decode();
      x.drawImage(im, (i % cols) * W, Math.floor(i / cols) * H, W, H);
      x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect((i % cols) * W, Math.floor(i / cols) * H, W, 16);
      x.fillStyle = '#fff'; x.font = 'bold 11px sans-serif'; x.fillText(shots[i][0], (i % cols) * W + 4, Math.floor(i / cols) * H + 12);
    }
    return c.toDataURL('image/png');
  }, shots);
  await writeFile(join(qa, 'weapons_wall.png'), Buffer.from(sheet.split(',')[1], 'base64'));
  // the whole wall, wide
  await page.evaluate(() => { const m = window.__chroma.mode; m.camera.position.set(-1.5, 2.3, 1.5); m.camera.lookAt(-6.5, 1.6, 4.5); });
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(qa, 'house_wall_south.png') });
  await page.evaluate(() => { const m = window.__chroma.mode; m.camera.position.set(-2.6, 2.2, 2.2); m.camera.lookAt(-8, 1.7, 2.6); });
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(qa, 'house_wall_west.png') });
  await page.close();
}

// ------------------------------------------------------------------ net
if (run.includes('net')) {
  console.log('net: a remote player sees the story outfit + weapon');
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 640 } });
  ctx.setDefaultTimeout(240000);
  const mk = async (name, prof) => {
    const page = await newPage(ctx, { width: 1000, height: 640 }, `${name} `);
    await page.goto(`${BASE}index.html?qa&nonews`, { waitUntil: 'domcontentloaded' }).catch(() => {});
    if (prof) await page.evaluate(([k, p]) => localStorage.setItem(k, JSON.stringify(p)), [KEY, prof]);
    return page;
  };
  // the guest beat the Underside and wears the whole set (the profile is shared per origin, so the host sets its own after the guest loads)
  const guestProf = profileWith({ name: 'Guesty', owned: ['spritzer', 'restorer'], weapon: 'restorer', gear: ['guard_circlet', 'guard_coat', 'guard_boots'], rewards: { underside: { at: 1, seen: true } }, look: { skin: '#7ccf6a', pattern: 'stripes', patternColor: '#2f6b3a', crest: 'crest', eyes: '#ff9f1c', bottom: '#23263a', hat: 'guard_circlet', clothes: 'guard_coat', shoes: 'guard_boots' } });
  const guest = await mk('guest', guestProf);
  await guest.goto(`${BASE}index.html?plaza&nonews&qa&fast&skipintro&net=local&name=Guesty`);
  await modeIs(guest, 'Plaza');
  const host = await mk('host', profileWith({ name: 'Hosty' }));
  await host.goto(`${BASE}index.html?plaza&nonews&qa&fast&skipintro&net=local&name=Hosty`);
  await modeIs(host, 'Plaza');
  await host.evaluate(() => window.__chroma.mode.openUI('tower'));
  await host.waitForTimeout(800);
  await host.click('.tower [data-a="private"]');
  await host.waitForTimeout(500);
  await host.click('.privmenu [data-a="create"]');
  await host.waitForSelector('.netroom .room-code b', { timeout: 60000 });
  const code = await host.evaluate(() => document.querySelector('.netroom .room-code b').textContent);
  await guest.evaluate(() => window.__chroma.mode.openUI('tower'));
  await guest.waitForTimeout(800);
  await guest.click('.tower [data-a="private"]');
  await guest.waitForTimeout(500);
  await guest.fill('.code-in', code);
  await guest.click('.privmenu [data-a="join"]');
  await guest.waitForSelector('.netroom', { timeout: 90000 });
  await host.waitForTimeout(1500);
  const lobby = await host.evaluate(() => window.__chroma.room.members.find((m) => m.name === 'Guesty'));
  check('the room carries the guest\'s story weapon + outfit', lobby?.weapon === 'restorer' && lobby?.look?.hat === 'guard_circlet', JSON.stringify(lobby && { w: lobby.weapon, hat: lobby.look?.hat }));
  await host.evaluate(() => window.__chroma.room.setSettings({ time: 60, stage: 'terminal' }));
  await host.waitForTimeout(500);
  await host.click('.netroom [data-a="start"]');
  await Promise.all([host, guest].map((pg) => modeIs(pg, 'Battle')));
  await host.waitForTimeout(2000);
  const seen = await host.evaluate(() => {
    const f = window.__chroma.mode.world.fighters.find((x) => x.name === 'Guesty');
    return { puppet: f.puppet, weapon: f.weapon.id, model: f.model.weaponId, look: [f.model.look.hat, f.model.look.clothes, f.model.look.shoes], story: f.model.storyGear, glow: f.model.gearTicks.length };
  });
  check('the host sees the guest holding the Spectrum Restorer', seen.puppet === 'host' && seen.weapon === 'restorer' && seen.model === 'restorer', JSON.stringify(seen));
  check('…and wearing the Chroma Guard outfit (with its glow)', seen.look.join() === 'guard_circlet,guard_coat,guard_boots' && seen.story.length === 3 && seen.glow > 0, JSON.stringify(seen));
  await host.waitForFunction(() => window.__chroma.mode.state === 'play' || window.__chroma.mode.state === 'countdown', null, { timeout: 120000 }).catch(() => {});
  // frame the guest from the host's screen
  await host.evaluate(() => {
    const m = window.__chroma.mode, f = m.world.fighters.find((x) => x.name === 'Guesty');
    m.autoplay = false; m.state = m.state === 'intro' ? 'countdown' : m.state;
    const cam = m.camera, orig = m.control.update.bind(m.control);
    m.control.update = (dt, p, w, en) => { orig(dt, p, w, false); cam.position.set(f.pos.x + 1.6, f.pos.y + 1.5, f.pos.z + (f.team === 1 ? 2.4 : -2.4)); cam.lookAt(f.pos.x, f.pos.y + 0.9, f.pos.z); };
  });
  await host.waitForTimeout(2500);
  await host.screenshot({ path: join(qa, 'net_reward_host_view.png') });
  const gview = await guest.evaluate(() => { const m = window.__chroma.mode; return { me: m.player.weapon.id, hat: m.player.look.hat }; });
  check('the guest plays with it too', gview.me === 'restorer' && gview.hat === 'guard_circlet', JSON.stringify(gview));
  await ctx.close();
}

console.log(`\n${pass} passed, ${fail} failed${errors.length ? `, ${errors.length} page errors` : ''}`);
await browser.close(); server.close();
process.exit(fail || errors.length ? 1 : 0);
