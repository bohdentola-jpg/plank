# Deep Freight

Top-down co-op looting for one to four players, in the browser.

## Put it on Netlify

1. In Netlify, choose **Add new project**, then **Import an existing project**, and pick this repository and branch.
2. Set **Base directory** to `deep-freight`. Leave the rest: `netlify.toml` fills it in.
3. Deploy, open the site, press **Start a crew online**, and send friends the link or the four-letter code.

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
| `src/sim.js`, `src/foes.js`, `src/map.js` | All the rules, with no graphics |
| `src/data.js` | Items, residents, prices, codes |
| `src/net.js`, `netlify/` | Connections, voice lines, room codes |
| `src/view.js`, `src/models*.js` | The picture |
| `src/main.js` | Controls and screens |

## Checks

`npm test` plays the rules. `node tools/test-server.mjs` checks room codes, `node tools/test-online.mjs` runs three
real browsers through a game with voice, and `node tools/bot.mjs` measures pace. The browser checks need Playwright.
