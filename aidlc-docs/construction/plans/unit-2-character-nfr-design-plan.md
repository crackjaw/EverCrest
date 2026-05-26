# Unit 2 (Character System) — NFR Design Plan

## Plan Overview

NFR Requirements locked in the budgets and policies. This plan resolves the remaining design-pattern questions before code generation.

Please fill in each `[Answer]:` tag and let me know when done.

---

## Artifacts to Produce

- [x] `nfr-design-patterns.md` — Result types, container addressing, stat aggregation, recalc lifecycle
- [x] `logical-components.md` — IdGenerator, InventoryHelpers, equipment-bonus accumulator, buff-hook interface

---

## Selected Defaults (proceed-without-explicit-answers)

User signaled "done" with blank answers; defaults applied:

- Q1 → B (structured discriminated union)
- Q2 → B (auto-spill on unequip; block on overflow)
- Q3 → A (synchronous recalc after every mutation)
- Q4 → A (Unit 2 owns BuffStore interface)
- Q5 → A (string literal union of failure codes)
- Q6 → B (batched SKILL_UPS event per combat tick)
- Q7 → B (auto-save 2s debounce)
- Q8 → B (pending allocation with Confirm button)

---

## NFR Design Questions

### Question 1 — Item Addressing Scheme
With the new container-based inventory (Q4 from NFR Reqs), how should the public API refer to a slot location?

A) Flat addressing: every slot has a unique numeric ID (0-7 for containers, 8+ for bag sub-slots); operations take `slotId: number`
B) Structured location: discriminated union — `{ kind: 'equipment', slot: EquipmentSlot } | { kind: 'container', index: number } | { kind: 'bag-sub', containerIndex: number, slotIndex: number }`
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 2 — Bag Contents on Unequip
What happens when the player tries to unequip a bag that still has items inside?

A) Block the action: return failure `{ ok: false, reason: 'bag_not_empty' }`; player must empty the bag first
B) Auto-spill into available top-level container slots; if not enough room, block the action
C) Force-move contents into top-level slots; drop overflow onto the ground (dropped items lost in v1.0)
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 3 — Recalc Lifecycle (Pattern S-01 follow-up)
When does `recalculateDerivedStats()` fire?

A) Synchronously at the end of every public mutation method (equip, unequip, allocate, addExperience after level-up)
B) Lazy-on-read with a dirty flag (deferred until next `getMaxHP()` / `getMaxMP()` call) — superficially conflicts with Q1=A from NFR Reqs but only affects when the read happens, not whether it caches
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 4 — Buff System Hook (Unit 4 Integration Point)
Unit 4 (CombatEngine) will apply temporary buffs that modify stats. What's the contract between Unit 2 and Unit 4?

A) Unit 2 exposes a `BuffStore` interface: Unit 4 calls `addBuff(buff)` / `removeBuff(id)`; Unit 2 maintains the active buff list internally and aggregates buff stat bonuses into derived calculations
B) Unit 2 takes a list of active buffs at compute time: Unit 4 holds the buff list; on every stat read, Unit 4 passes `activeBuffs[]` to Unit 2's stat formula
C) Unit 2 exposes a stat-modifier interface: each active buff registers as a stat-modifier function `(baseStats) => modifiedStats`; CharacterSystem chains them at compute time
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 5 — Result Type Convention
Unit 2 uses `{ ok: true } | { ok: false, reason: '...' }` per NFR-U2 SECURITY-15 compliance. What level of detail in reasons?

A) String literal union of failure codes (`'class_restricted' | 'level_too_low' | ...`) — type-safe, exhaustive
B) Reason objects: `{ code: string, message: string, context?: object }` — richer for UI display
C) Hybrid: `{ code: '...' }` always; optional `context` for additional data needed by UI
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 6 — Skill-Up Events
When `practiceSkill()` increases a skill, how should the event be emitted?

A) Emit one `SKILL_UP` event per skill-up tick (one combat tick could generate many; allows fine-grained UI animations)
B) Batch per combat tick: collect skill-ups in a list and emit a single `SKILL_UPS` event at end of tick (less event spam)
C) No event in v1.0; skill values are read directly when UI re-renders
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 7 — Auto-Save Throttling
Equipping during combat could fire many auto-saves in quick succession. Should auto-save be throttled?

A) No throttle: every equip triggers immediate save (NFR-U2-PERS-01 says equip triggers save; trust the localStorage write is fast)
B) Throttle to once per 2 seconds: rapid-fire equips collapse into one save (debounce)
C) Throttle only during active combat; out-of-combat equips save immediately
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 8 — Stat Allocation UI Pattern
The Character Sheet panel (Unit 5) will need to render stat-allocation buttons. What's the interaction model?

A) Single-click commits: each click of the "+ STR" button immediately spends a point and saves
B) Pending commit: player allocates points in the UI; clicks "Confirm" to commit all at once (allows preview before commit)
C) Other (please describe after [Answer]: tag below)

[Answer]: A
