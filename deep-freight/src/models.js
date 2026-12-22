// Every object in the building, built from primitives. Origin = centre of the base.
import * as THREE from 'three';
import { more, moreProps, foeModels, lux } from './models2.js';

const mats = new Map(), geos = new Map();
export function mat(color, o = {}) {
  const k = color + JSON.stringify([o.m, o.e, o.rough, o.a, o.d]);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({
    color, metalness: o.m ?? 0, roughness: o.rough ?? (o.m ? 0.28 : 0.62),
    emissive: o.e ? color : '#000', emissiveIntensity: o.e || 0, transparent: !!o.a, opacity: o.a ?? 1, depthWrite: !o.a, side: o.d ? THREE.DoubleSide : THREE.FrontSide,
  }));
  return mats.get(k);
}
const cached = (k, f) => { if (!geos.has(k)) geos.set(k, f()); return geos.get(k); };
export function roundBox(w, h, d, r = 0.04) {
  r = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
  return cached(['b', w, h, d, r].map((v) => (+v || 0).toFixed?.(3) ?? v).join() + 'b', () => {
    const g = new THREE.BoxGeometry(1, 1, 1, 5, 5, 5), p = g.attributes.position, n = g.attributes.normal;
    const half = [w / 2, h / 2, d / 2], v = [0, 0, 0], q = [0, 0, 0];
    for (let i = 0; i < p.count; i++) {
      let len = 0;
      for (let a = 0; a < 3; a++) {
        const k = Math.round((p.getComponent(i, a) + 0.5) * 5), H = half[a];
        const c = k <= 2 ? -H + (r * k) / 2 : H - (r * (5 - k)) / 2;
        q[a] = Math.max(-(H - r), Math.min(H - r, c)); v[a] = c - q[a]; len += v[a] * v[a];
      }
      len = Math.sqrt(len) || 1;
      p.setXYZ(i, q[0] + (v[0] / len) * r, q[1] + (v[1] / len) * r, q[2] + (v[2] / len) * r);
      n.setXYZ(i, v[0] / len, v[1] / len, v[2] / len);
    }
    return g;
  });
}
export function kit(g = new THREE.Group()) {
  const add = (geo, c, x, y, z, o) => {
    const m = new THREE.Mesh(geo, typeof c === 'string' ? mat(c, o) : c);
    m.position.set(x, y, z); m.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0);
    m.castShadow = !o.a && !o.e; m.receiveShadow = !o.a; g.add(m); return m;
  };
  return {
    g,
    b: (w, h, d, c, x = 0, y = 0, z = 0, o = {}) => add(roundBox(w, h, d, o.r), c, x, y + h / 2, z, o),
    c: (rt, rb, h, c, x = 0, y = 0, z = 0, o = {}) => add(cached(`c${rt},${rb},${h},${o.n}`, () => new THREE.CylinderGeometry(rt, rb, h, o.n || 24)), c, x, y + h / 2, z, o),
    s: (r, c, x = 0, y = 0, z = 0, sc, o = {}) => { const m = add(cached(`s${r}`, () => new THREE.SphereGeometry(r, 24, 16)), c, x, y, z, o); if (sc) m.scale.set(...sc); return m; },
    t: (R, r, c, x = 0, y = 0, z = 0, o = {}) => add(cached(`t${R},${r},${o.arc}`, () => new THREE.TorusGeometry(R, r, 10, 28, o.arc || Math.PI * 2)), c, x, y, z, o),
    l: (pts, c, x = 0, y = 0, z = 0, o = {}) => add(cached('l' + pts.join(), () => { const g2 = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), 28); return g2; }), c, x, y, z, { ...o, d: 1 }),
    i: (r, c, x = 0, y = 0, z = 0, sc, o = {}) => { const m = add(cached(`i${r}`, () => new THREE.IcosahedronGeometry(r, 0)), c, x, y, z, o); if (sc) m.scale.set(...sc); return m; },
  };
}
const M = { m: 1 }, P = Math.PI, BRASS = '#d8a13c', CHROME = '#dfe6ea', WOOD = '#8a4f2a', INK = '#1d1a1c', CREAM = '#f3e6c8';

