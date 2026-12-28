// Node smoke test for CHROMA CLASH core systems (no browser needed).
//   node chroma2/tools/smoke.mjs
import { register } from 'node:module';
register('./three-loader.mjs', import.meta.url);
const THREE = await import('three');

let failures = 0;
const step = async (name, fn) => {
  try { await fn(); console.log('ok  ', name); }
  catch (e) { failures++; console.log('FAIL', name, '-', e.message); console.log(e.stack.split('\n').slice(1, 3).join('\n')); }
};
// the game imports 'three' as a bare specifier; map it for node via a loader hook
const { PaintSystem, TEAM_A, TEAM_B } = await import('../src/world/paint.js');
const { Level } = await import('../src/world/level.js');
const { NavGrid } = await import('../src/actors/bot.js');

function recount(ps) {
  const c = [0, 0, 0];
  for (const f of ps.faces) {
    if (!f.isFloor || !f.paintable) continue;
    for (let j = 2; j < 2 + f.ch; j++) for (let i = 2; i < 2 + f.cw; i++) {
      const idx = ((f.y0 + j) * ps.size + f.x0 + i) * 4;
      const a = ps.data[idx], b = ps.data[idx + 1];
      c[a >= 128 ? 1 : b >= 128 ? 2 : 0]++;
    }
  }
  return c;
}

function testLevel() {
  const paint = new PaintSystem({ size: 1024, tpm: 8 });
  const lvl = new Level(paint);
  lvl.box([-10, -2, -10], [10, 0, 10], { mat: 'floor' });
  lvl.box([2, 0, -2], [4, 2, 2], { mat: 'concrete' });
  lvl.ramp([-6, 0, -2], [-3, 1.5, 2], '+x', { mat: 'concrete' });
  lvl.box([-3, 0, -2], [0, 1.5, 2], { mat: 'concrete' });
  lvl.build();
  paint.finalize();
  return { paint, lvl };
}

await step('paint: turf counts stay consistent', () => {
  const { paint } = testLevel();
  const p = new THREE.Vector3();
  for (let i = 0; i < 1500; i++) {
    p.set(Math.random() * 20 - 10, Math.random() * 2, Math.random() * 20 - 10);
    paint.splat(p, 0.3 + Math.random() * 2.5, Math.random() < 0.5 ? TEAM_A : TEAM_B, { drips: 2 });
  }
  const c = recount(paint);
  if (paint.count.some((v) => v < 0)) throw new Error('negative count ' + paint.count);
  if (c[1] !== paint.count[1] || c[2] !== paint.count[2]) throw new Error(`drift: incremental ${paint.count} vs actual ${c}`);
  const cov = paint.coverage();
  if (!(cov.a > 0.1 && cov.b > 0.1)) throw new Error('coverage too low ' + JSON.stringify(cov));
  paint.clear();
  if (paint.coverage().a !== 0) throw new Error('clear failed');
});

await step('level: ground, ramps, collision, raycast', () => {
  const { lvl } = testLevel();
  const g = lvl.groundAt(0, 5, 0.2, 0.2, 0.5);
  if (Math.abs(g.y) > 1e-6) throw new Error('floor height ' + g.y);
  const r = lvl.groundAt(-4.5, 0, 1, 0.2, 0.5);
  if (Math.abs(r.y - 0.75) > 0.05) throw new Error('ramp mid height ' + r.y);
  const pos = new THREE.Vector3(1.8, 0, 0), vel = new THREE.Vector3(5, 0, 0);
  const wall = lvl.collide(pos, vel, 0.36, 1.45, 0.45);
  if (!wall || pos.x > 2 - 0.35) throw new Error('wall push failed ' + pos.x);
  if (vel.x > 0) throw new Error('velocity into wall not removed');
  if (!wall.face) throw new Error('wall face missing');
  const hit = lvl.raycast(new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), 20);
  if (!hit || Math.abs(hit.point.x - 2) > 1e-3) throw new Error('raycast x ' + hit?.point.x);
  const down = lvl.raycast(new THREE.Vector3(-4.5, 5, 0), new THREE.Vector3(0, -1, 0), 20);
  if (!down || Math.abs(down.point.y - 0.75) > 0.05 || !down.face) throw new Error('ramp raycast ' + down?.point.y);
  if (lvl.visible(new THREE.Vector3(0, 1, 0), new THREE.Vector3(6, 1, 0))) throw new Error('LOS through wall');
});

