# Unit 7 (Prestige System) — Functional Design Plan

## Plan Overview

Unit 7 is the EverQuest "Plane of Power"–styled ascension system. After meeting a threshold, the player ascends, gaining a permanent prestige currency and bonuses, while resetting their main character. Below are focused questions to lock down mechanics.

Please fill in each `[Answer]:` tag and let me know when done.

---

## Artifacts to Produce

- [x] `domain-entities.md` — Prestige types, currency, tier definitions
- [x] `business-logic-model.md` — Ascension flow, bonus application, persistence
- [x] `business-rules.md` — Numbered rules PRE-01 through PRE-N

---

## Functional Design Questions

### Question 1 — Prestige Currency Name
What is the prestige currency called?

A) **Planar Shards** — earned at ascension; spent on permanent upgrades
B) **Velium** (lore-flavored EQ reference)
C) **Ascension Points (AsP)** — distinct from AP (Automation Points from Unit 4)
D) Other (please describe after [Answer]: tag below)

[Answer]:A

---

### Question 2 — Ascension Trigger
What unlocks the ability to ascend?

A) **Level 50 reached** (matches EQ classic level cap; aspirational for v1.0)
B) **Level 20 reached** (early-game accessible; suits incremental pacing)
C) **Total XP threshold** (e.g., 1M lifetime XP across all incarnations)
D) Other

[Answer]:A

---

### Question 3 — What Ascension Resets
On ascension, what is wiped?

A) **Character + inventory + world progress** (full reset to level 1 in tutorial zone — classic prestige)
B) **Character only**; world zone unlocks and corpse cache persist
C) **Character + inventory**; world zones reset; AP balance carries over
D) Other

[Answer]:B

---

### Question 4 — Prestige Currency Earning Rate
How much currency is earned per ascension?

A) **Fixed 1 Shard per ascension** (linear progression; predictable)
B) **Scales with character level at ascension** (`floor(level / 10)` — higher level = more shards)
C) **Scales with lifetime XP** (`floor(lifetimeXP / 100_000)`)
D) Other

[Answer]:B

---

### Question 5 — Bonus Types
What kinds of permanent bonuses can Planar Shards purchase? (Choose multiple if you want all, or pick the dominant approach)

A) **Stat bonuses** (+1 to all stats per tier)
B) **XP multipliers** (+5 % XP per tier)
C) **AP earning multipliers** (+5 % AP per tier)
D) **Starting inventory** (free starter potions / minor gear in new lives)
E) **All four categories** (richest, most complex)

[Answer]:E

---

### Question 6 — Bonus Tier Cap
Should each bonus have a cap?

A) **Hard cap at tier 10 per bonus** (predictable; bounds power creep)
B) **No cap** (unlimited progression; risks runaway power)
C) **Soft cap at tier 5 with exponential cost beyond** (asymptotic curve)
D) Other

[Answer]:C

---

### Question 7 — Plane of Power Zone
Is there a dedicated "Plane of Power" zone visited at ascension?

A) **Yes — POP is a special zone visited briefly during ascension cutscene** (immersive; EQ-flavored)
B) **No — ascension is a modal overlay with stat allocation UI** (simpler; focused)
C) **Yes — POP is a permanent endgame zone unlocked after first ascension; mobs drop rare items**
D) Other

[Answer]:A

---

### Question 8 — Prestige Storage
Where does prestige state live?

A) **Inside the save slot** (each save independently tracks ascensions; prestige resets if save is deleted)
B) **Separate localStorage key** (`evercrest_prestige`) — global across all save slots; survives slot delete
C) Other

[Answer]:A

---

### Question 9 — Prestige UI Surface
How is the prestige UI exposed during gameplay?

A) **Toolbar button** when level threshold met (8th toolbar item swaps Settings → Prestige; Settings moves elsewhere)
B) **Character sheet section** — Prestige tab/section showing shards + bonus tree
C) **Standalone modal** triggered by "Ascend" button on the character sheet (only visible when threshold met)
D) Other

[Answer]: A

---

### Question 10 — Confirmation Flow
What is the ascension confirmation UX?

A) **Single confirmation dialog** with summary of what will be lost + shards earned
B) **Two-step confirmation** (initial dialog → second "Type ASCEND to confirm" textbox)
C) **No confirmation** — players are trusted; reset is intentional
D) Other

[Answer]:C

---

### Question 11 — Cosmetic / Title Rewards
Do ascensions grant titles or cosmetic markers?

A) **Yes — title prefix based on ascension count** ("Aenor the Twice-Born", etc.); visible in character sheet
B) **No — purely mechanical rewards** (stats/XP/AP only)
C) Other

[Answer]:A

---

### Question 12 — Shard Spending UX
How does the player allocate Planar Shards into bonuses?

A) **Linear spending** — pick a bonus, click +; cost = current_tier + 1 shards
B) **Skill-tree style** — bonuses arranged in branches with prerequisites
C) **Flat menu of buttons** — each bonus shows current tier + Buy Next button; no prerequisites
D) Other

[Answer]:B

---
