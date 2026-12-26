// One playing session: a map, a player, everyone in it and a mode driving it.
import * as THREE from 'three';
import { buildMap, MAPS, LOOK } from '../maps/index.js';
import { Sky } from '../gfx/sky.js';
import { FX, Weather } from '../gfx/particles.js';
import { env } from '../gfx/materials.js';
import { Player } from './player.js';
import { ViewModel } from './viewmodel.js';
import { Combat, Weapons } from './combat.js';
import { Soldier, Drone } from './ai.js';
import { PEOPLE } from '../models/human.js';
import { GUNS } from '../models/guns.js';
import { clamp, lerp, damp, breathe, rand } from '../util.js';
const _v = new THREE.Vector3(), _f = new THREE.Vector3();
export const DIFF = { recruit: { dmgIn: .32, aiErr: 1.6, aiGap: 1.5, aiSlots: 1 }, regular: { dmgIn: .42, aiErr: 1.25, aiGap: 1.2, aiSlots: 2 }, veteran: { dmgIn: .8, aiErr: .9, aiGap: .95, aiSlots: 4 } };
export class Game {
  constructor(app) { this.app = app; this.pipe = app.pipe; this.input = app.input; this.sfx = app.sfx; this.music = app.music; this.ui = app.ui; this.set = app.set; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, .06, 1400); this.actors = []; this.time = 0; this.frame = 0; this.drops = []; this.uses = []; this.torch = false; this.freeze = false; this.over = false; this.paused = false; this.supp = 0; this.probeT = 0; this.pr = { sky: 1, r: 0, g: 0, b: 0 }; this.sunV = 1; this.sunT = 0; this.markers = []; }
  async load(id, o = {}, progress = () => {}) {
    this.mapId = id; this.opt = o; const look = [o.sky || LOOK[id][0], o.wx !== undefined ? o.wx : LOOK[id][1]]; const Q = this.app.quality; this.sky = new Sky(this.pipe.r, this.scene); this.sky.set(look[0], o.skyO || {}); this.sky.shadows(Q.shadow, Q.shadowR); env.uNight.value = this.sky.p.night || (look[0] === 'dusk' ? .6 : look[0] === 'storm' ? .5 : 0); env.uWet.value = look[1] === 'rain' ? 1 : 0; env.uSnow.value = look[1] === 'snow' ? 1 : 0;
    this.fx = new FX(this.scene, {}); this.world = await buildMap(id, this.scene, this.pipe.r, this.fx, { seed: o.seed, grass: Q.grass, war: o.war ?? .5, lit: o.lit }, progress); if (this.dead) return; this.world.fineR = Q.fine; this.phys = this.world.phys; this.nav = this.world.nav; this.weather = look[1] ? new Weather(this.scene, look[1]) : null; const u = this.fx.u; u.uAmb.value.copy(this.sky.p.mid).multiplyScalar(.9); u.fogColor.value.copy(this.scene.fog.color); u.fogNear.value = this.scene.fog.near; u.fogFar.value = this.scene.fog.far;
    this.torchL = new THREE.SpotLight(0xfff0d8, 0, 42, .46, .55, 1.4); this.scene.add(this.torchL, this.torchL.target);
    progress('Checking weapons', .97); await breathe(); this.player = new Player(this); this.actors.push(this.player); this.vm = new ViewModel(this, { ...PEOPLE.hero, ...(this.app.operator?.() || {}) }); this.combat = new Combat(this); this.wep = new Weapons(this, this.vm); this.player.wep = this.wep; Object.assign(this, DIFF[o.diff] || {});
    this.wep.give(o.loadout || ['warden', 'sidewinder']); for (const p of this.world.pts.ammo || []) this.uses.push({ pos: p, r: 2.1, label: 'Resupply', icon: 'ammo', cd: 0, fn: (q) => { this.wep.refill(); this.player.stims = Math.max(this.player.stims, 2); this.player.armor = Math.max(this.player.armor, this.story ? 40 : 0); q.cd = this.time + 25; this.sfx.play('ammo', {}); this.ui.toast('Ammunition refilled'); }, cond: (q) => this.time > (q.cd || 0) });
    for (const z of this.world.zips || []) this.uses.push({ pos: z.a, r: 2.6, label: 'Ride zipline', fn: () => this.player.startZip(z), dy: -2 }); this.sfx.ambience?.(id, look[1]); this.ui.map?.(this.world);
  }
  // warm shaders and one frame before the curtain lifts
  async warm() { this.vm.update(.016, this.wep); this.player.apply(this.cam); this.cam.updateMatrixWorld(); this.pipe.r.compile(this.scene, this.cam); await breathe(); this.pipe.r.compile(this.vm.scene, this.vm.cam); await breathe(); this.renderFrame(.016); await breathe(); }
  spawn(type, p, o) { const s = type === 'drone' ? new Drone(this, p, o) : new Soldier(this, type, p, o); this.actors.push(s); return s; }
  spawnNear(type, p, r0, r1, o) { const n = this.nav.randomNear(p.x, p.y, p.z, r0, r1); return this.spawn(type, n >= 0 ? this.nav.pos(n) : p, o); }
  remove(a) { const i = this.actors.indexOf(a); if (i >= 0) this.actors.splice(i, 1); a.dispose?.(); }
  noise(p, r, who) { for (const a of this.actors) if (a !== who && a.hear && a.alive) a.hear(p, r, who || this.player); }
  inView(p) { const c = this.cam.position, x = p.x - c.x, y = p.y + 1 - c.y, z = p.z - c.z, d = Math.hypot(x, y, z); if (d < 3) return true; return (x * _f.x + y * _f.y + z * _f.z) / d > this.vcos; }
  drop(pos, id, ammo) { this.drops.push({ pos: new THREE.Vector3(pos.x, pos.y, pos.z), id, ammo, t: this.time }); if (this.drops.length > 24) this.drops.shift(); }
  update(dt, look) { // one simulation step
    this.time += dt; this.frame++; this.look = look; const I = look, inp = this.input, p = this.player; this.cam.getWorldDirection(_f); this.vcos = Math.cos(this.cam.fov * .01745 * .5 * Math.max(1, this.cam.aspect) + .35);
    this.mode?.pre?.(dt); if (this.cine) { this.cine(dt); } p.update(dt, I, inp); this.wep.update(dt, I, inp); this.interact(dt, inp);
    let bodies = 0; for (const a of this.actors) if (!a.alive && a.deadT > 3) bodies++; if (bodies > 9) for (const a of this.actors) if (!a.alive && a.deadT > 3 && (!this.inView(a.pos) || bodies > 14)) { this.remove(a); break; }
    for (let i = this.actors.length - 1; i >= 0; i--) { const a = this.actors[i]; if (a === p) continue; if (a.update(dt) === false) { this.actors.splice(i, 1); a.dispose?.(); } } this.combat.update(dt); this.mode?.update?.(dt); this.supp = damp(this.supp, 0, 1.2, dt);
    // camera
    const z = this.vm.gun?.userData.optic.zoom || 1, a = p.ads * p.ads * (3 - 2 * p.ads), base = this.set.fov + (p.tac ? 6 : p.sprinting ? 3.5 : p.sl > 0 ? 5 : 0); this.fovS = damp(this.fovS || base, base, 8, dt); const f = 2 * Math.atan(Math.tan(this.fovS * .00873) / lerp(1, z, a)) * 57.296; if (!this.cineCam) { this.cam.fov = f; p.apply(this.cam); } else this.cineCam(this.cam, dt); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
  }
  interact(dt, inp) {
    const p = this.player; let best = null, bd = 1e9; if (p.alive && !this.freeze && !p.zip) { this.cam.getWorldDirection(_v); for (const u of this.uses) { if (u.cond && !u.cond(u)) continue; const dx = u.pos.x - p.pos.x, dy = u.pos.y + (u.dy || 0) - p.pos.y, dz = u.pos.z - p.pos.z, d = Math.hypot(dx, dz); if (d > (u.r || 2) || Math.abs(dy) > 2.4) continue; const s = d - ((dx * _v.x + dz * _v.z) / (d || 1)) * 1.2 - (u.pri || 0); if (s < bd) { bd = s; best = u; } } for (const q of this.drops) { const d = Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z); if (d > 1.6 || Math.abs(q.pos.y - p.pos.y) > 1.5 || this.time - q.t > 60) continue; const own = this.wep.slots.find((s) => s.id === q.id); if (own) { if (d < 1.2 && own.res < own.d.spare) { own.res = Math.min(own.d.spare, own.res + q.ammo); q.t = -99; this.sfx.play('ammo', { v: .5 }); this.ui.toast('+' + q.ammo + ' ' + GUNS[q.id].name, 1); } continue; } const s = d + .8; if (s < bd) { bd = s; best = q.u ||= { pos: q.pos, label: 'Take ' + GUNS[q.id].name, fn: () => { const o = this.wep.pickup(q.id, q.ammo); q.t = -99; q.u = null; if (o && o.id) this.drop(p.pos, o.id, o.ammo + 10); } }; } } }
    this.near = best; if (best) { const hold = best.hold || 0; if (hold) { if (inp.key('use')) { this.useT = (this.useT || 0) + dt; this.wep.useHold = true; if (this.useT >= hold) { this.useT = 0; this.wep.useHold = false; best.fn(best); } else if (!this.useS) { this.useS = 1; this.sfx.play('useStart', {}); } } else { this.useT = Math.max(0, (this.useT || 0) - dt * 2); this.wep.useHold = false; this.useS = 0; } } else if (inp.hit('use')) best.fn(best); } else { this.useT = 0; this.wep.useHold = false; this.useS = 0; } this.wep.use = damp(this.wep.use, this.wep.useHold ? 1 : 0, 9, dt); this.ui.prompt(best, best?.hold ? clamp(this.useT / best.hold) : 0);
  }
  renderFrame(dt) {
    const c = this.cam.position, p = this.player, P = this.pipe, fx = P.fx; this.cam.getWorldDirection(_f); this.sky.follow(c, _f); this.sky.tick(dt); env.uTime.value += dt; this.world.update(dt, c, this.time); this.fx.update(dt, c); this.probeT -= dt; if (this.probeT <= 0) { this.probeT = .12; this.pr = this.world.probe(c.x, c.y, c.z); const d = this.sky.dir; this.sunV = this.phys.ray(c.x, c.y, c.z, d.x, d.y, d.z, 200, 3) ? 0 : 1; }
    this.weather?.update(dt, this.pr.sky < .34 ? 1 : 0, 1); this.indoor = damp(this.indoor ?? 0, 1 - clamp((this.pr.sky - .1) / .5), 3, dt); { const q = this.pr, L = q.sky + (q.r + q.g + q.b) * .28; this.lum = damp(this.lum ?? L, L, 2, dt); this.expoS = damp(this.expoS || 1, lerp(1, 1.42, this.indoor) * lerp(1.75, 1, clamp(this.lum / .42)), 1.3, dt); } P.expo = this.expoS; this.sfx.space?.(this.indoor);
    this.vm.update(dt, this.wep); this.vm.light(this.sky, this.scene, this.pr, this.sunV, dt); const T = this.torchL; T.intensity = damp(T.intensity, this.torch && p.alive ? 130 : 0, 16, dt); T.position.copy(c).addScaledVector(_f, .3); T.position.y -= .1; T.target.position.copy(c).addScaledVector(_f, 12);
    fx.hurt = damp(fx.hurt, p.alive ? clamp((55 - p.hp) / 80) * .8 : .9, 3.2, dt); fx.low = damp(fx.low, p.alive ? clamp((40 - p.hp) / 40) : 1, 3, dt); fx.ca = damp(fx.ca, this.supp * .005 + clamp(p.shake - .2) * .004, 8, dt); fx.vig = damp(fx.vig, .22 + p.ads * .16 + this.supp * .3, 6, dt); fx.flash = damp(fx.flash, 0, 5, dt); fx.desat = damp(fx.desat, p.alive ? clamp((35 - p.hp) / 60) : .7, 3, dt);
    P.render(this.scene, this.cam, this.vm.scene.visible && !this.cineCam && p.alive ? this.vm.scene : null, this.vm.cam, this.sky, dt); this.sfx.listener?.(this.cam, dt);
  }
  dispose() { this.dead = this.over = true; for (const a of this.actors) a.dispose?.(); this.actors.length = 0; this.combat?.clear(); this.fx?.clear(); this.world?.dispose(); this.scene.traverse((o) => { if (o.isMesh || o.isPoints || o.isInstancedMesh) { o.geometry?.dispose(); } if (o.isLight && o.shadow?.map) o.shadow.map.dispose(); }); this.vm?.rig.dispose(); this.sfx.ambience?.(null); this.pipe.fx.hurt = this.pipe.fx.low = this.pipe.fx.desat = 0; }
}
export { MAPS, LOOK };
