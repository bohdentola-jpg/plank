// Player state + persistence.
import { RNG, niceRound } from './util.js';
import { FACILITIES, GARAGES } from './facilities.js';

const KEY = 'going-once-save-v1';

export const HOME_SIZES = [
  { key: '5x5', label: '5×5', slots: 14, rent: 35, price: 0 },
  { key: '5x10', label: '5×10', slots: 26, rent: 70, price: 900 },
  { key: '10x10', label: '10×10', slots: 44, rent: 130, price: 2800 },
  { key: '10x20', label: '10×20', slots: 80, rent: 240, price: 9000 },
];

export const UPGRADES = [
  { id: 'light', name: 'Flashlight', levels: [{ name: 'Keychain light', price: 0 }, { name: 'Mag light', price: 250, desc: 'Wider, brighter beam.' }, { name: 'LED work light', price: 1100, desc: 'Floods the whole unit.' }] },
  { id: 'time', name: 'Show up early', levels: [{ name: '20 seconds to look', price: 0 }, { name: '28 seconds', price: 200, desc: 'More time at the door.' }, { name: '36 seconds', price: 650 }, { name: '45 seconds', price: 1500 }] },
  { id: 'eye', name: 'Appraiser\'s eye', levels: [{ name: 'Untrained', price: 0 }, { name: 'Ballpark', price: 600, desc: 'Rough guesses on what you spot. Often off.' }, { name: 'Sharp', price: 2400, desc: 'Sometimes you notice the special stuff. Sometimes.' }, { name: 'Gut feeling', price: 9000, desc: 'A hunch for the whole unit. Don\'t bet the farm on it.' }] },
  { id: 'gab', name: 'Silver tongue', levels: [{ name: 'Polite', price: 0 }, { name: 'Friendly', price: 350, desc: 'Dealers offer 5% more.' }, { name: 'Charming', price: 1200, desc: 'Another 5%, and haggling goes better.' }, { name: 'Legendary', price: 4000, desc: 'Dealers like you. A lot.' }] },
  { id: 'lock', name: 'Locksmith kit', levels: [{ name: 'None', price: 0 }, { name: 'Locksmith kit', price: 700, desc: 'Safes open in a second.' }] },
  { id: 'yard', name: 'Yard sale sign', levels: [{ name: 'None', price: 0 }, { name: 'Yard sale sign', price: 400, desc: 'Curb junk sells for three times as much.' }] },
  { id: 'read', name: 'Read the room', levels: [{ name: 'Clueless', price: 0 }, { name: 'People person', price: 2500, desc: 'You can tell when a bidder is close to their limit.' }] },
  { id: 'charm', name: 'Lucky charm', levels: [{ name: 'None', price: 0 }, { name: 'Rabbit\'s foot', price: 1500, desc: 'Rare stuff turns up a little more often.' }, { name: 'Horseshoe', price: 9000, desc: 'A little more again.' }, { name: 'Clover in resin', price: 45000, desc: 'The universe owes you one.' }] },
];
export const CHARM_LUCK = [1, 1.08, 1.16, 1.25];
export const GRADE_FEE = 30;

// things for your own unit. Buy once, swap any time.
export const DECOR = {
  rug: { name: 'Rug', list: [{ id: 'braided', name: 'Braided rug', price: 150 }, { id: 'zebra', name: 'Faux zebra', price: 900 }, { id: 'persian', name: 'Persian rug', price: 4800 }] },
  lights: { name: 'Lights', list: [{ id: 'string', name: 'String lights', price: 300 }, { id: 'neon', name: 'Neon OPEN sign', price: 1400 }, { id: 'chandelier', name: 'Chandelier', price: 18000 }] },
  shelf: { name: 'Shelves', list: [{ id: 'oak', name: 'Oak shelves', price: 1600 }, { id: 'brass', name: 'Brass & glass', price: 24000 }] },
  buddy: { name: 'Mascot', list: [{ id: 'fern', name: 'Potted fern', price: 60 }, { id: 'flamingo', name: 'Lawn flamingo', price: 120 }, { id: 'gnome', name: 'Garden gnome', price: 350 }] },
};

