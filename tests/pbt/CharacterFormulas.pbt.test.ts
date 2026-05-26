import { describe, it } from 'vitest';
import fc from 'fast-check';
import {
  STAT_SOFTCAP,
  effectiveStat,
  xpToNext,
} from '@/systems/character/Formulas';

describe('Character formulas — properties (500 runs for combat-critical)', () => {
  it('PBT-03: xpToNext is strictly monotonic from level 1 to 59', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 58 }), (level) => {
        return xpToNext(level + 1) > xpToNext(level);
      }),
      { numRuns: 500 },
    );
  });

  it('PBT-03: effectiveStat is identity for values ≤ softcap', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: STAT_SOFTCAP }), (s) => {
        return effectiveStat(s) === s;
      }),
      { numRuns: 500 },
    );
  });

  it('PBT-03: effectiveStat is monotonically non-decreasing', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 999 }),
        fc.integer({ min: 0, max: 999 }),
        (a, b) => {
          const [lo, hi] = a < b ? [a, b] : [b, a];
          return effectiveStat(hi) >= effectiveStat(lo);
        },
      ),
      { numRuns: 500 },
    );
  });

  it('PBT-03: effectiveStat above softcap obeys the half-rate formula', () => {
    fc.assert(
      fc.property(fc.integer({ min: STAT_SOFTCAP + 1, max: 999 }), (s) => {
        const expected = STAT_SOFTCAP + (s - STAT_SOFTCAP) / 2;
        return effectiveStat(s) === expected;
      }),
      { numRuns: 500 },
    );
  });
});
