import { UNIT } from './track.js';

export const MAX = 30;           // top level of an upgrade on each map
const t = l => (Math.min(l, MAX) - 1) / (MAX - 1);
const mix = (r, k) => r[0] + (r[1] - r[0]) * k;

export const tier = l => Math.floor(l / 5);        // a new look every 5 levels
export const incomeMul = l => 1 + .2 * (l - 1);    // level 8 = x2.4

export function stats(map, sling, car) {
  const c = Math.pow(t(car), .7);
  return { v0: mix(map.sling, t(sling)) * UNIT, roll: mix(map.roll, c) * UNIT, drag: mix(map.drag, c) / UNIT, // maps.js speaks in counter metres
    air: mix(map.air, c) };
}
// all three start at the same price, like the ad: 20, 25, 35, 45, ...
export const cost = (kind, l, mapLevel) => Math.round(20 * (1 + (mapLevel - 1) * .3) * Math.pow(1.3, l - 1) / 5) * 5;
export const payout = (dist, income) => Math.round(dist * incomeMul(income)); // a metre is a coin
