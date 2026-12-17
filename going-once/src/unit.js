// Storage unit: what's inside (data), and how it looks (3D shell + layout).
import * as THREE from 'three';
import { RNG, clamp, lerp, niceRound } from './util.js';
import { DEFS, SMALL, BIG, CONTAINERS, pickDef, rollItem, rareOdds, labelFor, genericLabel, eyeball, tierOf } from './items.js';
import { rollCards, sealedValue } from './cards.js';
import { buildModel } from './models.js';
import { mat, B, C, S, G, plane, blob, own } from './kit.js';
import * as TX from './tex.js';
import { rollCar, carEstimate, buildCar } from './carcore.js';

export const SIZES = {
  '5x5': { key: '5x5', label: '5×5', w: 1.55, d: 1.7, h: 2.4, props: [4, 7] },
  '5x10': { key: '5x10', label: '5×10', w: 1.55, d: 3.1, h: 2.4, props: [7, 12] },
  '10x10': { key: '10x10', label: '10×10', w: 3.0, d: 3.1, h: 2.5, props: [10, 15] },
  '10x15': { key: '10x15', label: '10×15', w: 3.0, d: 4.6, h: 2.5, props: [13, 20] },
  '10x20': { key: '10x20', label: '10×20', w: 3.0, d: 6.1, h: 2.6, props: [20, 30] },
  '20ft': { key: '20ft', label: '20′ container', w: 2.3, d: 5.8, h: 2.35, props: [14, 21] },
};

export const THEMES = {
  household: { tags: { household: 4, kitchen: 3, junk: 2, books: 1, holiday: 0.5, fashion: 1 }, loose: ['sofa', 'armchair', 'mattress', 'table', 'chair', 'floorlamp', 'bookshelf', 'fridge', 'washer', 'crt', 'flattv', 'boxfan'], cont: { cardboard: 1.4, bag: 1.2, dresser: 1.5, nightstand: 1.5 } },
  hoarder: { tags: { junk: 6, household: 2, books: 2, kitchen: 1, holiday: 1 }, loose: ['mattress', 'tires', 'crt', 'boxfan', 'chair', 'xmastree'], cont: { bag: 3, cardboard: 1.5, tote: 0.5 }, looseMult: 0.6 },
  sports: { tags: { sports: 5, cards: 2.5, fashion: 1, junk: 1 }, loose: ['bike', 'golfbag', 'weights', 'treadmill', 'exbike', 'punchbag', 'skis'], cont: { duffel: 3, tote: 1.4 } },
  cards: { tags: { cards: 6, sports: 3, collector: 2, toys: 1 }, loose: ['bike', 'golfbag', 'gumball'], cont: { banker: 3, tote: 1.5, cardboard: 1.2 } },
  music: { tags: { music: 6, retro: 2, junk: 1 }, loose: ['amp', 'drumkit', 'piano', 'jukebox'], cont: { guitarcase: 6, crate: 1.5 } },
  tools: { tags: { tools: 6, garage: 4, outdoor: 1.5, junk: 1 }, loose: ['generator', 'mower', 'ladder', 'tires', 'wheelbarrow', 'grill'], cont: { toolchest: 6, crate: 1.5, cardboard: 1 } },
  kids: { tags: { kids: 5, toys: 4, household: 1.5, junk: 1 }, loose: ['bike', 'dollhouse', 'rockinghorse', 'gumball'], cont: { tote: 2.4, cardboard: 1 } },
  collector: { tags: { collector: 6, toys: 3, cards: 2, retro: 2, antique: 1 }, loose: ['arcade', 'pinball', 'neon', 'slot', 'jukebox', 'vending'], cont: { banker: 2.5, crate: 2, tote: 1.5 }, looseMult: 0.8 },
  antique: { tags: { antique: 6, household: 1, art: 2, luxury: 1, kitchen: 1 }, loose: ['gclock', 'rocker', 'piano', 'rug', 'painting', 'barberchair', 'armor'], cont: { trunk: 5, crate: 1.5, dresser: 1.5 } },
  retro: { tags: { retro: 6, tech: 2, music: 2, toys: 1 }, loose: ['arcade', 'crt', 'pinball', 'jukebox', 'neon', 'gumball'], cont: { tote: 1.5, cardboard: 1 } },
  outdoor: { tags: { outdoor: 6, sports: 2, tools: 1 }, loose: ['kayak', 'surfboard', 'skis', 'bike', 'grill', 'generator'], cont: { cooler: 4, duffel: 2, tote: 1.4 } },
  fashion: { tags: { fashion: 6, luxury: 0.8, household: 1 }, loose: ['mannequin', 'armchair'], cont: { suitcase: 4, wardrobe: 4, bag: 1.4 } },
  car: { tags: { garage: 5, tools: 3, vehicles: 2, retro: 1 }, loose: ['tarpcar', 'motorcycle', 'tires', 'neon', 'ladder'], cont: { toolchest: 4, crate: 1 } },
  luxury: { tags: { luxury: 5, fashion: 2, art: 3, antique: 2 }, loose: ['painting', 'sofa', 'armor', 'gclock', 'piano', 'rug'], cont: { trunk: 2, suitcase: 2, crate: 2, safe: 4 } },
  office: { tags: { office: 5, tech: 2, books: 3, junk: 2 }, loose: ['chair', 'table', 'bookshelf'], cont: { filecab: 4, banker: 4 } },
  holiday: { tags: { holiday: 6, household: 2, junk: 2 }, loose: ['xmastree'], cont: { tote: 3 } },
  military: { tags: { military: 6, antique: 2, outdoor: 2 }, loose: [], cont: { footlocker: 6, duffel: 2, crate: 2 } },
  aviation: { tags: { aviation: 6, military: 2, tools: 1.5, collector: 1 }, loose: ['propeller', 'radialengine', 'galleycart', 'motorcycle', 'generator'], cont: { crate: 3, footlocker: 2, toolchest: 1.5 } },
  nautical: { tags: { nautical: 6, antique: 2, outdoor: 2, science: 1 }, loose: ['shipwheel', 'kayak', 'rug', 'painting'], cont: { trunk: 3, crate: 2, footlocker: 1.5 } },
  science: { tags: { science: 6, antique: 2, books: 2, collector: 1 }, loose: ['bookshelf', 'gclock', 'table'], cont: { crate: 3, banker: 2, filecab: 1 } },
  film: { tags: { film: 6, music: 2, retro: 2, collector: 2, fashion: 1 }, loose: ['movieposter', 'jukebox', 'mannequin', 'neon', 'painting'], cont: { trunk: 2.5, crate: 2, wardrobe: 1.5 } },
  wine: { tags: { wine: 6, luxury: 2, kitchen: 1.5, antique: 1 }, loose: ['table', 'rug', 'gclock'], cont: { crate: 5, cardboard: 1 } },
  gallery: { tags: { art: 6, luxury: 3, antique: 2 }, loose: ['painting', 'easel', 'stainedglass', 'movieposter', 'armor'], cont: { crate: 5, trunk: 1 }, looseMult: 1.3 },
  estate: { tags: { antique: 4, luxury: 3, art: 2.5, books: 1.5, wine: 1.5, nautical: 0.8 }, loose: ['gclock', 'piano', 'rug', 'painting', 'stainedglass', 'armor', 'rocker'], cont: { trunk: 4, crate: 2, dresser: 1.5, wardrobe: 1 } },
};

