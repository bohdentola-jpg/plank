// One UFA season: schedule, weekly sims, standings, playoffs, league leaders.
import { quickSim, clone } from '../league.js';
export const DIVS = ['East', 'Central', 'South', 'West'];
export function newSeason(L, year, flip) { return { year, week: 1, rec: Object.fromEntries(L.teams.map((t) => [t.id, { w: 0, l: 0, pf: 0, pa: 0 }])), g: L.games.filter((x) => x[0] <= 13).map((x) => (flip ? { w: x[0], h: x[2], a: x[1] } : { w: x[0], h: x[1], a: x[2] })), po: null, st: {}, champ: null }; }
export const LAST = 13;
export const games = (S) => (S.po ? S.po.g.filter((g) => g.r === S.po.r) : S.g.filter((g) => g.w === S.week));
export const myGame = (S, id) => games(S).find((g) => (g.h === id || g.a === id) && g.hs == null) || null;
export const rname = (r) => ['Division finals', 'Semifinals', 'UFA Championship'][r];
export const weekName = (S) => (S.champ ? 'Season over' : S.po ? rname(S.po.r) : `Week ${S.week}`);
export const upcoming = (S, id) => S.g.filter((g) => g.hs == null && (g.h === id || g.a === id));
const pct = (r) => (r.w + r.l ? r.w / (r.w + r.l) : 0);
export function standings(S, L, div) { return L.teams.filter((t) => !div || t.div === div).sort((a, b) => pct(S.rec[b.id]) - pct(S.rec[a.id]) || (S.rec[b.id].pf - S.rec[b.id].pa) - (S.rec[a.id].pf - S.rec[a.id].pa)); }
export function record(S, g, res, H, A) {
  g.hs = res.score[0]; g.as = res.score[1]; if (!S.po) { const h = S.rec[g.h], a = S.rec[g.a]; h.pf += g.hs; h.pa += g.as; a.pf += g.as; a.pa += g.hs; if (g.hs > g.as) { h.w++; a.l++; } else { a.w++; h.l++; } }
  const k = res.sim ? 1 : Math.min(4, Math.max(1, 40 / Math.max(6, g.hs + g.as))); for (const s of Object.values(res.stats || {})) { if (!s.Pts && !s.G) continue; const T = s.t ? A : H; const r = (S.st[s.i] ||= { i: s.i, t: T.id, n: 0, G: 0, A: 0, B: 0, T: 0, Y: 0 }); r.t = T.id; r.n++; r.G += s.G * k; r.A += s.A * k; r.B += s.B * k; r.T += (s.T + (s.D || 0)) * k; r.Y += (s.YT + s.YR) * k; }
}
/** Sim everything left this week, then advance. */
export function advance(S, by) {
  for (const g of games(S)) if (g.hs == null) record(S, g, quickSim(by[g.h], by[g.a]), by[g.h], by[g.a]); if (S.champ) return;
  if (S.po) { const w = games(S).map((g) => (g.hs > g.as ? g.h : g.a)); if (S.po.r === 2) { S.champ = w[0]; return; } S.po.r++; const seed = (x) => S.po.seed.indexOf(x); w.sort((a, b) => seed(a) - seed(b)); for (let i = 0; i < w.length / 2; i++) S.po.g.push({ r: S.po.r, h: w[i], a: w[w.length - 1 - i] }); return; }
  if (S.week < LAST) { S.week++; return; } const L = { teams: Object.values(by) }; const g = [], all = standings(S, L); for (const d of DIVS) { const s = standings(S, L, d); g.push({ r: 0, h: s[0].id, a: s[1].id }); } S.po = { r: 0, g, seed: all.map((t) => t.id) };
}
export const mvpV = (s) => s.G + s.A + s.B * 1.5 - s.T * .35 + s.Y / 160;
export const leaders = (S, k, n = 5) => Object.values(S.st).sort((a, b) => (k === 'mvp' ? mvpV(b) - mvpV(a) : b[k] - a[k])).slice(0, n);
export { clone };
