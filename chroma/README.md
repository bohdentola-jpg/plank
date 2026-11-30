# CHROMA CLASH 🦎🎨

An original 3D ink-battler for the browser. You are a **Chromeleon**: a chameleon kid with
turret eyes that swivel independently, a curly tail and a glossy team-colored crest. Your
skin shifts toward your ink color. You spray ink, dive into it to swim at high speed, climb
any wall you've painted, and fight 4v4 to cover the most floor in three minutes. Between
matches you hang out in **Prism Plaza**, a busy city square with walk-in shops, a live news
broadcast, crowds of locals, and a secret way down into a story mode. Every day starts in
**your own house**, which you can furnish and decorate however you like.

Everything is generated in code: models, textures, levels, music and sound effects. There
are no asset files and no build step.

## Run it

**Windows:** double-click `chroma/play.bat`.

**Mac/Linux:**

```bash
cd plank/chroma
python3 serve.py          # opens http://localhost:8100/chroma/
```

Any static server works if you serve the **repository root** (the game imports
`../vendor/three.module.js`) and open `/chroma/`. You need a WebGL2 browser
(Chrome, Edge, Firefox or Safari 15+).

## Controls

| Action | Keyboard + mouse | Controller |
| --- | --- | --- |
| Move | WASD | Left stick |
| Aim / look | Mouse (click the game to capture it) | Right stick |
| Fire / paint | Left mouse or F (hold to charge or roll; chargers look through the scope) | RT |
| Dive into your ink | Hold Shift | Hold LT |
| Jump (dualies: + direction while firing = dodge roll) | Space | A / ✕ |
| Sub weapon | Right mouse | RB |
| Special | Q (or E in battle) | Y / △ |
| Turf map | Hold Tab | Back / Share |
| Interact (plaza, house) | E | X / □ |
| Decorate (house) | F | Y / △ |
| Tongue flick (plaza) | T | |
| Pause | Esc | Start / Options |
| Mute | M | |

## How it plays

- **Ink is everything.** Your shots paint every surface they touch. Enemy ink slows you and
  wears you down.
- **Dive form.** Hold Shift on your own ink to dive in as a sleek lizard shape. You swim
  about twice as fast, refill your ink in about 3 seconds, heal faster and are nearly
  invisible.
- **Climb anything.** Paint a wall, then swim into it to climb straight up.
- **Charger scope.** Every charger has a real scope. Hold fire (left mouse, F or RT) to
  charge: the view slides into first person and zooms in (about 3x, tighter as the charge
  builds), aiming slows down, and a lens appears with a fine crosshair, mil-dots, a charge
  ring, your ink level and a range readout ("IN REACH" when the target is inside the current
  charge's range). A full charge flashes and pings. Release to fire, and the scope drops.
  Your laser sight still gives you away to everyone else.
- **Three battle modes** (pick one in the Clash Tower lobby or a private room):
  - **Turf Rush.** After three minutes the judges count painted floor; the team with the
    higher percentage wins. You earn coins and XP either way.
  - **Zone Clash.** Every stage has one or two glowing zones in the middle. Cover at least
    70% of the total zone area with your ink to capture it. While your team holds it, your
    count drops from 100. If you take the zone back from the other team, you first burn off a
    short penalty (shown as +N). If the holders drop below 50%, the zone turns neutral. Reach
    0 for a **knockout**; otherwise the lower count wins at time-up. If the trailing team holds
    the zone when time runs out, **overtime** lasts until they lose it or take the lead.
  - **Hue Hoops.** The Glowball tips off from the middle. Touch it to grab it. The carrier
    can't use their weapon, so FIRE throws it (hold to throw harder; a dotted arc shows the
    path). Use it to pass or shoot. The ball's glow shows everyone where the carrier is, even
    when they swim. It soaks up ink (carriers take 65% less damage, nothing at all for
    2 seconds after a catch, and run 20% faster) and it drips the carrier's ink as they walk.
    Splat the carrier and they drop it. Each team has a hoop in front of its base, and an
    arrow on the ground points the carrier to the enemy one. The enemy hoop is **shielded**
    until your team has painted **a fifth** of the pad around it (the ring on the floor fills
    up; walking the ball over it helps). Once open it stays open for at least 8 seconds, then
    closes only if the defenders wipe your ink below 10%. **Face the open hoop from within
    16 m** and your throw bends into the rim (the arc turns gold and the HUD says SHOOT!) for
    **2** points, or jump at the rim while carrying for a **dunk** worth **3**. The rim is big
    and draws in balls that drop close to it. After a score the pad gets a fresh coat of the
    defenders' ink, the team that conceded gets the ball straight back two seconds later
    (an inbound to their player nearest the middle), and the scorers' own hoop opens for
    12 seconds: stop the counter-attack! First to 20 wins (fewer in short matches), otherwise
    the higher score at time-up. A tie goes to sudden-death overtime. The carrier has
    20 seconds to get rid of the ball.

