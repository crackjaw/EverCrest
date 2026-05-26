# Unit 3 — Code Generation Summary

Unit 3 (World System) generation completed. All steps in `aidlc-docs/construction/plans/unit-3-world-code-generation-plan.md` have been executed.

## Created Files

### Domain Types (Step 2)
- `src/data/types/MobInstance.ts`
- `src/data/types/CorpseInstance.ts` (with CorpseItem)
- `src/data/types/WorldState.ts` (+ RespawnTimer + constants + emptyWorldState helper)
- `src/data/types/LootDrop.ts`

### Test Helpers (Step 5)
- `tests/helpers/rng.ts` (sequenceRng + mulberry32)

### WorldSystem (Step 6)
- `src/systems/world/WorldSystem.ts` — full implementation:
  - Lifecycle: `startTick`, `stopTick`, `dispose`, `setCombatEngine`
  - Zones: `enterZone`, `travelTo`, `cleanupZone`, `validateTravel`
  - Mobs: `spawnMob`, `despawnMob`, `getActiveMobs`, `getMobInstance`, `updateMobHP`
  - Death/loot: `rollLoot`, `handleMobDeath`, `deliverLoot`, `triggerAssists`
  - Corpses: `getCorpses`, `lootCorpse`
  - Tick: `tick`, `runAggroChecks`, `generateSpawnPosition`
  - Persistence: `serializeWorld`, `applyLoaded`

### Unit Tests (Step 10)
- `tests/unit/systems/world/WorldSystem.lifecycle.test.ts`
- `tests/unit/systems/world/WorldSystem.travel.test.ts`
- `tests/unit/systems/world/WorldSystem.loot.test.ts`
- `tests/unit/systems/world/WorldSystem.aggro.test.ts`
- `tests/unit/systems/world/WorldSystem.corpse.test.ts`

### PBT Tests (Step 11)
- `tests/pbt/LootProbability.pbt.test.ts` (10k samples for randomDrops chance, gold range, guaranteed drops)
- `tests/pbt/MobConcurrency.pbt.test.ts` (100 runs)
- `tests/pbt/WorldPersistence.pbt.test.ts` (100 runs)

### Performance Benchmark (Step 12)
- `tests/perf/world-tick.bench.ts` — NFR-U3-PERF-01 tracking

## Modified Files

| File | Change |
|---|---|
| `src/data/types/Result.ts` | Added `not_a_corpse` FailureCode |
| `src/data/types/SaveData.ts` | Replaced placeholder `world` slice with concrete `SerializedWorldState` |
| `src/data/types/ZoneDefinition.ts` | Added optional `aggroIntervalMs` and `aggroChancePerTick` |
| `src/data/types/index.ts` | Added barrel exports for new types |
| `src/data/schemas/ZoneDefinition.schema.ts` | Schema for new optional fields |
| `src/core/GameEvents.ts` | Added MOB_ENGAGED_PLAYER, CORPSE_CREATED, CORPSE_EXPIRED, TRAVEL_BLOCKED to enum + GameEventMap |
| `src/boot/GameManager.ts` | Instantiates WorldSystem in `initialize()`; new `startWorld()` / `stopWorld()` helpers; disposes on shutdown |

## File Count

- **New**: 11 source + 5 unit tests + 3 PBT tests + 1 perf bench + 1 summary
- **Modified**: 7 files

## Story / Requirement Coverage

| Requirement / Pattern | Implementation |
|---|---|
| FR-05a Zones + level-gated travel | `enterZone`, `travelTo`, `validateTravel` |
| FR-05a Mob system + respawn timers | `spawnMob`, `despawnMob`, per-mob timers fire in `tick()` |
| FR-05a XP from kills | `handleMobDeath` → `characterSystem.addExperience(mobDef.xpReward)` |
| FR-05a Loot tables (tiered) | `rollLoot` implements WORLD-04 strict per-entry rolls |
| FR-04 Aggro engagement | `runAggroChecks` with highest-level selection (WO-02) |
| Pattern WO-01 Per-op tick resilience | Per-op try/catch wrappers in `tick()` |
| Pattern WO-02 Highest-level aggro | Sort + pick top in `runAggroChecks` |
| Pattern WO-03 Travel-as-flee | `travelTo` does not check combat state |
| Pattern WO-04 Defensive copies | `getActiveMobs` / `getCorpses` return `[...]` copies |
| Pattern WO-05 Tick lifecycle | `startTick` / `stopTick` driven by `GameManager.startWorld/stopWorld` |
| Pattern WO-06 Best-effort loot | `deliverLoot` overflows to corpse, never throws |
| Pattern WO-07 Mob position | Spawner assigns `position` via `generateSpawnPosition` |
| Pattern WO-08 Double-engage prevention | `isAggroed` flag + skip-if-in-combat in `runAggroChecks` |
| Pattern WO-09 Setter injection | `setCombatEngine` reference for Unit 4 |
| NFR-U3-PERF-01 <5ms p99 | `world-tick.bench.ts` |
| NFR-U3-TEST PBT 10k loot | `LootProbability.pbt.test.ts` |

## Verification Steps

```bash
npm install                     # no new deps; existing lockfile suffices
npm run lint
npm run test                    # all units 1 + 2 + 3 tests
npm run build                   # zero TS errors
npm run test:coverage           # 60% gate still enforced
npm run bench tests/perf/       # confirm world-tick p99 < 5ms
```

## Outstanding for Unit 4 Integration

- Unit 4 (CombatEngine) will:
  - Call `worldSystem.setCombatEngine(this)` to register
  - Subscribe to `MOB_ENGAGED_PLAYER` events (and ignore when already in combat)
  - Subscribe to `ZONE_CHANGED` to end combat sessions
  - Call `worldSystem.updateMobHP(id, -damage)` per swing
  - Call `worldSystem.getMobInstance(id)` to read mob HP for UI

## Notes

- GameScene doesn't yet exist as a fully-rendered scene; the tick lifecycle (`startWorld` / `stopWorld`) is wired via GameManager for now and will be triggered by Unit 4's GameScene additions
- Position field is populated by spawner but unused for v1.0 combat math (UI rendering deferred to Unit 5)
- `setInterval` continues across tab background (NFR-U3-PERF-02); browser may throttle to 1Hz minimum
