// Act 2: the Old Heights. The Grand Arcade (tide locks: valves move the water and
// the barges ride it), Rooftop Washlines (laundry-line rails, chimney updrafts,
// gusts, crumbling roofs, gull drones) and the Last Broadcast (the dark PRISM NEWS
// building, power breakers, and Mother Undertow in the flooded studio pit).
import * as THREE from 'three';
import { std, glowMat, part, rod, canvasTexture, HFONT, BFONT } from '../story/kit.js';
import { crates, sign } from '../story/build.js';
import { P, lock, valve, gale, fog, beacon, vines, bush, wildTree, brokenNeon, fadedSign, rubble, puddle, seaAround, streamer, oldLamp, note, laundry } from './build.js';
import { stall, block } from './act1.js';
import { ISAY } from './dialogue.js';

// ============================================================== 2-1 The Flooded Arcade
export function buildI4(c) {
  const marble = { ...P.tiles, color: 0xb8b4ac };
  // ---- A: the entrance hall (dry), shopfronts either side
  c.box([-10, -1, -4], [10, 0, 24], marble);
  c.wall([-11, 0, -5], [11, 14, -4], P.facade);
  c.wall([-11, 0, -4], [-10, 14, 24], P.facade); c.wall([10, 0, -4], [11, 14, 24], P.facade);
  for (const [x, z] of [[-8.5, 4], [-8.5, 14], [8.5, 4], [8.5, 14]]) c.box([x - 1.5, 0, z - 3], [x + 1.5, 3.2, z + 3], { mat: 'wallpaper', color: 0x9a968e });
  c.spawnAt([0, 0, -1.5], 0);
  c.checkpoint([0, 0, 1], 0);
  c.enemy('smudge', [-2, 0, 10]); c.enemy('smudge', [3, 0, 16]);
  c.enemy('barnacler', [-8.5, 3.2, 14], { yaw: Math.PI / 2 });
  c.tip([-10, -4], [10, 12], 'The Grand Arcade flooded when the sea gates opened. The water still works the old <b>tide locks</b>.');
  c.shardLine([0, 0.1, 2], [0, 0.1, 20], 6);
  c.shard([8.5, 3.4, 4], true);
  // ---- B: the atrium lock (deep water) with barges; balconies on the first floor
  c.box([-10, -6, 24], [-6, 4.5, 62], marble); // west balcony (first floor)
  c.box([6, -6, 24], [10, 4.5, 62], marble);   // east balcony
  c.box([-6, -6, 61], [6, 0, 66], marble);     // north landing (ground floor)
  c.box([-6, -6, 22], [6, 0, 24], marble);
  c.wall([-11, 0, 24], [-10, 14, 66], P.facade); c.wall([10, 0, 24], [11, 14, 66], P.facade);
  lock(c, 'atrium', [-6, 24], [6, 61], [-0.8, 4.05], { start: 0, barges: [[-5.5, 24.6, 5.5, 28.6], [-5.5, 30.6, 5.5, 34.6], [-5.5, 36.6, 5.5, 40.6], [-5.5, 42.6, 5.5, 46.6], [-5.5, 48.6, 5.5, 52.6], [-5.5, 54.6, 5.5, 58.6]] });
  valve(c, 'up1', [-2.2, 0.6, 22.6], [2.2, 3.2, 23.0], 'pz', 'atrium', 1, { label: 'Valve open: the atrium is filling' });
  valve(c, 'down1', [9.55, 5.2, 50], [10, 7.6, 54], 'nx', 'atrium', 0, { label: 'Valve open: the atrium is draining' });
  // the north door opens from a switch up on the west balcony
  c.wall([-6, 0, 66], [-2, 9, 67], P.facade); c.wall([2, 0, 66], [6, 9, 67], P.facade);
  c.box([-2, 4.4, 66], [2, 9, 67], P.facade);
  c.box([-10, 0, 66], [-6, 9, 67], P.facade); c.box([6, 0, 66], [10, 9, 67], P.facade);
  c.door('i4door', [-2, 0, 66.1], [2, 4.4, 66.7], { dir: 'up' });
  c.paintSwitch('i4sw', [-10, 5.4, 56], [-9.55, 7.6, 59], 'px', { targets: ['i4door'], label: 'The north door rattles open' });
  c.swatchAt([-8, 5.8, 30]);
  c.enemy('barnacler', [8, 4.5, 36], { yaw: -Math.PI / 2 });
  c.enemy('mistral', [0, 6, 44], { radius: 3 });
  c.enemy('smudge', [-8, 4.5, 46]); c.enemy('smudge', [8, 4.5, 58]);
  c.checkpoint([0, 0, 21.5], 0);
  c.say([-6, 18], [6, 24], ISAY.i4_lock);
  c.say([6, 46], [10, 56], ISAY.i4_drain, { minY: 3.5 });
  c.tip([-6, 18], [6, 24], 'Paint the <b>valve wheel</b> on the wall. The water rises, and the <b>barges</b> ride up to the balconies.');
  c.tip([-10, 24], [10, 62], 'Deep water! Stay on the barges. The north door\'s switch is up on the <b>west balcony</b>; the drain valve is on the east one.', { minY: 3 });
  c.shardLine([-8, 4.6, 34], [-8, 4.6, 58], 6);
  c.shardLine([8, 4.6, 40], [8, 4.6, 60], 5);
  c.shard([0, 0.8, 44], true);
  // ---- C: the carousel over the flooded pit
  c.box([-12, -1, 67], [12, 0, 74.5], marble);
  c.box([-12, -1, 93.5], [12, 0, 102], marble);
  c.pad([0, 0, 73.4], [0, 3.2, 84], 2.6);
  c.wall([-13, 0, 66], [-12, 12, 102], P.paper); c.wall([12, 0, 66], [13, 12, 102], P.paper);
  c.box([-1.2, -6, 82.8], [1.2, 3.2, 85.2], P.dark); // the carousel's centre post
  for (let i = 0; i < 3; i++) c.mover([-1.4 + 7.5 * Math.cos(i * 2.094 - Math.PI / 2), -0.4, 84 + 7.5 * Math.sin(i * 2.094 - Math.PI / 2) - 1.4], [1.4 + 7.5 * Math.cos(i * 2.094 - Math.PI / 2), 0, 84 + 7.5 * Math.sin(i * 2.094 - Math.PI / 2) + 1.4], { orbit: { r: 7.5, w: 0.55 }, phase: i * 2.094 - Math.PI / 2, mat: 'wood', color: 0xc8a878 });
  c.swatchAt([0, 4.4, 84]);
  c.shard([0, 3.4, 84], true);
  puddle(c, -12, 12, 74.5, 93.5, -2.6, 0x4a6a70);
  c.checkpoint([0, 0, 69.5], 0);
  c.checkpoint([0, 0, 99], 0);
  c.say([-12, 67], [12, 72], ISAY.i4_carousel);
  c.tip([-12, 67], [12, 72], 'The old <b>carousel</b> still turns. Hop on a platform and ride it round to the far side.');
  c.enemy('mistral', [6, 3, 90], { radius: 2 });
  c.shardRing([0, 0.6, 84], 7.5, 9);
  // ---- D: the token tower (sponge stairs up to the second floor)
  c.box([-12, -1, 102], [12, 0, 122], marble);
  c.wall([-13, 0, 102], [-12, 14, 122], P.paper); c.wall([12, 0, 102], [13, 14, 122], P.paper);
  c.box([-12, 0, 116], [12, 9, 122], { mat: 'wallpaper', color: 0x8a8690 }); // the second-floor ledge
  for (let i = 0; i < 7; i++) { const x = -9 + i * 2.6, z = i % 2 ? 112.5 : 110.2; c.sponge([x, 0, z], [x + 2.6, 1.2 * (i + 1), z + 3.5]); }
  c.enemy('blotter', [8, 9, 119], { yaw: Math.PI });
  c.enemy('smudge', [-4, 0, 106]); c.enemy('smudge', [6, 0, 108]);
  c.checkpoint([-6, 0, 104], 0);
  c.tip([-12, 102], [12, 116], 'Paint the soggy <b>stuffed-toy bales</b>: they swell up into a staircase.', { maxY: 2 });
  c.shardLine([-7.7, 1.5, 112], [7.9, 8.7, 114], 7);
  brokenNeon(c, 'TOKEN TOWER', [0, 11, 115.95], 6, 1.1, Math.PI, '#3fe0d0', { dead: [2, 9] });
  // ---- E: under the broken dome: the prism sits in a flooded fountain
  c.box([-14, -1, 122], [14, 9, 132], marble); c.box([-14, -1, 142], [14, 9, 150], marble);
  c.box([-14, -1, 132], [-5.4, 9, 142], marble); c.box([5.4, -1, 132], [14, 9, 142], marble);
  c.wall([-15, 9, 122], [-14, 20, 150], P.facade); c.wall([14, 9, 122], [15, 20, 150], P.facade); c.wall([-14, 9, 150], [14, 20, 151], P.facade);
  // the fountain basin, sunk into the floor
  c.box([-5, 9 - 3.6, 132], [5, 9 - 3.2, 142], P.stone2);
  c.box([-5.4, 9 - 3.6, 131.6], [5.4, 9, 132], P.stone); c.box([-5.4, 9 - 3.6, 142], [5.4, 9, 142.4], P.stone);
  c.box([-5.4, 9 - 3.6, 132], [-5, 9, 142], P.stone); c.box([5, 9 - 3.6, 132], [5.4, 9, 142], P.stone);
  c.ramp([-1.5, 9 - 3.2, 132.1], [1.5, 9, 136], '-z', P.stone);
  lock(c, 'dome', [-5, 132], [5, 142], [9 - 3.6, 9 - 0.3], { start: 1 });
  valve(c, 'dome0', [13.55, 10, 135], [14, 12.4, 139], 'nx', 'dome', 0, { label: 'The fountain drains…' });
  c.coreAt([0, 9 - 3.2, 139], { gate: 'gate', need: ['lock:dome:0'] });
  c.enemy('barnacler', [-10, 9, 140], { group: 'gate', yaw: Math.PI / 2 });
  c.enemy('mistral', [6, 11.5, 128], { group: 'gate', radius: 2.5 });
  c.enemy('smudge', [-6, 9, 126], { group: 'gate' }); c.enemy('splotch', [8, 9, 146], { group: 'gate' });
  c.swatchAt([-12, 11.0, 148]);
  c.box([-14, 9, 146], [-10, 10, 150], P.wood);
  c.checkpoint([0, 9, 124], 0);
  c.tip([-14, 122], [14, 150], 'The prism is at the bottom of the fountain. Find the <b>valve</b> that drains it, and splash the guards.');
  c.shardRing([0, 9.1, 128], 2, 5);
  // ---- decor
  const glass = std(0x9ab0b8, 0.2, 0.3, { transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide });
  for (let z = 26; z < 62; z += 6) part(c.decor, new THREE.BoxGeometry(20, 0.2, 0.3), std(0x4a4a4e, 0.5, 0.5), { pos: [0, 13.8, z], shadow: false });
  part(c.decor, new THREE.PlaneGeometry(20, 38).rotateX(Math.PI / 2), glass, { pos: [0, 13.9, 43], shadow: false });
  part(c.decor, new THREE.SphereGeometry(13, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), glass, { pos: [0, 20, 136], shadow: false });
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; rod(c.decor, [Math.cos(a) * 13, 20, 136 + Math.sin(a) * 13], [Math.cos(a) * 2, 32, 136 + Math.sin(a) * 2], 0.12, std(0x3a3a3e, 0.5, 0.6), { shadow: false }); }
  // carousel canopy + horses on the platforms
  part(c.decor, new THREE.ConeGeometry(9, 3, 16, 1, true), std(0xc8a0a8, 0.8, 0, { side: THREE.DoubleSide }), { pos: [0, 7.5, 84], shadow: false });
  part(c.decor, new THREE.CylinderGeometry(0.4, 0.4, 5, 10), std(0xd8c070, 0.4, 0.6), { pos: [0, 5.6, 84] });
  brokenNeon(c, 'GRAND ARCADE', [0, 9, -3.9], 9, 1.6, 0, '#b06bff', { dead: [1, 8] });
  for (const [t, x, z, col] of [['TOYS', -8.5, 4, '#ffd36b'], ['SWEETS', -8.5, 14, '#ff7f6b'], ['RECORDS', 8.5, 4, '#5ec8ff'], ['HATS', 8.5, 14, '#9dff8a']]) fadedSign(c, t, [x + (x < 0 ? 1.55 : -1.55), 2.6, z], 2.4, 0.6, x < 0 ? Math.PI / 2 : -Math.PI / 2, { accent: col });
  vines(c, [-9.95, 13, 30], [1, 0, 0], 8, 3, 3); vines(c, [9.95, 13, 50], [-1, 0, 0], 8, 3, 3);
  for (const [x, z] of [[4, 6], [-4, 99], [10, 126]]) rubble(c, x, x > 8 ? 9 : 0, z, 1.2, 5);
  c.lamp([0, 12, 44], 0xd8e8f0, { intensity: 22, dist: 26, hang: 1 });
  c.lamp([0, 10, 84], 0xffe0b0, { intensity: 20, dist: 20, hang: 2 });
  c.level.killY = -4;
}

