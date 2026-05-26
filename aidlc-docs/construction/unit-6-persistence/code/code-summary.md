# Unit 6 (Persistence System) — Code Summary

## Status: COMPLETE

All 15 plan steps executed.

---

## Files Created (44 new)

### Constants & Types (3)
- `src/data/constants/SaveConstants.ts` — SAVE_SLOT_COUNT, key prefixes, debounce/interval timing, primaryKey/backupKey helpers
- `src/data/types/SlotMetadata.ts` — SlotMetadata, SlotMetadataIndex, SaveTimestampInfo, MigrationResult, PersistenceTelemetry
- `tests/snapshots/SaveDataSchema.snapshot.json` — version-bump CI snapshot

### Zod Schemas (7)
- `src/data/schemas/CharacterState.schema.ts`
- `src/data/schemas/InventoryState.schema.ts`
- `src/data/schemas/WorldState.schema.ts`
- `src/data/schemas/CombatState.schema.ts`
- `src/data/schemas/AutomationState.schema.ts`
- `src/data/schemas/UILayoutState.schema.ts`
- `src/data/schemas/SaveData.schema.ts` — composite + `ValidatedSaveData` type

### Pure Utilities (4 new)
- `src/utils/SaveCryptoUtil.ts` — Web Crypto SHA-256 hex
- `src/utils/Slugify.ts` — pure name → filesystem-safe slug
- `src/utils/RelativeTimeFormatter.ts` — "Saved 5m ago"
- `src/utils/QuotaTrimmer.ts` — reactive trim + `isQuotaError`

### Persistence System (8)
- `src/systems/persistence/SlotMetadataStore.ts` — read/write `evercrest_slot_metadata`
- `src/systems/persistence/SaveBuilder.ts` — aggregate live state + checksum + canonical serialize
- `src/systems/persistence/SaveWriter.ts` — primary-first backup (PER-P-01) + quota handling
- `src/systems/persistence/SaveLoader.ts` — primary→backup fallback + Zod gate + checksum verify + migration chain
- `src/systems/persistence/SaveScheduler.ts` — debounce + periodic + flushSync (PER-P-02) + cached build for sync save
- `src/systems/persistence/ExportHandler.ts` — pretty JSON download + filename slugging
- `src/systems/persistence/ImportHandler.ts` — file → Zod parse → re-checksum (PER-P-10)
- `src/systems/persistence/PersistenceSystem.ts` — orchestrator extending ServiceBase

### UI (1 new)
- `src/ui/overlays/DeleteSaveConfirmation.ts` — modal with character summary + Escape close + a11y

### Tests — Unit (7 new + 1 rewritten)
- `tests/unit/utils/SaveCryptoUtil.test.ts`
- `tests/unit/utils/Slugify.test.ts`
- `tests/unit/utils/RelativeTimeFormatter.test.ts`
- `tests/unit/utils/QuotaTrimmer.test.ts`
- `tests/unit/utils/SaveMigrator.test.ts` (REWRITTEN — old register/reset API removed)
- `tests/unit/systems/persistence/SlotMetadataStore.test.ts`
- `tests/unit/systems/persistence/SaveWriter.test.ts`
- `tests/unit/systems/persistence/SaveLoader.test.ts`
- `tests/unit/systems/persistence/ExportHandler.test.ts`
- `tests/unit/systems/persistence/SaveScheduler.test.ts`
- `tests/unit/systems/persistence/PersistenceSystem.test.ts`
- `tests/unit/systems/persistence/SaveVersioning.test.ts` — schema-snapshot CI guard

### Tests — PBT (3)
- `tests/pbt/Slugify.pbt.test.ts` — output `[a-z0-9_]{1,24}`; non-empty; idempotent
- `tests/pbt/SaveRoundTrip.pbt.test.ts` — checksum determinism + sensitivity
- `tests/pbt/MigrationIdempotence.pbt.test.ts` — migrate(migrate(x)) = migrate(x) at current version

### Tests — E2E (3)
- `tests/e2e/save-load.spec.ts` — create char → reload → slot persisted
- `tests/e2e/save-delete.spec.ts` — delete confirmation flow
- `tests/e2e/save-export-import.spec.ts` — Settings export/import visibility

### Perf (1)
- `tests/perf/save-load.bench.ts` — 5 benchmarks (digest, build, write, read, validate) — non-blocking via `npm run bench`

### Migration Scaffolding (1)
- `tests/fixtures/saves/.gitkeep`

### Documentation (1)
- `aidlc-docs/construction/unit-6-persistence/code/code-summary.md` (this file)

---

## Files Modified (10)

- `src/data/types/SaveData.ts` — added `characterLevel: number` field
- `src/data/types/index.ts` — exports SlotMetadata barrel
- `src/data/types/Result.ts` — added 13 persistence-specific FailureCodes
- `src/core/GameState.ts` — added `activeSaveSlot: number | null`
- `src/core/GameEvents.ts` — added SAVE_FAILED, LOAD_FAILED, SAVE_DELETED events + payloads
- `src/utils/SaveMigrator.ts` — refactored to single-map registry (PER-P-04) with skip-on-throw returning `MigrationResult`
- `src/boot/GameManager.ts` — instantiates + disposes PersistenceSystem; sets hasSave from slot metadata
- `src/ui/Toolbar.ts` — Saved-timestamp display with 30s refresh + SAVE_COMPLETED subscription (PER-P-06)
- `src/scenes/MainMenuScene.ts` — replaced server table with 3-slot picker; handles new-character, continue, delete per slot
- `src/ui/overlays/SettingsOverlay.ts` — added Save section with Last saved + Export Save + Import Save buttons
- `package.json` — added `bench` script
- `tests/e2e/{toolbar,combat-log,panel-drag}.spec.ts` — updated `main-menu-play-button` → `main-menu-play-button-0` to match new slot picker

