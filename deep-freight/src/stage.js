// The scenes that are not a floor: the dock where the crew gets ready, the inside of the lift, and the shop.
import * as THREE from 'three';
import { THEMES, minus } from './data.js';
import { buyerModel, glitchMat } from './models.js';
import { buildCab, buildDock, buildShop, CAB } from './world.js';
import { itemLook, person } from './view.js';
import { animate, play } from './angler.js';
import { packed } from './sim.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class Stage {
  constructor(view) { this.view = view; this.t = 0; this.pos = V(0, 2, 5); this.look = V(0, 1, 0); this.cam = new THREE.PerspectiveCamera(50, 1, .05, 60); this.sets = {}; this.shift = { x: 0, y: 0 }; this.open = 0; this.shake = 0; }
  set(kind) {
    if (this.sets[kind]) return this.sets[kind]; const scene = new THREE.Scene(), S = this.sets[kind] = { scene, people: new Map() }; scene.environment = this.view.scene.environment; scene.background = new THREE.Color('#0b0606'); const lamp = (c, i, x, y, z, far = 14) => { const l = new THREE.PointLight(c, i, far, 1.7); l.position.set(x, y, z); scene.add(l); return l; };
    if (kind === 'room') { const d = buildDock(); S.pads = d.pads; scene.add(d.g); scene.add(new THREE.HemisphereLight('#fff0d8', '#28504c', .9)); const s = new THREE.DirectionalLight('#ffe6b8', 2.6); s.position.set(-3, 7, 6); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); Object.assign(s.shadow.camera, { left: -7, right: 7, top: 6, bottom: -4 }); s.shadow.normalBias = .03; scene.add(s); lamp('#ff9a5a', 22, 3, 3.6, 1); lamp('#59e0cf', 14, -4, 3, .5); }
    if (kind === 'cab') { S.cab = buildCab(); scene.add(S.cab.g); scene.add(new THREE.HemisphereLight('#fff0d8', '#5a3020', 1)); S.lamp = lamp('#ffd59a', 15, 0, 2.6, 1.5); S.cargo = new THREE.Group(); scene.add(S.cargo); const box = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ roughness: .8 })); m.position.set(x, y, z); S.hall.add(m); return m; }; S.hall = new THREE.Group(); scene.add(S.hall); S.hallFloor = box(3.6, .1, 9, 0, -.06, -4.7); S.hallWalls = [box(.2, 3.2, 9, -1.85, 1.5, -4.7), box(.2, 3.2, 9, 1.85, 1.5, -4.7), box(3.6, .2, 9, 0, 3, -4.7)]; S.hallLow = [box(.06, .9, 9, -1.72, .45, -4.7), box(.06, .9, 9, 1.72, .45, -4.7)]; S.hallEnd = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ color: '#0b0606' })); S.hallEnd.position.set(0, 1.5, -9); S.hall.add(S.hallEnd); lamp('#fff0d0', 12, 0, 2.4, -2.6, 8); }
    if (kind === 'shop') { S.shop = buildShop(); S.shop.g.position.set(0, 0, 0); scene.add(S.shop.g); scene.add(new THREE.HemisphereLight('#ffe9c8', '#5a3a2a', 1.1)); lamp('#ffd9a0', 16, 2.2, 2.6, .8); lamp('#ffd9a0', 16, -2.2, 2.6, .8); const s = new THREE.DirectionalLight('#ffb070', 1.5); s.position.set(1, 4, 5); s.castShadow = true; s.shadow.normalBias = .03; scene.add(s); }
    return S;
  }
  person(S, p, x, z, a, dt, main, size = 1, more) {
    let o = S.people.get(p.id); const room = S === this.sets.room; if (!o) { o = person(null, p); S.scene.add(o.g); o.g.position.set(x, 0, z); o.g.rotation.y = a; S.people.set(p.id, o); if (room) play(o, 'land'); o.hello = room && p.id !== this.me ? .6 : 0; o.ready = p.ready; } person(o, p);
    if (o.hello > 0 && (o.hello -= dt) <= 0) play(o, 'wave'); if (p.ready && !o.ready) play(o, 'salute'); o.ready = p.ready; const k = 1 - Math.exp(-dt * 6); o.g.position.x += (x - o.g.position.x) * k; o.g.position.z += (z - o.g.position.z) * k; o.g.position.y = main || 0; o.g.scale.setScalar(size); o.g.rotation.y += (a - o.g.rotation.y) * k; animate(o, { id: p.id, talk: p.talk, still: !room, ...more }, dt, this.t); o.seen = true; return o;
  }
  act(id, name) { const S = this.sets[this.kind], o = S?.people.get(id); if (o) play(o, name); }
  tidy(S) { for (const [id, o] of S.people) { if (!o.seen) { S.scene.remove(o.g); S.people.delete(id); } o.seen = false; } }
  goCam(p, l, dt, rate, fov) { const k = this.jump ? 1 : 1 - Math.exp(-dt * rate); this.pos.lerp(p, k); this.look.lerp(l, k); this.cam.position.copy(this.pos); this.cam.fov = fov; if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 1.8); if (!this.view.calm) { this.cam.position.x += (Math.random() - .5) * this.shake * .1; this.cam.position.y += (Math.random() - .5) * this.shake * .12; } } this.cam.lookAt(this.look); }
  // cover: how much of the screen a panel hides, so the picture can slide out from under it
  draw(S, dt, cover) { const k = this.jump ? 1 : 1 - Math.exp(-dt * 7); this.jump = false; this.shift.x += (cover.x - this.shift.x) * k; this.shift.y += (cover.y - this.shift.y) * k; const w = innerWidth, h = innerHeight; this.cam.aspect = w / h; if (Math.abs(this.shift.x) + Math.abs(this.shift.y) > 1) this.cam.setViewOffset(w, h, this.shift.x, this.shift.y, w, h); else this.cam.clearViewOffset(); this.cam.updateProjectionMatrix(); this.tidy(S); this.view.r.render(S.scene, this.cam); }
  screen(v) { const q = v.clone().project(this.cam); return { x: (q.x + 1) / 2 * innerWidth, y: (1 - q.y) / 2 * innerHeight, on: q.z < 1 && Math.abs(q.x) < 1.2 }; }
  frame(kind, W, dt, X) {
    this.t += dt; this.me = X.me; if (this.kind !== kind) { this.kind = kind; this.jump = true; } glitchMat.color.setHSL(this.t * .4 % 1, .8, .6); const S = this.set(kind), port = innerWidth < innerHeight, me = W.players.find((p) => p.id === X.me), mates = W.players.filter((p) => p.id !== X.me), cover = X.cover || { x: 0, y: 0 }; this.tags = [];
    if (kind === 'room') {
      const l = me ? [me, ...mates] : mates, spot = [0, -1, 1, 2], gap = port ? .95 : 1.5; const n = l.length, xs = n === 2 ? [-.75, .75] : [0, -1.5, 1.5, 3]; S.pads.forEach((p) => { p.visible = false; }); const off = n === 4 ? -.75 : 0;
      l.forEach((p, i) => { const x = (xs[i] + off) * gap / 1.5, z = i ? -.15 : .25, pad = S.pads[(p.id - 1) % 4]; pad.visible = true; pad.position.set(x, 0, z); this.person(S, p, x, z, -x * .13, dt, .1); this.tags.push([p, V(x, 1.72, z)]); }); void spot;
      this.goCam(V(Math.sin(this.t * .25) * (this.view.calm ? 0 : .12), 1.45, port ? 6.6 : 5.6), V(0, port ? .9 : 1.45, 0), dt, 3, port ? 46 : 46);
    }
    if (kind === 'cab') {
      const R = X.ride, going = R && !R.done, spots = [[-1.32, 2.2, 2.6], [1.32, 2.2, -2.6], [.05, 2.35, Math.PI]]; if (S.key !== X.cargoKey) { S.key = X.cargoKey; S.cargo.clear(); const m = packed(X.cargo) || new Map(); for (const e of X.cargo) { const q = m.get(e.id); if (!q) continue; const o = itemLook(e.it); o.position.set(q.x, q.y, CAB.cargoZ + q.z); o.rotation.y = q.a; S.cargo.add(o); } }
      mates.forEach((p, i) => { const [x, z, a] = spots[i]; const o = this.person(S, p, x, z, R && R.t > 2.35 && R.to && !R.fall ? Math.PI : a, dt, 0, .74, { fall: R?.fall }); if (R?.fall) o.g.position.y = .25 + Math.sin(this.t * 20 + i) * .1; this.tags.push([p, V(x, 1.35, z)]); }); S.cargo.position.y = R?.fall ? .3 : 0;
      const T = THEMES[R?.theme] || THEMES.hotel; if (S.hallT !== T) { S.hallT = T; S.hallFloor.material.color.set(T.floor[1]); S.hallWalls.forEach((m) => m.material.color.set(T.wall)); S.hallLow.forEach((m) => m.material.color.set(T.low)); } const door = R && (R.t > 2.35 && !R.fall && R.to), want = door && R.t > 2.7 ? 1 : 0; this.open += (want - this.open) * Math.min(1, dt * 4); S.cab.setDoors(this.open); S.cab.shaft((R?.to || 0) > (R?.from || 0) ? -this.t : this.t, !!going); S.hall.visible = this.open > .02; S.cargo.visible = !door; S.lamp.color.set(R?.fall && Math.sin(this.t * 14) > 0 ? '#ff4a30' : '#ffd59a');
      const at = R ? Math.round(R.from + (R.to - R.from) * clamp(R.t / 2.7, 0, 1)) : X.depth, txt = R?.fall ? '!!!' : R?.code || minus(at), sub = R ? (R.fall ? 'Falling' : R.code ? 'Off the plans' : R.to > R.from ? 'Going down' : 'Going up') : at ? 'Doors shut' : 'Street level', key = txt + sub; if (S.ind !== key) { S.ind = key; S.cab.indicator(txt, sub, !!R?.fall); } S.cab.strands.forEach((m, i) => { m.visible = i < X.strands; });
      if (R?.fall) this.shake = 1; const bob = going && !this.view.calm ? Math.sin(this.t * 31) * .004 : 0; door ? this.goCam(V(0, 1.75, 4.15), V(0, 1.15, -2), dt, 12, port ? 74 : 56) : this.goCam(V(0, 1.85 + bob, .2), V(0, .8, 3.4), dt, 5, port ? 82 : 66);
    }
    if (kind === 'shop') {
      const s = X.stage, sh = S.shop; for (const [k, m] of Object.entries(sh.luxe)) m.visible = !!X.lux?.[k]; const key = s?.it ? s.it.id + s.it.finish + s.it.value : ''; if (S.showKey !== key) { S.showKey = key; if (S.show) S.show.removeFromParent(); S.show = null; if (s?.it) { const m = itemLook(s.it), b = new THREE.Box3().setFromObject(m), z = b.getSize(V(0, 0, 0)); m.scale.setScalar(Math.min(1.3, .95 / Math.max(z.x, z.y, z.z))); const h = new THREE.Group(); h.add(m); sh.table.add(h); S.show = h; S.pop = 0; } }
      if (S.show) { S.pop = Math.min(1, S.pop + dt * 3.2); const q = S.pop; S.show.scale.setScalar(Math.max(.01, 1 + 2.7 * (q - 1) ** 3 + 1.7 * (q - 1) ** 2)); } sh.table.rotation.y = s?.k === 'rattle' ? Math.sin(this.t * 50) * .12 : sh.table.rotation.y + dt * .7;
      const b = s?.k === 'buyer' || s?.k === 'gone' ? s.b : -1; if (b >= 0 && S.bi !== b) { S.buyer?.removeFromParent(); S.buyer = buyerModel(b); S.buyer.position.set(-.85, 0, -3); S.scene.add(S.buyer); S.bi = b; } if (S.buyer) { const goal = s?.k === 'buyer' ? -.62 : -4.6, z = S.buyer.position; z.z += (goal - z.z) * (1 - Math.exp(-dt * 4)); z.y = Math.abs(Math.sin(z.z * 5)) * .05 * Math.min(1, Math.abs(goal - z.z) * 3); S.buyer.rotation.y = goal < -4 ? Math.PI : Math.sin(this.t * .8) * .08 + .2; if (s?.k === 'buyer') S.buyer.userData.mood?.(1 - s.p / 100); if (z.z < -4.4) { S.buyer.removeFromParent(); S.buyer = null; S.bi = -1; } }
      if (S.was !== s?.k) { S.was = s?.k; if (s?.k === 'sum' && !s.bust && s.total) for (const o of S.people.values()) play(o, 'cheer'); } const l = W.players.length > 1 ? W.players : [], sp = [[-1.25, 1.2, 2.7], [1.25, 1.2, -2.7], [-1.95, 1.05, 2.4], [1.95, 1.05, -2.4]]; l.forEach((p, i) => { const [x, z, a] = sp[i]; this.person(S, p, x, z, a, dt, 0, .62); this.tags.push([p, V(x, 1.15, z)]); });
      this.goCam(V(0, 2.0, port ? 3.6 : 3.1), V(0, port ? 1.2 : 1.05, -.6), dt, 3, port ? 58 : 50);
    }
    this.draw(S, dt, cover);
  }
}
