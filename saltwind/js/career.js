// Zero to Hero: the story mode. Six rungs, each with five events and one rival who has to be beaten in person.
import { CARS, CLASSES } from './config.js';
export const RIVALS = {
  otis: { name: 'Otis Lindqvist', car: 'mule', paint: '#6d7a5c', hat: ['#f6c04d', '#06242b'], who: 'Runs the ferry kiosk. Has beaten every newcomer for three summers, always in the same pickup.' },
  yara: { name: 'Yara Benali', car: 'tora', paint: '#c8300f', hat: ['#ff5a3c', '#f2f6f3'], who: 'Fixes boats by day, goes sideways by night. Knows every wet patch on the Westfall road.' },
  tomas: { name: 'Tomas Reyk', car: 'sabre', paint: '#0d0f12', hat: ['#d3e0dd', '#c8300f'], who: 'Loud car, louder laugh. Says corners are for people who ran out of engine.' },
  ines: { name: 'Ines Marlow', car: 'kaze', paint: '#e8e4da', hat: ['#19a39b', '#f2f6f3'], who: 'Keeps a notebook on every driver on the island. Yours is now four pages long.' },
  callum: { name: 'Callum Voss', car: 'cuneo', paint: '#e0a90c', hat: ['#143d8f', '#f6c04d'], who: 'On the festival posters since he was nineteen. Has not needed to try for a while.' },
  mei: { name: 'Mei Tanaka', car: 'zenit', paint: '#0d0f12', hat: ['#5b2a86', '#f2f6f3'], who: 'Four summers unbeaten. She is the reason you got on the ferry.' },
};
// road, from, to: fractions of that road's length, so 'to' below 'from' runs it backwards and above 1 crosses the start line
const E = (id, name, type, road, from, to, pay, o = {}) => ({ id, name, type, road, from, to, pay, ...o });
export const CHAPTERS = [
  { name: 'Nobody', cls: 'D', rival: 'otis', prize: 7000, line: 'Win anything at all',
    intro: ['The last ferry leaves you on the quay with a tired 1997 Pip, a bag of tools and a key to a boat shed with a hole in the roof.', 'Nobody at Saltwind knows your name. Good. They won’t see you coming.'],
    taunt: 'Cute car. Do you wind it up at the back, or is there a cord?', beaten: 'Well. That’s my summer ruined. Keys are under the mat, she pulls a bit to the left.',
    events: [E('z01', 'Ferry Road Dash', 'race', 'Festival Road', .97, .06, 2600, { time: 9.5 }), E('z02', 'Vale Short', 'race', 'Vale Road', .02, .62, 3000, { time: 16.8 }), E('z03', 'Sand in Everything', 'rally', 'Dune Track', .03, .97, 3400, { time: 14 }), E('z04', 'Strip Lights', 'drag', 'Old Airstrip', .97, .06, 2400, { time: 21.5, rivals: 3 }), E('z05', 'Lighthouse Lane', 'race', 'Coast Ring', .575, .725, 3200, { time: 18.6 })],
    duel: E('z0d', 'Down the Vale', 'race', 'Vale Road', .02, .97, 6000, { time: 19.1 }) },
  { name: 'Local name', cls: 'C', rival: 'yara', prize: 16000, line: 'Get waved at in the harbour',
    intro: ['People at the harbour have started nodding at you. Someone patched the shed roof and left no note.', 'The next crowd is faster. Class C cars are allowed here, and you’ll want one.'],
    taunt: 'I heard about Otis. He also loses to the bus.', beaten: 'You went in dry-footed where I lifted. Fine. Take the Tora, she deserves someone brave.',
    events: [E('z11', 'Cape Sprint', 'race', 'Coast Ring', .015, .175, 7000, { time: 10.5 }), E('z12', 'Westfall Run', 'race', 'Westfall Climb', .02, .97, 8000, { time: 17.5 }), E('z13', 'Under the Pines', 'rally', 'Pinewood Trail', .03, .56, 8500, { time: 8.2 }), E('z14', 'Wet Vale', 'race', 'Vale Road', .97, .02, 8500, { time: 15, weather: 'rain' }), E('z15', 'Midnight Runway', 'drag', 'Old Airstrip', .06, .97, 6500, { time: 23.6, rivals: 3 })],
    duel: E('z1d', 'Westfall After Dark', 'race', 'Westfall Climb', .98, .03, 14000, { time: 21.8 }) },
  { name: 'Contender', cls: 'B', rival: 'tomas', prize: 34000, line: 'Make them check their mirrors',
    intro: ['Your name is on the entry board in actual paint, not chalk.', 'Class B from here. More power, worse manners, longer roads.'],
    taunt: 'Bring a towel. You’ll want something to wave when I’m gone.', beaten: 'Ha! Out-dragged by the kid from the shed. She’s yours, and she’s thirsty.',
    events: [E('z21', 'Long Cape', 'race', 'Coast Ring', .09, .34, 15000, { time: 12 }), E('z22', 'Lower Caldera', 'race', 'Caldera Pass', .02, .37, 16000, { time: 7.4 }), E('z23', 'Pinewood Entire', 'rally', 'Pinewood Trail', .03, .97, 18000, { time: 15.5 }), E('z24', 'Cliffs at Dusk', 'race', 'Coast Ring', .42, .67, 16000, { time: 19.2 }), E('z25', 'Heavy Metal', 'drag', 'Old Airstrip', .97, .06, 13000, { time: 13, rivals: 3 })],
    duel: E('z2d', 'North Shore Showdown', 'race', 'Coast Ring', .60, .90, 26000, { time: 17.8 }) },
  { name: 'Headliner', cls: 'A', rival: 'ines', prize: 70000, line: 'Get your face on the poster',
    intro: ['The festival printed you on this year’s poster. Bottom row, slightly blurred, but there.', 'Class A. The volcano roads open up, and everyone here has done their homework.'],
    taunt: 'I’ve read your lap times. All of them. You brake too early at the third hairpin.', beaten: 'Page five, then. Keep the Kaze. I’ve learned what I needed from it.',
    events: [E('z31', 'To the Rim', 'race', 'Caldera Pass', .02, .52, 30000, { time: 6.9 }), E('z32', 'Goat Trail Descent', 'rally', 'Goat Trail', .03, .97, 32000, { time: 11 }), E('z33', 'Western Cliffs', 'race', 'Coast Ring', .42, .75, 30000, { time: 16.2 }), E('z34', 'Storm Coast', 'race', 'Coast Ring', .80, 1.10, 34000, { time: 14.5, weather: 'rain' }), E('z35', 'The Back Way Down', 'race', 'Caldera Pass', .54, .98, 32000, { time: 18.9 })],
    duel: E('z3d', 'Over the Volcano', 'race', 'Caldera Pass', .02, .97, 55000, { time: 18.3 }) },
  { name: 'Front row', cls: 'S', rival: 'callum', prize: 150000, line: 'Start where the champions start',
    intro: ['They gave you a parking space with your name on it. Next to Callum Voss, who did not look up.', 'Class S. Everything happens sooner than you think it will.'],
    taunt: 'I’ll sign something for you afterwards, if you like.', beaten: 'Huh. Nobody’s done that before. Take the Cuneo before I change my mind.',
    events: [E('z41', 'Half the Island', 'race', 'Coast Ring', .755, 1.25, 60000, { time: 9.8 }), E('z42', 'Rim to Harbour', 'race', 'Caldera Pass', .97, .45, 62000, { time: 17.2 }), E('z43', 'Cliffs by Headlight', 'race', 'Coast Ring', .32, .75, 64000, { time: 22.4 }), E('z44', 'Pines at Full Noise', 'rally', 'Pinewood Trail', .97, .03, 66000, { time: 12.5 }), E('z45', 'Terminal Velocity', 'drag', 'Old Airstrip', .06, .97, 50000, { time: 19.6, rivals: 3 })],
    duel: E('z4d', 'The South Coast Bet', 'race', 'Coast Ring', .25, .755, 120000, { time: 18.8 }) },
  { name: 'Hero', cls: 'X', rival: 'mei', prize: 500000, line: 'Beat Mei Tanaka',
    intro: ['One name left above yours.', 'Class X. No limits, no excuses. Everyone you have beaten is coming back for the last race, and Mei will be on pole.'],
    taunt: 'I hoped it would be you. Please make it difficult.', beaten: 'Four summers. That was the best race of all of them. The Zenit goes to whoever beats me. So: here.',
    events: [E('z51', 'Dawn Lap', 'race', 'Coast Ring', .02, 1.01, 120000, { time: 6.6 }), E('z52', 'Thunder on the Pass', 'race', 'Caldera Pass', .02, .97, 125000, { time: 15.5, weather: 'rain' }), E('z53', 'Vale Blitz', 'race', 'Vale Road', .97, .02, 90000, { time: 13 }), E('z54', 'Up the Goat Trail', 'rally', 'Goat Trail', .97, .03, 110000, { time: 10.2 }), E('z55', 'Last Light Drag', 'drag', 'Old Airstrip', .97, .06, 80000, { time: 19.3, rivals: 3 })],
    duel: E('z5d', 'The Hero Lap', 'race', 'Coast Ring', .755, 1.745, 400000, { time: 18.4, all: true }) },
];
export const NEED = 3; // podiums that call the rival out
export const END = ['The harbour is a wall of flares. Otis is crying and denying it.', 'You came with a Pip and a bag of tools. The shed roof still leaks, and you have the fastest name on the island.', 'Zero to hero. See you next summer.'];
CHAPTERS.forEach((c, i) => { c.i = i; c.events.concat(c.duel).forEach((e) => { e.ch = i; }); c.duel.duel = true; });

