# EverCrest — Unit Test Instructions

## Test Framework

- **Vitest 2** with `jsdom` environment (per `vitest.config.ts`)
- **fast-check 3** for Property-Based Tests (suffixed `.pbt.test.ts`)
- **@testing-library/dom** for DOM assertions in UI tests

## Run Commands

```bash
npm run test                  # all unit + PBT tests, one shot
npm run test:watch            # watch mode for iteration
npm run test:coverage         # with @vitest/coverage-v8 report
```

Output:
- Coverage report in `coverage/` directory (HTML + JSON)
- Console summary of passed/failed tests
- Exit code 0 on success, non-zero on failure

---

## Test Layout

```
tests/
├── unit/
│   ├── core/                  # EventBus, GameState, ServiceBase
│   ├── data/                  # DataManager, schemas, types
│   ├── systems/
│   │   ├── character/         # CharacterSystem, BuffStore, Formulas, EquipmentBonusAggregator
│   │   ├── combat/            # CombatEngine, AutomationSystem, CombatTelemetry, Formulas
│   │   ├── world/             # WorldSystem, aggro, loot, corpses
│   │   ├── inventory/         # InventoryHelpers, ItemLocation
│   │   ├── persistence/       # SaveBuilder, SaveWriter, SaveLoader, SaveScheduler, ExportHandler, ImportHandler, SlotMetadataStore, PersistenceSystem, SaveVersioning
│   │   └── prestige/          # PrestigeNodes, PrestigeSystem
│   ├── ui/                    # UIManager, Toolbar, panels/*, helpers/*
│   └── utils/                 # Logger, SettingsManager, IdGenerator, SaveCryptoUtil, Slugify, QuotaTrimmer, RelativeTimeFormatter, SaveMigrator, ChecksumUtil, AssetRetryWrapper, migrations/v1ToV2
├── pbt/                       # *.pbt.test.ts (PBT suite)
└── fixtures/
    └── saves/                 # v1_sample.json + .gitkeep
```

---

## Coverage Targets

Per Unit's NFR Requirements:

| Unit | Lines | Branches |
|---|---|---|
| Unit 1 | ≥ 85 % | ≥ 80 % |
| Unit 2 | ≥ 90 % | ≥ 85 % |
| Unit 3 | ≥ 90 % | ≥ 85 % |
| Unit 4 | ≥ 90 % | ≥ 85 % |
| Unit 5 | ≥ 85 % | ≥ 80 % |
| Unit 6 | ≥ 90 % | ≥ 85 % |
| Unit 7 | ≥ 85 % | ≥ 80 % |

CI thresholds enforced via `vitest.config.ts` coverage block.

---

## Property-Based Testing (PBT)

Default run count: 100 per property (PBT-01).

Elevated counts:
- `tests/pbt/CombatFormulas.pbt.test.ts` — 500 runs (combat-critical formulas)
- `tests/pbt/LootProbability.pbt.test.ts` — 10,000 runs (distribution verification)

Reproducibility:
- fast-check uses seeded RNG by default
- Failures emit a regression seed which can be pinned via `examples: [...]` in the property call

---

## Critical Test Coverage (by Unit)

### Unit 1 (Core Setup + Audio + Data)
- DataManager loads each JSON; Zod validation passes for all bundled data files
- Logger respects log levels and ring-buffer cap
- SettingsManager save/load round-trip
- ChecksumUtil SHA-256 vectors

### Unit 2 (Character System)
- `initNewCharacter` happy path + invalid name / class
- `addExperience` level-up + XP debt handling + cap behavior
- Equip / unequip with class/level/armor/weapon restrictions
- Stat allocation guardrails (no overflow, hard cap)
- Spell memorization with class restriction
- Skill practice up-chance scaling
- PBT: CharacterFormulas (xpToNext, computeMaxHP/MP, computeAC/ATK), SkillProgression, StatAllocation, InventoryRoundTrip

### Unit 3 (World System)
- Zone enter + travel + cleanup
- Mob spawn caps + respawn timers
- Aggro tick frequency + chance
- Loot rolls: guaranteed + random + rare drops
- Corpse expiry
- PBT: LootProbability (10K runs), MobConcurrency, WorldPersistence

### Unit 4 (Combat System)
- CombatEngine tick (250 ms) with pause/resume
- AutomationSystem AP awarding and ability purchases
- Per-weapon delayMs scheduling
- PBT: CombatFormulas (500 runs), AutomationGuards, BuffRefresh

### Unit 5 (UI System)
- DragController + ResizeController bounds
- TooltipManager show/hide
- Panel template method (mount, render, dispose)
- CombatLogModel FIFO + filter
- All 7 panels (Buff/Target/MiniMap/CombatLog/CharacterSheet/Inventory/SpellBook) + PrestigePanel (Unit 7)
- PBT: ConColor, CombatLogModel, PanelClamp

### Unit 6 (Persistence System)
- SaveBuilder canonical serialization + checksum
- SaveWriter primary + backup write
- SaveLoader primary→backup fallback
- SaveScheduler debounce + sync flush + cache reuse
- ExportHandler filename pattern + pretty JSON
- ImportHandler Zod gate + re-checksum
- SlotMetadataStore index round-trip
- PersistenceSystem orchestrator: lifecycle, telemetry, delete cleanup
- SaveVersioning snapshot guard
- PBT: Slugify, SaveRoundTrip, MigrationIdempotence

### Unit 7 (Prestige System)
- PrestigeNodes cost formula (linear ≤5, exponential ≥6)
- PRESTIGE_NODES has 40 entries; cross-branch gate at tier 6
- DAG self-check passes
- PrestigeSystem.ascend rejects below threshold; awards floor(level/10) shards; commits atomically
- PrestigeSystem.purchaseNode validation matrix + mid-combat deferral
- v1ToV2 migration: injects emptyPrestigeState + preserves other state + idempotent
- PBT: PrestigeCostCurve, PrestigeTitle, PrestigeMigration

---

## Failure Diagnosis Flow

1. Run `npm test` and capture failing test name
2. Re-run focused: `npx vitest run path/to/specific.test.ts`
3. For PBT failures, inspect the seed in stderr and add to `examples` for regression
4. Coverage gaps: open `coverage/index.html` and identify red lines
5. Fix root cause; never disable tests with `.skip` to make CI pass

---

## Watch Mode Tips

```bash
npm run test:watch
```

- Vitest auto-reruns affected tests on file save
- Press `p` to filter by test file pattern
- Press `t` to filter by test name pattern
- Press `q` to quit
