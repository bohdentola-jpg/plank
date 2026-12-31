# Meadowlark

A cosy homestead game set in 1880. Bring a family west, pick a claim at the land office, mend a broken log cabin on the open plain, plant a field, fill the cellar before winter, and help raise a town.

It is plain HTML, CSS and JavaScript. There is nothing to install or build.

## Put it on Netlify

**Quickest:** go to <https://app.netlify.com/drop> and drag this `meadowlark` folder onto the page.

**From GitHub:** choose *Add new site → Import an existing project*, pick this repository, and set **Base directory** to `meadowlark`. Leave the build command empty. The settings are in `netlify.toml`.

If the whole repository is already a Netlify site, the game will also be at `/meadowlark/` once this branch is merged.

## Full screen on an iPhone

1. Open the Netlify address in Safari.
2. Tap **Share**, then **Add to Home Screen**.
3. Open it from the new icon and turn the phone sideways.

Safari on iPhone doesn't let a web page fill the screen by itself, so the home-screen icon is what gives you full screen. After the first visit it also plays without a signal.

## Play it on your own computer

Browsers won't run it from a double-clicked file, so serve the folder:

```
cd meadowlark
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Controls

| | Touch | Keyboard & mouse | PS5 controller |
|---|---|---|---|
| Walk | Drag on the left, or tap where to go | WASD or arrows, or click | Left stick |
| Do the thing | The words above the tools, or tap the thing itself | E or Space | ✕ |
| Work along a row | Hold the words and walk | Hold E and walk | Hold ✕ and walk |
| Change tool or seed | Tap the bar | 1–9, or [ and ] | L1 / R1 |
| Guide someone else | Tap a portrait | Tab | R2 |
| Look around | Drag on the right, pinch to zoom | Q / R, right-drag, wheel | Right stick |
| Almanac | Red book | B | △ |
| Repairs and yard | In the Almanac, or tap the house | V | Create |
| Stores | In the Almanac, or the trunk indoors | I | □ |
| Sound and saving | In the Almanac | P or Esc | Options |

## How it goes

The screen shows only the family, a small red book, and the tools. Everything you've to do is written in the book, on the Tasks page, and nowhere else.

Your land is a long way from anywhere. Walk to a signpost at its edge to set off for the store, the timber or the neighbours. The people you leave behind carry on working.

Nothing grows in winter. About twelve days' food in the root cellar and sixty sticks on the woodpile will see you through. If you fall short, it's a hard winter, but nobody is lost and the farm stays yours.

## Saving

The game saves by itself in the browser you play in, in three volumes. Clearing that browser's data clears the saves, and they don't travel between devices.

## Where things are

| File | What it holds |
|---|---|
| `js/people.js` | Families, neighbours, townsfolk and what they say |
| `js/items.js` | Crops, goods and prices |
| `js/state.js` | The rules: money, food, jobs, town buildings, the calendar |
| `js/events.js` | Raising days, auctions, dances, the fair, weddings |
| `js/story.js` | Title, the land office, the wagon ride, each morning |
| `js/travel.js` | Going from one place to another |
| `js/world.js` | The four claims, the town and the timber |
| `js/cabin.js` | The house, and how it looks at each stage of repair |
| `js/sim.js` | Who does what, the field, the animals |
| `js/tunes.js`, `js/audio.js` | The music and the band that plays it |

Three.js is included under its MIT licence (`vendor/three.LICENSE`). The typefaces are Holtwood One SC, League Gothic, Old Standard TT and Vast Shadow (SIL Open Font License) and Homemade Apple (Apache License 2.0). The tunes are arranged in code from traditional, public-domain melodies alongside original ones.
