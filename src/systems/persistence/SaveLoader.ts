import { primaryKey, backupKey } from '@/data/constants/SaveConstants';
import { SaveDataSchema } from '@/data/schemas/SaveData.schema';
import { type Result, type SaveData, ok, fail } from '@/data/types';
import { Logger } from '@/utils/Logger';
import { SaveCryptoUtil } from '@/utils/SaveCryptoUtil';
import { SaveMigrator } from '@/utils/SaveMigrator';
import { SaveBuilder } from './SaveBuilder';

export interface LoadOutcome {
  saveData: SaveData;
  usedBackup: boolean;
  skippedMigrations: number[];
}

type ParseError =
  | 'load_json_parse_failed'
  | 'load_schema_invalid'
  | 'load_checksum_mismatch';

async function tryParseKey(key: string): Promise<{ ok: true; data: SaveData; skipped: number[] } | { ok: false; reason: ParseError }> {
  const raw = localStorage.getItem(key);
  if (raw == null) return { ok: false, reason: 'load_json_parse_failed' };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    Logger.warn('load_json_parse_failed', { key, error: String(err) });
    return { ok: false, reason: 'load_json_parse_failed' };
  }

  const validated = SaveDataSchema.safeParse(parsed);
  if (!validated.success) {
    Logger.warn('load_schema_invalid', { key, issues: validated.error.issues.slice(0, 5) });
    return { ok: false, reason: 'load_schema_invalid' };
  }

  const saveData = validated.data as unknown as SaveData;
  const expectedChecksum = saveData.checksum;
  const actualChecksum = await SaveCryptoUtil.sha256Hex(SaveBuilder.canonicalize(saveData));
  if (actualChecksum !== expectedChecksum) {
    Logger.warn('save_checksum_mismatch', { key, expected: expectedChecksum, actual: actualChecksum });
    return { ok: false, reason: 'load_checksum_mismatch' };
  }

  const { result, skipped } = SaveMigrator.migrate(saveData as unknown as Record<string, unknown>);
  if (skipped.length > 0) {
    Logger.warn('migration_skipped_total', { key, count: skipped.length, versions: skipped });
  }
  return { ok: true, data: result as unknown as SaveData, skipped };
}

export const SaveLoader = {
  async load(slot: number): Promise<Result<LoadOutcome>> {
    const primary = await tryParseKey(primaryKey(slot));
    if (primary.ok) {
      return ok({ saveData: primary.data, usedBackup: false, skippedMigrations: primary.skipped });
    }
    Logger.warn('falling_back_to_backup', { slot, reason: primary.reason });

    const backup = await tryParseKey(backupKey(slot));
    if (backup.ok) {
      Logger.info('backup_used_on_load', { slot });
      return ok({ saveData: backup.data, usedBackup: true, skippedMigrations: backup.skipped });
    }

    Logger.error('load_failed_both_keys', { slot });
    return fail('load_both_keys_failed');
  },

  /** Reads raw localStorage primary key (no validation). Used for "Export Broken" recovery. */
  readRaw(slot: number): string | null {
    return localStorage.getItem(primaryKey(slot));
  },
};
