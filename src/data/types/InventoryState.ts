import type { EquipmentSlot } from './Enums';

export interface ItemInstance {
  instanceId: string;
  definitionId: string;
  acquiredAt: string;
  /**
   * Stack count. Absent or 1 means a single item in the slot. Only stackable
   * itemTypes (consumable, quest) ever set quantity > 1; equipment never stacks.
   */
  quantity?: number;
}

/**
 * EQ-style container model:
 * - `equipment`: 21 worn slots (matching EquipmentSlot enum)
 * - `containers`: 8 top-level inventory slots; each may hold a regular item OR a bag
 * - `bagContents`: parallel to `containers`; for each index that holds a bag, an array of sub-slots
 *
 * A bag's sub-slot count is determined by the bag item's `bagSlots` field
 * (looked up via DataManager). Bags-within-bags are not supported.
 */
export interface InventoryState {
  equipment: Partial<Record<EquipmentSlot, ItemInstance>>;
  containers: (ItemInstance | null)[];      // length 8
  bagContents: (ItemInstance | null)[][];   // length 8; entry [i] is the sub-slot array for containers[i] if it's a bag
  copper: number;
}

export const CONTAINER_COUNT = 8;