### Weapons: 54 weapons in 14 classes (Blastworks)

Each weapon comes with a sub weapon and a special, its own stats and its own in-hand model.

| Class | How it works | Weapons |
| --- | --- | --- |
| Shooter | Steady sprays | Spritzer, Spritzer Jr., Fizzer (short fizzy cloud), Pipette Pro (long, precise), Marker 88 (two-hit blobs), Airbrush Ace (3-shot bursts), Spectrum Restorer ★ |
| Dualies | One per hand; dodge-roll, then turret shots | Twin Squirts, Flicklets (3 rolls), Duet Deluxe (1 long-range roll), Pinwheel Pair (long rolls that splash) |
| Roller | Roll carpets, fling waves | Sweeper Roller, Nubbin Roller (fast), Steam Drum (huge, slow), Skyfling Roller (far flings) |
| Brush | Sprint while painting, rapid flicks | Swish Brush, Quill Sweep (fastest), Big Broom (wide) |
| Slosher | Arcing sloshes over walls | Bucketeer, Teapot Tipper (quick), Cauldron (wide slop), Watering Can (long pour) |
| Blaster | Explosive shots | Pop Blaster, Pocket Popper (quick), Boom Tube (long), Thunderclap (huge blasts) |
| Splatling | Spin up, unleash a torrent | Whirlpool, Whisk Mini (fast spin), Cyclone XL (long), Turbine Twin (wide) |
| Brella | Shotgun + a canopy that blocks shots | Bumbershoot, Parasol Pop (light), Bastion (huge canopy) |
| Charger | Charged beam; full charge splashes | Longshot, Snapshot (no scope, fast), Pinpoint Pop (no scope, two-hit taps), Farsight 9000 (longest), Ripcord (pierces three) |
| Stringer | Arrows that burst after landing | Arc Bow, Steeple Longbow (one heavy arrow), Fanfare Bow (five-arrow fan) |
| Splatana | Slash waves or a charged chop | Ink Blade, Palette Knife (fast), Great Cleaver (heavy) |
| **Hose** (new) | Hold for a continuous stream that reaches out over a moment, never misses its line and paints a stripe | Garden Hose, Fire Hose (long, heavy), Mist Fogger (wide cone), Power Washer (thin, brutal) |
| **Ringer** (new) | Throw ink rings that fly straight out, loop and boomerang home, hitting on both passes | Halo Ringer, Gemini Rings (two at once), Saturn Ringer (huge loop) |
| **Mallet** (new) | Tap to bonk; hold to wind up and slam a splash ring, with shockwaves rolling ahead | Tack Hammer, Splash Sledge (three waves), Tidebreaker ★ |

★ story rewards (see below).

**Subs:** Splash Bomb, Sticky Bomb, Pop Bomb, Skid Bomb, Spritz Sprinkler, plus **Ink Mine**
(hides on the floor, bursts when a foe steps close), **Seeker Snail** (crawls toward the
nearest foe painting a line) and **Cluster Bomb** (breaks into three pop bombs).

