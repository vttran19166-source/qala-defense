# Qal'a Defense: next update for the partner

11 Dec 2026 · @hamza tran

This update makes the early game clearer and fairer: 19 changes, all small, with no new art.

## How to start

Work in the GitHub repo `vttran19166-source/qala-defense` on the `main` branch; a push to `main` deploys the game in about 2 minutes.

1. Pull the latest `main` and read `CLAUDE.md` and `docs/ARCHITECTURE.md`.
2. Keep the content rules: no eyes on characters, no horns, no angels, nothing devilish, no music (sound effects only).
3. Game rules go in `src/core` (pure logic, no DOM), drawing in `src/render`, screens in `src/ui`.
4. Before every push, all four must pass: `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`.
5. Some changes alter balance on purpose (upgrades, unit limit, Mythic numbers). Update `GOLDEN` in `tests/unit/golden.test.ts` only for those, and say so in the commit message.
6. Do not turn on the AI art for the Ranged family (Stone Thrower, Crossbowman, Musketeer, Heavy Rifleman): that batch is not approved yet.

## Fixes and warnings

Dead raiders must never stay on the road, and the last seconds of a boss must feel urgent.

### 1. Frozen dead raiders (`src/render/hd/hd.js`)

A raider stunned or frozen when it dies keeps animation speed 0, so its death animation never ends. When a death starts, play it with `force: true` and set the speed back to 1. Safety net: a death still running after 1.2 seconds is ended and logged with `console.warn`.

### 2. Boss countdown (`src/ui/app.js`, `src/ui/effects.js`, `index.html`)

In the last 10 seconds of a boss:
- The timer turns red and pulses.
- A big number counts down above the field.
- A short click sound plays each second (a new `tick` sound effect, not music).
- A toast says `Boss timer: 10 seconds left!`.
- Phones vibrate at 10, 5 and 3 seconds.

### 3. Danger colours on the enemy counter

The `12 / 100` counter turns orange at 70% of the map's enemy limit and red with a pulse at 90%.

## Upgrades

Recruit luck gets 10 levels, both training upgrades stop at level 10, and coins and gems train different ranks.

### 4. Recruit luck (`CFG.luckOdds` and `CFG.luckCost` in `src/core/data.ts`)

| Level | Common | Rare | Epic | Legendary |
|---:|---:|---:|---:|---:|
| 0 | 86% | 12% | 1.8% | 0.2% |
| 1 | 81% | 16% | 2.6% | 0.4% |
| 2 | 76% | 20% | 3.4% | 0.6% |
| 3 | 71% | 23.6% | 4.5% | 0.9% |
| 4 | 64.5% | 27.8% | 6.5% | 1.2% |
| 5 | 58% | 32% | 8.5% | 1.5% |
| 6 | 55% | 33.7% | 9.5% | 1.8% |
| 7 | 52% | 35.4% | 10.5% | 2.1% |
| 8 | 49.5% | 36.4% | 11.7% | 2.4% |
| 9 | 46.5% | 38% | 12.8% | 2.7% |
| 10 | 44% | 39% | 14% | 3% |

Cost of each next level: `60, 100, 150, 210, 280, 360, 450, 550, 660, 800` coins. The panel shows `Lv 3/10`.

### 5. Training (`Stats.ts`, `Upgrades.ts`, `index.html`)

- Coins: `Train Common, Rare & Epic` (tiers below 4). Cost 60 + 40 per level.
- Gems: `Train Legendary, Mythic & Limit Break` (tier 4 and up). Cost 2 + 1 per level.
- Both stop at level 10 per battle (`CFG.upMax = 10`); the button then says `Maxed`.
- **Effect preview:** each Train button shows what it does, for example `120 → 144 damage` for the strongest unit it affects.

## Unit limit

Each player may have a set number of units on the field; every unit counts as 1, Mythics too.

### 6. Map-specific limits

| Map | Unit limit |
|---|---:|
| Oasis Gate | 45 |
| Dune Road | 42 |
| Rock Canyon | 38 |
| Storm Plains | 32 |
| Iron Citadel | 28 |
| Ember Wadi | 30 |
| Black Dunes | 28 |
| The Last Qal'a | 26 |
| Red Sands | 30 |

- Add a `units` field to each level in `LEVELS` (and `RED_SANDS`). In team play each player has their own limit.
- A counter `Units 24 / 32` sits next to Recruit. At the limit, Recruit stops and the button says `Full: merge or sell`.
- Merging 3 into 1 frees 2 spots; selling frees 1.
- **Merge glow:** stacks that can be merged glow softly, so players see where to free spots.
- **Sell refund on the button:** `Sell · +12 coins`.
- The limits are a first guess. Run a few bot battles per map and say in the commit what changed.

## Clear raiders

Players can tell at a glance whether a raider is a fruit or a vegetable, and whether it is fast or bulky. This is drawn in both the Classic and the HD renderer.

### 7. Raider type and speed indicators

