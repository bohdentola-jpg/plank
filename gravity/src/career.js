// Road to Glory: the save, the story, the economy.
import { TEAMS, LEAGUE_IDS, makeAthlete, gear, STADIUM_LEVELS, pickupCrew } from './teams.js';
import { rng, clamp } from './util.js';

const KEY = 'gravity-league-v1';
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window: play on without saving */ } } };
export const loadCareer = () => store.get(KEY);
export const saveCareer = (c) => store.set(KEY, c);
export const dropCareer = () => { try { localStorage.removeItem(KEY); } catch { /* nothing to drop */ } };
export const loadOpts = () => ({ sfx: 0.8, music: 0.45, sens: 1, invert: false, hints: true, replays: true, ...(store.get('gravity-opts') || {}) });
export const saveOpts = (o) => store.set('gravity-opts', o);
export const records = { get: () => store.get('gravity-records') || {}, set: (r) => store.set('gravity-records', r) };

export function newCareer(hero) {
  const r = rng(77);
  const h = makeAthlete(r, 48, { ...hero, id: 'hero', spd: 58, pow: 44, hnd: 54, arm: 56, size: 0.4 });
  return {
    v: 1, team: hero.team || 'Slab City', hero: h, cash: 60, fans: 12, stage: 0, league: 0, home: 0,
    roster: [h, makeAthlete(r, 44, { id: 'dez', name: 'Dez Okafor', num: 72, ability: 'titan', size: 0.95, pow: 66, spd: 38, skin: '#6b4129', hair: 0, hairCol: '#1d1512' }), makeAthlete(r, 46, { id: 'mina', name: 'Mina Reyes', num: 11, ability: 'magnet', hnd: 64, size: 0.15, skin: '#d9a077', hair: 3, hairCol: '#3b2416' })],
    line: ['hero', 'dez', 'mina'], own: ['h0', 'c0', 'u0', 'd0'], eq: { helmet: 'h0', cleats: 'c0', uniform: 'u0', celebration: 'd0' },
    club: [], wall: '#5a4a8a', heat: {}, wins: 0, losses: 0, pickups: 0, seed: 1, medals: {}, secrets: [], seen: {}, pass: 0,
  };
}

/** Recruits scattered around the city. `need`: fans, cash or a pickup win. */
export const RECRUITS = [
  { id: 'otis', name: 'Otis Vance', num: 54, ability: 'sling', q: 55, size: 0.9, skin: '#8d5a3a', hair: 1, hairCol: '#1d1512', need: { win: 1 }, line: 'I throw refrigerators for a living. You want in on that, beat my crew first.' },
  { id: 'yuki', name: 'Yuki Tanaka', num: 8, ability: 'ghost', q: 57, size: 0.1, skin: '#f1c7a3', hair: 2, hairCol: '#ff5fae', need: { cash: 120 }, line: 'I owe a guy for a hoverboard. Cover it and I am yours all season.' },
  { id: 'cato', name: 'Cato Lindqvist', num: 21, ability: 'burner', q: 62, size: 0.3, skin: '#b97a50', hair: 0, hairCol: '#c9954a', need: { fans: 300 }, line: 'I only run where people are watching. Come back when you have a crowd.' },
  { id: 'ines', name: 'Ines Duarte', num: 3, ability: 'rewind', q: 66, size: 0.25, skin: '#d9a077', hair: 3, hairCol: '#b8352a', need: { win: 1 }, line: 'I already know how this conversation ends. We play, and then I decide.' },
  { id: 'gus', name: 'Gus Barrow', num: 77, ability: 'titan', q: 70, size: 1, skin: '#4d2f20', hair: 0, hairCol: '#1d1512', need: { cash: 700 }, line: 'My last team folded. My appetite did not. Seven hundred covers the month.' },
  { id: 'noor', name: 'Noor Amari', num: 18, ability: 'sling', q: 75, size: 0.4, skin: '#b97a50', hair: 3, hairCol: '#1d1512', need: { fans: 9000 }, line: 'I retired. Nine thousand people chanting could un-retire me.' },
  { id: 'soren', name: 'Soren Quist', num: 40, ability: 'magnet', q: 80, size: 0.5, skin: '#f1c7a3', hair: 2, hairCol: '#e8e6f0', need: { win: 1 }, line: 'I played for the Kings for one week. Ask me why I left. After you win.' },
  { id: 'sable', name: 'Sable Thorne', num: 0, ability: 'ghost', q: 86, size: 0.35, skin: '#6b4129', hair: 1, hairCol: '#3fc6d8', need: { cash: 3000 }, line: 'You found me, which most people cannot. Three thousand, and I bring my own helmet.' },
];
export const recruitAthlete = (r) => makeAthlete(rng(r.id.length * 991 + r.num * 7 + 5), r.q, { ...r });

