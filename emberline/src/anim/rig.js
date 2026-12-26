// Procedural animation. Nothing here is keyframed: legs follow a gait model
// with two-bone IK, arms are solved onto the weapon, the torso balances and
// breathes, and the dead fall as verlet ragdolls.
import * as THREE from 'three';
import { BONES, PARENT, BIND, BI, HF, humanGeometry, humanMat } from '../models/human.js';
import { clamp, lerp, damp, smooth, Spring, rand, TAU, noise2 } from '../util.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, v = (x, y, z) => new V3(x, y, z), va = (a) => new V3(a[0], a[1], a[2]);
const B = {}, OFF = {}; for (const b of BONES) B[b] = va(BIND[b]); for (const b of BONES) OFF[b] = PARENT[b] ? B[b].clone().sub(B[PARENT[b]]) : B[b].clone();
const X = v(1, 0, 0), Y = v(0, 1, 0), Z = v(0, 0, 1);
const basis = (out, d, r) => { const a = _a.copy(d).normalize(), c = _c.crossVectors(a, r); if (c.lengthSq() < 1e-8) c.crossVectors(a, Math.abs(a.y) < .9 ? Y : X); c.normalize(); const b = _b.crossVectors(c, a); return out.setFromRotationMatrix(_m.makeBasis(a, b, c)); };
const _a = v(), _b = v(), _c = v(), _m = new THREE.Matrix4(), _q = new Q4(), _q2 = new Q4(), _e = new THREE.Euler(), t1 = v(), t2 = v(), t3 = v(), t4 = v(), t5 = v(), t6 = v();
const inv = (d, r) => basis(new Q4(), d, r).invert();
const ax = (x, a) => new Q4().setFromAxisAngle(x, a), eul = (q, x, y, z, o = 'YXZ') => q.setFromEuler(_e.set(x, y, z, o));
// bind frames: inverse of (bone direction, hinge axis)
const FR = {}; for (const L of ['R', 'L']) {
  const dir = (a, b) => B[b + L].clone().sub(B[a + L]).normalize(); const ua = dir('arm', 'fore'), fa = dir('fore', 'hand'), th = dir('leg', 'shin'), sh = dir('shin', 'foot');
  const ha = v().crossVectors(ua, v(0, 0, -1)).normalize(); FR['arm' + L] = { d: ua, i: inv(ua, ha), l: B['fore' + L].distanceTo(B['arm' + L]) }; FR['fore' + L] = { d: fa, i: inv(fa, ha), l: B['hand' + L].distanceTo(B['fore' + L]) };
  FR['leg' + L] = { d: th, i: inv(th, v(-1, 0, 0)), l: B['shin' + L].distanceTo(B['leg' + L]) }; FR['shin' + L] = { d: sh, i: inv(sh, v(-1, 0, 0)), l: B['foot' + L].distanceTo(B['shin' + L]) };
  FR['hand' + L] = { d: va(HF[L].d), t: va(HF[L].t), n: va(HF[L].n), i: inv(va(HF[L].d), va(HF[L].t)) };
}
const DEFAULT_LIGHT = () => ({ value: new THREE.Vector4(0, 0, 0, 1) });

