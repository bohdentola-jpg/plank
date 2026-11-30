// Gear: headgear, clothing and shoes. Each piece has one ability that tweaks
// gameplay a little. Looks are composed from body traits + three gear ids.

export const ABILITIES = {
  ink_saver: { name: 'Ink Saver', short: 'INK SAVE', desc: 'Main weapon uses 12% less ink.', glyph: '◆' },
  sub_saver: { name: 'Sub Saver', short: 'SUB SAVE', desc: 'Sub weapons use 15% less ink.', glyph: '●' },
  ink_recovery: { name: 'Ink Recovery', short: 'INK REC', desc: 'Your tank refills 20% faster.', glyph: '↻' },
  run_speed: { name: 'Run Speed', short: 'RUN SPD', desc: 'Walk and run 8% faster.', glyph: '»' },
  swim_speed: { name: 'Swim Speed', short: 'SWIM SPD', desc: 'Swim through ink 8% faster.', glyph: '≈' },
  special_charge: { name: 'Special Charge', short: 'SP CHARGE', desc: 'Special meter fills 15% faster.', glyph: '★' },
  quick_respawn: { name: 'Quick Respawn', short: 'RESPAWN', desc: 'Respawn 1.5 seconds sooner.', glyph: '⟳' },
  ink_resist: { name: 'Ink Resistance', short: 'INK RES', desc: 'Enemy ink slows and hurts you less.', glyph: '▲' },
};
export const ABILITY_IDS = Object.keys(ABILITIES);

const B = { drip: 'Drip Co.', hue: 'Hue Street', scale: 'Scalewell', gloop: 'Gloop', mirage: 'Mirage', tread: 'Treadly', prism: 'Prism Lab' };

