// Headless checks for goalball: plays CPU-vs-CPU matches and watches for balls
// escaping the arena, NaNs, stalemates and lopsided difficulty.
//   node tools/goalball-sim.mjs [matches]
import { Match } from '../goalball/src/match.js';
import { ARENA, makeBody, step, swipe, CUT_C, CUT_NX, CUT_NZ } from '../goalball/src/physics.js';
import { makeBrain, think, LEVELS } from '../goalball/src/ai.js';

const N = parseInt(process.argv[2] || '40', 10);
let fail = 0;
const ok = (c, msg) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${msg}`); if (!c) fail++; };

function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

function outside(b) {
  const x = Math.abs(b.p[0]), z = Math.abs(b.p[2]);
  if (![...b.p, ...b.v, ...b.w, ...b.q].every(Number.isFinite)) return 'nan';
  if (b.p[1] < b.r * 0.6) return 'floor';
  if (z > ARENA.H && x > ARENA.GOAL) return 'pocket side';
  if (z > ARENA.H + ARENA.POCKET) return 'pocket back';
  if (x > ARENA.W || CUT_NX * x + CUT_NZ * z > CUT_C + 0.05 && z < ARENA.H) return 'wall';
  if (b.p[1] > 14) return 'sky';
  return null;
}

// 1. Rolling: one round swipe gets the ball moving, and friction stops it.
{
  const b = makeBody({ r: 0.58, drag: 0.75 }), w = { bodies: [b], events: [] };
  for (let i = 0; i < 60; i++) step(w, 1 / 120);
  swipe(b, 0, -9);
  for (let i = 0; i < 48; i++) step(w, 1 / 120);
  const v = -b.v[2], roll = Math.abs(b.w[0]) * b.r;
  ok(v > 5 && v < 11, `a 9 u/s swipe rolls at ${v.toFixed(1)} u/s`);
  ok(Math.abs(roll - v) < 0.6, `spin matches travel (${roll.toFixed(1)} vs ${v.toFixed(1)})`);
}

// 2. Matches at each level, blue driven by a medium CPU.
for (const level of Object.keys(LEVELS)) {
  let wins = 0, time = 0, goals = 0, longest = 0, bad = {}, ties = 0, peak = 0;
  for (let m = 0; m < N; m++) {
    const rnd = rng(m * 7919 + 13);
    const g = new Match({ level, rnd, shapes: [m % 2 ? 'football' : 'round', m % 3 ? 'round' : 'football'] });
    let me = makeBrain('medium', 1, rnd), since = 0;
    while (g.state !== 'over' && g.clock < 600) {
      if (g.live) { think(me, g.you, g.star, 1 / 120); since += 1 / 120; longest = Math.max(longest, since); }
      g.tick(1 / 120);
      for (const e of g.events) if (e.type === 'kickoff') { me = makeBrain('medium', 1, rnd); since = 0; }
      g.events.length = 0;
      for (const b of g.bodies) { const o = outside(b); if (o) bad[o] = (bad[o] || 0) + 1; }
      peak = Math.max(peak, Math.hypot(...g.star.v));
    }
    if (g.state !== 'over') ties++;
    wins += g.score[1] > g.score[0]; goals += g.score[0] + g.score[1]; time += g.clock;
  }
  ok(!Object.keys(bad).length, `${level}: every ball stayed in the arena ${JSON.stringify(bad)}`);
  ok(ties === 0, `${level}: all ${N} matches finished`);
  console.log(`     CPU(${level}) beat CPU(medium) ${wins}/${N}; avg match ${(time / N).toFixed(0)}s, ${(time / goals).toFixed(1)}s per goal, longest rally ${longest.toFixed(0)}s, star peak ${peak.toFixed(0)}u/s`);
}
process.exit(fail ? 1 : 0);
