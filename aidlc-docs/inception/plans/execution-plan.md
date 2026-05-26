# EverCrest — Execution Plan

## Detailed Analysis Summary

### Change Impact Assessment
- **User-facing changes**: Yes — entire game experience built from scratch
- **Structural changes**: Yes — full system architecture being established
- **Data model changes**: Yes — character, zone, item, combat, and save data models all new
- **API changes**: N/A — no external API; all data is local (Phaser + localStorage)
- **NFR impact**: Yes — 60 FPS performance, security headers, save data integrity, PBT coverage

### Risk Assessment
- **Risk Level**: Medium
- **Rollback Complexity**: Easy (greenfield; nothing to regress against)
- **Testing Complexity**: Moderate (Phaser game loop testing requires special setup; game balance tuning needed)

**Risk Factors:**
- Phaser 3 + TypeScript + Vite integration requires careful initial setup
- EQ-style draggable HTML/CSS panels over a Phaser canvas requires DOM/canvas coordination
- Audio asset format compatibility across browsers (OGG/MP3 fallbacks needed)
- Game balance (XP curves, damage formulas) requires iterative tuning
- Property-based testing of stateful game systems needs careful generator design (PBT-06, PBT-07)

---

## Workflow Visualization

### Mermaid Diagram

```mermaid
flowchart TD
    Start(["User Request"])

    subgraph INCEPTION["INCEPTION PHASE"]
        WD["Workspace Detection<br/><b>COMPLETED</b>"]
        RE["Reverse Engineering<br/><b>SKIPPED</b>"]
        RA["Requirements Analysis<br/><b>COMPLETED</b>"]
        US["User Stories<br/><b>SKIPPED</b>"]
        WP["Workflow Planning<br/><b>COMPLETED</b>"]
        AD["Application Design<br/><b>EXECUTE</b>"]
        UG["Units Generation<br/><b>EXECUTE</b>"]
    end

    subgraph CONSTRUCTION["CONSTRUCTION PHASE"]
        FD["Functional Design<br/><b>EXECUTE</b>"]
        NFRA["NFR Requirements<br/><b>EXECUTE</b>"]
        NFRD["NFR Design<br/><b>EXECUTE</b>"]
        ID["Infrastructure Design<br/><b>EXECUTE</b>"]
        CG["Code Generation<br/><b>EXECUTE</b>"]
        BT["Build and Test<br/><b>EXECUTE</b>"]
    end

    subgraph OPERATIONS["OPERATIONS PHASE"]
        OPS["Operations<br/><b>PLACEHOLDER</b>"]
    end

    Start --> WD
    WD -.-> RE
    WD --> RA
    RE -.-> RA
    RA -.-> US
    RA --> WP
    US -.-> WP
    WP --> AD
    AD --> UG
    UG --> FD
    FD --> NFRA
    NFRA --> NFRD
    NFRD --> ID
    ID --> CG
    CG -.->|next unit| FD
    CG --> BT
    BT -.-> OPS
    BT --> End(["Complete"])

    style WD fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style RA fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style WP fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style CG fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style BT fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style RE fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style US fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style OPS fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style AD fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style UG fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style FD fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style NFRA fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style NFRD fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style ID fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style INCEPTION fill:#BBDEFB,stroke:#1565C0,stroke-width:3px,color:#000
    style CONSTRUCTION fill:#C8E6C9,stroke:#2E7D32,stroke-width:3px,color:#000
    style OPERATIONS fill:#FFF59D,stroke:#F57F17,stroke-width:3px,color:#000
    style Start fill:#CE93D8,stroke:#6A1B9A,stroke-width:3px,color:#000
    style End fill:#CE93D8,stroke:#6A1B9A,stroke-width:3px,color:#000

    linkStyle default stroke:#333,stroke-width:2px
```

### Text Alternative

```
INCEPTION PHASE
  Workspace Detection       [COMPLETED]
  Reverse Engineering       [SKIPPED - Greenfield]
  Requirements Analysis     [COMPLETED]
  User Stories              [SKIPPED - User Choice]
  Workflow Planning         [COMPLETED]
  Application Design        [EXECUTE]
  Units Generation          [EXECUTE]

CONSTRUCTION PHASE (per-unit loop x8)
  Functional Design         [EXECUTE]
  NFR Requirements          [EXECUTE]
  NFR Design                [EXECUTE]
  Infrastructure Design     [EXECUTE]
  Code Generation           [EXECUTE - ALWAYS]
  Build and Test            [EXECUTE - ALWAYS]

OPERATIONS PHASE
  Operations                [PLACEHOLDER]
```

---

## Phases to Execute