export const HATS = [
  { id: 'none', name: 'Bare Crest', brand: '—', price: 0, ability: null, style: 'none' },
  { id: 'cap_red', name: 'Splash Cap', brand: B.hue, price: 0, ability: 'run_speed', style: 'cap', c1: '#ff4d5e', c2: '#ffffff' },
  { id: 'beanie_mint', name: 'Mint Beanie', brand: B.gloop, price: 450, ability: 'ink_recovery', style: 'beanie', c1: '#3fd3b0', c2: '#f4f1ea' },
  { id: 'bucket_sun', name: 'Sunny Bucket', brand: B.drip, price: 600, ability: 'swim_speed', style: 'bucket', c1: '#ffd23f', c2: '#2b2f45' },
  { id: 'phones', name: 'Studio Cans', brand: B.prism, price: 900, ability: 'special_charge', style: 'headphones', c1: '#2b2f45', c2: '#ff2e88' },
  { id: 'visor_blue', name: 'Court Visor', brand: B.tread, price: 500, ability: 'run_speed', style: 'visor', c1: '#1e6bff', c2: '#ffffff' },
  { id: 'goggles', name: 'Dive Goggles', brand: B.scale, price: 1100, ability: 'swim_speed', style: 'goggles', c1: '#ff7a00', c2: '#9fe7ff' },
  { id: 'beret', name: 'Painter\'s Beret', brand: B.mirage, price: 800, ability: 'ink_saver', style: 'beret', c1: '#a335ff', c2: '#1b1530' },
  { id: 'bandana', name: 'Rally Bandana', brand: B.hue, price: 350, ability: 'quick_respawn', style: 'bandana', c1: '#ff2e88', c2: '#ffffff' },
  { id: 'cap_back', name: 'Backwards Snap', brand: B.drip, price: 700, ability: 'sub_saver', style: 'capback', c1: '#2ec4b6', c2: '#1b1530' },
  { id: 'party', name: 'Party Cone', brand: B.gloop, price: 1500, ability: 'special_charge', style: 'party', c1: '#ffd23f', c2: '#ff2e88' },
  { id: 'beanie_dark', name: 'Night Beanie', brand: B.scale, price: 650, ability: 'ink_resist', style: 'beanie', c1: '#2b2f45', c2: '#ffd23f' },
  // --- the big closet expansion
  { id: 'cap_lime', name: 'Zest Cap', brand: B.hue, price: 550, ability: 'swim_speed', style: 'cap', c1: '#c8ff3a', c2: '#1b1530' },
  { id: 'capback_sun', name: 'Sunset Snapback', brand: B.drip, price: 950, ability: 'ink_recovery', style: 'capback', c1: '#ff7a00', c2: '#ffd23f' },
  { id: 'bucket_camo', name: 'Jungle Bucket', brand: B.scale, price: 1300, ability: 'ink_resist', style: 'bucket', c1: '#5a6b3c', c2: '#2b2f45' },
  { id: 'phones_neon', name: 'Neon Cans', brand: B.prism, price: 2400, ability: 'special_charge', style: 'headphones', c1: '#1b1e2b', c2: '#00f0c8' },
  { id: 'goggles_snow', name: 'Slope Goggles', brand: B.tread, price: 1800, ability: 'run_speed', style: 'goggles', c1: '#f4f1ea', c2: '#ff9f1c' },
  { id: 'tophat', name: 'Ringmaster Topper', brand: B.mirage, price: 3200, ability: 'special_charge', style: 'tophat', c1: '#1b1530', c2: '#e63946' },
  { id: 'crown_paper', name: 'Paper Crown', brand: B.gloop, price: 700, ability: 'quick_respawn', style: 'crown', c1: '#ffd23f', c2: '#ff2e88' },
  { id: 'helmet_moto', name: 'Moto Lid', brand: B.tread, price: 4200, ability: 'ink_resist', style: 'helmet', c1: '#e63946', c2: '#1b1530' },
  { id: 'straw', name: 'Beach Straw', brand: B.hue, price: 1500, ability: 'swim_speed', style: 'straw', c1: '#e8c06a', c2: '#ff2e88' },
  { id: 'antenna', name: 'Bobble Antennae', brand: B.gloop, price: 2100, ability: 'sub_saver', style: 'antenna', c1: '#2b2f45', c2: '#3cf03c' },
  { id: 'chef', name: 'Chef\'s Puff', brand: B.mirage, price: 2800, ability: 'ink_saver', style: 'chef', c1: '#ffffff', c2: '#e8e2d6' },
  { id: 'halo_glow', name: 'Glow Halo', brand: B.prism, price: 6000, ability: 'special_charge', style: 'halo', c1: '#fff3b0', c2: '#ffd23f', ach: 'specials_100' },
  { id: 'crown_gold', name: 'Champion Crown', brand: B.prism, price: 25000, ability: 'run_speed', style: 'crown', c1: '#e8c06a', c2: '#3a7bff', ach: 'wins_100' },
  { id: 'beanie_rainbow', name: 'Spectrum Beanie', brand: B.gloop, price: 3500, ability: 'ink_recovery', style: 'beanie', c1: '#8e5cff', c2: '#3cf03c', ach: 'classes_all' },
  // story rewards (never sold)
  { id: 'guard_circlet', name: 'Chroma Guard Circlet', brand: 'Chroma Guard', price: 0, ability: 'special_charge', style: 'circlet', c1: '#e8c06a', c2: '#ffffff', story: 'underside' },
  { id: 'wayfinder_hat', name: 'Wayfinder Captain\'s Cap', brand: 'Lost Isle', price: 0, ability: 'swim_speed', style: 'captain', c1: '#3b5a66', c2: '#d8c9a0', story: 'island' },
];

