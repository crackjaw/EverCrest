# Unit 7 (Prestige System) — NFR Design

## Scope

Maps each Unit 7 NFR to a concrete implementation pattern. The pattern catalog (`pattern-catalog.md`) lists the patterns referenced here.

---

## Architecture Overview

```
┌────────────────────────────────────────────────────────────────────┐
│                        PrestigeSystem                              │
│                                                                    │
│  ┌─────────────────┐  ┌─────────────────┐  ┌──────────────────┐  │
│  │ Ascend pipeline │  │ Purchase        │  │ Effects cache    │  │
│  │ (staging obj    │  │ validation +    │  │ (null-lazy +     │  │
│  │  → commit)      │  │ deferred apply  │  │ effectsDirty)    │  │
│  └─────────────────┘  └─────────────────┘  └──────────────────┘  │
│         ↓                      ↑                     ↑            │
│   GameState.prestige      COMBAT_ENDED      CharacterSystem      │
│                          (clears dirty)     AutomationSystem     │
│                                                                    │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │ Dependencies (constructor-injected):                       │  │
│  │   - CharacterSystem.resetToInitial                         │  │
│  │   - WorldSystem.resetToZone                                │  │
│  │   - AutomationSystem.resetForAscension                     │  │
│  └────────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────┘

  ┌────────────────────────┐         ┌─────────────────────────┐
  │ PrestigeNodes.ts       │         │ PrestigeAscensionScene  │
  │ (generated at load,    │         │ (Phaser scene; per-     │
  │  readonly export)      │         │  phrase tweens; ESC →   │
  └────────────────────────┘         │  cancel + transition)   │
                                     └─────────────────────────┘
```

---

## Pattern → NFR Mapping

### PRE-P-01: Staging-Object Atomic Ascend (Q1 = A)
**Addresses**: NFR-U7-STAB-02

```typescript
async ascend(): Promise<Result<AscensionResult>> {
  if (!this.isAscensionAvailable()) return fail('threshold_not_reached');

  const t0 = performance.now();
  const level = this.characterSystem.getCurrentLevel();
  const shardsAwarded = Math.floor(level / 10);

  // Stage all state changes
  const staged = {
    ascensionCount: this.state.ascensionCount + 1,
    planarShards: this.state.planarShards + shardsAwarded,
    lifetimeShardsEarned: this.state.lifetimeShardsEarned + shardsAwarded,
    bonusTiers: this.state.bonusTiers,
    purchasedNodeIds: this.state.purchasedNodeIds,
    highestLevelReached: Math.max(this.state.highestLevelReached, level),
  };

  try {
    // Reset subsystems FIRST (these are atomic per-system; they cannot half-fail)
    this.characterSystem.resetToInitial();
    this.inventorySystem.resetEquipmentAndContainers();
    this.worldSystem.resetToZone('surefall_glade');
    this.automationSystem.resetForAscension();
    // Now commit prestige state atomically
    Object.assign(this.gameState.prestige, staged);
    // Invalidate cache + apply effects
    this.invalidateEffects();
    this.applyEffectsToSystems();
    // Apply starter kit if owned
    this.applyStarterKit(staged.bonusTiers.starter_kit);
  } catch (err) {
    Logger.error('ascend_failed', { error: String(err) });
    return fail('save_build_failed');
  }

  const title = titleForAscensionCount(staged.ascensionCount);
  this.eventBus.emit(GameEvent.PRESTIGE_ASCENDED, { ascensionCount: staged.ascensionCount, shardsAwarded, title });

  // Save immediately after commit (Q10 = A)
  this.eventBus.emit(GameEvent.SAVE_REQUESTED, {});

  // Scene transition to POP cutscene
  this.phaserGame.scene.start('PrestigeAscensionScene', { shardsAwarded });

  Logger.info('ascend_complete', { ascensionCount: staged.ascensionCount, shardsAwarded, durationMs: Math.round(performance.now() - t0) });
  return ok({ shardsAwarded, newAscensionCount: staged.ascensionCount, title });
}
```

