// Sparks, dust, confetti, upgrade sparkles. Pools of instances, no allocation while driving.
import * as THREE from 'three';

const R = (a = 1) => (Math.random() - .5) * 2 * a, up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), q = new THREE.Quaternion(), M = new THREE.Matrix4(), S = new THREE.Vector3(), P = new THREE.Vector3();

class Pool {
  constructor(scene, n, geo, mat) { this.n = n; this.m = new THREE.InstancedMesh(geo, mat, n); this.m.frustumCulled = false; this.a = Array.from({ length: n }, () => ({ t: 1, life: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 1, r: new THREE.Euler(), w: 0 })); this.i = 0; M.makeScale(0, 0, 0); for (let i = 0; i < n; i++) this.m.setMatrixAt(i, M); scene.add(this.m); this.live = 0; }
  spawn(color) { const o = this.a[this.i]; if (color !== undefined) { this.m.setColorAt(this.i, color); this.m.instanceColor.needsUpdate = true; } this.i = (this.i + 1) % this.n; o.t = 0; this.live = 2; return o; }
  each(dt, f) { if (this.live <= 0) return; let any = false; for (let i = 0; i < this.n; i++) { const o = this.a[i]; if (o.t >= 1) { M.makeScale(0, 0, 0); this.m.setMatrixAt(i, M); continue; } any = true; o.t += dt / o.life; f(o); this.m.setMatrixAt(i, M); } if (!any) this.live--; this.m.instanceMatrix.needsUpdate = true; }
}

export class FX {
  constructor(scene) {
    const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.25, 'rgba(255,220,140,.75)'); r.addColorStop(1, 'rgba(255,150,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
    this.sparks = new Pool(scene, 260, new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }));
    this.dust = new Pool(scene, 60, new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: .55, depthWrite: false }));
    this.paper = new Pool(scene, 320, new THREE.PlaneGeometry(.34, .22), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, fog: false }));
    const plus = new THREE.Shape([[-1, -3], [1, -3], [1, -1], [3, -1], [3, 1], [1, 1], [1, 3], [-1, 3], [-1, 1], [-3, 1], [-3, -1], [-1, -1]].map(p => new THREE.Vector2(p[0] / 6, p[1] / 6)));
    this.pluses = new Pool(scene, 40, new THREE.ShapeGeometry(plus), new THREE.MeshBasicMaterial({ color: 0xffd531, side: THREE.DoubleSide, fog: false }));
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false })); this.glow.renderOrder = 5; this.glow.scale.setScalar(0); scene.add(this.glow); this.gl = 0;
    this.cs = [0xfff6cf, 0xffe08a, 0xffc24a, 0xffa53a].map(c => new THREE.Color(c)); this.cp = [0xff4f8f, 0xffd23e, 0x4fd6ff, 0x8cf05a, 0xa77bff, 0xffffff].map(c => new THREE.Color(c)); this.g = new THREE.Color(0xffffff);
  }
  spark(x, y, z, vel, n = 6, pow = 7) {
    for (let i = 0; i < n; i++) { const o = this.sparks.spawn(this.cs[i & 3]); o.life = .45 + Math.random() * .65; o.p.set(x + R(.4), y + .1, z + R(.4)); o.v.set(vel[0] * .55 + R(pow), vel[1] * .3 + Math.random() * pow, vel[2] * .55 + R(pow)); o.s = .035 + Math.random() * .055; }
    this.glow.position.set(x, y + .25, z); this.gl = Math.min(.55, this.gl + n / 90);
  }
  puff(x, y, z, n = 4, s = .5, c = this.g) { for (let i = 0; i < n; i++) { const o = this.dust.spawn(c); o.life = .5 + Math.random() * .45; o.p.set(x + R(.6), y + .15, z + R(.6)); o.v.set(R(1.6), .8 + Math.random() * 1.4, R(1.6)); o.s = s * (.45 + Math.random() * .6); } }
  confetti(x, y, z, n = 120, pow = 11, size = 1) { for (let i = 0; i < n; i++) { const o = this.paper.spawn(this.cp[i % 6]); o.life = 2.2 + Math.random() * 1.6; o.p.set(x + R(.5), y, z + R(.5)); o.v.set(R(pow * .7), pow * (.5 + Math.random() * .8), R(pow * .7)); o.r.set(R(3), R(3), R(3)); o.w = 4 + Math.random() * 9; o.s = size * (.8 + Math.random() * .7); } }
  plus(x, y, z, n = 8, spread = 1) { for (let i = 0; i < n; i++) { const o = this.pluses.spawn(); o.life = .45 + Math.random() * .35; o.p.set(x + R(spread), y + Math.random() * .8, z + R(spread)); o.v.set(R(.8), 1.4 + Math.random() * 1.8, R(.8)); o.s = .16 + Math.random() * .22; } }
  flash(x, y, z, k = 1) { this.glow.position.set(x, y, z); this.gl = k; this.wide = 3.2; }
  update(dt) {
    this.sparks.each(dt, o => { o.v.y -= 15 * dt; o.p.addScaledVector(o.v, dt); const sp = o.v.length(); v.copy(o.v).divideScalar(sp || 1); q.setFromUnitVectors(up, v); const k = 1 - o.t * o.t; M.compose(o.p, q, S.set(o.s * k, o.s * (1.6 + sp * .28) * k, o.s * k)); });
    this.dust.each(dt, o => { o.p.addScaledVector(o.v, dt); o.v.multiplyScalar(1 - 1.8 * dt); const k = o.s * Math.sin(Math.min(1, o.t * 1.1 + .12) * Math.PI); M.compose(o.p, q.identity(), S.set(k, k, k)); });
    this.paper.each(dt, o => { o.v.y -= 9 * dt; o.v.multiplyScalar(1 - 1.7 * dt); o.p.addScaledVector(o.v, dt); o.r.x += o.w * dt; o.r.y += o.w * .7 * dt; const k = o.s * Math.min(1, (1 - o.t) * 5); M.compose(o.p, q.setFromEuler(o.r), S.set(k, k, k)); });
    this.pluses.each(dt, o => { o.p.addScaledVector(o.v, dt); const k = o.s * Math.min(1, (1 - o.t) * 2.5); M.compose(o.p, this.face || q.identity(), S.set(k, k, k)); });
    this.gl *= Math.exp(-7 * dt); if (this.gl < .05) this.wide = 1; this.glow.scale.setScalar(this.gl > .02 ? (1 + this.gl * 2.4) * (this.wide || 1) : 0); this.glow.material.opacity = this.gl * .8;
  }
}
