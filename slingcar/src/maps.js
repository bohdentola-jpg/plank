import { RIM, UNIT } from './track.js';
import { stats } from './economy.js';
import { clamp, rng } from './noise.js';

// Every map is a list of pieces laid end to end.
//   start / road : prof = [[length m, pitch° at the end, turn°], ...]
//   gap          : len, drop, side (+ = right)
//   halfpipe, tunnel (fan: {at 0..1, arms, speed}), stairs, pads, finish
// Seaside, the first one, is written out by hand. All the others are composed by build() below: obstacle courses and roads
// through the countryside take turns, and each is laid out for the upgrades you should have by then (par).
// Maps with "land" lie on the ground (land.js), where a gap is a river or a dry ravine. The others float.

const R = RIM;

const SEASIDE = [ // the first 117 m are the run in the ad, metre for metre
  ['start', { rims: [[13, R.pink], [20, R.orange]], w: 6, prof: [[5, 0], [12, -57], [16, -12], [26, -9]] }],
  ['gap', { len: 5, drop: 2.6 }],
  ['halfpipe', { rim: R.yellow, w: 22, depth: 3.7, lip: 3.2, pitch: -7, prof: [[8, 3], [11.6, 12]] }],
  ['road', { rims: [[8, R.yellow], [26, R.lime]], w: 6, pitch: 12, prof: [[9, -9], [12, -10], [14, 8.5]] }],
  ['gap', { len: 5, drop: 1 }],
  ['tunnel', { rim: R.lime, r: 13, lip: 3, pitch: -3, prof: [[46, -4]], fan: { at: .62, arms: 4, speed: .45 } }],
  ['gap', { len: 5, drop: 3 }],
  ['road', { rim: R.purple, pitch: -6, prof: [[14, -5], [34, -5, 32], [12, -3]], ring: { at: .9, arms: 3, r: 7.5, color: R.violet, speed: .5 } }],
  ['gap', { len: 7, drop: 3.5 }],
  ['halfpipe', { rim: R.orange, len: 40, p0: -7, p1: 1, pitch: -8, pend: { at: .55, color: R.red } }],
  ['gap', { len: 5, drop: 2.2 }],
  ['stairs', { rim: [R.pink, R.yellow, R.cyan, R.lime], n: 6, len: 7, drop: .8, w: 9, pitch: -1 }],
  ['gap', { len: 7, drop: 3.5 }],
  ['tunnel', { rim: R.cyan, mesh: 0x3a86b8, beam: 0x3577b0, pitch: -6, prof: [[24, -5], [34, -4, 20]], fan: [{ at: .4, arms: 3, speed: .6, color: 0x49a9ff }, { at: .9, arms: 3, speed: -.6, color: 0x49a9ff }] }],
  ['road', { w: 10.5, rim: R.blue, prof: [[14, -4], [40, -4, 40], [18, -3]], sweep: { at: .3, arms: 2, speed: .9, color: R.yellow } }],
  ['gap', { len: 7, drop: 3 }],
  ['pads', { rim: [R.yellow, R.orange, R.pink, R.purple], n: 5, len: 14, gap: 5.4, drop: 2.2, side: 1.7, w: 9.6, pitch: -3 }],
  ['gap', { len: 7, drop: 3 }],
  ['halfpipe', { rim: R.lime, len: 46, p0: -7, p1: 3, pitch: -7, w: 20, pend: [{ at: .4, color: R.red }, { at: .75, color: R.orange, ph: 1.6 }] }],
  ['gap', { len: 7, drop: 2.4 }],
  ['road', { rim: R.purple, w: 6, pitch: -5, prof: [[14, -5], [38, -4, -30], [14, 5]] }],
  ['gap', { len: 12, drop: 3, ring: { at: .5, arms: 2, r: 8, y: 3.5, color: R.gold, speed: .5 } }],
  ['road', { rim: R.pink, w: 10, pitch: -8, prof: [[22, -4], [24, -1]] }],
  ['finish', { rim: R.pink }],
];