await step('nav: path over ramp + around wall', () => {
  const { lvl } = testLevel();
  const nav = new NavGrid(lvl, { minX: -10, maxX: 10, minZ: -10, maxZ: 10 }, 1);
  const path = nav.path(new THREE.Vector3(-8, 0, 0), new THREE.Vector3(-1.5, 1.5, 0));
  if (!path) throw new Error('no path onto platform');
  const p2 = nav.path(new THREE.Vector3(0, 0, -6), new THREE.Vector3(6, 0, 0));
  if (!p2) throw new Error('no path around wall');
});

await step('nav: floors under a bridge and the deck on top are both walkable', () => {
  const paint = new PaintSystem({ size: 1024, tpm: 4 });
  const lvl = new Level(paint);
  lvl.box([-10, -2, -10], [10, 0, 10], { mat: 'floor' });
  lvl.box([-10, 3.0, -1.5], [6, 3.4, 1.5], { mat: 'grate', bottom: true }); // bridge across the floor
  lvl.ramp([6, 0, -1.5], [10, 3.4, 1.5], '-x', { mat: 'grate' });          // ramp up to it
  lvl.build();
  const nav = new NavGrid(lvl, { minX: -10, maxX: 10, minZ: -10, maxZ: 10 }, 1);
  if (nav.L < 2) throw new Error('no second nav layer under the bridge');
  const under = nav.path(new THREE.Vector3(-4, 0, -8), new THREE.Vector3(-4, 0, 8));
  if (!under || under.some((p) => p.y > 0.1)) throw new Error('no path along the floor under the bridge');
  const over = nav.path(new THREE.Vector3(8, 0, -6), new THREE.Vector3(-8, 3.4, 0));
  if (!over || Math.abs(over[over.length - 1].y - 3.4) > 0.01) throw new Error('no path up the ramp onto the bridge');
  // a fighter jumping under the bridge bumps its head instead of popping out sideways
  if (lvl.ceilingAt(-4, 0, 1.4, 0.3) !== 3.0) throw new Error('ceilingAt ' + lvl.ceilingAt(-4, 0, 1.4, 0.3));
});

await step('stage layouts are point-symmetric', async () => {
  const { stageInfo, STAGE_IDS } = await import('../src/world/stage.js');
  for (const id of STAGE_IDS) {
    const d = stageInfo(id);
    for (const [, mn, mx] of d.sym) if (Math.abs(mn[0] + mx[0]) > 1e-6 || Math.abs(mn[2] + mx[2]) > 1e-6) throw new Error(`${id}: sym entry not centred`);
  }
});

await step('house: starter layout is valid, saves migrate, furniture blocks', async () => {
  const F = await import('../src/world/furniture.js');
  const H = await import('../src/world/house.js');
  const d = F.defaultHouse();
  for (const it of d.items) {
    const def = F.FURNITURE[it.id];
    if (!def) throw new Error('unknown starter item ' + it.id);
    let ok;
    if (it.wall != null) ok = H.canPlaceWall(d.items, def, it.wall, it.x, it.y, it.uid);
    else if (it.on != null) ok = H.canPlaceOn(d.items, def, d.items.find((o) => o.uid === it.on), it.x, it.z, it.r, it.uid);
    else ok = H.canPlaceFloor(d.items, def, it.x, it.z, it.r, it.uid);
    if (!ok) throw new Error('starter item misplaced: ' + it.id);
  }
  for (const [id, def] of Object.entries(F.FURNITURE)) {
    if (!(def.price >= 0) || !F.CATS[def.cat] || !['floor', 'small', 'rug', 'wall'].includes(def.kind) || !(def.w > 0) || typeof def.build !== 'function') throw new Error('bad catalog entry ' + id);
  }
  if (F.FURNITURE_IDS.length < 30) throw new Error('catalog too small');
  const m = F.migrateHouse({ items: [{ uid: 1, id: 'nope', x: 0, z: 0 }, { uid: 2, id: 'sofa', x: 1, z: 1, r: 7 }, { uid: 3, id: 'tv', on: 99, x: 0, z: 0 }], owned: { sofa: 0, lava_lamp: 3 }, wall: 'bogus' });
  if (m.items.some((i) => i.id === 'nope' || i.id === 'tv')) throw new Error('bad items survived migration');
  if (m.items.find((i) => i.id === 'sofa').r !== 3) throw new Error('rotation not normalised');
  if (!m.items.some((i) => i.id === 'desk')) throw new Error('desk not restored');
  if (m.owned.sofa !== 1 || m.owned.lava_lamp !== 3 || m.wall !== 'cream') throw new Error('owned/styles ' + JSON.stringify(m));
  if (new Set(m.items.map((i) => i.uid)).size !== m.items.length || m.nextUid <= Math.max(...m.items.map((i) => i.uid))) throw new Error('uids');
  if (F.migrateHouse(null).items.length !== d.items.length) throw new Error('missing house -> default');
  const lvl = H.buildHouseLevel(H.furnitureColliders(d.items));
  const bed = d.items.find((i) => i.id === 'bed_single');
  if (!(lvl.groundAt(bed.x, bed.z, 2, 0.1, 0).y > 0.4)) throw new Error('bed has no collider');
  if (lvl.groundAt(0, 2, 0.1, 0.1, 0.2).y !== 0) throw new Error('open floor blocked');
  if (H.canPlaceFloor(d.items, F.FURNITURE.sofa, H.DOOR.x, 5.0, 0)) throw new Error('furniture allowed in the doorway');
});

