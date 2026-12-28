export const ATTR = ['spd', 'agi', 'jmp', 'sta', 'bh', 'fh', 'ovh', 'pow', 'cat', 'lay', 'dfn', 'mrk', 'iq'];
export const ATTR_NAME = { spd: 'Speed', agi: 'Agility', jmp: 'Jumping', sta: 'Stamina', bh: 'Backhand', fh: 'Forehand', ovh: 'Overheads', pow: 'Huck Power', cat: 'Hands', lay: 'Layouts', dfn: 'Defense', mrk: 'Marking', iq: 'Field IQ' };
const W = { H: [.06, .10, .03, .05, .17, .17, .05, .12, .08, .03, .05, .04, .05], C: [.15, .11, .12, .06, .05, .05, .02, .06, .15, .07, .08, .03, .05] };
export const ovr = (p) => Math.round(p.a.reduce((s, v, i) => s + v * W[p.r][i], 0));
const WD = [.14, .13, .10, .08, .02, .02, 0, .02, .05, .10, .22, .07, .05];
export const dovr = (p) => p.a.reduce((s, v, i) => s + v * WD[i], 0);
export const oovr = (p) => p.a.reduce((s, v, i) => s + v * W[p.r][i], 0);
/** Default lines: 7 for offense, 7 for defense, honouring real O/D-line usage. */
export function defaultLines(players) {
  const pick = (score, nH) => { const s = [...players].sort((a, b) => score(b) - score(a)); const H = s.filter((p) => p.r === 'H').slice(0, nH), C = s.filter((p) => p.r === 'C').slice(0, 7 - H.length); const L = [...H, ...C]; for (const p of s) { if (L.length >= 7) break; if (!L.includes(p)) L.push(p); } return L.map((p) => p.i); };
  const O = pick((p) => oovr(p) + (p.ln === 'O' ? 6 : 0), 3); return { O, D: pick((p) => dovr(p) + (p.ln === 'D' ? 7 : 0) - (O.includes(p.i) ? 9 : 0), 3) };
}
export function teamOvr(t) {
  const by = Object.fromEntries(t.players.map((p) => [p.i, p])); const L = t.lines || defaultLines(t.players);
  const avg = (ids, f) => ids.reduce((s, i) => s + (by[i] ? f(by[i]) : 55), 0) / 7; const o = avg(L.O, oovr), d = avg(L.D, dovr) + 3; return { o: Math.round(o), d: Math.round(d), all: Math.round(o * .55 + d * .45) };
}
