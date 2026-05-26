import type { SaveData } from '@/data/types';

export interface TrimReport {
  bytesFreed: number;
  fieldsRemoved: string[];
}

export const QuotaTrimmer = {
  /**
   * Strip historical/cosmetic fields that can be regenerated or aren't critical.
   * Returns the trimmed save and a report. Currently a minimal v1.0 implementation —
   * scaffolding for future growth.
   */
  trim(data: SaveData): { trimmed: SaveData; report: TrimReport } {
    const beforeBytes = JSON.stringify(data).length;
    const trimmed: SaveData = JSON.parse(JSON.stringify(data)) as SaveData;
    const removed: string[] = [];

    // v1.0: no historical/cosmetic fields exist yet. Function is scaffolding.
    // Future trims would clear out e.g. recent combat telemetry, kill history past N entries, etc.

    const afterBytes = JSON.stringify(trimmed).length;
    return {
      trimmed,
      report: { bytesFreed: beforeBytes - afterBytes, fieldsRemoved: removed },
    };
  },
};

export function isQuotaError(err: unknown): boolean {
  if (!(err instanceof DOMException)) return false;
  return (
    err.name === 'QuotaExceededError' ||
    err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    err.code === 22 ||
    err.code === 1014
  );
}
