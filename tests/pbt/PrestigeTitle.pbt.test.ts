import { describe, it } from 'vitest';
import fc from 'fast-check';
import { fullTitledName, titleForAscensionCount } from '@/data/types';

describe('Prestige title PBT', () => {
  it('titleForAscensionCount is deterministic', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1000 }), (n) => {
        return titleForAscensionCount(n) === titleForAscensionCount(n);
      }),
    );
  });

  it('non-empty for n ≥ 1', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 1000 }), (n) => {
        return titleForAscensionCount(n).length > 0;
      }),
    );
  });

  it('empty for n = 0', () => {
    fc.assert(
      fc.property(fc.integer({ max: 0 }), (n) => {
        return titleForAscensionCount(n) === '';
      }),
    );
  });

  it('fullTitledName preserves the character name in output', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 20 }),
        fc.integer({ min: 0, max: 100 }),
        (name, count) => {
          return fullTitledName(name, count).startsWith(name);
        },
      ),
    );
  });
});
