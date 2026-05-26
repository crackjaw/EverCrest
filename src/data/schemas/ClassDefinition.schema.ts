import { z } from 'zod';

const STAT_KEYS = ['str', 'sta', 'int', 'wis', 'agi', 'dex', 'cha'] as const;

export const ClassDefinitionSchema = z
  .object({
    id: z.enum(['warrior', 'magician', 'druid']),
    name: z.string().min(1),
    description: z.string(),
    baseStats: z.object({
      str: z.number().int().min(1).max(100),
      sta: z.number().int().min(1).max(100),
      int: z.number().int().min(1).max(100),
      wis: z.number().int().min(1).max(100),
      agi: z.number().int().min(1).max(100),
      dex: z.number().int().min(1).max(100),
      cha: z.number().int().min(1).max(100),
    }),
    hitPointsPerLevel: z.number().int().min(1),
    manaPerLevel: z.number().int().min(0),
    primaryStat: z.enum(STAT_KEYS),
    manaUser: z.boolean(),
    pureCaster: z.boolean(),
    meleeCapable: z.boolean(),
    armorRestrictions: z.array(z.enum(['cloth', 'leather', 'chain', 'plate'])),
    weaponRestrictions: z.array(
      z.enum([
        '1h_blunt',
        '1h_slashing',
        '1h_piercing',
        '2h_blunt',
        '2h_slashing',
        'bow',
        'thrown',
        'shield',
      ]),
    ),
    meditation: z.boolean(),
    startingSpells: z.array(z.string()),
    startingSkills: z.array(z.string()),
  })
  .refine((c) => !c.pureCaster || (!c.meleeCapable && c.manaUser), {
    message: 'pureCaster requires meleeCapable=false and manaUser=true',
  })
  .refine((c) => c.manaUser || c.manaPerLevel === 0, {
    message: 'Non-mana users must have manaPerLevel=0',
  });
