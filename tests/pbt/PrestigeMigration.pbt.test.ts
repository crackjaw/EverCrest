import { describe, it } from 'vitest';
import fc from 'fast-check';
import { v1ToV2 } from '@/utils/migrations/v1ToV2';
import { emptyPrestigeState } from '@/data/types';

describe('v1ToV2 migration PBT', () => {
  it('always produces a state object with structured prestige', () => {
    fc.assert(
      fc.property(
        fc.record({
          saveVersion: fc.constant(1),
          characterName: fc.string({ minLength: 1 }),
        }),
        (partial) => {
          const input = { ...partial, state: {} };
          const result = v1ToV2(input);
          const state = result.state as Record<string, unknown>;
          const prestige = state.prestige as Record<string, unknown>;
          return (
            typeof prestige.ascensionCount === 'number' &&
            typeof prestige.planarShards === 'number'
          );
        },
      ),
    );
  });

  it('idempotent on already-structured input', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 10 }),
        (ascensions) => {
          const input = {
            saveVersion: 1,
            state: { prestige: { ...emptyPrestigeState(), ascensionCount: ascensions } },
          };
          const result = v1ToV2(input);
          const state = result.state as Record<string, unknown>;
          const prestige = state.prestige as Record<string, unknown>;
          return prestige.ascensionCount === ascensions;
        },
      ),
    );
  });

  it('does not mutate input', () => {
    fc.assert(
      fc.property(fc.constant(0), () => {
        const input = { saveVersion: 1, state: {} } as Record<string, unknown>;
        const before = JSON.stringify(input);
        v1ToV2(input);
        const after = JSON.stringify(input);
        return before === after;
      }),
    );
  });
});
