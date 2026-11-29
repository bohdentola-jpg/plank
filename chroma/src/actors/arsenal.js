// The Blastworks arsenal: every weapon beyond the original twelve, the extra
// subs and specials, class metadata, and the in-hand model spec of every
// weapon (the original twelve included). Pure data, no imports: weapons.js
// merges ARSENAL into WEAPONS (an entry with `from` copies that weapon's
// mechanics first), weaponmodels.js builds models from MODELS.
//
// Unlock fields on a def: price (coins), level (player level), ach (an
// achievement id from collection.js), story ('underside' | 'island': a story
// reward, never sold). Chargers with `scope: false` have no scope.

// class order, names and glyphs (shop tabs, lobby grid, house wall, HUD icons)
export const CLASSES = [
  { type: 'shooter', name: 'Shooter', glyph: '✦', blurb: 'Steady streams of ink. Easy to pick up, hard to master.' },
  { type: 'dualies', name: 'Dualies', glyph: '✧', blurb: 'One in each hand. Dodge-roll, then plant your feet.' },
  { type: 'roller', name: 'Roller', glyph: '▬', blurb: 'Roll carpets of ink, fling waves, flatten foes.' },
  { type: 'brush', name: 'Brush', glyph: '≋', blurb: 'Sprint while painting; mash for rapid flicks.' },
  { type: 'slosher', name: 'Slosher', glyph: '◒', blurb: 'Arcing sloshes that sail over walls.' },
  { type: 'blaster', name: 'Blaster', glyph: '●', blurb: 'Explosive shots: direct hits splash hard.' },
  { type: 'splatling', name: 'Splatling', glyph: '⁂', blurb: 'Spin up, then unleash a long torrent.' },
  { type: 'brella', name: 'Brella', glyph: '☂', blurb: 'Shotgun blasts and a canopy that blocks shots.' },
  { type: 'charger', name: 'Charger', glyph: '➶', blurb: 'Charge a long beam; full charge splashes in one hit.' },
  { type: 'stringer', name: 'Stringer', glyph: '⌒', blurb: 'Draw a fan of arrows that burst after landing.' },
  { type: 'splatana', name: 'Splatana', glyph: '⚔', blurb: 'Quick slash waves or a charged overhead chop.' },
  { type: 'hose', name: 'Hose', glyph: '〰', blurb: 'NEW · Hold for a continuous pressurised stream that never misses its line.' },
  { type: 'ringer', name: 'Ringer', glyph: '◎', blurb: 'NEW · Throw ink rings that loop out and boomerang back, hitting on both passes.' },
  { type: 'mallet', name: 'Mallet', glyph: '⚒', blurb: 'NEW · Wind up and slam the ground: a splash ring plus shockwaves rolling ahead.' },
];
export const CLASS_INFO = Object.fromEntries(CLASSES.map((c, i) => [c.type, { ...c, order: i }]));

export const NEW_SUBS = {
  mine: { name: 'Ink Mine', ink: 0.5, desc: 'Plant it on the floor. It hides in the paint and bursts when a foe steps close.' },
  seeker: { name: 'Seeker Snail', ink: 0.6, desc: 'Crawls along the floor painting a line and homes in on the nearest foe.' },
  cluster: { name: 'Cluster Bomb', ink: 0.65, desc: 'Breaks into three pop bombs on its first bounce.' },
};
export const NEW_SPECIALS = {
  surge: { name: 'Tide Surge', desc: 'Send a fan of rolling ink waves crashing across the floor ahead.' },
  sentry: { name: 'Paint Sentry', desc: 'Drop a little turret that sprays at nearby foes for a while.' },
  flare: { name: 'Spectrum Flare', desc: 'Lob a prism flare that bursts into a ring of ink waves.' },
};

const S = (range, damage, rate, paint, mobility) => ({ range, damage, rate, paint, mobility });

