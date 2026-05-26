# Unit 2 — Business Rules

## Constants

```typescript
const MAX_LEVEL = 60;
const MAX_BAG_SLOTS = 30;
const MAX_MEMORIZED_SPELLS = 9;
const STAT_POINTS_PER_LEVEL = 3;
const STAT_SOFTCAP = 200;
const STAT_HARDCAP = 999;
const BASE_HP = 50;            // baseline HP at level 1 before STA/equipment
const BASE_MP_CASTER = 0;      // mana classes get all MP from formula
const DEATH_DEBT_PERCENT = 0.10;
```

---

## Rule CHAR-01: XP Curve

`xpToNext(level)` returns the XP required to advance from `level` to `level+1`.

```typescript
function xpToNext(level: number): number {
  return Math.floor(200 * Math.pow(level, 2.5));
}
```

**Sample values**:

| Level | XP to Next |
|---|---|
| 1 | 200 |
| 5 | 11,180 |
| 10 | 63,245 |
| 20 | 357,770 |
| 30 | 985,901 |
| 40 | 2,024,693 |
| 50 | 3,535,533 |
| 59 | 5,366,512 |
| 60 | — (at cap; no more leveling) |

---

## Rule CHAR-02: Stat Diminishing Returns (Q4 answer B)

```typescript
function effectiveStat(value: number): number {
  if (value <= STAT_SOFTCAP) return value;
  return STAT_SOFTCAP + (value - STAT_SOFTCAP) / 2;
}
```

Applied universally to all 7 base stats before they enter derived-stat formulas.

---

## Rule CHAR-03: Derived HP

```typescript
function computeMaxHP(character: CharacterState): number {
  const def = dataManager.getClass(character.classId);
  const eqHpBonus = sumEquipmentBonuses(character).hp;
  return Math.floor(
    BASE_HP +
    character.level * def.hitPointsPerLevel +
    effectiveStat(character.baseStats.sta) * 4 +
    eqHpBonus
  );
}
```

---

## Rule CHAR-04: Derived MP

```typescript
function computeMaxMP(character: CharacterState): number {
  const def = dataManager.getClass(character.classId);
  if (!def.manaUser) return 0;
  const eqManaBonus = sumEquipmentBonuses(character).mana;
  return Math.floor(
    BASE_MP_CASTER +
    character.level * def.manaPerLevel +
    effectiveStat(character.baseStats[def.primaryStat]) * 5 +
    eqManaBonus
  );
}
```

---

## Rule CHAR-05: Armor Class

```typescript
function computeAC(character: CharacterState): number {
  const eqAcBonus = sumEquipmentBonuses(character).ac;
  return Math.floor(effectiveStat(character.baseStats.agi) / 4 + eqAcBonus);
}
```

---

## Rule CHAR-06: Attack Rating

```typescript
function computeATK(character: CharacterState): number {
  const equipped = inventory.equipment[EquipmentSlot.PRIMARY];
  const weaponMaxDmg = equipped
    ? (dataManager.getItem(equipped.definitionId).damage?.max ?? 0)
    : 0;   // unarmed deals 1 damage but adds 0 to ATK
  return Math.floor(
    effectiveStat(character.baseStats.str) +
    effectiveStat(character.baseStats.dex) / 2 +
    weaponMaxDmg +
    character.level
  );
}
```

---

## Rule CHAR-07: Equipment Stat Aggregation

```typescript
function sumEquipmentBonuses(character: CharacterState): {
  hp: number; mana: number; ac: number; stats: Partial<Record<CharacterStat, number>>;
} {
  let hp = 0, mana = 0, ac = 0;
  const stats: Partial<Record<CharacterStat, number>> = {};
  for (const item of Object.values(inventory.equipment)) {
    if (!item) continue;
    const def = dataManager.getItem(item.definitionId);
    hp += def.hpBonus;
    mana += def.manaBonus;
    ac += def.acBonus;
    for (const [k, v] of Object.entries(def.stats)) {
      stats[k as CharacterStat] = (stats[k as CharacterStat] ?? 0) + v;
    }
  }
  return { hp, mana, ac, stats };
}
```

Note: when computing `effectiveStat(baseStats.STA)` in HP formula, the equipment-derived STA bonus is added BEFORE diminishing returns are applied:

```typescript
function totalStat(character: CharacterState, stat: CharacterStat): number {
  const eqStats = sumEquipmentBonuses(character).stats;
  return character.baseStats[stat] + (eqStats[stat] ?? 0);
}

// Formulas should use totalStat(character, X) instead of character.baseStats[X] directly
// when equipment can affect that stat.
```

For clarity, the simplified formulas in CHAR-03/04 use `baseStats[stat]`. The actual implementation uses `totalStat` and then `effectiveStat` on the sum.

---

## Rule CHAR-08: HP / MP Regeneration (Q9 answer B)

Continuous fast regen regardless of stance. Called from `tick()` every 1 second.

```typescript
function computeHPRegen(character: CharacterState): number {
  const maxHP = computeMaxHP(character);
  return Math.max(1, Math.floor(maxHP * 0.02));    // 2% per second = full heal in ~50s
}

function computeMPRegen(character: CharacterState): number {
  const def = dataManager.getClass(character.classId);
  if (!def.manaUser) return 0;
  const maxMP = computeMaxMP(character);
  return Math.max(1, Math.floor(maxMP * 0.025));   // 2.5% per second = full mana in ~40s
}
```

---

## Rule CHAR-09: Death Penalty (Q2 answer A)

```typescript
function applyDeathPenalty(character: CharacterState): number {
  const debt = Math.floor(DEATH_DEBT_PERCENT * xpToNext(character.level));
  character.experienceDebt += debt;
  return debt;
}
```

