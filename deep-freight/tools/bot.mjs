// A careless bot works whole shifts, to check pace, danger and money: node tools/bot.mjs [crew] [days]
import { Sim, BIT, DT, newWorld } from '../src/sim.js';
import { field, downhill, inLift, clear } from '../src/map.js';
import * as D from '../src/data.js';
const n = +process.argv[2] || 1, days = +process.argv[3] || 9, runs = +process.argv[4] || 3, by = {}, end = Date.now() + 65e3;
const score = (e, p) => Math.hypot(e.x - p.x, e.z - p.z) - Math.min(9, Math.sqrt(e.val) * .3) - (e.pid ? 40 : 0);
for (let g = 0; g < runs; g++) {
  const s = new Sim(newWorld()), why = [], log = [], mem = new Map(), items = []; let frames = 0, before = 0;
  for (let i = 0; i < n; i++) s.join({ name: 'b' + i });
  const h0 = s.hurt.bind(s); s.hurt = (p, d, f, k) => { const was = p.hp; h0(p, d, f, k); if (p.hp !== was) by[f?.k] = (by[f?.k] || 0) + 1; };
  const s0 = s.sell.bind(s); s.sell = (h, y, l, d) => { why.push(y); s0(h, y, l, d); };
  const all = (m) => { for (const p of [...s.players.values()]) s.act(p.id, m); };
  while (log.length < days && Date.now() < end) {
    if (s.phase === 'room') {
      const r = s.w.run, keep = D.rentFor(r.cycle, n) * ((r.day - 1) % 3 + 1) / 3;
      for (const u of Object.keys(D.UPGRADES).filter((k) => k !== 'express' && (r.up[k] || 0) < D.UPGRADES[k].max).sort((a, b) => D.upCost(a, r.up[a] || 0) - D.upCost(b, r.up[b] || 0))) if (r.cash - D.upCost(u, r.up[u] || 0) > keep) s.act(1, { a: 'up', u });
      all({ a: 'ready', on: true });
    }
    if (s.phase === 'cab') { const full = s.kgs() > s.cap() * .9; before = s.cargo.length; all({ a: 'vote', c: s.stopNo && (full || !s.opts.length) ? 'up' : s.opts[1] && s.opts[1].boss === undefined && log.length > 1 ? '1' : '0' }); }
    if (s.phase === 'sell' && s.stage) { const k = s.stage; if (k.k === 'sum' && !log.includes(k)) log.push(k); s.act(k.who || 1, { a: k.k === 'buyer' ? 'take' : 'next' }); }
    if (s.phase === 'floor' && !s.closing) for (const p of s.players.values()) {
      if (p.down) { s.input(p.id, [{ s: p.ack + 1, x: 0, z: 0, b: 0, v: 0 }]); continue; }
      const M = s.map, m = mem.get(p.id) || {}; mem.set(p.id, m); if (m.fl !== s.fl) { m.fl = s.fl; m.want = 0; m.back = field(M, M.home.x, M.home.z, { lift: true }); }
      const at = (e) => m.back[Math.floor(e.z) * M.W + Math.floor(e.x)], held = s.item(p.held), late = s.T < at(p) / 3.2 + 6 || s.load() > s.cap() * .95; let tx = M.home.x + (p.id - 2.5) * .6, tz = M.home.z, b = 0;
      if (!held && !late) {
        const w = s.item(m.want); m.age = (m.age || 0) + DT;
        if (!w || w.by.length || w.stow || m.age > 25) { const l = s.items.filter((e) => (e.val > 0 || e.pid) && !e.foe && !e.stow && !e.by.length && s.kg(e) < 45 && at(e) >= 0 && Math.hypot(e.x - p.x, e.z - p.z) < 22).sort((a, c) => score(a, p) - score(c, p)); m.want = l[Math.floor(Math.random() * Math.min(2, l.length))]?.id; m.age = 0; m.f = null; }
        const e = s.item(m.want); if (e) { tx = e.x; tz = e.z; if (Math.hypot(e.x - p.x, e.z - p.z) < 1.1 && Math.floor(s.t * 6) % 2) b |= BIT.grab; }
      }
      const home = inLift(M, p.x, p.z); if (late && home && Math.floor(s.t * 3) % 2) b |= BIT.shut;
      const key = Math.floor(tx) + ',' + Math.floor(tz); if (!m.f || m.key !== key + s.fl) { m.key = key + s.fl; m.f = field(M, tx, tz, { lift: true }); }
      const d = Math.hypot(tx - p.x, tz - p.z), to = d < 1.5 && clear(M, p.x, p.z, tx, tz) ? { x: tx, z: tz } : downhill(M, m.f, p.x, p.z) || { x: tx, z: tz }, l = Math.hypot(to.x - p.x, to.z - p.z) || 1;
      let x = (to.x - p.x) / l, z = (to.z - p.z) / l; if (d < .3) x = z = 0;
      const foe = s.foes.find((q) => !['trunk', 'hang'].includes(q.st) && Math.hypot(q.x - p.x, q.z - p.z) < 1.7); if (foe && Math.floor(s.t * 8) % 2) { x = foe.x - p.x; z = foe.z - p.z; b |= BIT.act; }
      s.input(p.id, [{ s: p.ack + 1, x, z, b, v: 0 }]);
    }
    const ph = s.phase; s.step(); if (ph === 'floor') { frames++; if (s.phase === 'cab') items.push(s.cargo.length - before); } s.events.length = 0;
  }
  console.log(`crew ${n} run ${g + 1}: ${log.map((l) => `d${l.day} ${l.deep}m $${l.total}${l.rent ? ` rent ${l.rent}` : ''}${l.bust ? ' EVICTED' : ''}`).join(', ')}`);
  console.log(`   ends ${why.join(' ')}; ${(items.reduce((a, b) => a + b, 0) / (items.length || 1)).toFixed(1)} things a floor, ${(frames * DT / (log.length || 1) / 60).toFixed(1)} min a day on floors`);
}
console.log('hurt by', JSON.stringify(by));
