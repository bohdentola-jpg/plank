// The slingshot on the track and the little Y-shaped one on the upgrade card. A new look every 5 levels.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const SLINGS = [
  { post: 0xb98d45, top: 0x9a7436, band: 0xf7f5ee, thick: .11, r: .27, h: 1.45, card: 0x35c79a },      // the one in the recording: wood and white rubber
  { post: 0xcfb078, top: 0xc09a5c, band: 0x62f3fb, thick: .13, r: .34, h: 1.5 },                      // the elastic one from the ad
  { post: 0xd9473a, top: 0xffffff, band: 0x3df0b0, thick: .15, r: .38, h: 1.6, cap: 1 },
  { post: 0x8e99a8, top: 0xdfe5ee, band: 0xffa02e, thick: .17, r: .4, h: 1.7, cap: 1, metal: 1 },
  { post: 0xf0b63a, top: 0xffe08a, band: 0xff4fae, thick: .19, r: .42, h: 1.8, cap: 1, metal: 1 },
  { post: 0x3a2a78, top: 0x7cf3ff, band: 0xb56bff, thick: .2, r: .44, h: 1.9, cap: 1, glow: 1 },
  { post: 0xf4f6ff, top: 0xffe14a, band: 0xffe14a, thick: .22, r: .46, h: 2.0, cap: 1, glow: 1, metal: 1 },
];
// past the last one the best four come round again in other colours
const turned = (c, h) => { const q = new THREE.Color(c), t = {}; q.getHSL(t); return q.setHSL((t.h + h) % 1, t.s, t.l).getHex(); };
const look = tier => { const n = SLINGS.length; if (tier < n) return SLINGS[tier]; const S = SLINGS[n - 4 + (tier - n) % 4], h = .21 * (1 + tier - n); return { ...S, post: turned(S.post, h), top: turned(S.top, h), band: turned(S.band, h) }; };
const mat = (c, S, g) => S.glow && g ? new THREE.MeshBasicMaterial({ color: c }) : S.metal ? new THREE.MeshPhongMaterial({ color: c, shininess: 90, specular: 0x999999 }) : new THREE.MeshLambertMaterial({ color: c });

const up = V(0, 1, 0), d = V(0, 0, 0);
const stretch = (m, a, b) => { d.subVectors(b, a); const l = d.length() || .001; m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(up, d.multiplyScalar(1 / l)); m.scale.set(1, l, 1); };

// posts stand either side of F; call hold(left, right) with the car's rear corners in world space
export function buildSling(tier, F, half = 2.75) {
  const S = look(tier), g = new THREE.Group(), wood = mat(S.post, S), top = mat(S.top, S, 1), band = mat(S.band, S, 1);
  const inv = new THREE.Matrix4(), M = new THREE.Matrix4().set(F.r[0], F.u[0], -F.f[0], F.x, F.r[1], F.u[1], -F.f[1], F.y, F.r[2], F.u[2], -F.f[2], F.z, 0, 0, 0, 1);
  g.matrixAutoUpdate = false; g.matrix.copy(M); inv.copy(M).invert();
  const sh = m => { m.castShadow = true; g.add(m); return m; }, ties = [];
  for (const s of [-1, 1]) {
    const p = sh(new THREE.Mesh(new THREE.CylinderGeometry(S.r, S.r * 1.08, S.h, 14), wood)); p.position.set(s * half, S.h / 2, 0); p.rotation.z = -(S.lean || 0) * s; p.receiveShadow = true;
    const c = sh(new THREE.Mesh(new THREE.CylinderGeometry(S.r * (S.cap ? 1.15 : .98), S.r * (S.cap ? 1.15 : .98), S.cap ? .22 : .03, 14), top)); c.position.set(s * half, S.h + (S.cap ? .08 : .01), 0);
    const y = S.h * .74; for (let i = 0; i < 2; i++) { const t = sh(new THREE.Mesh(new THREE.TorusGeometry(S.r + S.thick * .55, S.thick * .8, 8, 20).rotateX(Math.PI / 2), band)); t.position.set(s * half, y + (i - .5) * S.thick * 1.3, 0); }
    ties.push(V(s * (half - S.r * .6), y, S.r * .4));
  }
  // the band is a chain of short tubes, so it can bend: straight to the car while pulled, a bow when it snaps through
  const N = 16, geo = new THREE.CylinderGeometry(S.thick, S.thick, 1, 10), ball = new THREE.SphereGeometry(S.thick, 10, 8), seg = Array.from({ length: N }, () => sh(new THREE.Mesh(geo, band))), joint = Array.from({ length: N - 1 }, () => sh(new THREE.Mesh(ball, band)));
  const pts = Array.from({ length: N + 1 }, () => V(0, 0, 0)), a = V(0, 0, 0), b = V(0, 0, 0), y0 = S.h * .74; let free = 0;
  const line = (i0, i1, p, q) => { for (let i = i0; i <= i1; i++) pts[i].lerpVectors(p, q, (i - i0) / (i1 - i0)); };
  const draw = () => { for (let i = 0; i < N; i++) { stretch(seg[i], pts[i], pts[i + 1]); if (i) joint[i - 1].position.copy(pts[i]); } };
  const mats = [wood, top, band]; for (const m of mats) m.userData.solid = !m.transparent;
  return {
    group: g,
    hold(l, r) { free = 0; a.copy(l).applyMatrix4(inv); b.copy(r).applyMatrix4(inv); line(0, 6, ties[0], a); line(6, 10, a, b); line(10, N, b, ties[1]); draw(); },
    bow(z, y) { for (let i = 0; i <= N; i++) { const t = i / N, k = 4 * t * (1 - t); pts[i].lerpVectors(ties[0], ties[1], t); pts[i].z += k * z; pts[i].y += k * y; } draw(); },
    idle() { free = 0; this.bow(.5, -.12); },
    release() { free = .001; },
    fade(k) { g.visible = k > .01; for (const m of mats) { m.transparent = k < .99; m.opacity = k; } },
    update(dt) { // shoots through, bows forward and up, sags back
      if (!free) return; free += dt; if (free > 2.5) return; const q = Math.exp(-5.5 * free);
      this.bow(-2.1 * Math.sin(free * 11 + .25) * q, .55 * Math.sin(free * 11) * q - .12);
    },
  };
}

