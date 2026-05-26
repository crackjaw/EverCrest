# Unit 6 — Business Rules

## Constants

```typescript
export const SAVE_DEBOUNCE_MS = 2_000;
export const SAVE_PERIODIC_INTERVAL_MS = 30_000;
export const SLOT_METADATA_KEY = 'evercrest_slot_metadata';
export const SAVE_KEY_PREFIX = 'evercrest_save_slot_';
export const SAVE_SLOT_COUNT = 3;
```

---

## Rule PERS-01: Multiple Save Slots (Q1 = B)

EverCrest uses 3 save slots. Each slot has its own localStorage key:
`evercrest_save_slot_0`, `_1`, `_2`. A lightweight `evercrest_slot_metadata` JSON index lists which slots are occupied for fast MainMenu rendering.

**Migration from Unit 1**: the original `SAVE_KEY = 'evercrest_save'` from Unit 1 is replaced. If a legacy single-key save exists at load time, it's migrated into slot 0 on first PersistenceSystem boot. (For v1.0 with no prior installations, this branch never fires.)

---

## Rule PERS-02: Auto-Save Debounce (matches Unit 2 CH-05)

`SAVE_REQUESTED` events trigger a 2-second debounced save. Burst saves coalesce. A periodic 30-second poll guarantees at least one save per 30s of activity.

---

## Rule PERS-03: Sync Save on Tab Close (Q3 = A)

```typescript
window.addEventListener('beforeunload', () => persistenceSystem.flushSync());
```

`flushSync` checks for a pending debounced save and runs it synchronously (localStorage.setItem is sync). This minimizes data loss on tab close.

**Trade-off**: a tab-close with a large save (~50 KB) blocks for ~5-10ms. Acceptable.

---

## Rule PERS-04: Schema-Only Import Validation (Q5 = A)

`importSave(file)` validates against `SaveDataSchema` (Zod). Checksum is NOT recomputed during import — the player consciously imported a file. The standard checksum check fires on the next load.

This means a player can intentionally import an edited save (cheating themselves) without import-time rejection. Acceptable for a single-player game.

---

## Rule PERS-05: Skip-Failing Migration Policy (Q6 = B)

A migration that throws is logged via `Logger.error`, version-stamped to `+1`, and the chain continues. Migrations are **best-effort**: data inconsistency post-skip is preferred to outright rejection.

**Implication**: developers must design migrations to be robust — partial application should leave the save valid. PBT-style migration tests (Q11 = A acknowledges fixture-based testing only; PBT deferred) guard against regressions.

---

## Rule PERS-06: Save Integrity Check (inherits SV-06 from Unit 1)

Every save writes a SHA-256 checksum of `JSON.stringify(state)`. Every load recomputes and compares. Mismatch → `LOAD_FAILED` event + SaveCorruptionModal.

This rule still applies in Unit 6 unchanged.

---

## Rule PERS-07: Pretty-Printed Export (Q4 = B)

Exported save files use `JSON.stringify(parsed, null, 2)`. The 2-space indent produces a human-readable file ~30% larger than compact JSON — acceptable for a single-character export.

---

## Rule PERS-08: Export Filename Format (Q8 = A)

```typescript
const filename = `evercrest_save_${slugify(characterName)}_${updatedAt.replace(/[:.]/g, '-')}.json`;

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 24);
}
```

Example: `evercrest_save_aenor_2026-05-24T14-23-01-123Z.json`.

---

## Rule PERS-09: Quota Handling (Q9 = B)

```typescript
try {
  localStorage.setItem(key, value);
} catch (err) {
  if (isQuotaError(err)) {
    const trimmed = trim(data);
    if (trimmed.bytesFreed > 0) {
      try { localStorage.setItem(key, smaller); } catch (err2) { handleFinalFailure(err2); }
    } else {
      handleFinalFailure(err);
    }
  }
}

function isQuotaError(err: unknown): boolean {
  return err instanceof DOMException && (
    err.name === 'QuotaExceededError' ||
    err.code === 22 ||
    err.code === 1014
  );
}
```

In v1.0, saves are ~5-50 KB; quota exhaustion is unlikely. Trim scaffolding exists for forward compatibility.

---

## Rule PERS-10: No Cloud Sync (Q10 = A)

v1.0 saves to localStorage only. No external network calls for persistence. CSP `connect-src 'self'` (from Unit 1 NFR-U1-SEC-01) blocks accidental cloud calls.

Cloud sync is out of scope. Future versions may integrate Itch.io's `cloudSaves` API or a custom backend.

---

## Rule PERS-11: Migration Test Strategy (Q11 = A)

For each future migration N → N+1:

1. Add a sample v(N) save file to `tests/fixtures/saves/v{N}_sample.json`
2. Add a test in `tests/unit/utils/SaveMigrator.test.ts`:
   ```typescript
   it('migrates v(N) → v(N+1) correctly', () => {
     const input = loadFixture(`v${N}_sample.json`);
     const { result } = SaveMigrator.migrate(input);
     expect(result.saveVersion).toBe(N + 1);
     expect(/* specific assertions about migrated data */).toBe(/* ... */);
   });
   ```
3. For v1.0, no migrations exist yet. The `tests/fixtures/saves/` directory ships empty with a `.gitkeep`.

PBT-style migration tests (Q11 option B) are deferred — fixtures are easier to reason about for hand-edited cases.

---

## Rule PERS-12: Delete Save UX (Q12 = B)

MainMenu's slot picker shows a "[Delete Save]" button next to each occupied slot. Clicking opens `DeleteSaveConfirmation` modal with:
- Character summary ("{name} — Level {N}")
- Warning text: "This cannot be undone."
- [Cancel] and [Delete Forever] buttons

`Delete Forever` calls `persistenceSystem.deleteSave(slot)` and refreshes the slot picker.

Settings overlay does NOT include a Delete option (Q12 = B explicitly preferred MainMenu-only). This keeps destructive actions away from mid-game UI.

---

## Rule PERS-13: Save Timestamp Display

Two displays of the save timestamp, addressing both Q2=B and Q7=A:

| Surface | Format | Update Cadence |
|---|---|---|
| Toolbar (brief indicator, Q2=B) | "Saved 2m ago" | Every 30s + on SAVE_COMPLETED |
| Settings overlay (full detail, Q7=A) | "Last saved: 2026-05-24T14:23:01Z" | On open |

Both surfaces read from `persistenceSystem.getLastSavedInfo()`.

---

## Rule PERS-14: Active Slot Tracking

`GameState.activeSaveSlot` (added in Unit 6) is the source of truth for which slot the player is in. `PersistenceSystem.save()` writes to this slot. `MainMenuScene` sets it before character creation or load. It is NOT serialized into the save itself.

---

## Verification

| Rule | Test |
|---|---|
| PERS-01 | After save to slot 1, `localStorage.getItem('evercrest_save_slot_1')` returns the JSON |
| PERS-02 | Two `SAVE_REQUESTED` events within 2s coalesce into a single `localStorage.setItem` |
| PERS-03 | `flushSync` triggers a save when called and a debounced save was pending |
| PERS-04 | Import accepts schema-valid JSON; rejects schema-invalid |
| PERS-05 | Failing migration logs error, advances version, returns successfully with `skipped` populated |
| PERS-06 | Tampered checksum → LOAD_FAILED |
| PERS-08 | Filename matches the pattern with character slug + sanitized timestamp |
| PERS-12 | Delete confirmation modal triggers `deleteSave`; slot disappears from metadata |
| PERS-13 | After SAVE_COMPLETED, Toolbar timestamp updates within 100ms |