await step('mode layouts: zones + hoop pads on walkable floor, symmetric, reachable', async () => {
  const { stageInfo, stageLevel, STAGE_IDS } = await import('../src/world/stage.js');
  for (const id of STAGE_IDS) {
    const d = stageInfo(id), m = d.modes;
    if (!m?.zones?.length || !m.hoop || !m.tip) throw new Error(`${id}: missing modes data`);
    const lvl = stageLevel(d, new PaintSystem({ size: 1024 }));
    const nav = new NavGrid(lvl, d.half, 1);
    const flat = (x, z, y) => Math.abs(lvl.heightAt(x, z).y - y) < 0.05;
    const spawns = [new THREE.Vector3(0, d.spawnY, -d.spawnZ), new THREE.Vector3(0, d.spawnY, d.spawnZ)];
    const reach = (p, what) => { for (const s of spawns) if (!nav.path(s, p, 20000)) throw new Error(`${id}: ${what} unreachable from spawn z=${s.z}`); };
    // zones: mostly flat at their height, the set is point-symmetric, bots can reach them
    const key = (z) => z.map((v) => v.toFixed(2)).join(',');
    const keys = new Set(m.zones.map(key));
    for (const [x0, z0, x1, z1, y] of m.zones) {
      if (!keys.has(key([-x1, -z1, -x0, -z0, y]))) throw new Error(`${id}: zone ${[x0, z0, x1, z1]} has no mirror`);
      let n = 0, k = 0, walk = null;
      for (let x = x0 + 0.25; x < x1; x += 0.5) for (let z = z0 + 0.25; z < z1; z += 0.5) { k++; if (flat(x, z, y)) { n++; walk ||= new THREE.Vector3(x, y, z); } }
      if (n / k < 0.75) throw new Error(`${id}: zone only ${Math.round(n / k * 100)}% walkable`);
      reach(walk, 'zone');
    }
    // hoop pads (team A's and its mirror) + tip-off spots
    for (const s of [1, -1]) {
      const { x, z, y, r } = m.hoop;
      let n = 0, k = 0;
      for (let a = -r; a <= r; a += 0.4) for (let b = -r; b <= r; b += 0.4) { if (a * a + b * b > r * r) continue; k++; if (flat(x * s + a, z * s + b, y)) n++; }
      if (n / k < 0.9) throw new Error(`${id}: hoop pad only ${Math.round(n / k * 100)}% flat`);
      reach(new THREE.Vector3(x * s, y, (z + 1.5) * s), 'hoop');
      const [tx, ty, tz] = m.tip;
      if (!flat(tx * s, tz * s, ty)) throw new Error(`${id}: tip-off spot not on floor at y=${ty}`);
      reach(new THREE.Vector3(tx * s, ty, tz * s), 'tip-off spot');
    }
  }
});

await step('stage geometry: no z-fighting faces, spawns flat and clear, mode spots reachable by bots', async () => {
  const { checkStage } = await import('./stagecheck.mjs');
  const { STAGE_IDS } = await import('../src/world/stage.js');
  const bad = [];
  for (const id of STAGE_IDS) {
    const { errors, info } = checkStage(id);
    for (const e of errors) bad.push(`${id}: ${e}`);
    const big = (info.islands || []).filter((i) => i.size >= 12);
    if (big.length) bad.push(`${id}: bots can't reach ${big.map((i) => `${i.size} m2 at (${i.at})`).join(', ')}`);
  }
  if (bad.length) throw new Error(bad.slice(0, 5).join(' | '));
});

