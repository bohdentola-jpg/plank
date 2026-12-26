// Parametric buildings. "house" has full interiors: rooms, stairs, furniture,
// breakable windows and roof access. "block" is skyline mass with real depth
// at street level and interior-mapped glass above.
import { F } from './builder.js';
import { P } from './props.js';
import { SHOPS, MISC } from './signs.js';

const T = .3;
export function house(b, x, z, rot, o) {
  const r = b.r, { w, d, floors = 2 } = o, fh = o.fh || 3.4, mo = o.mat || 'plaster', co = o.c ?? 0xffffff, kind = o.kind || 'home', bay = 3.2;
  const inM = o.inMat || (kind === 'warehouse' ? 'concrete' : 'drywall'), trim = o.trim ?? 0xd8d0c0, fc = o.fc ?? 0x3a332c, floorM = o.floor || { home: 'planks', shop: 'tile', office: 'carpet', bar: 'planks', clinic: 'tile', ruin: 'concrete' }[kind] || 'planks';
  const lit = o.lit ?? .75, X = w / 2, Z = d / 2, stairs = floors > 1 || o.roofAccess !== false, SW = 1.5, RUN = 5;
  const wallTints = { home: [0xe9dcc4, 0xc9d3cd, 0xd8b99a, 0xb7c4cf, 0xe6d9d0], office: [0xe4e6e6, 0xd6dde0], shop: [0xeae4d6, 0xd9c7a8], bar: [0x6d4a38, 0x4f5a4e], clinic: [0xdfeae6], ruin: [0xb9ada0] }[kind] || [0xdad6cc];
  b.at(x, o.y || 0, z, rot, () => {
    const sx = -X + T, zb = -Z + T + 1.3, zf = zb + RUN; // stair strips A: sx..+1.5, B: +1.5..+3
    const nF = floors;
    for (let f = 0; f < nF; f++) {
      const y = f * fh + .15, ci = r.pick(wallTints), H = fh - (f === nF - 1 ? 0 : .22);
      // ---- slab with stair opening
      const m = f ? floorM : (kind === 'home' && r.chance(.4) ? 'tile' : floorM), ft = { carpet: r.pick([0x55606a, 0x6a5a50, 0x4d5a52]), planks: r.pick([0xb8906a, 0x9a7450, 0xc8a884]) }[m] ?? 0xffffff;
      const slab = (x0, x1, z0, z1) => { b.box(m, (x0 + x1) / 2, y - .02, (z0 + z1) / 2, x1 - x0, .02, z1 - z0, { in: 1, c: ft, nc: 1, skip: F.ny | F.px | F.nx | F.pz | F.nz }); b.box(f ? 'drywall' : null, (x0 + x1) / 2, y - (f ? .25 : .3), (z0 + z1) / 2, x1 - x0, f ? .25 : .3, z1 - z0, { in: 1, skip: F.py, c: 0xe8e6e0, surf: m === 'carpet' ? 'soft' : m === 'planks' ? 'wood' : 'tile' }); };
      if (!f || !stairs) slab(-X + T, X - T, -Z + T, Z - T);
      else { const hx = f % 2 ? sx : sx + SW; slab(-X + T, hx, -Z + T, Z - T); slab(hx + SW, X - T, -Z + T, Z - T); slab(hx, hx + SW, -Z + T, zb); slab(hx, hx + SW, zf, Z - T); rails(b, hx, y, zb, zf, f % 2, SW); }
      // ---- outer walls: bays carry windows, the ground floor gets doors
      const side = (len, s) => {
        const n = Math.max(1, Math.round((len - .4) / bay)), ops = [], bw = len / n;
        for (let i = 0; i < n; i++) {
          const at = bw * (i + .5), front = s === 0, back = s === 2; const isDoor = f === 0 && ((front && i === (o.door ?? Math.floor(n / 2))) || (back && i === 0 && n > 1) || (o.sideDoor && s === 1 && i === n - 1));
          if (isDoor) ops.push({ at, w: front && kind !== 'home' ? 2.0 : 1.5, y: 0, h: 2.35, type: 'door', leaf: front && kind !== 'home' ? undefined : r.range(1.5, 1.9), lc: r.pick([0x6b2f22, 0x2f4a42, 0x7c5a38, 0x35485a]) });
          else if (f === 0 && (kind === 'shop' || kind === 'bar') && front) ops.push({ at, w: Math.min(2.5, bw - .5), y: .45, h: 2.2, type: 'win', mv: 1, bare: 1, c: 0x22262a });
          else if (kind === 'warehouse') { if (f === nF - 1 || r.chance(.4)) ops.push({ at, w: 2, y: 1.7, h: 1, type: 'win', mv: 3, c: 0x33383a, bare: 1 }); }
          else if (kind === 'office') ops.push({ at, w: Math.min(2.5, bw - .5), y: .8, h: 1.9, type: 'win', mv: 1, c: 0x2a2e30, bare: 1 });
          else if (r.chance(kind === 'ruin' ? .8 : .88)) ops.push({ at, w: 1.35, y: .85, h: 1.55, type: 'win', mh: .62, lintel: o.lintel ?? r.chance(.5), shut: o.shut, noglass: kind === 'ruin' || o.noglass });
        }
        return ops;
      };
      const wo = { co, ci, trim, fc, inn: 0 };
      const mg = f === 0 && o.groundMat ? o.groundMat : mo, wo2 = f === 0 && o.groundC !== undefined ? { ...wo, co: o.groundC } : wo;
      const hh = f === nF - 1 ? fh : fh; const y0 = f * fh + (f ? .15 : 0), hw = f ? hh : hh + .15;
      const lift = (ops) => (f ? ops : ops.map((q) => ({ ...q, y: (q.y || 0) + .15 })));
      b.wall(mg, inM, -X, Z - T / 2, X, Z - T / 2, y0, hw, lift(side(w, 0)), wo2); b.wall(mg, inM, X - T / 2, Z - T, X - T / 2, -Z + T, y0, hw, lift(side(d - T * 2, 1)), wo2);
      b.wall(mg, inM, X, -Z + T / 2, -X, -Z + T / 2, y0, hw, lift(side(w, 2)), wo2); b.wall(mg, inM, -X + T / 2, -Z + T, -X + T / 2, Z - T, y0, hw, lift(side(d - T * 2, 3)), wo2);
      // ---- stairs up from this floor
      if (stairs && (f < nF - 1 || o.roofAccess !== false)) { const A = f % 2 === 0, cx = sx + SW / 2 + (A ? 0 : SW); b.inside = 1; b.ramp(kind === 'home' ? 'planks' : 'concrete', cx, y, (zb + zf) / 2, SW - .06, RUN, A ? fh : 0, A ? 0 : fh, { c: 0xb8a890 }); b.inside = 0; }
      // ---- partitions + furniture
      b.inside = 1; furnish(b, { f, y, X, Z, sx, zb, zf, SW, fh, H, kind, ci, inM, bay: w / Math.max(1, Math.round((w - .4) / bay)), stairs, lit, nF, o }); b.inside = 0;
      if (f && o.bands !== false) for (const [bx, bz, bw, bd] of [[0, Z + .03, w + .16, .14], [0, -Z - .03, w + .16, .14], [X + .03, 0, .14, d], [-X - .03, 0, .14, d]]) b.box('concrete', bx, f * fh - .02, bz, bw, .2, bd, { c: trim, nc: 1 });
    }
    roof(b, { X, Z, w, d, y: nF * fh + .15, sx, zb, zf, SW, stairs: stairs && o.roofAccess !== false, odd: nF % 2 === 1, trim, co, mo, kind, o });
    // ---- street dressing
    const n = Math.max(1, Math.round((w - .4) / bay)), bw = w / n, di = o.door ?? Math.floor(n / 2);
    if (kind === 'shop' || kind === 'bar') { const s = o.sign ?? r.int(0, 23); P.sign(b, s, -X + bw * (di + .5), 3.02, Z + .1, Math.min(w * .62, 5), .72, 0, o.neon ?? r.chance(.6)); if (r.chance(.7)) for (let i = 0; i < n; i++) if (i !== di) P.awning(b, -X + bw * (i + .5), 2.75, Z + .02, Math.min(2.7, bw - .3), r.pick([0x8c2d22, 0x27506a, 0x2f5a3c, 0x9a7426])); if (lit > 0) b.lamp(-X + bw * (di + .5), 2.6, Z + .9, 0xffc890, 9, 8); }
    else if (kind !== 'warehouse' && kind !== 'ruin') { b.at(-X + bw * (di + .5), 0, Z, 0, () => { b.kit((k) => { k.box('concrete', 0, 2.72, .45, 2.1, .12, .95, { t: trim, b: .02 }); k.box('concrete', 0, .07, .55, 2.2, .14, 1, { t: 0xc8c4ba }); if (lit) k.sph('glow:ffd8a0:3', 0, 2.56, .5, .09, { seg: 8, seg2: 6 }); }); if (lit) b.lamp(0, 2.4, .55, 0xffd0a0, 6, 7); b.collide(0, 0, .55, 2.2, .14, 1); }); }
    for (let f = 1; f < nF; f++) for (let i = 0; i < n; i++) if (r.chance(.22) && kind !== 'warehouse') P.ac(b, -X + bw * (i + .5), f * fh + .35, r.chance(.5) ? Z : -Z - .02, 0);
    if (nF > 1 && kind !== 'warehouse') { P.pipe(b, [[X + .1, 0, Z - .4], [X + .1, nF * fh, Z - .4]], .055, { c: 0x6a6660 }); P.pipe(b, [[-X - .1, 0, -Z + .5], [-X - .1, nF * fh, -Z + .5]], .055, { c: 0x6a6660 }); }
    if (o.balcony) for (let f = 1; f < nF; f++) for (let i = 0; i < n; i += 2) b.at(-X + bw * (i + .5), f * fh + .1, Z, 0, () => { b.kit((k) => { k.box('concrete', 0, 0, .5, 2.1, .14, 1.05, { t: trim }); for (let q = 0; q < 14; q++) k.box('steel', -1 + q * .154, .5, 1, .02, .95, .02, { t: 0x26282a, b: 0 }); for (const s of [-1, 1]) for (let q = 0; q < 6; q++) k.box('steel', s * 1.02, .5, .1 + q * .17, .02, .95, .02, { t: 0x26282a, b: 0 }); k.box('steel', 0, .98, 1, 2.08, .05, .05, { t: 0x26282a }); for (const s of [-1, 1]) k.box('steel', s * 1.02, .98, .5, .05, .05, 1, { t: 0x26282a }); }); b.collide(0, -.07, .5, 2.1, .14, 1.05); b.collide(0, .07, 1.02, 2.1, .95, .05, { surf: 'metal' }); if (r.chance(.6)) P.plant(b, .7, .8, .7); });
    if (r.chance(.5)) P.poster(b, X + .015, 1.6, r.range(-Z + 1.5, Z - 1.5), Math.PI / 2, undefined, 1.2); if (r.chance(.4)) P.graffiti(b, -X - .015, 1.7, r.range(-Z + 2, Z - 2), -Math.PI / 2);
  });
}
function rails(b, hx, y, zb, zf, odd, SW) { // around the stair opening
  const bar = (x, z, w, d) => { b.kit((k) => { const L = Math.max(w, d), n = Math.round(L / .35), ax = w > d; k.box('steel', x, y + .98, z, Math.max(w, .05), .05, Math.max(d, .05), { t: 0x2c2f31 }); for (let i = 0; i <= n; i++) k.box('steel', x + (ax ? (i / n - .5) * (w - .04) : 0), y + .48, z + (ax ? 0 : (i / n - .5) * (d - .04)), .025, .96, .025, { t: 0x2c2f31, b: 0 }); }, { in: 1 }); b.collide(x, y, z, Math.max(w, .06), 1, Math.max(d, .06), { surf: 'metal', noNav: true }); };
  bar(odd ? hx + SW : hx + SW, (zb + zf) / 2, 0, zf - zb); if (!odd) bar(hx, (zb + zf) / 2, 0, zf - zb); // long sides
  if (odd) bar(hx + SW / 2, zf, SW, 0); else bar(hx + SW / 2, zb, SW, 0);
}
function roof(b, q) {
  const { X, Z, w, d, y, sx, zb, zf, SW, trim, kind, o } = q, r = b.r, m = o.roofMat || 'gravel';
  const s = (x0, x1, z0, z1) => { b.box(m, (x0 + x1) / 2, y - .02, (z0 + z1) / 2, x1 - x0, .02, z1 - z0, { nc: 1, skip: F.ny | F.px | F.nx | F.pz | F.nz, c: 0xb8b4ae }); b.box('drywall', (x0 + x1) / 2, y - .25, (z0 + z1) / 2, x1 - x0, .25, z1 - z0, { in: 1, skip: F.py, c: 0xdedcd6 }); };
  if (q.stairs) { const hx = q.odd ? sx : sx + SW; s(-X, hx, -Z, Z); s(hx + SW, X, -Z, Z); s(hx, hx + SW, -Z, zb); s(hx, hx + SW, zf, Z); rails(b, hx, y, zb, zf, q.odd, SW);
    // stair head canopy
    b.at(hx + SW / 2, y, (zb + zf) / 2, 0, () => { b.kit((k) => { for (const i of [-1, 1]) for (const j of [-1, 1]) k.box('steel', i * (SW / 2 + .1), 1.25, j * (2.6), .08, 2.5, .08, { t: 0x3a3d40 }); k.box('corrugated', 0, 2.55, 0, SW + .5, .07, 5.7, { t: 0x8a8e90, rz: .04 }); }); b.collide(0, 2.5, 0, SW + .5, .1, 5.7, { surf: 'metal', noNav: true }); });
  } else s(-X, X, -Z, Z);
  const ph = o.parapet ?? .85; for (const [px, pz, pw, pd] of [[0, Z - .12, w, .24], [0, -Z + .12, w, .24], [X - .12, 0, .24, d - .48], [-X + .12, 0, .24, d - .48]]) { b.box(q.mo, px, y - .25, pz, pw, ph + .25, pd, { c: q.co }); b.box('concrete', px, y + ph, pz, pw + .1, .08, pd + .1, { c: trim, nc: 1 }); }
  if (o.pitched) return;
  const free = (x, z) => !(x < sx + 3.6 && z < zf + 1.4); const spots = []; for (let i = 0; i < 9; i++) { const x = r.range(-X + 1.6, X - 1.6), z = r.range(-Z + 1.6, Z - 1.6); if (free(x, z) && !spots.some((p) => Math.hypot(p[0] - x, p[1] - z) < 2.4)) spots.push([x, z]); }
  b.at(0, y, 0, 0, () => spots.forEach(([x, z], i) => {
    if (i % 4 === 0) { b.kit((k) => { k.at(x, 0, z); k.box('paint', 0, .6, 0, 1.5, 1, 1.1, { t: 0xb8b8b2, b: .03 }); k.cyl('rubber', 0, 1.115, 0, .42, .03, { t: 0x1c1c1c, seg: 20 }); for (let j = 0; j < 4; j++) k.box('steel', 0, 1.13, 0, .8, .02, .05, { ry: j * .785 }); for (let j = 0; j < 7; j++) k.box('paint', 0, .25 + j * .1, .552, 1.3, .03, .01, { t: 0x8a8a86, b: 0 }); k.end(); }); b.collide(x, 0, z, 1.5, 1.12, 1.1, { surf: 'metal' }); }
    else if (i % 4 === 1) { b.kit((k) => { k.at(x, 0, z); k.cyl('steel', 0, .5, 0, .16, 1); k.sph('steel', 0, 1.02, 0, .26, { s: [1, .7, 1] }); k.end(); }); b.collide(x, 0, z, .45, 1.1, .45, { surf: 'metal' }); }
    else if (i % 4 === 2 && kind !== 'warehouse') { b.kit((k) => { k.at(x, 0, z); for (const a of [-1, 1]) for (const c of [-1, 1]) k.box('steel', a * .6, .7, c * .6, .07, 1.4, .07, { t: 0x4a4540 }); k.cyl('planks', 0, 2.2, 0, .95, 1.7, { seg: 20, t: 0x8a7050 }); k.lathe('corrugated', 0, 3.05, 0, [[1.02, 0], [0, .55]], { ax: 'y', t: 0x7a746c }); for (const h of [1.6, 2.2, 2.8]) k.tor('steel', 0, h, 0, .96, .018, { rx: Math.PI / 2 }); k.end(); }); b.collide(x, 0, z, 1.5, 3.1, 1.5, { surf: 'wood' }); }
    else b.kit((k) => { k.at(x, 0, z); k.cyl('steel', 0, 1.6, 0, .025, 3.2, { seg: 6 }); for (let j = 0; j < 5; j++) k.cyl('steel', 0, 2.2 + j * .2, 0, .01, .9 - j * .1, { ax: 'x', seg: 5 }); k.end(); });
  }));
}
function furnish(b, q) {
  const { f, y, X, Z, sx, zb, zf, SW, H, kind, ci, inM, bay, stairs, lit, nF, o } = q, r = b.r, W2 = X - T, D2 = Z - T;
  const wallH = H - .02, put = (fn) => b.at(0, y, 0, 0, fn), on = () => r.chance(lit);
  const lamp = (x, z, k = {}) => P.ceilinglamp(b, x, H - .02, z, { on: on(), ...k });
  if (kind === 'warehouse') { if (f === 0) put(() => { for (let i = -1; i <= 1; i++) lamp(i * W2 * .6, 0, { kind: 'high' }); for (let k = 0; k < w3(X, Z); k++) { const x = r.range(-W2 + 5, W2 - 1.5), z = r.range(-D2 + 1.5, D2 - 2.5); if (r.chance(.4)) P.pallet(b, x, z, r() * .3, r.int(1, 5)); else if (r.chance(.5)) P.crate(b, x, z, r() * .5, r.range(.9, 1.4)); else P.barrel(b, x, z, { red: r.chance(.25) }); } }); else put(() => lamp(0, 0, { kind: 'high' })); return; }
  if (kind === 'ruin') { put(() => { if (r.chance(.4)) lamp(1, 0, { kind: 'bulb' }); for (let k = 0; k < 5; k++) { const x = r.range(sx + 4, W2 - 1), z = r.range(-D2 + 1, D2 - 1); b.kit((g) => { for (let i = 0; i < 9; i++) g.box('concrete', x + r.range(-.8, .8), .1, z + r.range(-.8, .8), r.range(.15, .6), r.range(.1, .3), r.range(.15, .5), { rx: r(), ry: r() * 6, rz: r(), t: 0xb0a89c }); }); } }); return; }
  // hall (with the stairs) on the left; rooms to the right of a partition
  const pu = -X + bay * Math.max(2, Math.round((X * 2) / bay / 2)), hall = stairs ? Math.max(pu, sx + SW * 2 + 1.4) : pu;
  const door = (at) => ({ at, w: 1.55, y: 0, h: 2.25, type: 'door', leaf: r.chance(.5) ? r.range(1.4, 1.75) : undefined, lc: 0xd8d0c0 });
  const keep = []; // door clearances
  const part = (x0, z0, x1, z1, doors) => { b.wall(inM, null, x0, z0, x1, z1, y, wallH, doors.map(door), { co: ci, inn: 1, t: .26, fc: 0xe0d8c8 }); const L = Math.hypot(x1 - x0, z1 - z0); for (const a of doors) keep.push([x0 + (x1 - x0) * a / L, z0 + (z1 - z0) * a / L]); };
  const ok = (x, z, rad = .9) => keep.every((k) => Math.hypot(k[0] - x, k[1] - z) > rad + .75) && !(stairs && x < sx + SW * 2 + rad && z < zf + 1.3 + rad * .4) && !(f === 0 && Math.abs(x - (-X + bay * ((o.door ?? Math.floor(Math.round((X * 2 - .4) / bay) / 2)) + .5))) < 1.3 && z > D2 - 1.9);
  const open = (kind === 'shop' || kind === 'bar') && f === 0 || (kind === 'office' && r.chance(.6)) || W2 - hall < 2.4;
  if (open) {
    put(() => {
      for (let i = 0; i < Math.max(1, Math.round(W2 / 3)); i++) for (const z of [-D2 * .5, D2 * .5]) lamp(-W2 + (i + .5) * (W2 * 2 / Math.max(1, Math.round(W2 / 3))), z, { kind: kind === 'bar' ? 'bulb' : 'panel' });
      if (kind === 'office') { for (let x = hall > W2 - 2.4 ? sx + 5 : sx + 5.2; x < W2 - 1; x += 2.6) for (let z = -D2 + 1.4; z < D2 - 1; z += 2.7) if (ok(x, z, .8)) { P.desk(b, x, z, 0, { off: !on() }); P.officechair(b, x + .1, z + .85, r.range(-.6, .6) + Math.PI * 0); b.box('fabric', x, 0, z - .62, 1.7, 1.35, .05, { c: 0x6f7c84, surf: 'soft' }); } if (r.chance(.8)) P.cabinet(b, W2 - .4, -D2 + .5, 0); P.plant(b, W2 - .5, D2 - .5, 1.3); }
      else if (kind === 'bar') { P.counter(b, W2 - 2.4, -D2 + 2.0, 0, 4); P.shelf(b, W2 - 2.4, -D2 + .35, 0, 3.4, 2); for (let i = 0; i < 4; i++) P.chair(b, W2 - 3.9 + i, -D2 + 2.95, 0); for (let i = 0; i < 4; i++) { const x = r.range(sx + 4.4, W2 - 1.4), z = r.range(0, D2 - 1.6); if (ok(x, z, 1.1)) { keep.push([x, z]); P.table(b, x, z, r(), 1, 1); P.chair(b, x - .85, z, -Math.PI / 2); P.chair(b, x + .85, z, Math.PI / 2); } } }
      else { for (let x = sx + 5.1; x < W2 - .9; x += 2.1) for (let z = -D2 + 2.6; z < D2 - 2.2; z += 2.9) if (ok(x, z, .8)) P.shelf(b, x, z, Math.PI / 2, 1.9, 1.7); P.counter(b, W2 - 1.6, D2 - 1.1, -Math.PI / 2 * 0, 2.2); for (let x = sx + 4.4; x < W2 - 1; x += 1.95) P.shelf(b, x, -D2 + .28, 0, 1.85, 2.1); if (r.chance(.5)) P.vending(b, W2 - .5, 0, -Math.PI / 2); }
    }); return;
  }
  const roomsZ = D2 * 2 > 9 ? 2 : 1, len = D2 * 2; part(hall, D2, hall, -D2, roomsZ === 2 ? [len * .22, len * .8] : [len * .3]); if (roomsZ === 2) part(hall + .13, 0, W2, 0, r.chance(.5) && W2 - hall > 3.4 ? [(W2 - hall) * .5] : []);
  put(() => {
    lamp((stairs ? sx + SW * 2 + hall : -W2 + hall) / 2, D2 * .55, { kind: kind === 'office' ? 'panel' : 'bulb' }); lamp((sx + hall) / 2 + 1.2, -D2 * .6, { kind: kind === 'office' ? 'panel' : 'bulb' });
    if (ok(hall - .6, D2 * .1, .4)) kind === 'home' ? P.shelf(b, hall - .4, D2 * .05, -Math.PI / 2, 1.5, 1.9, 'books') : P.cabinet(b, hall - .5, 0, -Math.PI / 2);
    for (let i = 0; i < roomsZ; i++) {
      const z0 = roomsZ === 2 ? (i ? .13 : -D2) : -D2, z1 = roomsZ === 2 ? (i ? D2 : -.13) : D2, cx = (hall + W2) / 2 + .1, cz = (z0 + z1) / 2, rw = W2 - hall, rd = z1 - z0, use = kind === 'office' ? r.pick(['desk', 'meet']) : kind === 'clinic' ? r.pick(['ward', 'desk']) : (f === 0 ? ['kitchen', 'living'] : ['bed', 'bed', 'study'])[(i + f) % (f ? 3 : 2)];
      lamp(cx, cz, { kind: kind === 'home' ? 'bulb' : 'panel' });
      const put2 = (fn, x, z, rad = .9) => { if (x > hall + .3 && x < W2 && z > z0 && z < z1 && ok(x, z, rad)) { fn(b, x, z); keep.push([x, z]); } };
      if (use === 'kitchen') { P.kitchen(b, cx, z0 + .33, 0, Math.min(rw - .4, 3)); put2((B, x, z) => P.fridge(B, x, z, -Math.PI / 2), W2 - .4, z1 - .7, .3); put2((B, x, z) => { P.table(B, x, z, 0, 1.3, .85); P.chair(B, x - .3, z + .75, Math.PI * 0); P.chair(B, x + .3, z - .75, Math.PI); }, cx, cz + .5, .7); }
      else if (use === 'living') { P.rug(b, cx, cz, 0, Math.min(2.6, rw - .8), 1.9); put2((B, x, z) => P.sofa(B, x, z, -Math.PI / 2, r.pick([0x5a4038, 0x3c4f5a, 0x6a6048])), W2 - .6, cz, .5); put2((B, x, z) => P.table(B, x, z, 0, .9, .6, { bare: 1 }), cx - .3, cz, .3); put2((B, x, z) => P.shelf(B, x, z, 0, 1.4, 1.9, 'books'), cx + .3, z0 + .3, .5); P.plant(b, W2 - .4, z1 - .4, 1.1); }
      else if (use === 'bed') { put2((B, x, z) => P.bed(B, x, z, 0, r.pick([0x7d8a92, 0x8a4a3a, 0x4a6a5a])), W2 - .95, z0 + 1.15, .6); put2((B, x, z) => P.cabinet(B, x, z, 0, 0x7a5a3c), W2 - 2.1, z0 + .35, .2); P.rug(b, cx, cz + .4, 0, 1.8, 1.2); put2((B, x, z) => P.desk(B, x, z, Math.PI), cx + .3, z1 - .45, .5); }
      else if (use === 'study' || use === 'desk') { put2((B, x, z) => { P.desk(B, x, z, 0); P.officechair(B, x, z + .85, r()); }, cx + .2, cz - .3, .7); put2((B, x, z) => P.shelf(B, x, z, 0, 1.6, 2, 'books'), cx, z0 + .28, .4); put2((B, x, z) => P.cabinet(B, x, z, 0), W2 - .3, z1 - .4, .1); P.poster(b, W2 - .02, 1.6, cz, -Math.PI / 2, 10, .8); }
      else if (use === 'meet') { put2((B, x, z) => { P.table(B, x, z, 0, Math.min(rw - 1.7, 2.8), 1.1); for (const s of [-1, 1]) for (const k of [-.6, .6]) P.officechair(B, x + k, z + s * .95, s > 0 ? 0 : Math.PI); }, cx, cz, .5); }
      else if (use === 'ward') { for (let k = 0; k < 2; k++) put2((B, x, z) => P.bed(B, x, z, -Math.PI / 2, 0xbfe0da), W2 - 1.1, z0 + 1 + k * 1.9, .1); }
    }
  });
}
const w3 = (X, Z) => Math.floor(X * Z / 9);

