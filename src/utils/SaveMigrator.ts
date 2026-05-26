import { CURRENT_SAVE_VERSION } from '@/data/types';
import type { MigrationResult } from '@/data/types';
import { Logger } from './Logger';
import { v1ToV2 } from './migrations/v1ToV2';

export type MigrationFn = (input: Record<string, unknown>) => Record<string, unknown>;

/**
 * Single-map migration registry (PER-P-04).
 *
 * Add a new entry whenever CURRENT_SAVE_VERSION is bumped:
 *   1: (s) => migrateV1ToV2(s),
 *
 * A missing entry for an intermediate version is treated as identity.
 * A throwing migration is skipped, version advances anyway, error is logged.
 */
const MIGRATIONS: Readonly<Record<number, MigrationFn>> = {
  1: v1ToV2,
};

interface VersionedRecord extends Record<string, unknown> {
  saveVersion: number;
}

function isVersionedRecord(input: unknown): input is VersionedRecord {
  return (
    typeof input === 'object' &&
    input !== null &&
    typeof (input as { saveVersion?: unknown }).saveVersion === 'number'
  );
}

export const SaveMigrator = {
  migrate(input: unknown): MigrationResult {
    if (!isVersionedRecord(input)) {
      throw new Error('SaveMigrator.migrate: input missing saveVersion');
    }
    let current: VersionedRecord = { ...input };
    const skipped: number[] = [];

    while (current.saveVersion < CURRENT_SAVE_VERSION) {
      const fromVersion = current.saveVersion;
      const fn = MIGRATIONS[fromVersion];
      try {
        current = fn
          ? ({ ...(fn(current) as Record<string, unknown>), saveVersion: fromVersion + 1 } as VersionedRecord)
          : ({ ...current, saveVersion: fromVersion + 1 } as VersionedRecord);
      } catch (err) {
        Logger.warn('migration_skipped', { fromVersion, error: String(err) });
        skipped.push(fromVersion);
        current = { ...current, saveVersion: fromVersion + 1 };
      }
    }

    return { result: current, skipped };
  },

  isAtCurrentVersion(saveVersion: number): boolean {
    return saveVersion === CURRENT_SAVE_VERSION;
  },
};
