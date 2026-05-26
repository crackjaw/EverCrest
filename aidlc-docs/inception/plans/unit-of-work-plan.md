# EverCrest — Unit of Work Plan

## Plan Overview

Based on the Application Design (25 components across 5 categories), the system decomposes into 8 units of work. This plan confirms unit boundaries, build order, and code organization before generating the formal unit artifacts.

Please answer each question by filling in the letter choice after the `[Answer]:` tag.
Let me know when you're done.

---

## Units to Generate

- [x] `unit-of-work.md` — unit definitions, responsibilities, and component assignments
- [x] `unit-of-work-dependency.md` — dependency matrix and build order
- [x] `unit-of-work-story-map.md` — feature/requirement mapping per unit

---

## Proposed Unit Breakdown (from Application Design)

| # | Unit | Components Included |
|---|---|---|
| 1 | Core Setup | BootScene, PreloadScene, MainMenuScene, GameManager, GameState, EventBus, DataManager, Logger, ChecksumUtil, Vite config, CI/CD, `_headers` |
| 2 | Character System | CharacterSystem, all CharacterState types, class/spell/item JSON data |
| 3 | World System | WorldSystem, all ZoneDefinition/MobDefinition JSON data, zone backgrounds |
| 4 | Combat System | CombatEngine, AutomationSystem, CombatScene |
| 5 | UI System | UIManager, Panel base class, all 7 Panel subclasses, HTML/CSS overlay |
| 6 | Persistence System | PersistenceSystem, SaveMigrator, export/import |
| 7 | Audio System | AudioManager, zone music tracks, SFX assets |
| 8 | Prestige System | PrestigeSystem, Planar progression, Marks of Ro |

---

## Decomposition Questions

### Question 1 — Unit Boundary Confirmation
Does the proposed 8-unit breakdown look right to you, or would you like to adjust it?

A) Confirmed as-is — proceed with all 8 units exactly as proposed
B) Combine Units 7 (Audio) and 1 (Core Setup) — audio initialization is closely tied to Phaser bootstrap, making one larger unit simpler
C) Split Unit 5 (UI System) into two — Panel base + window management as Unit 5a, and the 7 individual panel implementations as Unit 5b
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 2 — Build Order
The proposed build order is: Unit 1 → Units 2+3+7 in parallel → Unit 4 → Units 5+6+8 in parallel.
Is this the right sequencing priority?

A) Confirmed — build in the proposed dependency order
B) Prioritize playability first — do Unit 1 → 3 (World) → 4 (Combat) → 2 (Character) before UI/Persistence/Audio
C) Strictly sequential — build one unit fully before starting the next (simpler to track progress)
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 3 — Monorepo / Code Organization
EverCrest is a single Phaser game (not microservices). How should the source code be organized?

A) Single package — one `package.json` at the root; all 8 units live under `src/` as directories (e.g., `src/systems/`, `src/ui/`); one build produces the full game
B) Separate packages (monorepo) — each unit is an npm workspace package under `packages/`; units import each other as workspace dependencies
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 4 — Unit 1 Scope (Core Setup)
What should Unit 1 establish beyond the Phaser + Vite scaffold?

A) Minimal scaffold only — project setup, Phaser init, empty scenes, Vite config, GitHub Actions, testing setup, `_headers`; no game logic
B) Scaffold + data layer — all of A plus DataManager, all JSON data files populated with v1.0 content (classes, zones, mobs, items, spells)
C) Scaffold + data layer + GameState skeleton — all of B plus empty GameState type definitions and GameManager shell (no domain logic yet)
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 5 — JSON Data Ownership
The game data files (`classes.json`, `zones.json`, `mobs.json`, `items.json`, `spells.json`, `loot-tables.json`) need to be created with actual v1.0 content. Which unit should own populating them?

A) Unit 1 (Core Setup) — create all JSON files with full v1.0 content upfront so all later units can reference real data immediately
B) Each domain unit owns its data — Unit 2 populates `classes.json` and `spells.json`, Unit 3 populates `zones.json` and `mobs.json`, Unit 4 populates `loot-tables.json`, etc.
C) Unit 1 creates stubs (empty arrays/objects); each domain unit fills in its own data during implementation
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 6 — v1.0 Content Choices
The requirements call for 1–3 playable classes and 3–5 zones. Which specific EQ classes and zones should v1.0 include?

A) 3 classes: **Warrior** (melee tank), **Magician** (pet mage), **Druid** (healer/nuker hybrid) — 5 zones: Surefall Glade (tutorial) → Blackburrow → Everfrost → Highpass Hold → Kithicor Forest
B) 3 classes: **Warrior**, **Cleric** (healer), **Wizard** (pure nuker) — 5 zones: Qeynos Hills (tutorial) → West Karana → East Karana → Highpass Hold → Kithicor Forest
C) 2 classes: **Warrior**, **Necromancer** (pet/DoT) — 3 zones: Crushbone → Unrest → Mistmoore (classic EQ dungeon trio)
D) Other (please describe after [Answer]: tag below)

[Answer]: A