// ------------------------------------------------------------------ new weapons
export const ARSENAL = {
  // ---------------------------------------------------------------- shooters
  fizzer: {
    from: 'spritzer', type: 'shooter', cls: 'Shooter', name: 'Fizzer', price: 1800, level: 4,
    desc: 'A shaken-up soda bottle on a trigger. Sprays a fizzy cloud of tiny drops at short range. Paints like nothing else.',
    stats: S(0.25, 0.35, 1.0, 0.85, 0.85),
    rate: 0.06, ink: 0.006, dmg: 22, speed: 27, range: 7.5, spread: 9, airSpread: 14, splat: 0.7, trail: 0.42, trailEvery: 1.4, moveMul: 0.82,
    sub: 'popbomb', special: 'surge', specialCost: 170,
  },
  pipette: {
    from: 'spritzer', type: 'shooter', cls: 'Shooter', name: 'Pipette Pro', price: 2600, level: 6,
    desc: 'A lab-grade dropper with a long needle barrel. Precise, long-reaching shots for players with steady aim.',
    stats: S(0.62, 0.5, 0.65, 0.45, 0.65),
    rate: 0.14, ink: 0.012, dmg: 38, speed: 40, range: 14, spread: 1.8, airSpread: 7, splat: 0.66, trail: 0.36, trailEvery: 2.2, moveMul: 0.66,
    sub: 'mine', special: 'sentry', specialCost: 190,
  },
  marker: {
    from: 'spritzer', type: 'shooter', cls: 'Shooter', name: 'Marker 88', price: 4200, level: 10,
    desc: 'A giant felt-tip marker. Slow, heavy blobs that splash anyone in two hits. Makes a bold statement.',
    stats: S(0.52, 0.85, 0.4, 0.6, 0.5),
    rate: 0.2, ink: 0.022, dmg: 52, speed: 34, range: 12.5, spread: 4.5, airSpread: 10, splat: 0.95, trail: 0.5, trailEvery: 1.8, moveMul: 0.55,
    sub: 'sticky', special: 'barrage', specialCost: 200,
  },
  airbrush: {
    from: 'spritzer', type: 'shooter', cls: 'Shooter', name: 'Airbrush Ace', price: 6500, level: 14, ach: 'turf_20k',
    desc: 'Fires tight three-shot bursts with a pause between them. A full burst splashes. Rhythm is everything.',
    stats: S(0.58, 0.7, 0.55, 0.55, 0.65),
    rate: 0.42, burst: 3, burstGap: 0.055, ink: 0.012, dmg: 35, speed: 38, range: 13, spread: 2, airSpread: 8, splat: 0.7, trail: 0.36, trailEvery: 2, moveMul: 0.7,
    sub: 'seeker', special: 'rain', specialCost: 190,
  },
  restorer: {
    from: 'spritzer', type: 'shooter', cls: 'Shooter', name: 'Spectrum Restorer', price: 0, level: 1, story: 'underside',
    desc: 'The Chroma Guard\'s own prism sprayer, gray steel brought back to every colour. Every fourth shot splits into a three-way rainbow spray.',
    stats: S(0.5, 0.5, 0.85, 0.75, 0.75),
    rate: 0.09, ink: 0.0092, dmg: 34, speed: 34, range: 11.5, spread: 3.2, airSpread: 8.5, splat: 0.75, trail: 0.42, trailEvery: 1.8, moveMul: 0.74,
    prism: 4, sub: 'cluster', special: 'flare', specialCost: 170,
  },
  // ---------------------------------------------------------------- dualies
  flicklets: {
    from: 'twin', type: 'dualies', cls: 'Dualies', name: 'Flicklets', price: 2400, level: 5,
    desc: 'Pocket-sized blasters for the hyperactive. Three dodge-rolls in a row and a fast, sloppy spray.',
    stats: S(0.3, 0.35, 1.0, 0.55, 1.0),
    rate: 0.065, ink: 0.006, dmg: 24, speed: 30, range: 8, spread: 5.5, airSpread: 10, splat: 0.6, trail: 0.34, trailEvery: 1.8, moveMul: 0.86,
    rollInk: 0.05, maxDodges: 3, dodgeSpeed: 18, sub: 'mine', special: 'camo', specialCost: 170,
  },
  duet: {
    from: 'twin', type: 'dualies', cls: 'Dualies', name: 'Duet Deluxe', price: 5200, level: 12,
    desc: 'Long-barrelled dualies with brass trim. A single, slower dodge, then hard-hitting shots from far away.',
    stats: S(0.6, 0.7, 0.5, 0.5, 0.7),
    rate: 0.13, ink: 0.014, dmg: 41, speed: 36, range: 12.5, spread: 3, airSpread: 8, splat: 0.72, trail: 0.38, trailEvery: 2, moveMul: 0.72,
    rollInk: 0.12, maxDodges: 1, dodgeSpeed: 15, sub: 'sticky', special: 'sentry', specialCost: 200,
  },
  pinwheels: {
    from: 'twin', type: 'dualies', cls: 'Dualies', name: 'Pinwheel Pair', price: 9000, level: 18, ach: 'dualies_wins',
    desc: 'Little pinwheels spin on top. Long, fast dodge-rolls that leave a big splash of ink where you land.',
    stats: S(0.42, 0.45, 0.9, 0.7, 1.0),
    rate: 0.085, ink: 0.0085, dmg: 30, speed: 31, range: 9.5, spread: 4.5, airSpread: 9, splat: 0.68, trail: 0.38, trailEvery: 1.9, moveMul: 0.84,
    rollInk: 0.07, maxDodges: 2, dodgeSpeed: 21, dodgePaint: 1.35, sub: 'cluster', special: 'surge', specialCost: 180,
  },
  // ---------------------------------------------------------------- rollers
  nubbin: {
    from: 'roller', type: 'roller', cls: 'Roller', name: 'Nubbin Roller', price: 1600, level: 3,
    desc: 'A stubby little roller. Rolls fast and light, flings quick narrow waves. Still flattens anyone it catches.',
    stats: S(0.25, 0.8, 0.55, 0.75, 0.8),
    rollInk: 0.055, rollWidth: 0.6, rollDmg: 110, rollHitCd: 0.35, rollSpeed: 5.6, flickRate: 0.42, flickInk: 0.05, flickDmg: 40, flickDrops: 6,
    flickSpread: 0.7, flickSpeed: [11, 15], moveMul: 0.84, sub: 'seeker', special: 'camo', specialCost: 170,
  },
  steamroller: {
    from: 'roller', type: 'roller', cls: 'Roller', name: 'Steam Drum', price: 4800, level: 11,
    desc: 'A huge, heavy drum on a caged frame. Slow to push, but it lays a road of ink and its flings are walls of paint.',
    stats: S(0.35, 1.0, 0.2, 1.0, 0.4),
    rollInk: 0.09, rollWidth: 1.35, rollDmg: 200, rollHitCd: 0.45, rollSpeed: 3.4, flickRate: 0.95, flickInk: 0.11, flickDmg: 70, flickDrops: 13,
    flickSpread: 1.1, flickSpeed: [12, 18], moveMul: 0.6, sub: 'sticky', special: 'surge', specialCost: 210,
  },
  skyfling: {
    from: 'roller', type: 'roller', cls: 'Roller', name: 'Skyfling Roller', price: 7400, level: 16,
    desc: 'A long whippy handle that throws flings much further. Jump and fling for a towering vertical splash.',
    stats: S(0.5, 0.85, 0.35, 0.8, 0.6),
    rollInk: 0.065, rollWidth: 0.8, rollDmg: 130, rollHitCd: 0.4, rollSpeed: 4.6, flickRate: 0.7, flickInk: 0.085, flickDmg: 50, flickDrops: 8,
    flickSpread: 0.55, flickSpeed: [15, 21], moveMul: 0.74, sub: 'mine', special: 'rain', specialCost: 190,
  },
  // ---------------------------------------------------------------- brushes
  quill: {
    from: 'brush', type: 'brush', cls: 'Brush', name: 'Quill Sweep', price: 2200, level: 6,
    desc: 'A feather-light quill brush. The fastest sprint in the game and lightning flicks, but each one only stings.',
    stats: S(0.15, 0.25, 1.0, 0.6, 1.0),
    rollInk: 0.04, rollWidth: 0.42, rollDmg: 30, rollHitCd: 0.22, rollSpeed: 7.9, flickRate: 0.12, flickInk: 0.016, flickDmg: 20, flickDrops: 3,
    flickSpread: 0.4, flickSpeed: [10, 13], moveMul: 0.92, sub: 'popbomb', special: 'sentry', specialCost: 170,
  },
  broom: {
    from: 'brush', type: 'brush', cls: 'Brush', name: 'Big Broom', price: 6200, level: 14,
    desc: 'A wide straw broom. Sweeps a broad trail and flicks heavier splashes, at the cost of a little speed.',
    stats: S(0.25, 0.5, 0.8, 0.85, 0.85),
    rollInk: 0.065, rollWidth: 0.85, rollDmg: 60, rollHitCd: 0.28, rollSpeed: 6.2, flickRate: 0.26, flickInk: 0.035, flickDmg: 34, flickDrops: 6,
    flickSpread: 0.8, flickSpeed: [9, 12], moveMul: 0.86, sub: 'mine', special: 'barrage', specialCost: 190,
  },
  // ---------------------------------------------------------------- sloshers
  teapot: {
    from: 'bucketeer', type: 'slosher', cls: 'Slosher', name: 'Teapot Tipper', price: 2300, level: 5,
    desc: 'Tips quick little pours of ink from a spout. Fast and nimble, if a bit polite.',
    stats: S(0.45, 0.55, 0.6, 0.6, 0.8),
    rate: 0.38, ink: 0.05, dmg: 52, dmgSmall: 24, speed: 12.5, splat: 0.9, drops: 3, moveMul: 0.78, sub: 'popbomb', special: 'shield', specialCost: 170,
  },
  cauldron: {
    from: 'bucketeer', type: 'slosher', cls: 'Slosher', name: 'Cauldron', price: 5600, level: 13,
    desc: 'A bubbling iron pot on three stubby legs. Heaves a huge, wide slop of ink that buries a whole corridor.',
    stats: S(0.42, 0.85, 0.25, 0.95, 0.5),
    rate: 0.85, ink: 0.1, dmg: 90, dmgSmall: 36, speed: 12, splat: 1.45, drops: 6, fan: 0.2, moveMul: 0.6, sub: 'cluster', special: 'nova', specialCost: 200,
  },
  watering: {
    from: 'bucketeer', type: 'slosher', cls: 'Slosher', name: 'Watering Can', price: 8800, level: 19, ach: 'snack_hi',
    desc: 'A long-spouted can that pours a stream of drops in a line. Reaches far and waters the whole path.',
    stats: S(0.65, 0.6, 0.45, 0.7, 0.65),
    rate: 0.6, ink: 0.075, dmg: 62, dmgSmall: 30, speed: 16.5, splat: 1.0, drops: 7, moveMul: 0.68, sub: 'sprinkler', special: 'surge', specialCost: 190,
  },
  // ---------------------------------------------------------------- blasters
  pocketpop: {
    from: 'popper', type: 'blaster', cls: 'Blaster', name: 'Pocket Popper', price: 2600, level: 6,
    desc: 'A snub-nosed blaster that pops small blasts quickly. Two direct hits do the job.',
    stats: S(0.3, 0.65, 0.55, 0.45, 0.75),
    rate: 0.45, ink: 0.05, dmgDirect: 85, dmgSplash: 40, blastR: 1.8, speed: 27, range: 7, splat: 1.0, spread: 1.5, moveMul: 0.72,
    sub: 'seeker', special: 'jetpack', specialCost: 180,
  },
  boomtube: {
    from: 'popper', type: 'blaster', cls: 'Blaster', name: 'Boom Tube', price: 5400, level: 12,
    desc: 'A long tube that lobs its blasts much further. Pop opponents hiding behind cover from a safe distance.',
    stats: S(0.6, 0.85, 0.25, 0.5, 0.55),
    rate: 0.92, ink: 0.085, dmgDirect: 125, dmgSplash: 50, blastR: 2.0, speed: 32, range: 13.5, splat: 1.2, spread: 1.2, moveMul: 0.58,
    sub: 'mine', special: 'sentry', specialCost: 200,
  },
  thunderclap: {
    from: 'popper', type: 'blaster', cls: 'Blaster', name: 'Thunderclap', price: 9500, level: 20, ach: 'specials_100',
    desc: 'A booming bell of a blaster. Slow, short-ranged, and its blasts are enormous.',
    stats: S(0.35, 1.0, 0.2, 0.75, 0.45),
    rate: 1.05, ink: 0.11, dmgDirect: 150, dmgSplash: 70, blastR: 3.0, speed: 20, range: 8, splat: 1.8, spread: 1.5, moveMul: 0.5,
    sub: 'popbomb', special: 'barrage', specialCost: 210,
  },
  // ---------------------------------------------------------------- splatlings
  whisk: {
    from: 'whirlpool', type: 'splatling', cls: 'Splatling', name: 'Whisk Mini', price: 2900, level: 7,
    desc: 'A kitchen whisk with barrels. Spins up in a flash for short, snappy torrents.',
    stats: S(0.5, 0.5, 0.85, 0.55, 0.65),
    chargeTime: 0.45, maxShots: 14, rate: 0.06, ink: 0.0075, dmg: 26, speed: 34, range: 12, spread: 4, airSpread: 8, splat: 0.66, trail: 0.38, trailEvery: 2,
    chargeMoveMul: 0.62, moveMul: 0.7, sub: 'popbomb', special: 'camo', specialCost: 180,
  },
  cyclone: {
    from: 'whirlpool', type: 'splatling', cls: 'Splatling', name: 'Cyclone XL', price: 7600, level: 17,
    desc: 'Eight barrels and a huge drum. A long spin-up, then a very long, very accurate torrent.',
    stats: S(0.9, 0.65, 0.95, 0.6, 0.3),
    chargeTime: 1.6, maxShots: 44, rate: 0.05, ink: 0.007, dmg: 30, speed: 40, range: 18, spread: 2.5, airSpread: 6, splat: 0.7, trail: 0.4, trailEvery: 2.4,
    chargeMoveMul: 0.35, moveMul: 0.5, sub: 'sticky', special: 'shield', specialCost: 210,
  },
  turbine: {
    from: 'whirlpool', type: 'splatling', cls: 'Splatling', name: 'Turbine Twin', price: 18000, level: 24, ach: 'all_modes',
    desc: 'Two barrel clusters side by side. A medium spin-up into a wide, fast-firing spray.',
    stats: S(0.65, 0.55, 1.0, 0.75, 0.45),
    chargeTime: 1.1, maxShots: 34, rate: 0.04, ink: 0.0065, dmg: 24, speed: 36, range: 14, spread: 4.5, airSpread: 9, splat: 0.7, trail: 0.42, trailEvery: 2,
    chargeMoveMul: 0.45, moveMul: 0.58, sub: 'cluster', special: 'surge', specialCost: 200,
  },
  // ---------------------------------------------------------------- brellas
  parasol: {
    from: 'bumbershoot', type: 'brella', cls: 'Brella', name: 'Parasol Pop', price: 3100, level: 8,
    desc: 'A frilly sun parasol. Quick little blasts and a light canopy that pops back fast.',
    stats: S(0.3, 0.55, 0.6, 0.55, 0.8),
    rate: 0.45, ink: 0.045, pellets: 7, dmg: 16, pelletSpread: 10, speed: 28, range: 8, splat: 0.5, shieldHP: 140, shieldInk: 0.07, shieldCd: 4, canopyR: 0.72,
    moveMul: 0.75, sub: 'seeker', special: 'camo', specialCost: 180,
  },
  bastion: {
    from: 'bumbershoot', type: 'brella', cls: 'Brella', name: 'Bastion', price: 8200, level: 18, ach: 'zones_ko',
    desc: 'A six-sided riot shield with a spike on top. Slow, wide blasts and a canopy that takes a beating.',
    stats: S(0.3, 0.85, 0.2, 0.6, 0.4),
    rate: 1.0, ink: 0.09, pellets: 12, dmg: 20, pelletSpread: 13, speed: 25, range: 8, splat: 0.58, shieldHP: 420, shieldInk: 0.11, shieldCd: 9, canopyR: 1.05,
    moveMul: 0.5, sub: 'mine', special: 'sentry', specialCost: 200,
  },
  // ---------------------------------------------------------------- chargers
  snapshot: {
    from: 'longshot', type: 'charger', cls: 'Charger', name: 'Snapshot', price: 2800, level: 7, scope: false,
    desc: 'A stubby charger with no scope at all. Charges fast and still splashes in one full hit, just not from as far.',
    stats: S(0.6, 1.0, 0.45, 0.35, 0.65),
    chargeTime: 0.55, ink: 0.13, minRange: 10, maxRange: 22, dmgMin: 35, dmgFull: 160, splat: 0.8, moveMul: 0.9, chargeMoveMul: 0.55,
    sub: 'popbomb', special: 'camo', specialCost: 190,
  },
  pinpoint: {
    from: 'longshot', type: 'charger', cls: 'Charger', name: 'Pinpoint Pop', price: 4600, level: 11, scope: false,
    desc: 'A scopeless tap-charger. Quick shots that take two hits to splash. Fire, reposition, fire again.',
    stats: S(0.55, 0.6, 0.7, 0.4, 0.75),
    chargeTime: 0.35, ink: 0.06, minRange: 9, maxRange: 20, dmgMin: 30, dmgFull: 85, splat: 0.7, moveMul: 0.9, chargeMoveMul: 0.7,
    sub: 'skid', special: 'shield', specialCost: 180,
  },
  farsight: {
    from: 'longshot', type: 'charger', cls: 'Charger', name: 'Farsight 9000', price: 7800, level: 16,
    desc: 'The longest beam in the game, with a bipod and a big glass scope. Charging takes patience.',
    stats: S(1.0, 1.0, 0.15, 0.3, 0.3),
    chargeTime: 1.4, ink: 0.22, minRange: 14, maxRange: 46, dmgMin: 40, dmgFull: 180, splat: 0.9, moveMul: 0.85, chargeMoveMul: 0.3,
    sub: 'mine', special: 'barrage', specialCost: 210,
  },
  ripcord: {
    from: 'longshot', type: 'charger', cls: 'Charger', name: 'Ripcord', price: 25000, level: 30, ach: 'charger_splats',
    desc: 'A coil-wound charger whose full-charge beam punches straight through up to three opponents in a line.',
    stats: S(0.9, 1.0, 0.25, 0.45, 0.4),
    chargeTime: 1.05, ink: 0.18, minRange: 12, maxRange: 32, dmgMin: 40, dmgFull: 160, splat: 0.95, pierce: 3, moveMul: 0.88, chargeMoveMul: 0.36,
    sub: 'seeker', special: 'rain', specialCost: 200,
  },
  // ---------------------------------------------------------------- stringers
  longbow: {
    from: 'arcbow', type: 'stringer', cls: 'Stringer', name: 'Steeple Longbow', price: 6600, level: 15,
    desc: 'A tall single-arrow bow. A full draw sends one heavy arrow very far, and it splashes in one hit.',
    stats: S(0.95, 0.9, 0.3, 0.35, 0.55),
    chargeTime: 0.95, ink: 0.13, arrows: 1, minRange: 12, maxRange: 36, dmgMin: 40, dmgFull: 120, speed: 60, splat: 0.8, trail: 0.4, trailEvery: 1.1,
    burstDmg: 30, burstR: 1.4, chargeMoveMul: 0.55, moveMul: 0.85, sub: 'popbomb', special: 'sentry', specialCost: 200,
  },
  fanbow: {
    from: 'arcbow', type: 'stringer', cls: 'Stringer', name: 'Fanfare Bow', price: 4100, level: 10,
    desc: 'Five arrows in a wide fan. Short range, but a full draw carpets the ground with bursting arrows.',
    stats: S(0.5, 0.65, 0.5, 0.75, 0.65),
    chargeTime: 0.6, ink: 0.1, arrows: 5, fan: 1.5, minRange: 7, maxRange: 18, dmgMin: 22, dmgFull: 34, speed: 38, splat: 0.62, trail: 0.36, trailEvery: 1.3,
    burstDmg: 25, burstR: 1.4, chargeMoveMul: 0.62, moveMul: 0.85, sub: 'cluster', special: 'surge', specialCost: 190,
  },
  // ---------------------------------------------------------------- splatanas
  palette: {
    from: 'inkblade', type: 'splatana', cls: 'Splatana', name: 'Palette Knife', price: 3300, level: 8,
    desc: 'An artist\'s palette knife sharpened into a weapon. Fast, light slashes and a quick little chop.',
    stats: S(0.25, 0.6, 0.95, 0.55, 0.95),
    rate: 0.24, ink: 0.022, slashDmg: 45, slashRange: 2.0, waveDmg: 20, chargeTime: 0.4, chopDmg: 70, chopWaveDmg: 55, chopInk: 0.05, waveSpeed: 28, waveRange: 9,
    moveMul: 0.92, sub: 'seeker', special: 'camo', specialCost: 180,
  },
  cleaver: {
    from: 'inkblade', type: 'splatana', cls: 'Splatana', name: 'Great Cleaver', price: 14000, level: 20, ach: 'story_s2',
    desc: 'A butcher\'s cleaver the size of a door. Wide, heavy slashes; the charged chop sends a long, crushing wave.',
    stats: S(0.4, 0.95, 0.45, 0.65, 0.7),
    rate: 0.5, ink: 0.04, slashDmg: 80, slashRange: 2.9, waveDmg: 32, chargeTime: 0.85, chopDmg: 130, chopWaveDmg: 85, chopInk: 0.1, waveSpeed: 24, waveRange: 15,
    moveMul: 0.82, sub: 'sticky', special: 'nova', specialCost: 200,
  },
  // ---------------------------------------------------------------- hoses (new class)
  gardenhose: {
    type: 'hose', cls: 'Hose', name: 'Garden Hose', price: 2000, level: 4,
    desc: 'Hold fire for a continuous jet of ink. It reaches out over a moment, never misses its line and paints a stripe as it sweeps.',
    stats: S(0.42, 0.55, 1.0, 0.7, 0.6),
    hoseRange: 9.5, dps: 190, inkRate: 0.14, reach: 28, endSplat: 0.62, trail: 0.42, rays: 1, cone: 0, moveMul: 0.62,
    sub: 'sprinkler', special: 'rain', specialCost: 180,
  },
  firehose: {
    type: 'hose', cls: 'Hose', name: 'Fire Hose', price: 6000, level: 13,
    desc: 'A brass nozzle on a fat canvas hose. A long, heavy jet that soaks a whole lane. Hard to walk with.',
    stats: S(0.62, 0.55, 1.0, 0.8, 0.4),
    hoseRange: 13, dps: 170, inkRate: 0.18, reach: 24, endSplat: 0.8, trail: 0.5, rays: 1, cone: 0, moveMul: 0.45,
    sub: 'sticky', special: 'shield', specialCost: 200,
  },
  fogger: {
    type: 'hose', cls: 'Hose', name: 'Mist Fogger', price: 3600, level: 9,
    desc: 'A wide misting head. Short reach, but its cone of fog paints a broad wedge and catches anyone inside it.',
    stats: S(0.25, 0.45, 1.0, 0.95, 0.7),
    hoseRange: 6, dps: 150, inkRate: 0.16, reach: 30, endSplat: 0.6, trail: 0.4, rays: 5, cone: 26, moveMul: 0.7,
    sub: 'mine', special: 'camo', specialCost: 170,
  },
  washer: {
    type: 'hose', cls: 'Hose', name: 'Power Washer', price: 16000, level: 22, ach: 'wins_25',
    desc: 'A pressure lance with a gauge. A thin, brutal jet that splashes foes in a blink but barely paints.',
    stats: S(0.52, 0.95, 1.0, 0.35, 0.55),
    hoseRange: 11, dps: 260, inkRate: 0.22, reach: 34, endSplat: 0.42, trail: 0.3, rays: 1, cone: 0, moveMul: 0.55,
    sub: 'popbomb', special: 'jetpack', specialCost: 190,
  },
  // ---------------------------------------------------------------- ringers (new class)
  halo: {
    type: 'ringer', cls: 'Ringer', name: 'Halo Ringer', price: 2500, level: 6,
    desc: 'Throw a spinning ring of ink. It loops out and boomerangs back, painting its path and hitting on the way out and the way home.',
    stats: S(0.5, 0.55, 0.55, 0.6, 0.75),
    rate: 0.55, ink: 0.06, dmg: 45, reachR: 10, curl: 0.28, ringSpeed: 17, rings: 1, ringSize: 0.22, splat: 0.7, trail: 0.42, trailEvery: 1.2, moveMul: 0.78,
    sub: 'popbomb', special: 'barrage', specialCost: 180,
  },
  gemini: {
    type: 'ringer', cls: 'Ringer', name: 'Gemini Rings', price: 5000, level: 12,
    desc: 'Two thin rings at once, looping out on either side and crossing on the way back. Great for clearing corridors.',
    stats: S(0.42, 0.5, 0.5, 0.75, 0.75),
    rate: 0.7, ink: 0.08, dmg: 35, reachR: 8, curl: 0.32, ringSpeed: 16, rings: 2, ringSize: 0.18, splat: 0.62, trail: 0.4, trailEvery: 1.1, moveMul: 0.78,
    sub: 'seeker', special: 'surge', specialCost: 190,
  },
  saturn: {
    type: 'ringer', cls: 'Ringer', name: 'Saturn Ringer', price: 15000, level: 21, ach: 'swatches_all',
    desc: 'A planet with a ring, thrown like a discus. A huge, slow loop that splashes on a single hit.',
    stats: S(0.7, 0.9, 0.3, 0.75, 0.6),
    rate: 0.95, ink: 0.11, dmg: 70, reachR: 13, curl: 0.24, ringSpeed: 15, rings: 1, ringSize: 0.32, splat: 1.0, trail: 0.5, trailEvery: 1.2, moveMul: 0.68,
    sub: 'mine', special: 'sentry', specialCost: 200,
  },
  // ---------------------------------------------------------------- mallets (new class)
  tackhammer: {
    type: 'mallet', cls: 'Mallet', name: 'Tack Hammer', price: 2700, level: 6,
    desc: 'Tap for a quick bonk, or hold to wind up and slam a ring of ink into the floor with a shockwave rolling ahead.',
    stats: S(0.3, 0.8, 0.6, 0.6, 0.8),
    rate: 0.32, ink: 0.04, chargeTime: 0.45, chargeInk: 0.09, reach: 1.6, slamR: 2.3, dmgMax: 130, dmgMin: 55, quickR: 1.4, quickDmg: 55,
    waves: 1, waveDmg: 45, waveSpeed: 20, waveRange: 7, moveMul: 0.85, chargeMoveMul: 0.7, sub: 'popbomb', special: 'nova', specialCost: 180,
  },
  sledge: {
    type: 'mallet', cls: 'Mallet', name: 'Splash Sledge', price: 6800, level: 15,
    desc: 'A paint-can sledgehammer. A slow wind-up, then a huge slam with three shockwaves fanning out.',
    stats: S(0.45, 1.0, 0.3, 0.8, 0.55),
    rate: 0.5, ink: 0.06, chargeTime: 0.95, chargeInk: 0.16, reach: 2.0, slamR: 3.0, dmgMax: 180, dmgMin: 60, quickR: 1.7, quickDmg: 70,
    waves: 3, waveDmg: 55, waveSpeed: 18, waveRange: 10, moveMul: 0.72, chargeMoveMul: 0.5, sub: 'sticky', special: 'surge', specialCost: 200,
  },
  tidebreaker: {
    type: 'mallet', cls: 'Mallet', name: 'Tidebreaker', price: 0, level: 1, story: 'island',
    desc: 'An old ship\'s anchor, salt-worn and humming with sea-glass light. Its full slam raises a five-wave tide that rolls across the floor.',
    stats: S(0.6, 1.0, 0.35, 0.9, 0.6),
    rate: 0.45, ink: 0.055, chargeTime: 0.75, chargeInk: 0.14, reach: 2.0, slamR: 3.2, dmgMax: 170, dmgMin: 60, quickR: 1.6, quickDmg: 65,
    waves: 5, waveDmg: 50, waveSpeed: 19, waveRange: 12, moveMul: 0.78, chargeMoveMul: 0.55, sub: 'mine', special: 'surge', specialCost: 190,
  },
};

