export const MAX = 30;           // top level of an upgrade on each map
const t = l => (Math.min(l, MAX) - 1) / (MAX - 1);
const mix = (r, k) => r[0] + (r[1] - r[0]) * k;

export const tier = l => Math.floor(l / 5);        // a new look every 5 levels
export const incomeMul = l => 1 + .2 * (l - 1);    // level 8 = x2.4

export function stats(map, sling, car) {
  const c = Math.pow(t(car), .7);
  return { v0: mix(map.sling, t(sling)), roll: mix(map.roll, c), drag: mix(map.drag, c), air: mix(map.air, c) };
}
// what the speedometer badge on the car banner says
export const topSpeed = (map, mapLevel, car) => Math.round((70 + (mapLevel - 1) * 18 + (car - 1) * 7.5) / 5) * 5;

export function cost(kind, l, mapLevel) {
  const k = 1 + (mapLevel - 1) * .35;
  return Math.round(kind === 'income' ? 60 * k * Math.pow(1.28, l - 1) : 33 * k * Math.pow(1.2, l - 1));
}
export const payout = (dist, income, win) => Math.round(dist * 1.3 * incomeMul(income) * (win ? 1.5 : 1));