export class Rig {
  constructor(o, { q = 0, renderer, uni } = {}) {
    this.o = o; this.group = new THREE.Group(); this.uni = uni || DEFAULT_LIGHT(); this.bones = BONES.map((n) => { const b = new THREE.Bone(); b.name = n; b.position.copy(OFF[n]); return b; }); BONES.forEach((n, i) => { if (PARENT[n]) this.bones[BI[PARENT[n]]].add(this.bones[i]); });
    const g = humanGeometry(o, q); this.mat = humanMat(o, this.uni, renderer); this.mesh = new THREE.SkinnedMesh(g, this.mat); this.mesh.add(this.bones[0]); const inverses = BONES.map((n) => new THREE.Matrix4().makeTranslation(-B[n].x, -B[n].y, -B[n].z)); this.mesh.bind(new THREE.Skeleton(this.bones, inverses), new THREE.Matrix4()); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.boundingSphere = new THREE.Sphere(v(0, .9, 0), 1.7); this.group.add(this.mesh);
    if (q === 2) { this.mesh.castShadow = this.mesh.receiveShadow = false; this.mesh.frustumCulled = false; }
    this.P = BONES.map(() => v()); this.Q = BONES.map(() => new Q4()); this.L = BONES.map(() => new Q4());
    // inputs
    Object.assign(this, { yaw: 0, pitch: 0, vx: 0, vz: 0, crouch: 0, prone: 0, slide: 0, air: 0, lean: 0, aim: 0, sprint: 0, reload: -1, swim: 0, climb: 0, throwT: -1, meleeT: -1, seat: null, dead: false, lookX: 0, lookY: 0, talk: 0, arms: true, ground: null, hurt: 0 });
    this.t = rand(0, 60); this.cyc = Math.random(); this.sp = 0; this.dx = 0; this.dz = -1; this.hipYaw = 0; this.lastYaw = 0; this.turn = 0; this.fl = [new Spring(140, 13), new Spring(140, 13), new Spring(260, 24)]; this.blink = rand(1, 4); this.gp = v(0, 1.3, -.2); this.gq = new Q4(); this.fing = { R: [1.15, 1.25, .5, .4], L: [1.0, 1.1, .5, .4] }; this.lh = { p: v(), d: v(), t: v() }; this.foot = [0, 0]; this.steps = 0; this.scale = 1; this.kick = 0; this.wv = 1;
  }
  setGun(g) { if (this.gun) this.group.remove(this.gun); this.gun = g; if (g) this.group.add(g); }
  b(n) { return BI[n]; }
  // place bone n (its parent must be placed already) with a model-space rotation
  put(n, q) { const i = BI[n], p = PARENT[n]; if (p) { const j = BI[p]; this.P[i].copy(OFF[n]).applyQuaternion(this.Q[j]).add(this.P[j]); } this.Q[i].copy(q); return this.P[i]; }
  rel(n, x, y, z) { const j = BI[PARENT[n]]; eul(_q2, x, y, z); return this.put(n, _q.copy(this.Q[j]).multiply(_q2)); }
  // two-bone chain to a target, bending toward pole
  ik(a, b, target, pole, end) {
    const A = FR[a], C = FR[b], i = BI[a], r = this.put(a, this.Q[BI[PARENT[a]]]), u = t1.copy(target).sub(r); let D = u.length(); const mx = (A.l + C.l) * .9995; D = clamp(D, Math.abs(A.l - C.l) + .02, mx); u.normalize(); const ca = clamp((A.l * A.l + D * D - C.l * C.l) / (2 * A.l * D), -1, 1), sa = Math.sqrt(1 - ca * ca), perp = t2.copy(pole).addScaledVector(u, -pole.dot(u)); if (perp.lengthSq() < 1e-6) perp.set(0, 0, 1); perp.normalize();
    const u1 = t3.copy(u).multiplyScalar(ca).addScaledVector(perp, sa), n = t4.crossVectors(perp, u).normalize(); basis(this.Q[i], u1, n).multiply(A.i); const k = this.put(b, _q2.copy(this.Q[i])); const u2 = t5.copy(r).addScaledVector(u, D).sub(k).normalize(); basis(this.Q[BI[b]], u2, n).multiply(C.i); return this.put(end, _q2.copy(this.Q[BI[b]]));
  }
  hand(L, wrist, d, t, pole, curl) { // d: wrist to knuckles, t: thumb side
    const H = FR['hand' + L]; this.ik('arm' + L, 'fore' + L, wrist, pole, 'hand' + L); const q = basis(new Q4(), d, t).multiply(H.i), fi = BI['fore' + L]; const rel = _q.copy(this.Q[fi]).invert().multiply(q), a = FR['fore' + L].d, dot = rel.x * a.x + rel.y * a.y + rel.z * a.z; _q2.set(a.x * dot, a.y * dot, a.z * dot, rel.w).normalize(); if (_q2.w < 0) _q2.set(-_q2.x, -_q2.y, -_q2.z, -_q2.w); _q2.slerp(IDQ, .45); this.Q[fi].multiply(_q2); this.put('hand' + L, q); this.curl(L, curl);
  }
  curl(L, [i1, i2, m, th]) { const H = FR['hand' + L], h = this.Q[BI['hand' + L]], axn = t6.crossVectors(H.d, H.n).normalize(); const c = (n, a) => { const j = BI[PARENT[n + L]]; this.put(n + L, _q.copy(this.Q[j]).multiply(_q2.setFromAxisAngle(axn, a))); }; c('ia', i1); c('ib', i1 * 1.05); c('ma', i2); c('mb', i2 * 1.05); const tx = t5.copy(H.d).multiplyScalar(L === 'R' ? 1 : -1); const j = BI['hand' + L]; this.put('ta' + L, _q.copy(this.Q[j]).multiply(_q2.setFromAxisAngle(tx, -th * .7)).multiply(ax(axn, th * .35))); this.put('tb' + L, _q.copy(this.Q[BI['ta' + L]]).multiply(_q2.setFromAxisAngle(axn, m)).multiply(ax(tx, -th * .4))); }
  hit(dx, dz, k = 1) { this.fl[0].kick(dz * 5 * k); this.fl[1].kick(dx * 5 * k); this.hurt = 1; }

  update(dt) {
    dt = Math.min(dt, .1); this.t += dt; if (this.ragdoll) { this.rag(dt); this.commit(); return; }
    const t = this.t, f0 = this.fl[0].update(dt), f1 = this.fl[1].update(dt); this.kick = this.fl[2].update(dt); this.hurt = damp(this.hurt, 0, 7, dt); this.mat.userData.u.uHit.value = this.hurt * .5; this.face(dt);
    if (this.seat) this.sit(dt); else this.locomote(dt, f0, f1); this.commit();
  }
  face(dt) { const u = this.mat.userData.u; this.blink -= dt; u.uBlink.value = this.blink < .16 && this.blink > 0 ? Math.max(.2, Math.sin((.16 - this.blink) / .16 * Math.PI)) : .2 + Math.min(.2, this.aim * .2); if (this.blink < 0) this.blink = Math.random() < .15 ? .3 : rand(1.6, 5.5); const s = this.sac ||= { t: 0, x: 0, y: 0, cx: 0, cy: 0 }; s.t -= dt; if (s.t < 0) { s.t = rand(.4, 2.4); s.x = rand(-.18, .18); s.y = rand(-.07, .06); } s.cx = damp(s.cx, s.x + this.lookX * .35, 34, dt); s.cy = damp(s.cy, s.y - this.lookY * .2, 34, dt); u.uLook.value.set(-s.cx, -s.cy); this.jawA = damp(this.jawA || 0, this.talk > 0 ? Math.max(0, noise2(this.t * 9, 3) - .32) * .42 * this.talk : 0, 22, dt); }