export const LEAGUE = [
  { team: 'halogen', stadium: 'neon', fans: 0, diff: 0.30, pay: 250, up: 380, pre: 'First league game. Halogen play on rooftops and they like it when you hesitate.' },
  { team: 'dust', stadium: 'overdrive', fans: 600, diff: 0.38, pay: 350, up: 900, pre: 'Overdrive runs at three hundred. Stay low when the gantries come through.' },
  { team: 'vostok', stadium: 'frost', fans: 1900, diff: 0.46, pay: 500, up: 1900, pre: 'The Icebreakers earned that name on opponents, not ice.' },
  { team: 'pell', stadium: 'marble', fans: 4500, diff: 0.55, pay: 700, up: 3400, pre: 'Off-world at last. On the Marble, a deep ball comes back around if nobody catches it.' },
  { team: 'lagrange', stadium: 'zero', fans: 9500, diff: 0.63, pay: 950, up: 6500, pre: 'Low gravity. Everyone looks slow until they do not come down.' },
  { team: 'umbra', stadium: 'blackout', fans: 18000, diff: 0.71, pay: 1300, up: 12000, pre: 'Umbra asked for the lights off. The league said yes. Watch the ball.' },
  { team: 'horizon', stadium: 'collapse', fans: 33000, diff: 0.79, pay: 1700, up: 22000, pre: 'The field is disappearing. Score early.' },
  { team: 'mantle', stadium: 'core', fans: 60000, diff: 0.87, pay: 2300, up: 40000, pre: 'The semi-final is inside a planet. Look up now and then.' },
  { team: 'kings', stadium: 'zenith', fans: 100000, diff: 0.97, pay: 10000, up: 100000, pre: 'The final. A hundred thousand people, and Vex Marlow, who has never lost here.' },
];

export function careerTeam(c, size = 5) {
  const u = gear(c.eq.uniform).uni, cl = gear(c.eq.cleats), cel = gear(c.eq.celebration).anim, uni = { ...u, crest: gear(c.eq.helmet).crest, boot: cl.col };
  const byId = Object.fromEntries(c.roster.map((a) => [a.id, a])), ids = [...c.line.filter((i) => byId[i]), ...c.roster.map((a) => a.id).filter((i) => !c.line.includes(i))];
  const list = ids.slice(0, Math.max(size, 3)).map((i) => ({ ...byId[i], spdBonus: cl.spd || 0, boot: cl.col, cel }));
  while (list.length < size) list.push({ ...pickupCrew(500 + list.length, 34).roster[list.length % 5], id: 'sub' + list.length, name: 'Kid from the block', boot: cl.col, cel });
  return { id: 'you', name: c.team, city: 'The Slabs', uni, roster: list, q: 50, line: '' };
}

