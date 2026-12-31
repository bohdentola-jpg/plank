// The ledger: everything that is saved, and the rules for changing it.
import { RNG, R, clamp, lerp, cap, bus, strHash, money, fams } from './util.js';
import { ITEMS, CROPS, FLAVOURS, SEASONS, SEASON_DAYS, isFood } from './items.js';
import { FAMILIES, NPCS, RUMOURS } from './people.js';
import { PLOTS, TOWN } from './world.js';

export let S = null;
export const setState = (s) => { S = s; globalThis.__S = s; bindLand(s); rebuildMade(); };
// What lies about, and what has been felled, belongs to the place you are standing in.
function bindLand(s) { s.land ||= {}; const cur = () => (s.land[s.at] ||= { things: [], cut: {}, day: 0 }); for (const [k, q] of [['things', 'things'], ['cutTrees', 'cut']]) { delete s[k]; Object.defineProperty(s, k, { configurable: true, enumerable: false, get: () => cur()[q], set: (v) => { cur()[q] = v; } }); } }
export const YEAR = SEASON_DAYS * 4;
export const seasonOf = (d) => Math.floor(((d - 1) % YEAR) / SEASON_DAYS);
export const dayOf = (d) => ((d - 1) % SEASON_DAYS) + 1;
export const yearOf = (d) => 1880 + Math.floor((d - 1) / YEAR);
export const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const weekday = (d) => WEEK[(d - 1) % 7];
export const dateLine = (d) => `${SEASONS[seasonOf(d)]} ${dayOf(d)}`;
export const seasonF = () => seasonOf(S.day) + (dayOf(S.day) - 1 + S.min / 1440) / SEASON_DAYS;
export const clock = (m) => { const h = Math.floor(m / 60) % 24, q = Math.floor(m % 60 / 10) * 10; return `${((h + 11) % 12) + 1}:${String(q).padStart(2, '0')} ${h < 12 ? 'a.m.' : 'p.m.'}`; };

// ---------- beginnings ----------
export function newGame(fam, plot = null) {
  const seed = (Math.random() * 1e9) | 0, others = FAMILIES.filter((f) => f.id !== fam.id), rng = new RNG(seed), near = rng.shuffle(others).slice(0, 2);
  const mk = (m, i, f) => ({ id: `${f.id}${i}`, name: m.name, years: m.years, role: m.role, look: { ...m.look }, skills: { ...m.skills }, xp: { farm: 0, cook: 0, build: 0, forage: 0, charm: 0 }, trait: m.trait, single: m.single && m.years >= 21, energy: 100, mood: 70, chore: 'auto', x: 0, z: 0, at: plot });
  const s = {
    v: 2, at: plot || 'office', land: {}, seed, day: 1, min: 420, speed: 1, surname: fam.surname, from: fam.from, famId: fam.id, money: fam.purse, plot, plots: {},
    family: fam.members.map((m, i) => mk(m, i, { id: 'f' })), leader: 'f' + (fam.leader || 0), active: 'f' + (fam.leader || 0),
    neighbours: near.map((f) => ({ id: f.id, surname: f.surname, from: f.from, members: f.members.map((m, i) => mk(m, i, f)), plot: null, stage: 0, f: 8 })),
    stores: { ...(fam.gift || {}) }, tiles: {}, props: [], house: { walls: 0, roof: 0 }, barn: {}, job: null, done: {}, animals: [],
    made: {}, hybrids: {}, museum: {}, npc: {}, love: {}, town: { prosper: 0, fund: {}, built: {}, next: 'school' }, market: {}, craving: null, orders: [],
    weather: 'sun', tomorrow: 'sun', events: {}, diary: [], flags: {}, sel: 'hand', stats: { harvested: 0, cooked: 0, sold: 0, earned: 0, chopped: 0, fish: 0 }, seen: Date.now(), pet: true, tintypes: [],
  };
  for (const id in NPCS) s.npc[id] = { f: 0, met: false, chat: 0, gift: 0 };
  for (const n of s.neighbours) n.members.forEach((m) => (s.npc[m.id] = { f: 4, met: false, chat: 0, gift: 0 }));
  extras(s); setState(s); rollCraving(); return s;
}
// The barrel, the woodpile, the cellar, the label: things a homestead keeps count of.
function extras(s) { const d = { water: 3, fuel: 8, can: 0, heap: 0, cellar: {}, label: null, fame: 0, shelf: {}, till: 0, did: {}, goals: {}, news: [], unread: 0, tidy: 0.5, streak: 0, winter: null }; for (const k in d) s[k] ??= d[k]; for (const k of ['sown', 'pails', 'split', 'jars', 'branded', 'dunged', 'rounds']) s.stats[k] ??= 0; return s; }
// A ledger from before the valley was spread out: move the family onto the new land with all they own.
function migrate(s) {
  if (s.v === 2) return s; if (s.v !== 1) return null;
  if (!s.plot || (s.tut ?? 99) < 28) { Object.assign(s, { v: 2, at: 'office', plot: null, day: 1, min: 560, money: Math.max(s.money, 4200), tiles: {}, land: {}, props: [], job: null }); delete s.things; delete s.cutTrees; delete s.tut; extras(s); for (const [k, n] of Object.entries({ wood: 14, nails: 2, seed_turnip: 9, seed_carrot: 6, flour: 2, tinbean: 2, tinham: 1 })) s.stores[k] = Math.max(s.stores[k] || 0, n); for (const m of s.family) { m.at = 'office'; m.trip = null; } for (const n of s.neighbours) n.plot = null; return s; } // still in the old lessons: same family, straight to the land office
  const p = PLOTS.find((q) => q.id === s.plot); if (!p) return null; s.v = 2; s.at = s.plot; s.land = {}; delete s.things; delete s.cutTrees; const T = Object.values(s.tiles || {}).sort((a, b) => a.z - b.z || a.x - b.x); s.tiles = {}; T.forEach((t, i) => { const c = i % 9, r = Math.floor(i / 9), x = Math.floor(p.side > 0 ? p.field[0] + 3 + c : p.field[2] - 4 - c), z = Math.floor(p.fgate[1]) - 4 + r; if (z < p.field[3] - 2) s.tiles[x + ',' + z] = { ...t, x, z }; });
  const coop = s.props.some((q) => q.t === 'coop'); for (const q of s.props) for (const [k, n] of Object.entries((q.t === 'coop' ? null : YARD.find((y) => y.t === q.t))?.cost || {})) if (k === 'money') s.money += n; else s.stores[k] = (s.stores[k] || 0) + n; s.props = coop ? [{ t: 'coop', x: p.barn[0] - 5.4 * p.side, z: p.barn[1] + 6.6, r: 0, day: s.day }] : [];
  for (const k in s.town.built) s.town.built[k].x -= 110; for (const m of s.family) { m.at = s.plot; m.x = p.house[0]; m.z = p.house[1] + 8; } for (const n of s.neighbours) n.plot ||= n.claim; extras(s); s.diary.unshift({ d: s.day, t: 'We have moved to bigger ground, with everything we own. The yard pieces are taken down and their timber is in the stores.' }); return s;
}