  locomote(dt, f0, f1) {
    const t = this.t, sp = Math.hypot(this.vx, this.vz); this.sp = damp(this.sp, sp, 11, dt); const S = this.sp, mv = smooth(.15, .9, S), run = smooth(2.6, 5.6, S), cr = this.crouch, pr = this.prone, sl = this.slide, air = this.air, br = Math.sin(t * 1.7) * (1 - run * .5);
    if (sp > .2) { this.dx = damp(this.dx, this.vx / sp, 9, dt); this.dz = damp(this.dz, this.vz / sp, 9, dt); } const dl = Math.hypot(this.dx, this.dz) || 1, dx = this.dx / dl, dz = this.dz / dl, back = dz > .35;
    let yr = ((this.yaw - this.lastYaw + Math.PI * 3) % TAU) - Math.PI; this.lastYaw = this.yaw; this.turn = damp(this.turn, dt > 0 ? clamp(Math.abs(yr / dt) * .22, 0, 1) : 0, 8, dt); const shuffle = this.turn * (1 - mv);
    const freq = lerp(.95, 1.55, smooth(1, 6, S)) * (1 + cr * .1), stride = S / freq, duty = lerp(.62, .36, run), pc = this.cyc; this.cyc = (this.cyc + dt * freq * Math.max(mv, shuffle * .9)) % 1; if ((pc < .5) !== (this.cyc < .5) && mv > .3) this.steps++;
    this.hipYaw = damp(this.hipYaw, mv * clamp(Math.atan2(-(back ? -dx : dx), -(back ? -dz : dz)), -.95, .95) * (1 - pr), 8, dt); const hy = this.hipYaw, ph = this.cyc * TAU;
    // pelvis
    const legLen = .925; let hipH = lerp(lerp(.955 - run * .035 - mv * .015, .60, cr), .150, pr); hipH = lerp(hipH, .235, sl); const bob = (Math.cos(ph * 2 + .6) * lerp(.014, .038, run)) * mv * (1 - pr) * (1 - sl), sway = Math.sin(ph) * .022 * mv * (1 - run * .5); const fwd = run * .20 * (back ? -.4 : 1) * mv, H = this.P[0].set(sway + this.lean * .16, hipH + bob + br * .002 - air * .02, cr * .06 + pr * .10 + sl * .20);
    const tuck = cr * .20, qh = eul(this.Q[0], -(fwd * .55 + tuck * .35) * (1 - pr) - pr * 1.46 + sl * .62, hy + Math.sin(ph) * .10 * mv, -Math.sin(ph) * .045 * mv + this.lean * -.10);
    const aimP = clamp(this.pitch, -1.2, 1.2) * (1 - pr * .6), brA = br * .010; const tw = -hy - Math.sin(ph) * .16 * mv;
    this.rel('spine', -(fwd * .3 + tuck * .7) * (1 - pr) + aimP * .22 + pr * .34 - sl * .25 + f0 * .4 + brA, tw * .45, -this.lean * .16 + f1 * .3); this.rel('chest', -(fwd * .15 + tuck * .35) * (1 - pr) + aimP * .33 + pr * .30 - sl * .30 + f0 * .6 - brA, tw * .55 - .10 * this.aim * this.wv, -this.lean * .18 + f1 * .5);
    const cq = this.Q[2], want = eul(new Q4(), aimP * .92 + this.lookY + pr * .0, this.lookX, -this.lean * .15 - this.aim * .10 * this.wv), n0 = _q.copy(cq).slerp(want, .5); this.put('neck', n0.clone()); this.put('head', _q.copy(this.Q[BI.neck]).slerp(want, .92).clone()); this.rel('jaw', this.jawA || 0, 0, 0);
    this.clav(br, 0);
    // legs
    for (const L of ['R', 'L']) {
      const s = L === 'R' ? 1 : -1, p = (this.cyc + (s > 0 ? 0 : .5)) % 1, k = BI['leg' + L]; let fx, fy = 0, fz, pitch = 0; const w = lerp(.115, .075, run) + cr * .05; let a; if (p < duty) a = lerp(.5, -.5, p / duty) * duty; else { const q = (p - duty) / (1 - duty), e = q * q * (3 - 2 * q); a = lerp(-.5, .5, e) * duty; fy = Math.sin(q * Math.PI) ** 1.2 * lerp(.075, .26, run) * (mv + shuffle * .6); pitch = lerp(lerp(-.65, -1.15, run), .30, smooth(.1, .95, q)) * mv; fz = 0; }
      if (p < duty) pitch = p < .1 ? lerp(.30, 0, p / .1) * mv : lerp(0, -.62, smooth(duty * .62, duty, p)) * mv; const off = a * stride * mv; fx = s * w + dx * off; fz = dz * off + .02 + (1 - mv) * (s > 0 ? .10 : -.10) * (1 - pr) * lerp(.6, 1, this.aim) - run * .02; let gy = .092 + fy + Math.max(0, -pitch) * .085;
      if (cr > .01) { fz += cr * (1 - mv) * (s > 0 ? .20 : -.16); if (s > 0) { gy += cr * (1 - mv) * .06; pitch -= cr * (1 - mv) * .75; } } if (this.ground && pr < .5) gy += clamp(this.ground(fx, fz), -.32, .32);
      if (pr > 0) { const cw = Math.sin(ph + (s > 0 ? 0 : Math.PI)) * .16 * mv; fx = lerp(fx, s * (.20 + Math.max(0, cw) * .8), pr); fz = lerp(fz, .98 + cw * -1, pr); gy = lerp(gy, .085, pr); pitch = lerp(pitch, -1.35, pr); }
      if (sl > 0) { fx = lerp(fx, s * .12, sl); fz = lerp(fz, s > 0 ? -.62 : -.10, sl); gy = lerp(gy, s > 0 ? .16 : .12, sl); pitch = lerp(pitch, s > 0 ? .55 : -.8, sl); }
      if (air > 0) { fx = lerp(fx, s * .10, air); fz = lerp(fz, s > 0 ? -.12 : .20, air); gy = lerp(gy, s > 0 ? .30 : .16, air); pitch = lerp(pitch, -.55, air); } if (this.climb > 0) { const q = Math.sin(this.t * 6 + (s > 0 ? 0 : Math.PI)); fx = lerp(fx, s * .13, this.climb); fz = lerp(fz, -.30, this.climb); gy = lerp(gy, .34 + q * .20, this.climb); }
      const foot = t6.set(fx, gy, fz), pole = v(Math.sin(-hy) * .6 + s * (.12 + cr * .28 + pr * .9), pr * -.4, -Math.cos(hy)); if (pr > .5) pole.set(s * 1, -.35, -.2); this.ik('leg' + L, 'shin' + L, foot.clone(), pole, 'foot' + L); const toe = s * -.12 + hy * .7; this.put('foot' + L, eul(new Q4(), pitch, toe, 0)); this.rel('toe' + L, Math.min(0, -pitch * .0) + Math.max(0, -pitch) * .75 * (p < duty && mv > .1 || cr * (1 - mv) > .3 && s > 0 ? 1 : 0), 0, 0);
    }
    if (this.arms) this.weapon(dt, { run, mv, ph, br, cr, pr });
  }
  clav(br, k) { for (const L of ['R', 'L']) { const s = L === 'R' ? 1 : -1; this.rel('clav' + L, 0, s * .10 * k, s * (.02 + br * .012)); } }
  // hold and solve both hands to the gun
  weapon(dt, { run, mv, ph, br, cr, pr }) {
    const g = this.gun, C = this.Q[2], cp = this.P[2]; if (!g) { for (const L of ['R', 'L']) { const s = L === 'R' ? 1 : -1, sw = Math.sin(ph + (s > 0 ? Math.PI : 0)) * lerp(.16, .34, run) * mv; const w = v(s * (.27 - run * .06), lerp(-.42, -.20, run) + Math.max(0, -sw) * .3, -.04 - run * .20 + sw).applyQuaternion(C).add(cp); this.hand(L, w, t1.set(s * -.05, lerp(-1, -.1, run), lerp(-.15, -1, run)).clone(), v(s * -.2, .1, -1).lerp(v(0, 1, -.1), run), v(s * .5, -.2, 1), [.45, .5, .3, .35]); } return; }
    const d = g.userData.def, pi = !!d.pistol, A = this.aim, sp = this.sprint * run, lo = (1 - A) * (1 - sp), aimQ = eul(new Q4(), clamp(this.pitch, -1.3, 1.3) + this.kick * .05, 0, 0), sh = B.armR, bob = Math.sin(ph * 2) * .012 * mv;
    // weapon frame in chest space for the relaxed carry, in aim space when up
    const pA = pi ? v(.03, .215, -.50) : d.rocket ? v(.17, .20, -.20) : v(.105, .155, -.235), qA = aimQ; pA.applyQuaternion(aimQ).add(cp); pA.y += bob * .5; pA.z += this.kick * .02;
    const pL = pi ? v(.05, .02, -.34) : v(.10, .02 + br * .004, -.27), qL = eul(new Q4(), pi ? -.7 : -.52, pi ? .15 : .42, pi ? 0 : -.18), pS = v(.10, .03 + Math.sin(ph * 2) * .025, -.25 + Math.sin(ph) * .03), qS = eul(new Q4(), .30, 1.0, -.45); pL.applyQuaternion(C).add(cp); pS.applyQuaternion(C).add(cp); qL.premultiply(C); qS.premultiply(C);
    const P = pL.multiplyScalar(lo).addScaledVector(pA, A * (1 - sp)).addScaledVector(pS, sp), q = qL.slerp(qA, A).slerp(qS, sp); if (this.meleeT >= 0) { const m = Math.sin(clamp(this.meleeT, 0, 1) * Math.PI); P.add(v(-.05, .05, -.28).multiplyScalar(m)); q.multiply(ax(Y, m * 1.1)); }
    const rl = this.reload; if (rl >= 0) q.multiply(eul(new Q4(), .28 * Math.sin(rl * Math.PI), 0, -.35 * Math.sin(rl * Math.PI)));
    this.solve(g, P, q, { lo, pi, A });
  }
  // both hands onto a gun placed at P,q; o.mag/o.left override the support hand
  solve(g, P, q, o = {}) {
    const d = g.userData.def, pi = !!d.pistol, C = this.Q[2], cp = this.P[2], rl = o.fp ? -1 : this.reload;
    this.gp.copy(P); this.gq.copy(q); g.position.copy(P); g.quaternion.copy(q); const G = (x, y, z) => v(x, y, z).applyQuaternion(q).add(P), D = (x, y, z) => v(x, y, z).applyQuaternion(q), k = g.userData;
    // right hand round the grip
    { const e = o.right; const w = G(.028, -.052, .092), hd = D(-.10, .06, -1), ht = D(-.12, 1, .22); let cu = [1.0 - (o.trig || 0) * -.22, 1.32, .5, .55]; if (e) { w.lerp(G(...e.p), e.w); hd.lerp(D(...e.d), e.w).normalize(); ht.lerp(D(...e.t), e.w).normalize(); if (e.c) cu = cu.map((c, i) => lerp(c, e.c[i], e.w)); } this.hand('R', w, hd, ht, v(.75, -.85, .35), cu); }
    // left hand: fore-end, magazine during reloads, or a grenade throw
    let w, hd, ht, cu; const f = k.fore; if (d.grab === 'vert') { w = G(f.x - .034, f.y - .012, f.z + .082); hd = D(.12, .05, -1); ht = D(.15, 1, .15); cu = [1.25, 1.3, .6, .6]; } else if (d.grab === 'pistol') { w = G(-.045, -.070, .075); hd = D(.42, -.02, -.9); ht = D(.1, 1, .1); cu = [1.15, 1.2, .1, .2]; } else { w = G(f.x - .052, f.y - .040, f.z + .070); hd = D(.45, .16, -.90); ht = D(-.75, .62, -.32); cu = [.95, 1.0, .35, .35]; }
    if (o.fp) { if (o.left) { const e = o.left; w.lerp(e.g ? G(...e.p) : v(...e.p), e.w); hd.lerp(e.g ? D(...e.d) : v(...e.d), e.w).normalize(); ht.lerp(e.g ? D(...e.t) : v(...e.t), e.w).normalize(); if (e.c) cu = cu.map((c, i) => lerp(c, e.c[i], e.w)); } this.hand('L', w, hd, ht, v(-.7, -.9, .25), cu); return; }
    const mag = k.parts.mag; mag.visible = true; mag.position.copy(k.magHome); if (rl >= 0 && d.mw) { const m = k.magHome, a = smooth(.05, .22, rl) - smooth(.78, .95, rl), out = smooth(.24, .40, rl) - smooth(.50, .70, rl), mp = v(m.x, m.y - .09 - out * .24, m.z + out * .16); mag.position.set(m.x, m.y - out * .26, m.z + out * .17); mag.visible = !(rl > .38 && rl < .52); w.lerp(G(mp.x - .035, mp.y - .02, mp.z + .055), a); hd.lerp(D(.35, .25, -.9), a).normalize(); ht.lerp(D(-.2, 1, 0), a).normalize(); }
    if (this.throwT >= 0) { const r = clamp(this.throwT, 0, 1), up = Math.sin(r * Math.PI), c = v(-.34, lerp(.05, .42, smooth(0, .4, r)), lerp(.10, -.52, smooth(.35, .75, r))).applyQuaternion(C).add(cp); w.lerp(c, Math.min(1, up * 1.6)); }
    this.hand('L', w, hd, ht, v(-.65, -.95, .10), cu);
  }