function weightedKey(obj, rng, exclude) {
  const list = Object.entries(obj).filter(([k, w]) => k !== exclude && w > 0).map(([k, w]) => ({ k, w }));
  return rng.weighted(list).k;
}

const LABELED = new Set(['cardboard', 'banker', 'tote', 'crate']);
const SOFT = new Set(['bag', 'duffel', 'suitcase', 'dresser', 'nightstand', 'wardrobe']);
const HOT_LABELS = { cards: 2.2, collector: 1.8, luxury: 1.9, antique: 1.5, music: 1.3, retro: 1.3, art: 1.4, military: 1.2, sports: 1.2, tools: 1.1, aviation: 1.5, nautical: 1.4, science: 1.4, film: 1.6, wine: 1.6 };
const COLD_LABELS = { junk: 0.6, holiday: 0.6, household: 0.85, kitchen: 0.85, books: 0.7, office: 0.7, fashion: 0.9 };

function dominantTag(items) {
  const c = {};
  for (const it of items) for (const t of it.tags) c[t] = (c[t] || 0) + 1;
  const ent = Object.entries(c).sort((a, b) => b[1] - a[1]);
  const nonJunk = ent.find(([t]) => t !== 'junk');
  return (nonJunk || ent[0] || ['junk'])[0];
}

function labelTag(label) {
  // reverse look-up of which tag a label belongs to (first hit)
  const L = {
    CARDS: 'cards', 'BASEBALL\nCARDS': 'cards', 'KEEP OUT': 'cards', 'CARDS\n87-92': 'cards',
    COLLECTION: 'collector', 'DO NOT\nOPEN': 'collector', COMICS: 'collector', KEEP: 'collector',
    VALUABLE: 'luxury', 'HANDLE\nWITH CARE': 'luxury', SILVER: 'luxury', FRAGILE: 'antique',
    GRANDMA: 'antique', ESTATE: 'antique', HEIRLOOMS: 'antique', 'OLD STUFF': 'antique',
    RECORDS: 'music', MUSIC: 'music', TAPES: 'music', VINYL: 'music', GEAR: 'music',
    TOOLS: 'tools', SHOP: 'tools', HARDWARE: 'tools', '80s': 'retro', GAMES: 'retro', 'OLD TECH': 'retro', ELECTRONICS: 'retro',
    ART: 'art', PRINTS: 'art', ARMY: 'military', SERVICE: 'military', MEDALS: 'military', UNIFORMS: 'military',
    SPORTS: 'sports', 'GAME DAY': 'sports', TROPHIES: 'sports',
    XMAS: 'holiday', HALLOWEEN: 'holiday', LIGHTS: 'holiday', DECOR: 'holiday',
    KITCHEN: 'kitchen', DISHES: 'kitchen', POTS: 'kitchen', CHINA: 'antique', 'KITCHEN 2': 'kitchen',
    BOOKS: 'books', READING: 'books', FILES: 'office', OFFICE: 'office', TAXES: 'office', ARCHIVE: 'office', RECORDS2: 'office',
    MISC: 'junk', STUFF: 'junk', JUNK: 'junk', '???': 'junk', 'SORT\nLATER': 'junk', MORE: 'junk',
    HANGAR: 'aviation', FLIGHT: 'aviation', 'AIRCRAFT\nPARTS': 'aviation', PILOT: 'aviation',
    BOAT: 'nautical', MARINA: 'nautical', 'SHIP\nSTUFF': 'nautical', NAUTICAL: 'nautical',
    LAB: 'science', SPECIMENS: 'science', INSTRUMENTS: 'science',
    FILM: 'film', PROPS: 'film', STUDIO: 'film', 'MOVIE\nSTUFF': 'film',
    WINE: 'wine', CELLAR: 'wine', VINTAGE: 'wine',
  };
  return L[label] || 'household';
}

