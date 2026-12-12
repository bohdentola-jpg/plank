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
  ['vhs', 'Box of VHS tapes', 'retro household', [2, 14], 's', 'vhs', 9, { notes: ['Mostly taped-over game shows.'], mp: (r) => ({ seed: r.int(1, 999) }) }],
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
  ['dvds', 'DVD box sets', 'tech household', [2, 12], 's', 'dvd', 6, { mp: (r) => ({ seed: r.int(1, 999) }) }],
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
  ['globe', 'Desk globe', 'office antique', [15, 80], 's', 'globe', 4, { notes: ['Several of these countries no longer exist.'] }],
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
  ['fishingrod', 'Fishing rod', 'outdoor', [10, 80], 'm', 'fishingrod', 4],
  ['tacklebox', 'Tackle box', 'outdoor', [10, 60], 's', 'tacklebox', 4, { v2: [{ p: 0.08, name: 'Tackle box of antique lures', v: [300, 1500], note: 'Hand-painted wooden lures. Collectors bite.' }] }],
  ['lantern', 'Camping lantern', 'outdoor antique', [5, 30], 's', 'lantern', 4],
  ['tent', 'Tent', 'outdoor', [15, 80], 's', 'tent', 4],
  ['poster', 'Rolled poster', 'retro music art', [5, 40], 's', 'poster', 4, { mp: (r) => ({ seed: r.int(1, 999) }), v2: [{ p: 0.05, name: 'Original concert poster', v: [400, 2500] }] }],
  ['smallpainting', 'Small painting', 'art household', [5, 60], 's', 'smallpainting', 4, { mp: (r) => ({ seed: r.int(1, 9999), art: r.pick(['landscape', 'abstract', 'portrait']) }), v2: [{ p: 0.06, name: 'Signed regional painting', v: [600, 4000], mp: { fancy: true, art: 'landscape' } }, { p: 0.004, name: 'Lost study by a famous painter', v: [30000, 120000], mp: { fancy: true, art: 'masterpiece' }, note: 'There\'s a catalogue number on the back. Call someone.' }] }],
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
// make an instance: rolled name/variant/condition/value
export function rollItem(def, rng, { luck = 1, wealth = 1 } = {}) {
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
      if (rng.chance(vr.p * luck)) {
        inst.name = vr.name;
        inst.variant = vr.name;
        v = vr.v;
        if (vr.note) inst.note = vr.note;
        if (vr.mp) Object.assign(inst.mp, vr.mp);
        break;
      }
    }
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
  let base = rng.skew(v[0], v[1], 2.2) * cond.m * (inst.variant ? 1 : wealth);
  inst.value = base < 10 ? Math.max(0.5, Math.round(base * 2) / 2) : niceRound(base);
  return inst;
}

export function tierName(v) {
  return TIERS[tierOf(v)].name;
}

// average value of a def ignoring variants (used by bidders to "eyeball" loose items)
export function eyeball(def) {
  return (def.v[0] + def.v[1]) * 0.4;
}
