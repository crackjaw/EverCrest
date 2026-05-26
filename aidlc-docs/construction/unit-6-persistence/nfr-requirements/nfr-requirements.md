# Unit 6 (Persistence System) — Non-Functional Requirements

## Scope

Unit 6 inherits the global NFR baseline from Unit 1 (security, accessibility, browser support, build, base PBT discipline) and adds **persistence-specific** requirements covering save/load latency, durability, observability, integrity, and forward-compatibility.

Refinements below take precedence over Unit 1 baselines where they conflict (e.g., NFR-U6-PERF-01 supersedes Unit 1 NFR-01 for the save write budget).

---

## Performance

### NFR-U6-PERF-01: Save Write Latency (Q1 = B)
**Refines Unit 1 NFR-01.**

The full save pipeline — `buildSaveData` → checksum → Zod validation → `localStorage.setItem` (primary + backup) — MUST complete in **< 100 ms p99** on the target hardware (5-year-old laptop / mid-range mobile).

| Stage | Budget |
|---|---|
| `buildSaveData` aggregation | < 20 ms |
| `JSON.stringify` + SHA-256 | < 30 ms |
| Zod parse (validation) | < 20 ms |
| `localStorage.setItem` × 2 (primary + backup) | < 30 ms |

**Why relaxed from Unit 1's 50 ms**: Unit 6 adds backup write (PERS-15), SHA-256, Zod validation, and aggregation across CharacterSystem + WorldSystem + UILayoutState. A 100 ms ceiling accommodates this while remaining imperceptible to the player at 30 s cadence.

**Verification**: `tests/perf/save-load.bench.ts` (NFR-U6-PERF-04) measures and reports p50/p99.

---

### NFR-U6-PERF-02: Load Latency (Q2 = B)
First load on `Continue` from MainMenu — `localStorage.getItem` → parse → Zod validate → checksum verify → migration chain → state hydration — MUST complete in **< 500 ms p99**.

| Stage | Budget |
|---|---|
| `localStorage.getItem` + JSON.parse | < 50 ms |
| Zod schema validation | < 100 ms |
| SHA-256 recompute + compare | < 50 ms |
| Migration chain (typically no-op) | < 50 ms |
| State hydration into systems | < 250 ms |

**Verification**: bench script measures cold-load round-trip.

---

### NFR-U6-PERF-03: Sync Save on Tab Close (Inherits PERS-03)
The `beforeunload` handler MUST complete in **< 50 ms** to avoid browser kill. Achieved by:
- Reusing the most recently built `SaveData` if no state mutation since last save
- Synchronous `localStorage.setItem` (single primary key only — backup write deferred to next normal save cycle)
- Skipping Zod re-validation if the cached `SaveData` was already validated at debounce time

---

### NFR-U6-PERF-04: Perf Benchmark (Q8 = A)
`tests/perf/save-load.bench.ts` MUST exist and:
- Run `save` + `load` 100 times against a representative state (level 30 character, full inventory, 4 zones visited, ~50 known spells)
- Report p50, p95, p99 for both operations
- **Non-blocking** in CI (informational only); a tracked regression triggers manual review
- Use `vitest bench` or a hand-rolled measurement harness with `performance.now()`

---

## Integrity & Durability

### NFR-U6-INT-01: Backup Save on Every Write (Q3 = A)
Every successful save MUST write to BOTH:
- `evercrest_save_slot_{N}` (primary)
- `evercrest_save_slot_{N}_backup` (mirror)

On load failure (checksum mismatch, schema invalid, or JSON parse error), the loader MUST attempt the backup key before surfacing `LOAD_FAILED`.

**Trade-off**: doubles per-slot storage cost (~5–100 KB per slot). At 3 slots × 100 KB × 2 = 600 KB peak — well under the 5 MB localStorage quota.

**Write ordering**: primary FIRST, backup SECOND. If backup write fails, primary remains valid; logger records `warn`. If primary write fails, backup is NOT touched (the older backup remains a known-good fallback).

---

### NFR-U6-INT-02: Save Integrity Check (Inherits PERS-06 / Unit 1 SV-06)
Every save embeds a SHA-256 checksum of the canonical-serialized `SaveData` (excluding the `checksum` field itself). Every load recomputes and compares.

