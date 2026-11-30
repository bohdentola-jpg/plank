// Story 2 text ("The Pale Tide"). Same line format as story/dialogue.js:
// { who, text, radio? }. The island's speakers join the shared speaker table.
import { SPEAKERS } from '../story/dialogue.js';

Object.assign(SPEAKERS, {
  wick: { name: 'Keeper Wick', color: '#ffb347', badge: 'W', pitch: 0.7 },
  bix: { name: 'Bix', color: '#ff7a4a', badge: 'B', pitch: 1.45 },
  pallor: { name: 'Admiral Pallor', color: '#dfe7ea', badge: 'P', pitch: 0.55 },
  dot: { name: 'Dot Delacroix (tape)', color: '#ffb84f', badge: '◉', pitch: 1.2 },
  tannoy: { name: 'Harbour Tannoy', color: '#9aa8b0', badge: '♪', pitch: 0.6 },
});

const W = (text) => ({ who: 'wick', text });
const WR = (text) => ({ who: 'wick', radio: true, text });
const BX = (text) => ({ who: 'bix', text });
const BXR = (text) => ({ who: 'bix', radio: true, text });
const P = (text) => ({ who: 'pallor', text });
const PR = (text) => ({ who: 'pallor', radio: true, text });
const DOT = (text) => ({ who: 'dot', radio: true, text });

// ------------------------------------------------------------ the crossing
export const VOYAGE_OUT = [
  BXR('Hold on to something. The Wayfinder has two speeds: <b>slow</b>, and <b>sinking</b>.'),
  BXR('Name\'s Bix. Salvager, sailor, crab of business. The old keeper asked me to fetch you.'),
  BXR('See that fog bank? That\'s where we\'re going. Nobody goes there. Well. <b>We</b> go there.'),
  BXR('There it is. <b>Old Prism</b>. Look familiar?'),
];
export const VOYAGE_HOME = [
  BXR('Back to the bright side! Mind the lantern, it\'s older than me.'),
  BXR('Same cove as always. Nobody ever finds it. I mean, YOU did, but you\'re weird.'),
];

// ------------------------------------------------------------ arrival
export const ARRIVAL = [
  W('Well, I\'ll be. Bix actually found you. Welcome to <b>Old Prism</b>, kid. Or what\'s left of it.'),
  W('Name\'s Wick. I keep the lighthouse on the point. Kept it. Forty years now, give or take a fog.'),
  W('Look around. Familiar? It should be. Your city across the water is a <b>copy of this one</b>. Same plaza, same tower, same shops. Folks rebuilt it from memory when they fled.'),
  W('This was the first Prism City. Its color came from my lighthouse: the <b>Chroma Lantern</b>. Sunlight in, rainbows out, every evening across the whole island.'),
  W('Then the <b>Pale Tide</b> rolled in. A bleaching fog from the deep. It washed the color out of everything it touched. The boats left all night long. I stayed. Somebody had to keep a light on.'),
  W('The Tide didn\'t come by itself. <b>Admiral Pallor</b>, our harbourmaster, opened the sea gates for it. He wanted a <b>spotless</b> city. No mess, no noise. No color.'),
  W('He smashed the Lantern\'s lens into <b>eight prisms</b> and carried its heart up the old Clash Tower. His <b>Wan</b> guard the pieces. Bleached critters, like your Drab, only fresher.'),
  W('Last week I saw your sky across the strait light up like a festival. Somebody beat the gray over there. So I sent the boat.'),
  W('Bring the prisms home and we relight the Lantern. Start with the <b>harbour steps</b>, down past the fountain.'),
  BX('And bring me <b>shards</b>! Salvage is salvage. I\'ve got upgrades, I\'ve got deals, I\'ve got a can on my back.'),
];

export const ACT1_DONE = [
  W('Three prisms. I can feel the Lantern humming from here, kid. Like a kettle thinking about it.'),
  W('Those barrels at the docks, the ones stamped <b>PALLOR &amp; CO. HARBOUR BLEACH</b>. He shipped that stuff across the strait for years. Sold it as <b>solvent</b>.'),
  W('A paint works full of it, an accident, a colorist who lost every hue… I\'d bet my lamp that\'s where your <b>Drab</b> came from.'),
  W('The next prisms are up in the <b>Old Heights</b>: the arcade, the rooftops, and the old <b>PRISM NEWS</b> studio. The gates on the east side are open now.'),
];
export const ACT2_DONE = [
  DOT('…if you\'re hearing this, the fog came in anyway. This is Dot Delacroix, PRISM NEWS, signing off. Stay fresh, everybody. <b>Stay fresh.</b>'),
  W('Dot. I haven\'t heard that voice in forty years. Her granddaughter reads the news over your way now, you know. Same frill.'),
  W('That tape settles it. Pallor opened the gates on purpose. And now he\'s awake, and he\'s seen your sky too.'),
  W('Last stretch, kid. My <b>lighthouse</b>, the flooded streets to the tower, and then the Admiral himself.'),
];

