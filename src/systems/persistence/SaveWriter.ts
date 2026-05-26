import {
  primaryKey,
  backupKey,
  SOFT_SIZE_CAP_BYTES,
} from '@/data/constants/SaveConstants';
import { type Result, okVoid, fail } from '@/data/types';
import { Logger } from '@/utils/Logger';
import { isQuotaError, QuotaTrimmer } from '@/utils/QuotaTrimmer';
import type { SaveData } from '@/data/types';

export const SaveWriter = {
  /**
   * Primary-first backup write (PER-P-01).
   * Returns ok if primary succeeded; backup failure is logged but does not invalidate the save.
   */
  write(slot: number, json: string, fullSaveData: SaveData): Result {
    // Primary first
    try {
      localStorage.setItem(primaryKey(slot), json);
    } catch (err) {
      if (isQuotaError(err)) {
        return SaveWriter.handleQuota(slot, fullSaveData);
      }
      Logger.error('save_primary_failed', { slot, error: String(err) });
      return fail('save_primary_failed');
    }

    // Backup second — best-effort
    try {
      localStorage.setItem(backupKey(slot), json);
    } catch (err) {
      Logger.warn('backup_write_failed', { slot, error: String(err) });
    }

    SaveWriter.warnIfOversize(slot, json);
    return okVoid();
  },

  /** Synchronous write used by flushSync — primary only, no async digest possible. */
  writeSync(slot: number, json: string): Result {
    try {
      localStorage.setItem(primaryKey(slot), json);
    } catch (err) {
      Logger.error('save_primary_failed_sync', { slot, error: String(err) });
      return fail('save_primary_failed');
    }
    try {
      localStorage.setItem(backupKey(slot), json);
    } catch (err) {
      Logger.warn('backup_write_failed_sync', { slot, error: String(err) });
    }
    return okVoid();
  },

  handleQuota(slot: number, data: SaveData): Result {
    Logger.warn('quota_exceeded', { slot });
    const { trimmed, report } = QuotaTrimmer.trim(data);
    if (report.bytesFreed <= 0) {
      Logger.error('save_quota_unrecoverable', { slot });
      return fail('save_quota_unrecoverable');
    }
    const json = JSON.stringify(trimmed);
    try {
      localStorage.setItem(primaryKey(slot), json);
      Logger.info('save_complete_after_trim', { slot, ...report });
      try {
        localStorage.setItem(backupKey(slot), json);
      } catch (err) {
        Logger.warn('backup_write_failed_after_trim', { slot, error: String(err) });
      }
      return okVoid();
    } catch (err) {
      Logger.error('save_quota_unrecoverable_after_trim', { slot, error: String(err) });
      return fail('save_quota_unrecoverable');
    }
  },

  warnIfOversize(slot: number, json: string): void {
    const bytes = new Blob([json]).size;
    if (bytes > SOFT_SIZE_CAP_BYTES) {
      Logger.warn('slot_oversize', { slot, bytes, cap: SOFT_SIZE_CAP_BYTES });
    }
  },
};
