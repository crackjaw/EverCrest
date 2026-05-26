# Unit 6 (Persistence System) — Tech Stack Decisions

## Inherited from Unit 1
- TypeScript 5.5 (strict)
- Vite 6 build
- Vitest 2 + fast-check 3 for tests
- Playwright 1.49 for E2E
- Zod 3 for runtime validation
- i18next 23 for player-facing strings
- @testing-library/dom (DOM testing)

No new framework-level dependencies introduced in Unit 6.

---

## New Module Additions

### 1. Zod Schema for SaveData (Q6 = A)

**File**: `src/data/schemas/SaveData.schema.ts`

Define the canonical `SaveDataSchema` using Zod, matching the structural contract used by `DataManager` for JSON loaders. Schema mirrors the `SaveData` TypeScript type from `src/data/types/SaveData.ts`.

```typescript
import { z } from 'zod';

export const SaveDataSchema = z.object({
  saveVersion: z.number().int().positive(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  checksum: z.string().regex(/^[a-f0-9]{64}$/), // SHA-256 hex
  character: CharacterStateSchema,
  world: WorldStateSchema,
  combat: CombatStateSchema,
  automation: AutomationStateSchema,
  uiLayout: SerializedUILayoutStateSchema,
  settings: SettingsStateSchema.optional(), // settings live in their own key; included here for portability
});

export type ValidatedSaveData = z.infer<typeof SaveDataSchema>;
```

Sub-schemas (`CharacterStateSchema`, etc.) live in matching files in `src/data/schemas/` per Unit-* domain. Schemas are colocated by feature, not in a single mega-file.

**Decision rationale**: matches the existing `DataManager` pattern from Unit 1, gives deep validation coverage, and produces type-safe `ValidatedSaveData` inferred from the schema.

---

### 2. SaveCryptoUtil

**File**: `src/utils/SaveCryptoUtil.ts`

Wraps `crypto.subtle.digest` for SHA-256 computation:

```typescript
export class SaveCryptoUtil {
  static async sha256Hex(input: string): Promise<string> {
    const buffer = new TextEncoder().encode(input);
    const hash = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
}
```

Pure static helper. Unit-tested with fixed-input vectors.

---

### 3. SaveMigrator

**File**: `src/utils/SaveMigrator.ts`

Manages the migration chain per PERS-05 / NFR-U6-INT-05:

```typescript
type MigrationFn = (input: unknown) => unknown;

export interface MigrationResult {
  result: unknown;
  skipped: number[]; // versions whose migration threw
}

export class SaveMigrator {
  private static readonly registry: Record<number, MigrationFn> = {
    // 1: (input) => input,  // identity (v1 → v2)
    // 2: (input) => migrateV2ToV3(input),
  };

  static migrate(input: { saveVersion: number; [k: string]: unknown }): MigrationResult {
    let current = input;
    const skipped: number[] = [];
    while (current.saveVersion < CURRENT_SAVE_VERSION) {
      const fn = SaveMigrator.registry[current.saveVersion];
      try {
        current = { ...(fn ? (fn(current) as object) : current), saveVersion: current.saveVersion + 1 };
      } catch (err) {
        Logger.warn('migration_skipped', { fromVersion: current.saveVersion, error: String(err) });
        skipped.push(current.saveVersion);
        current = { ...current, saveVersion: current.saveVersion + 1 };
      }
    }
    return { result: current, skipped };
  }
}
```

For v1.0 the registry is empty; only the structural skeleton ships.

---

### 4. QuotaTrimmer

**File**: `src/utils/QuotaTrimmer.ts`

Reactive trim utility per NFR-U6-STOR-01:

```typescript
export interface TrimReport {
  bytesFreed: number;
  fieldsRemoved: string[];
}

export class QuotaTrimmer {
  static trim(data: SaveData): { trimmed: SaveData; report: TrimReport } {
    // Strip historical / cosmetic fields, preserving canonical gameplay state
    // Implementation list per PERS-09
  }
}
```

Called by `PersistenceSystem.handleQuotaError`.

---

### 5. Slugify Utility

**File**: `src/utils/Slugify.ts`

