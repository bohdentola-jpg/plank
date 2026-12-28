// node tools/test.mjs [math|blackjack|fuzz|flips|run|worlds]
// House-edge checks, money conservation, a bot-played run, light correctness. With no
// argument every part runs at once in its own process.
import assert from 'node:assert/strict';
import { Sim } from '../src/sim.js';
import { World, idx, STAIR } from '../src/world.js';
import { B, ORES } from '../src/blocks.js';
import * as Gm from '../src/games.js';

const PARTS = ['math', 'blackjack', 'fuzz', 'flips', 'run', 'worlds'], only = process.argv[2];
if (!only) {
  const { spawn } = await import('node:child_process');
  const codes = await Promise.all(PARTS.map((p) => new Promise((r) => spawn(process.execPath, [process.argv[1], p], { stdio: 'inherit' }).on('exit', r))));
  process.exit(codes.some(Boolean) ? 1 : 0);
}
const pct = (x) => (x * 100).toFixed(1) + '%';
const ok = (name, extra = '') => console.log('ok  ', name, extra);

if (only === 'math') {
// ---- return to player, by exact enumeration where possible ----
{
  let rtp = 0, hit = 0, jp = 0; const n = Gm.REEL.reduce((a, b) => a + b);
  for (let a = 0; a < 7; a++) for (let b = 0; b < 7; b++) for (let c = 0; c < 7; c++) {
    const p = Gm.REEL[a] * Gm.REEL[b] * Gm.REEL[c] / n ** 3, r = Gm.slotPay(a, b, c);
    rtp += p * r.mult; if (r.mult > 0) hit += p; if (r.jackpot) jp += p;
  }
  assert(rtp > 0.88 && rtp + Gm.JACKPOT_CUT < 1, 'slots rtp ' + rtp);
  ok('slots', `returns ${pct(rtp)} + ${pct(Gm.JACKPOT_CUT)} jackpot, hits ${pct(hit)}, jackpot 1 in ${Math.round(1 / jp)}`);
}
for (const s of [...Object.keys(Gm.SPOTS), 'n17', 'n0']) {
  let r = 0; for (let n = 0; n < 37; n++) r += Gm.roulettePay(s, n) / 37;
  assert(Math.abs(r - 36 / 37) < 1e-9, s);
}
ok('roulette', 'returns 97.3% on every spot');
for (const target of [1.2, 2, 5, 20]) {
  let r = 0; const N = 200000; for (let i = 0; i < N; i++) if (Gm.crashPoint((i + 0.5) / N) > target) r += target / N;
  assert(r > 0.93 && r < 0.97, 'crash ' + target + ' ' + r);
}
ok('crash', 'returns ~96% whatever the target');
for (const b of [1, 3, 10, 20]) for (let k = 1; k <= 25 - b; k++) {
  let p = 1; for (let i = 0; i < k; i++) p *= (25 - b - i) / (25 - i);
  const r = p * Gm.minesMult(b, k); assert(r <= 0.971 && r > 0.9, `mines ${b} ${k} ${r}`);
}
ok('mines', 'returns ~97% at every depth');
assert(Math.abs(Gm.PIGS.reduce((a, p) => a + p.p, 0) - 1) < 1e-9);
for (const p of Gm.PIGS) assert(p.p * p.odds < 0.97 && p.p * p.odds > 0.9);
for (let s = 0; s < 400; s++) for (let w = 0; w < 5; w++) {
  const race = { winner: w, seed: s * 17 }, cross = [0, 1, 2, 3, 4].map((i) => { let t = 0; while (Gm.pigAt(race, i, t) < 1) t += 0.02; return t; });
  assert(cross.every((t, i) => i === w || t > cross[w]), 'the drawn pig must visibly win');
}
ok('pigs', 'odds sane, and the drawn winner always crosses first');
}

// ---- helpers ----
const make = (o = {}) => { const log = []; const sim = new Sim({ send: (m) => log.push(m), ...o }); return { sim, log }; };
const run = (sim, sec) => { for (let i = 0; i < sec * 10; i++) sim.tick(0.1); };
const freeze = (sim) => { sim.dawn = () => { sim.S.m.t0 = sim.now; }; }; // hold the calendar still

