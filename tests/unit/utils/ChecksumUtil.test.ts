import { describe, expect, it } from 'vitest';
import { ChecksumUtil } from '@/utils/ChecksumUtil';

describe('ChecksumUtil', () => {
  it('produces a 64-character hex string', async () => {
    const hash = await ChecksumUtil.computeSHA256('hello world');
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('is deterministic for the same input', async () => {
    const a = await ChecksumUtil.computeSHA256('EverCrest');
    const b = await ChecksumUtil.computeSHA256('EverCrest');
    expect(a).toBe(b);
  });

  it('differs for different inputs', async () => {
    const a = await ChecksumUtil.computeSHA256('warrior');
    const b = await ChecksumUtil.computeSHA256('Warrior');
    expect(a).not.toBe(b);
  });

  it('verifies a matching hash', async () => {
    const input = 'verify-me';
    const hash = await ChecksumUtil.computeSHA256(input);
    expect(await ChecksumUtil.verify(input, hash)).toBe(true);
    expect(await ChecksumUtil.verify(input, hash.replace(/.$/, '0'))).toBe(false);
  });

  it('hashes empty string consistently', async () => {
    const hash = await ChecksumUtil.computeSHA256('');
    expect(hash).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
  });
});
