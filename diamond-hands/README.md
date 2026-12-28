# Diamond Hands

A blocky mining game with a casino in the middle of the map. You and your friends owe the
House. Dig ore, sell it while the price is good, gamble the proceeds, and pay the vault
before dawn. The debt grows every day. Clear day 7 and you own the casino. Come up short and
the run is over. Pretend money only.

| | |
| --- | --- |
| ![The front door](docs/title.jpg) | ![TNT crash](docs/crash.jpg) |

## Play with friends

**Windows:** double-click `play.bat`. **Mac or Linux:** `python3 serve.py`. Nothing to install
besides Python 3.

The window prints two addresses. Open the `localhost` one yourself and send friends on your
Wi-Fi the other. For friends elsewhere, run a tunnel and send them the https link:

```bash
cloudflared tunnel --url http://localhost:8100
```

Everyone who opens the address joins the same table, up to 12 people. Anyone who can reach
the address can join, so only share it with people you want there. Use `--local` to keep it to
your own computer.

## What there is to do

| Place | What happens |
| --- | --- |
| The mine | Stairs on the plaza lead down. Coal and iron up high, gold, emerald and diamond deep |
| Lucky blocks | Break one for cash, ore or TNT that is already lit |
| Cashier | Ore prices drift, spike and crash. Sell, or go double or nothing on the whole haul |
| Slots | Shared jackpot that grows with every spin |
| Roulette, blackjack, TNT crash, pig races | One shared round for the whole table |
| Coin flips | Challenge the room. Friend against friend has no house cut |
| Mines | Pick tiles, find diamonds, leave before you find the TNT |
| The forge | Gamble money on a better pickaxe. From +4 a failed strike costs a level |
| Shop | TNT, torches, a head lamp, spring boots, one very expensive gold brick |
| The vault | Where the debt gets paid. Once it's covered, anyone can ring in the next day |

At night, debt collectors hunt anyone outside the casino grounds and take 15% of what you're
carrying. Three hits with a pickaxe sees them off.

| Key | |
| --- | --- |
| WASD, Shift, Space | move, run, jump |
| Left / right click | dig or hit / place |
| 1-9, wheel | pick an item |
| E | use the table in front of you |
| H (hold) | go back to the casino |
| Tab | friends: gifts, emotes, who has what |
| T | chat |
| V, M, Esc | camera, mute, pause |

Phones and tablets get an on-screen stick and buttons.

## How it works

- `src/sim.js` is the whole game: money, casino, blocks, collectors, the debt. It runs in the
  host's browser and has no rendering or network code. `src/games.js` holds the odds.
- `src/net.js` connects players. `serve.py` relays WebSocket messages, or the claude.ai `room`
  capability does when the page is published as an artifact. If the host leaves, another player
  takes over and open bets are refunded.
- `src/world.js` generates the island and its light from a seed, so only edits are sent.
- Textures, models, sound and music are generated in code. Fonts are Jersey 15 and Rubik (OFL).

The host's browser deals the cards, so a host who edits the code can cheat. Play with people
you like.

```bash
node tools/test.mjs
```

checks the return on every game, that bets never create money, a full run, and the world
generator.