// rims: edge colours in turn. tube: tunnel mesh, beams, fans.
const WORLDS = [
  { name: 'Seaside', theme: 'coast', rims: [R.yellow, R.lime, R.purple, R.orange, R.pink, R.cyan, R.blue], tube: [[0x58d850, 0x3c8f4e, 0x35c56f], [0x3a86b8, 0x3577b0, 0x49a9ff]] },
  { name: 'Green Hills', theme: 'hills', land: { hill: 34, far: 44 } },
  { name: 'Neon City', theme: 'city', rims: [R.cyan, R.hot, R.purple, R.yellow], tube: [[0x8a3a8f, 0x7a2f7f, 0xff6ad0], [0x2f7f9f, 0x256f8f, 0x5ae8ff]] },
  { name: 'Canyon', theme: 'desert', land: { hill: 30, far: 30, verge: 2.4, deep: 17, dry: true } },
  { name: 'Ice Peaks', theme: 'snow', rims: [R.ice, R.purple, R.blue, R.violet], tube: [[0x4a8fc4, 0x3f7fb4, 0x7ad0ff], [0x6a5ac0, 0x5a4ab0, 0xb9a4ff]] },
  { name: 'Autumn Forest', theme: 'forest', land: { hill: 44, far: 50, verge: 3.4 } },
  { name: 'Red Rocks', theme: 'desert', rims: [R.teal, R.sand, R.red, R.orange, R.yellow], tube: [[0xa86a3a, 0x9a5a30, 0xff9a4a], [0x9a4a4a, 0x8f3f3f, 0xff6a5a]] },
  { name: 'Glacier', theme: 'snow', land: { hill: 54, far: 80, verge: 3.6, deep: 13 } },
  { name: 'Rainbow Space', theme: 'space', rainbow: true, rims: [R.gold], tube: [[0xb08a3a, 0xa07a2f, 0xffd36a], [0x7a5ac0, 0x6a4ab0, 0xffd36a]] },
  { name: 'Cherry Valley', theme: 'blossom', land: { hill: 38, far: 56 } },
];

export const par = n => Math.round(17 + 9 * (n - 1) + (n - 1) * (n - 2) / 4); // upgrade level (sling and car) map n is laid out for
export const metres = n => 770 + 170 * Math.min(n - 1, 20) + 70 * Math.max(0, n - 21); // and about how long it is

// Which of the possible layouts each map uses, counted from map 1: picked with the test driver (tools/sim.mjs), so that the car
// you arrive with falls short, a few upgrades get it through, and a car that is far too good still fits on the road.
const LAYOUT = '005043401320500000704122725101', LAST = LAYOUT.length;
const course = n => n > LAST ? LAST - 9 + (n - LAST - 1) % 10 : n; // after the last one the final ten come round again

export function getMap(n, layout) {
  const k = course(n), W = WORLDS[(n - 1) % WORLDS.length], lap = Math.floor((n - 1) / WORLDS.length), m = { ...W, level: n, name: W.name + (lap ? ' ' + (lap + 1) : '') };
  return { ...m, pieces: n === 1 ? SEASIDE : build(k, m, layout ?? +LAYOUT[k - 1]) };
}

