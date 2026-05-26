# Unit 2 (Character System) — Functional Design Plan

## Plan Overview

Unit 2 implements the player character: stats, leveling, equipment, spell memorization, and death penalty. The questions below lock in the formulas and rules. EQ-feel is the goal, but exact EQ values aren't required.

Please fill in each `[Answer]:` tag and let me know when done.

---

## Artifacts to Produce

- [x] `domain-entities.md` — CharacterState, InventoryState, MemorizedSpellSlot, equipment-slot type guards
- [x] `business-logic-model.md` — level-up flow, equip/unequip flow, death/debt flow, memorization rules
- [x] `business-rules.md` — XP curve formula, stat formulas, encumbrance rules, level/skill caps

---

## Functional Design Questions

### Question 1 — XP Curve Formula (Level 1 → 60)
How should XP required to level scale?

A) Logarithmic (EQ-feel): `xpToNext = 200 * level^2.5` — gentle ramp early, brutal in 50s; matches classic EQ pacing where mid-game grinds dominate
B) Polynomial moderate: `xpToNext = 100 * level^2` — steady scaling; reasonable time-to-cap
C) Custom table: hand-tuned per level (allows tutorial fast-track, brutal endgame, etc.) — specify after [Answer]: tag if D
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 2 — Death Penalty Mechanic
What happens when the player dies?

A) XP debt (EQ-style): on death, accrue debt = 10% of current level's XP-to-next; future XP first pays off debt before granting level progress; cannot lose a level
B) XP loss: lose flat % of current XP toward next level; can de-level if XP drops below current level threshold
C) No penalty: instant respawn, no XP impact (player-friendly but un-EQ-like)
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 3 — Stat Gain Per Level
How do base stats grow as the character levels?

A) Fixed per-class table: each class gains predetermined stat values per level (warrior +2 STR/+2 STA, magician +2 INT/+1 WIS, etc.); no player choice
B) Player allocation: 3 stat points per level the player can distribute; allows respec via consumable item (post-v1.0)
C) Hybrid: small fixed gains + 1 free point to allocate; minimal player choice without overwhelming
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 4 — Derived Stat Formulas
What formulas drive derived stats (HP, MP, AC, ATK)?

A) Simple multipliers:
   - `maxHP = baseHP + level * hpPerLevel + STA * 4 + equipment.hpBonus`
   - `maxMP = baseMP + level * mpPerLevel + primaryStat * 5 + equipment.manaBonus` (0 for non-mana classes)
   - `AC = (AGI / 4) + equipment.acBonus`
   - `ATK = STR + (DEX / 2) + equipment.weapon.damage.max + level`
B) EQ-style with diminishing returns past stat 200: stats give full value up to 200, half beyond; otherwise same shape as A
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 5 — Spell Memorization Mechanic
How do memorized spell slots work?

A) Free swap when out of combat: player can drag any known spell into a memorized slot anytime outside an active combat encounter; in combat slots are locked
B) Brief cast-time lock: memorize/un-memorize takes 3-second cast time (matches EQ's "scribing" wait); cannot be done during combat
C) Limited swaps per zone: 3 free swaps per zone-entry; additional swaps cost mana (EQ-inspired but more permissive)
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 6 — Equipment Slot Validation
What restrictions apply when equipping items?

A) Type + class + level only: item must match the target slot's type, allowed class, and level requirement; no other constraints
B) All of A + 2H weapons occupy both Primary AND Secondary slots: equipping a 2H Slashing weapon auto-unequips any Secondary item; equipping a Secondary while wielding a 2H unequips the 2H first
C) All of B + plate/chain armor weight restrictions per class (warriors can wield anything; druids can't equip plate even if level/class permitted): redundant with class restrictions but ensures armor-type rules
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 7 — Encumbrance / Weight Limits
Should carry weight matter?

A) Yes — STR-based: max weight = STR * 1 (in stones); over capacity blocks combat actions and increases stamina drain
B) Yes — softcap only: warn the player visually but don't enforce penalties
C) No — ignore weight entirely for v1.0; weight field on items is informational only
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 8 — Skill Caps Per Class
EverQuest had skill caps (e.g., Warrior 1H Slashing capped at `5 * level`). Should v1.0 enforce skill caps?

A) Yes — each class has per-skill caps tied to level (matches EQ; ATK/spell-damage formulas use min(actual_skill, cap))
B) No — skills don't matter mechanically in v1.0; class-restriction is enough; revisit post-v1.0
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 9 — Resting / Meditation Regen
How fast do HP and MP regenerate?

A) Sitting boost (EQ-style): standing/walking = slow tick regen; sitting/resting = much faster tick regen (3-5x); meditation skill required for casters to regen mana while sitting (Druid, Magician — both already have `meditation: true`)
B) Always full: continuous fast regen regardless of stance; simpler for idle play
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 10 — Resurrection / Corpse Run (v1.0 Scope)
EverQuest required corpse runs after death. What's in scope for v1.0?

A) No corpse run: on death, player respawns at zone entrance with all gear intact; XP debt is the only penalty
B) Simplified corpse run: gear stays at death location; player respawns naked and must walk back; gear despawns after 30 minutes
C) Other (please describe after [Answer]: tag below)

[Answer]: A