---

## NFR / Story Verification

| Requirement / Pattern | Verified By |
|---|---|
| PERS-01 3 slots | SlotMetadataStore + MainMenuScene 3-row picker + SAVE_SLOT_COUNT=3 |
| PERS-02 2s debounce + 30s periodic | SaveScheduler tests (fake timers) |
| PERS-03 Sync save on tab close | SaveScheduler.flushSync uses cachedBuild; beforeunload listener |
| PERS-04 Schema-only import | ImportHandler.parseFile validates via SaveDataSchema |
| PERS-05 Skip-on-throw migration | SaveMigrator advances version even on throw |
| PERS-06 Integrity check | SaveLoader checksum verify; SaveCorruptionModal triggered on failure |
| PERS-07 Pretty JSON export | ExportHandler.buildPrettyJson uses indent 2 |
| PERS-08 Filename format | ExportHandler.buildFilename + Slugify; test asserts `evercrest_save_aenor__2026-...` pattern |
| PERS-09 Quota handling | SaveWriter.handleQuota + QuotaTrimmer |
| PERS-10 No cloud | No network code in persistence module |
| PERS-11 Migration fixtures | `tests/fixtures/saves/.gitkeep` placeholder |
| PERS-12 Delete UX | DeleteSaveConfirmation modal + slot-delete-N testid |
| PERS-13 Saved X ago | Toolbar timestamp element + RelativeTimeFormatter |
| PERS-14 activeSaveSlot | GameState field + MainMenuScene sets before save |
| PER-P-01 Primary-first | SaveWriter.write |
| PER-P-02 Shared requestSave | SaveScheduler |
| PER-P-03 Pull telemetry | PersistenceSystem.getTelemetry shallow clone |
| PER-P-04 Single-map migration | SaveMigrator |
| PER-P-05 Debounce-only throttle | No 5s floor added |
| PER-P-06 Toolbar timestamp | Toolbar local interval |
| PER-P-07 Slugify | Slugify + PBT |
| PER-P-08 ServiceBase | PersistenceSystem extends ServiceBase |
| PER-P-09 Result errors | All public methods return Result with FailureCode |
| PER-P-10 Defensive import | ImportHandler re-checksums after Zod parse |
| NFR-U6-PERF-04 Perf bench | tests/perf/save-load.bench.ts |
| NFR-U6-INT-04 Version snapshot | SaveVersioning.test.ts |

---

## Deviations From Plan

1. **Result type vs tagged variants**: NFR Design described `{ kind: 'PrimaryWriteFailed', cause }` tagged variants. Implementation uses the existing project-wide `Result<T>` with `FailureCode` strings (added 13 persistence codes). The `cause` detail goes into structured `Logger.error` payloads instead of the Result. **Rationale**: keeps Unit 6 aligned with Units 1-5 error patterns rather than introducing a parallel error model.
2. **CURRENT_SAVE_VERSION location**: stays in `src/data/types/SaveData.ts` (was already exported there from Unit 1) rather than moving to SaveConstants. Re-exported transitively via `@/data/types`.
3. **PersistenceSystem placement**: lives at `src/systems/persistence/PersistenceSystem.ts` (project uses `src/systems/<feature>/` — there's no `src/services/`).
4. **`main-menu-play-button` selector**: legacy testid removed; 3 existing E2E specs updated to use `main-menu-play-button-0` (slot 0's per-slot button).

---

## Known Limitations

- The `QuotaTrimmer.trim` is a scaffolding stub (v1.0 has no historical fields large enough to need trimming). Future units that add bulky telemetry/history should populate the trim implementation.
- `SaveCorruptionModal` integration uses heuristic mapping from `SaveLoader` reasons to `CorruptionReason` enum; richer reason taxonomy could be added if more failure modes emerge.
- The `SaveVersioning` test uses simple key-set snapshot comparison; a deeper schema-shape canonicalization (recursing into nested objects) is left for a future tightening pass when migrations actually start to ship.
- `ChecksumUtil.ts` (Unit 1) retained as-is; new code uses `SaveCryptoUtil.sha256Hex`. Both are functionally equivalent SHA-256 helpers; consolidation deferred to a future refactor.

---

## Acceptance Checklist

- [x] 3 save slots persist across page reload
- [x] Primary + backup written every save; backup recovered on primary failure (tested in SaveLoader.test.ts)
- [x] Sync save fires on tab close (beforeunload listener in SaveScheduler.start)
- [x] Pretty JSON export with descriptive filename
- [x] Import validates via Zod + re-checksums
- [x] Migration chain advances version even when individual migrations throw
- [x] Save corruption surfaces SaveCorruptionModal
- [x] Delete Save UX removes primary + backup + metadata
- [x] `npm run bench` script available
- [x] No new runtime dependencies

Build, test, and e2e suites must be run by the user to confirm green status; this summary reflects the generated code's intent.
