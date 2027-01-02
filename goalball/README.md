# Goal Ball

One-on-one ball football in a floating, roped arena. Swipe to roll your ball, knock
the giant star ball into the red goal, first to three wins. Then do it again.

![Home, kickoff and a goal](../docs/goalball.png)

## Run it

From the repo root: `python3 serve.py`, then open <http://localhost:8000/goalball/>.
The folder is self-contained (three.js and the font are vendored), so any static
host can serve it as is. There is no build step.

## Play

| | |
| --- | --- |
| **Phone** | Swipe in the direction you want to roll. Each swipe adds spin, so keep swiping. |
| **Computer** | Drag with the mouse, or hold **W A S D** / arrow keys. **Esc** pauses. |

The camera always turns to keep the star ball ahead of you, so swiping up means "go at it".

Twenty balls come ready to roll. **Customize** opens the workshop: round or football
shape, 24 patterns, three colours, four finishes and a number. Balls you make are
saved in the browser, along with your name, record and CPU level.

## Code

| File | What it does |
| --- | --- |
| `src/physics.js` | Arena dimensions, ball collisions, spin and friction. No rendering. |
| `src/ai.js` | The CPU. It can only swipe, like you, and sees the ball slightly late. |
| `src/match.js` | Kickoff, goals, first to three, ball shapes. |
| `src/skins.js` | Every pattern and preset ball, painted in code. |
| `src/balls.js`, `src/arena.js` | three.js meshes for the balls and the arena. |
| `src/main.js` | Screens, input, camera, effects, main loop. |
| `src/audio.js` | Synthesised sound. |

`node tools/goalball-sim.mjs 20` plays CPU matches headlessly and fails if a ball
escapes the arena or a match never ends. `node tools/goalball-shot.mjs home.png`
takes a screenshot (needs Playwright).