export function labelHint(label) {
  const t = labelTag(label);
  return HOT_LABELS[t] ? 'hot' : COLD_LABELS[t] ? 'cold' : 'meh';
}

// What a container typically holds at a facility (median, so jackpots stay
// surprises). Calibrated by generating a pile of units once per facility.
const evCache = new Map();
export function facilityStats(fac) {
  if (evCache.has(fac.id)) return evCache.get(fac.id);
  const rng = new RNG(4242);
  const by = {};
  const all = [];
  for (let i = 0; i < 70; i++) {
    const u = generateUnit(fac, rng.int(1, 1e9));
    for (const p of u.props) {
      if (p.kind !== 'container') continue;
      const v = p.items.reduce((s, it) => s + (it.sealed ? Math.max(it.sealed, it.value) : it.value), 0);
      (by[p.type] ||= []).push(v);
      all.push(v);
    }
  }
  const med = (a) => {
    const s = a.slice().sort((x, y) => x - y);
    // a bit above the median: regulars know boxes sometimes pay
    return s[Math.floor(s.length * 0.56)] || 0;
  };
  const stats = { all: med(all), by: {} };
  for (const [k, a] of Object.entries(by)) stats.by[k] = a.length > 6 ? med(a) : stats.all;
  evCache.set(fac.id, stats);
  return stats;
}
export function facilityItemEV(fac) {
  return facilityStats(fac).all;
}

let unitCounter = 0;