Future XP gains pay down debt before progressing to next level. Player cannot lose a level. See business-logic-model.md `addExperience` for details.

---

## Rule CHAR-10: Encumbrance (Q7 answer A)

```typescript
function maxCarryWeight(character: CharacterState): number {
  return effectiveStat(character.baseStats.str);
}

function currentWeight(character: CharacterState): number {
  let total = 0;
  for (const item of Object.values(inventory.equipment)) {
    if (!item) continue;
    total += dataManager.getItem(item.definitionId).weight;
  }
  for (const item of inventory.bags) {
    if (!item) continue;
    total += dataManager.getItem(item.definitionId).weight;
  }
  return total / 10;   // weight field is in tenths of a stone
}

function isEncumbered(character: CharacterState): boolean {
  return currentWeight(character) > maxCarryWeight(character);
}
```

**Encumbrance effects**:
- If `isEncumbered(character)`, `CombatEngine` (Unit 4) blocks melee attacks and spell casts; UI displays a "You are encumbered" warning
- Equip/unequip is still allowed (player needs a way to fix the situation)

---

## Rule CHAR-11: Skill Caps (Q8 answer A)

Each class has a skill-tier table mapping skill IDs to a per-level multiplier:

```typescript
const SKILL_CAP_TIERS: Record<CharacterClassId, Record<string, number>> = {
  warrior: {
    '1h_blunt': 5,
    '1h_slashing': 5,
    '1h_piercing': 5,
    '2h_blunt': 5,
    '2h_slashing': 5,
    'shield_block': 5,
    'taunt': 5,
    'bow': 4,
    'thrown': 4,
  },
  magician: {
    '1h_blunt': 2,
    'meditation': 5,
    'conjuration': 5,
    'evocation': 5,
    'abjuration': 4,
  },
  druid: {
    '1h_blunt': 4,
    '2h_blunt': 4,
    'meditation': 5,
    'alteration': 5,
    'evocation': 4,
    'abjuration': 4,
  },
};

function skillCap(classId: CharacterClassId, skillId: string, level: number): number {
  const tier = SKILL_CAP_TIERS[classId]?.[skillId];
  if (tier === undefined) return 0;     // class cannot train this skill
  return Math.floor(level * tier);
}
```

A class that has no entry for a skill cannot train it (skill stays at 0; combat actions using that skill fail with a "you lack the skill" message).

---

## Rule CHAR-12: Equipment Validation Summary

A complete check used by `equip()`:

```typescript
type EquipFailureReason =
  | 'item_not_found'
  | 'class_restricted'
  | 'level_too_low'
  | 'slot_mismatch'
  | 'armor_type_restricted'
  | 'weapon_type_restricted';

function canEquip(item: ItemDefinition, slot: EquipmentSlot, character: CharacterState): EquipFailureReason | null {
  if (item.classRestrictions.length > 0 && !item.classRestrictions.includes(character.classId)) {
    return 'class_restricted';
  }
  if (character.level < item.levelRequirement) return 'level_too_low';
  if (item.slot !== slot && item.slot !== 'inventory') return 'slot_mismatch';

  const classDef = dataManager.getClass(character.classId);
  if (item.itemType === 'armor' && item.armorType
      && !classDef.armorRestrictions.includes(item.armorType)) {
    return 'armor_type_restricted';
  }
  if (item.itemType === 'weapon' && item.weaponType
      && !classDef.weaponRestrictions.includes(item.weaponType)) {
    return 'weapon_type_restricted';
  }
  return null;
}
```

---

## Rule CHAR-13: Stat Allocation Constraints

- Cannot reduce a base stat (no de-allocation in v1.0; respec via consumable is post-v1.0)
- Cannot allocate more points than `unallocatedStatPoints` available
- Allocated point cannot push a base stat above `STAT_HARDCAP` (999)

---

## Rule CHAR-14: Level Cap and XP Carryover

- `MAX_LEVEL = 60`
- At max level, `addExperience()` consumes XP normally for debt payment but does not increase `experience` past `xpToNext(60)` — capped at 0 once level 60 reached
- All XP gained at max level is discarded (post-v1.0: alternate-advancement points consume this XP — handled by Prestige in Unit 7)

---

## Rule CHAR-15: Class Restrictions Recap (informational)

From `classes.json`:

| Class | Armor | Weapons | Notes |
|---|---|---|---|
| Warrior | cloth/leather/chain/plate | all weapons + shield | No spells; full melee |
| Magician | cloth only | 1h_blunt only | Pure caster; pet user |
| Druid | cloth/leather | 1h_blunt, 2h_blunt | Hybrid caster; staves |

Rule CHAR-12 enforces these at equip time.

---

## Verification (PBT and Unit Tests)

| Rule | PBT Property |
|---|---|
| CHAR-01 | `xpToNext(n+1) > xpToNext(n)` for all n ∈ [1, 59] |
| CHAR-02 | `effectiveStat(s)` is monotonically non-decreasing |
| CHAR-02 | For s ≤ 200: `effectiveStat(s) === s` |
| CHAR-03/04 | `computeMaxHP/MP` is non-negative for any valid CharacterState |
| CHAR-08 | regen rates are positive integers for any positive maxHP/MP |
| CHAR-09 | `applyDeathPenalty` returns non-negative debt |
| CHAR-09 | After `applyDeathPenalty`, `xp + nextLevelXp` invariant holds; player level never decreases |
| CHAR-11 | `skillCap(c, s, n) >= 0`; monotonically non-decreasing in n |
| CHAR-13 | After valid allocations, `unallocatedStatPoints >= 0` |
| CHAR-14 | At level 60, `experience === 0` after any addExperience call |
