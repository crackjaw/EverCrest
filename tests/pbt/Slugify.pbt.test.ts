import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { slugify } from '@/utils/Slugify';

describe('slugify PBT', () => {
  it('output always matches /^[a-z0-9_]{1,24}$/', () => {
    fc.assert(
      fc.property(fc.string(), (input) => {
        const output = slugify(input);
        return /^[a-z0-9_]{1,24}$/.test(output);
      }),
    );
  });

  it('output is always non-empty', () => {
    fc.assert(
      fc.property(fc.string(), (input) => {
        const output = slugify(input);
        return output.length > 0;
      }),
    );
  });

  it('idempotent: slugify(slugify(x)) === slugify(x)', () => {
    fc.assert(
      fc.property(fc.string(), (input) => {
        const once = slugify(input);
        const twice = slugify(once);
        return once === twice;
      }),
    );
  });
});
