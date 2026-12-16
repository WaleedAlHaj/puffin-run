# 🐧🦊 Puffin Run

![CI](https://github.com/WaleedAlHaj/puffin-run/actions/workflows/ci.yml/badge.svg)

**An endless chase game set on the cliffs of Newfoundland. A hungry fox is right behind you. How far can you get?**

▶️ **Play it in your browser: [waleedalhaj.github.io/puffin-run](https://waleedalhaj.github.io/puffin-run/)**

![The fox chasing the puffin](docs/screenshot-chase.png)

## How to play
Run, jump and fly to stay ahead of the fox. It gets faster the further you go, and it is the only thing that can end your run.

| | |
|---|---|
| **Move** | ← → or A D |
| **Jump** (hold for higher) | Space, ↑ or W |
| **Fly** for 5 seconds | Shift or F, once you've eaten 12 fish |
| **Stomp** crabs and gulls | Land on top of them |
| **Pause** | Esc or P (also pauses automatically if you switch windows) |

Mistakes don't kill you, but they cost time: crabs knock you back, dive-bombing gulls steal fish from your flight meter, fishing nets tangle you, and falling into the sea leaves you climbing out while the fox closes in.

**Score** = metres run + 10 per fish + 50 per stomp + 100 per *close call* (escaping when the fox was right on your tail), multiplied by the stage you're in. Your best score is saved in the browser.

### Stages
Difficulty is tied to distance, not score, so collecting fish never makes the game harder.

| Stage | Distance | What changes | Points |
|---|---|---|---|
| 1. Calm Shore | 0–150 m | Gentle start | ×1 |
| 2. Windy Cliffs | 150–350 m | Hills, more gulls, faster fox | ×1.5 |
| 3. Sunset Run | 350–600 m | Hardest sections unlocked, more pits | ×2 |
| 4. Into the Fog | 600–900 m | Night and fog hide what's ahead; the fox nearly matches your speed | ×2.5 |
| 5. Endless Storm | 900 m+ | Rain and lightning; the fox is faster than you | ×3 |
| Storm 2, 3, 4… | every 300 m after | The storm keeps getting stronger, forever | +0.5 each |

![Flying](docs/screenshot-fly.png)

## Technical highlights
- **Procedural world generation.** The level is built endlessly from 19 hand-designed chunks, picked by a seeded random generator. Harder chunks unlock with distance, and no chunk appears twice in a row.
- **Generated terrain, checked against real jump physics.** Some stretches of hills, valleys and pits are generated on the fly. Each one is validated with the puffin's actual jump speed, gravity and run speed: every climb, drop and gap must be possible in both directions (chunks can be mirrored). Anything that fails is thrown away and regenerated. The same check runs in the tests against every hand-made chunk, and it caught a real bug: a 4-tile drop that became an impossible wall when mirrored.
- **No two runs alike.** Every time a chunk appears it is randomized: it may be mirrored, each group of fish shows up only half the time, and crabs, nets and gulls appear by chance, getting more likely the further you run. Designers mark "maybe" spots (`?` on the ground, `!` in the sky) that can become an obstacle or stay empty.
- **Constant memory.** Chunks behind the fox are destroyed as you run, so the game uses the same memory at 10 m or 10 km.
- **Rubber-band AI for the chaser.** The fox sprints when you pull far ahead and eases off when it's right behind you, so runs feel tense but fair. Its base speed steps up each stage, blended over 40 m so it never jumps suddenly.
- **Stage system.** Each stage changes fox speed, obstacle density, terrain and the look of the world (sunset, fog, storm), and multiplies the points earned in it.
- **Tested level design.** Unit tests check every chunk: correct size, joins safely with any other chunk, no gap too wide to jump, and every crab and net standing on solid ground.
- **Platformer feel.** Coyote time, jump buffering, variable jump height, and a short invincibility window after a hit so you can't be stun-locked.
- **Original art, drawn in code.** No image files: every sprite is drawn with Phaser graphics at startup.
- **CI/CD.** GitHub Actions runs the tests and type check on every push, then deploys to GitHub Pages.

## Tech stack
**TypeScript · Phaser 4 (Arcade physics) · Vite · Vitest · GitHub Actions · GitHub Pages**

## Project structure
```
src/
  logic/        Pure game rules: fox speed, scoring, flight, chunk selection, level parsing,
                terrain generation and the jump-physics fairness check.
                No Phaser dependency, so it's fast to unit test.
  levels/       The chunk library, written as text maps (# rock, = wharf, c fish, k crab, g gull, n net, ? / ! maybe-spots)
  scenes/       Phaser scenes: Boot (draws sprites), Menu, Game, End
  constants.ts  Tuning values (speeds, jump height, stun time) in one place
tests/          Vitest unit tests
```
**Design choice:** game rules live in `src/logic` as plain functions, separate from Phaser. The scenes handle drawing and input; the rules decide what happens. That split makes the rules easy to test and easy to rebalance.

## Run it locally
```bash
npm install
npm run dev     # play at http://localhost:5173
npm test        # unit tests
npm run build   # type check + production build in dist/
```

## Roadmap
- [ ] Sound effects and music
- [ ] Touch controls for phones
- [ ] Online leaderboard (C# / ASP.NET Core API + SQL) with server-side score checks
- [ ] More chunks: fog banks, wind gusts, drifting icebergs
- [ ] Underwater diving sections

## License
MIT. All artwork is original and drawn in code.