Pure character-name → filename slug per PERS-08:

```typescript
export function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 24) || 'character';
}
```

Pure function. PBT'd at `tests/pbt/Slugify.pbt.test.ts`.

---

### 6. Perf Benchmark Harness

**File**: `tests/perf/save-load.bench.ts`

Uses `vitest bench` or a hand-rolled `performance.now()` loop. Reports p50, p95, p99 for save and load over 100 iterations against a representative state fixture.

Marked `bench` not `test` so it does not block CI; can be invoked via `npm run bench`.

---

## Modified Modules

### `src/data/types/SaveData.ts`
- Add `activeSaveSlot: number` consideration (lives on GameState; SaveData itself does not embed slot index — slot is the storage key)
- `saveVersion`, `createdAt`, `updatedAt`, `checksum` already present from Unit 1

### `src/services/PersistenceSystem.ts` (replaces Unit 1's placeholder)
The Unit 6 implementation will REPLACE the Unit 1 placeholder. Public API:
- `save(slot?: number): Promise<Result<void, SaveError>>`
- `load(slot: number): Promise<Result<SaveData, LoadError>>`
- `flushSync(): void`
- `exportSave(slot: number): void`
- `importSave(file: File, slot: number): Promise<Result<void, ImportError>>`
- `deleteSave(slot: number): Result<void, Error>`
- `getSlotMetadata(): SlotMetadata[]`
- `getLastSavedInfo(): SaveTimestampInfo | null`

### `src/data/types/index.ts`
- Export `SaveSlotMetadata`, `SlotMetadata`, `SaveTimestampInfo`, `MigrationResult` types

### `package.json`
- No new runtime deps. (Web Crypto, Zod, fast-check already present.)
- Possibly add `"bench": "vitest bench"` script for NFR-U6-PERF-04.

---

## Dependency Decision: Zod vs Hand-Written Validation

| Option | Pros | Cons | Decision |
|---|---|---|---|
| **A: Zod schema (chosen)** | Consistent with DataManager; deep coverage; type-inference | Bundle cost (~13 KB gz) already paid by Unit 1 | ✅ |
| B: Hand-written checks | Smaller code | Drift risk; no type inference; verbose | ❌ |

Selected option A per Q6 = A.

---

## Web API Surface Used

| API | Purpose | Browser Support |
|---|---|---|
| `localStorage` | Slot persistence | Universal |
| `crypto.subtle.digest` | SHA-256 checksum | Chromium ≥ 80, Firefox ≥ 78, Safari ≥ 14 |
| `TextEncoder` | UTF-8 byte encoding | Universal |
| `Blob` + `URL.createObjectURL` | Export download | Universal |
| `<input type="file">` + `FileReader` | Import upload | Universal |
| `window.addEventListener('beforeunload')` | Sync save trigger | Universal |
| `setTimeout`/`setInterval` | Debounce + periodic | Universal |

All required APIs are available in target browsers without polyfills.

---

## Test Tooling

| Tool | Use |
|---|---|
| Vitest 2 | Unit tests for all utilities and PersistenceSystem methods |
| fast-check 3 | PBT for slugify, round-trip, migration idempotence |
| Playwright 1.49 | E2E `save-load.spec.ts` |
| vitest bench | NFR-U6-PERF-04 perf measurement (non-blocking) |
| @testing-library/dom | UI assertions for SaveCorruptionModal + DeleteSaveConfirmation |

---

## Bundle Size Impact (Estimated)

| Module | Gzipped |
|---|---|
| SaveDataSchema (Zod definitions) | ~3 KB |
| SaveMigrator | ~1 KB |
| SaveCryptoUtil | ~0.3 KB |
| QuotaTrimmer | ~0.5 KB |
| Slugify | ~0.1 KB |
| PersistenceSystem refactor | ~2 KB |
| Modals (SaveCorruption, DeleteConfirmation) | ~1.5 KB |
| **Estimated total addition** | **~8.4 KB gzipped** |

Well within Unit 1's bundle budget (NFR-U1-PERF-01).

---

## Open Items
- **None.** All required dependencies are inherited from prior units.
