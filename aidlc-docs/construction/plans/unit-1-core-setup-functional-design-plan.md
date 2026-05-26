# Unit 1 (Core Setup + Audio + Data) — Functional Design Plan

## Plan Overview

Unit 1 establishes all data schemas and the foundation that every other unit depends on. The functional design questions below lock in the data shapes for `classes.json`, `zones.json`, `mobs.json`, `items.json`, `spells.json`, and `loot-tables.json`, plus audio behavior and bootstrap flow.

Please fill in each `[Answer]:` tag and let me know when done.

---

## Artifacts to Produce

- [x] `domain-entities.md` — TypeScript type definitions for all game data shapes
- [x] `business-logic-model.md` — bootstrap sequence, audio cross-fade logic, data validation flow
- [x] `business-rules.md` — data validation rules, save versioning policy, error handling rules
- [x] `frontend-components.md` — MainMenuScene layout and Boot/Preload visual flow

---

## Functional Design Questions

### Question 1 — Class Definition Schema
What fields should a `ClassDefinition` include? (Already decided: Warrior, Magician, Druid)

A) Minimal: `id`, `name`, `description`, `baseStats {STR/STA/INT/WIS/AGI/DEX/CHA}`, `hitPointsPerLevel`, `manaPerLevel`, `startingSpells[]`, `startingSkills[]`
B) Full EQ-style: All of A plus `primaryStat` (drives main combat formula), `manaUser` (boolean), `pureCaster` (boolean), `meleeCapable` (boolean), `armorRestrictions[]`, `weaponRestrictions[]`, `meditation` (can regen mana while sitting)
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 2 — Mob Definition Schema
What fields should `MobDefinition` include?

A) Stats-focused: `id`, `name`, `level`, `hp`, `damageRange {min, max}`, `armorClass`, `xpReward`, `lootTableId`, `respawnSeconds`
B) Full simulation: All of A plus `faction`, `aggro` (does it attack on sight?), `runsAtPercent` (HP% at which mob flees), `assists[]` (mob IDs that come to its aid), `procAbilities[]` (special attacks), `con` (color override for difficulty rating)
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 3 — Item Slot Model
EverQuest had ~21 equipment slots. How comprehensive should v1.0 be?

A) Simplified (8 slots): Primary (1H/2H), Secondary (offhand), Head, Chest, Legs, Hands, Feet, Neck — matches modern RPG conventions
B) Standard EQ (14 slots): Primary, Secondary, Range, Head, Neck, Shoulders, Chest, Arms, Wrists (x2), Hands, Waist, Legs, Feet — most EQ slots without duplicate accessories
C) Full EQ (21 slots): All of B plus Ear (x2), Ring (x2), Charm, Back, Face — full EQ slot system
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 4 — Spell Definition Schema
What fields should `SpellDefinition` include?

A) Damage spells: `id`, `name`, `levelRequired`, `classRestrictions[]`, `manaCost`, `castTimeMs`, `cooldownMs`, `damageRange {min, max}`, `damageType` (fire/cold/magic/poison/disease)
B) Damage + Utility: All of A plus `effectType` (damage/heal/buff/debuff/summon), `buffDuration` (for buffs), `targetType` (self/enemy/ally), `petType` (for Magician pets), `recurringTick` (for HoTs/DoTs)
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 5 — Loot Table Format
How should loot tables encode item drop chances?

A) Weighted list: each entry has `itemId` + `weight`; total weight normalized to compute probability per drop
B) Explicit probability: each entry has `itemId` + `dropChance (0–1)`; rolls each entry independently; multiple items can drop per kill
C) Tiered: `guaranteedDrops[]` + `randomDrops[] { itemId, chance, maxQuantity }` + `rareDrops[] { itemId, chance }` — allows complex multi-item loot
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 6 — Zone Graph Structure
How should zone connections be modeled?

A) Adjacency list: each zone has `connectedZones[]` (zone IDs); travel between adjacent zones only; bidirectional implied
B) Directed edges with conditions: each connection has `fromZoneId`, `toZoneId`, `unlockCondition` (e.g., level requirement, item required); allows one-way passages
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 7 — Audio Format and Strategy
What audio asset format and loading strategy?

A) OGG only — best browser compression, smaller files, supported in Chrome/Firefox/Edge/Safari 14+
B) OGG primary + MP3 fallback — maximum compatibility (older Safari versions)
C) MP3 only — universal compatibility, slightly larger files
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 8 — Music Cross-fade Behavior
How should zone music transitions work?

A) Hard cut: stop current track, start new track instantly (simplest)
B) Cross-fade 500ms: brief overlap; common in retro games
C) Cross-fade 2000ms: longer atmospheric transition (more immersive)
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 9 — Data Validation Strategy
What should happen if a JSON data file fails to load or contains invalid data?

A) Fail-fast: show error screen, block game start, log details to console (safest; ensures clean state)
B) Skip invalid entries: log warnings to console, load whatever validates; continue with partial data (resilient but risky)
C) Fail-fast in dev, skip in prod: developer sees errors immediately; players get graceful degradation
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 10 — Save Schema Version Migration Strategy
How should save schema migrations work when the data shape changes between versions?

A) Versioned migrators: each save has a `saveVersion` field; migration registry runs N→N+1 migrations sequentially until current version reached
B) Last-known-good fallback: if migration fails, offer to reset to a fresh character (player retains nothing)
C) Hybrid: migrations attempted first; on failure, prompt user to either reset or export the broken save for manual recovery
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 11 — Main Menu Layout
What should the MainMenuScene look like?

A) Classic minimalist: centered EverCrest logo, "New Character" and "Continue" buttons (if save exists), small "Settings" link in corner
B) EQ-themed selection screen: parchment background, character portrait preview (if save exists), buttons styled as wooden plaques, ambient music
C) Server-select style: mimics EQ's classic server-select screen with a list ("EverCrest Live" as the only server) and a "Play" button
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 12 — Logger Configuration
How should the client-side `Logger` work? (SECURITY-03 compliance)

A) Console-only with levels: `debug`, `info`, `warn`, `error`; `debug` stripped in production; structured output (timestamp, level, message, context)
B) Console + ring buffer: same as A, plus in-memory ring buffer (last 500 messages) viewable via debug panel; useful for player bug reports
C) Other (please describe after [Answer]: tag below)

[Answer]: B
