// The playbook. Routes use a tiny turtle language, in yards, relative to where a player lines up:
//   u up  d back  i inside  o outside  l left  r right  (letters add up: "ui8" = 8 up & 8 in)
//   s settle and face the QB    w.5 wait    b block    b.6 block then release    k go hit somebody (downfield block)
// X = left receiver, Z = right receiver, H = back, C = center (eligible when not blocking).
export const FORMS = {
  spread: { Q: [0, -5], H: [2.4, -5], X: [-.72, -.6], Z: [.72, -.6] },
  single: { Q: [0, -1.7], H: [0, -6.5], X: [-.7, -.6], Z: [.7, -.6] },
  trips: { Q: [0, -5], H: [.26, -1.6], X: [.72, -.6], Z: [.48, -1.5] },
  empty: { Q: [0, -5], H: [-.36, -1.4], X: [-.76, -.6], Z: [.68, -.6] },
  bunch: { Q: [0, -5], H: [-.62, -2.1], X: [-.52, -.6], Z: [-.42, -2.1] },
  stack: { Q: [0, -5], H: [-.62, -2.7], X: [-.62, -.6], Z: [.66, -.6] },
  wing: { Q: [0, -1.7], H: [.2, -1.9], X: [-.68, -.6], Z: [.7, -.6] },
  pistol: { Q: [0, -4], H: [0, -7.2], X: [-.7, -.6], Z: [.7, -.6] },
  twins: { Q: [0, -5], H: [2.2, -5], X: [-.74, -.6], Z: [-.42, -1.4] },
  split: { Q: [0, -5], H: [-2.4, -5], X: [-.7, -.6], Z: [.7, -.6] },
  diamond: { Q: [0, -5], H: [0, -8.4], X: [-3.2, -5.2], Z: [3.2, -5.2] },
  punt: { Q: [0, -11], H: [2.4, -8], X: [-.7, -.6], Z: [.7, -.6] },
  kick: { Q: [-1.1, -8.4], H: [0, -6.6], X: [-1.4, -.7], Z: [1.4, -.7] },
};
// line format: name | form | X | Z | H | C | sequence | flavour text     (sequence: "H.4 Q1.5" = give to H at .4s, back to Q at 1.5s)
const parse = (cat, src, rows) => rows.trim().split('\n').map((l, i) => {
  const [name, form, X, Z, H, C, seq, desc, fx] = l.split('|').map(s => s.trim());
  return { id: `${src}.${cat[0]}${i}`, name, cat, form, X, Z, H, C: C || 'b', seq: seq ? seq.split(' ').map(s => [s[0], parseFloat(s.slice(1))]) : [], desc: desc ?? '', fx: fx || null, src, run: cat === 'run' };
});
export const BASE = [
  ...parse('deep', 'base', `
Four Go-Getters|spread|u40|u40|uo4 u30|b||Everybody run far. Classic.
Post Office|spread|u12 uui12|u9 uuo2 u25|o5 uo5|b||Post on the left, fade on the right.
Corner Store|twins|u12 uo9|u7 uuo5 u18|o4 u6 s|b||Two corners flood the same deep side.
Double Dare|split|u6 i2.5 uuo2 u25|u5 o2.5 uui2 u25|b1 o6|b||Double moves. Make them bite, then bye-bye.
Moon Shot|single|u10 uui9|u40|b|b||Maximum blocking for maximum hang time.`),
  ...parse('mid', 'base', `
Dig It|spread|u11 i22|u16 uui6|o6 s|b||Deep-in under a clear-out post.
Cross Town|empty|u3 uii16|u5 uii15|u12 s|b||Two crossers rub defenders off each other.
Out Loud|twins|u11 o9|u20 uui4|o7 u2|b||Hard break to the sideline.
Curl Up|spread|u12 di1.5 s|u12 di1.5 s|u5 i1 s|b||Turn around, there's the ball.
Sail Away|trips|u25|u11 o12|uo5 o8|b||High, middle, low on one side.`),
  ...parse('short', 'base', `
Slant Dance|spread|u2.5 uii14|u2.5 uii14|o6 uo4|b||Quick and slicing. Beats the blitz.
Mesh Potato|spread|u2 ui1 i24|u3.5 ui1 i24|uo3 u5 s|b||Two shallow crossers with extra gravy.
Screen Door|single|u6 k|u6 k|b.6 dl5 s|b.8 ul5 k||Let the rush through, then dump it over their heads.
Quick Hitch|bunch|u5 di.5 s|uo4 o6|u6 i4 s|b||Three easy targets in one spot.
Stick It|trips|u22|o6 uo2|u6 s|b||The stick route always moves the chains.`),
  ...parse('run', 'base', `
Dive Bomb|single|u8 k|u8 k|u8|k|H.45|Straight ahead. Lower the shoulder.
Toss Salad|pistol|u5 k|i2 u4 k|r7 uur6|ur2 k|H.35|Pitch it wide and win the race.
Counter Culture|single|u5 k|u5 k|r1.3 w.1 ul4.8 u10|ul1 k|H.5|Step right, go left. Everybody falls for it.
Speed Option|split|u6 k|u6 k|dr1 r11 ur8|k||You keep it. Pitch (L1) to the back when they commit.
Quarterback Sneak Attack|spread|u10 k|u10 k|u5 k|k||Fake the drop, then YOU run it.`),
  ...parse('special', 'base', `
Flea Flicker|pistol|u11 uui12|u38|u4 w.6 b|b|H.45 Q1.25|Hand it off, get it back, bombs away.
Hook & Ladder|spread|u8 di1 s|u25|uul7 ul8 l6|b||Hit X on the hook, then lateral (L1) to the back flying by.
Halfback Heave|pistol|u5 w.4 uui4 u22|u12 s|r8 ur1|b|H.4|The back can throw it too. Surprise!
Punt|punt|k|k|b|b||Boot it away and play some defense.
Field Goal|kick|b|b|b|b||Three points. Split the uprights.`),
];
BASE.at(-2).kick = 'punt'; BASE.at(-1).kick = 'fg';
// five specials per world: rows in the order the shop sells them
export const planetPlays = (planetId, rows) => rows.trim().split('\n').map((l, i) => {
  const [cat, ...rest] = l.split('|'); const p = parse(cat.trim(), planetId, rest.join('|'))[0]; p.id = `${planetId}.${i}`; p.special = true; return p;
});
export const CATS = ['deep', 'mid', 'short', 'run', 'special'];
export const CAT_NAME = { deep: 'Deep', mid: 'Mid', short: 'Short', run: 'Run', special: 'Special' };
export const CAT_COL = { deep: '#ff5d8f', mid: '#ffb12b', short: '#36d1a6', run: '#5a8bff', special: '#b06bff' };

