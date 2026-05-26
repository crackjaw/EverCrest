# Unit 3 — NFR Requirements

## Inherited from Units 1 + 2

All earlier NFRs apply: TypeScript strict, 60% coverage, fast-check PBT, OGG audio, ESLint, no telemetry, CSP via meta tag, Itch.io hosting, public source maps, debounced auto-save.

---

## Performance Requirements

### NFR-U3-PERF-01: World Tick Budget (Q2 = B)
A single `WorldSystem.tick()` invocation MUST complete in **< 5ms p99** on the target hardware. The tick performs: due-timer scan, corpse-expiry sweep, aggro check, character regen forward — all O(active mobs + active timers + active corpses), bounded by zone capacity.

**Measured via**: `tests/perf/world-tick.bench.ts` (Vitest `bench()`), non-blocking in CI.

### NFR-U3-PERF-02: Tick Scheduling (Q1 = A)
The tick is driven by `setInterval(callback, 1000)` owned by `WorldSystem`. The interval handle is captured in the service and cleared in `dispose()`.

**Trade-off accepted**: when the browser tab is backgrounded, browsers typically throttle `setInterval` (often to 1Hz or lower). This is acceptable for an idle game — the player isn't watching. If a tab-foreground burst causes time-skipped ticks (>10s gap), the next tick processes all due timers in a single pass.

**Why not Phaser scene timer**: scene timers pause when the Phaser game pauses. For an idle game, we want progression to continue while the tab is backgrounded (even if throttled).

### NFR-U3-PERF-03: Memory (Q5 = A)
No explicit ceiling. Worst-case ~40 MobInstance + ~10 corpses ≈ 5 KB; well under any browser memory budget.

---

## Architecture Refinements

### NFR-U3-ARCH-01: Pluggable RNG (Q3 = A)
`WorldSystem` accepts an optional `random: () => number` constructor parameter that defaults to `Math.random`. Tests inject deterministic generators (e.g., fixed seed via Mulberry32) for stable assertions.

```typescript
class WorldSystem {
  constructor(
    eventBus: EventBus,
    state: GameState,
    data: DataManager,
    characterSystem: CharacterSystem,
    random: () => number = Math.random,
  ) { ... }
}
```

Tests can pre-stage a sequence:
```typescript
const sequence = [0.1, 0.5, 0.9];
let i = 0;
const random = () => sequence[i++ % sequence.length];
```

### NFR-U3-ARCH-02: Per-Zone Aggro Tuning (Q7 = A)
`ZoneDefinition` gains two optional fields:

```typescript
interface ZoneDefinition {
  // ...existing fields...
  aggroIntervalMs?: number;     // defaults to 2000
  aggroChancePerTick?: number;  // defaults to 0.15
}
```

The Zod schema is updated to allow these fields. The WorldSystem reads them via `zoneDef.aggroIntervalMs ?? AGGRO_TICK_INTERVAL_MS` and `zoneDef.aggroChancePerTick ?? AGGRO_CHANCE_PER_TICK`.

v1.0 ships all zones using defaults. Future content can crank the dungeons (e.g., Blackburrow `aggroChancePerTick: 0.30`).

---

## Testing Requirements

### NFR-U3-TEST-01: PBT Density (Q6 = A)
The loot probability PBT uses **10,000 iterations** to verify ±5% accuracy. Implemented as a single `fc.assert` with `{ numRuns: 10000 }`.

Other PBTs (round-trip, monotonic invariants) use the standard 100 / 500 from Unit 2 NFR-U2-TEST-01.

### NFR-U3-TEST-02: Required Properties (PBT-01)
| Component | Property | numRuns |
|---|---|---|
| `rollLoot()` | guaranteedDrops always present | 100 |
| `rollLoot()` | randomDrops occurrence rate within ±5% of `chance` | 10,000 |
| `rollLoot()` | gold always in `[min, max]` inclusive | 100 |
| `spawnMob()` | mob count per type never exceeds `maxConcurrent` over arbitrary spawn sequences | 100 |
| `serializeWorld()` → `applyLoaded()` | zone repopulates per definition | 100 |
| `enterZone()` | after entry, all mob types match maxConcurrent | 100 |

### NFR-U3-TEST-03: Coverage
60% line coverage still enforced. WorldSystem and helpers are in scope.

---

## Observability

### NFR-U3-OBS-01: Logging Verbosity (Q4 = A)
- Spawn / despawn / respawn-timer-fire / aggro-decline → `Logger.debug()` (stripped in production)
- Aggro engagement (mob actually engages) → `Logger.info()` with mobDefId + reason
- Mob death + loot delivery → `Logger.info()` (rare/epic loot only) + `Logger.debug()` for common
- Travel attempts (success + failure) → `Logger.info()` with from/to zone IDs and result
- Corpse expiration → `Logger.debug()`

---

## Persistence (Q8 = A)

### NFR-U3-PERS-01: No Per-Kill Save Trigger
Mob kills do NOT emit `SAVE_REQUESTED`. The save policy from earlier units provides sufficient coverage:
- Every 30s (Unit 1 auto-save interval)
- On `LEVEL_UP` (Unit 1 / character)
- On `ZONE_CHANGED` (Unit 1)
- On `ITEM_LOOTED` if the item is rare/epic/legendary (Unit 1 NFR-U2-PERS-01)
- On equip + stat allocation (Unit 2 NFR-U2-PERS-01)

Worst-case data loss window is 30s of kills — acceptable for an idle game.

---

## Security Compliance Summary (Unit 3 Additions)

| Rule | Status |
|---|---|
| SECURITY-05 (Input Validation) | COMPLIANT — zone IDs validated via DataManager lookup; instance IDs are server-generated UUIDs |
| SECURITY-13 (Data Integrity) | COMPLIANT — MobInstance + CorpseInstance IDs are RFC 4122 v4 UUIDs |
| SECURITY-15 (Exception Handling) | COMPLIANT — `Result` type for travel + loot ops; tick is wrapped in try/catch to prevent cascade failures |

---

## PBT Compliance Summary (Unit 3)

| Rule | Status |
|---|---|
| PBT-01 Identification | COMPLIANT — properties documented in NFR-U3-TEST-02 |
| PBT-02 Round-trip | COMPLIANT — serializeWorld → applyLoaded preserves zone state |
| PBT-03 Invariants | COMPLIANT — maxConcurrent cap, gold range, loot probabilities |
| PBT-07 Generator quality | COMPLIANT — typed generators for loot-table seeds and zone IDs |
| PBT-08 Reproducibility | COMPLIANT — pluggable RNG (NFR-U3-ARCH-01) makes failures deterministically reproducible |
| PBT-09 Framework | COMPLIANT — fast-check 3 (Unit 1) |
| PBT-10 Complementary | COMPLIANT — example-based unit tests alongside PBT for every WorldSystem method |