// Skyline building with a detailed street floor.
export function block(b, x, z, rot, o) {
  const r = b.r, cw = { glasstower: 1.6, office: 2.6, apartment: 3, stucco: 3.4 }[o.mat] || 2.6, ch = { glasstower: 3.6, office: 3.5, apartment: 3.2, stucco: 3.2 }[o.mat] || 3.5;
  const w = Math.round(o.w / cw) * cw, d = Math.round(o.d / cw) * cw, g = o.g ?? 4.4, X = w / 2, Z = d / 2, c = o.c ?? 0xffffff, lit = o.lit ?? .7;
  b.at(x, o.y || 0, z, rot, () => {
    b.box(o.base || 'concrete', 0, 0, 0, w, g, d, { c: o.bc ?? 0xa8a49c, noNav: 1 });
    let y = g; const tiers = o.tiers || [[1, o.h]]; let pw = w, pd = d;
    for (const [s, h0] of tiers) { const h = Math.round(h0 / ch) * ch; pw = Math.max(cw * 2, Math.round(w * s / cw) * cw); pd = Math.max(cw * 2, Math.round(d * s / cw) * cw); b.box(o.mat, 0, y, 0, pw, h, pd, { fuv: 1, c, seg: 12, noNav: 1, skip: F.py | F.ny }); b.box('gravel', 0, y + h, 0, pw, .3, pd, { nc: 1 }); 
      const nb = o.mat === 'glasstower' ? 6 : 4; for (let i = 0; i <= Math.floor(h / (ch * nb)); i++) b.box('concrete', 0, y + i * ch * nb - .15, 0, pw + .5, .3, pd + .5, { c: o.tc ?? 0x9a968e, nc: 1 });
      if (o.fins) { const n = Math.round(pw / (cw * 2)), m = Math.round(pd / (cw * 2)); for (let i = 0; i <= n; i++) for (const s2 of [-1, 1]) b.box('steel', -pw / 2 + i * pw / n, y, s2 * (pd / 2 + .15), .18, h, .34, { nc: 1, c: 0x8a9094, seg: 20 }); for (let i = 0; i <= m; i++) for (const s2 of [-1, 1]) b.box('steel', s2 * (pw / 2 + .15), y, -pd / 2 + i * pd / m, .34, h, .18, { nc: 1, c: 0x8a9094, seg: 20 }); }
      else for (const i of [-1, 1]) for (const j of [-1, 1]) b.box('concrete', i * pw / 2, y, j * pd / 2, .7, h, .7, { nc: 1, c: o.tc ?? 0x9a968e, seg: 12 });
      y += h; for (const [px, pz, a, e] of [[0, pd / 2, pw + .3, .3], [0, -pd / 2, pw + .3, .3], [pw / 2, 0, .3, pd], [-pw / 2, 0, .3, pd]]) b.box('concrete', px, y, pz, a, 1.1, e, { c: o.tc ?? 0x9a968e, nc: 1 }); }
    b.kit((k) => { for (let i = 0; i < 5; i++) k.box('paint', r.range(-pw / 3, pw / 3), y + 1.1, r.range(-pd / 3, pd / 3), r.range(1.5, 4), r.range(1.4, 3), r.range(1.5, 4), { t: 0x8f908c, b: .03 }); if (o.mast) { k.cyl('steel', 0, y + 9, 0, .22, 18, { r2: .05 }); k.sph('glow:ff2a18:6', 0, y + 18, 0, .3, { seg: 8, seg2: 6 }); for (let i = 0; i < 4; i++) k.box('steel', 0, y + 4 + i * 3, 0, 1.6 - i * .3, .06, .06); } });
    // shopfronts
    const faces = o.faces || [0]; for (const s of faces) b.at(s === 1 ? X : s === 3 ? -X : 0, 0, s === 0 ? Z : s === 2 ? -Z : 0, [0, Math.PI / 2, Math.PI, -Math.PI / 2][s], () => {
      const L = s % 2 ? d : w, n = Math.max(1, Math.round(L / 5)), u = L / n;
      for (let i = 0; i < n; i++) { const cx = -L / 2 + u * (i + .5), t = r(); b.box('concrete', cx - u / 2, 0, .12, .5, g, .24, { nc: 1, c: 0xc0bbb0 });
        if (t < .3) { b.kit((k) => { k.at(cx, 0, 0); k.box('paint', 0, 1.55, .06, u - .9, 2.9, .06, { t: r.pick([0x7a7f82, 0x5a6a62, 0x8a6a4a]) }); for (let j = 0; j < 15; j++) k.box('paint', 0, .2 + j * .19, .1, u - .95, .03, .03, { t: 0x6a6e70, b: 0 }); k.end(); }); P.graffiti(b, cx, 1.5, .13, 0, undefined, 2.2); }
        else { const dk = r.chance(.3); b.kit((k) => { k.at(cx, 0, 0); k.box('paint', 0, 1.7, .03, u - .8, 2.7, .06, { t: 0x080b0d }); k.box(dk ? 'paint' : 'glow:ffdcae:0.55', 0, 2.2, .062, u - 1.1, 1.3, .01, { t: dk ? 0x101418 : undefined, b: 0 }); for (let j = 0; j < 6; j++) k.box('paint', -u / 2 + 1 + j * (u - 1.8) / 5, .95 + r() * .5, .066, .3, r.range(.4, 1), .01, { t: 0x0c0a08, b: 0 }); for (const q of [-1, 0, 1]) k.box('steel', q * (u - .85) / 2, 1.7, .09, .07, 2.8, .08, { t: 0x3a3e40 }); k.box('steel', 0, 3.08, .09, u - .8, .08, .08, { t: 0x3a3e40 }); k.box('steel', 0, .36, .09, u - .8, .08, .08, { t: 0x3a3e40 }); k.end(); }); if (!dk && lit > .1) b.lamp(cx, 2.4, 1.2, 0xffd2a0, 7, 8); P.sign(b, r.int(0, 23), cx, 3.62, .18, Math.min(u - 1, 3.8), .62, 0, r.chance(lit)); if (r.chance(.45)) P.awning(b, cx, 3.2, .1, u - .8, r.pick([0x8c2d22, 0x27506a, 0x2f5a3c, 0x9a7426])); }
      } b.box('concrete', 0, g - .35, .16, L + .3, .35, .42, { nc: 1, c: 0xb8b2a6 });
    });
  });
}
