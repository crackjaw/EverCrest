import { emptyPrestigeState } from '@/data/types';
import type { MigrationFn } from '@/utils/SaveMigrator';

/**
 * Migrates v1 saves (Unit 6) → v2 (Unit 7).
 *
 * v1 used `prestige: Record<string, unknown>` (empty placeholder).
 * v2 uses `PrestigeState` with structured fields. Inject defaults.
 *
 * Pure function: no I/O, no Date.now(), returns a new object.
 */
export const v1ToV2: MigrationFn = (input) => {
  const state = (input.state as Record<string, unknown>) ?? {};
  const existingPrestige = state.prestige as Record<string, unknown> | undefined;
  // Idempotent: if prestige already looks structured (has ascensionCount), keep it
  const looksStructured =
    existingPrestige != null && typeof existingPrestige.ascensionCount === 'number';
  return {
    ...input,
    state: {
      ...state,
      prestige: looksStructured ? existingPrestige : emptyPrestigeState(),
    },
  };
};
