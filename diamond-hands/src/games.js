// Pure casino math, shared by the host sim, the UI, and the fairness test.
import { B } from './blocks.js';

// ---- slots ----
export const SYM = ['coal', 'iron', 'gold', 'emerald', 'diamond', 'tnt', 'lucky'];
export const REEL = [8, 7, 5, 3, 2, 6, 1]; // stops per symbol (32 stops)
export const PAY3 = { coal: 6, iron: 10, gold: 25, emerald: 60, diamond: 150, lucky: 300, tnt: 12 };
export const JACKPOT_CUT = 0.02;
const REEL_SUM = REEL.reduce((a, b) => a + b);
export function spinReel(r) {
  let n = r * REEL_SUM;
  for (let i = 0; i < REEL.length; i++) if ((n -= REEL[i]) < 0) return i;
  return 0;
}
// lucky is wild (except for TNT). Any two ores matching on the first two reels returns the stake or better.
export function slotPay(a, b, c) {
  const L = 6, T = 5;
  if (a === L && b === L && c === L) return { mult: PAY3.lucky, line: 'lucky' };
  const s = [a, b, c].filter((q) => q !== L);
  if (s.every((q) => q === s[0]) && (s[0] !== T || s.length === 3)) return { mult: PAY3[SYM[s[0]]], line: SYM[s[0]], jackpot: s[0] === 4 && s.length === 3 };
  const pair = (a === b || a === L || b === L) && a !== T && b !== T;
  return pair ? { mult: 1, line: 'pair' } : { mult: 0, line: null };
}

// ---- roulette ----
export const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
export const SPOTS = {
  red: [2, (n) => RED.has(n)], black: [2, (n) => n > 0 && !RED.has(n)],
  odd: [2, (n) => n % 2 === 1], even: [2, (n) => n > 0 && n % 2 === 0],
  low: [2, (n) => n >= 1 && n <= 18], high: [2, (n) => n >= 19],
  d1: [3, (n) => n >= 1 && n <= 12], d2: [3, (n) => n >= 13 && n <= 24], d3: [3, (n) => n >= 25],
};
export function roulettePay(spot, n) {
  if (/^n\d+$/.test(spot)) return +spot.slice(1) === n ? 36 : 0;
  const s = SPOTS[spot];
  return s && s[1](n) ? s[0] : 0;
}
export const validSpot = (s) => typeof s === 'string' && (Object.hasOwn(SPOTS, s) || (/^n\d{1,2}$/.test(s) && +s.slice(1) <= 36));

// ---- crash ---- P(point >= m) = 0.96 / m
export const CRASH_RATE = 0.12;
export const crashMult = (t) => Math.floor(Math.exp(CRASH_RATE * Math.max(0, t)) * 100) / 100;
export const crashTime = (m) => Math.log(m) / CRASH_RATE;
export const crashPoint = (r) => Math.min(500, Math.max(1, Math.floor(96 / (1 - r)) / 100));

// ---- mines ---- 25 tiles
export function minesMult(bombs, opened) {
  let m = 0.97;
  for (let i = 0; i < opened; i++) m *= (25 - i) / (25 - bombs - i);
  return Math.floor(m * 100) / 100;
}

// ---- blackjack ---- cards 0..51; rank = c % 13 (0 = ace)
export const cardVal = (c) => Math.min(10, (c % 13) + 1);
export function handTotal(cards) {
  let t = 0, aces = 0;
  for (const c of cards) { if (c == null) continue; const v = cardVal(c); t += v; if (v === 1) aces++; }
  const soft = aces > 0 && t + 10 <= 21;
  return { t: soft ? t + 10 : t, soft };
}
export const isBJ = (cards) => cards.length === 2 && handTotal(cards).t === 21;

