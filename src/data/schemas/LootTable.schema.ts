import { z } from 'zod';

export const LootTableSchema = z.object({
  id: z.string().min(1),
  guaranteedDrops: z.array(
    z.object({
      itemId: z.string().min(1),
      quantity: z.number().int().min(1),
    }),
  ),
  randomDrops: z.array(
    z.object({
      itemId: z.string().min(1),
      chance: z.number().min(0).max(1),
      maxQuantity: z.number().int().min(1),
    }),
  ),
  rareDrops: z.array(
    z.object({
      itemId: z.string().min(1),
      chance: z.number().min(0).max(1),
    }),
  ),
  goldRange: z
    .object({
      min: z.number().int().min(0),
      max: z.number().int().min(0),
    })
    .optional(),
});