// ---------- the stores ----------
export const item = (id) => ITEMS[id] || S?.made[id] || S?.hybrids[id] || (id?.startsWith('seed_') ? seedItem(id.slice(5)) : null);
const seedItem = (c) => { const k = crop(c); return k && { id: 'seed_' + c, name: k.name + ' Seed', kind: 'seed', sell: Math.round(k.seed / 2), buy: k.seed * 2 }; };
export const crop = (id) => CROPS[id] || S?.hybrids[id];
export const count = (id) => S.stores[id] || 0;
export function give(id, n = 1, quiet = false) { S.stores[id] = (S.stores[id] || 0) + n; if (!quiet) bus.emit('got', { id, n }); bus.emit('stores'); }
export function take(id, n = 1) { if (count(id) < n) return false; S.stores[id] -= n; if (S.stores[id] <= 0) delete S.stores[id]; bus.emit('stores'); return true; }
export const has = (cost) => Object.entries(cost).every(([k, n]) => (k === 'money' ? S.money : count(k)) >= n);
export function pay(cost) { if (!has(cost)) return false; for (const [k, n] of Object.entries(cost)) if (k === 'money') earn(-n); else take(k, n); return true; }
export function earn(c) { S.money += c; if (c > 0) S.stats.earned += c; bus.emit('money', c); }
export const iconName = (id) => (id.startsWith('seed_') ? 'seed:' + id.slice(5) : S?.made[id] ? 'made:' + id : 'item:' + id);
export const foodList = () => Object.keys(S.stores).filter((k) => isFood(item(k)) || item(k)?.kind === 'dish').map((k) => [k, S.stores[k]]);
const mealOf = (it) => (it.kind === 'dish' ? 2 : it.kind === 'tin' ? 1.2 : it.kind === 'staple' ? 0.35 : 0.7);
export const needEach = () => Math.max(1, Math.ceil(S.family.length / 2));
export const suppers = () => Math.floor(foodList().reduce((a, [k, n]) => a + n * mealOf(item(k)), 0) / needEach());
// The root cellar: what goes in keeps until it is eaten.
export const CELLAR = 160; export const cellarN = () => Object.values(S.cellar).reduce((a, n) => a + n, 0); export const cellarDays = () => Math.floor(Object.entries(S.cellar).reduce((a, [k, n]) => a + n * mealOf(item(k) || {}), 0) / needEach() + 0.001);
export const keeps = (it) => isFood(it) && it.kind !== 'spice' || it?.kind === 'dish';
export function putBy(k, n = 1) { n = Math.min(n, count(k), CELLAR - cellarN()); if (n <= 0) return 0; take(k, n); S.cellar[k] = (S.cellar[k] || 0) + n; bus.emit('cellar'); return n; }
export function bringUp(k, n = 1) { n = Math.min(n, S.cellar[k] || 0); if (n <= 0) return 0; S.cellar[k] -= n; if (!S.cellar[k]) delete S.cellar[k]; give(k, n, true); bus.emit('cellar'); return n; }
export const larder = () => foodList().reduce((a, [k, n]) => a + n * (item(k).kind === 'dish' ? 3 : item(k).kind === 'staple' ? 0.5 : 1), 0);

// ---------- people ----------
export const member = (id) => S.family.find((m) => m.id === id);
export const skill = (m, k) => m.skills[k] + Math.floor(Math.sqrt((m.xp[k] || 0) / 14));
export function learn(m, k, n = 1) { const a = skill(m, k); m.xp[k] = (m.xp[k] || 0) + n * (S.town.built.school && m.years < 18 ? 1.6 : 1); if (skill(m, k) > a) bus.emit('levelup', { m, k, lv: skill(m, k) }); }
export function befriend(id, n) { const r = S.npc[id]; if (!r) return; const a = tier(id); r.f = clamp(r.f + n, 0, 100); if (tier(id) > a) bus.emit('closer', id); }
export const tier = (id) => { const f = S.npc[id]?.f || 0; return f < 25 ? 0 : f < 60 ? 1 : 2; };
export const personName = (id) => NPCS[id]?.name || S.neighbours.flatMap((n) => n.members.map((m) => [m, n])).filter(([m]) => m.id === id).map(([m, n]) => `${m.name} ${n.surname}`)[0] || member(id)?.name || id;
export const loveKey = (a, b) => a + '>' + b;
export const loveOf = (a, b) => (S.love[loveKey(a, b)] ||= { v: 0, stage: 0 });
export const sweetheart = (mid) => Object.entries(S.love).find(([k, l]) => k.startsWith(mid + '>') && l.stage >= 2)?.[0].split('>')[1];

// ---------- the general store ----------
export function rollCraving() { const o = [...FLAVOURS.map((f) => ({ k: 'flavour', v: f, t: 'anything ' + f })), { k: 'tag', v: 'pie', t: 'pie of any sort' }, { k: 'tag', v: 'craft', t: 'handmade things' }, { k: 'tag', v: 'fish', t: 'river fish' }, { k: 'tag', v: 'preserve', t: 'preserves' }, { k: 'tag', v: 'bread', t: 'good bread' }]; S.craving = { ...R.pick(o), until: S.day + 3 }; }
export function craved(it) { const c = S.craving; if (!c || !it) return false; if (c.k === 'tag') return it.kind === c.v || it.tag === c.v || (it.tags || []).includes(c.v); const f = it.flavour; if (!f) return false; const i = FLAVOURS.indexOf(c.v), m = Math.max(...f); return f[i] >= 2 && f[i] >= m; }
export function priceOf(id, extra = 0) {
  const it = item(id); if (!it) return 0; const sat = (S.market[id] || 0) + extra; let p = it.sell;
  p *= Math.max(0.4, 1 - sat * (it.kind === 'dish' || it.kind === 'craft' ? 0.1 : 0.045));
  if (craved(it)) p *= 1.5; if (it.fresh && !it.sold && !extra) p *= 1.6; p *= 1 + Math.min(0.3, S.town.prosper / 1200);
  p *= brandUp(it); if (S.town.built.tearoom && it.kind === 'dish') p *= 1.15; if (S.town.built.depot) p *= 1.3; const m = member(S.active); if (m) p *= 1 + skill(m, 'charm') * 0.02;
  return Math.max(1, Math.round(p));
}
// Our own label: anything that keeps in a jar, a bottle, a wheel or a wrapper can carry it.
export const labelled = (it) => !!it && it.kind === 'dish' && ['jar', 'bottle', 'cheese', 'board', 'loaf'].includes(it.vessel);
export const brandUp = (it) => (S.label && labelled(it) ? 1.1 + S.fame / 180 : 1);
export const shelfRoom = () => 10 + townRank() * 4;
function famed(it, n) { if (!S.label || !labelled(it)) return; S.stats.branded += n; S.fame = clamp(S.fame + n * [0, -1.2, 0.2, 0.8, 1.4, 2][it.stars || 2], 0, 100); }
export function quote(id, n) { let t = 0; for (let i = 0; i < n; i++) t += priceOf(id, i); return t; }
export function sell(id, n = 1) { n = Math.min(n, count(id)); if (!n) return 0; const t = quote(id, n), it = item(id); take(id, n); S.market[id] = (S.market[id] || 0) + n; if (S.made[id]) S.made[id].sold = (S.made[id].sold || 0) + n; earn(t); famed(it, n); S.stats.sold += n; prosper(t / 100); const m = member(S.active); if (m) learn(m, 'charm', 0.6); bus.emit('sold', { id, n, t, it }); return t; }
export function prosper(n) { const a = townRank(); S.town.prosper += n; if (townRank() > a) bus.emit('rank', townRank()); }
export const RANKS = [['Camp', 0], ['Settlement', 35], ['Hamlet', 90], ['Village', 180], ['Township', 320], ['Town', 520]];
export const townRank = () => RANKS.reduce((a, [, n], i) => (S.town.prosper >= n ? i : a), 0);
export function shopStock() {
  const s = seasonOf(S.day), out = []; for (const c of Object.values(CROPS)) if (c.seasons.includes(s) || c.seasons.includes((s + 1) % 4) && dayOf(S.day) > 8) out.push({ id: 'seed_' + c.id, buy: c.seed * 2, cat: 'Seeds' });
  for (const k of ['flour', 'sugar', 'salt', 'vinegar', 'cinnamon', 'coffee', 'tinham', 'tinbean', 'tinpeach', 'tinmilk', 'oysters']) out.push({ id: k, buy: ITEMS[k].buy, cat: 'Provisions' }); for (const k of ['wood', 'stone', 'nails', 'glass', 'hay', 'cloth', 'soap', 'ribbon', 'tallow', 'ring']) if (k !== 'ring' || S.flags.courting) out.push({ id: k, buy: ITEMS[k].buy || { wood: 14, stone: 18 }[k], cat: 'Dry Goods' });
  const barn = S.barn.fixed, coop = S.props.some((p) => p.t === 'coop'); out.push({ animal: 'hen', name: 'Laying Hen', buy: 120, cat: 'Livestock', need: coop ? null : 'Build a hen house first' }, { animal: 'sheep', name: 'Sheep', buy: 480, cat: 'Livestock', need: barn ? null : 'Mend your barn first' }, { animal: 'cow', name: 'Milk Cow', buy: 850, cat: 'Livestock', need: barn ? null : 'Mend your barn first' }, { animal: 'horse', name: 'Horse & Buckboard', buy: 1800, cat: 'Livestock', need: barn ? (S.animals.some((a) => a.t === 'horse') ? 'One is plenty' : null) : 'Mend your barn first' });
  return out;
}

