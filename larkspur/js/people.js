// The neighbours: how they look, sound, move, and where they spend their day.
export const PEOPLE = {
  bram: {
    name: 'Bram', role: 'Runs the ferry', species: 'badger', plate: '#34506b',
    look: { species: 'badger', fur: '#8d9095', fur2: '#f2efe8', outfit: { type: 'sweater', c: '#34506b', c2: '#263d52' }, hat: 'cap', hatC: '#2e3540', feet: '#2b2b2b', hand: '#2b2b2b' },
    voice: { f: 98, wave: 'triangle', speed: 34, var: 0.05, q: 0.9 },
    speed: 1.55, home: 'bram',
    schedule: [
      { from: 6, to: 9, act: 'stand', at: 'dock' },
      { from: 9, to: 12, act: 'wander', at: 'beach_s', r: 4 },
      { from: 12, to: 14, act: 'sit', at: 'bench2' },
      { from: 14, to: 18, act: 'fish', at: 'bram_fish' },
      { from: 18, to: 21, act: 'wander', at: 'door_bram', r: 2.5 },
      { from: 21, to: 6, act: 'home' },
    ],
  },
  juniper: {
    name: 'Juniper', role: 'Writes the Leaflet', species: 'hare', plate: '#a8653a',
    look: { species: 'hare', fur: '#c9a27a', fur2: '#f3eadc', outfit: { type: 'cardigan', c: '#d2a23a', c2: '#a87a22', c3: '#f3ecdc' }, pencil: true, lashes: false },
    voice: { f: 240, wave: 'sine', speed: 52, var: 0.12, q: 1.1 },
    speed: 2.3, home: 'juniper', tool: 'notebook',
    schedule: [
      { from: 7, to: 9, act: 'wander', at: 'door_juniper', r: 2 },
      { from: 9, to: 13, act: 'wander', at: 'square', r: 5 },
      { from: 13, to: 15, act: 'stand', at: 'shop_front' },
      { from: 15, to: 18, act: 'roam', spots: ['square', 'door_hollis', 'door_bram', 'meadow_n', 'beach_w'] },
      { from: 18, to: 23, act: 'wander', at: 'door_juniper', r: 3 },
      { from: 23, to: 7, act: 'home' },
    ],
  },
  wes: {
    name: 'Wes', role: 'Fishes at night', species: 'otter', plate: '#4a6650',
    look: { species: 'otter', fur: '#7a5a3c', fur2: '#e2d0b4', outfit: { type: 'jacket', c: '#6a7650', c2: '#4e5a3a' }, hat: 'beanie', hatC: '#a8483a' },
    voice: { f: 132, wave: 'sine', speed: 30, var: 0.04, q: 0.8 },
    speed: 1.5, home: 'wes',
    schedule: [
      { from: 5, to: 15, act: 'home' },
      { from: 15, to: 19, act: 'wander', at: 'beach_w', r: 4 },
      { from: 19, to: 5, act: 'fish', at: 'pier_end' },
    ],
  },
  marge: {
    name: 'Marge', role: 'Keeps the shop', species: 'goose', plate: '#3f6b57',
    look: { species: 'goose', fur: '#cfc9be', fur2: '#ece8e0', outfit: { type: 'apron', c: '#7a5a6a', c2: '#f2ede2' }, glasses: true },
    voice: { f: 175, wave: 'square', speed: 46, var: 0.06, q: 1.4 },
    speed: 1.8, home: 'shop',
    schedule: [
      { from: 7, to: 8, act: 'stand', at: 'shop_front' },
      { from: 8, to: 7, act: 'home' },
    ],
  },
  fennel: {
    name: 'Fennel', role: 'Studies insects', species: 'mouse', plate: '#6b5a8a',
    look: { species: 'mouse', fur: '#a89b8c', fur2: '#efe6da', outfit: { type: 'overalls', c: '#e7dcc4', c2: '#55708a', c3: '#e7dcc4' }, hat: 'kerchief', hatC: '#7a5aa0', blush: true },
    voice: { f: 300, wave: 'triangle', speed: 56, var: 0.03, q: 1.0 },
    speed: 2.4, home: 'fennel', tool: 'net',
    schedule: [
      { from: 7, to: 11, act: 'wander', at: 'meadow_n', r: 5 },
      { from: 11, to: 14, act: 'wander', at: 'woods_w', r: 4 },
      { from: 14, to: 17, act: 'wander', at: 'pond_w', r: 3, alt: { need: 'bridge', at: 'meadow_e', r: 5 } },
      { from: 17, to: 20, act: 'wander', at: 'spring', r: 3 },
      { from: 20, to: 24, act: 'stand', at: 'mothtrap' },
      { from: 0, to: 7, act: 'home' },
    ],
  },
  ines: {
    name: 'Ines', role: 'Paints', species: 'deer', plate: '#9a4f3c',
    look: { species: 'deer', fur: '#b9875a', fur2: '#f5ecdd', outfit: { type: 'smock', c: '#e9e4d8', c2: '#c9c0ae' }, hat: 'beret', hatC: '#2f3f4f', lashes: true },
    voice: { f: 200, wave: 'sine', speed: 40, var: 0.07, q: 1.0 },
    speed: 1.9, home: 'ines', tool: 'brush',
    schedule: [
      { from: 8, to: 12, act: 'paint', at: 'easel_north' },
      { from: 12, to: 14, act: 'wander', at: 'square', r: 4 },
      { from: 14, to: 18, act: 'paint', at: 'easel_beach' },
      { from: 18, to: 23, act: 'wander', at: 'plateau', r: 3 },
      { from: 23, to: 8, act: 'home' },
    ],
  },
  hollis: {
    name: 'Hollis', role: 'Keeps the gardens', species: 'bear', plate: '#5a7a3a',
    look: { species: 'bear', fur: '#6e4c34', fur2: '#c9a47a', outfit: { type: 'flannel', c: '#8a3e32', c2: '#3a2a24' }, hat: 'straw' },
    voice: { f: 82, wave: 'sine', speed: 26, var: 0.04, q: 0.7 },
    speed: 1.2, home: 'hollis', tool: 'trowel',
    schedule: [
      { from: 6, to: 11, act: 'garden', at: 'garden', r: 1.6 },
      { from: 11, to: 13, act: 'sit', at: 'bench1' },
      { from: 13, to: 17, act: 'wander', at: 'orchard', r: 3 },
      { from: 17, to: 20, act: 'wander', at: 'beach_e', r: 3 },
      { from: 20, to: 6, act: 'home' },
    ],
  },
};

