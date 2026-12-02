# emberline-gp

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Rahmanhaq/emberline-gp/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Rahmanhaq/emberline-gp/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Emberline GP — a complete original 2D top-down racing game: pick one of four cars that drive differently, then race three laps of Sunset Loop against three rivals at sunset. Brake early for the hairpins, drift the S-curves, ride the cyan boost pads, and mind the wall — the guard rail will guide you back, but it costs you speed. Three laps, four cars, one sunset, one winner.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Play with keyboard and mouse: arrows / WASD to drive, hold the mouse to steer toward it, Space to drift, P to pause, M to mute. All art is drawn on canvas and all sound is synthesised with WebAudio — no files are fetched, the game plays fully offline.

## How it is built

- `game/` — the playable game as static files, no build step, no network requests. `game/index.html` opens in desktop Chrome and plays offline.
- `game/src/` — the game's own source, one job per file: `config.js` (tuning, cars, palette), `random.js` (seeded RNG), `track.js` (Sunset Loop spline, lap math), `physics.js` (car dynamics, drift, walls), `ai.js` (rival drivers + autopilot), `world.js` (race state, laps, boost, results), `audio.js` (synthesised engine + SFX), `input.js` (keyboard + mouse), `render.js` (canvas drawing, HUD, screens), `shots.js` (deterministic screenshot scenes), `main.js` (wiring).
- `screenshots/` — four real renders of the game's own code: the cover at the finish line on lap 2, a mid-race S-curve battle, a drift through the hairpins, and the results table after the win.
- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's copy, unchanged.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
