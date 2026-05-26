import type {
  ArmorType,
  CharacterClassId,
  CharacterStat,
  EquipmentSlot,
  ItemType,
  Rarity,
  WeaponType,
} from './Enums';

export type ItemSlot = EquipmentSlot | 'inventory';

export interface ItemDefinition {
  id: string;
  name: string;
  lore: string;
  slot: ItemSlot;
  itemType: ItemType;
  weaponType?: WeaponType;
  armorType?: ArmorType;
  stats: Partial<Record<CharacterStat, number>>;
  hpBonus: number;
  manaBonus: number;
  acBonus: number;
  damage?: { min: number; max: number; delayMs: number };
  classRestrictions: CharacterClassId[];
  levelRequirement: number;
  weight: number;
  rarity: Rarity;
  sellPrice: number;
  noDrop: boolean;
  spriteKey: string;
  /**
   * If defined, this item is a bag with N sub-slots. Bags occupy a single
   * top-level container slot and expose `bagSlots` additional sub-slots.
   * Bags-within-bags are not supported in v1.0.
   */
  bagSlots?: number;
}