export const RANKS = [
  { at: 0, name: 'Weekend picker' },
  { at: 2000, name: 'Garage flipper' },
  { at: 6000, name: 'Reseller' },
  { at: 15000, name: 'Dealer' },
  { at: 40000, name: 'Big buyer' },
  { at: 100000, name: 'Storage baron' },
  { at: 300000, name: 'Warehouse king' },
  { at: 1000000, name: 'Millionaire' },
  { at: 5000000, name: 'Storage legend' },
];

export const CATS = ['music', 'antique', 'cards', 'retro', 'sports', 'tools', 'fashion', 'toys', 'collector', 'luxury', 'outdoor', 'kitchen', 'household', 'art', 'tech', 'military', 'aviation', 'nautical', 'science', 'film', 'wine'];
export const CAT_NAMES = { music: 'Music gear', antique: 'Antiques', cards: 'Trading cards', retro: 'Retro stuff', sports: 'Sports', tools: 'Tools', fashion: 'Fashion', toys: 'Toys', collector: 'Collectibles', luxury: 'Jewelry & luxury', outdoor: 'Outdoor gear', kitchen: 'Kitchenware', household: 'Household', art: 'Art', tech: 'Electronics', military: 'Militaria', aviation: 'Aviation', nautical: 'Nautical', science: 'Science stuff', film: 'Movie memorabilia', wine: 'Wine & spirits' };

function fresh() {
  return {
    v: 1,
    cash: 500,
    day: 1,
    rentDay: 7,
    home: 0,
    items: [],
    cards: [],
    cars: [],
    bays: 2,
    race: { starts: 0, wins: 0, won: 0, lost: 0 },
    bulk: { n: 0, value: 0 },
    found: {},
    helped: 0,
    upgrades: { light: 0, time: 0, eye: 0, gab: 0, lock: 0, yard: 0, read: 0, charm: 0 },
    decor: { owned: [], rug: null, lights: null, shelf: null, buddy: null, mat: 'WELCOME', place: 'sunny' },
    stats: { units: 0, spent: 0, earned: 0, best: null, bestProfit: null, auctions: 0, cardsPulled: 0 },
    door: '#e8641c',
    biz: '',
    today: null,
    haggled: {},
    tips: {},
    started: false,
  };
}

export let S = fresh();

export function newGame() {
  S = fresh();
  S.started = true;
  rollDay();
  save();
  return S;
}

export function hasSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return false;
    const d = JSON.parse(raw);
    return !!d?.started;
  } catch {
    return false;
  }
}

export function load(data) {
  try {
    const d = data || JSON.parse(localStorage.getItem(KEY) || 'null');
    if (d && d.v === 1) {
      S = Object.assign(fresh(), d);
      S.upgrades = Object.assign(fresh().upgrades, d.upgrades || {});
      S.stats = Object.assign(fresh().stats, d.stats || {});
      S.bulk = Object.assign(fresh().bulk, d.bulk || {});
      S.decor = Object.assign(fresh().decor, d.decor || {});
      S.race = Object.assign(fresh().race, d.race || {});
      S.cars ||= [];
      S.bays ||= 2;
      if (!S.today || S.today.day !== S.day) rollDay();
      return true;
    }
  } catch { /* corrupted or blocked */ }
  return false;
}

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* storage blocked */ }
}

export function snapshot() {
  return JSON.parse(JSON.stringify(S));
}

export function itemsValue() {
  return S.items.reduce((s, it) => s + (it.value || 0), 0) + S.cards.reduce((s, c) => s + c.value, 0) + (S.bulk?.value || 0) + carsValue();
}
export function carsValue() {
  return (S.cars || []).reduce((s, c) => s + (c.value || 0), 0);
}
export function netWorth() {
  return Math.round(S.cash + itemsValue());
}
export function rank() {
  const nw = netWorth();
  let r = RANKS[0];
  for (const x of RANKS) if (nw >= x.at) r = x;
  return r;
}
export function nextRank() {
  const nw = netWorth();
  return RANKS.find((x) => x.at > nw) || null;
}

export function slotsUsed() {
  return S.items.reduce((s, it) => s + slotCost(it), 0);
}
export function slotCost(it) {
  return it.size === 'x' ? 3 : it.size === 'l' ? 2 : 1;
}
export function capacity() {
  return HOME_SIZES[S.home].slots;
}

export function unlocked(fac) {
  return netWorth() >= fac.unlock || (S.unlocked || []).includes(fac.id);
}

