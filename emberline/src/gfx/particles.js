// CPU particle pool drawn in one premultiplied instanced call, plus decals,
// shell casings, weather volumes and persistent fire / smoke emitters.
import * as THREE from 'three';
import { rand, clamp, lerp } from '../util.js';

const F = { smoke: 0, fire: 1, spark: 2, flash: 3, ring: 4, debris: 5, drop: 6, star: 7 };

function atlas() {
  const S = 128, c = document.createElement('canvas'); c.width = S * 4; c.height = S * 2;
  const g = c.getContext('2d');
  const cell = (i, fn) => { g.save(); g.beginPath(); g.rect((i % 4) * S, (i >> 2) * S, S, S); g.clip(); g.translate((i % 4) * S + S / 2, (i >> 2) * S + S / 2); fn(); g.restore(); };
  const blob = (x, y, r, a, col = '255,255,255') => { const k = g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, `rgba(${col},${a})`); k.addColorStop(1, `rgba(${col},0)`); g.fillStyle = k; g.fillRect(-S / 2, -S / 2, S, S); };
  let s = 7; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  cell(0, () => { for (let i = 0; i < 70; i++) { const a = R() * 6.28, d = R() * R() * 36; const v = 150 + R() * 105 | 0; blob(Math.cos(a) * d, Math.sin(a) * d, 9 + R() * 14, 0.2, `${v},${v},${v}`); } });
  cell(1, () => { g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 34; i++) { const a = R() * 6.28, d = R() * 30; blob(Math.cos(a) * d, Math.sin(a) * d, 6 + R() * 18, 0.25); } });
  cell(2, () => { blob(0, 0, 60, 0.35); blob(0, 0, 24, 1); });
  cell(3, () => { blob(0, 0, 40, 1); for (let i = 0; i < 9; i++) { g.save(); g.rotate(i * 0.7 + R() * 0.4); g.scale(1, 0.12); blob(0, 0, 34 + R() * 28, 0.9); g.restore(); } });
  cell(4, () => { const k = g.createRadialGradient(0, 0, 34, 0, 0, 62); k.addColorStop(0, 'rgba(255,255,255,0)'); k.addColorStop(0.7, 'rgba(255,255,255,.8)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(-64, -64, 128, 128); });
  cell(5, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-30, -12); g.lineTo(4, -30); g.lineTo(32, -4); g.lineTo(18, 26); g.lineTo(-20, 22); g.fill(); g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.moveTo(-20, 22); g.lineTo(4, -4); g.lineTo(32, -4); g.lineTo(18, 26); g.fill(); });
  cell(6, () => { for (let i = 0; i < 16; i++) { const a = R() * 6.28, d = R() * 38; blob(Math.cos(a) * d, Math.sin(a) * d, 4 + R() * 10, 1); } blob(0, 0, 26, .9); });
  cell(7, () => { blob(0, 0, 16, 1); for (const a of [0, 1.57]) { g.save(); g.rotate(a); g.scale(1, 0.04); blob(0, 0, 62, 1); g.restore(); } });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
}

function decalAtlas() {
  const S = 128, c = document.createElement('canvas'); c.width = S * 4; c.height = S; const g = c.getContext('2d');
  let s = 91; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const at = (i, fn) => { g.save(); g.beginPath(); g.rect(i * S, 0, S, S); g.clip(); g.translate(i * S + S / 2, S / 2); fn(); g.restore(); };
  const rad = (r, a, col, sq = 1) => { const k = g.createRadialGradient(0, 0, 0, 0, 0, r); k.addColorStop(0, `rgba(${col},${a})`); k.addColorStop(sq * .55, `rgba(${col},${a * .8})`); k.addColorStop(1, `rgba(${col},0)`); g.fillStyle = k; g.fillRect(-S / 2, -S / 2, S, S); };
  at(0, () => { rad(46, .35, '215,205,190'); for (let i = 0; i < 20; i++) { const a = R() * 6.28, d = 10 + R() * 18; g.fillStyle = `rgba(${60 + R() * 60 | 0},55,50,.8)`; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, 2 + R() * 4, 0, 7); g.fill(); } rad(20, 1, '12,11,10'); });
  at(1, () => { rad(26, .9, '170,170,175'); rad(15, 1, '8,8,8'); });
  at(2, () => { g.fillStyle = 'rgba(70,4,3,.92)'; for (let i = 0; i < 46; i++) { const a = R() * 6.28, d = R() * R() * 52; g.beginPath(); g.ellipse(Math.cos(a) * d, Math.sin(a) * d, 2 + (1 - d / 60) * 11 * R() + 1, 2 + R() * 7, a, 0, 7); g.fill(); } });
  at(3, () => { rad(62, .9, '14,12,10'); for (let i = 0; i < 30; i++) { g.save(); g.rotate(R() * 6.28); g.fillStyle = 'rgba(12,10,8,.35)'; g.fillRect(0, -2, 30 + R() * 32, 4 * R() + 1); g.restore(); } });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

