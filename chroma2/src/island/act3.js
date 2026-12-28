// Act 3: the Pale Tide. The lighthouse climb (fog bands, beacons, gusts off the
// point, a warm-air shaft inside the tower), Pallor's Wake (the bleach tide chases
// you up the canal to the tower square) and the summit of the snapped Clash Tower.
import * as THREE from 'three';
import { std, glowMat, part, rod, canvasTexture, HFONT } from '../story/kit.js';
import { crates, sign } from '../story/build.js';
import { P, isleOf, tide, fog, beacon, gale, lock, valve, vines, bush, wildTree, brokenNeon, fadedSign, rubble, puddle, seaAround, highWater, bleachBarrels, streamer, oldLamp, note, laundry } from './build.js';
import { rockPile } from '../world/seaside.js';
import { block } from './act1.js';
import { ISAY } from './dialogue.js';

// ============================================================== 3-1 Lighthouse Climb
export function buildI7(c) {
  const rock = { mat: 'concreteDark', color: 0x8a8478 }, plank = { mat: 'wood', color: 0x8a7a62 }, white = { mat: 'concrete', color: 0xc8c2b4 };
  // ---- A: the keeper's cottage on the point
  c.box([-16, -3, -30], [16, 0, -9], rock);
  c.box([-14, 0, -27], [-6, 3.4, -20], { mat: 'brick', color: 0xb8a898 }); // cottage (solid; the door is decor)
  c.box([-6, 0, -25], [-5.4, 2.6, -22], P.wood); // the porch table
  c.spawnAt([4, 0, -26], 0);
  c.checkpoint([4, 0, -23], 0);
  c.enemy('smudge', [8, 0, -16]); c.enemy('smudge', [-2, 0, -14]);
  c.swatchAt([-5.7, 3.8, -23.5]);
  c.tip([-16, -30], [16, -18], 'Wick\'s lighthouse. Two hundred and twelve steps. The walkway spirals up the <b>outside</b> first.');
  c.shardLine([4, 0.1, -21], [4, 0.1, -12], 4);
  // ---- B: turn 1 of the outside walkway (sea fog, beacons at the corners)
  c.box([-6, 0, -6], [6, 9.6, 6], white); // the tower's base (the room above is hollow)
  const side = (min, max, rise) => c.ramp(min, max, rise, plank);
  const land = (x0, z0, y) => c.box([x0, y - 0.4, z0], [x0 + 3, y, z0 + 3], plank);
  land(-9, -9, 0.4);
  side([-6, 0, -9], [6, 2.4, -6], '+x'); land(6, -9, 2.4);
  side([6, 2.4, -6], [9, 4.8, 6], '+z'); land(6, 6, 4.8);
  c.crumble([-2, 4.8 + 0.6, 6.2], [2, 4.8 + 1.2, 8.8], { color: 0x8a7a62 });
  side([2, 4.8, 6], [6, 6.0, 9], '-x'); side([-6, 6.0, 6], [-2, 7.2, 9], '-x'); land(-9, 6, 7.2);
  side([-9, 7.2, -6], [-6, 9.6, 6], '-z'); land(-9, -9, 9.6);
  c.box([-6, 9.2, -9], [1.5, 9.6, -6], plank); // to the door
  fog(c, [-10, -1, -10], [10, 8.6, 10]);
  beacon(c, [7.5, 2.4, -7.5], { r: 6 }); beacon(c, [7.5, 4.8, 7.5], { r: 6 }); beacon(c, [-7.5, 7.2, 7.5], { r: 6 });
  c.enemy('mistral', [8, 6, 0], { radius: 2 });
  c.enemy('smudge', [7.5, 2.4, -7.5]);
  c.enemy('mistral', [-8, 10, 0], { radius: 2 });
  c.checkpoint([-7.5, 0.4, -7.5], Math.PI / 2);
  c.tip([-10, -10], [10, 10], 'Sea fog clings to the lower walkway. Light the <b>beacons</b> on the landings as you climb.', { maxY: 8 });
  c.tip([-6, 5], [6, 10], 'Rotten planks! The gap\'s bridged by boards that <b>crumble</b>.', { minY: 4, maxY: 7 });
  c.shardLine([-5, 0.6, -7.5], [5, 2.3, -7.5], 5);
  c.shardLine([7.5, 2.8, -5], [7.5, 4.7, 5], 5);
  c.shardLine([-7.5, 7.5, 5], [-7.5, 9.5, -5], 5);
  // ---- C: inside the tower: a warm-air shaft up to the keeper's gallery
  const room = { mat: 'wallpaper', color: 0x9a8c7a };
  c.box([-6, 9.6, -6], [-1.5, 22, -5.4], room); c.box([1.5, 9.6, -6], [6, 22, -5.4], room); c.box([-1.5, 13, -6], [1.5, 22, -5.4], room);
  c.box([-6, 9.6, 5.4], [-1.5, 22, 6], room); c.box([1.5, 9.6, 5.4], [6, 22, 6], room); c.box([-1.5, 9.6, 5.4], [1.5, 19.2, 6], room);
  c.box([-6, 9.6, -5.4], [-5.4, 22, 5.4], room); c.box([5.4, 9.6, -5.4], [6, 22, 5.4], room);
  c.box([-6, 22, -6], [6, 28.8, 6], { ...white, bottom: true }); // upper tower (its top is the gallery)
  c.box([-5.4, 9.6, 3.0], [5.4, 19.2, 5.4], { mat: 'wood', color: 0x7a6248 }); // the keeper's gallery ledge
  c.box([-5.4, 15, -5.4], [-3.6, 15.4, 2], { mat: 'wood', color: 0x7a6248 }); // a high beam (postcard)
  c.fan([0, 9.6, -1], { r: 1.5, h: 11, lift: 10 });
  c.door('i7door', [-1.5, 19.2, 5.45], [1.5, 22, 5.95], { dir: 'up' });
  c.paintSwitch('i7sw', [-3.6, 19.8, 5.0], [-2.0, 21.4, 5.4], 'nz', { targets: ['i7door'], label: 'The upper door creaks open' });
  c.swatchAt([-4.5, 16.4, -3]);
  c.checkpoint([0, 9.6, -4.2], 0);
  c.enemy('glint', [4, 19.2, 4.2], { yaw: Math.PI });
  c.say([-5.4, -5.4], [5.4, -2], ISAY.i7_logbook, { minY: 9 });
  c.tip([-5.4, -5.4], [5.4, 3], 'Warm air from the old oil lamp still rises up the middle. Step into the <b>updraft</b>.', { minY: 9, maxY: 15 });
  c.tip([-5.4, 3], [5.4, 5.4], 'Paint the <b>switch</b> by the door to get back outside.', { minY: 18 });
  c.shardLine([0, 11, -1], [0, 18, -1], 5);
  // ---- D: turn 2 outside, high up: gusts off the point, a missing section (ink rail), a sniper on a sea stack
  c.box([-1.5, 18.8, 6], [1.5, 19.2, 9], plank);
  side([-6, 19.2, 6], [-1.5, 20.2, 9], '-x'); land(-9, 6, 20.2);
  side([-9, 20.2, -6], [-6, 22.6, 6], '-z'); land(-9, -9, 22.6);
  side([-6, 22.6, -9], [-1, 23.6, -6], '+x');
  c.rail([[-1, 25.0, -7.5], [4.6, 26.2, -7.5]], { speed: 8 });
  side([4, 24.0, -9], [6, 24.6, -6], '+x'); land(6, -9, 24.6);
  side([6, 24.6, -6], [9, 27.0, 6], '+z'); land(6, 6, 27.0);
  side([-2, 27.0, 6], [6, 28.8, 9], '-x');
  gale(c, [-11, 19, -11], [11, 30, 11], [0, 1], { force: 7, calm: 4.5, warn: 1.5, gust: 1.6, radial: [0, 0] });
  for (const [x, z, y] of [[-8.6, 7.4, 20.2], [-8.6, -8.6, 22.6], [8.6, -8.6, 24.6], [8.6, 8.6, 27]]) streamer(c, [x, y, z], 2.2, 0xd8433a);
  // the sea stack with a Glint (and a postcard; a pad gets you there and back)
  c.box([14, -20, -12], [19, 22, -7], rock);
  c.enemy('glint', [16.5, 22, -9.5], { yaw: -Math.PI / 2 });
  c.pad([8.4, 24.6, -8.4], [16.5, 22, -9.5], 3);
  c.pad([16.5, 22, -11.2], [7.0, 24.6, -7.0], 3);
  c.swatchAt([17.8, 23.3, -8]);
  c.checkpoint([0, 19.2, 7.5], -Math.PI / 2);
  c.checkpoint([6.8, 24.6, -6.6], 0);
  c.say([-10, 5], [2, 10], ISAY.i7_gust, { minY: 18 });
  c.tip([-10, -10], [10, 10], 'The wind up here pushes you <b>off the edge</b>. When the pennants whip, <b>dive into your ink</b> and hold on.', { minY: 18, maxY: 27 });
  c.tip([-6, -9], [2, -6], 'The walkway\'s gone. Jump up to the <b>ink rail</b> on the old signal wire.', { minY: 22 });
  c.shardLine([-7.5, 20.6, 4], [-7.5, 22.5, -4], 4);
  c.shardLine([7.5, 25, -4], [7.5, 26.9, 4], 4);
  c.shard([16.5, 22.3, -11], true);
  // ---- E: the gallery and the empty lantern room
  c.box([-6.4, 28.8, -6.4], [-6, 30, 6.4], { render: false, paintable: false }); c.box([6, 28.8, -6.4], [6.4, 30, 6.4], { render: false, paintable: false });
  c.box([-6, 28.8, -6.4], [6, 30, -6], { render: false, paintable: false });
  c.enemy('warden', [-3, 28.8, 3], { group: 'gate', yaw: Math.PI });
  c.enemy('warden', [3, 28.8, -3], { group: 'gate', yaw: 0 });
  c.enemy('mistral', [0, 31, 4], { group: 'gate', radius: 2 });
  c.coreAt([0, 28.8, 0], { gate: 'gate' });
  c.checkpoint([-3, 28.8, 5], Math.PI);
  c.say([-6, -6], [6, 6], ISAY.i7_top, { minY: 28 });
  c.shardRing([0, 28.9, 0], 3, 6);
  // ---- decor
  seaAround(c, -18, { color: 0x5a8a8c });
  c.decor.add(rockPile([[0, -10, -20, 22, 11, 14], [10, -12, 4, 14, 11, 14], [-10, -12, 4, 14, 11, 14], [16.5, -10, -9.5, 4, 10, 4]], { seed: 41, moss: 0x7a9a5a }));
  for (let y = 1.7; y < 28; y += 3.4) part(c.decor, new THREE.BoxGeometry(12.2, 1.7, 12.2), std(Math.round(y / 3.4) % 2 ? 0xa8584a : 0xd8d2c4, 0.7), { pos: [0, y, 0], shadow: false });
  const glass = std(0xdce8e8, 0.1, 0.2, { transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
  part(c.decor, new THREE.CylinderGeometry(3, 3, 3.6, 12, 1, true), glass, { pos: [0, 30.6, 0], shadow: false });
  part(c.decor, new THREE.ConeGeometry(3.6, 2.2, 12), std(0xa8584a, 0.6), { pos: [0, 33.5, 0] });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; part(c.decor, new THREE.BoxGeometry(0.12, 3.6, 0.12), std(0x2b2f45, 0.5, 0.5), { pos: [Math.cos(a) * 3, 30.6, Math.sin(a) * 3], shadow: false }); }
  part(c.decor, new THREE.CylinderGeometry(1.0, 1.2, 0.8, 12), std(0xb08a40, 0.3, 0.8), { pos: [0, 29.2, 0], shadow: false }); // the empty lamp cradle
  part(c.decor, new THREE.ConeGeometry(2.2, 1.6, 4), std(0x8a4a3a, 0.8), { pos: [-10, 4.2, -23.5], rot: [0, Math.PI / 4, 0] });
  note(c, ['KEEPER\'S LOG', 'Day 1: fog.', 'Day 2: fog.', 'Day 3: fog. Bix', 'says hello.'], [-5.42, 13, 0], Math.PI / 2, { paper: '#e8dcc0' });
  note(c, ['Pallor came by.', 'Took the heart.', 'Said "spotless".', 'I said "rude".'], [5.42, 13, 0], -Math.PI / 2, { paper: '#e8dcc0' });
  bush(c, [-14, 0, -12], 1.2); bush(c, [12, 0, -28], 1);
  oldLamp(c, [10, 0, -20]);
  c.lamp([0, 21, 0], 0xffc070, { intensity: 16, dist: 14, hang: 0.8 });
  c.level.killY = -14;
}

// ============================================================== 3-2 Pallor's Wake
export function buildI8(c) {
  const quay = { ...P.stone, color: 0x98968e }, canal = { mat: 'concreteDark', color: 0x7a7c78 };
  // ---- A: the sea gates (wide open), the tide starts as soon as you pass them
  c.box([-12, -2, -6], [12, 0, 22], quay);
  c.wall([-13, 0, -7], [13, 12, -6], P.wall);
  c.wall([-13, 0, -6], [-12, 12, 22], P.wall); c.wall([12, 0, -6], [13, 12, 22], P.wall);
  c.spawnAt([0, 0, -3], 0);
  c.checkpoint([0, 0, 0], 0);
  c.ramp([-12, 0, 18], [-6, 1.6, 22], '+z', quay);
  c.flood({ y0: -1.5, ymax: 17.5, rate: 0.17, min: [-12, -6], max: [12, 150], drains: ['w1', 'w2', 'w3'], drop: 3.5, start: [[-12, -2, 9], [12, 6, 13]], color: 0xd3e0e4 });
  c.enemy('smudge', [-4, 0, 16]); c.enemy('smudge', [5, 0, 18]);
  c.say([-12, 8], [12, 12], ISAY.i8_tide);
  c.say([-12, -6], [12, 6], ISAY.i8_gates);
  c.tip([-12, -6], [12, 8], 'Pallor left the sea gates open. Once you go through, the <b>bleach tide</b> follows you all the way up. Keep climbing!');
  c.tip([-12, 10], [12, 40], 'Paint the <b>drains</b> (grilles on the walls) to hold the tide back a little.');
  c.shardLine([0, 0.1, 2], [0, 0.1, 20], 6);
  // ---- B: up the canal walls (stepped ledges both sides, the canal floor stays low)
  c.box([-6, -3, 22], [6, -1, 64], canal);
  c.box([-12, -2, 22], [-6, 1.6, 34], quay); c.box([6, -2, 26], [12, 2.6, 38], quay);
  c.box([-12, -2, 38], [-6, 3.8, 50], quay); c.box([6, -2, 42], [12, 5.0, 54], quay);
  c.box([-12, -2, 54], [-6, 6.2, 64], quay);
  c.wall([-13, 0, 22], [-12, 14, 64], P.brick); c.wall([12, 0, 22], [13, 14, 64], P.brick);
  crates(c, [[-8, 1.6, 33, 1.4, 1.1], [9, 2.6, 37, 1.4, 1.1], [-9, 3.8, 49, 1.4, 1.1], [8, 5.0, 53, 1.4, 1.1]], P.wood);
  c.pad([-9, 1.6, 30], [9, 2.6, 30], 2.4); c.pad([9, 2.6, 34], [-9, 3.8, 41], 2.4);
  c.pad([-9, 3.8, 46], [9, 5.0, 45], 2.4); c.pad([9, 5.0, 51], [-9, 6.2, 57], 2.4);
  c.drain('w1', [-12, 2.4, 26], [-11.6, 4.4, 29], 'px');
  c.drain('w2', [11.6, 6.0, 46], [12, 8.0, 49], 'nx');
  c.enemy('barnacler', [9, 5.0, 46], { yaw: -Math.PI / 2 });
  c.enemy('mistral', [0, 5, 44], { radius: 3 });
  c.enemy('smudge', [-9, 3.8, 42]);
  c.checkpoint([-9, 1.6, 25], 0);
  c.checkpoint([-9, 6.2, 60], 0);
  c.tip([-12, 22], [12, 34], 'Zig-zag up the canal walls on the <b>jump pads</b>. Don\'t look down. Okay, look down a little.');
  c.swatchAt([0, 6.6, 37.5]);
  c.shard([0, 5.6, 30], true);
  c.shardLine([-9, 1.7, 24], [-9, 1.7, 32], 4);
  c.shardLine([9, 2.7, 28], [9, 2.7, 36], 3);
  c.shardLine([-9, 3.9, 40], [-9, 3.9, 48], 3);
  // ---- C: Pallor's spotless office: a narrow climb (belts, a timed shutter)
  c.box([-12, -2, 64], [12, 6.2, 70], quay);
  c.wall([-13, 0, 64], [-12, 20, 100], P.paper); c.wall([12, 0, 64], [13, 20, 100], P.paper);
  c.box([-12, -2, 70], [12, 6.2, 76], quay);
  c.conveyor([-8, 6.2, 70], [12, 6.6, 76], [-1, 0, 0], 3.2, { color: 0xb8bcc0 });
  c.ramp([-12, 6.2, 70], [-8, 8.6, 76], '+z', P.grate);
  c.box([-12, -2, 76], [12, 8.6, 82], quay);
  c.box([-12, -2, 82], [12, 8.6, 88], quay);
  c.conveyor([-12, 8.6, 82], [8, 9.0, 88], [1, 0, 0], 3.2, { color: 0xb8bcc0 });
  c.ramp([8, 8.6, 82], [12, 11, 88], '+z', P.grate);
  c.box([-12, -2, 88], [12, 11, 96], quay);
  c.box([9.6, 8.6, 78.6], [11.6, 9.8, 80.6], P.wood);
  c.door('i8door', [-12, 11, 96], [12, 15, 96.6], { dir: 'up' });
  c.paintSwitch('i8sw', [-10, 12, 95.4], [-7, 14, 96], 'nz', { targets: ['i8door'], timed: 7, label: 'Shutter up' });
  c.drain('w3', [-12, 9, 86], [-11.6, 11, 89], 'px');
  c.enemy('pilfer', [-6, 8.6, 79]); c.enemy('glint', [0, 11, 94], { yaw: Math.PI });
  c.checkpoint([0, 6.2, 66], 0);
  c.say([-12, 64], [12, 70], ISAY.i8_office);
  c.tip([-12, 64], [12, 74], 'Filing belts! They push you sideways. Lean into it.');
  c.tip([-12, 86], [12, 96], 'The shutter has a <b>timed switch</b>. Paint it, then sprint!', { minY: 10 });
  c.swatchAt([10.6, 11.0, 79.6]);
  c.box([-12, 11.6, 74], [-10, 12, 80], P.wood);
  c.swatchAt([-11, 13.2, 77]);
  c.shardLine([-8, 6.7, 72], [8, 6.7, 72], 4);
  c.shardLine([8, 9.1, 84], [-8, 9.1, 84], 4);
  // ---- D: the grand stair to tower square (crumbling flights, a laundry rail, an updraft)
  c.box([-12, -2, 96], [12, 11, 102], quay);
  for (let i = 0; i < 4; i++) c.box([-4, -2, 102 + i * 2.5], [4, 11.5 + i * 0.5, 104.5 + i * 2.5], quay);
  c.crumble([-4, 12.9, 112], [4, 13.3, 116], { color: 0x9a8e7e });
  c.box([-12, -2, 116], [12, 13.3, 122], quay);
  c.fan([8, 13.3, 119], { r: 1.4, h: 8, lift: 9 });
  c.box([4, -2, 124], [12, 19, 132], quay);
  laundry(c, [8, 21.4, 131], [-6, 20.4, 131], 6);
  c.rail([[8, 21.4, 131], [-6, 20.2, 131]], { speed: 8 });
  c.box([-12, -2, 126], [-4, 18.5, 136], quay);
  c.wall([-13, 0, 100], [-12, 26, 150], P.brick); c.wall([12, 0, 100], [13, 26, 150], P.brick);
  c.enemy('mistral', [0, 15, 119], { radius: 3 });
  c.enemy('smudge', [-8, 13.3, 118]); c.enemy('splotch', [8, 19, 128]);
  c.checkpoint([0, 11, 99], 0);
  c.checkpoint([-8, 13.3, 118], 0);
  c.tip([-12, 116], [12, 124], 'Ride the <b>updraft</b> up to the next roof, then grab the <b>laundry line</b> across.', { minY: 12 });
  c.shardLine([0, 12, 103], [0, 13.5, 110], 4);
  c.shardLine([6, 21, 131], [-4, 20.5, 131], 4);
  // ---- E: tower square, the foot of the Clash Tower
  c.box([-12, -2, 136], [12, 18.5, 150], quay);
  c.box([-5, 18.5, 146], [5, 19.3, 150], P.stone);
  c.enemy('warden', [-4, 18.5, 142], { group: 'gate', yaw: Math.PI });
  c.enemy('barnacler', [4, 18.5, 143], { group: 'gate', yaw: Math.PI });
  c.enemy('mistral', [0, 21, 140], { group: 'gate', radius: 2 });
  c.coreAt([0, 19.3, 148], { gate: 'gate' });
  c.checkpoint([-8, 18.5, 134], 0);
  c.tip([-12, 134], [12, 150], 'The tide stops short of the tower square. Splash the guards and take the <b>Tide Prism</b>!', { minY: 17 });
  c.shardRing([0, 18.6, 142], 3, 6);
  // ---- decor: the sea gates, the Clash Tower looming, bleach barrels, Pallor's office
  for (const s of [-1, 1]) { const g = new THREE.Group(); g.position.set(s * 12, 0, -2); g.rotation.y = s * 1.2; c.decor.add(g); part(g, new THREE.BoxGeometry(0.8, 11, 9), std(0x5a6064, 0.6, 0.6), { pos: [0, 5.5, s * 4.5] }); }
  const tower = std(0x6a7478, 0.35, 0.6);
  part(c.decor, new THREE.BoxGeometry(16, 60, 14), tower, { pos: [0, 30 + 18, 168], shadow: false });
  part(c.decor, new THREE.BoxGeometry(16.4, 0.4, 14.4), std(0x3a3632, 0.6), { pos: [0, 64, 168], rot: [0, 0, 0.1], shadow: false });
  brokenNeon(c, 'CLASH TOWER', [0, 26, 160.9], 11, 2, Math.PI, '#ff4fa0', { dead: [2, 6, 9] });
  fadedSign(c, 'SEA GATE 1', [0, 9, -5.9], 4, 0.9, 0, { accent: '#3fe0b0' });
  fadedSign(c, 'HARBOURMASTER · A. PALLOR', [0, 10.4, 63.9], 6, 1.0, 0, { accent: '#cfd8dc', bg: '#e8ecee', fg: '#3a4a54' });
  bleachBarrels(c, [[-10, 0, 4], [-9.2, 0, 4.8], [10, 0, 8, 1.2], [-10, 6.2, 62]]);
  note(c, ['MEMO', 'Polish the tower.', 'Polish the gates.', 'Polish the polish.', '— A.P.'], [11.96, 8, 76], -Math.PI / 2, { paper: '#f4f4f4' });
  vines(c, [-11.95, 12, 30], [1, 0, 0], 8, 3, 3); vines(c, [11.95, 12, 50], [-1, 0, 0], 8, 3, 3);
  seaAround(c, -2.5, { color: 0x6a8a88 });
  c.lamp([0, 10, 10], 0xd8e8e8, { intensity: 18, dist: 22, hang: 2 });
  c.lamp([0, 22, 142], 0xffe0c0, { intensity: 20, dist: 20, hang: 1 });
  c.level.killY = -4;
}

// ============================================================== 3-3 Admiral Pallor (boss)
export function buildI9(c) {
  const roof = { mat: 'concrete', color: 0xb4b4b0 }, broken = { mat: 'concreteDark', color: 0x9a9a96 };
  // ---- antechamber: the snapped stairwell at the top of the tower
  c.box([-5, -1, -34], [5, 0, -20], broken);
  c.wall([-6, 0, -35], [6, 9, -34], P.wall); c.wall([-6, 0, -34], [-5, 9, -20], P.wall); c.wall([5, 0, -34], [6, 9, -20], P.wall);
  c.box([-5, 0, -30], [-3, 3, -26], P.rust2);
  c.spawnAt([0, 0, -32], 0);
  c.checkpoint([0, 0, -29], 0);
  c.swatchAt([-4, 4.3, -28]);
  c.shardLine([2, 0.1, -32], [2, 0.1, -22], 5);
  c.shard([-4, 3.1, -26.6], true);
  c.tip([-5, -34], [5, -20], 'The roof of the old Clash Tower. Pallor is just up the steps.');
  // ---- the arena: the broken roof, the Pale Lens dais to the north
  c.box([-22, -1, -20], [22, 0, 22], roof);
  c.wall([-23, -1, -21], [-5, 4, -20], P.wall); c.wall([5, -1, -21], [23, 4, -20], P.wall);
  c.box([-23, -1, -20], [-22, 1.2, 22], P.wall); c.box([22, -1, -20], [23, 1.2, 22], P.wall); c.box([-22, -1, 22], [22, 1.2, 23], P.wall);
  c.box([-23, 1.2, -20], [-22, 40, 23], { render: false, paintable: false }); c.box([22, 1.2, -20], [23, 40, 23], { render: false, paintable: false }); c.box([-22, 1.2, 22], [22, 40, 23], { render: false, paintable: false });
  c.door = c.box([-5, 0, -21], [5, 40, -20], { render: false, paintable: false, collide: false });
  // the dais (boss home) + its steps
  c.box([-6, 0, 13], [6, 1.6, 19], P.stone);
  c.box([-4, 0, 11.5], [4, 0.8, 13], P.stone);
  // broken pillar stubs (cover; perches above the tide, with pads)
  for (const [x, z] of [[-13, -8], [13, -8], [-13, 8], [13, 8]]) c.box([x - 1.6, 0, z - 1.6], [x + 1.6, 3.2, z + 1.6], broken);
  c.pad([-17.5, 0, -8], [-13, 3.2, -8], 2.2); c.pad([17.5, 0, -8], [13, 3.2, -8], 2.2);
  c.pad([-17.5, 0, 8], [-13, 3.2, 8], 2.2); c.pad([17.5, 0, 8], [13, 3.2, 8], 2.2);
  // three braziers (paint the floor at their feet to light them) and a dormant fog zone
  for (const [x, z, id] of [[-16, 0, 'z1'], [16, 0, 'z2'], [0, -14, 'z3']]) c.mech.lanterns.push({ pos: new THREE.Vector3(x, 0, z), r: 7.5, color: 0xffb060, lit: false, id });
  isleOf(c).fogs.push({ min: new THREE.Vector3(-22, -1, -20), max: new THREE.Vector3(22, 6, 22), dps: 10, drain: 0.18, n: 1, off: true });
  c.zone([-22, -1, -18.5], [22, 12, 22], 'arena');
  for (let i = 0; i < 18; i++) { const a = i * 2.4, r = 7 + (i * 37 % 12); const x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(x) < 20 && Math.abs(z) < 18 && !(Math.abs(x) < 7 && z > 10)) c.gooAt([x, 0.02, z], 1.4 + (i % 3) * 0.5); }
  // ---- decor: the broken crown, the snapped spire, the city and sea far below
  const glassM = std(0x7a8488, 0.3, 0.6), frame = std(0x3a3632, 0.6, 0.5);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const h = 2 + (i * 7 % 5) * 1.2;
    part(c.decor, new THREE.BoxGeometry(2.2, h, 0.6), glassM, { pos: [Math.cos(a) * 25, h / 2 - 0.5, Math.sin(a) * 25], rot: [0, -a + Math.PI / 2, (i % 2 ? 0.1 : -0.08)], shadow: false });
  }
  part(c.decor, new THREE.TorusGeometry(24, 0.5, 6, 48, Math.PI * 1.3), std(0x7a5a48, 0.7, 0.4), { pos: [0, 2.4, 0], rot: [Math.PI / 2, 0, 0.4], shadow: false });
  rod(c.decor, [3, 0, 21], [-14, 9, 38], 0.6, std(0x9a9ca0, 0.4, 0.8));
  part(c.decor, new THREE.BoxGeometry(46, 1, 44), frame, { pos: [0, -1.6, 1], shadow: false });
  c.column(0, 1, 40, 38, -2, -120, 0x6a7478);
  seaAround(c, -110, { color: 0x6a8a8c });
  for (const [x, z, w, h] of [[-60, 40, 20, 50], [70, 10, 24, 60], [-40, -70, 18, 45], [50, -60, 22, 55], [0, 90, 30, 40]]) c.column(x, z, w, w * 0.8, -110 + h, -112, 0x7a7e7a);
  fadedSign(c, 'CLASH TOWER · ROOF · NO ENTRY', [0, 6.5, -34.9 + 1], 6.5, 1.0, 0, { accent: '#ff4fa0' });
  c.lamp([0, 9, -27], 0xd8e8f0, { intensity: 14, dist: 14, hang: 1 });
  c.level.killY = -12;
}
