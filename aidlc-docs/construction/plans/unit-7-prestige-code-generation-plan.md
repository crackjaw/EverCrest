# Unit 7 (Prestige System) — Code Generation Plan

## Plan Overview

This is the **single source of truth** for Unit 7 code generation. Steps execute sequentially.

**Workspace root**: `/Users/andrewwinder/Documents/projects/EverCrest/`
**Infrastructure Design**: SKIPPED (no new infrastructure)
**Patterns**: PRE-P-01 through PRE-P-10 (see `aidlc-docs/construction/unit-7-prestige/nfr-design/pattern-catalog.md`)

---

## Unit Context

### Stories / Requirements Covered
- FR-11 Prestige / Ascension (Plane of Power)
- NFR-U7-* (20 NFRs)
- PRE-01 to PRE-14 business rules
- First real exercise of Unit 6's migration chain (v1 → v2)

### Dependencies
- Unit 1: ServiceBase, EventBus, GameState, Logger, Result, BootScene scene list
- Unit 2: CharacterSystem.resetToInitial (need to add if absent); getEffectiveStat hook for prestige bonus
- Unit 3: WorldSystem.resetToZone
- Unit 4: AutomationSystem.resetForAscension; CombatState.inCombat read
- Unit 5: Panel abstract base, UIManager, Toolbar; CharacterSheetPanel for title display
- Unit 6: SaveData/Schema/Snapshot, SaveMigrator (single-map registry), SAVE_REQUESTED event

### Acceptance Criteria
- Player reaches level 50 → PRESTIGE_THRESHOLD_REACHED event → toolbar reveals 9th button
- Click Prestige toolbar button → PrestigePanel opens with skill tree + Ascend button
- Click Ascend (no confirmation) → state mutations atomic → SAVE_REQUESTED → POP cutscene → GameScene with L1 character
- Purchase skill tree node (in or out of combat) — combat purchases defer cache invalidation until COMBAT_ENDED
- Save version bump 1→2 with v1ToV2 migration injecting emptyPrestigeState
- All build/test/e2e suites pass

---

## Generation Steps

### Step 1: Types & Constants
- [x] Create `src/data/types/PrestigeState.ts` (PrestigeState, PrestigeBonusCategory, PrestigeBonusNode, PrestigeBonusEffects, PrestigeBonusTier, PrestigeTelemetry, AscensionResult, ORDINAL_TITLES, emptyPrestigeState, titleForAscensionCount, fullTitledName)
- [x] Create `src/data/constants/PrestigeConstants.ts` (ASCENSION_LEVEL_THRESHOLD=50, SOFT_CAP_TIER=5, PRESTIGE_BONUS_CATEGORIES, POP_ZONE_ID)
- [x] Update `src/data/types/index.ts` (barrel export PrestigeState types)
- [x] Update `src/data/types/Result.ts` (+4 FailureCodes: already_owned, prerequisite_unmet, insufficient_shards, threshold_not_reached)
- [x] Update `src/data/types/SaveData.ts` (CURRENT_SAVE_VERSION 1→2; SerializedGameState.prestige type becomes PrestigeState)
- [x] Update `src/core/GameState.ts` (prestige field typed as PrestigeState; init via emptyPrestigeState)
- [x] Update `src/core/GameEvents.ts` (add PRESTIGE_THRESHOLD_REACHED, PRESTIGE_BONUS_PURCHASED, PRESTIGE_POP_ENTERED, PRESTIGE_POP_EXITED; extend PRESTIGE_ASCENDED payload)

### Step 2: Zod Schema
- [x] Create `src/data/schemas/PrestigeState.schema.ts` (PrestigeStateSchema with all 5 fields validated)
- [x] Update `src/data/schemas/SaveData.schema.ts` (replace `prestige: z.record(...)` with PrestigeStateSchema)
- [x] Update `tests/snapshots/SaveDataSchema.snapshot.json` (version 2)

### Step 3: Pure Modules
- [x] Create `src/systems/prestige/PrestigeNodes.ts` (PRESTIGE_NODES frozen array, nodeCost, findNodeById; dev-mode DAG assertion)
- [x] Create `src/utils/migrations/v1ToV2.ts` (v1ToV2 MigrationFn — pure)
- [x] Update `src/utils/SaveMigrator.ts` (wire `MIGRATIONS[1] = v1ToV2`)

### Step 4: PrestigeSystem Orchestrator
- [x] Create `src/systems/prestige/PrestigeSystem.ts` (ServiceBase; ascend, purchaseNode, getEffects, getTelemetry, isAscensionAvailable, getNodeDefinitions; effectsDirty flag with COMBAT_ENDED subscriber; cached effects)

