# Unit 1 — Domain Entities (Data Schemas)

All entities are TypeScript interfaces. JSON data files in `public/data/` must conform to these shapes. Runtime validation happens in `DataManager` on load (fail-fast in dev / skip-and-warn in prod per business-rules.md).

---

## Enumerations

### CharacterClassId
```typescript
type CharacterClassId = 'warrior' | 'magician' | 'druid';
```

### CharacterStat
```typescript
enum CharacterStat {
  STR = 'str', // Strength — melee damage, carry weight
  STA = 'sta', // Stamina — HP per level
  INT = 'int', // Intelligence — mana for INT casters
  WIS = 'wis', // Wisdom — mana for WIS casters
  AGI = 'agi', // Agility — AC, evasion
  DEX = 'dex', // Dexterity — hit chance, proc chance
  CHA = 'cha', // Charisma — faction/vendor pricing
}
```

### EquipmentSlot (21 slots — Full EQ)
```typescript
enum EquipmentSlot {
  PRIMARY   = 'primary',   // Main hand weapon
  SECONDARY = 'secondary', // Off-hand
  RANGE     = 'range',     // Bow / thrown
  HEAD      = 'head',
  FACE      = 'face',
  NECK      = 'neck',
  SHOULDERS = 'shoulders',
  ARMS      = 'arms',
  BACK      = 'back',      // Cloak slot
  WRIST_L   = 'wrist_l',
  WRIST_R   = 'wrist_r',
  HANDS     = 'hands',
  CHEST     = 'chest',
  WAIST     = 'waist',
  LEGS      = 'legs',
  FEET      = 'feet',
  EAR_L     = 'ear_l',
  EAR_R     = 'ear_r',
  RING_L    = 'ring_l',
  RING_R    = 'ring_r',
  CHARM     = 'charm',
}
```

### Other Enumerations
```typescript
type ArmorType   = 'cloth' | 'leather' | 'chain' | 'plate';
type WeaponType  = '1h_blunt' | '1h_slashing' | '1h_piercing' | '2h_blunt' | '2h_slashing' | 'bow' | 'thrown' | 'shield';
type DamageType  = 'physical' | 'fire' | 'cold' | 'magic' | 'poison' | 'disease';
type ItemType    = 'weapon' | 'armor' | 'accessory' | 'consumable' | 'quest';
type Rarity      = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
type FactionId   = string; // e.g., 'gnolls', 'crushbone_orcs', 'qeynos_guards'

enum SpellEffectType {
  DAMAGE  = 'damage',
  HEAL    = 'heal',
  BUFF    = 'buff',
  DEBUFF  = 'debuff',
  SUMMON  = 'summon',
}

enum SpellTargetType {
  SELF   = 'self',
  ENEMY  = 'enemy',
  ALLY   = 'ally',
  AREA   = 'area',
}

type ConColor = 'green' | 'light_blue' | 'blue' | 'white' | 'yellow' | 'red';
```

---

## ClassDefinition

```typescript
interface ClassDefinition {
  id: CharacterClassId;
  name: string;                    // 'Warrior'
  description: string;             // flavor text shown in character creator
  baseStats: Record<CharacterStat, number>;  // STR/STA/INT/WIS/AGI/DEX/CHA at level 1
  hitPointsPerLevel: number;       // HP gained per level (modified by STA)
  manaPerLevel: number;            // MP gained per level (0 for Warrior)
  primaryStat: CharacterStat;      // STR for Warrior, INT for Magician, WIS for Druid
  manaUser: boolean;               // false for Warrior
  pureCaster: boolean;             // true for Magician
  meleeCapable: boolean;           // true for Warrior + Druid
  armorRestrictions: ArmorType[];  // armor types this class CAN wear; empty = all
  weaponRestrictions: WeaponType[];// weapon types this class CAN wield; empty = all
  meditation: boolean;             // can sit to accelerate mana regen
  startingSpells: string[];        // spell IDs available at level 1
  startingSkills: string[];        // skill IDs (e.g., '1h_blunt', 'meditate')
}
```

---

## MobDefinition (Full Simulation)

```typescript
interface MobDefinition {
  id: string;                      // 'goblin_warrior_blackburrow'
  name: string;                    // 'a goblin warrior'
  level: number;                   // 1-60
  hp: number;                      // max HP
  damageRange: { min: number; max: number; }; // per-swing damage
  armorClass: number;
  xpReward: number;                // base XP before level differential
  lootTableId: string;             // reference to LootTable.id
  respawnSeconds: number;          // time before mob respawns after death
  faction: FactionId;
  aggro: boolean;                  // attacks player on sight
  runsAtPercent: number;           // HP % at which mob flees (0 = never)
  assists: string[];               // mob IDs that come to its aid when this mob is attacked
  procAbilities: ProcAbility[];    // special attacks with proc chance
  con: ConColor | null;            // optional difficulty color override (else computed from level)
}

interface ProcAbility {
  id: string;                      // 'goblin_kick', 'frost_bite'
  name: string;
  chance: number;                  // 0-1 per swing
  spellId?: string;                // optional: triggers a spell effect on proc
  damageBonus?: { min: number; max: number; };
}
```

---

## ItemDefinition

