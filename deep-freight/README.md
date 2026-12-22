# Deep Freight

Loot a building that never ends, one lift ride at a time. For one to four players, in the browser.

## A round

1. **The room.** Everyone lines up in front of the lift. Shop, change hats, dance, press Ready.
2. **The lift.** First person, crew beside you. Vote on a floor, or type a secret one on the keypad.
3. **The floor.** Top-down and against the clock. Grab things, walk them into the lift, mind the residents.
   Too much weight snaps the cable. Knocked-out friends can be carried back.
4. **Go deeper, or ride up and sell.** Take turns haggling with buyers. Rent is due every third day.

Every kind of floor has its own layout: bedrooms off hotel corridors, one huge office, a theatre with stalls and
stage, islands over lava, caves, a mirrored palace, metro platforms with a live train. The ground differs too:
water slows you, ice slides, belts carry, burners and lasers keep time. 28 kinds of resident and 6 bosses live down
there, each with favourite floors. A floor holds 2 to about 13 of them, depending on depth and crew size.

Solo is the same game without the vote. Solo and hosted crews keep separate tills.

Walk with WASD or arrows (you face the way you walk). Click or E grabs, Space throws or swings, Shift sneaks,
Q shuts the doors, 1 to 7 use supplies, T chats, V turns the microphone on, G points. Touch and gamepads work too.

## Put it on Netlify

1. In Netlify, choose **Add new project**, then **Import an existing project**, and pick this repository and branch.
2. Set **Base directory** to `deep-freight`. Leave the rest: `netlify.toml` fills it in.
3. Deploy, open the site, press **Open a crew**, and send friends the link or the four-letter code.

Dragging a folder onto Netlify will not work for online play, because the room-code function needs the build.

## Play on your own computer

`npm start` in this folder, then open http://localhost:8080. Needs Node 18 or newer. Room codes work here
too, so two windows can play each other.

## How online play works

- The person who starts the crew runs the game in their browser. Friends connect straight to them (WebRTC).
  If the host leaves, the game ends.
- The Netlify function only introduces people: it holds a room code and the connection details for a few minutes.
- Direct connections mean players in a crew can technically see each other's IP address. Play with people you know.
- Some school, office and mobile networks block direct connections. To cover those, rent a TURN relay and set
  `TURN_URLS`, `TURN_USERNAME` and `TURN_CREDENTIAL` in the site's environment variables. Anyone who opens a room
  receives those credentials, so use ones with a spending limit.
- Voice is off until each player turns it on. It fades with distance, walls muffle it, and the Listener hears it.

## Where things are

| File | What it does |
| --- | --- |
| `src/sim.js`, `src/foes*.js`, `src/map.js` | All the rules, with no graphics |
| `src/plans.js` | The layout of every kind of floor |
| `src/data.js` | Items, residents, prices, codes |
| `src/net.js`, `netlify/` | Connections, voice lines, room codes |
| `src/view.js`, `src/ground.js` | Floors, seen from above |
| `src/stage.js`, `src/world.js` | The room, the lift and the shop |
| `src/angler.js` | The crew: one anglerfish model and all its moves (`node tools/studio.mjs - check` tests that nothing overlaps) |
| `src/models*.js` | Residents, hats and things |
| `src/main.js` | Controls and screens |

## Checks

`npm test` plays the rules, every kind of floor and every resident. `node tools/test-walk.mjs` holds a real key down
and checks that you walk. `node tools/tour.mjs outDir hotel,metro` photographs whole floors from above. `node tools/test-server.mjs` checks room codes, `node tools/test-online.mjs` runs three
real browsers through a game with voice, and `node tools/bot.mjs` measures pace. The browser checks need
Playwright.
