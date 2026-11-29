// Island story save data in profile.island: schema, defaults and migration.
// Same shape as profile.story (so the story framework's generic code works on
// it), with Lost Postcards in `cards`. Upgrades are the story upgrades; the
// island keeps its own copy, seeded once from The Underside.
import { ISLE, CARDS } from './info.js';
import { UPGRADES } from '../story/progress.js';

export const ISLAND_V = 1;
export const ISLE_CLEAR_SHARDS = 30, ISLE_BOSS_SHARDS = 60;

export function defaultIsland() {
  return { v: ISLAND_V, cleared: [], cards: [], shards: 0, shardsTotal: 0, got: {}, up: {}, best: {}, flags: {}, deaths: 0 };
}

const arr = (a, ok) => (Array.isArray(a) ? [...new Set(a.filter(ok))] : []);
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);

// Normalised copy (never mutates the input). Unknown ids and junk are dropped.
export function migrateIsland(raw) {
  const s = raw && typeof raw === 'object' ? raw : null;
  const out = defaultIsland();
  if (!s) return out;
  out.cleared = arr(s.cleared, (id) => ISLE[id]);
  out.cards = arr(s.cards, (id) => CARDS[id]);
  out.shards = Math.max(0, Math.floor(num(s.shards)));
  out.shardsTotal = Math.max(out.shards, Math.floor(num(s.shardsTotal)));
  out.flags = s.flags && typeof s.flags === 'object' && !Array.isArray(s.flags) ? { ...s.flags } : {};
  out.deaths = Math.max(0, Math.floor(num(s.deaths)));
  if (s.got && typeof s.got === 'object') for (const id of Object.keys(s.got)) if (ISLE[id]) out.got[id] = arr(s.got[id], (i) => Number.isInteger(i) && i >= 0 && i < 400);
  for (const u of UPGRADES) out.up[u.id] = Math.max(0, Math.min(u.cost.length, Math.floor(num(s.up?.[u.id]))));
  if (s.best && typeof s.best === 'object') for (const id of Object.keys(s.best)) if (ISLE[id] && num(s.best[id]) > 0) out.best[id] = s.best[id];
  return out;
}

export const readIsland = (profile) => migrateIsland(profile?.island);

// Normalise profile.island in place (creating it if needed) and return it; the
// first time, the island inherits whatever upgrades were bought in The Underside.
export function ensureIsland(profile) {
  let s = profile.island;
  const ok = s && s.v === ISLAND_V && Array.isArray(s.cleared) && Array.isArray(s.cards) && s.got && s.up && s.flags && s.best && Number.isFinite(s.shards);
  if (!ok) s = profile.island = migrateIsland(s);
  if (!s.flags.seeded) {
    s.flags.seeded = true;
    const up = profile.story?.up || {};
    for (const u of UPGRADES) s.up[u.id] = Math.max(s.up[u.id] || 0, Math.max(0, Math.min(u.cost.length, Math.floor(num(up[u.id])))));
  }
  return s;
}

export function levelCardsFound(st, id) {
  const inf = ISLE[id];
  return inf ? inf.cardIds.filter((c) => st.cards.includes(c)).length : 0;
}