export function generateUnit(fac, seed, opts = {}) {
  const rng = new RNG(seed);
  const sizeKey = opts.size || weightedKey(fac.sizes, rng);
  const size = SIZES[sizeKey];
  const themeKey = opts.theme || weightedKey(fac.themes, rng);
  const theme = THEMES[themeKey];
  const secondKey = weightedKey(fac.themes, rng, themeKey);
  const second = THEMES[secondKey];
  const tags = {};
  for (const [t, w] of Object.entries(theme.tags)) tags[t] = (tags[t] || 0) + w;
  for (const [t, w] of Object.entries(second.tags)) tags[t] = (tags[t] || 0) + w * 0.4;
  tags.junk = (tags.junk || 0) + 1.2;
  const fullness = rng.range(0.4, 1);
  // a garage is mostly car: the rest has to fit round it
  const range = fac.garage ? (sizeKey === '20ft' ? [5, 9] : [7, 13]) : size.props;
  const nProps = Math.round(lerp(range[0], range[1], fullness));
  const luck = fac.luck, wealth = fac.wealth;
  const roomy = size.w >= 2.3 || size.d >= 3;
  const props = [];

  // big loose items
  const looseWanted = new Set([...(theme.loose || []), ...(second.loose || []).slice(0, 3)]);
  let nLoose = Math.round(nProps * rng.range(0.12, 0.3) * (theme.looseMult || 1));
  nLoose = clamp(nLoose, sizeKey === '5x5' ? 0 : 1, fac.garage ? 2 : roomy ? 6 : 2);
  const usedBig = new Set();
  for (let i = 0; i < nLoose; i++) {
    const def = rng.weighted(BIG.filter((d) => {
      if (d.size === 'x' && !roomy) return false;
      if (fac.garage && (d.size === 'x' || d.id === 'tarpcar' || d.id === 'motorcycle')) return false;
      if (d.id === 'tarpcar' && !(size.d >= 4.5 && size.w >= 2.2)) return false;
      if ((d.id === 'motorcycle' || d.id === 'kayak') && size.d < 3) return false;
      if (d.size === 'x' && usedBig.has(d.id)) return false;
      return true;
    }), (d) => {
      let s = 0;
      for (const t of d.tags) s += tags[t] || 0;
      return d.w * (0.05 + s) * (looseWanted.has(d.id) ? 5 : 1);
    });
    usedBig.add(def.id);
    const item = rollItem(def, rng, { luck, wealth });
    props.push({ kind: 'loose', type: def.model, item, mp: item.mp });
  }

  // containers
  let bigCount = 0;
  let safeDone = false;
  const nCont = Math.max(1, nProps - props.length);
  for (let i = 0; i < nCont; i++) {
    let type = rng.weighted(Object.entries(CONTAINERS).map(([k, c]) => ({ k, c, w: c.w * ((theme.cont || {})[k] ?? 1) * ((second.cont || {})[k] ? 1.2 : 1) })).filter((e) => {
      if (e.k === 'safe') return false;
      if (e.c.big && (bigCount >= 2 || (sizeKey === '5x5' && bigCount >= 1))) return false;
      if (e.k === 'guitarcase' && !(theme.cont?.guitarcase || second.cont?.guitarcase)) return false;
      return true;
    })).k;
    if (!safeDone && rng.chance(fac.safe * (theme.cont?.safe ? 3 : 1) / Math.max(4, nCont / 2))) {
      type = 'safe';
      safeDone = true;
    }
    const C = CONTAINERS[type];
    if (C.big) bigCount++;
    const items = [];
    let n = rng.int(C.cap[0], C.cap[1]);
    n = Math.max(1, Math.round(n * (0.65 + 0.5 * fullness)));
    for (let k = 0; k < n; k++) {
      let def;
      if (C.fill === 'guitar') {
        def = DEFS[rng.weighted([{ k: 'acoustic', w: 5 }, { k: 'electric', w: 4 }, { k: 'ukulele', w: 1.5 }, { k: 'violin', w: 1 }]).k];
      } else {
        const tw = { ...tags };
        const extra = {
          soft: { fashion: 4, household: 3, junk: 3 },
          old: { antique: 4, household: 2, fashion: 1, military: 1, luxury: 0.6 },
          office: { office: 4, books: 2, junk: 2, collector: 1 },
          tools: { tools: 6, garage: 3 },
          safe: { luxury: 8, collector: 4, antique: 2, cards: 1 },
        }[C.fill];
        if (extra) for (const [t, w] of Object.entries(extra)) tw[t] = (tw[t] || 0) + w;
        def = pickDef(SMALL, tw, rng, (d) => {
          if (SOFT.has(type) && d.size !== 's') return false;
          if (type === 'safe' && !(d.tags.includes('luxury') || d.tags.includes('collector') || d.special)) return false;
          if (type === 'banker' && d.size === 'm') return false;
          return true;
        });
      }
      const it = rollItem(def, rng, { luck: type === 'safe' ? luck * 2 : luck, wealth });
      prepSpecial(it, rng);
      items.push(it);
    }
    if (type === 'safe' && rng.chance(0.5)) {
      const it = rollItem(DEFS.envelope, rng, { luck: luck * 2, wealth });
      items.push(it);
    }
    let label = null;
    if (LABELED.has(type) && rng.chance(0.55)) {
      label = rng.chance(0.85) ? labelFor(dominantTag(items), rng) : genericLabel(rng);
    }
    const p = { kind: 'container', type, name: C.name, items, label, mp: { label, seed: rng.int(1, 99999) }, locked: !!C.locked };
    if (type === 'cardboard') {
      const big = rng.chance(0.35);
      const sm = !big && rng.chance(0.35);
      Object.assign(p.mp, big ? { w: rng.range(0.55, 0.66), h: rng.range(0.42, 0.55), d: rng.range(0.45, 0.55) } : sm ? { w: rng.range(0.32, 0.4), h: rng.range(0.24, 0.32), d: rng.range(0.3, 0.36) } : { w: rng.range(0.44, 0.52), h: rng.range(0.34, 0.42), d: rng.range(0.36, 0.46) });
    }
    if (type === 'safe') p.mp.big = rng.chance(0.35) && roomy;
    props.push(p);
  }

  // the occasional sleeper: one item rerolled with much better odds
  if (rng.chance(0.045 * rareOdds(luck))) {
    const cs = props.filter((p) => p.kind === 'container' && p.items.length);
    if (cs.length) {
      const p = rng.pick(cs);
      const idx = rng.int(0, p.items.length - 1);
      const def = DEFS[p.items[idx].def];
      if (def.v2) {
        let it;
        for (let tries = 0; tries < 6; tries++) {
          it = rollItem(def, rng, { luck: luck * 10, wealth });
          if (it.variant) break;
        }
        prepSpecial(it, rng);
        p.items[idx] = it;
      }
    }
  }

  const unit = {
    id: 'u' + (++unitCounter) + '_' + seed,
    seed,
    fac: fac.id,
    sizeKey,
    size,
    theme: themeKey,
    second: secondKey,
    fullness,
    props,
    number: opts.number || String(rng.int(1, 4) * 100 + rng.int(1, 60)),
  };
  if (fac.garage) unit.car = rollCar(fac.tier, new RNG(seed * 13 + 7), { luck: fac.charm || 1 });
  unit.trueValue = unitValue(unit);
  unit.itemCount = props.reduce((s, p) => s + (p.kind === 'loose' ? 1 : p.items.length), 0);
  return unit;
}

// cards are rolled up-front so a unit's worth is fixed the moment it exists
function prepSpecial(it, rng) {
  if (!it.special || it.special === 'sleeper') return;
  if (it.special === 'slab') {
    it.cardList = rollCards(1, 3, rng, 'star');
  } else {
    it.cardList = rollCards(it.cards, it.quality, rng);
  }
  if (it.special === 'wax') it.sealed = sealedValue(it.cards, it.quality, rng.int(1, 1e6));
  if (it.special === 'pack') it.sealed = Math.max(3, Math.round(sealedValue(it.cards, it.quality, rng.int(1, 1e6)) * 0.9));
  it.value = itemWorth(it);
}

export function itemWorth(it) {
  if (it.cardList) {
    const sum = it.cardList.reduce((s, c) => s + c.value, 0);
    return Math.round(sum * 100) / 100;
  }
  return it.value;
}

export function unitValue(u) {
  let v = u.car ? u.car.value : 0;
  for (const p of u.props) {
    if (p.kind === 'loose') v += p.item.value;
    else for (const it of p.items) v += it.sealed ? Math.max(it.sealed, it.value) : it.value;
  }
  return Math.round(v);
}

