# Unit 2 — Domain Entities

## CharacterState

```typescript
interface CharacterState {
  name: string;
  classId: CharacterClassId;
  level: number;                                // 1–60
  experience: number;                           // XP accumulated toward next level (resets to 0 on level-up)
  experienceDebt: number;                       // XP owed from prior deaths
  baseStats: Record<CharacterStat, number>;    // class starting stats + player allocations
  unallocatedStatPoints: number;                // 3 awarded per level-up; player distributes via UI
  currentHP: number;
  currentMP: number;
  knownSpells: string[];                        // spell IDs the player has scribed
  memorizedSpells: (string | null)[];          // length 9; null = empty slot
  skills: Record<string, number>;               // skillId → current skill value (1..cap)
  isDead: boolean;                              // true between death and respawn confirmation
}
```

### Invariants
- `level >= 1 && level <= 60`
- `experience >= 0 && experience < xpToNext(level)`  (always strictly less; level-up triggers when this would be ≥)
- `experienceDebt >= 0`
- `unallocatedStatPoints >= 0`
- `currentHP >= 0 && currentHP <= maxHP(state)`
- `currentMP >= 0 && currentMP <= maxMP(state)`
- `memorizedSpells.length === 9`
- All ids in `memorizedSpells` (non-null) appear in `knownSpells`
- All ids in `knownSpells` resolve in `DataManager.getSpell(id)`
- All keys in `skills` are recognized skill IDs (`'1h_blunt'`, `'meditation'`, etc.)
- `skills[id] <= skillCap(classId, id, level)` for all entries (see business-rules.md)

---

## InventoryState

```typescript
interface InventoryState {
  equipment: Partial<Record<EquipmentSlot, ItemInstance>>;  // up to 21 slots
  bags: (ItemInstance | null)[];                            // fixed-size 30 inventory slots; null = empty
  copper: number;                                           // currency in copper pieces
}

interface ItemInstance {
  instanceId: string;       // UUID; unique across the save
  definitionId: string;     // resolves in DataManager.getItem
  acquiredAt: string;       // ISO timestamp
}
```

### Invariants
- `bags.length === 30`
- `copper >= 0`
- Every `definitionId` resolves in `DataManager.getItem()`
- For each populated `equipment[slot]` entry: `DataManager.getItem(equipment[slot].definitionId).slot === slot` (item's intrinsic slot matches the equipped position; with two exceptions: `2h_*` weaponType items reserve both PRIMARY and SECONDARY logically, but the item itself is stored under PRIMARY)
- No duplicate `instanceId` across `equipment` and `bags`

---

## MemorizedSpellSlot

Slots are addressed by index 0–8. The state lives in `CharacterState.memorizedSpells` and accessor helpers wrap it:

```typescript
interface MemorizedSpellSlot {
  index: number;              // 0..8
  spellId: string | null;
  cooldownReadyAt: number;    // epoch ms; 0 = ready; set on cast
}
```

For simplicity, `CharacterState.memorizedSpells` stores just the spell IDs; cooldown timestamps live in a parallel array `memorizedCooldowns: number[]` (length 9).

```typescript
interface CharacterState {
  // ...existing fields...
  memorizedCooldowns: number[];   // length 9; epoch ms when slot is ready again
}
```

---

## DeathSnapshot

When the player dies, a snapshot is recorded for the respawn flow:

```typescript
interface DeathSnapshot {
  diedAt: string;            // ISO timestamp
  zoneId: string;            // where death occurred
  killedByMobId?: string;
  debtAdded: number;         // XP debt accrued from this death
}
```

Only the most-recent DeathSnapshot is retained (`CharacterState.lastDeath?: DeathSnapshot`).

---

## Equipment Slot Type Guards

```typescript
function isWeaponSlot(slot: EquipmentSlot): boolean {
  return slot === EquipmentSlot.PRIMARY ||
         slot === EquipmentSlot.SECONDARY ||
         slot === EquipmentSlot.RANGE;
}

function is2HWeapon(item: ItemDefinition): boolean {
  return item.weaponType === '2h_blunt' || item.weaponType === '2h_slashing';
}

function isArmorSlot(slot: EquipmentSlot): boolean {
  return slot !== EquipmentSlot.PRIMARY &&
         slot !== EquipmentSlot.SECONDARY &&
         slot !== EquipmentSlot.RANGE;
}

function isJewelrySlot(slot: EquipmentSlot): boolean {
  return slot === EquipmentSlot.EAR_L ||
         slot === EquipmentSlot.EAR_R ||
         slot === EquipmentSlot.RING_L ||
         slot === EquipmentSlot.RING_R ||
         slot === EquipmentSlot.NECK ||
         slot === EquipmentSlot.CHARM;
}
```

---

## SerializedCharacterState / SerializedInventoryState

Both are JSON-safe shallow copies of the in-memory state:

```typescript
type SerializedCharacterState = CharacterState;       // already JSON-safe
type SerializedInventoryState  = InventoryState;      // already JSON-safe
```

Future schema changes flow through `SaveMigrator`.

---

## Initial Character Construction

When `CharacterSystem.initNewCharacter(classId, name)` runs:

```
const def = dataManager.getClass(classId)
character = {
  name,
  classId,
  level: 1,
  experience: 0,
  experienceDebt: 0,
  baseStats: { ...def.baseStats },
  unallocatedStatPoints: 0,           // no initial points; first awarded at level 2
  currentHP: 0,                       // set after derived stats compute
  currentMP: 0,
  knownSpells: [ ...def.startingSpells ],
  memorizedSpells: [
    def.startingSpells[0] ?? null,    // pre-fill first slot with first known spell
    null, null, null, null, null, null, null, null
  ],
  memorizedCooldowns: [0, 0, 0, 0, 0, 0, 0, 0, 0],
  skills: Object.fromEntries(def.startingSkills.map(s => [s, 1])),  // start at 1
  isDead: false,
}

// After construction, recalculate derived stats:
const maxHP = computeMaxHP(character)
const maxMP = computeMaxMP(character)
character.currentHP = maxHP
character.currentMP = maxMP

inventory = {
  equipment: {},                      // empty; player loots/buys
  bags: Array(30).fill(null),
  copper: 0,
}
```
