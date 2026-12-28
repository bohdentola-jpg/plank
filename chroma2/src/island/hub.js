// The hub: Old Prism's plaza, forty years after the fog. Same bones as Prism
// Plaza (tower to the north, shops east, records and café west, a fountain in
// the middle, the waterfront south), all of it faded, flooded and overgrown.
// The Clash Tower snapped in half; its top lies across the north-east block.
import * as THREE from 'three';
import { canvasTexture, HFONT, BFONT, std, glowMat, part, rod } from '../story/kit.js';
import { P, isleOf, gateTo, vines, bush, wildTree, brokenNeon, fadedSign, rubble, puddle, seaAround, oldLamp, windowsRow, note } from './build.js';
import { rockPile, WATER_Y } from '../world/seaside.js';
import { ISLE_ORDER } from './info.js';

export function buildIsleHub(c, S) {
  const st = S.progress;
  const done = st.cleared.length / ISLE_ORDER.length;
  const lit = !!st.flags.ending;
  const I = isleOf(c);
  const tint = (gray, color) => (lit ? color : gray);
  // ---- ground: the old plaza, cracked tiles; the south yard sank into a lagoon
  c.box([-31, -1, -29], [31, 0, 15.5], { ...P.tiles, color: tint(0xb4b2a8, 0xf0dcc8) });
  c.box([-31, -1, 15.5], [-12, 0, 30], { ...P.tiles, color: tint(0xaeaca2, 0xf0dcc8) });
  c.box([12, -1, 15.5], [31, 0, 30], { ...P.tiles, color: tint(0xaeaca2, 0xf0dcc8) });
  c.box([-12, -2.2, 18], [12, -1.2, 30], { ...P.stone2, color: 0x7a7e78 });
  c.ramp([-12, -1.2, 15.5], [12, 0, 18], '-z', { ...P.stone, color: 0x9a9890 });
  puddle(c, -12, 12, 18, 30, -1.0, 0x6a8a86);
  // a raised walkway across the lagoon (the old practice yard stage)
  c.box([-3, -1.2, 18], [3, 0, 30], { ...P.grate, color: 0x8a8a84 });
  // fountain (dry, cracked, algae in the basin)
  c.box([-4.6, 0, 1.4], [4.6, 0.75, 8.6], { render: false, paintable: false });
  c.box([-1.3, 0.75, 3.7], [1.3, 2.4, 6.3], { render: false, paintable: false });
  // ---- the Clash Tower podium (north) and its steps
  c.box([-8.5, 0, -29], [8.5, 8, -17], { ...P.facade, color: tint(0x9a9ca0, 0xf0e4ff) });
  c.box([-7.5, 0, -17], [7.5, 0.4, -14.5], P.stone);
  // north corner blocks
  c.box([-31, 0, -29], [-12, 12, -17], { ...P.brick, color: tint(0x9a908a, 0xffd9cc) });
  c.box([12, 0, -29], [31, 11, -17], { ...P.facade2, color: tint(0xa09a90, 0xffe4c2) });
  c.box([-12, 0, -29], [-8.5, 4, -24.5], P.rust2);
  // east: the old Blastworks and Scale & Thread
  c.box([22, 0, -17], [31, 9, -2], { ...P.brick, color: tint(0x9a8a82, 0xffc8a8) });
  c.box([24, 0, -2], [31, 6, 2], P.dark);
  c.box([22, 0, 2], [31, 8, 16], { ...P.facade2, color: tint(0x9aa49e, 0xc9f2ea) });
  c.box([24, 0, 16], [31, 7, 20], P.dark);
  // west: records shop / café, the DJ corner, the alley, the south-west block
  c.box([-31, 0, -17], [-22, 10, -2], { ...P.facade, color: tint(0x9aa0aa, 0xd6e4ff) });
  c.box([-31, 0, -2], [-22, 8, 12], { ...P.brick, color: tint(0x9e94a4, 0xe8c8ff) });
  c.box([-31, 0, 18], [-20, 11, 30], { ...P.facade2, color: tint(0xa8a496, 0xfff1c4) });
  // south-east block (the twin of Prism Heights; its door is boarded up)
  c.box([20, 0, 20], [31, 10, 30], { ...P.facade, color: tint(0xa8a0a4, 0xffd6ea) });
  // collapsed DJ stage
  c.box([-21, 0, 1], [-16, 0.6, 9], P.grate);
  c.ramp([-16, 0, 3], [-14.5, 0.6, 7], '-x', P.grate);
  // planters with wild trees, benches, rubble, a fallen lamp
  const planters = [[-13, -9], [13, -9], [-14, 13], [14, 13]];
  for (const [x, z] of planters) { c.box([x - 1.4, 0, z - 1.4], [x + 1.4, 0.7, z + 1.4], P.dark); wildTree(c, [x, 0.7, z], 1); }
  for (const [x, z, r] of [[-7, -5, 0], [7, -5, 0], [-18, -6, 1], [18, -6, 1]]) {
    if (r) c.box([x - 0.4, 0, z - 1.3], [x + 0.4, 0.5, z + 1.3], P.rotten); else c.box([x - 1.3, 0, z - 0.4], [x + 1.3, 0.5, z + 0.4], P.rotten);
  }
  c.box([6, 0, -12.5], [8.2, 1.3, -10.6], P.rust);
  c.box([-8.4, 0, 10.4], [-6.6, 0.9, 12.2], P.wood);
  // waterfront parapet (one gap: the pier)
  for (const [a, b] of [[-31, -1.6], [1.6, 31]]) { c.box([a, -1.2, 29.6], [b, 0.9, 30.2], P.stone); c.box([a, 0.9, 29.6], [b, 30, 30.2], { render: false, paintable: false }); }
  // the rotten pier
  c.box([-1.6, -0.6, 30], [1.6, 0, 47], { ...P.rotten, color: 0x8a7a62 });
  c.box([-1.6, -0.6, 30], [-1.4, 1.0, 47], { render: false, paintable: false });
  c.box([1.4, -0.6, 30], [1.6, 1.0, 47], { render: false, paintable: false });
  c.box([-1.6, 0, 46.8], [1.6, 1.0, 47.2], { render: false, paintable: false });
  // invisible bounds
  for (const [a, b] of [[[-32, -2, -30], [-31, 30, 31]], [[31, -2, -30], [32, 30, 31]], [[-32, -2, -30], [32, 30, -29]]]) c.box(a, b, { render: false, paintable: false });
  // markers: spawn (off the boat), keeper, shop, album, the boat, level gates
  c.spawnAt([0, 0, 38], Math.PI);
  I.boat = { pos: new THREE.Vector3(4.6, 0, 41.5), yaw: 0, dock: new THREE.Vector3(0.6, 0, 41.5), arriveYaw: Math.PI };
  I.wick = { pos: new THREE.Vector3(-6.5, 0, 12.2), yaw: 2.5 };
  I.shop = { pos: new THREE.Vector3(17.6, 0, -9.5), yaw: -Math.PI / 2 };
  I.album = { pos: new THREE.Vector3(6.6, 0, 12.6), yaw: Math.PI - 0.5 };
  c.box([16.2, 0, -11], [19, 1.0, -8], { render: false, paintable: false });
  c.box([6.2, 0, 12.2], [7.0, 1.2, 13.0], { render: false, paintable: false });
  c.box([-7.1, 0, 11.7], [-5.9, 1.6, 12.7], { render: false, paintable: false });
  gateTo(c, 'i1', [16, 0, 28.4], Math.PI);
  gateTo(c, 'i2', [-21.3, 0, 15], Math.PI / 2);
  gateTo(c, 'i3', [19.4, 0, 22.4], -Math.PI / 2);
  gateTo(c, 'i4', [21.3, 0, 9], -Math.PI / 2);
  gateTo(c, 'i5', [-20.5, 0, -15.8], 0);
  gateTo(c, 'i6', [20.5, 0, -15.8], 0);
  gateTo(c, 'i7', [-16, 0, 28.4], Math.PI);
  gateTo(c, 'i8', [-10.5, 0, -22.8], 0);
  gateTo(c, 'i9', [0, 0.4, -15.6], 0);
  // bleach stains that dry up as the prisms come home
  const stains = [[9, 3, 1.8], [-10, -10, 1.5], [15, 4, 1.6], [-4, 18.5, 1.4], [4, -13, 1.3], [-16, -3, 1.6], [12, 22, 1.4]];
  if (!lit) stains.slice(0, Math.max(0, Math.ceil(stains.length * (1 - done)))).forEach(([x, z, r]) => c.gooAt([x, z > 18 && Math.abs(x) < 12 ? -1.18 : 0.02, z], r));

  // ---------------------------------------------------------------- decor
  seaAround(c, WATER_Y, lit ? { color: 0x1f9fb8, shallow: 0x46d0d8, deep: 0x0f4a60 } : {});
  // seawall face under the waterfront
  part(c.decor, new THREE.BoxGeometry(62, 3.2, 0.6), std(0x8a8a82, 0.9), { pos: [0, -2.6, 30.25], shadow: false, receive: true });
  for (let z = 32; z <= 46; z += 3) for (const s of [-1, 1]) part(c.decor, new THREE.CylinderGeometry(0.16, 0.18, 4.2, 6), c.mat('pile', () => std(0x4a3e30, 0.9)), { pos: [s * 1.5, -2.2, z], shadow: false });
  // fountain: cracked basin, algae water, the toppled paint drop
  {
    const stone = std(tint(0x9a968c, 0xe8e0d4), 0.9);
    const g = new THREE.Group(); g.position.set(0, 0, 5); c.decor.add(g);
    part(g, new THREE.CylinderGeometry(4.8, 5.0, 0.75, 32, 1, true), stone, { pos: [0, 0.375, 0] });
    part(g, new THREE.TorusGeometry(4.85, 0.22, 8, 36), stone, { pos: [0, 0.76, 0], rot: [Math.PI / 2, 0, 0] });
    part(g, new THREE.CircleGeometry(4.6, 32), lit ? new THREE.MeshPhysicalMaterial({ color: 0x46c8e8, roughness: 0.05, clearcoat: 1, emissive: 0x0a3a50 }) : std(0x5a6a48, 0.6), { pos: [0, 0.32, 0], rot: [-Math.PI / 2, 0, 0], shadow: false, receive: true });
    part(g, new THREE.CylinderGeometry(1.3, 1.5, 1.2, 20), stone, { pos: [0, 0.75, 0] });
    part(g, new THREE.CylinderGeometry(2.6, 2.8, 0.25, 24), stone, { pos: [0, 1.95, 0], rot: [0.1, 0, 0.06] });
    const drop = part(g, new THREE.SphereGeometry(0.6, 18, 12), lit ? new THREE.MeshPhysicalMaterial({ color: 0xff2e88, roughness: 0.1, clearcoat: 1, emissive: 0xff2e88, emissiveIntensity: 0.6 }) : std(0x8a8a88, 0.5), { pos: lit ? [0, 3.0, 0] : [3.2, 1.1, 2.2], scale: [1, 1.25, 1], rot: lit ? [0, 0, 0] : [0.4, 0, 1.4] });
    void drop;
    for (let i = 0; i < 4; i++) part(g, new THREE.BoxGeometry(0.6, 0.12, 0.08), std(0x2a2a28), { pos: [Math.cos(i * 1.7) * 4.86, 0.6, Math.sin(i * 1.7) * 4.86], rot: [0, -i * 1.7, 0.6], shadow: false });
  }
  // the snapped Clash Tower: rusted shaft stub, broken crown, the fallen top across the NE block
  {
    const glassM = std(tint(0x6a7478, 0x9ab8e6), 0.35, 0.6), rustM = std(0x7a5a48, 0.7, 0.4), frameM = std(0x3a3632, 0.6, 0.5);
    const stub = new THREE.Group(); stub.position.set(0, 8, -23); c.decor.add(stub);
    part(stub, new THREE.BoxGeometry(14, 22, 10), glassM, { pos: [0, 11, 0], shadow: false });
    for (let y = 2; y < 22; y += 3) part(stub, new THREE.BoxGeometry(14.3, 0.3, 10.3), frameM, { pos: [0, y, 0], shadow: false });
    for (const [x, z] of [[-7, -5], [7, -5], [-7, 5], [7, 5]]) part(stub, new THREE.BoxGeometry(0.4, 22, 0.4), rustM, { pos: [x, 11, z], shadow: false });
    // jagged broken top
    for (let i = 0; i < 9; i++) part(stub, new THREE.BoxGeometry(1.4 + (i % 3) * 0.6, 1.5 + (i * 7 % 5), 1.2), glassM, { pos: [-6 + i * 1.5, 22.6 + (i * 5 % 3), (i % 2 ? 4.2 : -4.2)], rot: [0, 0, (i % 2 ? 0.2 : -0.15)], shadow: false });
    // the fallen top half, lying across the north-east block
    const top = new THREE.Group(); top.position.set(17, 13, -23); top.rotation.set(0.08, 0.15, -1.35); c.decor.add(top);
    part(top, new THREE.BoxGeometry(11, 26, 9), glassM, { shadow: false });
    for (let y = -12; y < 13; y += 3) part(top, new THREE.BoxGeometry(11.3, 0.3, 9.3), frameM, { pos: [0, y, 0], shadow: false });
    part(top, new THREE.CylinderGeometry(0.12, 0.8, 16, 8), std(0x9a9ca0, 0.4, 0.8), { pos: [0, 21, 0], shadow: false });
    part(top, new THREE.TorusGeometry(4.2, 0.22, 6, 32), lit ? glowMat(0xff2e88, 2.2) : rustM, { pos: [0, 13.4, 0], rot: [Math.PI / 2, 0, 0], shadow: false });
    vines(c, [12, 11, -16.96], [0, 0, 1], 9, 4, 4);
    vines(c, [-5, 7.8, -16.95], [0, 0, 1], 6, 4, 3);
    vines(c, [6, 7.8, -16.95], [0, 0, 1], 5, 3, 2);
    // the podium sign + the broken news screen
    brokenNeon(c, 'CLASH TOWER', [0, 6.6, -16.92], 11, 2.0, 0, '#ff4fa0', { dead: lit ? [] : [2, 6, 9] });
    const scr = canvasTexture(256, 144, () => {});
    const sctx = scr.image.getContext('2d');
    const drawStatic = (t) => {
      sctx.fillStyle = '#1a1c20'; sctx.fillRect(0, 0, 256, 144);
      if (lit) { sctx.fillStyle = '#ffb84f'; sctx.font = `40px ${HFONT}`; sctx.textAlign = 'center'; sctx.fillText('PRISM NEWS', 128, 70); sctx.font = `800 18px ${BFONT}`; sctx.fillStyle = '#f4ecdc'; sctx.fillText('…back on the air!', 128, 104); scr.needsUpdate = true; return; }
      for (let i = 0; i < 260; i++) { const v = Math.random() * 200 | 0; sctx.fillStyle = `rgb(${v},${v},${v + 10})`; sctx.fillRect(Math.random() * 256, Math.random() * 144, 3, 2); }
      if (Math.sin(t * 0.7) > 0.75) { sctx.fillStyle = 'rgba(255,184,79,0.85)'; sctx.font = `30px ${HFONT}`; sctx.textAlign = 'center'; sctx.fillText('PRISM NEWS', 128, 64); sctx.font = `800 16px ${BFONT}`; sctx.fillStyle = '#f4ecdc'; sctx.fillText('…EVACUATION… PIER THREE…', 128, 96); }
      scr.needsUpdate = true;
    };
    drawStatic(0);
    const screen = part(c.decor, new THREE.PlaneGeometry(9, 5.06), new THREE.MeshBasicMaterial({ map: scr, toneMapped: false }), { pos: [0, 13, -16.9], rot: [0, 0, -0.03], shadow: false });
    void screen;
    part(c.decor, new THREE.BoxGeometry(9.6, 5.6, 0.12), frameM, { pos: [0, 13, -16.98], shadow: false });
    let acc = 0;
    c.updaters.push((dt, s) => { acc += dt; if (acc > 0.12) { acc = 0; drawStatic(s.time); } });
  }
  // shop fronts: broken neon, boarded doors, faded awnings
  brokenNeon(c, 'BLASTWORKS', [21.94, 6.6, -9.5], 9, 1.7, -Math.PI / 2, '#ff8a3c', { dead: lit ? [] : [5, 6], roll: lit ? 0 : 0.06 });
  brokenNeon(c, 'SCALE & THREAD', [21.94, 6.2, 9], 9.5, 1.6, -Math.PI / 2, '#3fe0d0', { dead: lit ? [] : [0, 4, 10, 13] });
  brokenNeon(c, 'GLOOP RECORDS', [-21.94, 7.4, -12], 8.5, 1.5, Math.PI / 2, '#b06bff', { dead: lit ? [] : [1, 7, 11] });
  brokenNeon(c, 'DRIP CAFÉ', [-21.94, 7.0, -5], 6.4, 1.3, Math.PI / 2, '#ffd36b', { dead: lit ? [] : [3] });
  fadedSign(c, 'PRISM HEIGHTS', [19.94, 5.4, 27.4], 4, 0.8, -Math.PI / 2, { accent: '#2ec4b6' });
  for (const [x, z, yaw] of [[21.96, -9.5, -Math.PI / 2], [21.96, 9, -Math.PI / 2], [19.96, 27.4, -Math.PI / 2]]) {
    const d = new THREE.Group(); d.position.set(x, 0, z); d.rotation.y = yaw; c.decor.add(d);
    part(d, new THREE.PlaneGeometry(3, 4), std(0x2a2420, 0.8), { pos: [0, 2, 0.01], shadow: false });
    for (let i = 0; i < 3; i++) part(d, new THREE.BoxGeometry(3.2, 0.3, 0.08), c.mat('board', () => std(0x7a6450, 0.9)), { pos: [0, 0.9 + i * 1.1, 0.06], rot: [0, 0, (i % 2 ? 0.14 : -0.1)], shadow: false });
  }
  for (const [x0, x1, y, z, yaw] of [[-29, -14, 8, -16.95, 0], [14, 29, 7.5, -16.95, 0], [-28, -22, 6.5, 30.05, 0]]) windowsRow(c, x0, x1, y, z, yaw);
  // vines and wild growth everywhere
  vines(c, [21.95, 8.5, -14], [-1, 0, 0], 6, 2, 2);
  vines(c, [21.95, 7.6, 13], [-1, 0, 0], 5, 2, 2);
  vines(c, [-21.95, 9.6, -15], [1, 0, 0], 7, 2, 3);
  vines(c, [-21.95, 7.6, 9], [1, 0, 0], 5, 2, 2);
  vines(c, [-19.95, 10.6, 24], [1, 0, 0], 8, 3, 3);
  vines(c, [19.95, 9.6, 22], [-1, 0, 0], 6, 2, 2);
  for (const [x, z, s] of [[-24, 26, 1.2], [26, 18, 1], [-27, 14, 1.4], [10, -14, 0.8], [-5, -14, 0.9], [27, -1, 1], [-14, 26, 1.1], [22, 26, 0.9]]) bush(c, [x, 0, z], s);
  for (const [x, z] of [[-9, -2], [10, 9], [-17, 20], [16, -14], [3, 15.6]]) rubble(c, x, 0, z, 1.4, 6);
  oldLamp(c, [-10, 0, 0]); oldLamp(c, [10, 0, 0]); oldLamp(c, [-10, 0, 14], lit); oldLamp(c, [10, 0, 14], lit);
  part(c.decor, new THREE.CylinderGeometry(0.07, 0.07, 3.8, 6), c.mat('oldLampIron', () => std(0x3a3a3e, 0.6, 0.5)), { pos: [-4, 0.12, -9], rot: [0, 0, Math.PI / 2 - 0.08] });
  // bunting strung across the square: faded flags regain their colour with the Lantern
  {
    const A = new THREE.Vector3(-22, 7.5, 0), B = new THREE.Vector3(22, 7.5, 0);
    const n = 26;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.3, 0, 0, 0.3, 0, 0, 0, -0.6, 0], 3));
    geo.computeVertexNormals();
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }), n);
    const m = new THREE.Matrix4(), col = new THREE.Color();
    const pal = ['#ff7f6b', '#ffd36b', '#9dff8a', '#5ec8ff', '#b06bff', '#ff4fa0'];
    const set = (k) => { for (let i = 0; i < n; i++) { col.set(((i * 37) % n) < n * k ? pal[i % pal.length] : '#8a8a86'); mesh.setColorAt(i, col); } mesh.instanceColor.needsUpdate = true; };
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; const p = A.clone().lerp(B, t); p.y -= Math.sin(t * Math.PI) * 1.4; m.makeRotationY((i % 2) * 0.2 - 0.1).setPosition(p); mesh.setMatrixAt(i, m); }
    set(lit ? 1 : done * 0.5);
    c.decor.add(mesh);
    rod(c.decor, A.toArray(), B.toArray(), 0.012, c.mat('buntCord', () => std(0x2b2833, 0.8)), { shadow: false, seg: 4 });
    c.hubColor = set;
  }
  // Wick's corner: a little lean-to, a logbook page and a chalkboard tally
  part(c.decor, new THREE.BoxGeometry(2.4, 0.1, 1.6), std(0x6a5440, 0.85), { pos: [-7.3, 2.4, 13.3], rot: [-0.25, 0.6, 0] });
  note(c, ['DAY 14,610', 'Fog. Again.', 'Sent the boat.', 'Fingers crossed.', '— W.'], [-25.5, 1.6, 12.04], 0);
  // the lighthouse, out on its point to the south-west
  {
    const L = new THREE.Vector3(-62, 3, 52);
    I.lighthouse = L;
    c.decor.add(rockPile([[L.x, -4, L.z, 9, 7, 9], [L.x + 7, -5, L.z - 6, 7, 6, 7], [L.x - 6, -5, L.z + 5, 6, 5, 6], [L.x + 14, -6, L.z - 12, 6, 5, 5]], { seed: 31, moss: 0x7a9a5a }));
    const g = new THREE.Group(); g.position.copy(L); c.decor.add(g);
    const white = std(tint(0xb8b4aa, 0xf6f1e6), 0.7), red = std(tint(0x8a6a64, 0xd8433a), 0.6);
    for (let i = 0; i < 6; i++) part(g, new THREE.CylinderGeometry(2.6 - (i + 1) * 0.24, 2.6 - i * 0.24, 3.2, 16), i % 2 ? red : white, { pos: [0, 1.6 + i * 3.2, 0], shadow: false });
    part(g, new THREE.CylinderGeometry(1.9, 1.9, 0.3, 16), std(0x2b2f45, 0.5, 0.6), { pos: [0, 19.4, 0], shadow: false });
    const lampMat = lit ? glowMat(0xfff1c8, 3) : std(0x5a5e60, 0.3, 0.3);
    part(g, new THREE.CylinderGeometry(1.1, 1.1, 2.0, 12), lampMat, { pos: [0, 20.6, 0], shadow: false });
    part(g, new THREE.ConeGeometry(1.5, 1.6, 12), red, { pos: [0, 22.4, 0], shadow: false });
    if (lit) {
      const beamGeo = new THREE.ConeGeometry(2.8, 70, 16, 1, true); beamGeo.translate(0, -35, 0); beamGeo.rotateZ(Math.PI / 2);
      const beam = new THREE.Group(); beam.position.y = 20.6; g.add(beam);
      const cols = [0xff7f6b, 0xffd36b, 0x5ec8ff, 0xb06bff];
      cols.forEach((col, i) => { const b = part(beam, beamGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), { shadow: false }); b.rotation.y = (i * Math.PI) / 2; });
      c.updaters.push((dt, s) => { beam.rotation.y = s.time * 0.5; });
    }
  }
  // distant drowned rooftops sticking out of the sea
  for (const [x, z, w, h] of [[-40, 60, 8, 4], [30, 70, 10, 3], [55, 40, 7, 5], [-80, 10, 12, 6], [70, -10, 9, 7], [-50, -60, 14, 9], [50, -60, 12, 8]]) {
    part(c.decor, new THREE.BoxGeometry(w, h + 4, w * 0.8), std(0x6a6e6a, 0.9), { pos: [x, WATER_Y + h / 2 - 2, z], rot: [0, x * 0.1, 0.06], shadow: false });
  }
  // lamps
  c.lamp([0, 8, 6], lit ? 0xffd0a0 : 0xd8e4e8, { intensity: 22, dist: 26, hang: 4 });
  c.lamp([-12, 6.5, 12], 0xffb347, { intensity: 14, dist: 14, hang: 2, light: false });
  c.level.killY = -6;
}
