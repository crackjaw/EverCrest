# Unit 6 (Persistence System) — NFR Design

## Scope

This document maps each Unit 6 NFR to a concrete implementation pattern, structure, or algorithmic choice. The pattern catalog (`pattern-catalog.md`) lists the patterns referenced here.

---

## Architecture Overview

```
┌──────────────────────────────────────────────────────────────────┐
│                     PersistenceSystem                            │
│                                                                  │
│  ┌────────────────┐   ┌──────────────────┐   ┌───────────────┐ │
│  │ SaveScheduler  │ → │ SaveBuilder      │ → │ SaveWriter    │ │
│  │ (debounce +    │   │ (aggregate +     │   │ (primary +    │ │
│  │  periodic +    │   │  Zod validate +  │   │  backup +     │ │
│  │  flushSync)    │   │  checksum)       │   │  quota retry) │ │
│  └────────────────┘   └──────────────────┘   └───────────────┘ │
│         ↑                                            ↓          │
│   EventBus                                     localStorage     │
│   SAVE_REQUESTED                          slot_N / slot_N_backup│
│                                                                 │
│  ┌────────────────┐   ┌──────────────────┐                     │
│  │ SaveLoader     │ ← │ SaveMigrator     │                     │
│  │ (primary →     │   │ (chain w/        │                     │
│  │  backup fallbk)│   │  skip-on-throw)  │                     │
│  └────────────────┘   └──────────────────┘                     │
│                                                                 │
│  ┌────────────────┐   ┌──────────────────┐                     │
│  │ ExportHandler  │   │ ImportHandler    │                     │
│  └────────────────┘   └──────────────────┘                     │
│                                                                 │
│  ┌────────────────────────────────────────────────────────────┐│
│  │ Telemetry (pull-model snapshot via getTelemetry())         ││
│  └────────────────────────────────────────────────────────────┘│
└──────────────────────────────────────────────────────────────────┘
```

---

## Pattern → NFR Mapping

### PER-P-01: Primary-First Backup Write (Q1 = A)
**Addresses**: NFR-U6-INT-01 (backup on every write), NFR-U6-PERF-01 (save < 100 ms)

```typescript
async write(slot: number, json: string): Promise<Result<void, SaveError>> {
  // 1. Primary first — this is the source of truth
  try {
    localStorage.setItem(primaryKey(slot), json);
  } catch (err) {
    if (isQuotaError(err)) return handleQuota(slot, json);
    return fail({ kind: 'PrimaryWriteFailed', cause: err });
  }
  // 2. Backup second — best effort; failure does not invalidate save
  try {
    localStorage.setItem(backupKey(slot), json);
  } catch (err) {
    Logger.warn('backup_write_failed', { slot, error: String(err) });
    // Primary succeeded — return ok despite backup failure
  }
  return okVoid();
}
```

**Rationale**: simplest correctness model. If primary write fails, no state changes. If primary succeeds but backup fails, the older backup remains a valid (slightly stale) fallback — better than no backup.

**Trade-off considered**: a write-ahead/pending-key pattern (option B) would add a recovery branch on startup but doubles the localStorage round-trips and adds non-trivial corner cases (orphan pending keys on crash). The simpler model is sufficient because `localStorage.setItem` itself is atomic per call.

---

### PER-P-02: Shared `requestSave()` Coalescing (Q2 = A)
**Addresses**: PERS-02 (debounce), NFR-U6-PERF-03 (sync save), PERS-03 (beforeunload)

```typescript
class SaveScheduler {
  private debounceTimer: number | null = null;
  private periodicTimer: number | null = null;

  start() {
    this.periodicTimer = window.setInterval(() => this.flushIfPending(), 30_000);
  }

  requestSave() {
    if (this.debounceTimer != null) window.clearTimeout(this.debounceTimer);
    this.debounceTimer = window.setTimeout(() => this.runSave(), 2_000);
  }

  flushSync() {
    if (this.debounceTimer != null) {
      window.clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
      this.runSave();
    }
  }

  private flushIfPending() {
    if (this.debounceTimer != null) this.flushSync();
  }

  private runSave() { /* delegates to SaveBuilder + SaveWriter */ }
}
```

**Invariant**: only one debounce timer at a time; `flushSync` is idempotent (no-op if nothing pending). "Most recent state wins" is enforced because `runSave` re-aggregates from live systems each call.

---

### PER-P-03: Pull-Model Telemetry Snapshot (Q3 = A)
**Addresses**: NFR-U6-OBS-02 (telemetry counters)

