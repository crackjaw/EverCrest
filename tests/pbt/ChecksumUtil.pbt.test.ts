import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { ChecksumUtil } from '@/utils/ChecksumUtil';

describe('ChecksumUtil — properties', () => {
  it('PBT-02: SHA-256 is deterministic for the same input', async () => {
    await fc.assert(
      fc.asyncProperty(fc.string({ maxLength: 200 }), async (input) => {
        const a = await ChecksumUtil.computeSHA256(input);
        const b = await ChecksumUtil.computeSHA256(input);
        return a === b;
      }),
      { numRuns: 100 },
    );
  });

  it('PBT-03: output is always a 64-character lowercase hex string', async () => {
    await fc.assert(
      fc.asyncProperty(fc.string({ maxLength: 200 }), async (input) => {
        const hash = await ChecksumUtil.computeSHA256(input);
        expect(hash).toMatch(/^[0-9a-f]{64}$/);
        return true;
      }),
      { numRuns: 50 },
    );
  });

  it('PBT-05 (oracle): verify(text, hash(text)) === true', async () => {
    await fc.assert(
      fc.asyncProperty(fc.string({ maxLength: 200 }), async (input) => {
        const hash = await ChecksumUtil.computeSHA256(input);
        return ChecksumUtil.verify(input, hash);
      }),
      { numRuns: 50 },
    );
  });
});
