// The open city: a small planet of five districts. Same gravity as the stadiums, so every
// tower is climbable and the far side is just a longer ride.
import * as T from './three.js';
import { V, clamp, lerp, damp, flatten, perp, transport, rng } from './util.js';
import { World } from './world.js';
import { Athlete, R as HR } from './athlete.js';
import { WorldView, merge, roundedBox } from './worldview.js';
import { cityGlsl, surface } from './surface.js';
import { Puppets } from './puppets.js';
import { Fx } from './fx.js';
import { ChaseCam } from './camera.js';
import { audio } from './audio.js';
import { readPlayer, lastDevice, releasePointer } from './input.js';
import { glowTexture } from './gfx.js';
import { RECRUITS, recruitAthlete, objective, careerTeam, saveCareer } from './career.js';
import { makeAthlete } from './teams.js';
import { esc } from './hud.js';

export const CR = 118;
const D = (name, th, ph, rgb, hue) => { const dir = V(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)), n = perp(dir, V()), e = V().crossVectors(n, dir); return { name, dir, n, e, rgb, hue }; };
export const DISTRICTS = [
  D('The Slabs', 0, 0, ['0.62', '0.52', '0.50'], ['#a4503c', '#7d6a8c', '#b88a5a', '#5a7d8c']),
  D('Neon Row', 1.35, 0.2, ['0.42', '0.36', '0.62'], ['#3a2b64', '#4a2450', '#23465f', '#2b3364']),
  D('Rust Docks', 1.4, 2.35, ['0.55', '0.50', '0.44'], ['#c8693f', '#4f7a70', '#5f6f8f', '#b0853a']),
  D('Highgarden', 1.35, 4.35, ['0.80', '0.76', '0.66'], ['#e8dcc8', '#d9a88a', '#9fc0b8', '#cfd4e8']),
  D('Spaceport', Math.PI - 0.02, 0, ['0.60', '0.64', '0.74'], ['#d8dfea', '#8fa0c0', '#e0a860', '#5a6fa0']),
];
const LINKS = [[0, 1], [0, 2], [0, 3], [1, 2], [2, 3], [3, 1], [1, 4], [2, 4], [3, 4]];

/** Direction reached by walking x east, y north from a district centre. */
export function spot(d, x, y, out = V()) { const q = DISTRICTS[d], l = Math.hypot(x, y) || 1e-6, a = l / CR; return out.copy(q.dir).multiplyScalar(Math.cos(a)).addScaledVector(q.e, Math.sin(a) * x / l).addScaledVector(q.n, Math.sin(a) * y / l).normalize(); }

function build(career) {
  const w = new World({ reach: 26, killDist: 260, blend: 1.1 }), r = rng(2024);
  w.sphere(0, 0, 0, CR, { s: 'city', c: '#ffffff', glsl: cityGlsl(CR, DISTRICTS, LINKS) });
  const put = (d, x, y, hx, hy, hz, look, yaw = 0, extra = {}) => { const n = spot(d, x, y), q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), n); q.multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw)); return w.add({ type: 'box', pos: n.multiplyScalar(CR + hy - 1.2), half: V(hx, hy, hz), quat: q, r: 0.35, look, ...extra }); };
  const styles = [['brick', 1], ['tower', 1], ['metal', 0], ['house', 1], ['plaza', 1]], H = [[5, 9], [10, 24], [4, 9], [5, 12], [5, 14]];
  DISTRICTS.forEach((q, d) => {
    // outer blocks sit beyond the ring road; gaps line up with the avenues
    for (let i = 0; i < 15; i++) {
      const a = (i + 0.5) / 15 * Math.PI * 2 + (r() - 0.5) * 0.12, rad = 45 + r() * 9; const p = spot(d, Math.cos(a) * rad, Math.sin(a) * rad);
      let blocked = false; for (const [A, B] of LINKS) if (A === d || B === d) { const c = V().crossVectors(DISTRICTS[A].dir, DISTRICTS[B].dir).normalize(), o = DISTRICTS[A === d ? B : A].dir; if (Math.abs(p.dot(c)) * CR < 11 && p.dot(o) > q.dir.dot(o)) blocked = true; } if (blocked) continue;
      const hy = r.range(...H[d]); put(d, Math.cos(a) * rad, Math.sin(a) * rad, r.range(4, 6.8), hy, r.range(4, 6.8), { s: styles[d][0], c: r.pick(q.hue), windows: styles[d][1], neon: d === 1 }, a);
    }
  });
  const S = (...k) => put(...k);
  // landmarks
  S(0, -15, 9, 6, 4.6, 4.5, { s: 'house', c: '#5a4a9a', windows: 1 }, 0.4); // clubhouse
  S(0, 16, -12, 1.8, 1.2, 1.2, { s: 'metal', c: '#3f8f6d' }, 0.6, { breakable: true });
  S(1, -14, 0, 5, 5.5, 6, { s: 'tower', c: '#ff2f92', windows: 1, neon: 1 }); S(1, 14, 6, 4, 3, 4, { s: 'billboard', c: '#28e0ff' }); S(1, 3, -16, 5, 14, 4, { s: 'tower', c: '#2b3364', windows: 1, neon: 1 });
  S(2, -10, 10, 2.6, 2.6, 7, { s: 'metal', c: '#c8693f' }, 0.3); S(2, -10, 9, 2.4, 5, 5, { s: 'metal', c: '#2f7fa0' }, 1.2); S(2, 12, 4, 2.6, 2.6, 7, { s: 'metal', c: '#d0a03a' }, -0.4); S(2, 6, -14, 3, 9, 3, { s: 'metal', c: '#8f4a3a' });
  S(3, 0, 0, 5, 27, 5, { s: 'plaza', c: '#f0e2c8', windows: 1, neon: 1 }); S(3, 15, 10, 4, 3.4, 5, { s: 'house', c: '#d9a88a', windows: 1 }, 0.7); S(3, -16, -6, 3.5, 3, 3.5, { s: 'house', c: '#9fc0b8', windows: 1 });
  S(4, -13, -11, 4, 8, 4, { s: 'plaza', c: '#cfd8e8', windows: 1 }, 0.3); S(4, 14, -10, 6, 3.6, 5, { s: 'metal', c: '#8fa0c0' });
  // ramps and breakable crates to play with
  for (let d = 0; d < 5; d++) for (let i = 0; i < 3; i++) { const a = r() * 6.28; S(d, Math.cos(a) * 24, Math.sin(a) * 24, 0.9 + r() * 0.5, 0.9 + r() * 0.5, 0.9 + r() * 0.5, { s: 'metal', c: r.pick(['#e0803a', '#3f8f6d', '#8f7af0']) }, a, { breakable: true }); }
  return w;
}