// ---------- cooking & making: every pairing yields something, named and priced by rule and whim ----------
export const METHODS = {
  kettle: { name: 'Kettle', verb: 'Simmer', mult: 1.45, note: 'Soups, stews, porridge' }, skillet: { name: 'Skillet', verb: 'Fry', mult: 1.4, note: 'Hash, fritters, omelettes' }, oven: { name: 'Oven', verb: 'Bake', mult: 1.7, note: 'Pies, loaves, roasts' },
  crock: { name: 'Crock', verb: 'Put up', mult: 1.65, note: 'Preserves, pickles, cordial', need: 'shelf' }, smoke: { name: 'Smokehouse', verb: 'Smoke', mult: 1.8, note: 'Smoked fish, pork, cheese', prop: 'smoker' },
};
export const methodOpen = (m) => { const q = METHODS[m]; return !q.need && !q.prop || q.need && S.house[q.need] || q.prop && S.props.some((p) => p.t === q.prop); };
const SHORT = { huckleberry: 'Huckleberry', chokecherry: 'Chokecherry', rosehip: 'Rose Hip', pinenut: 'Pine Nut', mint: 'Mint', honey: 'Honey', trout: 'Trout', catfish: 'Catfish', pike: 'Pike', sturgeon: 'Sturgeon', grayling: 'Grayling', salt: 'Salt Pork', vinegar: 'Vinegar', bean: 'Bean', pea: 'Pea', chili: 'Red Chile', squash: 'Squash', melon: 'Melon', beet: 'Beet', corn: 'Corn', cloth: 'Calico', tallow: 'Beeswax' };
export const shortName = (id) => SHORT[id] || item(id)?.name || id;
const ADJ = { sweet: ['Honeyed', 'Sunday', 'Sugar-Top', 'Lovelorn', 'Golden'], savoury: ['Trail', 'Smoky', 'Drover’s', 'Brown-Butter', 'Late-Supper'], earthy: ['Root-Cellar', 'Black-Dirt', 'Foxfire', 'Autumn', 'Old-Country'], tart: ['Puckered', 'Saucy', 'First-Frost', 'Contrary', 'Bright'], hearty: ['Barn-Raising', 'Threshers’', 'Stout', 'Cold-Morning', 'Double'], fragrant: ['Meadow', 'Windowsill', 'Moonlit', 'Peddler’s', 'Garden-Gate'] };
const CRAFTADJ = ['Homespun', 'Prairie', 'Evening', 'Keepsake', 'Lamplight', 'Sunday-Best', 'Bluebird', 'Meadowlark', 'Hearthside', 'Wildrose'];
const kinds = (its, ...k) => its.some((i) => k.includes(i.kind));
function nounFor(method, its, dom, rng) {
  const fruit = its.filter((i) => i.kind === 'fruit').length, flour = its.some((i) => i.id === 'flour' || i.kind === 'grain'), P = (...a) => rng.pick(a);
  if (method === 'kettle') return kinds(its, 'fish') ? P('Chowder', 'Chowder', 'Fish Stew') : fruit * 2 > its.length ? P('Compote', 'Fruit Soup') : its.some((i) => i.kind === 'grain') && !kinds(its, 'veg') ? P('Porridge', 'Pudding', 'Mush') : kinds(its, 'dairy') ? P('Bisque', 'Cream Soup') : dom === 'hearty' ? P('Stew', 'Pottage', 'Burgoo') : P('Soup', 'Broth', 'Pottage');
  if (method === 'skillet') return kinds(its, 'egg') ? P('Omelette', 'Scramble', 'Hoppel-Poppel') : kinds(its, 'fish') ? P('Pan-Fry', 'Fish Cakes') : flour ? P('Fritters', 'Griddlecakes', 'Johnnycakes', 'Flapjacks') : fruit ? P('Pan Dowdy', 'Butter-Fry') : P('Hash', 'Skillet', 'Bubble-and-Squeak');
  if (method === 'oven') return flour && fruit ? P('Pie', 'Cobbler', 'Tart', 'Slump', 'Pie') : flour && kinds(its, 'egg', 'sweet') || flour && its.some((i) => i.id === 'sugar') ? P('Cake', 'Gingerbread', 'Tea Cake', 'Pie') : flour && kinds(its, 'veg', 'root') ? P('Pasties', 'Pot Pie', 'Pie') : flour ? P('Loaf', 'Soda Bread', 'Biscuits', 'Rolls') : kinds(its, 'fish') ? P('Fish Bake', 'Planked Supper') : fruit ? P('Baked Pudding', 'Crisp') : P('Roast', 'Gratin', 'Casserole');
  if (method === 'crock') return kinds(its, 'dairy') ? P('Curd Cheese', 'Farmhouse Cheese') : fruit && its.some((i) => i.flavour?.[0] >= 2 && i.kind !== 'fruit') ? P('Preserves', 'Jam', 'Fruit Butter') : fruit ? P('Cordial', 'Shrub', 'Preserves') : its.some((i) => i.id === 'vinegar') ? P('Pickles', 'Relish', 'Chow-Chow') : P('Ferment', 'Chutney', 'Relish');
  return kinds(its, 'fish') ? P('Smoked Fish', 'Kippers') : kinds(its, 'dairy') ? P('Smoked Cheese') : P('Smokehouse Links', 'Jerky', 'Smoked Medley');
}
const VESSEL = [[/Pie|Tart|Pasties/, 'pie'], [/Cake|Gingerbread/, 'cake'], [/Loaf|Bread|Rolls|Biscuit/, 'loaf'], [/Preserves|Jam|Butter|Pickles|Relish|Chow-Chow|Ferment|Chutney/, 'jar'], [/Cordial|Shrub/, 'bottle'], [/Cheese/, 'cheese'], [/Fritters|cakes|Flapjacks|Hash|Skillet|Fry|Scramble|Omelette|Squeak|Poppel|Dowdy/, 'pan'], [/Smoked|Jerky|Links|Kippers/, 'board'], [/./, 'bowl']];
const colourOf = (i) => (i.col ? i.col[0] : i.draw?.[1] || '#c9a06a');
export function invent(method, ids, cookM) {
  const its = ids.map(item).filter(Boolean), key = method + ':' + [...ids].sort().join('+'), id = 'm' + strHash(S.seed + key).toString(36), rng = new RNG(S.seed + key);
  const cookSkill = cookM ? skill(cookM, method === 'bench' ? 'build' : 'cook') : 1; const craft = method === 'bench';
  let harmony = 0; const uniq = [...new Set(ids)], n = its.length; const f = FLAVOURS.map((_, i) => its.reduce((a, t) => a + (t.flavour?.[i] || 0), 0)), top = f.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]);
  for (let a = 0; a < its.length; a++) for (let b = a + 1; b < its.length; b++) {
    if (its[a].id === its[b].id) { harmony -= 0.55; continue; } const x = its[a].flavour || [0, 0, 0, 0, 0, 0], y = its[b].flavour || [0, 0, 0, 0, 0, 0];
    if (!craft) { for (let i = 0; i < 6; i++) if (x[i] && y[i]) harmony += 0.22; for (const [p, q] of [[0, 3], [1, 5], [4, 3], [2, 0], [4, 5]]) if ((x[p] > 1 && y[q] > 1) || (y[p] > 1 && x[q] > 1)) harmony += 0.5; }
    harmony += new RNG(S.seed + [its[a].id, its[b].id].sort().join('~')).range(-0.35, 0.8); // some pairs simply get on
  }
  const raw = 1.0 + harmony * (n > 2 ? 0.46 : 0.72) + (uniq.length - 1) * 0.24 + cookSkill * 0.24 + (cookM?.trait === 'dreamer' ? 0.35 : 0) + (cookM?.trait === 'sweettooth' && top[0][1] === 0 ? 0.6 : 0);
  const stars = clamp(Math.round(raw), 1, 5), dom = FLAVOURS[top[0][1]], sum = its.reduce((a, t) => a + (t.sell || 5), 0);
  if (S.made[id]) { const m = S.made[id]; if (stars > m.stars) { m.sell = Math.round(m.sell * (0.72 + stars * 0.2) / (0.72 + m.stars * 0.2)); m.stars = stars; } return { made: m, isNew: false }; }
  const lead = its.slice().sort((a, b) => (b.kind === 'staple' ? 0 : b.sell) - (a.kind === 'staple' ? 0 : a.sell)), main = shortName(lead[0].id), second = lead.find((t) => t.id !== lead[0].id && t.kind !== 'staple'), noun = craft ? craftNoun(its, rng) : nounFor(method, its, dom, rng);
  const who = cookM ? cookM.name.split(' ').pop() : S.surname, adj = craft ? rng.pick(CRAFTADJ) : rng.pick(ADJ[dom]), roll = rng.next(); const bare = (w) => noun.toLowerCase().includes(w.toLowerCase());
  let name = craft ? (roll < 0.6 ? `${adj} ${noun}` : roll < 0.8 ? `${who}’s ${noun}` : `${main.split(' ')[0]} ${noun}`) : roll < 0.34 || !second ? `${adj} ${bare(main) ? '' : main + ' '}${noun}` : roll < 0.72 ? `${main} & ${shortName(second.id)} ${noun}` : roll < 0.88 ? `${who}’s ${bare(main) ? '' : main + ' '}${noun}` : `${S.surname} Family ${noun}`;
  if (Object.values(S.made).some((m) => m.name === name)) name = `${rng.pick(['Second-Best', 'Improved', 'Secret', 'Plain', 'Company'])} ${name}`;
  const mult = craft ? 1.75 : METHODS[method].mult, value = Math.round((sum * mult + 8 + n * 3) * (0.72 + stars * 0.2));
  const m = { id, name, kind: craft ? 'craft' : 'dish', method, ing: ids.slice(), noun, vessel: craft ? noun : VESSEL.find(([r]) => r.test(noun))[1], cols: [...new Set(its.map(colourOf))].slice(0, 4), stars, sell: value, flavour: craft ? null : f.map((v) => Math.min(3, Math.round(v / Math.max(1, n * 0.6)))), tags: [], fresh: true, sold: 0, times: 0, by: who, day: S.day, energy: craft ? 0 : Math.round(14 + f[4] * 4 + f[1] * 2 + stars * 5), joy: craft ? 0 : Math.round(2 + f[0] + f[5] + stars * 2), desc: describe(craft, dom, FLAVOURS[top[1][1]], top[1][0], its, stars, rng) };
  if (/Pie|Tart|Cobbler|Slump/.test(noun)) m.tags.push('pie'); if (/Loaf|Bread|Rolls|Biscuit|cakes|Pasties/.test(noun)) m.tags.push('bread'); if (/Stew|Soup|Chowder|Pottage|Burgoo|Bisque|Broth/.test(noun)) m.tags.push('stew'); if (method === 'crock') m.tags.push('preserve'); if (craft) m.tags.push('craft'); m.tags.push(...new Set(its.map((i) => i.kind))); if (f[0] >= 3) m.tags.push('sweet'); if (f[4] >= 4) m.tags.push('hearty'); if (f[3] >= 3) m.tags.push('tart');
  S.made[id] = m; bus.emit('made', m); return { made: m, isNew: true };
}
function craftNoun(its, rng) { const P = (...a) => rng.pick(a), k = (...q) => kinds(its, ...q); if (k('wax')) return k('flower', 'herb', 'fruit') ? P('Scented Candles', 'Soap', 'Salve') : P('Candles', 'Boot Wax', 'Soap'); if (k('fibre')) return k('flower', 'herb') ? P('Sachet', 'Dyed Shawl', 'Sampler') : k('trim') ? P('Bonnet', 'Quilt', 'Rag Doll') : its.filter((i) => i.kind === 'fibre').length > 1 ? P('Quilt', 'Blanket', 'Shawl') : P('Mittens', 'Rag Doll', 'Scarf', 'Apron'); if (k('mineral', 'treasure')) return P('Brooch', 'Hatpin', 'Watch Fob'); if (its.some((i) => i.id === 'wood')) return k('flower', 'flora') ? P('Picture Frame', 'Pressed-Flower Box') : k('trim') ? P('Toy Horse', 'Music Box') : P('Carved Bird', 'Butter Mould', 'Rocking Lamb', 'Spoon Set'); if (k('flower', 'herb')) return P('Dried Wreath', 'Posy', 'Pressed Album'); return P('Curio', 'Doorstop', 'Paperweight'); }
export const craftable = (it) => it && (['fibre', 'wax', 'trim', 'flower', 'herb', 'mineral', 'treasure'].includes(it.kind) || ['wood', 'stone', 'hay'].includes(it.id));
function describe(craft, d1, d2, w2, its, stars, rng) {
  if (craft) return rng.pick(['The sort of thing you mean to sell and end up keeping.', 'Made by lamplight; you can tell, and it’s better for it.', 'Somebody will wrap this in tissue and cry a little.', 'Every stitch and shaving accounted for.', 'It has a face, if you look. Most good things do.']);
  const s = w2 ? `${cap(d1)}, and ${d2} at the finish.` : `${cap(d1)} through and through.`;
  return s + ' ' + rng.pick([['The dog declined it, politely.', 'An honest failure.', 'Best eaten in the dark.'], ['It’ll keep body and soul acquainted.', 'Plain as a plank, and as useful.', 'Nobody asked for the recipe. Nobody left any, either.'], ['A thing you’d be glad to come home to.', 'Good hot, better cold, best stolen.', 'It wants a windowsill to sit on.'], ['There was a silence at the table, and then there was more please.', 'You could settle a boundary dispute with this.', 'The neighbours have begun walking past slowly.'], ['A dish to be remembered at, and by.', 'They’ll put this on your headstone, and rightly.', 'Mrs. Pruitt sat down when she tasted it.']][stars - 1]);
}
export function cook(method, ids, m) { const need = {}; ids.forEach((i) => (need[i] = (need[i] || 0) + 1)); if (!has(need)) return null; pay(need); const r = invent(method, ids, m); r.made.times++; const n = r.made.method === 'crock' ? 2 : 1; give(r.made.id, n, true); r.n = n; S.stats.cooked++; if (labelled(r.made)) S.stats.jars += n; if (method !== 'bench') S.did.cook = S.day; if (m) learn(m, method === 'bench' ? 'build' : 'cook', r.isNew ? 4 : 1.5); bus.emit('cooked', r); return r; }
export const canMake = (r) => { const need = {}; r.ing.forEach((i) => (need[i] = (need[i] || 0) + 1)); return has(need) && (r.method === 'bench' ? S.house.bench : methodOpen(r.method)); };