export const CLOTHES = [
  { id: 'tee_basic', name: 'Basic Tee', brand: B.hue, price: 0, ability: 'ink_saver', style: 'tee', c1: '#f4f1ea', c2: '#ff2e88', emblem: 'splat' },
  { id: 'hoodie_grape', name: 'Grape Hoodie', brand: B.gloop, price: 700, ability: 'ink_recovery', style: 'hoodie', c1: '#8e5cff', c2: '#ffd23f', emblem: 'none' },
  { id: 'track_lime', name: 'Lime Track Top', brand: B.tread, price: 900, ability: 'run_speed', style: 'jacket', c1: '#7bd13c', c2: '#1b1530', emblem: 'stripe' },
  { id: 'varsity', name: 'Varsity Scales', brand: B.drip, price: 1400, ability: 'special_charge', style: 'varsity', c1: '#c8283c', c2: '#f4f1ea', emblem: 'star' },
  { id: 'raincoat', name: 'Puddle Raincoat', brand: B.scale, price: 1200, ability: 'ink_resist', style: 'raincoat', c1: '#ffd23f', c2: '#2b2f45', emblem: 'none' },
  { id: 'vest', name: 'Utility Vest', brand: B.mirage, price: 800, ability: 'sub_saver', style: 'vest', c1: '#5a6b3c', c2: '#ff7a00', emblem: 'none' },
  { id: 'tee_sky', name: 'Sky Burst Tee', brand: B.hue, price: 400, ability: 'swim_speed', style: 'tee', c1: '#5bc0ff', c2: '#ffffff', emblem: 'circle' },
  { id: 'hoodie_coral', name: 'Coral Zip Hoodie', brand: B.gloop, price: 950, ability: 'quick_respawn', style: 'hoodie', c1: '#ff7b6b', c2: '#2b2f45', emblem: 'stripe' },
  { id: 'tank_mint', name: 'Mint Tank', brand: B.tread, price: 500, ability: 'swim_speed', style: 'tank', c1: '#3fd3b0', c2: '#1b1530', emblem: 'splat' },
  { id: 'jacket_night', name: 'Neon Night Jacket', brand: B.prism, price: 1800, ability: 'ink_saver', style: 'jacket', c1: '#1b1e2b', c2: '#ff2e88', emblem: 'stripe' },
  { id: 'varsity_blue', name: 'Cobalt Letterman', brand: B.drip, price: 1500, ability: 'run_speed', style: 'varsity', c1: '#1e4bb8', c2: '#ffd23f', emblem: 'star' },
  { id: 'tee_pink', name: 'Bubblegum Tee', brand: B.hue, price: 300, ability: 'ink_recovery', style: 'tee', c1: '#ff8ac2', c2: '#1b1530', emblem: 'circle' },
  // --- the big closet expansion
  { id: 'sweater_cream', name: 'Cozy Knit', brand: B.gloop, price: 1100, ability: 'ink_resist', style: 'sweater', c1: '#f4e9d8', c2: '#c8553d', emblem: 'none' },
  { id: 'sweater_forest', name: 'Forest Cable Knit', brand: B.scale, price: 2600, ability: 'quick_respawn', style: 'sweater', c1: '#2f5d3a', c2: '#e8c06a', emblem: 'none' },
  { id: 'overalls_denim', name: 'Paint Overalls', brand: B.tread, price: 1700, ability: 'ink_saver', style: 'overalls', c1: '#3d6fb6', c2: '#f4f1ea', emblem: 'none' },
  { id: 'apron_art', name: 'Artist\'s Apron', brand: B.mirage, price: 2300, ability: 'ink_recovery', style: 'apron', c1: '#f4f1ea', c2: '#9a6a3a', emblem: 'none' },
  { id: 'cape_sunset', name: 'Sunset Cape', brand: B.hue, price: 2900, ability: 'swim_speed', style: 'cape', c1: '#ff7a00', c2: '#8e5cff', emblem: 'stripe' },
  { id: 'coat_trench', name: 'City Trench', brand: B.prism, price: 5200, ability: 'sub_saver', style: 'coat', c1: '#b5835a', c2: '#3d2b1f', emblem: 'none' },
  { id: 'jacket_camo', name: 'Field Jacket', brand: B.scale, price: 1900, ability: 'ink_resist', style: 'jacket', c1: '#5a6b3c', c2: '#e8c06a', emblem: 'stripe' },
  { id: 'hoodie_night', name: 'Midnight Hoodie', brand: B.gloop, price: 1600, ability: 'special_charge', style: 'hoodie', c1: '#23263a', c2: '#a335ff', emblem: 'splat' },
  { id: 'varsity_mint', name: 'Mint Letterman', brand: B.drip, price: 3400, ability: 'ink_saver', style: 'varsity', c1: '#3fd3b0', c2: '#f4f1ea', emblem: 'star' },
  { id: 'tank_sun', name: 'Sunburst Tank', brand: B.tread, price: 600, ability: 'run_speed', style: 'tank', c1: '#ffd23f', c2: '#ff4d5e', emblem: 'circle' },
  { id: 'vest_puffer', name: 'Puffer Vest', brand: B.mirage, price: 2200, ability: 'run_speed', style: 'vest', c1: '#e63946', c2: '#f4f1ea', emblem: 'none' },
  { id: 'raincoat_pink', name: 'Bubblegum Slicker', brand: B.scale, price: 1800, ability: 'swim_speed', style: 'raincoat', c1: '#ff8ac2', c2: '#ffffff', emblem: 'none' },
  { id: 'tee_champion', name: 'Champion Tee', brand: B.prism, price: 8000, ability: 'special_charge', style: 'tee', c1: '#1b1530', c2: '#e8c06a', emblem: 'star', ach: 'wins_25' },
  { id: 'jacket_legend', name: 'Legend Jacket', brand: B.prism, price: 30000, ability: 'quick_respawn', style: 'jacket', c1: '#e8c06a', c2: '#1b1530', emblem: 'star', ach: 'level_40' },
  { id: 'hoodie_snack', name: 'Tongue Snack Hoodie', brand: B.gloop, price: 4000, ability: 'ink_recovery', style: 'hoodie', c1: '#ffd21a', c2: '#2b2f45', emblem: 'splat', ach: 'snack_hi' },
  // story rewards (never sold)
  { id: 'guard_coat', name: 'Chroma Guard Greatcoat', brand: 'Chroma Guard', price: 0, ability: 'ink_saver', style: 'guardcoat', c1: '#8a8f99', c2: '#e8c06a', emblem: 'guard', story: 'underside' },
  { id: 'wayfinder_coat', name: 'Wayfinder Sea Coat', brand: 'Lost Isle', price: 0, ability: 'ink_resist', style: 'seacoat', c1: '#3b5a66', c2: '#d8c9a0', emblem: 'compass', story: 'island' },
];