### Step 5: GameManager Wiring
- [x] Update `src/boot/GameManager.ts` (instantiate PrestigeSystem with deps; setter-inject characterSystem.setPrestigeSystem; dispose chain)

### Step 6: Cross-System Hooks
- [x] Update `src/systems/character/CharacterSystem.ts` (add setPrestigeSystem setter; getEffectiveStat adds prestigeEffects.flatStatBonus; gainXp multiplies by prestigeEffects.xpMultiplier; on LEVEL_UP, check threshold and emit PRESTIGE_THRESHOLD_REACHED once-per-life; add resetToInitial if absent)
- [x] Update `src/systems/combat/AutomationSystem.ts` (awardAp multiplies by prestigeEffects.apMultiplier; add resetForAscension)
- [x] Update `src/systems/world/WorldSystem.ts` (add resetToZone method that sets activeZoneId and preserves corpses/respawnTimers)

### Step 7: POP Zone Data
- [x] Update `src/data/zones/zones.json` (append plane_of_power entry; ensure ZoneDefinition schema supports isPrestigeZone optional field)
- [x] Update `src/data/types/ZoneDefinition.ts` if needed (+ optional isPrestigeZone?)
- [x] Update `src/data/schemas/ZoneDefinition.schema.ts` if exists (+ optional isPrestigeZone)

### Step 8: PrestigeAscensionScene
- [x] Create `src/scenes/PrestigeAscensionScene.ts` (Phaser scene; 3 phrase tweens; ESC skip; PRESTIGE_POP_ENTERED/EXITED events; auto-transition after 3 s)
- [x] Update `src/boot/main.ts` (register PrestigeAscensionScene in Phaser scene list)

### Step 9: UI — PrestigePanel
- [x] Add `PRESTIGE` to PanelId enum in `src/data/types/UILayoutState.ts`
- [x] Update `TOOLBAR_BUTTONS` (insert prestige button between target and settings)
- [x] Create `src/ui/panels/PrestigePanel.ts` (4×10 grid; Ascend button; shard balance display; ascension count + title; keyboard navigation)
- [x] Update `src/ui/UIManager.ts` (register PrestigePanel in panel factory)
- [x] Update `src/ui/panels/DefaultLayouts.ts` (default position + size + initial visibility=false for PRESTIGE panel)

### Step 10: Toolbar Reveal
- [x] Update `src/ui/Toolbar.ts` (Prestige button hidden by default; subscribe PRESTIGE_THRESHOLD_REACHED; revealPrestigeButton with JS-driven class toggles; proactive check on mount when char level already >= threshold)

### Step 11: Character Sheet Integration
- [x] Update `src/ui/panels/CharacterSheetPanel.ts` (render fullTitledName in header)

### Step 12: CSS
- [x] Create `src/styles/prestige.css` (skill tree grid, node states locked/affordable/owned, reveal animation @keyframes, ascend button danger style, cutscene text styles)
- [x] Update `index.html` (link prestige.css)

### Step 13: Test Fixture
- [x] Create `tests/fixtures/saves/v1_sample.json` (representative v1 save with prestige={})

### Step 14: Unit Tests
- [x] Create `tests/unit/data/types/PrestigeState.test.ts` (emptyPrestigeState shape; titleForAscensionCount; fullTitledName)
- [x] Create `tests/unit/systems/prestige/PrestigeNodes.test.ts` (nodeCost values for all 10 tiers; PRESTIGE_NODES has 40 entries; findNodeById; DAG check)
- [x] Create `tests/unit/systems/prestige/PrestigeSystem.test.ts` (ascend happy path; purchaseNode accept; purchaseNode reject matrix; mid-combat deferral via mocked combat state)
- [x] Create `tests/unit/utils/migrations/v1ToV2.test.ts` (fixture round-trip; injects emptyPrestigeState; idempotent)

### Step 15: PBT Tests
- [x] Create `tests/pbt/PrestigeCostCurve.pbt.test.ts` (monotonic; tier ≤ 5 linear; tier > 5 exponential)
- [x] Create `tests/pbt/PrestigeTitle.pbt.test.ts` (deterministic; non-empty for n ≥ 1; idempotent across calls)
- [x] Create `tests/pbt/PrestigeMigration.pbt.test.ts` (random v1-shape → valid v2 with prestige populated)

### Step 16: E2E
- [x] Create `tests/e2e/prestige-ascension.spec.ts` (pre-seed L50 save → Ascend → cutscene → L1 with prestigeState updated)

### Step 17: Documentation
- [x] Create `aidlc-docs/construction/unit-7-prestige/code/code-summary.md`

---

## Step Count and Scope

