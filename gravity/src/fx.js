// Sparks, smoke, fire, debris, ribbons, shock rings and the glowing ball.
import * as T from './three.js';
import { V, clamp, perp } from './util.js';
import { glowTexture } from './gfx.js';
import { roundedBox, merge } from './worldview.js';

const N = 3200, ND = 260;
export class Fx {
  constructor(scene, world) {
    this.scene = scene; this.w = world; this.head = 0; this.sm = world.newSample();
    this.p = Array.from({ length: N }, () => ({ l: 0, m: 1, p: V(), v: V(), g: 0, dr: 1, s: 1, e: 0, c: new T.Color() }));
    const g = this.g = new T.BufferGeometry(); this.aP = new Float32Array(N * 3); this.aC = new Float32Array(N * 4); this.aS = new Float32Array(N);
    g.setAttribute('position', new T.BufferAttribute(this.aP, 3)); g.setAttribute('aC', new T.BufferAttribute(this.aC, 4)); g.setAttribute('aS', new T.BufferAttribute(this.aS, 1));
    this.pts = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { h: { value: 800 } },
      vertexShader: 'attribute vec4 aC; attribute float aS; varying vec4 c; uniform float h; void main(){ c=aC; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=min(aS*h/max(-mv.z,0.1),240.0); }',
      fragmentShader: 'varying vec4 c; void main(){ float d=length(gl_PointCoord-0.5)*2.0; float a=smoothstep(1.0,0.15,d); gl_FragColor=vec4(c.rgb*a,c.a*a); }' }));
    this.pts.frustumCulled = false; scene.add(this.pts);
    this.dm = new T.InstancedMesh(roundedBox(0.5, 0.5, 0.5, 0.08, 1), new T.MeshStandardMaterial({ roughness: 0.7 }), ND); this.dm.frustumCulled = false; this.dm.castShadow = true;
    this.deb = Array.from({ length: ND }, () => ({ l: 0, p: V(), v: V(), q: new T.Quaternion(), w: V(), s: V(1, 1, 1) })); this.dh = 0;
    this.dm.instanceColor = new T.InstancedBufferAttribute(new Float32Array(ND * 3).fill(1), 3); const z = new T.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < ND; i++) this.dm.setMatrixAt(i, z); scene.add(this.dm);
    this.rings = Array.from({ length: 8 }, () => { const m = new T.Mesh(new T.RingGeometry(0.9, 1, 56), new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); m.visible = false; scene.add(m); return { m, t: 9, d: 1, r: 1, c: new T.Color() }; });
    this.trails = new Map();
    this.ball = new BallView(scene);
  }
  /** One particle. e: 0 = smoke (alpha), 1 = light (additive). */
  puff(pos, vel, color, size, life, e = 1, g = 0, dr = 1.5) {
    const q = this.p[this.head = (this.head + 1) % N]; q.p.copy(pos); q.v.copy(vel); q.c.set(color); q.s = size; q.l = q.m = life; q.e = e; q.g = g; q.dr = dr; return q;
  }
  burst(pos, n, color, sp, size, life, o = {}) {
    for (let i = 0; i < n; i++) { _v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(sp * (0.3 + Math.random() * 0.8)); if (o.up) _v.addScaledVector(o.up, sp * (o.lift ?? 0.6)); if (o.vel) _v.addScaledVector(o.vel, 0.4); this.puff(pos, _v, Array.isArray(color) ? color[i % color.length] : color, size * (0.6 + Math.random() * 0.8), life * (0.6 + Math.random() * 0.7), o.e ?? 1, o.g ?? 0, o.dr ?? 1.5); }
  }
  dust(pos, up, n, col = '#cbb9a8') { this.burst(pos, n, col, 3.2, 1.1, 0.7, { e: 0, up, lift: 0.3, dr: 3 }); }
  ring(pos, n, color, r, d = 0.5) { const k = this.rings.reduce((a, b) => (b.t / b.d > a.t / a.d ? b : a)); k.t = 0; k.d = d; k.r = r; k.c.set(color); k.m.position.copy(pos); k.m.quaternion.setFromUnitVectors(V(0, 0, 1), n); k.m.visible = true; }
  shatter(prim, vel) {
    const c = new T.Color(prim.look.c), h = prim.half || V(1, 1, 1), n = 46;
    for (let i = 0; i < n; i++) { const q = this.deb[this.dh = (this.dh + 1) % ND]; q.p.set((Math.random() * 2 - 1) * h.x, (Math.random() * 2 - 1) * h.y, (Math.random() * 2 - 1) * h.z).applyQuaternion(prim.quat).add(prim.pos); q.v.copy(vel).multiplyScalar(0.35 + Math.random() * 0.75).add(_v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(13)); q.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(14); const s = 0.25 + Math.random() * 0.85; q.s.set(s, s * (0.5 + Math.random() * 0.7), s); q.l = 3.5 + Math.random() * 2; this.dm.setColorAt(this.dh, _c.copy(c).multiplyScalar(0.7 + Math.random() * 0.6)); }
    this.dm.instanceColor.needsUpdate = true; this.burst(prim.pos, 26, '#d8c8b8', 7, 2.4, 0.9, { e: 0, dr: 3 }); this.burst(prim.pos, 20, ['#ffd08a', '#ffffff'], 14, 0.24, 0.5);
  }
  tileDrop(pos, col) { this.burst(pos, 10, col, 4, 1.4, 0.8, { e: 0, dr: 2 }); this.burst(pos, 6, '#ff7a3a', 6, 0.3, 0.6); }
  confetti(pos, up, cols) { for (let i = 0; i < 160; i++) { _v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(17).addScaledVector(up, 14 + Math.random() * 9); this.puff(pos, _v, cols[i % cols.length], 0.24, 2.6 + Math.random() * 1.5, 0, 7, 1.7); } }

  /** Ribbon trail keyed by id. Call every frame while it should grow. */
  trail(id, pos, up, color, width = 0.35, len = 26, k = 1) {
    let t = this.trails.get(id);
    if (!t) { const g = new T.BufferGeometry(), n = 40; g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('a', new T.BufferAttribute(new Float32Array(n * 2), 1)); const ix = []; for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix);
      const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color() }, k: { value: 1 } }, vertexShader: 'attribute float a; varying float v; void main(){ v=a; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'varying float v; uniform vec3 c; uniform float k; void main(){ gl_FragColor=vec4(c*v*v*k*0.9,1.0); }' })); m.frustumCulled = false; this.scene.add(m); this.trails.set(id, t = { m, pts: [], n }); }
    t.live = 3; t.len = Math.min(len, t.n); t.width = width; t.m.material.uniforms.c.value.set(color); t.m.material.uniforms.k.value = k;
    const l = t.pts[0]; if (l && l.p.distanceToSquared(pos) > 90) t.pts.length = 0;
    t.pts.unshift({ p: pos.clone(), u: up.clone() }); if (t.pts.length > t.len) t.pts.length = t.len;
  }

  update(dt, cam, h) {
    this.pts.material.uniforms.h.value = h * 0.9;
    const { aP, aC, aS } = this;
    for (let i = 0; i < N; i++) {
      const q = this.p[i]; if (q.l <= 0) { if (aS[i] !== 0) aS[i] = 0; continue; }
      q.l -= dt; const k = clamp(q.l / q.m); q.v.multiplyScalar(Math.max(0, 1 - q.dr * dt)); if (q.g) { q.v.addScaledVector(this.gUp || UP, -q.g * dt); } q.p.addScaledVector(q.v, dt);
      aP[i * 3] = q.p.x; aP[i * 3 + 1] = q.p.y; aP[i * 3 + 2] = q.p.z; const a = q.e ? k * 1.1 : k * 0.42; const f = q.g ? Math.min(1, k * 3) : a; aC[i * 4] = q.c.r * f; aC[i * 4 + 1] = q.c.g * f; aC[i * 4 + 2] = q.c.b * f; aC[i * 4 + 3] = q.e ? 0 : f; aS[i] = q.l > 0 ? q.s * (q.e || q.g ? 0.4 + 0.6 * k : 1.6 - 0.8 * k) : 0;
    }
    for (const k in this.g.attributes) this.g.attributes[k].needsUpdate = true;
    let any = false;
    for (let i = 0; i < ND; i++) { const q = this.deb[i]; if (q.l <= 0) continue; any = true; q.l -= dt; this.w.sample(q.p, this.sm); const r = q.s.x * 0.4; q.v.addScaledVector(this.sm.up, -this.w.gAt(this.sm.d) * dt); q.p.addScaledVector(q.v, dt); if (this.sm.d < r) { q.p.addScaledVector(this.sm.n, r - this.sm.d); const vn = q.v.dot(this.sm.n); if (vn < 0) q.v.addScaledVector(this.sm.n, -1.35 * vn); q.v.multiplyScalar(1 - 4 * dt); q.w.multiplyScalar(1 - 4 * dt); } _q.setFromEuler(_e.set(q.w.x * dt, q.w.y * dt, q.w.z * dt)); q.q.premultiply(_q); _s.copy(q.s).multiplyScalar(clamp(q.l * 1.5)); _m.compose(q.p, q.q, _s); this.dm.setMatrixAt(i, _m); }
    if (any) this.dm.instanceMatrix.needsUpdate = true;
    for (const r of this.rings) { if (r.t > r.d) { r.m.visible = false; continue; } r.t += dt; const k = clamp(r.t / r.d); r.m.scale.setScalar(r.r * (0.15 + 0.85 * (1 - (1 - k) ** 3))); r.m.material.color.copy(r.c).multiplyScalar((1 - k) * 1.1); }
    for (const [, t] of this.trails) {
      if (--t.live < 0) t.pts.splice(-2, 2); t.m.visible = t.pts.length > 1; if (!t.m.visible) continue;
      const P = t.m.geometry.attributes.position.array, A = t.m.geometry.attributes.a.array, L = t.pts.length;
      for (let i = 0; i < t.n; i++) { const j = Math.min(i, L - 1), a = t.pts[j], b = t.pts[Math.min(j + 1, L - 1)], c = t.pts[Math.max(j - 1, 0)]; _v.copy(c.p).sub(b.p); _x.copy(cam).sub(a.p); _v.cross(_x); if (_v.lengthSq() < 1e-8) _v.copy(a.u); _v.normalize().multiplyScalar(t.width * (1 - j / L * 0.8)); P[i * 6] = a.p.x + _v.x; P[i * 6 + 1] = a.p.y + _v.y; P[i * 6 + 2] = a.p.z + _v.z; P[i * 6 + 3] = a.p.x - _v.x; P[i * 6 + 4] = a.p.y - _v.y; P[i * 6 + 5] = a.p.z - _v.z; A[i * 2] = A[i * 2 + 1] = i < L ? 1 - j / L : 0; }
      t.m.geometry.attributes.position.needsUpdate = t.m.geometry.attributes.a.needsUpdate = true;
    }
  }
}

