import { z } from 'zod';

export const PrestigeBonusCategorySchema = z.enum([
  'stat_bonus',
  'xp_multiplier',
  'ap_multiplier',
  'starter_kit',
]);

export const PrestigeStateSchema = z.object({
  ascensionCount: z.number().int().min(0),
  planarShards: z.number().int().min(0),
  lifetimeShardsEarned: z.number().int().min(0),
  bonusTiers: z.object({
    stat_bonus: z.number().int().min(0).max(10),
    xp_multiplier: z.number().int().min(0).max(10),
    ap_multiplier: z.number().int().min(0).max(10),
    starter_kit: z.number().int().min(0).max(10),
  }),
  purchasedNodeIds: z.array(z.string().regex(/^[a-z_]+_[0-9]+$/)),
  highestLevelReached: z.number().int().min(1),
});
