# GOOBER BOWL

5-on-5 cartoon football across 27 planets. Ten kids, one lawnmower-powered rocket, one very stolen football.

## Play

Double-click `GOOBER-BOWL.html`. It is one self-contained file: no install, no internet. Chrome or Edge is recommended.

For a PS5 controller, plug it in by USB (or pair it), open the game, and press any button. On-screen prompts switch to PlayStation symbols by themselves.

| | DualSense | Keyboard |
|---|---|---|
| Move / menus | Left stick, D-pad | WASD |
| Hike, confirm, switch defender, stiff-arm | Cross | Space |
| Throw to a receiver | Square, Circle, Triangle, R1 | J, L, I, O (or click the receiver) |
| Sprint | R2 | Shift |
| Juke / truck | Right stick flick | Arrow keys |
| Spin, big hit, back | Circle | L |
| Hurdle, swat | Triangle | I |
| Dive, tackle | Square | J |
| Lateral | L1 | Q |
| Power move | L2 | E |
| Pause | Options | Esc |

Tap a throw button for a lob, hold it for a bullet.

## Modes

- **Story**: tutorial on Maple Street, then 26 more planets. Each has a side quest, a team to beat, and a rocket part to win.
- **Free Roam**: your own crew. Every win pushes the rocket one planet farther.
- **Practice**: any stadium you have reached.

Progress saves in the browser.

## Build

```bash
npm install
node build.mjs
```

`src/` holds the code, `test/par.sh` runs simulated games to check play balance.
