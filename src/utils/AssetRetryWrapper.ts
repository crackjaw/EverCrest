import { Logger } from './Logger';

export class CriticalAssetLoadError extends Error {
  constructor(public readonly assetKey: string) {
    super(`Failed to load critical asset: ${assetKey}`);
    this.name = 'CriticalAssetLoadError';
  }
}

const RETRY_DELAYS_MS = [0, 1000, 2000, 4000];

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const AssetRetryWrapper = {
  async loadWithRetry(loadFn: () => Promise<void>, assetKey: string): Promise<void> {
    for (let attempt = 0; attempt < RETRY_DELAYS_MS.length; attempt++) {
      try {
        if (attempt > 0) {
          await delay(RETRY_DELAYS_MS[attempt] ?? 0);
        }
        await loadFn();
        if (attempt > 0) {
          Logger.info('Asset load succeeded after retry', { assetKey, attempt });
        }
        return;
      } catch (err) {
        const isFinalAttempt = attempt === RETRY_DELAYS_MS.length - 1;
        if (isFinalAttempt) {
          Logger.error('Asset load failed after all retries', {
            assetKey,
            error: String(err),
          });
          throw new CriticalAssetLoadError(assetKey);
        }
        Logger.warn('Asset load failed, retrying', {
          assetKey,
          attempt: attempt + 1,
          error: String(err),
        });
      }
    }
    throw new CriticalAssetLoadError(assetKey);
  },
};
