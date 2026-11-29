// Act 1: the Drowned Quarter. The harbour market (tides + the first Undertow),
// the fogbound lantern alleys (bleach fog + beacons + Mistrals) and the Rust Docks
// (gusts on the crane booms, Barnaclers, and the Big Barnacler in the dredger).
import * as THREE from 'three';
import { std, glowMat, part, rod, canvasTexture, HFONT } from '../story/kit.js';
import { crates, sign } from '../story/build.js';
import { P, isleOf, tide, fog, beacon, gale, vines, bush, wildTree, brokenNeon, fadedSign, rubble, puddle, seaAround, highWater, bleachBarrels, streamer, oldLamp, windowsRow, note, laundry } from './build.js';
import { ISAY } from './dialogue.js';
import { rng } from '../util.js';

// a row of ruined buildings along a street side (collision + facade decor)
function block(c, x0, x1, z0, z1, h, m, face, o = {}) {
  c.wall([x0, -3, z0], [x1, h, z1], m);
  const yaw = { px: Math.PI / 2, nx: -Math.PI / 2, pz: 0, nz: Math.PI }[face];
  const fx = face === 'px' ? x1 + 0.05 : face === 'nx' ? x0 - 0.05 : null, fz = face === 'pz' ? z1 + 0.05 : face === 'nz' ? z0 - 0.05 : null;
  if (o.windows !== false) {
    for (let y = (o.y0 ?? 3.2); y < h - 1.2; y += 3) {
      if (fx != null) for (let z = z0 + 1.5; z < z1 - 1; z += 2.6) { const g = new THREE.Group(); g.position.set(fx, y, z); g.rotation.y = yaw; c.decor.add(g); winPane(c, g); }
      else for (let x = x0 + 1.5; x < x1 - 1; x += 2.6) { const g = new THREE.Group(); g.position.set(x, y, fz); g.rotation.y = yaw; c.decor.add(g); winPane(c, g); }
    }
  }
}
const R = rng(77);
function winPane(c, g) {
  const frame = c.mat('winFrame', () => std(0x5a5650, 0.8));
  part(g, new THREE.BoxGeometry(1.2, 1.5, 0.08), frame, { shadow: false });
  part(g, new THREE.PlaneGeometry(1.0, 1.3), R() < 0.3 ? c.mat('winBroken', () => std(0x6a7a7c, 0.2, 0.3, { transparent: true, opacity: 0.6 })) : c.mat('winDark', () => std(0x1e2226, 0.4, 0.2)), { pos: [0, 0, 0.05], shadow: false });
}
// a market stall: wooden counter box + a faded striped awning
function stall(c, x, y, z, w, d, h, cols = ['#c8a8a0', '#e8dccc']) {
  c.box([x - w / 2, y, z - d / 2], [x + w / 2, y + h, z + d / 2], P.wood);
  const t = canvasTexture(128, 32, (ctx, W, H) => { for (let i = 0; i < 8; i++) { ctx.fillStyle = cols[i % 2]; ctx.fillRect(i * W / 8, 0, W / 8, H); } });
  part(c.decor, new THREE.PlaneGeometry(w + 0.6, d + 0.4).rotateX(-Math.PI / 2 + 0.25), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide }), { pos: [x, y + h + 1.3, z], shadow: false });
  for (const sx of [-1, 1]) rod(c.decor, [x + sx * w / 2, y + h, z + d / 2], [x + sx * w / 2, y + h + 1.4, z + d / 2], 0.04, c.mat('stallPole', () => std(0x4a3a2a, 0.8)), { shadow: false, seg: 5 });
}
function rowboat(c, x, y, z, yaw = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(0.15, yaw, 0.35); c.decor.add(g);
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.6, 3.6, 10, 1, true, 0, Math.PI), c.mat('rowboat', () => std(0x7a8a84, 0.8, 0, { side: THREE.DoubleSide })));
  hull.rotation.set(Math.PI / 2, 0, Math.PI); hull.position.y = 0.6; g.add(hull);
}

