# EverCrest — Unit of Work Dependency Matrix

## Dependency Matrix

|  | Unit 1: Core+Audio+Data | Unit 2: Character | Unit 3: World | Unit 4: Combat | Unit 5: UI | Unit 6: Persistence | Unit 7: Prestige |
|---|---|---|---|---|---|---|---|
| **Unit 1**: Core+Audio+Data | — | — | — | — | — | — | — |
| **Unit 2**: Character | DEPENDS ON | — | — | — | — | — | — |
| **Unit 3**: World | DEPENDS ON | — | — | — | — | — | — |
| **Unit 4**: Combat | DEPENDS ON | DEPENDS ON | DEPENDS ON | — | — | — | — |
| **Unit 5**: UI | DEPENDS ON | DEPENDS ON | DEPENDS ON | DEPENDS ON | — | — | — |
| **Unit 6**: Persistence | DEPENDS ON | DEPENDS ON | DEPENDS ON | DEPENDS ON | — | — | — |
| **Unit 7**: Prestige | DEPENDS ON | DEPENDS ON | — | DEPENDS ON | — | — | — |

**Reading**: Row "depends on" Column. Unit 4 (Combat) depends on Units 1, 2, and 3.

---

## Specific Dependency Reasons

| From | To | Why |
|---|---|---|
| Unit 2 → Unit 1 | Needs `GameState`, `EventBus`, `DataManager`, class/spell/item JSON, type definitions |
| Unit 3 → Unit 1 | Needs `GameState`, `EventBus`, `DataManager`, zone/mob/loot-table JSON, type definitions |
| Unit 4 → Unit 1 | Needs `GameState`, `EventBus`, scene infrastructure for CombatScene |
| Unit 4 → Unit 2 | Calls `CharacterSystem.getAttackRating()`, `getArmorClass()`, `modifyHP()`, `addExperience()` |
| Unit 4 → Unit 3 | Calls `WorldSystem.getActiveMobs()`, `updateMobHP()`, `despawnMob()`, `rollLoot()` |
| Unit 5 → Unit 1 | Needs `GameState` for reading, EventBus for subscribing, scenes for DOM mount point |
| Unit 5 → Unit 2 | Reads character/inventory state for panels |
| Unit 5 → Unit 3 | Reads world/mob state for TargetWindow and MiniMapPanel |
| Unit 5 → Unit 4 | Reads combat/automation state for BuffBar and CombatLog |
| Unit 6 → Unit 1 | Needs `GameState` shape, `ChecksumUtil` stub, EventBus for auto-save triggers |
| Unit 6 → Units 2, 3, 4 | Needs full GameState schema (character + world + combat states) to serialize |
| Unit 7 → Unit 1 | Needs `GameState`, EventBus for ascension event emission |
| Unit 7 → Unit 2 | Reads character state for level/class checks during ascension |
| Unit 7 → Unit 4 | Listens for Plane of Time boss-defeat events from CombatEngine |

---

## Build Order (Confirmed: Proposed Dependency Order)

```
                    ┌─────────────────────────────┐
                    │ Unit 1: Core + Audio + Data │
                    └──────────────┬──────────────┘
                                   │
                  ┌────────────────┼────────────────┐
                  ▼                ▼                │
        ┌──────────────────┐ ┌─────────────┐       │
        │ Unit 2: Character│ │ Unit 3: World│      │
        └────────┬─────────┘ └──────┬──────┘       │
                 │                  │              │
                 └────────┬─────────┘              │
                          ▼                        │
              ┌──────────────────────┐             │
              │   Unit 4: Combat     │             │
              └──────────┬───────────┘             │
                         │                         │
       ┌─────────────────┼─────────────────┐       │
       ▼                 ▼                 ▼       │
┌────────────┐  ┌────────────────┐  ┌────────────┐│
│ Unit 5: UI │  │ Unit 6: Persist│  │ Unit 7: Pre││
└────────────┘  └────────────────┘  └────────────┘│
                                                  │
                                              All Done
```

---

## Phased Execution Plan

### Phase 1 — Foundation (Sequential)
- **Unit 1: Core Setup + Audio + Data**
  - Must complete fully before any other unit starts
  - Establishes project scaffold, all JSON data, all infrastructure utilities
  - Includes deployable boot → preload → main menu flow

### Phase 2 — Domain Foundations (Parallel)
After Unit 1 completes, the following can be developed in parallel:
- **Unit 2: Character System**
- **Unit 3: World System**

Both are independent of each other; both depend only on Unit 1. Branching strategy: each could be a separate feature branch merging to main.

### Phase 3 — Core Gameplay Loop (Sequential)
- **Unit 4: Combat System**
  - Must wait for Units 2 and 3 to complete (Combat reads/writes both)
  - This is the highest-complexity unit; develop with full attention

### Phase 4 — Presentation, Persistence, and Endgame (Parallel)
After Unit 4 completes, the following can be developed in parallel:
- **Unit 5: UI System** — wires panels to existing game state
- **Unit 6: Persistence System** — serializes the now-complete GameState
- **Unit 7: Prestige System** — extends the combat loop with ascension hook

### Phase 5 — Build and Test (Sequential)
After all 7 units complete:
- Integration testing
- Performance validation (60 FPS, <50ms save)
- Cross-browser smoke tests
- Final deployment to GitHub Pages

---

## Critical Path

The critical path through the project is:

**Unit 1 → Unit 2 OR Unit 3 → Unit 4 → Unit 5 → Build and Test**

(Unit 5 is on the critical path because it has the highest LOC estimate of the parallel Phase 4 units; Units 6 and 7 will likely finish faster.)

---

## Coordination Points

| Checkpoint | What Must Be True |
|---|---|
| After Unit 1 | All JSON data files validate; GameManager bootstraps successfully; CI is green |
| After Units 2 + 3 | Character can be created; zones can be entered; mobs spawn (but no combat yet) |
| After Unit 4 | Full gameplay loop works in headless/console mode (combat, XP, leveling, automation) |
| After Unit 5 | Game is fully playable in browser with all UI panels |
| After Units 6 + 7 | Saves persist; ascension triggers correctly |
| After Build and Test | Deployed to GitHub Pages; all PBT and example-based tests pass |

---

## Rollback / Recovery Strategy

If a unit fails mid-implementation:
- **Single-package single-branch model**: each unit is implemented on a feature branch; failed branches can be abandoned without affecting other units (Unit 1 excepted — it's foundational)
- **Save game compatibility**: Unit 6 owns `SaveMigrator`; any save schema change in Units 2/3/4/7 must be accompanied by a migration entry
- **Test gates**: Each unit's PBT and example-based tests must pass before merging; CI enforces this