export const SHOES = [
  { id: 'kicks_white', name: 'Clean Kicks', brand: B.tread, price: 0, ability: 'run_speed', style: 'sneaker', c1: '#ffffff', c2: '#ff2e88' },
  { id: 'hightop_red', name: 'Hoop High-Tops', brand: B.drip, price: 800, ability: 'quick_respawn', style: 'hightop', c1: '#e63946', c2: '#ffffff' },
  { id: 'boots_tan', name: 'Trail Boots', brand: B.scale, price: 950, ability: 'ink_resist', style: 'boot', c1: '#b5835a', c2: '#3d2b1f' },
  { id: 'slip_check', name: 'Checker Slips', brand: B.hue, price: 450, ability: 'swim_speed', style: 'slipon', c1: '#1b1530', c2: '#f4f1ea' },
  { id: 'kicks_lime', name: 'Lime Runners', brand: B.tread, price: 650, ability: 'run_speed', style: 'sneaker', c1: '#c8ff3a', c2: '#1b1530' },
  { id: 'hightop_sky', name: 'Sky High-Tops', brand: B.drip, price: 900, ability: 'special_charge', style: 'hightop', c1: '#5bc0ff', c2: '#ffffff' },
  { id: 'boots_black', name: 'Stomp Boots', brand: B.mirage, price: 1300, ability: 'sub_saver', style: 'boot', c1: '#23263a', c2: '#ffd23f' },
  { id: 'kicks_grape', name: 'Grape Dashers', brand: B.gloop, price: 700, ability: 'ink_saver', style: 'sneaker', c1: '#8e5cff', c2: '#ffd23f' },
  { id: 'slip_sun', name: 'Sunny Slips', brand: B.hue, price: 400, ability: 'ink_recovery', style: 'slipon', c1: '#ffd23f', c2: '#ff7a00' },
  { id: 'kicks_neon', name: 'Neon Sprinters', brand: B.prism, price: 1600, ability: 'swim_speed', style: 'sneaker', c1: '#1b1e2b', c2: '#00f0c8' },
  // --- the big closet expansion
  { id: 'kicks_mint', name: 'Mint Runners', brand: B.tread, price: 800, ability: 'ink_recovery', style: 'sneaker', c1: '#3fd3b0', c2: '#ffffff' },
  { id: 'hightop_night', name: 'Midnight High-Tops', brand: B.drip, price: 1700, ability: 'ink_resist', style: 'hightop', c1: '#23263a', c2: '#a335ff' },
  { id: 'boots_hiker', name: 'Summit Hikers', brand: B.scale, price: 2400, ability: 'run_speed', style: 'boot', c1: '#5a4a3a', c2: '#e63946' },
  { id: 'slip_galaxy', name: 'Galaxy Slips', brand: B.mirage, price: 1500, ability: 'special_charge', style: 'slipon', c1: '#2b1e5a', c2: '#ffd23f' },
  { id: 'skate_pink', name: 'Rink Skates', brand: B.hue, price: 3600, ability: 'run_speed', style: 'skate', c1: '#ff8ac2', c2: '#f4f1ea' },
  { id: 'skate_neon', name: 'Neon Rollers', brand: B.prism, price: 5800, ability: 'swim_speed', style: 'skate', c1: '#1b1e2b', c2: '#3cf03c' },
  { id: 'flipper_lime', name: 'Splash Flippers', brand: B.gloop, price: 2700, ability: 'swim_speed', style: 'flipper', c1: '#c8ff3a', c2: '#2b2f45' },
  { id: 'rainboot_yellow', name: 'Puddle Boots', brand: B.scale, price: 1200, ability: 'ink_resist', style: 'rainboot', c1: '#ffd23f', c2: '#2b2f45' },
  { id: 'sandal_beach', name: 'Beach Sandals', brand: B.hue, price: 450, ability: 'sub_saver', style: 'sandal', c1: '#ff7b6b', c2: '#f4e9d8' },
  { id: 'hightop_gold', name: 'Golden High-Tops', brand: B.prism, price: 18000, ability: 'special_charge', style: 'hightop', c1: '#e8c06a', c2: '#1b1530', ach: 'turf_100k' },
  { id: 'kicks_rainbow', name: 'Prism Dashers', brand: B.prism, price: 4500, ability: 'ink_saver', style: 'sneaker', c1: '#f4f1ea', c2: '#8e5cff', ach: 'all_modes' },
  // story rewards (never sold)
  { id: 'guard_boots', name: 'Chroma Guard Boots', brand: 'Chroma Guard', price: 0, ability: 'run_speed', style: 'guardboot', c1: '#5a5f6b', c2: '#e8c06a', story: 'underside' },
  { id: 'wayfinder_boots', name: 'Wayfinder Sea Boots', brand: 'Lost Isle', price: 0, ability: 'swim_speed', style: 'seaboot', c1: '#4a3a2e', c2: '#d8c9a0', story: 'island' },
];