```typescript
interface ItemDefinition {
  id: string;                      // 'rusty_short_sword'
  name: string;                    // 'a rusty short sword'
  lore: string;                    // EQ-style flavor description
  slot: EquipmentSlot | 'inventory'; // 'inventory' = consumables / quest items
  itemType: ItemType;
  weaponType?: WeaponType;         // required if itemType = 'weapon'
  armorType?: ArmorType;           // required if itemType = 'armor'
  stats: Partial<Record<CharacterStat, number>>;
  hpBonus: number;
  manaBonus: number;
  acBonus: number;
  damage?: { min: number; max: number; delayMs: number; }; // weapons only
  classRestrictions: CharacterClassId[]; // empty = usable by all classes
  levelRequirement: number;
  weight: number;                  // tenths of a stone (EQ-style: 30 = 3.0 stones)
  rarity: Rarity;
  sellPrice: number;               // copper pieces vendor pays
  noDrop: boolean;                 // true = soulbound on equip (EQ-style)
  spriteKey: string;               // Phaser sprite atlas key
}
```

---

## SpellDefinition (Damage + Utility)

```typescript
interface SpellDefinition {
  id: string;                      // 'magician_burn'
  name: string;                    // 'Burn'
  description: string;
  levelRequired: number;
  classRestrictions: CharacterClassId[];
  manaCost: number;
  castTimeMs: number;
  cooldownMs: number;              // reuse time after cast
  effectType: SpellEffectType;
  targetType: SpellTargetType;

  // Direct damage / heal (effectType = damage or heal)
  damageRange?: { min: number; max: number; };
  damageType?: DamageType;
  healRange?: { min: number; max: number; };

  // Buff / Debuff (effectType = buff or debuff)
  buffDuration?: number;           // ms
  buffEffects?: BuffEffect[];

  // Recurring (HoT / DoT)
  recurringTick?: {
    intervalMs: number;            // typically 6000 (1 EQ tick)
    ticks: number;                 // how many ticks total
  };

  // Summon (effectType = summon)
  petType?: string;                // ID into pet definitions table
  spriteKey: string;               // spell icon
}

interface BuffEffect {
  stat?: CharacterStat;            // adds to a base stat
  value: number;                   // positive (buff) or negative (debuff)
  hpBonus?: number;
  manaBonus?: number;
  acBonus?: number;
  hasteFactor?: number;            // attack speed multiplier
}
```

---

## LootTable (Tiered)

```typescript
interface LootTable {
  id: string;
  guaranteedDrops: { itemId: string; quantity: number; }[];      // always drops
  randomDrops: { itemId: string; chance: number; maxQuantity: number; }[]; // each rolled independently
  rareDrops: { itemId: string; chance: number; }[];              // each rolled independently, low chance
  goldRange?: { min: number; max: number; };                     // copper pieces (EQ-style)
}
```

---

## ZoneDefinition (Directed Edges with Conditions)

```typescript
interface ZoneDefinition {
  id: string;                      // 'blackburrow'
  name: string;                    // 'Blackburrow'
  description: string;
  levelRange: { min: number; max: number; };
  backgroundAssetKey: string;      // Phaser sprite/atlas key
  musicAssetKey: string;           // AudioManager track key
  ambientSfxKeys: string[];        // looping ambient sounds (wind, water, etc.)
  mobPool: ZoneMobPoolEntry[];
  connections: ZoneConnection[];
  isTutorial: boolean;             // tutorial zones may skip death penalty
}

interface ZoneMobPoolEntry {
  mobId: string;
  weight: number;                  // probability weight for spawn selection
  maxConcurrent: number;           // max simultaneous instances of this mob in zone
}

interface ZoneConnection {
  fromZoneId: string;              // always equals containing zone's id
  toZoneId: string;
  unlockCondition?: ZoneUnlockCondition;
  description?: string;            // 'A perilous mountain pass to the east...'
}

type ZoneUnlockCondition =
  | { type: 'level'; requiredLevel: number; }
  | { type: 'item';  requiredItemId: string; }
  | { type: 'quest'; requiredQuestId: string; };
```

---

## SaveData (Persistence Envelope)

```typescript
interface SaveData {
  saveVersion: number;             // increments on schema-breaking changes; starts at 1
  createdAt: string;               // ISO 8601 — when character was created
  updatedAt: string;               // ISO 8601 — when last saved
  characterName: string;
  characterClass: CharacterClassId;
  checksum: string;                // SHA-256 of JSON.stringify(state) — SECURITY-13
  state: SerializedGameState;      // full GameState serialization
}

// SerializedGameState is the JSON-safe shape of GameState; defined per-unit as systems contribute their state slices
interface SerializedGameState {
  character: SerializedCharacterState;   // Unit 2
  inventory: SerializedInventoryState;   // Unit 2
  world: SerializedWorldState;           // Unit 3
  combat: SerializedCombatState;         // Unit 4
  automation: SerializedAutomationState; // Unit 4
  prestige: SerializedPrestigeState;     // Unit 7
  settings: SerializedSettingsState;     // Unit 1
  uiLayout: SerializedUILayoutState;     // Unit 5
}
```

---

## SettingsState (Unit 1 — owned)

```typescript
interface SettingsState {
  audio: {
    masterMute: boolean;
    musicVolume: number;           // 0.0 – 1.0
    sfxVolume: number;             // 0.0 – 1.0
  };
  display: {
    crtScanlineOverlay: boolean;
    uiScale: number;               // 0.75 – 1.5
    fontSize: 'small' | 'medium' | 'large';
  };
  accessibility: {
    highContrastMode: boolean;
    reducedMotion: boolean;
  };
}
```

---

## LogEntry (Logger)

```typescript
type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogEntry {
  timestamp: string;               // ISO 8601
  level: LogLevel;
  message: string;
  context?: Record<string, unknown>;
}
```
