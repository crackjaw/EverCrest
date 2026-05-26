import { z } from 'zod';

export const SerializedWorldStateSchema = z.object({
  activeZoneId: z.string().nullable(),
  lastEnteredAt: z.string(),
});
