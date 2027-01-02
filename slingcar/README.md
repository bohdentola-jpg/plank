# Slingcar

Pull back the slingshot, let go, and steer. The launch is the only push you get: how far
you roll is up to your upgrades and your driving.

**Play:** from the repo root run `python3 serve.py`, then open `http://localhost:8000/slingcar/`.
No build step, no install. Made for a phone held upright, works on desktop too.

| | Touch | Keyboard |
| --- | --- | --- |
| Launch | drag down, let go | hold Space, let go |
| Steer | thumb anywhere = joystick | A D / arrows |
| Tilt in the air | joystick down = nose up (float further), up = nose down (drop sooner) | S W / arrows |
| Skip the ending | tap | Enter |
| End the run early | | Esc |

**Upgrades.** Distance earns coins for Slingshot (launch speed), Car (keeps its speed longer,
steers better in the air) and Income. Every 5th level changes the look: gold wheels, then a new
car, then the map's goal car (level 15), then gold wheels for that; plain rubber, then elastic, and so on. Seaside builds one car up: bare frame, body
panels, finished Supercar. All three upgrades cost the same at the same level (20, 25, 35, 45, ...).

**The base run.** A level 1 run on Seaside is copied from a recording of the ad: a launch that
lands at 48 m, half the speed gone at touchdown, slowly up the next rise, over the edge at 115 m. It runs 1.2 times as
fast as the recording (`PACE` in `src/physics.js`: speeds up the whole drive and the dial without moving a landing).
The speed after landing is what the sling level is worth; the numbers are at the top of the car section in
`src/physics.js`. The camera numbers (`VIEW` in `src/main.js`) come from the same recording.

**Scale.** A metre on the counter is 1.75 car-scale units (`UNIT` in `src/track.js`). Lengths, gaps and drops in
`maps.js` are counter metres; widths, wall heights and the cars are units.

There is no sound.

**Maps.** Finishing one resets the upgrades and starts the next with a better "bad" car. After the last
they come round again, a little harder.

| | Map | Length | |
| --- | --- | --- | --- |
| 1 | Seaside | 770 m | the obstacle course: tunnels, half-pipes, spinning bars, floating over the sea |
| 2 | Green Hills | 790 m | a road through grass, trees and farms, with rivers to jump |
| 3 | Canyon | 880 m | desert road, dry ravines |
| 4 | Autumn Forest | 1.0 km | woods in autumn colours, rivers |
| 5 | Glacier | 1.1 km | snowy hills and pines, icy rivers |
| 6 | Neon City | 1.4 km | floating road between towers |
| 7 | Rainbow Space | 1.7 km | rainbow road among asteroids |

A map with `land` in `maps.js` lies on the ground: every gap in its road becomes a river. Off the road the grass slows
the car quickly and the hills lead it back.

## Where things are

| File | What to change there |
| --- | --- |
| `src/maps.js` | the tracks (a list of pieces each), launch speed and rolling numbers, which cars and goal banner each map uses |
| `src/economy.js` | upgrade prices, income, payout, top level |
| `src/cars.js` | the cars, each one line of measurements (plus the bare frame) |
| `src/sling.js` | slingshot looks per tier |
| `src/physics.js` | the car: gravity, steering, air control, hits |
| `src/track.js` | how pieces (road, half-pipe, tunnel, stairs, pads, gaps, spinning bars) are built |
| `src/land.js` | the hills and rivers around a road on the ground (the car drives on these too) |
| `src/country.js` | how that land looks: colours, trees, houses, fences, cactus |
| `src/world.js` | skies, light, birds, and what lies below the floating maps |
| `src/main.js`, `src/ui.js`, `style.css` | game flow, camera, interface |

`node tools/sim.mjs` has a bot drive every map at different upgrade levels, clean and with a
sloppy thumb, and prints how far it gets and how many runs a map takes. Run it after changing
`maps.js`, `physics.js` or `economy.js`. `node tools/sim.mjs 2` checks one map.

Font: a modified Lilita One (SIL OFL, see `fonts/`). 3D: three.js r160 (MIT), vendored.