export const POIS = [
  { id: 'lot', d: 0, x: 0, y: -6, type: 'lot', label: 'The Lot', col: '#ff7a2f', big: 1 },
  { id: 'club', d: 0, x: -10, y: 5, type: 'club', label: 'Clubhouse', col: '#8f7af0', big: 1 },
  { id: 'gate', d: 4, x: 0, y: 0, type: 'gate', label: 'League Gate', col: '#ffd84a', big: 1 },
  { id: 'shop', d: 1, x: -6.500, y: 0, type: 'shop', label: 'Second Skin gear', col: '#ff3fa4', big: 1 },
  { id: 'pass', d: 1, x: 12, y: -9, type: 'pass', label: 'Arm Bar passing booth', col: '#28e0ff', big: 1 },
  { id: 'race0', d: 2, x: 0, y: 0, type: 'race', n: 0, label: 'Dockyard Dash', col: '#c8ff3f', big: 1 },
  { id: 'race1', d: 3, x: 13, y: -13, type: 'race', n: 1, label: 'Garden Loop', col: '#c8ff3f', big: 1 },
  { id: 'race2', d: 4, x: 16, y: 12, type: 'race', n: 2, label: 'Pole to Pole', col: '#c8ff3f', big: 1 },
  { id: 's_cistern', d: 2, x: -19, y: -9, type: 'secret', stadium: 'cistern', label: 'A loose grate', col: '#58d6b0' },
  { id: 's_vault', d: 1, x: 8, y: -19, type: 'secret', stadium: 'vault', label: 'A door with no handle', col: '#ffd24a' },
  { id: 's_well', d: 3, x: 0, y: 0, type: 'secret', stadium: 'well', label: 'A humming hatch', col: '#b77bff', roof: 1 },
  { id: 'str0', d: 0, x: 20, y: 9, type: 'stranger', label: 'Curbside crew', q: 0 }, { id: 'str1', d: 2, x: 17, y: -14, type: 'stranger', label: 'Dock workers', q: 5 }, { id: 'str2', d: 3, x: -11, y: 14, type: 'stranger', label: 'Garden club', q: 10 }, { id: 'str3', d: 4, x: -18, y: 8, type: 'stranger', label: 'Off-duty pilots', q: 14 },
  { id: 'vex', d: 4, x: 7, y: -17, type: 'vex', label: 'Vex Marlow' },
  ...[['otis', 0, -20, -8], ['yuki', 1, 18, -3], ['cato', 2, 4, 19], ['ines', 3, 19, -4], ['gus', 2, 20, 6], ['noor', 3, -20, 5], ['soren', 4, -6, 19], ['sable', 1, 3, -16, 1]].map(([id, d, x, y, roof]) => ({ id: 'r_' + id, rid: id, d, x, y, roof, type: 'recruit', label: RECRUITS.find((r) => r.id === id).name })),
];
export const RACES = [
  { from: 2, to: 3, gates: 13, wig: 15, medals: [27, 33, 42], pay: [160, 90, 45] },
  { from: 3, to: 0, gates: 15, wig: 24, medals: [34, 41, 52], pay: [260, 140, 70] },
  { from: 4, to: 0, gates: 24, wig: 20, medals: [54, 64, 80], pay: [500, 260, 120], via: 1 },
];

