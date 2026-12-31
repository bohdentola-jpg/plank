// Everything that can be grown, gathered, bought, cooked with or put in a museum.
// flavour: [sweet, savoury, earthy, tart, hearty, fragrant] each 0–3.
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const SEASON_DAYS = 12;

const C = (id, name, arche, col, leaf, seasons, days, seed, sell, flavour, kind, extra = {}) => ({ id, name, arche, col, leaf, seasons, days, seed, sell, flavour, kind, tag: 'crop', ...extra });
export const CROPS = {};
[
  C('turnip', 'Turnip', 'root', ['#efe6ee', '#a05a96'], '#6f9a4a', [0, 2], 3, 6, 16, [1, 1, 2, 0, 2, 0], 'root'),
  C('carrot', 'Carrot', 'root', ['#e58a35', '#c96a22'], '#5f9a45', [0, 1, 2], 4, 8, 22, [2, 0, 2, 0, 1, 0], 'root'),
  C('potato', 'Potato', 'root', ['#c39a62', '#a87e4a'], '#5c8a44', [0, 1], 5, 10, 28, [0, 1, 2, 0, 3, 0], 'root', { yield: 2 }),
  C('pea', 'Sweet Pea', 'pole', ['#8cc152', '#6da23c'], '#6aa050', [0], 4, 10, 14, [2, 0, 0, 0, 1, 1], 'veg', { yield: 2, regrow: 2 }),
  C('onion', 'Onion', 'root', ['#e6c79a', '#b9834a'], '#7aa05a', [0, 1, 2], 4, 8, 20, [0, 3, 1, 0, 0, 1], 'veg'),
  C('cabbage', 'Cabbage', 'leaf', ['#a5cf7a', '#7fb35c'], '#6fa552', [0, 2], 5, 12, 38, [0, 1, 1, 1, 2, 0], 'veg'),
  C('strawberry', 'Strawberry', 'berry', ['#d8413f', '#a52a34'], '#5d9948', [0, 1], 5, 20, 20, [3, 0, 0, 1, 0, 1], 'fruit', { yield: 2, regrow: 2 }),
  C('rhubarb', 'Rhubarb', 'leaf', ['#d0566a', '#a83a54'], '#5c9446', [0], 4, 12, 32, [0, 0, 0, 3, 0, 1], 'fruit'),
  C('bean', 'Pole Bean', 'pole', ['#5f9a3e', '#467a30'], '#69a14d', [1], 4, 12, 16, [0, 1, 1, 0, 2, 0], 'veg', { yield: 2, regrow: 2 }),
  C('corn', 'Sweet Corn', 'stalk', ['#f0cb4e', '#d2a22e'], '#6fa348', [1, 2], 6, 14, 44, [3, 0, 0, 0, 2, 0], 'grain', { yield: 2 }),
  C('tomato', 'Tomato', 'bush', ['#d9462f', '#ad2f28'], '#5a9145', [1], 5, 16, 20, [1, 2, 0, 2, 0, 0], 'veg', { yield: 2, regrow: 2 }),
  C('chili', 'Red Chile', 'bush', ['#c8302a', '#94211f'], '#4e8a42', [1, 2], 5, 16, 22, [0, 2, 0, 0, 0, 3], 'spice', { yield: 2, regrow: 3 }),
  C('melon', 'Musk Melon', 'gourd', ['#d5b970', '#a98e4c'], '#6a9c4a', [1], 7, 24, 88, [3, 0, 0, 0, 0, 2], 'fruit'),
  C('sunflower', 'Sunflower', 'flower', ['#f2b92e', '#5a3a22'], '#6a9a45', [1, 2], 6, 14, 42, [0, 1, 1, 0, 2, 0], 'nut'),
  C('flax', 'Flax', 'grain', ['#7f9fdc', '#5a78b8'], '#7aa25c', [0, 1], 5, 10, 30, [0, 0, 2, 0, 1, 0], 'fibre', { fibre: true }),
  C('wheat', 'Wheat', 'grain', ['#e4bd57', '#c4953a'], '#a8ac52', [1, 2], 5, 6, 20, [0, 0, 1, 0, 3, 0], 'grain', { yield: 2 }),
  C('beet', 'Beetroot', 'root', ['#96284e', '#6e1c3e'], '#6a8f4a', [2], 4, 10, 30, [2, 0, 3, 0, 1, 0], 'root'),
  C('squash', 'Crookneck Squash', 'gourd', ['#eac04a', '#c79530'], '#5f9648', [1, 2], 6, 16, 54, [1, 1, 1, 0, 2, 0], 'veg'),
  C('pumpkin', 'Pumpkin', 'gourd', ['#e07a2a', '#b45a1e'], '#5c8f45', [2], 7, 22, 84, [2, 0, 2, 0, 2, 0], 'veg'),
  C('sage', 'Sage', 'herb', ['#9db59a', '#7a957c'], '#8fab8c', [0, 1, 2], 4, 12, 24, [0, 1, 1, 0, 0, 3], 'herb', { regrow: 3 }),
].forEach((c) => (CROPS[c.id] = c));

