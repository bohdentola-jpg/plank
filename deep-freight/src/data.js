// Deep Freight: all the numbers. Pure data and dice, no rendering, so the rules can run anywhere.
export const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const money = (n) => '$' + Math.round(n).toLocaleString('en-US');

export const CATS = { music: 'Music', toy: 'Toys', machine: 'Machines', art: 'Art', home: 'Household', odd: 'Oddities', sport: 'Sport' };

// id, name, category, kg, base value, fragile
const I = (id, name, cat, kg, val, fragile = false, min = 0, cursed = false) => ({ id, name, cat, kg, val, fragile, min, cursed });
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
  // the good stuff: only turns up below the depth in the last column
  I('piggy', 'Heavy piggy bank', 'toy', 8, 420, true, 8), I('gramophone', 'Gramophone', 'music', 9, 640, false, 10), I('cake', 'Wedding cake, 1911', 'home', 12, 760, true, 12),
  I('doll', 'Doll that blinks', 'toy', 2, 1200, false, 14, true), I('telescope', 'Brass telescope', 'machine', 14, 1100, false, 16), I('skeleton', 'Skeleton, seated', 'odd', 22, 1300, false, 18),
  I('armour', 'Suit of armour', 'art', 48, 1900, false, 22), I('brain', 'Brain in a jar', 'odd', 8, 2100, true, 25), I('cannon', 'Ship’s cannon', 'machine', 95, 2600, false, 26),
  I('violin', 'Haunted violin', 'music', 2, 3100, true, 30, true), I('mirror', 'Mirror to another room', 'art', 20, 3000, true, 34), I('grail', 'Holy-ish grail', 'art', 4, 3900, false, 38),
  I('throne', 'Someone’s throne', 'home', 60, 4600, false, 42), I('egg', 'Jewelled egg', 'art', 2, 5200, true, 46), I('bath', 'Gold bathtub', 'home', 90, 5600, false, 50),
  I('heart', 'Heart, still beating', 'odd', 2, 6400, false, 54, true), I('crown', 'Crown of the last tenant', 'art', 5, 7000, false, 60), I('sarcophagus', 'Occupied sarcophagus', 'odd', 110, 8200, false, 62),
  I('star', 'Caged star', 'odd', 30, 9500, false, 70, true), I('ufo', 'Pocket UFO', 'machine', 6, 12000, false, 80), I('destiny', 'Duck of destiny', 'toy', 6, 15000, false, 999),
  I('gatekey', 'Gate key', 'odd', 1, 0),
];
export const ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
export const BOOK = ITEMS.filter((i) => i.id !== 'gatekey');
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
  metro: { name: 'Dead Metro', wall: '#e8e2d0', low: '#1d6e4f', floor: ['tile', '#b7b2a4', '#99937f'], fog: '#8f9a86', light: '#f1ffe6', cats: ['machine', 'music'], from: 24 },
  hospital: { name: 'Night Ward', wall: '#bfe0d2', low: '#5fa08e', floor: ['check', '#eef6ef', '#a9cfc0'], fog: '#8dbcab', light: '#e8fff4', cats: ['odd', 'home'], from: 28 },
  nursery: { name: 'Nursery', wall: '#ffd36b', low: '#e4694a', floor: ['confetti', '#4a9bb8', '#ffd36b'], fog: '#d99f55', light: '#fff2cf', cats: ['toy'], from: 32 },
  furnace: { name: 'Boiler Deck', wall: '#5c2a1c', low: '#2a1410', floor: ['tile', '#4a3630', '#2c1d19'], fog: '#5e1d0c', light: '#ff9a4d', cats: ['machine', 'sport'], from: 40 },
  chapel: { name: 'Sunken Chapel', wall: '#54609a', low: '#2b2f5c', floor: ['diamond', '#c9c2b2', '#6c6a86'], fog: '#363c70', light: '#dfe3ff', cats: ['art', 'music'], from: 50 },
  palace: { name: 'Buried Palace', wall: '#d8b9c4', low: '#7c2350', floor: ['diamond', '#f3e6d8', '#b0446d'], fog: '#a86a86', light: '#fff0e4', cats: ['art', 'odd', 'home'], from: 64 },
  void: { name: 'Floor Not Found', wall: '#0c0c10', low: '#ff2bd0', floor: ['check', '#0c0c10', '#2a0f2a'], fog: '#0a0a0e', light: '#ff9df0', cats: [], from: 999, secret: 1 },
  casino: { name: 'Lucky Sevens', wall: '#9c1530', low: '#e0a92f', floor: ['diamond', '#7a1026', '#e0a92f'], fog: '#5c0d1e', light: '#ffe08a', cats: ['toy', 'art'], from: 999, secret: 1 },
  pond: { name: 'The Duck Pond', wall: '#9ed8f0', low: '#5a9e48', floor: ['dust', '#7dbb5c', '#6aa84c'], fog: '#a5dcef', light: '#ffffff', cats: ['toy'], from: 999, water: true, secret: 1 },
  flat: { name: 'The Landlord’s Flat', wall: '#4d5a3a', low: '#2b1a12', floor: ['wood', '#6b3f22', '#54301a'], fog: '#2f3322', light: '#ffd998', cats: ['art', 'home'], from: 999, secret: 1 },
  bottom: { name: 'The Bottom', wall: '#d9a43a', low: '#8f1d2c', floor: ['check', '#f7edd2', '#1c1716'], fog: '#c98d2d', light: '#fff0c0', cats: ['odd', 'art'], from: 999 },
};
export const BOTTOM = 100, GATE = 20;

