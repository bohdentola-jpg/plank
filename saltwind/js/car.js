// Car visuals: assembles a baked body (panels, glass, lamps), wheels and cabin; picks the level of detail by distance.
import * as THREE from 'three';
import { U } from './gfx.js';
import { CARS } from './config.js';
import { mat, paintMat, lampMat, merge, M4, V3 } from './mats.js';
import * as WH from './wheels.js';
import * as CB from './cabin.js';
export { merge, M4 };
const b64 = (s, T) => { const a = Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); return new T(a.buffer); };
const data = {}, shared = {}, LAMP = ['drl', 'low', 'tail', 'brake', 'amber'], SOLID = ['#e8e4da', '#0d0f12', '#c8300f', '#e0a90c', '#d9541e', '#6d7a5c'];
const decode = (l) => { const g = new THREE.BufferGeometry(), p = b64(l.p, Int16Array), n = b64(l.n, Int8Array), k = l.v, P = new Float32Array(k * 3), A = new Uint8Array(k); for (let i = 0; i < k * 3; i++) P[i] = p[i] / 32767 * 3; for (let i = 0; i < k; i++) A[i] = Math.max(0, n[i * 4 + 3]) * 2; const C = new Uint8Array(k * 3).fill(255); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(n, 4), 3, 0, true)); g.setAttribute('ao', new THREE.BufferAttribute(A, 1, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 3, true)); g.setIndex(new THREE.BufferAttribute(b64(l.i, l.w === 2 ? Uint16Array : Uint32Array), 1)); g.computeBoundingSphere(); return g; };
export async function loadCar(id, base = 'assets/') { if (data[id]) return data[id]; const j = await (await fetch(`${base}car_${id}.json`)).json(); return data[id] = { meta: j.meta, raw: j.lods, geo: [] }; }
const geos = (id, l) => { const d = data[id]; if (!d.geo[l]) { d.geo[l] = d.raw[l].map((e) => [e.m, decode(e)]); d.raw[l] = null; } return d.geo[l]; };
function sprites() { if (shared.blob) return; const mk = (st) => { const c = new OffscreenCanvas(128, 128), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); st.forEach(([a, b]) => g.addColorStop(a, `rgba(255,255,255,${b})`)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }; shared.flare = mk([[0, 1], [.07, .5], [.3, .10], [1, 0]]); shared.blob = mk([[0, 1], [.5, .72], [.75, .32], [1, 0]]); }
export class CarView {
  /** hero = always full detail; otherwise detail follows the distance to the camera.  force = show one level only */
  constructor(id, paint, hero = false, force) {
    sprites(); const me = data[id].meta; this.id = id; this.meta = me; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.lampU = { value: new THREE.Vector4(.25, 0, 0, 0) }; this.lamp = this.lampU.value; this.own = {}; this.paint = paintMat(paint || CARS[id].paint); this.own.paint = this.paint; this.setPaint(paint || CARS[id].paint); this.own.paint2 = paintMat('#e6e3da', 0); for (const k of LAMP) this.own[k] = lampMat(k, this.lampU);
    this.lods = []; this.only = force ?? (hero ? 0 : -1); this.level = -1; this.show(this.only < 0 ? 2 : this.only);
    const blob = this.blob = new THREE.Mesh(shared.blobG ||= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shared.blobM ||= new THREE.MeshBasicMaterial({ map: shared.blob, color: 0, transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); blob.scale.set((me.L[0] - me.L[1]) * 1.14, 1, 2.35); blob.position.set((me.L[0] + me.L[1]) / 2, .03, 0); blob.renderOrder = 3; this.root.add(blob);
    this.glow = []; for (const s of [-1, 1]) for (const [fr, p] of [[1, me.head], [0, me.tail]]) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: shared.flare, color: fr ? 0xfff2dc : 0xff1408, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 })); o.position.set(p[0], p[1], s * p[2]); o.userData.f = fr; o.renderOrder = 9; this.body.add(o); this.glow.push(o); }
  }
  show(l) {
    if (l === this.level) return; if (this.level >= 0) { const o = this.lods[this.level]; o.body.visible = o.wh.visible = false; } this.level = l; let q = this.lods[l]; if (q) { q.body.visible = q.wh.visible = true; return; }
    const me = this.meta, id = this.id; q = this.lods[l] = { body: new THREE.Group(), wh: new THREE.Group(), wheels: [] }; this.body.add(q.body); this.root.add(q.wh);
    for (const [m, g] of geos(id, l)) { const M = this.own[m] || mat(m), o = new THREE.Mesh(g, M); if (M.transparent) o.renderOrder = m.startsWith('lens') ? 7 : 8; else { o.castShadow = l < 2 || m === 'paint'; o.receiveShadow = true; } q.body.add(o); }
    const cab = CB.makeCabin(id, l); cab.traverse((o) => { o.layers.set(0); }); q.cab = cab; q.body.add(cab);
    for (let i = 0; i < 4; i++) { const f = i < 2, s = i % 2 ? 1 : -1, hub = new THREE.Group(), w = WH.makeWheel(id, f, l, s < 0); hub.position.set(f ? me.xf : me.xr, f ? me.rf : me.rr, s * me.tz); if (s < 0) w.rotation.y = Math.PI; hub.add(w); q.wh.add(hub); q.wheels.push({ hub, w, dir: s, r: f ? me.rf : me.rr }); }
  }
  setPaint(c) { const k = SOLID.includes(c) ? .12 : .8; this.paint.color.set(c); this.paint.metalness = .2 + .45 * k; this.paint.roughness = .40 - .06 * k; }
  /** st: {steer, spin[4], susp[4], w[4], head, brake} */
  pose(st, camPos) {
    const d = camPos ? camPos.distanceTo(this.root.position) : 0; if (this.only < 0) { const l = this.level, k = d < (l === 0 ? 17 : 14) ? 0 : d < (l === 1 ? 75 : 65) ? 1 : 2; if (k !== l) this.show(k); }
    const q = this.lods[this.level]; for (let i = 0; i < 4; i++) { const w = q.wheels[i]; w.hub.position.y = w.r + (st.susp ? st.susp[i] : 0); w.hub.rotation.y = i < 2 ? -st.steer : 0; const u = w.w.userData; if (u.spin) u.spin.rotation.z = -(st.spin[i] || 0) * w.dir; u.blur?.(THREE.MathUtils.clamp((Math.abs(st.w ? st.w[i] : 0) - 28) / 40, 0, 1)); }
    const sw = q.cab.userData.wheel; if (sw) sw.rotation.z = (sw.userData.z0 ??= sw.rotation.z) - st.steer * 3.2;
    this.lamp.set(st.head * 5 + .3, st.head * .7, st.brake * 6, 0); const fx = new V3(1, 0, 0).applyQuaternion(this.root.quaternion), to = camPos ? camPos.clone().sub(this.root.position).normalize().dot(fx) : 0; for (const g of this.glow) { const k = g.userData.f ? Math.max(0, to) ** 2 * st.head * .9 : Math.max(0, -to) * (st.brake * .45 + st.head * .10); g.material.opacity = k * (.3 + .7 * U.uNight.value); g.scale.setScalar(g.userData.f ? 1.7 : .95); g.visible = k > .01; }
  }
  /** hides the driver when the camera sits in their seat */
  cockpit(on) { const d = this.lods[this.level].cab.userData.driver; if (d) d.visible = !on; }
  dispose() { this.root.removeFromParent(); for (const m of Object.values(this.own)) m.dispose(); for (const g of this.glow) g.material.dispose(); }
}
