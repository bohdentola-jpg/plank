// The item catalogue + rolling. Values are US dollars, before condition.
import { RNG, niceRound } from './util.js';

// tier thresholds
export const TIERS = [
  { id: 0, name: 'Junk', min: 0 },
  { id: 1, name: 'Fair find', min: 10 },
  { id: 2, name: 'Good find', min: 50 },
  { id: 3, name: 'Great find', min: 250 },
  { id: 4, name: 'Jackpot', min: 2000 },
];
export function tierOf(v) {
  let t = 0;
  for (const x of TIERS) if (v >= x.min) t = x.id;
  return t;
}
// In a unit you paid real money for, a jackpot has to be worth a real chunk of it:
// a $2,500 clock is a great find in a $26,000 unit, not a jackpot.
export function tierFor(v, paid = 0) {
  const t = tierOf(v);
  return t >= 4 && v < paid * 0.25 ? 3 : t;
}
// what the receipt marks: things worth a decent slice of what you paid
export function standsOut(v, paid = 0) {
  return v >= Math.max(250, paid * 0.15);
}

export const CONDITIONS = [
  { name: 'Rough', m: 0.45, w: 18 },
  { name: 'Fair', m: 0.8, w: 32 },
  { name: 'Good', m: 1.0, w: 30 },
  { name: 'Great', m: 1.25, w: 15 },
  { name: 'Mint', m: 1.6, w: 5 },
];

