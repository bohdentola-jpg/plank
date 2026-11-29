// Story 2, "The Pale Tide": data for Old Prism, the abandoned first Prism City
// across the strait. Three acts of three levels; each level hides three Lost
// Postcards (the boss hides one) and ends with a prism from the shattered lens
// of the Chroma Lantern. Pure data: no THREE, no DOM.

const card = (name, caption, colors) => ({ name, caption, colors });

export const ISLE = {
  // ------------------------------------------------------------ act 1: the Drowned Quarter
  i1: {
    num: 1, name: 'Low Tide Landing', prism: 'Coral Prism', color: '#ff7f6b',
    cards: [
      card('The Fish Market', 'Freshest catch in the strait! The gulls agree.', ['#ffd6c9', '#ff8a6b', '#c2452d']),
      card('Harbour Lights', 'Thirty-two lamps, lit by hand every evening.', ['#fff1c2', '#ffc857', '#b8860b']),
      card('Low Tide Picnic', 'Wish you were here! Bring a towel. And boots.', ['#d1f5ff', '#5fd0e8', '#1f7a9c']),
    ],
  },
  i2: {
    num: 2, name: 'Fogbound Alleys', prism: 'Lamplight Prism', color: '#ffd36b',
    cards: [
      card('Lantern Lane', 'Every door had a lamp. Every lamp had a name.', ['#fff3c4', '#ffd36b', '#b88a1e']),
      card('Night Market', 'Noodles, neon and a three-piece band.', ['#ffd1f0', '#ff6fc8', '#9c1f78']),
      card('The Bakery', 'Rainbow loaves, warm by sunrise. Gone by eight.', ['#ffe8cc', '#ffaf5f', '#b85f1e']),
    ],
  },
  i3: {
    num: 3, name: 'The Rust Docks', prism: 'Anchor Prism', color: '#ff9a3c',
    cards: [
      card('Crane Number Nine', 'The tallest crane on the coast. Painted tangerine.', ['#ffe0c2', '#ff9a3c', '#b85a0b']),
      card('Pier Three', 'Ferries to everywhere. Mind the gap.', ['#d6e6ff', '#7aa8ff', '#2a4fa8']),
      card('Dockside Regatta', 'Forty boats, forty colors, one very wet mayor.', ['#d1ffe8', '#4fe0a0', '#127a52']),
    ],
  },
  // ------------------------------------------------------------ act 2: the Old Heights
  i4: {
    num: 1, name: 'The Flooded Arcade', prism: 'Arcade Prism', color: '#b06bff',
    cards: [
      card('Grand Arcade', 'Three floors of shops under one glass roof!', ['#ead1ff', '#b06bff', '#5b1fa8']),
      card('Token Tower', 'High score: DOT. Second place: also DOT.', ['#d1fff6', '#3fe0d0', '#0f8a7c']),
      card('The Carousel', 'Seahorses, swans, and one very confused crab.', ['#fff6d1', '#ffd23d', '#a87f00']),
    ],
  },
  i5: {
    num: 2, name: 'Rooftop Washlines', prism: 'Skyline Prism', color: '#5ec8ff',
    cards: [
      card('Laundry Day', 'Every rooftop a rainbow. Every Monday.', ['#d6f1ff', '#5ec8ff', '#1d6fb8']),
      card('Pigeon Lofts', 'The best-dressed pigeons in the strait.', ['#f2e6ff', '#c29bff', '#6b3fc4']),
      card('Chimney Sweep Parade', 'Soot, songs and a lot of very tall hats.', ['#e8e8e8', '#9a9aa8', '#3a3a48']),
    ],
  },
  i6: {
    num: 3, name: 'The Last Broadcast', prism: 'Signal Prism', color: '#ff4fa0',
    cards: [
      card('PRISM NEWS Studio', 'Live every evening! Tickets at the door.', ['#ffd1e6', '#ff4fa0', '#a8105a']),
      card('Dot on the Air', 'Our Dot! The voice of the whole island.', ['#fff1d1', '#ffb84f', '#a8650b']),
      card('The Big Antenna', 'You can hear us from the mainland. Allegedly.', ['#e0f0ff', '#8ac8ff', '#2a6aa8']),
    ],
  },
  // ------------------------------------------------------------ act 3: the Pale Tide
  i7: {
    num: 1, name: 'Lighthouse Climb', prism: 'Beacon Prism', color: '#fff1a8',
    cards: [
      card('The Chroma Lantern', 'Sunlight in, rainbows out. Every evening at six.', ['#fffbe0', '#fff1a8', '#c9b23d']),
      card('Keeper\'s Cottage', 'Tea, biscuits, and a very loud foghorn.', ['#ffe6d6', '#e8a07a', '#8a4a2a']),
      card('Lighthouse Steps', 'Two hundred and twelve. Wick counted twice.', ['#e6f0e0', '#9ac88a', '#4a7a3a']),
    ],
  },
  i8: {
    num: 2, name: 'Pallor\'s Wake', prism: 'Tide Prism', color: '#3fe0b0',
    cards: [
      card('The Sea Gates', 'Built to keep the sea OUT. Mostly.', ['#d1fff0', '#3fe0b0', '#0f8a64']),
      card('Harbourmaster\'s Office', 'Spotless. Not one speck. Not one color.', ['#f4f4f4', '#cfd8dc', '#7a8a90']),
      card('Tower Square', 'Meet you under the big screen at six!', ['#ffe0f0', '#ff8ccf', '#a83a78']),
    ],
  },
  i9: {
    num: 3, name: 'Admiral Pallor', prism: 'Lantern Heart', color: '#ffffff', boss: true,
    cards: [card('Old Prism at Dusk', 'The whole island, glowing. Just like it used to.', ['#ff7f6b', '#ffd36b', '#5ec8ff'])],
  },
};

