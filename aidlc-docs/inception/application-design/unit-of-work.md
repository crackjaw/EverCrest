# EverCrest — Units of Work

## Decomposition Decisions (from unit-of-work-plan.md)

| Decision | Choice |
|---|---|
| Unit Boundaries | 7 units — Audio merged into Core Setup |
| Build Order | Dependency-driven with parallel branches |
| Code Organization | Single package — root `package.json`, all units under `src/` |
| Unit 1 Scope | Scaffold + Data layer (DataManager + JSON populated with v1.0 content) |
| JSON Data Ownership | Unit 1 owns and populates all JSON game data upfront |
| v1.0 Classes | Warrior, Magician, Druid |
| v1.0 Zones | Surefall Glade → Blackburrow → Everfrost → Highpass Hold → Kithicor Forest |

---

## Code Organization Strategy (Greenfield, Single Package)

```
EverCrest/                          # workspace root
├── package.json                    # single npm package
├── package-lock.json               # committed (SECURITY-10)
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts
├── .github/workflows/ci.yml        # lint + test + build + deploy
├── index.html
├── public/
│   ├── _headers                    # GitHub Pages security headers
│   ├── data/                       # JSON game data
│   └── assets/                     # sprites + audio
├── src/                            # all 7 units live here as subdirectories
│   ├── boot/                       # Unit 1
│   ├── core/                       # Unit 1
│   ├── data/                       # Unit 1
│   ├── scenes/                     # Unit 1 (Boot/Preload/MainMenu) + Unit 4 (Combat)
│   ├── systems/                    # Units 2, 3, 4, 6, 7
│   ├── ui/                         # Unit 5
│   ├── audio/                      # Unit 1 (merged)
│   └── utils/                      # Unit 1 (Logger, Checksum, SaveMigrator)
└── tests/
    ├── unit/                       # example-based tests per unit
    └── pbt/                        # property-based tests (*.pbt.test.ts)
```

---

## Unit Definitions

### Unit 1 — Core Setup + Audio + Data

**Purpose**: Establish the project scaffold, Phaser bootstrap, all infrastructure utilities, the data layer with fully-populated v1.0 game data, and the audio system.

**Components Owned**:
- `BootScene`, `PreloadScene`, `MainMenuScene`
- `GameManager`, `GameState` (skeleton types only), `EventBus`, `GameEvents`
- `DataManager` + all TypeScript data type interfaces (`MobDefinition`, `ItemDefinition`, etc.)
- `AudioManager`
- `Logger`, `ChecksumUtil`, `SaveMigrator` (utility stubs)

**Artifacts Produced**:
- Vite + TypeScript + Phaser 3 project scaffold (`package.json`, `tsconfig.json`, `vite.config.ts`)
- Vitest + fast-check testing setup
- GitHub Actions CI workflow (lint, test, build, deploy to Pages)
- `public/_headers` file with all required security headers (SECURITY-04)
- All 6 JSON data files populated with v1.0 content:
  - `classes.json` — Warrior, Magician, Druid definitions with starting stats and spell lists
  - `zones.json` — 5 zones with connections, mob pools, music track references
  - `mobs.json` — full mob roster for all 5 zones (~30-50 mob types)
  - `items.json` — item database (~50 items: weapons, armor, accessories, consumables)
  - `spells.json` — spell lists for Magician and Druid (~30 spells total)
  - `loot-tables.json` — mob-to-loot probability mappings
- Audio assets: 5 zone music tracks (OGG/MP3) + 8 SFX files
- Boot → Preload → MainMenu scene chain functional with title screen

**Acceptance Criteria**:
- `npm run dev` starts a local Phaser game showing title screen
- `npm run test` passes with empty test suite scaffold
- `npm run build` produces deployable `dist/`
- GitHub Actions workflow runs green on push
- All JSON files validate against their TypeScript type definitions
- DataManager can resolve any class/zone/mob/item/spell/loot-table by ID

**Estimated Complexity**: Moderate — touches many concerns but most are well-trodden Phaser/Vite setup paths

---

### Unit 2 — Character System

