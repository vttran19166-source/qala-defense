# Roadmap

## Phase 1: Foundation (done)
- [x] TypeScript + Vite + PixiJS 8 project; strict TypeScript
- [x] Game rules as a typed module (`src/core`), identical results to the old game (golden test)
- [x] Fixed-timestep loop, frame-rate independent (tested)
- [x] PixiJS loaded on demand, only the parts used
- [x] Error monitor and performance overlay (`?perf`)
- [x] Cloudflare Worker serving the game + team rooms (TypeScript)
- [x] Vitest unit tests, Playwright browser tests (incl. 3-player team game)
- [x] CLAUDE.md, architecture and roadmap docs

## Phase 2: Visual prototype
- Split `src/legacy` into modules: rendering (Renderer, Layers, TextureManager), UI (HUD, menus, cards), input
- Asset manifest in TypeScript (id, path, type, frame size, frame sequence, anchor, speed)
- Animation controller per unit: idle, walk, attack, hit, death, special; events (attack timing), facing
- Object pools for projectiles, damage numbers, particles; texture atlases
- Interpolation between simulation steps for sprite movement
- Turn on `noImplicitAny` for core and new modules

## Phase 3: Gameplay
- Move combat into systems (targeting, combat, waves, summoning, merging) behind the same `Game` API
- Spatial grid for targeting if profiling shows the need
- New characters and play styles via `defineUnit` / `EXT`

## Phase 4: Progression online
- D1: player accounts, profiles, saved progress, unlocked characters, statistics
- Server-checked rewards (battle results, orbs, daily battles) so progress can't be edited
- Leaderboard groundwork

## Phase 5: Polish
- Effects, UI refinement, real-device mobile profiling, browser compatibility
- Optional app-store build with Capacitor

## Phase 6: Expansion
- More team modes on Durable Objects, leaderboards, new modes; AI art if a provider is chosen (R2 storage)