```typescript
interface PersistenceTelemetry {
  saveCount: number;
  loadCount: number;
  lastSaveAt: string | null;
  lastSaveDurationMs: number | null;
  lastLoadDurationMs: number | null;
  corruptionEvents: number;
  skippedMigrationCount: number;
}

class PersistenceSystem {
  private telemetry: PersistenceTelemetry = { /* init zeros */ };

  getTelemetry(): PersistenceTelemetry {
    return { ...this.telemetry }; // shallow clone for read-only safety
  }
}
```

**Rationale**: pull model is simpler and avoids event-spam during high-frequency operations. Consumers (debug overlays, Settings panel) read on render. No subscription bookkeeping.

---

### PER-P-04: Single-Map Migration Registry (Q4 = A)
**Addresses**: NFR-U6-INT-04 (version discipline), NFR-U6-INT-05 (skip-on-throw)

```typescript
// src/utils/SaveMigrator.ts
type MigrationFn = (input: Record<string, unknown>) => Record<string, unknown>;

const MIGRATIONS: Readonly<Record<number, MigrationFn>> = {
  // v1.0 ships empty; populate as the schema evolves
  // 1: (s) => ({ ...s, /* shape changes for v1 → v2 */ }),
};

export class SaveMigrator {
  static migrate(input: { saveVersion: number; [k: string]: unknown }): MigrationResult {
    let current = input as Record<string, unknown>;
    const skipped: number[] = [];
    while ((current.saveVersion as number) < CURRENT_SAVE_VERSION) {
      const v = current.saveVersion as number;
      const fn = MIGRATIONS[v];
      try {
        current = fn ? fn(current) : current;
      } catch (err) {
        Logger.warn('migration_skipped', { fromVersion: v, error: String(err) });
        skipped.push(v);
      }
      current.saveVersion = v + 1;
    }
    return { result: current, skipped };
  }
}
```

**Why single-map**: at most a handful of migrations expected over project lifetime. A separate file per migration adds ceremony that costs more than it pays.

---

### PER-P-05: Debounce-Only Throttle (Q5 = A)
**Addresses**: NFR-U6-PERF-01

The 2-second debounce window IS the floor between writes. No additional minimum-interval check. Rationale:
- A 2 s debounce already means the maximum write frequency during sustained activity is 0.5 Hz
- Save write is < 100 ms p99 — at 0.5 Hz that's 5 % CPU utilization max from persistence — negligible
- Adding a 5 s floor would risk losing recent state on tab close if the user just performed an action 4 s into the 5 s lockout

If profiling later reveals contention, a throttle can be added without changing the public API.

---

### PER-P-06: Toolbar-Owned Timestamp Refresh (Q6 = A)
**Addresses**: PERS-13 (Saved X ago indicator)

```typescript
class Toolbar {
  private timestampTimer: number | null = null;
  private timestampNode: HTMLElement;

  private startTimestampRefresh() {
    this.timestampTimer = window.setInterval(() => this.refreshTimestamp(), 30_000);
    eventBus.subscribe(GameEvent.SAVE_COMPLETED, () => this.refreshTimestamp());
  }

  private refreshTimestamp() {
    const info = persistenceSystem.getLastSavedInfo();
    this.timestampNode.textContent = info ? `Saved ${formatRelative(info.savedAt)}` : '';
  }
}
```

**Rationale**: keeps Toolbar's display concern owned by Toolbar; PersistenceSystem stays focused on storage I/O. Each consumer that wants a relative-time refresh owns its own tick.

---

## Performance Design

### NFR-U6-PERF-01: Save < 100 ms p99

| Stage | Strategy |
|---|---|
| Aggregation (`buildSaveData`) | Pull from live state objects directly; no deep clones; structuredClone only at I/O boundary |
| JSON.stringify | Direct on plain objects; no custom serializers; no replacer fn |
| SHA-256 | Web Crypto `crypto.subtle.digest` — runs off main thread internally |
| Zod validation | `schema.parse` on already-validated state — cheap because shape is stable |
| localStorage.setItem × 2 | Sequential; no Promise.all wrapping (no benefit; localStorage is sync) |

**Async/sync boundary**: `crypto.subtle.digest` returns a Promise. `save()` is therefore `Promise<Result>` end-to-end. `flushSync()` for `beforeunload` uses a cached pre-computed checksum from the last successful build to avoid the async hop — see NFR-U6-PERF-03 design.

### NFR-U6-PERF-03: Sync Save < 50 ms

```typescript
class SaveScheduler {
  private cachedBuild: { json: string; checksum: string; builtAt: number } | null = null;

  // After every successful async save, update the cache so flushSync can reuse it
  private async runSave() {
    const build = await SaveBuilder.build(this.systems);
    this.cachedBuild = build;
    SaveWriter.write(this.slot, build.json);
  }

  flushSync() {
    if (this.debounceTimer != null) {
      window.clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (this.cachedBuild && this.isCacheStillValid()) {
      // Reuse cached payload — no async needed
      SaveWriter.writeSync(this.slot, this.cachedBuild.json);
    }
    // If cache stale, accept the data loss; we cannot block beforeunload for async digest
  }
}
```

