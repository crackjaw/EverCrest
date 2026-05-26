import { z } from 'zod';

const ABILITY_IDS = [
  'auto_attack',
  'auto_pull',
  'auto_rest',
  'auto_loot',
  'auto_sell',
  'camp_script',
] as const;

export const AutomationAbilitySchema = z.object({
  id: z.enum(ABILITY_IDS),
  name: z.string().min(1),
  description: z.string(),
  apCost: z.number().int().min(0),
  levelRequirement: z.number().int().min(1).max(60),
  prerequisites: z.array(z.enum(ABILITY_IDS)),
});

export const AutomationAbilitiesSchema = z.array(AutomationAbilitySchema);