Algorithm: Web Crypto API `crypto.subtle.digest('SHA-256', ...)`. No external dependencies.

---

### NFR-U6-INT-03: Schema Validation Boundary (Q6 = A)
ALL deserialized save payloads (primary load, backup load, imported file) MUST pass `SaveDataSchema.parse()` before being trusted. Validation runs:
- **After** JSON parse
- **Before** checksum compare
- **Before** migration chain

Rationale: a malformed schema can defeat the checksum check (e.g., tampered file with recomputed hash). Zod is the canonical structural gate.

---

### NFR-U6-INT-04: Save Versioning Discipline (Q7 = A)
`CURRENT_SAVE_VERSION` MUST be bumped on **any** schema change — additive or breaking. Each bump requires a corresponding migration entry in the `MigrationRegistry`, even if it is a no-op identity.

**Why strict (over option B)**: a) eliminates ambiguity for future maintainers; b) the migration fixture suite (PERS-11) gains a guaranteed entry per version; c) detects accidental schema drift in CI when `CURRENT_SAVE_VERSION` is unchanged but the Zod schema diff is non-empty.

**Enforcement check** (added to `tests/unit/persistence/SaveVersioning.test.ts`):
- A snapshot of the canonical `SaveDataSchema.shape` keys is checked against a stored snapshot; mismatch without a version bump fails CI.

---

### NFR-U6-INT-05: Skip-Failing Migration Policy (Inherits PERS-05)
A migration that throws is logged at `error`, the version is bumped to `N+1`, and the chain continues. The returned `{result, skipped}` tuple includes the list of skipped migrations for downstream reporting.

---

### NFR-U6-INT-06: Save Corruption Recovery UX (Q10 = A)
On load failure (after both primary AND backup fail), the `SaveCorruptionModal` (defined in Unit 1 SV-05) is presented with three actions:
- **Try Again** — re-attempts load (transient I/O guard)
- **Reset** — deletes the slot and starts fresh (with second confirmation)
- **Export Broken** — downloads the raw localStorage string for forensic recovery

Production builds MUST surface this modal — silent reset is forbidden.

---

## Observability

### NFR-U6-OBS-01: Logging Verbosity (Q5 = A)
Persistence events MUST use the Logger service at the following levels:

| Event | Level |
|---|---|
| Save complete (any source: debounce, periodic, sync) | `info` |
| Load complete | `info` |
| Delete save | `info` |
| Export / Import (explicit user action) | `info` |
| Save corruption detected (checksum mismatch) | `warn` |
| Migration skipped due to throw | `warn` |
| Backup-only load (primary failed but backup succeeded) | `warn` |
| Save write failed (final, after trim attempt) | `error` |
| Load failed (both primary and backup) | `error` |
| Quota exceeded (any occurrence) | `warn` (first) / `error` (after trim fails) |

Each log MUST include a structured payload: `{ slot, saveVersion, bytes, durationMs?, error? }`.

---

### NFR-U6-OBS-02: Save Telemetry Counters
The `PersistenceSystem` MUST expose runtime counters (read by debug overlays / future Settings):
- `saveCount` — total successful saves since session start
- `loadCount` — total successful loads
- `lastSaveAt` — ISO timestamp
- `lastSaveDurationMs` — for in-app perf surface
- `lastLoadDurationMs`
- `corruptionEvents` — count of integrity failures detected
- `skippedMigrationCount`

Counters reset per session (not persisted).

---

## Testing

### NFR-U6-TEST-01: Unit Test Coverage
Minimum coverage targets for Unit 6 source files:
- Lines: ≥ 90 %
- Branches: ≥ 85 %

Critical paths (must have explicit unit tests):
- `buildSaveData` → all systems
- `loadSave` → primary success, primary fail + backup success, both fail
- `flushSync` → no-pending-save no-op + pending-save sync
- `exportSave` → filename format + pretty JSON content
- `importSave` → valid file accept, malformed JSON reject, schema-invalid reject
- `deleteSave` → primary + backup + metadata index cleanup
- Migration chain → no migrations, all-pass, one-throws-skip-and-continue
- Quota handler → no-quota happy path, quota-then-trim-success, quota-then-trim-fail

