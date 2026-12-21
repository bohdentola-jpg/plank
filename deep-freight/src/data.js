// Deep Freight: all the numbers. Pure data + dice, no rendering, so tools/sim.mjs can balance it.
export const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const money = (n) => '$' + Math.round(n).toLocaleString('en-US');

export const CATS = { music: 'Music', toy: 'Toys', machine: 'Machines', art: 'Art', home: 'Household', odd: 'Oddities', sport: 'Sport' };

// id, name, category, kg, base value, fragile
const I = (id, name, cat, kg, val, fragile = false) => ({ id, name, cat, kg, val, fragile });
export const ITEMS = [
  I('lamp', 'Table lamp', 'home', 4, 35, true), I('toaster', 'Chrome toaster', 'home', 3, 25), I('kettle', 'Copper kettle', 'home', 2, 32),
  I('fridge', 'Bubble-top fridge', 'home', 62, 170), I('chair', 'Velvet armchair', 'home', 26, 85),
  I('tv', 'Old television', 'machine', 22, 75), I('radio', 'Kitchen radio', 'machine', 5, 55), I('typewriter', 'Typewriter', 'machine', 9, 95),
  I('computer', 'Beige computer', 'machine', 12, 85), I('phone', 'Rotary phone', 'machine', 2, 45), I('anvil', 'Anvil', 'machine', 70, 90),
  I('guitar', 'Red guitar', 'music', 4, 120), I('drum', 'Marching drum', 'music', 9, 90), I('trumpet', 'Trumpet', 'music', 2, 110),
  I('piano', 'Upright piano', 'music', 88, 430), I('jukebox', 'Jukebox', 'music', 75, 520),
  I('globe', 'Desk globe', 'art', 5, 75), I('vase', 'Blue vase', 'art', 3, 130, true), I('bust', 'Marble bust', 'art', 38, 260),
  I('painting', 'Someone’s ancestor', 'art', 6, 190), I('clock', 'Grandfather clock', 'art', 40, 300),
  I('teddy', 'Teddy bear', 'toy', 1, 30), I('robot', 'Tin robot', 'toy', 3, 140), I('duck', 'Very large duck', 'toy', 6, 60),
  I('rocket', 'Coin-op rocket', 'toy', 55, 340), I('arcade', 'Arcade cabinet', 'toy', 68, 380), I('gumball', 'Gumball machine', 'toy', 14, 110, true),
  I('dino', 'Dinosaur skull', 'odd', 34, 480), I('plant', 'Plant with teeth', 'odd', 7, 90, true), I('fish', 'Bowl, one fish', 'odd', 5, 150, true),
  I('crystal', 'Humming crystal', 'odd', 11, 280), I('idol', 'Smug idol', 'odd', 18, 600), I('helmet', 'Diving helmet', 'odd', 16, 290),
  I('gnome', 'Garden gnome', 'odd', 5, 65), I('moonrock', 'Moon rock', 'odd', 24, 700),
  I('bowling', 'Bowling ball', 'sport', 7, 35), I('trophy', 'Second-place cup', 'sport', 4, 150), I('surfboard', 'Surfboard', 'sport', 6, 100),
  I('barbell', 'Barbell', 'sport', 45, 70), I('key', 'The Master Key', 'odd', 3, 9000),
];
export const ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
export const SEALED = {
  box: { id: 'box', name: 'Taped-up box', kg: 9, luck: 1, mult: 1.1, hint: 40, hi: 260 },
  trunk: { id: 'trunk', name: 'Locked trunk', kg: 24, luck: 2.2, mult: 1.7, hint: 90, hi: 900 },
  safe: { id: 'safe', name: 'Shut safe', kg: 58, luck: 5, mult: 2.8, hint: 200, hi: 2500 },
};
export const FINISH = {
  plain: { name: '', mult: 1 }, mint: { name: 'Mint', mult: 1.7 }, gold: { name: 'Solid gold', mult: 4 }, glitch: { name: 'Impossible', mult: 8 },
};

