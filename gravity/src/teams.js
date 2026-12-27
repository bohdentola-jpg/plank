// People: abilities, attributes, name generation, the league's teams, and the shop's gear.
import { rng } from './util.js';

export const ABILITIES = {
  burner: { name: 'Afterburner', cd: 11, dur: 1.6, col: '#ff7a1a', desc: 'An explosive burst of speed that leaves a trail of fire.' },
  ghost: { name: 'Ghost', cd: 11, dur: 1.0, col: '#a8f0ff', desc: 'Cannot be tackled for one second.' },
  titan: { name: 'Titan', cd: 14, dur: 2.6, col: '#ff3b3b', desc: 'Smash straight through defenders and walls.' },
  sling: { name: 'Slingshot', cd: 14, dur: 0, col: '#ffd84a', desc: 'Launch the teammate carrying the ball toward the end zone.' },
  magnet: { name: 'Magnet', cd: 10, dur: 1.8, col: '#ff4fd8', desc: 'Pull a nearby airborne ball into your hands.' },
  rewind: { name: 'Rewind', cd: 13, dur: 0, col: '#7dff8a', desc: 'Snap back to where you were three seconds ago.' },
};
export const ABILITY_IDS = Object.keys(ABILITIES);

const FIRST = ['Juno', 'Tavi', 'Rook', 'Marlo', 'Kess', 'Dax', 'Imani', 'Oso', 'Wren', 'Bex', 'Teo', 'Nadia', 'Quill', 'Soren', 'Pia', 'Mack', 'Ines', 'Cato', 'Yuki', 'Dre', 'Lark', 'Abel', 'Zora', 'Finn', 'Noor', 'Gus', 'Remy', 'Tova', 'Ike', 'Sable'];
const LAST = ['Okafor', 'Vance', 'Lindqvist', 'Reyes', 'Tanaka', 'Boone', 'Adeyemi', 'Castellan', 'Petrov', 'Hale', 'Moreau', 'Singh', 'Whitlock', 'Duarte', 'Kowalski', 'Nakoa', 'Farrow', 'Ibarra', 'Stone', 'Mbeki', 'Calloway', 'Ruiz', 'Thorne', 'Osei', 'Lund', 'Barrow', 'Quist', 'Amari', 'Drake', 'Velez'];
export const SKINS = ['#f1c7a3', '#d9a077', '#b97a50', '#8d5a3a', '#6b4129', '#4d2f20'];
export const HAIRS = ['#1d1512', '#3b2416', '#7a4a22', '#c9954a', '#b8352a', '#e8e6f0', '#3fc6d8', '#ff5fae'];

export function makeAthlete(r, q = 50, o = {}) {
  const v = () => Math.round(Math.max(20, Math.min(99, q + r.range(-12, 12))));
  return {
    id: o.id || 'p' + Math.floor(r() * 1e9).toString(36),
    name: o.name || r.pick(FIRST) + ' ' + r.pick(LAST), num: o.num ?? r.int(1, 99),
    ability: o.ability || r.pick(ABILITY_IDS),
    spd: o.spd ?? v(), pow: o.pow ?? v(), hnd: o.hnd ?? v(), arm: o.arm ?? v(),
    size: o.size ?? r.range(0, 1), skin: o.skin || r.pick(SKINS), hair: o.hair ?? r.int(0, 3), hairCol: o.hairCol || r.pick(HAIRS),
  };
}
export const overall = (a) => Math.round((a.spd + a.pow + a.hnd + a.arm) / 4);

function squad(seed, q, abil, names = []) {
  const r = rng(seed);
  return abil.map((ab, i) => makeAthlete(r, q, {
    id: `t${seed}_${i}`, ability: ab, name: names[i], num: names[i] ? [1, 7, 12, 88, 99][i] : undefined,
    size: i === 1 ? 0.95 : r.range(0.1, 0.75), arm: i === 0 ? q + 8 : undefined, pow: i === 1 ? Math.min(99, q + 12) : undefined,
  }));
}

