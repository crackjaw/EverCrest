# Unit 2 (Character System) — NFR Requirements Plan

## Plan Overview

Most NFRs are inherited from Unit 1 (TypeScript strict, 60% coverage, fast-check PBT, OGG audio, no telemetry, etc.). The questions below resolve Unit 2-specific concerns.

Please fill in each `[Answer]:` tag and let me know when done.

---

## Artifacts to Produce

- [x] `nfr-requirements.md` — performance budgets, persistence, extensibility for Unit 2
- [x] `tech-stack-decisions.md` — additional libraries/utilities (e.g., UUID generation for ItemInstance)

---

## NFR Questions

### Question 1 — Derived Stat Recalculation Strategy
`computeMaxHP`, `computeMaxMP`, `computeAC`, `computeATK` are called frequently (every equip, level-up, buff change, combat tick). Should results be cached?

A) Always recompute on read (simplest; formulas are cheap addition; no cache invalidation bugs)
B) Memoize with dirty-flag invalidation (recompute only when stats/equipment change; mark dirty on equip/unequip/level-up/allocate/buff)
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 2 — Save Snapshot Frequency for Character Changes
Unit 1 specified auto-save every 30s + key events (LEVEL_UP, ZONE_CHANGED, ITEM_LOOTED rare+). Which character events should also trigger an immediate auto-save?

A) Level-up only (already triggers via LEVEL_UP event from Unit 1) — no additional triggers
B) Level-up + stat allocation + equip of any item — captures the most disappointing-to-lose actions
C) Level-up + stat allocation + equip of rare/epic/legendary items only — balance between safety and write frequency
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 3 — UUID Generation for ItemInstance.instanceId
Each item instance needs a unique ID. What approach?

A) `crypto.randomUUID()` — browser-native, no dependency, RFC 4122 v4
B) Custom short ID (e.g., `nanoid`-style or `Date.now().toString(36) + Math.random().toString(36).slice(2)`)
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 4 — Bag Capacity (Configurability)
The functional design fixed bag capacity at 30. Should it be:

A) Fixed at 30 slots — simple, predictable; no UI complexity for upgrading bags
B) Configurable via "bag" items (EQ-style) — equipping a 10-slot bag in a bag-container slot adds 10 slots; capacity tied to equipped containers
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 5 — Class Extensibility
Should adding a new playable class (e.g., Cleric, Necromancer) require only a JSON entry, or can it require code changes?

A) Pure JSON: all class behavior is data-driven (stats, restrictions, primary stat); no code changes needed to add a class
B) JSON + minimal code: SKILL_CAP_TIERS table (in CHAR-11) needs an entry for the new class; otherwise pure JSON
C) Code-required: adding a class typically requires per-class logic (e.g., class-specific abilities); JSON-only support is best-effort
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 6 — PBT Coverage Density for Unit 2
fast-check default is 100 runs per property. What should Unit 2 PBTs target?

A) Default (100 runs) — good balance for CI time vs coverage
B) High (500 runs) for combat-critical formulas (XP curve, derived stats); default for others
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 7 — Equipment Action Logging
Every equip/unequip/memorize action could be logged. What's the right verbosity?

A) Log only failures + level-ups (info level); skip routine success logs to avoid filling the ring buffer
B) Log all actions at info level (helpful for replay/debug)
C) Log all actions at debug level only (visible in dev, stripped in prod)
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 8 — Performance Target: Stat Recalc + Equip Operation
What's the budget for a single equip operation (including stat recalc + event emission)?

A) < 2ms p99 (60 FPS frame budget is 16ms; equip should be far below that)
B) < 10ms p99 (more headroom but still imperceptible)
C) No explicit budget; profile if perf issues arise
D) Other (please describe after [Answer]: tag below)

[Answer]: B