export function formation(play, flip, hw) {
  const F = FORMS[play.form], s = flip ? -1 : 1, o = { C: { x: 0, z: -.75 } };
  for (const k of ['Q', 'H', 'X', 'Z']) { const [x, z] = F[k]; o[k] = { x: (Math.abs(x) < 1 && x !== 0 && !['kick', 'diamond'].includes(play.form) ? x * hw : x) * s, z }; }
  return o;
}
// returns waypoints [{x,z,(sit|wait|block|kill)}] relative to the ball, x already flipped
export function route(str, start, flip) {
  const pts = [], side = Math.abs(start.x) < 3 ? (flip ? -1 : 1) : Math.sign(start.x), m = flip ? -1 : 1; let x = start.x, z = start.z;
  for (const tok of (str || 'b').trim().split(/\s+/)) {
    const L = tok.match(/^[a-z]+/)[0], n = parseFloat(tok.slice(L.length)) || 0;
    if (L === 's') pts.push({ x, z, sit: true }); else if (L === 'w') pts.push({ x, z, wait: n }); else if (L === 'b') pts.push({ x, z, block: n || 99 }); else if (L === 'k') pts.push({ x, z, kill: true });
    else { for (const c of L) { if (c === 'u') z += n; else if (c === 'd') z -= n; else if (c === 'l') x -= n * m; else if (c === 'r') x += n * m; else if (c === 'i') x -= side * n; else if (c === 'o') x += side * n; } pts.push({ x, z }); }
  }
  return pts;
}
export const DEFENSE = [
  { id: 'stick', name: "Stick 'Em", cat: 'Man', desc: 'Man-to-man with a deep safety.', DL: 'rush', LB: 'man H', CB1: 'man X', CB2: 'man Z', S: 'deep 0' },
  { id: 'press', name: 'Press & Pray', cat: 'Man', desc: 'Jam at the line. Risky, loud, fun.', DL: 'rush', LB: 'man H', CB1: 'press X', CB2: 'press Z', S: 'robber' },
  { id: 'house', name: 'Bring the House', cat: 'Blitz', desc: 'Two extra rushers. Get there or get burned.', DL: 'rush', LB: 'blitz -', CB1: 'man X', CB2: 'man Z', S: 'blitz +' },
  { id: 'lbblitz', name: 'Knock Knock', cat: 'Blitz', desc: 'Linebacker blitz, safety over the top.', DL: 'rush', LB: 'blitz +', CB1: 'man X', CB2: 'man Z', S: 'man H' },
  { id: 'c2', name: 'Cover Blanket', cat: 'Zone', desc: 'Corners in the flats, safety deep.', DL: 'rush', LB: 'zone 0 7', CB1: 'zone -.6 7', CB2: 'zone .6 7', S: 'deep 0' },
  { id: 'c3', name: 'Prevent-a-Tron', cat: 'Zone', desc: 'Three deep. Nothing over your head.', DL: 'rush', LB: 'zone 0 8', CB1: 'deep -.62', CB2: 'deep .62', S: 'deep 0' },
  { id: 'wall', name: 'Wall of Meat', cat: 'Run', desc: 'Everybody creeps up to stuff the run.', DL: 'rush', LB: 'fit 1', CB1: 'man X', CB2: 'man Z', S: 'fit -3' },
  { id: 'spy', name: 'I Spy', cat: 'Run', desc: 'Linebacker shadows the quarterback.', DL: 'rush', LB: 'spy', CB1: 'man X', CB2: 'man Z', S: 'man H' },
];
