import { z } from 'zod';
import { CONTAINER_COUNT } from '@/data/types';

export const ItemInstanceSchema = z.object({
  instanceId: z.string(),
  definitionId: z.string(),
  acquiredAt: z.string(),
  quantity: z.number().int().min(1).optional(),
});

export const EquipmentSlotSchema = z.enum([
  'primary', 'secondary', 'range', 'head', 'face', 'neck', 'shoulders', 'arms',
  'back', 'wrist_l', 'wrist_r', 'hands', 'chest', 'waist', 'legs', 'feet',
  'ear_l', 'ear_r', 'ring_l', 'ring_r', 'charm',
]);

export const InventoryStateSchema = z.object({
  equipment: z.record(EquipmentSlotSchema, ItemInstanceSchema).default({}),
  containers: z.array(ItemInstanceSchema.nullable()).length(CONTAINER_COUNT),
  bagContents: z.array(z.array(ItemInstanceSchema.nullable())).length(CONTAINER_COUNT),
  copper: z.number().int().min(0),
});