**Specials:**
- **Paint Barrage:** a volley of giant ink balls.
- **Ink Nova:** leap up and slam the ground.
- **Rain Cloud:** a drifting storm that rains ink.
- **Jet Pack:** hover and fire explosive shots.
- **Chroma Camo:** go nearly invisible, move faster and refill ink, like a true chameleon.
- **Bubble Shield:** a dome that blocks enemy fire.
- **Tide Surge:** a fan of rolling waves across the floor ahead.
- **Paint Sentry:** a little turret that sprays nearby foes for eight seconds.
- **Spectrum Flare:** a lobbed prism that bursts into a ring of ink waves.

The shop has a tab per class, filters (owned / can buy / locked), sorting, thumbnails,
stat bars and the exact unlock requirements. You can **Try** any weapon and test it on the
Bopbots in the Practice Yard before you buy it. Weapons unlock by **coins** (up to
◉ 25,000), **player level** (up to 30) and some by **achievements** on top (for example
Ripcord needs *Eagle Eye*: splat 50 opponents with chargers).

### Story rewards

Beating a story gives a weapon and a full outfit that can't be bought and that CPUs never
wear, so everyone who sees them knows you did it:

- **The Underside** (beat Baron Grisaille): the **Spectrum Restorer** (a gray-to-rainbow
  prism sprayer whose every fourth shot splits three ways) and the **Chroma Guard** set
  (a circlet with a colour-cycling prism gem, a greatcoat with the restored-colour sash and
  the Guard crest, boots with glowing rainbow soles). Saves that already beat the
  Underside get it on their next load.
- **The second story**: a secret. Its reward is listed as *???* until you earn it.

A full-screen unlock screen shows your Chromeleon in the new set on a turntable. **WEAR IT
ALL** equips everything at once.

### Gear (Scale & Thread)

There are headgear, clothing and shoes; each piece has one ability:

| Ability | Effect |
| --- | --- |
| Ink Saver | Main weapon uses 12% less ink |
| Sub Saver | Sub weapons use 15% less ink |
| Ink Recovery | Tank refills 20% faster |
| Run Speed | Walk and run 8% faster |
| Swim Speed | Swim 8% faster |
| Special Charge | Special meter fills 15% faster |
| Quick Respawn | Respawn 1.5 s sooner |
| Ink Resistance | Enemy ink hurts and slows you less |

The three abilities you wear stack. Try anything on in the shop before you buy. The
**Salon** at the back of Scale & Thread changes your crest, scales, pattern, eyes and ink
color. There are 28 hats, 29 clothes and 23 pairs of shoes (top hats, crowns, moto lids,
chef's puffs, a glowing halo, sweaters, overalls, an artist's apron, capes, trench coats,
roller skates, flippers, rain boots…). Some pieces only unlock with an achievement, and the
story rewards are never sold.

### Collection and achievements

The **Collection** screen (from the pause menu, or the trophy shelf over your gear wall at
home) counts weapons, gear and 37 achievements, shows your overall percentage and tells
you how to unlock everything you're missing. Achievements track real play: wins and
splats per weapon class, wins in every mode, Zone Clash knockouts, dunks in one Hue Hoops
match, story bosses, every Lost Swatch, every story upgrade, the Tongue Snack, your level
and how much you own. 100% takes a long time.

### Stages

Nine stages, each with its own setting, time of day and sky. Every map has several lanes
and flanks, high ground you reach by ramps and stairs (or by swimming up walls you've
inked), and landmarks to find your way.

