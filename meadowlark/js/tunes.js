// The songbook. Tunes are written in ABC (unit = an eighth note) with chords in
// quotes. Most are original; those marked trad. are old enough to belong to everyone.
export const TUNES = {
  theme: { name: 'The Meadowlark Waltz', key: 'G', beats: 6, bpm: 112, style: 'waltz', leads: ['guitar', 'fiddle', 'harmonica', 'fiddle'], form: 'ABAB', swing: 0,
    A: '"G"D2 G3 A | "G"B4 d2 | "C"e3 d B2 | "G"d6 | "Em"B2 e3 d | "G"B4 G2 | "Am"A3 B c2 | "D"A6 | "G"D2 G3 A | "G"B4 d2 | "C"e3 g e2 | "G"d4 B2 | "C"c3 B A2 | "G"B3 A G2 | "D"A3 G F2 | "G"G6',
    B: '"C"e3 f g2 | "G"d4 B2 | "C"e3 d c2 | "D"A6 | "Em"g3 f e2 | "Bm"d4 B2 | "Am"c3 B A2 | "D"D4 z2 | "G"D2 G3 A | "Em"B4 d2 | "C"e3 g e2 | "G"d4 B2 | "Am"c3 B A2 | "G"B2 d2 B2 | "D"A3 G F2 | "G"G6' },
  spring: { name: 'First Furrow', key: 'G', beats: 8, bpm: 92, style: 'travis', leads: ['fiddle', 'guitar', 'whistle'], form: 'AABA',
    A: '"G"B2 AG D2 GA | "G"B2 dB A4 | "C"c2 BA G2 E2 | "D"D2 EF A4 | "G"B2 AG D2 GA | "Em"B2 ed B4 | "C"cBAG "D"A2 F2 | "G"G6 z2',
    B: '"C"e2 dc e2 g2 | "G"d2 BG B4 | "C"e2 dc "D"B2 A2 | "G"BAGA B2 d2 | "C"e2 dc e2 g2 | "G"d2 BG "Em"B2 G2 | "Am"A2 Bc "D"BAGF | "G"G6 z2' },
  summer: { name: 'Long Light', key: 'D', beats: 6, bpm: 122, style: 'lilt', leads: ['whistle', 'fiddle', 'guitar'], form: 'AABB',
    A: '"D"A3 d2 e | "D"f3 e2 d | "G"B3 g2 f | "A"e6 | "D"A3 d2 e | "Bm"f3 a2 f | "G"gfe "A"d2 c | "D"d6',
    B: '"Bm"f2 f fga | "G"b3 g3 | "D"a2 f d2 f | "A"e3 A3 | "Bm"f2 f fga | "G"b2 a g2 e | "A"f2 e d2 c | "D"d6' },
  autumn: { name: 'Cottonwood Gold', key: 'C', beats: 8, bpm: 78, style: 'arp', leads: ['fiddle', 'cello', 'harmonica'], form: 'ABAB',
    A: '"Am"E2 A2 B2 c2 | "G"B3 A G2 D2 | "Am"E2 A2 c2 e2 | "Em"d3 B e4 | "F"c2 A2 c2 f2 | "C"e3 d c2 G2 | "G"B2 d2 "Em"B2 G2 | "Am"A6 z2',
    B: '"C"g3 e c2 e2 | "G"d3 B G4 | "Am"c2 e2 a2 e2 | "Em"g6 e2 | "F"f3 e "C"e2 c2 | "G"d3 c "Am"c2 A2 | "F"c2 B2 "G"A2 B2 | "Am"A6 z2' },
  winter: { name: 'Smoke Straight Up', key: 'F', beats: 6, bpm: 84, style: 'hymn', leads: ['piano', 'cello', 'piano'], form: 'ABA',
    A: '"F"F2 A2 c2 | "Dm"d4 c2 | "Bb"B2 A2 G2 | "C"G6 | "F"F2 A2 c2 | "Dm"f4 d2 | "Gm"c2 B2 "C"G2 | "F"F6',
    B: '"Bb"d3 c B2 | "F"c4 A2 | "Gm"B3 A G2 | "C"c6 | "Dm"d3 e f2 | "Bb"d4 B2 | "F"A2 c2 "C"G2 | "F"F6' },
  night: { name: 'Lamplight', key: 'C', beats: 8, bpm: 66, style: 'sparse', leads: ['guitar', 'cello', 'guitar'], form: 'ABA',
    A: '"C"G4 e4 | "Am"c6 B2 | "F"A4 c4 | "G"B6 z2 | "C"G4 e4 | "Am"g6 e2 | "F"f2 e2 "G"d2 B2 | "C"c6 z2',
    B: '"F"a4 f4 | "C"e6 c2 | "Dm"d4 f4 | "G"d6 z2 | "F"a4 f4 | "Em"e4 g4 | "Dm"f2 d2 "G"B2 d2 | "C"c6 z2' },
  town: { name: 'Pruitt’s Corner', key: 'F', beats: 8, bpm: 112, style: 'stride', leads: ['piano', 'whistle', 'piano'], form: 'AABA', swing: 0.14,
    A: '"F"c2 AF A2 c2 | "C7"B2 GE G4 | "F"A2 cf a2 f2 | "C7"g6 c2 | "F"c2 AF A2 c2 | "Bb"d2 fd B2 d2 | "F"cfed "C7"c2 e2 | "F"f6 z2',
    B: '"Bb"d2 d2 f3 d | "F"c2 cA c4 | "C7"Bcde g2 e2 | "F"f2 a2 c4 | "Bb"d2 d2 f3 d | "F"c2 f2 a4 | "C7"gfed c2 e2 | "F"f6 z2' },
  store: { name: 'The Button Drawer', key: 'C', beats: 6, bpm: 104, style: 'box', leads: ['box'], form: 'AABB', oct: 1,
    A: '"C"G2 c2 e2 | "C"g4 e2 | "F"a2 g2 f2 | "C"e6 | "G"d2 e2 f2 | "C"e4 c2 | "G"d2 B2 G2 | "C"c6',
    B: '"Am"e2 a2 g2 | "Em"g4 e2 | "F"f2 a2 f2 | "C"e6 | "Dm"d2 f2 a2 | "C"g2 e2 c2 | "G"B2 d2 B2 | "C"c6' },
  wagon: { name: 'Four Miles by Wagon', key: 'D', beats: 8, bpm: 116, style: 'train', leads: ['fiddle', 'harmonica', 'fiddle'], form: 'ABAB', low: 'cello',
    A: '"D"D2 A3 B A2 | "D"F3 E D4 | "G"G2 B2 d2 B2 | "D"A8 | "D"D2 A3 B A2 | "Bm"d3 c B2 A2 | "G"B2 A2 "A"F2 E2 | "D"D6 z2',
    B: '"G"d4 B2 d2 | "D"A3 F A4 | "G"B2 d2 g2 f2 | "A"e6 z2 | "D"f3 e d2 A2 | "Bm"B3 c d2 f2 | "G"e2 d2 "A"B2 c2 | "D"d6 z2' },
  reel: { name: 'Raising the Rafters', key: 'G', beats: 8, bpm: 178, style: 'roll', leads: ['fiddle', 'banjo', 'fiddle'], form: 'AABB', drums: 1,
    A: '"G"GABd g2 ga | "G"bgdB "D"A2 FA | "G"GABd "C"egge | "D"dBAF "G"G4 | "G"GABd g2 ga | "G"bgdB "D"A2 FA | "C"g2 ec "G"dBGB | "D"ABAF "G"G4',
    B: '"G"g2 bg dgbg | "D"f2 af d2 fa | "C"g2 ec "G"dBGB | "D"ABAF "G"G4 | "G"g2 bg dgbg | "D"f2 af d2 fa | "C"egge "G"dBGB | "D"ABAF "G"G4' },
  soldier: { name: 'Soldier’s Joy (trad.)', key: 'D', beats: 8, bpm: 172, style: 'roll', leads: ['fiddle', 'banjo', 'fiddle'], form: 'AABB', drums: 1,
    A: '"D"AFDF AFDF | "D"A2 d2 d2 cB | "D"AFDF AFDF | "A"G2 E2 E2 FG | "D"AFDF AFDF | "D"A2 d2 d2 de | "D"fafd "A"egec | "D"d2 d2 d4',
    B: '"D"d2 fd a2 fd | "A"c2 ec g2 ec | "D"d2 fd a2 fa | "A"gfed cABc | "D"d2 fd a2 fd | "A"c2 ec g2 fg | "D"afdf "A"egec | "D"d2 d2 d4' },
  washer: { name: 'The Irish Washerwoman (trad.)', key: 'G', beats: 6, bpm: 174, style: 'jig', leads: ['fiddle', 'whistle', 'fiddle'], form: 'AABB', drums: 1,
    A: '"G"BGG DGG | "G"BGB dcB | "Am"cAA EAA | "Am"cAc edc | "G"BGG DGG | "G"BGB dcB | "C"cBc "D"Adc | "G"BGG G3',
    B: '"G"gdg gdg | "G"gdg bag | "D"fdf fdf | "D"fdf agf | "Em"egg "G"dgg | "C"cgg "G"Bgg | "C"cBc "D"Adc | "G"BGG G3' },
  sweet: { name: 'A Certain Way of Walking', key: 'D', beats: 6, bpm: 96, style: 'parlour', leads: ['fiddle', 'piano', 'fiddle'], form: 'AB',
    A: '"D"F2 A2 d2 | "F#m"c4 A2 | "G"B2 d2 f2 | "A"e6 | "Bm"d2 f2 b2 | "F#m"a4 f2 | "G"g2 f2 "A"e2 | "D"d6',
    B: '"G"b3 a g2 | "D"f4 a2 | "Em"g3 f e2 | "A"c6 | "Bm"d3 e f2 | "G"g4 B2 | "D"A2 f2 "A"e2 | "D"d6' },
  auction: { name: 'Going Once', key: 'C', beats: 8, bpm: 160, style: 'roll', leads: ['banjo', 'fiddle'], form: 'AABB', drums: 1,
    A: '"C"GcGc e2 c2 | "F"fefa "C"g4 | "C"GcGc e2 ge | "G"dBGB d4 | "C"GcGc e2 c2 | "F"fefa g2 e2 | "G"dedB GABd | "C"c2 e2 c4',
    B: '"F"a2 ag fgaf | "C"g2 ec g4 | "G"f2 fe d2 B2 | "C"cdef g4 | "F"a2 ag fgaf | "C"g2 ec e2 c2 | "G"dedB GABd | "C"c2 e2 c4' },
  redriver: { name: 'Red River Valley (trad.)', key: 'G', beats: 8, bpm: 96, style: 'travis', leads: ['harmonica', 'fiddle'], form: 'AA', pick: 'D2 G2',
    A: '"G"B4 B2 A2 | "G"G4 A2 G2 | "C"E4 "G"D4 | "G"z4 D2 G2 | "G"B4 G2 B2 | "Em"d4 c2 B2 | "D"A8 | "D"z4 d2 c2 | "G"B4 B2 A2 | "G"G4 A2 B2 | "C"d4 c4 | "C"z4 E2 E2 | "D"D4 F2 G2 | "D"A4 B2 A2 | "G"G8 | "G"z4 D2 G2' },
  range: { name: 'Home on the Range (trad.)', key: 'G', beats: 6, bpm: 108, style: 'waltz', leads: ['harmonica', 'guitar', 'fiddle'], form: 'AB', pick: 'D2',
    A: '"G"D2 G2 A2 | "G"B4 GF | "C"E2 c2 c2 | "C"c4 cc | "G"d2 G2 G2 | "Em"G2 F2 G2 | "D"A6 | "D"z4 D2 | "G"D2 G2 A2 | "G"B4 GF | "C"E2 c2 c2 | "C"c4 cc | "G"B3 A G2 | "D"F3 G A2 | "G"G6 | "G"z6',
    B: '"G"d6 | "D"c3 B A2 | "G"B6 | "G"z4 DD | "G"G2 G2 G2 | "Em"G2 F2 G2 | "D"A6 | "D"z4 D2 | "G"D2 G2 A2 | "G"B4 GF | "C"E2 c2 c2 | "C"c4 cc | "G"B3 A G2 | "D"F3 G A2 | "G"G6 | "G"z6' },
  gifts: { name: 'Simple Gifts (Shaker, 1848)', key: 'G', beats: 8, bpm: 112, style: 'travis', leads: ['whistle', 'fiddle', 'banjo'], form: 'AA', pick: 'D2', low: 'cello',
    A: '"G"G2 GA BGBc | "G"d2 dc B2 AG | "D"A2 A2 A2 G2 | "D"ABAF D2 D2 | "G"G2 GA BGBc | "G"d2 dc B2 G2 | "D"A2 AB A2 G2 | "G"G4 G2 z2' },
  king: { name: 'Good King Wenceslas (trad.)', key: 'G', beats: 8, bpm: 132, style: 'hymn', leads: ['piano', 'whistle', 'fiddle'], form: 'AA',
    A: '"G"G2G2G2A2 | "G"G2G2D4 | "C"E2D2E2F2 | "G"G4G4 | "G"G2G2G2A2 | "G"G2G2D4 | "C"E2D2E2F2 | "G"G4G4 | "G"d2c2B2A2 | "Em"B2A2G4 | "C"E2D2E2F2 | "G"G4G4 | "G"D2D2E2F2 | "C"G2G2A4 | "D"d2c2B2A2 | "C"G4c4 | "G"G8' },
  deck: { name: 'Deck the Halls (trad.)', key: 'F', beats: 8, bpm: 150, style: 'stride', leads: ['fiddle', 'piano'], form: 'AA',
    A: '"F"c3B A2G2 | "F"F2G2A2F2 | "C"GABG A3G | "F"F2"C"E2"F"F4 | "F"c3B A2G2 | "F"F2G2A2F2 | "C"GABG A3G | "F"F2"C"E2"F"F4 | "C"G3A B2G2 | "F"A3B c2G2 | "F"A=Bc2 "C"def2 | "C"e2"G"d2"C"c4 | "F"c3B A2G2 | "F"F2G2A2F2 | "Bb"dddd "F"c3B | "F"A2"C"G2"F"F4' },
};
const KEYS = { C: '', G: 'F', D: 'FC', A: 'FCG', F: 'b' }, PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function parse(src, key) { // → { notes:[{t,d,m}], chords:[{t,root,q}], len }
  const notes = [], chords = []; let t = 0; const re = /"([^"]+)"|([_^=]?)([A-Ga-gz])([,']*)(\d*)/g; let m; const fl = key === 'F';
  while ((m = re.exec(src))) {
    if (m[1]) { const c = /^([A-G])([#b]?)(m?)(7?)/.exec(m[1]); chords.push({ t, root: (PC[c[1]] + (c[2] === '#' ? 1 : c[2] === 'b' ? 11 : 0)) % 12, minor: !!c[3], seven: !!c[4], name: m[1] }); continue; }
    const d = +(m[5] || 1); if (m[3] !== 'z') { const U = m[3].toUpperCase(); let n = 60 + PC[U] + (m[3] !== U ? 12 : 0); for (const q of m[4]) n += q === "'" ? 12 : -12; if (m[2] === '^') n++; else if (m[2] === '_') n--; else if (m[2] !== '=') { if (fl ? U === 'B' : KEYS[key].includes(U)) n += fl ? -1 : 1; } notes.push({ t, d, m: n }); } t += d;
  } return { notes, chords, len: t };
}
export const tones = (c) => [0, c.minor ? 3 : 4, 7, ...(c.seven ? [10] : [])].map((i) => (c.root + i) % 12);