// ------------------------------------------------------------ idle chatter in the hub
const WICK_IDLE = [
  ['The harbour steps are by the south pier. Watch the <b>tide bell</b>. When it rings, get up high.', 'Swim in your own ink to refill. Some things don\'t change, even here.'],
  ['The alleys are full of <b>bleach fog</b>. It fades you out. Paint the floor under the old <b>beacons</b> to light them.', 'Wisps hide in that fog. They puff up before they blow. That\'s when you hit \'em.'],
  ['The docks are rusting into the sea. Mind the <b>gusts</b> on the cranes: dive into your ink and the wind can\'t get a grip.', 'Barnaclers only open up to spit. Wait for the glow, then let \'em have it.'],
  ['Act two. The Grand Arcade flooded when the sea gates went. Turn the <b>valve wheels</b> and the water does the climbing for you.', 'Those eels in the pools, Undertows. Watch for the <b>ripples</b> under your feet, then step aside.'],
  ['Laundry lines all over the Heights. They still carry a Chromeleon, if you jump up and hold on.', 'Old roofs don\'t hold you long. Keep moving.'],
  ['The PRISM NEWS studio is in the tower block. If the power comes back, maybe the old tapes will too.', 'Something big nests in the studio pit. Big and wet.'],
  ['My lighthouse. Two hundred and twelve steps. It\'s windy up there, and Pallor\'s fog is thick.', 'The Lantern room is empty. He took the heart. But the housing\'s still mine.'],
  ['Pallor\'s Wake: the canal from the sea gates to the tower square. The tide comes up behind you there. Don\'t stop.', 'Bix says you\'re his best customer. Bix says that to everybody.'],
  ['The Admiral is on top of the tower, with the Lantern\'s heart. Whatever happens up there, kid… thank you.', 'Light the braziers and his fog can\'t hold. That\'s a keeper\'s trick.'],
  ['The Lantern\'s lit. Old Prism glows again. I could get used to this.', 'Still a few Lost Postcards out there. Folks wrote a lot of postcards.'],
];
export function wickTalk(st, i) {
  const n = st.cleared.length + (st.flags.ending ? 1 : 0);
  const set = WICK_IDLE[Math.min(n, WICK_IDLE.length - 1)];
  return [W(set[i % set.length])];
}
const BIX_LINES = [
  'Shards in, upgrades out! No refunds. I don\'t even know what a refund is.',
  'This can? Found it in the Blastworks basement. It still sloshes when I walk.',
  'Tough Scales! Because the Wan bite. Hard. Ask my left claw.',
  'I used to sell sea glass. Then the sea went pale. Now I sell <b>hope</b>. And upgrades.',
  'You smell like the mainland. All colorful and noisy. I love it.',
];
export function bixLine(st) {
  const n = (st.shardsTotal || 0) + Object.values(st.up || {}).reduce((a, b) => a + b, 0);
  return BIX_LINES[n % BIX_LINES.length];
}
export const BIX_FIRST = [BX('Welcome to <b>Bix\'s Salvage Shack</b>! Same upgrades as that pink fella across the water, but with more <b>barnacles</b>.')];

// ------------------------------------------------------------ level radio
export const ISLE_RADIO = {
  i1: [WR('The old harbour market. Low tide, for now.'), WR('When the <b>tide bell</b> rings, the bleach comes in fast. Get up on something tall and wait it out.')],
  i2: [WR('Lantern Lane. Every door had a lamp, once.'), WR('The <b>fog</b> fades you out the longer you stand in it. Paint the floor under the <b>beacons</b> and they burn it back.')],
  i3: [WR('The Rust Docks. Pier three is where the last ferries left from.'), WR('It gets <b>windy</b> up on the cranes. When the flags whip, dive into your ink or duck behind something solid.')],
  i4: [WR('The Grand Arcade. Three floors of shops under a glass roof. One and a half floors of water.'), WR('Paint the <b>valve wheels</b>. The water level moves, and anything that floats goes with it.')],
  i5: [WR('Rooftop Washlines. Watch the edges, kid. It\'s a long way down.'), WR('Jump up to a <b>laundry line</b> and hold on. Same trick as your ink rails.')],
  i6: [WR('The PRISM NEWS building. The studio\'s at the bottom, flooded.'), WR('If you can get the <b>power</b> back on, the old broadcast might still be in there.')],
  i7: [WR('My lighthouse. Don\'t mind the mess. Or the Wan. Or the fog.'), WR('Climb all the way to the <b>Lantern room</b>. The Beacon Prism is up there somewhere.')],
  i8: [WR('The sea gates. Pallor left them wide open.'), WR('The tide will <b>chase</b> you up the canal to the tower. Keep moving, keep painting, keep breathing.')],
  i9: [WR('The tower roof. He\'s up there. I can see his fog from the point.'), WR('Grab what you need. Once you step into that wind, there\'s no turning back.')],
};

