// Turns a species "DNA" record into one skinned geometry: body, uniform, gloves, cleats, head,
// helmet, face and extras (ears, horns, wings, tails...). Bones are world-aligned in bind pose.
import * as THREE from 'three';
import { sphere, ell, cone, box, torus, rot, uni, cut, both, above, below, smax, smin, mesh, facet, voxel, mirror } from './sdf.js';

export const PART = { skin: 0, jersey: 1, pants: 2, sock: 3, shoe: 4, glove: 5, helmet: 6, mask: 7, eye: 8, hair: 9, accent: 10, horn: 11, glow: 12, dark: 13, trim: 14, brow: 15, skin2: 16, cloth: 17, gold: 18, sleeve: 19 };
export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'uaL', 'faL', 'haL', 'uaR', 'faR', 'haR', 'ulL', 'llL', 'ftL', 'ulR', 'llR', 'ftR', 'ua2L', 'fa2L', 'ha2L', 'ua2R', 'fa2R', 'ha2R', 'earL', 'earR', 'tail1', 'tail2', 'tail3', 'browL', 'browR', 'wingL', 'wingR'];
const B = Object.fromEntries(BONES.map((b, i) => [b, i]));
const PARENT = { hips: null, spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', uaL: 'chest', faL: 'uaL', haL: 'faL', uaR: 'chest', faR: 'uaR', haR: 'faR', ulL: 'hips', llL: 'ulL', ftL: 'llL', ulR: 'hips', llR: 'ulR', ftR: 'llR', ua2L: 'chest', fa2L: 'ua2L', ha2L: 'fa2L', ua2R: 'chest', fa2R: 'ua2R', ha2R: 'fa2R', earL: 'head', earR: 'head', tail1: 'hips', tail2: 'tail1', tail3: 'tail2', browL: 'head', browR: 'head', wingL: 'chest', wingR: 'chest' };
export const ARM_DIR = [Math.sin(.78), -Math.cos(.78), 0];

export function dims(dna) {
  const w = dna.w ?? 1, leg = .5 * (dna.leg ?? 1), tor = .5 * (dna.torso ?? 1), hr = .385 * (dna.head ?? 1), arm = .245 * (dna.arm ?? 1);
  const hipY = leg + .1, hips = hipY + .04, chest = hips + tor * .58, neck = hips + tor * .98, sx = .245 * w + (dna.pads ?? 0) * .02, sy = chest + tor * .26;
  const [ax, ay] = ARM_DIR, lx = .122 * w, ankle = .11, knee = (hipY + ankle) / 2;
  const J = { hips: [0, hips, 0], spine: [0, hips + tor * .27, 0], chest: [0, chest, 0], neck: [0, neck, 0], head: [0, neck + .04, .0] };
  const HC = [0, neck + hr * (dna.hy ?? .86), .03 + (dna.headZ ?? 0)];
  for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
    J['ua' + k] = [s * sx, sy, 0]; J['fa' + k] = [s * (sx + ax * arm), sy + ay * arm, 0]; J['ha' + k] = [s * (sx + ax * arm * 2), sy + ay * arm * 2, 0];
    J['ua2' + k] = [s * sx * .94, sy - .15, 0]; J['fa2' + k] = [s * (sx * .94 + ax * arm), sy - .15 + ay * arm, 0]; J['ha2' + k] = [s * (sx * .94 + ax * arm * 2), sy - .15 + ay * arm * 2, 0];
    J['ul' + k] = [s * lx, hipY, 0]; J['ll' + k] = [s * lx, knee, 0]; J['ft' + k] = [s * lx, ankle, 0];
    J['ear' + k] = [s * hr * .55, HC[1] + hr * .7, HC[2]]; J['brow' + k] = [s * hr * .36, HC[1] + hr * .45, HC[2] + hr * .85];
    J['wing' + k] = [s * .08, chest + .06, -.14 * (dna.depth ?? 1)];
  }
  J.tail1 = [0, hips, -.13]; J.tail2 = [0, hips + .02, -.34]; J.tail3 = [0, hips + .08, -.54];
  return { J, w, leg, tor, hr, arm, hipY, hips, chest, neck, sx, sy, lx, ankle, knee, HC, upLen: hipY - knee, loLen: knee - ankle, height: HC[1] + hr };
}

export function makeBones(D) {
  const map = {}, list = BONES.map(n => { const b = new THREE.Bone(); b.name = n; map[n] = b; return b; });
  for (const n of BONES) {
    const p = PARENT[n], a = D.J[n], o = p ? D.J[p] : [0, 0, 0];
    map[n].position.set(a[0] - o[0], a[1] - o[1], a[2] - o[2]); map[n].userData.rest = map[n].position.clone();
    if (p) map[p].add(map[n]);
  }
  return { map, list };
}

