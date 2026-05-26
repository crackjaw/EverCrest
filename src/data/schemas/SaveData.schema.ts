import { z } from 'zod';
import { CharacterStateSchema, CharacterClassIdSchema } from './CharacterState.schema';
import { InventoryStateSchema } from './InventoryState.schema';
import { SerializedWorldStateSchema } from './WorldState.schema';
import { SerializedCombatStateSchema } from './CombatState.schema';
import { SerializedAutomationStateSchema } from './AutomationState.schema';
import { SerializedUILayoutStateSchema } from './UILayoutState.schema';
import { PrestigeStateSchema } from './PrestigeState.schema';

export const SerializedGameStateSchema = z.object({
  character: CharacterStateSchema,
  inventory: InventoryStateSchema,
  world: SerializedWorldStateSchema,
  combat: SerializedCombatStateSchema,
  automation: SerializedAutomationStateSchema,
  prestige: PrestigeStateSchema,
  uiLayout: SerializedUILayoutStateSchema,
});

export const SaveDataSchema = z.object({
  saveVersion: z.number().int().positive(),
  createdAt: z.string(),
  updatedAt: z.string(),
  characterName: z.string().min(1),
  characterClass: CharacterClassIdSchema,
  characterLevel: z.number().int().min(1),
  checksum: z.string().regex(/^[a-f0-9]{64}$/),
  state: SerializedGameStateSchema,
});

export type ValidatedSaveData = z.infer<typeof SaveDataSchema>;