---

### NFR-U6-TEST-02: PBT Density (Q4 = A)
Default **100 runs per property** (Unit 1 PBT-01 default).

Persistence-specific PBT files:
- `tests/pbt/SaveRoundTrip.pbt.test.ts` — for every generated `SaveData`, `load(save(s)) deep-equals s` (modulo `lastSavedAt`)
- `tests/pbt/Slugify.pbt.test.ts` — output is always `[a-z0-9_]{1,24}` for any unicode input
- `tests/pbt/MigrationIdempotence.pbt.test.ts` — running migrations twice equals running once

100 runs is sufficient because save round-trip exercises broad combinatorial state already covered by per-system PBTs (character formulas, world spawn, combat).

---

### NFR-U6-TEST-03: Fixture-Based Migration Tests (Inherits PERS-11)
For each future migration `v(N) → v(N+1)`:
- Add `tests/fixtures/saves/v{N}_sample.json`
- Add explicit assertion test in `tests/unit/persistence/SaveMigrator.test.ts`

For v1.0, `tests/fixtures/saves/.gitkeep` is shipped empty.

---

### NFR-U6-TEST-04: E2E Save Flow
At least one Playwright spec MUST exercise the full save/load cycle:
- `tests/e2e/save-load.spec.ts` — create character → enter world → reload page → MainMenu shows slot occupied → Continue → state restored

Verifies the persistence layer end-to-end across browser tab reload (the primary durability scenario).

---

## Storage Management

### NFR-U6-STOR-01: Reactive Quota Handling (Q9 = A)
No proactive trim. On `QuotaExceededError`, the trim routine runs:
1. Strip historical fields (e.g., `combatTelemetry.recentEvents`, `worldState.killHistory` beyond cap)
2. Retry `setItem`
3. If still failing, surface `SAVE_FAILED` event and warn user

**Why reactive over proactive (option B)**: in v1.0, save sizes are 5–50 KB. Proactive trim at 2 MB would add code complexity for a scenario unlikely to occur. The reactive path remains the safety net.

---

### NFR-U6-STOR-02: Per-Slot Storage Cap
Soft cap of **500 KB per slot** (primary + backup combined). Exceeding triggers a `warn` log but does not block writes; informs future trim policy if the game grows.

---

## Security (Inherits Unit 1)

### NFR-U6-SEC-01: No Cloud Sync (Inherits PERS-10)
All persistence stays in `localStorage`. CSP `connect-src 'self'` (Unit 1 NFR-U1-SEC-01) provides defense-in-depth against accidental external calls.

### NFR-U6-SEC-02: Import Sanitization
Imported save files MUST NOT execute or interpret any embedded HTML, scripts, or eval-able strings. Zod validation strips unknown fields; no `Function`/`eval` is invoked on user-provided content.

### NFR-U6-SEC-03: Export File Naming
Exported filename uses `slugify()` which restricts characters to `[a-z0-9_]` (max 24 chars from character name). Prevents path traversal and shell metacharacters in the download dialog.

---

## Accessibility (Inherits Unit 1 NFR-06)

### NFR-U6-A11Y-01: SaveCorruptionModal
- Focus trap, ESC closes, `aria-modal="true"`, `role="dialog"`, labelled buttons
- Polite live region announces "Save corruption detected" on appearance

### NFR-U6-A11Y-02: Delete Save Confirmation
- Same modal a11y contract; destructive primary action distinguished by aria-description, not by colour alone

---

## Browser Compatibility (Inherits Unit 1)
- `localStorage` — universally available
- `crypto.subtle.digest` — all target browsers (Chromium ≥ 80, Firefox ≥ 78, Safari ≥ 14)
- `URL.createObjectURL` (for export download) — universal
- `File`/`FileReader` (for import) — universal

No polyfills required.

---

## NFR Summary Table

