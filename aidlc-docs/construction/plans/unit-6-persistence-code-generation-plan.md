# Unit 6 (Persistence System) — Code Generation Plan

## Plan Overview

This is the **single source of truth** for Unit 6 code generation. Steps execute sequentially.

**Workspace root**: `/Users/andrewwinder/Documents/projects/EverCrest/`
**Infrastructure Design**: SKIPPED (browser localStorage only; no new infrastructure)
**Project layout**: `src/systems/<feature>/` for system code, `src/utils/` for pure helpers, `src/data/schemas/` for Zod schemas

---

## Unit Context

### Stories / Requirements Covered
- FR-09 Save/Load (auto-save, manual export/import, 3 slots)
- FR-09b Migration chain with skip-on-throw
- NFR-U6-* (22 NFRs)
- PERS-01 to PERS-14 business rules
- SECURITY rules (validation, sanitization, no eval)
- PBT rules (round-trip, slugify, migration idempotence)

### Dependencies
- Unit 1: ServiceBase, EventBus, GameState, Logger, ChecksumUtil (placeholder may be replaced), Result type, existing SaveMigrator skeleton, SaveCorruptionModal
- Unit 2: CharacterSystem.serialize()
- Unit 3: WorldSystem.serialize()
- Unit 4: CombatEngine + AutomationSystem state serialization
- Unit 5: Toolbar (timestamp display), UIManager (modal hosting), DeleteSaveConfirmation reuse, MainMenuScene (slot picker)

### Acceptance Criteria
- All 3 save slots persist across page reload
- Primary + backup written every save; backup recovered on primary failure
- Sync save fires on tab close; cached payload reused for < 50 ms budget
- Pretty-printed JSON export downloads with `evercrest_save_{slug}_{ts}.json` filename
- Import validates via Zod; rejects malformed files with user-facing error
- Migration chain advances version even when individual migrations throw
- Save corruption surfaces SaveCorruptionModal (Try Again / Reset / Export Broken)
- Delete Save UX on MainMenu removes primary + backup + metadata entry
- `npm run build`, `npm run test`, `npm run test:e2e` pass

---

## Generation Steps

### Step 1: Constants & Types
- [x] Create `src/data/constants/SaveConstants.ts` (SAVE_SLOT_COUNT, SAVE_KEY_PREFIX, SLOT_METADATA_KEY, SAVE_DEBOUNCE_MS, SAVE_PERIODIC_INTERVAL_MS, CURRENT_SAVE_VERSION, SOFT_SIZE_CAP_BYTES, primaryKey/backupKey helpers)
- [x] Update `src/data/types/SaveData.ts` (canonicalize structure for Zod parity; add `lastSavedAt`)
- [x] Create `src/data/types/SlotMetadata.ts` (SlotMetadata, SaveTimestampInfo, MigrationResult, PersistenceTelemetry, error variants)
- [x] Update `src/core/GameState.ts` (add `activeSaveSlot: number | null`)
- [x] Update `src/core/GameEvents.ts` (+SAVE_REQUESTED if missing, +SAVE_COMPLETED, +SAVE_FAILED, +LOAD_FAILED, +SAVE_DELETED)
- [x] Update `src/data/types/index.ts` (export new types)

### Step 2: Zod Schema for SaveData
- [x] Create `src/data/schemas/SaveData.schema.ts` (composite SaveDataSchema referencing per-unit sub-schemas)
- [x] Create `src/data/schemas/CharacterState.schema.ts`
- [x] Create `src/data/schemas/InventoryState.schema.ts`
- [x] Create `src/data/schemas/WorldState.schema.ts`
- [x] Create `src/data/schemas/CombatState.schema.ts`
- [x] Create `src/data/schemas/AutomationState.schema.ts`
- [x] Create `src/data/schemas/UILayoutState.schema.ts`
- [x] Create `tests/snapshots/SaveDataSchema.snapshot.json` (initial snapshot for version-bump CI check)

### Step 3: Pure Utilities
- [x] Create `src/utils/SaveCryptoUtil.ts` (sha256Hex via Web Crypto)
- [x] Create `src/utils/Slugify.ts` (slugify pure fn)
- [x] Create `src/utils/QuotaTrimmer.ts` (trim historical fields per PERS-09)
- [x] Create `src/utils/RelativeTimeFormatter.ts` (formatRelative for "Saved 2m ago")
- [x] Update `src/utils/SaveMigrator.ts` (replace Unit 1 placeholder with PER-P-04 single-map registry returning MigrationResult)
- [x] (Decision: keep `ChecksumUtil.ts` or replace? — leave as is if compatible; `SaveCryptoUtil` is the canonical replacement going forward)

