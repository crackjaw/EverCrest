# Unit 6 (Persistence System) — NFR Requirements Plan

## Plan Overview

Most NFRs inherit from Units 1-5. The questions below resolve Unit 6-specific concerns.

Please fill in each `[Answer]:` tag and let me know when done.

---

## Artifacts to Produce

- [x] `nfr-requirements.md` — performance, integrity, observability
- [x] `tech-stack-decisions.md` — Zod schema for SaveData, any new utilities

---

## NFR Questions

### Question 1 — Save Write Budget
Unit 1 NFR-01 set save write < 50ms. With Unit 6's aggregation across CharacterSystem, WorldSystem, UILayoutState, etc., what's the realistic budget?

A) Maintain < 50ms p99 (matches Unit 1; ambitious but achievable with small saves)
B) Relax to < 100ms p99 (allows future growth)
C) No explicit budget; profile if perf issues arise
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 2 — Load Time Budget
First load on game start (or "Continue" from MainMenu): what's the budget?

A) < 100ms p99 (snappy "Continue" click → game running)
B) < 500ms p99 (acceptable for occasional load)
C) No explicit budget
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 3 — Backup Save Strategy
Should each save also produce a backup copy at a separate key?

A) Yes — write to `_slot_N` AND `_slot_N_backup` on every save; on load failure, try backup
B) Yes — but only keep ONE backup per slot, rotated on each save (so save→backup_prev, save_prev→backup_older)
C) No — single copy; rely on integrity check + export-on-failure UX
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 4 — PBT Density
Persistence formulas (round-trip, filename slug) — what PBT density?

A) Default 100 runs per property
B) 500 runs for save-load round-trip (combinatorially deep state)
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 5 — Logging Verbosity
Save/load events are infrequent (~once per 30s). What logging level?

A) `info` for every save + load + delete; `warn` for corruption + skipped migrations; `error` for save failures
B) `debug` for routine saves; `info` only for explicit user actions (load, export, import, delete)
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 6 — Zod Schema for SaveData
Should the SaveData schema be defined in Zod (matching DataManager pattern) or hand-written runtime checks?

A) Zod schema in `src/data/schemas/SaveData.schema.ts` — consistent with DataManager validation pattern; deep schema coverage
B) Minimal runtime checks (typeof for top-level fields; trust serialization elsewhere)
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 7 — Save Versioning Policy
When should we bump CURRENT_SAVE_VERSION?

A) On any schema change (additive or breaking)
B) Only on breaking changes (renamed/removed/type-changed fields); additive changes (new optional fields) stay on the same version
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 8 — Save Performance Bench
Should we ship a perf benchmark for save/load?

A) Yes — `tests/perf/save-load.bench.ts` measures save+load round-trip; non-blocking in CI
B) No — measure manually when slowness is reported
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 9 — Trim Trigger Threshold
The Q9 trim mechanic activates on QuotaExceededError. Should there also be a proactive trim before save?

A) No — only trim on quota errors (reactive; simple)
B) Yes — proactive trim when save data exceeds 2 MB (warn user; trim before write)
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 10 — Save Integrity Failure Behavior in Production
When integrity check fails in production (per PERS-06), what's shown?

A) SaveCorruptionModal with Try Again / Reset / Export Broken (per Unit 1 SV-05) — full recovery flow
B) Silent reset to fresh character with a log warning (player loses progress; no UI noise)
C) Other (please describe after [Answer]: tag below)

[Answer]: A
