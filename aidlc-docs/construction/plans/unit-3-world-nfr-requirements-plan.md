# Unit 3 (World System) — NFR Requirements Plan

## Plan Overview

Most NFRs inherit from Units 1+2 (TypeScript strict, 60% coverage, fast-check, OGG, Itch.io, no telemetry). The questions below resolve Unit 3-specific concerns.

Please fill in each `[Answer]:` tag and let me know when done.

---

## Artifacts to Produce

- [x] `nfr-requirements.md` — performance budgets, scheduling, observability for Unit 3
- [x] `tech-stack-decisions.md` — RNG strategy, timer mechanism

---

## NFR Questions

### Question 1 — World Tick Scheduler
The world tick runs every 1000ms. Where does the scheduling live?

A) `setInterval` in WorldSystem (called from GameScene.create()); cleared on dispose; runs even if the Phaser game is paused (e.g., tab backgrounded)
B) Phaser's `scene.time.addEvent({ delay: 1000, loop: true })` from GameScene; pauses automatically when Phaser pauses (tab backgrounded)
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 2 — World Tick Budget
What's the performance budget for a single world tick?

A) < 1ms p99 (1s budget with massive headroom; matches the simplicity of the operations)
B) < 5ms p99 (more headroom for future complexity; still imperceptible)
C) No explicit budget; profile if perf issues arise
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 3 — Loot Roll RNG
The loot roller uses `Math.random()`. Should it be replaceable for testability?

A) Pluggable RNG: WorldSystem accepts an optional `random: () => number` in constructor; defaults to `Math.random`; tests inject deterministic generators
B) Module-level: a small `Rng` utility wraps `Math.random` with a `seed()` method (Mulberry32 or similar); tests seed it before assertions
C) `Math.random()` direct: tests use `vi.spyOn(Math, 'random')`; no extra abstraction
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 4 — Spawn/Despawn Logging Verbosity
Mobs spawn and despawn constantly. What logging level?

A) Debug-level (stripped in production) — matches Unit 2 pattern for routine events
B) No logging at all for spawn/despawn; only level-up / death events log
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 5 — Memory Footprint of Active Zone
Worst case, a zone has ~10 mob types × ~4 maxConcurrent = ~40 MobInstance objects + a handful of corpses. Is there a memory ceiling we should declare?

A) No explicit ceiling — instances are small (~100 bytes each); 40 × 100 = 4 KB; no concern
B) Soft cap at 200 active mob instances per zone; over the cap, skip new spawns (defensive against runaway respawn loops)
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 6 — PBT Density for Loot Probability
Verifying loot probabilities to ±5% needs many samples. What's the right number?

A) Single PBT run with 10,000 iterations per property — runs in <1 second; reliable
B) 100 PBT runs × 100 iterations each (default fast-check setup) — less statistical power; faster
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 7 — Aggro Responsiveness
Q9 from FD set aggro tick at 2s intervals with 15% chance. Should this be tunable per zone (e.g., dungeon vs outdoor)?

A) Yes — add an optional `aggroIntervalMs` and `aggroChancePerTick` to ZoneDefinition; default to constants
B) No — global constants are fine for v1.0; revisit if zone-specific tuning becomes needed
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 8 — Save Trigger on Mob Kill
Should every mob kill emit `SAVE_REQUESTED`?

A) No — combat kills are frequent; the 30s auto-save + level-up + zone-change triggers from Unit 1 cover the most important moments; rare/epic loot already triggers (Unit 1 NFR-U2-PERS-01)
B) Yes — every kill emits SAVE_REQUESTED; debounce in Unit 6 collapses bursts; pays the safety cost
C) Other (please describe after [Answer]: tag below)

[Answer]: A