// ---------- odd seed ----------
export function crossbreed(aId, bId) {
  const [x, y] = [aId, bId].sort(), id = 'h' + strHash(S.seed + x + y).toString(36); if (S.hybrids[id]) return { h: S.hybrids[id], isNew: false };
  const a = crop(x), b = crop(y), rng = new RNG(S.seed + x + y), base = rng.pick([a, b]), oth = base === a ? b : a, nm = (c) => c.name.replace(/^(Sweet|Red|Pole|Musk|Crookneck) /, ''), A = nm(base), B = nm(oth);
  const splice = A.slice(0, Math.ceil(A.length * 0.55)) + B.slice(Math.floor(B.length * 0.45)).toLowerCase();
  const name = rng.chance(0.4) ? cap(splice) : `${rng.pick(['Blushing', 'Moonlit', 'Whistling', 'Painted', 'Lantern', 'Bashful', 'Preacher’s', 'Midnight', 'Thunderhead', S.surname + '’s', 'Honeyheart', 'Ghost'])} ${A}`;
  const h = { ...base, id, name, arche: base.arche, shape: base.shape || (base.id === 'carrot' ? 'long' : base.id === 'rhubarb' ? 'stem' : base.id === 'squash' ? 'neck' : undefined), col: [oth.col[0], base.col[1]], leaf: rng.chance(0.5) ? oth.leaf : base.leaf, seasons: [...new Set([...a.seasons, ...b.seasons])].sort(), days: Math.round((a.days + b.days) / 2), seed: Math.round((a.seed + b.seed) * 0.8), sell: Math.round((a.sell + b.sell) * 0.72 + 12), flavour: a.flavour.map((v, i) => Math.max(v, b.flavour[i])), parents: [x, y], hybrid: true, yield: Math.max(a.yield || 1, b.yield || 1), regrow: base.regrow, day: S.day, tag: 'crop' };
  S.hybrids[id] = h; CROPS_LIVE[id] = h; bus.emit('hybrid', h); return { h, isNew: true };
}
const CROPS_LIVE = {};
export function rebuildMade() { bus.emit('madeReset'); }