**Invariants**: subsystem resets execute before prestige state commits; if any throw, prestige state is untouched. The staging object is allocated once and committed via `Object.assign` for atomicity.

---

### PRE-P-02: Single-Flag Deferred Application (Q2 = A)
**Addresses**: NFR-U7-STAB-01

```typescript
class PrestigeSystem {
  private effectsDirty = false;

  purchaseNode(nodeId: string): Result<void> {
    // ... validation ...
    this.gameState.prestige.purchasedNodeIds.push(nodeId);
    this.gameState.prestige.planarShards -= node.baseCost;
    this.gameState.prestige.bonusTiers[node.category] = node.tier;

    if (this.combatState.inCombat) {
      this.effectsDirty = true;
      Logger.debug('prestige_purchase_deferred', { nodeId });
    } else {
      this.invalidateEffects();
      this.applyEffectsToSystems();
    }
    this.eventBus.emit(GameEvent.PRESTIGE_BONUS_PURCHASED, { nodeId, category: node.category, tier: node.tier });
    this.eventBus.emit(GameEvent.SAVE_REQUESTED, {});
    return okVoid();
  }

  start(): void {
    this.subscribe(GameEvent.COMBAT_ENDED, () => {
      if (this.effectsDirty) {
        this.invalidateEffects();
        this.applyEffectsToSystems();
        this.effectsDirty = false;
        Logger.debug('prestige_effects_applied_post_combat');
      }
    });
  }
}
```

**Why single flag**: combining N mid-combat purchases collapses into a single post-combat recompute. No subscription bookkeeping (option B) needed.

---

### PRE-P-03: Static Node Registry at Module Load (Q3 = A)
**Addresses**: NFR-U7-PERF-03 + NFR-U7-INT-04

```typescript
// src/systems/prestige/PrestigeNodes.ts

export const PRESTIGE_NODES: readonly PrestigeBonusNode[] = (() => {
  const nodes: PrestigeBonusNode[] = [];
  for (const category of PRESTIGE_BONUS_CATEGORIES) {
    for (let tier = 1; tier <= 10; tier++) {
      const prerequisites: string[] = [];
      if (tier > 1) prerequisites.push(`${category}_${tier - 1}`);
      if (tier === 6) {
        // Cross-branch gate
        prerequisites.push(category === 'xp_multiplier' ? 'stat_bonus_5' : 'xp_multiplier_5');
      }
      nodes.push({
        id: `${category}_${tier}`,
        category,
        tier,
        baseCost: nodeCost(tier),
        prerequisites,
      });
    }
  }
  return Object.freeze(nodes);
})();

export function nodeCost(tier: number): number {
  return tier <= SOFT_CAP_TIER ? tier : Math.pow(2, tier - SOFT_CAP_TIER) * SOFT_CAP_TIER;
}

export function findNodeById(id: string): PrestigeBonusNode | undefined {
  return PRESTIGE_NODES.find((n) => n.id === id);
}
```

**DAG self-check** (dev-mode, NFR-U7-INT-04):
```typescript
if (import.meta.env.DEV) {
  assertDag(PRESTIGE_NODES);
}
```

---

### PRE-P-04: Null-Lazy Effects Cache (Q4 = A)
**Addresses**: NFR-U7-PERF-03

```typescript
class PrestigeSystem {
  private cachedEffects: PrestigeBonusEffects | null = null;

  getEffects(): PrestigeBonusEffects {
    if (this.cachedEffects == null) {
      this.cachedEffects = this.computeEffects();
    }
    return this.cachedEffects;
  }

  private invalidateEffects(): void {
    this.cachedEffects = null;
  }

  private computeEffects(): PrestigeBonusEffects {
    const tiers = this.gameState.prestige.bonusTiers;
    return {
      flatStatBonus: tiers.stat_bonus,
      xpMultiplier: 1 + 0.05 * tiers.xp_multiplier,
      apMultiplier: 1 + 0.05 * tiers.ap_multiplier,
      starterKitTier: tiers.starter_kit,
    };
  }
}
```

