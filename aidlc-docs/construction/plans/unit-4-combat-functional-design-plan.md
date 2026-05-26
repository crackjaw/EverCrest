# Unit 4 (Combat System) — Functional Design Plan

## Plan Overview

Unit 4 implements the central gameplay loop: the 6-second combat tick, hit/damage/XP formulas, buff lifecycle, and the AutomationSystem (purchasable idle abilities). The questions below lock in formulas and behaviors.

Please fill in each `[Answer]:` tag and let me know when done.

---

## Artifacts to Produce

- [x] `domain-entities.md` — CombatState, AutomationState, AutomationAbility types
- [x] `business-logic-model.md` — combat tick flow, cast flow, automation tick, AP earning
- [x] `business-rules.md` — hit/damage/XP formulas, AP costs and unlock gates

---

## Functional Design Questions

### Question 1 — Combat Tick Rate
EverQuest used a 6-second server tick. Should EverCrest match that?

A) 6s ticks (EQ-authentic; one swing every 6 seconds; idle game friendly)
B) 3s ticks (compromise; doubles the action density without being twitchy)
C) Use each weapon's `damage.delayMs` (per-weapon attack timer; matches modern MMOs)
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 2 — Hit Chance Formula
What formula determines whether an attack lands?

A) Simple ratio: `hitChance = clamp(0.10, 0.95, attackerATK / (attackerATK + defenderAC))`
B) Level-aware: A's formula + level-differential adjustment (e.g., −5% per level mob is over player; +5% per level player is over mob)
C) EQ-style: `hitChance = 0.85 + (attackerSkill / 200) - (defenderAC / (defenderAC + 100))` (skill-driven)
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 3 — Melee Damage Formula
On a successful hit, how much damage?

A) Random within weapon range: `damage = rand(weapon.min, weapon.max) + floor(STR / 10)`
B) Skill-bonus: A's formula + `floor(weaponSkill / 20)` (skill matters)
C) STR + level scaling: `damage = rand(weapon.min, weapon.max) + floor(STR / 8) + floor(level / 3)`
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 4 — Spell Damage Formula
For damage spells:

A) Use the spell's declared `damageRange` directly (no scaling): `damage = rand(spell.damageRange.min, spell.damageRange.max)`
B) Primary-stat scaling: A's formula + `floor(primaryStat / 5)`
C) Level + primary-stat: B's formula + `floor(level / 2)`
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 5 — XP Reward Formula
How much XP does the player earn per kill?

A) Flat `mobDef.xpReward` (no level diff adjustment)
B) Level-diff scaling: `xp = mobDef.xpReward * (1 + (mobLevel - playerLevel) * 0.05)` clamped to `[0.5x, 2.5x]`
C) Stricter: `xp = mobDef.xpReward * pow(1.05, mobLevel - playerLevel)` (exponential)
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 6 — Buff Stacking Rules
When the player casts the same buff twice, what happens?

A) Refresh: new duration replaces old; effects don't stack
B) Stack: a second BuffInstance is added; effects sum
C) Refresh + take stronger: if new effect > old effect, replace; otherwise keep old
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 7 — Player Death Recovery UX
When the player dies, what's the experience?

A) Instant respawn at zone entrance after a 5-second "you have died" overlay; XP debt applied; gear intact
B) Modal popup: "You have died. Press OK to respawn" → respawn at zone entrance
C) Auto-respawn at MainMenu (player must re-enter a zone)
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 8 — Automation Abilities (AP Catalog)
The AutomationSystem has purchasable abilities. Which set ships in v1.0?

A) Minimal (3): Auto-Attack, Auto-Pull, Auto-Rest
B) Standard (5): Auto-Attack, Auto-Pull, Auto-Rest, Auto-Loot, Camp Script (full automation)
C) Full (6): All of B + Auto-Sell (vendors quest items / common gear)
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 9 — AP Earning
Where do Automation Points come from?

A) Level-up bonus: +5 AP per level (so by level 60, player has ~300 AP)
B) Milestone-based: kills (1 AP per 10 kills), level-ups (5 AP each), zone-first-clear (20 AP each)
C) Combat XP fraction: 1% of XP awarded converts to AP, rounded down
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 10 — Automation Mode Activation
How does the player switch between active and idle modes?

A) Toggle button: explicit "Engage Camp Script" button in the combat UI; player picks when to go idle
B) Auto-engage when purchased: once Camp Script is bought, the game runs automation automatically when the player is idle for 30 seconds
C) Always active: any purchased automation ability is always in effect (Auto-Attack always fires; Auto-Pull always pulls)
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 11 — Spell Cast Interruption
If a player starts casting a spell with a 3-second cast time and takes damage, what happens?

A) No interruption: spells always complete (player-friendly; idle-friendly)
B) Interrupt chance: damage during cast has a 25% chance to interrupt the spell (mana wasted)
C) Always interrupted by damage (EQ-style "stun" mechanic)
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 12 — CombatScene Role
The CombatScene is launched on top of GameScene during combat. What does it do?

A) Visual effects only: hit sparks, spell projectiles, damage numbers, no logic; subscribes to combat events
B) Visual effects + combat UI: also renders the action bar (memorized spell hotkeys) and target info; some logic
C) Other (please describe after [Answer]: tag below)

[Answer]: B
