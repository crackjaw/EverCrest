import { describe, expect, it } from 'vitest';
import { aggregateBonuses } from '@/systems/character/EquipmentBonusAggregator';
import {
  CONTAINER_COUNT,
  EquipmentSlot,
  type InventoryState,
  type ItemDefinition,
  type ItemInstance,
} from '@/data/types';
import type { DataManager } from '@/data/DataManager';

function stubDataManager(items: Record<string, ItemDefinition>): DataManager {
  return {
    getItem: (id: string) => items[id],
  } as unknown as DataManager;
}

function inv(equipment: Record<string, ItemInstance>): InventoryState {
  return {
    equipment: equipment as InventoryState['equipment'],
    containers: Array(CONTAINER_COUNT).fill(null),
    bagContents: Array.from({ length: CONTAINER_COUNT }, () => []),
    copper: 0,
  };
}

const baseItem: ItemDefinition = {
  id: 'i1',
  name: 'item',
  lore: '',
  slot: EquipmentSlot.HEAD,
  itemType: 'armor',
  armorType: 'leather',
  stats: { str: 2, sta: 3 },
  hpBonus: 10,
  manaBonus: 0,
  acBonus: 5,
  classRestrictions: [],
  levelRequirement: 1,
  weight: 10,
  rarity: 'common',
  sellPrice: 1,
  noDrop: false,
  spriteKey: 's',
};

describe('aggregateBonuses', () => {
  it('sums equipment hp/mana/ac/stats', () => {
    const items = { i1: baseItem };
    const inventory = inv({
      [EquipmentSlot.HEAD]: { instanceId: 'a', definitionId: 'i1', acquiredAt: '' },
    });
    const result = aggregateBonuses(inventory, [], stubDataManager(items));
    expect(result.hp).toBe(10);
    expect(result.ac).toBe(5);
    expect(result.stats.str).toBe(2);
    expect(result.stats.sta).toBe(3);
  });

  it('adds buff effects on top of equipment', () => {
    const result = aggregateBonuses(inv({}), [
      {
        instanceId: 'b',
        spellId: 's',
        appliedAt: 0,
        expiresAt: 1000,
        effects: [{ stat: 'int' as never, value: 12 }, { hpBonus: 20, value: 0 }],
      },
    ], stubDataManager({}));
    expect(result.stats.int).toBe(12);
    expect(result.hp).toBe(20);
  });

  it('multiplies hasteFactor across stacked buffs', () => {
    const result = aggregateBonuses(inv({}), [
      { instanceId: 'b1', spellId: 's', appliedAt: 0, expiresAt: 1, effects: [{ value: 0, hasteFactor: 1.2 }] },
      { instanceId: 'b2', spellId: 's', appliedAt: 0, expiresAt: 1, effects: [{ value: 0, hasteFactor: 1.5 }] },
    ], stubDataManager({}));
    expect(result.hasteFactor).toBeCloseTo(1.8, 5);
  });
});
