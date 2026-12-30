// The living part: people walking about, chores, crops, beasts, weather,
// and working out what the action button should do right now.
import * as THREE from 'three';
import { R, RNG, clamp, lerp, dist, angDiff, bus, TAU, an, cap } from './util.js';
import * as st from './state.js';
import { S, item, crop, count, give, take, seasonOf, dayOf, skill, learn, member } from './state.js';
import { ITEMS, CROPS } from './items.js';
import { NPCS, PETNAMES } from './people.js';
import { Sheet, SHEET_REP, FW, FH } from './sprites.js';
import { bendMat, Batch, shared } from './gfx.js';
import { spr, registerArt, forget, drawProduce, drawSeed, drawCrop } from './atlas.js';
import { PLOTS, TOWN, W, H, riverD, roadD, B_BUILT, B_SMALL } from './world.js';
import * as BL from './buildings.js';
import { drawMade } from './goods.js';

export const G = { actors: new Map(), houses: {}, town: {}, props: [], enter: [], lamps: [], speed: 1, cine: 0, ui: null, sfx: () => {}, floats: [], sources: [] };
const RP = 1 / 19;
const planeGeo = new THREE.PlaneGeometry(FW * RP, FH * RP); planeGeo.translate(0, (FH * RP) / 2 - 1 * RP, 0);
{ const n = planeGeo.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); }
const sheets = new Map();
export function sheetFor(look) { const k = JSON.stringify(look); let s = sheets.get(k); if (!s) { s = new Sheet(look); s.tex.repeat.copy(SHEET_REP); sheets.set(k, s); } return s; }

// ---------- somebody ----------
export class Actor {
  constructor(id, look, x, z, o = {}) {
    this.id = id; this.look = look; this.x = x; this.z = z; this.h = 0; this.o = o; this.kind = o.kind || 'npc'; this.anim = R.next() * 9; this.blinkT = R.range(1, 5); this.speed = 2.5;
    this.sheet = sheetFor(look); this.tex = this.sheet.tex.clone(); this.tex.source = this.sheet.tex.source; this.tex.needsUpdate = true; this.ver = 0;
    const upright = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;').replace('#include <opaque_fragment>', 'vec3 lit = outgoingLight / max(diffuseColor.rgb, vec3(0.02)); float pk = max(lit.r, max(lit.g, lit.b)); lit = mix(lit, vec3(dot(lit, vec3(0.35, 0.5, 0.15))), clamp((pk - 0.9) * 0.6, 0.0, 0.7)); outgoingLight = diffuseColor.rgb * lit * min(1.0, 1.16 / max(pk, 0.001));\n#include <opaque_fragment>'); };
    this.mesh = new THREE.Mesh(planeGeo, bendMat(new THREE.MeshLambertMaterial({ map: this.tex, alphaTest: 0.5, side: THREE.DoubleSide }), upright, 'actor')); this.mesh.castShadow = true; this.mesh.frustumCulled = false;
    this.ghost = new THREE.Mesh(planeGeo, bendMat(new THREE.MeshBasicMaterial({ map: this.tex, color: '#3a2c50', alphaTest: 0.5, side: THREE.DoubleSide, transparent: true, opacity: 0.45, depthFunc: THREE.GreaterDepth, depthWrite: false, fog: false }), null, 'ghost')); this.ghost.visible = false; this.ghost.renderOrder = 5; this.ghost.frustumCulled = false;
    G.stage.scene.add(this.mesh, this.ghost); this.y = G.world.groundY(x, z);
  }
  get m() { return this.kind === 'family' ? member(this.id) : null; }
  relook(look) { this.look = look; this.sheet = sheetFor(look); this.tex.source = this.sheet.tex.source; this.tex.needsUpdate = true; }
  face(x, z) { if (Math.abs(x - this.x) + Math.abs(z - this.z) > 0.05) this.h = Math.atan2(x - this.x, z - this.z); }
  stop() { this.path = null; this.then = null; this.moving = false; }
  idle() { return !this.path && !this.work && !this.moving; }
  go(x, z, then = null, reach = 0) {
    this.work = null; const p = G.world.path(this.x, this.z, x, z, reach); this.then = then; this.goal = [x, z];
    if (!p) { this.path = null; if (dist(this.x, this.z, x, z) < Math.max(1.2, reach)) { then?.(true); return true; } this.then = null; return false; }
    if (!p.length) { this.path = null; this.then = null; then?.(true); return true; } this.path = p; return true;
  }
  doing(pose, dur, fn, { tool = null, hits = 0, onHit = null, sfx = null, loop = false } = {}) { this.path = null; this.work = { pose, dur, fn, tool, t: 0, hits, onHit, hit: 0, sfx, loop }; }
  update(dt, real) {
    const w = this.work; this.moving = false;
    if (w) {
      w.t += dt * (this.m ? 1 + skill(this.m, 'build') * 0.02 + (this.m.trait === 'quick' ? 0.15 : 0) - (this.m.energy < 20 && this.m.trait !== 'stubborn' ? 0.3 : 0) : 1);
      if (w.hits) { const k = Math.floor((w.t / w.dur) * w.hits - 0.35); while (w.hit <= k && w.hit < w.hits) { w.hit++; w.onHit?.(w.hit); if (w.sfx) G.sfx(w.sfx, this.x, this.z); } }
      if (w.t >= w.dur) { this.work = null; w.fn?.(); }
    } else if (this.path) {
      const sp = this.speed * (this.m?.trait === 'quick' ? 1.18 : 1) * (this.run ? 1.5 : 1); let left = sp * dt;
      while (left > 0 && this.path) { const [tx, tz] = this.path[0], d = dist(this.x, this.z, tx, tz); if (d > 0.01) this.h = Math.atan2(tx - this.x, tz - this.z); if (d <= left) { this.x = tx; this.z = tz; left -= d; this.path.shift(); if (!this.path.length) { const t = this.then; this.path = null; this.then = null; t?.(true); } } else { this.x += ((tx - this.x) / d) * left; this.z += ((tz - this.z) / d) * left; left = 0; } }
      this.moving = true; this.gait = sp;
    } else if (this.drive) { this.moving = true; this.gait = this.drive; this.drive = 0; }
    this.anim += dt * (this.moving ? this.gait * 1.75 : 1); this.blinkT -= real; if (this.blinkT < -0.13) this.blinkT = R.range(1.6, 5.5);
    if (this.moving) { const st_ = Math.floor(this.anim) % 2; if (st_ !== this.lastStep) { this.lastStep = st_; if (this.id === S?.active) G.sfx('step', this.x, this.z); } }
    const gy = G.world.groundY(this.x, this.z) + (this.lift || 0); this.y = lerp(this.y, gy, Math.min(1, real * 14));
  }
  draw() {
    const yaw = G.rig.v.yaw, rel = angDiff(yaw, this.h), a = Math.abs(rel); const dir = a < 0.86 ? 'down' : a > 2.28 ? 'up' : 'side', flip = dir === 'side' && rel < 0;
    let t = 'idle', f = Math.floor(this.anim * 1.4) % 2, tool = null; const w = this.work;
    if (w) { t = w.pose; tool = w.tool; const u = w.t / w.dur; if (t === 'swing') { const c = (u * w.hits) % 1; f = c < 0.45 ? 0 : c < 0.6 ? 1 : 2; } else if (t === 'dance') f = Math.floor(this.anim * 3) % 4; else if (t === 'sit' || t === 'fish' || t === 'pour') f = 0; else f = Math.floor(this.anim * 3.2) % 2; } else if (this.moving) { t = 'walk'; f = Math.floor(this.anim) % 4; } else if (this.pose) { t = this.pose; f = t === 'dance' ? Math.floor(this.anim * 3.4 + (this.beat || 0)) % 4 : Math.floor(this.anim * 3) % 2; if (t === 'sit') f = 0; }
    const [u, v] = this.sheet.frame(dir, t, f, tool, this.blinkT < 0 && t !== 'walk'); this.tex.offset.set(u, v); if (this.ver !== this.sheet.tex.version) { this.ver = this.sheet.tex.version; this.tex.needsUpdate = true; }
    const m = this.mesh, sy = shared.uStretch.value; m.visible = !this.hidden; m.position.set(this.x, this.y, this.z); m.rotation.y = yaw; m.scale.set(flip ? -1 : 1, sy, 1);
    const g = this.ghost, show = this.id === S?.active && !this.hidden && !G.cine; g.visible = show; if (show) { const c = G.stage.cam.position; V.set(c.x - this.x, c.y - this.y - 1, c.z - this.z).normalize().multiplyScalar(1.7); g.position.set(this.x + V.x, this.y + V.y, this.z + V.z); g.rotation.y = yaw; g.scale.copy(m.scale); }
  }
  remove() { G.stage.scene.remove(this.mesh, this.ghost); this.mesh.material.dispose(); this.ghost.material.dispose(); G.actors.delete(this.id); }
}
const V = new THREE.Vector3();
export const actor = (id) => G.actors.get(id);
export const active = () => G.actors.get(S.active);
export function addActor(id, look, x, z, o) { G.actors.get(id)?.remove(); const a = new Actor(id, look, x, z, o); G.actors.set(id, a); return a; }
export function clearActors() { for (const a of [...G.actors.values()]) a.remove(); }
export const plot = () => PLOTS.find((p) => p.id === S.plot);
export const inPlot = (x, z, p = plot(), m = 0) => p && x > p.rect[0] + m && x < p.rect[2] - m && z > p.rect[1] + m && z < p.rect[3] - m;

// ---------- particles, beasts & crops all live in batches ----------
const parts = [];
export function puff(n, x, y, z, { vx = 0, vy = 0, vz = 0, g = 0, life = 1, s = RP, grow = 0, glow = 0, sway = 0 } = {}) { if (parts.length < 520) parts.push({ n, x, y, z, vx, vy, vz, g, life, max: life, s, grow, glow, sway }); }
export function burst(n, x, y, z, c = 6, sp = 2, o = {}) { for (let i = 0; i < c; i++) { const a = R.range(0, TAU); puff(typeof n === 'function' ? n(i) : n, x, y, z, { vx: Math.cos(a) * sp * R.range(0.3, 1), vy: R.range(1.2, 3), vz: Math.sin(a) * sp * R.range(0.3, 1), g: -8, life: R.range(0.4, 0.8), ...o }); } }
export const emote = (a, n, secs = 1.6) => { a.bubble = { n: 'fx:' + n, t: secs, max: secs }; };
export function float(text, a, icon = null) { G.floats.push({ text, icon, x: a.x, y: (a.y || 0) + 2.4, z: a.z, t: 0 }); }

export function initBatches() {
  G.dyn = new Batch(1100, { shadow: true }); G.field = new Batch(1600, { shadow: true }); G.stage.scene.add(G.dyn.mesh, G.field.mesh);
  const hl = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), bendMat(new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), null, 'hl')); hl.visible = false; hl.renderOrder = 2; G.hl = hl; G.stage.scene.add(hl);
  bus.on('madeReset', () => { forget('made:'); }); bus.on('made', (m) => registerArt('made:' + m.id, () => drawMade(m))); bus.on('hybrid', hybridArt);
}
const hybridArt = (h) => { registerArt('item:' + h.id, () => drawProduce(h)); registerArt('seed:' + h.id, () => drawSeed(h)); for (let i = 0; i < 5; i++) registerArt(`crop:${h.id}:${i}`, () => drawCrop(h, i)); };
export function registerGoods() { Object.values(S.hybrids).forEach(hybridArt); for (const m of Object.values(S.made)) registerArt('made:' + m.id, () => drawMade(m)); }