// ============================================================== 1-1 Low Tide Landing
export function buildI1(c) {
  const I = isleOf(c);
  void I;
  // ---- A: the landing quay
  c.box([-9, -2, -6], [9, 0, 20], P.stone);
  c.wall([-10, -2, -7], [10, 8, -6], P.wall);
  block(c, -16, -9, -6, 20, 9, P.facade, 'px');
  c.box([9, -2, -6], [9.6, 0.9, 20], P.stone); // parapet on the sea side
  c.box([9, 0.9, -6], [9.6, 30, 20], { render: false, paintable: false });
  crates(c, [[-6.5, 0, 6, 1.6, 1.2], [-6.5, 1.2, 6, 1.2, 1.0], [5.5, 0, 12, 1.8, 1.4]], P.wood);
  c.spawnAt([0, 0, -2.5], 0);
  c.checkpoint([0, 0, 1], 0);
  c.enemy('smudge', [3, 0, 12]);
  c.enemy('smudge', [-4, 0, 16]);
  c.gooAt([2, 0.02, 8], 1.6); c.gooAt([-3, 0.02, 14], 1.4);
  c.tip([-9, -6], [9, 6], 'Welcome to Old Prism. Same moves as home: <b>paint</b>, <b>swim</b> in your ink, <b>climb</b> painted walls.');
  c.tip([-9, 6], [9, 20], 'Pale puddles are <b>bleach</b>: the Wan\'s ink. It slows and stings, just like the Drab\'s gray. Paint over it!');
  c.shardLine([0, 0.1, 2], [0, 0.1, 10], 5);
  c.shard([-6.5, 2.4, 6], true);
  // ---- B: the low street (tide zone), sidewalks + stalls are the high ground
  c.box([-4.5, -3, 20], [4.5, -1.2, 56], P.stone2);
  c.ramp([-4.5, -1.2, 20], [4.5, 0, 23], '-z', P.stone);
  c.box([-7, -3, 20], [-4.5, 0.5, 56], P.tiles);
  c.box([4.5, -3, 20], [7, 0.5, 56], P.tiles);
  block(c, -14, -7, 20, 56, 9, P.brick, 'px');
  block(c, 7, 14, 20, 56, 10, P.facade2, 'nx');
  tide(c, [-4.5, 23], [4.5, 56], { low: -1.7, high: 0.18, calm: 6.5, warn: 2.6, hold: 3 });
  for (const z of [26, 34, 42, 50]) { highWater(c, [-6.96 + 0.0, 0.18, z], 3, Math.PI / 2); highWater(c, [6.96, 0.18, z], 3, -Math.PI / 2); }
  // stalls and crate stacks in the street (climb up when the bell rings)
  stall(c, -2.6, -1.2, 30, 2.6, 2.2, 2.0, ['#c8a8a0', '#e8dccc']);
  crates(c, [[2.6, -1.2, 33, 1.6, 0.9], [2.6, -0.3, 33, 1.4, 1.0], [-2.8, -1.2, 26.4, 1.2, 0.9]], P.wood);
  stall(c, 2.4, -1.2, 41, 2.8, 2.4, 2.0, ['#a8b8c8', '#e8e4dc']);
  crates(c, [[-2.6, -1.2, 44, 1.6, 0.9], [-2.6, -0.3, 44, 1.4, 1.0], [2.8, -1.2, 46.5, 1.2, 0.9]], P.wood);
  stall(c, -2.4, -1.2, 51, 2.8, 2.4, 2.0, ['#c8c0a0', '#e8e4dc']);
  rowboat(c, 1.5, -1.2, 37, 0.6); rowboat(c, -1.0, -1.2, 48, -0.4);
  c.swatchAt([-2.6, 1.9 + 0.9, 30]);
  c.shard([2.4, 2.2, 41], true);
  c.checkpoint([-5.8, 0.5, 24], 0);
  c.enemy('smudge', [-5.8, 0.5, 36]);
  c.enemy('smudge', [5.8, 0.5, 44]);
  c.enemy('blotter', [5.6, 4.2, 55], { yaw: Math.PI });
  c.box([4.5, 3.4, 53.5], [7, 4.2, 56], P.rust2); // balcony for the turret
  c.say([-7, 23], [7, 30], ISAY.i1_tide);
  c.say([-7, 30], [7, 38], ISAY.i1_high);
  c.tip([-7, 23], [7, 56], 'When the <b>tide bell</b> rings, the bleach floods the street. Get above the dark <b>high-water mark</b>: sidewalks, crates, stall roofs.');
  c.shardLine([0, -1.1, 25], [0, -1.1, 54], 8);
  c.shardLine([-5.8, 0.6, 28], [-5.8, 0.6, 52], 5);
  // ---- C: the canal and the old bridge (an Undertow lives in the canal)
  c.ramp([-2, -1.2, 53], [2, 0, 56], '+z', P.stone);
  c.box([-2, -0.6, 56], [2, 0, 61], P.stone);
  c.crumble([-2, -0.35, 61], [2, 0, 66.5], { color: 0x8a7a62 });
  c.box([-2, -0.6, 66.5], [2, 0, 74], P.stone);
  c.box([-7, -0.6, 56], [-4.5, 0.5, 58], P.stone); c.box([4.5, -0.6, 56], [7, 0.5, 58], P.stone);
  for (const [a, b] of [[56, 61], [66.5, 74]]) { c.box([-2.2, 0, a], [-2, 0.9, b], P.stone); c.box([2, 0, a], [2.2, 0.9, b], P.stone); }
  puddle(c, -14, 14, 58, 72, -1.6, 0x5a7a78);
  c.enemy('undertow', [-6, -1.6, 64], { pool: [[-12, 58.5], [12, 71.5], -1.6] });
  block(c, -16, -12, 56, 74, 7, P.facade, 'px', { windows: false });
  block(c, 12, 16, 56, 74, 7, P.brick, 'nx', { windows: false });
  c.say([-3, 54], [3, 60], ISAY.i1_eel);
  c.tip([-3, 56], [3, 74], 'Ripples under your feet? An <b>Undertow</b> is about to lunge. Step out of the ring, then splash it while it flops on the bridge!');
  c.tip([-3, 60], [3, 67], 'Rotten planks <b>crumble</b> a moment after you land. Keep moving!');
  c.checkpoint([0, 0, 71], 0);
  c.shardLine([0, 0.2, 57], [0, 0.2, 73], 6);
  // ---- D: the fish market hall (ambush)
  c.box([-12, -1, 74], [12, 0, 108], P.tiles);
  c.wall([-13, -1, 73], [-12, 9, 109], P.brick); c.wall([12, -1, 73], [13, 9, 109], P.brick);
  c.wall([-12, 0, 73], [-2, 9, 74], P.brick); c.wall([2, 0, 73], [12, 9, 74], P.brick);
  c.wall([-12, 0, 108], [-2.5, 9, 109], P.brick); c.wall([2.5, 0, 108], [12, 9, 109], P.brick);
  c.box([-2, 5.6, 73], [2, 9, 74], P.brick); c.box([-2.5, 5.6, 108], [2.5, 9, 109], P.brick);
  c.door('i1in', [-2, 0, 73.1], [2, 5.6, 73.7], { dir: 'down', open: true });
  c.door('i1out', [-2.5, 0, 108], [2.5, 5.6, 109], { dir: 'up' });
  stall(c, -6, 0, 84, 3, 2, 1.1, ['#b8c8b0', '#e8e4dc']); stall(c, 6, 0, 84, 3, 2, 1.1, ['#c8b0b0', '#e8e4dc']);
  stall(c, -6, 0, 97, 3, 2, 1.1, ['#c8c0a0', '#e8e4dc']); stall(c, 6, 0, 97, 3, 2, 1.1, ['#a8b8c8', '#e8e4dc']);
  for (const [x, z] of [[-9, 80], [9, 80], [-9, 102], [9, 102]]) c.box([x - 0.5, 0, z - 0.5], [x + 0.5, 7, z + 0.5], P.dark);
  c.box([-9.5, 7, 79.5], [9.5, 7.4, 80.5], P.rotten); c.box([-9.5, 7, 101.5], [9.5, 7.4, 102.5], P.rotten);
  c.box([8.5, 7, 80.5], [9.5, 7.4, 101.5], P.rotten);
  c.swatchAt([9, 8.6, 91]);
  c.shard([9, 7.6, 86], true);
  c.checkpoint([0, 0, 76.5], 0);
  c.arena('market', [-11.5, -0.5, 77.5], [11.5, 7, 107], {
    name: 'Fish Market', doors: ['i1in', 'i1out'], shards: 10,
    waves: [
      [{ kind: 'smudge', pos: [-6, 0, 90] }, { kind: 'smudge', pos: [6, 0, 90] }, { kind: 'smudge', pos: [0, 0, 100] }],
      [{ kind: 'splotch', pos: [0, 0, 94] }, { kind: 'barnacler', pos: [6, 1.1, 97] }, { kind: 'smudge', pos: [-8, 0, 104] }],
    ],
  });
  c.say([-12, 76], [12, 82], ISAY.i1_market);
  c.tip([-12, 76], [12, 108], 'That shell on the stall is a <b>Barnacler</b>. It blocks everything while it\'s shut. Wait for it to <b>glow open</b>, then hit it!');
  c.gooAt([-3, 0.02, 90], 2.0); c.gooAt([4, 0.02, 100], 1.8);
  c.shardRing([0, 0.2, 92], 3.5, 6);
  // ---- E: the harbourmaster's steps (race the tide up) + the tidal grotto
  c.box([-12, -1, 108], [12, 0, 114], P.stone);
  for (let i = 0; i < 6; i++) c.box([-8, -1, 114 + i * 2.4], [8, 0.5 + i * 0.5, 116.4 + i * 2.4], P.stone);
  c.box([-8, -1, 128.4], [8, 3.0, 142], P.stone);
  block(c, -16, -12, 108, 142, 8, P.facade2, 'px', { windows: false });
  block(c, 12, 16, 108, 142, 8, P.facade, 'nx', { windows: false });
  c.box([-12, -1, 114], [-8, 0.0, 117], P.stone); c.box([8, -1, 114], [12, 0.0, 128.4], P.stone);
  tide(c, [-12, 109], [12, 128.4], { low: -0.5, high: 1.75, calm: 5.5, warn: 2.4, hold: 3.5, phase: 2 });
  for (const z of [112, 120]) { highWater(c, [-11.96, 1.75, z], 4, Math.PI / 2); highWater(c, [11.96, 1.75, z], 4, -Math.PI / 2); }
  // the grotto under the west quay (only safe at low tide)
  c.box([-12, -1, 128.4], [-8, 3.0, 142], P.stone);
  c.box([-12, -1.2, 117], [-8.2, -0.4, 128.4], P.stone2);
  c.box([-12, 2.0, 116.6], [-8, 3.0, 128.4], { ...P.wall, bottom: true });
  c.box([-8.2, -1.2, 117], [-8, 2.0, 128.4], P.wall);
  c.swatchAt([-10.4, 0.6, 126.4]);
  c.tip([-12, 114], [-6, 128], 'A tidal grotto. It floods when the bell rings. Get in and out <b>between</b> tides!');
  // the harbourmaster's office on the pier
  c.wall([-8, 3, 132], [-2, 8, 133], P.paper); c.wall([2, 3, 132], [8, 8, 133], P.paper);
  c.box([-2, 6.4, 132], [2, 8, 133], P.paper);
  c.wall([-8, 3, 141], [8, 8, 142], P.paper); c.wall([-8, 3, 133], [-7, 8, 141], P.paper); c.wall([7, 3, 133], [8, 8, 141], P.paper);
  c.enemy('barnacler', [-6, 3.0, 130], { group: 'gate' });
  c.enemy('barnacler', [6, 3.0, 130], { group: 'gate' });
  c.enemy('smudge', [-3, 3.0, 136], { group: 'gate' });
  c.enemy('smudge', [3, 3.0, 136], { group: 'gate' });
  c.coreAt([0, 3.0, 138], { gate: 'gate' });
  c.checkpoint([0, 0, 110], 0);
  c.checkpoint([0, 3.0, 129.5], 0);
  c.tip([-8, 114], [8, 128.4], 'The tide comes up these steps too. <b>Climb</b> before the surge!');
  c.shardLine([0, 0.6, 115], [0, 3.1, 128], 6);
  c.shardRing([0, 3.1, 138], 2.5, 6);
  // ---- decor
  seaAround(c, -2.2);
  for (const [x, z] of [[-8.5, 2], [-8.5, 14], [-6.9, 30], [6.9, 38], [-6.9, 48], [-11.5, 90], [11.5, 90], [0, 112]]) oldLamp(c, [x, x === 0 ? 0 : x < -7 || x > 7 ? 0 : 0.5, z]);
  for (const [x, z] of [[8.6, 0], [8.6, 8], [8.6, 16]]) { part(c.decor, new THREE.CylinderGeometry(0.2, 0.25, 0.8, 8), c.mat('bollard', () => std(0x3a3a3e, 0.5, 0.6)), { pos: [x, 0.4, z] }); }
  vines(c, [-8.95, 8.5, 6], [1, 0, 0], 6, 3, 3);
  vines(c, [-6.95, 8.5, 32], [1, 0, 0], 5, 2, 2); vines(c, [6.95, 9.5, 46], [-1, 0, 0], 6, 2, 3);
  brokenNeon(c, 'FISH MARKET', [0, 7.4, 72.9], 7, 1.3, Math.PI, '#5ec8ff', { dead: [3, 6] });
  fadedSign(c, 'HARBOURMASTER', [0, 7.2, 131.9], 5, 0.9, Math.PI, { accent: '#9aa8b0' });
  sign(c, 'HARBOUR MARKET · LOW STREET', [0, 6.2, -5.9], 6.5, 1.0, 0, { accent: '#ff7f6b', bg: '#3a3a40' });
  bleachBarrels(c, [[-7.5, 0, 17], [-6.6, 0, 17.8, 0.6]]);
  note(c, ['TIDE TABLE', 'High water: ALWAYS', 'Low water: briefly', '— Harbour Office'], [-6.9, 2.2, 21.0], Math.PI / 2);
  for (const [x, z] of [[-5, 10], [6, 18], [-10, 112]]) rubble(c, x, 0, z, 1.2, 5);
  bush(c, [-8, 0, -4], 1.1); bush(c, [-11, 0, 130], 1); wildTree(c, [-10.5, 0, 111], 1);
  c.lamp([0, 6.5, 6], 0xd8e8e8, { intensity: 18, dist: 18, hang: 2 });
  c.lamp([0, 8.5, 92], 0xffe0b0, { intensity: 26, dist: 24, hang: 2 });
  c.lamp([0, 7.5, 137], 0xffd8a0, { intensity: 18, dist: 14, hang: 1 });
  c.level.killY = -5;
}