const byId = (arr) => Object.fromEntries(arr.map((g) => [g.id, g]));
export const HAT = byId(HATS), CLOTH = byId(CLOTHES), SHOE = byId(SHOES);
export const GEAR_SLOTS = { hat: HAT, clothes: CLOTH, shoes: SHOE };
export const STARTER_GEAR = ['none', 'cap_red', 'tee_basic', 'kicks_white'];

// Body traits (salon)
export const SKIN_TONES = ['#7ccf6a', '#5fb8a6', '#e0b54a', '#d97b54', '#8fa8e0', '#c98be0', '#a9b86a', '#e78fa6'];
export const PATTERNS = ['stripes', 'spots', 'bands', 'plain'];
export const PATTERN_COLORS = ['#2f6b3a', '#1f4f6b', '#8a5a1f', '#7a2f2f', '#3b2f7a', '#f4f1ea', '#ffd23f', '#1b1530'];
export const CRESTS = ['crest', 'fan', 'horns', 'round'];
export const CREST_LABEL = { crest: 'Casque', fan: 'Frill Fan', horns: 'Tri-Horns', round: 'Dome' };
export const PATTERN_LABEL = { stripes: 'Stripes', spots: 'Spots', bands: 'Bands', plain: 'Plain' };
export const EYE_COLORS = ['#ff9f1c', '#3a7bff', '#18b06a', '#e63946', '#8e44ff', '#ffd23f', '#00b3c6', '#1b1530'];
export const BOTTOMS = ['#23263a', '#3d405b', '#5a4a3a', '#2f5d62', '#1d3557', '#6d597a', '#f4f1ea', '#c8553d'];

