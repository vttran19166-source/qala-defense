# Qal'a Defense — Limit Break Redesign Handover

**Document:** `docs/LIMIT_BREAK_BACKLOG.md`  
**Status:** DESIGN BACKLOG ONLY — NOT APPROVED FOR IMPLEMENTATION  
**Purpose:** Record the proposed Limit Break redesigns, confirmed design decisions, existing implementation constraints and unresolved technical questions.

---

> **Status, 22 December 2026.** Approved by the owner and built (branch `ai-development`): Feast Master (Royal Kitchen Rush),
> Blue Flame Sword Master (Blue Flame Chain Reaction) Tempest Dragon (Eye of the Storm),
> Dawn Sovereign (Solar Ricochet), Citadel Engine (Piston Cascade) and Dwarf Star Dragon (Solar Corona). Everything else is still not approved.
> Order: the rest a few at a time; Orbital Lockdown last.
>
> **23 December 2026.** Built on `ai-development`: Worldbreaker (World Fracture), Apex Hunter (Predator's Execution), Dune Emperor
> (King's Dominion) and Ronin (Awakened Sword Draw). Choices made: World Fracture also shatters all shields (owner); Ronin keeps up to
> 3 different swords until a Sheathe button clears them (owner), and with 3 his ultimate strikes with all of them. The falcons' dives
> take no share of the boss's health, the Hunter's own shots still do: without them he did far less to bosses than before (tools/lb2-bench).
> Worldbreaker's World Landslide breaks 60% of a boss's shield (owner).
> Ronin can also draw a sword for 1 battle gem, no cooldown (owner).
> Ink Kraken (Abyssal Evolution) and Prism Crystal Dragon (Prismatic Bloom) are built too. The Kraken's own picture starts without
> tentacles and grows them one by one as he gains them (owner; src/render/kraken.js, tools/art/kraken-parts.py). Each tentacle has its own
> raider, no extra slow. A full crystal passes the light on to the next one, otherwise Perfect Spectrum never came (raiders fall near the gate).
> Aegis Orbital Array (Orbital Lockdown) is built as designed in 4.1 C, 60s cooldown: `g.lock` in core stops every rule for 3 real seconds (owner; no magic circles in the scene)
> whatever the speed (src/core/game.ts), the scene is src/render/lockdown.js (WebGL, on a photo of the board). The attack stays Special:
> 80% of that resistance is ignored, a Special shield stops it completely. No boosts or critical hits count, so it is never more than 10%.
> All Limit Break redesigns are done.
> Perfect Spectrum (Prism Crystal Dragon) has a scene of 3 seconds too (owner), src/render/prismfx.js: it uses the same `g.lock`, at most once
> a wave, because it can come every few seconds; the other bursts play while the battle goes on. Crystals are painted in 2D (tools/art/prism-crystals.mjs).
>
> **Ronin, the owner's words (22 December):** "ronin, has 5 stages. and he can hold 3 swords at once. untill you reset".
> Reading to confirm before building: five swords can be drawn (20% each); every ultimate draws one; he keeps up to three
> different swords active at the same time; "until you reset" still needs an exact meaning (until the battle ends, or a reset button).

---

# 1. Mandatory project instructions

## 1.1 No implementation approval

This document is a design and planning reference. It does not authorise development.

Until separate, explicit approval is given:

- Do not modify game code.
- Do not implement, replace or rebalance any Limit Break abilities.
- Do not refactor existing systems.
- Do not modify existing character data, stats, visuals or animations.
- Do not merge branches or alter the pending patch.
- Do not deploy anything.
- Do not make changes to the live game.
- Do not treat a proposed mechanic in this document as permission to implement it.

The task at this stage is to understand the existing game, preserve the intended design and maintain an accurate backlog.

## 1.2 Branch and patch status

The previous handover referred to the `ai-development` branch. However, the subsequent project audit reported that:

- `ai-development` was last updated on 15 December.
- It was 78 commits behind the live `main` branch at the time of the audit.
- It did not contain several subsequent developments, including the Crown Trial, Siege Swarm waves, updated Limit Break artwork and motion frames.

Therefore, **do not assume that `ai-development` represents the current game**.

The current `main` branch should be treated as the reference for the live game. The pending development patch must also be considered separately because it contains features that are not yet live.

The pending patch reportedly contains:

- Siege Swarm waves.
- Removal of the Mythic unit limit.
- Apex Hunter's five-to-ten falcon progression.
- Gem training up to level 30.
- Harder later maps and tougher late-game raiders.

The battle log has not yet been built.

Before any future implementation is approved, inspect the current branch structure and compare the live version with the pending patch. Do not discard, overwrite or independently recreate functionality that is already present in the patch.

Any future decision about updating or replacing `ai-development` must be made separately. Do not merge or rebase anything as part of this documentation task.

## 1.3 Existing architecture

The game already contains established systems for:

- Mythic units and Limit Break forms.
- Roles and unit data.
- Combat and damage calculations.
- Tap skills, ultimates and passives.
- Enemy spawning, movement and wave progression.
- Summoning and merging.
- Gem costs and cooldowns.
- Team battles and saved battle state.

Future work must preserve these systems where possible. New mechanics should integrate with the existing architecture rather than introducing duplicate systems.

Relevant source locations include:

- `src/core/data.ts`
- `src/core/types.ts`
- `src/core/game.ts`
- `src/core/systems/Combat.ts`
- `src/core/systems/Upgrades.ts`
- `src/core/systems/Waves.ts`

These are inspection references, not permission to edit them.

---

# 2. Core design principles

## 2.1 Preserve the original unit role

A Limit Break should enhance the Mythic's existing identity. It should not automatically turn the unit into a completely different role.

The six established roles are:

1. Boss Breaker
2. Rapid Striker
3. Area Crusher
4. Grower
5. Controller
6. Supporter

A unit can have secondary effects associated with another role, but its primary identity should remain recognisable.

For example, a Rapid Striker can gain a slowing effect or an economic bonus without becoming a full Controller or Supporter.

## 2.2 Avoid simplistic rarity balancing

Do not assume that every Mythic must outperform every lower-rarity unit in every individual statistic.

Units such as Ink Drop and Crystal Dragon may retain deliberate weaknesses or specialised purposes. Their strength should be evaluated in relation to their role, progression, utility and intended gameplay.

## 2.3 Maintain existing mechanics unless there is a specific reason to change them

A new Limit Break ability should not automatically remove established abilities, passives or effects.

Where an existing mechanic is intentionally retained, preserve its current behaviour unless the redesign explicitly requires otherwise.

## 2.4 Distinguish design decisions from balancing values

Some mechanics have a confirmed direction but still require numerical balancing.

Do not interpret preliminary values as final balance specifications unless explicitly stated.

---

# 3. Terminology and definitions

Use these definitions consistently throughout the backlog.

| Term | Meaning |
|---|---|
| Base Mythic | The original Mythic unit before its Limit Break transformation. |
| Limit Break | The transformation or progression that unlocks the unit's stronger form. |
| Limit Break form | The transformed version of the original Mythic. |
| Role | The primary combat identity of a unit, such as Boss Breaker or Rapid Striker. |
| Ultimate | The unit's major ability, normally associated with its ultimate gauge. |
| Tap Skill | An ability activated manually by the player, subject to its activation requirements and cooldown. |
| Passive | An effect that operates automatically without requiring manual activation. |
| Normal attack | The unit's regular attack outside its special abilities. |
| Boss | An enemy identified by the game as a boss, with its own boss combat and health rules. |
| Normal raider | A standard enemy that is not classified as a boss. |
| Cooldown | The period after an ability activation during which that ability cannot be activated again. |
| Damage-over-time (DoT) | Damage applied repeatedly over a duration rather than all at once. |
| Maximum HP | The boss's total health before damage is applied. |
| Current HP | The boss's remaining health at a particular moment. |
| Resistance | An enemy's ability to reduce incoming damage of a particular type. |
| Resistance penetration | The proportion of an enemy's resistance that an attack ignores. It is not an additional damage multiplier. |
| Shield | A separate defensive layer that can absorb damage before it reaches the boss's health. |
| Shared battlefield pause | A temporary suspension of the authoritative battle simulation, affecting all players in the same team battle. |
| Cumulative personal kills | Eligible kills credited to a particular unit or its evolving form during the current battle. This counter persists through its transformations but resets when a new battle begins. |
| Absorbed enemy | An enemy defeated within the qualifying area of Ink Kraken's ink pool and counted towards its tentacle progression. |
| Temporary soldier | A human desert warrior summoned by Dune Emperor for a limited duration. |
| Crystal charge | The accumulated charge of one of Prism Crystal Dragon's five crystals. |
| Mirror Cascade | The sequence in which charged crystals trigger their attacks after the cascade is initiated. |
| Perfect Spectrum | The special high-charge outcome involving all five crystals. |
| Siege Swarm wave | A late-game wave belonging to the Siege Swarm category in the map's wave configuration. |
| Normal battle speed | The game's standard 1× simulation speed. |
| Previous battle speed | The speed setting active immediately before a temporary ability presentation changes it. |

---

# 4. Limit Break redesigns

## 4.1 Boss Breakers

### A. Worldbreaker — Mountain Breaker

**Proposed ability:** World Fracture  
**Ability type:** Tap Skill  
**Primary role:** Boss Breaker

Worldbreaker creates a massive fracture beneath a boss.

Activation requirements:

- A boss must be inside Worldbreaker's attack range.
- The ability cannot be activated against normal raiders.
- The ability must not be available when no boss is in range.
- Normal cooldown and activation requirements still apply.

Effect:

1. A large fracture opens beneath the boss.
2. The boss becomes trapped and cannot advance along the road while the fracture is active.
3. Every subsequent Worldbreaker attack collapses another section of the fracture.
4. Each additional collapse deals extra damage to the boss.
5. The ability has a relatively long cooldown.

This must remain a boss-focused mechanic. Do not turn it into a general-purpose AoE crowd-control ability.

**Replacement:** World Fracture replaces the existing Fault Line tap skill.

Still requiring balance decisions:

- Number of fracture sections.
- Duration of the immobilisation.
- Extra damage per collapsed section.
- Exact cooldown.

### B. Apex Hunter — Falconer

**Proposed ability:** Predator's Execution  
**Ability type:** Ultimate  
**Primary role:** Boss Breaker

#### Existing implementation that must be preserved

Apex Hunter already starts with five falcons. The pending patch, which is not yet live, allows the flock to expand from five to ten.

This is existing functionality in the pending patch, not a new feature to recreate.

Do not:

- Reduce his starting flock below five.
- Reimplement the five-to-ten progression.
- Duplicate the existing flock expansion.
- Treat a flock size of one to four as a valid state.

#### Predator's Execution behaviour

The ultimate lasts 10 seconds.

- All five original falcons surround and attack the boss.
- If the flock contains more than five falcons, only five participate in attacking the boss.
- Any additional falcons remain visibly in formation around Apex Hunter.
- These additional falcons do not join the boss attack during Predator's Execution.

| Total flock size | Falcons attacking boss | Falcons remaining with Apex Hunter |
|---:|---:|---:|
| 5 | 5 | 0 |
| 6 | 5 | 1 |
| 7 | 5 | 2 |
| 8 | 5 | 3 |
| 9 | 5 | 4 |
| 10 | 5 | 5 |

The five attacking falcons repeatedly dive at the boss and deal their normal attack damage.

#### Damage restriction

Apex Hunter currently has a percentage-of-current-boss-HP damage mechanic (`bossPct`).

During Predator's Execution:

- Suppress the existing `bossPct` damage mechanic.
- Use normal attack damage for the five attacking falcons.
- Do not introduce percentage-based execution damage.
- Do not add a separate boss-health removal multiplier.

The purpose is to make the ability a coordinated falcon attack, not an additional percentage-based boss execution mechanic.

### C. Aegis Orbital Array — Orbital Tower

**Proposed ability:** Orbital Lockdown  
**Ability type:** Tap Skill  
**Primary role:** Boss Breaker

Orbital Lockdown is a boss-only attack with a temporary shared cinematic pause.

#### Activation requirements

- A boss must be inside Orbital Tower's attack range.
- The player must have enough gems.
- The ability must not be on cooldown.
- The activation must be valid under the existing battle rules.

#### Two-second shared cinematic pause

**Confirmed design decision: Team play is allowed, with a two-second shared pause.**

When Orbital Lockdown activates, the entire team battle temporarily enters a two-second cinematic sequence so all three players can see the ability properly.

This applies even when players are using increased game speeds.

During this sequence:

- The battle speed is forced to 1× for all three players.
- The shared battle simulation is suspended for two seconds.
- All enemies stop moving.
- All defenders stop attacking.
- All normal damage sources are suspended.
- Projectiles freeze in their current positions.
- Cooldowns, ultimate gauges and wave timers stop progressing.
- Damage-over-time effects stop ticking.
- Active buffs and debuffs retain their remaining durations.
- Summoned units remain present.
- Persistent damage zones remain in place.
- Orbital Tower performs its special attack and the visual sequence plays.
- Normal gameplay resumes for all players after the two-second sequence.

**The 1× speed change is part of the presentation.** It ensures the move is shown at normal speed rather than being rushed by a 2× or other speed-up setting.

The temporary change must not permanently remove a player's selected speed setting. Once Orbital Lockdown finishes, restore the battle speed that was active immediately before activation.

For example:

- Battle running at 1× → Orbital Lockdown plays at 1× → battle resumes at 1×.
- Battle running at 2× → Orbital Lockdown temporarily switches to 1× → battle resumes at 2×.
- The same principle applies to any other supported speed setting.

All three players must experience the same timing and speed transition.

The pause must be part of the authoritative shared battle state. It must not be implemented as an independent local pause for the activating player.

#### Preserving game state during the pause

The two-second presentation must not clear, recreate or reset existing game objects or effects.

In particular:

- Projectiles resume from their exact frozen positions.
- DoT effects retain their remaining duration and damage state.
- Buffs and debuffs remain active with their remaining durations frozen.
- Passives and team auras persist.
- Summoned units remain present.
- Persistent damage zones remain in place.
- Unit cooldowns and ultimate gauges remain unchanged during the pause.
- Active casts are preserved and resume correctly.
- Wave timers remain frozen.
- No hidden regular damage occurs during the pause except the Orbital Lockdown attack.

The ability's visual animation should use appropriate timing so the two-second sequence is presented consistently at 1×, independently of the previous game speed.

#### Damage

The nominal attack damage is 10% of the boss's maximum HP.

Resistance penetration:

- 100% Physical resistance penetration.
- 80% Special resistance penetration.

Resistance penetration means that the specified proportion of resistance is ignored. It is not a damage multiplier and does not automatically bypass shields.

The 10% maximum-HP value is the nominal damage before the remaining resistance and shield interactions. Consequently, the amount of health actually removed can be lower than 10%.

**Important technical issue:** The current Orbital Tower damage classification is Special in the existing data. Preserve the current damage-calculation pipeline. Do not silently convert this attack into true damage or bypass shields.

The exact interaction between the two specified penetration values and the existing damage classification must be checked against the combat system before implementation. Do not invent a new damage classification to make both values apply.

#### Shared battle-state requirements

The shared pause and speed transition must work with:

- Normal team play.
- Player disconnection.
- Player reconnection.
- Saving during an active battle.
- Loading a saved battle.

Requirements:

1. Store the active Orbital Lockdown event in the authoritative battle state.
2. Track its activation identity, activating player, boss target and remaining cinematic duration.
3. Record the battle speed that was active before the temporary 1× transition.
4. Apply the attack damage exactly once.
5. A reconnecting player must receive the existing event state and the correct remaining duration.
6. Reconnection must not restart the attack or reset the two-second timer.
7. Damage must not be applied twice.
8. Gem progression must not increment twice.
9. All players must see the same speed transition and return to the same shared battle speed.
10. Saving during the cinematic pause must preserve the state without corrupting the battle.
11. Loading a saved battle must not replay an already completed activation.

Only one shared Orbital Lockdown cinematic pause may be active at a time. Simultaneous activations must be resolved safely.

A rejected activation must not consume gems or increase the activation cost progression.

#### Gem cost progression

Orbital activation cost increases by two gems after each successful activation:

| Activation | Gem cost |
|---:|---:|
| 1 | 5 |
| 2 | 7 |
| 3 | 9 |
| 4 | 11 |
| 5 | 13 |
| 6 | 15 |
| 7 | 17 |
| 8 | 19 |
| 9 | 21 |
| 10 | 23 |

The progression is shared across all Orbital Arrays belonging to the same player. It resets at the beginning of a new battle.

A successful activation increments the progression even if the boss's shield mitigates the damage.

The activation must have been valid and the attack sequence must actually have executed. A rejected or cancelled activation must not increment the cost.

An initial cooldown of 60 seconds has been suggested, but this is not yet a final balancing decision.

**Replacement:** Orbital Lockdown replaces the old Ion Barrage tap skill.

The Orbital Strike ultimate should be reviewed separately. Do not automatically redesign it as part of this task.

---

## 4.2 Rapid Strikers

### A. Ronin of a Thousand Swords — Sword Keeper

**Proposed ability:** Awakened Sword Draw  
**Ability type:** Ultimate replacing Sunfall  
**Primary role:** Rapid Striker

#### Important role decision

Ronin is not an exception to the role-preservation principle.

He remains a Rapid Striker regardless of the sword he draws.

The swords provide different combat specialisations. They do not change his underlying unit role or turn him into five completely different classes.

A sword may provide a secondary effect associated with another role, but Ronin's core combat identity remains Rapid Striker.

#### Existing swords

Sword Keeper already has four swords:

- Iron Sword.
- Frost Sword.
- Storm Sword.
- Sun Sword.

Only the Jade Sword is new.

Do not recreate the four existing swords or unnecessarily replace their established base-form mechanics.

The base-form Draw Sword probabilities must remain separate from the new Limit Break ability.

#### Awakened Sword Draw

The Limit Break ultimate has five possible sword outcomes.

Each sword has exactly a 20% probability.

| Sword | Specialisation | Intended effect |
|---|---|---|
| Sovereign Iron Sword | Concentrated damage | Strong, focused attacks against priority targets, including bosses. |
| Eternal Frost Sword | Frost and support | Rapid strikes combined with a limited slowing or supporting effect. |
| Tempest Sword | Combo attacks | Consecutive attacks that directly reinforce the Rapid Striker role. |
| Celestial Sun Sword | Multi-target solar damage | Rapid attacks that affect multiple enemies and can apply burning damage. |
| Gilded Jade Sword | Economic support | Additional coins and economic benefits while retaining Ronin's normal rapid attacking as his primary combat function. |

All five swords must be useful.

There must not be an intentionally weak or undesirable outcome simply to create rarity or randomness.

The Jade Sword's economic effect is a secondary benefit associated with the Supporter role. There is no separate "Economy" role in the established role system.

#### Sword persistence

Whether the selected sword remains active for the rest of the battle is not yet finalised.

Do not silently decide this as part of implementation. Record it as an unresolved design question.

The existing Sunfall ability is considered too similar to the other area-based attacks. Awakened Sword Draw is intended to provide a more distinctive ultimate.

### B. Feast Master — Grand Chef

**Proposed ability:** Royal Kitchen Rush  
**Ability type:** Ultimate  
**Primary role:** Rapid Striker

Feast Master enters a cooking frenzy and rapidly moves between nearby enemies.

Effect:

1. He moves quickly towards nearby targets.
2. He delivers consecutive cleaver strikes to each target.
3. When an enemy is defeated, he moves to another available target.
4. The attack continues until the ability ends or its target conditions are exhausted.

The main identity is speed, consecutive attacks and rapid target changes.

It should not become a stationary AoE damage ability.

### C. Dawn Sovereign — Sun Archer

**Proposed ability:** Solar Ricochet  
**Ability type:** Ultimate  
**Primary role:** Rapid Striker

Dawn Sovereign fires a special solar arrow that ricochets between enemies.

Effect:

- The first arrow hits an enemy.
- Successful ricochets transfer the attack to additional enemies.
- Successful ricochets generate smaller solar arrows.
- The smaller arrows create further rapid attacks.
- The ability produces a fast chain of concentrated attacks across multiple targets.

The main identity remains rapid, chained attacks rather than one large area explosion.

---

## 4.3 Area Crushers

### A. Blue Flame Sword Master — Flame Sword Master

**Proposed ability:** Blue Flame Chain Reaction  
**Ability type:** Ultimate  
**Primary role:** Area Crusher

Enemies hit by Blue Flame Sword Master's attacks receive a blue flame mark.

When a marked enemy dies:

- Its blue flames spread to nearby enemies.
- Nearby enemies receive the mark.
- Further deaths can trigger additional spreads.
- The effect creates a chain reaction through groups of raiders.

The design should reward dense enemy formations.

### B. Citadel Engine — Iron Colossus

**Proposed ability:** Piston Cascade  
**Ability type:** Ultimate  
**Primary role:** Area Crusher

Citadel Engine creates a large shockwave along the road.

Effect:

1. The initial shockwave travels through the enemy formation.
2. Each enemy hit produces a smaller shockwave.
3. Smaller shockwaves hit nearby enemies.
4. The effect cascades through groups of raiders.

The ability should be visually readable as a chain of connected shockwaves.

### C. Dwarf Star Dragon — Sun Dragon

**Correct Limit Break name:** Dwarf Star Dragon.

Do not use the old name "Solar Flare Dragon" in future documentation. The game's current Limit Break name is Dwarf Star Dragon.

**Proposed ability:** Solar Corona  
**Ability type:** Ultimate  
**Primary role:** Area Crusher

Dwarf Star Dragon creates a moving ring of solar fire that travels along the road.

Effect:

- The ring damages enemies as it moves.
- It leaves behind a temporary trail of fire.
- Enemies entering the trail receive burning damage.
- The effect is designed to damage groups of enemies along the road.

This is a sustained moving area attack, not a boss-specific execution ability.

---

## 4.4 Growers

### A. Ink Kraken — Ink Titan

**Proposed ability:** Abyssal Evolution  
**Ability type:** Ultimate  
**Primary role:** Grower

Ink Kraken evolves during the battle through additional tentacles.

#### Initial activation

When Abyssal Evolution activates:

- A large ink pool spreads around Ink Kraken.
- Two additional tentacles emerge immediately.
- Each tentacle attacks independently.
- The ink pool and additional tentacles remain for the rest of the current battle.

Tentacles are extensions of Ink Kraken. They are not separate board units and do not occupy defender tiles.

#### Tentacle progression

Every five qualifying enemies defeated inside the ink pool generate one additional tentacle.

Maximum: eight tentacles in total, including the initial two.

| Qualifying enemies absorbed | Total tentacles |
|---:|---:|
| 0 | 2 |
| 5 | 3 |
| 10 | 4 |
| 15 | 5 |
| 20 | 6 |
| 25 | 7 |
| 30 | 8 |

Once Ink Kraken reaches eight tentacles, further groups of five absorbed enemies trigger Abyssal Convergence instead of generating more tentacles.

#### Abyssal Convergence

The first Convergence becomes available after another five qualifying enemies, meaning after 35 total qualifying enemies have been absorbed.

During Convergence:

- All tentacles perform coordinated attacks.
- Different tentacles attack different sections of the surrounding area.
- The attack should create a large combined damage event.
- The tentacles remain after the attack.
- The Convergence meter resets for the next activation.

The maximum remains eight tentacles. Additional kills do not increase that maximum.

#### Existing slow mechanic

**Confirmed decision: retain Ink Kraken's existing 40% slow.**

The introduction of Abyssal Evolution does not justify removing an established mechanic.

Requirements:

- Keep the existing 40% slow unchanged.
- Do not add an additional slow effect to the ink pool.
- Tentacle attacks must not independently stack or increase the slow.
- Do not extend its duration or repeatedly refresh it through the new tentacle system.
- Preserve the existing slow's trigger and behaviour.

The phrase "no excessive slowing" means that the new Limit Break mechanics must not add more slowing. It does not mean removing Ink Kraken's existing 40% slow.

#### Remaining design decisions

The exact ink-pool radius and tentacle damage values still require balancing.

The rules for which enemy types count towards absorption should be confirmed against the existing enemy system. Counting normal raiders is the starting assumption; boss contribution must not be invented without a separate design decision.

### B. Dune Emperor — Sand Wanderer

**Proposed ability:** King's Dominion  
**Ability type:** Tap Skill  
**Primary role:** Grower

Dune Emperor summons a small organised human desert army.

**Important content rule: the soldiers must be real human desert warriors.**

They must not be:

- Undead.
- Skeletons.
- Zombies.
- Magical sand creatures.
- Sand elementals.
- Creatures that emerge from the ground.

The soldiers arrive from outside the battlefield and physically march onto the road.

#### Soldier progression

The ability summons between two and seven soldiers, depending on Dune Emperor's cumulative personal kill count.

| Cumulative personal kills | Soldiers summoned |
|---:|---:|
| 0–99 | 2 |
| 100–199 | 3 |
| 200–299 | 4 |
| 300–399 | 5 |
| 400–499 | 6 |
| 500 or more | 7 |

The initial duration is 12 seconds.

Each soldier:

- Deals normal Physical damage.
- Attacks enemies encountered along the road.
- Marches physically along the road.
- Does not occupy a defender tile.
- Does not block enemy movement.
- Disappears when its temporary duration ends.

Kills made by the summoned soldiers must not increase Dune Emperor's own cumulative personal kill count. This prevents recursive progression.

#### Cumulative kill counter and Crown Trial

**Important existing-game issue:** The current evolution system resets Dune Emperor's counters to zero at the Limit Break transformation. The Crown Trial, which requires 20 boss hits, also sits between the 100-mark progression and Sand King's evolution in the current game.

The redesign must account for this existing progression.

The soldier scaling must use a dedicated cumulative personal kill counter that:

- Tracks eligible kills credited to the Dune Emperor unit lineage.
- Carries over from Sand Wanderer to Sand King and then to Dune Emperor.
- Is not reset when the unit enters the Crown Trial.
- Is not reset when a Limit Break transformation occurs.
- Is separate from the existing evolution and Crown Trial counters.
- Resets only when a new battle begins.

Do not remove, bypass or alter the existing 20-boss-hit Crown Trial requirement as part of this redesign.

The Crown Trial progress and the cumulative personal kill count serve different purposes. A reset of one must not automatically reset the other.

The ability should use the cumulative kill count at activation to determine the number of soldiers summoned.

#### Visual requirements

All summoned soldiers must have **no visible eyes**.

Acceptable designs include:

- Helmets or enclosed visors.
- Face cloths.
- Desert wraps covering the eye area.
- Other appropriate desert-warrior head coverings.

No visible eyes, including glowing or stylised eyes.

The soldiers should visually fit the existing Qal'a Defense character-art direction.

### C. Prism Crystal Dragon

**Proposed ability:** Prismatic Bloom  
**Ability type:** Ultimate  
**Primary role:** Grower / Area Crusher

#### Intended wave target

Prismatic Bloom is specifically intended to perform well in **late-game Siege Swarm waves**.

The exact wave numbers depend on how many waves the selected map contains.

For example:

- On a 50-wave map, the intended Siege Swarm stages are Waves 37–39 and 47–49.
- On a map with a different number of waves, use the corresponding Siege Swarm stages in that map's actual wave configuration.
- Do not hard-code Waves 37–39 and 47–49 as universal targets.
- Do not interpret the requirement as referring to opening Waves 7–9.

The balancing target should be identified from the map's wave data, not from a fixed global wave number.

When evaluating the ability, inspect the relevant map's Siege Swarm configuration, including enemy density, spawn timing and movement patterns.

Prism Crystal Dragon should be a strong choice for these late-game Siege Swarm encounters without becoming a specialist boss-killer.

#### Five independent crystals

When Prismatic Bloom activates, five crystals appear at different positions across the road.

Each crystal has its own independent charge meter.

When an enemy is defeated near a crystal:

- Only the nearest crystal receives charge.
- One enemy death cannot charge multiple crystals.
- Charge must be distributed according to the enemy's position relative to the five crystals.

The initial balancing proposal is 25% charge per qualifying enemy death.

This means:

- One qualifying death: 25%.
- Two: 50%.
- Three: 75%.
- Four: 100%.

The actual amount, crystal placement and qualifying distance should be tested against real Siege Swarm wave configurations.

#### Mirror Cascade

The first fully charged crystal can initiate the Mirror Cascade.

Subsequent crystals then explode sequentially according to their individual charge levels.

The amount of charge determines the strength of each crystal's attack:

- Fully charged crystals deal strong damage.
- Medium-charge crystals deal moderate damage.
- Weakly charged crystals still deal damage, but substantially less.

The system should not require all five crystals to reach maximum charge before producing a useful result.

A weaker distribution should still produce some damage rather than becoming a complete failure.

#### Perfect Spectrum

Perfect Spectrum is the rare high-value outcome.

It activates when at least four out of the five crystals reach 70% charge or higher. Because the initial charge proposal uses 25% increments, this effectively means at least four crystals reach 75% or more.

The fifth crystal may have any charge level.

When Perfect Spectrum activates:

- All five crystals participate.
- A combined chain reaction occurs.
- The resulting attack is stronger than an ordinary Mirror Cascade.

It should remain a special outcome, not something guaranteed on every activation.

#### Remaining design questions

The exact charging radius and the final damage values for weak, medium and fully charged crystals require balancing.

A fallback behaviour must also be specified for an activation where no crystal becomes fully charged and Perfect Spectrum does not occur. The ability should not leave crystals waiting indefinitely without resolving their charge.

This fallback must be designed around the actual ability duration and Siege Swarm enemy distribution.

---

## 4.5 Controller

### Tempest Dragon — Storm Dragon

**Proposed ability:** Eye of the Storm  
**Ability type:** Ultimate  
**Primary role:** Controller

Tempest Dragon creates a large rotating storm zone.

Effect:

- Enemies within the zone are pulled towards its centre.
- The storm keeps enemies grouped together.
- Enemies attempting to escape are pushed back towards the centre.
- When the ability ends, affected enemies are released.

The purpose is to control enemy positioning and create opportunities for allied area attacks.

It should not be redesigned as a pure damage ultimate. Its primary identity is crowd control.

---

# 5. Cross-system requirements

These requirements apply to the redesign where relevant. They are not approval to build a new global system.

## 5.1 Team battle consistency

Any ability that affects the shared battle must remain consistent across all players.

This is particularly important for Orbital Lockdown.

All players must observe the same activation, two-second cinematic pause, 1× speed presentation and return to the previous speed setting.

Avoid local-only simulation changes that could cause different players to observe different enemy positions, attack outcomes, game speeds or wave progress.

## 5.2 Saving and reconnecting

Abilities with persistent or temporary state must preserve their state correctly through saving and reconnecting.

Examples include:

- Active Orbital Lockdown events, including the previous speed setting and remaining cinematic duration.
- Ink Kraken's tentacle count and Convergence progress.
- Dune Emperor's cumulative personal kill counter.
- Active temporary soldiers, where applicable.
- Prism Crystal Dragon's crystal charge and active cascade.

Reconnecting or loading a battle must not duplicate damage, summons, progression or ability activations.

## 5.3 Preserve visual identity

The redesigned abilities should be visually distinct from one another.

Animations and effects should communicate what each ability does without unnecessary visual clutter.

Dune Emperor's soldiers must follow the explicit no-visible-eyes requirement.

Apex Hunter's additional falcons must remain visibly associated with Apex Hunter rather than being confused with the five falcons attacking the boss.

Orbital Lockdown must have a clearly visible two-second cinematic sequence. It should be presented at 1× regardless of the speed setting that was active before activation.

## 5.4 Balance around actual wave data

Do not balance an ability based only on theoretical enemy counts.

Inspect how the relevant enemies actually spawn and travel through each map.

In particular:

- Prism Crystal Dragon must be evaluated against map-specific Siege Swarm waves.
- Dune Emperor's progression must account for the existing Crown Trial.
- Area attacks must be evaluated with actual enemy density.
- Boss Breaker abilities must be tested against the game's actual boss health, resistance and shield systems.

---

# 6. Outstanding decisions before implementation

The following items still require final specification or technical validation:

| Unit / ability | Outstanding item |
|---|---|
| Worldbreaker | Fracture section count, immobilisation duration, bonus damage and cooldown. |
| Apex Hunter | Integrate with the existing pending flock expansion; do not recreate it. |
| Orbital Lockdown | Resolve the technical application of both resistance penetration values within the existing Special damage pipeline. Confirm cooldown and exact speed-state restoration behaviour in team play. |
| Ronin | Decide whether the selected sword persists for the rest of the battle. |
| Ink Kraken | Finalise ink-pool radius, tentacle damage and eligible enemy rules. |
| Dune Emperor | Verify the dedicated cumulative kill counter against the existing evolution and Crown Trial implementation. |
| Prism Crystal Dragon | Finalise crystal placement, charging radius, damage tiers and the fallback for incomplete charges. |
| Team battles | Validate shared two-second pause, 1× presentation, speed restoration, saved state and reconnection behaviour for Orbital Lockdown. |

A listed outstanding decision does not authorise the AI to select arbitrary values or implement a temporary assumption.

---

# 7. Future implementation workflow

When implementation is separately approved, the development process should follow this order:

1. Inspect the current `main` branch and the pending patch.
2. Verify actual unit names, roles, abilities, data structures and existing mechanics.
3. Identify which proposed features already exist in the pending patch.
4. Resolve the outstanding design and technical decisions.
5. Prepare an implementation plan that preserves the current architecture.
6. Obtain explicit approval before modifying code.
7. Implement in controlled stages.
8. Test solo and team behaviour where applicable.
9. Verify saved battle, reconnection and speed-restoration behaviour for Orbital Lockdown.
10. Review gameplay balance against the correct wave configurations.
11. Obtain separate approval before merging or deploying.

No step in this workflow should be started merely because this backlog has been saved.

---

# Final instruction

This document is the reference for the proposed Limit Break redesign.

It records the intended mechanics, corrections to previous handovers, known existing functionality, confirmed design decisions and outstanding questions.

**It is a design document only. No implementation, code modification, branch change, merge or deployment is authorised by it.**