### INCEPTION PHASE
- [x] Workspace Detection — COMPLETED 2026-05-18
- [x] Reverse Engineering — SKIPPED (Greenfield project)
- [x] Requirements Analysis — COMPLETED 2026-05-18
- [x] User Stories — SKIPPED (user selected Approve & Continue)
- [x] Workflow Planning — COMPLETED 2026-05-18
- [ ] Application Design — **EXECUTE**
  - **Rationale**: New system with 8 major components (engine, character, world, combat, UI, persistence, audio, prestige); component interfaces, service layer, and dependency relationships must be defined before unit decomposition
- [ ] Units Generation — **EXECUTE**
  - **Rationale**: Complex game system benefits from decomposition into 8 independently-buildable units; unit boundaries and dependency order must be established before Construction begins

### CONSTRUCTION PHASE (Per-Unit Loop — 8 Units)

**Proposed Units:**

| # | Unit Name | Scope |
|---|---|---|
| 1 | Core Setup | Project scaffold, Phaser 3, Vite, GitHub Actions CI/CD, testing framework |
| 2 | Character System | Classes (3), stats, equipment slots, skills/spells, leveling 1–60 |
| 3 | World System | Zones (5), mob definitions, loot tables, zone navigation |
| 4 | Combat System | 6s tick loop, hit/miss/damage formulas, XP gain, automation progression |
| 5 | UI System | EQ-style HTML/CSS panels, draggable windows, all HUD elements |
| 6 | Persistence System | localStorage save/load, auto-save, export/import, save versioning |
| 7 | Audio System | Zone music, SFX library, Phaser audio integration, volume controls |
| 8 | Prestige System | Plane of Power ascension architecture, Planar Levels, Marks of Ro |

**Per-unit stages:**
- [ ] Functional Design — **EXECUTE** (per unit)
  - **Rationale**: New data models in every unit; complex business logic (combat formulas, XP curves, stat calculations, save migration); PBT-01 property identification required in Functional Design
- [ ] NFR Requirements — **EXECUTE** (per unit)
  - **Rationale**: Performance (60 FPS), security (SECURITY extensions), tech stack decisions (Phaser API choices), PBT-09 framework selection; requirements differ meaningfully between units
- [ ] NFR Design — **EXECUTE** (per unit)
  - **Rationale**: NFR Requirements was executed; patterns must be incorporated into design (error boundaries, structured logging, input validation for save import)
- [ ] Infrastructure Design — **EXECUTE** (Unit 1 only; others inherit)
  - **Rationale**: GitHub Pages deployment, Vite build config, GitHub Actions pipeline, `_headers` security file, npm lock + audit step; concentrated in Unit 1; subsequent units add to existing infrastructure
- [ ] Code Generation — **EXECUTE** (ALWAYS, per unit)
- [ ] Build and Test — **EXECUTE** (ALWAYS, after all units complete)

### OPERATIONS PHASE
- [ ] Operations — PLACEHOLDER (future deployment and monitoring workflows)

---

## Unit Dependency Order

```
Unit 1: Core Setup
    |
    +-- Unit 2: Character System (depends on: Unit 1)
    +-- Unit 3: World System (depends on: Unit 1)
    |
    +-- Unit 4: Combat System (depends on: Unit 2, Unit 3)
    |
    +-- Unit 5: UI System (depends on: Unit 2, Unit 3, Unit 4)
    +-- Unit 6: Persistence System (depends on: Unit 2, Unit 3, Unit 4)
    +-- Unit 7: Audio System (depends on: Unit 1)
    +-- Unit 8: Prestige System (depends on: Unit 4)
```

**Build Order**: Unit 1 → Unit 2 + Unit 3 (parallel) + Unit 7 (parallel) → Unit 4 → Unit 5 + Unit 6 + Unit 8 (parallel)

---

## Success Criteria

- **Primary Goal**: Playable EverCrest vertical slice — browser game with 3 classes, 5 zones, active-to-idle combat loop, EQ-style UI, localStorage persistence, retro audio, and Plane of Power prestige architecture
- **Key Deliverables**:
  - Deployed to GitHub Pages and accessible via URL
  - All 8 units implemented with code, tests, and documentation
  - SECURITY rules compliant (blocking rules verified)
  - PBT coverage for all game formula functions and save/load round-trips
  - Vite build, Vitest test suite, and GitHub Actions CI all passing
- **Quality Gates**:
  - TypeScript strict mode — zero type errors
  - Vitest test suite passing (example-based + PBT)
  - GitHub Actions CI green (lint + test + build)
  - SECURITY compliance summary: all applicable rules COMPLIANT
  - PBT compliance summary: all rules COMPLIANT
  - Playable in Chrome, Firefox, Safari (current versions)
