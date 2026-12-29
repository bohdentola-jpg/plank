// Three short challenges a day, the same for everyone on that date.
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const rng = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9 | 0; let t = Math.imul(h ^ (h >>> 13), 3266489909); t ^= t >>> 16; return (t >>> 0) / 4294967296; }; };
const theirs = (e, me) => e.t !== me && e.type === 'goal', BLK = ['block', 'intercept', 'handblock'];
/** judge(event, track, game) -> true (done), false (failed) or null (keep playing) */
export const KINDS = {
  comeback: { n: 'Comeback', d: 'Down one with 45 seconds left. You receive. Win it.', clock: 45, score: [2, 3], nextO: 0, judge: (e, t, g) => (e.type === 'final' ? g.m.score[0] > g.m.score[1] : null) },
  hold: { n: 'Hold on', d: 'Up one with 40 seconds left and they receive. Win it.', clock: 40, score: [3, 2], nextO: 1, judge: (e, t, g) => (e.type === 'final' ? g.m.score[0] > g.m.score[1] : null) },
  sprint: { n: 'Beat the horn', d: 'Score before 35 seconds run out.', clock: 35, nextO: 0, judge: (e, t, g) => (e.type === 'goal' ? e.t === g.me : e.type === 'ot' || e.type === 'final' ? false : null) },
  stop: { n: 'Get it back', d: 'Block a throw before they score.', nextO: 1, judge: (e, t, g) => (BLK.includes(e.type) && e.t === g.me ? true : theirs(e, g.me) ? false : null) },
  perfect: { n: 'Clean hands', d: 'Throw five perfect releases before they score.', nextO: 0, note: (t) => (t.perfect ? `${t.perfect} of 5 perfect` : ''), judge: (e, t, g) => (t.perfect >= 5 ? true : theirs(e, g.me) ? false : null) },
  huck: { n: 'Go long', d: 'Complete a throw of 35 yards or more before they score.', nextO: 0, judge: (e, t, g) => ((e.type === 'catch' && e.t === g.me && e.dist >= 35) ? true : theirs(e, g.me) ? false : null) },
  hammer: { n: 'Hammer time', d: 'Complete a hammer before they score.', nextO: 0, judge: (e, t, g) => (e.type === 'catch' && e.t === g.me && g.lastK === 'ham' && t.streak ? true : theirs(e, g.me) ? false : null) },
  streak: { n: 'Keep it moving', d: 'Complete eight passes in a row.', nextO: 0, note: (t) => (t.streak ? `${t.streak} in a row` : ''), judge: (e, t, g) => (t.best >= 8 ? true : theirs(e, g.me) ? false : null) },
};
export function daily(teams, day = today()) {
  const r = rng(day), K = Object.keys(KINDS), out = []; while (out.length < 3) { const k = K.splice((r() * K.length) | 0, 1)[0]; const A = teams[(r() * teams.length) | 0]; let B; do B = teams[(r() * teams.length) | 0]; while (B === A); out.push({ k, ...KINDS[k], us: A.id, them: B.id, time: ['day', 'dusk', 'night'][(r() * 3) | 0], wx: r() < .75 ? 'clear' : r() < .5 ? 'windy' : 'rain' }); } return out;
}
