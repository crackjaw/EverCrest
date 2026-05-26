# Unit 2 — Code Generation Summary

Unit 2 (Character System) generation completed. All steps in `aidlc-docs/construction/plans/unit-2-character-code-generation-plan.md` have been executed.

## Created Files

### Domain Types (Step 1)
- `src/data/types/Result.ts` — Result<T> + FailureCode union + ok/fail helpers
- `src/data/types/CharacterState.ts` — full character state interface
- `src/data/types/InventoryState.ts` — EQ-style containers + bagContents (CONTAINER_COUNT = 8)
- `src/data/types/BuffInstance.ts` — for Unit 4 integration

### Schemas (Step 2)
- `src/data/schemas/SkillTiers.schema.ts` — Zod for `skill-tiers.json`

### Game Data (Step 3)
- `public/data/skill-tiers.json` — Warrior/Magician/Druid skill tier multipliers

### Utilities (Step 5)
- `src/utils/IdGenerator.ts` — `crypto.randomUUID()` wrapper

### Inventory Helpers (Step 6)
- `src/systems/inventory/ItemLocation.ts` — discriminated union + constructors
- `src/systems/inventory/InventoryHelpers.ts` — pure functions: itemAt, setAt, isEmpty, findFirstEmpty, totalCapacity, totalOccupied

### Character Sub-components (Step 7)
- `src/systems/character/BuffStore.ts` — buff lifecycle store
- `src/systems/character/EquipmentBonusAggregator.ts` — pure aggregator (equipment + buffs)
- `src/systems/character/Formulas.ts` — xpToNext, effectiveStat, computeMaxHP/MP/AC/ATK, regen rates, debt, encumbrance

### CharacterSystem (Step 8)
- `src/systems/character/CharacterSystem.ts` — full service: init, stats, leveling, allocation, equipment, spells, skills, buffs, tick, flushPendingEvents

### Tests (Steps 12–15)
- `tests/unit/utils/IdGenerator.test.ts`
- `tests/unit/systems/inventory/InventoryHelpers.test.ts`
- `tests/unit/systems/character/BuffStore.test.ts`
- `tests/unit/systems/character/EquipmentBonusAggregator.test.ts`
- `tests/unit/systems/character/Formulas.test.ts`
- `tests/unit/systems/character/CharacterSystem.test.ts`
- `tests/pbt/CharacterFormulas.pbt.test.ts` (500 runs)
- `tests/pbt/InventoryRoundTrip.pbt.test.ts` (100 runs)
- `tests/pbt/StatAllocation.pbt.test.ts` (100 runs)
- `tests/pbt/SkillProgression.pbt.test.ts` (100 runs)

### Performance Benchmark (Step 16)
- `tests/perf/equip.bench.ts` — NFR-U2-PERF-01 tracking

## Modified Files

| File | Change |
|---|---|
| `src/data/types/ItemDefinition.ts` | Added optional `bagSlots?: number` |
| `src/data/types/SaveData.ts` | Replaced placeholder slices with concrete `CharacterState` + `InventoryState` |
| `src/data/types/index.ts` | Added barrel exports for new type files |
| `src/data/schemas/ItemDefinition.schema.ts` | Added optional `bagSlots` validator |
| `src/data/DataManager.ts` | Loads + validates `skill-tiers.json`; new `getSkillTier()` and `getSkillCap()` methods |
| `src/core/GameEvents.ts` | Added `SKILL_UPS` + `SAVE_REQUESTED` events with typed payloads |
| `src/boot/GameManager.ts` | Instantiates `CharacterSystem` in `initialize()`; disposes on shutdown |
| `src/scenes/PreloadScene.ts` | Loads `skill-tiers.json` |
| `vitest.config.ts` | Added `benchmark.include` for perf bench |
| `public/data/items.json` | Added `small_leather_backpack` (8-slot bag) + `large_woven_satchel` (12-slot) |

## File Count

- New: ~16 source files + 10 test files + 1 data file + 1 perf bench + this summary
- Modified: 10 Unit 1 files

## Story / Requirement Coverage

| Requirement | Implementation |
|---|---|
| FR-05a Classes (3) | `initNewCharacter` uses ClassDefinition from `classes.json` |
| FR-05a Stats + diminishing returns | `Formulas.effectiveStat` + `aggregateBonuses` |
| FR-05a Leveling 1-60 + 3 pts/level | `addExperience` + `applyLevelUp` + `allocateStatPoints` |
| FR-05a 21 equipment slots | `EquipmentSlot` enum + validation chain |
| FR-05a 2H weapon rule | `equip()` branch handling Primary/Secondary swap |
| FR-05a Armor/weapon class restrictions | `validateEquip` checks ClassDefinition |
| FR-05a Inventory (configurable bags) | `InventoryState.containers` + `bagContents` + `bagSlots` on items |
| FR-05a Skills with class-tier caps | `practiceSkill` + `DataManager.getSkillCap` from JSON |
| FR-05a Spell memorization (9 slots) | `memorizeSpell` / `unmemorizeSpell` |
| FR-05a Death penalty (XP debt) | `applyDeathPenalty` + debt-payment in `addExperience` |
| Pattern CH-04 BuffStore | `BuffStore` + `addBuff`/`removeBuff` on CharacterSystem |
| Pattern CH-05 SAVE_REQUESTED | Event emitted on allocations + equip; debounce deferred to Unit 6 |
| Pattern CH-06 Batched SKILL_UPS | `pendingSkillUps` + `flushPendingEvents` |
| Pattern CH-07 Bag auto-spill | `unequipBag` with overflow guard |
| NFR-U2-PERF-01 <10ms p99 equip | `equip.bench.ts` Vitest benchmark |
| NFR-U2-TEST PBT 500 for combat-critical | `CharacterFormulas.pbt.test.ts` |

## Verification Steps

```bash
npm install                # install crypto.randomUUID is browser-native; no new deps
npm run lint
npm run test               # all Unit 1 + Unit 2 tests
npm run build              # zero TS errors
npm run dev                # MainMenu still works; new character can be created via console
```

## Outstanding for Build & Test

- Run `npm install` to lock dependencies (already done if Unit 1 was installed)
- Confirm benchmark p99 < 10ms on developer hardware (`vitest bench`)
- WorldSystem integration (Unit 3) will call `characterSystem.tick(1000)` from the world tick
- CombatEngine (Unit 4) will call `characterSystem.addBuff/removeBuff` and `flushPendingEvents` after each combat tick
- PersistenceSystem (Unit 6) will subscribe to `SAVE_REQUESTED` and apply the 2s debounce