const build = {
  lamp(k) { k.c(.09, .13, .05, BRASS, 0, 0, 0, M); k.l([[0, 0], [.09, .03], [.11, .12], [.05, .24], [.025, .32]], '#2f8f83', 0, .04, 0, { rough: .25 }); k.c(.1, .2, .22, '#ffdf9c', 0, .34, 0, { e: .7 }); },
  toaster(k) { k.b(.36, .22, .2, CHROME, 0, .02, 0, { m: 1, r: .07 }); k.b(.26, .02, .03, INK, 0, .235, .045); k.b(.26, .02, .03, INK, 0, .235, -.045); k.b(.2, .1, .025, '#c98a45', 0, .2, .045); k.b(.04, .03, .06, INK, .2, .14, 0); for (const x of [-.13, .13]) k.b(.04, .03, .18, INK, x, 0, 0); },
  kettle(k) { k.l([[0, 0], [.14, 0], [.17, .06], [.15, .16], [.06, .22], [0, .23]], '#cf6f3c', 0, 0, 0, M); k.s(.025, INK, 0, .25, 0); k.t(.13, .013, INK, 0, .2, 0, { arc: P }); k.c(.015, .03, .16, '#cf6f3c', .19, .08, 0, { m: 1, rz: -.8 }); },
  fridge(k) { k.b(.72, 1.55, .66, '#7fc4bb', 0, .06, 0, { r: .16, rough: .25 }); k.b(.74, .012, .68, '#4d8f87', 0, 1.12, 0); k.b(.03, .3, .05, CHROME, -.27, .72, .35, M); k.b(.03, .18, .05, CHROME, -.27, 1.2, .35, M); k.b(.18, .05, .02, CHROME, .15, 1.36, .33, M); for (const x of [-.25, .25]) k.c(.04, .04, .07, INK, x, 0, .2); },
  chair(k) { const c = '#b43350'; k.b(.8, .28, .72, c, 0, .14, 0, { r: .1 }); k.b(.6, .14, .6, '#cc4763', 0, .38, .05, { r: .07 }); k.b(.8, .75, .2, c, 0, .3, -.3, { r: .1 }); for (const x of [-.36, .36]) { k.b(.18, .4, .72, c, x, .24, .02, { r: .09 }); for (const z of [-.25, .28]) k.c(.03, .02, .15, WOOD, x * .85, 0, z); } },
  tv(k) { k.b(.72, .5, .42, WOOD, 0, .16, 0, { r: .05 }); k.b(.48, .38, .04, '#a9d6c9', -.08, .22, .2, { r: .09, e: .35 }); for (const y of [.5, .4]) k.c(.035, .035, .04, CREAM, .26, y, .2, { rx: P / 2 }); k.b(.1, .1, .02, INK, .26, .22, .21); for (const s of [-1, 1]) { k.c(.007, .007, .4, CHROME, s * .1, .63, 0, { m: 1, rz: -s * .5 }); k.c(.02, .015, .18, INK, s * .28, 0, 0); } },
  radio(k) { k.b(.42, .26, .16, '#e0563b', 0, 0, 0, { r: .06, rough: .3 }); k.c(.09, .09, .02, CREAM, -.09, .04, .08, { rx: P / 2 }); k.t(.06, .008, INK, -.09, .05, .1); k.b(.14, .05, .02, CREAM, .11, .15, .08); k.s(.025, BRASS, .11, .08, .09, null, M); k.t(.14, .012, CHROME, 0, .24, 0, { arc: P, m: 1 }); },
  typewriter(k) { k.b(.4, .1, .4, '#2d5a5e', 0, 0, .02, { r: .05 }); k.b(.38, .14, .2, '#2d5a5e', 0, .06, -.08, { r: .05 }); k.c(.035, .035, .5, INK, -.25, .23, -.1, { rz: P / 2 }).position.set(0, .23, -.1); k.b(.26, .24, .008, '#fff', 0, .22, -.12, { rx: -.2 }); for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) k.c(.014, .014, .02, CREAM, -.14 + i * .04, .1 - r * .006, .06 + r * .05, { n: 10 }); },
  computer(k) { const c = '#d8cba8'; k.b(.5, .13, .44, c, 0, 0, -.06, { r: .02 }); k.b(.42, .36, .36, c, 0, .15, -.08, { r: .05 }); k.b(.32, .24, .02, '#1f3a2c', 0, .22, .1); for (let i = 0; i < 4; i++) k.b(.1 + (i * 37 % 14) / 100, .014, .005, '#7dff9a', -.05, .27 + i * .04, .112, { e: 1 }); k.b(.44, .03, .15, c, 0, 0, .26, { r: .012 }); },
  phone(k) { k.b(.22, .09, .2, '#c22f35', 0, 0, 0, { r: .04, rough: .25 }); k.c(.07, .07, .02, CREAM, 0, .09, .04, { rx: .3 }); k.c(.03, .03, .025, '#c22f35', 0, .1, .045, { rx: .3 }); k.b(.28, .035, .05, '#c22f35', 0, .14, -.05, { r: .017 }); for (const x of [-.12, .12]) k.c(.035, .04, .04, '#c22f35', x, .11, -.05); },
  anvil(k) { const c = '#4b5058', o = { m: .8, rough: .45 }; k.b(.4, .1, .3, c, 0, 0, 0, o); k.b(.2, .14, .18, c, 0, .1, 0, o); k.b(.5, .14, .22, c, .03, .24, 0, { ...o, r: .02 }); k.c(.01, .09, .26, c, -.33, .19, 0, { ...o, rz: P / 2 }); },
  guitar(k) { const o = { rough: .2 }; k.c(.19, .19, .08, '#cf2b2f', 0, .15, 0, { ...o, rx: P / 2 }); k.c(.14, .14, .08, '#cf2b2f', 0, .4, 0, { ...o, rx: P / 2 }); k.c(.055, .055, .02, INK, 0, .33, .035, { rx: P / 2 }); k.b(.05, .55, .035, WOOD, 0, .5, .03); k.b(.09, .14, .03, INK, 0, 1.02, .03); k.b(.12, .025, .03, BRASS, 0, .14, .04, M); k.b(.025, .75, .004, CHROME, 0, .2, .052, M); },
  drum(k) { k.c(.27, .27, .28, '#c9303a', 0, .03, 0); k.c(.255, .255, .02, '#fff6e2', 0, .305, 0); for (const y of [.03, .31]) k.t(.27, .018, BRASS, 0, y, 0, { m: 1, rx: P / 2 }); for (let i = 0; i < 8; i++) { const a = i * P / 4; k.c(.008, .008, .27, CREAM, Math.cos(a) * .275, .04, Math.sin(a) * .275, { rz: .12, n: 6 }); } for (const s of [-1, 1]) k.c(.01, .012, .36, WOOD, s * .05, .17, .02, { rz: P / 2 + s * .3, ry: s * .3 }).position.y = .34; },
  trumpet(k) { const o = { ...M, rz: P / 2 }; k.c(.015, .015, .5, BRASS, 0, 0, 0, o).position.y = .17; k.c(.016, .1, .16, BRASS, .3, .09, 0, { ...M, rz: P / 2 }); k.t(.055, .014, BRASS, -.12, .115, 0, { ...M, arc: P * 2 }); k.b(.3, .022, .022, BRASS, -.02, .05, 0, { ...M, r: .01 }); for (const x of [-.05, 0, .05]) { k.c(.018, .018, .12, BRASS, x, .06, 0, M); k.c(.012, .012, .05, CREAM, x, .18, 0); } },
  piano(k) { const c = '#3a2019'; k.b(1.3, 1.1, .34, c, 0, 0, -.12, { r: .02, rough: .22 }); k.b(1.3, .1, .34, c, 0, .6, .18, { r: .02, rough: .22 }); k.b(1.16, .03, .16, '#fff8e8', 0, .7, .22, { r: .008 }); for (let i = 0; i < 17; i++) if (i % 7 !== 2 && i % 7 !== 6) k.b(.03, .025, .09, INK, -.53 + i * .067, .725, .18, { r: .005 }); for (const x of [-.58, .58]) k.b(.08, .6, .08, c, x, 0, .28); k.b(.5, .22, .01, CREAM, 0, .84, .06); for (const x of [-.45, .45]) k.c(.025, .025, .1, BRASS, x, .9, .08, M); },
  jukebox(k) { k.b(.84, .9, .56, '#8c2c1d', 0, 0, 0, { r: .05 }); k.c(.42, .42, .56, '#8c2c1d', 0, .62, 0, { rx: P / 2 }); k.t(.36, .05, '#ff9a3c', 0, .9, .28, { arc: P, e: 1.1 }); for (const x of [-.36, .36]) k.c(.05, .05, .75, '#ff4f7b', x, .14, .28, { e: .9 }); k.c(.28, .28, .03, '#ffe6b0', 0, .88, .275, { rx: P / 2, e: .5 }); k.c(.15, .15, .04, INK, 0, .9, .29, { rx: P / 2 }); k.b(.5, .5, .03, BRASS, 0, .14, .28, M); for (let i = 0; i < 5; i++) k.b(.03, .42, .03, INK, -.16 + i * .08, .18, .3); },
  globe(k) { k.c(.1, .13, .04, WOOD); k.c(.02, .02, .1, BRASS, 0, .03, 0, M); k.s(.17, '#3b8fb5', 0, .3, 0, null, { rough: .3 }); for (const [x, y, z, a, b] of [[.08, .06, .13, .5, .6], [-.09, -.02, .13, .55, .4], [.13, -.05, -.08, .5, .6], [-.1, .08, -.1, .6, .4]]) k.s(.1, '#7fae4e', x * .9, .3 + y * .9, z * .88, [a, b, .4], { ry: Math.atan2(x, z) }); k.t(.195, .012, BRASS, 0, .3, 0, { ...M, rz: -P / 2, arc: P }); },
  vase(k) { k.l([[0, 0], [.08, 0], [.15, .12], [.16, .22], [.07, .36], [.055, .42], [.09, .47]], '#2a55b8', 0, 0, 0, { rough: .12 }); for (const y of [.1, .26]) k.t(y < .2 ? .144 : .147, .008, '#fff', 0, y, 0, { rx: P / 2 }); k.t(.08, .012, '#fff', 0, .46, 0, { rx: P / 2 }); },
  bust(k) { const c = '#efeae0'; k.b(.32, .1, .28, '#584a44', 0, 0, 0); k.c(.08, .12, .12, c, 0, .1); k.s(.2, c, 0, .28, 0, [1.25, .55, .75]); k.c(.065, .08, .16, c, 0, .32); k.s(.125, c, 0, .56, 0, [.9, 1.15, 1]); k.b(.03, .07, .05, c, 0, .52, .12, { r: .014 }); for (let i = 0; i < 9; i++) { const a = i / 9 * P * 2; k.s(.05, c, Math.cos(a) * .09, .67, Math.sin(a) * .09 - .02); } k.s(.07, c, 0, .7, -.02); },
  painting(k) { k.b(.7, .88, .05, BRASS, 0, 0, 0, { m: .9, r: .025, rough: .35 }); k.b(.56, .74, .03, '#4a5a3c', 0, .07, .02); k.s(.15, INK, 0, .23, .035, [1.3, .8, .1]); k.s(.1, '#e8b991', 0, .47, .036, [.85, 1.15, .12]); k.s(.1, '#7a3b1c', 0, .56, .036, [1.05, .5, .13]); k.b(.1, .02, .01, '#7a3b1c', 0, .425, .045); for (const x of [-.035, .035]) k.s(.012, INK, x, .5, .047, null); },
  clock(k) { k.b(.44, .3, .32, WOOD, 0, 0, 0, { r: .02 }); k.b(.34, .9, .26, WOOD, 0, .3, 0, { r: .02 }); k.b(.46, .46, .32, WOOD, 0, 1.2, 0, { r: .03 }); k.c(0.01, .3, .16, WOOD, 0, 1.65, 0, { n: 4, ry: P / 4 }); k.c(.17, .17, .02, CREAM, 0, 1.42, .16, { rx: P / 2 }); k.b(.015, .12, .01, INK, 0, 1.43, .18); k.b(.09, .015, .01, INK, .04, 1.42, .18); k.b(.2, .7, .02, '#2a1711', 0, .4, .13); k.c(.06, .06, .015, BRASS, 0, .55, .15, { ...M, rx: P / 2 }); k.b(.012, .45, .01, BRASS, 0, .6, .15, M); },
  teddy(k) { const c = '#b97a43', l = '#e8c08c'; k.s(.13, c, 0, .15, 0, [1, 1.1, .9]); k.s(.085, l, 0, .15, .06, [1, 1.1, .8]); k.s(.11, c, 0, .35, 0); k.s(.05, l, 0, .32, .09); k.s(.016, INK, 0, .34, .135); for (const s of [-1, 1]) { k.s(.042, c, s * .085, .44, 0); k.s(.012, INK, s * .04, .375, .098); k.s(.055, c, s * .14, .2, .03, [.8, 1.4, .8]); k.s(.06, c, s * .09, .05, .08, [.9, .9, 1.4]); } },
  robot(k) { const c = '#6fb0b8', o = { m: .7, rough: .35 }; k.b(.24, .26, .17, c, 0, .16, 0, { ...o, r: .02 }); k.b(.17, .15, .15, c, 0, .44, 0, { ...o, r: .02 }); k.c(.03, .03, .03, INK, 0, .42); for (const s of [-1, 1]) { k.s(.026, '#ffd34d', s * .04, .53, .075, null, { e: 1.2 }); k.b(.06, .22, .07, '#cf3b32', s * .16, .18, 0, o); k.b(.09, .16, .12, '#cf3b32', s * .065, 0, .01, o); k.b(.03, .05, .05, BRASS, s * .1, .49, 0, M); } k.b(.1, .02, .01, INK, 0, .465, .077); k.c(.045, .045, .015, CREAM, 0, .28, .085, { rx: P / 2 }); k.c(.006, .006, .09, CHROME, 0, .59, 0, M); k.s(.018, '#cf3b32', 0, .69, 0); },
  duck(k) { const y = '#ffc928', o = { rough: .3 }; k.s(.26, y, 0, .2, 0, [.9, .75, 1.2], o); k.s(.16, y, 0, .48, .14, null, o); k.s(.09, y, 0, .3, -.3, [.8, .7, 1], { ...o, rx: .7 }); k.s(.07, '#f0702a', 0, .45, .3, [1.2, .4, 1], o); for (const s of [-1, 1]) { k.s(.022, INK, s * .08, .53, .26); k.s(.13, y, s * .2, .23, -.02, [.4, .7, 1.2], o); } },
  rocket(k) { const o = { rough: .25 }; k.b(.5, .16, .9, '#2c6fae', 0, 0, 0, { r: .05 }); k.c(.06, .09, .2, CHROME, 0, .16, 0, M); const r = k.c(.17, .17, .7, '#f1efe6', 0, 0, 0, { ...o, rx: P / 2 }); r.position.set(0, .52, -.05); k.c(.005, .17, .3, '#d5342e', 0, .37, .45, { ...o, rx: P / 2 }); k.c(.12, .15, .1, INK, 0, .47, -.44, { rx: P / 2 }); for (const s of [-1, 1]) k.b(.24, .03, .24, '#d5342e', s * .22, .5, -.3, o); k.b(.03, .26, .24, '#d5342e', 0, .62, -.3, o); k.b(.18, .1, .24, '#8a2f24', 0, .64, .02, { r: .04 }); k.t(.07, .012, INK, 0, .78, .2, { rx: .4 }); },
  arcade(k) { const c = '#2a2f86'; k.b(.66, .85, .66, c, 0, 0, 0, { r: .02 }); k.b(.66, .85, .42, c, 0, .82, -.12, { r: .02 }); k.b(.64, .06, .34, INK, 0, .84, .2, { rx: .14, r: .02 }); k.b(.5, .4, .02, '#48e0c2', 0, 1.0, .1, { rx: -.1, e: .8 }); k.b(.62, .16, .08, '#ffce3a', 0, 1.48, .1, { e: .9, r: .02 }); k.c(.01, .01, .09, CHROME, -.15, .9, .22, M); k.s(.03, '#e2467c', -.15, 1.0, .22); for (const x of [.05, .14, .23]) k.c(.022, .022, .02, '#e2467c', x, .905, .22, { e: .5 }); for (const s of [-1, 1]) { k.b(.012, .5, .3, '#e2467c', s * .334, .2, 0, { rx: .5 }); } k.b(.2, .22, .02, '#777', 0, .25, .33, { m: .7 }); },
  gumball(k) { k.c(.12, .16, .3, '#d5342e', 0, 0, 0, { rough: .25 }); k.c(.13, .13, .04, CHROME, 0, .3, 0, M); const cs = ['#ffce3a', '#48a868', '#e2467c', '#3b8fd5', '#ff8a3c', '#fff']; for (let i = 0; i < 34; i++) { const a = i * 2.4, r = .13 * Math.sqrt((i % 11) / 11); k.s(.034, cs[i % 6], Math.cos(a) * r, .38 + Math.floor(i / 11) * .055, Math.sin(a) * r); } k.s(.19, '#e8fbff', 0, .5, 0, null, { a: .28, rough: .05 }); k.c(.06, .12, .06, '#d5342e', 0, .66); k.c(.035, .035, .03, CHROME, 0, .15, .14, { m: 1, rx: P / 2 }); },
  dino(k) { const c = '#e6d8b4'; k.b(.38, .24, .5, c, 0, .24, -.16, { r: .1 }); k.b(.26, .16, .5, c, 0, .22, .28, { r: .07 }); k.b(.26, .07, .75, c, 0, .02, .12, { r: .03, rx: .1 }); for (const s of [-1, 1]) { k.s(.065, INK, s * .175, .4, -.05, [.4, 1, 1]); k.s(.03, INK, s * .1, .36, .5, [.6, .7, 1]); for (let i = 0; i < 6; i++) { k.c(.022, .002, .09, '#fffbe9', s * .105, .15, .02 + i * .085, { n: 8 }); if (i < 5) k.c(.002, .02, .07, '#fffbe9', s * .1, .07, .06 + i * .085, { n: 8 }); } k.b(.05, .3, .1, c, s * .17, .02, -.3, { r: .02 }); } },
  plant(k) { k.c(.14, .1, .2, '#c5633b'); k.t(.14, .02, '#c5633b', 0, .2, 0, { rx: P / 2 }); k.c(.02, .025, .3, '#4f9440', 0, .18, 0, { rz: .12 }); const h = k.s(.14, '#d43e61', -.02, .55, .04, [1, .9, 1]); k.b(.2, .025, .16, INK, -.02, .53, .12, { r: .012 }); for (let i = 0; i < 6; i++) k.c(.013, .001, .05, '#fff', -.09 + i * .028, .515, .195, { n: 6 }); for (const [x, y, z] of [[.05, .62, .1], [-.09, .6, .1], [0, .67, .02]]) k.s(.022, '#ffd9e0', x - .02, y, z); for (let i = 0; i < 4; i++) k.s(.11, '#4f9440', Math.cos(i * 1.57) * .13, .26, Math.sin(i * 1.57) * .13, [1.1, .16, .5], { ry: -i * 1.57, rz: .4 }); },
  fish(k) { k.s(.2, '#dff6ff', 0, .2, 0, null, { a: .25, rough: .03 }); k.c(.17, .13, .17, '#3fa7cf', 0, .06, 0, { a: .55 }); k.s(.055, '#ff7a22', .02, .19, .03, [1.4, 1, .6]); k.c(.045, .005, .06, '#ff7a22', -.075, .16, .03, { rz: P / 2 }); k.s(.01, INK, .07, .2, .058); k.c(.12, .13, .03, '#e8c08c', 0, .02); k.t(.12, .012, '#dff6ff', 0, .365, 0, { rx: P / 2 }); k.c(.006, .01, .13, '#4f9440', -.08, .05, -.04); k.c(.11, .13, .02, CHROME, 0, 0, 0, M); },
  crystal(k) { k.i(.16, '#5b5560', 0, .06, 0, [1.3, .5, 1.1]); for (const [x, z, h, r, a] of [[0, 0, .5, .07, 0], [.1, .03, .32, .05, -.4], [-.1, .02, .36, .055, .4], [.02, -.09, .28, .045, .2], [.03, .1, .24, .04, -.2]]) { const o = { n: 6, rz: a, e: .55, rough: .1 }; k.c(r, r * .8, h * .75, '#c774ff', x, .06, z, o); k.c(.002, r, h * .25, '#e2a9ff', x - Math.sin(a) * h * .5, .06 + h * .72 * Math.cos(a * .8), z, o); } },
  idol(k) { const c = '#e8a72c'; k.b(.32, .09, .26, '#3a3335'); k.b(.22, .22, .18, c, 0, .09, 0, { ...M, r: .06 }); k.b(.3, .24, .22, c, 0, .29, 0, { ...M, r: .07 }); for (const s of [-1, 1]) { k.s(.035, INK, s * .07, .43, .1, [1, .55, .5]); k.b(.07, .09, .08, c, s * .17, .36, 0, { ...M, r: .02 }); k.b(.06, .18, .08, c, s * .13, .11, .06, { ...M, r: .02 }); } k.b(.05, .07, .06, c, 0, .37, .1, { ...M, r: .02 }); k.b(.13, .02, .02, INK, .015, .335, .105, { rz: .2, r: .005 }); for (const x of [-.1, 0, .1]) k.c(.004, .035, .12, '#d5342e', x, .52, 0); },
  helmet(k) { const c = '#c77a3a'; k.c(.2, .25, .1, c, 0, 0, 0, M); k.s(.22, c, 0, .29, 0, null, M); k.t(.2, .018, BRASS, 0, .1, 0, { ...M, rx: P / 2 }); for (const [a, r] of [[0, .1], [1.57, .07], [-1.57, .07]]) { const x = Math.sin(a) * .2, z = Math.cos(a) * .2; k.t(r, .018, BRASS, x, .3, z, { ...M, ry: a }); k.c(r, r, .02, '#1c4a55', x, .29, z, { rx: P / 2, rz: 0, rough: .05 }).rotation.set(P / 2, 0, -a, 'YXZ'); } for (const x of [-.04, 0, .04]) k.b(.01, .19, .015, BRASS, x, .205, .225, M); for (let i = 0; i < 8; i++) k.s(.018, BRASS, Math.cos(i * .785) * .225, .05, Math.sin(i * .785) * .225, null, M); },
  gnome(k) { for (const s of [-1, 1]) k.b(.09, .08, .15, INK, s * .06, 0, .02, { r: .03 }); k.c(.09, .14, .22, '#2c6fae', 0, .06); k.t(.127, .014, INK, 0, .15, 0, { rx: P / 2 }); k.s(.09, '#eeb58d', 0, .33, 0); k.c(.09, .01, .17, '#fff', 0, .16, .05, { rx: -.15 }); k.s(.027, '#e0876a', 0, .335, .095); k.c(.004, .105, .27, '#d5342e', 0, .37); for (const s of [-1, 1]) k.s(.011, INK, s * .035, .36, .083); },
  moonrock(k) { k.i(.26, '#b9b6b0', 0, .22, 0, [1.1, .85, 1]); k.i(.15, '#98958f', .17, .16, .1); k.i(.12, '#d3d0ca', -.16, .13, .14); for (const [x, y, z] of [[.05, .38, .15], [-.13, .3, .17], [.2, .27, .18]]) k.s(.03, '#9fe8ff', x, y, z, null, { e: 1.6 }); },
  bowling(k) { k.s(.14, '#37307a', 0, .14, 0, null, { rough: .08 }); for (const [x, z] of [[-.025, .06], [.025, .06], [0, .1]]) k.c(.012, .012, .02, INK, x, .255 - z * .3, z); },
  trophy(k) { const c = '#d5dce2'; k.b(.18, .09, .18, WOOD); k.b(.1, .04, .01, BRASS, 0, .025, .09, M); k.c(.02, .06, .08, c, 0, .09, 0, M); k.l([[0, 0], [.06, .02], [.12, .12], [.13, .26], [.115, .26], [.1, .12], [0, .05]], c, 0, .16, 0, M); for (const s of [-1, 1]) k.t(.065, .012, c, s * .135, .32, 0, M); },
  surfboard(k) { const o = { rough: .15 }; k.s(.25, '#f2f0e4', 0, .85, 0, [1, 3.4, .16], o); k.s(.25, '#ef5a3c', 0, .85, .012, [.35, 3.15, .14], o); k.s(.25, '#2f9fb5', 0, .5, .008, [.8, 1.1, .15], o); k.b(.02, .14, .12, INK, 0, .14, -.06); },
  barbell(k) { const y = .22; k.c(.015, .015, 1.4, CHROME, 0, 0, 0, { ...M, rz: P / 2 }).position.y = y; for (const s of [-1, 1]) { for (const [x, r, c] of [[.48, .22, '#d5342e'], [.54, .18, '#2c6fae'], [.59, .13, '#ffce3a']]) k.c(r, r, .05, c, 0, 0, 0, { rz: P / 2 }).position.set(s * x, y, 0); } },
  key(k) { k.b(.4, .06, .3, '#8f1d2c', 0, 0, 0, { r: .03 }); const o = { ...M, e: .15 }; k.t(.13, .032, '#ffc93d', 0, .72, 0, o); k.t(.05, .02, '#ffc93d', 0, .72, 0, o); k.c(.03, .03, .5, '#ffc93d', 0, .1, 0, o); k.b(.15, .05, .04, '#ffc93d', .08, .14, 0, o); k.b(.1, .05, .04, '#ffc93d', .06, .24, 0, o); k.s(.04, '#ff3b5c', 0, .72, 0, null, { e: 1 }); },
  box(k) { k.b(.46, .36, .4, '#c49a64', 0, 0, 0, { r: .012, rough: .9 }); k.b(.08, .005, .402, '#e9d9ae', 0, .358, 0, { r: .002 }); k.b(.08, .1, .005, '#e9d9ae', 0, .26, .2, { r: .002 }); k.b(.14, .09, .004, '#fff6e2', -.12, .07, .2, { r: .002 }); k.b(.08, .012, .005, '#c22f35', -.12, .11, .202, { r: .002 }); },
  trunk(k) { k.b(.8, .32, .46, '#35614f', 0, 0, 0, { r: .02 }); k.b(.8, .17, .46, '#35614f', 0, .33, 0, { r: .06 }); for (const x of [-.28, .28]) k.b(.07, .52, .48, '#7a4a28', x, -.005, 0, { r: .02 }); k.b(.12, .13, .03, BRASS, 0, .26, .235, M); k.b(.02, .04, .01, INK, 0, .29, .252); for (const x of [-.39, .39]) for (const z of [-.21, .21]) k.s(.04, BRASS, x, .04, z, null, M); },
  safe(k) { const o = { m: .6, rough: .4 }; k.b(.64, .7, .6, '#3d4a55', 0, .05, 0, { ...o, r: .03 }); k.b(.52, .56, .03, '#53646f', 0, .12, .3, { ...o, r: .012 }); k.c(.09, .09, .04, CHROME, -.06, .4, .32, { m: 1, rx: P / 2 }); k.c(.06, .06, .03, INK, -.06, .405, .345, { rx: P / 2 }); for (let i = 0; i < 3; i++) k.b(.02, .22, .02, BRASS, .15, .28, .36, { ...M, rz: i * P / 3 }); for (const x of [-.24, .24]) for (const z of [-.22, .22]) k.c(.05, .05, .06, INK, x, 0, z); },
};
Object.assign(build, more);
const goldMat = new THREE.MeshStandardMaterial({ color: '#ffb92e', metalness: 1, roughness: 0.18, emissive: '#6b3c00', emissiveIntensity: 0.35 });
export const glitchMat = new THREE.MeshStandardMaterial({ color: '#fff', metalness: 0.9, roughness: 0.12, emissive: '#ff00aa', emissiveIntensity: 0.45 });