// ------------------------------------------------------------------ model specs
// Read by weaponmodels.js. c = main colour, a = accent; every other key is
// class-specific (see the builder for that class).
export const MODELS = {
  // original twelve (these reproduce the first models exactly)
  spritzer: { c: 0xf4f1ea },
  spritzer_jr: { c: 0x8ce06a, tankLen: 0.16, tankR: 0.05 },
  twin: { c: 0xff7a3c },
  roller: {},
  brush: {},
  bucketeer: { c: 0x5bc0ff },
  popper: {},
  whirlpool: {},
  bumbershoot: {},
  longshot: {},
  arcbow: {},
  inkblade: {},
  // shooters
  fizzer: { kind: 'bottle', c: 0x3cc8ff, a: 0xff4d5e },
  pipette: { kind: 'pipette', c: 0xe8f4ff, a: 0x7a5cff },
  marker: { kind: 'marker', c: 0x2b2f45, a: 0xffd21a },
  airbrush: { kind: 'airbrush', c: 0xc9ced8, a: 0xff2e88 },
  restorer: { kind: 'prism' },
  // dualies
  flicklets: { kind: 'round', c: 0xffd21a, a: 0x2b2f45 },
  duet: { kind: 'long', c: 0x1e4bb8, a: 0xe8c06a },
  pinwheels: { kind: 'pinwheel', c: 0x3fd3b0, a: 0xff8ac2 },
  // rollers
  nubbin: { L: 0.62, dw: 0.44, dr: 0.1, cap: 0xffd21a, frame: 0x2b2e3b },
  steamroller: { L: 0.86, dw: 0.96, dr: 0.17, cap: 0x9aa3b5, frame: 0x3d4250, cage: true },
  skyfling: { L: 1.12, dw: 0.58, dr: 0.115, cap: 0x8e5cff, frame: 0x2b2e3b, fins: true },
  // brushes
  quill: { head: 'quill', L: 0.56, c: 0xf4f1ea, a: 0x5bc0ff },
  broom: { head: 'broom', L: 0.84, c: 0xd9a84c, a: 0xb5492e },
  // sloshers
  teapot: { kind: 'teapot', c: 0xf4f1ea, a: 0x5b8cff },
  cauldron: { kind: 'cauldron', c: 0x2f3240, a: 0xff7a00 },
  watering: { kind: 'watering', c: 0x6cc551, a: 0xffd21a },
  // blasters
  pocketpop: { len: 0.16, r: 0.05, bell: 0.075, c: 0x3fd3b0, a: 0xff7a00 },
  boomtube: { len: 0.42, r: 0.048, bell: 0.08, c: 0x8e5cff, a: 0xffd21a, ring: true },
  thunderclap: { len: 0.24, r: 0.07, bell: 0.15, c: 0x2b2f45, a: 0xffd21a, bolts: true },
  // splatlings
  whisk: { n: 4, len: 0.24, drum: 0.08, c: 0xff8ac2, a: 0xf4f1ea, whisk: true },
  cyclone: { n: 8, len: 0.46, drum: 0.12, c: 0x1e6bff, a: 0xffd21a },
  turbine: { n: 5, len: 0.3, drum: 0.09, c: 0xff7a00, a: 0x2b2f45, twin: true },
  // brellas
  parasol: { r: 0.46, seg: 12, h: 0.2, shaft: 0.62, frill: true, a: 0xffffff },
  bastion: { r: 0.66, seg: 6, h: 0.16, shaft: 0.72, rim: true, spike: true, a: 0xc9ced8 },
  // chargers
  snapshot: { barrel: 0.42, body: 0.3, scope: false, c: 0xff7a00, a: 0x2b2f45 },
  pinpoint: { barrel: 0.5, body: 0.32, scope: false, c: 0x3cf03c, a: 0x2b2f45, bead: true },
  farsight: { barrel: 0.92, body: 0.42, scope: 'big', c: 0x2b2f45, a: 0x9fe7ff, bipod: true },
  ripcord: { barrel: 0.7, body: 0.38, scope: true, c: 0xa335ff, a: 0xffd21a, coil: true },
  // stringers
  longbow: { R: 0.5, arc: 0.98, c: 0x9a6a3a, a: 0x2b2e3b },
  fanbow: { R: 0.34, arc: 0.85, c: 0xff8ac2, a: 0xffd21a, fan: true },
  // splatanas
  palette: { kind: 'palette', c: 0xd8dde6, a: 0x9a6a3a },
  cleaver: { kind: 'cleaver', c: 0xc9ced8, a: 0xc0392b },
  // hoses
  gardenhose: { kind: 'garden', c: 0x4fb04a, a: 0xffd21a },
  firehose: { kind: 'fire', c: 0xc0392b, a: 0xd9a84c },
  fogger: { kind: 'fog', c: 0xf4f1ea, a: 0x3fd3b0 },
  washer: { kind: 'lance', c: 0xffd21a, a: 0x2b2f45 },
  // ringers
  halo: { kind: 'halo', c: 0xe8c06a },
  gemini: { kind: 'twin', c: 0xc9ced8 },
  saturn: { kind: 'saturn', c: 0xd9a84c, a: 0x8e5cff },
  // mallets
  tackhammer: { kind: 'tack', L: 0.44, c: 0xd9a84c, a: 0x2b2e3b },
  sledge: { kind: 'can', L: 0.74, c: 0x2b2f45, a: 0xff7a00 },
  tidebreaker: { kind: 'anchor', L: 0.78 },
};

// the original twelve's classes (everything else carries its own `type`)
const LEGACY_TYPES = {
  spritzer: 'shooter', spritzer_jr: 'shooter', twin: 'dualies', roller: 'roller', brush: 'brush', bucketeer: 'slosher',
  popper: 'blaster', whirlpool: 'splatling', bumbershoot: 'brella', longshot: 'charger', arcbow: 'stringer', inkblade: 'splatana',
};
export function weaponTypeOf(id) { return ARSENAL[id]?.type || LEGACY_TYPES[id] || 'shooter'; }
