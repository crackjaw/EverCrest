# Unit 4 (Combat System) — NFR Design Plan

## Plan Overview

This plan resolves Unit 4-specific design patterns before code generation.

Please fill in each `[Answer]:` tag and let me know when done.

---

## Artifacts to Produce

- [x] `nfr-design-patterns.md` — tick sequencing, pause semantics, visual effect lifecycle, telemetry
- [x] `logical-components.md` — CombatEngine + AutomationSystem outline, CombatScene contract

---

## NFR Design Questions

### Question 1 — Tick Sub-Operation Ordering
Each combat tick can have multiple operations due (spell completion, player swing, mob attack, automation tick). What order?

A) Spell completion → automation action → player swing → mob attack (player resolves before getting hit)
B) Mob attack → spell completion → player swing → automation action (mob attacks first; "fair" — both swing)
C) Resolve all on a "first ready" basis using their target completion timestamps (most chronologically accurate; complex)
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 2 — DamageEvent vs COMBAT_HIT Payload Compatibility
Unit 4 introduces a richer `DamageEvent` (source, isCrit). Should it replace COMBAT_HIT or supplement it?

A) Supplement: COMBAT_HIT stays simple `{ attackerId, targetId, damage }`; richer DAMAGE_DEALT event added separately
B) Replace: COMBAT_HIT payload extended to include `source` + optional `isCrit`; existing subscribers ignore extra fields (TypeScript-compatible)
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 3 — Visual Effect Lifecycle
CombatScene renders hit sparks, projectiles, damage numbers. How are these created/cleaned up?

A) Pool + reuse: pre-allocate a pool of N visual effects; reuse them via a queue; never destroy/recreate (Phaser-recommended pattern)
B) Create on event / auto-destroy after tween: simpler; let Phaser handle GC; slight allocation overhead
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 4 — AutomationSystem Independence
AutomationSystem is a separate service from CombatEngine. How tightly coupled?

A) Independent: AutomationSystem subscribes to XP_GAINED; exposes purchase API; CombatEngine calls `automationSystem.runAutomationTick(context)` each tick (one-way dep)
B) Bidirectional: both services hold references to each other; tighter integration for future shared state
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 5 — Death Modal Mounting Strategy
The death modal is a DOM overlay. Where does the mount logic live?

A) Reuses GameErrorOverlay pattern from Unit 1: standalone module with static show/hide; CombatEngine listens to its own COMBAT_PLAYER_DIED event and shows the modal
B) UIManager (Unit 5) owns it: CombatEngine emits a new "show death modal" event; UIManager handles all overlays uniformly when it lands
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 6 — Telemetry Buffer Eviction
The CombatTelemetry buffer holds 100 entries. When full, what's the eviction policy?

A) FIFO (oldest combat dropped) — matches Logger ring buffer pattern from Unit 1
B) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 7 — Pause Semantics
When `pause()` is called mid-tick (e.g., from a sub-operation), should the current tick complete?

A) Yes — pause flag is checked at the start of each tick; in-flight ticks complete normally
B) No — sub-operations check pause flag between each step; pausing mid-tick aborts remaining ops
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 8 — Damage Number Stacking
Multiple damage numbers can fire in quick succession (player + mob swing simultaneously, plus a proc). How are they visually stacked?

A) Each damage number floats up from its target with a slight x-offset to avoid overlap; auto-fades over 1 second
B) Combine same-source damages into a running total (e.g., "12 + 8" → "20") — cleaner but obscures hit pattern
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 9 — XP Reward Integration with WorldSystem
COMBAT-05 (Unit 4) replaces Unit 3's direct `addExperience(mobDef.xpReward)`. How is the integration wired?

A) WorldSystem.handleMobDeath holds a reference to CombatEngine via the existing `setCombatEngine` setter; calls `combatEngine.calculateXPReward(...)` before delegating to character
B) Extract a stateless `calculateXPReward` function from CombatEngine into a shared utility (e.g., `src/systems/combat/Formulas.ts`); WorldSystem imports it directly without needing the CombatEngine reference
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 10 — CombatScene Lifecycle
When is CombatScene started/stopped?

A) Always running: CombatScene is launched alongside GameScene (parallel scenes); its visual effects only fire when combat events arrive
B) On-demand: CombatScene is launched on COMBAT_STARTED, stopped on COMBAT_ENDED
C) Other (please describe after [Answer]: tag below)

[Answer]: B
