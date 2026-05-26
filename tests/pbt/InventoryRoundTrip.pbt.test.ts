import { describe, it } from 'vitest';
import fc from 'fast-check';
import { InventoryHelpers } from '@/systems/inventory/InventoryHelpers';
import {
  CONTAINER_COUNT,
  EquipmentSlot,
  type InventoryState,
  type ItemInstance,
} from '@/data/types';

function emptyInventory(): InventoryState {
  return {
    equipment: {},
    containers: Array(CONTAINER_COUNT).fill(null),
    bagContents: Array.from({ length: CONTAINER_COUNT }, () => []),
    copper: 0,
  };
}

const itemArb: fc.Arbitrary<ItemInstance> = fc.record({
  instanceId: fc.uuid(),
  definitionId: fc.constantFrom('rusty_short_sword', 'leather_jerkin', 'tattered_robe'),
  acquiredAt: fc.constant('2026-05-23T00:00:00Z'),
});

const locationArb: fc.Arbitrary<{ kind: 'container'; index: number }> = fc
  .integer({ min: 0, max: CONTAINER_COUNT - 1 })
  .map((index) => ({ kind: 'container' as const, index }));

describe('Inventory — round-trip properties', () => {
  it('PBT-02: setAt then itemAt returns the same item for container slots', () => {
    fc.assert(
      fc.property(itemArb, locationArb, (item, loc) => {
        const inv = emptyInventory();
        InventoryHelpers.setAt(inv, loc, item);
        const fetched = InventoryHelpers.itemAt(inv, loc);
        return fetched?.instanceId === item.instanceId;
      }),
      { numRuns: 100 },
    );
  });

  it('PBT-02: setAt(null) then itemAt returns null', () => {
    fc.assert(
      fc.property(itemArb, locationArb, (item, loc) => {
        const inv = emptyInventory();
        InventoryHelpers.setAt(inv, loc, item);
        InventoryHelpers.setAt(inv, loc, null);
        return InventoryHelpers.itemAt(inv, loc) === null;
      }),
      { numRuns: 100 },
    );
  });

  it('PBT-02: equipment slot round-trip preserves item', () => {
    fc.assert(
      fc.property(itemArb, fc.constantFrom(...Object.values(EquipmentSlot)), (item, slot) => {
        const inv = emptyInventory();
        const loc = { kind: 'equipment' as const, slot };
        InventoryHelpers.setAt(inv, loc, item);
        return InventoryHelpers.itemAt(inv, loc)?.instanceId === item.instanceId;
      }),
      { numRuns: 100 },
    );
  });
});