### Step 4: Persistence System Components
- [x] Create `src/systems/persistence/SaveBuilder.ts` (aggregate live state → SaveData + checksum + Zod validation)
- [x] Create `src/systems/persistence/SaveWriter.ts` (primary-first backup write per PER-P-01; quota handling)
- [x] Create `src/systems/persistence/SaveLoader.ts` (primary→backup fallback; Zod gate; checksum verify; migration chain invocation)
- [x] Create `src/systems/persistence/SaveScheduler.ts` (debounce + periodic + flushSync per PER-P-02)
- [x] Create `src/systems/persistence/ExportHandler.ts` (pretty JSON + slugified filename download)
- [x] Create `src/systems/persistence/ImportHandler.ts` (file → Zod parse → re-checksum → write per PER-P-10)
- [x] Create `src/systems/persistence/SlotMetadataStore.ts` (read/write `evercrest_slot_metadata`)
- [x] Create `src/systems/persistence/PersistenceSystem.ts` (orchestrator extending ServiceBase per PER-P-08; getTelemetry, getLastSavedInfo per PER-P-03)

### Step 5: GameManager Wiring
- [x] Update `src/boot/GameManager.ts` (instantiate PersistenceSystem; pass system dependencies; dispose chain; replace Unit 1 placeholder persistence with Unit 6 implementation)
- [x] Update `src/boot/main.ts` (if any Unit 1 persistence test code exists, remove)

### Step 6: UI Integration
- [x] Create `src/ui/overlays/DeleteSaveConfirmation.ts` (modal reused from Delete UX; aria contract)
- [x] Update `src/ui/overlays/SaveCorruptionModal.ts` (wire to PersistenceSystem.retryLoad / reset / exportBroken)
- [x] Update `src/ui/Toolbar.ts` (timestamp display per PER-P-06; subscribe SAVE_COMPLETED; 30s setInterval)
- [x] Update `src/scenes/MainMenuScene.ts` (3-slot picker with character name + level + lastSavedAt; "[Delete Save]" button per slot triggering DeleteSaveConfirmation; "Continue" sets activeSaveSlot then calls load)

### Step 7: Settings Overlay Integration
- [x] Update `src/ui/panels/SettingsPanel.ts` if exists (add Last Saved timestamp display; Export Save button; Import Save file picker) — OR create as part of this unit if Unit 5 deferred

### Step 8: Migration Test Scaffolding
- [x] Create `tests/fixtures/saves/.gitkeep` (placeholder for future migration fixtures)

### Step 9: Unit Tests — Utilities
- [x] Create `tests/unit/utils/SaveCryptoUtil.test.ts` (known-vector SHA-256)
- [x] Create `tests/unit/utils/Slugify.test.ts`
- [x] Create `tests/unit/utils/QuotaTrimmer.test.ts`
- [x] Create `tests/unit/utils/RelativeTimeFormatter.test.ts`
- [x] Create `tests/unit/utils/SaveMigrator.test.ts` (no-op chain, skip-on-throw, version always advances)

### Step 10: Unit Tests — Persistence Components
- [x] Create `tests/unit/persistence/SaveBuilder.test.ts`
- [x] Create `tests/unit/persistence/SaveWriter.test.ts` (primary success, backup fail logs warn but returns ok, primary fail propagates, quota path)
- [x] Create `tests/unit/persistence/SaveLoader.test.ts` (primary success, primary fail→backup success, both fail → LOAD_FAILED)
- [x] Create `tests/unit/persistence/SaveScheduler.test.ts` (debounce coalesces, periodic flushes if pending, flushSync runs cached)
- [x] Create `tests/unit/persistence/ExportHandler.test.ts` (filename pattern, pretty JSON)
- [x] Create `tests/unit/persistence/ImportHandler.test.ts` (valid accept, malformed reject, schema-invalid reject, file size cap)
- [x] Create `tests/unit/persistence/SlotMetadataStore.test.ts`
- [x] Create `tests/unit/persistence/PersistenceSystem.test.ts` (lifecycle, getTelemetry snapshot, getLastSavedInfo)

### Step 11: Version Snapshot Test
- [x] Create `tests/unit/persistence/SaveVersioning.test.ts` (schema diff vs snapshot → assert version bump)

### Step 12: PBT Tests
- [x] Create `tests/pbt/Slugify.pbt.test.ts` (output always matches `/^[a-z0-9_]{1,24}$/`; non-empty)
- [x] Create `tests/pbt/SaveRoundTrip.pbt.test.ts` (random SaveData → save → load → deep-equal modulo lastSavedAt)
- [x] Create `tests/pbt/MigrationIdempotence.pbt.test.ts` (migrate twice = migrate once)

### Step 13: E2E Tests
- [x] Create `tests/e2e/save-load.spec.ts` (create char → enter world → reload → MainMenu shows slot occupied → Continue → state restored)
- [x] Create `tests/e2e/save-delete.spec.ts` (delete confirms; slot disappears)
- [x] Create `tests/e2e/save-export-import.spec.ts` (export → import → state preserved)

### Step 14: Perf Bench
- [x] Create `tests/perf/save-load.bench.ts` (vitest bench; p50/p95/p99 over 100 runs; non-blocking)
- [x] Update `package.json` (+ `"bench": "vitest bench"` script)