// ============================================================== 1-2 Fogbound Alleys
export function buildI2(c) {
  const lane = { ...P.tiles, color: 0x9a9890 };
  // ---- A: Lantern Lane
  c.box([-3, -1, -4], [3, 0, 36], lane);
  block(c, -10, -3, -4, 34, 8, P.brick, 'px');
  block(c, 3, 10, -4, 30, 9, P.facade, 'nx');
  c.wall([-10, 0, -5], [10, 9, -4], P.wall);
  c.spawnAt([0, 0, -1.5], 0);
  beacon(c, [-2, 0, 2], { lit: true });
  beacon(c, [2, 0, 12]);
  beacon(c, [-2, 0, 22]);
  beacon(c, [2, 0, 31]);
  fog(c, [-3, -1, 6], [3, 4.5, 34]);
  c.checkpoint([0, 0, 1], 0);
  c.enemy('smudge', [0, 0, 16]); c.enemy('smudge', [1, 0, 26]);
  c.tip([-3, -4], [3, 8], 'Thick <b>bleach fog</b> ahead. It fades you out: your tank drains, then your health.');
  c.tip([-3, 8], [3, 34], 'Paint the floor under a <b>beacon</b> (the old lamp posts) to light it. Its glow burns the fog back.');
  c.say([-3, 7], [3, 12], ISAY.i2_fog);
  c.shardLine([0, 0.1, 4], [0, 0.1, 32], 8);
  // ---- B: the crooked alley (turns east, then north again) + a side branch
  c.box([3, -1, 30], [14, 0, 36], lane);
  c.box([8, -1, 36], [14, 0, 64], lane);
  block(c, 3, 8, 36, 64, 8, P.facade2, 'px');
  block(c, -10, -3, 34, 40, 8, P.brick, 'px', { windows: false });
  c.wall([-3, 0, 36], [8, 8, 40], P.wall);
  block(c, 14, 20, 30, 50, 9, P.brick, 'nx');
  block(c, 14, 20, 56, 64, 9, P.brick, 'nx');
  c.wall([10, 0, 29], [14, 8, 30], P.wall);
  // side branch east to a dead end (postcard + its own beacon)
  c.box([14, -1, 50], [24, 0, 56], lane);
  c.wall([14, 0, 49], [24, 8, 50], P.wall); c.wall([14, 0, 56], [24, 8, 57], P.wall); c.wall([24, 0, 49], [25, 8, 57], P.wall);
  beacon(c, [22, 0, 53]);
  c.swatchAt([23, 1.2, 53]);
  c.shard([20, 0.3, 53], true);
  beacon(c, [11, 0, 41]); beacon(c, [11, 0, 52]); beacon(c, [11, 0, 62]);
  fog(c, [-3, -1, 30], [24, 4.5, 64]);
  c.enemy('mistral', [11, 2.2, 47], { radius: 2 });
  c.enemy('smudge', [9.5, 0, 58]);
  c.checkpoint([0, 0, 33], Math.PI / 2);
  c.say([8, 38], [14, 46], ISAY.i2_wisp);
  c.tip([8, 36], [14, 50], 'A <b>Mistral</b>! Shots slip through it while it drifts. When it <b>puffs up</b> to blow, it\'s solid: hit it then!');
  c.tip([14, 50], [24, 56], 'A dead end with its own beacon. Light it before you poke around.');
  c.shardLine([4, 0.1, 33], [12, 0.1, 33], 4);
  c.shardLine([11, 0.1, 38], [11, 0.1, 62], 6);
  // ---- C: the night market (wider, stalls, a raised walkway)
  c.box([-10, -1, 64], [14, 0, 92], lane);
  c.wall([-11, 0, 64], [-10, 9, 92], P.facade); c.wall([14, 0, 64], [15, 9, 92], P.facade2);
  c.wall([-10, 0, 63], [8, 9, 64], P.brick);
  c.box([-10, 0, 66], [-6, 2.4, 90], P.grate);
  c.ramp([-6, 0, 86], [-3, 2.4, 90], '-x', P.grate);
  stall(c, 2, 0, 70, 3, 2.2, 1.1, ['#c86a8a', '#2a2a30']);
  stall(c, 9, 0, 76, 3, 2.2, 1.1, ['#6a8ac8', '#2a2a30']);
  stall(c, 2, 0, 82, 3, 2.2, 1.1, ['#c8a86a', '#2a2a30']);
  c.pad([9, 0, 70.5], [9, 3.2, 76], 2.8);
  c.swatchAt([9, 4.2, 76]);
  beacon(c, [-8, 2.4, 70]); beacon(c, [-8, 2.4, 84]); beacon(c, [5.5, 0, 76]); beacon(c, [5, 0, 88]);
  fog(c, [-10, -1, 64], [14, 4.0, 92]);
  c.enemy('mistral', [2, 2.6, 78], { radius: 3 });
  c.enemy('mistral', [8, 2.6, 86], { radius: 2.5 });
  c.enemy('smudge', [-8, 2.4, 78]); c.enemy('smudge', [4, 0, 74]);
  c.checkpoint([11, 0, 66], 0);
  brokenNeon(c, 'NOODLES', [2, 3.3, 71.12], 2.4, 0.6, 0, '#ff4fa0', { dead: [2] });
  brokenNeon(c, 'NIGHT MARKET', [-1, 6.4, 63.9], 7, 1.2, 0, '#ffd36b', { dead: [1, 7] });
  c.tip([-10, 64], [14, 74], 'The <b>walkway</b> on the left keeps you above the worst of it. Beacons up there too.');
  c.shardLine([-8, 2.5, 68], [-8, 2.5, 88], 6);
  c.shardRing([5, 0.2, 80], 2.2, 5);
  // ---- D: over the rooftops (above the fog), crumbling tiles
  c.box([-10, 0, 92], [-1, 6, 93], P.brick); c.box([5, 0, 92], [14, 6, 93], P.brick);
  c.box([-1, 0, 92], [5, 6, 96], P.brick);
  c.box([-10, -1, 92], [-1, 6, 120], P.brick);
  c.box([5, -1, 92], [14, 6, 104], P.facade2);
  c.box([5, -1, 110], [14, 6, 120], P.facade2);
  c.box([-1, -1, 96], [5, 0, 120], lane);
  c.crumble([5.5, 5.6, 104.3], [8.5, 6, 109.7], { color: 0x9a7e6a });
  c.crumble([10, 5.6, 104.3], [13.5, 6, 109.7], { color: 0x9a7e6a });
  fog(c, [-1, -1, 96], [5, 4.5, 120]);
  beacon(c, [2, 0, 100]); beacon(c, [2, 0, 112]);
  c.checkpoint([2, 6, 94], 0);
  c.enemy('mistral', [2, 2.5, 108], { radius: 1.5 });
  c.enemy('smudge', [-5, 6, 106]); c.enemy('smudge', [9, 6, 116]);
  c.tip([-1, 92], [5, 96], 'The fog lies low. Paint a wall and <b>climb above it</b>: the rooftops are clear.', { maxY: 5 });
  c.tip([5, 100], [14, 112], 'Old roof tiles <b>crumble</b>. Don\'t stop on them.', { minY: 5 });
  c.shardLine([-5, 6.1, 96], [-5, 6.1, 118], 6);
  c.shardLine([7, 6.1, 105], [12, 6.1, 109], 3);
  c.shard([12, 6.2, 94], true);
  // ---- E: the bakery courtyard: four beacons hold the seal
  c.box([-14, -1, 120], [16, 0, 148], lane);
  c.wall([-15, 0, 120], [-14, 9, 149], P.facade); c.wall([16, 0, 120], [17, 9, 149], P.brick);
  c.wall([-14, 0, 148], [16, 9, 149], P.facade2);
  c.wall([-14, 0, 119], [-10, 9, 120], P.brick); c.wall([14, 0, 119], [16, 9, 120], P.brick);
  c.box([-10, 4, 119.5], [14, 6, 120.5], P.brick); // lintel under the rooftops
  c.box([-3, 0, 131], [3, 1.0, 137], P.stone);
  c.box([10, 0, 140], [16, 3.4, 148], P.brick); // the bakery
  c.swatchAt([13, 4.6, 145]);
  for (const [x, z, id] of [[-11, 123, 'c1'], [13, 123, 'c2'], [-11, 145, 'c3'], [7, 145, 'c4']]) beaconId(c, [x, 0, z], id);
  fog(c, [-14, -1, 120], [16, 5, 148]);
  c.enemy('mistral', [-6, 2.6, 128], { radius: 3, group: 'gate' });
  c.enemy('mistral', [8, 2.6, 140], { radius: 3, group: 'gate' });
  c.enemy('smudge', [0, 0, 142], { group: 'gate' }); c.enemy('splotch', [-8, 0, 140], { group: 'gate' });
  c.coreAt([0, 1.0, 134], { gate: 'gate', need: ['lantern:c1', 'lantern:c2', 'lantern:c3', 'lantern:c4'] });
  c.checkpoint([2, 0, 122.5], 0);
  c.say([-14, 120], [16, 126], ISAY.i2_court);
  c.tip([-14, 120], [16, 148], 'Light all <b>four beacons</b> and splash the Wan to break the seal on the prism.');
  c.shardRing([0, 1.1, 134], 3, 6);
  c.shardLine([-11, 0.2, 126], [-11, 0.2, 142], 4);
  // ---- decor
  for (const [x, z] of [[-2.9, 8], [2.9, 18], [-2.9, 28], [13.9, 44], [-9.9, 80]]) oldLamp(c, [x, 0, z]);
  laundry(c, [-3, 6.5, 6], [3, 6.8, 9], 5); laundry(c, [-3, 6.2, 18], [3, 6.5, 21], 4); laundry(c, [8, 6, 48], [14, 6.4, 50], 4);
  brokenNeon(c, 'LANTERN LANE', [0, 6.2, -3.9], 6, 1.1, 0, '#ffd36b', { dead: [4] });
  fadedSign(c, 'BAKERY', [12.9, 5.0, 139.9], 3, 0.8, Math.PI, { accent: '#ffaf5f' });
  vines(c, [-2.95, 7.5, 14], [1, 0, 0], 5, 2, 2); vines(c, [7.95, 7.5, 50], [1, 0, 0], 5, 2, 2); vines(c, [-13.95, 8.5, 134], [1, 0, 0], 6, 3, 3);
  note(c, ['Lamp 12: Rosa', 'Lamp 13: Mister Bun', 'Lamp 14: (blank)', 'We named them all.'], [-2.96, 1.8, 24], Math.PI / 2);
  for (const [x, z] of [[1, 14], [11, 56], [-4, 88], [8, 130]]) rubble(c, x, 0, z, 1, 4);
  bush(c, [-12, 0, 146], 1.2); wildTree(c, [-8, 0, 146], 0.9);
  c.lamp([0, 6, 70], 0xffd36b, { intensity: 14, dist: 14, hang: 1, light: false });
  c.level.killY = -4;
}
function beaconId(c, p, id) { c.mech.lanterns.push({ pos: new THREE.Vector3(...p), r: 7.5, color: 0xffe6a0, lit: false, id }); }