// ============================================================== 2-2 Rooftop Washlines
export function buildI5(c) {
  const roof = { mat: 'concrete', color: 0xa09a90 }, tile = { mat: 'wood', color: 0x8a6a5a };
  const R = (x0, x1, z0, z1, y, m = roof) => { c.box([x0, y - 3, z0], [x1, y, z1], { ...m, bottom: false }); c.column((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) * 0.96, (z1 - z0) * 0.96, y - 3, -40, 0x6a6660); };
  // ---- A: the first roofs, laundry rails between them
  R(-6, 6, -4, 14, 6);
  c.spawnAt([0, 6, -1.5], 0);
  c.checkpoint([0, 6, 1], 0);
  c.box([-6, 6, 10], [-3, 9, 14], { mat: 'container', color: 0x8a6a50 }); // water tank plinth
  c.enemy('blotter', [-4.5, 9, 12], { yaw: Math.PI });
  c.enemy('smudge', [3, 6, 8]);
  laundry(c, [2, 8.4, 14], [2, 8.0, 28], 8);
  c.rail([[2, 8.4, 14], [2, 8.0, 28]], { speed: 9 });
  R(-4, 8, 28, 40, 5.5);
  c.crumble([-4, 5.1, 40], [2, 5.5, 44], { color: 0x8a6a5a });
  c.crumble([2, 5.1, 40], [8, 5.5, 44], { color: 0x8a6a5a });
  R(-4, 8, 44, 52, 5.5);
  c.say([-6, 8], [6, 14], ISAY.i5_line);
  c.tip([-6, -4], [6, 14], 'Laundry lines are <b>rails</b> here: jump up, grab hold, and let go with <b>SPACE</b>.');
  c.tip([-4, 36], [8, 46], 'Old roof tiles <b>crumble</b>. Keep moving!');
  c.swatchAt([-4.5, 10.4, 12]);
  c.shardLine([0, 6.1, 2], [0, 6.1, 10], 4);
  c.shardLine([2, 7.6, 17], [2, 7.2, 26], 4);
  c.shardLine([-1, 5.6, 30], [-1, 5.6, 50], 6);
  // ---- B: the chimney row: updrafts lift you to the high ridge; gusts on the ridge
  R(-4, 8, 52, 60, 5.5);
  c.fan([2, 5.5, 56], { r: 1.4, h: 9, lift: 9.5 });
  R(-6, 10, 60, 84, 12, { mat: 'concrete', color: 0x9a948c });
  // windbreaks: short walls across the wind (shelter on their west side)
  c.box([6, 12, 63], [6.6, 13.8, 67.5], { mat: 'brick', color: 0x8a7a72 });
  c.box([0, 12, 69.5], [0.6, 13.8, 74], { mat: 'brick', color: 0x8a7a72 });
  c.box([5, 12, 76], [5.6, 13.8, 80.5], { mat: 'brick', color: 0x8a7a72 });
  gale(c, [-6, 11, 60], [10, 20, 84], [-1, 0.1], { force: 9, calm: 4, warn: 1.4, gust: 1.8 });
  for (const [x, z] of [[9, 62], [9, 70], [-5, 76], [9, 82]]) streamer(c, [x, 12, z], 2.4, 0xc8b8a0);
  c.enemy('drone', [2, 16, 70], { radius: 3 });
  c.enemy('drone', [0, 16, 80], { radius: 2.5 });
  c.checkpoint([2, 5.5, 54], 0);
  c.checkpoint([2, 12, 62], 0);
  c.say([-6, 60], [10, 66], ISAY.i5_gust, { minY: 11 });
  c.tip([-4, 52], [8, 60], 'Warm air from the old chimney: step into the <b>updraft</b> and ride it up.', { maxY: 9 });
  c.tip([-6, 60], [10, 84], 'Exposed ridge! The low walls are <b>windbreaks</b>. When the flags whip, duck behind one or swim.', { minY: 11 });
  c.shardLine([2, 12.1, 66], [2, 12.1, 82], 6);
  c.shard([9, 12.2, 66], true);
  // ---- C: the pigeon lofts (ambush on the big flat roof) and a sniper across the gap
  R(-14, 14, 84, 108, 11);
  c.box([-14, 11, 104], [-8, 15, 108], { mat: 'wood', color: 0x8a7a62 }); // the loft
  c.box([8, 11, 90], [14, 13, 96], { mat: 'wood', color: 0x8a7a62 });
  c.box([-3, 11, 94], [3, 12.2, 98], P.rust);
  R(18, 26, 96, 108, 16, { mat: 'concrete', color: 0x8a8680 });
  c.enemy('glint', [22, 16, 102], { yaw: -Math.PI / 2 });
  c.door('i5in', [-6, 11, 84.1], [10, 13.5, 84.7], { dir: 'down', open: true, stripes: false });
  c.arena('lofts', [-13.5, 10.5, 86], [13.5, 17, 107.5], {
    name: 'Pigeon Lofts', doors: ['i5in'], shards: 10,
    waves: [
      [{ kind: 'drone', pos: [-6, 15, 96], radius: 3 }, { kind: 'drone', pos: [6, 15, 100], radius: 3 }, { kind: 'smudge', pos: [0, 11, 102] }],
      [{ kind: 'pilfer', pos: [-10, 11, 92] }, { kind: 'smudge', pos: [10, 11, 100] }, { kind: 'drone', pos: [0, 16, 92], radius: 2 }, { kind: 'mistral', pos: [-8, 13, 100], radius: 2 }],
    ],
  });
  c.say([-14, 86], [14, 92], ISAY.i5_lofts, { minY: 10 });
  c.tip([-14, 84], [14, 108], 'A <b>Glint</b> across the gap! When its laser turns red, duck behind the lofts or dive.', { minY: 10 });
  c.swatchAt([-11, 16.4, 106]);
  // a ledge under the east eave, with a pad back up
  c.box([14, 8, 99], [16.4, 8.4, 104], { mat: 'wood', color: 0x7a6a58 });
  c.swatchAt([15.2, 9.6, 100.4]);
  c.pad([15.2, 8.4, 103], [11, 11, 102], 2.2);
  c.shardRing([0, 11.2, 96], 4, 8);
  // ---- D: the long washline down, a window-washer gondola up the last facade
  laundry(c, [10, 13.4, 108], [10, 11.0, 124], 8);
  c.rail([[10, 13.4, 108.5], [10, 11.0, 124]], { speed: 10 });
  R(4, 14, 124, 132, 9.5);
  c.mover([-1.5, 9.1, 128.5], [1.5, 9.5, 131.5], { trigger: 'ride', path: [[0, 0, 0], [0, 7, 0]], speed: 1.8, color: 0x8a9aa8 });
  R(-8, 4, 120, 128, 9.5);
  c.checkpoint([9, 9.5, 126], 0);
  c.tip([-2, 124], [4, 134], 'A window-washer\'s <b>gondola</b>. Step on: it climbs the bell tower.', { minY: 8 });
  c.shardLine([10, 12.8, 111], [10, 11.4, 122], 5);
  // ---- E: the bell tower roof: the prism and its guards
  R(-8, 8, 132, 148, 16.5, { mat: 'concrete', color: 0x9a948c });
  c.box([-2, 16.5, 144], [2, 17.5, 148], P.stone);
  c.enemy('warden', [-4, 16.5, 140], { group: 'gate', yaw: Math.PI });
  c.enemy('warden', [4, 16.5, 140], { group: 'gate', yaw: Math.PI });
  c.enemy('smudge', [0, 16.5, 138], { group: 'gate' });
  c.coreAt([0, 17.5, 146], { gate: 'gate' });
  c.checkpoint([0, 16.5, 134], 0);
  c.tip([-8, 132], [8, 148], '<b>Wardens</b>: shields up front. Circle round them, or lob a bomb over.', { minY: 15 });
  c.shardRing([0, 16.6, 140], 3, 6);
  // ---- decor: the city below, chimneys, water tanks, aerials, laundry everywhere
  seaAround(c, -30, { color: 0x6a7a7c });
  for (const [x, z, h] of [[-12, 20, 9], [14, 30, 8], [-14, 60, 10], [16, 66, 14], [-20, 96, 9], [-16, 130, 12], [18, 140, 11], [20, 20, 7]]) {
    c.column(x, z, 8, 8, h, -40, 0x8a847c);
    part(c.decor, new THREE.BoxGeometry(8.4, 0.4, 8.4), std(0x6a5a50, 0.8), { pos: [x, h + 0.2, z], shadow: false });
  }
  for (const [x, z, y] of [[4, -2, 6], [-4, 30, 5.5], [-4, 64, 12], [12, 88, 11], [-6, 124, 9.5]]) { part(c.decor, new THREE.BoxGeometry(0.8, 2.2, 0.8), std(0x7a5a4a, 0.8), { pos: [x, y + 1.1, z] }); part(c.decor, new THREE.BoxGeometry(1, 0.2, 1), std(0x3a3a3e, 0.6), { pos: [x, y + 2.3, z], shadow: false }); }
  part(c.decor, new THREE.CylinderGeometry(1.3, 1.3, 2.4, 12), std(0x8a6a50, 0.8), { pos: [-4.5, 10.6, 12], shadow: false });
  for (const [a, b] of [[[-6, 9, 20], [6, 9.4, 22]], [[-4, 8, 46], [8, 8.4, 48]], [[-14, 14, 90], [-8, 13.6, 86]]]) laundry(c, a, b, 6);
  for (const [x, z] of [[0, 4], [6, 90]]) rubble(c, x, z > 80 ? 11 : 6, z, 1, 4);
  // the bell
  part(c.decor, new THREE.CylinderGeometry(0.9, 1.3, 1.6, 14, 1, true), std(0xb08a40, 0.3, 0.8, { side: THREE.DoubleSide }), { pos: [0, 21.4, 146] });
  for (const [x, z] of [[-1.8, 144.2], [1.8, 144.2], [-1.8, 147.8], [1.8, 147.8]]) part(c.decor, new THREE.BoxGeometry(0.3, 4.5, 0.3), std(0x5a5650, 0.8), { pos: [x, 20.7, z] });
  part(c.decor, new THREE.ConeGeometry(3, 2, 4), std(0x6a4a3a, 0.8), { pos: [0, 24, 146], rot: [0, Math.PI / 4, 0] });
  c.lamp([0, 12, 2], 0xfff0d8, { intensity: 14, dist: 16, hang: 1, light: false });
  c.level.killY = -8;
}

