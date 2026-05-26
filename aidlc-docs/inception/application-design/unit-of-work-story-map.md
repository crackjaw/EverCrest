# EverCrest — Unit of Work to Requirement Map

**Note**: User Stories stage was skipped; this map references the Functional and Non-Functional Requirements from `requirements.md` instead.

---

## Requirement-to-Unit Mapping

### Unit 1 — Core Setup + Audio + Data

| Requirement | Description | Implementation |
|---|---|---|
| FR-01 | Web browser platform, GitHub Pages hosting | Vite build config, GitHub Actions deploy workflow |
| FR-02 | Tech stack (Phaser 3, TypeScript, Vite, Vitest, fast-check) | Project scaffold and dependencies |
| FR-03 (partial) | Visual style — pixel art Phaser canvas | BootScene + PreloadScene asset loading; CRT scanline overlay |
| FR-08 | Audio system (retro MIDI + 8-bit SFX) | AudioManager + zone music tracks + SFX library |
| NFR-01 | Performance: 60 FPS, <5s load | Phaser config, Vite optimization, asset compression |
| NFR-02 | Browser compatibility (Chrome/Firefox/Safari/Edge) | Vite browserslist config, WebGL/Canvas fallback |
| NFR-03 | SECURITY-04 HTTP headers | `public/_headers` file |
| NFR-03 | SECURITY-10 Supply chain | `package-lock.json` committed, `npm audit` in CI |
| NFR-03 | SECURITY-03 Application logging | `Logger.ts` utility |
| NFR-03 | SECURITY-09 Hardening, no debug in prod | Vite production stripping config |
| NFR-04 | TypeScript strict, modular code organization | `tsconfig.json`, directory structure |
| NFR-05 | Testability — Vitest + fast-check | Test runner setup, sample test scaffold |
| NFR-07 | Deployability | GitHub Actions CI/CD workflow |

### Unit 2 — Character System

| Requirement | Description | Implementation |
|---|---|---|
| FR-05a | Character Classes (Warrior, Magician, Druid) | Class definitions, starting stats per class |
| FR-05a | Leveling (1–60) with XP curve and death penalty | XP curve table, level-up logic, debt mechanic |
| FR-05a | Inventory and equipment slots (EQ-style) | InventoryState, equip/unequip with stat recalculation |
| FR-05a | Skills and spells with memorization (9 slots) | Spell book, slot memorization |
| FR-05a | Stats: STR/STA/INT/WIS/AGI/DEX/CHA + derived HP/MP/AC/ATK | Stat model, derived stat calculations |
| NFR-05 | PBT for character formulas | Stat round-trip, deterministic recalc tests |

### Unit 3 — World System

| Requirement | Description | Implementation |
|---|---|---|
| FR-05a | Zones (5 in v1.0: Surefall Glade, Blackburrow, Everfrost, Highpass Hold, Kithicor Forest) | Zone graph, transitions, mob pools |
| FR-05a | Mob system with stats and loot tables | MobInstance lifecycle, loot rolling |
| FR-05a | Experience Points from kills | XP value per mob, group XP rules |
| NFR-05 | PBT for loot distribution | Loot table probability tests |

### Unit 4 — Combat System

| Requirement | Description | Implementation |
|---|---|---|
| FR-04 | Core gameplay loop (active → semi-passive → idle) | Combat tick loop, automation progression |
| FR-05a | Combat (6s tick, ATK/AC formulas, melee + spells) | CombatEngine tick loop and formulas |
| FR-05c (architecture) | AA Points — represented as Automation Points (AP) in v1.0 | AutomationSystem AP currency and ability tree |
| NFR-05 | PBT for combat formulas | Hit chance [0,1], damage ≥ 0, XP monotonic tests |
| NFR-03 | SECURITY-15 Exception handling | try/catch around combat tick, fail-safe state |

### Unit 5 — UI System