// ---------- things lying about ----------
let thingN = 1;
const SOLID = { stump: 1, rock: 1, bush: 1, berrybush: 1, log: 1 };
export function addThing(t, x, z, o = {}) { const k = { id: thingN++, t, x, z, v: R.int(0, 2), ...o }; S.things.push(k); if (SOLID[t]) solid(k, true); G.dirty = true; return k; }
export function dropThing(k) { const i = S.things.indexOf(k); if (i >= 0) S.things.splice(i, 1); if (SOLID[k.t]) solid(k, false); G.dirty = true; }
const solid = (k, on) => { const x = Math.floor(k.x * 2 - 0.5) / 2, z = Math.floor(k.z * 2 - 0.5) / 2; G.world.mark(x, z, x + 1, z + 1, B_SMALL, on); };
export function loadThings() { thingN = Math.max(1, ...S.things.map((t) => t.id + 1)); for (const k of S.things) if (SOLID[k.t]) solid(k, true); for (const t of Object.values(S.tiles)) G.world.setTile(t.x, t.z, t.w ? 2 : 1); for (const [i, d] of Object.entries(S.cutTrees)) { const t = G.world.trees[i]; if (t) { t.down = 1; t.back = d; G.world.placeTree(t); } } }
export function litterPlot(p, n, rng = new RNG(S.seed + p.id)) {
  const [x0, z0, x1, z1] = p.rect, out = []; const free = (x, z) => G.world.free(x - 0.5, z - 0.5, x + 0.5, z + 0.5) && roadD(x, z) > 1.6 && !S.things.some((k) => dist(k.x, k.z, x, z) < 1.1);
  for (let i = 0, g = 0; i < n && g < n * 12; g++) { const x = Math.floor(rng.range(x0 + 2, x1 - 2)) + 0.5, z = Math.floor(rng.range(z0 + 2, z1 - 2)) + 0.5; if (!free(x, z)) continue; const near = dist(x, z, p.house[0], p.house[1]) < 11, roll = rng.next(); out.push(addThing(near && roll < 0.35 ? 'board' : roll < 0.55 ? 'weed' : roll < 0.72 ? 'branch' : roll < 0.86 ? 'rock' : roll < 0.94 ? 'stump' : 'bush', x, z)); i++; }
  return out;
}
export function spawnWild(n) {
  const s = seasonOf(S.day), wild = Object.values(ITEMS).filter((i) => i.tag === 'wild' && i.seasons.includes(s)), flora = Object.values(ITEMS).filter((i) => i.museum === 'flora' && i.seasons.includes(s)), rng = R; let g = 0;
  for (let i = 0; i < n && g < n * 20; g++) {
    const near = rng.chance(0.45), p = plot(); const x = near && p ? rng.range(p.rect[0] - 14, p.rect[2] + 14) : rng.range(8, W - 8), z = near && p ? rng.range(p.rect[1] - 12, p.rect[3] + 12) : rng.range(6, H - 8); if (x < 7 || z < 5 || x > W - 7 || z > H - 6 || !G.world.free(x - 0.5, z - 0.5, x + 0.5, z + 0.5) || roadD(x, z) < 1.8 || G.world.tile(x | 0, z | 0) || S.things.some((k) => dist(k.x, k.z, x, z) < 1.4)) continue;
    const roll = rng.next(), cur = S.family.some((m) => m.trait === 'curious'); if (roll < 0.34 && wild.length) { const w = rng.pick(wild); if (w.kind === 'fruit') addThing('berrybush', x, z, { item: w.id, v: { huckleberry: 0, chokecherry: 1, rosehip: 2 }[w.id] ?? 0 }); else addThing('pick', x, z, { item: w.id }); } else if (roll < 0.56 && flora.length) addThing('pick', x, z, { item: rng.pick(flora.flatMap((f) => Array([6, 3, 2, 1][f.rare]).fill(f.id))) }); else if (roll < (cur ? 0.74 : 0.68)) addThing('crack', x, z); else if (roll < 0.86) addThing('branch', x, z); else addThing('rock', x, z); i++;
  }
}

// ---------- crops ----------
export const tkey = (x, z) => x + ',' + z;
export const ripe = (t) => t.c && t.g >= (crop(t.c)?.days || 4);
const stage = (t) => (ripe(t) ? 4 : t.g <= 0 ? 0 : 1 + Math.min(2, Math.floor((t.g / crop(t.c).days) * 3)));
export function rebuildField() {
  const F = G.field; F.clear(); G.dirty = false; const gy = (x, z) => G.world.groundY(x, z);
  for (const t of Object.values(S.tiles)) if (t.c && crop(t.c)) { const s = stage(t); F.add(`crop:${t.c}:${s}`, t.x + 0.5, gy(t.x + 0.5, t.z + 0.5) - 0.02, t.z + 0.62, { s: 1 / 15.5, sway: s > 1 ? 0.05 : 0, flip: (t.x * 7 + t.z) % 2 === 0 }); if (s < 4 && s > 1 && ['grain', 'root', 'leaf', 'berry', 'herb'].includes(crop(t.c).arche)) F.add(`crop:${t.c}:${s}`, t.x + 0.42, gy(t.x + 0.5, t.z + 0.5) - 0.02, t.z + 0.3, { s: 1 / 17, sway: 0.05 }); }
  for (const c of G.nbCrops || []) F.add(`crop:${c.c}:${c.s}`, c.x + 0.5, gy(c.x, c.z), c.z + 0.6, { s: 1 / 15.5, sway: 0.05 });
  const N = { weed: 1, board: 0, stump: 0, branch: 0, rock: 1, bush: 1, berrybush: 1 };
  for (const k of S.things) { const y = gy(k.x, k.z) - 0.03; if (k.t === 'pick') F.add('item:' + k.item, k.x, y, k.z, { s: 1 / 20, sway: 0.03 }); else if (k.t === 'crack') F.add('flora:sparkle', k.x, y + 0.02, k.z, { s: 1 / 16 }); else if (k.t in N) F.add(`flora:${k.t}${N[k.t] ? ':' + k.v : ''}`, k.x, y, k.z, { s: 1 / 16, sway: k.t === 'weed' ? 0.08 : 0, flip: k.id % 2 === 0 }); }
  F.commit();
}
const wide = (x, z, h) => { if (!S.town.built.smithy) return [[x, z]]; const sx = Math.abs(Math.sin(h)) > 0.7 ? 0 : 1; return [[x, z], [x + sx, z + 1 - sx], [x - sx, z - 1 + sx]]; };
export function canTill(x, z) { return inPlot(x + 0.5, z + 0.5, plot() || G.practice, plot() ? 0.5 : 0) && !S.tiles[tkey(x, z)] && G.world.free(x + 0.05, z + 0.05, x + 0.95, z + 0.95) && !S.things.some((k) => Math.floor(k.x) === x && Math.floor(k.z) === z) && Math.abs(G.world.groundY(x + 0.5, z + 0.5)) < 0.7; }
export function till(x, z) { S.tiles[tkey(x, z)] = { x, z, w: wet() ? 1 : 0, c: null, g: 0 }; G.world.setTile(x, z, wet() ? 2 : 1); burst('fx:dust', x + 0.5, G.world.groundY(x, z) + 0.2, z + 0.5, 4, 1); }
export const wet = () => ['rain', 'storm'].includes(S.weather);
export function plant(t, c, m) { if (!take('seed_' + c)) return false; t.c = c; t.g = 0; t.by = m?.id; G.dirty = true; bus.emit('planted', c); return true; }
export function water(t) { if (!t.w) { t.w = 1; G.world.setTile(t.x, t.z, 2); burst('fx:drop', t.x + 0.5, G.world.groundY(t.x, t.z) + 0.6, t.z + 0.5, 4, 0.8); bus.emit('watered', t); } }
export function harvest(t, m, a) {
  const c = crop(t.c); let n = c.yield || 1; if (m) { if (R.chance(0.12 + skill(m, 'farm') * 0.05 + (m.trait === 'greenthumb' ? 0.25 : 0))) n++; learn(m, 'farm', 1.2); } if (S.plot === 'cottonwood' && R.chance(0.3)) n++;
  give(t.c, n); S.stats.harvested += n; float('+' + n, a || { x: t.x + 0.5, z: t.z + 0.5, y: 0 }, st.iconName(t.c)); burst('fx:leaf:0', t.x + 0.5, 0.4, t.z + 0.5, 3, 1);
  const mates = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a_, b]) => S.tiles[tkey(t.x + a_, t.z + b)]).filter((q) => q && q.c && q.c !== t.c && q.g >= crop(q.c).days * 0.5);
  if (mates.length && R.chance(0.16) && !(c.hybrid && crop(mates[0].c).hybrid)) { const { h, isNew } = st.crossbreed(t.c, R.pick(mates).c); give('seed_' + h.id, 2, true); if (!isNew) float('+2', { x: t.x, y: 1, z: t.z }, 'seed:' + h.id); }
  if (c.regrow) t.g = c.days - c.regrow; else { t.c = null; t.g = 0; } G.dirty = true; bus.emit('harvested', { c: c.id, n });
}
export function growNight(rained) {
  const notes = [], s = seasonOf(S.day); let frost = 0, pecked = 0; const guard = S.done.fences || S.props.some((p) => p.t === 'scarecrow');
  for (const t of Object.values(S.tiles)) { const c = t.c && crop(t.c); if (c) { if (t.w || rained) t.g += 1; if (!c.seasons.includes(s)) { if (ripe(t)) give(t.c, c.yield || 1, true); else give('hay', 1, true); t.c = null; t.g = 0; frost++; } else if (!guard && t.g > 1 && !ripe(t) && R.chance(0.02)) { t.g -= 1; pecked++; } } t.w = wet() ? 1 : 0; G.world.setTile(t.x, t.z, t.w ? 2 : 1); }
  if (frost) notes.push({ k: 'frost', t: `The season turned. What was ripe is in the stores, and the rest made ${frost > 6 ? 'a fair rick of' : 'a little'} hay.` }); if (pecked) notes.push({ k: 'peck', t: 'Rabbits have been at the seedlings. A scarecrow would discourage them.' });
  for (const t of G.world.trees) if (t.down && S.day >= t.back) { t.down = 0; t.grow = 0.35; t.hp = 5; delete S.cutTrees[G.world.trees.indexOf(t)]; const st_ = S.things.find((k) => k.t === 'stump' && dist(k.x, k.z, t.x, t.z) < 0.6); if (st_) dropThing(st_); G.world.placeTree(t); } else if (t.grow && t.grow < 1) { t.grow = Math.min(1, t.grow + 0.22); G.world.placeTree(t); }
  S.things = S.things.filter((k) => { const old = k.t === 'pick' && !ITEMS[k.item]?.seasons?.includes(s) || k.t === 'berrybush' && !ITEMS[k.item]?.seasons?.includes(s); if (old && SOLID[k.t]) solid(k, false); return !old; }); const loose = S.things.filter((k) => ['pick', 'crack', 'berrybush'].includes(k.t)).length; if (loose < 34) spawnWild(Math.min(9, 34 - loose)); G.dirty = true; return notes;
}

