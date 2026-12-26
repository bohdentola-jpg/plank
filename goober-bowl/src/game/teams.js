// Turns save data into the squad that takes the field, and handles XP, coins and levels.
import { S, roster, xpFor } from '../core/save.js';
import { itemById, WORLDS } from '../data/worlds.js';
import { planetPlays } from '../data/plays.js';
export const STATS = ['spd', 'str', 'hnd', 'arm', 'mov', 'def'];
export const STAT_NAME = { spd: 'Speed', str: 'Power', hnd: 'Hands', arm: 'Arm', mov: 'Moves', def: 'Defense' };
export const UNI = {
  story: { jersey: '#ff6b2d', pants: '#fff1d6', sock: '#ff6b2d', shoe: '#2b2a6b', glove: '#2b2a6b', helmet: '#ff6b2d', mask: '#fff1d6', trim: '#fff1d6', accent: '#2b2a6b', number: '#ffffff', style: 'classic', hstripe: 'double' },
  free: { jersey: '#1f9e8f', pants: '#f5f2ff', sock: '#1f9e8f', shoe: '#2a1f5c', glove: '#ffcf3d', helmet: '#1f9e8f', mask: '#ffcf3d', trim: '#ffcf3d', accent: '#2a1f5c', number: '#ffffff', style: 'yoke', hstripe: 'single' },
};
export const statsOf = (mode, p) => {
  const c = S[mode].crew[p.id] ?? { lv: 1, add: {}, gear: {} }, o = {}; for (const k of STATS) o[k] = Math.round(p.st[k] + (c.lv - 1) * .7 + (c.add[k] ?? 0));
  for (const id of Object.values(c.gear)) { const it = id && itemById(id); if (it) for (const k in it.st) o[k] += it.st[k]; } for (const k in o) o[k] = Math.min(120, o[k]); return o;
};
export const ovr = (mode, p) => { const s = statsOf(mode, p), w = { QB: { arm: 4, mov: 1, spd: 1 }, C: { str: 4, def: 1 }, X: { spd: 3, hnd: 3, mov: 1 }, Z: { hnd: 3, spd: 2, str: 1 }, H: { spd: 2, mov: 3, str: 2 }, DL: { str: 3, def: 3 }, LB: { def: 3, str: 2, spd: 1 }, CB1: { spd: 3, def: 3 }, CB2: { spd: 2, def: 2, hnd: 2 }, S: { def: 3, spd: 2, hnd: 1 } }[p.role]; let a = 0, b = 0; for (const k in w) { a += s[k] * w[k]; b += w[k]; } return Math.min(99, Math.round(a / b)); };
export const teamOvr = mode => Math.round(roster(mode).reduce((a, p) => a + ovr(mode, p), 0) / 10);
export const ownedPlays = mode => S[mode].plays.map(id => itemById(id)?.play).filter(Boolean);
export const myUni = mode => { const k = S[mode].equip.kit && itemById(S[mode].equip.kit); return k ? k.uni : UNI[mode]; };
export function myTeam(mode) {
  const P = S[mode], food = P.food && itemById(P.food); const nm = P.team.name;
  return { id: mode, name: mode === 'story' ? 'Maple Street Mudcats' : nm, short: nm.toUpperCase().slice(0, 12), icon: mode === 'story' ? 'paw' : 'star', uni: myUni(mode), power: P.power, plays: ownedPlays(mode), perk: { st: {} }, charge: 1.25, dance: (P.equip.dance && itemById(P.equip.dance)?.anim) || 'd_spike', ball: P.equip.ball && itemById(P.equip.ball), trail: P.equip.trail && itemById(P.equip.trail)?.col, players: roster(mode).map(p => ({ ...p, st: statsOf(mode, p), bonus: food?.fx ?? {} })) };
}
export const rewards = (w, win, margin) => ({ coins: Math.round((win ? 240 + w.i * 72 + Math.min(60, Math.max(0, margin) * 3) : 90 + w.i * 24) / 10) * 10, xp: Math.round(win ? 95 + w.i * 38 : 45 + w.i * 18) });
export const questRewards = w => ({ coins: Math.round((130 + w.i * 36) / 10) * 10, xp: 45 + w.i * 17 });
export function giveXP(mode, base, stars = {}) { // returns level-up report per player
  return roster(mode).map(p => { const c = S[mode].crew[p.id], from = { lv: c.lv, u: c.xp / xpFor(c.lv) }; let g = Math.round(base * (1 + (stars[p.id] ?? 0))); c.xp += g; let ups = 0; while (c.lv < 60 && c.xp >= xpFor(c.lv)) { c.xp -= xpFor(c.lv); c.lv++; c.pts += 2; ups++; } return { p, gain: g, ups, from, lv: c.lv, u: c.xp / xpFor(c.lv) }; });
}
// spend skill points where a player's position needs them
export function autoSpend(mode, p) { const c = S[mode].crew[p.id], w = { QB: ['arm', 'arm', 'mov', 'spd'], C: ['str', 'str', 'str', 'spd'], X: ['spd', 'hnd', 'mov'], Z: ['hnd', 'spd', 'str'], H: ['mov', 'spd', 'str', 'hnd'], DL: ['str', 'def', 'spd'], LB: ['def', 'str', 'spd'], CB1: ['spd', 'def', 'mov'], CB2: ['def', 'spd', 'hnd'], S: ['def', 'spd', 'hnd'] }[p.role]; while (c.pts > 0) { const n = Object.values(c.add).reduce((a, b) => a + b, 0); const k = w[n % w.length]; c.add[k] = (c.add[k] ?? 0) + 1; c.pts--; } }
