// Appearance is generated from the player id (we have no likeness data), and can be edited in-game.
import { HAIRS, HAIRCOLS, SKINS } from './athlete.js';
const h = (s, k) => { let x = 2166136261 ^ k; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619); x ^= x >>> 13; x = Math.imul(x, 1540483477); return ((x ^ (x >>> 15)) >>> 0) / 4294967296; };
const pick = (a, u) => a[Math.min(a.length - 1, (u * a.length) | 0)];
const SHOES = ['#ffffff', '#e9ecee', '#1b1d20', '#e5e83a', '#ff5a36', '#3aa7e8', '#c9ced2'];
export const EYES = ['brown', 'blue', 'green'];
const COVER = 'tbrooks1';
export function lookOf(p) {
  if (p.look) return p.look; const i = p.i; if (i === COVER) return { v: 0, skin: 'c2', hair: 'hShort2', hcol: 'brown', eye: 'brown', shoe: '#ffffff', ht: 1.85 }; const s = pick(['c1', 'c1', 'c2', 'c2', 'c3', 'c3', 'n1', 'n2', 'a1', 'a2'], h(i, 1));
  const v = s[0] === 'a' ? pick([6, 7, 4], h(i, 2)) : s[0] === 'n' ? pick([8, 9, 5], h(i, 2)) : pick([0, 1, 2, 3, 4, 5], h(i, 2));
  const dark = s[0] !== 'c'; const hair = s[0] === 'n' ? pick(['hAfro', 'hShort4', 'hShort4', 'bald'], h(i, 3)) : pick(['hShort1', 'hShort2', 'hShort2', 'hShort1', 'hAfro', 'hShort4', 'hShort4', 'hShort1', 'hPony', 'hShort2', 'bald'], h(i, 3));
  return { v, skin: s, hair, hcol: dark ? pick(['black', 'black', 'dkbrown'], h(i, 4)) : pick(['brown', 'dkbrown', 'dkbrown', 'brown', 'blond', 'red', 'black'], h(i, 4)), eye: dark ? 'brown' : pick(EYES, h(i, 5)), shoe: pick(SHOES, h(i, 6)), ht: Math.round((1.74 + (h(i, 7) + h(i, 8)) * .11 + ((p.a?.[2] || 80) - 80) * .0012) * 100) / 100 };
}
export const leftyOf = (p) => (p.left != null ? p.left : h(p.i, 9) < .11);
export const htFt = (m) => { const t = Math.round(m / .0254); return `${(t / 12) | 0}'${t % 12}"`; };
export { HAIRS, HAIRCOLS, SKINS, SHOES };