// ---------- trees, stones, digging ----------
export function chop(a, t) {
  const m = a.m, pow = 1 + (m ? skill(m, 'forage') * 0.25 : 0) + (S.town.built.smithy ? 1.2 : 0); a.face(t.x, t.z);
  a.doing('swing', 0.62, () => { t.hp -= pow; tire(m, 1.1); if (t.hp > 0) { if (!a.stopWork) chop(a, t); a.stopWork = 0; return; } const n = Math.round((t.type === 'pine' ? 6 : 5) * t.s * (S.plot === 'pine' ? 1.3 : 1) + (m ? skill(m, 'forage') * 0.6 : 0)); t.down = 1; t.back = S.day + (S.plot === 'pine' ? 9 : 14); S.cutTrees[G.world.trees.indexOf(t)] = t.back; G.world.markTree(t, false); G.world.placeTree(t); burst((i) => 'fx:leaf:' + (seasonOf(S.day) === 2 ? i % 4 : 3), t.x, 3, t.z, 14, 3, { g: -3, life: 1.2 }); addThing('stump', t.x, t.z); give('wood', n); float('+' + n, a, 'item:wood'); S.stats.chopped++; G.sfx('fall', t.x, t.z); if (m) learn(m, 'forage', 2); bus.emit('chopped', t); }, { tool: 'axe', hits: 1, sfx: 'chop', onHit: () => { burst('fx:chip:0', t.x, 1, t.z, 4, 1.6); t.shake = 0.35; } });
}
export function tire(m, n) { if (m) m.energy = clamp(m.energy - n * (m.trait === 'tireless' ? 0.45 : 0.8), 0, 100); }
export function dig(rar = 0) { const pool = Object.values(ITEMS).filter((i) => ['fossil', 'mineral', 'relic'].includes(i.museum)); return R.pick(pool.flatMap((i) => Array(Math.max(0, [8, 4, 2, 1][i.rare] + (i.rare ? rar : 0) + (S.museum[i.id] || count(i.id) ? 0 : 3))).fill(i))); }
export function pickThing(a, k) {
  const m = a.m; a.face(k.x, k.z); const got = (id, n) => { give(id, n); float('+' + n, a, st.iconName(id)); };
  const go = { weed: ['swing', 0.5, 'hoe', 'rustle', () => { if (R.chance(0.35)) got('hay', 1); if (R.chance(0.1)) got('mint', 1); }], board: ['reach', 0.55, null, 'wood', () => got('wood', 2)], branch: ['reach', 0.4, null, 'wood', () => got('wood', 2)], bush: ['swing', 0.6, 'axe', 'rustle', () => got('wood', 1)], pick: ['reach', 0.4, null, 'pluck', () => { got(k.item, 1); if (m) learn(m, 'forage', 1); }], berrybush: ['reach', 0.6, null, 'pluck', () => { got(k.item, R.int(2, 3)); if (m) learn(m, 'forage', 1); }], crack: ['swing', 0.7, 'hoe', 'dig', () => { const f = dig(m?.trait === 'curious' ? 2 : 0); got(f.id, 1); bus.emit('found', f); if (m) learn(m, 'forage', 2); }] }[k.t];
  if (go) { a.doing(go[0], go[1], () => { if (!S.things.includes(k)) return; dropThing(k); tire(m, 0.7); if (k.t !== 'pick') burst(k.t === 'weed' || k.t === 'bush' ? 'fx:leaf:3' : 'fx:dust', k.x, 0.3, k.z, 5, 1.4); go[4](); bus.emit('cleared', k); }, { tool: go[2], hits: 1, sfx: go[3] }); return; }
  k.hp ??= k.t === 'rock' ? 3 : 4; // rock or stump
  a.doing('swing', 0.6, () => { k.hp -= 1 + (S.town.built.smithy ? 1 : 0); tire(m, 1); if (k.hp > 0) { if (!a.stopWork) pickThing(a, k); a.stopWork = 0; return; } if (!S.things.includes(k)) return; dropThing(k); if (k.t === 'rock') { got('stone', R.int(3, 4)); if (R.chance(0.14)) { const f = R.pick(Object.values(ITEMS).filter((i) => i.museum === 'mineral').flatMap((i) => Array([6, 3, 1, 0][i.rare]).fill(i))); got(f.id, 1); bus.emit('found', f); } } else got('wood', 3); bus.emit('cleared', k); }, { tool: k.t === 'rock' ? 'pick' : 'axe', hits: 1, sfx: k.t === 'rock' ? 'stone' : 'chop', onHit: () => burst(k.t === 'rock' ? 'fx:chip:1' : 'fx:chip:0', k.x, 0.5, k.z, 4, 1.4) });
}

export function clearTrees(x0, z0, x1, z1) { G.world.trees.forEach((t, i) => { if (!t.down && t.x > x0 - 0.6 && t.x < x1 + 0.6 && t.z > z0 - 0.6 && t.z < z1 + 0.6) { t.down = 1; t.back = 1e9; S.cutTrees[i] = 1e9; G.world.markTree(t, false); G.world.placeTree(t); } }); for (const k of S.things.filter((k) => k.x > x0 && k.x < x1 && k.z > z0 && k.z < z1)) dropThing(k); }

// ---------- fishing ----------
export function rollFish(m) { const pool = Object.values(ITEMS).filter((i) => i.museum === 'fish'), luck = (S.weather === 'rain' ? 1 : 0) + (S.plot === 'willow' ? 1 : 0) + (S.min < 510 || S.min > 1050 ? 1 : 0) + (m ? skill(m, 'forage') * 0.4 : 0); return R.pick(pool.flatMap((i) => Array(Math.max(0, Math.round([12, 5 + luck * 1.5, 2 + luck, 0.4 + luck * 0.4][i.rare]))).fill(i))); }
export function waterNear(a, ahead = true) { for (const r of [1, 1.8, 2.6]) for (const o of ahead ? [0, 0.5, -0.5] : [0, 1, 2, 3, 4, 5]) { const h = a.h + o, x = a.x + Math.sin(h) * r, z = a.z + Math.cos(h) * r; if (riverD(x, z) < 4.6 && G.world.groundY(x, z) < 0.1) return [x + Math.sin(h) * 0.9, z + Math.cos(h) * 0.9]; } return null; }
export function castLine(a, w, auto = false) {
  a.face(w[0], w[1]); a.doing('fish', 999, null, { tool: 'rod' }); const f = { a, x: w[0], z: w[1], t: 0, bite: auto ? R.range(6, 12) : R.range(1.8, 5.5), state: 'wait', auto, win: 0.95 + (a.m ? skill(a.m, 'forage') * 0.12 : 0) }; a.fish = f; (G.lines ||= []).push(f); G.sfx('plop', w[0], w[1]); return f;
}
export function reel(a) { const f = a.fish; if (!f) return; if (f.state === 'bite') { const x = rollFish(a.m); give(x.id, 1); float(x.name, a, 'item:' + x.id); S.stats.fish++; if (a.m) learn(a.m, 'forage', 2.5); tire(a.m, 1); burst('fx:drop', f.x, 0, f.z, 8, 1.5); G.sfx('splash', f.x, f.z); if (!f.auto) bus.emit('caught', x); } else if (!f.auto) G.ui?.toast('Nothing on the hook. Wait for the bob.', 'ui:fishrod'); endFish(a); }
export function endFish(a) { const f = a.fish; if (!f) return; a.fish = null; a.work = null; G.lines = G.lines.filter((q) => q !== f); }
function updateLines(dt) { for (const f of [...(G.lines || [])]) { f.t += dt; if (f.state === 'wait' && f.t > f.bite) { f.state = 'bite'; f.t = 0; G.sfx('plop', f.x, f.z); if (!f.auto) { emote(f.a, 'bang', 1); G.rumble?.(0.5, 200); } } else if (f.state === 'bite') { if (f.auto && f.t > 0.5) reel(f.a); else if (f.t > f.win) { f.state = 'wait'; f.t = 0; f.bite = R.range(1.5, 5); } } } }

// ---------- beasts ----------
const BEAST = { hen: { s: 1 / 20, sp: 0.8, every: 1, give: 'egg', verb: 'Gather an egg from' }, whitehen: {}, cow: { s: 1 / 17, sp: 0.5, every: 1, give: 'milk', verb: 'Milk' }, sheep: { s: 1 / 18, sp: 0.5, every: 4, give: 'wool', verb: 'Shear' }, horse: { s: 1 / 17, sp: 0.8 }, dog: { s: 1 / 20, sp: 4 }, cat: { s: 1 / 21, sp: 1.4 } };
export function addAnimal(t, name) { const used = S.animals.map((a) => a.name), a = { id: 'a' + Date.now().toString(36) + R.int(0, 999), t, name: name || PETNAMES[t].find((n) => !used.includes(n)) || R.pick(PETNAMES[t]), love: 10, last: S.day, pet: 0 }; S.animals.push(a); spawnBeasts(); return a; }
export function spawnBeasts() {
  const p = plot(), old = new Map((G.beasts || []).map((b) => [b.ref.id, b])), coop = S.props.find((q) => q.t === 'coop'), out = []; const mk = (ref, cx, cz, r) => { const b = old.get(ref.id); if (b) { Object.assign(b, { cx, cz, r }); return b; } let x = cx, z = cz; for (let i = 0; i < 20; i++) { x = cx + R.range(-r, r); z = cz + R.range(-r, r); if (!G.world.blockedAt(x, z)) break; } return { ref, x, z, cx, cz, r, h: 1, t: R.range(0, 3), f: 0, tx: x, tz: z }; };
  if (p) for (const a of S.animals) out.push(a.t === 'hen' && coop ? mk(a, coop.x, coop.z + 3, 4) : mk(a, p.barn[0] + (a.t === 'horse' ? 5 : 0), p.barn[1] + 7, a.t === 'horse' ? 3 : 5.5));
  if (S.pet) { const a = active() || { x: 0, z: 0 }; out.push(mk({ id: 'dog', t: 'dog', name: 'Banjo', love: 50 }, a.x, a.z + 1, 3)); } if (S.barn.fixed && p) out.push(mk({ id: 'cat', t: 'cat', name: 'Marmalade', love: 30 }, p.barn[0] - 5, p.barn[1] + 4, 4)); G.beasts = out;
}
export const produce = (a) => { const B = BEAST[a.t]; return B?.give && S.day - a.last >= B.every; };
export function tend(ac, b) { const a = b.ref, B = BEAST[a.t], m = ac.m; ac.face(b.x, b.z); b.t = 1.5; b.tx = b.x; b.tz = b.z; ac.doing(produce(a) && a.t !== 'hen' ? 'stir' : 'reach', produce(a) ? 1 : 0.7, () => { if (produce(a)) { a.last = S.day; const n = a.love > 60 && R.chance(0.4) ? 2 : 1; give(B.give, n); float('+' + n, ac, 'item:' + B.give); if (m) learn(m, 'farm', 0.8); } if (a.pet !== S.day) { a.pet = S.day; a.love = Math.min(100, (a.love || 0) + (m?.trait === 'animals' ? 7 : 4)); if (m) m.mood = clamp(m.mood + 2, 0, 100); } b.heart = 1.4; G.sfx(a.t, b.x, b.z); }); }
function updateBeasts(dt) {
  const act = active();
  for (const b of G.beasts || []) {
    const B = BEAST[b.ref.t]; b.t -= dt; b.heart = Math.max(0, (b.heart || 0) - dt); if (b.ref.t === 'dog' && act) { const d = dist(b.x, b.z, act.x, act.z); if (d > 30 && !G.cine) { b.x = act.x - 1; b.z = act.z + 1; } if (d > 3.4) { b.tx = act.x + Math.sin(S.min * 0.2) * 1.4; b.tz = act.z + Math.cos(S.min * 0.2) * 1.4; b.t = 1; } }
    const dx = b.tx - b.x, dz = b.tz - b.z, d = Math.hypot(dx, dz), sp = (b.ref.t === 'dog' ? clamp(d * 1.5, 1.2, 7.5) : B.sp) * dt; if (d > 0.12) { const nx = b.x + (dx / d) * Math.min(sp, d), nz = b.z + (dz / d) * Math.min(sp, d); if (b.ref.t === 'dog' && d > 3 || !G.world.blockedAt(nx, nz)) { b.x = nx; b.z = nz; } else { b.tx = b.x; b.tz = b.z; } b.h = dx * Math.cos(G.rig.v.yaw) - dz * Math.sin(G.rig.v.yaw) > 0 ? 1 : -1; b.f += dt * (b.ref.t === 'dog' ? 9 : 5); b.move = 1; } else { b.move = 0; if (b.t <= 0) { b.t = R.range(1.5, 6); if (R.chance(0.5)) { b.tx = b.cx + R.range(-b.r, b.r); b.tz = b.cz + R.range(-b.r, b.r); } b.graze = R.chance(0.6); if (R.chance(0.04)) G.sfx(b.ref.t, b.x, b.z); } }
  }
}