// [id, name, tags, [lo,hi], size, model, weight, extra]
// size: s = fits a shoebox, m = fits a moving box, l = loose only, x = huge
const RAW = [
  // ---- everyday stuff
  ['sweaters', 'Old sweaters', 'junk household fashion', [2, 12], 's', 'clothes', 14, { notes: ['Smells like cedar and regret.', 'Someone\'s grandma knit these. Probably.'] }],
  ['linens', 'Bed linens', 'household junk', [2, 10], 's', 'clothes', 10, { mp: { n: 3 } }],
  ['hangers', 'Bag of wire hangers', 'junk', [0.5, 3], 's', 'scrap', 8, { notes: ['Hundreds of them. They breed.'] }],
  ['cords', 'Tangled extension cords', 'junk tools garage', [2, 8], 's', 'scrap', 8],
  ['cables', 'Bag of mystery cables', 'tech junk', [1, 6], 's', 'scrap', 8, { notes: ['Every charger ever made. None of them fit anything.'] }],
  ['junk', 'Assorted junk', 'junk', [0.5, 4], 's', 'scrap', 14],
  ['rags', 'Shop rags and tarps', 'junk garage', [0.5, 3], 's', 'scrap', 6],
  ['dishes', 'Mismatched dishes', 'kitchen household', [3, 15], 's', 'plates', 10],
  ['paperbacks', 'Paperback novels', 'books household', [2, 10], 's', 'books', 10, { notes: ['Lots of dog-eared mysteries.'] }],
  ['textbooks', 'Old textbooks', 'books office junk', [1, 6], 's', 'books', 6, { notes: ['Calculus, 4th edition. Never opened.'] }],
  ['phonebooks', 'Stack of phone books', 'junk books', [0.5, 2], 's', 'books', 4],
  ['vhs', 'Box of VHS tapes', 'retro household film', [2, 14], 's', 'vhs', 9, { notes: ['Mostly taped-over game shows.'], mp: (r) => ({ seed: r.int(1, 999) }) }],
  ['pots', 'Pots and pans', 'kitchen', [5, 25], 's', 'pot', 9],
  ['mugs', 'Coffee mugs', 'kitchen junk', [1, 6], 's', 'mug', 8, { notes: ['"World\'s Okayest Dad."'] }],
  ['ornaments', 'Christmas ornaments', 'holiday', [5, 30], 's', 'ornaments', 7],
  ['frames', 'Old picture frames', 'household', [2, 12], 's', 'smallpainting', 7, { mp: (r) => ({ seed: r.int(1, 999), art: 'portrait' }), notes: ['Someone\'s family, smiling at a lake.'] }],
  ['toaster', 'Chrome toaster', 'kitchen', [5, 20], 's', 'toaster', 6],
  ['microwave', 'Microwave', 'kitchen', [10, 35], 'm', 'microwave', 5],
  ['blender', 'Blender', 'kitchen', [5, 25], 's', 'blender', 5],
  ['lamp', 'Table lamp', 'household', [5, 25], 's', 'lamp', 7, { v2: [{ p: 0.04, name: 'Mid-century brass lamp', v: [250, 700], note: 'The good kind. Look at that patina.' }] }],
  ['boardgames', 'Board games', 'toys kids household', [3, 20], 's', 'boardgame', 7, { mp: (r) => ({ seed: r.int(1, 999) }), notes: ['Missing one piece. Always one piece.'] }],
  ['puzzle', 'Jigsaw puzzles', 'household junk', [1, 8], 's', 'boardgame', 5, { mp: (r) => ({ seed: r.int(1, 999), title: 'PUZZLE 1000' }) }],
  ['teddy', 'Stuffed animals', 'kids toys junk', [1, 8], 's', 'teddy', 8, { v2: [{ p: 0.02, name: 'Mohair teddy bear, 1920s', v: [300, 1500], note: 'Glass eyes, stitched nose. Collectors fight over these.' }] }],
  ['cassettes', 'Cassette tapes', 'music retro', [1, 6], 's', 'cassette', 8, { v2: [{ p: 0.006, name: 'Unreleased demo tape', v: [300, 1200], note: 'Hand-labeled. A local band that got famous later.' }] }],
  ['dvds', 'DVD box sets', 'tech household film', [2, 12], 's', 'dvd', 6, { mp: (r) => ({ seed: r.int(1, 999) }) }],
  ['letters', 'Bundle of old letters', 'household antique', [1, 10], 's', 'letters', 5, { v2: [{ p: 0.03, name: '1860s letters, wax seals intact', v: [400, 2500], note: 'Historians will want these.' }], notes: ['"My dearest Ruth…" You put them down.'] }],
  ['photoalbum', 'Photo albums', 'household', [1, 5], 's', 'photoalbum', 6, { notes: ['Somebody\'s whole life in here. You feel weird.'] }],
  ['speakers', 'Bookshelf speakers', 'music tech', [20, 120], 'm', 'speaker', 4],
  ['headphones', 'Headphones', 'tech music', [5, 60], 's', 'headphones', 5],
  ['mixer', 'Stand mixer', 'kitchen', [40, 160], 'm', 'mixer', 4, { v2: [{ p: 0.12, name: 'Avocado-green mixer, 1971', v: [200, 450], note: 'The color alone sells it.' }] }],
  ['teapot', 'Teapot', 'kitchen antique', [5, 40], 's', 'teapot', 5, { v2: [{ p: 0.05, name: 'Sterling silver tea service', v: [600, 2400], mp: { silver: true, c: '#cfd3d8' }, note: 'Hallmarked. Heavy in the best way.' }] }],
  ['china', 'Fine china set', 'kitchen antique', [20, 120], 's', 'plates', 5, { v2: [{ p: 0.05, name: 'Hand-painted porcelain service', v: [500, 1800], note: 'Every plate signed underneath.' }] }],
  ['candlesticks', 'Brass candlesticks', 'antique household', [8, 40], 's', 'candlesticks', 4, { v2: [{ p: 0.06, name: 'Sterling candelabra pair', v: [300, 1200], mp: { silver: true } }] }],
  ['vase', 'Vase', 'household antique art', [5, 40], 's', 'vase', 6, { v2: [{ p: 0.06, name: 'Studio pottery vase', v: [250, 1400], mp: { pattern: true }, note: 'Signed on the bottom by a known potter.' }, { p: 0.005, name: 'Imperial porcelain vase', v: [8000, 40000], mp: { pattern: true, c: '#2e5c9a' }, note: 'Wait. Is that a reign mark? It is. Do not drop it.' }] }],
  ['figurines', 'Porcelain figurines', 'antique household', [3, 30], 's', 'figurine', 6],
  ['lavalamp', 'Lava lamp', 'retro', [10, 45], 's', 'lavalamp', 4],
  ['quilt', 'Patchwork quilt', 'household antique', [10, 60], 's', 'quilt', 5, { v2: [{ p: 0.08, name: 'Hand-stitched 1930s quilt', v: [300, 900], note: 'Feed-sack cotton. Museum-grade.' }], mp: (r) => ({ seed: r.int(1, 99) }) }],
  ['snowglobe', 'Snow globe', 'holiday kids', [2, 15], 's', 'snowglobe', 4],
  ['rotary', 'Rotary phone', 'retro antique', [15, 60], 's', 'rotary', 4],
  ['alarmclock', 'Twin-bell alarm clock', 'retro household', [3, 25], 's', 'alarmclock', 5],
  ['radio', 'Tabletop radio', 'retro antique music', [20, 90], 's', 'radio', 4, { v2: [{ p: 0.08, name: 'Art deco radio, 1938', v: [300, 900], note: 'Bakelite, still hums when you plug it in.' }] }],
  ['typewriter', 'Typewriter', 'retro office antique', [30, 150], 'm', 'typewriter', 4, { v2: [{ p: 0.1, name: 'Portable typewriter, 1930s', v: [300, 700], note: 'Writers pay real money for these.' }] }],
  ['sewing', 'Sewing machine', 'household antique', [20, 120], 'm', 'sewing', 4, { v2: [{ p: 0.08, name: 'Gilded treadle sewing machine', v: [250, 600], note: 'The gold decals are perfect.' }] }],
  ['globe', 'Desk globe', 'office antique science', [15, 80], 's', 'globe', 4, { notes: ['Several of these countries no longer exist.'] }],
  ['perfume', 'Perfume bottles', 'fashion', [5, 40], 's', 'perfume', 4, { v2: [{ p: 0.05, name: 'Unopened vintage perfume', v: [150, 600] }] }],
  ['handbag', 'Handbag', 'fashion', [10, 60], 's', 'handbag', 5, { v2: [{ p: 0.06, name: 'Designer handbag, authentic', v: [900, 4500], note: 'Serial tag checks out. Somebody splurged.' }] }],
  ['jewelrybox', 'Jewelry box', 'fashion household luxury', [10, 60], 's', 'jewelrybox', 4, { v2: [{ p: 0.07, name: 'Jewelry box with a gold brooch', v: [400, 1600] }] }],
  ['costume', 'Costume jewelry', 'fashion household', [3, 30], 's', 'necklace', 6, { v2: [{ p: 0.03, name: 'Sapphire pendant', v: [600, 3000], note: 'Not costume. Not even close.' }] }],
  ['ring', 'Ring', 'fashion luxury', [10, 80], 's', 'ring', 3, { v2: [{ p: 0.06, name: 'Diamond engagement ring', v: [1200, 6000], note: 'There is a story here. You will never know it.' }, { p: 0.02, name: 'Antique emerald ring', v: [2000, 9000] }] }],
  ['watch', 'Wristwatch', 'fashion luxury', [10, 60], 's', 'watch', 4, { mp: { leather: true }, v2: [{ p: 0.04, name: 'Swiss automatic chronograph', v: [1500, 9000], mp: { gold: false, face: '#1d1d1f' }, note: 'Still ticking. Of course it is.' }, { p: 0.06, name: 'Vintage gold dress watch', v: [500, 2200], mp: { gold: true } }] }],
  ['pocketwatch', 'Pocket watch', 'antique luxury', [40, 200], 's', 'pocketwatch', 3, { v2: [{ p: 0.1, name: 'Railroad-grade gold pocket watch', v: [600, 2400] }] }],
  ['coinjar', 'Coin jar', 'household collector', [15, 90], 's', 'coinjar', 5, { notes: ['Heavy. Mostly pennies. Mostly.'], v2: [{ p: 0.06, name: 'Jar of pre-1965 silver dimes', v: [300, 900] }] }],
  ['coinalbum', 'Coin album', 'collector antique', [30, 250], 's', 'coinalbum', 3, { v2: [{ p: 0.08, name: 'Complete silver dollar set', v: [1500, 5000], note: 'Every year, every mint mark.' }] }],
  ['coin', 'Old coin', 'collector', [5, 40], 's', 'coin', 3, { mp: { silver: true }, v2: [{ p: 0.06, name: 'Gold twenty-dollar piece', v: [2200, 4000], mp: { silver: false }, note: 'Solid gold, 1904. It practically glows.' }] }],
  ['stamps', 'Stamp album', 'collector', [10, 90], 's', 'book', 3, { mp: { c: '#3a2a5a', d: 0.05, gilt: true }, v2: [{ p: 0.012, name: 'Sheet of misprinted stamps', v: [5000, 25000], note: 'The plane is upside-down on every one.' }] }],
  ['goldbar', 'Gold bar', 'luxury', [1800, 2400], 's', 'goldbar', 0.25, { notes: ['One troy ounce. Who leaves this in storage?'] }],
  ['envelope', 'Envelope of cash', 'household luxury', [40, 600], 's', 'cash', 1.2, { notes: ['Hidden in a sock. Classic.'], v2: [{ p: 0.1, name: 'Bundle of old silver certificates', v: [800, 3000] }] }],
  ['medals', 'Military medals', 'military antique', [20, 150], 's', 'medal', 4, { v2: [{ p: 0.05, name: 'Distinguished service medal', v: [800, 3000], note: 'With the citation letter. Handle with respect.' }] }],
  ['knife', 'Pocket knife', 'tools outdoor military', [5, 40], 's', 'knife', 5],
  ['ammo', 'Ammo can (empty)', 'military garage', [8, 25], 's', 'ammo', 4],
  ['sword', 'Decorative sword', 'military antique', [40, 250], 'm', 'sword', 2, { v2: [{ p: 0.04, name: 'Antique katana with papers', v: [3000, 15000], note: 'The blade has a hamon line. This is the real thing.' }] }],
  ['egg', 'Jeweled egg', 'luxury antique', [80, 400], 's', 'egg', 0.6, { v2: [{ p: 0.012, name: 'Imperial-workshop jeweled egg', v: [40000, 150000], note: 'There are fifty of these in the world. Now fifty-one.' }] }],
  ['gem', 'Loose gemstone', 'luxury', [50, 400], 's', 'gem', 1, { v2: [{ p: 0.1, name: 'Two-carat sapphire', v: [3000, 12000] }] }],
  ['meteorite', 'Meteorite chunk', 'collector', [150, 800], 's', 'meteorite', 0.8, { v2: [{ p: 0.1, name: 'Iron meteorite, four pounds', v: [2000, 8000], note: 'It fell from space. Then into a box. Then to you.' }] }],
  ['fossil', 'Fossil tooth', 'collector', [40, 300], 's', 'fossil', 1.2, { v2: [{ p: 0.1, name: 'Six-inch megalodon tooth', v: [800, 3000] }] }],

  // ---- music
  ['vinyl', 'Vinyl records', 'music retro', [2, 20], 's', 'vinyl', 10, { mp: (r) => ({ seed: r.int(1, 999) }), v2: [{ p: 0.04, name: 'First-pressing jazz LP', v: [200, 1500], note: 'Deep groove, original label. Collectors will lose it.' }, { p: 0.008, name: 'Misprinted rock LP', v: [2500, 12000], note: 'The withdrawn cover. Maybe a few hundred exist.' }] }],
  ['acoustic', 'Acoustic guitar', 'music', [40, 250], 'm', 'guitar', 4, { v2: [{ p: 0.03, name: 'Pre-war acoustic, all original', v: [3000, 15000], note: 'Spruce top, worn just right. Players dream about these.' }] }],
  ['electric', 'Electric guitar', 'music', [80, 600], 'm', 'guitar', 3, { mp: { electric: true }, v2: [{ p: 0.04, name: 'Signed electric guitar', v: [1200, 5000], note: 'Signed in silver sharpie across the body.' }, { p: 0.01, name: '1959 sunburst electric', v: [20000, 90000], mp: { c: '#c8641a' }, note: 'Serial number checks out. Your hands are shaking.' }] }],
  ['ukulele', 'Ukulele', 'music', [15, 90], 's', 'ukulele', 3],
  ['violin', 'Violin', 'music antique', [40, 400], 'm', 'violin', 2, { v2: [{ p: 0.03, name: 'Old-world violin with label', v: [3000, 18000], note: 'The label inside is in Italian. Get it appraised. Now.' }] }],
  ['trumpet', 'Trumpet', 'music', [40, 300], 'm', 'trumpet', 3],
  ['turntable', 'Turntable', 'music retro', [30, 250], 'm', 'turntable', 3, { v2: [{ p: 0.08, name: 'Audiophile turntable', v: [600, 2000] }] }],
  ['boombox', 'Boombox', 'retro music', [20, 150], 'm', 'boombox', 4, { v2: [{ p: 0.1, name: 'Giant 1980s boombox, mint', v: [400, 1200] }] }],
  ['keyboard', 'Keyboard synth', 'music tech', [40, 300], 'm', 'keyboard', 2, { v2: [{ p: 0.06, name: 'Vintage analog synth', v: [1500, 4500], note: 'All the knobs work. It sounds like 1979.' }] }],

  // ---- tech / retro games
  ['console', 'Game console', 'tech retro kids', [20, 90], 's', 'console', 5, { v2: [{ p: 0.03, name: 'Limited-edition console', v: [500, 2000] }] }],
  ['carts', 'Video game cartridges', 'retro kids', [3, 40], 's', 'cartridge', 7, { mp: (r) => ({ seed: r.int(1, 999) }), v2: [{ p: 0.03, name: 'Rare cartridge, complete in box', v: [400, 3000] }, { p: 0.005, name: 'Factory-sealed cartridge', v: [5000, 30000], note: 'Sealed. Graded, this could be anything.' }] }],
  ['handheld', 'Handheld game system', 'retro kids', [15, 70], 's', 'handheld', 4],
  ['sealedconsole', 'Sealed game console', 'retro collector', [300, 1500], 'm', 'sealedconsole', 0.5, { v2: [{ p: 0.2, name: 'Sealed launch-day console', v: [2500, 8000] }] }],
  ['laptop', 'Laptop', 'tech office', [20, 250], 's', 'laptop', 4, { notes: ['Wiped. Hopefully.'] }],
  ['brickphone', 'Brick phone', 'retro tech', [20, 120], 's', 'brickphone', 3],
  ['camera', 'Film camera', 'tech retro art', [15, 120], 's', 'camera', 4, { v2: [{ p: 0.05, name: 'German rangefinder camera', v: [800, 3500], note: 'The lens alone is worth a fortune.' }] }],

  // ---- sports
  ['baseball', 'Baseball', 'sports kids', [2, 10], 's', 'ball', 6, { mp: { kind: 'baseball' }, v2: [{ p: 0.03, name: 'Signed home run ball', v: [300, 3000], mp: { kind: 'baseball', signed: true }, note: 'With a certificate. Someone caught history.' }] }],
  ['football', 'Football', 'sports', [5, 25], 's', 'ball', 5, { mp: { kind: 'football' }, v2: [{ p: 0.03, name: 'Signed game ball', v: [400, 2500], mp: { kind: 'football' } }] }],
  ['basketball', 'Basketball', 'sports', [5, 25], 's', 'ball', 4, { mp: { kind: 'basketball' } }],
  ['bowling', 'Bowling ball', 'sports', [5, 30], 'm', 'ball', 3, { mp: { kind: 'bowling' } }],
  ['bat', 'Baseball bat', 'sports', [5, 40], 'm', 'bat', 4, { v2: [{ p: 0.03, name: 'Game-used pro bat', v: [600, 4000], note: 'Pine tar and ball marks. Real game use.' }] }],
  ['glove', 'Baseball glove', 'sports', [5, 40], 's', 'glove', 4, { v2: [{ p: 0.03, name: 'Vintage signed glove', v: [300, 1500] }] }],
  ['helmet', 'Football helmet', 'sports', [15, 80], 'm', 'helmet', 3, { v2: [{ p: 0.05, name: 'Signed throwback helmet', v: [500, 2500] }] }],
  ['jersey', 'Team jersey', 'sports fashion', [10, 60], 's', 'jersey', 5, { v2: [{ p: 0.04, name: 'Signed game-worn jersey', v: [800, 6000], note: 'Grass stains included at no extra charge.' }] }],
  ['sneakers', 'Sneakers in the box', 'fashion sports', [15, 120], 's', 'sneakers', 5, { v2: [{ p: 0.08, name: 'Deadstock retro sneakers', v: [400, 2200], note: 'Never worn. Original receipt in the box.' }] }],
  ['trophies', 'Trophies', 'sports kids', [3, 25], 's', 'trophy', 6, { notes: ['Most Improved, 1994.'], v2: [{ p: 0.03, name: 'State championship trophy', v: [300, 900], mp: { silver: true } }] }],
  ['caps', 'Baseball caps', 'sports fashion', [3, 25], 's', 'cap', 5],
  ['racket', 'Tennis racket', 'sports', [5, 40], 'm', 'racket', 3],
  ['skates', 'Roller skates', 'retro sports kids', [10, 60], 's', 'skates', 3],
  ['skateboard', 'Skateboard', 'kids sports', [10, 80], 'm', 'skateboard', 3, { v2: [{ p: 0.06, name: 'Vintage pro-model skateboard', v: [300, 1200] }] }],
  // card stuff (special flow)
  ['binder', 'Binder of trading cards', 'cards sports collector', [0, 0], 's', 'binder', 4, { special: 'cards', cards: 9, quality: 1, mp: { label: 'CARDS' } }],
  ['shoeboxcards', 'Shoebox of cards', 'cards sports kids', [0, 0], 's', 'shoebox', 4, { special: 'cards', cards: 12, quality: 0.7, mp: { label: 'CARDS' } }],
  ['waxbox', 'Sealed box of cards', 'cards collector', [0, 0], 's', 'waxbox', 1, { special: 'wax', cards: 12, quality: 1.6 }],
  ['pack', 'Unopened card pack', 'cards sports kids', [0, 0], 's', 'pack', 2.5, { special: 'pack', cards: 5, quality: 1.2 }],
  ['slab', 'Graded card in a case', 'cards collector', [0, 0], 's', 'cardslab', 0.8, { special: 'slab', cards: 1, quality: 4 }],

  // ---- toys
  ['boxedfig', 'Boxed action figure', 'toys collector', [10, 60], 's', 'boxedfig', 4, { v2: [{ p: 0.05, name: 'Mint-in-box first-wave figure', v: [600, 3000], note: 'The bubble isn\'t even yellowed.' }] }],
  ['robot', 'Tin toy robot', 'toys antique', [40, 250], 's', 'robot', 2, { v2: [{ p: 0.1, name: '1950s robot with original box', v: [800, 4000] }] }],
  ['train', 'Model train set', 'toys antique', [30, 200], 's', 'train', 3, { v2: [{ p: 0.05, name: 'Pre-war brass locomotive', v: [1000, 4000] }] }],
  ['lunchbox', 'Metal lunchbox', 'retro toys', [10, 60], 's', 'lunchbox', 3, { mp: (r) => ({ seed: r.int(1, 999) }), v2: [{ p: 0.1, name: 'Lunchbox with thermos, 1962', v: [150, 600] }] }],
  ['doll', 'Porcelain doll', 'antique toys', [10, 80], 's', 'doll', 3, { notes: ['Its eyes follow you around the unit.'], v2: [{ p: 0.06, name: 'Antique bisque doll', v: [500, 2500] }] }],
  ['comics', 'Comic books', 'collector toys books', [1, 8], 's', 'comic', 7, { mp: (r) => ({ seed: r.int(1, 999) }), v2: [{ p: 0.03, name: 'Key-issue comic, first appearance', v: [800, 6000], note: 'First appearance of a hero you\'ve definitely heard of.' }, { p: 0.004, name: 'Golden-age comic, high grade', v: [15000, 80000], note: 'Bagged, boarded, and nearly perfect. Breathe.' }] }],
  ['gnome', 'Garden gnome', 'junk outdoor', [3, 15], 's', 'gnome', 4, { notes: ['He has seen things.'] }],
  ['flamingo', 'Lawn flamingo', 'junk outdoor', [2, 10], 'm', 'flamingo', 3],

  // ---- tools / garage
  ['drill', 'Power drill', 'tools', [15, 80], 's', 'drill', 6],
  ['wrenches', 'Wrench set', 'tools garage', [20, 120], 's', 'wrenches', 5],
  ['toolbox', 'Toolbox', 'tools garage', [15, 100], 'm', 'toolbox', 5],
  ['chainsaw', 'Chainsaw', 'tools outdoor', [40, 180], 'm', 'chainsaw', 3],
  ['hammer', 'Hammer', 'tools', [3, 15], 's', 'hammer', 6],

  // ---- outdoors
  ['fishingrod', 'Fishing rod', 'outdoor nautical', [10, 80], 'm', 'fishingrod', 4],
  ['tacklebox', 'Tackle box', 'outdoor nautical', [10, 60], 's', 'tacklebox', 4, { v2: [{ p: 0.08, name: 'Tackle box of antique lures', v: [300, 1500], note: 'Hand-painted wooden lures. Collectors bite.' }] }],
  ['lantern', 'Camping lantern', 'outdoor antique nautical', [5, 30], 's', 'lantern', 4],
  ['tent', 'Tent', 'outdoor', [15, 80], 's', 'tent', 4],
  ['poster', 'Rolled poster', 'retro music art film', [5, 40], 's', 'poster', 4, { mp: (r) => ({ seed: r.int(1, 999) }), v2: [{ p: 0.05, name: 'Original concert poster', v: [400, 2500] }] }],
  ['smallpainting', 'Small painting', 'art household', [5, 60], 's', 'smallpainting', 4, { mp: (r) => ({ seed: r.int(1, 9999), art: r.pick(['landscape', 'abstract', 'portrait']) }), v2: [{ p: 0.06, name: 'Signed regional painting', v: [600, 4000], mp: { fancy: true, art: 'landscape' } }, { p: 0.004, name: 'Lost study by a famous painter', v: [30000, 120000], mp: { fancy: true, art: 'masterpiece' }, note: 'There\'s a catalogue number on the back. Call someone.' }] }],

  // ---- the everyday side of the themed units: most of a boat unit is rope, not sextants
  ['rope', 'Coil of boat rope', 'nautical junk', [2, 12], 's', 'rope', 5, { notes: ['Smells like the harbor. It always will.'] }],
  ['lifejackets', 'Life jackets', 'nautical outdoor junk', [3, 15], 's', 'clothes', 4, { mp: { c: '#e8641c', n: 3 } }],
  ['flightmanuals', 'Flight manuals', 'aviation books junk', [1, 10], 's', 'books', 5, { notes: ['Checklists, all of them dog-eared.'] }],
  ['headset', 'Pilot headset', 'aviation tech', [15, 80], 's', 'headphones', 3],
  ['sciencebooks', 'Science textbooks', 'science books junk', [1, 8], 's', 'books', 5, { notes: ['Somebody highlighted every single line.'] }],
  ['moviemags', 'Movie magazines', 'film books junk', [1, 6], 's', 'comic', 4, { mp: (r) => ({ seed: r.int(1, 999) }), notes: ['Every star on the covers is a grandparent now.'] }],
  ['emptywine', 'Empty wine bottle', 'wine junk', [0.5, 3], 's', 'winebottle', 5, { notes: ['Empty. Somebody had a good decade.'] }],
  ['prints', 'Framed art prints', 'art household', [5, 35], 's', 'smallpainting', 4, { mp: (r) => ({ seed: r.int(1, 999), art: r.pick(['abstract', 'landscape']) }), notes: ['Prints. The frame is worth more than the art.'] }],

  // ---- rarer finds (mostly show up at the fancier places)
  // aviation
  ['flightjacket', 'Leather flight jacket', 'aviation fashion', [40, 250], 's', 'flightjacket', 0.8, { v2: [{ p: 0.04, name: 'WWII flight jacket, squadron patch', v: [2500, 9000], note: 'Hand-painted bomber art on the back. Museums call about these.' }] }],
  ['flightwatch', 'Pilot\'s chronograph', 'aviation luxury', [150, 700], 's', 'watch', 0.4, { mp: { face: '#111214', leather: true }, v2: [{ p: 0.04, name: 'Military-issue pilot watch, 1944', v: [6000, 22000], note: 'Case-back engraving matches the service records.' }] }],
  ['altimeter', 'Cockpit gauge', 'aviation collector', [30, 200], 's', 'gauge', 0.8, { v2: [{ p: 0.04, name: 'Gauge from a record-setting racer', v: [2000, 7000], mp: { brass: true } }] }],
  ['goggles', 'Flying goggles', 'aviation antique', [20, 120], 's', 'goggles', 0.8, { v2: [{ p: 0.04, name: 'Goggles worn on a transatlantic flight', v: [800, 3500], note: 'There\'s a newspaper clipping folded in the case.' }] }],
  ['modelplane', 'Model airplane', 'aviation toys', [20, 150], 's', 'modelplane', 1.2, { v2: [{ p: 0.04, name: 'Airline desk model, factory issue', v: [600, 2500], mp: { c: '#d0d4d8' } }] }],
  // nautical
  ['compass', 'Brass compass', 'nautical antique', [25, 150], 's', 'compass', 1.0, { v2: [{ p: 0.04, name: 'Binnacle compass, 1890s', v: [1500, 5000] }] }],
  ['sextant', 'Sextant', 'nautical science antique', [150, 800], 's', 'sextant', 0.35, { v2: [{ p: 0.04, name: 'Navigator\'s sextant with papers', v: [4000, 12000], note: 'Used to cross the Pacific. The logbook is in the case.' }] }],
  ['shipbottle', 'Ship in a bottle', 'nautical antique', [15, 90], 's', 'shipbottle', 1.0, { v2: [{ p: 0.04, name: 'Sailor-made ship in a bottle, 1880s', v: [500, 2000] }] }],
  ['divinghelmet', 'Brass diving helmet', 'nautical antique', [800, 3000], 'm', 'divinghelmet', 0.15, { notes: ['Heavy as a bowling ball. Two bowling balls.'], v2: [{ p: 0.06, name: 'Navy diving helmet, matching numbers', v: [12000, 30000] }] }],
  ['telescope', 'Brass telescope', 'nautical science antique', [60, 350], 's', 'telescope', 0.6, { v2: [{ p: 0.04, name: 'Captain\'s telescope, engraved', v: [2500, 8000] }] }],
  // science
  ['microscope', 'Brass microscope', 'science antique', [40, 250], 's', 'microscope', 0.7, { v2: [{ p: 0.04, name: 'Victorian microscope with slides', v: [3000, 9000] }] }],
  ['orrery', 'Orrery', 'science antique luxury', [400, 2000], 'm', 'orrery', 0.15, { notes: ['A little clockwork solar system. It still turns.'], v2: [{ p: 0.05, name: 'Clockwork orrery, 1800s', v: [15000, 45000] }] }],
  ['trilobite', 'Trilobite fossil', 'science collector', [30, 200], 's', 'trilobite', 0.8, { v2: [{ p: 0.04, name: 'Museum-grade trilobite plate', v: [2000, 8000] }] }],
  ['geode', 'Amethyst geode', 'science kids', [10, 80], 's', 'geode', 1.4, { v2: [{ p: 0.03, name: 'Gem-grade amethyst geode', v: [600, 2500], mp: { c: '#9a3ad8' } }] }],
  ['patch', 'Space mission patch', 'science collector', [10, 60], 's', 'patch', 1.0, { v2: [{ p: 0.02, name: 'Patch flown on a lunar mission', v: [8000, 30000], note: 'Comes with a signed letter. It went to the moon and back.' }] }],
  // film
  ['filmreel', 'Film reels in cans', 'film retro', [10, 80], 's', 'filmcans', 1.6, { v2: [{ p: 0.015, name: 'Lost silent film reels', v: [5000, 40000], note: 'Nobody has seen this movie since 1927. Until now.' }] }],
  ['clapper', 'Clapperboard', 'film collector', [15, 90], 's', 'clapper', 1.0, { v2: [{ p: 0.03, name: 'Clapperboard from a famous production', v: [3000, 10000] }] }],
  ['filmcamera', 'Movie camera', 'film antique', [80, 500], 'm', 'filmcamera', 0.5, { v2: [{ p: 0.04, name: 'Studio cine camera, 1930s', v: [6000, 20000] }] }],
  ['statuette', 'Gold award statuette', 'film luxury', [40, 300], 's', 'statuette', 0.4, { notes: ['Best Supporting Something.'], v2: [{ p: 0.015, name: 'Real film-academy statuette', v: [50000, 200000], note: 'The engraving is real. Someone is going to want this back.' }] }],
  ['prophelmet', 'Movie prop helmet', 'film collector', [60, 300], 's', 'prophelmet', 0.5, { v2: [{ p: 0.03, name: 'Screen-used hero helmet', v: [15000, 60000], note: 'Scuffs match the stills. Fans will lose their minds.' }] }],
  // wine
  ['wine', 'Bottle of wine', 'wine', [8, 60], 's', 'winebottle', 2.0, { v2: [{ p: 0.03, name: 'First-growth Bordeaux, 1961', v: [3000, 15000], note: 'The cork is perfect. Do NOT drink this.' }] }],
  ['winecase', 'Case of wine', 'wine luxury', [150, 900], 'm', 'winecase', 0.35, { v2: [{ p: 0.04, name: 'Case of cult cabernet', v: [8000, 30000] }] }],
  ['whiskey', 'Old whiskey bottle', 'wine collector', [20, 150], 's', 'whiskey', 1.0, { v2: [{ p: 0.03, name: 'Prohibition-era bourbon, sealed', v: [4000, 18000], note: 'Tax stamp from 1917. It survived Prohibition in a crawlspace.' }] }],
  // art + fancy
  ['bronze', 'Bronze sculpture', 'art luxury', [150, 900], 'm', 'bronze', 0.35, { v2: [{ p: 0.04, name: 'Signed bronze by a listed sculptor', v: [15000, 80000], note: 'Foundry stamp on the base. Numbered 3 of 8.' }] }],
  ['icon', 'Gilded icon', 'art antique', [100, 600], 's', 'icon', 0.4, { v2: [{ p: 0.04, name: 'Icon with real gold leaf, 1700s', v: [6000, 25000] }] }],
  ['glasslamp', 'Leaded glass lamp', 'antique art', [80, 400], 'm', 'glasslamp', 0.5, { v2: [{ p: 0.03, name: 'Signed leaded-glass lamp', v: [8000, 40000], note: 'The signature\'s on the bronze base. Every piece of glass is original.' }] }],
  ['tiara', 'Tiara', 'luxury fashion antique', [400, 2500], 's', 'tiara', 0.15, { v2: [{ p: 0.04, name: 'Diamond tiara, 1910', v: [40000, 180000], note: 'Platinum, old-cut diamonds. Royals wore things like this.' }] }],
  ['diamonds', 'Diamond necklace', 'luxury fashion', [1000, 5000], 's', 'necklace', 0.12, { mp: { gem: '#eef8ff', silver: true }, v2: [{ p: 0.03, name: 'Necklace from a royal estate', v: [60000, 250000] }] }],
  ['cufflinks', 'Gold cufflinks', 'luxury fashion', [40, 300], 's', 'cufflinks', 0.8, { v2: [{ p: 0.04, name: 'Sapphire cufflinks, signed', v: [1500, 5000] }] }],
  ['luxwatch', 'Platinum watch', 'luxury', [1500, 6000], 's', 'watch', 0.12, { mp: { face: '#1d3557' }, v2: [{ p: 0.03, name: 'Perpetual calendar watch, one of twelve', v: [60000, 300000], note: 'Twelve made. This is number seven.' }] }],
  ['silverbar', 'Silver bars', 'luxury', [300, 900], 's', 'silverbar', 0.3],
  ['goldcoins', 'Roll of gold coins', 'luxury collector', [2000, 6000], 's', 'coinroll', 0.1, { v2: [{ p: 0.05, name: 'Shipwreck gold coins', v: [30000, 120000], note: 'Salt-crusted. Pulled off the ocean floor in the 70s.' }] }],
  ['pen', 'Fountain pen', 'luxury', [20, 200], 's', 'pen', 0.8, { v2: [{ p: 0.03, name: 'Limited-edition gold fountain pen', v: [2000, 8000] }] }],
  ['snuffbox', 'Enamel snuff box', 'antique luxury', [100, 600], 's', 'snuffbox', 0.4, { v2: [{ p: 0.04, name: 'Jeweled gold snuff box', v: [15000, 60000] }] }],
  ['humidor', 'Humidor of cigars', 'luxury', [60, 400], 's', 'humidor', 0.6, { v2: [{ p: 0.04, name: 'Pre-embargo cigars, sealed box', v: [4000, 15000] }] }],
  // sports + collectibles
  ['autographs', 'Autograph book', 'collector sports', [10, 120], 's', 'book', 1.0, { mp: { c: '#2a4a3a', gilt: true }, v2: [{ p: 0.02, name: 'Autograph book: the whole 1927 lineup', v: [15000, 60000], note: 'Every signature on one page. Signed in the dugout.' }] }],
  ['champring', 'Championship ring', 'sports luxury', [400, 2000], 's', 'ring', 0.15, { mp: { gem: '#e0b64a' }, v2: [{ p: 0.03, name: 'Players\' championship ring', v: [20000, 90000] }] }],
  ['ticket', 'Ticket stub', 'sports collector', [5, 60], 's', 'ticket', 1.5, { v2: [{ p: 0.02, name: 'Full ticket from a perfect game', v: [2000, 9000], note: 'Never torn. Somebody stayed home that day.' }] }],
  ['gradedgame', 'Graded video game', 'retro collector', [150, 1200], 's', 'gradedgame', 0.3, { v2: [{ p: 0.04, name: 'Sealed first-print game, graded 9.8', v: [20000, 100000], mp: { grade: '9.8' } }] }],
  ['firstedition', 'First edition book', 'books collector antique', [30, 300], 's', 'book', 0.8, { mp: { c: '#5a2a1a', gilt: true, d: 0.05 }, v2: [{ p: 0.03, name: 'Signed first edition', v: [8000, 40000], note: 'Signed to the author\'s editor. In the dust jacket.' }] }],
  // music
  ['saxophone', 'Saxophone', 'music', [150, 800], 'm', 'saxophone', 0.6, { v2: [{ p: 0.04, name: 'Vintage Paris-made saxophone', v: [5000, 15000], note: 'Original lacquer. Jazz players will fight over it.' }] }],
  ['sequins', 'Sequined stage outfit', 'music fashion', [40, 250], 's', 'sequin', 0.5, { v2: [{ p: 0.02, name: 'Stage-worn jumpsuit', v: [20000, 80000], note: 'Rhinestones, cape, the works. There are photos of the show.' }] }],
  // the doorstop. Never rolled by weight: one item in ten thousand turns into it.
  ['doorstop', 'Painted doorstop', 'junk household', [0.5, 2], 's', 'doorstop', 0, { special: 'sleeper', notes: ['Heavy little lump of concrete. Somebody painted it gray.'] }],
];

