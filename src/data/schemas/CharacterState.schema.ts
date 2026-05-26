import { z } from 'zod';

export const CharacterClassIdSchema = z.enum(['warrior', 'magician', 'druid']);

export const CharacterStatSchema = z.object({
  str: z.number(),
  sta: z.number(),
  int: z.number(),
  wis: z.number(),
  agi: z.number(),
  dex: z.number(),
  cha: z.number(),
});

export const DeathSnapshotSchema = z.object({
  diedAt: z.string(),
  zoneId: z.string(),
  killedByMobId: z.string().optional(),
  debtAdded: z.number(),
});

export const CharacterStateSchema = z.object({
  name: z.string(),
  classId: CharacterClassIdSchema,
  level: z.number().int().min(1),
  experience: z.number().min(0),
  experienceDebt: z.number().min(0),
  baseStats: CharacterStatSchema,
  unallocatedStatPoints: z.number().int().min(0),
  currentHP: z.number(),
  currentMP: z.number(),
  knownSpells: z.array(z.string()),
  memorizedSpells: z.array(z.string().nullable()).length(9),
  memorizedCooldowns: z.array(z.number()).length(9),
  skills: z.record(z.string(), z.number()),
  isDead: z.boolean(),
  lastDeath: DeathSnapshotSchema.optional(),
});
