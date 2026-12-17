// Going Once × Midnight Frequency: the cars. Every car in a garage is one of
// Midnight Frequency's own (same blueprints, same model builder), in whatever
// shape its last owner left it. A car is worth the sum of its parts, and you
// only learn a part by looking at it.
import * as THREE from 'three';
import { CARS, CAR_BY_ID } from '../mf/src/car/cars.js';
import { buildCarModel } from '../mf/src/car/model.js';
import { RIVALS } from '../mf/src/story/crews.js';
import { RNG, niceRound, clamp } from './util.js';

export { CARS, CAR_BY_ID };

export const CLASS_NAMES = { D: 'Class D', C: 'Class C', B: 'Class B', A: 'Class A', S: 'Class S' };

// What you can look at. share: how much of a clean car's worth lives in it.
// spot: where on the car you look (garageday.js puts a marker there).
export const CAR_PARTS = [
  { id: 'body', name: 'Body & paint', share: 0.27, spot: 'side', verb: 'Walk round the paint' },
  { id: 'engine', name: 'Engine', share: 0.28, spot: 'hood', verb: 'Pop the hood' },
  { id: 'drive', name: 'Gearbox & clutch', share: 0.09, spot: 'under', verb: 'Look underneath' },
  { id: 'interior', name: 'Interior', share: 0.09, spot: 'door', verb: 'Open the door' },
  { id: 'wheels', name: 'Wheels & tires', share: 0.07, spot: 'wheel', verb: 'Kick the tires' },
  { id: 'miles', name: 'Odometer', share: 0.1, spot: 'dash', verb: 'Read the odometer' },
  { id: 'mods', name: 'Aftermarket parts', share: 0, spot: 'trunk', verb: 'Check the trunk' },
  { id: 'papers', name: 'Paperwork', share: 0.1, spot: 'glove', verb: 'Open the glovebox' },
];
export const PART_BY_ID = Object.fromEntries(CAR_PARTS.map((p) => [p.id, p]));

export const COND = [
  { name: 'Shot', k: 0.06 },
  { name: 'Rough', k: 0.32 },
  { name: 'Fair', k: 0.62 },
  { name: 'Good', k: 0.88 },
  { name: 'Mint', k: 1.08 },
];

const NOTES = {
  body: ['Rust right through the rockers.', 'Dents and a faded clear coat.', 'A few dings. Nothing a weekend won\'t fix.', 'Straight panels, deep shine.', 'Not a swirl mark on it.'],
  engine: ['Seized solid.', 'Smokes, but it runs.', 'Starts on the second try.', 'Idles like a watch.', 'Fresh rebuild. Receipts in a folder.'],
  drive: ['The clutch is gone.', 'Grinds going into third.', 'Shifts fine.', 'Tight and crisp.', 'New clutch and a short shifter.'],
  interior: ['Mice moved in.', 'Torn seats, cracked dash.', 'Worn but all there.', 'Clean. Smells like air freshener.', 'Like it just left the showroom.'],
  wheels: ['Four flats.', 'Bald tires, curbed rims.', 'Half the tread left.', 'Good rubber all round.', 'New tires, not a curb mark.'],
};
const MILES = [[260, 340], [170, 230], [105, 150], [48, 90], [4, 20]]; // thousands

// Parts a previous owner might have fitted. v: share of a clean car's worth.
// up: what it does in a Midnight Frequency race. look: what it does to the car.
const MODS = [
  { id: 'turbo', name: 'Turbo kit', v: 0.12, up: { power: 0.12, turbo: 0.7 } },
  { id: 'internals', name: 'Built engine internals', v: 0.1, up: { power: 0.1, redline: 250 } },
  { id: 'exhaust', name: 'Straight-pipe exhaust', v: 0.03, up: { power: 0.04, exhaustSound: 0.3 }, look: { bigExhaust: true } },
  { id: 'susp', name: 'Coilovers', v: 0.05, up: { handling: 0.18, lower: 0.6 }, look: { ride: 0.6 } },
  { id: 'tires', name: 'Semi-slick tires', v: 0.03, up: { grip: 0.06 } },
  { id: 'brakes', name: 'Big brake kit', v: 0.04, up: { brake: 0.16 }, look: { caliper: '#e3b52a' } },
  { id: 'nitrous', name: 'Nitrous kit', v: 0.04, up: { nitro: 1.0 } },
  { id: 'weight', name: 'Stripped interior', v: 0.02, up: { weight: 0.06 } },
  { id: 'aero', name: 'Aero kit and wing', v: 0.06, up: { aero: 0.5 }, look: { kit: 'race', spoiler: 'gt' } },
  { id: 'rims', name: 'Forged rims', v: 0.05, up: { grip: 0.02 }, look: { rims: 'mesh', rimColor: 'gunmetal', rimSize: 1 } },
];
const MOD_BY_ID = Object.fromEntries(MODS.map((m) => [m.id, m]));