// What a bidder can see from the doorway. Returns a "street" estimate.
export function streetEstimate(u, fac, bidder, rng) {
  const stats = facilityStats(fac);
  let est = 0;
  const likes = new Set(bidder?.likes || []);
  const skill = bidder?.skill ?? 0.5;
  if (u.car) est += carEstimate(u.car, fac.tier, bidder || {}, rng);
  for (const p of u.props) {
    if (p.kind === 'loose') {
      const def = DEFS[p.item.def];
      let v = eyeball(def, fac.wealth);
      if (p.item.variant) v = lerp(v, p.item.value, skill * 0.35);
      if (def.tags.some((t) => likes.has(t))) v *= 1.25;
      est += v * rng.range(0.7, 1.3);
    } else {
      let m = 1;
      if (p.label) {
        const t = labelTag(p.label);
        m = (HOT_LABELS[t] || COLD_LABELS[t] || 1);
        m = lerp(1, m, skill);
        if (likes.has(t)) m *= 1.35;
      }
      est += (stats.by[p.type] ?? stats.all) * m * rng.range(0.75, 1.25);
    }
  }
  return est;
}

// ------------------------------------------------------------------ 3D
const SHELL_STYLE = {
  driveup: { wall: 'corr', wallC: '#a3a29b', floor: 'concrete', floorC: '#8a877f', ceil: '#5a5a56' },
  indoor: { wall: 'corr', wallC: '#9d9b94', floor: 'concrete', floorC: '#97938a', ceil: '#9a978f' },
  container: { wall: 'corrC', floor: 'ply', ceil: '#5a5a56' },
  barn: { wall: 'wood', wallC: '#7a5a3a', floor: 'dirt', ceil: '#4a3a2a' },
  cage: { wall: 'mesh', floor: 'concrete', floorC: '#85827a', ceil: null },
  vault: { wall: 'panel', wallC: '#cfc9bc', floor: 'dark', ceil: '#cfc9bc' },
  night: { wall: 'corr', wallC: '#8e8c98', floor: 'concrete', floorC: '#7c7a80', ceil: '#4a4852' },
  warehouse: { wall: 'brick', wallC: '#8a4632', floor: 'plank', floorC: '#6a4a30', ceil: '#3a3028' },
  hangar: { wall: 'corr', wallC: '#b9bdc0', floor: 'concrete', floorC: '#a29e96', ceil: '#70747a' },
  estate: { wall: 'stone', wallC: '#cdbfa2', floor: 'plank', floorC: '#7a5636', ceil: '#5a4430' },
  freeport: { wall: 'panel', wallC: '#f1f1ee', floor: 'polished', floorC: '#d4d6d6', ceil: '#f4f4f2' },
};

function buildShell(unit, style, color) {
  const { w, d, h } = unit.size;
  const st = SHELL_STYLE[style];
  const g = new THREE.Group();
  let wallM;
  if (st.wall === 'corr' || st.wall === 'corrC') {
    const c = st.wall === 'corrC' ? TX.shadeHex(color || '#8a8a86', -0.15) : st.wallC;
    const { map, bump } = TX.corrugated(c, { vertical: true, ribs: 14, rust: st.wall === 'corrC' ? 0.3 : 0.06, key: 'shell' + c });
    wallM = mat('#ffffff', { map, bump, bumpScale: 1.6, rough: 0.6, metal: 0.3 });
  } else if (st.wall === 'wood') {
    wallM = mat('#ffffff', { map: TX.wood(st.wallC, { planks: 6, vertical: false, key: 'shellw' }), rough: 0.9 });
  } else if (st.wall === 'panel') {
    wallM = mat('#ffffff', { map: TX.plaster(st.wallC, 'vaultin'), rough: 0.8 });
  } else if (st.wall === 'brick' || st.wall === 'stone') {
    // tile at a real scale: one texture per wall size
    wallM = null;
  } else {
    wallM = mat('#ffffff', { map: TX.chainlink(), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, rough: 0.4, metal: 0.6 });
  }
  const mkWall = (W, H) => {
    let wm = st.wall === 'mesh' ? wallM.clone() : wallM;
    const geo = new THREE.PlaneGeometry(W, H);
    if (!wm) {
      const k = st.wall === 'brick' ? 1 : 1.2;
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * W) / k, (uv.getY(i) * H) / k);
      wm = mat('#ffffff', { map: st.wall === 'brick' ? TX.brick(st.wallC, 'in') : TX.stone(st.wallC, 'in'), rough: 0.9 });
    }
    const m = new THREE.Mesh(geo, wm);
    own(m.geometry);
    if (st.wall === 'mesh') {
      m.material.map = TX.chainlink().clone();
      m.material.map.needsUpdate = true;
      m.material.map.repeat.set(W * 4, H * 4);
      m.material.userData.own = true;
      m.castShadow = true;
    }
    m.receiveShadow = true;
    return m;
  };
  const back = mkWall(w, h);
  back.position.set(0, h / 2, -d);
  const left = mkWall(d + 0.3, h);
  left.rotation.y = Math.PI / 2;
  left.position.set(-w / 2, h / 2, -d / 2 + 0.15);
  const right = mkWall(d + 0.3, h);
  right.rotation.y = -Math.PI / 2;
  right.position.set(w / 2, h / 2, -d / 2 + 0.15);
  g.add(back, left, right);
  if (st.wall === 'mesh') {
    // a dark backdrop behind the cage so it doesn't read as void
    const bd = new THREE.Mesh(new THREE.PlaneGeometry(w + 4, h + 1), mat('#2a2824', { rough: 1 }));
    bd.position.set(0, h / 2, -d - 1.2);
    g.add(bd);
  }
  // floor
  let floorM;
  if (st.floor === 'ply') floorM = mat('#ffffff', { map: TX.wood('#a8845a', { planks: 5, vertical: true, key: 'ply' }), rough: 0.85 });
  else if (st.floor === 'dirt') floorM = mat('#ffffff', { map: TX.dirt(), rough: 1 });
  else if (st.floor === 'dark') floorM = mat('#2e2a27', { rough: 0.25, metal: 0.1 });
  else if (st.floor === 'plank') floorM = mat('#ffffff', { map: TX.wood(st.floorC, { planks: 8, vertical: true, key: 'floorpl' }), rough: 0.7 });
  else if (st.floor === 'polished') floorM = mat('#ffffff', { map: TX.marble('#ecebe6', 'unit'), rough: 0.15, metal: 0.05 });
  else floorM = mat('#ffffff', { map: TX.concrete(st.floorC, 'unit'), rough: 0.9 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d + 0.3), floorM);
  own(floor.geometry);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.002, -d / 2 + 0.15);
  floor.receiveShadow = true;
  g.add(floor);
  if (st.ceil) {
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d + 0.3), mat(st.ceil, { rough: 1 }));
    own(ceil.geometry);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, h, -d / 2 + 0.15);
    g.add(ceil);
  }
  // bare bulb
  const bulbGlass = new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: '#ffcf7a', emissiveIntensity: 0, roughness: 0.3 });
  bulbGlass.userData.own = true;
  const bulb = G(C(0.03, 0.03, 0.06, mat('#3a3a3a'), 0, -0.06, 0, 8), S(0.045, bulbGlass, 0, -0.1, 0, 10, 8));
  bulb.position.set(0, h, -d * 0.5);
  g.add(bulb);
  const light = new THREE.SpotLight('#ffe2b0', 0, d + 4, 1.35, 0.8, 1.2);
  light.position.set(0, h - 0.12, -d * 0.5);
  light.target.position.set(0, 0, -d * 0.5);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.bias = -0.0006;
  light.shadow.normalBias = 0.02;
  light.visible = false;
  g.add(light, light.target);
  // fill so the shadowed corners aren't pitch black once the bulb is on
  const fill = new THREE.PointLight('#ffe8c8', 0, d + 3, 1.5);
  fill.position.set(0, h * 0.7, 0.2);
  fill.visible = false;
  g.add(fill);
  g.userData.bulb = { glass: bulbGlass, light, fill };
  return g;
}

