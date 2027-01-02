import { UNIT } from './track.js';

// Upgrades carry over from map to map, so none of these curves may ever run out. Up to level 20 they are the numbers the
// copied base run was tuned with; from there on they grow (or shrink) as a power of the level, so every level keeps counting.
export const MAX = 999;
const T = 20, on = (l, k) => Math.pow(Math.max(l, T) / T, k), c0 = l => Math.pow((Math.min(l, T) - 1) / 29, .7);

export const tier = l => Math.floor(l / 5);        // a new look every 5 levels
export const incomeMul = l => 1 + .2 * (l - 1);    // level 8 = x2.4

// What an upgrade level is worth, in counter metres per second:
// v0 = speed after landing, roll/drag = what slows the car, air/grip = how hard it steers in the air and on the road.
const calm = l => l > 650 ? 650 + (l - 650) * .3 : l; // the last few hundred levels add less: no road is made for a car much faster than that
export function stats(sling, car) {
  sling = calm(sling); car = calm(car); const c = c0(car);
  return {
    v0: (14.4 + .676 * (Math.min(sling, T) - 1)) * on(sling, .36) * UNIT,
    roll: (1.85 - 1.55 * c) * on(car, -.35) * UNIT, drag: (.0012 - .0007 * c) * on(car, -.85) / UNIT,
    air: (7 + 5 * c) * on(car, .2), grip: 46 * on(car, .2),
  };
}
// all three start at the same price, like the ad: 20, 25, 35, 45, ... and from level 14 on they climb more slowly
export const cost = l => { const c = l < 14 ? 20 * Math.pow(1.3, l - 1) : 606 * Math.pow(l / 14, 1.35), r = c < 1000 ? 5 : c < 10000 ? 50 : 500; return Math.round(c / r) * r; };
export const payout = (dist, income) => Math.round(dist * incomeMul(income)); // a metre is a coin
