// Turns a stadium's primitives into a dressed scene: meshes, sky, stands, crowd, light.
import * as T from './three.js';
import { V, clamp, rng, smooth } from './util.js';
import { surface, fieldUniforms } from './surface.js';
import { makeSky, bakeEnv, SKIES, glowTexture, NOISE } from './gfx.js';

/** Box with rounded edges; vertices are concentrated at the corners. */
export function roundedBox(hx, hy, hz, r, k = 2) {
  const n = 2 * k + 1, g = new T.BoxGeometry(2, 2, 2, n, n, n), p = g.attributes.position, nm = g.attributes.normal, v = V(), c = V();
  const map = (t, h) => { const i = Math.round((t + 1) / 2 * n); return i <= k ? -h + r * (i / k) : h - r * ((n - i) / k); };
  for (let i = 0; i < p.count; i++) {
    v.set(map(p.getX(i), hx), map(p.getY(i), hy), map(p.getZ(i), hz));
    c.set(clamp(v.x, -hx + r, hx - r), clamp(v.y, -hy + r, hy - r), clamp(v.z, -hz + r, hz - r));
    v.sub(c); if (v.lengthSq() > 1e-9) { v.normalize(); nm.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r); }
    p.setXYZ(i, v.x + c.x, v.y + c.y, v.z + c.z);
  }
  return g;
}
export function merge(list) { // [geometry, matrix?]
  const P = [], N = [], I = []; let o = 0;
  for (const [g0, m] of list) {
    const g = m ? g0.clone().applyMatrix4(m) : g0; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array);
    if (g.index) for (const i of g.index.array) I.push(i + o); else for (let i = 0; i < g.attributes.position.count; i++) I.push(i + o);
    o += g.attributes.position.count;
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}
const M = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(sx, sy, sz));
const envCache = new Map();

export class WorldView {
  constructor(gfx, stadium, opt = {}) {
    this.gfx = gfx; this.st = stadium; this.w = stadium.world; const L = this.look = stadium.look;
    const sc = this.scene = new T.Scene(), S = this.S = SKIES[L.sky]; this.t = 0; this.excite = 0.2; this.anim = [];
    this.fu = fieldUniforms(); const f = stadium.field;
    this.fu.uKind.value = f.kind; this.fu.uL.value = f.L || 50; this.fu.uCap.value = f.cap || 0.3; this.fu.uW.value = f.width; this.fu.uField.value = opt.noField ? 0 : 1; this.fu.uGlow.value = L.dark ? 1.5 : 1;
    if (opt.colors) { this.fu.uA.value.set(opt.colors[0]); this.fu.uB.value.set(opt.colors[1]); }
    this.sky = makeSky(L.sky, L.sun); sc.add(this.sky);
    if (!envCache.has(L.sky)) envCache.set(L.sky, bakeEnv(gfx, L.sky, L.sun)); sc.environment = envCache.get(L.sky);
    if (L.fog) sc.fog = new T.FogExp2(new T.Color(S.fog), L.fog);
    this.hemi = new T.HemisphereLight(S.sky, S.gnd, S.amb * (L.dark ? 0.32 : 0.95)); sc.add(this.hemi);
    const d = this.sun = new T.DirectionalLight(S.key, S.keyI * (L.dark ? 0.12 : 0.82)); d.castShadow = true; d.shadow.mapSize.set(2048, 2048);
    const c = d.shadow.camera; c.left = c.bottom = -36; c.right = c.top = 36; c.near = 1; c.far = 150; d.shadow.bias = -0.0006; d.shadow.normalBias = 0.05; sc.add(d, d.target);
    this.sunDir = V(...L.sun).normalize();
    this.meshes = new Map();
    for (const p of this.w.prims) this.addPrim(p);
    this.dress();
  }

