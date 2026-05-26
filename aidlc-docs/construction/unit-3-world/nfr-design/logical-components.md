# Unit 3 — Logical Components

## Component: WorldSystem (Main Service)

**Location**: `src/systems/world/WorldSystem.ts`

```typescript
export class WorldSystem extends ServiceBase {
  private intervalHandle: number | null = null;
  private combatEngineRef: { isInCombat: () => boolean } | null = null;

  constructor(
    eventBus: EventBus,
    private readonly state: GameState,
    private readonly data: DataManager,
    private readonly characterSystem: CharacterSystem,
    private readonly random: () => number = Math.random,
  ) {
    super(eventBus);
    this.ensureWorldState();
  }

  // === Lifecycle ===
  startTick(): void;
  stopTick(): void;

  // === Zone management ===
  enterZone(zoneId: string): Result;
  travelTo(zoneId: string): Result;     // validates + delegates to enterZone
  cleanupZone(): void;

  // === Mob lifecycle ===
  spawnMob(mobDefId: string): MobInstance | null;
  despawnMob(instanceId: string, reason: 'killed' | 'cleanup' | 'expired'): void;
  getActiveMobs(): MobInstance[];                // defensive copy
  getMobInstance(id: string): MobInstance | null;
  updateMobHP(instanceId: string, delta: number): MobInstance | null;

  // === Corpses ===
  getCorpses(): CorpseInstance[];                // defensive copy
  lootCorpse(corpseId: string): Result;

  // === Loot ===
  rollLoot(lootTableId: string): LootDrop;
  private deliverLoot(slainInstance: MobInstance, drop: LootDrop): void;
  private handleMobDeath(inst: MobInstance): MobInstance;

  // === Tick ===
  tick(): void;
  private runAggroChecks(): void;
  private generateSpawnPosition(): { x: number; y: number };

  // === Combat integration (Unit 4) ===
  setCombatEngine(engine: { isInCombat: () => boolean }): void;
  private combatActive(): boolean;

  // === Persistence (Unit 6) ===
  serializeWorld(): SerializedWorldState;
  applyLoaded(state: SerializedWorldState): void;

  // === Validation ===
  private validateTravel(fromZoneId: string | null, toZoneId: string): Result;

  // === Internal ===
  private ensureWorldState(): void;     // initializes WorldState if state.world is empty
  protected override onDispose(): void; // calls stopTick()
}
```

---

## Component: New GameEvents

**Location**: `src/core/GameEvents.ts` (extend existing enum)

```typescript
// Add to GameEvent enum:
MOB_ENGAGED_PLAYER = 'world:mobEngagedPlayer',
CORPSE_CREATED = 'world:corpseCreated',
CORPSE_EXPIRED = 'world:corpseExpired',
TRAVEL_BLOCKED = 'world:travelBlocked',

// Add to GameEventMap:
[GameEvent.MOB_ENGAGED_PLAYER]: { mobInstanceId: string; reason: 'aggro' | 'assist' | 'pull' };
[GameEvent.CORPSE_CREATED]: { corpseId: string; mobDefId: string };
[GameEvent.CORPSE_EXPIRED]: { corpseId: string };
[GameEvent.TRAVEL_BLOCKED]: { toZoneId: string; reason: string };
```

---

## Component: Domain Type Files

**Location**: `src/data/types/`

- `WorldState.ts` — interface with mobInstances, corpses, respawnTimers, aggroTimer, activeZoneId
- `MobInstance.ts` — instance fields + optional `position`
- `CorpseInstance.ts` — corpse + CorpseItem
- `LootDrop.ts` — value object for loot results
- Updates to `SaveData.ts` — `SerializedGameState.world: SerializedWorldState`
- Updates to `index.ts` — barrel re-exports

---

## Component: Test-Only RNG Helper

**Location**: `tests/helpers/rng.ts`

```typescript
export function sequenceRng(values: number[]): () => number {
  let i = 0;
  return () => values[i++ % values.length];
}

export function mulberry32(seed: number): () => number {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = t + Math.imul(t ^ (t >>> 7), 61 | t) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
```

---

## Component: ZoneDefinition Refinement

**Location**: `src/data/types/ZoneDefinition.ts` (update existing)

```typescript
export interface ZoneDefinition {
  // ... existing fields ...
  aggroIntervalMs?: number;
  aggroChancePerTick?: number;
}
```

**Location**: `src/data/schemas/ZoneDefinition.schema.ts` (extend schema)

---

## Component: WorldState in GameState

`GameState.world` is replaced from `Record<string, unknown>` to typed `WorldState` (still stored as `Record<string, unknown>` for compatibility with the placeholder slices, but accessed via cast in WorldSystem similarly to how Unit 2 handles CharacterState). A future refactor can tighten this once all units replace their placeholders.

---

## Component: GameManager Wiring

`GameManager.initialize()` instantiates WorldSystem after CharacterSystem:

```typescript
initialize(cache: Phaser.Cache.CacheManager): void {
  // ... existing ...
  this.characterSystem = new CharacterSystem(...);
  this.worldSystem = new WorldSystem(this.eventBus, this.gameState, this.dataManager, this.characterSystem);
  // CombatEngine (Unit 4) will register itself via worldSystem.setCombatEngine(this.combatEngine) when it lands.
}
```

`GameScene.create()` calls `worldSystem.startTick()`; `GameScene.shutdown()` calls `worldSystem.stopTick()`.

---

## Component Inventory (Unit 3 Additions)

### New files
- `src/systems/world/WorldSystem.ts`
- `src/data/types/WorldState.ts`
- `src/data/types/MobInstance.ts`
- `src/data/types/CorpseInstance.ts`
- `src/data/types/LootDrop.ts`
- `tests/helpers/rng.ts`
- `tests/perf/world-tick.bench.ts`

### Files modified
- `src/data/types/SaveData.ts` — concrete `SerializedWorldState`
- `src/data/types/index.ts` — barrel exports
- `src/data/types/ZoneDefinition.ts` — optional aggro fields
- `src/data/schemas/ZoneDefinition.schema.ts` — schema for aggro fields
- `src/core/GameEvents.ts` — MOB_ENGAGED_PLAYER + CORPSE_CREATED + CORPSE_EXPIRED + TRAVEL_BLOCKED
- `src/boot/GameManager.ts` — instantiate WorldSystem; expose setter for Unit 4

### Test files (planned for Unit 3 Code Generation)
- `tests/unit/systems/world/WorldSystem.test.ts`
- `tests/unit/systems/world/WorldSystem.travel.test.ts`
- `tests/unit/systems/world/WorldSystem.loot.test.ts`
- `tests/unit/systems/world/WorldSystem.aggro.test.ts`
- `tests/pbt/LootProbability.pbt.test.ts` (10,000 runs)
- `tests/pbt/MobConcurrency.pbt.test.ts` (100 runs)
- `tests/pbt/WorldPersistence.pbt.test.ts` (100 runs)
- `tests/perf/world-tick.bench.ts`