  // first-person arms: chest pinned under the camera, camera at the origin
  fp(g, P, q, o) { this.P[0].set(0, -.75, .10); this.Q[0].identity(); this.put('spine', IDQ.clone()); this.put('chest', IDQ.clone()); this.P[2].set(0, -.36 + (o.drop || 0), .10); this.put('neck', IDQ.clone()); this.put('head', IDQ.clone()); this.rel('jaw', 0, 0, 0); this.clav(0, 1); for (const L of ['R', 'L']) { for (const n of ['leg', 'shin', 'foot', 'toe']) this.put(n + L, IDQ.clone()); } this.solve(g, P, q, { ...o, fp: 1 }); this.commit(); }

  // ------------------------------------------------------------ seated idle
  sit(dt) {
    const s = this.seat, t = this.t; s.t = (s.t || 0) + dt; s.tapA ??= 0; s.next ??= rand(3, 6); s.mode ??= 'tap'; s.look ??= { t: 0, x: 0, y: 0 }; s.w ??= {}; s.style ??= 0;
    // foot tapping comes and goes; larger gestures are queued between
    s.next -= dt; if (s.next < 0) { const L = s.style === 2 ? ['still', 'tap', 'look', 'nod'] : ['tap', 'tap', 'watch', 'look', 'gear', 'headset', 'roll', 'tap', 'still']; let m; do m = L[Math.floor(Math.random() * L.length)]; while (m === s.mode && m !== 'tap'); s.mode = m; s.mt = 0; s.next = { tap: rand(4, 9), watch: 3.6, look: rand(3, 5), gear: 4.2, headset: 3.2, roll: 3, nod: 2.5, still: rand(2, 5) }[m]; } s.mt = (s.mt || 0) + dt;
    const W = (n) => (s.w[n] = damp(s.w[n] || 0, s.mode === n ? 1 : 0, 4.2, dt)), tap = W('tap'), wa = W('watch'), ge = W('gear'), hs = W('headset'), ro = W('roll'), no = W('nod');
    const lk = s.look; lk.t -= dt; if (lk.t < 0) { lk.t = rand(1.4, 4.5); lk.x = s.focus && Math.random() < .5 ? s.focus : rand(-.75, .75); lk.y = rand(-.22, .16); } s.hx = damp(s.hx || 0, lerp(lk.x, .42, wa) * (1 - ge * .7) * (1 - hs * .5) + this.lookX, 3.4, dt); s.hy = damp(s.hy || 0, lerp(lerp(lk.y, -.62, wa), -.72, ge) + no * Math.sin(t * 7) * .10, 3.6, dt);
    const br = Math.sin(t * 1.45), sway = (noise2(t * .35, 1) - .5) * .09, jolt = (noise2(t * 2.1, 5) - .5) * .035 + (s.jolt || 0), lean = lerp(-.20, -.34, ge) + br * .012 + wa * -.06, H = s.h ?? .50;
    this.P[0].set(sway * .12, H + jolt * .10, s.z || 0); eul(this.Q[0], .10, 0, sway * .5); this.rel('spine', lean * .55 - .05, sway * .4, -sway * .5 + jolt * .3); this.rel('chest', lean * .55 + br * .014 + ro * Math.sin(s.mt * 3) * .06, s.hx * .16, -sway * .4 + ro * Math.sin(s.mt * 2.4) * .07);
    const wq = eul(new Q4(), s.hy, s.hx, Math.sin(t * .8) * .02 - sway * .3); this.put('neck', _q.copy(this.Q[2]).slerp(wq, .45).clone()); this.put('head', _q.copy(this.Q[BI.neck]).slerp(wq, .95).clone()); this.rel('jaw', this.jawA || 0, 0, 0); for (const L of ['R', 'L']) { const q = L === 'R' ? 1 : -1; this.rel('clav' + L, 0, 0, q * (br * .02 + ro * (.18 + .18 * Math.sin(s.mt * 3.2)))); }
    // legs: heel stays planted while the ball of the right foot taps the beat
    const beat = (t * 2.15) % 1, bt = Math.sin(clamp(beat / .55, 0, 1) * Math.PI); for (const L of ['R', 'L']) { const q = L === 'R' ? 1 : -1, tp = q === (s.tapFoot || 1) ? tap * bt : 0, bounce = q !== (s.tapFoot || 1) ? hs * .0 + W('still') * 0 : 0, ap = tp * .30, spread = (s.spread ?? .20) + (q > 0 ? .02 : 0), fz = (q > 0 ? -.47 : -.40) + (s.z || 0) + (s.fz || 0); const an = v(q * spread, .092 + tp * .012 + bounce * .03, fz + tp * .004); this.ik('leg' + L, 'shin' + L, an, v(q * .30, .55, -1), 'foot' + L); this.put('foot' + L, eul(new Q4(), ap, q * -.22, 0)); this.rel('toe' + L, tp * .10, 0, 0); }
    // arms
    const C = this.Q[2], cp = this.P[2], g = this.gun; let rw, rd, rt, rc, lw, ld, lt, lc; const thigh = (L) => { const a = this.P[BI['leg' + L]], b = this.P[BI['shin' + L]]; return a.clone().lerp(b, .66).add(v(0, .088, 0)); };
    if (g && s.gun !== 0) { // rifle upright between the knees, hands folded over it
      const p = v(.045 + sway * .1, H + .115 + jolt * .1, -.30 + (s.z || 0)); const q = eul(new Q4(), 1.36 + sway * .3, .10, .06 + sway * .4); g.position.copy(p); g.quaternion.copy(q); const G = (x, y, z) => v(x, y, z).applyQuaternion(q).add(p), D = (x, y, z) => v(x, y, z).applyQuaternion(q); const f = g.userData.fore; rw = G(.070, .020, -.120); rd = D(-.55, .05, -.80); rt = D(.20, 1, -.1); rc = [.95, 1.05, .4, .4]; rw = G(.050, .045, f.z + .10); rd = D(-.62, .18, -.72); rt = D(-.3, .1, -.95); lw = G(-.075, .055, f.z - .02); ld = D(.72, .05, -.55); lt = D(-.15, .3, -.9); lc = [1.0, 1.1, .4, .4]; if (d3(g)) { rw = G(.055, .02, -.02); }
    } else { const a = thigh('R'), b = thigh('L'); rw = a.clone().add(v(.03, .02, .10)); rd = v(-.18, -.10, -1); rt = v(-1, .05, .1); rc = [.30 + .1 * Math.sin(t * 2.15 * TAU) * tap, .32, .2, .15]; lw = b.clone().add(v(-.03, .02, .10)); ld = v(.18, -.10, -1); lt = v(1, .05, .1); lc = [.35, .4, .2, .15]; }
    const mixH = (w, p, d, tt, c, P, Dv, T, Cu) => { const e = w * w * (3 - 2 * w); p.lerp(P, e); p.y += Math.sin(w * Math.PI) * .05; d.lerp(Dv, e).normalize(); tt.lerp(T, e).normalize(); for (let i = 0; i < 4; i++) c[i] = lerp(c[i], Cu[i], e); }; const cs = (x, y, z) => v(x, y, z).applyQuaternion(C).add(cp);
    mixH(wa, lw, ld, lt, lc, cs(-.13, .06, -.30), v(1, .10, -.18), v(-.1, .75, -.6), [.7, .75, .3, .3]); // look at the watch
    mixH(ge, rw, rd, rt, rc, cs(.115 + Math.sin(s.mt * 5) * .012, -.02 + Math.sin(s.mt * 7) * .010, -.235), v(-.8, -.25, .30), v(-.1, 1, .1), [.8, .9, .3, .4]); mixH(ge, lw, ld, lt, lc, cs(-.10, -.10, -.24), v(.85, -.1, .25), v(0, 1, 0), [.8, .9, .3, .4]); // tug the mag pouches
    { const hd = this.P[BI.head], hq = this.Q[BI.head]; mixH(hs, rw, rd, rt, rc, v(.150, .055, .060).applyQuaternion(hq).add(hd), v(-.15, 1, -.10), v(-.1, .1, -1), [.35, .75, .3, .2]); } // finger to the earpiece
    this.hand('R', rw, rd, rt, v(.8, -.55, .45), rc); this.hand('L', lw, ld, lt, v(-.8, -.55, .45), lc);
  }

