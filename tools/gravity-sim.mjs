// Headless Gravity League: bots play whole matches in Node, no browser needed.
// Usage: node tools/gravity-sim.mjs [stadium|all] [games] [mode]
import { Match } from '../gravity/src/match.js';
import { buildStadium, STADIUMS } from '../gravity/src/stadiums.js';
import { TEAMS } from '../gravity/src/teams.js';

const [which = 'all', games = '3', mode = ''] = process.argv.slice(2);
const ids = which === 'all' ? Object.keys(STADIUMS) : which.split(',');
let bad = 0;
for (const id of ids) {
  const md = mode || (id === 'crown' ? 'lts' : STADIUMS[id].street ? 'street' : 'downs');
  const T = { pts: 0, ev: {}, games: 0, simT: 0, ms: 0, plays: 0, gain: 0, over: 0, stuck: 0, scores: [] };
  for (let g = 0; g < +games; g++) {
    const ts = [TEAMS.pell, TEAMS.lagrange, TEAMS.dust, TEAMS.umbra, TEAMS.vostok, TEAMS.halogen, TEAMS.mantle, TEAMS.kings];
    const m = new Match({ stadium: buildStadium(id), teams: md === 'lts' ? ts : ts.slice(0, 2), mode: md, seed: 100 + g, diff: 0.65, fast: true, intro: 0.05, firstOff: g % 2, qLen: 60 });
    const t0 = performance.now(); let n = 0; const stuck = m.athletes.map(() => [0, m.athletes[0].pos.clone()]);
    if (md === 'street') m.clock = 240;
    while (!m.over && n < 60 * 60 * 25) {
      m.step(1 / 60); n++;
      for (const e of m.drain()) { T.ev[e.type] = (T.ev[e.type] || 0) + 1; if (e.type === 'phase' && e.phase === 'dead') { T.plays++; T.gain += m.result?.gain || 0; T.ev['>' + m.result.text.replace(/-?\d+/, 'n')] = (T.ev['>' + m.result.text.replace(/-?\d+/, 'n')] || 0) + 1; } }
      for (const a of m.athletes) if (!Number.isFinite(a.pos.x + a.up.x + a.fwd.x + a.vel.x)) { console.error('NaN', id, a.i, n); process.exit(1); }
    }
    T.ms += performance.now() - t0; T.simT += n / 60; T.games++; T.over += m.over ? 1 : 0; T.scores.push(m.score.map((x) => Math.round(x)).join('-'));
  }
  if (T.over < T.games) bad++;
  const e = T.ev, pick = ['throw', 'catch', 'drop', 'swat', 'pick', 'tackle', 'td', 'void', 'fumble', 'jump', 'dive', 'pad', 'smash', 'crack', 'clothesline', 'ability', 'loose', 'recover'];
  console.log(`${id.padEnd(9)} ${md} ${T.over}/${T.games} done  ${T.scores.join(' ')}  ${(T.simT / T.games).toFixed(0)}s/game  ${(T.simT * 1000 / T.ms).toFixed(0)}x realtime  plays ${(T.plays / T.games).toFixed(1)} avg gain ${(T.gain / T.plays).toFixed(1)}`);
  console.log('   ' + pick.filter((k) => e[k]).map((k) => `${k} ${(e[k] / T.games).toFixed(1)}`).join('  '));
  console.log('   ' + Object.keys(e).filter((k) => k[0] === '>').map((k) => `${k.slice(1)} ${(e[k] / T.games).toFixed(1)}`).join('  '));
}
process.exit(bad ? 1 : 0);
