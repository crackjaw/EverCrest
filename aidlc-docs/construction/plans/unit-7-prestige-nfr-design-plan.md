# Unit 7 (Prestige System) — NFR Design Plan

## Plan Overview

The NFRs constrain most of the design. The questions below resolve remaining implementation pattern choices.

Please fill in each `[Answer]:` tag and let me know when done.

---

## Artifacts to Produce

- [x] `nfr-design.md` — patterns mapping NFRs to concrete implementation strategies
- [x] `pattern-catalog.md` — Unit-7-specific patterns (PRE-P-XX) for code generation reference

---

## NFR Design Questions

### Question 1 — Ascend Atomicity Implementation
NFR-U7-STAB-02 requires atomic ascend (no half-state). How is this enforced?

A) **Build a staging object** with all new state values; commit by assigning to live state in a single synchronous block at the end of ascend(); on any throw, the staging object is discarded
B) **Mutate live state in order, with rollback on throw** — save snapshot of mutated fields, restore on catch
C) Other

[Answer]:A

---

### Question 2 — Deferred Application Queue Structure
NFR-U7-STAB-01 defers cache invalidation when purchase happens in combat. How is the deferred signal tracked?

A) **Single boolean flag** `effectsDirty` on PrestigeSystem; on COMBAT_ENDED, if flag is set → invalidate + apply + clear flag
B) **Subscribe one-shot to COMBAT_ENDED** every time a mid-combat purchase happens; multiple subscriptions coalesce naturally
C) Other

[Answer]:A

---

### Question 3 — Skill Tree Node Storage
The 40 nodes (4 categories × 10 tiers) are static. How are they stored?

A) **Generated once at module load** in `PrestigeNodes.ts` using a for-loop builder; exported as `readonly PrestigeBonusNode[]`
B) **JSON file** in `src/data/prestige/nodes.json` validated by Zod (matches DataManager pattern from Unit 1)
C) Other

[Answer]:A

---

### Question 4 — Effects Cache Storage Strategy
NFR-U7-PERF-03 mandates caching `PrestigeBonusEffects`. Where does the cache live and how does it stay coherent?

A) **Private field on PrestigeSystem** `cachedEffects: PrestigeBonusEffects | null`; getter returns it (or recomputes if null); writers invalidate by setting to null
B) **Computed-once-on-set**: cache populated in `recomputeEffects()` only; getter is pure read; assumes invariant that any state mutation calls recomputeEffects
C) Other

[Answer]:A

---

### Question 5 — Toolbar Button Reveal Trigger
NFR-U7-PERF-04 + Q9 = A: button hidden until level threshold. How does Toolbar know to reveal?

A) **Toolbar subscribes to PRESTIGE_THRESHOLD_REACHED** on mount; reveal animation runs on event
B) **Toolbar polls character level** every frame (rejected — wasteful) or on LEVEL_UP event (acceptable but less direct)
C) Other

[Answer]:A

---

### Question 6 — Title Display Memoization
`fullTitledName(name, count)` is called on every CharacterSheetPanel render. Should it be memoized?

A) **No** — string concatenation is cheap; render happens infrequently (panel re-render only)
B) **Yes** — memoize with `(name, count) → result` to avoid string allocations during rapid panel updates
C) Other

[Answer]:A

---

### Question 7 — Migration Function Purity
PER-P-04 from Unit 6 requires migrations to be pure. The v1→v2 migration injects `emptyPrestigeState()`. Should the migration be defined inline in SaveMigrator or in a separate file?

A) **Inline** in `SaveMigrator.MIGRATIONS[1]` — simple single-line lambda; keeps registry self-contained
B) **Separate file** `src/utils/migrations/v1ToV2.ts` for testability and future complexity
C) Other

[Answer]:B

---

### Question 8 — PrestigeSystem Dependency Injection
PrestigeSystem needs to call CharacterSystem.resetToInitial, InventorySystem.reset, WorldSystem.resetToZone, AutomationSystem.reset. How are these dependencies injected?

A) **Constructor-injection** of all 4 systems (matches Unit 1 architecture; circular concerns resolved via setter for CharacterSystem ↔ PrestigeSystem two-way)
B) **GameManager-mediated** — PrestigeSystem holds reference to GameManager and accesses the other systems via getters
C) Other

[Answer]:A

---

### Question 9 — POP Cutscene Skip Behavior
ESC during cutscene skips remaining phrases. What's the implementation?

A) **Each phrase is a separate Phaser tween**; ESC handler cancels all queued tweens and immediately triggers scene transition
B) **Single master tween chain**; ESC sets a flag the chain checks between phrases
C) Other

[Answer]:A

---

### Question 10 — Save Trigger Timing After Ascend
After ascend completes (state mutations done, cutscene playing), when does the save fire?

A) **Immediately after state commit** (before cutscene) — guarantees no data loss if user closes tab during cutscene
B) **On POP_EXITED** (after cutscene finishes) — keeps save outside the cutscene's perf window
C) Other

[Answer]:A

---