// ---------- house & farm works ----------
export const WORKS = [
  { id: 'roof', name: 'A new roof', cost: { wood: 14, nails: 1 }, work: 12, set: { roof: 1 }, note: 'Off with the rotten shakes and on with new ones, eave to ridge.' },
  { id: 'walls', name: 'New logs, chinking & a door', cost: { wood: 16, nails: 1 }, work: 13, set: { walls: 1, door: 1 }, need: ['roof'], note: 'Every rotten log comes out and a sound one goes in its place.' },
  { id: 'stove', name: 'Rebuild the chimney & stove', cost: { stone: 10, money: 150 }, work: 10, set: { stove: 1, chimney: 1 }, note: 'Then you can cook: kettle, skillet and oven.' },
  { id: 'privy', name: 'A new outhouse', cost: { wood: 8, nails: 1 }, work: 7, set: { privy: 1 }, note: 'It leans. It has always leant. It needn’t.' },
  { id: 'beds', name: 'A plank floor, beds & a table', cost: { wood: 18, cloth: 1 }, work: 11, set: { beds: 1, table: 1, floor: 1 }, need: ['walls'], note: 'Up with the old boards. No more straw on the ground.' },
  { id: 'windows', name: 'New windows', cost: { glass: 3, wood: 4 }, work: 7, set: { windows: 1 }, need: ['walls'], note: 'Real panes, where the sacking was.' },
  { id: 'cellar', name: 'Dig out the root cellar', cost: { wood: 12, stone: 12 }, work: 12, set: { cellar: 1 }, note: 'The winter pantry. What’s put by down here keeps until it’s eaten.' },
  { id: 'barn', name: 'Rebuild the barn', cost: { wood: 30, stone: 10, nails: 2 }, work: 20, barn: { fixed: 1 }, need: ['roof'], note: 'Room for a cow, sheep, and a horse.' },
  { id: 'bench', name: 'Build a workbench', cost: { wood: 14, nails: 1 }, work: 7, set: { bench: 1 }, need: ['beds'], note: 'Make quilts, candles, carvings, and who knows what.' },
  { id: 'shelf', name: 'Pantry shelves & crocks', cost: { wood: 12, glass: 1 }, work: 7, set: { shelf: 1 }, need: ['beds'], note: 'Put up preserves and pickles; stores last the winter.' },
  { id: 'shingle', name: 'Cedar shingles, stained', cost: { wood: 24, nails: 2 }, work: 14, set: { roof: 2 }, need: ['windows'], note: 'The plain shakes come off and a handsome roof goes on. Choose a colour.', pick: 'roofColor', cols: ['#7a4038', '#5f6a5a', '#4f6078', '#6d5a50', '#8b6a45', '#5a4a5e'] },
  { id: 'porch', name: 'Raise the front porch', cost: { wood: 22, nails: 2 }, work: 12, set: { porch: 1 }, need: ['windows'], note: 'For sitting on. That’s the whole reason, and it’s enough.' },
  { id: 'paint', name: 'Painted door, frames & shutters', cost: { wood: 14, money: 380 }, work: 10, set: {}, need: ['windows'], note: 'The one bright thing for eleven miles. Choose your colour.', pick: 'paint', cols: ['#5f8fa0', '#a8402f', '#5f7a4a', '#e2c878', '#ece4d0', '#6f4664'] },
  { id: 'garden', name: 'Window boxes & curtains', cost: { cloth: 2, wood: 6, ribbon: 1 }, work: 6, set: { garden: 1 }, need: ['windows'], note: 'Entirely unnecessary. Therefore essential.' },
  { id: 'wing', name: 'Add a west room', cost: { wood: 36, stone: 12, glass: 2, nails: 3, money: 800 }, work: 24, set: { wing: 1 }, need: ['porch'], note: 'More beds, a spinning wheel, and a door to shut.' },
  { id: 'loft', name: 'Floor the loft & cut a window', cost: { wood: 30, glass: 2, nails: 3, money: 1000 }, work: 22, set: { loft: 1 }, need: ['wing'], note: 'A window right up in the stars.' },
  { id: 'barnpaint', name: 'Paint the barn', cost: { wood: 8, money: 300 }, work: 8, barn: {}, need: ['barn'], note: 'Red is traditional. You needn’t be.', pick: 'barnPaint', cols: ['#9a4436', '#5f7f86', '#e6dcc4', '#6f7f4a', '#c4893a'] },
  { id: 'fences', name: 'New rails round the field', cost: { wood: 20 }, work: 11, set: { fences: 1 }, note: 'Down with the grey ones, up with the split ones. Rabbits stop helping themselves.' },
];
export const workById = (id) => WORKS.find((w) => w.id === id);
export const worksOpen = () => WORKS.filter((w) => !S.done[w.id] && (w.need || []).every((n) => S.done[n]));
export function costFor(w) { const c = { ...w.cost }; if (S.family.some((m) => m.trait === 'careful') && c.wood) c.wood = Math.ceil(c.wood * 0.8); return c; }
export function startWork(id, colour) { const w = workById(id); if (!w || S.job || !pay(costFor(w))) return false; S.job = { id, left: w.work, total: w.work, colour }; bus.emit('job', S.job); return true; }
export function labour(n) { const j = S.job; if (!j) return; j.left -= n; bus.emit('hammer', j); if (j.left > 0) return; S.job = null; const w = workById(j.id); Object.assign(S.house, w.set || {}); if (w.barn) Object.assign(S.barn, w.barn); if (w.pick === 'barnPaint') S.barn.paint = j.colour; else if (w.pick) S.house[w.pick] = j.colour; S.done[j.id] = S.day; S.family.forEach((m) => (m.mood = clamp(m.mood + 8, 0, 100))); bus.emit('built', w); }
export const YARD = [
  { t: 'coop', name: 'Hen house', cost: { wood: 16, nails: 1 }, note: 'Keeps up to six hens.' }, { t: 'hive', name: 'Bee boxes', cost: { wood: 8, money: 220 }, note: 'Honeycomb every few days, spring to autumn.' }, { t: 'smoker', name: 'Smokehouse', cost: { wood: 12, stone: 12 }, note: 'Unlocks smoking as a way to cook.' }, { t: 'scarecrow', name: 'Scarecrow', cost: { hay: 3, cloth: 1 }, note: 'Crops nearby are never pecked.' }, { t: 'apple', name: 'Apple tree', cost: { money: 280 }, note: 'Shade now, blossom in spring.' }, { t: 'lantern', name: 'Lantern post', cost: { wood: 3, money: 60 }, note: 'Lights the path home.' }, { t: 'bench', name: 'Garden bench', cost: { wood: 6 }, note: 'The family will sit here of an evening.' }, { t: 'flowerbed', name: 'Flower bed', cost: { stone: 5, money: 30 }, note: 'Draws butterflies.' }, { t: 'fence', name: 'Rail fence', cost: { wood: 2 }, note: 'One length. Turn it to suit.' },
];

