import { W1 } from './worlds1.js';
import { W2 } from './worlds2.js';
import { planetPlays } from './plays.js';
import { SPECIES, CREW, FREE_AGENTS } from './species.js';
import { Rng, clamp } from '../core/util.js';

export const WORLDS = [...W1, ...W2];
const ROLES = ['QB', 'C', 'X', 'Z', 'H', 'DL', 'LB', 'CB1', 'CB2', 'S'];
const BUILDS = ['std', 'big', 'slim', 'tall', 'std', 'big', 'stout', 'slim', 'small', 'std'];
export const NUMS = [12, 66, 81, 88, 32, 99, 55, 21, 27, 40];
// role shaping on top of the team's level
const SHAPE = [[-4, -4, -6, 10, 2, -14], [-16, 14, -6, -10, -12, 0], [9, -9, 7, -12, 5, -12], [3, -2, 11, -12, -2, -10], [6, 3, -3, -12, 8, -12], [-10, 14, -10, -14, -8, 8], [0, 7, -5, -14, -3, 10], [8, -8, 2, -14, 5, 7], [7, -6, 3, -14, 4, 7], [4, -2, 2, -10, 2, 9]];
export const PIDS = ['cannon', 'anchor', 'track', 'sticky', 'pinball', 'rage', 'hitter', 'shadow', 'magnet', null];

WORLDS.forEach((w, i) => {
  w.i = i; w.level = i === 0 ? 40 : Math.round(41 + i * 1.95); w.playList = planetPlays(w.id, w.plays); w.tier = 1 + Math.floor(i / 5.4);
  const rng = new Rng(w.id), nm = w.team.names.split(','), T = w.team; T.id = w.id; T.world = w;
  T.dna = { ...SPECIES[w.species] };
  T.players = ROLES.map((role, k) => { const s = SHAPE[k], L = w.level, v = j => clamp(Math.round(L + s[j] + rng.range(-4, 4)), 15, 99); return { id: w.id + k, name: nm[k], num: NUMS[k], role, off: k < 5, build: BUILDS[k], perkId: i > 3 && rng.chance(.25 + i * .02) ? PIDS[k] : null, dna: T.dna, st: { spd: v(0), str: v(1), hnd: v(2), arm: v(3), mov: v(4), def: v(5) } }; });
  // On Maple Street the other team is literally the rest of the friend group.
  if (w.species === 'human') T.players.forEach((p, k) => { const c = CREW[k]; p.name = c.name; p.dna = c.dna; p.build = c.build ?? p.build; p.num = c.num ?? p.num; });
  T.plays = w.playList;
  const P = (s, k) => { const [name, keeper, ex, line] = s.split('|'); return { kind: k, name, keeper, extras: JSON.parse(ex), line }; };
  w.shopList = ['gear', 'food', 'plays', 'style'].map(k => P(w.shops[k], k));
});
export const worldById = id => WORLDS.find(w => w.id === id);

// ---------- shop goods ----------
const GEAR_ST = [['def', 'str'], ['hnd', 'arm'], ['spd', 'mov'], ['str', 'def']], SLOT = ['head', 'hands', 'feet', 'body'];
const FOOD_FX = [['spd', 'mov'], ['hnd', 'arm'], ['str', 'def']];
export function goods(w, kind) {
  const base = 260 + w.i * 62;
  if (kind === 'gear') return w.gear.split('|').map((n, k) => { const a = 3 + Math.round(w.i * .42), b = 1 + Math.round(w.i * .2); return { id: `${w.id}.g${k}`, kind, name: n, slot: SLOT[k], st: { [GEAR_ST[k][0]]: a, [GEAR_ST[k][1]]: b }, price: Math.round(base * [1.1, 1, 1.25, .95][k] / 10) * 10, world: w.id, col: [w.team.uni.trim, w.team.uni.glove, w.team.uni.shoe, w.team.uni.accent][k] }; });
  if (kind === 'food') return w.food.split('|').map((n, k) => ({ id: `${w.id}.f${k}`, kind, name: n, fx: { [FOOD_FX[k][0]]: 5 + w.tier, [FOOD_FX[k][1]]: 3 + w.tier }, price: Math.round((90 + w.i * 14) * [1, 1.1, 1.2][k] / 10) * 10, world: w.id, desc: 'Whole crew, next game only' }));
  if (kind === 'plays') return w.playList.map((p, k) => ({ id: p.id, kind: 'play', name: p.name, play: p, price: Math.round((180 + w.i * 34) * (k === 4 ? 1.7 : 1) / 10) * 10, world: w.id }));
  const [kit, dance, ball] = w.style.split('|');
  return [{ id: `${w.id}.kit`, kind: 'kit', name: kit, price: Math.round(base * 1.6 / 10) * 10, world: w.id, uni: w.team.uni }, { id: `${w.id}.dance`, kind: 'dance', name: dance, anim: w.dance, price: Math.round(base * .9 / 10) * 10, world: w.id }, { id: `${w.id}.ball`, kind: 'ball', name: ball, price: Math.round(base * .8 / 10) * 10, world: w.id, cols: [w.team.uni.jersey, w.team.uni.trim, w.pal.glow] }, { id: `${w.id}.trail`, kind: 'trail', name: `${w.name} Trail`, price: Math.round(base * 1.1 / 10) * 10, world: w.id, col: w.pal.glow }];
}
export const itemById = id => { const [wid, k] = id.split('.'), w = worldById(wid); if (!w) return null; for (const kind of ['gear', 'food', 'plays', 'style']) { const g = goods(w, kind).find(x => x.id === id); if (g) return g; } return null; };
export const POWERS = {
  haste: ['Turbo Boost', 'Your ball carrier (or defense) gets a burst of speed.'], quake: ['Ground Pound', 'Knocks over every opponent near the ball.'], magnet: ['Magnet Hands', 'Passes stick to your receivers. On defense, picks stick to yours.'], freeze: ['Brain Freeze', 'The other team moves in slow motion.'], fog: ['Spore Fog', 'Defenders react late and stumble around.'], warp: ['Warp Step', 'Blink forward. On defense, blink to the ball.'], swarm: ['Swarm', 'Trips the three closest opponents.'], clone: ['Mirage', 'Decoys fool half the defense.'], ghost: ['Ghost Mode', 'Tackles pass right through you.'], giant: ['Growth Spurt', 'Get huge. Good luck tackling that.'], slick: ['Banana Field', 'The field turns to ice for the other team only.'], swap: ['Switcheroo', 'Trade places with your most downfield teammate.'],
};

// Earth's locals are people, so everyone gets their own face; elsewhere the whole town shares a species.
export const localDna = (w, i, adult) => w.species === 'human' ? (adult ? FREE_AGENTS[(i * 3 + 1) % 10].dna : (i % 3 ? CREW[(i * 3 + 5) % 10] : FREE_AGENTS[i % 10]).dna) : w.team.dna;