export function buildBody(dna, opt = {}) {
  const D = dims(dna), { J, w, hr, hipY, hips, chest, neck, sx, sy, lx, knee, HC, arm, tor } = D;
  const out = { P: [], N: [], I: [], W: [], S: [], U: [], A: [] }, Q = opt.quality ?? 1, style = dna.style;
  const seg = {
    hips: [J.hips, J.spine], spine: [J.spine, J.chest], chest: [J.chest, J.neck], neck: [J.neck, J.head], head: [J.head, HC],
    tail1: [J.tail1, J.tail2], tail2: [J.tail2, J.tail3], tail3: [J.tail3, [0, J.tail3[1] + .1, J.tail3[2] - .25]],
  };
  for (const k of ['L', 'R']) {
    const s = k === 'L' ? 1 : -1;
    for (const n of ['', '2']) { seg[`ua${n}${k}`] = [J[`ua${n}${k}`], J[`fa${n}${k}`]]; seg[`fa${n}${k}`] = [J[`fa${n}${k}`], J[`ha${n}${k}`]]; const h = J[`ha${n}${k}`]; seg[`ha${n}${k}`] = [h, [h[0] + s * ARM_DIR[0] * .16, h[1] + ARM_DIR[1] * .16, 0]]; }
    seg['ul' + k] = [J['ul' + k], J['ll' + k]]; seg['ll' + k] = [J['ll' + k], J['ft' + k]]; seg['ft' + k] = [J['ft' + k], [s * lx, .05, .14]];
    seg['ear' + k] = [J['ear' + k], J['ear' + k]]; seg['brow' + k] = [J['brow' + k], J['brow' + k]]; seg['wing' + k] = [J['wing' + k], J['wing' + k]];
  }
  const push = (part, m, bones, uv, k = 24) => {
    const o = out.P.length / 3, n = m.P.length / 3;
    for (let i = 0; i < n; i++) {
      const x = m.P[i * 3], y = m.P[i * 3 + 1], z = m.P[i * 3 + 2];
      out.P.push(x, y, z); out.N.push(m.N[i * 3], m.N[i * 3 + 1], m.N[i * 3 + 2]); out.A.push(part); uv ? out.U.push(uv[i * 2], uv[i * 2 + 1]) : out.U.push(0, 0);
      if (bones.length === 1) { out.W.push(1, 0, 0, 0); out.S.push(B[bones[0]], 0, 0, 0); continue; }
      const ds = bones.map(b => { const [a, c] = seg[b], dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2], l = dx * dx + dy * dy + dz * dz || 1e-6; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / l)); return [Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t), B[b]]; }).sort((p, q) => p[0] - q[0]).slice(0, 4);
      const d0 = ds[0][0]; let sum = 0; const ws = ds.map(d => { const e = Math.exp(-k * (d[0] - d0)); sum += e; return e; });
      for (let q = 0; q < 4; q++) { out.W.push((ws[q] ?? 0) / sum); out.S.push(ds[q]?.[1] ?? 0); }
    }
    for (const i of m.I) out.I.push(o + i);
  };
  const add = (part, f, b, cell, bones, k) => {
    let m;
    if (opt.crowd) m = mesh(f, b, Math.max(cell * 3.6, .085));
    else if (style === 'voxel') m = voxel(f, b, .072);
    else if (style === 'facet' || style === 'paper') m = facet(f, b, Math.max(cell * (style === 'paper' ? 3 : 3.2), .06));
    else m = mesh(f, b, cell * Q);
    push(part, m, bones, null, k);
  };
  const bb = (x, y, z, rx, ry = rx, rz = rx) => [x - rx, y - ry, z - rz, x + rx, y + ry, z + rz];
  const geo = (part, g, bones, uv = false) => { const ng = g.index ? g : g; push(part, { P: [...ng.attributes.position.array], N: [...ng.attributes.normal.array], I: ng.index ? [...ng.index.array] : [...Array(ng.attributes.position.count).keys()] }, bones, uv ? [...ng.attributes.uv.array] : null); };
  const belly = dna.belly ?? 0, pads = dna.pads ?? 1, base = dna.base ?? 'legs', civ = opt.civ, sleeve = arm * (civ ? .95 : .74), bulk = dna.bulk ?? 1;
  const [ax, ay] = ARM_DIR;

  // ---------- jersey ----------
  const four = dna.arms === 4;
  let tf = uni(.11,
    ell(0, chest + tor * .1, -.005, .232 * w, tor * .4, .168 * bulk),
    ell(0, hips + tor * .22, .015 + belly * .05, .196 * w + belly * .075, tor * .42, .148 + belly * .1),
    ...(pads ? [ell(sx * .86, sy + .03, 0, .135 * pads, .085 * pads, .125 * pads), ell(-sx * .86, sy + .03, 0, .135 * pads, .085 * pads, .125 * pads)] : []),
  );
  const sl = (s, y0) => both(.018, cone(s * sx * .92, sy + y0, 0, s * (sx + ax * sleeve * 1.4), sy + y0 + ay * sleeve * 1.4, 0, .098 * bulk, .1 * bulk), (x, y) => ((s * x - sx) * ax + (y - sy - y0) * ay) - sleeve);
  tf = uni(.06, tf, sl(1, 0), sl(-1, 0), ...(four ? [sl(1, -.15), sl(-1, -.15)] : []));
  const hem = base === 'legs' || base === 'bird' ? hipY + .055 : hipY + .02;
  add(PART.jersey, both(.025, tf, above(hem)), [-sx - .3, hem - .02, -.34, sx + .3, neck + .1, .36], .03, ['hips', 'spine', 'chest', 'uaL', 'uaR', ...(four ? ['ua2L', 'ua2R'] : [])], 20);
  add(PART.trim, torus(0, neck - .012, 0, .105, .032), bb(0, neck, 0, .17, .05, .17), .02, ['chest', 'neck']);
  add(PART.skin, cone(0, neck - .08, 0, 0, neck + .12, .01, .09, .1), bb(0, neck + .02, 0, .13, .2, .13), .03, ['chest', 'neck', 'head']);

  // ---------- lower body ----------
  if (base === 'legs' || base === 'bird') {
    const bird = base === 'bird', pk = bird ? knee + .06 : knee - .03, thick = (dna.legR ?? 1) * bulk;
    const pf = uni(.05, ell(0, hipY + .035, -.01, .185 * w + belly * .055, .125, .15 + belly * .06), ell(.07 * w, hipY + .01, -.055, .11, .11, .11), ell(-.07 * w, hipY + .01, -.055, .11, .11, .11),
      cone(lx, hipY - .02, 0, lx, knee - .05, .005, .108 * thick, .084 * thick), cone(-lx, hipY - .02, 0, -lx, knee - .05, .005, .108 * thick, .084 * thick));
    add(PART.pants, both(.018, pf, above(civ && !bird ? .13 : pk)), [-.36 * w, .1, -.3, .36 * w, hipY + .2, .32], .029, ['hips', 'ulL', 'llL', 'ulR', 'llR'], 26);
    add(PART.accent, both(.01, ell(0, hipY + .062, -.005, .196 * w + belly * .066, .15, .163 + belly * .075), (x, y) => Math.abs(y - hipY - .06) - .02), bb(0, hipY + .06, 0, .34 * w, .05, .32), .024, ['hips', 'spine']);
    for (const k of ['L', 'R']) {
      const s = k === 'L' ? 1 : -1, x = s * lx;
      if (bird) {
        add(PART.horn, uni(.02, cone(x, knee + .08, 0, x, .07, 0, .036, .03)), [x - .08, .02, -.08, x + .08, knee + .12, .08], .02, ['ul' + k, 'll' + k, 'ft' + k]);
        add(PART.horn, both(.01, uni(.025, cone(x, .05, 0, x, .035, .2, .042, .032), cone(x, .05, 0, x + .1, .035, .16, .04, .03), cone(x, .05, 0, x - .1, .035, .16, .04, .03), cone(x, .05, 0, x, .035, -.1, .036, .026)), above(0)), [x - .17, -.01, -.16, x + .17, .13, .26], .018, ['ft' + k]);
        continue;
      }
      if (!civ) add(PART.sock, uni(.04, cone(x, knee + .02, 0, x, .08, 0, .073 * thick, .058 * thick), ell(x, knee - .06, -.022, .066 * thick, .09, .068 * thick)), [x - .12, .05, -.12, x + .12, knee + .1, .12], .024, ['ul' + k, 'll' + k, 'ft' + k], 30);
      const fs = dna.foot ?? 1;
      add(PART.shoe, both(.02, uni(.05, ell(x + s * .008, .07, .085 * fs, .094 * fs, .078, .15 * fs), ell(x, .1, -.02, .08, .095, .095), cone(x, .12, 0, x, .165, -.005, .074 * thick, .07 * thick)), above(.004)), [x - .13, -.01, -.14, x + .13, .26, .27 * fs + .02], .02, ['ft' + k, 'll' + k], 40);
    }
  } else if (base === 'blob') {
    const wav = (x, y, z) => { const a = Math.atan2(z, x), r = Math.hypot(x, z), t = Math.max(0, (hipY + .06 - y) / (hipY + .06)); return (r - (.19 * w + belly * .06 + t * t * .11 + Math.sin(a * 7) * .022 * t)) * .8; };
    add(PART.pants, both(.03, both(.03, wav, below(hipY + .1)), (x, y, z) => .02 + .035 * (1 + Math.sin(Math.atan2(z, x) * 7 + 1)) - y), [-.42 * w, 0, -.42, .42 * w, hipY + .14, .42], .03, ['hips', 'ulL', 'ulR'], 12);
  } else if (base === 'tail') { // ghost-ish tapered wisp
    const tf2 = uni(.09, ell(0, hipY + .02, 0, .185 * w, .16, .15), cone(0, hipY - .05, -.01, 0, .26, -.09, .15, .07), cone(0, .26, -.09, .04, .16, -.26, .07, .015));
    add(PART.pants, tf2, [-.3, .08, -.36, .3, hipY + .2, .25], .028, ['hips', 'tail1']);
  } else if (base === 'wheel') {
    add(PART.pants, uni(.05, ell(0, hipY + .02, 0, .18 * w, .13, .15), cone(0, hipY, 0, 0, .3, 0, .1, .07)), [-.28, .2, -.22, .28, hipY + .2, .22], .028, ['hips']);
    add(PART.dark, uni(.01, torus(0, .19, 0, .13, .062, 'x')), [-.09, -.01, -.22, .09, .4, .22], .022, ['ftL']);
    add(PART.gold, both(.01, sphere(0, .19, 0, .11), (x) => Math.abs(x) - .045), bb(0, .19, 0, .07, .13, .13), .02, ['ftL']);
  }

  // ---------- arms & hands ----------
  const armR = (dna.armR ?? 1) * bulk, hs = dna.hand ?? 1;
  for (const n of four ? ['', '2'] : ['']) for (const k of ['L', 'R']) {
    const s = k === 'L' ? 1 : -1, a = J[`ua${n}${k}`], e = J[`fa${n}${k}`], h = J[`ha${n}${k}`], bn = [`ua${n}${k}`, `fa${n}${k}`, `ha${n}${k}`];
    add(civ ? PART.skin : PART.skin, uni(.03, cone(...a, ...e, .066 * armR, .054 * armR), cone(...e, ...h, .056 * armR, .044 * armR)), [Math.min(a[0], h[0]) - .09, h[1] - .08, -.09, Math.max(a[0], h[0]) + .09, a[1] + .08, .09], .022, bn.slice(0, 2).concat(bn[2]), 30);
    // mitt: palm, three fingers curled forward, thumb
    const pt = (u, v, z) => [h[0] + s * (ax * u - ay * v), h[1] + ay * u + ax * v, z];
    const claw = dna.hands === 'claw', cl = [];
    const fing = [-1, 0, 1].map(i => { const b0 = pt(.09 * hs, 0, i * .042 * hs), b1 = pt(.155 * hs, -.02 * hs, i * .05 * hs), b2 = pt(.19 * hs, -.055 * hs, i * .05 * hs); cl.push(b2); return uni(.01, cone(...b0, ...b1, .031 * hs, .029 * hs), cone(...b1, ...b2, .029 * hs, .025 * hs)); });
    const c0 = pt(.055 * hs, 0, 0), th0 = pt(.04 * hs, -.01, .05 * hs), th1 = pt(.1 * hs, -.05 * hs, .098 * hs);
    const hand = uni(.022, ell(c0[0], c0[1], 0, .06 * hs, .068 * hs, .073 * hs), ...fing, cone(...th0, ...th1, .032 * hs, .026 * hs));
    add(civ ? PART.skin : PART.glove, hand, bb(c0[0] + s * .04, c0[1] - .05, .01, .19 * hs, .2 * hs, .15 * hs), .0155, [bn[2]]);
    if (claw) for (const c of cl) add(PART.horn, cone(...c, c[0], c[1] - .06, c[2], .022, .004), bb(c[0], c[1] - .04, c[2], .04, .06, .04), .014, [bn[2]]);
    if (!civ) { const w0 = pt(-.012, 0, 0), w1 = pt(.012, 0, 0); add(PART.trim, cone(...w0, ...w1, .054 * armR, .056 * armR), bb(h[0], h[1], 0, .08), .018, [bn[1], bn[2]]); }
  }

  // ---------- head ----------
  const H = (part, f, b, cell, bones = ['head'], k) => add(part, (x, y, z) => f((x - HC[0]) / hr, (y - HC[1]) / hr, (z - HC[2]) / hr) * hr, [HC[0] + b[0] * hr, HC[1] + b[1] * hr, HC[2] + b[2] * hr, HC[0] + b[3] * hr, HC[1] + b[4] * hr, HC[2] + b[5] * hr], cell, bones, k);
  const shapes = {
    round: () => ell(0, 0, 0, 1, .98, .94),
    kid: () => uni(.35, ell(0, .08, -.03, .98, .92, .93), ell(.36, -.36, .22, .5, .44, .52), ell(-.36, -.36, .22, .5, .44, .52), ell(0, -.55, .3, .42, .32, .42)),
    wide: () => uni(.3, ell(0, .05, 0, 1.16, .8, .92), ell(0, -.3, .15, .95, .55, .8)),
    tall: () => uni(.3, ell(0, .35, 0, .8, .95, .8), ell(0, -.35, .08, .76, .62, .74)),
    pear: () => uni(.35, ell(0, .3, 0, .68, .72, .7), ell(0, -.25, .06, 1, .72, .88)),
    box: () => box(0, 0, 0, .9, .82, .8, .2),
    boxy: () => box(0, 0, 0, .88, .85, .82, .06),
    bulb: () => uni(.35, ell(0, .28, -.05, 1.12, .92, 1.02), ell(0, -.5, .18, .46, .46, .5)),
    frog: () => uni(.22, ell(0, -.12, 0, 1.15, .72, .95), sphere(.55, .55, .25, .4), sphere(-.55, .55, .25, .4)),
    stem: () => uni(.3, ell(0, -.2, 0, .74, .8, .72), ell(0, .3, 0, .62, .5, .62)),
    dino: () => uni(.3, ell(0, .25, -.15, .8, .72, .85), ell(0, .02, .45, .68, .5, .75)),
    egg: () => uni(.4, ell(0, .15, 0, .86, 1, .86), ell(0, -.4, 0, .9, .6, .85)),
  };
  const cran = (shapes[dna.headShape] ?? shapes.round)();
  add(PART.skin, (x, y, z) => cran((x - HC[0]) / hr, (y - HC[1]) / hr, (z - HC[2]) / hr) * hr, [-1.35 * hr, HC[1] - 1.15 * hr, HC[2] - 1.2 * hr, 1.35 * hr, HC[1] + 1.4 * hr, HC[2] + 1.35 * hr], .03, ['head']);
  const surfZ = (x, y) => { let z = 1.6; for (let i = 0; i < 60; i++) { const d = cran(x, y, z); if (d < .002) break; z -= Math.max(.004, d * .8); if (z < -1) break; } return z; };

  // snouts
  const sn = dna.snout, sc = dna.snoutSize ?? 1;
  if (sn === 'nose') H(PART.skin, ell(0, -.12, surfZ(0, -.12) + .02, .13 * sc, .12 * sc, .14 * sc), [-.3, -.4, .6, .3, .2, 1.4], .016);
  if (sn === 'muzzle') { H(PART.skin2, uni(.18, ell(.17, -.36, .8, .3 * sc, .25 * sc, .32 * sc), ell(-.17, -.36, .8, .3 * sc, .25 * sc, .32 * sc)), [-.7, -.8, .2, .7, .1, 1.4], .022); H(PART.dark, uni(.08, ell(0, -.17, .8 + .3 * sc, .16 * sc, .11 * sc, .1), sphere(0, -.23, .8 + .3 * sc, .07)), [-.25, -.4, .8, .25, 0, 1.4 * Math.max(1, sc)], .015); }
  if (sn === 'pig') { H(PART.skin2, both(.05, cone(0, -.16, .7, 0, -.14, 1.25, .34 * sc, .32 * sc), (x, y, z) => z - 1.22), [-.5, -.6, .5, .5, .3, 1.35], .02); for (const s of [1, -1]) H(PART.dark, ell(s * .12, -.13, 1.22, .06, .1, .03), [s * .12 - .12, -.3, 1.1, s * .12 + .12, .05, 1.32], .014); }
  if (sn === 'long') { H(PART.skin2, uni(.2, ell(0, -.26, .85, .46, .34, .55 * sc), ell(0, -.22, .75 + .55 * sc, .42, .3, .32)), [-.65, -.75, .2, .65, .25, 1.3 + .6 * sc], .026); for (const s of [1, -1]) H(PART.dark, sphere(s * .16, -.06, .95 + .55 * sc, .055), [s * .16 - .1, -.2, .7, s * .16 + .1, .1, 1.2 + .55 * sc], .013); }
  if (sn === 'beak') H(PART.horn, uni(.06, (x, y, z) => cone(0, -.16, .7, 0, -.28, 1.3 * sc, .34, .04)(x * .9, y * 1.25 + .04, z) * .8, (x, y, z) => cone(0, -.36, .7, 0, -.4, 1.1 * sc, .24, .04)(x, y * 1.3 + .1, z) * .75), [-.5, -.75, .45, .5, .3, 1.55 * sc], .02);
  if (sn === 'hook') H(PART.horn, uni(.08, cone(0, -.08, .75, 0, -.12, 1.15, .24, .19), cone(0, -.12, 1.15, 0, -.5, 1.28, .18, .03)), [-.35, -.65, .4, .35, .25, 1.55], .02);
  if (sn === 'duck') H(PART.horn, uni(.08, ell(0, -.24, 1.05, .46, .1, .42), ell(0, -.38, .98, .38, .08, .34), ell(0, -.2, .85, .3, .2, .2)), [-.6, -.6, .4, .6, .1, 1.6], .02);

  // eyes
  const E = dna.eyes ?? {}, er = E.r ?? .23, ey = E.y ?? .08, ex = E.x ?? .36, eyePos = [];
  const at = E.n === 1 ? [[0, ey]] : E.n === 3 ? [[ex, ey], [-ex, ey], [0, ey + er * 1.8]] : E.n === 4 ? [[ex, ey], [-ex, ey], [ex * .62, ey + er * 1.75], [-ex * .62, ey + er * 1.75]] : [[ex, ey], [-ex, ey]];
  if (E.style !== 'none') for (const [x, y] of at) {
    const r = Math.abs(x) < ex * .8 && E.n > 2 ? er * .72 : er, stalk = E.stalk ?? 0, z = stalk ? .3 : surfZ(x, y) - r * (E.sink ?? .5), yy = y + stalk;
    if (stalk) H(PART.skin, cone(x * .8, .4, .1, x, yy, z - .05, .14, .11), [Math.min(x, 0) - .35, .2, -.2, Math.max(x, 0) + .35, yy + .25, .6], .022);
    const g = new THREE.SphereGeometry(1, opt.crowd ? 6 : 26, opt.crowd ? 5 : 20), p = g.attributes.position, uv = g.attributes.uv, sy2 = E.tall ?? 1.18;
    for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i); uv.setXY(i, a * .5 + .5, b * .5 + .5); p.setXYZ(i, HC[0] + (x + a * r) * hr, HC[1] + (yy + b * r * sy2) * hr, HC[2] + (z + c * r * .9) * hr); }
    g.computeVertexNormals(); geo(PART.eye, g, ['head'], true); eyePos.push([x, yy, z + r]);
    if (E.style === 'goggle') H(PART.gold, torus(x, yy, z + r * .4, r * 1.05, .055, 'z'), [x - r * 1.4, yy - r * 1.4, z, x + r * 1.4, yy + r * 1.4, z + r], .018);
  }
  // brows
  if (dna.brow !== false && !opt.crowd && E.n !== 1 && E.style !== 'none') for (const [k, s] of [['L', 1], ['R', -1]]) { const y = ey + (E.stalk ?? 0) + er * 1.18 + .15, x = s * ex, z = (E.stalk ? .5 : surfZ(x * .95, y)) + .03; H(PART.brow, cone(x - s * er * .8, y + .035, z + .02, x + s * er * .85, y - .015, z - .07, .062, .042), [x - .4, y - .2, z - .35, x + .4, y + .2, z + .25], .015, ['brow' + k]); }
  if (E.n === 1 && dna.brow !== false && !opt.crowd) { const y = ey + er * 1.2 + .16, z = surfZ(0, y) + .02; H(PART.brow, cone(-er * .9, y, z - .08, er * .9, y, z - .08, .07, .07), [-.7, y - .2, z - .4, .7, y + .2, z + .3], .016, ['browL']); }

  // helmet: an offset shell of this creature's own skull with a face opening
  const helm = opt.helmet && dna.helmet !== false;
  if (helm) {
    const o = dna.helmOpen ?? 1, oy = dna.helmY ?? -.16, top = .115, inner = .03;
    const face = uni(.12, ell(0, oy, 1, .8 * o, .56 * o, .92), ell(0, oy - .5, .95, .6 * o, .5, .75));
    let f = (x, y, z) => { const c = cran(x, y, z); return smax(c - top, -(c - inner), .03); };
    f = cut(.05, f, face, (x, y, z) => y + .78 - (z > .3 ? .1 : 0)); // open neck
    H(PART.helmet, f, [-1.42, -1, -1.25, 1.42, 1.5, 1.3], .024);
    for (const s of [1, -1]) H(PART.trim, rot(both(.02, cone(s * 1.0, -.12, .02, s * 1.2, -.12, .02, .17, .16), (x) => Math.abs(x) - 1.17), 0, 0, 0, 0, 0, 0), [s > 0 ? .85 : -1.4, -.4, -.3, s > 0 ? 1.4 : -.85, .15, .35], .02);
    if (opt.mask !== 'none') {
      const reach = Math.max(1.24, dna.maskZ ?? 0, (sn === 'long' ? 1.35 + .6 * sc : sn === 'beak' ? 1.5 * sc : sn === 'pig' ? 1.4 : sn === 'muzzle' ? 1.36 : sn === 'duck' ? 1.6 : sn === 'hook' ? 1.45 : 0)), W0 = (dna.maskW ?? 1) * .98;
      const bar = (y, r0, wd = 1) => { const pts = []; for (let i = -6; i <= 6; i++) { const a = i / 6 * 1.12; pts.push(new THREE.Vector3(HC[0] + Math.sin(a) * W0 * 1.1 * hr * wd, HC[1] + (y - Math.abs(i / 6) ** 3 * -.1) * hr, HC[2] + (Math.cos(a) * (r0 - .15) + .15) * hr)); } geo(PART.mask, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), opt.crowd ? 6 : 26, .021, opt.crowd ? 4 : 8), ['head']); return pts; };
      const y0 = oy - .2, ms = opt.mask ?? 'std';
      const bars = ms === 'bar' ? [y0 - .28] : ms === 'cage' ? [y0 + .02, y0 - .2, y0 - .42, y0 - .64] : [y0 - .1, y0 - .38, y0 - .64];
      const lines = bars.map((y, i) => bar(y, reach - i * .03, 1));
      if (lines.length > 1) for (const q of ms === 'cage' ? [4, 6, 8] : [4.6, 7.4]) { const vv = lines.map(l => l[Math.floor(q)].clone().lerp(l[Math.ceil(q)], q % 1)); geo(PART.mask, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vv), 10, .019, 7), ['head']); }
    }
  }

  // hair (only when it is not under a helmet)
  const hair = dna.hair;
  if (hair && (!helm || hair.pony || hair.long)) {
    const cap = both(.06, (x, y, z) => cran(x, y, z) - .1, (x, y, z) => -(y * .8 - z * .75 + .02 + (hair.low ?? 0))), Hh = (f, b) => H(PART.hair, f, b, .026);
    if (!helm) {
      if (hair.t === 'buzz') Hh(both(.03, (x, y, z) => cran(x, y, z) - .045, (x, y, z) => -(y * .8 - z * .75 - .02)), [-1.2, -.6, -1.2, 1.2, 1.2, 1]);
      if (hair.t === 'short') Hh(uni(.16, cap, ell(.2, .78, .62, .5, .24, .34), ell(-.35, .8, .5, .42, .22, .34)), [-1.25, -.8, -1.3, 1.25, 1.35, 1.2]);
      if (hair.t === 'spiky') Hh(uni(.12, cap, ...[-.75, -.4, 0, .4, .75].map((x, i) => cone(x * .8, .7, .35 - Math.abs(x) * .3, x * 1.05, 1.32 - Math.abs(x) * .28, .5 - Math.abs(x) * .5, .28, .03)), ...[-.5, 0, .5].map(x => cone(x, .75, -.3, x * 1.2, 1.3, -.7, .3, .03)), cone(.9, .3, -.3, 1.25, .5, -.6, .25, .03), cone(-.9, .3, -.3, -1.25, .5, -.6, .25, .03)), [-1.4, -.8, -1.4, 1.4, 1.5, 1.2]);
      if (hair.t === 'afro') Hh(cut(.12, uni(.15, ell(0, .42, -.18, 1.28, 1.08, 1.12), ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => sphere(Math.cos(i * .8) * 1.05, .45 + Math.sin(i * .8) * .82, -.1, .34))), ell(0, -.2, 1.05, .92, .95, .92)), [-1.6, -.9, -1.5, 1.6, 1.8, 1.2]);
      if (hair.t === 'curly') Hh(uni(.09, cap, ...[...Array(22)].map((_, i) => { const a = i * 2.4, u = i / 22, y = 1 - u * .95, r = Math.sqrt(1 - Math.min(.98, y * y)) * 1.0; let sy = .1 + y * .92, sz = Math.sin(a) * r * .9 - .16; if (sz > .1 && sy < .72) sy = .78; return sphere(Math.cos(a) * r, sy, Math.min(sz, .62), .25); })), [-1.4, -.8, -1.45, 1.4, 1.5, 1.2]);
      if (hair.t === 'bob') Hh(cut(.08, uni(.16, (x, y, z) => cran(x, y, z) - .13, ell(.8, -.35, -.15, .32, .6, .55), ell(-.8, -.35, -.15, .32, .6, .55), ell(0, -.35, -.7, .8, .6, .35)), ell(0, -.3, 1.05, .78, .75, .9), (x, y) => y + 1.0), [-1.35, -1.15, -1.3, 1.35, 1.3, 1.2]);
      if (hair.t === 'part') Hh(uni(.14, cap, ell(-.3, .74, .6, .75, .26, .36), ell(.62, .62, .5, .36, .3, .3)), [-1.3, -.8, -1.3, 1.3, 1.35, 1.2]);
      if (hair.t === 'mohawk') Hh(uni(.1, ...[-.8, -.4, 0, .4, .75].map(z => cone(0, .6 - Math.abs(z) * .2, z, 0, 1.36 - z * z * .5, z - .12, .3, .19))), [-.4, .2, -1.3, .4, 1.8, 1.2]);
      if (hair.t === 'bowl') Hh(cut(.06, (x, y, z) => cran(x, y, z) - .12, (x, y, z) => y - (z > 0 ? .3 : -.25 + z * .0)), [-1.3, -.5, -1.3, 1.3, 1.3, 1.25]);
    }
    if (hair.pony) Hh(uni(.1, cone(0, .3, -.9, 0, .1, -1.35, .2, .27), cone(0, .1, -1.35, .06, -.6, -1.5, .27, .08)), [-.4, -.8, -1.9, .5, .6, -.6]);
    if (hair.buns) for (const s of [1, -1]) if (!helm) Hh(sphere(s * .72, .85, -.2, .34), [s * .72 - .5, .4, -.7, s * .72 + .5, 1.3, .3]);
    if (hair.pigtails) for (const s of [1, -1]) Hh(uni(.08, cone(s * .95, -.1, -.3, s * 1.3, -.45, -.35, .15, .2), cone(s * 1.3, -.45, -.35, s * 1.3, -1, -.3, .2, .06)), [s > 0 ? .6 : -1.7, -1.2, -.8, s > 0 ? 1.7 : -.6, .2, .1]);
  }
  if (!opt.helmet && opt.cap) { H(PART.helmet, both(.04, (x, y, z) => cran(x, y, z) - .16, (x, y, z) => -(y - .3 - z * .12)), [-1.35, 0, -1.3, 1.35, 1.35, 1.3], .026); H(PART.helmet, both(.03, ell(0, .36, .82, .78, .5, .85), (x, y, z) => Math.abs(y - .4 + (z - .8) * .1 + x * x * .14) - .05), [-1, 0, .3, 1, .7, 1.8], .024); H(PART.trim, sphere(0, 1.14, 0, .09), [-.2, .95, -.2, .2, 1.35, .2], .018); }

  // extras -----------------------------------------------------------------
  const pair = (part, f, b, cell, bones) => { H(part, f(1), b[0] < 0 && 0 ? b : [b[0], b[1], b[2], b[3], b[4], b[5]], cell, [bones[0]]); H(part, f(-1), [-b[3], b[1], b[2], -b[0], b[4], b[5]], cell, [bones[1]]); };
  const EB = ['earL', 'earR'];
  const X = {
    catEars: () => { pair(PART.skin, s => (x, y, z) => cone(s * .55, .6, 0, s * .82, 1.42, -.02, .32, .03)(x, y, z * 1.7) * .7, [.1, .4, -.35, 1.2, 1.6, .35], .022, EB); pair(PART.skin2, s => (x, y, z) => cone(s * .56, .7, .08, s * .78, 1.28, .06, .2, .02)(x, y, z * 1.6) * .7, [.2, .5, -.1, 1.1, 1.45, .3], .02, EB); },
    mouseEars: () => { pair(PART.skin, s => ell(s * .92, .88, -.1, .56, .56, .13), [.3, .25, -.35, 1.6, 1.55, .15], .024, EB); pair(PART.skin2, s => ell(s * .93, .88, -.01, .4, .4, .09), [.45, .4, -.15, 1.45, 1.4, .15], .022, EB); },
    bearEars: () => { pair(PART.skin, s => ell(s * .72, .84, -.05, .32, .32, .17), [.3, .4, -.35, 1.15, 1.25, .25], .022, EB); pair(PART.skin2, s => ell(s * .72, .84, .06, .2, .2, .1), [.45, .55, -.1, 1, 1.15, .25], .02, EB); },
    longEars: () => pair(PART.skin, s => rot(ell(s * .5, 1.35, -.1, .2, .62, .11), s * .5, .8, 0, 0, 0, -s * .3), [.1, .6, -.35, 1.2, 2.1, .2], .024, EB),
    floppyEars: () => pair(PART.skin2, s => uni(.1, cone(s * .8, .45, -.05, s * 1.15, .2, -.05, .2, .22), cone(s * 1.15, .2, -.05, s * 1.2, -.45, 0, .22, .16)), [.5, -.75, -.4, 1.5, .75, .35], .024, EB),
    batEars: () => { pair(PART.skin, s => (x, y, z) => uni(.1, cone(s * .6, .55, 0, s * 1.1, 1.65, -.05, .42, .03))(x, y, z * 1.7) * .7, [.1, .3, -.4, 1.5, 1.85, .4], .026, EB); pair(PART.skin2, s => (x, y, z) => cone(s * .64, .65, .1, s * 1.03, 1.48, .06, .28, .02)(x, y, z * 1.6) * .7, [.2, .4, -.1, 1.4, 1.7, .35], .022, EB); },
    antennae: () => { pair(PART.skin, s => uni(.02, cone(s * .3, .7, 0, s * .5, 1.35, .05, .06, .045), cone(s * .5, 1.35, .05, s * .72, 1.6, .15, .045, .045)), [.1, .5, -.2, 1, 1.8, .4], .018, EB); pair(PART.glow, s => sphere(s * .74, 1.64, .16, .14), [.5, 1.4, -.05, 1, 1.9, .4], .018, EB); },
    antenna1: () => { H(PART.mask, cone(0, .8, 0, 0, 1.5, 0, .05, .035), [-.15, .7, -.15, .15, 1.6, .15], .016, ['earL']); H(PART.glow, sphere(0, 1.56, 0, .13), [-.2, 1.35, -.2, .2, 1.8, .2], .018, ['earL']); },
    dishAnt: () => { H(PART.mask, cone(.5, .7, 0, .62, 1.2, 0, .05, .04), [.3, .6, -.2, .8, 1.3, .2], .016, ['earL']); H(PART.gold, cut(.02, sphere(.66, 1.35, .05, .26), sphere(.72, 1.42, .2, .27)), [.3, 1, -.3, 1.05, 1.75, .4], .02, ['earL']); },
    bullHorns: () => pair(PART.horn, s => uni(.06, cone(s * .8, .5, 0, s * 1.3, .65, .05, .2, .15), cone(s * 1.3, .65, .05, s * 1.5, 1.2, .15, .15, .02)), [.5, .2, -.3, 1.75, 1.4, .4], .022, ['head', 'head']),
    ramHorns: () => pair(PART.horn, s => uni(.05, cone(s * .7, .6, -.05, s * 1.1, .72, -.35, .22, .2), cone(s * 1.1, .72, -.35, s * 1.32, .2, -.45, .2, .17), cone(s * 1.32, .2, -.45, s * 1.36, -.12, -.05, .17, .11), cone(s * 1.36, -.12, -.05, s * 1.45, .12, .25, .11, .03)), [.4, -.4, -.75, 1.7, 1.05, .45], .024, ['head', 'head']),
    devilHorns: () => pair(PART.horn, s => uni(.04, cone(s * .45, .75, .2, s * .62, 1.12, .25, .15, .1), cone(s * .62, 1.12, .25, s * .5, 1.42, .3, .1, .02)), [.2, .6, -.05, .85, 1.55, .55], .018, ['head', 'head']),
    unihorn: () => H(PART.gold, cone(0, .8, .4, 0, 1.65, .75, .17, .02), [-.3, .6, .1, .3, 1.8, 1], .02),
    spikes: () => H(PART.accent, uni(.04, ...[.55, .2, -.15, -.5, -.82].map((z, i) => cone(0, .95 - z * z * .45, z, 0, 1.4 - z * z * .8, z - .18, .16, .02))), [-.3, .2, -1.35, .3, 1.55, .85], .022),
    backSpikes: () => { for (let i = 0; i < 4; i++) { const y = neck - .05 - i * .13; add(PART.accent, cone(0, y, -.13, 0, y + .06, -.3, .055, .006), [-.09, y - .1, -.36, .09, y + .14, -.06], .02, ['chest', 'spine', 'hips']); } },
    finTop: () => H(PART.accent, (x, y, z) => uni(.1, cone(0, .85, .2, 0, 1.5, -.45, .3, .06))(x * 2.6, y, z) * .45, [-.3, .5, -1, .3, 1.75, .8], .022),
    finSide: () => pair(PART.accent, s => (x, y, z) => uni(.06, cone(s * .9, 0, -.05, s * 1.45, .3, -.3, .2, .05), cone(s * .9, -.1, -.05, s * 1.5, -.05, -.3, .18, .05), cone(s * .9, -.2, -.05, s * 1.4, -.4, -.3, .16, .04))(x, y, z), [.7, -.65, -.6, 1.75, .6, .25], .022, EB),
    tentBeard: () => { for (const [x, l, i] of [[-.42, .5, 0], [-.15, .65, 1], [.15, .65, 2], [.42, .5, 3]]) H(PART.skin, uni(.05, cone(x, -.45, .75, x * 1.25, -.45 - l * .6, .95, .16, .12), cone(x * 1.25, -.45 - l * .6, .95, x * 1.5, -.5 - l, 1.18, .12, .04)), [x * 1.5 - .3, -1.4, .4, x * 1.5 + .3, -.2, 1.4], .022, [i < 2 ? 'earR' : 'earL']); },
    mushCap: () => { H(PART.accent, both(.12, ell(0, .42, 0, 1.55, 1.0, 1.5), (x, y) => .3 - y), [-1.7, .1, -1.65, 1.7, 1.6, 1.65], .032); H(PART.trim, both(.05, ell(0, .36, 0, 1.42, .14, 1.36), below(.4)), [-1.6, .1, -1.5, 1.6, .5, 1.5], .03); for (const [a, e, r] of [[.5, .9, .24], [1.9, .75, .2], [3.2, .95, .26], [4.4, .7, .2], [5.6, .85, .22], [0, 1.5, .26]]) { const x = Math.cos(a) * Math.cos(e) * 1.5, z = Math.sin(a) * Math.cos(e) * 1.45, y = .42 + Math.sin(e) * .97; H(PART.trim, ell(x, y, z, r, r * .7, r), [x - .35, y - .35, z - .35, x + .35, y + .35, z + .35], .024); } },
    leaf: () => { pair(PART.accent, s => rot(ell(s * .35, 1.25, 0, .16, .45, .07), 0, .85, 0, 0, 0, -s * .7), [-.2, .7, -.25, 1.2, 1.7, .25], .02, EB); },
    petals: () => { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, x = Math.cos(a), y = Math.sin(a); H(PART.accent, rot(ell(0, 1.18, 0, .33, .46, .1), 0, 0, 0, 0, 0, a), [-x * 0 - Math.sin(a) * 1.18 - .55, Math.cos(a) * 1.18 - .55, -.22, -Math.sin(a) * 1.18 + .55, Math.cos(a) * 1.18 + .55, .22], .026); } },
    crystals: () => { for (const [x, z, l, t] of [[0, -.1, .75, 0], [.42, 0, .55, .4], [-.42, 0, .55, -.4], [.2, -.5, .5, .2], [-.25, -.5, .45, -.25]]) H(PART.glow, cone(x, .7, z, x + t * .8, .85 + l, z - .1, .2, .02), [x - .7, .4, z - .5, x + .7, 1.8, z + .4], .022); },
    bigAfro: () => H(PART.hair, cut(.1, uni(.12, ell(0, .55, -.15, 1.45, 1.25, 1.2), ...[...Array(12)].map((_, i) => sphere(Math.cos(i * .53 - .3) * 1.25, .6 + Math.sin(i * .53 - .3) * 1.05, -.1, .3))), ell(0, -.3, 1, .95, 1, .95)), [-1.8, -.7, -1.55, 1.8, 2.05, 1.3], .034),
    trunkUp: () => H(PART.skin, uni(.08, cone(0, -.15, .8, 0, -.35, 1.35, .24, .2), cone(0, -.35, 1.35, 0, -.05, 1.7, .2, .16)), [-.4, -.7, .4, .4, .3, 2], .024),
    tusks: () => pair(PART.horn, s => uni(.04, cone(s * .3, -.42, .85, s * .42, -.4, 1.15, .1, .08), cone(s * .42, -.4, 1.15, s * .46, -.08, 1.28, .08, .02)), [.1, -.65, .6, .7, .1, 1.5], .016, ['head', 'head']),
    fangs: () => pair(PART.trim, s => cone(s * .2, -.5, surfZ(.2, -.5) + .02, s * .2, -.72, surfZ(.2, -.5) + .05, .055, .008), [.05, -.8, .4, .4, -.35, 1.4], .012, ['head', 'head']),
    whiskers: () => { for (const s of [1, -1]) for (const q of [-1, 0, 1]) H(PART.trim, cone(s * .4, -.3 + q * .08, .92, s * 1.15, -.24 + q * .2, .9, .02, .01), [s > 0 ? .2 : -1.3, -.6, .7, s > 0 ? 1.3 : -.2, .1, 1.1], .011); },
    cheeks: () => pair(PART.skin2, s => ell(s * .62, -.32, surfZ(.62, -.32) - .06, .18, .14, .1), [.35, -.6, .2, .95, -.05, 1.1], .02, ['head', 'head']),
    topBolt: () => H(PART.gold, uni(.02, cone(0, .8, 0, 0, 1.02, 0, .14, .12), both(.01, cone(0, 1.02, 0, 0, 1.12, 0, .26, .26), (x, y) => Math.abs(y - 1.07) - .08)), [-.35, .7, -.35, .35, 1.3, .35], .018),
    earBolts: () => pair(PART.gold, s => both(.02, cone(s * .8, 0, 0, s * 1.12, 0, 0, .2, .2), (x) => Math.abs(x) - 1.08), [.6, -.35, -.35, 1.35, .35, .35], .02, ['head', 'head']),
    windKey: () => { add(PART.gold, uni(.015, cone(0, chest, -.12, 0, chest, -.34, .03, .03), torus(.1, chest, -.38, .085, .03, 'z'), torus(-.1, chest, -.38, .085, .03, 'z')), [-.25, chest - .15, -.46, .25, chest + .15, -.08], .018, ['wingL']); },
    hump: () => add(PART.jersey, ell(0, chest + .06, -.17, .15, .16, .12), [-.2, chest - .15, -.34, .2, chest + .28, 0], .028, ['chest']),
    shell: () => add(PART.accent, uni(.04, ell(0, chest - .06, -.16, .24 * w, .27, .14)), [-.34 * w, chest - .4, -.36, .34 * w, chest + .28, .02], .028, ['chest', 'spine']),
    wings: () => { for (const [k, s] of [['L', 1], ['R', -1]]) for (const [y, l, t] of [[.12, .5, .3], [-.06, .36, -.25]]) add(dna.wingPart ?? PART.glow, rot(ell(s * (.12 + l / 2), chest + y, -.17, l / 2 + .04, .14, .014), s * .1, chest + y, -.17, 0, s * .35, s * t), [s > 0 ? .05 : -.75, chest - .5, -.5, s > 0 ? .75 : -.05, chest + .6, 0], .02, ['wing' + k]); },
    batWings: () => { for (const [k, s] of [['L', 1], ['R', -1]]) add(PART.skin2, (x, y, z) => { const u = s * x; const d = uni(.05, ell(s * .32, chest + .14, -.18, .3, .16, .02), ell(s * .22, chest - .06, -.18, .16, .14, .02))(x, y, z + u * .25); return d; }, [s > 0 ? 0 : -.7, chest - .3, -.45, s > 0 ? .7 : 0, chest + .4, 0], .02, ['wing' + k]); },
    featherWings: () => { for (const [k, s] of [['L', 1], ['R', -1]]) add(PART.skin2, uni(.03, ...[0, 1, 2].map(i => rot(ell(s * .28, chest + .1 - i * .1, -.17, .24 - i * .035, .062, .03), s * .08, chest + .1, -.17, 0, s * .3, s * (.35 - i * .28)))), [s > 0 ? .02 : -.62, chest - .4, -.42, s > 0 ? .62 : -.02, chest + .42, -.02], .02, ['wing' + k]); },
    tailLong: () => add(PART.skin, uni(.06, cone(...J.tail1, ...J.tail2, .09, .07), cone(...J.tail2, ...J.tail3, .07, .05), cone(...J.tail3, 0, J.tail3[1] + .16, J.tail3[2] - .14, .05, .03)), [-.14, hips - .12, -.78, .14, hips + .34, -.02], .024, ['hips', 'tail1', 'tail2', 'tail3']),
    tailBig: () => add(PART.skin, uni(.06, cone(0, hips - .02, -.08, 0, hips - .06, -.36, .15, .11), cone(0, hips - .06, -.36, 0, hips + .02, -.62, .11, .06), cone(0, hips + .02, -.62, 0, hips + .1, -.82, .06, .015)), [-.2, hips - .24, -.9, .2, hips + .2, .02], .026, ['hips', 'tail1', 'tail2', 'tail3']),
    tailFluff: () => add(PART.skin2, uni(.07, cone(0, hips, -.12, 0, hips + .06, -.34, .07, .13), cone(0, hips + .06, -.34, 0, hips + .26, -.48, .13, .04)), [-.18, hips - .14, -.62, .18, hips + .34, -.04], .024, ['tail1', 'tail2']),
    tailBob: () => add(PART.skin2, sphere(0, hips - .01, -.17, .075), bb(0, hips - .01, -.17, .1), .022, ['tail1']),
    tailBirds: () => add(PART.accent, uni(.02, ...[-1, 0, 1].map(i => rot(ell(0, hips + .1, -.32, .06, .03, .2), 0, hips + .05, -.14, .45, i * .45, 0))), [-.3, hips - .06, -.56, .3, hips + .4, -.05], .022, ['tail1']),
    peacock: () => { for (let i = -4; i <= 4; i++) { const a = i * .3, x = Math.sin(a), y = Math.cos(a), cy = hips + .1; add(PART.accent, rot(ell(0, cy + .5, -.24, .075, .36, .025), 0, cy, -.24, 0, 0, -a), [x * .5 - .4, cy - .05, -.32, x * .5 + .4, cy + .95, -.16], .028, ['tail1']); add(PART.gold, sphere(x * .72, cy + y * .72, -.215, .058), bb(x * .72, cy + y * .72, -.215, .08), .022, ['tail1']); } },
    stinger: () => add(PART.dark, uni(.05, ell(0, hips + .0, -.24, .13, .13, .18), cone(0, hips - .02, -.36, 0, hips - .06, -.56, .07, .004)), [-.18, hips - .18, -.62, .18, hips + .18, -.04], .022, ['tail1']),
    halo: () => H(PART.glow, torus(0, 1.42, 0, .5, .05), [-.7, 1.25, -.7, .7, 1.6, .7], .018, ['earL']),
    screen: () => H(PART.dark, box(0, -.02, .78, .74, .62, .06, .05), [-.85, -.8, .65, .85, .75, .95], .024),
    // shopkeeper wardrobe
    topHat: () => H(PART.cloth, uni(.03, both(.03, cone(0, .8, 0, 0, 1.6, 0, .55, .62), (x, y) => Math.abs(y - 1.2) - .42), both(.02, ell(0, .82, 0, .98, .3, .95), (x, y) => Math.abs(y - .82) - .05)), [-1.1, .6, -1.1, 1.1, 1.75, 1.1], .026),
    chefHat: () => H(PART.trim, uni(.1, both(.03, cone(0, .75, 0, 0, 1.2, 0, .66, .64), (x, y) => Math.abs(y - .95) - .22), sphere(0, 1.45, 0, .48), sphere(.45, 1.35, 0, .4), sphere(-.45, 1.35, 0, .4), sphere(0, 1.35, .42, .4), sphere(0, 1.35, -.42, .4)), [-1, .6, -1, 1, 2, 1], .028),
    beret: () => H(PART.cloth, uni(.1, rot(ell(.12, .92, -.05, .98, .3, .92), 0, .9, 0, 0, 0, -.22), sphere(.1, 1.25, 0, .1)), [-1.15, .5, -1.1, 1.3, 1.45, 1.05], .026),
    fez: () => H(PART.cloth, uni(.02, both(.03, cone(0, .8, 0, 0, 1.45, 0, .5, .38), (x, y) => Math.abs(y - 1.15) - .33), cone(0, 1.48, 0, .42, 1.42, 0, .03, .03), cone(.42, 1.42, 0, .46, 1.0, 0, .03, .07)), [-.65, .7, -.65, .65, 1.65, .65], .022),
    cowboy: () => H(PART.cloth, uni(.06, ell(0, 1.0, 0, .62, .52, .66), both(.03, (x, y, z) => ell(0, .72, 0, 1.5, .5, 1.25)(x, y - x * x * .16, z), (x, y, z) => Math.abs(y - .72 - x * x * .16) - .06)), [-1.65, .5, -1.4, 1.65, 1.65, 1.4], .03),
    crown: () => H(PART.gold, both(.02, cut(.03, both(.02, cone(0, .7, 0, 0, 1.6, 0, .66, .78), (x, y, z) => y - (1.16 + .17 * Math.cos(Math.atan2(z, x) * 6))), cone(0, .6, 0, 0, 1.7, 0, .56, .68)), above(.76)), [-.95, .7, -.95, .95, 1.5, .95], .02),
    glasses: () => { for (const s of [1, -1]) H(PART.dark, torus(s * ex, ey, surfZ(ex, ey) + er * .72, er * 1.12, .038, 'z'), [s * ex - .42, ey - .42, .4, s * ex + .42, ey + .42, 1.5], .014); H(PART.dark, cone(-.12, ey + .04, surfZ(0, ey) + er * .5, .12, ey + .04, surfZ(0, ey) + er * .5, .035), [-.25, ey - .1, .6, .25, ey + .2, 1.4], .014); },
    shades: () => H(PART.dark, uni(.03, box(ex, ey, surfZ(ex, ey) + er * .55, er * 1.25, er * .85, .07, .06), box(-ex, ey, surfZ(ex, ey) + er * .55, er * 1.25, er * .85, .07, .06), cone(-ex, ey + .1, surfZ(0, ey) + er * .5, ex, ey + .1, surfZ(0, ey) + er * .5, .05)), [-ex - .45, ey - .4, .3, ex + .45, ey + .45, 1.6], .018),
    monocle: () => H(PART.gold, uni(.01, torus(-ex, ey, surfZ(ex, ey) + er * .72, er * 1.15, .04, 'z'), cone(-ex - er, ey - .1, surfZ(ex, ey) + er * .5, -ex - .4, ey - .7, .7, .018)), [-ex - .6, ey - .85, .3, -ex + .42, ey + .42, 1.5], .013),
    mustache: () => H(PART.hair, uni(.05, cone(.03, -.35, surfZ(0, -.35) + .1, .42, -.38, surfZ(.4, -.35) + .1, .12, .07), cone(.42, -.38, surfZ(.4, -.35) + .1, .62, -.2, surfZ(.6, -.35) + .1, .07, .02), cone(-.03, -.35, surfZ(0, -.35) + .1, -.42, -.38, surfZ(.4, -.35) + .1, .12, .07), cone(-.42, -.38, surfZ(.4, -.35) + .1, -.62, -.2, surfZ(.6, -.35) + .1, .07, .02)), [-.85, -.6, .3, .85, 0, 1.5], .018),
    beard: () => H(PART.hair, cut(.06, uni(.14, ell(0, -.6, .3, .82, .55, .66), ell(0, -.95, .5, .45, .5, .4)), ell(0, -.1, 1.1, .7, .42, .6)), [-1.05, -1.6, -.5, 1.05, .1, 1.25], .028),
    bowtie: () => add(PART.cloth, uni(.01, cone(.02, neck - .05, .17, .11, neck - .05, .17, .02, .055), cone(-.02, neck - .05, .17, -.11, neck - .05, .17, .02, .055), sphere(0, neck - .05, .18, .03)), [-.2, neck - .14, .08, .2, neck + .05, .26], .015, ['chest']),
    tie: () => add(PART.cloth, uni(.01, cone(0, neck - .06, .17, 0, neck - .1, .185, .032, .028), cone(0, neck - .12, .185, 0, chest - .1, .2 + belly * .12, .026, .05), cone(0, chest - .1, .2 + belly * .12, 0, chest - .16, .2 + belly * .13, .05, .01)), [-.09, chest - .24, .08, .09, neck, .4], .016, ['chest', 'spine']),
    apron: () => add(PART.trim, both(.01, (x, y, z) => { const d = tf(x, y, z); return Math.max(d - .022, -(d - .002)); }, both(.01, box(0, chest - .06, .3, .15, .26, .4, .04), above(hipY + .07))), [-.2, hipY, -.02, .2, chest + .25, .46], .018, ['hips', 'spine', 'chest']),
    scarf: () => { add(PART.cloth, uni(.03, torus(0, neck + .0, 0, .15, .058)), bb(0, neck, 0, .25, .09, .25), .022, ['chest', 'neck']); add(PART.cloth, cone(.08, neck - .03, .16, .1, chest - .08, .2, .045, .055), [0, chest - .2, .08, .2, neck + .05, .3], .02, ['chest']); },
    cape: () => add(PART.cloth, (x, y, z) => { const t = (neck - y) / .9; return Math.max(Math.abs(z + .19 + t * .12 + Math.cos(x * 9) * .016) - .02, Math.abs(x) - .16 - t * .18, y - neck + .02, .2 - y) * .8; }, [-.4, .16, -.42, .4, neck + .04, -.1], .026, ['chest', 'spine', 'tail1'], 10),
    headset: () => { H(PART.dark, uni(.02, both(.02, torus(0, 0, 0, 1.08, .07, 'z'), above(0))), [-1.3, -.1, -.2, 1.3, 1.3, .2], .022); for (const s of [1, -1]) H(PART.accent, ell(s * 1.04, -.05, 0, .16, .3, .3), [s > 0 ? .8 : -1.3, -.45, -.4, s > 0 ? 1.3 : -.8, .35, .4], .024); H(PART.dark, uni(.02, cone(1.05, -.2, .2, .7, -.5, .85, .035, .035), sphere(.66, -.52, .88, .08)), [.4, -.75, 0, 1.25, 0, 1.1], .016); },
    propCap: () => { H(PART.accent, both(.04, (x, y, z) => cran(x, y, z) - .1, above(.35)), [-1.25, .2, -1.2, 1.25, 1.3, 1.2], .026); H(PART.gold, uni(.01, cone(0, 1.05, 0, 0, 1.35, 0, .04), ell(.28, 1.36, 0, .28, .03, .1), ell(-.28, 1.36, 0, .28, .03, .1)), [-.65, 1, -.2, .65, 1.5, .2], .016, ['earL']); },
  };
  for (const e of [...(dna.extras ?? []), ...(opt.extras ?? [])]) if (X[e] && !(helm && (dna.helmHide ?? []).includes(e))) { if (opt.crowd && /whisk|cheek|fang|key|glass/.test(e)) continue; X[e](); }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(out.N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(out.U, 2));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(out.A, 1));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(out.S, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(out.W, 4));
  g.setIndex(out.I);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3);
  return { geometry: g, D };
}
