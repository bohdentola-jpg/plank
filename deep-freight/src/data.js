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
  post: { name: 'Dead Letter Office', wall: '#d8c08c', low: '#a33b2c', floor: ['wood', '#a9743f', '#8a5a2c'], fog: '#b98f58', light: '#fff0cf', cats: ['odd', 'home'], from: 6, sealed: 3 },
  kitchen: { name: 'Hotel Kitchen', wall: '#e9efe9', low: '#4b7f8c', floor: ['check', '#f4f4ec', '#4b5a60'], fog: '#b9c9c4', light: '#fffbe8', cats: ['home', 'machine'], from: 9 },
  aquarium: { name: 'Aquarium', wall: '#1d4f7a', low: '#0f2c4c', floor: ['tile', '#5f9cb0', '#3f7f98'], fog: '#123a5c', light: '#c9f2ff', cats: ['odd', 'sport'], from: 14 },
  void: { name: 'Floor Not Found', wall: '#0c0c10', low: '#ff2bd0', floor: ['check', '#0c0c10', '#2a0f2a'], fog: '#0a0a0e', light: '#ff9df0', cats: [], from: 999, secret: 1 },
  casino: { name: 'Lucky Sevens', wall: '#9c1530', low: '#e0a92f', floor: ['diamond', '#7a1026', '#e0a92f'], fog: '#5c0d1e', light: '#ffe08a', cats: ['toy', 'art'], from: 999, secret: 1 },
  pond: { name: 'The Duck Pond', wall: '#9ed8f0', low: '#5a9e48', floor: ['dust', '#7dbb5c', '#6aa84c'], fog: '#a5dcef', light: '#ffffff', cats: ['toy'], from: 999, water: true, secret: 1 },
  flat: { name: 'The Landlord’s Flat', wall: '#4d5a3a', low: '#2b1a12', floor: ['wood', '#6b3f22', '#54301a'], fog: '#2f3322', light: '#ffd998', cats: ['art', 'home'], from: 999, secret: 1 },
  santa: { name: 'Santa’s Stockroom', wall: '#b8232f', low: '#1f6b3c', floor: ['confetti', '#f3f6f2', '#b8232f'], fog: '#7d2a30', light: '#fff4dc', cats: ['toy'], from: 999, secret: 1, sealed: 9 },
  library: { name: 'The Silent Library', wall: '#5a3d2a', low: '#2c1c14', floor: ['carpet', '#7a2f3a', '#662532'], fog: '#3a241a', light: '#ffdca6', cats: ['art', 'odd', 'music'], from: 999, secret: 1 },
  bottom: { name: 'The Bottom', wall: '#d9a43a', low: '#8f1d2c', floor: ['check', '#f7edd2', '#1c1716'], fog: '#c98d2d', light: '#fff0c0', cats: ['odd', 'art'], from: 999 },
};
// How each floor is finished: a second floor pattern, what fills the gaps and basins, wall height, how bright it is.
export const STYLE = {
  laundry: { two: ['tile', '#f2b8b0', '#d98f86'] }, office: { two: ['wood', '#a98a58', '#8d7145'] }, hotel: { two: ['carpet', '#3f5a63', '#4d6b74'], tall: 1.6 }, arcade: { two: ['check', '#3b2a78', '#48e0c2'], dim: .72 }, greenhouse: { two: ['dust', '#7f9a58', '#6b8647'], tall: 1.15, rough: 1, wet: '#4fa58a', cap: '#5f8f45' },
  theatre: { two: ['wood', '#b5793f', '#95602c'], dim: .7, tall: 1.75 }, pool: { two: ['check', '#f4fbf8', '#ef8a3c'], wet: '#2fa9c9' }, cold: { two: ['check', '#dfeef6', '#8fb2cc'], dim: 1.05 }, museum: { two: ['wood', '#7a4a2c', '#653a20'], tall: 1.75 }, moon: { two: ['dust', '#8b8987', '#767472'], tall: 1.05, rough: 1, gap: '#08080c', dim: .9, cap: '#55555e' },
  vault: { two: ['tile', '#7a6a3c', '#a88a3c'], dim: .85 }, metro: { two: ['tile', '#e8b93a', '#b98d1e'] }, hospital: { two: ['tile', '#dff0e8', '#a9cfc0'] }, nursery: { two: ['check', '#e4694a', '#ffd36b'], tall: 1.1, rough: .5, wet: 'balls', cap: '#c24f35' }, furnace: { two: ['tile', '#8a4a24', '#6d3516'], gap: 'lava', dim: .7 }, chapel: { two: ['carpet', '#7c2350', '#8d2d5e'], dim: .78, tall: 1.8 }, palace: { two: ['carpet', '#a8324f', '#bb3d5c'], tall: 1.8 },
  post: { two: ['tile', '#8b99a0', '#76848b'] }, kitchen: { two: ['tile', '#c86a4a', '#a95338'] }, aquarium: { two: ['tile', '#2f6f8a', '#255c74'], gap: 'sea', dim: .8 }, void: { two: ['check', '#ff2bd0', '#48e0c2'], gap: '#020204', tall: .6 }, casino: { two: ['confetti', '#3a0a18', '#e0a92f'], dim: .85 }, pond: { two: ['dust', '#d8c48c', '#c4ae74'], tall: 1.1, rough: 1, wet: '#4db4d8', cap: '#4f8f3c' }, flat: { two: ['carpet', '#4d5a3a', '#5a6945'], dim: .72 }, santa: { two: ['wood', '#9c6a3c', '#7f522a'] }, library: { two: ['wood', '#6b4426', '#553319'], dim: .62, tall: 1.85 }, bottom: { two: ['diamond', '#8f1d2c', '#e2a93f'], tall: 1.8 },
};
export const BOTTOM = 100, GATE = 20;

