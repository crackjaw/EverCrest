# Unit 7 (Prestige System) — Tech Stack Decisions

## Inherited from Units 1–6
- TypeScript 5.5 (strict)
- Vite 6, Vitest 2, fast-check 3, Playwright 1.49
- Zod 3 for runtime validation
- Phaser 3.85.2 for scene management

**No new runtime dependencies introduced in Unit 7.**

---

## New Modules to Create

### 1. PrestigeStateSchema

**File**: `src/data/schemas/PrestigeState.schema.ts`

```typescript
import { z } from 'zod';

export const PrestigeBonusCategorySchema = z.enum([
  'stat_bonus', 'xp_multiplier', 'ap_multiplier', 'starter_kit',
]);

export const PrestigeStateSchema = z.object({
  ascensionCount: z.number().int().min(0),
  planarShards: z.number().int().min(0),
  lifetimeShardsEarned: z.number().int().min(0),
  bonusTiers: z.object({
    stat_bonus: z.number().int().min(0).max(10),
    xp_multiplier: z.number().int().min(0).max(10),
    ap_multiplier: z.number().int().min(0).max(10),
    starter_kit: z.number().int().min(0).max(10),
  }),
  purchasedNodeIds: z.array(z.string().regex(/^[a-z_]+_[0-9]+$/)),
  highestLevelReached: z.number().int().min(1),
});
```

Integrated into `SerializedGameStateSchema` by replacing the `prestige: z.record(z.string(), z.unknown())` slot with `PrestigeStateSchema`.

---

### 2. PrestigeSystem

**File**: `src/systems/prestige/PrestigeSystem.ts`

Extends `ServiceBase`. Implements public API:
- `ascend(): Promise<Result<AscensionResult>>`
- `purchaseNode(nodeId: string): Result<void>`
- `getEffects(): PrestigeBonusEffects`  // cached
- `getTelemetry(): PrestigeTelemetry`
- `isAscensionAvailable(): boolean`
- `getNodeDefinitions(): readonly PrestigeBonusNode[]`

Internal helpers:
- `recomputeAndCacheEffects()`
- `applyEffectsToCharacterSystem()` — also called on save load via `start()`
- `enqueueDeferredApplicationOnCombatEnd()` (NFR-U7-STAB-01)
- `resetCharacterForAscension()` — composes calls into CharacterSystem, InventorySystem, WorldSystem, AutomationSystem

---

### 3. PrestigeNodes Definition Module

**File**: `src/systems/prestige/PrestigeNodes.ts`

Pure module exporting the static `PRESTIGE_NODES: readonly PrestigeBonusNode[]` array — generated at load time by the loop in business-logic-model.md. Also exports:
- `nodeCost(tier: number): number`
- `findNodeById(id: string): PrestigeBonusNode | undefined`

---

### 4. PrestigeAscensionScene

**File**: `src/scenes/PrestigeAscensionScene.ts`

Phaser scene. Plays the 3-phrase cutscene, listens for ESC to skip, transitions back to GameScene. No business logic — display-only.

Registered in `BootScene` scene list.

---

### 5. PrestigePanel

**File**: `src/ui/panels/PrestigePanel.ts`

Extends `Panel` (Unit 5 abstract base). Renders the 4×10 skill tree grid, Ascend button, shard balance, and ascension count + title. Drag/resize/close per panel contract.

---

### 6. Toolbar Modifications

**File**: `src/ui/Toolbar.ts` (modified)

Adds 9th button between Target and Settings. Listens for `PRESTIGE_THRESHOLD_REACHED` event to reveal. JS-driven reveal animation per NFR-U7-PERF-04.

---

### 7. POP Zone Data

**File**: `src/data/zones/zones.json` (modified)

Append a new zone entry:
```json
{
  "id": "plane_of_power",
  "name": "Plane of Power",
  "description": "A liminal space between mortal lives.",
  "minLevel": 50,
  "connections": [],
  "mobSpawns": [],
  "isPrestigeZone": true
}
```