const I = (id, name, kind, draw, sell, flavour, extra = {}) => ({ id, name, kind, draw, sell, flavour, ...extra });
export const ITEMS = {};
const add = (...a) => a.forEach((i) => (ITEMS[i.id] = i));
for (const c of Object.values(CROPS)) add({ ...c });
add(
  // wild food
  I('huckleberry', 'Huckleberries', 'fruit', ['berries', '#4a3f7c'], 18, [2, 0, 0, 2, 0, 1], { tag: 'wild', seasons: [1, 2] }),
  I('chokecherry', 'Chokecherries', 'fruit', ['berries', '#7c2038'], 14, [1, 0, 0, 3, 0, 0], { tag: 'wild', seasons: [1, 2] }),
  I('morel', 'Morel', 'veg', ['mushroom', '#b08a5a'], 30, [0, 3, 3, 0, 1, 1], { tag: 'wild', seasons: [0] }),
  I('mint', 'Wild Mint', 'herb', ['sprig', '#6fb07a'], 12, [1, 0, 0, 0, 0, 3], { tag: 'wild', seasons: [0, 1] }),
  I('rosehip', 'Rose Hips', 'fruit', ['berries', '#c8492f'], 16, [1, 0, 0, 2, 0, 2], { tag: 'wild', seasons: [2, 3] }),
  I('pinenut', 'Pine Nuts', 'nut', ['nuts', '#a06a3c'], 20, [0, 1, 1, 0, 3, 1], { tag: 'wild', seasons: [2, 3] }),
  // farmyard
  I('egg', 'Egg', 'egg', ['egg', '#f1e2c8'], 14, [0, 1, 0, 0, 2, 0]),
  I('milk', 'Milk', 'dairy', ['pail', '#f7f2e4'], 26, [1, 0, 0, 0, 2, 0]),
  I('wool', 'Wool', 'fibre', ['wool', '#efe8da'], 48, [0, 0, 0, 0, 0, 0]),
  I('honey', 'Honeycomb', 'sweet', ['comb', '#e8a52e'], 46, [3, 0, 0, 0, 0, 2]),
  // river
  I('trout', 'Cutthroat Trout', 'fish', ['fish', '#c8895a', '#d9503f'], 34, [0, 3, 0, 0, 2, 0], { museum: 'fish', rare: 0 }),
  I('whitefish', 'Whitefish', 'fish', ['fish', '#b9c0bd', '#8d989a'], 26, [0, 2, 0, 0, 2, 0], { museum: 'fish', rare: 0 }),
  I('catfish', 'Channel Catfish', 'fish', ['fish', '#6d6a5c', '#4d4a44'], 48, [0, 3, 2, 0, 3, 0], { museum: 'fish', rare: 1 }),
  I('grayling', 'Arctic Grayling', 'fish', ['fish', '#8a8fb0', '#5a5f8c'], 62, [0, 2, 0, 0, 1, 1], { museum: 'fish', rare: 2 }),
  I('pike', 'Northern Pike', 'fish', ['fish', '#7a8a4a', '#d8d49a'], 78, [0, 3, 1, 0, 3, 0], { museum: 'fish', rare: 2 }),
  I('sturgeon', 'Pallid Sturgeon', 'fish', ['fish', '#8c8478', '#c9c0ac'], 160, [0, 3, 1, 0, 3, 0], { museum: 'fish', rare: 3 }),
  // materials
  I('wood', 'Timber', 'material', ['wood', '#9a6b40'], 3, null),
  I('stone', 'Fieldstone', 'material', ['stone', '#9b9a96'], 3, null),
  I('nails', 'Keg of Nails', 'material', ['keg', '#8d6a45'], 10, null, { buy: 25 }),
  I('glass', 'Window Glass', 'material', ['pane', '#b9d8d8'], 30, null, { buy: 75 }),
  I('hay', 'Hay', 'material', ['hay', '#d8b659'], 4, null, { buy: 8 }),
  // the store shelf
  I('flour', 'Flour', 'staple', ['sack', '#efe6d2'], 6, [0, 0, 0, 0, 3, 0], { buy: 12, brand: 'Prairie Bell' }),
  I('sugar', 'Sugar', 'staple', ['sack', '#dfe6ee'], 8, [3, 0, 0, 0, 0, 0], { buy: 15, brand: 'Twin Rivers' }),
  I('salt', 'Salt Pork', 'staple', ['pork', '#d98a7c'], 12, [0, 3, 0, 0, 2, 0], { buy: 22, brand: 'Old Barnaby' }),
  I('vinegar', 'Cider Vinegar', 'staple', ['bottle', '#b8763a'], 7, [0, 0, 0, 3, 0, 0], { buy: 14, brand: 'Applejohn’s' }),
  I('cinnamon', 'Cinnamon', 'spice', ['jar', '#a3562c'], 14, [1, 0, 0, 0, 0, 3], { buy: 26, brand: 'Zanzibar Star' }),
  I('coffee', 'Coffee', 'spice', ['tin', '#8a3b2e'], 14, [0, 0, 3, 0, 0, 2], { buy: 25, brand: 'Three Kettles' }),
  I('butter', 'Fresh Butter', 'dairy', ['pat', '#f2d676'], 40, [1, 1, 0, 0, 2, 0], { note: 'Churned by hand, salted by eye.' }),
  // things in tins and boxes, with the maker’s name on
  I('tinham', 'Tinned Ham', 'tin', ['can', '#8a2f2c', '#f0d48a'], 16, [0, 3, 0, 0, 3, 0], { buy: 34, brand: 'Old Barnaby', note: 'Comes out the shape it went in.' }),
  I('tinpeach', 'Tinned Peaches', 'tin', ['can', '#e29a3e', '#fbeecb'], 14, [3, 0, 0, 1, 0, 0], { buy: 30, brand: 'Sunny Orchard', note: 'Summer, with a lid on it.' }),
  I('tinbean', 'Baked Beans', 'tin', ['can', '#35506f', '#f4ead0'], 10, [1, 1, 1, 0, 3, 0], { buy: 22, brand: 'Widow Tansy’s', note: 'The widow is on the label. She looks disappointed.' }),
  I('tinmilk', 'Condensed Milk', 'tin', ['can', '#dfe6ee', '#35506f'], 12, [3, 0, 0, 0, 1, 0], { buy: 26, brand: 'Blue Heifer', note: 'Keeps for years. Nobody has tested how many.' }),
  I('oysters', 'Cove Oysters', 'tin', ['can', '#3f6a66', '#f3d98c'], 20, [0, 3, 0, 1, 0, 0], { buy: 42, brand: 'Captain Pell', note: 'Eighteen hundred miles from any cove.' }),
  I('soap', 'White Soap', 'wax', ['box', '#e9e2d0', '#3f5d86'], 9, null, { buy: 18, brand: 'Snow Lily', note: 'For wash day, and small boys.' }),
  // workbench goods
  I('cloth', 'Bolt of Calico', 'fibre', ['bolt', '#4f6f9c'], 20, null, { buy: 38 }),
  I('ribbon', 'Ribbon', 'trim', ['ribbon', '#b23f4a'], 8, null, { buy: 16 }),
  I('tallow', 'Beeswax & Tallow', 'wax', ['wax', '#e8d59a'], 10, null, { buy: 18 }),
  I('ring', 'Gold Band', 'treasure', ['ring', '#e9bf4b'], 200, null, { buy: 1000 }),
);

