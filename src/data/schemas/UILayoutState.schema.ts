import { z } from 'zod';

export const PanelLayoutStateSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  height: z.number().positive(),
  isVisible: z.boolean(),
  isMinimized: z.boolean(),
});

export const CombatLogFilterStateSchema = z.object({
  hitsToMob: z.boolean(),
  hitsFromMob: z.boolean(),
  missByYou: z.boolean(),
  missByMob: z.boolean(),
  spellCast: z.boolean(),
  spellHit: z.boolean(),
  loot: z.boolean(),
  xp: z.boolean(),
  system: z.boolean(),
});

export const SerializedUILayoutStateSchema = z.object({
  panels: z.record(z.string(), PanelLayoutStateSchema),
  combatLogFilters: CombatLogFilterStateSchema,
  selectedInventoryContainerIndex: z.number().int().nullable(),
});
