import { describe, expect, it, vi } from 'vitest';
import { AssetRetryWrapper, CriticalAssetLoadError } from '@/utils/AssetRetryWrapper';

describe('AssetRetryWrapper', () => {
  it('resolves immediately on first success', async () => {
    const loader = vi.fn(async () => undefined);
    await AssetRetryWrapper.loadWithRetry(loader, 'asset_x');
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('retries on failure and eventually succeeds', async () => {
    let attempts = 0;
    const loader = vi.fn(async () => {
      attempts++;
      if (attempts < 3) throw new Error('network blip');
    });
    await AssetRetryWrapper.loadWithRetry(loader, 'asset_x');
    expect(loader).toHaveBeenCalledTimes(3);
  });

  it('throws CriticalAssetLoadError after exhausting retries', async () => {
    const loader = vi.fn(async () => {
      throw new Error('permanent failure');
    });
    await expect(AssetRetryWrapper.loadWithRetry(loader, 'asset_x')).rejects.toBeInstanceOf(
      CriticalAssetLoadError,
    );
    expect(loader).toHaveBeenCalledTimes(4);
  }, 15000);
});