Combat-stat readers call `getEffects()` once per tick (or once per stat read); the cache returns the same object instance until invalidated.

---

### PRE-P-05: Toolbar Reveal via Event Subscription (Q5 = A)
**Addresses**: NFR-U7-PERF-04

```typescript
class Toolbar {
  private prestigeButtonEl: HTMLElement | null = null;

  mount(): void {
    // ... existing toolbar setup ...
    this.prestigeButtonEl = this.createButton('Prestige', 'toolbar-tb_prestige', () => this.uiManager.togglePanel(PanelId.PRESTIGE));
    this.prestigeButtonEl.style.display = 'none';
    // Insert at position 8 (before settings)
    this.el!.insertBefore(this.prestigeButtonEl, this.el!.children[8]);

    this.unsubs.push(
      this.gameManager.eventBus.on(GameEvent.PRESTIGE_THRESHOLD_REACHED, () => this.revealPrestigeButton()),
    );

    // Reveal immediately if already past threshold (e.g., on Continue from save)
    if (this.isPastThreshold()) this.revealPrestigeButton();
  }

  private revealPrestigeButton(): void {
    if (!this.prestigeButtonEl) return;
    this.prestigeButtonEl.style.display = '';
    this.prestigeButtonEl.classList.add('prestige-reveal-anim');
    setTimeout(() => this.prestigeButtonEl?.classList.add('prestige-glow-pulse'), 400);
    setTimeout(() => this.prestigeButtonEl?.classList.remove('prestige-glow-pulse'), 2_200);
  }
}
```

JS-driven animation via class toggles; CSS handles the actual paint per NFR-U7-PERF-04.

---

### PRE-P-06: No Title Memoization (Q6 = A)
**Addresses**: NFR-U7-PERF-04 (incidental)

`fullTitledName(name, count)` is invoked only on `CharacterSheetPanel` re-render. String concatenation is sub-microsecond. No cache.

---

### PRE-P-07: Migration in Dedicated File (Q7 = B)
**Addresses**: NFR-U7-INT-01 + NFR-U7-TEST-03

```typescript
// src/utils/migrations/v1ToV2.ts
import { emptyPrestigeState } from '@/data/types/PrestigeState';

export const v1ToV2: MigrationFn = (input) => {
  const state = (input.state as Record<string, unknown>) ?? {};
  return {
    ...input,
    state: { ...state, prestige: emptyPrestigeState() },
  };
};
```

```typescript
// src/utils/SaveMigrator.ts
import { v1ToV2 } from './migrations/v1ToV2';

const MIGRATIONS: Readonly<Record<number, MigrationFn>> = {
  1: v1ToV2,
};
```

Isolated for direct unit + PBT testing without going through SaveMigrator orchestration.

---

### PRE-P-08: Constructor-Injected Dependencies (Q8 = A)
**Addresses**: NFR-U7-STAB-02 (testability) + Unit 1 architecture

```typescript
constructor(
  eventBus: EventBus,
  gameState: GameState,
  characterSystem: CharacterSystem,
  inventorySystem: InventorySystem,  // or part of CharacterSystem; use existing module
  worldSystem: WorldSystem,
  automationSystem: AutomationSystem,
  phaserGame: Phaser.Game,
  combatState: () => CombatState,  // function to read latest combat state lazily
) {
  super(eventBus);
  // ...
}
```

**Circularity note**: CharacterSystem needs to call `PrestigeSystem.getEffects()` from `getEffectiveStat`. Use setter injection (`characterSystem.setPrestigeSystem(this)`) wired in GameManager, matching the existing Pattern CO-07 (Unit 4 combat/automation setter).

---

