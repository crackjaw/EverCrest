# Unit 4 (Combat System) — Code Generation Plan

## Plan Overview

This is the **single source of truth** for Unit 4 code generation. Steps execute sequentially; checkboxes marked `[x]` immediately as files are created.

**Workspace root**: `/Users/andrewwinder/Documents/projects/EverCrest/`
**Infrastructure Design**: SKIPPED (Unit 4 inherits Unit 1 infrastructure)

---

## Unit Context

### Stories / Requirements Covered
- FR-04 Core gameplay loop (active → semi-passive → idle)
- FR-05a Combat (per-weapon timing, hit/damage formulas, melee + spells)
- FR-05a Spell casting (mana cost, cast time, cooldown)
- FR-05a XP from kills + death penalty integration
- FR-05c-architecture Automation Points (purchasable abilities)

### Dependencies
- **Depends on**: Unit 1 (DataManager, EventBus, GameState, ServiceBase, IdGenerator, Logger, GameErrorOverlay), Unit 2 (CharacterSystem + BuffStore + Formulas), Unit 3 (WorldSystem + MobInstance)
- **Depended on by**: Unit 5 (UI subscribes to combat events), Unit 7 (Prestige reads combat history for ascension trigger)

### Acceptance Criteria
- Player can engage an aggressive mob and trade hits via the 250ms combat tick
- Casting a spell consumes mana, blocks melee swings during cast, and applies damage on completion
- Killing a mob awards XP via `calculateXPReward(mobLevel, playerLevel, baseXP)`
- AutomationSystem purchases enforce AP cost + level + prerequisites
- Toggling Camp Script (with all 4 abilities owned) runs the combat loop autonomously
- Player death emits `SHOW_DEATH_MODAL`; pause/resume API works
- `npm run build` and `npm run test` pass

---

## Generation Steps

### Step 1: Domain Types
- [x] Create `src/data/types/CombatState.ts` (CombatState + ActiveCast)
- [x] Create `src/data/types/AutomationState.ts` (AutomationState + AutomationAbilityId enum + AutomationAbilityDefinition)
- [x] Create `src/data/types/DamageEvent.ts`
- [x] Update `src/data/types/SaveData.ts` (`SerializedCombatState` + `SerializedAutomationState`)
- [x] Update `src/data/types/index.ts` (barrel re-exports)

### Step 2: Game Data + Schema
- [x] Create `public/data/automation-abilities.json` (6 abilities per COMBAT-11)
- [x] Create `src/data/schemas/AutomationAbilities.schema.ts`

### Step 3: DataManager + PreloadScene Updates
- [x] Update `src/data/DataManager.ts` (load + validate `automation-abilities.json`; `getAutomationAbilities()`)
- [x] Update `src/scenes/PreloadScene.ts` (load `automation-abilities.json`)

### Step 4: GameEvents Additions
- [x] Update `src/core/GameEvents.ts` (8 new events: SPELL_CAST_STARTED, SPELL_CAST_COMPLETED, COMBAT_STARTED, COMBAT_ENDED, DAMAGE_DEALT, AUTOMATION_ABILITY_PURCHASED, CAMP_SCRIPT_TOGGLED, SHOW_DEATH_MODAL)

### Step 5: Combat Formulas (Pure Functions)
- [x] Create `src/systems/combat/Formulas.ts` (7 pure functions per COMBAT-01 to COMBAT-06 + COMBAT-10)

### Step 6: WorldSystem Refactor (use Formulas.calculateXPReward)
- [x] Update `src/systems/world/WorldSystem.ts` (`handleMobDeath` imports + uses `calculateXPReward`)

### Step 7: CombatTelemetry
- [x] Create `src/systems/combat/CombatTelemetry.ts` (FIFO 100-entry ring)

### Step 8: AutomationSystem
- [x] Create `src/systems/combat/AutomationSystem.ts`

### Step 9: CombatEngine
- [x] Create `src/systems/combat/CombatEngine.ts` (full implementation)

### Step 10: CombatScene
- [x] Create `src/scenes/CombatScene.ts` (on-demand visual effects + action bar stub)

