# Deep Freight co-op plan

Goal: 2 to 4 friends share one lift. Status: planned, not built. The current game is solo.

## What "friendslop" means, and what we take from it

A joking label, first applied to Lethal Company, R.E.P.O. and Content Warning in 2025, for cheap,
goofy co-op games where the friends are the content. PEAK's team wears it proudly.

| What those games share | What it means here |
| --- | --- |
| Voices you only hear up close | Hear friends in the same room, muffled through the lift doors, gone once the lift leaves |
| Physics that turn mistakes into jokes | Heavy loot needs two people. You can throw anything, including each other's haul |
| Failure is funny, not a punishment | A downed friend becomes cargo: 80 kg, throwable, and worth something if you get them home |
| Unscripted moments worth clipping | The doors close on whoever was greedy. Everyone in the lift watches it happen |
| Easy to get the whole group in | Join with a four-letter code. Low price or free, no account |

Sources: [Know Your Meme](https://knowyourmeme.com/editorials/guides/whats-the-term-for-games-like-lethal-company-and-repo-people-calling-co-op-games-friendslop-explained),
[Comicbook](https://comicbook.com/gaming/feature/multiplayer-co-op-games-have-gotten-out-of-hand-for-one-key-reason/),
[Creative Bloq](https://www.creativebloq.com/3d/video-game-design/what-is-friendslop-and-why-it-it-taking-over-gaming-in-2026),
[GamesRadar on PEAK](https://www.gamesradar.com/games/co-op/we-proudly-wear-the-friendslop-badge-peak-studio-unpacks-one-of-the-biggest-trends-on-steam-and-beyond-after-studying-games-like-repo-to-find-out-what-makes-them-fun).

## Why this game suits it

The lift is a shared lifeboat with a timer and a weight limit, so every decision is an argument.
The residents already split a group's attention:

- **Tenant and Portrait.** One needs watching, the other needs ignoring. One friend stares, one looks away.
- **Listener.** Hunts noise. With voice chat on, it hunts whoever is screaming.
- **Porter.** One chases, one loads.
- **Bad Luggage.** "Is that one a trunk?" "Pick it up and see."
- **Boiler.** Someone is the bait.
- **The Wedding.** Impossible to watch alone, easy to ruin together.

## New for co-op

1. **Two-person carry** for anything over 45 kg. Let go and it drops on a foot.
2. **Downed, not dead.** Drag friends to the lift. Leave them and they ride a slow service lift home, spectating.
3. **One person on the button.** Anyone in the cab can shut the doors. Yes, on purpose.
4. **Lift operator.** Someone may stay in the cab: runs the keypad, sees the weight, catches throws.
5. **Haggling by committee.** Everyone votes take or push. A tie pushes.
6. **End-of-day awards.** Most dropped, most screamed, left the most friends behind.
7. **Scaling.** Loot +50%, residents +1 and keeper health +60% per extra player. Shared rent.

## How to build it

One player's browser hosts and decides everything: foes, loot, doors, cable, money. The others send
input and draw what they are told, moving their own character at once so it feels instant.

- **Already in place:** foes act through one small interface (`C` in `main.js`, used by `foes.js`),
  and rules and prices are pure data in `data.js`.
- **To change:** `S` and `P` assume one player. They become a list. Every random roll moves to the
  host, and items get ids so "I picked up #14" means the same thing to everyone.
- **Connection:** WebRTC between players for movement and voice, plus a tiny server that only
  introduces them. It needs its own website: the claude.ai page blocks WebRTC, so proximity voice
  cannot run there. The page's built-in live room can carry positions for a first silent test, but
  its messages can be lost and it is not a base for the real thing.

## Order of work

| Step | Done when |
| --- | --- |
| 1. Many players in the code, still offline | A second dummy player can be robbed, hurt and left behind in tests |
| 2. Two people in one lift, no voice | Two browsers finish a shift and agree on the money |
| 3. Proximity voice and the Listener hearing it | You can whisper past it and shout it onto a friend |
| 4. Two-person carry, downed friends, awards | A stranger watching a clip laughs without an explanation |
| 5. Four players, reconnecting, scaling | A group of four plays an hour without a restart |
| 6. Outside playtests, then a store page | People ask when the next session is |

Step 2 is the one that decides everything. If sharing a lift with one friend is not funny without
voice, fix that before adding anything.

## Decisions still open

- Browser link, Steam download, or both. A link is easiest to join; Steam is where these games are found.
- Free or a few dollars.
- Whether friends can hurt each other with thrown loot. Suggested: knock over, never damage.