| Requirement | Description | Implementation |
|---|---|---|
| FR-03 | Visual style — EQ-style text-heavy UI overlay | HTML/CSS panels with EQ chrome |
| FR-10 | All EQ-style UI panels (7 panels) | Character Sheet, Inventory, Spell Book, Combat Log, Buff Bar, Target Window, Mini-Map |
| FR-10 | Draggable, resizable, collapsible windows | Panel base class with window management |
| NFR-06 | Accessibility — font sizes, contrast, keyboard nav | Settings, WCAG AA color palette, focus handling |

### Unit 6 — Persistence System

| Requirement | Description | Implementation |
|---|---|---|
| FR-06 | localStorage auto-save (30s + key events) | PersistenceSystem timer + event subscriptions |
| FR-06 | Save versioning and migration | SaveMigrator with version registry |
| FR-06 | Export/import save as JSON file | Browser download/upload handlers |
| FR-07 | Single-player only (no server) | All persistence is local |
| NFR-03 | SECURITY-05 Save import validation | JSON schema validation on import |
| NFR-03 | SECURITY-13 Save integrity (SHA-256) | ChecksumUtil verification on load |
| NFR-01 | <50ms save time | Synchronous localStorage write benchmarked |
| NFR-05 | PBT for save round-trip and migration | save→load identity, vN→vN+1 preservation tests |

### Unit 7 — Prestige System

| Requirement | Description | Implementation |
|---|---|---|
| FR-09 | Plane of Power ascension (no reset) | PrestigeSystem, ascension trigger logic |
| FR-09 | Planar Levels (PL 1–30) with stat bonuses | Planar XP track, level bonus table |
| FR-09 | Marks of Ro currency, multiple ascension tiers | Marks earning rate with tier multiplier |
| FR-09 | Planar shop (cosmetic + power upgrades) | Upgrade catalog and spend logic |
| NFR-05 | PBT for prestige invariants | Planar level monotonic, ascension count monotonic, Marks balance non-negative |

---

## Coverage Validation

### Functional Requirements Coverage

| FR ID | Title | Unit(s) |
|---|---|---|
| FR-01 | Platform and Hosting | 1 |
| FR-02 | Tech Stack | 1 |
| FR-03 | Visual Style | 1, 5 |
| FR-04 | Core Gameplay Loop | 4 |
| FR-05a | Core Systems (Classes, Levels, Zones, Combat, Skills, Inventory, XP) | 1, 2, 3, 4 |
| FR-05b | Standard Systems (Factions, Guilds, Bazaar, Grouping) — STUBBED | 1 (JSON stubs) |
| FR-05c | Expanded Systems (AA, Raids, Epics) — ROADMAP | 4 (AP architecture only) |
| FR-05d | Full Homage Systems — FUTURE ROADMAP | n/a (deferred) |
| FR-06 | Save and Persistence | 6 |
| FR-07 | Single-player only | 6 (no server code) |
| FR-08 | Audio | 1 |
| FR-09 | Prestige System | 7 |
| FR-10 | UI Layout and Panels | 5 |

### Non-Functional Requirements Coverage

| NFR ID | Title | Unit(s) |
|---|---|---|
| NFR-01 | Performance | 1, 6 |
| NFR-02 | Browser Compatibility | 1 |
| NFR-03 | Security (SECURITY extensions) | 1, 4, 6 (cross-cutting; primary owner = 1) |
| NFR-04 | Maintainability | 1 (sets standards for all) |
| NFR-05 | Testability (PBT extension) | All units (each has its own PBT) |
| NFR-06 | Accessibility | 5 |
| NFR-07 | Deployability | 1 |

### Verification
- All FRs are mapped to at least one unit ✓
- All v1.0-in-scope FRs are mapped to a primary owning unit ✓
- All NFRs are mapped (cross-cutting NFRs primarily owned by Unit 1) ✓
- Roadmap-only requirements (FR-05c, FR-05d) explicitly marked as deferred ✓