export const THEMES = {
  laundry: { name: 'Laundromat', wall: '#f2b8b0', low: '#2f8f83', floor: ['check', '#f6efe2', '#2f8f83'], fog: '#d99a94', light: '#fff1dc', cats: ['home', 'toy'], from: 1 },
  office: { name: 'Lost Office', wall: '#d9c89a', low: '#7d6a3f', floor: ['carpet', '#6d7f6a', '#5d6f5b'], fog: '#b5a677', light: '#f7ffdc', cats: ['machine'], from: 1 },
  hotel: { name: 'Hotel Corridor', wall: '#c9653f', low: '#5a1f2b', floor: ['diamond', '#8c2436', '#e0a34a'], fog: '#6d2a2a', light: '#ffc98a', cats: ['home', 'art'], from: 2 },
  arcade: { name: 'Arcade', wall: '#3b2a78', low: '#e2467c', floor: ['confetti', '#231a4a', '#e2467c'], fog: '#2c1c58', light: '#d79bff', cats: ['toy', 'machine'], from: 4 },
  greenhouse: { name: 'Greenhouse', wall: '#a9cf8a', low: '#3f6b35', floor: ['tile', '#b98a5e', '#9c7049'], fog: '#8db977', light: '#f6ffd0', cats: ['odd', 'home'], from: 4 },
  theatre: { name: 'Theatre', wall: '#a3202c', low: '#3c0d14', floor: ['wood', '#8a5630', '#74451f'], fog: '#4a1014', light: '#ffd9a0', cats: ['music'], from: 6 },
  pool: { name: 'Flooded Pool', wall: '#8ed6d4', low: '#1b7f96', floor: ['tile', '#d8f3ee', '#86cfd0'], fog: '#4fb0b7', light: '#e2fffb', cats: ['sport', 'odd'], from: 8, water: true },
  cold: { name: 'Cold Storage', wall: '#dfeaf2', low: '#8fb2cc', floor: ['tile', '#c4d6e2', '#a9c0d0'], fog: '#cfdfea', light: '#eef8ff', cats: ['machine', 'home', 'odd'], from: 10 },
  museum: { name: 'Museum', wall: '#efe4cf', low: '#8a3b2a', floor: ['diamond', '#d8c8ab', '#54433a'], fog: '#b9a888', light: '#fff0d0', cats: ['art', 'odd'], from: 12 },
  moon: { name: 'Moon Room', wall: '#1b1b22', low: '#30303a', floor: ['dust', '#a5a3a0', '#8c8a88'], fog: '#15151b', light: '#ffffff', cats: ['odd'], from: 16, grav: 0.2 },
  vault: { name: 'Vault', wall: '#8d959c', low: '#c08c2e', floor: ['tile', '#5d656c', '#4c5359'], fog: '#5a6168', light: '#ffe6ae', cats: ['art', 'odd', 'sport'], from: 20 },
  bottom: { name: 'The Bottom', wall: '#d9a43a', low: '#8f1d2c', floor: ['check', '#f7edd2', '#1c1716'], fog: '#c98d2d', light: '#fff0c0', cats: ['odd', 'art'], from: 999 },
};
export const BOTTOM = 60;

export const UPGRADES = {
  cable: { name: 'Thicker cable', desc: (l) => `Carry ${capacity({ cable: l })} kg safely`, cost: 500, max: 10 },
  doors: { name: 'Lazy doors', desc: (l) => `Doors stay open ${l * 3} s longer`, cost: 450, max: 6 },
  battery: { name: 'Bigger battery', desc: (l) => `${stops({ battery: l })} stops a shift`, cost: 900, max: 4 },
  boots: { name: 'Running boots', desc: (l) => `Move ${l * 8}% faster`, cost: 350, max: 6 },
  arms: { name: 'Bigger arms', desc: (l) => `Throw ${l * 14}% harder, lug better`, cost: 350, max: 6 },
  lamp: { name: 'Head torch', desc: (l) => `Torch reaches ${10 + l * 5} m`, cost: 250, max: 4 },
  eye: { name: 'Appraiser’s eye', desc: (l) => ['Guess wildly', 'Tighter price guesses', 'Exact prices', 'Best item on a floor glows'][l], cost: 600, max: 3 },
};
export const upCost = (id, lvl) => Math.round(UPGRADES[id].cost * Math.pow(1.75, lvl) / 10) * 10;
export const capacity = (u) => 130 + (u.cable || 0) * 35;
export const stops = (u) => 4 + (u.battery || 0);
export const doorTime = (depth, u) => Math.round(Math.max(17, 34 - depth * 0.35)) + (u.doors || 0) * 3;
export const lootMult = (depth) => 1 + depth * 0.06;
export const rentFor = (cycle) => Math.round(4000 * Math.pow(1.52, cycle) / 100) * 100;
export const snapRisk = (kg, cap) => (kg <= cap ? 0 : clamp(0.12 + (kg / cap - 1) * 1.6, 0.12, 0.95));