export function itemModel(it) {
  const k = kit(); build[it.id](k);
  if (it.finish === 'gold' || it.finish === 'glitch') k.g.traverse((m) => { if (m.isMesh && !m.material.transparent) m.material = it.finish === 'gold' ? goldMat : glitchMat; });
  const bb = new THREE.Box3().setFromObject(k.g), s = bb.getSize(new THREE.Vector3());
  // recentre so packing and holding are predictable
  const c = bb.getCenter(new THREE.Vector3());
  k.g.children.forEach((m) => { m.position.x -= c.x; m.position.z -= c.z; m.position.y -= bb.min.y; });
  const g = new THREE.Group(); g.add(k.g); g.userData.size = s;
  return g;
}

// The Tenant: a tall man in a brown suit with a lampshade for a head. Moves only when unobserved.
export function tenantModel() {
  const k = kit(), c = '#5b3a2e';
  for (const s of [-1, 1]) { k.c(.08, .065, .95, '#3e2820', s * .11, .03, 0); k.b(.12, .08, .28, INK, s * .11, 0, .05); k.c(.055, .045, .85, c, s * .29, .82, .03, { rz: s * .07, rx: -.06 }); k.s(.06, '#e9d9c8', s * .32, .8, .06, [.8, 1.5, .6]); }
  k.b(.44, .72, .26, c, 0, .93, 0, { r: .1 }); k.b(.12, .4, .02, '#f6efe2', 0, 1.2, .125); k.b(.05, .34, .02, '#c22f35', 0, 1.2, .138);
  k.c(.04, .05, .16, BRASS, 0, 1.63, 0, M); k.c(.17, .31, .38, '#ffd48a', 0, 1.74, 0, { e: .9 }); k.t(.31, .012, '#8f1d2c', 0, 1.745, 0, { rx: P / 2 }); k.t(.17, .01, '#8f1d2c', 0, 2.12, 0, { rx: P / 2 });
  return k.g;
}
export function buyerModel(i) {
  const k = kit(), coats = ['#2f8f83', '#b43350', '#d98a2b', '#4a4f9c', '#5d6b3a'], skins = ['#f0c09a', '#8d5a3b', '#d79b70', '#5f3b28', '#eeb48f'];
  const c = coats[i % 5], sk = skins[(i * 3 + 1) % 5];
  k.c(.24, .34, .8, c, 0, .7); k.s(.24, c, 0, 1.5, 0, [1.15, .5, .85]); k.c(.07, .08, .14, sk, 0, 1.55); k.s(.19, sk, 0, 1.82, 0, [.95, 1.12, .95]);
  k.s(.035, sk, 0, 1.8, .19); k.b(.05, .45, .02, CREAM, 0, 1.05, .27, { rx: -.12 });
  const eyes = [], brows = [];
  for (const s of [-1, 1]) { k.s(.035, '#fff', s * .07, 1.86, .155, [1, 1.1, .5]); eyes.push(k.s(.016, INK, s * .07, 1.86, .175)); brows.push(k.b(.07, .016, .02, '#3a2019', s * .07, 1.915, .17, { r: .006 })); k.c(.06, .05, .6, c, s * .33, .9, .08, { rx: -.35, rz: s * .1 }); k.s(.06, sk, s * .3, .98, .24); }
  const mouth = k.t(.05, .009, '#7a2626', 0, 1.735, .175, { arc: P, rz: P });
  if (i % 5 === 0) { k.t(.045, .007, INK, -.07, 1.86, .185); k.t(.045, .007, INK, .07, 1.86, .185); k.s(.19, '#7a3b1c', 0, 1.93, -.05, [1, .8, .95]); }
  if (i % 5 === 1) { k.c(.36, .36, .02, '#f6efe2', 0, 1.97); k.c(.17, .19, .14, '#f6efe2', 0, 1.98); k.t(.19, .02, '#e0563b', 0, 2.0, 0, { rx: P / 2 }); for (let j = 0; j < 9; j++) k.s(.028, '#fff6e2', Math.cos(j * .7) * .12, 1.56, Math.sin(j * .7) * .12); }
  if (i % 5 === 2) { k.c(.2, .2, .09, '#a33b2c', 0, 1.95); k.b(.22, .02, .16, '#a33b2c', 0, 1.95, .2); }
  if (i % 5 === 3) for (let j = 0; j < 14; j++) k.s(.07, '#e9e4da', Math.cos(j * 2.4) * .15, 1.98 + (j % 3) * .04, Math.sin(j * 2.4) * .13 - .04);
  if (i % 5 === 4) { k.c(.24, .24, .02, INK, 0, 1.98); k.c(.16, .16, .2, INK, 0, 1.99); }
  k.g.userData.mood = (m) => { mouth.rotation.z = m > 0.45 ? P : 0; mouth.position.y = m > 0.45 ? 1.74 : 1.69; brows.forEach((b, j) => { b.rotation.z = (j ? 1 : -1) * (0.5 - m) * 0.9; b.position.y = 1.925 - (1 - m) * 0.03; }); };
  k.g.userData.mood(1);
  return k.g;
}

