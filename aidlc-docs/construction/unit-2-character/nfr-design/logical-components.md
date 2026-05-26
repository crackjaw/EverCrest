# Unit 2 — Logical Components

## Component: IdGenerator (already specified in NFR Requirements)

**Location**: `src/utils/IdGenerator.ts`

```typescript
export class IdGenerator {
  static newId(): string {
    return crypto.randomUUID();
  }
}
```

Used by CharacterSystem when creating new `ItemInstance` objects (loot, vendor purchase, save migration). Tests mock via `vi.spyOn(IdGenerator, 'newId').mockReturnValue('test-uuid-1')`.

---

## Component: ItemLocation + InventoryHelpers

**Location**: `src/systems/inventory/ItemLocation.ts` and `src/systems/inventory/InventoryHelpers.ts`

```typescript
// ItemLocation.ts
export type ItemLocation =
  | { kind: 'equipment'; slot: EquipmentSlot }
  | { kind: 'container'; index: number }
  | { kind: 'bag-sub'; containerIndex: number; slotIndex: number };

// InventoryHelpers.ts
export const InventoryHelpers = {
  locationEquals(a: ItemLocation, b: ItemLocation): boolean,
  itemAt(state: InventoryState, loc: ItemLocation): ItemInstance | null,
  setAt(state: InventoryState, loc: ItemLocation, item: ItemInstance | null): void,
  isEmpty(state: InventoryState, loc: ItemLocation): boolean,
  findFirstEmpty(state: InventoryState): ItemLocation | null,
  totalCapacity(state: InventoryState, dataManager: DataManager): number,
  totalOccupied(state: InventoryState): number,
};
```

These helpers are pure functions over `InventoryState` and have no side effects, making them trivial to unit-test and PBT.

---

## Component: BuffStore

**Location**: `src/systems/character/BuffStore.ts`

```typescript
export interface BuffInstance {
  instanceId: string;
  spellId: string;
  appliedAt: number;
  expiresAt: number;
  effects: BuffEffect[];
}

export class BuffStore {
  private active = new Map<string, BuffInstance>();

  addBuff(buff: BuffInstance): void {
    this.active.set(buff.instanceId, buff);
  }

  removeBuff(instanceId: string): boolean {
    return this.active.delete(instanceId);
  }

  getActiveBuffs(): readonly BuffInstance[] {
    return [...this.active.values()];
  }

  expireDueBuffs(now: number): BuffInstance[] {
    const expired: BuffInstance[] = [];
    for (const [id, buff] of this.active) {
      if (buff.expiresAt <= now) {
        expired.push(buff);
        this.active.delete(id);
      }
    }
    return expired;
  }

  clear(): void {
    this.active.clear();
  }
}
```

Pure data store; no event emission (CharacterSystem.tick() emits BUFF_EXPIRED after calling `expireDueBuffs`).

---

## Component: EquipmentBonusAggregator

**Location**: `src/systems/character/EquipmentBonusAggregator.ts`

Pure function that sums equipment bonuses + active buff bonuses into a single bonuses record. Used inside all derived-stat formulas.

```typescript
export interface AggregatedBonuses {
  hp: number;
  mana: number;
  ac: number;
  stats: Partial<Record<CharacterStat, number>>;
  hasteFactor: number;
}

export function aggregateBonuses(
  inventory: InventoryState,
  buffs: readonly BuffInstance[],
  dataManager: DataManager,
): AggregatedBonuses {
  // ... sums equipment.X.hpBonus + buff.effects.hpBonus etc.
}
```

Decoupling this from CharacterSystem keeps the derived-stat formulas readable and the aggregator independently testable (PBT-friendly).

---

## Component: CharacterSystem (Domain Service)

**Location**: `src/systems/character/CharacterSystem.ts`

Implements the methods in business-logic-model.md plus the patterns above. Extends ServiceBase (Unit 1):

```typescript
export class CharacterSystem extends ServiceBase {
  private buffs = new BuffStore();
  private pendingSkillUps: SkillUpRecord[] = [];

  constructor(
    eventBus: EventBus,
    private readonly state: GameState,
    private readonly data: DataManager,
  ) {
    super(eventBus);
    // No own subscriptions in Unit 2; Unit 4 will trigger character methods directly via getService().
  }

  // === Initialization ===
  initNewCharacter(classId: CharacterClassId, name: string): Result;
  loadCharacter(character: CharacterState, inventory: InventoryState): void;

  // === Stats ===
  getMaxHP(): number;
  getMaxMP(): number;
  getAC(): number;
  getATK(): number;
  getCurrentHP(): number;
  getCurrentMP(): number;
  modifyHP(delta: number): void;
  modifyMP(delta: number): void;
  recalculateDerivedStats(): void;

  // === Leveling / XP ===
  addExperience(amount: number): LevelUpResult | null;
  getCurrentLevel(): number;
  getExperienceToNextLevel(): number;
  applyDeathPenalty(): number;

  // === Stat allocation ===
  allocateStatPoint(stat: CharacterStat): Result;
  allocateStatPoints(allocations: Partial<Record<CharacterStat, number>>): Result;
  getUnallocatedStatPoints(): number;

  // === Equipment ===
  equip(from: ItemLocation, targetSlot: EquipmentSlot): Result;
  unequip(slot: EquipmentSlot): Result<ItemInstance | null>;
  unequipBag(containerIndex: number): Result;
  moveItem(from: ItemLocation, to: ItemLocation): Result;
  addItemToInventory(definitionId: string): Result<ItemLocation>;

  // === Spells / Skills ===
  memorizeSpell(spellId: string, slotIndex: number): Result;
  unmemorizeSpell(slotIndex: number): Result;
  getMemorizedSpell(slotIndex: number): SpellDefinition | null;
  practiceSkill(skillId: string): boolean;
  getSkillValue(skillId: string): number;

  // === Buffs (called by Unit 4 CombatEngine) ===
  addBuff(buff: BuffInstance): void;
  removeBuff(instanceId: string): boolean;
  getActiveBuffs(): readonly BuffInstance[];

  // === Tick (called by WorldSystem each second; CombatEngine flushes after each 6s tick) ===
  tick(deltaMs: number): void;
  flushPendingEvents(): void;       // emits SKILL_UPS, BUFF_EXPIRED
}
```