// The eight crew bosses of Port Halcyon. Somebody's pink slip ends up in a garage now and then.
export const LEGENDS = ['dez', 'jade', 'tank', 'kaito', 'bishop', 'sterling', 'vex', 'zero'].map((id) => {
  const r = RIVALS[id];
  return { id, name: r.name, car: r.car, title: r.style, look: r.look, bio: r.bio };
});
const LEGEND_MUL = { D: 5, C: 5, B: 4, A: 4, S: 3 };

const PAINTS = ['#c8102e', '#f2f1ec', '#0e0f12', '#a9aeb5', '#1d3f8f', '#e3b52a', '#f26a1b', '#2b7a3a', '#5b2a86', '#36a8c9', '#7a1020', '#555b63', '#3b2414', '#c9c2a6', '#6a8fb3', '#0b3d2e', '#e8e8e8', '#2a2d33'];
const VINYLS = ['stripes', 'side', 'twotone', 'number', 'checker'];

// How beat-up the cars are at each tier of garage (Shot..Mint), and which classes turn up.
export const TIERS = [
  { cond: [1.2, 4, 3, 1.2, 0.2], cls: { D: 6, C: 1 }, mods: 0.22, legend: 0.003 },
  { cond: [0.8, 3, 3.5, 2, 0.4], cls: { D: 2.5, C: 4, B: 1 }, mods: 0.3, legend: 0.005 },
  { cond: [0.5, 2, 3.5, 3, 0.7], cls: { C: 2.5, B: 4, A: 1 }, mods: 0.38, legend: 0.008 },
  { cond: [0.3, 1.2, 3, 4, 1.2], cls: { B: 2.5, A: 4, S: 1 }, mods: 0.44, legend: 0.012 },
  { cond: [0.2, 0.8, 2.5, 4, 2], cls: { A: 2.5, S: 5 }, mods: 0.5, legend: 0.02 },
];

let carN = 0;

export function marketValue(spec) {
  return spec.price;
}

/** A car as it sits in the garage. Pure data, so it saves. */
export function rollCar(tierIdx, rng, { luck = 1 } = {}) {
  const T = TIERS[clamp(tierIdx, 0, TIERS.length - 1)];
  let legend = null;
  if (rng.chance(T.legend * luck)) {
    const pool = LEGENDS.filter((L) => T.cls[CAR_BY_ID[L.car].cls]);
    if (pool.length) legend = rng.pick(pool);
  }
  let spec;
  if (legend) spec = CAR_BY_ID[legend.car];
  else {
    const cls = rng.weighted(Object.entries(T.cls).map(([k, w]) => ({ k, w }))).k;
    spec = rng.pick(CARS.filter((c) => c.cls === cls));
  }
  // one overall state, each part wanders a step from it
  const base = legend ? rng.weighted([{ k: 3, w: 2 }, { k: 4, w: 3 }]).k : rng.weighted(T.cond.map((w, k) => ({ k, w }))).k;
  const parts = {};
  for (const p of CAR_PARTS) {
    if (p.id === 'mods' || p.id === 'papers') continue;
    let c = base + (rng.chance(0.45) ? (rng.chance(0.5) ? 1 : -1) : 0);
    if (legend) c = Math.max(3, c);
    parts[p.id] = clamp(c, 0, 4);
  }
  // aftermarket parts
  const mods = [];
  if (legend || rng.chance(T.mods)) {
    const n = legend ? rng.int(3, 5) : rng.weighted([{ k: 1, w: 5 }, { k: 2, w: 3 }, { k: 3, w: 1.2 }]).k;
    for (const m of rng.shuffle(MODS.slice()).slice(0, n)) mods.push(m.id);
  }
  // paperwork: a clean title, a lost one, or a pink slip from a legend
  const papers = legend ? 'legend' : rng.weighted([{ k: 'clean', w: 6 }, { k: 'none', w: 2.2 }]).k;
  const look = makeLook(spec, rng, parts, mods, legend);
  const miles = Math.round(rng.range(...MILES[parts.miles]) * 1000 / 100) * 100;
  const car = {
    uid: 'car' + Date.now().toString(36) + (++carN) + rng.int(0, 9999),
    id: spec.id, year: spec.year, make: spec.make, model: spec.model, cls: spec.cls,
    parts, mods, papers, miles, look, legend: legend ? legend.id : null,
    seed: rng.int(1, 1e9),
  };
  car.lines = partLines(car);
  car.value = car.lines.reduce((s, l) => s + l.value, 0);
  car.market = marketValue(spec);
  return car;
}