// Museum cabinet: things to find in the ground, the air and the river.
const M = (id, name, wing, draw, sell, rare, note, extra = {}) => I(id, name, wing === 'flora' ? 'flower' : wing, draw, sell, wing === 'flora' ? [0, 0, 0, 0, 0, 3] : null, { museum: wing, rare, note, ...extra });
add(
  M('ammonite', 'Ammonite', 'fossil', ['spiral', '#b9a07a'], 60, 0, 'A coiled sea-creature, a thousand miles from any sea.'),
  M('fern_fossil', 'Fern in Shale', 'fossil', ['slab', '#7d7a78', '#c9b68c'], 55, 0, 'It was green before there were eyes to call it so.'),
  M('trilobite', 'Trilobite', 'fossil', ['trilobite', '#6b5a50'], 80, 1, 'A stone beetle that never was a beetle.'),
  M('sharktooth', 'Shark’s Tooth', 'fossil', ['tooth', '#8c8f96'], 90, 1, 'Proof the prairie was once an ocean floor.'),
  M('femur', 'Great Thigh-Bone', 'fossil', ['bone', '#d6c39a'], 180, 2, 'Too large for any ox. The Professor wept.'),
  M('hornedskull', 'Horned Skull', 'fossil', ['skull', '#cdb78c'], 320, 3, 'Three horns and a frill. Nobody has a name for it yet.'),
  M('quartz', 'River Quartz', 'mineral', ['crystal', '#e4e6ee'], 40, 0, 'Clear as a January morning.'),
  M('jasper', 'Red Jasper', 'mineral', ['gem', '#b2452f'], 48, 0, 'Warm-looking even in snow.'),
  M('agate', 'Moss Agate', 'mineral', ['gem', '#8fb0a0'], 70, 1, 'There are little landscapes inside.'),
  M('garnet', 'Garnet', 'mineral', ['gem', '#8c2440'], 95, 1, 'Like a drop of jam that forgot to melt.'),
  M('sapphire', 'Creek Sapphire', 'mineral', ['gem', '#3f6fb0'], 190, 2, 'Montana blue. Do not tell the railroad.'),
  M('nugget', 'Gold Nugget', 'mineral', ['nugget', '#e9bf4b'], 300, 3, 'Small enough to keep quiet about.'),
  M('bf_white', 'Cabbage White', 'butterfly', ['butterfly', '#f4f0e2', '#5a5550'], 15, 0, 'Everywhere there is a garden.', { seasons: [0, 1, 2] }),
  M('bf_sulphur', 'Clouded Sulphur', 'butterfly', ['butterfly', '#edd24f', '#6a5530'], 20, 0, 'Dances in pairs above clover.', { seasons: [0, 1, 2] }),
  M('bf_blue', 'Silvery Blue', 'butterfly', ['butterfly', '#7fa6e0', '#48567c'], 32, 1, 'No bigger than a shirt button.', { seasons: [0, 1] }),
  M('bf_monarch', 'Monarch', 'butterfly', ['butterfly', '#e07b28', '#2b2024'], 38, 1, 'Passing through, like most people.', { seasons: [1, 2] }),
  M('bf_cloak', 'Mourning Cloak', 'butterfly', ['butterfly', '#5c2f38', '#ead59a'], 60, 2, 'First out in the thaw, dressed for a funeral.', { seasons: [0, 2] }),
  M('bf_swallow', 'Tiger Swallowtail', 'butterfly', ['butterfly', '#f2cc45', '#1f1a22'], 80, 2, 'Lands on lilac and nothing less.', { seasons: [1] }),
  M('aster', 'Prairie Aster', 'flora', ['bloom', '#9a7fc4', '#f0c44a'], 8, 0, 'Late, and in no hurry about it.', { seasons: [1, 2] }),
  M('blanket', 'Blanketflower', 'flora', ['bloom', '#e08a34', '#8c2f28'], 8, 0, 'Red at heart and gold at the edges.', { seasons: [1, 2] }),
  M('lupine', 'Silver Lupine', 'flora', ['spire', '#6f7fc8'], 10, 0, 'Holds the dew in its palms till noon.', { seasons: [0, 1] }),
  M('columbine', 'Blue Columbine', 'flora', ['bloom', '#8fb4e4', '#f6f0dc'], 16, 1, 'Grows where nobody planted it.', { seasons: [0, 1] }),
  M('bitterroot', 'Bitterroot', 'flora', ['bloom', '#eab2c4', '#f7e3a0'], 30, 2, 'Blooms out of bare gravel after a dry year.', { seasons: [0] }),
  M('ladyslipper', 'Lady’s Slipper', 'flora', ['spire', '#e8c94f'], 44, 3, 'The Professor asks you not to step anywhere, ever.', { seasons: [1] }),
  M('buckle', 'Trail Buckle', 'relic', ['buckle', '#c49a4a'], 30, 0, 'Somebody’s trousers never made it to Oregon.'),
  M('thimble', 'Silver Thimble', 'relic', ['thimble', '#c9cdd4'], 34, 0, 'Engraved: “To E., for all the mending.”'),
  M('doll', 'China Doll’s Head', 'relic', ['doll', '#f1ddd0'], 50, 1, 'Smiling, considering.'),
  M('compass', 'Brass Compass', 'relic', ['compass', '#c9a04a'], 85, 1, 'Points a little east of north, and always has.'),
  M('harmonica', 'Old Harmonica', 'relic', ['harmonica', '#b8bcc4'], 90, 2, 'One reed still sings.'),
  M('locket', 'Tintype Locket', 'relic', ['locket', '#dcae48'], 200, 3, 'Two faces, much rubbed by a thumb.'),
);
export const WINGS = { fossil: 'Hall of Fossils', mineral: 'Mineral Case', butterfly: 'Lepidoptera', flora: 'Pressed Flora', fish: 'River Life', relic: 'Trail Relics' };
export const FLAVOURS = ['sweet', 'savoury', 'earthy', 'tart', 'hearty', 'fragrant'];
export const isFood = (it) => !!it && !!it.flavour && !['fibre', 'flower', 'material'].includes(it.kind);
