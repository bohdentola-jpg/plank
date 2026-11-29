// The collection: achievements, what unlocks every weapon and gear piece, and
// progress tracking from real events (battle results, mode events, story
// progress, the Tongue Snack). Saved in the profile:
//   profile.prog  counters (per-class wins / splats, per-mode wins, bests...)
//   profile.ach   ids of achievements already announced
//   profile.rewards  story rewards granted (see rewards.js)
import { WEAPONS, WEAPON_IDS, CLASSES } from './weapons.js';
import { HATS, CLOTHES, SHOES, GEAR_SLOTS } from './gear.js';

const SWATCH_TOTAL = 39; // Lost Swatches across the three sectors (story/info.js)
const UPGRADE_TIERS = 18; // six story upgrades x three tiers

const st = (p) => p.stats || {};
const pr = (p) => p.prog || {};
const story = (p) => (p.story && typeof p.story === 'object' ? p.story : {});
const cleared = (p, id) => (Array.isArray(story(p).cleared) && story(p).cleared.includes(id) ? 1 : 0);
const furnitureCount = (p) => Object.values(p.house?.owned || {}).reduce((a, b) => a + (+b || 0), 0); // placed + in storage

// goal + a progress getter; done when progress >= goal
export const ACHIEVEMENTS = [
  // battles
  { id: 'first_win', cat: 'Battle', name: 'First Splash of Victory', desc: 'Win a match.', goal: 1, get: (p) => st(p).wins || 0 },
  { id: 'wins_10', cat: 'Battle', name: 'On a Roll', desc: 'Win 10 matches.', goal: 10, get: (p) => st(p).wins || 0 },
  { id: 'wins_25', cat: 'Battle', name: 'Turf Veteran', desc: 'Win 25 matches.', goal: 25, get: (p) => st(p).wins || 0 },
  { id: 'wins_100', cat: 'Battle', name: 'Living Legend', desc: 'Win 100 matches.', goal: 100, get: (p) => st(p).wins || 0 },
  { id: 'matches_50', cat: 'Battle', name: 'Regular', desc: 'Play 50 matches.', goal: 50, get: (p) => st(p).matches || 0 },
  { id: 'splats_100', cat: 'Battle', name: 'Splash Artist', desc: 'Splat 100 opponents.', goal: 100, get: (p) => st(p).kills || 0 },
  { id: 'splats_500', cat: 'Battle', name: 'Ink Storm', desc: 'Splat 500 opponents.', goal: 500, get: (p) => st(p).kills || 0 },
  { id: 'turf_20k', cat: 'Battle', name: 'House Painter', desc: 'Paint 20,000p of turf in total.', goal: 20000, get: (p) => Math.round(st(p).turf || 0) },
  { id: 'turf_100k', cat: 'Battle', name: 'City Painter', desc: 'Paint 100,000p of turf in total.', goal: 100000, get: (p) => Math.round(st(p).turf || 0) },
  { id: 'big_turf', cat: 'Battle', name: 'Coverage King', desc: 'Paint 600p in a single match.', goal: 600, get: (p) => pr(p).bestTurf || 0 },
  { id: 'flawless', cat: 'Battle', name: 'Untouchable', desc: 'Win a match with 3+ splats without being splatted once.', goal: 1, get: (p) => pr(p).flawless || 0 },
  { id: 'specials_100', cat: 'Battle', name: 'Special Delivery', desc: 'Use 100 specials in matches.', goal: 100, get: (p) => st(p).specials || 0 },
  { id: 'hard_win', cat: 'Battle', name: 'Bot Buster', desc: 'Win a CPU match against hard opponents.', goal: 1, get: (p) => pr(p).hardWins || 0 },
  { id: 'online_win', cat: 'Battle', name: 'Connected', desc: 'Win an online match.', goal: 1, get: (p) => pr(p).onlineWins || 0 },
  // weapons
  { id: 'classes_all', cat: 'Weapons', name: 'Jack of All Inks', desc: `Win a match with every weapon class (${CLASSES.length}).`, goal: CLASSES.length, get: (p) => CLASSES.filter((c) => (pr(p).classWins?.[c.type] || 0) > 0).length },
  { id: 'new_classes', cat: 'Weapons', name: 'Try Something New', desc: 'Win a match with a Hose, a Ringer and a Mallet.', goal: 3, get: (p) => ['hose', 'ringer', 'mallet'].filter((t) => (pr(p).classWins?.[t] || 0) > 0).length },
  { id: 'dualies_wins', cat: 'Weapons', name: 'Double Trouble', desc: 'Win 10 matches with Dualies.', goal: 10, get: (p) => pr(p).classWins?.dualies || 0 },
  { id: 'charger_splats', cat: 'Weapons', name: 'Eagle Eye', desc: 'Splat 50 opponents with Chargers.', goal: 50, get: (p) => pr(p).classSplats?.charger || 0 },
  { id: 'roller_splats', cat: 'Weapons', name: 'Steamrolled', desc: 'Splat 50 opponents with Rollers.', goal: 50, get: (p) => pr(p).classSplats?.roller || 0 },
  { id: 'armory_25', cat: 'Weapons', name: 'Arms Dealer', desc: 'Own 25 weapons.', goal: 25, get: (p) => (p.owned || []).filter((id) => WEAPONS[id]).length },
  // modes
  { id: 'all_modes', cat: 'Modes', name: 'Triple Threat', desc: 'Win a match in Turf Rush, Zone Clash and Hue Hoops.', goal: 3, get: (p) => ['turf', 'zones', 'hoops'].filter((m) => (pr(p).modeWins?.[m] || 0) > 0).length },
  { id: 'zones_ko', cat: 'Modes', name: 'Knockout Artist', desc: 'Win a Zone Clash by knockout.', goal: 1, get: (p) => pr(p).ko || 0 },
  { id: 'hoops_dunks3', cat: 'Modes', name: 'Dunk Contest', desc: 'Score 3 dunks yourself in one Hue Hoops match.', goal: 3, get: (p) => pr(p).dunksBest || 0 },
  { id: 'hoops_10', cat: 'Modes', name: 'Hot Hand', desc: 'Score 10 points yourself in one Hue Hoops match.', goal: 10, get: (p) => pr(p).hoopsPtsBest || 0 },
  // story
  { id: 'story_s1', cat: 'Story', name: 'Paint Works Cleared', desc: 'Beat the Gray Engine in the Underside.', goal: 1, get: (p) => cleared(p, 'l5') },
  { id: 'story_s2', cat: 'Story', name: 'Reservoir Rinsed', desc: 'Beat the Grimewyrm in the Underside.', goal: 1, get: (p) => cleared(p, 'l10') },
  { id: 'story_s3', cat: 'Story', name: 'The Underside Restored', desc: 'Beat Baron Grisaille.', goal: 1, get: (p) => cleared(p, 'l15') },
  { id: 'swatches_all', cat: 'Story', name: 'Swatch Book Complete', desc: `Find all ${SWATCH_TOTAL} Lost Swatches.`, goal: SWATCH_TOTAL, get: (p) => (Array.isArray(story(p).swatches) ? story(p).swatches.length : 0) },
  { id: 'upgrades_max', cat: 'Story', name: 'Fully Upgraded', desc: 'Buy every tier of every upgrade at Dabble\'s Swap Shop.', goal: UPGRADE_TIERS, get: (p) => Object.values(story(p).up || {}).reduce((a, b) => a + (+b || 0), 0) },
  { id: 'island_clear', cat: 'Story', name: 'Beyond the Tide', desc: 'Bring the light back to the forgotten island.', secret: 'A story for another tide…', goal: 1, get: (p) => (p.rewards?.island ? 1 : 0) },
  // everything else
  { id: 'snack_hi', cat: 'Misc', name: 'Snack Master', desc: 'Score 150 in Tongue Snack.', goal: 150, get: (p) => p.snackBest || 0 },
  { id: 'level_10', cat: 'Misc', name: 'Rising Star', desc: 'Reach level 10.', goal: 10, get: (p) => p.level || 1 },
  { id: 'level_25', cat: 'Misc', name: 'Seasoned', desc: 'Reach level 25.', goal: 25, get: (p) => p.level || 1 },
  { id: 'level_40', cat: 'Misc', name: 'Chroma Elite', desc: 'Reach level 40.', goal: 40, get: (p) => p.level || 1 },
  { id: 'closet_50', cat: 'Misc', name: 'Fashionista', desc: 'Own 50 pieces of gear.', goal: 50, get: (p) => gearOwnedCount(p) },
  { id: 'nest_25', cat: 'Misc', name: 'Homemaker', desc: 'Own 25 pieces of furniture.', goal: 25, get: (p) => furnitureCount(p) },
];
export const ACH = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

