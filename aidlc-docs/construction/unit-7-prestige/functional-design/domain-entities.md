# Unit 7 — Domain Entities

## Concept

Prestige (EQ-style "Plane of Power"). At level 50, the player can ascend: their character resets to level 1 in the tutorial zone, but world zone unlocks and corpse cache persist. The player earns **Planar Shards** scaled to level at ascension, which are spent in a skill-tree on permanent bonuses across four categories.

---

## Constants

```typescript
export const ASCENSION_LEVEL_THRESHOLD = 50;      // Q2 = A
export const POP_ZONE_ID = 'plane_of_power';      // Q7 = A
export const SOFT_CAP_TIER = 5;                   // Q6 = C
export const PRESTIGE_BONUS_CATEGORIES = [
  'stat_bonus',     // +1 to all stats per tier
  'xp_multiplier',  // +5% XP per tier
  'ap_multiplier',  // +5% AP per tier
  'starter_kit',    // free starter potions / gear per tier
] as const;

export const ORDINAL_TITLES = [
  'the Mortal',         // 0 ascensions — implicit, no prefix shown
  'the Reborn',         // 1
  'the Twice-Born',     // 2
  'the Thrice-Born',    // 3
  'the Fourfold',       // 4
  'the Fivefold',       // 5
  'the Ascendant',      // 6
  'the Elevated',       // 7
  'the Empyreal',       // 8
  'the Eternal',        // 9
  'the Planar',         // 10+
] as const;
```

---

## Types

### PrestigeBonusCategory

```typescript
export type PrestigeBonusCategory =
  | 'stat_bonus'
  | 'xp_multiplier'
  | 'ap_multiplier'
  | 'starter_kit';
```

### PrestigeBonusNode

A node in the skill tree.

```typescript
export interface PrestigeBonusNode {
  id: string;                           // unique node id, e.g., 'stat_bonus_1'
  category: PrestigeBonusCategory;
  tier: number;                         // 1, 2, 3, …
  baseCost: number;                     // shards to purchase tier 1
  prerequisites: string[];              // ids of nodes that must be purchased first
}
```

### PrestigeBonusTier (per-category state)

```typescript
export interface PrestigeBonusTier {
  category: PrestigeBonusCategory;
  currentTier: number;                  // 0 if not purchased
}
```

### PrestigeState

Lives inside the save slot's serialized state (Q8 = A).

```typescript
export interface PrestigeState {
  ascensionCount: number;               // increments on each ascension
  planarShards: number;                 // unspent currency
  lifetimeShardsEarned: number;         // diagnostic / for badges
  bonusTiers: Record<PrestigeBonusCategory, number>;
  purchasedNodeIds: string[];           // node ids that have been bought
  highestLevelReached: number;          // sticky — max level achieved across lives in this save
}

export function emptyPrestigeState(): PrestigeState {
  return {
    ascensionCount: 0,
    planarShards: 0,
    lifetimeShardsEarned: 0,
    bonusTiers: {
      stat_bonus: 0,
      xp_multiplier: 0,
      ap_multiplier: 0,
      starter_kit: 0,
    },
    purchasedNodeIds: [],
    highestLevelReached: 1,
  };
}
```

### PrestigeBonusEffects (derived; not persisted)

Computed by `PrestigeSystem.computeEffects(prestigeState)` and applied via existing CharacterSystem / AutomationSystem hooks.

```typescript
export interface PrestigeBonusEffects {
  flatStatBonus: number;                // adds to each base stat (str, sta, …)
  xpMultiplier: number;                 // multiplier ≥ 1; e.g., 1.25 for +25%
  apMultiplier: number;                 // multiplier ≥ 1
  starterKitTier: number;               // 0–N; 0 = no starter kit
}
```

### AscensionResult

Returned from `PrestigeSystem.ascend()`.

```typescript
export interface AscensionResult {
  shardsAwarded: number;
  newAscensionCount: number;
  title: string;                        // e.g., "the Twice-Born"
}
```

---

## Skill Tree Definition

Per Q12 = B, bonuses arrange in branches with prerequisites. Each category has 10 tier nodes (`stat_bonus_1` … `stat_bonus_10`), tier N requires tier N-1.

Cost formula (per Q6 = C — soft cap at tier 5, exponential beyond):
```typescript
function nodeCost(tier: number): number {
  if (tier <= 5) return tier;                  // 1, 2, 3, 4, 5 shards
  return Math.pow(2, tier - 5) * 5;            // 10, 20, 40, 80, 160 for tiers 6–10
}
```

Cross-branch prerequisites: tier 6+ in any branch additionally requires `xp_multiplier_5` OR `stat_bonus_5` (entry-gate to the "ascendant" half of the tree).

---

## Title Rules

```typescript
export function titleForAscensionCount(count: number): string {
  if (count <= 0) return '';                                       // no prefix
  return ORDINAL_TITLES[Math.min(count, ORDINAL_TITLES.length - 1)];
}

export function fullTitledName(characterName: string, ascensionCount: number): string {
  const title = titleForAscensionCount(ascensionCount);
  return title ? `${characterName}, ${title}` : characterName;
}
```

---

## GameState Hook

`GameState.prestige` (was `Record<string, unknown>` placeholder) becomes typed as `PrestigeState` once Unit 7 lands. `toJSON()` and `applySerialized()` continue to work since prestige is already a slice in `SerializedGameState`.

---

## New GameEvents

```typescript
PRESTIGE_THRESHOLD_REACHED = 'prestige:thresholdReached',     // emit when level hits 50
PRESTIGE_BONUS_PURCHASED = 'prestige:bonusPurchased',         // emit on shard spend
PRESTIGE_POP_ENTERED = 'prestige:popEntered',                 // emit when player enters POP cutscene
PRESTIGE_POP_EXITED = 'prestige:popExited',                   // emit when cutscene completes
```

`PRESTIGE_ASCENDED` already exists from Unit 1 — payload extended to `{ ascensionCount, shardsAwarded, title }`.

---

## Persistence Hook (Q8 = A)

PrestigeState lives in `SaveData.state.prestige`. The existing `SerializedGameState.prestige: Record<string, unknown>` placeholder is replaced by `PrestigeState`. SaveDataSchema needs a corresponding Zod sub-schema.

CURRENT_SAVE_VERSION must bump from 1 → 2 in this unit (per NFR-U6-INT-04 strict versioning). A v1→v2 migration entry initializes `prestige = emptyPrestigeState()` for legacy saves.

---

## POP Zone Definition (Q7 = A)

Added to `src/data/zones/zones.json` as a special non-combat zone:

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

The cutscene scene is `PrestigeAscensionScene` (Phaser scene) — visited briefly during ascension; player not interactive.