### PRE-P-09: Per-Phrase Cutscene Tweens with Cancel-All (Q9 = A)
**Addresses**: NFR-U7-PERF-02 + NFR-U7-A11Y-02

```typescript
class PrestigeAscensionScene extends Phaser.Scene {
  private activeTweens: Phaser.Tweens.Tween[] = [];

  create(data: { shardsAwarded: number }): void {
    const phrases = [
      'Your spirit fractures…',
      `${data.shardsAwarded} planar shard${data.shardsAwarded === 1 ? '' : 's'} crystallize.`,
      'You return to walk again.',
    ];
    phrases.forEach((text, i) => this.schedulePhrase(text, i * 1_000));

    this.input.keyboard?.on('keydown-ESC', () => this.skip());
    this.eventBus.emit(GameEvent.PRESTIGE_POP_ENTERED, {});

    this.time.delayedCall(3_000, () => this.exit());
  }

  private schedulePhrase(text: string, delayMs: number): void {
    const t = this.tweens.add({
      targets: this.add.text(...).setAlpha(0),
      alpha: { from: 0, to: 1 },
      duration: 800,
      delay: delayMs,
      hold: 200,
      onComplete: () => this.removeTween(t),
    });
    this.activeTweens.push(t);
  }

  private skip(): void {
    this.activeTweens.forEach((t) => t.stop());
    this.activeTweens = [];
    this.exit();
  }

  private exit(): void {
    this.eventBus.emit(GameEvent.PRESTIGE_POP_EXITED, {});
    this.scene.start('GameScene');
  }
}
```

---

### PRE-P-10: Save-Before-Cutscene (Q10 = A)
**Addresses**: NFR-U6 durability (no progress loss if user closes during cutscene)

`ascend()` emits `SAVE_REQUESTED` immediately after state commit and BEFORE scene transition. The Unit 6 debounced scheduler picks it up within 2 s — the cutscene plays for 3 s, so the save typically completes during or just after the cutscene. Even if the user closes the tab mid-cutscene, `beforeunload` flushSync (Unit 6 PER-P-02) catches the cached build.

---

## Performance Design

### NFR-U7-PERF-01: < 100 ms Sync Ascend
- All subsystem resets are O(1) field assignments
- Staging object construction is O(1)
- `applyStarterKit` for tier 10 inserts at most ~20 items into containers — < 5 ms
- Phaser scene start is ~25 ms (one-time render setup)

Total: comfortably under 100 ms on target hardware.

### NFR-U7-PERF-02: 3-Second Cutscene at 60 FPS
- 3 Phaser tweens running concurrently or sequentially via delay; GPU-accelerated alpha
- No layout thrash; text positioned once at scene start
- ESC skip cancels all tweens; transitions immediately

### NFR-U7-PERF-03: Effects Cache
- Single object dereference per combat-stat read
- Invalidation only on purchase / ascend / load (rare events)

### NFR-U7-PERF-04: Toolbar Reveal
- 3 CSS class toggles + 2 setTimeout callbacks across the 2.2 s animation
- < 5 ms cumulative JS execution time
- Browser handles paint at 60 FPS via CSS `@keyframes`

---

## Stability Design

### NFR-U7-STAB-01: Combat-Deferred Apply → PRE-P-02 (above)

### NFR-U7-STAB-02: Atomic Ascend → PRE-P-01 (above)

---

## Integrity Design

### NFR-U7-INT-01: Version Bump
- Bump `CURRENT_SAVE_VERSION = 2` in `src/data/types/SaveData.ts`
- Wire `v1ToV2` in `SaveMigrator.MIGRATIONS[1]`
- Update `tests/snapshots/SaveDataSchema.snapshot.json` to `{ version: 2, ... }`

### NFR-U7-INT-02: Zod Sub-Schema
- Add `PrestigeStateSchema` import to `SaveData.schema.ts`
- Replace `prestige: z.record(z.string(), z.unknown())` with `prestige: PrestigeStateSchema`