// ---------- the town ----------
export const PROJECTS = {
  school: { cost: 3200, wood: 0, req: 0, blurb: 'Eleven children in the valley and not one slate between them.', gain: 'Your young ones learn faster, and Miss Whitlock comes to teach.' }, smithy: { cost: 4400, req: 25, blurb: 'The nearest anvil is two days off.', gain: 'Better tools: water, till and chop more at a stroke. Brings Silas Boone.' }, museum: { cost: 7500, req: 55, blurb: 'A room for all the odd things folks keep turning up.', gain: 'Donate fossils, minerals, fish and flowers. Brings Professor Finch.' }, tearoom: { cost: 10500, req: 100, blurb: 'Mateo is baking in a tent. It’s undignified for everyone.', gain: 'Dishes sell for more, and a warm place to court.' }, post: { cost: 13000, req: 150, blurb: 'Hattie keeps the letters in her hat.', gain: 'Mail orders from back East that pay handsomely.' }, bandstand: { cost: 14500, req: 200, blurb: 'Eight posts, a roof, and somewhere to be on a Saturday.', gain: 'A dance every sixth evening. Friendships bloom.' }, livery: { cost: 19000, req: 260, blurb: 'Rose’s horses deserve better than a windbreak.', gain: 'Ride anywhere on the map in a moment.' }, hall: { cost: 30000, req: 340, blurb: 'For meetings, weddings, and disagreeing indoors.', gain: 'Weddings, and a seat at the head of the table.' }, depot: { cost: 52000, req: 450, blurb: 'The railway will stop where there’s something to stop for.', gain: 'Goods ship East; everything sells for more.' },
};
export const ORDER = Object.keys(PROJECTS);
export const openProjects = () => ORDER.filter((k) => !S.town.built[k] && !S.town.ready && S.town.prosper >= PROJECTS[k].req);
export function donate(k, c) { c = Math.min(c, S.money, PROJECTS[k].cost - (S.town.fund[k] || 0)); if (c <= 0) return 0; earn(-c); S.town.fund[k] = (S.town.fund[k] || 0) + c; S.town.given = (S.town.given || 0) + c; checkFund(k); bus.emit('fund', k); return c; }
export function checkFund(k) { if (!S.town.ready && !S.town.built[k] && (S.town.fund[k] || 0) >= PROJECTS[k].cost) { let d = Math.max(S.day + 1, 3, ...Object.values(S.town.built).map((b) => (b.day || 0) + 7)); while (calendarEvent(d) || calendarEvent(d + 1)) d++; S.town.ready = k; S.town.readyDay = d; bus.emit('funded', k); } }

// ---------- the year’s gatherings ----------
export const FESTIVALS = { '0:10': 'auction', '1:7': 'picnic', '2:4': 'auction', '2:10': 'fair', '3:8': 'christmas' };
export const EVENTS = { auction: { name: 'Settlers’ Auction', note: 'Colonel Tuttle sells everything not nailed down.' }, picnic: { name: 'Independence Day Picnic', note: 'Ice cream, a sack race, and Mateo’s loudest tunes.' }, fair: { name: 'Harvest Fair', note: 'Bring your finest dish or handiwork to be judged.' }, christmas: { name: 'Christmas Social', note: 'Bring a gift for someone.' }, raising: { name: 'Raising Day', note: 'Many hands, and one roof.' }, opening: { name: 'Opening Party', note: 'Lanterns, supper, and dancing.' }, dance: { name: 'Saturday Dance', note: 'At the bandstand from five o’clock.' }, wedding: { name: 'A Wedding', note: 'Bring a clean handkerchief.' } };
export function calendarEvent(d) { const f = FESTIVALS[`${seasonOf(d)}:${dayOf(d)}`]; if (f) return f; if (S.wedding?.day === d) return 'wedding'; if (S.town.opening?.day === d) return 'opening'; if (S.town.ready && S.town.readyDay === d) return 'raising'; if (S.town.built.bandstand && weekday(d) === 'Saturday' && d > S.town.built.bandstand.day + 1) return 'dance'; return null; }

// ---------- each morning ----------
const WX = [['sun', 'sun', 'cloud', 'rain', 'rain', 'wind', 'fog', 'sun'], ['sun', 'sun', 'sun', 'cloud', 'storm', 'sun', 'rain'], ['sun', 'cloud', 'wind', 'fog', 'rain', 'sun', 'cloud'], ['snow', 'cloud', 'sun', 'snow', 'cloud', 'snow', 'fog']];
export const rollWeather = (d) => (calendarEvent(d) ? (seasonOf(d) === 3 ? 'snow' : 'sun') : R.pick(WX[seasonOf(d)]));
export function newDay() {
  { const R_ = round(), k = R_.filter((q) => q.ok).length; S.tidy = R_.length ? k / R_.length : 1; if (R_.length && k === R_.length) { S.streak++; S.stats.rounds++; } else S.streak = 0; } // yesterday’s round
  S.day++; S.min = 360; S.weather = S.tomorrow; S.tomorrow = rollWeather(S.day + 1); const notes = [];
  for (const k in S.market) { S.market[k] -= 1.6 + townRank() * 0.3; if (S.market[k] <= 0) delete S.market[k]; } if (S.craving && S.day >= S.craving.until) rollCraving();
  // neighbours chip in
  const open = openProjects()[0]; if (open) { const n = Math.round(110 + S.town.prosper * 1.2 + S.neighbours.reduce((a, b) => a + b.f, 0) * 2 + Object.keys(S.town.built).length * 60); S.town.fund[open] = Math.min(PROJECTS[open].cost, (S.town.fund[open] || 0) + n); checkFund(open); } S.town.prosper += 1.2 + Object.keys(S.town.built).length * 0.8;
  if (S.label && Object.keys(S.shelf).length) { let left = 2 + Math.round(S.fame / 18) + townRank(), paid = 0, sold = 0; for (const k of R.shuffle(Object.keys(S.shelf))) while (left > 0 && S.shelf[k] && R.chance(0.72)) { const it = item(k), p = Math.round(priceOf(k) * 1.12); S.shelf[k]--; if (!S.shelf[k]) delete S.shelf[k]; famed(it, 1); it.sold = (it.sold || 0) + 1; S.market[k] = (S.market[k] || 0) + 0.5; paid += p; sold++; left--; } if (sold) { S.till += paid; S.stats.sold += sold; notes.push({ k: 'shelf', t: `Mrs. Pruitt sold ${sold} of ours off the ${S.label.name} shelf. She’s holding ${money(S.till)} for us at the store.` }); } }
  for (const n of S.neighbours) { n.stage += 0.09 + n.f * 0.0006; n.f = S.npc[n.members[0].id] ? Math.max(...n.members.map((m) => S.npc[m.id].f)) : n.f; }
  // supper happened last night: feed the table
  const eaters = S.family.length, had = S.supper || []; let meals = 0, joy = 0; const best = foodList().sort((a, b) => (item(b[0]).kind === 'dish') - (item(a[0]).kind === 'dish') || (item(b[0]).stars || 0) - (item(a[0]).stars || 0)); const need = needEach(), ate = [], cold = seasonOf(S.day - 1) === 3;
  if (cold) for (const [k] of Object.entries(S.cellar).sort((a, b) => mealOf(item(a[0]) || {}) - mealOf(item(b[0]) || {}))) { while (meals < need && S.cellar[k]) { const it = item(k); S.cellar[k]--; if (!S.cellar[k]) delete S.cellar[k]; meals += mealOf(it); joy += it.kind === 'dish' ? it.joy || 4 : it.kind === 'tin' ? 2 : 1; ate.push(it.name); } if (meals >= need) break; } const downstairs = ate.length;
  for (const [k] of best) { while (meals < need && count(k)) { const it = item(k); if (it.kind === 'dish' && it.keep) break; if (it.kind === 'staple' && k !== 'salt') break; take(k); meals += mealOf(it); joy += it.kind === 'dish' ? it.joy || 4 : it.kind === 'tin' ? 2 : 1; ate.push(it.name); } if (meals >= need) break; }
  // the stove eats, the barrel empties
  const winter = seasonOf(S.day - 1) === 3, burn = winter ? (S.house.roof > 1 ? 5 : 6) : 2; let warm = true; while (S.fuel < burn && take('wood')) S.fuel += 3; if (S.house.stove || winter) { warm = S.fuel >= burn && !!S.house.stove || !winter; S.fuel = Math.max(0, S.fuel - burn); } const dry = S.water <= 0; S.water = Math.max(0, S.water - 2 - Math.ceil(eaters / 3));
  const fed = meals >= need * 0.6; if (!fed && S.day > 4) { if (S.day - (S.flags.basket || 0) > 4) { S.flags.basket = S.day; give('potato', 3, true); give('flour', 2, true); notes.push({ k: 'basket', t: `The larder was bare, so ${S.neighbours[0]?.surname ? 'the ' + fams(S.neighbours[0].surname) : 'a neighbour'} left a basket on the step. Potatoes, flour, and no note.` }); } else notes.push({ k: 'thin', t: 'A thin supper. Everyone’s moving slower this morning.' }); }
  if (winter && !warm) notes.push({ k: 'cold', t: 'No wood for the stove last night. The water froze in the jug.' });
  if (dry) notes.push({ k: 'dry', t: 'Not a drop in the barrel this morning. Someone went to the well in their nightshirt.' });
  if (cold) { const W = (S.winter ||= { fed: 0, warm: 0, nights: 0 }); W.nights++; if (fed) W.fed++; if (warm) W.warm++; if (downstairs) notes.push({ k: 'cellar', t: `Supper came up from the cellar. About ${cellarDays()} days’ food left down there.` }); let lost = 0; for (const [k, n] of Object.entries(S.stores)) { const it = item(k); if (!it || !['veg', 'root', 'fruit', 'grain'].includes(it.kind) || n < 2) continue; const q = Math.min(n, Math.ceil(n * 0.07)); take(k, q); lost += q; } if (lost > 1) notes.push({ k: 'spoil', t: `The frost got at the food in the kitchen: ${lost} spoiled. It would have kept in the cellar.` }); }
  if (S.winter && !cold) { const W = S.winter; S.winter = null; const good = W.fed >= W.nights - 1 && W.warm >= W.nights - 1; if (good) { earn(1500); S.town.prosper += 12; S.family.forEach((m) => (m.mood = 100)); } S.stats.winters = (S.stats.winters || 0) + 1; notes.push({ k: 'thaw', good, t: good ? 'We came through the winter warm and fed, every night of it. The Territory’s homestead agent rode by and paid us the proving-up bounty: $15.00.' : `We came through the winter. ${W.nights - W.fed ? `${W.nights - W.fed} thin suppers` : 'Never a thin supper'}, ${W.nights - W.warm ? `${W.nights - W.warm} cold nights` : 'never a cold night'}. Next year we’ll put more by.` }); }
  S.supper = [...new Set(ate)]; const same = ate.length && had.length && S.supper.every((q) => had.includes(q)); // a glad house: a good table, a varied one, and a few comforts
  const comfort = clamp(38 + (fed ? Math.min(34, (joy / need) * 7) : -14) - (same ? 9 : 0) + (warm ? 0 : -12) + (dry ? -5 : 0) + (S.tidy - 0.4) * 20 + (S.house.privy ? 3 : -3) + (S.house.stove ? 4 : 0) + (S.house.beds ? 6 : 0) + (S.house.porch ? 5 : 0) + (S.house.garden ? 5 : 0) + (S.house.wing ? 4 : 0) + (S.family.some((q) => q.trait === 'singer') ? 5 : 0) + Math.min(5, S.town.prosper / 60), 10, 100);
  for (const m of S.family) { m.energy = clamp(m.energy + (S.house.beds ? 85 : 62) + (fed ? 10 : -22) + (warm ? 0 : -22), 25, 100); m.mood = clamp(lerp(m.mood, comfort, 0.4), 10, 100); }
  if (ate.length) notes.push({ k: 'supper', t: `Supper was ${S.supper.slice(0, 2).join(' and ')}${same ? ', again. A change would be welcome' : ''}.` });
  if (S.town.built.post && !S.orders.length && S.day % 4 === 0) addOrder(); S.orders = S.orders.filter((o) => { if (o.due >= S.day) return true; notes.push({ k: 'order', t: 'A mail order went unfilled. They’ll write again.' }); return false; });
  if (S.diary.length > 60) S.diary.length = 60; bus.emit('newday', notes); return notes;
}
export function addOrder() { const pool = Object.values(S.made).filter((m) => m.stars > 1); const pick = pool.length ? R.pick(pool) : null, id = pick ? pick.id : R.pick(['egg', 'carrot', 'potato', 'honey', 'onion']), n = pick ? R.int(2, 3) : R.int(4, 6), who = R.pick(['Mrs. Vandergelt of Chicago', 'The Palmer House', 'A Mr. Twist, Omaha', 'Aunt Prudence, St. Paul', 'The Northern Pacific dining car', 'Dr. Lysander, San Francisco']); S.orders.push({ id, n, who, pay: Math.round(item(id).sell * n * 2.1), due: S.day + 6 }); bus.emit('order'); }
export const note = (t) => { S.diary.unshift({ d: S.day, t }); S.unread = 1; bus.emit('diary'); };
export const news = (t, i = null) => { S.news.unshift({ d: S.day, m: S.min | 0, t, i }); if (S.news.length > 40) S.news.length = 40; S.unread = 1; };

