import { describe, it } from 'vitest';
import fc from 'fast-check';
import { Logger } from '@/utils/Logger';

describe('Logger — properties', () => {
  it('PBT-03: ring buffer never exceeds 500 entries regardless of inputs', () => {
    fc.assert(
      fc.property(fc.array(fc.string({ maxLength: 20 }), { maxLength: 1500 }), (messages) => {
        Logger.clear();
        messages.forEach((m) => Logger.info(m));
        return Logger.getRecentLogs().length <= 500;
      }),
      { numRuns: 30 },
    );
  });

  it('PBT-03: when full, buffer preserves most-recent entries (FIFO eviction)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 501, max: 1500 }), (n) => {
        Logger.clear();
        for (let i = 0; i < n; i++) {
          Logger.info(String(i));
        }
        const logs = Logger.getRecentLogs();
        const last = logs[logs.length - 1];
        return last.message === String(n - 1);
      }),
      { numRuns: 20 },
    );
  });
});
