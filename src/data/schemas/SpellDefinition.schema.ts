import { z } from 'zod';

const BuffEffectSchema = z.object({
  stat: z.enum(['str', 'sta', 'int', 'wis', 'agi', 'dex', 'cha']).optional(),
  value: z.number(),
  hpBonus: z.number().int().optional(),
  manaBonus: z.number().int().optional(),
  acBonus: z.number().int().optional(),
  hasteFactor: z.number().optional(),
});

export const SpellDefinitionSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    description: z.string(),
    levelRequired: z.number().int().min(1).max(60),
    classRestrictions: z.array(z.enum(['warrior', 'magician', 'druid'])).min(1),
    manaCost: z.number().int().min(0),
    castTimeMs: z.number().int().min(0),
    cooldownMs: z.number().int().min(0),
    effectType: z.enum(['damage', 'heal', 'buff', 'debuff', 'summon']),
    targetType: z.enum(['self', 'enemy', 'ally', 'area']),
    damageRange: z
      .object({ min: z.number().int().min(0), max: z.number().int().min(0) })
      .optional(),
    damageType: z
      .enum(['physical', 'fire', 'cold', 'magic', 'poison', 'disease'])
      .optional(),
    healRange: z
      .object({ min: z.number().int().min(0), max: z.number().int().min(0) })
      .optional(),
    buffDuration: z.number().int().min(0).optional(),
    buffEffects: z.array(BuffEffectSchema).optional(),
    recurringTick: z
      .object({
        intervalMs: z.number().int().min(100),
        ticks: z.number().int().min(1),
      })
      .optional(),
    petType: z.string().optional(),
    spriteKey: z.string().min(1),
  })
  .refine(
    (s) =>
      s.effectType !== 'damage' || (s.damageRange !== undefined && s.damageType !== undefined),
    { message: 'Damage spells must specify damageRange and damageType' },
  )
  .refine((s) => s.effectType !== 'heal' || s.healRange !== undefined, {
    message: 'Heal spells must specify healRange',
  })
  .refine((s) => s.effectType !== 'summon' || s.petType !== undefined, {
    message: 'Summon spells must specify petType',
  });