// CPUs and locals never wear story rewards (those show who beat a story)
const shopOnly = (arr) => arr.filter((g) => !g.story);
export function randomLook(r = Math.random) {
  const p = (a) => a[Math.floor(r() * a.length)];
  return {
    skin: p(SKIN_TONES), pattern: p(PATTERNS), patternColor: p(PATTERN_COLORS), crest: p(CRESTS), eyes: p(EYE_COLORS),
    bottom: p(BOTTOMS), hat: r() < 0.25 ? 'none' : p(shopOnly(HATS)).id, clothes: p(shopOnly(CLOTHES)).id, shoes: p(shopOnly(SHOES)).id,
  };
}

// Upgrade looks saved by the earlier paint-drop-kid version
const CREST_FROM_HAIR = { drop: 'crest', twin: 'fan', mohawk: 'horns', bob: 'round' };
export function migrateLook(look) {
  if (!look) return randomLook();
  const out = { ...look };
  if (out.hair && !out.crest) out.crest = CREST_FROM_HAIR[out.hair] || 'crest';
  if (!SKIN_TONES.includes(out.skin)) out.skin = SKIN_TONES[0];
  if (!PATTERNS.includes(out.pattern)) out.pattern = 'stripes';
  if (!out.patternColor) out.patternColor = PATTERN_COLORS[0];
  if (!CRESTS.includes(out.crest)) out.crest = 'crest';
  if (!out.eyes) out.eyes = EYE_COLORS[0];
  if (!out.bottom) out.bottom = BOTTOMS[0];
  if (!HAT[out.hat]) out.hat = 'cap_red';
  if (!CLOTH[out.clothes]) out.clothes = 'tee_basic';
  if (!SHOE[out.shoes]) out.shoes = 'kicks_white';
  delete out.hair; delete out.top; delete out.topStyle;
  return out;
}

// Combine the three gear abilities into gameplay multipliers
export function gearMods(look) {
  const m = { inkUse: 1, subInk: 1, inkRecover: 1, run: 1, swim: 1, special: 1, respawn: 0, inkResist: 1 };
  const ab = [HAT[look?.hat]?.ability, CLOTH[look?.clothes]?.ability, SHOE[look?.shoes]?.ability];
  for (const a of ab) {
    if (a === 'ink_saver') m.inkUse *= 0.88;
    else if (a === 'sub_saver') m.subInk *= 0.85;
    else if (a === 'ink_recovery') m.inkRecover *= 1.2;
    else if (a === 'run_speed') m.run *= 1.08;
    else if (a === 'swim_speed') m.swim *= 1.08;
    else if (a === 'special_charge') m.special *= 1.15;
    else if (a === 'quick_respawn') m.respawn += 1.5;
    else if (a === 'ink_resist') m.inkResist *= 0.55;
  }
  return m;
}
