import type { DataManager } from '@/data/DataManager';
import type { InventoryState, ItemDefinition, ItemInstance } from '@/data/types';
import type { ItemLocation } from './ItemLocation';

/** Maximum stack size for any stackable item type (consumables, quest/trash). */
export const DEFAULT_MAX_STACK = 99;

/** True if multiple of this item can occupy a single slot. */
export function isStackable(def: ItemDefinition): boolean {
  return def.itemType === 'consumable' || def.itemType === 'quest';
}

export function maxStackSize(def: ItemDefinition): number {
  return isStackable(def) ? DEFAULT_MAX_STACK : 1;
}

export function stackCount(item: ItemInstance): number {
  return item.quantity ?? 1;
}

export const InventoryHelpers = {
  locationEquals(a: ItemLocation, b: ItemLocation): boolean {
    if (a.kind !== b.kind) return false;
    if (a.kind === 'equipment' && b.kind === 'equipment') return a.slot === b.slot;
    if (a.kind === 'container' && b.kind === 'container') return a.index === b.index;
    if (a.kind === 'bag-sub' && b.kind === 'bag-sub') {
      return a.containerIndex === b.containerIndex && a.slotIndex === b.slotIndex;
    }
    return false;
  },

  itemAt(state: InventoryState, loc: ItemLocation): ItemInstance | null {
    switch (loc.kind) {
      case 'equipment':
        return state.equipment[loc.slot] ?? null;
      case 'container':
        return state.containers[loc.index] ?? null;
      case 'bag-sub': {
        const bag = state.bagContents[loc.containerIndex];
        if (!bag) return null;
        return bag[loc.slotIndex] ?? null;
      }
    }
  },

  setAt(state: InventoryState, loc: ItemLocation, item: ItemInstance | null): void {
    switch (loc.kind) {
      case 'equipment':
        if (item === null) {
          delete state.equipment[loc.slot];
        } else {
          state.equipment[loc.slot] = item;
        }
        return;
      case 'container':
        state.containers[loc.index] = item;
        return;
      case 'bag-sub': {
        const bag = state.bagContents[loc.containerIndex];
        if (!bag) return;
        bag[loc.slotIndex] = item;
        return;
      }
    }
  },

  isEmpty(state: InventoryState, loc: ItemLocation): boolean {
    return InventoryHelpers.itemAt(state, loc) === null;
  },

  /**
   * Finds the first empty inventory slot, scanning containers first then bag sub-slots
   * in order. Returns null if every slot is full.
   */
  findFirstEmpty(state: InventoryState): ItemLocation | null {
    for (let i = 0; i < state.containers.length; i++) {
      if (state.containers[i] === null) {
        return { kind: 'container', index: i };
      }
    }
    for (let i = 0; i < state.bagContents.length; i++) {
      const bag = state.bagContents[i];
      if (!bag) continue;
      for (let j = 0; j < bag.length; j++) {
        if (bag[j] === null) {
          return { kind: 'bag-sub', containerIndex: i, slotIndex: j };
        }
      }
    }
    return null;
  },

  totalCapacity(state: InventoryState, dataManager: DataManager): number {
    let total = 0;
    for (let i = 0; i < state.containers.length; i++) {
      const top = state.containers[i];
      if (!top) {
        total += 1;
        continue;
      }
      const def = dataManager.getItem(top.definitionId);
      if (def?.bagSlots !== undefined) {
        total += def.bagSlots;
      } else {
        total += 1;
      }
    }
    return total;
  },

  totalOccupied(state: InventoryState): number {
    let occupied = 0;
    for (const top of state.containers) {
      if (top !== null) occupied += 1;
    }
    for (const bag of state.bagContents) {
      if (!bag) continue;
      for (const slot of bag) {
        if (slot !== null) occupied += 1;
      }
    }
    return occupied;
  },

  /**
   * Finds an existing stack of the same definitionId with room to grow.
   * Returns the ItemInstance reference so callers can mutate its quantity,
   * or null if no compatible stack exists.
   */
  findStackableSlot(
    state: InventoryState,
    definitionId: string,
    maxStack: number,
  ): ItemInstance | null {
    if (maxStack <= 1) return null;
    for (const top of state.containers) {
      if (top?.definitionId === definitionId && stackCount(top) < maxStack) return top;
    }
    for (const bag of state.bagContents) {
      if (!bag) continue;
      for (const slot of bag) {
        if (slot?.definitionId === definitionId && stackCount(slot) < maxStack) return slot;
      }
    }
    return null;
  },
};