// ---- blackjack over real rounds with simple strategy ----
if (only === 'blackjack') {
  const { sim } = make({ seed: 5 }); freeze(sim);
  sim.join('a', { uid: 'a', name: 'A' }); const p = sim.S.p.a, t = sim.S.t.bj;
  p.money = 1e9; let rounds = 0; const N = 12000;
  while (rounds < N) {
    if (t.ph === 'idle') { sim.act('a', { a: 'bjbet', amt: 100 }); rounds++; }
    if (t.ph === 'play' && t.turn === 0) {
      const h = Gm.handTotal(t.seats[0].cards), up = Gm.cardVal(t.dealer[0]);
      const stand = h.soft ? h.t >= 18 : h.t >= 17 || (h.t >= 13 && up >= 2 && up <= 6);
      sim.act('a', { a: 'bj', m: !stand && h.t === 11 && t.seats[0].cards.length === 2 ? 'double' : stand ? 'stand' : 'hit' });
    }
    sim.tick(1);
  }
  run(sim, 40);
  const net = (p.money - 1e9) / p.stats.wagered;
  assert(net > -0.06 && net < 0.035, 'bj ' + net);
  ok('blackjack', `${N} rounds, player edge ${pct(net)}`);
}

// ---- hostile and random input: nobody can mint money, nothing throws ----
if (only === 'fuzz') {
  const { sim } = make({ seed: 9 }); freeze(sim); sim.tickMarket = () => {};
  const ids = ['a', 'b', 'c']; ids.forEach((i) => sim.join(i, { uid: i, name: i }));
  for (const i of ids) sim.S.p[i].money = 5000;
  const junk = [NaN, -5, 1e99, '7', null, undefined, 0, 1, 25, 600, {}, 'n36', 'n99', '__proto__', 'red', 'constructor', 'hit', 'stand'];
  const acts = ['slot', 'rbet', 'rclear', 'cbet', 'cout', 'bjbet', 'bj', 'mstart', 'mopen', 'mcash', 'pbet', 'fopen', 'fcancel', 'fhouse', 'faccept', 'gift', 'pay', 'sell', 'buy', 'forge', 'hit', 'break', 'place', 'toString', 'hurt'];
  const J = () => junk[Math.random() * junk.length | 0], good = () => 1 + (Math.random() * 50 | 0);
  for (let k = 0; k < 60000; k++) {
    const wild = Math.random() < 0.4, n = () => (wild ? J() : good());
    const act = acts[Math.random() * acts.length | 0];
    if (['break', 'place'].includes(act) && !wild) continue;
    sim.act(ids[Math.random() * 3 | 0], { a: act, m: wild ? J() : ['hit', 'stand', 'double', 0, 1][Math.random() * 5 | 0], bet: n(), amt: n(), auto: n(), spot: wild ? J() : 'red', bombs: n(), i: wild ? J() : Math.random() * 25 | 0, side: J(), id: act === 'faccept' ? sim.S.t.flip.offers[0]?.id : J(), to: wild ? J() : 'b', x: J(), y: J(), z: J(), n: J() });
    if (k % 4 === 0) sim.tick(0.1);
    for (const i of ids) { const m = sim.S.p[i].money; assert(Number.isInteger(m) && m >= 0, `${act} left ${m}`); if (m < 50) sim.S.p[i].money = 500; }
  }
  ok('fuzz', '60k actions, purses stay whole and non-negative');
}

// ---- friend flips are zero sum; a host change refunds open bets ----
if (only === 'flips') {
  const { sim } = make({ seed: 3 }); freeze(sim);
  ['a', 'b'].forEach((i) => { sim.join(i, { uid: i, name: i }); sim.S.p[i].money = 1000; });
  for (let k = 0; k < 200; k++) {
    sim.act('a', { a: 'fopen', amt: 5, side: k % 2 }); sim.act('b', { a: 'faccept', id: sim.S.t.flip.offers[0]?.id }); run(sim, 5.2);
    assert.equal(sim.S.p.a.money + sim.S.p.b.money, 2000);
  }
  sim.act('a', { a: 'mstart', bet: 50, bombs: 3 }); sim.act('a', { a: 'cbet', amt: 40 }); sim.act('b', { a: 'rbet', spot: 'red', amt: 30 });
  sim.act('b', { a: 'bjbet', amt: 20 }); sim.act('a', { a: 'pbet', i: 1, amt: 10 }); sim.act('b', { a: 'fopen', amt: 7 });
  const snap = sim.snapshot(), pairs = []; for (let i = 0; i < snap.edits.length; i += 2) pairs.push([snap.edits[i], snap.edits[i + 1]]);
  const next = make({ state: snap.S, edits: pairs }).sim;
  assert.equal(next.S.p.a.money + next.S.p.b.money, 2000);
  ok('flips and host migration', 'conserve money');
}