Zone schema may need an optional `isPrestigeZone` field. If `ZoneDefinition` does not include it, add via `.optional()` extension.

---

### 8. CharacterSystem Hook

**File**: `src/systems/character/CharacterSystem.ts` (modified)

Adds `recomputeEffectiveStats()` (if not already present) and consumes `PrestigeSystem.getEffects()` in `getEffectiveStat(stat)`. Setter-injection wiring in `GameManager` (avoid constructor cycle).

`gainXp` multiplies amount by `effects.xpMultiplier` before adding.

---

### 9. AutomationSystem Hook

**File**: `src/systems/combat/AutomationSystem.ts` (modified)

`awardAp` multiplies amount by `effects.apMultiplier` before adding.

---

### 10. SaveMigrator Migration Entry

**File**: `src/utils/SaveMigrator.ts` (modified)

```typescript
const MIGRATIONS: Readonly<Record<number, MigrationFn>> = {
  1: (input) => {
    const state = (input.state as Record<string, unknown>) ?? {};
    return {
      ...input,
      state: { ...state, prestige: emptyPrestigeState() },
    };
  },
};
```

Verified by the v1 sample fixture (NFR-U7-TEST-03).

---

### 11. CURRENT_SAVE_VERSION Bump

**File**: `src/data/types/SaveData.ts` (modified)

```typescript
export const CURRENT_SAVE_VERSION = 2;  // was 1
```

The version-snapshot CI test (`SaveVersioning.test.ts`) will pass once both the schema shape change AND the version bump land together.

---

### 12. GameEvents Additions

**File**: `src/core/GameEvents.ts` (modified)

```typescript
PRESTIGE_THRESHOLD_REACHED = 'prestige:thresholdReached',
PRESTIGE_BONUS_PURCHASED = 'prestige:bonusPurchased',
PRESTIGE_POP_ENTERED = 'prestige:popEntered',
PRESTIGE_POP_EXITED = 'prestige:popExited',
```

`PRESTIGE_ASCENDED` payload extended to `{ ascensionCount: number; shardsAwarded: number; title: string }`.

---

### 13. Result FailureCode Additions

**File**: `src/data/types/Result.ts` (modified)

```typescript
| 'already_owned'
| 'prerequisite_unmet'
| 'insufficient_shards'
| 'threshold_not_reached'
```

---

## CSS Additions

**File**: `src/styles/prestige.css` (new)

- Skill tree grid (4 cols × 10 rows)
- Node states: locked / affordable / owned
- Glow animation classes for toolbar reveal
- Ascend button danger style
- Cutscene text styles

Linked from `index.html`.

---

## Bundle Size Impact (Estimated)

| Module | Gzipped |
|---|---|
| PrestigeStateSchema | ~0.6 KB |
| PrestigeSystem | ~2 KB |
| PrestigeNodes | ~0.5 KB |
| PrestigeAscensionScene | ~0.8 KB |
| PrestigePanel | ~1.5 KB |
| Toolbar reveal patch | ~0.3 KB |
| CharacterSystem + AutomationSystem hooks | ~0.4 KB |
| SaveMigrator v1→v2 entry | ~0.1 KB |
| prestige.css | ~0.5 KB |
| **Estimated total addition** | **~6.7 KB gzipped** |

Well within Unit 1's bundle budget.

---

## Test Tooling

| Tool | Use |
|---|---|
| Vitest 2 | Unit tests (system, helpers, schema) |
| fast-check 3 | PBT for cost curve, titles, migration |
| Playwright 1.49 | E2E `prestige-ascension.spec.ts` |
| @testing-library/dom | PrestigePanel skill-tree assertions |

---

## Web API Surface
- `setTimeout` / `setInterval` — toolbar reveal animation
- Phaser Scene Manager — POP cutscene transition
- Existing Web Crypto / localStorage (via Unit 6) — no new browser APIs

---

## Open Items
- **None.** All dependencies inherited.