// Room furniture. Returns {g, w, d, h}; h <= 1.3 means loot can sit on top.
export const props = {
  laundry: [(k) => { k.b(.95, 1.15, .9, '#f6f3ea', 0, 0, 0, { r: .05, rough: .3 }); k.t(.27, .05, CHROME, 0, .55, .46, M); k.c(.25, .25, .02, '#2c5e74', 0, .54, .45, { rx: P / 2, rough: .05 }); k.b(.8, .14, .02, '#e0563b', 0, .96, .45); k.s(.03, CREAM, .28, 1.03, .47); }, (k) => { k.b(1.9, .1, .9, '#e9a24a', 0, .8, 0); for (const x of [-.8, .8]) k.b(.08, .8, .7, CHROME, x, 0, 0, M); k.b(.5, .12, .4, '#fff', .5, .9, 0, { r: .05 }); }],
  office: [(k) => { k.b(1.8, .07, .9, '#b98a5e', 0, .75, 0); for (const x of [-.7, .7]) k.b(.4, .75, .8, '#9aa39a', x, 0, 0); for (const x of [-.7, .7]) for (const y of [.15, .45]) k.b(.12, .02, .02, CHROME, x, y, .41, M); }, (k) => { k.b(2.2, 1.9, .14, '#7f9a94', 0, 0, 0); k.b(2.26, .06, .2, '#d8cba8', 0, 1.88, 0); for (let i = 0; i < 4; i++) k.b(.2, .2, .01, ['#ffe27a', '#ff9db0', '#9fe0c0', '#ffe27a'][i], -.6 + i * .35, 1.2 + (i % 2) * .15, .08, { r: .003, rz: .1 * (i - 1) }); }, (k) => { k.b(.6, 1.9, .65, '#7d8a80'); for (let i = 0; i < 4; i++) { k.b(.52, .4, .03, '#92a095', 0, .1 + i * .45, .325); k.b(.16, .03, .03, CHROME, 0, .33 + i * .45, .35, M); } }],
  hotel: [(k) => { k.b(1.9, .4, 1.5, '#5a1f2b', 0, 0, 0); k.b(1.85, .25, 1.45, '#fff6e8', 0, .38, 0, { r: .1 }); k.b(1.87, .16, .9, '#e0a34a', 0, .5, .3, { r: .07 }); k.b(1.95, 1.2, .1, '#5a1f2b', 0, 0, -.76); k.b(.7, .16, .35, '#fff', -.4, .62, -.5, { r: .07 }); k.b(.7, .16, .35, '#fff', .4, .62, -.5, { r: .07 }); }, (k) => { k.b(1.1, .8, .5, '#6b3a22'); k.b(1.16, .05, .56, '#3c1c12', 0, .8); for (const y of [.15, .47]) k.b(.9, .24, .02, '#83492b', 0, y, .25); }],
  arcade: [(k) => { k.b(.8, 1.9, .8, '#231a4a'); k.b(.6, .5, .02, '#48e0c2', 0, 1.05, .4, { e: .9 }); k.b(.78, .2, .04, '#ff4f8b', 0, 1.6, .4, { e: 1 }); k.b(.76, .08, .3, INK, 0, .85, .5); }, (k) => { k.b(1.9, .85, 1, '#1f7a5a', 0, 0, 0); k.b(2, .1, 1.1, '#f6efe2', 0, .85, 0); k.b(1.7, .02, .8, '#48e0c2', 0, .94, 0, { e: .5 }); }],
  greenhouse: [(k) => { k.b(2, .5, 1, '#8a5630'); k.b(1.85, .06, .85, '#3e2a1c', 0, .48); for (let i = 0; i < 10; i++) { const x = -.8 + (i % 5) * .4, z = i < 5 ? -.22 : .22; k.s(.2, ['#5fa348', '#77b84f', '#4a8a3c'][i % 3], x, .68, z, [1, 1.1, 1]); if (i % 2) k.s(.06, '#ff7f9e', x, .92, z); } }, (k) => { k.c(.35, .27, .5, '#c5633b'); k.c(.07, .09, 1.3, '#7a5a38', 0, .4); for (let i = 0; i < 7; i++) k.s(.5, '#4a8a3c', Math.cos(i * .9) * .42, 1.75 + Math.sin(i * 2) * .12, Math.sin(i * .9) * .42, [1, .1, .35], { ry: -i * .9, rz: -.3 }); }],
  theatre: [(k) => { for (const x of [-.65, 0, .65]) { k.b(.56, .14, .5, '#c22f35', x, .4, .05, { r: .06 }); k.b(.56, .65, .14, '#c22f35', x, .45, -.24, { r: .06 }); k.b(.1, .4, .4, '#3c0d14', x, 0, 0); } for (const x of [-.97, -.32, .32, .97]) k.b(.07, .12, .5, BRASS, x, .62, 0, M); }, (k) => { k.b(1.5, .5, 1.1, '#6b3a22'); k.b(1.56, .05, 1.16, '#8a5630', 0, .5); }],
  pool: [(k) => { k.b(.6, .1, 1.9, '#fff', 0, .55, 0, { r: .04 }); for (const z of [-.7, .7]) k.b(.5, .55, .06, '#ef5a3c', 0, 0, z); }, (k) => { k.b(1, 1.9, .5, '#ef8a3c'); for (const x of [-.25, .25]) { k.b(.44, 1.7, .02, '#ffb05c', x, .1, .25); k.b(.03, .14, .03, CHROME, x + .13, .9, .27, M); } }],
  cold: [(k) => { for (const y of [.3, 1.05]) { k.b(2, .06, .75, CHROME, 0, y, 0, M); for (let i = 0; i < 3; i++) if (y > 1 || i !== 1) 0; } for (const x of [-.95, .95]) for (const z of [-.33, .33]) k.c(.03, .03, 1.1, CHROME, x, 0, z, M); k.b(.5, .4, .5, '#9fd0ea', -.5, .36, 0, { a: .7 }); k.b(.5, .4, .5, '#b7e0f3', .45, .36, 0, { a: .7 }); }, (k) => { k.b(1.1, 1, 1.1, '#9fd4ee', 0, 0, 0, { a: .75, rough: .05, r: .06 }); k.s(.2, '#ff7a22', 0, .5, 0, [1.4, .7, .5]); }],
  museum: [(k) => { k.b(.9, .95, .9, '#fbf5e6', 0, 0, 0, { r: .02 }); k.b(1, .06, 1, '#8a3b2a', 0, 0, 0); k.b(.3, .12, .02, BRASS, 0, .7, .45, M); }, (k) => { k.c(.34, .34, 3, '#fbf5e6', 0, .15); k.b(.95, .16, .95, '#e6d8ba'); for (let i = 0; i < 10; i++) k.c(.03, .03, 2.9, '#e2d5b8', Math.cos(i * .628) * .34, .16, Math.sin(i * .628) * .34, { n: 8 }); }],
  moon: [(k) => { k.i(.8, '#8f8d8a', 0, .35, 0, [1.1, .75, 1]); k.i(.4, '#7b7977', .6, .2, .3); }, (k) => { k.b(1.1, .5, 1.1, '#e8a72c', 0, .5, 0, { ...M, r: .1 }); k.c(.25, .4, .3, '#e9e6de', 0, 1); for (const a of [.8, 2.4, 3.9, 5.5]) k.c(.03, .03, .75, CHROME, Math.cos(a) * .6, 0, Math.sin(a) * .6, { m: 1, rz: Math.cos(a) * .4, rx: -Math.sin(a) * .4 }); }],
  vault: [(k) => { k.b(1.8, 2, .55, '#6b747c', 0, 0, 0, { m: .5, rough: .4 }); for (let i = 0; i < 24; i++) { const x = -.74 + (i % 6) * .295, y = .1 + Math.floor(i / 6) * .47; k.b(.27, .43, .03, '#98a2a9', x, y, .275, { m: .6, rough: .35 }); k.s(.02, BRASS, x, y + .2, .3, null, M); } }, (k) => { for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) for (const z of [-.24, .24]) k.b(.34, .16, .42, '#ffbe3d', -.54 + r * .18 + i * .36, r * .17, z, { ...M, r: .03 }); }],
};
Object.assign(props, moreProps);
props.bottom = [props.museum[0], props.vault[1]];
export function foeModel(id) { if (id === 'tenant') return tenantModel(); if (id === 'temp') return crewModel('#8d9296'); const k = kit(); foeModels[id](k); return k.g; }
export function luxModel(id) { const k = kit(); lux[id](k); return k.g; }