| ID | Concern | Target |
|---|---|---|
| NFR-U6-PERF-01 | Save write | < 100 ms p99 |
| NFR-U6-PERF-02 | Load | < 500 ms p99 |
| NFR-U6-PERF-03 | Sync save | < 50 ms |
| NFR-U6-PERF-04 | Perf bench | Ships, non-blocking |
| NFR-U6-INT-01 | Backup on save | Every write writes 2 keys |
| NFR-U6-INT-02 | Checksum | SHA-256 round-trip verify |
| NFR-U6-INT-03 | Schema validation | Zod gates every deserialization |
| NFR-U6-INT-04 | Version bump | Required on any schema change |
| NFR-U6-INT-05 | Failing migration | Skip + log + continue |
| NFR-U6-INT-06 | Corruption UX | SaveCorruptionModal |
| NFR-U6-OBS-01 | Log levels | info save/load/delete; warn corruption/backup; error final fail |
| NFR-U6-OBS-02 | Telemetry counters | Runtime accessible |
| NFR-U6-TEST-01 | Coverage | ≥ 90 % lines |
| NFR-U6-TEST-02 | PBT | 100 runs default |
| NFR-U6-TEST-03 | Migration fixtures | Per-version |
| NFR-U6-TEST-04 | E2E save flow | At least one spec |
| NFR-U6-STOR-01 | Quota | Reactive trim only |
| NFR-U6-STOR-02 | Per-slot cap | 500 KB soft warn |
| NFR-U6-SEC-01 | No cloud | connect-src 'self' |
| NFR-U6-SEC-02 | Import safety | No eval; Zod-stripped |
| NFR-U6-SEC-03 | Export filename | Slugified |
| NFR-U6-A11Y-01 | Modals | WCAG 2.1 AA |

---

## Extension Compliance Summary

### Security Baseline (Unit 1 enabled)

| Rule | Status | Notes |
|---|---|---|
| SECURITY-01 (no eval) | Compliant | NFR-U6-SEC-02 explicit |
| SECURITY-02 (CSP) | Inherited | Unit 1 meta-CSP applies |
| SECURITY-03 (input validation) | Compliant | NFR-U6-INT-03 Zod boundary |
| SECURITY-04 (output encoding) | N/A | Persistence is structural data, not rendered HTML |
| SECURITY-05 (no secrets in code) | Compliant | No secrets in persistence layer |
| SECURITY-06 (deps audit) | Inherited | Unit 1 supply chain rules |
| SECURITY-07 (no dynamic import) | Compliant | No dynamic import in Unit 6 |
| SECURITY-08 (HTTPS) | Inherited | Itch.io serves HTTPS |
| SECURITY-09 (auth) | N/A | Single-player; no auth surface |
| SECURITY-10 (sessions) | N/A | No session model |
| SECURITY-11 (rate limiting) | N/A | No external endpoints |
| SECURITY-12 (logging hygiene) | Compliant | NFR-U6-OBS-01 — no PII; SaveData is gameplay only |
| SECURITY-13 (error handling) | Compliant | Result type pattern; no stack traces to UI |
| SECURITY-14 (file uploads) | Compliant | Import validates via Zod; no server upload |
| SECURITY-15 (deserialization) | Compliant | NFR-U6-INT-03 mandates Zod parse |

### Property-Based Testing (Unit 1 Full)

| Rule | Status | Notes |
|---|---|---|
| PBT-01 (default 100 runs) | Compliant | NFR-U6-TEST-02 (Q4 = A) |
| PBT-02 (combat 500 runs) | N/A | No combat formulas in Unit 6 |
| PBT-03 (loot 10K runs) | N/A | No probability sampling in Unit 6 |
| PBT-04 (pure functions) | Compliant | Slugify + migration applicators are pure |
| PBT-05 (Result for failures) | Compliant | save/load return Result<SaveData, Error> |
| PBT-06 (no impl-coupled tests) | Compliant | Round-trip + idempotence properties |
| PBT-07 (seed reproducibility) | Compliant | fast-check default seeding |
| PBT-08 (shrinking enabled) | Compliant | fast-check default |
| PBT-09 (CI-deterministic) | Compliant | Fixed-runs default |
| PBT-10 (regression seeds) | Compliant | fast-check `examples` for found failures |

**Result**: All applicable rules compliant; no blocking findings.
