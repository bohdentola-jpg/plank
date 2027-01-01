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
| End the run | ✕ | Esc |

**Upgrades.** Distance earns coins for Slingshot (launch speed), Car (keeps its speed longer,
steers better in the air) and Income. Every 5th level changes the look: gold wheels, then a new
car, then gold wheels again; rope, then elastic, and so on.

**The shot.** The band fires in about a fifth of a second and throws the car up. It leaves fast, but the extra
speed wears off in the air and on touchdown, so distance still comes from the sling level. The numbers are at
the top of the car section in `src/physics.js`; every opening ramp must be long enough to land a level 30 shot.

There is no sound.

**Maps.** Seaside 1.0 km, Canyon 1.5 km, Glacier 1.7 km, Neon City 2.0 km, Rainbow Space 2.4 km.
Finishing one resets the upgrades and starts the next with a better "bad" car. After the fifth
they come round again, a little harder.

## Where things are

| File | What to change there |
| --- | --- |
| `src/maps.js` | the tracks (a list of pieces each), launch speed and rolling numbers, which cars each map uses |
| `src/economy.js` | upgrade prices, income, payout, top level |
| `src/cars.js` | the ten cars, each one line of measurements |
| `src/sling.js` | slingshot looks per tier |
| `src/physics.js` | the car: gravity, steering, air control, hits |
| `src/track.js` | how pieces (road, half-pipe, tunnel, stairs, pads, gaps, spinning bars) are built |
| `src/world.js` | skies, ground, trees, buildings, asteroids, birds |
| `src/main.js`, `src/ui.js`, `style.css` | game flow, camera, interface |

`node tools/sim.mjs` has a bot drive every map at different upgrade levels, clean and with a
sloppy thumb, and prints how far it gets and how many runs a map takes. Run it after changing
`maps.js`, `physics.js` or `economy.js`. `node tools/sim.mjs 2` checks one map.

Font: a modified Lilita One (SIL OFL, see `fonts/`). 3D: three.js r160 (MIT), vendored.