// Who lives down there. `from` is the first floor they can appear on.
export const FOES = {
  tenant: { name: 'The Tenant', from: 5, w: 3, hp: 8, r: .36, dmg: 25, tip: 'Only moves when nobody is facing him.' },
  luggage: { name: 'Bad Luggage', from: 5, w: 2, hp: 3, r: .42, dmg: 20, tip: 'Looks like a trunk. Hit it and keep the trunk.' },
  porter: { name: 'The Porter', from: 5, w: 3, hp: 2, r: .3, dmg: 0, tip: 'Steals loot and runs. Hit him and he drops it.' },
  chandelier: { name: 'Chandelier', from: 10, w: 2, hp: 4, r: .5, dmg: 40, tip: 'Watch for its shadow. It drops, then it crawls.' },
  listener: { name: 'The Listener', from: 10, w: 3, hp: 8, r: .38, dmg: 45, tip: 'Blind, and it hears your voice. Sneak past, or make a noise somewhere else.' },
  nanny: { name: 'The Nanny', from: 15, w: 3, hp: 7, r: .45, dmg: 15, tip: 'Carries you off to bed. Friends can hit her to get you back.' },
  portrait: { name: 'The Portrait', from: 15, w: 3, hp: 6, r: .45, dmg: 30, tip: 'Only moves while somebody faces it. Turn your back.' },
  janitor: { name: 'The Janitor', from: 25, w: 2, hp: 24, r: .65, dmg: 35, big: 1, tip: 'Slow, huge, walks through furniture and sweeps up loot.' },
  concierge: { name: 'The Concierge', boss: 1, hp: 26, r: .7, dmg: 30, big: 1, tip: 'Rings for porters. Throw everything you have.' },
  boiler: { name: 'The Boiler', boss: 1, hp: 26, r: 1.05, dmg: 40, big: 1, tip: 'Armoured until it charges into a wall. Then hit it.' },
  duchess: { name: 'The Duchess', boss: 1, hp: 34, r: 1, dmg: 45, big: 1, tip: 'Watch the shadow, step away, hit her while she is down.' },
  bride: { name: 'The Bride', boss: 1, hp: 26, r: .7, dmg: 35, big: 1, tip: 'Moves when nobody faces her.' },
  groom: { name: 'The Groom', boss: 1, hp: 26, r: .55, dmg: 35, big: 1, tip: 'Moves while somebody faces him.' },
  landlord: { name: 'The Landlord', boss: 1, hp: 80, r: 1, dmg: 40, big: 1, tip: 'He would like a word about the rent.' },
};
export const FOE_IDS = Object.keys(FOES);
export const BOSSES = [{ foes: ['concierge'], theme: 'hotel', name: 'The Concierge' }, { foes: ['boiler'], theme: 'furnace', name: 'The Boiler' }, { foes: ['duchess'], theme: 'chapel', name: 'The Duchess' }, { foes: ['bride', 'groom'], theme: 'palace', name: 'The Wedding' }, { foes: ['landlord'], theme: 'bottom', name: 'The Landlord' }];
export function rollFoes(depth, crew = 1) {
  const n = Math.min(9, Math.round(.6 + depth * .055 + (crew - 1) * .8 + Math.random() * .8));
  const pool = Object.entries(FOES).filter(([, f]) => f.from <= depth).flatMap(([k, f]) => Array(f.w).fill(k)), out = [];
  for (let i = 0; i < 40 && out.length < n; i++) { const k = pick(pool); if (out.filter((q) => q === k).length < (k === 'janitor' ? 1 : 2)) out.push(k); }
  return out;
}