| Stage | Setting | Size | Places |
| --- | --- | --- | --- |
| Tangerine Terminal | Sunny container docks surrounded by water | 52 × 96 m | Two-tier container canyon with a catwalk on top, a warehouse with a roof walk, fuel tanks, water slips, a zig-zag loading deck under a gantry crane |
| Skyline Courts | Sunset rooftops above the city | 52 × 96 m | Separate roofs at different heights with alleys and bridges, a water-tower lookout, stair housing, greenhouse, bleachers, the basketball court in the middle |
| Fizzwater Works | Soda bottling plant on a harbour pier, noon | 58 × 114 m | Climbable silos, conveyor lines, the Carbonator deck |
| Mesa Bazaar | Desert market terraces at dusk, canyon all around | 60 × 116 m | Market stalls, gate towers, terraces climbing to a central plaza |
| Frostbite Park | Winter skate park on a frozen lake | 56 × 112 m | A bowl, quarter-pipes, a lift-station perch, icy water |
| Glowtide Pier | Night-time amusement pier | 76 × 144 m | Boardwalk fingers split by channels, an arcade hall with a walkable roof, a coaster catwalk and high bridge, a sunken bumper-car pit, bandstands, the carousel, Ferris wheels |
| Canopy Ruins | Jungle temple ruins on a river, misty dawn | 84 × 136 m | A low river middle with a causeway, rope bridges and logs, a step pyramid with a tunnel through it, an aqueduct, a sunken courtyard, a pillared hall |
| Gale Point | Stormy cliff-top wind farm | 64 × 124 m | A bunker through a rock spine, a turbine catwalk over a chasm, the radar ridge, a lighthouse, a blowhole crossed by a grated bridge |
| Rivet Railyard | Freight yard between canals at sunset | 68 × 128 m | Parked trains to weave between, swim under or climb, a walk-through boxcar, a footbridge onto the covered platform, a signal box on stilts, the turntable pit |

Tips: in squid form you can swim through low gaps, such as under the Railyard's wagons and
the turntable bridge. Bots know every floor, including the ones under bridges and roofs.

The Clash Tower runs a **live rotation** of two stages that changes every 20 minutes. The
news and the big screen tell you which, and the lobby and private rooms show a map preview
of the stage you pick.

### Prism Plaza

- **PRISM NEWS:** hosts Nova and Dex announce the current rotation when you arrive, then
  keep broadcasting on the Clash Tower's giant screen.
- **Blastworks** and **Scale & Thread** are real interiors. Walk through the door, talk to
  the clerk at the counter, and the shop opens.
- **Locals:** chat with dozens of Chromeleons. They hang out in groups, dance at the DJ
  booth, sit on the tower steps and swim in the ink by the fountain, and they share tips.
- **Practice Yard:** pop Bopbots with any weapon.
- **Clash Tower:** a ~95 m glass skyscraper with LED corner strips, a glowing crown and a
  spire. Walk through the doors to go inside (see below).
- **Painting:** you can paint the whole plaza, and it stays painted for the session.
- **The back alley** by the DJ booth hides a loose manhole cover…

### Inside the Clash Tower

Six levels are stacked around an open atrium, with a glass elevator riding up the middle.
Walk into the car and press **E** to pick a floor (or press **1–6**). Walking up to the doors
calls the car to your floor. Each floor's glowing terminal starts a different kind of match:

| Floor | What's there |
| --- | --- |
| **L · Lobby** | CPU Turf Rush, the rotation board, the exit back to the plaza |
| **2 · Open Battle** | Online match: the always-on queue |
| **3 · Private Rooms** | Make a room and share its code, or join a friend's |
| **4 · Zone Clash** | Zone Clash vs CPUs |
| **5 · Hue Hoops** | Hue Hoops vs CPUs |
| **R · Sky Deck** | Open-air roof with the best view in the city, and the arcade |

After a match you come back to the floor you queued from.

**Tongue Snack** is a little minigame you can play while you're searching for players or
waiting in a room: click (or press SPACE) to flick your tongue at bugs. Gold butterflies
are worth the most, gray goo gums up your tongue, and catching bugs in a row builds a
combo. Your best score is saved. You can also play it full size at the Sky Deck arcade.

## Online play (play with friends)

Go to floor **2** (online match) or **3** (private rooms) of the **Clash Tower**, or press
**PLAY ONLINE** on the title screen, which takes you straight to floor 2:

- **Online Match:** an always-on queue. The game keeps looking for other players, puts
  you in a shared lobby, and starts the match 30 seconds after a second player joins (or
  immediately with 8 players). CPUs fill any empty seats. The host can also start right
  away with CPUs.
- **Private Match:** create a room and share its **4-letter code**. Friends type it in
  under *Join room*. The host picks the mode, stage, time limit (1–5 min), whether CPUs
  fill empty seats and their skill, and how teams are chosen (players choose, or the host
  decides, with a shuffle button). Everyone picks their own weapon in the room. After a
  match, *Back to room* returns everyone to the same room for the next round.
- **CPU Match:** the offline game against bots, as before.