// Who lives down there. `from` is the first floor they can appear on.
export const FOES = {
  moth: { name: 'Lamp Moth', from: 1, w: 3, hp: 1, r: .28, tip: 'Sits on your lamp and eats the light. Swat it.' },
  sign: { name: 'Wet Floor', from: 2, w: 2, hp: 3, r: .3, tip: 'It is not warning you. It is hunting.' },
  luggage: { name: 'Bad Luggage', from: 3, w: 2, hp: 3, r: .42, tip: 'A trunk that twitches. Hit it with something and keep the trunk.' },
  rat: { name: 'The Rats', from: 3, w: 3, hp: 1, r: .24, tip: 'Three at a time. They want what you are holding.' },
  tenant: { name: 'The Tenant', from: 4, w: 3, hp: 6, r: .36, tip: 'Moves only when nobody is facing him.' },
  porter: { name: 'The Porter', from: 6, w: 3, hp: 2, r: .3, tip: 'Steals loot off the floor and runs. Hit him and he drops it.' },
  goose: { name: 'The Goose', from: 7, w: 2, hp: 3, r: .32, tip: 'Takes things straight out of your hands.' },
  chandelier: { name: 'Chandelier', from: 9, w: 2, hp: 4, r: .5, tip: 'Watch for its shadow. It drops, then it crawls.' },
  hoover: { name: 'The Hoover', from: 10, w: 2, hp: 6, r: .5, tip: 'Swallows loot in straight lines. Break it and it all comes back.' },
  listener: { name: 'The Listener', from: 12, w: 3, hp: 7, r: .38, tip: 'Blind, and it hears your voice. Sneak past, or throw something far away.' },
  watchman: { name: 'The Night Watchman', from: 14, w: 3, hp: 6, r: .4, tip: 'Stay out of his torch. He tells everyone.' },
  portrait: { name: 'The Portrait', from: 16, w: 3, hp: 6, r: .45, tip: 'Moves only while somebody faces it. Turn your back.' },
  temp: { name: 'The Temp', from: 18, w: 3, hp: 5, r: .34, tip: 'Looks like one of you. Count yourselves.' },
  nanny: { name: 'The Nanny', from: 20, w: 2, hp: 7, r: .45, tip: 'Carries you off to bed. Friends can hit her to get you back.' },
  janitor: { name: 'The Janitor', from: 24, w: 2, hp: 22, r: .65, big: 1, tip: 'Slow, huge, and never stops. Walks through furniture.' },
  sock: { name: 'The Odd Sock', from: 1, w: 3, hp: 1, r: .22, tip: 'Clings to your foot and slows you down. Empty your hands and swing.' },
  stapler: { name: 'The Stapler', from: 3, w: 3, hp: 3, r: .36, tip: 'Three staples in a straight line. Get behind something.' },
  snapper: { name: 'The Snapper', from: 4, w: 2, hp: 5, r: .5, tip: 'Rooted to the spot. Tiptoe past, or feed it something.' },
  fin: { name: 'Something in the Water', from: 5, w: 2, hp: 5, r: .42, tip: 'It cannot leave the water. You can.' },
  pinball: { name: 'The Pinball', from: 5, w: 2, hp: 1, r: .42, tip: 'Cannot be broken, but it can be aimed. Swing, and it flattens whoever is in the way.' },
  inspector: { name: 'The Ticket Inspector', from: 7, w: 2, hp: 6, r: .36, tip: 'Put something down for him and he will leave you alone.' },
  jack: { name: 'Jack', from: 8, w: 2, hp: 4, r: .36, tip: 'If the box starts to play, run.' },
  snowman: { name: 'The Snowman', from: 8, w: 2, hp: 5, r: .45, tip: 'His snowballs do not hurt. They make you slow and drop things.' },
  ember: { name: 'The Ember', from: 9, w: 2, hp: 2, r: .28, tip: 'Leaves a trail of fire. Water puts it out.' },
  nurse: { name: 'The Night Nurse', from: 10, w: 2, hp: 5, r: .36, tip: 'Patches up the residents. Comes running if you are hurt, and not to help.' },
  knight: { name: 'The Knight', from: 10, w: 2, hp: 8, r: .42, tip: 'Stands still until you take something. Hit him from behind.' },
  visitor: { name: 'The Visitor', from: 12, w: 2, hp: 4, r: .34, tip: 'Swaps places with you. It never hurts, it is just never a good time.' },
  ghost: { name: 'The Organist', from: 14, w: 2, hp: 9, r: .4, tip: 'Comes straight through the walls. Look at it to slow it. A flashbulb ends it.' },
  concierge: { name: 'The Concierge', boss: 1, hp: 26, r: .7, big: 1, tip: 'Rings for porters. Throw everything you have.' },
  boiler: { name: 'The Boiler', boss: 1, hp: 26, r: 1.05, big: 1, tip: 'Armoured until it charges into a wall. Then hit it.' },
  duchess: { name: 'The Duchess', boss: 1, hp: 30, r: 1, big: 1, tip: 'Watch the shadow, step away, hit her while she is down.' },
  bride: { name: 'The Bride', boss: 1, hp: 22, r: .7, big: 1, tip: 'Moves when nobody faces her.' },
  groom: { name: 'The Groom', boss: 1, hp: 22, r: .55, big: 1, tip: 'Moves while somebody faces him.' },
  landlord: { name: 'The Landlord', boss: 1, hp: 70, r: 1, big: 1, tip: 'He would like a word about the rent.' },
  // not residents, just what some of them leave flying or burning
  shot: { name: 'A staple', fx: 1, hp: 1, r: .1, tip: '' }, snow: { name: 'A snowball', fx: 1, hp: 1, r: .16, tip: '' }, flame: { name: 'Fire', fx: 1, hp: 1, r: .3, tip: '' },
};
export const FOE_IDS = Object.keys(FOES);
export const BOSSES = [{ foes: ['concierge'], theme: 'hotel', name: 'The Concierge' }, { foes: ['boiler'], theme: 'furnace', name: 'The Boiler' }, { foes: ['duchess'], theme: 'chapel', name: 'The Duchess' }, { foes: ['bride', 'groom'], theme: 'palace', name: 'The Wedding' }, { foes: ['landlord'], theme: 'bottom', name: 'The Landlord' }];
// Who calls which floor home. They turn up there more than anywhere else.
export const HOME = {
  laundry: ['sock', 'moth', 'sign'], office: ['stapler', 'temp', 'sign'], hotel: ['luggage', 'porter', 'tenant', 'sock'], arcade: ['pinball', 'jack', 'moth'], greenhouse: ['snapper', 'goose', 'fin'], theatre: ['jack', 'chandelier', 'ghost', 'tenant'], pool: ['fin', 'sign', 'nurse'], cold: ['snowman', 'hoover', 'moth'],
  museum: ['knight', 'portrait', 'watchman'], moon: ['visitor', 'moth', 'snapper'], vault: ['watchman', 'visitor', 'knight'], metro: ['inspector', 'rat', 'luggage'], hospital: ['nurse', 'listener', 'janitor'], nursery: ['nanny', 'jack', 'sock', 'fin'], furnace: ['ember', 'janitor', 'hoover'], chapel: ['ghost', 'knight', 'chandelier'], palace: ['knight', 'portrait', 'ghost'],
  post: ['stapler', 'porter', 'luggage'], kitchen: ['ember', 'rat', 'hoover'], aquarium: ['watchman', 'goose', 'snowman'], void: ['visitor', 'portrait', 'tenant'], bottom: ['knight', 'ghost', 'janitor'],
};
const WETLANDS = ['pool', 'greenhouse', 'nursery', 'pond'];
export function rollFoes(d, crew = 1, rooms = 6, theme = '') {
  const n = Math.min(7 + crew + (d > 50 ? 2 : 0), Math.round(1.1 + d * .05 + rooms * .12 + (crew - 1) * .8 + Math.random() * .9)), can = ([k, f]) => f.from <= d && (k !== 'fin' || WETLANDS.includes(theme));
  const all = Object.entries(FOES).filter(can), pool = all.flatMap(([k, f]) => Array(f.w).fill(k)), home = all.map(([k]) => k).filter((k) => HOME[theme]?.includes(k)), out = [];
  for (let i = 0; i < 80 && out.length < n; i++) { const k = home.length && Math.random() < .55 ? pick(home) : pick(pool); if (out.filter((q) => q === k).length < (k === 'rat' ? 1 : k === 'janitor' || k === 'ghost' ? 1 + (d > 60) : 2)) out.push(k); }
  return out;
}

