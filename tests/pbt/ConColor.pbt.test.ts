import { describe, it } from 'vitest';
import fc from 'fast-check';
import { calculateConColor } from '@/ui/helpers/conColor';

const CON_ORDER = ['green', 'light_blue', 'white', 'yellow', 'red'] as const;
function conRank(c: ReturnType<typeof calculateConColor>): number {
  if (c === 'blue') return 1.5;
  return CON_ORDER.indexOf(c as typeof CON_ORDER[number]);
}

describe('calculateConColor — properties', () => {
  it('PBT-03: rank is monotonically non-decreasing in (mobLevel - playerLevel)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 60 }),
        fc.integer({ min: -20, max: 20 }),
        (playerLevel, diff) => {
          const mobLow = Math.max(1, Math.min(60, playerLevel + diff));
          const mobHigh = Math.max(1, Math.min(60, mobLow + 1));
          return conRank(calculateConColor(mobHigh, playerLevel)) >= conRank(calculateConColor(mobLow, playerLevel));
        },
      ),
      { numRuns: 100 },
    );
  });

  it('PBT-03: result is always one of the documented colors', () => {
    const valid = new Set(['green', 'light_blue', 'blue', 'white', 'yellow', 'red']);
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 60 }), fc.integer({ min: 1, max: 60 }), (m, p) => {
        return valid.has(calculateConColor(m, p));
      }),
      { numRuns: 100 },
    );
  });
});
