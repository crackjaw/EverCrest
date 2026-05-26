# Unit 4 (Combat System) — NFR Requirements Plan

## Plan Overview

Most NFRs inherit from Units 1-3. The questions below resolve combat-specific concerns.

Please fill in each `[Answer]:` tag and let me know when done.

---

## Artifacts to Produce

- [x] `nfr-requirements.md` — performance budgets, scheduling, observability for Unit 4
- [x] `tech-stack-decisions.md` — RNG strategy, automation data schema, perf bench setup

---

## NFR Questions

### Question 1 — Combat Tick Budget
The combat loop fires every 250ms. What's the budget for a single tick?

A) < 2ms p99 (8% of frame; massive headroom)
B) < 5ms p99 (more headroom for future spell effects/buff stacking)
C) No explicit budget; profile if perf issues arise
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 2 — Combat RNG Strategy
Combat uses random numbers heavily (hit/damage rolls). Should it share the pluggable RNG pattern from Unit 3?

A) Yes — CombatEngine accepts an optional `random: () => number` constructor parameter; defaults to `Math.random`
B) Two separate RNG injections (combat vs world) — combat tests can pre-seed independently
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 3 — Combat Scheduler
Where does the 250ms combat tick live?

A) `setInterval` in CombatEngine (matches Unit 3 WorldSystem pattern)
B) Phaser scene timer in CombatScene (pauses with Phaser; could miss ticks if tab backgrounded)
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 4 — CombatScene Phaser Performance Targets
The CombatScene renders visual effects (hit sparks, spell projectiles, damage numbers). What's the budget?

A) Maintain 60 FPS in CombatScene during normal combat (1 target, 1-2 spell effects at once)
B) Maintain 60 FPS through worst case (multiple buff icons + 3+ spell effects active simultaneously)
C) Acceptable to dip to 30 FPS during particle-heavy moments (death effects, AOE spells)
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 5 — Combat Logging Verbosity
Combat generates many events (each hit, miss, spell cast). What logging level?

A) All combat events at `debug` (stripped in production)
B) Hits + misses at `debug`; spell casts + deaths at `info`
C) Only deaths + ability purchases at `info`; all else at `debug`
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 6 — PBT Density for Combat Formulas
Combat formulas are gameplay-critical. What PBT density?

A) Combat-critical (hit chance, damage, XP reward) at 500 runs; rest at default 100
B) All combat PBTs at 100 runs (faster CI)
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 7 — Save Triggers from Combat
Which combat events should emit `SAVE_REQUESTED`?

A) Only automation ability purchases + camp script toggle + death (high-value moments)
B) All of A + every kill (frequent; debounce makes it cheap)
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 8 — Combat Telemetry (Local Only)
Should Unit 4 track combat metrics (DPS, hit rate, time-to-kill) for player visibility (e.g., a "Combat Stats" panel post-v1.0)?

A) Yes — track rolling stats in memory (last 100 combats); expose via getter; no UI in v1.0 but plumbing in place
B) No — keep CombatEngine lean; metrics can be derived from event log if/when UI ships
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 9 — Death Modal Re-show Protection
If the player dies twice rapidly (e.g., respawn into an aggro mob, die again), what's the behavior?

A) Modal queues: second death modal waits until the first is dismissed
B) Modal replaces: second death dismisses any existing one and shows the new (latest stats)
C) Combat tick paused while death modal is up — death cannot recur until dismissed
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 10 — CombatEngine Reset on Zone Change
When the player zones (or flees mid-combat per Q3 from FD), what state is reset?

A) Hard reset: clear inCombat, target, activeCast, nextSwingAt, mobLastSwingAt map; reset to defaults
B) Soft reset: clear active combat fields but preserve `mobLastSwingAt` map (in case of re-entry to same zone)
C) Other (please describe after [Answer]: tag below)

[Answer]: A