// ---------- butterflies, larks, rabbits ----------
function updateWildlife(dt) {
  const a = active(); if (!a) return; const s = seasonOf(S.day), L = (G.flies ||= []), day = S.min > 420 && S.min < 1140 && s < 3 && !wet(); const nf = S.props.filter((p) => p.t === 'flowerbed').length;
  if (day && L.length < 5 + (S.plot === 'lark' ? 2 : 0) + nf && R.chance(dt * 0.5)) { const pool = Object.values(ITEMS).filter((i) => i.museum === 'butterfly' && i.seasons.includes(s)); const an_ = R.range(0, TAU), d = R.range(7, 18), x = a.x + Math.cos(an_) * d, z = a.z + Math.sin(an_) * d; if (riverD(x, z) > 5 && x > 4 && z > 3 && x < W - 4 && z < H - 4) L.push({ id: R.pick(pool.flatMap((i) => Array([10, 5, 2, 1][i.rare]).fill(i.id))), x, z, y: 1, p: R.range(0, 9), h: R.range(0, TAU), rest: 0 }); }
  for (const b of L) { b.p += dt; const near = dist(b.x, b.z, a.x, a.z); if (near < 1.8 && a.moving && (a.gait || 0) > 5) { b.h = Math.atan2(b.x - a.x, b.z - a.z); b.rest = 0; } if (b.rest > 0) { b.rest -= dt; b.y = lerp(b.y, 0.5, dt * 3); } else { b.h += Math.sin(b.p * 2.3) * dt * 3; b.x += Math.sin(b.h) * dt * 1.1; b.z += Math.cos(b.h) * dt * 1.1; b.y = 0.95 + Math.sin(b.p * 3) * 0.3; if (R.chance(dt * 0.22)) b.rest = R.range(2, 5); } b.gone = near > 30 || !day || b.gone; } G.flies = L.filter((b) => !b.gone);
  const B = (G.larks ||= []); if (S.min > 360 && S.min < 1170 && B.length < 4 && R.chance(dt * 0.3)) { const an_ = R.range(0, TAU), d = R.range(9, 17), x = a.x + Math.cos(an_) * d, z = a.z + Math.sin(an_) * d; if (!G.world.blockedAt(x, z) && !(x > TOWN.rect[0] && z < TOWN.rect[3])) B.push({ t: s === 3 || R.chance(0.3) ? 'rabbit' : 'lark', x, z, y: 0, h: 1, t0: R.range(0, 4), fly: 0 }); }
  for (const b of B) { b.t0 -= dt; const d = dist(b.x, b.z, a.x, a.z); if (d < 3.6 && !b.fly) { b.fly = 0.01; b.vx = (b.x - a.x) / d * 4.5; b.vz = (b.z - a.z) / d * 4.5; if (b.t === 'lark') G.sfx('flutter', b.x, b.z); } if (b.fly) { b.fly += dt; b.x += b.vx * dt; b.z += b.vz * dt; if (b.t === 'lark') b.y += dt * 4; b.h = b.vx > 0 ? 1 : -1; } else if (b.t0 < 0) { b.t0 = R.range(0.6, 4); if (R.chance(0.4)) { b.h = R.chance(0.5) ? 1 : -1; b.x += b.h * 0.3; } b.sing = b.t === 'lark' && R.chance(0.3) ? 1.6 : 0; if (b.sing && d < 20) G.sfx('lark', b.x, b.z); } b.sing = Math.max(0, (b.sing || 0) - dt); } G.larks = B.filter((b) => b.fly < 3 && dist(b.x, b.z, a.x, a.z) < 32);
}
export const catchFly = (a, b) => { a.face(b.x, b.z); a.doing('reach', 0.35, () => { if (dist(a.x, a.z, b.x, b.z) < 2 && R.chance(b.rest > 0 ? 1 : 0.6)) { b.gone = true; give(b.id, 1); float(ITEMS[b.id].name, a, 'item:' + b.id); G.sfx('pluck', a.x, a.z); bus.emit('found', ITEMS[b.id]); if (a.m) learn(a.m, 'forage', 1); } else { b.rest = 0; b.h = Math.atan2(b.x - a.x, b.z - a.z); } }); };

// ---------- weather & air ----------
function updateAir(dt) {
  const f = G.rig.v, w = S?.weather || 'sun', s = S ? seasonOf(S.day) : G.season | 0, hr = (S?.min ?? 600) / 60, r = clamp(f.dist * 0.75, 12, 30), P = (n) => Math.random() < n * dt; const at = () => [f.x + R.range(-r * 1.3, r * 1.3), f.z + R.range(-r, r * 0.8)];
  if (G.inside && !G.cine) { /* no rain indoors */ } else {
    if (w === 'rain' || w === 'storm') for (let i = 0; i < (w === 'storm' ? 170 : 100) * dt; i++) { const [x, z] = at(); puff('fx:rain', x, R.range(7, 12), z, { vy: -19, vx: w === 'storm' ? -4 : -1.5, life: 0.62 }); if (i % 3 === 0) puff('fx:splash', x, G.world.groundY(x, z) + 0.05, z, { life: 0.16 }); }
    if (w === 'snow') for (let i = 0; i < 34 * dt; i++) { const [x, z] = at(); puff('fx:snow', x, R.range(6, 11), z, { vy: -1.7, vx: R.range(-0.7, 0.3), life: 5, sway: 1 }); }
    if (s === 2 && P(w === 'wind' ? 9 : 3)) { const [x, z] = at(); puff('fx:leaf:' + R.int(0, 3), x, R.range(3, 6), z, { vy: -0.9, vx: w === 'wind' ? -3 : -0.9, life: 4.5, sway: 1.6 }); }
    if (s === 1 && (hr > 20 || hr < 4.5) && P(5)) { const [x, z] = at(); puff('fx:glow', x, R.range(0.4, 2), z, { vy: 0.12, life: 3, glow: 1, sway: 1.4, blink: 1 }); } if (s < 2 && hr > 8 && hr < 18 && w === 'sun' && P(3)) { const [x, z] = at(); puff('fx:snow', x, R.range(0.6, 3), z, { vx: -0.35, vy: 0.05, life: 4, s: 1 / 40, sway: 1.2 }); }
  }
  if (w === 'storm' && P(0.09)) { G.flash = 0.35; setTimeout(() => G.sfx('thunder'), R.range(300, 1500)); } G.flash = Math.max(0, (G.flash || 0) - dt);
  for (const c of G.smoke || []) if (P(1.7) && Math.abs(c.x - f.x) < 60 && (!c.on || c.on())) puff('fx:smoke:' + R.int(0, 2), c.x, c.y, c.z, { vy: 0.85, vx: -0.35, life: 3.4, s: 1 / 17, grow: 0.5 });
  for (const p of parts) { p.life -= dt; p.vy += p.g * dt; p.x += (p.vx + (p.sway ? Math.sin(p.life * 3 + p.z) * p.sway * 0.5 : 0)) * dt; p.y += p.vy * dt; p.z += p.vz * dt; } for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); }
}
export function drawDyn() {
  const D = G.dyn; D.clear(); const gy = (x, z) => G.world.groundY(x, z);
  for (const b of G.beasts || []) { const B = BEAST[b.ref.t], fr = b.move ? Math.floor(b.f) % 4 : b.graze && Math.floor(b.t * 0.6) % 2 ? 2 : 0; b.y = gy(b.x, b.z); D.add(`pet:${b.ref.t === 'hen' && b.ref.id.charCodeAt(b.ref.id.length - 1) % 2 ? 'whitehen' : b.ref.t}:${fr}`, b.x, b.y - 0.03, b.z, { s: B.s, flip: b.h < 0 }); if (b.heart > 0) D.add('fx:heart', b.x, b.y + 1.5 + (1.4 - b.heart) * 0.5, b.z, { s: 1 / 16, glow: 0.6 }); }
  for (const b of G.extras || []) D.add(b.n, b.x, b.y, b.z, b.o);
  for (const b of G.flies || []) D.add('item:' + b.id, b.x, b.y + gy(b.x, b.z), b.z, { s: 1 / 34, sx: b.rest > 0 ? 0.55 : 0.35 + Math.abs(Math.sin(b.p * 13)) * 0.75, glow: 0.15 }); for (const b of G.larks || []) D.add(`pet:${b.t}:${b.sing > 0 || b.fly && Math.floor(b.fly * 9) % 2 ? 1 : 0}`, b.x, gy(b.x, b.z) + b.y - 0.03, b.z, { s: 1 / 21, flip: b.h < 0 });
  for (const f of G.lines || []) D.add('fx:bobber', f.x, -0.62 + Math.sin(f.t * 3) * 0.05 - (f.state === 'bite' ? 0.18 + Math.sin(f.t * 30) * 0.06 : 0), f.z, { s: 1 / 16 });
  for (const a of G.actors.values()) if (a.bubble && !a.hidden) { const b = a.bubble; D.add(b.n, a.x, a.y + 2.35 + Math.sin(Math.min(1, (b.max - b.t) * 5) * 1.57) * 0.25, a.z, { s: 1 / 17, glow: 0.8 }); }
  if (G.marker) { const m = G.marker; D.add('fx:marker', m.x, gy(m.x, m.z) + (m.h || 2.6) + Math.sin(shared.uTime.value * 4) * 0.16, m.z, { s: 1 / 13, glow: 0.75 }); }
  for (const p of parts) { const u = p.life / p.max; if (p.blink && Math.sin(p.life * 5) < 0) continue; D.add(p.n, p.x, p.y, p.z, { s: p.s * (1 + p.grow * (1 - u)) * (p.grow && u < 0.25 ? u * 4 : 1), glow: p.glow }); }
  D.commit();
}