const CELL = 0.1;

const WALL_ITEMS = new Set(['mattress', 'painting', 'surfboard', 'ladder', 'skis', 'guitarcase', 'neon', 'bookshelf', 'propeller', 'shipwheel', 'movieposter', 'stainedglass', 'goldrecord']);
const FLOOR_ONLY = new Set(['radialengine', 'galleycart', 'scooter', 'gaspump', 'easel', 'sofa', 'armchair', 'table', 'piano', 'gclock', 'fridge', 'washer', 'arcade', 'pinball', 'jukebox', 'slot', 'barberchair', 'vending', 'armor', 'drumkit', 'weights', 'treadmill', 'exbike', 'punchbag', 'bike', 'kayak', 'motorcycle', 'tarpcar', 'mower', 'generator', 'wheelbarrow', 'tires', 'grill', 'floorlamp', 'rocker', 'mannequin', 'xmastree', 'dresser', 'nightstand', 'filecab', 'toolchest', 'wardrobe', 'safe', 'golfbag', 'dollhouse', 'rockinghorse', 'gumball', 'rug', 'chair', 'boxfan', 'amp', 'crt', 'flattv', 'trunk', 'footlocker']);
// the really big stuff never goes on top of anything, even when space is tight
const BIG_FLOOR = new Set(['radialengine', 'galleycart', 'scooter', 'gaspump', 'easel', 'sofa', 'table', 'piano', 'gclock', 'fridge', 'washer', 'arcade', 'pinball', 'jukebox', 'vending', 'armor', 'drumkit', 'weights', 'treadmill', 'exbike', 'bike', 'kayak', 'motorcycle', 'tarpcar', 'mower', 'generator', 'dresser', 'wardrobe', 'filecab', 'toolchest', 'safe', 'slot', 'barberchair', 'xmastree', 'floorlamp', 'mannequin', 'rocker', 'golfbag', 'punchbag']);
const STACKABLE = new Set(['cardboard', 'banker', 'tote', 'crate', 'footlocker', 'trunk', 'cooler', 'dresser', 'nightstand', 'table', 'suitcase', 'crt', 'amp', 'filecab', 'washer']);

