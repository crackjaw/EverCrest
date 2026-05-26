# EverCrest — Application Design (Consolidated)

## Design Summary

EverCrest is a browser-based incremental RPG built with **Phaser 3 + TypeScript + Vite**, deployed as a static site to GitHub Pages. The application is single-player with all state persisted to `localStorage`.

### Key Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Scene Architecture | 5 scenes (Boot, Preload, MainMenu, GameScene, CombatScene) | Clean separation between loading, menu, world, and combat; CombatScene enables combat-specific visual effects without polluting GameScene |
| UI Architecture | Full HTML/CSS overlay over Phaser canvas | EQ-style resizable/draggable windows are far simpler in HTML/CSS than as Phaser GameObjects; canvas renders game world only |
| State Management | Layered: `GameState` (data) + `EventBus` (notifications) | Simple direct reads for performance; event notifications for cross-system reactions without tight coupling |
| Service Organization | Central `GameManager` with constructor DI | Single ownership model; clear dependency graph; testable (services mockable in unit tests) |
| Game Data | JSON files loaded at runtime by Phaser | All mob/item/zone/spell data editable without recompile; supports future content updates |
| Component Granularity | Coarse-grained (one class per domain) | Simpler codebase for a single-developer project; domains map cleanly to the 8 units of work |
| Window Management | Full EQ-style (drag, resize, close, minimize) | Authentic EQ feel; positions persisted to localStorage for session continuity |
| Automation Unlock | Ability-purchased via Automation Points (AP) | Player agency in progression choices; AP currency earned through gameplay milestones |

---

## Component Inventory

### Core / Infrastructure (4)
| Component | Type | Scope |
|---|---|---|
| `GameManager` | Service Container | Singleton; created in BootScene |
| `GameState` | State Object | Singleton; owned by GameManager |
| `EventBus` | Event Emitter | Singleton; Phaser EventEmitter extension |
| `DataManager` | Service | Typed JSON cache accessor |

### Phaser Scenes (5)
| Scene | Role |
|---|---|
| `BootScene` | Minimal init; creates GameManager |
| `PreloadScene` | Loads all assets; initializes DataManager |
| `MainMenuScene` | Title screen; new/continue game |
| `GameScene` | Primary game world canvas + HTML overlay host |
| `CombatScene` | Combat visual effects (stacked on GameScene) |

### Domain Services (7)
| Service | Domain |
|---|---|
| `CharacterSystem` | Character stats, leveling, equipment, spells |
| `WorldSystem` | Zones, mob spawning, loot generation |
| `CombatEngine` | 6s tick combat, formulas, idle mode |
| `AutomationSystem` | Automation Points, idle ability tree |
| `PrestigeSystem` | Plane of Power ascension, Planar Levels |
| `PersistenceSystem` | Save/load/export/import, auto-save |
| `AudioManager` | Music, SFX, volume, Phaser audio facade |

### UI Components (9)
| Component | Panel Type |
|---|---|
| `UIManager` | Panel coordinator |
| `Panel` | Abstract base (drag, resize, close, minimize) |
| `CharacterSheetPanel` | Stats + equipment slots |
| `InventoryPanel` | Grid inventory + item tooltips |
| `SpellBookPanel` | Memorized spell bar + spell list |
| `CombatLogPanel` | Scrolling combat feed |
| `BuffBarPanel` | Active buff/debuff icons |
| `TargetWindow` | Mob name, HP bar, con color |
| `MiniMapPanel` | Zone pixel map + player position |

---

## Directory Structure (source code layout)

```
src/
  boot/
    BootScene.ts
    GameManager.ts
  core/
    GameState.ts
    EventBus.ts
    GameEvents.ts          # GameEvent enum
  data/
    DataManager.ts
    types/                 # TypeScript interfaces for JSON shapes
      MobDefinition.ts
      ItemDefinition.ts
      ZoneDefinition.ts
      ClassDefinition.ts
      SpellDefinition.ts
  scenes/
    PreloadScene.ts
    MainMenuScene.ts
    GameScene.ts
    CombatScene.ts
  systems/
    CharacterSystem.ts
    WorldSystem.ts
    CombatEngine.ts
    AutomationSystem.ts
    PrestigeSystem.ts
    PersistenceSystem.ts
    AudioManager.ts
  ui/
    UIManager.ts
    panels/
      Panel.ts             # abstract base
      CharacterSheetPanel.ts
      InventoryPanel.ts
      SpellBookPanel.ts
      CombatLogPanel.ts
      BuffBarPanel.ts
      TargetWindow.ts
      MiniMapPanel.ts
  utils/
    SaveMigrator.ts
    ChecksumUtil.ts        # SHA-256 save integrity (SECURITY-13)
    Logger.ts              # structured client-side logger (SECURITY-03)

public/
  data/
    classes.json
    zones.json
    mobs.json
    items.json
    spells.json
    loot-tables.json
  assets/
    sprites/
    audio/
      music/
      sfx/
  _headers                 # GitHub Pages security headers (SECURITY-04)

tests/
  unit/                    # example-based unit tests
  pbt/                     # property-based tests (*.pbt.test.ts)
```

---

## Security Design Notes (SECURITY extension)

| Rule | Design Decision |
|---|---|
| SECURITY-03 | `Logger.ts` utility — structured logs (timestamp, level, message); no secrets or PII logged |
| SECURITY-04 | `public/_headers` — sets CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy for all HTML responses |
| SECURITY-05 | Save import validates JSON schema before applying; all user-supplied values have type + range checks |
| SECURITY-09 | Vite production build strips all `console.log` calls; error handler returns generic messages to UI |
| SECURITY-10 | `package-lock.json` committed; `npm audit` step in GitHub Actions CI |
| SECURITY-13 | `ChecksumUtil.ts` generates and verifies SHA-256 hash on save data; SRI hashes on any CDN scripts |
| SECURITY-15 | Global `window.onerror` and `window.onunhandledrejection` handlers; Phaser `GAME_DESTROY` handler for cleanup |

---

## PBT Design Notes (PBT extension)

Properties to identify in Functional Design per unit:

| Unit | Identified Properties |
|---|---|
| CharacterSystem | Invariant: stat recalculation is deterministic; equip/unequip round-trip preserves state |
| CombatEngine | Invariant: hit chance is in [0, 1]; damage is always non-negative; XP reward formula is monotonically increasing with level diff |
| PersistenceSystem | Round-trip: `save → load` produces state equal to original; migration: older save versions load correctly after migration |
| AutomationSystem | Idempotency: purchasing already-owned ability has no effect on AP balance; Invariant: AP balance never goes negative |
| PrestigeSystem | Invariant: Planar Level never decreases; ascension count is monotonically increasing |

PBT framework: **fast-check** (TypeScript); test runner: **Vitest**; test files: `tests/pbt/*.pbt.test.ts`

---

## Detailed Artifacts

- **Components**: `aidlc-docs/inception/application-design/components.md`
- **Methods**: `aidlc-docs/inception/application-design/component-methods.md`
- **Services**: `aidlc-docs/inception/application-design/services.md`
- **Dependencies**: `aidlc-docs/inception/application-design/component-dependency.md`