// Lays a map out at the speed a car at par would have: everything is measured in seconds, so a faster car gets longer jumps,
// wider bends and bigger steps. The slope of each stretch is whatever keeps that car on a speed that fades towards the finish.
// A second car, the one you arrive with, is followed along the way too: in the second half the jumps get so wide that it takes
// more and more of the difference between the two to clear them.
function build(n, W, layout) {
  const r = rng(n * 7919 + 3 + layout * 104729), M = metres(n), hard = clamp((n - 2) / 16, 0, 1), out = [], ground = !!W.land;
  for (let i = 0; i < 5; i++) r();
  const model = l => { const q = stats(l, l); return { v: q.v0 / UNIT * .985, v0: q.v0 / UNIT, roll: q.roll / UNIT, drag: q.drag * UNIT, grip: q.grip }; }, A = model(par(n)), B = model(par(n - 1) + 2), v0 = A.v0, mix = (a, b) => a + (b - a) * hard, any = (a, b) => a + (b - a) * r(), coin = () => r() < .5;
  let x = 0, v = A.v, yaw = 0, kick = 0, rim = 0, tube = Math.floor(r() * 2), last = null;
  const plan = [], aim = s => v0 * Math.sqrt(1 - .8 * clamp(s / M, 0, 1)), color = () => ground ? undefined : W.rims[rim++ % W.rims.length], put = (k, o) => { plan.push([x, v]); out.push([k, o]); };
  const bendRate = () => Math.min(.8, 520 / (v * v) * (A.grip / 46)); // ° per metre
  const side = d => { const s = Math.abs(yaw + d) > 46 ? -Math.sign(yaw) : Math.abs(yaw - d) > 46 ? Math.sign(yaw || 1) : coin() ? 1 : -1; yaw += s * d; return s * d; };
  // L metres on and H down. Landings and bumps cost a fixed bit of energy (c, measured with the real car); flying does not roll
  const move = (L, H, c, fly) => { for (const q of [A, B]) q.v = Math.sqrt(Math.max(16, (q.v * q.v * (1 - q.drag * L) + 2 * (10 * H - (fly ? 0 : q.roll) * L) - c) / (1 + q.drag * L))); x += L; v = A.v; };
  // slope that takes the car from its speed now to the one wanted at the end of L metres; every moving obstacle costs some too
  const slope = (L, hits) => { const want = aim(x + L), c = 25 + hits * .005 * v * v, a = clamp((A.roll + A.drag * (v * v + want * want) / 2 + (want * want - v * v + c) / (2 * L)) / 10, .006, .15); move(L, a * L, c); return -Math.asin(a) * 180 / Math.PI; };
  // segs: [length, pitch relative to the mean slope, turn]; p0 = relative pitch at the start
  const fit = (p0, segs, hits = 0) => { const L = segs.reduce((a, s) => a + s[0], 0); let m = 0, p = p0; for (const s of segs) { m += s[0] * (p + s[1]) / 2; p = s[1]; } const b = slope(L, hits) - m / L; kick = p + b; return { pitch: +(p0 + b).toFixed(2), prof: segs.map(([l, q, t]) => [+l.toFixed(1), +(q + b).toFixed(2), +(t || 0).toFixed(1)]) }; };
  const bend = (lo, hi, t = .7) => { const d = any(lo, hi), L = Math.max(t * v, d / bendRate()); return [L, 0, side(d)]; };
  const ease = ground ? mix(1, .96) : mix(.98, .96); // getting past the obstacles costs speed too
  const jump = o => { // far = how far a car flies over the drop d; the real one just clears 1.04 times that
    const d = o.drop || any(2.6, 4) + hard, far = v => { const up = v * Math.sin(kick * Math.PI / 180); return v * (up + Math.sqrt(up * up + 20 * d)) / 10; }, k = clamp(x / M, 0, 1);
    const need = B.v + (v - B.v) * (o.need || (k - .38) / .62), len = clamp(Math.min(far(need) * ease, far(v) * (.6 + .4 * k)), 5, 90);
    put('gap', { len: +len.toFixed(1), drop: +d.toFixed(1), ...o.extra }); move(len, d, 30 + (o.extra ? .02 * v * v : 0), true); kick = 0;
  };
  const wide = () => clamp(Math.pow(v / 24, .5), 1, 1.45), w = () => +((ground ? mix(8.4, 7.4) : mix(7.4, 6.4)) * wide()).toFixed(1); // fast roads are wider

  const plain = { // pieces of road, on the ground or in the air
    curve: () => ({ w: w(), ...fit(0, [[.7 * v, -.5], bend(34, 60), [.6 * v, 1.5]]) }),
    ess: () => ({ w: w(), ...fit(0, [[.5 * v, -.5], bend(24, 40), bend(30, 50), [.5 * v, 2]]) }),
    waves: () => { const q = mix(6, 7.5) * Math.sqrt(19 / v), s = []; for (let i = 0; i < 2 + Math.round(r() + hard); i++) s.push([.95 * v, -q], [.85 * v, q]); return { w: w(), ...fit(0, [...s, [.7 * v, -q * .7], [.6 * v, 2.5]]) }; },
    climb: () => ({ w: w(), ...fit(0, [[1.1 * v, -5], bend(18, 34), [.9 * v, 5]]) }),
    snake: () => ({ w: w(), ...fit(0, [[.4 * v, 0], bend(22, 34, .6), bend(26, 40, .6), bend(26, 40, .6), [.5 * v, 1.5]]) }),
  };
  const spin = () => (coin() ? 1 : -1) * any(.45, mix(.6, .95)), count = (a, b) => Math.round(mix(a, b) + (r() - .5) * .8);
  const spread = (k, f) => Array.from({ length: k }, (_, i) => ({ at: +((i + .62) / (k + .25)).toFixed(2), ...f(i) }));
  const course = { // obstacle pieces
    tunnel: () => { const [mesh, beam, color2] = W.tube[tube++ % 2], k = clamp(count(2, 3.3), 1, 4), sg = r() < .6 ? [[.6 * v, 0], bend(18, 32, 1 + k * .5), [.5 * v, 0]] : [[(1.4 + k * .7) * v, 0]]; put('tunnel', { rim: color(), mesh, beam, ...fit(0, sg, k), fan: spread(k, i => ({ arms: hard > .25 || i % 2 ? 4 : 3, speed: (i % 2 ? -1 : 1) * any(.45, mix(.6, .95)), color: color2 })) }); },
    pipe: () => { const k = clamp(count(1.5, 3), 1, 3); put('halfpipe', { rim: color(), w: 20, ...fit(-1.5, [[.9 * v, -1.5], ...(r() < .55 ? [bend(28, 48, 1.1)] : [[1.1 * v, -1]]), [.7 * v, 5]], k), pend: spread(k, i => ({ color: ground ? undefined : W.rims[(rim + i) % W.rims.length], ph: i * 1.5 })) }); },
    bars: () => { const k = clamp(count(2, 3.3), 2, 4); put('road', { rim: color(), w: 10.5, ...fit(0, [[(.9 + k * .6) * v, 0], [.6 * v, 2]], k), sweep: spread(k, i => ({ arms: 2, speed: (i % 2 ? -1 : 1) * any(1, mix(1.15, 1.4)), color: R.yellow })) }); },
    balls: () => { const k = clamp(count(2, 3), 2, 4); put('road', { rim: color(), w: +(mix(6.8, 7) * wide()).toFixed(1), ...fit(0, [[.8 * v, 0], bend(20, 34), ...(hard > .3 ? [bend(20, 34)] : []), [.6 * v, 1.5]], k), pend: spread(k, i => ({ ph: i * 1.5 })) }); },
    stairs: () => { const k = count(6, 10), L = .42 * v, d = any(.9, 1.2); put('stairs', { rim: [color(), color(), color()], n: k, len: +L.toFixed(1), drop: +d.toFixed(2), w: +mix(9, 9.4).toFixed(1), pitch: -1 }); move(k * L, k * (d + L * .017), 100); kick = -1; road(coin() ? 'waves' : 'curve'); } /* the last step is no place to jump from */,
    pads: () => { const k = count(4.6, 8), L = .78 * v, g = mix(.3, .36) * v; put('pads', { rim: [color(), color(), color()], n: k, len: +L.toFixed(1), gap: +g.toFixed(1), drop: 2.2, side: +any(1.6, mix(1.9, 2.5)).toFixed(1), w: 9.6, pitch: -3 }); move(k * L + (k - 1) * g, (k - 1) * 2.2 + k * L * .052, 88); kick = -3; },
  };
  const road = k => { const o = plain[k](); put('road', { rim: color(), ...o }); };

  // off the slingshot: the same steep drop as on Seaside, then room to land
  const lean = -7 * Math.min(1, 30 / v0); let runup = 34; for (let i = 0; i < 6; i++) runup = Math.max(34, Math.max(11.2 + .77 * v0, v0 * 1.03) * (.22 + Math.sqrt(4.8 + 20 * (22 - runup * lean / 57.3)) / 10) + .6 * v0 - 46);
  put('start', { ...(ground ? { w: 8.4 } : W.rainbow ? { rim: R.gold, w: 7.4 } : { rims: [[13, W.rims[0]], [22, W.rims[1]]], w: 7 }), prof: [[5, 0], [13, -56], [17, -13], [+runup.toFixed(1), +lean.toFixed(1)], [12, 2]] }); x = 47 + runup; kick = 2;

  const names = ground ? ['curve', 'waves', 'ess', 'climb', 'snake'] : ['tunnel', 'pipe', 'bars', 'stairs', 'pads', 'balls', 'ess']; let bag = [];
  const end = .8 * v0 + 14;
  while (x < M - end - v) {
    jump(!ground && r() < mix(.3, .5) && x > M * .2 ? { extra: { ring: { at: .5, arms: hard > .4 ? 4 : 3, r: 8, y: 3.5, color: color(), speed: +spin().toFixed(2) } } } : {});
    if (!bag.length) { bag = names.slice(); for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } if (bag[bag.length - 1] === last) bag.reverse(); }
    last = bag.pop(); if (course[last]) course[last](); else { road(last); if (ground && r() < .45) road(coin() ? 'climb' : 'curve'); }
  }
  jump({ drop: 4, need: .9 }); // the big one before the finish
  put('road', { rim: color(), w: 9.2, ...fit(-1, [[1.3 * v, -1], [.6 * v, 1]]) }); put('finish', { rim: color() });
  out.plan = plan; return out;
}