export function objective(c) {
  if (c.stage === 0) return { poi: 'lot', text: 'Win a pickup game on The Lot' };
  if (c.stage === 1) return { poi: c.roster.some((a) => a.id === 'otis') ? 'r_yuki' : 'r_otis', text: `Fill out your five (${c.roster.length} of 5)` };
  if (c.stage === 2) return { poi: 'gate', text: 'Find the League Gate at the Spaceport' };
  if (c.league >= LEAGUE.length) return { poi: 'club', text: 'Champions. The city is yours' };
  const L = LEAGUE[c.league]; if (c.fans < L.fans) return { poi: 'lot', text: `Grow your crowd to ${L.fans.toLocaleString('en-US')} fans for the next game` };
  return { poi: 'gate', text: `League game ${c.league + 1} of 9: ${TEAMS[L.team].name}` };
}

export function checkStage(c) {
  const out = [];
  if (c.stage === 0 && c.pickups > 0) { c.stage = 1; out.push({ who: 'Dez Okafor', text: 'Three of us just beat the Rats. Imagine five. Otis hangs around by the Clubhouse and Yuki is over on Neon Row. The league only takes full teams.' }); }
  if (c.stage === 1 && c.roster.length >= 5) { c.stage = 2; out.push({ who: 'Mina Reyes', text: 'That is five. The League Gate is on the far side of the planet, at the Spaceport. Grab your board. It is quicker to go around than you think.' }); }
  return out;
}
const VEX = {
  1: 'You beat Halogen? Halogen lose to the wind. Enjoy the rooftops. The view stops there for people from the Slabs.',
  4: 'Four in a row. People have started asking me about you. I tell them I have never heard of you. I have started to hear of you.',
  7: 'I watched the Horizon game twice. You run like the ground owes you something. It is going to be good, beating you in front of everyone.',
  9: 'Ten years nobody made me run that hard. Take it. Keep it if you can. I will be back on the first day of the season.',
};

/** Apply a finished match. kind: pickup | recruit | league | home | secret */
export function settle(c, kind, won, m, info = {}) {
  const out = { cash: 0, fans: 0, notes: [], talk: [] }, st = m.stats[0], flair = st.air * 6 + st.td * 4 + st.ints * 5;
  if (kind === 'league') {
    const L = LEAGUE[info.idx], re = info.idx < c.league, heat = c.heat[L.team] || 0;
    if (won) { out.cash = Math.round(L.pay * (re ? 0.35 : 1) * (1 + heat * 0.15)); out.fans = Math.round(L.up * (re ? 0.12 : 1)) + flair; if (!re) { c.league++; for (const a of c.roster) for (const k of ['spd', 'pow', 'hnd', 'arm']) a[k] = Math.min(99, a[k] + (a.id === 'hero' ? 4 : 2)); out.notes.push('Everyone on your roster improved'); if (VEX[c.league]) out.talk.push({ who: 'Vex Marlow', text: VEX[c.league] }); } }
    else { out.cash = Math.round(L.pay * 0.15); out.fans = Math.round(flair); }
    c.heat[L.team] = Math.min(5, heat + 1); if (c.heat[L.team] === 2) out.notes.push(`${TEAMS[L.team].name} are now a rival. Rematches pay more`);
  } else if (kind === 'home') {
    const S = STADIUM_LEVELS[c.home], gate = Math.min(S.cap, Math.max(20, c.fans)); out.cash = Math.round((30 + gate * 0.055 + Math.sqrt(gate) * 3) * (won ? 1 : 0.5)); out.fans = Math.round((won ? 25 + gate * 0.12 : 6) + flair); out.notes.push(`${gate.toLocaleString('en-US')} through the gate`);
    if (info.team) c.heat[info.team] = Math.min(5, (c.heat[info.team] || 0) + 1);
  } else { const k = kind === 'secret' ? 3 : 1; out.cash = won ? Math.round((45 + c.league * 40) * k) : 10; out.fans = Math.round((won ? 22 + c.league * 40 : 4) * k + flair); if (won) c.pickups++; }
  c.cash += out.cash; c.fans += out.fans; won ? c.wins++ : c.losses++; c.seed++;
  out.talk.push(...checkStage(c)); saveCareer(c); return out;
}
export const pickupDiff = (c) => clamp(0.18 + c.league * 0.075, 0.15, 0.9);
