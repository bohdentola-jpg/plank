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

**Upgrades.** Distance earns coins for Slingshot (launch speed), Car (keeps its speed longer, steers better) and Income.
All three cost the same at the same level (20, 25, 35, 45, ...). Every 5th level changes the look: bare frame, gold
wheels, body panels, the finished Supercar, its gold wheels, then car after car, each on gold wheels before the next one.
Upgrades and coins stay with you when you finish a level. The levels answer by getting longer and harder.

**The base run.** A level 1 run on Seaside is copied from a recording of the ad: a launch that
lands at 48 m, half the speed gone at touchdown, slowly up the next rise, over the edge at 115 m. It runs 1.2 times as
fast as the recording (`PACE` in `src/physics.js`: speeds up the whole drive and the dial without moving a landing).
The speed after landing is what the sling level is worth; the numbers are at the top of the car section in
`src/physics.js`. The camera numbers (`VIEW` in `src/main.js`) come from the same recording.

**Scale.** A metre on the counter is 1.75 car-scale units (`UNIT` in `src/track.js`). Lengths, gaps and drops in
`maps.js` are counter metres; widths, wall heights and the cars are units.

There is no sound.

**Maps.** Obstacle courses in the air and roads through the country take turns. Finishing one pays out like any run and
opens the next. After the tenth the places come round again, as new and longer courses.

| | Obstacle course | | Country road |
| --- | --- | --- | --- |
| 1 | Seaside, 770 m (built by hand, from the ad) | 2 | Green Hills, 1.1 km |
| 3 | Neon City, 1.2 km | 4 | Canyon, 1.4 km |
| 5 | Ice Peaks, 1.5 km | 6 | Autumn Forest, 1.7 km |
| 7 | Red Rocks, 1.9 km | 8 | Glacier, 2.1 km |
| 9 | Rainbow Space, 2.2 km | 10 | Cherry Valley, 2.5 km |

Level 20 is 4.2 km, level 30 is 4.9 km. From level 31 on the courses of 21 to 30 repeat.

**How a level is made.** `par(n)` in `maps.js` is the upgrade level map `n` is laid out for, `metres(n)` its length. `build`
strings pieces together at the speed a car at par would have and widens the jumps along the way, so that the car you
arrive with lands short somewhere past the middle. Each map has ten possible layouts; `LAYOUT` holds the digit that
played best with the test driver. Changing anything that affects speed means choosing those again.

A map with `land` lies on the ground: every gap in its road becomes a river. Off the road the grass slows
the car quickly and the hills lead it back.

## Where things are

| File | What to change there |
| --- | --- |
| `src/maps.js` | the places, how long and hard each level is, and the generator that lays the courses out |
| `src/economy.js` | what an upgrade level is worth, prices, income, payout, top level |
| `src/cars.js` | the cars, each one line of measurements (plus the bare frame), and the order you get them in |
| `src/sling.js` | slingshot looks per tier |
| `src/physics.js` | the car: gravity, steering, air control, hits |
| `src/track.js` | how pieces (road, half-pipe, tunnel, stairs, pads, gaps, spinning bars) are built |
| `src/land.js` | the hills and rivers around a road on the ground (the car drives on these too) |
| `src/country.js` | how that land looks: colours, trees, houses, fences, cactus |
| `src/world.js` | skies, light, birds, and what lies below the floating maps |
| `src/main.js`, `src/ui.js`, `style.css` | game flow, camera, interface |

`node tools/sim.mjs 1-10` has a bot drive those maps at different upgrade levels, clean and with a sloppy thumb, and
prints how far it gets and how many runs a map takes with the car you would arrive with. `node tools/sim.mjs career 8`
plays the first 8 levels in a row. Run it after changing `maps.js`, `physics.js` or `economy.js`.

Font: a modified Lilita One (SIL OFL, see `fonts/`). 3D: three.js r160 (MIT), vendored.