export function rollItem(depth, theme, luck = 1) {
  const cats = THEMES[theme]?.cats || [];
  const pool = ITEMS.filter((i) => i.id !== 'key' && (i.id !== 'moonrock' || theme === 'moon' || luck > 3));
  const tilt = 0.85 - Math.min(0.55, depth * 0.012) - (luck - 1) * 0.16;   // deeper and luckier leans expensive
  const w = pool.map((i) => Math.pow(i.val, -tilt) * (cats.includes(i.cat) ? 4 : 1));
  let r = rnd(w.reduce((a, b) => a + b, 0)), k = 0;
  while ((r -= w[k]) > 0 && k < w.length - 1) k++;
  return makeItem(pool[k].id, depth, luck);
}
export function makeItem(id, depth, luck = 1) {
  const d = ITEM[id], r = Math.random() / luck;
  const finish = id === 'key' ? 'plain' : r < 0.004 + depth * 0.0002 ? 'glitch' : r < 0.02 + depth * 0.0008 ? 'gold' : r < 0.13 ? 'mint' : 'plain';
  const value = Math.round(d.val * lootMult(depth) * rnd(0.75, 1.3) * FINISH[finish].mult);
  return { ...d, finish, value, guess: rnd(0.8, 1.25), broken: false };
}
export function rollLoot(depth, theme) {
  const n = 9 + Math.min(4, Math.floor(depth / 8)), out = [];
  for (let i = 0; i < n; i++) {
    const r = Math.random();
    const s = r < 0.012 + depth * 0.0015 ? 'safe' : r < 0.06 + depth * 0.002 ? 'trunk' : r < 0.2 ? 'box' : null;
    if (s) { const S = SEALED[s]; out.push({ ...S, sealed: true, depth, theme, finish: 'plain', cat: null, value: Math.round((S.hint + S.hi) / 2.8 * lootMult(depth)) }); }
    else out.push(rollItem(depth, theme));
  }
  if (depth >= BOTTOM) out[0] = makeItem('key', 0);
  return out;
}
export function openSealed(c) {
  const it = rollItem(c.depth, c.theme, SEALED[c.id].luck);
  it.value = Math.round(it.value * SEALED[c.id].mult);
  return it;
}
export function label(it) { return (FINISH[it.finish].name ? FINISH[it.finish].name + ' ' + it.name.toLowerCase() : it.name) + (it.broken ? ' (broken)' : ''); }
export function priceRange(it, eye = 0) {
  if (it.sealed) { const m = lootMult(it.depth); return `${money(it.hint * m)} to ${money(it.hi * m)}?`; }
  if (eye >= 2 || it.id === 'key') return money(it.value);
  const s = eye ? 0.15 : 0.45, m = it.value * (1 + (it.guess - 1) * s), r = (v) => money(v < 100 ? Math.round(v / 5) * 5 : Math.round(v / 10) * 10);
  return `${r(m * (1 - s))} to ${r(m * (1 + s))}`;
}

// Next-floor choices: a small step, a stride and a plunge.
export function floorChoices(depth) {
  const out = [], used = new Set();
  for (const [a, b] of [[1, 2], [3, 5], [6, 9]]) {
    const d = Math.min(BOTTOM, depth + Math.floor(rnd(a, b + 1)));
    if (d <= depth || out.some((o) => o.depth === d)) continue;
    const ok = Object.keys(THEMES).filter((t) => THEMES[t].from <= d && !used.has(t));
    const theme = d === BOTTOM ? 'bottom' : pick(ok);
    used.add(theme);
    const T = THEMES[theme], chance = d < 4 ? 0 : clamp(0.2 + d * 0.014, 0, 0.85);
    out.push({ depth: d, theme, dark: d > 2 && theme !== 'bottom' && Math.random() < 0.12 + d * 0.006,
      tenants: Math.random() < chance ? (d > 25 && Math.random() < 0.5 ? 2 : 1) : 0, water: !!T.water, moon: !!T.grav });
  }
  return out;
}

export const BUYERS = [
  { who: 'A nervous collector', say: 'Is it real? It looks real. Is it?', start: 1.15, step: 0.25, walk: [0.18, 0.4, 0.65, 0.85] },
  { who: 'Your rich aunt', say: 'Darling, it would look dreadful in my hall. I must have it.', start: 1.1, step: 0.45, walk: [0.12, 0.25, 0.42, 0.6, 0.8] },
  { who: 'A bargain hunter', say: 'I saw one of these for half that. Somewhere.', start: 0.9, step: 0.3, walk: [0.06, 0.15, 0.28, 0.45, 0.65, 0.85] },
  { who: 'An obsessive', say: 'I have been looking for this for eleven years.', start: 1.4, step: 0.6, walk: [0.28, 0.5, 0.72, 0.9] },
  { who: 'A man in a hurry', say: 'Double-parked. Name a price.', start: 1.3, step: 0.4, walk: [0.35, 0.6, 0.85] },
];
export const newRun = () => ({ day: 1, cycle: 0, cash: 0, up: {}, wanted: pick(Object.keys(CATS)) });
