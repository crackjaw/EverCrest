# Unit 2 — NFR Requirements

## Inherited from Unit 1

All Unit 1 NFRs continue to apply (TypeScript strict, 60% coverage, fast-check PBT, ESLint, OGG audio, no telemetry, CSP via meta tag, Itch.io hosting via Butler, source maps public).

The items below are Unit 2-specific additions or refinements.

---

## Performance Requirements

### NFR-U2-PERF-01: Equip Operation Budget (Q8 answer B)
A single `equip()` call MUST complete in **< 10ms p99** on the target hardware (2020-era mid-tier laptop). This includes:
- Validation chain (class, level, slot, armor/weapon type, 2H rule)
- Removal of conflicting items to bags
- Stat recalculation across all derived stats
- Event emission to EventBus
- Auto-save trigger (the actual write is asynchronous; budget is to deliver the event)

**Measured via**: dedicated Vitest benchmark in `tests/perf/equip.bench.ts` (Vitest's `bench()` API); CI logs the result but does not fail the build on a single missed budget (flaky CI runners).

### NFR-U2-PERF-02: Derived Stat Recalc Strategy (Q1 answer A)
Derived stats (`computeMaxHP`, `computeMaxMP`, `computeAC`, `computeATK`) are **always recomputed on read**. No memoization, no dirty flags.

**Rationale**: formulas are O(equipment slots) ≈ O(21) of simple addition; the complexity of a memoization layer would outweigh the benefit at this scale. Profile before introducing a cache.

### NFR-U2-PERF-03: Tick Frequency
- `CharacterSystem.tick()` (regen) is called every 1000ms by `WorldSystem` (Unit 3) — well below any performance concern.

---

## Persistence Requirements

### NFR-U2-PERS-01: Auto-Save Triggers (Q2 answer B)
In addition to Unit 1's triggers (LEVEL_UP, ZONE_CHANGED, ITEM_LOOTED rare+), the following Unit 2 events MUST also trigger immediate auto-save:

| Event | Auto-Save? |
|---|---|
| Level-up (inherited from Unit 1) | Yes |
| Stat point allocation (any allocation) | Yes |
| Equip / unequip (any item, any slot) | Yes |
| Spell memorization change | No (free swap is low-value; recoverable from knownSpells + 30s timer) |
| Death + debt accrual | Yes (handled by COMBAT_PLAYER_DIED event in Unit 4) |

**Impact assessment**: equip churn during combat looting is moderate (maybe 5-10 equips per zone session); localStorage writes < 50ms each = acceptable.

### NFR-U2-PERS-02: ItemInstance Uniqueness (Q3 answer A)
Every `ItemInstance.instanceId` MUST be unique within a save. Generated via `crypto.randomUUID()` (RFC 4122 v4). No dependency added.

**PBT property**: across 1000 generated IDs, all 1000 are distinct.

---

## Architecture Refinements (from Q4 answer B)

### NFR-U2-ARCH-01: Configurable Bag Capacity (Refinement to Functional Design)

The functional design `domain-entities.md` originally specified:
```
bags: (ItemInstance | null)[]  // fixed-size 30 inventory slots
```

This is replaced with EQ-style configurable containers:

```typescript
interface InventoryState {
  equipment: Partial<Record<EquipmentSlot, ItemInstance>>;  // 21 worn slots (unchanged)
  containers: (ItemInstance | null)[];                       // 8 main inventory slots
  bagContents: (ItemInstance | null)[][];                    // length 8; each entry is the sub-slot array for container at that index (only populated if container holds a bag)
  copper: number;
}

// ItemDefinition gains an optional field:
interface ItemDefinition {
  // ...existing fields...
  bagSlots?: number;   // if defined: this item is a bag with N sub-slots; otherwise it's a regular item
}
```

**Slot accounting**:
- Each of the 8 `containers` slots may hold either:
  - A regular item (`bagSlots` undefined): occupies just that slot
  - A bag item (`bagSlots: N`): contributes N additional sub-slots in `bagContents[index]`
- Total inventory capacity = sum over `containers[i]`: 1 if regular item, `bagSlots` if bag, 0 if null
- A bag can only be placed in `containers` (not in `bagContents` — no bags-within-bags in v1.0)

**v1.0 starter bags**: New characters get a single 8-slot bag pre-equipped in `containers[0]`, giving 8 sub-slots + 7 remaining top-level slots = 15 starting slots. Larger bags drop as loot.

**Migration impact**: this is a Unit 2 refinement; no Unit 1 code changes needed. Unit 6 SaveMigrator may need a `v1 → v2` migration if any v1 save format leaks before launch — flagged for Unit 6.

### NFR-U2-ARCH-02: Class Extensibility (Q5 answer A)
Adding a new playable class (e.g., Cleric) MUST require only:
1. Adding a new entry to `public/data/classes.json` with valid schema
2. Adding the class to the `CharacterClassId` union type in `Enums.ts`
3. Adding the class to the SKILL_CAP_TIERS table in `business-rules.md` (per Q5 answer A interpretation: this is data-driven, but lives in TS for type-safety; treat the table itself as part of the class JSON schema)

To make this fully pure-JSON, **the SKILL_CAP_TIERS table is moved into a new JSON file** `public/data/skill-tiers.json` and loaded via DataManager. This is an additional artifact in Code Generation.

```json
// public/data/skill-tiers.json
{
  "warrior": { "1h_blunt": 5, "1h_slashing": 5, ... },
  "magician": { "1h_blunt": 2, "meditation": 5, ... },
  "druid": { "1h_blunt": 4, "meditation": 5, ... }
}
```

A new Zod schema `SkillTiersSchema` will validate this file.

---

## Testing Requirements

### NFR-U2-TEST-01: PBT Density (Q6 answer B)
| Category | numRuns |
|---|---|
| Combat-critical formulas (XP curve CHAR-01, derived stats CHAR-03/04, hit chance — future Unit 4) | **500** |
| All other PBTs | **100** (fast-check default) |

Specified at the call site: `fc.assert(prop, { numRuns: 500 })`.

### NFR-U2-TEST-02: Required Properties for Unit 2
Per PBT-01 property identification:

| Component | Properties | numRuns |
|---|---|---|
| `xpToNext` (CHAR-01) | Monotonic; strict increase between consecutive levels | 500 |
| `effectiveStat` (CHAR-02) | Identity below 200; monotonic non-decreasing; matches formula above 200 | 500 |
| `computeMaxHP` / `computeMaxMP` (CHAR-03/04) | Always non-negative; equip-then-unequip restores prior value | 500 |
| `equip`/`unequip` (CHAR-12) | Round-trip: bag → equip → unequip → bag preserves item instance and inventory state | 100 |
| `applyDeathPenalty` (CHAR-09) | Returns non-negative debt; level never decreases | 100 |
| `practiceSkill` (CHAR-11) | Skill value never exceeds `skillCap`; monotonically non-decreasing | 100 |
| `IdGenerator.newId` | Across 1000 calls, all IDs distinct | 100 |
| `allocateStatPoint`/`allocateStatPoints` (CHAR-13) | unallocatedStatPoints invariant ≥ 0 after any sequence | 100 |

### NFR-U2-TEST-03: Coverage Threshold
60% line coverage still enforced (inherited from Unit 1). Unit 2 source under `src/systems/CharacterSystem.ts` and `src/utils/IdGenerator.ts` is in scope for coverage.

---

## Observability Requirements

### NFR-U2-OBS-01: Logging Verbosity (Q7 answer C)
- Equip / unequip / memorize **successes** → `Logger.debug()` only (stripped in production build)
- Equip / unequip / memorize **failures** → `Logger.info()` (with the failure reason from `EquipFailureReason`)
- Level-ups → `Logger.info()` (with old/new level)
- Death events → `Logger.warn()` (with killedByMobId and accrued debt)
- Stat allocation → `Logger.debug()` (frequent UI-driven action)

This keeps the production ring buffer focused on actionable events while preserving full traces in dev.

### NFR-U2-OBS-02: Performance Benchmark Emission
The `equip()` perf benchmark (NFR-U2-PERF-01) logs its p50 / p95 / p99 timings to the Logger ring buffer on first run of each session so production users hitting the debug panel can capture perf data.

---

## Security Compliance Summary (Unit 2 Additions)

| Rule | Unit 2 Impact |
|---|---|
| SECURITY-05 (Input Validation) | Stat allocations validated against `unallocatedStatPoints` and `STAT_HARDCAP`. Equip validates against schema-derived ItemDefinition. |
| SECURITY-13 (Data Integrity) | ItemInstance IDs are RFC 4122 v4 UUIDs — collision-resistant; combined with the SHA-256 save checksum from Unit 1, save tampering is detectable. |
| SECURITY-15 (Exception Handling) | All public CharacterSystem methods return typed result objects (`{ ok: true } | { ok: false, reason: ... }`) instead of throwing — fail-closed-by-default. |

---

## PBT Compliance Summary (Unit 2)

| Rule | Status |
|---|---|
| PBT-01 (Property identification) | COMPLIANT — properties listed in NFR-U2-TEST-02 |
| PBT-02 (Round-trip) | COMPLIANT — equip→unequip and stat-allocation chains tested |
| PBT-03 (Invariant) | COMPLIANT — XP curve monotonic, derived stats non-negative, skill cap respected |
| PBT-04 (Idempotency) | COMPLIANT — equip of currently-equipped item is no-op |
| PBT-07 (Generator quality) | COMPLIANT — domain-typed generators for CharacterState, ItemInstance |
| PBT-08 (Reproducibility) | COMPLIANT — fast-check seed logged on failure |
| PBT-09 (Framework) | COMPLIANT — fast-check 3 (already pinned in Unit 1) |
| PBT-10 (Complementary) | COMPLIANT — example-based unit tests alongside PBTs for every Unit 2 function |