export function achProgress(p, id) { const a = ACH[id]; return a ? Math.min(a.goal, a.get(p)) : 0; }
export function achDone(p, id) { const a = ACH[id]; return !!a && a.get(p) >= a.goal; }

// ------------------------------------------------------------------ unlocks
const fmt = (n) => Math.round(n).toLocaleString('en-US');
export const STORY_HINT = { underside: 'Story reward · Beat the Underside', island: 'Story reward · ???' };

// every unmet requirement (the first one names the kind of lock)
function lockInfo(p, item) {
  if (item.story) return { kind: 'story', text: STORY_HINT[item.story] || 'Story reward' };
  const out = [];
  let kind = null;
  if (item.level && (p.level || 1) < item.level) { kind = 'level'; out.push(`Reach level ${item.level}`); }
  if (item.ach && !achDone(p, item.ach)) {
    const a = ACH[item.ach];
    kind ||= 'ach';
    out.push(`Achievement: ${a.name} — ${a.desc} (${fmt(achProgress(p, a.id))}/${fmt(a.goal)})`);
  }
  return kind ? { kind, text: out.join(' · '), ach: item.ach || null } : null;
}

// { owned, locked: {kind,text}|null, price, hint }
export function weaponStatus(p, id) {
  const w = WEAPONS[id];
  const owned = (p.owned || []).includes(id);
  const lock = owned ? null : lockInfo(p, w);
  const parts = [];
  if (w.story) parts.push(STORY_HINT[w.story]);
  else {
    parts.push(w.price ? `◉ ${fmt(w.price)}` : 'Free');
    if (w.level > 1) parts.push(`LV ${w.level}`);
    if (w.ach) parts.push(`🏆 ${ACH[w.ach].name}`);
  }
  return { owned, locked: lock, price: w.price || 0, hint: parts.join(' · '), story: w.story || null };
}

