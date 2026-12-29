// My Squad: cards, packs, coins. Coins come only from playing. Nothing here is for sale.
import { store } from '../store.js';
import { league, clone, ovr, oovr, genPlayer } from '../league.js';

export const TIERS = [['Bronze', 0, '#b8743c', '#ffffff', 40], ['Silver', 72, '#a9bccb', '#0c2340', 80], ['Gold', 80, '#f0be3c', '#0c2340', 200], ['Elite', 87, '#ff4f38', '#ffffff', 500], ['Icon', 92, '#0c2340', '#7fbdea', 1200]];
export const tierOf = (o) => { let k = 0; TIERS.forEach((t, i) => { if (o >= t[1]) k = i; }); return k; };
/** odds: chance per card of each tier, in percent. floor: one card in the pack is at least this tier. */
export const PACKS = {
  rookie: { n: 'Rookie pack', cost: 250, count: 3, odds: [45, 40, 13, 1.7, .3], floor: 1 },
  pro: { n: 'Pro pack', cost: 700, count: 4, odds: [0, 52, 39, 7.5, 1.5], floor: 2 },
  star: { n: 'Star pack', cost: 2000, count: 5, odds: [0, 25, 52, 18, 5], floor: 3 },
};
export const KITS = [['#0c2340', '#ff4f38', '#ffffff', 'sash'], ['#ff4f38', '#0c2340', '#ffffff', 'chevron'], ['#1f7a5c', '#f2c14e', '#ffffff', 'half'], ['#5b3a8c', '#f2c14e', '#ffffff', 'waves'], ['#17181b', '#7fbdea', '#ffffff', 'sides'], ['#f2c14e', '#0c2340', '#ffffff', 'hoops'], ['#e36aa0', '#0c2340', '#ffffff', 'fade'], ['#c8202f', '#17181b', '#ffffff', 'peaks']];
export const MAXLV = 5;

let L = null, by = null; const index = () => { L = league(); by = {}; for (const t of L.teams) for (const p of t.players) by[p.i] = [p, t]; };
export const reload = () => { index(); return L; };
export const find = (i) => { if (!by) index(); return by[i] || null; };
export const pool = (tier) => { if (!by) index(); return Object.values(by).filter(([p]) => tierOf(ovr(p)) === tier).map(([p]) => p.i); };

const pick = (a) => a[(Math.random() * a.length) | 0];
const fresh = () => ({ v: 1, coins: 0, cards: {}, line: [], free: [], tour: {}, day: '', done: [], w: 0, l: 0, tut: false, name: 'My Squad', kit: 0 });
export const S = { ...fresh(), ...(store.get('squad') || {}) };
export const save = () => store.set('squad', S);
export const wipe = () => { for (const k of Object.keys(S)) delete S[k]; Object.assign(S, fresh()); save(); };

/** A card with its level applied. */
export const card = (i) => { const e = find(i); if (!e) return null; const p = clone(e[0]), lv = S.cards[i] || 0; p.a = p.a.map((v) => Math.min(99, v + lv)); return { p, t: e[1], lv, o: ovr(p), tier: tierOf(ovr(e[0])) }; };
export const owned = (role) => Object.keys(S.cards).map(card).filter((c) => c && (!role || c.p.r === role)).sort((a, b) => b.o - a.o);
export const SLOTS = ['H', 'H', 'H', 'C', 'C', 'C', 'C'];
export function autoLine() { const h = owned('H').slice(0, 3), c = owned('C').slice(0, 4); if (h.length === 3 && c.length === 4) S.line = [...h, ...c].map((x) => x.p.i); save(); }

/** First squad: seven solid starters, no stars. */
export function starter() { for (const [r, n] of [['H', 3], ['C', 4]]) { const P = [...pool(1), ...pool(2)].filter((i) => find(i)[0].r === r && ovr(find(i)[0]) >= 74 && ovr(find(i)[0]) <= 80); for (let k = 0; k < n; k++) { let i; do i = pick(P); while (S.cards[i] != null); S.cards[i] = 0; } } autoLine(); }

/** Give a card. Returns {i, isNew, lv, coins}: repeats level the card up, then turn into coins. */
export function give(i) { if (S.cards[i] == null) { S.cards[i] = 0; return { i, isNew: true, lv: 0 }; } if (S.cards[i] < MAXLV) { S.cards[i]++; return { i, lv: S.cards[i] }; } const c = TIERS[tierOf(ovr(find(i)[0]))][4]; S.coins += c; return { i, lv: MAXLV, coins: c }; }
export function openPack(k) {
  const P = PACKS[k], out = []; let top = 0; const roll = () => { let u = Math.random() * 100; for (let t = 0; t < 5; t++) if ((u -= P.odds[t]) < 0) return t; return P.floor; };
  for (let n = 0; n < P.count; n++) { let t = roll(); if (n === P.count - 1 && top < P.floor) t = Math.max(t, P.floor); top = Math.max(top, t); let i, g = 0; do i = pick(pool(t)); while (out.some((o) => o.i === i) && g++ < 20); out.push(give(i)); }
  save(); return out.sort((a, b) => ovr(find(a.i)[0]) - ovr(find(b.i)[0]));
}

/** The squad as a team the match engine can use. */
export function team() {
  if (S.line.length !== 7 || S.line.some((i) => S.cards[i] == null || !find(i))) autoLine(); const ps = S.line.map((i) => card(i).p), used = new Set(); for (const p of ps) { while (used.has(p.n)) p.n = String((+p.n + 11) % 99); used.add(p.n); }
  const ids = ps.map((p) => p.i), [a, b, c, pat] = KITS[S.kit] || KITS[0]; const sub = Array.from({ length: 3 }, (_, k) => genPlayer(62, 3, Math.random, k % 2 ? 'H' : 'C')); const nm = (S.name || 'My Squad').trim();
  return { id: 'mysquad', city: '', name: nm, ab: nm.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 3).toUpperCase() || 'SQD', div: '', colors: [a, b, c], pattern: pat, w: S.w, l: S.l, players: [...ps, ...sub], reserves: [], lines: { O: ids, D: ids } };
}
export const captain = () => S.line.map(card).filter(Boolean).sort((a, b) => oovr(b.p) - oovr(a.p))[0];