**How it works:** players connect **directly to each other** (WebRTC). A free public
PeerJS service introduces them, so nobody has to run a server. The player who created the
room is the **host**: their browser runs bots, scoring and the paint, and everybody else
streams it. Your own character runs on your machine, so movement and aiming feel
instant. If a player drops out, a CPU takes over their character. If the host leaves,
the match ends for everyone.

**What everybody needs:**
1. **The same version of the game.** The room rejects anyone whose version doesn't match.
2. **The game running in the browser,** in either of these ways:
   - **Easiest: GitHub Pages.** In this repository on GitHub, open *Settings → Pages*, set
     *Source: Deploy from a branch*, pick the branch with the game, folder `/ (root)`, and
     save. After a minute everyone can play at `https://<your-user>.github.io/plank/chroma/`.
     There's nothing to install, and it works on any computer with a modern browser.
   - **Or each player runs it locally** with `chroma/play.bat` / `python3 chroma/serve.py`
     from the same version of the repo. Online play still works between local copies.
3. **Internet access.** Very strict networks (some schools and offices) can block
   peer-to-peer connections.

You can also host your own PeerJS signalling server and add
`?peerhost=your.server&peerport=443&peerpath=/` to the URL. To test with two windows on one
computer without the internet, add `?net=local` to both tabs.

### Your house (Prism Heights)

**PLAY** on the title screen wakes you up at home: a sunny loft with a big window over the
city. You're not carrying anything indoors (no painting inside!). Your weapons live on the
**gear wall** by the front door, with one display per class, each shown its own way:
rollers lean against the wall, chargers rest on wall hooks, shooters and blasters hang on
a pegboard, dualies sit crossed on a little shelf, brushes stand in a paint bucket,
sloshers sit on a mat, brellas go in an umbrella stand, splatlings rest on a floor stand,
stringers hang from a peg, splatanas lie on a sword stand, mallets hang over the front
door, rings hang from a brass hook and hoses rest above a hose reel. Each display shows
the variant of that class you picked last: aim at it and press **Z** / **C** (mouse wheel,
d-pad or LB / RB) to flip through the ones you own, and **E** to grab it.
Press E on another to swap, or on the one you're holding to put it back. The front door
won't open until you've picked a weapon. Step out and you're in Prism Plaza, by the
**PRISM HEIGHTS** door on the south-east block. Press E at that door to go home again.

- **NEST & NOOK catalog:** use the laptop on your desk to buy furniture with your coins.
  There are 48 pieces in 10 categories (beds, sofas, beanbags, tables, bookshelves, lamps,
  plants, rugs, posters, a clock that shows the real time, an aquarium, an arcade cabinet,
  a DJ deck, a fridge, a fireplace and more), plus wallpapers and floors. You start with a
  bed, a TV corner, a bookshelf and a few other things, so the house never looks empty.
- **Decorate mode (F):** the roof comes off and you get an overhead view. Click a piece to
  pick it up, move it on the grid and click to place it. The ghost turns red where it won't
  fit. **R** (or right-click) rotates, **X** / Delete puts it back in storage, **Esc**
  cancels, **Q/E** turns the view, the mouse wheel zooms and **WASD** pans. Bought items wait
  in the storage tray at the bottom. Small things (lamps, the TV, plants, the globe…) also
  fit on tables, desks, dressers and counters. Posters, clocks, mirrors and shelves go on
  the walls. With a controller, the left stick moves a cursor, A picks up and places, Y
  rotates, X stores, LB/RB turn the view and B backs out.
- **Use things:** sit on chairs, sofas and beanbags, nap in the bed, switch lamps and the TV
  on and off, play INK INVADERS on the arcade, check the mirror to change your look, or start
  a house party at the DJ deck (stand still to dance).
- Big furniture blocks your way (and you can jump on the bed). Everything is saved with your
  profile.

### Story mode: The Underside

Something gray is bubbling up from under the city. Climb down the manhole in the back
alley to find Captain Veil and the secret Chroma Guard. Then take back the stolen Hue
Cores, level by level, from Baron Grisaille and his colorless Drab.