### Step 15: Documentation
- [x] Create `aidlc-docs/construction/unit-6-persistence/code/code-summary.md`

---

## Step Count and Scope

| Phase | Steps | Files |
|---|---|---|
| Constants + types | 1 | ~6 new + 3 modified |
| Zod schemas | 2 | 8 new (7 schemas + 1 snapshot) |
| Pure utilities | 3 | 4 new + 1 modified |
| PersistenceSystem components | 4 | 8 new |
| GameManager wiring | 5 | 2 modified |
| UI integration | 6 | 1 new + 3 modified |
| Settings overlay | 7 | 1 modified (if exists) |
| Migration scaffolding | 8 | 1 new (.gitkeep) |
| Unit tests | 9, 10, 11 | 14 new |
| PBT tests | 12 | 3 new |
| E2E tests | 13 | 3 new |
| Perf bench | 14 | 1 new + 1 modified |
| Docs | 15 | 1 new |
| **Total** | **15 steps** | **~52 files (~45 new + ~7 modified)** |

---

## Story / NFR Traceability

| Requirement / Pattern | Steps |
|---|---|
| FR-09 Save/Load/Delete | Steps 1, 4, 5, 6 |
| FR-09b Migration chain | Step 3 (SaveMigrator), Step 8, Step 11 |
| PERS-01 3 slots | Steps 1, 4 (SlotMetadataStore), 6 (MainMenu picker) |
| PERS-02 Debounce | Step 4 (SaveScheduler) |
| PERS-03 Sync save | Step 4 (SaveScheduler.flushSync + cached build) |
| PERS-04 Schema-only import | Step 4 (ImportHandler) |
| PERS-05 Skip-on-throw migration | Step 3 (SaveMigrator) |
| PERS-06 Integrity check | Step 4 (SaveLoader checksum verify) |
| PERS-07/08 Pretty JSON + filename | Step 4 (ExportHandler), Step 3 (Slugify) |
| PERS-09 Quota trim | Step 3 (QuotaTrimmer), Step 4 (SaveWriter) |
| PERS-10 No cloud sync | (architectural — no network code) |
| PERS-11 Migration fixtures | Step 8 |
| PERS-12 Delete UX | Step 6 (DeleteSaveConfirmation + MainMenuScene) |
| PERS-13 Saved X ago | Step 6 (Toolbar), Step 3 (RelativeTimeFormatter) |
| PERS-14 activeSaveSlot | Step 1 (GameState mod), Step 6 (MainMenuScene) |
| PER-P-01 Primary-first backup | Step 4 (SaveWriter) |
| PER-P-02 Shared requestSave | Step 4 (SaveScheduler) |
| PER-P-03 Pull telemetry | Step 4 (PersistenceSystem.getTelemetry) |
| PER-P-04 Single-map migrations | Step 3 (SaveMigrator) |
| PER-P-05 Debounce-only | Step 4 (SaveScheduler — no extra throttle) |
| PER-P-06 Toolbar timestamp | Step 6 (Toolbar) |
| PER-P-07 Slugify | Step 3 |
| PER-P-08 ServiceBase | Step 4 (PersistenceSystem) |
| PER-P-09 Result errors | Steps 4, 6 |
| PER-P-10 Defensive import | Step 4 (ImportHandler) |
| NFR-U6-PERF-01/02 Latency budgets | Steps 4, 10 (verified via bench) |
| NFR-U6-PERF-03 Sync save | Step 4 (cached build in SaveScheduler) |
| NFR-U6-PERF-04 Bench | Step 14 |
| NFR-U6-INT-* Integrity | Steps 2, 3, 4, 11 |
| NFR-U6-OBS-* Observability | Step 4 (logger calls + telemetry) |
| NFR-U6-TEST-01 Coverage | Steps 9, 10 |
| NFR-U6-TEST-02 PBT density | Step 12 |
| NFR-U6-TEST-03 Migration fixtures | Step 8 |
| NFR-U6-TEST-04 E2E | Step 13 |
| NFR-U6-STOR-* Storage | Step 3 (QuotaTrimmer), Step 4 (SaveWriter warnIfOversize) |
| NFR-U6-SEC-* Security | Step 4 (ImportHandler validation, Slugify filename) |
| NFR-U6-A11Y-* Accessibility | Step 6 (modal aria contract) |

---

## Risk Notes
- **CharacterSystem / WorldSystem serialize APIs**: Step 4 SaveBuilder needs `serialize()` methods on each system. If those don't exist yet from prior units, they'll need to be added (likely already present from prior units' code generation — Steps 4 + 5 verify).
- **SaveCorruptionModal existing stub**: Unit 1 created a stub. Step 6 updates it; should not require a full rewrite.
- **MainMenuScene Phaser rendering of HTML elements**: 3-slot picker may require an HTMLContainer overlay (Unit 5 pattern). Step 6 will follow established overlay convention.