// The crew: round little freight handlers. Limbs are kept so the view can swing them.
// The crew are anglers: deep-sea fish in work boots, who bring their own lamp. +z is forwards.
export function crewModel(color) {
  const k = kit(), dark = '#22303a', c = new THREE.Color(color), deep = '#' + c.clone().multiplyScalar(.45).getHexString(), belly = '#' + c.clone().lerp(new THREE.Color('#fff2d8'), .62).getHexString();
  const legs = [-1, 1].map((s) => { const g = new THREE.Group(), q = kit(g); q.c(.075, .07, .22, dark, 0, -.2); q.b(.19, .13, .3, '#f0b13c', 0, -.33, .05, { r: .05 }); q.b(.2, .04, .32, INK, 0, -.34, .05, { r: .015 }); g.position.set(s * .17, .34, 0); k.g.add(g); return g; });
  const body = new THREE.Group(), b = kit(body); k.g.add(body); b.s(.4, color, 0, .72, -.03, [1.02, .92, 1.05], { rough: .35 }); b.s(.36, belly, 0, .6, .03, [1, .82, 1.02], { rough: .4 });
  b.t(.385, .035, dark, 0, .5, 0, { rx: P / 2 }); b.b(.36, .2, .06, dark, 0, .38, .3, { r: .03 }); for (const s of [-1, 1]) b.b(.06, .42, .05, dark, s * .2, .5, -.36, { r: .02 }); b.s(.03, '#ffce3a', -.13, .56, .37); b.s(.03, '#ffce3a', .13, .56, .37);
  const fin = (x, y, z, sx, sy, sz, o) => b.s(.2, deep, x, y, z, [sx, sy, sz], o); fin(0, .86, -.5, .16, 1.15, .55); fin(0, .52, -.52, .16, .8, .5); for (let i = 0; i < 3; i++) fin(0, 1.06 - i * .05, -.12 - i * .13, .12, .75 - i * .12, .3); for (let i = 0; i < 5; i++) b.s(.035, deep, Math.sin(i * 2.4) * .3, .9 + (i % 2) * .08, -.2 + (i % 3) * .06, [1, .5, 1]);
  const arms = [-1, 1].map((s) => { const g = new THREE.Group(), q = kit(g); q.s(.17, color, 0, -.14, 0, [.42, 1.15, .75], { rough: .4 }); q.s(.08, '#fff6e0', 0, -.31, .01, [.8, .8, 1]); g.position.set(s * .38, .74, .06); g.rotation.z = s * .5; body.add(g); return g; });
  const head = new THREE.Group(), h = kit(head); head.position.set(0, .72, 0); body.add(head); h.b(.5, .1, .16, '#5a1522', 0, -.04, .3, { r: .05 }); for (let i = 0; i < 5; i++) h.c(.028, .002, .09, '#fffbe8', -.18 + i * .09, -.035, .39 - Math.abs(i - 2) * .018);
  const eyes = [-1, 1].map((s) => { h.s(.115, '#fff', s * .19, .2, .25, [1, 1.08, .8], { rough: .1 }); h.s(.05, INK, s * .18, .2, .345, [1, 1.15, .5]); return h.b(.22, .05, .1, color, s * .19, .285, .27, { r: .02, rz: -s * .22 }); });
  const mouth = new THREE.Group(), j = kit(mouth); mouth.position.set(0, -.08, .02); head.add(mouth); j.s(.33, belly, 0, -.06, .1, [.98, .42, .98], { rough: .4 }); for (let i = 0; i < 6; i++) j.c(.002, .03, .11, '#fffbe8', -.21 + i * .084, .02, .4 - Math.abs(i - 2.5) * .022);
  const lure = new THREE.Group(), l = kit(lure); lure.position.set(0, .33, .1); head.add(lure); [[0, .06, .02], [0, .15, .07], [0, .22, .16], [0, .26, .27], [0, .25, .38], [0, .2, .47]].forEach(([x, y, z]) => l.s(.028, deep, x, y, z)); const bulb = l.s(.085, '#fff3b0', 0, .13, .52, null, { e: 2.6 });
  const hat = new THREE.Group(); hat.position.set(0, .36, -.08); head.add(hat); Object.assign(k.g.userData, { legs, arms, head, body, eyes, mouth, hat, lure, bulb }); return k.g;
}
const hats = {
  cap(k) { k.s(.235, '#7a5a3a', 0, -.02, 0, [1.05, .5, 1.1]); k.b(.28, .03, .16, '#5d4329', 0, -.03, .24); }, cone(k) { k.b(.42, .04, .42, '#ff6a1f', 0, 0, 0, { r: .02 }); k.c(.035, .17, .42, '#ff6a1f', 0, .03); k.c(.085, .115, .1, '#fff', 0, .16); },
  party(k) { k.c(.01, .15, .36, '#ff4f9a', 0, 0); for (let i = 0; i < 6; i++) k.s(.025, ['#ffe04a', '#48e0c2'][i % 2], Math.cos(i * 2) * (.13 - i * .018), .05 + i * .045, Math.sin(i * 2) * (.13 - i * .018)); k.s(.055, '#ffe04a', 0, .36, 0); }, chef(k) { k.c(.2, .19, .16, '#fff', 0, -.02); for (let i = 0; i < 6; i++) k.s(.12, '#fff', Math.cos(i * 1.05) * .13, .2, Math.sin(i * 1.05) * .13); k.s(.15, '#fff', 0, .24, 0); },
  shade(k) { k.c(.16, .3, .34, '#ffd48a', 0, -.1, 0, { e: .7 }); k.t(.3, .014, '#8f1d2c', 0, -.1, 0, { rx: P / 2 }); }, plunger(k) { k.c(.09, .19, .13, '#c22f35', 0, -.02); k.c(.022, .022, .46, WOOD, 0, .1); }, top(k) { k.c(.3, .3, .025, INK, 0, 0); k.c(.2, .18, .34, INK, 0, .02); k.c(.185, .183, .06, '#c22f35', 0, .04); },
  duck(k) { k.s(.15, '#ffd12e', 0, .11, -.02, [1, .8, 1.25]); k.s(.1, '#ffd12e', 0, .27, .1); k.b(.09, .035, .1, '#ff8a22', 0, .24, .2); for (const s of [-1, 1]) k.s(.017, INK, s * .05, .3, .18); }, halo(k) { k.t(.2, .028, '#ffe46a', 0, .2, 0, { rx: P / 2, e: 1.6 }); k.c(.008, .008, .2, BRASS, 0, 0, -.18, M); },
  horns(k) { for (const s of [-1, 1]) { k.c(.035, .07, .16, '#c22f35', s * .15, -.03, .02, { rz: -s * .5 }); k.c(.005, .037, .13, '#c22f35', s * .2, .1, .02, { rz: s * .1 }); } }, crown(k) { k.c(.21, .19, .12, '#ffc23d', 0, 0, 0, M); for (let i = 0; i < 6; i++) { const a = i * 1.047; k.c(.002, .05, .12, '#ffc23d', Math.cos(a) * .19, .11, Math.sin(a) * .19, M); k.s(.028, i % 2 ? '#e0393b' : '#39b6e0', Math.cos(a) * .19, .25, Math.sin(a) * .19); } },
};
export function hatModel(id) { const k = kit(); hats[id]?.(k); return k.g; }
export function noteModel() { const k = kit(); k.b(.34, .02, .44, '#fffbe6', 0, 0, 0, { e: .5 }); for (let i = 0; i < 5; i++) k.b(.24, .004, .02, INK, 0, .02, -.14 + i * .07); return k.g; }

