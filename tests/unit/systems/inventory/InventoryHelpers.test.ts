import { describe, expect, it } from 'vitest';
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

function makeItem(id: string): ItemInstance {
  return { instanceId: id, definitionId: 'def_' + id, acquiredAt: '2026-05-23T00:00:00Z' };
}

describe('InventoryHelpers', () => {
  it('locationEquals returns true for matching locations', () => {
    expect(
      InventoryHelpers.locationEquals(
        { kind: 'container', index: 2 },
        { kind: 'container', index: 2 },
      ),
    ).toBe(true);
    expect(
      InventoryHelpers.locationEquals(
        { kind: 'equipment', slot: EquipmentSlot.PRIMARY },
        { kind: 'container', index: 0 },
      ),
    ).toBe(false);
  });

  it('itemAt and setAt round-trip for container slot', () => {
    const inv = emptyInventory();
    const loc = { kind: 'container' as const, index: 3 };
    expect(InventoryHelpers.itemAt(inv, loc)).toBeNull();
    InventoryHelpers.setAt(inv, loc, makeItem('a'));
    expect(InventoryHelpers.itemAt(inv, loc)?.instanceId).toBe('a');
    InventoryHelpers.setAt(inv, loc, null);
    expect(InventoryHelpers.itemAt(inv, loc)).toBeNull();
  });

  it('itemAt and setAt round-trip for equipment slot', () => {
    const inv = emptyInventory();
    const loc = { kind: 'equipment' as const, slot: EquipmentSlot.HEAD };
    expect(InventoryHelpers.isEmpty(inv, loc)).toBe(true);
    InventoryHelpers.setAt(inv, loc, makeItem('h'));
    expect(InventoryHelpers.isEmpty(inv, loc)).toBe(false);
    expect(inv.equipment[EquipmentSlot.HEAD]?.instanceId).toBe('h');
    InventoryHelpers.setAt(inv, loc, null);
    expect(inv.equipment[EquipmentSlot.HEAD]).toBeUndefined();
  });

  it('findFirstEmpty returns the first container slot first', () => {
    const inv = emptyInventory();
    inv.containers[0] = makeItem('a');
    inv.containers[1] = makeItem('b');
    const first = InventoryHelpers.findFirstEmpty(inv);
    expect(first).toEqual({ kind: 'container', index: 2 });
  });

  it('findFirstEmpty returns null when full', () => {
    const inv = emptyInventory();
    for (let i = 0; i < CONTAINER_COUNT; i++) {
      inv.containers[i] = makeItem(`x${i}`);
    }
    expect(InventoryHelpers.findFirstEmpty(inv)).toBeNull();
  });

  it('totalOccupied counts items in containers and bag sub-slots', () => {
    const inv = emptyInventory();
    inv.containers[0] = makeItem('a');
    inv.bagContents[1] = [makeItem('b1'), null, makeItem('b3')];
    expect(InventoryHelpers.totalOccupied(inv)).toBe(3);
  });
});
