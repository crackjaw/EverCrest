import type { DataManager } from '@/data/DataManager';
import type {
  BuffInstance,
  CharacterStat,
  InventoryState,
} from '@/data/types';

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
  const result: AggregatedBonuses = {
    hp: 0,
    mana: 0,
    ac: 0,
    stats: {},
    hasteFactor: 1.0,
  };

  // Equipment bonuses
  for (const item of Object.values(inventory.equipment)) {
    if (!item) continue;
    const def = dataManager.getItem(item.definitionId);
    if (!def) continue;
    result.hp += def.hpBonus;
    result.mana += def.manaBonus;
    result.ac += def.acBonus;
    for (const [k, v] of Object.entries(def.stats)) {
      const key = k as CharacterStat;
      result.stats[key] = (result.stats[key] ?? 0) + (v ?? 0);
    }
  }

  // Buff bonuses
  for (const buff of buffs) {
    for (const effect of buff.effects) {
      if (effect.hpBonus) result.hp += effect.hpBonus;
      if (effect.manaBonus) result.mana += effect.manaBonus;
      if (effect.acBonus) result.ac += effect.acBonus;
      if (effect.stat !== undefined) {
        result.stats[effect.stat] = (result.stats[effect.stat] ?? 0) + effect.value;
      }
      if (effect.hasteFactor !== undefined) {
        result.hasteFactor *= effect.hasteFactor;
      }
    }
  }

  return result;
}
