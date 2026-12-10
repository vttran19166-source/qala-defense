# Architecture

## Overview
```
index.html            page markup and styles (menus, HUD, panels)
src/main.ts           entry: error monitor -> perf overlay -> game app
src/core/             game rules, pure TypeScript (Node + browser + server)
  game.ts             units, recipes, levels, waves, combat, economy, makeGame(), defineUnit(), EXT
  types.ts            data model: Unit, Level, Enemy, Cell, Game, ...
src/net/netroom.ts    WebSocket client for team rooms (same interface as claude.ai rooms)
src/render/pixi.ts    the PixiJS parts used by the HD renderer (loaded on demand)
src/debug/            error monitor, performance overlay (?perf)
src/legacy/           UI, Canvas2D art, HD renderer, animations, team logic: original code, being split up
src/server/worker.ts  Cloudflare Worker: serves dist/, /health, /ws team rooms (Durable Object per room)
tests/unit            Vitest (rules, golden balance test)
tests/e2e             Playwright (battle, timestep, HD, perf overlay, 3-player team game)
```

## Decisions
1. **Migrate, don't rewrite.** The game already had working gameplay, balance and team play. A rewrite
   would lose months of tuning. Instead the code moves into TypeScript modules step by step, with a golden
   test proving the battle results stay identical.
2. **Legacy plugin.** The UI and drawing code were one script sharing variables. `vite.config.ts` assembles
   those files into one module in the original order and imports the typed core. Each file that becomes a
   proper module is removed from the plugin's list. This keeps the game working during the move.
3. **Simulation in the browser, host-authoritative in teams.** Per the brief, no per-frame data goes to
   the server. The server relays room presence and events only.
4. **Fixed timestep** (60 steps/s, 1x = 1.5x real time) with a catch-up limit; rendering is separate.
   Same results at any frame rate (tested). Interpolation between steps is not needed yet at 60 steps/s
   and is planned with the sprite renderer (Phase 2).
5. **PixiJS loaded on demand** and only the used classes, so the Classic view starts quickly.
6. **Strictness.** `strict` is on. `noImplicitAny` is off while legacy code is migrated; turn it on per
   module as each is typed (core first, Phase 2).
7. **Cloudflare free plan.** Workers + static assets + SQLite Durable Objects. D1 (saves) and R2 (art)
   come in later phases; nothing paid.

## Known risks
- **Client-side progress can be edited** (localStorage). Fixed in Phase 4 with D1 and server-checked rewards.
- **Legacy UI module is large** (one file after assembly). Until it is split, UI changes need care.
- **Art pipeline**: real illustrated sprites are the biggest visual gap; the manifest is ready, the images are not.
- **Two copies of the game**: the claude.ai artifact (solo + claude rooms) and the Cloudflare site
  (team server). Progress is per site.
- **Mobile GPUs**: HD mode is tested in headless Chrome only; real-device profiling is part of Phase 5.