// big loose things you can see from the doorway
const LOOSE = [
  ['sofa', 'Sofa', 'household', [20, 250], 'x', 'sofa', 5, { v2: [{ p: 0.04, name: 'Mid-century designer sofa', v: [1500, 5000] }] }],
  ['armchair', 'Armchair', 'household', [15, 150], 'l', 'armchair', 4, { v2: [{ p: 0.04, name: 'Designer lounge chair', v: [1200, 4500] }] }],
  ['mattress', 'Mattress', 'junk household', [0, 5], 'l', 'mattress', 6, { notes: ['Absolutely not.', 'There is a stain shaped like Ohio.'] }],
  ['bookshelf', 'Bookshelf', 'household books', [20, 120], 'l', 'bookshelf', 3],
  ['table', 'Dining table', 'household', [30, 300], 'x', 'table', 3, { v2: [{ p: 0.08, name: 'Solid walnut farm table', v: [600, 1800] }] }],
  ['chair', 'Kitchen chair', 'household junk', [5, 40], 'm', 'chair', 6],
  ['rocker', 'Rocking chair', 'antique', [20, 150], 'l', 'rocker', 3],
  ['floorlamp', 'Floor lamp', 'household', [10, 80], 'l', 'floorlamp', 4],
  ['gclock', 'Grandfather clock', 'antique', [200, 1200], 'l', 'gclock', 1.5, { v2: [{ p: 0.08, name: '18th-century tall case clock', v: [4000, 15000], note: 'Hand-painted moon dial. Unreal.' }] }],
  ['piano', 'Upright piano', 'music antique', [0, 400], 'x', 'piano', 1.5, { notes: ['"Free to a good home," usually.'], v2: [{ p: 0.04, name: 'Art-case piano', v: [4000, 12000] }] }],
  ['fridge', 'Refrigerator', 'kitchen', [30, 250], 'l', 'fridge', 3],
  ['washer', 'Washing machine', 'household', [40, 200], 'l', 'washer', 3],
  ['crt', 'CRT television', 'retro household', [5, 60], 'm', 'crt', 5, { notes: ['Weighs as much as a small car.'] }],
  ['flattv', 'Flat-screen TV', 'household tech', [40, 250], 'l', 'flattv', 3],
  ['painting', 'Painting', 'art', [10, 120], 'l', 'painting', 3, { mp: (r) => ({ seed: r.int(1, 9999), art: r.pick(['landscape', 'abstract', 'portrait']) }), v2: [{ p: 0.06, name: 'Painting by a listed artist', v: [800, 6000], mp: { fancy: true } }, { p: 0.006, name: 'Lost masterpiece', v: [40000, 250000], mp: { fancy: true, art: 'masterpiece' }, note: 'Auction houses are going to call you back very fast.' }] }],
  ['rug', 'Rolled rug', 'household antique', [10, 120], 'l', 'rug', 3, { v2: [{ p: 0.08, name: 'Hand-knotted Persian rug', v: [800, 6000] }] }],
  ['mannequin', 'Mannequin', 'fashion', [10, 60], 'l', 'mannequin', 3, { notes: ['You screamed a little. It\'s fine.'] }],
  ['arcade', 'Arcade cabinet', 'retro collector', [300, 1500], 'x', 'arcade', 1.2, { v2: [{ p: 0.1, name: 'Rare arcade cabinet, working', v: [2500, 6000] }] }],
  ['pinball', 'Pinball machine', 'retro collector', [800, 4000], 'x', 'pinball', 0.7],
  ['jukebox', 'Jukebox', 'retro music collector', [800, 5000], 'x', 'jukebox', 0.6],
  ['slot', 'Slot machine', 'retro collector', [400, 2000], 'l', 'slot', 0.8],
  ['barberchair', 'Barber chair', 'antique collector', [300, 1500], 'l', 'barberchair', 0.8],
  ['gumball', 'Gumball machine', 'retro kids', [30, 200], 'l', 'gumball', 1.5],
  ['vending', 'Vending machine', 'retro', [150, 800], 'x', 'vending', 0.8],
  ['armor', 'Suit of armor', 'antique luxury', [1500, 6000], 'x', 'armor', 0.25, { notes: ['Somebody named him. His name was probably Gerald.'] }],
  ['xmastree', 'Artificial Christmas tree', 'holiday', [5, 30], 'l', 'xmastree', 3],
  ['amp', 'Guitar amp', 'music', [40, 300], 'm', 'amp', 3],
  ['drumkit', 'Drum kit', 'music', [150, 700], 'x', 'drumkit', 2],
  ['golfbag', 'Golf clubs', 'sports outdoor', [30, 300], 'l', 'golfbag', 3],
  ['weights', 'Weight bench', 'sports', [40, 200], 'x', 'weights', 2],
  ['treadmill', 'Treadmill', 'sports', [50, 300], 'x', 'treadmill', 2, { notes: ['Used once. Clothes rack ever since.'] }],
  ['exbike', 'Exercise bike', 'sports', [30, 150], 'l', 'exbike', 2],
  ['punchbag', 'Punching bag', 'sports', [20, 90], 'l', 'punchbag', 2],
  ['bike', 'Bicycle', 'sports outdoor kids', [20, 120], 'x', 'bike', 4, { v2: [{ p: 0.06, name: 'Vintage road racer', v: [500, 1500], note: 'Hand-built steel frame. Someone loved this.' }] }],
  ['kayak', 'Kayak', 'outdoor', [100, 400], 'x', 'kayak', 1.5],
  ['surfboard', 'Surfboard', 'outdoor', [60, 350], 'l', 'surfboard', 1.5],
  ['skis', 'Skis', 'outdoor sports', [20, 120], 'l', 'skis', 2],
  ['grill', 'Kettle grill', 'outdoor', [20, 90], 'l', 'grill', 2.5],
  ['generator', 'Generator', 'tools outdoor', [100, 450], 'l', 'generator', 2],
  ['mower', 'Lawn mower', 'outdoor garage', [30, 150], 'l', 'mower', 2.5],
  ['wheelbarrow', 'Wheelbarrow', 'garage outdoor', [15, 60], 'l', 'wheelbarrow', 2],
  ['tires', 'Stack of tires', 'garage junk', [10, 60], 'l', 'tires', 3],
  ['ladder', 'Aluminum ladder', 'tools garage', [20, 80], 'l', 'ladder', 2.5],
  ['neon', 'Neon sign', 'retro garage collector', [150, 900], 'l', 'neon', 1, { v2: [{ p: 0.1, name: '1950s porcelain neon sign', v: [1500, 5000] }] }],
  ['motorcycle', 'Motorcycle', 'garage vehicles', [600, 3500], 'x', 'motorcycle', 0.5, { v2: [{ p: 0.15, name: 'Vintage café racer', v: [6000, 18000], note: 'Matching numbers. Restorers will line up.' }] }],
  ['tarpcar', 'Car under a tarp', 'garage vehicles', [800, 6000], 'x', 'tarpcar', 0.35, { notes: ['You pull the tarp. Dust everywhere. Worth it.'], v2: [{ p: 0.12, name: 'Classic muscle car', v: [15000, 45000], note: 'Big block. Original paint under the dust.' }, { p: 0.03, name: 'European sports car', v: [60000, 180000], note: 'Someone parked this here in 1987 and forgot. How.' }] }],
  ['dollhouse', 'Dollhouse', 'toys kids', [30, 200], 'l', 'dollhouse', 1.5],
  ['rockinghorse', 'Rocking horse', 'toys antique', [30, 250], 'l', 'rockinghorse', 1.5],
  ['boxfan', 'Box fan', 'household junk', [5, 15], 'm', 'boxfan', 3],
  ['propeller', 'Wooden propeller', 'aviation antique', [300, 1500], 'l', 'propeller', 0.4, { v2: [{ p: 0.05, name: 'Propeller from a 1920s biplane', v: [8000, 25000], note: 'Laminated mahogany. The maker\'s decal is still there.' }] }],
  ['radialengine', 'Radial airplane engine', 'aviation', [2000, 8000], 'l', 'radialengine', 0.15, { notes: ['Nine cylinders and a lot of opinions about oil.'], v2: [{ p: 0.06, name: 'Engine from a famous racing plane', v: [30000, 90000] }] }],
  ['galleycart', 'Airline galley cart', 'aviation retro', [80, 400], 'l', 'galleycart', 0.6],
  ['shipwheel', 'Ship\'s wheel', 'nautical antique', [100, 600], 'l', 'shipwheel', 0.6, { v2: [{ p: 0.04, name: 'Steamship wheel with brass hub', v: [3000, 12000] }] }],
  ['movieposter', 'Framed movie poster', 'film art retro', [30, 200], 'l', 'movieposter', 1.0, { mp: (r) => ({ seed: r.int(1, 999) }), v2: [{ p: 0.03, name: 'Original one-sheet, first release', v: [4000, 20000], mp: { fancy: true } }] }],
  ['stainedglass', 'Stained glass window', 'art antique', [150, 900], 'l', 'stainedglass', 0.4, { mp: (r) => ({ seed: r.int(1, 999) }), v2: [{ p: 0.03, name: 'Studio-made church window panel', v: [12000, 50000] }] }],
  ['easel', 'Easel with a painting', 'art', [50, 300], 'l', 'easel', 0.8, { mp: (r) => ({ seed: r.int(1, 9999), art: r.pick(['abstract', 'landscape', 'portrait']) }), v2: [{ p: 0.03, name: 'Unfinished canvas by a famous painter', v: [20000, 120000], mp: { art: 'masterpiece' }, note: 'Never finished. Never shown. Never mind — it\'s yours.' }] }],
  ['goldrecord', 'Framed gold record', 'music collector', [100, 600], 'l', 'goldrecord', 0.4, { v2: [{ p: 0.04, name: 'Gold record awarded to the band', v: [8000, 25000] }] }],
  ['scooter', 'Vintage scooter', 'vehicles retro garage', [300, 1500], 'x', 'scooter', 0.25, { v2: [{ p: 0.06, name: 'Italian scooter, 1958, restored', v: [6000, 15000] }] }],
  ['gaspump', 'Old gas pump', 'retro garage', [300, 1500], 'l', 'gaspump', 0.25, { v2: [{ p: 0.06, name: 'Porcelain gas pump, 1940s', v: [6000, 18000] }] }],
];