// uniform: a jersey/helmet, b trim, c pants, v visor tint
const T = (id, name, city, uni, seed, q, abil, names, line) => ({ id, name, city, uni, q, roster: squad(seed, q, abil, names), line });
export const TEAMS = {
  slabs: T('slabs', 'Slab City', 'The Slabs', { a: '#ff7a2f', b: '#1fd0c4', c: '#26304a', v: '#6ff0ff', crest: 0 }, 11, 52, ['burner', 'titan', 'magnet', 'sling', 'ghost'], [], 'Nobody asked us. We came anyway.'),
  rats: T('rats', 'Alley Rats', 'The Slabs', { a: '#6f7b52', b: '#e6d34a', c: '#3a3a3a', v: '#e6d34a', crest: 0 }, 21, 38, ['burner', 'titan', 'magnet', 'ghost', 'sling'], ['Pike Doolan'], 'This is our lot. You are parked in it.'),
  halogen: T('halogen', 'Halogen', 'Neon Row', { a: '#ff2f92', b: '#28e0ff', c: '#1a1636', v: '#28e0ff', crest: 1 }, 31, 48, ['sling', 'titan', 'burner', 'burner', 'magnet'], ['Coco Vantage'], 'Try not to look down. Or do. It helps us.'),
  dust: T('dust', 'Dustline Express', 'Dustline', { a: '#c23b22', b: '#f3e3c0', c: '#4a2f22', v: '#ffc46b', crest: 3 }, 41, 54, ['burner', 'titan', 'titan', 'burner', 'ghost'], ['Hollis Crane'], 'The train does not stop for the score.'),
  vostok: T('vostok', 'Vostok Icebreakers', 'Vostok Lake', { a: '#e9f6ff', b: '#2b6bd8', c: '#2b6bd8', v: '#9fe8ff', crest: 0 }, 51, 59, ['titan', 'titan', 'magnet', 'ghost', 'titan'], ['Anneke Frost'], 'We grew up on this ice. You will grow old on it.'),
  pell: T('pell', 'Pell Wanderers', 'Pell', { a: '#2fae74', b: '#ffe08a', c: '#f4efe0', v: '#ffe08a', crest: 1 }, 61, 64, ['sling', 'ghost', 'burner', 'magnet', 'rewind'], ['Odalys Pell'], 'Run far enough from us and you will meet us again.'),
  lagrange: T('lagrange', 'Lagrange Drift', 'Lagrange Four', { a: '#6d56e8', b: '#c8ff5a', c: '#23204a', v: '#c8ff5a', crest: 2 }, 71, 69, ['magnet', 'rewind', 'sling', 'burner', 'ghost'], ['Tycho Bloom'], 'Falling is just flying with a grudge.'),
  umbra: T('umbra', 'Umbra', 'Umbra', { a: '#16181f', b: '#46ffd2', c: '#0d0e13', v: '#46ffd2', crest: 1 }, 81, 74, ['ghost', 'titan', 'ghost', 'magnet', 'ghost'], ['Nil'], '...'),
  horizon: T('horizon', 'Event Horizon', 'Event Horizon', { a: '#ff5a24', b: '#2a1020', c: '#2a1020', v: '#ffb27a', crest: 3 }, 91, 79, ['rewind', 'titan', 'burner', 'sling', 'rewind'], ['Maren Voss'], 'Everything falls. We just learned the schedule.'),
  mantle: T('mantle', 'Mantle City Forge', 'Mantle City', { a: '#a8321e', b: '#ffc23a', c: '#ffc23a', v: '#ff8a3a', crest: 3 }, 101, 84, ['titan', 'titan', 'burner', 'sling', 'magnet'], ['Bram Okoro'], 'Look up. That is us, coming down.'),
  kings: T('kings', 'Orbital Kings', 'Deep Orbit', { a: '#f4f2ea', b: '#d9a92e', c: '#1b1d2b', v: '#d9a92e', crest: 2 }, 111, 91, ['sling', 'titan', 'burner', 'ghost', 'rewind'], ['Vex Marlow', 'Atlas Roe', 'Sunday Achebe', 'Lio Kestrel', 'Ophir Dane'], 'Ten straight titles. You are a nice story.'),
};
export const LEAGUE_IDS = ['halogen', 'dust', 'vostok', 'pell', 'lagrange', 'umbra', 'horizon', 'mantle', 'kings'];
export const GAUNTLET = [
  ['rats', 'lot'], ['halogen', 'neon'], ['dust', 'overdrive'], ['vostok', 'frost'], ['pell', 'marble'],
  ['lagrange', 'zero'], ['umbra', 'blackout'], ['horizon', 'collapse'], ['mantle', 'core'], ['kings', 'zenith'],
];