export class CityScreen {
  constructor(app, career, at) {
    this.app = app; this.c = career; this.gfx = app.gfx; this.time = 0; this.acc = 0; this.mode = 'roam';
    const w = this.w = build(career);
    const st = { world: w, id: 'city', field: { kind: 1, cap: 0.3, width: 0, L: 1, dir: (p, t, o) => o.set(1, 0, 0) }, look: { sky: 'city', fog: 0.0011, sun: [0.55, 0.45, 0.45], planet: 1, city: (v) => this.dress(v) } };
    this.view = new WorldView(this.gfx, st, { noField: 1 });
    this.fx = new Fx(this.view.scene, w); this.fx.ball.update({ hide: true }, V(), w, 0, 0);
    this.team = careerTeam(career, 3);
    this.me = new Athlete({ ...career.hero, spdBonus: this.team.roster[0].spdBonus }, 0, 0);
    this.board = false; this.cam = new ChaseCam(64);
    // who is around
    this.npc = []; const add = (data, uni, casual, o) => { const a = new Athlete(data, 1, this.npc.length + 1); a.casual = casual; a.uni = uni; Object.assign(a, o); this.npc.push(a); return a; };
    this.pois = POIS.filter((p) => !(p.type === 'recruit' && career.roster.some((a) => a.id === p.rid)) && !(p.type === 'vex' && !(career.stage >= 2)));
    const r = rng(career.seed * 31 + 5), pal = [['#3a3f5c', '#e8505b', '#ffd45a', '#2f3b66'], ['#2f2a3a', '#5ad1c8', '#f7e6c8', '#4a4f66'], ['#443a34', '#ffb35a', '#8f4a3a', '#3a3440'], ['#26324a', '#8f7af0', '#ff9fd0', '#23304a'], ['#3a4a3f', '#c8d86a', '#3f6f5a', '#4a4438']];
    for (const p of this.pois) {
      const n = spot(p.d, p.x, p.y); p.pos = n.clone().multiplyScalar(CR + (p.roof ? 90 : 0.9)); if (p.roof) { for (let i = 0; i < 200; i++) { const s = w.sample(p.pos, w.tmp); if (s.d < 0.95) break; p.pos.addScaledVector(n, -Math.max(0.05, s.d - 0.9)); } } else w.snap(p.pos); p.up = n;
      const face = perp(n, V()); if (p.type === 'recruit') { const R = RECRUITS.find((q) => q.id === p.rid); p.who = add(recruitAthlete(R), {}, pal[r.int(0, 4)], { place0: p.pos, up0: n, f0: face }); }
      if (p.type === 'stranger') for (let i = 0; i < 3; i++) { const q = n.clone().addScaledVector(face, (i - 1) * 1.7 / CR).normalize(); const a = add(makeAthlete(r, 40), {}, pal[(i + p.q) % 5], { place0: q.clone().multiplyScalar(CR + 0.9), up0: q, f0: V().crossVectors(face, n) }); if (i === 1) p.who = a; }
      if (p.type === 'vex') p.who = add({ id: 'vex', name: 'Vex Marlow', num: 1, ability: 'sling', spd: 90, size: 0.5, skin: '#d9a077', hair: 2, hairCol: '#e8e6f0' }, {}, ['#1b1d2b', '#f4f2ea', '#d9a92e', '#1b1d2b'], { place0: p.pos, up0: n, f0: face });
    }
    for (const a of this.npc) { w.snap(a.place0); a.place(a.place0, a.up0, a.f0); }
    for (let i = 0; i < 18; i++) { const a = add(makeAthlete(r, 40), {}, pal[r.int(0, 4)], { walk: { d: i % 5, u: r() * 6.28, v: (r() < 0.5 ? -1 : 1) * (0.055 + r() * 0.03), r: 25.8 + r() * 1.2 } }); a.place(V(0, CR + 1, 0), V(0, 1, 0), V(1, 0, 0)); }
    this.pup = new Puppets(this.view.scene, this.npc.length + 1, { rim: '#ffd0b0' });
    this.pup.setCast([{ data: this.me.data, uni: this.team.uni, casual: ['#26304a', this.team.uni.a, this.team.uni.b, '#3a3f5c'], glow: this.team.uni.boot || '#5af0ff' }, ...this.npc.map((a) => ({ data: a.data, uni: { a: '#888', b: '#fff', c: '#444' }, casual: a.casual }))]);
    const start = this.pois.find((p) => p.id === at) || this.pois[1], sp = V(), dir = V(); { // stand on open ground beside the door, with room behind you for the camera
      let best = -1e9; const n = start.up, e = perp(n, V()), f = V().crossVectors(n, e), t = V(), q = w.newSample(), lx = V(1, 0, 0).applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), n)); for (let i = 0; i < 16; i++) { const k = i / 16 * 6.283, d = V().addScaledVector(e, Math.cos(k)).addScaledVector(f, Math.sin(k)); t.copy(start.pos).addScaledVector(d, start.roof ? 2.4 : 4.6); if (!start.roof) t.setLength(CR + 0.9); w.sample(t, q); let sc = q.n.dot(n) * 3 - Math.abs(q.d - 0.9) * 4; if (start.type === 'lot') sc += Math.abs(d.dot(lx)) * 2.5; for (const r of [4, 8]) { _v.copy(t).addScaledVector(d, r).addScaledVector(n, 2.4); sc += Math.min(2, w.sample(_v, q).d); } if (sc > best) { best = sc; sp.copy(t); dir.copy(d).negate(); } } w.snap(sp); }
    this.me.place(sp, sp.clone().normalize(), dir); this.cam.cut(this.me.pos, this.me.up, this.me.fwd);
    this.markers(); this.ui(); this.gfx.fx.fade = 1; audio.music('city'); audio.bed = 0; audio.crowd(0);
  }

  dress(v) {
    const sc = v.scene, r = rng(6);
    // trees between districts
    const tg = merge([[new T.CylinderGeometry(0.16, 0.26, 1.6, 6), new T.Matrix4().makeTranslation(0, 0.7, 0)]]), lg = merge([[new T.IcosahedronGeometry(1.35, 1), new T.Matrix4().makeTranslation(0, 2.5, 0)], [new T.IcosahedronGeometry(0.95, 1), new T.Matrix4().makeTranslation(0.7, 3.2, 0.3)], [new T.IcosahedronGeometry(0.8, 1), new T.Matrix4().makeTranslation(-0.6, 3.1, -0.4)]]);
    const pos = []; for (let i = 0; i < 900 && pos.length < 330; i++) { const n = V(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); let ok = true; DISTRICTS.forEach((q) => { const l = Math.acos(clamp(n.dot(q.dir), -1, 1)) * CR; if (l < 62) ok = false; }); for (const [a, b] of LINKS) { const c = V().crossVectors(DISTRICTS[a].dir, DISTRICTS[b].dir).normalize(); if (Math.abs(n.dot(c)) * CR < 7) ok = false; } if (ok) pos.push(n); }
    for (let d = 0; d < 5; d++) for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * 6.283; pos.push(spot(d, Math.cos(a) * 36.6, Math.sin(a) * 36.6)); }
    const X = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color(); for (const [g, m, tint] of [[tg, new T.MeshStandardMaterial({ color: '#7a5240', roughness: 0.9 }), 0], [lg, new T.MeshStandardMaterial({ roughness: 0.85, flatShading: true, envMapIntensity: 0.3 }), 1]]) { const im = new T.InstancedMesh(g, m, pos.length); im.castShadow = true; im.receiveShadow = true; pos.forEach((n, i) => { q.setFromUnitVectors(V(0, 1, 0), n); const s = 0.8 + (i * 37 % 10) * 0.07; X.compose(n.clone().multiplyScalar(CR - 0.1), q, V(s, s, s)); im.setMatrixAt(i, X); if (tint) im.setColorAt(i, c.set(['#4fae7a', '#ff9f8a', '#ffd06a', '#5fc0a0', '#e87aa0'][i * 7 % 5])); }); sc.add(im); }
    // street lamps
    const lm = []; for (let d = 0; d < 5; d++) for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; lm.push(spot(d, Math.cos(a) * 26.3, Math.sin(a) * 26.3)); }
    const pg = merge([[new T.CylinderGeometry(0.06, 0.1, 4.4, 6), new T.Matrix4().makeTranslation(0, 2.2, 0)]]), hg = new T.SphereGeometry(0.24, 10, 8).translate(0, 4.5, 0); for (const [g, m] of [[pg, new T.MeshStandardMaterial({ color: '#33364f' })], [hg, new T.MeshBasicMaterial({ color: new T.Color('#ffd9a0').multiplyScalar(2.6) })]]) { const im = new T.InstancedMesh(g, m, lm.length); lm.forEach((n, i) => { q.setFromUnitVectors(V(0, 1, 0), n); X.compose(n.clone().multiplyScalar(CR), q, V(1, 1, 1)); im.setMatrixAt(i, X); }); sc.add(im); }
    // hover traffic on great circles
    const n = 70, cars = [], cg = merge([[roundedBox(0.8, 0.32, 1.7, 0.25, 2)], [roundedBox(0.6, 0.26, 0.8, 0.2, 2), new T.Matrix4().makeTranslation(0, 0.42, -0.1)]]), cm = new T.InstancedMesh(cg, new T.MeshStandardMaterial({ roughness: 0.25, metalness: 0.5 }), n), gm = new T.InstancedMesh(new T.BoxGeometry(1.3, 0.12, 0.1).translate(0, 0, -1.7), new T.MeshBasicMaterial({ color: new T.Color('#ff3a2a').multiplyScalar(3) }), n); cm.frustumCulled = gm.frustumCulled = false; cm.castShadow = true;
    for (let i = 0; i < n; i++) { const L = LINKS[i % LINKS.length], a = DISTRICTS[L[0]].dir, ax = V().crossVectors(a, DISTRICTS[L[1]].dir).normalize(); cars.push({ a, ax, u: r() * 6.283, v: (i % 2 ? 1 : -1) * (0.09 + r() * 0.07), h: CR + (i % 3 === 0 ? 12 : i % 3 === 1 ? 17 : 23) + r() * 2, o: (i % 2 ? 1 : -1) * 1.6 }); cm.setColorAt(i, c.set(['#ffd45a', '#e8505b', '#5ad1c8', '#f4f2ea', '#8f7af0'][i % 5])); }
    sc.add(cm, gm); const up = V(), f = V(), s = V();
    v.anim.push((dt) => { cars.forEach((k, i) => { k.u += k.v * dt; up.copy(k.a).applyAxisAngle(k.ax, k.u); f.crossVectors(k.ax, up).multiplyScalar(Math.sign(k.v)); s.crossVectors(up, f); X.makeBasis(s, up, f); X.setPosition(up.clone().multiplyScalar(k.h).addScaledVector(k.ax, k.o)); cm.setMatrixAt(i, X); gm.setMatrixAt(i, X); }); cm.instanceMatrix.needsUpdate = gm.instanceMatrix.needsUpdate = true; });
    // rockets at the spaceport, and your home stadium growing over The Lot
    const rocket = merge([[new T.LatheGeometry([[0, 0], [2, 0.3], [2.5, 4], [2.3, 9], [1.3, 13], [0, 15.5]].map((p) => new T.Vector2(...p)), 20)], ...[0, 1, 2].map((i) => [new T.BoxGeometry(0.3, 4.5, 2.6), new T.Matrix4().makeRotationY(i * 2.094).multiply(new T.Matrix4().makeTranslation(0, 1.7, 3))])]);
    for (const [x, y, k] of [[-20, 0, '#f4f2ea'], [21, -1, '#ff7a5a']]) { const m = new T.Mesh(rocket, new T.MeshStandardMaterial({ color: k, roughness: 0.35, metalness: 0.3 })), nn = spot(4, x, y); m.position.copy(nn).multiplyScalar(CR); m.quaternion.setFromUnitVectors(V(0, 1, 0), nn); m.castShadow = true; sc.add(m); }
    const lv = this.c.home, nn = spot(0, 0, -6); { const g = new T.Group(); g.position.copy(nn).multiplyScalar(CR); g.quaternion.setFromUnitVectors(V(0, 1, 0), nn); const pitch = new T.Mesh(new T.BoxGeometry(17, 0.2, 9), surface({ s: lv > 1 ? 'turf' : 'concrete', c: lv > 1 ? '#2c8a5a' : '#8d8a86' }, v.fu)); pitch.position.y = 0.1; pitch.receiveShadow = true; g.add(pitch); for (const s of [-1, 1]) { const e = new T.Mesh(new T.BoxGeometry(2.4, 0.22, 9), new T.MeshStandardMaterial({ color: s < 0 ? '#ff7a2f' : '#1fd0c4', emissive: s < 0 ? '#ff7a2f' : '#1fd0c4', emissiveIntensity: 0.4 })); e.position.set(s * 7.4, 0.11, 0); g.add(e); } for (let t = 0; t < lv; t++) for (const s of lv > 1 ? [-1, 1] : [1]) for (let k = 0; k < 3; k++) { const b = new T.Mesh(new T.BoxGeometry(16, 0.5, 0.9), new T.MeshStandardMaterial({ color: ['#5a6fa0', '#ffb35a', '#e8505b'][t % 3] })); b.position.set(0, 0.6 + (t * 3 + k) * 0.6, s * (6 + (t * 3 + k) * 0.9)); b.castShadow = true; g.add(b); } sc.add(g); }
  }

  markers() {
    this.mk = this.pois.map((p) => {
      if (p.type === 'secret' || p.type === 'recruit' || p.type === 'stranger' || p.type === 'vex') return null; const g = new T.Group(), k = new T.Color(p.col);
      const ring = new T.Mesh(new T.RingGeometry(1.9, 2.2, 40), new T.MeshBasicMaterial({ color: k.clone().multiplyScalar(1.6), side: T.DoubleSide, transparent: true, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = -0.8; g.add(ring);
      const b = new T.Mesh(new T.CylinderGeometry(1.5, 1.9, 26, 24, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: k } }, vertexShader: 'varying float h; void main(){ h=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'varying float h; uniform vec3 c; void main(){ gl_FragColor=vec4(c*pow(1.0-h,2.2)*0.4,1.0); }' })); b.position.y = 12; g.add(b);
      g.position.copy(p.pos); g.quaternion.setFromUnitVectors(V(0, 1, 0), p.up); this.view.scene.add(g); return g;
    });
    this.gates = []; this.targets = []; this.gateGeo = new T.TorusGeometry(3, 0.22, 8, 40);
  }

  ui() {
    const h = this.app.hud; h.className = 'hud city'; h.innerHTML = `<div class="cinfo"><b></b><span></span></div><div class="obj"></div><canvas class="mini" width="300" height="300"></canvas><div class="wallet"></div><div class="prompt"></div><div class="mark"><i></i><span></span></div><div class="ctimer"></div><div class="banner"></div><div class="hint on"></div><div class="reticle"></div><div class="me cityboost"><div class="boost"><i></i></div></div>`;
    const q = (s) => h.querySelector(s); this.h = { place: q('.cinfo b'), sub: q('.cinfo span'), obj: q('.obj'), mini: q('.mini').getContext('2d'), wallet: q('.wallet'), prompt: q('.prompt'), mark: q('.mark'), marki: q('.mark i'), markt: q('.mark span'), timer: q('.ctimer'), ban: q('.banner'), hint: q('.hint'), ret: q('.reticle'), boost: q('.boost i') };
    this.h.prompt.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.wantUse = true; }); this.refresh();
  }
  refresh() { const c = this.c; this.obj = objective(c); this.h.obj.innerHTML = `<b>${esc(this.obj.text)}</b>`; this.h.wallet.innerHTML = `<b>$${c.cash.toLocaleString('en-US')}</b><span>${c.fans.toLocaleString('en-US')} fans</span>`; }
  banner(a, b = '', cls = '', t = 2) { this.h.ban.className = 'banner on ' + cls; this.h.ban.innerHTML = `<b>${esc(a)}</b>${b ? `<span>${esc(b)}</span>` : ''}`; clearTimeout(this.bt); this.bt = setTimeout(() => { this.h.ban.className = 'banner'; }, t * 1000); }

  /* ------------------------------------------------------------ frame */
  frame(dt) {
    this.time += dt; this.gfx.fx.fade = Math.max(0, this.gfx.fx.fade - dt * 1.6); this.gfx.fx.flash = Math.max(0, this.gfx.fx.flash - dt * 4);
    const a = this.me, cam = this.cam, busy = this.app.busy(); const c = busy ? { mx: 0, my: 0, yaw: 0, pit: 0, throwTo: -1 } : readPlayer('all');
    if (c.pause) { this.app.pause(this); return; }
    cam.look(c.yaw * this.app.opts.sens, c.pit * this.app.opts.sens * (this.app.opts.invert ? -1 : 1));
    if (c.board && this.mode !== 'pass') { this.board = !this.board; audio.play(this.board ? 'boost' : 'land'); this.fx.ring(a.pos, a.up, '#5af0ff', 3, 0.4); }
    const w = V().copy(cam.H).multiplyScalar(-c.my).addScaledVector(_v.crossVectors(cam.H, cam.U), c.mx); if (w.lengthSq() > 1e-4) { const l = Math.min(1, w.length()); transport(w, cam.U, a.up); flatten(w, a.up).setLength(l); }
    const I = a.inp; I.wish.copy(this.mode === 'pass' ? _v.set(0, 0, 0) : w); I.boost = !!c.boost; I.jumpHeld = !!c.jumpHeld; I.jump ||= !!c.jump && this.mode !== 'pass'; I.dive = false; I.ability ||= !!c.ability && this.mode === 'roam' && !this.near;
    this.acc = Math.min(this.acc + dt, 0.1); const em = (t, e) => this.event(t, e);
    while (this.acc >= 1 / 60) {
      this.acc -= 1 / 60; if (I.ability && a.useAbility({ emit: em })) I.ability = false; I.ability = false;
      a.step(this.w, 1 / 60, em, this.board ? { speedMul: 1.95, friction: 0.34, jump: 5, boostDrain: 0.45 } : { speedMul: 1.12, boostDrain: 0.6 }); I.jump = false;
      if (this.mode === 'race') this.stepRace(1 / 60); if (this.mode === 'pass') this.stepPass(1 / 60, null);
      for (const p of this.npc) if (p.walk) { const k = p.walk; k.u += k.v / 60 * 1.0; spot(k.d, Math.cos(k.u) * k.r, Math.sin(k.u) * k.r, p.up); p.pos.copy(p.up).multiplyScalar(CR + 0.9); spot(k.d, Math.cos(k.u + 0.02 * Math.sign(k.v)) * k.r, Math.sin(k.u + 0.02 * Math.sign(k.v)) * k.r, _x).multiplyScalar(CR + 0.9); p.fwd.copy(_x).sub(p.pos); flatten(p.fwd, p.up).normalize(); p.vel.copy(p.fwd).multiplyScalar(Math.abs(k.v) * k.r); p.s.d = 0.9; p.s.n.copy(p.up); }
    }
    if (this.mode === 'pass' && !busy && (c.dive || c.jump || c.throwTo >= 0)) this.stepPass(0, true);
    // who can we talk to
    let near = null, nd = 4.2; if (this.mode === 'roam') for (const p of this.pois) { const l = p.pos.distanceTo(a.pos); if (l < (p.big ? 3.4 : nd)) { near = p; nd = l; } } if (near !== this.near) { this.near = near; this.h.prompt.className = 'prompt' + (near ? ' on' : ''); if (near) { const k = lastDevice.kind === 'pad' ? 'X' : lastDevice.kind === 'touch' ? 'Tap' : 'E'; this.h.prompt.innerHTML = `<kbd>${k}</kbd> ${esc(near.label)}`; audio.play('tick'); } }
    if (near && (c.use || this.wantUse) && !busy) { this.wantUse = false; releasePointer(); audio.play('ok'); saveCareer(this.c); this.app.interact(this, near); } this.wantUse = false;
    if ((c.back || c.pause) && this.mode !== 'roam') this.stopActivity();

    // camera
    const o = this.board ? { dist: 7.4 + clamp(a.vel.length() / 40) * 2.5, h: 2.8, turn: 1.9, ahead: 6, fov: a.boosting ? 84 : 68 } : { dist: 6, h: 2.3, turn: 1.2, ahead: 4, fov: 62 };
    if (this.mode === 'pass') { o.dist = 4.2; o.h = 2.5; o.lookUp = 3; o.ahead = 12; o.dir = null; } else o.dir = a.vel.lengthSq() > 12 ? _y.copy(a.vel).normalize() : null; if (a.up.dot(cam.U) < 0.8) o.turn *= 0.6;
    cam.follow(a.pos, a.up, o, dt, this.w);
    // draw
    const all = [a, ...this.npc]; this.pup.update(all, dt, this.time, this.w, (q, i) => i === 0 ? { noHelmet: true, casual: true, board: this.board, aim: this.mode === 'pass', carry: false, fx: a.abT > 0 ? { ghost: [0.5, 0.2, 1, 0], titan: [0, 0.1, 0, 1], burner: [0, 0.3, 0, 0.4] }[a.ability] || null : null, cel: -1 } : { noHelmet: true, casual: true, hide: q.pos.distanceToSquared(a.pos) > 8100, cel: -1, wave: this.near?.who === q, look: q.pos.distanceToSquared(a.pos) < 60 ? _z.copy(a.pos).addScaledVector(a.up, 0.6) : null });
    if (this.board && a.vel.lengthSq() > 30) { this.fx.trail('me', _v.copy(a.pos).addScaledVector(a.up, -0.62).addScaledVector(a.fwd, -0.7), a.up, a.boosting ? '#ff9a3a' : this.team.uni.b, 0.26, 30, a.boosting ? 1.5 : 0.7); } else if (a.boosting) this.fx.trail('me', _v.copy(a.pos).addScaledVector(a.up, -0.5), a.up, this.team.uni.b, 0.2, 18, 0.6);
    const g = this.gfx.fx; g.speed += ((a.boosting ? 0.7 : 0) - g.speed) * damp(6, dt); g.vig = 0.28; g.sat = 1.04; g.chroma = 0;
    this.fx.update(dt, cam.P, this.gfx.H); this.view.update(dt, cam.P, cam.U, null); this.gateAnim(dt); this.hud(dt); this.render(dt);
  }
  render(dt) { this.gfx.render([{ scene: this.view.scene, camera: this.cam.cam, before: () => this.view.light(this.me.pos, this.me.up, this.cam.cam) }], dt, this.time); }

  event(t, e) {
    const F = this.fx, a = this.me; if (t === 'smash') { F.shatter(e.prim, e.vel); audio.play('smash', 0.8); this.cam.shake = 0.5; setTimeout(() => { e.prim.active = true; e.prim.changed = true; }, 9000); }
    else if (t === 'jump') { audio.play('jump'); F.dust(_v.copy(a.pos).addScaledVector(a.up, -0.8), a.up, 6); } else if (t === 'land' && e.v > 7) { audio.play('land'); F.dust(_v.copy(a.pos).addScaledVector(a.up, -0.8), a.up, 10); }
    else if (t === 'ability') { audio.play(e.id === 'burner' ? 'boost' : e.id); F.ring(a.pos, a.up, '#ffffff', 4, 0.5); }
  }

  hud(dt) {
    const a = this.me, H = this.h, n = _x.copy(a.pos).normalize(); H.boost.style.width = Math.round(a.boost * 100) + '%';
    if ((this.ht = (this.ht || 0) - dt) > 0) { this.guide(n); return; } this.ht = 0.08;
    let bd = -2, bi = 0; DISTRICTS.forEach((q, i) => { const d = q.dir.dot(n); if (d > bd) { bd = d; bi = i; } }); const far = Math.acos(clamp(bd, -1, 1)) * CR; H.place.textContent = far < 64 ? DISTRICTS[bi].name : 'The Greenway'; H.sub.textContent = `${Math.max(0, Math.round((a.pos.length() - CR - 0.9) * 3))} ft up`;
    const kind = lastDevice.kind; H.hint.textContent = this.mode === 'pass' ? (kind === 'pad' ? 'Right stick aims, A throws' : kind === 'touch' ? 'Drag to aim, Jump throws' : 'Mouse aims, click throws') : this.app.opts.hints ? (kind === 'pad' ? 'Y board  ·  RT boost  ·  A jump  ·  X interact' : kind === 'touch' ? '' : `B ${this.board ? 'hop off' : 'hoverboard'}  ·  Shift boost  ·  Space jump  ·  Run at walls to climb them`) : ''; H.ret.style.display = this.mode === 'pass' ? 'block' : 'none';
    // minimap: the whole planet unrolled around you
    const x = H.mini, S = 300, m = S / 2, sc = (l) => m * 0.92 * Math.pow(clamp(l / (Math.PI * CR), 0, 1), 0.62); x.clearRect(0, 0, S, S); x.fillStyle = 'rgba(24,18,58,.82)'; x.beginPath(); x.arc(m, m, m - 2, 0, 7); x.fill();
    const f = _y.copy(this.cam.H); flatten(f, n).normalize(); const rt = _z.crossVectors(f, n), at = (d, o) => { const l = Math.acos(clamp(d.dot(n), -1, 1)) * CR, X = d.dot(rt), Y = d.dot(f), k = Math.hypot(X, Y) || 1, r = sc(l); o[0] = m + X / k * r; o[1] = m - Y / k * r; return l; }, P = [0, 0];
    x.strokeStyle = 'rgba(255,243,223,.28)'; x.lineWidth = 4; for (const [A, B] of LINKS) { x.beginPath(); for (let i = 0; i <= 14; i++) { at(_q.copy(DISTRICTS[A].dir).lerp(DISTRICTS[B].dir, i / 14 + 1e-3).normalize(), P); i ? x.lineTo(...P) : x.moveTo(...P); } x.stroke(); }
    for (const q of DISTRICTS) { at(q.dir, P); x.fillStyle = 'rgba(255,243,223,.16)'; x.beginPath(); x.arc(P[0], P[1], 18, 0, 7); x.fill(); }
    for (const p of this.pois) { if (p.type === 'secret' && !this.c.secrets.includes(p.stadium)) continue; at(p.up, P); const on = p.id === this.obj.poi; x.fillStyle = p.col || (p.type === 'recruit' ? '#1fd0c4' : '#fff3df'); x.beginPath(); x.arc(P[0], P[1], on ? 9 : p.big ? 6 : 4, 0, 7); x.fill(); if (on) { x.strokeStyle = '#fff'; x.lineWidth = 3; x.stroke(); } }
    if (this.mode === 'race') { const k = this.gates[this.gi]; if (k) { at(_q.copy(k.pos).normalize(), P); x.fillStyle = '#c8ff3f'; x.beginPath(); x.arc(P[0], P[1], 9, 0, 7); x.fill(); } }
    x.fillStyle = '#fff'; x.beginPath(); x.moveTo(m, m - 12); x.lineTo(m + 8, m + 9); x.lineTo(m, m + 4); x.lineTo(m - 8, m + 9); x.fill(); this.guide(n);
  }
  guide() { // on-screen marker toward the objective, bending over the horizon
    const t = this.mode === 'race' ? this.gates[this.gi] : this.mode === 'roam' ? this.pois.find((p) => p.id === this.obj.poi) : null, H = this.h; if (!t || t === this.near) { H.mark.style.display = 'none'; return; }
    const a = this.me, l = t.pos.distanceTo(a.pos), n = _x.copy(a.pos).normalize(), arc = Math.acos(clamp(_q.copy(t.pos).normalize().dot(n), -1, 1)) * CR; _y.copy(t.pos).addScaledVector(_q, 2.4); if (arc > 60) { _z.copy(t.pos).sub(a.pos); flatten(_z, a.up); if (_z.lengthSq() < 1) _z.copy(this.cam.H); _y.copy(a.pos).addScaledVector(_z.normalize(), 40).addScaledVector(a.up, 9); }
    _y.project(this.cam.cam); const W = this.gfx.w, Hh = this.gfx.h, bk = _y.z > 1; let x = (_y.x * (bk ? -1 : 1) * 0.5 + 0.5) * W, y = (-_y.y * (bk ? -1 : 1) * 0.5 + 0.5) * Hh; if (bk) y = Hh * 0.8; x = clamp(x, 50, W - 50); y = clamp(y, 110, Hh - 150); H.mark.style.display = ''; H.mark.style.transform = `translate(${x}px,${y}px)`; H.markt.textContent = Math.round(Math.max(l, arc)) + ' yd';
  }

  /* -------------------------------------------------------- activities */
  startRace(n) {
    const R = RACES[n], A = DISTRICTS[R.from].dir, B = DISTRICTS[R.to].dir, r = rng(n * 77 + 3); this.race = { n, R, t: -3 }; this.mode = 'race'; this.gi = 0; this.board = true; this.clearGates();
    const pts = R.via !== undefined ? [A, DISTRICTS[R.via].dir, B] : [A, B], legs = pts.length - 1;
    for (let i = 1; i <= R.gates; i++) {
      const u = i / R.gates * legs, k = Math.min(legs - 1, u | 0), f = u - k, a = pts[k], b = pts[k + 1], ang = a.angleTo(b), d = a.clone().multiplyScalar(Math.sin((1 - f) * ang)).addScaledVector(b, Math.sin(f * ang)).normalize(), c = V().crossVectors(a, b).normalize();
      d.addScaledVector(c, Math.sin(i * 1.7) * R.wig / CR * (i === R.gates ? 0 : 1)).normalize(); const p = d.clone().multiplyScalar(CR + 70); for (let q = 0; q < 120; q++) { const s = this.w.sample(p, this.w.tmp); if (s.d < 3.2) break; p.addScaledVector(d, -Math.max(0.1, s.d - 3)); } p.addScaledVector(d, i % 4 === 3 ? 3.2 : 0); this.gates.push({ pos: p, up: d.clone() });
    }
    this.gates.forEach((g, i) => { const nx = this.gates[i + 1]?.pos || g.pos.clone().multiplyScalar(2).sub(this.gates[i - 1].pos); g.m = new T.Mesh(this.gateGeo, new T.MeshBasicMaterial({ color: '#c8ff3f', transparent: true })); g.m.position.copy(g.pos); g.m.up.copy(g.up); g.m.lookAt(nx); this.view.scene.add(g.m); });
    const g0 = this.gates[0], p = DISTRICTS[R.from].dir.clone(), st = p.clone().addScaledVector(V().copy(g0.up).sub(p), 0.12).normalize().multiplyScalar(CR + 0.9); this.w.snap(st); this.me.place(st, st.clone().normalize(), V().copy(g0.pos).sub(st)); this.cam.cut(st, this.me.up, this.me.fwd); this.banner(POIS.find((q) => q.n === n && q.type === 'race').label, `Gold ${R.medals[0]}s   Silver ${R.medals[1]}s   Bronze ${R.medals[2]}s`, 'gold', 2.6);
  }
  stepRace(dt) {
    const K = this.race; const pt = K.t; K.t += dt; if (K.t < 0) { this.me.vel.set(0, 0, 0); if (Math.ceil(-K.t) !== Math.ceil(-pt)) audio.play('tick'); this.h.timer.className = 'ctimer on'; this.h.timer.textContent = Math.ceil(-K.t); return; } if (pt < 0) audio.play('first');
    this.h.timer.textContent = `${K.t.toFixed(1)}s   ${this.gi}/${this.gates.length}`; const g = this.gates[this.gi]; if (g.pos.distanceTo(this.me.pos) < 4.1) { audio.play('ring', this.gi); this.fx.ring(g.pos, this.me.fwd, '#c8ff3f', 6, 0.5); this.fx.burst(g.pos, 24, ['#c8ff3f', '#fff'], 9, 0.3, 0.5); this.me.boost = Math.min(1, this.me.boost + 0.4); g.m.visible = false; if (++this.gi >= this.gates.length) this.finishRace(); }
    else if (K.t > K.R.medals[2] * 2.2) { this.banner('Out of time', '', 'red'); this.stopActivity(); }
  }
  finishRace() {
    const K = this.race, id = 'race' + K.n, t = K.t, k = K.R.medals.findIndex((q) => t <= q), old = this.c.medals[id], names = ['Gold', 'Silver', 'Bronze']; let pay = k >= 0 ? K.R.pay[k] : 15; if (old && old.k <= (k < 0 ? 3 : k)) pay = Math.round(pay * 0.3);
    this.c.medals[id] = { t: Math.min(t, old?.t ?? 999), k: Math.min(k < 0 ? 3 : k, old?.k ?? 3) }; this.c.cash += pay; const fans = (k < 0 ? 0 : 3 - k) * 14 * (1 + this.c.league); this.c.fans += fans; saveCareer(this.c); audio.play('td'); this.fx.confetti(this.me.pos, this.me.up, ['#c8ff3f', '#fff', '#ffd84a']); this.banner(k >= 0 ? `${names[k]}, ${t.toFixed(1)}s` : `${t.toFixed(1)}s`, `$${pay}${fans ? ` and ${fans} new fans` : ''}`, 'gold huge', 3.4); this.stopActivity();
  }
  startPass() {
    this.mode = 'pass'; this.board = false; this.ps = { t: 45, score: 0, streak: 0, balls: [], cd: 0 }; this.clearGates(); const p = this.pois.find((q) => q.id === 'pass'); const c = p.pos.clone(); this.me.place(c, p.up, DISTRICTS[1].e); this.cam.cut(c, p.up, DISTRICTS[1].e); this.banner('Arm Bar', 'Hit as many as you can in 45 seconds', 'gold'); for (let i = 0; i < 4; i++) this.addTarget();
  }
  addTarget() {
    const a = this.me, f = V().copy(DISTRICTS[1].e), s = V().crossVectors(a.up, f), dist = 14 + Math.random() * 30, p = V(), eye = a.pos.clone().addScaledVector(a.up, 2.5), ray = V(); for (let k = 0; k < 14; k++) { // somewhere you can see from the booth
      const an = (Math.random() - 0.5) * 1.3, hi = 3 + Math.random() * 10; p.copy(a.pos).addScaledVector(f, Math.cos(an) * dist).addScaledVector(s, Math.sin(an) * dist).addScaledVector(a.up, hi); let ok = true; for (let t = 0.1; t <= 1.05 && ok; t += 0.06) ok = this.w.sample(ray.copy(eye).lerp(p, t), this.w.tmp).d > 1.4; if (ok) break; }
    const d = this.w.sample(p, this.w.tmp); if (d.d < 2.5) p.addScaledVector(d.n, 2.5 - d.d);
    const m = new T.Mesh(new T.TorusGeometry(1.35, 0.24, 8, 28), new T.MeshBasicMaterial({ color: new T.Color(dist > 32 ? '#ffd84a' : '#28e0ff').multiplyScalar(1.6) })); m.position.copy(p); m.lookAt(a.pos); this.view.scene.add(m); this.targets.push({ pos: p, m, pts: dist > 32 ? 3 : dist > 22 ? 2 : 1, ph: Math.random() * 6, base: p.clone(), s, amp: Math.random() * 4 });
  }
  stepPass(dt, fire) {
    const K = this.ps; if (fire) { if (K.cd > 0) return; K.cd = 0.32; const dir = V(); this.cam.cam.getWorldDirection(dir); const p = this.me.pos.clone().addScaledVector(this.me.up, 0.9), v = dir.multiplyScalar(44).addScaledVector(this.me.up, 3.4); const m = new T.Mesh(new T.SphereGeometry(0.28, 10, 8), new T.MeshBasicMaterial({ color: new T.Color('#ffb03a').multiplyScalar(2.6) })); this.view.scene.add(m); K.balls.push({ p, v, m, l: 2.6, id: 'pb' + (K.n = (K.n || 0) + 1) % 8 }); this.me.throwT = 0; this.me.fwd.copy(v); flatten(this.me.fwd, this.me.up).normalize(); audio.play('throw'); return; }
    K.t -= dt; K.cd -= dt; this.h.timer.className = 'ctimer on'; this.h.timer.textContent = `${Math.max(0, K.t).toFixed(0)}s   ${K.score} pts`; const sm = this.w.tmp;
    for (const t of this.targets) { t.ph += dt; t.pos.copy(t.base).addScaledVector(t.s, Math.sin(t.ph) * t.amp); t.m.position.copy(t.pos); }
    for (const b of K.balls) { b.l -= dt; this.w.sample(b.p, sm); b.v.addScaledVector(sm.up, -15 * dt); b.p.addScaledVector(b.v, dt); b.m.position.copy(b.p); this.fx.trail(b.id, b.p, this.me.up, '#ffb03a', 0.2, 14, 1); if (sm.d < 0.2) b.l = 0; for (const t of this.targets) if (!t.hit && t.pos.distanceTo(b.p) < 1.9) { t.hit = 1; b.l = 0; K.streak++; const g = t.pts * (K.streak >= 3 ? 2 : 1); K.score += g; audio.play('ring', K.streak); this.fx.burst(t.pos, 26, ['#28e0ff', '#fff'], 10, 0.3, 0.5); if (K.streak === 3) this.banner('Double points', '3 in a row', '', 1); } if (b.l <= 0) { if (!this.targets.some((t) => t.hit === 1)) K.streak = 0; this.view.scene.remove(b.m); } }
    K.balls = K.balls.filter((b) => b.l > 0); for (const t of this.targets.filter((q) => q.hit)) { this.view.scene.remove(t.m); this.targets.splice(this.targets.indexOf(t), 1); this.addTarget(); }
    if (K.t <= 0) { const best = this.c.pass, pay = K.score * 5; this.c.pass = Math.max(best, K.score); this.c.cash += pay; this.c.fans += K.score * (1 + this.c.league); if (K.score > best && K.score >= 20 && this.c.hero) { const h = this.c.roster.find((q) => q.id === 'hero'); h.arm = Math.min(99, h.arm + 2); } saveCareer(this.c); audio.play('first'); this.banner(`${K.score} points`, K.score > best ? `New best, and $${pay}` : `$${pay}. Best is ${best}`, 'gold huge', 3); this.stopActivity(); }
  }
  gateAnim(dt) { for (const g of this.mk) if (g) g.visible = this.mode === 'roam'; this.gates.forEach((g, i) => { const on = i === this.gi; g.m.material.color.set(on ? '#c8ff3f' : '#fff3df').multiplyScalar(on ? 2.2 : 0.75); g.m.material.opacity = on ? 1 : 0.55; g.m.visible = i >= this.gi && i < this.gi + 4; g.m.scale.setScalar(on ? 1.05 + Math.sin(this.time * 6) * 0.05 : 0.9); }); }
  clearGates() { for (const g of this.gates) this.view.scene.remove(g.m); this.gates = []; for (const t of this.targets) this.view.scene.remove(t.m); this.targets = []; }
  stopActivity() { this.ps?.balls.forEach((b) => this.view.scene.remove(b.m)); this.mode = 'roam'; this.clearGates(); this.h.timer.className = 'ctimer'; this.refresh(); this.near = null; }
  destroy() { clearTimeout(this.bt); this.app.hud.innerHTML = ''; this.view.dispose(); this.gfx.fx.speed = 0; }
}
const _v = V(), _x = V(), _y = V(), _z = V(), _q = V();