await step('arsenal: 50-60 weapons, every def complete, models + bots know every class', async () => {
  const W = await import('../src/actors/weapons.js');
  const { MODELS } = await import('../src/actors/arsenal.js');
  const { preferredRange } = await import('../src/actors/bot.js');
  const n = W.WEAPON_IDS.length;
  if (n < 50 || n > 60) throw new Error(`${n} weapons`);
  const counts = {};
  for (const id of W.WEAPON_IDS) {
    const d = W.WEAPONS[id];
    if (d.id !== id || !W.CLASS_INFO[d.type] || !d.name || !d.desc || !d.cls) throw new Error('incomplete def ' + id);
    if (!W.SUBS[d.sub] || !W.SPECIALS[d.special]) throw new Error('bad kit ' + id);
    if (!MODELS[id]) throw new Error('no model spec ' + id);
    const st = Object.values(d.stats || {});
    if (st.length !== 5 || st.some((v) => !(v >= 0 && v <= 1))) throw new Error('bad stats ' + id);
    if (!(d.price >= 0) || !(d.level >= 1) || !(d.specialCost > 100)) throw new Error('bad unlock/special ' + id);
    if (d.story && (d.price !== 0 || W.BOT_WEAPON_IDS.includes(id))) throw new Error('story weapon for sale / for bots ' + id);
    if (d.scope === false && d.type !== 'charger') throw new Error('scope flag on a non-charger ' + id);
    if (!(preferredRange(d) > 0)) throw new Error('no bot range ' + id);
    counts[d.type] = (counts[d.type] || 0) + 1;
  }
  for (const c of W.CLASSES) if ((counts[c.type] || 0) < 3) throw new Error(`class ${c.type} has ${counts[c.type] || 0} weapons`);
  if (W.CLASSES.length < 13) throw new Error('missing new classes');
  if (!W.WEAPONS.snapshot || W.WEAPONS.snapshot.scope !== false) throw new Error('scopeless charger missing');
});

await step('collection: old saves migrate, achievements + unlocks, story rewards', async () => {
  const C = await import('../src/actors/collection.js');
  const R = await import('../src/actors/rewards.js');
  const G = await import('../src/actors/gear.js');
  const old = { owned: ['spritzer', 'roller'], gear: ['cap_red'], stats: { matches: 30, wins: 12, turf: 9000, kills: 80 }, level: 7, coins: 50, story: { v: 2, cleared: ['l1', 'l2', 'l3', 'l4', 'l5'], swatches: [] } };
  C.migrateCollection(old);
  for (const id of ['first_win', 'wins_10', 'story_s1']) if (!old.ach.includes(id)) throw new Error('earned achievement not marked: ' + id);
  if (old.ach.includes('wins_25') || C.newAchievements(old).length) throw new Error('achievement over-granted');
  if (!old.owned.includes('roller') || !old.prog || !old.rewards) throw new Error('migration lost data');
  // unlock rules: level, achievement, story
  const lv = C.weaponStatus(old, 'farsight'); if (lv.locked?.kind !== 'level') throw new Error('level lock ' + JSON.stringify(lv));
  const ach = C.weaponStatus({ ...old, level: 40 }, 'ripcord'); if (ach.locked?.kind !== 'ach') throw new Error('achievement lock ' + JSON.stringify(ach));
  const sty = C.weaponStatus(old, 'tidebreaker'); if (sty.locked?.kind !== 'story' || /island|tide/i.test(sty.locked.text)) throw new Error('island hint must stay secret ' + sty.locked?.text);
  if (C.gearStatus(old, G.HAT.crown_gold).locked?.kind !== 'ach') throw new Error('gear achievement lock');
  // battle tracking
  C.recordBattle(old, { won: true, mode: 'zones', wtype: 'charger', kills: 4, deaths: 0, turf: 1500, specials: 3, ko: true, skill: 'hard' });
  if (old.prog.classWins.charger !== 1 || old.prog.classSplats.charger !== 4 || old.prog.ko !== 1 || old.prog.flawless !== 1 || old.prog.hardWins !== 1 || old.prog.bestTurf !== 1500) throw new Error('tracking ' + JSON.stringify(old.prog));
  const fresh = C.newAchievements(old).map((a) => a.id);
  for (const id of ['zones_ko', 'flawless', 'hard_win', 'big_turf']) if (!fresh.includes(id)) throw new Error('not unlocked by tracking: ' + id);
  // story reward bookkeeping (no DOM): idempotent
  const p = { owned: ['spritzer'], gear: [] };
  if (!R.addStoryReward(p, 'underside') || R.addStoryReward(p, 'underside')) throw new Error('addStoryReward not idempotent');
  const U = R.STORY_REWARDS.underside;
  if (!p.owned.includes(U.weapon) || Object.values(U.gear).some((g) => !p.gear.includes(g)) || p.owned.filter((x) => x === U.weapon).length !== 1) throw new Error('reward items');
  if (!R.hasStoryReward(p, 'underside') || R.hasStoryReward(p, 'island')) throw new Error('hasStoryReward');
  for (const which of ['underside', 'island']) { const r = R.STORY_REWARDS[which]; if (!r.title || !G.HAT[r.gear.hat]?.story || !G.CLOTH[r.gear.clothes]?.story || !G.SHOE[r.gear.shoes]?.story) throw new Error('reward set ' + which); }
  const st = C.collectionStats(p);
  if (!(st.pct > 0 && st.pct < 100) || st.weapons[1] < 50 || st.gear[1] < 70 || st.ach[1] < 30) throw new Error('collection stats ' + JSON.stringify(st));
});

