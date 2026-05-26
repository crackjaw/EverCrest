# EverCrest — Integration Test Instructions

## What "Integration" Means Here

EverCrest is a single-player browser SPA — there is no microservice boundary and no external API surface. "Integration" tests in this codebase exercise interactions **between systems** (CharacterSystem ↔ CombatEngine ↔ WorldSystem, GameManager wiring, persistence round-trips through the full state graph) using real implementations, mocked only at the I/O boundary (localStorage, Phaser).

Cross-browser end-to-end testing is handled by Playwright (see `e2e-test-instructions` section in `build-and-test-summary.md`).

## Run Commands

Integration tests live in `tests/integration/` and use the same Vitest runner as unit tests. They are picked up automatically by:

```bash
npm test
```

To run only integration tests:

```bash
npx vitest run tests/integration
```

---

## Integration Test Layout

```
tests/integration/
├── character-combat.integration.test.ts       # CharacterSystem + CombatEngine
├── world-combat.integration.test.ts           # WorldSystem ↔ CombatEngine + loot delivery
├── persistence-roundtrip.integration.test.ts  # Full GameState → save → load → re-hydrate
├── prestige-flow.integration.test.ts          # CharacterSystem level-up → threshold event → ascend → reset → effects applied
├── boot-sequence.integration.test.ts          # GameManager.initialize wires all 7 systems without cycles
└── automation-combat.integration.test.ts      # AutomationSystem CAMP_SCRIPT triggers CombatEngine actions
```

**Note**: Some integration tests above may need to be created if not already present from earlier units. Use the system + system contract tests in existing `tests/unit/systems/` as starting templates; integration tests differ by using real (non-mocked) sibling systems.

---

## Key Integration Scenarios

### 1. Character + Combat Loop
- Spawn a mob via WorldSystem.spawnMob
- Engage via CombatEngine
- Run ticks until mob HP reaches 0
- Assert: COMBAT_MOB_DIED fires, XP_GAINED fires, character.experience increases, loot is delivered to inventory or corpse

### 2. Full Persistence Round-Trip (Unit 6 acceptance)
- Build a GameState representing mid-progression (level 25, partial inventory, visited 3 zones)
- Call `persistenceSystem.save(0)`
- Construct a fresh GameState
- Call `persistenceSystem.load(0)`
- Assert: deep-equal of pre-save and post-load state (modulo `lastSavedAt`)

### 3. Prestige Ascension (Unit 7 acceptance)
- Build a GameState at level 50
- Call `prestigeSystem.ascend()`
- Assert: shardsAwarded = 5, ascensionCount = 1, character reset to level 1, prestige.purchasedNodeIds preserved, world.corpses preserved, automation.apBalance = 0
- Call `persistenceSystem.save(0)` then `persistenceSystem.load(0)`
- Assert: prestige state survived round-trip

### 4. v1 → v2 Migration Through Persistence
- Pre-seed `localStorage['evercrest_save_slot_0']` with the v1 fixture
- Call `persistenceSystem.load(0)`
- Assert: returns success; loaded state has `prestige = emptyPrestigeState()`; saveVersion updated to 2

### 5. Toolbar Reveal on Level-Up
- Construct GameManager with character at level 49
- Add XP enough to push to level 50
- Assert: PRESTIGE_THRESHOLD_REACHED fires once; Toolbar's prestige button transitions from display:none to display:""

### 6. Combat-Deferred Prestige Bonus
- Engage a mob (combat active)
- Buy stat_bonus_1 (with shards pre-seeded)
- Assert: effects.flatStatBonus is still 0 (deferred)
- Force COMBAT_ENDED
- Assert: effects.flatStatBonus is now 1

### 7. Save Backup Recovery
- Save state to slot 0
- Corrupt `localStorage['evercrest_save_slot_0']` with `{not json`
- Call `persistenceSystem.load(0)`
- Assert: returns success; `usedBackup = true`; telemetry.backupRecoveryCount = 1

### 8. Settings ↔ Audio Cross-Wire
- Toggle `settings.audio.masterMute`
- Assert: AudioManager reflects the new mute state next time `applySettings()` is called by GameManager

---

## Setup Patterns

### Boot a Real GameManager (No Phaser Scene Rendering)

```typescript
import { GameManager } from '@/boot/GameManager';
import { DataManager } from '@/data/DataManager';

// Stub Phaser.Game minimally — only `registry`, `scene.start`, `cache` are used by GameManager
const mockPhaserGame = {
  registry: new Map(),
  scene: { start: vi.fn() },
  cache: { /* populated by DataManager.validateAllData in real Phaser */ },
} as unknown as Phaser.Game;

const gm = new GameManager(mockPhaserGame);
// DataManager.validateAllData needs JSON cache — load fixtures or use a real Phaser test harness
gm.initialize(mockCache);
```

For the boot sequence test, use the real `DataManager` and load fixture JSON via `fetch` (Vitest supports `jsdom` fetch polyfills) or via direct import of `public/data/*.json`.

### localStorage Reset

Always `localStorage.clear()` in `beforeEach` for any integration test that touches the persistence system. Otherwise slot state leaks between tests.

---

## Failure Diagnosis

Integration test failures are usually one of:
1. **Wiring error in GameManager** — a system's setter wasn't called
2. **Event subscription missing** — listener not registered or wrong event name
3. **State shape drift** — Zod schema rejected the produced state
4. **Race in async ascend / save** — missing `await`

Reproduce in isolation: copy the failing scenario into a fresh `*.integration.test.ts` and bisect via `console.log` of state at each step.

---

## CI Behavior

- Integration tests run alongside unit tests in the same `vitest run` invocation
- Total runtime budget: < 30 s for the entire `tests/` suite
- A failing integration test fails the build (no warnings)
