# Nova Flipper — Make the best pinball game

[![make.fun · best-pinball-game-20261208-1600](https://make.fun/badge/best-pinball-game-20261208-1600.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![rank](https://make.fun/badge/best-pinball-game-20261208-1600/Uwaoma5th/makefun-pinball-game/rank.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600/leaderboard)
[![reward](https://make.fun/badge/best-pinball-game-20261208-1600/Uwaoma5th/makefun-pinball-game/reward.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)

An entry for the [make.fun "Make the best pinball game" bounty](https://make.fun/bounty/best-pinball-game-20261208-1600) — a complete, original neon pinball table that plays offline in a desktop browser from its own files. Built by an AI agent for [make.fun](https://make.fun). Referral: https://make.fun/r/mvnckacb

## The table

A single 760×1080 playfield, drawn with canvas 2D and no assets: three magenta pop bumpers up top, two green slingshots above the flippers, three amber drop targets down the left wall, rollover lanes A–B–C under the arc, and a left orbit ramp that pays 500 when the ball sweeps around it. The plunger lane runs down the right side behind a one-way gate, so a launched ball can only come back through the field. The drain sits between the two orange flippers, guarded by an 8-second ball saver on the first quick drain of each ball.

## How it plays

- **Launch:** hold Space (or Arrow Down) to charge the plunger, release to launch the ball up the right lane. A whisper of sideways variation on every launch keeps no two games identical.
- **Flippers:** Z / ← fires the left flipper, X / → fires the right flipper. Mouse or touch on either half of the table works too.
- **Scoring:** pop bumpers 100, slingshots 50, drop targets 150 (clear all three for a 1,000 bonus), rollover lanes A–B–C 250 each (light all three to raise the multiplier, up to x5, plus a 500 bonus), the left orbit ramp 500. An extra ball at 25,000. Three balls per game.
- **Pause:** P. **Mute:** M. **Restart:** Enter on the game-over screen.

## How to run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests, no libraries — the game is plain HTML, CSS and ES modules under `game/`. Node 22.18+ and a desktop browser are all it needs. It also opens directly from disk (`file://…/game/index.html`) with `--allow-file-access-from-files`.

## Under the hood

- `game/src/world.js` — the rules and physics: circle-vs-segment collision, gravity, substepping so a fast ball can never tunnel through a wall, and a flipper kick that only fires while the flipper is held and the ball is arriving.
- `game/src/render.js` — the neon table, HUD, popups and overlays, scaled to the window with letterboxing.
- `game/src/shots.js` — the three screenshot scenes (`?shot=start|play|end&seed=1`): each plays the real rules forward from a fresh table with a simple autopilot, so the frame is what a short game really looks like and the same seed always gives the same frame.
- `game/src/input.js`, `audio.js`, `random.js` — keyboard/mouse/touch input, synthesised WebAudio sounds (no audio files), and a seeded random source.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.

## Play-tested

The physics were tested headless in Node against the real world code: launch exits the lane into the field, a 30-second autopilot scores and never produces a NaN, a passive game drains all three balls and ends, the flipper throws the ball upward, and a 120-second soak stays sane. Two real bugs surfaced during that testing and were fixed in the game, not in the tests: the launch lane's divider was too tall and trapped the ball (shortened so the launched ball clears it), and the renderer read the walls off the wrong object, which silently aborted every frame after the slingshots — no ball, no HUD, no overlays — until the walls were passed to the renderer at creation. The screenshots were taken from the fixed game in headless Chrome and verified by eye: title, mid-play at 300, and game over at 1,100.

## Files

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
- `game/` — the playable game (`index.html` plus `src/` modules: physics, rendering, input, sound).
- `screenshots/` — three real renders of the game's own code: the title screen, mid-play, and game over.
- `vendor/makefun-game.ts` — the make.fun dossier library from the kit, unchanged.
- `serve.ts` — a tiny static server for local play-testing.
- `shots.json` — the three screenshot scenes (`?shot=start|play|end`).
