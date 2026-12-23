# Roadmap

## To check with friends (live since 16 Dec 2026)
- [ ] On a phone in a team game: Send (➜) and Gift (🎁) need two taps, then work
- [ ] In a team strategy break: units can still be moved while Ready / 🎁 sit in the coin strip; the reward strip is not over your own field
- [ ] seaweedsalad can join a 3-player game
- [ ] Small phone: "Team board: Big (drag to scroll)" in Settings feels good to drag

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
- [x] Old scripts split into ES modules (render/classic, render/hd, ui, net) with explicit imports
- [x] Typed asset manifest (key, file, type, frame size, anchor, anims, speed, meta) + loader
- [x] AnimationController per defender/raider: idle, walk, run, attack, hit, death, special; events, speed, facing
- [x] Object pools (raider views, sparks, bolts), texture atlas for baked frames, screen-sized baking
- [x] Smooth movement between simulation steps
- [ ] Split ui/app.js into HUD, menus, input and the frame loop
- [x] Projectiles in HD: 24 types baked from the Classic drawings (same size), turned/spun as sprites
- [ ] Coin, sand, zap and wave-family projectiles, impact bursts and damage numbers in PixiJS (still on the 2D canvas)

## Phase 3: Gameplay
- [x] Combat split into systems (Waves, Targeting, Combat, Summoning, Merging, Upgrades, Stats); same battles (golden test)
- [x] Every core parameter typed (`noImplicitAny` on); unit tests per system
- [ ] New characters and play styles via `defineUnit` / `EXT` (designs chosen with Vuong)
- [ ] Split ui/app.js into HUD, menus, input and the frame loop
- [ ] Spatial grid for targeting if profiling shows the need

## Phase 4: Progression online
- [x] Player accounts and saved progress on the server (Account Durable Object), any device
- [x] Daily battles counted by the server
- [x] Solo battles survive a reload (kept on the device)
- [ ] Server-checked rewards (battle results, orbs, red orbs) so progress can't be edited
- [x] Account levels 1 to 60 (src/core/levels.ts): XP per battle, 50 stars per level, 10 orbs every 5 levels, menu bar, lobby badge from level 10
- [x] Red Sands (src/core/redsands.ts): daily endless map, red orbs counted by the server
- [x] Limit Break: 5 forms (data.ts, LB_UNIT), unlock with 50 red orbs on the server, battle conditions, LIMIT BREAK button; tuned with tools/lb-bench.test.ts
- [x] Falconer (Grand Mythic: Crossbowman + Retro TV + White Tiger)
- [ ] Profiles, statistics
- [ ] Password reset or recovery code
- Leaderboard groundwork

### Supporters waiting for their pictures (rules and tests done, hidden from players)
- [ ] Later, when Vuong asks: pictures for the Sword Captain, Swordsmith, Rope Archer and Beacon Tower, designed in the Art Lab in the style of the existing characters (never drawn in code)
- [ ] Release them: recipe to `RECIPES`, drop `soon`, price and gate in `progression.ts`
- [ ] Longbow Captain and Clockwork Workshop (designed, not built)

### Mythic effects (src/render/classic/mythfx.js: flat cel shapes, no gradients or blur, limited numbers)
- [x] Batch 1: ultimates that borrowed another effect: Mountain Breaker, Crystal Dragon, Sand Wanderer, Ink Brute
- [x] Batch 2: own specials instead of the shared ring: Sun Dragon, Storm Dragon, Tri-Crown Dragon, Flame Sword Master, Iron Colossus, Ink Titan
- [x] Batch 3: specials that look like the attack: Orbital Tower, Star Astronomer, Storm Archer, Sun Archer, Crystal Dragon, Fortress Tortoise
- [x] Batch 4 (src/render/classic/mythult.js): ultimates that were plain rings or scratch lines: Sky Roc, Rain Cloud, Iron Colossus, Storm Archer, Sun Archer, Falconer

## Phase 5: Polish
- Effects, UI refinement, real-device mobile profiling, browser compatibility
- Optional app-store build with Capacitor

- Later (owner, 17 Dec): attack poses for the Crystal Dragon's level pictures jewel_3, jewel_6, jewel_9 and jewel_10 (tools/art/cutout-poses.py, list them in UNIT_ACT); until then they float and breathe but do not swing.
- Later (owner, 23 Dec): rework the Limit Break attack and skill animations in `src/render/classic/lbfx.js` (first-pass placeholders; the new Ink Kraken and Prism Crystal Dragon designs and 10-frame motion strips are final).

## Phase 6: Expansion
- [x] Team map: one full 6x3 field per player, stacked, one snaking road with shared rows, entry rotates every break;
      reinforcements (lend a tile for 30s with 3× damage, three times per 20 waves); Qal'a Cannon (shared bar, frozen timing
      shot per player, 3× on a boss when nobody misses); raiders past each field shown after the battle
- [x] Team as hard as solo, but only with teamwork (23 Dec 2026): TEAM_LIFE and SQUARE_LIFE, one-gate sieges, stronger help
- [x] The Dragon Perch works for future team merges too: a row in TEAM_MERGES gives that team size the tile, pictures and button
- [x] Storm Dragon (third dragon Mythic: musket + lion + Fire Dragon) and the Tri-Crown Dragon: 3-player Triple Bond of
      Sun, Crystal and Storm Dragon (one per player, all three tap Bond), three heads that each attack
- More team modes on Durable Objects, leaderboards, new modes; AI art if a provider is chosen (R2 storage)

## Limit Break redesign (backlog, not approved)
See docs/LIMIT_BREAK_BACKLOG.md: proposed new Limit Break abilities and open questions. Nothing there is approved for building.