// Keypad codes, hinted at by notes lying around the building.
export const CODES = { 404: 'void', 777: 'casino', 2222: 'pond', 1911: 'flat', 2512: 'santa', 6741: 'library' };
export const NOTES = [
  ['Lift engineer', 'The keypad still works. Three or four digits, and the lift goes places that are not on the plans.'],
  ['Lift engineer', 'I asked for a floor that did not exist. The lift gave me the usual web page error, and then it took me there.'],
  ['Gambler', 'Lucky, lucky, lucky. Three of them in a row. Everything on that floor is gold or rubbish.'],
  ['Child’s drawing', 'Two little ducks. Then two more little ducks. A very big duck in the middle, with a halo.'],
  ['Wedding invitation', 'The Landlord and guests, in the year on the cake. He has kept the same door code ever since.'],
  ['Letter, unposted', 'Dear Santa, I know you keep it all down there. I will use the date, day first, then the month.'],
  ['Librarian', 'Six, seven, four, one. That is a shelf mark and also a door. Do not run. Do not talk. She is listening, and so are they.'],
  ['Cleaner', 'Some walls are cracked. Something heavy goes straight through them. I put the good stuff behind there.'],
  ['Night nurse', 'The one with the horn for a head cannot see, but it can hear you talking. Yes, you. Into the microphone.'],
  ['Night nurse', 'The gentleman hates to be watched. The painting loves it. Do not get caught between them.'],
  ['Porter, resigned', 'Count the trunks before you lift one. If it twitched, it was not a trunk.'],
  ['Boiler-man', 'She only opens up when she has banged her head. Stand by a wall. Then do not stand by the wall.'],
  ['Auctioneer', 'Some things want to be found. They sell for a fortune, and they call their friends to the lift.'],
  ['The Landlord', 'Five gates, five keepers, five keys. Nobody gets below a gate until the key has been to the street.'],
];