function parse(row, loose) {
  const [id, name, tags, v, size, model, w, extra = {}] = row;
  return { id, name, tags: tags.split(' '), v, size, model, w, loose, ...extra };
}

export const DEFS = {};
export const SMALL = [];
export const BIG = [];
for (const r of RAW) {
  const d = parse(r, false);
  DEFS[d.id] = d;
  SMALL.push(d);
}
for (const r of LOOSE) {
  const d = parse(r, true);
  DEFS[d.id] = d;
  BIG.push(d);
}

// ---------------------------------------------------------------- containers
export const CONTAINERS = {
  cardboard: { name: 'Moving box', cap: [1, 4], fill: 'theme', w: 10 },
  banker: { name: 'File box', cap: [1, 3], fill: 'theme', w: 2 },
  tote: { name: 'Plastic tote', cap: [2, 5], fill: 'theme', w: 4 },
  bag: { name: 'Trash bag', cap: [1, 4], fill: 'soft', w: 4 },
  duffel: { name: 'Duffel bag', cap: [1, 3], fill: 'soft', w: 1.2 },
  suitcase: { name: 'Suitcase', cap: [1, 4], fill: 'soft', w: 1.5 },
  trunk: { name: 'Steamer trunk', cap: [2, 6], fill: 'old', w: 1 },
  footlocker: { name: 'Footlocker', cap: [2, 5], fill: 'theme', w: 0.8 },
  crate: { name: 'Wooden crate', cap: [1, 4], fill: 'theme', w: 1 },
  cooler: { name: 'Cooler', cap: [1, 3], fill: 'theme', w: 0.8 },
  dresser: { name: 'Dresser', cap: [3, 6], fill: 'soft', w: 2, big: true },
  nightstand: { name: 'Nightstand', cap: [1, 3], fill: 'soft', w: 1.2 },
  filecab: { name: 'Filing cabinet', cap: [2, 4], fill: 'office', w: 1, big: true },
  toolchest: { name: 'Tool chest', cap: [3, 6], fill: 'tools', w: 1, big: true },
  wardrobe: { name: 'Wardrobe', cap: [2, 5], fill: 'soft', w: 0.8, big: true },
  safe: { name: 'Safe', cap: [1, 3], fill: 'safe', w: 0.35, locked: true },
  guitarcase: { name: 'Guitar case', cap: [1, 1], fill: 'guitar', w: 0 },
};