function makeLook(spec, rng, parts, mods, legend) {
  if (legend) return { ...legend.look };
  const look = {};
  if (!rng.chance(0.4)) look.paint = rng.pick(PAINTS);
  look.finish = rng.weighted([{ k: 'gloss', w: 4 }, { k: 'metallic', w: 4 }, { k: 'pearl', w: 0.8 }, { k: 'candy', w: 0.4 }]).k;
  if (rng.chance(0.12)) { look.vinyl = rng.pick(VINYLS); look.paint2 = rng.pick(PAINTS); }
  // tired paint goes flat and dusty
  if (parts.body <= 1) {
    look.finish = 'matte';
    const base = new THREE.Color(look.paint || spec.stockLook?.paint || '#c0c4ca');
    base.lerp(new THREE.Color('#8a8070'), parts.body === 0 ? 0.55 : 0.3);
    look.paint = '#' + base.getHexString();
  }
  if (parts.wheels === 0) look.ride = 1; // sitting on its rims
  for (const id of mods) Object.assign(look, MOD_BY_ID[id].look || {});
  look.plate = rng.pick(['MIDNITE', 'PROJECT', 'NOS4ME', 'BARNFND', 'SLEEPER', 'GO ONCE', 'LIENSALE', '4SALE']);
  return look;
}

/** One line per part: what you'd see, and what it adds to the car's worth. */
export function partLines(car) {
  const spec = CAR_BY_ID[car.id];
  const M = marketValue(spec);
  const legendMul = car.legend ? LEGEND_MUL[spec.cls] : 1;
  const out = [];
  for (const p of CAR_PARTS) {
    let value = 0, grade = '', note = '';
    if (p.id === 'mods') {
      if (!car.mods.length) { grade = 'Bone stock'; note = 'Nothing bolted on. Some buyers like that.'; value = M * 0.01; }
      else {
        grade = car.mods.map((id) => MOD_BY_ID[id].name).join(', ');
        note = car.mods.length > 2 ? 'Somebody spent real money on this.' : 'Somebody started a project.';
        value = car.mods.reduce((s, id) => s + MOD_BY_ID[id].v * M, 0);
      }
    } else if (p.id === 'papers') {
      if (car.papers === 'legend') {
        const L = LEGENDS.find((x) => x.id === car.legend);
        grade = `Pink slip signed by ${L.name}`;
        note = `${L.name}, ${L.title.toLowerCase()}. ${L.bio.split('. ')[0]}.`;
        value = p.share * M;
      } else if (car.papers === 'clean') { grade = 'Clean title'; note = 'Registration in the glovebox, in a ziplock bag.'; value = p.share * M; }
      else { grade = 'No title'; note = 'Sold for parts, unless you know a guy.'; value = p.share * M * 0.15; }
    } else if (p.id === 'miles') {
      const c = car.parts.miles;
      grade = `${car.miles.toLocaleString('en-US')} miles`;
      note = ['It\'s been round the planet.', 'High, but honest.', 'About average.', 'Barely driven.', 'Basically delivery miles.'][c];
      value = p.share * M * COND[c].k;
    } else {
      const c = car.parts[p.id];
      grade = COND[c].name;
      note = NOTES[p.id][c];
      value = p.share * M * COND[c].k;
    }
    out.push({ id: p.id, name: p.name, grade, note, value: Math.round(value * legendMul) });
  }
  // round the total to something a person would say, and put the rounding on the paperwork
  const raw = out.reduce((s, l) => s + l.value, 0);
  const nice = niceRound(raw);
  out[out.length - 1].value += nice - raw;
  return out;
}