export const RUMORS = {
  household: 'a family that moved across the country', hoarder: 'a serious hoarder', sports: 'a high school coach', cards: 'a card collector',
  music: 'a bar band drummer', tools: 'a retired machinist', kids: 'a family with four kids', collector: 'a collector of… something',
  antique: 'somebody\'s great-aunt', retro: 'a guy who fixed arcade machines', outdoor: 'a fishing guide', fashion: 'a vintage clothes dealer',
  car: 'a car guy', luxury: 'old money', office: 'a small law office', holiday: 'someone who REALLY loves Christmas', military: 'a veteran',
};
const WHEN = ['Morning lots', 'Lien sale', 'Afternoon lots', 'Back row', 'Overdue units', 'Manager\'s list'];

// what's on offer today: 3 auctions + the dealer's mood
export function rollDay() {
  const rng = new RNG(S.day * 7919 + 17);
  const open = FACILITIES.filter((f) => unlocked(f));
  const locked = FACILITIES.filter((f) => !unlocked(f));
  const newest = open[open.length - 1];
  const rest = rng.shuffle(open.filter((f) => f !== newest));
  const picks = [newest];
  while (picks.length < 3) picks.push(rest.length ? rest.shift() : rng.pick(open));
  const whens = rng.shuffle(WHEN.slice());
  const list = rng.shuffle(picks).map((f, i) => {
    const themes = Object.entries(f.themes).filter(([, w]) => w > 0).map(([k, w]) => ({ k, w }));
    return {
      fac: f.id,
      seed: rng.int(1, 1e9),
      done: false,
      when: whens[i],
      rumor: rng.chance(0.6) ? rng.weighted(themes).k : null,
      crowd: rng.weighted([{ k: 'quiet', w: 1 }, { k: 'normal', w: 2.2 }, { k: 'busy', w: 1 }]).k,
    };
  });
  if (locked.length) list.push({ fac: locked[0].id, seed: 0, locked: true });
  // Going Once × Midnight Frequency: the garage sales
  const gOpen = GARAGES.filter((f) => unlocked(f));
  const gLocked = GARAGES.filter((f) => !unlocked(f));
  const garages = [];
  if (gOpen.length) {
    const best = gOpen[gOpen.length - 1];
    const others = rng.shuffle(gOpen.filter((f) => f !== best));
    for (const f of [best, others[0] || best].slice(0, gOpen.length > 1 ? 2 : 1)) {
      garages.push({ fac: f.id, seed: rng.int(1, 1e9), done: false, when: rng.pick(['Lien sale', 'Midnight lots', 'Abandoned cars', 'Impound overflow']), crowd: rng.weighted([{ k: 'quiet', w: 1 }, { k: 'normal', w: 2.2 }, { k: 'busy', w: 1 }]).k });
    }
  }
  if (gLocked.length) garages.push({ fac: gLocked[0].id, seed: 0, locked: true });
  const hot = rng.shuffle(CATS).slice(0, 2);
  S.today = { day: S.day, list, garages, hot, mood: rng.range(0.72, 0.86) };
  S.haggled = {};
}

export function offerFor(it) {
  // the gold buyer pays spot for the nugget, no haggling
  if (it.def === 'doorstop' && it.mp?.revealed) return it.value;
  const t = S.today || { hot: [], mood: 0.8 };
  let k = t.mood + S.upgrades.gab * 0.05;
  if (it.tags?.some((x) => t.hot.includes(x))) k += 0.3;
  if (it.isCard && t.hot.includes('cards')) k += 0.3;
  const h = S.haggled[it.uid || it.id];
  if (h) k *= h;
  const v = it.value * k;
  if (v < 10) return Math.max(0.05, Math.round(v * 20) / 20);
  if (v < 100) return Math.round(v);
  if (v < 1000) return Math.round(v / 5) * 5;
  return niceRound(v);
}

export function isHot(it) {
  const t = S.today || { hot: [] };
  return !!(it.tags?.some((x) => t.hot.includes(x)) || (it.isCard && t.hot.includes('cards')));
}

export function addFound(it) {
  S.found[it.def] = (S.found[it.def] || 0) + 1;
  if (it.variant) S.found['v:' + it.variant] = (S.found['v:' + it.variant] || 0) + 1;
  if (!S.stats.best || it.value > S.stats.best.value) S.stats.best = { name: it.name, value: it.value };
}