export const ORDER = ['bram', 'juniper', 'wes', 'marge', 'fennel', 'ines', 'hollis'];

export function scheduleAt(id, hour, flags) {
  const p = PEOPLE[id];
  for (const s of p.schedule) {
    const inside = s.from <= s.to ? hour >= s.from && hour < s.to : hour >= s.from || hour < s.to;
    if (inside) {
      if (s.alt && flags[s.alt.need]) return { ...s, ...s.alt };
      return s;
    }
  }
  return p.schedule[p.schedule.length - 1];
}

export function tierOf(pts) {
  return pts >= 80 ? 3 : pts >= 40 ? 2 : pts >= 15 ? 1 : 0;
}

// How each neighbour feels about you, shown in the notebook.
export const STANDING = {
  bram: ['Grunts when he sees you. Possibly a greeting.', 'Nods. Sometimes before you do.', 'Saves you the dry end of the bench.', "Tells you things he hasn't told anyone."],
  juniper: ['Visibly composing a headline about you.', 'Saves you a copy of the Leaflet.', 'Forgets to be nervous around you, for whole minutes.', 'Tells you things off the record. Really off it.'],
  wes: ['Keeps strange hours. Seems fine with you existing.', 'Moves over on the pier when you come by.', 'Asks you the kind of questions he asks at three in the morning.', 'Saves you the good spot.'],
  marge: ['Watches your hands near the till.', 'Calls you by name. Prices unchanged.', 'Rounds up when she buys from you. Denies it.', 'Complains to you. It is a sign of trust.'],
  fennel: ['Assessing you. Possibly as a habitat.', 'Tells you insect facts without being asked.', 'Counts you as data. Good data.', 'Plans to name a beetle after you.'],
  ines: ["Won't let you look at the canvas.", 'Lets you look at the canvas. Briefly.', 'Asks what you honestly think, and listens.', 'Finished something. Partly because of you.'],
  hollis: ['Polite, careful, kind.', 'Shows you which plants are doing well.', "Says Ada's name around you.", 'Is saving seeds for your door.'],
};