// Keypad codes, hinted at by notes lying around the building.
export const CODES = { 404: 'void', 777: 'casino', 2222: 'pond', 1911: 'flat' };
export const NOTES = [
  ['Lift engineer', 'The keypad still works. Three or four digits, and the lift goes places that are not on the plans.'],
  ['Lift engineer', 'I asked for a floor that did not exist. The lift gave me the usual web page error, and then it took me there.'],
  ['Gambler', 'Lucky, lucky, lucky. Three of them in a row. Everything on that floor is gold or rubbish.'],
  ['Child’s drawing', 'Two little ducks. Then two more little ducks. A very big duck in the middle, with a halo.'],
  ['Wedding invitation', 'The Landlord and guests, in the year on the cake. He has kept the same door code ever since.'],
  ['Cleaner', 'Some walls are cracked. Something heavy goes straight through them. I put the good stuff behind there.'],
  ['Night nurse', 'The one with the horn for a head cannot see, but it can hear you talking. Yes, you. Into the microphone.'],
  ['Night nurse', 'The gentleman hates to be watched. The painting loves it. Do not get caught between them.'],
  ['Porter, resigned', 'Count the trunks before you lift one. If it twitched, it was not a trunk.'],
  ['Boiler-man', 'She only opens up when she has banged her head. Stand by a wall. Then do not stand by the wall.'],
  ['Auctioneer', 'Some things want to be found. They sell for a fortune, and they call their friends to the lift.'],
  ['The Landlord', 'Five gates, five keepers, five keys. Nobody gets below a gate until the key has been to the street.'],
];

