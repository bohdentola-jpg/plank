# Meadowlark

A cosy homestead game set in 1880. Bring a family west, learn the ropes at camp, claim a plot by the river, mend the house, plant a field, and help raise a town.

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
| Do the thing | Round button, bottom right | E or Space | ✕ |
| Change tool or seed | Tap the bar | 1–9, or [ and ] | L1 / R1 |
| Guide someone else | Tap a portrait | Tab | R2 |
| Look around | Drag on the right, pinch to zoom | Q / R, right-drag, wheel | Right stick |
| Almanac | Red book | B | △ |
| Repairs and yard | Hammer | V | Create |
| Pause | Cog | P or Esc | Options |

## Saving

The game saves by itself in the browser you play in, in three volumes. Clearing that browser's data clears the saves, and they don't travel between devices.

## Where things are

| File | What it holds |
|---|---|
| `js/people.js` | Families, neighbours, townsfolk and what they say |
| `js/items.js` | Crops, goods and prices |
| `js/state.js` | The rules: money, food, jobs, town buildings, the calendar |
| `js/events.js` | Raising days, auctions, dances, the fair, weddings |
| `js/story.js` | Title, camp, choosing a plot, the wagon ride, the lessons |
| `js/sim.js` | Who does what, the field, the animals |
| `js/tunes.js`, `js/audio.js` | The music and the band that plays it |

Three.js is included under its MIT licence (`vendor/three.LICENSE`). The typefaces are Holtwood One SC, League Gothic, Old Standard TT and Vast Shadow (SIL Open Font License) and Homemade Apple (Apache License 2.0). The tunes are arranged in code from traditional, public-domain melodies alongside original ones.