// ---------- buildings on the map ----------
function setBlocks(o, on) { for (const [a, b, c, d] of o.blocks || []) G.world.mark(o.x + a, o.z + b, o.x + c, o.z + d, B_BUILT, on); }
export function place(key, g, x, z, { blocks = [], ry = 0, enter = null, type = key, y = null, clear = null } = {}) {
  unplace(key); g.position.set(x, y ?? Math.max(-0.02, G.world.groundY(x, z)), z); g.rotation.y = ry; G.stage.scene.add(g); const o = { key, g, x, z, blocks, type, enter, lift: 0 }; setBlocks(o, true); if (clear) G.world.clearGrass(x + clear[0], z + clear[1], x + clear[2], z + clear[3]); G.houses[key] = o; return o;
}
export function unplace(key) { const o = G.houses[key]; if (!o) return; setBlocks(o, false); BL.dispose(o.g); delete G.houses[key]; }
export function buildHome() { const p = plot(); if (!p) return; const [x, z] = p.house, s = S.house; const o = place('home', BL.makeHouse(s, 'home', S.family.length), x, z, { blocks: BL.houseBlocks(s), enter: [-4 - (s.wing ? 4.2 : 0), -3.1, 4.1, 3.05], type: 'home', clear: [-4.6 - (s.wing ? 4.2 : 0), -3.6, 5.6, s.porch ? 5.6 : 4] }); G.home = o; refreshLights(); return o; }
export function buildBarn() { const p = plot(); if (!p) return; place('barn', BL.makeBarn(S.barn), p.barn[0], p.barn[1], { blocks: [[-3.8, -3.1, 3.8, 3.1]], clear: [-4, -3.4, 4, 4] }); refreshLights(); }
export function buildProps() { for (const k in G.houses) if (k.startsWith('prop')) unplace(k); S.props.forEach((p, i) => { const ns = p.t === 'fence' && p.r % 2, g = BL.prop(p.t, ns), [w, d] = BL.PROP_SIZE[p.t]; const sw = p.r % 2 ? [d, w] : [w, d]; place('prop' + i, g, p.x, p.z, { blocks: p.t === 'scarecrow' || p.t === 'lantern' ? [[-0.25, -0.25, 0.25, 0.25]] : [[-sw[0] / 2, -sw[1] / 2, sw[0] / 2, sw[1] / 2]], ry: p.t === 'fence' ? 0 : -(p.r || 0) * Math.PI / 2, type: p.t, clear: [-sw[0] / 2, -sw[1] / 2, sw[0] / 2, sw[1] / 2] }); }); refreshLights(); }
export function buildFences(p, key, mended) {
  const b = new BL.Builder('fence' + p.id), [x0, z0, x1, z1] = p.rect, rng = new RNG(p.id), blocks = [], c = mended ? '#b08a60' : '#8f7f6e'; const run = (ax, az, bx, bz) => { const n = Math.round(dist(ax, az, bx, bz) / 2.4), hor = az === bz; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, x = lerp(ax, bx, u), z = lerp(az, bz, u), L = dist(ax, az, bx, bz) / n; if (roadD(x, z) < 3 || dist(x, z, p.gate[0], p.gate[1]) < 3.4 || riverD(x, z) < 7) continue; const gone = !mended && rng.chance(0.34); if (gone && rng.chance(0.5)) continue; const y = G.world.groundY(x, z), px = hor ? x - L / 2 : x, pz = hor ? z : z - L / 2; b.box('wood', px, y - 0.1, pz, 0.17, 1.05, 0.17, b.jit(c)); if (!gone) for (const q of [0.34, 0.72]) b.box('wood', x, y + q, z, hor ? L : 0.1, 0.12, hor ? 0.1 : L, b.jit(c), { grain: hor ? 0 : 2, rz: hor && !mended ? rng.range(-0.05, 0.05) : 0 }); else b.box('wood', x, y + 0.02, z + 0.2, hor ? L * 0.9 : 0.1, 0.1, hor ? 0.1 : L * 0.9, b.jit(c), { ry: rng.range(-0.3, 0.3) }); if (!gone) blocks.push(hor ? [x - L / 2, z - 0.24, x + L / 2, z + 0.24] : [x - 0.24, z - L / 2, x + 0.24, z + L / 2]); } };
  run(x0, z0, x1, z0); run(x0, z1, x1, z1); run(x0, z0, x0, z1); run(x1, z0, x1, z1); place(key, b.done(), 0, 0, { blocks, y: 0 });
}
const stageFlags = (n) => { const s = n.stage; return { roof: s > 1.6 ? 2 : s > 0.4 ? 1 : 0, walls: s > 0.6, door: s > 0.6, chimney: s > 0.8, stove: s > 0.8, floor: s > 1, beds: s > 1, table: s > 1, windows: s > 1.2, porch: s > 2, paint: s > 2.4 ? ['#c9d0b4', '#e0b8a4', '#a9c0c6', '#e2c878'][n.surname.length % 4] : null, roofColor: ['#5f6a5a', '#7a4038', '#4f6078'][n.surname.length % 3], garden: s > 2.8 }; };
export function buildNeighbours(force) {
  for (const p of PLOTS) { if (p.id === S.plot) continue; const n = S.neighbours.find((q) => q.plot === p.id), fl = n ? stageFlags(n) : { roof: 0, walls: 0 }, sig = JSON.stringify(fl); const key = 'nb' + p.id; if (!force && G.houses[key]?.sig === sig) continue; const o = place(key, BL.makeHouse(fl, p.id, 3), p.house[0], p.house[1], { blocks: BL.houseBlocks(fl), enter: [-4, -3.1, 4.1, 3.05], type: 'neighbour', clear: [-4.6, -3.6, 5.4, 4] }); o.sig = sig; o.n = n; place('nbarn' + p.id, BL.makeBarn({ fixed: n && n.stage > 1.8 }), p.barn[0], p.barn[1], { blocks: [[-3.8, -3.1, 3.8, 3.1]], clear: [-4, -3.4, 4, 4] }); if (!G.houses['well' + p.id]) place('well' + p.id, BL.prop('well'), p.well[0], p.well[1], { blocks: [[-1, -1, 1, 1]], type: 'well', clear: [-1.4, -1.4, 1.4, 1.4] }); if (!G.houses['fence' + p.id]) buildFences(p, 'fence' + p.id, n && n.stage > 1.5); }
  G.nbCrops = []; const s = seasonOf(S.day); for (const n of S.neighbours) { const p = PLOTS.find((q) => q.id === n.plot); if (!p || s === 3) continue; const rng = new RNG(n.id + yearSeason()), cs = Object.values(st.S.hybrids).slice(0, 0).concat(Object.values(ITEMS).filter((i) => i.arche && i.seasons.includes(s))), a = rng.pick(cs), b = rng.pick(cs), w = 3 + Math.min(4, Math.floor(n.stage * 2)); for (let j = 0; j < 4; j++) for (let i = 0; i < w; i++) { const x = Math.floor(p.house[0]) - 8 + i, z = Math.floor(p.house[1]) + 11 + j; if (!G.world.free(x, z, x + 1, z + 1)) continue; G.world.setTile(x, z, 1); G.nbCrops.push({ x, z, c: (j < 2 ? a : b).id, s: Math.min(4, 1 + Math.floor((dayOf(S.day) + (i % 2)) / 3)) }); } } G.dirty = true; refreshLights();
}
const yearSeason = () => Math.floor(S.day / 12);
export function buildTown() {
  const T = TOWN; const s0 = BL.TOWNB.store; place('store', BL.makeTown('store'), T.store[0], T.store[1], { blocks: BL.TOWN_BLOCKS('store'), enter: [-s0.w / 2, -s0.d / 2, s0.w / 2, s0.d / 2 - 0.1], type: 'store', clear: [-5, -4, 5, 5.6] }); place('board', BL.prop('board'), T.board[0], T.board[1], { blocks: [[-1.3, -0.3, 1.3, 0.3]], type: 'board', clear: [-1.4, -0.6, 1.4, 0.8] });
  for (const k in S.town.built) raiseBuilt(k); refreshLights();
}
export function raiseBuilt(k) { const b = S.town.built[k], t = BL.TOWNB[k], o = place('town' + k, BL.makeTown(k), b.x, b.z, { blocks: BL.TOWN_BLOCKS(k), enter: t.enter ? [-t.w / 2, -t.d / 2, t.w / 2, t.d / 2 - 0.1] : null, type: k, clear: [-t.w / 2 - 0.3, -t.d / 2 - 0.3, t.w / 2 + 0.3, t.d / 2 + (k === 'depot' ? 4.6 : 2)] }); refreshLights(); return o; }
export function buildCamp(on) { const [x, z] = TOWN.camp; for (const k in G.houses) if (k.startsWith('camp')) unplace(k); if (!on) return; const P = (n, dx, dz, ry = 0, b = null, ...a) => place('camp' + n + dx + dz, BL.prop(n, ...a), x + dx, z + dz, { ry, blocks: b ? [b] : [], type: n === 'campfire' ? 'campfire' : 'camp', clear: [-1.6, -1.6, 1.6, 1.6] }); P('campfire', 0, 0, 0, [-0.8, -0.7, 0.8, 0.7]); if (on === 'fire') { P('log', -2.6, 0.6, 1.3, [-0.5, -0.8, 0.5, 0.8]); P('log', 2.6, 0.6, -1.3, [-0.5, -0.8, 0.5, 0.8]); return; } P('log', 0, 2.4, 0, [-1, -0.3, 1, 0.3]); P('log', -2.8, 0.4, 1.4, [-0.4, -0.9, 0.4, 0.9]); P('log', 2.8, 0.4, -1.4, [-0.4, -0.9, 0.4, 0.9]); P('tent', -6.4, -4, 0.25, [-1.6, -1.6, 1.6, 1.4], '#e6dcc4'); P('tent', -1.4, -5.4, 0, [-1.6, -1.6, 1.6, 1.4], '#d9c9a4'); P('tent', 4.4, -4.6, -0.2, [-1.6, -1.6, 1.6, 1.4], '#dfe0d0'); P('barrel', 7, -2.6, 0, [-0.4, -0.4, 0.4, 0.4]); P('crate', 7.8, -1.8, 0.3, [-0.5, -0.5, 0.5, 0.5]); P('hay', -8.6, 0.6, 0.2, [-0.7, -0.5, 0.7, 0.5]); P('sacks', 7.4, -0.4, 0, [-0.6, -0.4, 0.6, 0.4]); }
export function buildBridges() { for (const [i, b] of BRIDGES_.entries()) { const B = new BL.Builder('bridge' + i), n = 20; for (let k = 0; k < n; k++) { const z = -b.l / 2 + (k + 0.5) * (b.l / n), y = b.y + 0.42 * (1 - (z / (b.l / 2)) ** 2) - 0.1; B.box('wood', 0, y, z, b.w + 0.3, 0.12, (b.l / n) * 0.94, B.jit('#a88058'), { grain: 0 }); } for (const s of [-1, 1]) for (let k = 0; k <= 5; k++) { const z = -b.l / 2 + 0.2 + (k * (b.l - 0.4)) / 5, y = b.y + 0.42 * (1 - (z / (b.l / 2)) ** 2); B.box('wood', (s * b.w) / 2, y - 0.1, z, 0.18, 1.05, 0.18, '#7d5a3e'); if (k > 0 && k < 5) B.box('log', (s * b.w) / 2.4, -2.1, z, 0.34, y + 2, 0.34, '#6b4f3a', { grain: 1 }); if (k < 5) { const z2 = z + (b.l - 0.4) / 5, y2 = b.y + 0.42 * (1 - (z2 / (b.l / 2)) ** 2); B.box('wood', (s * b.w) / 2, (y + y2) / 2 + 0.8, (z + z2) / 2, 0.1, 0.12, (b.l - 0.4) / 5 + 0.05, '#94704c', { mid: 1, rx: Math.atan2(y - y2, z2 - z) }); } } place('bridge' + i, B.done(), b.x, b.z, { y: 0 }); } }
import { BRIDGES as BRIDGES_ } from './world.js';
export function refreshLights() {
  const L = [], sm = []; const home = plot();
  if (home) { const [x, z] = home.house; if (S.house.stove) { sm.push({ x: x + 4.65, y: 6, z: z - 1.9, on: () => S.min > 330 }); L.push({ x: x + 2.4, y: 1.5, z: z - 1.6, p: 9 }); } L.push({ x, y: 2.1, z: z + (S.house.porch ? 4 : 1), p: S.house.stove ? 12 : 5 }); }
  for (const p of S.props) if (p.t === 'lantern') L.push({ x: p.x + 0.4, y: 1.8, z: p.z + 0.2, p: 10 }); else if (p.t === 'smoker') sm.push({ x: p.x + 0.3, y: 3.2, z: p.z - 0.3 });
  for (const n of S.neighbours) { const p = PLOTS.find((q) => q.id === n.plot); if (p && n.stage > 0.8) { sm.push({ x: p.house[0] + 4.65, y: 6, z: p.house[1] - 1.9 }); L.push({ x: p.house[0], y: 2, z: p.house[1] + 4, p: 9 }); } }
  for (const k in G.houses) { const o = G.houses[k], ud = o.g.userData; if (ud.lights) for (const [a, b, c, q] of ud.lights) L.push({ x: o.x + a, y: b, z: o.z + c, p: 12 * q, day: o.type === 'smithy' ? 0.7 : 0 }); if (o.type === 'campfire') { L.push({ x: o.x, y: 1.1, z: o.z + 0.4, p: 17, fire: 1, day: 0.35 }); sm.push({ x: o.x, y: 1.5, z: o.z }); } } L.push({ x: TOWN.store[0], y: 2.4, z: TOWN.store[1] + 5, p: 11 }); if (S.town.built.tearoom) sm.push({ x: S.town.built.tearoom.x + 2.8, y: 6.2, z: S.town.built.tearoom.z - 2.6 }); if (S.town.built.smithy) sm.push({ x: S.town.built.smithy.x - 1.9, y: 6.7, z: S.town.built.smithy.z - 2.7 }); G.sources = L; G.smoke = sm;
}
function updateLamps(dt) { const f = G.rig.v, n = G.light.night, ind = G.inside ? 0.4 : 0; const near = G.sources.map((l) => [l, (l.x - f.x) ** 2 + (l.z - f.z) ** 2]).sort((a, b) => a[1] - b[1]); G.stage.lamps.forEach((p, i) => { const l = near[i]?.[0]; if (!l || near[i][1] > 4000) { p.intensity = 0; return; } p.position.set(l.x, G.world.groundY(l.x, l.z) + l.y, l.z); const fl = l.fire ? 0.85 + Math.sin(shared.uTime.value * 11 + i) * 0.09 + Math.sin(shared.uTime.value * 23) * 0.06 : 1; p.intensity = l.p * fl * Math.max(n, l.day || 0, ind * (near[i][1] < 90 ? 1 : 0), G.light.gloom * 0.5); }); BL.MAT.glass.emissiveIntensity = Math.max(n * 1.25, G.light.gloom * 0.5) * (S && S.min > 1395 ? 0.15 : 1); BL.MAT.fire.emissiveIntensity = 1.3 + Math.sin(shared.uTime.value * 12) * 0.25; }
// Lids lift off whatever you are standing in.
function updateLids(dt) {
  const a = active(); let ins = null; if (a && !G.cine) for (const k in G.houses) { const o = G.houses[k]; if (!o.enter) continue; const [p, q, r, s] = o.enter; if (a.x > o.x + p && a.x < o.x + r && a.z > o.z + q && a.z < o.z + s) { ins = o; break; } }
  if (ins !== G.inside) { G.inside = ins; G.sfx('door'); bus.emit('inside', ins); } for (const k in G.houses) { const o = G.houses[k]; if (!o.enter) continue; const t = o === ins || o.open ? 1 : 0; if (o.lift === t) continue; o.lift = clamp(o.lift + (t ? dt : -dt) * 4.5); const u = o.g.userData, e = o.lift * o.lift; for (const p of [u.roof, u.front]) { p.position.y = e * 3.4; p.visible = o.lift < 0.96; } } G.rig.inside = lerp(G.rig.inside, ins ? 1 : 0, Math.min(1, dt * 5)); G.light.indoors = G.rig.inside;
}

