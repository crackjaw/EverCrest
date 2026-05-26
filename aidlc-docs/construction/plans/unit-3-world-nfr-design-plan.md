# Unit 3 (World System) — NFR Design Plan

## Plan Overview

This plan resolves the remaining Unit 3-specific design patterns before code generation.

Please fill in each `[Answer]:` tag and let me know when done.

---

## Artifacts to Produce

- [x] `nfr-design-patterns.md` — tick resilience, aggro selection, loot atomicity, travel-during-combat
- [x] `logical-components.md` — WorldSystem outline, RNG helpers, Timer wrapper

---

## NFR Design Questions

### Question 1 — Tick Error Handling
A respawn timer callback could theoretically throw (DataManager returns null, etc.). How should tick handle errors?

A) Catch per sub-operation: each timer fire / corpse expiry / aggro check is independently try/catch'd; one failure doesn't stop the rest of the tick
B) Catch at tick boundary: single try/catch around the whole tick; one failure logs and skips the entire tick
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 2 — Aggro Selection Order
Multiple aggressive mobs in the same zone could all roll for aggro on the same tick. Q9 said "only one engagement per tick" — but which mob?

A) First-found in iteration order (insertion order; predictable)
B) Random pick from eligible aggressive mobs (more interesting; less predictable)
C) Highest-level eligible mob first (mob picks on player intentionally)
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 3 — Travel During Combat
What happens if the player tries to travel to another zone while in combat?

A) Block: travel returns `in_combat` failure code; player must end combat first (matches EQ's "must zone out of combat" feel)
B) Force-zone: the player can flee mid-combat; outgoing zone clears state immediately; new zone repopulates
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 4 — Defensive Copies for getActiveMobs / getCorpses
Should the array returned by `getActiveMobs()` and `getCorpses()` be defensive copies?

A) Yes — `[...mobInstances]` and `[...corpses]` — prevents callers from accidentally mutating internal state
B) No — return readonly references; rely on TypeScript `readonly` types to prevent mutation
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 5 — Tick Suspension on Scene Transition
The world tick (setInterval) starts when GameScene starts. What happens when player returns to MainMenu?

A) Tick continues — game world ticks in background even when not viewed (matches idle-game feel)
B) Tick pauses — `stopTick()` on GameScene shutdown; resume on next GameScene start
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 6 — Loot Delivery Atomicity
`deliverLoot` may run out of inventory space partway through items. What's the contract?

A) Best-effort delivery: deliver what fits; overflow goes to corpse; never throws
B) All-or-nothing: pre-compute whether all items fit; if not, all overflow to corpse together
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 7 — Mob Spawn Position
Currently no positional data exists in MobInstance. Should we add a placeholder for future use?

A) Add `position?: { x: number; y: number }` optional field to MobInstance for future Phaser sprite positioning; populated by the spawner (random within zone bounds) but unused for v1.0 combat math
B) No — v1.0 has no positional combat; UI panels reference mobs by ID and render them in a list/abstract sense; add position when zone backgrounds + sprites land
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 8 — Combat Engagement Race Condition
Q9 + Q8 from FD: aggro and assists can both fire MOB_ENGAGED_PLAYER events. If both fire on the same tick (kill triggers assist → next tick aggro rolls), how is the double-engage prevented?

A) `isAggroed` flag check (already in design): mob with `isAggroed: true` is skipped by aggro tick
B) All of A + CombatEngine (Unit 4) is the final arbiter: it ignores MOB_ENGAGED_PLAYER events while combat is already active
C) Other (please describe after [Answer]: tag below)

[Answer]: B