// tags each container prefers on top of the unit theme
const FILL_TAGS = {
  soft: { fashion: 4, household: 3, junk: 3 },
  old: { antique: 4, household: 2, fashion: 1, military: 1, luxury: 0.6 },
  office: { office: 4, books: 2, junk: 2, collector: 1 },
  tools: { tools: 6, garage: 3 },
  safe: { luxury: 5, collector: 3, antique: 2 },
};

// ---------------------------------------------------------------- labels
const LABELS = {
  household: ['MISC', 'LIVING RM', 'BEDROOM', 'STUFF', 'HOUSE', 'BATHROOM', 'DEN'],
  kitchen: ['KITCHEN', 'DISHES', 'POTS', 'CHINA', 'KITCHEN 2'],
  sports: ['SPORTS', 'GAME DAY', 'TROPHIES', 'GARAGE'],
  cards: ['CARDS', 'BASEBALL\nCARDS', 'KEEP OUT', 'CARDS\n87-92'],
  music: ['RECORDS', 'MUSIC', 'TAPES', 'VINYL', 'GEAR'],
  tools: ['TOOLS', 'SHOP', 'HARDWARE', 'GARAGE'],
  garage: ['GARAGE', 'PARTS', 'SHOP', 'CAR STUFF'],
  kids: ['TOYS', 'KIDS', 'JAKE', 'EMMA', 'BABY'],
  toys: ['TOYS', 'GAMES', 'TOY CHEST'],
  collector: ['COLLECTION', 'DO NOT\nOPEN', 'FRAGILE', 'KEEP', 'COMICS'],
  antique: ['GRANDMA', 'FRAGILE', 'ESTATE', 'HEIRLOOMS', 'OLD STUFF'],
  retro: ['80s', 'GAMES', 'OLD TECH', 'ELECTRONICS'],
  tech: ['ELECTRONICS', 'CABLES', 'COMPUTER'],
  outdoor: ['CAMPING', 'FISHING', 'GEAR', 'CABIN'],
  fashion: ['CLOTHES', 'SHOES', 'WINTER', 'CLOSET', 'PURSES'],
  books: ['BOOKS', 'BOOKS', 'READING'],
  holiday: ['XMAS', 'HALLOWEEN', 'LIGHTS', 'DECOR'],
  office: ['FILES', 'OFFICE', 'TAXES', 'ARCHIVE', 'RECORDS'],
  luxury: ['FRAGILE', 'VALUABLE', 'HANDLE\nWITH CARE', 'SILVER'],
  military: ['ARMY', 'SERVICE', 'UNIFORMS', 'MEDALS'],
  art: ['ART', 'FRAGILE', 'PRINTS'],
  junk: ['MISC', 'STUFF', 'JUNK', '???', 'SORT\nLATER', 'MORE'],
  aviation: ['HANGAR', 'FLIGHT', 'AIRCRAFT\nPARTS', 'PILOT'],
  nautical: ['BOAT', 'MARINA', 'SHIP\nSTUFF', 'NAUTICAL'],
  science: ['LAB', 'SPECIMENS', 'INSTRUMENTS'],
  film: ['FILM', 'PROPS', 'STUDIO', 'MOVIE\nSTUFF'],
  wine: ['WINE', 'CELLAR', 'VINTAGE'],
};
const GENERIC = ['MISC', 'STUFF', 'BOX 4', 'MOVE', '???', 'MORE', 'SORT LATER', 'GARAGE', 'BEDROOM'];