// ------------------------------------------------------------ mid-level chatter
export const ISAY = {
  i1_tide: [WR('Hear that bell? <b>Tide\'s coming!</b> Up on the crates, quick!')],
  i1_high: [WR('See the dark line on the walls? That\'s the <b>high-water mark</b>. Stay above it when the bell rings.')],
  i1_eel: [WR('Ripples in the water under you? That\'s an <b>Undertow</b>. Step aside, then splash it while it flops.')],
  i1_market: [WR('The fish market. The Wan nest here now. Clear them out.')],
  i2_fog: [WR('Feel that? The fog\'s <b>fading</b> you. Get under a lit beacon!')],
  i2_wisp: [WR('A <b>Mistral</b>! It puffs itself up before it blows. Hit it while it inhales, that\'s when it\'s solid.')],
  i2_court: [WR('The old courtyard. Four beacons. Light them all and the fog breaks.')],
  i3_gale: [WR('Wind\'s picking up! When the <b>flags whip</b>, dive into your ink or get behind a windbreak!')],
  i3_barnacle: [WR('<b>Barnaclers</b>. Shells like bank vaults. They only open up to spit, so hit them when they glow.')],
  i3_barrels: [WR('Look at those barrels. <b>PALLOR &amp; CO. HARBOUR BLEACH. EXPORT.</b> Export to where, I wonder…')],
  i3_dredger: [WR('That\'s the old dredger. Something huge has grown into its bucket. Careful, kid.')],
  i4_lock: [WR('Paint the <b>valve wheel</b>. The water rises and the barge rises with it.')],
  i4_drain: [WR('Some valves let the water <b>out</b>. Think before you paint.')],
  i4_carousel: [WR('The carousel still turns. Hop on.')],
  i5_line: [WR('<b>Laundry line</b>. Jump up and grab it.')],
  i5_gust: [WR('Exposed rooftop. Gusts! Ink or windbreak!')],
  i5_lofts: [WR('The pigeon lofts. Nobody\'s fed those pigeons in forty years. They look… pale.')],
  i6_dot: [DOT('…this is PRISM NEWS… the fog bank is moving inland… all citizens to the harbour… boats are leaving from Pier Three…'), WR('That\'s <b>Dot</b>. The tape\'s been looping for forty years.')],
  i6_power: [WR('Three <b>breakers</b> on the studio walls. Paint them and the power comes back on.')],
  i6_nest: [WR('Something\'s moving in the studio pit. Something <b>big</b>.')],
  i7_gust: [WR('Hold on! The wind off the point never stops up here.')],
  i7_logbook: [WR('That\'s my logbook page. "Day 1: fog. Day 2: fog. Day 3: fog." I was very thorough.')],
  i7_top: [PR('Keeper. You kept your little candle burning all these years. How <b>messy</b> of you.'), PR('And you brought a friend from the noisy side. Good. When my Tide crosses the strait, I\'ll scrub that city <b>spotless</b>.'), WR('Not on my watch, Admiral. Kid, grab the prism and go!')],
  i8_tide: [WR('The tide\'s right behind you! <b>Go!</b>')],
  i8_gates: [WR('The sea gates. If we closed them… no, no time. Up the canal!')],
  i8_office: [WR('Pallor\'s office. Spotless. He used to polish the doorknobs with a toothbrush.')],
};

// ------------------------------------------------------------ bosses
export const PALLOR_INTRO = [
  P('Ah. The stain from across the strait.'),
  P('Do you know what color <b>is</b>? Mess. Smudges on the stonework. Graffiti on the seawall. Gulls, children, music. <b>Noise</b>.'),
  P('I gave this island the cleanest forty years in its history. Not one speck. And now the keeper wants to splash it all back?'),
  P('No. The Tide is mine, the Lantern is mine, and next it will scrub your city <b>spotless</b>.'),
  WR('His fog shields him! Paint the floor under the three <b>braziers</b> to light them, and the shield burns off!'),
];
export const BIG_UNDERTOW = [WR('That\'s no eel. That\'s the <b>mother</b> of all eels! Ripples first, then it lunges. Make it miss and splash it!')];
export const BIG_BARNACLER = [WR('The thing in the dredger bucket is a <b>giant Barnacler</b>! Same as the little ones: hit it when it opens!')];

// ------------------------------------------------------------ the ending
export const ISLE_ENDING = [
  W('Here we go, kid. Eight prisms and the heart. Forty years I\'ve waited to do this.'),
  W('…There. <b>Look at it.</b> Sunlight in, rainbows out. The Chroma Lantern is <b>lit</b>.'),
  BX('The fog\'s lifting! I can see the mainland! I can see my REFLECTION! …Oh. I look great.'),
  W('And the Admiral? Sitting on the tower roof in a puddle of sunlight. His coat\'s gone a little pink. He hasn\'t stopped staring at it.'),
  W('Here. My old sea coat and compass. Every keeper needs a <b>Wayfinder</b>, and you found your way here when nobody else could.'),
  BX('And THIS! I salvaged it off Pallor\'s flagship. It calls itself the <b>Tidebreaker</b>. Hits like a wave. Paints like one too.'),
  W('Old Prism\'s awake again, kid. Come back whenever you like. The boat knows the way.'),
];
export const ISLE_LOCKED = 'Pallor\'s fog seals this way. Bring home the previous prism first.';