  addPrim(p) {
    const L = p.look, indoor = this.look.indoor, seed = p.id * 7.3; let g, m, side;
    if (p.type === 'grid') return this.addGrid(p);
    if (p.type === 'sphere') g = new T.SphereGeometry(p.R, 96, 64);
    else if (p.type === 'hollow') { g = new T.SphereGeometry(p.R, 128, 80); side = T.BackSide; }
    else if (p.type === 'tube') { g = new T.CylinderGeometry(p.R, p.R, (L.L || 50) * 2, 72, 30, true); g.rotateZ(Math.PI / 2); side = T.BackSide; }
    else if (p.type === 'rev') {
      const r = p.r, pts = [], inn = p.R - p.hw, out = p.R + p.hw, h = p.hh, K = 4;
      const arc = (cx, cy, a0) => { for (let i = 0; i <= K; i++) { const a = a0 + i / K * Math.PI / 2; pts.push(new T.Vector2(Math.max(0, cx + Math.cos(a) * r), cy + Math.sin(a) * r)); } };
      if (p.R > 0) { arc(inn + r, -h + r, Math.PI); arc(out - r, -h + r, -Math.PI / 2); arc(out - r, h - r, 0); arc(inn + r, h - r, Math.PI / 2); pts.push(pts[0].clone()); }
      else { pts.push(new T.Vector2(0, -h)); arc(out - r, -h + r, -Math.PI / 2); arc(out - r, h - r, 0); pts.push(new T.Vector2(0, h)); }
      g = new T.LatheGeometry(pts, p.R > 40 ? 180 : 72);
      if (p.R === 0 && L.s === 'island') g = merge([[g], [new T.ConeGeometry(p.hw * 0.86, p.hw * 1.1, 9, 3), M(0, -p.hh - p.hw * 0.42, 0, Math.PI, 0, 0)]]);
    } else g = roundedBox(p.half.x, p.half.y, p.half.z, Math.max(p.r, 0.05));
    m = new T.Mesh(g, surface(L, this.fu, { side, seed, round: p.type === 'sphere' || p.type === 'hollow' }));
    m.position.copy(p.pos); m.quaternion.copy(p.quat);
    m.receiveShadow = true; m.castShadow = !(indoor && !p.breakable) && p.type !== 'hollow' && p.type !== 'tube';
    this.scene.add(m); this.meshes.set(p.id, m); p.mesh = m;
    if (p.breakable) p.changed = true;
  }

  addGrid(p) {
    const n = p.nx * p.nz, c = p.cell, g = new T.BoxGeometry(c, p.hh * 2, c);
    const st = new T.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('aSt', st);
    const m = new T.InstancedMesh(g, surface(p.look, this.fu, { tiles: true, cell: c, odd: false }), n);
    m.position.copy(p.pos); m.receiveShadow = m.castShadow = true; m.frustumCulled = false;
    const last = new Int8Array(n).fill(-1), drop = new Float32Array(n), X = new T.Matrix4();
    this.scene.add(m);
    this.anim.push((dt) => {
      let dirty = false;
      for (let i = 0; i < n; i++) {
        const s = p.state[i], fall = s >= 3 && drop[i] < 60 && last[i] !== -1;
        if (s === last[i] && !fall && !(s < 3 && drop[i] > 0)) continue;
        if (last[i] === -1 && s >= 3) drop[i] = 99;
        const x = (i % p.nx + 0.5) * c - p.nx * c / 2, z = (((i / p.nx) | 0) + 0.5) * c - p.nz * c / 2;
        if (s >= 3) drop[i] += dt * (4 + drop[i] * 2.6); else drop[i] = 0;
        const k = drop[i] >= 60 ? 0 : 1;
        X.makeRotationFromEuler(new T.Euler(drop[i] * 0.05 * ((i % 3) - 1), 0, drop[i] * 0.04 * ((i % 5) - 2))); X.scale(V(k, k, k)); X.setPosition(x, -drop[i], z);
        m.setMatrixAt(i, X); st.array[i] = s >= 3 ? (p.ice ? 1 : 2) : s; last[i] = s; dirty = true;
      }
      if (dirty) { m.instanceMatrix.needsUpdate = true; st.needsUpdate = true; }
    });
  }

