// Everything on screen in 3D: athletes, disc, markers, cameras. Draws a "frame"
// (plain data) so the same code shows local play, replays and online snapshots.
import * as THREE from 'three';
import { Athlete } from './athlete.js';
import { Motion } from './motion.js';
import { Stadium } from './stadium.js';
import { teamKit, lum, mix, FONT } from './kit.js';
import { lookOf, leftyOf } from './look.js';
import { normalOf } from './disc.js';
const V = THREE.Vector3, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (k, dt) => 1 - Math.exp(-dt * k);

/** Flatten a live Match into drawable data. */
export function frameOf(m) {
  const ix = (p) => (p ? m.ps.indexOf(p) : -1), D = m.disc;
  return { phase: m.phase, t: m.t, score: m.score, q: m.q, clock: m.clock, stall: m.phase === 'live' ? m.stall : 0, flow: m.flow, off: m.off, dir: m.dir, over: m.over, running: m.running, set: m.set, run: m.pointN,
    ps: m.ps.map((p) => ({ team: p.team, id: p.id, x: p.x, z: p.z, y: p.y, vx: p.vx, vz: p.vz, face: p.face, act: p.act, at: p.at, ad: p.ad, hand: p.hand, hside: p.hside, slide: p.slide, e: p.e, slot: p.team === m.off && p.slot != null ? p.slot : -1, up: p.act === 'wind' ? p.thr?.up : 0 })),
    disc: { x: D.x, y: D.y, z: D.z, az: D.az, np: D.np, bk: D.bk, spin: D.spin, mode: D.mode, vx: D.vx, vy: D.vy, vz: D.vz },
    holder: ix(m.holder), marker: ix(m.marker), puller: ix(m.puller), pick: m.phase === 'dead' ? ix(m.pick) : -1, ctrl: [ix(m.ctrl[0]), ix(m.ctrl[1])], land: m.phase === 'air' || m.phase === 'pulled' ? m.land : null, airT: m.airT || 0, to: m.phase === 'air' ? ix(m.intended) : -1, scorer: ix(m.scorer), thr: ix(m.thrower), pullT: m.pullT || 0, lockOut: m.lockOut, callFor: m.callFor || 0 };
}

function discMesh() {
  const pts = [[0, .030], [.075, .030], [.105, .027], [.125, .018], [.136, .004], [.137, -.006], [.132, -.010], [.128, -.004], [.120, .012], [.1, .020], [0, .022]].map(([x, y]) => new THREE.Vector2(x, y)); const g = new THREE.LatheGeometry(pts, 40);
  { const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, .5 + p.getX(i) / .28, .5 + p.getZ(i) / .28); }
  const c = document.createElement('canvas'); c.width = c.height = 512; const k = c.getContext('2d'); k.fillStyle = '#f8f8f4'; k.fillRect(0, 0, 512, 512); k.translate(256, 256); k.lineWidth = 12; k.strokeStyle = '#0b2f5e'; k.beginPath(); k.arc(0, 0, 196, 0, 7); k.stroke(); k.lineWidth = 34; k.strokeStyle = '#5f9fd0'; k.beginPath(); k.arc(0, 0, 166, .5, 2.64); k.stroke(); k.beginPath(); k.arc(0, 0, 166, 3.64, 5.78); k.stroke(); k.fillStyle = '#0b2f5e'; k.font = `800 104px ${FONT}`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('BROOKS', 0, -26); k.font = `800 96px ${FONT}`; k.fillText('27', 0, 60);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: .38, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .12 })); m.castShadow = true; return m;
}
const ringGeo = (a, b, n = 48) => { const g = new THREE.RingGeometry(a, b, n); g.rotateX(-Math.PI / 2); return g; };