| Phase | Steps | Files |
|---|---|---|
| Types & constants | 1 | 2 new + 5 modified |
| Zod schema | 2 | 1 new + 2 modified |
| Pure modules | 3 | 2 new + 1 modified |
| PrestigeSystem | 4 | 1 new |
| GameManager wiring | 5 | 1 modified |
| Cross-system hooks | 6 | 3 modified |
| POP zone | 7 | 1 modified (+ optional 2 if schema exists) |
| Cutscene scene | 8 | 1 new + 1 modified |
| Panel + Toolbar | 9, 10, 11 | 2 new + 4 modified |
| CSS | 12 | 1 new + 1 modified |
| Fixture | 13 | 1 new |
| Unit tests | 14 | 4 new |
| PBT | 15 | 3 new |
| E2E | 16 | 1 new |
| Docs | 17 | 1 new |
| **Total** | **17 steps** | **~33 files (~22 new + ~11 modified)** |

---

## Story / NFR Traceability

| Requirement / Pattern | Steps |
|---|---|
| PRE-01 Threshold | Steps 1 (constant), 6 (CharacterSystem LEVEL_UP), 10 (toolbar reveal) |
| PRE-02 Shard formula | Steps 1, 4 |
| PRE-03 What resets | Steps 4 (orchestration), 6 (subsystem methods) |
| PRE-04 Cost formula | Step 3 |
| PRE-05 Prereq enforcement | Step 4 |
| PRE-06 Effect formulas | Steps 4, 6 |
| PRE-07 Titles | Steps 1, 11 |
| PRE-08 Save storage | Steps 1, 5 |
| PRE-09 Version bump | Steps 1 (SaveData), 2 (snapshot), 3 (migration) |
| PRE-10 Toolbar reveal | Step 10 |
| PRE-11 No confirmation | Step 9 (Panel) |
| PRE-12 Cutscene | Step 8 |
| PRE-13 Tree layout | Steps 9, 12 |
| PRE-14 Hot apply | Step 4 (refined by NFR-U7-STAB-01 to deferred) |
| PRE-P-01 Staging atomic | Step 4 |
| PRE-P-02 Single dirty flag | Step 4 |
| PRE-P-03 Frozen registry | Step 3 |
| PRE-P-04 Null-lazy cache | Step 4 |
| PRE-P-05 Event reveal | Step 10 |
| PRE-P-06 No memo | Step 11 |
| PRE-P-07 Dedicated migration | Step 3 |
| PRE-P-08 Constructor DI | Steps 4, 5 |
| PRE-P-09 Per-phrase tweens | Step 8 |
| PRE-P-10 Save before cutscene | Step 4 |
| NFR-U7-PERF-01 Latency | Step 4 (test perf assertion) |
| NFR-U7-PERF-02 Cutscene | Step 8 |
| NFR-U7-PERF-03 Cache | Step 4 |
| NFR-U7-PERF-04 Reveal | Step 10 |
| NFR-U7-STAB-01 Deferred apply | Step 4 |
| NFR-U7-STAB-02 Atomicity | Step 4 |
| NFR-U7-INT-01 Version | Steps 1, 2, 3 |
| NFR-U7-INT-02 Schema | Step 2 |
| NFR-U7-INT-03 Cost determinism | Step 15 |
| NFR-U7-INT-04 DAG | Step 3 |
| NFR-U7-OBS-01 Logging | Step 4 |
| NFR-U7-OBS-02 Telemetry | Step 4 |
| NFR-U7-TEST-01 Coverage | Steps 14, 15 |
| NFR-U7-TEST-02 PBT | Step 15 |
| NFR-U7-TEST-03 Migration | Steps 13, 14, 15 |
| NFR-U7-TEST-04 E2E | Step 16 |
| NFR-U7-A11Y-01 Skill tree | Step 9 |
| NFR-U7-A11Y-02 Cutscene | Step 8 |

---

## Risk Notes

- **CharacterSystem.resetToInitial** may not exist yet from Unit 2 — Step 6 adds it if absent
- **WorldSystem.resetToZone** likely needs to be added in Step 6 (Unit 3 has `enterZone` but not a prestige-reset variant)
- **AutomationSystem.resetForAscension** new method in Step 6
- **CombatState.inCombat read** — PrestigeSystem needs lazy access; pass a function `() => combatState.inCombat` from GameManager to avoid stale reference
- **Phaser scene scene.start vs transition** — verify the scene-list registration in main.ts is in the right place; BootScene → PreloadScene → MainMenuScene → GameScene → PrestigeAscensionScene
- **Snapshot test** — updating `SaveDataSchema.snapshot.json` to version 2 IS the version bump record per NFR-U6-INT-04