  /* ------------------------------------------------------------- dressing */
  dress() {
    const L = this.look, sc = this.scene, r = rng(9);
    if (L.stands) for (const [x, y, z, len, , tiers] of L.stands) if (L.level === undefined) this.stand(V(x, y, z), V(x, y - 14, 0), V(0, 1, 0), len, 3);
    if (L.level) { for (let i = 0; i < 2; i++) for (const s of L.level > 1 ? [1, -1] : [1]) { if (i && L.level < 3) continue; this.stand(V(0, 2 + i * 13 + (s < 0 ? 22 : 11), s * (42 + i * 8)), V(0, 0, 0), V(0, 1, 0), 70, 1 + L.level); } }
    if (L.orbitStands) this.orbit(L.orbitStands);
    for (const p of this.w.pads) this.pad(p);
    if (L.lamps) for (const [x, z] of [[-40, 20], [38, 20], [-44, -20], [44, -20]]) this.lamp(x, z, L.level || 0);
    if (L.skyline) this.skyline();
    if (L.rails) this.rails();
    if (L.water !== undefined) {
      const w = new T.Mesh(new T.PlaneGeometry(600, 600), new T.MeshStandardMaterial({ color: '#0a3a5c', roughness: 0.08, metalness: 0.2 })); w.rotation.x = -Math.PI / 2; w.position.y = L.water; sc.add(w);
      this.peaks();
    }
    if (L.coreLight) { const p = new T.PointLight('#ffb468', 5200, 0, 2); sc.add(p); this.glow(V(), 34, '#ff9a3c', 0.3); this.anim.push(() => { p.intensity = 2600 + Math.sin(this.t * 2) * 250; }); }
    if (L.wellLight) { for (const [x, y, z, c] of [[22, 0, 0, '#ff9a5a'], [-22, 0, 0, '#5ac8ff'], [0, 22, 0, '#ffffff'], [0, -22, 0, '#c07aff']]) { const p = new T.PointLight(c, 420, 0, 2); p.position.set(x, y, z); sc.add(p); this.glow(p.position, 6, c, 0.9); } }
    if (L.tubeLights) for (let i = -2; i <= 2; i++) { const p = new T.PointLight(i % 2 ? '#ffb36a' : '#7fe8d8', 300, 60, 2); p.position.set(i * 20, 0, 0); if (this.w.prims.length > 5 && this.st.id === 'vault') p.position.y = 9; sc.add(p); this.glow(p.position, 4, i % 2 ? '#ffb36a' : '#7fe8d8', 0.9); }
    if (L.dark) this.beacons();
    if (L.city) L.city(this);
  }

