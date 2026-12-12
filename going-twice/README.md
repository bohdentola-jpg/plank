# Going Twice

Bid blind on storage units. Hope for the best.

A small 3D storage-auction game for the browser. You get a few seconds with a
flashlight at the door, then you bid against the regulars. If you win, you dig
through what you bought one thing at a time: a box of old mugs, a dresser, a
shoebox full of baseball cards. Most of it is junk. Some of it isn't.

Works on desktop and phones. No install, no build step.

## Playing

- **The board.** Each day has three auctions at whichever lots you've unlocked.
  Flyers tell you how busy each one will be, and sometimes who the unit belonged to.
- **The look.** The door goes up and you get a short timer. Move the flashlight
  around (mouse, or drag on a phone) and hold it on something to get a read on it.
  Better gear means a wider beam, more time and sharper guesses.
- **The bid.** Tap **Bid** to raise. The regulars each have their own budget and
  temper. Some chase anything, some fold early. You can drop out at any point.
- **The dig.** Tap things to pull them out. Good finds get a closer look. Card
  packs and shoeboxes can be ripped right there, or kept sealed and sold for a
  safe price. Safes need a drill, or a locksmith kit.
- **Your unit.** Whatever you keep goes on the shelves of your own unit. Sell to
  the dealer (prices move with what's hot this week, and you can haggle once a
  day), fill the binder, buy gear, pay rent every seven days, and move up to a
  bigger unit when you run out of room.

Six lots unlock as your net worth climbs: Sunny Acres, Fenwick Lockers,
Westside Climate, Hillcrest Barns, Port Juniper and the Lindqvist Vault. Each one
looks different, holds different stuff and draws a different crowd.

Keys: **Space** or **Enter** bids, **Esc** closes sheets.

## Running it

It's a static site. Serve the folder with anything, for example:

```bash
cd going-twice
python3 -m http.server 8000
# open http://localhost:8000
```

Or run the repo's `serve.py` from the root and open `/going-twice/`.
Opening `index.html` straight from disk won't work, because browsers block ES
modules on `file://`.

Progress saves to `localStorage`.

## How it's made

Plain ES modules and a vendored copy of three.js (r160). Every model, texture and
sound is made in code: no image or audio files apart from the fonts.

| File | What's in it |
| --- | --- |
| `src/main.js` | boot, title screen, menu |
| `src/home.js` | your unit, the board, selling, gear, collection |
| `src/day.js` | an auction day: look, bid, dig, receipt |
| `src/auction.js` | the bidding AI |
| `src/world.js` | building day and home scenes, the crowd, the flashlight |
| `src/facilities.js` | the six lots and their buildings |
| `src/unit.js` | filling a unit with props and what's hidden in them |
| `src/items.js` | ~170 item types, conditions, rarity variants, prices |
| `src/cards.js` | generated trading cards (players, sets, years, grading) |
| `src/models*.js`, `src/kit.js` | low-poly model builders |
| `src/tex.js` | canvas textures |
| `src/people.js` | the regulars and the auctioneer |
| `src/stage.js`, `src/reveal.js` | close-up item reveals, card rips, thumbnails |
| `src/audio.js` | WebAudio sound effects |
| `src/state.js` | save data, ranks, unit sizes, upgrades, the daily roll |
| `src/ui.js` | DOM helpers: panels, sheets, toasts, labels pinned to 3D points |

Fonts are self-hosted: Permanent Marker, Courier Prime and Saira Stencil One
(all SIL Open Font License).

### Test URLs

- `?gallery` lays every model out on a grid, 48 to a page (`&page=1` for the next page, `&only=<name>` to filter)
- `?qa` exposes `window.__go` and lets the sim keep up on slow headless machines
- `?qa&fac=harbor&cash=5000` skips straight to an auction at a lot
- `?debug` exposes `window.__go` without changing the game speed