export function gearStatus(p, g) {
  const owned = (p.gear || []).includes(g.id);
  const lock = owned ? null : lockInfo(p, g);
  const parts = [];
  if (g.story) parts.push(STORY_HINT[g.story]);
  else { parts.push(g.price ? `◉ ${fmt(g.price)}` : 'Free'); if (g.ach) parts.push(`🏆 ${ACH[g.ach].name}`); }
  return { owned, locked: lock, price: g.price || 0, hint: parts.join(' · '), story: g.story || null };
}

export const ALL_GEAR = [...HATS, ...CLOTHES, ...SHOES].filter((g) => g.id !== 'none');
export function gearOwnedCount(p) { const set = new Set(p.gear || []); return ALL_GEAR.filter((g) => set.has(g.id)).length; }

// headline numbers for the collection screen
export function collectionStats(p) {
  const wOwned = WEAPON_IDS.filter((id) => (p.owned || []).includes(id)).length;
  const gOwned = gearOwnedCount(p);
  const aDone = ACHIEVEMENTS.filter((a) => achDone(p, a.id)).length;
  const total = WEAPON_IDS.length + ALL_GEAR.length + ACHIEVEMENTS.length;
  return {
    weapons: [wOwned, WEAPON_IDS.length], gear: [gOwned, ALL_GEAR.length], ach: [aDone, ACHIEVEMENTS.length],
    pct: Math.floor(((wOwned + gOwned + aDone) / total) * 1000) / 10,
  };
}

// ------------------------------------------------------------------ profile
export function defaultProg() {
  return { classWins: {}, classSplats: {}, modeWins: {}, ko: 0, dunksBest: 0, hoopsPtsBest: 0, hardWins: 0, onlineWins: 0, flawless: 0, bestTurf: 0 };
}

// called by loadProfile: fill in new fields, keep everything an old save owns
export function migrateCollection(p) {
  const d = defaultProg();
  const g = p.prog && typeof p.prog === 'object' ? p.prog : {};
  p.prog = { ...d, ...g, classWins: { ...(g.classWins || {}) }, classSplats: { ...(g.classSplats || {}) }, modeWins: { ...(g.modeWins || {}) } };
  p.rewards = p.rewards && typeof p.rewards === 'object' ? p.rewards : {};
  // achievements an old save already earned are marked silently (no toast storm on first load)
  if (!Array.isArray(p.ach)) p.ach = ACHIEVEMENTS.filter((a) => achDone(p, a.id)).map((a) => a.id);
  p.ach = p.ach.filter((id) => ACH[id]);
  // the house gear wall remembers which variant each class display shows
  p.armory = p.armory && typeof p.armory === 'object' ? p.armory : {};
  for (const [k, v] of Object.entries(p.armory)) if (!WEAPONS[v] || WEAPONS[v].type !== k) delete p.armory[k];
  return p;
}

// a finished match -> counters. info: { won, mode, wtype, kills, deaths, turf, specials, dunks, hoopPts, online, skill, ko }
export function recordBattle(p, info) {
  const g = p.prog || (p.prog = defaultProg());
  const s = p.stats || (p.stats = {});
  s.specials = (s.specials || 0) + (info.specials || 0);
  s.deaths = (s.deaths || 0) + (info.deaths || 0);
  if (info.wtype) g.classSplats[info.wtype] = (g.classSplats[info.wtype] || 0) + (info.kills || 0);
  g.bestTurf = Math.max(g.bestTurf || 0, Math.round(info.turf || 0));
  if (info.mode === 'hoops') { g.dunksBest = Math.max(g.dunksBest || 0, info.dunks || 0); g.hoopsPtsBest = Math.max(g.hoopsPtsBest || 0, info.hoopPts || 0); }
  if (info.won) {
    if (info.wtype) g.classWins[info.wtype] = (g.classWins[info.wtype] || 0) + 1;
    const m = info.mode || 'turf';
    g.modeWins[m] = (g.modeWins[m] || 0) + 1;
    if (info.ko && m === 'zones') g.ko = (g.ko || 0) + 1;
    if (info.online) g.onlineWins = (g.onlineWins || 0) + 1;
    else if (info.skill === 'hard') g.hardWins = (g.hardWins || 0) + 1;
    if ((info.deaths || 0) === 0 && (info.kills || 0) >= 3) g.flawless = (g.flawless || 0) + 1;
  }
}

// achievements done but not yet announced (marks them announced)
export function newAchievements(p) {
  if (!Array.isArray(p.ach)) p.ach = [];
  const fresh = ACHIEVEMENTS.filter((a) => !p.ach.includes(a.id) && achDone(p, a.id));
  for (const a of fresh) p.ach.push(a.id);
  return fresh;
}

export { GEAR_SLOTS };