The campaign runs about an hour on a first playthrough: three sectors of five levels, each
ending in a boss.

| Sector | Levels | Boss |
| --- | --- | --- |
| 1. The Paint Works | First Splash · Ghost Walk · Turret Alley · Drone Heights | The Gray Engine (4 phases) |
| 2. The Rinse Reservoir | Sponge Sluice · Rising Tide · Bottling Line · Pump Station | The Grimewyrm (3 phases) |
| 3. Grisaille Manor | Lights Out · Crumbling Gallery · Chroma Locks · The Grand Ascent | Baron Grisaille (3 phases) |

- **Mechanics** get a level of their own before they are mixed: moving and orbiting platforms,
  crumbling floors, sponges that grow when painted, paint switches (some timed), grind rails,
  updraft fans, conveyors, rising floods you stop by painting the drains, swim-only membranes,
  wave arenas, and pitch-dark rooms lit by painting lanterns.
- **Enemies** always warn you first and can be countered: Wardens (shielded, flank them),
  Glints (laser sight, then a shot), Rumblers (they charge and stun themselves on walls),
  Goopers (hiding in gray puddles), Splotches (they split) and Pilfers (they steal your ink).
- **Collect** 39 Lost Swatches (in the Swatch Book in each hub) and Hue Shards, which Dabble's
  Swap Shop trades for upgrades: Tough Scales, Quick Refill, Super Charge, Prism Burst,
  Bold Hues and Shard Magnet.
- Each hub gets its color back as you return its cores. Clearing a boss opens the gate to
  the next sector's hub.

### Prism Island

Prism Plaza sits on the south shore of an island. Past the practice yard a stone parapet looks
out over the harbour: piers, moored boats, cranes, a breakwater light, buoys, gulls and a
ferry crossing far out. The city runs out to a seawall ring on every side, and Lighthouse
Point carries the island's lighthouse on the rocky headland to the south-west. The Clash
Tower's Sky Deck looks out over the same island and the open sea.

### Story mode 2: The Pale Tide

Finish The Underside and there may be more to find. Nobody in the game will tell you where.

