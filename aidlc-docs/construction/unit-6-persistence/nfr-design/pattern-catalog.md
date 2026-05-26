# Unit 6 (Persistence System) — Pattern Catalog

Patterns referenced by Code Generation. Each pattern has a stable ID (`PER-P-XX`), purpose, and a canonical sketch.

---

## PER-P-01: Primary-First Backup Write

**Purpose**: Maintain a fallback localStorage key (`_backup`) without the cost or corner cases of write-ahead logging.

**Sketch**:
```typescript
function write(slot: number, json: string): Result<void, SaveError> {
  // Primary first
  try { localStorage.setItem(primaryKey(slot), json); }
  catch (err) {
    if (isQuotaError(err)) return handleQuota(slot, json);
    return fail({ kind: 'PrimaryWriteFailed', cause: err });
  }
  // Backup best-effort
  try { localStorage.setItem(backupKey(slot), json); }
  catch (err) { Logger.warn('backup_write_failed', { slot }); }
  return okVoid();
}
```

**Invariants**:
- Primary write failure → caller treats save as failed; backup untouched
- Backup write failure → save still considered successful; warn logged
- On load: try primary; on any failure (parse/schema/checksum), try backup

---

## PER-P-02: Shared `requestSave()` Coalescing

**Purpose**: Single execution path for debounced, periodic, and sync save triggers.

**Sketch**:
```typescript
class SaveScheduler {
  private debounceTimer: number | null = null;
  private periodicTimer: number | null = null;

  start() {
    this.periodicTimer = window.setInterval(() => this.flushIfPending(), 30_000);
    eventBus.subscribe(GameEvent.SAVE_REQUESTED, () => this.requestSave());
    window.addEventListener('beforeunload', () => this.flushSync());
  }

  requestSave() {
    if (this.debounceTimer != null) window.clearTimeout(this.debounceTimer);
    this.debounceTimer = window.setTimeout(() => this.runSave(), 2_000);
  }

  flushSync() {
    if (this.debounceTimer != null) {
      window.clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
      this.runSyncCached();
    }
  }

  private flushIfPending() {
    if (this.debounceTimer != null) this.flushSync();
  }
}
```

**Invariants**:
- At most one debounce timer pending
- `flushSync` is idempotent
- `runSyncCached` uses the most recently completed async save's payload

---

## PER-P-03: Pull-Model Telemetry Snapshot

**Purpose**: Expose counters without subscription bookkeeping.

**Sketch**:
```typescript
getTelemetry(): PersistenceTelemetry {
  return { ...this.telemetry };
}
```

**Invariants**:
- Returned object is a shallow clone (callers cannot mutate internal state)
- No events emitted on counter mutation

---

## PER-P-04: Single-Map Migration Registry

**Purpose**: Centralize the version-to-migration mapping.

**Sketch**:
```typescript
const MIGRATIONS: Readonly<Record<number, MigrationFn>> = {
  // 1: (s) => migrateV1ToV2(s),
};

export class SaveMigrator {
  static migrate(input: VersionedRecord): MigrationResult {
    let current = input;
    const skipped: number[] = [];
    while (current.saveVersion < CURRENT_SAVE_VERSION) {
      const fn = MIGRATIONS[current.saveVersion];
      try { current = fn ? fn(current) : current; }
      catch (err) {
        Logger.warn('migration_skipped', { fromVersion: current.saveVersion });
        skipped.push(current.saveVersion);
      }
      current.saveVersion += 1;
    }
    return { result: current, skipped };
  }
}
```

**Invariants**:
- Always advances `saveVersion` by 1 per loop iteration (even on throw)
- Missing entry for a version is treated as identity (allowed)
- All migration functions must be pure

---

## PER-P-05: Debounce-Only Throttle

**Purpose**: Avoid premature optimization. The 2-second debounce already caps write frequency at 0.5 Hz.

**Rule**: No additional minimum-interval guards. If profiling later reveals contention, revisit.

---

## PER-P-06: Toolbar-Owned Timestamp Refresh

**Purpose**: Keep relative-time display logic in the UI layer; don't burden PersistenceSystem with display concerns.

**Sketch**:
```typescript
class Toolbar {
  private timestampTimer: number | null = null;

  protected onMount() {
    this.timestampTimer = window.setInterval(() => this.refreshTimestamp(), 30_000);
    this.eventBus.subscribe(GameEvent.SAVE_COMPLETED, () => this.refreshTimestamp());
  }

  protected onDispose() {
    if (this.timestampTimer != null) window.clearInterval(this.timestampTimer);
  }

  private refreshTimestamp() {
    const info = this.persistenceSystem.getLastSavedInfo();
    this.timestampEl.textContent = info ? `Saved ${formatRelative(info.savedAt)}` : '';
  }
}
```

**Invariants**:
- Interval cleared on dispose
- `formatRelative` is pure (testable in isolation)

---

## PER-P-07: Slugify

**Purpose**: Convert character names to filesystem-safe filename fragments.

**Sketch**:
```typescript
export function slugify(name: string): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 24);
  return slug.length > 0 ? slug : 'character';
}
```

**Invariants** (PBT-asserted):
- Output matches `/^[a-z0-9_]{1,24}$/`
- For all inputs, output is non-empty
- Pure (no I/O, no Date, no random)

---

## PER-P-08: ServiceBase + IDisposable

**Purpose**: Match Unit 1 service lifecycle contract.

**Sketch**:
```typescript
export class PersistenceSystem extends ServiceBase implements IDisposable {
  constructor(/* deps */) { super('PersistenceSystem'); }

  start() { /* init scheduler, subscribe to events */ }

  dispose() {
    this.scheduler.dispose();
    this.eventBus.unsubscribeAll(this.subscriptionToken);
    super.dispose();
  }
}
```

---

## PER-P-09: Result-Type Error Channel

**Purpose**: Make all failure modes explicit and exhaustive at compile time.

**Sketch**:
```typescript
type SaveError =
  | { kind: 'PrimaryWriteFailed'; cause: unknown }
  | { kind: 'QuotaUnrecoverable' }
  | { kind: 'BuildFailed'; cause: unknown }
  | { kind: 'ValidationFailed'; issues: ZodIssue[] };

async save(slot: number): Promise<Result<void, SaveError>> { /* ... */ }
```

Consumers match on `kind` for user-facing UX.

---

## PER-P-10: Defensive Schema Re-Parse on Import

**Purpose**: Treat imported files as fully untrusted. Drop unknown fields. Never trust a user-claimed checksum.

**Sketch**:
```typescript
const parsed = SaveDataSchema.safeParse(JSON.parse(text));
if (!parsed.success) return fail({ kind: 'SchemaInvalid', issues: parsed.error.issues });
// parsed.data has unknown keys stripped (Zod default)
// Recompute checksum on save, ignore embedded one
const sanitized = { ...parsed.data, checksum: await sha256Hex(canonicalize(parsed.data)) };
```

---

## Cross-References

| Pattern | Used by |
|---|---|
| PER-P-01 | SaveWriter.write |
| PER-P-02 | SaveScheduler |
| PER-P-03 | PersistenceSystem.getTelemetry |
| PER-P-04 | SaveMigrator |
| PER-P-05 | SaveScheduler (constraint) |
| PER-P-06 | Toolbar |
| PER-P-07 | ExportHandler |
| PER-P-08 | PersistenceSystem |
| PER-P-09 | All public PersistenceSystem methods |
| PER-P-10 | ImportHandler |
