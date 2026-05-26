# Unit 3 — Domain Entities

## WorldState

```typescript
export interface WorldState {
  activeZoneId: string | null;
  mobInstances: MobInstance[];
  corpses: CorpseInstance[];
  respawnTimers: RespawnTimer[];
  aggroTimer: { lastTickAt: number };
  lastEnteredAt: string;        // ISO timestamp of last zone entry
}

export interface SerializedWorldState {
  activeZoneId: string | null;
  lastEnteredAt: string;
  // mob instances, corpses, and timers are NOT persisted (Q10 = B)
}
```

### Invariants
- `activeZoneId` is null only before the player has entered a zone (e.g., on the MainMenu)
- Every `MobInstance.id` is unique within `mobInstances`
- Every `CorpseInstance.id` is unique within `corpses`
- All `RespawnTimer.mobDefId` references resolve in DataManager
- `mobInstances.length` for any given mobDefId ≤ that mob's `maxConcurrent` in the active zone's `mobPool`

---

## MobInstance

```typescript
export interface MobInstance {
  id: string;                 // UUID (IdGenerator.newId())
  mobDefId: string;           // → MobDefinition.id
  currentHP: number;
  maxHP: number;              // snapshot of MobDefinition.hp at spawn (allows per-instance variants in future)
  spawnedAt: number;          // epoch ms
  inCombatWith: string | null; // player id placeholder ('player') or null
  isAggroed: boolean;          // true if mob has decided to engage but combat hasn't started
}
```

### Invariants
- `currentHP >= 0 && currentHP <= maxHP`
- `inCombatWith === null || inCombatWith === 'player'`  (v1.0 single-player; only the player is targetable)

---

## CorpseInstance

```typescript
export interface CorpseInstance {
  id: string;                 // UUID
  mobDefId: string;           // for sprite + display name
  zoneId: string;             // for cleanup on zone exit
  diedAt: number;             // epoch ms
  expiresAt: number;          // epoch ms (diedAt + CORPSE_DESPAWN_MS)
  remainingLoot: CorpseItem[];
  remainingGold: number;
}

export interface CorpseItem {
  instanceId: string;
  definitionId: string;
  quantity: number;
}
```

### Invariants
- `expiresAt === diedAt + CORPSE_DESPAWN_MS` (5 minutes; CORPSE_DESPAWN_MS = 300_000)
- `remainingLoot.length >= 0`
- `remainingGold >= 0`
- An empty corpse (`remainingLoot.length === 0 && remainingGold === 0`) is removed immediately on next world tick

---

## RespawnTimer (per-mob-def, ephemeral)

```typescript
export interface RespawnTimer {
  id: string;                 // UUID
  mobDefId: string;
  spawnAt: number;            // epoch ms when the mob respawns
}
```

### Invariants
- Created when a mob is despawned (kill, expire)
- Removed when the timer fires (mob spawned) OR when the player leaves the zone

---

## LootDrop (returned from loot roll)

```typescript
export interface LootDrop {
  items: { definitionId: string; quantity: number }[];
  gold: number;
}
```

A pure value object emitted by `WorldSystem.rollLoot()`; consumed by `WorldSystem.deliverLoot()` which routes items to the inventory or to a CorpseInstance.

---

## EngageRequest (Unit 4 integration hook)

WorldSystem does not start combat directly — it emits an event that CombatEngine (Unit 4) handles:

```typescript
// New GameEvent
MOB_ENGAGED_PLAYER = 'world:mobEngagedPlayer'

// Payload
{ mobInstanceId: string; reason: 'aggro' | 'assist' | 'pull' }
```

For Unit 3, this is fire-and-forget. Unit 4 will subscribe and initiate combat.

---

## Constants

```typescript
export const CORPSE_DESPAWN_MS = 300_000;   // 5 minutes
export const AGGRO_TICK_INTERVAL_MS = 2_000; // every 2 seconds, check aggro rolls
export const AGGRO_CHANCE_PER_TICK = 0.15;   // per aggressive mob per tick
export const WORLD_TICK_INTERVAL_MS = 1_000; // GameScene calls world.tick() every 1s
```

---

## Updated SaveData

`SerializedGameState.world` becomes typed:

```typescript
// In src/data/types/SaveData.ts (refinement):
export interface SerializedGameState {
  character: CharacterState;
  inventory: InventoryState;
  world: SerializedWorldState;            // ← was Record<string, unknown>
  combat: Record<string, unknown>;        // Unit 4
  automation: Record<string, unknown>;    // Unit 4
  prestige: Record<string, unknown>;      // Unit 7
  uiLayout: Record<string, unknown>;      // Unit 5
}
```

On load, `WorldSystem.applyLoaded(state)` restores `activeZoneId` and calls `enterZone(activeZoneId)` to repopulate (Q10 = B).
