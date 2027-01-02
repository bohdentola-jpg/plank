import { RIM } from './track.js';

// Every map is a list of pieces laid end to end.
//   start / road : prof = [[length m, pitch° at the end, turn°], ...]
//   gap          : len, drop, side (+ = right)
//   halfpipe, tunnel (fan: {at 0..1, arms, speed}), stairs, pads, finish
// Seaside is the one obstacle course. The others are plain roads; those with "land" lie on the ground (land.js),
// where a gap is a river (or a dry ravine), and the rest float.
// "bend" = tightest turn in degrees per metre (.8 if not given).
// "sling" (speed after landing, m/s) and "roll"/"drag"/"air" give what level 1 and level 30 of each upgrade are worth.
// "cars" are the looks you grow through (ids from cars.js); the last one is the goal on the menu banner, "kmh" its badge.

const R = RIM;

export const MAPS = [
  {
    name: 'Seaside', theme: 'coast', cars: [10, 11, 7], kmh: 300, banner: ['#7440b4', '#bd90ee', '#c9b4f6', '#472a7c'],
    sling: [14.4, 34], roll: [1.85, .3], drag: [.0012, .0005], air: [7, 12],
    pieces: [ // the first 117 m are the run in the ad, metre for metre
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
    ],
  },
  {
    name: 'Green Hills', theme: 'hills', cars: [0, 2, 3], kmh: 310, banner: ['#1c55c8', '#6fa4ff', '#c3dbff', '#123a8a'], land: { hill: 34, far: 44 },
    sling: [14.6, 35], roll: [1.8, .29], drag: [.0012, .0005], air: [7.5, 12.5],
    pieces: [
      ['start', { w: 8, prof: [[5, 0], [12, -55], [16, -12], [34, -7], [12, 2]] }],
      ['gap', { len: 6, drop: 2.6 }],
      ['road', { w: 8, pitch: -5, prof: [[18, -6], [46, -4, 32], [18, -7], [18, 4]] }],
      ['road', { w: 8, prof: [[22, -8], [18, 4], [22, -9], [14, 2]] }],
      ['gap', { len: 8, drop: 3 }],
      ['road', { w: 8, pitch: -5, prof: [[22, -5], [60, -4, -52], [20, -8], [16, 3]] }],
      ['gap', { len: 9, drop: 3.4 }],
      ['road', { w: 8, pitch: -6, prof: [[20, -8], [18, 5], [22, -9], [56, -4, 46], [14, 3]] }],
      ['gap', { len: 11, drop: 4 }],
      ['road', { w: 8, pitch: -7, prof: [[22, -6], [40, -4, -30], [40, -4, 30], [20, -9], [18, 5]] }],
      ['gap', { len: 14, drop: 4.4 }],
      ['road', { w: 9, pitch: -8, prof: [[26, -7], [18, 2], [22, -6], [22, -1]] }],
      ['finish', {}],
    ],
  },
  {
    name: 'Canyon', theme: 'desert', cars: [1, 3, 4], kmh: 320, banner: ['#d9611b', '#fbb04e', '#ffd9a0', '#8a3a0e'], land: { hill: 30, far: 30, verge: 2.4, deep: 17, dry: true },
    sling: [14.8, 36], roll: [1.78, .28], drag: [.0012, .00045], air: [7.5, 13],
    pieces: [
      ['start', { w: 8, prof: [[5, 0], [13, -56], [18, -13], [40, -8], [12, 1]] }],
      ['gap', { len: 8, drop: 3.6 }],
      ['road', { w: 8, pitch: -6, prof: [[24, -5], [60, -4, -56], [18, -2]] }],
      ['gap', { len: 9, drop: 3.4 }],
      ['road', { w: 8, pitch: -5, prof: [[20, -9], [18, 5], [22, -10], [18, 5], [22, -8], [14, 1]] }],
      ['gap', { len: 10, drop: 4 }],
      ['road', { w: 7.6, pitch: -6, prof: [[18, -5], [80, -4, 84], [20, -6], [14, 3]], bank: 1.1 }],
      ['gap', { len: 13, drop: 4 }],
      ['road', { w: 8, pitch: -7, prof: [[24, -6], [44, -4, -36], [44, -4, 30], [14, 3]] }],
      ['gap', { len: 9, drop: 4 }],
      ['road', { w: 8, pitch: -6, prof: [[26, -10], [20, 6], [20, -8], [44, -4, -34], [16, 5]] }],
      ['gap', { len: 17, drop: 5 }],
      ['road', { w: 9, pitch: -9, prof: [[30, -6], [30, -5], [22, -1]] }],
      ['finish', {}],
    ],
  },
  {
    name: 'Autumn Forest', theme: 'forest', cars: [2, 4, 5], kmh: 340, banner: ['#c22a24', '#f5786a', '#ffb9ae', '#7a1715'], land: { hill: 44, far: 50, verge: 3.4 },
    sling: [15, 37.5], roll: [1.74, .27], drag: [.0011, .00044], air: [8, 13],
    pieces: [
      ['start', { w: 8, prof: [[5, 0], [14, -55], [20, -14], [34, -7], [12, 2]] }],
      ['gap', { len: 8, drop: 3.4 }],
      ['road', { w: 7.6, pitch: -5, prof: [[20, -5], [50, -4, 40], [50, -4, -44], [14, 1]] }],
      ['gap', { len: 9, drop: 3.6 }],
      ['road', { w: 7.6, pitch: -6, prof: [[22, -9], [18, 5], [22, -10], [20, 4], [22, -8], [52, -4, 44], [14, 3]] }],
      ['gap', { len: 12, drop: 4 }],
      ['road', { w: 7.4, pitch: -7, prof: [[22, -5], [84, -4, -92], [22, -7], [16, 4]], bank: 1.1 }],
      ['gap', { len: 11, drop: 4 }],
      ['road', { w: 7.6, pitch: -6, prof: [[24, -9], [20, 6], [22, -8], [50, -4, 50], [16, 3]] }],
      ['gap', { len: 15, drop: 4.6 }],
      ['road', { w: 7.6, pitch: -8, prof: [[24, -5], [44, -4, 34], [44, -4, -34], [26, -9], [20, 7]] }],
      ['gap', { len: 18, drop: 5 }],
      ['road', { w: 9, pitch: -9, prof: [[32, -6], [34, -4], [22, -1]] }],
      ['finish', {}],
    ],
  },
  {
    name: 'Glacier', theme: 'snow', cars: [3, 5, 6], kmh: 360, banner: ['#4a6f96', '#a9c6e2', '#e2eefa', '#2c4866'], land: { hill: 54, far: 80, verge: 3.6, deep: 13 },
    sling: [15.3, 38.5], roll: [1.72, .26], drag: [.001, .00042], air: [8, 13.5],
    pieces: [
      ['start', { w: 8, prof: [[5, 0], [14, -55], [20, -14], [44, -8], [12, 2]] }],
      ['gap', { len: 9, drop: 4 }],
      ['road', { w: 7.6, pitch: -6, prof: [[22, -5], [64, -4, -58], [22, -8], [16, 4]] }],
      ['gap', { len: 11, drop: 4 }],
      ['road', { w: 7.4, pitch: -6, prof: [[20, -5], [46, -4, 40], [46, -4, -36], [46, -4, 40], [16, 2]] }],
      ['gap', { len: 12, drop: 4 }],
      ['road', { w: 7.6, pitch: -7, prof: [[24, -11], [20, 7], [22, -11], [20, 7], [24, -9], [16, 2]] }],
      ['gap', { len: 13, drop: 4.4 }],
      ['road', { w: 7.2, pitch: -7, prof: [[24, -5], [90, -4, 96], [20, -5], [56, -4, -60], [16, 4]], bank: 1.1 }],
      ['gap', { len: 16, drop: 5 }],
      ['road', { w: 7.4, pitch: -8, prof: [[28, -9], [22, 6], [24, -9], [50, -4, -44], [18, 5]] }],
      ['gap', { len: 20, drop: 5 }],
      ['road', { w: 9, pitch: -10, prof: [[34, -7], [36, -4], [22, -1]] }],
      ['finish', {}],
    ],
  },
  {
    name: 'Neon City', theme: 'city', bend: .7, cars: [4, 6, 8], kmh: 390, banner: ['#1583a8', '#58dcf0', '#b4f4fb', '#0c4c66'],
    sling: [15.6, 40], roll: [1.7, .25], drag: [.001, .0004], air: [8.5, 14],
    pieces: [
      ['start', { rims: [[13, R.cyan], [22, R.hot]], w: 7.4, prof: [[5, 0], [14, -57], [20, -14], [48, -8], [12, 2]] }],
      ['gap', { len: 10, drop: 4 }],
      ['road', { rim: R.cyan, w: 8, pitch: -6, prof: [[40, -5], [76, -4, -42], [18, 1]] }],
      ['gap', { len: 10, drop: 3.4 }],
      ['road', { rim: R.yellow, w: 7.4, pitch: -5, prof: [[18, -8], [18, 6], [20, -10], [20, 5], [20, -8], [16, 2]] }],
      ['gap', { len: 12, drop: 4 }],
      ['road', { rim: R.hot, w: 7.2, pitch: -6, prof: [[18, -4], [80, -4, 96], [18, -5], [80, -4, -96], [20, 6]], bank: 1.1 }],
      ['gap', { len: 14, drop: 4 }],
      ['road', { rim: R.purple, w: 7.2, pitch: -7, prof: [[24, -6], [46, -4, 40], [46, -4, -40], [18, 3]] }],
      ['gap', { len: 12, drop: 4 }],
      ['road', { rim: R.cyan, w: 7.4, pitch: -6, prof: [[24, -10], [22, 6], [24, -10], [22, 6], [22, -7], [16, 3]] }],
      ['gap', { len: 13, drop: 4.2 }],
      ['road', { rim: R.hot, w: 7.2, pitch: -7, prof: [[26, -5], [96, -4, 104], [24, 6]], bank: 1.1 }],
      ['gap', { len: 17, drop: 4.6 }],
      ['road', { rim: R.yellow, w: 7.4, pitch: -10, prof: [[30, -7], [50, -4, -40], [20, 5]] }],
      ['gap', { len: 16, drop: 4.4 }],
      ['road', { rim: R.cyan, w: 9, pitch: -8, prof: [[34, -5], [30, -1]] }],
      ['finish', { rim: R.hot }],
    ],
  },
  {
    name: 'Rainbow Space', theme: 'space', bend: .7, cars: [5, 8, 9], kmh: 420, banner: ['#c98a12', '#ffd75e', '#fff0b4', '#7d5208'], rainbow: true,
    sling: [16, 42], roll: [1.65, .24], drag: [.0009, .00036], air: [9, 15],
    pieces: [
      ['start', { rim: R.gold, w: 7.4, prof: [[5, 0], [15, -56], [22, -14], [54, -8], [12, 1]] }],
      ['gap', { len: 11, drop: 4 }],
      ['road', { rim: R.gold, w: 8, pitch: -6, prof: [[46, -5], [66, -4, 32], [66, -4, -32], [16, 1]] }],
      ['gap', { len: 12, drop: 4 }],
      ['road', { rim: R.gold, w: 7.4, pitch: -6, prof: [[20, -9], [20, 7], [20, -11], [22, 6], [22, -9], [18, 2]] }],
      ['gap', { len: 14, drop: 4.4 }],
      ['road', { rim: R.gold, w: 7.4, pitch: -7, prof: [[24, -5], [100, -4, 120], [20, 1]], bank: 1.15 }],
      ['gap', { len: 16, drop: 4.6 }],
      ['road', { rim: R.gold, w: 7.4, pitch: -7, prof: [[26, -6], [50, -4, -50], [50, -4, 50], [50, -4, -50], [18, 4]] }],
      ['gap', { len: 18, drop: 5 }],
      ['road', { rim: R.gold, w: 7.4, pitch: -8, prof: [[30, -12], [24, 9], [26, -12], [24, 8], [24, -8], [18, 2]] }],
      ['gap', { len: 15, drop: 4.4 }],
      ['road', { rim: R.gold, w: 7.2, pitch: -7, prof: [[26, -5], [100, -4, -120], [24, -5], [70, -4, 80], [24, 8]], bank: 1.15 }],
      ['gap', { len: 23, drop: 6 }],
      ['road', { rim: R.gold, w: 8, pitch: -11, prof: [[36, -6], [60, -4, 40], [22, 5]] }],
      ['gap', { len: 18, drop: 5 }],
      ['road', { rim: R.gold, w: 9.4, pitch: -9, prof: [[40, -5], [30, -1]] }],
      ['finish', { rim: R.gold }],
    ],
  },
];

// After the last map the set comes round again with faster, stingier numbers and better starter cars.
export function getMap(level) {
  const i = (level - 1) % MAPS.length, lap = Math.floor((level - 1) / MAPS.length), m = MAPS[i];
  if (!lap) return m;
  return { ...m, cars: m.cars.map(c => c > 9 ? c * 2 - 17 : Math.min(9, c + lap * 2)), roll: m.roll.map(r => r * (1 + lap * .06)) };
}