// ============================================================== 2-3 The Last Broadcast
export function buildI6(c) {
  const carpet = { mat: 'woodFloor', color: 0x7a6a64 }, wall = { mat: 'wallpaper', color: 0x7a7480 };
  // ---- A: the PRISM NEWS lobby (dark: the power's been off for forty years)
  c.box([-10, -1, -4], [10, 0, 26], carpet);
  c.wall([-11, 0, -5], [11, 9, -4], wall); c.wall([-11, 0, -4], [-10, 9, 26], wall); c.wall([10, 0, -4], [11, 9, 26], wall);
  c.box([-4, 0, 8], [4, 1.1, 9.4], P.wood); // reception desk
  c.spawnAt([0, 0, -1.5], 0);
  c.checkpoint([0, 0, 1], 0);
  c.lantern([-6, 0, 4], { r: 8, color: 0xffd8a0, lit: true });
  c.lantern([6, 0, 14], { r: 8, color: 0xffd8a0 });
  c.lantern([-6, 0, 22], { r: 8, color: 0xffd8a0 });
  c.enemy('smudge', [3, 0, 16]); c.enemy('pilfer', [-5, 0, 18]);
  c.say([-10, 2], [10, 10], ISAY.i6_dot);
  c.tip([-10, -4], [10, 10], 'No power, no lights. Your ink <b>glows</b> in the dark. Paint the floor under the old lamps to light them.');
  c.shardLine([0, 0.1, 2], [0, 0.1, 6], 3);
  c.shardLine([0, 0.1, 11], [0, 0.1, 24], 5);
  c.swatchAt([0, 2.4, 8.7]);
  // ---- B: the tape corridor: a membrane, a timed studio door, a sniper
  c.box([-3, -1, 26], [3, 0, 64], carpet);
  c.wall([-4, 0, 26], [-3, 7, 64], wall); c.wall([3, 0, 26], [4, 7, 64], wall);
  c.wall([-10, 0, 25], [-3, 9, 26], wall); c.wall([3, 0, 25], [10, 9, 26], wall);
  c.membrane([-3, 0, 34], [3, 3.6, 34.4]);
  c.box([-3, 3.6, 34], [3, 7, 34.4], wall);
  c.door('studio1', [-3, 0, 48], [3, 4.2, 48.5], { dir: 'up' });
  c.box([-3, 4.2, 48], [3, 7, 48.5], wall);
  c.paintSwitch('t1', [-3, 1.2, 44], [-2.6, 3.2, 46.5], 'px', { targets: ['studio1'], timed: 6, label: 'Studio door' });
  c.lantern([0, 0, 30], { r: 7, color: 0xb8e0ff }); c.lantern([0, 0, 41], { r: 7, color: 0xb8e0ff }); c.lantern([0, 0, 56], { r: 7, color: 0xb8e0ff });
  c.enemy('glint', [0, 0, 62], { yaw: Math.PI });
  c.enemy('smudge', [1, 0, 39]);
  c.checkpoint([0, 0, 28], 0);
  c.checkpoint([0, 0, 50.5], 0);
  c.tip([-3, 28], [3, 34], 'A shimmering <b>membrane</b>. Dive into your ink and swim straight through.');
  c.tip([-3, 38], [3, 48], 'A <b>timed switch</b>: the studio door only stays open a few seconds. Paint, then run!');
  c.tip([-3, 50], [3, 64], 'Red laser at the end of the hall: a <b>Glint</b>. Dive when it flashes red, then rush it.');
  c.shardLine([0, 0.1, 36], [0, 0.1, 46], 4);
  c.shardLine([0, 0.1, 52], [0, 0.1, 60], 3);
  // ---- C: the studio: Mother Undertow in the flooded pit; three breakers bring the power back
  c.wall([-19, 0, 63], [-3, 10, 64], wall); c.wall([3, 0, 63], [19, 10, 64], wall); c.box([-3, 7, 63], [3, 10, 64], wall);
  c.wall([-19, 0, 64], [-18, 10, 104], wall); c.wall([18, 0, 64], [19, 10, 104], wall); c.wall([-19, 0, 104], [19, 10, 105], wall);
  c.door('i6in', [-3, 0, 63.1], [3, 7, 63.7], { dir: 'down', open: true });
  // the flooded pit in the middle of the studio floor (no floor: it's deep)
  c.box([-18, -1, 64], [-8, 0, 104], carpet); // (re-stated so the pit edges read clearly)
  c.box([8, -1, 64], [18, 0, 104], carpet);
  c.box([-8, -1, 64], [8, 0, 74], carpet); c.box([-8, -1, 92], [8, 0, 104], carpet);
  puddle(c, -8, 8, 74, 92, -1.2, 0x5a7a80);
  // the news desk set (north) and camera rigs as cover
  c.box([-6, 0, 96], [6, 1.2, 98.5], { mat: 'wood', color: 0x6a5a6a });
  c.box([-6, 0, 100], [6, 2.4, 104], { mat: 'container', color: 0x4a4a5a });
  for (const [x, z] of [[-13, 72], [13, 72], [-13, 88], [13, 88]]) c.box([x - 0.8, 0, z - 0.8], [x + 0.8, 2.2, z + 0.8], P.rust2);
  c.paintSwitch('b1', [-18, 2.2, 78], [-17.55, 4.6, 82], 'px', { label: 'Breaker 1 on' });
  c.paintSwitch('b2', [17.55, 2.2, 84], [18, 4.6, 88], 'nx', { label: 'Breaker 2 on' });
  c.paintSwitch('b3', [-2, 3.0, 103.55], [2, 5.4, 104], 'nz', { label: 'Breaker 3 on' });
  c.enemy('undertow', [0, -1.2, 83], { big: true, group: 'gate', pool: [[-8, 74.5], [8, 91.5], -1.2] });
  c.enemy('smudge', [-12, 0, 96], { group: 'gate' }); c.enemy('smudge', [12, 0, 96], { group: 'gate' });
  c.coreAt([0, 1.2, 97.2], { gate: 'gate', need: ['switch:b1', 'switch:b2', 'switch:b3'] });
  c.arena('studio', [-17.5, -0.5, 66], [17.5, 9, 103.5], {
    name: 'The Last Broadcast', doors: ['i6in'], shards: 12,
    waves: [[{ kind: 'mistral', pos: [-10, 3, 80], radius: 3 }, { kind: 'mistral', pos: [10, 3, 90], radius: 3 }, { kind: 'smudge', pos: [0, 0, 70] }]],
  });
  c.checkpoint([0, 0, 65.5], 0);
  c.say([-18, 64], [18, 70], ISAY.i6_nest);
  c.say([-18, 74], [18, 92], ISAY.i6_power);
  c.tip([-18, 64], [18, 104], '<b>Mother Undertow</b>: watch for the ripple ring, sidestep, and splash her while she flops. Paint the three <b>breakers</b> too!');
  c.swatchAt([13, 3.6, 88]);
  c.swatchAt([-4, 3.6, 102]);
  c.shardRing([0, 0.2, 69], 3, 6);
  c.shardLine([-13, 0.2, 76], [-13, 0.2, 86], 4);
  // studio lights: dark until the breakers are on
  const lights = [];
  for (const [x, z] of [[-10, 74], [10, 74], [-10, 92], [10, 92], [0, 83]]) {
    rod(c.decor, [x, 10, z], [x, 8.6, z], 0.03, std(0x2b2833, 0.6), { shadow: false });
    const m = std(0x3a3a40, 0.4, 0.4, { emissive: 0x000000 });
    part(c.decor, new THREE.CylinderGeometry(0.5, 0.3, 0.6, 10), m, { pos: [x, 8.3, z], rot: [Math.PI, 0, 0], shadow: false });
    lights.push(m);
  }
  c.updaters.push((dt, S) => {
    const n = ['b1', 'b2', 'b3'].filter((b) => S.mech?.flag('switch:' + b)).length;
    for (let i = 0; i < lights.length; i++) lights[i].emissive.setHex(i < n * 2 ? 0xfff0d0 : 0x000000);
    if (n === 3 && !S._dotDone) { S._dotDone = true; S.hud.dialog([{ who: 'dot', radio: true, text: '…the Admiral has opened the sea gates. On purpose. I saw it with my own eyes. Get to the boats. Everyone. <b>Now.</b>' }], { blocking: false }); }
  });
  // ---- decor: tapes, framed photos of Dot, the PRISM NEWS logo, camera booms
  const logo = canvasTexture(512, 192, (ctx, w, h) => { ctx.fillStyle = '#20202a'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#ffb84f'; ctx.font = `86px ${HFONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('PRISM NEWS', w / 2, 86); ctx.font = `800 22px ${BFONT}`; ctx.fillStyle = '#f4ecdc'; ctx.fillText('LIVE EVERY EVENING · WITH DOT DELACROIX', w / 2, 152); });
  c.sign(logo, [0, 6.4, 103.9], 8, 3, Math.PI);
  c.sign(logo, [0, 5.4, -3.9], 6, 2.25, 0);
  for (let i = 0; i < 4; i++) {
    const ph = canvasTexture(128, 160, (ctx, w, h) => { ctx.fillStyle = '#5a4a3a'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#8a8a88'; ctx.fillRect(8, 8, w - 16, h - 16); ctx.fillStyle = '#c8c4bc'; ctx.beginPath(); ctx.ellipse(w / 2, 70, 24, 30, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#6a6460'; ctx.fillRect(w / 2 - 34, 100, 68, 50); ctx.fillStyle = '#3a3430'; ctx.font = `800 13px ${BFONT}`; ctx.textAlign = 'center'; ctx.fillText(['DOT · 1st SHOW', 'DOT · AWARD', 'DOT & CREW', 'DOT · FINAL'][i], w / 2, h - 14); });
    c.sign(ph, [i < 2 ? -9.95 : 9.95, 2.4, 6 + (i % 2) * 8], 1.2, 1.5, i < 2 ? Math.PI / 2 : -Math.PI / 2);
  }
  note(c, ['SHOW 14,610', 'Rundown:', '1. Weather (fog)', '2. More fog', '3. Sign off'], [9.96, 1.8, 20], -Math.PI / 2, { paper: '#d8d8d0' });
  for (const [x, z] of [[-2.9, 40], [2.9, 58]]) for (let k = 0; k < 4; k++) part(c.decor, new THREE.BoxGeometry(0.2, 0.3, 0.5), std(0x2a2a30, 0.6), { pos: [x, 0.15 + k * 0.32, z + (k % 2) * 0.2], shadow: false });
  for (const [x, z] of [[-13, 72], [13, 72], [-13, 88], [13, 88]]) { part(c.decor, new THREE.BoxGeometry(1, 0.7, 1.4), std(0x2a2a30, 0.5, 0.4), { pos: [x, 2.6, z] }); rod(c.decor, [x, 2.2, z], [x * 0.6, 6, z], 0.06, std(0x4a4a4e, 0.6, 0.5), { shadow: false }); }
  vines(c, [-9.95, 8.6, 18], [1, 0, 0], 4, 2, 2);
  for (const [x, z] of [[5, 2], [-14, 100]]) rubble(c, x, 0, z, 1, 4);
  c.level.killY = -4;
}
