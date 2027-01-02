// Headless balance check: a simple bot drives a map at different upgrade levels, then a greedy shopper plays it from the
// levels you would arrive with.   node tools/sim.mjs [map | from-to] [-v]      node tools/sim.mjs career [maps]
import { spawn } from 'node:child_process';
import { Track, UNIT } from '../src/track.js';
import { Car } from '../src/physics.js';
import { getMap, par } from '../src/maps.js';
import { stats, cost, payout, MAX } from '../src/economy.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const caps = [];
export function bot(car, skill = 1) {
  const S = car.track.samples, hv = Math.hypot(car.v[0], car.v[2]) || 1;
  const L = clamp(hv * .55, 7, 60), A = S[Math.min(S.length - 1, car.idx + Math.round(L))];
  let off = 0; // aim for the gap in the next moving obstacle
  for (const o of car.track.obstacles) {
    const d = o.s - car.s; if (d < 2 || d > 200 || d > hv * 2.2) continue;
    let bestS = -1e9; const cs = car.track.capsules(o, car.t + d / hv, caps);
    for (const c of o.type === 'sweep' ? [-3.9, 3.9] : [0, -.9, .9, -1.8, 1.8, -2.6, 2.6]) {
      let m = 9; for (const k of cs) for (const h of [.7]) for (let q = 0; q <= 1; q += .2) {
        const x = k[0] + (k[3] - k[0]) * q - o.F.x - o.F.r[0] * c - o.F.u[0] * h, y = k[1] + (k[4] - k[1]) * q - o.F.y - o.F.r[1] * c - o.F.u[1] * h, z = k[2] + (k[5] - k[2]) * q - o.F.z - o.F.r[2] * c - o.F.u[2] * h;
        m = Math.min(m, Math.hypot(x, y, z) - k[6]);
      }
      const sc = Math.min(m, 2) - Math.abs(c - (o.type === 'sweep' ? Math.sign(car.lat) * 3.9 : 0)) * .15; if (sc > bestS) { bestS = sc; off = c; }
    }
    break;
  }
  const tx = A.x + A.r[0] * off - car.p[0], tz = A.z + A.r[2] * off - car.p[2], d = Math.hypot(tx, tz) || 1, hx = car.v[0] / hv, hz = car.v[2] / hv;
  return { x: clamp((hx * tz - hz * tx) / d * 5 * skill, -1, 1), y: 0 };
}
export function run(track, st, o = {}) {
  const car = new Car(track); car.stat = st; for (const q of track.obstacles) q.cool = -1;
  car.reset(6.6); car.t = o.t0 || 0; car.launch(6.9, 1, o.aim || 0);
  let t = 0, max = 0, hold = { x: 0, y: 0 }, next = 0, z = o.seed || 11; const log = [], rnd = () => (z = z * 16807 % 2147483647) / 2147483647 - .5;
  while (!car.over && t < 200) { if (o.thumb && t >= next) { const b = bot(car, .8); next = t + .16; hold = { x: clamp(b.x + rnd() * .7, -1, 1), y: 0 }; } const i = o.noinput ? { x: 0, y: 0 } : o.thumb ? hold : bot(car, o.skill); i.y = o.tilt || 0; car.step(1 / 60, i); t += 1 / 60; max = Math.max(max, car.kmh); if (o.log && Math.round(t * 60) % 30 === 0) log.push([car.s / UNIT | 0, car.kmh | 0, car.grounded, car.lat.toFixed(1), (-car.below).toFixed(1)].join('/')); }
  return { d: car.dist, why: car.over || 'timeout', t, max, log, pos: car.p, Y: car.Y };
}
// plays a map with upgrades lv and some coins until it is won
export function play(tr, lv, coins, o = {}) {
  const hist = []; let win = false, time = 0; lv = { ...lv };
  while (hist.length < (o.max || 40) && !win) {
    const r = run(tr, stats(lv.sling, lv.car), { t0: hist.length * 1.37, thumb: o.thumb, seed: 11 + hist.length * 977 }); time += r.t + 6; hist.push(r.d | 0); win = r.why === 'win'; coins += payout(r.d, lv.income);
    for (;;) { const k = ['sling', 'car', 'income'].sort((a, b) => cost(lv[a]) * (a === 'income' ? .9 : 1) - cost(lv[b]) * (b === 'income' ? .9 : 1))[0]; if (coins < cost(lv[k])) break; coins -= cost(lv[k]); lv[k]++; }
  }
  return { win, hist, time, lv, coins };
}
const arg = process.argv[2] || '1-10', isMain = process.argv[1].endsWith('sim.mjs'), pad = (x, n) => String(x).padStart(n), verbose = process.argv.includes('-v');
const told = p => `${p.win ? 'WON' : 'not yet'} after ${p.hist.length} runs, ${(p.time / 60).toFixed(1)} min, now ${p.lv.sling}/${p.lv.car}/${p.lv.income}: ${p.hist.join(' ')}`;
if (isMain && arg === 'career') {
  let lv = { sling: 1, car: 1, income: 1 }, coins = 35, all = 0;
  for (let m = 1; m <= (+process.argv[3] || 10); m++) { const tr = new Track(getMap(m)), p = play(tr, lv, coins, { thumb: verbose }); lv = p.lv; coins = p.coins; all += p.time; console.log(`${m} ${getMap(m).name} ${tr.metres | 0} m (par ${par(m)}): ${told(p)}  [${(all / 60).toFixed(0)} min in all]`); }
} else if (isMain && /-/.test(arg)) { // several maps at once, one process each, printed in order
  const [a, b] = arg.split('-').map(Number), list = Array.from({ length: b - a + 1 }, (_, i) => a + i), out = []; let next = 0;
  await Promise.all(Array.from({ length: 4 }, async () => { while (next < list.length) { const i = next++; out[i] = await new Promise(r => { let t = ''; const c = spawn(process.execPath, [process.argv[1], list[i], ...process.argv.slice(3)]); c.stdout.on('data', d => t += d); c.stderr.on('data', d => t += d); c.on('close', () => r(t)); }); } }));
  console.log(out.join(''));
} else if (isMain) {
  const m = +arg, map = getMap(m), tr = new Track(map), S = tr.samples, obs = tr.obstacles, P = par(m), from = m > 1 ? par(m - 1) : 1;
  console.log(`\n== ${m} ${map.name}: ${tr.metres | 0} m, drop ${(S[0].y - S[S.length - 1].y) / UNIT | 0} m, par ${P}, tris ${tr.P.length / 9}, obstacles ${obs.length}, yaw ${Math.round(Math.min(...S.map(f => f.yaw)) * 57)}..${Math.round(Math.max(...S.map(f => f.yaw)) * 57)}`);
  const where = m => { const d = m * UNIT; let k = 0; tr.marks.forEach((q, i) => { if (q <= d) k = i; }); return `#${k}${map.pieces[k][0]}+${(d - tr.marks[k]) / UNIT | 0}`; };
  for (const l of [...new Set([from, from + 2, P - 2, P, P + 3, P + 10, P + 25])]) {
    const t0 = performance.now(); tr.obstacles = []; const c = run(tr, stats(l, l), { log: verbose }); tr.obstacles = obs;
    const rs = [1.9, 4.4].map(t0 => run(tr, stats(l, l), { t0 })), th = [.7, 3.1, 5.2].map(t0 => run(tr, stats(l, l), { t0, thumb: true, seed: 11 + t0 * 1e4 | 0 }));
    console.log(`L${l}`.padEnd(5), 'clear road', pad(c.d | 0, 5) + c.why[0], where(c.d).padEnd(16), 'with obstacles', rs.map(r => pad(r.d | 0, 5) + r.why[0]).join(' '), ' sloppy thumb', th.map(r => pad(r.d | 0, 5) + r.why[0]).join(' '), ` ${c.t.toFixed(0)}s top ${c.max | 0}`);
    if (verbose) console.log('    ', c.log.join(' '));
  }
  if (!verbose) console.log('shopper:', told(play(tr, { sling: from, car: from, income: from }, 35, { max: 30 })));
}
