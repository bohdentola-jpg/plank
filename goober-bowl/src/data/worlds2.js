// The galaxy, part 2.
export const W2 = [
{ id: 'tick', name: 'Tickton', sub: 'You\'re Late', arch: 'clock', planet: { t: 'gear', a: '#c9923a', b: '#6b4420', c: '#ffe0a0', r: .95 },
  pal: { sky: ['#3a2a3c', '#8a5a4a', '#ffcf8a'], ground: '#8a6a48', path: '#c9a26a', wall: '#a8703c', wall2: '#5f7f7a', roof: '#4a3224', trim: '#ffd27a', glow: '#ffb54a', accent: '#3fa39a' }, time: 'dusk',
  grav: 1, trac: 1, field: { surf: 'brass', a: '#a98048', b: '#9a7240', line: '#fff0c8', L: 82, W: 38, size: 4, shape: 'bowl', wx: 'steam' },
  species: 'windup', team: { name: 'Tickton Overtimers', short: 'OVERTIMERS', icon: 'key', uni: { jersey: '#2f7a72', pants: '#f2ddb0', sock: '#7a3a22', shoe: '#3a2418', glove: '#7a3a22', helmet: '#7a3a22', mask: '#ffd27a', trim: '#ffd27a', accent: '#1d3f3a', number: '#ffe9b8', style: 'side', hstripe: 'double' }, perk: { n: 'Like Clockwork', t: 'Precise throws, precise blocks: +8 arm, +6 strength.', st: { arm: 8, str: 6, mov: -4 } }, power: 'freeze', tend: { short: 1.7 }, names: 'Tock,Cuckoo,Minuteman,Second Hand,Sprocket,Big Ben-jamin,Pendulum,Alarm,Snooze,Quartz' },
  host: { name: 'Madame Quarter-Past', extras: ['topHat', 'monocle'], ti: 'Keeper of the Time' },
  shops: { gear: 'Cogsworth & Daughter|Daughter|["propCap"]|Cogsworth\'s on lunch. He\'s been on lunch since 1880.', food: 'Second Helpings|Tick Fil-A-Bit|["chefHat"]|Your order will be ready in exactly NOW.', plays: 'Two-Minute Drill|Coach Snooze|["glasses"]|Five more minutes... then I\'ll teach you a play.', style: 'Just in Time|Velvet Hours|["bowtie"]|Vintage! Everything here is vintage. We ran out of new.' },
  gear: 'Cuckoo Helmet|Clockhand Gloves|Spring-Heel Boots|Boiler Pads', food: 'Three O\'Clock Tea|Minute Rice, Obviously|Leftovers from Tomorrow', style: 'Steam-Powered Kit|The Wind-Up|Clockwork Ball', dance: 'd_robot',
  part: { n: 'Time-Release Valve', t: 'We leave Tuesday. We arrive Monday.' },
  plays: `
deep|Eleventh Hour|spread|u11 w.3 u28|u11 ui7 u16|o6 u2|b||Right when they stop believing, it happens.
mid|Grandfather Clock|empty|u12 i16|u12 i16|u6 o5 u6|b||Swings one way, then the other.
short|Tick Tock|bunch|u4 i5|u4 o5|u7 s|b||Tick: left. Tock: right.
run|Wound Up|single|u6 k|u6 k|r3 l6 ul3 u9|u1 k|H.45|Winds up right. Unwinds left.
special|Overtime|pistol|u10 o5 u15|u6 s|u4 w.4 b|b.9 uo6|H.45 Q1.3|One more second. One MORE second. Okay, NOW.|freeze`,
  quest: { type: 'drive', yards: 40, tries: 3, title: 'Two-Minute Warning', txt: 'Score a touchdown from 40 yards out. You get 3 tries.' },
  music: { bpm: 120, sc: 'min', root: 55, lead: 'bell', groove: 'clock' },
  story: { arrive: ['host: You are eleven minutes late.', 'gus!worry: Late for WHAT?', 'host: I will tell you in eleven minutes.', 'zee: Did a UFO come through here?', 'host: At 4:07. They asked for "the time." So I gave them SOME. That is why Wednesday is missing.', 'host: Defeat the Overtimers and I shall give you the Valve. The match begins... three minutes ago.'],
    quest: ['host: Demonstrate urgency! Forty yards! One touchdown! Stop breathing so slowly!'], questWin: ['host: Punctual. I may cry at 5:15.'],
    pre: ['cap: TICK. TOCK. TICK. YOU LOSE.', 'dot: That\'s not how that goes.'], win: ['cap!sad: we... have... wound... down...', 'host: Somebody turn his key. And take the Valve, children. You\'re early for once.', 'benny: Wait. If it\'s Monday, does that mean we have school?', 'pip!shock: FLY. FLY THE SHIP.'] } },

{ id: 'jura', name: 'Jurasska', sub: '65 Million Years of Undefeated', arch: 'jungle', planet: { t: 'jungle', a: '#3f9a4a', b: '#1f5f3a', c: '#e8d27a', r: 1.1 },
  pal: { sky: ['#2f8fae', '#8fe0c0', '#fff0b0'], ground: '#5fa04a', path: '#c9a468', wall: '#8a6a42', wall2: '#e8dcc0', roof: '#3f8a3f', trim: '#fff3d6', glow: '#ffb53d', accent: '#e8663c' }, time: 'day',
  grav: 1.1, trac: .95, field: { surf: 'jungle', a: '#58a848', b: '#4c9a3f', line: '#fff6dc', L: 86, W: 40, size: 4, shape: 'horseshoe', wx: 'leaves' },
  species: 'dino', team: { name: 'Jurasska Rexes', short: 'REXES', icon: 'bone', uni: { jersey: '#8a2f1f', pants: '#f0e3b8', sock: '#8a2f1f', shoe: '#3a1a12', glove: '#f0e3b8', helmet: '#f0e3b8', mask: '#8a2f1f', trim: '#f0e3b8', accent: '#3a1a12', number: '#f0e3b8', style: 'zig', hstripe: 'wide' }, perk: { n: 'Apex Predators', t: 'Terrifying, except the arms: +12 strength, +6 speed, -10 catching.', st: { str: 12, spd: 6, hnd: -10 } }, power: 'giant', tend: { run: 2.2 }, names: 'Rexford,Steggy,Tri-Sarah,Raptor Ray,Dina,Bronto Bill,Chomp,Spike,Fossil,Ptero Pete' },
  host: { name: 'Ranger Steg', extras: ['cowboy'], ti: 'Park Ranger, No Relation to the Movie' },
  shops: { gear: 'Bone to Pick|Fibula|["cowboy"]|All our gear is naturally sourced. From the ground. From grandpa.', food: 'Meat-iorite|Grillasaurus|["chefHat"]|Do NOT say the M-word. We don\'t joke about meteorites here.', plays: 'Old School|Professor Fossil|["glasses"]|Back in my day the football was a ROCK. And we were GRATEFUL.', style: 'Saur Loser Fashion|Dinah Mite|["scarf"]|Sleeves? Honey, look at these arms. We don\'t do sleeves.' },
  gear: 'Skull Helmet|Raptor Claws|Stompers|Rib Cage Pads', food: 'Bronto Ribs|Trail Mix (Whole Trail)|Egg, Do Not Ask Whose', style: 'Extinction Kit|Tiny Arm Flex|Fossil Football', dance: 'd_flex',
  part: { n: 'Amber Power Core', t: 'There\'s a mosquito in it. He\'s the captain now.' },
  plays: `
deep|Meteor Shower|spread|u40|u14 uui8 u10|uo3 u20|b||The one thing dinosaurs fear most.
mid|Raptor Pack|trips|u12 i14|u6 i6 u8|u10 o10|b||Clever girls run in groups.
short|Tar Pit|spread|u4 s|u4 s|o4 u2 s|b||Get them stuck. Take five yards. Repeat.
run|Stampede|diamond|u5 k|u5 k|u13|u4 k|H.4|Everybody. Forward. LOUD.
special|Jurassic Fork|split|u10 di2 s|u16 o8|r3 ul5 u9 o4|b||Hook it, pitch it, stomp it.|giant`,
  quest: { type: 'broke', n: 7, tries: 8, title: 'Dino-Might', txt: 'Break 7 tackles against very large lizards.' },
  music: { bpm: 100, sc: 'min', root: 43, lead: 'brass', groove: 'tribal' },
  story: { arrive: ['rocco!yell: DINOSAURS! DINOSAURS! DINOSAURS!', 'gus!shock: DINOSAURS! DINOSAURS!', 'pip!happy: ...okay, yeah. Dinosaurs!', 'host: Settle down. Don\'t run. Don\'t scream. Don\'t mention the big rock that fell that time.', 'tank: Like... a meteori—', 'host!shock: WE DON\'T SAY IT.', 'host: Little grey fellas landed in the egg patch. Took one look at the eggs and said "ours is better." Weird, right?', 'benny: Ours... is better?'],
    quest: ['host: If you\'re gonna play Rexes, learn to bounce off \'em. Think of it as a hug with teeth.'], questWin: ['host: Well I\'ll be! Not even one bite mark.'],
    pre: ['cap!angry: RAAAAWR.', 'zee: He can\'t reach his chin strap.', 'cap!sad: rawr...'], win: ['cap!sad: If only we could\'ve reached one more...', 'host: Take the Amber Core, but be nice to Gerald. He\'s the mosquito.', 'milo: "Ours is better"... they think our ball is an EGG?', 'benny!shock: Oh no.'] } },

{ id: 'book', name: 'Bookwurm', sub: 'Shhhhhhhh', arch: 'library', planet: { t: 'bands', a: '#8a4a34', b: '#e9d8b0', c: '#3f6a8a', r: .85 },
  pal: { sky: ['#2b2340', '#6a4a6a', '#f0c89a'], ground: '#b98a5a', path: '#efe0bd', wall: '#a84a3a', wall2: '#3f6f8f', roof: '#efe0bd', trim: '#ffe9b0', glow: '#ffdf8a', accent: '#5f9a4a' }, time: 'dusk',
  grav: 1, trac: 1, field: { surf: 'paper', a: '#f2e6c8', b: '#eadcb8', line: '#3f6f8f', L: 84, W: 38, size: 3, shape: 'sides', wx: 'pages' },
  species: 'worm', team: { name: 'Bookwurm Scholars', short: 'SCHOLARS', icon: 'book', uni: { jersey: '#7a1f2f', pants: '#ecd9a8', sock: '#7a1f2f', shoe: '#2f1a18', glove: '#ecd9a8', helmet: '#7a1f2f', mask: '#ecd9a8', trim: '#ecd9a8', accent: '#26324f', number: '#fff3d2', style: 'suit', hstripe: 'single' }, perk: { n: 'Did the Reading', t: 'They study you: +12 defense. They guess your runs.', st: { def: 12, spd: -3 }, reads: true }, power: 'fog', tend: { mid: 1.8 }, names: 'Paige,Chapter,Dewey,Spine,Footnote,Tome,Margin,Quill,Index,Foreword' },
  host: { name: 'Librarian Hush', extras: ['beret'], ti: 'Head Librarian' },
  shops: { gear: 'Hardcover Sports|Dusty Jacket|["tie"]|*whispering* This helmet is on SALE. *whispering louder* SALE.', food: 'Food for Thought|Chef Thesaurus|["chefHat"]|It\'s delicious, scrumptious, toothsome, palatable...', plays: 'The Playwright|William Shakespike|["scarf"]|To blitz, or not to blitz? Blitz. Definitely blitz.', style: 'Fashion Section|Ann Thology|["glasses"]|Aisle seven. Between "Farming" and "Fatigue."' },
  gear: 'Hardcover Helmet|Page Turner Gloves|Footnotes|Encyclopedia Pads', food: 'Alphabet Soup|Cliff\'s Notes (Crackers)|Brain Food', style: 'First Edition Kit|The Quiet Celebration|Bestseller Ball', dance: 'd_moonwalk',
  part: { n: 'Instruction Manual, Vol. 2', t: 'Turns out we have been flying backwards.' },
  plays: `
deep|Plot Twist|spread|u13 i4 uuo4 u20|u8 o3 uui4 u20|o7 u2|b||You thought it was a post. It was the butler.
mid|Cliffhanger|twins|u14 o1 d3 s|u8 i14|u4 o8|b||Right at the edge, then... to be continued.
short|Footnotes|bunch|u4 o6¹|u2 i12|u5 i2 s|b||Small, but very important.
run|Chapter One|single|u5 k|u5 k|l1.5 u10|ul1 k|H.4|A strong opening.
special|Double Entendre|pistol|u8 i6|u22 i6|r6 u1 w.5 s|b.8 u5 s|H.4 Q1.4|Means one thing. Also means another thing.|fog`.replace('¹', ''),
  quest: { type: 'catch', n: 5, tries: 8, title: 'Reading Comprehension', txt: 'They read you like a book. Complete 5 passes anyway.' },
  music: { bpm: 88, sc: 'dor', root: 57, lead: 'pluck', groove: 'jazz' },
  story: { arrive: ['host: Shhhh.', 'rocco: WHAT?', 'host!angry: SHHHHHHHHHH.', 'rocco: OH. SORRY.', 'gus: *whispers* Do you have anything on UFOs that steal footballs?', 'host: Aisle nine. "Abductors: A Lonely People." They visit worlds, collect oval objects, and attempt to HATCH them.', 'pip: They\'re trying to hatch our football.', 'benny!sad: It must be so confused.'],
    quest: ['host: My scholars have read your entire season. Prove you have a second chapter.'], questWin: ['host: A gripping narrative. Four stars. The middle dragged.'],
    pre: ['cap!smug: I\'ve read ahead. You lose on page 40.', 'dot: Then we\'ll rip out page 40.', 'cap!shock: *GASP*'], win: ['cap!sad: An unreliable narrator... ME...', 'host: Take Volume Two. It is due back in three weeks. I WILL find you.', 'moose: I believe her.'] } },

{ id: 'disco', name: 'Discotron', sub: 'Funk Has No Curfew', arch: 'disco', planet: { t: 'disco', a: '#c9cff0', b: '#ff5fd0', c: '#ffe93f', r: 1 },
  pal: { sky: ['#1a0838', '#6a1f8a', '#ff6a5f'], ground: '#3a1f5c', path: '#ff8a3c', wall: '#ff7a3c', wall2: '#8a3fd0', roof: '#ffd23f', trim: '#ffe9c0', glow: '#ff5fd0', accent: '#3fe0d0' }, time: 'night',
  grav: .95, trac: 1.05, field: { surf: 'dance', a: '#5a2a8a', b: '#8a3a9a', line: '#ffffff', L: 84, W: 40, size: 4, shape: 'ring', wx: 'glitter' },
  species: 'funk', team: { name: 'Discotron Groove', short: 'GROOVE', icon: 'disco', uni: { jersey: '#ff8a1f', pants: '#8a3fd0', sock: '#ffe93f', shoe: '#ffe93f', glove: '#ffe93f', helmet: '#ff8a1f', mask: '#ffe93f', trim: '#ffe93f', accent: '#4a1f7a', number: '#ffffff', style: 'chev', hstripe: 'flames', glow: .1 }, perk: { n: 'Rhythm Section', t: 'Impossible to square up: +13 moves.', st: { mov: 13, def: -4 } }, power: 'haste', tend: { special: 2, lat: .4 }, names: 'Groovy,Boogie,Sly,Bootsy-ish,Funkmaster,Velvet,Platform,Shimmy,Hustle,Bassline' },
  host: { name: 'Mama Funkadelia', extras: [], ti: 'High Priestess of Boogie' },
  shops: { gear: 'Platform Nine-ish|Heel Turner|["shades"]|These cleats have goldfish in the heels. Feed \'em Tuesdays.', food: 'Soul Food (For Soles)|Gravy Jones|["chefHat"]|Don\'t say you want mashed potatoes unless you\'re ready to DO the mashed potato.', plays: 'The B-Side|Vinyl Richie|["headset"]|Side A is a run. Flip it over. Side B, baby? Flea flicker.', style: 'Sequin Events|Disco Inferna|["scarf"]|You call that a collar? I have collars you can LAND on.' },
  gear: 'Mirrorball Helmet|Jazz Hands|Platform Cleats|Bell-Bottom Pads', food: 'Mashed Potato (The Food)|Funky Chicken Sandwich|Gravy Boat (Full Size)', style: 'Saturday Fever Kit|The Hustle|Mirrorball Ball', dance: 'd_disco',
  part: { n: 'Hyperspace Turntable', t: 'Scratch it to skip a galaxy.' },
  plays: `
deep|Stayin' Alive|spread|u10 o4 u8 i4 u12|u36|uo4 u5 s|b||Strut first. Then sprint.
mid|The Hustle|empty|u5 i10 u4 o4|u11 i10|u10 o7|b||Step, step, turn, clap, first down.
short|Electric Slide|spread|i12|i12|o7 u1|b||To the left. To the left. To the right.
run|Moonwalk|pistol|u6 k|u6 k|d1.5 r6 uur5 u5|ur1 k|H.35|Goes backwards. On PURPOSE.
special|Soul Train|split|u5 di3 r14 u9|u10 s|r3 u1 k|b|X1.2|A big ol' line, and everybody takes a turn.|haste`,
  quest: { type: 'broke', n: 8, tries: 8, title: 'Dance-Off', txt: 'Juke, spin and hurdle past 8 tacklers.' },
  music: { bpm: 116, sc: 'dor', root: 45, lead: 'brass', groove: 'disco' },
  story: { arrive: ['host: Can you dig it?', 'moose: Dig what?', 'host: Can you DIG it?', 'gus: The manual doesn\'t say what to dig.', 'host: Mmm. No groove. I see clouds in your hips, child.', 'host: Those grey fellas came here once. Stood in the corner. Held their drinks with two hands. Saddest thing I ever saw.', 'host: Win the dance-off that is FOOTBALL and the Turntable is yours, baby.'],
    quest: ['host: Football is dancing with consequences. Show me your steps.', 'milo!worry: I only know one step. It\'s "stand."'], questWin: ['host: OW! Milo\'s got the FUNK!', 'milo!happy: Is it contagious?'],
    pre: ['cap!smug: We\'re gonna do it to you in the END ZONE.', 'zee: Do what?', 'cap: The HUSTLE, baby.'], win: ['cap: You beat us. But you did it with STYLE. So really, we both won. But you more.', 'host: Take the Turntable. And take this advice: never trust a planet with no bass.'] } },

{ id: 'garden', name: 'Gardenia', sub: 'Everything Is Growing. Everything Is Hungry.', arch: 'garden', planet: { t: 'flower', a: '#7fd06a', b: '#ff8fb8', c: '#fff3c0', r: .95 },
  pal: { sky: ['#5fb8e8', '#c0ecd8', '#fff4d0'], ground: '#79bf52', path: '#d9b48a', wall: '#c9764a', wall2: '#e9a070', roof: '#5fae4f', trim: '#fff8e0', glow: '#fff08a', accent: '#ff5f9a' }, time: 'day',
  grav: .95, trac: .95, field: { surf: 'garden', a: '#72c24f', b: '#64b344', line: '#fffbe8', L: 86, W: 42, size: 4, shape: 'bowl', wx: 'petals' },
  species: 'plant', team: { name: 'Gardenia Snapdragons', short: 'SNAPDRAGONS', icon: 'flower', uni: { jersey: '#ff5f9a', pants: '#3f8a3f', sock: '#ffd84d', shoe: '#2a5a2a', glove: '#ffd84d', helmet: '#3f8a3f', mask: '#ffd84d', trim: '#ffd84d', accent: '#7a1f4a', number: '#ffffff', style: 'yoke' }, perk: { n: 'Snap!', t: 'They bite at everything: +8 defense, +8 catching, -5 speed.', st: { def: 8, hnd: 8, spd: -5 } }, power: 'swarm', tend: { mid: 1.6 }, names: 'Petunia,Venus,Basil,Thorne,Bud,Rosemary,Ivy,Thistle,Sprout,Audrey-ish' },
  host: { name: 'Grandpa Compost', extras: ['cowboy', 'mustache'], ti: 'Head Gardener' },
  shops: { gear: 'Pot Luck|Terra Cotta|["cowboy"]|Everything\'s a pot. That helmet? Pot. Those pads? Two pots.', food: 'Fertile Crescent Rolls|Chef Mulch|["chefHat"]|We serve sunlight. By the slice.', plays: 'Root Cause|Coach Perennial|["headset"]|I come back every year. EVERY. YEAR.', style: 'Bloomingdales-ish|Flora Fauna|["scarf"]|Florals? For spring? On a plant? Groundbreaking. Literally.' },
  gear: 'Flowerpot Helmet|Thorn Grips|Root Boots|Trellis Pads', food: 'Slice of Sunlight|Miracle Grow-la|Bug Buffet', style: 'Full Bloom Kit|The Sway|Seed Pod Ball', dance: 'd_floss',
  part: { n: 'Vine Cables', t: 'They grow back. They also hug.' },
  plays: `
deep|Growth Spurt|spread|u4 s|u7 o3 u28|u12 uo5 u10|b||Slow, slow, slow, WHOA.
mid|Crop Circles|twins|u9 i6 d2 o6|u13 o7|u5 i8|b||Loops the zone until it's dizzy.
short|Weed Whacker|spread|u2 i15|u5 i12|o6 s|b||Low, fast, and spinning.
run|Beanstalk|single|u6 k|u6 k|u12|ul1 k|H.4|Straight up. All the way up.
special|Venus Fly Trap|bunch|u8 i4 s|u18 o6|dl4 s|b.6 uo6 s||Look delicious. Wait for them to land. SNAP.|swarm`,
  quest: { type: 'stops', n: 4, tries: 6, title: 'Pest Control', txt: 'Hold them to under 4 yards on 4 plays.', max: 4 },
  music: { bpm: 104, sc: 'maj', root: 65, lead: 'flute', groove: 'bounce' },
  story: { arrive: ['host: Don\'t stand still too long. You\'ll get watered.', 'otis!shock: That flower just sniffed ME.', 'host: That\'s Petunia. She\'s a hugger. And a biter. A hugger-biter.', 'host: Them grey boys tried to plant their egg here. Sat on it three days. Sang to it.', 'benny!sad: They SANG to our football?', 'host: "Hush Little Baby." Real pretty, actually.'],
    quest: ['host: Got a pest problem. Big ones. In shoulder pads. Keep \'em off my tomatoes.'], questWin: ['host: Not one squashed squash! Bless you.'],
    pre: ['cap!smug: You smell like lunch.', 'tank: So do you. You\'re a salad.'], win: ['cap!sad: Leaf us alone...', 'pip: I\'ll allow it.', 'host: Take the Vine Cables. Water \'em weekly. Tell \'em they\'re handsome.'] } },

{ id: 'paper', name: 'Paperweight', sub: 'Please Take a Number', arch: 'office', planet: { t: 'cube', a: '#d9b27a', b: '#a87f4a', c: '#ffffff', r: .8 },
  pal: { sky: ['#8a9aa8', '#c4ced6', '#eef0ea'], ground: '#b8bfc4', path: '#dfe3e6', wall: '#d3a56c', wall2: '#f2efe6', roof: '#8a6a42', trim: '#ffffff', glow: '#d8f0ff', accent: '#c0392b' }, time: 'day',
  grav: 1.05, trac: 1, field: { surf: 'carpet', a: '#7f93a3', b: '#788b9b', line: '#ffffff', L: 88, W: 38, size: 3, shape: 'sides', wx: 'pages' },
  species: 'box', team: { name: 'Paperweight Auditors', short: 'AUDITORS', icon: 'stamp', uni: { jersey: '#f2efe6', pants: '#3f4a5a', sock: '#2f3742', shoe: '#1c2128', glove: '#c0392b', helmet: '#d3a56c', mask: '#8a6a42', trim: '#c0392b', accent: '#2f3742', number: '#2f3742', style: 'suit' }, perk: { n: 'By the Book', t: 'No mistakes, ever: +8 catching, +8 arm, -4 moves.', st: { hnd: 8, arm: 8, mov: -4 } }, power: 'freeze', tend: { short: 2 }, names: 'Bill Folder,Carl Board,Staples,Memo,Invoice,Paul Pallet,Ledger,Sue Pervisor,Toner,Gary' },
  host: { name: 'Middle Manager Doug', extras: [], ti: 'Middle Manager' },
  shops: { gear: 'Supply Closet B|Tupper Ware|["bowtie"]|I\'ll need that request in triplicate. And a compliment.', food: 'The Break Room|Karen from Accounts|["glasses"]|Somebody ate my yogurt. We\'re not serving until I know who.', plays: 'Best Practices|Consultant Chad|["headset"]|Let\'s circle back and run a post. Let\'s blue-sky a deep ball.', style: 'Business Casualty|Lorraine|["scarf"]|Friday is jeans day. It is never Friday.' },
  gear: 'Box Helmet (It\'s a Box)|Rubber Thumb Gloves|Sensible Cleats|Binder Pads', food: 'Someone\'s Yogurt|Birthday Sheet Cake|Coffee, Technically', style: 'Quarterly Report Kit|The Water Cooler|Red Tape Ball', dance: 'd_robot',
  part: { n: 'Launch Permit (Stamped)', t: 'We have been flying illegally this whole time.' },
  plays: `
deep|Golden Parachute|single|u12 uuo5 u10|u12 uui5 u10|b|b||Leave early, leave rich.
mid|Synergy|trips|u14 i5 s|u10 o7|u5 i9|b||Nobody can define it but it works.
short|Memo to All|spread|u4 di.5 s|u4 di.5 s|u4 di.5 s|b||Per my last pass.
run|Paper Trail|pistol|u6 k|u6 k|l2 r5 ur4 u7|r2 k|H.4|Follow the paperwork. It cuts back.
special|Hostile Takeover|wing|u4 di3 r16 u9|u8 k|l5 u2 k|b|H.5 X1.15|Reverse! The new management runs the other way.|slick`,
  quest: { type: 'kicks', n: 4, tries: 6, title: 'Inbox Zero', txt: 'Make 4 of 6 field goals into the outbox.' },
  music: { bpm: 96, sc: 'maj', root: 60, lead: 'pluck', groove: 'muzak' },
  story: { arrive: ['host: Hi. Hello. Now serving number 4.', 'benny: We\'re number 900,212.', 'host: Then you\'ll want to sit down.', 'pip: Is there ANY way to speed this up?', 'host: There\'s one form that skips the line. Form 1-TD. It has to be filled out... physically. On the field.', 'boss: This is Director Pringle. Do NOT talk to these people. We owe them eleven billion dollars in parking.'],
    quest: ['host: Four documents need to go in the outbox. The outbox is between those goalposts.', 'rocco: So kick field goals.', 'host: If you want to be crude about it.'], questWin: ['host: Filed! In the correct order! I need to sit down.'],
    pre: ['cap: We scheduled this win for Thursday.', 'moose: We\'re gonna need to reschedule. *cracks knuckles*'], win: ['cap!sad: This is going in your file.', 'host: APPROVED. *STAMP.* You may now legally be in space.', 'gus!happy: This is the best day of my life. *hugs permit*'] } },

{ id: 'crys', name: 'Crystallis', sub: 'Look, Don\'t Touch', arch: 'crystal', planet: { t: 'crystal', a: '#7ff0ea', b: '#b05cff', c: '#ffffff', r: .95 },
  pal: { sky: ['#1a1050', '#5a3fb0', '#9af0ff'], ground: '#6a5fc0', path: '#b0a8f0', wall: '#8fe8f0', wall2: '#c08aff', roof: '#5f3fd0', trim: '#ffffff', glow: '#b8fff4', accent: '#ff7ad9' }, time: 'night',
  grav: 1.15, trac: .85, field: { surf: 'crystal', a: '#7f74d8', b: '#7469cc', line: '#d8fffb', L: 88, W: 40, size: 5, shape: 'bowl', wx: 'glitter' },
  species: 'crystal', team: { name: 'Crystallis Shards', short: 'SHARDS', icon: 'gem', uni: { jersey: '#5a2fd0', pants: '#dffcff', sock: '#b05cff', shoe: '#2a1470', glove: '#dffcff', helmet: '#7ff0ea', mask: '#ffffff', trim: '#7ff0ea', accent: '#ff7ad9', number: '#dffcff', style: 'chev' }, perk: { n: 'Hardest Heads', t: 'Literal rocks: +14 strength, +4 defense, -5 speed.', st: { str: 14, def: 4, spd: -5 } }, power: 'quake', tend: { run: 1.8 }, names: 'Opal,Quartzy,Ruby,Garnet,Topaz,Boulder,Facet,Jasper,Onyx,Geode' },
  host: { name: 'Lady Amethyst', extras: ['crown'], ti: 'Extremely Fragile, Emotionally' },
  shops: { gear: 'Rock Bottom Prices|Cliff|["cowboy"]|You break it, you... are honestly very strong.', food: 'Rock Candy Kitchen|Chip|["chefHat"]|It\'s rocks. The menu is rocks. How do you want your rocks?', plays: 'Crystal Ball|Madame Prism|["scarf"]|I see... a football... in your past. Wow. That one\'s usually harder.', style: 'Cut & Clarity|Sparkle Jones|["monocle"]|You\'re a rough diamond. Emphasis on rough.' },
  gear: 'Diamond Dome|Prism Grips|Sharp Cleats (Very)|Geode Pads', food: 'Rock Candy|Gravel Bowl|Sparkling Water (Sparkling)', style: 'Prismatic Kit|Pose Like a Statue|Cut Gem Ball', dance: 'd_flex',
  part: { n: 'Prism Shield', t: 'Bounces lasers. Also makes nice rainbows.' },
  plays: `
deep|Prism|spread|u12 uuo5 u10|u12 uuo5 u10|u14 i1 u12|b||One beam goes in, three come out.
mid|Facets|empty|u14 i10|u7 o6|u10 i5 s|b||Look good from every angle.
short|Rough Cut|bunch|u3 i9|u5 o7|o2 u6 s|b||Not polished. Very effective.
run|Rockslide|wing|i3 u6 k|i3 u6 k|r4 u11|ur2 k|H.4|Gravity helps. So do the rocks.
special|Shatter|diamond|l6 u9 i4|r6 u9 i4|u5 w.3 u14|b.7 o6||One big piece becomes five small ones.|quake`,
  quest: { type: 'sack', n: 3, tries: 8, title: 'Under Pressure', txt: 'Get 3 sacks. Pressure makes diamonds.' },
  music: { bpm: 84, sc: 'lyd', root: 54, lead: 'bell', groove: 'float' },
  story: { arrive: ['host: Oh! You\'re so SOFT. How do you live like that?', 'tank: Snacks, mostly.', 'host: The Abductors came to have their egg appraised. I said, "It\'s a pig." They said, "It\'s a MIRACLE."', 'pip: Technically footballs are cowhide now.', 'host: They cried crystal tears. I kept them. Aren\'t they pretty?', 'host: You are near their territory. You will want the Prism Shield. You\'ll have to break my team first. Gently.'],
    quest: ['host: Pressure makes diamonds, darlings. Apply some.', 'moose!happy: I\'ve been waiting my whole life for someone to say that.'], questWin: ['host: Exquisite violence. Ten out of ten.'],
    pre: ['cap: We are ten thousand years old. We have never blinked.', 'otis: That sounds dry.'], win: ['cap!sad: I think I\'m chipped.', 'host: You shine, little soft ones. The Shield is yours.', 'zee!happy: I\'m gonna need a bigger backpack.'] } },

{ id: 'swamp', name: 'Swampton', sub: 'Smells Like Home (If You\'re From Here)', arch: 'swamp', planet: { t: 'swirl', a: '#6a8a3f', b: '#3a4f2a', c: '#c9d06a', r: .9 },
  pal: { sky: ['#2f3f3a', '#6f8a5a', '#e0d890'], ground: '#5a6a34', path: '#8a7448', wall: '#8f7048', wall2: '#6f5a3c', roof: '#5f7a44', trim: '#e9dca8', glow: '#d8ff6a', accent: '#e0823c' }, time: 'dusk',
  grav: 1, trac: .72, field: { surf: 'mud', a: '#7a6a3f', b: '#6f6038', line: '#f0e8c0', L: 86, W: 40, size: 3, shape: 'horseshoe', wx: 'fireflies' },
  species: 'frog', team: { name: 'Swampton Croakers', short: 'CROAKERS', icon: 'frog', uni: { jersey: '#e0823c', pants: '#3f5a2a', sock: '#f0e8c0', shoe: '#2a3a1c', glove: '#f0e8c0', helmet: '#3f5a2a', mask: '#e0823c', trim: '#f0e8c0', accent: '#2a3a1c', number: '#f0e8c0', style: 'side', hstripe: 'double' }, perk: { n: 'Hops', t: 'Ridiculous vertical: +8 catching, +8 moves.', st: { hnd: 8, mov: 8, str: -3 } }, power: 'slick', tend: { deep: 1.5, special: 1.5 }, names: 'Croaky,Ribbert,Lily Pad,Hopkins,Toadrick,Big Bog,Bullfrog,Slick,Tad,Gulp' },
  host: { name: 'Bayou Boudreaux', extras: ['cowboy'], ti: 'Ferry Captain & Part-Time Dentist' },
  shops: { gear: 'Mud Puddle Outfitters|Cousin Gunk|["cowboy"]|Waterproof, mudproof, gator-resistant. Resistant ain\'t proof.', food: 'Gumbo Jumbo|Mawmaw Ribbit|["chefHat"]|What\'s in it? Baby, what\'s NOT in it.', plays: 'Bog Standard|Coach Croak|["headset"]|Ribbit. ...Sorry. Frog in my throat. My whole life.', style: 'Bog & Tackle|Slimantha|["scarf"]|It\'s called "moisturized." Look it up.' },
  gear: 'Lily Lid|Sticky Tongue Gloves|Mud Stompers|Gator-ish Pads', food: 'Jumbo Gumbo|Fly Fries|Swamp Sweet Tea', style: 'Bayou Kit|The Bog Hop|Mudball', dance: 'd_chicken',
  part: { n: 'Swamp Gas Tank', t: 'Biofuel! Hold your nose!' },
  plays: `
deep|Leapfrog|stack|u12 i3 u18|u34|u8 o3 u16|b||One hops past the other, over and over.
mid|Gumbo|twins|u12 i6 s|u7 o5 u5|uo4 i7|b||Throw everything in the pot. Stir.
short|Fly Swatter|spread|u3 i11|u6 o1 s|o5 u4|b||SMACK. Six yards.
run|Mudslide|pistol|u6 k|u6 k|r8 ur3 u7|ur2 k|H.35|You're not running. You're sliding with intent.
special|Gator Bait|split|u6 k|u7 di2 s|dr3 r6 s|b.7 ul5 k||Dangle the back out there. Let them chomp at air.|slick`,
  quest: { type: 'return', n: 1, tries: 6, title: 'Run Through the Muck', txt: 'Return a kickoff for a touchdown.' },
  music: { bpm: 112, sc: 'blues', root: 52, lead: 'pluck', groove: 'swamp' },
  story: { arrive: ['host: Well slap my gills! Visitors! Mind the gator. That\'s the mailman.', 'moose: The mailman\'s a gator?', 'host: Only delivers half your packages. Eats the rest.', 'zee: Which way did the UFO go?', 'host: Up yonder past the castle planet. They stopped to ask how long you boil an egg. I said "you DON\'T." They fainted.', 'benny!worry: We have to hurry.'],
    quest: ['host: If you can run a kick back in THIS mud, you can run on anything.'], questWin: ['host: WOOO-EEE! Slicker than a greased greaser!'],
    pre: ['cap!smug: Ribbit.', 'rocco: Oh yeah? RIBBIT.', 'cap!shock: ...How DARE you say that about my mother.'], win: ['cap!sad: Well, I\'ll croak.', 'pip: Please don\'t.', 'host: One tank of premium swamp gas! It\'s cleaner than it smells. It\'d have to be.'] } },

{ id: 'arcade', name: 'Arcadia-64', sub: 'Insert Coin', arch: 'voxel', planet: { t: 'voxel', a: '#4bd05a', b: '#3f7fff', c: '#ffd34d', r: .95 },
  pal: { sky: ['#1b1f6a', '#3f5fe0', '#7fd0ff'], ground: '#4fc85a', path: '#ffd98a', wall: '#ff6a5a', wall2: '#5a8aff', roof: '#ffd34d', trim: '#ffffff', glow: '#7dff9a', accent: '#ff4fa0' }, time: 'day',
  grav: .85, trac: 1.05, field: { surf: 'pixel', a: '#4fc85a', b: '#43b84e', line: '#ffffff', L: 88, W: 40, size: 4, shape: 'bowl', wx: 'pixels' },
  species: 'voxel', team: { name: 'Arcadia Hi-Scores', short: 'HI-SCORES', icon: 'invader', uni: { jersey: '#3f4fe0', pants: '#ffffff', sock: '#ff4fa0', shoe: '#1b1f6a', glove: '#ffd34d', helmet: '#ff4fa0', mask: '#ffffff', trim: '#ffd34d', accent: '#ff4fa0', number: '#ffffff', style: 'hoops' }, perk: { n: 'Turbo Button', t: 'Someone\'s holding it down: +10 speed, +5 arm.', st: { spd: 10, arm: 5, str: -3 } }, power: 'clone', tend: { deep: 1.7 }, names: 'AAA,Player Two,Bitsy,Joystick,8-Bit Bobby,Boss Level,Respawn,Lag,Pixelle,Game Over' },
  host: { name: 'NPC_Greg', extras: ['headset'], ti: 'Non-Playable, Very Polite' },
  shops: { gear: 'Power-Up Depot|Mr. Block|["propCap"]|It is dangerous to go alone! That will be 900 coins.', food: 'Mushroom-Free Café|1UP Ursula|["chefHat"]|Eat it and you\'ll get bigger. That\'s just lunch, though.', plays: 'Strategy Guide|xX_Coach_Xx|["shades"]|gg ez. Just run the glitch play. They haven\'t patched it.', style: 'Skins Shop|Loot Boxanne|["crown"]|Limited time only! It has been limited time for 30 years.' },
  gear: 'Hitbox Helmet|Controller Grips|Double-Jump Cleats|Extra Life Pads', food: 'Pixel Pizza|Health Potion|Floor Chicken', style: 'Player One Kit|Emote #4|8-Bit Ball', dance: 'd_floss',
  part: { n: 'Turbo Cartridge', t: 'Blow on it first.' },
  plays: `
deep|Speedrun|spread|u40|u40|u3 o2 u30|b||World record pace. Skip all the cutscenes.
mid|Side Scroller|empty|u10 i28|u10 o6|u6 o6|b||Go right. That's how games work.
short|Tutorial Level|spread|u5 s|u5 s|u5 s|b||Press the button. Good job!
run|Konami Shuffle|single|u6 k|u6 k|u1 d.5 l2 r4 u10|u1 k|H.45|Up, down, left, right, and gone.
special|Wall Clip|diamond|u4 l6 u9|u4 r6 u9|u6 s|b||Totally not a glitch. Do not report this.|clone`,
  quest: { type: 'coins', n: 20, time: 55, title: 'Bonus Stage', txt: 'Grab 20 coins before time runs out!', item: 'coin' },
  music: { bpm: 150, sc: 'maj', root: 60, lead: 'square', groove: 'chip' },
  story: { arrive: ['host: Welcome to Arcadia! Welcome to Arcadia! Welcome to Arcadia!', 'dot: Is he okay?', 'host: I have three lines and I am very proud of them.', 'milo: Did you see a UFO?', 'host: Lovely weather today! ... Psst. Yes. Boss fight\'s coming. I\'m not supposed to say. Lovely weather today!', 'gus: Even the guy who isn\'t real is worried about us.'],
    quest: ['host: A bonus stage has appeared! Grab the coins! Press the feet button!'], questWin: ['host: NEW HIGH SCORE! Enter your initials!', 'rocco: B-U-T.', 'pip: Rocco.'],
    pre: ['cap: PRESS START TO LOSE.', 'benny: Where\'s start?', 'cap: ...middle of the controller, little button.'], win: ['cap!sad: CONTINUE? 9... 8... 7...', 'host: You win a Turbo Cartridge! Lovely weather today! (Good luck, kids. For real.)'] } },

{ id: 'castle', name: 'Medievalon', sub: 'Hear Ye, Hear Ye, Etc.', arch: 'castle', planet: { t: 'rock', a: '#8a9aa0', b: '#4f7a4a', c: '#c9d0d6', r: 1, ring: '#b0b8c0' },
  pal: { sky: ['#4a6fb8', '#a8c4e8', '#ffe9c8'], ground: '#6f9a4f', path: '#b8a98a', wall: '#b8bcc6', wall2: '#d8cfb8', roof: '#8a2f4a', trim: '#ffe08a', glow: '#ffcf6a', accent: '#3f5fb8' }, time: 'day',
  grav: 1, trac: 1, field: { surf: 'grass', a: '#6aa84a', b: '#5c993e', line: '#fffbe6', L: 90, W: 42, size: 4, shape: 'bowl', wx: 'none' },
  species: 'pig', team: { name: 'Medievalon Knights', short: 'KNIGHTS', icon: 'shield', uni: { jersey: '#5a6a86', pants: '#8a2f4a', sock: '#ffd76a', shoe: '#2f3a50', glove: '#c9d0d6', helmet: '#c9d0d6', mask: '#ffd76a', trim: '#ffd76a', accent: '#8a2f4a', number: '#ffe9a8', style: 'split', chrome: .9, hstripe: 'wide' }, perk: { n: 'Pork Armor', t: 'Unmovable: +12 strength, +8 defense, -4 speed.', st: { str: 12, def: 8, spd: -4 } }, power: 'giant', tend: { run: 1.7 }, names: 'Sir Loin,Hamlet,Sir Oinksalot,Lancelard,Porkchop,Baron Bacon,Squire,Dame Trotter,Gammon,Sir Cumference' },
  host: { name: 'King Hogarth the Adequate', extras: ['crown', 'cape'], ti: 'King, Mostly' },
  shops: { gear: 'Ye Olde Sporte Shoppe|Smithy|["beard"]|I add an "e" to everything. It triples the price. Pricee.', food: 'The Round Table (Seats 1)|Friar Fryer|["chefHat"]|Forks shall be invented in two hundred years. Good luck.', plays: 'Quest Board|Merl from Accounting|["topHat"]|A wizard is never late. My plays are, sometimes.', style: 'Knightwear|Seamstress Silk|["scarf"]|Thou lookest like a peasant. We can fixeth that.' },
  gear: 'Great Helm|Gauntlets|Sabaton Cleats|Plate Pads', food: 'Turkey Leg|Mead (Apple Juice)|Pie in the Face', style: 'Royal Guard Kit|The Bow|Ye Olde Pigskin (Sorry)', dance: 'd_spike',
  part: { n: 'Catapult Launcher', t: 'For when the engine doesn\'t feel like it.' },
  plays: `
deep|Trebuchet|single|u14 uuo4 u12|u10 uui7 u12|b|b||Superior to the catapult in every way.
mid|Joust|spread|u6 i24|u6 i24|u11 s|b||Two riders, one lane, somebody flinches.
short|Drawbridge|trips|u4 s|u7 i4 s|o7 u2|b||Lower it, walk across, pull it up.
run|Battering Ram|single|i5 u4 k|i5 u4 k|u12|u4 k|H.4|Knock knock.
special|Trojan Horse|pistol|u12 k|u14 i12|u4 w.7 b|b.8 u14|H.45 Q1.35|Nobody ever covers the horse.|giant`,
  quest: { type: 'drive', yards: 55, tries: 3, title: 'The Holy Drive', txt: 'Score from 55 yards out. First downs count. You get 3 tries.' },
  music: { bpm: 100, sc: 'dor', root: 50, lead: 'brass', groove: 'royal' },
  story: { arrive: ['host: HARK! Who goes there?', 'benny: Us?', 'host: Ah. Us. Very good. Carry on, Us.', 'host: A flying soup bowl passed over. I declared war on it. It did not notice.', 'gus: Your Majesty, we need a part for our—', 'host: SILENCE! ...No, sorry, go on. I just like yelling that.', 'host: My catapult can fling you to the Upside-Down world. The Knights will not part with it unless bested in honorable foote-ball.'],
    quest: ['host: A quest! Travel fifty-five yards! Bring back... six points!'], questWin: ['host: I dub thee Sir Benny! And thee Dame Dot! And thee... large one. Sir Large One.', 'tank!happy: I\'m putting it on my backpack.'],
    pre: ['cap!angry: Have at thee, knaves!', 'dot: What\'s a knave?', 'pip: We are, apparently.'], win: ['cap!sad: \'Tis but a scratch. On our record.', 'host: The Catapult is thine! No refunds! No seat belts!'] } },

{ id: 'topsy', name: 'Topsy', sub: '˙ʎɐpoʇ uʍop s! dn', arch: 'upside', planet: { t: 'swirl', a: '#e06a9a', b: '#4a3fa0', c: '#ffd0a0', r: .9, flip: 1 },
  pal: { sky: ['#ffb0a0', '#c06ab8', '#3a2a7a'], ground: '#7a5fb0', path: '#e0a8d0', wall: '#6a4fa8', wall2: '#d07ab0', roof: '#ffb87a', trim: '#ffe9d0', glow: '#ffe14d', accent: '#3fd0c0' }, time: 'dusk',
  grav: .7, trac: 1, field: { surf: 'turf', a: '#6a58b8', b: '#5f4eac', line: '#ffe9d0', L: 90, W: 42, size: 4, shape: 'ring', wx: 'upfall' },
  species: 'bat', team: { name: 'Topsy Turveys', short: 'TURVEYS', icon: 'bat', uni: { jersey: '#ffb03c', pants: '#3a2a6a', sock: '#ffb03c', shoe: '#e8488a', glove: '#e8488a', helmet: '#3a2a6a', mask: '#ffb03c', trim: '#e8488a', accent: '#3a2a6a', number: '#ffffff', style: 'zig', hstripe: 'flames' }, perk: { n: 'Echolocation', t: 'They hear your routes: +10 defense, +6 speed.', st: { def: 10, spd: 6, str: -4 } }, power: 'swap', tend: { special: 2.4, lat: .35 }, names: 'Bruce-ish,Fangela,Flap,Dusk,Echo,Vlad,Wingnut,Nightcap,Batsby,Upton Down' },
  host: { name: 'Mayor Pu Dn', extras: ['topHat', 'bowtie'], ti: 'Mayor (Don\'t Tell Him He\'s Upside Down)' },
  shops: { gear: 'Head Over Heels|Pivot|["cowboy"]|Shoes go on your head here. Helmets... look, just buy them.', food: 'Dessert First|Chef Flambat|["chefHat"]|We start with the check. Then the cake. Then you arrive.', plays: 'Backwards Compatible|Hcaoc|["glasses"]|My name is Coach. It is spelled correctly.', style: 'Inside Out|Reversa|["scarf"]|The tag goes on the outside. So people know.' },
  gear: 'Upside-Down Bowl|Wing Grips|Ceiling Cleats|Reverse Pads', food: 'Upside-Down Cake (Cake)|Soup on a Plate|Reverse Taco', style: 'Flipside Kit|The Backflip|Bouncing Upward Ball', dance: 'd_backflip',
  part: { n: 'Gravity Flipper', t: 'Down is now a suggestion.' },
  plays: `
deep|Up Is Down|spread|d2 u36|d2 u36|dr3 u22|b||Everybody backs up first. Very rude to the safety.
mid|Mirror Mirror|spread|u10 i9|u10 i9|u9 s|b||Same thing on both sides. Which one's real?
short|Backwards Day|bunch|u6 dd2 s|u3 o9|u8 dd3 s|b||Run past it. Come back to it.
run|Wrong Way Randy|pistol|u6 k|u6 k|d2 l7 uul3 u6|l2 u1 k|H.35|He's going the wrong way! No he isn't!
special|Flip Phone|split|u6 di5 r10 u6|u24|r4 u2 k|b|X1.2 Q1.75|End around, then ALL the way back to the QB. Call your mom.|swap`,
  quest: { type: 'lats', n: 6, tries: 7, title: 'Hot Bat-ato', txt: 'String 6 laterals together in one play.' },
  music: { bpm: 118, sc: 'har', root: 58, lead: 'theremin', groove: 'waltz' },
  story: { arrive: ['host: Goodbye, visitors! So terrible to see you leave!', 'benny: We just got here.', 'host: Exactly! Farewell! Come in!', 'pip: Everything is backwards. So if we ask for the part nicely...', 'host: Absolutely not! Which means yes! Which means you must lose! Which means win!', 'moose!sad: My brain hurts.', 'host: The Abductors live next door-ish. Past the rich people and the dark place. They\'ve painted a nursery.'],
    quest: ['host: Never, ever pass the ball backwards six times. *winks* *winks the other eye* *winks both*'], questWin: ['host: Horrible! Disgusting! You are banned! (That\'s our highest honor.)'],
    pre: ['cap!smug: Good luck! We hope you win!', 'zee: That was... mean?'], win: ['cap!happy: WE LOST! WE LOST! *celebrates*', 'otis: I genuinely can\'t tell if we won.', 'host: Take the Gravity Flipper. Hello forever!'] } },

{ id: 'gold', name: 'Goldsnob', sub: 'You Can\'t Afford to Read This Sign', arch: 'palace', planet: { t: 'gold', a: '#f2c23d', b: '#a87415', c: '#fff3c0', r: 1.05, ring: '#fff0b0' },
  pal: { sky: ['#2a4a8a', '#9ac0e8', '#fff2d0'], ground: '#f0e6cc', path: '#ffffff', wall: '#fff8e6', wall2: '#f2d98a', roof: '#e0ac2a', trim: '#f2b63a', glow: '#fff0a8', accent: '#1f8a7a' }, time: 'day',
  grav: 1, trac: 1.05, field: { surf: 'turf', a: '#2f9a6a', b: '#288c5f', line: '#ffe28a', L: 96, W: 44, size: 5, shape: 'bowl', wx: 'glitter' },
  species: 'snob', team: { name: 'Goldsnob Billionaires', short: 'BILLIONAIRES', icon: 'coin', uni: { jersey: '#ffffff', pants: '#f2b63a', sock: '#ffffff', shoe: '#f2b63a', glove: '#f2b63a', helmet: '#f2b63a', mask: '#ffffff', trim: '#f2b63a', accent: '#1f2a4a', number: '#1f2a4a', style: 'pin', chrome: .95, hstripe: 'double' }, perk: { n: 'Bought the Best', t: 'Money solves everything: +5 to all stats.', st: { spd: 5, str: 5, hnd: 5, arm: 5, mov: 5, def: 5 } }, power: 'warp', tend: { deep: 1.5 }, names: 'Reginald,Bartholomew III,Penelope Cash,Thurston,Chaz,Montgomery,Trust Fund Ted,Yachtley,Lady Dividend,Preston' },
  host: { name: 'Sir Moneybeak', extras: ['topHat'], ti: 'Owns This Sentence' },
  shops: { gear: 'If You Have to Ask|Lord Pricetag|["topHat"]|This helmet costs more than your moon.', food: 'Le Tiny Portion|Chef Morsel|["chefHat"]|Tonight: one pea. It has a backstory.', plays: 'Insider Tips|Hedge Fundley|["tie"]|I know which plays will work BEFORE they happen. It\'s only a little illegal.', style: 'Gilded Lily|Madame Carat|["bowtie"]|Gold thread. Gold buttons. Gold... inside, where no one sees. For ME.' },
  gear: '24-Karat Helmet|Silk Throwing Gloves|Butler-Tied Cleats|Money Clip Pads', food: 'The Pea|Caviar Nachos|Tap Water (Imported)', style: 'Solid Gold Kit|The Polite Golf Clap|Fabergé Football', dance: 'd_moonwalk',
  part: { n: 'Platinum Hull', t: 'Shiny enough to signal the whole galaxy that we\'re coming.' },
  plays: `
deep|Offshore Account|spread|u14 uuo6 u12|u16 uui6 u10|uo4 u8 s|b||Put it somewhere nobody can reach.
mid|Trickle Down|trips|u20 i4|u12 i6 s|u6 o4 s|b||Look high. Look middle. Settle for the crumbs.
short|Pocket Change|spread|u2 i8|u4 o4|o5 u1 s|b||Five yards here, five yards there. It adds up.
run|Bull Market|wing|u6 k|u6 k|u2 ur3 u9|ur1 k|H.4|Only goes up.
special|Hostile Bid|pistol|u7 di4 r12 ur6|u16 o7|r3 u3 k|b.9 u10|H.4 X1.25|Handoff, reverse, and the center's wide open. Everyone has a price.|warp`,
  quest: { type: 'kicks', n: 5, tries: 7, title: 'Chip Shot', txt: 'Make 5 of 7 field goals over the fountain.' },
  music: { bpm: 96, sc: 'maj', root: 57, lead: 'brass', groove: 'royal' },
  story: { arrive: ['host: Security! There are CHILDREN on the marble!', 'dot: Hi! We\'re broke!', 'host: I felt it when you landed. The property values shivered.', 'benny: We just want our ball back. It cost fourteen dollars.', 'host: Fourteen... dollars? Reginald, what is a "fourteen"?', 'host: The Abductors purchased a very soft pillow here. For "the baby." Paid in cows.', 'zee: We\'ll play you for a hull.', 'host: Ha! Charming. The poor are so sporting.'],
    quest: ['host: Do kick these over the fountain. I shall wager on you. Against you. Both. I own both.'], questWin: ['host: I made nine billion on that! You may have a mint.', 'milo: It\'s one mint. For all of us.'],
    pre: ['cap!smug: We bought the referee. And the field. And, as of this morning, your street.', 'gus!shock: MAPLE STREET?!'], win: ['cap!sad: Father will hear about this.', 'host: You may keep the Platinum Hull. And your street. It smells of sprinklers.', 'boss: Kids, this is Pringle. We can see you from Earth now. You\'re very shiny. ...We\'re rooting for you.'] } },

{ id: 'nulla', name: 'Nulla', sub: '', arch: 'void', planet: { t: 'hole', a: '#050508', b: '#ffffff', c: '#8a5cff', r: 1.1 },
  pal: { sky: ['#000000', '#0a0a12', '#2a2a38'], ground: '#101018', path: '#f4f4f8', wall: '#15151f', wall2: '#f0f0f6', roof: '#000000', trim: '#ffffff', glow: '#ffffff', accent: '#8a5cff' }, time: 'void',
  grav: .9, trac: 1, field: { surf: 'void', a: '#0e0e16', b: '#15151f', line: '#ffffff', L: 92, W: 42, size: 5, shape: 'ring', wx: 'static' },
  species: 'shadow', team: { name: 'Nulla Shadows', short: 'SHADOWS', icon: 'hole', uni: { jersey: '#0c0c14', pants: '#0c0c14', sock: '#ffffff', shoe: '#0c0c14', glove: '#ffffff', helmet: '#0c0c14', mask: '#ffffff', trim: '#ffffff', accent: '#4a4a5a', number: '#ffffff', style: 'plain', hstripe: 'single' }, perk: { n: 'You, But Worse', t: 'They\'ve copied your best stats, plus a little spite: +8 all.', st: { spd: 8, str: 6, hnd: 6, arm: 6, mov: 8, def: 8 } }, power: 'fog', tend: {}, names: 'Ynneb,Knat,Eez,Olim,Tod,Esoom,Occor,Pip,Sito,Sug' },
  host: { name: 'The Narrator', extras: ['cape'], ti: 'Has Been Here the Whole Time' },
  shops: { gear: 'A Shop|Someone|["topHat"]|You were always going to buy something. The question is whether you know that.', food: 'Nothing (The Restaurant)|Chef Absence|["chefHat"]|One order of nothing. Would you like that with or without nothing?', plays: 'The Last Page|The Coach|["headset"]|I drew one play. It is a circle. Think about it. ...Okay, I drew four more.', style: 'Black|Noir|["scarf"]|We have black, and we have "after black."' },
  gear: 'Event Horizon Helm|Absence Gloves|Silent Cleats|Shadow Pads', food: 'Nothing|Less Than Nothing|A Single Fry', style: 'Eclipse Kit|The Stand Still|Black Hole Ball', dance: 'd_ufo',
  part: { n: 'Star Map to the Mothership', t: 'X marks the egg.' },
  plays: `
deep|Oblivion|spread|u22 i10 u8|u22 i10 u8|uo5 u12|b||Out there, it's quiet. And nobody's covering it.
mid|Echo Chamber|empty|u12 i8 s|u12 i8 s|u7 i4 s|b||Throw it into the dark. It comes back caught.
short|Whisper|spread|u3 i5 o5|u4 s|o3 u4 s|b||So soft the defense never heard it.
run|Event Horizon|pistol|u6 k|u6 k|u2 l2 u11|ul1 k|H.38|Once you cross the line there's no coming back.
special|Doppelgänger|diamond|u13 i6|u13 i6|r5 u3 w.3 uur4 u9|b.7 u8 s|Q.05|There were four of us. Now there are eight.|clone`,
  quest: { type: 'survive', time: 18, tries: 4, title: 'Stare Into It', txt: 'Hold the ball for 18 seconds. It stares back.' },
  music: { bpm: 72, sc: 'phr', root: 41, lead: 'theremin', groove: 'dark' },
  story: { arrive: ['host: They landed. They were afraid. Tank thought about sandwiches.', 'tank!shock: How did he KNOW?', 'host: Benny opened his mouth to say, "Who are you?"', 'benny: Who are y—', 'host: But he already knew. I have narrated every step. The cheese. The bees. The incident with the blueberry antifreeze.', 'gus!angry: I KNEW you drank more!', 'host: One game remains before the Mothership. Against yourselves. It\'s a metaphor. It\'s also a game.'],
    quest: ['host: Hold the ball. Hold it in the dark. When you can stand still with nothing, you\'ll be ready.', 'rocco: This guy needs a hobby.', 'host!sad: This IS my hobby.'], questWin: ['host: And so they stood in the void, and the void said: "Fine."'],
    pre: ['cap: .ereh ot emoc evah uoY', 'pip: It\'s us. Backwards.', 'dot!focus: Good. I\'ve always wanted to tackle Benny.'], win: ['host: And the shadows, for the first time, waved goodbye.', 'benny: Shadow me was kind of cool.', 'host: X marks the egg. Go get your ball, kids. ...The Narrator got something in his eye.'] } },

{ id: 'ship', name: 'The Mothership', sub: 'Shhh. The Egg Is Sleeping.', arch: 'ship', planet: { t: 'ufo', a: '#8a9ac0', b: '#c6ff4d', c: '#5a4aa0', r: 1.5 },
  pal: { sky: ['#0a1030', '#1f3a5a', '#5fe0a0'], ground: '#4a5678', path: '#8a9ac0', wall: '#7f8db0', wall2: '#a8b8d8', roof: '#3a4468', trim: '#c6ff4d', glow: '#c6ff4d', accent: '#ff5fb0' }, time: 'ship',
  grav: .95, trac: 1, field: { surf: 'metal', a: '#5a6890', b: '#526088', line: '#c6ff4d', L: 100, W: 44, size: 5, shape: 'bowl', wx: 'static' },
  species: 'grey', team: { name: 'The Abductors', short: 'ABDUCTORS', icon: 'ufo', uni: { jersey: '#3a2a7a', pants: '#c6ff4d', sock: '#3a2a7a', shoe: '#1a1240', glove: '#ffffff', helmet: '#8a9ac0', mask: '#c6ff4d', trim: '#c6ff4d', accent: '#ff5fb0', number: '#c6ff4d', style: 'grad', chrome: .8, hstripe: 'wide', glow: .1 }, perk: { n: 'Studied Every Backyard', t: 'They\'ve watched Earth football for 60 years: +8 all.', st: { spd: 8, str: 8, hnd: 8, arm: 8, mov: 8, def: 8 } }, power: 'warp', tend: { special: 1.8, deep: 1.4 }, names: 'Zlorp,Xib,Glarn,Vorp,Zeeble,Quorg,Nerp,Blix,Yoob,Kevin' },
  host: { name: 'Empress Zlorpina', extras: ['crown', 'cape'], ti: 'Empress, Expectant Mother' },
  shops: { gear: 'Abduct-a-Mart|Blorp|["headset"]|All items lightly probed. That is a joke. We scan.', food: 'Cow (Just One Cow)|Moo-riel|["chefHat"]|We abducted her in 1983. She runs the place now.', plays: 'Operation: Touchdown|General Glarn|["fez"]|We learned football from your satellites. We also learned "infomercials."', style: 'Area 51 Percent Off|Zib|["shades"]|Humans love silver, yes? In every picture, silver.' },
  gear: 'Mind Shield Helmet|Tractor Beam Gloves|Anti-Grav Boots|Force Field Pads', food: 'Fresh Milk|Freeze-Dried Freeze|Crop Circle Cereal', style: 'Abductor Kit|The Beam-Up|Saucer Ball', dance: 'd_ufo',
  part: { n: 'THE BALL', t: 'It never hatched.' },
  plays: `
deep|Beam Me Up|spread|u16 s|u12 i4 u22|u8 o6 u14|b||Stand under it. Let it lift you.
mid|Crop Circle|twins|u10 i8 d3 o8|u15 o6|u5 i10|b||Round and round, and nobody knows why.
short|Probe|bunch|u5 s|u3 i12|o2 u5 s|b||Just a quick look around. Won't hurt.
run|Tractor Beam|pistol|u6 k|u6 k|r2 u12|ur1 k|H.38|You are being pulled toward the end zone. Do not resist.
special|Close Encounter|split|u7 di2 s|u20 i8|ur2 u8 l8|b.7 u12||Third kind of play: hook, lateral, chaos.|warp`,
  quest: { type: 'drive', yards: 70, tries: 3, title: 'Simulation 1,000,001', txt: 'Beat the training simulator: 70 yards, 3 tries.' },
  music: { bpm: 132, sc: 'phr', root: 45, lead: 'theremin', groove: 'boss' },
  story: { arrive: ['host: Shhhhhh! You\'ll wake it!', 'benny!shock: MY BALL!', 'host: OUR EGG! Look at its little stitches! It gets them from my side.', 'pip: Ma\'am. That\'s a football.', 'host: Football is what we call PLAYING. This is what we call GREGORY.', 'gus: You\'ve watched our football for sixty years and thought we were...', 'host: Throwing babies! Yes! Horrible! We saved him!', 'dot: That... honestly makes sense.', 'host: Sixty years we\'ve taken your eggs, and not one has hatched. But Gregory kicked. I FELT it.', 'benny: Then we\'ll play you for him.', 'host!angry: For custody? ...On the field? ...ACCEPTED.'],
    quest: ['host: We have a simulator. It is programmed with every backyard we ever watched. Even yours.', 'zee: Is that my DAD mowing the lawn?'], questWin: ['host!worry: One million simulations and you\'re the first to beat it. Gregory, look away.'],
    pre: ['cap!angry: We have studied your ways. "Hut." "Hike." "Go long, Timothy."', 'rocco!yell: FOR THE FOURTEEN-DOLLAR BALL!', 'benny!yell: MUDCATS ON THREE! ONE, TWO—', 'cap: Mudcats!', 'benny!angry: That was OURS!'],
    win: [] } },
];
