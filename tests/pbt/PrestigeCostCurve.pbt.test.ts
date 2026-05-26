import { describe, it } from 'vitest';
import fc from 'fast-check';
import { nodeCost } from '@/systems/prestige/PrestigeNodes';

describe('Prestige cost curve PBT', () => {
  it('monotonically non-decreasing across tiers 1-10', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 9 }), (tier) => {
        return nodeCost(tier + 1) >= nodeCost(tier);
      }),
    );
  });

  it('linear for tiers ≤ 5', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 5 }), (tier) => {
        return nodeCost(tier) === tier;
      }),
    );
  });

  it('exponential pattern for tiers ≥ 6', () => {
    fc.assert(
      fc.property(fc.integer({ min: 6, max: 10 }), (tier) => {
        const expected = Math.pow(2, tier - 5) * 5;
        return nodeCost(tier) === expected;
      }),
    );
  });

  it('deterministic — same input produces same output', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 10 }), (tier) => {
        return nodeCost(tier) === nodeCost(tier);
      }),
    );
  });
});
