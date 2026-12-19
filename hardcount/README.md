# HARD COUNT

*Seven a side. Full pads. Every lateral on the table.*

A 7-on-7 tackle football game that looks and plays like a 2005 console game,
shown the way MIDNIGHT FREQUENCY is, on an old CRT, but with the cabinet taken
off: a bare 4:3 picture tube as big as your window, with curved glass,
scanlines, bloom on the stadium lights and channel-change static between
screens. It has its own look on top: varsity block lettering (the jersey and
end zone face), titles in jersey twill, HARD COUNT red and broadcast gold.
Everything is generated in code: the players, the seven stadiums, the crowd,
the band, the play art, the music. No art or audio files, no build step. It
plays with a PS5 DualSense (any standard controller works, and so does the
keyboard).

![A run play at Bayside Stadium](docs/hc-action.jpg)

## Run it

**Windows:** double-click **`hardcount.bat`** in the repository root. It starts a
little local server (Python if you have it, PowerShell if you don't) and opens
the game in your browser. Keep the window open while you play.

**Mac / Linux:**

```bash
python3 serve.py --open hardcount/
```

Any static server works (`http://localhost:8000/hardcount/`); ES modules need
http://, not file://. Plug in the DualSense over USB or Bluetooth and press any
button: the TV says **DUALSENSE CONNECTED**, the button prompts switch to
PlayStation glyphs, and the controller rumbles on contact. A second controller
is player 2.

### On your phone

**`hardcount/dist/hardcount-mobile.html`** is the whole game in one file (about
1.8 MB, nothing else to download). Put it on the phone and open it in the
browser, held sideways. On a phone the picture fills the whole screen (no TV
tube) with the controls over it, and it plays like the mobile football games:

- **Play calling**: formation tabs across the top, every play a card with its
  diagram. Tap a card to call it, or **COACH'S PICK**. **FLIP** mirrors it, and
  ❚❚ pauses.
- **The stick**: put your left thumb down anywhere low on the left and it
  appears there. Push it all the way out to sprint.
- **The ACTION button** (big, bottom right) does whatever the moment needs:
  **SNAP**, **SCRAMBLE** in the pocket, **PITCH** on the option, **JUKE** with
  the ball, **SWITCH** or **TACKLE** on defense, **SWAT** at a pass, **FAIR
  CATCH**, and **KICK** → **POWER** → **ACCURACY** on the kick meter. Beside it
  are the moves for that moment: a small **THROW AWAY** next to **SCRAMBLE**;
  **SPIN**, **STIFF ARM** and **HURDLE** with the ball (**SLIDE** instead of
  hurdle for a quarterback); **HIT STICK**, **STRIP** and **SWITCH** next to the
  ball carrier.
- **Throwing**: each receiver has a small numbered marker just above his
  helmet, 1 to 4 left to right, colored by who's open (green), tight (gold) or
  covered (red). Tap a number (or his helmet) for a touch pass. Hold it for a
  bullet: the marker turns orange when it's a bullet. A touch on or near a
  number always throws, and never moves the stick.
- **Scrambling**: you can move the quarterback around the pocket with the
  stick and still throw. **SCRAMBLE** tucks the ball and runs: he takes off
  through the best gap until you steer him, the numbers go away, and the
  runner's moves come up.
- The coin toss and penalties ask with two big buttons. The ❚❚ button pauses.
  Menus (and Road to Glory's phone) get an on-screen d-pad and ✕ ◯ □ △.

On Android, download the file and open it with Chrome (tap it in Downloads or
Files). An iPhone won't run it from the Files app, because the preview there
turns JavaScript off, so give Safari a link to it instead. One way is to put it
on any web host. Another is to serve it from a computer on the same Wi-Fi:
`python3 -m http.server 8000 --bind 0.0.0.0 --directory hardcount/dist`, then
open `http://<the computer's IP address>:8000/hardcount-mobile.html` in Safari.
(`serve.py` only answers the computer it runs on, so it won't do for this.)
In Safari, **Share → Add to Home Screen** makes the link open full screen like
an app.

After changing the code, rebuild the file with
`node hardcount/tools/build-mobile.mjs`. For working on the phone version,
`hardcount/mobile.html` runs it straight from the source, and `?mobile=1` turns
the touch controls on for any game URL.

## Modes

The main menu is a huddle: you're the quarterback, and the modes are the plays
on your wristband.

| | |
| --- | --- |
| ![The huddle main menu](docs/hc-menu.jpg) | ![The coin toss at midfield](docs/hc-coin-toss.jpg) |

- **Road to Glory.** Build a player (quarterback, running back, receiver, tight
  end, linebacker, corner or safety; an archetype; name, number, skin tone,
  hair and hair colour (the helmet comes off while you choose them), build
  from lean to jacked, slim or big shoulder pads; your high school) under the lights on a Friday night, then live a career off a flip
  phone: a senior season in high school, signing day with the offers your stars
  earned, up to four years of college (declare after three), the Sevens League
  draft on TV, a pro career, and retirement into the Hall of Fame. Texts from
  coaches and your mom, headlines, standings, a schedule, and XP to spend on
  training. In games you only control your own man (a quarterback also calls
  the plays and takes the snaps; the coach makes every other call: the try,
  penalties): when you're not on the field the broadcast fast-forwards like a VCR.
- **Free Play.** The captains meet the referee at midfield. Any two of 16 pro
  teams, 24 colleges or 12 high schools, seven stadiums (a Friday-night high
  school field, a college bowl, a waterfront pro stadium, a dome, an
  industrial bowl, a snowy horseshoe, a city park), time of day, weather,
  quarter length and skill level. One player against the CPU, two players head
  to head, or watch the CPU play itself.
- **Practice.** Offense reps and defense reps from the 25 that reset every snap,
  the two-minute drill (down four, 2:00, three timeouts), a ten-kick field goal
  ladder, and kick returns. A coach comments on every rep and the clipboard
  keeps your best sessions.
- **Playbook.** Every play drawn on a chalkboard, and run live against any
  defense with the trails left on the slate.
- **Hall of Fame.** The record book (single-game records with names and dates),
  the trophy case from Road to Glory, and the plaques of the players you retired.
- **Options.** The TV's own blue on-screen menu: picture (CRT effect, internal
  resolution, auto quality), sound (music, effects, crowd, captions, the PA
  announcer), gameplay (skill level, quarter length, accelerated clock, field
  size, penalties, fatigue, camera, pass lead, auto switch) and vibration.

| | |
| --- | --- |
| ![Signing day](docs/hc-signing-day.jpg) | ![The draft](docs/hc-draft.jpg) |
| ![The playbook](docs/hc-playbook.jpg) | ![The field goal ladder](docs/hc-practice.jpg) |

## The football

- **The field.** Sevens: 80 yards goal line to goal line, 40 wide, 10-yard end
  zones, hash marks 10 yards apart (a full 100 × 53⅓ field is an option).
  Offense: quarterback, center, two guards and three skill players. Defense:
  two linemen, two linebackers, two corners and a safety.
- **The rules.** Four downs to make ten. Touchdowns, extra points (or go for
  two), field goals, safeties, punts, kickoffs and touchbacks, a 25-second play
  clock, three timeouts a half, the two-minute warning, overtime. Penalties
  with a flag on the field and your call to accept or decline: offside (a
  lineman jumping at your hard count, or your own man lined up over the ball),
  delay of game, holding, pass interference, illegal forward pass, intentional
  grounding, roughing the passer, face mask.
- **The playbook.** 56 offensive plays in 12 formations (gun spread, trips,
  bunch, empty, pistol, I-form, singleback, flexbone, wishbone, wildcat, goal
  line) and 16 defenses (cover 0 to quarters, Tampa 2, spy, fire zone and the
  blitzes, bear front, goal line, prevent).
- **Laterals and trick plays.** Any player can pitch it backward at any time (L1)
  and a lateral on the ground is a live ball. Hook and ladder, flea flicker,
  double pass, halfback pass, statue of liberty, reverse, Philly special, rugby
  sweep, and the option game: zone read, speed option, inverted veer, midline,
  triple option, wishbone pitch. Kick returns have a reverse and a throwback.
- **The game.** Every player is simulated with ratings (speed, strength, hands,
  route running, coverage, block shedding and more): routes and reads, man and
  zone coverage, pass rush against pass protection, pursuit angles, broken
  tackles, gang tackles, fumbles, tipped passes, fatigue. CPU coordinators call
  plays by down, distance, score and clock.
- **The players.** Every player is built from his height, weight and position
  and his own look: how muscular he is, how big his pads are, the shape of his
  jaw, chin, nose, brow and cheekbones. Jersey sleeves stretch over the pads,
  arms pump fore and aft without ever crossing the body, legs drive under the
  hips, bodies bank into real turns (and only real ones) and plant on a hard cut.
- **The broadcast.** Score bug, yellow first-down line, network bug, closed
  captions from the booth, a PA announcer, a crowd that reacts to what happens
  (and to whose fans they are), a band, officials with flags and signals, a
  coin toss, halftime and final box scores, instant replay with free camera
  and a telestrator, and the stadium scoreboards keeping score.

![Touchdown](docs/hc-touchdown.jpg)

## Controls

| Situation | DualSense | Keyboard |
| --- | --- | --- |
| Menus | D-pad or stick, ✕ select, ◯ back, L1 / R1 tabs | arrows or WASD, Enter, Esc, Q / E |
| Play call | stick moves across the wristband, L1 / R1 formations, ✕ call, △ flip, □ coach's pick | arrows, Q / E, K, I, J |
| Before the snap (offense) | ✕ snap, □ hard count, △ audible, R1 hot route, L1 motion | K, J, I, E, Q |
| Quarterback | ✕ ◯ □ △ throw to that receiver (tap for touch, hold for a bullet), L2 + stick to lead the throw, L1 pump fake, R3 throw it away, L3 tuck it and run | K L J I, Z, Q, V, C |
| Ball carrier | stick runs, R2 sprints, L1 lateral, □ stiff arm, ◯ spin, △ hurdle, ✕ dive, R1 protect the ball, right stick juke / truck / spin | WASD, Shift, Q, J, L, I, K, E, arrows |
| Defense | ◯ switch player, ✕ dive tackle, □ strip, △ jump / swat, right stick ↑ hit stick, ↓ cut tackle, R2 sprint | L, K, J, I, arrows, Shift |
| Kicking | stick aims, then ✕ to start the swing, ✕ for power, ✕ for accuracy | A / D, K |
| Anytime | OPTIONS pause, touchpad timeout, CREATE instant replay | Esc, T, R |

On run plays the handoff is automatic and you take the ball carrier; on the
option the quarterback rides the mesh and makes the read himself until you
grab the stick (✕ give, △ keep, L1 pitch). On a phone the controls are on the
screen: see [On your phone](#on-your-phone).

## Under the hood

- `src/sim/` is a headless football simulation (no three.js): a fixed 60 Hz
  step, players as bodies with ratings, a rules engine, and the play AI. It
  runs in Node for the tools below.
- `src/gfx/` builds the players (skinned, kitted per team, animated from the
  sim's action contract), the stadiums (field paint, stands, lights, crowds,
  scoreboards, weather), the logos and the play art.
- `src/match/` is the broadcast: cameras, the HUD, the wristband, controls,
  the booth, officials, replays, sound and the practice drills.
- `src/audio/` synthesizes everything with WebAudio: hits, whistles, the QB's
  cadence, the crowd (formant-synthesized voices), the band and the music.
- `src/mobile/` is the phone version: the touch overlay (stick, ACTION button,
  move chips, receiver numbers, menu pad) and the play-call cards. It feeds a
  virtual pad into player 1, so the game underneath doesn't know it's a phone.
- See `DESIGN.md` for the module contracts.

Quality steps itself down (internal 3D resolution, multisampling) if the frame
rate sinks, and back up when there's headroom.

### Tools

```bash
node hardcount/tools/simgame.mjs 8          # play 8 CPU-vs-CPU games headless, print box scores and averages
node hardcount/tools/playbench.mjs run 300  # run a kind of play many times and tally the outcomes (--off id --def id)
node hardcount/tools/drive.mjs "screen=practice" script.json   # drive the real game in Chromium
node hardcount/tools/build-mobile.mjs       # bundle the game into dist/hardcount-mobile.html (fetches esbuild via npx if needed)
```

`drive.mjs` steps are `{ key }`, `{ wait }`, `{ until: 'js', timeout }`,
`{ eval: 'js' }`, `{ shot: 'name.png' }`, and with `{ dualsense: true }` first,
a virtual DualSense: `{ pad: 'cross' }`, `{ stick: [lx, ly, rx, ry], hold }`
(rumble requests are collected in `window.__rumbles`). `{ manual: true }` makes
the frames deterministic from there on: `{ frames: n }` advances, `{ film: { n,
every, prefix } }` shoots a contact sheet of whatever is playing. `VW=1600
VH=900` sets the window size. URL shortcuts:
`?screen=match&home=pht&away=det&qa=play` (straight to a first and ten),
`qa=kick&kicking=home`, `screen=practice`, `screen=playbook`, `screen=gallery`
(every animation; `mode=hands` for the hands at fixed curls, `mode=closeup` for
heads and faces (`hairs=twists,afro,…` picks the bare-headed styles, `rot=0`
stops the turntable), `focus=x,y,z&cam=az,el,dist` to aim the camera),
`screen=venueview` (the stadiums).