export function buildYSling(tier) { // hand-held version for the card picture
  const S = look(tier), g = new THREE.Group(), wood = mat(S.post, S), band = mat(S.card || S.band, S, 1), leather = new THREE.MeshLambertMaterial({ color: 0x6b3a22 });
  const tube = (pts, r, m) => { const q = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), 28, r, 12), m); g.add(q); return q; }, ball = (p, r, m) => { const q = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), m); q.position.set(...p); g.add(q); };
  tube([[0, -1.35, 0], [0, -.7, 0], [0, -.05, 0]], .3, wood); ball([0, -1.35, 0], .36, wood); ball([0, -1.1, 0], .33, wood); ball([0, -.05, 0], .31, wood);
  for (const s of [-1, 1]) {
    tube([[0, -.1, 0], [s * .42, .32, 0], [s * .74, .85, 0], [s * .8, 1.45, 0]], .25, wood);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(.26, .26, .05, 16), mat(S.top, S, 1)); c.position.set(s * .8, 1.46, 0); g.add(c);
    for (let i = 0; i < 2; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(.27, .075, 8, 20).rotateX(Math.PI / 2), band); t.position.set(s * .79, 1.1 + i * .13, 0); g.add(t); }
    tube([[s * .8, 1.1, .2], [s * .7 + .25, .6, .7], [s * .3 + .35, -.1, 1.25]], .065, band);
  }
  const p = new THREE.Mesh(new THREE.BoxGeometry(.75, .36, .1, 4, 1, 1), leather); p.position.set(.35, -.12, 1.28); p.rotation.x = -.35; g.add(p);
  return g;
}

export function buildCoins(tier) { // card picture for income: taller, shinier stacks
  const g = new THREE.Group(), c = [[0xffc21f, 0xe79a10], [0xffbe2b, 0xe8930f], [0xffcb3a, 0xf19b18], [0xffd84e, 0xf7a91f], [0xe6eef8, 0xaebcd2], [0xa4f0ff, 0x4fc4e6], [0xffb0ec, 0xe85fc4]][Math.min(tier, 6)].map(k => tier > 6 ? turned(k, .17 * (tier - 6)) : k);
  const m = new THREE.MeshPhongMaterial({ color: c[0], shininess: 80, specular: 0x998866 }), e = new THREE.MeshPhongMaterial({ color: c[1], shininess: 60, specular: 0x776655 }), rim = new THREE.CylinderGeometry(.72, .72, .17, 28), face = new THREE.CylinderGeometry(.55, .55, .19, 28);
  const coin = (x, y, z, rx = 0, rz = 0) => { const q = new THREE.Group(); q.add(new THREE.Mesh(rim, m), new THREE.Mesh(face, e)); q.position.set(x, y, z); q.rotation.set(rx, 0, rz); g.add(q); };
  let s = 3; const R = () => (s = (s * 16807) % 2147483647) / 2147483647 - .5;
  const stack = (x, z, n) => { for (let i = 0; i < n; i++) coin(x + R() * .09, i * .18, z + R() * .09); };
  if (!tier) { const q = new THREE.Group(); q.add(new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, .3, 40), m), new THREE.Mesh(new THREE.CylinderGeometry(.98, .98, .32, 40), e), new THREE.Mesh(new THREE.BoxGeometry(.2, .36, .95), m)); q.rotation.set(Math.PI / 2, 0, 0); q.rotateX(-.06); q.position.set(0, 1.12, 0); const t = new THREE.Group(); t.add(q); t.rotation.set(0, -.5, .06); g.add(t); return g; }
  stack(0, 0, 8 + Math.min(tier, 5)); if (tier > 0) stack(-1.15, -.7, 3 + Math.min(tier, 6) * 2); if (tier > 2) stack(1.2, -.8, Math.min(tier, 6) * 2);
  coin(1.05, .33, .75, .75, -.35); coin(-.95, 0, .9); coin(1.3, 0, -.1); return g;
}

export function buildPile() { // the payout panel: a fat stack with one coin leaning on it
  const g = new THREE.Group(), m = new THREE.MeshPhongMaterial({ color: 0xffb81c, shininess: 80, specular: 0x998866 }), e = new THREE.MeshPhongMaterial({ color: 0xf08a12, shininess: 60, specular: 0x776655 }), rim = new THREE.CylinderGeometry(.95, .95, .3, 32), face = new THREE.CylinderGeometry(.68, .68, .32, 32);
  const coin = (x, y, z, rx = 0, rz = 0) => { const q = new THREE.Group(); q.add(new THREE.Mesh(rim, m), new THREE.Mesh(face, e)); q.position.set(x, y, z); q.rotation.set(rx, 0, rz); g.add(q); };
  for (let i = 0; i < 6; i++) coin(.35 + (i % 2) * .06, i * .33, 0); coin(-.75, .78, 1.1, 1.25, .18); return g;
}