Across the strait, in the fog, lies **Old Prism**: the first Prism City, abandoned forty years
ago. Prism City was rebuilt from memory to look just like it. Its color came from the Chroma
Lantern in **Keeper Wick**'s lighthouse, until the harbourmaster, **Admiral Pallor**, opened the
sea gates to the **Pale Tide**, a bleaching fog from the deep. He wanted a spotless city. He
smashed the Lantern's lens into eight prisms and took its heart up the Clash Tower. His Wan
(bleached creatures; the Drab are what's left when his bleach dries) guard the pieces. Wick
kept a light on all these years, and when Prism City's sky lit up at the end of The Underside,
he sent his boat.

The hub is Old Prism's plaza, forty years on: the Clash Tower snapped in half, dead neon, a
flooded yard, Wick's corner, **Bix**'s Salvage Shack (a hermit crab in a paint can, selling
the story upgrades for Hue Shards), and the Postcard Album. It runs about 40 minutes on a
first playthrough: three acts of three levels.

| Act | Levels | Set piece |
| --- | --- | --- |
| 1. The Drowned Quarter | Low Tide Landing · Fogbound Alleys · The Rust Docks | the Big Barnacler in the dredger |
| 2. The Old Heights | The Flooded Arcade · Rooftop Washlines · The Last Broadcast | Mother Undertow in the PRISM NEWS studio |
| 3. The Pale Tide | Lighthouse Climb · Pallor's Wake | Admiral Pallor (3 phases) |

- **Island mechanics.** *Tides*: a bell rings, then bleach floods the low ground; get above the
  high-water mark. *Bleach fog* fades you out (ink, then health); paint the floor under a
  beacon to light it, and its glow burns the fog back. *Gusts*: streamers whip, then the wind
  shoves you; swim in your ink or shelter behind a windbreak. *Tide locks*: paint a valve wheel
  and the water (and every barge on it) rises or drains. The Underside's mechanics come back
  too: rails (laundry lines), crumbling roofs, updrafts, belts, sponges, membranes, arenas,
  timed switches, a rising flood to outrun.
- **New Wan**, each with a tell and a counter: *Mistral* (a fog wisp; shots slip through it
  until it puffs up to blow, so hit it while it inhales), *Barnacler* (a shell turret; it only
  takes hits while open and glowing, though bombs chip it), *Undertow* (an eel in the pools;
  ripples mark where it will land, then it flops on dry ground and can be splashed).
- **Collect** 25 Lost Postcards (old Old Prism, with captions) and Hue Shards.
- The ending relights the Chroma Lantern, and Wick and Bix hand over the Tidebreaker and the
  Wayfinder gear. The Wayfinder (the boat) takes you back and forth whenever you like.

Progress (name, look, gear, coins, level, weapons, house, story, island story, achievements, settings) is
saved in your browser.

## Under the hood

- **Paint system:** every paintable surface has its own region in a 2048² atlas
  (R = team A, G = team B, B = baked ambient occlusion). Splats are drawn on the CPU,
  which gives exact turf counts and "what am I standing in" checks. Only the changed
  rectangles are uploaded each frame. A shader patch turns that data into thick, glossy wet
  ink with wall drips: the coverage gradient (two neighbouring atlas taps) raises a rounded
  edge on every blob, noise gives wobbly edges, soft ripples and mottling, each blob's rim is
  a little darker, and a wet top coat adds tight sun glints and fresnel sky reflections
  (5 texture taps per pixel; the look constants are `INK_LOOK` in `world/paint.js`). How much
  each weapon paints is tuned globally by `PAINT_TUNE` in `actors/weapons.js` (splat radius,
  trail spacing, roller width).
- **Rendering:** HDR half-float pipeline with 4× MSAA, a mip-chain bloom, ACES tone
  mapping, sky-based image lighting, shadows that follow the player, a water shader,
  outlined characters, distance-based level of detail, and instanced props. The news
  studio renders into a texture for the plaza's big screen.
- **Gameplay:** capsule-versus-solid physics; projectile, beam, melee and shield combat;
  bomb, sticky, skid and sprinkler subs; and bots with A* grid navigation and per-class
  behaviors (they spin up splatlings, draw bows, tap brellas and dodge-roll).
- **Audio:** fully synthesized with WebAudio. Music uses distorted guitars, slap bass and a
  formant "singer" in gibberish; there are 17 tracks (three battle songs with
  final-minute variants, plus shop, news and story tracks), along with 3D-panned sound
  effects and ambience.

## Dev / QA

```bash
node chroma/tools/smoke.mjs               # paint counts, collision, raycasts, pathfinding, module imports
node chroma/tools/shot.mjs "index.html?quick&skipintro&qa&autoplay" battle.png --wait 20000
node chroma/tools/playtest.mjs plaza      # drives real keyboard/mouse input
node chroma/tools/flowtest.mjs            # title -> house (creator) -> plaza -> tower -> CPU lobby -> battle
node chroma/tools/towertest.mjs           # tower floors, elevator, terminals, minigame, exit
node chroma/tools/nettest.mjs [--peerjs]  # two-player private match (local or real transport)
node chroma/tools/quicktest.mjs [--peerjs] # two-player online quick match
node chroma/tools/housetest.mjs           # house: grab a weapon, door, plaza + back, buy, decorate, reload
node chroma/tools/storytest.mjs [s1 s2 s3 hub shop migrate cycle ending l1..l15] [--shots]  # story (STORY_SLOW=<factor> on slow machines)
node chroma/tools/modetest.mjs            # Zone Clash + Hue Hoops CPU matches on 2 stages: captures / frequent scoring / results, plus a scripted Hue Hoops shot-assist check
node chroma/tools/scopetest.mjs           # charger scope: mouse / F / gamepad charge, zoom, lens + reticle, slower look, release fires, scope: false
node chroma/tools/stagecheck.mjs [stage]  # layout checks: z-fighting faces, overlapping solids, nav islands, spawns, mode spots
node chroma/tools/stagetest.mjs [stage ...] [--no-match] [--time 60] [--audit-only] [--bench-only]  # per stage: layout checks, screenshots
                                          # (map, obliques, spawn, mid, lobby preview), decor-vs-geometry audit, render cost,
                                          # and a short bot Turf Rush checking nav to key spots + coverage for both teams;
                                          # the audit lists decor clipping into the level and props you could walk through
node chroma/tools/weapontest.mjs [sheet wall battle rewards collection net] [--only id,id]  # every weapon: in-hand sheet + clipping, house wall, fires/sub/special in a battle; story rewards; collection; remote players see rewards
node chroma/tools/islandtest.mjs [secret hub i1..i9 a1 a2 a3 cycle migrate] [--shots]  # story 2 + the way there (ISLE_SLOW=<factor>)
node chroma/tools/nettest.mjs --mode zones|hoops  # online private match in a new mode
node chroma/tools/shot.mjs "index.html?quick&skipintro&qa&autoplay&fast&sim=5&mode=hoops&stage=mesa&time=60" hoops.png --wait 40000
node chroma/tools/overlaptest.mjs [plaza tower house hub hub2 hub3 gear heads] [--shots] [--all] [--quick]  # model overlap audit
node chroma/tools/shot.mjs "qa.html?view=over&n=0" ink.png --seed 7 --wait 6000   # same splats every run (before/after ink shots)
```

`overlaptest.mjs` checks that models fit together. For each scene it reports props cutting
into each other (real vertex-in-mesh depth, not just boxes), coplanar faces that will z-fight,
props floating above or sunk into what's under them, and characters standing in colliders,
props, each other or a spawn point, with their feet and seats checked. `gear` builds a
Chromeleon in every hat × crest × clothes × shoe style and pose, measures part-against-part
clipping, sits one on every seat in the furniture catalog, audits every catalog piece (stands
on the floor, stays in its footprint, `top` matches its surface) and renders contact sheets.
`heads` is the quick loop for fitting hats. Intended contacts go in its `ALLOW` list (each with
a reason), so the run is clean when it exits 0. Reports and sheets: `chroma/qa/overlap/`.
The page-side code is in `tools/overlap-probe.js` (scenes) and `tools/overlap-gear.js` (characters).

URL flags:

| Flag | Effect |
| --- | --- |
| `?quick` | Straight into a battle |
| `?plaza` | Straight into the plaza |
| `?house` | Straight into your house |
| `?story[=hub\|hub2\|hub3\|l1..l15]` | Straight into story mode (a hub or a level) |
| `?tower[=0..5]` | Straight into the Clash Tower (optionally on a floor) |
| `?island[=ihub\|i1..i9\|boat]` | Straight into story 2 at Old Prism (the hub, a level, or the boat ride over) |
| `&mode=turf\|zones\|hoops` | Pick the mode for `?quick` (Turf Rush, Zone Clash, Hue Hoops) |
| `&stage=terminal\|skyline\|fizzwater\|mesa\|frostbite\|pier\|ruins\|gale\|railyard` | Pick the stage |
| `&weapon=<id>` | Pick the weapon |
| `&skill=easy\|normal\|hard` | Bot difficulty |
| `&time=<seconds>` | Match length |
| `&skipintro` | Skip the battle intro |
| `&nonews` | Skip the news broadcast |
| `&autoplay` | A bot drives your character |
| `&qa` | Low-cost rendering for headless runs |
| `&fast` | Bigger frame-time cap, so slow headless runs advance faster |
| `&sim=<n>` | QA: run n simulation steps per rendered frame (headless GPUs are slow) |

Screenshots go to `chroma/qa/` (git-ignored).

<details><summary>Spoiler for testers: the way to Old Prism</summary>

Behind the practice yard, hop the waist-high wall onto the waterfront strip and head west
along the parapet. Squeeze between the dumpster and the parapet into the corner. The bottom of
the south-west block's wall there is a painted canvas: walk into it. The passage runs west
through the block to an old door, then rough steps lead down a crevice in Lighthouse Point to
a sea cave with a dock. The boat is only there once The Underside is finished (Baron Grisaille
beaten and the ending seen). `world/cove.js` has the geometry; `islandtest.mjs secret` walks it.
</details>

---

CHROMA CLASH is an original game. Its characters, names, art, music and levels are all
made for this project.
