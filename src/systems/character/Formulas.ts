import type {
  CharacterState,
  CharacterStat,
  ClassDefinition,
  InventoryState,
} from '@/data/types';
import type { DataManager } from '@/data/DataManager';
import { aggregateBonuses, type AggregatedBonuses } from './EquipmentBonusAggregator';
import type { BuffInstance } from '@/data/types';

// === Constants (mirror business-rules.md) ===
export const MAX_LEVEL = 60;
export const STAT_POINTS_PER_LEVEL = 3;
export const STAT_SOFTCAP = 200;
export const STAT_HARDCAP = 999;
export const BASE_HP = 50;
export const DEATH_DEBT_PERCENT = 0.10;

// === Rule CHAR-01: XP curve ===
export function xpToNext(level: number): number {
  if (level >= MAX_LEVEL) return 0;
  return Math.floor(200 * Math.pow(level, 2.5));
}

// === Rule CHAR-02: Diminishing stat returns ===
export function effectiveStat(value: number): number {
  if (value <= STAT_SOFTCAP) return value;
  return STAT_SOFTCAP + (value - STAT_SOFTCAP) / 2;
}

function totalStat(
  baseStats: Record<CharacterStat, number>,
  stat: CharacterStat,
  bonuses: AggregatedBonuses,
): number {
  return baseStats[stat] + (bonuses.stats[stat] ?? 0);
}

// === Rule CHAR-03: Max HP ===
export function computeMaxHP(
  character: CharacterState,
  inventory: InventoryState,
  buffs: readonly BuffInstance[],
  classDef: ClassDefinition,
  dataManager: DataManager,
): number {
  const bonuses = aggregateBonuses(inventory, buffs, dataManager);
  const eqStaTotal = totalStat(character.baseStats, 'sta' as CharacterStat, bonuses);
  return Math.floor(
    BASE_HP +
      character.level * classDef.hitPointsPerLevel +
      effectiveStat(eqStaTotal) * 4 +
      bonuses.hp,
  );
}

// === Rule CHAR-04: Max MP ===
export function computeMaxMP(
  character: CharacterState,
  inventory: InventoryState,
  buffs: readonly BuffInstance[],
  classDef: ClassDefinition,
  dataManager: DataManager,
): number {
  if (!classDef.manaUser) return 0;
  const bonuses = aggregateBonuses(inventory, buffs, dataManager);
  const primaryTotal = totalStat(character.baseStats, classDef.primaryStat, bonuses);
  return Math.floor(
    character.level * classDef.manaPerLevel + effectiveStat(primaryTotal) * 5 + bonuses.mana,
  );
}

// === Rule CHAR-05: AC ===
export function computeAC(
  character: CharacterState,
  inventory: InventoryState,
  buffs: readonly BuffInstance[],
  dataManager: DataManager,
): number {
  const bonuses = aggregateBonuses(inventory, buffs, dataManager);
  const agiTotal = totalStat(character.baseStats, 'agi' as CharacterStat, bonuses);
  return Math.floor(effectiveStat(agiTotal) / 4 + bonuses.ac);
}

// === Rule CHAR-06: Attack rating ===
export function computeATK(
  character: CharacterState,
  inventory: InventoryState,
  buffs: readonly BuffInstance[],
  dataManager: DataManager,
): number {
  const bonuses = aggregateBonuses(inventory, buffs, dataManager);
  const strTotal = totalStat(character.baseStats, 'str' as CharacterStat, bonuses);
  const dexTotal = totalStat(character.baseStats, 'dex' as CharacterStat, bonuses);
  const primary = inventory.equipment.primary;
  let weaponMaxDmg = 0;
  if (primary) {
    const def = dataManager.getItem(primary.definitionId);
    weaponMaxDmg = def?.damage?.max ?? 0;
  }
  return Math.floor(
    effectiveStat(strTotal) + effectiveStat(dexTotal) / 2 + weaponMaxDmg + character.level,
  );
}

// === Rule CHAR-08: Regen rates (Q9 = B, always-fast continuous) ===
export function computeHPRegen(maxHP: number): number {
  return Math.max(1, Math.floor(maxHP * 0.02));
}

export function computeMPRegen(maxMP: number, classDef: ClassDefinition): number {
  if (!classDef.manaUser || maxMP === 0) return 0;
  return Math.max(1, Math.floor(maxMP * 0.025));
}

// === Rule CHAR-09: Death debt ===
export function computeDeathDebt(level: number): number {
  return Math.floor(DEATH_DEBT_PERCENT * xpToNext(level));
}

// === Rule CHAR-10: Encumbrance ===
export function maxCarryWeight(character: CharacterState): number {
  return Math.floor(effectiveStat(character.baseStats.str));
}

export function currentWeight(inventory: InventoryState, dataManager: DataManager): number {
  let total = 0;
  for (const item of Object.values(inventory.equipment)) {
    if (!item) continue;
    total += dataManager.getItem(item.definitionId)?.weight ?? 0;
  }
  for (const item of inventory.containers) {
    if (!item) continue;
    total += dataManager.getItem(item.definitionId)?.weight ?? 0;
  }
  for (const bag of inventory.bagContents) {
    if (!bag) continue;
    for (const item of bag) {
      if (!item) continue;
      total += dataManager.getItem(item.definitionId)?.weight ?? 0;
    }
  }
  return total / 10;
}

export function isEncumbered(
  character: CharacterState,
  inventory: InventoryState,
  dataManager: DataManager,
): boolean {
  return currentWeight(inventory, dataManager) > maxCarryWeight(character);
}
