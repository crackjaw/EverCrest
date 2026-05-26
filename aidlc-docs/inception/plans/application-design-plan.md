# EverCrest — Application Design Plan

## Plan Overview

This plan defines the high-level component architecture for EverCrest before unit decomposition begins.
Please answer each question below by filling in the letter choice after the `[Answer]:` tag.

Let me know when you're done and I'll generate the full application design artifacts.

---

## Design Artifacts to Generate

- [x] `components.md` — component definitions, names, and high-level responsibilities
- [x] `component-methods.md` — method signatures and interface contracts per component
- [x] `services.md` — service definitions and orchestration patterns
- [x] `component-dependency.md` — dependency matrix and communication patterns
- [x] `application-design.md` — consolidated design document

---

## Design Questions

### Question 1 — Phaser Scene Architecture
How should Phaser scenes be structured?

A) Minimal (2 scenes): `BootScene` (preload assets) + `GameScene` (entire game in one persistent scene)
B) Standard (4 scenes): `BootScene` → `PreloadScene` → `MainMenuScene` → `GameScene`
C) Extended (5+ scenes): Boot + Preload + MainMenu + GameScene + separate CombatScene (allows scene-level transitions between exploration and active combat)
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 2 — UI Architecture
The requirements specify a hybrid visual style (pixel art Phaser canvas + EQ-style text panels). How should the HTML/CSS panels relate to the Phaser canvas?

A) Full overlay: Phaser canvas renders the game world only; all EQ-style panels (character sheet, inventory, combat log, etc.) are HTML/CSS DOM elements layered over the canvas via absolute CSS positioning
B) Phaser-native UI: All panels built as Phaser GameObjects (Graphics, Text, Container) — no HTML/CSS for panels; fully within the Phaser rendering context
C) Hybrid split: Game world + buff/target HUD in Phaser; heavyweight panels (inventory, character sheet, spell book) in HTML/CSS DOM
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 3 — State Management Pattern
How should game state (character data, combat state, inventory, zone, progression) be shared between systems?

A) Central singleton `GameState` object — all systems hold a reference and read/write it directly; simplest approach, tight coupling acceptable for single-player game
B) Event-driven via Phaser EventEmitter — systems emit and listen to events; loose coupling, but event spaghetti risk in complex systems
C) Layered: central `GameState` for data storage + `EventBus` (Phaser EventEmitter) for notifications — state is read directly, changes are announced via events
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 4 — Service Organization
How should game services (CombatService, AudioService, SaveService, etc.) be wired together?

A) Static singletons: each service is a module-level singleton (e.g., `export const CombatService = new CombatServiceImpl()`); imported directly where needed
B) Central `GameManager`: one top-level class owns and initializes all services; passes them as constructor arguments to systems that need them (dependency injection lite)
C) Service Locator: a `ServiceRegistry` class holds named service instances; components look up services by name at runtime
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 5 — Game Data Architecture
Where should static game data (class definitions, zone configs, mob stat tables, item databases, spell lists) live?

A) TypeScript `const` objects: all data defined in `.ts` files as typed constants; compile-time checked, tree-shakeable, no async loading needed
B) JSON files: all data in `.json` files loaded at runtime by Phaser's asset loader; easier to edit without recompile, supports future modding
C) Hybrid: small/structural data (class definitions, zone graph) as TypeScript `const`; large tables (mob database, item database) as JSON loaded at runtime
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 6 — Component Granularity
How granular should the game components be?

A) Fine-grained: separate classes for each concern (e.g., `DamageCalculator`, `HitChanceCalculator`, `SpellResolver`, `ExperienceCalculator` all separate)
B) Coarse-grained: group related concerns into fewer, larger components (e.g., `CombatEngine` handles all combat math internally; `CharacterSystem` handles all character logic)
C) Domain-driven: components map 1-to-1 with EQ's systems (e.g., `SpellSystem`, `SkillSystem`, `FactionSystem`, `GuildSystem`) regardless of size
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 7 — EQ Panel Window Management
EverQuest's UI is famous for draggable, resizable, closeable panels. How should this be implemented?

A) Simple fixed layout: panels are fixed-position CSS regions (no drag/resize); layout matches classic EQ default UI
B) Draggable panels: panels can be dragged to any screen position and their positions are saved in localStorage; no resize
C) Full EQ window management: panels are draggable, resizable, closeable, and minimizable; positions/sizes saved in localStorage
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 8 — Automation Unlock Model
As the player progresses from active to idle gameplay, how should automation be unlocked?

A) Level-gated: each automation feature unlocks at a specific character level (e.g., auto-attack at Level 5, auto-pull at Level 15, full camp script at Level 30)
B) Ability-purchased: automation features are purchased with a special currency (Spell Points or AA-equivalent) earned through gameplay
C) Milestone-gated: automation unlocks when the player completes a specific in-game achievement (e.g., "defeat 100 goblins" unlocks auto-pull for that zone)
D) Other (please describe after [Answer]: tag below)

[Answer]: B
