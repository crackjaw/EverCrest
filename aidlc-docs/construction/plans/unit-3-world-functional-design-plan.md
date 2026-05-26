# Unit 3 (World System) — Functional Design Plan

## Plan Overview

Unit 3 implements the live world layer on top of Unit 1's zone/mob data and Unit 2's character system: zone transitions, mob spawning, mob HP/death state, and loot rolls. The questions below lock in the runtime mechanics.

Please fill in each `[Answer]:` tag and let me know when done.

---

## Artifacts to Produce

- [x] `domain-entities.md` — WorldState, MobInstance, SpawnTimer types
- [x] `business-logic-model.md` — spawn loop, travel flow, loot generation, despawn cleanup
- [x] `business-rules.md` — spawn rate formulas, loot probability semantics, zone-unlock enforcement

---

## Functional Design Questions

### Question 1 — Spawn Cadence
How often does the world spawner attempt to refill empty mob slots in a zone?

A) Every 1-second world tick: each tick, check each mob type's instance count and spawn if below `maxConcurrent` (gentle ramp; matches EQ "respawn timer" feel)
B) Per-mob respawn timer: when a mob is despawned, schedule a single spawn callback at `now + respawnSeconds * 1000`; no global polling (cleaner; more accurate to EQ)
C) Burst on zone enter: spawn `maxConcurrent` of each mob immediately on zone entry; then per-mob respawn timers
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 2 — Initial Population on Zone Entry
When the player enters a zone, what's the initial mob population?

A) Fully populated: spawn `maxConcurrent` of every mob in the pool immediately
B) Empty: zones start empty; mobs spawn over time as respawn timers fire
C) Weighted random: spawn `weight`-weighted random mobs up to ~50% of total capacity; rest fill in over time
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 3 — Mob Despawn on Zone Exit
What happens to active mob instances when the player leaves a zone?

A) Hard despawn: clear all mob instances; on re-entry, repopulate from scratch per Q2 strategy
B) Suspend: pause mob instances (preserve HP, position, timers); resume on re-entry
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 4 — Loot Roll Algorithm
The tiered loot table format (Q5 from Unit 1 FD) has `guaranteedDrops`, `randomDrops`, and `rareDrops`. How is a kill resolved?

A) Strict per-entry rolls:
   - All `guaranteedDrops` always drop (with their quantity)
   - For each `randomDrops` entry: independent roll against `chance`; if it hits, drop `1..maxQuantity` items
   - For each `rareDrops` entry: independent roll against `chance`; if it hits, drop 1 item
B) Capped drops (max 6 items per kill): same as A but post-roll, if total items > 6, drop the lowest-rarity excess
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 5 — Gold Drop Behavior
How does gold from `LootTable.goldRange` enter the player's inventory?

A) Auto-loot: gold goes directly into `InventoryState.copper` on mob death (no UI step)
B) Manual loot: gold appears on the mob "corpse" UI; player clicks "loot" to claim
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 6 — Item Loot Behavior
What about item drops?

A) Auto-loot if room: items auto-fill empty inventory slots; if full, drop is lost (with a "your inventory is full" log)
B) Auto-loot if room; otherwise stays on corpse for manual retrieval (corpse persists until despawn after ~5 minutes)
C) Always manual: every drop requires the player to click "loot" on the corpse
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 7 — Travel Validation Strictness
When a player tries to travel to a connected zone with an unlock condition (level/item/quest), what's the behavior?

A) Strict — block the travel and surface the condition (e.g., "Requires level 12")
B) Soft warning — warn but allow travel; player can enter higher-level zones at their own risk
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 8 — Mob Assist Mechanics
`MobDefinition.assists[]` lists mob IDs that come to a mob's aid when it's attacked. How is this implemented?

A) Same-zone matching mob IDs auto-engage when one of their kin is attacked (simulates a goblin tribe rushing to defend)
B) Adjacency-based: only mob instances within "proximity range" (always true in v1.0 since there's no positional combat) — effectively same as A for v1.0
C) Disabled in v1.0: ignore the `assists[]` field for the prototype; revisit when combat positioning lands
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 9 — Aggro / Pull Mechanics
`MobDefinition.aggro: boolean` indicates whether a mob attacks on sight. How is this surfaced to combat?

A) Auto-engage timer: when player enters a zone, every `aggro: true` mob has a chance per tick to initiate combat with the player
B) Player-initiated only: player chooses a target from the mob list; aggro flag only affects whether the mob auto-engages adjacent mobs (deferred to combat system)
C) Aggro on zone entry: aggressive mobs initiate combat immediately on zone entry; player gets a brief "running into ambush" log
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 10 — MobInstance Persistence
Should active mob instances (HP, respawn timers) be persisted to save?

A) Yes — full persistence: on save, serialize all mob instances + their HP + respawn timers; restore exactly on load
B) Partial — only zone identity is persisted; mob instances regenerate on load per the spawn rules
C) Other (please describe after [Answer]: tag below)

[Answer]: B
