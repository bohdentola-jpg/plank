// The clubhouse: one small room that shows your people and what you have bought.
// Also the fitting room for the shop and the mirror when you create a player.
import * as T from './three.js';
import { V, damp, rng } from './util.js';
import { World } from './world.js';
import { Puppets } from './puppets.js';
import { roundedBox, merge } from './worldview.js';
import { makeSky, bakeEnv, SKIES, glowTexture } from './gfx.js';
import { careerTeam } from './career.js';
import { gear } from './teams.js';
import { audio } from './audio.js';

let env;
const hot = (c, k = 2) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) });
const mat = (c, r = 0.7, m = 0, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, envMapIntensity: 0.5, ...o });

export class RoomScreen {
  /** o: { career } for the clubhouse, or { hero, uni } for a lone figure */
  constructor(app, o) {
    this.app = app; this.gfx = app.gfx; this.o = o; this.time = 0; this.cam = new T.PerspectiveCamera(34, 1.6, 0.1, 3000); this.at = V(0, 1.1, 0); this.eye = V(0, 1.7, 9); this.mode = o.hero ? 'hero' : 'team'; this.sel = 0; this.spin = 0; this.tw = 0;
    const sc = this.scene = new T.Scene(), S = SKIES.city; env ||= bakeEnv(this.gfx, 'city', [0.55, 0.45, 0.45]); sc.environment = env;
    this.w = new World({}); this.w.box(0, -1, 0, 30, 1, 30, {}); this.sky = makeSky('city', [-0.4, 0.3, -0.85]); sc.add(this.sky);
    sc.add(new T.HemisphereLight('#cdbcff', '#8a5a50', 0.55));
    const k = this.key = new T.SpotLight('#ffe2bd', 260, 26, 0.75, 0.55, 1.7); k.position.set(3.4, 6.2, 6.4); k.target.position.set(0, 0.8, 0); k.castShadow = true; k.shadow.mapSize.set(1024, 1024); k.shadow.bias = -0.0005; k.shadow.normalBias = 0.03; sc.add(k, k.target);
    const rim = new T.PointLight('#7fe0ff', 46, 16, 1.8); rim.position.set(-4.4, 3.6, -1.6); sc.add(rim); this.rim = rim;
    this.room = new T.Group(); sc.add(this.room); this.pup = new Puppets(sc, 8, { rim: '#ffd0b0' }); this.build(); this.refresh(); this.gfx.fx.fade = 1; audio.crowd(0);
  }

  add(g, m, x = 0, y = 0, z = 0, ry = 0) { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; this.room.add(o); return o; }
  glow(x, y, z, s, c, k = 0.6) { const g = new T.Sprite(new T.SpriteMaterial({ map: glowTexture(), color: new T.Color(c).multiplyScalar(k), blending: T.AdditiveBlending, transparent: true, depthWrite: false })); g.position.set(x, y, z); g.scale.setScalar(s); this.room.add(g); return g; }

