import { z } from 'zod';

const ZoneUnlockConditionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('level'), requiredLevel: z.number().int().min(1).max(60) }),
  z.object({ type: z.literal('item'), requiredItemId: z.string().min(1) }),
  z.object({ type: z.literal('quest'), requiredQuestId: z.string().min(1) }),
]);

const ZoneConnectionSchema = z.object({
  fromZoneId: z.string().min(1),
  toZoneId: z.string().min(1),
  unlockCondition: ZoneUnlockConditionSchema.optional(),
  description: z.string().optional(),
});

const ZoneMobPoolEntrySchema = z.object({
  mobId: z.string().min(1),
  weight: z.number().int().min(1),
  maxConcurrent: z.number().int().min(1),
});

export const ZoneDefinitionSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    description: z.string(),
    levelRange: z.object({
      min: z.number().int().min(1).max(60),
      max: z.number().int().min(1).max(60),
    }),
    backgroundAssetKey: z.string().min(1),
    musicAssetKey: z.string().min(1),
    ambientSfxKeys: z.array(z.string()),
    mobPool: z.array(ZoneMobPoolEntrySchema),
    connections: z.array(ZoneConnectionSchema),
    isTutorial: z.boolean(),
    isPrestigeZone: z.boolean().optional(),
    aggroIntervalMs: z.number().int().min(500).max(60_000).optional(),
    aggroChancePerTick: z.number().min(0).max(1).optional(),
  })
  .refine((z) => z.levelRange.max >= z.levelRange.min, {
    message: 'levelRange.max must be >= levelRange.min',
  })
  .refine((z) => z.connections.every((c) => c.toZoneId !== z.id), {
    message: 'A zone cannot connect to itself',
  });
