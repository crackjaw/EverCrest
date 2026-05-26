# Unit 7 (Prestige System) — NFR Requirements Plan

## Plan Overview

Most NFRs inherit from Units 1–6. The questions below resolve Unit-7-specific concerns around ascension performance, telemetry, and testing.

Please fill in each `[Answer]:` tag and let me know when done.

---

## Artifacts to Produce

- [x] `nfr-requirements.md` — performance, integrity, observability, testing
- [x] `tech-stack-decisions.md` — new schemas, Phaser scene, no new runtime deps

---

## NFR Questions

### Question 1 — Ascension Latency Budget
The full ascend flow runs: shard award → state mutations across systems → POP cutscene transition. What's the budget for the synchronous portion (everything except the cutscene wait)?

A) **< 50 ms p99** — feels instant; tight target
B) **< 100 ms p99** — comfortable margin for system mutations across 5+ subsystems
C) No explicit budget; profile if perf issues arise
D) Other

[Answer]:B

---

### Question 2 — POP Cutscene Duration
The cutscene shows 3 phrases (~3 s default). Should this be configurable?

A) **Fixed 3 s** total; ESC skips remaining phrases
B) **Reduced motion respects Unit 1 NFR-06**: when `accessibility.reducedMotion = true`, cutscene compresses to 500 ms total
C) **User-configurable** via Settings (Off / Short / Full)
D) Other

[Answer]:A

---

### Question 3 — Prestige Stat Effect Caching
`getEffectiveStat(stat)` is hot — called every combat tick. Should prestige bonus contribution be cached?

A) **Yes — cache derived `PrestigeBonusEffects` in PrestigeSystem; invalidate on purchaseNode + ascend**
B) **No — compute additively in `getEffectiveStat` on each call** (4 categories × O(1) math is cheap)
C) Other

[Answer]:A

---

### Question 4 — PBT Density for Prestige
What runs per property for Unit 7's PBT tests (cost formula, prerequisite graph)?

A) **Default 100 runs** (matches Unit 1 PBT-01)
B) **500 runs for cost curve** (since it powers economy balancing)
C) Other

[Answer]:A

---

### Question 5 — Migration Verification (v1 → v2)
Unit 7 ships the first real save migration. How should it be tested?

A) **Fixture-only** — a v1 sample save in `tests/fixtures/saves/v1_sample.json` + a vitest fixture test (matches PERS-11)
B) **Fixture + PBT** — also generate random v1-shape saves and verify migration produces valid v2 with `prestige = emptyPrestigeState()`
C) Other

[Answer]:B

---

### Question 6 — Toolbar Reveal Animation Performance
The "appear with glow" animation on the prestige button. Constraints?

A) **CSS-only `@keyframes`** — single transform + opacity, < 16 ms paint
B) **JS-driven** — for fine-grained sequencing
C) Other

[Answer]:B

---

### Question 7 — Telemetry Counters
What runtime counters should PrestigeSystem expose (for debug overlays / Settings)?

A) **Minimum**: `ascensionCount`, `lifetimeShardsEarned`, `purchasedNodeCount`
B) **Plus**: highest single-ascension shard yield, time-since-last-ascension (sessionEphemeral)
C) Other

[Answer]:B

---

### Question 8 — Logging Verbosity
What level for each prestige event?

A) `info` for ascend / purchaseNode / threshold-reached; `warn` for purchase rejected; `error` for save failure during ascend
B) `debug` for purchase attempts (including rejections); `info` only for ascend + threshold-reached
C) Other

[Answer]:B

---

### Question 9 — Combat Stat Hot-Application Safety
When `purchaseNode` runs mid-combat, stats refresh instantly. Could this destabilize an in-flight combat tick?

A) **No risk — recomputeEffectiveStats is idempotent and CombatEngine reads fresh stats every tick** (250 ms tick from Unit 4)
B) **Defer effect application until combat ends** — purchase is allowed but bonus applies after `COMBAT_ENDED`
C) Other

[Answer]:B

---

### Question 10 — Coverage Target
Unit test coverage target for Unit 7 source?

A) **≥ 90 % lines** (matches Unit 6)
B) **≥ 85 % lines** (relaxed; UI cutscene scene is harder to test)
C) Other

[Answer]:B

---