export function labelFor(tag, rng) {
  return rng.pick(LABELS[tag] || GENERIC);
}
export function genericLabel(rng) {
  return rng.pick(GENERIC);
}

// ---------------------------------------------------------------- rolling
// tagWeights: { tag: weight }. returns a def.
export function pickDef(pool, tagWeights, rng, filter) {
  return rng.weighted(pool.filter((d) => !filter || filter(d)), (d) => {
    let s = 0;
    for (const t of d.tags) s += tagWeights[t] || 0;
    return d.w * (0.08 + s);
  });
}

let uidN = 0;

// A place's luck helps, but rare stays rare: the odds of a rare version grow slowly with it.
export function rareOdds(luck) {
  return 0.65 + (luck - 1) * 0.32;
}
// Rich people's fine things are worth more. Their extension cords aren't.
const FINE = new Set(['luxury', 'art', 'antique', 'collector', 'wine']);
function wealthMul(def, wealth) {
  if (wealth <= 1) return wealth;
  if (def.tags.includes('junk')) return 1 + (wealth - 1) * 0.15;
  if (def.tags.some((t) => FINE.has(t))) return wealth;
  return 1 + (wealth - 1) * 0.45;
}
// One small thing in ten thousand is secretly the doorstop. (?qa&nugget raises it.)
export const SLEEPER = { odds: 1 / 10000, value: 1000000, name: 'The Doorstop Nugget' };