/** Glowing ball, its light, the predicted flight ribbon and the landing marker. */
export class BallView {
  constructor(scene) {
    const g = new T.SphereGeometry(0.24, 20, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i) / 0.24; const k = 1 - 0.32 * z * z; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, z * 0.4); } g.computeVertexNormals();
    this.m = new T.Mesh(g, new T.MeshBasicMaterial({ color: new T.Color('#ffb03a').multiplyScalar(2.6) })); scene.add(this.m);
    const l = []; for (const z of [-0.2, 0.2]) l.push([new T.TorusGeometry(0.195, 0.022, 6, 20), new T.Matrix4().makeTranslation(0, 0, z)]); for (let i = -2; i <= 2; i++) l.push([new T.BoxGeometry(0.1, 0.02, 0.02), new T.Matrix4().makeTranslation(0, 0.235 - Math.abs(i) * 0.006, i * 0.06)]);
    this.m.add(new T.Mesh(merge(l), new T.MeshBasicMaterial({ color: new T.Color('#ffffff').multiplyScalar(3) })));
    this.glow = new T.Sprite(new T.SpriteMaterial({ map: glowTexture(), color: new T.Color('#ff9a2a').multiplyScalar(0.8), blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); scene.add(this.glow);
    this.light = new T.PointLight('#ffa84a', 60, 26, 1.7); scene.add(this.light);
    this.mark = new T.Mesh(new T.RingGeometry(0.72, 1, 48), new T.MeshBasicMaterial({ color: new T.Color('#ffd84a').multiplyScalar(2.2), transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); scene.add(this.mark);
    this.beam = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 1, 6), new T.MeshBasicMaterial({ color: '#ffd84a', transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false })); scene.add(this.beam);
    this.ln = new T.Line(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(41 * 3), 3)), new T.LineDashedMaterial({ color: new T.Color('#ffd84a').multiplyScalar(1.4), transparent: true, opacity: 0.55, dashSize: 0.9, gapSize: 0.6, depthWrite: false })); this.ln.frustumCulled = false; scene.add(this.ln); this.path = null; this.spin = 0;
  }
  update(b, pos, w, dt, t, dark) {
    this.m.visible = this.glow.visible = !b.hide; if (b.hide) { this.light.intensity = 0; this.mark.visible = this.beam.visible = this.ln.visible = false; return; }
    this.m.position.copy(pos); this.glow.position.copy(pos); const fly = b.state === 'pass';
    this.glow.scale.setScalar((fly ? 3.6 : 2.1) + Math.sin(t * 9) * 0.15); this.light.position.copy(pos).addScaledVector(b.up || UP, 0.7); this.light.intensity = (fly ? 90 : 55) * (dark ? 5 : 1); this.light.distance = dark ? 48 : 26;
    if (b.vel.lengthSq() > 4 && b.state !== 'held') { _q.setFromUnitVectors(_x.set(0, 0, 1), _v.copy(b.vel).normalize()); this.spin += dt * 22; _q2.setFromAxisAngle(_x, this.spin); this.m.quaternion.copy(_q).multiply(_q2); }
    this.mark.visible = this.beam.visible = this.ln.visible = fly;
    if (fly && b.path) {
      const s = w.sample(b.end, this.sm ||= w.newSample()); this.mark.position.copy(b.end).addScaledVector(s.n, -s.d + 0.12); this.mark.quaternion.setFromUnitVectors(_x.set(0, 0, 1), s.n); const u = clamp(b.t / b.T); this.mark.scale.setScalar(1.1 + (1 - u) * 3.2);
      this.beam.position.copy(b.end).addScaledVector(s.n, -s.d / 2); this.beam.quaternion.setFromUnitVectors(UP, s.n); this.beam.scale.set(1, Math.max(0.1, s.d), 1); this.beam.visible = s.d > 2.4;
      if (this.path !== b.path) { this.path = b.path; const P = this.ln.geometry.attributes.position; for (let i = 0; i <= 40; i++) { b.path.at(i / 40, _v); P.setXYZ(i, _v.x, _v.y, _v.z); } P.needsUpdate = true; this.ln.computeLineDistances(); }
    }
  }
}
const UP = V(0, 1, 0), _v = V(), _x = V(), _s = V(), _c = new T.Color(), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _e = new T.Euler(), _m = new T.Matrix4();
