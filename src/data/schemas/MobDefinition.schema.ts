import { z } from 'zod';

const ProcAbilitySchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  chance: z.number().min(0).max(1),
  spellId: z.string().optional(),
  damageBonus: z
    .object({
      min: z.number().int(),
      max: z.number().int(),
    })
    .optional(),
});

export const MobDefinitionSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    level: z.number().int().min(1).max(60),
    hp: z.number().int().min(1),
    damageRange: z.object({
      min: z.number().int().min(1),
      max: z.number().int().min(1),
    }),
    armorClass: z.number().int().min(0),
    xpReward: z.number().int().min(1),
    lootTableId: z.string().min(1),
    respawnSeconds: z.number().int().min(1),
    faction: z.string().min(1),
    aggro: z.boolean(),
    runsAtPercent: z.number().min(0).max(100),
    assists: z.array(z.string()),
    procAbilities: z.array(ProcAbilitySchema),
    con: z.enum(['green', 'light_blue', 'blue', 'white', 'yellow', 'red']).nullable(),
  })
  .refine((m) => m.damageRange.max >= m.damageRange.min, {
    message: 'damageRange.max must be >= damageRange.min',
  });
