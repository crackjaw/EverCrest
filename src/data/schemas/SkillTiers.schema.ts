import { z } from 'zod';

/**
 * Maps each class to a per-skill tier multiplier. The skill cap at level N
 * is `floor(N * tier)`. A class without an entry for a given skill cannot
 * train it.
 */
export const SkillTiersSchema = z.record(
  z.enum(['warrior', 'magician', 'druid']),
  z.record(z.string(), z.number().int().min(1).max(10)),
);

export type SkillTiersData = z.infer<typeof SkillTiersSchema>;
