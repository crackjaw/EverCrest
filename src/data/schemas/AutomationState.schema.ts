import { z } from 'zod';

export const AutomationAbilityIdSchema = z.enum([
  'auto_attack',
  'auto_pull',
  'auto_rest',
  'auto_loot',
  'auto_sell',
  'camp_script',
]);

export const SerializedAutomationStateSchema = z.object({
  apBalance: z.number().min(0),
  unlockedAbilities: z.array(AutomationAbilityIdSchema),
  campScriptActive: z.boolean(),
  totalKills: z.number().int().min(0),
});
