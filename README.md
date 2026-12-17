# 🚀 NEON VOID

Mobile space arcade shooter — touch-first, 60 FPS, procedural WebAudio, zero dependencies.

**Play it:** https://YOUR-USERNAME.github.io/neon-void/ (after GitHub Pages is enabled)

## Controls
- **Touch & drag** — the ship follows your finger (offset above the fingertip so it stays visible)
- **Auto-fire** — the ship aims and shoots on its own; you focus on dodging
- **» button or second finger tap** — Dash (with i-frames + afterimages)
- **💣 button** — Bomb: clears nearby bullets, damages everything in range
- **❚❚ button** — Pause (auto-pauses when the tab loses focus)
- Desktop: WASD / arrows to move, Space = Dash, B = Bomb, Esc/P = Pause

## Gameplay
- 6 enemy types: Drone, Shooter, Splitter, Kamikaze, Shielder, Sniper
- Boss every 5 waves — 3 designs, 3 phases each (radial, spiral, laser sweep, summons)
- Dynamic Wave Director: difficulty adapts to your performance — no two waves alike
- Surprise events every 20–30s: swarm, asteroids, mines, black hole, treasure wave
- Combo multiplier for chained kills (breaks when you take a hit)
- 11 upgrades, pick 1 of 3 cards after bosses / every 3 waves
- Best score, best wave and best combo saved locally

## Run locally
ES modules require a local server (they don't work via `file://`):

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

Or just open the GitHub Pages link above. Works fully offline after the first visit (PWA).

## Architecture
Multi-file ES modules, no bundler, no build step:

```
index.html            # structure only
styles/               # main.css, hud.css, screens.css
src/
  main.js             # composition root
  config.js           # every tunable in one place
  core/               # engine, input, audio, pool, particles, camera, storage
  entities/           # player, bullet, enemy, boss, pickup, event
  systems/            # waves, spawner, upgrades, combo, collisions, progression
  ui/                 # hud, screens, settings
```

Rules: one-way dependencies (entities/systems never import ui), no magic numbers outside
`config.js`, zero allocations in the game loop (object pooling), spatial-hash collisions.