export const ACTS = [
  { id: 'a1', num: 1, name: 'The Drowned Quarter', color: '#4fd1c5', levels: ['i1', 'i2', 'i3'] },
  { id: 'a2', num: 2, name: 'The Old Heights', color: '#ffb36b', levels: ['i4', 'i5', 'i6'] },
  { id: 'a3', num: 3, name: 'The Pale Tide', color: '#cfe0ea', levels: ['i7', 'i8', 'i9'] },
];
export const ISLE_ORDER = ACTS.flatMap((a) => a.levels);
export const ISLE_HUB = 'ihub';

for (const a of ACTS) {
  for (const id of a.levels) {
    const inf = ISLE[id];
    inf.id = id;
    inf.act = a.num;
    inf.actId = a.id;
    inf.hub = ISLE_HUB;
    inf.tag = `${a.num}-${inf.num}`;
    inf.cardIds = inf.cards.map((_, i) => `${id}.c${i + 1}`);
    // the story framework calls these swatches and the goal a core
    inf.swatchIds = inf.cardIds;
    inf.core = inf.prism;
  }
}

// every Lost Postcard: id -> { id, level, i, name, caption, colors }
export const CARDS = {};
for (const id of ISLE_ORDER) ISLE[id].cards.forEach((c, i) => { const cid = ISLE[id].cardIds[i]; CARDS[cid] = { id: cid, level: id, i, ...c }; });
export const CARD_IDS = Object.keys(CARDS);
export const actOf = (id) => ACTS.find((a) => a.levels.includes(id)) || ACTS[0];

// the Wan (Pallor's bleached creatures) paint with bleach
export const BLEACH_INK = '#d3e0e4';
export const BLEACH_HEX = 0xd3e0e4;

