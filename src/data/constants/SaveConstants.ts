export const SAVE_SLOT_COUNT = 3;
export const SAVE_KEY_PREFIX = 'evercrest_save_slot_';
export const SLOT_METADATA_KEY = 'evercrest_slot_metadata';
export const SAVE_DEBOUNCE_MS = 2_000;
export const SAVE_PERIODIC_INTERVAL_MS = 30_000;
export const SOFT_SIZE_CAP_BYTES = 500_000;
export const MAX_IMPORT_BYTES = 1_000_000;

export const primaryKey = (slot: number): string => `${SAVE_KEY_PREFIX}${slot}`;
export const backupKey = (slot: number): string => `${SAVE_KEY_PREFIX}${slot}_backup`;

export function isValidSlot(slot: number): boolean {
  return Number.isInteger(slot) && slot >= 0 && slot < SAVE_SLOT_COUNT;
}