  build() {
    this.room.traverse((o) => { o.geometry?.dispose(); }); this.room.clear(); this.anim = []; const c = this.o.career, own = new Set(c?.club || []), wall = c?.wall || '#5a4a8a', r = rng(4), W = 7.2, D = -3.6;
    // floorboards and walls
    const fl = new T.InstancedMesh(roundedBox(0.42, 0.05, 1.9, 0.012, 1), mat('#ffffff', 0.55), 17 * 6), X = new T.Matrix4(), k = new T.Color(); for (let i = 0; i < 17; i++) for (let j = 0; j < 6; j++) { X.setPosition((i - 8) * 0.86, -0.05, (j - 1.6) * 3.84 + (i % 2) * 1.9 - 1); fl.setMatrixAt(i * 6 + j, X); fl.setColorAt(i * 6 + j, k.set('#8a5a48').offsetHSL(0, r() * 0.06, (r() - 0.5) * 0.06)); } fl.receiveShadow = true; this.room.add(fl);
    const wm = mat(wall, 0.85), win = own.has('window'), wx0 = win ? -2.9 : 3.0, wx1 = win ? 6.5 : 5.6, y0 = win ? 0.6 : 2.0, y1 = win ? 4.1 : 3.5, H = 5; // back wall, with a hole for the window
    const seg = (x0, x1, a, b) => { if (x1 - x0 > 0.01 && b - a > 0.01) this.add(new T.BoxGeometry(x1 - x0, b - a, 0.3), wm, (x0 + x1) / 2, (a + b) / 2, D); }; seg(-W, wx0, 0, H); seg(wx1, W, 0, H); seg(wx0, wx1, 0, y0); seg(wx0, wx1, y1, H);
    const fr = mat('#2a2244', 0.5); for (const [x, y, w, h] of [[(wx0 + wx1) / 2, y0, wx1 - wx0 + 0.3, 0.14], [(wx0 + wx1) / 2, y1, wx1 - wx0 + 0.3, 0.14], [wx0, (y0 + y1) / 2, 0.14, y1 - y0], [wx1, (y0 + y1) / 2, 0.14, y1 - y0], ...(win ? [1, 2] : []).map((i) => [wx0 + (wx1 - wx0) * i / 3, (y0 + y1) / 2, 0.09, y1 - y0])]) this.add(new T.BoxGeometry(w, h, 0.42), fr, x, y, D);
    for (const s of [-1, 1]) this.add(new T.BoxGeometry(0.3, H, 14), wm, s * W, H / 2, 3); this.add(new T.BoxGeometry(W * 2, 0.24, 0.1), mat('#2a2244', 0.6), 0, 0.12, D + 0.2);
    // lockers
    const L = [], V2 = []; for (let i = 0; i < 5; i++) { const x = -W + 0.75 + i * 0.86; L.push([roundedBox(0.4, 1.15, 0.36, 0.04, 1), new T.Matrix4().makeTranslation(x, 1.2, D + 0.55)]); for (let j = 0; j < 3; j++) V2.push([new T.BoxGeometry(0.4, 0.035, 0.03), new T.Matrix4().makeTranslation(x, 1.95 + j * 0.1, D + 0.92)]); V2.push([new T.BoxGeometry(0.05, 0.22, 0.05), new T.Matrix4().makeTranslation(x + 0.26, 1.25, D + 0.93)]); }
    const uni = c ? gear(c.eq.uniform).uni : { a: '#ff7a2f', b: '#1fd0c4' }; if (!win) { this.add(merge(L), mat(uni.a, 0.42, 0.25)); this.add(merge(V2), mat('#1f1a35', 0.5)); } else { const m = new T.Matrix4().makeTranslation(-0.6, 0, 0), a = this.add(merge(L.slice(0, 4)), mat(uni.a, 0.42, 0.25)); a.applyMatrix4(m); this.add(merge(V2.slice(0, 16)), mat('#1f1a35', 0.5)).applyMatrix4(m); }
    this.add(merge([[roundedBox(1.7, 0.07, 0.24, 0.04, 1), new T.Matrix4().makeTranslation(0, 0.5, 0)], ...[-1.4, 1.4].map((x) => [new T.BoxGeometry(0.1, 0.5, 0.36), new T.Matrix4().makeTranslation(x, 0.25, 0)])]), mat('#c89a6a', 0.6), -4.6, 0, D + 1.7);
    // a pendant lamp, always on
    this.add(new T.CylinderGeometry(0.02, 0.02, 1.6, 5), fr, 1.2, 5.1, 0); this.add(new T.ConeGeometry(0.5, 0.4, 24, 1, true), mat(uni.b, 0.4, 0.2, { side: T.DoubleSide }), 1.2, 4.25, 0); this.add(new T.SphereGeometry(0.13, 12, 10), hot('#ffe0a8', 3), 1.2, 4.12, 0); this.glow(1.2, 4.1, 0, 2.2, '#ffc880', 0.35);
    if (own.has('rug')) { const R = [[2.35, uni.a], [1.95, '#f4e6cc'], [1.55, uni.b], [0.9, '#f4e6cc'], [0.5, uni.a]]; R.forEach(([q, col], i) => this.add(new T.CylinderGeometry(q, q, 0.02, 60), mat(col, 0.95), 0, 0.01 + i * 0.004, 0.2)); }
    if (own.has('couch')) { const m = mat('#e8505b', 0.85); this.add(merge([[roundedBox(1.35, 0.24, 0.5, 0.12), new T.Matrix4().makeTranslation(0, 0.52, 0)], [roundedBox(1.35, 0.46, 0.16, 0.12), new T.Matrix4().makeTranslation(0, 0.92, -0.48)], [roundedBox(0.17, 0.36, 0.52, 0.1), new T.Matrix4().makeTranslation(-1.4, 0.68, 0)], [roundedBox(0.17, 0.36, 0.52, 0.1), new T.Matrix4().makeTranslation(1.4, 0.68, 0)]]), m, 5.0, 0, D + 1.9, -0.55); for (const [x, z, h, col] of [[4.0, D + 1.7, 0.28, '#3b2a30'], [4.4, D + 0.95, 0.28, '#3b2a30'], [6.1, D + 2.0, 0.28, '#3b2a30']]) this.add(new T.CylinderGeometry(0.06, 0.05, h, 8), mat(col), x, h / 2, z); this.add(new T.BoxGeometry(0.36, 0.28, 0.3), mat('#8a8fa8', 0.8), 5.6, 0.14, D + 2.6, 0.3); }
    if (own.has('neonsign')) { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 192; const x = cv.getContext('2d'); x.font = '110px "Dela Gothic One", "Saira", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 8; x.strokeStyle = '#fff'; let t = c.team, fs = 110; while (x.measureText(t).width > 960 && fs > 30) { fs -= 6; x.font = `${fs}px "Dela Gothic One", sans-serif`; } x.strokeText(t, 512, 100); const tx = new T.CanvasTexture(cv); const m = new T.Mesh(new T.PlaneGeometry(5.2, 0.98), new T.MeshBasicMaterial({ map: tx, color: new T.Color(uni.b).multiplyScalar(2.6), transparent: true, blending: T.AdditiveBlending, depthWrite: false })); m.position.set(0.4, 4.52, D + 0.2); this.room.add(m); this.glow(0.4, 4.5, D + 0.3, 5, uni.b, 0.25); this.anim.push((t2) => { m.material.opacity = Math.sin(t2 * 23) > 0.97 ? 0.5 : 1; }); }
    if (own.has('arcade')) { const s = new T.Shape([[0, 0], [0.8, 0], [0.8, 0.85], [0.95, 1.0], [0.62, 1.1], [0.5, 1.75], [0.78, 1.85], [0.78, 2.15], [0, 2.15]].map((p) => new T.Vector2(...p))); const g = new T.ExtrudeGeometry(s, { depth: 0.8, bevelEnabled: false }); const b = this.add(g, mat('#3a2f8a', 0.4, 0.2), -6.4, 0, 0.9, 0); void b; const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const x = cv.getContext('2d'), tx = new T.CanvasTexture(cv); tx.magFilter = T.NearestFilter; const m = new T.Mesh(new T.PlaneGeometry(0.66, 0.62), new T.MeshBasicMaterial({ map: tx, color: new T.Color(1.7, 1.7, 1.7) })); m.position.set(-5.82, 1.43, 0.5); m.rotation.set(0, Math.PI / 2, 0); this.room.add(m); this.add(new T.BoxGeometry(0.03, 0.22, 0.72), hot('#ffd84a', 1.8), -5.6, 2.0, 0.5); let last = -1; this.anim.push((t) => { const f = t * 8 | 0; if (f === last) return; last = f; x.fillStyle = '#120a38'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#3f9f6a'; x.beginPath(); x.arc(32, 44, 15, 0, 7); x.fill(); const a = t * 1.4; x.fillStyle = '#ffd84a'; x.fillRect(31 + Math.cos(a) * 24, 42 + Math.sin(a) * 24, 4, 4); x.fillStyle = '#ff5d3a'; x.fillRect(30 + Math.cos(a - 0.6) * 19, 42 + Math.sin(a - 0.6) * 19, 5, 5); x.fillStyle = '#fff'; x.fillRect(4, 4, 18, 3); x.fillRect(44, 4, (f % 16), 3); tx.needsUpdate = true; }); this.glow(-5.6, 1.5, 0.5, 1.8, '#7f8fff', 0.3); }
    if (own.has('holo')) { this.add(new T.CylinderGeometry(0.75, 0.55, 0.8, 32), mat('#2a2f4a', 0.35, 0.6), 4.7, 0.4, 0.4); this.add(new T.TorusGeometry(0.72, 0.03, 8, 40).rotateX(Math.PI / 2), hot('#3ff0ff'), 4.7, 0.82, 0.4); const g = new T.Group(); g.position.set(4.7, 1.45, 0.4); const w = new T.LineSegments(new T.WireframeGeometry(new T.IcosahedronGeometry(0.42, 2)), new T.LineBasicMaterial({ color: new T.Color('#3ff0ff').multiplyScalar(1.3), transparent: true, opacity: 0.6 })); g.add(w); const dots = []; for (let i = 0; i < 5; i++) { const d = new T.Mesh(new T.SphereGeometry(0.035, 8, 6), hot(i ? uni.a : '#ffd84a', 2)); g.add(d); dots.push(d); } this.room.add(g); this.anim.push((t) => { w.rotation.y = t * 0.3; dots.forEach((d, i) => { const a = t * (0.4 + i * 0.09) + i * 1.3; d.position.set(Math.cos(a) * 0.47, Math.sin(a * 0.7 + i) * 0.2, Math.sin(a) * 0.47).setLength(0.47); }); }); this.glow(4.7, 1.45, 0.4, 2, '#3ff0ff', 0.2); }
    if (own.has('trophies')) { const y = win ? 4.45 : 3.1, x0 = win ? -5.8 : -5.2, cup = merge([[new T.LatheGeometry([[0, 0], [0.16, 0], [0.15, 0.05], [0.04, 0.09], [0.04, 0.17], [0.13, 0.24], [0.17, 0.42], [0.15, 0.43], [0.1, 0.26], [0, 0.22]].map((p) => new T.Vector2(...p)), 18)], [new T.TorusGeometry(0.09, 0.02, 6, 14), new T.Matrix4().makeTranslation(0.19, 0.33, 0)], [new T.TorusGeometry(0.09, 0.02, 6, 14), new T.Matrix4().makeTranslation(-0.19, 0.33, 0)]]); this.add(new T.BoxGeometry(4.3, 0.09, 0.42), mat('#c89a6a', 0.6), x0 + 1.6, y, D + 0.36); const n = c.league, md = Object.values(c.medals).filter((q) => q.k < 3).length; for (let i = 0; i < 9; i++) { const on = i < n; this.add(cup, on ? mat(i === 8 ? '#9fe8ff' : '#ffc23a', 0.22, 1, { envMapIntensity: 1.3 }) : mat('#3a3156', 0.9), x0 - 0.25 + i * 0.46, y + 0.05, D + 0.36); } for (let i = 0; i < md; i++) this.add(new T.CylinderGeometry(0.13, 0.13, 0.03, 24).rotateX(Math.PI / 2), mat('#c8ff3f', 0.3, 0.8), x0 + i * 0.4, y - 0.35, D + 0.2); }
  }

  refresh() {
    const o = this.o, cast = []; this.ath = []; const put = (data, uni, x, z, ry, crest, helmet) => { this.ath.push({ i: cast.length, data, pos: V(x, 0.9, z), up: V(0, 1, 0), fwd: V(Math.sin(ry), 0, Math.cos(ry)), vel: V(), state: 'run', st: 0, throwT: 9, grounded: true, s: { d: 0.9, n: V(0, 1, 0), up: V(0, 1, 0) }, base: ry, bx: x, bz: z, crest, helmet }); cast.push({ data, uni, glow: uni.boot }); };
    if (o.hero) { put(o.hero, o.uni, 0, 0.4, 0, o.uni.crest || 0, o.helmet ?? false); }
    else { const t = careerTeam(o.career, Math.max(5, o.career.roster.length)), n = Math.min(8, o.career.roster.length); t.roster.slice(0, n).forEach((a, i) => { const back = i >= 5; const m = back ? n - 5 : Math.min(5, n), k = back ? i - 5 : i, x = (k - (m - 1) / 2) * (back ? 1.9 : 1.55); put(a, t.uni, x, back ? -1.5 : 0.4 - Math.abs(x) * 0.12, -x * 0.07, t.uni.crest, false); }); }
    this.pup.setCast(cast); this.pup.d.forEach((d) => { d.rag = 0; });
  }
  /** Swap the look of the lone figure while shopping or creating. */
  setHero(hero, uni, helmet) { Object.assign(this.o, { hero, uni, helmet }); if (this.pup.d[0]) this.pup.d[0].key = ''; this.refresh(); }

  frame(dt) {
    this.time += dt; this.gfx.fx.fade = Math.max(0, this.gfx.fx.fade - dt * 2.4); this.gfx.fx.vig = 0.34; this.gfx.fx.sat = 1.04; this.gfx.fx.speed = 0;
    const n = this.ath.length, hero = this.mode === 'hero' || this.mode === 'one', a = this.ath[Math.min(this.sel, n - 1)]; this.tw += (this.spin - this.tw) * damp(8, dt);
    this.ath.forEach((q, i) => { const on = hero && q === a, r = q.base + (on ? this.tw + Math.sin(this.time * 0.35) * 0.45 : 0); q.fwd.set(Math.sin(r), 0, Math.cos(r)); });
    this.pup.update(this.ath, dt, this.time, this.w, (q, i) => ({ noHelmet: !q.helmet, crest: q.crest, cel: this.cel >= 0 && q === a ? this.cel : -1, wave: false, look: hero ? null : _v.set(this.eye.x * 0.4, 1.6, this.eye.z) }));
    for (const f of this.anim) f(this.time);
    const wide = this.gfx.w / this.gfx.h, port = wide < 1, p = _p, l = _l; if (hero && a) { p.set(a.pos.x + 1.0, 1.55, a.pos.z + (port ? 7.4 : 5.6)); l.set(a.pos.x, port ? 1.0 : 1.02, a.pos.z); } else { const s = Math.sin(this.time * 0.16) * 0.7; const pn = this.app.panelRect?.(), va = Math.max(0.5, (this.gfx.w - (pn && pn.width < this.gfx.w * 0.85 ? pn.right : 0)) / this.gfx.h); p.set(1.2 + s, 2.1, Math.min(16.5, Math.max(10.5, 4.5 / (0.306 * va)))); l.set(0, 1.45, -0.6); }
    const k = this.time < 0.05 ? 1 : damp(4, dt); this.eye.lerp(p, k); this.at.lerp(l, k); this.cam.position.copy(this.eye); this.cam.lookAt(this.at); this.key.target.position.set(hero && a ? a.pos.x : 0, 0.8, 0);
    this.sky.position.copy(this.eye); this.render(dt);
  }
  render(dt) {
    // slide the picture out from under the open panel
    const pn = this.app.panelRect?.(), W = this.gfx.w, H = this.gfx.h; let ox = 0, oy = 0; if (pn) { if (pn.width < W * 0.85) ox = -(pn.right) / 2; else oy = (H - pn.top) / 2; } this.ox = (this.ox ?? ox) + (ox - (this.ox ?? ox)) * 0.2; this.oy = (this.oy ?? oy) + (oy - (this.oy ?? oy)) * 0.2; this.cam.aspect = W / H; this.cam.setViewOffset(W, H, this.ox, this.oy, W, H);
    this.gfx.render([{ scene: this.scene, camera: this.cam }], dt, this.time);
  }
  destroy() { this.scene.traverse((o) => { o.geometry?.dispose?.(); if (o.material && !Array.isArray(o.material)) o.material.dispose?.(); }); }
}
const _v = V(), _p = V(), _l = V();