---

## Component: New GameEvents (added to existing enum)

**Location**: `src/core/GameEvents.ts` (extend the existing enum)

```typescript
// Add to GameEvent enum:
SKILL_UPS = 'character:skillUps',
SAVE_REQUESTED = 'persistence:saveRequested',

// Add to GameEventMap:
[GameEvent.SKILL_UPS]: { upgrades: { skillId: string; oldValue: number; newValue: number }[] };
[GameEvent.SAVE_REQUESTED]: Record<string, never>;
```

These are extensions to the Unit 1 EventBus; no breaking changes.

---

## Component: SkillTiers Data Layer

**Location**:
- `public/data/skill-tiers.json` — data file
- `src/data/schemas/SkillTiers.schema.ts` — Zod schema
- `src/data/DataManager.ts` — new accessor methods

```typescript
// SkillTiers.schema.ts
export const SkillTiersSchema = z.record(
  z.enum(['warrior', 'magician', 'druid']),
  z.record(z.string(), z.number().int().min(1).max(10)),
);

// DataManager additions:
private skillTiers!: Record<CharacterClassId, Record<string, number>>;

validateAllData(cache): {
  // ... existing validations ...
  this.skillTiers = SkillTiersSchema.parse(cache.json.get('skill-tiers'));
}

getSkillTier(classId, skillId): number {
  return this.skillTiers[classId]?.[skillId] ?? 0;
}

getSkillCap(classId, skillId, level): number {
  const tier = this.getSkillTier(classId, skillId);
  return Math.floor(level * tier);
}
```

---

## Component: ItemDefinition Schema Refinement

**Location**: `src/data/schemas/ItemDefinition.schema.ts`

Add optional `bagSlots`:

```typescript
export const ItemDefinitionSchema = z.object({
  // ... existing fields ...
  bagSlots: z.number().int().min(1).max(20).optional(),
}).refine(...);
```

Existing `items.json` continues to validate (the field is optional). A new starter bag item is added in Code Generation.

---

## Component Inventory (Unit 2 Additions)

### New files
- `src/utils/IdGenerator.ts`
- `src/systems/character/CharacterSystem.ts`
- `src/systems/character/BuffStore.ts`
- `src/systems/character/EquipmentBonusAggregator.ts`
- `src/systems/inventory/ItemLocation.ts`
- `src/systems/inventory/InventoryHelpers.ts`
- `src/data/schemas/SkillTiers.schema.ts`
- `public/data/skill-tiers.json`
- (TS interface files for CharacterState, InventoryState, BuffInstance — added to `src/data/types/`)

### Files modified
- `src/core/GameEvents.ts` — add SKILL_UPS, SAVE_REQUESTED
- `src/data/DataManager.ts` — add skill tiers, getSkillCap
- `src/data/schemas/ItemDefinition.schema.ts` — add bagSlots field
- `src/data/types/ItemDefinition.ts` — add bagSlots field
- `src/data/types/SaveData.ts` — replace placeholder slices with concrete CharacterState + InventoryState
- `src/boot/GameManager.ts` — instantiate CharacterSystem in `initialize()`
- `public/data/items.json` — add starter 8-slot bag item

### Data files
- `public/data/skill-tiers.json` (new)

### Test files (planned for Unit 2 Code Generation)
- `tests/unit/systems/CharacterSystem.test.ts`
- `tests/unit/systems/BuffStore.test.ts`
- `tests/unit/systems/EquipmentBonusAggregator.test.ts`
- `tests/unit/systems/InventoryHelpers.test.ts`
- `tests/unit/utils/IdGenerator.test.ts`
- `tests/pbt/CharacterFormulas.pbt.test.ts` (XP curve, derived stats — 500 runs)
- `tests/pbt/InventoryRoundTrip.pbt.test.ts` (equip/unequip — 100 runs)
- `tests/pbt/StatAllocation.pbt.test.ts` (invariant — 100 runs)
- `tests/pbt/SkillProgression.pbt.test.ts` (cap respected — 100 runs)
- `tests/perf/equip.bench.ts` (NFR-U2-PERF-01)
