# Unit 6 (Persistence System) — NFR Design Plan

## Plan Overview

The NFRs heavily constrain the design. The questions below resolve remaining implementation pattern choices. Please fill in each `[Answer]:` tag and let me know when done.

---

## Artifacts to Produce

- [x] `nfr-design.md` — patterns mapping NFRs to concrete implementation strategies
- [x] `pattern-catalog.md` — Unit-6-specific patterns (PER-P-XX) for code generation reference

---

## NFR Design Questions

### Question 1 — Backup Write Ordering & Atomicity
NFR-U6-INT-01 mandates primary + backup writes per save. How should ordering be enforced for atomicity?

A) **Primary FIRST, backup SECOND, no rollback**. If backup fails, log `warn` and leave older backup in place; primary save is considered successful.
B) **Write-ahead pattern**: write to a temp key `_slot_N_pending`, then `setItem` primary, then `setItem` backup, then `removeItem` pending. On startup, if a pending key exists, recover.
C) Other

[Answer]: A

---

### Question 2 — SAVE_REQUESTED Coalescing Pattern
PERS-02 specifies 2s debounce. How is the debounce + 30s periodic + sync flush interplay structured?

A) **Single debounce timer + single periodic interval**, both feeding through a shared `requestSave()` method. `flushSync()` cancels both timers and runs immediately. Most recent state always wins.
B) **Priority queue**: tag each save request with priority (sync > periodic > debounce); the runner picks highest priority pending request.
C) Other

[Answer]: A

---

### Question 3 — Telemetry Counter Access Pattern
NFR-U6-OBS-02 exposes runtime counters. How should consumers (debug overlays, Settings) read them?

A) **Read-only accessor method**: `persistenceSystem.getTelemetry(): PersistenceTelemetry` returns a snapshot object. Pull model; no events.
B) **Event-driven**: emit `PERSISTENCE_TELEMETRY_UPDATED` on every counter change; subscribers cache locally.
C) Other

[Answer]: A

---

### Question 4 — Migration Registry Structure
NFR-U6-INT-04 + PERS-05 require a structured migration chain. How is the registry organized?

A) **Single object map** `{ [fromVersion]: MigrationFn }` in `src/utils/SaveMigrator.ts`. Adding a migration = adding one entry + bumping `CURRENT_SAVE_VERSION`.
B) **Separate files per migration**: `src/utils/migrations/v1_to_v2.ts`, etc., auto-discovered by SaveMigrator.
C) Other

[Answer]: A

---

### Question 5 — Save Throttle Under Combat Bursts
During heavy combat, `SAVE_REQUESTED` may fire many times per second (every kill, loot drop, damage tick). The 2s debounce coalesces these, but should there also be an upper bound on save frequency in case of sustained activity?

A) **Debounce alone is sufficient** — 2s is the floor between saves regardless of activity; no additional throttle.
B) **Minimum 5s between actual writes** — even if debounce resolves, suppress if last save was < 5s ago; deferred until next eligibility window.
C) Other

[Answer]: A

---

### Question 6 — Where Lives the `lastSavedAt` Display Refresh?
PERS-13 displays "Saved 2m ago" in toolbar (refresh every 30s + on SAVE_COMPLETED). Which component owns the timer?

A) **Toolbar.ts owns a 30s `setInterval`** that calls `formatRelative(lastSavedAt)` and rerenders the text node. Subscribes to `SAVE_COMPLETED` for immediate refresh.
B) **PersistenceSystem emits `SAVE_TIMESTAMP_TICK` every 30s** via its own interval; Toolbar listens and renders. Centralizes the cadence.
C) Other

[Answer]: A

---
