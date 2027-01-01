// The slingshot on the track and the little Y-shaped one on the upgrade card. A new look every 5 levels.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const SLINGS = [
  { post: 0x8a6a48, top: 0x6d5236, band: 0xb09468, thick: .07, r: .24, h: 1.25, lean: .09 },          // sticks and old rope
  { post: 0xcfb078, top: 0xc09a5c, band: 0x62f3fb, thick: .13, r: .34, h: 1.5 },                      // the elastic one from the ad
  { post: 0xd9473a, top: 0xffffff, band: 0x3df0b0, thick: .15, r: .38, h: 1.6, cap: 1 },
  { post: 0x8e99a8, top: 0xdfe5ee, band: 0xffa02e, thick: .17, r: .4, h: 1.7, cap: 1, metal: 1 },
  { post: 0xf0b63a, top: 0xffe08a, band: 0xff4fae, thick: .19, r: .42, h: 1.8, cap: 1, metal: 1 },
  { post: 0x3a2a78, top: 0x7cf3ff, band: 0xb56bff, thick: .2, r: .44, h: 1.9, cap: 1, glow: 1 },
  { post: 0xf4f6ff, top: 0xffe14a, band: 0xffe14a, thick: .22, r: .46, h: 2.0, cap: 1, glow: 1, metal: 1 },
];
const mat = (c, S, g) => S.glow && g ? new THREE.MeshBasicMaterial({ color: c }) : S.metal ? new THREE.MeshPhongMaterial({ color: c, shininess: 90, specular: 0x999999 }) : new THREE.MeshLambertMaterial({ color: c });

const up = V(0, 1, 0), d = V(0, 0, 0);
const stretch = (m, a, b) => { d.subVectors(b, a); const l = d.length() || .001; m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(up, d.multiplyScalar(1 / l)); m.scale.set(1, l, 1); };

// posts stand either side of F; call update(left, right) with the car's rear corners in world space
export function buildSling(tier, F, half = 2.75) {
  const S = SLINGS[Math.min(tier, SLINGS.length - 1)], g = new THREE.Group(), wood = mat(S.post, S), top = mat(S.top, S, 1), band = mat(S.band, S, 1);
  const inv = new THREE.Matrix4(), M = new THREE.Matrix4().set(F.r[0], F.u[0], -F.f[0], F.x, F.r[1], F.u[1], -F.f[1], F.y, F.r[2], F.u[2], -F.f[2], F.z, 0, 0, 0, 1);
  g.matrixAutoUpdate = false; g.matrix.copy(M); inv.copy(M).invert();
  const sh = m => { m.castShadow = true; g.add(m); return m; }, ties = [];
  for (const s of [-1, 1]) {
    const p = sh(new THREE.Mesh(new THREE.CylinderGeometry(S.r, S.r * 1.08, S.h, 14), wood)); p.position.set(s * half, S.h / 2, 0); p.rotation.z = -(S.lean || 0) * s; p.receiveShadow = true;
    const c = sh(new THREE.Mesh(new THREE.CylinderGeometry(S.r * (S.cap ? 1.15 : .98), S.r * (S.cap ? 1.15 : .98), S.cap ? .22 : .03, 14), top)); c.position.set(s * half, S.h + (S.cap ? .08 : .01), 0);
    const y = S.h * .74; for (let i = 0; i < 2; i++) { const t = sh(new THREE.Mesh(new THREE.TorusGeometry(S.r + S.thick * .55, S.thick * .8, 8, 20).rotateX(Math.PI / 2), band)); t.position.set(s * half, y + (i - .5) * S.thick * 1.3, 0); }
    ties.push(V(s * (half - S.r * .6), y, S.r * .4));
  }
  const geo = new THREE.CylinderGeometry(S.thick, S.thick, 1, 10), L = sh(new THREE.Mesh(geo, band)), R = sh(new THREE.Mesh(geo, band)), P = sh(new THREE.Mesh(new THREE.CylinderGeometry(S.thick * 1.25, S.thick * 1.25, 1, 10), band));
  const a = V(-.7, .6, 1), b = V(.7, .6, 1), va = V(0, 0, 0), rest = V(0, S.h * .74, .35); let free = 0;
  return {
    group: g,
    hold(l, r) { free = 0; a.copy(l).applyMatrix4(inv); b.copy(r).applyMatrix4(inv); this.draw(); },
    idle() { a.set(-.5, rest.y, rest.z); b.set(.5, rest.y, rest.z); this.draw(); },
    release() { free = .001; va.set(0, 2, -26); },
    draw() { stretch(L, ties[0], a); stretch(R, ties[1], b); stretch(P, a, b); },
    update(dt) { // snaps forward and wobbles to rest
      if (!free) return; free += dt; if (free > 3) return;
      const c = a.clone().add(b).multiplyScalar(.5), k = rest.clone().sub(c).multiplyScalar(420 * dt); va.add(k).multiplyScalar(Math.exp(-5 * dt)); c.addScaledVector(va, dt); c.z = Math.max(-2.2, Math.min(6, c.z));
      a.set(c.x - .5, c.y, c.z); b.set(c.x + .5, c.y, c.z); this.draw();
    },
  };
}

export function buildYSling(tier) { // hand-held version for the card picture
  const S = SLINGS[Math.min(tier, SLINGS.length - 1)], g = new THREE.Group(), wood = mat(S.post, S), band = mat(S.band, S, 1), leather = new THREE.MeshLambertMaterial({ color: 0x6b3a22 });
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
  const g = new THREE.Group(), c = [[0xb8713c, 0x8a4c22], [0xc98a3c, 0x9a5f22], [0xb9c2cf, 0x8791a1], [0xe2e8f1, 0xa9b4c4], [0xf7b92c, 0xc9851a], [0xffd24a, 0xe09a1c], [0xfff0a0, 0xffc43a]][Math.min(tier, 6)];
  const m = new THREE.MeshPhongMaterial({ color: c[0], shininess: 80, specular: 0x998866 }), e = new THREE.MeshPhongMaterial({ color: c[1], shininess: 60, specular: 0x776655 }), rim = new THREE.CylinderGeometry(.72, .72, .17, 28), face = new THREE.CylinderGeometry(.55, .55, .19, 28);
  const coin = (x, y, z, rx = 0, rz = 0) => { const q = new THREE.Group(); q.add(new THREE.Mesh(rim, m), new THREE.Mesh(face, e)); q.position.set(x, y, z); q.rotation.set(rx, 0, rz); g.add(q); };
  let s = 3; const R = () => (s = (s * 16807) % 2147483647) / 2147483647 - .5;
  const stack = (x, z, n) => { for (let i = 0; i < n; i++) coin(x + R() * .09, i * .18, z + R() * .09); };
  stack(0, 0, 8 + Math.min(tier, 5)); if (tier > 0) stack(-1.15, -.7, 3 + tier * 2); if (tier > 2) stack(1.2, -.8, tier * 2);
  coin(1.05, .33, .75, .75, -.35); coin(-.95, 0, .9); coin(1.3, 0, -.1); return g;
}
