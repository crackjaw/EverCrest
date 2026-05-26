# Unit 3 (World System) — Code Generation Plan

## Plan Overview

This is the **single source of truth** for Unit 3 code generation. Steps execute sequentially; checkboxes marked `[x]` immediately as files are created.

**Workspace root**: `/Users/andrewwinder/Documents/projects/EverCrest/`
**Infrastructure Design**: SKIPPED (Unit 3 inherits Unit 1's hosting/CI)

---

## Unit Context

### Stories / Requirements Covered
- FR-05a Zones (5 zones, level-gated travel)
- FR-05a Mob system (stats, loot tables, respawn timers)
- FR-05a XP from kills (via integration with Unit 2 CharacterSystem)
- FR-04 Core gameplay loop (engagement / kill / loot / respawn rhythm)

### Dependencies
- **Depends on**: Unit 1 (DataManager, EventBus, GameState, ServiceBase, IdGenerator, Logger), Unit 2 (CharacterSystem)
- **Depended on by**: Unit 4 (CombatEngine subscribes to MOB_ENGAGED_PLAYER, calls updateMobHP), Unit 5 (UI reads getActiveMobs/getCorpses), Unit 6 (Persistence serializes WorldState)

### Acceptance Criteria
- `WorldSystem.enterZone('surefall_glade')` fully populates the zone per `maxConcurrent`
- `WorldSystem.travelTo('blackburrow')` succeeds from Surefall Glade
- `WorldSystem.travelTo('everfrost')` from Blackburrow fails (level 1 < 12) returning `level_too_low`
- Killing a mob (`updateMobHP(id, -hp)`) emits COMBAT_MOB_DIED, awards XP, schedules a respawn timer
- Loot is delivered: gold auto-deposits, items try to auto-loot, overflow goes to corpse
- After 5 minutes, corpses despawn on the next tick
- `npm run build` and `npm run test` pass

---

## Generation Steps

### Step 1: Update Result FailureCode Union
- [x] Update `src/data/types/Result.ts` (add `not_a_corpse` failure code; `in_combat` already exists)

### Step 2: Domain Types for World
- [x] Create `src/data/types/MobInstance.ts` (instance + optional `position`)
- [x] Create `src/data/types/CorpseInstance.ts` (with CorpseItem)
- [x] Create `src/data/types/WorldState.ts` (full state + SerializedWorldState)
- [x] Create `src/data/types/LootDrop.ts` (value object)
- [x] Update `src/data/types/SaveData.ts` (`SerializedGameState.world: SerializedWorldState`)
- [x] Update `src/data/types/index.ts` (barrel exports)

### Step 3: ZoneDefinition Refinement
- [x] Update `src/data/types/ZoneDefinition.ts` (add optional `aggroIntervalMs`, `aggroChancePerTick`)
- [x] Update `src/data/schemas/ZoneDefinition.schema.ts` (schema for above)

### Step 4: GameEvents Additions
- [x] Update `src/core/GameEvents.ts` (add MOB_ENGAGED_PLAYER, CORPSE_CREATED, CORPSE_EXPIRED, TRAVEL_BLOCKED to enum + map)

### Step 5: Test Helper for Deterministic RNG
- [x] Create `tests/helpers/rng.ts` (sequenceRng + mulberry32)

### Step 6: WorldSystem Implementation
- [x] Create `src/systems/world/WorldSystem.ts` (full implementation per logical-components.md)

### Step 7: GameManager Integration
- [x] Update `src/boot/GameManager.ts` (instantiate WorldSystem; expose for Unit 4 setter wiring)

### Step 8: GameScene Integration (Tick Lifecycle)
- [x] Update `src/scenes/PreloadScene.ts` — no change required (data already loaded)
- [x] Since GameScene doesn't yet exist as a standalone scene (the actual game world rendering is Unit 4/5 territory), the tick start/stop will be added as part of those units. For Unit 3, we wire the tick via a new helper method on GameManager so Unit 3 is testable on its own. See Step 9.

### Step 9: GameManager Tick Lifecycle Helpers
- [x] Add `startWorld()` / `stopWorld()` methods to GameManager so GameScene (when it exists in Unit 4/5) can drive the tick lifecycle cleanly

### Step 10: Unit Tests
- [x] Create `tests/unit/systems/world/WorldSystem.lifecycle.test.ts` (initial population, hard despawn, respawn timers)
- [x] Create `tests/unit/systems/world/WorldSystem.travel.test.ts` (validation, level-gated zones)
- [x] Create `tests/unit/systems/world/WorldSystem.loot.test.ts` (auto-loot, overflow-to-corpse, gold)
- [x] Create `tests/unit/systems/world/WorldSystem.aggro.test.ts` (highest-level wins, skip-in-combat, assists)
- [x] Create `tests/unit/systems/world/WorldSystem.corpse.test.ts` (expiry, lootCorpse, auto-cleanup)

### Step 11: PBT Tests
- [x] Create `tests/pbt/LootProbability.pbt.test.ts` (10,000 runs verifying ±5% on randomDrops)
- [x] Create `tests/pbt/MobConcurrency.pbt.test.ts` (mob count never exceeds maxConcurrent over arbitrary sequences)
- [x] Create `tests/pbt/WorldPersistence.pbt.test.ts` (serializeWorld → applyLoaded → zone fully populated)

### Step 12: Performance Benchmark
- [x] Create `tests/perf/world-tick.bench.ts` (<5ms p99 target)

### Step 13: Documentation
- [x] Create `aidlc-docs/construction/unit-3-world/code/code-summary.md`

---

## Step Count and Scope

| Phase | Steps | Files |
|---|---|---|
| Types + schemas | 1-3 | 5 new + 4 modified |
| Events | 4 | 1 modified |
| Test helpers | 5 | 1 new |
| WorldSystem | 6 | 1 new |
| Wiring | 7-9 | 1 modified |
| Tests | 10-11 | 5 new unit + 3 new PBT |
| Perf | 12 | 1 new |
| Docs | 13 | 1 new |
| **Total** | **13 steps** | **~22 files** |

---

## Story Traceability

| Requirement | Steps |
|---|---|
| FR-05a Zone navigation + unlock conditions | Steps 6 (validateTravel, enterZone) |
| FR-05a Mob spawning per maxConcurrent | Step 6 (spawnMob, enterZone) |
| FR-05a Respawn timers | Step 6 (per-mob despawnMob → schedule timer) |
| FR-05a Loot tables (tiered) | Step 6 (rollLoot per WORLD-04) |
| FR-04 Engagement loop (aggro) | Step 6 (runAggroChecks) |
| FR-05a XP from kills | Step 6 (handleMobDeath calls character.addExperience) |
| FR-05b Faction (stubbed in data) | N/A — faction is in mob data; not used by Unit 3 |
| Pattern WO-01 Per-op tick resilience | Step 6 |
| Pattern WO-02 Highest-level aggro | Step 6 |
| Pattern WO-03 Travel-as-flee | Step 6 (travelTo doesn't check combat) |
| Pattern WO-04 Defensive copies | Step 6 |
| Pattern WO-05 Tick lifecycle | Step 9 (GameManager wraps it) |
| Pattern WO-06 Best-effort loot | Step 6 |
| Pattern WO-07 Mob position | Step 2 (type) + Step 6 (spawner) |
| Pattern WO-08 Double-engage prevention | Step 6 (Layers 1 + 2; Layer 3 in Unit 4) |
| NFR-U3-PERF-01 <5ms p99 tick | Step 12 |
| NFR-U3-TEST PBT 10k for loot | Step 11 |