// ---------- the family gets on with it ----------
const claims = new Map(); const claim = (k, id) => { const c = claims.get(k); if (c && c !== id) return false; claims.set(k, id); return true; }; const unclaim = (id) => { for (const [k, v] of claims) if (v === id) claims.delete(k); };
const nearest = (list, a, f) => { let b = null, bd = 1e9; for (const o of list) { const [x, z] = f(o), d = (x - a.x) ** 2 + (z - a.z) ** 2; if (d < bd) { bd = d; b = o; } } return b; };
const bySide = (a, x, z, fn, r = 1.05) => { const ok = a.go(x, z, () => { a.face(x, z); fn(); }, r); if (!ok) a.wait = R.range(2, 5); return ok; };
export const CHORES = { auto: ['As needed', 'ui:hand', 'Does whatever wants doing.'], farm: ['Field', 'ui:hoe', 'Tills, plants, waters, harvests.'], gather: ['Timber & forage', 'ui:axe', 'Chops, clears and gathers.'], build: ['Carpentry', 'ui:hammer', 'Works on the current building job.'], cook: ['Kitchen', 'ui:pot', 'Cooks from the stores; may invent.'], animals: ['Beasts', 'pet:hen:0', 'Eggs, milk, wool and scratches.'], fish: ['River', 'ui:fishrod', 'Fishes the nearest bank.'], errand: ['Errands', 'ui:coin', 'Walks to Pruitt’s: sells the surplus, brings back seed.'], follow: ['Come along', 'fx:heart', 'Walks with whoever you’re guiding.'], rest: ['At leisure', 'fx:note:0', 'Sits, strolls and hums.'] };
const doFarm = (a, m) => {
  const T = Object.values(S.tiles), ok = (t) => claim('t' + tkey(t.x, t.z), a.id), at = (t) => [t.x + 0.5, t.z + 0.5]; const pickT = (f) => nearest(T.filter((t) => f(t) && (claims.get('t' + tkey(t.x, t.z)) ?? a.id) === a.id), a, at); let t;
  if ((t = pickT(ripe)) && ok(t)) return bySide(a, ...at(t), () => a.doing('reach', 0.7, () => { if (ripe(t)) harvest(t, m, a); tire(m, 0.6); unclaim(a.id); }, { hits: 1, sfx: 'pluck' })); if (!wet() && (t = pickT((q) => q.c && !q.w)) && ok(t)) return bySide(a, ...at(t), () => a.doing('pour', 0.9, () => { water(t); learn(m, 'farm', 0.3); tire(m, 0.5); unclaim(a.id); }, { tool: 'can', hits: 1, sfx: 'water' }));
  const s = seasonOf(S.day), seeds = Object.keys(S.stores).filter((k) => k.startsWith('seed_') && crop(k.slice(5))?.seasons.includes(s) && dayOf(S.day) + crop(k.slice(5)).days <= 12 + (crop(k.slice(5)).seasons.includes((s + 1) % 4) ? 9 : 0)); if (!seeds.length) return false; if ((t = pickT((q) => !q.c)) && ok(t)) { const k = R.pick(seeds).slice(5); return bySide(a, ...at(t), () => a.doing('reach', 0.7, () => { if (!t.c) plant(t, k, m); learn(m, 'farm', 0.4); tire(m, 0.5); unclaim(a.id); }, { hits: 1, sfx: 'plant' })); }
  if (T.length < 60 && S.tut >= 99) { const p = plot(), bx = Math.floor(p.house[0]) - 6, bz = Math.floor(p.house[1]) + 9; const near = T.length ? T : [{ x: bx, z: bz }]; for (const q of near) for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const x = q.x + dx, z = q.z + dz; if (canTill(x, z) && claim('n' + tkey(x, z), a.id)) return bySide(a, x + 0.5, z + 0.5, () => a.doing('swing', 0.8, () => { if (canTill(x, z)) till(x, z); tire(m, 1); learn(m, 'farm', 0.5); unclaim(a.id); }, { tool: 'hoe', hits: 1, sfx: 'dig' })); } } return false;
};
const doGather = (a, m) => {
  const p = plot(), loose = S.things.filter((k) => (k.t !== 'crack' || m.trait === 'curious') && !(k.t === 'stump' && G.world.trees.some((t) => t.down && dist(t.x, t.z, k.x, k.z) < 0.6)) && inPlot(k.x, k.z, p, -9) && (claims.get('k' + k.id) ?? a.id) === a.id && (m.years > 11 || !['stump', 'rock', 'bush'].includes(k.t))), k = nearest(loose, a, (q) => [q.x, q.z]); const wantWood = count('wood') < 90 && m.years > 11;
  if (k && (R.chance(0.7) || !wantWood) && claim('k' + k.id, a.id)) return bySide(a, k.x, k.z, () => { if (S.things.includes(k)) pickThing(a, k); unclaim(a.id); }, 1.25); if (wantWood) { const t = nearest(G.world.trees.filter((q) => q.wild && !q.down && (q.grow ?? 1) >= 1 && inPlot(q.x, q.z, p, -12) && dist(q.x, q.z, ...p.house) > 7 && (claims.get('w' + q.x) ?? a.id) === a.id), a, (q) => [q.x, q.z]); if (t && claim('w' + t.x, a.id)) return bySide(a, t.x, t.z, () => { if (!t.down) chop(a, t); unclaim(a.id); }, 1.35); } return false;
};
const doBuild = (a, m) => { const j = S.job; if (!j || m.years < 10) return false; const p = plot(), barn = j.id.startsWith('barn'), [hx, hz] = barn ? p.barn : p.house, sx = hx + R.pick([-3.4, -2.3, 1.7, 3]), sz = hz + (barn ? 3.9 : S.house.porch && j.id !== 'porch' ? 5.6 : 4.1); return a.go(sx, sz, () => { a.h = Math.PI; hammer(a, m, sx, sz, true); }, 0.6); };
export function hammer(a, m, x, z, ai) { a.h = Math.PI; a.doing('swing', 0.85, () => { if (!S.job) return; st.labour((0.55 + skill(m, 'build') * 0.14) * (S.famId === 'whitfield' ? 1.2 : 1)); learn(m, 'build', 0.6); tire(m, 0.9); if (S.job && !a.stopWork && (!ai || R.chance(0.86))) hammer(a, m, x, z, ai); a.stopWork = 0; }, { tool: 'hammer', hits: 1, sfx: 'hammer', onHit: () => burst('fx:chip:2', a.x, 1.4, a.z - 0.6, 3, 1) }); }
const doCook = (a, m) => {
  if (!S.house.stove || (a.cooked || 0) >= 2 || st.larder() < 2) return false; const dishes = st.foodList().filter(([k]) => item(k).kind === 'dish').reduce((q, [, n]) => q + n, 0); if (dishes > 7) return false; const known = Object.values(S.made).filter((r) => r.kind === 'dish' && st.canMake(r)).sort((x, y) => y.stars * 30 + y.sell - x.stars * 30 - x.sell), spare = Object.keys(S.stores).filter((k) => { const i = item(k); return i?.flavour && !['flower', 'fibre', 'dish', 'material'].includes(i.kind) && count(k) >= (i.sell > 60 ? 3 : 2); }); let method, ids; if (known.length && (R.chance(0.6) || spare.length < 2)) ({ method, ing: ids } = known[0]); else if (spare.length >= 2) { method = R.pick(['kettle', 'skillet', 'oven'].concat(st.methodOpen('crock') ? 'crock' : [])); ids = R.shuffle(spare).slice(0, R.int(2, 3)); } else return false;
  const p = plot(); return a.go(p.house[0] + 2.5, p.house[1] - 1.4, () => { a.h = Math.PI; a.doing('stir', 3.5, () => { a.cooked = (a.cooked || 0) + 1; tire(m, 1.5); const r = st.cook(method, ids, m); if (r) { float(r.made.name, a, 'made:' + r.made.id); r.ai = m; if (r.isNew) bus.emit('invented', { m, r }); } }, { tool: 'spoon', hits: 3, sfx: 'stir' }); }, 0.8);
};
const doAnimals = (a, m) => { const L = (G.beasts || []).filter((b) => S.animals.includes(b.ref) && (produce(b.ref) || b.ref.pet !== S.day) && (claims.get('b' + b.ref.id) ?? a.id) === a.id), b = nearest(L, a, (q) => [q.x, q.z]); if (!b || !claim('b' + b.ref.id, a.id)) return false; return bySide(a, b.x, b.z, () => { if (dist(a.x, a.z, b.x, b.z) < 2.5) tend(a, b); unclaim(a.id); }, 1.2); };
const doFish = (a) => { const p = plot(); a.bank ||= bankNear(p); if (!a.bank) return false; return a.go(a.bank[0] + R.range(-2, 2), a.bank[1], () => { const w = waterNear(a, false); if (w) castLine(a, w, true); else a.wait = 3; }, 1.4); };
export function bankNear(p) { let b = null, bd = 1e9; for (let x = p.rect[0] - 4; x < p.rect[2] + 4; x += 1) for (let z = p.rect[1] - 24; z < p.rect[3] + 24; z += 1) { const r = riverD(x, z); if (r < 5 || r > 6 || G.world.blockedAt(x, z)) continue; const d = dist(x, z, ...p.house); if (d < bd) { bd = d; b = [x, z]; } } return b; }
// Somebody has to go to the store. Only plain surplus is ever sold: never dishes, handiwork or oddities.
const surplus = () => Object.entries(S.stores).filter(([k, n]) => CROPS[k] && n > 10).map(([k, n]) => [k, Math.min(8, n - 8)]);
const seedShort = () => { const s = seasonOf(S.day), left = 12 - dayOf(S.day), ok = (c) => c.seasons.includes(s) && c.days <= left + (c.seasons.includes((s + 1) % 4) ? 9 : 0), have = Object.entries(S.stores).filter(([k]) => k.startsWith('seed_') && ok(crop(k.slice(5)))).reduce((q, [, n]) => q + n, 0), T = Object.values(S.tiles), want = Math.min(24, Math.max(10, T.length)) - T.filter((t) => t.c).length - have; return want >= 4 && S.money > 200 ? [want, Object.values(CROPS).filter(ok)] : null; };
const doErrand = (a, m) => {
  if (S.tut < 99 || m.years < 13 || S.errand === S.day || S.min < 480 || S.min > 960 || G.event) return false; if (!surplus().length && !seedShort()?.[1].length) return false; const T = TOWN.store; S.errand = S.day;
  const ok = a.go(T[0] + R.range(-0.8, 0.8), T[1] + 0.4, () => { a.h = Math.PI; a.doing('reach', 2.2, () => {
    let got = 0; const sold = [], bought = {}; for (const [k, n] of surplus().slice(0, 2)) { got += st.sell(k, n); sold.push(`${n} ${crop(k).name.toLowerCase()}`); } const q = seedShort(); if (q && q[1].length) { let purse = Math.min(S.money * 0.25, 260), n = Math.min(q[0], 14); while (n > 0) { const c = R.pick(q[1]), k = Math.min(n, 4), cost = c.seed * 2 * k; if (cost > purse) break; purse -= cost; st.earn(-cost); give('seed_' + c.id, k, true); bought[c.name.toLowerCase()] = (bought[c.name.toLowerCase()] || 0) + k; n -= k; } }
    const L = Object.keys(bought); learn(m, 'charm', 0.8); G.sfx('till', a.x, a.z); if (sold.length || L.length) G.ui.toast(`${m.name} went to Pruitt’s${sold.length ? `: sold ${sold.join(' and ')} for ${st.money(got)}` : ''}${L.length ? `${sold.length ? ', and' : ' and'} brought home ${L.slice(0, 3).join(', ')} seed` : ''}.`, 'ui:coin', 5200);
  }, {}); }, 1); return ok;
};
const doRest = (a, m) => { const p = plot(), bench = S.props.find((q) => q.t === 'bench'); if (bench && R.chance(0.4)) return a.go(bench.x, bench.z + 0.8, () => { a.h = 0; a.doing('sit', R.range(5, 10), () => { m.mood = clamp(m.mood + 2, 0, 100); }); }, 0.5); const x = p.house[0] + R.range(-9, 9), z = p.house[1] + R.range(5, 13); return a.go(x, z, () => { if (R.chance(0.3)) a.doing(R.pick(['sit', 'wave', 'dance']), R.range(2, 5), () => {}); else a.wait = R.range(2, 6); if (R.chance(0.25)) emote(a, R.pick(['note:0', 'note:1', 'heart'])); m.energy = clamp(m.energy + 4, 0, 100); }); };
function think(a, dt) {
  const m = a.m; if (!m) return; if (!a.idle() || a.fish) { if (a.fish && m.chore !== 'fish' && a.fish.auto && m.chore !== 'auto') endFish(a); return; } a.wait = (a.wait || 0) - dt; if (a.wait > 0) return; a.wait = R.range(0.2, 0.9); const p = plot(); if (!p) return;
  if (a.stay) return; if (S.min > 1290 || S.min < 345) { const i = S.family.indexOf(m), x = p.house[0] - 2.8 + (i % 3) * 1.6, z = p.house[1] - 0.2 + (i > 2 ? 1.2 : 0); if (dist(a.x, a.z, x, z) > 1.2) a.go(x, z, () => { a.h = 0; a.doing('sit', 60, () => {}); }, 0.7); else if (R.chance(0.2)) emote(a, 'zzz', 2); return; }
  if (m.chore === 'follow') { const q = active(); a.run = dist(a.x, a.z, q.x, q.z) > 6; if (dist(a.x, a.z, q.x, q.z) > 2.6) a.go(q.x, q.z, null, 1.8); return; } a.run = 0; if (!inPlot(a.x, a.z, p, -26)) { a.go(p.house[0], p.house[1] + 6, null, 2); return; }
  if (S.tut < 24) { doRest(a, m); a.wait = R.range(2, 5); return; } if (m.energy < 18 && m.trait !== 'stubborn') { a.tired = 1; } if (a.tired) { if (m.energy > 45) a.tired = 0; m.energy += 1.2; doRest(a, m); return; }
  const J = { farm: doFarm, gather: doGather, build: doBuild, cook: doCook, animals: doAnimals, fish: doFish, errand: doErrand, rest: doRest }, busy = (k) => S.family.some((q) => q !== m && q.chore === k); let order; const c = m.chore;
  if (c !== 'auto') order = [c, ...(c === 'build' ? ['gather'] : c === 'cook' ? ['farm', 'gather'] : c === 'farm' ? ['gather'] : c === 'animals' ? ['farm'] : c === 'errand' ? ['gather'] : []), 'rest']; else { const h = S.min / 60, sk = Object.fromEntries(Object.keys(m.skills).map((k) => [k, skill(m, k)])); order = [['animals', 2.2], ['farm', 2 + sk.farm * 0.5], ['build', S.job ? 1.8 + sk.build * 0.6 : 0], ['cook', (h > 10 && h < 13) || (h > 15.5 && h < 19) ? 1.6 + sk.cook * 0.7 : 0.2], ['gather', 1.5 + sk.forage * 0.4], ['fish', m.years < 16 ? 1.2 : 0.4], ['errand', 1.7 + sk.charm * 0.3], ['rest', 0.5 + (100 - m.energy) / 60]].map(([k, v]) => [k, v + R.range(0, 1.6) - (busy(k) ? 0.5 : 0)]).sort((x, y) => y[1] - x[1]).map(([k]) => k); if (a.lastFish === S.day) order = order.filter((k) => k !== 'fish'); }
  for (const k of order) { if (J[k](a, m)) { a.task = k; if (k === 'fish') a.lastFish = S.day; return; } }
}