### NFR-U7-INT-03: Cost Determinism
`nodeCost(tier)` is a pure expression. PBT-asserted: same input → same output across many random tiers.

### NFR-U7-INT-04: DAG Validation
`assertDag` helper traverses each node's prerequisite chain; throws on cycle. Wrapped in `if (import.meta.env.DEV)` so production bundle skips the check.

---

## Observability Design

### NFR-U7-OBS-01: Logging Map

```typescript
Logger.info('ascend_complete', payload);
Logger.info('prestige_threshold_reached', { level });
Logger.debug('prestige_purchase_attempt', { nodeId });
Logger.debug('prestige_purchase_failed', { nodeId, reason });
Logger.debug('prestige_purchase_success', { nodeId, category, tier });
Logger.debug('prestige_purchase_deferred', { nodeId });
Logger.debug('prestige_effects_applied_post_combat');
Logger.error('ascend_failed', { error });
Logger.info('migration_v1_to_v2_applied');
```

### NFR-U7-OBS-02: Telemetry Snapshot

```typescript
getTelemetry(): PrestigeTelemetry {
  return {
    ascensionCount: this.gameState.prestige.ascensionCount,
    lifetimeShardsEarned: this.gameState.prestige.lifetimeShardsEarned,
    purchasedNodeCount: this.gameState.prestige.purchasedNodeIds.length,
    highestSingleAscensionYield: this.sessionHighestYield,
    msSinceLastAscension: this.sessionLastAscensionAt == null
      ? null
      : Date.now() - this.sessionLastAscensionAt,
  };
}
```

---

## Testing Design

| Test | What |
|---|---|
| `PrestigeSystem.test.ts` | ascend happy path; purchaseNode validation matrix; deferred-during-combat path with COMBAT_ENDED trigger |
| `PrestigeNodes.test.ts` | cost formula for all tiers; DAG validation |
| `PrestigeNodes.pbt.test.ts` | cost curve monotonicity, title derivation |
| `v1ToV2.test.ts` | Unit test of the migration function in isolation |
| `v1ToV2.pbt.test.ts` | Random v1-shape saves produce valid v2 with `prestige = emptyPrestigeState()` |
| `prestige-ascension.spec.ts` | E2E: pre-seeded L50 save → click Ascend → cutscene → back to GameScene with L1 character |

---

## Accessibility Design

### NFR-U7-A11Y-01: PrestigePanel keyboard contract
- Each node is a `<button>` with `aria-label`
- Arrow keys traverse the grid; Enter purchases
- Locked nodes have `aria-disabled="true"`
- States indicated by text + icon + color, never color alone

### NFR-U7-A11Y-02: PrestigeAscensionScene
- High-contrast text (white on black, ≥ 4.5:1)
- No flashing/strobing
- ESC universal skip
- `aria-live="polite"` host announces "Ascending"

---

## Pattern Summary Table

| NFR | Design Element | Pattern |
|---|---|---|
| STAB-02 | Staging object atomic commit | PRE-P-01 |
| STAB-01 | Single dirty flag | PRE-P-02 |
| INT-04 + PERF-03 | Frozen static nodes | PRE-P-03 |
| PERF-03 | Null-lazy cache | PRE-P-04 |
| PERF-04 | Event-driven reveal | PRE-P-05 |
| (none) | No title memoization | PRE-P-06 |
| INT-01 + TEST-03 | Migration in dedicated file | PRE-P-07 |
| (architecture) | Constructor + setter DI | PRE-P-08 |
| PERF-02 + A11Y-02 | Per-phrase tweens with cancel-all | PRE-P-09 |
| (durability) | Save before cutscene | PRE-P-10 |

---

## Extension Compliance

All applicable SECURITY-01 to SECURITY-15 and PBT-01 to PBT-10 rules remain compliant. No new findings introduced by design choices. Inherits the compliance posture from NFR Requirements stage.