// Bought with the crew's cash. Everyone on the crew gets the benefit until the run ends.
export const UPGRADES = {
  arms: { name: 'Bigger arms', desc: 'Drag heavy things faster', cost: 450, max: 6 },
  boots: { name: 'Running boots', desc: 'Move 7% faster', cost: 400, max: 6 },
  heart: { name: 'Padded overalls', desc: '25 more health', cost: 500, max: 6 },
  lungs: { name: 'Deep breaths', desc: 'Sprint for longer', cost: 300, max: 5 },
  reach: { name: 'Longer tether', desc: 'Grab from further away', cost: 400, max: 4 },
  pan: { name: 'Frying pan', desc: 'Swings hit harder', cost: 600, max: 5 },
  lamp: { name: 'Head torch', desc: 'See further ahead', cost: 350, max: 4 },
  trolley: { name: 'Bigger trolley', desc: 'Holds 3 more things', cost: 500, max: 4 },
  padding: { name: 'Bubble wrap', desc: 'Bumps cost 15% less', cost: 550, max: 5 },
  penny: { name: 'Lucky penny', desc: 'More mint, gold and impossible finds', cost: 900, max: 4 },
  eye: { name: 'Appraiser’s eye', desc: 'The best thing on each floor shows on your map', cost: 1500, max: 1 },
  bell: { name: 'Emergency bell', desc: 'Once a floor, the first person knocked out wakes up in the lift', cost: 2500, max: 1 },
};
export const upCost = (id, lvl) => Math.round(UPGRADES[id].cost * Math.pow(2.1, lvl) / 10) * 10;
// One-use supplies. They go to whoever buys them, three of each at most.
export const GEAR = {
  snack: { name: 'Sandwich', desc: '50 health back', cost: 200 },
  salts: { name: 'Smelling salts', desc: 'Wakes a knocked-out friend on the spot', cost: 600 },
  flash: { name: 'Flashbulb', desc: 'Stuns everything in front of you', cost: 300 },
  decoy: { name: 'Wind-up duck', desc: 'They chase it instead of you, 9 s', cost: 300 },
  cracker: { name: 'Firecrackers', desc: 'Hurts big things, opens cracked walls', cost: 500 },
  balloon: { name: 'Balloons', desc: 'What you are holding weighs nothing for 25 s', cost: 400 },
};
// Bought with your own tips and kept for good.
export const HATS = {
  none: { name: 'No hat', cost: 0 }, cap: { name: 'Flat cap', cost: 0 }, cone: { name: 'Traffic cone', cost: 150 }, party: { name: 'Party hat', cost: 300 }, chef: { name: 'Chef hat', cost: 600 },
  shade: { name: 'Lampshade', cost: 1000 }, plunger: { name: 'Plunger', cost: 1500 }, top: { name: 'Top hat', cost: 2500 }, duck: { name: 'A duck', cost: 4000 }, halo: { name: 'Halo', cost: 7000 }, horns: { name: 'Horns', cost: 7000 }, crown: { name: 'Crown', cost: 15000 },
};
export const COLORS = ['#ff8a2a', '#38c6b4', '#f05a8c', '#a6d13c'];
export const LAST = 20, depthOf = (level) => level * 5, bossOf = (level) => (level % 4 ? -1 : level <= LAST ? level / 4 - 1 : (level / 4 - 1) % 5);
export const lootMult = (depth) => 1 + depth * .045;

export function rollItem(depth, theme, luck = 1) {
  const cats = THEMES[theme]?.cats || [];
  const pool = ITEMS.filter((i) => i.id !== 'key' && i.id !== 'gatekey' && i.min <= depth + (luck - 1) * 4 && (i.id !== 'moonrock' || theme === 'moon' || luck > 3));
  const tilt = .85 - Math.min(.3, depth * .005) - (luck - 1) * .16; // deeper and luckier leans expensive
  const w = pool.map((i) => Math.pow(i.val, -tilt) * (cats.includes(i.cat) ? 4 : 1));
  let r = rnd(w.reduce((a, b) => a + b, 0)), k = 0; while ((r -= w[k]) > 0 && k < w.length - 1) k++;
  return makeItem(pool[k].id, depth, luck);
}
export function makeItem(id, depth, luck = 1) {
  const d = ITEM[id], r = Math.random() / luck, plain = id === 'key' || id === 'gatekey';
  const finish = plain ? 'plain' : r < .004 + depth * .0002 ? 'glitch' : r < .02 + depth * .0008 ? 'gold' : r < .13 ? 'mint' : 'plain';
  return { id, finish, value: Math.round(d.val * lootMult(depth) * rnd(.75, 1.3) * FINISH[finish].mult) };
}
export const INFO = { ...ITEM, ...SEALED, body: { name: 'A friend', kg: 24 }, cart: { name: 'Trolley', kg: 14 }, note: { name: 'A note', kg: 1 } };
export const nameOf = (it) => (FINISH[it.finish]?.name ? FINISH[it.finish].name + ' ' + INFO[it.id].name.toLowerCase() : INFO[it.id].name);
export const minus = (d) => (d ? '\u2212' + d : 'G');