/** A bench-quality 3v3 crew for pickup games. */
export function pickupCrew(seed, q) {
  const r = rng(seed);
  const cols = [['#8a5cf0', '#ffd23f'], ['#e04f5f', '#f7f3e8'], ['#2f9e8f', '#ff9a3c'], ['#d8d34a', '#33415c'], ['#5a86ff', '#ff6fb5'], ['#f08a3c', '#2b2b3a']];
  const [a, b] = r.pick(cols);
  const roster = [0, 1, 2, 3, 4].map(() => makeAthlete(r, q));
  const nm = r.pick(['Curb Kings', 'Night Shift', 'Loose Bolts', 'Corner Store', 'Third Rail', 'Porch Lights', 'Low Orbit', 'Bus Route 9', 'Wet Paint', 'Fire Escape']);
  return { id: 'pick' + seed, name: nm, city: 'Pickup', uni: { a, b, c: '#2c2f3c', v: b, crest: 0 }, q, roster, line: 'First to three. Loser buys noodles.' };
}

/** Shop stock. type: helmet | cleats | uniform | celebration */
export const GEAR = [
  { id: 'h0', type: 'helmet', name: 'Hand-me-down', cost: 0, crest: 0 },
  { id: 'h1', type: 'helmet', name: 'Razor fin', cost: 300, crest: 1 },
  { id: 'h2', type: 'helmet', name: 'Saint halo', cost: 900, crest: 2 },
  { id: 'h3', type: 'helmet', name: 'Ram horns', cost: 650, crest: 3 },
  { id: 'c0', type: 'cleats', name: 'Taped trainers', cost: 0, col: '#e8e4da' },
  { id: 'c1', type: 'cleats', name: 'Wall grips', cost: 250, col: '#c8ff3f', spd: 2 },
  { id: 'c2', type: 'cleats', name: 'Hot soles', cost: 700, col: '#ff5a2a', spd: 4 },
  { id: 'c3', type: 'cleats', name: 'Zero-drag', cost: 1500, col: '#5af0ff', spd: 6 },
  { id: 'u0', type: 'uniform', name: 'Slab orange', cost: 0, uni: { a: '#ff7a2f', b: '#1fd0c4', c: '#26304a', v: '#6ff0ff' } },
  { id: 'u1', type: 'uniform', name: 'Concrete rose', cost: 350, uni: { a: '#ff9fc0', b: '#8c2f4f', c: '#f7ece8', v: '#ffd0de' } },
  { id: 'u2', type: 'uniform', name: 'Deep field', cost: 600, uni: { a: '#1f2b7a', b: '#ffcf3f', c: '#e9e6da', v: '#ffcf3f' } },
  { id: 'u3', type: 'uniform', name: 'Chrome tide', cost: 1100, uni: { a: '#cfd8e2', b: '#1fb8ff', c: '#22304a', v: '#1fb8ff' } },
  { id: 'u4', type: 'uniform', name: 'Solar flare', cost: 1800, uni: { a: '#ffd21f', b: '#ff3b1f', c: '#2b0f14', v: '#ff6a2a' } },
  { id: 'd0', type: 'celebration', name: 'Spike it', cost: 0, anim: 0 },
  { id: 'd1', type: 'celebration', name: 'Backflip', cost: 250, anim: 1 },
  { id: 'd2', type: 'celebration', name: 'The robot', cost: 400, anim: 2 },
  { id: 'd3', type: 'celebration', name: 'Levitate', cost: 900, anim: 3 },
];
export const gear = (id) => GEAR.find((g) => g.id === id);

export const CLUB_ITEMS = [
  { id: 'rug', name: 'Rug that ties it together', cost: 80 },
  { id: 'couch', name: 'Three-legged couch', cost: 150 },
  { id: 'neonsign', name: 'Neon team sign', cost: 300 },
  { id: 'arcade', name: 'Arcade cabinet', cost: 450 },
  { id: 'holo', name: 'Holo planning table', cost: 800 },
  { id: 'trophies', name: 'Trophy wall', cost: 600 },
  { id: 'window', name: 'Panoramic window', cost: 1200 },
];
export const STADIUM_LEVELS = [
  { name: 'The Lot', cap: 40, cost: 0, desc: 'Cracked concrete and whoever is on the fire escape.' },
  { name: 'Bleachers', cap: 900, cost: 500, fans: 300, desc: 'Real seats. Some of them match.' },
  { name: 'Turf and lights', cap: 6000, cost: 1500, fans: 2500, desc: 'Actual turf. You can fall on it.' },
  { name: 'The Bowl', cap: 32000, cost: 4000, fans: 12000, desc: 'Two full tiers and a scoreboard you can see from orbit.' },
];
