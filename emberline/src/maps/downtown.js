// Halcyon Downtown: a 4 x 4 grid of city blocks around the Spire.
import { house, block } from '../world/buildings.js';
import { P } from '../world/props.js';
import { F } from '../world/builder.js';
import { MISC, cell, GRAFF } from '../world/signs.js';

const PITCH = 78, B = 58, C = [-117, -39, 39, 117];
const TOW = [['glasstower', 0xffffff], ['office', 0xd8d2c6], ['office', 0xb8a890], ['glasstower', 0xc8d8dc], ['apartment', 0xffffff], ['apartment', 0xd8c0a8]];

export default {
  id: 'downtown', name: 'HALCYON DOWNTOWN', blurb: 'Boulevards, towers, a parking structure and the Spire lobby', music: 'city', surf: 'city',
  build(w, ctx) {
    const r = w.r, wreck = ctx.o.war ?? .5, lit = ctx.o.lit ?? .7; w.bounds = { x0: -160, z0: -160, x1: 160, z1: 160 };
    w.box('asphalt', 0, -2, 0, 330, 2, 330, { skip: F.ny | F.px | F.nx | F.pz | F.nz, seg: 6 });
    // road paint
    w.kit((k) => { for (const c of [-156, -78, 0, 78, 156]) for (let t = -150; t < 150; t += 7) { if (C.every((q) => Math.abs(t - q) > B / 2 + 1)) continue; for (const a of [0, 1]) k.box('paint', a ? t : c, .004, a ? c : t, a ? 2.6 : .14, .012, a ? .14 : 2.6, { t: 0xd8d2c0, b: 0 }); }
      for (const c of [-78, 0, 78]) for (const q of C) for (const s of [-1, 1]) for (let i = -5; i <= 5; i++) { k.box('paint', c + i * 1.15, .005, q + s * (B / 2 + 5.4), .55, .012, 3, { t: 0xd8d4c8, b: 0 }); k.box('paint', q + s * (B / 2 + 5.4), .005, c + i * 1.15, 3, .012, .55, { t: 0xd8d4c8, b: 0 }); } });
    const kinds = [['mix', 'mix', 'garage', 'mix'], ['mix', 'plaza', 'spire', 'mix'], ['mall', 'mix', 'mix', 'site'], ['mix', 'mix', 'mix', 'mix']];
    C.forEach((cz, j) => C.forEach((cx, i) => {
      const S = B + 9; w.at(cx, 0, cz, 0, () => { w.box('pavers', 0, 0, 0, S, .15, S, { seg: 6 }); w.box('concrete', 0, 0, S / 2 + .1, S + .4, .17, .24, { nc: 1 }); w.box('concrete', 0, 0, -S / 2 - .1, S + .4, .17, .24, { nc: 1 }); w.box('concrete', S / 2 + .1, 0, 0, .24, .17, S, { nc: 1 }); w.box('concrete', -S / 2 - .1, 0, 0, .24, .17, S, { nc: 1 });
        this[kinds[j][i]](w, ctx, { r, lit, wreck, i, j }); this.street(w, ctx, S, r, lit); });
    }));
    // traffic, wrecks, checkpoints
    for (const c of [-78, 0, 78]) for (let t = -146; t < 146; t += r.range(8, 15)) { const cross = C.every((q) => Math.abs(t - q) > B / 2 - 1); if (cross && r.chance(.6)) continue; const s = r.chance(.5) ? 1 : -1, jam = r.chance(wreck); for (const a of [0, 1]) if (r.chance(.62)) { const off = s * (r.chance(.6) ? 5.1 : 2.4), rot = (a ? Math.PI / 2 : 0) + (s > 0 ? Math.PI : 0) + (jam ? r.range(-.5, .5) : r.range(-.05, .05)); const x = a ? t : c + off, z = a ? c + off : t; if (r.chance(.05)) P.bus(w, x, z, rot); else P.car(w, x, z, rot, { wreck: jam && r.chance(.55), van: r.chance(.22), fire: jam && r.chance(.22) }); } }
    for (const [x, z, q] of [[0, -26, 0], [0, 52, 0], [-78, 30, 0], [78, -50, 0], [26, 0, 1], [-52, 78, 1], [50, -78, 1]]) w.at(x, 0, z, q ? Math.PI / 2 : 0, () => { P.jersey(w, -4, 0, 0, 2); P.jersey(w, 3.8, .8, .1, 2); P.sandbags(w, 0, 2.6, 0, 3.4, 4); P.ammo(w, 1.8, 3.6, .3); if (r.chance(.6)) P.apc(w, -3.6, -4.5, .3); });
    // outer ring: impassable skyline
    for (const s of [-1, 1]) for (let t = -168; t <= 168; t += 30) { const h = r.range(40, 120), a = TOW[r.int(0, 5)], h2 = r.range(40, 120), a2 = TOW[r.int(0, 5)]; block(w, t, s * 178, s > 0 ? Math.PI : 0, { w: 29, d: 26, h, mat: a[0], c: a[1], lit, tiers: r.chance(.4) ? [[1, h * .6], [.7, h * .5]] : null }); if (Math.abs(t) < 160) block(w, s * 178, t, s > 0 ? -Math.PI / 2 : Math.PI / 2, { w: 29, d: 26, h: h2, mat: a2[0], c: a2[1], lit }); }
    skyline(w, r, 260, 26);
    // cables and zip lines between roofs
    for (let i = 0; i < 12; i++) { const x = r.pick([-78, 0, 78]), z = r.range(-130, 130); P.wires(w, [x - 11, r.range(9, 12), z], [x + 11, r.range(9, 12), z + r.range(-4, 4)], 1.6); }
    w.anchorA = { x: -120, y: 0, z: 150 }; w.anchorB = { x: 120, y: 0, z: -150 };
    w.P = { start: { x: -117, y: 0, z: 156 }, bus: { x: -78, y: 0, z: 100 }, mall: { x: -100, y: 0, z: 39 }, plaza: { x: -39, y: .15, z: -14 }, garage: { x: 39, y: .15, z: -80 }, spire: { x: 39, y: .3, z: -10 }, lobby: { x: 39, y: .3, z: -39 }, north: { x: 0, y: 0, z: -146 }, site: { x: 112, y: .15, z: 39 }, east: { x: 150, y: 0, z: 0 }, roof: { x: 39, y: 128.4, z: -26 }, roofC: { x: 39, y: 128.4, z: -39 } };
    for (const [x, y, z, k] of [[-117, 30, 39, 1.6], [117, 60, -117, 2], [-39, 44, 117, 1.5], [200, 20, 80, 3], [-220, 10, -120, 3.2]]) ctx.plume(x, y, z, k, .4);
  },
  street(w, ctx, S, r, lit) {
    const e = S / 2 - 1.1; for (let t = -e + 5; t < e; t += 17) for (let s = 0; s < 4; s++) w.at(0, .15, 0, s * Math.PI / 2, () => { if (r.chance(.85)) P.streetlamp(w, t, e, 0, { off: !r.chance(lit), banner: r.chance(.3) ? r.int(0, 7) : undefined }); if (r.chance(.62)) { const p = w.w(t + 6, 0, e - .6); ctx.fol.add('street', p.x, .1, p.z, r.range(.9, 1.25)); w.box('mud', t + 6, -.05, e - .6, 1.3, .07, 1.3, { nc: 1 }); } if (r.chance(.25)) P.bench(w, t + 10, e - .8, Math.PI); if (r.chance(.3)) P.bin(w, t + 12.3, e - .4); if (r.chance(.12)) P.hydrant(w, t + 3, e - .2); if (r.chance(.1)) P.dumpster(w, t + 9, e - 3.2, 0); if (r.chance(.08)) P.sandbags(w, t + 5, e - 2.6, 0, 3); });
    for (const [a, b, q] of [[1, 1, 0], [-1, -1, Math.PI], [1, -1, Math.PI / 2], [-1, 1, -Math.PI / 2]]) if (r.chance(.6)) P.traffic(w, a * e, b * e, q);
  },
  mix(w, ctx, { r, lit, i, j }) {
    // corners: towers or walk-ups; a service alley crosses the block
    const cells = [[-15.5, 15.5, 0], [15.5, 15.5, 0], [-15.5, -15.5, 2], [15.5, -15.5, 2]]; const tall = (i + j) % 2;
    cells.forEach(([x, z, s], n) => { const big = (n + tall) % 2 === 0; if (big) { const a = r.pick(TOW), h = r.range(22, 86); block(w, x, z, s ? Math.PI : 0, { w: 24, d: 24, y: .15, h, mat: a[0], c: a[1], lit, fins: a[0] === 'glasstower' && r.chance(.5), faces: x > 0 === !s ? [0, 1] : [0, 3], tiers: r.chance(.5) ? [[1, h * .5], [.75, h * .5]] : null, mast: r.chance(.3) }); }
      else { const kind = r.pick(['shop', 'office', 'shop', 'home', 'bar', 'clinic']); house(w, x, z, s ? Math.PI : 0, { w: r.pick([22.4, 19.4]), d: 16.4, y: .15, floors: r.int(2, 4), kind, mat: r.pick(['brick', 'brick', 'panel', 'plaster']), c: r.pick([0xffffff, 0xd8c8b8, 0xc0b0a0]), lit, groundMat: 'concrete', groundC: 0xc0b8ac, sideDoor: 1 }); } });
    for (let k = 0; k < 6; k++) { const x = r.range(-25, 25); r.pick([() => P.dumpster(w, x, r.range(-1.5, 1.5), r() * .3), () => P.crate(w, x, r.range(-2, 2), r(), r.range(.8, 1.2)), () => P.barrel(w, x, r.range(-2, 2), { red: r.chance(.4) }), () => P.pallet(w, x, r.range(-2, 2), r(), 3)])(); }
    P.wires(w, [-12, 9, 2], [12, 8, -2], 1.4); w.lamp(0, 5, 0, 0xffc080, 12, 12);
  },
  plaza(w, ctx, { r }) {
    w.box('tile', 0, .15, 0, 44, .06, 44, { c: 0xc8bfae, seg: 4 });
    for (const [q, h] of [[9, .5], [7.4, 1.0]]) for (let a = 0; a < 12; a++) w.at(Math.cos(a * .5236) * q, .15, Math.sin(a * .5236) * q, -a * .5236 + Math.PI / 2, () => w.box('concrete', 0, 0, 0, q * .56, h, .7, { c: 0xd0c8b8 }));
    w.kit((k) => { k.cyl('tile', 0, .3, 0, 7.2, .3, { seg: 40, t: 0x5a7a80 }); k.cyl('glass', 0, .72, 0, 7.3, .02, { seg: 40 }); }); w.box('concrete', 0, .15, 0, 3.4, 2.2, 3.4, { c: 0xc8c0b0 }); w.box('concrete', 0, 2.35, 0, 2.6, .4, 2.6, { c: 0xd8d0c0 });
    w.at(0, 2.75, 0, 0, () => w.kit((k) => { const t = 0x7f9a86; k.lathe('metal', 0, 0, 0, [[0, 0], [.95, 0], [.8, .5], [.55, 1.4], [.62, 2.2], [.42, 2.8], [0, 2.9]], { ax: 'y', t }); k.sph('metal', 0, 3.2, 0, .3, { s: [.85, 1.1, .95], t }); k.tube('metal', [[.4, 2.6, 0], [.9, 3.1, .2], [1.1, 4.1, .3]], .13, { t }); k.sph('glow:ffb060:4', 1.12, 4.4, .3, .22); k.tube('metal', [[-.4, 2.6, 0], [-.8, 2.0, .3], [-.6, 1.5, .6]], .13, { t }); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) k.hex('metal', [[s * .2, 2.5 - i * .06, -.3], [s * .22, 2.5 - i * .06, -.3], [s * .22, 2.4 - i * .06, -.36], [s * .2, 2.4 - i * .06, -.36]], [[s * (1.6 + i * .08), 3.9 - i * .42, -1], [s * (1.62 + i * .08), 3.9 - i * .42, -1], [s * (1.5 + i * .08), 3.55 - i * .42, -1.05], [s * (1.48 + i * .08), 3.55 - i * .42, -1.05]], { t }); }));
    w.lamp(0, 7, 0, 0xffc080, 24, 16);
    for (let a = 0; a < 16; a++) { const q = a * .3927, x = Math.cos(q) * 18, z = Math.sin(q) * 18, p = w.w(x, 0, z); if (a % 4) { ctx.fol.add('street', p.x, .2, p.z, r.range(1, 1.4)); w.box('concrete', x, .15, z, 1.8, .5, 1.8, { c: 0xb8b0a4 }); } }
    for (let a = 0; a < 8; a++) w.at(Math.cos(a * .785 + .39) * 12.5, .2, Math.sin(a * .785 + .39) * 12.5, -a * .785 - .39 - Math.PI / 2, () => P.bench(w, 0, 0, 0));
    // metro stair kiosk
    w.at(-22, .15, 22, 0, () => { w.kit((k) => { for (const s of [-1, 1]) { k.box('steel', s * 1.8, 1.3, 0, .1, 2.6, 4, { t: 0x2a3034 }); } k.box('glass', 0, 2.65, 0, 4, .06, 4.4); }); w.collide(-1.8, 0, 0, .1, 2.6, 4); w.collide(1.8, 0, 0, .1, 2.6, 4); w.box('concrete', 0, 0, -1.9, 3.6, 2.4, .2); P.sign(w, MISC, 0, 3.1, 1.9, .9, .9, 0, true); w.kit((k) => k.quad('paint', 0, .01, 0, 3.4, 3.6, 0, [0, 0, 1, 1], { rx: -Math.PI / 2, t: 0x030303 })); });
    P.sandbags(w, 14, -12, .6, 4); P.sandbags(w, -13, 13, -.7, 4); P.apc(w, 17, 15, 2.2); P.ammo(w, 12, -13, 0);
  },
  garage(w, ctx, { r, lit }) { // open parking structure, 3 decks linked by ramps
    const X = 26, Z = 24, H = 3.4; w.at(0, .15, 0, 0, () => {
      for (let f = 0; f < 4; f++) { const y = f * H; if (f) { const m = 'concrete'; w.box(m, 5, y - .3, 0, X * 2 - 10, .3, Z * 2, { in: f < 3 ? 1 : 0, c: 0xb8b6b0 }); w.box(m, -X + 5, y - .3, (f % 2 ? 1 : -1) * 16.5, 10, .3, 15, { in: 1, c: 0xb8b6b0 }); w.box(m, -X + 5, y - .3, (f % 2 ? -1 : 1) * 21.5, 10, .3, 5, { in: 1, c: 0xb8b6b0 }); }
        if (f < 3) { w.inside = 1; w.ramp('concrete', -X + 5, y, f % 2 ? 0 : 0, 7.6, 24, f % 2 ? H : 0, f % 2 ? 0 : H, { slab: 1, c: 0xa8a6a0 }); w.inside = 0; for (let x = -12; x <= 24; x += 12) for (const z of [-14, 0, 14]) { w.box('concrete', x, y, z, .7, H - .3, .7, { in: 1, c: 0xd8c860 }); } for (let x = -8; x < 24; x += 10) for (const z of [-8, 8]) P.ceilinglamp(w, x, y + H - .32, z, { p: lit, I: 9, R: 11 }); }
        for (const s of [-1, 1]) { if (f || s < 0) w.box('panel', 0, y, s * Z, X * 2, 1.05, .3, { c: 0xc0beb8 }); else { w.box('panel', -16, y, s * Z, 20, 1.05, .3); w.box('panel', 16, y, s * Z, 20, 1.05, .3); } w.box('panel', s * X, y, 0, .3, 1.05, Z * 2, { c: 0xc0beb8 }); }
        for (let x = -9; x < 25; x += 3.1) for (const s of [-1, 1]) if (r.chance(f === 3 ? .25 : .42)) P.car(w, x, s * 19.5, s > 0 ? Math.PI : 0, { y, wreck: r.chance(.1) });
      }
      for (const s of [-1, 1]) for (let z = -Z; z <= Z; z += 12) w.box('concrete', s * X, 0, z, .7, H * 3, .7, { c: 0xc8c6c0, noNav: 1 }); P.sign(w, MISC + 1, 0, 3.1, Z + .2, 6, .5); P.ammo(w, 20, -4, 0, { y: H * 3 }); P.ammo(w, 0, 2, 0);
    });
  },
  mall(w, ctx, { r, lit }) { // two-level atrium
    const X = 27, Z = 25, H = 5; w.at(0, .15, 0, 0, () => {
      w.box('tile', 0, 0, 0, X * 2, .12, Z * 2, { in: 1 });
      const door = (at) => ({ at, w: 4, y: 0, h: 3.4, type: 'door', c: 0x2a2e30 }), win = (at, y = .8, h = 3.2) => ({ at, w: 4.4, y, h, type: 'win', mv: 2, c: 0x2a2e30, bare: 1 });
      const side = (L, d) => { const o = []; for (let a = 6; a < L - 3; a += 6) o.push(Math.abs(a - L / 2) < 3.1 ? null : win(a)); return [...o.filter(Boolean), door(L / 2)]; };
      const wo = { co: 0xe0d8c8, ci: 0xeae6dc, trim: 0xb8b0a0 };
      w.wall('stone', 'drywall', -X, Z, X, Z, 0, H * 2 + 1, side(X * 2), wo); w.wall('stone', 'drywall', X, Z, X, -Z, 0, H * 2 + 1, side(Z * 2), wo); w.wall('stone', 'drywall', X, -Z, -X, -Z, 0, H * 2 + 1, side(X * 2), wo); w.wall('stone', 'drywall', -X, -Z, -X, Z, 0, H * 2 + 1, side(Z * 2), wo);
      w.inside = 1; for (const s of [-1, 1]) { w.box('tile', 0, H - .35, s * 18, X * 2 - .6, .35, 13.6, { c: 0xe0dcd2 }); w.box('tile', s * 20, H - .35, 0, 13.6, .35, 22.4, { c: 0xe0dcd2 }); w.kit((k) => { k.box('steel', 0, H + 1, s * 11.2, 26.4, .06, .06); k.box('steel', s * 13.2, H + 1, 0, .06, .06, 22.4); }); if (s < 0) w.glass(0, H, s * 11.2, 26.4, .98); else { w.glass(-8.2, H, s * 11.2, 10, .98); w.glass(8.2, H, s * 11.2, 10, .98); } w.glass(s * 13.2, H, 0, 22.4, .98, Math.PI / 2); }
      w.ramp('plate', 0, .12, 4.4, 2.6, 13.4, 0, H - .12, { c: 0xb8bcc0 }); w.kit((k) => { for (const s of [-1, 1]) k.box('rubber', s * 1.45, 3.4, 4.4, .12, .9, 14.3, { rx: -.35, t: 0x1c1e20 }); });
      for (const x of [-19, -6.5, 6.5, 19]) for (const z of [-11.5, 11.5]) w.box('concrete', x, 0, z, .9, H * 2 + 1, .9, { c: 0xe8e2d4 });
      for (let f = 0; f < 2; f++) { const y = f ? H : .12; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = -19.5 + i * 13; w.at(x, y, s * 18.5, s > 0 ? Math.PI : 0, () => { w.wall('drywall', null, -6.4, -5, -6.4, 2.6, 0, H - .5, [], { inn: 1, t: .26 }); P.sign(w, r.int(0, 23), 0, 3.8, 2.6, 5, .9, 0, r.chance(lit)); w.box('drywall', 0, 3.3, 2.5, 12.6, H - 3.8, .2, { c: 0x4a5058 }); for (let q = -4.6; q < 5; q += 2.1) if (r.chance(.7)) P.shelf(w, q, -4.4, 0, 1.9, 2.1); if (r.chance(.6)) P.counter(w, 2.6, -1.4, 0, 2.6); for (let q = -4; q < 1; q += 2.4) if (r.chance(.6)) P.shelf(w, q, -1.3, Math.PI / 2, 1.8, 1.5); P.ceilinglamp(w, 0, H - .5, -1, { p: lit, I: 12, R: 11 }); }); } }
      w.inside = 0; w.box('steel', 0, H * 2 + 1, 0, X * 2, .4, 27, { c: 0x6a7074, in: 1, skip: 0 }); for (const s of [-1, 1]) w.box('gravel', 0, H * 2 + 1, s * 19.2, X * 2, .4, 11.6, { in: 1 });
      w.kit((k) => { for (let i = -4; i <= 4; i++) k.box('glow:dfeeff:1.2', i * 5.5, H * 2 + .97, 0, 3.6, .02, 20, { b: 0 }); }, { in: 1 }); for (let i = -1; i <= 1; i++) w.lamp(i * 14, H * 2 - .5, 0, 0xdfeeff, 40, 20);
      for (const [x, z] of [[-9, 0], [9, 0], [-9, -7], [9, -7]]) { w.box('concrete', x, .12, z, 2.4, .6, 2.4, { c: 0xc8c0b0 }); P.plant(w, x, z, 3); P.bench(w, x, z + 2, 0); } P.ammo(w, 0, -8, 0); P.vending(w, -12, -10, 0);
    });
  },
  site(w, ctx, { r }) { // construction site: open steel frame
    w.box('mud', 0, .15, 0, 56, .1, 56); w.at(0, .25, 0, 0, () => {
      const H = 4; for (let f = 1; f < 5; f++) { if (f < 4) { w.box('concrete', 4, f * H - .25, 0, 28, .25, 30, { c: 0xb0aca4 }); w.box('concrete', -13.5, f * H - .25, f % 2 ? 11.5 : -11.5, 7, .25, 7, { c: 0xb0aca4 }); }
        if (f < 4) { w.ramp('plate', -13.5, (f - 1) * H, 0, 2.6, 16, f % 2 ? 0 : H, f % 2 ? H : 0, { slab: 1 }); } }
      for (let x = -10; x <= 18; x += 9.33) for (let z = -15; z <= 15; z += 10) w.kit((k) => { k.at(x, 0, z); k.box('rust', 0, 8, -.14, .32, 16, .05, { t: 0xb05a34 }); k.box('rust', 0, 8, .14, .32, 16, .05, { t: 0xb05a34 }); k.box('rust', 0, 8, 0, .05, 16, .28, { t: 0xb05a34 }); k.end(); w.collide(x, 0, z, .34, 16, .34, { surf: 'metal' }); });
      for (let f = 1; f < 5; f++) w.kit((k) => { for (let z = -15; z <= 15; z += 10) k.box('rust', 4, f * H - .4, z, 28.4, .3, .2, { t: 0xb05a34 }); for (let x = -10; x <= 18; x += 9.33) k.box('rust', x, f * H - .4, 0, .2, .3, 30.4, { t: 0xb05a34 }); });
      for (let f = 0; f < 4; f++) for (let k = 0; k < 5; k++) { const x = r.range(-7, 16), z = r.range(-13, 13); w.at(0, f * H, 0, 0, () => r.pick([() => P.pallet(w, x, z, r(), r.int(1, 4)), () => P.crate(w, x, z, r(), 1.1), () => P.barrel(w, x, z, { red: r.chance(.4) }), () => P.sandbags(w, x, z, r() * 3, 2.6)])()); }
      // tower crane
      w.kit((k) => { k.at(-22, 0, -20); for (const a of [-1, 1]) for (const c of [-1, 1]) k.box('paint', a * .8, 26, c * .8, .16, 52, .16, { t: 0xd8a020 }); for (let i = 0; i < 34; i++) { const y = i * 1.53, s = i % 2 ? 1 : -1; k.box('paint', 0, y + .76, .8, 2.2, .08, .08, { rz: s * .76, t: 0xd8a020, b: 0 }); k.box('paint', 0, y + .76, -.8, 2.2, .08, .08, { rz: -s * .76, t: 0xd8a020, b: 0 }); k.box('paint', .8, y + .76, 0, .08, .08, 2.2, { rx: s * .76, t: 0xd8a020, b: 0 }); } k.box('paint', 0, 52.5, 14, 1.4, .16, 46, { t: 0xd8a020 }); k.box('paint', 0, 54, 14, .16, .16, 46, { t: 0xd8a020 }); for (let i = 0; i < 23; i++) k.box('paint', 0, 53.2, -8 + i * 2, .08, 1.9, .08, { rx: (i % 2 ? 1 : -1) * .8, t: 0xd8a020, b: 0 }); k.box('concrete', 0, 51.6, -8, 2, 2, 3); k.box('paint', 1.3, 51, 1.6, 1.6, 2, 1.8, { t: 0xe8e0d0 }); k.cyl('steel', 0, 42, 30, .03, 21, { seg: 5 }); k.end(); }); w.collide(-22, 0, -20, 2, 50, 2, { surf: 'metal' });
      P.container(w, 21, 21, .1, { open: 1 }); P.container(w, -20, 18, 1.5, {}); P.generator(w, 22, -20, .2); P.zipline(w, { ...w.w(17, 13.6, 14) }, { ...w.w(-22, 3.2, 26) });
    });
    for (const s of [-1, 1]) { w.box('corrugated', 0, .15, s * 28.5, 57, 2.4, .1, { c: 0x4a7a8a, skip: 0, nc: s > 0 ? 1 : 0 }); if (s > 0) { w.collide(-16, .15, 28.5, 25, 2.4, .1); w.collide(16, .15, 28.5, 25, 2.4, .1); } } w.box('corrugated', 28.5, .15, 0, .1, 2.4, 57, { c: 0x4a7a8a });
  },
  spire(w, ctx, { r, lit }) { // the tower: walkable lobby + mezzanine, crown arena at 128 m
    const X = 24, Z = 24, H = 6; w.at(0, .15, 0, 0, () => {
      w.box('tile', 0, 0, 0, X * 2, .15, Z * 2, { in: 1, c: 0x9a948a });
      const s0 = (L) => { const o = []; for (let a = 5; a < L - 3; a += 5.4) o.push(Math.abs(a - L / 2) < 3.4 ? null : { at: a, w: 4.4, y: .5, h: 5, type: 'win', mv: 2, mh: .5, c: 0x1c2024, bare: 1 }); return [...o.filter(Boolean), { at: L / 2, w: 4.4, y: 0, h: 3.8, type: 'door', c: 0x1c2024 }]; }; const wo = { co: 0x8a9094, ci: 0xc8c2b6 };
      w.wall('stone', 'stone', -X, Z, X, Z, 0, H * 2, s0(X * 2), wo); w.wall('stone', 'stone', X, Z, X, -Z, 0, H * 2, s0(Z * 2), wo); w.wall('stone', 'stone', X, -Z, -X, -Z, 0, H * 2, s0(X * 2), wo); w.wall('stone', 'stone', -X, -Z, -X, Z, 0, H * 2, s0(Z * 2), wo);
      w.inside = 1; for (const s of [-1, 1]) { w.box('tile', s * 17.5, H - .4, 0, 12.4, .4, Z * 2 - .6, { c: 0x8a847a }); w.box('tile', 0, H - .4, s * 19, 22.6, .4, 9.4, { c: 0x8a847a }); w.glass(s * 11.3, H, 0, 28.6, 1, Math.PI / 2); if (s > 0) { w.glass(0, H, s * 14.3, 22, 1); } }
      w.ramp('tile', -6, .15, -8.6, 3, 11.4, H - .15, 0, { c: 0xa8a298 }); w.ramp('tile', 6, .15, -8.6, 3, 11.4, H - .15, 0, { c: 0xa8a298 }); w.glass(0, H, -14.3, 9, 1);
      w.box('stone', 0, 0, 0, 9, H * 2, 6.4, { c: 0x4a4844 }); w.kit((k) => { for (const s of [-1, 1]) for (const x of [-2.8, 0, 2.8]) { k.box('steel', x, 1.4, s * 3.23, 1.8, 2.5, .06, { t: 0xc8b080 }); k.box('rubber', x, 1.4, s * 3.27, .03, 2.4, .02, { t: 0x111111 }); k.box('glow:ffc870:2', x, 2.82, s * 3.25, .5, .1, .03, { b: 0 }); } k.quad('signsglow', 0, 7, 3.24, 3, 3, 0, cell(MISC + 7)); });
      for (const x of [-10, 10]) for (const z of [-14, 0, 14]) { w.box('stone', x, 0, z, 1.3, H * 2, 1.3, { c: 0xb8b0a0 }); } for (const x of [-15, 0, 15]) for (const z of [-15, 15]) { P.ceilinglamp(w, x, H * 2 - .3, z, { kind: 'high', on: lit > .1, I: 46, R: 20 }); P.ceilinglamp(w, x, H - .42, z, { p: lit, I: 9 }); }
      P.counter(w, 0, 8.5, 0, 6); for (const s of [-1, 1]) { P.sofa(w, s * 17, 10, -s * Math.PI / 2, 0x3a4a54); P.sofa(w, s * 17, 5, -s * Math.PI / 2, 0x3a4a54); P.plant(w, s * 21, 20, 2.4); P.plant(w, s * 21, -20, 2.4); } P.ammo(w, 8, 8, .4); P.sandbags(w, -8, 14, .3, 3.4); P.sandbags(w, 7, 15, -.4, 3.4); w.inside = 0;
      let y = H * 2; for (const [s, h] of [[45, 39.6], [40, 43.2], [32, 32.4]]) { const q = Math.round(s / 1.6) * 1.6; w.box('glasstower', 0, y, 0, q, h, q, { fuv: 1, seg: 12, noNav: 1, c: 0xd8e4e8 }); for (const i of [-1, 1]) for (const j of [-1, 1]) w.box('steel', i * q / 2, y, j * q / 2, 1, h + 2, 1, { nc: 1, c: 0xb0b8bc, seg: 14 }); for (let k = 0; k <= h / 21.6; k++) w.box('concrete', 0, y + k * 21.6 - .2, 0, q + .8, .5, q + .8, { nc: 1, c: 0x8a9094 }); y += h; w.box('concrete', 0, y, 0, q, .4, q, { nc: 1 }); }
      // crown arena
      const R = 19; w.box('concrete', 0, y, 0, R * 2, .9, R * 2, { c: 0xa8a8a4 }); y += .9; w.roofY = y + .15; w.at(0, y, 0, 0, () => {
        for (const [x, z, a, d] of [[0, R - .2, R * 2, .4], [0, -R + .2, R * 2, .4], [R - .2, 0, .4, R * 2], [-R + .2, 0, .4, R * 2]]) w.box('panel', x, 0, z, a, 1.1, d, { c: 0xc8c8c4 });
        w.kit((k) => { k.tor('paint', 0, .02, 11, 5, .16, { rx: Math.PI / 2, seg: 48, s1: 4, t: 0xe8c040 }); for (const s of [-1, 1]) k.box('paint', s * 1.2, .015, 11, .5, .02, 4, { t: 0xe8e4d8, b: 0 }); k.box('paint', 0, .015, 11, 2, .02, .5, { t: 0xe8e4d8, b: 0 }); for (let i = 0; i < 8; i++) k.sph('glow:ffb040:4', Math.cos(i * .785) * 5.6, .06, 11 + Math.sin(i * .785) * 5.6, .1, { seg: 8, seg2: 5 }); k.cyl('steel', 0, 16, -8, .9, 32, { r2: .12, seg: 12, t: 0xc0c4c8 }); for (let i = 0; i < 9; i++) k.tor('steel', 0, 5 + i * 3, -8, 1.8 - i * .14, .06, { rx: Math.PI / 2 }); k.sph('glow:ff2a18:8', 0, 32.2, -8, .4); });
        w.box('stone', 0, 0, -8, 5, 3.4, 5, { c: 0x6a6e70 }); for (const s of [-1, 1]) { w.box('metal', s * 12, 0, -9, 5, 2, 3.4, { c: 0xa8aca8 }); w.box('metal', s * 12, 0, 3, 3, 1.3, 5, { c: 0xa8aca8 }); P.crate(w, s * 7, 1, .3, 1.2); P.sandbags(w, s * 6, 4.5, 0, 3); } P.ammo(w, 0, -3.6, 0); P.ammo(w, 15, 15, 0); w.lamp(0, 3, 11, 0xffb060, 18, 14); w.lamp(0, 5, -4, 0xff8040, 14, 12); w.lamp(12, 4, -4, 0xffc890, 16, 14); w.lamp(-12, 4, -4, 0xffc890, 16, 14);
        w.kit((k) => { for (const s of [-1, 1]) for (const z of [-15, 0, 15]) { k.cyl('steel', s * 17.6, 1.8, z, .05, 3.6); k.box('glow:ffd8a0:3', s * 17.5, 3.6, z, .5, .2, .3); } });
      });
    });
  },
};
export function skyline(w, r, R, n, mats = TOW, skip) { for (let i = 0; i < n; i++) { if (skip && skip(i / n * 6.283)) continue; const a = i / n * 6.283 + r() * .1, d = R + r.range(0, 90), h = r.range(30, 150) * (1 - (d - R) / 260), m = r.pick(mats), cw = { glasstower: 1.6, office: 2.6, apartment: 3, stucco: 3.4 }[m[0]] || 2.6, s = Math.round(r.range(20, 34) / cw) * cw; w.at(Math.cos(a) * d, 0, Math.sin(a) * d, r.range(0, 1.5), () => { w.box(m[0], 0, 0, 0, s, h, s, { fuv: 1, nc: 1, c: m[1], seg: 40, skip: F.ny }); if (r.chance(.4)) w.box(m[0], 0, h, 0, Math.round(s * .7 / cw) * cw, h * .3, Math.round(s * .7 / cw) * cw, { fuv: 1, nc: 1, c: m[1], seg: 40, skip: F.ny }); }); } }