await step('all modules parse + import', async () => {
  const mods = ['util', 'engine/post', 'engine/input', 'world/env', 'world/textures', 'world/materials', 'world/plaza', 'world/stage', 'world/stagemap', 'world/stages/kit',
    'actors/character', 'actors/gear', 'world/news', 'world/rotation', 'actors/fighter', 'actors/weapons', 'actors/player', 'fx/particles', 'ui/hud', 'ui/menus', 'modes/battle', 'modes/plaza', 'audio'];
  mods.push('story/kit', 'story/info', 'story/progress', 'story/course', 'story/build', 'story/props', 'story/enemies', 'story/enemies2', 'story/mechanics', 'story/npcs', 'story/boss', 'story/boss2', 'story/boss3', 'story/hubs', 'story/sector1', 'story/sector2', 'story/sector3', 'story/levels', 'story/dialogue', 'story/hud', 'modes/story');
  mods.push('net/transport', 'net/room', 'net/netbattle', 'ui/minigame', 'world/tower', 'modes/tower');
  mods.push('world/furniture', 'world/house', 'ui/house', 'modes/house');
  mods.push('modes/modeinfo', 'modes/modekit', 'modes/zones', 'modes/hoops', 'ui/modehud');
  mods.push('actors/arsenal', 'actors/weaponmodels', 'actors/collection', 'actors/rewards', 'ui/weaponthumbs', 'ui/arsenalui');
  mods.push('world/seaside', 'world/cove', 'modes/cove', 'actors/rewards', 'island/info', 'island/progress', 'island/dialogue', 'island/build', 'island/mechanics', 'island/enemies', 'island/props', 'island/hub', 'island/act1', 'island/act2', 'island/act3', 'island/levels', 'island/boss', 'modes/island', 'modes/voyage');
  for (const m of mods) await import(`../src/${m}.js`);
});

await step('island story: data, save migration, level registry', async () => {
  const I = await import('../src/island/info.js');
  const P = await import('../src/island/progress.js');
  const { ISLE_LEVELS } = await import('../src/island/levels.js');
  if (I.ISLE_ORDER.length < 9) throw new Error('need at least 9 island levels');
  for (const id of I.ISLE_ORDER) {
    const inf = I.ISLE[id];
    if (!ISLE_LEVELS[id] || typeof ISLE_LEVELS[id].build !== 'function') throw new Error('no builder for ' + id);
    if (inf.cardIds.length !== (inf.boss ? 1 : 3)) throw new Error(`${id}: ${inf.cardIds.length} postcards`);
  }
  if (new Set(I.CARD_IDS).size !== I.CARD_IDS.length) throw new Error('duplicate postcard ids');
  if (!ISLE_LEVELS[I.ISLE_ORDER[I.ISLE_ORDER.length - 1]].boss) throw new Error('the last island level is not the boss');
  const m = P.migrateIsland({ cleared: ['i1', 'nope', 'i1'], cards: ['i1.c1', 'junk'], shards: -4, up: { armor: 99 }, flags: [1, 2] });
  if (m.cleared.join() !== 'i1' || m.cards.join() !== 'i1.c1' || m.shards !== 0 || m.up.armor !== 3 || Array.isArray(m.flags)) throw new Error('migration ' + JSON.stringify(m));
  if (P.migrateIsland(undefined).v !== P.ISLAND_V) throw new Error('missing island save -> default');
  const prof = { story: { up: { armor: 2 } } };
  const s = P.ensureIsland(prof);
  if (s !== prof.island || s.up.armor !== 2 || !s.flags.seeded || P.ensureIsland(prof) !== s) throw new Error('ensureIsland');
});

console.log(failures ? `\n${failures} failure(s)` : '\nall smoke checks passed');
process.exit(failures ? 1 : 0);