// ---- pig races ----
export const PIGS = [
  { name: 'Hamlet', p: 0.34, color: '#d8432f' },
  { name: 'Sir Loin', p: 0.25, color: '#2f7fd8' },
  { name: 'Truffles', p: 0.19, color: '#e8b62c' },
  { name: 'Porkchop', p: 0.14, color: '#3fa84f' },
  { name: 'Old Kevin', p: 0.08, color: '#a45bd0' },
].map((p) => ({ ...p, odds: Math.floor(0.95 / p.p * 10) / 10 }));
export const RACE_LEN = 13;
// distance 0..1 for pig i at time t; the winner is decided up front, the rest is theatre
export function pigAt(race, i, t) {
  const h = (k) => { const s = Math.sin((race.seed + i * 31.7 + k * 7.13) * 12.9898) * 43758.5453; return s - Math.floor(s); };
  const finish = i === race.winner ? RACE_LEN - 1.6 : RACE_LEN - 1.35 + h(1) * 1.3;
  const u = Math.max(0, t / finish);
  if (u >= 1) return 1 + (t - finish) * 0.03;
  const wob = Math.sin(u * Math.PI) * (h(2) - 0.5) * 0.3 + Math.sin(u * Math.PI * 3) * (h(3) - 0.5) * 0.12 + Math.sin(u * Math.PI * 2) * (h(4) - 0.5) * 0.16;
  return Math.max(0, u + wob * (1 - u * u));
}

// ---- the forge ----
export const MAX_PICK = 10;
export const forgeCost = (lvl) => [60, 110, 200, 380, 700, 1300, 2400, 4500, 8000, 15000][lvl];
export const forgeOdds = (lvl) => [0.95, 0.88, 0.8, 0.7, 0.6, 0.5, 0.42, 0.34, 0.27, 0.2][lvl];
export const pickSpeed = (lvl) => 1 + lvl * 0.45;
export const pickFortune = (lvl) => lvl * 0.1;
export const PICK_NAMES = ['Rusty', 'Iron', 'Steel', 'Brass', 'Silver', 'Gilded', 'Emerald', 'Ruby', 'Diamond', 'Void', 'Midas'];

// ---- shop ----
export const SHOP = [
  { id: 'tnt', name: 'TNT x3', price: 90, block: B.TNT, n: 3, desc: 'Place it, then hit it. Collects every ore it hits.' },
  { id: 'torch', name: 'Torches x10', price: 15, block: B.TORCH, n: 10, desc: 'Caves are dark. This is the fix.' },
  { id: 'planks', name: 'Planks x24', price: 20, block: B.PLANKS, n: 24, desc: 'Bridges, towers, a tasteful shed.' },
  { id: 'medkit', name: 'Bandages', price: 40, desc: 'Full health, right now.' },
  { id: 'lamp', name: 'Head lamp', price: 250, once: true, desc: 'Light wherever you look, for the whole run.' },
  { id: 'boots', name: 'Spring boots', price: 600, once: true, desc: 'Jump two blocks high. No fall damage.' },
  { id: 'charm', name: "Rabbit's foot", price: 1500, once: true, desc: 'Lucky blocks never hurt you again.' },
  { id: 'glass', name: 'Glass x16', price: 30, block: B.GLASS, n: 16, desc: 'For a room with a view.' },
  { id: 'npink', name: 'Pink neon x8', price: 80, block: B.NEONPINK, n: 8, desc: 'Never runs out of power.' },
  { id: 'ncyan', name: 'Cyan neon x8', price: 80, block: B.NEONCYAN, n: 8, desc: 'Matches nothing you own.' },
  { id: 'gold', name: 'Gold brick', price: 1000, block: B.GOLDBLOCK, n: 1, desc: 'Does nothing. Everyone will see it.' },
];

export const DAYS = 7;
export const DAY_LEN = 330, NIGHT_AT = 0.62;
const QUOTA = [350, 900, 2200, 5000, 11000, 24000, 50000];
export const quotaFor = (day, players) => Math.round(((QUOTA[day - 1] ?? 50000 * 1.8 ** (day - DAYS)) * (0.25 + 0.75 * Math.max(1, players))) / 10) * 10;