**Trade-off**: if the cache is stale (e.g., a state mutation happened but no save has run since), `flushSync` may not save the very latest tick. Mitigated because the debounce timer is short (2 s) so the cache is rarely > 2 s stale during active play.

### NFR-U6-PERF-04: Bench Harness

```typescript
// tests/perf/save-load.bench.ts
import { bench } from 'vitest';

bench('save full state', async () => {
  await persistenceSystem.save(0);
}, { iterations: 100 });

bench('load full state', async () => {
  await persistenceSystem.load(0);
}, { iterations: 100 });
```

Marked `bench` (not `test`); not part of default `npm test`. Run via dedicated script.

---

## Integrity Design

### NFR-U6-INT-01: Backup Pattern → PER-P-01 (above)

### NFR-U6-INT-02: Checksum Algorithm
- `JSON.stringify(saveData, Object.keys(saveData).sort().filter(k => k !== 'checksum'))` — sorted keys ensure deterministic ordering across save and verify
- SHA-256 via Web Crypto
- 64-char hex string stored in `saveData.checksum`

### NFR-U6-INT-03: Validation Order on Load

```
localStorage.getItem
   ↓
JSON.parse  ────fails→ try backup; if both fail → SaveCorruptionModal
   ↓
SaveDataSchema.parse  ────fails→ try backup; if both fail → SaveCorruptionModal
   ↓
SHA-256 recompute & compare  ────fails→ try backup; if both fail → SaveCorruptionModal
   ↓
SaveMigrator.migrate (skip-on-throw)
   ↓
Hydrate into systems
```

### NFR-U6-INT-04: Version-Bump CI Snapshot

```typescript
// tests/unit/persistence/SaveVersioning.test.ts
import { SaveDataSchema } from '@/data/schemas/SaveData.schema';
import { CURRENT_SAVE_VERSION } from '@/data/constants/SaveConstants';
import schemaSnapshot from './SaveDataSchema.snapshot.json';

it('schema changes must be accompanied by a version bump', () => {
  const currentShape = canonicalizeSchema(SaveDataSchema);
  if (JSON.stringify(currentShape) !== JSON.stringify(schemaSnapshot.shape)) {
    expect(CURRENT_SAVE_VERSION).toBeGreaterThan(schemaSnapshot.version);
  }
});
```

When a schema change passes CI, the developer regenerates `SaveDataSchema.snapshot.json` to lock in the new version.

### NFR-U6-INT-05: Skip-Failing Migration → PER-P-04 (above)

### NFR-U6-INT-06: SaveCorruptionModal
- Owned by UIManager (consistent with Unit 5 DeathModal pattern)
- Three buttons: Try Again | Reset | Export Broken
- "Reset" requires second confirmation via DeleteSaveConfirmation modal reuse
- "Export Broken" downloads raw localStorage string as `evercrest_save_broken_{slot}_{timestamp}.json`

---

## Observability Design

### NFR-U6-OBS-01: Logging Map

```typescript
// PersistenceSystem methods always log with structured payload
const payload = { slot, saveVersion, bytes, durationMs };

Logger.info('save_complete', payload);
Logger.warn('save_checksum_mismatch', { slot, expected, actual });
Logger.warn('migration_skipped', { fromVersion, error });
Logger.warn('backup_used_on_load', { slot });
Logger.error('save_failed_final', { slot, error });
Logger.error('load_failed_both_keys', { slot });
```

### NFR-U6-OBS-02: Telemetry → PER-P-03 (above)

---

## Storage Design

### NFR-U6-STOR-01: Quota Handler

```typescript
private handleQuota(slot: number, json: string): Result<void, SaveError> {
  Logger.warn('quota_exceeded', { slot, bytes: json.length });
  const { trimmed, report } = QuotaTrimmer.trim(JSON.parse(json));
  if (report.bytesFreed === 0) {
    Logger.error('save_failed_final', { slot, reason: 'quota_unrecoverable' });
    return fail({ kind: 'QuotaUnrecoverable' });
  }
  try {
    localStorage.setItem(primaryKey(slot), JSON.stringify(trimmed));
    Logger.info('save_complete_after_trim', { slot, ...report });
    return okVoid();
  } catch (err) {
    Logger.error('save_failed_after_trim', { slot, error: String(err) });
    return fail({ kind: 'QuotaUnrecoverable' });
  }
}
```

### NFR-U6-STOR-02: 500 KB Soft Cap

```typescript
private warnIfOversize(slot: number, json: string) {
  const bytes = new Blob([json]).size;
  if (bytes > 500_000) {
    Logger.warn('slot_oversize', { slot, bytes, cap: 500_000 });
  }
}
```

