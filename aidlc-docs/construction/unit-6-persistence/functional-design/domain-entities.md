# Unit 6 — Domain Entities

## Save Slots (Q1 = B)

```typescript
export const SAVE_SLOT_COUNT = 3;
export type SaveSlotIndex = 0 | 1 | 2;

export function saveSlotKey(slot: SaveSlotIndex): string {
  return `evercrest_save_slot_${slot}`;
}
```

`SAVE_KEY` (the single-key constant in Unit 1's design) is REPLACED by per-slot keys.

---

## Slot Metadata (fast MainMenu rendering)

To populate the MainMenu slot picker without parsing all 3 save files, a lightweight metadata index lives at `evercrest_slot_metadata`:

```typescript
export const SLOT_METADATA_KEY = 'evercrest_slot_metadata';

export interface SlotMetadata {
  slot: SaveSlotIndex;
  characterName: string;
  characterClass: string;
  level: number;
  savedAt: string;       // ISO timestamp
}

export interface SlotMetadataIndex {
  version: number;       // currently 1
  slots: Record<string, SlotMetadata>;  // keyed by slot number as string
}

export function emptySlotMetadataIndex(): SlotMetadataIndex {
  return { version: 1, slots: {} };
}
```

`PersistenceSystem.save()` updates both the slot save AND the metadata index in the same operation.

---

## SaveData (already from Unit 1, recap)

```typescript
export interface SaveData {
  saveVersion: number;          // currently 1
  createdAt: string;
  updatedAt: string;
  characterName: string;
  characterClass: CharacterClassId;
  checksum: string;             // SHA-256 hex
  state: SerializedGameState;
}
```

No structural changes to SaveData in Unit 6.

---

## Migration Registry (Q6 = B: skip-failing)

```typescript
export type SaveMigration = (input: SaveData) => SaveData;

export interface MigrationRegistry {
  register(fromVersion: number, migrate: SaveMigration): void;
  migrate(input: SaveData): { result: SaveData; skipped: number[] };
  reset(): void;
  isAtCurrentVersion(saveVersion: number): boolean;
}
```

Update the existing `SaveMigrator` from Unit 1:
- `migrate()` now returns `{ result, skipped }` — `skipped` lists `fromVersion` values whose migration threw
- When a migration throws: log it via `Logger.error`, skip it, and continue to the next version
- If ALL migrations fail to advance the version, throw `MigrationFailedError` (last-resort fallback)

---

## SaveTimestamp Tracking

UIManager's Toolbar needs the "Saved X ago" indicator (Q2 = B). PersistenceSystem exposes:

```typescript
export interface SaveTimestampInfo {
  lastSavedAt: number;      // epoch ms; 0 if never saved
  pendingSave: boolean;     // true if a save is debounced and pending
}

class PersistenceSystem {
  getLastSavedInfo(): SaveTimestampInfo;
}
```

Toolbar polls this every 30 seconds to refresh the "X ago" string.

---

## Trim Policy (Q9 = B)

When `localStorage.setItem` throws a `QuotaExceededError`, the PersistenceSystem trims historical data and retries:

```typescript
export interface TrimResult {
  trimmedBytes: number;
  fieldsTrimmed: string[];   // e.g. ['combat_telemetry', 'log_buffer']
}
```

Trim order (most-expendable first):
1. CombatEngine telemetry (held in-memory in CombatEngine, not the save itself — but if it ever lands in state, this is first)
2. CombatLogModel buffer (UI in-memory only; not in save normally)
3. Per-mob respawn timer history (not in save; world serialization is minimal already)

In v1.0, the save itself is tiny (~5-50 KB) — quota exhaustion is unlikely. The trim mechanism is defensive scaffolding.

---

## Updated GameEvents (Unit 6)

```typescript
// Added to GameEvent enum (already has SAVE_REQUESTED + SAVE_COMPLETED from Units 1+2):
SAVE_FAILED = 'persistence:saveFailed',
LOAD_FAILED = 'persistence:loadFailed',
SAVE_DELETED = 'persistence:saveDeleted',

// Payloads
[GameEvent.SAVE_FAILED]: { reason: string };
[GameEvent.LOAD_FAILED]: { reason: 'corrupt' | 'migration_failed' | 'future_version' };
[GameEvent.SAVE_DELETED]: { slot: SaveSlotIndex };
```

---

## Updated GameState (Unit 6)

The active slot the player is currently playing on lives on the GameState:

```typescript
// Added to GameState class:
activeSaveSlot: SaveSlotIndex | null = null;
```

This is NOT serialized into the save itself (it's a runtime-only field tracking which slot the player loaded from). Auto-save writes to `activeSaveSlot`. New-character flow assigns the slot before the first save.

---

## Files Modified vs Created

### New files (Unit 6 Code Generation)
- `src/utils/PersistenceSystem.ts` (the actual save/load orchestrator; partial stub from Unit 1 is fleshed out)
- `src/utils/SlotMetadata.ts`
- `src/ui/overlays/SaveSlotPicker.ts` (DOM modal shown from MainMenu)
- `src/ui/overlays/DeleteSaveConfirmation.ts`
- Test fixtures for migration (Q11 = A): `tests/fixtures/saves/` (empty for v1.0; ready for v(N) → v(N+1))

### Modified files
- `src/utils/SaveMigrator.ts` (skip-failing-migrations policy)
- `src/core/GameState.ts` (+ `activeSaveSlot` field)
- `src/core/GameEvents.ts` (+ 3 events)
- `src/boot/GameManager.ts` (instantiate PersistenceSystem; wire to startUI/startWorld)
- `src/scenes/MainMenuScene.ts` (slot picker; Delete Save button)
- `src/ui/Toolbar.ts` (+ "Saved X ago" text)
- `src/ui/overlays/SettingsOverlay.ts` (+ full timestamp display, + delete-character button)
- Unit 1's `SaveCorruptionModal` is REPLACED — Q6=B means migrations skip-and-continue rather than show the modal. The modal is RETAINED for SHA-256 integrity check failures (per business-rules.md SV-06 from Unit 1) but no longer triggered by migration failures.