export const UPGRADES = {
  cable: { name: 'Thicker cable', desc: (l) => `Carry ${capacity({ cable: l })} kg safely`, cost: 500, max: 10 },
  doors: { name: 'Lazy doors', desc: (l) => `Doors stay open ${l * 8} s longer`, cost: 450, max: 6 },
  battery: { name: 'Bigger battery', desc: (l) => `${stops({ battery: l })} stops a shift`, cost: 900, max: 4 },
  boots: { name: 'Running boots', desc: (l) => `Move ${l * 8}% faster`, cost: 350, max: 6 },
  arms: { name: 'Bigger arms', desc: (l) => `Throw and hit ${l * 14}% harder, lug better`, cost: 350, max: 6 },
  lamp: { name: 'Brighter lamp', desc: (l) => `Light reaches ${8 + l * 2} m`, cost: 250, max: 4 },
  overalls: { name: 'Padded overalls', desc: (l) => `${3 + l} hearts a shift`, cost: 700, max: 3 },
  pockets: { name: 'Deep pockets', desc: (l) => `Pocket ${l} small thing${l > 1 ? 's' : ''} (6 kg or less) and keep looting`, cost: 800, max: 3 },
  penny: { name: 'Lucky penny', desc: (l) => `${l * 30}% more mint, gold and impossible finds`, cost: 900, max: 4 },
  insurance: { name: 'Insurance', desc: (l) => `Keep your best ${l > 1 ? l + ' things' : 'thing'} when a shift goes wrong`, cost: 1200, max: 3 },
  express: { name: 'Express shaft', desc: (l) => `Start as deep as ${minusD(l * GATE)}`, cost: 4000, max: 4, grow: 2.6 },
  eye: { name: 'Appraiser’s eye', desc: (l) => ['Guess wildly', 'Tighter price guesses', 'Exact prices', 'Best item shows on your map'][l], cost: 600, max: 3 },
};
const minusD = (d) => '\u2212' + d;
export const upCost = (id, lvl) => Math.round(UPGRADES[id].cost * Math.pow(UPGRADES[id].grow || 1.75, lvl) / 10) * 10;
// One-use supplies. The whole crew shares them.
export const GEAR = {
  flash: { name: 'Flashbulb', desc: 'Stuns everyone in front of you', cost: 250 },
  decoy: { name: 'Wind-up duck', desc: 'They chase it instead of you, 8 s', cost: 250 },
  cracker: { name: 'Firecrackers', desc: 'Hurts big things, opens cracked walls', cost: 500 },
  snack: { name: 'Sandwich', desc: 'One heart back', cost: 200 },
  salts: { name: 'Smelling salts', desc: 'Wakes a knocked-out friend where they lie', cost: 400 },
  wedge: { name: 'Door wedge', desc: '25 more seconds on a floor', cost: 300 },
  splice: { name: 'Cable splice', desc: 'Mends one strand, use it any time on a floor', cost: 350 },
};
// Bought once, kept forever, even through an eviction.
export const LUX = {
  coffee: { name: 'Espresso machine', desc: 'First floor of each shift stays open 25 s longer', cost: 6000 },
  carpet: { name: 'Red carpet', desc: 'Buyers open 15% higher', cost: 15000 },
  neon: { name: 'Neon sign', desc: 'One more buyer every day', cost: 30000 },
  tank: { name: 'Shark tank', desc: 'Buyers are a quarter less likely to walk', cost: 60000 },
  gold: { name: 'Gold counter', desc: 'Everything sells for 20% more', cost: 150000 },
  deed: { name: 'Deed to the building', desc: 'No more rent. Ever.', cost: 1000000 },
};
export const capacity = (u, crew = 1) => 130 + (u.cable || 0) * 35 + (crew - 1) * 60;
export const hearts = (u) => 3 + (u.overalls || 0);
export const stops = (u) => 4 + (u.battery || 0);
// Floors get wider and deeper the further down you go.
export const sizeOf = (d, crew = 1) => [Math.min(6, 3 + (d > 9) + (d > 34) + (d > 64) + (crew > 2)), Math.min(5, 2 + (d > 4) + (d > 24) + (d > 54))];
export const doorTime = (d, u, crew = 1) => { const [c, r] = sizeOf(d, crew); return Math.round(66 + c * r * 3.6 - d * .25) + (u.doors || 0) * 8; };
export const rentFor = (cycle, crew = 1) => Math.round(4000 * Math.pow(1.95, cycle) * (1 + (crew - 1) * .5) / 100) * 100;
export const snapRisk = (kg, cap) => (kg <= cap ? 0 : clamp(.12 + (kg / cap - 1) * 1.6, .12, .95));
export const BUYERS = [
  { who: 'A nervous collector', say: 'Is it real? It looks real. Is it?', start: 1.15, step: 0.25, walk: [0.18, 0.4, 0.65, 0.85] },
  { who: 'Your rich aunt', say: 'Darling, it would look dreadful in my hall. I must have it.', start: 1.1, step: 0.45, walk: [0.12, 0.25, 0.42, 0.6, 0.8] },
  { who: 'A bargain hunter', say: 'I saw one of these for half that. Somewhere.', start: 0.9, step: 0.3, walk: [0.06, 0.15, 0.28, 0.45, 0.65, 0.85] },
  { who: 'An obsessive', say: 'I have been looking for this for eleven years.', start: 1.4, step: 0.6, walk: [0.28, 0.5, 0.72, 0.9] },
  { who: 'A man in a hurry', say: 'Double-parked. Name a price.', start: 1.3, step: 0.4, walk: [0.35, 0.6, 0.85] },
];
export const newRun = () => ({ day: 1, cycle: 0, cash: 0, up: {}, gear: { flash: 1 }, wanted: pick(Object.keys(CATS)) });
// Bought with your own tips and kept for good.
export const HATS = {
  none: { name: 'No hat', cost: 0 }, cap: { name: 'Flat cap', cost: 0 }, cone: { name: 'Traffic cone', cost: 150 }, party: { name: 'Party hat', cost: 300 }, chef: { name: 'Chef hat', cost: 600 },
  shade: { name: 'Lampshade', cost: 1000 }, plunger: { name: 'Plunger', cost: 1500 }, top: { name: 'Top hat', cost: 2500 }, duck: { name: 'A duck', cost: 4000 }, halo: { name: 'Halo', cost: 7000 }, horns: { name: 'Horns', cost: 7000 }, crown: { name: 'Crown', cost: 15000 },
};
export const COLORS = ['#ff8a2a', '#38c6b4', '#f05a8c', '#a6d13c'];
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
  return { id, finish, value: Math.round(d.val * lootMult(depth) * rnd(.75, 1.3) * FINISH[finish].mult), g: Math.round(rnd(80, 125)) / 100 };
}
export const sealed = (id, depth, theme) => ({ id, finish: 'plain', value: Math.round((SEALED[id].hint + SEALED[id].hi) / 2.8 * lootMult(depth)), depth, theme });
export function openSealed(c) { const it = rollItem(c.depth, c.theme, SEALED[c.id].luck); it.value = Math.round(it.value * SEALED[c.id].mult); return it; }
export function rollLoot(depth, theme, luck, boss, n) {
  const T = THEMES[theme], out = [], redo = (it, f, m) => { it.value = Math.round(it.value / FINISH[it.finish].mult * m); it.finish = f; return it; };
  if (theme === 'pond') return [makeItem('destiny', 0), ...Array.from({ length: n }, () => makeItem('duck', 20, 3))];
  if (theme === 'void') return Array.from({ length: Math.ceil(n * .6) }, () => { const i = rollItem(depth, theme, 2); return i.finish === 'glitch' ? i : redo(i, 'glitch', 5); });
  if (theme === 'casino') return Array.from({ length: n }, () => { const win = Math.random() < .45, i = redo(rollItem(depth, theme, 1.5), win ? 'gold' : 'plain', win ? 4 : .1); if (!win) i.fake = 1; return i; });
  if (theme === 'flat' || theme === 'library') luck = 3;
  if (boss) for (let i = 0; i < 12; i++) out.push(makeItem(pick(['bowling', 'bowling', 'anvil', 'barbell', 'typewriter']), depth));
  for (let i = 0; i < n; i++) { const r = Math.random() / (T.sealed || 1), s = r < .012 + depth * .0015 ? 'safe' : r < .06 + depth * .002 ? 'trunk' : r < .2 ? 'box' : null; out.push(s ? sealed(s, depth, theme) : rollItem(depth, theme, luck)); }
  return out;
}
// Next-floor choices: a small step, a stride and a plunge. A shut gate stops you at its keeper.
export function floorChoices(depth, { gates = 5, express = 0 } = {}) {
  const out = [], used = new Set(), limit = Math.min(BOTTOM, (gates + 1) * GATE), start = depth === 0 ? Math.min(express, gates) * GATE : 0;
  for (const [a, b] of start ? [[1, 3], [start + 1, start + 3], [start + 4, start + 7]] : [[1, 2], [3, 4], [5, 7]]) {
    const d = Math.min(limit, depth + Math.floor(rnd(a, b + 1)));
    if (d <= depth || out.some((o) => o.depth === d)) continue;
    if (d === limit && gates < 5) { const B = BOSSES[gates]; out.push({ depth: d, theme: B.theme, boss: gates }); continue; }
    const ok = Object.keys(THEMES).filter((t) => THEMES[t].from <= d && !used.has(t)), theme = d === BOTTOM ? 'bottom' : pick(ok), T = THEMES[theme]; used.add(theme);
    out.push({ depth: d, theme, dark: d > 2 && theme !== 'bottom' && Math.random() < 0.12 + d * 0.004, water: !!T.water, moon: !!T.grav, mystery: d > 6 && Math.random() < 0.13 });
  }
  return out;
}