  glow(pos, size, color, k = 1) {
    const s = new T.Sprite(new T.SpriteMaterial({ map: glowTexture(), color: new T.Color(color).multiplyScalar(k * 1.6), blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
    s.position.copy(pos); s.scale.setScalar(size); this.scene.add(s); return s;
  }

  crowdMesh(n) {
    if (!this.crowdGeo) this.crowdGeo = merge([[new T.CapsuleGeometry(0.26, 0.5, 2, 6), M(0, 0.5, 0)], [new T.SphereGeometry(0.21, 6, 5), M(0, 1.12, 0)], [new T.BoxGeometry(0.1, 0.5, 0.1), M(-0.33, 0.9, 0.05, 0, 0, 0.4)], [new T.BoxGeometry(0.1, 0.5, 0.1), M(0.33, 0.9, 0.05, 0, 0, -0.4)]]);
    if (!this.crowdMat) {
      this.cu = { uT: this.fu.uT, uEx: { value: 0.2 } };
      this.crowdMat = new T.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.10 });
      this.crowdMat.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, this.cu);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT,uEx;').replace('#include <begin_vertex>', `#include <begin_vertex>
          float ph=fract(sin(float(gl_InstanceID)*12.9898)*43758.5); float ju=max(0.0,sin(uT*(7.0+ph*4.0)+ph*40.0))*uEx; transformed.y+=ju*0.9*step(ph,0.35+uEx); if(position.y>0.75&&abs(position.x)>0.2) transformed.y+=uEx*0.45*step(0.4,ph);`);
      };
    }
    const m = new T.InstancedMesh(this.crowdGeo, this.crowdMat, n); m.frustumCulled = true; return m;
  }

  /** A curved, tiered bank of seats facing `look`, with a crowd in it. */
  stand(pos, look, up, len, tiers, bend = 0) {
    const g = new T.Group(), rows = 5, deep = 1.5, rise = 1.0, r = rng((pos.x * 13 + pos.z * 7 + 900) | 0);
    const zv = look.clone().sub(pos); zv.addScaledVector(up, -zv.dot(up)).normalize(); const xv = V().crossVectors(up, zv);
    g.matrixAutoUpdate = false; g.matrix.makeBasis(xv, up, zv).setPosition(pos);
    const boxes = [], seats = [], team = [this.fu.uA.value, this.fu.uB.value], pal = ['#f7e6c8', '#e8505b', '#5ad1c8', '#ffd45a', '#8f7af0', '#ffffff', '#2f3b66', '#ff9f68'];
    const bz = (x) => -bend * (1 - Math.cos(x / len * 2)) * len;
    for (let t = 0; t < tiers; t++) for (let k = 0; k < rows; k++) {
      const y = t * (rows * rise + 3.2) + k * rise, z = -(t * (rows * deep * 0.8 + 1.5) + k * deep);
      const seg = 6; for (let s = 0; s < seg; s++) { const x = (s + 0.5) / seg * len - len / 2; boxes.push([new T.BoxGeometry(len / seg + 0.05, 0.5 + (k === 0 ? 1.2 : 0), deep), M(x, y - (k === 0 ? 0.6 : 0), z + bz(x))]); }
      for (let x = -len / 2 + 0.6; x < len / 2 - 0.4; x += 1.05) if (r() < 0.86) seats.push([x, y + 0.22, z + bz(x), r()]);
    }
    const base = new T.Mesh(merge(boxes), new T.MeshStandardMaterial({ color: '#4a5578', roughness: 0.7 })); g.add(base);
    const m = this.crowdMesh(seats.length), X = new T.Matrix4(), c = new T.Color();
    seats.forEach(([x, y, z, k], i) => { X.makeScale(1, 0.9 + k * 0.25, 1); X.setPosition(x, y, z); m.setMatrixAt(i, X); m.setColorAt(i, k < 0.5 ? c.copy(team[(x > 0) ^ (k < 0.08) ? 1 : 0]) : c.set(pal[(k * 1000 | 0) % pal.length])); });
    g.add(m);
    const H = tiers * (rows * rise + 3.2);
    const trim = new T.Mesh(new T.BoxGeometry(len, 0.3, 0.3), new T.MeshBasicMaterial({ color: new T.Color(this.look.sky === 'aurora' ? '#7fe8ff' : '#ffcf6a').multiplyScalar(2.2) })); trim.position.set(0, 0.3, 1); if (!bend) g.add(trim);
    this.scene.add(g); return { g, H };
  }

  orbit(R) {
    const polar = this.st.field.kind === 1, dirs = [];
    if (polar) for (const [th, ph] of [[1.57, 0.35], [1.57, 2.4], [1.57, 4.5], [0.75, 1.3], [2.4, 1.3], [0.75, 3.6], [2.4, 3.6], [0.8, 5.6], [2.35, 5.6]]) dirs.push(V(-Math.cos(th), Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph)));
    for (const d of dirs) {
      const pos = d.clone().multiplyScalar(R), up = Math.abs(d.y) > 0.8 ? V(1, 0, 0) : V(0, 1, 0); up.addScaledVector(d, -up.dot(d)).normalize();
      // seats lean over the planet like an amphitheatre
      up.addScaledVector(d, -0.45).normalize();
      this.stand(pos, V(), up, 34, 3, 0.12);
    }
    if (!polar) for (const [x, y, z, len] of [[-30, 14, 50, 46], [30, 14, 50, 46], [-30, 14, -50, 46], [30, 14, -50, 46], [82, 12, 0, 40], [-82, 12, 0, 40]]) this.stand(V(x, y, z), V(x * 0.3, 0, 0), V(0, 1, 0), len, 3, 0.12);
    // camera flashes
    const n = 500, p = new Float32Array(n * 3), r = rng(3); for (let i = 0; i < n; i++) { const d = polar ? dirs[i % dirs.length].clone().multiplyScalar(R + 6) : V((r() - 0.5) * 120, 24, r() < 0.5 ? 58 : -58); p.set([d.x + (r() - 0.5) * 26, d.y + (r() - 0.5) * 20, d.z + (r() - 0.5) * 20], i * 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3));
    this.scene.add(new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: this.fu.uT, uEx: this.cu.uEx }, vertexShader: 'uniform float uT,uEx; varying float a; void main(){ float h=fract(sin(float(gl_VertexID)*78.233)*43758.5); a=step(0.985-uEx*0.05,fract(h*17.0+uT*(0.6+h))); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_PointSize=a*900.0/gl_Position.w; }', fragmentShader: 'varying float a; void main(){ if(a<0.5) discard; float d=length(gl_PointCoord-0.5); gl_FragColor=vec4(vec3(3.0)*smoothstep(0.5,0.0,d),1.0); }' })));
  }


  pad(p) {
    const s = this.w.sample(p.pos, this.w.newSample()), up = s.n.clone(), at = p.pos.clone().addScaledVector(up, -s.d + 0.06), q = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), up);
    const m = new T.Mesh(new T.CircleGeometry(2.2, 40), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: this.fu.uT }, vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'varying vec2 p; uniform float uT; void main(){ float r=length(p)/2.2; float k=fract(r*2.5+uT*1.6); vec3 c=mix(vec3(0.1,1.0,0.8),vec3(0.9,1.0,0.3),r); gl_FragColor=vec4(c*(smoothstep(0.6,1.0,k)*0.55+smoothstep(0.86,0.94,r)*0.9+0.08),1.0)*step(r,1.0); }' }));
    m.position.copy(at); m.quaternion.copy(q); this.scene.add(m);
    const b = new T.Mesh(new T.CylinderGeometry(1.7, 2.2, 6, 24, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying float h; void main(){ h=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'varying float h; void main(){ gl_FragColor=vec4(vec3(0.2,1.0,0.8)*pow(1.0-h,3.0)*0.16,1.0); }' }));
    b.position.copy(at).addScaledVector(up, 3); b.quaternion.setFromUnitVectors(V(0, 1, 0), up); this.scene.add(b);
  }

  lamp(x, z, level) {
    const h = 9 + level * 4, m = new T.MeshStandardMaterial({ color: '#3b4058', roughness: 0.6 });
    const pole = new T.Mesh(new T.CylinderGeometry(0.15, 0.25, h, 8), m); pole.position.set(x, h / 2, z); pole.castShadow = true; this.scene.add(pole);
    for (let i = 0; i <= level; i++) { const b = new T.Mesh(new T.BoxGeometry(2.4, 0.5, 0.6), new T.MeshBasicMaterial({ color: new T.Color('#ffe0a8').multiplyScalar(4) })); b.position.set(x, h - i * 0.8, z - Math.sign(z) * 0.3); this.scene.add(b); }
    this.glow(V(x, h, z - Math.sign(z)), 7 + level * 2, '#ffd08a', 0.6);
  }

  beacons() { for (const [x, c] of [[-50, this.fu.uA.value], [50, this.fu.uB.value]]) { const p = new T.PointLight(c, 240, 45, 2); p.position.set(x * 1.12, 8, 0); this.scene.add(p); } }

  skyline() {
    const r = rng(41), n = 150, g = new T.BoxGeometry(1, 1, 1), m = new T.InstancedMesh(g, surface({ s: 'tower', c: '#241d48', windows: 1 }, this.fu, {}), n), X = new T.Matrix4(), c = new T.Color(); m.frustumCulled = false;
    // windows are sized in local units, so bake real dimensions via per-instance scale in the shader's instance path
    for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = 95 + r() * 260, w = 14 + r() * 16, h = 60 + r() * 120; X.makeScale(w, h, w * (0.7 + r() * 0.6)); X.setPosition(Math.cos(a) * d * 1.2, -85 + h / 2 - r() * 20, Math.sin(a) * d); m.setMatrixAt(i, X); m.setColorAt(i, c.set(['#2b2456', '#3b2050', '#1f3050', '#40204a'][i % 4])); }
    this.scene.add(m);
    // rivers of traffic far below, and a few lanes between the towers
    const k = 420, tg = new T.InstancedMesh(new T.BoxGeometry(2.6, 0.5, 1), new T.MeshBasicMaterial(), k), lanes = []; tg.frustumCulled = false;
    for (let i = 0; i < k; i++) { const lane = i % 12; lanes.push([lane < 6 ? 0 : 1, (lane % 6 - 2.5) * 34 + 12, -26 - (lane % 3) * 9, r() * 500, (lane % 2 ? 1 : -1) * (18 + (lane % 5) * 5)]); tg.setColorAt(i, c.set(lane % 2 ? '#ff4a3a' : '#cfe8ff').multiplyScalar(3)); }
    this.scene.add(tg);
    this.anim.push(() => { for (let i = 0; i < k; i++) { const [ax, off, y, u, v] = lanes[i], q = ((u + this.t * v) % 500 + 500) % 500 - 250; X.makeRotationY(ax ? Math.PI / 2 : 0); X.setPosition(ax ? off : q, y, ax ? q : off); tg.setMatrixAt(i, X); } tg.instanceMatrix.needsUpdate = true; });
  }

  rails() {
    const g = new T.Mesh(new T.PlaneGeometry(1400, 1400), new T.ShaderMaterial({ fog: true, uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { uO: { value: 0 } }]),
      vertexShader: '#include <fog_pars_vertex>\nvarying vec2 p; void main(){ p=position.xy; vec4 mvPosition=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: `#include <fog_pars_fragment>\nvarying vec2 p; uniform float uO; ${NOISE} void main(){ vec2 q=vec2(p.x+uO,p.y); float n=fbm(vec3(q*0.05,1.0)); vec3 c=mix(vec3(0.62,0.30,0.16),vec3(0.95,0.62,0.36),n); c*=0.8+0.3*vnoise(vec3(q.x*0.02,q.y*0.9,2.0));
        float a=abs(q.y); for(int i=-1;i<=1;i++){ float d=abs(q.y-float(i)*20.5); if(d<5.0){ float tie=step(0.5,fract(q.x*0.45)); c=mix(vec3(0.34,0.27,0.25),vec3(0.2,0.14,0.12),tie*step(d,3.6)); c=mix(c,vec3(0.8,0.8,0.86),smoothstep(0.25,0.15,abs(d-2.2))); } } gl_FragColor=vec4(c,1.0);\n#include <fog_fragment>\n}` }));
    g.rotation.x = -Math.PI / 2; g.position.y = -9; this.scene.add(g);
    const r = rng(8), n = 90, m = new T.InstancedMesh(roundedBox(1, 1, 1, 0.3, 1), surface({ s: 'rock', c: '#c8754a' }, this.fu, {}), n), it = [], X = new T.Matrix4(); m.frustumCulled = false;
    for (let i = 0; i < n; i++) { const near = i < 34; it.push(near ? [r() * 900, (i % 2 ? 1 : -1) * 33, 0.5, 9, 0.5] : [r() * 900, (r() < 0.5 ? 1 : -1) * (60 + r() * 220), 8 + r() * 26, 10 + r() * 50, 8 + r() * 24]); }
    this.scene.add(m);
    let o = 0; this.anim.push((dt) => { o += dt * 95 * -(this.w.windSign || -1); g.material.uniforms.uO.value = o; for (let i = 0; i < n; i++) { const [u, z, sx, h, sz] = it[i], x = ((u - o) % 900 + 900) % 900 - 450; X.makeScale(sx, h, sz); X.setPosition(x, -9 + h * 0.7, z); m.setMatrixAt(i, X); } m.instanceMatrix.needsUpdate = true; });
  }

  peaks() {
    const r = rng(14), gs = []; for (let i = 0; i < 46; i++) { const a = r() * 6.283, d = 130 + r() * 170, h = 30 + r() * 80; gs.push([new T.ConeGeometry(18 + r() * 30, h, 5 + (i % 3)), M(Math.cos(a) * d * 1.3, h / 2 - 12, Math.sin(a) * d, 0, r() * 6, 0)]); }
    const m = new T.Mesh(merge(gs), surface({ s: 'snow', c: '#a8c8e8' }, this.fu, {})); this.scene.add(m);
    const n = 1400, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = r() * 80;
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); this.snowU = { uT: this.fu.uT, uC: { value: V() } };
    const s = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.snowU, vertexShader: 'uniform float uT; uniform vec3 uC; void main(){ vec3 q=position+vec3(uT*3.0,-uT*5.0,sin(uT+position.x)*1.0); q=mod(q-uC,80.0)-40.0+uC; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.0); gl_PointSize=clamp(90.0/gl_Position.w,1.0,7.0); }', fragmentShader: 'void main(){ gl_FragColor=vec4(1.0,1.0,1.0,smoothstep(0.5,0.1,length(gl_PointCoord-0.5))*0.8); }' })); s.frustumCulled = false; this.scene.add(s);
  }

  /* --------------------------------------------------------------- frame */
  update(dt, focus, up, m) {
    this.t += dt; this.fu.uT.value = this.t % 1000;
    this.sky.userData.update(this.t);
    if (this.cu) { this.excite += (0.12 - this.excite) * Math.min(1, dt * 0.35); this.cu.uEx.value = clamp(this.excite); }
    if (this.snowU && focus) this.snowU.uC.value.copy(focus);
    for (const f of this.anim) f(dt);
    for (const p of this.w.prims) { if (p.move && p.mesh) p.mesh.position.copy(p.pos); if (p.changed && p.mesh) { p.mesh.visible = p.active; p.changed = false; } }
    if (m) { const on = m.mode === 'downs' && (m.phase === 'presnap' || m.phase === 'live' || m.phase === 'dead') && !m.turned; this.fu.uLos.value = on ? m.spot : -99; this.fu.uFirst.value = on && m.first > 0 && m.first < 100 ? m.first : -99; }
  }
  light(focus, up, cam) {
    this.sky.position.copy(cam.position);
    this.hemi.position.copy(up);
    const d = _d.copy(this.sunDir); if (this.look.indoor) d.copy(up).addScaledVector(this.sunDir, 0.2); else d.addScaledVector(up, this.st.field.kind || this.look.planet ? 1.5 : 0.35); d.normalize();
    this.sun.target.position.copy(focus); this.sun.position.copy(focus).addScaledVector(d, 60);
  }
  dispose() { this.scene.traverse((o) => { o.geometry?.dispose?.(); if (o.material && !Array.isArray(o.material)) o.material.dispose?.(); }); }
}
const _d = V();
