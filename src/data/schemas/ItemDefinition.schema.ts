import { z } from 'zod';
import { EquipmentSlot } from '@/data/types';

const StatPartial = z
  .object({
    str: z.number().int().optional(),
    sta: z.number().int().optional(),
    int: z.number().int().optional(),
    wis: z.number().int().optional(),
    agi: z.number().int().optional(),
    dex: z.number().int().optional(),
    cha: z.number().int().optional(),
  })
  .strict();

const SlotEnum = z.enum(
  [...Object.values(EquipmentSlot), 'inventory'] as unknown as [string, ...string[]],
);

export const ItemDefinitionSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    lore: z.string(),
    slot: SlotEnum,
    itemType: z.enum(['weapon', 'armor', 'accessory', 'consumable', 'quest']),
    weaponType: z
      .enum([
        '1h_blunt',
        '1h_slashing',
        '1h_piercing',
        '2h_blunt',
        '2h_slashing',
        'bow',
        'thrown',
        'shield',
      ])
      .optional(),
    armorType: z.enum(['cloth', 'leather', 'chain', 'plate']).optional(),
    stats: StatPartial,
    hpBonus: z.number().int(),
    manaBonus: z.number().int(),
    acBonus: z.number().int(),
    damage: z
      .object({
        min: z.number().int().min(1),
        max: z.number().int().min(1),
        delayMs: z.number().int().min(100),
      })
      .optional(),
    classRestrictions: z.array(z.enum(['warrior', 'magician', 'druid'])),
    levelRequirement: z.number().int().min(1),
    weight: z.number().min(0),
    rarity: z.enum(['common', 'uncommon', 'rare', 'epic', 'legendary']),
    sellPrice: z.number().int().min(0),
    noDrop: z.boolean(),
    spriteKey: z.string().min(1),
    bagSlots: z.number().int().min(1).max(20).optional(),
  })
  .refine((i) => i.itemType !== 'weapon' || (i.weaponType !== undefined && i.damage !== undefined), {
    message: 'Weapons must specify weaponType and damage',
  })
  .refine((i) => i.itemType !== 'armor' || (i.armorType !== undefined && i.slot !== 'inventory'), {
    message: 'Armor must specify armorType and a wearable slot',
  });