// Build the 3D unit: shell + every prop laid out. Returns { group, props, shell }
export function buildUnit(unit, style, color) {
  const rng = new RNG(unit.seed * 7 + 3);
  const { w, d, h } = unit.size;
  const group = new THREE.Group();
  const shell = buildShell(unit, style, color);
  group.add(shell);
  const nx = Math.ceil(w / CELL), nz = Math.ceil(d / CELL);
  const H = new Float32Array(nx * nz);
  const ST = new Uint8Array(nx * nz).fill(1);
  const frontKeep = unit.sizeKey === '5x5' ? 0.25 : 0.5;

  const cellsOf = (x, z, fw, fd) => {
    const i0 = clamp(Math.floor((x - fw / 2 + w / 2) / CELL), 0, nx - 1), i1 = clamp(Math.ceil((x + fw / 2 + w / 2) / CELL) - 1, 0, nx - 1);
    const j0 = clamp(Math.floor((z - fd / 2 + d) / CELL), 0, nz - 1), j1 = clamp(Math.ceil((z + fd / 2 + d) / CELL) - 1, 0, nz - 1);
    return [i0, i1, j0, j1];
  };
  const scan = (c) => {
    let mx = 0, mn = 99, st = true;
    for (let i = c[0]; i <= c[1]; i++) for (let j = c[2]; j <= c[3]; j++) {
      const v = H[j * nx + i];
      mx = Math.max(mx, v);
      mn = Math.min(mn, v);
      if (!ST[j * nx + i] && v > 0.01) st = false;
    }
    return { mx, mn, st };
  };
  const commit = (c, top, stack) => {
    for (let i = c[0]; i <= c[1]; i++) for (let j = c[2]; j <= c[3]; j++) {
      H[j * nx + i] = top;
      ST[j * nx + i] = stack ? 1 : 0;
    }
  };

  // a car parks nose-out by the door, a little to one side so there's room to
  // squeeze past. Nothing goes on it, under it, or through it.
  let car = null;
  if (unit.car) {
    const hd = buildCar(unit.car);
    const { L, W } = hd.dims;
    const cx = w >= 2.9 ? -(w / 2 - W / 2 - 0.3) : 0;
    const cz = -(0.5 + L / 2);
    hd.group.position.set(cx, 0, cz);
    group.add(hd.group);
    commit(cellsOf(cx, cz, W + 0.26, L + 0.3), 9, false);
    // years of drips under the engine, there once it rolls out
    for (const [dx, dz, s, o] of [[0, L * 0.3, 0.9, 0.5], [0.15, L * 0.22, 0.45, 0.55], [-0.1, -L * 0.25, 0.6, 0.3]]) {
      const st = blob(s, s * 0.7, o);
      st.position.set(cx + dx, 0.005, cz + dz);
      group.add(st);
    }
    car = { handle: hd, mesh: hd.group, x: cx, z: cz, L, W, data: unit.car };
  }

  // build meshes first so we know footprints
  const built = unit.props.map((p, idx) => {
    const key = p.kind === 'loose' ? p.item.model : p.type;
    const mesh = buildModel(key, { ...(p.mp || {}), seed: (p.mp?.seed ?? idx) });
    // precise: rotated parts (totes are 4-sided cylinders) would double their footprint otherwise
    const bb = new THREE.Box3().setFromObject(mesh, true);
    const size = bb.getSize(new THREE.Vector3());
    const center = bb.getCenter(new THREE.Vector3());
    mesh.children[0].position.x -= center.x;
    mesh.children[0].position.z -= center.z;
    return { p, key, mesh, fw: size.x + 0.04, fd: size.z + 0.04, fh: Math.max(0.05, bb.max.y), idx, scale: 1 };
  });
  // order: wall items, big floor items, then the rest (stackers last)
  const order = built.slice().sort((a, b) => {
    const ra = WALL_ITEMS.has(a.key) ? 0 : FLOOR_ONLY.has(a.key) ? 1 : 2;
    const rb = WALL_ITEMS.has(b.key) ? 0 : FLOOR_ONLY.has(b.key) ? 1 : 2;
    if (ra !== rb) return ra - rb;
    return b.fw * b.fd - a.fw * a.fd;
  });

  // try to place one prop. relax=0: normal rules. relax=1: may use the strip by
  // the door and stack floor things on flat tops. Returns true if it found room.
  const tryPlace = (b, relax) => {
    const isWall = WALL_ITEMS.has(b.key);
    const floorOnly = relax ? isWall || BIG_FLOOR.has(b.key) : isWall || FLOOR_ONLY.has(b.key);
    const stackable = STACKABLE.has(b.key);
    const keep = relax ? 0.06 : frontKeep;
    let best = null;
    const tries = relax ? 140 : 46;
    for (let t = 0; t < tries; t++) {
      let rot = 0;
      let fw = b.fw * b.scale, fd = b.fd * b.scale;
      let x, z;
      if (isWall) {
        const wall = rng.weighted([{ k: 'back', w: 3 }, { k: 'left', w: d > 2 ? 1.5 : 0.3 }, { k: 'right', w: d > 2 ? 1.5 : 0.3 }]).k;
        if (wall === 'back') {
          x = rng.range(-w / 2 + fw / 2 + 0.05, w / 2 - fw / 2 - 0.05);
          z = -d + fd / 2 + 0.03;
        } else {
          rot = wall === 'left' ? Math.PI / 2 : -Math.PI / 2;
          [fw, fd] = [fd, fw];
          x = wall === 'left' ? -w / 2 + fw / 2 + 0.03 : w / 2 - fw / 2 - 0.03;
          z = rng.range(-d + fd / 2 + 0.05, -keep - fd / 2);
        }
      } else {
        if (!['tarpcar', 'kayak', 'motorcycle'].includes(b.key) && rng.chance(relax ? 0.5 : 0.3)) {
          rot = rng.chance(0.5) ? Math.PI / 2 : -Math.PI / 2;
          [fw, fd] = [fd, fw];
        }
        if (['tarpcar', 'kayak'].includes(b.key) && fw > w - 0.1) continue;
        const xr = w / 2 - fw / 2 - 0.04;
        if (xr < 0) {
          if (rot === 0 && b.fd * b.scale < w - 0.08) {
            rot = Math.PI / 2;
            [fw, fd] = [fd, fw];
          } else continue;
        }
        x = rng.range(-(w / 2 - fw / 2 - 0.04), w / 2 - fw / 2 - 0.04);
        const zBack = -d + fd / 2 + 0.04;
        let zFront = -keep - fd / 2;
        if (zFront < zBack) zFront = zBack;
        z = lerp(zBack, zFront, relax ? rng.next() : rng.next() ** 1.5);
      }
      if (Math.abs(x) + fw / 2 > w / 2 + 0.001 || z - fd / 2 < -d - 0.001) continue;
      const c = cellsOf(x, z, fw, fd);
      const s = scan(c);
      const base = s.mx;
      const fh = b.fh * b.scale;
      if (base > 0.01) {
        if (floorOnly) continue;
        if (!s.st || s.mx - s.mn > 0.08 || base > (relax ? 1.7 : 1.5) || base + fh > h - 0.12) continue;
      }
      const score = base * 3 + (z - (-d)) * 0.35 + rng.next() * 0.5;
      if (!best || score < best.score) best = { x, z, base, rot, fw, fd, c, score };
    }
    if (!best) return false;
    commit(best.c, best.base + b.fh * b.scale, stackable);
    b.x = best.x;
    b.z = best.z;
    b.y = best.base;
    b.rot = best.rot + (isWall ? 0 : rng.range(-0.05, 0.05));
    b.fw = best.fw;
    b.fd = best.fd;
    return true;
  };

  const placed = [];
  const left = [];
  for (const b of order) {
    if (tryPlace(b, 0)) placed.push(b);
    else left.push(b);
  }
  // what didn't fit: use the strip by the door, stack it, or shrink it a touch.
  // Never just drop it somewhere — that's how boxes ended up inside each other.
  let fallbacks = 0;
  for (const b of left) {
    let ok = false;
    for (const sc of [1, 0.88, 0.76, 0.64]) {
      b.scale = sc;
      if (tryPlace(b, 1)) { ok = true; break; }
    }
    if (!ok) {
      // truly no room: leave it out of the picture but keep it in the unit,
      // tucked into the nearest container so the dig still finds it
      b.hidden = true;
      fallbacks++;
      continue;
    }
    if (b.scale < 1) {
      b.mesh.scale.setScalar(b.scale);
      b.fh *= b.scale;
    }
    placed.push(b);
  }
  // anything left over rides along inside a container that did make it
  // (kept on this build only, so the unit's own data never changes)
  for (const b of left.filter((x) => x.hidden)) {
    const host = placed.find((q) => q.p.kind === 'container' && !q.p.locked) || placed[0];
    if (host) (host.extra ||= []).push(...(b.p.kind === 'loose' ? [b.p.item] : b.p.items));
  }

  const props = [];
  for (const b of placed) {
    b.mesh.position.set(b.x, b.y, b.z);
    b.mesh.rotation.y = b.rot;
    group.add(b.mesh);
    const top = b.y + b.fh;
    const rec = { ...b, top, removed: false, data: b.p };
    rec.mesh.traverse((o) => { o.userData.prop = rec; });
    if (b.y < 0.01) {
      const bl = blob(b.fw * 1.25, b.fd * 1.25, 0.55);
      bl.position.set(b.x, 0.004, b.z);
      group.add(bl);
      rec.blob = bl;
    }
    props.push(rec);
  }
  linkSupports(props);
  return { group, props, shell, fallbacks, car };
}