Called after every successful primary write. Informational only.

---

## Security Design

### NFR-U6-SEC-01: Connect Restriction
Already enforced by Unit 1 CSP `connect-src 'self'`. No additional design.

### NFR-U6-SEC-02: Import Sanitization
```typescript
async importSave(file: File, slot: number): Promise<Result<void, ImportError>> {
  if (file.size > 1_000_000) return fail({ kind: 'FileTooLarge' });
  const text = await file.text();
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { return fail({ kind: 'NotJson' }); }
  const validated = SaveDataSchema.safeParse(parsed);
  if (!validated.success) return fail({ kind: 'SchemaInvalid', issues: validated.error.issues });
  // Strip unknown fields — Zod does this by default with .object({...})
  await this.write(slot, JSON.stringify(validated.data));
  return okVoid();
}
```

No `eval`, no DOM injection, no `Function` constructor. Zod strips unknown fields by default.

### NFR-U6-SEC-03: Export Filename
`Slugify` (PER-P-07 below) restricts to `[a-z0-9_]{1,24}` plus a sanitized timestamp.

---

## Accessibility Design

### NFR-U6-A11Y-01 / -02: Modal Pattern
Reuses Unit 5 modal scaffold (`src/ui/overlays/`):
- `role="dialog"` + `aria-modal="true"`
- Focus trap on open; focus restore on close
- Escape closes (Cancel-equivalent action)
- Buttons labeled with descriptive text, not icons alone
- Polite `aria-live` region announces critical state ("Save corruption detected")
- Destructive primary buttons styled with high-contrast red AND prefixed with "Permanently" in label

---

## Additional Patterns

### PER-P-07: Slugify (NFR-U6-SEC-03 + PERS-08)
Pure `[a-z0-9]` filter with truncation, fallback `'character'` on empty result.

### PER-P-08: ServiceBase Inheritance
`PersistenceSystem extends ServiceBase` per Unit 1 architecture. Implements `IDisposable` to clear debounce timer and periodic interval and unsubscribe from `SAVE_REQUESTED`.

### PER-P-09: Result-Type Error Channel
Every public method returns `Result<T, SpecificError>` per Unit 1 convention. Errors are tagged variants (`{ kind: 'PrimaryWriteFailed' | 'QuotaUnrecoverable' | ... }`) — no exception propagation.

### PER-P-10: Defensive Schema Re-Parse on Import
Import always re-validates and re-serializes through `SaveDataSchema` even if the file claims a valid checksum — distrust user-provided content.

---

## Design Summary Table

| NFR | Design Element | Pattern |
|---|---|---|
| PERF-01 | Sequential primary+backup writes | PER-P-01 |
| PERF-02 | Validate → checksum → migrate → hydrate pipeline | (sequential) |
| PERF-03 | Cached build for sync flush | PER-P-02 |
| PERF-04 | Vitest bench harness | (config) |
| INT-01 | Primary-first backup | PER-P-01 |
| INT-02 | SHA-256 with sorted-key serialization | (algorithm) |
| INT-03 | JSON → Zod → checksum → migrate order | (load pipeline) |
| INT-04 | Snapshot CI test | (test) |
| INT-05 | Skip-on-throw chain | PER-P-04 |
| INT-06 | SaveCorruptionModal | Unit 5 modal scaffold |
| OBS-01 | Structured logger payloads | (Unit 1 Logger) |
| OBS-02 | Pull-model snapshot | PER-P-03 |
| TEST-01 | 90 % coverage targets | (Vitest config) |
| TEST-02 | 100-run PBT default | (fast-check) |
| TEST-03 | Fixture per migration | (tests dir) |
| TEST-04 | Playwright save-load.spec.ts | (E2E) |
| STOR-01 | Reactive trim on QuotaExceededError | (design) |
| STOR-02 | 500 KB soft warn | (design) |
| SEC-01 | Inherited CSP | (none) |
| SEC-02 | Zod strips, no eval | PER-P-10 |
| SEC-03 | Slugify | PER-P-07 |
| A11Y | Modal scaffold | (Unit 5 reuse) |
| Scheduling | Shared requestSave | PER-P-02 |
| Telemetry | Toolbar local interval | PER-P-06 |
| Migration | Single-map registry | PER-P-04 |
| Throttle | Debounce-only | PER-P-05 |
| Service | ServiceBase | PER-P-08 |
| Errors | Result type | PER-P-09 |

---

## Extension Compliance

All applicable SECURITY-01 to SECURITY-15 and PBT-01 to PBT-10 rules remain compliant. No new findings introduced by design choices. Design defers to NFR Requirements for compliance posture; this stage adds no new rule applications.
