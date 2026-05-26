import type { EquipmentSlot } from '@/data/types';

export type ItemLocation =
  | { kind: 'equipment'; slot: EquipmentSlot }
  | { kind: 'container'; index: number }
  | { kind: 'bag-sub'; containerIndex: number; slotIndex: number };

export function equipmentLocation(slot: EquipmentSlot): ItemLocation {
  return { kind: 'equipment', slot };
}

export function containerLocation(index: number): ItemLocation {
  return { kind: 'container', index };
}

export function bagSubLocation(containerIndex: number, slotIndex: number): ItemLocation {
  return { kind: 'bag-sub', containerIndex, slotIndex };
}