export class Stage {
  constructor(canvas) {
    this.canvas = canvas; this.R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); const R = this.R; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(50, 1, .1, 900); this.q = 2; this.men = new Map(); this.stad = null; this.look = new V(0, 1, 0); this.pos = new V(0, 8, -20); this.yaw = 0; this.fov = 50; this.camMode = 'field'; this.time = 0; this.shake = 0;
    this.disc = discMesh(); this.disc.scale.setScalar(1.0936 * 1.22); this.scene.add(this.disc); this.dOff = new V(); this.dPos = new V(0, .05, 0); this.dMode = ''; this.spin = 0;
    const M = (c, o = .9) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3 });
    this.ring = [0, 1].map(() => { const g = new THREE.Group(); const a = new THREE.Mesh(ringGeo(.62, .74), M('#ffffff', .95)), b = new THREE.Mesh(ringGeo(.78, .84), M('#ffffff', .55)); const ar = new THREE.Mesh(new THREE.CircleGeometry(.16, 3).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).translate(0, 0, .98), M('#ffffff', .95)); g.add(a, b, ar); g.visible = false; g.position.y = .03; this.scene.add(g); return g; });
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(.24, 24).rotateX(-Math.PI / 2), M('#000000', .45)); this.scene.add(this.blob);
    this.target = new THREE.Group(); this.tA = new THREE.Mesh(ringGeo(.9, 1.02), M('#ffffff', .9)); this.tB = new THREE.Mesh(ringGeo(.94, 1), M('#ffffff', .6)); this.target.add(this.tA, this.tB); this.target.position.y = .04; this.scene.add(this.target); this.target.visible = false;
    this.mates = new THREE.InstancedMesh(ringGeo(.5, .58, 28), M('#ffffff', .5), 14); this.mates.frustumCulled = false; this.scene.add(this.mates);
    const n = this.tn = 34; this.tp = Array.from({ length: n }, () => new V()); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 8), 4)); const ix = []; for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); this.trail = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); this.trail.frustumCulled = false; this.scene.add(this.trail); this.tCol = new THREE.Color('#ffffff'); this.tLen = 0;
    this.fill = new THREE.DirectionalLight('#fff4e6', 0); this.scene.add(this.fill, this.fill.target); this.resize(); addEventListener('resize', () => this.resize());
  }
  quality(q) { this.q = q; this.resize(); if (this.stad && this.stad.o.q !== q) this.venue(this.stad.o); }
  resize() { const box = this.canvas.closest('#app'), w = box?.clientWidth || innerWidth, h = box?.clientHeight || innerHeight; this.R.setPixelRatio(Math.min(devicePixelRatio || 1, (this.pr || [1, 1.35, 2])[this.q]) * (this.rs || 1)); this.R.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.w = w; this.h = h; }
  venue(o) { this.stad?.dispose(); this.stad = new Stadium(this.scene, { ...o, q: this.q }); this.stad.o = { ...o, q: this.q }; this.R.toneMappingExposure = this.stad.T.exp; }
  /** T: [home, away] team objects with rosters. */
  teams(T, kits) { this.clear(); this.T = T; this.kits = kits || [teamKit(T[0], true), teamKit(T[1], false)]; this.roster = T.map((t) => Object.fromEntries([...t.players, ...(t.reserves || [])].map((p) => [p.i, p]))); this.cols = T.map((t, i) => { const c = i ? t.colors.find((x) => lum(x) > .25) || '#ffffff' : t.colors.find((x) => lum(x) > .2) || '#ffffff'; return c; }); if (this.cols[0].toLowerCase() === this.cols[1].toLowerCase()) this.cols[1] = '#ffffff'; }
  clear() { for (const m of this.men.values()) m.a.dispose(); this.men.clear(); this.last = null; }
  man(t, id) {
    const k = t + id; let e = this.men.get(k); if (!e) { const p = this.roster[t][id] || { i: id, f: '', l: '?', n: 0, a: [] }; const a = new Athlete(lookOf(p), this.kits[t], p.n, p.l, { shadow: this.q > 0, hi: !!this.hiMen }); this.scene.add(a.group); e = { a, m: new Motion(a), p, lefty: leftyOf(p), s: {}, team: t, seen: 0 }; this.men.set(k, e); if (this.men.size > 26) { const old = [...this.men].filter(([, v]) => v !== e && !v.on).sort((x, y) => x[1].seen - y[1].seen)[0]; if (old) { old[1].a.dispose(); this.men.delete(old[0]); } } } e.seen = this.time; return e;
  }
  /** Build upcoming players ahead of time, one per call; returns true when all are ready. */
  warm(list) { for (const [t, id] of list) if (!this.men.has(t + id)) { this.man(t, id).a.group.visible = false; return false; } return true; }

  draw(f, dt, o = {}) { // o: {me, emotes, live, replay}
    this.time += dt; const D = f.disc, air = D.mode === 'air'; this.f = f; const dp = this.dPos; for (const e of this.men.values()) e.on = false;
    const dv = this.dv || (this.dv = new V()); dv.set(D.x, D.y, D.z);
    f.ps.forEach((p, i) => {
      const e = this.man(p.team, p.id), g = e.a.group, s = e.s; e.on = true; g.visible = true; g.position.set(p.x, p.act === 'layout' ? Math.max(0, p.y * .7) : p.y, p.z); g.rotation.y = p.face; Object.assign(s, { vx: p.vx, vz: p.vz, y: p.y, face: p.face, act: p.act, at: p.at, ad: p.ad, hand: p.hand || 'bh', slide: p.slide, hside: p.hside, lefty: e.lefty, holder: i === f.holder && f.phase !== 'goal', marker: i === f.marker, def: p.team !== f.off && f.phase !== 'pull' && f.phase !== 'goal' }); s.blkFlip = p.hside ? (p.hside * Math.cos(p.face) > 0 ? -1 : 1) * (e.lefty ? -1 : 1) : 1;
      s.look = o.eyes ? this.cam.position : i === f.holder ? null : dv; s.disc = air && f.phase !== 'pull' && !(i === f.thr && f.airT < .7) && !(i === f.marker) ? dv : (f.phase === 'goal' || p.act === 'catch') ? null : null; if (air && f.airT < .25 && Math.hypot(p.x - D.x, p.z - D.z) < 3) s.disc = null; s.emote = o.emotes ? o.emotes(p, i, f) : null; e.m.update(s, dt);
    });
    for (const e of this.men.values()) if (!e.on) e.a.group.visible = false;
    // disc
    const h = f.holder >= 0 && D.mode === 'held' ? this.man(f.ps[f.holder].team, f.ps[f.holder].id) : null; const tgt = this.v1 || (this.v1 = new V()); const nn = this.v2 || (this.v2 = new V()); if (h) { tgt.copy(h.m.disc); nn.copy(h.m.discN); if (f.phase === 'goal' && this.spike(f, tgt, dt)) nn.set(0, 1, 0); } else { tgt.copy(dv); const a = normalOf(D); nn.set(a[0], a[1], a[2]); if (D.mode === 'ground') nn.set(0, 1, 0); }
    const mode = D.mode + (h ? f.holder : ''); if (mode !== this.dMode) { this.dOff.copy(dp).sub(tgt); if (this.dOff.length() > 4) this.dOff.set(0, 0, 0); this.dMode = mode; if (air) this.tLen = 0; } this.dOff.multiplyScalar(Math.exp(-dt * (h ? 16 : 13))); dp.copy(tgt).add(this.dOff); this.disc.position.copy(dp); this.spin += dt * (air ? 26 * D.spin : 0); const q = this.dq || (this.dq = new THREE.Quaternion()), q2 = this.dq2 || (this.dq2 = new THREE.Quaternion()), up = this.up || (this.up = new V(0, 1, 0)); q.setFromUnitVectors(up, nn); q2.setFromAxisAngle(up, this.spin); q.multiply(q2); if (h) this.disc.quaternion.slerp(q, ease(18, dt)); else this.disc.quaternion.copy(q); this.disc.visible = f.ps.length > 0 && !o.noDisc;
    this.blob.visible = this.disc.visible && !h; this.blob.position.set(dp.x, .035, dp.z); this.blob.scale.setScalar(1 + dp.y * .12); this.blob.material.opacity = clamp(.55 - dp.y * .045, .15, .55);
    this.trailStep(air, dt, f); this.marks(f, dt, o); this.camera(f, dt, o);
    if (this.stad) { const c = this.camF || dp; this.stad.shR = this.camMode === 'orbit' || o.close ? 14 : 36; this.stad.update(dt, c, this.cam); if (this.T) this.stad.score(f, this.T); }
    this.fill.intensity = o.close ? .95 : 0; if (o.close) { this.fill.position.copy(this.cam.position); this.fill.position.y += 1.2; this.fill.target.position.copy(this.look); this.fill.target.updateMatrixWorld(); }
    this.R.render(this.scene, this.cam);
  }
  spike(f, tgt) { const t = f.t, p = f.ps[f.scorer]; if (!p || t < .95) return false; const u = t - .95, x = p.x + Math.sin(p.face) * (.9 + u * 2.2), z = p.z + Math.cos(p.face) * (.9 + u * 2.2); const b = u < .12 ? 1.6 * (1 - u / .12) : Math.max(0, Math.abs(Math.sin((u - .12) * 5.2)) * .9 * Math.exp(-(u - .12) * 1.6)); tgt.set(x, .05 + b, z); if (u > 1.6) { tgt.set(p.x + Math.sin(p.face) * 4.4, .05, p.z + Math.cos(p.face) * 4.4); } return true; }
  trailStep(on, dt, f) {
    const P = this.tp, n = this.tn; if (on) { for (let i = n - 1; i > 0; i--) P[i].copy(P[i - 1]); P[0].copy(this.dPos); this.tLen = Math.min(n, this.tLen + 1); this.tA2 = 1; } else this.tA2 = Math.max(0, (this.tA2 || 0) - dt * 4); const L = this.tLen, pos = this.trail.geometry.attributes.position, col = this.trail.geometry.attributes.color, a = this.v3 || (this.v3 = new V()), b = this.v4 || (this.v4 = new V()); this.trail.visible = L > 2 && this.tA2 > 0; if (!this.trail.visible) return; const hot = f.flow[f.off] > 85, c = this.tCol;
    for (let i = 0; i < n; i++) { const k = Math.min(i, L - 1), p = P[k], q = P[Math.min(L - 1, k + 1)]; a.copy(p).sub(q); b.copy(this.cam.position).sub(p); a.cross(b); if (a.lengthSq() < 1e-8) a.set(1, 0, 0); a.normalize().multiplyScalar(.13 * (1 - i / n)); pos.setXYZ(i * 2, p.x + a.x, p.y + a.y, p.z + a.z); pos.setXYZ(i * 2 + 1, p.x - a.x, p.y - a.y, p.z - a.z); const al = (1 - i / n) * .55 * this.tA2; if (hot) c.setHSL(.09 - i / n * .07, 1, .6); else c.set('#ffffff'); col.setXYZW(i * 2, c.r, c.g, c.b, al); col.setXYZW(i * 2 + 1, c.r, c.g, c.b, al); } pos.needsUpdate = col.needsUpdate = true;
  }
  marks(f, dt, o) {
    const show = !o.replay && !o.cine && f.phase !== 'goal'; for (let t = 0; t < 2; t++) { const r = this.ring[t], p = f.ps[f.ctrl[t]]; r.visible = show && !!p && (o.me == null ? false : t === o.me || !!o.vs); if (r.visible) { r.position.set(p.x, .035, p.z); r.rotation.y = p.face; const c = t === o.me ? (f.flow[t] > 85 ? '#ffb020' : '#ffffff') : '#ff5a3c'; r.children.forEach((m) => m.material.color.set(c)); r.scale.setScalar(1 + Math.sin(this.time * 5) * .03); } }
    const T = this.target, L = f.land; T.visible = show && !!L && f.disc.mode === 'air'; if (T.visible) { const left = clamp(L.t - f.airT, 0, 3); T.position.set(L.x, .04, L.z); this.tB.scale.setScalar(1 + left * 1.5); const c = f.phase === 'pulled' ? '#ffffff' : f.ps[f.to] ? this.cols[f.off] : '#ffffff'; this.tA.material.color.set(c); this.tB.material.color.set(c); }
    const M = this.mates; let n = 0; if (show && o.me != null) { const d = this.dum || (this.dum = new THREE.Object3D()), c = this.dc || (this.dc = new THREE.Color()); f.ps.forEach((p, i) => { if (i === f.ctrl[o.me]) return; d.position.set(p.x, .028, p.z); d.updateMatrix(); M.setMatrixAt(n, d.matrix); M.setColorAt(n, c.set(this.cols[p.team])); n++; }); if (n) { M.instanceMatrix.needsUpdate = true; if (M.instanceColor) M.instanceColor.needsUpdate = true; } } M.count = n; M.visible = n > 0;
  }

  // -------------------------------------------------------------- cameras
  camera(f, dt, o) {
    const P = this.wp || (this.wp = new V()), L = this.wl || (this.wl = new V()), D = f.disc; let fov = 50, k = 4.2, snap = this.cut; this.cut = false; const dir = f.dir?.[f.off] || 1; const me = o.me != null && f.ctrl[o.me] >= 0 ? f.ps[f.ctrl[o.me]] : null; this.camF = this.camF || new V(); const narrow = clamp(1.5 / this.cam.aspect, 1, 1.9); let tall = 0;
    if (o.cine) { o.cine(P, L, this); fov = this.cfov || 40; k = o.cineK || 1e3; this.camF.copy(L); }
    else if (o.replay) { const s = o.angle % 3, x = this.dPos.x, z = this.dPos.z, sd = x > 0 ? -1 : 1; this.camF.set(x, 1, z); if (s === 0) { P.set(x + sd * 9.5, 2.1, z + dir * 6); fov = 38; } else if (s === 1) { P.set(x * .6, 3.2, z + dir * 13); fov = 36; } else { P.set(x + sd * 4, 9, z - dir * 11); fov = 40; } L.set(x, this.dPos.y * .7 + .4, z); k = 5; }
    else {
      const wantYaw = dir > 0 ? 0 : Math.PI; let puV = f.phase === 'pull' && me && f.ctrl[o.me] === f.holder; const yT = puV ? wantYaw + Math.PI : wantYaw; const flip = Math.atan2(Math.sin(yT - this.yaw), Math.cos(yT - this.yaw)); if (snap) this.yaw = yT; else this.yaw += clamp(flip, -1, 1) * Math.min(1, dt * (f.phase === 'live' || f.phase === 'dead' ? 3.4 : 2.2)); const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw); let ax = D.x, az = D.z; const F = this.camF; let back = 11.6, up = 6.0, ahead = 11, ly = .5; if (f.phase === 'live' || f.phase === 'dead') { let sx = 0, n = 0; for (const p of f.ps) if (p.team === f.off && Math.abs(p.z - az) < 26) { sx += p.x; n++; } if (n) ax += (sx / n - ax) * .3; } const airb = f.phase === 'air' && f.land;
      if (f.phase === 'pull') { const p = f.ps[f.holder] || D; ax = 0; az = puV ? p.z : -dir * 40; back = puV ? 9 : 13; up = puV ? 4.6 : 7.5; ahead = 20; } else if (f.phase === 'pulled') { ax = f.land.x * .8; az = f.land.z; back = 14; up = 7; ahead = 14; } else if (airb) { const u = clamp(f.airT / Math.max(.5, f.land.t), 0, 1); ax = D.x + (f.land.x - D.x) * .6; az = D.z + (f.land.z - D.z) * (.35 + .5 * u); back = 13; up = 6.4 + D.y * .22; ahead = 6; ly = D.y * .55; } else if (f.phase === 'dead') { const p = f.ps[f.pick]; if (p) { ax = (D.x + p.x) / 2; } back = 12; up = 6.6; ahead = 11; }
      if (me && (f.phase === 'live' || f.phase === 'dead' || airb) && me !== f.ps[f.holder]) { const w = o.lock ? .5 : .28; const dx = clamp(me.x - ax, -16, 16), dz = clamp(me.z - az, -14, 22); ax += dx * w; az += dz * w * (o.lock ? .8 : .45); const beh = -(me.x - ax) * 0 - ((me.z - az) * fz); if (beh > back * .45) back += beh * .6; }
      if (this.camMode === 'sky') { back *= 1.15; up = 21; ahead = 9; } const port = this.camMode === 'portrait'; if (port) { back = f.phase === 'pull' && puV ? 10 : back * .84; up = f.phase === 'pull' && puV ? 6.4 : up * 1.45; ahead *= .78; } ax = clamp(ax, -23, 23) * (port ? .97 : .86); const s = snap ? 1 : ease(airb ? 4.6 : 3.4, dt); F.x += (ax - F.x) * s; F.z += (az - F.z) * s; this.bk = this.bk || back; this.hu = this.hu || up; this.ah = this.ah || ahead; const s2 = snap ? 1 : ease(2.4, dt); this.bk += (back - this.bk) * s2; this.hu += (up - this.hu) * s2; this.ah += (ahead - this.ah) * s2;
      if (this.camMode === 'broadcast') { P.set(-43, 17.5, F.z * .82); L.set(F.x * .55, 0, F.z); fov = 34; this.yaw = Math.PI / 2; } else { P.set(F.x - fx * this.bk, this.hu, F.z - fz * this.bk); this.ly = (this.ly || 0) + (ly - (this.ly || 0)) * ease(4, dt); L.set(F.x + fx * this.ah, this.ly, F.z + fz * this.ah); fov = port ? 60 : 54; } if (port) tall = 1; k = 30;
    }
    const e = snap || k > 500 ? 1 : ease(k, dt); this.pos.lerp(P, e); this.look.lerp(L, e); fov = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * (narrow > 1 && !tall ? 1 + (narrow - 1) * .75 : 1)) * 180 / Math.PI; this.fov += (fov - this.fov) * (snap ? 1 : ease(4, dt)); this.shake = Math.max(0, this.shake - dt * 2.2); const c = this.cam; c.position.copy(this.pos); if (this.shake) c.position.add(new V((Math.random() - .5), (Math.random() - .5), 0).multiplyScalar(this.shake * .16)); if (c.position.y < .35) c.position.y = .35; c.lookAt(this.look); if (Math.abs(c.fov - this.fov) > .01) { c.fov = this.fov; c.updateProjectionMatrix(); } c.updateMatrixWorld();
  }
  project(x, y, z, out = {}) { const v = this.pv || (this.pv = new V()); v.set(x, y, z).project(this.cam); out.x = (v.x + 1) / 2 * this.w; out.y = (1 - v.y) / 2 * this.h; out.on = v.z < 1; return out; }
  ground(px, py) { const r = this.ray || (this.ray = new THREE.Raycaster()); r.setFromCamera({ x: px / this.w * 2 - 1, y: 1 - py / this.h * 2 }, this.cam); const o = r.ray.origin, d = r.ray.direction; if (d.y > -.01) { const l = Math.hypot(d.x, d.z) || 1; return { x: o.x + d.x / l * 90, z: o.z + d.z / l * 90 }; } const k = -(o.y - .9) / d.y; return { x: o.x + d.x * k, z: o.z + d.z * k }; }
  /** Screen-relative stick -> world direction */
  stick(x, y) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return { x: s * y - c * x, z: c * y + s * x }; }
}
