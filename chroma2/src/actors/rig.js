// The Chromeleon skeleton (rest pose) and the skin weights that go with it.
import * as THREE from 'three';

const s2 = (n, l) => ({ [n + 'L']: l, [n + 'R']: [-l[0], l[1], l[2]] });
// joint positions in metres; facing +z, feet on y = 0, arms held out at 45 degrees
export const J = {
  hips: [0, 0.5, 0], spine: [0, 0.575, 0], chest: [0, 0.665, 0], neck: [0, 0.8, 0], head: [0, 0.86, 0],
  ...s2('sh', [0.112, 0.752, 0]), ...s2('el', [0.224, 0.64, 0]), ...s2('ha', [0.326, 0.538, 0]), ...s2('fi', [0.375, 0.489, 0]),
  ...s2('hip', [0.076, 0.49, 0]), ...s2('kn', [0.086, 0.285, 0.012]), ...s2('ft', [0.09, 0.085, -0.004]), ...s2('toe', [0.1, 0.03, 0.12]),
  tail0: [0, 0.5, -0.075], tail1: [0, 0.425, -0.165], tail2: [0, 0.405, -0.28], tail3: [0, 0.455, -0.395], tail4: [0, 0.56, -0.45], tail5: [0, 0.655, -0.415], tail6: [0, 0.665, -0.335], tail7: [0, 0.6, -0.315],
};
export const BONES = [
  ['hips', null], ['spine', 'hips'], ['chest', 'spine'], ['neck', 'chest'], ['head', 'neck'],
  ['shL', 'chest'], ['elL', 'shL'], ['haL', 'elL'], ['shR', 'chest'], ['elR', 'shR'], ['haR', 'elR'],
  ['hipL', 'hips'], ['knL', 'hipL'], ['ftL', 'knL'], ['hipR', 'hips'], ['knR', 'hipR'], ['ftR', 'knR'],
  ['tail0', 'hips'], ['tail1', 'tail0'], ['tail2', 'tail1'], ['tail3', 'tail2'], ['tail4', 'tail3'], ['tail5', 'tail4'],
];
export const BI = Object.fromEntries(BONES.map(([n], i) => [n, i]));
// the segment each bone occupies, for distance-based weights
const SEG = {
  hips: ['hips', 'spine'], spine: ['spine', 'chest'], chest: ['chest', 'neck'], neck: ['neck', 'head'], head: ['head', [0, 1.05, 0]],
  tail0: ['tail0', 'tail1'], tail1: ['tail1', 'tail2'], tail2: ['tail2', 'tail3'], tail3: ['tail3', 'tail4'], tail4: ['tail4', 'tail5'], tail5: ['tail5', 'tail6'],
};
for (const s of 'LR') Object.assign(SEG, { ['sh' + s]: ['sh' + s, 'el' + s], ['el' + s]: ['el' + s, 'ha' + s], ['ha' + s]: ['ha' + s, 'fi' + s], ['hip' + s]: ['hip' + s, 'kn' + s], ['kn' + s]: ['kn' + s, 'ft' + s], ['ft' + s]: ['ft' + s, 'toe' + s] });
const P = (p) => (typeof p === 'string' ? J[p] : p);
const segDist = (n, x, y, z) => {
  const a = P(SEG[n][0]), b = P(SEG[n][1]), bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  let t = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz); t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t);
};
const ARM = { L: ['chest', 'shL', 'elL', 'haL'], R: ['chest', 'shR', 'elR', 'haR'] }, LEG = { L: ['hips', 'hipL', 'knL', 'ftL'], R: ['hips', 'hipR', 'knR', 'ftR'] };
const TORSO = ['hips', 'spine', 'chest', 'neck'], TAIL = ['hips', 'tail0', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5'];

// kind: 'body' (torso + arms), 'legs', 'coat' (torso + arms, hem follows the legs), 'tail', or a bone name (rigid)
export function weightsAt(kind, x, y, z, out) {
  out.length = 0;
  if (BI[kind] != null) { out.push([BI[kind], 1]); return out; }
  const S = x >= 0 ? 'L' : 'R';
  let set, pw = 5;
  if (kind === 'legs') { set = LEG[S]; pw = 6; }
  else if (kind === 'tail') { set = TAIL; pw = 5; }
  else { set = Math.abs(x) > 0.05 ? [...TORSO, ...ARM[S].slice(1)] : TORSO; if (kind === 'coat' && y < 0.5) set = [...set, ...LEG[S].slice(0, 3)]; }
  let sum = 0;
  for (const n of set) { let d = segDist(n, x, y, z); if (n === 'hips' && kind === 'tail') d += 0.03; const w = 1 / ((d + 0.012) ** pw); out.push([BI[n], w]); sum += w; }
  out.sort((a, b) => b[1] - a[1]); out.length = Math.min(4, out.length);
  sum = 0; for (const e of out) sum += e[1];
  for (const e of out) e[1] /= sum;
  return out;
}

// Fresh bone objects for one character
const INV = BONES.map(([n]) => new THREE.Matrix4().makeTranslation(-J[n][0], -J[n][1], -J[n][2]));
export function makeSkeleton() {
  const by = {}, list = BONES.map(([n, p]) => {
    const b = new THREE.Bone(); b.name = n;
    const o = p ? J[p] : [0, 0, 0];
    b.position.set(J[n][0] - o[0], J[n][1] - o[1], J[n][2] - o[2]);
    b.userData.rest = b.position.clone();
    if (p) by[p].add(b);
    by[n] = b;
    return b;
  });
  return { bones: by, skeleton: new THREE.Skeleton(list, INV.map((m) => m.clone())), root: by.hips };
}
