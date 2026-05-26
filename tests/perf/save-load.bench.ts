import { bench, describe } from 'vitest';
import { SaveCryptoUtil } from '@/utils/SaveCryptoUtil';
import { SaveBuilder } from '@/systems/persistence/SaveBuilder';
import { GameState } from '@/core/GameState';
import { primaryKey, backupKey } from '@/data/constants/SaveConstants';
import { SaveDataSchema } from '@/data/schemas/SaveData.schema';

/**
 * Non-blocking perf benchmark per NFR-U6-PERF-04.
 *
 * Targets: save < 100 ms p99 (NFR-U6-PERF-01), load < 500 ms p99 (NFR-U6-PERF-02).
 *
 * Run with `npm run bench`.
 */

describe('Save/Load perf', () => {
  bench(
    'SaveCryptoUtil.sha256Hex (large payload)',
    async () => {
      const payload = JSON.stringify({ data: 'x'.repeat(50_000) });
      await SaveCryptoUtil.sha256Hex(payload);
    },
    { iterations: 100 },
  );

  bench(
    'SaveBuilder.build (empty GameState)',
    async () => {
      const gs = new GameState();
      await SaveBuilder.build(gs);
    },
    { iterations: 100 },
  );

  bench(
    'localStorage write (primary + backup, 50 KB)',
    () => {
      const json = JSON.stringify({ payload: 'x'.repeat(50_000) });
      localStorage.setItem(primaryKey(0), json);
      localStorage.setItem(backupKey(0), json);
    },
    { iterations: 100 },
  );

  bench(
    'localStorage read + JSON.parse (50 KB)',
    () => {
      const raw = localStorage.getItem(primaryKey(0));
      if (raw) JSON.parse(raw);
    },
    { iterations: 100 },
  );

  bench(
    'SaveDataSchema.safeParse (small payload)',
    () => {
      SaveDataSchema.safeParse({
        saveVersion: 1,
        createdAt: '2026-05-24T00:00:00Z',
        updatedAt: '2026-05-24T00:00:00Z',
        characterName: 'Aenor',
        characterClass: 'warrior',
        characterLevel: 1,
        checksum: 'a'.repeat(64),
        state: {},
      });
    },
    { iterations: 100 },
  );
});