### Step 11: GameManager Wiring
- [x] Update `src/boot/GameManager.ts` (instantiate CombatEngine + AutomationSystem; bidirectional setters; world setter)

### Step 12: Temporary Death Modal Subscriber
- [x] Update `src/boot/main.ts` (subscribe to SHOW_DEATH_MODAL → GameErrorOverlay fallback with 10s safety timer)

### Step 13: Register CombatScene
- [x] Update `src/boot/main.ts` (add CombatScene to Phaser config — not auto-launched)

### Step 14: Unit Tests — Formulas + Telemetry
- [x] Create `tests/unit/systems/combat/Formulas.test.ts`
- [x] Create `tests/unit/systems/combat/CombatTelemetry.test.ts`

### Step 15: Unit Tests — AutomationSystem
- [x] Create `tests/unit/systems/combat/AutomationSystem.test.ts`

### Step 16: Unit Tests — CombatEngine
- [x] Create `tests/unit/systems/combat/CombatEngine.lifecycle.test.ts`
- [x] Create `tests/unit/systems/combat/CombatEngine.swing.test.ts`
- [x] Create `tests/unit/systems/combat/CombatEngine.spell.test.ts`

### Step 17: PBT Tests
- [x] Create `tests/pbt/CombatFormulas.pbt.test.ts` (500 runs each property)
- [x] Create `tests/pbt/BuffRefresh.pbt.test.ts` (100 runs)
- [x] Create `tests/pbt/AutomationGuards.pbt.test.ts` (100 runs)

### Step 18: Performance Benchmark
- [x] Create `tests/perf/combat-tick.bench.ts` (<5ms p99 target)

### Step 19: Documentation
- [x] Create `aidlc-docs/construction/unit-4-combat/code/code-summary.md`

---

## Step Count and Scope

| Phase | Steps | Files |
|---|---|---|
| Types | 1 | 4 new + 2 modified |
| Data + schema | 2-3 | 2 new + 2 modified |
| Events | 4 | 1 modified |
| Formulas | 5 | 1 new |
| WorldSystem refactor | 6 | 1 modified |
| Telemetry | 7 | 1 new |
| Services | 8-9 | 2 new |
| Scene | 10 | 1 new |
| Wiring | 11-13 | 2 modified |
| Tests (unit) | 14-16 | 6 new |
| Tests (PBT) | 17 | 3 new |
| Perf | 18 | 1 new |
| Docs | 19 | 1 new |
| **Total** | **19 steps** | **~28 files** |

---

## Story Traceability

| Requirement / Pattern | Step(s) |
|---|---|
| FR-04 Active combat loop | 9 (CombatEngine.tick) |
| FR-04 Automation progression | 8, 9 (AutomationSystem.runAutomationTick) |
| FR-05a Hit/damage formulas | 5 (Formulas) |
| FR-05a XP reward scaling | 5, 6 (Formulas + WorldSystem refactor) |
| FR-05a Spell casting + cooldown | 9 (castSpell, completeSpellCast) |
| FR-05a Death penalty + recovery | 9, 12 (CombatEngine death event + main.ts subscriber) |
| FR-05c AA-equivalent (AP system) | 8 (AutomationSystem) |
| Pattern CO-01 Tick order | 9 (CombatEngine.combatTick) |
| Pattern CO-02/03 Pause | 9 (pause/resume API) |
| Pattern CO-04 DAMAGE_DEALT event | 4, 9 |
| Pattern CO-05/06 Visual effects | 10 (CombatScene) |
| Pattern CO-07 Bidirectional coupling | 8, 9, 11 (GameManager setters) |
| Pattern CO-08 Death modal | 4, 12 (event + temporary subscriber) |
| Pattern CO-09 Telemetry | 7, 9 (Telemetry + CombatEngine integration) |
| Pattern CO-10 XP utility | 5, 6 (Formulas.calculateXPReward + WorldSystem import) |
| Pattern CO-11 On-demand CombatScene | 10, 13 |
| NFR-U4-PERF-01 <5ms p99 | 18 |
| NFR-U4-TEST-01 500-run PBT | 17 |