/** the profile a new career starts with */
export const fresh = () => ({ cr: 1500, fame: 0, own: { pip: '#2f7f8c' }, car: 'pip', done: {}, up: {}, hero: { ch: 0, ev: {}, beat: [], told: [] } });
export const allowed = (id, ch) => CLASSES.indexOf(CARS[id].cls) <= ch;
export const podiums = (h, c) => c.events.filter((e) => (h.ev[e.id] || 0) >= 2).length;
export const calledOut = (h, c) => podiums(h, c) >= NEED;
export const isOpen = (h, e) => e.ch <= h.ch && (!e.duel || calledOut(h, CHAPTERS[e.ch]));
export const complete = (h) => h.beat.length >= CHAPTERS.length;
/** progress through the whole climb, 0 to 1 */
export const climb = (h) => Math.min(1, (h.beat.length + (complete(h) ? 0 : Math.min(NEED, podiums(h, CHAPTERS[h.ch])) / (NEED + 1))) / CHAPTERS.length);
/** what to do next: the first event without a podium, then the duel, then anything not yet won */
export function nextUp(h) { const c = CHAPTERS[Math.min(h.ch, CHAPTERS.length - 1)]; if (complete(h)) return c.duel; return calledOut(h, c) ? c.duel : c.events.find((e) => (h.ev[e.id] || 0) < 2) || c.duel; }
/** records a finish; returns what changed */
export function record(h, e, pos) {
  const c = CHAPTERS[e.ch], was = calledOut(h, c), got = pos === 1 ? 3 : pos <= 3 ? 2 : 1; if (e.duel) { if (pos === 1 && !h.beat.includes(c.rival)) { h.beat.push(c.rival); h.ev[e.id] = 3; h.ch = Math.min(CHAPTERS.length - 1, e.ch + 1); return { won: true, chapter: c, last: e.ch === CHAPTERS.length - 1 }; } if (pos === 1) h.ev[e.id] = 3; return { chapter: c, lost: pos > 1 }; }
  h.ev[e.id] = Math.max(h.ev[e.id] || 0, got); return { chapter: c, called: !was && calledOut(h, c) && !h.beat.includes(c.rival) };
}