| Raider / attribute | How it shows |
|---|---|
| Fruit (`cls 'f'`) | Health bar `#ff6f8a` (red-pink) + a small pink drop icon left of the bar |
| Vegetable (`cls 'v'`) | Health bar `#5cc85a` (green) + a small green leaf icon |
| Stone (`cls 'r'`) | Health bar `#b8b0a2` (grey) + a small pebble icon |
| Fast | Dust streaks behind it, a slim bar and a `>>` mark next to the bar |
| Slow and bulky | A thicker bar, a small anvil mark and heavier steps |

- Health bars are always shown for normal raiders (not only after a hit). The colour says the type; the length says the health left.
- Bosses keep their big bar, now in their type's colour.
- **Juice and leaf bursts:** when a fruit dies it bursts into red-pink juice and seeds; a vegetable bursts into green leaves and bits.
- `Fast` and `bulky` are taken from the raider's speed compared with the normal speed of that wave.

## Mythic number changes

Two Mythics are too strong, one never stops growing, and two dragons are too weak; only numbers change, in `src/core/data.ts`.

### 8. Mythic balance changes

| Mythic | Now | New | Why |
|---|---|---|---|
| Falconer | 1,250 damage per hit | 650 | About 2–3× the damage of other Mythics |
| Grand Chef | Sharp Knives: 25% chance of 3× | 15% chance | Too much damage on top of gems |
| Feast Master | Serve the Team: every 50 s | At most once per wave | Ultimates could be spammed |
| Dune Emperor | +0.3% per kill, no cap | Capped at +150% (500 kills) | Grows forever in Red Sands |
| Sun Dragon | 330 damage per hit | 430 | Weakest Mythic; the Tri-Crown needs it |
| Storm Dragon | 300 damage per hit | 400 | Too weak; the Tri-Crown needs it |

- Update the ability texts where a number is shown.
- This changes balance on purpose: update `GOLDEN` and say so in the commit.

## Helpers

Small touches that teach new players what to do, without tutorials.

### 9. Next-wave icon

A small icon next to the timer shows what the next wave brings: swarm, fast, stones, splitters or a boss.

### 10. Map hints

Add a one-line hint under each map on the map screen:

| Map | Hint |
|---|---|
| Oasis Gate | Mixed raiders: bring both Physical and Special |
| Dune Road | Mostly fruits: Physical damage works best |
| Rock Canyon | Mostly vegetables: Special damage works best |
| Storm Plains | Mostly vegetables, fast raiders: bring Special damage and slowers |
| Iron Citadel | Mixed raiders: bring both Physical and Special |
| Ember Wadi, Black Dunes, The Last Qal'a | Mixed raiders and doom tiles: keep empty tiles to move to |

### 11. Strong-vs tags

Add a `Strong vs` tag on every unit (unit sheet and unit screen): Physical units show `Strong vs fruits`, Special units show `Strong vs vegetables`, units with both show `Strong vs both`.

### 12. Haptics

A short vibration on a merge, a Mythic build and a boss defeat (phones only, `navigator.vibrate`).

### 13. Build-it toast

The first time a Mythic recipe is ready in a battle, a toast says `You can build Sky Roc!`, besides the button glow that already exists.

## Forms screen

The unit screen gets a `Forms` switcher, so players see the full stats and abilities of every form a unit can take. This is text only; how the units fight does not change.

### 14. Forms included in the switcher

| Unit | Forms in the switcher |
|---|---|
| Sand Wanderer | Sand Wanderer · Sand King · Dune Emperor (Limit Break) |
| Ink Drop | Ink Drop · Ink Brute · Ink Titan · Inkling · Ink Kraken (Limit Break) |
| Crystal Dragon | Lv 1 · Lv 3 · Lv 6 · Lv 9 · Lv 10 · Prism Crystal Dragon (Limit Break) |
| Sword Keeper, Grand Chef | Normal · Limit Break form |

- Each form shows: damage per hit at the player's level, attacks per second, reach, area size, damage type, stun/slow, and all its abilities (skill, passive, ultimate, tap skill).
- Each form also shows its requirement, for example `defeat 120 raiders` for the Sand King, and for a Limit Break the existing unlock text (Armory level 10, 50 red orbs, the battle condition).
- Anything better than the previous form is shown in green.
- The data is already in `UNITS` (`tfU` for the Sand King, `glU` for the Crystal Dragon stages, `lbOf` for Limit Break forms); the screen is `unitDetail` in `src/ui/app.js`.

## Project-specific implementation guardrails

For this working session, use the existing `ai-development` branch, not `main`, because `main` is the production deployment branch. The original specification's instruction to work on `main` is superseded by this safety requirement.

- Keep game rules in `src/core` (pure logic, no DOM), drawing in `src/render`, screens in `src/ui`.
- Preserve the existing PixiJS and Canvas2D architecture; do not rewrite the game.
- No file changes, dependency installation, commits, pushes or deployment until a phased implementation plan has been reviewed and approved.
- Do not enable AI-generated art for Stone Thrower, Crossbowman, Musketeer or Heavy Rifleman.
- No new art is required for this update.
- Before release/push, the required checks are `npm run typecheck`, `npm test`, `npm run build`, and `npm run test:e2e`.
- Update `GOLDEN` only for intentional balance changes described above, and document the balance change in the commit message.
