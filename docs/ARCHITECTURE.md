# Architecture

## Overview
```
index.html                 page markup and styles (menus, HUD, panels)
src/main.ts                entry: error monitor -> perf overlay -> ui/app.js
src/core/                  game rules, pure strict TypeScript (Node + browser + server)
  data.ts                  units, recipes, abilities, levels, config, layout, defineUnit(), EXT
  game.ts                  makeGame(): sets up a battle, the shared context X, and the tick (g.update)
  context.ts               GameCtx: what every system shares (game state, random, current player, helpers)
  systems/                 Waves, Targeting, Combat, Summoning, Merging, Upgrades, Stats
  types.ts                 data model: Unit, Level, Enemy, Cell, Game, ...
src/state/shared.ts        the few live values several modules write (current game, speed, draw settings)
src/animations/            AnimationDefinitions (states, clips, events) + AnimationController
src/assets/                AssetManifest (typed keys -> files, frames, anchors, anims), AssetLoader,
                           ArtBox (each picture's size; hand-set [top, hw, realTop, realHw] sizes on a part of it),
                           BodyX (where each body stands across its picture: a lone defender stands centred on it)
src/utils/                 ObjectPool, AtlasPacker
src/render/
  classic/                 Canvas2D drawings: art, heroes, creatures, art2, lbfx, limitbreak, foes, status, icons
  hd/hd.js                 PixiJS battlefield: views, sync from game state, particles, bolts
  hd/TextureAtlas.ts       bakes unit/raider frames onto shared pages
  interp.ts                smooth movement between simulation steps
  pixi.ts                  the PixiJS classes used (loaded on demand)
src/ui/                    app.js (screens, input, HUD, frame loop), raid.js (Monthly Raid card, raid battles, milestones),
                           labels.js (defender tags and reach in words), hub.js (main screen), tutorial.js,
                           effects.js (UI motion, sound), dom.js, skin.css (the look)
src/net/                   netroom.ts (WebSocket rooms), team.js (team battles: host runs, guests mirror)
src/debug/                 error monitor, performance overlay (?perf)
src/server/worker.ts       Cloudflare Worker: serves dist/, /health, /ws team rooms (Durable Object per room)
src/server/accounts.ts     /api/* accounts: one Account Durable Object per name (password hash, sign-in tokens,
                           recovery code, saved progress, today's battle count in the account's time zone, raid record)
src/server/raid.ts         the shared Monthly Raid boss (RaidStore Durable Object), GET /api/raid
src/server/art.ts          Art Lab: picture generation (Workers AI) and the chosen character pictures (ArtStore)
src/server/recovery.ts     recovery codes (pure, tested)
src/net/account.ts         client side of the accounts (sign-in kept on the device, calls /api/*)
tests/unit                 Vitest: rules, golden balance test, animation, pool, atlas packer
tests/e2e                  Playwright: battle, timestep, HD, animations, every screen, perf overlay, 3-player team
tools/                     balance benches (vitest.tools.config.ts), pack-sprites.mjs (art: cuts out at the source's own
                           size and shape), asset-list.plugin.ts, art/body-x.py (rebuilds BodyX; dev helper, Python +
                           Pillow/SciPy, not a game dependency)
                           (build-time list of the files in public/assets: the game only asks for pictures that exist)
docs/archive/              finished handouts, kept for history
```

## Decisions
1. **Migrate, don't rewrite.** The game already had working gameplay, balance and team play. A rewrite
   would lose months of tuning. Instead the code moves into TypeScript modules step by step, with a golden
   test proving the battle results stay identical.
2. **Module split (Phase 2).** The old one-script code was split into ES modules by a tool that resolves every
   name with the TypeScript compiler (so local variables with the same name are never touched). Values that
   several modules write live on one `Shared` object. Page helpers (`$`, canvas, `toast`) sit in `ui/dom.js`
   with no dependencies, because modules wire up buttons while the page starts.
3. **Simulation in the browser, host-authoritative in teams.** Per the brief, no per-frame data goes to
   the server. The server relays room presence and events only.
4. **Fixed timestep** (60 steps/s, 1x = 1.5x real time) with a catch-up limit; rendering is separate.
   Same results at any frame rate (tested). Raiders are drawn between the last two steps (`render/interp.ts`),
   so 90/120 Hz screens move smoothly; knock-backs skip the smoothing.