// ---------- the daily round: read only in the Almanac ----------
export const did = (k) => { S.did[k] = S.day; bus.emit('did', k); };
const big = () => S.animals.filter((a) => a.t !== 'hen').length;
const EVERY = { egg: 1, milk: 1 }; void EVERY;
const ready = () => S.animals.filter((a) => ({ hen: 1, cow: 1, sheep: 4 }[a.t]) && S.day - a.last >= { hen: 1, cow: 1, sheep: 4 }[a.t]).length;
export function round() {
  const T = Object.values(S.tiles), sown = T.filter((t) => t.c), dry = sown.filter((t) => !t.w).length, weeds = sown.filter((t) => t.k).length, wetDay = ['rain', 'storm'].includes(S.weather), o = [], A = (id, icon, name, how, ok, prog = '') => o.push({ id, icon, name, how, ok, prog });
  A('water', 'ui:pail', 'Fill the water barrel', 'Draw a pail at the well, then tip it in the barrel by the door.', S.water >= 8 || S.did.water === S.day, `${Math.min(8, S.water)} of 8 pails`);
  if (S.did.fuel === S.day || S.fuel < 84) A('fuel', 'item:wood', 'Split stove wood', 'At the chopping block by the house. One log makes three sticks.', S.did.fuel === S.day, `${S.fuel} sticks stacked`);
  if (S.animals.length) A('feed', 'item:hay', 'Feed and water the stock', 'At the trough beside the barn. In winter it takes hay.', S.did.feed === S.day); if (S.barn.fixed && big()) A('muck', 'ui:dung', 'Muck out the barn', 'At the barn door. The heap is worth having: spread it on the field.', S.did.muck === S.day, S.heap ? `${S.heap} on the heap` : ''); if (ready() || S.did.gather === S.day) A('gather', 'item:egg', 'Gather eggs, milk and wool', 'Walk up to each beast in turn.', !ready(), ready() ? `${ready()} waiting` : '');
  if (sown.length && !wetDay) A('crops', 'ui:can', 'Water the field', 'Fill the can at the well or the trough, then go along the rows.', !dry, dry ? `${dry} of ${sown.length} dry` : ''); if (weeds || S.did.weed === S.day) A('weed', 'ui:hoe', 'Hoe the weeds', 'A weedy row grows at half the pace.', !weeds, weeds ? `${weeds} to pull` : '');
  if (S.house.floor) A('sweep', 'ui:broom', 'Sweep the floor', 'Take the broom round, indoors.', S.did.sweep === S.day); if (S.day - (S.did.wash || 0) >= 4 || S.did.wash === S.day) A('wash', 'item:soap', 'Wash day', 'Scrub at the tub, then hang it on the line. It wants two pails and a dry sky.', S.did.wash === S.day); if (S.house.privy && (S.day - (S.did.lime || 0) >= 6 || S.did.lime === S.day)) A('lime', 'ui:privy', 'Lime the outhouse', 'Nobody’s favourite. It’s soon done.', S.did.lime === S.day);
  if (S.house.stove) { const hot = foodList().some(([k]) => item(k).kind === 'dish' && !item(k).keep); A('supper', 'ui:pot', 'Something hot for supper', 'Cook at the stove, or have a dish ready in the stores.', hot || S.did.cook === S.day); } return o;
}