  // ------------------------------------------------------------ ragdoll
  die(ix, iy, iz, ground, at) { // impulse in model space
    const n = this.rn = ['hips', 'chest', 'neck', 'head', 'armR', 'armL', 'foreR', 'foreL', 'handR', 'handL', 'legR', 'legL', 'shinR', 'shinL', 'footR', 'footL'], p = this.rp = n.map((k) => { const a = this.P[BI[k]].clone(); if (k === 'head') a.add(v(0, .10, 0).applyQuaternion(this.Q[BI.head])); return a; }), dvx = this.vx, dvz = this.vz; this.ro = p.map((a, i) => { const k = 1 / 60, h = i < 6 ? 1 : .35, hd = at === 'head' && (i === 3 || i === 2) ? 2.4 : 1; return a.clone().sub(v((dvx * .8 + ix * h * hd) * k, (iy * h) * k, (dvz * .8 + iz * h * hd) * k)); }); const I = (k) => n.indexOf(k); this.rc = []; const c = (a, b, s = 1) => this.rc.push([I(a), I(b), p[I(a)].distanceTo(p[I(b)]), s]);
    for (const [a, b] of [['hips', 'chest'], ['chest', 'neck'], ['neck', 'head'], ['chest', 'head'], ['armR', 'armL'], ['armR', 'chest'], ['armL', 'chest'], ['armR', 'neck'], ['armL', 'neck'], ['armR', 'hips'], ['armL', 'hips'], ['legR', 'legL'], ['legR', 'hips'], ['legL', 'hips'], ['legR', 'chest'], ['legL', 'chest'], ['armR', 'legL'], ['armL', 'legR'], ['armR', 'legR'], ['armL', 'legL']]) c(a, b); for (const L of ['R', 'L']) { c('arm' + L, 'fore' + L); c('fore' + L, 'hand' + L); c('leg' + L, 'shin' + L); c('shin' + L, 'foot' + L); }
    this.rmin = [['shinR', 'shinL', .16], ['footR', 'footL', .18], ['handR', 'hips', .20], ['handL', 'hips', .20], ['handR', 'chest', .22], ['handL', 'chest', .22], ['footR', 'legR', .46], ['footL', 'legL', .46], ['head', 'armR', .20], ['head', 'armL', .20], ['foreR', 'chest', .20], ['foreL', 'chest', .20], ['handR', 'armR', .24], ['handL', 'armL', .24]].map(([a, b, d]) => [I(a), I(b), d]); this.rr = n.map((k) => (k === 'hips' || k === 'chest' ? .125 : k === 'head' ? .095 : k.startsWith('leg') || k.startsWith('arm') ? .085 : k.startsWith('foot') ? .06 : .05)); this.rg = ground; this.ragdoll = true; this.rt = 0; this.pa = {}; if (this.gun) { this.gv = v(ix * .3, 1.2, iz * .3); this.gun.userData.parts.mag.visible = true; }
  }
  rag(dt) {
    this.rt += dt; if (this.rt < 6) { const p = this.rp, o = this.ro, N = Math.max(1, Math.round(dt * 60)); for (let s = 0; s < Math.min(N, 4); s++) { for (let i = 0; i < p.length; i++) { const a = p[i], b = o[i], q = this.rt > 2.5 ? .90 : .985, x = (a.x - b.x) * q, y = (a.y - b.y) * q, z = (a.z - b.z) * q; b.copy(a); a.x += x; a.y += y - 9.8 / 3600 * 1.15; a.z += z; } for (let it = 0; it < 5; it++) { for (const [i, j, L] of this.rc) { const a = p[i], b = p[j], x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, d = Math.hypot(x, y, z) || 1e-5, k = (d - L) / d * .5; a.x += x * k; a.y += y * k; a.z += z * k; b.x -= x * k; b.y -= y * k; b.z -= z * k; } for (const [i, j, L] of this.rmin) { const a = p[i], b = p[j], x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, d = Math.hypot(x, y, z) || 1e-5; if (d < L) { const k = (d - L) / d * .5; a.x += x * k; a.y += y * k; a.z += z * k; b.x -= x * k; b.y -= y * k; b.z -= z * k; } }
      for (let i = 0; i < p.length; i++) { const a = p[i], r = this.rr[i]; if (it === 0 || it === 4) this['g' + i] = this.rg ? this.rg(a, r, o[i]) : 0; const g = this['g' + i]; if (a.y < g + r) { a.y = g + r; o[i].x = lerp(o[i].x, a.x, .28); o[i].z = lerp(o[i].z, a.z, .28); } } } } }
    const p = this.rp, n = this.rn, g = (k) => p[n.indexOf(k)], right = v().subVectors(g('legR'), g('legL')), upv = v().subVectors(g('chest'), g('hips')).normalize(), sr = v().subVectors(g('armR'), g('armL')); const O = (u, r) => { const z = v().crossVectors(r, u).normalize(), x = v().crossVectors(u, z).normalize(); return new Q4().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, u, z)); };
    this.P[0].copy(g('hips')); const qh = O(upv, right), qc = O(v().subVectors(g('neck'), g('chest')).lerp(upv, .3).normalize(), sr); this.Q[0].copy(qh); this.put('spine', qh.clone().slerp(qc, .5)); this.put('chest', qc); this.put('neck', qc.clone()); this.put('head', O(v().subVectors(g('head'), g('neck')).normalize(), sr)); this.rel('jaw', .16, 0, 0);
    for (const L of ['R', 'L']) { const s = L === 'R' ? 1 : -1; this.put('clav' + L, qc.clone()); const lim = (a, b, c, e, pole) => { const d = v().subVectors(g(c + L), g(b + L)), u = v().subVectors(g(c + L), g(a + L)).normalize(), pr = v().subVectors(g(b + L), g(a + L)); pr.addScaledVector(u, -pr.dot(u)); if (pr.length() < .02) pr.copy(pole); this.ik(a + L, b + L, this.put(a + L, qc.clone()).clone().add(v().subVectors(g(c + L), g(a + L))), pr.normalize(), e); }; lim('arm', 'fore', 'hand', 'hand' + L, v(0, 0, 1).applyQuaternion(qc)); this.put('hand' + L, this.Q[BI['fore' + L]].clone()); this.curl(L, [.5, .6, .3, .3]); lim('leg', 'shin', 'foot', 'foot' + L, v(0, 0, -1).applyQuaternion(qh)); this.put('foot' + L, this.Q[BI['shin' + L]].clone().multiply(ax(X, -.5))); this.rel('toe' + L, 0, 0, 0); }
    if (this.gun && this.gv) { const u = this.gun, r = this.rg ? this.rg(u.position, .05) : 0; if (u.position.y > r + .04) { this.gv.y -= 9.8 * dt; u.position.addScaledVector(this.gv, dt); u.rotateZ(dt * 4); u.rotateX(dt * 2); } else { u.position.y = r + .04; const e = new THREE.Euler().setFromQuaternion(u.quaternion, 'YXZ'); u.quaternion.setFromEuler(new THREE.Euler(0, e.y, 1.52, 'YXZ')); this.gv = null; } }
  }
  commit() { // model-space rotations to bone locals
    for (let i = 0; i < BONES.length; i++) { const p = PARENT[BONES[i]]; if (p) this.bones[i].quaternion.copy(this.Q[BI[p]]).invert().multiply(this.Q[i]); else { this.bones[i].quaternion.copy(this.Q[i]); this.bones[i].position.copy(this.P[i]); } }
    this.group.rotation.y = this.ragdoll ? this.group.rotation.y : this.yaw;
  }
  worldOf(n, out) { return out.copy(this.P[BI[n]]).applyQuaternion(this.group.quaternion).add(this.group.position); }
  dispose() { this.group.removeFromParent(); this.mat.dispose(); this.mesh.skeleton.dispose(); }
  demo(pose, makeGun, gun) { // for the QA page
    if (gun !== 'none') this.setGun(makeGun(gun, { uni: this.uni })); const run = (n) => { for (let i = 0; i < n; i++) this.update(1 / 60); };
    const D = { idle: {}, aim: { aim: 1 }, walk: { vz: -1.6, aim: .3 }, run: { vz: -5.6, sprint: 1 }, crouch: { crouch: 1, aim: 1 }, cwalk: { crouch: 1, vz: -1.5, aim: 1 }, prone: { prone: 1, aim: 1 }, slide: { slide: 1, vz: -6, aim: 1 }, jump: { air: 1, aim: .5 }, strafe: { vx: 2.6, aim: 1 }, up: { aim: 1, pitch: .6 }, reload: { aim: .4, reload: .3 }, sit: { seat: {} }, watch: { seat: { mode: 'watch', next: 9 } }, headset: { seat: { mode: 'headset', next: 9 } }, gear: { seat: { mode: 'gear', next: 9 } }, dead: {} }[pose]; Object.assign(this, D); run(pose === 'watch' || pose === 'headset' ? 80 : 97); if (pose === 'dead') { this.die(1.2, .8, 2.6, () => 0, 'head'); run(140); }
  }
}
const IDQ = new Q4(), d3 = () => false;