// Bakes a group into one mesh per material, so a floor full of furniture stays cheap to draw.
export function bake(root, cast = true) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), by = new Map(), mx = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3();
  root.traverse((o) => { if (o.isMesh) { if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(o); } }); const g = new THREE.Group();
  for (const [material, list] of by) {
    let n = 0, t = 0; for (const o of list) { n += o.geometry.attributes.position.count; t += (o.geometry.index || o.geometry.attributes.position).count; } const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), idx = new (n > 65535 ? Uint32Array : Uint16Array)(t); let a = 0, b = 0;
    for (const o of list) { mx.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(mx); const p = o.geometry.attributes.position, q = o.geometry.attributes.normal, ix = o.geometry.index, flip = mx.determinant() < 0; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mx).toArray(pos, (a + i) * 3); v.fromBufferAttribute(q, i).applyMatrix3(nm).normalize().toArray(nor, (a + i) * 3); } const c = (ix || p).count; for (let i = 0; i < c; i++) { const j = flip ? c - 1 - i : i; idx[b + i] = a + (ix ? ix.getX(j) : j); } a += p.count; b += c; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); const m = new THREE.Mesh(geo, material); m.castShadow = cast && !material.transparent; m.receiveShadow = !material.transparent; g.add(m);
  }
  return g;
}