// ---------- what we mean to do: longer jobs, with something at the end of them ----------
const G_ = (id, part, name, how, val, n, prize) => ({ id, part, name, how, val, n, prize }); const met = () => S.neighbours.filter((q) => q.members.some((m) => S.npc[m.id]?.met)).length, D = (k) => () => (S.done[k] ? 1 : 0);
export const GOALS = [
  G_('sod', 'The Field', 'Break twelve squares of sod', 'Take the hoe through the gate, on the far side of the yard.', () => Object.keys(S.tiles).length, 12, { seed_turnip: 4 }), G_('sow', 'The Field', 'Sow a dozen seeds', 'Take up a seed and stand at turned earth.', () => S.stats.sown, 12, { money: 60 }), G_('reap', 'The Field', 'Bring in twenty of anything', 'Water daily, keep it weeded, and wait.', () => S.stats.harvested, 20, { money: 200 }), G_('dung', 'The Field', 'Manure twenty squares', 'Muck out the barn, take it from the heap, and spread it before you sow.', () => S.stats.dunged, 20, { money: 180 }), G_('fence', 'The Field', 'New rails round the field', 'Under Repairs.', D('fences'), 1, { money: 100 }), G_('odd', 'The Field', 'Find a seed nobody has a name for', 'Grow two different things side by side.', () => Object.keys(S.hybrids).length, 1, { money: 250 }), G_('reap2', 'The Field', 'Bring in two hundred', 'A proper field.', () => S.stats.harvested, 200, { money: 900 }),
  G_('roof', 'The House', 'A sound roof', 'Under Repairs. It wants timber and nails.', D('roof'), 1, { nails: 2 }), G_('stove', 'The House', 'Smoke from our own chimney', 'Rebuild the chimney and stove.', D('stove'), 1, { flour: 3, sugar: 2, salt: 1 }), G_('walls', 'The House', 'Four walls and a door', 'New logs for the rotten ones.', D('walls'), 1, { cloth: 1 }), G_('privy', 'The House', 'An outhouse that stands up', 'Under Repairs.', D('privy'), 1, { money: 80 }), G_('beds', 'The House', 'Off the straw', 'A plank floor and real beds.', D('beds'), 1, { glass: 3 }), G_('cook', 'The House', 'Cook six hot dinners', 'At the stove, with whatever you have.', () => S.stats.cooked, 6, { money: 120, cinnamon: 1 }), G_('barn', 'The House', 'Raise the barn', 'Room for a cow and a horse.', D('barn'), 1, { hay: 12 }), G_('round', 'The House', 'Finish a whole day’s round, five times', 'Every chore on today’s list, done before bed.', () => S.stats.rounds, 5, { money: 250 }), G_('porch', 'The House', 'A porch to sit on', 'For no reason, and it’s enough.', D('porch'), 1, { money: 150 }),
  G_('cellar', 'Winter', 'Dig out the root cellar', 'The winter pantry, under the turf by the house.', D('cellar'), 1, { tinham: 2, tinbean: 2 }), G_('shelf', 'Winter', 'Crocks and a pantry shelf', 'For preserves and pickles.', D('shelf'), 1, { sugar: 3, vinegar: 2 }), G_('jars', 'Winter', 'Put up ten jars, wheels or loaves', 'Anything that keeps.', () => S.stats.jars, 10, { money: 200 }), G_('pantry', 'Winter', 'Twelve days’ food in the cellar', 'That’s the whole winter. Nothing grows till it’s done.', () => cellarDays(), 12, { money: 500 }), G_('sticks', 'Winter', 'Sixty sticks on the woodpile', 'The stove burns five or six a night when it’s cold.', () => S.fuel, 60, { money: 200 }), G_('spring', 'Winter', 'See the spring', 'Warm and fed, if you can.', () => S.stats.winters || 0, 1, { seed_strawberry: 6 }),
  G_('store', 'The Valley', 'Trade at the store', 'It’s a long way. Follow the sign at the end of the lane.', () => S.stats.sold, 5, { money: 50 }), G_('call', 'The Valley', 'Call on both neighbours', 'Each a morning’s travel. Bring something.', met, 2, { seed_carrot: 6, honey: 1 }), G_('label', 'The Valley', 'Draw a label for our goods', 'In this book, under Label.', () => (S.label ? 1 : 0), 1, { money: 80 }), G_('brand', 'The Valley', 'Sell ten under our own label', 'Over the counter, or off the shelf Mrs. Pruitt keeps for us.', () => S.stats.branded, 10, { money: 300 }), G_('fame', 'The Valley', 'A name people ask for', 'Good things under the label raise it. Poor ones lower it.', () => Math.round(S.fame), 50, { money: 800 }), G_('school', 'The Valley', 'See the schoolhouse raised', 'Give at the board outside the store.', () => (S.town.built.school ? 1 : 0), 1, { money: 200 }), G_('curio', 'The Valley', 'Give ten things to the museum', 'Once there is one.', () => Object.keys(S.museum).length, 10, { money: 400 }),
];
export const goalsNow = () => { const o = []; for (const p of ['The Field', 'The House', 'Winter', 'The Valley']) o.push(...GOALS.filter((g) => g.part === p && !S.goals[g.id]).slice(0, 2)); return o; };
export function checkGoals() { for (const g of GOALS) if (!S.goals[g.id] && g.val() >= g.n && goalsNow().includes(g)) { S.goals[g.id] = S.day; for (const [k, n] of Object.entries(g.prize)) if (k === 'money') earn(n); else give(k, n, true); bus.emit('goal', g); } }
export const prizeLine = (p) => Object.entries(p).map(([k, n]) => (k === 'money' ? money(n) : `${n} ${item(k)?.name.toLowerCase() || k}`)).join(', ');
export const advice = () => RUMOURS[(S.day * 7 + S.seed) % RUMOURS.length];

// ---------- saving ----------
const KEY = 'meadowlark.vol.'; export let slot = 0; export const setSlot = (n) => (slot = n);
const mem = {}; const ls = { get(k) { try { return localStorage.getItem(k); } catch { return mem[k] || null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { mem[k] = v; } }, del(k) { try { localStorage.removeItem(k); } catch { /* private window */ } delete mem[k]; } };
export function save() { if (!S || !S.flags.begun) return; S.seen = Date.now(); ls.set(KEY + slot, JSON.stringify(S)); }
export function peek(n) { try { const s = JSON.parse(ls.get(KEY + n)); return s ? migrate(s) : null; } catch { return null; } }
export function load(n) { const s = peek(n); if (!s) return null; slot = n; setState(s); return s; }
export function restore(n, s) { const p = peek(n); if ((s?.v === 1 || s?.v === 2) && (!p || (p.seen || 0) <= s.seen)) ls.set(KEY + n, JSON.stringify(s)); } // handed over from the page this one replaces
export const erase = (n) => ls.del(KEY + n);
export const pref = (k, v) => (v === undefined ? JSON.parse(ls.get('meadowlark.pref.' + k) || 'null') : ls.set('meadowlark.pref.' + k, JSON.stringify(v)));

// What the family got done while the lid was shut: capped, modest, and written down.
export function away() {
  const hrs = (Date.now() - S.seen) / 3.6e6; if (hrs < 0.25 || !S.flags.begun || !S.plot) return null; const h = Math.min(8, hrs), k = Math.sqrt(h / 8), got = [], G = (id, n) => { n = Math.round(n); if (n > 0) { give(id, n, true); got.push([id, n]); } }; const s = seasonOf(S.day);
  G('wood', 14 * k); G('stone', 6 * k); const wild = Object.values(ITEMS).filter((i) => i.tag === 'wild' && i.seasons.includes(s)); if (wild.length) G(R.pick(wild).id, 4 * k); const hens = S.animals.filter((a) => a.t === 'hen').length; G('egg', Math.min(hens * 2, hens * 2 * k)); if (S.animals.some((a) => a.t === 'cow')) G('milk', 2 * k); if (k > 0.5 && S.props.some((p) => p.t === 'hive') && s < 3) G('honey', 1);
  S.fuel += Math.round(6 * k); S.water = Math.min(8, S.water + Math.round(4 * k)); let watered = 0; for (const t of Object.values(S.tiles)) if (t.c && !t.w) { t.w = 1; watered++; } if (S.job) { const n = Math.min(S.job.left - 1, 8 * k); if (n > 0) S.job.left -= n; } S.family.forEach((m) => (m.energy = Math.min(100, m.energy + 40 * k)));
  const w = R.pick(S.family.filter((m) => m.id !== S.active)) || S.family[0]; return { hrs, got, watered, who: w };
}
export { money };
