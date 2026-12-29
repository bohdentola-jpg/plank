# Brooks 27

A 3D ultimate frisbee game with the 2026 UFA rosters, named after Tobias Brooks of the Carolina Flyers. It runs in a browser with no build step and no dependencies to install.

## Brooks Mobile 27

A separate phone game on the same match engine: portrait, one thumb, short matches. Run the server and open `/m` on your phone (`http://<your computer>:8027/m`). Add it to the home screen to play full screen.

- **Throw:** drag toward a teammate and let go when the ring is green. A quick flick is faster but less accurate. Bend the swipe to curve it. Time slows while you aim in solo matches.
- **Receiver bubbles** show how likely the pass is right now: green is on, yellow is risky, red is covered.
- **Move:** drag anywhere. **Tap** to fake, jump, lay out, block or switch; the button shows which. **Pull:** swipe up.
- **Modes:** a 22-stop tour with stars, three daily challenges, quick match, Road to Glory, online with codes or matchmaking (first to 3).
- **Squad:** collect the real 2026 rosters as cards. Packs cost coins, coins come only from playing, and the odds are shown.

Code: `mobile.html`, `mobile.css`, `src/mobile/`. Saves are kept apart from Brooks 27. On your own server, phone and desktop players share the same online lobby.

## Play

```bash
node server.mjs
```

Open http://localhost:8027. The server also prints an address for other devices on your network, and it carries online matches between them. Pass another port as an argument if 8027 is taken.

## Modes

| Mode | What it is |
|---|---|
| Quick play | Any two of the 22 teams, with a choice of time of day, weather, quarter length and difficulty |
| Road to Glory | Create a player, go from high school to college to the UFA, and earn your place on the line |
| Franchise | Run a club: lines, trades, free agents, weekly training, playoffs, rookie draft, new seasons |
| Online | Quick match, or a private game with a four-character code |
| Dream line | Draft seven players one of three at a time and survive as long as you can |
| Practice | Free play, a completion streak, a deep ball contest and an empty field |
| Rosters | Look at and edit every player |

## Controls

| Action | Keyboard and mouse | Controller |
|---|---|---|
| Throw | Hold 1-6 or click a receiver, release in the green | Hold A B X Y LB RB, release in the green |
| Bullet / float | V / C while releasing | RT / LT |
| Curve | Q / E | Right stick |
| Hammer | R, then throw | D-pad up, then throw |
| Fake | Space or right-click | Flick right stick |
| Move, sprint | WASD, Shift | Left stick, RT |
| Switch defender | Tab | A |
| Jump / lay out | Space / F | Y / X |
| Pause | Esc | Start |

Phones and tablets get an on-screen stick and buttons. The full list is in Settings and the pause menu.

## Rules in the game

UFA rules: an 80 by 53 1/3 yard field with 20 yard end zones, a 7 second stall count, quarters, pulls, callahans, overtime and sudden death. Quarters are four minutes by default and can be set to the full twelve.

## About the players

- Rosters, statistics, records and schedules are real, taken from the public 2026 UFA season data.
- Ratings are estimates worked out from those statistics. They are not official.
- Faces, hair, skin tone and build are generated from a hash of each player's id. They are not likenesses. Use Rosters to change them.
- Team colors and names are used, but no official logos.
- This is a fan project and is not affiliated with the UFA, its teams or its players.
- High school and college teams in Road to Glory are fictional.

## Code

- `src/sim.js`, `src/disc.js`: match simulation, rules, AI and disc aerodynamics. They run without a browser; `node tools/balance.mjs` plays full matches and prints the averages.
- `src/stage.js`, `src/stadium.js`, `src/athlete.js`, `src/motion.js`: rendering, stadium and animation.
- `src/game.js`: match flow, controls, replays. `src/net.js`: online play.
- `src/modes/`: career, franchise, dream line, practice, online.
- `tools/`: the scripts that built the files in `assets/`.

## Credits

- Body meshes: MakeHuman base assets, CC0.
- Animations: Universal Animation Library by Quaternius, CC0.
- Three.js, MIT.
- Fonts: Barlow and Barlow Condensed, SIL Open Font License.