export const isSealed = (it) => Object.hasOwn(SEALED, it.id);
export const INFO = { ...ITEM, ...SEALED, body: { name: 'A friend', kg: 24 }, note: { name: 'A note', kg: 1 } };
export const nameOf = (it) => { const n = INFO[it.id].name, f = FINISH[it.finish]?.name; return (it.fake ? 'Fake ' + n.toLowerCase() : f ? f + ' ' + n.toLowerCase() : n) + (it.broken ? ' (broken)' : ''); };
export const theItem = (it) => { const n = nameOf(it).toLowerCase(); return /^(painting|key|throne)$/.test(it.id) ? n.replace(/^the /, 'the ') : 'the ' + n; };
export function priceRange(it, eye = 0) {
  if (isSealed(it)) { const S = SEALED[it.id], m = lootMult(it.depth); return `${money(S.hint * m)} to ${money(S.hi * m)}?`; }
  if (eye >= 2 || it.id === 'key') return money(it.value); const s = eye ? .15 : .45, m = it.value * (1 + ((it.g || 1) - 1) * s), r = (v) => money(v < 100 ? Math.round(v / 5) * 5 : Math.round(v / 10) * 10); return `${r(m * (1 - s))} to ${r(m * (1 + s))}`;
}
export const minus = (d) => (d ? '\u2212' + d : 'G');