const MAXP = 2600, MAXD = 300, MAXS = 90;

export class FX {
  constructor(scene, world) {
    this.scene = scene; this.world = world; // world: { phys }
    this.group = new THREE.Group(); scene.add(this.group);
    this.p = []; this.emit = []; this.cam = new THREE.Vector3();
    const g = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv;
    const A = (n, name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAXP * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.aP = A(4, 'iP'); this.aC = A(4, 'iC'); this.aS = A(4, 'iS'); this.aF = A(3, 'iF');
    this.u = { tA: { value: atlas() }, uAmb: { value: new THREE.Color(.6, .6, .6) }, fogColor: { value: new THREE.Color() }, fogNear: { value: 0 }, fogFar: { value: 1 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 iP,iC,iS; attribute vec3 iF; varying vec2 vU; varying vec4 vC; varying float vA; varying vec3 vFogV; varying float vN;
        void main(){ vec4 mv=viewMatrix*vec4(iP.xyz,1.); vec2 c=position.xy; float sz=iP.w; vec3 vel=(viewMatrix*vec4(iS.xyz,0.)).xyz; float sl=length(vel.xy);
          if(iS.w>0.&&sl>1e-4){ vec2 d=vel.xy/sl; float L=iS.w; mv.xyz+=vec3(vec2(-d.y,d.x)*c.x*sz,0.)+vel*c.y*L; } else { float a=iF.x,s=sin(a),k=cos(a); mv.xy+=mat2(k,s,-s,k)*c*sz; }
          vFogV=mv.xyz; vN=smoothstep(.15,.15+min(sz*.7,2.5),-mv.z); vU=(uv+vec2(mod(iF.y,4.),1.-floor(iF.y/4.)))/vec2(4.,2.); vC=iC; vA=iF.z; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D tA; uniform vec3 uAmb,fogColor; uniform float fogNear,fogFar; varying vec2 vU; varying vec4 vC; varying float vA; varying vec3 vFogV; varying float vN;
        void main(){ vec4 t=texture2D(tA,vU); float a=t.a*vC.a*vN; if(a<.003)discard; vec3 c=vC.rgb*mix(uAmb*(t.rgb*.7+.3),vec3(1.),vA); float d=length(vFogV); vec3 dir=(vec4(vFogV/d,0.)*viewMatrix).xyz; float q=dir.y*fogFar; float k=abs(q*d)<1e-3?d:(1.-exp(-q*d))/q; float f=1.-exp(-fogNear*exp(-fogFar*max(cameraPosition.y,-5.))*k); c=mix(c,fogColor*(1.-vA),f); gl_FragColor=vec4(c*a,a*(1.-vA)); }`,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; this.group.add(this.mesh);

    // decals
    const dg = new THREE.PlaneGeometry(1, 1); this.dF = new THREE.InstancedBufferAttribute(new Float32Array(MAXD), 1); dg.setAttribute('iF', this.dF);
    const dm = new THREE.MeshLambertMaterial({ map: decalAtlas(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    dm.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float iF;').replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv=(uv+vec2(iF,0.))*vec2(.25,1.);'); };
    this.dec = new THREE.InstancedMesh(dg, dm, MAXD); this.dec.count = 0; this.dec.frustumCulled = false; this.dec.renderOrder = 5; this.dec.receiveShadow = true; this.group.add(this.dec); this.dN = 0;

    // brass
    const sg = new THREE.CylinderGeometry(0.0055, 0.0055, 0.032, 7); sg.rotateX(Math.PI / 2);
    this.sh = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ color: 0xc8963c, metalness: 1, roughness: 0.28 }), MAXS); this.sh.frustumCulled = false; this.group.add(this.sh);
    this.shells = Array.from({ length: MAXS }, () => ({ p: new THREE.Vector3(0, -99, 0), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), t: 9 })); this.sN = 0;
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(1, 1, 1);

    // light pool: flashes & explosions borrow these
    this.lights = Array.from({ length: 3 }, () => { const l = new THREE.PointLight(0xffaa55, 0, 22, 1.6); l.t = 0; l.life = 1; l.peak = 0; this.group.add(l); return l; });
  }

  add(o) {
    if (this.p.length >= MAXP) this.p.shift();
    const q = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, s0: .1, s1: .1, r: 1, gr: 1, b: 1, a: 1, f: 0, add: 0, life: 1, t: 0, rot: rand(0, 6.28), w: 0, st: 0, bounce: 0, fin: 0.08, ...o };
    this.p.push(q); return q;
  }
  light(x, y, z, col, peak, life, dist = 22) {
    let l = this.lights[0]; for (const k of this.lights) if (k.intensity < l.intensity) l = k;
    l.position.set(x, y, z); l.color.set(col); l.peak = peak; l.life = life; l.t = 0; l.distance = dist; l.intensity = peak;
  }

  update(dt, camPos) {
    this.cam.copy(camPos);
    for (const e of this.emit) {
      const d = Math.hypot(e.x - camPos.x, e.z - camPos.z);
      if (d > (e.far || 140)) continue;
      e.acc = (e.acc || 0) + dt * e.rate * (d > 60 && !e.far ? 0.5 : 1);
      while (e.acc > 1) { e.acc--; e.fn(this, e); }
    }
    let n = 0; const { p } = this, P = this.aP.array, C = this.aC.array, S = this.aS.array, Fr = this.aF.array;
    for (let i = 0; i < p.length; i++) {
      const q = p[i]; q.t += dt;
      if (q.t >= q.life) continue;
      const k = q.t / q.life;
      q.vy -= q.g * dt; const dr = Math.exp(-q.drag * dt); q.vx *= dr; q.vy *= dr; q.vz *= dr;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.rot += q.w * dt;
      if (q.bounce && q.vy < 0) { const gy = q.gy ?? (q.gy = this.world.phys ? this.world.phys.ground(q.x, q.z, 0.01, q.y + 0.4) : 0); if (q.y < gy + .02) { q.y = gy + .02; q.vy *= -q.bounce; q.vx *= .6; q.vz *= .6; } }
      p[n] = q; const a = n * 4;
      P[a] = q.x; P[a + 1] = q.y; P[a + 2] = q.z; P[a + 3] = lerp(q.s0, q.s1, q.f === F.ring ? k : 1 - (1 - k) ** 2);
      const al = q.a * Math.min(1, k / q.fin) * (1 - k) ** (q.pow || 1);
      const cool = q.cool ? 1 - k * q.cool : 1;
      C[a] = q.r * cool; C[a + 1] = q.gr * cool * cool; C[a + 2] = q.b * cool ** 3; C[a + 3] = Math.min(al, 1);
      S[a] = q.vx; S[a + 1] = q.vy; S[a + 2] = q.vz; S[a + 3] = q.st;
      const b = n * 3; Fr[b] = q.rot; Fr[b + 1] = q.f; Fr[b + 2] = q.add; n++;
    }
    p.length = n; this.mesh.geometry.instanceCount = n;
    for (const a of [this.aP, this.aC, this.aS, this.aF]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }

    let ch = false;
    for (let i = 0; i < MAXS; i++) {
      const s = this.shells[i]; if (s.t > 6) continue; s.t += dt; ch = true;
      s.v.y -= 9.8 * dt; s.p.addScaledVector(s.v, dt); s.r.x += s.w.x * dt; s.r.y += s.w.y * dt;
      if (s.p.y < s.gy + .008) { if (s.v.y < -1.2 && !s.tk) { s.tk = 1; this.onShell?.(s.p); } s.p.y = s.gy + .008; s.v.y *= -.35; s.v.x *= .5; s.v.z *= .5; s.w.multiplyScalar(.5); }
      if (s.t > 6) s.p.y = -99;
      this._m.compose(s.p, this._q.setFromEuler(s.r), this._s); this.sh.setMatrixAt(i, this._m);
    }
    if (ch) this.sh.instanceMatrix.needsUpdate = true;
    for (const l of this.lights) { l.t += dt; l.intensity = l.t < l.life ? l.peak * (1 - l.t / l.life) ** 1.6 : 0; }
  }

  shell(p, right, up, big = 1) {
    const s = this.shells[this.sN = (this.sN + 1) % MAXS]; s.p.copy(p); s.tk = 0;
    s.v.copy(right).multiplyScalar(rand(1.6, 2.8)).addScaledVector(up, rand(1.2, 2.2)); s.v.x += rand(-.3, .3); s.v.z += rand(-.3, .3);
    s.w.set(rand(-20, 20), rand(-20, 20), 0); s.t = 0; s.gy = this.world.phys ? this.world.phys.ground(p.x, p.z, .02, p.y) : p.y - 1.5;
  }

  decal(x, y, z, nx, ny, nz, size, f) {
    const i = this.dN % MAXD; this.dN++;
    const N = new THREE.Vector3(nx, ny, nz); this._q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), N);
    this._q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), rand(0, 6.28)));
    this._m.compose(new THREE.Vector3(x, y, z).addScaledVector(N, .006 + (i % 9) * .0004), this._q, new THREE.Vector3(size, size, 1));
    this.dec.setMatrixAt(i, this._m); this.dF.array[i] = f; this.dF.needsUpdate = true; this.dec.instanceMatrix.needsUpdate = true; this.dec.count = Math.min(this.dN, MAXD);
  }

  impact(h, surf, big = 1) {
    const { x, y, z, nx, ny, nz } = h;
    const col = { dirt: [.42, .33, .22], wood: [.5, .36, .22], metal: [.4, .4, .42], snow: [.95, .97, 1], tile: [.8, .8, .78], soft: [.5, .5, .5] }[surf] || [.62, .59, .54];
    if (surf !== 'dirt' && surf !== 'snow') this.decal(x, y, z, nx, ny, nz, rand(.09, .14) * big, surf === 'metal' ? 1 : 0);
    for (let i = 0; i < 4; i++) this.add({ x, y, z, vx: nx * rand(.5, 2.6) + rand(-.5, .5), vy: ny * rand(.5, 2.6) + rand(-.1, .8), vz: nz * rand(.5, 2.6) + rand(-.5, .5), drag: 3, s0: .06, s1: rand(.3, .75) * big, r: col[0], gr: col[1], b: col[2], a: .42, life: rand(.4, 1), w: rand(-1, 1) });
    for (let i = 0; i < 4; i++) this.add({ x, y, z, f: F.debris, vx: nx * rand(1, 4) + rand(-1.5, 1.5), vy: ny * rand(1, 4) + rand(.5, 3), vz: nz * rand(1, 4) + rand(-1.5, 1.5), g: 11, s0: rand(.012, .035), s1: .012, r: col[0] * .8, gr: col[1] * .8, b: col[2] * .8, life: rand(.5, 1), w: rand(-12, 12), bounce: .3 });
    if (surf === 'metal' || (surf === 'concrete' && Math.random() < .5)) for (let i = 0; i < (surf === 'metal' ? 9 : 4); i++) this.add({ x, y, z, f: F.spark, add: 1, vx: nx * rand(2, 7) + rand(-3, 3), vy: ny * rand(2, 7) + rand(-1, 4), vz: nz * rand(2, 7) + rand(-3, 3), g: 9, drag: 1.5, s0: .014, s1: .008, r: 9, gr: 5, b: 1.8, life: rand(.1, .42), st: .022, cool: .5 });
  }
  blood(x, y, z, dx, dy, dz) {
    for (let i = 0; i < 7; i++) this.add({ x, y, z, f: F.drop, vx: dx * rand(0, 3) + rand(-.8, .8), vy: dy * 2 + rand(-.3, 1.4), vz: dz * rand(0, 3) + rand(-.8, .8), g: 5, drag: 2.5, s0: .04, s1: rand(.12, .34), r: .34, gr: .02, b: .015, a: .7, life: rand(.25, .55) });
    const P = this.world.phys; if (!P) return; const h = P.ray(x, y, z, dx, dy - .25, dz, 3.5, 3); if (h && !h.box?.glass) this.decal(h.x, h.y, h.z, h.nx, h.ny, h.nz, rand(.35, .8), 2);
  }
  muzzle(x, y, z, dx, dy, dz, k = 1, sup = false) {
    if (!sup) { this.add({ x: x + dx * .1, y: y + dy * .1, z: z + dz * .1, f: F.flash, add: 1, s0: .34 * k, s1: .5 * k, r: 10, gr: 6, b: 2.4, life: .05, fin: .01 }); this.light(x + dx * .3, y + .1, z + dz * .3, 0xffb066, 26 * k, .07, 14); }
    for (let i = 0; i < 2; i++) this.add({ x, y, z, vx: dx * rand(1, 4), vy: dy * 2 + .3, vz: dz * rand(1, 4), drag: 5, s0: .05, s1: rand(.3, .6), r: .7, gr: .7, b: .7, a: .16, life: rand(.4, .9) });
  }
  tracer(x, y, z, tx, ty, tz, enemy) {
    const d = Math.hypot(tx - x, ty - y, tz - z); if (d < 3) return; const sp = 260, k = sp / d;
    this.add({ x, y, z, f: F.spark, add: 1, vx: (tx - x) * k, vy: (ty - y) * k, vz: (tz - z) * k, s0: .035, s1: .035, r: enemy ? 9 : 9, gr: enemy ? 2.6 : 6, b: enemy ? .8 : 2, life: d / sp, st: .013, pow: .01, fin: .01 });
  }
  explode(x, y, z, k = 1) {
    this.light(x, y + 1, z, 0xff8a3a, 420 * k, .55, 45 * k);
    this.add({ x, y: y + .3, z, f: F.flash, add: 1, s0: 3 * k, s1: 6 * k, r: 14, gr: 9, b: 4, life: .1, fin: .01 });
    this.add({ x, y: y + .3, z, f: F.ring, add: 1, s0: .5, s1: 12 * k, r: 1.2, gr: 1, b: .8, a: .5, life: .3 });
    for (let i = 0; i < 26; i++) { const a = rand(0, 6.28), u = rand(.1, 1), s = rand(2, 9) * k; this.add({ x: x + rand(-.4, .4), y: y + rand(.1, .8), z: z + rand(-.4, .4), f: F.fire, add: .85, vx: Math.cos(a) * s * (1 - u * .4), vy: u * s * .9, vz: Math.sin(a) * s * (1 - u * .4), drag: 3.4, s0: 1 * k, s1: rand(1.8, 3.4) * k, r: 7, gr: 3.2, b: .9, cool: .85, life: rand(.3, .75), w: rand(-2, 2) }); }
    for (let i = 0; i < 24; i++) { const a = rand(0, 6.28), s = rand(1, 7) * k; this.add({ x, y: y + rand(.2, 1.4), z, vx: Math.cos(a) * s, vy: rand(.8, 4.5) * k, vz: Math.sin(a) * s, drag: 2, s0: 1.2 * k, s1: rand(3, 6.5) * k, r: .13, gr: .12, b: .11, a: .75, life: rand(1.4, 4), w: rand(-.6, .6) }); }
    for (let i = 0; i < 34; i++) { const a = rand(0, 6.28), s = rand(3, 17) * k; this.add({ x, y: y + .3, z, f: i % 2 ? F.spark : F.debris, add: i % 2, vx: Math.cos(a) * s, vy: rand(2, 13), vz: Math.sin(a) * s, g: 12, drag: .5, s0: i % 2 ? .04 : rand(.05, .16), s1: .03, r: i % 2 ? 8 : .15, gr: i % 2 ? 4 : .13, b: i % 2 ? 1 : .11, life: rand(.6, 1.7), st: i % 2 ? .03 : 0, w: rand(-10, 10), bounce: .3 }); }
    const h = this.world.phys?.ray(x, y + .4, z, 0, -1, 0, 3, 3); if (h) this.decal(h.x, h.y, h.z, h.nx, h.ny, h.nz, 4.5 * k, 3);
  }
  smokeCloud(x, y, z) { // smoke grenade puff, call repeatedly
    this.add({ x: x + rand(-2, 2), y: y + rand(0, 1), z: z + rand(-2, 2), vx: rand(-.5, .5), vy: rand(.1, .5), vz: rand(-.5, .5), drag: .6, s0: 2, s1: rand(5, 7), r: .75, gr: .77, b: .78, a: .8, life: rand(5, 8), w: rand(-.2, .2), fin: .12 });
  }

  fire(x, y, z, k = 1) {
    this.emit.push({ x, y, z, rate: 14 * k, fn: (f) => { const a = rand(0, 6.28), r = rand(0, .45 * k); f.add({ x: x + Math.cos(a) * r, y: y + rand(0, .2), z: z + Math.sin(a) * r, f: F.fire, add: .9, vx: rand(-.2, .2), vy: rand(1, 2.4) * Math.sqrt(k), vz: rand(-.2, .2), s0: .55 * k, s1: .15 * k, r: 4.6, gr: 2, b: .5, cool: .7, life: rand(.4, .9), w: rand(-2, 2), fin: .2 }); if (Math.random() < .12) f.add({ x, y: y + .5, z, f: F.spark, add: 1, vx: rand(-.8, .8), vy: rand(1.5, 4), vz: rand(-.8, .8), g: -.4, s0: .025, s1: .015, r: 8, gr: 3.4, b: .8, life: rand(.8, 2.4) }); if (Math.random() < .16) f.add({ x, y: y + 1.2 * k, z, vx: rand(.1, .6), vy: rand(1.2, 2.2), vz: rand(-.3, .3), drag: .3, s0: .7 * k, s1: rand(2, 4) * k, r: .1, gr: .095, b: .09, a: .42, life: rand(2, 4.5), w: rand(-.4, .4), fin: .2 }); } });
  }
  plume(x, y, z, k = 1, glow = 0) { // skyline-sized smoke column
    this.emit.push({ x, y, z, rate: 1.3, far: 900, fn: (f) => f.add({ x: x + rand(-2, 2) * k, y, z: z + rand(-2, 2) * k, vx: rand(1, 1.8) * k, vy: rand(4, 6) * k, vz: rand(.1, .5) * k, drag: .09, s0: 5 * k, s1: rand(22, 32) * k, r: .11 + glow * .2, gr: .1 + glow * .05, b: .1, a: .55, life: rand(13, 19), w: rand(-.12, .12), fin: .1 }) });
  }
  steam(x, y, z, k = 1) { this.emit.push({ x, y, z, rate: 5, fn: (f) => f.add({ x: x + rand(-.2, .2), y, z: z + rand(-.2, .2), vx: rand(-.1, .3), vy: rand(.7, 1.5) * k, vz: rand(-.1, .1), drag: .4, s0: .3, s1: rand(1.2, 2.2) * k, r: .8, gr: .82, b: .85, a: .2, life: rand(1.5, 3), w: rand(-.5, .5), fin: .15 }) }); }
  sparks(x, y, z) { this.emit.push({ x, y, z, rate: 1, fn: (f, e) => { if (Math.random() < .45) { f.light(x, y, z, 0x9fc8ff, 12, .15, 9); for (let i = 0; i < 12; i++) f.add({ x, y, z, f: F.spark, add: 1, vx: rand(-2, 2), vy: rand(-1, 2), vz: rand(-2, 2), g: 9, s0: .02, s1: .01, r: 7, gr: 7, b: 10, life: rand(.2, .8), st: .03, bounce: .4 }); } } }); }
  clear() { this.p.length = 0; this.emit.length = 0; this.dN = 0; this.dec.count = 0; for (const s of this.shells) { s.t = 9; s.p.y = -99; } for (const l of this.lights) l.intensity = 0; }
}

// GPU weather: a wrapped box of streaks / flakes / embers around the camera.
export class Weather {
  constructor(scene, kind) {
    const K = { rain: { n: 7000, box: [34, 22, 34], vel: [1.6, -21, .8], size: [.006, .52], col: [.7, .78, .86], a: .3 }, snow: { n: 6000, box: [38, 20, 38], vel: [1.5, -1.5, .7], size: [.03, .03], col: [1, 1, 1], a: .85 }, ash: { n: 900, box: [40, 18, 40], vel: [.8, -.35, .3], size: [.028, .028], col: [.5, .48, .46], a: .7 }, ember: { n: 420, box: [40, 16, 40], vel: [1, .8, .4], size: [.02, .02], col: [6, 2.2, .5], a: 1 }, dust: { n: 1000, box: [18, 8, 18], vel: [.12, .03, .07], size: [.009, .009], col: [1.1, 1, .85], a: .55 }, leaf: { n: 260, box: [40, 16, 40], vel: [.7, -.8, .3], size: [.05, .05], col: [.32, .34, .1], a: 1 } }[kind];
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv;
    const o = new Float32Array(K.n * 4); for (let i = 0; i < o.length; i++) o[i] = Math.random(); g.setAttribute('iO', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = K.n;
    this.off = new THREE.Vector3(); this.vel = new THREE.Vector3(...K.vel);
    this.u = { uOff: { value: this.off }, uBox: { value: new THREE.Vector3(...K.box) }, uSz: { value: new THREE.Vector2(...K.size) }, uV: { value: this.vel.clone().normalize() }, uC: { value: new THREE.Vector4(...K.col, K.a) }, uIn: { value: 0 }, uT: { value: 0 }, uFl: { value: kind === 'rain' ? 0 : 1 }, uK: { value: kind === 'ember' ? 0 : 1 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 iO; uniform vec3 uOff,uBox,uV; uniform vec2 uSz; uniform float uT,uFl; varying vec2 vU; varying float vD,vS; void main(){ vec3 p=iO.xyz*uBox+uOff; if(uFl>.5)p+=vec3(sin(uT*.9+iO.w*40.),sin(uT*.7+iO.x*30.)*.4,cos(uT*.8+iO.y*50.))*.5; p=mod(p-cameraPosition,uBox)-uBox*.5; vD=length(p.xz); vec3 w=p+cameraPosition; vec4 mv=viewMatrix*vec4(w,1.); float s=.6+.8*iO.w; vS=iO.w; if(uFl<.5){ vec3 v=(viewMatrix*vec4(uV,0.)).xyz; vec3 side=normalize(cross(v,mv.xyz)); mv.xyz+=side*position.x*uSz.x*(1.+vD*.12)+v*position.y*uSz.y*s; } else mv.xy+=position.xy*uSz*s*(1.+vD*.03); vU=uv; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform vec4 uC; uniform float uIn,uT,uFl,uK; varying vec2 vU; varying float vD,vS; void main(){ float a=uC.a*(uFl>.5?smoothstep(.5,.15,length(vU-.5)):smoothstep(0.,.3,vU.y)*smoothstep(1.,.7,vU.y)); a*=smoothstep(20.,12.,vD)*smoothstep(uIn*9.,uIn*9.+1.,vD+.4); if(uK<.5)a*=.4+.6*sin(uT*7.+vS*60.); if(a<.01)discard; gl_FragColor=vec4(uC.rgb*a,a*uK); }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 21; scene.add(this.mesh); this.kind = kind;
  }
  update(dt, indoor, tint) { this.off.addScaledVector(this.vel, dt); const b = this.u.uBox.value; this.off.x %= b.x; this.off.y %= b.y; this.off.z %= b.z; this.u.uT.value += dt; this.u.uIn.value = indoor; if (tint && this.kind !== 'ember') { const c = this.u.uC.value; if (!this.base) this.base = c.clone(); c.x = this.base.x * tint; c.y = this.base.y * tint; c.z = this.base.z * tint; } }
}