8. **Animation.** Each HD defender and raider has an `AnimationController`: idle/attack/special for defenders,
   walk/run/hit/death for raiders, with priorities (death can't be interrupted), speed, facing and frame
   events ('impact', 'pop'). The renderer only reads the game state to choose states; the rules don't know
   about animation. Real sprite sheets later just provide the frames named in `AnimationDefinitions`.
10. **Systems (Phase 3).** makeGame was one 550-line function. It is now seven systems, each created per battle
   with a shared context X. The split was done by a compiler-based tool (references moved, logic untouched),
   and the golden test proves battles are identical. Systems call each other through X (e.g. X.near, X.hit).
9. **Memory on phones.** Stand-in frames are baked at the screen's real resolution and packed into atlas
   pages (2048 px); raider views and sparks are pooled. A battle uses one atlas page (~16 MB).
5. **PixiJS loaded on demand** and only the used classes, so the Classic view starts quickly.
6. **Strictness.** `strict` and `noImplicitAny` are on for all TypeScript. The drawing/UI modules are still
   JavaScript (not type-checked) until they are converted.
7. **Cloudflare free plan.** Workers + static assets + SQLite Durable Objects. Accounts and saves use a
   Durable Object per account instead of D1: no database to create by hand, and each player's data is
   isolated and consistent. R2 (art) comes later; nothing paid.
10. **Battle resume.** A solo battle is copied to the device every 3 s (and when the page hides), without
   functions and short-lived effects, and rebuilt with makeGame + the copied fields. Team battles are not kept.

## Known risks
- **Progress is still computed in the browser.** The server keeps it and counts daily battles, so the 5-a-day
  limit can't be cheated, but a player who knows how could still upload edited stars or gems. Next: the server
  checks battle results and gives rewards (orbs, red orbs) itself.
- **No password reset** yet (no email). Lost password = new account.
- **ui/app.js is still large** (screens, HUD, input, loop in one file). Next split: HUD, menus, input, loop.
- **Art pipeline**: real illustrated sprites are the biggest visual gap; the manifest is ready, the images are not.
- **Two copies of the game**: the claude.ai artifact (solo + claude rooms) and the Cloudflare site
  (team server + accounts). Progress is per site: the claude.ai save does not move to the Cloudflare site.
- **Mobile GPUs**: HD mode is tested in headless Chrome only; real-device profiling is part of Phase 5.

## Art Lab (Workers AI)
`src/server/art.ts` makes character pictures with Cloudflare Workers AI (FLUX.2 klein 4B) from inside our own Worker.
Reason for the new service: it needs no extra account or key (it is part of the Cloudflare account), and the free daily
Workers AI allowance (10,000 neurons) covers about 90 pictures a day; generation is capped at 150/day (120/day for the
public samples page). Chosen pictures live in the `ArtStore` Durable Object (SQLite, migration v3). The Workers AI
binding only works against Cloudflare, so local `wrangler dev` and the browser tests use `wrangler.local.jsonc`
(the same config without the `ai` binding). Keep the two configs in step. Samples: `/samples.html`.

**Icon page** (`public/iconlab.html`, not linked): icons for the game Rihla. One press makes 8 sheets of four icons in three versions
and keeps them in the `ArtStore` as `rihla_<sheet>_<a|b|c>`; the models in `public/icon-ref/` come from Rihla (`tools/icon-refs.ts`).

**Raider Lab** (`public/raiderlab.html`, linked from the Art Lab): new designs for the 24 raiders and 5 boulders, with the same
`/api/art/gen` endpoint. One press makes one picture per design direction; the boss of the same look goes along as the style.
It cuts out the white background, shows the picture at game size, keeps the picks in the browser and gives them as one .zip.
File names are the ones `Sprites.foeKey` looks for: `public/assets/enemies/foe_t<look>_<kind><a|b>.png|webp` and
`foe_t<look>_stone`; a raider without a picture stays drawn by code. `public/foe-ref/` (made by `tools/foe-refs.mjs`) shows
the raiders as they are drawn by code. `tools/raider-designs.js` draws the sheet with the four directions.

## Roster economy
Stars are spent only on Armory levels. New accounts start with a limited roster of Common, Rare, Epic and Legendary
defenders; clearing Oasis Gate unlocks the rest of the non-Mythic roster. Each of the 20 directly purchasable regular
Mythics costs 100 orbs; Tri-Crown Dragon remains team-only and requires a Triple Bond. Save migration preserves owned Mythics and
their purchase records, so existing players are not charged again and refunds retain the original currency and amount.

## Mythic balance

Roles live in `ROLE` / `ROLES` (`src/core/data.ts`) and show on the unit screen; the rule is in `CLAUDE.md`.
Damage per second = damage per hit × attacks per second, without crits. "Peak" counts the Crystal Dragon at Lv 10 (×9),
the Sand King (×3.5) and the Dune Emperor at +150%. Level 10 = Armory level 10 (+25% per level, ×3.25).

| Unit | Role | Level 1 | Peak at level 10 |
| --- | --- | --- | --- |
| Prism Crystal Dragon (LB) | Grower, hardest to get | 6,500 | 21,100 |
| Feast Master (LB) | Rapid Striker, hard (+20%) | 2,125 | 6,910 |
| Dune Emperor (LB) | Grower (starts just above the Sand King) | 2,550 | 20,700 |
| Crystal Dragon | Grower | 375 | 11,000 |
| Ronin of a Thousand Swords (LB) | Rapid Striker | 4,050 | 13,160 |
| Ink Kraken (LB) | Grower / area (Dec 22: +25%, Inklings multiply) | 3,740 | 12,100 (×2.75 with 5 Inklings, ×3.43 with 10) |
| Normal Mythics | all roles | 450–1,000 | 1,500–3,200 |

### Patch 2026-12-16: Mythic trims and stacking team boosts

Measured with `tools/patch-bench.test.ts` (focused bench; `IDS=a,b` limits the units). Single / crowd / boss DPS at Armory 1:

| Unit | Change | Before | After |
| --- | --- | --- | --- |
| Flame Sword Master | 880 → 790 damage (base form only) | 3,028 / 29,481 / 2,819 | 2,719 / 26,466 / 2,531 |
| Grand Chef / Feast Master | −38% damage (820 → 510, 2,000 → 1,250); its gems are the reason to run it | 3,218 / 16,502 / 3,218 | 2,001 / 10,263 / 2,001 |
| Fortress Tortoise | −40% damage (540 → 324); a Supporter, below the normal band on purpose | 1,505 / 13,987 / 1,505 | 903 / 8,392 / 903 |
| Star Astronomer | −20% damage (720 → 576) | 1,167 / 8,276 / 955 | 934 / 6,621 / 764 |
| Orbital Tower | half splash damage (`splashF`, also on Orbital Strike), +60% vs bosses (Aegis: half splash, +50%) | 1,638 / 15,492 / 2,505 | 1,426 / 9,895 / 3,683 |
| Sword Keeper | 760 → 1,100 damage; Sun Sword +80% → +150%; Ronin 2,000 → 2,700 | avg ~1,680 / ~7,700 (Sun 2,639) | avg ~2,500 / ~11,700 (Sun 5,306) |

### Patch 2026-12-17: fewer splashers, every role its own job

Most Mythics splashed, and splash had no downside, so roles blurred. Now: Area Crushers (and Growers, Controllers,
Supporters) keep their splash; Rapid Strikers hit one target; Boss Breakers splash weakly. New rule in `Combat.ts`:
a unit with `splashF` hits its target for 100% and every other raider in the splash for `splashF` (`weakArea`),
also on its `area`/`shower` specials. Measured with `tools/patch-bench.test.ts`, single / crowd (12) / boss DPS at Armory 1:

| Unit | Change | Before | After |
| --- | --- | --- | --- |
| Sword Keeper | no splash, rate 1.3 → 1.6, +30% vs bosses; Sword Fall: 4 swords into one spot, 0.6× each, neighbours 30% (was 4 swords spread over his range); the Sun Sword (lucky 5% draw) keeps its wide burning splash | 2,384 / 10,183 / 2,219 | 3,036 / 5,364 / 3,675 |
| Ronin of a Thousand Swords (LB) | no splash, rate 1.5 → 1.7, +10% vs bosses; Thousand Edges: 8 swords into one spot, 0.5× each | 9,992 / 76,871 / 9,386 | 12,639 / 61,973 / 12,819 |
| Grand Chef | no splash, rate 1.5 → 2.0, +25% vs bosses | 2,001 / 10,263 / 2,001 | 2,945 / 7,902 / 3,681 |
| Feast Master (LB) | no splash, rate 1.7 → 1.75 | 13,807 / 59,642 / 13,807 | 13,553 / 37,313 / 13,553 |
| Sun Archer | no splash, rate 1.1 → 1.35, +25% vs bosses; Sun Lance 3.5× single shot (was a 2.6× area burst) | 2,444 / 20,166 / 2,276 | 3,283 / 14,517 / 3,821 |
| Dawn Sovereign (LB) | no splash, rate 1.35 → 1.55, +10% vs bosses | 10,599 / 86,436 / 9,823 | 12,937 / 71,910 / 13,239 |
| Mountain Breaker / Worldbreaker | splash: 100% on the target, 30% to the others (also Aftershock / Tectonic Rift) | 9,572 / 57,927 crowd | 4,684 / 42,010 crowd (single and boss unchanged) |
| Orbital Tower / Aegis Array | splash 30% to the others (was 50%, and the target lost 30% of its hit) | 1,426 / 9,895 / 3,683 · 3,694 / 32,959 / 6,985 | 1,419 / 6,048 / 4,006 · 3,668 / 17,631 / 7,618 |
| Blue Flame Sword Master (LB) | ult Blue Inferno (6× in a 175 blast) → Blue Flame Brand: 3× in a 100 blast, then a blue-flame sword stays in the road 6s: raiders within 50 take 0.5× every 0.3s, burn and walk 30% slower (bosses half damage) | 9,906 / 111,462 / 9,564 | 10,038 / 105,534 / 8,652 |

Role order after the patch: single target, Rapid Strikers (2,950–3,280) above Area Crushers (2,670–2,720); crowds,
Area Crushers (19k–26k) far above Rapid Strikers (5k–15k); bosses, Boss Breakers (4,000–6,200) above Rapid Strikers
(3,680–3,820). Rapid Limit Breaks stay below the Prism Crystal Dragon (18,420) and below the Boss Breaker Limit
Breaks on bosses (Apex Hunter 13,688, Worldbreaker 16,511). Sun Archer / Dawn Sovereign still clear crowds with their
ultimates (Rain of Light / Rain of Dawn), on purpose.

### Patch 2026-12-17: Crystal Dragon grows with moves, not only damage

His level-ups were almost pure damage (Lv 10 ×9), more than most Limit Breaks. Now: damage Lv 2 ×1.15 ... Lv 9 ×2.45,
Lv 10 ×4, and new moves on his stages (`gl.stages`, `Combat.ts`): **Crystal Spikes** from Lv 6 (every 6th attack, 2× around
the target and a 0.5s freeze, bosses half) and **Crystal Barrage** from Lv 9 (every 5s, 5 crystal shards at 5 raiders,
1.5× each). Lv 10 keeps the blue flames. The ultimate is now **Crystal Breath** (same effect); "Prism" stays for his
Limit Break. Single / crowd (12) / boss DPS at Armory 1, before → after: Lv 6 2,074 / 14,122 / 1,860 → 1,246 / 9,567 /
1,117; Lv 9 4,033 / 29,002 / 3,616 → 1,909 / 14,627 / 1,711; Lv 10 10,685 / 83,545 / 9,157 → 6,051 / 52,159 / 5,425.
`tools/balance-bench-support.ts` takes `pw` (gem level - 1) to measure him at a level.

Team boosts of the same kind (`refreshAuras` in `Stats.ts`) now stack: the strongest counts fully and every other
Mythic line adds half its value. Copies of the same line (base or Limit Break, any player) count once. Slow-all is capped at 60%.

### Patch 2026-12-22: clearer Supporters, wave clearers that compete with the Sun Dragon

Measured with `tools/area-bench.test.ts` (one unit, Armory 1, 30 s; `UNITS=a,b` limits the list). Single raider /
12 raiders close together / 30 raiders around the whole road, damage per second, live 18 Dec → this patch:

| Unit | Change | Single | Dense 12 | Spread 30 |
| --- | --- | --- | --- | --- |
| Flame Sword Master | splash 55 → 90, speed 1.2 → 1.35, range 140 → 150, Flame Cut 14% → 18% and radius 75 → 110; aura +20% kept | +18% | +30% | +41% |
| Blue Flame Sword Master | splash 75 → 110, speed 1.35 → 1.6, range 150 → 165, Cleave 15% → 18% and radius 95 → 130; aura +30% kept | +17% | +15% | +38% |
| Iron Colossus | splash 70 → 95, speed 0.9 → 1.1, range 150 → 160, Piston Punch radius 80 → 110; +15% now only to Ranged and Tech neighbours | +27% | +27% | +57% |
| Citadel Engine | splash 90 → 120, speed 1.0 → 1.3, range 165 → 175, Siege Piston radius 100 → 130; +25% now only to Ranged and Tech neighbours | +38% | +35% | +41% |
| Sun Dragon | damage 880 → 700, splash 70 → 60, Solar Flare radius 140 → 110; team +10% kept | −20% | −23% | −22% |
| Dwarf Star Dragon | damage 1,650 → 1,350, splash 90 → 80, Coronal Burst radius 150 → 120; team +18% kept | −18% | −18% | −19% |
| Storm Dragon | team +8% speed removed; its own attacks +25% faster (damage 620 kept) | +3% | 0% | +2% |
| Tempest Dragon | team +15% speed removed; its own attacks +30% faster (damage 950 kept) | +17% | +23% | +16% |
| Orbital Tower / Aegis | team Special penetration removed (30% / 50%); its own beams keep it (`penS` on the unit); Tech neighbours +25% (once), Aegis all Tech +35% | 0% | 0% | 0% |
| Star Astronomer | + team Special penetration 15% (no Limit Break exists yet, so the planned 25% has no unit) | +12% | +12% | +12% |
| Elephant Clock | role Controller → Supporter; coins, +15% gauge and Time Stop unchanged | – | – | – |
| Ink line | damage +25%: 240/640/1,500/2,300 → 300/800/1,875/2,875 (Inkling 450 → 562, still 30% of the Titan) | | | |
| Ink Titan / Kraken | Reabsorb: +35% damage per Inkling, a multiplier (was +100 flat); after the 5th each adds 70% of the one before (2.75× at 5, 3.43× at 10, limit 3.57×); the Kraken keeps the count | +43% | +43% | +43% |

After the patch the spread-wave order is Iron Colossus 17.2k ≈ Sun Dragon 16.7k > Flame Sword Master 14.4k (was Sun Dragon
21.3k, twice the others), and the Sun Dragon still adds +10% to every ally. The Ink rows include the bench's own Reabsorb taps
(two Inklings in 30 s for the Kraken).

Kraken growth (`inkBonus`, `INK_FULL`, `INK_FADE`; measured with `tools/ink-growth.test.ts`). Ink Twins makes about 10 Inklings
in 3 minutes and 26 in 9, so an unlimited +35% each would run away. The owner wants him strong because he takes long to get,
so there is no hard cap but diminishing returns. Single / dense 12 / spread 30: Prism Crystal Dragon 16.3k / 141k / 149k;
Kraken with 2 Inklings 10.9k / 105k / 58k, with 5 16.6k / 157k / 91k, with 10 21.7k / 206k / 116k, with 30 22.5k / 210k / 120k.
A fully fed Kraken therefore passes the Prism on one target and on dense groups; the Prism stays on top over the whole road.

Neighbour auras (`Stats.ts`): a plain aura (`k: 'aura'`) gives `rally` to every neighbour, an aura with `fams` gives `famB`
only to neighbours of those families, Target Lock (`k: 'ntech'`) gives `techB` to Tech neighbours. Each kind counts its
strongest neighbour once; different kinds add up. Signature items changed with the effects they raised: Signal Booster
(Target Lock +35% instead of +25%, Aegis Network +40% instead of +35%), Thunder Scale (Charged Air +35% instead of +25%,
Tempest +40% instead of +30%). Team play sends the reabsorbed Inkling count (cell field 15).

### Patch 2026-12-23: Tri-Crown Dragon, and four Supporters that wait for their pictures

**Tri-Crown Dragon.** He always fought at level 1 (nobody can own or train him), so from Armory level 3-4 on the fusion made a team
weaker. Now `g.triLv` is the average Armory level of the three dragons used. One job per head (`TRI_HEADS`): the sun head sweeps
(splash 70 -> 110), the crystal head slows a group 50% for 2 s and freezes it every 6th attack (1 s, bosses 0.5 s), the storm head
takes a boss or the toughest raider (1.4x, bosses 2x) and jumps to 5. Damage 1,650 -> 2,640, team bonus +20% damage and +10% speed.
He stands on the **Dragon Perch** (`perchTile()`), a tile after all fields in the middle of the 3-player map; `X.own(i)` gives the
player a tile fights for. Without a perch (team raid) he takes the last dragon's tile. Limit Break dragons are never used.

| Damage per second | Single | Dense 12 | Spread 30 | Boss |
| --- | --- | --- | --- | --- |
| before (always level 1) | 6.6k | 46k | 55k | 7.3k |
| level 1 | 12.0k | 96k | 100k | 13.6k |
| level 10 | 60k | 546k | 551k | 71k |
| Prism Crystal Dragon, level 10 | 97k | 942k | 561k | 89k |

**Supporters** (`soon: 1`, recipes in `SOON_RECIPES`: no player can get them; the admin panel can place them). To release one: add
the picture, move its recipe to `RECIPES`, drop `soon`, add a price and gate in `progression.ts`. Mythics are all of the family
'myth', so family boosts never reach them; `WEAPON` / `weaponOf` tags (sword, archer, tech) do, Limit Breaks included.

| Unit | Team effect | Added damage at level 1, best team (single / dense / spread / boss) |
| --- | --- | --- |
| Sword Captain | sword neighbours 35% second strike; tap: all sword allies strike twice for 8 s | +37 / 22 / 26 / 35% |
| Swordsmith | team ignores 20% of Physical resistance; tap: strongest neighbour +50% for 10 s | +43 / 41 / 38 / 44% |
| Rope Archer | ties 4 raiders for 4 s, the others take 40% of single-target damage; tap: 10 raiders | +35 / 61 / 49 / 18% |
| Beacon Tower | one chosen ally +50% attack speed | +32 / 26 / 18 / 51% |

Yardstick: the Star Astronomer adds 30-85% in every team (`tools/support-bench.test.ts`, `LV`, `SUP`).

### Patch 2026-12-23: a team is as hard as solo, but only when it works together

Owner's wish: single and team battles equally hard, with teamwork very important. Measured with `tools/team-balance-sim.test.ts`: bots
play each battle at a random raider health; "holds" is the health (1 = the real map) at which half the battles are won, on Dune
Road Lv 5, Rock Canyon Lv 6 and Storm Plains Lv 7 together. *Together* = the bots gift, send help, aim the cannon and bond;
*apart* = everybody only plays the own field. One run moves by about 10%.

| Players | Before: together / apart | Now: together / apart |
| --- | --- | --- |
| 1 (solo = 100%) | 100% | 100% (holds 0.77) |
| 2 | 89 / 74% | about 105 / 70% |
| 3 | 50 / 42% | about 104 / 66% |
| 4 | 49 / 37% | about 101 / 55% |
| 5, 6 (fewer battles, two maps, less sure) | not measured | about 105 / 50% |

"Now" pools every run made while tuning (about 290 to 430 battles per team size, 70 to 120 for five and six), converted to the final
boss health; bosses decide most lost battles, so that is close to one over it. Real players help less perfectly than bots, so a real
team lands between the two numbers.

What changed (`TEAM_LIFE`, `SQUARE_LIFE` in `game.ts`, `TEAMWORK` in `data.ts`):
- **Three numbers instead of one.** Normal raiders, bosses and siege raiders have their own team factor, and the longer team road
  holds more raiders (`cap`, +15% with two players to +45% with four and more; the counter shows it). Before, one factor made
  sieges far too hard for teams: most teams of three and four lost there.
- **Siege waves attack one player's gate**, the next wave another's (`siegeGate`, worked out from the wave, so host and guests agree).
  One field alone barely holds it. The gate is marked, everyone is told whose it is; the boss banner says whose gate a boss is at.
- **Reinforcements:** 3 times per 20 waves (was 2), 30 s (was 20) and 3x damage while helping. A full field can be helped too: its
  weakest defender that is not a Mythic steps aside (`rf.hold`) and comes back. Before, help mostly failed on full fields.
- **Qal'a Cannon:** when every player's shot is at least 50% good (a full volley) a boss takes 3x. A whole volley is equally strong at
  every team size (`3 / NP`). `g.cannonLast` keeps the shots: the last one used to show as a miss.
- **Guests** now hear about sieges, arriving help, bonds and boss gates too (derived from the host's update in `applySnap`).
- The admin's test bots send help and shoot along with the cannon (`bot.ts`).
- **Not changed:** solo (golden test untouched), and the Monthly Raid (`RAID_LIFE`, `RAID_TEAMWORK`: its boss is shared by all groups).
- `TEAM_MERGES`: the Triple Bond is the first row of a general table. A unit that a whole team makes together needs its entry in
  `UNITS` (`team: 1`) and a row here; that team size then has the tile, its pictures, the bond button and the average level.
  Dragging a piece onto the tile bonds it.

### Limit Break redesigns, first three (22 Dec 2026)

New ultimates from docs/LIMIT_BREAK_BACKLOG.md; specials, passives and tap skills are unchanged (Tempest's speed passive is now
called Storm Rider, because the ultimate took the name Eye of the Storm). Code: `Combat.ts` (`kitchenRush`, `markFlame`,
`flameDeath`, `eyeStorm`), numbers on the units in `data.ts`, pictures in `drawCasts` (art.js).

- Feast Master, Royal Kitchen Rush: leaves his tile for 4 s (`c.rushT`, no ordinary attacks), 10 strikes a second at 2x, at most
  6 on one raider while another is near; each raider he defeats gives +0.2 s (at most +4 s). Allies' +20% speed for 6 s kept.
- Blue Flame Sword Master, Blue Flame Chain Reaction: the sword stands in the road for 6 s as before (3x, then 0.3x ticks, burn,
  30% slow); while it stands everything he hits is marked for 5 s. A marked raider that falls bursts for 1.5x within 70 and marks
  what it hits. Every raider bursts once, so the chain always ends.
- Tempest Dragon, Eye of the Storm: 5 s, radius 130. Raiders are moved along their own road towards the point nearest the centre
  (never off it, on every board); bosses are only slowed. 2.5x twice a second in the middle.

`tools/area-bench.test.ts` (single / dense 12 / spread 30), before -> after: Feast Master 13.6k / 37.3k / 28.7k -> 17.7k / 18.0k / 18.0k
(one target at a time now; its targets never die in this bench), Blue Flame 11.8k / 122k / 55.9k -> about 11k / 133k / 56k,
Tempest 3.6k / 28.1k / 7.3k -> 3.2k / 29.5k / 16.8k. `tools/clear-bench.test.ts` has raiders that die (80 of them, 40k health): Blue Flame
clears them in 20 s (was 39 s; Prism Crystal Dragon 27 s), at 100k health 42 are left after 40 s (was 57; Prism 0).

### Limit Break redesigns, second three (22 Dec 2026)

Only the ultimates changed (`ricochet`, `cascade`, `corona` in `Combat.ts`; drawn in `drawCasts`).

- Dawn Sovereign, Solar Ricochet (was Rain of Dawn): 12 leaps at 3.2x to a raider not struck yet (within 150, at least 50 away when there is one), each leap also
  looses 3 small arrows at 2.5x. One lone raider takes every leap.
- Citadel Engine, Piston Cascade (was Citadel Stomp, 9x in reach): a wave rolls 380 back down the road from the raider furthest along:
  4.5x and a 2 s stun once per raider; each one struck sends a 0.4x wave within 60, at most 4 felt per raider (keeps a siege crowd bounded).
- Dwarf Star Dragon, Solar Corona (was Supernova, 6x on the whole board): a ring (radius 65) rolls 5 s at 80 a second, 1.4x four times a
  second; the road behind it burns 4 s, 0.75x every 0.4 s (overlapping flames count once).

Area bench (single / dense 12 / spread 30), before -> after: Dawn 12.9k / 71.9k / 20.3k -> 13.9k / 41.1k / 45.3k; Citadel 13.2k / 131.9k /
74.9k -> 11.2k / 106.5k / 63.6k; Dwarf Star 4.0k / 42.3k / 51.7k -> 4.3k / 49.9k / 31.4k. Clear bench (80 raiders, 40k health; left after 40 s):
Dawn 59 -> 57, Citadel cleared in 35 s -> 36 s, Dwarf Star 4 -> 8.

### Battle log (22 Dec 2026)

`src/core/battlelog.ts` makes one record per finished battle (map, result, damage and defeated raiders per defender and player, field
at the end, battle upgrades, fullest road per wave) and checks it on the server. The simulation counts while it runs: `X.dealt` (in
`hit` and for burn; never more than the raider had left) into `g.dlog`, `X.roadFill` into `g.roadPk`. In team play the host sends its
count with the final update (`dl`), so all players log the same numbers. `src/ui/battlelog.js`: the screen, the copy on the device
(`qala.blog.v1`, per account) and the sync. Server: `log-add` and `logs` in `accounts.ts`, the newest 100 per account, one storage
entry each. The log gives no rewards, so a faked record gains nothing. Quitting a normal battle is not logged.

### Roster balance reassessment

The current source-combat benches are `tools/tier-bench.test.ts` and `tools/mythic-bench.test.ts` (run with
`tools/vitest.tools.config.ts`). They use deterministic five-seed 30s/45s encounters, Fruit/Vegetable resistance,
boss targets, crowds, Armory 1/10, and three-unit boards. The reports keep total damage, per-defender output,
occupied tiles, unlock-star requirements, Mythic orbs, recipes, and coin income distinct. These are measured
combat-harness results, not full-map win-rate simulations. Companion-board DPS includes the companion's own
damage as well as team effects; it is not an isolated aura measurement.

For a real-enemy baseline, `tools/combat-baseline.test.ts` advances the actual fixed-step game to early, middle,
late and boss waves, then measures one Samurai or Falconer at Armory 1/10 over five seeds. It uses generated enemy
HP, classes, resistance, shields, boss traits, targeting and hit formulas; the optional damage trace separates
flat-after-resistance damage from Samurai, ability and Falconer current-HP terms, then applies shield, boss,
Juggernaut and critical multipliers. It reports damage per attack, total damage, DPS, kill rate, time-to-kill and
boss health remaining. This is a one-defender combat baseline, not a full-map, three-copy or team simulation;
the synthetic-target roster benches should not be used to infer current-HP damage against real wave HP.

Evidence-backed numerical changes:

| Unit | Previous | Current |
| --- | --- | --- |
| Crossbowman | 72 damage; +50% boss damage | 82 damage; +65% boss damage |
| Desert Lion | 680 damage | 620 damage |
| White Tiger | 660 damage | 600 damage |
| Star Astronomer | Starfall: 5 × 2×; Constellation: 8 × 5× | Starfall: 2 × 1.5×; Constellation: 3 × 1.25× |
| Sun Archer | 560 damage; 30% burn; 13% Sunburst; Rain of Light: 10 × 5× | 410 damage; 15% burn; 10% Sunburst; Rain of Light: 2 × 1.5× |

The 450–1,000 normal-Mythic guideline above describes base damage per hit × attack rate, before procs and ultimates;
it is not a hard cap on measured combat DPS. At Armory 1, Star Astronomer is 517 base DPS and Sun Archer is 451.
Their effective output is compared across target class, boss, crowd, Armory 1/10 and board investments below, without
imposing an arbitrary ceiling. Both retain their support/rapid-striker identities and unchanged team skills.

Five-seed tuning review: Star Astronomer now measures 582/952 single-target Fruit/Vegetable DPS, 476/952 against
bosses, 3,676/6,015 against 12-target crowds, and 2,786/4,560 at Armory 10. Sun Archer measures 812 single-target,
756 boss, 6,533 crowd and 4,156 Armory 10 DPS. Three-copy boards at 30 targets measure 1,491/2,440 DPS per
Astronomer and 2,003 per Sun Archer. The previous settings measured 1,820/2,978 single-target and 15,470/25,314
crowd DPS for Astronomer, and 3,486 single-target and 30,263 crowd DPS for Sun Archer. In the two-unit support
harness, Astronomer adds 2,275 DPS to Sun Archer's 2,003 baseline (4,278 total), so the lower ultimate output
does not remove its measured team contribution. These are combat-harness measurements, not map-clear simulations.

Mythic recruitment lists are display-sorted by their existing map/account progression gates, then lower orb costs;
equal requirements retain roster order and team-only Mythics appear last. This ordering reuses the existing gate and
price data and does not change unlock requirements, costs, or unit IDs.

The broader 30s roster bench did not support blanket buffs to the other named candidates: Crystal Golem measured
336 single-target and 2,843 crowd DPS against either class; Retro TV measured 199/326 single-target and
1,690/2,765 crowd DPS (Fruit/Vegetable). Fire Dragon and Battle Computer each measured 453 Fruit single-target DPS
and 4,782/5,484 Fruit crowd DPS. White Tiger remains a strong Fruit specialist (2,187 single-target, 3,807 crowd),
while Sand Wanderer grows from 374 to 2,097 DPS at its 120-kill endpoint. Flame Sword Master, Iron Colossus,
Grand Chef and Sword Keeper also retained strong measured crowd or single-target output; Sun Dragon's Vegetable
crowd result was 9,609 DPS. These role-specific and growth results are why no blanket changes were applied to those
units from the earlier candidate list.

Caravan Trader remains an economy Mythic: its source formula pays 6, 8, …, 40 coins per wave while it stays on the
board (494 additional coins over its first 20 payouts), separately from its combat coin effects. Its 240-star unlock
requirement, 30 Mythic orbs and `fox + camel + musket` recipe are reported separately from DPS and board occupancy.
The map unit limits below remain unchanged.

Boss damage (`tools/boss-bench.test.ts`, one tile alone vs one full boss, share removed in the 60 s timer):
current-health damage does not shrink as bosses grow, so it is kept to one Mythic. Falconer's Talons take
1.5% of a boss's current health per hit, +0.25% per Armory level (wave 50 Iron Citadel: 38% at Lv 1, 81% at Lv 10).
Samurai keeps 3% on normal raiders but only 1% on bosses (Iaijutsu 3%): about 21% at wave 50.
Common passives (Bandit Pickpocket coins, Stone Thrower Chip Shot armour crack) step up at Armory Lv 3/6/9.
Fort tree: Elite Forge gives +15% per level to Epic and Legendary (it was Mythic); Treasury Might has no cap.

Signature items (data.ts SIGS, SIG_NEED 40): forging a Mythic counts per player in g.pl[p].fg (Merging.craft); at the end of a battle the client adds its own forges to prog.forged (keyed by sigKey: Limit Break forms and the Ink line share their Mythic's item). Items owned are passed in the meta as sig (team: packed meta field s), and the rules ask X.sig(id) where each ability works; team auras get the bonus of their owner (Stats SIG_AURA). Without items nothing changes (golden unchanged).

Password recovery (Dec 2026): every account has a one-time recovery code (src/server/recovery.ts: 12 characters without look-alikes, stored as a PBKDF2 hash under 'recovery'). It is shown once when the account is made, when the player makes a new one in the Account panel (op recovery-new; the old one stops working) and after it is used. Op recover (name + code + new password, no sign-in) sets the new password, signs out every device and gives a new code; 5 wrong codes pause it for an hour. Accounts made before this have no code: the menu and the Account panel ask them to make one.

Monthly Raid (src/core/raid.ts, server src/server/raid.ts + accounts.ts raid-start/raid-finish): one Raid Boss shared by every player, a new one on the 21st of each month (00:00 Cairo; the first on 21 Dec 2026). A raid battle is RAID_LEVEL (10 build-up waves, then the Raid Boss for 90 s with this week's trait); it can't die in a battle (placeholder health), so share-of-health rules use RAID_REF_HP, and the damage dealt to it (g.raidDmg) is reported. The account counts 2 raid battles a Cairo day (separate from the 5 battles) and the month's total; the server clamps a report to RAID_MAX_DMG, refuses reports faster than RAID_MIN_MS and adds it to the RaidStore Durable Object. Each month's raid is open for one week (RAID_LEN: the 21st to the 28th, one boss trait for the week). RAID_HP is 12.5M (Dec 2026: one week for a small group; tools/raid-sim.test.ts: about 0.1M per battle at account level 1, 2.2M at level 10) and RAID_MAX_DMG 5M. Shared milestones (RAID_MILESTONES: 2.5M 200 stars, 5M 20 orbs, 10M 10 red orbs) go to every account with at least one raid battle that month: op raid-claim gives each once (rec.ms), red orbs on the server, stars and orbs added by the game only after the online progress has loaded. Reward: the Caravan Trader for every account with 3 raid battles in a month whose boss was defeated (also after the month ended). A boss that survives its week is replaced by the next month's. Team raid battles (Dec 2026): in the Team lobby the host can pick the Monthly Raid during the raid week when every player is signed in and has a raid battle left (presence rl/si). The host calls raid-start before the start message (which carries raid.trait), each guest when the battle reaches it; it uses raid battles, not the 5 normal battles. The engine counts g.raidDmgP per player (X.cp of the attacking defender) with RAID_TEAM_BONUS (+20%); the host's snapshots carry it as rdm (rd is the Ready flags) and send a final one after the end (NET.finalSnap); each device then reports its own share with raid-finish. Local tests can move the raid clock with the RAID_SHIFT_MS variable.

Team reconnects (Dec 2026): a phone that opens another app, turns its screen off or loses signal drops out of a team battle and comes back as the same player. netroom.ts sends a private per-tab key (?k=, sessionStorage qala.peerKey); the Room gives the same key the same player id (SHA-256 of the key, so others see the id, never the key) and quietly closes an older connection of that key (close 4001: not reconnected). A heartbeat (ping/pong every 25 s, and at once when the page becomes visible) replaces a connection that died silently. The Room echoes every close (1005/1006 can't be echoed: answered with 1000), which used to leave a phone stuck in 'closing'. team.js waits RECONNECT_WAIT (2 min) instead of ending: own connection lost (host: the battle pauses), a guest away (host: their slot waits, then their defenders fight on alone), the host away or silent for 5 s (guests: paused, 'Waiting for the host'); a guest who quits on purpose sends 'quit' so nobody waits. Only after the wait does the battle end. tests/e2e/reconnect.spec.ts covers a guest and the host losing signal and a frozen host page.
Reload: the team battle is kept per tab (sessionStorage qala.teamSession.v1; the host also keeps the whole battle in qala.teamHost.v1 every 3 s and when hidden). Opening again within RECONNECT_WAIT rejoins the room by itself (rejoinTeam): a guest is rebuilt from the host's next update (it carries the start message), the host's battle is restored (as a solo resume) and continues; NET.rejoinGid makes beginTeamGame skip using another battle or raid battle; the guest's action numbers jump ahead (qseq + 1000) because the host only takes numbers above the last it saw. A duplicated tab (same key) gets a new key when the server replaces it (4001).
Guest taps (Dec 2026): a guest's action reaches the host a moment later. The host reports the last action it handled per slot (res[slot].a); until then the guest keeps tile actions (sell, merge, ink, Limit Break, bond, gift, send) to one per tile and the roulette to one spin (ACT_WAIT 4 s at most), and shows a sell at once (predictSell, re-applied on every update until handled), so a double tap is never a second sell, spin or reinforcement. tests/e2e/guest-actions.spec.ts.
Team start handshake (20 Dec 2026): one player sometimes stayed in the lobby while the others played. Cause: a finished battle stays in Shared.G (team still true) and NET.hostPeer was never cleared, so a guest who had not reloaded since the last team battle refused every new start ('already in a battle', or 'not my host' when another friend hosted), also every retry. Now: NET.open and leave forget the old host, and only a battle still going on counts as active (inBattle). The host no longer runs ahead: NET.start fixes the roster (gid, player id per slot) and sends 'start', again every second; everyone prepares the battle paused and uncounted; each guest confirms gid and slot in its presence, or answers 'no' with a reason; when all have confirmed (unconfirmedSlots, startTick) the host's battle runs and counts, and its first update starts and counts the guests' (commitStart). Not confirmed within START_WAIT (20 s): 'cancel' for everyone, back to the lobby with the missing player named, no battle used; the host can retry or leave them out. Seats go by player id, never by name (chooseGuests; equal names are shown as 'Sam', 'Sam 2'). Timers of a finished battle only touch their own room (finishBattle). A duplicated tab gets a key of its own before it connects (Web Locks, netroom.ts owner), so it cannot take over the first tab's battle; 4001 stays as the fallback. Tests: tests/e2e/team-join.spec.ts (TEAM_ROUNDS=30 for a long run), tests/unit/team-start.test.ts.

Teams of 4 to 6 (20 Dec 2026): MAX_TEAM in data.ts (= MAX_SEATS in net/team-start.ts, checked by a test). Same rules: one 6x3 field per player, stacked, one snaking road. From four fields on the board is always the big one (fit in app.js): full-size tiles, opens on your own field, drag to scroll, tap a name in the team bar to see that field (panTo); the cannon and boss countdown are drawn where the screen is (viewY). Raider health by team size: TEAM_LIFE in game.ts (retuned 23 Dec, see Team balance); 4-6 players were first set with tools/team-swarm-sim.test.ts (THP=) so bots win about as often as three do on maps 1 and 3, 16 battles per setting, so a first estimate to check in real play. Cannon shots shrink above three players (3/NP), so one perfect volley stays as strong as with three. (23 Dec: siege waves attack one gate at a time, siegeGate.) The Monthly Raid stays at up to 3 players and the Triple Bond at exactly 3. Server message limit 48 KB (the largest update measured with six players early in a battle: about 3.4 KB), and a message that is too large is now logged instead of dropped silently.
Admin account (20 Dec 2026, owner): the name QalaAdmin (accounts.ts ADMIN_NAME) is reserved; creating it needs a one-time setup code that only the owner has (only its SHA-256 is in accounts.ts; local tests use their own code through ADMIN_SETUP_SHA in wrangler.local.jsonc). The server marks that account admin in every answer about it (me: admin), and every admin request (/api/admin/*, handleAdmin) checks the admin's sign-in again. Panel (src/ui/admin.js, buttons on the start screen and in battle, only for the admin): own progress (stars, orbs, maps, Mythics, levels, perks on the device save; red orbs and Limit Breaks on the server via /int/grant), battle tools in a battle this device runs (solo, or host: a guest's game only shows the host's battle): coins, gems, go to wave, place any defender, freeze raiders, clear the road, win or lose; bots in team play (core/bot.ts: a bot seat 'bot:N' is played by the host twice a second and never has to confirm a start; not in the Monthly Raid); players overview (Directory Durable Object: name, level, last seen; refill a player's battles, set a new password, which signs out their devices). Account internal requests /int/* are reachable only from the server (players' requests always go to /api/<op>, and /api/int is refused).
Three players: the triangle (22 Dec 2026, owner's wish: more like the four-player map). Two fields side by side and the third centred below; each player's raiders come out of the player's own outer corner and loop around that field, and every field shares road with both others. Same code as the square below (`SQUARE` is true for three and four players; `gatePts` lists the gates). Raider health `SQUARE_LIFE` (then 2.8 for everything): bots do about as well as on the old stacked board at 3.2 (Rock Canyon Lv 10: 15 of 16 won, was 10 of 10; Lv 6: wave 57 both). The 3-player Monthly Raid keeps the stacked board (`setLayout(3, true)`): its single boss has to walk past everybody.

Four players: the square (20 Dec 2026, owner's design). Two fields side by side, two rows (fieldAt in data.ts). Each player's raiders come out of that player's outer corner and loop around that player's field; the middle cross is road shared by two neighbours, so neighbours help. One raider number still says everything: corner q's raiders have road distances from q*QB (QB = 1e6), starting at cornerD(q), and squarePos turns that into a place; prog(d) compares how far raiders came on their own loops (Combat and Upgrades sort by it). The corners take turns spawning (also bosses; a siege wave comes out of one corner, siegeGate). A full lap counts as a raider past that field. Raider health SQUARE_LIFE. On screen: a View button on the board (Whole map / My field, saved like the Settings choice; zoomed is the default from four players on): zoomed shows your field at about normal tile size and scrolls both ways (PAN.x, PAN.y), tap a name to go to that field.
Balance tool fix: tools/team-swarm-sim.test.ts never set the team board (setLayout), so every team simulation before 20 Dec ran on the 1-player board; the 2- and 3-player values (now TEAM_LIFE) were not changed then. HD: textures that leave the cache when the board changes size are destroyed 3 s later (retire in hd.js), not at once: a view still showing them made the renderer throw (addressModeU).
Connection: a server that does not answer at load is asked again every 2 s (before: two tries, then no team play until a reload). Any message counts as a sign of life for the heartbeat, not only the pong.

Guest delay (Dec 2026): a guest's action goes straight to the host as a small 'act' message (Room ev with to: only that player; host takeGuestAction), and the host answers with an update at once (answerNow, at most every 40 ms) instead of at the next 0.3 s update. The profile queue (presence q) stays as the backup route, bundled to at most every 0.8 s (it is broadcast with the whole player list). Updates carry the start message (every roster) only while a guest still needs it and every 3 s for a rejoin. Certain actions (SURE: sell, move, both upgrades, recruit luck, 2x Power) are carried out on the guest at once with applyAct and laid over each update until the host's res.a passes them (relayPending, before animDiff so nothing jumps back). Locally measured, guest tap to host confirmation: 0.17 s average / 0.36 s worst before, 0.03 s / 0.11 s after (plus internet travel time).
Results without signal (net/account.ts outbox, qala.outbox.v1): rs-finish and raid-finish that cannot reach the server are kept on the phone and sent again (on opening, coming back, going online, every 30 s, before the next raid or Red Sands start); a delivered raid result adds its stars (ACCT.onDelivered). rs-finish accepts a run up to 26 h after its start (a result may arrive after midnight). Solo raid battles are saved and resumed like other solo battles (the trait is kept), and quitting one counts its damage. A save waiting to go online is sent at once when the page is hidden. tests/e2e/outbox.spec.ts.

Swarm waves (Dec 2026, data.ts SWARM / isSwarm): the three waves before the last two bosses (waves L.waves-13..-11 and L.waves-3..-1; a 50-wave map: 37-39 and 47-49) send CFG.perWave x 6 raiders at 80% health, 0.1 s apart, with no rocks, shields or splitters (e.sw). Not in the raid or endless Red Sands. The HUD shows 'Next: SWARM' and the first one warns. tools/swarm-sim.test.ts: a bot with a normal team keeps its results, the same bot without splash, area skills or ultimates is overrun in the swarms (0-1 of 4 wins on maps 1-3 at levels 6 and 10). Retuned 17 Dec to 6x at 80%: a normal team keeps its results but the road fills to about 90% at its peak, half splash on non-Area units already costs battles (Dune Lv6 1/4, Storm Lv10 2/4), no splash loses everywhere. The sim has a 'half splash' setup as a preview of the splash nerf.

Weekly Challenges (src/core/weekly.ts, card src/ui/weekly.js, server accounts.ts weekly-claim): every week (Saturday 00:00 Cairo, the same fixed offset as the raid; week 0 = 12 Dec 2026) everyone gets three challenges from POOL, easy, medium and hard, of three different kinds (weekChallenges(n), seeded, so every device and the server agree). "Forge {m} N times" uses one of the player's own Mythics (mineFor, fixed for the week in prog.weekly.mine). The engine counts per player with X.tally (g.pl[p].wk: merge, mergeLeg, tap, roul, boss, shield); forges come from S.fg; battleCounts adds a win and the highest wave; addWeekly (ui) adds a battle to prog.weekly.c when it ends (before addForges). Team snapshots carry wk like fg. Rewards WEEKLY_REWARDS (150 stars, 10 orbs, 3 red orbs, bonus 200 stars + 5 orbs for all three): op weekly-claim pays each once per week (rec weekly {n, cl}), the bonus only after all three, red orbs on the server; stars and orbs are added by the game once the online progress has loaded. Progress itself is counted on the device (trusted, like forges). Targets were checked with tools/weekly-sim.test.ts (a bot on every map at levels 1, 4, 8): easy about 1 battle, medium 2 to 5, hard 5 to 12 of the week's 35.

Boss types (data.ts BOSS, BOSS_TRAITS, bossTraits): every boss after the first has a trait chosen by its wave, so host and guests agree without sending it. Juggernaut: hits under 0.3% of its max health do 60%. Caller: 3 raiders beside it every 8 s (Waves.bossTick). Shield Bearer: a Physical or Special shield every 18 s, using the raider shield rules. Runner: 30% faster, 70% health, slows and stuns last half as long. A map's final boss has two traits and 85% health. Boss Breakers (ROLE 'boss') miss 40% of blows on ordinary raiders that are not slowed or stunned (Combat.fire).

Unit limits per player: Oasis Gate 25, Dune Road 24, Rock Canyon 23, Storm Plains 22, Iron Citadel 20, Ember Wadi 21,
Black Dunes 20, The Last Qal'a 20, Red Sands 22.

Measured with `tools/lb-bench.test.ts` (each Limit Break against its normal form in its trigger state, one target):
Ronin ×4.2, Ink Kraken ×4.1, Feast Master ×6.1, Prism ×1.8 over Crystal Dragon Lv 10, Dune Emperor ×1.1 at the start
growing to about ×2.7 at +150%.

`tools/map-sim.test.ts` plays every map with a bot (5 battles per setting). Results on 2026-12-11, waves reached:
level 1 beats Oasis Gate 1/5, level 3 4/5, level 5 5/5. At level 10 the bot clears Oasis Gate and Dune Road, but not
Rock Canyon reliably (2/5) or any harder map; one Limit Break adds 10–25 waves on the hard maps. Most late losses come
from the boss timer, not a full road. The new unit limits cost about 2–12 waves against the old ones on the hard maps.

Stuns and shields (Dec 2026): only the stunners by role keep full stuns: the Tech series (Old Radio, Loudspeaker, Retro TV, Battle Computer), the Orbital Tower and Aegis Array, the Elephant Clock, Storm Archer and the Storm Dragons (CC 'stun' in data.ts). Crystal Golem, Fire Dragon, Iron Colossus, Citadel Engine and Ink Titan stun half as much on hits, chance skills and the Ink Slam (ultimates and tap skills unchanged) and have no Stun tag. In return every burning raider's shield loses one hit per BURN.melt = 0.5 s of burn (Waves.moveEnemies, e.melt), and the Fire Dragon's burn is 0.4 (was 0.3). Shields are otherwise broken by many hits: that is the Rapid Strikers' job (no heavy-blow bonus, by design). tools/stun-sim.test.ts measures the time raiders and bosses spend stunned (CMP=1: whole battles by a bot, LINE=1: fixed boards built around one unit, SOURCES=1: what ultimates and taps alone add). Before: raiders stunned 24-41% of the time at account level 10. Win rates stayed the same (32 vs 29 of 72 bot battles, average wave 53.4 vs 53.7).

Sand Wanderer's Crown Trial (Dec 2026): after 100 marked takedowns he no longer transforms straight away. The Crown Trial
starts ('crowntrial' event, tile text "Crown n/20"): every hit he lands on a boss counts (any boss, the whole
battle; his ultimate counts per hit; `Cell.cr`, `CROWN.hits` = 20 in data.ts, counted in Combat.hit, `crown()` makes the
Sand King). The Dune Emperor has no trial. Team play sends `cr` as the 14th cell field. Why: the transform used to be free
and certain by wave 10-12 for a near top-tier reward (tools/sandking-bench.test.ts). tools/crown-trial-sim.test.ts: boss
hits per battle, Lv 6 / Lv 10 account: standing still 22 / 13, dragged along with the boss 29 / 20, dragged + Fortress
Tortoise + Star Astronomer 65 / 32. Left alone from wave 1 he now becomes the Sand King around wave 30-50, sometimes never.

Balance, 18 Dec 2026 (owner's requests; tools/maps-compare.test.ts, tools/swarm-sim.test.ts):
- Siege waves (the swarm waves, isSwarm): 5x raiders at 80% health, but spread over 85% of a 16-second wave (about 6 per second,
  not 108 in 10 s), the next siege wave starts after 16 s instead of 20, so what is not cleared piles up; in team play they
  enter at every gate (3 players: 1:2:1, most at the middle one); no late raider health (LATE). (Team play since 23 Dec: one gate per siege wave, see Team balance.) tools/team-swarm-sim.test.ts
  (bots on 1-3 fields, maps 0-2, Lv 6/10): a normal team almost never loses in a siege (road peaks 11-81%); a team without
  splash and area skills but with its ultimates is under clear pressure and sometimes loses one (more with 2-3 players);
  a team without any area damage loses in the siege almost always. 6x made normal teams lose again. Before (live 17 Dec):
  6x in 10 s, all 3 battles lost in the swarm with 3 players on Oasis Gate Lv 6.
- Gem training (Legendary, Mythic and Limit Break, +20% damage per level) goes to Lv 30 (CFG.upMaxGem); price as before
  (2 + level gems) but never more than 30. Coin training stays at Lv 10. In bot battles gem training rarely passes Lv 10
  (gem income), so the higher cap matters for gem-rich battles.
- Later maps +25% raider health: Iron Citadel 12.5, Ember Wadi 27.5, Black Dunes 45, The Last Qal'a 69. Red Sands keeps its own 10.
- Normal raiders (not bosses, not Red Sands) +2% health per wave from wave 30, at most +40% (data.ts LATE, lateHp). Measured:
  from wave 30 the road holds only 2-4% of its capacity on average (raiders die almost on arrival); with +40% 3-6%, swarm
  peaks 59-94% (were 54-72%). Wins are decided by the bosses, so results barely move.
- Falconer: every Falconer can grow his flock to 5 falcons (data.ts FLOCK) with Expand the Flock, also without the Limit Break;
  5 wake the Apex Hunter, who keeps them and grows the flock to 10 (Apex Dive hits 1 + falcons). Each falcon is about +5%
  damage against crowds.
- No Mythic limit any more (MAX_MYTHIC = Infinity; the field's unit limit still counts).

Limit Break art & animations, 23 Dec 2026:
- New 512 px sprites and 10-frame full motion strips (`UNIT_MOTION`) for **Ink Kraken** (`ink3/ink3_lb.webp`, `ink3_lb_act.webp`: midnight-navy/cyan/gold Ink Titan Leviathan) and **Prism Crystal Dragon** (`jewel/jewel_lb.webp`, `jewel_lb_act.webp`: four-winged prism dragon with blue wing flames), with measured `ART_BOX` and `BODY_X`; `limitbreak.js` fallback updated for Ink Kraken. All 13 Limit Break forms now have 10-frame full motion.
- Merged `ronin-skill-animations` (`UNIT_SKILL`, `keeper_lb_skill.webp`, `keeper_lb_swords.webp`, `Cell.actPoseT`).
- First-pass procedural Limit Break attack, special, ultimate and tap-skill effects in `src/render/classic/lbfx.js` (wired through `Combat.ts`, `Upgrades.ts`, `art.js`, `art2.js`, `hd.js`); purely visual, no `rnd()` or balance changes (`golden.test.ts` unchanged). Owner note: the procedural Limit Break skill/attack animations in `lbfx.js` need a proper rework later.

## Performance (22 Dec 2026)

Measured first, then changed; no rule, number, picture or enemy count was touched. Tools:
- `tools/perf` (real browser, seeded, fixed scenes): `npm run build`, then `npx playwright test -c tools/perf/perf.config.ts perf.spec`
  (env `SC=late,team`, `PROFILE=1`, `CPU=4`, `DPR=2`); `net.spec` = what a host sends; `look.spec` = a frozen moment to compare two builds.
- `tools/sim-perf.test.ts`: the simulation alone, with a fingerprint of each battle (health, places, damage, kills) for every defender in
  the game. Two builds with the same fingerprints play the same battle. Run it before and after any change to the core.

What was slow and what was done:
- Texture pages (`TextureAtlas.ts`): every new pose sent its whole 2048 px page (16 MB) to the GPU. Now only the picture itself, and its
  empty border is cut off (`orig`/`trim`).
- New poses (`hd.js` `texUnit`, `prebake`): at most 2 are drawn per frame; a defender already on screen keeps its last picture for that
  moment. Quiet frames draw the poses that are still missing ahead of time. Art that loads later replaces the old pictures one by one.
- Slowed and stunned marks (`status.js` `slowQuick`, `stunQuick`): drawn once per size and placed as pictures. Bosses keep the drawn version.
  Name plates (`pillText`) are kept as pictures too.
- Page work: `hud()` 16 times a second and only text that changed; the boss layer (`headroom.js`) measures the page only when the board moved.
- Simulation: `near`, `fire` and `chain` work out a raider's place once per step (`locate`: `_qd`, `_qx`, `_qy`) without temporary lists;
  the auras are only worked out again when a tile changed (`Stats.ts` `changed`). Something new that an aura depends on must be added there.

Before -> after on a machine without a graphics card (compare the ratios, not the frame rates). Script time per frame, mean / 95%:
early 1.5 / 3.2 -> 1.0 / 2.2 ms; mid 3.3 / 5.9 -> 3.3 / 6.6; late 9.9 / 15.9 -> 6.2 / 9.9; heavy 15.6 / 31.6 -> 13.1 / 19.3; 3 players 36.0 / 58.9 ->
19.7 / 32.8. Frames per second: 60 -> 60, 56 -> 59, 22 -> 40, 15 -> 20, 7 -> 13. 18 defenders appearing at once: worst frame 234 -> 67 ms, 84 -> 4 MB of
pictures a second. Garbage per frame: late 810 -> 541 KB, 3 players 4,303 -> 2,003 KB. Simulation: 1.0 to 3.1 times faster.
Nine battles in one page: 10.0 -> 10.1 MB, about 0.2 MB more per battle before and after, page elements and listeners constant.
Network: a host sends about 38 KB/s with 200 raiders in a 3-player battle; left as it is.
Left over: what remains is mostly the browser painting the overlay canvas (effects, bars), which moving into PixiJS would solve (a bigger job).