// ---- mining, selling, TNT, goons, paying, dawn, foreclosure ----
if (only === 'run') {
  const { sim, log } = make({ seed: 77 });
  const p = sim.join('a', { uid: 'a', name: '<b>Al</b>' }), w = sim.world; assert(!/[<>]/.test(p.name));
  let n = 0;
  for (let i = 0; i < w.b.length && n < 25; i++) if (w.b[i] === B.IRON) {
    const x = i % 160, z = ((i % 25600) / 160) | 0, y = (i / 25600) | 0;
    sim.poses.set('a', [x, y, z]); sim.act('a', { a: 'break', x, y, z }); run(sim, 1.6); n++;
  }
  assert.equal(p.inv[B.IRON], 25, 'mined ' + p.inv[B.IRON]);
  sim.act('a', { a: 'break', x: 80, y: 35, z: 80 }); assert.equal(w.get(80, 35, 80), w.gen[idx(80, 35, 80)], 'casino is protected');
  const price = sim.S.m.price[B.IRON]; sim.act('a', { a: 'sell' }); assert.equal(p.money, 100 + 25 * price);
  p.inv[B.TNT] = 1; const X = 30, Z = 80, Y = 12; sim.poses.set('a', [X, Y + 5, Z]); sim.setBlock(X, Y, Z, 0);
  sim.act('a', { a: 'place', x: X, y: Y, z: Z, id: B.TNT }); sim.act('a', { a: 'break', x: X, y: Y, z: Z }); run(sim, 3);
  assert.equal(w.get(X, Y, Z), 0); assert.equal(w.get(X + 2, Y, Z), 0); assert(log.some((m) => m.e === 'boom'));
  p.money = 5000; const q = sim.S.m.quota; sim.act('a', { a: 'pay', amt: 1e6 }); assert.equal(p.money, 5000 - q); sim.act('a', { a: 'dawn' });
  assert.equal(sim.S.m.day, 2);
  sim.poses.set('a', [80.5, 11, 139]); p.hp = 20;
  run(sim, Gm.DAY_LEN - 2); assert(p.stats.mugged > 0, 'collectors should find someone standing still underground');
  const lost = p.stats.mugged; run(sim, 4); assert(sim.S.m.over); sim.act('a', { a: 'restart' }); assert(!sim.S.m.over); assert.equal(p.money, 100);
  ok('a full run', `mugged for $${lost}, foreclosed on, restarted`);
}

// ---- every seed: you can walk down the stairs, and there is ore worth digging for ----
if (only === 'worlds') {
for (let s = 0; s < 12; s++) {
  const w = new World(s * 7919);
  for (let y = 35, z = STAIR.z0; y >= STAIR.y1; y--, z++) { assert(w.solid(80, y, z)); for (let k = 1; k <= 3; k++) assert(!w.solid(80, y + k, z), `seed ${s} step ${y}`); }
  const c = {}; for (const v of w.b) c[v] = (c[v] || 0) + 1; for (const o of ORES) assert(c[o] > 150);
  if (s < 3) { // incremental light must equal a full recompute
    for (let k = 0; k < 60; k++) { const i = idx(20 + Math.random() * 120 | 0, 2 + Math.random() * 45 | 0, 20 + Math.random() * 120 | 0); w.put(i, [0, 0, 3, B.TORCH][k % 4]); w.relight([i]); }
    const inc = w.light.slice(); w.lightAll(); assert(inc.every((v, i) => v === w.light[i]), 'light drift');
  }
}
ok('worlds', '12 seeds: stairs clear, ore present, light exact');
}
