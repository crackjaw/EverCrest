import { z } from 'zod';

// Combat state intentionally does not persist across sessions — empty schema.
export const SerializedCombatStateSchema = z.object({}).passthrough();
