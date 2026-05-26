import { describe, expect, it } from 'vitest';
import { SaveCryptoUtil } from '@/utils/SaveCryptoUtil';

describe('SaveCryptoUtil.sha256Hex', () => {
  it('returns 64-char hex for any input', async () => {
    const hash = await SaveCryptoUtil.sha256Hex('hello');
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('matches the known vector for "hello"', async () => {
    const hash = await SaveCryptoUtil.sha256Hex('hello');
    expect(hash).toBe('2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824');
  });

  it('returns different hashes for different inputs', async () => {
    const a = await SaveCryptoUtil.sha256Hex('a');
    const b = await SaveCryptoUtil.sha256Hex('b');
    expect(a).not.toBe(b);
  });
});
