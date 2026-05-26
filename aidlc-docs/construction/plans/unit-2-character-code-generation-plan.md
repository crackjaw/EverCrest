# Unit 2 (Character System) — Code Generation Plan

## Plan Overview

This is the **single source of truth** for Unit 2 code generation. Steps execute sequentially; each step's checkboxes are marked `[x]` immediately as files are created.

**Workspace root**: `/Users/andrewwinder/Documents/projects/EverCrest/`
**Code location rule**: All code under workspace root (NEVER under `aidlc-docs/`)
**Infrastructure Design**: SKIPPED (Unit 2 inherits Unit 1's hosting/CI/CD infrastructure)

---

## Unit Context

### Stories / Requirements Covered
- FR-05a Core Systems (Classes, Levels, Combat, Skills, Inventory, XP) — Character-side
- FR-05a Spell memorization (9 slots EQ-style)
- NFR-05 Testability (PBT density 500 for combat-critical)

### Dependencies
- **Depends on**: Unit 1 (GameState, EventBus, DataManager, ServiceBase, Logger, IdGenerator pattern)
- **Depended on by**: Unit 4 (combat reads stats + applies buffs), Unit 5 (UI panels read state), Unit 6 (persistence serializes state), Unit 7 (prestige reads level)

### Acceptance Criteria
- `npm run build` passes with zero TypeScript errors
- `npm run test` passes (unit + PBT)
- New character can be created via `CharacterSystem.initNewCharacter('warrior', 'Aenor')`
- `addExperience()` correctly triggers level-ups
- `equip()` enforces class/level/armor/weapon restrictions and 2H rule
- Bag auto-spill works
- 60% line coverage threshold maintained

---

## Generation Steps

### Step 1: Domain Types — Character & Inventory
- [x] Create `src/data/types/CharacterState.ts` (full interface with all fields incl. `memorizedCooldowns`, `lastDeath`)
- [x] Create `src/data/types/InventoryState.ts` (containers + bagContents structure)
- [x] Create `src/data/types/BuffInstance.ts` (matches NFR design pattern CH-04)
- [x] Create `src/data/types/Result.ts` (Result<T> type + FailureCode union)
- [x] Update `src/data/types/ItemDefinition.ts` (add optional `bagSlots`)
- [x] Update `src/data/types/SaveData.ts` (replace placeholder slices with concrete CharacterState + InventoryState)
- [x] Update `src/data/types/index.ts` (barrel re-exports)

### Step 2: Schemas
- [x] Update `src/data/schemas/ItemDefinition.schema.ts` (add `bagSlots` optional)
- [x] Create `src/data/schemas/SkillTiers.schema.ts` (Zod for `skill-tiers.json`)

### Step 3: Game Data Files
- [x] Create `public/data/skill-tiers.json` (Warrior/Magician/Druid skill tiers)
- [x] Update `public/data/items.json` (add a starter 8-slot bag item: "small leather backpack")

### Step 4: GameEvents Additions
- [x] Update `src/core/GameEvents.ts` (add SKILL_UPS + SAVE_REQUESTED to enum and GameEventMap)

### Step 5: Utilities
- [x] Create `src/utils/IdGenerator.ts` (crypto.randomUUID wrapper)

### Step 6: Inventory Helpers
- [x] Create `src/systems/inventory/ItemLocation.ts` (discriminated union type)
- [x] Create `src/systems/inventory/InventoryHelpers.ts` (pure functions over InventoryState)

### Step 7: Character Sub-components
- [x] Create `src/systems/character/BuffStore.ts`
- [x] Create `src/systems/character/EquipmentBonusAggregator.ts` (pure stat aggregation)
- [x] Create `src/systems/character/Formulas.ts` (XP curve, effectiveStat, computeMaxHP/MP/AC/ATK, regen, debt — pure functions)

### Step 8: CharacterSystem (Main Service)
- [x] Create `src/systems/character/CharacterSystem.ts` (full implementation per logical-components.md outline)

### Step 9: DataManager Skill Tiers Integration
- [x] Update `src/data/DataManager.ts` (load skill-tiers.json, add getSkillTier/getSkillCap methods)

### Step 10: Wire into GameManager
- [x] Update `src/boot/GameManager.ts` (instantiate CharacterSystem in `initialize()`)

### Step 11: Update PreloadScene for skill-tiers.json
- [x] Update `src/scenes/PreloadScene.ts` (add `this.load.json('skill-tiers', './data/skill-tiers.json')`)

### Step 12: Unit Tests — Utilities and Helpers
- [x] Create `tests/unit/utils/IdGenerator.test.ts`
- [x] Create `tests/unit/systems/inventory/InventoryHelpers.test.ts`

### Step 13: Unit Tests — Character Sub-components
- [x] Create `tests/unit/systems/character/BuffStore.test.ts`
- [x] Create `tests/unit/systems/character/EquipmentBonusAggregator.test.ts`
- [x] Create `tests/unit/systems/character/Formulas.test.ts`

### Step 14: Unit Tests — CharacterSystem (Main)
- [x] Create `tests/unit/systems/character/CharacterSystem.test.ts` (initNewCharacter, addExperience+level-up, equip success+failures, allocateStatPoints, memorizeSpell, applyDeathPenalty)

### Step 15: PBT Tests
- [x] Create `tests/pbt/CharacterFormulas.pbt.test.ts` (XP curve monotonic, effectiveStat properties, derived stats non-negative — 500 runs each)
- [x] Create `tests/pbt/InventoryRoundTrip.pbt.test.ts` (equip→unequip preserves inventory state — 100 runs)
- [x] Create `tests/pbt/StatAllocation.pbt.test.ts` (unallocatedStatPoints invariant — 100 runs)
- [x] Create `tests/pbt/SkillProgression.pbt.test.ts` (skill never exceeds cap, monotonically non-decreasing — 100 runs)

### Step 16: Performance Benchmark
- [x] Update `vitest.config.ts` (add benchmark config)
- [x] Create `tests/perf/equip.bench.ts` (NFR-U2-PERF-01: <10ms p99 budget tracking)

### Step 17: Documentation
- [x] Create `aidlc-docs/construction/unit-2-character/code/code-summary.md`

---

## Step Count and Estimated Scope

| Phase | Steps | File Count |
|---|---|---|
| Types | Step 1 | 6 (4 new + 2 modified) + 1 barrel update |
| Schemas | Step 2 | 2 (1 modified + 1 new) |
| Data | Step 3 | 2 (1 new + 1 modified) |
| Events | Step 4 | 1 modified |
| Utilities | Step 5 | 1 new |
| Inventory | Step 6 | 2 new |
| Character sub-components | Step 7 | 3 new |
| CharacterSystem | Step 8 | 1 new |
| DataManager | Step 9 | 1 modified |
| Wiring | Steps 10–11 | 2 modified |
| Tests (unit) | Steps 12–14 | 6 new |
| Tests (PBT) | Step 15 | 4 new |
| Perf | Step 16 | 1 new + 1 modified |
| Docs | Step 17 | 1 new |
| **Total** | **17 steps** | **~33 files** (mix of new + modified) |

---

## Story Traceability

| Requirement | Steps |
|---|---|
| FR-05a Classes (3 in v1.0) | Steps 1, 8 — `initNewCharacter` |
| FR-05a Stats (STR/STA/INT/WIS/AGI/DEX/CHA + derived) | Steps 1, 7, 8 |
| FR-05a Leveling 1–60 | Steps 7, 8 (Formulas + CharacterSystem.addExperience) |
| FR-05a Equipment (21 slots, 2H rule) | Steps 1, 6, 8 |
| FR-05a Inventory (configurable containers) | Steps 1, 3, 6, 8 |
| FR-05a Skills with class-tier caps | Steps 2, 3, 7, 9 |
| FR-05a Spells (memorization, 9 slots) | Steps 8 (memorizeSpell, unmemorizeSpell) |
| FR-05a Death penalty (XP debt) | Steps 7, 8 |
| NFR-05 PBT density 500 for combat-critical | Step 15 |
| NFR-U2-PERF-01 Equip <10ms p99 | Step 16 |
| NFR-U2-OBS-01 Debug-level routine logs | Throughout (all CharacterSystem methods) |
| Pattern CH-04 BuffStore | Steps 1, 7, 8 |
| Pattern CH-05 SAVE_REQUESTED debounce | Step 4 (event added; debouncing impl deferred to Unit 6) |
| Pattern CH-06 Batched SKILL_UPS | Steps 4, 8 (CharacterSystem.flushPendingEvents) |
| Pattern CH-07 Bag auto-spill | Step 8 (CharacterSystem.unequipBag) |
| Pattern CH-08 Pending stat allocation | Step 8 (allocateStatPoints bulk API exists; UI in Unit 5) |