// ---------- townsfolk & neighbours ----------
export function npcHome(id) {
  const N = NPCS[id], T = TOWN; if (N) { if (id === 'tuttle') return null; if (N.home === 'store') return [T.store[0] + N.spot[0] * 0.4, T.store[1] - 2.35, 0.4]; const b = S.town.built[N.home] || (id === 'mateo' && S.town.built.tearoom) || (id === 'elias' && S.town.built.hall); if (N.arrives && !b) return null; if (b) { const t = BL.TOWNB[N.home === 'camp' ? 'tearoom' : N.home]; return t?.enter ? [b.x + (id === 'finch' ? 0 : -0.4), b.z - (id === 'finch' ? 0.8 : 1.6), 0.9] : [b.x + 1.2, b.z + (t?.d || 6) / 2 + 2, 2.4]; } const o = { elias: [9, 2], hattie: [-9, -2], mateo: [-3, 2.4], rose: [6, 5], agnes: [3, 1.6] }[id] || [0, 4]; return [T.camp[0] + o[0], T.camp[1] + o[1], 2.2]; }
  const n = S.neighbours.find((q) => q.members.some((m) => m.id === id)), p = n && PLOTS.find((q) => q.id === n.plot); if (!p) return null; const i = n.members.findIndex((m) => m.id === id); return [p.house[0] - 6 + i * 3, p.house[1] + 7 + (i % 2) * 3, 4];
}
export function populate() {
  for (const m of S.family) if (!actor(m.id)) addActor(m.id, m.look, m.x, m.z, { kind: 'family' }); for (const id in NPCS) { const h = npcHome(id); if (h && !Object.values(S.love).some((l) => l.npc === id && l.stage > 3)) { if (!actor(id)) { const a = addActor(id, NPCS[id].look, h[0] + R.range(-0.4, 0.4), h[1] + 0.2, { kind: 'npc' }); a.home = h; a.wait = R.range(0, 5); } else actor(id).home = h; } else if (actor(id) && !G.event) actor(id).remove(); } for (const n of S.neighbours) for (const m of n.members) { const h = npcHome(m.id); if (!h) continue; let a = actor(m.id); if (!a) a = addActor(m.id, m.look, h[0], h[1], { kind: 'nb' }); a.home = h; a.wait = R.range(0, 6); if (G.world.blockedAt(a.x, a.z)) freeSpot(a); }
}
export function freeSpot(a) { const c = G.world.near(G.world.cell(clamp(a.x, 1, W - 1), clamp(a.z, 1, H - 1))); if (c >= 0) { a.x = ((c % (W * 2)) + 0.5) / 2; a.z = (Math.floor(c / (W * 2)) + 0.5) / 2; } }
function npcThink(a, dt) {
  if (a.stay || G.event?.holds?.(a)) return; const night = S.min > (a.id === 'odessa' ? 1200 : 1230) || S.min < 400; if (night) { if (!a.hidden) { a.hidden = true; a.stop(); a.work = null; } return; } if (a.hidden) { a.hidden = false; a.x = a.home[0]; a.z = a.home[1]; if (G.world.blockedAt(a.x, a.z)) freeSpot(a); } if (!a.idle()) return; a.wait -= dt; if (a.wait > 0) return; a.wait = R.range(4, 14); const [hx, hz, r] = a.home, act = active(); if (act && dist(a.x, a.z, act.x, act.z) < 3) { a.face(act.x, act.z); if (R.chance(0.3)) a.doing('wave', 1, () => {}); return; }
  if (dist(a.x, a.z, hx, hz) > r + 6) { a.x = hx; a.z = hz; if (G.world.blockedAt(a.x, a.z)) freeSpot(a); return; } const x = hx + R.range(-r, r), z = hz + R.range(-r, r) * 0.8; const pr = G.practice?.rect, on = (u, v) => pr && u > pr[0] - 1.4 && u < pr[2] + 1.4 && v > pr[1] - 1.4 && v < pr[3] + 1.8; if (on(a.x, a.z)) { a.wait = 0.5; a.go(pr[0] - 2.4, a.z); a.home = [pr[0] - 3.5, a.home[1], a.home[2]]; return; } if (on(x, z)) return; if (!G.world.blockedAt(x, z)) a.go(x, z, () => { if (a.kind === 'nb' && R.chance(0.6)) a.doing('swing', 3, () => {}, { tool: R.pick(['hoe', 'hoe', 'hammer']), hits: 4 }); else if (a.id === 'mateo' && R.chance(0.6)) { emote(a, 'note:' + R.int(0, 2)); a.doing('dance', 2.4, () => {}); } else if (R.chance(0.4)) a.h = R.range(-0.6, 0.6); });
}

