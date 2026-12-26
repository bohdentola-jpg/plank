// Turns "speaker!face: text" script lines into dialogue the UI can perform.
import { CREW, PEOPLE } from './species.js';
import { CIV } from '../gfx/portrait.js';
import { UNI } from '../game/teams.js';
import { shade, hash } from '../core/util.js';
import { localDna } from './worlds.js';
export function speaker(k, w) {
  const c = CREW.find(c => c.id === k); if (c) return { name: c.name, dna: c.dna, uni: UNI.story, opt: { civ: false, helmet: false, build: c.build, number: c.num }, seed: hash(k), color: c.off ? '#ff9a5c' : '#7fb8ff' };
  if (k === 'dad' || k === 'boss') { const p = PEOPLE[k]; return { name: p.name, dna: p.dna, uni: CIV(p.dna.cloth, p.dna.dark ?? '#2b2b3a'), opt: {}, seed: hash(k), color: k === 'dad' ? '#ff8a7a' : '#5ff0c8' }; }
  if (!w) return { name: k, dna: PEOPLE.dad.dna, seed: 3 }; const t = w.team; if (k === 'host') return { name: w.host.name, dna: localDna(w, 9, 1), uni: CIV(w.pal.accent, shade(w.pal.roof, -.1)), opt: { extras: w.host.extras }, seed: hash(w.host.name), color: w.pal.glow };
  if (k === 'cap') return { name: `${t.players[0].name}, team captain`, dna: t.dna, uni: t.uni, opt: { civ: false, helmet: t.dna.helmet !== false, number: 12, team: t }, seed: hash(t.name), color: t.uni.trim };
  const p = t.players.find(q => q.name.toLowerCase() === k); return { name: p?.name ?? k, dna: t.dna, uni: t.uni, opt: { civ: false }, seed: hash(k), color: t.uni.trim };
}
export const script = (lines, w) => lines.map(l => { const m = /^(\w+)(?:!(\w+))?:\s*([\s\S]*)$/.exec(l), kid = CREW.some(c => c.id === m[1]) || m[1] === 'dad'; return { who: speaker(m[1], w), key: m[1], face: m[2] ?? 'normal', text: m[3], right: kid }; });