// ------------------------------------------------------------ skies: fog, rust and drowned light
const base = { cloud: 0xd8dde0, cloudShade: 0x8a9298, clouds: 0.5 };
export const ISKY = {
  ihub: { ...base, zenith: 0x5a6a78, horizon: 0xb8c4c0, ground: 0x4a5450, sun: 0xfff0d8, sunDir: [-0.4, 0.55, 0.5], sunI: 2.4, hemiSky: 0xc8d4d8, hemiGround: 0x5a564a, hemiI: 0.9, fog: 0xb0bcbc, fogD: 0.016, envI: 0.7, exposure: 1.0 },
  ihubLit: { ...base, cloud: 0xfff0e2, cloudShade: 0xd48fa0, clouds: 0.7, zenith: 0x3b63c9, horizon: 0xffc69a, ground: 0x7a6a78, sun: 0xffd2a0, sunDir: [-0.55, 0.32, -0.45], sunI: 3.6, hemiSky: 0xffd9c2, hemiGround: 0x6d5a64, hemiI: 0.5, fog: 0xf2c6a8, fogD: 0.006, envI: 0.85, exposure: 1.02 },
  i1: { ...base, zenith: 0x6a7c88, horizon: 0xc4ccc4, ground: 0x505a56, sun: 0xffeccc, sunDir: [0.4, 0.6, 0.3], sunI: 2.6, hemiSky: 0xd0dcdc, hemiGround: 0x5a5a4a, hemiI: 0.95, fog: 0xbcc6c4, fogD: 0.014 },
  i2: { ...base, clouds: 0.2, zenith: 0x2a3038, horizon: 0x707c80, ground: 0x2a302e, sun: 0xd8e4f0, sunDir: [-0.3, 0.8, 0.2], sunI: 1.4, hemiSky: 0x9aa8b0, hemiGround: 0x3a3a34, hemiI: 0.8, fog: 0x8a9698, fogD: 0.022 },
  i3: { ...base, zenith: 0x7a6858, horizon: 0xd8b898, ground: 0x5a4a3c, sun: 0xffd2a0, sunDir: [-0.5, 0.45, 0.4], sunI: 3.0, hemiSky: 0xe8d0b8, hemiGround: 0x5a4838, hemiI: 0.85, fog: 0xc8b49c, fogD: 0.011 },
  i4: { ...base, clouds: 0.3, zenith: 0x4a5a6a, horizon: 0x9aa8b0, ground: 0x3a4248, sun: 0xe8f0ff, sunDir: [0.3, 0.9, 0.2], sunI: 2.2, hemiSky: 0xb8c8d8, hemiGround: 0x4a4a52, hemiI: 0.95, fog: 0x8a98a4, fogD: 0.016 },
  i5: { ...base, zenith: 0x5878a0, horizon: 0xd0d8e0, ground: 0x5a6068, sun: 0xfff4e0, sunDir: [0.5, 0.5, -0.3], sunI: 3.0, hemiSky: 0xd8e4f0, hemiGround: 0x5a5a5a, hemiI: 0.9, fog: 0xc8d0d8, fogD: 0.009 },
  i6: { ...base, clouds: 0.2, zenith: 0x302838, horizon: 0x786878, ground: 0x2a2430, sun: 0xffd8e8, sunDir: [-0.2, 0.9, 0.3], sunI: 1.8, hemiSky: 0xb8a8c0, hemiGround: 0x3a3440, hemiI: 0.85, fog: 0x6a5c6c, fogD: 0.016 },
  i7: { ...base, zenith: 0x4a6080, horizon: 0xe0d8c8, ground: 0x4a5048, sun: 0xfff0c8, sunDir: [0.3, 0.4, 0.6], sunI: 3.2, hemiSky: 0xe0e4e8, hemiGround: 0x5a5a4a, hemiI: 0.9, fog: 0xd0d0c8, fogD: 0.008 },
  i8: { ...base, zenith: 0x3a4a50, horizon: 0xa8b8b4, ground: 0x3a4440, sun: 0xe8f8f0, sunDir: [-0.3, 0.7, -0.4], sunI: 2.2, hemiSky: 0xc0d0cc, hemiGround: 0x404a44, hemiI: 0.9, fog: 0x98aaa8, fogD: 0.014 },
  i9: { ...base, clouds: 0.8, cloud: 0xe8eef0, cloudShade: 0x9aa4a8, zenith: 0x7888a0, horizon: 0xdce4e8, ground: 0x8a9498, sun: 0xffffff, sunDir: [0.2, 0.7, 0.4], sunI: 2.6, hemiSky: 0xe8eef4, hemiGround: 0x6a7074, hemiI: 1.0, fog: 0xd8e0e4, fogD: 0.012 },
};