/** What a bidder at the door thinks it's worth: the badge, the paint, and a guess at the rest. */
export function carEstimate(car, tierIdx, bidder = {}, rng) {
  const spec = CAR_BY_ID[car.id];
  const M = marketValue(spec);
  const T = TIERS[clamp(tierIdx, 0, TIERS.length - 1)];
  const tot = T.cond.reduce((a, b) => a + b, 0);
  const kExp = T.cond.reduce((s, w, k) => s + w * COND[k].k, 0) / tot;
  const skill = bidder.skill ?? 0.5;
  let est = 0;
  for (const p of CAR_PARTS) {
    if (p.id === 'mods' || p.id === 'papers') continue;
    // the paint you can see from the door; the rest is a guess that gets better with skill
    const real = COND[car.parts[p.id]].k;
    const seen = p.id === 'body' ? real : p.id === 'wheels' ? (kExp + real) / 2 : kExp;
    est += p.share * M * (skill > 0.7 ? seen + (real - seen) * (skill - 0.7) : seen);
  }
  est += PART_BY_ID.papers.share * M * 0.8;
  // visible mods: a wing, wheels, a lowered stance
  for (const id of car.mods) if (MOD_BY_ID[id].look) est += MOD_BY_ID[id].v * M * 0.7;
  if (car.legend && rng.chance(skill * 0.35)) est *= LEGEND_MUL[spec.cls] * 0.6; // somebody recognises the livery
  const likes = bidder.likes || [];
  if (likes.includes('vehicles') || likes.includes('garage')) est *= 1.18;
  return est * rng.range(0.8, 1.2);
}

/** Midnight Frequency physics upgrades from the state of the car. */
export function raceUpgrades(car) {
  const up = {};
  const add = (k, v) => { up[k] = (up[k] || 0) + v; };
  // a tired engine makes less power; worn tires grip less
  add('power', [-0.3, -0.15, -0.06, 0, 0.03][car.parts.engine]);
  add('grip', [-0.08, -0.04, -0.01, 0, 0.01][car.parts.wheels]);
  add('shift', [-0.3, -0.12, 0, 0.05, 0.1][car.parts.drive]);
  for (const id of car.mods) {
    for (const [k, v] of Object.entries(MOD_BY_ID[id].up)) {
      if (['turbo', 'nitro', 'exhaustSound'].includes(k)) up[k] = Math.max(up[k] || 0, v);
      else add(k, v);
    }
  }
  if (up.turbo) up.turboSound = up.turbo;
  return up;
}

export function carName(car) {
  return `${car.year} ${car.make} ${car.model}`;
}
export function legendOf(car) {
  return car.legend ? LEGENDS.find((x) => x.id === car.legend) : null;
}

/** The 3D car, nose toward +z, wheels on y = 0. */
export function buildCar(car, { hiRes = false, shadow = true } = {}) {
  const spec = CAR_BY_ID[car.id];
  const h = buildCarModel(spec, car.look || {}, { hiRes, shadow, interior: true });
  h.setLights(0, 0.12, 0);
  h.group.userData.carHandle = h;
  return h;
}

/** A car's dealer price today. */
export function carOffer(car, mood = 0.8, gab = 0) {
  return niceRound(car.value * Math.min(1.05, mood + 0.08 + gab * 0.04));
}

export function seedRng(seed) { return new RNG(seed); }