// ---------- what does the button do? ----------
export function options() {
  const a = active(); if (!a || a.fish) return a?.fish ? { k: 'reel', label: a.fish.state === 'bite' ? 'Reel in!' : 'Reel in', x: a.fish.x, z: a.fish.z, y: 0, icon: 'ui:fishrod', run: () => reel(a) } : null; const out = [], fx = Math.sin(a.h), fz = Math.cos(a.h), add = (k, x, z, r, label, icon, run, bias = 0, y = 1.6) => { const d = dist(a.x, a.z, x, z); if (d > r) return; const f = d < 0.4 ? 1 : ((x - a.x) * fx + (z - a.z) * fz) / d; out.push({ k, x, z, y, label, icon, run, sc: d - f * 0.7 + bias }); };
  if (G.special) G.special(add, a); if (G.only) return out.sort((p, q) => p.sc - q.sc)[0] || null;
  for (const b of G.actors.values()) if (b !== a && !b.hidden) { if (b.kind === 'family') add('talk', b.x, b.z, 1.7, 'Speak with ' + b.m.name, 'fx:ask', () => G.ui.talkFamily(b), 0.5, 2.3); else add('talk', b.x, b.z, b.id === 'odessa' ? 2.6 : 2, S.npc[b.id]?.met ? 'Talk to ' + st.personName(b.id).split(' ')[st.personName(b.id).startsWith('Prof') ? 2 : 0] : 'Say hello', 'fx:ask', () => G.ui.talk(b), b.id === 'odessa' ? -0.6 : 0.1, 2.3); }
  const p = plot(); if (p) {
    const [hx, hz] = p.house; add('stove', hx + 2.75, hz - 2.2, 1.7, S.house.stove ? 'Cook at the stove' : 'Look over the stove', 'ui:pot', () => (S.house.stove ? G.ui.kitchen() : G.ui.works('stove')), -0.2); if (S.house.bench) add('bench', hx - 0.95, hz - 2.4, 1.6, 'Work at the bench', 'ui:hammer', () => G.ui.bench(), -0.2); add('trunk', hx + 0.55, hz - 2.5, 1.3, 'Open the stores', 'ui:bag', () => G.ui.stores(), 0.1); add('bed', hx - 3.4, hz - 1.6, 1.9, S.min > 1080 ? 'Turn in for the night' : 'Lie down a while', 'fx:zzz', () => G.ui.bed(), 0.2);
    if (S.job) { const barn = S.job.id.startsWith('barn'), [jx, jz] = barn ? p.barn : p.house, zz = jz + (barn ? 3.4 : S.house.porch && S.job.id !== 'porch' ? 5 : 3.5); if (a.z > zz - 0.4) add('job', clamp(a.x, jx - 4, jx + 4), zz, 1.8, `Lend a hand: ${st.workById(S.job.id).name.toLowerCase()}`, 'ui:hammer', () => hammer(a, a.m, a.x, a.z), 0.1); } else if (a.z > hz + 3.2 && a.z < hz + 7) add('works', clamp(a.x, hx - 4, hx + 4), hz + 3.3, 2, 'Plan repairs', 'ui:hammer', () => G.ui.works(), 1);
    add('barn', p.barn[0], p.barn[1] + 3.2, 2, S.barn.fixed ? 'See to the barn' : 'Look over the barn', 'ui:house', () => (S.barn.fixed ? G.ui.barn() : G.ui.works('barn')), 0.6); add('well', p.well[0], p.well[1], 2, 'Draw a drink', 'ui:can', () => { a.face(...p.well); a.doing('stir', 0.9, () => { a.m.energy = clamp(a.m.energy + (a.drank === S.day ? 1 : 12), 0, 100); a.drank = S.day; float('Refreshed', a); G.sfx('water', a.x, a.z); }); }, 0.6);
    S.props.forEach((q) => { if (q.t === 'hive') add('hive', q.x, q.z, 1.9, (S.day - (q.last || q.day || 0) >= 4 && seasonOf(S.day) < 3) ? 'Take honeycomb' : 'Listen to the bees', 'item:honey', () => { if (S.day - (q.last || q.day || 0) >= 4 && seasonOf(S.day) < 3) { q.last = S.day; a.doing('reach', 0.8, () => { give('honey', 1); float('+1', a, 'item:honey'); }); } else G.ui.toast(seasonOf(S.day) === 3 ? 'A low hum in the cold. Still there.' : 'Busy. They’d prefer you came back in a day or two.', 'item:honey'); }, 0.4); if (q.t === 'bench') add('sit', q.x, q.z, 1.5, 'Sit a while', 'fx:note:0', () => { a.x = q.x; a.z = q.z + 0.55; a.h = 0; a.doing('sit', 40, null); a.m.mood = clamp(a.m.mood + 3, 0, 100); }, 0.6); if (q.t === 'smoker') add('smoke', q.x, q.z, 1.8, 'Tend the smokehouse', 'ui:pot', () => G.ui.kitchen('smoke'), 0.4); if (q.t === 'apple' && q.last !== S.day && seasonOf(S.day) === 2) add('apple', q.x, q.z, 1.9, 'Shake the apple tree', 'item:huckleberry', () => { q.last = S.day; give('sugar', 1); float('Windfalls! +1 sweetening', a); }, 0.5); });
  }
  const T = TOWN; add('counter', T.store[0], T.store[1] - 0.9, 2.1, 'Trade with Mrs. Pruitt', 'ui:coin', () => G.ui.store(), -0.5); add('board', T.board[0], T.board[1], 2.1, 'Read the subscription board', 'ui:book', () => G.ui.board(), 0);
  for (const k in S.town.built) { const b = S.town.built[k], t = BL.TOWNB[k]; if (k === 'museum') add('museum', b.x, b.z - 1.6, 2.6, 'Browse the cabinets', 'item:ammonite', () => G.ui.museum(), 0.3); else if (k === 'school') add('school', b.x, b.z - 2.6, 2.4, 'Look at the slate', 'ui:book', () => G.ui.school(), 0.3); else if (k === 'bandstand') add('band', b.x, b.z + 3, 2.4, 'Sit and listen', 'fx:note:0', () => G.ui.toast('Even empty, it hums a little.', 'fx:note:0'), 1); else add(k, b.x, b.z + t.d / 2 + (k === 'depot' ? 1.6 : 0.6), 2.4, { smithy: 'Ask at the smithy', tearoom: 'Take tea', livery: 'Hire a horse', post: 'Ask for the post', hall: 'Look in at the hall', depot: 'Read the timetable' }[k], { smithy: 'ui:hammer', tearoom: 'ui:pot', livery: 'pet:horse:0', post: 'ui:book', hall: 'ui:house', depot: 'ui:coin' }[k], () => G.ui.townDoor(k), 0.2); }
  for (const b of G.beasts || []) if (b.ref.t !== 'dog' || (b.ref.pet !== S.day && !a.moving && S.tut >= 60)) add('beast', b.x, b.z, 1.6, produce(b.ref) ? `${BEAST[b.ref.t].verb} ${b.ref.name}` : b.ref.t === 'horse' ? `Ride ${b.ref.name}` : `Pet ${b.ref.name}`, `pet:${b.ref.t}:0`, () => (b.ref.t === 'horse' && !produce(b.ref) && b.ref.pet === S.day ? G.ui.travel() : tend(a, b)), b.ref.t === 'dog' ? 1.1 : 0.4, 1.4);
  for (const b of G.flies || []) add('fly', b.x, b.z, 1.7, `Catch the ${ITEMS[b.id].name}`, 'item:' + b.id, () => catchFly(a, b), -0.1, 1.4);
  for (const k of S.things) { if (Math.abs(k.x - a.x) > 2 || Math.abs(k.z - a.z) > 2) continue; const n = k.item ? ITEMS[k.item].name : ''; add('thing', k.x, k.z, SOLID[k.t] ? 1.55 : 1.25, { weed: 'Pull the thistle', board: 'Clear old boards', branch: 'Gather deadfall', bush: 'Cut the brush', pick: 'Pick ' + n, berrybush: 'Pick ' + n, crack: 'Dig here', rock: 'Break the stone', stump: 'Split the stump' }[k.t], { weed: 'ui:hoe', crack: 'ui:hoe', rock: 'item:stone', stump: 'ui:axe', bush: 'ui:axe', pick: 'item:' + k.item, berrybush: 'item:' + k.item }[k.t] || 'item:wood', () => pickThing(a, k), -0.15, 1); }
  if (p || G.practice) { const [tx, tz] = target(a), t = S.tiles[tkey(tx, tz)], X = tx + 0.5, Z = tz + 0.5, sel = S.sel, m = a.m; const act = (k, l, i, run, b = 0) => out.push({ k, x: X, z: Z, y: 0.9, label: l, icon: i, run, tile: 1, sc: 0.55 + b });
    if (t && ripe(t)) act('harvest', 'Harvest ' + crop(t.c).name, st.iconName(t.c), () => a.doing('reach', 0.38, () => { for (const [x, z] of wide(tx, tz, a.h)) { const q = S.tiles[tkey(x, z)]; if (q && ripe(q)) harvest(q, m, a); } tire(m, 0.6); }, { hits: 1, sfx: 'pluck' }), -0.4); else if (t && t.c && !t.w) act('water', 'Water ' + crop(t.c).name, 'ui:can', () => a.doing('pour', 0.45, () => { for (const [x, z] of wide(tx, tz, a.h)) { const q = S.tiles[tkey(x, z)]; if (q) water(q); } tire(m, 0.5); learn(m, 'farm', 0.3); }, { tool: 'can', hits: 1, sfx: 'water' }), -0.3);
    else if (t && !t.c && sel.startsWith('seed_') && count(sel)) { const c = sel.slice(5), good = crop(c).seasons.includes(seasonOf(S.day)); act('plant', good ? 'Plant ' + crop(c).name : `${crop(c).name} won’t take this season`, 'seed:' + c, () => { if (!good) return G.ui.toast(`${crop(c).name} wants ${crop(c).seasons.map((q) => ['spring', 'summer', 'autumn', 'winter'][q]).join(' or ')}.`, 'seed:' + c); a.doing('reach', 0.38, () => { if (!t.c) plant(t, c, m); tire(m, 0.4); }, { hits: 1, sfx: 'plant' }); }, -0.45); } else if (t && !t.c && !t.w && sel === 'hoe') act('untill', 'Let it go to grass', 'ui:hoe', () => a.doing('swing', 0.5, () => { delete S.tiles[tkey(tx, tz)]; G.world.setTile(tx, tz, 0); }, { tool: 'hoe', hits: 1, sfx: 'dig' }), 0.4); else if (!t && (sel === 'hoe' || sel.startsWith('seed_')) && canTill(tx, tz)) act('till', 'Till the soil', 'ui:hoe', () => a.doing('swing', 0.5, () => { for (const [x, z] of wide(tx, tz, a.h)) if (canTill(x, z)) till(x, z); tire(m, 1); learn(m, 'farm', 0.4); bus.emit('tilled'); }, { tool: 'hoe', hits: 1, sfx: 'dig' }), sel === 'hoe' ? -0.3 : 0.4); }
  for (const t of G.world.trees) { if (t.down || !t.wild || Math.abs(t.x - a.x) > 1.8 || Math.abs(t.z - a.z) > 1.8 || (t.grow ?? 1) < 1) continue; add('tree', t.x, t.z, 1.65, `Fell the ${{ oak: 'cottonwood', aspen: 'aspen', pine: 'pine' }[t.type]}`, 'ui:axe', () => chop(a, t), 0.25, 1.8); }
  const w = waterNear(a); if (w && !out.length) add('fish', w[0], w[1], 9, 'Cast a line', 'ui:fishrod', () => castLine(a, w), 3, 0.4); const M = S.tut < 99 && G.marker; if (M) for (const q of out) if (q.k !== 'talk' && dist(q.x, q.z, M.x, M.z) < 1.2) q.sc -= 2; // while learning, the thing being taught comes first
  return out.sort((q, r) => q.sc - r.sc)[0] || null;
}
export function target(a) { const x = a.x + Math.sin(a.h) * 0.85, z = a.z + Math.cos(a.h) * 0.85; return [Math.floor(x), Math.floor(z)]; }
export function drive(a, mx, mz, dt, run) {
  const l = Math.hypot(mx, mz); if (l < 0.12) return false; const sp = (run ? 6.7 : 4.5) * Math.min(1, l) * (a.m?.trait === 'quick' ? 1.1 : 1); mx /= l; mz /= l; a.h = Math.atan2(mx, mz); const r = 0.24, W_ = G.world, bad = (x, z) => W_.blockedAt(x - r, z - r) || W_.blockedAt(x + r, z - r) || W_.blockedAt(x - r, z + r) || W_.blockedAt(x + r, z + r); const nx = a.x + mx * sp * dt, nz = a.z + mz * sp * dt; if (bad(a.x, a.z)) { a.x = nx; a.z = nz; if (W_.blockedAt(a.x, a.z)) freeSpot(a); } else { let moved = false; if (!bad(nx, a.z)) { a.x = nx; moved = true; } if (!bad(a.x, nz)) { a.z = nz; moved = true; } if (!moved || (Math.abs(mx) > 0.9 || Math.abs(mz) > 0.9)) { const s = sp * dt * 0.6; if (Math.abs(mx) > 0.9 && bad(nx, a.z)) { if (!bad(nx, a.z - 0.5)) a.z -= s; else if (!bad(nx, a.z + 0.5)) a.z += s; } else if (Math.abs(mz) > 0.9 && bad(a.x, nz)) { if (!bad(a.x - 0.5, nz)) a.x -= s; else if (!bad(a.x + 0.5, nz)) a.x += s; } } } a.drive = sp; return true;
}

// Nobody stands inside anybody else.
let ert = 0; function elbowRoom(dt) {
  if ((ert -= dt) > 0) return; ert = 0.1; const L = [...G.actors.values()].filter((a) => !a.hidden), me = active();
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], dx = b.x - a.x, dz = b.z - a.z; if (Math.abs(dx) > 0.95 || Math.abs(dz) > 0.6) continue; const d = Math.hypot(dx, dz * 1.6) || 0.01, push = (0.95 - d) * 0.12; if (push <= 0) continue; for (const [q, s] of [[a, -1], [b, 1]]) { if (q === me || q.stay || q.fish || (q.work && !q.path?.length)) continue; const x = q.x + (dx || (i % 2 ? 0.1 : -0.1)) / d * push * s, z = q.z + (dz / d) * push * s; if (!G.world.blockedAt(x, z)) { q.x = x; q.z = z; } } }
}

// ---------- the clock ----------
export function step(real) {
  const dt = Math.min(real, 0.05), sim = G.frozen ? 0 : dt * (G.cine ? 1 : S.speed); shared.uTime.value += dt; shared.uWind.value = lerp(shared.uWind.value, S.weather === 'storm' ? 2 : S.weather === 'wind' ? 1.6 : 0.6, dt);
  if (!G.frozen) {
    if (!G.cine && !G.holdClock) { S.min += sim * 3.2; if (S.min >= 1410) { S.min = 1410; bus.emit('midnight'); } }
    for (let left = sim; left > 0; left -= 0.05) { const q = Math.min(0.05, left); for (const a of G.actors.values()) { if (a.bubble && (a.bubble.t -= q) <= 0) a.bubble = null; if (a.kind === 'family') { if ((a.id !== S.active || G.attract) && (!G.cine || G.attract)) think(a, q); a.update(q, q); a.m.x = a.x; a.m.z = a.z; } else { if (!G.cine || G.attract) npcThink(a, q); a.update(q, q); } } updateBeasts(q); updateLines(q); }
    if (!G.cine || G.attract) elbowRoom(dt); updateWildlife(dt); for (const t of G.world.trees) if (t.shake > 0) { t.shake = Math.max(0, t.shake - dt); G.world.placeTree(t, Math.sin(t.shake * 50) * t.shake * 0.3); }
  } updateAir(dt); updateLids(dt); updateLamps(dt); if (G.dirty) rebuildField();
}
void an; void cap; void spr;