// ============================================================== 1-3 The Rust Docks
export function buildI3(c) {
  const dock = { ...P.stone, color: 0x9a948a };
  // ---- A: the container yard
  c.box([-14, -2, -6], [14, 0, 30], dock);
  c.wall([-15, 0, -7], [15, 9, -6], P.wall);
  c.wall([-15, 0, -6], [-14, 9, 30], P.wall);
  c.box([14, -2, -6], [14.6, 0.9, 30], dock); c.box([14, 0.9, -6], [14.6, 30, 30], { render: false, paintable: false });
  const cont = (x, z, h, rot, col) => c.box(rot ? [x - 1.25, 0, z - 3] : [x - 3, 0, z - 1.25], rot ? [x + 1.25, h, z + 3] : [x + 3, h, z + 1.25], { mat: 'container', color: col });
  cont(-9, 6, 2.6, true, 0x8a5a48); cont(-9, 6, 2.6, true, 0x8a5a48); cont(-6.4, 14, 2.6, true, 0x5a6a7a);
  c.box([-10.25, 2.6, 3], [-7.75, 5.2, 9], { mat: 'container', color: 0x7a7a5a });
  cont(6, 10, 2.6, false, 0x6a7a5a); cont(8, 20, 2.6, true, 0x8a6a4a); c.box([6.75, 2.6, 17], [9.25, 5.2, 23], { mat: 'container', color: 0x5a5a6a });
  c.spawnAt([0, 0, -3], 0);
  c.checkpoint([0, 0, 0], 0);
  c.enemy('barnacler', [-9, 5.2, 6], { yaw: 0.5 });
  c.enemy('barnacler', [8, 5.2, 20], { yaw: -0.4 });
  c.enemy('smudge', [0, 0, 16]); c.enemy('smudge', [-2, 0, 24]);
  bleachBarrels(c, [[3, 0, 3], [4, 0, 3.6], [3.4, 0, 4.6, 0.4], [-12, 0, 20], [-11.2, 0, 20.8]]);
  c.say([-6, 0], [8, 8], ISAY.i3_barrels);
  c.say([-14, 8], [14, 16], ISAY.i3_barnacle);
  c.tip([-14, -6], [14, 10], 'The <b>Barnaclers</b> on the containers are shut tight. They open to spit, then <b>glow</b>: that\'s your window.');
  c.tip([-14, 10], [14, 30], 'Bombs and blasts chip a Barnacler even through its shell.');
  c.swatchAt([-9, 6.6, 5]);
  c.shardLine([0, 0.1, 2], [0, 0.1, 28], 8);
  c.shard([8, 6.4, 18], true);
  // ---- B: the crane boom across the water (gusts!), windbreak plates, a container shuttle
  c.box([-3, 0, 28], [3, 8, 34], { mat: 'container', color: 0xb8643c }); // crane tower base
  c.ramp([-3, 0, 22], [3, 3, 28], '+z', P.grate);
  c.box([-3, 3, 26], [3, 3.4, 28], P.grate);
  // steps up the tower: a jump pad flings you onto the boom
  c.pad([0, 3.4, 27], [0, 8, 36], 2.6);
  c.box([-1.4, 7.6, 34], [1.4, 8, 64], { mat: 'grate', color: 0xb8643c });
  for (const z of [40, 47, 54, 60]) c.box([-1.4, 8, z], [-0.3, 9.8, z + 1.6], { mat: 'container', color: 0xd8b070 });
  gale(c, [-6, 6, 36], [6, 14, 64], [1, 0.15], { force: 9, calm: 4.2, warn: 1.4, gust: 1.8 });
  for (const z of [38, 50, 62]) { streamer(c, [-1.5, 8, z], 2.2, 0xd8b070); streamer(c, [1.5, 8, z + 4], 2.2, 0xd8d0c0); }
  c.checkpoint([0, 8, 36.5], 0);
  c.enemy('barnacler', [0, 8, 57], { yaw: Math.PI });
  c.say([-2, 35], [2, 40], ISAY.i3_gale, { minY: 7 });
  c.tip([-2, 34], [2, 64], 'Gusts on the boom! When the streamers whip, <b>dive into your ink</b> or crouch behind a <b>windbreak plate</b>.', { minY: 7 });
  c.shardLine([0, 8.1, 38], [0, 8.1, 63], 8);
  // ink rail down the crane cable to the ship
  c.rail([[0, 9.6, 64.5], [0, 6.2, 80]], { speed: 11 });
  c.box([-1.4, 7.6, 64], [1.4, 8, 66], { mat: 'grate', color: 0xb8643c });
  c.tip([-2, 60], [2, 67], 'Jump up to the <b>ink rail</b> on the crane cable to slide down to the ship. <b>SPACE</b> lets go.', { minY: 7 });
  // ---- C: the derelict ship
  c.box([-6.5, -2, 86], [6.5, 0.2, 96], { ...P.rust, color: 0x5a5048 }); // the hold
  c.box([-7, -2, 86], [-6.5, 3, 96], P.rust); c.box([6.5, -2, 86], [7, 3, 96], P.rust);
  // ship deck = top of the hull box minus the hold opening
  c.box([-7, -2, 72], [7, 3, 86], { mat: 'grate', color: 0x8a8a84 });
  c.box([-7, -2, 96], [7, 3, 112], { mat: 'grate', color: 0x8a8a84 });
  c.box([-7.4, 3, 72], [-7, 4, 112], P.rust); c.box([7, 3, 72], [7.4, 4, 112], P.rust);
  c.box([-3, 3, 104], [3, 7.5, 110], { mat: 'container', color: 0xd8d0c0 }); // the bridge house
  c.conveyor([-6.5, 0.2, 88], [6.5, 0.6, 90], [1, 0, 0], 3.2, { color: 0x6a6a68 });
  c.swatchAt([-5.5, 1.8, 93]);
  c.shard([5.5, 1.4, 93], true);
  c.enemy('blotter', [0, 7.5, 107], { yaw: Math.PI });
  c.enemy('barnacler', [-5, 3, 99], { yaw: 0.6 }); c.enemy('smudge', [4, 3, 78]); c.enemy('smudge', [-3, 3, 100]);
  c.checkpoint([0, 3, 82], 0);
  c.tip([-7, 86], [7, 96], 'The cargo hold. Paint a wall and swim back up. Watch the old <b>belt</b>, it still runs.', { maxY: 2 });
  c.tip([-7, 96], [7, 112], 'A turret on the bridge house. Use the bridge house walls for cover!', { minY: 2.5 });
  c.shardLine([0, 3.1, 74], [0, 3.1, 84], 4);
  c.shardLine([-4, 3.1, 98], [4, 3.1, 102], 4);
  // gangway down to the berth
  c.ramp([-2, 0, 112], [2, 3, 118], '-z', P.grate);
  // ---- D: the Dredger's Berth (arena + the Big Barnacler in the dredger bucket)
  c.box([-18, -2, 118], [18, 0, 150], dock);
  c.wall([-19, 0, 117], [-2, 9, 118], P.wall); c.wall([2, 0, 117], [19, 9, 118], P.wall);
  c.wall([-19, 0, 118], [-18, 9, 151], P.wall); c.wall([18, 0, 118], [19, 9, 151], P.wall);
  c.box([-18, -2, 150], [18, 0.9, 150.6], dock); c.box([-18, 0.9, 150], [18, 30, 150.6], { render: false, paintable: false });
  c.door('i3in', [-2, 0, 117.1], [2, 6, 117.7], { dir: 'down', open: true });
  c.box([-2, 6, 117], [2, 9, 118], P.wall);
  // the dredger wreck: a bucket the size of a house
  c.box([-5, 0, 138], [5, 3, 146], { mat: 'container', color: 0x8a5a3a });
  c.box([-5, 3, 145], [5, 6, 146], { mat: 'container', color: 0x8a5a3a });
  for (const [x, z] of [[-12, 126], [12, 126], [-12, 140], [12, 140]]) c.box([x - 1.2, 0, z - 1.2], [x + 1.2, 1.6, z + 1.2], { mat: 'container', color: 0xd8b070 });
  gale(c, [-18, -1, 120], [18, 8, 150], [-1, 0.2], { force: 8, calm: 6, warn: 1.4, gust: 1.6, phase: 3 });
  for (const [x, z] of [[-16, 122], [16, 122], [-16, 148]]) streamer(c, [x, 0, z], 3.4, 0xd8b070);
  c.arena('berth', [-17.5, -0.5, 121], [17.5, 8, 149.5], {
    name: 'The Dredger\'s Berth', doors: ['i3in'], shards: 12,
    waves: [
      [{ kind: 'smudge', pos: [-8, 0, 130] }, { kind: 'smudge', pos: [8, 0, 130] }, { kind: 'mistral', pos: [0, 2.5, 128], radius: 3 }],
      [{ kind: 'barnacler', pos: [-12, 1.6, 140], yaw: 0.6 }, { kind: 'barnacler', pos: [12, 1.6, 140], yaw: -0.6 }, { kind: 'splotch', pos: [0, 0, 132] }],
    ],
  });
  c.enemy('barnacler', [0, 3, 140.4], { big: true, group: 'gate', yaw: Math.PI });
  c.coreAt([0, 3, 143.5], { gate: 'gate' });
  c.checkpoint([0, 0, 120], 0);
  c.say([-18, 118], [18, 124], ISAY.i3_dredger);
  c.tip([-18, 118], [18, 150], 'Clear the berth, then crack the <b>Big Barnacler</b> in the dredger bucket. It opens wide before each volley.');
  c.box([16.4, 3.6, 136], [18, 4.0, 144], P.rotten);
  c.swatchAt([17.2, 5.0, 140]);
  c.shardRing([0, 0.2, 132], 4, 8);
  // ---- decor
  seaAround(c, -2.4, { color: 0x6a8a84 });
  // the crane: tower + boom + counterweight
  const orange = std(0xc8643c, 0.6, 0.3);
  for (const [x, z] of [[-2.8, 28.2], [2.8, 28.2], [-2.8, 33.8], [2.8, 33.8]]) part(c.decor, new THREE.BoxGeometry(0.4, 14, 0.4), orange, { pos: [x, 15, z] });
  part(c.decor, new THREE.BoxGeometry(6.4, 2, 6.4), orange, { pos: [0, 22, 31] });
  part(c.decor, new THREE.BoxGeometry(1, 1, 44), orange, { pos: [0, 23.2, 50] });
  rod(c.decor, [0, 23, 70], [0, 9.6, 64.5], 0.05, std(0x2b2b30, 0.5, 0.6), { shadow: false });
  part(c.decor, new THREE.BoxGeometry(4, 3, 4), std(0x4a4a4e, 0.7, 0.4), { pos: [0, 22, 22] });
  // the ship's bow and stern, the dredger's arm
  part(c.decor, new THREE.ConeGeometry(7, 10, 4, 1), std(0x5a6460, 0.7, 0.3), { pos: [0, 0.5, 117], rot: [Math.PI / 2, Math.PI / 4, 0], scale: [1, 1, 0.6] });
  rod(c.decor, [0, 6, 146], [-9, 18, 158], 0.8, std(0x7a5038, 0.7, 0.4));
  rod(c.decor, [-9, 18, 158], [-14, 4, 168], 0.7, std(0x7a5038, 0.7, 0.4));
  fadedSign(c, 'PIER 3 · FERRIES', [0, 7.5, -5.9], 5.5, 1.0, 0, { accent: '#7aa8ff' });
  fadedSign(c, 'PALLOR & CO. · EXPORT', [-14.04 + 0.1, 5.5, 20], 6, 1.0, Math.PI / 2, { accent: '#9aa8b0', bg: '#e8ecee', fg: '#3a4a54' });
  vines(c, [-13.95, 8.5, 2], [1, 0, 0], 6, 3, 3);
  for (const [x, z] of [[10, 2], [-4, 128], [6, 146]]) rubble(c, x, 0, z, 1.2, 5);
  c.lamp([0, 8, 10], 0xffd8a0, { intensity: 20, dist: 22, hang: 2 });
  c.lamp([0, 9, 135], 0xffd8a0, { intensity: 24, dist: 26, hang: 2 });
  c.level.killY = -5;
}
export { rowboat, stall, block };