// make an instance: rolled name/variant/condition/value
export function rollItem(def, rng, { luck = 1, wealth = 1 } = {}) {
  if (!def.special && !def.loose && def.size === 's' && rng.chance(SLEEPER.odds)) def = DEFS.doorstop;
  const inst = {
    uid: 'i' + Date.now().toString(36) + (uidN++).toString(36) + rng.int(0, 999),
    def: def.id,
    name: def.name,
    tags: def.tags,
    size: def.size,
    model: def.model,
    mp: typeof def.mp === 'function' ? def.mp(rng) : { ...(def.mp || {}) },
    special: def.special || null,
    note: def.notes ? rng.pick(def.notes) : null,
    variant: null,
  };
  inst.mp.seed = inst.mp.seed ?? rng.int(1, 99999);
  let v = def.v;
  if (def.v2) {
    for (const vr of def.v2) {
      if (rng.chance(vr.p * rareOdds(luck))) {
        inst.name = vr.name;
        inst.variant = vr.name;
        v = vr.v;
        if (vr.note) inst.note = vr.note;
        if (vr.mp) Object.assign(inst.mp, vr.mp);
        break;
      }
    }
  }
  if (inst.special === 'sleeper') {
    inst.cond = 'Rough';
    inst.value = 1;
    inst.mp.revealed = false;
    return inst;
  }
  if (inst.special) {
    inst.value = 0;
    inst.cond = null;
    inst.cards = def.cards;
    inst.quality = def.quality * Math.sqrt(luck);
    return inst;
  }
  const cond = rng.weighted(CONDITIONS);
  inst.cond = cond.name;
  // variants hold their value anywhere; the very richest places still push them up a bit
  const vMul = inst.variant ? (wealth > 2 ? Math.pow(wealth / 2, 0.75) : 1) : wealthMul(def, wealth);
  let base = rng.skew(v[0], v[1], 2.2) * cond.m * vMul;
  inst.value = base < 10 ? Math.max(0.5, Math.round(base * 2) / 2) : niceRound(base);
  return inst;
}

export function tierName(v) {
  return TIERS[tierOf(v)].name;
}

// average value of a def ignoring variants (used by bidders to "eyeball" loose items).
// The regulars lowball big stuff at the old lots (that's where the deals are); past the
// Vault they know a hangar's propeller isn't a garage-sale propeller.
export function eyeball(def, wealth = 1) {
  return (def.v[0] + def.v[1]) * 0.4 * wealthMul(def, Math.max(1, wealth / 2));
}
