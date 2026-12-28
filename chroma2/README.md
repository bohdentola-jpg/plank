# CHROMA CLASH 2

An original 3D ink-battler for the browser. You are a **Chromeleon**: a chameleon kid with
turret eyes, a curly tail and a glossy crest in your team's ink. Spray ink, dive into it, climb
the walls you paint, and fight 4v4 over nine stages. Between matches you live in **Prism
Plaza**, a sunken city square with galleries, walk-in shops, a live news screen and a crowd.

This is a from-scratch remake of the first game (still playable in `../chroma/`). The two story
modes are kept, running on the new engine.

Everything is generated in code: models, textures, levels, music and sound. There is no build
step. The only bundled assets are the fonts in `fonts/` (SIL Open Font License).

## Run it

**Windows:** double-click `chroma2/play.bat`.

**Mac/Linux:**

```bash
cd plank/chroma2
python3 serve.py
```

Any static server works if you serve the **repository root** and open `/chroma2/`. You need a
WebGL2 browser. If you have a save from the first game in the same browser, it is carried over.

## Controls

| Action | Keyboard + mouse | Controller | Touch |
| --- | --- | --- | --- |
| Move | WASD | Left stick | Left thumb |
| Look / aim | Mouse | Right stick | Drag on the right (buttons aim too) |
| Fire / paint | Left mouse or F | RT | FIRE |
| Swim in your ink | Hold Shift | Hold LT | Hold SWIM |
| Jump | Space | A / ✕ | JUMP |
| Tongue zip | R (or E in battle) | LB | ZIP |
| Sub weapon | Right mouse | RB | SUB |
| Special | Q | Y / △ | SPECIAL |
| Turf map | Hold Tab | Back / Share | Map button |
| Interact | E | X / □ | USE |
| Decorate your house | F | Y / △ | not available |
| Pause | Esc | Start | Pause button |
| Mute | M | | |

## What is new in this version

- **Tongue zip.** Aim at a ledge, wall or your own ink within range and fling yourself there.
- **Flow.** Fast swimming, zips and splashes build a flow meter that makes you quicker. Enemy
  ink drains it and getting splashed resets it.
- **Shoulder camera** with recoil, landing weight, speed streaks and a scope for snipers.
- **New characters**: sculpted, skinned Chromeleons with faces, tails and secondary motion.
- **New plaza** with a painted-pillar gallery level and twelve hidden **Golden Drips**.
- **New stage art**, sky, water, ink shading, bloom and ambient occlusion.
- **New interface**, a live turf bar, hit direction, streaks and touch controls.

## Modes

- **Turf Rush.** Cover the most floor in three minutes.
- **Zone Clash.** Hold the glowing zones until your count reaches zero.
- **Hue Hoops.** Grab the Glowball, paint the enemy pad to open the hoop, then shoot or dunk.
- **The Underside** and **The Pale Tide**, the two story modes. One starts at a loose manhole in
  the plaza's back alley. The other you will have to find.
- **Online.** Queue for a match, or make a private room and share its four-letter code. Players
  connect directly to each other (WebRTC through the free public PeerJS broker), so everybody
  needs the same version of the game.

There are 54 weapons in 14 classes, 79 pieces of gear with abilities, 36 achievements and a
house to furnish.

## Tests

```bash
node chroma2/tools/smoke.mjs
```

The other scripts in `tools/` play the game in headless Chromium: `storytest`, `islandtest`,
`modetest`, `nettest`, `housetest`, `towertest`, `flowtest`, `weapontest`. `tools/sim.mjs` steps
the game quickly and takes stills; `tools/stages.sh` photographs every stage.
