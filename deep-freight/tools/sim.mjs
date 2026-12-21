// Balance check: plays the economy with a greedy bot. node deep-freight/tools/sim.mjs [grabsPerFloor]
import * as D from '../src/data.js';
const grabs = +process.argv[2] || 5, N = 300, days = [], cyc = [], gateDay = {};
for (let n = 0; n < N; n++) {
  const r = D.newRun(); let out = 0, gates = 0;
  for (let d = 0; d < 24 && !out; d++) {
    let cargo = [], depth = 0; const cap = D.capacity(r.up);
    for (let s = 0; s < D.stops(r.up); s++) {
      const c = D.floorChoices(depth, { gates, express: r.up.express || 0 }); if (!c.length) break;
      const f = c[Math.min(c.length - 1, s < 3 ? 2 : 1)]; depth = f.depth; if (f.boss !== undefined && Math.random() < 0.5) { gates++; (gateDay[gates] ||= []).push(d + 1); break; }
      cargo.push(...D.rollLoot(depth, f.theme).sort((a, b) => b.value / (b.kg + 4) - a.value / (a.kg + 4)).slice(0, grabs - Math.min(2, f.foes.length * .5 | 0)));
      cargo.sort((a, b) => b.value / b.kg - a.value / a.kg);
      while (cargo.reduce((a, i) => a + i.kg, 0) > cap) cargo.pop();
    }
    const haul = cargo.map((c) => (c.sealed ? D.openSealed(c) : c));
    const cash = haul.reduce((a, i) => a + i.value * (i.cat === r.wanted ? 1.5 : 1), 0) * 1.1;
    r.cash += cash; (days[d] ||= []).push(cash);
    const rent = D.rentFor(r.cycle);
    if ((d + 1) % 3 === 0) { if (r.cash < rent) { out = r.cycle + 1; break; } r.cash -= rent; r.cycle++; }
    r.wanted = D.pick(Object.keys(D.CATS));
    for (let i = 0; i < 5; i++) for (const u of ['cable', 'doors', 'battery', 'boots', 'express']) { if (u === 'express' && (r.up.express || 0) >= gates) continue; const l = r.up[u] || 0, c = D.upCost(u, l); if (l < D.UPGRADES[u].max && r.cash - c > rent * ((d % 3) / 3) * 0.5) { r.cash -= c; r.up[u] = l + 1; } }
  }
  cyc.push(out || 9);
}
const med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
console.log('median take/day', days.map((d) => Math.round(med(d))).join(' '));
console.log('rents', [...Array(8)].map((_, i) => D.rentFor(i)).join(' '));
console.log('evicted on rent #', [1,2,3,4,5,6,7,8,9].map((k) => `${k}:${cyc.filter((c) => c === k).length}`).join(' '));
console.log('gate opened, median day', Object.entries(gateDay).map(([g, a]) => `${g}:${med(a)} (${a.length}/${N})`).join(' '));
