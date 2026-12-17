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

## Phase 5: Polish
### Attack poses for the Limit Breaks (waiting for the new Limit Break pictures)
- [ ] Put the new Limit Break pictures in (cut background, centre the body, check for eyes and horns)
- [ ] Rewrite the 18 pose jobs in `public/artlab.html` (branch `art-lab-poses`) for the new designs, then put the Art Lab page live
- [ ] Vuong makes 3 poses each in the Art Lab (second stance, wind-up, strike): Blue Flame Sword Master, Worldbreaker,
      Citadel Engine, Apex Hunter, Ronin (hair exactly half white, half black in every pose), Aegis Orbital Array
- [ ] Build the strips with `tools/art/make-act.py`, add the keys to `UNIT_ACT`, show the attacks on the board
- Later: Storm Dragon and Sun Dragon Limit Breaks (skipped for now); Dawn Sovereign once its new design is picked
  (blue-purple dwarf star turret with flames, new angle)

### Special effects for the Mythic attacks (one new chat per batch, to save usage)
- [ ] Effects kit (own chat): arrow and bolt trails, impact bursts and sparks, ground cracks and dust rings, flame /
      ice / lightning / ink splashes, short hit-pause and small screen shake on big hits, a stronger Limit Break
      version, and a cap so phones stay smooth in 3-player battles
- [ ] Batch 1, archers and shooters: Storm Archer, Sun Archer, Falconer (sets the look: brightness, size, how long)
- [ ] Batch 2, slammers: Mountain Breaker, Iron Colossus, Grand Chef
- [ ] Batch 3, blades: Flame Sword Master, Sword Keeper, Sand Wanderer
- [ ] Batch 4, casters and gadgets: Orbital Tower, Jewel, Astro and the other remaining Mythics (2–3 per chat)
- [ ] Batch 5, dragons and flyers: Sun Dragon, Storm Dragon, Tri-Crown Dragon (after their Limit Break pictures are settled)
- How each batch runs: 3 Mythics (4 if very alike); normal attack, special and ultimate each get an effect fitting
  their role; Vuong gives all feedback in one message; a short handoff note at the end starts the next chat.
  Effects follow the content rules: no eyes or faces in sun or star shapes, nothing devilish, sound effects only.
  Collected into a patch, deployed only when Vuong says so.

### Other polish
- UI refinement, real-device mobile profiling, browser compatibility
- Optional app-store build with Capacitor

## Phase 6: Expansion
- [x] Team map: one full 6x3 field per player, stacked, one snaking road with shared rows, entry rotates every break;
      reinforcements (lend a tile for 20s, twice per 20 waves); Qal'a Cannon (shared bar, frozen timing shot per player);
      raiders past each field shown after the battle. Team health ×1.9 (2 players), ×3.2 (3 players)
- [x] Storm Dragon (third dragon Mythic: musket + lion + Fire Dragon) and the Tri-Crown Dragon: 3-player Triple Bond of
      Sun, Crystal and Storm Dragon (one per player, all three tap Bond), three heads that each attack
- More team modes on Durable Objects, leaderboards, new modes; AI art if a provider is chosen (R2 storage)