function overlap(a, b) {
  return Math.abs(a.x - b.x) < (a.fw + b.fw) / 2 - 0.02 && Math.abs(a.z - b.z) < (a.fd + b.fd) / 2 - 0.02;
}

export function linkSupports(props) {
  for (const p of props) { p.below = []; p.above = []; }
  for (const p of props) {
    if (p.removed || p.y < 0.01) continue;
    for (const q of props) {
      if (q === p || q.removed) continue;
      if (Math.abs(q.top - p.y) < 0.09 && overlap(p, q)) {
        p.below.push(q);
        q.above.push(p);
      }
    }
  }
}

// top-most prop resting on p (to open first)
export function topOf(p) {
  let cur = p;
  for (let guard = 0; guard < 10; guard++) {
    const up = cur.above.filter((q) => !q.removed);
    if (!up.length) return cur;
    cur = up[0];
  }
  return cur;
}

// after removing p, compute new resting heights for what was on it
export function settle(props) {
  const live = props.filter((p) => !p.removed).sort((a, b) => a.y - b.y);
  const moves = [];
  for (const p of live) {
    if (p.y < 0.01) continue;
    let base = 0;
    for (const q of live) {
      if (q === p || q.y >= p.y - 0.01) continue;
      if (overlap(p, q)) base = Math.max(base, q.top);
    }
    if (base < p.y - 0.02) {
      const dy = p.y - base;
      moves.push({ p, from: p.y, to: base });
      p.y = base;
      p.top -= dy;
    }
  }
  linkSupports(props);
  return moves;
}

export function setBulb(shell, on, k = 1) {
  const b = shell.userData.bulb;
  b.glass.emissiveIntensity = on ? 2.2 * k : 0;
  b.light.visible = on;
  b.fill.visible = on;
  b.light.intensity = on ? 26 * k : 0;
  b.fill.intensity = on ? 3.5 * k : 0;
}