**Purpose**: All player character logic — stats, leveling, equipment, spells, death.

**Components Owned**:
- `CharacterSystem`
- `CharacterState`, `InventoryState` (added to GameState)
- Stat calculation logic, derived stats, XP curves, death penalty (XP debt)
- Spell memorization (9-slot EQ-style spell bar)

**Artifacts Produced**:
- `CharacterSystem.ts` implementing all methods from `component-methods.md`
- Stat formulas (HP per STA, MP per INT/WIS, AC from gear+AGI, ATK from STR+gear)
- XP curve table (Level 1 → 60, EQ-feel logarithmic growth)
- Death penalty formula (XP debt = % of current level XP)
- Equipment slot validation per item type (e.g., 2H weapons block Secondary slot)
- Class-specific stat distributions on init

**Acceptance Criteria**:
- Can initialize a Warrior/Magician/Druid with correct starting stats
- `addExperience()` correctly triggers level-up events at curve thresholds
- Equip/unequip recalculates derived stats deterministically
- Memorize/unmemorize spell respects class restrictions (Warriors can't memorize)
- Death penalty applies; subsequent kills reduce debt before granting XP
- PBT: stat recalc is deterministic; equip→unequip→equip round-trip preserves state

**Estimated Complexity**: Moderate — formula-heavy, lots of edge cases

---

### Unit 3 — World System

**Purpose**: Zones, mob spawning, and loot generation.

**Components Owned**:
- `WorldSystem`
- `WorldState` (added to GameState): active zone, mob instances, spawn timers
- `MobInstance` lifecycle
- Zone navigation with travel validation

**Artifacts Produced**:
- `WorldSystem.ts` implementing all methods from `component-methods.md`
- Mob spawner with configurable rates per zone
- Loot roller (weighted random against loot table)
- Zone connection graph traversal (player can only travel to adjacent zones)
- Zone background sprite swap coordination with GameScene

**Acceptance Criteria**:
- `travelTo(zoneId)` validates adjacency and emits ZONE_CHANGED
- `MobSpawner` maintains zone's target mob count (respawns dead mobs after timer)
- `rollLoot(mobInstance)` produces items consistent with mob's loot table probabilities
- PBT: loot table rolls have correct probability distribution over many samples

**Estimated Complexity**: Moderate

---

### Unit 4 — Combat System

**Purpose**: The 6-second tick combat loop — the heart of the gameplay.

**Components Owned**:
- `CombatEngine`, `AutomationSystem`
- `CombatScene` (Phaser scene for combat visual effects)
- `CombatState`, `AutomationState` (added to GameState)
- Combat formulas (hit chance, melee damage, spell damage, XP reward)
- Buff/debuff lifecycle

**Artifacts Produced**:
- `CombatEngine.ts` — 6s tick loop, all combat calculations
- `AutomationSystem.ts` — AP currency, automation ability tree, idle-mode tick runner
- `CombatScene.ts` — visual effects driven by EventBus combat events
- Hit chance formula (ATK vs AC + level differential cap)
- Damage formula (deterministic range per attack with RNG within range)
- XP reward formula (mob level, player level, base XP, group bonus)
- Buff timer system (duration countdown, expire events)
- Automation abilities: Auto-Attack, Auto-Pull, Auto-Rest, Auto-Loot, Camp Script, Auto-Sell

**Acceptance Criteria**:
- Active combat: melee swings resolve correctly each tick; spell casting with mana cost works
- Idle mode: when enabled, AutomationSystem runs full combat loop autonomously
- AP earned at correct milestones (level-up, mob kill counts)
- Purchased automation abilities apply in idle mode
- PBT: hit chance always in [0, 1]; damage always non-negative; XP reward monotonically increases with mob level relative to player

**Estimated Complexity**: High — central to gameplay, many interacting formulas, PBT-heavy

---

### Unit 5 — UI System

**Purpose**: All EQ-style HTML/CSS panels with full window management.

**Components Owned**:
- `UIManager`
- `Panel` (abstract base class with drag/resize/close/minimize)
- 7 panel subclasses: `CharacterSheetPanel`, `InventoryPanel`, `SpellBookPanel`, `CombatLogPanel`, `BuffBarPanel`, `TargetWindow`, `MiniMapPanel`
- `UILayoutState` (added to GameState)
- HTML overlay container management
- CSS theming (EQ chrome, pixel fonts, color palette)

**Artifacts Produced**:
- `UIManager.ts` and `Panel.ts` base class
- 7 panel implementations
- `src/ui/styles/` — CSS for EQ chrome, panel borders, font stack
- Window management: drag with mouse/touch, resize handle, close/minimize buttons, click-to-front z-ordering
- Panel layout persistence (positions/sizes saved to GameState on move/resize)

**Acceptance Criteria**:
- All 7 panels render correctly with current GameState data
- Each panel can be dragged, resized, minimized, and closed
- Panel positions persist across browser refreshes (via Persistence Unit)
- EventBus event listeners trigger appropriate panel re-renders
- WCAG 2.1 AA color contrast met for all panel text

**Estimated Complexity**: High — many panels, drag/resize complexity, lots of CSS

---

### Unit 6 — Persistence System

**Purpose**: Save, load, export, import, and auto-save.

**Components Owned**:
- `PersistenceSystem`
- `SaveMigrator` (full implementation; Unit 1 only stubs it)
- `ChecksumUtil` (full implementation)
- Save schema versioning

**Artifacts Produced**:
- `PersistenceSystem.ts` implementing all methods from `component-methods.md`
- Save format with `saveVersion` field for migrations
- SHA-256 checksum generation and verification (SECURITY-13)
- Auto-save timer (30s interval) + event-triggered saves
- Export: triggers browser download of `evercrest_save.json`
- Import: file upload, JSON schema validation (SECURITY-05), migration if needed
- Migration registry pattern for handling save version upgrades

**Acceptance Criteria**:
- `save()` writes to localStorage; `load()` produces identical state
- Save data integrity check rejects tampered saves
- Export downloads valid JSON; import accepts only well-formed JSON
- Auto-save fires every 30s and on key events
- PBT: save→load round-trip preserves entire GameState; migrations from v(n-1) to v(n) preserve all data

**Estimated Complexity**: Moderate — clear scope; security-sensitive

---

### Unit 7 — Prestige System

**Purpose**: Plane of Power ascension — the non-resetting prestige loop.

**Components Owned**:
- `PrestigeSystem`
- `PrestigeState` (added to GameState): ascension count, Planar level, Marks of Ro, purchased Planar upgrades
- Planar XP curve and level bonuses
- Planar Shop UI integration (panel created in Unit 5; logic here)

**Artifacts Produced**:
- `PrestigeSystem.ts` implementing all methods from `component-methods.md`
- Planar level table (PL 1–30) with stat bonuses
- Marks of Ro currency rules (earning rate, tier multipliers)
- Planar upgrade catalog (cosmetic + power upgrades)
- Plane of Time boss-defeat detection logic

**Acceptance Criteria**:
- Ascension trigger fires only after Plane of Time boss defeated
- Ascending does NOT reset character level, gear, or zone progress
- Planar levels grant additional stat bonuses on top of base character stats
- Marks of Ro earned at correct rate based on Planar tier
- PBT: Planar level monotonically increases; ascension count monotonically increases; Marks balance never negative

**Estimated Complexity**: Low–Moderate — relatively isolated; depends mostly on Combat

---

## Summary

| Unit | Components | Complexity | LOC Estimate |
|---|---|---|---|
| 1. Core Setup + Audio + Data | 11 components + all JSON | Moderate | ~2,500 (mostly JSON data) |
| 2. Character System | 1 component | Moderate | ~600 |
| 3. World System | 1 component | Moderate | ~500 |
| 4. Combat System | 3 components | High | ~1,200 |
| 5. UI System | 9 components + CSS | High | ~2,000 |
| 6. Persistence System | 3 components | Moderate | ~500 |
| 7. Prestige System | 1 component | Low–Moderate | ~400 |
| **Total** | **29 components** | — | **~7,700 LOC** |
