// The galaxy, part 1. One record per world. Dialogue format: "speaker!face: line".
// speakers: crew ids, dad, boss, host (local guide), cap (rival captain)
export const W1 = [
{ id: 'earth', name: 'Earth', sub: 'Maple Street, Suburbia', arch: 'suburb', planet: { t: 'earth', a: '#3f8fe0', b: '#5fbf4e', c: '#f2f6ff', r: 1 },
  pal: { sky: ['#3f9bf0', '#8fd0ff', '#dff3ff'], ground: '#7ccc4f', path: '#c9cdd6', wall: '#f6ead2', wall2: '#8fb7d9', roof: '#c8553d', trim: '#ffffff', glow: '#ffe28a', accent: '#ff6b4a' }, time: 'day',
  grav: 1, trac: 1, field: { surf: 'grass', a: '#6cc04a', b: '#5aae3d', line: '#ffffff', L: 50, W: 30, size: 0, shape: 'yard', wx: 'none' },
  species: 'human', team: { name: 'Maple Street Defense', short: 'FRIENDS', icon: 'house', uni: { jersey: '#4d8fe8', pants: '#e9edf5', sock: '#4d8fe8', shoe: '#30384f', glove: '#e9edf5', helmet: '#4d8fe8', mask: '#ffffff', trim: '#ffffff', accent: '#1f3e7a', number: '#ffffff', style: 'hoops' }, perk: { n: 'Home Lawn', t: 'They know where the sprinkler heads are.', st: {} }, power: 'haste', names: 'Chad,Bumper,Skip,Lanky,Zip,Chonk,Ricky,Teeny,Biscuit,Nerdo' },
  host: { name: 'Mrs. Abernathy', extras: ['glasses'], ti: 'Neighborhood Watch' },
  shops: { gear: 'Garage Sale Gear|Deb|["cap"]|Everything must go! Mostly because my husband said so.', food: "Pop's Pizza Shack|Pop|[\"chefHat\",\"mustache\"]|Extra cheese makes you extra fast. That's just science.", plays: 'The Chalkboard|Coach Dale|["headset"]|I drew these up on a napkin in 1987. They still work.', style: 'Thread Heads|Marnie|["beret"]|Your outfit says "my mom picked this." Let\'s fix that.' },
  gear: 'Hand-Me-Down Lid|Sticky Garden Gloves|Light-Up Sneakers|Couch Cushion Pads', food: 'Pepperoni Slice|Garlic Knots|Mystery Calzone', style: 'Block Party Kit|The Floss|Scuffed Classic', dance: 'd_floss',
  part: { n: 'Lawnmower Engine', t: 'Gus\'s dad says it "should probably" reach orbit.' },
  plays: `
deep|Over the Fence|spread|u8 oo3 u30|u14 ui7 u15|o6 s|b||Deep enough to lose the ball in Mr. Henderson's yard.
mid|Sprinkler Head|bunch|u10 o8|u3 i12 u6|u14 s|b||Everybody sprays out in different directions.
short|Mailbox Mike|trips|u16 i4|o5 u2|u5 i3 s|b||"Run to the mailbox and turn around."
run|Garage Door|split|u7 k|u7 k|ul3 u9|u2 k|H.4|Goes straight up. Sometimes comes straight down.
special|Ice Cream Truck|pistol|u5 w.5 uuo6 u20|i6 u2 s|r9 u1|b|H.4|Everyone runs right... then somebody goes left.|haste`,
  quest: { type: 'catch', n: 3, tries: 6, title: 'Lemonade League', txt: 'Complete 3 passes to impress the neighborhood.' },
  music: { bpm: 112, sc: 'maj', root: 60, lead: 'pluck', groove: 'pop' }, story: {} },

{ id: 'cheddar', name: 'Cheddar Moon', sub: 'Yes, It Really Is Cheese', arch: 'cheese', planet: { t: 'cheese', a: '#ffd45a', b: '#e0a02e', c: '#fff0b0', r: .7 },
  pal: { sky: ['#1a1440', '#3b2a6e', '#8a5a9a'], ground: '#f4c044', path: '#ffe08a', wall: '#ffd45a', wall2: '#f7b733', roof: '#e8872a', trim: '#fff3c4', glow: '#ffeaa0', accent: '#d9443c' }, time: 'night',
  grav: .62, trac: 1, field: { surf: 'cheese', a: '#f9cf57', b: '#f1bd3f', line: '#fffdf0', L: 60, W: 32, size: 1, shape: 'sides', wx: 'crumbs' },
  species: 'mouse', team: { name: 'Cheddar Nibblers', short: 'NIBBLERS', icon: 'cheese', uni: { jersey: '#d9443c', pants: '#ffe9a8', sock: '#ffb52e', shoe: '#7a2a24', glove: '#ffffff', helmet: '#ffc93d', mask: '#d9443c', trim: '#ffc93d', accent: '#7a1f1c', number: '#fff6cf', style: 'side', hstripe: 'double' }, perk: { n: 'Scurry', t: 'Tiny and quick: +8 moves, -6 strength.', st: { mov: 8, str: -6 } }, power: 'haste', tend: { short: 1.6 }, names: 'Brie,Gouda,Colby,Pepper Jack,Feta,Limburger,Monterey,Swiss,Havarti,Parm' },
  host: { name: 'Mayor Munch', extras: ['topHat'], ti: 'Mayor of the Rind' },
  shops: { gear: 'The Mousetrap|Snaps|["cowboy"]|Careful with the display. It bites.', food: 'Fondue You|Chef Fromage|["chefHat"]|Today\'s special is cheese. Tomorrow\'s special is also cheese.', plays: 'Grate Ideas|Prof. Whiskerton|["glasses"]|I have been told my plays are... sharp.', style: 'Rind & Repeat|Camembelle|["beret","scarf"]|Yellow is not a color here, darling. It is a lifestyle.' },
  gear: 'Swiss Vent Helmet|Nacho Grips|Moon Mouse Trainers|Wax Rind Pads', food: 'Moon Melt|Infinite Fondue|Stinky Special', style: 'Sharp Cheddar Kit|The Scurry Shuffle|Parmesan Pigskin', dance: 'd_chicken',
  part: { n: 'Cheese Wheel Gyroscope', t: 'Keeps the ship level. Do not let Tank near it.' },
  plays: `
deep|Lunar Leap|spread|u15 uo6 u14|u22 ii4 u12|uo3 u20|b||Low gravity means high hang time.
mid|Fondue Fork|twins|u9 i4 u6 o8|u15 s|o8 u4|b||Three prongs, one pot.
short|Nibble Nibble|bunch|u3 i5 s|o7|u4 oo3 s|b||Small bites all day long.
run|Hole in the Swiss|single|u6 k|u6 k|u3 r2 u10|ur1 k|H.4|There is always a hole. It's cheese.
special|Mousetrap|spread|u7 w.5 u25|di3 r9 u3|b.7 l8 u4|b||Wait... wait... SNAP.|slick`,
  quest: { type: 'coins', n: 10, time: 45, title: 'Crumb Control', txt: 'Collect 10 cheese crumbs while dodging the Nibblers.', item: 'cheese' },
  music: { bpm: 120, sc: 'mix', root: 57, lead: 'square', groove: 'bounce' },
  story: { arrive: ['tank!shock: It\'s cheese. The moon is actually cheese. Every grown-up lied to me.', 'gus: Technically it was a very popular theory in 1546.', 'host: Welcome, giants! I am Mayor Munch. Please stop licking the sidewalk.', 'tank: No promises.', 'benny: Have you seen a UFO? About this big? Stole a fourteen-dollar football?', 'host: The Abductors! They swiped our Big Cheese Ball last spring. They went deeper into space. Your lawnmower won\'t make it.', 'host: Our Gyroscope might help. But we only give it to people who beat us at football. It\'s in the constitution. For some reason.'],
    quest: ['host: First, a favor. Somebody dropped a whole wheel on the practice field. Crumbs everywhere.', 'dot!smug: We\'re doing chores? In SPACE?'], questWin: ['host: Spotless! And only a few crumbs are missing.', 'tank!happy: *burp* Weird.'],
    pre: ['cap!smug: You\'re big. Big things fall slowly up here.', 'moose: Was that a threat? It was so squeaky.'], win: ['cap!sad: Bested by milk-drinkers...', 'host: The Gyroscope is yours. Point it at the red planet.', 'pip: Should we tell our parents we\'re on the moon?', 'benny: I texted my mom we\'re at Gus\'s. She said "k."'] } },

{ id: 'rust', name: 'Rustbucket', sub: 'Mars, But Make It Junk', arch: 'scrap', planet: { t: 'rock', a: '#c4532e', b: '#8a3420', c: '#e89a5a', r: .85 },
  pal: { sky: ['#5a2a3a', '#c8643c', '#ffb878'], ground: '#b8583a', path: '#8c4a34', wall: '#b9763f', wall2: '#7f8a94', roof: '#5b6670', trim: '#ffcf3d', glow: '#ff7a3c', accent: '#3fc1c9' }, time: 'dusk',
  grav: .85, trac: .95, field: { surf: 'dirt', a: '#c4693f', b: '#b45c35', line: '#ffe9c9', L: 64, W: 34, size: 1, shape: 'pit', wx: 'dust' },
  species: 'robot', team: { name: 'Rustbucket Rovers', short: 'ROVERS', icon: 'gear', uni: { jersey: '#3b4a57', pants: '#c9ced4', sock: '#ffcf3d', shoe: '#20262c', glove: '#ffcf3d', helmet: '#8d99a3', mask: '#ffcf3d', trim: '#ffcf3d', accent: '#161c22', number: '#ffcf3d', style: 'sash', chrome: .7, hstripe: 'wide' }, perk: { n: 'Heavy Metal', t: 'Bolted to the ground: +10 strength, -5 speed.', st: { str: 10, spd: -5 } }, power: 'quake', tend: { run: 1.7 }, names: 'B1LL,Ohm Wrecker,Sparky,Longbolt,Zip-Tie,Dozer,Clank,Ping,Pong,404' },
  host: { name: 'Foreman Fizz', extras: ['headset'], ti: 'Scrap Supervisor' },
  shops: { gear: 'Nuts & Dolts|Wrenchel|["propCap"]|If it squeaks, oil it. If it still squeaks, sell it.', food: 'The Oil Change|Greasy Gus-Bot|["chefHat"]|We serve 10W-30 and, for you squishies, chili.', plays: 'Algo-Rhythms|CALC-U-LEE|["glasses"]|I have simulated nine billion plays. These five are "neat."', style: 'Chrome Dome|Polly Ester|["bowtie"]|Dents are so last upgrade cycle.' },
  gear: 'Hubcap Helmet|Magnet Mitts|Tank Tread Cleats|Girder Pads', food: 'Bolt & Cheese|Diesel Chili|Battery Pop', style: 'Hazard Stripe Kit|The Robot|Riveted Rocker', dance: 'd_robot',
  part: { n: 'Slightly Used Booster', t: 'Only one previous owner. It exploded.' },
  plays: `
deep|Scrap Heap|twins|u40|u8 o6 u22|b1.2 uo6|b||Clear the junk out, launch one long.
mid|Assembly Line|trips|u11 i20|u7 o6|u15 i3 s|b||Same thing, one after another, forever.
short|Loose Screw|spread|u2 i7 d1 s|u6 s|uo2 o7|b||Something always comes loose.
run|Bulldozer|single|i4 u5 k|i4 u5 k|u10|u3 k|H.4|Everybody push. That's the whole play.
special|Short Circuit|split|u9 s|u6 i14|r3 w.3 l12 u4|b.5 ur7|Q.1|Even the center goes out. Defenders overheat.|quake`,
  quest: { type: 'broke', n: 5, tries: 7, title: 'Stress Test', txt: 'Break 5 tackles so Fizz can test his crash dummies.' },
  music: { bpm: 104, sc: 'min', root: 52, lead: 'saw', groove: 'industrial' },
  story: { arrive: ['rocco!yell: ROBOTS!', 'gus!happy: Robots!', 'zee!worry: ...Robots?', 'host: BEEP. That is a joke. I do not beep. I am Foreman Fizz.', 'benny: We need a rocket part. Ours is a lawnmower.', 'host: I noticed. I laughed for eleven minutes. Beat my Rovers and you may have a Booster.', 'pip: Is it safe?', 'host: Define "safe."'],
    quest: ['host: My crash dummies unionized. I need someone to be tackled for science.', 'dot!smug: Tackled? You\'d have to catch me.'], questWin: ['host: Data acquired. Conclusion: small angry child is unstoppable.', 'dot!happy: Put that on a plaque.'],
    pre: ['cap: PROBABILITY OF YOUR VICTORY: 4 PERCENT.', 'milo: That\'s higher than my math grade. Let\'s go.'], win: ['cap!sad: RECALCULATING... RECALCULATING... aw, man.', 'dad: Dad to Rocket! That booster is perfect. Whatever you do, DON\'T press the red one.', 'moose!worry: Why is every button red?'] } },

{ id: 'sogg', name: 'Sogg', sub: 'Population: Wet', arch: 'coral', planet: { t: 'ocean', a: '#1fa7c9', b: '#0d5f96', c: '#a8f0e6', r: .95 },
  pal: { sky: ['#063a63', '#0f7fa8', '#5fdbd0'], ground: '#e8d39a', path: '#f4e6bd', wall: '#ff8f7a', wall2: '#ffc46b', roof: '#d9548a', trim: '#fff1e0', glow: '#7dfff0', accent: '#7b5cff' }, time: 'under',
  grav: .7, trac: .9, field: { surf: 'sand', a: '#efdca6', b: '#e4cd90', line: '#3f8fa8', L: 70, W: 38, size: 2, shape: 'bowl', wx: 'bubbles' },
  species: 'octopus', team: { name: 'Sogg Krakens', short: 'KRAKENS', icon: 'tentacle', uni: { jersey: '#5b3fd6', pants: '#7ff0e0', sock: '#5b3fd6', shoe: '#2a1b78', glove: '#7ff0e0', helmet: '#5b3fd6', mask: '#7ff0e0', trim: '#7ff0e0', accent: '#1d1258', number: '#ffffff', style: 'zig', hstripe: 'flames' }, perk: { n: 'Eight-ish Arms', t: 'Extra hands: +12 catching.', st: { hnd: 12, spd: -3 } }, power: 'magnet', tend: { mid: 1.7 }, names: 'Inky,Barnacle,Squidge,Coral,Ripple,Whalen,Brine,Finn,Splash,Kelpie' },
  host: { name: 'Admiral Bloop', extras: ['fez'], ti: 'Admiral (Self-Appointed)' },
  shops: { gear: 'Shell Shocked|Clamantha|["bowtie"]|All gear is waterproof. It has to be. Look around.', food: 'The Soggy Biscuit|Gill Nye|["chefHat"]|Everything is soup if you wait long enough.', plays: 'Deep Thoughts|Captain Fathom|["monocle"]|A deep route? My friend, ALL our routes are deep.', style: 'Under Where?|Pearl|["glasses"]|Tentacles are in this season. And every season.' },
  gear: 'Clamshell Lid|Suction Cup Gloves|Flipper Cleats|Turtle Pads', food: 'Kelp Noodles|Bubble Tea (All Bubble)|Regular Soup', style: 'Deep End Kit|The Rowboat|Pearl Spiral', dance: 'd_row',
  part: { n: 'Bubble Window', t: 'Finally, a windshield.' },
  plays: `
deep|Trench Warfare|spread|u18 o5 u14|u12 ii8 u12|u6 uo5 u12|b||Go deeper. No, deeper.
mid|Riptide|empty|u4 i18 u5|u13 o7|o5 u10 i4 s|b||Pulls the coverage sideways, then under.
short|Undertow|stack|u4 o6|u1 i20|u6 i2 s|b||Shallow and sneaky.
run|Wave Runner|pistol|u5 k|i3 k|r9 u4 l5 u9|ur2 k|H.35|Surf the edge, cut back on the foam.
special|Release the Kraken|spread|u8 i3 u8 o9|u8 i3 u8 o9|u6 s|b.8 u7 s||Arms everywhere. Somebody will catch it.|magnet`,
  quest: { type: 'rings', n: 5, tries: 9, title: 'Bubble Toss', txt: 'Throw through 5 bubble rings.', item: 'ring' },
  music: { bpm: 96, sc: 'lyd', root: 55, lead: 'bell', groove: 'float' },
  story: { arrive: ['zee!shock: How are we breathing?', 'gus: The manual says, and I quote, "don\'t think about it."', 'host: Ahoy, dry ones! Admiral Bloop. Shake my hand. And my hand. And my hand.', 'otis: Sir, we\'re chasing a UFO.', 'host: They flew by going WHOOOSH. Or perhaps that was me. I go whoosh sometimes.', 'host: You need a window. You flew here with a hole in your ship covered by a pizza box.', 'tank!sad: It was a good pizza.'],
    quest: ['host: Our bubble rings need a throw-through. It\'s tradition. Or a chore. We forget.', 'benny!smug: Accuracy? That\'s my whole thing.'], questWin: ['host: Magnificent! The fish are weeping. You can\'t tell, but they are.'],
    pre: ['cap!smug: We\'ve got twenty arms on the field. Good luck, stick-people.', 'milo!focus: I only need two.'], win: ['cap!sad: We drop NOTHING. Except this game, apparently.', 'host: Take the Bubble Window! It is clear, strong, and only a little haunted.', 'gus: A little WHAT?'] } },

{ id: 'brrg', name: 'Brrgatory', sub: 'Bring a Sweater. Bring Two.', arch: 'igloo', planet: { t: 'ice', a: '#dff4ff', b: '#8cc8ee', c: '#ffffff', r: .9 },
  pal: { sky: ['#0f2b5c', '#3f7fc0', '#c5ecff'], ground: '#eef8ff', path: '#cfe6f7', wall: '#d8f0ff', wall2: '#9fd0f0', roof: '#7ab8e6', trim: '#ffffff', glow: '#ffcf7a', accent: '#e8495a' }, time: 'aurora',
  grav: 1, trac: .62, field: { surf: 'snow', a: '#f3faff', b: '#e3f1fb', line: '#d6403f', L: 70, W: 36, size: 2, shape: 'horseshoe', wx: 'snow' },
  species: 'yeti', team: { name: 'Brrgatory Avalanche', short: 'AVALANCHE', icon: 'flake', uni: { jersey: '#1c4fa0', pants: '#ffffff', sock: '#e8495a', shoe: '#0e2b5e', glove: '#e8495a', helmet: '#ffffff', mask: '#1c4fa0', trim: '#ffffff', accent: '#e8495a', number: '#ffffff', style: 'hoops', hstripe: 'double' }, perk: { n: 'Snowplow', t: 'Large and in charge: +8 strength, +4 defense, -4 moves.', st: { str: 8, def: 4, mov: -4 } }, power: 'freeze', tend: { run: 1.5 }, names: 'Frostin,Blizz,Slush,Sleet,Flurry,Big Drift,Gale,Nippy,Crisp,Squall' },
  host: { name: 'Granny Glacier', extras: ['scarf', 'glasses'], ti: 'Everyone\'s Granny' },
  shops: { gear: 'Cold Hard Stash|Chilly Bob|["scarf"]|These gloves have fur on the inside. And outside. It\'s my fur.', food: 'Hot Stuff, Allegedly|Cocoa Chanel|["chefHat","scarf"]|The cocoa was hot when I poured it. That was four seconds ago.', plays: 'Snow Plan|Coach Brisk|["headset"]|Step one: do not slip. There is no step two.', style: 'Yeti or Not|Flannel Frank|["beret"]|Layers! Layers! LAYERS!' },
  gear: 'Icicle Crown Helmet|Mega Mittens|Crampon Cleats|Snowbank Pads', food: 'Cocoa (Solid)|Snow Cone, Yellow-Free|Grandma\'s Stew', style: 'White-Out Kit|The Belly Slide|Frostbite Ball', dance: 'd_worm',
  part: { n: 'Anti-Freeze Tank', t: 'Tastes like blueberry. Do not taste it.' },
  plays: `
deep|Avalanche|trips|u30|u10 uo8 u12|u16 i6 u10|b||Three layers of snow come down at once.
mid|Black Ice|spread|u13 o1 d3 s|u9 i4 o10|uo4 u9 s|b||Nobody can stop. That's the idea.
short|Hot Cocoa|spread|u3 i10 s|u3 i10 s|o4 s|b||Warm, comforting, five yards.
run|Snowplow|single|i2 u6 k|i2 u6 k|l2 u10|ul1 k|H.4|Make a lane. Drive through it.
special|Cold Shoulder|pistol|u14 s|u6 uuo4 u20|u4 w.5 b|b|H.4 Q1.2|Ignore them, get the ball back, go long.|freeze`,
  quest: { type: 'gauntlet', tries: 5, title: 'Slip \'n\' Slide', txt: 'Run the ice gauntlet and reach the end zone.', n: 1 },
  music: { bpm: 92, sc: 'maj', root: 62, lead: 'bell', groove: 'sleigh' },
  story: { arrive: ['rocco!yell: I CAN\'T FEEL MY FACE!', 'pip: You weren\'t using it.', 'host: You poor hairless things. Come in, come in, wipe your feet.', 'benny: Ma\'am, have you seen a UFO?', 'host: They took my best mixing bowl in 1974. I have not let it go.', 'host: You\'ll want the Anti-Freeze Tank. My grandsons are guarding it. They\'re nine feet tall. Be nice to them.'],
    quest: ['host: Before you play on ice, you learn to run on ice. Go on. Granny\'s watching.'], questWin: ['host: You only fell most of the time! Have a scarf.', 'zee!happy: I have fourteen scarves now.'],
    pre: ['cap!angry: Granny says we have to go easy on you.', 'cap!smug: Granny is not looking.'], win: ['cap!sad: Please don\'t tell Granny we lost to kids in shorts.', 'host: I saw everything, Frostin. Dishes. All week.', 'tank: It DOES taste like blueberry.', 'gus!shock: TANK.'] } },

{ id: 'spore', name: 'Sporeos', sub: 'A Planet of Fun Guys', arch: 'shroom', planet: { t: 'swirl', a: '#8a3fb0', b: '#4f2a7a', c: '#ff8f6b', r: .8 },
  pal: { sky: ['#2a1650', '#7a3a8c', '#ff9fb0'], ground: '#5a7d3c', path: '#d9b98a', wall: '#fbeed6', wall2: '#e9cfae', roof: '#e0413a', trim: '#fff8ea', glow: '#9dff7a', accent: '#5fd0c0' }, time: 'dusk',
  grav: .95, trac: 1, field: { surf: 'moss', a: '#6f9a48', b: '#5f893c', line: '#fdf3dc', L: 72, W: 36, size: 2, shape: 'sides', wx: 'spores' },
  species: 'mushroom', team: { name: 'Sporeos Fungi', short: 'FUN GUYS', icon: 'shroom', uni: { jersey: '#2f8f7f', pants: '#fbeed6', sock: '#e0413a', shoe: '#6b3a24', glove: '#fbeed6', helmet: '#e0413a', mask: '#ffffff', trim: '#fbeed6', accent: '#174f47', number: '#fff8ea', style: 'dots' }, perk: { n: 'Grows on You', t: 'Never tired: +6 defense, +5 catching.', st: { def: 6, hnd: 5 } }, power: 'fog', tend: { short: 1.5 }, names: 'Porto,Bella,Shiitake,Morel,Truffles,Stump,Button,Enoki,Chanty,Oyster' },
  host: { name: 'Old Man Mycelium', extras: ['beard'], ti: 'Technically Everyone\'s Cousin' },
  shops: { gear: 'Cap & Gown|Toadstool Tim|["tie"]|You can\'t try on hats. We ARE hats.', food: 'Dirt Bistro|Chef Humus|["mustache"]|The dirt tonight is exceptional. Notes of dirt.', plays: 'Spore Score|Shroomsfeld|["glasses"]|What is the DEAL with zone coverage?', style: 'Fungal Fashion|Puffy|["scarf"]|You look like you could use more spots.' },
  gear: 'Toadstool Topper|Spore Grippers|Root Runners|Log Pads', food: 'Fancy Dirt|Pizza (No Mushrooms!)|Glow Broth', style: 'Polka Spot Kit|Spore Disco|Truffle Ball', dance: 'd_disco',
  part: { n: 'Glow-Spore Headlights', t: 'So we can stop hitting asteroids. As often.' },
  plays: `
deep|Puffball|split|u10 o3 u22|u10 o3 u22|u8 uui8|b||Squeeze it and it goes POOF, deep.
mid|Root System|bunch|u12 i10|u6 o9|u9 o4 s|b||Everything is connected underground.
short|Little Sprout|stack|u5 s|u4 i9|o3 uo5|b||Pops up right where you didn't look.
run|Compost|pistol|u6 k|u6 k|r4 ul5 u8|u2 k|H.4|A messy pile with something good coming out.
special|Bad Trip|diamond|u5 r12 u8|u5 l12 u8|u3 r8 uo4|b||Three backs cross. Nobody knows who anybody is.|fog`,
  quest: { type: 'stops', n: 3, tries: 5, title: 'Garden Defense', txt: 'Stop the Fungi for under 4 yards, 3 times.', max: 4 },
  music: { bpm: 100, sc: 'dor', root: 50, lead: 'flute', groove: 'funk' },
  story: { arrive: ['host: Welcome. We are all cousins. That\'s Dave. That\'s also Dave.', 'rocco: These guys seem like fun—', 'pip!angry: Don\'t.', 'rocco: —guys.', 'pip!angry: I will leave you here.', 'host: The saucer dropped its headlights bouncing off our big cap. Finders keepers. Losers football.', 'benny: Is EVERYTHING decided by football out here?', 'host: How else would you decide things?'],
    quest: ['host: Grow a defense, young ones. Plant your feet. Get it? Plant?'], questWin: ['host: Sturdy as a stump! You may call me Cousin.', 'moose!happy: Thanks, Cousin!'],
    pre: ['cap!smug: We\'ve been underground since last week. We\'re READY.', 'otis: Was that... trash talk or compost talk?'], win: ['cap!sad: You\'re not so bad. You\'ve grown on us.', 'rocco!happy: HA! See, Pip? THEY get it!', 'boss: This is Director Pringle of GOOBER. Who is flying my rocket?', 'gus!worry: Uh. Dad?', 'dad!worry: Uh. Hi, boss.'] } },

{ id: 'glaze', name: 'Glazed Prime', sub: 'Donut-Shaped, Dentist-Approved*', arch: 'candy', planet: { t: 'donut', a: '#ff8fc4', b: '#e8b06a', c: '#ffffff', r: 1 },
  pal: { sky: ['#ff9fd0', '#ffc9e4', '#fff3d9'], ground: '#ffd0e6', path: '#fff3d9', wall: '#ffe3f1', wall2: '#a8f0dc', roof: '#ff5fa2', trim: '#ffffff', glow: '#fff07a', accent: '#8a5cff' }, time: 'day',
  grav: .9, trac: .9, field: { surf: 'frosting', a: '#ffc4e0', b: '#ffb2d6', line: '#ffffff', L: 74, W: 38, size: 3, shape: 'ring', wx: 'sprinkles' },
  species: 'gummy', team: { name: 'Glazed Sugar Rush', short: 'SUGAR RUSH', icon: 'donut', uni: { jersey: '#7b3ff2', pants: '#fff0b8', sock: '#5ff0c8', shoe: '#7b3ff2', glove: '#5ff0c8', helmet: '#fff0b8', mask: '#ff5fa2', trim: '#fff0b8', accent: '#ff5fa2', number: '#ffffff', style: 'pin', hstripe: 'wide' }, perk: { n: 'Sugar High', t: 'Fast start: +9 speed, -5 defense.', st: { spd: 9, def: -5 } }, power: 'haste', tend: { deep: 1.6 }, names: 'Sprinkles,Nougat,Taffy,Jawbreaker,Fizz,Big Fudge,Caramel,Tart,Pixie,Toffee' },
  host: { name: 'Baron von Bonbon', extras: ['topHat', 'bowtie'], ti: 'Baron of Bon' },
  shops: { gear: 'Hard Candy Hardware|Peppermint Patty|["cowboy"]|Lick-resistant. We tested. We tested a LOT.', food: 'Vegetable Planet|Chef Broccolini|["chefHat"]|The only vegetables in the solar system. Please. Someone. Buy one.', plays: 'Sweet Schemes|Sir Licorice|["monocle"]|My playbook is delicious. My playbook is GONE.', style: 'Glaze of Glory|Fondant Sue|["beret"]|Less is more. More sprinkles is MORE more.' },
  gear: 'Jawbreaker Helmet|Taffy Grips|Gumdrop Spikes|Marshmallow Pads', food: 'One (1) Carrot|Kale Smoothie|Emergency Donut', style: 'Bubblegum Kit|The Sugar Crash|Sprinkle Spiral', dance: 'd_backflip',
  part: { n: 'Syrup Injector', t: 'The engine now runs on pancakes.' },
  plays: `
deep|Sugar Rush|empty|u6 o2 u28|u35|u9 i4 u18|b||Pure speed. Crash later.
mid|Jelly Filled|twins|u16 d4 s|u10 o8|uo3 u8 i3 s|b||The good part is in the middle.
short|Sprinkle Toss|bunch|u3 o8|u2 i14|u7 s|b||A little bit of everybody.
run|Rolling Pin|wing|u5 k|u5 k|l6 ul4 u8|ul2 k|H.35|Flatten everything on the left side.
special|Donut Hole|spread|u6 i5 o11 u8|u6 i5 o11 u8|u8 s|b||Everyone circles the middle. The hole is open.|haste`,
  quest: { type: 'coins', n: 14, time: 50, title: 'Sprinkle Sprint', txt: 'Grab 14 giant sprinkles before the sugar wears off.', item: 'sprinkle' },
  music: { bpm: 132, sc: 'maj', root: 64, lead: 'square', groove: 'bounce' },
  story: { arrive: ['tank!happy: I live here now.', 'dot: Tank, no.', 'tank!happy: Tell my family I live here now.', 'host: Velcome to Glazed Prime! Ze planet is a donut. Ze hole is our sewer. Do not ask.', 'benny: We\'re looking for—', 'host: Ze little grey men, ja. Zey took nothing. Zey vere counting carbs.', 'host: You vant ze Syrup Injector? Beat ze Sugar Rush! Before nap time!'],
    quest: ['host: A sprinkle truck has tipped over. Tragic! Festive! Clean it up!'], questWin: ['host: Vonderful! You have earned a cavity.'],
    pre: ['cap!happy: HIHIHI we had NINE sodas ARE YOU READY I\'M READY', 'zee!worry: Is it... vibrating?'], win: ['cap!sleepy: ...so... sleepy...', 'milo: They just all fell asleep. On the field.', 'host: Ze crash comes for us all. Take ze Injector. Shhh.'] } },

{ id: 'hotplate', name: 'Hot Plate', sub: 'Caution: Contents May Be Volcano', arch: 'volcano', planet: { t: 'lava', a: '#3a1a20', b: '#ff5a1f', c: '#ffc52e', r: .95 },
  pal: { sky: ['#1c0a14', '#6e1f1c', '#ff7a2f'], ground: '#4a2a2c', path: '#7a3a2c', wall: '#5b3336', wall2: '#8a4a3a', roof: '#2a1518', trim: '#ffb53d', glow: '#ff6a1f', accent: '#ffd23f' }, time: 'lava',
  grav: 1.1, trac: 1, field: { surf: 'ash', a: '#5a4040', b: '#4e3636', line: '#ffb53d', L: 76, W: 38, size: 3, shape: 'bowl', wx: 'embers' },
  species: 'dragon', team: { name: 'Hot Plate Magmadons', short: 'MAGMADONS', icon: 'flame', uni: { jersey: '#ff5a1f', pants: '#2a1518', sock: '#ffc52e', shoe: '#1a0c0e', glove: '#ffc52e', helmet: '#2a1518', mask: '#ffc52e', trim: '#ffc52e', accent: '#1a0c0e', number: '#ffe9a8', style: 'grad', hstripe: 'flames' }, perk: { n: 'Hot Hands', t: 'Cannons for arms: +12 arm, -4 catching.', st: { arm: 12, hnd: -4 } }, power: 'quake', tend: { deep: 2 }, names: 'Scorch,Cinder,Blaze,Ashton,Ember,Furnace,Char,Singe,Flint,Smolder' },
  host: { name: 'Auntie Igneous', extras: ['apron'], ti: 'Volcano Safety Officer' },
  shops: { gear: 'Fire Sale|Coalette|["shades"]|Everything is 50% off. Everything is also 50% on fire.', food: 'Medium Rare|Pit Boss Pete|["chefHat","mustache"]|How would you like that cooked? Trick question. It\'s cooked.', plays: 'Hot Takes|Skip Magma|["tie"]|Defense wins championships? WRONG. Next question. WRONG.', style: 'Burn Unit|Sizzle|["beret"]|That fit is FIRE. Sir. Sir, you\'re on fire.' },
  gear: 'Obsidian Lid|Oven Mitts of Power|Lava Walkers|Basalt Pads', food: 'Ghost Pepper Popsicle|Lava Cake (Real)|Smoked Smoke', style: 'Meltdown Kit|The Flex|Fireball', dance: 'd_flex',
  part: { n: 'Dragon Afterburner', t: 'It\'s a dragon sneeze in a can.' },
  plays: `
deep|Eruption|single|u12 uui6 u14|u12 uuo4 u14|b1 u6 s|b||It builds, it rumbles, it goes off.
mid|Magma Flow|spread|u8 i3 u6 i8|u14 i12|o8 u3|b||Slow, heavy, unstoppable over the middle.
short|Hot Potato|spread|o1 d1 s|o1 d1 s|u4 i4 s|b||Get rid of it! Get rid of it!
run|Tectonic|single|u6 k|u6 k|r1 u9|ur2 k|H.4|Two plates move. One of them is you.
special|Backdraft|pistol|u5 di3 l0 s|u30|u4 w.4 b|b.9 ur5 s|H.4 Q1.2|Suck them in. Then BOOM.|quake`,
  quest: { type: 'deep', n: 2, tries: 7, yards: 25, title: 'Lob the Lava', txt: 'Complete 2 passes of 25 yards or more.' },
  music: { bpm: 138, sc: 'phr', root: 45, lead: 'saw', groove: 'rock' },
  story: { arrive: ['host: STOP. Hold still. Okay. The ground is fine. For now.', 'pip!worry: For NOW?', 'host: This town has gone ZERO days without a volcano. We\'re very proud of the sign.', 'gus: The manual just says "no."', 'rocco!happy: This is the best place I have ever been.', 'host: You\'re the football children! The dragons have been stretching all week. One pulled a wing.'],
    quest: ['host: If you want respect here, throw something far. Preferably away from the gas station.', 'benny!smug: Finally. A planet that understands me.'], questWin: ['host: Beautiful arc! It only set off two alarms.'],
    pre: ['cap!angry: I eat footballs for breakfast.', 'milo: Is that why you guys never have any?'], win: ['cap!sad: ...I haven\'t cried since my egg.', 'host: The Afterburner\'s yours. Aim it AWAY from things you like.', 'boss: Children. Your rocket is out of our tracking range. Please advise.', 'benny: We\'re gonna get our ball back.', 'boss: ...What KIND of ball?'] } },

{ id: 'glitz', name: 'Glitzar', sub: 'The City That Never Naps (Except the Cats)', arch: 'neon', planet: { t: 'city', a: '#1a1040', b: '#36e6ff', c: '#ff3fd0', r: 1.05 },
  pal: { sky: ['#07041c', '#1f1050', '#7a1f8c'], ground: '#1b1638', path: '#2f2560', wall: '#2a1f5c', wall2: '#1a2a5e', roof: '#120c30', trim: '#36e6ff', glow: '#ff3fd0', accent: '#ffe93f' }, time: 'night',
  grav: 1, trac: 1.05, field: { surf: 'led', a: '#1d1548', b: '#241b58', line: '#36e6ff', L: 80, W: 38, size: 4, shape: 'bowl', wx: 'neonrain' },
  species: 'cat', team: { name: 'Glitzar Neon Strays', short: 'STRAYS', icon: 'bolt', uni: { jersey: '#140f33', pants: '#140f33', sock: '#ff3fd0', shoe: '#36e6ff', glove: '#36e6ff', helmet: '#140f33', mask: '#ff3fd0', trim: '#36e6ff', accent: '#ff3fd0', number: '#36e6ff', style: 'chev', glow: .25, hstripe: 'double' }, perk: { n: 'Nine Lives', t: 'Slippery: +10 moves, +4 speed.', st: { mov: 10, spd: 4 } }, power: 'warp', tend: { run: 1.4, special: 1.6 }, names: 'Pixel,Tuna,Vex,Glitch,Zoomie,Chonk,Hiss,Volt,Static,Purrcy' },
  host: { name: 'DJ Meowmix', extras: ['shades'], ti: 'Night Mayor' },
  shops: { gear: 'Hardwired|Socket|["shades"]|Firmware included. Warranty laughed at.', food: 'Noodle.exe|Ram N. Byte|["chefHat"]|Your ramen is buffering.', plays: 'Cheat Codes|Null_Ptr|["headset"]|You didn\'t get these from me. I\'m not even here.', style: 'Glow Up|Lumi Nessence|["beret"]|Darling, if I can\'t see you from orbit, why bother?' },
  gear: 'Holo Visor Helm|Static Cling Gloves|Hover Kicks|Circuit Pads', food: 'Neon Ramen|Laser Dumplings|Loading Screen Latte', style: 'After Dark Kit|The Moonwalk|Hologram Ball', dance: 'd_moonwalk',
  part: { n: 'GPS (Galactic Pizza Satnav)', t: 'Only knows directions to pizza places.' },
  plays: `
deep|Overclock|spread|u5 o4 u10 i6 u16|u38|uo3 u14 s|b||Push it past the safe limit.
mid|Lag Spike|trips|u7 w.4 u8 i8|u12 o8|u6 i10|b||They freeze. You don't.
short|Laser Pointer|spread|u4 i3 o7|u4 i3 o7|u5 i2 o5|b||Cats chase the dot. You throw the other way.
run|Alley Cat|split|u7 k|u7 k|l3 w.1 ur7 u9|ur1 k|H.4|Duck behind the dumpster, then go.
special|404 Not Found|spread|u6 di2 l0 d3 r9|u16 i8|r4 u2|b|X.95|Fake pass. The receiver takes it on the loop. Who has the ball?|warp`,
  quest: { type: 'survive', time: 14, tries: 4, title: 'Red Dot Special', txt: 'Hold the ball for 14 seconds without being caught.' },
  music: { bpm: 126, sc: 'min', root: 48, lead: 'saw', groove: 'synthwave' },
  story: { arrive: ['host: Yoooo, what is UP, Earthlings, it\'s ya boy DJ Meowmix, live, all night, forever.', 'zee!happy: Okay this place is COOL.', 'gus: My glasses are glowing. Why are my glasses glowing.', 'host: Ball thieves? Yeah, they came through. Parked on the sidewalk. Got a ticket. Legends.', 'host: You\'ll need Satnav. The Strays have it. They don\'t use it. They just knocked it off a table.'],
    quest: ['host: Little warm-up. You\'re the red dot. They\'re the cats. Don\'t get got.'], questWin: ['host: Fourteen seconds! Nobody\'s done that since the Great Zoomies.'],
    pre: ['cap!smug: We already won. We just haven\'t felt like it yet.', 'dot: I hate how confident they are.'], win: ['cap: I meant to do that. *licks paw*', 'host: Satnav\'s yours. It\'ll route you through every pizza joint in the galaxy.', 'tank!happy: This is the greatest day of my life.'] } },

{ id: 'hive', name: 'Hive Five', sub: 'Busy. So Very Busy.', arch: 'hive', planet: { t: 'hex', a: '#ffb81f', b: '#c9780f', c: '#fff0a0', r: .85 },
  pal: { sky: ['#ff9f1f', '#ffd061', '#fff3bf'], ground: '#e8a92a', path: '#ffdf80', wall: '#ffcb3d', wall2: '#e39a1c', roof: '#7a4a12', trim: '#fff6cf', glow: '#fff08a', accent: '#3a2412' }, time: 'day',
  grav: .92, trac: 1, field: { surf: 'comb', a: '#f2b62f', b: '#e6a722', line: '#4a2c10', L: 78, W: 40, size: 3, shape: 'ring', wx: 'pollen' },
  species: 'bee', team: { name: 'Hive Five Stingers', short: 'STINGERS', icon: 'bee', uni: { jersey: '#2b1d1a', pants: '#ffc928', sock: '#2b1d1a', shoe: '#ffc928', glove: '#2b1d1a', helmet: '#2b1d1a', mask: '#ffc928', trim: '#ffc928', accent: '#ffffff', number: '#ffc928', style: 'hoops', hstripe: 'double' }, perk: { n: 'Hive Mind', t: 'Perfectly coordinated: +9 defense, +4 catching.', st: { def: 9, hnd: 4, str: -4 } }, power: 'swarm', tend: { mid: 1.5 }, names: 'Buzz,Beatrice,Honeycutt,Nectar,Drone 7,Bumble,Waxwell,Stripe,Pollen,Zzyzx' },
  host: { name: 'Queen Beatrix', extras: ['crown'], ti: 'Her Royal Buzziness' },
  shops: { gear: 'Bee Prepared|Drone Ranger|["cowboy"]|I have eleven thousand sisters and they all work here.', food: 'Honey, I\'m Home|Combsworth|["chefHat"]|It\'s honey. On honey. With a honey reduction.', plays: 'Plan Bee|Professor Buzzword|["glasses"]|Synergize the vertical! Leverage the seam! What do I mean? Exactly.', style: 'Yellow Jacket Co.|Stella Swarm|["scarf"]|Stripes. Stripes. And for evening: stripes.' },
  gear: 'Honeycomb Helm|Nectar Grips|Six-Legged Cleats (3 pr)|Wax Armor', food: 'Honey Nut Everything|Royal Jelly Donut|Pollen Pops', style: 'Yellow Jacket Kit|The Waggle|Honey Dipper Ball', dance: 'd_floss',
  part: { n: 'Hum Drive', t: 'It hums. That\'s the drive.' },
  plays: `
deep|Beeline|trips|u38|u9 i5 u20|u15 uo6 u8|b||Shortest distance between you and six points.
mid|Waggle Dance|empty|u5 o4 i12 u4|u12 s|u8 i4 o9|b||It's how bees say "I'm open."
short|Pollinate|spread|u3 i6 u2 s|u1 i16|uo2 u4 i3 s|b||Touch every flower.
run|Swarm Left|diamond|u6 k|l5 u6 k|l4 u11|ul1 k|H.4|Three of us, one hole, no mercy.
special|Sting Operation|spread|u8 di1.5 s|u12 i8|ur4 u6 l9|b||Hook it, then lateral to anyone flying by.|swarm`,
  quest: { type: 'lats', n: 4, tries: 6, title: 'Pass the Honey', txt: 'Complete 4 laterals in a single play.' },
  music: { bpm: 144, sc: 'mix', root: 59, lead: 'square', groove: 'march' },
  story: { arrive: ['host: You have an appointment? No? You\'re late for it.', 'moose: We just need a rocket pa—', 'host: Form 6. Then Form 6B. Get it? 6 BEE? We do not laugh here. We\'re busy.', 'gus!happy: I LOVE it here.', 'host: The grey ones stole our honey dipper. They thought it was a spaceship. It flew better than theirs.', 'host: Earn the Hum Drive on the field. You have a window from 2:15 to 2:16.'],
    quest: ['host: A hive shares. Pass the ball. Then pass it again. Then again. This is called "teamwork" or "Tuesday."'], questWin: ['host: Efficient. I have promoted you to Bee.'],
    pre: ['cap: We are one mind. One heart. One cup of coffee.', 'rocco: So if I tackle one, they ALL feel it? Good.'], win: ['cap!sad: The hive is... disappointed. All forty thousand of us.', 'host: Take the Hum Drive. You are fired from Bee.', 'gus!sad: I was only Bee for an hour.'] } },

{ id: 'dune', name: 'Duneboggle', sub: 'Sand. Everywhere. Even There.', arch: 'desert', planet: { t: 'bands', a: '#e8b86a', b: '#c98a45', c: '#f6dca0', r: 1, ring: '#e9c98a' },
  pal: { sky: ['#2f9fd0', '#8fd6e0', '#ffe9b8'], ground: '#eac37a', path: '#f7dca4', wall: '#e9b876', wall2: '#c98f56', roof: '#2fa39a', trim: '#fff0cf', glow: '#ffd76a', accent: '#c8456b' }, time: 'day',
  grav: 1, trac: .8, field: { surf: 'sand', a: '#edc982', b: '#e3bb70', line: '#8f4f2a', L: 80, W: 40, size: 3, shape: 'horseshoe', wx: 'dust' },
  species: 'camel', team: { name: 'Duneboggle Mirages', short: 'MIRAGES', icon: 'pyramid', uni: { jersey: '#c8456b', pants: '#f7dca4', sock: '#2fa39a', shoe: '#6b2438', glove: '#2fa39a', helmet: '#2fa39a', mask: '#f7dca4', trim: '#f7dca4', accent: '#6b2438', number: '#fff0cf', style: 'yoke', hstripe: 'single' }, perk: { n: 'Never Thirsty', t: 'Endless legs: +6 speed, +6 strength.', st: { spd: 6, str: 6, mov: -3 } }, power: 'clone', tend: { special: 2 }, names: 'Humphrey,Dromedary Dan,Sahara,Sandy,Oasis,Caravan,Two-Hump Tony,Dusty,Mirage,Sphinxter' },
  host: { name: 'Rugsy Malarkey', extras: ['fez'], ti: 'Tour Guide, Kind Of' },
  shops: { gear: 'Tomb Raiders Outlet|Tut Uncommon|["fez"]|Cursed? No. "Pre-blessed."', food: 'Dry Heat|Sandy Claws|["chefHat"]|There\'s sand in it. There\'s sand in everything. You\'re eating sand.', plays: 'Hiero-Gridiron|Scribbles|["glasses"]|This one says: bird, eye, squiggle, touchdown.', style: 'Wrap Artist|Mumsy|["scarf"]|I do one thing. I wrap. And I do it for eternity.' },
  gear: 'Pharaoh Facemask|Linen Wraps|Dune Skimmers|Sarcophagus Pads', food: 'Sandwich (Emphasis on Sand)|Cactus Cooler|Date Night Dates', style: 'Oasis Kit|Walk Like Whoever|Scarab Ball', dance: 'd_robot',
  part: { n: 'Solar Sail (Bedsheet)', t: 'Egyptian cotton. A thousand thread count.' },
  plays: `
deep|Mirage|spread|u7 w.3 u25|u14 o1 d2 s|u6 uo8 u8|b||Is he stopping? He is not stopping.
mid|Camel Hump|twins|u8 o3 u4 i12|u11 i4 u5 s|o9|b||Up, down, up. Two humps.
short|Oasis|spread|u6 s|u6 s|u6 s|b||Three calm spots in the desert.
run|Quicksand|pistol|u6 k|u6 k|l3 ur6 u8|u1 k|H.4|They sink. You don't. Hopefully.
special|Pyramid Scheme|diamond|u12 o6|u12 o6|u8 s|b.8 u5 s||Get three friends open and they each get three friends open.|clone`,
  quest: { type: 'gauntlet', tries: 5, title: 'Tomb Sweeper', txt: 'Outrun the Mirages twice in 5 tries.', n: 2 },
  music: { bpm: 108, sc: 'har', root: 50, lead: 'pluck', groove: 'desert' },
  story: { arrive: ['host: Welcome, travelers! Buy a rug. No? Buy two rugs.', 'otis: Did you see a UFO?', 'host: I saw a UFO, a lake, and my ex-wife. Two of these were mirages.', 'milo: Which two?', 'host: ...I would rather not say.', 'host: But the bedsheet that makes ships go? Very real. The Mirages nap under it. On humps.'],
    quest: ['host: Run through the tomb! Very safe. Only a small curse. You will stub your toe later.'], questWin: ['zee: We made it! That wasn\'t so—OW. My toe.', 'host: There it is.'],
    pre: ['cap!smug: We are not actually here. This is a mirage.', 'moose: Then this won\'t hurt.'], win: ['cap!sad: That... was not a mirage.', 'host: The Sail is yours! And this rug. Please. My garage is full.'] } },

{ id: 'boo', name: 'Boo-7', sub: 'Tonight and Every Night', arch: 'haunt', planet: { t: 'swirl', a: '#4a3a78', b: '#1e1638', c: '#9affc0', r: .85 },
  pal: { sky: ['#0c0a22', '#2a2150', '#5a4a8c'], ground: '#3d4a48', path: '#6a6480', wall: '#5e4f86', wall2: '#443a66', roof: '#1f1a38', trim: '#ff9a2e', glow: '#9affc0', accent: '#ff9a2e' }, time: 'night',
  grav: .75, trac: .95, field: { surf: 'grass', a: '#46605a', b: '#3c544f', line: '#c8ffe0', L: 80, W: 38, size: 3, shape: 'sides', wx: 'fog' },
  species: 'ghost', team: { name: 'Boo-7 Haunts', short: 'HAUNTS', icon: 'ghost', uni: { jersey: '#ff8a1f', pants: '#dff4ff', sock: '#ff8a1f', shoe: '#2a2150', glove: '#dff4ff', helmet: '#2a2150', mask: '#ff8a1f', trim: '#2a2150', accent: '#2a2150', number: '#ffffff', style: 'split', hstripe: 'wide' }, perk: { n: 'Boo-st', t: 'Hard to grab: +9 moves, +5 catching, -8 strength.', st: { mov: 9, hnd: 5, str: -8 } }, power: 'ghost', tend: { mid: 1.4, lat: .3 }, names: 'Casper-ish,Boolah,Wisp,Phantom Phil,Ecto,Moan-a,Spook,Shiver,Sheet,Poltergary' },
  host: { name: 'Count Backwards', extras: ['cape', 'topHat'], ti: 'Three, Two, One' },
  shops: { gear: 'Skeleton Crew|Marrow|["topHat"]|I\'d try it on for you, but it falls straight through me.', food: 'The Boo-fet|Ghoulia Child|["chefHat"]|Tonight: ghoul-ash. I am so sorry. I had to.', plays: 'Dead Reckoning|Coach Lombardeath|["headset"]|I\'ve been coaching for 400 years. Winning record: 1 season.', style: 'Sheet Happens|Tulle Late|["bowtie"]|It\'s a sheet. With holes. It is TIMELESS.' },
  gear: 'Jack-o\'-Helmet|Phantom Fingers|Tiptoe Cleats|Coffin Pads', food: 'Ghoul-ash|I Scream Sundae|Boo-berry Pie', style: 'Trick-or-Treat Kit|The Thriller-ish|Ghost Ball', dance: 'd_disco',
  part: { n: 'Ecto-Fuel', t: 'Glows green. Whispers your name.' },
  plays: `
deep|Things That Go Bump|spread|u16 ui4 u14|u40|uo3 u6 s|b||Don't look behind you. Look WAY behind you.
mid|Trapdoor|stack|u15 s|u10 i14|u7 o9|b||The middle of the field just opens up.
short|Peek-a-Boo|bunch|u3 i4 o6|u6 i6 s|uo3 o6|b||Hide behind a friend. Pop out. Boo.
run|Graveyard Shift|wing|u6 k|u6 k|l7 d1 ul4 u9|l2 u2 k|H.4|Quiet, late, and going left.
special|Possession|split|u5 k|u13 i10|l3 u1 s|b|H.5 Q1.1 X1.7|Hand it, pitch it, pitch it again. Who's got it? WHO'S GOT IT?|ghost`,
  quest: { type: 'picks', n: 2, tries: 8, title: 'Séance Fiction', txt: 'Swat or intercept 2 ghostly passes.' },
  music: { bpm: 90, sc: 'har', root: 47, lead: 'theremin', groove: 'spooky' },
  story: { arrive: ['host: Velcome to Boo-7. Five... four... three... two... one...', 'pip: What happens at one?', 'host: I don\'t know. Nobody has ever stayed.', 'moose!worry: I\'m not scared. YOU\'RE scared. Hold my hand.', 'host: The saucer took our scariest pumpkin. Now nobody screams. It\'s just... Tuesday.', 'host: Take the Ecto-Fuel, if you can catch my team. Literally. Your hands go through them sometimes.'],
    quest: ['host: The spirits throw things. It\'s how they say hello. Kindly knock some down.'], questWin: ['host: Wonderful reflexes! You screamed the whole time, but wonderful.'],
    pre: ['cap: OooOOoo... go team... OooOOoo...', 'otis: I\'ve got chills. It\'s 40 degrees out here.'], win: ['cap!sad: We\'re dead tired. Get it? Because—', 'pip!happy: Okay. THAT one was good.', 'host: Farewell! Three... two... one... huh. Still nothing.'] } },

{ id: 'cumulo', name: 'Cumulon', sub: 'Watch Your Step (There Isn\'t One)', arch: 'cloud', planet: { t: 'cloud', a: '#ffffff', b: '#a8d8ff', c: '#ffe3f0', r: 1.05 },
  pal: { sky: ['#4fa8ff', '#a8dcff', '#fff0f6'], ground: '#ffffff', path: '#ffeef6', wall: '#ffffff', wall2: '#d8ecff', roof: '#7ec0ff', trim: '#ffd76a', glow: '#fff3b0', accent: '#ff9ac0' }, time: 'day',
  grav: .55, trac: .95, field: { surf: 'cloud', a: '#fbfdff', b: '#eaf5ff', line: '#5fa8ea', L: 82, W: 42, size: 4, shape: 'ring', wx: 'feathers' },
  species: 'bird', team: { name: 'Cumulon Flock', short: 'FLOCK', icon: 'feather', uni: { jersey: '#2f7fe0', pants: '#ffffff', sock: '#ffd23f', shoe: '#1b4f96', glove: '#ffd23f', helmet: '#ffffff', mask: '#2f7fe0', trim: '#ffffff', accent: '#ffd23f', number: '#ffffff', style: 'chev', hstripe: 'single' }, perk: { n: 'Air Superiority', t: 'Up is their thing: +8 speed, +7 catching, -6 strength.', st: { spd: 8, hnd: 7, str: -6 } }, power: 'magnet', tend: { deep: 2.2 }, names: 'Wingston,Eggbert,Swoop,Beakman,Robin,Big Bird-ish,Talon,Chirp,Dive Bomb,Hoot' },
  host: { name: 'Captain Featherstone', extras: ['headset'], ti: 'Air Traffic Everything' },
  shops: { gear: 'Pillow Talk|Downy|["scarf"]|Everything is soft. Our helmets are pillows. We lose a lot of players.', food: 'Early Bird Special|Worm Burger Wendy|["chefHat"]|Worms? No! No no no. "Sky noodles."', plays: 'Wing It|Coach Peck|["glasses"]|My strategy is right there in the store name.', style: 'Fine Feathers|Plume|["beret"]|I molted this morning and I\'m thriving.' },
  gear: 'Nimbus Lid|Talon Gloves|Cloud Hoppers|Down-Filled Pads', food: 'Sky Noodles|Birdseed Brittle|Cloud Fluff', style: 'Silver Lining Kit|The Funky Chicken|Featherweight Ball', dance: 'd_chicken',
  part: { n: 'Real, Actual Wings', t: 'The rocket did not have wings until now. Huh.' },
  plays: `
deep|Free Bird|spread|u20 o4 u12|u20 o4 u12|uo3 u16|b||Play it one more time.
mid|Flying V|trips|u13 i7 s|u9 i9|u16 o6|b||Every good flock has a shape.
short|Peck Order|spread|u5 i2 s|u5 i2 s|o3 u3 s|b||Little pecks. All day.
run|Migration|pistol|u6 k|i4 u4 k|r10 ur5 u6|r2 u1 k|H.35|South for the winter. East for the first down.
special|Nest Egg|single|u10 uui8 u10|b|b|b.6 u9 s||Save, save, save... then spend it ALL.|magnet`,
  quest: { type: 'rings', n: 6, tries: 10, title: 'Hoop Dreams', txt: 'Thread 6 cloud rings with the football.', item: 'ring' },
  music: { bpm: 110, sc: 'lyd', root: 62, lead: 'flute', groove: 'float' },
  story: { arrive: ['host: Rocket on final approach, you are cleared to land on that cloud. Not that cloud. NOT that cloud.', 'milo!worry: What\'s wrong with that cloud?', 'host: That\'s Kevin.', 'benny: Sorry, Kevin.', 'host: The UFO\'s flight plan says "Outer Rim." It also says "none of your beakswax."', 'host: You\'re flying a tube with no wings, kids. As a bird, I\'m offended.'],
    quest: ['host: Before you play in the sky, thread the rings. Gravity is more of a suggestion up here.'], questWin: ['host: Smooth as a baby\'s beak!'],
    pre: ['cap!smug: The sky is ours. The ground is also ours. There isn\'t any ground.', 'zee!focus: Race you.'], win: ['cap!sad: Plucked. We got plucked.', 'host: Bolt these wings on. LEFT wing goes on the LEFT.', 'moose: ...Which left?'] } },
];
